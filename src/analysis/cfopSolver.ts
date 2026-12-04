// Finds a short CFOP continuation from any cube state (white cross):
// optimal cross, then the cheapest F2L pair each time, then OLL and PLL from an alg table.
//
// Everything works on raw facelets (white = U, yellow = D). Pieces are tracked by the facelet
// index of one of their stickers, which pins down both position and orientation.

import { Frame, parseAlg } from "../cube/alg";
import { applyTurn, Face, FACES, faceletAt, stateToPerm, Vec } from "../cube/model";
import {
  algFor,
  allOriented,
  applyHeld,
  cornersPermuted,
  edgesOriented,
  finishingAuf,
  getPrefs,
  llCasesOf,
  type AlgPrefs,
  type LLGroup,
} from "../tutorial/algs";
import { cfopProgress, crossSolved } from "./cfop";

// ---- move tables -----------------------------------------------------------------------------

/** 18 moves: face index * 3 + (0: cw, 1: half, 2: ccw), faces in U R F D L B order. */
const MOVE_NAMES: string[] = [];
/** TO[m][i] = where the sticker at facelet i goes under move m. */
const TO: Uint8Array[] = [];
for (const f of FACES)
  for (const [suffix, amount] of [["", 1], ["2", 2], ["'", -1]] as const) {
    MOVE_NAMES.push(f + suffix);
    const from = stateToPermOfMove(f, amount);
    const to = new Uint8Array(54);
    from.forEach((src, dst) => (to[src] = dst));
    TO.push(to);
  }

function stateToPermOfMove(face: Face, amount: number): number[] {
  // label every facelet with its own index, turn, and read the labels back
  const labels = Array.from({ length: 54 }, (_, i) => String.fromCharCode(48 + i)).join("");
  return [...applyTurn(labels, face, amount)].map((ch) => ch.charCodeAt(0) - 48);
}

const ALL_MOVES = MOVE_NAMES.map((_, i) => i);
/** F2L is solved without turning the cross face (raw U). */
const F2L_MOVES = ALL_MOVES.filter((m) => m >= 3);

/** May move `m` follow move `last`? Skips "R R" and orders opposite faces so "R L" and "L R" are not both tried. */
function allowedAfter(last: number, m: number): boolean {
  if (last < 0) return true;
  const a = Math.floor(last / 3);
  const b = Math.floor(m / 3);
  if (a === b) return false;
  if (a % 3 === b % 3 && a > b) return false;
  return true;
}

// ---- tracked stickers ------------------------------------------------------------------------

const at = (pos: Vec, face: Face) => faceletAt(pos, face);

/** Home facelet of the white sticker of each cross edge. */
const CROSS_HOME = [at([0, 1, 1], "U"), at([1, 1, 0], "U"), at([0, 1, -1], "U"), at([-1, 1, 0], "U")];

interface Slot {
  /** Home facelet of the white sticker of the corner. */
  corner: number;
  /** Home facelet of one sticker of the edge. */
  edge: number;
}

const SLOTS: Slot[] = [
  { corner: at([1, 1, 1], "U"), edge: at([1, 0, 1], "F") },
  { corner: at([-1, 1, 1], "U"), edge: at([-1, 0, 1], "F") },
  { corner: at([1, 1, -1], "U"), edge: at([1, 0, -1], "B") },
  { corner: at([-1, 1, -1], "U"), edge: at([-1, 0, -1], "B") },
];

/** Where each sticker of the solved cube currently is: where[homeFacelet] = current facelet. */
function locate(state: string): Uint8Array {
  const from = stateToPerm(state);
  const where = new Uint8Array(54);
  from.forEach((home, current) => (where[home] = current));
  return where;
}

// ---- pruning tables --------------------------------------------------------------------------

// Edge stickers and corner stickers each occupy 24 facelets: number them 0..23.
const EDGE_ID = new Int8Array(54).fill(-1);
const CORNER_ID = new Int8Array(54).fill(-1);
{
  let e = 0;
  let c = 0;
  for (let i = 0; i < 54; i++) {
    const k = i % 9;
    if (k === 4) continue;
    if (k % 2 === 1) EDGE_ID[i] = e++;
    else CORNER_ID[i] = c++;
  }
}

let crossTable: Int8Array | null = null;

const crossKey = (a: number, b: number, c: number, d: number) =>
  ((EDGE_ID[a] * 24 + EDGE_ID[b]) * 24 + EDGE_ID[c]) * 24 + EDGE_ID[d];

/** Distance to a solved cross for every placement of the four cross edges (190,080 states). */
function getCrossTable(): Int8Array {
  if (crossTable) return crossTable;
  const table = new Int8Array(24 ** 4).fill(-1);
  let frontier: number[][] = [CROSS_HOME.slice()];
  table[crossKey(CROSS_HOME[0], CROSS_HOME[1], CROSS_HOME[2], CROSS_HOME[3])] = 0;
  for (let depth = 1; frontier.length; depth++) {
    const next: number[][] = [];
    for (const s of frontier)
      for (const m of ALL_MOVES) {
        const to = TO[m];
        const n = [to[s[0]], to[s[1]], to[s[2]], to[s[3]]];
        const key = crossKey(n[0], n[1], n[2], n[3]);
        if (table[key] < 0) {
          table[key] = depth;
          next.push(n);
        }
      }
    frontier = next;
  }
  return (crossTable = table);
}

const pairTables: (Int8Array | null)[] = [null, null, null, null];

/** Distance to home for one corner-edge pair, turning everything but the cross face. */
function getPairTable(slot: number): Int8Array {
  const cached = pairTables[slot];
  if (cached) return cached;
  const table = new Int8Array(24 * 24).fill(-1);
  const home = SLOTS[slot];
  let frontier: [number, number][] = [[home.corner, home.edge]];
  table[CORNER_ID[home.corner] * 24 + EDGE_ID[home.edge]] = 0;
  for (let depth = 1; frontier.length; depth++) {
    const next: [number, number][] = [];
    for (const [c, e] of frontier)
      for (const m of F2L_MOVES) {
        const nc = TO[m][c];
        const ne = TO[m][e];
        const key = CORNER_ID[nc] * 24 + EDGE_ID[ne];
        if (table[key] < 0) {
          table[key] = depth;
          next.push([nc, ne]);
        }
      }
    frontier = next;
  }
  return (pairTables[slot] = table);
}

// ---- cross -----------------------------------------------------------------------------------

/** An optimal cross, as raw moves. */
export function solveCross(state: string): string[] {
  const table = getCrossTable();
  const where = locate(state);
  let s = CROSS_HOME.map((h) => where[h]);
  const out: string[] = [];
  let last = -1;
  for (let d = table[crossKey(s[0], s[1], s[2], s[3])]; d > 0; d--) {
    for (const m of ALL_MOVES) {
      if (!allowedAfter(last, m)) continue;
      const to = TO[m];
      const n = [to[s[0]], to[s[1]], to[s[2]], to[s[3]]];
      if (table[crossKey(n[0], n[1], n[2], n[3])] === d - 1) {
        s = n;
        out.push(MOVE_NAMES[m]);
        last = m;
        break;
      }
    }
  }
  return out;
}

// ---- F2L -------------------------------------------------------------------------------------

function slotSolved(where: Uint8Array, slot: number): boolean {
  return where[SLOTS[slot].corner] === SLOTS[slot].corner && where[SLOTS[slot].edge] === SLOTS[slot].edge;
}

const MAX_PAIR_DEPTH = 11;

/**
 * The shortest way to solve one more pair while keeping the cross and the pairs already in.
 * Returns raw moves, or null if the cross is not solved or nothing was found within the depth limit.
 */
export function solveNextPair(state: string): string[] | null {
  if (!crossSolved(state)) return null;
  const where = locate(state);
  const done = [0, 1, 2, 3].filter((i) => slotSolved(where, i));
  const open = [0, 1, 2, 3].filter((i) => !done.includes(i));
  if (open.length === 0) return [];
  const cross = getCrossTable();

  for (let depth = 1; depth <= MAX_PAIR_DEPTH; depth++)
    for (const target of open) {
      // pieces that must be home at the end: cross, finished pairs, and the target pair
      const keep = [...done, target];
      const tables = keep.map(getPairTable);
      const start = [...CROSS_HOME.map((h) => where[h])];
      for (const i of keep) start.push(where[SLOTS[i].corner], where[SLOTS[i].edge]);
      const n = start.length;
      const path: number[] = [];
      const stack = new Uint8Array((depth + 1) * n);
      stack.set(start, 0);

      const lowerBound = (base: number): number => {
        let h = cross[crossKey(stack[base], stack[base + 1], stack[base + 2], stack[base + 3])];
        for (let k = 0; k < keep.length; k++) {
          const d = tables[k][CORNER_ID[stack[base + 4 + 2 * k]] * 24 + EDGE_ID[stack[base + 5 + 2 * k]]];
          if (d > h) h = d;
        }
        return h;
      };

      const search = (level: number, last: number): boolean => {
        const base = level * n;
        const h = lowerBound(base);
        const left = depth - level;
        if (h > left) return false;
        if (left === 0) return h === 0;
        for (const m of F2L_MOVES) {
          if (!allowedAfter(last, m)) continue;
          const to = TO[m];
          for (let k = 0; k < n; k++) stack[base + n + k] = to[stack[base + k]];
          path[level] = m;
          if (search(level + 1, m)) return true;
        }
        return false;
      };

      if (search(0, -1)) return path.slice(0, depth).map((m) => MOVE_NAMES[m]);
    }
  return null;
}

// ---- the plan --------------------------------------------------------------------------------

export type PlanStage = "cross" | "f2l" | "oll" | "pll" | "auf";

export interface PlanStep {
  stage: PlanStage;
  /** Last-layer case, for OLL and PLL steps. */
  caseId?: string;
  caseName?: { zh: string; en: string };
  /** Turns for a cube held white-down, green in front. */
  alg: string;
}

const WHITE_DOWN = Frame.whiteDown();
const AUFS = ["", "U", "U2", "U'"];
const held = (rawMoves: string[]) => rawMoves.map((m) => WHITE_DOWN.heldMove(m)).join(" ");
const join = (...parts: string[]) => parts.filter(Boolean).join(" ");
const flat = (alg: string) => parseAlg(alg).map((t) => t.text).join(" ");

/**
 * A full CFOP continuation from `state`. The first step is what to do now;
 * later steps assume the earlier ones are done exactly as written.
 * The last layer uses the algs (and the 2-look or full PLL choice) from `prefs`.
 */
export function planCfop(state: string, prefs: AlgPrefs = getPrefs()): PlanStep[] {
  const steps: PlanStep[] = [];
  const apply = (rawMoves: string[]) => {
    for (const t of parseAlg(rawMoves.join(" "))) state = applyTurn(state, t.family, t.amount);
  };
  /** Use the first case of `groups` whose alg, from some angle, reaches `goal`. */
  const lastLayer = (stage: "oll" | "pll", groups: LLGroup[], goal: (s: string) => boolean): boolean => {
    for (const c of llCasesOf(...groups)) {
      const alg = flat(algFor(c.id, prefs));
      for (const auf of AUFS) {
        const after = applyHeld(state, join(auf, alg));
        if (!goal(after)) continue;
        steps.push({ stage, caseId: c.id, caseName: c.name, alg: join(auf, alg) });
        state = after;
        return true;
      }
    }
    return false;
  };

  if (!crossSolved(state)) {
    const moves = solveCross(state);
    steps.push({ stage: "cross", alg: held(moves) });
    apply(moves);
  }
  while (cfopProgress(state) < 5) {
    const moves = solveNextPair(state);
    if (!moves || moves.length === 0) return steps; // out of reach: show what we have
    steps.push({ stage: "f2l", alg: held(moves) });
    apply(moves);
  }
  if (!edgesOriented(state) && !lastLayer("oll", ["eoll"], edgesOriented)) return steps;
  if (!allOriented(state) && !lastLayer("oll", ["ocll"], allOriented)) return steps;
  const finished = (s: string) => finishingAuf(s) !== null;
  if (!finished(state)) {
    const oneLook = prefs.pllMode === "full" && lastLayer("pll", ["cpll", "epll", "pll"], finished);
    if (!oneLook) {
      if (!cornersPermuted(state) && !lastLayer("pll", ["cpll"], cornersPermuted)) return steps;
      if (!finished(state) && !lastLayer("pll", ["epll"], finished)) return steps;
    }
  }
  const auf = finishingAuf(state);
  if (auf) steps.push({ stage: "auf", alg: auf });
  return steps;
}
