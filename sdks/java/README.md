# ports-manager Java SDK

Java 25 client for the ports-manager backend. Standard library only (java.net.http).

## Install

Copy `src/io/portsmanager` into your source tree, or build the classes and put `out/main` on your classpath.

## Usage

```java
PortsManagerClient client = new PortsManagerClient();
List<PortEntry> ports = client.listPorts();
Reservation r = client.nextFreePort("my-app");
```

The base URL is `http://127.0.0.1:4747`, overridden by the `PM_URL` env var or `new PortsManagerClient("http://host:port")`.
Non 2xx responses throw `PortsManagerException` with `status()` and `body()`.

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
