// Tutorial cases. Algs are written for white on the bottom, yellow on top.
// Cross and F2L cases live here; the last-layer cases and their algs come from ./algs.

import { parseAlg } from "../cube/alg";
import { algFor, holdFor, LL_CASES, type LLCase } from "./algs";

export type CaseGroup = "cross" | "f2l" | "f2lx" | "eoll" | "ocll" | "cpll" | "epll" | "pll";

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
      zh: "把角塊和邊塊配成一組,再一起放進槽位。先學這幾個基本情況,其餘的都是先轉成這些情況。",
      en: "Pair a corner with its edge, then insert them together. Learn these basic cases first: everything else reduces to them.",
    },
  },
  {
    id: "f2lx",
    name: { zh: "F2L 進階情況", en: "F2L: harder cases" },
    intro: {
      zh: "角塊或邊塊卡在槽位裡、或兩塊在頂層接錯的情況。說明裡的位置都以右前方的槽位為準。",
      en: "Cases where a piece is stuck in the slot, or the two are joined the wrong way on top. Positions in the notes are given for the front-right slot.",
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
  // --- F2L, harder cases (front-right slot) ---
  {
    id: "f2lx-1",
    group: "f2lx",
    name: { zh: "頂層分開:白色朝前", en: "Apart on top: white facing front" },
    alg: "U' R U2 R' U2 R U' R'",
    highlight: "f2l",
    note: {
      zh: "角塊在槽位正上方、白色朝前,邊塊在頂層左邊。前四步把兩塊配成一組,後四步放進槽位。",
      en: "The corner is above the slot with white facing front, the edge on the left of the top layer. Four moves pair them, four more insert.",
    },
  },
  {
    id: "f2lx-2",
    group: "f2lx",
    name: { zh: "頂層分開:白色朝上", en: "Apart on top: white facing up" },
    alg: "U R U2 R' U R U' R'",
    highlight: "f2l",
    note: {
      zh: "角塊在槽位正上方、白色朝上,邊塊在頂層後面。白色朝上時都要先讓角塊「躺下來」再配對。",
      en: "The corner is above the slot with white on top, the edge at the back. With white on top, the corner always has to be tipped over before it can pair.",
    },
  },
  {
    id: "f2lx-3",
    group: "f2lx",
    name: { zh: "頂層相鄰但接錯", en: "Joined the wrong way on top" },
    alg: "R U' R' U2 F' U' F",
    highlight: "f2l",
    note: {
      zh: "角塊白色朝右,邊塊緊貼在它右邊、但接的方向不對,不是配好的一組。R U' R' 把它們拆開,再從前面插入。",
      en: "White faces right and the edge sits right next to the corner, but joined the wrong way round, so it is not a pair. R U' R' splits them, then the pair goes in from the front.",
    },
  },
  {
    id: "f2lx-4",
    group: "f2lx",
    name: { zh: "頂層分開:從前面插入", en: "Apart on top: insert from the front" },
    alg: "U' R U' R' U F' U' F",
    highlight: "f2l",
    note: {
      zh: "角塊白色朝前,邊塊在頂層後面。這組要用 F' U' F 從前面放進去。",
      en: "White faces front and the edge is at the back. This pair goes in from the front with F' U' F.",
    },
  },
  {
    id: "f2lx-5",
    group: "f2lx",
    name: { zh: "角塊已歸位,邊塊在頂層(前)", en: "Corner solved, edge on top (front)" },
    alg: "U R U' R' U' F' U F",
    highlight: "f2l",
    note: {
      zh: "角塊已經在槽位裡而且方向正確,邊塊在頂層前面、前面的顏色和中心相同。",
      en: "The corner is already solved in the slot. The edge is at the front of the top layer, matching the front center.",
    },
  },
  {
    id: "f2lx-6",
    group: "f2lx",
    name: { zh: "角塊已歸位,邊塊在頂層(右)", en: "Corner solved, edge on top (right)" },
    alg: "U' F' U F U R U' R'",
    highlight: "f2l",
    note: {
      zh: "上一個情況的另一種:邊塊在頂層右邊、側面顏色和右邊中心相同。",
      en: "The other form of the previous case: the edge is on the right of the top layer, matching the right center.",
    },
  },
  {
    id: "f2lx-7",
    group: "f2lx",
    name: { zh: "角塊在槽位裡轉錯(白色朝前)", en: "Corner twisted in the slot (white front)" },
    alg: "R U' R' U R U' R'",
    highlight: "f2l",
    note: {
      zh: "角塊在槽位裡但白色朝前,邊塊在頂層右邊。把角塊帶出來和邊塊配對,再放回去。",
      en: "The corner is in the slot with white facing front, the edge on the right of the top layer. Take the corner out to meet the edge, then put both back.",
    },
  },
  {
    id: "f2lx-8",
    group: "f2lx",
    name: { zh: "角塊在槽位裡轉錯(白色朝右)", en: "Corner twisted in the slot (white right)" },
    alg: "F' U F U' F' U F",
    highlight: "f2l",
    note: {
      zh: "角塊在槽位裡但白色朝右,邊塊在頂層前面。上一個情況的鏡像,用 F 面做。",
      en: "The corner is in the slot with white facing right, the edge at the front of the top layer. The mirror of the previous case, done on the F face.",
    },
  },
  {
    id: "f2lx-9",
    group: "f2lx",
    name: { zh: "邊塊已歸位,角塊在頂層(白色朝上)", en: "Edge solved, corner on top (white up)" },
    alg: "R U R' U' R U R' U' R U R'",
    highlight: "f2l",
    note: {
      zh: "邊塊已經在槽位裡而且方向正確,角塊在正上方、白色朝上。R U R' U' 連做三次(最後一次省略 U')。",
      en: "The edge is already solved in the slot and the corner sits above it with white on top. Do R U R' U' three times, leaving off the last U'.",
    },
  },
  {
    id: "f2lx-10",
    group: "f2lx",
    name: { zh: "邊塊在槽位裡翻面,角塊在頂層", en: "Edge flipped in the slot, corner on top" },
    alg: "U F' U' F U' R U R'",
    highlight: "f2l",
    note: {
      zh: "邊塊在槽位裡但翻面了,角塊在正上方、白色朝右。先從前面把邊塊帶出來配對,再用三步插入。",
      en: "The edge is in the slot but flipped, the corner above it with white facing right. Bring the edge out through the front to pair up, then use the three-move insert.",
    },
  },
  {
    id: "f2lx-11",
    group: "f2lx",
    name: { zh: "兩塊都在槽位裡:角塊轉錯", en: "Both in the slot: corner twisted" },
    alg: "R U' R' U R U2 R' U R U' R'",
    highlight: "f2l",
    note: {
      zh: "邊塊是對的,角塊在槽位裡白色朝右。先整組拿出來,重新配對後再放回去。",
      en: "The edge is right but the corner is in the slot with white facing right. Take the pair out, re-pair, and put it back.",
    },
  },
  {
    id: "f2lx-12",
    group: "f2lx",
    name: { zh: "兩塊都在槽位裡:邊塊翻面", en: "Both in the slot: edge flipped" },
    alg: "R U2 R' U R U2 R' U F' U' F",
    highlight: "f2l",
    note: {
      zh: "角塊是對的,邊塊在槽位裡翻面了。看起來幾乎完成,其實要整組拿出來重做。",
      en: "The corner is right but the edge is flipped in the slot. It looks almost done, yet the whole pair has to come out and go back in.",
    },
  },
  ...LL_CASES.map(llTutorialCase),
];

export const casesOf = (group: CaseGroup) => CASES.filter((c) => c.group === group);
