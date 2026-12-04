import { describe, expect, it } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import { applyAlg, Frame, invertAlg, parseAlg, simplifyMoves, stateOfAlg, toQuarterTurns, toRawMoves, viewedState } from "../src/cube/alg";
import { applyPerm, applyTurn, FACES, isValidFacelets, relativeState, SOLVED, stateToPerm } from "../src/cube/model";
import { faceletsToPattern } from "../src/cube/kpattern";
import { AlgFollower } from "../src/session/follow";
import { analyzeSolve, cfopProgress, crossSolved, solvedPairs } from "../src/analysis/cfop";
import { averageOf, countTurns, fitTimes, formatTime } from "../src/analysis/stats";
import { CASES } from "../src/tutorial/cases";

const SCRAMBLE = "D2 F2 U' B2 R2 U' L2 U2 F2 R2 F' L' D' B' U L2 B' L D2 R'";

function randomAlg(n: number, seed: number): string {
  const out: string[] = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    out.push(FACES[s % 6] + ["", "'", "2"][(s >> 8) % 3]);
  }
  return out.join(" ");
}

/** Rotate a state until the centers are back home, so states can be compared regardless of orientation. */
function normalize(state: string): string {
  const spins = ["", "y", "y2", "y'"];
  const tilts = ["", "x", "x2", "x'", "z", "z'"];
  for (const tilt of tilts)
    for (const spin of spins) {
      const s = applyAlg(state, `${tilt} ${spin}`);
      if (FACES.every((f, i) => s[i * 9 + 4] === f)) return s;
    }
  throw new Error("cannot normalize");
}

describe("cube model", () => {
  it("matches cubing.js for face turns", async () => {
    const kpuzzle = await cube3x3x3.kpuzzle();
    for (let seed = 1; seed <= 20; seed++) {
      const alg = randomAlg(25, seed);
      const mine = faceletsToPattern(kpuzzle, stateOfAlg(alg));
      const theirs = kpuzzle.defaultPattern().applyAlg(alg);
      expect(mine.isIdentical(theirs), alg).toBe(true);
    }
  });

  it("known sequences have the right order", () => {
    let s = SOLVED;
    for (let i = 0; i < 6; i++) s = applyAlg(s, "R U R' U'");
    expect(s).toBe(SOLVED);
    expect(applyAlg(SOLVED, "R U R' U'")).not.toBe(SOLVED);
    expect(applyAlg(stateOfAlg(SCRAMBLE), invertAlg(SCRAMBLE))).toBe(SOLVED);
  });

  it("composes states as permutations", () => {
    const a = randomAlg(20, 7);
    const b = randomAlg(20, 9);
    expect(applyPerm(stateOfAlg(a), stateToPerm(stateOfAlg(b)))).toBe(stateOfAlg(`${a} ${b}`));
    expect(isValidFacelets(stateOfAlg(a))).toBe(true);
    expect(isValidFacelets("U".repeat(54))).toBe(false);
  });
});

describe("notation", () => {
  it("parses and inverts", () => {
    expect(parseAlg("R U2 F' Rw M2'").map((t) => t.text)).toEqual(["R", "U2", "F'", "r", "M2'"]);
    expect(invertAlg("R U2 F'")).toBe("F U2 R'");
  });

  it("translates wide moves, slices and rotations into reported face turns", () => {
    const algs = [
      "r U R' U' r' F R F'",
      "f R U R' U' f'",
      "M2 U M2 U2 M2 U M2",
      "M' U M2 U M2 U M' U2 M2",
      "x R U y L' E S2 z' d b2 l u' M",
      "y' R U x' F D z2 L",
    ];
    for (const alg of algs) {
      const geometric = normalize(stateOfAlg(alg));
      const reported = stateOfAlg(toRawMoves(alg).join(" "));
      expect(reported, alg).toBe(geometric);
    }
  });

  it("maps the white-down frame", () => {
    expect(toRawMoves("R U F' D2", Frame.whiteDown())).toEqual(["L", "D", "F'", "U2"]);
    expect(Frame.whiteDown().heldMove("U'")).toBe("D'");
    // doing an alg white-down is the same as doing it on a cube that was rotated by z2
    const alg = "R U R' U R U2 R'";
    expect(stateOfAlg(toRawMoves(alg, Frame.whiteDown()).join(" "))).toBe(normalize(stateOfAlg(`z2 ${alg}`)));
  });

  it("simplifies move lists", () => {
    expect(simplifyMoves(["R", "R", "U", "U'", "F'", "F'", "F'"])).toEqual(["R2", "F"]);
    expect(toQuarterTurns(["R2", "U'"])).toEqual(["R", "R", "U'"]);
  });
});

describe("following a sequence", () => {
  const feed = (f: AlgFollower, moves: string) => moves.split(" ").forEach((m) => f.onMove(m));

  it("accepts double turns in either direction", () => {
    const f = new AlgFollower("R2 U F2");
    feed(f, "R'");
    expect(f.status(0)).toBe("current");
    expect(f.remainingInGroup()).toEqual(["R'"]);
    feed(f, "R' U F F");
    expect(f.done).toBe(true);
  });

  it("asks to undo wrong turns", () => {
    const f = new AlgFollower("R U F");
    feed(f, "R L L");
    expect(f.hasMistake).toBe(true);
    expect(f.fixMoves()).toEqual(["L2"]);
    feed(f, "L' L' U F");
    expect(f.done).toBe(true);
  });

  it("lets opposite faces be turned in either order", () => {
    const f = new AlgFollower("R L' U");
    feed(f, "L' R U");
    expect(f.done).toBe(true);
  });

  it("names the next turn", () => {
    const f = new AlgFollower("R2 U");
    expect(f.nextMove()).toBe("R2");
    f.onMove("R");
    expect(f.nextMove()).toBe("R");
    f.onMove("F");
    expect(f.nextMove()).toBe("F'");
    feed(f, "F' R U");
    expect(f.nextMove()).toBeNull();
    // after a wide turn the cube is held differently: the view follows
    const g = new AlgFollower("r U", Frame.whiteDown());
    expect(g.nextMove()).toBe("r");
    g.onMove("R"); // r white-down = the raw R face (held L) plus a re-grip
    expect(g.nextMove()).toBe("U");
    const seen = viewedState(SOLVED, g.frame);
    expect(seen[4]).toBe(g.frame.toRaw("U"));
    expect(seen[22]).toBe(g.frame.toRaw("F"));
    expect(seen[13]).toBe(g.frame.toRaw("R"));
    expect(viewedState(SOLVED, Frame.raw())).toBe(SOLVED);
  });

  it("follows a full scramble as quarter turns", () => {
    const f = new AlgFollower(SCRAMBLE);
    toQuarterTurns(SCRAMBLE.split(" ")).forEach((m) => f.onMove(m));
    expect(f.done).toBe(true);
    expect(f.progress).toBe(SCRAMBLE.split(" ").length);
  });

  it("follows wide moves and slices held white-down", () => {
    for (const alg of ["r U R' U' r' F R F'", "M2 U M2 U2 M2 U M2", "f R U R' U' f'"]) {
      const f = new AlgFollower(alg, Frame.whiteDown());
      toQuarterTurns(toRawMoves(alg, Frame.whiteDown())).forEach((m) => f.onMove(m));
      expect(f.done, alg).toBe(true);
    }
    const f = new AlgFollower("r U", Frame.whiteDown());
    f.onMove("U"); // raw U is the white face = D for the solver: wrong
    expect(f.fixMoves()).toEqual(["D'"]);
  });
});

// A full CFOP solve of SCRAMBLE, written white-down, found by hand with the cases in this app.
describe("CFOP analysis", () => {
  it("detects progress levels", () => {
    expect(cfopProgress(SOLVED)).toBe(7);
    expect(cfopProgress(stateOfAlg(SCRAMBLE))).toBe(0);
    const wd = (alg: string) => stateOfAlg(toRawMoves(alg, Frame.whiteDown()).join(" "));
    expect(cfopProgress(wd("R U R' U'"))).toBe(4); // one pair out
    expect(cfopProgress(wd("R U R' U R U2 R'"))).toBe(5); // F2L done, OLL not
    expect(cfopProgress(wd("R U R' U' R' F R2 U' R' U' R U R' F'"))).toBe(6); // PLL left
    expect(cfopProgress(wd("U"))).toBe(6);
    expect(crossSolved(wd("F"))).toBe(false);
    expect(solvedPairs(wd("F"))).toBe(2);
  });

  it("cuts a solve into steps with times and turn counts", () => {
    // Build a solve backwards so every boundary is known: PLL, OLL, then four pairs, then cross.
    const wd = (alg: string) => toQuarterTurns(toRawMoves(alg, Frame.whiteDown()));
    const parts = [
      wd("F R D' L"), // cross
      wd("R U' R'"), // pair 1 (inverse of the setup below)
      wd("U L' U' L"),
      wd("U2 R' U R"), // back-right slot
      wd("U' L U' L'"), // back-left slot
      wd("R U R' U R U2 R'"), // OLL
      wd("R U' R U R U R U' R' U' R2 U"), // PLL + AUF
    ];
    const all = parts.flat();
    let start = SOLVED;
    for (const m of all.slice().reverse()) start = applyTurn(start, m[0], m.endsWith("'") ? 1 : -1);
    const moves = all.map((move, i) => ({ move, t: i * 100 }));
    const segments = analyzeSolve(start, moves);
    expect(segments.map((s) => s.step)).toEqual(["cross", "f2l1", "f2l2", "f2l3", "f2l4", "oll", "pll"]);
    expect(segments.map((s) => s.moves.length)).toEqual(parts.map((p) => p.length));
    expect(segments[0].startT).toBe(0);
    expect(segments[6].endT).toBe((all.length - 1) * 100);
    // cross: 4 turns over 300 ms
    expect(segments[0].turns).toBe(4);
    expect(segments[0].tps).toBeCloseTo(4 / 0.3);
    // every later step starts when the previous one ended and waits 100 ms for its first turn
    expect(segments[1].recognition).toBe(100);
    expect(segments[5].turns).toBe(7); // U2 counts once
  });

  it("marks skipped steps", () => {
    const moves = toQuarterTurns(toRawMoves("R U R' U'", Frame.whiteDown())).map((move, i) => ({ move, t: i * 100 }));
    const start = stateOfAlg(toRawMoves("U R U' R'", Frame.whiteDown()).join(" "));
    const segments = analyzeSolve(start, moves);
    expect(segments.map((s) => s.step)).toEqual(["cross", "f2l1", "f2l2", "f2l3", "f2l4", "oll", "pll"]);
    // three pairs were already in; the last turn of the insert also finishes OLL, then one AUF remains
    expect(segments.map((s) => s.skipped)).toEqual([true, true, true, true, false, true, false]);
  });
});

describe("stats", () => {
  it("counts double turns once", () => {
    expect(countTurns(["R", "R", "U", "U'", "F", "F", "F"])).toBe(5);
  });

  it("fits cube timestamps and fills recovered moves", () => {
    const t = fitTimes([
      { cubeTs: 1000, localTs: 5000 },
      { cubeTs: null, localTs: null },
      { cubeTs: 1500, localTs: 5500 },
      { cubeTs: 2000, localTs: 6010 },
    ]);
    expect(t[0]).toBe(0);
    expect(t[1]).toBe(Math.round(450 * (t[3] / 1000)));
    expect(t[3]).toBeGreaterThan(990);
    expect(t[3]).toBeLessThan(1020);
    expect(fitTimes([{ cubeTs: null, localTs: 10 }, { cubeTs: null, localTs: 250 }])).toEqual([0, 240]);
  });

  it("averages and formats", () => {
    expect(averageOf([10, 20, 30, 40, 50], 5)).toBe(30);
    expect(averageOf([10, 20, 30, 40, Infinity], 5)).toBe(30);
    expect(averageOf([10, 20, 30, Infinity, Infinity], 5)).toBe(Infinity);
    expect(averageOf([1, 2], 5)).toBeNull();
    expect(formatTime(12345)).toBe("12.35");
    expect(formatTime(75020)).toBe("1:15.02");
    expect(formatTime(Infinity)).toBe("DNF");
  });
});

describe("path between states", () => {
  it("builds the state whose solution leads from one state to another", () => {
    const c = randomAlg(18, 3);
    const t = randomAlg(18, 5);
    // X = C' T takes C to T, so the state to hand to a solver is the one made by X' = T' C
    expect(relativeState(stateOfAlg(c), stateOfAlg(t))).toBe(stateOfAlg(`${invertAlg(t)} ${c}`));
  });
});

describe("tutorial cases", () => {
  const wd = (alg: string) => stateOfAlg(toRawMoves(alg, Frame.whiteDown()).join(" "));
  const D = 27;
  const yellowUp = (s: string, i: number) => s[D + i] === "D";

  for (const c of CASES) {
    it(`${c.id} is the case it claims to be`, () => {
      const before = wd(invertAlg(c.alg));
      expect(before).not.toBe(SOLVED);
      const p = cfopProgress(before);
      // In raw facelets the yellow face is D; its edges sit at 1,3,5,7 and corners at 0,2,6,8.
      const edgesUp = [1, 3, 5, 7].filter((i) => yellowUp(before, i)).length;
      const cornersUp = [0, 2, 6, 8].filter((i) => yellowUp(before, i)).length;
      switch (c.group) {
        case "cross":
          expect(p).toBe(0);
          break;
        case "f2l":
        case "f2lSide":
        case "f2lUp":
        case "f2lEdgeIn":
        case "f2lCornerIn":
        case "f2lBothIn":
          expect(p).toBe(4);
          break;
        case "eoll":
          expect(p).toBe(5);
          expect(edgesUp).toBe(c.id === "eoll-dot" ? 0 : 2);
          break;
        case "ocll":
          expect(p).toBe(5);
          expect(edgesUp).toBe(4);
          expect(cornersUp).toBe({ "ocll-sune": 1, "ocll-antisune": 1, "ocll-h": 0, "ocll-pi": 0 }[c.id] ?? 2);
          break;
        case "cpll":
        case "epll":
        case "pll":
          expect(p).toBe(6);
          break;
      }
    });
  }
});
