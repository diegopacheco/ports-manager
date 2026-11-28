import { useMemo, useState } from "react";
import { DataTable } from "../../../components/DataTable";
import { SearchBox } from "../../../components/SearchBox";
import { Panel } from "../../panels/Panel";
import { filterByText } from "../filter";
import { useHistory } from "../hooks";
import { eventColumns, sightingColumns } from "./columns";

export function HistoryView() {
  const { data, error } = useHistory(300);
  const [query, setQuery] = useState("");
  const events = useMemo(() => filterByText(data?.events ?? [], query, (e) => [e.port, e.app, e.event, e.source, e.cluster]), [data, query]);
  const sightings = useMemo(() => filterByText(data?.sightings ?? [], query, (s) => [s.port, s.app, s.process, s.source, s.cluster, s.namespace, s.live ? "live" : "gone"]), [data, query]);
  return (
    <div className="stack">
      <div className="toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Filter by port, app, event, source, cluster" label="Filter history" />
      </div>
      {error && <p className="error">{error.message}</p>}
      <Panel id="history-events" title={`Timeline (${events.length})`}>
        <DataTable columns={eventColumns} data={events} rowKey={(e) => String(e.id)} empty={query ? "No events match." : "No events yet."} />
      </Panel>
      <Panel id="history-sightings" title={`Every port ever seen (${sightings.length} of ${data?.sightings.length ?? 0})`}>
        <DataTable columns={sightingColumns} data={sightings} rowKey={(s) => s.key} empty={query ? "No ports match." : "Nothing seen yet."} />
      </Panel>
    </div>
  );
}
