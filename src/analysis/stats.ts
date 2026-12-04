// Turn counting, timestamp fitting and averages.

/**
 * Count turns the way solvers do: a smart cube reports R2 as two quarter turns,
 * so two consecutive same-direction turns of one face count as a single turn.
 */
export function countTurns(moves: string[]): number {
  let turns = 0;
  let pairOpen: string | null = null;
  for (const m of moves) {
    if (pairOpen === m) {
      pairOpen = null; // second half of a double turn
    } else {
      turns++;
      pairOpen = m;
    }
  }
  return turns;
}

export interface StampedMove {
  /** Cube hardware clock (ms). Null for moves recovered after a missed notification. */
  cubeTs: number | null;
  /** Host clock when the move arrived (ms). */
  localTs: number | null;
}

/**
 * Turn move timestamps into milliseconds since the first move.
 * The cube's own clock is used for spacing (Bluetooth delivery is jittery), scaled to the host clock.
 */
export function fitTimes(moves: StampedMove[]): number[] {
  if (moves.length === 0) return [];
  const cube = moves.map((m) => m.cubeTs);
  if (cube.every((c) => c == null)) {
    const local = moves.map((m) => m.localTs);
    for (let i = 1; i < local.length; i++) if (local[i] == null) local[i] = local[i - 1];
    for (let i = local.length - 2; i >= 0; i--) if (local[i] == null) local[i] = local[i + 1];
    const first = local[0] ?? 0;
    return local.map((l) => Math.max(0, Math.round((l ?? first) - first)));
  }
  // Recovered moves carry no timestamp: place them 50 ms from their neighbour.
  for (let i = cube.length - 1; i > 0; i--) if (cube[i] != null && cube[i - 1] == null) cube[i - 1] = cube[i]! - 50;
  for (let i = 0; i < cube.length - 1; i++) if (cube[i] != null && cube[i + 1] == null) cube[i + 1] = cube[i]! + 50;

  // Least-squares slope of host time against cube time, from moves that have both.
  const pairs = moves
    .map((m) => [m.cubeTs, m.localTs] as const)
    .filter((p): p is readonly [number, number] => p[0] != null && p[1] != null);
  let slope = 1;
  if (pairs.length >= 2) {
    const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
    const my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
    const sxx = pairs.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
    const sxy = pairs.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0);
    if (sxx > 0) slope = sxy / sxx;
    if (!(slope > 0.9 && slope < 1.1)) slope = 1; // too few points or a stalled connection
  }
  const first = cube[0]!;
  let last = 0;
  return cube.map((c) => {
    last = Math.max(last, Math.round((c! - first) * slope));
    return last;
  });
}

/** WCA-style trimmed average of the last `n` results (ms). `Infinity` marks a DNF. */
export function averageOf(times: number[], n: number): number | null {
  if (times.length < n) return null;
  const sorted = times.slice(-n).sort((a, b) => a - b);
  const kept = sorted.slice(1, -1);
  if (kept.some((t) => !isFinite(t))) return Infinity;
  return kept.reduce((s, t) => s + t, 0) / kept.length;
}

export function formatTime(ms: number | null | undefined): string {
  if (ms == null) return "-";
  if (!isFinite(ms)) return "DNF";
  const total = Math.round(ms / 10);
  const cs = total % 100;
  const s = Math.floor(total / 100) % 60;
  const min = Math.floor(total / 6000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return min > 0 ? `${min}:${pad(s)}.${pad(cs)}` : `${s}.${pad(cs)}`;
}
