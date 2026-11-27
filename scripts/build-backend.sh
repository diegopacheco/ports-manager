#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

cd "$ROOT/backend"
bunx tsc --noEmit -p tsconfig.json
bun build src/main.ts --compile --outfile dist/ports-manager-api >/dev/null
echo "built backend/dist/ports-manager-api"
