import { describe, expect, test } from "bun:test";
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
