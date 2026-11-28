import { useForm } from "@tanstack/react-form";
import { useMemo, useState } from "react";
import { ContractError, parseAppName, parseOptionalPort, parsePortNumber } from "../../../../../contract/parse";
import { DataTable } from "../../../components/DataTable";
import { IconButton } from "../../../components/IconButton";
import { Modal } from "../../../components/Modal";
import { SearchBox } from "../../../components/SearchBox";
import { filterByText } from "../filter";
import { Panel } from "../../panels/Panel";
import { useNextPort, useRegister, useRegistry, useRelease, useSetProductionPort } from "../hooks";
import { AppDetail } from "./AppDetail";
import { registryColumns } from "./columns";
import { createColumnHelper } from "@tanstack/react-table";
import type { RegistryEntry } from "../../../../../contract/types";
import { features } from "../../../components/DataTable";

const helper = createColumnHelper<typeof features, RegistryEntry>();

function check(fn: () => unknown): string | undefined {
  try {
    fn();
    return undefined;
  } catch (e) {
    return e instanceof ContractError ? e.message : String(e);
  }
}

function FieldError({ errors }: { readonly errors: readonly unknown[] }) {
  const first = errors.find((e) => typeof e === "string");
  return typeof first === "string" ? <span className="field-error">{first}</span> : null;
}

function NextPortForm() {
  const next = useNextPort();
  const form = useForm({
    defaultValues: { app: "", productionPort: "" },
    onSubmit: ({ value }) => next.mutate({ app: parseAppName(value.app), productionPort: parseOptionalPort(value.productionPort) }),
  });
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), void form.handleSubmit())}>
      <form.Field name="app" validators={{ onChange: ({ value }) => check(() => parseAppName(value)) }}>
        {(f) => (
          <label className="field">
            <span>App name</span>
            <input value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} placeholder="billing-api" />
            <FieldError errors={f.state.meta.errors} />
          </label>
        )}
      </form.Field>
      <form.Field name="productionPort" validators={{ onChange: ({ value }) => check(() => parseOptionalPort(value)) }}>
        {(f) => (
          <label className="field">
            <span>Production port</span>
            <input inputMode="numeric" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} placeholder="optional, same as the reserved port" />
            <FieldError errors={f.state.meta.errors} />
          </label>
        )}
      </form.Field>
      <button type="submit" className="btn btn-primary" disabled={next.isPending}>
        Reserve next free port
      </button>
      {next.data && (
        <p className="result">
          Reserved <strong className="mono">{next.data.port}</strong> for {next.data.app}
        </p>
      )}
      {next.error && <p className="error">{next.error.message}</p>}
    </form>
  );
}

function RegisterForm() {
  const register = useRegister();
  const form = useForm({
    defaultValues: { app: "", port: "", productionPort: "" },
    onSubmit: ({ value }) => register.mutate({ app: parseAppName(value.app), port: parsePortNumber(value.port), productionPort: parseOptionalPort(value.productionPort) }),
  });
  return (
    <form className="form" onSubmit={(e) => (e.preventDefault(), void form.handleSubmit())}>
      <form.Field name="app" validators={{ onChange: ({ value }) => check(() => parseAppName(value)) }}>
        {(f) => (
          <label className="field">
            <span>App name</span>
            <input value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} placeholder="orders" />
            <FieldError errors={f.state.meta.errors} />
          </label>
        )}
      </form.Field>
      <form.Field name="port" validators={{ onChange: ({ value }) => check(() => parsePortNumber(value)) }}>
        {(f) => (
          <label className="field">
            <span>Port</span>
            <input inputMode="numeric" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} placeholder="8080" />
            <FieldError errors={f.state.meta.errors} />
          </label>
        )}
      </form.Field>
      <form.Field name="productionPort" validators={{ onChange: ({ value }) => check(() => parseOptionalPort(value)) }}>
        {(f) => (
          <label className="field">
            <span>Production port</span>
            <input inputMode="numeric" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} placeholder="optional, same as the port" />
            <FieldError errors={f.state.meta.errors} />
          </label>
        )}
      </form.Field>
      <button type="submit" className="btn" disabled={register.isPending}>
        Register port
      </button>
      {register.data && (
        <p className="result">
          Registered {register.data.port} to {register.data.app}, production port {register.data.productionPort}
        </p>
      )}
      {register.error && <p className="error">{register.error.message}</p>}
    </form>
  );
}

function ProductionPortDialog({ entry, onClose }: { readonly entry: RegistryEntry; readonly onClose: () => void }) {
  const set = useSetProductionPort();
  const form = useForm({
    defaultValues: { productionPort: String(entry.productionPort) },
    onSubmit: ({ value }) => set.mutate({ port: entry.port, productionPort: parsePortNumber(value.productionPort) }, { onSuccess: onClose }),
  });
  return (
    <Modal id="production-port" title={`Production port of ${entry.port}`} onClose={onClose}>
      <form className="form" onSubmit={(e) => (e.preventDefault(), void form.handleSubmit())}>
        <p className="muted">
          <strong>{entry.app}</strong> uses port {entry.port} here. When ENV, ENVIRONMENT, APP_ENV, DEPLOY_ENV or NODE_ENV is prod or production, the CLI and the SDKs resolve it to the production port instead.
        </p>
        <form.Field name="productionPort" validators={{ onChange: ({ value }) => check(() => parsePortNumber(value)) }}>
          {(f) => (
            <label className="field">
              <span>Production port</span>
              <input inputMode="numeric" value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} autoFocus />
              <FieldError errors={f.state.meta.errors} />
            </label>
          )}
        </form.Field>
        <button type="submit" className="btn btn-primary" disabled={set.isPending}>
          Save production port
        </button>
        {set.error && <p className="error">{set.error.message}</p>}
      </form>
    </Modal>
  );
}

export function RegistryView() {
  const { data, error } = useRegistry();
  const release = useRelease();
  const [editing, setEditing] = useState<RegistryEntry | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => filterByText(data ?? [], query, (r) => [r.port, r.app, r.kind, r.productionPort]), [data, query]);
  const columns = useMemo(
    () =>
      helper.columns([
        ...registryColumns,
        helper.display({
          id: "actions",
          header: "",
          cell: (c) => (
            <span className="row-actions" onClick={(e) => e.stopPropagation()}>
              <IconButton icon="production" label="Set production port" onClick={() => setEditing(c.row.original)} />
              <IconButton icon="release" label="Release port" onClick={() => release.mutate(c.row.original.port)} />
            </span>
          ),
        }),
      ]),
    [release],
  );
  return (
    <div className="stack">
      <div className="split">
        <Panel id="next-port" title="Next free port">
          <NextPortForm />
        </Panel>
        <Panel id="register-port" title="Register a port">
          <RegisterForm />
        </Panel>
      </div>
      <Panel id="registry" title={`Registry (${rows.length} of ${data?.length ?? 0})`}>
        <div className="toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Filter by port, app, kind, production port" label="Filter registry" />
        </div>
        {error && <p className="error">{error.message}</p>}
        {release.error && <p className="error">{release.error.message}</p>}
        <DataTable columns={columns} data={rows} rowKey={(r) => String(r.port)} empty={query ? "No registered ports match." : "No registered or reserved ports."} onRowClick={(r) => setOpen(r.app)} />
      </Panel>
      {open !== null && <AppDetail name={open} onClose={() => setOpen(null)} />}
      {editing !== null && <ProductionPortDialog entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
