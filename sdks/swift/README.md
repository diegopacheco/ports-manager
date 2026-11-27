# ports-manager Swift SDK

Swift 6.2 package `PortsManager` for the ports-manager backend, Foundation only.

## Install

```swift
.package(path: "sdks/swift")
```

## Usage

```swift
import PortsManager

let client = Client()
let ports = try await client.listPorts()
let reservation = try await client.nextFreePort("my-app")
_ = try await client.setProductionPort(reservation.port, 8080)
let port = try await client.resolvePort("my-app")
```

The base URL defaults to `http://127.0.0.1:4747`, can be set with `PM_URL` or `Client(baseURL:)`.
HTTP errors throw `HTTPError` with `status` and `body`. The protocol field is named `proto`.

Use `xcrun swift` (the Command Line Tools toolchain). A swiftly 6.2 toolchain cannot load the Foundation module of the current macOS SDK, and when swiftly is on PATH run the tests with `PATH=/usr/bin:/bin:/usr/sbin:/sbin xcrun swift test`.
`resolvePort` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

## Build

```
xcrun swift build
```

## Test

```
xcrun swift test
```

## Check

```
xcrun swift run check
```
