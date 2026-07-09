# Review AI Backend

Review AI Backend is a Go/Gin API for user onboarding, project/file review workflows, geotechnical report generation, blog publishing, Stripe credit purchases, LocationIQ address lookup, and AI-assisted document analysis.

The service uses Gin for HTTP routing, GORM for PostgreSQL persistence, JWT Bearer authentication, SMTP for account emails, Stripe Checkout/webhooks for credit purchases, LocationIQ for geocoding, OpenAI/Claude for LLM workflows, gRPC for ChatGPT-style document processing, and WebSockets for real-time file review progress.

## Documentation

Start here, then drill into the topic-specific files:

- [Architecture](docs/Architecture.md)
- [API](docs/API.md)
- [Database](docs/Database.md)
- [Authentication](docs/Authentication.md)
- [Deployment](docs/Deployment.md)
- [Troubleshooting](docs/Troubleshooting.md)
- [Developer Guide](docs/Developer-Guide.md)

Swagger UI is mounted at:

```text
http://localhost:4000/swagger/index.html
```

The OpenAPI document is provided by the `docs` Go package and registered from `cmd/server/setup.go`.

## High-Level Architecture

```mermaid
flowchart LR
    Client[Frontend / API client] --> Gin[Gin HTTP server]
    Gin --> Middleware[Auth, Admin, Credits, CORS]
    Middleware --> Handler[api/v1/handler]
    Handler --> Service[internal/services]
    Service --> Repo[internal/repository]
    Repo --> DB[(PostgreSQL)]
    Service --> Stripe[Stripe]
    Service --> SMTP[SMTP]
    Service --> LocationIQ[LocationIQ]
    Service --> OpenAI[OpenAI]
    Service --> Claude[Claude API]
    Service --> GRPC[gRPC ChatGPT service]
    Service --> WS[WebSocket manager]
    Service --> FS[(uploads/, media/, blog/media/)]
```

## Core Features

- Email/password registration, login, verification, password reset, and password change.
- JWT Bearer authentication and admin/credit middleware.
- Company creation/upsert during registration.
- Admin user listing and manual credit adjustment.
- Stripe Checkout for credit purchases and webhook-driven credit allocation.
- Project/folder and file review workflows.
- PDF/image/document analysis using OpenAI, Claude, gRPC, OCR, and PDF conversion utilities.
- Geotechnical report projects, topics, subtopics, assessment requirements, generated reports, and report settings.
- Blog CRUD for admins and public blog listing/media serving.
- Location search and reverse geocoding through LocationIQ.
- WebSocket session tracking for long-running file review progress.

## Prerequisites

Install these before local development:

- Go matching the project toolchain in `go.mod` (`go 1.24.0`, `toolchain go1.24.4`). The GitHub Actions workflow currently installs Go `1.22`; align it before production builds if the toolchain is unavailable on CI.
- PostgreSQL.
- Tesseract OCR and Leptonica:

```bash
sudo apt-get update
sudo apt-get install -y tesseract-ocr libtesseract-dev libleptonica-dev
```

- Poppler tools for PDF conversion:

```bash
sudo apt-get install -y poppler-utils
```

- macOS equivalents:

```bash
brew install tesseract leptonica poppler
```

- Stripe CLI if testing webhooks locally.
- A reachable gRPC service at `localhost:50051` for the file/report workflows that call `grpcclient.NewGRPCClient("localhost:50051")`.

## Environment Setup

Copy the example environment file and fill in secrets:

```bash
cp .env.example .env
```

Required variables used by the current implementation:

| Variable | Purpose |
| --- | --- |
| `PORT` | Intended HTTP port. Gin currently uses `r.Run()` without passing this value, so set `GIN_MODE` and run with `PORT` only after updating startup if needed. Default Gin port is `8080`. Existing README/workflows assume `4000` in places. |
| `DNS` | PostgreSQL DSN consumed by `db/initializers.ConnectDB`. |
| `SECRET` | HMAC secret for JWT creation and validation. This is required but is missing from `.env.example`; add it locally. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PWD`, `DEFAULT_EMAIL` | SMTP account email delivery. |
| `COMPANY_NAME` | Injected into account and password-reset emails. |
| `WEB_FRONTEND_URL` | Used for verification/reset links and Stripe success/cancel URLs. |
| `LOCATIONIQ_API_KEY` | LocationIQ autocomplete/reverse geocoding. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe Checkout and webhook verification. |
| `OPENAI_API_KEY` | OpenAI file and response API usage. |
| `CLAUDE_API_KEY`, `CLAUDE_API_BASE_URL`, `CLAUDE_MODEL` | Claude report/document generation. The code defaults base URL/model if absent. |
| `GIN_MODE` | Gin runtime mode, usually `debug` locally and `release` in production. |
| `LLM_API` | Referenced by `internal/helpers/send_llm.go`; legacy helper path. |

## Local Development

```bash
go mod download
cp .env.example .env
# edit .env, especially DNS and SECRET
createdb review_ai
go run ./db/migrate
go run ./db/seed
go run ./cmd/server
```

If using the default `r.Run()` call, the API listens on `:8080`.

Useful URLs:

```text
API base:    http://localhost:8080/api
Swagger UI: http://localhost:8080/swagger/index.html
```

## Testing

```bash
go test ./...
```

The `tests` package connects to PostgreSQL through `DNS`, so the database must be reachable.

## Stripe Webhook Testing

```bash
stripe login
stripe listen --forward-to localhost:8080/api/payments/webhook
```

Copy the emitted webhook secret into:

```env
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxxx
```

## Repository Map

| Path | Purpose |
| --- | --- |
| `cmd/server` | HTTP server entry point and application wiring. |
| `api/v1/handler` | Gin route registration and controller methods. |
| `api/middleware` | CORS, JWT auth, admin guard, credit guard. |
| `api/v1/dto` | Request/response DTOs used by handlers and services. |
| `internal/services` | Business logic and external integrations. |
| `internal/repository` | GORM database access layer. |
| `internal/domain/model` | GORM entities/tables. |
| `internal/helpers` | Email, token, PDF/image, LLM, report utility helpers. |
| `internal/pkg` | Validation, pagination, prompt, and email template packages. |
| `db/migrate` | AutoMigrate command. |
| `db/seed` | Admin seed command. |
| `docs` | Swagger Go package plus generated Markdown developer documentation. |

## Important Notes

- `db/migrate` uses GORM `AutoMigrate`; it does not run versioned migrations.
- JWT tokens are signed with `SECRET` and expire after 30 days.
- `RequireAuth` reads Bearer tokens from the `Authorization` header. Some auth handlers also read the `auth_token` cookie.
- Report write/generation routes are protected by `RequireCredits`, which requires at least 9 credits.
- Several long-running workflows run in goroutines and may fail silently except for logs/WebSocket messages.




Rolling Back a Specific Number of Versions----> go run ./db/migrate -steps=-1
Tear Down Entire Database (Down)-----> go run ./db/migrate -dir=down
Apply all migrations ----> go run ./db/migrate

