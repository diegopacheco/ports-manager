import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("pm", {
  toggleMaximize: () => ipcRenderer.send("pm:toggle-maximize"),
  onBoot: (cb: (step: string, state: string, detail: string) => void) => {
    ipcRenderer.on("pm:boot", (_e, step: string, state: string, detail: string) => cb(step, state, detail));
  },
});
