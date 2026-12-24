// The movement behind the sheet: dots that leave one picture and make the next.
// Every place on the grid has one dot. A change of picture swaps dots between
// places, and springs carry them there, so it can be interrupted at any moment
// without a jump. No drawing and no clock in here: test_morph.mjs runs it as is.
import { ROW } from "./print.js";

export const PITCH = 10;        // units between dots; everything below is in units
const SEEN = 0.25;              // a dot smaller than this is not printed
const SWEEP = 0.24;             // s for a change to start, from the top row to the bottom
const RING = 20;                // size of the cells used to look for a spare dot
const FAR = 7;                  // cells to look through before giving up

/** @param {number} cols dots across; the sheet is square */
export function morph(cols, random = Math.random) {
  const side = cols * PITCH, places = [];
  for (let row = 0, y = PITCH / 2; y < side; row++, y += PITCH * ROW) {
    for (let x = row % 2 ? PITCH : PITCH / 2; x < side; x += PITCH) places.push([x, y]);
  }
  const n = places.length, cells = Math.ceil(side / RING);
  const px = Float32Array.from(places, (p) => p[0]), py = Float32Array.from(places, (p) => p[1]);
  const floats = () => new Float32Array(n);
  const x = px.slice(), y = py.slice(), r = floats();    // where each dot is, and its size
  const vx = floats(), vy = floats(), vr = floats();
  const tx = px.slice(), ty = py.slice(), tr = floats(); // where it is going
  const start = floats();                                // when it leaves; 0 once it has
  const pull = Float32Array.from(x, () => 12.5 + random() * 5); // no two springs alike
  const home = Uint32Array.from(x, (_, i) => i), dotAt = home.slice(); // dot to place, place to dot
  let want = floats(), clock = 0;

  const cell = (v) => Math.min(cells - 1, Math.max(0, Math.floor(v / RING)));

  // Gives each empty place the picture needs a spare dot from somewhere near.
  const share = () => {
    const spare = Array.from({ length: cells * cells }, () => []), empty = [];
    for (let i = 0; i < n; i++) {
      const wanted = want[home[i]] > 0;
      if (r[i] > SEEN) { if (!wanted) spare[cell(y[i]) * cells + cell(x[i])].push(i); }
      else if (wanted) empty.push(home[i]);
    }
    for (let i = empty.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [empty[i], empty[j]] = [empty[j], empty[i]];
    }
    for (const place of empty) {
      // Look a little to one side: with a dot from next door nothing would seem to move.
      const turn = random() * 6.283, out = 30 + random() * 90;
      const cx = cell(px[place] + Math.cos(turn) * out), cy = cell(py[place] + Math.sin(turn) * out);
      let got;
      for (let ring = 0; ring <= FAR && got === undefined; ring++) {
        for (let b = Math.max(0, cy - ring); b <= Math.min(cells - 1, cy + ring) && got === undefined; b++) {
          const edge = Math.abs(b - cy) === ring || !ring;
          for (let a = cx - ring; a <= cx + ring && got === undefined; a += edge ? 1 : 2 * ring) {
            if (a >= 0 && a < cells) got = spare[b * cells + a].pop();
          }
        }
      }
      if (got === undefined) continue;
      const other = dotAt[place], left = home[got];
      home[got] = place; dotAt[place] = got;
      home[other] = left; dotAt[left] = other;
    }
  };

  // One dot leaves for its place, or, with no place in the picture, shrinks on the way in.
  const leave = (i) => {
    const place = home[i];
    start[i] = 0;
    tr[i] = want[place];
    tx[i] = tr[i] ? px[place] : px[place] + (side / 2 - px[place]) * 0.16;
    ty[i] = tr[i] ? py[place] : py[place] + (side / 2 - py[place]) * 0.16;
  };

  return {
    n, side, px, py, x, y, r,
    /** Be a picture at once. `sizes` holds a radius for each place. */
    put(sizes) {
      want = sizes;
      for (let i = 0; i < n; i++) leave(i);
      this.settle();
    },
    /** Set off for a picture, from wherever the dots are now. */
    go(sizes) {
      want = sizes;
      share();
      for (let i = 0; i < n; i++) {
        const place = home[i];
        if (r[i] <= SEEN) { // nobody sees it, so it may start from above its place
          x[i] = tx[i] = px[place] + (random() - 0.5) * 60;
          y[i] = ty[i] = py[place] - random() * 50;
          r[i] = tr[i] = vx[i] = vy[i] = vr[i] = 0;
        }
        start[i] = clock + 1e-4 + (py[place] / side) * SWEEP + (pull[i] - 12.5) * 0.014;
      }
    },
    /** Move on by `dt` seconds. False once every dot is where it is going. */
    step(dt) {
      clock += dt;
      let busy = false;
      for (let i = 0; i < n; i++) {
        if (start[i]) { busy = true; if (clock >= start[i]) leave(i); }
        if (r[i] === 0 && tr[i] === 0) continue;
        const w = pull[i], k = w * w, c = 1.6 * w, s = w * 1.1;
        vx[i] += (k * (tx[i] - x[i]) - c * vx[i]) * dt; x[i] += vx[i] * dt;
        vy[i] += (k * (ty[i] - y[i]) - c * vy[i]) * dt; y[i] += vy[i] * dt;
        vr[i] += (s * s * (tr[i] - r[i]) - 1.8 * s * vr[i]) * dt; r[i] += vr[i] * dt;
        if (r[i] < 0.05 && !tr[i]) r[i] = vr[i] = 0;
        busy ||= Math.abs(tx[i] - x[i]) + Math.abs(ty[i] - y[i]) > 0.15 || Math.abs(vx[i]) + Math.abs(vy[i]) > 3 || Math.abs(tr[i] - r[i]) > 0.06;
      }
      if (!busy) this.settle();
      return busy;
    },
    /** Every dot exactly on its place, still. */
    settle() {
      for (let i = 0; i < n; i++) {
        x[i] = tx[i]; y[i] = ty[i]; r[i] = tr[i];
        vx[i] = vy[i] = vr[i] = 0;
      }
      clock = 0;
    },
  };
}
