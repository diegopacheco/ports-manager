import { useEffect, type ReactNode } from "react";
import { Panel } from "../features/panels/Panel";
import { usePanels } from "../features/panels/PanelsContext";
import { IconButton } from "./IconButton";

type ModalProps = { readonly id: string; readonly title: string; readonly onClose: () => void; readonly children: ReactNode };

export function Modal({ id, title, onClose, children }: ModalProps) {
  const { state } = usePanels();
  const hidden = state[id] !== undefined;
  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.querySelector(".panel-expanded") === null) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hidden, onClose]);
  if (hidden) return null;
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <Panel id={id} title={title} className="modal" actions={<IconButton icon="close" label="Close" onClick={onClose} />}>
        {children}
      </Panel>
    </div>
  );
}
