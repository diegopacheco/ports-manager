import { createColumnHelper } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import type { AppSummary } from "../../../../../contract/types";
import { Badge } from "../../../components/Badge";
import { SearchBox } from "../../../components/SearchBox";
import { DataTable, features } from "../../../components/DataTable";
import { Panel } from "../../panels/Panel";
import { filterByText } from "../filter";
import { useApps } from "../hooks";
import { AppDetail } from "./AppDetail";

const helper = createColumnHelper<typeof features, AppSummary>();
const columns = helper.columns([
  helper.accessor("app", { header: "App", cell: (c) => <span className="strong">{c.getValue()}</span> }),
  helper.accessor("ports", { header: "Ports", cell: (c) => <span className="mono">{c.getValue().join(", ")}</span> }),
  helper.accessor("sources", { header: "Sources", cell: (c) => <span className="source-cell">{c.getValue().map((s) => <Badge key={s} text={s} tone={s} />)}</span> }),
  helper.accessor("live", { header: "Status", cell: (c) => <Badge text={c.getValue() ? "running" : "stopped"} tone={c.getValue() ? "ok" : "muted"} /> }),
]);

export function AppsView() {
  const { data, error } = useApps();
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const rows = useMemo(() => filterByText(data ?? [], query, (a) => [a.app, ...a.ports, ...a.sources, a.live ? "running" : "stopped"]), [data, query]);
  return (
    <>
      <Panel id="apps" title={`Apps (${rows.length} of ${data?.length ?? 0})`}>
        <div className="toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Filter by app, port, source, status" label="Filter apps" />
        </div>
        {error && <p className="error">{error.message}</p>}
        <DataTable columns={columns} data={rows} rowKey={(a) => a.app} empty={query ? "No apps match." : "No apps cataloged yet."} onRowClick={(a) => setOpen(a.app)} />
      </Panel>
      {open !== null && <AppDetail name={open} onClose={() => setOpen(null)} />}
    </>
  );
}
