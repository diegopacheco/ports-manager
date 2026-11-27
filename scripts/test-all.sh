#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

"$ROOT/scripts/unit-test.sh"
"$ROOT/scripts/sdk-test.sh"
"$ROOT/scripts/integration-test.sh"
echo "all tests passed"
