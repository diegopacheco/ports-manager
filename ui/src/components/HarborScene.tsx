import { useEffect, useRef } from "react";
import { HARBOR, harborRects } from "./harbor";

export function HarborScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const paint = () => {
      canvas.width = Math.max(1, Math.ceil(canvas.clientWidth / HARBOR.scale));
      canvas.height = HARBOR.rows;
      ctx.imageSmoothingEnabled = false;
      for (const r of harborRects(canvas.width)) {
        ctx.fillStyle = r.color;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} className="harbor" aria-hidden="true" />;
}
