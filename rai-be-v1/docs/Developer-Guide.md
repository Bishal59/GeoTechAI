# Developer Guide

## Code Walkthrough

### Entry Point

`cmd/server/main.go`:

1. `init()` loads `.env`.
2. `init()` connects to PostgreSQL.
3. `main()` calls `SetupApp()`.
4. Gin starts with `r.Run()`.

```mermaid
flowchart TD
    Main[main.go init] --> Env[LoadEnvVariables]
    Env --> DB[ConnectDB]
    DB --> Setup[SetupApp]
    Setup --> Run[r.Run]
```

### Application Setup

`cmd/server/setup.go`:

1. Reads global `initializers.DB`.
2. Creates gRPC client for `localhost:50051`.
3. Creates WebSocket manager and session store.
4. Creates repository container.
5. Creates service container.
6. Creates route handler.
7. Creates Gin engine.
8. Registers CORS middleware.
9. Registers Swagger route.
10. Registers `/api` routes.

## Dependency Injection

The project uses manual constructor injection.

```go
repositories := repository.NewRepositories(db)
services := services2.NewServices(repositories, g, wsManager)
handler := handler2.NewHandler(services, wsManager, sessionStore)
```

To add a dependency:

1. Add it to the repository or service struct.
2. Update the constructor.
3. Update `services.NewServices` or `repository.NewRepositories`.
4. Update tests if affected.

## Adding a New API Endpoint

1. Create DTOs in `api/v1/dto` if request/response bodies are not already represented.
2. Add a method to `RoutesHandler` in `api/v1/handler`.
3. Register the route in `RegisterRoutes` or a module-specific route registration function.
4. Add service interface method in `internal/services`.
5. Implement business logic in the service.
6. Add repository method if persistence is needed.
7. Update Swagger in `docs/docs.go`.
8. Update `docs/API.md`.
9. Run tests.

Example route registration:

```go
exampleRoutes := rg.Group("/example")
{
    exampleRoutes.GET("", handler.ListExamples)
    exampleRoutes.POST("", handler.CreateExample)
}
```

Use middleware intentionally:

- Public routes must be registered before `rg.Use(middleware.RequireAuth)`.
- Admin routes should use `RequireAdmin`.
- Credit-gated report routes should use `RequireCredits`.

## Adding a New Module

Use the existing structure:

```text
api/v1/dto/<module>_dto.go
api/v1/handler/<module>_handler.go
internal/domain/model/<module>.go
internal/repository/<module>_repo.go
internal/services/<module>_service.go
```

Then wire it:

1. Add repository interface field in `internal/repository/repositories.go`.
2. Add service interface field in `internal/services/services.go`.
3. Add handler dependency field in `api/v1/handler/handler.go`.
4. Register routes.
5. Add model to `db/migrate/migrate.go`.
6. Document API and DB changes.

## Adding a Database Table

1. Add a GORM model under `internal/domain/model`.
2. Include `gorm.Model` unless soft deletes/timestamps are not wanted.
3. Add relationships with GORM tags.
4. Add repository methods.
5. Add the model to `db/migrate/migrate.go`.
6. Run:

```bash
go run ./db/migrate
```

7. Update `docs/Database.md`.

There are no versioned migrations. For production-safe schema changes, introduce a migration tool or write explicit migration steps before changing critical tables.

## Adding Business Logic

Keep handlers thin:

- Bind and validate request.
- Parse route/query parameters.
- Read `authUser` if needed.
- Call service.
- Format response.

Put business rules in services:

- Ownership checks.
- External API calls.
- File processing.
- Token creation.
- Credit mutation.

Put SQL/GORM in repositories:

- Queries.
- Transactions.
- Preloads.
- Pagination.

## Validation

Use `validations.BindAndValidate` for DTO binding. It picks a binder from content type:

- multipart form
- JSON
- URL encoded form
- default Gin binding

Validation errors return HTTP `422` with a `validations` object.

Password validation is centralized in `internal/pkg/validations/password.go`.

## Pagination

Use `internal/pkg/pagination.Paginate`.

The result shape is:

```json
{
  "data": [],
  "meta": {
    "current_page": 1,
    "from": 1,
    "to": 10,
    "last_page": 1,
    "per_page": 10,
    "total": 0
  }
}
```

## Working With Authenticated Users

Protected handlers read:

```go
user, exists := c.Get("authUser")
authUser := user.(middleware.AuthUser)
```

For the raw Bearer token string:

```go
tokenString, exists := c.Get("tokenString")
```

## Working With File Uploads

Patterns in the code:

- Handler binds multipart DTO or reads `c.MultipartForm()`.
- Service validates size/type.
- Files are written to local disk.
- DB stores local paths.

Be careful with:

- File size limits.
- File extensions and MIME checks.
- Path traversal.
- Ownership before serving files.

## Updating Swagger

Swagger is not generated from handler comments. It is centralized in `docs/docs.go`.

When adding a route:

1. Add path entry in `buildPaths`.
2. Add schemas in `buildDefinitions`.
3. Run:

```bash
gofmt -w docs/docs.go
go test ./...
```

## Coding Conventions Observed

- Package names are short and lowercase.
- Service/repository concrete structs are unexported.
- Constructors are exported: `NewUserService`, `NewReportRepository`.
- Handler methods are exported methods on `RoutesHandler`.
- Request DTOs live in `api/v1/dto`.
- Domain models live in `internal/domain/model`.
- GORM queries stay in repository packages.

## Tests

Current tests include:

- Password validation unit tests.
- Blog service tests.
- Lab report tests.
- Integration-style user tests using real PostgreSQL.
- Swagger JSON validation test.

Run:

```bash
go test ./...
```

## Common Safe-Change Checklist

Before merging:

1. Run `gofmt`.
2. Run `go test ./...`.
3. Exercise Swagger for changed endpoints.
4. Check auth guard placement.
5. Check DB ownership rules.
6. Update Markdown docs if behavior changed.
7. Check deployment env variables if a new integration/config was added.
