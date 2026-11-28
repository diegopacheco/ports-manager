import {
  parseAppInfo,
  parseAppPort,
  parseApps,
  parseClusters,
  parseContainerDetail,
  parseContainerHistory,
  parseContainers,
  parseHealth,
  parseHistory,
  parseKillResult,
  parseListeners,
  parseModeBody,
  parsePortInfo,
  parseProjectInfo,
  parseRegistry,
  parseRegistryEntry,
  parseReservation,
} from "../../contract/parse";
import type { Container, ContainerDetail, ContainerHistory, Containers, Engine } from "../../contract/types";
import { parseContainer } from "../../contract/parse";
import type { AppInfo, AppPort, AppSummary, ClusterStatus, Health, History, KillResult, Listener, Mode, PortInfo, ProjectInfo, RegistryEntry, Reservation, Source } from "../../contract/types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export class BackendDown extends Error {}

export type Api = {
  readonly health: () => Promise<Health>;
  readonly ports: (source: Source | null) => Promise<readonly Listener[]>;
  readonly port: (port: number) => Promise<PortInfo>;
  readonly apps: () => Promise<readonly AppSummary[]>;
  readonly app: (name: string) => Promise<AppInfo>;
  readonly project: (name: string, refresh: boolean) => Promise<ProjectInfo>;
  readonly next: (app: string, from: number | null, to: number | null, productionPort: number | null) => Promise<Reservation>;
  readonly register: (app: string, port: number, productionPort: number | null) => Promise<RegistryEntry>;
  readonly setProductionPort: (port: number, productionPort: number) => Promise<RegistryEntry>;
  readonly appPort: (app: string) => Promise<AppPort>;
  readonly release: (port: number) => Promise<void>;
  readonly kill: (port: number, force: boolean) => Promise<KillResult>;
  readonly history: (limit: number) => Promise<History>;
  readonly registry: () => Promise<readonly RegistryEntry[]>;
  readonly clusters: () => Promise<readonly ClusterStatus[]>;
  readonly mode: () => Promise<Mode>;
  readonly setMode: (mode: Mode) => Promise<Mode>;
  readonly scan: () => Promise<Health>;
  readonly containers: () => Promise<Containers>;
  readonly container: (engine: Engine, id: string) => Promise<ContainerDetail>;
  readonly stopContainer: (engine: Engine, id: string) => Promise<Container>;
  readonly deleteImage: (engine: Engine, image: string, force: boolean) => Promise<void>;
  readonly containerHistory: (limit: number) => Promise<ContainerHistory>;
};

function message(status: number, text: string): string {
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body === "object" && body !== null && "message" in body && typeof body.message === "string") return body.message;
  } catch {
    return text || `HTTP ${status}`;
  }
  return text;
}

export function createHttpApi(baseUrl: string): Api {
  const correlationId = crypto.randomUUID();
  const request = async <T>(method: string, path: string, parse: (raw: unknown) => T, body?: unknown): Promise<T> => {
    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { "Content-Type": "application/json", "X-Correlation-Id": correlationId },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new BackendDown(`ports-manager backend is not reachable at ${baseUrl}`);
    }
    const text = await res.text();
    if (!res.ok) throw new ApiError(res.status, message(res.status, text));
    return parse(text === "" ? null : JSON.parse(text));
  };
  const none = () => undefined;
  const modeOf = (raw: unknown) => parseModeBody(raw);
  return {
    health: () => request("GET", "/v1/health", parseHealth),
    ports: (source) => request("GET", source === null ? "/v1/ports" : `/v1/ports?source=${source}`, parseListeners),
    port: (port) => request("GET", `/v1/ports/${port}`, parsePortInfo),
    apps: () => request("GET", "/v1/apps", parseApps),
    app: (name) => request("GET", `/v1/apps/${encodeURIComponent(name)}`, parseAppInfo),
    project: (name, refresh) => request("GET", `/v1/apps/${encodeURIComponent(name)}/project${refresh ? "?refresh=1" : ""}`, parseProjectInfo),
    next: (app, from, to, productionPort) =>
      request("POST", "/v1/ports/next", parseReservation, { app, ...(from === null ? {} : { from }), ...(to === null ? {} : { to }), ...(productionPort === null ? {} : { productionPort }) }),
    register: (app, port, productionPort) => request("POST", "/v1/registry", parseRegistryEntry, { app, port, ...(productionPort === null ? {} : { productionPort }) }),
    setProductionPort: (port, productionPort) => request("PUT", `/v1/registry/${port}/production`, parseRegistryEntry, { productionPort }),
    appPort: (app) => request("GET", `/v1/apps/${encodeURIComponent(app)}/port`, parseAppPort),
    release: (port) => request("DELETE", `/v1/registry/${port}`, none),
    kill: (port, force) => request("POST", `/v1/ports/${port}/kill`, parseKillResult, { force }),
    history: (limit) => request("GET", `/v1/history?limit=${limit}`, parseHistory),
    registry: () => request("GET", "/v1/registry", parseRegistry),
    clusters: () => request("GET", "/v1/clusters", parseClusters),
    mode: () => request("GET", "/v1/mode", modeOf),
    setMode: (mode) => request("PUT", "/v1/mode", modeOf, { mode }),
    scan: () => request("POST", "/v1/scan", parseHealth),
    containers: () => request("GET", "/v1/containers", parseContainers),
    container: (engine, id) => request("GET", `/v1/containers/${engine}/${encodeURIComponent(id)}`, parseContainerDetail),
    stopContainer: (engine, id) => request("POST", `/v1/containers/${engine}/${encodeURIComponent(id)}/stop`, parseContainer, {}),
    deleteImage: (engine, image, force) => request("POST", `/v1/images/${engine}/delete`, none, { image, force }),
    containerHistory: (limit) => request("GET", `/v1/containers/history?limit=${limit}`, parseContainerHistory),
  };
}
