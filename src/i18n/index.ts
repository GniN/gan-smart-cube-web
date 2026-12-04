import { en, zh, type Strings } from "./strings";

export type Lang = "zh" | "en";

const KEY = "gan-trainer:lang";
const stored = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
let lang: Lang = stored === "en" ? "en" : "zh";

export const getLang = () => lang;

export function setLang(next: Lang) {
  lang = next;
  localStorage.setItem(KEY, next);
  document.documentElement.lang = next === "zh" ? "zh-Hant" : "en";
}

export function t(key: keyof Strings, vars: Record<string, string | number> = {}): string {
  let s: string = (lang === "zh" ? zh : en)[key];
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Pick the current language from a bilingual value. */
export const pick = (v: { zh: string; en: string }) => v[lang];
