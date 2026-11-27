import type { Listener } from "../../../../../contract/types";
import { Badge } from "../../../components/Badge";
import { DataTable } from "../../../components/DataTable";
import { Modal } from "../../../components/Modal";
import { canKill } from "../filter";
import { usePort } from "../hooks";
import { listenerColumns, sightingColumns } from "./columns";

type PortDetailProps = { readonly port: number; readonly onClose: () => void; readonly onKill: (l: Listener) => void };

export function PortDetail({ port, onClose, onKill }: PortDetailProps) {
  const { data, error } = usePort(port);
  const killable = data?.live.find(canKill);
  return (
    <Modal id="port-detail" title={`Port ${port}`} onClose={onClose}>
      {error && <p className="error">{error.message}</p>}
      {data && (
        <div className="detail">
          <div className="detail-row">
            <Badge text={data.free ? "free" : "taken"} tone={data.free ? "ok" : "warn"} />
            {data.registry ? (
              <span>
                registered to <strong>{data.registry.app}</strong> ({data.registry.kind}), production port <strong className="mono">{data.registry.productionPort}</strong>
              </span>
            ) : (
              <span className="muted">not registered</span>
            )}
            {killable && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => onKill(killable)}>
                Stop app
              </button>
            )}
          </div>
          <h3>Running now</h3>
          <DataTable columns={listenerColumns} data={data.live} rowKey={(l) => `${l.source}:${l.cluster}:${l.pid}:${l.app}`} empty="Nothing listens on this port." />
          <h3>History</h3>
          <DataTable columns={sightingColumns} data={data.sightings} rowKey={(s) => s.key} empty="Never seen." />
        </div>
      )}
    </Modal>
  );
}
