/* Moves the site's embedded (base64) assets into separate files under site/assets/.
   Images are re-encoded to WebP with headless Chromium's encoder and resized to the
   largest size the layout needs (2x for retina). Three.js becomes a cacheable file. */
const fs = require("fs");
const path = require("path");
const { chromium } = require("/root/.nvm/versions/node/v22.23.4/lib/node_modules/@playwright/mcp/node_modules/playwright-core");
const EXE = "/inner_container/opt/playwright/chromium_headless_shell-1232/chrome-headless-shell-linux64/chrome-headless-shell";

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "site", "assets");
fs.mkdirSync(OUT, { recursive: true });
const html = fs.readFileSync(path.join(ROOT, "attachments", "original-site.html"), "utf8");

function dataFor(altStart){
  const re = new RegExp('<img src="(data:image/[a-z]+;base64,[^"]+)" alt="' + altStart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const m = html.match(re);
  if(!m) throw new Error("image not found: " + altStart);
  return m[1];
}

const jobs = [
  { file: "poster.webp", src: dataFor("AI Hackathon — Build with Kiro poster"), maxW: 1600, q: 0.84 },
  { file: "team-mohsin.webp", src: dataFor("Portrait of Mohsin"), maxW: 640, q: 0.8 },
  { file: "team-abdullah.webp", src: dataFor("Portrait of Muhammad Abdullah"), maxW: 640, q: 0.8 },
  { file: "team-huzaifa.webp", src: dataFor("Portrait of Huzaifa"), maxW: 640, q: 0.8 },
  { file: "team-hozaifa.webp", src: dataFor("Portrait of Hozaifa"), maxW: 640, q: 0.8 },
  { file: "hero-lanyard.webp", src: "data:image/webp;base64," + fs.readFileSync(path.join(ROOT, "attachments", "hero-hq-cutout.webp")).toString("base64"), maxW: 1006, q: 0.93 }
];

(async () => {
  /* three.js: decode the embedded bundle to a plain file */
  const three = html.match(/<script src="data:application\/javascript;base64,([^"]+)"/)[1];
  fs.writeFileSync(path.join(OUT, "three.min.js"), Buffer.from(three, "base64"));

  const b = await chromium.launch({ executablePath: EXE });
  const p = await b.newPage();
  const report = [];
  for(const j of jobs){
    const r = await p.evaluate(async ({ src, maxW, q }) => {
      const img = new Image(); img.src = src; await img.decode();
      const s = Math.min(1, maxW / img.naturalWidth);
      const w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h);
      return { w, h, data: c.toDataURL("image/webp", q) };
    }, j);
    const buf = Buffer.from(r.data.split(",")[1], "base64");
    fs.writeFileSync(path.join(OUT, j.file), buf);
    report.push(j.file + " " + r.w + "x" + r.h + " " + Math.round(buf.length / 1024) + " KB (was " + Math.round(j.src.length * 0.75 / 1024) + " KB)");
  }
  await b.close();
  report.push("three.min.js " + Math.round(fs.statSync(path.join(OUT, "three.min.js")).size / 1024) + " KB");
  console.log(report.join("\n"));
})().catch(e => { console.error(e); process.exit(1); });
