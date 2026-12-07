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
