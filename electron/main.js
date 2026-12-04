// Electron shell around the web app: serves the Vite build and stands in for the browser's Bluetooth chooser.

import { app, BrowserWindow, ipcMain, net, protocol, shell } from "electron";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(here, "..", "dist");
const APP_ORIGIN = "app://gan-cube-trainer";
const DEV_URL = "http://localhost:5173";
const isDev = process.argv.includes("--dev");

// Lets the page read the cube's MAC address from Bluetooth advertisements (watchAdvertisements),
// the same thing as "Experimental Web Platform features" in chrome://flags.
app.commandLine.appendSwitch("enable-experimental-web-platform-features");

// file:// pages get neither module workers nor a stable localStorage origin, so the build is served
// from a scheme of its own that Chromium treats like https.
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } },
]);

function serveDist() {
  protocol.handle("app", (request) => {
    const { pathname } = new URL(request.url);
    const file = path.join(distDir, pathname === "/" ? "index.html" : decodeURIComponent(pathname));
    if (!file.startsWith(distDir + path.sep)) return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

/**
 * Electron shows no device chooser of its own. The list goes to the page, which draws one and answers
 * with "bluetooth:choose" (an empty id cancels).
 */
function wireBluetoothChooser(win) {
  let answer = null;
  let cancelled = false;

  win.webContents.on("select-bluetooth-device", (event, devices, callback) => {
    event.preventDefault();
    if (cancelled) {
      callback("");
      return;
    }
    answer = callback;
    win.webContents.send(
      "bluetooth:devices",
      devices.map((d) => ({ id: d.deviceId, name: d.deviceName })),
    );
  });

  ipcMain.on("bluetooth:begin", (event) => {
    if (event.sender !== win.webContents) return;
    answer = null;
    cancelled = false;
  });

  ipcMain.on("bluetooth:choose", (event, id) => {
    if (event.sender !== win.webContents || typeof id !== "string") return;
    if (answer) {
      answer(id);
      answer = null;
    } else if (id === "") {
      // Cancelled before the first device was found: turn the scan down as soon as it reports.
      cancelled = true;
    }
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#12151a",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(here, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  wireBluetoothChooser(win);

  // Links leave for the real browser; the app itself never navigates away.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(isDev ? DEV_URL : APP_ORIGIN)) event.preventDefault();
  });

  void win.loadURL(isDev ? DEV_URL : `${APP_ORIGIN}/`);
}

app.whenReady().then(() => {
  serveDist();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
