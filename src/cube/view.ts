// The 3D cube, drawn with cubing.js TwistyPlayer.

import { TwistyPlayer } from "cubing/twisty";
import { Frame, invertAlg, parseAlg } from "./alg";
import type { Highlight } from "../tutorial/cases";

// Sticker masks in cubing.js piece order (white = U). With a white cross the last layer is the D layer:
// edges DF DR DB DL (4-7) and corners 4-7 (centers are ordered U L F R B D); the cross is edges 0-3; F2L adds corners 0-3 and edges 8-11.
// "-" normal, "D" dimmed, "I" greyed out, "O" only the top (yellow) sticker shown.
const MASKS: Record<Highlight, string> = {
  full: "EDGES:------------,CORNERS:--------,CENTERS:------",
  cross: "EDGES:----IIIIIIII,CORNERS:IIIIIIII,CENTERS:------",
  f2l: "EDGES:----IIII----,CORNERS:----IIII,CENTERS:------",
  eoll: "EDGES:DDDDOOOODDDD,CORNERS:DDDDIIII,CENTERS:DDDDD-",
  oll: "EDGES:DDDDOOOODDDD,CORNERS:DDDDOOOO,CENTERS:DDDDD-",
  pll: "EDGES:DDDD----DDDD,CORNERS:DDDD----,CENTERS:------",
};

const WHITE_DOWN = Frame.whiteDown();

/** Rewrite raw face turns for a cube that is drawn after a z2 rotation. */
const flipMoves = (moves: string[]) => moves.map((m) => WHITE_DOWN.heldMove(m));

export class CubeView {
  readonly player: TwistyPlayer;
  private flipped = false;

  constructor(container: HTMLElement) {
    this.player = new TwistyPlayer({
      puzzle: "3x3x3",
      alg: "",
      experimentalSetupAnchor: "start",
      background: "none",
      controlPanel: "none",
      tempoScale: 5,
    });
    container.appendChild(this.player);
  }

  /**
   * Draw a state. `baseline` and `history` are raw face turns that produce it from solved.
   * `whiteDown` draws the cube the way it is held while solving.
   */
  show(baseline: string, history: string[], whiteDown: boolean, highlight: Highlight = "full") {
    this.flipped = whiteDown;
    const moves = [...parseAlg(baseline).map((t) => t.text), ...history];
    this.player.experimentalSetupAlg = whiteDown ? ["z2", ...flipMoves(moves)].join(" ") : moves.join(" ");
    this.player.alg = "";
    this.player.experimentalStickeringMaskOrbits = MASKS[highlight];
  }

  /** Animate one raw quarter turn reported by the cube. */
  addMove(rawMove: string) {
    this.player.experimentalAddMove(this.flipped ? WHITE_DOWN.heldMove(rawMove) : rawMove, { cancel: false });
  }
}

/** A self-contained player that demonstrates a tutorial alg, held white-down, with playback controls. */
export function createDemoPlayer(alg: string, highlight: Highlight): TwistyPlayer {
  const player = new TwistyPlayer({
    puzzle: "3x3x3",
    alg,
    experimentalSetupAlg: `z2 ${invertAlg(alg)}`,
    experimentalSetupAnchor: "start",
    background: "none",
    controlPanel: "bottom-row",
    tempoScale: 1.5,
  });
  player.experimentalStickeringMaskOrbits = MASKS[highlight];
  return player;
}
