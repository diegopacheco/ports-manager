import { createColumnHelper } from "@tanstack/react-table";
import type { HistoryEvent, Listener, RegistryEntry, Sighting } from "../../../../../contract/types";
import { Badge } from "../../../components/Badge";
import { features } from "../../../components/DataTable";
import { time } from "../format";

export const listenerHelper = createColumnHelper<typeof features, Listener>();

export function SourceCell({ l }: { readonly l: Pick<Listener, "source" | "cluster" | "namespace"> }) {
  return (
    <span className="source-cell">
      <Badge text={l.source} tone={l.source} />
      {l.cluster && <span className="muted">{l.namespace ? `${l.cluster}/${l.namespace}` : l.cluster}</span>}
    </span>
  );
}

export const listenerColumns = listenerHelper.columns([
  listenerHelper.accessor("port", { header: "Port", cell: (c) => <span className="mono strong">{c.getValue()}</span> }),
  listenerHelper.accessor("app", { header: "App", cell: (c) => <span className="strong">{c.getValue()}</span> }),
  listenerHelper.accessor("process", { header: "Process" }),
  listenerHelper.accessor("pid", { header: "PID", cell: (c) => <span className="mono">{c.getValue() ?? "-"}</span> }),
  listenerHelper.display({ id: "source", header: "Source", cell: (c) => <SourceCell l={c.row.original} /> }),
]);

const sightingHelper = createColumnHelper<typeof features, Sighting>();

export const sightingColumns = sightingHelper.columns([
  sightingHelper.accessor("port", { header: "Port", cell: (c) => <span className="mono strong">{c.getValue()}</span> }),
  sightingHelper.accessor("app", { header: "App" }),
  sightingHelper.display({ id: "source", header: "Source", cell: (c) => <SourceCell l={c.row.original} /> }),
  sightingHelper.accessor("firstSeen", { header: "First seen", cell: (c) => time(c.getValue()) }),
  sightingHelper.accessor("lastSeen", { header: "Last seen", cell: (c) => time(c.getValue()) }),
  sightingHelper.accessor("live", { header: "Status", cell: (c) => <Badge text={c.getValue() ? "live" : "gone"} tone={c.getValue() ? "ok" : "muted"} /> }),
]);

const eventHelper = createColumnHelper<typeof features, HistoryEvent>();

const EVENT_TONE = { opened: "ok", closed: "muted", registered: "accent", reserved: "accent", released: "muted", killed: "warn" } as const;

export const eventColumns = eventHelper.columns([
  eventHelper.accessor("at", { header: "When", cell: (c) => time(c.getValue()) }),
  eventHelper.accessor("event", { header: "Event", cell: (c) => <Badge text={c.getValue()} tone={EVENT_TONE[c.getValue()]} /> }),
  eventHelper.accessor("port", { header: "Port", cell: (c) => <span className="mono strong">{c.getValue()}</span> }),
  eventHelper.accessor("app", { header: "App" }),
  eventHelper.display({ id: "source", header: "Source", cell: (c) => <SourceCell l={{ ...c.row.original, namespace: null }} /> }),
]);

const registryHelper = createColumnHelper<typeof features, RegistryEntry>();

export const registryColumns = registryHelper.columns([
  registryHelper.accessor("port", { header: "Port", cell: (c) => <span className="mono strong">{c.getValue()}</span> }),
  registryHelper.accessor("app", { header: "App", cell: (c) => <span className="strong">{c.getValue()}</span> }),
  registryHelper.accessor("kind", { header: "Kind", cell: (c) => <Badge text={c.getValue()} tone={c.getValue() === "reserved" ? "accent" : c.getValue() === "manual" ? "ok" : "muted"} /> }),
  registryHelper.accessor("productionPort", {
    header: "Production",
    cell: (c) => <span className={c.getValue() === c.row.original.port ? "mono muted" : "mono strong"}>{c.getValue()}</span>,
  }),
  registryHelper.accessor("createdAt", { header: "Since", cell: (c) => time(c.getValue()) }),
]);
