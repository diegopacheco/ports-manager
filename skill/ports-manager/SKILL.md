---
name: ports-manager
description: Find, reserve and free local ports, list running apps, kind and minikube services and podman or docker containers through the ports-manager CLI (pmctl). Use when the user asks which port is free, what runs on a port, to reserve a port for an app, to stop the app on a port, to see port history, to set or resolve the production port of an app, or to list, inspect or stop containers.
---

# ports-manager

All work goes through the `pmctl` command line. It talks to the ports-manager backend on http://127.0.0.1:4747 (override with the PM_URL env var). Never call the HTTP API by hand and never use lsof, kill, podman or docker directly for these tasks.

## Before anything

Run `pmctl health`. Exit code 3 means the backend is down: tell the user to open the Ports Manager tray app or run `scripts/start-all.sh` in the ports-manager repo, then stop.

## Commands

| Goal | Command |
|---|---|
| Ports in use right now | `pmctl ports` or `pmctl ports --source host` / `kind` / `minikube` |
| Who uses a port | `pmctl port 8080` |
| All apps and their ports | `pmctl apps` |
| One app | `pmctl app billing` |
| Next free port, reserved for an app | `pmctl next billing` (prints only the port) |
| Register a known port | `pmctl register billing 8080` |
| Reserve or register with a production port | `pmctl next billing --prod-port 8080`, `pmctl register billing 3100 --prod-port 8080` |
| Set the production port of a registered port | `pmctl prod-port 3100 8080` |
| Port an app should use where the command runs | `pmctl resolve billing` (prints only the port) |
| Release a port | `pmctl release 8080` |
| Stop the app on a port | `pmctl kill 8080` |
| History | `pmctl history --limit 50` |
| kind and minikube clusters | `pmctl clusters` |
| Mode | `pmctl mode` or `pmctl mode auto-registry` / `discovery` |
| Containers | `pmctl containers`, `pmctl container podman <id>` |
| Stop a container | `pmctl container-stop podman <id>` |
| Delete an image | `pmctl image-rm podman <image>` |
| Container history | `pmctl container-history` |

Add `--json` to any command to read the output as JSON.

## Rules

- When the user needs a port for a new app, always use `pmctl next <app>` and use the printed port. Never pick a port by guessing. The backend serializes reservations, so two agents never get the same port.
- `kill`, `container-stop` and `image-rm` are destructive. Show the user what will be stopped or deleted (run `pmctl port <port>` or `pmctl containers` first) and get an explicit yes before running them with `--yes`. Use `--force` only when the user asks for it.
- `pmctl resolve <app>` prints the production port when `ENV`, `ENVIRONMENT`, `APP_ENV`, `DEPLOY_ENV` or `NODE_ENV` is `prod` or `production`, and the normal port otherwise. A port registered without a production port uses itself in production.
- Exit codes: 0 ok, 1 the backend refused (read the message), 2 bad arguments, 3 backend not reachable.
