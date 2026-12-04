// What the Electron build adds to the page (electron/preload.cjs). In a browser there is no bridge
// and the browser's own device chooser is used.

export interface BluetoothDeviceInfo {
  id: string;
  name: string;
}

export interface DesktopBridge {
  /** Call before every requestDevice(). */
  beginBluetoothScan(): void;
  /** The listener gets the whole list again each time the scan finds something; null stops listening. */
  onBluetoothDevices(listener: ((devices: BluetoothDeviceInfo[]) => void) | null): void;
  /** Answers the pending requestDevice(); an empty id cancels it. */
  chooseBluetoothDevice(id: string): void;
}

export const desktop = (): DesktopBridge | null => (globalThis as { desktop?: DesktopBridge }).desktop ?? null;

const MAC = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i;
let chosenId = "";

export function chooseDevice(id: string) {
  chosenId = id;
  desktop()?.chooseBluetoothDevice(id);
}

/** On Windows and Linux, Electron identifies a device by its Bluetooth address (on macOS by an opaque UUID). */
export function chosenDeviceMac(): string | null {
  return MAC.test(chosenId) ? chosenId.toUpperCase() : null;
}
