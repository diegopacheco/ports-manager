import { describe, expect, test } from "bun:test";
import { nameByCwd, parseCwd, parseLsof } from "../src/scanners/host";
import { parseContexts, parseServices } from "../src/scanners/kube";

describe("lsof parsing", () => {
  test("reads pid, full process name and port, and dedupes the IPv4 and IPv6 sockets of one process", () => {
    const out = ["p501", "cGoogle Chrome Helper", "f30", "n127.0.0.1:9222", "p77", "cnode", "f20", "n*:3000", "f21", "n[::1]:3000", "f22", "n*:bad"].join("\n");
    expect(parseLsof(out).map((l) => [l.port, l.pid, l.process, l.address])).toEqual([
      [3000, 77, "node", "*"],
      [9222, 501, "Google Chrome Helper", "127.0.0.1"],
    ]);
  });
});

describe("app naming", () => {
  test("names generic runtimes after their project folder so five node processes are not all called node", () => {
    const listeners = parseLsof(["p10", "cnode", "n*:3000", "p11", "cnode", "n*:3001", "p12", "cpostgres", "n*:5432", "p13", "cpython3.15", "n*:8000"].join("\n"));
    const cwd = parseCwd(["p10", "fcwd", "n/work/shop-api", "p11", "fcwd", "n/home/me", "p12", "fcwd", "n/var/db", "p13", "fcwd", "n/work/ml"].join("\n"));
    expect(nameByCwd(listeners, cwd, "/home/me").map((l) => l.app)).toEqual(["shop-api", "node", "postgres", "ml"]);
  });
});

describe("kube parsing", () => {
  const config = {
    contexts: [
      { name: "kind-dev", context: { cluster: "kind-dev" } },
      { name: "prod-eks", context: { cluster: "eks" } },
      { name: "mk2", context: { cluster: "mk2" } },
    ],
    clusters: [{ name: "mk2", cluster: { extensions: [{ name: "cluster_info", extension: { provider: "minikube.sigs.k8s.io" } }] } }],
  };

  test("only picks kind and minikube contexts so remote clusters are never scanned", () => {
    expect(parseContexts(config)).toEqual([
      { context: "kind-dev", name: "dev", source: "kind" },
      { context: "mk2", name: "mk2", source: "minikube" },
    ]);
  });

  test("uses the node port when there is one, since that is what is reachable from the machine", () => {
    const svc = { items: [{ metadata: { name: "web", namespace: "shop" }, spec: { type: "NodePort", clusterIP: "10.0.0.1", ports: [{ port: 80, nodePort: 30080 }, { port: 9090 }] } }] };
    expect(parseServices(svc, { context: "kind-dev", name: "dev", source: "kind" }).map((l) => [l.port, l.app, l.namespace, l.cluster])).toEqual([
      [30080, "web", "shop", "dev"],
      [9090, "web", "shop", "dev"],
    ]);
  });
});
