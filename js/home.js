// Behaviour shared by the landing page and the error pages: the theme button and
// the wordmark. The landing page also gets its pictures. Every page works without it.
const root = document.documentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)");
let redraw = () => {}, repoint = () => {};

// ---- theme: the device's, until a press of the button saves a choice under
// "theme", the key /tech, /news and the admin app share ----
const toggle = document.getElementById("toggle");
const themeColor = document.querySelector('meta[name="theme-color"]');
const showTheme = () => {
  toggle.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
  themeColor.content = getComputedStyle(root).getPropertyValue("--plaque-paper").trim();
};
const wear = (theme) => {
  root.dataset.theme = theme;
  showTheme();
  redraw();
};
let chosen = false; // for when the choice cannot be saved
const flip = () => {
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  chosen = true;
  try { localStorage.setItem("theme", theme); } catch (e) {}
  wear(theme);
};
const device = matchMedia("(prefers-color-scheme: dark)");
device.addEventListener("change", () => {
  try { chosen ||= /^(dark|light)$/.test(localStorage.getItem("theme")); } catch (e) {}
  if (!chosen) wear(device.matches ? "dark" : "light");
  else redraw(); // forced colours follow the device whatever was chosen
});
// The new paper spreads from the button. A press during that waits for it to end:
// interrupting a transition crashed the renderer in a Chrome 159 test build.
let change = null, pressedAgain = false;
toggle.addEventListener("click", () => {
  if (change) { pressedAgain = !pressedAgain; return; }
  if (still.matches || !document.startViewTransition) return flip();
  const box = toggle.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  change = document.startViewTransition(flip);
  // Until it ends, clicks land on <html>: pass on the ones meant for the button.
  const again = (e) => {
    if (e.target === root && Math.abs(e.clientX - x) <= box.width / 2 && Math.abs(e.clientY - y) <= box.height / 2) toggle.click();
  };
  document.addEventListener("click", again);
  change.finished.finally(() => {
    document.removeEventListener("click", again);
    change = null;
    if (pressedAgain) flip();
    pressedAgain = false;
    repoint();
  });
  change.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 450, easing: "cubic-bezier(0.3, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
  ), () => {}); // a skipped transition has still changed the theme
});
// Coming back to a page the browser kept: the choice may have changed elsewhere.
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  let theme = null;
  try { theme = localStorage.getItem("theme"); } catch (e) {}
  if ((theme === "dark" || theme === "light") && theme !== root.dataset.theme) wear(theme);
});
showTheme();

// ---- pictures: each project carries one in dots, and it plays when asked ----
// Pointing at a project or tabbing to it plays its picture. Without a mouse, the
// one nearest the middle of the screen plays once when scrolling stops.
const projects = [...document.querySelectorAll("[data-picture]")];
if (projects.length) import("./dots.js").then(({ picture }) => {
  const POINTED = 3; // loops, so a parked pointer does not play for ever
  const pictures = new Map(projects.map((item) => {
    const canvas = document.createElement("canvas");
    canvas.className = "home-stamp";
    canvas.setAttribute("aria-hidden", "true");
    item.append(canvas);
    return [item, picture(canvas, item.dataset.picture)];
  }));
  const each = (what) => { for (const p of pictures.values()) p[what](); };
  redraw = () => each("refresh");
  // Prints the first time too, and again when the layout changes the size.
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) pictures.get(target.parentElement).refresh();
  });
  for (const item of projects) sizes.observe(item.lastElementChild);
  // Zoom, or a window moved to another screen, changes how sharp a print must be.
  const watch = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", () => { redraw(); watch(); }, { once: true });
  watch();
  // With forced colours the ink is the system's, and it can change while the page is open.
  matchMedia("(forced-colors: active)").addEventListener("change", () => redraw());

  const play = (item, loops) => {
    for (const [other, p] of pictures) if (other !== item) p.stop(!!item);
    if (item && !still.matches) pictures.get(item).play(loops);
  };

  let pointer = null, over = null, shown = null, timer = 0;
  const project = () => {
    const pointed = pointer && document.elementFromPoint(pointer.x, pointer.y)?.closest("[data-picture]");
    return pointed || document.activeElement.closest("[data-picture]:has(:focus-visible)");
  };
  // Waiting a little means crossing the list on the way elsewhere plays nothing.
  const aim = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const item = project();
      if (item === shown) return;
      shown = item;
      play(item, POINTED);
    }, ms);
  };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || (pointer?.x === e.clientX && pointer.y === e.clientY)) return;
    pointer = { x: e.clientX, y: e.clientY };
    const item = e.target.closest?.("[data-picture]") ?? null;
    if (item === over) return;
    over = item;
    aim(item ? 90 : 220);
  }, { passive: true });
  root.addEventListener("pointerleave", () => { pointer = over = null; aim(220); });
  document.addEventListener("focusin", (e) => {
    if (e.target.matches(":focus-visible")) { pointer = over = null; aim(0); }
  });
  document.addEventListener("focusout", () => aim(220));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { clearTimeout(timer); each("halt"); } });
  still.addEventListener("change", () => each("halt"));

  // Projects passing under a resting pointer play only once the page stops.
  // The same goes for a project reached while the theme was still spreading.
  repoint = () => { if (pointer) { over = undefined; aim(160); } };
  const touch = matchMedia("(hover: none)");
  let rested = 0, middle = null;
  const settle = () => {
    if (!touch.matches || pointer) return;
    const off = (item) => {
      const box = item.lastElementChild.getBoundingClientRect();
      return Math.abs(box.top + box.height / 2 - innerHeight / 2);
    };
    const nearest = projects.reduce((a, b) => (off(b) < off(a) ? b : a));
    const item = off(nearest) < innerHeight * 0.4 ? nearest : null;
    if (item === middle) return;
    middle = item;
    play(item, 1);
  };
  document.addEventListener("scroll", () => {
    repoint();
    clearTimeout(rested);
    rested = setTimeout(settle, 180);
  }, { passive: true });
}).catch(() => {}); // the page is whole without its pictures

// ---- wordmark: letters near the pointer go thin and spring back ----
const REST = 760, THIN = 130, STIFFNESS = 150, DAMPING = 11;
const name = document.getElementById("name");
const letters = [...name.querySelectorAll("i")].map((el) => ({ el, weight: REST, speed: 0, target: REST }));
let frame = 0, last = 0;

const step = (now) => {
  const dt = Math.min(0.032, (now - last) / 1000) / 2;
  last = now;
  let moving = false;
  for (const l of letters) {
    for (let i = 0; i < 2; i++) {
      l.speed += (STIFFNESS * (l.target - l.weight) - DAMPING * l.speed) * dt;
      l.weight += l.speed * dt;
    }
    if (Math.abs(l.target - l.weight) < 0.5 && Math.abs(l.speed) < 2) {
      l.weight = l.target;
      l.speed = 0;
    } else {
      moving = true;
    }
    l.el.style.fontWeight = Math.min(800, Math.max(100, l.weight)).toFixed(0);
  }
  frame = moving ? requestAnimationFrame(step) : 0;
};
const run = () => {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(step);
};
const lean = (e) => {
  if (still.matches) return;
  const reach = parseFloat(getComputedStyle(name).fontSize) * 0.75;
  for (const l of letters) {
    const box = l.el.getBoundingClientRect();
    const d = Math.hypot(e.clientX - box.left - box.width / 2, (e.clientY - box.top - box.height / 2) * 0.8) / reach;
    l.target = REST - (REST - THIN) * Math.exp(-d * d);
  }
  run();
};
const rest = () => {
  for (const l of letters) l.target = REST;
  run();
};
name.addEventListener("pointermove", lean);
name.addEventListener("pointerdown", lean);
for (const type of ["pointerleave", "pointercancel"]) name.addEventListener(type, rest);
// A lifted finger leaves no hover behind; a mouse click does.
name.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") rest(); });
