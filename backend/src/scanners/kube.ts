import { isObj } from "../../../contract/parse";
import type { ClusterStatus, Listener } from "../../../contract/types";
import type { CommandRunner } from "./command";

export type KubeContext = { readonly context: string; readonly name: string; readonly source: "kind" | "minikube" };

const MINIKUBE_PROVIDER = "minikube.sigs.k8s.io";

function records(v: unknown): readonly Readonly<Record<string, unknown>>[] {
  return Array.isArray(v) ? v.filter(isObj) : [];
}

function text(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

function isMinikubeCluster(config: Readonly<Record<string, unknown>>, clusterName: string | null): boolean {
  const cluster = records(config["clusters"]).find((c) => c["name"] === clusterName);
  const body = cluster && isObj(cluster["cluster"]) ? cluster["cluster"] : null;
  if (body === null) return false;
  return records(body["extensions"]).some((ext) => isObj(ext["extension"]) && ext["extension"]["provider"] === MINIKUBE_PROVIDER);
}

export function parseContexts(config: unknown): readonly KubeContext[] {
  if (!isObj(config)) return [];
  const result: KubeContext[] = [];
  for (const entry of records(config["contexts"])) {
    const context = text(entry["name"]);
    if (context === null) continue;
    const clusterName = isObj(entry["context"]) ? text(entry["context"]["cluster"]) : null;
    if (context.startsWith("kind-")) result.push({ context, name: context.slice(5), source: "kind" });
    else if (context === "minikube" || isMinikubeCluster(config, clusterName)) result.push({ context, name: context, source: "minikube" });
  }
  return result;
}

export function parseServices(list: unknown, ctx: KubeContext): readonly Listener[] {
  if (!isObj(list)) return [];
  const result: Listener[] = [];
  for (const svc of records(list["items"])) {
    const meta = isObj(svc["metadata"]) ? svc["metadata"] : {};
    const spec = isObj(svc["spec"]) ? svc["spec"] : {};
    const name = text(meta["name"]) ?? "unknown";
    const type = text(spec["type"]) ?? "ClusterIP";
    for (const p of records(spec["ports"])) {
      const port = typeof p["nodePort"] === "number" ? p["nodePort"] : p["port"];
      if (typeof port !== "number") continue;
      result.push({
        port,
        protocol: "tcp",
        address: text(spec["clusterIP"]) ?? "-",
        pid: null,
        process: `svc/${type}`,
        app: name,
        source: ctx.source,
        cluster: ctx.name,
        namespace: text(meta["namespace"]),
      });
    }
  }
  return result;
}

export type KubeScan = { readonly listeners: readonly Listener[]; readonly clusters: readonly ClusterStatus[] };
export type KubeScanner = { readonly scan: () => Promise<KubeScan> };

function firstLine(s: string): string {
  return s.trim().split("\n").pop()?.slice(0, 200) ?? "";
}

export function createKubeScanner(runner: CommandRunner): KubeScanner {
  const scanContext = async (ctx: KubeContext): Promise<KubeScan> => {
    const res = await runner.run(["kubectl", "--context", ctx.context, "get", "svc", "-A", "-o", "json", "--request-timeout=2s"], 4000);
    if (res.code !== 0) {
      return { listeners: [], clusters: [{ name: ctx.name, source: ctx.source, context: ctx.context, reachable: false, services: 0, error: firstLine(res.stderr) || "unreachable" }] };
    }
    const listeners = parseServices(JSON.parse(res.stdout), ctx);
    return { listeners, clusters: [{ name: ctx.name, source: ctx.source, context: ctx.context, reachable: true, services: listeners.length, error: null }] };
  };
  return {
    scan: async () => {
      const cfg = await runner.run(["kubectl", "config", "view", "-o", "json"], 4000);
      if (cfg.code !== 0) return { listeners: [], clusters: [] };
      const results = await Promise.all(parseContexts(JSON.parse(cfg.stdout)).map(scanContext));
      return { listeners: results.flatMap((r) => r.listeners), clusters: results.flatMap((r) => r.clusters) };
    },
  };
}
