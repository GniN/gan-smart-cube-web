import { formatTime } from "../analysis/stats";
import { getLang, t } from "../i18n";
import { clearSolves, deleteSolve, exportSolves, loadSolves, type SolveRecord } from "../storage/history";
import { h } from "./dom";
import { resultText, segmentsTable, solutionList } from "./segments";
import type { Page } from "./timerPage";

export class HistoryPage implements Page {
  private root!: HTMLElement;
  private openId: string | null = null;

  mount(container: HTMLElement) {
    this.root = container;
    this.update();
  }

  unmount() {}
  tick() {}

  private stepTime(r: SolveRecord, prefix: string): string {
    const segs = r.segments.filter((s) => s.step.startsWith(prefix));
    return segs.length ? formatTime(segs.reduce((sum, s) => sum + s.duration, 0)) : "-";
  }

  private exportFile() {
    const url = URL.createObjectURL(new Blob([exportSolves()], { type: "application/json" }));
    const a = h("a", { href: url, download: "gan-cube-solves.json" });
    a.click();
    URL.revokeObjectURL(url);
  }

  update() {
    const solves = loadSolves();
    if (solves.length === 0) {
      this.root.replaceChildren(h("p", { class: "muted" }, t("historyEmpty")));
      return;
    }
    const dateFormat = new Intl.DateTimeFormat(getLang() === "zh" ? "zh-TW" : "en-GB", {
      dateStyle: "short",
      timeStyle: "short",
    });
    const rows: HTMLElement[] = [];
    solves
      .map((r, i) => ({ r, n: i + 1 }))
      .reverse()
      .forEach(({ r, n }) => {
        const open = this.openId === r.id;
        rows.push(
          h(
            "tr",
            {
              class: "clickable" + (open ? " open" : ""),
              title: t("details"),
              onclick: () => {
                this.openId = open ? null : r.id;
                this.update();
              },
            },
            h("td", {}, String(n)),
            h("td", {}, dateFormat.format(new Date(r.date))),
            h("td", {}, h("b", {}, resultText(r))),
            h("td", {}, String(r.turns)),
            h("td", {}, r.tps.toFixed(2)),
            h("td", {}, this.stepTime(r, "cross")),
            h("td", {}, this.stepTime(r, "f2l")),
            h("td", {}, this.stepTime(r, "oll")),
            h("td", {}, this.stepTime(r, "pll")),
          ),
        );
        if (open)
          rows.push(
            h(
              "tr",
              { class: "detail" },
              h(
                "td",
                { colspan: 9 },
                h("p", { class: "small" }, h("span", { class: "muted" }, `${t("scramble")}: `), r.scramble),
                segmentsTable(r),
                h("h3", {}, t("solution")),
                solutionList(r),
                h(
                  "div",
                  { class: "actions" },
                  h(
                    "button",
                    {
                      onclick: () => {
                        deleteSolve(r.id);
                        this.update();
                      },
                    },
                    t("delete"),
                  ),
                ),
              ),
            ),
          );
      });
    this.root.replaceChildren(
      h(
        "div",
        { class: "actions" },
        h("button", { onclick: () => this.exportFile() }, t("exportJson")),
        h(
          "button",
          {
            onclick: () => {
              if (confirm(t("confirmClear"))) {
                clearSolves();
                this.update();
              }
            },
          },
          t("clearAll"),
        ),
      ),
      h(
        "table",
        { class: "history" },
        h(
          "thead",
          {},
          h(
            "tr",
            {},
            ["#", t("date"), t("time"), t("turns"), t("tps"), "Cross", "F2L", "OLL", "PLL"].map((x) => h("th", {}, x)),
          ),
        ),
        h("tbody", {}, rows),
      ),
    );
  }
}
