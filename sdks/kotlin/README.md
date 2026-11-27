# ports-manager Kotlin SDK

Kotlin 2 client for the ports-manager backend. Kotlin stdlib and java.net.http only, no Gradle.

## Install

Copy `src/*.kt` into your project, or build `out/portsmanager.jar` and put it on your classpath.

## Usage

```kotlin
val client = PortsManagerClient()
val ports: List<PortEntry> = client.listPorts()
val r: Reservation = client.nextFreePort("my-app")
```

The base URL is `http://127.0.0.1:4747`, overridden by the `PM_URL` env var or `PortsManagerClient("http://host:port")`.
Non 2xx responses throw `PortsManagerException` with `status` and `body`.

## Build

```
kotlinc src -include-runtime -d out/portsmanager.jar
```

## Test

```
kotlinc src test -include-runtime -d out/test.jar && java -cp out/test.jar io.portsmanager.TsvTestKt
```

## Check against a live backend

```
java -cp out/portsmanager.jar io.portsmanager.CheckKt
```
