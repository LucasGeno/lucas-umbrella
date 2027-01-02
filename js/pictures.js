// One picture per project, drawn in a 100 x 100 box. Opacity is ink: 1 prints
// solid, 0 prints nothing. `lit` is true for pale ink on blue, which prints the
// lights instead of the shadows, so round things are lit from the same side.
// The first three also take a `pose`, which their toy works out: they can be played
// with, and move with the scroll. Their measures are shared, so a hand feels what it sees.
import { drawBasket } from "./basket.js";

const TAU = Math.PI * 2;
const ink = (g, amount) => {
  g.fillStyle = g.strokeStyle = `rgb(0 0 0 / ${amount})`;
};
const erase = (g, draw) => {
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = g.strokeStyle = "#000";
  draw();
  g.restore();
};
const cut = (g, path) => erase(g, () => g.fill(path));
const line = (g, width, points, closed = false) => {
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (closed) g.closePath();
  g.stroke();
};
const disc = (g, x, y, r) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};

/** A solid shape with a bare edge around it, so it stands clear of what is behind. */
const block = (g, x, y, w, h, r, amount, gap = 0) => {
  const around = new Path2D(), shape = new Path2D();
  around.roundRect(x - gap, y - gap, w + 2 * gap, h + 2 * gap, r + gap);
  shape.roundRect(x, y, w, h, r);
  cut(g, around);
  ink(g, amount);
  g.fill(shape);
};

let grapeSprites = null, leafPath = null;
const grapeSprite = (lit) => {
  if (!grapeSprites) {
    grapeSprites = [false, true].map((isLit) => {
      const c = document.createElement("canvas");
      c.width = c.height = 54; // r = 8.3 at 3 px/unit, with 2 px margin
      const g = c.getContext("2d", { willReadFrequently: true });
      g.translate(27, 27); g.scale(3, 3);
      const light = g.createRadialGradient(-8.3 * 0.35, -8.3 * 0.4, 0.83, 0, 0, 8.3 * 1.05);
      for (const [at, amount] of isLit ? [[0, 1], [0.35, 0.6], [1, 0.12]] : [[0, 0], [0.3, 0.25], [1, 1]]) light.addColorStop(at, `rgb(0 0 0 / ${amount})`);
      g.fillStyle = light;
      g.beginPath(); g.arc(0, 0, 8.3, 0, TAU); g.fill();
      return c;
    });
  }
  return grapeSprites[+!!lit];
};

function grape(g, x, y, r, lit) {
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = "#000";
  g.beginPath(); g.arc(x, y, r + 1.1, 0, TAU); g.fill();
  g.globalCompositeOperation = "source-over";
  if (g.canvas && typeof document !== "undefined") {
    const s = (r * 27) / 24.9; // sprite radius is 24.9 px inside a 54 px canvas
    g.drawImage(grapeSprite(lit), x - s, y - s, 2 * s, 2 * s);
    return;
  }
  const light = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
  const stops = lit
    ? [
        [0, 1],
        [0.35, 0.6],
        [1, 0.12],
      ]
    : [
        [0, 0],
        [0.3, 0.25],
        [1, 1],
      ];
  for (const [at, amount] of stops) light.addColorStop(at, `rgb(0 0 0 / ${amount})`);
  g.fillStyle = light;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}

// The bunch at rest: the peg it hangs from, two joints of the stem, the leaf's tip, and
// then the grapes, row by row, as [x, y, radius]. No two hang quite alike.
const ROWS = [[5, 30], [6, 43], [5, 56], [4, 69], [3, 82], [1, 95]];
const ROW_RANGES = [];
export const BUNCH = [[55, 2], [50, 12], [52, 24], [84, 10]];
for (const [n, y] of ROWS) {
  const start = BUNCH.length;
  for (let i = 0; i < n; i++) {
    const seed = BUNCH.length, off = (k) => Math.sin(seed * k);
    BUNCH.push([50 + (i - (n - 1) / 2) * 15.4 + 0.9 * off(12.9), y + 1.1 * off(78.2), 8.3 + 0.35 * off(37.7)]);
  }
  ROW_RANGES.push([start, start + n, y]);
}
const LEAF = [53, 15]; // where it grows from the stem

// The bicycle: its hubs, how large a wheel is, and its tubes from end to end.
export const HUBS = [[21, 64], [79, 64]];
export const WHEEL = 19;
export const FRAME = [
  [[21, 64], [38, 34], [68, 34], [48, 64], [21, 64]],
  [[48, 64], [35, 26]],
  [[79, 64], [66, 22], [76, 20]],
  [[28, 25], [41, 25]],
];

export const pictures = {
  basket: drawBasket,

  // A bunch of grapes under its leaf. `at` says where each part of BUNCH hangs now.
  farmcore(g, lit, at, view) {
    const [peg, bend, end, tip] = at;
    ink(g, 1);
    g.lineCap = g.lineJoin = "round";
    // The stem ends inside the middle grape of the top row while it is still attached.
    const stem = at[6] && !at[6].free && !at[6].gone ? [at[6], end, bend, peg] : [end, bend, peg];
    line(g, 3.4, stem.map(({ x, y }) => [x, y]));
    g.save();
    // The leaf keeps its place on the stem and turns to where its tip is.
    g.translate(LEAF[0] + bend.x - BUNCH[1][0], LEAF[1] + bend.y - BUNCH[1][1]);
    g.rotate(Math.atan2(tip.y - bend.y, tip.x - bend.x) - Math.atan2(BUNCH[3][1] - BUNCH[1][1], BUNCH[3][0] - BUNCH[1][0]));
    g.translate(-LEAF[0], -LEAF[1]);
    ink(g, lit ? 0.55 : 0.75);
    g.fill(leafPath ??= new Path2D("M53 15C60 2 76-3 95 4 94 20 82 30 66 27 60 26 56 22 53 15Z"));
    erase(g, () => line(g, 1.8, [LEAF, [84, 10]]));
    g.restore();
    const y0 = view ? view.y : -1e9, y1 = view ? view.y + view.h : 1e9;
    // Inner rachis spine and short pedicels behind intact grapes, so plucking reveals the stem instead of floating berries.
    let lastRow = -1;
    for (let r = ROW_RANGES.length - 1; r >= 0; r--) {
      const [start, endIdx] = ROW_RANGES[r];
      for (let i = start; i < endIdx; i++) if (!at[i].free && !at[i].gone) { lastRow = r; break; }
      if (lastRow >= 0) break;
    }
    if (lastRow >= 0) {
      const spine = [[end.x, end.y]];
      const anchors = [];
      for (let r = 0; r <= lastRow; r++) {
        const [start, endIdx, ry] = ROW_RANGES[r];
        const attached = [];
        for (let i = start; i < endIdx; i++) if (!at[i].free && !at[i].gone) attached.push(at[i]);
        const mid = at[Math.floor((start + endIdx - 1) / 2)];
        let ax = 50, ay = ry;
        if (mid && !mid.free && !mid.gone) { ax = mid.x; ay = mid.y; }
        else if (attached.length) {
          ax = attached.reduce((s, n) => s + n.x, 0) / attached.length;
          ay = attached.reduce((s, n) => s + n.y, 0) / attached.length;
        }
        anchors.push([ax, ay, attached]);
        spine.push([ax, ay]);
      }
      ink(g, lit ? 0.5 : 0.7);
      line(g, 2.2, spine);
      ink(g, lit ? 0.4 : 0.58);
      for (let r = 0; r < anchors.length; r++) {
        const [ax, ay, attached] = anchors[r];
        const [px, py] = spine[r];
        const bx = (px + ax) * 0.5, by = (py + ay) * 0.5;
        if (Math.max(by, ay) + 12 < y0 || Math.min(by, ay) - 12 > y1) continue;
        for (const n of attached) {
          if (Math.hypot(n.x - bx, n.y - by) < 1) continue;
          if (Math.max(n.y, by) + 2 < y0 || Math.min(n.y, by) - 2 > y1) continue;
          line(g, 1.4, [[bx, by], [n.x, n.y]]);
        }
      }
    }
    // Attached grapes first, then any plucked/falling grape in front so it separates cleanly.
    for (const detached of [false, true]) {
      for (let i = 4; i < at.length; i++) {
        const n = at[i];
        if (n.gone || Boolean(n.free) !== detached) continue;
        const r = BUNCH[i][2], gy = n.y;
        if (gy + r + 1.5 < y0 || gy - r - 1.5 > y1) continue;
        grape(g, n.x, gy, r, lit);
      }
    }
  },

  // What the shops sell: a bicycle. Of each wheel, `turn` is how far round it is, and
  // `blur` how far its spokes have run together.
  importer(g, _lit, wheels) {
    g.lineCap = g.lineJoin = "round";
    HUBS.forEach(([x, y], i) => {
      const { turn, blur } = wheels[i];
      ink(g, 1);
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y, WHEEL, 0, 7);
      g.stroke();
      if (blur) { ink(g, 0.13 * blur); disc(g, x, y, 17); }
      ink(g, 0.45 * (1 - 0.72 * blur));
      for (let a = 0; a < 6; a++) {
        const c = 17 * Math.cos(a * 0.5236 + turn);
        const s = 17 * Math.sin(a * 0.5236 + turn);
        line(g, 1.2, [[x - c, y - s], [x + c, y + s]]);
      }
      ink(g, 1);
      disc(g, x, y, 2.6);
    });
    FRAME.forEach((tube, i) => line(g, i === 3 ? 4.6 : 3.6, tube, !i));
    disc(g, 48, 64, 5);
  },

  // NightFlow: a night train, met head on, its lamps lit and the track running under it.
  nightflow(g, lit) {
    g.lineCap = g.lineJoin = "round";
    ink(g, lit ? 0.5 : 0.6);
    for (const [y, half] of [[88, 31], [95, 40]]) g.fillRect(50 - half, y, 2 * half, 3.4);
    ink(g, 1);
    for (const side of [-1, 1]) line(g, 3.4, [[50 + side * 17, 82], [50 + side * 27, 99]]);
    line(g, 2.8, [[38, 9], [50, 1.5], [62, 9]]); // takes its power from the wire
    line(g, 2.8, [[28, 1.5], [72, 1.5]]);
    const body = new Path2D("M34 9H66C78 9 83 17 84 30L87 74Q87 84 78 84H22Q13 84 13 74L16 30C17 17 22 9 34 9Z");
    cut(g, body);
    ink(g, lit ? 0.42 : 1);
    g.fill(body);
    const glass = new Path2D("M33 19H67Q73 19 74 26L76 43Q76 47 72 47H28Q24 47 24 43L26 26Q27 19 33 19Z");
    cut(g, glass);
    ink(g, lit ? 1 : 0.14);
    g.fill(glass);
    erase(g, () => g.fillRect(48.4, 18, 3.2, 30));
    for (const x of [28, 72]) {
      erase(g, () => disc(g, x, 62, 7.6));
      ink(g, lit ? 1 : 0);
      disc(g, x, 62, 6);
    }
    block(g, 41, 58, 18, 4, 1, lit ? 1 : 0);
    block(g, 41, 66, 18, 4, 1, lit ? 1 : 0);
    block(g, 20, 76, 60, 5, 2, lit ? 0.9 : 0.35, 1);
  },

  // hereloop: an armchair put out on the kerb, with a label on its back.
  hereloop(g) {
    block(g, 0, 91, 100, 8, 0, 0.55);
    for (const x of [15, 76]) block(g, x, 80, 9, 11, 0, 1);
    block(g, 18, 3, 64, 64, 15, 1);
    block(g, 20, 66, 60, 17, 2, 1, 3);
    block(g, 22, 50, 56, 14, 5, 0.4, 3);
    for (const x of [2, 78]) block(g, x, 34, 20, 50, 9, 1, 3);
    g.save();
    g.translate(56, 6);
    g.rotate(0.42);
    cut(g, new Path2D("M0 0 11 9V34H-11V9Z"));
    ink(g, 1);
    disc(g, 0, 11, 3.4);
    g.restore();
  },

  // E. coli tracking: a dish under the microscope, where one cell has just become two.
  ect(g) {
    ink(g, 1);
    g.lineWidth = 4;
    g.beginPath();
    g.arc(50, 50, 46, 0, TAU);
    g.stroke();
    ink(g, 0.12);
    disc(g, 50, 50, 44);
    const cell = (x, y, angle, long, amount) => {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      const rod = new Path2D();
      rod.roundRect(-long / 2, -6, long, 12, 6);
      g.lineWidth = 3;
      erase(g, () => g.stroke(rod));
      cut(g, rod);
      ink(g, amount);
      g.fill(rod);
      g.restore();
    };
    cell(32, 30, 0.5, 26, 0.6);
    cell(70, 34, 1.35, 27, 0.75);
    cell(66, 76, -0.3, 24, 0.6);
    g.save();
    g.translate(37, 60);
    g.rotate(-0.75);
    cell(-12.4, 0, 0.12, 22, 1);
    cell(12.4, 0, -0.16, 22, 1);
    g.restore();
  },
};
