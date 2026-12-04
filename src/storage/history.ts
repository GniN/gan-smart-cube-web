// Solve history, kept in localStorage.

import type { Segment, TimedMove } from "../analysis/cfop";

export type Penalty = "" | "+2" | "DNF";

export interface SolveRecord {
  id: string;
  date: string;
  scramble: string;
  /** Time on the clock, before any penalty (ms). */
  timeMs: number;
  penalty: Penalty;
  inspectionMs: number;
  turns: number;
  tps: number;
  moves: TimedMove[];
  segments: Segment[];
}

const KEY = "gan-trainer:solves";

/** Result that counts for averages: Infinity for a DNF. */
export function effectiveTime(r: SolveRecord): number {
  if (r.penalty === "DNF") return Infinity;
  return r.timeMs + (r.penalty === "+2" ? 2000 : 0);
}

export function loadSolves(): SolveRecord[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function store(solves: SolveRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(solves));
  } catch (e) {
    console.warn("could not save solve history", e);
  }
}

export function addSolve(record: SolveRecord) {
  store([...loadSolves(), record]);
}

export function updateSolve(record: SolveRecord) {
  store(loadSolves().map((r) => (r.id === record.id ? record : r)));
}

export function deleteSolve(id: string) {
  store(loadSolves().filter((r) => r.id !== id));
}

export function clearSolves() {
  store([]);
}

export function exportSolves(): string {
  return JSON.stringify(loadSolves(), null, 2);
}
