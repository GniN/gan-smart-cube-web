// Lets the solver choose which alg they use for a last-layer case, or type their own.

import { parseAlg } from "../cube/alg";
import { pick, t } from "../i18n";
import { algFor, chooseAlg, llCase } from "../tutorial/algs";
import { h } from "./dom";

const CUSTOM = "__custom__";
const flat = (alg: string) => parseAlg(alg).map((tok) => tok.text).join(" ");

/**
 * A select listing the known algs for a case plus "my own…", which opens a text field.
 * A typed alg is accepted only if it solves the same case. `onChange` fires after a successful change.
 */
export function algPicker(caseId: string, onChange: () => void): HTMLElement {
  const c = llCase(caseId)!;
  const current = algFor(caseId);
  const listed = c.options.some((o) => o.alg === current);

  const select = h("select", { class: "alg-select", "data-case": caseId });
  c.options.forEach((o, i) => {
    const option = h("option", { value: String(i) }, flat(o.alg) + (i === 0 ? ` (${t("algDefault")})` : ""));
    option.selected = o.alg === current;
    select.append(option);
  });
  const customOption = h("option", { value: CUSTOM }, listed ? t("algCustom") : `${flat(current)} (${t("algMine")})`);
  customOption.selected = !listed;
  select.append(customOption);

  const input = h("input", { type: "text", class: "alg-input", placeholder: t("algCustomPlaceholder"), spellcheck: "false" });
  input.value = listed ? "" : current;
  const message = h("span", { class: "warn small" });
  const apply = () => {
    if (chooseAlg(caseId, input.value)) onChange();
    else message.textContent = t("algInvalid", { name: pick(c.name) });
  };
  const editor = h(
    "div",
    { class: "alg-custom" },
    input,
    h("button", { class: "alg-apply", onclick: apply }, t("algApply")),
    message,
  );
  editor.hidden = true;
  input.addEventListener("keydown", (e) => {
    e.stopPropagation(); // typing an alg must not turn the simulated cube
    if (e.key === "Enter") apply();
  });

  select.addEventListener("change", () => {
    if (select.value === CUSTOM) {
      editor.hidden = false;
      input.focus();
      return;
    }
    chooseAlg(caseId, c.options[Number(select.value)].alg);
    onChange();
  });

  return h("div", { class: "alg-picker" }, select, editor);
}
