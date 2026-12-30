# ResearchFlow: Product Requirements Document

| Field | Value |
|---|---|
| Product | ResearchFlow, a research and experiment management platform |
| Course | BACSE204 Software Engineering |
| Owner | Aditya Srivastava (25BCE2521); faculty guide: Sivakumar V |
| Version / date | 1.0 / 30 December 2026 |
| Companion | `IMPLEMENTATION_PLAN.md` |
| Primary reader | A single AI coding agent |

## 0. How to read this document

**Source tags** used on requirements and decisions:

| Tag | Meaning | May the agent change it? |
|---|---|---|
| **C** | Confirmed by the presentation or project brief | No |
| **D** | Technical decision made for this PRD | Only with a recorded reason in `docs/decisions.md` |
| **A** | Assumption filling a gap | Yes, if the owner says otherwise; record it |

**Keywords:** MUST = required for release. SHOULD = build if all MUST items of that sprint pass. OUT = do not build.

**Precedence on conflict:** security rules (§11) > permissions (§3) > database (§8) > API (§9) > UI (§7). Record any conflict found.

**IDs are stable.** Never renumber. Retire an ID instead of reusing it.

## 1. Product overview

### 1.1 Problem (C)

Research artefacts are scattered: papers in folders, datasets in drives, experiment records in notebooks, results in spreadsheets, tasks in chats. This causes four failures: no single place to find material, teammates working from different versions, parameters/data versions/results not recorded together, and progress tracked apart from the research.

### 1.2 Solution (C)

A cloud-hosted web application with one workspace per research project, connecting literature, versioned datasets, documented experiments, tasks, milestones and analytics under role-based access.

### 1.3 Goals

| ID | Goal | Measure at release | Src |
|---|---|---|---|
| G-01 | One workspace per project | All 8 modules reachable from a project's navigation | C |
| G-02 | Reproducible records | An experiment stores parameters, metrics and exact dataset version(s) | C |
| G-03 | No silent data overwrite | Every dataset upload is retained as an immutable version | C |
| G-04 | Safe collaboration | 100% of the permission matrix (§3) covered by automated tests | C/D |
| G-05 | Visible progress | Dashboard shows task, milestone and experiment status | C |
| G-06 | Deployed MVP in 6 weeks | Public HTTPS URL passes the release checklist | C |

### 1.4 Target users (A)

Student researchers, small research teams (2 to 10 people) and faculty guides reviewing progress (typically Viewers).

### 1.5 Scope

**In scope (C):** the 8 modules in §4.

**Out of scope:** do not build these.

| Item | Src |
|---|---|
| Notebook execution, code execution, experiment execution, job scheduling | C |
| ML model training or inference; AI features of any kind | C |
| Automatic paper import (DOI lookup, BibTeX, PDF parsing, scraping) | C/D |
| Dataset preview, editing, diffing or transformation | D |
| Email sending: verification, invitations, self-service password reset, notifications | A |
| OAuth/SSO, MFA | A |
| Real-time collaborative editing, chat, comments | A |
| Organisations/teams above project level, billing, admin panel | A |
| Native mobile apps, offline mode, public/anonymous project sharing | A |
| Drag-and-drop boards, Gantt charts, custom report builder | D |

## 2. Core concepts

| Term | Definition |
|---|---|
| Project | The workspace and the permission boundary |
| Paper | A manually entered literature record |
| Dataset | A named logical dataset containing ordered versions |
| Dataset version | One immutable uploaded file plus change note and checksum |
| Experiment | The documentation of **one run**, performed outside ResearchFlow (A) |
| Config entry | Environment or setup key/value, e.g. `optimizer = adam` |
| Parameter entry | Tuned input key/value, e.g. `learning_rate = 0.01` |
| Metric | Named numeric outcome, e.g. `accuracy = 85.1 %` |
| Task / Milestone | Unit of work / dated goal grouping tasks |

## 3. Roles and permissions

Roles are **per project**. A user can be Owner of one project and Viewer of another. Any registered user can create a project and becomes its Owner. Each project has exactly one Owner (D).

| Action | Owner | Collaborator | Viewer |
|---|:-:|:-:|:-:|
| View project, papers, datasets, experiments, tasks, milestones | ✅ | ✅ | ✅ |
| Compare experiments, view analytics, export report/CSV | ✅ | ✅ | ✅ |
| Download datasets and paper PDFs (A) | ✅ | ✅ | ✅ |
| View member list and activity log | ✅ | ✅ | ✅ |
| Create/edit papers, tags, datasets, experiments, tasks, milestones | ✅ | ✅ | ❌ |
| Upload dataset version or paper PDF | ✅ | ✅ | ❌ |
| Delete paper, experiment, task, milestone **created by self** (A) | ✅ | ✅ | ❌ |
| Delete those records **created by others** (A) | ✅ | ❌ | ❌ |
| Delete a whole dataset (A) | ✅ | ❌ | ❌ |
| Edit project details, archive, delete project | ✅ | ❌ | ❌ |
| Add/remove members, change roles, transfer ownership | ✅ | ❌ | ❌ |
| Leave project | ❌ (transfer first) | ✅ | ✅ |

**Enforcement rules (D):**

1. The server checks every request. Hiding UI controls is not authorization.
2. A non-member receives `404 NOT_FOUND` for any project resource, so existence is not revealed.
3. A member with an insufficient role receives `403 FORBIDDEN`.
4. An archived project is read-only for all roles. Writes return `409 PROJECT_ARCHIVED`. The Owner can still unarchive, delete and manage members.
5. Every nested resource is loaded by **both** its ID and `project_id`.

## 4. Functional requirements

Each row's acceptance criterion has the matching ID (`FR-010` → `AC-010`). All are MUST unless marked SHOULD.

### M1. Authentication & User Management

| ID | Requirement | Acceptance criteria (testable) | Src |
|---|---|---|---|
| FR-001 | Register with name, email, password | Valid input creates user and session (201). Duplicate email in any letter case → 409 `EMAIL_TAKEN`. Password under 10 or over 128 chars → 422 | C/D |
| FR-002 | Log in | Correct credentials set session cookie. Wrong email and wrong password return the identical 401 `INVALID_CREDENTIALS` | C |
| FR-003 | Log out | Session row deleted; reusing the old cookie → 401 | D |
| FR-004 | Session expiry | Expires after 7 days idle or 30 days total; expired cookie → 401 and UI goes to login, then returns to the requested path | D |
| FR-005 | View and edit profile (name, affiliation) | Saved values persist after reload; email is read-only | A |
| FR-006 | Change password | Requires current password; all other sessions are revoked | D |
| FR-007 | Operator password reset | CLI script sets a temporary password and revokes all sessions; no HTTP route exists for it | A |

### M2. Research Project Management

| ID | Requirement | Acceptance criteria | Src |
|---|---|---|---|
| FR-010 | Create project (title, description, research area, start and target dates) | Creator becomes Owner in the same transaction. Title 3–120 chars. Target date before start date → 422 | C |
| FR-011 | List own projects | Shows only memberships, with role badge; search by title; filter Active/Archived | C |
| FR-012 | Project overview | Shows details, counts per module, 10 latest activity items | D |
| FR-013 | Edit project | Owner only; stale `version` → 409 `VERSION_CONFLICT` | C |
| FR-014 | Archive and unarchive | Archived project rejects all content writes per §3 rule 4 | A |
| FR-015 | Delete project | Requires typing the exact title; removes all child rows; stored files are deleted or logged for cleanup | C/D |

### M3. Literature Management

| ID | Requirement | Acceptance criteria | Src |
|---|---|---|---|
| FR-020 | Add paper manually: title, authors, year, venue, DOI, URL, abstract | Only title is required. Year 1500 to current+1. URL must be http(s) | C |
| FR-021 | List, search, filter papers | Case-insensitive search over title, authors, venue, abstract, notes; filters: tag, reading status; 20 per page | D |
| FR-022 | View and edit paper | All fields editable by Owner/Collaborator with conflict detection | C |
| FR-023 | Delete paper | Confirmation required; tag links and attachment removed | D |
| FR-024 | Tag papers | Tags are per project, unique ignoring case, max 10 per paper; new tags created inline | C |
| FR-025 | Notes and reading status (`TO_READ`, `READING`, `READ`) | Notes up to 20,000 chars keep line breaks; status filter works | C/A |
| FR-026 | SHOULD: attach one PDF per paper | Only real PDFs (signature check) up to 20 MB; replace and remove work | A |
| FR-027 | Duplicate DOI prevention | Same DOI (ignoring case) twice in a project → 409 `DUPLICATE_DOI` | D |

### M4. Dataset Management

| ID | Requirement | Acceptance criteria | Src |
|---|---|---|---|
| FR-030 | Create dataset (name, description) with first file | Dataset and version 1 are created together; if upload fails, neither exists | C |
| FR-031 | Upload new version with change note | Version number is previous + 1; concurrent uploads never produce duplicate numbers | C |
| FR-032 | Version history | Lists number, file name, size, SHA-256, note, uploader, time; newest first | C |
| FR-033 | Download any version | Downloaded bytes match stored SHA-256; link expires in 60 seconds | D |
| FR-034 | Versions are immutable | No API updates or deletes a single version | D |
| FR-035 | Upload validation | Allowed: csv, tsv, json, jsonl, txt, zip, parquet, xlsx; 1 byte to 50 MB; 500 MB per project. Identical checksum to the latest version → 409 `DUPLICATE_VERSION` | D |
| FR-036 | Edit dataset name and description | Name unique per project ignoring case | D |
| FR-037 | Delete whole dataset | Owner only; blocked with 409 `DATASET_IN_USE` while any experiment references a version | D |

### M5. Experiment Tracking & Comparison

| ID | Requirement | Acceptance criteria | Src |
|---|---|---|---|
| FR-040 | Create experiment record: name, objective | Gets a per-project code `EXP-001`, never reused; name 1–120 chars | C/D |
| FR-041 | Record configuration and parameter entries | Up to 50 each; keys unique per kind; value type number, text or boolean | C |
| FR-042 | Record metrics | Up to 30; finite number; optional unit; direction `HIGHER`, `LOWER` or `NONE` | C/D |
| FR-043 | Record observations, results, status, run date | Status: `PLANNED`, `RUNNING`, `COMPLETED`, `FAILED` (manual labels only) | C/A |
| FR-044 | List and filter experiments | Filter by status and dataset; search name/code; sort by date or name | D |
| FR-045 | View, edit, delete experiment | Edit replaces entry lists atomically; delete follows §3 | C |
| FR-046 | Link dataset versions | Up to 5 versions from the same project; another project's version → 422 | C |
| FR-047 | SHOULD: duplicate experiment | Copies objective, config, parameters, dataset links; not metrics, results or observations | A |
| FR-048 | Side-by-side comparison of 2–5 experiments | Rows are the union of keys; missing shows "—"; differing config/parameter rows highlighted; best metric marked only when all directions for that key agree and are not `NONE` | C/D |
| FR-049 | Comparison chart and CSV export | One bar chart per selected metric; CSV matches the table; selection is stored in the page URL | C/D |

**Reference fixture (C, values illustrative):** used for seed data and `AC-048`.

| Experiment | learning_rate | batch_size | accuracy (%) |
|---|---|---|---|
| Exp-A | 0.001 | 32 | 82.4 |
| Exp-B | 0.01 | 32 | 85.1 |
| Exp-C | 0.01 | 64 | 87.6 (best) |

### M6. Task & Milestone Management

| ID | Requirement | Acceptance criteria | Src |
|---|---|---|---|
| FR-050 | Create and edit task: title, description, priority, due date, milestone, related experiment | Title 1–160 chars; priority `LOW`/`MEDIUM`/`HIGH` | C/D |
| FR-051 | Assign task | Assignee must be Owner or Collaborator; removal or demotion to Viewer unassigns | C/D |
| FR-052 | Change status `TODO`, `IN_PROGRESS`, `DONE` | Any transition allowed; `completed_at` set on DONE and cleared otherwise | D |
| FR-053 | Board and list views with filters | Filter by assignee, status, milestone, overdue; overdue = due date before today and not DONE | D |
| FR-054 | Delete task | Follows §3 | D |
| FR-055 | Create, edit, delete milestones (title, description, due date) | Deleting a milestone keeps its tasks, unlinked | C |
| FR-056 | Milestone progress | `DONE tasks / all tasks`, rounded; 0 tasks shows 0% | D |

### M7. Analytics & Reporting

| ID | Requirement | Acceptance criteria | Src |
|---|---|---|---|
| FR-060 | Project analytics | Charts: tasks by status, experiments by status, milestone progress; counts of papers, datasets, versions, overdue tasks. Values match database fixtures exactly | C |
| FR-061 | Metric trend | Pick a metric key; plot its value per experiment ordered by run date (else created date) | C/D |
| FR-062 | Progress and result summary report | On-screen printable report and Markdown download with project details, milestone progress, task summary, experiment table, dataset versions, paper list | C/D |
| FR-063 | CSV export of experiments, tasks, papers | UTF-8; correct escaping; spreadsheet formula injection neutralised | D |
| FR-064 | Home dashboard | Lists my projects and up to 10 of my open assigned tasks ordered by due date | A |

### M8. Collaboration & Access Control

| ID | Requirement | Acceptance criteria | Src |
|---|---|---|---|
| FR-070 | Add a registered user by email as Collaborator or Viewer | Unknown email → 404 `USER_NOT_FOUND` with "ask them to register first"; existing member → 409 | C/A |
| FR-071 | Change member role | Owner only; effective on the member's next request | C |
| FR-072 | Remove member or leave project | Access ends on next request; authored content remains; tasks unassigned | C |
| FR-073 | Transfer ownership | Target must be a member; old Owner becomes Collaborator, atomically; never 0 or 2 Owners | A |
| FR-074 | Enforce roles on every operation | Every cell of §3 has an automated allow/deny test | C |
| FR-075 | Activity log | Records actor, action, entity, time for create/update/delete/upload/membership events; written in the same transaction; no edit or delete API | A |
| FR-076 | Concurrent edit protection | Updates carry `version`; stale value → 409 and the UI keeps the user's unsaved input | D |

## 5. Non-functional requirements

| ID | Category | Requirement | Verification | Src |
|---|---|---|---|---|
| NFR-001 | Performance | p95 API time < 500 ms for non-file requests on a warm server with 1 project of 500 records per type | Load script, 20 concurrent users, run locally | A |
| NFR-002 | Performance | Largest contentful paint < 2.5 s on a warm server; initial JS < 300 KB gzipped | Lighthouse, build report | A |
| NFR-003 | Availability | Free-tier cold start is accepted; UI shows "Waking server…" after 3 s and retries reads | Manual test after 20 min idle | D |
| NFR-004 | Security | Meets every rule in §11; no high or critical dependency advisories in production packages | Tests, `npm audit --omit=dev` | D |
| NFR-005 | Reliability | Multi-row writes are transactional; a failed upload leaves no visible record | Fault-injection tests | D |
| NFR-006 | Accessibility | WCAG 2.1 AA basics: keyboard operable, visible focus, labelled inputs, contrast ≥ 4.5:1, charts have table equivalents | axe scan: 0 serious/critical; keyboard walkthrough | D |
| NFR-007 | Compatibility | Current and previous Chrome, Edge, Firefox; Safari 17+; widths 360 px to 1920 px with no page-level horizontal scroll | Playwright projects, manual check | A |
| NFR-008 | Maintainability | TypeScript strict; lint and typecheck with 0 errors; API line coverage ≥ 75%; authorization code 100% branch coverage | CI | D |
| NFR-009 | Observability | Structured JSON logs with request ID; no passwords, cookies, tokens or signed URLs in logs | Log inspection test | D |
| NFR-010 | Recoverability | Documented database dump and restore, rehearsed once before release | Restore into empty database | D |
| NFR-011 | Portability | Fresh clone runs locally with ≤ 5 documented commands | Clean-machine run | D |
| NFR-012 | Scale | Designed for 100 users, 50 projects; all list endpoints paginated | Seeded test | A |

## 6. User journeys and workflows

| ID | Journey | Steps | Failure paths |
|---|---|---|---|
| WF-01 | Onboard | Register → empty dashboard → Create project → overview | Email taken; validation errors |
| WF-02 | Build team | Members → enter email and role → member appears; they see the project on next load | Unknown email; already member |
| WF-03 | Record literature | Literature → Add paper → metadata, tags → save → later search, add notes, mark Read | Duplicate DOI |
| WF-04 | Version a dataset | Datasets → New → file → later Upload version with note → history → download | Wrong type, too large, duplicate file, network failure |
| WF-05 | Document experiment | New experiment → objective → pick dataset versions → config, parameters → save as Planned → after external run add metrics, observations, results → Completed | Stale version; invalid metric |
| WF-06 | Compare | Experiments → select 2–5 → Compare → toggle "differences only" → chart → export CSV | Fewer than 2 or more than 5 selected |
| WF-07 | Plan work | Create milestone → create tasks → assign → update status → progress updates | Assigning a Viewer |
| WF-08 | Report | Analytics → review charts → Report → print or download Markdown | Empty project shows empty sections |
| WF-09 | Hand over | Members → Transfer ownership → confirm → old Owner becomes Collaborator | Target not a member |

### 6.1 Dataset version upload

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as API
    participant S as Object storage
    participant D as PostgreSQL
    U->>A: POST versions (multipart)
    A->>A: session, role, extension, size
    A->>S: stream to random key, compute SHA-256
    A->>D: BEGIN, lock dataset row
    D-->>A: latest number and checksum
    alt valid
        A->>D: insert version, activity, COMMIT
        A-->>U: 201 DatasetVersion
    else duplicate, quota or error
        A->>D: ROLLBACK
        A->>S: delete object
        A-->>U: 4xx or 5xx
    end
```

### 6.2 Experiment record lifecycle

```mermaid
flowchart LR
    P[PLANNED] --> R[RUNNING] --> C[COMPLETED]
    R --> F[FAILED]
    C --> X[Select 2 to 5 and compare]
    F --> X
    P -. "status is a manual label; any change allowed" .-> C
```

### 6.3 Membership

```mermaid
flowchart TD
    A[Owner submits email and role] --> B{Caller is Owner?}
    B -- no --> E1[403]
    B -- yes --> C{User exists and active?}
    C -- no --> E2[404 USER_NOT_FOUND]
    C -- yes --> D{Already member?}
    D -- yes --> E3[409 ALREADY_MEMBER]
    D -- no --> F[Insert membership and activity] --> G[201]
```

## 7. UI requirements

### 7.1 Global behaviour (D)

- **Layout:** top bar (logo → dashboard, project switcher, user menu) plus left project sidebar: Overview, Literature, Datasets, Experiments, Tasks, Analytics, Members, Activity, Settings. Sidebar becomes a drawer below 768 px.
- **Components:** `AppShell`, `PageHeader`, `DataTable`, `Pagination`, `EmptyState`, `FormField`, `ConfirmDialog`, `Toast`, `RoleBadge`, `StatusBadge`, `TagInput`, `KeyValueEditor`, `MetricEditor`, `FileDropzone`, `UploadProgress`, `ComparisonTable`, `ChartCard`.
- **States:** every data screen implements loading (skeleton), empty (message and primary action), error (message and Retry) and success.
- **Forms:** client validation from the shared schemas; inline field errors; submit disabled while pending; warn before leaving with unsaved changes.
- **Roles:** controls a role cannot use are not rendered. Archived projects show a read-only banner.
- **Destructive actions:** `ConfirmDialog` naming the item.
- **Text rendering:** user text is rendered as plain text with preserved line breaks. No raw HTML.

### 7.2 Screens

| ID | Route | Content and components | Interactions | FR |
|---|---|---|---|---|
| SCR-001 | `/register` | Name, email, password with rule hint | Submit → dashboard; link to login | 001 |
| SCR-002 | `/login` | Email, password | Submit → intended path; "Forgot password? Contact the administrator" | 002, 004 |
| SCR-003 | `/` | Project cards, search, status filter, My tasks | Create project dialog; open card | 010, 011, 064 |
| SCR-004 | `/account` | Profile form, password form | Save; log out | 003, 005, 006 |
| SCR-005 | `/projects/:pid` | Summary, counts, milestones, recent activity | Count cards link to modules | 012 |
| SCR-006 | `/projects/:pid/settings` | Project form, archive, delete zone (Owner) | Type title to delete | 013–015 |
| SCR-007 | `…/papers` | Table: title, authors, year, status, tags; search, filters | Add; open row; export CSV | 021, 063 |
| SCR-008 | `…/papers/new`, `…/papers/:id` | Form, `TagInput`, notes, PDF attachment | Save, delete, attach | 020, 022–027 |
| SCR-009 | `…/datasets` | Table: name, latest version, size, updated | New dataset dialog with `FileDropzone` | 030, 035 |
| SCR-010 | `…/datasets/:id` | Metadata, version history, linked experiments | Upload version, download, copy checksum, edit, delete | 031–034, 036, 037 |
| SCR-011 | `…/experiments` | Table with checkboxes: code, name, status, run date, key metrics | New; select 2–5 → Compare button | 044, 048 |
| SCR-012 | `…/experiments/new`, `…/:id/edit` | Sectioned form: basics, dataset versions, `KeyValueEditor` ×2, `MetricEditor`, observations, results | Add/remove rows; save | 040–043, 046 |
| SCR-013 | `…/experiments/:id` | Read view of all sections | Edit, duplicate, delete | 045, 047 |
| SCR-014 | `…/compare?ids=` | `ComparisonTable` with sticky first column, "differences only", metric chart | Export CSV; remove column | 048, 049 |
| SCR-015 | `…/tasks` | Board (3 columns) / list toggle, filters | Create/edit in side panel; status menu on card | 050–054 |
| SCR-016 | `…/milestones` (tab under Tasks) | Milestone list with progress bars | Create, edit, delete | 055, 056 |
| SCR-017 | `…/analytics` | `ChartCard`s, metric selector, report view | Print (report page), download Markdown/CSV | 060–063 |
| SCR-018 | `…/members` | Member table, add form (Owner) | Change role, remove, transfer, leave | 070–073 |
| SCR-019 | `…/activity` | Reverse chronological list | Load more | 075 |
| SCR-020 | `*` | Not found / no access | Link to dashboard | 074 |

`FR-007` (CLI), `FR-074` (server) and `FR-076` (all edit forms: conflict banner with "Reload latest" and "Keep my text to copy") have no dedicated screen.

### 7.3 Navigation

```mermaid
flowchart LR
    L[Login/Register] --> D[Dashboard]
    D --> AC[Account]
    D --> O[Project overview]
    O --> LI[Literature] --> PF[Paper]
    O --> DS[Datasets] --> DD[Dataset detail]
    O --> EX[Experiments] --> ED[Experiment]
    EX --> CM[Compare]
    O --> TK[Tasks and milestones]
    O --> AN[Analytics and report]
    O --> MB[Members]
    O --> AV[Activity]
    O --> ST[Settings]
```

## 8. Database

PostgreSQL. All tables: `id uuid PK default gen_random_uuid()` unless a composite key is stated; `created_at timestamptz not null default now()`. Tables marked **(U)** also have `updated_at timestamptz not null` and `version int not null default 1`. "→ X cascade" means FK with `ON DELETE CASCADE`.

### 8.1 ERD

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
```

### 8.2 Tables

| Table | Fields (type, constraints) | Keys and indexes |
|---|---|---|
| `users` (U) | `name varchar(80) not null`; `email varchar(254) not null` (stored lowercase); `password_hash text not null`; `affiliation varchar(120)`; `is_active bool not null default true` | unique `email` |
| `sessions` | `user_id` → users cascade; `token_hash char(64) not null`; `last_seen_at`, `expires_at timestamptz not null` | unique `token_hash`; index `user_id`, `expires_at` |
| `projects` (U) | `title varchar(120) not null`; `description varchar(5000)`; `research_area varchar(120)`; `status enum(ACTIVE,ARCHIVED) default ACTIVE`; `start_date date`; `target_date date`; `next_experiment_seq int not null default 1`; `created_by` → users | check `target_date >= start_date` |
| `project_members` | `project_id` → projects cascade; `user_id` → users; `role enum(OWNER,COLLABORATOR,VIEWER) not null` | PK `(project_id,user_id)`; index `user_id`; **unique `(project_id) WHERE role='OWNER'`** |
| `files` | `project_id` → projects cascade; `storage_key text not null`; `original_name varchar(255)`; `mime_type varchar(120)`; `size_bytes bigint check > 0`; `sha256 char(64)`; `uploaded_by` → users | unique `storage_key`; index `project_id` |
| `papers` (U) | `project_id` cascade; `title varchar(500) not null`; `authors text[] not null default '{}'`; `year smallint`; `venue varchar(300)`; `doi varchar(255)` (lowercase); `url varchar(2000)`; `abstract varchar(10000)`; `notes varchar(20000)`; `reading_status enum(TO_READ,READING,READ) default TO_READ`; `file_id` → files, nullable; `search_text text not null`; `created_by` | index `(project_id,created_at)`; unique `(project_id,doi) WHERE doi IS NOT NULL`; unique `file_id` |
| `tags` | `project_id` cascade; `name varchar(40) not null` | unique `(project_id, lower(name))` |
| `paper_tags` | `paper_id` cascade; `tag_id` cascade | PK `(paper_id,tag_id)`; index `tag_id` |
| `datasets` (U) | `project_id` cascade; `name varchar(120) not null`; `description varchar(2000)`; `created_by` | unique `(project_id, lower(name))` |
| `dataset_versions` | `dataset_id` cascade; `version_number int check > 0`; `file_id` → files; `change_note varchar(1000) not null`; `created_by` | unique `(dataset_id,version_number)`; unique `file_id` |
| `experiments` (U) | `project_id` cascade; `seq int not null`; `name varchar(120) not null`; `objective varchar(2000)`; `status enum(PLANNED,RUNNING,COMPLETED,FAILED) default PLANNED`; `run_date date`; `observations varchar(20000)`; `results varchar(20000)`; `created_by` | unique `(project_id,seq)`; index `(project_id,status)` |
| `experiment_entries` | `experiment_id` cascade; `kind enum(CONFIG,PARAMETER)`; `key varchar(80)`; `value varchar(500)`; `value_type enum(NUMBER,TEXT,BOOLEAN)`; `position int` | unique `(experiment_id,kind,key)` |
| `experiment_metrics` | `experiment_id` cascade; `key varchar(80)`; `value double precision`; `unit varchar(20)`; `direction enum(HIGHER,LOWER,NONE) default NONE`; `position int` | unique `(experiment_id,key)`; index `key` |
| `experiment_dataset_versions` | `experiment_id` cascade; `dataset_version_id` → dataset_versions `NO ACTION` | PK both; index `dataset_version_id` |
| `milestones` (U) | `project_id` cascade; `title varchar(160) not null`; `description varchar(2000)`; `due_date date`; `created_by` | index `(project_id,due_date)` |
| `tasks` (U) | `project_id` cascade; `milestone_id` → milestones SET NULL; `experiment_id` → experiments SET NULL; `assignee_id` → users, nullable; `title varchar(160) not null`; `description varchar(5000)`; `status enum(TODO,IN_PROGRESS,DONE) default TODO`; `priority enum(LOW,MEDIUM,HIGH) default MEDIUM`; `due_date date`; `completed_at timestamptz`; `created_by` | index `(project_id,status)`, `(assignee_id,status)`, `milestone_id` |
| `activity_logs` | `project_id` cascade; `actor_id` → users; `action varchar(40)`; `entity_type varchar(30)`; `entity_id uuid`; `summary varchar(300)` | index `(project_id,created_at desc)` |

**Integrity rules (D):**

- Partial and `lower()` indexes and check constraints are added with hand-written SQL in migrations.
- Same-project references (tags, files, dataset versions, milestones, experiments, assignees) are validated in the service layer and tested.
- `experiment_dataset_versions` uses `NO ACTION`, not `RESTRICT`, so a whole-project cascade delete still succeeds. For the same reason, set `dataset_versions.file_id` and `papers.file_id` to `NO ACTION` explicitly (Prisma's defaults differ). Deleting a dataset, paper or attachment also deletes its `files` row and stored object.
- Users are never hard-deleted.

## 9. API specification

### 9.1 Conventions (D)

- Base `/api/v1`. JSON with camelCase. Timestamps ISO 8601 UTC; dates `YYYY-MM-DD`.
- Auth: cookie `rf_session`. Every non-GET request needs header `X-RF-Client: web` and a matching `Origin`.
- Lists: `?page=1&pageSize=20` (max 100), response `{ "items": [], "page": 1, "pageSize": 20, "total": 0 }`.
- Unknown body fields are rejected. `PATCH` changes only supplied fields and requires `version` (exception: API-072 role change).
- Errors:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid input",
  "details": [{ "field": "title", "message": "Required" }], "requestId": "req_123" } }
```

| Status | Codes |
|---|---|
| 400 | `BAD_REQUEST` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN`, `CSRF_REJECTED` |
| 404 | `NOT_FOUND`, `USER_NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `VERSION_CONFLICT`, `PROJECT_ARCHIVED`, `DUPLICATE_DOI`, `DUPLICATE_NAME`, `DUPLICATE_VERSION`, `DATASET_IN_USE`, `ALREADY_MEMBER`, `OWNER_REQUIRED` |
| 413 / 415 | `FILE_TOO_LARGE`, `QUOTA_EXCEEDED` / `UNSUPPORTED_FILE_TYPE` |
| 422 | `VALIDATION_ERROR`, `INVALID_REFERENCE` |
| 429 | `RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` (no stack or SQL in body) |

**Common errors, not repeated per row:** 400, 401 (all except register, login, health), 403 and 404 (project routes), 409 `PROJECT_ARCHIVED` (content writes), 409 `VERSION_CONFLICT` (every PATCH except API-072), 422, 429, 500.

### 9.2 Data shapes

Implement as Zod schemas in `packages/shared`; types are inferred from them. `?` = optional.

```ts
type Role = 'OWNER'|'COLLABORATOR'|'VIEWER';
type UserRef = { id: string; name: string };
type User = UserRef & { email: string; affiliation: string|null };

type RegisterIn = { name: string; email: string; password: string };
type LoginIn = { email: string; password: string };
type ProfileIn = { name?: string; affiliation?: string|null; version: number };
type PasswordIn = { currentPassword: string; newPassword: string };

type ProjectIn = { title: string; description?: string; researchArea?: string;
  startDate?: string; targetDate?: string };
type ProjectPatch = Partial<ProjectIn> & { status?: 'ACTIVE'|'ARCHIVED'; version: number };
type Project = ProjectIn & { id: string; status: string; myRole: Role; version: number;
  counts?: { papers: number; datasets: number; experiments: number; openTasks: number } };

type PaperIn = { title: string; authors?: string[]; year?: number; venue?: string;
  doi?: string; url?: string; abstract?: string; notes?: string;
  readingStatus?: 'TO_READ'|'READING'|'READ'; tags?: string[] };
type Paper = PaperIn & { id: string; tags: string[]; version: number; createdBy: UserRef;
  file: { name: string; sizeBytes: number }|null; createdAt: string; updatedAt: string };

type DatasetVersion = { id: string; versionNumber: number; fileName: string;
  sizeBytes: number; sha256: string; changeNote: string; createdBy: UserRef; createdAt: string };
type Dataset = { id: string; name: string; description: string|null; version: number;
  latestVersion: DatasetVersion; versionCount: number;
  versions?: DatasetVersion[]; experiments?: { id: string; code: string; name: string }[] };
// multipart: name, description?, changeNote, file   (create)
// multipart: changeNote, file                       (new version)
// text fields MUST precede the file field

type Entry = { key: string; value: string; valueType: 'NUMBER'|'TEXT'|'BOOLEAN' };
type Metric = { key: string; value: number; unit?: string; direction: 'HIGHER'|'LOWER'|'NONE' };
type ExperimentIn = { name: string; objective?: string; status?: string; runDate?: string;
  config?: Entry[]; parameters?: Entry[]; metrics?: Metric[];
  datasetVersionIds?: string[]; observations?: string; results?: string };
type Experiment = ExperimentIn & { id: string; code: string; version: number;
  datasets: { datasetId: string; name: string; versionId: string; versionNumber: number }[];
  createdBy: UserRef; createdAt: string; updatedAt: string };
type Comparison = { experiments: { id: string; code: string; name: string }[];
  rows: { section: 'CONFIG'|'PARAMETER'|'METRIC'|'DATASET'; key: string;
          values: (string|number|null)[]; differs: boolean; bestIndexes: number[] }[] };

type TaskIn = { title: string; description?: string; status?: string; priority?: string;
  dueDate?: string|null; milestoneId?: string|null; experimentId?: string|null;
  assigneeId?: string|null };
type Task = TaskIn & { id: string; assignee: UserRef|null; completedAt: string|null; version: number };
type MilestoneIn = { title: string; description?: string; dueDate?: string|null };
type Milestone = MilestoneIn & { id: string; totalTasks: number; doneTasks: number;
  progress: number; version: number };

type Member = { user: User; role: Role; joinedAt: string };
type Activity = { id: string; actor: UserRef; action: string; entityType: string;
  entityId: string; summary: string; createdAt: string };
type Analytics = { counts: Record<string,number>; tasksByStatus: Record<string,number>;
  experimentsByStatus: Record<string,number>; milestones: Milestone[];
  metricKeys: string[];
  trend: { experimentId: string; code: string; date: string; value: number }[] };
type HomeDashboard = { projects: Project[]; tasks: (Task & { projectId: string })[] };
```

`PATCH` bodies for papers, experiments, tasks, milestones and datasets are the partial input type plus `version`. Supplying an array replaces the whole array.

### 9.3 Endpoints

`P` = `/projects/{pid}`. Role: **P**ublic, **U** any logged-in user, **V** viewer+, **C** collaborator+, **O** owner.

| ID | Method and path | Role | Request | Success | Specific errors |
|---|---|---|---|---|---|
| API-001 | POST `/auth/register` | P | `RegisterIn` | 201 `User` + cookie | `EMAIL_TAKEN` |
| API-002 | POST `/auth/login` | P | `LoginIn` | 200 `User` + cookie | `INVALID_CREDENTIALS` |
| API-003 | POST `/auth/logout` | U | none | 204 | |
| API-004 | GET `/auth/me` | U | none | 200 `User & {version}` | |
| API-005 | PATCH `/auth/me` | U | `ProfileIn` | 200 `User & {version}` | |
| API-006 | POST `/auth/password` | U | `PasswordIn` | 204 | `INVALID_CREDENTIALS` |
| API-010 | GET `/projects` | U | `?q&status` | 200 page `Project` | |
| API-011 | POST `/projects` | U | `ProjectIn` | 201 `Project` | |
| API-012 | GET `P` | V | none | 200 `Project` with counts | |
| API-013 | PATCH `P` | O | `ProjectPatch` | 200 `Project` | |
| API-014 | DELETE `P` | O | `{confirmTitle}` | 204 | 422 on title mismatch |
| API-020 | GET `P/papers` | V | `?q&tag&readingStatus` | 200 page `Paper` | |
| API-021 | POST `P/papers` | C | `PaperIn` | 201 `Paper` | `DUPLICATE_DOI` |
| API-022 | GET `P/papers/{id}` | V | none | 200 `Paper` | |
| API-023 | PATCH `P/papers/{id}` | C | partial `PaperIn` | 200 `Paper` | `DUPLICATE_DOI` |
| API-024 | DELETE `P/papers/{id}` | C* | none | 204 | |
| API-025 | PUT `P/papers/{id}/file` | C | multipart `file` | 200 `Paper` | 413, 415 |
| API-026 | GET `P/papers/{id}/file` | V | none | 200 `{url,expiresAt}` | |
| API-027 | DELETE `P/papers/{id}/file` | C | none | 204 | |
| API-028 | GET `P/tags` | V | none | 200 `{items: string[]}` | |
| API-030 | GET `P/datasets` | V | `?q` | 200 page `Dataset` | |
| API-031 | POST `P/datasets` | C | multipart | 201 `Dataset` | `DUPLICATE_NAME`, 413, 415 |
| API-032 | GET `P/datasets/{id}` | V | none | 200 `Dataset` with versions | |
| API-033 | PATCH `P/datasets/{id}` | C | `{name?,description?,version}` | 200 `Dataset` | `DUPLICATE_NAME` |
| API-034 | DELETE `P/datasets/{id}` | O | none | 204 | `DATASET_IN_USE` |
| API-035 | POST `P/datasets/{id}/versions` | C | multipart | 201 `DatasetVersion` | `DUPLICATE_VERSION`, 413, 415 |
| API-036 | GET `P/datasets/{id}/versions/{vid}/download` | V | none | 200 `{url,expiresAt}` | |
| API-040 | GET `P/experiments` | V | `?q&status&datasetId&sort` | 200 page `Experiment` | |
| API-041 | POST `P/experiments` | C | `ExperimentIn` | 201 `Experiment` | `INVALID_REFERENCE` |
| API-042 | GET `P/experiments/{id}` | V | none | 200 `Experiment` | |
| API-043 | PATCH `P/experiments/{id}` | C | partial `ExperimentIn` | 200 `Experiment` | `INVALID_REFERENCE` |
| API-044 | DELETE `P/experiments/{id}` | C* | none | 204 | |
| API-045 | POST `P/experiments/{id}/duplicate` | C | `{name}` | 201 `Experiment` | |
| API-046 | GET `P/comparison` | V | `?ids=a,b` (2–5) | 200 `Comparison` | 422 |
| API-047 | GET `P/comparison.csv` | V | `?ids=` | 200 `text/csv` | 422 |
| API-050 | GET `P/tasks` | V | `?status&assigneeId&milestoneId&overdue` | 200 page `Task` | |
| API-051 | POST `P/tasks` | C | `TaskIn` | 201 `Task` | `INVALID_REFERENCE` |
| API-052 | PATCH `P/tasks/{id}` | C | partial `TaskIn` | 200 `Task` | `INVALID_REFERENCE` |
| API-053 | DELETE `P/tasks/{id}` | C* | none | 204 | |
| API-054 | GET `P/milestones` | V | none | 200 page `Milestone` | |
| API-055 | POST `P/milestones` | C | `MilestoneIn` | 201 `Milestone` | |
| API-056 | PATCH `P/milestones/{id}` | C | partial `MilestoneIn` | 200 `Milestone` | |
| API-057 | DELETE `P/milestones/{id}` | C* | none | 204 | |
| API-060 | GET `P/analytics` | V | `?metric` | 200 `Analytics` | |
| API-061 | GET `P/report` | V | `?format=json\|md` | 200 report data or Markdown | |
| API-062 | GET `P/export/{entity}.csv` | V | entity: experiments, tasks, papers | 200 `text/csv` | |
| API-063 | GET `/me/dashboard` | U | none | 200 `HomeDashboard` | |
| API-070 | GET `P/members` | V | none | 200 `{items: Member[]}` | |
| API-071 | POST `P/members` | O | `{email,role}` | 201 `Member` | `USER_NOT_FOUND`, `ALREADY_MEMBER` |
| API-072 | PATCH `P/members/{userId}` | O | `{role}` (not OWNER) | 200 `Member` | `OWNER_REQUIRED` |
| API-073 | DELETE `P/members/{userId}` | O, or self | none | 204 | `OWNER_REQUIRED` |
| API-074 | POST `P/transfer-ownership` | O | `{userId}` | 204 | `INVALID_REFERENCE` |
| API-075 | GET `P/activity` | V | paging | 200 page `Activity` | |
| API-080 | GET `/health` (no `/api/v1`) | P | none | 200 `{status,commit}`; no DB query | |
| API-081 | GET `/ready` (no `/api/v1`) | P | none | 200 after DB check | 503 |

\* C may delete only records they created; O may delete any.

**Report data (`format=json`):** `{ project, milestones, taskSummary, experiments, datasets, papers, generatedAt }` using the types above.

## 10. Architecture and technology

### 10.1 Architecture (D)

A **modular monolith** in one repository, deployed as one container. Express serves both the API and the built React app, so there is one origin, simple cookies and no CORS.

```mermaid
flowchart LR
    B[Browser: React SPA] -->|HTTPS| S
    subgraph S[Node container on Render]
        ST[Static files] 
        MW[Session, CSRF, rate limit, RBAC] --> M[Feature modules] --> R[Prisma]
    end
    R --> DB[(PostgreSQL on Neon)]
    M --> O[(S3-compatible storage: Cloudflare R2)]
    B -->|short-lived signed download URL| O
```

```mermaid
flowchart TD
    AUTH[M1 Auth] --> PROJ[M2 Projects]
    AUTH --> ACL[M8 Membership and RBAC]
    PROJ --> ACL
    ACL --> LIT[M3 Literature]
    ACL --> DATA[M4 Datasets]
    ACL --> EXP[M5 Experiments]
    DATA --> EXP
    ACL --> TASK[M6 Tasks]
    EXP --> TASK
    FILES[File service] --> LIT
    FILES --> DATA
    LIT --> AN[M7 Analytics]
    DATA --> AN
    EXP --> AN
    TASK --> AN
```

### 10.2 Stack

| Layer | Choice | Reason | Src |
|---|---|---|---|
| Language / runtime | TypeScript strict; Node.js 24 LTS | One language; LTS line | D |
| Frontend | React 19, Vite, React Router, TanStack Query, React Hook Form, Tailwind CSS, Recharts | Mature, small surface | D |
| Backend | Express 5, Zod, `busboy` for streaming uploads, Pino | Simple and well documented | D |
| Database / ORM | PostgreSQL 17; **Prisma ORM 7, pinned** | Prisma 8 (22 Dec 2026) is a rebuild with a different schema, CLI and query API; `latest` on npm now installs it | D |
| Passwords | Argon2id | Current standard practice | D |
| Storage | S3 API: MinIO-compatible server locally, Cloudflare R2 in production | Host disk is ephemeral | D |
| Tests | Vitest, Supertest, Testing Library, Playwright, axe | Unit to end-to-end | D |
| Tooling | npm workspaces, ESLint, Prettier, Docker Compose, GitHub Actions | Low setup cost | D |

Install the newest stable release of each unpinned package that is at least 14 days old, then commit the lockfile.

### 10.3 Folder structure

```text
researchflow/
├─ apps/
│  ├─ api/
│  │  ├─ prisma/            schema.prisma, migrations/, seed.ts
│  │  ├─ prisma.config.ts
│  │  ├─ src/
│  │  │  ├─ modules/        auth, projects, members, papers, datasets,
│  │  │  │                  experiments, tasks, analytics, activity
│  │  │  │                  (each: routes, service, policy, tests)
│  │  │  ├─ core/           config, db, errors, logger, middleware, storage
│  │  │  ├─ scripts/        reset-password, cleanup-orphans
│  │  │  ├─ app.ts
│  │  │  └─ server.ts
│  │  └─ test/              factories, integration, permission matrix
│  └─ web/src/              app/, features/<module>/, components/, lib/
├─ packages/shared/src/     schemas, types, enums, limits
├─ e2e/
├─ docs/                    decisions.md, deployment.md, user-guide.md, sprint reports
├─ .github/workflows/ci.yml
├─ docker-compose.yml  Dockerfile  .env.example  README.md
```

Layering rule: routes parse and respond; services hold logic and transactions; only services use Prisma.

## 11. Security, files and data protection

| ID | Rule |
|---|---|
| SEC-001 | Argon2id with ≥ 19 MiB memory, 2 iterations, parallelism 1. Never log or return hashes |
| SEC-002 | Session token: 32 random bytes; store only SHA-256. Cookie `HttpOnly; SameSite=Lax; Path=/`; `Secure` in production |
| SEC-003 | CSRF: require `X-RF-Client` and allowed `Origin` on every state-changing request |
| SEC-004 | Rate limits: login and register 10 per 15 min per IP; uploads 20 per hour per user; general 300 per 15 min. Configure `trust proxy` for the host's proxy only |
| SEC-005 | Validate all params, query and body with Zod; JSON body limit 1 MB |
| SEC-006 | Helmet headers with a Content Security Policy limited to self (plus the storage origin where needed); HTTPS only |
| SEC-007 | Prisma parameterised queries; no string-built SQL |
| SEC-008 | Secrets only in environment variables; `.env` ignored by git; fail startup on missing config |
| SEC-009 | Storage bucket is private; keys are `projects/{pid}/{uuid}`, never user file names |
| SEC-010 | Uploads stream through the API with a hard byte limit. Check extension and, for pdf/zip/xlsx/parquet, file signature; text formats must not contain NUL bytes. Never unzip, parse or execute |
| SEC-011 | Downloads: signed URL, 60 s, `Content-Disposition: attachment`, sanitised file name, `application/octet-stream` |
| SEC-012 | CSV export prefixes text cells starting with `=`, `+`, `-`, `@`, tab or CR with `'` |
| SEC-013 | Privacy: collect only name, email, affiliation. Warn on upload: do not upload sensitive personal data. No malware scanning (stated in user guide) |

**Accepted risk:** adding a member by email reveals to a project Owner whether that email is registered. Mitigated by authentication and rate limiting.

## 12. Testing strategy

| Level | Scope | Gate |
|---|---|---|
| Unit | Schemas, policies, comparison, progress, CSV escaping | Every commit |
| API integration | Real PostgreSQL and local storage; success, validation, auth, conflict per endpoint | Every commit |
| Permission matrix | Table-driven: every endpoint × {anonymous, non-member, Viewer, Collaborator, Owner} × {active, archived} | Every commit |
| Component | Forms, `ComparisonTable`, role-based rendering | Every commit |
| End-to-end | Journeys WF-01 to WF-09 in Chromium; smoke in Firefox and WebKit | Sprint end |
| Non-functional | NFR-001, 002, 006, 010 | Sprint 6 |

| Suite | Module | Must prove | Covers |
|---|---|---|---|
| TS-01 | Auth | Register/login/logout, expiry, password change revocation, CSRF, rate limit | AC-001..007 |
| TS-02 | Projects | Owner creation, archive lock, cascade delete | AC-010..015 |
| TS-03 | Literature | Manual entry, search, tags, DOI conflict, PDF checks | AC-020..027 |
| TS-04 | Datasets | Version sequence under parallel upload, checksum round trip, rollback, limits | AC-030..037 |
| TS-05 | Experiments | Entry validation, cross-project rejection, reference fixture comparison | AC-040..049 |
| TS-06 | Tasks | Assignee rules, overdue boundary, progress maths | AC-050..056 |
| TS-07 | Analytics | Figures equal fixtures; report and CSV content | AC-060..064 |
| TS-08 | Collaboration | Matrix, single Owner, immediate revocation, activity, conflicts | AC-070..076 |

Every test name starts with the AC ID it verifies, e.g. `AC-031 parallel uploads get unique numbers`.

## 13. Deployment and configuration

```mermaid
flowchart LR
    G[Push to main] --> CI[Lint, typecheck, test, build] -->|green| R[Render builds Docker image]
    R --> M[Container start: prisma migrate deploy] --> N[Start server] --> H[/health check/]
```

| Variable | Purpose | Local example |
|---|---|---|
| `NODE_ENV`, `PORT` | Runtime | `development`, `3000` |
| `APP_ORIGIN` | CSRF origin check | `http://localhost:5173` |
| `DATABASE_URL` | Pooled connection | `postgresql://…` |
| `DIRECT_URL` | Direct connection for migrations | `postgresql://…` |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` | Storage | `http://localhost:9000`, `auto`, `researchflow` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Storage credentials | secret |
| `LOG_LEVEL` | Logging | `info` |

Environments: `local` (Compose), `test` (CI containers), `production`. Never point tests at production.

**Free-tier constraints (A; verify on provider pages at deployment time, as of 30 Dec 2026 they are):**

| Service | Constraint | Design response |
|---|---|---|
| Render free web service | Sleeps after 15 min idle, about 1 min to wake; 750 h/month; 512 MB; no persistent disk; SMTP ports blocked | NFR-003; object storage; no email; migrate at container start |
| Neon free | About 0.5–1 GB storage (sources differ), 100 compute-hours/month; suspends when idle | `/health` does not query the database |
| Cloudflare R2 free | 10 GB-month | 500 MB per-project quota |

## 14. Assumptions, risks, edge cases, open decisions

### 14.1 Assumptions

| ID | Assumption | Reason |
|---|---|---|
| A-01 | English only, one time zone display (browser local) | Scope |
| A-02 | No email features | Free host blocks SMTP; saves a sprint risk |
| A-03 | One experiment record = one run | Deck records parameters and metrics "per run" |
| A-04 | Viewers may download | Review needs access to the material |
| A-05 | Upload limit 50 MB, quota 500 MB | Fits free tiers |
| A-06 | Activity log included, comments excluded | Gives shared visibility at low cost |
| A-07 | Free-tier hosting is acceptable | Student project |

### 14.2 Risks

| ID | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R-01 | Six weeks too short | Medium / High | Cut SHOULD items first: FR-026, FR-047; then Firefox/WebKit smoke |
| R-02 | Authorization gap | Medium / High | Central policy, matrix test from Sprint 2 |
| R-03 | Deployment surprises | Medium / High | Deploy skeleton in Sprint 2 |
| R-04 | Agent installs Prisma 8 or other breaking majors | High / Medium | Pin versions; commit lockfile; use `npm ci` |
| R-05 | Free-tier limits change or cold starts hurt demo | Medium / Medium | Verify limits; warm the app before demo |
| R-06 | Orphaned files | Medium / Low | Compensating delete and cleanup script |

### 14.3 Edge cases

| Case | Expected behaviour |
|---|---|
| Member removed while editing | Save returns 404; UI shows "You no longer have access" |
| Two users edit one record | Second save gets `VERSION_CONFLICT` |
| Parallel version uploads | Row lock serialises numbering |
| Upload interrupted | No rows; partial object removed |
| Same key, different metric direction across experiments | No best value marked |
| Metric in different units | Show unit per cell; no best value; no chart for that key |
| Text parameter `"0.01"` vs number `0.01` | Numbers compare numerically, text exactly; type mismatch counts as differing |
| Archived project has overdue tasks | Excluded from the home dashboard |
| Deleted experiment's code | Never reissued |
| Comparison URL contains deleted or foreign ID | 404 |

### 14.4 Unresolved decisions

The agent proceeds with the default and lists these in each sprint report.

| ID | Question | Default |
|---|---|---|
| U-01 | Does the guide require a specific stack or cloud provider? | Stack in §10 |
| U-02 | Is self-service password reset required? | No (CLI reset) |
| U-03 | Are UML/SRS documents separate graded deliverables? | Produce a short SRS pointer and diagrams in `docs/` |
| U-04 | Are larger datasets needed? | No; 50 MB |
| U-05 | Are comments required for "collaboration"? | No |

## 15. Traceability matrix

| Module | Requirements | Tables | API | Screens | Tests | Plan tasks |
|---|---|---|---|---|---|---|
| M1 Auth | FR-001..007 | users, sessions | API-001..006 | SCR-001, 002, 004 | TS-01 | T-201..203 |
| M2 Projects | FR-010..015 | projects, project_members | API-010..014 | SCR-003, 005, 006 | TS-02 | T-204..206 |
| M3 Literature | FR-020..027 | papers, tags, paper_tags, files | API-020..028 | SCR-007, 008 | TS-03 | T-302..304 |
| M4 Datasets | FR-030..037 | datasets, dataset_versions, files | API-030..036 | SCR-009, 010 | TS-04 | T-301, T-305..307 |
| M5 Experiments | FR-040..049 | experiments, experiment_entries, experiment_metrics, experiment_dataset_versions | API-040..047 | SCR-011..014 | TS-05 | T-401..404 |
| M6 Tasks | FR-050..056 | tasks, milestones | API-050..057 | SCR-015, 016 | TS-06 | T-405..407 |
| M7 Analytics | FR-060..064 | reads all content tables | API-060..063 | SCR-003, 017 | TS-07 | T-501..503 |
| M8 Collaboration | FR-070..076 | project_members, activity_logs | API-070..075 | SCR-018, 019, 020 | TS-08 | T-207, T-504..506 |
