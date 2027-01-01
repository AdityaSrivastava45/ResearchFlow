#!/bin/sh
# Disposable production-image smoke test for CI. Uses test-only credentials.
set -eu

IMAGE=researchflow:ci
NETWORK=rf-smoke
DB=rf-db
APP=rf-app
DB_URL="postgresql://researchflow:researchflow_local@${DB}:5432/researchflow?sslmode=disable"
COOKIE_JAR="$(mktemp)"
HEADERS="$(mktemp)"

cleanup() {
  docker rm -f "$APP" >/dev/null 2>&1 || true
  docker rm -f "$DB" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
  rm -f "$COOKIE_JAR" "$HEADERS"
}
trap cleanup EXIT

echo "== Building production image =="
docker network create "$NETWORK"
docker build -t "$IMAGE" .

echo "== Starting disposable PostgreSQL 17.12 =="
docker run -d --name "$DB" --network "$NETWORK" \
  -e POSTGRES_USER=researchflow \
  -e POSTGRES_PASSWORD=researchflow_local \
  -e POSTGRES_DB=researchflow \
  postgres:17.12

i=0
until docker exec "$DB" pg_isready -U researchflow -d researchflow >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -gt 60 ]; then
    echo "PostgreSQL failed to become ready"
    exit 1
  fi
  sleep 1
done

echo "== Starting production container =="
docker run -d --name "$APP" --network "$NETWORK" -p 3000:3000 \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e APP_ORIGIN=https://smoke.researchflow.local \
  -e TRUST_PROXY=1 \
  -e DATABASE_URL="$DB_URL" \
  -e DIRECT_URL="$DB_URL" \
  -e S3_ENDPOINT=http://127.0.0.1:9000 \
  -e S3_REGION=auto \
  -e S3_BUCKET=researchflow \
  -e S3_ACCESS_KEY_ID=localdevaccess \
  -e S3_SECRET_ACCESS_KEY=localdevsecret \
  -e LOG_LEVEL=warn \
  "$IMAGE"

i=0
until curl -fsS http://127.0.0.1:3000/health >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -gt 60 ]; then
    echo "Container failed to become healthy"
    docker logs "$APP"
    exit 1
  fi
  sleep 1
done

echo "== Checking /health =="
health="$(curl -fsS http://127.0.0.1:3000/health)"
echo "$health"
echo "$health" | grep -q '"status":"ok"'

echo "== Checking /ready =="
ready="$(curl -fsS http://127.0.0.1:3000/ready)"
echo "$ready"
echo "$ready" | grep -q '"status":"ready"'

echo "== Checking SPA =="
curl -fsS http://127.0.0.1:3000/ | grep -q '<title>ResearchFlow</title>'

echo "== Checking applied migration in PostgreSQL =="
docker exec "$DB" psql -U researchflow -d researchflow -tAc \
  "SELECT count(*) FROM _prisma_migrations WHERE migration_name = '001_core' AND finished_at IS NOT NULL" \
  | grep -q '1'

echo "== Checking native Argon2id, Prisma runtime and Secure cookie in production image =="
register="$(curl -fsS -D "$HEADERS" -X POST http://127.0.0.1:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -H 'X-RF-Client: web' \
  -H 'Origin: https://smoke.researchflow.local' \
  -c "$COOKIE_JAR" \
  -d '{"name":"Smoke User","email":"smoke@example.com","password":"SmokePassword123!"}')"
echo "$register" | grep -q '"email":"smoke@example.com"'
grep -qi 'Set-Cookie: rf_session=' "$HEADERS"
grep -qi 'HttpOnly' "$HEADERS"
grep -qi 'SameSite=Lax' "$HEADERS"
grep -qi 'Path=/' "$HEADERS"
grep -qi 'Secure' "$HEADERS"

project="$(curl -fsS -X POST http://127.0.0.1:3000/api/v1/projects \
  -H 'Content-Type: application/json' \
  -H 'X-RF-Client: web' \
  -H 'Origin: https://smoke.researchflow.local' \
  -b "$COOKIE_JAR" \
  -d '{"title":"Disposable Smoke Project"}')"
echo "$project" | grep -q '"myRole":"OWNER"'

logout_code="$(curl -sS -o /dev/null -w '%{http_code}' -X POST \
  http://127.0.0.1:3000/api/v1/auth/logout \
  -H 'X-RF-Client: web' \
  -H 'Origin: https://smoke.researchflow.local' \
  -b "$COOKIE_JAR")"
[ "$logout_code" = '204' ]

echo "== Checking visible non-zero exit when DIRECT_URL is missing =="
set +e
missing_output="$(docker run --rm --network "$NETWORK" \
  -e NODE_ENV=production \
  -e PORT=3001 \
  -e APP_ORIGIN=https://smoke.researchflow.local \
  -e DATABASE_URL="$DB_URL" \
  -e S3_ENDPOINT=http://127.0.0.1:9000 \
  -e S3_REGION=auto \
  -e S3_BUCKET=researchflow \
  -e S3_ACCESS_KEY_ID=localdevaccess \
  -e S3_SECRET_ACCESS_KEY=localdevsecret \
  "$IMAGE" 2>&1)"
missing_status=$?
set -e
echo "$missing_output"
[ "$missing_status" -ne 0 ] || { echo 'Expected non-zero exit when DIRECT_URL is missing'; exit 1; }
echo "$missing_output" | grep -qi 'migration\|DIRECT_URL\|Prisma'

echo "== Checking visible non-zero exit when migrations fail =="
set +e
broken_output="$(docker run --rm --network "$NETWORK" \
  -e NODE_ENV=production \
  -e PORT=3002 \
  -e APP_ORIGIN=https://smoke.researchflow.local \
  -e DATABASE_URL="$DB_URL" \
  -e DIRECT_URL='postgresql://researchflow:researchflow_local@127.0.0.1:59999/researchflow?sslmode=disable&connect_timeout=2' \
  -e S3_ENDPOINT=http://127.0.0.1:9000 \
  -e S3_REGION=auto \
  -e S3_BUCKET=researchflow \
  -e S3_ACCESS_KEY_ID=localdevaccess \
  -e S3_SECRET_ACCESS_KEY=localdevsecret \
  "$IMAGE" 2>&1)"
broken_status=$?
set -e
echo "$broken_output"
[ "$broken_status" -ne 0 ] || { echo 'Expected non-zero exit when migrations fail'; exit 1; }

echo "== Production Docker image smoke passed =="
