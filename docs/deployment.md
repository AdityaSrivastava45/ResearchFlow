# ResearchFlow — Deployment Preparation (T-208)

**Status: BLOCKED pending explicit owner authorization.** No Render, Neon or Cloudflare R2 accounts were created, no cloud resources were provisioned, no paid services were used, and no credentials were generated or collected. This document is preparation only (per plan T-208), not evidence of deployment.

## Prepared configuration

- `Dockerfile`: Node `24.17.0-alpine3.23` build/runtime stages; `npm ci` → `npm run build` (generates the pinned Prisma 7 client and builds shared, API and web); runtime `npm ci --omit=dev`, copies built outputs and generated Prisma client, runs `node apps/api/dist/server.js` on port 3000.
- `apps/api/prisma.config.ts`: `DIRECT_URL` for migrations; `prisma migrate deploy` on container start.
- `.github/workflows/ci.yml`: Node 24 actions (`checkout@v7`, `setup-node@v7`), pinned PostgreSQL 17.12 and RustFS 1.0.7 service containers, audit, migrations, `npm run verify`, `/health` + `/ready` smoke, Chromium E2E.
- PRD §13 environment contract: `NODE_ENV`, `PORT`, `APP_ORIGIN`, `DATABASE_URL`, `DIRECT_URL`, `S3_ENDPOINT`, `S3_REGION` (`auto` for Cloudflare R2), `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `LOG_LEVEL`, `TRUST_PROXY`, `COMMIT_SHA`. SEC-008 requires startup failure when any variable is missing; production requires HTTPS `APP_ORIGIN`.

## Checklist awaiting authorization

1. Owner creates/confirms Neon project; supplies pooled `DATABASE_URL` and direct `DIRECT_URL`.
2. Owner creates/confirms private Cloudflare R2 bucket and scoped token; supplies `S3_*` values (CORS only if browser access is needed).
3. Owner creates/confirms Render web service from `Dockerfile`; sets environment variables, health check path `/health`, and deploy-after-CI.
4. Container start applies migrations with `npm run db:migrate` (from `DIRECT_URL`), then starts server.
5. Verify HTTPS, `Secure` cookie, Helmet/CSP headers, `/health` 200, `/ready` 200, private bucket, expired signed URLs, and production smoke `register → create project → logout`.
6. Rehearse database dump/restore (NFR-010) and warm the free-tier service before demo (NFR-003).

No step above has been executed. Gate G2 therefore remains PARTIAL until the production smoke test is authorized and performed.
