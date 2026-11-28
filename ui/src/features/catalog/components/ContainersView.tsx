import { createColumnHelper } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import type { Container, ContainerEvent, ContainerSighting } from "../../../../../contract/types";
import { Badge } from "../../../components/Badge";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { DataTable, features } from "../../../components/DataTable";
import { IconButton } from "../../../components/IconButton";
import { Modal } from "../../../components/Modal";
import { SearchBox } from "../../../components/SearchBox";
import { filterByText } from "../filter";
import { Panel } from "../../panels/Panel";
import { time } from "../format";
import { useContainer, useContainerHistory, useContainers, useDeleteImage, useStopContainer } from "../hooks";

const helper = createColumnHelper<typeof features, Container>();
const portsText = (c: Container) => c.ports.map((p) => `${p.hostPort}:${p.containerPort}/${p.protocol}`).join(", ");

const eventHelper = createColumnHelper<typeof features, ContainerEvent>();
const EVENT_TONE = { started: "ok", stopped: "muted", removed: "muted", "stop-requested": "warn", "image-deleted": "warn" } as const;
const eventColumns = eventHelper.columns([
  eventHelper.accessor("at", { header: "When", cell: (c) => time(c.getValue()) }),
  eventHelper.accessor("event", { header: "Event", cell: (c) => <Badge text={c.getValue()} tone={EVENT_TONE[c.getValue()]} /> }),
  eventHelper.accessor("name", { header: "Container", cell: (c) => <span className="strong">{c.getValue()}</span> }),
  eventHelper.accessor("image", { header: "Image", cell: (c) => <span className="mono">{c.getValue()}</span> }),
  eventHelper.accessor("engine", { header: "Engine" }),
]);

const sightingHelper = createColumnHelper<typeof features, ContainerSighting>();
const sightingColumns = sightingHelper.columns([
  sightingHelper.accessor("name", { header: "Container", cell: (c) => <span className="strong">{c.getValue()}</span> }),
  sightingHelper.accessor("image", { header: "Image", cell: (c) => <span className="mono">{c.getValue()}</span> }),
  sightingHelper.accessor("state", { header: "Last state" }),
  sightingHelper.accessor("firstSeen", { header: "First seen", cell: (c) => time(c.getValue()) }),
  sightingHelper.accessor("lastSeen", { header: "Last seen", cell: (c) => time(c.getValue()) }),
  sightingHelper.accessor("present", { header: "Status", cell: (c) => <Badge text={c.getValue() ? "present" : "gone"} tone={c.getValue() ? "ok" : "muted"} /> }),
]);

function ContainerDetail({ target, onClose }: { readonly target: Container; readonly onClose: () => void }) {
  const { data, error } = useContainer(target.engine, target.id);
  return (
    <Modal id="container-detail" title={target.name} onClose={onClose}>
      <dl className="kv">
        <dt>Engine</dt>
        <dd>{target.engine}</dd>
        <dt>ID</dt>
        <dd className="mono">{target.id}</dd>
        <dt>Image</dt>
        <dd className="mono">{target.image}</dd>
        <dt>State</dt>
        <dd>{target.status}</dd>
        <dt>Ports</dt>
        <dd className="mono">{portsText(target) || "-"}</dd>
        <dt>Created</dt>
        <dd>{target.createdAt ? time(target.createdAt) : "-"}</dd>
      </dl>
      <div className="detail">
        <h3>Inspect</h3>
        {error && <p className="error">{error.message}</p>}
        <pre className="json">{data ? JSON.stringify(data.inspect, null, 2) : "Loading..."}</pre>
      </div>
    </Modal>
  );
}

function StopDialog({ target, onClose }: { readonly target: Container; readonly onClose: () => void }) {
  const stop = useStopContainer();
  return (
    <ConfirmDialog id="stop-container" title="Stop container" onClose={onClose} pending={stop.isPending} error={stop.error} actions={[{ label: "Stop container", tone: "danger", run: () => stop.mutate({ engine: target.engine, id: target.id }, { onSuccess: onClose }) }]}>
      <p>
        Stop <strong>{target.name}</strong> ({target.image}) on {target.engine}?
      </p>
    </ConfirmDialog>
  );
}

function DeleteImageDialog({ target, onClose }: { readonly target: Container; readonly onClose: () => void }) {
  const del = useDeleteImage();
  const run = (force: boolean) => del.mutate({ engine: target.engine, image: target.image, force }, { onSuccess: onClose });
  return (
    <ConfirmDialog
      id="delete-image"
      title="Delete image"
      onClose={onClose}
      pending={del.isPending}
      error={del.error}
      actions={[
        { label: "Delete", tone: "warn", run: () => run(false) },
        { label: "Force delete", tone: "danger", run: () => run(true) },
      ]}
    >
      <p>
        Delete image <strong className="mono">{target.image}</strong> from {target.engine}?
      </p>
      <p className="muted">Delete fails while a container uses the image. Force delete removes it anyway.</p>
    </ConfirmDialog>
  );
}

type Dialog = { readonly kind: "detail" | "stop" | "delete"; readonly target: Container };

export function ContainersView() {
  const { data, error } = useContainers();
  const history = useContainerHistory(200);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [query, setQuery] = useState("");
  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor("name", { header: "Name", cell: (c) => <span className="strong clip" title={c.getValue()}>{c.getValue()}</span> }),
        helper.accessor("image", { header: "Image", cell: (c) => <span className="mono clip" title={c.getValue()}>{c.getValue()}</span> }),
        helper.accessor("state", { header: "State", cell: (c) => <Badge text={c.getValue()} tone={c.row.original.running ? "ok" : "muted"} /> }),
        helper.display({ id: "ports", header: "Ports", cell: (c) => <span className="mono">{portsText(c.row.original) || "-"}</span> }),
        helper.accessor("engine", { header: "Engine" }),
        helper.display({
          id: "actions",
          header: "",
          cell: (c) => (
            <span className="row-actions" onClick={(e) => e.stopPropagation()}>
              <IconButton icon="info" label="Container details" onClick={() => setDialog({ kind: "detail", target: c.row.original })} />
              {c.row.original.running && <IconButton icon="stop" label="Stop container" tone="danger" onClick={() => setDialog({ kind: "stop", target: c.row.original })} />}
              <IconButton icon="trash" label="Delete image" tone="danger" onClick={() => setDialog({ kind: "delete", target: c.row.original })} />
            </span>
          ),
        }),
      ]),
    [],
  );
  const all = data?.containers ?? [];
  const list = useMemo(() => filterByText(all, query, (c) => [c.name, c.image, c.state, c.engine, c.id, portsText(c)]), [all, query]);
  const events = useMemo(() => filterByText(history.data?.events ?? [], query, (e) => [e.name, e.image, e.event, e.engine, e.containerId]), [history.data, query]);
  const seen = useMemo(() => filterByText(history.data?.containers ?? [], query, (s) => [s.name, s.image, s.state, s.engine, s.containerId]), [history.data, query]);
  const down = (data?.engines ?? []).filter((e) => !e.available);
  return (
    <div className="stack">
      <div className="toolbar">
        <SearchBox value={query} onChange={setQuery} placeholder="Filter by name, image, state, engine, port" label="Filter containers" />
      </div>
      <Panel id="containers" title={`Containers (${all.filter((c) => c.running).length} running of ${all.length}${query ? `, ${list.length} match` : ""})`}>
        {error && <p className="error">{error.message}</p>}
        {down.map((e) => (
          <p key={e.engine} className="error">
            {e.engine}: {e.error}
          </p>
        ))}
        <DataTable columns={columns} data={list} rowKey={(c) => `${c.engine}:${c.id}`} empty={query ? "No containers match." : "No containers found."} onRowClick={(c) => setDialog({ kind: "detail", target: c })} />
      </Panel>
      <Panel id="container-history" title="Container history">
        <DataTable columns={eventColumns} data={events} rowKey={(e) => String(e.id)} empty={query ? "No container events match." : "No container events yet."} />
      </Panel>
      <Panel id="container-seen" title={`Every container ever seen (${seen.length} of ${history.data?.containers.length ?? 0})`}>
        <DataTable columns={sightingColumns} data={seen} rowKey={(s) => s.key} empty="Nothing seen yet." />
      </Panel>
      {dialog?.kind === "detail" && <ContainerDetail target={dialog.target} onClose={() => setDialog(null)} />}
      {dialog?.kind === "stop" && <StopDialog target={dialog.target} onClose={() => setDialog(null)} />}
      {dialog?.kind === "delete" && <DeleteImageDialog target={dialog.target} onClose={() => setDialog(null)} />}
    </div>
  );
}
