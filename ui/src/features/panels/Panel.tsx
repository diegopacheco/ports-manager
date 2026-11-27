import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "../../components/IconButton";
import { usePanels } from "./PanelsContext";
import { sideOf, type Side } from "./state";

type PanelProps = {
  readonly id: string;
  readonly title: string;
  readonly actions?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
};

export function Panel({ id, title, actions, className = "", children }: PanelProps) {
  const { state, hide } = usePanels();
  const [expanded, setExpanded] = useState(false);
  const [leaving, setLeaving] = useState<Side | null>(null);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  if (state[id] !== undefined) return null;

  const onHide = () => {
    const rect = ref.current?.getBoundingClientRect();
    const side = sideOf(rect === undefined ? 0 : rect.left + rect.width / 2, window.innerWidth);
    setExpanded(false);
    setLeaving(side);
    window.setTimeout(() => {
      setLeaving(null);
      hide({ id, title, side });
    }, 200);
  };

  const classes = ["panel", className, expanded ? "panel-expanded" : "", leaving ? `panel-leaving-${leaving}` : ""].filter(Boolean).join(" ");
  return (
    <>
      {expanded && <div className="panel-scrim" onClick={() => setExpanded(false)} />}
      <section ref={ref} className={classes} aria-label={title}>
        <header className="panel-head">
          <h2>{title}</h2>
          <div className="panel-tools">
            {actions}
            <IconButton icon={expanded ? "collapse" : "expand"} label={expanded ? "Collapse" : "Expand"} onClick={() => setExpanded((v) => !v)} />
            <IconButton icon="hide" label="Hide" onClick={onHide} />
          </div>
        </header>
        <div className="panel-body">{children}</div>
      </section>
    </>
  );
}
