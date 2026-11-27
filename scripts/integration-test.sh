#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

PORT=47999
DB="$RUN_DIR/integration.db"
rm -f "$DB" "$DB-wal" "$DB-shm"
if is_listening "$PORT"; then
  echo "port $PORT is busy, cannot run integration tests" >&2
  exit 1
fi
(cd "$ROOT/backend" && PM_PORT="$PORT" PM_DB="$DB" PM_RANGE_FROM=41000 PM_RANGE_TO=41999 bun run src/main.ts >"$LOG_DIR/integration.log" 2>&1 &
  echo $! >"$RUN_DIR/integration.pid")
trap 'kill "$(cat "$RUN_DIR/integration.pid")" 2>/dev/null || true; rm -f "$RUN_DIR/integration.pid"' EXIT
wait_for_port "$PORT"
export PM_URL="http://127.0.0.1:$PORT"
S="$ROOT/sdks"
CLI="$ROOT/scripts/cli.sh"

expect_reserved() {
  local name="$1"
  local out="$2"
  local port
  port="$(echo "$out" | sed -n 's/^reserved \([0-9]*\)$/\1/p' | tail -1)"
  if [ -z "$port" ] || [ "$port" -lt 41000 ] || [ "$port" -gt 41999 ]; then
    echo "$name: expected a reserved port in 41000-41999, got: $out" >&2
    exit 1
  fi
  if ! "$CLI" registry | grep -q "^$port .*sdk-"; then
    echo "$name: port $port is not in the registry" >&2
    exit 1
  fi
  echo "$name ok, reserved $port"
}

"$CLI" health >/dev/null
SEEN=""
run_check() {
  local name="$1"
  shift
  local out
  out="$("$@" 2>&1)"
  expect_reserved "$name" "$out"
  local port
  port="$(echo "$out" | sed -n 's/^reserved \([0-9]*\)$/\1/p' | tail -1)"
  case " $SEEN " in *" $port "*) echo "$name got port $port that was already handed out" >&2; exit 1 ;; esac
  SEEN="$SEEN $port"
}

run_check java   bash -c "cd '$S/java' && rm -rf out/main && javac --release 25 -d out/main \$(find src -name '*.java') && java -cp out/main io.portsmanager.Check"
run_check scala  bash -c "cd '$S/scala' && scala-cli run --server=false --scala 3.9.0 src --main-class io.portsmanager.Check"
run_check kotlin bash -c "cd '$S/kotlin' && mkdir -p out && kotlinc src -include-runtime -d out/portsmanager.jar 2>/dev/null && java -cp out/portsmanager.jar io.portsmanager.CheckKt"
run_check python bash -c "cd '$S/python' && python3 -m ports_manager.check"
run_check rust   bash -c "cd '$S/rust' && cargo run --quiet --bin check"
run_check go     bash -c "cd '$S/go' && go run ./cmd/check"
run_check swift  bash -c "cd '$S/swift' && PATH=/usr/bin:/bin:/usr/sbin:/sbin xcrun swift run check 2>/dev/null"
run_check cpp    bash -c "cd '$S/cpp' && make >/dev/null && ./build/check"
run_check zig    bash -c "cd '$S/zig' && DEVELOPER_DIR=/nonexistent zig build && ./zig-out/bin/check"
run_check js     bash -c "cd '$S/js' && node bin/check.js"
run_check ts     bash -c "cd '$S/ts' && bun check.ts"

P1="$("$CLI" next itest-a)"
P2="$("$CLI" next itest-b)"
if [ "$P1" = "$P2" ]; then
  echo "cli next returned the same port twice: $P1" >&2
  exit 1
fi
"$CLI" release "$P1" >/dev/null
"$CLI" ports --source host | grep -q "^$PORT " || { echo "the backend does not see its own port $PORT" >&2; exit 1; }
"$CLI" containers >/dev/null
"$CLI" clusters >/dev/null
echo "integration tests passed"
