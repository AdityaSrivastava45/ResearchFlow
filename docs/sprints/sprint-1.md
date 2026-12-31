# Sprint 1 Report — Design and Foundation

Date: 30 December 2026 · Branch: `main` · Scope: T-101 through T-107 · Gate: G1

## Done

| Task  | Delivered                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-101 | `docs/PRD.md` and `docs/IMPLEMENTATION_PLAN.md` placed under `docs/`; `docs/backlog.md` traces FR-001..076, NFR-001..012, SEC-001..013, API-001..081, SCR-001..020 and TS-01..08 to plan tasks; `docs/decisions.md` records U-01..U-05 with defaults and deviations D-01..D-09 (D-01 RustFS replacement; D-09 local `us-east-1` region).                                                                                                                                        |
| T-102 | `docs/design.md` covers all eight modules (M1–M8), system architecture, ERD (all 21 tables), module dependency graph, use-case diagram, key sequence diagrams, folder structure, design decisions and wireframe/interaction notes for SCR-001..020.                                                                                                                                                                                                                             |
| T-103 | npm workspaces (`apps/api`, `apps/web`, `packages/shared`, `e2e`), strict TypeScript 5.9.3, ESLint 10.17.0 + Prettier 3.10.3, pinned dependency versions ≥14 days old, `package-lock.json`, `.env.example`, README. Prisma pinned to 7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-pg`); Prisma 8 not installed.                                                                                                                                                         |
| T-104 | `docker-compose.yml` with pinned `postgres:17.12`, `rustfs/rustfs:1.0.7` (replacement for unavailable `minio/minio`, D-01) and `amazon/aws-cli:2.44.10` bucket init; `Dockerfile` (Node 24.17.0-alpine); `.github/workflows/ci.yml` running migrations, audit, `npm run verify` and `/health` + `/ready` smoke; `npm run audit:prod` reports 0 vulnerabilities via overrides (D-07).                                                                                            |
| T-105 | Express 5 API skeleton: `loadConfig` (fail-fast Zod validation), Pino structured logs with request ID and redaction, Helmet self-only CSP, CSRF double-check, rate limiters, JSON 1 MB limit, standard error envelope, layered `health` module (routes → service → db), `/health` and `/ready`, static SPA serving, graceful shutdown.                                                                                                                                          |
| T-106 | React 19 + Vite application: React Router 7, TanStack Query 5, Tailwind CSS 4, shared API client (CSRF header, error mapping, 401 redirect, cold-start notice and read retries), `AppShell` with responsive sidebar/drawer, design tokens, `Button`, `Card`, `Badge`, `RoleBadge`, `StatusBadge`, `PageHeader`, `DataTable`, `Pagination`, `EmptyState`, `FormField`, `ConfirmDialog`, `Toast`, `Skeleton`, `StateView`, foundation status screen and SCR-020 not-found screen. |
| T-107 | `packages/shared`: enums, central `LIMITS`, Zod schemas and inferred types from PRD §9.2; consumed by both API and web with no duplicated validation definitions.                                                                                                                                                                                                                                                                                                               |

## Deferred

All business modules M1–M8 and their screens, migrations, tests and E2E journeys are intentionally deferred to Sprints 2–5 per `docs/IMPLEMENTATION_PLAN.md`. SHOULD items FR-026 and FR-047 remain deferred per schedule.

## Verification results (executed locally)

| Check                    | Command                                           | Result                                                                                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clean install            | `npm ci`                                          | Passed (592 packages, lockfile from commit)                                                                                                                                                                                                      |
| Lint                     | `npm run lint`                                    | Passed, 0 errors/warnings                                                                                                                                                                                                                        |
| Formatting               | `npm run format:check`                            | Passed                                                                                                                                                                                                                                           |
| Typecheck                | `npm run typecheck`                               | Passed (all 3 workspaces, strict)                                                                                                                                                                                                                |
| Unit + integration tests | `npm run test`                                    | 7 files, 33 tests passed                                                                                                                                                                                                                         |
| Build                    | `npm run build`                                   | Passed; initial JS 113.94 kB gzipped (< 300 kB NFR-002 target)                                                                                                                                                                                   |
| Gate command             | `npm run verify`                                  | Passed                                                                                                                                                                                                                                           |
| Production audit         | `npm audit --omit=dev --audit-level=high`         | 0 vulnerabilities (via clean userconfig; local harness `~/.npmrc` has `allow-scripts=opencode-ai` which makes `npm run audit` error with EALLOWSCRIPTS on npm 12)                                                                                |
| Documented scripts       | `npm run db:migrate`, `npm run db:seed`           | Passed (no-op with explicit message until T-201)                                                                                                                                                                                                 |
| Live API                 | `node apps/api/dist/server.js`                    | `GET /health` → 200 `{"status":"ok","commit":"unknown"}` with `X-Request-Id`; `GET /ready` → 503 `NOT_READY` with error envelope (no database running locally); `GET /` → 200 built SPA                                                          |
| Frontend ↔ backend       | Vite dev server on `:5173` proxying to `:3000`    | `/health` → 200 with `X-Request-Id`; `/ready` → 503 `NOT_READY` envelope; `/` → 200 React app                                                                                                                                                    |
| Compose / CI YAML        | Python PyYAML parse                               | Both files syntactically valid; images pinned                                                                                                                                                                                                    |
| Prisma version           | `npm ls prisma @prisma/client @prisma/adapter-pg` | 7.10.1 / 7.10.1 / 7.10.1                                                                                                                                                                                                                         |
| GitHub Actions CI        | `.github/workflows/ci.yml`                        | **Passed** on `7706f6d`: run `52989226890` (https://github.com/AdityaSrivastava45/ResearchFlow/actions/runs/52989226890) — Postgres 17.12 + RustFS 1.0.7, bucket init, audit, migrations, `npm run verify`, `/health` 200 and `/ready` 200 smoke |

## Gate G1 status — PASS in CI; local Compose command unverified on this host

Passed: clean `npm ci`, `npm run verify` from a clean `dist`-less checkout, GitHub Actions CI green (`52989226890`, https://github.com/AdityaSrivastava45/ResearchFlow/actions/runs/52989226890, all steps including `/health` 200 and `/ready` 200), `/health` 200 locally, `/ready` correctly returns 503 when the database is unreachable locally and 200 with PostgreSQL 17.12 in CI, frontend ↔ backend communication via Vite proxy, design coverage of all eight modules, no committed secrets or generated environments.

**Not executable on this Windows host (blocked by missing tooling, not by code):**

- `docker compose up -d`: Docker is not installed (`docker` not found; `C:\Program Files\Docker\Docker\Docker Desktop.exe` absent). The Compose file is pinned and YAML-validated, and CI runs the same pinned PostgreSQL 17.12 and RustFS 1.0.7 images, but the Compose command itself was not executed here.
- `npm run test:e2e`: Playwright browser binaries are not installed; E2E journeys begin in Sprint 2.

To finish local verification, install Docker Desktop, run `docker compose up -d` and `npm run test:e2e` (after `npx playwright install chromium`).

## Open decisions

U-01 through U-05 remain open with the defaults listed in `docs/decisions.md`; D-01..D-09 record decisions taken during Sprint 1 and CI hardening.

## Demo steps (on a Docker-enabled machine)

1. `cp .env.example .env`
2. `docker compose up -d`
3. `npm ci`
4. `npm run db:migrate`
5. `npm run dev`
6. Open `http://localhost:5173` — the foundation page displays live `/health` (Operational) and `/ready` (Ready) results and request IDs.
7. `npm run verify` and `npm run test:e2e` (after `npx playwright install chromium`).
