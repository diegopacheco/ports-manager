import { Icon } from "../../components/Icon";
import { usePanels } from "./PanelsContext";
import { dockedOn, type Side } from "./state";

export function DockRail({ side }: { readonly side: Side }) {
  const { state, restore } = usePanels();
  const docked = dockedOn(state, side);
  if (docked.length === 0) return null;
  return (
    <nav className={`dock dock-${side}`} aria-label={`Hidden panels on the ${side}`}>
      {docked.map((d) => (
        <button key={d.id} type="button" className="dock-tab" data-tip={`Restore ${d.title}`} onClick={() => restore(d.id)}>
          <Icon name={side === "left" ? "arrowRight" : "arrowLeft"} size={14} />
          <span>{d.title}</span>
        </button>
      ))}
    </nav>
  );
}

export function useDockPadding(): { readonly left: boolean; readonly right: boolean } {
  const { state } = usePanels();
  return { left: dockedOn(state, "left").length > 0, right: dockedOn(state, "right").length > 0 };
}
