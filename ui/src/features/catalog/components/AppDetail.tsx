import { DataTable } from "../../../components/DataTable";
import { Modal } from "../../../components/Modal";
import { useApp } from "../hooks";
import { ProjectSection } from "./ProjectSection";
import { listenerColumns, registryColumns, sightingColumns } from "./columns";

export function AppDetail({ name, onClose }: { readonly name: string; readonly onClose: () => void }) {
  const { data, error } = useApp(name);
  return (
    <Modal id="app-detail" title={name} onClose={onClose}>
      <ProjectSection app={name} />
      {error && <p className="error">{error.message}</p>}
      {data && (
        <div className="detail">
          <h3>Running now</h3>
          <DataTable columns={listenerColumns} data={data.live} rowKey={(l) => `${l.source}:${l.cluster}:${l.port}:${l.pid}`} empty="Not running." />
          <h3>Registry</h3>
          <DataTable columns={registryColumns} data={data.registry} rowKey={(r) => String(r.port)} empty="No registered ports." />
          <h3>History</h3>
          <DataTable columns={sightingColumns} data={data.sightings} rowKey={(s) => s.key} empty="Never seen." />
        </div>
      )}
    </Modal>
  );
}
