import type { ReactNode } from "react";
import { Modal } from "./Modal";

type Action = { readonly label: string; readonly tone: "warn" | "danger"; readonly run: () => void };

type ConfirmDialogProps = {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
  readonly actions: readonly Action[];
  readonly pending: boolean;
  readonly error: Error | null;
  readonly onClose: () => void;
};

export function ConfirmDialog({ id, title, children, actions, pending, error, onClose }: ConfirmDialogProps) {
  return (
    <Modal id={id} title={title} onClose={onClose}>
      <div className="confirm">
        {children}
        {error && <p className="error">{error.message}</p>}
        <div className="confirm-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          {actions.map((a) => (
            <button key={a.label} type="button" className={`btn btn-${a.tone}`} disabled={pending} onClick={a.run}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
