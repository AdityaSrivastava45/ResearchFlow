# ResearchFlow: Implementation Plan

Version 1.0, 30 December 2026. Companion to `PRD.md`, which defines all IDs (`FR`, `AC`, `NFR`, `API`, `SCR`, `SEC`, `TS`, `WF`).

## 1. Rules for the coding agent

1. Read all of `PRD.md` before writing code.
2. Work sprint by sprint, tasks in listed order unless dependencies allow otherwise.
3. Do not start a sprint until the previous gate is green.
4. Build vertical slices: schema → migration → shared types → service → route → tests → UI → E2E.
5. **Definition of done for a task:** acceptance criteria tested and passing; lint and typecheck clean; loading, empty and error states present; permission matrix rows added; docs updated; committed with the task ID.
6. Never weaken, skip or delete a failing test to pass a gate.
7. Record deviations and new assumptions in `docs/decisions.md`.
8. Stop and ask the owner only for: credentials or account creation, spending money, a conflict between confirmed (**C**) requirements, or a destructive action on production data.
9. End each sprint with `docs/sprints/sprint-N.md`: done, deferred, test results, open decisions, demo steps. Present it for review with the guide; continue if the gate is green and no change is requested.

## 2. Development architecture and initial setup

Modular monolith, npm workspaces (`apps/api`, `apps/web`, `packages/shared`, `e2e`), as in PRD §10.

**Local services** (`docker-compose.yml`): PostgreSQL 17 (dev and test databases) and an S3-compatible server with bucket initialisation. Pin image tags; if the chosen S3 image is unmaintained or unavailable, use another S3-compatible one and record it.

**Required commands:**

| Command | Result |
|---|---|
| `docker compose up -d` | Database and storage |
| `npm ci` | Install from lockfile |
| `npm run db:migrate` | Apply migrations (dev) |
| `npm run db:seed` | Demo data |
| `npm run dev` | API on 3000, web on 5173 with API proxy |
| `npm run verify` | lint, typecheck, unit and integration tests, build |
| `npm run test:e2e` | Playwright |

**Prisma:** install with `prisma@7`, `@prisma/client@7` and `@prisma/adapter-pg@7`. Do not use `@latest`. Never run `npx prisma` where the local pinned binary might be missing.

**Human inputs needed (ask at Sprint 1):** GitHub repository, Render, Neon and Cloudflare accounts.

## 3. Schedule and dependencies

| Sprint | Week | Theme (matches presentation) | Deliverable |
|---|---|---|---|
| S1 | 1 | Requirements, planning, design | Contracts, design docs, scaffold, CI |
| S2 | 2 | Database, auth, projects | Deployed login and project module, RBAC core |
| S3 | 3 | Literature and datasets | M3, M4 |
| S4 | 4 | Experiments and tasks | M5, M6 |
| S5 | 5 | Analytics, UI, collaboration | M7, M8 UI, integrated UI |
| S6 | 6 | Testing, deployment, documentation | Release and report |

```mermaid
gantt
    title Six one-week sprints (relative weeks)
    dateFormat  YYYY-MM-DD
    axisFormat  W%W
    section Plan
    S1 Design and scaffold      :s1, 2027-01-04, 7d
    section Build
    S2 Auth, projects, RBAC     :s2, after s1, 7d
    S3 Literature, datasets     :s3, after s2, 7d
    S4 Experiments, tasks       :s4, after s3, 7d
    S5 Analytics, collaboration :s5, after s4, 7d
    section Release
    S6 Harden and release       :s6, after s5, 7d
```

Dates in the chart are placeholders; shift to the actual start date.

| Module | Needs first | Why |
|---|---|---|
| Projects | Auth | Ownership |
| RBAC core | Auth, Projects | Every later route depends on it, so it lands in S2, not S5 |
| File service | RBAC | Used by datasets and paper PDFs |
| Literature | RBAC, file service (PDF only) | |
| Datasets | File service | |
| Experiments | Datasets | Version links |
| Tasks | RBAC, Experiments | Optional experiment link |
| Analytics | M3–M6 | Aggregates them |
| Member management UI | RBAC core | Until S5, tests and seed create members directly |

## 4. Sprint plans

### Sprint 1: Design and foundation

| Task | Subtasks | Depends | Refs |
|---|---|---|---|
| T-101 Requirements and backlog | Copy PRD and plan into `docs/`; create backlog with FR IDs; note open decisions U-01..05 | | §14 |
| T-102 Design artefacts | ERD, architecture, use-case and key sequence diagrams in `docs/design.md`; wireframe notes for SCR-001..020 | T-101 | §7, §8 |
| T-103 Scaffold monorepo | Workspaces, strict TS, ESLint, Prettier, scripts, `.env.example`, README | T-101 | NFR-008, 011 |
| T-104 Local services and CI | Compose; GitHub Actions running `npm run verify` with Postgres and storage services; dependency audit | T-103 | NFR-004 |
| T-105 API skeleton | Config validation, logger with request ID and redaction, error envelope, `/health`, `/ready` | T-103 | API-080, 081, NFR-009, SEC-008 |
| T-106 Web skeleton | Router, `AppShell`, base components, API client (error mapping, CSRF header, 401 redirect), tokens, responsive sidebar | T-103 | §7.1 |
| T-107 Shared contracts | Zod schemas, enums, limits from PRD §9.2 | T-103 | §9 |

**Deliverables:** running empty app, `docs/design.md`, backlog, CI.

**Gate G1:** clean clone runs with the documented commands; `npm run verify` green in CI; `/health` returns 200; design document covers all 8 modules.

### Sprint 2: Database, authentication, projects, access control

| Task | Subtasks | Depends | Refs |
|---|---|---|---|
| T-201 Core schema | Migration `001_core`: users, sessions, projects, project_members, activity_logs, partial owner index, date check; test factories | T-105 | §8 |
| T-202 Auth API | Register, login, logout, me, profile, password; Argon2id; sessions; CSRF; rate limits; reset script | T-201, T-107 | FR-001..007, API-001..006, SEC-001..005 |
| T-203 Auth UI | SCR-001, 002, 004; route guard; return-to path | T-202, T-106 | AC-004 |
| T-204 RBAC core | `requireMember(minRole)` middleware, archive guard, policy functions, activity writer; matrix test harness | T-201 | §3, FR-074, 075 |
| T-205 Projects API | CRUD, archive, delete, overview counts | T-204 | FR-010..015, API-010..014 |
| T-206 Projects UI | SCR-003 (projects), 005, 006; role badge; archived banner | T-205 | WF-01 |
| T-207 Seed data | Users for all three roles and a non-member; demo project | T-205 | FR-074 |
| T-208 First deployment | Dockerfile; Neon database; R2 bucket; Render service; env vars; migrate-on-start; CSP and HTTPS | T-202 | PRD §13 |

**Deliverables:** public URL with register, login, project management.

**Gate G2:** TS-01 and TS-02 pass; matrix covers all project routes; single-owner index verified by a test; production smoke (register → create project → log out) passes.

### Sprint 3: Literature and datasets

| Task | Subtasks | Depends | Refs |
|---|---|---|---|
| T-301 File service | Migration `002_content`: files, papers, tags, paper_tags, datasets, dataset_versions; streaming upload, hashing, size and type checks, signed URLs, compensating delete, upload rate limit | G2 | SEC-009..011, SEC-013 |
| T-302 Literature API | CRUD, DOI normalisation, tags, search text, filters | T-301 | FR-020..025, 027, API-020..024, 028 |
| T-303 Literature UI | SCR-007, 008; `TagInput`; conflict banner component (reused later) | T-302 | WF-03, FR-076 |
| T-304 SHOULD: paper PDF | Attach, replace, download, remove | T-301, T-303 | FR-026, API-025..027 |
| T-305 Dataset API | Create with v1, new version with row lock, quota, duplicate checksum, metadata, delete, download | T-301 | FR-030..037, API-030..036 |
| T-306 Dataset UI | SCR-009, 010; `FileDropzone`; progress; retry | T-305 | WF-04 |
| T-307 Upload verification | Parallel-upload, abort, storage-failure, DB-failure and checksum round-trip tests; one upload on production | T-305 | NFR-005 |

**Deliverables:** literature and dataset modules, deployed.

**Gate G3:** TS-03 and TS-04 pass; 10 parallel version uploads give versions 2–11 with no gaps; failed uploads leave no rows and no objects. `DATASET_IN_USE` is tested in G4.

### Sprint 4: Experiments and tasks

| Task | Subtasks | Depends | Refs |
|---|---|---|---|
| T-401 Experiment API | Migration `003_experiments`: experiments, entries, metrics, version links; sequence codes in a transaction; CRUD; duplicate (SHOULD) | G3 | FR-040..047, API-040..045 |
| T-402 Experiment UI | SCR-011, 012, 013; `KeyValueEditor`, `MetricEditor`, version picker | T-401 | WF-05 |
| T-403 Comparison engine | Pure function: key union, difference flags, best-value rules, edge cases; CSV | T-401 | FR-048, 049, API-046, 047 |
| T-404 Comparison UI | SCR-014; differences toggle; chart plus table; URL state; reference fixture seeded | T-403 | WF-06, AC-048 |
| T-405 Task API | Migration `004_planning`: milestones, tasks; CRUD; assignee rules; progress | T-401 | FR-050..056, API-050..057 |
| T-406 Task UI | SCR-015, 016; board, list, filters, side panel | T-405 | WF-07 |
| T-407 Dataset-use guard | Enforce and test deletion block; show linked experiments on SCR-010 | T-401 | AC-037 |

**Deliverables:** experiment and task modules, deployed.

**Gate G4:** TS-05 and TS-06 pass; fixture marks Exp-C as best accuracy; cross-project references are rejected; project delete still succeeds with linked data; E2E WF-01, 03, 04, 05, 06, 07 pass.

### Sprint 5: Analytics, collaboration, integration

| Task | Subtasks | Depends | Refs |
|---|---|---|---|
| T-501 Analytics API | Aggregations, metric trend, home dashboard | G4 | FR-060, 061, 064, API-060, 063 |
| T-502 Reports and export | Report JSON and Markdown, three CSV exports, print styles | T-501 | FR-062, 063, API-061, 062, SEC-012 |
| T-503 Analytics UI | SCR-017; My tasks on SCR-003; text/table equivalents for charts | T-501, T-502 | WF-08, NFR-006 |
| T-504 Membership API | Add, change role, remove, leave, transfer; unassign tasks transactionally | G4 | FR-070..073, API-070..074 |
| T-505 Collaboration UI | SCR-018, 019, 020; role-based rendering on every screen | T-504 | WF-02, WF-09 |
| T-506 Activity and conflicts audit | Verify every write logs activity and every PATCH except API-072 checks `version`; activity API | T-504 | FR-075, 076, API-075 |
| T-507 UI integration pass | Consistent states and dialogs, breadcrumbs, 360 px layout, keyboard, cold-start notice | T-503, T-505 | §7, NFR-003, 006, 007 |

**Deliverables:** feature-complete application.

**Gate G5:** TS-07 and TS-08 pass; full permission matrix green; removed member loses access on next request; E2E WF-01..09 pass. **Feature freeze.**

### Sprint 6: Hardening, release, documentation

| Task | Subtasks | Depends | Refs |
|---|---|---|---|
| T-601 Security review | Walk SEC-001..013 with evidence; audit; check logs and headers; IDOR tests across two projects | G5 | NFR-004, 009 |
| T-602 Performance | Seed NFR-001 volume; load script; fix N+1 queries and indexes; bundle split; Lighthouse | G5 | NFR-001, 002, 012 |
| T-603 Accessibility and browsers | axe, keyboard walkthrough, Firefox and WebKit smoke | G5 | NFR-006, 007 |
| T-604 Backup and recovery | Dump, restore to empty database, write steps; run orphan cleanup (dry run first) | G5 | NFR-010, R-06 |
| T-605 Production release | Section 7 checklist; tag `v1.0.0` | T-601..604 | G-06 |
| T-606 Documentation | README, `deployment.md`, `user-guide.md`, API summary, updated diagrams, test report, known limitations | T-605 | PRD §12, §13 |

**Deliverables:** tagged release, live URL, documentation, final report.

**Gate G6:** Section 7 complete; every MUST requirement has a passing test or recorded manual check.

## 5. Testing and verification gates

| When | Run |
|---|---|
| During a task | Related unit and integration tests |
| Before each commit | Lint, typecheck, affected tests |
| Every push | `npm run verify` in CI |
| Sprint end | `verify`, `test:e2e`, migration from empty database, migration on a copy of the previous sprint's data, production smoke |
| Sprint 6 | Non-functional checks and release checklist |

Coverage targets (NFR-008): API lines ≥ 75%; authorization code 100% branches. Each gate adds its matrix rows; a route without matrix rows fails the gate.

## 6. Migration, integration, deployment, documentation

### 6.1 Database migrations

| Migration | Sprint | Contents |
|---|---|---|
| `001_core` | 2 | users, sessions, projects, members, activity |
| `002_content` | 3 | files, papers, tags, datasets, versions |
| `003_experiments` | 4 | experiments, entries, metrics, links |
| `004_planning` | 4 | milestones, tasks |

1. Generate with `prisma migrate dev`; hand-add partial indexes, `lower()` indexes and checks; review the SQL.
2. Never edit an applied migration; add a new one.
3. Production uses `prisma migrate deploy` with `DIRECT_URL`, at container start. Include the Prisma CLI in production dependencies.
4. Back up before any destructive change. Use expand → migrate → contract.
5. Never run `migrate reset` or the demo seed against production.

### 6.2 Integration

Merge small branches to `main` with green CI. Shared schema changes land with both API and web updates in the same change.

### 6.3 Deployment

1. Create Neon project; copy pooled and direct URLs.
2. Create private R2 bucket and a token limited to it; set bucket CORS only if the browser needs it.
3. Create Render web service from the Dockerfile; set PRD §13 variables; health check path `/health`.
4. Enable deploy only after CI passes.
5. Smoke test.

**Rollback:** redeploy the previous successful build. Migrations stay backward compatible for one release so no down migration is required.

### 6.4 Documentation

Update as you go; T-606 only completes it. Required: README, `design.md`, `decisions.md`, `deployment.md`, `user-guide.md`, `test-report.md`, sprint reports.

## 7. Final end-to-end and release checklist

**E2E script (production, two browser profiles):**

- [ ] Register Owner and second user (WF-01)
- [ ] Create project; add second user as Collaborator (WF-02)
- [ ] Add a paper with tags and notes; duplicate DOI is rejected (WF-03)
- [ ] Upload dataset v1 and v2; download v1 and match SHA-256 (WF-04)
- [ ] Create Exp-A, B, C linked to a version (WF-05)
- [ ] Compare them; Exp-C is best; export CSV (WF-06)
- [ ] Create milestone and tasks; assign; complete one; progress is correct (WF-07)
- [ ] View analytics; download report; print preview (WF-08)
- [ ] Change second user to Viewer: writes are blocked in UI and API
- [ ] Remove the user: next request returns 404
- [ ] Re-add, transfer ownership (WF-09)
- [ ] Archive (writes blocked), unarchive, delete a throwaway project

**Release:**

- [ ] All gates G1–G6 recorded as passed
- [ ] CI green on the release commit; no high or critical production advisories
- [ ] Production env vars set; no secrets in repository history
- [ ] Migrations applied; `/health` and `/ready` return 200
- [ ] HTTPS, secure cookie and security headers verified
- [ ] Bucket not publicly readable; expired download URL fails
- [ ] Backup taken and restore rehearsed
- [ ] Free-tier limits re-checked; cold start tested
- [ ] Documentation complete; `v1.0.0` tagged
- [ ] Demo account credentials shared privately, not committed

## 8. If the schedule slips

Cut in this order, and record it: (1) Firefox/WebKit smoke, (2) FR-026 paper PDF, (3) FR-047 duplicate experiment, (4) metric trend chart polish, (5) board view in favour of list view (requires owner approval because FR-053 is MUST). Never cut authorization, version immutability, migrations or tests of them.

## 9. Requirement coverage

| Module | Requirements | Implemented in | Verified by |
|---|---|---|---|
| M1 | FR-001..007 | T-202, T-203 | TS-01, G2 |
| M2 | FR-010..015 | T-205, T-206 | TS-02, G2 |
| M3 | FR-020..027 | T-302, T-303, T-304 | TS-03, G3 |
| M4 | FR-030..037 | T-305, T-306, T-407 | TS-04, G3, G4 |
| M5 | FR-040..049 | T-401..404 | TS-05, G4 |
| M6 | FR-050..056 | T-405, T-406 | TS-06, G4 |
| M7 | FR-060..064 | T-501..503 | TS-07, G5 |
| M8 | FR-070..076 | T-204, T-303, T-504..506 | TS-08, G5 |
