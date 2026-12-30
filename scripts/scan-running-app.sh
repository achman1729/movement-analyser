#!/usr/bin/env bash
# Purpose: Looks for security holes in the running app (DAST), with the free scanner ZAP.
# How it works: One container serves the built app from dist. A second one runs ZAP, which opens the
# app the way a browser would and follows scripts/zap-plan.yaml. The reports end up in zap-reports.
# It needs Docker and a finished `pnpm build`.
set -euo pipefail
cd "$(dirname "$0")/.."

APP=movement-analyser-app
ZAP=movement-analyser-zap
NODE_IMAGE=node:22-slim
# Version 2.17.1, pinned to one exact copy, so a check never changes by itself.
ZAP_IMAGE=ghcr.io/zaproxy/zaproxy@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c

trap 'docker rm --force "$APP" "$ZAP" >/dev/null 2>&1 || true' EXIT
docker run --detach --name "$APP" --volume "$PWD:/app:ro" --workdir /app "$NODE_IMAGE" \
  node scripts/serve-built-app.mjs >/dev/null

# ZAP shares the app's network, so it finds the app at localhost.
docker run --name "$ZAP" --network "container:$APP" --env APP_URL=http://localhost:4173 \
  --volume "$PWD/scripts/zap-plan.yaml:/zap/plan.yaml:ro" \
  "$ZAP_IMAGE" zap.sh -cmd -silent -autorun /zap/plan.yaml || {
  echo 'ZAP could not finish. This is what the app said:'
  docker logs "$APP"
  exit 1
}

rm -rf zap-reports
mkdir zap-reports
chmod 777 zap-reports
docker cp --quiet "$ZAP:/tmp/zap-report.html" zap-reports/
docker cp --quiet "$ZAP:/tmp/zap-report.json" zap-reports/
docker exec "$APP" node scripts/check-zap.mjs
