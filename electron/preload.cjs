// The page's only door to the Electron side: the Bluetooth device chooser. See src/cube/desktop.ts.

const { contextBridge, ipcRenderer } = require("electron");

let onDevices = null;
ipcRenderer.on("bluetooth:devices", (_event, devices) => onDevices?.(devices));

contextBridge.exposeInMainWorld("desktop", {
  beginBluetoothScan: () => ipcRenderer.send("bluetooth:begin"),
  onBluetoothDevices: (listener) => {
    onDevices = listener;
  },
  chooseBluetoothDevice: (id) => ipcRenderer.send("bluetooth:choose", id),
});
