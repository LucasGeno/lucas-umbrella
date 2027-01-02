// OUT=dir PW_HEADLESS=true node ~/.claude/skills/playwright-skill/run.js proto/shoot.cjs   (env: V=a,b,c)
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ headless: true }), out = process.env.OUT;
  for (const v of (process.env.V || "a,b,c").split(",")) for (const [name, w, h] of [["desk", 1440, 900], ["phone", 390, 844]]) for (const theme of ["light", "dark"]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: theme, deviceScaleFactor: 1 });
    p.on("pageerror", (e) => console.log("ERROR", v, name, theme, e.message));
    await p.goto(`http://127.0.0.1:8137/proto.html?v=${v}&bare`);
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${v}-${name}-${theme}.png`, fullPage: true });
    await p.close();
  }
  await b.close();
})();
