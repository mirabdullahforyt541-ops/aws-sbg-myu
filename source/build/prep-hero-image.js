/* Builds a transparent sticker cut-out from attachments/hero-hq.png (opaque white background).

   1. Background = whitish pixels flood-filled from the image border.
   2. Large pure-white areas enclosed by the lanyard (the loop holes) also become background;
      off-white enclosed areas (the lavender ghost, highlights) are kept.
   3. The remaining artwork is grown by R px (chamfer distance) to give the white die-cut
      sticker border, with a soft 1.5 px anti-aliased edge.
   Output: attachments/hero-hq-cutout.webp (alpha WebP) and a preview on the site's
   dark background in .kiro/artifacts/screenshots/hero-hq-cutout-preview.png. */
const fs = require("fs");
const path = require("path");
const { chromium } = require("/root/.nvm/versions/node/v22.23.4/lib/node_modules/@playwright/mcp/node_modules/playwright-core");
const EXE = "/inner_container/opt/playwright/chromium_headless_shell-1232/chrome-headless-shell-linux64/chrome-headless-shell";
const A = path.join(__dirname, "..", "attachments");
const OUT = path.join(__dirname, "..", ".kiro", "artifacts", "screenshots");
const opts = { quality: 0.93, T: 30, holeWhite: 9, holeArea: 900, R: 11 };

(async () => {
  const b = await chromium.launch({ executablePath: EXE });
  const p = await b.newPage();
  const src = "data:image/png;base64," + fs.readFileSync(path.join(A, "hero-hq.png")).toString("base64");
  const r = await p.evaluate(async ({ src, o }) => {
    const img = new Image(); img.src = src; await img.decode();
    const W = img.naturalWidth, H = img.naturalHeight, N = W * H;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, W, H), d = id.data;
    const dist = new Uint8Array(N);
    for(let i = 0; i < N; i++){ const k = i * 4; dist[i] = 255 - Math.min(d[k], d[k + 1], d[k + 2]); }
    const whitish = i => dist[i] < o.T;

    const bg = new Uint8Array(N), stack = new Int32Array(N);
    function flood(seed, mark, test){
      let sp = 0, count = 0, sum = 0; stack[sp++] = seed; mark[seed] = 1;
      const pix = [];
      while(sp){
        const i = stack[--sp]; count++; sum += dist[i]; pix.push(i);
        const x = i % W, y = (i / W) | 0;
        if(x > 0 && !mark[i - 1] && test(i - 1)){ mark[i - 1] = 1; stack[sp++] = i - 1; }
        if(x < W - 1 && !mark[i + 1] && test(i + 1)){ mark[i + 1] = 1; stack[sp++] = i + 1; }
        if(y > 0 && !mark[i - W] && test(i - W)){ mark[i - W] = 1; stack[sp++] = i - W; }
        if(y < H - 1 && !mark[i + W] && test(i + W)){ mark[i + W] = 1; stack[sp++] = i + W; }
      }
      return { count, mean: sum / count, pix };
    }
    for(let x = 0; x < W; x++){ for(const y of [0, H - 1]){ const i = y * W + x; if(!bg[i] && whitish(i)) flood(i, bg, whitish); } }
    for(let y = 0; y < H; y++){ for(const x of [0, W - 1]){ const i = y * W + x; if(!bg[i] && whitish(i)) flood(i, bg, whitish); } }

    /* enclosed whitish regions: pure white + big = a hole in the artwork */
    const seen = new Uint8Array(N); let holes = 0, kept = 0;
    for(let i = 0; i < N; i++){
      if(bg[i] || seen[i] || !whitish(i)) continue;
      const comp = flood(i, seen, j => !bg[j] && whitish(j));
      if(comp.count > o.holeArea && comp.mean < o.holeWhite){ comp.pix.forEach(j => { bg[j] = 1; }); holes++; } else kept++;
    }

    /* chamfer distance (in px) from artwork, then grow by R for the sticker border */
    const INF = 1e6, D = new Float32Array(N);
    for(let i = 0; i < N; i++) D[i] = bg[i] ? INF : 0;
    const a = 1, dg = Math.SQRT2;
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){
      const i = y * W + x; let v = D[i];
      if(x > 0) v = Math.min(v, D[i - 1] + a);
      if(y > 0){ v = Math.min(v, D[i - W] + a); if(x > 0) v = Math.min(v, D[i - W - 1] + dg); if(x < W - 1) v = Math.min(v, D[i - W + 1] + dg); }
      D[i] = v;
    }
    for(let y = H - 1; y >= 0; y--) for(let x = W - 1; x >= 0; x--){
      const i = y * W + x; let v = D[i];
      if(x < W - 1) v = Math.min(v, D[i + 1] + a);
      if(y < H - 1){ v = Math.min(v, D[i + W] + a); if(x < W - 1) v = Math.min(v, D[i + W + 1] + dg); if(x > 0) v = Math.min(v, D[i + W - 1] + dg); }
      D[i] = v;
    }
    let opaque = 0;
    for(let i = 0; i < N; i++){
      const al = Math.max(0, Math.min(1, (o.R + 0.75 - D[i]) / 1.5));
      d[i * 4 + 3] = Math.round(al * 255);
      if(al > 0.5) opaque++;
      if(al > 0 && al < 1 && D[i] > 0){ d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; } /* clean white rim */
    }
    g.putImageData(id, 0, 0);
    const webp = c.toDataURL("image/webp", o.quality);
    const pv = document.createElement("canvas"); pv.width = W; pv.height = H;
    const pg = pv.getContext("2d"); pg.fillStyle = "#070b0a"; pg.fillRect(0, 0, W, H); pg.drawImage(c, 0, 0);
    return { W, H, holes, keptEnclosed: kept, coverage: +(opaque / N).toFixed(3), webp, preview: pv.toDataURL("image/png") };
  }, { src, o: opts });
  fs.writeFileSync(path.join(A, "hero-hq-cutout.webp"), Buffer.from(r.webp.split(",")[1], "base64"));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "hero-hq-cutout-preview.png"), Buffer.from(r.preview.split(",")[1], "base64"));
  delete r.webp; delete r.preview;
  r.webpBytes = fs.statSync(path.join(A, "hero-hq-cutout.webp")).size;
  console.log(JSON.stringify(r));
  await b.close();
})();
