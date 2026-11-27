# ports-manager JavaScript SDK

JavaScript client for the ports-manager backend using the global `fetch`.

## Install

```
npm install ./sdks/js
```

## Usage

```js
import { Client } from "ports-manager";

const client = new Client();
const ports = await client.listPorts();
const reservation = await client.nextFreePort("my-app");
```

The base URL defaults to `http://127.0.0.1:4747`, can be set with `PM_URL` or `new Client("http://host:port")`.
HTTP errors throw `PortsManagerError` with `status` and `body`.

## Build

```
npm run build
```

## Test

```
node --test
```

## Check

```
node bin/check.js
```
