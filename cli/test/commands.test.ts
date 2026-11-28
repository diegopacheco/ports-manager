import { describe, expect, test } from "bun:test";
import type { Listener, PortInfo } from "../../contract/types";
import { ApiError, BackendDown, type Api } from "../src/api";
import { run, type Io } from "../src/commands";
import { isProduction, PRODUCTION_VARS } from "../src/env";

const listener: Listener = { port: 3000, protocol: "tcp", address: "*", pid: 77, process: "node", app: "shop", source: "host", cluster: null, namespace: null };
const info: PortInfo = { port: 3000, free: false, live: [listener], registry: null, sightings: [] };

function fakeApi(over: Partial<Api> = {}): { api: Api; killed: { port: number; force: boolean }[] } {
  const killed: { port: number; force: boolean }[] = [];
  const fail = () => Promise.reject(new Error("not used"));
  const api: Api = {
    health: fail, ports: async () => [listener], port: async () => info, apps: fail, app: fail, project: fail,
    next: async (app) => ({ port: 3001, app }), register: fail, release: fail, setProductionPort: fail,
    appPort: async (app) => ({ app, port: 3001, productionPort: 8080 }),
    kill: async (port, force) => {
      killed.push({ port, force });
      return { port, pids: [77], signal: force ? "SIGKILL" : "SIGTERM" };
    },
    history: fail, registry: fail, clusters: fail, mode: async () => "discovery", setMode: async (m) => m, scan: fail,
    containers: fail, container: fail, containerHistory: fail,
    stopContainer: async (engine, id) => {
      killed.push({ port: -1, force: false });
      return { engine, id, name: id, image: "x", state: "exited", status: "", running: false, ports: [], createdAt: "" };
    },
    deleteImage: async () => {
      killed.push({ port: -2, force: true });
    },
    ...over,
  };
  return { api, killed };
}

function io(answer: boolean, env: Record<string, string> = {}): Io & { lines: string[]; errors: string[]; asked: string[] } {
  const lines: string[] = [];
  const errors: string[] = [];
  const asked: string[] = [];
  return { lines, errors, asked, env, out: (s) => lines.push(s), err: (s) => errors.push(s), confirm: async (q) => (asked.push(q), answer) };
}

describe("kill", () => {
  test("asks before killing and does nothing when the user says no", async () => {
    const { api, killed } = fakeApi();
    const t = io(false);
    expect(await run(["kill", "3000"], api, t)).toBe(1);
    expect(t.asked[0]).toContain("shop (pid 77)");
    expect(killed).toEqual([]);
  });

  test("kills after the user confirms, and --force sends SIGKILL", async () => {
    const { api, killed } = fakeApi();
    expect(await run(["kill", "3000", "--force"], api, io(true))).toBe(0);
    expect(killed).toEqual([{ port: 3000, force: true }]);
  });

  test("--yes skips the question for scripts and agents", async () => {
    const { api, killed } = fakeApi();
    const t = io(false);
    expect(await run(["kill", "3000", "--yes"], api, t)).toBe(0);
    expect(t.asked).toEqual([]);
    expect(killed).toHaveLength(1);
  });
});

describe("containers", () => {
  test("stopping a container and deleting an image both ask first", async () => {
    const { api, killed } = fakeApi();
    const t = io(false);
    expect(await run(["container-stop", "podman", "pg"], api, t)).toBe(1);
    expect(await run(["image-rm", "podman", "postgres:17"], api, t)).toBe(1);
    expect(t.asked).toHaveLength(2);
    expect(killed).toEqual([]);
    expect(await run(["image-rm", "podman", "postgres:17", "--yes"], api, io(false))).toBe(0);
    expect(killed).toEqual([{ port: -2, force: true }]);
  });

  test("rejects an engine that is not podman or docker", async () => {
    expect(await run(["container-stop", "rkt", "pg", "--yes"], fakeApi().api, io(true))).toBe(2);
  });
});

describe("exit codes", () => {
  test("next prints only the port so shells can use $(pmctl next app)", async () => {
    const t = io(true);
    expect(await run(["next", "billing"], fakeApi().api, t)).toBe(0);
    expect(t.lines).toEqual(["3001"]);
  });

  test("usage errors exit 2, api errors 1, backend down 3", async () => {
    expect(await run(["port", "99999"], fakeApi().api, io(true))).toBe(2);
    expect(await run(["bogus"], fakeApi().api, io(true))).toBe(2);
    expect(await run(["ports"], fakeApi({ ports: () => Promise.reject(new ApiError(500, "x")) }).api, io(true))).toBe(1);
    expect(await run(["ports"], fakeApi({ ports: () => Promise.reject(new BackendDown("down")) }).api, io(true))).toBe(3);
  });

  test("--json prints machine readable output", async () => {
    const t = io(true);
    await run(["ports", "--json"], fakeApi().api, t);
    expect(JSON.parse(t.lines[0] ?? "")).toEqual([listener]);
  });
});

describe("production port", () => {
  test("resolve prints the normal port when no production environment is detected", async () => {
    const t = io(true, { ENV: "staging", NODE_ENV: "development" });
    expect(await run(["resolve", "billing"], fakeApi().api, t)).toBe(0);
    expect(t.lines).toEqual(["3001"]);
  });

  test("resolve prints the production port when any supported variable says prod or production, in any case", async () => {
    for (const name of PRODUCTION_VARS) {
      for (const value of ["prod", "production", " PRODUCTION "]) {
        const t = io(true, { [name]: value });
        expect(await run(["resolve", "billing"], fakeApi().api, t)).toBe(0);
        expect(t.lines).toEqual(["8080"]);
      }
    }
  });

  test("values that only look like production do not switch ports", () => {
    expect(isProduction({ ENV: "preprod" })).toBe(false);
    expect(isProduction({ ENV: "production-like" })).toBe(false);
    expect(isProduction({ PROD: "true" })).toBe(false);
    expect(isProduction({})).toBe(false);
  });

  test("--prod-port is passed to next and register, and left out when not given so the backend defaults it to the port", async () => {
    const calls: unknown[] = [];
    const { api } = fakeApi({
      next: async (app, _from, _to, productionPort) => (calls.push(["next", productionPort]), { port: 3001, app }),
      register: async (app, port, productionPort) => (calls.push(["register", productionPort]), { app, port, kind: "manual", productionPort: productionPort ?? port, createdAt: "t" }),
    });
    await run(["next", "billing", "--prod-port", "8080"], api, io(true));
    await run(["next", "billing"], api, io(true));
    await run(["register", "orders", "3005", "--prod-port=9090"], api, io(true));
    expect(calls).toEqual([["next", 8080], ["next", null], ["register", 9090]]);
  });

  test("prod-port sets the production port of a registered port and rejects an invalid one with a usage error", async () => {
    const set: number[][] = [];
    const { api } = fakeApi({ setProductionPort: async (port, productionPort) => (set.push([port, productionPort]), { app: "a", port, kind: "manual", productionPort, createdAt: "t" }) });
    const t = io(true);
    expect(await run(["prod-port", "3005", "443"], api, t)).toBe(0);
    expect(t.lines).toEqual(["production port of 3005 (a) is 443"]);
    expect(await run(["prod-port", "3005", "70000"], api, io(true))).toBe(2);
    expect(await run(["next", "billing", "--prod-port", "0"], api, io(true))).toBe(2);
    expect(set).toEqual([[3005, 443]]);
  });
});
