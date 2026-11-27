# ports-manager Python SDK

Python 3 client for the ports-manager backend. Standard library only.

## Install

```
pip install .
```

## Usage

```python
from ports_manager import Client

client = Client()
for entry in client.list_ports():
    print(entry.port, entry.app, entry.source)
reservation = client.next_free_port("my-app")
client.set_production_port(reservation.port, 8080)
print(client.resolve_port("my-app"))
```

The base URL defaults to `http://127.0.0.1:4747`, can be set with `PM_URL` or `Client("http://host:port")`.
HTTP errors raise `PortsManagerError` with `status` and `body`.
`resolve_port` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

## Build

```
python3 -m compileall -q ports_manager
```

## Test

```
python3 -m unittest discover -s tests -v
```

## Check

```
python3 -m ports_manager.check
```
