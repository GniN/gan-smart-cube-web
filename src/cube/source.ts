// What the app needs from a cube, whether it is a real GAN cube or the keyboard simulator.

export interface CubeMove {
  /** Raw quarter turn named by center color, e.g. "R'" */
  move: string;
  cubeTs: number | null;
  localTs: number | null;
}

export interface CubeHandlers {
  onMove(move: CubeMove): void;
  onFacelets(facelets: string): void;
  onBattery(level: number): void;
  onDisconnect(): void;
}

export interface CubeSource {
  readonly name: string;
  readonly kind: "gan" | "sim";
  requestFacelets(): Promise<void>;
  /** Tell the cube that its current physical state is the solved state. */
  resetToSolved(): Promise<void>;
  disconnect(): Promise<void>;
}
