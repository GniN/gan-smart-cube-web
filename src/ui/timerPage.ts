import { averageOf, formatTime } from "../analysis/stats";
import { t } from "../i18n";
import { INSPECTION_MS, inspectionPenalty, type SolveSession } from "../session/solve";
import { effectiveTime, loadSolves } from "../storage/history";
import { viewedState } from "../cube/alg";
import { h, moveRow } from "./dom";
import { turnArrow } from "./turnArrow";
import { resultText, segmentsTable, solutionList } from "./segments";

export interface Page {
  mount(container: HTMLElement): void;
  update(): void;
  /** Called every animation frame. */
  tick(): void;
  unmount(): void;
}

export class TimerPage implements Page {
  private root!: HTMLElement;
  private clock: HTMLElement | null = null;

  constructor(
    private session: SolveSession,
    private isConnected: () => boolean,
    private getState: () => string,
  ) {}

  mount(container: HTMLElement) {
    this.root = container;
    this.update();
  }

  unmount() {}

  update() {
    const s = this.session;
    this.clock = null;
    const body: (HTMLElement | null)[] = [];
    const startButton = (label: string) =>
      h(
        "div",
        { class: "actions" },
        h("button", { class: "primary", id: "next-scramble", onclick: () => void s.next() }, label),
        h("span", { class: "muted" }, t("pressSpace")),
      );

    if (!this.isConnected()) {
      body.push(h("p", { class: "notice" }, t("connectFirst")));
    } else
      switch (s.phase) {
        case "idle":
          if (s.error) body.push(h("p", { class: "notice warn" }, t("scrambleFailed")));
          body.push(h("p", { class: "muted" }, t("idleHint")), startButton(t("newScramble")));
          break;
        case "preparing":
          body.push(h("p", { class: "muted" }, t("preparing")));
          break;
        case "scrambling": {
          const f = s.follower!;
          body.push(h("h2", {}, t("scrambleTitle")));
          if (s.adjusted) body.push(h("p", { class: "notice" }, t("adjustedNote")));
          body.push(moveRow(f.steps.map((step, i) => ({ text: step.text, status: f.status(i) })), "big"));
          if (f.hasMistake)
            body.push(h("p", { class: "hint warn", id: "hint" }, t("undo") + " ", h("b", {}, f.fixMoves().join(" "))));
          else if (f.partial)
            body.push(
              h("p", { class: "hint", id: "hint" }, t("remaining") + " ", h("b", {}, f.remainingInGroup().join(" "))),
            );
          const next = f.nextMove();
          if (next)
            body.push(
              h(
                "div",
                { class: "next-turn" + (f.hasMistake ? " warn" : ""), id: "next-turn" },
                turnArrow(next, viewedState(this.getState(), f.frame)),
                h("div", { class: "next-turn-label" }, next),
              ),
            );
          body.push(h("div", { class: "actions" }, h("button", { onclick: () => s.cancel() }, t("cancel"))));
          break;
        }
        case "inspecting":
          body.push(h("h2", {}, t("inspection")));
          this.clock = h("div", { class: "clock", id: "clock" });
          body.push(this.clock, h("p", { class: "muted" }, t("inspectionHint")));
          body.push(h("div", { class: "actions" }, h("button", { onclick: () => s.cancel() }, t("cancel"))));
          break;
        case "solving":
          body.push(h("h2", {}, t("solving")));
          this.clock = h("div", { class: "clock", id: "clock" });
          body.push(this.clock);
          break;
        case "done": {
          const r = s.result!;
          body.push(h("h2", {}, t("solved")));
          body.push(h("div", { class: "clock", id: "clock" }, resultText(r)));
          if (r.penalty) body.push(h("p", { class: "notice warn" }, t(r.penalty === "DNF" ? "penaltyDnf" : "penaltyPlus2")));
          body.push(
            h("p", { class: "muted" }, `${t("inspectionUsed")}: ${formatTime(r.inspectionMs)}`),
            segmentsTable(r),
            h("h3", {}, t("solution")),
            solutionList(r),
            h("p", { class: "muted small" }, `${t("scramble")}: ${r.scramble}`),
            startButton(t("nextScramble")),
          );
          break;
        }
      }
    body.push(this.stats());
    this.root.replaceChildren(...body.filter((x): x is HTMLElement => !!x));
    this.tick();
  }

  private stats(): HTMLElement {
    const times = loadSolves().map(effectiveTime);
    const finite = times.filter(isFinite);
    const cell = (label: string, value: string) =>
      h("div", { class: "stat" }, h("div", { class: "muted small" }, label), h("div", {}, value));
    return h(
      "div",
      { class: "stats" },
      cell(t("solveCount"), String(times.length)),
      cell(t("best"), formatTime(finite.length ? Math.min(...finite) : null)),
      cell(t("ao5"), formatTime(averageOf(times, 5))),
      cell(t("ao12"), formatTime(averageOf(times, 12))),
      cell(t("mean"), formatTime(finite.length ? finite.reduce((a, b) => a + b, 0) / finite.length : null)),
    );
  }

  tick() {
    const s = this.session;
    if (!this.clock) return;
    if (s.phase === "inspecting") {
      const elapsed = s.inspectionElapsed();
      const penalty = inspectionPenalty(elapsed);
      this.clock.textContent = penalty || String(Math.max(1, Math.ceil((INSPECTION_MS - elapsed) / 1000)));
      this.clock.className = "clock " + (penalty ? "late" : elapsed >= 12000 ? "late" : elapsed >= 8000 ? "soon" : "");
    } else if (s.phase === "solving") {
      this.clock.textContent = formatTime(s.solveElapsed());
    }
  }
}
