// "What would CFOP do from here?": a plan from the cube's current state, followed live.

import { cfopProgress } from "../analysis/cfop";
import { planCfop, type PlanStep } from "../analysis/cfopSolver";
import { Frame, viewedState } from "../cube/alg";
import { SOLVED } from "../cube/model";
import type { CubeMove } from "../cube/source";
import { pick, t } from "../i18n";
import type { Strings } from "../i18n/strings";
import { AlgFollower } from "../session/follow";
import { getPrefs, llCasesOf, setPllMode, type LLGroup, type PllMode } from "../tutorial/algs";
import { algPicker } from "./algPicker";
import { h, moveRow } from "./dom";
import type { Page } from "./timerPage";
import { turnArrow } from "./turnArrow";

const WHITE_DOWN = Frame.whiteDown();

export class SolverPage implements Page {
  private root!: HTMLElement;
  private plan: PlanStep[] = [];
  private follower: AlgFollower | null = null;
  private progressAtPlan = 0;
  private settingsOpen = false;

  constructor(private getState: () => string, private isConnected: () => boolean) {}

  mount(container: HTMLElement) {
    this.root = container;
    this.update();
  }

  unmount() {}
  tick() {}

  /** Rebuild the plan from the cube's current state. */
  update() {
    if (this.isConnected()) this.replan();
    this.render();
  }

  private replan() {
    const state = this.getState();
    this.plan = planCfop(state);
    this.progressAtPlan = cfopProgress(state);
    this.follower = this.plan.length ? new AlgFollower(this.plan[0].alg, WHITE_DOWN) : null;
  }

  handleMove(move: CubeMove, stateAfter: string) {
    if (!this.follower) {
      this.replan();
    } else {
      this.follower.onMove(move.move);
      // The plan always describes the cube as it is now: rebuild it when a step is finished,
      // when the solver got further some other way, or as soon as a turn leaves the suggested path.
      if (this.follower.done || this.follower.hasMistake || cfopProgress(stateAfter) > this.progressAtPlan)
        this.replan();
    }
    this.render();
  }

  private stepTitle(step: PlanStep, f2lIndex: number): string {
    const name = step.stage === "f2l" ? `F2L ${f2lIndex}` : t(`plan_${step.stage}` as keyof Strings);
    return step.caseName ? `${name} · ${pick(step.caseName)}` : name;
  }

  /** PLL type and the alg used for each last-layer case. */
  private settings(): HTMLElement {
    const prefs = getPrefs();
    const changed = () => {
      if (this.isConnected()) this.replan();
      this.render();
    };
    const radio = (mode: PllMode, label: string) => {
      const input = h("input", { type: "radio", name: "pll-mode", value: mode });
      input.checked = prefs.pllMode === mode;
      input.onchange = () => {
        setPllMode(mode);
        changed();
      };
      return h("label", { class: "toggle" }, input, " " + label);
    };
    const groups: LLGroup[] = ["eoll", "ocll", "cpll", "epll"];
    if (prefs.pllMode === "full") groups.push("pll");
    const details = h(
      "details",
      { class: "settings", id: "settings" },
      h("summary", {}, t("settingsTitle")),
      h("h3", {}, t("ollType")),
      h("p", { class: "muted" }, t("ollTwoLook")),
      h("h3", {}, t("pllType")),
      radio("2look", t("pllTwoLook")),
      radio("full", t("pllFull")),
      h("h3", {}, t("algChoices")),
      h(
        "div",
        { class: "alg-table" },
        llCasesOf(...groups).flatMap((c) => [h("div", { class: "alg-name" }, pick(c.name)), algPicker(c.id, changed)]),
      ),
    );
    details.open = this.settingsOpen;
    details.addEventListener("toggle", () => (this.settingsOpen = details.open));
    return details;
  }

  private render() {
    this.renderBody();
    this.root.append(this.settings());
  }

  private renderBody() {
    if (!this.isConnected()) {
      this.root.replaceChildren(h("p", { class: "muted" }, t("planIntro")), h("p", { class: "notice" }, t("connectFirst")));
      return;
    }
    const out: HTMLElement[] = [h("p", { class: "muted" }, t("planIntro"))];
    if (this.getState() === SOLVED) {
      out.push(h("p", { class: "ok", id: "plan-solved" }, "✓ " + t("planSolved")));
      this.root.replaceChildren(...out);
      return;
    }
    if (this.plan.length === 0) {
      out.push(h("p", { class: "notice warn" }, t("planFailed")));
      this.root.replaceChildren(...out);
      return;
    }
    const f = this.follower!;
    const total = this.plan.reduce((sum, s) => sum + s.alg.split(" ").filter(Boolean).length, 0);
    out.push(h("p", { class: "small muted", id: "plan-total" }, t("planTotal", { n: total })));

    let f2l = 4 - this.plan.filter((s) => s.stage === "f2l").length;
    this.plan.forEach((step, i) => {
      if (step.stage === "f2l") f2l++;
      const active = i === 0;
      out.push(h("h3", { class: active ? "active" : "" }, this.stepTitle(step, f2l)));
      if (active) {
        out.push(moveRow(f.steps.map((s, k) => ({ text: s.text, status: f.status(k) })), "big"));
        const next = f.nextMove();
        if (next)
          out.push(
            h(
              "div",
              { class: "next-turn", id: "next-turn" },
              turnArrow(next, viewedState(this.getState(), f.frame)),
              h("div", { class: "next-turn-label" }, next),
            ),
          );
      } else out.push(h("div", { class: "moves plan-later" }, step.alg));
    });
    out.push(
      h("p", { class: "muted small" }, t("holdNote")),
      h(
        "div",
        { class: "actions" },
        h(
          "button",
          {
            id: "replan",
            onclick: () => {
              this.replan();
              this.render();
            },
          },
          t("planAgain"),
        ),
      ),
    );
    this.root.replaceChildren(...out);
  }
}
