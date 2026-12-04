// Keeps the app's idea of the cube state in sync with the cube.

import { invertAlg } from "./alg";
import { applyTurn, isValidFacelets, SOLVED } from "./model";
import type { CubeMove } from "./source";

export class CubeTracker {
  state = SOLVED;
  /** False until the cube has told us its state. */
  synced = false;
  /**
   * Face turns that produce the state we last synced to, starting from solved.
   * Null while the solver is still working it out (or if it failed).
   */
  baseline: string | null = "";
  /** Raw quarter turns made since the baseline. */
  history: string[] = [];
  private lastMoveAt = 0;
  private syncId = 0;

  onMove: (move: CubeMove, stateAfter: string) => void = () => {};
  /** The displayed cube must be rebuilt from baseline + history. */
  onResync: () => void = () => {};

  constructor(private solve: (state: string) => Promise<string>) {}

  handleMove(move: CubeMove) {
    this.state = applyTurn(this.state, move.move[0], move.move.endsWith("'") ? -1 : 1);
    this.history.push(move.move);
    this.lastMoveAt = performance.now();
    this.onMove(move, this.state);
  }

  /**
   * Whenever the cube is solved the bookkeeping can start over, which keeps the move list short.
   * Call this just before redrawing the cube, never in the middle of an animation.
   */
  compact() {
    if (this.state === SOLVED) {
      this.syncId++;
      this.baseline = "";
      this.history = [];
    }
  }

  handleFacelets(facelets: string) {
    if (!isValidFacelets(facelets)) return;
    if (this.synced) {
      if (facelets === this.state) return;
      // A state report can race with moves that are still in flight: only trust it once the cube is at rest.
      if (performance.now() - this.lastMoveAt < 1000) return;
    }
    this.synced = true;
    this.state = facelets;
    this.history = [];
    const id = ++this.syncId;
    if (facelets === SOLVED) {
      this.baseline = "";
      this.onResync();
      return;
    }
    this.baseline = null;
    this.onResync();
    this.solve(facelets)
      .then((solution) => {
        if (id !== this.syncId) return;
        this.baseline = invertAlg(solution);
        this.onResync();
      })
      .catch((e) => console.warn("could not work out how to display the cube state", e));
  }
}
