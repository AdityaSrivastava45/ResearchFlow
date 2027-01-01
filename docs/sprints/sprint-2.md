# Sprint 2 Report — Database, Authentication, Projects & Access Control

Date: 31 December 2026 · Branch: `sprint-2/database-auth-projects` · Scope: T-201 through T-207 (T-208 blocked) · Gate: G2

## Tasks completed

| Task  | Delivered                                                                                                                                                                                                                                                                                                                                                                                          |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-201 | Prisma 7 `schema.prisma` + `prisma.config.ts` + additive migration `001_core` for `users`, `sessions`, `projects`, `project_members`, `activity_logs`; partial unique owner index and `target_date >= start_date` check; generated Prisma client wired via `PrismaPg` adapter; migration tests and factories.                                                                                      |
| T-202 | Auth API (API-001..006): Argon2id (19 MiB, 2 iterations, parallelism 1), 32-byte tokens stored as SHA-256, `rf_session` cookie, 7-day idle / 30-day total expiry, identical `INVALID_CREDENTIALS` for bad email/password, logout deletion, profile `version` conflicts, password change revoking other sessions, auth rate limit 10/15 min, operator CLI password reset (`FR-007`, no HTTP route). |
| T-203 | SCR-001 `/register`, SCR-002 `/login`, SCR-004 `/account`, `ProtectedRoute` with return-to path, React Hook Form + shared Zod validation, loading/error/success states, logout.                                                                                                                                                                                                                    |
| T-204 | Central `requireMember(minRole)`, `assertOwner`, `assertNotArchived`, `canDeleteRecord`, transactional activity writer, `GET /projects/:pid/activity` (API-075), complete Sprint 2 permission matrix (43 tests).                                                                                                                                                                                   |
| T-205 | Projects API (API-010..014): membership-only listing/search/filter/pagination, transactional Owner creation, overview counts, Owner-only edit/archive/unarchive/delete with `VERSION_CONFLICT` and exact-title confirmation.                                                                                                                                                                       |
| T-206 | SCR-003 dashboard, create dialog, project cards with `RoleBadge`, SCR-005 overview with counts and latest activity, SCR-006 settings with archive and delete zones, archived banner, conflict banner.                                                                                                                                                                                              |
| T-207 | Idempotent development seed (`prisma/seed.ts`) with Owner, Collaborator, Viewer, non-member and demo project; refuses `NODE_ENV=production`.                                                                                                                                                                                                                                                       |

## Deferred / blocked

- **T-208 (deployment):** preparation documented in `docs/deployment.md`; **blocked pending explicit owner authorization** for Render, Neon and Cloudflare R2 accounts/resources and credentials. No cloud accounts or paid services were created.
- M3–M8 business modules, membership management endpoints (API-070..074) and full E2E journeys WF-02..09 remain in Sprints 3–5.
- Production smoke (`register → create project → logout`) remains pending deployment authorization.

## Files and modules changed

- `apps/api/prisma/{schema.prisma,migrations/001_core/migration.sql,migrations/migration_lock.toml,seed.ts}`, `apps/api/prisma.config.ts`
- `apps/api/src/core/{config.ts,db.ts,password.ts,session.ts}`, `apps/api/src/app.ts`, `apps/api/src/server.ts`, `apps/api/src/types/express.d.ts`
- `apps/api/src/modules/{auth,projects,members,activity}/`, `apps/api/src/scripts/reset-password.ts`
- `apps/api/test/{helpers,factories,migration,auth,projects,permission-matrix}.test.ts`
- `apps/web/src/app/{router,providers,ProtectedRoute,AppLayout,AppShell}.tsx`, `apps/web/src/lib/navigation.ts`, `apps/web/src/components/ui/{ConflictBanner,FormField,PageHeader}.tsx`
- `apps/web/src/features/{auth,account,projects}/`, `apps/web/src/features/auth/LoginPage.test.tsx`, `apps/web/src/features/projects/ProjectsPage.test.tsx`, `apps/web/src/components/ui/ConflictBanner.test.tsx`
- `e2e/{playwright.config.ts,sprint-2.spec.ts}` (replaces Sprint 1 foundation smoke), `.github/workflows/ci.yml`, `package.json`, `apps/api/package.json`, `Dockerfile`, `.gitignore`, `eslint.config.js`, `vitest.config.ts`
- `README.md`, `docs/{backlog,decisions,deployment}.md`, `docs/sprints/sprint-1.md`, `docs/sprints/sprint-2.md`

## Database schema and migration details

`001_core` creates five tables with UUID primary keys (`gen_random_uuid()`), `created_at timestamptz`, `updated_at timestamptz` and `version` on the `(U)` tables `users` and `projects`; `ProjectStatus` and `ProjectRole` enum types; `sessions.token_hash char(64) unique` and indexes on `user_id`/`expires_at`; `project_members` composite PK `(project_id, user_id)` with `ON DELETE CASCADE` on `project_id`; `activity_logs` index `(project_id, created_at DESC)`; hand-written partial unique index on `project_members(project_id) WHERE role='OWNER'` and check constraint `projects_target_date_ge_start_date`.

## Authentication and authorization behaviour

Argon2id hashes are never logged or returned. Passwords are checked against a constant-work dummy hash for unknown emails so responses are identical (`401 INVALID_CREDENTIALS`). Session cookies are `HttpOnly; SameSite=Lax; Path=/` (`Secure` in production), with SHA-256 token digests stored and idle/total expiry enforced. Every project route uses `requireMember(minRole)` checking membership by both project and user ID: non-members receive `404 NOT_FOUND`, insufficient roles `403 FORBIDDEN`, archived content writes `409 PROJECT_ARCHIVED` (Owner may still unarchive/delete). All patch routes require `version` and return `409 VERSION_CONFLICT` when stale. Activity rows are written in the same transaction as the change.

## Tests executed and actual results

| Check                                                          | Result                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm ci`                                                       | Passed (592 packages from lockfile)                                                                                                                                                                                                                                                              |
| `npm run db:migrate` from clean DB                             | Passed (`001_core` applied; idempotent re-run reports no pending migrations)                                                                                                                                                                                                                     |
| `npm run db:seed` (twice)                                      | Passed, idempotent; production guard present                                                                                                                                                                                                                                                     |
| `npm run lint`, `npm run typecheck`, `npm run format:check`    | Passed, 0 errors/warnings                                                                                                                                                                                                                                                                        |
| `npm run test`                                                 | 104 tests total: 103 passed in one local run on the PGlite compatibility harness; the intentional CHECK-constraint case was verified separately (pass) because `@electric-sql/pglite-socket` resets connections after a constraint violation. **104/104 passed in CI on real PostgreSQL 17.12.** |
| `npm run audit:prod`                                           | 0 vulnerabilities                                                                                                                                                                                                                                                                                |
| `npm run build`                                                | Passed (shared, API, web)                                                                                                                                                                                                                                                                        |
| `npm run verify`                                               | Locally 103/104 due to the PGlite constraint-error harness limitation; CI result below                                                                                                                                                                                                           |
| `npm run test:e2e`                                             | **4/4 passed** locally (Chromium: health/ready, WF-01 registration → create → overview → archive/unarchive, FR-004 return-to/login/logout, axe + 360 px layout)                                                                                                                                  |
| Owner uniqueness / date check / cross-project / removed member | Covered by `migration.test.ts` and `permission-matrix.test.ts` (owner uniqueness and date check verified locally individually)                                                                                                                                                                   |

## GitHub Actions CI

**Passed** on `c7022c5`: run **53001845343** — https://github.com/AdityaSrivastava45/ResearchFlow/actions/runs/53001845343

All steps succeeded: checkout, Node 24 setup, `npm ci`, pinned RustFS bucket init, production audit, `001_core` migration deploy, `npm run verify` (lint, typecheck, 104 tests, build on PostgreSQL 17.12), `/health` + `/ready` smoke, Chromium install and 4/4 Playwright E2E. Actions versions were upgraded to `checkout@v7` and `setup-node@v7` to eliminate Node 20 deprecation warnings.

## Gate G2 status — PARTIAL

Passed: `npm ci`, clean migration from empty PostgreSQL 17.12, repeatable seed, lint, typecheck, 104 unit/integration/permission-matrix tests, production audit (0 vulnerabilities), build, `npm run verify`, 4/4 Playwright E2E, auth/project API smoke, owner uniqueness constraint, cross-project and removed-member rejection, and full CI green on `53001845343`.

Remaining (T-208): production register → create project → logout smoke is pending explicit owner authorization for Neon, Cloudflare R2 and Render accounts/credentials. No cloud resources were created.

## Open decisions and issues

- U-01..U-05 remain open with their defaults; D-01..D-10 recorded in `docs/decisions.md`.
- T-208 requires explicit authorization before any deployment or credential provisioning.
- Pull request creation via the GitHub API returned 404 with the available Git Credential Manager installation token (contents write only, no pull-request write permission). The branch is pushed; PR creation requires `gh auth login` with pull-request scopes or opening https://github.com/AdityaSrivastava45/ResearchFlow/pull/new/sprint-2/database-auth-projects.
