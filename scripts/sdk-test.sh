#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

S="$ROOT/sdks"
echo "== java";   (cd "$S/java" && rm -rf out && javac --release 25 -d out/test $(find src test -name '*.java') && java -cp out/test io.portsmanager.TsvTest)
echo "== scala";  (cd "$S/scala" && scala-cli run --server=false --scala 3.9.0 src unit --main-class io.portsmanager.TsvTest)
echo "== kotlin"; (cd "$S/kotlin" && mkdir -p out && kotlinc src test -include-runtime -d out/test.jar 2>/dev/null && java -cp out/test.jar io.portsmanager.TsvTestKt)
echo "== python"; (cd "$S/python" && python3 -m unittest discover -s tests)
echo "== rust";   (cd "$S/rust" && cargo test --quiet)
echo "== go";     (cd "$S/go" && go test ./...)
echo "== swift";  (cd "$S/swift" && PATH=/usr/bin:/bin:/usr/sbin:/sbin xcrun swift test)
echo "== cpp";    (cd "$S/cpp" && make test)
echo "== zig";    (cd "$S/zig" && DEVELOPER_DIR=/nonexistent zig build test --summary all)
echo "== js";     (cd "$S/js" && node --test)
echo "== ts";     (cd "$S/ts" && bunx tsc --noEmit && bun test)
echo "all sdk tests passed"
