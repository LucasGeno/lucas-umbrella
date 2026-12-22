// One small picture per project, drawn in a 100 x 100 box. Opacity is ink: 1
// prints solid, 0 prints nothing. `dark` flips the shading, so round things are
// lit from the same side on light and dark paper.
const ink = (g, amount) => { g.fillStyle = g.strokeStyle = `rgb(0 0 0 / ${amount})`; };
const cut = (g, path) => {
  g.save(); g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.fill(path); g.restore();
};
const line = (g, width, points, closed) => {
  g.lineWidth = width; g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (closed) g.closePath();
  g.stroke();
};

function grape(g, x, y, r, dark) {
  const gap = new Path2D(), ball = new Path2D();
  gap.arc(x, y, r + 1.1, 0, 7); ball.arc(x, y, r, 0, 7);
  cut(g, gap);
  const light = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
  for (const [at, amount] of dark ? [[0, 1], [0.35, 0.6], [1, 0.12]] : [[0, 0], [0.3, 0.25], [1, 1]]) light.addColorStop(at, `rgb(0 0 0 / ${amount})`);
  g.fillStyle = light; g.fill(ball);
}

export const pictures = {
  // FarmCore: a bunch of grapes under its leaf.
  farmcore(g, dark) {
    ink(g, 1); g.lineCap = "round";
    line(g, 3.4, [[52, 24], [50, 12], [55, 2]]);
    const leaf = new Path2D("M53 15C60 2 76-3 95 4 94 20 82 30 66 27 60 26 56 22 53 15Z");
    ink(g, dark ? 0.55 : 0.75); g.fill(leaf);
    g.save(); g.globalCompositeOperation = "destination-out"; line(g, 1.8, [[53, 15], [84, 10]]); g.restore();
    [[5, 30], [6, 43], [5, 56], [4, 69], [3, 82], [1, 95]].forEach(([n, y]) => {
      for (let i = 0; i < n; i++) grape(g, 50 + (i - (n - 1) / 2) * 15.4, y, 8.3, dark);
    });
  },
  // AsLocals: a home with the lights on and the door open.
  aslocals(g, dark) {
    const lit = dark ? 1 : 0, gap = (path) => {
      g.save(); g.globalCompositeOperation = "destination-out"; g.strokeStyle = "#000"; g.lineWidth = 5; g.stroke(path); g.restore();
    };
    g.lineJoin = g.lineCap = "round";
    ink(g, 1); g.fillRect(72, 6, 10, 28);
    ink(g, dark ? 0.4 : 0.32); g.fill(new Path2D("M50 18 88 51V97H12V51Z"));
    const roof = new Path2D("M50 2 99 44 92 52 50 16 8 52 1 44Z");
    gap(roof); ink(g, 1); g.fill(roof);
    for (const pane of [new Path2D("M19 58H33V74H19Z"), new Path2D("M43 28H57V41H43Z"), new Path2D("M38 54H60V97H38Z")]) {
      cut(g, pane); ink(g, lit); g.fill(pane);
    }
    const door = new Path2D("M60 54 79 50V103L60 97Z");
    gap(door); cut(g, door); ink(g, dark ? 0.62 : 1); g.fill(door);
  },
  // Supplier data: what the shops sell.
  importer(g) {
    ink(g, 1); g.lineCap = g.lineJoin = "round";
    for (const x of [21, 79]) {
      g.lineWidth = 4; g.beginPath(); g.arc(x, 64, 19, 0, 7); g.stroke();
      ink(g, 0.35); g.lineWidth = 1.2;
      for (let a = 0; a < 6; a++) line(g, 1.2, [[x - 17 * Math.cos(a * 0.5236), 64 - 17 * Math.sin(a * 0.5236)], [x + 17 * Math.cos(a * 0.5236), 64 + 17 * Math.sin(a * 0.5236)]]);
      ink(g, 1); g.beginPath(); g.arc(x, 64, 2.6, 0, 7); g.fill();
    }
    line(g, 3.6, [[21, 64], [38, 34], [68, 34], [48, 64]], true);
    line(g, 3.6, [[48, 64], [35, 26]]);
    line(g, 3.6, [[79, 64], [66, 22], [76, 20]]);
    line(g, 4.6, [[28, 25], [41, 25]]);
    g.beginPath(); g.arc(48, 64, 5, 0, 7); g.fill();
  },
  // Order baskets: a full one.
  autopilot(g) {
    g.lineCap = g.lineJoin = "round";
    ink(g, 0.55); g.fillRect(24, 24, 19, 26);
    ink(g, 1); g.fillRect(45, 14, 15, 36);
    ink(g, 0.3); g.fillRect(62, 28, 18, 22);
    ink(g, 1); g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(14, 48); g.bezierCurveTo(16, -12, 84, -12, 86, 48); g.stroke();
    const body = new Path2D("M6 46H94L84 92H16Z");
    cut(g, body); g.fill(body);
    g.save(); g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 6; i++) { const x = 22 + i * 11.2; line(g, 4.4, [[x, 60], [x + (50 - x) * 0.12, 81]]); }
    g.restore();
  },
  // The Ledger: a front page.
  ledger(g) {
    g.translate(50, 50); g.rotate(-0.09); g.translate(-50, -50);
    ink(g, 0.14); g.fillRect(16, 2, 70, 96);
    ink(g, 1); g.lineWidth = 2.4; g.strokeRect(16, 2, 70, 96);
    g.fillRect(23, 10, 56, 12);
    ink(g, 0.7); g.fillRect(23, 45, 30, 27);
    ink(g, 1);
    for (const [y, w] of [[29, 56], [36, 42]]) g.fillRect(23, y, w, 3.6);
    ink(g, 0.62);
    for (let y = 46; y < 72; y += 5.2) g.fillRect(57, y, 22, 2.4);
    for (let y = 78; y < 93; y += 5.2) { g.fillRect(23, y, 26, 2.4); g.fillRect(53, y, 26, 2.4); }
  },
  // hereloop: a place on the map, and round again.
  hereloop(g) {
    ink(g, 1); g.lineWidth = 7;
    for (const turn of [0, Math.PI]) {
      g.save(); g.translate(50, 50); g.rotate(turn);
      g.beginPath(); g.arc(0, 0, 41, -2.75, -0.42); g.stroke();
      g.beginPath(); g.moveTo(48, -2); g.lineTo(25, -13); g.lineTo(46, -29); g.closePath(); g.fill();
      g.restore();
    }
    g.fill(new Path2D("M50 76C38 60 31 53 31 43A19 19 0 0 1 69 43C69 53 62 60 50 76Z"));
    const hole = new Path2D(); hole.arc(50, 43, 7.5, 0, 7); cut(g, hole);
  },
};
