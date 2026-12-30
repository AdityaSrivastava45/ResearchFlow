# ResearchFlow — Design Document

Version 1.0, 30 December 2026. Companion to `docs/PRD.md` (authoritative requirements) and `docs/IMPLEMENTATION_PLAN.md` (roadmap). Short SRS pointer (U-03): goals G-01..G-06 in PRD §1.3, scope in §1.5, actors/roles in §3, functional requirements FR-001..076 in §4, non-functional NFR-001..012 in §5, security SEC-001..013 in §11, and data/API contracts in §8–9. The backlog in `docs/backlog.md` provides full ID traceability.

---

## 1. System architecture

A **modular monolith** in one repository and one deployed container (PRD §10.1). Express 5 serves `/api/v1`, `/health`, `/ready` and the built React SPA from a single origin. This keeps the `rf_session` cookie same-site, avoids CORS, and fits the free-tier Render + Neon + Cloudflare R2 deployment.

```mermaid
flowchart LR
    B[Browser: React 19 SPA]
    subgraph S[Single Node.js 24 container on Render]
        ST[Static SPA assets]
        MW[Request ID · Pino · Helmet/CSP · CSRF · Rate limit · Session · RBAC]
        M[Feature modules M1–M8]
        R[Prisma ORM 7 + pg adapter]
    end
    DB[(PostgreSQL 17 on Neon)]
    O[(Private S3 bucket: Cloudflare R2)]
    B -->|HTTPS same origin| ST
    B -->|HTTPS /api/v1 JSON & multipart| MW
    MW --> M --> R
    R -->|parameterised SQL| DB
    M -->|streaming upload & presign| O
    B -->|short-lived signed download URL, 60s| O
```

### Request flow and layering

```mermaid
flowchart TD
    C[Client] --> E[Express 5 app]
    E --> MW1[trust proxy · Helmet/CSP · request ID · Pino]
    MW1 --> MW2[cookie parser · JSON 1 MB · CSRF · general rate limit]
    MW2 --> RT[Routes: params/query/body Zod parsing + HTTP response]
    RT --> SV[Services: business logic, RBAC policy, transactions]
    SV --> PR[(Prisma Client / core db)]
    SV --> EXT[(S3 storage client)]
    SV --> RT
    RT --> EH[Central error handler: error envelope + requestId]
```

**Layering rule (PRD §10.3):** routes parse and respond; services hold logic and transactions; only services use Prisma. Shared domain contracts live in `packages/shared` and are consumed by both `apps/api` and `apps/web` with no duplicated validation definitions.

### Runtime environments

| Environment  | Database                                                       | Object storage                                        | Origin                                                                     |
| ------------ | -------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------- |
| `local`      | Compose `postgres:17.12` (`researchflow`, `researchflow_test`) | Compose `rustfs/rustfs:1.0.7` (`researchflow` bucket) | `http://localhost:5173` (Vite proxy to `:3000`) or `http://localhost:3000` |
| `test`       | CI Postgres 17 service                                         | CI RustFS 1.0.7 service                               | `http://localhost:3000`                                                    |
| `production` | Neon PostgreSQL 17 (pooled + direct URLs)                      | Cloudflare R2 private bucket                          | Public HTTPS Render URL                                                    |

---

## 2. Module architecture and dependencies

All eight modules from PRD §4 plus the shared file service and RBAC core:

```mermaid
flowchart TD
    AUTH[M1 Auth & Users] --> PROJ[M2 Research Projects]
    AUTH --> ACL[M8 Membership & RBAC core]
    PROJ --> ACL
    ACL --> LIT[M3 Literature]
    ACL --> DATA[M4 Datasets]
    ACL --> EXP[M5 Experiments]
    DATA --> EXP
    ACL --> TASK[M6 Tasks & Milestones]
    EXP --> TASK
    FILES[File service] --> LIT
    FILES --> DATA
    LIT --> AN[M7 Analytics & Reporting]
    DATA --> AN
    EXP --> AN
    TASK --> AN
    ACT[Activity log] --> AN
```

| Module                     | Responsibility                                                                                                | Key tables                                                                               | Routes (PRD §9.3) |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------- |
| M1 Auth & Users            | Register, login, sessions, profile, password, CLI reset                                                       | `users`, `sessions`                                                                      | API-001..006      |
| M2 Research Projects       | Project CRUD, overview counts, archive, cascade delete                                                        | `projects`, `project_members`                                                            | API-010..014      |
| M3 Literature              | Papers, inline tags, reading status, notes, PDF attachment                                                    | `papers`, `tags`, `paper_tags`, `files`                                                  | API-020..028      |
| M4 Datasets                | Immutable dataset versions, checksums, quota, signed downloads                                                | `datasets`, `dataset_versions`, `files`                                                  | API-030..036      |
| M5 Experiments             | Experiment records, config/parameter entries, metrics, version links, comparison                              | `experiments`, `experiment_entries`, `experiment_metrics`, `experiment_dataset_versions` | API-040..047      |
| M6 Tasks & Milestones      | Tasks, assignees, status, board/list filters, milestone progress                                              | `tasks`, `milestones`                                                                    | API-050..057      |
| M7 Analytics & Reporting   | Aggregations, metric trends, Markdown report, CSV exports, home dashboard                                     | reads all content tables                                                                 | API-060..063      |
| M8 Collaboration & Access  | Per-project RBAC policy, membership, ownership transfer, activity log, optimistic locking                     | `project_members`, `activity_logs`                                                       | API-070..075      |
| Cross-cutting File service | Streamed upload, SHA-256, signature/extension/size checks, private S3 keys, 60 s presign, compensating delete | `files`                                                                                  | used by M3, M4    |
| Cross-cutting Core         | Config validation, Pino logging, request ID, error envelope, helmet/CSP, CSRF, rate limits, DB & S3 clients   | —                                                                                        | API-080, 081      |

### Permission enforcement (§3 and §11)

Central policy functions in `apps/api/src/modules/members/policy.ts` (T-204) are the single source of truth for `OWNER > COLLABORATOR > VIEWER`:

1. Every request is checked server side; UI hiding is never authorization.
2. Non-members get `404 NOT_FOUND` for project resources (no existence leak).
3. Members with insufficient role get `403 FORBIDDEN`.
4. An archived project is read-only for all roles (`409 PROJECT_ARCHIVED` on content writes); Owner can still unarchive, delete, and manage members.
5. Nested resources are always loaded by both their own ID and `project_id`.
6. `C*` deletes are limited to the creator's own records; Owner may delete any.

---

## 3. Database ER diagram

Full schema from PRD §8.2 (migrations `001_core`..`004_planning` are delivered in Sprints 2–4).

```mermaid
erDiagram
    users ||--o{ sessions : has
    users ||--o{ project_members : joins
    projects ||--o{ project_members : has
    projects ||--o{ papers : contains
    projects ||--o{ tags : defines
    papers ||--o{ paper_tags : tagged
    tags ||--o{ paper_tags : used
    projects ||--o{ datasets : contains
    datasets ||--|{ dataset_versions : versions
    files ||--o| dataset_versions : stores
    files ||--o| papers : attaches
    projects ||--o{ files : owns
    projects ||--o{ experiments : contains
    experiments ||--o{ experiment_entries : configured
    experiments ||--o{ experiment_metrics : measured
    experiments ||--o{ experiment_dataset_versions : uses
    dataset_versions ||--o{ experiment_dataset_versions : used_by
    projects ||--o{ milestones : plans
    projects ||--o{ tasks : contains
    milestones ||--o{ tasks : groups
    experiments ||--o{ tasks : relates
    projects ||--o{ activity_logs : records

    users {
        uuid id PK
        varchar name
        varchar email UK
        text password_hash
        varchar affiliation
        bool is_active
        timestamptz created_at
        timestamptz updated_at
        int version
    }
    sessions {
        uuid id PK
        uuid user_id FK
        char token_hash UK
        timestamptz last_seen_at
        timestamptz expires_at
        timestamptz created_at
    }
    projects {
        uuid id PK
        varchar title
        varchar description
        varchar research_area
        enum status
        date start_date
        date target_date
        int next_experiment_seq
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        int version
    }
    project_members {
        uuid project_id PK_FK
        uuid user_id PK_FK
        enum role
        timestamptz created_at
    }
    files {
        uuid id PK
        uuid project_id FK
        text storage_key UK
        varchar original_name
        varchar mime_type
        bigint size_bytes
        char sha256
        uuid uploaded_by FK
        timestamptz created_at
    }
    papers {
        uuid id PK
        uuid project_id FK
        varchar title
        text authors
        smallint year
        varchar venue
        varchar doi
        varchar url
        varchar abstract
        varchar notes
        enum reading_status
        uuid file_id FK
        text search_text
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        int version
    }
    tags {
        uuid id PK
        uuid project_id FK
        varchar name
    }
    paper_tags {
        uuid paper_id PK_FK
        uuid tag_id PK_FK
    }
    datasets {
        uuid id PK
        uuid project_id FK
        varchar name
        varchar description
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        int version
    }
    dataset_versions {
        uuid id PK
        uuid dataset_id FK
        int version_number
        uuid file_id FK
        varchar change_note
        uuid created_by FK
        timestamptz created_at
    }
    experiments {
        uuid id PK
        uuid project_id FK
        int seq
        varchar name
        varchar objective
        enum status
        date run_date
        varchar observations
        varchar results
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        int version
    }
    experiment_entries {
        uuid id PK
        uuid experiment_id FK
        enum kind
        varchar key
        varchar value
        enum value_type
        int position
    }
    experiment_metrics {
        uuid id PK
        uuid experiment_id FK
        varchar key
        double value
        varchar unit
        enum direction
        int position
    }
    experiment_dataset_versions {
        uuid experiment_id PK_FK
        uuid dataset_version_id PK_FK
    }
    milestones {
        uuid id PK
        uuid project_id FK
        varchar title
        varchar description
        date due_date
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        int version
    }
    tasks {
        uuid id PK
        uuid project_id FK
        uuid milestone_id FK
        uuid experiment_id FK
        uuid assignee_id FK
        varchar title
        varchar description
        enum status
        enum priority
        date due_date
        timestamptz completed_at
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        int version
    }
    activity_logs {
        uuid id PK
        uuid project_id FK
        uuid actor_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        varchar summary
        timestamptz created_at
    }
```

**Integrity rules:** partial unique index on `project_members(project_id) WHERE role='OWNER'`; `lower()` unique indexes for `tags`, `datasets`, and case-insensitive DOI; `CHECK (target_date >= start_date)`, `CHECK (version_number > 0)`, `CHECK (size_bytes > 0)`; `NO ACTION` FKs on `experiment_dataset_versions`, `dataset_versions.file_id`, `papers.file_id` so whole-project cascades succeed; users are never hard-deleted. Hand-written SQL supplements Prisma migrations.

---

## 4. Use-case diagram

```mermaid
usecase
    actor Researcher as Owner / Collaborator
    actor Guide as Viewer
    actor Operator as Operator (CLI)

    Researcher --> (Register / Login / Manage profile)
    Researcher --> (Create and manage project)
    Researcher --> (Manage members and ownership)
    Researcher --> (Add and tag papers)
    Researcher --> (Upload immutable dataset versions)
    Researcher --> (Document and compare experiments)
    Researcher --> (Plan tasks and milestones)
    Researcher --> (View analytics and export reports)
    Guide --> (View project modules and activity)
    Guide --> (Download datasets and PDFs)
    Guide --> (Compare experiments and export CSV)
    Guide --> (Leave project)
    Operator --> (CLI password reset)
```

Permission summary (PRD §3): Viewers can read, compare, export, download, view members/activity and leave; Collaborators add the same plus create/edit/upload and delete their own records; Owners additionally edit/archive/delete the project, manage members, transfer ownership and delete any record.

---

## 5. Key sequence diagrams

### 5.1 Health vs readiness (Sprint 1, API-080 / API-081)

```mermaid
sequenceDiagram
    participant LB as Load balancer / Render
    participant API as Express app
    participant DB as PostgreSQL
    LB->>API: GET /health
    API-->>LB: 200 {status:"ok", commit} (no DB query)
    LB->>API: GET /ready
    API->>DB: SELECT 1 (1s timeout)
    alt DB reachable
        DB-->>API: 1
        API-->>LB: 200 {status:"ready"}
    else DB unavailable
        DB-->>API: error / timeout
        API-->>LB: 503 {error:{code:"NOT_READY", requestId}}
    end
```

### 5.2 Dataset version upload (PRD §6.1)

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as API
    participant S as Object storage
    participant D as PostgreSQL
    U->>A: POST /projects/{pid}/datasets/{id}/versions (multipart)
    A->>A: session, role, archive guard, extension, size, rate limit
    A->>S: stream to projects/{pid}/{uuid}, compute SHA-256
    A->>D: BEGIN, SELECT dataset FOR UPDATE
    D-->>A: latest number and checksum
    alt valid
        A->>D: insert version, file row, activity, COMMIT
        A-->>U: 201 DatasetVersion
    else duplicate, quota or error
        A->>D: ROLLBACK
        A->>S: delete object
        A-->>U: 4xx or 5xx error envelope
    end
```

### 5.3 Session auth and request validation

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as API
    participant D as PostgreSQL
    U->>A: POST /api/v1/auth/login (X-RF-Client: web + Origin)
    A->>A: CSRF + rate limit + Zod validation
    A->>D: SELECT user by lowercase email
    A->>A: verify Argon2id hash (constant failure path)
    A->>D: INSERT session(token_hash, expires_at)
    A-->>U: 200 User + HttpOnly rf_session cookie
    U->>A: GET /api/v1/projects (cookie)
    A->>D: lookup session by SHA-256(cookie), check 7d idle / 30d total
    A->>D: SELECT memberships for user
    A-->>U: 200 page of Project with myRole
```

### 5.4 Membership and ownership transfer (PRD §6.3, FR-073)

```mermaid
sequenceDiagram
    participant O as Owner
    participant A as API
    participant D as PostgreSQL
    O->>A: POST /projects/{pid}/members {email, role}
    A->>A: requireOwner + archived-safe
    A->>D: SELECT user by email
    alt unknown email
        A-->>O: 404 USER_NOT_FOUND
    else already member
        A-->>O: 409 ALREADY_MEMBER
    else valid
        A->>D: BEGIN, INSERT membership + activity, COMMIT
        A-->>O: 201 Member
    end
    O->>A: POST /projects/{pid}/transfer-ownership {userId}
    A->>D: BEGIN, verify target member, demote old Owner to COLLABORATOR, promote target to OWNER, log activity, COMMIT
    A-->>O: 204
```

---

## 6. Planned folder structure

```text
researchflow/
├─ apps/
│  ├─ api/
│  │  ├─ prisma/                 schema.prisma, migrations/, seed.ts (S2+)
│  │  ├─ prisma.config.ts        (S2)
│  │  ├─ src/
│  │  │  ├─ modules/
│  │  │  │  ├─ health/          routes.ts, service.ts, health.test.ts  [S1]
│  │  │  │  ├─ auth/            routes, service, policy, tests         [S2]
│  │  │  │  ├─ projects/        ...                                    [S2]
│  │  │  │  ├─ members/         policy.ts (RBAC core), routes, service [S2/S5]
│  │  │  │  ├─ papers/          ...                                    [S3]
│  │  │  │  ├─ datasets/        ...                                    [S3]
│  │  │  │  ├─ experiments/     ...                                    [S4]
│  │  │  │  ├─ tasks/           ...                                    [S4]
│  │  │  │  ├─ analytics/       ...                                    [S5]
│  │  │  │  └─ activity/        ...                                    [S2/S5]
│  │  │  ├─ core/               config.ts, db.ts, errors.ts, logger.ts,
│  │  │  │                      middleware/, storage.ts
│  │  │  ├─ scripts/            reset-password.ts, cleanup-orphans.ts  [S2/S3]
│  │  │  ├─ app.ts
│  │  │  └─ server.ts
│  │  └─ test/                  factories/, integration/, permission-matrix/ [S2+]
│  ├─ web/
│  │  ├─ index.html
│  │  ├─ vite.config.ts
│  │  └─ src/
│  │     ├─ app/                App.tsx, AppShell.tsx, router.tsx, providers.tsx
│  │     ├─ components/         ui/, layout/
│  │     ├─ features/           <module>/ (S2+)
│  │     ├─ lib/                api-client.ts, query-client.ts, cn.ts
│  │     └─ styles/             index.css (Tailwind v4 theme tokens)
│  └─ (api|web)/tsconfig.json
├─ packages/shared/
│  ├─ src/                      index.ts, enums.ts, limits.ts, schemas.ts
│  └─ test/                     schemas.test.ts
├─ e2e/                         playwright.config.ts, smoke.spec.ts, journeys/ [S2+]
├─ docs/                        PRD.md, IMPLEMENTATION_PLAN.md, design.md,
│                               decisions.md, backlog.md, sprints/,
│                               deployment.md [S6], user-guide.md [S6]
├─ .github/workflows/ci.yml
├─ docker-compose.yml  Dockerfile  .env.example  README.md
└─ package.json  package-lock.json  tsconfig.base.json  eslint.config.js
   .prettierrc.json  .gitignore
```

---

## 7. Key design decisions

- **Single origin, cookie auth** (PRD §10.1): `rf_session` cookie (`HttpOnly; SameSite=Lax; Path=/`, `Secure` in production), CSRF double-check with `X-RF-Client: web` and exact `APP_ORIGIN` on state-changing methods; no CORS.
- **Strict shared contracts** (T-107): all enumerations, numeric/string limits and data shapes are Zod schemas in `packages/shared`; `z.infer` produces the TS types for both apps. Unknown body keys are rejected via strict objects; `PATCH` requires `version`.
- **Structured, safe logging** (NFR-009): Pino JSON logs with `req_`-prefixed request ID; redaction of cookies, auth headers, passwords, tokens and signed URLs. `/health` never queries the database so a suspended free-tier DB does not break Render health checks.
- **Transactional integrity** (NFR-005): all multi-row writes in one Prisma transaction; uploads stream to a random S3 key first, then commit DB rows, with compensating object deletion on failure. Dataset version rows are immutable; sequence numbers are assigned under a row lock.
- **Optimistic concurrency** (FR-076): every mutable record carries `version`; stale `version` returns `409 VERSION_CONFLICT` and the UI preserves unsaved user text with "Reload latest" / "Keep my text to copy".
- **Private files** (SEC-009..011): keys are `projects/{pid}/{uuid}`, never user file names; downloads are 60 s signed URLs with `Content-Disposition: attachment`, sanitised filename and `application/octet-stream`.
- **File signature verification** (SEC-010): extension allow-list plus magic-byte checks for PDF/ZIP/XLSX/PARQUET, no NUL bytes in text formats; never unzip, parse or execute uploads.
- **CSV injection defence** (SEC-012): central CSV writer prefixes text cells beginning with `=`, `+`, `-`, `@`, tab or CR with `'`.
- **Local storage substitute (D-01)**: `minio/minio` is unavailable on Docker Hub (HTTP 404); `rustfs/rustfs:1.0.7` is used locally with `amazon/aws-cli:2.44.10` for bucket creation, while production remains Cloudflare R2.

---

## 8. Screen wireframes and interaction notes (SCR-001..020)

All screens share `AppShell`: top bar (brand → dashboard, project switcher, user menu) and a left sidebar (Overview, Literature, Datasets, Experiments, Tasks, Analytics, Members, Activity, Settings) that collapses into an accessible drawer below 768 px. Every data screen implements **loading (skeleton) → empty (message + primary action) → error (message + Retry) → success**. Forms validate with shared Zod schemas, show inline field errors, disable submit while pending, and warn on unsaved navigation. User text renders as plain text with preserved line breaks; destructive actions use `ConfirmDialog` naming the item. Archived projects show a read-only banner and hide write controls.

### SCR-001 `/register` (FR-001)

```text
┌──────────────────────────────────────────────┐
│  ResearchFlow  ·  Create your account        │
│  Name       [__________________________]     │
│  Email      [__________________________]     │
│  Password   [__________________________]     │
│             10–128 characters                │
│  [ Create account ]   Already registered?    │
│                       Sign in                │
└──────────────────────────────────────────────┘
```

Submit → dashboard; duplicate email shows inline `EMAIL_TAKEN`; links to SCR-002.

### SCR-002 `/login` (FR-002, FR-004)

Email + password form, "Forgot password? Contact the administrator" (U-02). On success navigate to `?next=` path; on expiry, redirect to login with the originally requested path preserved.

### SCR-003 `/` (FR-010, 011, 064)

Header with "Create project" action; search field + Active/Archived filter; responsive grid of project cards showing title, research area, role badge (`RoleBadge`) and counts; "My tasks" panel with up to 10 open assigned tasks ordered by due date. Empty state: "No projects yet — create your first project". _Sprint 1 status: real foundation overview with live `/health` and `/ready` checks; project cards arrive in S2._

### SCR-004 `/account` (FR-003, 005, 006)

Two cards: profile form (name, affiliation; email read-only) and change-password form (current, new); logout button in user menu. Saved values persist on reload.

### SCR-005 `/projects/:pid` (FR-012)

Project header with status/role badges and Edit action (Owner); count cards (Papers, Datasets, Experiments, Open tasks) linking to modules; milestones summary; 10 latest activity items.

### SCR-006 `/projects/:pid/settings` (FR-013–015)

Project form with version conflict banner ("Reload latest" / "Keep my text to copy"); Archive/Unarchive toggle (Owner); destructive delete zone requiring exact title confirmation.

### SCR-007 `…/papers` (FR-021, 063)

`DataTable` with columns Title, Authors, Year, Status (`StatusBadge`), Tags; search + tag/reading-status filters, `Pagination`, "Add paper" and "Export CSV". Clicking a row opens SCR-008.

### SCR-008 `…/papers/new`, `…/papers/:id` (FR-020, 022–027)

Sectioned form: metadata (title, authors, year, venue, DOI, URL, abstract), `TagInput` (inline tag creation, max 10), notes (20,000 chars, line breaks), reading status, PDF attachment (FR-026). Save, delete with `ConfirmDialog`, attach/replace/remove PDF, duplicate DOI error.

### SCR-009 `…/datasets` (FR-030, 035)

`DataTable`: name, latest version, size, updated. "New dataset" dialog with `FileDropzone`, change note, `UploadProgress`; shows allowed types and 50 MB / 500 MB quota warning.

### SCR-010 `…/datasets/:id` (FR-031–034, 036, 037)

Metadata card with Edit (Owner/Collaborator) and Upload version (`FileDropzone` + change note); version history table (number, file name, size, SHA-256 with copy, note, uploader, time, download); linked experiments list; Owner-only delete with `ConfirmDialog` showing `DATASET_IN_USE` if referenced.

### SCR-011 `…/experiments` (FR-044, 048)

`DataTable` with checkboxes (2–5 selection), Code (`EXP-001`), Name, Status, Run date, key metrics; filters for status/dataset, search, sort. "Compare" button disabled outside 2–5 selection; "New experiment" action.

### SCR-012 `…/experiments/new`, `…/:id/edit` (FR-040–043, 046)

Sections: Basics (name, objective, status, run date), Dataset version picker (≤5 from same project), `KeyValueEditor` for Config and Parameters (≤50 each, unique keys, typed values), `MetricEditor` (≤30, finite number, unit, direction), Observations and Results. Add/remove rows; Save with conflict handling.

### SCR-013 `…/experiments/:id` (FR-045, 047)

Read view of all sections with Edit, Duplicate (SHOULD — copies objective/config/parameters/version links only) and Delete (`ConfirmDialog`).

### SCR-014 `…/compare?ids=` (FR-048, 049)

`ComparisonTable` with sticky first column, "Differences only" toggle, "—" for missing values, highlight on differing config/parameter rows, best metric marked only when directions agree, one `ChartCard` bar chart per selected metric with table equivalent, "Export CSV", remove-column control. Selection stored in URL query `?ids=`.

### SCR-015 `…/tasks` (FR-050–054)

Board / list view toggle; filters by assignee, status, milestone, overdue; 3 board columns (`TODO`, `IN_PROGRESS`, `DONE`). Create/edit in a side panel; status menu on each card; `ConfirmDialog` for delete.

### SCR-016 `…/milestones` (tab under Tasks; FR-055, 056)

Milestone list with due date and progress bar (`DONE / all`, 0% when empty); create, edit, delete (tasks remain, unlinked).

### SCR-017 `…/analytics` (FR-060–063)

`ChartCard`s: tasks by status, experiments by status, milestone progress; count cards for papers, datasets, versions, overdue tasks; metric selector for trend chart; Report view with Print and Markdown/CSV downloads; chart table equivalents for accessibility.

### SCR-018 `…/members` (FR-070–073)

Member table with `RoleBadge`; Owner add form (email + role), role dropdown, remove, "Transfer ownership" confirmation, and "Leave project" for non-Owners. Unknown email shows "ask them to register first".

### SCR-019 `…/activity` (FR-075)

Reverse-chronological list of actor, action, entity, summary, time; "Load more" pagination. No edit/delete controls.

### SCR-020 `*` (FR-074)

Not found / no access screen with a clear message and link back to the dashboard; never reveals whether a foreign project exists.
