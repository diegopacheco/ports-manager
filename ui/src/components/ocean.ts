import type { Layer, Rect } from "./harbor";

export const OCEAN = { rows: 30 } as const;

const WATER = ["#8fb3c9", "#7ea6bf", "#6c97b5", "#5b88aa", "#4c799e", "#3f6b91"];

export function oceanRects(width: number): readonly Rect[] {
  const w = Math.max(1, Math.floor(width));
  const rows = OCEAN.rows;
  const out: Rect[] = [];
  const rect = (x: number, y: number, rw: number, rh: number, color: string, layer: Layer = "ground") => out.push({ x: Math.round(x), y: Math.round(y), w: rw, h: rh, color, layer });

  WATER.forEach((color, i) => rect(0, Math.floor((i * rows) / WATER.length), w, Math.ceil(rows / WATER.length) + 1, color, "sky"));
  for (let i = 0; i < Math.floor(w / 9); i++) rect((i * 37) % w, 2 + ((i * 11) % 18), 1, 1, "#b9d3e2", "sky");

  for (let x = 0; x < w; x++) {
    const top = Math.round(25 + 1.2 * Math.sin(x * 0.09) + 0.8 * Math.sin(x * 0.23 + 1));
    rect(x, top, 1, rows - top, "#c9b08a");
  }
  for (let i = 0; i < Math.floor(w / 14); i++) rect((i * 53) % w, 27 + (i % 2), 2, 1, "#9a7d58");

  const weed = (x: number, h: number) => {
    for (let k = 0; k < h; k++) rect(x + (Math.floor(k / 2) % 2), 25 - k, 1, 1, k % 3 === 0 ? "#94b39a" : "#5aa58a");
  };
  for (let i = 0; i < Math.floor(w / 22); i++) weed(6 + ((i * 47) % (w - 8)), 5 + ((i * 3) % 6));

  const fish = (x: number, y: number, body: string, flip: boolean) => {
    rect(x, y, 5, 3, body);
    rect(x + (flip ? 5 : -2), y, 2, 1, body);
    rect(x + (flip ? 5 : -2), y + 2, 2, 1, body);
    rect(x + (flip ? 1 : 3), y + 1, 1, 1, "#1f2a26");
  };
  fish(w * 0.18, 8, "#ff7a1a", false);
  fish(w * 0.24, 12, "#f2c14e", false);
  fish(w * 0.71, 6, "#ff7a1a", true);

  const subX = Math.round(w * 0.45);
  rect(subX, 11, 18, 6, "#f2c14e");
  rect(subX + 1, 10, 16, 1, "#f2c14e");
  rect(subX + 1, 17, 16, 1, "#f2c14e");
  rect(subX + 6, 7, 4, 3, "#f2c14e");
  rect(subX + 8, 5, 1, 2, "#3b3a40");
  rect(subX + 8, 5, 3, 1, "#3b3a40");
  for (const px of [3, 8, 13]) {
    rect(subX + px, 12, 3, 3, "#3b3a40");
    rect(subX + px + 1, 13, 1, 1, "#8fd3ff");
  }
  rect(subX - 2, 12, 2, 4, "#3b3a40");
  rect(subX - 4, 11, 2, 1, "#ffffff", "sky");
  rect(subX - 6, 9, 1, 1, "#ffffff", "sky");
  rect(subX + 19, 6, 1, 1, "#d2e2ea", "sky");
  rect(subX + 20, 3, 1, 1, "#d2e2ea", "sky");

  const chestX = Math.round(w * 0.86);
  rect(chestX, 20, 10, 5, "#9a7d58");
  rect(chestX, 18, 10, 2, "#7a5f40");
  rect(chestX, 22, 10, 1, "#f2c14e");
  rect(chestX + 4, 21, 2, 2, "#ffd84a");
  rect(chestX + 2, 17, 1, 1, "#ffd84a", "sky");
  rect(chestX + 7, 16, 1, 1, "#ffd84a", "sky");

  const crabX = Math.round(w * 0.3);
  rect(crabX, 24, 6, 2, "#ff7a1a");
  rect(crabX - 1, 23, 1, 1, "#ff7a1a");
  rect(crabX + 6, 23, 1, 1, "#ff7a1a");
  rect(crabX + 1, 23, 1, 1, "#1f2a26");
  rect(crabX + 4, 23, 1, 1, "#1f2a26");
  return out;
}
