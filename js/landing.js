// The landing page's pictures. In the bands, how far the page is scrolled decides
// what they show, both ways, until a hand plays with them. The sheet beside "More
// things I've built" rearranges its dots into whichever of those projects the reader
// is on. Pictures are decoration: nothing here is needed to use the page.
import { canPrint, dented, inkOf, makeScreen, SIDE, SIZE } from "./print.js";
import { hand } from "./play.js";
import { makeSheet } from "./sheet.js";
import { toys } from "./toys.js";

// Some privacy modes falsify what a canvas holds. The page is then as it is without
// this file: no pictures, rather than slabs of noise.
const root = document.documentElement;
if (!canPrint()) {
  root.classList.add("no-pictures");
  throw new Error("This browser hides what a canvas holds, so there are no pictures.");
}

const still = matchMedia("(prefers-reduced-motion: reduce)");
const forced = matchMedia("(forced-colors: active)"), night = matchMedia("(prefers-color-scheme: dark)");
const clamp = (x) => Math.min(1, Math.max(0, x));

// Pale ink on blue prints the lights: always in a blue band, and everywhere in
// the dark theme. With forced colours the system picks the paper.
const isLit = (el) => (forced.matches ? night.matches : root.dataset.theme === "dark" || !!el.closest(".flip"));

// ---- the pointer makes a dent in the dots, which springs back ----
const STIFFNESS = 150, DAMPING = 11;
const newDent = () => ({ x: 0, y: 0, r: 1, k: 0, speed: 0, want: 0 });
const spring = (d, dt) => {
  for (let i = 0; i < 2; i++) {
    d.speed += (STIFFNESS * (d.want - d.k) - DAMPING * d.speed) * (dt / 2);
    d.k += d.speed * (dt / 2);
  }
  if (Math.abs(d.want - d.k) > 0.002 || Math.abs(d.speed) > 0.01) return true;
  d.k = d.want; d.speed = 0;
  return false;
};
const surfaces = []; // {dent, draw}
let frame = 0, last = 0;
const tick = (now) => {
  const gap = Math.max(0, now - last) / 1000, dt = Math.min(0.032, gap);
  last = now;
  let moving = false;
  for (const { dent, draw } of surfaces) {
    if (dent.k === dent.want && !dent.speed && !dent.moved) continue;
    moving = spring(dent, dt) || moving;
    dent.moved = false;
    draw();
  }
  for (const { seen, toy } of bands) if (seen && toy.awake) {
    moving = toy.step(gap) || moving;
    ask();
  }
  frame = moving ? requestAnimationFrame(tick) : 0;
};
const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
const feel = (area, canvas, dent, draw, busy = () => false) => {
  surfaces.push({ dent, draw });
  area.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || still.matches) return;
    if (busy()) { dent.want = 0; return wake(); }
    const box = canvas.getBoundingClientRect();
    Object.assign(dent, { x: e.clientX - box.left, y: e.clientY - box.top, r: box.height * 0.075, want: 1, moved: true });
    wake();
  }, { passive: true });
  area.addEventListener("pointerleave", () => { dent.want = 0; wake(); });
};

// ---- the bands ----
const PRINT = 1000 / 24;       // ms from one print of a band to the next, at least
const ACROSS = 84;             // dots across a picture
const bands = [...document.querySelectorAll(".art")].map((el) => {
  const canvas = document.createElement("canvas");
  el.append(canvas);
  const name = el.dataset.picture, band = el.closest(".band"), toy = toys[name]();
  const art = { el, canvas, band, name, toy, room: toys[name].room ?? 0, seen: false, key: "", dent: newDent() };
  // No dent while something is held or rides by.
  const busy = () => art.hand.held || toy.away;
  art.hand = hand(el, toy, {
    // A point in the drawing's own box, where it stands when nothing has rolled.
    at: (e) => {
      const box = band.getBoundingClientRect(), unit = 108 / art.size;
      return { x: (e.clientX - box.left - art.left) * unit - 4, y: (e.clientY - box.top - art.offset) * unit - 4 };
    },
    still: () => still.matches,
    wake() {
      if (busy()) art.dent.want = 0;
      ask(); wake();
    },
  });
  feel(band, canvas, art.dent, ask, busy);
  return art;
});
/** Measures a band, only when the layout changes: scrolling only does sums. True if that
 *  left its canvas empty, so that it must be printed even out of sight. */
const measure = (art) => {
  const box = art.band.getBoundingClientRect();
  art.top = box.top + scrollY; art.height = box.height; art.key = ""; art.upper = false; art.clipped = false; art.bikeFull = false;
  art.size = art.el.clientWidth; art.offset = art.el.offsetTop; art.left = art.el.offsetLeft;
  if (art.room) { // the canvas is wider than its box, towards the middle of the band
    art.after = art.left + art.size / 2 < box.width / 2;
    art.canvas.style.left = art.after ? "0" : `${-100 * art.room}%`;
    art.canvas.style.width = `${100 * (1 + art.room)}%`;
  }
  if (art.name === "importer") art.toy.fit((box.width + art.size) / art.size, art.left / art.size);
  if (!art.size) return false;
  // The dots that lie in the band: the rest of the picture is cut off by its edges.
  const { canvas, size, room, offset, height } = art, step = size / ACROSS;
  const now = [size, art.after, offset, height, devicePixelRatio, getComputedStyle(canvas).color].join();
  if (now === art.fits) return false;
  art.fits = now;
  const screen = art.screen = makeScreen(canvas, size * (1 + room), size, Math.max(0, -offset - step), step, Math.min(size, height - offset + step));
  // Precompute where each dot samples the sheet canvas, and each row's sheet y.
  const more = Math.round(room * SIDE), widePx = SIDE + more, leftPx = art.after ? 0 : more;
  const leftCss = art.after ? 0 : room * size, wideCss = size * (1 + room), { xs, ys, cols, rows } = screen;
  const sx = new Int16Array(xs.length).fill(-1), off = new Int32Array(xs.length).fill(-1);
  const rowY = new Int16Array(rows), upperIdx = [], upperOff = [];
  for (let r = 0; r < rows; r++) rowY[r] = Math.floor((ys[r * cols] / size) * SIDE);
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i], y = ys[i];
    if (x > 0 && x < wideCss && y < size) {
      const fx = leftPx + Math.floor(((x - leftCss) / size) * SIDE), fy = Math.floor((y / size) * SIDE);
      sx[i] = fx;
      off[i] = (fy * widePx + fx) * 4 + 3;
      if (fy < 186 && fx >= leftPx && fx < leftPx + SIDE) {
        upperIdx.push(i);
        upperOff.push((fy * SIDE + (fx - leftPx)) * 4 + 3);
      }
    }
  }
  art.map = { sx, off, rowY, leftPx, widePx, upperIdx: Int32Array.from(upperIdx), upperOff: Int32Array.from(upperOff) };
  return true;
};
/** What the scroll says a band's picture should show. Below the window it waits
 *  finished, so a jump or a full-page capture never finds it half made. */
const scrolled = ({ name, top, height }) => {
  const view = innerHeight, y = top - scrollY, done = still.matches || y > view;
  return {
    grown: 1, // bands appear full from the start; scrolling never swells every dot
    t: toys[name].scrolled?.({ done, y, top, view, height, clamp }) ?? 0,
  };
};
/** Moves the bicycle. That costs next to nothing, so it happens on every frame. */
const place = ({ el, name, size, toy }, t) => {
  if (name !== "importer") return;
  toy.base = t;
  el.style.transform = `translate3d(${(toy.shift(t) * size).toFixed(1)}px,0,0)`;
};
/** Prints a band's picture if it is due to change. True if it did. */
function show(art, hidden = false) {
  if (!art.size || !(art.seen || hidden)) return false;
  const { name, size, dent, toy, room, screen, map } = art, { grown, t } = scrolled(art);
  place(art, t);
  const dentNow = dent.k >= 0.01;
  // Visible vertical slice of this picture in sheet pixels (with a 32 px CSS lookahead).
  let vy0 = 0, vy1 = SIDE;
  if (!hidden && !dentNow) {
    const top = art.top + art.offset - scrollY;
    const a = Math.max(0, Math.floor(((-32 - top) / size) * SIDE));
    const b = Math.min(SIDE, Math.ceil(((innerHeight + 32 - top) / size) * SIDE));
    if (b > a) { vy0 = a; vy1 = b; }
  }
  const key = [toy.key(t), grown.toFixed(3), dent.k > 0.01 && [dent.x | 0, dent.y | 0, dent.k.toFixed(2)]].join();
  const uncovered = art.clipped && (vy0 < art.visY0 || vy1 > art.visY1);
  if (key === art.key && !uncovered) return false;
  art.key = key;

  const pose = toy.pose(t);
  // While the basket stands still and parts stay above its front, only the upper box can change.
  const upperNow = grown === 1 && !dentNow && !!toy.upper?.(pose);
  const useUpper = !hidden && art.upper && upperNow && !uncovered;
  // Once the full bicycle is printed, only its wheel band (sheet y = 144..268) changes as spokes turn.
  const bikeWheelsOnly = name === "importer" && grown === 1 && !dentNow && !hidden && art.bikeFull && !uncovered;
  let clip = null, uy0 = 0, uy1 = 186, by0 = 144, by1 = 268;
  if (useUpper) {
    uy0 = Math.min(186, vy0); uy1 = Math.min(186, vy1);
    clip = uy1 > uy0 ? { x: map.leftPx, y: uy0, w: SIDE, h: uy1 - uy0 } : { x: map.leftPx, y: 0, w: SIDE, h: 1 };
  } else if (bikeWheelsOnly) {
    by0 = Math.max(144, vy0); by1 = Math.min(268, vy1);
    clip = by1 > by0 ? { x: 0, y: by0, w: map.widePx, h: by1 - by0 } : { x: 0, y: 144, w: map.widePx, h: 1 };
  } else if (!hidden && !dentNow && (vy0 > 0 || vy1 < SIDE)) {
    clip = { x: 0, y: vy0, w: map.widePx, h: vy1 - vy0 };
  }
  art.upper = useUpper || (upperNow && (!clip || (vy0 <= 0 && vy1 >= SIDE)));
  art.clipped = useUpper ? (uy0 > 0 || uy1 < 186) : bikeWheelsOnly ? (by0 > 144 || by1 < 268) : !!clip;
  if (name === "importer" && grown === 1 && !dentNow && !art.clipped) art.bikeFull = true;
  if (art.clipped) {
    art.visY0 = useUpper ? uy0 : bikeWheelsOnly ? (by0 > 144 ? by0 : 0) : vy0;
    art.visY1 = useUpper ? (uy1 < 186 ? uy1 : SIDE) : bikeWheelsOnly ? (by1 < 268 ? by1 : SIDE) : vy1;
  }

  const { px } = inkOf(name, isLit(art.el), pose, room, art.after, clip);
  const { sx, off, rowY, upperIdx, upperOff } = map, { xs, ys, cols, rows } = screen;
  if (useUpper && clip.y === 0 && clip.h === 186) {
    for (let k = 0; k < upperIdx.length; k++) screen.set(upperIdx[k], px[upperOff[k]]);
  } else if (useUpper) {
    const uy0 = clip.y, uy1 = clip.y + clip.h, rw = clip.w;
    for (let r = 0; r < rows; r++) {
      const fy = rowY[r];
      if (fy < uy0 || fy >= uy1) continue;
      const base = r * cols, rowOff = (fy - uy0) * rw;
      for (let i = base, end = base + cols; i < end; i++) {
        const fx = sx[i] - map.leftPx;
        if (fx >= 0 && fx < SIDE) screen.set(i, px[(rowOff + fx) * 4 + 3]);
      }
    }
  } else if (grown === 1 && !dentNow && !clip) {
    for (let i = 0; i < off.length; i++) screen.set(i, off[i] < 0 ? 0 : px[off[i]]);
  } else {
    const ry0 = clip ? clip.y : 0, ry1 = clip ? clip.y + clip.h : SIDE, rw = clip ? clip.w : map.widePx;
    const reach = dent.r * 2.25;
    for (let r = 0; r < rows; r++) {
      const fy = rowY[r];
      if (fy < ry0 || fy >= ry1) continue;
      const base = r * cols, rowOff = (fy - ry0) * rw;
      if (grown === 1 && !dentNow) {
        for (let i = base, end = base + cols; i < end; i++) {
          const fx = sx[i];
          screen.set(i, fx < 0 ? 0 : px[(rowOff + fx) * 4 + 3]);
        }
        continue;
      }
      const y = ys[base], p = clamp(grown * 1.7 - (y / size) * 0.7), swell = p * p * (3 - 2 * p);
      const nearDent = dentNow && Math.abs(y - dent.y) < reach;
      for (let i = base, end = base + cols; i < end; i++) {
        const fx = sx[i], alpha = fx < 0 ? 0 : px[(rowOff + fx) * 4 + 3];
        const rad = SIZE[alpha];
        if (!rad) { screen.set(i, 0); continue; }
        screen.dot(i, (0.12 + (rad - 0.12) * swell) * (nearDent ? dented(dent, xs[i], y) : 1));
      }
    }
  }
  screen.show();
  return true;
}
const rest = (art) => { art.hand.drop(); art.toy.settle(); };
const near = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const art = bands.find((a) => a.band === e.target);
    art.seen = e.isIntersecting;
    if (!art.seen) rest(art); // nobody sees the end of it
    show(art);
  }
}, { rootMargin: "80px 0px" });

// ---- the sheet ----
const holder = document.querySelector(".sheet"), strip = holder.parentElement;
const canvas = holder.appendChild(document.createElement("canvas"));
const items = [...document.querySelectorAll(".more [data-picture]")];
const dent = newDent();
const sheet = makeSheet(canvas, { lit: () => isLit(holder), dent });
feel(holder, canvas, dent, () => sheet.redraw());
let mouse = null, pointed = null, focused = null, current = null, inView = false, timer = 0;

// The project at the reading line. Pinned above the list, as on phones, the sheet
// takes up the top of the window and the line moves down with it.
const reading = () => {
  const above = getComputedStyle(strip).position === "sticky" ? Math.max(0, strip.getBoundingClientRect().bottom) : 0;
  const line = above + (innerHeight - above) * (above ? 0.28 : 0.5);
  return items.findLast((item) => item.getBoundingClientRect().top <= line) ?? items[0];
};
// What the reader points at, or else tabbed to, or else is reading.
const look = () => {
  const item = pointed || focused || reading();
  if (item !== current) {
    current?.classList.remove("is-on");
    item.classList.add("is-on");
    current = item;
  }
  const name = item.dataset.picture;
  if (name !== sheet.name) sheet[inView && !still.matches ? "show" : "put"](name);
};
// Waiting a little means crossing the list on the way elsewhere changes nothing.
const soon = (ms) => { clearTimeout(timer); timer = setTimeout(() => { pointed = over; look(); }, ms); };
new IntersectionObserver(([e]) => { inView = e.isIntersecting; }).observe(canvas);
strip.addEventListener("transitionend", look); // on phones the bar moved the strip, and the reading line with it
let over = null; // under the mouse now; it counts as pointed at after the wait
document.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || (mouse?.x === e.clientX && mouse.y === e.clientY)) return;
  mouse = { x: e.clientX, y: e.clientY };
  const item = e.target.closest?.(".more [data-picture]") ?? null;
  if (item === over) return;
  over = item;
  focused = null;
  soon(item ? 90 : 220);
}, { passive: true });
root.addEventListener("pointerleave", () => { over = null; soon(220); });
document.addEventListener("focusin", (e) => {
  if (!e.target.matches(":focus-visible")) return;
  pointed = over = null;
  focused = e.target.closest(".more [data-picture]");
  soon(0);
});
document.addEventListener("focusout", () => { focused = null; soon(120); });

// ---- the forest: loaded and drawn only when the reader comes near it ----
const woods = document.querySelector(".forest");
let forest = null;
const ahead = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return;
  ahead.disconnect();
  import("./forest.js")
    .then(({ makeForest }) => { forest = makeForest(woods, { lit: () => isLit(woods), still, pace: PRINT }); })
    .catch(() => woods.classList.add("no-pictures")); // close the room kept for it
}, { rootMargin: "40% 0px" });

// ---- scrolling ----
// A print costs more than a frame on a slow machine, so there are at most 24 a
// second, one band at a time. The page itself scrolls freely in between.
let due = 0, printed = 0, next = 0, lookTimer = 0;
function catchUp(now) {
  due = 0;
  for (const art of bands) if (art.seen && art.size) place(art, scrolled(art).t);
  if (now - printed >= PRINT - 2) {
    const turn = bands.findIndex((_, i) => show(bands[(next + i) % bands.length]));
    if (turn < 0) return; // every band shows what it should
    printed = now;
    next = (next + turn + 1) % bands.length;
  }
  due = requestAnimationFrame(catchUp);
}
function ask() { due ||= requestAnimationFrame(catchUp); }
let from = scrollY;
addEventListener("scroll", () => {
  ask();
  const px = scrollY - from;
  from = scrollY;
  // Only bands actually in the window react to scrolling, not one waiting below the edge.
  if (!still.matches) for (const art of bands) {
    if (art.seen && art.toy.scroll && art.top - scrollY < innerHeight && art.top + art.height - scrollY > 0) {
      art.toy.scroll(px); wake();
    }
  }
  // While the page scrolls, only the reading line chooses: projects that pass under
  // a mouse lying still are not pointed at. It counts again once it moves.
  pointed = null;
  over = undefined;
  // Wait until scrolling pauses before starting a sheet morph so it never competes with scroll frames.
  clearTimeout(lookTimer);
  lookTimer = setTimeout(() => { lookTimer = 0; look(); }, 140);
}, { passive: true });
for (const type of ["wheel", "touchmove"]) addEventListener(type, () => { focused = null; }, { passive: true });

// ---- anything that changes the print itself ----
const layout = () => { for (const art of bands) { art.hand.drop(); show(art, measure(art)); } };
const reprintSheet = () => sheet.refresh(sheet.name ?? items[0].dataset.picture);
const reprint = () => { layout(); for (const art of bands) show(art, true); reprintSheet(); forest?.refresh(); };
new ResizeObserver(layout).observe(document.body);
addEventListener("resize", layout); // a taller window moves what scrolling shows
// Only its own size reprints the sheet: a phone's toolbar must not cut a change short.
new ResizeObserver(reprintSheet).observe(canvas);
document.addEventListener("recolour", reprint);
forced.addEventListener("change", reprint);
still.addEventListener("change", () => {
  for (const s of surfaces) Object.assign(s.dent, { k: 0, speed: 0, want: 0 });
  bands.forEach(rest);
  reprint();
});
// Zoom, or a window moved to another screen, changes how sharp a print must be.
const watch = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", () => { reprint(); watch(); }, { once: true });
watch();
reprint();
look();
for (const art of bands) near.observe(art.band);
// In the first window the basket is empty at first, and its wheel drops in as the name settles.
setTimeout(() => {
  if (still.matches) return;
  for (const { seen, toy } of bands) if (seen && toy.scroll) toy.scroll(0);
  ask(); wake();
}, Math.max(0, toys.basket.arrives - performance.now()) + 20);
if (woods) ahead.observe(woods); // a cached page may still be without it
