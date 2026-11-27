#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

require bun
require lsof
for dir in backend cli ui desktop sdks/ts; do
  echo "installing $dir"
  (cd "$ROOT/$dir" && bun install --frozen-lockfile >/dev/null)
done
if [ ! -d "$ROOT/desktop/node_modules/electron/dist/Electron.app" ]; then
  echo "downloading electron"
  (cd "$ROOT/desktop" && node node_modules/electron/install.js)
fi
mkdir -p "$HOME/.ports-manager"
echo "setup done"
