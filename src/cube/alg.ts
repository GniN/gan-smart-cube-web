// Algorithm parsing, and translation between the notation a human reads (which may contain
// wide moves, slices and rotations) and what a smart cube reports (face turns named by center color).

import { applyTurn, Face, FACES, OPPOSITE, SOLVED } from "./model";

export interface Token {
  /** e.g. "R", "r", "M", "x" */
  family: string;
  /** 1, 2 or -1 (also -2 for "R2'") */
  amount: number;
  text: string;
}

/** A face turn as the cube reports it. `amount` is in quarter turns, clockwise positive. */
export interface FaceTurn {
  face: Face;
  amount: number;
}

const TOKEN_RE = /^([URFDLBurfdlbMESxyz])(w?)(\d?)('?)$/;

export function parseAlg(alg: string): Token[] {
  const out: Token[] = [];
  // "(R U R' U')3" repeats the group
  let text = alg;
  for (let i = 0; i < 5 && /\)\s*\d/.test(text); i++)
    text = text.replace(/\(([^()]*)\)\s*(\d+)/g, (_, body: string, n: string) => `${body} `.repeat(Math.min(parseInt(n, 10), 12)));
  for (const raw of text.replace(/[()[\],]/g, " ").split(/\s+/)) {
    if (!raw) continue;
    const m = TOKEN_RE.exec(raw.replace(/[’`]/g, "'"));
    if (!m) throw new Error(`cannot parse move "${raw}"`);
    let family = m[1];
    if (m[2]) family = family.toLowerCase();
    const n = m[3] ? parseInt(m[3], 10) : 1;
    const amount = m[4] ? -n : n;
    out.push({ family, amount, text: formatTurn(family, amount) });
  }
  return out;
}

export function formatTurn(family: string, amount: number): string {
  const n = Math.abs(amount);
  return family + (n === 1 ? "" : String(n)) + (amount < 0 ? "'" : "");
}

export const algToString = (tokens: Token[]) => tokens.map((t) => t.text).join(" ");

export function invertTokens(tokens: Token[]): Token[] {
  return tokens
    .slice()
    .reverse()
    .map((t) => {
      const amount = Math.abs(t.amount) === 2 ? t.amount : -t.amount;
      return { family: t.family, amount, text: formatTurn(t.family, amount) };
    });
}

export const invertAlg = (alg: string) => algToString(invertTokens(parseAlg(alg)));

/** Apply any alg (wide moves, slices and rotations included) to a facelet string, geometrically. */
export function applyAlg(state: string, alg: string | Token[]): string {
  const tokens = typeof alg === "string" ? parseAlg(alg) : alg;
  for (const t of tokens) state = applyTurn(state, t.family, t.amount);
  return state;
}

export const stateOfAlg = (alg: string | Token[]) => applyAlg(SOLVED, alg);

// Content moves p0 -> p1 -> p2 -> p3 when the whole cube rotates like a clockwise turn of the key face.
const ROTATION_CYCLE: Record<"R" | "U" | "F", Face[]> = {
  R: ["F", "U", "B", "D"],
  U: ["F", "L", "B", "R"],
  F: ["U", "R", "D", "L"],
};

/**
 * How the cube is being held: for each direction (as the solver sees it), which center is there.
 * Smart cubes name turns by center color, so this is what maps notation to reported moves.
 */
export class Frame {
  private constructor(private cur: Record<Face, Face>) {}

  /** White on top, green in front: the cube's own naming. */
  static raw(): Frame {
    return new Frame({ U: "U", R: "R", F: "F", D: "D", L: "L", B: "B" });
  }

  /** White on the bottom, green in front (the raw frame after z2). */
  static whiteDown(): Frame {
    return new Frame({ U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" });
  }

  clone(): Frame {
    return new Frame({ ...this.cur });
  }

  /** Center (raw face name) currently at the held position. */
  toRaw(held: Face): Face {
    return this.cur[held];
  }

  /** Held position of a raw face. */
  toHeld(raw: Face): Face {
    return FACES.find((f) => this.cur[f] === raw)!;
  }

  private rotate(axis: "R" | "U" | "F", amount: number) {
    const n = ((amount % 4) + 4) % 4;
    const cycle = ROTATION_CYCLE[axis];
    for (let i = 0; i < n; i++) {
      const next = { ...this.cur };
      for (let k = 0; k < 4; k++) next[cycle[(k + 1) % 4]] = this.cur[cycle[k]];
      this.cur = next;
    }
  }

  /**
   * Face turns the cube will report when the solver performs `token`, in any order
   * (they always commute). Updates the frame when the token re-orients the cube.
   */
  expand(token: Token): FaceTurn[] {
    const a = token.amount;
    const turn = (held: Face, amount: number): FaceTurn => ({ face: this.cur[held], amount });
    const f = token.family;
    let out: FaceTurn[];
    switch (f) {
      case "x": out = []; this.rotate("R", a); break;
      case "y": out = []; this.rotate("U", a); break;
      case "z": out = []; this.rotate("F", a); break;
      case "r": out = [turn("L", a)]; this.rotate("R", a); break;
      case "l": out = [turn("R", a)]; this.rotate("R", -a); break;
      case "u": out = [turn("D", a)]; this.rotate("U", a); break;
      case "d": out = [turn("U", a)]; this.rotate("U", -a); break;
      case "f": out = [turn("B", a)]; this.rotate("F", a); break;
      case "b": out = [turn("F", a)]; this.rotate("F", -a); break;
      case "M": out = [turn("L", -a), turn("R", a)]; this.rotate("R", -a); break;
      case "E": out = [turn("D", -a), turn("U", a)]; this.rotate("U", -a); break;
      case "S": out = [turn("F", -a), turn("B", a)]; this.rotate("F", a); break;
      default: out = [turn(f as Face, a)];
    }
    return out;
  }

  /** Name a raw move ("R'") the way the solver sees it in this frame. */
  heldMove(rawMove: string): string {
    return this.toHeld(rawMove[0] as Face) + rawMove.slice(1);
  }
}

/** Flatten an alg into the raw face turns a smart cube would report, as move strings. */
export function toRawMoves(alg: string | Token[], frame: Frame = Frame.raw()): string[] {
  const tokens = typeof alg === "string" ? parseAlg(alg) : alg;
  const f = frame.clone();
  const out: string[] = [];
  for (const t of tokens) for (const turn of f.expand(t)) out.push(formatTurn(turn.face, turn.amount));
  return out;
}

/** Split "R2" into quarter turns, the way a smart cube reports them. */
export function toQuarterTurns(moves: string[]): string[] {
  const out: string[] = [];
  for (const m of parseAlg(moves.join(" "))) {
    const n = Math.abs(m.amount);
    for (let i = 0; i < n; i++) out.push(m.family + (m.amount < 0 ? "'" : ""));
  }
  return out;
}

const SPINS = ["", "y", "y2", "y'"];
const TILTS = ["", "x", "x2", "x'", "z", "z'"];

/** The facelets as the solver sees them when holding the cube in `frame` (centers move with the cube). */
export function viewedState(state: string, frame: Frame): string {
  for (const tilt of TILTS)
    for (const spin of SPINS) {
      const s = applyAlg(state, `${tilt} ${spin}`);
      if (s[4] === frame.toRaw("U") && s[22] === frame.toRaw("F")) return s;
    }
  return state;
}

export const isOpposite = (a: Face, b: Face) => OPPOSITE[a] === b;

/** Collapse runs of the same face into single turns, for display ("R R" -> "R2", "R R'" -> nothing). */
export function simplifyMoves(moves: string[]): string[] {
  const out: FaceTurn[] = [];
  for (const t of parseAlg(moves.join(" "))) {
    const last = out[out.length - 1];
    if (last && last.face === t.family) {
      last.amount = (((last.amount + t.amount) % 4) + 4) % 4;
      if (last.amount === 0) out.pop();
    } else out.push({ face: t.family as Face, amount: ((t.amount % 4) + 4) % 4 });
  }
  return out.map((t) => formatTurn(t.face, t.amount === 3 ? -1 : t.amount));
}
