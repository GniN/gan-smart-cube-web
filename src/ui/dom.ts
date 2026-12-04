type Child = Node | string | null | undefined | false;

interface Props {
  class?: string;
  title?: string;
  onclick?: (e: MouseEvent) => void;
  disabled?: boolean;
  [attr: string]: unknown;
}

/** Tiny element builder: h("button", { class: "primary", onclick }, "Go") */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = String(v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, String(v));
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    el.append(child);
  }
  return el;
}

/** A row of move tokens, each with a status class ("done", "current", "pending"). */
export function moveRow(tokens: { text: string; status?: string }[], extraClass = ""): HTMLElement {
  return h(
    "div",
    { class: `moves ${extraClass}` },
    tokens.map((tok) => h("span", { class: `move ${tok.status ?? ""}` }, tok.text)),
  );
}

/** Replace the children of an element, skipping empty entries. */
export function fill(el: HTMLElement, ...children: (Child | Child[])[]) {
  el.replaceChildren(...children.flat().filter((c): c is Node | string => c != null && c !== false));
}
