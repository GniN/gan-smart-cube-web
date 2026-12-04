// The Bluetooth device chooser of the Electron build, which has none of its own.

import { chooseDevice, type BluetoothDeviceInfo, type DesktopBridge } from "../cube/desktop";
import { t } from "../i18n";
import { h } from "./dom";

export interface DevicePicker {
  /** Rejects the way requestDevice() does when its chooser is dismissed. */
  cancelled: Promise<never>;
  close(): void;
}

export function openDevicePicker(bridge: DesktopBridge): DevicePicker {
  const dialog = document.getElementById("device-dialog") as HTMLDialogElement;
  let cancel = () => {};
  const cancelled = new Promise<never>((_, reject) => {
    cancel = () => {
      close();
      chooseDevice("");
      reject(new DOMException("Device chooser cancelled", "NotFoundError"));
    };
  });

  const close = () => {
    bridge.onBluetoothDevices(null);
    if (dialog.open) dialog.close();
  };

  const render = (devices: BluetoothDeviceInfo[]) => {
    dialog.replaceChildren(
      h("h2", {}, t("pickTitle")),
      devices.length
        ? h(
            "div",
            { class: "device-list" },
            ...devices.map((d) =>
              h(
                "button",
                {
                  onclick: () => {
                    close();
                    chooseDevice(d.id);
                  },
                },
                d.name || d.id,
              ),
            ),
          )
        : h("p", { class: "muted" }, t("pickScanning")),
      h("div", { class: "actions" }, h("button", { onclick: cancel }, t("cancel"))),
    );
  };

  bridge.beginBluetoothScan();
  bridge.onBluetoothDevices(render);
  dialog.oncancel = cancel;
  render([]);
  dialog.showModal();
  return { cancelled, close };
}
