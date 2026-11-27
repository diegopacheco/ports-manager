export type Layer = "sky" | "ground";

export type Rect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly color: string; readonly layer: Layer };

export const HARBOR = { scale: 3, rows: 32, sea: 27, controlsRows: 15 } as const;

const SKY = ["#dfe7ee", "#e7ecef", "#eef0ef", "#f2f3f1", "#f4f5f3"];
const HILLS = [
  ["#cfd9cc", 19, 2, 0.035, 1],
  ["#b3c7b1", 22, 2, 0.05, 2],
  ["#94b39a", 24, 1, 0.07, 3],
] as const;
const BOXES = ["#ff7a1a", "#f2c14e", "#5aa58a", "#5c7fb8"];
const COLOR = {
  sun: "#fff0d6",
  glow: "#f8efe2",
  cloud: "#ffffff",
  sea: "#8fb3c9",
  wave: "#d2e2ea",
  dock: "#c9b08a",
  dockShade: "#9a7d58",
  crane: "#f2c14e",
  rope: "#3b3a40",
  hull: "#5c7fb8",
  cabin: "#ffffff",
  rock: "#a9a39a",
  stripe: "#ff7a1a",
  white: "#ffffff",
  lamp: "#ffd84a",
  roof: "#3b3a40",
  bird: "#3b3a40",
};

export function harborRects(width: number): readonly Rect[] {
  const { rows, sea } = HARBOR;
  const w = Math.max(1, Math.floor(width));
  const out: Rect[] = [];
  const rect = (layer: Layer, x: number, y: number, rw: number, rh: number, color: string) => out.push({ x: Math.round(x), y: Math.round(y), w: rw, h: rh, color, layer });
  const disc = (cx: number, cy: number, r: number, color: string) => {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      rect("sky", cx - half, cy + dy, half * 2, 1, color);
    }
  };
  const cloud = (x: number, y: number) => {
    rect("sky", x, y + 3, 18, 3, COLOR.cloud);
    rect("sky", x + 3, y + 1, 7, 3, COLOR.cloud);
    rect("sky", x + 8, y, 6, 4, COLOR.cloud);
    rect("sky", x + 1, y + 2, 15, 2, COLOR.cloud);
  };
  const bird = (x: number, y: number) => {
    rect("sky", x, y, 2, 1, COLOR.bird);
    rect("sky", x + 2, y + 1, 1, 1, COLOR.bird);
    rect("sky", x + 3, y, 2, 1, COLOR.bird);
  };

  SKY.forEach((color, i) => rect("sky", 0, Math.floor((i * sea) / SKY.length), w, Math.ceil(sea / SKY.length) + 1, color));
  const sunX = Math.round(w * 0.52);
  disc(sunX, 8, 7, COLOR.glow);
  disc(sunX, 8, 4, COLOR.sun);
  cloud(w * 0.34, 4);
  cloud(w * 0.68, 9);
  cloud(w * 0.86, 2);

  for (const [color, base, amp, freq, phase] of HILLS) {
    for (let x = 0; x < w; x++) {
      const top = Math.round(base + amp * Math.sin(x * freq + phase) + amp * 0.5 * Math.sin(x * freq * 2.3 + phase * 1.7));
      rect("ground", x, top, 1, rows - top, color);
    }
  }

  rect("ground", 0, sea, w, rows - sea, COLOR.sea);
  for (let i = 0; i < Math.floor(w / 5); i++) rect("ground", (i * 41) % w, sea + 2 + ((i * 7) % (rows - sea - 2)), 4, 1, COLOR.wave);

  const dockX = 4;
  const dockLength = Math.min(60, Math.max(24, Math.round(w * 0.3)));
  rect("ground", dockX, sea - 1, dockLength, 2, COLOR.dock);
  rect("ground", dockX, sea + 1, dockLength, 1, COLOR.dockShade);
  for (let s = 0; s < Math.floor((dockLength - 2) / 8); s++) {
    for (let k = 0; k < (s % 3 === 1 ? 1 : 2); k++) rect("ground", dockX + 2 + s * 8, sea - 1 - 3 * (k + 1), 7, 3, BOXES[(s + k) % BOXES.length] ?? COLOR.dock);
  }
  for (const cx of [dockX + Math.round(dockLength * 0.3), dockX + Math.round(dockLength * 0.78)]) {
    rect("ground", cx, sea - 11, 2, 10, COLOR.crane);
    rect("ground", cx - 9, sea - 11, 15, 1, COLOR.crane);
    rect("ground", cx - 7, sea - 10, 1, 3, COLOR.rope);
    rect("ground", cx - 8, sea - 7, 3, 2, BOXES[0] ?? COLOR.crane);
  }

  const lightX = w - 16;
  const shipX = Math.round(w * 0.47);
  if (shipX > dockX + dockLength + 6 && shipX + 40 < lightX - 8) {
    rect("ground", shipX, sea + 1, 38, 3, COLOR.hull);
    rect("ground", shipX + 2, sea, 34, 1, COLOR.hull);
    for (let s = 0; s < 4; s++) rect("ground", shipX + 3 + s * 8, sea - 3, 7, 3, BOXES[(s * 3 + 1) % BOXES.length] ?? COLOR.hull);
    rect("ground", shipX + 33, sea - 5, 4, 5, COLOR.cabin);
  }

  rect("ground", lightX - 5, sea - 1, 14, 3, COLOR.rock);
  for (let z = 0; z < 4; z++) rect("ground", lightX, sea - 3 - z * 2, 4, 2, z % 2 === 0 ? COLOR.white : COLOR.stripe);
  rect("ground", lightX - 1, sea - 11, 6, 2, COLOR.lamp);
  rect("ground", lightX - 2, sea - 12, 8, 1, COLOR.roof);

  const birdX = Math.round(w * 0.6);
  bird(birdX, 6);
  bird(birdX + 7, 4);
  bird(birdX + 14, 7);
  return out;
}
