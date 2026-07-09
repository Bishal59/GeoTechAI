# Architecture

## Purpose

This backend powers a document review and geotechnical report workflow. It manages users, companies, credits, projects, report topics, uploaded files, AI-generated review output, blog content, payments, location lookup, and account emails.

The application is a layered Go service:

- Gin handles HTTP routing.
- Middleware enforces CORS, JWT authentication, admin permissions, and credit checks.
- Handlers bind/validate requests and delegate work.
- Services implement business logic and external integrations.
- Repositories isolate GORM persistence.
- GORM models define the database schema.

## Runtime Architecture

```mermaid
flowchart TD
    Start[cmd/server/main.go] --> Env[config.LoadEnvVariables]
    Env --> DB[initializers.ConnectDB]
    DB --> Setup[SetupApp]
    Setup --> GRPC[NewGRPCClient localhost:50051]
    Setup --> WS[ws.NewManager]
    Setup --> Repos[repository.NewRepositories]
    Repos --> Services[services.NewServices]
    Services --> Handlers[handler.NewHandler]
    Handlers --> Gin[gin.Default]
    Gin --> Swagger[/swagger/*any]
    Gin --> API[/api routes]
```

## Request Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gin Router
    participant M as Middleware
    participant H as Handler
    participant S as Service
    participant R as Repository
    participant D as PostgreSQL

    C->>G: HTTP request
    G->>M: Route middleware
    M->>M: CORS/auth/admin/credits
    M->>H: gin.Context
    H->>H: BindAndValidate / params
    H->>S: Business call
    S->>R: Persistence operation
    R->>D: GORM query
    D-->>R: Result/error
    R-->>S: Entity/error
    S-->>H: DTO/domain result
    H-->>C: JSON/file response
```

## Folder Structure

| Path | Responsibility |
| --- | --- |
| `.github/workflows` | CI/CD deployment workflow. Builds `cmd/server` and `db/migrate`, uploads binaries over SSH, runs migrations, restarts systemd services. |
| `api/middleware` | Gin middleware for CORS, JWT auth, admin authorization, and credit checks. |
| `api/v1/dto` | Input and output structs used by handlers/services. Some multipart DTOs include `form` tags. |
| `api/v1/handler` | HTTP route registration and controller functions. Handlers are methods on `RoutesHandler`. |
| `api/v1/session` | In-memory session store used around WebSocket/session flows. |
| `api/proto` | Generated protobuf/gRPC client bindings. |
| `cmd/server` | Main API binary. Loads environment, connects DB, wires dependencies. |
| `cmd/grpc_client` | gRPC client wrapper used by file/report services. |
| `config` | Environment loading plus OpenAI and Claude client helpers. |
| `db/initializers` | Global GORM DB connection. |
| `db/migrate` | GORM `AutoMigrate` command for all models. |
| `db/seed` | Creates an admin user and company. |
| `docs` | Swagger/OpenAPI Go package plus Markdown documentation. |
| `internal/domain/model` | GORM models and enum-like domain constants. |
| `internal/domain/constants` | String constants for providers/tasks/verification types. |
| `internal/helpers` | Utility functions for email, tokens, PDF/image processing, report helpers, and LLM requests. |
| `internal/pkg` | Reusable packages: emails, errors, pagination, prompts, validations. |
| `internal/repository` | GORM-backed repositories. |
| `internal/services` | Business logic, external APIs, async workflows. |
| `internal/ws` | WebSocket abstraction and session manager. |
| `proto` | Source protobuf definition. |
| `tests` | Integration-style tests that connect to the configured PostgreSQL database. |

## Design Patterns

- **Layered architecture:** Handler -> Service -> Repository -> Model.
- **Constructor-based dependency injection:** `SetupApp` manually creates repositories, services, handlers, WebSocket manager, and gRPC client.
- **Interface-oriented services/repositories:** services and repositories expose interfaces with unexported concrete structs.
- **DTO boundary:** handlers bind request DTOs and map response DTOs for some modules.
- **GORM Active Record-style models:** domain structs include GORM tags and relationships.
- **Async side effects:** emails, file processing, report extraction/generation, and writing-style profile creation use goroutines.

## Module Map

```mermaid
flowchart LR
    Handler[RoutesHandler] --> Auth[Auth Service]
    Handler --> Folder[Folder Service]
    Handler --> File[File Service]
    Handler --> Design[Design Service]
    Handler --> Report[Report Service]
    Handler --> Blog[Blog Service]
    Handler --> Payment[Payment Service]
    Handler --> Location[LocationIQ Service]

    Auth --> UserRepo[User Repository]
    Auth --> TokenRepo[Token Repository]
    Folder --> FolderRepo[Folder Repository]
    File --> FileRepo[File Repository]
    File --> FolderRepo
    Design --> DesignRepo[Design Repository]
    Report --> ReportRepo[Report Repository]
    Blog --> BlogRepo[Blog Repository]
    Payment --> UserRepo
```

## Business Flows

### Registration and Verification

```mermaid
sequenceDiagram
    participant Client
    participant AuthHandler
    participant UserService
    participant UserRepo
    participant TokenRepo
    participant SMTP

    Client->>AuthHandler: POST /api/auth/register
    AuthHandler->>UserService: Register(...)
    UserService->>UserRepo: CreateWithTX(user, company)
    UserRepo->>UserRepo: Upsert company, create user
    UserService->>TokenRepo: Create email verification token
    UserService-->>SMTP: send activation email goroutine
    AuthHandler-->>Client: message
```

### Report Project Creation

```mermaid
sequenceDiagram
    participant Client
    participant Middleware
    participant ReportHandler
    participant ReportService
    participant ReportRepo
    participant Claude
    participant GRPC
    participant WS

    Client->>Middleware: Bearer token + multipart form
    Middleware->>Middleware: RequireAuth + RequireCredits
    Middleware->>ReportHandler: authenticated request
    ReportHandler->>ReportService: CreateProject(input, sessionID)
    ReportService->>ReportRepo: Create project/supporting files/topics
    ReportService-->>Claude: extract/summarize documents
    ReportService-->>GRPC: AI processing where used
    ReportService-->>WS: progress events where session exists
    ReportHandler-->>Client: created project
```

### File Review

```mermaid
sequenceDiagram
    participant Client
    participant FileHandler
    participant FileService
    participant OpenAI
    participant GRPC
    participant WS
    participant DB

    Client->>FileHandler: POST /api/file multipart
    FileHandler->>FileService: CreateFile(req, userID, token)
    FileService->>DB: create file row
    FileService-->>FileService: goroutine UploadFilesParallel
    FileService->>OpenAI: upload page images/files
    FileService->>GRPC: GetResponse(fileId, prompt)
    FileService->>WS: page progress
    FileService->>DB: persist findings
    FileHandler-->>Client: initial file response
```

## Module-by-Module Notes

### Authentication/User Module

- Files: `api/v1/handler/auth_*.go`, `internal/services/auth_service.go`, `internal/repository/auth_repo.go`, `internal/repository/auth_token_repo.go`.
- Handles registration, login, verification, password reset, password change, current-user lookup, admin credit changes, and user listing.
- Passwords use bcrypt.
- Registration creates or updates a company in the same transaction as user creation.
- Login only succeeds for active users because `GetByEmail` filters `is_active = true`.

### Admin Module

- Files: `api/v1/handler/admin_handler.go`, `api/middleware/is_admin.go`.
- Requires `RequireAuth` first, then `RequireAdmin`.
- Supports user listing, project listing, and manual credit add/deduct.

### Payments Module

- Files: `api/v1/handler/payment.go`, `internal/services/payment.go`.
- Creates Stripe Checkout sessions where 1 credit equals 1 USD.
- Stores `user_id` and `credit_amount` in Stripe session metadata.
- Webhook verifies `Stripe-Signature` and processes `checkout.session.completed`.

### Project/Folder Module

- Files: `api/v1/handler/folder*.go`, `internal/services/folder_service.go`, `internal/repository/folder_repo.go`.
- Uses `Folder` as the model behind `/api/project` routes.
- Folders belong to users through `owner_id`.

### File Review Module

- Files: `api/v1/handler/file*.go`, `internal/services/file_service.go`, `internal/repository/file_repo.go`.
- Creates file rows, stores PDFs under `media/`, converts pages to images, uploads to OpenAI, calls the gRPC AI service, and stores page findings.
- Uses WebSockets to stream progress.

### Design Review Module

- Files: `api/v1/handler/design_review.go`, `internal/services/designService.go`.
- Uploads a PDF to OpenAI and calls the Responses API with the design-review prompt.
- The current service constructs a `DesignReview` but does not call `repo.Create` in `Create`; persistence should be checked before extending this module.

### Report Module

- Files: `api/v1/handler/report.go`, `internal/services/report.go`, `internal/repository/report.go`.
- Manages geotechnical projects, supporting files, topics/subtopics, assessment requirements, report settings, writing style profiles, and generated reports.
- Many write routes require at least 9 credits through `RequireCredits`.
- Uses Claude, OpenAI, local document extraction, OCR/PDF tools, and the gRPC client in different report workflows.

### Blog Module

- Files: `api/v1/handler/blog_handler.go`, `internal/services/blog_service.go`, `internal/repository/blog_repo.go`.
- Public read endpoints list/get blogs and serve images.
- Admin-only endpoints create/delete blogs.
- Images are saved under `blog/media`.

### Location Module

- Files: `api/v1/handler/location_handler.go`, `internal/services/location_service.go`.
- Wraps LocationIQ autocomplete and reverse geocoding.

### WebSocket Module

- Files: `api/v1/handler/websocketHandler.go`, `internal/ws`.
- `/api/ws?token=...` upgrades a connection and stores it by token/session ID.
- File review uses the JWT token string as the WebSocket session key.

## Background and Async Work

There are no cron jobs or queue workers. Background execution exists as in-process goroutines:

- Activation email after registration.
- Password reset email after reset request.
- File review processing after `POST /api/file`.
- Report-related extraction/generation paths in `internal/services/report.go`.
- Writing-style profile generation after uploaded files are saved.

These jobs are not persisted in a queue. A process crash can interrupt work.

## Error Handling and Logging

- Handlers return JSON errors such as `{"error": "message"}` or validation maps from `BindAndValidate`.
- There is no global exception handler/recovery customization beyond Gin defaults.
- Logging uses `log.Println`, `fmt.Println`, and package-level logs in services/handlers.
- Monitoring integration is not present.

## Security-Sensitive Areas

- `SECRET` must be configured for JWT signing/validation.
- `RequireAuth` uses HMAC JWT validation but assumes the `exp` claim is a float64.
- Some auth handlers read the `auth_token` cookie while most protected routes use the Bearer header.
- CORS currently allows only `localhost:3000` and `127.0.0.1:3000`.
- Uploaded file handling writes to local disk. Keep upload directories private unless intentionally served by protected endpoints.
- Stripe webhook endpoint intentionally has no JWT auth and relies on Stripe signature verification.
