import { describe, expect, test } from "bun:test";
import type { Container, Engine } from "../../contract/types";
import { EngineError, parseDocker, parseDockerPorts, parsePodman, type ContainerEngines } from "../src/containers/engine";
import { createContainerService } from "../src/containers/service";
import { openContainerStore } from "../src/containers/store";
import { openDatabase } from "../src/db";
import { createHandler } from "../src/http/router";
import { silentLogger } from "../src/logger";
import { harness } from "./fakes";

const ctr = (over: Partial<Container>): Container => ({ engine: "podman", id: "abc123", name: "pg", image: "postgres:17", state: "running", status: "Up", running: true, ports: [], createdAt: "", ...over });

function setup() {
  let list: readonly Container[] = [];
  const calls: string[] = [];
  let rmiFails = false;
  let down = false;
  const engines: ContainerEngines = {
    scan: async () => [{ status: { engine: "podman", available: !down, error: down ? "machine stopped" : null }, containers: down ? [] : list }],
    inspect: async (_e: Engine, id: string) => ({ Id: id }),
    stop: async (_e, id) => {
      calls.push(`stop ${id}`);
      list = list.map((c) => (c.id === id ? { ...c, state: "exited", running: false } : c));
    },
    removeImage: async (_e, image, force) => {
      if (rmiFails) throw new EngineError("image is in use by a container");
      calls.push(`rmi ${image} ${force}`);
    },
  };
  let t = 0;
  const service = createContainerService({ engines, store: openContainerStore(openDatabase(":memory:")), clock: { now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, t++)).toISOString() }, logger: silentLogger });
  return { service, calls, set: (l: readonly Container[]) => (list = l), failRmi: () => (rmiFails = true), goDown: () => (down = true) };
}

describe("container parsing", () => {
  test("podman json gives short ids, the first name and expands port ranges", () => {
    const json = JSON.stringify([{ Id: "6a86f940f7def57dff", Names: ["web"], Image: "nginx", State: "running", Status: "Up 3m", Created: 1700000000, Ports: [{ host_ip: "", container_port: 80, host_port: 8080, range: 2, protocol: "tcp" }] }]);
    const [c] = parsePodman(json);
    expect(c).toMatchObject({ id: "6a86f940f7de", name: "web", running: true, createdAt: "2023-11-14T22:13:20.000Z" });
    expect(c?.ports.map((p) => `${p.hostPort}->${p.containerPort}`)).toEqual(["8080->80", "8081->81"]);
  });

  test("docker json lines and its port strings", () => {
    const line = JSON.stringify({ ID: "0123456789abcdef", Names: "api,alias", Image: "api:1", State: "exited", Status: "Exited (0)", Ports: "0.0.0.0:3000->3000/tcp, :::3000->3000/tcp", CreatedAt: "2026-01-02 03:04:05 +0000 UTC" });
    const [c] = parseDocker(line + "\n");
    expect(c).toMatchObject({ id: "0123456789ab", name: "api", running: false });
    expect(parseDockerPorts("127.0.0.1:5432->5432/tcp").map((p) => p.hostIp)).toEqual(["127.0.0.1"]);
  });
});

describe("container history", () => {
  test("records start, stop and removal so you can see what ran even after it is gone", async () => {
    const h = setup();
    h.set([ctr({})]);
    await h.service.refresh();
    h.set([ctr({ state: "exited", running: false })]);
    await h.service.refresh();
    h.set([]);
    await h.service.refresh();
    const hist = h.service.history(10);
    expect(hist.events.map((e) => e.event)).toEqual(["removed", "stopped", "started"]);
    expect(hist.containers[0]).toMatchObject({ name: "pg", present: false });
  });

  test("an engine that is down does not mark its containers as removed", async () => {
    const h = setup();
    h.set([ctr({})]);
    await h.service.refresh();
    h.goDown();
    await h.service.refresh();
    expect(h.service.history(10).events.map((e) => e.event)).toEqual(["started"]);
    expect(h.service.list().engines[0]).toMatchObject({ available: false, error: "machine stopped" });
  });
});

describe("container actions", () => {
  test("stop only targets containers the scan knows about", async () => {
    const h = setup();
    h.set([ctr({})]);
    await h.service.refresh();
    await h.service.stop("podman", "pg");
    expect(h.calls).toEqual(["stop abc123"]);
    expect(h.service.history(5).events.map((e) => e.event)).toContain("stop-requested");
    await expect(h.service.stop("podman", "nope")).rejects.toMatchObject({ code: "not_found" });
  });

  test("a failing image delete surfaces as a conflict with the engine message", async () => {
    const h = setup();
    h.failRmi();
    await expect(h.service.removeImage("podman", "postgres:17", false)).rejects.toMatchObject({ code: "conflict", message: "image is in use by a container" });
  });

  test("http rejects image refs that could be read as command flags", async () => {
    const h = setup();
    const handler = createHandler(harness().catalog, h.service, { project: async () => { throw new Error("unused"); } }, silentLogger, async () => null);
    const res = await handler(new Request("http://x/v1/images/podman/delete", { method: "POST", body: JSON.stringify({ image: "--all" }) }));
    expect(res.status).toBe(400);
    expect(h.calls).toEqual([]);
    const bad = await handler(new Request("http://x/v1/containers/rkt/abc", { method: "GET" }));
    expect(bad.status).toBe(400);
  });
});
