// Scramble generation and solving, backed by cubing.js (both run in a web worker).

import { cube3x3x3 } from "cubing/puzzles";
import { randomScrambleForEvent } from "cubing/scramble";
import { experimentalSolve3x3x3IgnoringCenters } from "cubing/search";
import { faceletsToPattern } from "./kpattern";
import { FACES, relativeState, SOLVED } from "./model";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

/** Random-move scramble, used only if the random-state scrambler cannot run. */
export function fallbackScramble(length = 22, random: () => number = Math.random): string {
  const out: string[] = [];
  let last = -1;
  let beforeLast = -1;
  while (out.length < length) {
    const f = Math.floor(random() * 6);
    // faces i and i+3 are opposite: avoid "R R" and "R L R"
    if (f === last || (f % 3 === last % 3 && f === beforeLast)) continue;
    out.push(FACES[f] + ["", "'", "2"][Math.floor(random() * 3)]);
    beforeLast = last;
    last = f;
  }
  return out.join(" ");
}

/** A WCA random-state scramble (white on top, green in front). */
export async function randomScramble(): Promise<string> {
  try {
    return (await withTimeout(randomScrambleForEvent("333"), 15000)).toString();
  } catch (e) {
    console.warn("random-state scrambler unavailable, using random moves", e);
    return fallbackScramble();
  }
}

/** Face turns that solve the given state. */
export async function solveState(state: string): Promise<string> {
  if (state === SOLVED) return "";
  const kpuzzle = await cube3x3x3.kpuzzle();
  const solution = await withTimeout(experimentalSolve3x3x3IgnoringCenters(faceletsToPattern(kpuzzle, state)), 20000);
  return solution.toString();
}

/** Raw face turns ("R", "U2", ...) that lead from one state to another. */
export async function pathBetween(from: string, to: string): Promise<string[]> {
  if (from === to) return [];
  const alg = await solveState(relativeState(from, to));
  return alg.split(/\s+/).filter(Boolean);
}
