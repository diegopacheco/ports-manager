# ports-manager C++ SDK

C++20 client for the ports-manager backend. Standard library and POSIX sockets only, raw HTTP/1.1.

## Install

Add `src/tsv.cpp`, `src/client.cpp` and the headers in `src/` to your build.

## Usage

```cpp
#include "client.hpp"

portsmanager::Client client;
auto ports = client.list_ports();
auto r = client.next_free_port("my-app");
client.set_production_port(r.port, 8080);
int port = client.resolve_port("my-app");
```

The base URL is `http://127.0.0.1:4747`, overridden by the `PM_URL` env var or `Client("http://host:port")`.
Non 2xx responses throw `portsmanager::PortsManagerError` with `status()` and `body()`.
`resolve_port` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

## Build

```
make
```

## Test

```
make test
```

## Check against a live backend

```
./build/check
```
