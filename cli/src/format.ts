import type { Container, ContainerEvent, ContainerSighting } from "../../contract/types";
import type { AppSummary, ClusterStatus, HistoryEvent, Listener, RegistryEntry, Sighting } from "../../contract/types";

type Cell = string | number | null;

export function table(headers: readonly string[], rows: readonly (readonly Cell[])[]): string {
  if (rows.length === 0) return "(none)";
  const text = rows.map((r) => r.map((c) => (c === null || c === "" ? "-" : String(c))));
  const widths = headers.map((h, i) => Math.max(h.length, ...text.map((r) => (r[i] ?? "").length)));
  const line = (cells: readonly string[]) => cells.map((c, i) => c.padEnd(widths[i] ?? 0)).join("  ").trimEnd();
  return [line(headers), ...text.map(line)].join("\n");
}

export const listenersTable = (list: readonly Listener[]) =>
  table(["PORT", "APP", "PROCESS", "PID", "ADDRESS", "SOURCE", "CLUSTER", "NAMESPACE"], list.map((l) => [l.port, l.app, l.process, l.pid, l.address, l.source, l.cluster, l.namespace]));

export const appsTable = (list: readonly AppSummary[]) =>
  table(["APP", "PORTS", "SOURCES", "STATUS"], list.map((a) => [a.app, a.ports.join(","), a.sources.join(","), a.live ? "running" : "stopped"]));

export const registryTable = (list: readonly RegistryEntry[]) =>
  table(["PORT", "APP", "KIND", "PROD PORT", "SINCE"], list.map((r) => [r.port, r.app, r.kind, r.productionPort, r.createdAt]));

export const eventsTable = (list: readonly HistoryEvent[]) =>
  table(["AT", "EVENT", "PORT", "APP", "SOURCE", "CLUSTER"], list.map((e) => [e.at, e.event, e.port, e.app, e.source, e.cluster]));

export const sightingsTable = (list: readonly Sighting[]) =>
  table(["PORT", "APP", "SOURCE", "CLUSTER", "FIRST SEEN", "LAST SEEN", "STATUS"], list.map((s) => [s.port, s.app, s.source, s.cluster, s.firstSeen, s.lastSeen, s.live ? "live" : "gone"]));

export const containersTable = (list: readonly Container[]) =>
  table(["ENGINE", "ID", "NAME", "IMAGE", "STATE", "PORTS", "STATUS"], list.map((c) => [c.engine, c.id, c.name, c.image, c.state, c.ports.map((p) => `${p.hostPort}->${p.containerPort}/${p.protocol}`).join(","), c.status]));

export const containerEventsTable = (list: readonly ContainerEvent[]) =>
  table(["AT", "EVENT", "ENGINE", "ID", "NAME", "IMAGE"], list.map((e) => [e.at, e.event, e.engine, e.containerId, e.name, e.image]));

export const containerSightingsTable = (list: readonly ContainerSighting[]) =>
  table(["ENGINE", "ID", "NAME", "IMAGE", "STATE", "FIRST SEEN", "LAST SEEN", "STATUS"], list.map((s) => [s.engine, s.containerId, s.name, s.image, s.state, s.firstSeen, s.lastSeen, s.present ? "present" : "gone"]));

export const clustersTable = (list: readonly ClusterStatus[]) =>
  table(["CLUSTER", "SOURCE", "CONTEXT", "STATUS", "SERVICES", "ERROR"], list.map((c) => [c.name, c.source, c.context, c.reachable ? "up" : "down", c.services, c.error]));
