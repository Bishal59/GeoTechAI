# Authentication and Authorization

## Authentication Model

The backend uses email/password authentication with bcrypt password hashes and JWT access tokens.

JWT tokens are:

- Created in `api/v1/handler/auth_login.go`.
- Signed with HMAC SHA-256 using `SECRET`.
- Valid for 30 days.
- Returned as `token` in the login response.
- Also stored as an `auth_token` HTTP-only cookie by the login handler.

JWT claims created by `createJWT`:

| Claim | Purpose |
| --- | --- |
| `userId` | User ID used by `RequireAuth`. |
| `email` | User email. |
| `isAdmin` | Admin flag at login time. |
| `geotechReport` | Product flag. |
| `pdfAnnotator` | Product flag. |
| `exp` | Unix expiration timestamp. |

## Login Flow

```mermaid
sequenceDiagram
    participant Client
    participant LoginHandler
    participant UserService
    participant UserRepo
    participant JWT

    Client->>LoginHandler: POST /api/auth/login
    LoginHandler->>UserService: Login(email, password)
    UserService->>UserRepo: GetByEmail(email)
    UserRepo-->>UserService: active user with company
    UserService->>UserService: bcrypt compare
    UserService-->>LoginHandler: user
    LoginHandler->>JWT: sign token with SECRET
    LoginHandler-->>Client: token + user + auth_token cookie
```

Important behavior: `UserRepository.GetByEmail` filters `is_active = true`. Newly registered users cannot log in until verified or otherwise activated.

## Registration and Verification

```mermaid
sequenceDiagram
    participant Client
    participant Handler
    participant UserService
    participant UserRepo
    participant TokenRepo
    participant SMTP

    Client->>Handler: POST /api/auth/register
    Handler->>Handler: accepted_terms + password validation
    Handler->>UserService: Register(...)
    UserService->>UserService: email uniqueness + bcrypt hash
    UserService->>UserRepo: CreateWithTX(user, company)
    UserService->>TokenRepo: Create verification token
    UserService-->>SMTP: Send activation email goroutine
    Handler-->>Client: success message

    Client->>Handler: POST /api/auth/verify?link=token
    Handler->>UserService: VerifyUser(token)
    UserService->>TokenRepo: GetByToken
    UserService->>UserRepo: Set IsActive true
    UserService->>TokenRepo: Mark Used true
```

The activation link is built with:

```text
WEB_FRONTEND_URL + /auth/verify?link=<token>
```

## Password Reset

```mermaid
sequenceDiagram
    participant Client
    participant Handler
    participant UserService
    participant TokenRepo
    participant SMTP

    Client->>Handler: POST /api/auth/forgot
    Handler->>UserService: RequestPasswordReset(email)
    UserService->>TokenRepo: Create password reset token
    UserService-->>SMTP: Send reset email goroutine
    Handler-->>Client: generic message

    Client->>Handler: POST /api/auth/reset?link=token
    Handler->>Handler: Validate new password
    Handler->>UserService: ResetPassword(token, password)
    UserService->>TokenRepo: GetByToken
    UserService->>UserService: bcrypt hash
    UserService->>UserRepo: Save user, IsActive true
    UserService->>TokenRepo: Mark Used true
```

Password rules from `internal/pkg/validations/password.go`:

- Minimum 8 characters.
- Must include uppercase, lowercase, digit, and special character.
- Rejects common weak passwords: `password123`, `12345678`, `qwerty123`, `password`, `123456789`, `1234567890`.

## Authorization Middleware

### `RequireAuth`

File: `api/middleware/require_auth.go`

Behavior:

1. Reads `Authorization` header.
2. Strips `Bearer ` prefix.
3. Parses JWT with HMAC and `SECRET`.
4. Checks `exp`.
5. Reads `userId` claim.
6. Loads user from DB.
7. Stores:
   - `authUser`: `middleware.AuthUser`
   - `tokenString`: raw token string

`AuthUser` contains:

```go
type AuthUser struct {
    ID      uint
    Email   string
    Role    string
    IsAdmin bool
}
```

### `RequireAdmin`

File: `api/middleware/is_admin.go`

Requires `authUser` to already be present. Loads the user from DB and allows the request if:

```go
dbUser.IsAdmin || dbUser.Role == "admin"
```

Otherwise returns `403 {"error":"Admin access required"}`.

### `RequireCredits`

File: `api/middleware/require_credits.go`

Requires `authUser` to already be present. Loads the user and requires:

```go
dbUser.Credits >= 9
```

Otherwise returns:

```json
{
  "error": "Insufficient credits",
  "credits": 0
}
```

## Protected Route Layout

In `api/v1/handler/handler.go`, public routes are registered first. Then `rg.Use(middleware.RequireAuth)` is applied to the shared `/api` group. Everything registered after that point requires Bearer auth unless the handler applies additional guards.

```mermaid
flowchart TD
    API[/api group] --> Public[auth login/register/reset/verify, auth me, Stripe webhook, public blog reads]
    API --> UseAuth[rg.Use RequireAuth]
    UseAuth --> Authenticated[project, file, design, payments, locations, reports reads]
    Authenticated --> Admin[RequireAdmin admin/blog writes]
    Authenticated --> Credits[RequireCredits report writes]
```

## Cookies vs Bearer Tokens

Most protected routes use the Bearer token middleware. A few handlers read `auth_token` cookie directly:

- `GET /api/auth/me`
- `POST /api/auth/change`

This means Swagger Bearer auth works for normal protected routes, but `auth/change` also needs the cookie set by login in the same browser context.

## Session and WebSocket Handling

- `GET /api/ws?token=...` upgrades to WebSocket.
- The handler stores the connection in `ws.Manager` by `token`.
- `CreateFile` passes the raw JWT token string as `sessionID`.
- `UploadFilesParallel` looks up the WebSocket by that token and streams processing events.

There is no durable session store or refresh token implementation.

## Refresh Tokens

Refresh tokens are not implemented. Access tokens last 30 days.

## Security Caveats

- `SECRET` is required but absent from `.env.example`; add it before running.
- Token lookup for verification/reset does not currently reject already used or expired tokens in service code.
- `RequireAuth` assumes `claims["exp"]` exists and is a float64.
- CORS allows only `http://localhost:3000` and `http://127.0.0.1:3000`.
- There is no rate limiting middleware.
- Stripe webhook relies on `STRIPE_WEBHOOK_SECRET`; keep it secret and verify it exists in production.
