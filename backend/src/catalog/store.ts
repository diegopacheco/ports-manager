import type { Database } from "bun:sqlite";
import type { EventKind, HistoryEvent, RegistryEntry, RegistryKind, Sighting, Source } from "../../../contract/types";

export type NewEvent = Omit<HistoryEvent, "id">;

export type Store = {
  readonly registry: () => readonly RegistryEntry[];
  readonly registryAt: (port: number) => RegistryEntry | null;
  readonly putRegistry: (entry: RegistryEntry) => void;
  readonly deleteRegistry: (port: number) => boolean;
  readonly sightings: () => readonly Sighting[];
  readonly upsertSighting: (s: Sighting) => void;
  readonly markGone: (key: string, at: string) => void;
  readonly addEvent: (e: NewEvent) => void;
  readonly events: (limit: number) => readonly HistoryEvent[];
  readonly getSetting: (key: string) => string | null;
  readonly setSetting: (key: string, value: string) => void;
  readonly projectPath: (app: string) => string | null;
  readonly putProjectPath: (app: string, path: string, at: string) => void;
  readonly deleteProjectPath: (app: string) => void;
};

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS registry (port INTEGER PRIMARY KEY, app TEXT NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL, production_port INTEGER)",
  "CREATE TABLE IF NOT EXISTS sightings (key TEXT PRIMARY KEY, port INTEGER NOT NULL, app TEXT NOT NULL, process TEXT NOT NULL, source TEXT NOT NULL, cluster TEXT, namespace TEXT, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL, live INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, port INTEGER NOT NULL, app TEXT NOT NULL, source TEXT NOT NULL, cluster TEXT, event TEXT NOT NULL, at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS project_paths (app TEXT PRIMARY KEY, path TEXT NOT NULL, found_at TEXT NOT NULL)",
];

type RegistryRow = { port: number; app: string; kind: RegistryKind; created_at: string; production_port: number };
type SightingRow = { key: string; port: number; app: string; process: string; source: Source; cluster: string | null; namespace: string | null; first_seen: string; last_seen: string; live: number };
type EventRow = { id: number; port: number; app: string; source: Source; cluster: string | null; event: EventKind; at: string };

const toRegistry = (r: RegistryRow): RegistryEntry => ({ port: r.port, app: r.app, kind: r.kind, productionPort: r.production_port, createdAt: r.created_at });

const REGISTRY_COLUMNS = "port, app, kind, created_at, COALESCE(production_port, port) AS production_port";

function migrate(db: Database): void {
  const columns = db.query<{ name: string }, []>("PRAGMA table_info(registry)").all();
  if (!columns.some((c) => c.name === "production_port")) db.exec("ALTER TABLE registry ADD COLUMN production_port INTEGER");
}
const toSighting = (r: SightingRow): Sighting => ({
  key: r.key,
  port: r.port,
  app: r.app,
  process: r.process,
  source: r.source,
  cluster: r.cluster,
  namespace: r.namespace,
  firstSeen: r.first_seen,
  lastSeen: r.last_seen,
  live: r.live === 1,
});

export function openStore(db: Database): Store {
  for (const sql of SCHEMA) db.exec(sql);
  migrate(db);
  const q = {
    registry: db.query<RegistryRow, []>(`SELECT ${REGISTRY_COLUMNS} FROM registry ORDER BY port`),
    registryAt: db.query<RegistryRow, [number]>(`SELECT ${REGISTRY_COLUMNS} FROM registry WHERE port = ?`),
    putRegistry: db.query("INSERT OR REPLACE INTO registry (port, app, kind, created_at, production_port) VALUES (?, ?, ?, ?, ?)"),
    deleteRegistry: db.query("DELETE FROM registry WHERE port = ?"),
    sightings: db.query<SightingRow, []>("SELECT * FROM sightings ORDER BY live DESC, last_seen DESC"),
    upsertSighting: db.query(
      "INSERT INTO sightings (key, port, app, process, source, cluster, namespace, first_seen, last_seen, live) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET process = excluded.process, last_seen = excluded.last_seen, live = excluded.live",
    ),
    markGone: db.query("UPDATE sightings SET live = 0, last_seen = ? WHERE key = ?"),
    addEvent: db.query("INSERT INTO events (port, app, source, cluster, event, at) VALUES (?, ?, ?, ?, ?, ?)"),
    events: db.query<EventRow, [number]>("SELECT * FROM events ORDER BY id DESC LIMIT ?"),
    getSetting: db.query<{ value: string }, [string]>("SELECT value FROM settings WHERE key = ?"),
    setSetting: db.query("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)"),
    projectPath: db.query<{ path: string }, [string]>("SELECT path FROM project_paths WHERE app = ?"),
    putProjectPath: db.query("INSERT OR REPLACE INTO project_paths (app, path, found_at) VALUES (?, ?, ?)"),
    deleteProjectPath: db.query("DELETE FROM project_paths WHERE app = ?"),
  };
  return {
    registry: () => q.registry.all().map(toRegistry),
    registryAt: (port) => {
      const row = q.registryAt.get(port);
      return row === null ? null : toRegistry(row);
    },
    putRegistry: (e) => {
      q.putRegistry.run(e.port, e.app, e.kind, e.createdAt, e.productionPort);
    },
    deleteRegistry: (port) => q.deleteRegistry.run(port).changes > 0,
    sightings: () => q.sightings.all().map(toSighting),
    upsertSighting: (s) => {
      q.upsertSighting.run(s.key, s.port, s.app, s.process, s.source, s.cluster, s.namespace, s.firstSeen, s.lastSeen, s.live ? 1 : 0);
    },
    markGone: (key, at) => {
      q.markGone.run(at, key);
    },
    addEvent: (e) => {
      q.addEvent.run(e.port, e.app, e.source, e.cluster, e.event, e.at);
    },
    events: (limit) => q.events.all(limit).map((r) => ({ ...r })),
    getSetting: (key) => q.getSetting.get(key)?.value ?? null,
    setSetting: (key, value) => {
      q.setSetting.run(key, value);
    },
    projectPath: (app) => q.projectPath.get(app)?.path ?? null,
    putProjectPath: (app, path, at) => {
      q.putProjectPath.run(app, path, at);
    },
    deleteProjectPath: (app) => {
      q.deleteProjectPath.run(app);
    },
  };
}
