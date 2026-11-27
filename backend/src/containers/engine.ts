import { isObj } from "../../../contract/parse";
import type { Container, ContainerPort, Engine, EngineStatus } from "../../../contract/types";
import type { CommandRunner } from "../scanners/command";

type Obj = Readonly<Record<string, unknown>>;

const text = (v: unknown): string => (typeof v === "string" ? v : "");
const numeric = (v: unknown): number => (typeof v === "number" ? v : Number(v));

function podmanPort(p: Obj): ContainerPort[] {
  const range = Math.max(1, numeric(p["range"]) || 1);
  const host = numeric(p["host_port"]);
  const ctr = numeric(p["container_port"]);
  if (!Number.isInteger(host) || !Number.isInteger(ctr)) return [];
  return Array.from({ length: range }, (_, i) => ({ hostIp: text(p["host_ip"]) || "0.0.0.0", hostPort: host + i, containerPort: ctr + i, protocol: text(p["protocol"]) || "tcp" }));
}

export function parsePodman(json: string): readonly Container[] {
  const raw: unknown = JSON.parse(json || "[]");
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).map((c) => {
    const names = Array.isArray(c["Names"]) ? c["Names"] : [];
    const created = numeric(c["Created"]);
    return {
      engine: "podman",
      id: text(c["Id"]).slice(0, 12),
      name: text(names[0]),
      image: text(c["Image"]),
      state: text(c["State"]),
      status: text(c["Status"]),
      running: text(c["State"]) === "running",
      ports: (Array.isArray(c["Ports"]) ? c["Ports"] : []).filter(isObj).flatMap(podmanPort),
      createdAt: Number.isFinite(created) && created > 0 ? new Date(created * 1000).toISOString() : "",
    };
  });
}

const DOCKER_PORT = /(?:(\[?[0-9a-fA-F.:]+\]?):)?(\d+)->(\d+)\/(\w+)/g;

export function parseDockerPorts(s: string): readonly ContainerPort[] {
  return [...s.matchAll(DOCKER_PORT)].map((m) => ({ hostIp: m[1] ?? "0.0.0.0", hostPort: Number(m[2]), containerPort: Number(m[3]), protocol: m[4] ?? "tcp" }));
}

export function parseDocker(lines: string): readonly Container[] {
  return lines
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l): unknown => JSON.parse(l))
    .filter(isObj)
    .map((c) => {
      const created = new Date(text(c["CreatedAt"]).replace(/ [A-Z]+$/, ""));
      return {
        engine: "docker",
        id: text(c["ID"]).slice(0, 12),
        name: text(c["Names"]).split(",")[0] ?? "",
        image: text(c["Image"]),
        state: text(c["State"]),
        status: text(c["Status"]),
        running: text(c["State"]) === "running",
        ports: parseDockerPorts(text(c["Ports"])),
        createdAt: Number.isNaN(created.getTime()) ? "" : created.toISOString(),
      };
    });
}

export type EngineScan = { readonly status: EngineStatus; readonly containers: readonly Container[] };

export type ContainerEngines = {
  readonly scan: () => Promise<readonly EngineScan[]>;
  readonly inspect: (engine: Engine, id: string) => Promise<unknown>;
  readonly stop: (engine: Engine, id: string) => Promise<void>;
  readonly removeImage: (engine: Engine, image: string, force: boolean) => Promise<void>;
};

export class EngineError extends Error {}

const LIST: Readonly<Record<Engine, readonly string[]>> = {
  podman: ["podman", "ps", "-a", "--format", "json"],
  docker: ["docker", "ps", "-a", "--no-trunc", "--format", "{{json .}}"],
};

function lastLine(s: string): string {
  return s.trim().split("\n").pop()?.slice(0, 300) ?? "";
}

export function createContainerEngines(runner: CommandRunner): ContainerEngines {
  let dockerIsReal: boolean | null = null;
  const dockerAvailable = async () => {
    if (dockerIsReal === null) {
      const v = await runner.run(["docker", "--version"], 3000);
      dockerIsReal = v.code === 0 && !/podman/i.test(v.stdout);
    }
    return dockerIsReal;
  };
  const scanEngine = async (engine: Engine): Promise<EngineScan> => {
    const res = await runner.run(LIST[engine], 8000);
    if (res.code !== 0) return { status: { engine, available: false, error: lastLine(res.stderr) || `${engine} is not available` }, containers: [] };
    return { status: { engine, available: true, error: null }, containers: engine === "podman" ? parsePodman(res.stdout) : parseDocker(res.stdout) };
  };
  const must = async (cmd: readonly string[], timeoutMs: number) => {
    const res = await runner.run(cmd, timeoutMs);
    if (res.code !== 0) throw new EngineError(lastLine(res.stderr) || `${cmd.join(" ")} failed`);
    return res.stdout;
  };
  return {
    scan: async () => {
      const engines: Engine[] = ["podman"];
      if (await dockerAvailable()) engines.push("docker");
      return Promise.all(engines.map(scanEngine));
    },
    inspect: async (engine, id) => {
      const parsed: unknown = JSON.parse(await must([engine, "inspect", id], 8000));
      return Array.isArray(parsed) ? (parsed[0] ?? null) : parsed;
    },
    stop: async (engine, id) => {
      await must([engine, "stop", "-t", "10", id], 30000);
    },
    removeImage: async (engine, image, force) => {
      await must(force ? [engine, "rmi", "--force", image] : [engine, "rmi", image], 60000);
    },
  };
}
