const RECTS: readonly (readonly [number, number, number, number, string])[] = [
  [0, 12, 34, 4, "#8fb3c9"],
  [3, 14, 5, 1, "#d2e2ea"],
  [20, 13, 6, 1, "#d2e2ea"],
  [5, 10, 24, 3, "#5c7fb8"],
  [7, 9, 20, 1, "#5c7fb8"],
  [8, 6, 5, 3, "#ff7a1a"],
  [13, 6, 5, 3, "#f2c14e"],
  [18, 6, 5, 3, "#5aa58a"],
  [8, 3, 5, 3, "#5c7fb8"],
  [24, 4, 3, 5, "#dfe7ee"],
  [24, 3, 3, 1, "#3b3a40"],
  [27, 1, 2, 1, "#3b3a40"],
  [29, 2, 1, 1, "#3b3a40"],
  [30, 1, 2, 1, "#3b3a40"],
];

export function PixelShip() {
  return (
    <svg className="pixel-ship" viewBox="0 0 34 16" shapeRendering="crispEdges" aria-hidden="true">
      {RECTS.map(([x, y, w, h, fill]) => (
        <rect key={`${x}:${y}`} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </svg>
  );
}
