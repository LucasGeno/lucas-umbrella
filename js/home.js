// Behaviour shared by the landing page and the error pages: the theme button, the
// bar and the wordmark. The landing page's pictures are in landing.js. Every page works without it.
const root = document.documentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)");

// ---- theme: the device's, until a press of the button saves a choice under
// "theme", the key /tech, /news and the admin app share ----
const toggle = document.getElementById("toggle");
const themeColor = document.querySelector('meta[name="theme-color"]');
const showTheme = () => {
  toggle.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
  themeColor.content = getComputedStyle(root).getPropertyValue("--plaque-paper").trim();
};
const recolour = () => document.dispatchEvent(new Event("recolour")); // landing.js prints again
const wear = (theme) => {
  root.dataset.theme = theme;
  showTheme();
  recolour();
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
  else recolour(); // forced colours follow the device whatever was chosen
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

// ---- the bar scrolls away with the page, and comes back as soon as a reader turns back up ----
const bar = document.querySelector(".home-bar"), UP = 24, DOWN = 8; // px that count as turning round
let back = false, turned = scrollY; // whether the bar is back, and where the page last turned
addEventListener("scroll", () => {
  const y = Math.min(Math.max(0, scrollY), root.scrollHeight - innerHeight); // past the ends a phone only bounces
  turned = back ? Math.min(turned, y) : Math.max(turned, y);
  if (y && Math.abs(y - turned) < (back ? DOWN : UP)) return;
  back = y > 0 && !back;
  turned = y;
  root.classList.toggle("bar-back", back);
}, { passive: true });
// Its links wrap in a narrow window: what it must not cover needs its height.
new ResizeObserver(() => root.style.setProperty("--bar", `${bar.offsetHeight}px`)).observe(bar);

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

// ---- css/crossing.css plays only when a link into /tech is followed: Back and Forward change the page at once ----
addEventListener("pageswap", ({ activation, viewTransition: dots }) => {
  if (!dots) return;
  // Whatever stops the dots, here or on the next page, is no error to report.
  for (const end of [dots.ready, dots.updateCallbackDone, dots.finished]) end?.catch(() => {});
  const into = activation && new URL(activation.entry.url).pathname;
  if (activation?.navigationType === "traverse" || !/^\/tech(?!\/feed\.xml$)(\/|$)/.test(into)) dots.skipTransition();
});
