// Landing page behaviour: the theme button and the wordmark. The page is
// complete without either.
const root = document.documentElement;

// ---- theme: "theme" is shared with /tech, /news and the admin app ----
const toggle = document.getElementById("toggle");
const themeColor = document.querySelector('meta[name="theme-color"]');
const showTheme = () => {
  toggle.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
  themeColor.content = getComputedStyle(root).getPropertyValue("--plaque-paper").trim();
};
toggle.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  showTheme();
});
showTheme();

// ---- wordmark: letters near the pointer go thin and spring back ----
const REST = 760, THIN = 130, STIFFNESS = 150, DAMPING = 11;
const name = document.getElementById("name");
const still = matchMedia("(prefers-reduced-motion: reduce)");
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
