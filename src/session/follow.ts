// Follows a move sequence (a scramble or a tutorial alg) as the solver performs it on the cube.

import { Frame, formatTurn, parseAlg, simplifyMoves, Token, FaceTurn } from "../cube/alg";
import { Face, OPPOSITE } from "../cube/model";

export type StepStatus = "done" | "current" | "pending";

interface Step {
  text: string;
  turns: FaceTurn[];
  group: number;
}

interface Group {
  target: Map<Face, number>;
  /** How the cube is held when this group starts. */
  frame: Frame;
}

const mod4 = (n: number) => ((n % 4) + 4) % 4;

function inverseMove(move: string): string {
  return move.endsWith("'") ? move[0] : move[0] + "'";
}

export class AlgFollower {
  readonly steps: Step[] = [];
  private groups: Group[] = [];
  private finalFrame: Frame;
  private gi = 0;
  private acc = new Map<Face, number>();
  /** Stack of raw moves that are not part of the sequence and must be undone. */
  private wrong: string[] = [];

  constructor(alg: string | Token[], startFrame: Frame = Frame.raw()) {
    const tokens = typeof alg === "string" ? parseAlg(alg) : alg;
    const frame = startFrame.clone();
    for (const token of tokens) {
      const before = frame.clone();
      const turns = frame.expand(token);
      const last = this.groups[this.groups.length - 1];
      let merge = false;
      if (last) {
        if (turns.length === 0) merge = true;
        else if (last.target.size > 0) {
          // Opposite faces commute, so "R L" may be done in either order.
          const faces = [...last.target.keys()];
          merge = turns.every((t) => faces.every((f) => OPPOSITE[f] === t.face));
        }
      }
      if (!merge) this.groups.push({ target: new Map(), frame: before });
      const group = this.groups[this.groups.length - 1];
      for (const t of turns) group.target.set(t.face, mod4(t.amount));
      this.steps.push({ text: token.text, turns, group: this.groups.length - 1 });
    }
    this.finalFrame = frame;
    this.skipEmptyGroups();
  }

  private skipEmptyGroups() {
    while (this.gi < this.groups.length && this.groupComplete()) {
      this.gi++;
      this.acc = new Map();
    }
  }

  private groupComplete(): boolean {
    const g = this.groups[this.gi];
    for (const [face, amount] of g.target) if (mod4(this.acc.get(face) ?? 0) !== amount) return false;
    return true;
  }

  /** Feed one quarter turn as reported by the cube, e.g. "R" or "U'". */
  onMove(rawMove: string) {
    const face = rawMove[0] as Face;
    const dir = rawMove.endsWith("'") ? -1 : 1;
    if (this.wrong.length > 0) {
      if (this.wrong[this.wrong.length - 1] === inverseMove(rawMove)) this.wrong.pop();
      else this.wrong.push(rawMove);
      return;
    }
    const group = this.groups[this.gi];
    if (!group || !group.target.has(face)) {
      this.wrong.push(rawMove);
      return;
    }
    this.acc.set(face, mod4((this.acc.get(face) ?? 0) + dir));
    this.skipEmptyGroups();
  }

  get done(): boolean {
    return this.gi >= this.groups.length && this.wrong.length === 0;
  }

  /** Number of stray quarter turns waiting to be undone. */
  get mistakes(): number {
    return this.wrong.length;
  }

  get hasMistake(): boolean {
    return this.wrong.length > 0;
  }

  /** A turn of the current step has been started but not finished (half of an R2, one move of "R L"). */
  get partial(): boolean {
    return [...this.acc.values()].some((v) => v !== 0);
  }

  /** Number of steps fully completed. */
  get progress(): number {
    return this.steps.filter((_, i) => this.status(i) === "done").length;
  }

  status(stepIndex: number): StepStatus {
    const step = this.steps[stepIndex];
    if (step.group < this.gi) return "done";
    if (step.group > this.gi) return "pending";
    if (step.turns.length === 0) return "done";
    const satisfied = step.turns.every((t) => mod4(this.acc.get(t.face) ?? 0) === mod4(t.amount));
    return satisfied ? "done" : "current";
  }

  /** How the cube is held right now. */
  get frame(): Frame {
    return this.groups[this.gi]?.frame ?? this.finalFrame;
  }

  /** Moves that undo the mistakes, named the way the solver currently holds the cube. */
  fixMoves(): string[] {
    const undo = this.wrong.slice().reverse().map(inverseMove);
    return simplifyMoves(undo).map((m) => this.frame.heldMove(m));
  }

  /** The single turn to make next, named the way the cube is currently held. Null when finished. */
  nextMove(): string | null {
    if (this.wrong.length > 0) return this.fixMoves()[0] ?? null;
    if (this.gi >= this.groups.length) return null;
    if (!this.partial) {
      const i = this.steps.findIndex((_, k) => this.status(k) === "current");
      if (i >= 0) return this.steps[i].text;
    }
    return this.remainingInGroup()[0] ?? null;
  }

  /** What is still left of the turn(s) in progress, e.g. ["R'"] after one R of an R2. */
  remainingInGroup(): string[] {
    const g = this.groups[this.gi];
    if (!g) return [];
    const out: string[] = [];
    for (const [face, amount] of g.target) {
      const left = mod4(amount - (this.acc.get(face) ?? 0));
      if (left) out.push(this.frame.heldMove(formatTurn(face, left === 3 ? -1 : left)));
    }
    return out;
  }
}
