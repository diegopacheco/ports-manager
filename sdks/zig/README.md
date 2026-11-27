# ports-manager Zig SDK

Zig 0.15 client for the ports-manager backend. Zig std only, raw HTTP/1.1 over std.net TCP.

## Install

Copy `src/tsv.zig`, `src/client.zig` and `src/root.zig` into your project, or add this folder as a dependency and import the `portsmanager` module.

## Usage

```zig
var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
defer arena.deinit();
var client = try pm.Client.fromEnv(arena.allocator());
const ports = try client.listPorts(arena.allocator());
const r = try client.nextFreePort(arena.allocator(), "my-app");
_ = try client.setProductionPort(arena.allocator(), r.port, 8080);
const port = try client.resolvePort(arena.allocator(), "my-app");
```

The base URL is `http://127.0.0.1:4747`, overridden by the `PM_URL` env var or `Client.init("http://host:port")`.
Results borrow memory from the allocator you pass, so use an arena.
A non 2xx response returns `error.HttpStatus` and sets `client.last_error` to the status and body.
`resolvePort` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

## Build

```
zig build
```

## Test

```
zig build test --summary all
```

## Check against a live backend

```
./zig-out/bin/check
```

## macOS 27 note

Zig 0.15.2 cannot link against the macOS 27 SDK (its libSystem.tbd lists only arm64e).
Prefix the build and test commands with `DEVELOPER_DIR=/nonexistent` so Zig uses its bundled libc stubs:

```
DEVELOPER_DIR=/nonexistent zig build
DEVELOPER_DIR=/nonexistent zig build test --summary all
```
