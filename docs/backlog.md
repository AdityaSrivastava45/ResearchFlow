# ResearchFlow — Traceable Development Backlog

SRS pointer (U-03): the authoritative requirements are `docs/PRD.md` (functional, non-functional, security, data and API specifications) and `docs/IMPLEMENTATION_PLAN.md` (sprint plan and gates). This backlog maps every stable requirement ID to its implementing plan task, verification suite and current status. IDs are stable and never renumbered.

**Status values:** `Done` · `In progress` · `Planned` · `Deferred (SHOULD)`. Sprint 1 is foundation only; all business-module requirements are `Planned` until their sprint gate is green.

## 1. Functional requirements (PRD §4)

### M1 — Authentication & User Management

| FR ID  | Requirement summary                                      | API          | Screen  | Plan tasks   | Test suite | Sprint | Status |
| ------ | -------------------------------------------------------- | ------------ | ------- | ------------ | ---------- | ------ | ------ |
| FR-001 | Register with name, email, password                      | API-001      | SCR-001 | T-202, T-203 | TS-01      | S2     | Done   |
| FR-002 | Log in; identical error for wrong email/password         | API-002      | SCR-002 | T-202, T-203 | TS-01      | S2     | Done   |
| FR-003 | Log out deletes session                                  | API-003      | SCR-004 | T-202, T-203 | TS-01      | S2     | Done   |
| FR-004 | 7-day idle / 30-day total session expiry; return-to path | API-002, 004 | SCR-002 | T-202, T-203 | TS-01      | S2     | Done   |
| FR-005 | View and edit profile; email read-only                   | API-004, 005 | SCR-004 | T-202, T-203 | TS-01      | S2     | Done   |
| FR-006 | Change password; revoke other sessions                   | API-006      | SCR-004 | T-202, T-203 | TS-01      | S2     | Done   |
| FR-007 | Operator CLI password reset; no HTTP route               | —            | —       | T-202        | TS-01      | S2     | Done   |

### M2 — Research Project Management

| FR ID  | Requirement summary                                      | API     | Screen  | Plan tasks          | Test suite | Sprint | Status |
| ------ | -------------------------------------------------------- | ------- | ------- | ------------------- | ---------- | ------ | ------ |
| FR-010 | Create project; creator becomes Owner transactionally    | API-011 | SCR-003 | T-205, T-206        | TS-02      | S2     | Done   |
| FR-011 | List own projects with role badge, search, status filter | API-010 | SCR-003 | T-205, T-206        | TS-02      | S2     | Done   |
| FR-012 | Project overview with counts and 10 latest activities    | API-012 | SCR-005 | T-205, T-206        | TS-02      | S2     | Done   |
| FR-013 | Edit project (Owner, version conflict)                   | API-013 | SCR-006 | T-205, T-206        | TS-02      | S2     | Done   |
| FR-014 | Archive / unarchive; archived projects read-only         | API-013 | SCR-006 | T-204, T-205, T-206 | TS-02      | S2     | Done   |
| FR-015 | Delete project with exact title confirmation             | API-014 | SCR-006 | T-205, T-206        | TS-02      | S2     | Done   |

### M3 — Literature Management

| FR ID  | Requirement summary                                       | API               | Screen  | Plan tasks   | Test suite | Sprint | Status            |
| ------ | --------------------------------------------------------- | ----------------- | ------- | ------------ | ---------- | ------ | ----------------- |
| FR-020 | Add paper manually (title required; year 1500..current+1) | API-021           | SCR-008 | T-302, T-303 | TS-03      | S3     | Planned           |
| FR-021 | List, search, filter papers (20/page)                     | API-020           | SCR-007 | T-302, T-303 | TS-03      | S3     | Planned           |
| FR-022 | View and edit paper with conflict detection               | API-022, 023      | SCR-008 | T-302, T-303 | TS-03      | S3     | Planned           |
| FR-023 | Delete paper with confirmation                            | API-024           | SCR-008 | T-302, T-303 | TS-03      | S3     | Planned           |
| FR-024 | Per-project tags, case-insensitive unique, max 10/paper   | API-021, 023, 028 | SCR-008 | T-302, T-303 | TS-03      | S3     | Planned           |
| FR-025 | Notes up to 20,000 chars with line breaks; reading status | API-021, 023      | SCR-008 | T-302, T-303 | TS-03      | S3     | Planned           |
| FR-026 | **SHOULD**: one PDF per paper with signature check        | API-025..027      | SCR-008 | T-304        | TS-03      | S3     | Deferred (SHOULD) |
| FR-027 | Duplicate DOI prevention (case-insensitive)               | API-021, 023      | SCR-008 | T-302        | TS-03      | S3     | Planned           |

### M4 — Dataset Management

| FR ID  | Requirement summary                                                          | API          | Screen       | Plan tasks   | Test suite | Sprint | Status  |
| ------ | ---------------------------------------------------------------------------- | ------------ | ------------ | ------------ | ---------- | ------ | ------- |
| FR-030 | Create dataset with version 1 atomically                                     | API-031      | SCR-009      | T-301, T-305 | TS-04      | S3     | Planned |
| FR-031 | Upload new version; serialised numbering, change note                        | API-035      | SCR-010      | T-301, T-305 | TS-04      | S3     | Planned |
| FR-032 | Version history (number, file, size, SHA-256, note, uploader)                | API-032      | SCR-010      | T-305, T-306 | TS-04      | S3     | Planned |
| FR-033 | Download any version; SHA-256 match; 60 s signed URL                         | API-036      | SCR-010      | T-301, T-305 | TS-04      | S3     | Planned |
| FR-034 | Versions immutable (no update/delete API)                                    | —            | SCR-010      | T-305        | TS-04      | S3     | Planned |
| FR-035 | Upload validation: extensions, 1 B–50 MB, 500 MB/project, duplicate checksum | API-031, 035 | SCR-009, 010 | T-301, T-305 | TS-04      | S3     | Planned |
| FR-036 | Edit dataset name/description; unique name ignoring case                     | API-033      | SCR-010      | T-305, T-306 | TS-04      | S3     | Planned |
| FR-037 | Owner deletes whole dataset; blocked if referenced                           | API-034      | SCR-010      | T-305, T-407 | TS-04, G4  | S3/S4  | Planned |

### M5 — Experiment Tracking & Comparison

| FR ID  | Requirement summary                                  | API          | Screen       | Plan tasks   | Test suite | Sprint | Status            |
| ------ | ---------------------------------------------------- | ------------ | ------------ | ------------ | ---------- | ------ | ----------------- |
| FR-040 | Create experiment with `EXP-001` sequence code       | API-041      | SCR-012      | T-401, T-402 | TS-05      | S4     | Planned           |
| FR-041 | Config and parameter entries (≤50 each, unique keys) | API-041, 043 | SCR-012      | T-401, T-402 | TS-05      | S4     | Planned           |
| FR-042 | Metrics (≤30, finite, unit, direction)               | API-041, 043 | SCR-012      | T-401, T-402 | TS-05      | S4     | Planned           |
| FR-043 | Observations, results, manual status, run date       | API-041, 043 | SCR-012      | T-401, T-402 | TS-05      | S4     | Planned           |
| FR-044 | List/filter/search/sort experiments                  | API-040      | SCR-011      | T-401, T-402 | TS-05      | S4     | Planned           |
| FR-045 | View, edit (atomic entry replacement), delete        | API-042..044 | SCR-012, 013 | T-401, T-402 | TS-05      | S4     | Planned           |
| FR-046 | Link up to 5 dataset versions from same project      | API-041, 043 | SCR-012      | T-401, T-402 | TS-05      | S4     | Planned           |
| FR-047 | **SHOULD**: duplicate experiment without results     | API-045      | SCR-013      | T-401, T-402 | TS-05      | S4     | Deferred (SHOULD) |
| FR-048 | Side-by-side comparison of 2–5 experiments           | API-046      | SCR-014      | T-403, T-404 | TS-05      | S4     | Planned           |
| FR-049 | Comparison metric chart, CSV export, URL selection   | API-047      | SCR-014      | T-403, T-404 | TS-05      | S4     | Planned           |

### M6 — Task & Milestone Management

| FR ID  | Requirement summary                                               | API                    | Screen       | Plan tasks   | Test suite   | Sprint | Status  |
| ------ | ----------------------------------------------------------------- | ---------------------- | ------------ | ------------ | ------------ | ------ | ------- |
| FR-050 | Create and edit task fields                                       | API-051, 052           | SCR-015      | T-405, T-406 | TS-06        | S4     | Planned |
| FR-051 | Assignee must be Owner/Collaborator; unassign on removal/demotion | API-051, 052, 072, 073 | SCR-015, 018 | T-405, T-504 | TS-06, TS-08 | S4/S5  | Planned |
| FR-052 | Status transitions with `completed_at` handling                   | API-051, 052           | SCR-015      | T-405, T-406 | TS-06        | S4     | Planned |
| FR-053 | Board and list views with filters (including overdue)             | API-050                | SCR-015      | T-405, T-406 | TS-06        | S4     | Planned |
| FR-054 | Delete task per §3                                                | API-053                | SCR-015      | T-405, T-406 | TS-06        | S4     | Planned |
| FR-055 | Create, edit, delete milestones; tasks stay unlinked              | API-054..057           | SCR-016      | T-405, T-406 | TS-06        | S4     | Planned |
| FR-056 | Milestone progress (rounded DONE/all; 0% when empty)              | API-054                | SCR-016      | T-405, T-406 | TS-06        | S4     | Planned |

### M7 — Analytics & Reporting

| FR ID  | Requirement summary                                     | API     | Screen       | Plan tasks   | Test suite | Sprint | Status  |
| ------ | ------------------------------------------------------- | ------- | ------------ | ------------ | ---------- | ------ | ------- |
| FR-060 | Project analytics charts and exact counts               | API-060 | SCR-017      | T-501, T-503 | TS-07      | S5     | Planned |
| FR-061 | Metric trend by run date                                | API-060 | SCR-017      | T-501, T-503 | TS-07      | S5     | Planned |
| FR-062 | Printable on-screen report and Markdown download        | API-061 | SCR-017      | T-502, T-503 | TS-07      | S5     | Planned |
| FR-063 | CSV export of experiments, tasks, papers (formula-safe) | API-062 | SCR-007, 017 | T-502, T-503 | TS-07      | S5     | Planned |
| FR-064 | Home dashboard: my projects and ≤10 open assigned tasks | API-063 | SCR-003      | T-501, T-503 | TS-07      | S5     | Planned |

### M8 — Collaboration & Access Control

| FR ID  | Requirement summary                                          | API       | Screen           | Plan tasks          | Test suite | Sprint | Status                                |
| ------ | ------------------------------------------------------------ | --------- | ---------------- | ------------------- | ---------- | ------ | ------------------------------------- |
| FR-070 | Add registered user by email as Collaborator/Viewer          | API-071   | SCR-018          | T-504, T-505        | TS-08      | S5     | Planned                               |
| FR-071 | Change member role (Owner only, immediate)                   | API-072   | SCR-018          | T-504, T-505        | TS-08      | S5     | Planned                               |
| FR-072 | Remove member or leave project; content remains              | API-073   | SCR-018          | T-504, T-505        | TS-08      | S5     | Planned                               |
| FR-073 | Atomic ownership transfer; exactly one Owner                 | API-074   | SCR-018          | T-504, T-505        | TS-08      | S5     | Planned                               |
| FR-074 | Enforce §3 role matrix on every operation                    | All       | SCR-020          | T-204, T-505, T-506 | TS-08      | S2/S5  | In progress (S2 routes + matrix done) |
| FR-075 | Transactional activity log; no edit/delete API               | API-075   | SCR-019          | T-204, T-506, T-505 | TS-08      | S2/S5  | In progress (writer + API-075 done)   |
| FR-076 | Optimistic concurrency via `version`; preserve unsaved input | All PATCH | All edit screens | T-303, T-506, T-507 | TS-08      | S3/S5  | Planned                               |

## 2. Non-functional requirements (PRD §5)

| NFR ID  | Category        | Requirement                                                       | Owner tasks                | Verification                  | Sprint | Status                          |
| ------- | --------------- | ----------------------------------------------------------------- | -------------------------- | ----------------------------- | ------ | ------------------------------- |
| NFR-001 | Performance     | p95 API < 500 ms (500 records/type, 20 users)                     | T-602                      | Load script                   | S6     | Planned                         |
| NFR-002 | Performance     | LCP < 2.5 s; initial JS < 300 KB gzipped                          | T-602                      | Lighthouse, build report      | S6     | Planned                         |
| NFR-003 | Availability    | "Waking server…" after 3 s and retries reads                      | T-106, T-507               | Manual cold-start test        | S1/S5  | In progress (client foundation) |
| NFR-004 | Security        | §11 rules; no high/critical production advisories                 | T-104, T-601, T-605        | Tests, `npm audit --omit=dev` | S1/S6  | In progress (CI audit)          |
| NFR-005 | Reliability     | Multi-row writes transactional; failed upload leaves no record    | T-301, T-305, T-307        | Fault-injection tests         | S3     | Planned                         |
| NFR-006 | Accessibility   | WCAG 2.1 AA basics; charts have table equivalents                 | T-106, T-503, T-507, T-603 | axe scan, keyboard            | S1/S6  | In progress (UI foundation)     |
| NFR-007 | Compatibility   | Current Chrome/Edge/Firefox, Safari 17+, 360–1920 px              | T-507, T-603               | Playwright, manual            | S5/S6  | Planned                         |
| NFR-008 | Maintainability | Strict TS, 0 lint/type errors, ≥75% API lines, 100% auth branches | T-103, T-506, T-601        | CI                            | S1–S6  | In progress (foundation)        |
| NFR-009 | Observability   | Structured JSON logs with request ID and redaction                | T-105, T-601               | Log inspection test           | S1     | In progress                     |
| NFR-010 | Recoverability  | Documented dump/restore, rehearsed once                           | T-604                      | Restore into empty DB         | S6     | Planned                         |
| NFR-011 | Portability     | Fresh clone with ≤5 documented commands                           | T-103, T-104               | Clean-machine run             | S1     | In progress                     |
| NFR-012 | Scale           | 100 users, 50 projects; all lists paginated                       | T-205+, T-602              | Seeded test                   | S6     | Planned                         |

## 3. Security rules (PRD §11)

| SEC ID  | Requirement                                                               | Owner tasks         | Verification            | Sprint | Status                                   |
| ------- | ------------------------------------------------------------------------- | ------------------- | ----------------------- | ------ | ---------------------------------------- |
| SEC-001 | Argon2id ≥19 MiB, 2 iterations, parallelism 1; never log hashes           | T-202, T-601        | TS-01                   | S2     | Done                                     |
| SEC-002 | 32-byte session token; SHA-256 stored; `rf_session` cookie flags          | T-202, T-601        | TS-01                   | S2     | Done                                     |
| SEC-003 | `X-RF-Client: web` + allowed `Origin` on state-changing requests          | T-105, T-202, T-601 | Unit/integration        | S1/S2  | Done                                     |
| SEC-004 | Rate limits (auth 10/15min, uploads 20/h, general 300/15min); trust proxy | T-105, T-202, T-301 | TS-01, TS-04            | S1/S3  | In progress (auth + general; uploads S3) |
| SEC-005 | Zod validation of params/query/body; 1 MB JSON limit                      | T-105, T-107        | Unit/integration        | S1     | Done                                     |
| SEC-006 | Helmet + self-only CSP; HTTPS only                                        | T-105, T-208, T-601 | Header tests            | S1/S2  | In progress (HTTPS in T-208)             |
| SEC-007 | Prisma parameterised queries; no string-built SQL                         | T-201+, T-601       | Code review, IDOR tests | S2     | Done (S2 routes)                         |
| SEC-008 | Environment secrets only; `.env` ignored; fail startup on missing config  | T-103, T-105, T-208 | Config tests            | S1     | In progress                              |
| SEC-009 | Private bucket; keys `projects/{pid}/{uuid}`                              | T-301, T-601        | TS-04                   | S3     | Planned                                  |
| SEC-010 | Streamed uploads, hard limits, extension and signature checks             | T-301, T-601        | TS-03, TS-04            | S3     | Planned                                  |
| SEC-011 | 60 s signed URLs, attachment disposition, sanitised name                  | T-301, T-601        | TS-04                   | S3     | Planned                                  |
| SEC-012 | CSV formula injection neutralisation                                      | T-502, T-403        | TS-07, TS-05            | S4/S5  | Planned                                  |
| SEC-013 | Minimal PII, upload warning, no malware scanning stated                   | T-606, T-106        | User guide              | S6     | Planned                                  |

## 4. Endpoints and screens

All endpoints `API-001`–`API-081` are specified in `docs/PRD.md` §9.3; all screens `SCR-001`–`SCR-020` in §7.2. Their implementation status follows the module tables above. Sprint 1 delivers `API-080` (`/health`) and `API-081` (`/ready`) plus the shared error envelope, and establishes the `AppShell` and UI component foundations used by `SCR-001`–`SCR-020`.

## 5. Test suites and journeys

| ID        | Scope                        | Implemented in       | Status                                      |
| --------- | ---------------------------- | -------------------- | ------------------------------------------- |
| TS-01     | Auth                         | T-202                | Done (10 API tests)                         |
| TS-02     | Projects                     | T-205                | Done (7 API tests)                          |
| TS-03     | Literature                   | T-302, T-304         | Planned                                     |
| TS-04     | Datasets                     | T-305, T-307         | Planned                                     |
| TS-05     | Experiments                  | T-401, T-403         | Planned                                     |
| TS-06     | Tasks                        | T-405                | Planned                                     |
| TS-07     | Analytics                    | T-501, T-502         | Planned                                     |
| TS-08     | Collaboration                | T-204, T-506         | Planned                                     |
| WF-01..09 | End-to-end journeys (PRD §6) | `e2e/` from Sprint 2 | Planned; Sprint 1 includes foundation smoke |

## 6. Sprint 1 task tracking (T-101..T-107)

| Task  | Deliverable                                                                          | Status | Evidence                                   |
| ----- | ------------------------------------------------------------------------------------ | ------ | ------------------------------------------ |
| T-101 | `docs/PRD.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/backlog.md`, `docs/decisions.md` | Done   | U-01..U-05 recorded with defaults          |
| T-102 | `docs/design.md` (architecture, ERD, dependencies, use cases, sequences, wireframes) | Done   | Covers M1–M8 and SCR-001..020              |
| T-103 | npm workspaces, strict TS, ESLint, Prettier, scripts, `.env.example`, README         | Done   | `npm ci`, lint, typecheck, build           |
| T-104 | `docker-compose.yml`, `.github/workflows/ci.yml`, audit job                          | Done   | Compose pinned; CI runs `npm run verify`   |
| T-105 | Express 5 API skeleton, config, logger, errors, security, `/health`, `/ready`        | Done   | Supertest suites                           |
| T-106 | React 19 + Vite shell, router, query client, Tailwind, API client, UI states         | Done   | Testing Library + build                    |
| T-107 | `packages/shared` Zod schemas, enums, limits                                         | Done   | Shared unit tests; consumed by API and web |

## 7. Sprint 2 task tracking (T-201..T-208)

| Task  | Deliverable                                                                        | Status                  | Evidence                                         |
| ----- | ---------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------ |
| T-201 | Prisma 7 core schema + `001_core` migration + owner index + date check + factories | Done                    | `migration.test.ts`, `prisma migrate deploy`     |
| T-202 | Auth API, Argon2id, sessions, CSRF, rate limits, operator CLI reset                | Done                    | `auth.test.ts` (10), `reset-password.ts`         |
| T-203 | Auth UI (SCR-001, 002, 004), route guard, return-to path                           | Done                    | `LoginPage.test.tsx`, E2E FR-004                 |
| T-204 | RBAC core, archive guard, activity writer + API-075, permission matrix             | Done (S2 routes)        | `permission-matrix.test.ts` (43)                 |
| T-205 | Projects API (API-010..014)                                                        | Done                    | `projects.test.ts` (7), matrix tests             |
| T-206 | Projects UI (SCR-003, 005, 006)                                                    | Done                    | `ProjectsPage.test.tsx`, E2E WF-01               |
| T-207 | Repeatable development seed                                                        | Done                    | `prisma/seed.ts`, `npm run db:seed`              |
| T-208 | Deployment configuration and documentation                                         | Blocked (authorization) | `docs/deployment.md`; no cloud resources created |
