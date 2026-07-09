# Migration Plan: GORM AutoMigrate to golang-migrate

This document outlines the changes made to move the application database away from GORM's automatic `.AutoMigrate` functionality to a properly versioned schema migration system using [golang-migrate/migrate](https://github.com/golang-migrate/migrate).

## Overview of Changes

1. **Baseline Migrations**: Created a snapshot of the current existing production database schema inside `db/migrations/000001_baseline_schema.up.sql` and its counterpart `000001_baseline_schema.down.sql`.
2. **Migrations Embedded FS**: We now embed all `.sql` files into the Go binary at build time via `go:embed` inside `db/migrations/fs.go`. This makes the standalone `migrate` executable truly portable.
3. **Migration Runner Update**: Instead of calling `initializers.DB.AutoMigrate()`, the standalone script `db/migrate/migrate.go` has been refactored to:
   - Identify the database connection wrapper.
   - Utilize `golang-migrate` to execute all embedded migrations.
   - Apply a **Zero Data Loss Automated Failover**.

## Zero Data Loss Execution Path

Since production already has live tables, if the `migrate` script ran naively, it would attempt to execute `000001_baseline_schema.up.sql`, creating tables that already exist and failing. 

To safely bypass the baseline schema on existing databases while deploying seamlessly:
1. The migration runner checks whether the `users` table already exists.
2. It simultaneously checks whether the `schema_migrations` tracking table exists.
3. If `users` exists, but `schema_migrations` does not, it accurately deduces this is a **legacy existing database** initialized by `AutoMigrate`.
4. It manually creates the `schema_migrations` table and injects the baseline version `1` dynamically.
5. `golang-migrate` correctly interprets version `1` as already applied and dynamically continues with future versions `2, 3, etc`.

## Workflow / CI Integrity

The `.github/workflows/deploy.yml` deployment script was already building the `db/migrate` module into a `migrate` executable and running `./migrate` on deploy. Because all `db/migrations/*.sql` have been natively compiled within `fs.go` through `go:embed`, the binary remains self-sufficient. 
**No deployment structural changes were necessary**, assuring zero-downtime integration with the current pipeline setup. `PM2/ecosystem/deploy` configs (if applicable) can remain unchanged as they merely need to leverage `./migrate`.

## Future Operations

To make subsequent schema changes:
1. Create a set of `.sql` definitions in `db/migrations/`:
   - `000002_add_new_feature.up.sql`
   - `000002_add_new_feature.down.sql`
2. Push your code. The GitHub action pipeline will compile the updated migration scripts straight into the executable and automatically run them out-of-the-box using the same runner architecture.
