// Last-layer algorithms, with the solver's own choice per case.
// The first option of every case is the default. For the 2-look cases the defaults are the algs
// from slowercuber.net (2-look OLL and 2-look PLL pages).

import { Frame, invertAlg, parseAlg, stateOfAlg, toRawMoves, applyAlg } from "../cube/alg";
import { cubieSolved, isSolved, Vec } from "../cube/model";

export type LLGroup = "eoll" | "ocll" | "cpll" | "epll" | "pll";

interface Text {
  zh: string;
  en: string;
}

export interface AlgOption {
  alg: string;
  /** How to hold the case for this alg. */
  hold?: Text;
}

export interface LLCase {
  id: string;
  group: LLGroup;
  name: Text;
  options: AlgOption[];
}

const SAME = (s: string): Text => ({ zh: s, en: s });

export const LL_CASES: LLCase[] = [
  // ---- 2-look OLL, first look: yellow cross ----
  {
    id: "eoll-line",
    group: "eoll",
    name: { zh: "一字", en: "Line" },
    options: [{ alg: "F (R U R' U') F'", hold: { zh: "把一字橫放。", en: "Hold the line horizontally." } }],
  },
  {
    id: "eoll-l",
    group: "eoll",
    name: { zh: "L 形", en: "L shape" },
    options: [
      {
        alg: "f (R U R' U') f'",
        hold: { zh: "黃色的兩個邊放在前面和右邊。", en: "Hold the two yellow edges at the front and right." },
      },
      {
        alg: "F (U R U' R') F'",
        hold: { zh: "黃色的兩個邊放在後面和左邊。", en: "Hold the two yellow edges at the back and left." },
      },
    ],
  },
  {
    id: "eoll-dot",
    group: "eoll",
    name: { zh: "點", en: "Dot" },
    options: [{ alg: "F (R U R' U') F' f (R U R' U') f'", hold: { zh: "怎麼拿都可以。", en: "Any angle works." } }],
  },
  // ---- 2-look OLL, second look: corners ----
  {
    id: "ocll-sune",
    group: "ocll",
    name: { zh: "小魚", en: "Sune" },
    options: [
      {
        alg: "(R U R' U) (R U2 R')",
        hold: {
          zh: "黃色朝上的角塊放左前方,右前角塊的黃色朝前。",
          en: "Hold the yellow-up corner front-left; yellow of the front-right corner faces you.",
        },
      },
    ],
  },
  {
    id: "ocll-antisune",
    group: "ocll",
    name: { zh: "反小魚", en: "Anti-Sune" },
    options: [
      {
        alg: "(R U2 R') (U' R U' R')",
        hold: { zh: "黃色朝上的角塊放右後方。", en: "Hold the yellow-up corner back-right." },
      },
    ],
  },
  {
    id: "ocll-h",
    group: "ocll",
    name: { zh: "H 型", en: "H" },
    options: [
      { alg: "F (R U R' U')3 F'", hold: { zh: "四個角塊的黃色朝前後兩側。", en: "Yellow on the corners faces front and back." } },
      {
        alg: "R U R' U R U' R' U R U2 R'",
        hold: { zh: "四個角塊的黃色朝左右兩側。", en: "Yellow on the corners faces left and right." },
      },
    ],
  },
  {
    id: "ocll-pi",
    group: "ocll",
    name: { zh: "Pi 型", en: "Pi" },
    options: [
      {
        alg: "R U2 (R2' U' R2 U') R2' U2 R",
        hold: { zh: "左邊兩個角塊的黃色都朝左。", en: "Both left corners show yellow on the left side." },
      },
    ],
  },
  {
    id: "ocll-u",
    group: "ocll",
    name: { zh: "U 型", en: "Headlights" },
    options: [
      {
        alg: "R2 D (R' U2 R) D' (R' U2 R')",
        hold: { zh: "前方兩個角塊的黃色朝前。", en: "The two front corners show yellow towards you." },
      },
    ],
  },
  {
    id: "ocll-t",
    group: "ocll",
    name: { zh: "T 型", en: "T" },
    options: [
      {
        alg: "(r U R' U') (r' F R F')",
        hold: {
          zh: "左側兩個角塊的黃色分別朝前、朝後。",
          en: "The two left corners show yellow to the front and to the back.",
        },
      },
    ],
  },
  {
    id: "ocll-l",
    group: "ocll",
    name: { zh: "L 型(領結)", en: "Bowtie" },
    options: [
      {
        alg: "F' (r U R' U') r' F R",
        hold: {
          zh: "朝上的角塊在左前和右後;另外兩個角塊黃色一個朝左、一個朝前。",
          en: "Oriented corners front-left and back-right; the other two show yellow to the left and to the front.",
        },
      },
      {
        alg: "F R' F' r U R U' r'",
        hold: { zh: "朝上的角塊在左後和右前。", en: "Oriented corners back-left and front-right." },
      },
    ],
  },
  // ---- 2-look PLL, first look: corners ----
  {
    id: "cpll-t",
    group: "cpll",
    name: SAME("T perm"),
    options: [
      {
        alg: "(R U R' U') R' F R2 U' R' U' R U R' F'",
        hold: { zh: "角塊同色的那一側放左邊。", en: "Hold the side with matching corners on the left." },
      },
    ],
  },
  {
    id: "cpll-y",
    group: "cpll",
    name: SAME("Y perm"),
    options: [
      {
        alg: "F R U' R' U' R U R' F' (R U R' U') (R' F R F')",
        hold: { zh: "沒有任何一側的角塊同色時使用。", en: "Use when no side has matching corners." },
      },
    ],
  },
  // ---- 2-look PLL, second look: edges ----
  {
    id: "epll-ua",
    group: "epll",
    name: SAME("Ua"),
    options: [
      { alg: "(R U') (R U R U) (R U') R' U' R2", hold: { zh: "完成的那一面放後面。", en: "Hold the solved side at the back." } },
      { alg: "M2 U M U2 M' U M2", hold: { zh: "完成的那一面放前面。", en: "Hold the solved side at the front." } },
    ],
  },
  {
    id: "epll-ub",
    group: "epll",
    name: SAME("Ub"),
    options: [
      { alg: "(L' U) (L' U' L' U') (L' U) L U L2", hold: { zh: "完成的那一面放後面。", en: "Hold the solved side at the back." } },
      { alg: "R2 U (R U R' U') R' U' (R' U R')", hold: { zh: "完成的那一面放後面。", en: "Hold the solved side at the back." } },
      { alg: "M2 U' M U2 M' U' M2", hold: { zh: "完成的那一面放前面。", en: "Hold the solved side at the front." } },
    ],
  },
  {
    id: "epll-h",
    group: "epll",
    name: SAME("H perm"),
    options: [{ alg: "M2 U (M2 U2 M2) U M2", hold: { zh: "怎麼拿都可以。", en: "Any angle works." } }],
  },
  {
    id: "epll-z",
    group: "epll",
    name: SAME("Z perm"),
    options: [{ alg: "M' U (M2 U M2 U) M' U2 M2" }],
  },
  // ---- the rest of full PLL (T, Y, Ua, Ub, H and Z above are shared) ----
  { id: "pll-aa", group: "pll", name: SAME("Aa"), options: [{ alg: "x R' U R' D2 R U' R' D2 R2 x'" }] },
  { id: "pll-ab", group: "pll", name: SAME("Ab"), options: [{ alg: "x R2 D2 R U R' D2 R U' R x'" }] },
  { id: "pll-e", group: "pll", name: SAME("E"), options: [{ alg: "x' R U' R' D R U R' D' R U R' D R U' R' D' x" }] },
  { id: "pll-f", group: "pll", name: SAME("F"), options: [{ alg: "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R" }] },
  { id: "pll-ga", group: "pll", name: SAME("Ga"), options: [{ alg: "R2 U R' U R' U' R U' R2 D U' R' U R D'" }] },
  { id: "pll-gb", group: "pll", name: SAME("Gb"), options: [{ alg: "R' U' R U D' R2 U R' U R U' R U' R2 D" }] },
  { id: "pll-gc", group: "pll", name: SAME("Gc"), options: [{ alg: "R2 U' R U' R U R' U R2 D' U R U' R' D" }] },
  { id: "pll-gd", group: "pll", name: SAME("Gd"), options: [{ alg: "R U R' U' D R2 U' R U' R' U R' U R2 D'" }] },
  { id: "pll-ja", group: "pll", name: SAME("Ja"), options: [{ alg: "x R2 F R F' R U2 r' U r U2 x'" }] },
  { id: "pll-jb", group: "pll", name: SAME("Jb"), options: [{ alg: "R U R' F' R U R' U' R' F R2 U' R'" }] },
  { id: "pll-na", group: "pll", name: SAME("Na"), options: [{ alg: "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'" }] },
  { id: "pll-nb", group: "pll", name: SAME("Nb"), options: [{ alg: "R' U R U' R' F' U' F R U R' F R' F' R U' R" }] },
  { id: "pll-ra", group: "pll", name: SAME("Ra"), options: [{ alg: "R U' R' U' R U R D R' U' R D' R' U2 R'" }] },
  { id: "pll-rb", group: "pll", name: SAME("Rb"), options: [{ alg: "R2 F R U R U' R' F' R U2 R' U2 R" }] },
  { id: "pll-v", group: "pll", name: SAME("V"), options: [{ alg: "R' U R' U' y R' F' R2 U' R' U R' F R F" }] },
];

export const llCase = (id: string) => LL_CASES.find((c) => c.id === id);
export const llCasesOf = (...groups: LLGroup[]) => LL_CASES.filter((c) => groups.includes(c.group));

// ---- checking algs ---------------------------------------------------------------------------

const WHITE_DOWN = Frame.whiteDown();
const AUFS = ["", "U", "U2", "U'"];
const D0 = 27; // the yellow face in raw facelets

/** Apply an alg as performed on a cube held white-down, to raw facelets. */
export function applyHeld(state: string, alg: string): string {
  return applyAlg(state, toRawMoves(alg, WHITE_DOWN).join(" "));
}

const F2L_PIECES: Vec[] = [];
for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) for (const y of [0, 1]) if (x || z) F2L_PIECES.push([x, y, z]);
const LL_CORNERS: Vec[] = [[1, -1, 1], [-1, -1, 1], [1, -1, -1], [-1, -1, -1]];

const yellowAt = (state: string, cells: number[]) => cells.every((i) => state[D0 + i] === state[D0 + 4]);
export const f2lSolved = (state: string) => F2L_PIECES.every((p) => cubieSolved(state, p));
export const edgesOriented = (state: string) => f2lSolved(state) && yellowAt(state, [1, 3, 5, 7]);
export const allOriented = (state: string) => f2lSolved(state) && yellowAt(state, [0, 1, 2, 3, 5, 6, 7, 8]);

/** The turn of the top layer that finishes the cube, or null if more than that is needed. */
export function finishingAuf(state: string): string | null {
  for (const auf of AUFS) if (isSolved(applyHeld(state, auf))) return auf;
  return null;
}

/** All four last-layer corners are solved relative to each other. */
export const cornersPermuted = (state: string) =>
  allOriented(state) && AUFS.some((auf) => LL_CORNERS.every((p) => cubieSolved(applyHeld(state, auf), p)));

/** What an alg of each group has to achieve. */
export const GOAL: Record<LLGroup, (state: string) => boolean> = {
  eoll: edgesOriented,
  ocll: allOriented,
  cpll: (s) => finishingAuf(s) !== null,
  epll: (s) => finishingAuf(s) !== null,
  pll: (s) => finishingAuf(s) !== null,
};

export function isParsable(alg: string): boolean {
  try {
    return parseAlg(alg).length > 0;
  } catch {
    return false;
  }
}

/**
 * Does `alg` handle the same case as the case's default alg?
 * The case a candidate solves is set up, then the default alg (from any angle) must reach the goal.
 */
export function solvesCase(c: LLCase, alg: string): boolean {
  if (!isParsable(alg)) return false;
  const flat = parseAlg(alg).map((t) => t.text).join(" ");
  const caseState = applyHeld(stateOfAlg(""), invertAlg(flat));
  // the alg must start from the right stage and actually have something to do
  const stageOk =
    c.group === "eoll"
      ? f2lSolved(caseState) && !edgesOriented(caseState)
      : c.group === "ocll"
        ? edgesOriented(caseState) && !allOriented(caseState)
        : allOriented(caseState) && finishingAuf(caseState) === null;
  if (!stageOk) return false;
  return AUFS.some((auf) => GOAL[c.group](applyHeld(caseState, `${auf} ${c.options[0].alg}`)));
}

// ---- preferences -----------------------------------------------------------------------------

export type PllMode = "2look" | "full";

export interface AlgPrefs {
  pllMode: PllMode;
  /** Chosen alg per case id, when it is not the default. */
  chosen: Record<string, string>;
}

const KEY = "gan-trainer:alg-prefs";

export function defaultPrefs(): AlgPrefs {
  return { pllMode: "2look", chosen: {} };
}

let prefs: AlgPrefs | null = null;

export function getPrefs(): AlgPrefs {
  if (prefs) return prefs;
  prefs = defaultPrefs();
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.pllMode === "full") prefs.pllMode = "full";
      if (parsed.chosen && typeof parsed.chosen === "object")
        for (const [id, alg] of Object.entries(parsed.chosen)) {
          const c = llCase(id);
          if (c && typeof alg === "string" && solvesCase(c, alg)) prefs.chosen[id] = alg;
        }
    }
  } catch {
    /* keep the defaults */
  }
  return prefs;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* not being able to save is not fatal */
  }
}

export function setPllMode(mode: PllMode) {
  getPrefs().pllMode = mode;
  save();
}

/** Choose an alg for a case. Returns false (and changes nothing) if it does not solve that case. */
export function chooseAlg(id: string, alg: string): boolean {
  const c = llCase(id);
  if (!c || !solvesCase(c, alg)) return false;
  const p = getPrefs();
  if (alg.trim() === c.options[0].alg) delete p.chosen[id];
  else p.chosen[id] = alg.trim();
  save();
  return true;
}

/** The alg in use for a case. */
export function algFor(id: string, p: AlgPrefs = getPrefs()): string {
  return p.chosen[id] ?? llCase(id)!.options[0].alg;
}

/** Holding advice for the alg in use, if it is one of the listed options. */
export function holdFor(id: string, p: AlgPrefs = getPrefs()): Text | undefined {
  const alg = algFor(id, p);
  return llCase(id)!.options.find((o) => o.alg === alg)?.hold;
}
