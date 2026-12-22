// Prints the project pictures as halftone dots, and plays them. The pictures are
// decoration: nothing here is needed to use the page.
import { pictures } from "./pictures.js";

const STEP = 2.8;        // px between dots
const EDGE = 4;          // room for the art that reaches past its 100 x 100 box
const LOOP = 3200;       // ms for one loop
const FRAME = 1000 / 24; // ms between prints; dots need no more
const HURRY = 5;         // how much faster a loop ends once another picture starts

// With forced colours the system picks the paper, as it does for the portrait in home.css.
const isDark = () => (matchMedia("(forced-colors: active)").matches
  ? matchMedia("(prefers-color-scheme: dark)").matches
  : document.documentElement.dataset.theme === "dark");

// Each drawing is made here first, wiped between prints, then read back as ink.
const SIDE = 216, SCALE = SIDE / (100 + 2 * EDGE);
let sheet = null;
function draw(name, t) {
  if (!sheet) {
    const paper = document.createElement("canvas");
    paper.width = paper.height = SIDE;
    sheet = paper.getContext("2d", { willReadFrequently: true });
  }
  sheet.clearRect(0, 0, SIDE, SIDE);
  sheet.save();
  sheet.scale(SCALE, SCALE);
  sheet.translate(EDGE, EDGE);
  pictures[name](sheet, isDark(), t);
  sheet.restore();
  return sheet.getImageData(0, 0, SIDE, SIDE).data;
}

/** Prints picture `name` at moment `t` of its loop (0 is at rest) to fill the canvas. */
function print(canvas, name, t = 0) {
  const size = canvas.clientWidth;
  if (!size) return;
  const px = draw(name, t), unit = SIDE / size, density = Math.min(devicePixelRatio || 1, 3);
  const side = Math.round(size * density);
  if (canvas.width !== side || canvas.height !== side) canvas.width = canvas.height = side;
  const c = canvas.getContext("2d");
  c.setTransform(density, 0, 0, density, 0, 0);
  c.clearRect(0, 0, size, size);
  // The resolved colour: a canvas remembers what a keyword like CanvasText meant before.
  c.fillStyle = getComputedStyle(canvas).color;
  c.beginPath();
  for (let y = STEP / 2, row = 0; y < size; y += STEP * 0.866, row++) {
    for (let x = row % 2 ? STEP : STEP / 2; x < size; x += STEP) {
      const ink = px[(Math.floor(y * unit) * SIDE + Math.floor(x * unit)) * 4 + 3] / 255;
      const r = ink > 0.93 ? STEP * 0.59 : Math.sqrt(ink) * STEP * 0.56; // solid ink closes the gaps
      if (r > 0.25) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); }
    }
  }
  c.fill();
}

/** A project's picture. It rests on the still, and every loop ends there. */
export function picture(canvas, name) {
  let frame = 0, at = 0, loops = 0, rate = 1, last = 0, printed = 0;
  const step = (time) => {
    at += (Math.min(100, Math.max(0, time - last)) / LOOP) * rate;
    last = time;
    if (at >= loops) { frame = 0; print(canvas, name); return; }
    if (time - printed >= FRAME - 2) { printed = time; print(canvas, name, at % 1); }
    frame = requestAnimationFrame(step);
  };
  return {
    /** Print again after the size or the colours changed. */
    refresh() { print(canvas, name, frame ? at % 1 : 0); },
    play(times) {
      rate = 1;
      if (frame) { loops = Math.ceil(at) - 1 + times; return; }
      at = printed = 0; loops = times; last = performance.now();
      frame = requestAnimationFrame(step);
    },
    /** Finish the loop it is in; quickly when another picture is about to move. */
    stop(hurry) { loops = Math.ceil(at); if (hurry) rate = HURRY; },
    /** Back to the still at once. */
    halt() { cancelAnimationFrame(frame); frame = 0; print(canvas, name); },
  };
}
