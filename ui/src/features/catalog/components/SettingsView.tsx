import { MODES, type Mode } from "../../../../../contract/types";
import { PixelIcon } from "../../../components/PixelIcon";
import { Panel } from "../../panels/Panel";
import { useMode, useSetMode } from "../hooks";

const ABOUT: Readonly<Record<Mode, string>> = {
  discovery: "Watch every port on the machine, kind and minikube, and keep the history. Only ports you register or reserve are held.",
  "auto-registry": "Everything discovery does, plus every app found listening is registered to its port, so next free port never hands that port to anyone else even after the app stops.",
};

export function SettingsView() {
  const { data } = useMode();
  const setMode = useSetMode();
  return (
    <Panel id="settings" title="Catalog mode">
      <div className="modes">
        {MODES.map((m) => (
          <label key={m} className={`mode ${data === m ? "mode-on" : ""}`}>
            <input type="radio" name="mode" checked={data === m} onChange={() => setMode.mutate(m)} />
            <PixelIcon name={m} />
            <span className="mode-title">{m}</span>
            <span className="muted">{ABOUT[m]}</span>
          </label>
        ))}
      </div>
      {setMode.error && <p className="error">{setMode.error.message}</p>}
    </Panel>
  );
}
