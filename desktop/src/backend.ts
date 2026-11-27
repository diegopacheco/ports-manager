import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export type BootStep = "backend" | "api" | "scan" | "ui";
export type BootReport = (step: BootStep, state: "loading" | "ready" | "failed", detail: string) => void;

export type Backend = { readonly url: string; readonly stop: () => void };

const PATHS = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"];

async function json(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function waitFor(check: () => Promise<boolean>, tries: number): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    if (await check().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const scanned = (v: unknown) => typeof v === "object" && v !== null && "scannedAt" in v && v.scannedAt !== null;

export async function startBackend(resources: string, port: number, report: BootReport): Promise<Backend> {
  const url = `http://127.0.0.1:${port}`;
  const health = () => json(`${url}/v1/health`);
  let child: ChildProcess | null = null;
  report("backend", "loading", "looking for a running backend");
  const running = await health().then(() => true).catch(() => false);
  if (running) {
    report("backend", "ready", "reusing the backend already running");
  } else {
    const bin = join(resources, "ports-manager-api");
    if (!existsSync(bin)) {
      report("backend", "failed", `missing ${bin}`);
      throw new Error(`backend binary not found at ${bin}`);
    }
    child = spawn(bin, [], {
      env: { ...process.env, PM_PORT: String(port), PM_UI_DIR: join(resources, "ui"), PATH: [...PATHS, process.env["PATH"] ?? ""].join(":") },
      stdio: "ignore",
    });
    report("backend", "ready", `started pid ${child.pid}`);
  }
  report("api", "loading", url);
  if (!(await waitFor(() => health().then(() => true), 40))) {
    report("api", "failed", "api did not answer in 20s");
    throw new Error("api did not start");
  }
  report("api", "ready", url);
  report("scan", "loading", "scanning host ports");
  await waitFor(() => health().then(scanned), 20);
  report("scan", "ready", "host ports scanned");
  report("ui", "loading", "opening the catalog");
  const owned = child;
  return {
    url,
    stop: () => {
      if (owned !== null && owned.exitCode === null) owned.kill("SIGTERM");
    },
  };
}
