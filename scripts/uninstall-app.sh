#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

KEEP_DATA="no"
if [ "${1:-}" = "--keep-data" ]; then
  KEEP_DATA="yes"
fi
osascript -e "tell application id \"io.portsmanager.app\" to quit" >/dev/null 2>&1 || true
TRIES=0
while pgrep -f "$APP_NAME.app/Contents/MacOS" >/dev/null 2>&1; do
  TRIES=$((TRIES + 1))
  if [ "$TRIES" -ge 10 ]; then
    pkill -f "$APP_NAME.app/Contents/MacOS" || true
  fi
  if [ "$TRIES" -ge 20 ]; then
    echo "could not stop $APP_NAME" >&2
    exit 1
  fi
  sleep 1
done
pkill -f "Resources/ports-manager-api" 2>/dev/null || true
for dir in "$APP_INSTALL_DIR" "$HOME/Applications"; do
  if [ -d "$dir/$APP_NAME.app" ]; then
    rm -rf "$dir/$APP_NAME.app"
    echo "removed $dir/$APP_NAME.app"
  fi
done
for bin in /usr/local/bin "$HOME/.local/bin"; do
  if [ -f "$bin/$CLI_NAME" ]; then
    rm -f "$bin/$CLI_NAME"
    echo "removed $bin/$CLI_NAME"
  fi
done
rm -f "$HOME/.ports-manager-cli-dir"
if [ "$KEEP_DATA" = "no" ]; then
  echo "the catalog database is kept at $HOME/.ports-manager, delete it by hand if you want a clean slate"
fi
