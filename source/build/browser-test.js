/* End-to-end check of site/ in headless Chromium (SwiftShader WebGL) over HTTP.
   Usage: node build/browser-test.js [mobile]   (starts its own static server) */
const path = require("path");
const fs = require("fs");
const http = require("http");
const { chromium } = require("/root/.nvm/versions/node/v22.23.4/lib/node_modules/@playwright/mcp/node_modules/playwright-core");

const EXE = "/inner_container/opt/playwright/chromium_headless_shell-1232/chrome-headless-shell-linux64/chrome-headless-shell";
const SITE = path.join(__dirname, "..", "site");
const OUT = path.join(__dirname, "..", ".kiro", "artifacts", "screenshots");
fs.mkdirSync(OUT, { recursive: true });
const mobile = process.argv[2] === "mobile";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp", ".svg": "image/svg+xml" };

const server = http.createServer((req, res) => {
  const f = path.join(SITE, decodeURIComponent(req.url.split("?")[0]) === "/" ? "index.html" : decodeURIComponent(req.url.split("?")[0]));
  if(!f.startsWith(SITE) || !fs.existsSync(f)){ res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ executablePath: EXE, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
                                              : { viewport: { width: 1366, height: 820 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if(m.type() === "error") errors.push("console: " + m.text()); });
  page.on("requestfailed", r => { if(!/fonts\.g/.test(r.url())) errors.push("requestfailed: " + r.url()); });
  const tag = mobile ? "m-" : "";
  const shot = n => page.screenshot({ path: path.join(OUT, tag + n + ".png") });
  const R = {};

  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  R.bootVisible = await page.evaluate(() => !!document.getElementById("boot") && getComputedStyle(document.getElementById("boot")).opacity);
  await shot("10-boot");
  await page.waitForTimeout(4000);
  R.bootGone = await page.evaluate(() => !document.getElementById("boot"));
  R.heroGl = await page.evaluate(() => document.getElementById("heroVisual").className);
  R.urgency = await page.evaluate(() => document.querySelector(".urgent-pill [data-urgency-text]").textContent);
  R.liveRing = await page.evaluate(() => document.getElementById("ringDaysLabel").textContent);
  await shot("11-home");

  /* transition + every page */
  const pages = ["about", "benefits", "events", "team", "faq", "join"];
  for(const p of pages){
    await page.evaluate(n => { location.hash = "#/" + n; }, p);
    await page.waitForTimeout(250);
    if(p === "about") R.wipeMid = await page.evaluate(() => document.getElementById("wipe").className);
    await page.waitForTimeout(1800);
    R["active_" + p] = await page.evaluate(() => document.querySelector(".page.active").id);
  }

  /* About: city click-to-fly */
  await page.evaluate(() => { location.hash = "#/about"; }); await page.waitForTimeout(1200);
  await page.evaluate(() => document.getElementById("cityStage").scrollIntoView({ block: "center" })); await page.waitForTimeout(2500);
  await page.click("#cityDayNight"); await page.waitForTimeout(1500);
  R.cityDay = await page.evaluate(() => document.getElementById("cityStage").classList.contains("is-day"));
  await shot("12-city-day");
  /* click the tallest building (Bedrock) near the middle of the stage */
  const box = await page.locator("#cityGl").boundingBox();
  let opened = false;
  for(const [fx, fy] of [[0.5, 0.42], [0.5, 0.5], [0.46, 0.38], [0.55, 0.45], [0.42, 0.55]]){
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
    await page.waitForTimeout(700);
    opened = await page.evaluate(() => !document.getElementById("cityPanel").hidden);
    if(opened) break;
  }
  R.cityPanel = opened ? await page.evaluate(() => document.querySelector("#cityPanel [data-f=name]").textContent) : false;
  await page.waitForTimeout(1500);
  await shot("13-city-focus");
  await page.keyboard.press("Escape"); await page.waitForTimeout(400);

  /* Benefits rewards */
  await page.evaluate(() => { location.hash = "#/benefits"; }); await page.waitForTimeout(1200);
  await page.evaluate(() => document.getElementById("rewardsStage").scrollIntoView({ block: "center" })); await page.waitForTimeout(2500);
  const rb = await page.locator("#rewardsGl").boundingBox();
  for(const fx of [0.5, 0.25, 0.75]){ await page.mouse.click(rb.x + rb.width * fx, rb.y + rb.height * 0.5); await page.waitForTimeout(300); }
  await page.waitForTimeout(1200);
  R.rewardCaption = await page.evaluate(() => document.querySelector("#rewardsCaption b").textContent);
  await shot("14-rewards");

  /* Events: ticket, timeline, finder, QR */
  await page.evaluate(() => { location.hash = "#/events"; }); await page.waitForTimeout(1200);
  await page.evaluate(() => document.getElementById("ticket").scrollIntoView({ block: "center" })); await page.waitForTimeout(1200);
  await shot("15-ticket");
  await page.evaluate(() => document.getElementById("timeline").scrollIntoView({ block: "center" })); await page.waitForTimeout(900);
  R.timelinePassed = await page.evaluate(() => document.querySelectorAll(".tl-item.passed").length + "/" + document.querySelectorAll(".tl-item").length);
  await shot("16-timeline");
  await page.evaluate(() => document.querySelector(".finder").scrollIntoView({ block: "center" })); await page.waitForTimeout(700);
  await shot("17-finder");
  R.qr = await page.evaluate(async () => {
    if(!("BarcodeDetector" in window)) return "BarcodeDetector unavailable";
    const svg = document.querySelector(".ticket-stub svg.qr"), xml = new XMLSerializer().serializeToString(svg);
    const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"')); await img.decode();
    const c = document.createElement("canvas"); c.width = c.height = 300; c.getContext("2d").drawImage(img, 0, 0, 300, 300);
    const r = await new BarcodeDetector({ formats: ["qr_code"] }).detect(c);
    return r.length ? r[0].rawValue : "not decoded";
  });
  R.ics = await page.evaluate(() => { let got = null; const o = URL.createObjectURL; URL.createObjectURL = b => { got = b; return o.call(URL, b); };
    document.querySelector("[data-ics]").click(); URL.createObjectURL = o; return got ? got.type + " " + got.size + "B" : null; });
  R.gcal = await page.evaluate(() => document.querySelector("[data-gcal]").href.slice(0, 80));

  /* Team: flip + line */
  await page.evaluate(() => { location.hash = "#/team"; }); await page.waitForTimeout(2600);
  const m0 = page.locator("#team .member").first();
  if(mobile){ await m0.tap(); } else { await m0.hover(); }
  await page.waitForTimeout(1300);
  R.teamLineOpacity = await page.evaluate(() => getComputedStyle(document.getElementById("teamLines")).opacity);
  R.teamFlipped = await page.evaluate(() => { const f = document.querySelector("#team .member .flip"); return getComputedStyle(f).transform; });
  await shot("18-team");

  /* FAQ search + category */
  await page.evaluate(() => { location.hash = "#/faq"; }); await page.waitForTimeout(1600);
  await page.fill("#faqSearch", "swag"); await page.waitForTimeout(200);
  R.faqSearch = await page.evaluate(() => [...document.querySelectorAll("details.faq-item")].filter(d => !d.hidden).length);
  await page.fill("#faqSearch", "zzzz"); await page.waitForTimeout(200);
  R.faqEmpty = await page.evaluate(() => !document.getElementById("faqEmpty").hidden);
  await page.fill("#faqSearch", ""); await page.click('[data-faq-cat="events"]'); await page.waitForTimeout(200);
  R.faqEvents = await page.evaluate(() => [...document.querySelectorAll("details.faq-item")].filter(d => !d.hidden).length);
  await page.click('details.faq-item:not([hidden]) summary'); await page.waitForTimeout(1200);
  await shot("19-faq");

  /* Join steps */
  await page.evaluate(() => { location.hash = "#/join"; }); await page.waitForTimeout(1600);
  await page.evaluate(() => document.getElementById("joinSteps").scrollIntoView({ block: "center" })); await page.waitForTimeout(500);
  await page.click('[data-step="builder"] .jcheck'); await page.waitForTimeout(300);
  R.steps = await page.evaluate(() => document.querySelector("[data-steps-count]").textContent);
  await shot("20-join-steps");

  /* 404 + konami */
  await page.evaluate(() => { location.hash = "#/does-not-exist"; }); await page.waitForTimeout(1600);
  R.route404 = await page.evaluate(() => document.querySelector(".page.active").id + " " + document.getElementById("nfRoute").textContent);
  await shot("21-404");
  for(const k of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]) await page.keyboard.press(k);
  await page.waitForTimeout(300);
  R.konami = await page.evaluate(() => document.body.classList.contains("builder-mode") + " " + document.getElementById("toast").textContent);

  /* assets + size */
  R.htmlKB = Math.round(fs.statSync(path.join(SITE, "index.html")).size / 1024);
  R.errors = errors;
  console.log(JSON.stringify(R, null, 2));
  await browser.close(); server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
