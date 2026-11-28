import { useMemo, useState } from "react";
import type { ClusterStatus, Listener } from "../../../../../contract/types";
import { Badge } from "../../../components/Badge";
import { DataTable } from "../../../components/DataTable";
import { Modal } from "../../../components/Modal";
import { SearchBox } from "../../../components/SearchBox";
import { Panel } from "../../panels/Panel";
import { filterByText } from "../filter";
import { useClusters, usePorts, useScan } from "../hooks";
import { listenerColumns } from "./columns";
import { KillDialog } from "./KillDialog";
import { PortDetail } from "./PortDetail";

const EMPTY: readonly Listener[] = [];

function ClusterDetail({ cluster, onClose, onPort }: { readonly cluster: ClusterStatus; readonly onClose: () => void; readonly onPort: (port: number) => void }) {
  const ports = usePorts();
  const scan = useScan();
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");
  const own = useMemo(() => (ports.data ?? EMPTY).filter((l) => l.source === cluster.source && l.cluster === cluster.name), [ports.data, cluster]);
  const rows = useMemo(() => filterByText(own, query, (l) => [l.port, l.app, l.process, l.namespace, l.address]), [own, query]);
  const copy = (text: string) => void navigator.clipboard.writeText(text).then(() => setCopied(true));
  return (
    <Modal id="cluster-detail" title={cluster.name} onClose={onClose}>
      <dl className="kv">
        <dt>Source</dt>
        <dd>
          <Badge text={cluster.source} tone={cluster.source} />
        </dd>
        <dt>Context</dt>
        <dd className="mono">{cluster.context}</dd>
        <dt>State</dt>
        <dd>
          <Badge text={cluster.reachable ? "up" : "down"} tone={cluster.reachable ? "ok" : "muted"} />
        </dd>
        <dt>Service ports</dt>
        <dd>{cluster.services}</dd>
        {cluster.error && (
          <>
            <dt>Error</dt>
            <dd className="error">{cluster.error}</dd>
          </>
        )}
      </dl>
      <div className="detail">
        <div className="detail-row">
          <button type="button" className="btn btn-sm" onClick={() => scan.mutate()} disabled={scan.isPending}>
            Rescan now
          </button>
          <button type="button" className="btn btn-sm" onClick={() => copy(cluster.context)}>
            Copy context
          </button>
          <button type="button" className="btn btn-sm" onClick={() => copy(`kubectl config use-context ${cluster.context}`)}>
            Copy use-context command
          </button>
          {copied && <span className="muted">Copied</span>}
        </div>
        {scan.error && <p className="error">{scan.error.message}</p>}
        <h3>Service ports ({rows.length})</h3>
        <div className="toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Filter by port, app, namespace" label="Filter cluster ports" />
        </div>
        <DataTable columns={listenerColumns} data={rows} rowKey={(l) => `${l.namespace}:${l.port}:${l.app}`} empty={cluster.reachable ? "No service ports match." : "The cluster is down."} onRowClick={(l) => onPort(l.port)} />
      </div>
    </Modal>
  );
}

export function ClustersView() {
  const { data, error, isLoading } = useClusters();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<ClusterStatus | null>(null);
  const [port, setPort] = useState<number | null>(null);
  const [killing, setKilling] = useState<Listener | null>(null);
  const clusters = data ?? [];
  const shown = useMemo(() => filterByText(clusters, query, (c) => [c.name, c.context, c.source, c.reachable ? "up" : "down", c.error]), [clusters, query]);
  const current = open === null ? null : (clusters.find((c) => c.context === open.context) ?? open);
  return (
    <>
      <Panel id="clusters" title={`Clusters (${clusters.filter((c) => c.reachable).length} up of ${clusters.length})`}>
        <div className="toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Filter by name, context, source, state" label="Filter clusters" />
        </div>
        {error && <p className="error">{error.message}</p>}
        {isLoading && <p className="empty">Looking for kind and minikube clusters...</p>}
        {!isLoading && clusters.length === 0 && <p className="empty">No kind or minikube context found in your kubeconfig.</p>}
        {clusters.length > 0 && shown.length === 0 && <p className="empty">No clusters match.</p>}
        <div className="cards">
          {shown.map((c) => (
            <button key={c.context} type="button" className={`card card-button ${c.reachable ? "" : "card-down"}`} onClick={() => setOpen(c)}>
              <div className="card-head">
                <Badge text={c.source} tone={c.source} />
                <strong>{c.name}</strong>
                <Badge text={c.reachable ? "up" : "down"} tone={c.reachable ? "ok" : "muted"} />
              </div>
              <p className="mono muted">{c.context}</p>
              <p>{c.reachable ? `${c.services} service ports` : c.error}</p>
            </button>
          ))}
        </div>
      </Panel>
      {current !== null && <ClusterDetail cluster={current} onClose={() => setOpen(null)} onPort={setPort} />}
      {port !== null && <PortDetail port={port} onClose={() => setPort(null)} onKill={setKilling} />}
      {killing !== null && <KillDialog target={killing} onClose={() => setKilling(null)} />}
    </>
  );
}
