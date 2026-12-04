// Which tutorial cases fit the cube as it is right now.

import { crossSolved, cfopProgress } from "../analysis/cfop";
import { applyAlg, Frame, viewedState } from "../cube/alg";
import {
  algFor,
  allOriented,
  applyHeld,
  cornersPermuted,
  edgesOriented,
  finishingAuf,
  llCasesOf,
  type LLGroup,
} from "./algs";
import { CASES } from "./cases";
import { AUFS, f2lKey, heldCaseState, pairSignature, sideOf, type Side } from "./f2l";

export interface Usable {
  caseId: string;
  /** Turns to make before the case's alg: a rotation to bring the slot to the front, then a top-layer turn. */
  prefix: string;
}

const WHITE_DOWN = Frame.whiteDown();
const SPINS = ["", "y", "y'", "y2"];
const join = (...parts: string[]) => parts.filter(Boolean).join(" ");

interface F2lEntry {
  id: string;
  side: Side;
  key: string;
  signature: string;
}

let f2lEntries: F2lEntry[] | null = null;

function getF2lEntries(): F2lEntry[] {
  f2lEntries ??= CASES.filter((c) => c.highlight === "f2l").map((c) => {
    const side = sideOf(c.alg);
    const held = heldCaseState(c.alg);
    return { id: c.id, side, key: f2lKey(held, side), signature: pairSignature(held, side) };
  });
  return f2lEntries;
}

function usableF2l(state: string): Usable[] {
  const out: Usable[] = [];
  const held = viewedState(state, WHITE_DOWN);
  for (const spin of SPINS) {
    const turned = applyAlg(held, spin);
    for (const side of [1, -1] as const) {
      const key = f2lKey(turned, side);
      for (const entry of getF2lEntries()) {
        if (entry.side !== side || entry.key !== key || out.some((u) => u.caseId === entry.id)) continue;
        const auf = AUFS.find((a) => pairSignature(applyAlg(turned, a), side) === entry.signature);
        if (auf !== undefined) out.push({ caseId: entry.id, prefix: join(spin, auf) });
      }
    }
  }
  return out;
}

function usableLastLayer(state: string): Usable[] {
  const out: Usable[] = [];
  const collect = (groups: LLGroup[], goal: (s: string) => boolean) => {
    for (const c of llCasesOf(...groups)) {
      if (out.some((u) => u.caseId === c.id)) continue;
      const auf = AUFS.find((a) => goal(applyHeld(state, join(a, algFor(c.id)))));
      if (auf !== undefined) out.push({ caseId: c.id, prefix: auf });
    }
  };
  if (!edgesOriented(state)) collect(["eoll"], edgesOriented);
  else if (!allOriented(state)) collect(["ocll"], allOriented);
  else if (finishingAuf(state) === null) {
    if (!cornersPermuted(state)) collect(["cpll"], cornersPermuted);
    collect(["cpll", "epll", "pll"], (s) => finishingAuf(s) !== null);
  }
  return out;
}

/** The cases whose alg can be used on `state` (raw facelets) as the next step of a white-cross solve. */
export function usableCases(state: string): Usable[] {
  if (!crossSolved(state)) return [];
  const progress = cfopProgress(state);
  if (progress < 5) return usableF2l(state);
  return progress < 7 ? usableLastLayer(state) : [];
}
