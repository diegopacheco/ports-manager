import { parseMode } from "../../../contract/parse";
import type { AppInfo, AppPort, AppSummary, ClusterStatus, Health, History, KillResult, Listener, Mode, PortInfo, RegistryEntry, Reservation, Sighting, Source } from "../../../contract/types";
import type { Clock } from "../clock";
import { DomainError } from "../errors";
import type { Logger } from "../logger";
import { Mutex } from "../mutex";
import type { ProcessKiller } from "../killer";
import type { PortProbe } from "../probe";
import type { HostScanner } from "../scanners/host";
import type { KubeScanner } from "../scanners/kube";
import type { Store } from "./store";

export type Range = { readonly from: number; readonly to: number };

export type CatalogDeps = {
  readonly store: Store;
  readonly host: HostScanner;
  readonly kube: KubeScanner;
  readonly probe: PortProbe;
  readonly killer: ProcessKiller;
  readonly clock: Clock;
  readonly logger: Logger;
  readonly range: Range;
};

export type Catalog = {
  readonly refreshHost: () => Promise<void>;
  readonly refreshClusters: () => Promise<void>;
  readonly health: () => Health;
  readonly ports: (source: Source | null) => readonly Listener[];
  readonly port: (port: number) => Promise<PortInfo>;
  readonly apps: () => readonly AppSummary[];
  readonly app: (name: string) => AppInfo;
  readonly history: (limit: number) => History;
  readonly registry: () => readonly RegistryEntry[];
  readonly register: (app: string, port: number, productionPort?: number | null) => Promise<RegistryEntry>;
  readonly release: (port: number) => Promise<void>;
  readonly nextFree: (app: string, range: Range | null, productionPort?: number | null) => Promise<Reservation>;
  readonly setProductionPort: (port: number, productionPort: number) => Promise<RegistryEntry>;
  readonly appPort: (name: string) => AppPort;
  readonly kill: (port: number, force: boolean) => Promise<KillResult>;
  readonly clusters: () => readonly ClusterStatus[];
  readonly mode: () => Mode;
  readonly setMode: (mode: Mode) => Promise<Mode>;
};

const MODE_KEY = "mode";

export function sightingKey(l: Listener): string {
  return [l.source, l.cluster ?? "", l.namespace ?? "", l.port, l.app].join("|");
}

export function createCatalog(deps: CatalogDeps): Catalog {
  const { store, clock, logger } = deps;
  const lock = new Mutex();
  let hostListeners: readonly Listener[] = [];
  let kubeListeners: readonly Listener[] = [];
  let clusterStatus: readonly ClusterStatus[] = [];
  let scannedAt: string | null = null;

  const mode = (): Mode => parseMode(store.getSetting(MODE_KEY) ?? "discovery");

  const named = (l: Listener): Listener => {
    if (l.source !== "host") return l;
    const reg = store.registryAt(l.port);
    return reg === null || reg.kind === "auto" ? l : { ...l, app: reg.app };
  };

  const all = (): readonly Listener[] => [...hostListeners.map(named), ...kubeListeners];

  const hostPortsInUse = (): ReadonlySet<number> => new Set(hostListeners.map((l) => l.port));

  const record = (listeners: readonly Listener[], sources: readonly Source[]) => {
    const now = clock.now();
    const current = new Set<string>();
    const previous = new Map(store.sightings().filter((s) => s.live && sources.includes(s.source)).map((s) => [s.key, s]));
    for (const l of listeners) {
      const key = sightingKey(l);
      if (current.has(key)) continue;
      current.add(key);
      const sighting: Sighting = { key, port: l.port, app: l.app, process: l.process, source: l.source, cluster: l.cluster, namespace: l.namespace, firstSeen: now, lastSeen: now, live: true };
      store.upsertSighting(sighting);
      if (!previous.has(key)) store.addEvent({ port: l.port, app: l.app, source: l.source, cluster: l.cluster, event: "opened", at: now });
    }
    for (const [key, s] of previous) {
      if (current.has(key)) continue;
      store.markGone(key, now);
      store.addEvent({ port: s.port, app: s.app, source: s.source, cluster: s.cluster, event: "closed", at: now });
    }
  };

  const autoRegister = (listeners: readonly Listener[]) => {
    if (mode() !== "auto-registry") return;
    const now = clock.now();
    for (const l of listeners) {
      if (store.registryAt(l.port) !== null) continue;
      store.putRegistry({ port: l.port, app: l.app, kind: "auto", productionPort: l.port, createdAt: now });
      store.addEvent({ port: l.port, app: l.app, source: "host", cluster: null, event: "registered", at: now });
    }
  };

  const refreshHost = async () => {
    const listeners = await deps.host.scan();
    await lock.run(() => {
      hostListeners = listeners;
      scannedAt = clock.now();
      record(listeners, ["host"]);
      autoRegister(listeners);
    });
  };

  const refreshClusters = async () => {
    const scan = await deps.kube.scan();
    await lock.run(() => {
      kubeListeners = scan.listeners;
      clusterStatus = scan.clusters;
      record(scan.listeners, ["kind", "minikube"]);
    });
  };

  const isFree = async (port: number) => store.registryAt(port) === null && !hostPortsInUse().has(port) && (await deps.probe.isFree(port));

  const nextFree = (app: string, range: Range | null, productionPort: number | null = null) =>
    lock.run(async (): Promise<Reservation> => {
      const { from, to } = range ?? deps.range;
      if (from < 1 || to > 65535 || from > to) throw new DomainError("invalid", "range must satisfy 1 <= from <= to <= 65535");
      for (let port = from; port <= to; port++) {
        if (!(await isFree(port))) continue;
        const now = clock.now();
        store.putRegistry({ port, app, kind: "reserved", productionPort: productionPort ?? port, createdAt: now });
        store.addEvent({ port, app, source: "host", cluster: null, event: "reserved", at: now });
        logger.info("port reserved", { port, app });
        return { port, app };
      }
      throw new DomainError("exhausted", `no free port between ${from} and ${to}`);
    });

  const register = (app: string, port: number, productionPort: number | null = null) =>
    lock.run((): RegistryEntry => {
      const existing = store.registryAt(port);
      if (existing !== null && existing.app !== app) throw new DomainError("conflict", `port ${port} is already registered to ${existing.app}`);
      const live = hostListeners.find((l) => l.port === port);
      if (existing === null && live !== undefined && live.app !== app) throw new DomainError("conflict", `port ${port} is in use by ${live.app}`);
      const entry: RegistryEntry = { port, app, kind: "manual", productionPort: productionPort ?? existing?.productionPort ?? port, createdAt: clock.now() };
      store.putRegistry(entry);
      store.addEvent({ port, app, source: "host", cluster: null, event: "registered", at: entry.createdAt });
      return entry;
    });

  const setProductionPort = (port: number, productionPort: number) =>
    lock.run((): RegistryEntry => {
      const existing = store.registryAt(port);
      if (existing === null) throw new DomainError("not_found", `port ${port} is not registered`);
      const entry: RegistryEntry = { ...existing, productionPort };
      store.putRegistry(entry);
      logger.info("production port set", { port, app: entry.app, productionPort });
      return entry;
    });

  const appPort = (name: string): AppPort => {
    const registered = store.registry().find((r) => r.app === name);
    if (registered !== undefined) return { app: name, port: registered.port, productionPort: registered.productionPort };
    const used = all()
      .filter((l) => l.app === name)
      .map((l) => l.port)
      .sort((a, b) => a - b)[0];
    if (used === undefined) throw new DomainError("not_found", `app ${name} has no registered or used port`);
    return { app: name, port: used, productionPort: used };
  };

  const release = (port: number) =>
    lock.run(() => {
      const existing = store.registryAt(port);
      if (existing === null) throw new DomainError("not_found", `port ${port} is not registered`);
      store.deleteRegistry(port);
      store.addEvent({ port, app: existing.app, source: "host", cluster: null, event: "released", at: clock.now() });
    });

  const kill = async (port: number, force: boolean): Promise<KillResult> => {
    const result = await lock.run((): KillResult => {
      const targets = hostListeners.filter((l) => l.port === port && l.pid !== null);
      const pids = [...new Set(targets.flatMap((l) => (l.pid === null ? [] : [l.pid])))];
      if (pids.length === 0) throw new DomainError("not_found", `no running process listens on port ${port}`);
      if (pids.includes(deps.killer.selfPid)) throw new DomainError("invalid", "refusing to kill the ports-manager backend itself");
      const signal = force ? "SIGKILL" : "SIGTERM";
      for (const pid of pids) deps.killer.kill(pid, signal);
      const now = clock.now();
      for (const t of targets) store.addEvent({ port, app: named(t).app, source: "host", cluster: null, event: "killed", at: now });
      logger.warn("process killed", { port, pids: pids.join(","), signal });
      return { port, pids, signal };
    });
    return result;
  };

  const port = async (n: number): Promise<PortInfo> => {
    const live = all().filter((l) => l.port === n);
    const registry = store.registryAt(n);
    const free = registry === null && !hostPortsInUse().has(n) && (await deps.probe.isFree(n));
    return { port: n, free, live, registry, sightings: store.sightings().filter((s) => s.port === n) };
  };

  const apps = (): readonly AppSummary[] => {
    const byApp = new Map<string, { ports: Set<number>; sources: Set<Source>; live: boolean }>();
    const touch = (app: string, p: number, source: Source, live: boolean) => {
      const cur = byApp.get(app) ?? { ports: new Set<number>(), sources: new Set<Source>(), live: false };
      cur.ports.add(p);
      cur.sources.add(source);
      cur.live = cur.live || live;
      byApp.set(app, cur);
    };
    for (const l of all()) touch(l.app, l.port, l.source, true);
    for (const r of store.registry()) touch(r.app, r.port, "host", false);
    return [...byApp.entries()]
      .map(([app, v]) => ({ app, ports: [...v.ports].sort((a, b) => a - b), sources: [...v.sources], live: v.live }))
      .sort((a, b) => a.app.localeCompare(b.app));
  };

  const app = (name: string): AppInfo => {
    const live = all().filter((l) => l.app === name);
    const registry = store.registry().filter((r) => r.app === name);
    const sightings = store.sightings().filter((s) => s.app === name);
    if (live.length === 0 && registry.length === 0 && sightings.length === 0) throw new DomainError("not_found", `app ${name} is not in the catalog`);
    return { app: name, live, registry, sightings };
  };

  return {
    refreshHost,
    refreshClusters,
    health: () => ({ status: "ok", mode: mode(), scannedAt, listeners: hostListeners.length + kubeListeners.length }),
    ports: (source) => all().filter((l) => source === null || l.source === source),
    port,
    apps,
    app,
    history: (limit) => ({ events: store.events(limit), sightings: store.sightings() }),
    registry: () => store.registry(),
    register,
    release,
    nextFree,
    setProductionPort,
    appPort,
    kill,
    clusters: () => clusterStatus,
    mode,
    setMode: (m) =>
      lock.run(() => {
        store.setSetting(MODE_KEY, m);
        autoRegister(hostListeners);
        logger.info("mode changed", { mode: m });
        return m;
      }),
  };
}
