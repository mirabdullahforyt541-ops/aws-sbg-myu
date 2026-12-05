/* Node smoke test for the hero shatter code: runs it against the real
   Three.js r186 bundle from the site with a stubbed DOM and renderer,
   steps the animation loop, and checks the scene it builds. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const threeSrc = fs.readFileSync(path.join(__dirname, "..", "site", "assets", "three.min.js"), "utf8");
const heroSrc = fs.readFileSync(path.join(__dirname, "hero_shatter.js"), "utf8");

function el(extra){
  const listeners = {};
  return Object.assign({
    style: { setProperty(){} }, classList: {
      set: new Set(),
      add(...c){ c.forEach(x => this.set.add(x)); }, remove(...c){ c.forEach(x => this.set.delete(x)); },
      contains(c){ return this.set.has(c); }
    },
    addEventListener(t, f){ (listeners[t] = listeners[t] || []).push(f); }, _l: listeners,
    getBoundingClientRect(){ return { left: 700, top: 200, width: 460, height: 469, bottom: 669, right: 1160 }; },
    querySelector(){ return null; }, querySelectorAll(){ return []; }
  }, extra || {});
}
const IW = 1047, IH = 1065;
const img = el({ complete: true, naturalWidth: IW, naturalHeight: IH, className: "hero-lanyard-img" });
const shadow = el();
const canvas = el({ clientWidth: 1280, clientHeight: 800,
  getBoundingClientRect(){ return { left: 0, top: 0, width: 1280, height: 800, bottom: 800, right: 1280 }; } });
const wrap = el({ querySelector(s){ return s === ".hero-lanyard-img" ? img : s === ".hero-ground-shadow" ? shadow : null; } });
const els = { heroVisual: wrap, heroFloat: el(), heroTilt: el(), heroGlow: el(), heroGl: canvas };

/* fake alpha: an ellipse of opaque pixels in the middle, transparent corners */
function fakeImageData(w, h){
  const d = new Uint8ClampedArray(w * h * 4);
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){
    const nx = (x / w - 0.5) / 0.42, ny = (y / h - 0.5) / 0.45;
    d[(y * w + x) * 4 + 3] = nx * nx + ny * ny < 1 ? 255 : 0;
  }
  return { data: d };
}
const document = {
  getElementById: id => els[id] || null,
  createElement: tag => tag === "canvas"
    ? { width: 0, height: 0, getContext: () => ({ drawImage(){}, getImageData: (x, y, w, h) => fakeImageData(w, h) }) }
    : el(),
  addEventListener(){}, hidden: false
};
let rafQ = [];
const ctx = {
  console, Math, Float32Array, Uint8ClampedArray, Uint16Array, Uint32Array, Int32Array, Uint8Array, Int8Array, Int16Array,
  Array, Object, JSON, Error, Map, Set, WeakMap, Symbol, Number, String, Boolean, Date, Promise, ArrayBuffer, DataView,
  document, setTimeout: () => 0, performance: { now: () => Date.now() },
  requestAnimationFrame: f => rafQ.push(f),
  matchMedia: () => ({ matches: true }),
  devicePixelRatio: 2, innerHeight: 800, innerWidth: 1280,
  addEventListener(){}, CustomEvent: function(){},
};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(threeSrc, ctx);
const THREE = ctx.THREE;
if(!THREE) throw new Error("THREE global missing");

let renders = 0, lastScene = null;
THREE.WebGLRenderer = function(){
  return { setPixelRatio(){}, setClearColor(){}, setSize(){}, getPixelRatio: () => 2,
    capabilities: { getMaxAnisotropy: () => 8 }, render(s){ renders++; lastScene = s; } };
};
vm.runInContext(
  "var reduced=false, lowPower=" + (process.argv[2] === "low") + ", DPR_CAP=2, currentPage='home', heroProgress=0, targetProgress=0;\n" + heroSrc,
  ctx
);

function step(n, clockOffset){ for(let i = 0; i < n; i++){ const q = rafQ; rafQ = []; q.forEach(f => f()); } }
step(3);
const group = lastScene.children[0];
const mesh = group.children[0], dust = group.children[1];
const geo = mesh.geometry;
const verts = geo.attributes.position.count;
const shards = verts / 24;
const u = mesh.material.uniforms;
const report = {
  renders, shards, verts, dustPoints: dust.geometry.attributes.position.count,
  attrs: Object.keys(geo.attributes).join(","),
  glOnClass: wrap.classList.contains("hero-gl-on"),
  pendingRemoved: !wrap.classList.contains("hero-gl-pending"),
  introProgressAtStart: +u.uProgress.value.toFixed(3),
  groupScale: +group.scale.x.toFixed(3), groupPos: [+group.position.x.toFixed(3), +group.position.y.toFixed(3)],
  nanInAttrs: Object.values(geo.attributes).some(a => Array.from(a.array).some(v => !isFinite(v)))
};
/* scroll-driven break */
ctx.heroProgress = 1; vm.runInContext("heroProgress=1", ctx); step(2);
report.progressAtFullScroll = +u.uProgress.value.toFixed(3);
report.tiltOpacityBroken = els.heroTilt.style.opacity;
console.log(JSON.stringify(report, null, 2));
if(!report.glOnClass || report.nanInAttrs || shards < 50 || report.progressAtFullScroll < 0.99) process.exit(1);
console.log("SMOKE TEST PASSED");
