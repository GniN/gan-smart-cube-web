// A small drawing of the cube as it is held, with an arrow showing which way to turn next.

import { parseAlg } from "../cube/alg";

type P3 = [number, number, number];

export const COLORS: Record<string, string> = {
  U: "#f4f4f4",
  R: "#e0392f",
  F: "#2fb14a",
  D: "#f5d83a",
  L: "#f08a24",
  B: "#2d6fe0",
};

const SCALE = 26;
const SVG_NS = "http://www.w3.org/2000/svg";

/** Isometric projection, seen from the front-right-top: +x right, +y up, +z towards the viewer. */
function project([x, y, z]: P3): [number, number] {
  return [(x - z) * 0.866 * SCALE, (-y + (x + z) * 0.5) * SCALE];
}

const points = (ps: P3[]) => ps.map((p) => project(p).map((n) => n.toFixed(1)).join(",")).join(" ");

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

interface Turn {
  /** Which coordinate the layer lies on: 0 = x, 1 = y, 2 = z. */
  axis: number;
  /** Is a sticker centred at coordinate `c` on that axis part of the turning layer? */
  inLayer: (c: number) => boolean;
  /** Arrow for a clockwise turn, running over two visible faces. */
  path: P3[];
}

const E = 1.5; // half the cube's edge: where the faces are

/** Clockwise arrows, each drawn along the layer at offset `k` (1 = outer layer, 0 = middle slice). */
const ARROWS: Record<string, (k: number) => P3[]> = {
  R: (k) => [[k, -1, E], [k, E, E], [k, E, -1]],
  L: (k) => [[-k, E, -1], [-k, E, E], [-k, -1, E]],
  U: (k) => [[E, k, -1], [E, k, E], [-1, k, E]],
  D: (k) => [[-1, -k, E], [E, -k, E], [E, -k, -1]],
  F: (k) => [[-1, E, k], [E, E, k], [E, -1, k]],
  B: (k) => [[E, -1, -k], [E, E, -k], [-1, E, -k]],
};

const AXIS: Record<string, number> = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
const SIGN: Record<string, number> = { R: 1, U: 1, F: 1, L: -1, D: -1, B: -1 };

function turnOf(family: string): Turn | null {
  const outer = (face: string, depth: number): Turn => ({
    axis: AXIS[face],
    // depth 1: the outer layer; 2: outer and middle (wide turn); 3: the whole cube
    inLayer: (c) => c * SIGN[face] > 1.5 - depth,
    path: ARROWS[face](1),
  });
  const slice = (like: string): Turn => ({
    axis: AXIS[like],
    inLayer: (c) => Math.abs(c) < 0.5,
    path: ARROWS[like](0),
  });
  if ("URFDLB".includes(family)) return outer(family, 1);
  if ("urfdlb".includes(family)) return outer(family.toUpperCase(), 2);
  switch (family) {
    case "M": return slice("L");
    case "E": return slice("D");
    case "S": return slice("F");
    case "x": return outer("R", 3);
    case "y": return outer("U", 3);
    case "z": return outer("F", 3);
  }
  return null;
}

/**
 * @param move the turn to show, in the notation of how the cube is held ("R", "U2", "F'", "r", "M"...)
 * @param viewed facelets as the solver sees them: the U, R and F faces of this string are drawn
 */
export function turnArrow(move: string, viewed: string): SVGSVGElement {
  const token = parseAlg(move)[0];
  const turn = token ? turnOf(token.family) : null;
  const root = svg("svg", { viewBox: "-90 -90 180 180", class: "turn-arrow", role: "img", "aria-label": move });

  const sticker = (corners: P3[], center: P3, color: string) => {
    const active = !turn || turn.inLayer(center[turn.axis]);
    root.append(
      svg("polygon", {
        points: points(corners),
        fill: COLORS[color] ?? "#555",
        stroke: "#14161a",
        "stroke-width": 2,
        "stroke-linejoin": "round",
        opacity: active ? 1 : 0.28,
      }),
    );
  };
  const h = 0.5;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      // U face: rows run back to front, columns left to right
      let [x, y, z] = [c - 1, E, r - 1];
      sticker([[x - h, y, z - h], [x + h, y, z - h], [x + h, y, z + h], [x - h, y, z + h]], [x, y, z], viewed[r * 3 + c]);
      // F face
      [x, y, z] = [c - 1, 1 - r, E];
      sticker([[x - h, y + h, z], [x + h, y + h, z], [x + h, y - h, z], [x - h, y - h, z]], [x, y, z], viewed[18 + r * 3 + c]);
      // R face: columns run front to back
      [x, y, z] = [E, 1 - r, 1 - c];
      sticker([[x, y + h, z + h], [x, y + h, z - h], [x, y - h, z - h], [x, y - h, z + h]], [x, y, z], viewed[9 + r * 3 + c]);
    }

  if (turn && token) {
    const path = token.amount < 0 ? turn.path.slice().reverse() : turn.path;
    const line = path.map(project);
    const [ax, ay] = line[line.length - 2];
    const [bx, by] = line[line.length - 1];
    const len = Math.hypot(bx - ax, by - ay);
    const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
    // stop the shaft short so the arrowhead ends exactly at the tip
    const head = 13;
    const shaft = [...line.slice(0, -1), [bx - ux * head * 0.6, by - uy * head * 0.6]];
    const d = shaft.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const tip = [
      [bx, by],
      [bx - ux * head - uy * head * 0.6, by - uy * head + ux * head * 0.6],
      [bx - ux * head + uy * head * 0.6, by - uy * head - ux * head * 0.6],
    ]
      .map((p) => p.map((n) => n.toFixed(1)).join(","))
      .join(" ");
    const common = { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
    root.append(
      svg("path", { d, stroke: "#0b0d10", "stroke-width": 11, ...common }),
      svg("polygon", { points: tip, fill: "#0b0d10", stroke: "#0b0d10", "stroke-width": 6, "stroke-linejoin": "round" }),
      svg("path", { d, stroke: "#ffffff", "stroke-width": 5, ...common }),
      svg("polygon", { points: tip, fill: "#ffffff" }),
    );
    if (Math.abs(token.amount) === 2) {
      const badge = svg("text", { x: 62, y: -62, class: "turn-arrow-badge", "text-anchor": "middle" });
      badge.textContent = "×2";
      root.append(badge);
    }
  }
  return root;
}
