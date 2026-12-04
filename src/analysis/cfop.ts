// CFOP step detection for a white cross.
// Works on raw facelets (centers fixed, white = U, yellow = D), so it does not matter how the cube is held.

import { applyTurn, cubieSolved, isSolved, Vec } from "../cube/model";
import { countTurns } from "./stats";

export const STEP_IDS = ["cross", "f2l1", "f2l2", "f2l3", "f2l4", "oll", "pll"] as const;
export type StepId = (typeof STEP_IDS)[number];

const CROSS_EDGES: Vec[] = [
  [1, 1, 0],
  [-1, 1, 0],
  [0, 1, 1],
  [0, 1, -1],
];

const SLOTS: { corner: Vec; edge: Vec }[] = [];
for (const sx of [1, -1]) for (const sz of [1, -1]) SLOTS.push({ corner: [sx, 1, sz], edge: [sx, 0, sz] });

const D_FACE_START = 27;

export function crossSolved(state: string): boolean {
  return CROSS_EDGES.every((p) => cubieSolved(state, p));
}

export function solvedPairs(state: string): number {
  return SLOTS.filter((s) => cubieSolved(state, s.corner) && cubieSolved(state, s.edge)).length;
}

/** 0 nothing, 1 cross, 2-5 cross + 1-4 pairs, 6 last layer oriented, 7 solved. */
export function cfopProgress(state: string): number {
  if (isSolved(state)) return 7;
  if (!crossSolved(state)) return 0;
  const pairs = solvedPairs(state);
  if (pairs < 4) return 1 + pairs;
  const yellow = state[D_FACE_START + 4];
  for (let i = 0; i < 9; i++) if (state[D_FACE_START + i] !== yellow) return 5;
  return 6;
}

export interface TimedMove {
  /** Raw quarter turn, e.g. "R'" */
  move: string;
  /** Milliseconds since the first move of the solve. */
  t: number;
}

export interface Segment {
  step: StepId;
  /** No turns were needed: the step was already done when the previous one finished. */
  skipped: boolean;
  startT: number;
  endT: number;
  /** Time between the end of the previous step and the first turn of this one. */
  recognition: number;
  execution: number;
  duration: number;
  turns: number;
  tps: number;
  moves: string[];
}

/** Replay a solve and cut it into CFOP steps. Steps that were never reached are left out. */
export function analyzeSolve(start: string, moves: TimedMove[]): Segment[] {
  // reach[level] = index of the move that first brought progress to `level` (-1: already there at the start)
  const reach: number[] = [];
  let best = cfopProgress(start);
  for (let level = 1; level <= best; level++) reach[level] = -1;
  let state = start;
  moves.forEach((m, i) => {
    state = applyTurn(state, m.move[0], m.move.endsWith("'") ? -1 : 1);
    const p = cfopProgress(state);
    for (let level = best + 1; level <= p; level++) reach[level] = i;
    if (p > best) best = p;
  });

  const segments: Segment[] = [];
  let prev = -1;
  for (let level = 1; level <= best; level++) {
    const end = reach[level];
    const slice = end > prev ? moves.slice(prev + 1, end + 1) : [];
    const startT = prev >= 0 ? moves[prev].t : 0;
    const endT = end >= 0 ? moves[end].t : 0;
    const firstT = slice.length ? slice[0].t : startT;
    const duration = Math.max(0, endT - startT);
    const turns = countTurns(slice.map((m) => m.move));
    segments.push({
      step: STEP_IDS[level - 1],
      skipped: slice.length === 0,
      startT,
      endT,
      recognition: Math.max(0, firstT - startT),
      execution: Math.max(0, endT - firstT),
      duration,
      turns,
      tps: duration > 0 ? turns / (duration / 1000) : 0,
      moves: slice.map((m) => m.move),
    });
    if (end > prev) prev = end;
  }
  return segments;
}
