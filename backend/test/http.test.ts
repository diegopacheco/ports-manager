import { describe, expect, test } from "bun:test";
import { createContainerService } from "../src/containers/service";
import { openContainerStore } from "../src/containers/store";
import { openDatabase } from "../src/db";
import { createHandler } from "../src/http/router";
import { silentLogger } from "../src/logger";
import { harness, hostListener } from "./fakes";

const noStatics = async () => null;

async function call(h: ReturnType<typeof harness>, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const containers = createContainerService({ engines: { scan: async () => [], inspect: async () => null, stop: async () => {}, removeImage: async () => {} }, store: openContainerStore(openDatabase(":memory:")), clock: { now: () => "t" }, logger: silentLogger });
  const handler = createHandler(h.catalog, containers, silentLogger, noStatics);
  return handler(new Request(`http://x${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }));
}

describe("http api", () => {
  test("serves TSV that every SDK parses without a JSON library, with - for empty values", async () => {
    const h = harness();
    h.setHost([hostListener(5000, "node", 9)]);
    await h.catalog.refreshHost();
    const res = await call(h, "GET", "/v1/ports?format=tsv");
    expect(await res.text()).toBe("5000\ttcp\t*\t9\tnode\tnode\thost\t-\t-\n");
  });

  test("next free port reserves and answers in TSV", async () => {
    const h = harness({ from: 5500, to: 5600 });
    const res = await call(h, "POST", "/v1/ports/next?format=tsv", { app: "billing" });
    expect(await res.text()).toBe("5500\tbilling\n");
  });

  test("maps a registry conflict to 409 and echoes the correlation id", async () => {
    const h = harness();
    await call(h, "POST", "/v1/registry", { app: "a", port: 5001 });
    const res = await call(h, "POST", "/v1/registry", { app: "b", port: 5001 }, { "X-Correlation-Id": "abc" });
    expect(res.status).toBe(409);
    expect(res.headers.get("X-Correlation-Id")).toBe("abc");
  });

  test("rejects invalid input with 400 instead of guessing", async () => {
    const h = harness();
    expect((await call(h, "GET", "/v1/ports/70000")).status).toBe(400);
    expect((await call(h, "PUT", "/v1/mode", { mode: "chaos" })).status).toBe(400);
    expect((await call(h, "POST", "/v1/ports/next", { app: "bad name!" })).status).toBe(400);
  });

  test("kill endpoint only forces SIGKILL when asked", async () => {
    const h = harness();
    h.setHost([hostListener(5002, "node", 50)]);
    await h.catalog.refreshHost();
    const res = await call(h, "POST", "/v1/ports/5002/kill", { force: true });
    expect(await res.json()).toEqual({ port: 5002, pids: [50], signal: "SIGKILL" });
  });
});
