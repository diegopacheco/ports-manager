#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

API_PORT="$(port_of API)"
if [ -f "$RUN_DIR/api.pid" ]; then
  PID="$(cat "$RUN_DIR/api.pid")"
  if kill -0 "$PID" 2>/dev/null; then
    kill "$PID"
  fi
  rm -f "$RUN_DIR/api.pid"
fi
if is_listening "$API_PORT"; then
  kill "$(listening_pid "$API_PORT")" 2>/dev/null || true
fi
wait_for_port_free "$API_PORT"
echo "api stopped, port $API_PORT is free"
