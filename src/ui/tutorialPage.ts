import type { TwistyPlayer } from "cubing/twisty";
import { formatTime } from "../analysis/stats";
import { createDemoPlayer } from "../cube/view";
import { pick, t } from "../i18n";
import type { AlgFollower } from "../session/follow";
import { CASES, casesOf, GROUPS, type TutorialCase } from "../tutorial/cases";
import { usableCases, type Usable } from "../tutorial/match";
import type { CubeMove } from "../cube/source";
import { CaseTrainer, type TrainerDeps } from "../tutorial/trainer";
import { viewedState } from "../cube/alg";
import { llCase } from "../tutorial/algs";
import { algPicker } from "./algPicker";
import { casePreview } from "./casePreview";
import { fill, h, moveRow } from "./dom";
import { turnArrow } from "./turnArrow";
import type { Page } from "./timerPage";

export class TutorialPage implements Page {
  private root!: HTMLElement;
  trainer: CaseTrainer | null = null;
  private dynamic: HTMLElement | null = null;
  private demo: TwistyPlayer | null = null;
  /** The case list's cards, by case id, and the section listing what fits the cube right now. */
  private cards = new Map<string, HTMLElement>();
  private usableBox: HTMLElement | null = null;
  private usableKey = "";

  constructor(
    private deps: Omit<TrainerDeps, "onChange">,
    private isConnected: () => boolean,
    /** Tells the app that the case (and so the highlighting of the 3D cube) changed. */
    private onCaseChange: () => void,
  ) {}

  mount(container: HTMLElement) {
    this.root = container;
    this.build();
  }

  unmount() {
    this.trainer?.stop();
    this.trainer = null;
  }

  tick() {}

  /** Language changed or connection changed: rebuild everything. */
  rebuild() {
    this.build();
  }

  /** @param livePrefix set when the cube is in this case already: follow it there instead of drilling. */
  private open(tcase: TutorialCase | null, livePrefix: string | null = null) {
    this.trainer?.stop();
    this.trainer = tcase ? new CaseTrainer(tcase, { ...this.deps, onChange: () => this.update() }, livePrefix) : null;
    this.build();
    this.onCaseChange();
    if (this.trainer && this.isConnected()) void this.trainer.start();
  }

  /** Called when a cube gets connected while a case is open. */
  connectionChanged() {
    if (this.trainer && this.isConnected()) void this.trainer.start();
    this.build();
  }

  handleMove(move: CubeMove, stateAfter: string) {
    if (this.trainer) this.trainer.handleMove(move, stateAfter);
    else this.markUsable();
  }

  private card(c: TutorialCase, usable?: Usable): HTMLElement {
    const el = h(
      "button",
      { class: "case", "data-case": c.id },
      casePreview(c),
      h(
        "div",
        { class: "case-text" },
        h("div", {}, pick(c.name)),
        h("div", { class: "muted small mono" }, c.alg),
        h("div", { class: "usable-note small" }),
      ),
    );
    el.classList.toggle("usable", !!usable);
    el.querySelector(".usable-note")!.textContent = usable
      ? `✓ ${t("usableBadge")}${usable.prefix ? ` · ${t("usableFirst", { moves: usable.prefix })}` : ""}`
      : "";
    el.onclick = () => this.open(c, usable ? usable.prefix : null);
    return el;
  }

  /** Mark the cases that fit the connected cube as it is, and list them at the top. */
  private markUsable() {
    if (this.trainer || !this.usableBox) return;
    const usable: Usable[] = this.isConnected() ? usableCases(this.deps.getState()) : [];
    const key = usable.map((u) => `${u.caseId}:${u.prefix}`).join("|");
    if (key === this.usableKey) return;
    this.usableKey = key;
    const byId = new Map(usable.map((u) => [u.caseId, u]));
    // Cards are replaced rather than patched: a card carries its own click target.
    for (const c of CASES) {
      const old = this.cards.get(c.id);
      if (!old || (!old.classList.contains("usable") && !byId.has(c.id))) continue;
      const next = this.card(c, byId.get(c.id));
      old.replaceWith(next);
      this.cards.set(c.id, next);
    }
    // The top list shows each fitting case once: the full F2L set already covers the basic examples.
    const top = CASES.filter((c) => byId.has(c.id) && c.group !== "f2l");
    const shown = top.length ? top : CASES.filter((c) => byId.has(c.id));
    this.usableBox.hidden = shown.length === 0;
    fill(
      this.usableBox,
      h("h2", {}, t("usableNow")),
      h("p", { class: "muted" }, t("usableHint")),
      h(
        "div",
        { class: "case-list" },
        shown.map((c) => this.card(c, byId.get(c.id))),
      ),
    );
  }

  private build() {
    this.dynamic = null;
    this.demo = null;
    this.cards.clear();
    this.usableBox = null;
    this.usableKey = "?";
    if (!this.trainer) {
      this.usableBox = h("section", { class: "group usable-now", id: "usable-now" });
      this.root.replaceChildren(
        h("p", { class: "muted" }, t("tutorialIntro")),
        this.usableBox,
        ...GROUPS.map((g) =>
          h(
            "section",
            { class: "group" },
            h("h2", {}, pick(g.name), h("span", { class: "muted small" }, ` · ${t("cases", { n: casesOf(g.id).length })}`)),
            h("p", { class: "muted" }, pick(g.intro)),
            h(
              "div",
              { class: "case-list" },
              casesOf(g.id).map((c) => {
                const el = this.card(c);
                this.cards.set(c.id, el);
                return el;
              }),
            ),
          ),
        ),
      );
      this.markUsable();
      return;
    }
    const c = this.trainer.tcase;
    this.demo = createDemoPlayer(c.alg, c.highlight);
    this.dynamic = h("div", { id: "drill" });
    fill(
      this.root,
      h("div", { class: "actions" }, h("button", { id: "back", onclick: () => this.open(null) }, t("back"))),
      h("h2", {}, pick(c.name)),
      h("p", {}, pick(c.note)),
      h("p", { class: "muted small" }, t("holdNote")),
      llCase(c.id) ? h("div", {}, h("h3", {}, t("myAlg")), algPicker(c.id, () => this.open(c))) : null,
      h("div", { class: "demo" }, h("h3", {}, t("demo")), this.demo),
      this.dynamic,
    );
    this.update();
  }

  private followerRows(f: AlgFollower, active: boolean): HTMLElement[] {
    const out: HTMLElement[] = [
      moveRow(f.steps.map((step, i) => ({ text: step.text, status: active ? f.status(i) : "pending" })), "big"),
    ];
    if (active && f.hasMistake)
      out.push(h("p", { class: "hint warn", id: "hint" }, t("undo") + " ", h("b", {}, f.fixMoves().join(" "))));
    else if (active && f.partial)
      out.push(h("p", { class: "hint", id: "hint" }, t("remaining") + " ", h("b", {}, f.remainingInGroup().join(" "))));
    const next = active ? f.nextMove() : null;
    if (next)
      out.push(
        h(
          "div",
          { class: "next-turn" + (f.hasMistake ? " warn" : ""), id: "next-turn" },
          turnArrow(next, viewedState(this.deps.getState(), f.frame)),
          h("div", { class: "next-turn-label" }, next),
        ),
      );
    return out;
  }

  update() {
    const tr = this.trainer;
    if (!tr) this.markUsable();
    if (!tr || !this.dynamic) return;
    const out: HTMLElement[] = [];
    if (!this.isConnected()) {
      out.push(h("p", { class: "notice" }, t("connectFirst")));
      out.push(h("h3", {}, t("algorithm")), ...this.followerRows(tr.solution, false));
      this.dynamic.replaceChildren(...out);
      return;
    }

    // Stage 1: get into the case
    out.push(h("h3", { class: tr.phase === "setup" ? "active" : "" }, t("stage1")));
    if (tr.live) out.push(h("p", { class: "ok", id: "setup-done" }, "✓ " + t("liveReady")));
    else if (tr.phase === "loading") out.push(h("p", { class: "muted" }, t("setupLoading")));
    else if (tr.phase === "error") out.push(h("p", { class: "notice warn" }, t("setupError")));
    else if (tr.phase === "setup") out.push(...this.followerRows(tr.setup!, true));
    else out.push(h("p", { class: "ok", id: "setup-done" }, "✓ " + t("setupDone")));

    // Stage 2: solve it
    const solving = tr.phase === "ready" || tr.phase === "solving" || tr.phase === "done";
    out.push(h("h3", { class: solving && tr.phase !== "done" ? "active" : "" }, t("stage2")));
    out.push(...this.followerRows(tr.solution, solving && tr.phase !== "done"));
    if (tr.phase === "done" && tr.result) {
      const r = tr.result;
      out.push(
        h(
          "p",
          { class: "ok", id: "drill-result" },
          `✓ ${t("drillDone")} ${formatTime(r.timeMs)} · ${r.turns} ${t("turns")} · ${r.tps > 0 ? r.tps.toFixed(2) : "-"} ${t("tps")}`,
        ),
      );
      if (r.ownSolution) out.push(h("p", { class: "muted" }, t("ownSolution")));
    }
    if (tr.attempts > 0) out.push(h("p", { class: "muted small" }, t("attempts", { n: tr.attempts })));

    const index = CASES.indexOf(tr.tcase);
    const next = CASES[index + 1];
    out.push(
      h(
        "div",
        { class: "actions" },
        h(
          "button",
          { class: tr.phase === "done" ? "primary" : "", id: "again", onclick: () => void tr.start() },
          tr.phase === "done" ? t("again") : t("restart"),
        ),
        next ? h("button", { id: "next-case", onclick: () => this.open(next) }, t("nextCase")) : null,
      ),
    );
    this.dynamic.replaceChildren(...out);
  }
}
