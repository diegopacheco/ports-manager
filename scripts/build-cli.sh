#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

cd "$ROOT/cli"
bunx tsc --noEmit -p tsconfig.json
bun build src/main.ts --compile --outfile dist/pmctl >/dev/null
echo "built cli/dist/pmctl"
