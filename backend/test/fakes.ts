import type { Listener } from "../../contract/types";
import { createCatalog, type Catalog } from "../src/catalog/service";
import { openStore, type Store } from "../src/catalog/store";
import { openDatabase } from "../src/db";
import type { ProcessKiller, Signal } from "../src/killer";
import { silentLogger } from "../src/logger";
import type { KubeScan } from "../src/scanners/kube";

export function hostListener(port: number, process: string, pid: number | null = 100 + port): Listener {
  return { port, protocol: "tcp", address: "*", pid, process, app: process, source: "host", cluster: null, namespace: null };
}

export type Harness = {
  readonly catalog: Catalog;
  readonly store: Store;
  readonly setHost: (l: readonly Listener[]) => void;
  readonly setKube: (s: KubeScan) => void;
  readonly busy: Set<number>;
  readonly kills: { pid: number; signal: Signal }[];
};

export function harness(opts: { from?: number; to?: number; selfPid?: number } = {}): Harness {
  let host: readonly Listener[] = [];
  let kube: KubeScan = { listeners: [], clusters: [] };
  const busy = new Set<number>();
  const kills: { pid: number; signal: Signal }[] = [];
  const store = openStore(openDatabase(":memory:"));
  let tick = 0;
  const killer: ProcessKiller = { kill: (pid, signal) => kills.push({ pid, signal }), selfPid: opts.selfPid ?? 1 };
  const catalog = createCatalog({
    store,
    host: { scan: async () => host },
    kube: { scan: async () => kube },
    probe: { isFree: async (p) => {
      await Bun.sleep(0);
      return !busy.has(p);
    } },
    killer,
    clock: { now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)).toISOString() },
    logger: silentLogger,
    range: { from: opts.from ?? 5000, to: opts.to ?? 5100 },
  });
  return { catalog, store, setHost: (l) => (host = l), setKube: (s) => (kube = s), busy, kills };
}
