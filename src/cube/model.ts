// Facelet-level 3x3x3 model, built from geometry so that no move table is typed by hand.
// Facelet string layout is Kociemba's: faces in order U R F D L B, 9 stickers each, row by row.
// Coordinates: +x = R, +y = U, +z = F.

export type Face = "U" | "R" | "F" | "D" | "L" | "B";
export const FACES: Face[] = ["U", "R", "F", "D", "L", "B"];
export const SOLVED = FACES.map((f) => f.repeat(9)).join("");

export type Vec = readonly [number, number, number];

export const NORMAL: Record<Face, Vec> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

export const OPPOSITE: Record<Face, Face> = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };

/** Quarter turn of space, clockwise when looking at the given face from outside. */
const ROT: Record<Face, (v: Vec) => Vec> = {
  U: ([x, y, z]) => [-z, y, x],
  D: ([x, y, z]) => [z, y, -x],
  R: ([x, y, z]) => [x, z, -y],
  L: ([x, y, z]) => [x, -z, y],
  F: ([x, y, z]) => [y, -x, z],
  B: ([x, y, z]) => [-y, x, z],
};

interface Sticker {
  pos: Vec;
  normal: Vec;
}

function stickerPos(face: Face, r: number, c: number): Vec {
  switch (face) {
    case "U": return [c - 1, 1, r - 1];
    case "R": return [1, 1 - r, 1 - c];
    case "F": return [c - 1, 1 - r, 1];
    case "D": return [c - 1, -1, 1 - r];
    case "L": return [-1, 1 - r, c - 1];
    case "B": return [1 - c, 1 - r, -1];
  }
}

const STICKERS: Sticker[] = [];
for (const face of FACES)
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) STICKERS.push({ pos: stickerPos(face, r, c), normal: NORMAL[face] });

/** The cubie a facelet belongs to. */
export const stickerPosition = (index: number): Vec => STICKERS[index].pos;

const key = (pos: Vec, normal: Vec) => `${pos.join(",")}|${normal.join(",")}`;
const INDEX = new Map<string, number>();
STICKERS.forEach((s, i) => INDEX.set(key(s.pos, s.normal), i));

/** Index of the sticker of the cubie at `pos` that faces `face`. */
export function faceletAt(pos: Vec, face: Face): number {
  const i = INDEX.get(key(pos, NORMAL[face]));
  if (i === undefined) throw new Error(`no sticker at ${pos} facing ${face}`);
  return i;
}

/** A permutation in "from" form: next[j] = prev[from[j]]. */
export type Perm = number[];

function buildPerm(rotFace: Face, inLayer: (pos: Vec) => boolean): Perm {
  const from = STICKERS.map((_, i) => i);
  STICKERS.forEach((s, i) => {
    if (!inLayer(s.pos)) return;
    const j = INDEX.get(key(ROT[rotFace](s.pos), ROT[rotFace](s.normal)))!;
    from[j] = i;
  });
  return from;
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Quarter-turn permutations for every move family we understand.
const QUARTER: Record<string, Perm> = {};
for (const f of FACES) {
  QUARTER[f] = buildPerm(f, (p) => dot(p, NORMAL[f]) === 1);
  // wide move: outer layer + middle layer
  QUARTER[f.toLowerCase()] = buildPerm(f, (p) => dot(p, NORMAL[f]) >= 0);
}
QUARTER.M = buildPerm("L", (p) => p[0] === 0);
QUARTER.E = buildPerm("D", (p) => p[1] === 0);
QUARTER.S = buildPerm("F", (p) => p[2] === 0);
QUARTER.x = buildPerm("R", () => true);
QUARTER.y = buildPerm("U", () => true);
QUARTER.z = buildPerm("F", () => true);

export function applyPerm(state: string, from: Perm): string {
  let out = "";
  for (let j = 0; j < 54; j++) out += state[from[j]];
  return out;
}

/** Apply a quarter-turn family (`R`, `r`, `M`, `x`, ...) `amount` times (negative = counter-clockwise). */
export function applyTurn(state: string, family: string, amount: number): string {
  const perm = QUARTER[family];
  if (!perm) throw new Error(`unknown move family: ${family}`);
  const n = ((amount % 4) + 4) % 4;
  for (let i = 0; i < n; i++) state = applyPerm(state, perm);
  return state;
}

export const isSolved = (state: string) => state === SOLVED;

/** Is the cubie at `pos` in its home position and orientation (relative to the centers)? */
export function cubieSolved(state: string, pos: Vec): boolean {
  for (const f of FACES) {
    if (dot(pos, NORMAL[f]) !== 1) continue;
    if (state[faceletAt(pos, f)] !== state[FACES.indexOf(f) * 9 + 4]) return false;
  }
  return true;
}

/**
 * Convert a state (with fixed centers) into the permutation that produces it from solved,
 * so that states can be composed: applyPerm(a, stateToPerm(b)) = "do a, then do b".
 */
export function stateToPerm(state: string): Perm {
  const from: Perm = new Array(54).fill(-1);
  const coords = [-1, 0, 1];
  for (const x of coords)
    for (const y of coords)
      for (const z of coords) {
        const pos: Vec = [x, y, z];
        const faces = FACES.filter((f) => dot(pos, NORMAL[f]) === 1);
        if (faces.length === 0) continue;
        const colors = faces.map((f) => state[faceletAt(pos, f)] as Face);
        // home position of the cubie that carries these colors
        const home: Vec = [0, 1, 2].map((axis) =>
          colors.reduce((sum, c) => sum + NORMAL[c][axis], 0),
        ) as unknown as Vec;
        faces.forEach((f, k) => {
          from[faceletAt(pos, f)] = faceletAt(home, colors[k]);
        });
      }
  if (from.includes(-1)) throw new Error("invalid cube state");
  return from;
}

export function isValidFacelets(state: string): boolean {
  if (state.length !== 54) return false;
  try {
    const p = stateToPerm(state);
    return new Set(p).size === 54;
  } catch {
    return false;
  }
}

/**
 * The state a solver must solve to get a sequence that leads from `from` to `to`:
 * its solution X satisfies "from, then X" = `to`.
 */
export function relativeState(from: string, to: string): string {
  const toPerm = stateToPerm(to);
  const inverse: Perm = new Array(54);
  toPerm.forEach((src, j) => (inverse[src] = j));
  return applyPerm(applyPerm(SOLVED, inverse), stateToPerm(from));
}
