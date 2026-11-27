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
await client.setProductionPort(reservation.port, 8080);
const port = await client.resolvePort("my-app");
```

The base URL defaults to `http://127.0.0.1:4747`, can be set with `PM_URL` or `new Client("http://host:port")`.
HTTP errors throw `PortsManagerError` with `status` and `body`.
`resolvePort` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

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
