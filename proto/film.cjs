const { chromium } = require("playwright"); const O = process.env.OUT;
const PLAY = { a: [[1000, 380], [820, 380]], b: [[990, 330], [820, 200]], c: [[1200, 260], [840, 340]] };
(async () => { const b = await chromium.launch({ headless: true });
  for (const v of ["a", "b", "c"]) {
    const c = await b.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "light", recordVideo: { dir: `${O}/v-${v}`, size: { width: 1280, height: 800 } } });
    const p = await c.newPage(); p.on("pageerror", (e) => console.log("ERROR", v, e.message));
    await p.goto(`http://127.0.0.1:8137/proto.html?v=${v}&bare`); await p.waitForTimeout(1200);
    const glide = async (to, ms) => { await p.evaluate(([to, ms]) => new Promise((ok) => { const a = scrollY, t0 = performance.now(); const f = (n) => { const k = Math.min(1, (n - t0) / ms), e = k * k * (3 - 2 * k); scrollTo(0, a + (to - a) * e); k < 1 ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); }), [to, ms]); };
    await glide(320, 2200); await p.waitForTimeout(900); await p.screenshot({ path: `${O}/f-${v}-rest.png` });
    const [from, to] = PLAY[v]; const y = -0;
    await p.mouse.move(from[0], from[1] + y, { steps: 5 }); await p.mouse.down(); await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 14 }); await p.waitForTimeout(300); await p.screenshot({ path: `${O}/f-${v}-drag.png` });
    await p.mouse.move(to[0], to[1], { steps: 10 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(220); await p.screenshot({ path: `${O}/f-${v}-after.png` }); await p.waitForTimeout(2600);
    await p.mouse.move(1000, 470, { steps: 4 }); await p.mouse.click(1000, 470); await p.waitForTimeout(1800);
    if (v === "a") { await glide(900, 2400); await p.waitForTimeout(1500); await p.screenshot({ path: `${O}/f-a-second.png` }); }
    await c.close();
  } await b.close(); })();
