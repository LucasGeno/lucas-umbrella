// Draws the page's halftone pictures. At rest the portrait is the static SVG
// from build-portrait.py; the first time someone points at a project, a canvas
// with the same dots takes over and reprints them as a picture of it, in a wave
// from the project's title. The pictures are decoration: nothing here is needed
// to use the page.
import { pictures } from "./pictures.js";

const COLS = 104, PITCH = 10, ROW = 8.66, W = 1040, H = 1288;
const ROWS = Math.ceil((H - PITCH / 2) / ROW);
const CELLS = COLS * ROWS;
const WAVE = 0.3;  // ms of delay per unit of distance from the title
const SETTLE = 75; // ms time constant of one dot growing or shrinking

// The grid build-portrait.py prints on: odd rows sit half a dot to the right.
export const cellAt = (x, y) => Math.round((y - PITCH / 2) / ROW) * COLS + Math.floor((x - 1) / PITCH);
cellAt.centre = (i) => {
  const row = Math.floor(i / COLS);
  return [(i % COLS) * PITCH + (row % 2 ? PITCH : PITCH / 2), row * ROW + PITCH / 2];
};
const X = Float32Array.from({ length: CELLS }, (_, i) => cellAt.centre(i)[0]);
const Y = Float32Array.from({ length: CELLS }, (_, i) => cellAt.centre(i)[1]);

/** Radii per cell from the portrait SVG: each path is one dot size. */
export function readPortrait(svg) {
  const radii = new Float32Array(CELLS);
  for (const [, width, d] of svg.matchAll(/stroke-width="([\d.]+)" d="([^"]+)"/g)) {
    for (const [, x, y] of d.matchAll(/M(\d+) (\d+)/g)) radii[cellAt(x, y)] = width / 2;
  }
  return radii;
}

// With forced colours the system picks the paper, as it does for the SVG in home.css.
const isDark = () => (matchMedia("(forced-colors: active)").matches
  ? matchMedia("(prefers-color-scheme: dark)").matches
  : document.documentElement.dataset.theme === "dark");

/** Prints a picture: returns the dot radius at x, y (in the picture's own 0-100
    box) for a grid with the given pitch. Opacity in the drawing is ink. */
function print(name, pitch) {
  const SIDE = 400, MARGIN = 6, scale = SIDE / (100 + 2 * MARGIN); // some art reaches past its box
  const art = document.createElement("canvas");
  art.width = art.height = SIDE;
  const g = art.getContext("2d", { willReadFrequently: true });
  g.scale(scale, scale);
  g.translate(MARGIN, MARGIN);
  pictures[name](g, isDark());
  const px = g.getImageData(0, 0, SIDE, SIDE).data;
  return (x, y) => {
    const ax = Math.floor((x + MARGIN) * scale), ay = Math.floor((y + MARGIN) * scale);
    if (ax < 0 || ay < 0 || ax >= SIDE || ay >= SIDE) return 0;
    const ink = px[(ay * SIDE + ax) * 4 + 3] / 255;
    if (ink < 0.03) return 0;
    return ink > 0.93 ? pitch * 0.59 : Math.sqrt(ink) * pitch * 0.56; // solid ink closes the gaps
  };
}

const dot = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); };
// The resolved colour: a canvas remembers what a keyword like CanvasText meant before.
const blue = (el) => getComputedStyle(el).color;

/** A project's picture as a small square of dots, for screens without room for the field. */
export function stamp(canvas, name) {
  const SIZE = 84, STEP = 2.8, scale = Math.min(devicePixelRatio || 1, 3);
  const EDGE = 4; // room for the art that reaches past its box
  const radius = print(name, STEP), unit = (100 + 2 * EDGE) / SIZE;
  canvas.width = canvas.height = SIZE * scale;
  const c = canvas.getContext("2d");
  c.scale(scale, scale);
  c.fillStyle = blue(canvas);
  c.beginPath();
  for (let y = STEP / 2, row = 0; y < SIZE; y += STEP * 0.866, row++) {
    for (let x = row % 2 ? STEP : STEP / 2; x < SIZE; x += STEP) {
      const r = radius(x * unit - EDGE, y * unit - EDGE);
      if (r > 0.25) dot(c, x, y, r);
    }
  }
  c.fill();
}

/** The portrait that can become any project's picture and back. */
export function dotField(face, still) {
  const canvas = document.createElement("canvas");
  canvas.className = "home-face__dots";
  canvas.setAttribute("aria-hidden", "true");
  const c = canvas.getContext("2d");
  const now = new Float32Array(CELLS), delay = new Float32Array(CELLS);
  const portraits = {}, printed = {};
  let target = null, showing = "", ready = null, frame = 0, last = 0;

  const radiiFor = (name) => {
    const theme = isDark() ? "dark" : "light";
    if (!name) return portraits[theme];
    return (printed[name + theme] ??= (() => {
      const radius = print(name, PITCH);
      return Float32Array.from({ length: CELLS }, (_, i) => radius(X[i] / 9.4 - 5.3, Y[i] / 9.4 - 26));
    })());
  };

  const draw = () => {
    const width = Math.round(face.clientWidth * Math.min(devicePixelRatio || 1, 2));
    const height = Math.round((width * H) / W);
    if (canvas.width !== width || canvas.height !== height) { // a new canvas is already 300 wide
      canvas.width = width;
      canvas.height = height;
    }
    c.setTransform(width / W, 0, 0, width / W, 0, 0);
    c.clearRect(0, 0, W, H);
    c.fillStyle = blue(face);
    c.beginPath();
    for (let i = 0; i < CELLS; i++) if (now[i] > 0.3) dot(c, X[i], Y[i], now[i]);
    c.fill();
  };

  const step = (time) => {
    const dt = Math.min(32, time - last), near = 1 - Math.exp(-dt / SETTLE);
    last = time;
    let moving = false;
    for (let i = 0; i < CELLS; i++) {
      if (now[i] === target[i]) continue;
      moving = true;
      if (delay[i] > 0) { delay[i] -= dt; continue; }
      now[i] += (target[i] - now[i]) * near;
      if (Math.abs(target[i] - now[i]) < 0.05) now[i] = target[i];
    }
    draw();
    frame = moving ? requestAnimationFrame(step) : 0;
  };

  // Swap the static drawing for the canvas, once. A failed load can try again.
  const start = () => (ready ??= Promise.all(["light", "dark"].map(async (theme) => {
    const answer = await fetch(new URL(`../css/portrait-${theme}.svg`, import.meta.url));
    if (!answer.ok) throw new Error(`portrait ${answer.status}`);
    portraits[theme] = readPortrait(await answer.text());
  })).then(() => {
    target = radiiFor("");
    now.set(target);
    face.append(canvas);
    draw();
    face.classList.add("is-live");
    new ResizeObserver(draw).observe(face);
  }).catch((error) => { ready = null; throw error; }));

  return {
    /** Print a project's picture, or the portrait for "", in a wave from `from`. */
    async show(name, from) {
      showing = name;
      try { await start(); } catch { return; } // the static portrait stays
      if (showing !== name) return;
      target = radiiFor(name);
      if (still.matches) { now.set(target); draw(); return; }
      const box = face.getBoundingClientRect();
      const y = from ? ((from.top + from.height / 2 - box.top) * W) / box.width : H / 2;
      for (let i = 0; i < CELLS; i++) delay[i] = Math.hypot(X[i], Y[i] - y) * WAVE;
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    },
    /** The paper changed colour: same picture, printed for the new theme. */
    retheme() {
      if (!target) return;
      target = radiiFor(showing);
      now.set(target);
      draw();
    },
  };
}
