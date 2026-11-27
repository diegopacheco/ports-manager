import { Badge } from "../../../components/Badge";
import { Panel } from "../../panels/Panel";
import { useClusters } from "../hooks";

export function ClustersView() {
  const { data, error, isLoading } = useClusters();
  const clusters = data ?? [];
  return (
    <Panel id="clusters" title={`Clusters (${clusters.filter((c) => c.reachable).length} up of ${clusters.length})`}>
      {error && <p className="error">{error.message}</p>}
      {isLoading && <p className="empty">Looking for kind and minikube clusters...</p>}
      {!isLoading && clusters.length === 0 && <p className="empty">No kind or minikube context found in your kubeconfig.</p>}
      <div className="cards">
        {clusters.map((c) => (
          <article key={c.context} className={`card ${c.reachable ? "" : "card-down"}`}>
            <div className="card-head">
              <Badge text={c.source} tone={c.source} />
              <strong>{c.name}</strong>
              <Badge text={c.reachable ? "up" : "down"} tone={c.reachable ? "ok" : "muted"} />
            </div>
            <p className="mono muted">{c.context}</p>
            <p>{c.reachable ? `${c.services} service ports` : c.error}</p>
          </article>
        ))}
      </div>
    </Panel>
  );
}
