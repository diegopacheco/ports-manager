# ports-manager Go SDK

Go client for the ports-manager backend. Standard library only.

## Install

```
go get github.com/diegopacheco/ports-manager/sdks/go
```

## Usage

```go
client := portsmanager.NewClient("")
ports, err := client.ListPorts()
reservation, err := client.NextFreePort("my-app")
_, err = client.SetProductionPort(reservation.Port, 8080)
port, err := client.ResolvePort("my-app")
```

An empty base URL uses `PM_URL` or `http://127.0.0.1:4747`.
HTTP errors are `*portsmanager.HTTPError` with `Status` and `Body`.
`ResolvePort` returns the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production` (any case), and the normal port otherwise. A port registered without a production port uses itself in production.

## Build

```
go build ./...
```

## Test

```
go test -v ./...
```

## Check

```
go run ./cmd/check
```
