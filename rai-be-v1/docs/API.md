# API Documentation

The API is mounted under `/api`. Swagger UI is mounted outside the API group at:

```text
http://localhost:4000/swagger/index.html
```

If the app is run with the current `r.Run()` call and no address argument, Gin defaults to:

```text
http://localhost:8080/swagger/index.html
```

The OpenAPI document is registered from `docs/docs.go` and served by `gin-swagger` in `cmd/server/setup.go`.

## Authentication

Most protected endpoints require:

```http
Authorization: Bearer <jwt>
```

Swagger workflow:

1. Execute `POST /api/auth/login`.
2. Copy the returned `token`.
3. Click `Authorize` in Swagger UI.
4. Enter `Bearer <token>`.
5. Execute protected endpoints.

## Response Patterns

Common formats in the implementation:

```json
{"error": "message"}
```

```json
{"message": "operation completed"}
```

Validation errors from `BindAndValidate`:

```json
{
  "validations": {
    "Field": "Field is required"
  }
}
```

Pagination responses:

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

## Endpoint Inventory

### Public / Semi-Public

| Method | URL | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/api/ws?token=...` | WebSocket upgrade and session registration. | Query token only |
| `POST` | `/api/auth/login` | Login with email/password; returns JWT and sets `auth_token` cookie. | Public |
| `POST` | `/api/auth/register` | Create user/company and send verification email. | Public |
| `POST` | `/api/auth/forgot` | Request password reset email. | Public |
| `POST` | `/api/auth/reset?link=...` | Reset password using token. | Public |
| `POST` | `/api/auth/verify?link=...` | Activate user account using token. | Public |
| `GET` | `/api/auth/me` | Reads `auth_token` cookie and returns current user. | Cookie |
| `POST` | `/api/payments/webhook` | Stripe webhook. Verifies `Stripe-Signature`. | Stripe signature |
| `GET` | `/api/blog` | List blogs. | Public |
| `GET` | `/api/blog/:id` | Get blog by numeric ID. | Public |
| `GET` | `/api/blog/media/:name` | Serve blog image from `blog/media` or legacy upload path. | Public |

### Authenticated

All routes after the public block use `RequireAuth` at the router group level.

| Method | URL | Description | Extra Guard |
| --- | --- | --- | --- |
| `POST` | `/api/auth/change` | Change password. Handler additionally reads `auth_token` cookie. | Bearer + cookie |
| `POST` | `/api/payments/create-checkout` | Create Stripe Checkout URL for credits. | Bearer |
| `GET` | `/api/project` | Paginated folders/projects for current user. | Bearer |
| `POST` | `/api/project` | Create folder/project container. | Bearer |
| `GET` | `/api/project/:id` | Get folder by ID. | Bearer |
| `GET` | `/api/project/list/:id` | List files in folder/project. | Bearer |
| `GET` | `/api/file` | Paginated files for current user. | Bearer |
| `POST` | `/api/file` | Create file review and start async processing. | Bearer |
| `GET` | `/api/file/:id` | Get file review by ID. | Bearer |
| `GET` | `/api/media/:name` | Serve protected media if owner or public. | Bearer |
| `GET` | `/api/design` | Paginated design reviews. | Bearer |
| `POST` | `/api/design` | Upload design file and run OpenAI response workflow. | Bearer |
| `GET` | `/api/report/project` | List report projects owned by current user. | Bearer |
| `GET` | `/api/report/project/:id` | Get report project. | Bearer |
| `GET` | `/api/report/project/:id/topics` | List topics and subtopics. | Bearer |
| `GET` | `/api/report/project/:id/report` | Get generated report. | Bearer |
| `GET` | `/api/report/project/:id/assessment-requirements` | List assessment requirements. | Bearer |
| `GET` | `/api/report/uploads/:filename` | Serve uploaded project file if owner. | Bearer |
| `GET` | `/api/report/settings` | Get report settings. | Bearer |
| `GET` | `/api/report/report-settings/logo` | Serve saved report logo. | Bearer |
| `GET` | `/api/location/search?q=...` | LocationIQ autocomplete. | Bearer |
| `GET` | `/api/location/reverse?lat=...&lng=...` | LocationIQ reverse geocode. | Bearer |

### Credit-Gated Report Writes

These routes use `RequireCredits`, which requires the authenticated user to have at least 9 credits.

| Method | URL | Description |
| --- | --- | --- |
| `POST` | `/api/report/project` | Create report project with supporting files. |
| `PATCH` | `/api/report/project/:id` | Update report project fields and optional files. |
| `POST` | `/api/report/project/:id/topics` | Create custom topic. |
| `PUT` | `/api/report/project/:id/topics` | Bulk update topics. |
| `POST` | `/api/report/subtopic` | Create subtopic. |
| `DELETE` | `/api/report/subtopic/:id` | Delete subtopic and adjust ordering. |
| `POST` | `/api/report/project/:id/generate-report` | Start report generation. |
| `PUT` | `/api/report/topic/:id/subtopics` | Bulk update subtopics. |
| `POST` | `/api/report/topic/:id/bulk-subtopics` | Replace subtopics for a topic. |
| `DELETE` | `/api/report/topic/:id` | Delete topic and adjust ordering. |
| `POST` | `/api/report/project/:id/assessment-requirements` | Create assessment requirement. |
| `PATCH` | `/api/report/assessment-requirement/:id` | Update assessment requirement. |
| `DELETE` | `/api/report/assessment-requirement/:id` | Delete assessment requirement. |
| `POST` | `/api/report/settings` | Upsert report settings and optional logo. |
| `POST` | `/api/report/project/:id/assessment-requirements/bulk` | Replace assessment requirements. |
| `POST` | `/api/report/project/:id/topics/create-with-subtopics` | Create topic with subtopics. |
| `POST` | `/api/report/writing-style` | Upload files and generate writing style profile. |

### Admin

Requires `RequireAuth` and `RequireAdmin`.

| Method | URL | Description |
| --- | --- | --- |
| `GET` | `/api/admin/users` | Paginated user list with filters. |
| `POST` | `/api/admin/users/:userId/credits/add` | Add credits. |
| `POST` | `/api/admin/users/:userId/credits/deduct` | Deduct credits. |
| `GET` | `/api/admin/projects?user_id=...` | List all projects, optionally by owner. |
| `POST` | `/api/blog` | Create blog with multipart fields/images. |
| `DELETE` | `/api/blog/:id` | Delete blog and local images. |

## Important Payloads

### Login

`POST /api/auth/login`

```json
{
  "email": "admin@admin.com",
  "password": "admin@123"
}
```

Returns:

```json
{
  "token": "jwt",
  "user": {
    "id": 1,
    "email": "admin@admin.com",
    "is_active": true
  }
}
```

### Register

`POST /api/auth/register`

```json
{
  "company_name": "Example Co",
  "email": "user@example.com",
  "full_name": "Example User",
  "password": "StrongPass123!",
  "phone_number": "123456789",
  "accepted_terms": true,
  "geotech_report": true,
  "pdf_annotator": true
}
```

### Create Checkout

`POST /api/payments/create-checkout`

```json
{
  "credit_amount": 25
}
```

Returns:

```json
{
  "checkout_url": "https://checkout.stripe.com/..."
}
```

### Create Folder/Project Container

`POST /api/project`

```json
{
  "name": "Client Project",
  "domain": "geotechnical"
}
```

### Create File Review

`POST /api/file`

Content type: `multipart/form-data`

| Field | Required | Notes |
| --- | --- | --- |
| `name` | yes | Display/file name. |
| `system` | yes | System context. |
| `asset` | yes | Asset context. |
| `projectID` | yes | Folder ID. |
| `path` | yes | Initial path. |
| `file` | optional in DTO, but processing expects an uploaded PDF. |

### Create Report Project

`POST /api/report/project`

Content type: `multipart/form-data`

Key fields:

- `client_name`
- `project_address`
- `proposed_development`
- `observation_narrative`
- `compliance_status`
- `deviation_reason`
- `number_of_boreholes`
- `targeted_from_depth`
- `targeted_to_depth`
- `rig_used`
- `methodology`
- `lead_author`
- `technical_reviewer`
- `site_description`
- `proposal_text_context`
- `latitude`, `longitude`, `place_id`, `street_name`
- `supporting_files` one or more PDF/DOCX files, required by handler
- optional `template_file`, `proposal_file`, `site_image`

### Topic and Subtopic Payloads

Create topic:

```json
{
  "title": "Site Conditions",
  "order": 1
}
```

Bulk update topics:

```json
{
  "topics": [
    {
      "id": 1,
      "title": "Site Conditions",
      "order": 1,
      "is_selected": true
    }
  ]
}
```

Create subtopic:

```json
{
  "topic_id": 1,
  "title": "Groundwater",
  "order": 1
}
```

Generate report:

```json
{
  "title": "Geotechnical Investigation Report"
}
```

### Assessment Requirements

```json
{
  "title": "Assess bearing capacity",
  "description": "Discuss bearing capacity for proposed structures."
}
```

Bulk replace:

```json
{
  "requirements": [
    {
      "title": "Assess bearing capacity",
      "description": "Discuss bearing capacity for proposed structures."
    }
  ]
}
```

### Report Settings

`POST /api/report/settings` supports JSON in code and multipart in Swagger UI. Multipart also accepts `logo`.

```json
{
  "abn_number": "123",
  "acn_number": "456",
  "email": "reports@example.com",
  "phone": "+1 555 0000",
  "fax": "",
  "address": "1 Example Street",
  "company_name": "Example Co",
  "website": "https://example.com"
}
```

### Blog Create

`POST /api/blog`

Content type: `multipart/form-data`, admin only.

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | Blog title. |
| `description` | yes | Body/content. |
| `tags`, `tags[]` | no | Repeated values or comma-separated `tags`. |
| `images`, `images[]`, `image` | no | One or more images. |

## Swagger Maintenance

The current Swagger implementation is centralized in `docs/docs.go`. When adding or changing routes:

1. Update `api/v1/handler/handler.go` or module route registration.
2. Update request/response DTOs if needed.
3. Update `docs/docs.go` path definitions.
4. Run:

```bash
gofmt -w docs/docs.go
go test ./...
```
