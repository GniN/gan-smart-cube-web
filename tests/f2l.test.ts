import { describe, expect, it } from "vitest";
import { Frame, invertAlg, stateOfAlg, toRawMoves } from "../src/cube/alg";
import { SOLVED } from "../src/cube/model";
import { cfopProgress } from "../src/analysis/cfop";
import { applyHeld, LL_CASES, algFor } from "../src/tutorial/algs";
import { CASES } from "../src/tutorial/cases";
import { F2L_SET, f2lKey, heldCaseState, SOLVED_KEY } from "../src/tutorial/f2l";
import { usableCases } from "../src/tutorial/match";
import { caseState } from "../src/tutorial/trainer";

const WD = Frame.whiteDown();
const wd = (alg: string) => stateOfAlg(toRawMoves(alg, WD).join(" "));

describe("the F2L set", () => {
  it("has all 41 cases, each once", () => {
    const keys = F2L_SET.map((c) => f2lKey(heldCaseState(c.alg), 1));
    expect(keys).not.toContain(SOLVED_KEY);
    expect(new Set(keys).size).toBe(41);
    expect(F2L_SET.length).toBe(41);
    expect(new Set(F2L_SET.map((c) => c.id)).size).toBe(41);
    // 16 + 8 + 6 + 6 + 5
    const count = (g: string) => F2L_SET.filter((c) => c.group === g).length;
    expect(["f2lSide", "f2lUp", "f2lEdgeIn", "f2lCornerIn", "f2lBothIn"].map(count)).toEqual([16, 8, 6, 6, 5]);
  });

  it("describes each case differently", () => {
    expect(new Set(F2L_SET.map((c) => c.name.zh)).size).toBe(41);
    expect(new Set(F2L_SET.map((c) => c.name.en)).size).toBe(41);
  });
});

describe("cases that fit the cube", () => {
  it("finds nothing on a solved or crossless cube", () => {
    expect(usableCases(SOLVED)).toEqual([]);
    expect(usableCases(wd("F"))).toEqual([]);
  });

  it("finds every F2L case from any slot and any turn of the top layer", () => {
    for (const c of CASES.filter((k) => k.highlight === "f2l"))
      for (const spin of ["", "y", "y2", "y'"])
        for (const auf of ["", "U", "U2", "U'"]) {
          // the case set up in another slot, then the top layer turned
          const state = applyHeld(SOLVED, `${spin} ${invertAlg(c.alg)} ${auf}`);
          expect(cfopProgress(state)).toBe(4);
          const found = usableCases(state).find((u) => u.caseId === c.id);
          expect(found, `${c.id} after ${spin} / ${auf}`).toBeDefined();
          expect(cfopProgress(applyHeld(state, `${found!.prefix} ${c.alg}`)), `${c.id}: ${found!.prefix}`).toBeGreaterThanOrEqual(5);
        }
  });

  it("finds two cases when two slots are open", () => {
    // right-hand pair out of the front-right slot, another out of the back-left slot
    const state = wd("R U R' y2 R U' R' U2");
    const found = usableCases(state);
    expect(found.length).toBeGreaterThanOrEqual(2);
    for (const u of found) {
      const c = CASES.find((k) => k.id === u.caseId)!;
      expect(cfopProgress(applyHeld(state, `${u.prefix} ${c.alg}`))).toBe(4);
    }
  });

  it("does not offer a case while a piece sits in another slot", () => {
    // the front-right edge is in the back-right slot
    const state = wd("R U R' U' R' U' R U");
    for (const u of usableCases(state)) {
      const c = CASES.find((k) => k.id === u.caseId)!;
      expect(cfopProgress(applyHeld(state, `${u.prefix} ${c.alg}`))).toBeGreaterThan(cfopProgress(state));
    }
  });

  it("finds the last-layer case with its angle", () => {
    for (const c of LL_CASES) {
      const state = applyHeld(caseState(CASES.find((k) => k.id === c.id)!), "U");
      const found = usableCases(state).find((u) => u.caseId === c.id);
      expect(found, c.id).toBeDefined();
      const after = applyHeld(state, `${found!.prefix} ${algFor(c.id)}`);
      expect(cfopProgress(after), c.id).toBeGreaterThanOrEqual(5);
    }
  });
});
