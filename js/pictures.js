// One small picture per project, drawn in a 100 x 100 box. Opacity is ink: 1
// prints solid, 0 prints nothing. `dark` flips the shading, so round things are
// lit from the same side on light and dark paper. `t` runs from 0 to 1 over one
// loop; at both ends the picture is at rest.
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
/** 0 to 1 over a-b, speeding up: something dropped. */
const fall = (t, a, b) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x;
};

function grape(g, x, y, r, dark) {
  const gap = new Path2D();
  const ball = new Path2D();
  gap.arc(x, y, r + 1.1, 0, 7);
  ball.arc(x, y, r, 0, 7);
  cut(g, gap);
  const light = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
  const stops = dark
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
  // A bunch of grapes under its leaf. It swings on its stem, twice.
  farmcore(g, dark, t) {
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
    ink(g, dark ? 0.55 : 0.75);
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
      for (let i = 0; i < n; i++) grape(g, 50 - lag + (i - (n - 1) / 2) * 15.4, y, 8.3, dark);
    });
  },

  // AsLocals: a home. Someone comes out, shuts the door and puts out the lights;
  // then the lights come back on, one by one, and the door opens again.
  aslocals(g, dark, t) {
    const night = (on, off) => swell(t, off, off + 0.06, on, on + 0.06);
    const gap = (path) =>
      erase(g, () => {
        g.lineWidth = 5;
        g.stroke(path);
      });
    const pane = (path, unlit) => {
      cut(g, path);
      ink(g, dark ? 1 - unlit : unlit);
      g.fill(path);
    };
    g.lineJoin = g.lineCap = "round";
    ink(g, 1);
    g.fillRect(72, 6, 10, 28);
    ink(g, dark ? 0.4 : 0.32);
    g.fill(new Path2D("M50 18 88 51V97H12V51Z"));
    const roof = new Path2D("M50 2 99 44 92 52 50 16 8 52 1 44Z");
    gap(roof);
    ink(g, 1);
    g.fill(roof);
    pane(new Path2D("M19 58H33V74H19Z"), night(0.4, 0.22));
    pane(new Path2D("M43 28H57V41H43Z"), night(0.34, 0.26));
    pane(new Path2D("M38 54H60V97H38Z"), 0);
    // The door hangs on its right post and swings towards you.
    const open = 1 - swell(t, 0.03, 0.2, 0.42, 0.72);
    const angle = open * 2.614,
      x = 60 - 22 * Math.cos(angle),
      near = 8 * Math.sin(angle);
    const door = new Path2D(`M60 54 ${x} ${54 - near}V${97 + near * 1.5}L60 97Z`);
    gap(door);
    cut(g, door);
    ink(g, dark ? 0.62 : 1);
    g.fill(door);
  },

  // What the shops sell: a bicycle. The wheels turn and the road goes by.
  importer(g, _dark, t) {
    const turn = (ease(t, 0, 1) * 8 * Math.PI) / 6; // spokes repeat every 30 degrees
    ink(g, 1);
    g.lineCap = g.lineJoin = "round";
    for (const x of [21, 79]) {
      ink(g, 1);
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, 64, 19, 0, 7);
      g.stroke();
      ink(g, 0.35);
      for (let a = 0; a < 6; a++) {
        const c = 17 * Math.cos(a * 0.5236 + turn);
        const s = 17 * Math.sin(a * 0.5236 + turn);
        line(g, 1.2, [
          [x - c, 64 - s],
          [x + c, 64 + s],
        ]);
      }
      ink(g, 1);
      disc(g, x, 64, 2.6);
    }
    line(
      g,
      3.6,
      [
        [21, 64],
        [38, 34],
        [68, 34],
        [48, 64],
      ],
      true,
    );
    line(g, 3.6, [
      [48, 64],
      [35, 26],
    ]);
    line(g, 3.6, [
      [79, 64],
      [66, 22],
      [76, 20],
    ]);
    line(g, 4.6, [
      [28, 25],
      [41, 25],
    ]);
    disc(g, 48, 64, 5);
    const road = swell(t, 0.02, 0.2, 0.75, 0.98);
    if (road > 0) {
      ink(g, road * 0.8);
      const by = ease(t, 0, 1) * 150;
      for (let i = 0; i < 8; i++) {
        const x = i * 30 - by;
        if (x > -20 && x < 100)
          line(g, 3, [
            [Math.max(2, x), 94],
            [Math.min(98, x + 13), 94],
          ]);
      }
    }
  },

  // A full order basket. Its goods sink out of sight and fresh ones drop in.
  autopilot(g, _dark, t) {
    g.lineCap = g.lineJoin = "round";
    const goods = [
      [24, 24, 19, 26, 0.55],
      [45, 14, 15, 36, 1],
      [62, 28, 18, 22, 0.3],
    ];
    g.save();
    g.beginPath();
    g.rect(-6, -6, 112, 58); // nothing shows through the basket's slots
    g.clip();
    goods.forEach(([x, y, w, h, amount], i) => {
      const down = 0.04 + i * 0.05;
      const drop = 0.36 + i * 0.14;
      const land = fall(t, drop, drop + 0.13);
      const hop = Math.sin(ease(t, drop + 0.13, drop + 0.25) * Math.PI) * -4;
      const dy = t < drop ? ease(t, down, down + 0.18) * 44 : (1 - land) * -70 + hop;
      ink(g, amount);
      g.fillRect(x, y + dy, w, h);
    });
    g.restore();
    ink(g, 1);
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(14, 48);
    g.bezierCurveTo(16, -12, 84, -12, 86, 48);
    g.stroke();
    const body = new Path2D("M6 46H94L84 92H16Z");
    cut(g, body);
    g.fill(body);
    erase(g, () => {
      for (let i = 0; i < 6; i++) {
        const x = 22 + i * 11.2;
        line(g, 4.4, [
          [x, 60],
          [x + (50 - x) * 0.12, 81],
        ]);
      }
    });
  },

  // The Ledger: a front page. Yesterday's lines clear and today's are set.
  ledger(g, _dark, t) {
    g.translate(50, 50);
    g.rotate(-0.09);
    g.translate(-50, -50);
    ink(g, 0.14);
    g.fillRect(16, 2, 70, 96);
    ink(g, 1);
    g.lineWidth = 2.4;
    g.strokeRect(16, 2, 70, 96);
    g.fillRect(23, 10, 56, 12);
    // Each piece clears to the right, then is set from the left, in reading order.
    const set = (order, x, y, w, h) => {
      const gone = ease(t, 0.02 + order * 0.012, 0.16 + order * 0.012);
      const back = ease(t, 0.3 + order * 0.036, 0.42 + order * 0.036);
      if (back > 0) g.fillRect(x, y, w * back, h);
      else if (gone < 1) g.fillRect(x + w * gone, y, w * (1 - gone), h);
    };
    ink(g, 1);
    set(0, 23, 29, 56, 3.6);
    set(1, 23, 36, 42, 3.6);
    ink(g, 0.7);
    set(2, 23, 45, 30, 27);
    ink(g, 0.62);
    let order = 3;
    for (let y = 46; y < 72; y += 5.2) set(order++, 57, y, 22, 2.4);
    for (let y = 78; y < 93; y += 5.2) {
      set(order, 23, y, 26, 2.4);
      set(order++ + 2, 53, y, 26, 2.4);
    }
  },

  // hereloop: a place on the map, and round again. The arrows make half a turn,
  // which puts each where the other was.
  hereloop(g, _dark, t) {
    ink(g, 1);
    g.lineWidth = 7;
    const round = ease(t, 0.05, 0.85) * Math.PI;
    for (const turn of [0, Math.PI]) {
      g.save();
      g.translate(50, 50);
      g.rotate(turn + round);
      g.beginPath();
      g.arc(0, 0, 41, -2.75, -0.42);
      g.stroke();
      g.beginPath();
      g.moveTo(48, -2);
      g.lineTo(25, -13);
      g.lineTo(46, -29);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.translate(0, -5 * Math.sin(ease(t, 0.78, 0.98) * Math.PI));
    g.fill(new Path2D("M50 76C38 60 31 53 31 43A19 19 0 0 1 69 43C69 53 62 60 50 76Z"));
    const hole = new Path2D();
    hole.arc(50, 43, 7.5, 0, 7);
    cut(g, hole);
  },
};
