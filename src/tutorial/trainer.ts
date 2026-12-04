// Drill for one tutorial case: get the cube into the case, then solve it with the alg.

import { countTurns, fitTimes } from "../analysis/stats";
import { Frame, invertAlg, stateOfAlg, toRawMoves } from "../cube/alg";
import { SOLVED } from "../cube/model";
import type { CubeMove } from "../cube/source";
import { AlgFollower } from "../session/follow";
import type { TutorialCase } from "./cases";

export type TrainerPhase = "loading" | "setup" | "ready" | "solving" | "done" | "error";

export interface TrainerDeps {
  getState(): string;
  pathBetween(from: string, to: string): Promise<string[]>;
  onChange(): void;
}

export interface DrillResult {
  timeMs: number;
  turns: number;
  tps: number;
  /** The solver finished the case with different turns than the alg shown. */
  ownSolution: boolean;
}

const WHITE_DOWN = Frame.whiteDown();

/** The raw state of a case: the one from which its alg, done white-down, solves the cube. */
export function caseState(c: TutorialCase): string {
  return stateOfAlg(toRawMoves(invertAlg(c.alg), WHITE_DOWN).join(" "));
}

export class CaseTrainer {
  phase: TrainerPhase = "loading";
  /** Turns that bring the cube into the case. */
  setup: AlgFollower | null = null;
  /** The solution being followed. */
  solution: AlgFollower;
  result: DrillResult | null = null;
  attempts = 0;

  /** The case is being solved where it came up on the cube, rather than set up as a drill. */
  live = false;

  private target: string;
  private moves: CubeMove[] = [];
  private token = 0;

  /**
   * @param livePrefix when the cube is already in this case: the turns that bring it to the angle the alg
   *   is written for. The first start() then skips the setup and follows prefix + alg.
   */
  constructor(
    readonly tcase: TutorialCase,
    private deps: TrainerDeps,
    private livePrefix: string | null = null,
  ) {
    this.target = caseState(tcase);
    this.solution = new AlgFollower(tcase.alg, WHITE_DOWN);
  }

  /** (Re)start: work out how to get from the cube's current state to the case. */
  async start() {
    const token = ++this.token;
    this.phase = "loading";
    this.result = null;
    this.moves = [];
    this.solution = new AlgFollower(this.tcase.alg, WHITE_DOWN);
    this.live = this.livePrefix !== null;
    if (this.livePrefix !== null) {
      this.solution = new AlgFollower(`${this.livePrefix} ${this.tcase.alg}`, WHITE_DOWN);
      this.livePrefix = null;
      this.setup = null;
      this.phase = "ready";
      this.deps.onChange();
      return;
    }
    this.deps.onChange();
    try {
      for (;;) {
        const from = this.deps.getState();
        let setup: AlgFollower;
        if (from === SOLVED) setup = new AlgFollower(invertAlg(this.tcase.alg), WHITE_DOWN);
        else {
          const raw = await this.deps.pathBetween(from, this.target);
          // Show the turns the way the cube is held while solving.
          setup = new AlgFollower(raw.map((m) => WHITE_DOWN.heldMove(m)).join(" "), WHITE_DOWN);
        }
        if (token !== this.token) return;
        if (this.deps.getState() !== from) continue;
        this.setup = setup;
        break;
      }
      this.phase = this.deps.getState() === this.target ? "ready" : "setup";
    } catch (e) {
      if (token !== this.token) return;
      console.warn("could not work out the setup turns", e);
      this.phase = "error";
    }
    this.deps.onChange();
  }

  stop() {
    this.token++;
  }

  handleMove(move: CubeMove, stateAfter: string) {
    switch (this.phase) {
      case "setup":
        this.setup!.onMove(move.move);
        if (stateAfter === this.target) this.phase = "ready";
        break;
      case "ready":
        this.moves = [];
        this.phase = "solving";
      // falls through: the first turn is part of the solution
      case "solving":
        this.moves.push(move);
        this.solution.onMove(move.move);
        if (this.solution.done || stateAfter === SOLVED) this.finish();
        break;
      default:
        return;
    }
    this.deps.onChange();
  }

  private finish() {
    const times = fitTimes(this.moves);
    const timeMs = times[times.length - 1];
    const turns = countTurns(this.moves.map((m) => m.move));
    this.result = {
      timeMs,
      turns,
      tps: timeMs > 0 ? turns / (timeMs / 1000) : 0,
      ownSolution: !this.solution.done,
    };
    this.attempts++;
    this.phase = "done";
  }
}
