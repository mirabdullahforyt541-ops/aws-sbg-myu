/* Logs every WebGL/console warning with the page it happened on, and checks
   horizontal overflow on each page. */
const path = require("path"), fs = require("fs"), http = require("http");
const { chromium } = require("/root/.nvm/versions/node/v22.23.4/lib/node_modules/@playwright/mcp/node_modules/playwright-core");
const EXE = "/inner_container/opt/playwright/chromium_headless_shell-1232/chrome-headless-shell-linux64/chrome-headless-shell";
const SITE = path.join(__dirname, "..", "site");
const T = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp" };
const server = http.createServer((q, s) => { const f = path.join(SITE, q.url === "/" ? "index.html" : q.url.split("?")[0]);
  if(!fs.existsSync(f)){ s.writeHead(404); return s.end(); } s.writeHead(200, { "Content-Type": T[path.extname(f)] || "" }); s.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const b = await chromium.launch({ executablePath: EXE, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
  let where = "load";
  p.on("console", m => { if(m.type() !== "log") console.log("[" + where + "] " + m.type() + ": " + m.text().slice(0, 220)); });
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  await p.waitForTimeout(3500);
  for(const pg of ["home", "about", "benefits", "events", "team", "faq", "join", "404x"]){
    where = pg;
    await p.evaluate(n => { location.hash = "#/" + n; }, pg);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(1500);
    const o = await p.evaluate(() => {
      const de = document.documentElement, over = de.scrollWidth - de.clientWidth, wide = [];
      if(over > 0) document.querySelectorAll(".page.active *").forEach(e => { const r = e.getBoundingClientRect(); if(r.right > de.clientWidth + 1 && r.width) wide.push((e.id || e.className || e.tagName).toString().slice(0, 40) + " right=" + Math.round(r.right)); });
      return { page: document.querySelector(".page.active").id, over, wide: wide.slice(0, 6) };
    });
    console.log("[" + pg + "] overflow", JSON.stringify(o));
  }
  /* rapid navigation: three hash changes 120 ms apart must land on the last one */
  for(const seq of [["about", "benefits", "events"], ["team", "faq", "join"]]){
    for(const n of seq){ await p.evaluate(x => { location.hash = "#/" + x; }, n); await p.waitForTimeout(120); }
    const now = await p.evaluate(() => document.querySelector(".page.active").id);
    await p.waitForTimeout(1600);
    const later = await p.evaluate(() => ({ id: document.querySelector(".page.active").id, wipe: document.getElementById("wipe").className, leaving: document.body.classList.contains("leaving") }));
    console.log("rapid", seq.join(">"), "immediately:", now, "settled:", JSON.stringify(later));
  }
  await b.close(); server.close();
})();
