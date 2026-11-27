import { useEffect, useRef } from "react";
import type { Rect } from "./harbor";

export function usePixelBackground<T extends HTMLElement>(draw: (width: number) => readonly Rect[], rows: number, scale = 3) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!el || !ctx) return;
    let painted = 0;
    const paint = () => {
      const width = Math.max(1, Math.ceil(el.clientWidth / scale));
      if (width === painted) return;
      painted = width;
      canvas.width = width;
      canvas.height = rows;
      for (const r of draw(width)) {
        ctx.fillStyle = r.color;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      el.style.backgroundImage = `url(${canvas.toDataURL()})`;
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    return () => observer.disconnect();
  }, [draw, rows, scale]);
  return ref;
}
