const { chromium } = require("playwright");
(async () => { const b = await chromium.launch({ headless: true });
 for (const [v, x, y] of [["a", 1100, 480], ["b", 960, 330], ["c", 1300, 280]]) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); let errs = 0; p.on("pageerror", () => errs++);
  await p.goto(`http://127.0.0.1:8137/proto.html?v=${v}&bare`); await p.waitForTimeout(800); await p.evaluate(() => scrollTo(0, 380)); await p.waitForTimeout(3500);
  const ink = () => p.evaluate(() => { window.__m = []; const c = document.querySelector(".band canvas"), g = c.getContext("2d"); const f = () => { const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 1604) n += d[i] > 128; __m.push(n); if (__m.length < 40) requestAnimationFrame(f); }; f(); });
  if (v === "c") { await ink(); await p.mouse.move(x, y); await p.mouse.click(x, y); await p.waitForTimeout(1800); const m = await p.evaluate(() => __m); console.log("press ink least/first", Math.min(...m) / m[0]); }
  const s = await p.context().newCDPSession(p); await s.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.evaluate(() => { window.__f = 0; const f = () => { __f++; requestAnimationFrame(f); }; f(); });
  await p.mouse.move(x, y); await p.mouse.down(); const t = Date.now(), n = await p.evaluate(() => __f);
  for (let i = 0; i < 150; i++) await p.mouse.move(x - 120 + 120 * Math.cos(i / 9), y + 40 * Math.sin(i / 7));
  const k = await p.evaluate(() => __f); console.log(v, "fps", Math.round((k - n) / ((Date.now() - t) / 1000)), "errors", errs); await p.mouse.up(); await p.close();
 } await b.close(); })();
