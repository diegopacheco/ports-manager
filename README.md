<p align="center"><img src="assets/logo.svg" width="128" alt="Ports Manager logo"></p>

<h1 align="center">Ports Manager</h1>

<p align="center"><a href="https://diegopacheco.github.io/ports-manager/"><b>Landing page: diegopacheco.github.io/ports-manager</b></a></p>

Ports Manager is a macOS menu bar app that catalogs every port and app running on your machine, in your kind and minikube clusters and in your podman or docker containers. It hands out the next free port with a guarantee that two callers never get the same one, keeps the history of what ran where, and lets you stop the app on a port, stop a container or delete an image. The same features are available from the tray UI, a REST API, the `pmctl` CLI, SDKs in 11 languages and an agent skill.

## How it works

1. The tray app starts the backend (a single Bun process on port 4747) and shows a boot screen until the API answers and the first scan is done.
2. The backend scans host TCP listeners with `lsof` every 3s, the kind and minikube contexts of your kubeconfig with `kubectl` every 15s, and podman or docker containers every 5s.
3. Each scan is diffed against the previous one: new ports become `opened` events, vanished ones become `closed`, and every port ever seen is kept with its first and last sighting in SQLite.
4. Generic runtimes (node, bun, java, python...) are named after their project folder, so five `node` processes show as `shop-api`, `storefront` and so on.
5. Every write to the catalog (reserve, register, release, kill, mode change, scan apply) runs inside one mutex on a single threaded event loop, so reservations are strictly serialized.
6. `next free port` walks the range (3000-9999 by default), skips registered, reserved and live ports, then really binds the port to prove it is free before reserving it.
7. The UI, the CLI and the SDKs are thin clients of the same API.

## Architecture

<p align="center"><img src="assets/architecture.svg" alt="Architecture: tray app, SDKs, CLI and agent skill call the backend API, which scans lsof, kubectl, podman and docker and stores the catalog in SQLite"></p>

## Features

* **Tray app** - lives in the macOS menu bar, one click opens the catalog, single instance, remembers its position and size.
* **Discovery mode** - observes everything and keeps history, only ports you register or reserve are held.
* **Auto-registry mode** - every app found listening is registered to its port, so no one else is ever given that port, even after the app stops.
* **Next free port** - reserves a port for an app with no conflicts, even with many agents asking at the same time.
* **Production port** - every registered or reserved port has an optional production port, set from the UI, the API, `pmctl` or any SDK. When none is passed, the registered or used port is the production port. `pmctl resolve` and every SDK `resolvePort` return the production port when production is detected and the normal port otherwise.
* **Port and app info** - who listens on a port, its registry entry and every time it was seen.
* **Stop the app on a port** - SIGTERM or force SIGKILL, always behind a confirmation, and never the backend itself.
* **kind and minikube** - NodePort and service ports of local clusters, with cluster and namespace, and the reason a cluster is down.
* **Containers** - podman and docker containers with ports and full inspect, stop a container, delete an image, all confirmed first.
* **History** - timeline of opened, closed, registered, reserved, released and killed events, plus container started, stopped and removed events.
* **CLI** - `pmctl` does everything the UI does, with `--json` on every command.
* **SDKs** - 11 languages, zero third party dependencies, list ports, get a port, get an app, next free port.
* **Agent skill** - lets coding agents find and reserve ports through `pmctl` instead of guessing.

## Stack

* **Bun + TypeScript 7** - one runtime for the backend, the CLI and the build, with built-in SQLite and a single binary compile.
* **bun:sqlite** - the catalog and history, no external database to run.
* **React 19 + TanStack Router, Query, Table and Form + Vite** - the UI, served by the backend and rendered by the tray app.
* **Electron 45** - the macOS menu bar shell.
* **lsof, kubectl, podman, docker** - the sources of truth, called as plain commands with argument arrays, never through a shell.

## API

Base URL `http://127.0.0.1:4747/v1`. JSON everywhere. Add `?format=tsv` to the port and app endpoints to get the tab separated format the SDKs parse.

| Method | Path | What it does |
|---|---|---|
| GET | `/health` | status, mode, listener count, last scan |
| GET | `/ports?source=host\|kind\|minikube` | ports in use right now |
| GET | `/ports/{port}` | live listeners, registry entry, history and whether it is free |
| POST | `/ports/next` | body `{"app":"billing","from":8000,"to":8999,"productionPort":8080}`, reserves and returns `{"port","app"}`, `productionPort` is optional |
| POST | `/ports/{port}/kill` | body `{"force":false}`, stops the processes listening on the port |
| GET | `/apps` | every app with its ports and sources |
| GET | `/apps/{name}` | live ports, registry and history of one app |
| GET | `/apps/{name}/port` | `{"app","port","productionPort"}`, the registered port of the app (the lowest when it has several) or the port it listens on, and its production port |
| GET | `/history?limit=200` | events and every port ever seen |
| GET | `/registry` | registered and reserved ports |
| POST | `/registry` | body `{"app","port","productionPort"}`, registers a port, `productionPort` is optional, 409 on conflict |
| PUT | `/registry/{port}/production` | body `{"productionPort":8080}`, sets the production port of a registered port |
| DELETE | `/registry/{port}` | releases a port |
| GET | `/clusters` | kind and minikube clusters and their state |
| GET, PUT | `/mode` | `{"mode":"discovery"\|"auto-registry"}` |
| POST | `/scan` | rescans everything now |
| GET | `/containers` | engines and containers |
| GET | `/containers/history` | container events and every container ever seen |
| GET | `/containers/{engine}/{id}` | container plus full inspect |
| POST | `/containers/{engine}/{id}/stop` | stops a container |
| POST | `/images/{engine}/delete` | body `{"image","force"}`, deletes an image |

Errors are `{"error":"not_found|conflict|invalid|exhausted","message":"..."}` with 404, 409, 400 and 503. Every response carries the `X-Correlation-Id` header.

TSV line for a port: `port, protocol, address, pid, process, app, source, cluster, namespace`, tab separated, `-` for empty. TSV line for an app port and for a production port change: `port, productionPort, app`.

## Production port

* Every registry entry has a production port. Pass it with `--prod-port` to `pmctl next` and `pmctl register`, as `productionPort` in the API, in the Registry tab, or set it later with `pmctl prod-port <port> <production-port>` and `setProductionPort` in the SDKs.
* When no production port is passed, the registered port is the production port. An app that is only running, not registered, uses the port it listens on for both.
* Production is detected from the environment of the process that asks: `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` set to `prod` or `production`, in any case.
* `pmctl resolve <app>` and `resolvePort` in every SDK return the production port when production is detected and the normal port otherwise.
* The backend still has to be reachable from where `resolve` runs, it reads the ports from the catalog.

## Design decisions

* **One thread plus one mutex** - Bun runs JavaScript on one thread, and every catalog write is chained on a promise based mutex, so even the async bind check inside `next free port` cannot interleave with another reservation. A test fires 50 concurrent reservations and checks all 50 ports are unique.
* **Reserve means bind tested** - a port is only handed out if it is not registered, not seen by `lsof` and can really be bound on `127.0.0.1` and `0.0.0.0`.
* **One contract module** - `contract/` holds the types and parsers used by the backend, the CLI and the UI, so the three never drift.
* **Production port lives on the registry entry** - it defaults to the port itself, is never checked for conflicts because it belongs to another machine, and production is detected by the caller, the only side that knows its own environment.
* **TSV for SDKs** - SDKs parse 9 tab separated fields instead of JSON, so Java, C++, Zig and Rust need no library at all.
* **Sightings, not snapshots** - history is a row per source, cluster, namespace, port and app with first and last seen, plus an event log, so history stays small and queryable.
* **Destructive actions are confirmed twice** - the UI shows a confirm dialog and the CLI asks `[y/N]` unless `--yes` is passed, and the backend validates engines, ids and image refs so nothing can be passed as a command flag.

## Install

```bash
git clone https://github.com/diegopacheco/ports-manager
cd ports-manager
./scripts/setup.sh
./scripts/install-app.sh
```

`install-app.sh` removes any previous copy first, so only one version is ever installed, then puts `Ports Manager.app` in `/Applications` and `pmctl` in `/usr/local/bin`, or in `.local/bin` under your home folder when that is not writable. `./scripts/uninstall-app.sh` removes both. The catalog lives in `.ports-manager/catalog.db` under your home folder.

## CLI

```bash
pmctl ports --source kind
pmctl port 8080
pmctl next billing-api
pmctl next billing-api --prod-port 8080
pmctl prod-port 3100 8080
pmctl resolve billing-api
pmctl kill 8080
pmctl containers
pmctl container-stop podman pg
pmctl image-rm podman docker.io/library/postgres:17
pmctl mode auto-registry
pmctl history --limit 20 --json
```

`pmctl next <app>` prints only the port, so `PORT=$(pmctl next billing-api)` works in scripts. `pmctl resolve <app>` also prints only the port, so `PORT=$(pmctl resolve billing-api)` gives the normal port on your machine and the production port in production. Exit codes: 0 ok, 1 refused by the backend, 2 bad arguments, 3 backend not reachable.

## SDKs

Every SDK can list ports, get a port, get an app, reserve the next free port, set a production port and resolve the port for the current environment. Base URL defaults to `http://127.0.0.1:4747` and can be set with `PM_URL`.

<details><summary>Java 25 - <code>sdks/java</code></summary>

```java
PortsManagerClient client = new PortsManagerClient();
List<PortEntry> ports = client.listPorts();
Reservation r = client.nextFreePort("my-app");
client.setProductionPort(r.port(), 8080);
int port = client.resolvePort("my-app");
```

</details>
<details><summary>Scala 3 - <code>sdks/scala</code></summary>

```scala
val client = PortsManagerClient()
val ports: List[PortEntry] = client.listPorts()
val r: Reservation = client.nextFreePort("my-app")
client.setProductionPort(r.port, 8080)
val port: Int = client.resolvePort("my-app")
client.setProductionPort(r.port, 8080)
val port: Int = client.resolvePort("my-app")
```

</details>
<details><summary>Kotlin 2 - <code>sdks/kotlin</code></summary>

```kotlin
val client = PortsManagerClient()
val ports: List<PortEntry> = client.listPorts()
val r: Reservation = client.nextFreePort("my-app")
client.setProductionPort(r.port, 8080)
val port: Int = client.resolvePort("my-app")
client.setProductionPort(r.port, 8080)
val port: Int = client.resolvePort("my-app")
```

</details>
<details><summary>Python 3 - <code>sdks/python</code></summary>

```python
from ports_manager import Client

client = Client()
for entry in client.list_ports():
    print(entry.port, entry.app, entry.source)
reservation = client.next_free_port("my-app")
client.set_production_port(reservation.port, 8080)
print(client.resolve_port("my-app"))
```

</details>
<details><summary>Rust (edition 2024) - <code>sdks/rust</code></summary>

```rust
let client = ports_manager::Client::new(None)?;
let ports = client.list_ports()?;
let reservation = client.next_free_port("my-app")?;
client.set_production_port(reservation.port.into(), 8080)?;
let port = client.resolve_port("my-app")?;
```

</details>
<details><summary>Go - <code>sdks/go</code></summary>

```go
client := portsmanager.NewClient("")
ports, err := client.ListPorts()
reservation, err := client.NextFreePort("my-app")
_, err = client.SetProductionPort(reservation.Port, 8080)
port, err := client.ResolvePort("my-app")
```

</details>
<details><summary>Swift - <code>sdks/swift</code></summary>

```swift
import PortsManager

let client = Client()
let ports = try await client.listPorts()
let reservation = try await client.nextFreePort("my-app")
_ = try await client.setProductionPort(reservation.port, 8080)
let port = try await client.resolvePort("my-app")
```

</details>
<details><summary>C++20 - <code>sdks/cpp</code></summary>

```cpp
#include "client.hpp"

portsmanager::Client client;
auto ports = client.list_ports();
auto r = client.next_free_port("my-app");
client.set_production_port(r.port, 8080);
int port = client.resolve_port("my-app");
```

</details>
<details><summary>Zig - <code>sdks/zig</code></summary>

```zig
var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
defer arena.deinit();
var client = try pm.Client.fromEnv(arena.allocator());
const ports = try client.listPorts(arena.allocator());
const r = try client.nextFreePort(arena.allocator(), "my-app");
_ = try client.setProductionPort(arena.allocator(), r.port, 8080);
const port = try client.resolvePort(arena.allocator(), "my-app");
```

</details>
<details><summary>JavaScript - <code>sdks/js</code></summary>

```js
import { Client } from "ports-manager";

const client = new Client();
const ports = await client.listPorts();
const reservation = await client.nextFreePort("my-app");
await client.setProductionPort(reservation.port, 8080);
const port = await client.resolvePort("my-app");
```

</details>
<details><summary>TypeScript - <code>sdks/ts</code></summary>

```ts
import { Client } from "ports-manager";

const client = new Client();
const ports = await client.listPorts();
const reservation = await client.nextFreePort("my-app");
await client.setProductionPort(reservation.port, 8080);
const port = await client.resolvePort("my-app");
```

</details>

## Agent skill

`skill/ports-manager/SKILL.md` teaches coding agents to use `pmctl` to find, reserve and free ports and to confirm before stopping anything.

```bash
./scripts/install-skill.sh
./scripts/uninstall-skill.sh
```

Both ask where to install: claude, codex, cursor, agy or all. Pass the choice as the first argument to skip the question.

## Printscreens

These printscreens are taken from the real UI running on the real backend code, fed with sample data instead of the processes of the machine that took them.

**Live** - every port in use now across host, kind and minikube, with search and source filters. Generic runtimes are named after their project.

![Live](printscreens/live.png)

**Port details** - who listens on a port, the registry entry and every time the port was seen.

![Port details](printscreens/port-detail.png)

**Stop app** - stopping the app on a port always asks first, with SIGTERM or force SIGKILL.

![Stop app](printscreens/kill.png)

**Apps** - every app in the catalog with its ports, sources and whether it runs.

![Apps](printscreens/apps.png)

**History** - the timeline of port events and every port ever seen.

![History](printscreens/history.png)

**Clusters** - kind and minikube clusters, how many service ports each has, and why a cluster is down.

![Clusters](printscreens/clusters.png)

**Registry** - reserve the next free port for an app, register a known port, and release ports.

![Registry](printscreens/registry.png)

**Containers** - podman and docker containers with ports, stop and delete image actions, and container history.

![Containers](printscreens/containers.png)

**Container details** - the key facts and the full inspect output of a container.

![Container details](printscreens/container-detail.png)

**Settings** - switch between discovery and auto-registry.

![Settings](printscreens/settings.png)

**Mobile** - the same UI on a phone sized screen, no horizontal scroll and touch sized targets.

<img src="printscreens/mobile.png" width="320" alt="Mobile">

## Scripts

All scripts live in `scripts/` and run from any directory of the repository.

| Script | What it does |
|---|---|
| `./scripts/setup.sh` | Installs dependencies and downloads Electron |
| `./scripts/build-all.sh` | Builds the backend, the UI, the CLI and the macOS app |
| `./scripts/build-backend.sh` | Builds the backend binary |
| `./scripts/build-frontend.sh` | Builds the UI |
| `./scripts/build-cli.sh` | Builds the `pmctl` binary |
| `./scripts/build-app.sh` | Builds `Ports Manager.app` |
| `./scripts/install-app.sh` | Removes any old copy, installs the app and `pmctl` |
| `./scripts/uninstall-app.sh` | Removes the app and `pmctl` |
| `./scripts/install-skill.sh` | Installs the agent skill for claude, codex, cursor, agy or all |
| `./scripts/uninstall-skill.sh` | Removes the agent skill |
| `./scripts/cli.sh` | Runs the project CLI |
| `./scripts/start-all.sh` | Starts the API with the UI and prints the full link of each |
| `./scripts/status.sh` | Shows the API port and the tray app as UP or DOWN |
| `./scripts/test-all.sh` | Runs every test suite |
| `./scripts/unit-test.sh` | Typechecks and runs the backend, CLI, UI and desktop unit tests |
| `./scripts/sdk-test.sh` | Runs the unit tests of the 11 SDKs |
| `./scripts/integration-test.sh` | Starts a backend on a test port and runs every SDK and the CLI against it |
| `./scripts/ui.sh` | Opens the UI in the browser |
| `./scripts/stop-all.sh` | Stops the API |

Ports are declared in `scripts/ports.env`.

```bash
./scripts/setup.sh
./scripts/build-all.sh
./scripts/start-all.sh
./scripts/status.sh
./scripts/ui.sh
./scripts/stop-all.sh
```
