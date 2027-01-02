# ResearchFlow — Deployment Preparation (T-208)

**Status: PREPARATION ONLY — BLOCKED pending explicit owner authorization.** No Render, Neon or Cloudflare R2 accounts were created, no cloud resources were provisioned, no paid plans or add-ons were selected, and no credentials were generated or collected. The free-tier configuration described here is **not production-grade** (no SLA, idle suspension and strict resource caps).

## 1. Container startup and migration sequence

`Dockerfile` uses pinned `node:24.17.0-alpine3.23` build and runtime stages. Build runs `npm ci` → `npm run build` (generates the pinned Prisma 7.10.1 client and builds `packages/shared`, `apps/api` and `apps/web`). Runtime runs `npm ci --omit=dev`, copies only built outputs, the generated Prisma client, `prisma.config.ts`, `prisma/schema.prisma`, `prisma/migrations/`, and `apps/api/docker-entrypoint.sh`. **The demo seed (`prisma/seed.ts`) is not included in the production image.**

`apps/api/docker-entrypoint.sh` (`CMD ["/bin/sh", "/app/apps/api/docker-entrypoint.sh"]`):

1. `set -eu` — any failure exits visibly with a non-zero status.
2. `(cd /app/apps/api && /app/node_modules/.bin/prisma migrate deploy)` — applies migrations using `DIRECT_URL` (from `prisma.config.ts`).
3. `exec node /app/apps/api/dist/server.js` — starts the API only after migrations succeed; `exec` replaces the shell so `SIGTERM`/`SIGINT` reach Node directly and `apps/api/src/server.ts` performs graceful shutdown (closes HTTP server, Prisma client and `pg.Pool`).

If `DIRECT_URL` is missing or the database is unreachable, `prisma migrate deploy` logs the error and the container exits non-zero before starting the API.

## 2. Exact deployment commands

Local verification (requires Docker Compose v2 and Node 24):

```bash
cp .env.example .env
docker compose up -d
npm ci
npm run db:migrate
npm run db:seed       # development only; refuses NODE_ENV=production
npm run verify
npm run test:e2e
```

Production image build and local container test (disposable resources only):

```bash
docker build -t researchflow:prod .
docker run --rm -p 3000:3000 \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e APP_ORIGIN=https://your-render-host.onrender.com \
  -e TRUST_PROXY=1 \
  -e DATABASE_URL='postgresql://<user>:<pass>@<neon-pooler-host>/<db>?sslmode=require' \
  -e DIRECT_URL='postgresql://<user>:<pass>@<neon-direct-host>/<db>?sslmode=require' \
  -e S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com \
  -e S3_REGION=auto \
  -e S3_BUCKET=<private-r2-bucket> \
  -e S3_ACCESS_KEY_ID=<scoped-r2-access-key> \
  -e S3_SECRET_ACCESS_KEY=<scoped-r2-secret> \
  -e LOG_LEVEL=info \
  researchflow:prod
```

Render deploys from the repository `Dockerfile`; it assigns `PORT` and supplies environment variables through its dashboard (never bake credentials into the image or commit a `.env` file).

### Required environment variables

| Variable                                   | Production value / purpose                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`                                 | `production` (enables `Secure` cookie and HTTPS `APP_ORIGIN` validation; `loadConfig` fails fast on missing config)            |
| `PORT`                                     | Render-assigned port; Express listens on `config.port`                                                                         |
| `APP_ORIGIN`                               | Exact public HTTPS origin, e.g. `https://researchflow.onrender.com`; used for CSRF `Origin` check, CSP and redirect validation |
| `TRUST_PROXY`                              | `1` on Render (single trusted reverse proxy) so `express-rate-limit` sees the real client IP                                   |
| `DATABASE_URL`                             | Neon **pooled** connection string with `?sslmode=require`, used by the running API (`pg.Pool` + `PrismaPg`)                    |
| `DIRECT_URL`                               | Neon **direct** connection string with `?sslmode=require`, used by `prisma migrate deploy` at container start                  |
| `S3_ENDPOINT`                              | Cloudflare R2 S3 API endpoint `https://<account-id>.r2.cloudflarestorage.com`                                                  |
| `S3_REGION`                                | `auto` for Cloudflare R2 (local RustFS uses `us-east-1`, decision D-09)                                                        |
| `S3_BUCKET`                                | Private R2 bucket name                                                                                                         |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Scoped R2 token limited to Object Read & Write on this single bucket                                                           |
| `LOG_LEVEL`                                | `info` (or `warn`); Pino redacts passwords, cookies, tokens and signed URLs                                                    |
| `COMMIT_SHA`                               | Optional; reported by `GET /health`                                                                                            |
| `DATABASE_POOL_MAX`                        | Optional `pg.Pool` size (default 10); can be reduced (e.g. `3`) if free-tier connection limits are hit                         |

`.env` is gitignored. Never put real credentials in source code, logs or commits.

## 3. Provider compatibility findings

| Provider                      | Compatibility and configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Render Docker web service** | Builds from `Dockerfile`, listens on the assigned `$PORT`, health check path `/health` (no DB query), HTTPS termination at the proxy. Set `TRUST_PROXY=1` and exact HTTPS `APP_ORIGIN` so cookies are `Secure` and CSRF `Origin` matches. **Free tier: 512 MB RAM, 0.1 CPU, sleeps after ~15 min idle, ephemeral disk** — safe because the app keeps no local state (all uploads go to R2), but cold starts apply (NFR-003 "Waking server…" after 3 s + read retries). Build-stage `npm ci` with dev dependencies is the main memory risk; watch Render build memory on the free plan. |
| **Neon PostgreSQL 17**        | Use the **pooled** host for `DATABASE_URL` and **direct** host for `DIRECT_URL` (DDL migrations should not run through PgBouncer). Both require SSL (`?sslmode=require`). `@prisma/adapter-pg` does not cache prepared statements by default, avoiding PgBouncer transaction-pooling issues. Neon free auto-suspends when idle and caps storage (~0.5–1 GB) and compute (~100 hours/month); `/health` deliberately avoids the DB so Render liveness does not fail while Neon wakes.                                                                                                    |
| **Cloudflare R2**             | S3-compatible API with region `auto`; our `@aws-sdk/client-s3` uses `forcePathStyle: true`, supported by R2. Keep the bucket **private**; the API streams uploads to random keys (`projects/{pid}/{uuid}`) and issues 60-second signed attachment downloads (`SEC-009..011`). Per-project quota is 500 MB (PRD A-05). No CORS configuration is needed because downloads use signed URLs directly from the browser.                                                                                                                                                                     |

**512 MB memory assessment:** runtime installs production dependencies only and ships no seed script or generated source maps; Node 24 + Prisma 7 + Argon2id + Express are expected to fit comfortably within 512 MB. If memory pressure appears, lower `DATABASE_POOL_MAX` (configuration only) — **no functionality is removed to fit the free tier**.

## 4. CI Docker image verification

`.github/workflows/ci.yml` has a `docker-smoke` job (`needs: verify`) running `scripts/docker-smoke.sh` with disposable test-only credentials:

- Builds the production image (`docker build -t researchflow:ci .`).
- Starts a disposable `postgres:17.12` container on an isolated Docker network and launches the production image.
- Verifies `001_core` applied in `_prisma_migrations`, `/health` 200, `/ready` 200, SPA served at `/`, Argon2id registration + Prisma project creation + logout in the runtime image, production `Set-Cookie` attributes (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure`), and visible non-zero exits when `DIRECT_URL` is missing or migrations fail.
- Cleans up containers and network on exit.

## 5. Free-tier limitations, billing risks and safeguards

- **Not production-grade:** Render free sleeps after idle and has no SLA; Neon free suspends when idle and has monthly compute/storage caps; Cloudflare R2 free has storage and operation allowances.
- **Payment-method / overage risks (require owner decision before provisioning):**
  - Cloudflare R2 commonly requires a payment method to activate the bucket even within its free allocation; storage above the free allowance, Class A/B operations or egress can incur charges once billing is attached.
  - Neon compute/storage beyond free limits can incur charges if a payment method is attached; Render paid plans and add-ons (e.g. persistent disks, autoscaling) are chargeable.
  - **Safeguards:** do not attach a payment method, select a paid plan, enable paid add-ons or raise quotas without explicit owner authorization; configure spending limits where the provider offers them; keep the 500 MB per-project quota and 50 MB per-file limit enforced in code.
- **Security:** `.env` and all credentials stay out of Git; CI uses disposable test-only values; bucket stays private; no public bucket access or anonymous project sharing.

## 6. Rollback and recovery

- Migrations are additive and backward compatible for one release; no down migration is required. Roll back by redeploying the previous successful Render image/build (migrations already applied stay compatible).
- Before any destructive migration or production data change, take a `pg_dump` backup and rehearse restoring into an empty database (NFR-010, Task T-604).
- `GET /health` remains available even if Neon is suspended; `/ready` returns 503 `NOT_READY` until the database wakes.
- Orphaned-object cleanup script is scheduled for Sprint 3 (T-307/R-06) and has not been implemented.

## 7. Steps still requiring owner action

1. Create/confirm the Neon project and provide pooled `DATABASE_URL` and direct `DIRECT_URL` through Render's environment settings (never in chat or Git).
2. Create/confirm a **private** Cloudflare R2 bucket and a scoped token; decide whether to attach a payment method (billing risk above) and set spending limits if required.
3. Create/confirm the Render Docker web service pointing at this repository's `Dockerfile`; set all §2 variables, health check path `/health`, and deploy-after-CI; set `TRUST_PROXY=1`.
4. Authorize production smoke (`register → create project → logout`) plus HTTPS, security header, private bucket and expired signed URL checks.
5. Rehearse backup/restore (NFR-010) and check current provider free-tier limits before the demo.

Until steps 1–4 are authorized and executed, **T-208 remains blocked and Gate G2 remains PARTIAL**; no production smoke test has been performed.
