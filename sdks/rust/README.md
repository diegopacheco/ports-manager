# ports-manager Rust SDK

Rust client for the ports-manager backend. Standard library only, raw HTTP/1.1 over `std::net::TcpStream`.

## Install

```toml
[dependencies]
ports-manager = { path = "sdks/rust" }
```

## Usage

```rust
let client = ports_manager::Client::new(None)?;
let ports = client.list_ports()?;
let reservation = client.next_free_port("my-app")?;
client.set_production_port(reservation.port.into(), 8080)?;
let port = client.resolve_port("my-app")?;
```

`None` uses `PM_URL` or `http://127.0.0.1:4747`. HTTP errors are `Error::Http { status, body }`.
`resolve_port` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

## Build

```
cargo build
```

## Test

```
cargo test
```

## Check

```
cargo run --bin check
```
