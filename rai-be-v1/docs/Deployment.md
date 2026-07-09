# Deployment Guide

Deployment is defined in `.github/workflows/deploy.yml`.

## CI/CD Flow

```mermaid
flowchart TD
    Push[Push to main] --> Checkout[actions/checkout@v4]
    Checkout --> SetupGo[actions/setup-go@v5 go-version 1.22]
    SetupGo --> Apt[Install tesseract/leptonica]
    Apt --> SSH[Create SSH key and known_hosts]
    SSH --> Build[Build backend and migrate binaries]
    Build --> Tmp[Ensure remote ~/tmp]
    Tmp --> Upload[SCP binaries]
    Upload --> Remote[SSH remote deploy]
    Remote --> Move[Replace ~/backend and ~/migrate]
    Move --> Migrate[Run ./migrate]
    Migrate --> Restart[systemctl restart backend and nginx]
```

## Workflow Trigger

The workflow runs on:

```yaml
on:
  push:
    branches:
      - main
```

## Build Commands

The workflow builds two Linux AMD64 binaries:

```bash
GOOS=linux GOARCH=amd64 go build -o backend ./cmd/server/
GOOS=linux GOARCH=amd64 go build -o migrate ./db/migrate/
```

## System Dependencies in CI

The workflow installs:

```bash
sudo apt-get update
sudo apt-get install -y \
  tesseract-ocr \
  libtesseract-dev \
  libleptonica-dev
```

The README also recommends `poppler-utils`, because PDF conversion helpers commonly require Poppler tools.

## Required GitHub Secrets

| Secret | Purpose |
| --- | --- |
| `SSH_PRIVATE_KEY` | Private key used for deployment SSH/SCP. |
| `SSH_HOST` | Target server hostname/IP. |
| `SSH_USER` | Target server user. |

## Remote Server Assumptions

The deployment script assumes:

- The SSH user has a home directory at `/home/<SSH_USER>`.
- The server can run `~/backend` and `~/migrate`.
- `sudo systemctl restart backend` works for the deployment user.
- `sudo systemctl restart nginx` works for the deployment user.
- Environment variables or `.env` are available on the server where the binaries run.
- PostgreSQL is reachable from the server.
- Required system libraries are installed on the server, not only CI.

## Production Runtime Dependencies

Install these on the production host:

```bash
sudo apt-get update
sudo apt-get install -y \
  tesseract-ocr \
  libtesseract-dev \
  libleptonica-dev \
  poppler-utils
```

Also ensure:

- PostgreSQL is running and reachable through `DNS`.
- The gRPC service used by `grpcclient.NewGRPCClient("localhost:50051")` is running on the same host or update the code/config.
- Upload directories can be created/written by the backend user:
  - `uploads`
  - `uploads/logos`
  - `uploads/writing_style`
  - `media`
  - `blog/media`

## Environment Variables

Production needs the same variables listed in the README:

- `DNS`
- `SECRET`
- SMTP variables
- `WEB_FRONTEND_URL`
- `LOCATIONIQ_API_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `OPENAI_API_KEY`
- `CLAUDE_API_KEY`
- optional `CLAUDE_API_BASE_URL`
- optional `CLAUDE_MODEL`
- `GIN_MODE=release`

## Migration Behavior

The deployed `migrate` binary runs GORM `AutoMigrate`. It creates/updates schema for registered models, but it is not a versioned migration system. It should be treated carefully for destructive or complex schema changes.

## Current Deployment Risks

- Workflow sets up Go `1.22`, while `go.mod` declares `go 1.24.0` and `toolchain go1.24.4`. CI may download/use the toolchain if allowed, but the versions should be aligned.
- The server start command uses `r.Run()` with no explicit address, so Gin defaults to `:8080`. If systemd/nginx expects port `4000`, update startup to use `PORT`.
- The workflow installs OCR libraries in CI only. The runtime server also needs them.
- The gRPC endpoint is hard-coded to `localhost:50051`.

## Manual Deployment Equivalent

```bash
GOOS=linux GOARCH=amd64 go build -o backend ./cmd/server
GOOS=linux GOARCH=amd64 go build -o migrate ./db/migrate
scp backend migrate user@host:/home/user/tmp/
ssh user@host
mv ~/tmp/backend ~/
mv ~/tmp/migrate ~/
chmod +x ~/backend ~/migrate
./migrate
sudo systemctl restart backend
sudo systemctl restart nginx
```

## No Docker Configuration

No Dockerfile or docker-compose configuration exists in the repository.
