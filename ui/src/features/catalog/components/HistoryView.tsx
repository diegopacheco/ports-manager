import { DataTable } from "../../../components/DataTable";
import { Panel } from "../../panels/Panel";
import { useHistory } from "../hooks";
import { eventColumns, sightingColumns } from "./columns";

export function HistoryView() {
  const { data, error } = useHistory(300);
  return (
    <div className="stack">
      {error && <p className="error">{error.message}</p>}
      <Panel id="history-events" title="Timeline">
        <DataTable columns={eventColumns} data={data?.events ?? []} rowKey={(e) => String(e.id)} empty="No events yet." />
      </Panel>
      <Panel id="history-sightings" title={`Every port ever seen (${data?.sightings.length ?? 0})`}>
        <DataTable columns={sightingColumns} data={data?.sightings ?? []} rowKey={(s) => s.key} empty="Nothing seen yet." />
      </Panel>
    </div>
  );
}
