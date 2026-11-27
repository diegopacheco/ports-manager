import { useMemo, useState } from "react";
import type { Listener } from "../../../../../contract/types";
import { DataTable } from "../../../components/DataTable";
import { Icon } from "../../../components/Icon";
import { IconButton } from "../../../components/IconButton";
import { Panel } from "../../panels/Panel";
import { canKill, countBySource, filterListeners, type SourceFilter } from "../filter";
import { usePorts } from "../hooks";
import { listenerColumns, listenerHelper } from "./columns";
import { KillDialog } from "./KillDialog";
import { PortDetail } from "./PortDetail";

const FILTERS: readonly SourceFilter[] = ["all", "host", "kind", "minikube"];
const EMPTY: readonly Listener[] = [];

export function LiveView() {
  const { data, error, isLoading } = usePorts();
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");
  const [detail, setDetail] = useState<number | null>(null);
  const [killing, setKilling] = useState<Listener | null>(null);
  const all = data ?? EMPTY;
  const rows = useMemo(() => filterListeners(all, query, source), [all, query, source]);
  const counts = countBySource(all);
  const columns = useMemo(
    () =>
      listenerHelper.columns([
      ...listenerColumns,
      listenerHelper.display({
        id: "actions",
        header: "",
        cell: (c) => (
          <span className="row-actions" onClick={(e) => e.stopPropagation()}>
            <IconButton icon="info" label="Port details" onClick={() => setDetail(c.row.original.port)} />
            {canKill(c.row.original) && <IconButton icon="kill" label="Stop app" tone="danger" onClick={() => setKilling(c.row.original)} />}
          </span>
        ),
      }),
    ]),
    [],
  );
  return (
    <>
      <Panel id="live-ports" title={`Ports in use (${rows.length})`}>
        <div className="toolbar">
          <label className="search">
            <Icon name="search" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by port, app, process, cluster" aria-label="Filter ports" />
          </label>
          <div className="chips" role="tablist">
            {FILTERS.map((f) => (
              <button key={f} type="button" role="tab" aria-selected={source === f} className={`chip ${source === f ? "chip-on" : ""}`} onClick={() => setSource(f)}>
                {f} <span className="chip-count">{counts[f]}</span>
              </button>
            ))}
          </div>
        </div>
        {error && <p className="error">{error.message}</p>}
        {isLoading ? (
          <p className="empty">Scanning ports...</p>
        ) : (
          <DataTable columns={columns} data={rows} rowKey={(l) => `${l.source}:${l.cluster}:${l.namespace}:${l.port}:${l.pid}:${l.app}`} empty="No ports match." onRowClick={(l) => setDetail(l.port)} />
        )}
      </Panel>
      {detail !== null && <PortDetail port={detail} onClose={() => setDetail(null)} onKill={(l) => setKilling(l)} />}
      {killing !== null && <KillDialog target={killing} onClose={() => setKilling(null)} />}
    </>
  );
}
