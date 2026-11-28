import {
  CONTAINER_EVENT_KINDS,
  ENGINES,
  EVENT_KINDS,
  MODES,
  PROJECT_FOUND_BY,
  REGISTRY_KINDS,
  SOURCES,
  type AppInfo,
  type AppPort,
  type AppSummary,
  type ClusterStatus,
  type Container,
  type ContainerDetail,
  type ContainerEvent,
  type ContainerHistory,
  type ContainerPort,
  type Containers,
  type ContainerSighting,
  type Engine,
  type EngineStatus,
  type Health,
  type History,
  type KillResult,
  type HistoryEvent,
  type Listener,
  type Mode,
  type PortInfo,
  type ProjectCommit,
  type ProjectInfo,
  type ProjectRepo,
  type RegistryEntry,
  type Reservation,
  type Sighting,
} from "./types";

export class ContractError extends Error {}

type Obj = Readonly<Record<string, unknown>>;

export function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function obj(v: unknown, what: string): Obj {
  if (!isObj(v)) throw new ContractError(`${what} must be an object`);
  return v;
}

function str(o: Obj, k: string): string {
  const v = o[k];
  if (typeof v !== "string") throw new ContractError(`${k} must be a string`);
  return v;
}

function num(o: Obj, k: string): number {
  const v = o[k];
  if (typeof v !== "number" || !Number.isFinite(v)) throw new ContractError(`${k} must be a number`);
  return v;
}

function bool(o: Obj, k: string): boolean {
  const v = o[k];
  if (typeof v !== "boolean") throw new ContractError(`${k} must be a boolean`);
  return v;
}

function optStr(o: Obj, k: string): string | null {
  const v = o[k];
  return v === null || v === undefined ? null : str(o, k);
}

function optNum(o: Obj, k: string): number | null {
  const v = o[k];
  return v === null || v === undefined ? null : num(o, k);
}

function oneOf<T extends string>(values: readonly T[], v: string, k: string): T {
  const found = values.find((x) => x === v);
  if (found === undefined) throw new ContractError(`${k} must be one of ${values.join(", ")}`);
  return found;
}

function list<T>(v: unknown, item: (x: unknown) => T): readonly T[] {
  if (!Array.isArray(v)) throw new ContractError("expected a list");
  return v.map(item);
}

export function parseMode(v: string): Mode {
  return oneOf(MODES, v, "mode");
}

export function parsePortNumber(raw: unknown): number {
  const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 65535) {
    throw new ContractError("port must be an integer between 1 and 65535");
  }
  return n;
}

export function parseOptionalPort(raw: unknown): number | null {
  if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) return null;
  return parsePortNumber(raw);
}

export function parseListener(v: unknown): Listener {
  const o = obj(v, "listener");
  const cluster = optStr(o, "cluster");
  return {
    port: num(o, "port"),
    protocol: "tcp",
    address: str(o, "address"),
    pid: optNum(o, "pid"),
    process: str(o, "process"),
    app: str(o, "app"),
    source: oneOf(SOURCES, str(o, "source"), "source"),
    cluster,
    namespace: optStr(o, "namespace"),
  };
}

export function parseRegistryEntry(v: unknown): RegistryEntry {
  const o = obj(v, "registry entry");
  return {
    port: num(o, "port"),
    app: str(o, "app"),
    kind: oneOf(REGISTRY_KINDS, str(o, "kind"), "kind"),
    productionPort: num(o, "productionPort"),
    createdAt: str(o, "createdAt"),
  };
}

export function parseSighting(v: unknown): Sighting {
  const o = obj(v, "sighting");
  return {
    key: str(o, "key"),
    port: num(o, "port"),
    app: str(o, "app"),
    process: str(o, "process"),
    source: oneOf(SOURCES, str(o, "source"), "source"),
    cluster: optStr(o, "cluster"),
    namespace: optStr(o, "namespace"),
    firstSeen: str(o, "firstSeen"),
    lastSeen: str(o, "lastSeen"),
    live: bool(o, "live"),
  };
}

export function parseHistoryEvent(v: unknown): HistoryEvent {
  const o = obj(v, "event");
  return {
    id: num(o, "id"),
    port: num(o, "port"),
    app: str(o, "app"),
    source: oneOf(SOURCES, str(o, "source"), "source"),
    cluster: optStr(o, "cluster"),
    event: oneOf(EVENT_KINDS, str(o, "event"), "event"),
    at: str(o, "at"),
  };
}

export function parseCluster(v: unknown): ClusterStatus {
  const o = obj(v, "cluster");
  return {
    name: str(o, "name"),
    source: oneOf(["kind", "minikube"] as const, str(o, "source"), "source"),
    context: str(o, "context"),
    reachable: bool(o, "reachable"),
    services: num(o, "services"),
    error: optStr(o, "error"),
  };
}

export function parsePortInfo(v: unknown): PortInfo {
  const o = obj(v, "port info");
  return {
    port: num(o, "port"),
    free: bool(o, "free"),
    live: list(o["live"], parseListener),
    registry: o["registry"] === null ? null : parseRegistryEntry(o["registry"]),
    sightings: list(o["sightings"], parseSighting),
  };
}

export function parseAppSummary(v: unknown): AppSummary {
  const o = obj(v, "app");
  return {
    app: str(o, "app"),
    ports: list(o["ports"], (p) => parsePortNumber(p)),
    sources: list(o["sources"], (s) => oneOf(SOURCES, typeof s === "string" ? s : "", "source")),
    live: bool(o, "live"),
  };
}

export function parseAppInfo(v: unknown): AppInfo {
  const o = obj(v, "app info");
  return {
    app: str(o, "app"),
    live: list(o["live"], parseListener),
    registry: list(o["registry"], parseRegistryEntry),
    sightings: list(o["sightings"], parseSighting),
  };
}

function parseProjectCommit(v: unknown): ProjectCommit {
  const o = obj(v, "commit");
  return { hash: str(o, "hash"), subject: str(o, "subject"), date: str(o, "date") };
}

function parseProjectRepo(v: unknown): ProjectRepo {
  const o = obj(v, "repo");
  return { root: str(o, "root"), url: optStr(o, "url"), branch: optStr(o, "branch"), commit: o["commit"] === null || o["commit"] === undefined ? null : parseProjectCommit(o["commit"]) };
}

const strings = (v: unknown): readonly string[] => list(v, (s) => {
  if (typeof s !== "string") throw new ContractError("expected a string");
  return s;
});

export function parseProjectInfo(v: unknown): ProjectInfo {
  const o = obj(v, "project info");
  const foundBy = optStr(o, "foundBy");
  return {
    app: str(o, "app"),
    ports: list(o["ports"], (p) => parsePortNumber(p)),
    path: optStr(o, "path"),
    foundBy: foundBy === null ? null : oneOf(PROJECT_FOUND_BY, foundBy, "foundBy"),
    stack: strings(o["stack"]),
    description: optStr(o, "description"),
    scripts: strings(o["scripts"]),
    repo: o["repo"] === null || o["repo"] === undefined ? null : parseProjectRepo(o["repo"]),
  };
}

export function parseHistory(v: unknown): History {
  const o = obj(v, "history");
  return { events: list(o["events"], parseHistoryEvent), sightings: list(o["sightings"], parseSighting) };
}

export function parseReservation(v: unknown): Reservation {
  const o = obj(v, "reservation");
  return { port: num(o, "port"), app: str(o, "app") };
}

export function parseAppPort(v: unknown): AppPort {
  const o = obj(v, "app port");
  return { app: str(o, "app"), port: num(o, "port"), productionPort: num(o, "productionPort") };
}

export function parseKillResult(v: unknown): KillResult {
  const o = obj(v, "kill result");
  return {
    port: num(o, "port"),
    pids: list(o["pids"], (p) => (typeof p === "number" ? p : 0)),
    signal: oneOf(["SIGTERM", "SIGKILL"] as const, str(o, "signal"), "signal"),
  };
}

export function parseHealth(v: unknown): Health {
  const o = obj(v, "health");
  return {
    status: "ok",
    mode: parseMode(str(o, "mode")),
    scannedAt: optStr(o, "scannedAt"),
    listeners: num(o, "listeners"),
  };
}

export function parseModeBody(v: unknown): Mode {
  return parseMode(str(obj(v, "body"), "mode"));
}

export const parseListeners = (v: unknown) => list(v, parseListener);
export const parseRegistry = (v: unknown) => list(v, parseRegistryEntry);
export const parseClusters = (v: unknown) => list(v, parseCluster);
export const parseApps = (v: unknown) => list(v, parseAppSummary);

export function parseAppName(raw: unknown): string {
  if (typeof raw !== "string") throw new ContractError("app must be a string");
  const app = raw.trim();
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(app)) throw new ContractError("app must be 1-64 chars of letters, digits, dot, dash or underscore");
  return app;
}

export function parseEngine(v: string): Engine {
  return oneOf(ENGINES, v, "engine");
}

function parseContainerPort(v: unknown): ContainerPort {
  const o = obj(v, "container port");
  return { hostIp: str(o, "hostIp"), hostPort: num(o, "hostPort"), containerPort: num(o, "containerPort"), protocol: str(o, "protocol") };
}

export function parseContainer(v: unknown): Container {
  const o = obj(v, "container");
  return {
    engine: parseEngine(str(o, "engine")),
    id: str(o, "id"),
    name: str(o, "name"),
    image: str(o, "image"),
    state: str(o, "state"),
    status: str(o, "status"),
    running: bool(o, "running"),
    ports: list(o["ports"], parseContainerPort),
    createdAt: str(o, "createdAt"),
  };
}

function parseEngineStatus(v: unknown): EngineStatus {
  const o = obj(v, "engine status");
  return { engine: parseEngine(str(o, "engine")), available: bool(o, "available"), error: optStr(o, "error") };
}

export function parseContainers(v: unknown): Containers {
  const o = obj(v, "containers");
  return { engines: list(o["engines"], parseEngineStatus), containers: list(o["containers"], parseContainer) };
}

export function parseContainerDetail(v: unknown): ContainerDetail {
  const o = obj(v, "container detail");
  return { container: parseContainer(o["container"]), inspect: o["inspect"] ?? null };
}

function parseContainerEvent(v: unknown): ContainerEvent {
  const o = obj(v, "container event");
  return {
    id: num(o, "id"),
    engine: parseEngine(str(o, "engine")),
    containerId: str(o, "containerId"),
    name: str(o, "name"),
    image: str(o, "image"),
    event: oneOf(CONTAINER_EVENT_KINDS, str(o, "event"), "event"),
    at: str(o, "at"),
  };
}

function parseContainerSighting(v: unknown): ContainerSighting {
  const o = obj(v, "container sighting");
  return {
    key: str(o, "key"),
    engine: parseEngine(str(o, "engine")),
    containerId: str(o, "containerId"),
    name: str(o, "name"),
    image: str(o, "image"),
    state: str(o, "state"),
    firstSeen: str(o, "firstSeen"),
    lastSeen: str(o, "lastSeen"),
    present: bool(o, "present"),
  };
}

export function parseContainerHistory(v: unknown): ContainerHistory {
  const o = obj(v, "container history");
  return { events: list(o["events"], parseContainerEvent), containers: list(o["containers"], parseContainerSighting) };
}

export function parseContainerId(raw: unknown): string {
  if (typeof raw !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(raw)) throw new ContractError("container id must be letters, digits, dot, dash or underscore");
  return raw;
}

export function parseImageRef(raw: unknown): string {
  if (typeof raw !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,255}$/.test(raw)) throw new ContractError("image must be a valid image reference");
  return raw;
}
