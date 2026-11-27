#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

if [ ! -x "$ROOT/cli/dist/pmctl" ]; then
  "$ROOT/scripts/build-cli.sh" >&2
fi
PM_URL="${PM_URL:-$(service_url http "$(port_of API)")}" exec "$ROOT/cli/dist/pmctl" "$@"
