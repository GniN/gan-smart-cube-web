// Result tables shared by the timer and history pages.

import type { Segment } from "../analysis/cfop";
import { formatTime } from "../analysis/stats";
import { Frame, simplifyMoves } from "../cube/alg";
import { t } from "../i18n";
import type { Strings } from "../i18n/strings";
import { effectiveTime, type SolveRecord } from "../storage/history";
import { h } from "./dom";

const WHITE_DOWN = Frame.whiteDown();

const stepName = (s: Segment) => t(`step_${s.step}` as keyof Strings);
const tps = (n: number) => (n > 0 ? n.toFixed(2) : "-");

export function resultText(r: SolveRecord): string {
  if (r.penalty === "DNF") return `DNF (${formatTime(r.timeMs)})`;
  return formatTime(effectiveTime(r)) + (r.penalty === "+2" ? "+" : "");
}

export function segmentsTable(r: SolveRecord): HTMLElement {
  const head = h(
    "tr",
    {},
    [t("step"), t("time"), t("recognition"), t("execution"), t("turns"), t("tps")].map((x) => h("th", {}, x)),
  );
  const rows: HTMLElement[] = [];
  const f2l = r.segments.filter((s) => s.step.startsWith("f2l"));
  for (const s of r.segments) {
    rows.push(
      h(
        "tr",
        { class: s.step.startsWith("f2l") ? "sub" : "" },
        h("td", {}, stepName(s)),
        ...(s.skipped
          ? [h("td", { colspan: 5, class: "muted" }, t("skipped"))]
          : [
              h("td", {}, formatTime(s.duration)),
              h("td", {}, formatTime(s.recognition)),
              h("td", {}, formatTime(s.execution)),
              h("td", {}, String(s.turns)),
              h("td", {}, tps(s.tps)),
            ]),
      ),
    );
    if (s.step === "f2l4" && f2l.length === 4 && f2l.some((x) => !x.skipped)) {
      const duration = f2l.reduce((sum, x) => sum + x.duration, 0);
      const turns = f2l.reduce((sum, x) => sum + x.turns, 0);
      rows.push(
        h(
          "tr",
          {},
          h("td", {}, t("f2lTotal")),
          h("td", {}, formatTime(duration)),
          h("td", {}, formatTime(f2l.reduce((sum, x) => sum + x.recognition, 0))),
          h("td", {}, formatTime(f2l.reduce((sum, x) => sum + x.execution, 0))),
          h("td", {}, String(turns)),
          h("td", {}, tps(duration > 0 ? turns / (duration / 1000) : 0)),
        ),
      );
    }
  }
  rows.push(
    h(
      "tr",
      { class: "total" },
      h("td", {}, t("total")),
      h("td", {}, formatTime(r.timeMs)),
      h("td", {}),
      h("td", {}),
      h("td", {}, String(r.turns)),
      h("td", {}, tps(r.tps)),
    ),
  );
  return h("table", { class: "segments" }, h("thead", {}, head), h("tbody", {}, rows));
}

/** The solution, step by step, in the notation of a cube held white-down. */
export function solutionList(r: SolveRecord): HTMLElement {
  return h(
    "div",
    { class: "solution" },
    r.segments
      .filter((s) => !s.skipped)
      .map((s) =>
        h(
          "div",
          {},
          h("span", { class: "muted" }, `${stepName(s)}: `),
          simplifyMoves(s.moves)
            .map((m) => WHITE_DOWN.heldMove(m))
            .join(" "),
        ),
      ),
  );
}
