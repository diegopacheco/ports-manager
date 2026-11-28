import { homedir } from "node:os";
import { join } from "node:path";

export type Config = {
  readonly appName: string;
  readonly host: string;
  readonly port: number;
  readonly dbPath: string;
  readonly uiDir: string | null;
  readonly projectRoots: readonly string[];
  readonly rangeFrom: number;
  readonly rangeTo: number;
  readonly hostScanMs: number;
  readonly clusterScanMs: number;
  readonly containerScanMs: number;
};

function int(env: Readonly<Record<string, string | undefined>>, name: string, fallback: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > max) throw new Error(`${name} must be an integer between 1 and ${max}`);
  return n;
}

export function loadConfig(env: Readonly<Record<string, string | undefined>> = Bun.env): Config {
  const rangeFrom = int(env, "PM_RANGE_FROM", 3000, 65535);
  const rangeTo = int(env, "PM_RANGE_TO", 9999, 65535);
  if (rangeFrom > rangeTo) throw new Error("PM_RANGE_FROM must be lower than PM_RANGE_TO");
  return {
    appName: "ports-manager",
    host: env["PM_HOST"] || "127.0.0.1",
    port: int(env, "PM_PORT", 4747, 65535),
    dbPath: env["PM_DB"] || join(homedir(), ".ports-manager", "catalog.db"),
    uiDir: env["PM_UI_DIR"] || null,
    projectRoots: (env["PM_PROJECT_ROOTS"] || join(homedir(), "git")).split(":").filter((r) => r !== ""),
    rangeFrom,
    rangeTo,
    hostScanMs: int(env, "PM_HOST_SCAN_MS", 3000, 3_600_000),
    clusterScanMs: int(env, "PM_CLUSTER_SCAN_MS", 15000, 3_600_000),
    containerScanMs: int(env, "PM_CONTAINER_SCAN_MS", 5000, 3_600_000),
  };
}
