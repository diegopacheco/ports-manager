# ports-manager TypeScript SDK

TypeScript client for the ports-manager backend using the global `fetch`.

## Install

```
bun add ./sdks/ts
```

## Usage

```ts
import { Client } from "ports-manager";

const client = new Client();
const ports = await client.listPorts();
const reservation = await client.nextFreePort("my-app");
```

The base URL defaults to `http://127.0.0.1:4747`, can be set with `PM_URL` or `new Client("http://host:port")`.
HTTP errors throw `PortsManagerError` with `status` and `body`.

## Build

```
bun install && bunx tsc --noEmit
```

## Test

```
bun test
```

## Check

```
bun check.ts
```
