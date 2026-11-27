#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

for dir in backend cli ui desktop; do
  echo "== $dir"
  (cd "$ROOT/$dir" && bunx tsc --noEmit -p tsconfig.json && bun test)
done
