# Troubleshooting Guide

## Application Will Not Start

### Missing `.env`

`config.LoadEnvVariables` logs an error if `.env` is missing but does not stop startup. If required variables are absent, later code fails.

Check:

```bash
cp .env.example .env
```

Add missing `SECRET`.

### Database Connection Panic

`initializers.ConnectDB` panics with:

```text
Failed to connect to PostgreSQL database!
```

Check:

```bash
echo "$DNS"
psql "$DNS"
```

Common causes:

- PostgreSQL is not running.
- Database does not exist.
- Wrong user/password/port.
- Tests are running in an environment that cannot access localhost PostgreSQL.

### gRPC Client Fails

`SetupApp` calls:

```go
grpcclient.NewGRPCClient("localhost:50051")
```

If this fails, startup logs `unable to create grpc client` and exits. Start the gRPC service or make the endpoint configurable before deploying elsewhere.

## Swagger UI Not Opening

Check the port. Current code uses:

```go
r.Run()
```

Gin defaults to `:8080`.

Try:

```text
http://localhost:8080/swagger/index.html
```

If you update startup to use `PORT=4000`, use:

```text
http://localhost:4000/swagger/index.html
```

## Login Fails After Registration

Login only retrieves active users:

```go
Where(&model.User{Email: email, IsActive: true})
```

New users must verify email first through `/api/auth/verify?link=...`.

## Verification or Password Reset Links Fail

Check:

- `WEB_FRONTEND_URL`
- SMTP variables
- Token exists in `verification_tokens`
- Token has not been manually deleted

Implementation caveat: service code marks tokens used but does not enforce `used=false` or expiry before using a token.

## Protected Endpoint Returns 401

Check the header:

```http
Authorization: Bearer <token>
```

Also check:

- `SECRET` matches the one used at login.
- Token has not expired.
- User still exists.

For `/api/auth/change`, the handler also reads the `auth_token` cookie.

## Admin Endpoint Returns 403

The user must have either:

```text
is_admin = true
```

or:

```text
role = "admin"
```

Seed admin:

```bash
go run ./db/seed
```

Default seeded credentials:

```text
admin@admin.com / admin@123
```

## Report Write Endpoint Returns Insufficient Credits

Report mutation/generation routes use `RequireCredits`, requiring at least 9 credits.

Add credits as admin:

```http
POST /api/admin/users/{userId}/credits/add
Authorization: Bearer <admin-token>

{"amount": 20, "reason": "manual top-up"}
```

Or use Stripe Checkout and the webhook flow.

## Stripe Checkout Works But Credits Do Not Increase

Check:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- Stripe CLI forwarding URL
- Webhook reaches `/api/payments/webhook`
- `Stripe-Signature` header is present
- Event type is `checkout.session.completed`
- Session `payment_status` is `paid`
- Metadata contains `user_id` and `credit_amount`

Local webhook forwarding:

```bash
stripe listen --forward-to localhost:8080/api/payments/webhook
```

## File Review Stalls

Likely causes:

- WebSocket not connected at `/api/ws?token=<jwt>`.
- `OPENAI_API_KEY` missing or invalid.
- gRPC service on `localhost:50051` unavailable.
- Uploaded file exceeds 25 MB.
- PDF conversion utilities missing.
- Upload directory cannot be written.

Check logs around:

- `websocket not connected`
- `file size exceeds 25MB limit`
- OpenAI upload errors
- gRPC `GetResponse` errors

## Report Generation Fails

Check:

- `CLAUDE_API_KEY`
- `OPENAI_API_KEY`
- PDF/DOCX extraction dependencies
- Uploaded file paths exist under `uploads`
- User owns the project
- Project has selected topics/subtopics

Report status values are:

- `pending`
- `processing`
- `completed`
- `failed`

## Location Search Fails

Check:

- `LOCATIONIQ_API_KEY`
- Query length at least 2 characters for search endpoint
- LocationIQ rate limits

Service returns explicit errors for non-200 and 429 responses.

## Email Sending Fails

Check:

- `SMTP_HOST`
- `SMTP_PORT` is numeric
- `SMTP_USERNAME`
- `SMTP_PWD`
- `DEFAULT_EMAIL`

`SendMail` logs SMTP errors and returns them to caller. Registration/reset email sends happen in goroutines, so email errors do not necessarily fail the original HTTP request.

## Upload or File Serving Fails

Check permissions for:

- `media`
- `uploads`
- `uploads/logos`
- `uploads/writing_style`
- `blog/media`

Protected media endpoints also verify ownership/public flags before serving files.

## Tests Fail

Run:

```bash
go test ./...
```

The `tests` package requires a real PostgreSQL connection. If tests fail with a DB connection panic, fix `DNS` or run PostgreSQL.

## Logs

The app currently logs to stdout/stderr through:

- `log.Println`
- `fmt.Println`
- Gin default request logger

There is no structured logger, log file path, or monitoring integration configured in the repository.
