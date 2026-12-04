// A timed solve: scramble -> 15 s inspection -> solve -> result.

import { analyzeSolve, type TimedMove } from "../analysis/cfop";
import { countTurns, fitTimes } from "../analysis/stats";
import { stateOfAlg } from "../cube/alg";
import { SOLVED } from "../cube/model";
import type { CubeMove } from "../cube/source";
import type { Penalty, SolveRecord } from "../storage/history";
import { AlgFollower } from "./follow";

export type Phase = "idle" | "preparing" | "scrambling" | "inspecting" | "solving" | "done";

export const INSPECTION_MS = 15000;
export const INSPECTION_DNF_MS = 17000;

export interface SessionDeps {
  now(): number;
  getState(): string;
  makeScramble(): Promise<string>;
  /** Raw face turns leading from one state to another. */
  pathBetween(from: string, to: string): Promise<string[]>;
  onChange(): void;
  onFinished(record: SolveRecord): void;
}

export function inspectionPenalty(elapsedMs: number): Penalty {
  if (elapsedMs > INSPECTION_DNF_MS) return "DNF";
  if (elapsedMs > INSPECTION_MS) return "+2";
  return "";
}

export class SolveSession {
  phase: Phase = "idle";
  /** The official scramble (white on top, green in front). */
  scramble = "";
  /** What the solver has to turn; differs from `scramble` when the cube did not start solved. */
  follower: AlgFollower | null = null;
  /** True when the cube was not solved, so equivalent turns are shown instead of the scramble itself. */
  adjusted = false;
  error = false;
  result: SolveRecord | null = null;

  private target = "";
  private inspectionStart = 0;
  private solveStart = 0;
  private inspectionMs = 0;
  private moves: CubeMove[] = [];
  private token = 0;

  constructor(private deps: SessionDeps) {}

  /** Start a new attempt with a fresh scramble. */
  async next() {
    const token = ++this.token;
    this.phase = "preparing";
    this.result = null;
    this.follower = null;
    this.error = false;
    this.deps.onChange();
    try {
      const scramble = await this.deps.makeScramble();
      if (token !== this.token) return;
      const target = stateOfAlg(scramble);
      // The cube may be turned while the path is being computed: retry until it holds still.
      for (;;) {
        const from = this.deps.getState();
        let follower: AlgFollower;
        if (from === SOLVED) follower = new AlgFollower(scramble);
        else follower = new AlgFollower((await this.deps.pathBetween(from, target)).join(" "));
        if (token !== this.token) return;
        if (this.deps.getState() !== from) continue;
        this.scramble = scramble;
        this.target = target;
        this.adjusted = from !== SOLVED;
        this.follower = follower;
        break;
      }
      if (this.deps.getState() === this.target) this.startInspection();
      else this.phase = "scrambling";
    } catch (e) {
      if (token !== this.token) return;
      console.warn("could not prepare a scramble", e);
      this.error = true;
      this.phase = "idle";
    }
    this.deps.onChange();
  }

  cancel() {
    this.token++;
    this.phase = "idle";
    this.follower = null;
    this.deps.onChange();
  }

  private startInspection() {
    this.phase = "inspecting";
    this.inspectionStart = this.deps.now();
  }

  /** Milliseconds of inspection used so far (frozen once the solve starts). */
  inspectionElapsed(): number {
    return this.phase === "inspecting" ? this.deps.now() - this.inspectionStart : this.inspectionMs;
  }

  /** Milliseconds on the solve clock while solving. */
  solveElapsed(): number {
    return this.phase === "solving" ? this.deps.now() - this.solveStart : 0;
  }

  handleMove(move: CubeMove, stateAfter: string) {
    switch (this.phase) {
      case "scrambling":
        this.follower!.onMove(move.move);
        if (stateAfter === this.target) this.startInspection();
        this.deps.onChange();
        break;
      case "inspecting":
        // The first turn starts the clock.
        this.inspectionMs = this.deps.now() - this.inspectionStart;
        this.solveStart = this.deps.now();
        this.moves = [move];
        this.phase = "solving";
        if (stateAfter === SOLVED) this.finish();
        this.deps.onChange();
        break;
      case "solving":
        this.moves.push(move);
        if (stateAfter === SOLVED) {
          this.finish();
          this.deps.onChange();
        }
        break;
    }
  }

  private finish() {
    const times = fitTimes(this.moves);
    const moves: TimedMove[] = this.moves.map((m, i) => ({ move: m.move, t: times[i] }));
    const timeMs = times[times.length - 1];
    const turns = countTurns(moves.map((m) => m.move));
    this.result = {
      id: `${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      date: new Date().toISOString(),
      scramble: this.scramble,
      timeMs,
      penalty: inspectionPenalty(this.inspectionMs),
      inspectionMs: Math.round(this.inspectionMs),
      turns,
      tps: timeMs > 0 ? turns / (timeMs / 1000) : 0,
      moves,
      segments: analyzeSolve(this.target, moves),
    };
    this.phase = "done";
    this.deps.onFinished(this.result);
  }
}
