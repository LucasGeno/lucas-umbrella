// Behaviour shared by the landing page and the error pages: the theme button and
// the wordmark. The landing page also gets its dots. Every page works without it.
const root = document.documentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)");
let redraw = () => {}, repoint = () => {};

// ---- theme: "theme" is shared with /tech, /news and the admin app ----
const toggle = document.getElementById("toggle");
const themeColor = document.querySelector('meta[name="theme-color"]');
const showTheme = () => {
  toggle.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
  themeColor.content = getComputedStyle(root).getPropertyValue("--plaque-paper").trim();
};
const flip = () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  showTheme();
  redraw();
};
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
showTheme();

// ---- dots: pointing at a project, or tabbing to it, prints its picture ----
const face = document.getElementById("face");
if (face) import("./dots.js").then(({ dotField, stamp }) => {
  const field = dotField(face, still);
  const items = [...document.querySelectorAll("[data-picture]")];
  const stamps = items.map((item) => {
    const canvas = document.createElement("canvas");
    canvas.className = "home-stamp";
    canvas.setAttribute("aria-hidden", "true");
    item.append(canvas);
    return () => stamp(canvas, item.dataset.picture);
  });
  redraw = () => { field.retheme(); stamps.forEach((print) => print()); };
  redraw();
  // With forced colours the ink is the system's, and it can change while the page is open.
  for (const query of ["(forced-colors: active)", "(prefers-color-scheme: dark)"]) matchMedia(query).addEventListener("change", () => redraw());

  const roomy = matchMedia("(min-width: 861px)");
  let pointer = null, over = null, shown = null, timer = 0;
  const project = () => {
    if (!roomy.matches) return null;
    const pointed = pointer && document.elementFromPoint(pointer.x, pointer.y)?.closest("[data-picture]");
    return pointed || document.activeElement.closest("[data-picture]:has(:focus-visible)");
  };
  // Waiting a little means crossing the list on the way elsewhere prints nothing.
  const aim = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const item = project();
      if (item === shown) return;
      const from = (item ?? shown).querySelector("h3").getBoundingClientRect();
      shown = item;
      field.show(item?.dataset.picture ?? "", from);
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
  // Projects passing under a resting pointer print only once the page stops.
  // The same goes for a project reached while the theme was still spreading.
  repoint = () => { if (pointer) { over = undefined; aim(160); } };
  document.addEventListener("scroll", () => repoint(), { passive: true });
  document.addEventListener("focusin", (e) => {
    if (e.target.matches(":focus-visible")) { pointer = over = null; aim(0); }
  });
  document.addEventListener("focusout", () => aim(220));
  roomy.addEventListener("change", () => aim(0));
}).catch(() => {}); // the page is whole without its dots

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
