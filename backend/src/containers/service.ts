import type { Container, ContainerDetail, ContainerHistory, Containers, Engine, EngineStatus } from "../../../contract/types";
import type { Clock } from "../clock";
import { DomainError } from "../errors";
import type { Logger } from "../logger";
import { Mutex } from "../mutex";
import { EngineError, type ContainerEngines } from "./engine";
import type { ContainerStore } from "./store";

export type ContainerService = {
  readonly refresh: () => Promise<void>;
  readonly list: () => Containers;
  readonly detail: (engine: Engine, id: string) => Promise<ContainerDetail>;
  readonly stop: (engine: Engine, id: string) => Promise<Container>;
  readonly removeImage: (engine: Engine, image: string, force: boolean) => Promise<void>;
  readonly history: (limit: number) => ContainerHistory;
};

export type ContainerDeps = { readonly engines: ContainerEngines; readonly store: ContainerStore; readonly clock: Clock; readonly logger: Logger };

const keyOf = (c: Pick<Container, "engine" | "id">) => `${c.engine}|${c.id}`;

export function createContainerService(deps: ContainerDeps): ContainerService {
  const { engines, store, clock, logger } = deps;
  const lock = new Mutex();
  let containers: readonly Container[] = [];
  let statuses: readonly EngineStatus[] = [];

  const record = (found: readonly Container[], scanned: readonly Engine[]) => {
    const now = clock.now();
    const before = new Map(store.sightings().filter((s) => s.present && scanned.includes(s.engine)).map((s) => [s.key, s]));
    for (const c of found) {
      const key = keyOf(c);
      const prev = before.get(key);
      store.upsert({ key, engine: c.engine, containerId: c.id, name: c.name, image: c.image, state: c.state, firstSeen: now, lastSeen: now, present: true });
      const wasRunning = prev?.state === "running";
      const base = { engine: c.engine, containerId: c.id, name: c.name, image: c.image, at: now };
      if (c.running && !wasRunning) store.addEvent({ ...base, event: "started" });
      if (!c.running && wasRunning) store.addEvent({ ...base, event: "stopped" });
      before.delete(key);
    }
    for (const gone of before.values()) {
      store.upsert({ ...gone, lastSeen: now, present: false });
      store.addEvent({ engine: gone.engine, containerId: gone.containerId, name: gone.name, image: gone.image, event: "removed", at: now });
    }
  };

  const refresh = async () => {
    const scans = await engines.scan();
    await lock.run(() => {
      statuses = scans.map((s) => s.status);
      containers = scans.flatMap((s) => s.containers);
      record(
        containers,
        scans.filter((s) => s.status.available).map((s) => s.status.engine),
      );
    });
  };

  const find = (engine: Engine, id: string): Container => {
    const c = containers.find((x) => x.engine === engine && (x.id === id || x.name === id));
    if (c === undefined) throw new DomainError("not_found", `container ${id} not found in ${engine}`);
    return c;
  };

  const wrap = async <T>(task: () => Promise<T>): Promise<T> => {
    try {
      return await task();
    } catch (e) {
      if (e instanceof EngineError) throw new DomainError("conflict", e.message);
      throw e;
    }
  };

  return {
    refresh,
    list: () => ({ engines: statuses, containers }),
    detail: async (engine, id) => {
      const container = find(engine, id);
      return { container, inspect: await wrap(() => engines.inspect(engine, container.id)) };
    },
    stop: async (engine, id) => {
      const container = await lock.run(async () => {
        const c = find(engine, id);
        await wrap(() => engines.stop(engine, c.id));
        store.addEvent({ engine, containerId: c.id, name: c.name, image: c.image, event: "stop-requested", at: clock.now() });
        logger.warn("container stopped", { engine, id: c.id, name: c.name });
        return c;
      });
      await refresh();
      return container;
    },
    removeImage: async (engine, image, force) => {
      await lock.run(async () => {
        await wrap(() => engines.removeImage(engine, image, force));
        const users = containers.filter((c) => c.engine === engine && c.image === image);
        const first = users[0];
        store.addEvent({ engine, containerId: first?.id ?? "-", name: first?.name ?? "-", image, event: "image-deleted", at: clock.now() });
        logger.warn("image deleted", { engine, image, force });
      });
      await refresh();
    },
    history: (limit) => ({ events: store.events(limit), containers: store.sightings() }),
  };
}
