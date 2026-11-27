#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

API_PORT="$(port_of API)"
if is_listening "$API_PORT"; then
  echo "api  $API_PORT  UP    pid $(listening_pid "$API_PORT")  $(service_url http "$API_PORT" /v1/health)"
else
  echo "api  $API_PORT  DOWN"
fi
if pgrep -f "$APP_NAME.app/Contents/MacOS" >/dev/null 2>&1; then
  echo "app  tray  UP    pid $(pgrep -f "$APP_NAME.app/Contents/MacOS" | head -1)"
else
  echo "app  tray  DOWN"
fi
