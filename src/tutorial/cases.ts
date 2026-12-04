// Tutorial cases. Algs are written for white on the bottom, yellow on top.
// Cross and F2L cases live here; the last-layer cases and their algs come from ./algs.

import { parseAlg } from "../cube/alg";
import { algFor, holdFor, LL_CASES, type LLCase } from "./algs";
import { F2L_SET } from "./f2l";

export type CaseGroup = "cross" | "f2l" | "f2lSide" | "f2lUp" | "f2lEdgeIn" | "f2lCornerIn" | "f2lBothIn" | "eoll" | "ocll" | "cpll" | "epll" | "pll";

/** Which pieces to highlight in the 3D view. */
export type Highlight = "cross" | "f2l" | "eoll" | "oll" | "pll" | "full";

export interface TutorialCase {
  id: string;
  group: CaseGroup;
  name: { zh: string; en: string };
  /** The solution. Wide moves, slices and rotations are fine. */
  alg: string;
  highlight: Highlight;
  note: { zh: string; en: string };
}

export const GROUPS: { id: CaseGroup; name: { zh: string; en: string }; intro: { zh: string; en: string } }[] = [
  {
    id: "cross",
    name: { zh: "Cross 十字", en: "Cross" },
    intro: {
      zh: "在白色底面完成十字,四個邊塊的側面顏色要對齊中心。十字沒有固定公式,這裡用幾個例子練習「在觀察時間內規劃好」。",
      en: "Build the white cross on the bottom with each edge matching its side center. There are no fixed algs: these examples train planning during inspection.",
    },
  },
  {
    id: "f2l",
    name: { zh: "F2L 前兩層", en: "F2L" },
    intro: {
      zh: "把角塊和邊塊配成一組,再一起放進槽位。先學這幾個基本情況(包含左手的鏡像),其餘的都是先轉成這些情況。",
      en: "Pair a corner with its edge, then insert them together. Learn these basic cases first, mirrors for the left hand included: everything else reduces to them.",
    },
  },
  {
    id: "f2lSide",
    name: { zh: "F2L 全部情況 ①:都在頂層,白色朝側面", en: "All F2L 1: both on top, white on a side" },
    intro: {
      zh: "接下來五組是完整的 41 個 F2L 情況,全部以右前方的槽位為準。這一組最常見:角塊和邊塊都在頂層,角塊的白色朝前或朝右。",
      en: "The next five groups are the complete 41 F2L cases, all for the front-right slot. This one is the most common: corner and edge both on top, with white facing front or right.",
    },
  },
  {
    id: "f2lUp",
    name: { zh: "F2L 全部情況 ②:都在頂層,白色朝上", en: "All F2L 2: both on top, white up" },
    intro: {
      zh: "角塊白色朝上時,要先讓它「躺下來」才能和邊塊配對,所以公式比較長。",
      en: "With white on top, the corner has to be tipped over before it can pair with the edge, so these algs are longer.",
    },
  },
  {
    id: "f2lEdgeIn",
    name: { zh: "F2L 全部情況 ③:邊塊在槽位裡", en: "All F2L 3: edge in the slot" },
    intro: {
      zh: "邊塊已經在槽位裡(方向正確或翻面),角塊還在頂層。",
      en: "The edge is already in the slot, solved or flipped, while the corner is still on top.",
    },
  },
  {
    id: "f2lCornerIn",
    name: { zh: "F2L 全部情況 ④:角塊在槽位裡", en: "All F2L 4: corner in the slot" },
    intro: {
      zh: "角塊已經在槽位裡(方向正確或轉錯),邊塊還在頂層。",
      en: "The corner is already in the slot, solved or twisted, while the edge is still on top.",
    },
  },
  {
    id: "f2lBothIn",
    name: { zh: "F2L 全部情況 ⑤:兩塊都在槽位裡", en: "All F2L 5: both in the slot" },
    intro: {
      zh: "兩塊都在槽位裡,但至少有一塊方向不對。要整組拿出來重做。",
      en: "Both pieces are in the slot but at least one is the wrong way round. The pair has to come out and go back in.",
    },
  },
  {
    id: "eoll",
    name: { zh: "2-look OLL ①:黃色十字", en: "2-look OLL 1: yellow cross" },
    intro: {
      zh: "第一步只看頂面的邊塊,做出黃色十字。只有三種情況。",
      en: "Step one looks only at the top edges and makes a yellow cross. There are just three cases.",
    },
  },
  {
    id: "ocll",
    name: { zh: "2-look OLL ②:頂面全黃", en: "2-look OLL 2: orient corners" },
    intro: {
      zh: "十字完成後,把四個角塊翻成黃色朝上。共七種情況。",
      en: "With the cross done, turn the four corners yellow-side up. Seven cases.",
    },
  },
  {
    id: "cpll",
    name: { zh: "2-look PLL ①:角塊歸位", en: "2-look PLL 1: corners" },
    intro: {
      zh: "先把頂層四個角塊換到正確位置。找「車頭燈」(同一面上兩個同色角塊)。",
      en: "First put the four top corners in place. Look for headlights: two matching corners on one side.",
    },
  },
  {
    id: "epll",
    name: { zh: "2-look PLL ②:邊塊歸位", en: "2-look PLL 2: edges" },
    intro: {
      zh: "角塊都對了之後,最後交換邊塊。共四種情況。",
      en: "With the corners solved, cycle the edges. Four cases.",
    },
  },
  {
    id: "pll",
    name: { zh: "完整 PLL 的其餘情況", en: "The rest of full PLL" },
    intro: {
      zh: "學會之後 PLL 只要看一次。加上前面的 T、Y、Ua、Ub、H、Z 共 21 種。",
      en: "With these, PLL takes a single look. Together with T, Y, Ua, Ub, H and Z above that makes 21.",
    },
  },
];

const HIGHLIGHT: Record<LLCase["group"], Highlight> = { eoll: "eoll", ocll: "oll", cpll: "pll", epll: "pll", pll: "pll" };
const NO_HOLD = { zh: "照示範的角度拿。", en: "Hold it as the demo shows." };

/** A last-layer case as a tutorial case. Its alg and note follow the solver's chosen alg. */
function llTutorialCase(c: LLCase): TutorialCase {
  return {
    id: c.id,
    group: c.group,
    name: c.name,
    highlight: HIGHLIGHT[c.group],
    get alg() {
      return parseAlg(algFor(c.id))
        .map((tok) => tok.text)
        .join(" ");
    },
    get note() {
      return holdFor(c.id) ?? NO_HOLD;
    },
  };
}

export const CASES: TutorialCase[] = [
  // --- Cross ---
  {
    id: "cross-1",
    group: "cross",
    name: { zh: "十字範例 1(4 步)", en: "Cross example 1 (4 moves)" },
    alg: "F R D' L",
    highlight: "cross",
    note: {
      zh: "先看示範,再自己在觀察時把四步想好。注意後面的步驟不能把已經放好的邊塊帶走。",
      en: "Watch the demo, then plan all four moves before you start. Later moves must not take earlier edges away.",
    },
  },
  {
    id: "cross-2",
    group: "cross",
    name: { zh: "十字範例 2(6 步)", en: "Cross example 2 (6 moves)" },
    alg: "R' F D2 L' B D",
    highlight: "cross",
    note: {
      zh: "中間用 D 層把底面的空位轉到邊塊下方,最後一步 D 對齊側面顏色。",
      en: "D turns bring an empty spot under the next edge, and the final D lines the sides up with their centers.",
    },
  },
  // --- F2L ---
  {
    id: "f2l-1",
    group: "f2l",
    name: { zh: "基本插入(右)", en: "Basic insert (right)" },
    alg: "U R U' R'",
    highlight: "f2l",
    note: {
      zh: "角塊和邊塊已經配好、在頂層。把槽位打開、放進去、關上。",
      en: "The pair is already joined on top. Open the slot, drop it in, close.",
    },
  },
  {
    id: "f2l-2",
    group: "f2l",
    name: { zh: "基本插入(左)", en: "Basic insert (left)" },
    alg: "U' L' U L",
    highlight: "f2l",
    note: { zh: "上一個情況的鏡像,用左手做。", en: "The mirror of the previous case, done with the left hand." },
  },
  {
    id: "f2l-3",
    group: "f2l",
    name: { zh: "三步插入(右)", en: "Three-move insert (right)" },
    alg: "R U R'",
    highlight: "f2l",
    note: {
      zh: "角塊和邊塊在頂層分開。R 把槽位抬上來,U 讓兩塊接上,R' 一起放回去。",
      en: "Corner and edge are apart on top. R lifts the slot, U joins the two pieces, R' brings them down together.",
    },
  },
  {
    id: "f2l-4",
    group: "f2l",
    name: { zh: "三步插入(左)", en: "Three-move insert (left)" },
    alg: "L' U' L",
    highlight: "f2l",
    note: { zh: "上一個情況的鏡像。", en: "The mirror of the previous case." },
  },
  {
    id: "f2l-5",
    group: "f2l",
    name: { zh: "角塊白色朝上", en: "Corner with white on top" },
    alg: "R U2 R' U' R U R'",
    highlight: "f2l",
    note: {
      zh: "前四步重新配對,最後用三步插入收尾。",
      en: "Four moves re-pair the pieces, then the three-move insert finishes.",
    },
  },
  {
    id: "f2l-6",
    group: "f2l",
    name: { zh: "配對後插入", en: "Pair up, then insert" },
    alg: "U' R U R' U2 R U' R'",
    highlight: "f2l",
    note: {
      zh: "角塊和邊塊分開在頂層。前四步把它們配成一組,後四步放進槽位。",
      en: "Corner and edge are apart on top. Four moves pair them, four more insert the pair.",
    },
  },
  ...F2L_SET,
  ...LL_CASES.map(llTutorialCase),
];

export const casesOf = (group: CaseGroup) => CASES.filter((c) => c.group === group);
