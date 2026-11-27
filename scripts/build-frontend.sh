#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

cd "$ROOT/ui"
bunx vite build >/dev/null
bunx tsc --noEmit -p tsconfig.json
echo "built ui/dist"
