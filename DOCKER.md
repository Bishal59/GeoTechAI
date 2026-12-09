# Run with Docker

Install Docker with Linux containers and Docker Compose v2. From the repository root:

```powershell
Copy-Item .env.example .env
Copy-Item rai-be-v1/.env.example rai-be-v1/.env
```

Skip either copy if that `.env` already exists. Edit the root `.env` to set a
random database password and JWT `SECRET`. Set SMTP, AI, Stripe, and LocationIQ
credentials as needed in `rai-be-v1/.env`. Compose supplies the container database
address, HTTP port, JWT secret, frontend URL, and gRPC address separately.

```sh
docker compose up --build -d
docker compose logs -f backend frontend
```

- Frontend: http://localhost:1420/app/
- Backend / Swagger: http://localhost:4000/swagger/index.html
- PostgreSQL is private to the Compose network. Migrations run after it is ready,
  and the API starts only after migrations succeed.
- Database, uploads, media, and blog images persist in named Docker volumes.

This runs the browser frontend. Native Tauri desktop features still require the
desktop application. Nginx serves the SPA and proxies `/api/`, including WebSockets.
The Go image includes Tesseract and Poppler and compiles with CGO enabled.

The separate document-processing gRPC server is not included in this repository.
For workflows that use it, run that service on the host at port 50051 or set
`GRPC_ADDR` in the root `.env` to a reachable server. External integrations need
their corresponding credentials; SMTP is needed for account emails.

Ports bind to localhost for local use. Hosting remotely also requires configuring
the public frontend URL, CORS, HTTPS, and the existing hardcoded blog media URLs.

```sh
docker compose down          # Stop services; preserve data
docker compose up --build -d # Rebuild after source changes
```

`docker compose down -v` also deletes the database and uploaded files.

## Claude credentials and MiraiAPI

Set `CLAUDE_API_KEY` in `rai-be-v1/.env` to the key issued by the provider you use.
`ANTHROPIC_API_KEY` is a fallback only when `CLAUDE_API_KEY` is empty.
The key and endpoint must belong to the same provider. For a MiraiAPI key, set:

```dotenv
CLAUDE_API_BASE_URL="https://api.miraiapi.com/v1/messages"
```

For a direct Anthropic key, use `https://api.anthropic.com/v1/messages`.
This application's `CLAUDE_API_BASE_URL` is the full Messages endpoint, including
`/v1/messages`; the Go client does not append a path. Set `CLAUDE_MODEL` to a model
available to your provider key. See [MiraiAPI's connection guide](https://miraiapi.com/usage/).

After changing the environment file, recreate the backend to load the new values:

```sh
docker compose up -d --no-deps --force-recreate backend
```

`docker compose restart backend` does not reload environment changes. A `200` or
`201` from a project endpoint confirms the project operation, but AI extraction
can still fail separately; check the backend's `[PROPOSAL]` and `[UPDATE]` logs.

Full-report generation and the laboratory-text fallback use streaming internally
to avoid the provider's idle proxy timeout (`524`) during long responses. The
report endpoint still waits for complete output before returning. Interrupted or
token-limited responses are rejected, and generation failures return an error
without deducting report credits. An empty failed report can be retried through
the same generation endpoint; existing report content is preserved.
