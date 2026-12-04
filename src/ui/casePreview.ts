// Small pictures of tutorial cases, so that a case can be found by looking rather than reading.

import { FACES, faceletAt, NORMAL, stickerPosition, type Face, type Vec } from "../cube/model";
import type { TutorialCase } from "../tutorial/cases";
import { heldCaseState, sideOf, type Side } from "../tutorial/f2l";
import { COLORS } from "./turnArrow";

const SVG_NS = "http://www.w3.org/2000/svg";
const GREY = "#4a505a";
const STROKE = "#14161a";

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The colours of the cubie that facelet `index` belongs to. */
function cubieColours(held: string, index: number): string[] {
  const pos = stickerPosition(index);
  return FACES.filter((f) => dot(pos, NORMAL[f]) === 1).map((f) => held[faceletAt(pos, f)]);
}

/** Top, front and one side face, seen from above the front-right (side 1) or front-left (side -1) corner. */
function isoCube(held: string, side: Side, colourOf: (index: number) => string): SVGSVGElement {
  const S = 15;
  const project = ([x, y, z]: number[]): string =>
    side > 0
      ? `${((x - z) * 0.866 * S).toFixed(1)},${((-y + (x + z) * 0.5) * S).toFixed(1)}`
      : `${((x + z) * 0.866 * S).toFixed(1)},${((-y + (z - x) * 0.5) * S).toFixed(1)}`;
  const root = svg("svg", { viewBox: "-42 -47 84 94", class: "case-preview", "aria-hidden": "true" });
  const faces: Face[] = ["U", "F", side > 0 ? "R" : "L"];
  for (const face of faces) {
    const n = NORMAL[face];
    const axes = [0, 1, 2].filter((a) => n[a] === 0);
    for (let i = 0; i < 9; i++) {
      const index = FACES.indexOf(face) * 9 + i;
      const pos = stickerPosition(index);
      const centre = pos.map((p, a) => p + n[a] * 0.5);
      const corner = (da: number, db: number) => {
        const p = centre.slice();
        p[axes[0]] += da * 0.5;
        p[axes[1]] += db * 0.5;
        return project(p);
      };
      root.append(
        svg("polygon", {
          points: [corner(1, 1), corner(1, -1), corner(-1, -1), corner(-1, 1)].join(" "),
          fill: colourOf(index),
          stroke: STROKE,
          "stroke-width": 1.5,
          "stroke-linejoin": "round",
        }),
      );
    }
  }
  return root;
}

/** The top face from above, with the upper row of each side folded out around it. */
function topView(held: string, colourOf: (index: number) => string): SVGSVGElement {
  const C = 18;
  const T = 11;
  const root = svg("svg", { viewBox: `${-T - 2} ${-T - 2} ${3 * C + 2 * T + 4} ${3 * C + 2 * T + 4}`, class: "case-preview", "aria-hidden": "true" });
  const rect = (x: number, y: number, w: number, h: number, index: number) =>
    root.append(svg("rect", { x, y, width: w, height: h, rx: 2, fill: colourOf(index), stroke: STROKE, "stroke-width": 1.5 }));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) rect(c * C, r * C, C, C, r * 3 + c);
  for (let k = 0; k < 3; k++) {
    rect(k * C, 3 * C, C, T, 18 + k); // front
    rect(k * C, -T, C, T, 47 - k); // back
    rect(3 * C, k * C, T, C, 11 - k); // right
    rect(-T, k * C, T, C, 36 + k); // left
  }
  return root;
}

/** A picture of the case, or null for cases that have no telling look (the cross examples). */
export function casePreview(c: TutorialCase): SVGSVGElement | null {
  if (c.highlight === "cross" || c.highlight === "full") return null;
  const held = heldCaseState(c.alg);
  const yellow = held[4];
  const colour = (index: number) => COLORS[held[index]] ?? GREY;
  if (c.highlight === "f2l")
    return isoCube(held, sideOf(c.alg), (i) => {
      const cubie = cubieColours(held, i);
      // last-layer pieces say nothing about the case
      return cubie.length > 1 && cubie.includes(yellow) ? GREY : colour(i);
    });
  return topView(held, (i) => {
    if (c.highlight === "pll") return colour(i);
    if (held[i] !== yellow) return GREY;
    // the first look of OLL is about the edges only
    return c.highlight === "eoll" && cubieColours(held, i).length === 3 ? GREY : colour(i);
  });
}
