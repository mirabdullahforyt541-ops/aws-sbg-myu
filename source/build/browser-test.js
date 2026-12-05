/* Responsive + functional check of the deployed single-file site (site-single/index.html)
   in headless Chromium. For each width and page: horizontal overflow, elements wider than
   the screen, and tap targets under 40px. Then the interactive features.
   Usage: node build/browser-test.js */
const path = require("path"), fs = require("fs"), http = require("http");
const { chromium } = require("/root/.nvm/versions/node/v22.23.4/lib/node_modules/@playwright/mcp/node_modules/playwright-core");
const EXE = "/inner_container/opt/playwright/chromium_headless_shell-1232/chrome-headless-shell-linux64/chrome-headless-shell";
const FILE = path.join(__dirname, "..", "site-single", "index.html");
const OUT = path.join(__dirname, "..", ".kiro", "artifacts", "screenshots");
fs.mkdirSync(OUT, { recursive: true });
const PAGES = ["home", "about", "benefits", "events", "team", "faq", "join"];
const WIDTHS = [{ w: 360, h: 740, m: true }, { w: 390, h: 844, m: true }, { w: 768, h: 1024, m: true }, { w: 1366, h: 820, m: false }];

const server = http.createServer((q, s) => { s.writeHead(200, { "Content-Type": "text/html" }); s.end(fs.readFileSync(FILE)); });

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ executablePath: EXE, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const errors = [], layout = [];

  for(const W of WIDTHS){
    const ctx = await browser.newContext({ viewport: { width: W.w, height: W.h }, isMobile: W.m, hasTouch: W.m });
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(W.w + " pageerror: " + e.message));
    page.on("console", m => { if(m.type() === "error" && !/ERR_TUNNEL|fonts/.test(m.text())) errors.push(W.w + " console: " + m.text()); });
    await page.goto(url); await page.waitForTimeout(2500);
    for(const p of PAGES){
      await page.evaluate(n => { location.hash = "#/" + n; }, p); await page.waitForTimeout(900);
      const r = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth, act = document.querySelector(".page.active");
        const over = document.documentElement.scrollWidth - vw;
        const wide = [], small = [];
        act.querySelectorAll("*").forEach(e => {
          const b = e.getBoundingClientRect(), cs = getComputedStyle(e);
          if(!b.width || cs.visibility === "hidden" || cs.display === "none") return;
          if(e.closest(".marquee, .shards, canvas, svg")) return;
          if(b.right > vw + 1 || b.left < -1) wide.push((e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + [...e.classList].join(".")).slice(0, 50) + " " + Math.round(b.left) + "→" + Math.round(b.right));
        });
        act.querySelectorAll("a, button, summary, input").forEach(e => {
          const b = e.getBoundingClientRect();
          if(!b.width || getComputedStyle(e).visibility === "hidden") return;
          if(e.closest("p, li") && e.tagName === "A") return; /* inline text links are fine */
          if(b.height < 40 || b.width < 40) small.push((e.textContent.trim() || e.getAttribute("aria-label") || e.tagName).slice(0, 30) + " " + Math.round(b.width) + "x" + Math.round(b.height));
        });
        return { over, wide: wide.slice(0, 5), small: small.slice(0, 5) };
      });
      if(r.over > 0 || r.wide.length || r.small.length) layout.push(W.w + "px " + p + " " + JSON.stringify(r));
      if(W.w === 390 || W.w === 1366) await page.screenshot({ path: path.join(OUT, "s-" + W.w + "-" + p + ".png"), fullPage: W.w === 390 });
    }
    await ctx.close();
  }

  /* functional checks (desktop) */
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 } });
  const page = await ctx.newPage();
  page.on("pageerror", e => errors.push("fn pageerror: " + e.message));
  const F = {};
  await page.goto(url); await page.waitForTimeout(3000);
  F.hero3D = await page.evaluate(() => document.getElementById("heroVisual").className.includes("hero-gl-on"));
  F.urgency = await page.evaluate(() => document.querySelector(".urgent-pill").textContent.trim());
  F.countdown = await page.evaluate(() => [...document.querySelectorAll("[data-cd]")].map(c => c.textContent).join(":"));
  await page.evaluate(() => { location.hash = "#/about"; }); await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById("cityStage").scrollIntoView({ block: "center" })); await page.waitForTimeout(2500);
  const box = await page.locator("#cityGl").boundingBox(); let opened = false;
  for(const [fx, fy] of [[0.5, 0.42], [0.5, 0.5], [0.46, 0.38], [0.55, 0.45]]){
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy); await page.waitForTimeout(700);
    if(await page.evaluate(() => !document.getElementById("cityPanel").hidden)){ opened = true; break; }
  }
  F.cityPanel = opened;
  await page.evaluate(() => { location.hash = "#/benefits"; }); await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById("rewardsStage").scrollIntoView({ block: "center" })); await page.waitForTimeout(2500);
  const rb = await page.locator("#rewardsGl").boundingBox();
  for(const fx of [0.5, 0.25, 0.75]){ await page.mouse.click(rb.x + rb.width * fx, rb.y + rb.height * 0.5); await page.waitForTimeout(300); }
  F.rewardFlip = await page.evaluate(() => document.querySelector("#rewardsCaption b").textContent);
  F.globeGone = await page.evaluate(() => !document.getElementById("benefitsGl"));
  await page.evaluate(() => { location.hash = "#/events"; }); await page.waitForTimeout(800);
  F.ics = await page.evaluate(() => { let got = null; const o = URL.createObjectURL; URL.createObjectURL = b => { got = b; return o.call(URL, b); };
    document.querySelector("[data-ics]").click(); URL.createObjectURL = o; return got ? got.size + "B" : null; });
  await page.evaluate(() => { location.hash = "#/join"; }); await page.waitForTimeout(800);
  await page.click('[data-step="builder"] .jcheck'); F.steps = await page.evaluate(() => document.querySelector("[data-steps-count]").textContent);
  await page.evaluate(() => { location.hash = "#/nope"; }); await page.waitForTimeout(800);
  F.page404 = await page.evaluate(() => document.querySelector(".page.active").id);
  F.webglContexts = await page.evaluate(() => document.querySelectorAll("canvas").length);
  F.singleFileKB = Math.round(fs ? 0 : 0) || undefined;
  await ctx.close();

  console.log(JSON.stringify({ functional: F, layoutIssues: layout, errors, htmlKB: Math.round(fs.statSync(FILE).size / 1024) }, null, 2));
  await browser.close(); server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
