// Wires the cube, the 3D view and the pages together.

import { Frame } from "../cube/alg";
import { bluetoothAvailable, connectGan, forgetMacAddresses } from "../cube/connection";
import { desktop } from "../cube/desktop";
import { SimulatedCube } from "../cube/simulator";
import { pathBetween, randomScramble, solveState } from "../cube/solver";
import type { CubeHandlers, CubeSource } from "../cube/source";
import { CubeTracker } from "../cube/tracker";
import { CubeView } from "../cube/view";
import { getLang, setLang, t } from "../i18n";
import { SolveSession } from "../session/solve";
import { addSolve } from "../storage/history";
import type { Highlight } from "../tutorial/cases";
import { openDevicePicker } from "./devicePicker";
import { fill, h } from "./dom";
import { HistoryPage } from "./historyPage";
import { SolverPage } from "./solverPage";
import { TimerPage, type Page } from "./timerPage";
import { TutorialPage } from "./tutorialPage";

type PageId = "timer" | "tutorial" | "solver" | "history";

const WHITE_DOWN_KEY = "gan-trainer:white-down";

export class App {
  private source: CubeSource | null = null;
  private connecting = false;
  private battery: number | null = null;
  private error = "";
  private pageId: PageId = "timer";
  private whiteDown = localStorage.getItem(WHITE_DOWN_KEY) !== "0";

  private tracker = new CubeTracker(solveState);
  private view: CubeView;
  private viewKey = "";
  private session: SolveSession;
  private timerPage: TimerPage;
  private tutorialPage: TutorialPage;
  private historyPage = new HistoryPage();
  private solverPage: SolverPage;

  private header = document.getElementById("header")!;
  private panel = document.getElementById("panel")!;
  private cubeFooter = document.getElementById("cube-footer")!;

  constructor() {
    this.view = new CubeView(document.getElementById("cube")!);
    const isConnected = () => this.source !== null && this.tracker.synced;
    this.session = new SolveSession({
      now: () => performance.now(),
      getState: () => this.tracker.state,
      makeScramble: randomScramble,
      pathBetween,
      onChange: () => {
        this.syncView();
        if (this.pageId === "timer") this.timerPage.update();
      },
      onFinished: addSolve,
    });
    this.timerPage = new TimerPage(this.session, isConnected, () => this.tracker.state);
    this.tutorialPage = new TutorialPage({ getState: () => this.tracker.state, pathBetween }, isConnected, () =>
      this.syncView(true),
    );

    this.solverPage = new SolverPage(() => this.tracker.state, isConnected);

    this.tracker.onMove = (move, stateAfter) => {
      this.view.addMove(move.move);
      if (this.pageId === "timer") this.session.handleMove(move, stateAfter);
      else if (this.pageId === "tutorial") this.tutorialPage.trainer?.handleMove(move, stateAfter);
      else if (this.pageId === "solver") this.solverPage.handleMove(move, stateAfter);
    };
    this.tracker.onResync = () => {
      this.syncView(true);
      this.renderCubeFooter();
      if (this.pageId === "tutorial") this.tutorialPage.connectionChanged();
      else this.page.update();
    };

    window.addEventListener("keydown", (e) => this.onKey(e));
    const loop = () => {
      this.page.tick();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    setLang(getLang());
    this.renderAll();
    this.page.mount(this.panel);
    this.syncView(true);

    // Hooks for automated tests and for poking around in the console.
    (window as unknown as Record<string, unknown>).__app = this;
  }

  private get page(): Page {
    if (this.pageId === "timer") return this.timerPage;
    if (this.pageId === "tutorial") return this.tutorialPage;
    return this.pageId === "solver" ? this.solverPage : this.historyPage;
  }

  // ---- 3D view -------------------------------------------------------------------------------

  /** Scrambles are written for white on top; everything else is shown the way the cube is held to solve. */
  private wantFlip(): boolean {
    if (this.pageId === "tutorial" || this.pageId === "solver") return true;
    if (this.pageId === "timer" && (this.session.phase === "scrambling" || this.session.phase === "preparing"))
      return false;
    return this.whiteDown;
  }

  private wantHighlight(): Highlight {
    return this.pageId === "tutorial" ? (this.tutorialPage.trainer?.tcase.highlight ?? "full") : "full";
  }

  /** Redraw the cube when the way it should be shown has changed (or always, with `force`). */
  private syncView(force = false) {
    const flip = this.wantFlip();
    const highlight = this.wantHighlight();
    const key = `${flip}|${highlight}`;
    if (!force && key === this.viewKey) return;
    this.viewKey = key;
    this.tracker.compact();
    this.view.show(this.tracker.baseline ?? "", this.tracker.baseline === null ? [] : this.tracker.history, flip, highlight);
    if (this.source instanceof SimulatedCube) this.source.frame = flip ? Frame.whiteDown() : Frame.raw();
  }

  // ---- connection ----------------------------------------------------------------------------

  private handlers(): CubeHandlers {
    return {
      onMove: (m) => this.tracker.handleMove(m),
      onFacelets: (f) => this.tracker.handleFacelets(f),
      onBattery: (level) => {
        this.battery = level;
        this.renderHeader();
      },
      onDisconnect: () => {
        this.source = null;
        this.battery = null;
        this.tracker.synced = false;
        this.session.cancel();
        this.renderAll();
        this.page.update();
      },
    };
  }

  private async connect() {
    if (!bluetoothAvailable()) {
      this.error = t("noBluetooth");
      this.renderHeader();
      return;
    }
    this.connecting = true;
    this.error = "";
    this.renderHeader();
    // Electron has no device chooser of its own; in a browser the bridge is absent and Chrome shows its own.
    const bridge = desktop();
    const picker = bridge ? openDevicePicker(bridge) : null;
    try {
      const connecting = connectGan(this.handlers(), (name) => this.askMac(name));
      // Cancelling the chooser ends the wait at once, even when the scan itself takes a while to stop.
      connecting.catch(() => {});
      this.source = await (picker ? Promise.race([connecting, picker.cancelled]) : connecting);
    } catch (e) {
      picker?.close();
      // Closing the device chooser is not an error worth reporting.
      if (!(e instanceof DOMException && e.name === "NotFoundError"))
        this.error = t("connectFailed") + (e instanceof Error ? e.message : String(e));
    }
    this.connecting = false;
    this.renderAll();
  }

  private startSimulator() {
    this.error = "";
    this.source = new SimulatedCube(this.handlers());
    this.renderAll();
  }

  private askMac(deviceName: string): Promise<string | null> {
    const dialog = document.getElementById("mac-dialog") as HTMLDialogElement;
    return new Promise((resolve) => {
      const input = h("input", { type: "text", placeholder: t("macPlaceholder"), autocomplete: "off" });
      const finish = (value: string | null) => {
        dialog.close();
        resolve(value && /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(value.trim()) ? value : null);
      };
      dialog.replaceChildren(
        h("h2", {}, t("macTitle")),
        h("p", { class: "pre" }, t("macBody", { name: deviceName })),
        input,
        h(
          "div",
          { class: "actions" },
          h("button", { class: "primary", onclick: () => finish(input.value) }, t("ok")),
          h("button", { onclick: () => finish(null) }, t("cancel")),
        ),
      );
      dialog.oncancel = () => resolve(null);
      dialog.showModal();
    });
  }

  // ---- chrome --------------------------------------------------------------------------------

  private go(page: PageId) {
    if (page === this.pageId) return;
    this.page.unmount();
    if (this.pageId === "timer") this.session.cancel();
    this.pageId = page;
    this.renderHeader();
    this.page.mount(this.panel);
    this.syncView();
  }

  private onKey(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName) && e.key === " ") return;
    if (this.pageId !== "timer" || !this.source) return;
    if (e.key === " " && (this.session.phase === "idle" || this.session.phase === "done")) {
      e.preventDefault();
      void this.session.next();
    } else if (e.key === "Escape" && (this.session.phase === "scrambling" || this.session.phase === "inspecting")) {
      this.session.cancel();
    }
  }

  private renderAll() {
    this.renderHeader();
    this.renderCubeFooter();
    if (this.pageId === "tutorial") this.tutorialPage.rebuild();
    else if (this.panel.childElementCount) this.page.update();
  }

  private renderHeader() {
    const nav = (id: PageId, label: string) =>
      h("button", { class: "tab" + (this.pageId === id ? " active" : ""), "data-page": id, onclick: () => this.go(id) }, label);
    const status = this.source
      ? `${this.source.name}${this.battery != null ? ` · ${t("battery")} ${this.battery}%` : ""}`
      : this.connecting
        ? t("connecting")
        : t("notConnected");
    fill(
      this.header,
      h("h1", {}, t("appTitle")),
      h("nav", {}, nav("timer", t("navTimer")), nav("tutorial", t("navTutorial")),
        nav("solver", t("navSolver")),
        nav("history", t("navHistory")),
      ),
      h(
        "div",
        { class: "conn" },
        h("span", { class: "status" + (this.source ? " on" : ""), id: "conn-status" }, status),
        this.source
          ? h("button", { onclick: () => void this.source?.disconnect() }, t("disconnect"))
          : [
              h(
                "button",
                { class: "primary", id: "connect", disabled: this.connecting, onclick: () => void this.connect() },
                t("connect"),
              ),
              h("button", { id: "simulator", disabled: this.connecting, onclick: () => this.startSimulator() }, t("simulator")),
            ],
        h(
          "button",
          {
            id: "lang",
            onclick: () => {
              setLang(getLang() === "zh" ? "en" : "zh");
              document.title = t("appTitle");
              this.renderAll();
            },
          },
          getLang() === "zh" ? "English" : "中文",
        ),
      ),
      this.error ? h("p", { class: "notice warn wide" }, this.error) : null,
    );
    document.title = t("appTitle");
  }

  private renderCubeFooter() {
    const toggle = h("input", { type: "checkbox", id: "white-down" });
    toggle.checked = this.whiteDown;
    toggle.onchange = () => {
      this.whiteDown = toggle.checked;
      localStorage.setItem(WHITE_DOWN_KEY, this.whiteDown ? "1" : "0");
      this.syncView();
    };
    fill(
      this.cubeFooter,
      this.source && this.tracker.baseline === null ? h("p", { class: "muted" }, t("syncing")) : null,
      h("label", { class: "toggle" }, toggle, " " + t("whiteDown")),
      this.source
        ? h(
            "div",
            { class: "actions" },
            h(
              "button",
              { title: t("resetStateHint"), id: "reset-state", onclick: () => void this.source?.resetToSolved() },
              t("resetState"),
            ),
          )
        : h("div", { class: "actions" }, h("button", { onclick: () => forgetMacAddresses() }, t("forgetMac"))),
      this.source?.kind === "sim" ? h("p", { class: "muted small" }, t("simHint")) : null,
    );
  }
}
