#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

"$ROOT/scripts/uninstall-app.sh" --keep-data
"$ROOT/scripts/build-app.sh"
"$ROOT/scripts/build-cli.sh"
cp -R "$APP_BUNDLE" "$APP_INSTALL_DIR/"
BIN_DIR="/usr/local/bin"
if [ ! -w "$BIN_DIR" ]; then
  BIN_DIR="$HOME/.local/bin"
  mkdir -p "$BIN_DIR"
fi
cp "$ROOT/cli/dist/pmctl" "$BIN_DIR/$CLI_NAME"
echo "$BIN_DIR" >"$HOME/.ports-manager-cli-dir"
open "$APP_INSTALL_DIR/$APP_NAME.app"
echo "installed $APP_INSTALL_DIR/$APP_NAME.app"
echo "installed $BIN_DIR/$CLI_NAME"
case ":$PATH:" in *":$BIN_DIR:"*) ;; *) echo "add $BIN_DIR to your PATH to use $CLI_NAME" ;; esac
