export type Side = "left" | "right";
export type Docked = { readonly id: string; readonly title: string; readonly side: Side; readonly order: number };
export type PanelsState = Readonly<Record<string, Docked>>;

export const STORAGE_KEY = "pm.panels";

export function sideOf(centerX: number, windowWidth: number): Side {
  return centerX < windowWidth / 2 ? "left" : "right";
}

export function hidePanel(state: PanelsState, panel: Omit<Docked, "order">): PanelsState {
  const order = Math.max(0, ...Object.values(state).map((d) => d.order)) + 1;
  return { ...state, [panel.id]: { ...panel, order } };
}

export function restorePanel(state: PanelsState, id: string): PanelsState {
  const { [id]: _removed, ...rest } = state;
  return rest;
}

export function dockedOn(state: PanelsState, side: Side): readonly Docked[] {
  return Object.values(state)
    .filter((d) => d.side === side)
    .sort((a, b) => a.order - b.order);
}

function isDocked(v: unknown): v is Docked {
  return (
    typeof v === "object" &&
    v !== null &&
    "id" in v &&
    typeof v.id === "string" &&
    "title" in v &&
    typeof v.title === "string" &&
    "side" in v &&
    (v.side === "left" || v.side === "right") &&
    "order" in v &&
    typeof v.order === "number"
  );
}

export function loadPanels(raw: string | null): PanelsState {
  if (raw === null) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    return Object.fromEntries(Object.values(parsed).filter(isDocked).map((d) => [d.id, d]));
  } catch {
    return {};
  }
}
