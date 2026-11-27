import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { hidePanel, loadPanels, restorePanel, STORAGE_KEY, type Docked, type PanelsState } from "./state";

type PanelsApi = {
  readonly state: PanelsState;
  readonly hide: (panel: Omit<Docked, "order">) => void;
  readonly restore: (id: string) => void;
};

const PanelsCtx = createContext<PanelsApi | null>(null);

export function PanelsProvider({ children }: { readonly children: ReactNode }) {
  const [state, setState] = useState<PanelsState>(() => loadPanels(localStorage.getItem(STORAGE_KEY)));
  const update = useCallback((next: (s: PanelsState) => PanelsState) => {
    setState((s) => {
      const n = next(s);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(n));
      return n;
    });
  }, []);
  const api = useMemo<PanelsApi>(
    () => ({ state, hide: (p) => update((s) => hidePanel(s, p)), restore: (id) => update((s) => restorePanel(s, id)) }),
    [state, update],
  );
  return <PanelsCtx.Provider value={api}>{children}</PanelsCtx.Provider>;
}

export function usePanels(): PanelsApi {
  const ctx = useContext(PanelsCtx);
  if (ctx === null) throw new Error("usePanels must be used inside PanelsProvider");
  return ctx;
}
