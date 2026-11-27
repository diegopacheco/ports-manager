#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

URL="$(service_url http "$(port_of API)" /)"
if ! is_listening "$(port_of API)"; then
  echo "api is not running, start it with scripts/start-all.sh" >&2
  exit 1
fi
open "$URL"
echo "$URL"
