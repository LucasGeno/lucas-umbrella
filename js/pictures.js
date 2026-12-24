// One picture per project, drawn in a 100 x 100 box. Opacity is ink: 1 prints
// solid, 0 prints nothing. `lit` is true for pale ink on blue, which prints the
// lights instead of the shadows, so round things are lit from the same side.
// The first three also take a moment, `t`, which js/landing.js ties to scrolling.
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

/** 0 before a, 1 after b, eased in between. */
const ease = (t, a, b) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
/** Rises over a-b, holds, falls over c-d. */
const swell = (t, a, b, c, d) => ease(t, a, b) - ease(t, c, d);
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

export const pictures = {
  // A bunch of grapes under its leaf. It swings on its stem, and rests at 0 and 1.
  farmcore(g, lit, t) {
    const swing = Math.sin(t * TAU * 2) * swell(t, 0, 0.12, 0.7, 1);
    g.translate(54, 2);
    g.rotate(swing * 0.13);
    g.translate(-54, -2);
    ink(g, 1);
    g.lineCap = "round";
    line(g, 3.4, [
      [52, 24],
      [50, 12],
      [55, 2],
    ]);
    ink(g, lit ? 0.55 : 0.75);
    g.fill(new Path2D("M53 15C60 2 76-3 95 4 94 20 82 30 66 27 60 26 56 22 53 15Z"));
    erase(g, () =>
      line(g, 1.8, [
        [53, 15],
        [84, 10],
      ]),
    );
    const rows = [
      [5, 30],
      [6, 43],
      [5, 56],
      [4, 69],
      [3, 82],
      [1, 95],
    ];
    // Lower rows lag a little behind the stem, the way a real bunch does.
    rows.forEach(([n, y], row) => {
      const lag = Math.sin((t - row * 0.012) * TAU * 2) * swell(t, 0, 0.12, 0.7, 1) * row * 0.7;
      for (let i = 0; i < n; i++) grape(g, 50 - lag + (i - (n - 1) / 2) * 15.4, y, 8.3, lit);
    });
  },

  // AsLocals: a home. The lights come on, one by one, and the door opens: 0 to 1.
  aslocals(g, lit, t) {
    const gap = (path) =>
      erase(g, () => {
        g.lineWidth = 5;
        g.stroke(path);
      });
    const pane = (path, unlit) => {
      cut(g, path);
      ink(g, lit ? 1 - unlit : unlit);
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
    pane(new Path2D("M43 28H57V41H43Z"), 1 - ease(t, 0.09, 0.22));
    pane(new Path2D("M19 58H33V74H19Z"), 1 - ease(t, 0.22, 0.36));
    pane(new Path2D("M38 54H60V97H38Z"), 0);
    // The door hangs on its right post and swings towards you.
    const angle = ease(t, 0.27, 0.95) * 2.614,
      x = 60 - 22 * Math.cos(angle),
      near = 8 * Math.sin(angle);
    const door = new Path2D(`M60 54 ${x} ${54 - near}V${97 + near * 1.5}L60 97Z`);
    gap(door);
    cut(g, door);
    ink(g, lit ? 0.62 : 1);
    g.fill(door);
  },

  // What the shops sell: a bicycle. `t` is how far the wheels have turned.
  importer(g, _lit, t) {
    g.lineCap = g.lineJoin = "round";
    for (const x of [21, 79]) {
      ink(g, 1);
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, 64, 19, 0, 7);
      g.stroke();
      ink(g, 0.45);
      for (let a = 0; a < 6; a++) {
        const c = 17 * Math.cos(a * 0.5236 + t);
        const s = 17 * Math.sin(a * 0.5236 + t);
        line(g, 1.2, [[x - c, 64 - s], [x + c, 64 + s]]);
      }
      ink(g, 1);
      disc(g, x, 64, 2.6);
    }
    line(g, 3.6, [[21, 64], [38, 34], [68, 34], [48, 64]], true);
    line(g, 3.6, [[48, 64], [35, 26]]);
    line(g, 3.6, [[79, 64], [66, 22], [76, 20]]);
    line(g, 4.6, [[28, 25], [41, 25]]);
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
