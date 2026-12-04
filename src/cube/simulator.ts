// A keyboard-driven stand-in for the cube: lets the app be used and tested without hardware.

import { Frame, toQuarterTurns, toRawMoves } from "./alg";
import { applyTurn, SOLVED } from "./model";
import type { CubeHandlers, CubeSource } from "./source";

export class SimulatedCube implements CubeSource {
  readonly name = "Simulator";
  readonly kind = "sim" as const;
  private state = SOLVED;
  /** How key presses are interpreted: follows the way the 3D view is shown. */
  frame: Frame = Frame.raw();

  constructor(private handlers: CubeHandlers) {
    window.addEventListener("keydown", this.onKey);
    queueMicrotask(() => {
      handlers.onFacelets(this.state);
      handlers.onBattery(100);
    });
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const face = e.key.toUpperCase();
    if (!"URFDLB".includes(face) || face.length !== 1) return;
    e.preventDefault();
    this.doHeld(face + (e.shiftKey ? "'" : ""));
  };

  /** Perform an alg written for the current frame (wide moves and slices allowed). */
  doHeld(alg: string) {
    this.emit(toRawMoves(alg, this.frame));
  }

  /** Perform raw face turns (named by center color). */
  doRaw(alg: string) {
    this.emit(toRawMoves(alg));
  }

  private emit(moves: string[]) {
    for (const move of toQuarterTurns(moves)) {
      this.state = applyTurn(this.state, move[0], move.endsWith("'") ? -1 : 1);
      const now = performance.now();
      this.handlers.onMove({ move, cubeTs: null, localTs: now });
    }
  }

  async requestFacelets() {
    this.handlers.onFacelets(this.state);
  }

  async resetToSolved() {
    this.state = SOLVED;
    this.handlers.onFacelets(this.state);
  }

  async disconnect() {
    window.removeEventListener("keydown", this.onKey);
    this.handlers.onDisconnect();
  }
}
