import { describe, expect, test } from "bun:test";
import { ContractError, parseOptionalPort } from "../../contract/parse";
import type { Listener } from "../../contract/types";
import { HARBOR, harborRects } from "../src/components/harbor";
import { canKill, countBySource, filterByText, filterListeners } from "../src/features/catalog/filter";
import { dockedOn, hidePanel, loadPanels, restorePanel, sideOf } from "../src/features/panels/state";

const l = (over: Partial<Listener>): Listener => ({ port: 3000, protocol: "tcp", address: "*", pid: 1, process: "node", app: "shop", source: "host", cluster: null, namespace: null, ...over });

describe("tab search", () => {
  const apps = [
    { app: "billing", ports: [8080], cluster: null },
    { app: "storefront", ports: [3000], cluster: "dev" },
  ];
  const fields = (a: (typeof apps)[number]) => [a.app, ...a.ports, a.cluster];

  test("a port typed as text finds the row that owns it, because people search registry and history by port number", () => {
    expect(filterByText(apps, "808", fields).map((a) => a.app)).toEqual(["billing"]);
  });

  test("search ignores case and surrounding spaces so a pasted name still matches", () => {
    expect(filterByText(apps, "  STORE ", fields).map((a) => a.app)).toEqual(["storefront"]);
  });

  test("null fields never match the text null, so rows without a cluster are not found by typing null", () => {
    expect(filterByText(apps, "null", fields)).toEqual([]);
  });

  test("an empty query keeps every row, so clearing the box restores the full list", () => {
    expect(filterByText(apps, "", fields)).toBe(apps);
  });
});

describe("port filtering", () => {
  const list = [l({}), l({ port: 30080, app: "web", source: "kind", cluster: "dev", namespace: "shop", pid: null, process: "svc/NodePort" }), l({ port: 5432, app: "postgres", process: "postgres" })];

  test("search matches cluster and namespace so kind services are findable by where they run", () => {
    expect(filterListeners(list, "dev", "all").map((x) => x.port)).toEqual([30080]);
    expect(filterListeners(list, "SHOP", "all").map((x) => x.port)).toEqual([3000, 30080]);
  });

  test("source filter and counts agree", () => {
    expect(filterListeners(list, "", "host")).toHaveLength(countBySource(list).host);
    expect(countBySource(list)).toEqual({ all: 3, host: 2, kind: 1, minikube: 0 });
  });

  test("only host processes with a pid can be killed, never cluster services", () => {
    expect(list.map(canKill)).toEqual([true, false, true]);
  });
});

describe("panel docking", () => {
  test("a panel docks to the side its center is on", () => {
    expect(sideOf(100, 800)).toBe("left");
    expect(sideOf(500, 800)).toBe("right");
  });

  test("hidden panels stack in the order they were hidden and restore removes only that one", () => {
    let s = hidePanel({}, { id: "a", title: "A", side: "left" });
    s = hidePanel(s, { id: "b", title: "B", side: "left" });
    s = hidePanel(s, { id: "c", title: "C", side: "right" });
    expect(dockedOn(s, "left").map((d) => d.id)).toEqual(["a", "b"]);
    s = restorePanel(s, "a");
    expect(dockedOn(s, "left").map((d) => d.id)).toEqual(["b"]);
    expect(dockedOn(s, "right").map((d) => d.id)).toEqual(["c"]);
  });

  test("restores hidden state from storage and ignores garbage", () => {
    const saved = JSON.stringify(hidePanel({}, { id: "x", title: "X", side: "right" }));
    expect(Object.keys(loadPanels(saved))).toEqual(["x"]);
    expect(loadPanels("not json")).toEqual({});
    expect(loadPanels(JSON.stringify({ y: { id: 1 } }))).toEqual({});
  });
});

describe("production port field", () => {
  test("an empty field means no production port, so the backend uses the port itself, never port 0", () => {
    expect(parseOptionalPort("")).toBeNull();
    expect(parseOptionalPort("   ")).toBeNull();
    expect(parseOptionalPort("8080")).toBe(8080);
    expect(() => parseOptionalPort("0")).toThrow(ContractError);
    expect(() => parseOptionalPort("http")).toThrow(ContractError);
  });
});

describe("harbor header", () => {
  test("cranes, ship and lighthouse stay below the brand and buttons at every window width, so the header stays readable", () => {
    for (const width of [90, 130, 200, 427, 640]) {
      const ground = harborRects(width).filter((r) => r.layer === "ground");
      expect(ground.length).toBeGreaterThan(0);
      expect(Math.min(...ground.map((r) => r.y))).toBeGreaterThanOrEqual(HARBOR.controlsRows);
      expect(Math.max(...ground.map((r) => r.y + r.h))).toBeLessThanOrEqual(HARBOR.rows);
    }
  });
});
