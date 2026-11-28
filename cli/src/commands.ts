import { ContractError, parseAppName, parseContainerId, parseEngine, parseImageRef, parseMode, parseOptionalPort, parsePortNumber } from "../../contract/parse";
import { SOURCES, type Source } from "../../contract/types";
import { ApiError, BackendDown, type Api } from "./api";
import { flagInt, flagString, parseArgs, required, UsageError, type Args } from "./args";
import { isProduction, PRODUCTION_VALUES, PRODUCTION_VARS, type Env } from "./env";
import { containerEventsTable, containerSightingsTable, containersTable } from "./format";
import { appsTable, clustersTable, eventsTable, listenersTable, registryTable, sightingsTable } from "./format";

export type Io = { readonly out: (s: string) => void; readonly err: (s: string) => void; readonly confirm: (question: string) => Promise<boolean>; readonly env: Env };

export const USAGE = `pmctl - ports-manager command line

usage: pmctl <command> [args] [--json]

  health                          backend status and mode
  ports [--source host|kind|minikube]
                                  ports in use right now
  port <port>                     who uses a port, registry entry and history
  apps                            every app in the catalog
  app <name>                      ports and history of one app
  project <app> [--refresh]       project folder, stack, git repo and scripts of an app
  next <app> [--from N] [--to N] [--prod-port N]
                                  reserve the next free port for an app
  register <app> <port> [--prod-port N]
                                  register a port to an app
  prod-port <port> <prod-port>    set the production port of a registered port
  resolve <app>                   the port an app uses here, production or not
  release <port>                  release a registered or reserved port
  kill <port> [--force] [--yes]   stop the process listening on a port (asks first)
  history [--limit N]             port open and close events and every port ever seen
  registry                        registered and reserved ports
  clusters                        kind and minikube clusters
  mode [discovery|auto-registry]  show or change the catalog mode
  scan                            rescan host and clusters now
  containers                      podman and docker containers
  container <engine> <id|name>    full inspect of one container
  container-stop <engine> <id|name> [--yes]
                                  stop a container (asks first)
  image-rm <engine> <image> [--force] [--yes]
                                  delete an image (asks first)
  container-history [--limit N]   container start, stop and removal events
  help                            this help

env PM_URL overrides the backend url (default http://127.0.0.1:4747)
env ${PRODUCTION_VARS.join(", ")} set to ${PRODUCTION_VALUES.join(" or ")} makes resolve print the production port`;

function source(args: Args): Source | null {
  const v = flagString(args, "source");
  if (v === null) return null;
  const found = SOURCES.find((s) => s === v);
  if (found === undefined) throw new UsageError(`--source must be one of ${SOURCES.join(", ")}`);
  return found;
}

function prodPort(args: Args): number | null {
  return parseOptionalPort(flagString(args, "prod-port"));
}

async function dispatch(args: Args, api: Api, io: Io): Promise<number> {
  const json = args.flags.has("json");
  const show = (data: unknown, text: () => string) => io.out(json ? JSON.stringify(data, null, 2) : text());
  const cmd = args.positional[0] ?? "help";
  switch (cmd) {
    case "help":
      io.out(USAGE);
      return 0;
    case "health": {
      const h = await api.health();
      show(h, () => `status ${h.status}\nmode ${h.mode}\nlisteners ${h.listeners}\nscanned ${h.scannedAt ?? "never"}`);
      return 0;
    }
    case "ports": {
      const list = await api.ports(source(args));
      show(list, () => listenersTable(list));
      return 0;
    }
    case "port": {
      const info = await api.port(parsePortNumber(required(args, 1, "port")));
      show(info, () =>
        [`port ${info.port} is ${info.free ? "free" : "taken"}`, info.registry ? `registered to ${info.registry.app} (${info.registry.kind}), production port ${info.registry.productionPort}` : "not registered", "", listenersTable(info.live), "", sightingsTable(info.sightings)].join("\n"),
      );
      return 0;
    }
    case "apps": {
      const list = await api.apps();
      show(list, () => appsTable(list));
      return 0;
    }
    case "app": {
      const info = await api.app(parseAppName(required(args, 1, "name")));
      show(info, () => [`app ${info.app}`, "", listenersTable(info.live), "", registryTable(info.registry), "", sightingsTable(info.sightings)].join("\n"));
      return 0;
    }
    case "project": {
      const p = await api.project(parseAppName(required(args, 1, "app")), args.flags.has("refresh"));
      show(p, () =>
        p.path === null
          ? `no project folder found for ${p.app}`
          : [
              `app          ${p.app}`,
              `path         ${p.path} (${p.foundBy})`,
              `stack        ${p.stack.join(", ") || "-"}`,
              `repo         ${p.repo?.url ?? p.repo?.root ?? "-"}`,
              `branch       ${p.repo?.branch ?? "-"}`,
              `last commit  ${p.repo?.commit ? `${p.repo.commit.hash} ${p.repo.commit.subject}` : "-"}`,
              `scripts      ${p.scripts.join(", ") || "-"}`,
              `ports        ${p.ports.join(", ") || "-"}`,
              `about        ${p.description ?? "-"}`,
            ].join("\n"),
      );
      return 0;
    }
    case "next": {
      const r = await api.next(parseAppName(required(args, 1, "app")), flagInt(args, "from"), flagInt(args, "to"), prodPort(args));
      show(r, () => String(r.port));
      return 0;
    }
    case "register": {
      const e = await api.register(parseAppName(required(args, 1, "app")), parsePortNumber(required(args, 2, "port")), prodPort(args));
      show(e, () => `registered ${e.port} to ${e.app}, production port ${e.productionPort}`);
      return 0;
    }
    case "prod-port": {
      const e = await api.setProductionPort(parsePortNumber(required(args, 1, "port")), parsePortNumber(required(args, 2, "prod-port")));
      show(e, () => `production port of ${e.port} (${e.app}) is ${e.productionPort}`);
      return 0;
    }
    case "resolve": {
      const a = await api.appPort(parseAppName(required(args, 1, "app")));
      const production = isProduction(io.env);
      const resolved = production ? a.productionPort : a.port;
      show({ ...a, production, resolved }, () => String(resolved));
      return 0;
    }
    case "release": {
      const port = parsePortNumber(required(args, 1, "port"));
      await api.release(port);
      show({ port, released: true }, () => `released ${port}`);
      return 0;
    }
    case "kill": {
      const port = parsePortNumber(required(args, 1, "port"));
      const force = args.flags.has("force");
      const info = await api.port(port);
      const targets = info.live.filter((l) => l.source === "host" && l.pid !== null);
      if (targets.length === 0) throw new ApiError(404, `no running process listens on port ${port}`);
      const who = targets.map((t) => `${t.app} (pid ${t.pid})`).join(", ");
      if (!args.flags.has("yes") && !(await io.confirm(`${force ? "Force kill" : "Stop"} ${who} on port ${port}? [y/N] `))) {
        io.err("aborted, nothing was killed");
        return 1;
      }
      const r = await api.kill(port, force);
      show(r, () => `sent ${r.signal} to pid ${r.pids.join(", ")} on port ${r.port}`);
      return 0;
    }
    case "history": {
      const h = await api.history(flagInt(args, "limit") ?? 50);
      show(h, () => ["EVENTS", eventsTable(h.events), "", "PORTS SEEN", sightingsTable(h.sightings)].join("\n"));
      return 0;
    }
    case "registry": {
      const list = await api.registry();
      show(list, () => registryTable(list));
      return 0;
    }
    case "clusters": {
      const list = await api.clusters();
      show(list, () => clustersTable(list));
      return 0;
    }
    case "mode": {
      const wanted = args.positional[1];
      const mode = wanted === undefined ? await api.mode() : await api.setMode(parseMode(wanted));
      show({ mode }, () => mode);
      return 0;
    }
    case "scan": {
      const h = await api.scan();
      show(h, () => `scanned ${h.listeners} listeners`);
      return 0;
    }
    case "containers": {
      const c = await api.containers();
      const down = c.engines.filter((e) => !e.available).map((e) => `${e.engine}: ${e.error ?? "unavailable"}`);
      show(c, () => [containersTable(c.containers), ...down].join("\n"));
      return 0;
    }
    case "container": {
      const d = await api.container(parseEngine(required(args, 1, "engine")), parseContainerId(required(args, 2, "id")));
      show(d, () => JSON.stringify(d.inspect, null, 2));
      return 0;
    }
    case "container-stop": {
      const engine = parseEngine(required(args, 1, "engine"));
      const id = parseContainerId(required(args, 2, "id"));
      if (!args.flags.has("yes") && !(await io.confirm(`Stop container ${id} on ${engine}? [y/N] `))) {
        io.err("aborted, nothing was stopped");
        return 1;
      }
      const c = await api.stopContainer(engine, id);
      show(c, () => `stopped ${c.name} (${c.id})`);
      return 0;
    }
    case "image-rm": {
      const engine = parseEngine(required(args, 1, "engine"));
      const image = parseImageRef(required(args, 2, "image"));
      const force = args.flags.has("force");
      if (!args.flags.has("yes") && !(await io.confirm(`${force ? "Force delete" : "Delete"} image ${image} on ${engine}? [y/N] `))) {
        io.err("aborted, nothing was deleted");
        return 1;
      }
      await api.deleteImage(engine, image, force);
      show({ image, deleted: true }, () => `deleted ${image}`);
      return 0;
    }
    case "container-history": {
      const h = await api.containerHistory(flagInt(args, "limit") ?? 50);
      show(h, () => ["EVENTS", containerEventsTable(h.events), "", "CONTAINERS SEEN", containerSightingsTable(h.containers)].join("\n"));
      return 0;
    }
    default:
      throw new UsageError(`unknown command ${cmd}`);
  }
}

export async function run(argv: readonly string[], api: Api, io: Io): Promise<number> {
  try {
    return await dispatch(parseArgs(argv), api, io);
  } catch (e) {
    if (e instanceof UsageError || e instanceof ContractError) {
      io.err(`error: ${e.message}\n\n${USAGE}`);
      return 2;
    }
    if (e instanceof BackendDown) {
      io.err(`error: ${e.message}`);
      return 3;
    }
    if (e instanceof ApiError) {
      io.err(`error: ${e.message}`);
      return 1;
    }
    throw e;
  }
}
