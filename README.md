# ResearchFlow

Research & Experiment Management Platform — a modular monolith for managing literature, immutable dataset versions, documented experiments, tasks, milestones, analytics and project collaboration under per-project role-based access.

Sprints 1 and 2 are implemented: requirements/design documentation, shared Zod contracts, local infrastructure, CI, authentication and user management (M1), research projects (M2), core RBAC and activity logging, plus the React 19 application shell and auth/project screens. Modules M3–M8 are scheduled for Sprints 3–5 per `docs/IMPLEMENTATION_PLAN.md`.

## Requirements and design

- `docs/PRD.md` — authoritative product and technical requirements
- `docs/IMPLEMENTATION_PLAN.md` — six-sprint roadmap and verification gates
- `docs/backlog.md` — ID-traceable development backlog (FR, NFR, SEC, API, SCR, TS)
- `docs/design.md` — architecture, ERD, module dependencies, use-case and sequence diagrams, screen notes
- `docs/decisions.md` — unresolved decisions U-01..U-05 and recorded deviations D-01..D-10
- `docs/deployment.md` — deployment preparation (T-208, blocked pending authorization)
- `docs/sprints/sprint-1.md`, `docs/sprints/sprint-2.md` — sprint reports and gate evidence

## Technology stack (PRD §10)

| Layer                | Version                                                                                                                             | Notes                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Node.js / TypeScript | 24.17.0 / 5.9.3 strict                                                                                                              | Exact TypeScript 5.9 for tooling compatibility (D-03) |
| Frontend             | React 19.1.10, Vite 8.4.4, React Router 7.18.7, TanStack Query 5.108.7, React Hook Form 7.93.0, Tailwind CSS 4.3.5, Recharts 3.11.3 | Single-origin SPA served by Express in production     |
| Backend              | Express 5.3.0, Zod 4.6.7, Pino 10.4.0, Helmet 9.0.0, busboy 1.6.0, Argon2 0.45.3                                                    | Routes → services → Prisma layering                   |
| Database / ORM       | PostgreSQL 17.12, Prisma **7.10.1** pinned (`prisma`, `@prisma/client`, `@prisma/adapter-pg`), `pg` 8.23.1                          | Prisma 8 is never installed                           |
| Storage              | `@aws-sdk/client-s3` 3.1191.0; local `rustfs/rustfs:1.0.7`, production Cloudflare R2                                                | Private bucket, 60 s signed downloads                 |
| Tests / tooling      | Vitest 5.1.2, Supertest 7.3.2, Testing Library 16.3.3, Playwright 1.66.0, axe, ESLint 10.17.0, Prettier 3.10.3, npm workspaces      | `npm run verify`                                      |

All dependencies are pinned to exact versions at least 14 days old as of 30 Dec 2026, with `package-lock.json` committed. Root `overrides` patch Prisma 7's transitive `effect` and `mysql2` advisories without installing Prisma 8 (D-07); `allowScripts` approves only the four install scripts required by npm 12 (D-08).

## Quick start (NFR-011: 5 commands)

Requires Node.js 24+ and Docker with Compose v2.

```bash
cp .env.example .env
docker compose up -d
npm ci
npm run db:migrate
npm run dev
```

Open `http://localhost:5173` (Vite proxies `/api`, `/health` and `/ready` to `http://localhost:3000`).

Local services (all image tags pinned in `docker-compose.yml`):

- PostgreSQL 17.12 on `127.0.0.1:5432` with `researchflow` and `researchflow_test` databases
- `rustfs/rustfs:1.0.7` S3-compatible storage on `127.0.0.1:9000` (console on `:9001`), with a private `researchflow` bucket created by `amazon/aws-cli:2.44.10`

`minio/minio` was unavailable on Docker Hub (HTTP 404); RustFS is the documented substitute — see `docs/decisions.md` D-01. `npm run prelint`/`pretypecheck`/`predev` automatically run `prisma generate`, so the pinned Prisma 7 client is always available without committing generated files.

### Development seed data (T-207)

`npm run db:seed` is idempotent and **refuses to run when `NODE_ENV=production`**. It creates four local-only demo accounts and one demonstration project ("Neural Architecture Search Review"):

| Role in demo project           | Email                             | Local development password |
| ------------------------------ | --------------------------------- | -------------------------- |
| Owner                          | `owner@researchflow.local`        | `ResearchFlow1!`           |
| Collaborator                   | `collaborator@researchflow.local` | `ResearchFlow2!`           |
| Viewer                         | `viewer@researchflow.local`       | `ResearchFlow3!`           |
| Non-member (no project access) | `nonmember@researchflow.local`    | `ResearchFlow4!`           |

These are development placeholders, not real credentials; never reuse them in production.

### Operator password reset (FR-007)

No HTTP password-reset route exists. An operator can reset an account from the server environment:

```bash
npm run password:reset --workspace=@researchflow/api -- --email user@example.com --password 'TemporaryPassword1'
```

This stores a fresh Argon2id hash and revokes all sessions for that user. The hash is never printed.

## Verification

```bash
npm run verify        # lint, typecheck, unit + integration tests, build
npm run format:check  # Prettier check
npm run audit:prod    # high/critical production dependency advisories
npx playwright install chromium
npm run test:e2e      # Playwright auth & project journeys on the single-origin build
```

`npm run verify` requires a running PostgreSQL test database (`DATABASE_URL`); `.github/workflows/ci.yml` runs migrations, audit, `npm run verify`, `/health` + `/ready` smoke and Chromium E2E against pinned PostgreSQL 17.12 and RustFS 1.0.7 service containers.

## API (Sprint 1 + Sprint 2)

| Endpoint                                                                              | Behaviour                                                                                                                     |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`, `GET /ready`                                                           | Liveness (no DB query) and readiness (`SELECT 1`, 503 `NOT_READY` when unavailable)                                           |
| `POST /api/v1/auth/register`, `POST /api/v1/auth/login`                               | Argon2id hashes, `rf_session` cookie, identical 401 `INVALID_CREDENTIALS` on failed login, 10/15 min per-IP limit             |
| `POST /api/v1/auth/logout`, `GET/PATCH /api/v1/auth/me`, `POST /api/v1/auth/password` | Session deletion, profile with `version` conflict checks, current-password verification and revocation of other sessions      |
| `GET/POST /api/v1/projects`                                                           | Paginated membership list with `myRole`, search/status filters; creation with transactional Owner membership and activity log |
| `GET/PATCH/DELETE /api/v1/projects/:pid`                                              | Viewer+ overview, Owner-only edit/archive/unarchive/delete with `VERSION_CONFLICT` and exact-title confirmation               |
| `GET /api/v1/projects/:pid/activity`                                                  | Paginated reverse-chronological activity log (FR-075, powers FR-012)                                                          |

Every response carries `X-Request-Id` (`req_<24 hex>`). Errors use the PRD §9.1 envelope `{ "error": { "code", "message", "details"?, "requestId" } }`. State-changing requests require `X-RF-Client: web` and `Origin: ${APP_ORIGIN}` (SEC-003). Structured Pino logs redact passwords, cookies, tokens and signed URLs (NFR-009).

## Environment variables

Copy `.env.example` to `.env` for local development; `.env` is gitignored. Never commit real credentials.

| Variable                                   | Purpose                                                               |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `NODE_ENV`, `PORT`                         | Runtime mode and listener port                                        |
| `APP_ORIGIN`                               | Exact origin allowed for CSRF and CSP (must match the browser origin) |
| `DATABASE_URL`, `DIRECT_URL`               | Pooled application connection and migration connection                |
| `DATABASE_POOL_MAX`                        | Optional pg pool size (default 10)                                    |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`    | Private S3-compatible storage                                         |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Storage credentials (environment only)                                |
| `LOG_LEVEL`                                | Pino level                                                            |
| `TRUST_PROXY`                              | Optional trusted proxy hops (set `1` behind a single reverse proxy)   |
| `COMMIT_SHA`                               | Commit reported by `/health`                                          |

## Repository layout

```text
apps/api/          Express 5 API, core middleware, modules/, Prisma schema + 001_core migration + seed
apps/web/          React 19 + Vite SPA, AppShell, auth/project features, shared UI components
packages/shared/   Zod schemas, enums, limits and inferred types
e2e/               Playwright configuration and auth/project journey specs
docs/              PRD, plan, backlog, design, decisions, deployment prep, sprint reports
docker/            PostgreSQL init scripts
scripts/           CI S3 bucket initialisation helper
.github/workflows/ ci.yml
```
