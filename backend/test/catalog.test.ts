import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { openStore } from "../src/catalog/store";
import { DomainError } from "../src/errors";
import { harness, hostListener } from "./fakes";

describe("next free port", () => {
  test("concurrent callers never receive the same port, because the catalog serializes reservations", async () => {
    const h = harness({ from: 6000, to: 6100 });
    const results = await Promise.all(Array.from({ length: 50 }, (_, i) => h.catalog.nextFree(`svc-${i}`, null)));
    const ports = results.map((r) => r.port);
    expect(new Set(ports).size).toBe(50);
    expect(h.catalog.registry().filter((r) => r.kind === "reserved").length).toBe(50);
  });

  test("skips ports that are live, registered, or bound by something the scanner cannot see", async () => {
    const h = harness({ from: 7000, to: 7010 });
    h.setHost([hostListener(7000, "node")]);
    await h.catalog.refreshHost();
    await h.catalog.register("billing", 7001);
    h.busy.add(7002);
    expect((await h.catalog.nextFree("orders", null)).port).toBe(7003);
  });

  test("fails loud when the range is exhausted instead of handing out a used port", async () => {
    const h = harness({ from: 7100, to: 7100 });
    h.busy.add(7100);
    await expect(h.catalog.nextFree("x", null)).rejects.toBeInstanceOf(DomainError);
  });
});

describe("modes", () => {
  test("discovery only observes: running apps are cataloged but their ports are not held", async () => {
    const h = harness();
    h.setHost([hostListener(5000, "postgres")]);
    await h.catalog.refreshHost();
    expect(h.catalog.registry()).toEqual([]);
    expect(h.catalog.ports(null).map((l) => l.app)).toEqual(["postgres"]);
  });

  test("auto-registry keeps a port owned by its app after the app stops, so nobody else gets it", async () => {
    const h = harness({ from: 5000, to: 5001 });
    await h.catalog.setMode("auto-registry");
    h.setHost([hostListener(5000, "postgres")]);
    await h.catalog.refreshHost();
    h.setHost([]);
    await h.catalog.refreshHost();
    expect(h.catalog.registry()[0]).toMatchObject({ port: 5000, app: "postgres", kind: "auto" });
    expect((await h.catalog.nextFree("api", null)).port).toBe(5001);
  });

  test("switching to auto-registry registers what is already running", async () => {
    const h = harness();
    h.setHost([hostListener(5005, "redis")]);
    await h.catalog.refreshHost();
    await h.catalog.setMode("auto-registry");
    expect(h.catalog.registry().map((r) => r.port)).toEqual([5005]);
  });
});

describe("registry", () => {
  test("refuses to give a registered port to another app", async () => {
    const h = harness();
    await h.catalog.register("billing", 5050);
    await expect(h.catalog.register("orders", 5050)).rejects.toMatchObject({ code: "conflict" });
  });

  test("refuses to register a port another app is listening on", async () => {
    const h = harness();
    h.setHost([hostListener(5051, "nginx")]);
    await h.catalog.refreshHost();
    await expect(h.catalog.register("orders", 5051)).rejects.toMatchObject({ code: "conflict" });
  });

  test("a reserved port shows the reserving app name once the process starts listening", async () => {
    const h = harness({ from: 5060, to: 5060 });
    await h.catalog.nextFree("billing", null);
    h.setHost([hostListener(5060, "java")]);
    await h.catalog.refreshHost();
    expect(h.catalog.ports("host")[0]?.app).toBe("billing");
  });

  test("released ports become available again", async () => {
    const h = harness({ from: 5070, to: 5070 });
    await h.catalog.nextFree("a", null);
    await h.catalog.release(5070);
    expect((await h.catalog.nextFree("b", null)).port).toBe(5070);
  });
});

describe("history", () => {
  test("records when an app opens and closes a port and keeps it after it is gone", async () => {
    const h = harness();
    h.setHost([hostListener(5080, "vite")]);
    await h.catalog.refreshHost();
    await h.catalog.refreshHost();
    h.setHost([]);
    await h.catalog.refreshHost();
    const history = h.catalog.history(10);
    expect(history.events.map((e) => e.event)).toEqual(["closed", "opened"]);
    expect(history.sightings[0]).toMatchObject({ port: 5080, app: "vite", live: false });
  });

  test("tracks kind services separately from host ports and closes them when the cluster goes away", async () => {
    const h = harness();
    const svc = { port: 30080, protocol: "tcp" as const, address: "10.96.0.5", pid: null, process: "svc/NodePort", app: "web", source: "kind" as const, cluster: "dev", namespace: "default" };
    h.setKube({ listeners: [svc], clusters: [] });
    await h.catalog.refreshClusters();
    expect(h.catalog.ports("kind")).toHaveLength(1);
    expect(h.catalog.ports("host")).toHaveLength(0);
    h.setKube({ listeners: [], clusters: [] });
    await h.catalog.refreshClusters();
    expect(h.catalog.history(5).events[0]).toMatchObject({ event: "closed", source: "kind", cluster: "dev" });
  });
});

describe("kill", () => {
  test("sends SIGTERM by default and SIGKILL when forced to every process on the port", async () => {
    const h = harness();
    h.setHost([hostListener(5090, "node", 900), hostListener(5090, "node", 901)]);
    await h.catalog.refreshHost();
    expect((await h.catalog.kill(5090, false)).pids).toEqual([900, 901]);
    await h.catalog.kill(5090, true);
    expect(h.kills.map((k) => k.signal)).toEqual(["SIGTERM", "SIGTERM", "SIGKILL", "SIGKILL"]);
    expect(h.catalog.history(1).events[0]?.event).toBe("killed");
  });

  test("never kills the ports-manager backend itself", async () => {
    const h = harness({ selfPid: 4242 });
    h.setHost([hostListener(4747, "bun", 4242)]);
    await h.catalog.refreshHost();
    await expect(h.catalog.kill(4747, false)).rejects.toMatchObject({ code: "invalid" });
    expect(h.kills).toEqual([]);
  });

  test("reports not found when nothing listens on the port", async () => {
    const h = harness();
    await expect(h.catalog.kill(5999, false)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("apps", () => {
  test("groups the ports of one app and lists registered apps that are not running", async () => {
    const h = harness();
    h.setHost([hostListener(5010, "node"), hostListener(5011, "node")]);
    await h.catalog.refreshHost();
    await h.catalog.register("billing", 5020);
    expect(h.catalog.apps()).toEqual([
      { app: "billing", ports: [5020], sources: ["host"], live: false },
      { app: "node", ports: [5010, 5011], sources: ["host"], live: true },
    ]);
    expect(() => h.catalog.app("ghost")).toThrow(DomainError);
  });
});

describe("production port", () => {
  test("when no production port is passed the registered or reserved port is the production port, so production and dev agree until told otherwise", async () => {
    const h = harness({ from: 5200, to: 5299 });
    await h.catalog.register("billing", 5250);
    const reserved = await h.catalog.nextFree("orders", null);
    expect(h.store.registryAt(5250)?.productionPort).toBe(5250);
    expect(h.store.registryAt(reserved.port)?.productionPort).toBe(reserved.port);
    expect(h.catalog.appPort("billing")).toEqual({ app: "billing", port: 5250, productionPort: 5250 });
  });

  test("a production port can be passed when registering or reserving, and set later on an entry that already exists", async () => {
    const h = harness({ from: 5300, to: 5399 });
    await h.catalog.register("billing", 5301, 8080);
    const reserved = await h.catalog.nextFree("orders", null, 9090);
    expect(h.catalog.appPort("orders")).toEqual({ app: "orders", port: reserved.port, productionPort: 9090 });
    await h.catalog.setProductionPort(5301, 443);
    expect(h.catalog.appPort("billing")).toEqual({ app: "billing", port: 5301, productionPort: 443 });
  });

  test("production ports belong to another machine, so two apps may share one and it may match a busy local port", async () => {
    const h = harness();
    h.setHost([hostListener(8080, "nginx")]);
    await h.catalog.refreshHost();
    await h.catalog.register("billing", 5401, 8080);
    await h.catalog.register("orders", 5402, 8080);
    expect(h.catalog.registry().map((r) => r.productionPort)).toEqual([8080, 8080]);
  });

  test("registering the same port again without a production port keeps the one that was set instead of silently dropping it", async () => {
    const h = harness();
    await h.catalog.register("billing", 5410, 8443);
    await h.catalog.register("billing", 5410);
    expect(h.catalog.appPort("billing").productionPort).toBe(8443);
  });

  test("setting the production port of a port nobody registered is refused", async () => {
    const h = harness();
    await expect(h.catalog.setProductionPort(5999, 80)).rejects.toMatchObject({ code: "not_found" });
  });

  test("an app that only runs uses its live port for both, and a registered port wins over a live one", async () => {
    const h = harness();
    h.setHost([hostListener(5502, "vite"), hostListener(5501, "vite"), hostListener(5600, "billing")]);
    await h.catalog.refreshHost();
    expect(h.catalog.appPort("vite")).toEqual({ app: "vite", port: 5501, productionPort: 5501 });
    await h.catalog.register("billing", 5500, 8080);
    expect(h.catalog.appPort("billing")).toEqual({ app: "billing", port: 5500, productionPort: 8080 });
    expect(() => h.catalog.appPort("ghost")).toThrow(DomainError);
  });

  test("auto-registry claims the used port as the production port of the running app", async () => {
    const h = harness();
    await h.catalog.setMode("auto-registry");
    h.setHost([hostListener(5700, "redis")]);
    await h.catalog.refreshHost();
    expect(h.catalog.registry()[0]).toMatchObject({ port: 5700, productionPort: 5700, kind: "auto" });
  });

  test("a catalog written before production ports existed is upgraded in place and its entries default to their own port", () => {
    const db = new Database(":memory:", { strict: true });
    db.exec("CREATE TABLE registry (port INTEGER PRIMARY KEY, app TEXT NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL)");
    db.exec("INSERT INTO registry VALUES (5800, 'legacy', 'manual', '2025-01-01T00:00:00.000Z')");
    const store = openStore(db);
    expect(store.registry()).toEqual([{ port: 5800, app: "legacy", kind: "manual", productionPort: 5800, createdAt: "2025-01-01T00:00:00.000Z" }]);
  });
});
