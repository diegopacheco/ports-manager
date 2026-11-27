import { homedir } from "node:os";
import { basename } from "node:path";
import type { Listener } from "../../../contract/types";
import type { CommandRunner } from "./command";

export const LSOF = ["lsof", "-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pcn", "+c", "0"] as const;

function splitAddress(name: string): { address: string; port: number } | null {
  const idx = name.lastIndexOf(":");
  if (idx < 0) return null;
  const port = Number(name.slice(idx + 1));
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { address: name.slice(0, idx), port };
}

export function parseLsof(output: string): readonly Listener[] {
  const seen = new Map<string, Listener>();
  let pid: number | null = null;
  let process = "";
  for (const line of output.split("\n")) {
    const tag = line[0];
    const value = line.slice(1);
    if (tag === "p") {
      pid = Number(value);
      process = "";
    } else if (tag === "c") {
      process = value;
    } else if (tag === "n") {
      const parsed = splitAddress(value);
      if (parsed === null) continue;
      const key = `${pid}:${parsed.port}`;
      if (seen.has(key)) continue;
      seen.set(key, {
        port: parsed.port,
        protocol: "tcp",
        address: parsed.address,
        pid,
        process,
        app: process,
        source: "host",
        cluster: null,
        namespace: null,
      });
    }
  }
  return [...seen.values()].sort((a, b) => a.port - b.port);
}

const RUNTIMES = ["node", "bun", "deno", "java", "python", "ruby", "php", "dotnet", "beam.smp", "uvicorn", "gunicorn", "go"] as const;

export function isRuntime(process: string): boolean {
  const name = process.toLowerCase();
  return RUNTIMES.some((r) => name === r || (r === "python" && name.startsWith("python")));
}

export function parseCwd(output: string): ReadonlyMap<number, string> {
  const result = new Map<number, string>();
  let pid: number | null = null;
  for (const line of output.split("\n")) {
    if (line.startsWith("p")) pid = Number(line.slice(1));
    else if (line.startsWith("n") && pid !== null) result.set(pid, line.slice(1));
  }
  return result;
}

export function nameByCwd(listeners: readonly Listener[], cwd: ReadonlyMap<number, string>, home: string): readonly Listener[] {
  return listeners.map((l) => {
    const dir = l.pid === null || !isRuntime(l.process) ? undefined : cwd.get(l.pid);
    if (dir === undefined || dir === "/" || dir === home) return l;
    return { ...l, app: basename(dir) };
  });
}

export type HostScanner = { readonly scan: () => Promise<readonly Listener[]> };

export function createHostScanner(runner: CommandRunner, home: string = homedir()): HostScanner {
  return {
    scan: async () => {
      const res = await runner.run(LSOF, 5000);
      if (res.code !== 0 && (res.code !== 1 || res.stdout.trim() !== "")) throw new Error(`lsof failed: ${res.stderr.trim()}`);
      const listeners = parseLsof(res.stdout);
      const pids = [...new Set(listeners.filter((l) => isRuntime(l.process)).flatMap((l) => (l.pid === null ? [] : [l.pid])))];
      if (pids.length === 0) return listeners;
      const cwd = await runner.run(["lsof", "-a", "-d", "cwd", "-F", "pn", "-p", pids.join(",")], 5000);
      return nameByCwd(listeners, parseCwd(cwd.stdout), home);
    },
  };
}
