export class ParseError extends Error {}

export class PortsManagerError extends Error {
  constructor(status, body) {
    super(`HTTP ${status}: ${body}`);
    this.status = status;
    this.body = body;
  }
}

const SOURCES = ["host", "kind", "minikube"];

export const PRODUCTION_VARS = ["ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV"];

const PRODUCTION_VALUES = ["prod", "production"];

export function isProduction(env) {
  return PRODUCTION_VARS.some((name) => PRODUCTION_VALUES.includes(env[name]?.trim().toLowerCase() ?? ""));
}

export function validatePort(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError(`port must be an integer between 1 and 65535, got ${port}`);
  }
  return port;
}

function lines(body) {
  return body.split("\n").filter((line) => line !== "");
}

function fields(line, count) {
  const f = line.split("\t");
  if (f.length !== count) throw new ParseError(`expected ${count} fields, got ${f.length}: ${JSON.stringify(line)}`);
  return f;
}

function integer(value, name) {
  if (!/^\d+$/.test(value)) throw new ParseError(`${name} is not an integer: ${JSON.stringify(value)}`);
  return Number(value);
}

function optional(value) {
  return value === "-" ? null : value;
}

function source(value) {
  const found = SOURCES.find((s) => s === value);
  if (found === undefined) throw new ParseError(`unknown source: ${JSON.stringify(value)}`);
  return found;
}

function parseEntry(line) {
  const [port, protocol, address, pid, process, app, src, cluster, namespace] = fields(line, 9);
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

export function parseEntries(body) {
  return lines(body).map(parseEntry);
}

export function parseReservation(body) {
  const all = lines(body);
  if (all.length !== 1) throw new ParseError(`expected one reservation line, got ${all.length}`);
  const [port, app] = fields(all[0], 2);
  return { port: integer(port, "port"), app };
}

export function parseAppPort(body) {
  const all = lines(body);
  if (all.length !== 1) throw new ParseError(`expected one app port line, got ${all.length}`);
  const [port, productionPort, app] = fields(all[0], 3);
  return { port: integer(port, "port"), productionPort: integer(productionPort, "production port"), app };
}
