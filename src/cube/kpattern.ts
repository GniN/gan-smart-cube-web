// Bridge from our facelet strings to cubing.js KPattern (needed for its solver).

import { KPattern, type KPuzzle } from "cubing/kpuzzle";
import { Face, faceletAt, NORMAL, Vec } from "./model";

// cubing.js piece order for the 3x3x3 (Reid order).
const EDGES = "UF UR UB UL DF DR DB DL FR FL BR BL".split(" ");
const CORNERS = "UFR URB UBL ULF DRF DFL DLB DBR".split(" ");

function slotFacelets(name: string): number[] {
  const faces = name.split("") as Face[];
  const pos = [0, 1, 2].map((axis) => faces.reduce((s, f) => s + NORMAL[f][axis], 0)) as unknown as Vec;
  return faces.map((f) => faceletAt(pos, f));
}

const EDGE_FACELETS = EDGES.map(slotFacelets);
const CORNER_FACELETS = CORNERS.map(slotFacelets);

function readOrbit(state: string, names: string[], slots: number[][]) {
  const n = names[0].length;
  const pieces: number[] = [];
  const orientation: number[] = [];
  for (const slot of slots) {
    const colors = slot.map((i) => state[i]);
    let found = false;
    for (let p = 0; p < names.length && !found; p++)
      for (let o = 0; o < n && !found; o++)
        if (colors.every((c, k) => c === names[p][(o + k) % n])) {
          pieces.push(p);
          orientation.push(o);
          found = true;
        }
    if (!found) throw new Error("invalid cube state");
  }
  return { pieces, orientation };
}

export function faceletsToPattern(kpuzzle: KPuzzle, state: string): KPattern {
  const base = kpuzzle.defaultPattern().patternData;
  return new KPattern(kpuzzle, {
    ...base,
    EDGES: readOrbit(state, EDGES, EDGE_FACELETS),
    CORNERS: readOrbit(state, CORNERS, CORNER_FACELETS),
  });
}
