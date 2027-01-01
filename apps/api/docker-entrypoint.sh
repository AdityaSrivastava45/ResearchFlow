#!/bin/sh
# Production container startup: migrate with DIRECT_URL, then start the API.
# set -e ensures any migration failure exits visibly with a non-zero status.
set -eu

echo "ResearchFlow: applying database migrations using DIRECT_URL"
(cd /app/apps/api && /app/node_modules/.bin/prisma migrate deploy)

echo "ResearchFlow: migrations complete, starting API on port ${PORT:-3000}"
# exec replaces the shell so SIGTERM/SIGINT reach the Node process for graceful shutdown.
exec node /app/apps/api/dist/server.js
