# ports-manager Scala SDK

Scala 3 client for the ports-manager backend. Scala stdlib and java.net.http only, built with scala-cli.

## Install

Copy `src/Tsv.scala` and `src/Client.scala` into your project.

## Usage

```scala
val client = PortsManagerClient()
val ports: List[PortEntry] = client.listPorts()
val r: Reservation = client.nextFreePort("my-app")
```

The base URL is `http://127.0.0.1:4747`, overridden by the `PM_URL` env var or `PortsManagerClient("http://host:port")`.
Non 2xx responses throw `PortsManagerException` with `status` and `body`.

## Build

```
scala-cli compile --scala 3.9.0 src
```

## Test

```
scala-cli run --scala 3.9.0 src unit --main-class io.portsmanager.TsvTest
```

## Check against a live backend

```
scala-cli run --scala 3.9.0 src --main-class io.portsmanager.Check
```
