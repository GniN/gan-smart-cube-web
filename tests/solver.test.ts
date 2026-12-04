import { describe, expect, it } from "vitest";
import { Frame, stateOfAlg, toRawMoves } from "../src/cube/alg";
import { FACES, SOLVED } from "../src/cube/model";
import { crossSolved } from "../src/analysis/cfop";
import { planCfop, solveCross, solveNextPair } from "../src/analysis/cfopSolver";
import { algFor, applyHeld, defaultPrefs, LL_CASES, llCase, llCasesOf, solvesCase } from "../src/tutorial/algs";
import { parseAlg } from "../src/cube/alg";
const flatAlg = (alg: string) => parseAlg(alg).map((t) => t.text).join(" ");

function randomAlg(n: number, seed: number): string {
  const out: string[] = [];
  let s = seed;
  let last = -1;
  while (out.length < n) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const f = (s >> 4) % 6;
    if (f === last) continue;
    last = f;
    out.push(FACES[f] + ["", "'", "2"][(s >> 12) % 3]);
  }
  return out.join(" ");
}

const WD = Frame.whiteDown();
const doHeld = (state: string, alg: string) => {
  let s = state;
  for (const m of toRawMoves(alg, WD)) s = stateOfAlgFrom(s, m);
  return s;
};
import { applyAlg } from "../src/cube/alg";
const stateOfAlgFrom = (state: string, alg: string) => applyAlg(state, alg);

describe("CFOP solver", () => {
  it("finds an optimal cross", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = stateOfAlg(randomAlg(25, seed));
      const moves = solveCross(state);
      expect(moves.length).toBeLessThanOrEqual(8);
      expect(crossSolved(applyAlg(state, moves.join(" ")))).toBe(true);
    }
    expect(solveCross(SOLVED)).toEqual([]);
    expect(solveCross(stateOfAlg("F"))).toEqual(["F'"]);
  });

  it("solves a known pair with the textbook insert", () => {
    const state = doHeld(SOLVED, "R U R'"); // undo with R U' R'
    const moves = solveNextPair(state)!;
    expect(moves.map((m) => WD.heldMove(m)).join(" ")).toBe("R U' R'");
  });

  it("every listed alg solves its case, and the 21 PLLs are all different", () => {
    for (const c of LL_CASES) for (const o of c.options) expect(solvesCase(c, o.alg), `${c.id}: ${o.alg}`).toBe(true);
    const seen = new Set<string>();
    for (const c of llCasesOf("cpll", "epll", "pll")) {
      const forms: string[] = [];
      for (const a of ["", "U", "U2", "U'"])
        for (const b of ["", "U", "U2", "U'"]) forms.push(applyHeld(SOLVED, `${a} ${c.options[0].alg} ${b}`));
      seen.add(forms.sort()[0]);
    }
    expect(seen.size).toBe(21);
  });

  it("rejects algs that solve another case, and accepts a custom one for the right case", () => {
    const sune = llCase("ocll-sune")!;
    expect(solvesCase(sune, "R U2 R' U' R U' R'")).toBe(false); // anti-sune
    expect(solvesCase(sune, "R U R' U'")).toBe(false);
    expect(solvesCase(sune, "not an alg")).toBe(false);
    expect(solvesCase(sune, "y' R' U' R U' R' U2 R")).toBe(false); // the mirror is anti-sune
    expect(solvesCase(sune, "y R U R' U R U2 R'")).toBe(true);
    expect(solvesCase(llCase("epll-ub")!, "R2 U R U R' U' R' U' R' U R'")).toBe(true);
    expect(solvesCase(llCase("epll-ub")!, "R U' R U R U R U' R' U' R2")).toBe(false); // that is Ua
  });

  it("uses the chosen algs and the chosen PLL type", () => {
    const prefs = defaultPrefs();
    const tperm = flatAlg(algFor("cpll-t", prefs));
    // Jb needs two looks with 2-look PLL, one with full PLL
    const jb = applyHeld(SOLVED, "R U R' F' R U R' U' R' F R2 U' R'");
    const twoLook = planCfop(jb, prefs).filter((s) => s.stage === "pll");
    expect(twoLook.length).toBe(2);
    expect(twoLook[0].caseId).toBe("cpll-t");
    expect(twoLook[0].alg.endsWith(tperm)).toBe(true);
    const full = planCfop(jb, { ...prefs, pllMode: "full" }).filter((s) => s.stage === "pll");
    expect(full.map((s) => s.caseId)).toEqual(["pll-jb"]);
    // a different H alg shows up in the plan
    const h = applyHeld(SOLVED, "F R U R' U' R U R' U' R U R' U' F'");
    expect(planCfop(h, prefs).find((s) => s.stage === "oll")!.alg).toContain("F R U R' U' R U R' U' R U R' U' F'");
    const other = { ...prefs, chosen: { "ocll-h": "R U R' U R U' R' U R U2 R'" } };
    expect(planCfop(h, other).find((s) => s.stage === "oll")!.alg).toContain("R U R' U R U' R' U R U2 R'");
  });

  it("plans a full solve from random scrambles", () => {
    let worst = 0;
    let total = 0;
    const N = 25;
    for (let seed = 1; seed <= N; seed++) {
      const start = stateOfAlg(randomAlg(25, seed * 7919));
      const t0 = performance.now();
      const plan = planCfop(start, { ...defaultPrefs(), pllMode: seed % 2 ? "2look" : "full" });
      const ms = performance.now() - t0;
      worst = Math.max(worst, ms);
      total += ms;
      let state = start;
      for (const step of plan) state = doHeld(state, step.alg);
      expect(state, `seed ${seed}: ${plan.map((s) => `${s.stage}[${s.alg}]`).join(" ")}`).toBe(SOLVED);
      const stages = plan.map((s) => s.stage);
      expect(stages.filter((s) => s === "f2l").length).toBeLessThanOrEqual(4);
      expect(stages.filter((s) => s === "pll").length).toBeLessThanOrEqual(seed % 2 ? 2 : 1);
    }
    console.log(`plan time: mean ${(total / N).toFixed(0)} ms, worst ${worst.toFixed(0)} ms`);
  }, 120000);

  it("has nothing to do on a solved cube and only an AUF after one", () => {
    expect(planCfop(SOLVED)).toEqual([]);
    expect(planCfop(doHeld(SOLVED, "U"))).toEqual([{ stage: "auf", alg: "U'" }]);
  });
});
