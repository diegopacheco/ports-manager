# ports-manager Java SDK

Java 25 client for the ports-manager backend. Standard library only (java.net.http).

## Install

Copy `src/io/portsmanager` into your source tree, or build the classes and put `out/main` on your classpath.

## Usage

```java
PortsManagerClient client = new PortsManagerClient();
List<PortEntry> ports = client.listPorts();
Reservation r = client.nextFreePort("my-app");
client.setProductionPort(r.port(), 8080);
int port = client.resolvePort("my-app");
```

The base URL is `http://127.0.0.1:4747`, overridden by the `PM_URL` env var or `new PortsManagerClient("http://host:port")`.
Non 2xx responses throw `PortsManagerException` with `status()` and `body()`.
`resolvePort` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

## Build

```
javac --release 25 -d out/main $(find src -name '*.java')
```

## Test

```
javac --release 25 -d out/test $(find src test -name '*.java') && java -cp out/test io.portsmanager.TsvTest
```

## Check against a live backend

```
java -cp out/main io.portsmanager.Check
```
