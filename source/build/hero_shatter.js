  /* ================================================================
     HERO SHATTER — WebGL glass-break of the lanyard sticker
     The sticker is cut into ~200-450 thin triangular prisms (one draw
     call, all motion in the vertex shader). Load: shards fly in and
     assemble. Scroll through the hero: green cracks light up, then the
     sticker bursts outward toward the viewer in a shockwave, with
     glowing dust. Scroll back: it reassembles. Pointer: tilt + local
     cracking under the cursor. Click / tap: a quick shatter pulse.
     Low-power / small screens get fewer shards and less dust.
     Reduced motion: static image. No WebGL: CSS tilt fallback.
     ================================================================ */
  (function initHeroShatter(){
    var wrap = document.getElementById("heroVisual");
    var floatEl = document.getElementById("heroFloat");
    var tilt = document.getElementById("heroTilt");
    var glow = document.getElementById("heroGlow");
    var canvas = document.getElementById("heroGl");
    var img = wrap ? wrap.querySelector(".hero-lanyard-img") : null;
    var shadow = wrap ? wrap.querySelector(".hero-ground-shadow") : null;
    if(!wrap || !img || !canvas || !floatEl) return;
    var dead = false;
    function fallback(){
      dead = true;
      canvas.style.display = "none";
      wrap.classList.remove("hero-gl-on", "hero-gl-pending");
      if(tilt) tilt.style.opacity = "";
      if(glow) glow.style.opacity = "";
      if(shadow) shadow.style.opacity = "";
    }
    if(reduced || typeof THREE === "undefined"){ fallback(); return; }
    /* hide the flat image until the shards take over (no flash) */
    wrap.classList.add("hero-gl-pending");
    (function watchdog(){
      setTimeout(function(){
        if(dead || wrap.classList.contains("hero-gl-on")) return;
        if(currentPage !== "home" || document.hidden) return watchdog(); /* not visible yet: keep waiting */
        fallback();
      }, 4000);
    })();

    function whenReady(cb){
      if(img.complete && img.naturalWidth) cb();
      else img.addEventListener("load", cb, { once: true });
    }

    whenReady(function(){ try{ build(); }catch(err){ if(window.console) console.warn("Hero 3D fell back to the image:", err); fallback(); } });

    function build(){
      var IW = img.naturalWidth, IH = img.naturalHeight, A = IW / IH;
      var W = 1, H = 1 / A;

      /* alpha map: skip shards that would be fully transparent */
      var aw = 160, ah = Math.max(1, Math.round(160 / A));
      var ac = document.createElement("canvas"); ac.width = aw; ac.height = ah;
      var actx = ac.getContext("2d", { willReadFrequently: true });
      actx.drawImage(img, 0, 0, aw, ah);
      var adata = actx.getImageData(0, 0, aw, ah).data;
      function alphaAt(u, v){
        var x = Math.min(aw - 1, Math.max(0, Math.floor(u * aw)));
        var y = Math.min(ah - 1, Math.max(0, Math.floor((1 - v) * ah)));
        return adata[(y * aw + x) * 4 + 3] / 255;
      }
      function uvOf(p){ return [p[0] / W + 0.5, p[1] / H + 0.5]; }
      function mid(p, q){ return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }

      /* jittered grid -> triangles */
      var COLS = lowPower ? 9 : 15, ROWS = Math.max(2, Math.round(COLS / A));
      var pts = [];
      for(var r = 0; r <= ROWS; r++){
        for(var c = 0; c <= COLS; c++){
          var x = c / COLS, y = r / ROWS;
          if(c > 0 && c < COLS) x += (Math.random() - 0.5) * 0.7 / COLS;
          if(r > 0 && r < ROWS) y += (Math.random() - 0.5) * 0.7 / ROWS;
          pts.push([(x - 0.5) * W, (y - 0.5) * H]);
        }
      }
      function P(c, r){ return pts[r * (COLS + 1) + c]; }
      var tris = [];
      for(var rr = 0; rr < ROWS; rr++){
        for(var cc = 0; cc < COLS; cc++){
          var p00 = P(cc, rr), p10 = P(cc + 1, rr), p11 = P(cc + 1, rr + 1), p01 = P(cc, rr + 1);
          if((cc + rr) % 2){ tris.push([p00, p10, p11], [p00, p11, p01]); }
          else { tris.push([p00, p10, p01], [p10, p11, p01]); }
        }
      }

      /* build prism shards */
      var TH = 0.018, OX = 0.05 * W, OY = 0.06 * H;
      var maxD = Math.hypot(0.5 * W + Math.abs(OX), 0.5 * H + Math.abs(OY));
      var pos = [], nor = [], uvs = [], cen = [], rnd = [], axs = [], bar = [], cuvA = [], kindA = [], covA = [];
      var centroids = [];
      tris.forEach(function(t){
        var a = t[0], b = t[1], c = t[2];
        if((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0){ var tmp = b; b = c; c = tmp; }
        var cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
        var samples = [a, b, c, [cx, cy], mid(a, b), mid(b, c), mid(c, a)];
        var mx = 0, sum = 0;
        samples.forEach(function(s){ var q = uvOf(s); var al = alphaAt(q[0], q[1]); if(al > mx) mx = al; sum += al; });
        if(mx < 0.04) return;
        var cover = sum / samples.length;
        var vx = cx - OX, vy = cy - OY, len = Math.hypot(vx, vy) || 0.001;
        var mag = 0.55 + Math.random() * 0.95;
        var dx = vx / len * mag + (Math.random() - 0.5) * 0.35;
        var dy = vy / len * mag + (Math.random() - 0.5) * 0.35;
        var dz = Math.random();
        var delay = Math.min(len / maxD, 1) * 0.85 + Math.random() * 0.15;
        var ax = Math.random() - 0.5, ay = Math.random() - 0.5, az = (Math.random() - 0.5) * 0.6;
        var al2 = Math.hypot(ax, ay, az) || 1; ax /= al2; ay /= al2; az /= al2;
        var cuv = uvOf([cx, cy]);
        centroids.push([cx, cy, delay, vx / len, vy / len]);
        function push(p, z, n, bary, kind){
          pos.push(p[0], p[1], z); nor.push(n[0], n[1], n[2]);
          var q = uvOf(p); uvs.push(q[0], q[1]);
          cen.push(cx, cy, 0); rnd.push(dx, dy, dz, delay); axs.push(ax, ay, az);
          bar.push(bary[0], bary[1], bary[2]); cuvA.push(cuv[0], cuv[1]); kindA.push(kind); covA.push(cover);
        }
        var zf = TH / 2, zb = -TH / 2;
        push(a, zf, [0, 0, 1], [1, 0, 0], 0); push(b, zf, [0, 0, 1], [0, 1, 0], 0); push(c, zf, [0, 0, 1], [0, 0, 1], 0);
        push(a, zb, [0, 0, -1], [1, 0, 0], 1); push(c, zb, [0, 0, -1], [0, 0, 1], 1); push(b, zb, [0, 0, -1], [0, 1, 0], 1);
        [[a, b], [b, c], [c, a]].forEach(function(e){
          var p = e[0], q = e[1], ex = q[0] - p[0], ey = q[1] - p[1], el = Math.hypot(ex, ey) || 1;
          var n = [ey / el, -ex / el, 0], o = [1, 1, 1];
          push(p, zf, n, o, 2); push(p, zb, n, o, 2); push(q, zb, n, o, 2);
          push(p, zf, n, o, 2); push(q, zb, n, o, 2); push(q, zf, n, o, 2);
        });
      });
      if(!centroids.length) throw new Error("no shards");

      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
      renderer.setClearColor(0x000000, 0);
      canvas.addEventListener("webglcontextlost", function(e){ e.preventDefault(); fallback(); });

      var scene = new THREE.Scene();
      var FOV = 35, CAM_Z = 10;
      var camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
      camera.position.set(0, 0, CAM_Z);
      var group = new THREE.Group(); scene.add(group);

      var tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      tex.needsUpdate = true;

      var geo = new THREE.BufferGeometry();
      function attr(name, arr, size){ geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(arr), size)); }
      attr("position", pos, 3); attr("normal", nor, 3); attr("uv", uvs, 2);
      attr("aCentroid", cen, 3); attr("aRand", rnd, 4); attr("aAxis", axs, 3);
      attr("aBary", bar, 3); attr("aCuv", cuvA, 2); attr("aKind", kindA, 1); attr("aCover", covA, 1);

      var uniforms = {
        uMap: { value: tex },
        uProgress: { value: 1 },
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uHover: { value: 0 },
        uSpread: { value: 1 },
        uCrack: { value: new THREE.Color("#00e67a") }
      };
      var mat = new THREE.ShaderMaterial({
        uniforms: uniforms,
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
        vertexShader: [
          "uniform float uProgress; uniform float uTime; uniform vec2 uMouse; uniform float uHover; uniform float uSpread;",
          "attribute vec3 aCentroid; attribute vec4 aRand; attribute vec3 aAxis; attribute vec3 aBary;",
          "attribute vec2 aCuv; attribute float aKind; attribute float aCover;",
          "varying vec2 vUv; varying vec2 vCuv; varying vec3 vBary; varying vec3 vN;",
          "varying float vKind; varying float vP; varying float vCover; varying float vHov;",
          "vec3 rotA(vec3 v, vec3 a, float g){ float s = sin(g), c = cos(g); return v*c + cross(a, v)*s + a*dot(a, v)*(1.0 - c); }",
          "void main(){",
          "  float p = clamp((uProgress - aRand.w * 0.38) / 0.62, 0.0, 1.0);",
          "  float e = 1.0 - pow(1.0 - p, 3.0);",
          "  float hov = uHover * (1.0 - smoothstep(0.0, 0.2, distance(aCuv, uMouse))) * (1.0 - e);",
          "  float g = e * (2.4 + aRand.z * 3.2) + hov * 0.22;",
          "  vec3 local = rotA(position - aCentroid, aAxis, g);",
          "  vec3 n = rotA(normal, aAxis, g);",
          "  vec3 off = vec3(aRand.x, aRand.y, 0.25 + aRand.z * 0.9) * e * uSpread;",
          "  off += vec3(sin(uTime * 0.7 + aRand.w * 23.0), cos(uTime * 0.6 + aRand.w * 17.0), sin(uTime * 0.5 + aRand.x * 9.0)) * 0.03 * e;",
          "  off.z += hov * 0.06;",
          "  vec3 pos = aCentroid + local + off;",
          "  vUv = uv; vCuv = aCuv; vBary = aBary; vN = normalize(normalMatrix * n);",
          "  vKind = aKind; vP = e; vCover = aCover; vHov = hov;",
          "  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);",
          "}"
        ].join("\n"),
        fragmentShader: [
          "uniform sampler2D uMap; uniform float uProgress; uniform vec3 uCrack;",
          "varying vec2 vUv; varying vec2 vCuv; varying vec3 vBary; varying vec3 vN;",
          "varying float vKind; varying float vP; varying float vCover; varying float vHov;",
          "void main(){",
          "  vec4 col;",
          "  if(vKind < 0.5){",
          "    vec4 t = texture2D(uMap, vUv);",
          "    if(t.a < 0.06) discard;",
          "    float edge = 1.0 - smoothstep(0.0, 0.045, min(min(vBary.x, vBary.y), vBary.z));",
          "    float crack = smoothstep(0.0, 0.08, uProgress) * (1.0 - smoothstep(0.45, 0.9, uProgress));",
          "    crack = clamp(crack + smoothstep(0.0, 0.6, vHov), 0.0, 1.0);",
          "    vec3 nn = normalize(vN);",
          "    float lit = 0.78 + 0.34 * max(dot(nn, normalize(vec3(-0.35, 0.55, 0.75))), 0.0);",
          "    vec3 c = t.rgb * mix(1.0, lit, smoothstep(0.0, 0.12, vP));",
          "    float spec = pow(max(dot(nn, normalize(vec3(0.3, 0.4, 1.0))), 0.0), 24.0) * smoothstep(0.05, 0.4, vP);",
          "    c += vec3(spec * 0.35);",
          "    c = mix(c, uCrack * 1.4, edge * crack * 0.85);",
          "    col = vec4(c, t.a);",
          "  } else if(vKind < 1.5){",
          "    vec4 t = texture2D(uMap, vUv);",
          "    if(t.a < 0.06) discard;",
          "    col = vec4(t.rgb * 0.38 + uCrack * 0.08, t.a);",
          "  } else {",
          "    if(vP < 0.01 || vCover < 0.45) discard;",
          "    vec3 s = texture2D(uMap, vCuv).rgb;",
          "    col = vec4(mix(s * 0.55, uCrack, 0.5), 1.0);",
          "  }",
          "  gl_FragColor = col;",
          "  #include <colorspace_fragment>",
          "}"
        ].join("\n")
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      group.add(mesh);

      /* glowing dust released by the break */
      var DN = lowPower ? 240 : 560;
      var palette = ["#00e67a", "#7dffbe", "#2e9bff", "#ffd23f", "#9d8cff", "#ffffff"].map(function(h){ return new THREE.Color(h); });
      var dPos = new Float32Array(DN * 3), dDir = new Float32Array(DN * 4), dCol = new Float32Array(DN * 3);
      var dSize = new Float32Array(DN), dSeed = new Float32Array(DN);
      for(var i = 0; i < DN; i++){
        var s = centroids[Math.floor(Math.random() * centroids.length)];
        dPos[i * 3] = s[0] + (Math.random() - 0.5) * 0.06;
        dPos[i * 3 + 1] = s[1] + (Math.random() - 0.5) * 0.06;
        dPos[i * 3 + 2] = (Math.random() - 0.5) * 0.04;
        var m = 0.9 + Math.random() * 1.6;
        dDir[i * 4] = s[3] * m + (Math.random() - 0.5) * 0.6;
        dDir[i * 4 + 1] = s[4] * m + (Math.random() - 0.5) * 0.6;
        dDir[i * 4 + 2] = 0.15 + Math.random() * 0.7;
        dDir[i * 4 + 3] = s[2];
        var col = palette[Math.floor(Math.random() * palette.length)];
        dCol[i * 3] = col.r; dCol[i * 3 + 1] = col.g; dCol[i * 3 + 2] = col.b;
        dSize[i] = 2 + Math.random() * 4.5;
        dSeed[i] = Math.random();
      }
      var dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
      dGeo.setAttribute("aDir", new THREE.BufferAttribute(dDir, 4));
      dGeo.setAttribute("aColor", new THREE.BufferAttribute(dCol, 3));
      dGeo.setAttribute("aSize", new THREE.BufferAttribute(dSize, 1));
      dGeo.setAttribute("aSeed", new THREE.BufferAttribute(dSeed, 1));
      var dUniforms = {
        uProgress: uniforms.uProgress, uTime: uniforms.uTime, uSpread: uniforms.uSpread,
        uPx: { value: renderer.getPixelRatio() * CAM_Z }
      };
      var dMat = new THREE.ShaderMaterial({
        uniforms: dUniforms,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: [
          "uniform float uProgress; uniform float uTime; uniform float uSpread; uniform float uPx;",
          "attribute vec4 aDir; attribute vec3 aColor; attribute float aSize; attribute float aSeed;",
          "varying vec3 vColor; varying float vA;",
          "void main(){",
          "  float p = clamp((uProgress - aDir.w * 0.38) / 0.62, 0.0, 1.0);",
          "  float e = 1.0 - pow(1.0 - p, 2.0);",
          "  vec3 pos = position + aDir.xyz * e * uSpread * 1.35;",
          "  pos += vec3(sin(uTime * 0.8 + aSeed * 30.0), cos(uTime * 0.7 + aSeed * 21.0), 0.0) * 0.04 * e;",
          "  vec4 mv = modelViewMatrix * vec4(pos, 1.0);",
          "  gl_Position = projectionMatrix * mv;",
          "  gl_PointSize = aSize * uPx / -mv.z;",
          "  vColor = aColor;",
          "  vA = smoothstep(0.02, 0.3, p) * (0.55 + 0.45 * sin(uTime * 2.6 + aSeed * 40.0));",
          "}"
        ].join("\n"),
        fragmentShader: [
          "varying vec3 vColor; varying float vA;",
          "void main(){",
          "  float r = length(gl_PointCoord - 0.5);",
          "  if(r > 0.5) discard;",
          "  gl_FragColor = vec4(vColor, smoothstep(0.5, 0.0, r) * vA);",
          "  #include <colorspace_fragment>",
          "}"
        ].join("\n")
      });
      var dust = new THREE.Points(dGeo, dMat);
      dust.frustumCulled = false;
      group.add(dust);

      /* the drawn image area inside the .hero-visual box (object-fit: contain) */
      function fitRect(b){
        var w = b.width, h = b.height;
        if(w / h > A){ var dw = h * A; return { x: b.left + (w - dw) / 2, y: b.top, w: dw, h: h }; }
        var dh = w / A; return { x: b.left, y: b.top + (h - dh) / 2, w: w, h: dh };
      }

      var lastW = 0, lastH = 0;
      function resize(){
        var w = canvas.clientWidth, h = canvas.clientHeight;
        if(!w || !h || (w === lastW && h === lastH)) return;
        lastW = w; lastH = h;
        renderer.setSize(w, h, false);
        camera.aspect = w / h; camera.updateProjectionMatrix();
      }
      window.addEventListener("resize", resize);

      /* pointer: tilt + cracks under the cursor; click/tap: shatter pulse */
      var fine = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
      var tx = 0, ty = 0, cx = 0, cy = 0, hoverT = 0, hoverC = 0;
      var mU = 0.5, mV = 0.5;
      var t0 = performance.now();
      function elapsed(){ return (performance.now() - t0) / 1000; }
      var burstT0 = -10;
      if(fine){
        window.addEventListener("pointermove", function(e){
          var b = floatEl.getBoundingClientRect();
          if(!b.width) return;
          tx = Math.max(-0.9, Math.min(0.9, (e.clientX - (b.left + b.width / 2)) / b.width));
          ty = Math.max(-0.9, Math.min(0.9, (e.clientY - (b.top + b.height / 2)) / b.height));
          var f = fitRect(b);
          var u = (e.clientX - f.x) / f.w, v = 1 - (e.clientY - f.y) / f.h;
          var inside = u >= 0 && u <= 1 && v >= 0 && v <= 1 && alphaAt(u, v) > 0.1;
          hoverT = inside ? 1 : 0;
          if(inside){ mU = u; mV = v; }
        }, { passive: true });
        document.addEventListener("pointerleave", function(){ tx = 0; ty = 0; hoverT = 0; });
      }
      wrap.addEventListener("click", function(){
        var t = elapsed();
        if(t - burstT0 > 1.7) burstT0 = t;
      });

      var introT0 = 0.15;
      function smooth(a, b, x){ var k = Math.min(Math.max((x - a) / (b - a), 0), 1); return k * k * (3 - 2 * k); }

      var shown = false;
      function frame(){
        if(dead) return;
        requestAnimationFrame(frame);
        if(document.hidden || currentPage !== "home") return;
        var cr = canvas.getBoundingClientRect();
        if(!cr.height) return;
        if(shown && (cr.bottom < 0 || cr.top > window.innerHeight)) return;
        if(window.SBG && window.SBG.booting) t0 = performance.now();   /* play the assembly once the boot screen lifts */
        resize();
        var t = elapsed();

        /* heroProgress is lerped by the CSS layer loop (initHeroVisual) */
        cx += (tx - cx) * 0.065; cy += (ty - cy) * 0.065;
        hoverC += (hoverT - hoverC) * 0.1;

        var k = Math.min(Math.max((t - introT0) / 2.6, 0), 1);
        var intro = Math.pow(1 - k, 3);
        var scrollBreak = smooth(0.04, 0.92, heroProgress);
        var bk = (t - burstT0) / 1.7;
        var burst = bk > 0 && bk < 1 ? Math.sin(Math.PI * bk) * 0.55 : 0;
        var prog = Math.max(intro, scrollBreak, burst);

        /* keep the 3D sticker locked onto the layout box (incl. CSS float) */
        var f = fitRect(floatEl.getBoundingClientRect());
        var ppw = (2 * CAM_Z * Math.tan(FOV * Math.PI / 360)) / cr.height;
        group.position.x = ((f.x + f.w / 2) - (cr.left + cr.width / 2)) * ppw;
        group.position.y = -((f.y + f.h / 2) - (cr.top + cr.height / 2)) * ppw;
        group.scale.setScalar(f.w * ppw);
        group.rotation.y = cx * 0.38 + Math.sin(t * 0.4) * 0.04 * (1 - prog);
        group.rotation.x = cy * 0.3;

        uniforms.uProgress.value = prog;
        uniforms.uTime.value = t;
        uniforms.uHover.value = hoverC;
        uniforms.uMouse.value.set(mU, mV);

        var vis = 1 - Math.min(prog * 1.6, 1);
        if(tilt) tilt.style.opacity = vis.toFixed(3);
        if(glow) glow.style.opacity = (0.35 + 0.65 * vis).toFixed(3);
        if(shadow) shadow.style.opacity = vis.toFixed(3);

        renderer.render(scene, camera);
        if(!shown){ shown = true; wrap.classList.add("hero-gl-on"); wrap.classList.remove("hero-gl-pending"); }
      }
      frame();
    }
  })();
