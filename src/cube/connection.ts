// Bluetooth connection to a GAN smart cube through gan-web-bluetooth.

import { connectGanCube, type GanCubeConnection, type GanCubeEvent } from "gan-web-bluetooth";
import { chosenDeviceMac } from "./desktop";
import type { CubeHandlers, CubeSource } from "./source";

const MAC_KEY = "gan-trainer:mac:";

export const bluetoothAvailable = () => typeof navigator !== "undefined" && !!navigator.bluetooth;

export function forgetMacAddresses() {
  for (const key of Object.keys(localStorage)) if (key.startsWith(MAC_KEY)) localStorage.removeItem(key);
}

/**
 * @param askMac asks the user to type the cube's MAC address; called only when it cannot be found automatically.
 */
export async function connectGan(
  handlers: CubeHandlers,
  askMac: (deviceName: string) => Promise<string | null>,
): Promise<CubeSource> {
  let deviceName = "GAN";
  const conn: GanCubeConnection = await connectGanCube(async (device, isFallbackCall) => {
    deviceName = device.name ?? deviceName;
    const cached = localStorage.getItem(MAC_KEY + deviceName);
    if (cached) return cached;
    // First call: return null so the library tries to read the MAC from Bluetooth advertisements.
    if (!isFallbackCall) return null;
    // The desktop app usually knows the address already, from the device that was picked.
    const known = chosenDeviceMac();
    if (known) return known;
    const typed = await askMac(deviceName);
    return typed ? typed.trim().toUpperCase().replace(/-/g, ":") : null;
  });
  localStorage.setItem(MAC_KEY + (conn.deviceName || deviceName), conn.deviceMAC);

  conn.events$.subscribe((event: GanCubeEvent) => {
    switch (event.type) {
      case "MOVE":
        handlers.onMove({ move: event.move.trim(), cubeTs: event.cubeTimestamp, localTs: event.localTimestamp });
        break;
      case "FACELETS":
        handlers.onFacelets(event.facelets);
        break;
      case "BATTERY":
        handlers.onBattery(event.batteryLevel);
        break;
      case "DISCONNECT":
        handlers.onDisconnect();
        break;
    }
  });

  // The cube's moves are ignored by the library until the first FACELETS event arrives.
  await conn.sendCubeCommand({ type: "REQUEST_HARDWARE" });
  await conn.sendCubeCommand({ type: "REQUEST_FACELETS" });
  await conn.sendCubeCommand({ type: "REQUEST_BATTERY" });

  return {
    name: conn.deviceName || deviceName,
    kind: "gan",
    requestFacelets: () => conn.sendCubeCommand({ type: "REQUEST_FACELETS" }),
    async resetToSolved() {
      await conn.sendCubeCommand({ type: "REQUEST_RESET" });
      await conn.sendCubeCommand({ type: "REQUEST_FACELETS" });
    },
    disconnect: () => conn.disconnect(),
  };
}
