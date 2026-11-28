import { Link, Outlet } from "@tanstack/react-router";
import { Badge } from "../../components/Badge";
import { Icon } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { harborRects, HARBOR } from "../../components/harbor";
import { usePixelBackground } from "../../components/HarborScene";
import { OCEAN, oceanRects } from "../../components/ocean";
import { desktop } from "../../desktop";
import { useHealth, useScan } from "../catalog/hooks";
import { DockRail, useDockPadding } from "../panels/DockRail";
import { TABS } from "./tabs";

export function Shell() {
  const health = useHealth();
  const scan = useScan();
  const pad = useDockPadding();
  const harbor = usePixelBackground<HTMLElement>(harborRects, HARBOR.rows);
  const ocean = usePixelBackground<HTMLElement>(oceanRects, OCEAN.rows);
  return (
    <div className={`app ${pad.left ? "pad-left" : ""} ${pad.right ? "pad-right" : ""}`}>
      <div className="chrome">
      <header ref={harbor} className="topbar" onDoubleClick={(e) => e.target === e.currentTarget && desktop.toggleMaximize()}>
        <img src="./logo.svg" alt="" className="logo" width={28} height={28} />
        <div className="brand">
          <strong>Ports Manager</strong>
          <span className={`status ${health.isSuccess ? "status-ok" : "status-down"}`}>{health.isSuccess ? `${health.data.listeners} listening` : "backend offline"}</span>
        </div>
        <div className="topbar-tools">
          {health.data && <Badge text={health.data.mode} tone="accent" />}
          <IconButton icon="refresh" label="Rescan now" onClick={() => scan.mutate()} disabled={scan.isPending} />
        </div>
      </header>
      <nav className="tabs" aria-label="Sections">
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} className="tab" activeProps={{ className: "tab tab-on" }} activeOptions={{ exact: true }}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
      </div>
      <div className="scroller">
        <main className="content">
          <Outlet />
        </main>
        <footer ref={ocean} className="seabed" aria-hidden="true" />
      </div>
      <DockRail side="left" />
      <DockRail side="right" />
    </div>
  );
}
