import type { Database } from "bun:sqlite";
import type { ContainerEvent, ContainerEventKind, ContainerSighting, Engine } from "../../../contract/types";

export type ContainerStore = {
  readonly sightings: () => readonly ContainerSighting[];
  readonly upsert: (s: ContainerSighting) => void;
  readonly addEvent: (e: Omit<ContainerEvent, "id">) => void;
  readonly events: (limit: number) => readonly ContainerEvent[];
};

type SightingRow = { key: string; engine: Engine; container_id: string; name: string; image: string; state: string; first_seen: string; last_seen: string; present: number };
type EventRow = { id: number; engine: Engine; container_id: string; name: string; image: string; event: ContainerEventKind; at: string };

export function openContainerStore(db: Database): ContainerStore {
  db.exec("CREATE TABLE IF NOT EXISTS container_sightings (key TEXT PRIMARY KEY, engine TEXT NOT NULL, container_id TEXT NOT NULL, name TEXT NOT NULL, image TEXT NOT NULL, state TEXT NOT NULL, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL, present INTEGER NOT NULL)");
  db.exec("CREATE TABLE IF NOT EXISTS container_events (id INTEGER PRIMARY KEY AUTOINCREMENT, engine TEXT NOT NULL, container_id TEXT NOT NULL, name TEXT NOT NULL, image TEXT NOT NULL, event TEXT NOT NULL, at TEXT NOT NULL)");
  const q = {
    sightings: db.query<SightingRow, []>("SELECT * FROM container_sightings ORDER BY present DESC, last_seen DESC"),
    upsert: db.query(
      "INSERT INTO container_sightings (key, engine, container_id, name, image, state, first_seen, last_seen, present) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET name = excluded.name, image = excluded.image, state = excluded.state, last_seen = excluded.last_seen, present = excluded.present",
    ),
    addEvent: db.query("INSERT INTO container_events (engine, container_id, name, image, event, at) VALUES (?, ?, ?, ?, ?, ?)"),
    events: db.query<EventRow, [number]>("SELECT * FROM container_events ORDER BY id DESC LIMIT ?"),
  };
  return {
    sightings: () =>
      q.sightings.all().map((r) => ({ key: r.key, engine: r.engine, containerId: r.container_id, name: r.name, image: r.image, state: r.state, firstSeen: r.first_seen, lastSeen: r.last_seen, present: r.present === 1 })),
    upsert: (s) => {
      q.upsert.run(s.key, s.engine, s.containerId, s.name, s.image, s.state, s.firstSeen, s.lastSeen, s.present ? 1 : 0);
    },
    addEvent: (e) => {
      q.addEvent.run(e.engine, e.containerId, e.name, e.image, e.event, e.at);
    },
    events: (limit) => q.events.all(limit).map((r) => ({ id: r.id, engine: r.engine, containerId: r.container_id, name: r.name, image: r.image, event: r.event, at: r.at })),
  };
}
