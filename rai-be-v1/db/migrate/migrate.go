package main

import (
	"errors"
	"flag"
	"log"

	"github.com/Swetraj/golang-base/config"
	"github.com/Swetraj/golang-base/db/initializers"
	"github.com/Swetraj/golang-base/db/migrations"
	"github.com/golang-migrate/migrate/v4"
	"github.com/golang-migrate/migrate/v4/database/postgres"
	"github.com/golang-migrate/migrate/v4/source/iofs"
)

func init() {
	config.LoadEnvVariables()
	initializers.ConnectDB()
}

func main() {
	direction := flag.String("dir", "up", "Migration direction: up or down")
	steps := flag.Int("steps", 0, "Number of steps to migrate (e.g. 1, 2, -1)")
	flag.Parse()

	sqlDB, err := initializers.DB.DB()
	if err != nil {
		log.Fatalf("Failed to get DB instance: %v", err)
	}

	// Safety check for legacy production database
	// If 'users' table exists but 'schema_migrations' doesn't, this is an existing database from the AutoMigrate era.
	// We need to inject version 1 into schema_migrations so it skips the baseline migration.
	var usersTableExists bool
	err = sqlDB.QueryRow("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users')").Scan(&usersTableExists)
	if err == nil && usersTableExists {
		var migrationsTableExists bool
		_ = sqlDB.QueryRow("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'schema_migrations')").Scan(&migrationsTableExists)
		
		if !migrationsTableExists {
			log.Println("Legacy production database detected. Initializing schema_migrations to version 1...")
			_, err = sqlDB.Exec("CREATE TABLE schema_migrations (version bigint NOT NULL PRIMARY KEY, dirty boolean NOT NULL)")
			if err != nil {
				log.Fatalf("Failed to create schema_migrations table: %v", err)
			}
			_, err = sqlDB.Exec("INSERT INTO schema_migrations (version, dirty) VALUES (1, false)")
			if err != nil {
				log.Fatalf("Failed to insert baseline version: %v", err)
			}
		}
	}

	driver, err := postgres.WithInstance(sqlDB, &postgres.Config{})
	if err != nil {
		log.Fatalf("Could not create postgres driver: %v", err)
	}

	d, err := iofs.New(migrations.FS, ".")
	if err != nil {
		log.Fatalf("Could not create iofs driver: %v", err)
	}

	m, err := migrate.NewWithInstance(
		"iofs", d,
		"postgres", driver)
	if err != nil {
		log.Fatalf("Could not create migrate instance: %v", err)
	}

	if *steps != 0 {
		log.Printf("Running migration with %d steps...\n", *steps)
		err = m.Steps(*steps)
	} else if *direction == "down" {
		log.Println("Migrating ALL THE WAY DOWN...")
		err = m.Down()
	} else {
		log.Println("Migrating ALL THE WAY UP...")
		err = m.Up()
	}

	if err != nil && !errors.Is(err, migrate.ErrNoChange) {
		log.Fatalf("Migration failed: %v", err)
	}

	log.Println("Migrations applied successfully!")
}
