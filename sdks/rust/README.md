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
```

`None` uses `PM_URL` or `http://127.0.0.1:4747`. HTTP errors are `Error::Http { status, body }`.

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
