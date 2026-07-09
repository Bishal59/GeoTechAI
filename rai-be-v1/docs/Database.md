# Database Documentation

The project uses PostgreSQL through GORM. The migration command is `db/migrate`, which calls `AutoMigrate` for all known models.

```bash
go run ./db/migrate
```

There are no versioned migration files. Schema evolution currently depends on GORM model changes.

## Migrated Models

`db/migrate/migrate.go` migrates:

- `User`
- `VerificationToken`
- `Folder`
- `File`
- `DesignReview`
- `Findings`
- `Company`
- `Project`
- `ReportTopic`
- `SubTopic`
- `Report`
- `ReportSection`
- `ReportSubSection`
- `AssessmentRequirement`
- `SupportingFile`
- `ReportSettings`
- `Blog`
- `BlogImage`
- `Tag`

GORM also creates the many-to-many join table for `Blog.Tags` named `blog_tags`.

## ER Diagram

```mermaid
erDiagram
    COMPANIES ||--o{ USERS : has
    USERS ||--o{ VERIFICATION_TOKENS : has
    USERS ||--o{ FOLDERS : owns
    FOLDERS ||--o{ FILES : contains
    FILES ||--o{ FINDINGS : has
    USERS ||--o{ DESIGN_REVIEWS : owns
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ SUPPORTING_FILES : has
    PROJECTS ||--o{ REPORT_TOPICS : has
    REPORT_TOPICS ||--o{ SUB_TOPICS : has
    PROJECTS ||--o{ ASSESSMENT_REQUIREMENTS : has
    PROJECTS ||--o| REPORTS : has
    REPORTS ||--o{ REPORT_SECTIONS : has
    REPORT_SECTIONS ||--o{ REPORT_SUB_SECTIONS : has
    USERS ||--o| REPORT_SETTINGS : has
    BLOGS ||--o{ BLOG_IMAGES : has
    BLOGS }o--o{ TAGS : blog_tags
```

## Tables

GORM embeds `gorm.Model` or `*gorm.Model` on most models, which adds:

- `id`
- `created_at`
- `updated_at`
- `deleted_at`

Soft deletes are therefore present for these tables unless a model does not embed `gorm.Model`.

### companies

Purpose: Company account shared/linked by users.

| Column | Notes |
| --- | --- |
| `name` | `not null`, `uniqueIndex`, size 255. |
| `email` | nullable pointer string. |
| `phone` | size 20. |
| `address` | text. |
| `website` | size 255. |
| `tax_id` | nullable pointer string, size 50, `uniqueIndex`. |
| `industry` | string. |
| `is_active` | default true. |
| `geotech_report` | feature flag, default false. |
| `pdf_annotator` | feature flag, default false. |

Relationships:

- One company has many users through `users.company_id`.

### users

Purpose: Login identity, permissions, credits, product flags, writing style profile.

| Column | Notes |
| --- | --- |
| `email` | unique, not null. |
| `full_name` | size 255. |
| `password_hash` | bcrypt hash, omitted from JSON. |
| `phone_number` | size 20. |
| `provider` | default `email`. |
| `is_verified` | default false. |
| `is_active` | default false. Login requires active user. |
| `company_id` | FK-style link to companies. |
| `terms_accepted_at` | nullable timestamp. |
| `credits` | default 18. |
| `role` | default `user`. |
| `is_admin` | default false. |
| `geotech_report` | product flag. |
| `pdf_annotator` | product flag. |
| `writing_style_profile` | text, hidden from JSON. |

Relationships:

- Belongs to company.
- Has many projects through `owner_id`.
- Has many folders through `owner_id`.
- Has many design reviews through `owner_id`.
- Has one report settings row by `user_id`.

### verification_tokens

Purpose: Email verification and password reset tokens.

| Column | Notes |
| --- | --- |
| `id` | primary key. |
| `user_id` | not null. |
| `token` | unique index. |
| `type` | indexed; examples from constants are email verification and password reset. |
| `expires_at` | token expiry. |
| `used` | marks consumed tokens. |

Important implementation note: `GetByToken` fetches by token only. The service marks tokens used but does not currently enforce `used=false` or `expires_at` checks before applying verification/reset.

### folders

Purpose: Project-like containers for file reviews. Exposed through `/api/project`.

| Column | Notes |
| --- | --- |
| `name` | not null. |
| `owner_id` | owning user. |
| `domain` | domain context used in prompt generation. |
| `discipline` | discipline context used in prompt generation. |
| `is_public` | default false. |

Relationships:

- Belongs to user.
- Has many files.

### files

Purpose: Uploaded document review records and AI output.

| Column | Notes |
| --- | --- |
| `folder_id` | parent folder. |
| `name` | display name. |
| `type` | not null; file service sets design-review task constant. |
| `path` | local path. |
| `output` | serialized output. |
| `system` | prompt context. |
| `asset` | prompt context. |
| `is_public` | default false. |

Relationships:

- Belongs to folder.
- Has many findings.

### findings

Purpose: Page-level output for file reviews.

| Column | Notes |
| --- | --- |
| `file_id` | parent file. |
| `page_number` | page index/number. |
| `content` | finding content, usually JSON serialized as string. |

### design_reviews

Purpose: Design review outputs from OpenAI response workflows.

| Column | Notes |
| --- | --- |
| `owner_id` | not null, user owner. |
| `path` | optional source path. |
| `output` | model output. |
| `is_public` | default false. |

Implementation note: `DesignService.Create` currently returns a constructed `DesignReview` but does not persist it with `DesignRepository.Create`.

### projects

Purpose: Geotechnical report project and source document metadata.

| Column | Notes |
| --- | --- |
| `owner_id` | indexed. |
| `client_name` | not null. |
| `project_address`, `street_name`, `place_id` | text location fields. |
| `latitude`, `longitude` | default 0. |
| `proposed_development` | text. |
| `observation_narrative` | text. |
| `compliance_status` | default true. |
| `deviation_reason` | text. |
| `proposal_file_path`, `template_file_path`, `supporting_file_path` | local paths. |
| `proposal_file_summary`, `supporting_file_summary` | text summaries. |
| `number_of_boreholes` | default 0. |
| `targeted_from_depth`, `targeted_to_depth` | default 0. |
| `rig_used` | text enum-like value. |
| `methodology`, `lead_author`, `technical_reviewer`, `site_description` | text/string metadata. |
| `site_image_path`, `site_image_info` | text. |
| `site_inspection_date` | nullable timestamp. |
| `proposal_text_context` | text. |

Relationships:

- Belongs to user through `owner_id`.
- Has many supporting files.
- Has many topics.
- Has one report.
- Has many assessment requirements.

### supporting_files

Purpose: Multiple supporting files attached to a report project.

| Column | Notes |
| --- | --- |
| `project_id` | indexed, not null. |
| `file_path` | text, not null. |
| `file_name` | text. |

### report_topics

Purpose: Ordered report topics.

| Column | Notes |
| --- | --- |
| `project_id` | indexed, not null. |
| `title` | not null. |
| `order` | default 0. |
| `is_selected` | default true. |
| `is_custom` | default false. |

Relationships:

- Has many subtopics.

### sub_topics

Purpose: Ordered subtopics under report topics.

| Column | Notes |
| --- | --- |
| `topic_id` | indexed, not null. |
| `title` | not null. |
| `order` | default 0. |

### assessment_requirements

Purpose: Project-specific assessment requirements used in report generation/topic updates.

| Column | Notes |
| --- | --- |
| `project_id` | indexed, not null. |
| `title` | not null. |
| `description` | text. |

### reports

Purpose: Generated report root record.

| Column | Notes |
| --- | --- |
| `project_id` | unique index, not null. |
| `title` | not null. |
| `status` | text; defaults to `pending`. Values in code: `pending`, `processing`, `completed`, `failed`. |

Relationships:

- Belongs to project.
- Has many sections.

### report_sections

Purpose: Top-level generated report sections.

| Column | Notes |
| --- | --- |
| `report_id` | indexed, not null. |
| `title` | not null. |
| `order` | default 0. |
| `content_html` | text. |

### report_sub_sections

Purpose: Nested report subsections.

| Column | Notes |
| --- | --- |
| `section_id` | indexed, not null. |
| `title` | not null. |
| `order` | default 0. |
| `content_html` | text. |

### report_settings

Purpose: Per-user report company/contact/logo settings.

| Column | Notes |
| --- | --- |
| `user_id` | unique index, not null. |
| `abn_number` | varchar(20). |
| `acn_number` | varchar(20). |
| `email` | varchar(255). |
| `phone` | varchar(30). |
| `fax` | varchar(30). |
| `address` | varchar(500). |
| `company_name` | varchar(255). |
| `website` | varchar(255). |
| `logo_path` | varchar(500). |

### blogs

Purpose: Public blog posts.

| Column | Notes |
| --- | --- |
| `title` | not null. |
| `slug` | not null, unique index. |
| `description` | text, not null. |

Relationships:

- Has many blog images.
- Many-to-many with tags through `blog_tags`.

### blog_images

Purpose: Image metadata for blogs.

| Column | Notes |
| --- | --- |
| `blog_id` | indexed, not null. |
| `file_name` | text. |
| `path` | text, not null. |

### tags

Purpose: Blog tags.

| Column | Notes |
| --- | --- |
| `title` | size 255, not null, unique index. |

## Data Flow Notes

- User registration wraps company upsert and user creation in a GORM transaction.
- Blog creation wraps blog creation, tag association, and image row creation in a transaction.
- Report repository has transaction helpers for replacing assessment requirements and subtopics.
- File/report uploads save local files under `media/`, `uploads/`, `uploads/logos`, `uploads/writing_style`, and `blog/media` depending on module.
- Soft-deleted rows may remain in tables because most models embed `gorm.Model`.

## Seed Data

`go run ./db/seed` creates:

- User: `admin@admin.com`
- Password: `admin@123`
- `is_active=true`, `is_verified=true`, `is_admin=true`, `role=admin`
- Company: `Admin Company`

The seed uses bcrypt and `UserRepository.CreateWithTX`.
