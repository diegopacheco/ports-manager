import { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, shell, Tray } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { startBackend, type Backend } from "./backend";
import { DEFAULT_SIZE, parseWindowState, underTray, visibleOn, type Bounds, type WindowState } from "./bounds";

const PORT = Number(process.env["PM_PORT"] || 4747);
const here = dirname(fileURLToPath(import.meta.url));
const resources = process.resourcesPath;
const stateFile = () => join(app.getPath("userData"), "window-state.json");

let tray: Tray | null = null;
let win: BrowserWindow | null = null;
let backend: Backend | null = null;
let normalBounds: Bounds | null = null;
let booted = false;

function loadState(): WindowState | null {
  try {
    return parseWindowState(readFileSync(stateFile(), "utf8"));
  } catch {
    return null;
  }
}

function saveState(): void {
  if (win === null || win.isDestroyed()) return;
  const maximized = normalBounds !== null;
  const state: WindowState = { bounds: normalBounds ?? win.getBounds(), maximized };
  writeFileSync(stateFile(), JSON.stringify(state));
}

function placeWindow(w: BrowserWindow): void {
  const saved = loadState();
  const displays = screen.getAllDisplays().map((d) => d.workArea);
  if (saved !== null && visibleOn(saved.bounds, displays)) {
    w.setBounds(saved.bounds);
    if (saved.maximized) maximize(w);
    return;
  }
  const trayBounds = tray?.getBounds() ?? { x: 0, y: 0, width: 0, height: 0 };
  w.setBounds(underTray(trayBounds, screen.getDisplayNearestPoint({ x: trayBounds.x, y: trayBounds.y }).workArea));
}

function maximize(w: BrowserWindow): void {
  normalBounds = w.getBounds();
  w.setBounds(screen.getDisplayMatching(normalBounds).workArea);
}

function toggleMaximize(): void {
  if (win === null) return;
  if (normalBounds !== null) {
    win.setBounds(normalBounds);
    normalBounds = null;
  } else maximize(win);
  saveState();
}

function createWindow(): BrowserWindow {
  const w = new BrowserWindow({
    ...DEFAULT_SIZE,
    minWidth: 380,
    minHeight: 420,
    show: false,
    frame: false,
    resizable: true,
    movable: true,
    skipTaskbar: true,
    fullscreenable: false,
    backgroundColor: "#f6f7fb",
    webPreferences: { preload: join(here, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const persist = () => {
    clearTimeout(timer);
    timer = setTimeout(saveState, 300);
  };
  w.on("moved", persist);
  w.on("resized", persist);
  w.on("blur", () => {
    if (booted && !w.webContents.isDevToolsOpened()) w.hide();
  });
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  return w;
}

function show(): void {
  if (win === null) return;
  if (!win.isVisible()) placeWindow(win);
  win.show();
  win.focus();
}

function toggle(): void {
  if (win?.isVisible()) win.hide();
  else show();
}

function installMenu(): void {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: "appMenu" },
      { role: "editMenu" },
      { label: "View", submenu: [{ role: "reload" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomIn", accelerator: "CommandOrControl+=", visible: false }, { role: "zoomOut" }] },
    ]),
  );
}

function trayIcon(): Electron.NativeImage {
  const icon = nativeImage.createFromPath(join(resources, "trayTemplate.png"));
  icon.setTemplateImage(true);
  return icon;
}

async function boot(): Promise<void> {
  if (win === null) return;
  const report = (step: string, state: string, detail: string) => win?.webContents.send("pm:boot", step, state, detail);
  await win.loadFile(join(resources, "boot.html"));
  show();
  try {
    backend = await startBackend(resources, PORT, report);
    await win.loadURL(`${backend.url}/`);
    report("ui", "ready", "");
  } catch (e) {
    report("ui", "failed", e instanceof Error ? e.message : String(e));
  } finally {
    booted = true;
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", show);
  app.whenReady().then(async () => {
    app.dock?.hide();
    installMenu();
    ipcMain.on("pm:toggle-maximize", toggleMaximize);
    tray = new Tray(trayIcon());
    tray.setToolTip("Ports Manager");
    tray.on("click", toggle);
    tray.on("right-click", () =>
      tray?.popUpContextMenu(Menu.buildFromTemplate([{ label: "Open Ports Manager", click: show }, { type: "separator" }, { label: "Quit Ports Manager", click: () => app.quit() }])),
    );
    win = createWindow();
    await boot();
  });
  app.on("window-all-closed", () => undefined);
  app.on("before-quit", () => {
    saveState();
    backend?.stop();
  });
}
