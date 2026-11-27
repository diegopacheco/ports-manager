export class ParseError extends Error {}

export class PortsManagerError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`HTTP ${status}: ${body}`);
    this.status = status;
    this.body = body;
  }
}

export type Source = "host" | "kind" | "minikube";

export type PortEntry = {
  readonly port: number;
  readonly protocol: string;
  readonly address: string;
  readonly pid: number | null;
  readonly process: string;
  readonly app: string;
  readonly source: Source;
  readonly cluster: string | null;
  readonly namespace: string | null;
};

export type Reservation = { readonly port: number; readonly app: string };

export type AppPort = { readonly port: number; readonly productionPort: number; readonly app: string };

export const PRODUCTION_VARS: readonly string[] = ["ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV"];

const PRODUCTION_VALUES: readonly string[] = ["prod", "production"];

export function isProduction(env: Readonly<Record<string, string | undefined>>): boolean {
  return PRODUCTION_VARS.some((name) => PRODUCTION_VALUES.includes(env[name]?.trim().toLowerCase() ?? ""));
}

const SOURCES: readonly Source[] = ["host", "kind", "minikube"];

export function validatePort(port: number): number {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError(`port must be an integer between 1 and 65535, got ${port}`);
  }
  return port;
}

function lines(body: string): string[] {
  return body.split("\n").filter((line) => line !== "");
}

function fields(line: string, count: number): string[] {
  const f = line.split("\t");
  if (f.length !== count) throw new ParseError(`expected ${count} fields, got ${f.length}: ${JSON.stringify(line)}`);
  return f;
}

function integer(value: string, name: string): number {
  if (!/^\d+$/.test(value)) throw new ParseError(`${name} is not an integer: ${JSON.stringify(value)}`);
  return Number(value);
}

function optional(value: string): string | null {
  return value === "-" ? null : value;
}

function source(value: string): Source {
  const found = SOURCES.find((s) => s === value);
  if (found === undefined) throw new ParseError(`unknown source: ${JSON.stringify(value)}`);
  return found;
}

function parseEntry(line: string): PortEntry {
  const [port, protocol, address, pid, process, app, src, cluster, namespace] = fields(line, 9) as [string, string, string, string, string, string, string, string, string];
  return {
    port: integer(port, "port"),
    protocol,
    address,
    pid: pid === "-" ? null : integer(pid, "pid"),
    process,
    app,
    source: source(src),
    cluster: optional(cluster),
    namespace: optional(namespace),
  };
}

export function parseEntries(body: string): PortEntry[] {
  return lines(body).map(parseEntry);
}

export function parseReservation(body: string): Reservation {
  const all = lines(body);
  if (all.length !== 1) throw new ParseError(`expected one reservation line, got ${all.length}`);
  const [port, app] = fields(all[0] as string, 2) as [string, string];
  return { port: integer(port, "port"), app };
}

export function parseAppPort(body: string): AppPort {
  const all = lines(body);
  if (all.length !== 1) throw new ParseError(`expected one app port line, got ${all.length}`);
  const [port, productionPort, app] = fields(all[0] as string, 3) as [string, string, string];
  return { port: integer(port, "port"), productionPort: integer(productionPort, "production port"), app };
}
