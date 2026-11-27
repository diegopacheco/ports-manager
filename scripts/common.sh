#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="$ROOT/.run"
LOG_DIR="$RUN_DIR/logs"
APP_NAME="Ports Manager"
APP_BUNDLE="$ROOT/.build/$APP_NAME.app"
APP_INSTALL_DIR="/Applications"
CLI_NAME="pmctl"

mkdir -p "$LOG_DIR"

port_of() {
  local name="$1"
  local value
  value="$(grep -E "^$name=" "$ROOT/scripts/ports.env" | head -1 | cut -d= -f2)"
  if [ -z "$value" ]; then
    echo "port $name is not declared in scripts/ports.env" >&2
    exit 1
  fi
  echo "$value"
}

service_url() {
  local scheme="$1"
  local port="$2"
  local path="${3:-}"
  echo "$scheme://localhost:$port$path"
}

is_listening() {
  lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
}

listening_pid() {
  lsof -nP -t -iTCP:"$1" -sTCP:LISTEN 2>/dev/null | head -1
}

wait_for_port() {
  local port="$1"
  local tries=0
  while ! is_listening "$port"; do
    tries=$((tries + 1))
    if [ "$tries" -ge 60 ]; then
      echo "port $port did not open within 60 seconds" >&2
      return 1
    fi
    sleep 1
  done
}

wait_for_port_free() {
  local port="$1"
  local tries=0
  while is_listening "$port"; do
    tries=$((tries + 1))
    if [ "$tries" -ge 30 ]; then
      echo "port $port is still in use after 30 seconds" >&2
      return 1
    fi
    sleep 1
  done
}

require() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "$1 is required but was not found on PATH" >&2
    exit 1
  fi
}
