const PALETTE: Readonly<Record<string, string>> = {
  X: "#3b3a40",
  b: "#bfe0f0",
  l: "#ffffff",
  O: "#c2570c",
  Y: "#ff7a1a",
  y: "#f2c14e",
  g: "#5aa58a",
};

const ICONS = {
  discovery: [
    "..XXXX......",
    ".XbbbbX.....",
    "XbllbbbX....",
    "XblbbbbX....",
    "XbbbbbbX....",
    "XbbbbbbX....",
    ".XbbbbX.....",
    "..XXXXyy....",
    "......yyy...",
    ".......yyy..",
    "........yyy.",
    ".........yy.",
  ],
  "auto-registry": [
    "....XXXX....",
    "...X....X...",
    "..X......X..",
    "..X......X..",
    ".OOOOOOOOOO.",
    ".OYYYYYYYYO.",
    ".OYYYXXYYYO.",
    ".OYYYXXYYYO.",
    ".OYYYYXYYYO.",
    ".OYYYYXYYYO.",
    ".OYYYYYYYYO.",
    ".OOOOOOOOOO.",
  ],
} as const;

export type PixelIconName = keyof typeof ICONS;

export function PixelIcon({ name, size = 36 }: { readonly name: PixelIconName; readonly size?: number }) {
  const rows = ICONS[name];
  return (
    <svg className="pixel-icon" width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => (PALETTE[c] ? <rect key={`${x}:${y}`} x={x} y={y} width={1} height={1} fill={PALETTE[c]} /> : null)))}
    </svg>
  );
}
