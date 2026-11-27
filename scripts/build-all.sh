#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

"$ROOT/scripts/build-backend.sh"
"$ROOT/scripts/build-frontend.sh"
"$ROOT/scripts/build-cli.sh"
"$ROOT/scripts/build-app.sh"
echo "build-all done"
