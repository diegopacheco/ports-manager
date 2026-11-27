import { useForm } from "@tanstack/react-form";
import { useMemo } from "react";
import { ContractError, parseAppName, parsePortNumber } from "../../../../../contract/parse";
import { DataTable } from "../../../components/DataTable";
import { IconButton } from "../../../components/IconButton";
import { Panel } from "../../panels/Panel";
import { useNextPort, useRegister, useRegistry, useRelease } from "../hooks";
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
    defaultValues: { app: "" },
    onSubmit: ({ value }) => next.mutate(parseAppName(value.app)),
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
    defaultValues: { app: "", port: "" },
    onSubmit: ({ value }) => register.mutate({ app: parseAppName(value.app), port: parsePortNumber(value.port) }),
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
      <button type="submit" className="btn" disabled={register.isPending}>
        Register port
      </button>
      {register.data && <p className="result">Registered {register.data.port} to {register.data.app}</p>}
      {register.error && <p className="error">{register.error.message}</p>}
    </form>
  );
}

export function RegistryView() {
  const { data, error } = useRegistry();
  const release = useRelease();
  const columns = useMemo(
    () =>
      helper.columns([
        ...registryColumns,
        helper.display({ id: "actions", header: "", cell: (c) => <IconButton icon="release" label="Release port" onClick={() => release.mutate(c.row.original.port)} /> }),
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
      <Panel id="registry" title={`Registry (${data?.length ?? 0})`}>
        {error && <p className="error">{error.message}</p>}
        {release.error && <p className="error">{release.error.message}</p>}
        <DataTable columns={columns} data={data ?? []} rowKey={(r) => String(r.port)} empty="No registered or reserved ports." />
      </Panel>
    </div>
  );
}
