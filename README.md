# ResearchFlow

Research & Experiment Management Platform — a modular monolith for managing literature, immutable dataset versions, documented experiments, tasks, milestones, analytics and project collaboration under per-project role-based access.

Sprint 1 (foundation) is implemented: architecture and requirements documentation, shared Zod contracts, local infrastructure, CI, Express 5 API skeleton with `/health` and `/ready`, and the React 19 application shell. Business modules M1–M8 are scheduled for Sprints 2–5 per `docs/IMPLEMENTATION_PLAN.md`.

## Requirements and design

- `docs/PRD.md` — authoritative product and technical requirements
- `docs/IMPLEMENTATION_PLAN.md` — six-sprint roadmap and verification gates
- `docs/backlog.md` — ID-traceable development backlog (FR, NFR, SEC, API, SCR, TS)
- `docs/design.md` — architecture, ERD, module dependencies, use-case and sequence diagrams, screen notes
- `docs/decisions.md` — unresolved decisions U-01..U-05 and recorded deviations
- `docs/sprints/sprint-1.md` — Sprint 1 report and Gate G1 evidence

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

`minio/minio` was unavailable on Docker Hub (HTTP 404); RustFS is the documented substitute — see `docs/decisions.md` D-01.

## Verification

```bash
npm run verify        # lint, typecheck, unit + integration tests, build
npm run format:check  # Prettier check
npm run audit:prod    # high/critical production dependency advisories
npm run test:e2e      # Playwright smoke (requires browsers: npx playwright install chromium)
```

`npm run verify` is the exact command run by `.github/workflows/ci.yml`, with PostgreSQL 17.12 and RustFS 1.0.7 service containers, migration application, production audit, and `/health` + `/ready` smoke checks.

## API foundation

| Endpoint      | Behaviour                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET /health` | HTTP 200 `{ "status": "ok", "commit": "..." }`; never queries the database (API-080)                                    |
| `GET /ready`  | HTTP 200 `{ "status": "ready" }` after `SELECT 1`; HTTP 503 `NOT_READY` envelope when database is unreachable (API-081) |

Every response carries `X-Request-Id` (`req_<24 hex>`). Errors use the PRD §9.1 envelope `{ "error": { "code", "message", "details"?, "requestId" } }`. State-changing requests require `X-RF-Client: web` and `Origin: ${APP_ORIGIN}` (SEC-003). Structured Pino logs redact passwords, cookies, tokens and signed URLs (NFR-009).

## Environment variables

Copy `.env.example` to `.env` for local development; `.env` is gitignored. Never commit real credentials.

| Variable                                   | Purpose                                                |
| ------------------------------------------ | ------------------------------------------------------ |
| `NODE_ENV`, `PORT`                         | Runtime mode and listener port                         |
| `APP_ORIGIN`                               | Exact origin allowed for CSRF and CSP                  |
| `DATABASE_URL`, `DIRECT_URL`               | Pooled application connection and migration connection |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`    | Private S3-compatible storage                          |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Storage credentials (environment only)                 |
| `LOG_LEVEL`                                | Pino level                                             |
| `TRUST_PROXY`                              | Optional trusted proxy hops for Render                 |
| `COMMIT_SHA`                               | Commit reported by `/health`                           |

## Repository layout

```text
apps/api/          Express 5 API, core middleware, health module, Prisma (S2+)
apps/web/          React 19 + Vite SPA, AppShell, shared UI components
packages/shared/   Zod schemas, enums, limits and inferred types
e2e/               Playwright configuration and smoke/journey specs
docs/              PRD, plan, backlog, design, decisions, sprint reports
docker/            PostgreSQL init scripts
.github/workflows/ ci.yml
```
