import { useEffect, useRef } from "react";
import { HARBOR, harborRects } from "./harbor";

export function useHarborBackground<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!el || !ctx) return;
    let painted = 0;
    const paint = () => {
      const width = Math.max(1, Math.ceil(el.clientWidth / HARBOR.scale));
      if (width === painted) return;
      painted = width;
      canvas.width = width;
      canvas.height = HARBOR.rows;
      for (const r of harborRects(width)) {
        ctx.fillStyle = r.color;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      el.style.backgroundImage = `url(${canvas.toDataURL()})`;
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}
