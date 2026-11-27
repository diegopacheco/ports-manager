#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

API_PORT="$(port_of API)"
if is_listening "$API_PORT"; then
  echo "api already running on port $API_PORT (pid $(listening_pid "$API_PORT"))"
else
  if [ ! -f "$ROOT/ui/dist/index.html" ]; then
    "$ROOT/scripts/build-frontend.sh"
  fi
  (cd "$ROOT/backend" && PM_PORT="$API_PORT" PM_UI_DIR="$ROOT/ui/dist" nohup bun run src/main.ts >"$LOG_DIR/api.log" 2>&1 &
    echo $! >"$RUN_DIR/api.pid")
  wait_for_port "$API_PORT"
fi
echo "api  $(service_url http "$API_PORT" /v1/health)"
echo "ui   $(service_url http "$API_PORT" /)"
