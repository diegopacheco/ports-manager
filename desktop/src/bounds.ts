export type Bounds = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
export type WindowState = { readonly bounds: Bounds; readonly maximized: boolean };
export type Rect = Bounds;

export const DEFAULT_SIZE = { width: 920, height: 640 } as const;

function isBounds(v: unknown): v is Bounds {
  return (
    typeof v === "object" &&
    v !== null &&
    "x" in v &&
    typeof v.x === "number" &&
    "y" in v &&
    typeof v.y === "number" &&
    "width" in v &&
    typeof v.width === "number" &&
    "height" in v &&
    typeof v.height === "number"
  );
}

export function parseWindowState(raw: string | null): WindowState | null {
  if (raw === null) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== "object" || v === null || !("bounds" in v) || !isBounds(v.bounds)) return null;
    return { bounds: v.bounds, maximized: "maximized" in v && v.maximized === true };
  } catch {
    return null;
  }
}

export function visibleOn(bounds: Bounds, displays: readonly Rect[]): boolean {
  return displays.some((d) => bounds.x < d.x + d.width - 40 && bounds.x + bounds.width > d.x + 40 && bounds.y >= d.y - 10 && bounds.y < d.y + d.height - 40);
}

export function underTray(tray: Rect, work: Rect, size: { width: number; height: number } = DEFAULT_SIZE): Bounds {
  const x = Math.round(Math.min(Math.max(tray.x + tray.width / 2 - size.width / 2, work.x + 8), work.x + work.width - size.width - 8));
  return { x, y: work.y + 6, width: size.width, height: Math.min(size.height, work.height - 12) };
}
