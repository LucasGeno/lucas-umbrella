// One picture per project, drawn in a 100 x 100 box. Opacity is ink: 1 prints
// solid, 0 prints nothing. `lit` is true for pale ink on blue, which prints the
// lights instead of the shadows, so round things are lit from the same side.
// The first three also take a `pose`, which js/toys.js works out: they can be played
// with, and move with the scroll. Their measures are shared, so a hand feels what it sees.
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

function grape(g, x, y, r, lit) {
  const gap = new Path2D();
  const ball = new Path2D();
  gap.arc(x, y, r + 1.1, 0, 7);
  ball.arc(x, y, r, 0, 7);
  cut(g, gap);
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
  g.fill(ball);
}

// The bunch at rest: the peg it hangs from, two joints of the stem, the leaf's tip, and
// then the grapes, row by row, as [x, y, radius]. No two hang quite alike.
const ROWS = [[5, 30], [6, 43], [5, 56], [4, 69], [3, 82], [1, 95]];
export const BUNCH = [[55, 2], [50, 12], [52, 24], [84, 10]];
for (const [n, y] of ROWS) for (let i = 0; i < n; i++) {
  const seed = BUNCH.length, off = (k) => Math.sin(seed * k);
  BUNCH.push([50 + (i - (n - 1) / 2) * 15.4 + 0.9 * off(12.9), y + 1.1 * off(78.2), 8.3 + 0.35 * off(37.7)]);
}
const LEAF = [53, 15]; // where it grows from the stem

// The house: its windows as [x, y, width, height], and the door on its right post,
// which swings towards you. `x` is its free edge, `near` how much larger that stands.
export const PANES = { up: [43, 28, 14, 13], side: [19, 58, 14, 16] };
export const doorway = (open) => {
  const angle = open * 2.614;
  return { x: 60 - 22 * Math.cos(angle), near: 8 * Math.sin(angle) };
};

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
  // A bunch of grapes under its leaf. `at` says where each part of BUNCH hangs now.
  farmcore(g, lit, at) {
    const [peg, bend, end, tip] = at;
    ink(g, 1);
    g.lineCap = g.lineJoin = "round";
    // The stem ends inside the middle grape of the top row, so it follows the bunch.
    line(g, 3.4, [at[6], end, bend, peg].map(({ x, y }) => [x, y]));
    g.save();
    // The leaf keeps its place on the stem and turns to where its tip is.
    g.translate(LEAF[0] + bend.x - BUNCH[1][0], LEAF[1] + bend.y - BUNCH[1][1]);
    g.rotate(Math.atan2(tip.y - bend.y, tip.x - bend.x) - Math.atan2(BUNCH[3][1] - BUNCH[1][1], BUNCH[3][0] - BUNCH[1][0]));
    g.translate(-LEAF[0], -LEAF[1]);
    ink(g, lit ? 0.55 : 0.75);
    g.fill(new Path2D("M53 15C60 2 76-3 95 4 94 20 82 30 66 27 60 26 56 22 53 15Z"));
    erase(g, () => line(g, 1.8, [LEAF, [84, 10]]));
    g.restore();
    for (let i = 4; i < at.length; i++) grape(g, at[i].x, at[i].y, BUNCH[i][2], lit);
  },

  // AsLocals: a home. `door` is how far it stands open, `up` and `side` how bright
  // the windows are, all from 0 to 1.
  aslocals(g, lit, { door: open, up, side }) {
    const gap = (path) =>
      erase(g, () => {
        g.lineWidth = 5;
        g.stroke(path);
      });
    const pane = ([x, y, w, h], light) => {
      const path = new Path2D(`M${x} ${y}h${w}v${h}h${-w}Z`);
      cut(g, path);
      ink(g, lit ? light : 1 - light);
      g.fill(path);
    };
    g.lineJoin = g.lineCap = "round";
    ink(g, 1);
    g.fillRect(72, 6, 10, 28);
    ink(g, lit ? 0.4 : 0.32);
    g.fill(new Path2D("M50 18 88 51V97H12V51Z"));
    const roof = new Path2D("M50 2 99 44 92 52 50 16 8 52 1 44Z");
    gap(roof);
    ink(g, 1);
    g.fill(roof);
    pane(PANES.up, up);
    pane(PANES.side, side);
    pane([38, 54, 22, 43], 1);
    const { x, near } = doorway(open);
    const door = new Path2D(`M60 54 ${x} ${54 - near}V${97 + near * 1.5}L60 97Z`);
    gap(door);
    cut(g, door);
    ink(g, lit ? 0.62 : 1);
    g.fill(door);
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

  // The purchase-order autopilot: a full order basket.
  autopilot(g) {
    g.lineCap = g.lineJoin = "round";
    for (const [x, y, w, h, amount] of [[24, 24, 19, 22, 0.55], [45, 14, 15, 32, 1], [62, 28, 18, 18, 0.3]]) {
      ink(g, amount);
      g.fillRect(x, y, w, h);
    }
    ink(g, 1);
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(14, 48);
    g.bezierCurveTo(16, -12, 84, -12, 86, 48);
    g.stroke();
    g.fill(new Path2D("M6 46H94L84 92H16Z"));
    erase(g, () => {
      for (let i = 0; i < 6; i++) {
        const x = 22 + i * 11.2;
        line(g, 4.4, [[x, 60], [x + (50 - x) * 0.12, 81]]);
      }
    });
  },

  // The Ledger: a front page, square to the dots so its lines print clean.
  ledger(g) {
    block(g, 20, 3, 70, 88, 2, 0.4);
    block(g, 10, 9, 72, 89, 2, 1, 3);
    block(g, 14, 13, 64, 81, 0, 0);
    for (const [x, y, w, h, amount] of [
      [20, 19, 52, 13, 1],
      [20, 39, 26, 26, 0.6],
      [52, 39, 20, 5, 1], [52, 49.5, 20, 5, 1], [52, 60, 20, 5, 1],
      [20, 72, 52, 5, 1], [20, 82.5, 38, 5, 1],
    ]) {
      ink(g, amount);
      g.fillRect(x, y, w, h);
    }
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
};
