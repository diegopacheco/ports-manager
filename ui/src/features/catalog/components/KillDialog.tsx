import type { Listener } from "../../../../../contract/types";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { useKill } from "../hooks";

export function KillDialog({ target, onClose }: { readonly target: Listener; readonly onClose: () => void }) {
  const kill = useKill();
  const run = (force: boolean) => kill.mutate({ port: target.port, force }, { onSuccess: onClose });
  return (
    <ConfirmDialog
      id="kill-dialog"
      title="Stop app"
      onClose={onClose}
      pending={kill.isPending}
      error={kill.error}
      actions={[
        { label: "Stop", tone: "warn", run: () => run(false) },
        { label: "Force kill", tone: "danger", run: () => run(true) },
      ]}
    >
      <p>
        Stop <strong>{target.app}</strong> (pid {target.pid}, {target.process}) listening on port <strong>{target.port}</strong>?
      </p>
      <p className="muted">Stop sends SIGTERM so the app can shut down cleanly. Force kill sends SIGKILL.</p>
    </ConfirmDialog>
  );
}
