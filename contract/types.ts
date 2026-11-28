export const SOURCES = ["host", "kind", "minikube"] as const;
export type Source = (typeof SOURCES)[number];

export const MODES = ["discovery", "auto-registry"] as const;
export type Mode = (typeof MODES)[number];

export const REGISTRY_KINDS = ["auto", "manual", "reserved"] as const;
export type RegistryKind = (typeof REGISTRY_KINDS)[number];

export const EVENT_KINDS = ["opened", "closed", "registered", "reserved", "released", "killed"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export type Listener = {
  readonly port: number;
  readonly protocol: "tcp";
  readonly address: string;
  readonly pid: number | null;
  readonly process: string;
  readonly app: string;
  readonly source: Source;
  readonly cluster: string | null;
  readonly namespace: string | null;
};

export type RegistryEntry = {
  readonly port: number;
  readonly app: string;
  readonly kind: RegistryKind;
  readonly productionPort: number;
  readonly createdAt: string;
};

export type Sighting = {
  readonly key: string;
  readonly port: number;
  readonly app: string;
  readonly process: string;
  readonly source: Source;
  readonly cluster: string | null;
  readonly namespace: string | null;
  readonly firstSeen: string;
  readonly lastSeen: string;
  readonly live: boolean;
};

export type HistoryEvent = {
  readonly id: number;
  readonly port: number;
  readonly app: string;
  readonly source: Source;
  readonly cluster: string | null;
  readonly event: EventKind;
  readonly at: string;
};

export type ClusterStatus = {
  readonly name: string;
  readonly source: "kind" | "minikube";
  readonly context: string;
  readonly reachable: boolean;
  readonly services: number;
  readonly error: string | null;
};

export type PortInfo = {
  readonly port: number;
  readonly free: boolean;
  readonly live: readonly Listener[];
  readonly registry: RegistryEntry | null;
  readonly sightings: readonly Sighting[];
};

export type AppSummary = {
  readonly app: string;
  readonly ports: readonly number[];
  readonly sources: readonly Source[];
  readonly live: boolean;
};

export type AppInfo = {
  readonly app: string;
  readonly live: readonly Listener[];
  readonly registry: readonly RegistryEntry[];
  readonly sightings: readonly Sighting[];
};

export type History = {
  readonly events: readonly HistoryEvent[];
  readonly sightings: readonly Sighting[];
};

export type KillResult = { readonly port: number; readonly pids: readonly number[]; readonly signal: "SIGTERM" | "SIGKILL" };

export type Reservation = { readonly port: number; readonly app: string };

export const PROJECT_FOUND_BY = ["process", "remembered", "search"] as const;
export type ProjectFoundBy = (typeof PROJECT_FOUND_BY)[number];

export type ProjectCommit = { readonly hash: string; readonly subject: string; readonly date: string };

export type ProjectRepo = { readonly root: string; readonly url: string | null; readonly branch: string | null; readonly commit: ProjectCommit | null };

export type ProjectInfo = {
  readonly app: string;
  readonly ports: readonly number[];
  readonly path: string | null;
  readonly foundBy: ProjectFoundBy | null;
  readonly stack: readonly string[];
  readonly description: string | null;
  readonly scripts: readonly string[];
  readonly repo: ProjectRepo | null;
};

export type AppPort = { readonly app: string; readonly port: number; readonly productionPort: number };

export const ENGINES = ["podman", "docker"] as const;
export type Engine = (typeof ENGINES)[number];

export const CONTAINER_EVENT_KINDS = ["started", "stopped", "removed", "stop-requested", "image-deleted"] as const;
export type ContainerEventKind = (typeof CONTAINER_EVENT_KINDS)[number];

export type ContainerPort = { readonly hostIp: string; readonly hostPort: number; readonly containerPort: number; readonly protocol: string };

export type Container = {
  readonly engine: Engine;
  readonly id: string;
  readonly name: string;
  readonly image: string;
  readonly state: string;
  readonly status: string;
  readonly running: boolean;
  readonly ports: readonly ContainerPort[];
  readonly createdAt: string;
};

export type EngineStatus = { readonly engine: Engine; readonly available: boolean; readonly error: string | null };

export type Containers = { readonly engines: readonly EngineStatus[]; readonly containers: readonly Container[] };

export type ContainerDetail = { readonly container: Container; readonly inspect: unknown };

export type ContainerEvent = {
  readonly id: number;
  readonly engine: Engine;
  readonly containerId: string;
  readonly name: string;
  readonly image: string;
  readonly event: ContainerEventKind;
  readonly at: string;
};

export type ContainerSighting = {
  readonly key: string;
  readonly engine: Engine;
  readonly containerId: string;
  readonly name: string;
  readonly image: string;
  readonly state: string;
  readonly firstSeen: string;
  readonly lastSeen: string;
  readonly present: boolean;
};

export type ContainerHistory = { readonly events: readonly ContainerEvent[]; readonly containers: readonly ContainerSighting[] };

export type Health = {
  readonly status: "ok";
  readonly mode: Mode;
  readonly scannedAt: string | null;
  readonly listeners: number;
};
