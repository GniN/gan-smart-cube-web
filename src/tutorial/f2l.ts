// The 41 F2L cases, and how to recognise which one a pair is in.
// Everything here works on "held" facelets: the cube as seen with the cross on the bottom
// (see viewedState), so U is the last layer and the slot in question is at the front.

import { applyAlg, Frame, invertAlg, viewedState } from "../cube/alg";
import { Face, faceletAt, FACES, NORMAL, SOLVED, Vec } from "../cube/model";
import type { CaseGroup, TutorialCase } from "./cases";

/** Which front slot a case is about: 1 = front-right, -1 = front-left. */
export type Side = 1 | -1;

type Role = "d" | "f" | "s";

interface Piece {
  pos: Vec;
  /** The face each of the piece's stickers is on: cross colour, front colour, side colour. */
  at: Partial<Record<Role, Face>>;
}

export interface Pair {
  corner: Piece;
  edge: Piece;
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const centerOf = (v: string, f: Face) => v[FACES.indexOf(f) * 9 + 4];

const CUBIES: { pos: Vec; faces: Face[] }[] = [];
for (const x of [-1, 0, 1])
  for (const y of [-1, 0, 1])
    for (const z of [-1, 0, 1]) {
      const pos: Vec = [x, y, z];
      const faces = FACES.filter((f) => dot(pos, NORMAL[f]) === 1);
      if (faces.length >= 2) CUBIES.push({ pos, faces });
    }

/** Where the corner and edge of a front slot are. Null if the facelets make no sense. */
export function locatePair(held: string, side: Side): Pair | null {
  const colour: Record<Role, string> = {
    d: centerOf(held, "D"),
    f: centerOf(held, "F"),
    s: centerOf(held, side > 0 ? "R" : "L"),
  };
  const find = (roles: Role[]): Piece | null => {
    for (const { pos, faces } of CUBIES) {
      if (faces.length !== roles.length) continue;
      const at: Partial<Record<Role, Face>> = {};
      for (const f of faces) {
        const role = roles.find((r) => colour[r] === held[faceletAt(pos, f)]);
        if (role) at[role] = f;
      }
      if (roles.every((r) => at[r])) return { pos, at };
    }
    return null;
  };
  const corner = find(["d", "f", "s"]);
  const edge = find(["f", "s"]);
  return corner && edge ? { corner, edge } : null;
}

const signature = (p: Pair) => `${p.corner.pos}|${p.corner.at.d}${p.corner.at.f}|${p.edge.pos}|${p.edge.at.f}`;

/** The exact placement of a slot's pair. */
export function pairSignature(held: string, side: Side): string {
  const pair = locatePair(held, side);
  return pair ? signature(pair) : "";
}

export const AUFS = ["", "U", "U2", "U'"];

/** The same for every turn of the top layer: two placements with the same key are the same case. */
export function f2lKey(held: string, side: Side): string {
  return AUFS.map((auf) => pairSignature(applyAlg(held, auf), side)).sort()[0];
}

const HELD_SOLVED = viewedState(SOLVED, Frame.whiteDown());

/** A case as held facelets: the state its alg solves. */
export const heldCaseState = (alg: string) => applyAlg(HELD_SOLVED, invertAlg(alg));

/** The front slot an alg works on, judged by which pair it leaves unsolved. */
export function sideOf(alg: string): Side {
  const held = heldCaseState(alg);
  return pairSignature(held, 1) === pairSignature(HELD_SOLVED, 1) ? -1 : 1;
}

export const SOLVED_KEY = f2lKey(HELD_SOLVED, 1);

// ---- the cases -------------------------------------------------------------------------------

// One alg per case, for the front-right slot, built only from R U R' and F' U F style triggers so
// that no other slot is disturbed. Found by exhaustive search; tests check that the 41 are all there.
const ALGS: string[] = [
  "F' U' F",
  "R U R'",
  "U R U' R'",
  "U' F' U F",
  "F' U F R U2 R'",
  "R U' R' F' U' F",
  "F' U F U R U' R'",
  "F' U F U2 F' U' F",
  "F' U F U2 R U R'",
  "F' U2 F U F' U' F",
  "R U R' U F' U2 F",
  "R U R' U' F' U' F",
  "R U R' U' R U R'",
  "R U' R' U R U' R'",
  "R U' R' U2 F' U' F",
  "R U' R' U2 R U R'",
  "R U2 R' U' R U R'",
  "U F' U F U' F' U' F",
  "U F' U' F U F' U2 F",
  "U F' U' F U' R U R'",
  "U F' U2 F U F' U2 F",
  "U F' U2 F U' R U R'",
  "U R U R' U2 F' U' F",
  "U R U R' U2 R U R'",
  "U R U2 R' U R U' R'",
  "U' F' U2 F U' F' U F",
  "U' R U R' U F' U' F",
  "U' R U R' U R U R'",
  "U' R U R' U' R U2 R'",
  "U' R U' R' U R U R'",
  "U' R U' R' U' R U2 R'",
  "U' R U2 R' U F' U' F",
  "U' R U2 R' U' R U2 R'",
  "F' U F R U' R' U2 R U R'",
  "F' U F U R U' R' U' R U2 R'",
  "F' U F U' R U R' U R U R'",
  "F' U F U' R U2 R' U' R U2 R'",
  "R U R' U R U2 R' U2 R U R'",
  "R U R' U' R U R' U' R U R'",
  "R U R' U' R U2 R' U' R U R'",
  "R U R' U2 R U' R' U R U R'",
];

interface Text {
  zh: string;
  en: string;
}

const EDGE_SPOT: Record<string, Text> = {
  "0,1,1": { zh: "前", en: "front" },
  "1,1,0": { zh: "右", en: "right" },
  "0,1,-1": { zh: "後", en: "back" },
  "-1,1,0": { zh: "左", en: "left" },
};
const WHITE: Record<string, Text> = {
  U: { zh: "上", en: "up" },
  F: { zh: "前", en: "front" },
  R: { zh: "右", en: "right" },
};

export type F2lGroup = Extract<CaseGroup, "f2lSide" | "f2lUp" | "f2lEdgeIn" | "f2lCornerIn" | "f2lBothIn">;

function describe(alg: string): { group: F2lGroup; name: Text; note: Text; order: string } {
  const pair = locatePair(heldCaseState(alg), 1);
  if (!pair) throw new Error(`not an F2L alg: ${alg}`);
  const { corner, edge } = pair;
  const cornerIn = corner.pos[1] === -1;
  const edgeIn = edge.pos[1] === 0;
  const white = corner.at.d!;

  let cName: Text;
  let cNote: Text;
  if (!cornerIn) {
    const w = WHITE[white];
    cName = { zh: `白色朝${w.zh}`, en: `White ${w.en}` };
    cNote = { zh: `角塊在槽位正上方,白色朝${w.zh}。`, en: `The corner is above the slot with white facing ${w.en}.` };
  } else if (white === "D") {
    cName = { zh: "角塊已歸位", en: "Corner solved" };
    cNote = { zh: "角塊已經在槽位裡、方向正確。", en: "The corner is already solved in the slot." };
  } else {
    const w = WHITE[white];
    cName = { zh: `角塊卡在槽位(白朝${w.zh})`, en: `Corner stuck in slot (white ${w.en})` };
    cNote = { zh: `角塊在槽位裡,但白色朝${w.zh}。`, en: `The corner is in the slot, but with white facing ${w.en}.` };
  }

  let eName: Text;
  let eNote: Text;
  if (!edgeIn) {
    const spot = EDGE_SPOT[String(edge.pos)];
    const frontUp = edge.at.f === "U";
    // Named by colour for the usual hold (white down, green in front, so orange on the right).
    eName = {
      zh: `邊塊在${spot.zh}(${frontUp ? "綠" : "橘"}色朝上)`,
      en: `edge ${spot.en} (${frontUp ? "green" : "orange"} up)`,
    };
    eNote = {
      zh: `邊塊在頂層${spot.zh}方,朝上的是${frontUp ? "前面(綠色)" : "右面(橘色)"}的顏色。`,
      en: `The edge is at the ${spot.en} of the top layer, showing the ${frontUp ? "front (green)" : "right (orange)"} colour on top.`,
    };
  } else if (edge.at.f === "F") {
    eName = { zh: "邊塊已歸位", en: "edge solved" };
    eNote = { zh: "邊塊已經在槽位裡、方向正確。", en: "The edge is already solved in the slot." };
  } else {
    eName = { zh: "邊塊在槽位翻面", en: "edge flipped in slot" };
    eNote = { zh: "邊塊在槽位裡,但翻面了。", en: "The edge is in the slot, but flipped." };
  }

  const group: F2lGroup =
    cornerIn && edgeIn ? "f2lBothIn" : cornerIn ? "f2lCornerIn" : edgeIn ? "f2lEdgeIn" : white === "U" ? "f2lUp" : "f2lSide";
  // Cases that look alike sit next to each other: by corner first, then by where the edge is.
  const order = [
    "FRUD".indexOf(white),
    edgeIn ? 9 : ["0,1,1", "1,1,0", "0,1,-1", "-1,1,0"].indexOf(String(edge.pos)),
    "FRU".indexOf(edge.at.f!),
  ].join("");
  return {
    order,
    group,
    name: { zh: `${cName.zh} · ${eName.zh}`, en: `${cName.en}, ${eName.en}` },
    note: { zh: cNote.zh + eNote.zh, en: `${cNote.en} ${eNote.en}` },
  };
}

const GROUP_ORDER: F2lGroup[] = ["f2lSide", "f2lUp", "f2lEdgeIn", "f2lCornerIn", "f2lBothIn"];

/** The full set, grouped. */
export const F2L_SET: TutorialCase[] = ALGS.map((alg) => ({ alg, ...describe(alg) }))
  .sort(
    (a, b) =>
      GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || (a.order < b.order ? -1 : a.order > b.order ? 1 : 0),
  )
  .map((c, i, all) => ({
    id: `${c.group}-${all.slice(0, i).filter((o) => o.group === c.group).length + 1}`,
    group: c.group,
    name: c.name,
    alg: c.alg,
    highlight: "f2l" as const,
    note: c.note,
  }));
