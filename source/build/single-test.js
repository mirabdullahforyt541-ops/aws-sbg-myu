/* Checks the deploy scenarios that caused broken images:
   A) site-single/index.html served ALONE over HTTP (no assets/ folder)
   B) site-single/index.html opened from disk (file://)
   C) site/index.html served WITHOUT its assets/ folder -> no broken icons, warning logged */
const path = require("path"), fs = require("fs"), http = require("http"), os = require("os");
const { chromium } = require("/root/.nvm/versions/node/v22.23.4/lib/node_modules/@playwright/mcp/node_modules/playwright-core");
const EXE = "/inner_container/opt/playwright/chromium_headless_shell-1232/chrome-headless-shell-linux64/chrome-headless-shell";
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, ".kiro", "artifacts", "screenshots");

function serveOnly(file){
  return http.createServer((q, s) => {
    if(q.url === "/" || q.url.startsWith("/?") || q.url === "/index.html"){ s.writeHead(200, { "Content-Type": "text/html" }); return s.end(fs.readFileSync(file)); }
    s.writeHead(404); s.end();
  });
}
async function check(browser, url, label){
  const p = await browser.newPage({ viewport: { width: 1366, height: 820 } });
  const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => { if(m.type() === "warning" && /Image failed/.test(m.text())) errs.push("warn: " + m.text().slice(0, 60)); });
  await p.goto(url);
  await p.waitForTimeout(4500);
  const r = await p.evaluate(() => {
    const imgs = [...document.querySelectorAll("img")];
    return {
      images: imgs.length,
      loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length,
      brokenVisible: imgs.filter(i => i.complete && i.naturalWidth === 0 && getComputedStyle(i).visibility !== "hidden").length,
      hero3D: document.getElementById("heroVisual").className.includes("hero-gl-on"),
      three: typeof THREE !== "undefined" && THREE.REVISION
    };
  });
  /* team photos are on another page; load them too */
  await p.evaluate(() => { location.hash = "#/team"; }); await p.waitForTimeout(1500);
  r.teamPhotosLoaded = await p.evaluate(() => [...document.querySelectorAll("#team .photo img")].filter(i => i.naturalWidth > 0).length);
  await p.evaluate(() => { location.hash = "#/home"; }); await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(OUT, "deploy-" + label + ".png") });
  r.pageErrors = errs.filter(e => !e.startsWith("warn")).length;
  r.missingWarnings = errs.filter(e => e.startsWith("warn")).length;
  console.log(label, JSON.stringify(r));
  await p.close();
}
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"] });
  const A = serveOnly(path.join(ROOT, "site-single", "index.html")); await new Promise(r => A.listen(0, "127.0.0.1", r));
  await check(b, "http://127.0.0.1:" + A.address().port + "/", "A-single-http-alone");
  A.close();
  /* plain file:// without special flags, like double-clicking the file */
  const b2 = await chromium.launch({ executablePath: EXE, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sbg-")); fs.copyFileSync(path.join(ROOT, "site-single", "index.html"), path.join(tmp, "index.html"));
  await check(b2, "file://" + path.join(tmp, "index.html"), "B-single-file-url");
  await b2.close();
  const C = serveOnly(path.join(ROOT, "site", "index.html")); await new Promise(r => C.listen(0, "127.0.0.1", r));
  await check(b, "http://127.0.0.1:" + C.address().port + "/", "C-folder-build-missing-assets");
  C.close();
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
