  /* ================================================================
     3D ACROSS EVERY PAGE
     Each page registers its scene with onPage3D(); scenes are built the
     first time their page is shown (so hidden pages cost nothing), and
     each loop only renders while its page is active and its canvas is
     on-screen. Reduced motion: one static frame. No WebGL: CSS fallback.
     ================================================================ */
  var PAGE3D = {}, PAGE3D_BUILT = {}, PAGE_STAGES = {};
  var SITE = window.SBG = window.SBG || {};   /* small shared API between the 3D scenes and the UI */
  var finePointer = window.matchMedia("(hover:hover) and (pointer:fine)").matches;
  function onPage3D(name, fn){ (PAGE3D[name] = PAGE3D[name] || []).push(fn); }
  function runPageInits(name){
    if(!PAGE3D || !PAGE3D[name] || PAGE3D_BUILT[name]) return;
    PAGE3D_BUILT[name] = true;
    PAGE3D[name].forEach(function(fn){ setTimeout(function(){ try{ fn(); }catch(err){ if(window.console) console.warn("3D scene failed", err); } }, 0); });
  }
  /* On low-power devices, free the GPU memory of a page's scenes when the visitor leaves
     it; they are rebuilt on the next visit. Desktop keeps them warm (they are paused). */
  function leavePage3D(name){
    if(!lowPower || !PAGE_STAGES || !PAGE_STAGES[name]) return;
    PAGE_STAGES[name].forEach(function(st){ st.dispose(); });
    PAGE_STAGES[name] = [];
    PAGE3D_BUILT[name] = false;
  }
  function disposeScene(obj){
    obj.traverse(function(o){
      if(o.geometry) o.geometry.dispose();
      if(o.material){ [].concat(o.material).forEach(function(m){ for(var k in m){ if(m[k] && m[k].isTexture && !m[k].userData.shared) m[k].dispose(); } m.dispose(); }); }
    });
  }
  function clamp01(x){ return x < 0 ? 0 : x > 1 ? 1 : x; }
  function easeOut(x){ x = clamp01(x); return 1 - Math.pow(1 - x, 3); }

  function stage3D(canvas, page, opts){
    opts = opts || {};
    if(typeof THREE === "undefined" || !canvas) return null;
    var renderer;
    try{ renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
    catch(err){ return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
    renderer.setClearColor(0x000000, 0);
    var scene = new THREE.Scene();
    var camera = opts.ortho
      ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
      : new THREE.PerspectiveCamera(opts.fov || 35, 1, 0.1, 100);
    var host = opts.host || canvas.parentElement;
    var st = { renderer: renderer, scene: scene, camera: camera, w: 0, h: 0, canvas: canvas,
               mx: 0, my: 0, cx: 0, cy: 0, px: -1, py: -1, inside: false, t: 0, dt: 0.016, alive: true, onResize: null, composer: null };
    (PAGE_STAGES[page] = PAGE_STAGES[page] || []).push(st);
    st.render = function(){ if(st.composer) st.composer.render(); else renderer.render(scene, camera); };
    /* optional bloom: needs an opaque clear colour (bloom drops alpha) */
    st.enableBloom = function(clearHex, strength, radius, threshold){
      if(lowPower || reduced || !THREE.EffectComposer || !THREE.UnrealBloomPass) return false;
      renderer.setClearColor(clearHex, 1);
      var comp = new THREE.EffectComposer(renderer);
      comp.addPass(new THREE.RenderPass(scene, camera));
      st.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), strength, radius, threshold);
      comp.addPass(st.bloom);
      if(THREE.OutputPass) comp.addPass(new THREE.OutputPass());
      st.composer = comp;
      return true;
    };
    st.dispose = function(){
      st.alive = false;
      disposeScene(scene);
      if(st.composer && st.composer.dispose) st.composer.dispose();
      renderer.dispose();
      if(renderer.forceContextLoss) renderer.forceContextLoss();
      /* a lost canvas can't host a new context, so swap in a fresh one for the rebuild */
      var fresh = canvas.cloneNode(false);
      if(canvas.parentNode) canvas.parentNode.replaceChild(fresh, canvas);
      if(st.onDispose) st.onDispose();
    };
    st.resize = function(){
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if(!w || !h || (w === st.w && h === st.h)) return;
      st.w = w; st.h = h;
      renderer.setSize(w, h, false);
      if(st.composer){ st.composer.setPixelRatio(renderer.getPixelRatio()); st.composer.setSize(w, h); }
      if(opts.ortho){
        var a = w / h, s = opts.orthoSize || 5;
        if(a < 1) s = s / Math.max(a, 0.55);
        camera.left = -s * a; camera.right = s * a; camera.top = s; camera.bottom = -s;
      } else camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if(st.onResize) st.onResize(w, h);
    };
    function setPointer(e){
      var b = host.getBoundingClientRect();
      st.px = e.clientX - b.left; st.py = e.clientY - b.top;
      st.mx = (st.px / b.width - 0.5) * 2; st.my = (st.py / b.height - 0.5) * 2;
      st.inside = true;
    }
    if(finePointer){
      host.addEventListener("pointermove", setPointer, { passive: true });
      host.addEventListener("pointerleave", function(){ st.mx = 0; st.my = 0; st.inside = false; });
    }
    st.setPointer = setPointer;
    canvas.addEventListener("webglcontextlost", function(e){
      e.preventDefault(); st.alive = false; canvas.style.display = "none";
      if(opts.onFail) opts.onFail();
    });
    var last = performance.now(), t0 = last;
    st.start = function(update){
      if(reduced){
        var still = function(){ if(!st.alive) return; st.w = 0; st.resize(); if(!st.w) return; update(st); st.render(); };
        still(); window.addEventListener("resize", still);
        window.addEventListener("hashchange", function(){ setTimeout(still, 60); });
        return;
      }
      (function frame(){
        if(!st.alive) return;
        requestAnimationFrame(frame);
        var now = performance.now();
        st.dt = Math.min((now - last) / 1000, 0.05); last = now;
        if(document.hidden || currentPage !== page) return;
        var r = canvas.getBoundingClientRect();
        if(!r.height || r.bottom < 0 || r.top > window.innerHeight) return;
        st.resize();
        st.t = (now - t0) / 1000;
        st.cx += (st.mx - st.cx) * 0.06; st.cy += (st.my - st.cy) * 0.06;
        st.rect = r;
        update(st);
        st.render();
      })();
    };
    return st;
  }

  function addLights(scene, strength){
    var k = strength || 1;
    scene.add(new THREE.AmbientLight(0xffffff, 0.55 * k));
    var key = new THREE.DirectionalLight(0xffffff, 1.7 * k); key.position.set(3, 5, 6); scene.add(key);
    var green = new THREE.PointLight(0x00e67a, 40 * k, 40, 2); green.position.set(-4, -2, 5); scene.add(green);
    var blue = new THREE.PointLight(0x2e9bff, 30 * k, 40, 2); blue.position.set(5, 3, 3); scene.add(blue);
  }

  var glowTex = null;
  function glowSprite(hex, scale, opacity){
    if(!glowTex){
      var cv = document.createElement("canvas"); cv.width = cv.height = 128;
      var g = cv.getContext("2d"), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.25, "rgba(255,255,255,.45)"); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
      glowTex = new THREE.CanvasTexture(cv); glowTex.userData.shared = true;
    }
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hex, transparent: true, opacity: opacity == null ? 0.5 : opacity,
      blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.scale.set(scale, scale, 1);
    return sp;
  }

  /* ---------- the logo as a 3D object: four extruded pin bars + a die ---------- */
  var CHIP_POLYS = (function(){
    var top = [[2,0],[3,0],[3,1],[4,1],[4,0],[5,0],[5,1],[6,1],[6,0],[7,0],[7,2],[2,2]];
    var left = [[0,2],[2,2],[2,7],[0,7],[0,6],[1,6],[1,5],[0,5],[0,4],[1,4],[1,3],[0,3]];
    return [top, top.map(function(p){ return [p[0], 9 - p[1]]; }),
            left, left.map(function(p){ return [9 - p[0], p[1]]; })];
  })();
  var dieTex = null;
  function getDieTexture(){
    if(dieTex) return dieTex;
    var cv = document.createElement("canvas"); cv.width = cv.height = 512;
    var g = cv.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512);
    g.lineCap = "round"; g.lineJoin = "round";
    for(var i = 0; i < 30; i++){
      var x = 56 + Math.floor(Math.random() * 11) * 40, y = 56 + Math.floor(Math.random() * 11) * 40;
      g.strokeStyle = "rgba(0,230,122," + (0.25 + Math.random() * 0.35) + ")"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, y);
      for(var k = 0; k < 3; k++){
        if(Math.random() < 0.5) x = 56 + Math.floor(Math.random() * 11) * 40; else y = 56 + Math.floor(Math.random() * 11) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = "rgba(125,255,190,.85)"; g.beginPath(); g.arc(x, y, 5, 0, 6.283); g.fill();
    }
    g.fillStyle = "#000"; g.fillRect(136, 176, 240, 160);
    g.strokeStyle = "rgba(0,230,122,.9)"; g.lineWidth = 6; g.strokeRect(20, 20, 472, 472);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "rgba(238,247,241,.96)"; g.font = "900 78px Archivo, system-ui, sans-serif"; g.fillText("SBG", 256, 238);
    g.fillStyle = "rgba(0,230,122,1)"; g.font = "700 34px 'JetBrains Mono', monospace"; g.fillText("MYU", 256, 302);
    dieTex = new THREE.CanvasTexture(cv);
    dieTex.colorSpace = THREE.SRGBColorSpace; dieTex.userData.shared = true;
    return dieTex;
  }
  function makeChip(size){
    var u = size / 9, grp = new THREE.Group();
    var pinMat = new THREE.MeshStandardMaterial({ color: 0x00e67a, emissive: 0x00e67a, emissiveIntensity: 0.3, metalness: 0.4, roughness: 0.28 });
    CHIP_POLYS.forEach(function(poly){
      var s = new THREE.Shape();
      poly.forEach(function(p, i){ var x = (p[0] - 4.5) * u, y = (4.5 - p[1]) * u; if(i) s.lineTo(x, y); else s.moveTo(x, y); });
      var geo = new THREE.ExtrudeGeometry(s, { depth: u * 0.8, bevelEnabled: true, bevelThickness: u * 0.07, bevelSize: u * 0.05, bevelSegments: 2, curveSegments: 1 });
      geo.translate(0, 0, -u * 0.4);
      grp.add(new THREE.Mesh(geo, pinMat));
    });
    var side = new THREE.MeshStandardMaterial({ color: 0x0a1210, metalness: 0.7, roughness: 0.3 });
    var face = new THREE.MeshStandardMaterial({ color: 0x0b1411, metalness: 0.5, roughness: 0.35,
      emissive: 0xffffff, emissiveMap: getDieTexture(), emissiveIntensity: 1 });
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(u * 4.7, u * 4.7, u * 0.6), [side, side, side, side, face, face]));
    return { group: grp, pinMat: pinMat, face: face, u: u };
  }

  /* ================================================================
     HOME — the chip wired to AWS services, with live data pulses
     ================================================================ */
  onPage3D("home", function initChipBoard(){
    var stage = document.getElementById("chipStage"), canvas = document.getElementById("chipGl");
    var labelsBox = document.getElementById("chipLabels");
    if(!stage || !canvas) return;
    function fail(){ stage.classList.add("no-gl"); }
    var st = stage3D(canvas, "home", { host: stage, fov: 32, onFail: fail });
    if(!st){ fail(); return; }
    if(labelsBox) labelsBox.innerHTML = "";
    var scene = st.scene, camera = st.camera;
    camera.position.set(0, 0, 13);
    addLights(scene);
    /* light bloom on capable desktops; the canvas then paints its own background + grid */
    if(st.enableBloom(0x08100c, 0.7, 0.45, 0.62)){
      stage.classList.add("bloom-on");
      var bgGrid = new THREE.GridHelper(40, 80, 0x00e67a, 0x00e67a);
      bgGrid.material.transparent = true; bgGrid.material.opacity = 0.09;
      bgGrid.rotation.x = Math.PI / 2; bgGrid.position.z = -2.5;
      scene.add(bgGrid);
    }
    var root = new THREE.Group(); scene.add(root);
    var halo = glowSprite(0x00e67a, 7, 0.28); halo.position.z = -1.5; root.add(halo);
    var chip = makeChip(2.7); root.add(chip.group);
    var u = chip.u;

    var SERVICES = [
      { n: "EC2", d: "Virtual servers", c: "#ff9900", side: -1, y: 1.75, pin: 2 },
      { n: "S3", d: "Object storage", c: "#00e67a", side: -1, y: 0, pin: 0 },
      { n: "DynamoDB", d: "NoSQL database", c: "#2e9bff", side: -1, y: -1.75, pin: -2 },
      { n: "Lambda", d: "Serverless code", c: "#ffd23f", side: 1, y: 1.75, pin: 2 },
      { n: "Bedrock", d: "Generative AI", c: "#9d8cff", side: 1, y: 0, pin: 0 },
      { n: "API Gateway", d: "APIs for your apps", c: "#12c2a0", side: 1, y: -1.75, pin: -2 }
    ];
    var nodeGeo = new THREE.BoxGeometry(0.62, 0.62, 0.3);
    var traceMat = new THREE.LineBasicMaterial({ color: 0x00e67a, transparent: true, opacity: 0.45 });
    var pulseCount = SERVICES.length * 3;
    var pulsePos = new Float32Array(pulseCount * 3), pulseCol = new Float32Array(pulseCount * 3);
    SERVICES.forEach(function(s, i){
      var col = new THREE.Color(s.c);
      var nx = s.side * 4.3, ny = s.y;
      var mesh = new THREE.Mesh(nodeGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, metalness: 0.3, roughness: 0.35 }));
      mesh.position.set(nx, ny, 0);
      var edges = new THREE.LineSegments(new THREE.EdgesGeometry(nodeGeo), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
      mesh.add(edges);
      root.add(mesh);
      var glow = glowSprite(col, 1.6, 0.35); glow.position.set(nx, ny, -0.2); root.add(glow);
      s.mesh = mesh; s.glow = glow; s.col = col;
      /* trace: pin tip -> elbow -> node, like a PCB route */
      var px = s.side * 4.55 * u, py = s.pin * u, ex = s.side * 2.35;
      var pts = [new THREE.Vector3(px, py, 0), new THREE.Vector3(ex - s.side * 0.25, py, 0),
                 new THREE.Vector3(ex, py + (ny - py) * 0.15, 0), new THREE.Vector3(ex, ny, 0), new THREE.Vector3(nx - s.side * 0.31, ny, 0)];
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), traceMat));
      var lens = [0], tot = 0;
      for(var k = 1; k < pts.length; k++){ tot += pts[k].distanceTo(pts[k - 1]); lens.push(tot); }
      s.pts = pts; s.lens = lens; s.tot = tot;
      for(var p = 0; p < 3; p++){
        var j = (i * 3 + p) * 3;
        pulseCol[j] = col.r; pulseCol[j + 1] = col.g; pulseCol[j + 2] = col.b;
      }
      if(labelsBox){
        var lab = document.createElement("div");
        lab.className = "chip-label";
        lab.style.setProperty("--c", s.c);
        lab.innerHTML = "<b>" + s.n + "</b><span>" + s.d + "</span>";
        lab.addEventListener("pointerenter", function(){ hoverIdx = i; });
        lab.addEventListener("pointerleave", function(){ hoverIdx = -1; });
        labelsBox.appendChild(lab); s.label = lab;
      }
    });
    var pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(pulseCol, 3));
    var pulses = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.32, map: glowTex, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false }));
    root.add(pulses);
    function along(s, f, out){
      var d = f * s.tot;
      for(var k = 1; k < s.lens.length; k++){
        if(d <= s.lens[k]){ var a = (d - s.lens[k - 1]) / (s.lens[k] - s.lens[k - 1] || 1); out.lerpVectors(s.pts[k - 1], s.pts[k], a); return out; }
      }
      return out.copy(s.pts[s.pts.length - 1]);
    }
    var hoverIdx = -1, tmp = new THREE.Vector3(), proj = new THREE.Vector3();
    var spinIn = 1;
    st.onResize = function(w, h){
      var visW = 2 * 13 * Math.tan(16 * Math.PI / 180) * (w / h);
      root.scale.setScalar(Math.min(1, visW / 11));
    };
    st.start(function(s){
      var t = s.t;
      var active = hoverIdx >= 0 ? hoverIdx : Math.floor(t / 2.4) % SERVICES.length;
      if(reduced) active = -1;
      var vh = window.innerHeight || 800, r = s.rect || canvas.getBoundingClientRect();
      var seen = clamp01((vh - r.top) / (vh * 0.8));
      spinIn = reduced ? 0 : Math.min(spinIn, 1 - easeOut(seen));
      root.rotation.y = s.cx * 0.3 + Math.sin(t * 0.3) * 0.06;
      root.rotation.x = s.cy * 0.22;
      chip.group.rotation.y = spinIn * Math.PI * 1.5 + Math.sin(t * 0.6) * 0.12;
      chip.group.rotation.x = Math.sin(t * 0.45) * 0.08;
      chip.pinMat.emissiveIntensity = 0.26 + 0.12 * Math.sin(t * 2);
      SERVICES.forEach(function(sv, i){
        var on = i === active;
        sv.mesh.rotation.y = t * 0.6 + i;
        sv.mesh.rotation.x = Math.sin(t * 0.8 + i) * 0.3;
        var sc = sv.mesh.scale.x + ((on ? 1.25 : 1) - sv.mesh.scale.x) * 0.12;
        sv.mesh.scale.setScalar(sc);
        sv.glow.material.opacity = on ? 0.75 : 0.3;
        for(var p = 0; p < 3; p++){
          var f = reduced ? (p + 0.5) / 3 : ((t * (on ? 0.55 : 0.28) + p / 3 + i * 0.13) % 1);
          along(sv, f, tmp);
          pulsePos[(i * 3 + p) * 3] = tmp.x; pulsePos[(i * 3 + p) * 3 + 1] = tmp.y; pulsePos[(i * 3 + p) * 3 + 2] = 0.05;
        }
        if(sv.label){
          proj.copy(sv.mesh.position); sv.mesh.parent.localToWorld(proj); proj.project(camera);
          var x = (proj.x * 0.5 + 0.5) * s.w, y = (-proj.y * 0.5 + 0.5) * s.h + 30 * root.scale.x + 8;
          sv.label.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,0)";
          sv.label.classList.toggle("on", on);
        }
      });
      pGeo.attributes.position.needsUpdate = true;
    });
  });

  /* ================================================================
     ABOUT — "Cloud City": an isometric town where every building is
     an AWS service from our labs. Buildings rise as the stage scrolls
     in, data packets drive between them, hover/tap shows what it is.
     ================================================================ */
  onPage3D("about", function initCloudCity(){
    var stage = document.getElementById("cityStage"), canvas = document.getElementById("cityGl");
    var tip = document.getElementById("cityTip"), panel = document.getElementById("cityPanel");
    var dayBtn = document.getElementById("cityDayNight");
    if(!stage || !canvas) return;
    function fail(){ stage.classList.add("no-gl"); }
    var st = stage3D(canvas, "about", { host: stage, ortho: true, orthoSize: 3.75, onFail: fail });
    if(!st){ fail(); return; }
    var scene = st.scene, camera = st.camera;
    var CAM_OFF = new THREE.Vector3(8, 7.2, 8);
    var look = new THREE.Vector3(0, 0.5, 0), lookTarget = look.clone();
    camera.position.copy(look).add(CAM_OFF); camera.lookAt(look);
    var amb = new THREE.AmbientLight(0xffffff, 0.5); scene.add(amb);
    var sun = new THREE.DirectionalLight(0xfff3d6, 0.9); sun.position.set(4, 8, 3); scene.add(sun);
    var moonG = new THREE.PointLight(0x00e67a, 40, 40, 2); moonG.position.set(-4, 3, 5); scene.add(moonG);
    var moonB = new THREE.PointLight(0x2e9bff, 30, 40, 2); moonB.position.set(5, 3, -2); scene.add(moonB);
    var root = new THREE.Group(); scene.add(root);

    var floorMat = new THREE.MeshStandardMaterial({ color: 0x07100c, roughness: 0.9 });
    var floor = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 9.4), floorMat);
    floor.rotation.x = -Math.PI / 2; root.add(floor);
    var grid = new THREE.GridHelper(9.4, 20, 0x00e67a, 0x00e67a);
    grid.material.transparent = true; grid.material.opacity = 0.16; grid.position.y = 0.005; root.add(grid);
    var rim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(9.4, 0.12, 9.4)), new THREE.LineBasicMaterial({ color: 0x00e67a, transparent: true, opacity: 0.6 }));
    rim.position.y = -0.06; root.add(rim);

    var winCv = document.createElement("canvas"); winCv.width = 64; winCv.height = 128;
    var wg = winCv.getContext("2d"); wg.fillStyle = "#000"; wg.fillRect(0, 0, 64, 128);
    for(var wy = 10; wy < 124; wy += 14) for(var wx = 8; wx < 60; wx += 14){
      wg.fillStyle = Math.random() > 0.3 ? "#fff" : "#333"; wg.fillRect(wx, wy, 8, 6);
    }
    var winTex = new THREE.CanvasTexture(winCv);

    var B = [
      { n: "Amazon EC2", k: "ec2", d: "Virtual servers you launch, size and scale yourself.", lab: "Launch a virtual server, connect to it and host a small web app.", url: "https://aws.amazon.com/ec2/", c: "#ff9900", x: -2.5, z: -1.3, w: 1.2, dd: 1.2, h: 1.8 },
      { n: "Amazon S3", k: "s3", d: "Object storage for files, backups and static websites.", lab: "Create a bucket, lock down access and publish a static website.", url: "https://aws.amazon.com/s3/", c: "#00e67a", x: 0.3, z: -2.6, w: 1.5, dd: 1.0, h: 0.9 },
      { n: "AWS Lambda", k: "lambda", d: "Run code without servers. Pay only when it runs.", lab: "Write a function that reacts to an upload or an API call.", url: "https://aws.amazon.com/lambda/", c: "#ffd23f", x: 2.6, z: -0.9, w: 1.0, dd: 1.0, h: 1.4 },
      { n: "Amazon Bedrock", k: "bedrock", d: "Build generative AI apps on foundation models.", lab: "Prompt a foundation model and wire it into a simple app.", url: "https://aws.amazon.com/bedrock/", c: "#9d8cff", x: 0, z: 0.3, w: 1.5, dd: 1.5, h: 2.7 },
      { n: "Amazon DynamoDB", k: "dynamodb", d: "Fast NoSQL database that scales with your app.", lab: "Model a table and read and write items from your code.", url: "https://aws.amazon.com/dynamodb/", c: "#2e9bff", x: -2.4, z: 1.7, w: 1.2, dd: 1.2, h: 1.1 },
      { n: "Amazon API Gateway", k: "apigw", d: "Turn your functions into secure public APIs.", lab: "Put an HTTPS endpoint in front of a Lambda function.", url: "https://aws.amazon.com/api-gateway/", c: "#12c2a0", x: 2.4, z: 2.0, w: 1.1, dd: 1.0, h: 0.8 },
      { n: "Amazon CloudFront", k: "cloudfront", d: "Deliver your site fast, anywhere in the world.", lab: "Serve an S3 website through a global CDN with HTTPS.", url: "https://aws.amazon.com/cloudfront/", c: "#7dffbe", x: -0.1, z: 3.0, w: 1.0, dd: 0.9, h: 0.6 }
    ];
    var bodies = [];
    B.forEach(function(b, i){
      var col = new THREE.Color(b.c);
      var geo = new THREE.BoxGeometry(b.w, b.h, b.dd); geo.translate(0, b.h / 2, 0);
      var mat = new THREE.MeshStandardMaterial({ color: 0x0e1714, metalness: 0.3, roughness: 0.6, emissive: col, emissiveMap: winTex, emissiveIntensity: 0.55 });
      var body = new THREE.Mesh(geo, mat);
      body.position.set(b.x, 0, b.z);
      body.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: col })));
      var roof = new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.86, b.dd * 0.86), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5 }));
      roof.rotation.x = -Math.PI / 2; roof.position.y = b.h + 0.01; body.add(roof);
      body.userData.i = i;
      root.add(body);
      b.body = body; b.mat = mat; b.roof = roof; b.lift = 0; b.col = col;
      bodies.push(body);
    });

    /* roads between services; glowing request packets ride them (EC2 <-> S3 <-> Lambda first) */
    var LINKS = [[0, 1], [1, 2], [1, 3], [0, 3], [2, 3], [4, 0], [5, 2], [6, 1], [5, 3], [4, 6]];
    var roadMat = new THREE.LineBasicMaterial({ color: 0x00e67a, transparent: true, opacity: 0.5 });
    var packetGeo = new THREE.BoxGeometry(0.14, 0.1, 0.14);
    var packets = [];
    LINKS.forEach(function(l, i){
      var a = B[l[0]], b = B[l[1]];
      var pts = [new THREE.Vector3(a.x, 0.03, a.z), new THREE.Vector3(b.x, 0.03, a.z), new THREE.Vector3(b.x, 0.03, b.z)];
      root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), roadMat));
      var l1 = pts[0].distanceTo(pts[1]), l2 = pts[1].distanceTo(pts[2]);
      var n = i < 2 ? 3 : 2;
      for(var k = 0; k < n; k++){
        var col = k % 2 ? b.col : a.col;
        var m = new THREE.Mesh(packetGeo, new THREE.MeshBasicMaterial({ color: col }));
        m.add(glowSprite(col, 0.55, 0.8));
        root.add(m);
        packets.push({ m: m, pts: pts, l1: l1, tot: l1 + l2, off: k / n + i * 0.11, dir: k % 2 ? -1 : 1, sp: 0.16 + (i % 3) * 0.05 });
      }
    });

    /* day / night */
    var night = 1, nightTarget = 1;
    var NIGHT_FLOOR = new THREE.Color(0x07100c), DAY_FLOOR = new THREE.Color(0x24382f);
    function setNight(on){
      nightTarget = on ? 1 : 0;
      stage.classList.toggle("is-day", !on);
      if(dayBtn){ dayBtn.setAttribute("aria-pressed", on ? "false" : "true"); dayBtn.querySelector("span").textContent = on ? "Night" : "Day"; }
      if(reduced) night = nightTarget;
    }
    if(dayBtn) dayBtn.onclick = function(){ setNight(nightTarget < 0.5); if(SITE.sound) SITE.sound("toggle"); };

    /* click to fly: zoom to a building and open its lab panel */
    var focusIdx = -1, zoom = 1;
    function openPanel(i){
      focusIdx = i;
      var b = B[i];
      lookTarget.set(b.x, b.h * 0.45, b.z);
      if(panel){
        panel.style.setProperty("--c", b.c);
        panel.querySelector("[data-f=name]").textContent = b.n;
        panel.querySelector("[data-f=desc]").textContent = b.d;
        panel.querySelector("[data-f=lab]").textContent = b.lab;
        var link = panel.querySelector("[data-f=url]"); link.href = b.url; link.textContent = "About " + b.n.replace(/^(Amazon|AWS) /, "") + " on aws.amazon.com ↗";
        panel.hidden = false;
        requestAnimationFrame(function(){ panel.classList.add("open"); });
      }
      stage.classList.add("focused");
      if(SITE.sound) SITE.sound("open");
    }
    function closePanel(){
      focusIdx = -1; lookTarget.set(0, 0.5, 0);
      if(panel){ panel.classList.remove("open"); setTimeout(function(){ if(focusIdx < 0) panel.hidden = true; }, 300); }
      stage.classList.remove("focused");
    }
    if(panel){
      panel.querySelector(".city-close").onclick = closePanel;
      panel.addEventListener("keydown", function(e){ if(e.key === "Escape") closePanel(); });
    }
    document.addEventListener("keydown", function(e){ if(e.key === "Escape" && focusIdx >= 0 && currentPage === "about") closePanel(); });

    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), proj = new THREE.Vector3();
    var hovered = -1, lastPointer = -10, downAt = null;
    function pickAt(px, py){
      ndc.set((px / st.w) * 2 - 1, -(py / st.h) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var hit = ray.intersectObjects(bodies, false)[0];
      return hit ? hit.object.userData.i : -1;
    }
    stage.addEventListener("pointermove", function(){ lastPointer = st.t; }, { passive: true });
    canvas.addEventListener("pointerdown", function(e){ st.setPointer(e); lastPointer = st.t; downAt = [e.clientX, e.clientY]; }, { passive: true });
    canvas.addEventListener("pointerup", function(e){
      if(!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8) return;
      var r = canvas.getBoundingClientRect();
      var i = pickAt(e.clientX - r.left, e.clientY - r.top);
      if(i >= 0 && i !== focusIdx) openPanel(i); else if(i < 0 && focusIdx >= 0) closePanel();
    });
    canvas.style.cursor = "pointer";

    st.start(function(s){
      var t = s.t, vh = window.innerHeight || 800, r = s.rect || canvas.getBoundingClientRect();
      var rise = reduced ? 1 : clamp01((vh - r.top) / (vh * 0.75));
      night += (nightTarget - night) * (reduced ? 1 : 0.06);

      /* camera: glide to the focused building and zoom */
      var k = reduced ? 1 : 0.08;
      look.lerp(lookTarget, k);
      zoom += ((focusIdx >= 0 ? 2.1 : 1) - zoom) * k;
      if(Math.abs(camera.zoom - zoom) > 1e-4){ camera.zoom = zoom; camera.updateProjectionMatrix(); }
      camera.position.copy(look).add(CAM_OFF); camera.lookAt(look);
      root.rotation.y = focusIdx >= 0 ? root.rotation.y * 0.9 : s.cx * 0.2 + Math.sin(t * 0.15) * 0.05;

      amb.intensity = 0.45 + (1 - night) * 0.9;
      sun.intensity = 0.4 + (1 - night) * 1.6;
      moonG.intensity = 10 + night * 35; moonB.intensity = 8 + night * 25;
      floorMat.color.copy(DAY_FLOOR).lerp(NIGHT_FLOOR, night);
      grid.material.opacity = 0.1 + night * 0.08;

      var pick = -1;
      if(focusIdx < 0 && s.px >= 0 && t - lastPointer < 2.5) pick = pickAt(s.px, s.py);
      else if(focusIdx < 0 && !reduced && rise > 0.98 && t - lastPointer > 4) pick = Math.floor(t / 2.6) % B.length; /* idle tour */
      hovered = focusIdx >= 0 ? focusIdx : pick;
      B.forEach(function(b, i){
        var g = easeOut((rise * 1.5 - i * 0.07) / 0.7);
        b.body.scale.y = Math.max(0.001, g);
        b.lift += ((i === hovered ? 0.22 : 0) - b.lift) * 0.15;
        b.body.position.y = b.lift;
        /* windows: lit at night, mostly off by day */
        var lit = 0.12 + night * 0.45;
        b.mat.emissiveIntensity = (i === hovered ? lit + 0.55 : lit) + 0.08 * night * Math.sin(t * 2 + i);
        b.mat.color.setRGB(0.055 + (1 - night) * 0.09, 0.09 + (1 - night) * 0.11, 0.08 + (1 - night) * 0.1);
      });
      packets.forEach(function(p){
        var f = reduced ? p.off % 1 : ((t * p.sp + p.off) % 1); if(p.dir < 0) f = 1 - f;
        var d = f * p.tot;
        if(d < p.l1) p.m.position.lerpVectors(p.pts[0], p.pts[1], d / (p.l1 || 1));
        else p.m.position.lerpVectors(p.pts[1], p.pts[2], (d - p.l1) / ((p.tot - p.l1) || 1));
        p.m.position.y = 0.08;
        p.m.visible = rise > 0.6;
      });
      if(tip){
        if(hovered >= 0 && focusIdx < 0){
          var b = B[hovered];
          proj.set(b.x, b.h * b.body.scale.y + b.lift + 0.15, b.z); root.localToWorld(proj); proj.project(camera);
          tip.style.left = ((proj.x * 0.5 + 0.5) * s.w).toFixed(0) + "px";
          tip.style.top = ((-proj.y * 0.5 + 0.5) * s.h).toFixed(0) + "px";
          if(tip.getAttribute("data-i") !== String(hovered)){
            tip.setAttribute("data-i", hovered);
            tip.innerHTML = "<b style=\"color:" + b.c + "\">" + b.n + "</b><span>" + b.d + " <em>Click to explore</em></span>";
          }
          tip.classList.add("on");
        } else tip.classList.remove("on");
      }
    });
    st.onDispose = function(){ if(panel){ panel.classList.remove("open"); panel.hidden = true; } stage.classList.remove("focused"); };
  });

  /* ================================================================
     EVENTS — floating hackathon shapes behind the countdown
     ================================================================ */
  onPage3D("events", function initEventShapes(){
    var canvas = document.getElementById("eventGl");
    if(!canvas) return;
    var band = canvas.parentElement;
    var st = stage3D(canvas, "events", { host: band, fov: 40 });
    if(!st){ canvas.style.display = "none"; return; }
    var scene = st.scene; st.camera.position.set(0, 0, 10);
    addLights(scene, 0.9);
    var geos = [new THREE.IcosahedronGeometry(0.55, 0), new THREE.TorusGeometry(0.42, 0.15, 12, 36), new THREE.BoxGeometry(0.7, 0.7, 0.7),
                new THREE.OctahedronGeometry(0.55, 0), new THREE.TorusKnotGeometry(0.34, 0.11, 80, 10)];
    var cols = [0x00e67a, 0x2e9bff, 0x9d8cff, 0xff9900, 0x12c2a0, 0xffd23f];
    var shapes = [], N = lowPower ? 9 : 15;
    for(var i = 0; i < N; i++){
      var m = new THREE.Mesh(geos[i % geos.length], new THREE.MeshStandardMaterial({ color: cols[i % cols.length], metalness: 0.25, roughness: 0.35, flatShading: true }));
      var z = -3 + Math.random() * 4;
      m.position.set(-7 + Math.random() * 14, -2.6 + Math.random() * 5.2, z);
      m.scale.setScalar(0.45 + Math.random() * 0.45);
      m.userData = { bx: m.position.x, by: m.position.y, d: (z + 4) / 4, rs: 0.2 + Math.random() * 0.5, ph: Math.random() * 6.28 };
      scene.add(m); shapes.push(m);
    }
    st.start(function(s){
      shapes.forEach(function(m){
        var u = m.userData;
        m.rotation.x = s.t * u.rs + u.ph; m.rotation.y = s.t * u.rs * 0.7;
        m.position.x = u.bx + s.cx * 0.6 * u.d;
        m.position.y = u.by + Math.sin(s.t * 0.7 + u.ph) * 0.25 - s.cy * 0.4 * u.d;
      });
    });
  });

  /* ================================================================
     TEAM — the builder network: a rotating globe of connected nodes;
     hovering a teammate lights up their node
     ================================================================ */
  onPage3D("team", function initTeamNetwork(){
    var canvas = document.getElementById("teamGl"), host = document.getElementById("teamNet");
    if(!canvas || !host) return;
    var st = stage3D(canvas, "team", { host: host, fov: 35 });
    if(!st){ host.style.display = "none"; return; }
    var scene = st.scene; st.camera.position.set(0, 0, 7.4);
    var net = new THREE.Group(); scene.add(net);
    var N = lowPower ? 90 : 150, R = 1.9, golden = Math.PI * (3 - Math.sqrt(5)), pts = [];
    for(var i = 0; i < N; i++){
      var y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = golden * i;
      pts.push(new THREE.Vector3(Math.cos(th) * rad * R, y * R, Math.sin(th) * rad * R));
    }
    var seg = [];
    for(var a = 0; a < N; a++) for(var b = a + 1; b < N; b++){
      if(pts[a].distanceTo(pts[b]) < 0.62){ seg.push(pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z); }
    }
    var lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    net.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x00e67a, transparent: true, opacity: 0.22 })));
    var pg = new THREE.BufferGeometry().setFromPoints(pts);
    net.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x7dffbe, size: 0.07, transparent: true, opacity: 0.9 })));
    var coreIdx = [Math.floor(N * 0.2), Math.floor(N * 0.42), Math.floor(N * 0.6), Math.floor(N * 0.8)];
    var coreCol = [0xff9900, 0x00e67a, 0x2e9bff, 0x9d8cff];
    var cores = coreIdx.map(function(ix, k){
      var g = glowSprite(coreCol[k], 0.7, 0.9); g.position.copy(pts[ix]); net.add(g);
      var dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), new THREE.MeshBasicMaterial({ color: coreCol[k] }));
      dot.position.copy(pts[ix]); net.add(dot);
      return g;
    });
    var focus = -1;
    var cards = document.querySelectorAll("#team .member");
    cards.forEach(function(card, k){
      card.addEventListener("pointerenter", function(){ focus = k; });
      card.addEventListener("pointerleave", function(){ if(focus === k) focus = -1; });
      card.addEventListener("focusin", function(){ focus = k; });
      card.addEventListener("focusout", function(){ if(focus === k) focus = -1; });
    });
    /* connection line: card -> its glowing node on the globe (SVG overlay over the section) */
    var svg = document.getElementById("teamLines"), path = svg ? svg.querySelector("path") : null, dot = svg ? svg.querySelector("circle") : null;
    var section = document.getElementById("team");
    var wp = new THREE.Vector3(), lineOn = 0;
    var CORE_CSS = ["#ff9900", "#00e67a", "#2e9bff", "#9d8cff"];
    st.start(function(s){
      net.rotation.y = s.t * 0.16 + s.cx * 0.5;
      net.rotation.x = 0.25 + s.cy * 0.3;
      cores.forEach(function(g, k){
        var target = (k === focus ? 1.9 : 0.75) + 0.12 * Math.sin(s.t * 3 + k);
        var sc = g.scale.x + (target - g.scale.x) * 0.12;
        g.scale.set(sc, sc, 1);
      });
      if(!path || !section) return;
      lineOn += ((focus >= 0 ? 1 : 0) - lineOn) * 0.15;
      svg.style.opacity = lineOn.toFixed(3);
      if(focus < 0 && lineOn < 0.02) return;
      var k = focus >= 0 ? focus : +svg.getAttribute("data-k") || 0;
      svg.setAttribute("data-k", k);
      net.updateMatrixWorld();
      wp.copy(cores[k].position); net.localToWorld(wp); wp.project(st.camera);
      var sr = section.getBoundingClientRect(), cr = s.rect, card = cards[k].getBoundingClientRect();
      var nx = cr.left - sr.left + (wp.x * 0.5 + 0.5) * cr.width, ny = cr.top - sr.top + (-wp.y * 0.5 + 0.5) * cr.height;
      var cx = card.left - sr.left + card.width / 2, cy = card.top - sr.top + 2;
      var my = (cy + ny) / 2;
      path.setAttribute("d", "M" + cx.toFixed(1) + " " + cy.toFixed(1) + " C" + cx.toFixed(1) + " " + (my - 40).toFixed(1) + " " + nx.toFixed(1) + " " + (my + 40).toFixed(1) + " " + nx.toFixed(1) + " " + ny.toFixed(1));
      path.style.stroke = CORE_CSS[k];
      dot.setAttribute("cx", nx.toFixed(1)); dot.setAttribute("cy", ny.toFixed(1)); dot.style.fill = CORE_CSS[k];
    });
  });

  /* ================================================================
     BENEFITS — orbiting reward objects: exam voucher, cloud-credit coin,
     builder badge. Click / tap one to flip it and read the back.
     ================================================================ */
  function faceTexture(draw){
    var cv = document.createElement("canvas"); cv.width = cv.height = 512;
    draw(cv.getContext("2d"), 512);
    var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function centerText(g, txt, y, font, col){ g.font = font; g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 256, y); }
  onPage3D("benefits", function initRewards(){
    var stage = document.getElementById("rewardsStage"), canvas = document.getElementById("rewardsGl");
    var caption = document.getElementById("rewardsCaption");
    if(!stage || !canvas) return;
    var st = stage3D(canvas, "benefits", { host: stage, fov: 30 });
    if(!st){ stage.classList.add("no-gl"); return; }
    var scene = st.scene, camera = st.camera, renderer = st.renderer;
    camera.position.set(0, 0.6, 11); camera.lookAt(0, 0, 0);
    addLights(scene, 0.8);
    if(THREE.RoomEnvironment){
      var pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
      pm.dispose();
    }
    var F = "Archivo, system-ui, sans-serif", M = "'JetBrains Mono', monospace";
    var voucherFront = faceTexture(function(g, S){
      var grd = g.createLinearGradient(0, 0, S, S); grd.addColorStop(0, "#0d2a1c"); grd.addColorStop(1, "#05140d");
      g.fillStyle = grd; g.fillRect(0, 0, S, S);
      g.strokeStyle = "#00e67a"; g.lineWidth = 8; g.setLineDash([18, 12]); g.strokeRect(20, 20, S - 40, S - 40); g.setLineDash([]);
      centerText(g, "AWS CERTIFICATION", 150, "700 34px " + M, "#7dffbe");
      centerText(g, "EXAM", 250, "900 110px " + F, "#eef7f1");
      centerText(g, "VOUCHER", 350, "900 74px " + F, "#00e67a");
      centerText(g, "MEMBER REWARD", 430, "700 26px " + M, "#9db3a7");
    });
    var voucherBack = faceTexture(function(g, S){
      g.fillStyle = "#0b1411"; g.fillRect(0, 0, S, S);
      g.strokeStyle = "#00e67a"; g.lineWidth = 8; g.strokeRect(20, 20, S - 40, S - 40);
      centerText(g, "STUDY COHORTS", 130, "700 30px " + M, "#7dffbe");
      centerText(g, "CLF-C02", 230, "900 80px " + F, "#eef7f1");
      centerText(g, "SAA-C03", 330, "900 80px " + F, "#eef7f1");
      centerText(g, "PRACTICE EXAMS + DISCOUNTS", 420, "700 24px " + M, "#9db3a7");
    });
    function coinFace(top, mid, bot){ return faceTexture(function(g, S){
      var grd = g.createRadialGradient(200, 180, 20, 256, 256, 260); grd.addColorStop(0, "#ffe9a8"); grd.addColorStop(0.55, "#ffb627"); grd.addColorStop(1, "#c77700");
      g.fillStyle = grd; g.fillRect(0, 0, S, S);
      g.strokeStyle = "rgba(90,50,0,.55)"; g.lineWidth = 10; g.beginPath(); g.arc(256, 256, 210, 0, 6.283); g.stroke();
      centerText(g, top, 150, "800 34px " + M, "#5a3200");
      centerText(g, mid, 262, "900 120px " + F, "#4a2900");
      centerText(g, bot, 370, "800 34px " + M, "#5a3200");
    }); }
    function badgeFace(top, mid, bot){ return faceTexture(function(g, S){
      var grd = g.createLinearGradient(0, 0, 0, S); grd.addColorStop(0, "#6f5cff"); grd.addColorStop(1, "#2b1f8a");
      g.fillStyle = grd; g.fillRect(0, 0, S, S);
      g.save(); g.translate(256, 200); g.scale(13, 13); g.translate(-4.5, -4.5);
      g.fillStyle = "#00e67a"; g.fill(new Path2D("M2 0H3V1H4V0H5V1H6V0H7V2H2Z M2 9H3V8H4V9H5V8H6V9H7V7H2Z M0 2H2V7H0V6H1V5H0V4H1V3H0Z M9 2H7V7H9V6H8V5H9V4H8V3H9Z"));
      g.restore();
      centerText(g, top, 330, "900 54px " + F, "#ffffff");
      centerText(g, mid, 390, "700 28px " + M, "#d9d3ff");
      if(bot) centerText(g, bot, 432, "700 22px " + M, "#bdb3ff");
    }); }

    var items = [];
    /* voucher: rounded card */
    var vGeo = THREE.RoundedBoxGeometry ? new THREE.RoundedBoxGeometry(2.3, 2.3, 0.12, 4, 0.12) : new THREE.BoxGeometry(2.3, 2.3, 0.12);
    var vSide = new THREE.MeshStandardMaterial({ color: 0x0b2a1a, metalness: 0.4, roughness: 0.4 });
    var voucher = new THREE.Mesh(vGeo, [vSide, vSide, vSide, vSide,
      new THREE.MeshStandardMaterial({ map: voucherFront, metalness: 0.2, roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ map: voucherBack, metalness: 0.2, roughness: 0.35 })]);
    items.push({ obj: voucher, name: "Exam vouchers", text: "Discount vouchers for AWS certification exams, for members who join the study cohorts." });
    /* coin: gold cylinder, caps face the camera */
    var coinG = new THREE.CylinderGeometry(1.15, 1.15, 0.18, 64);
    var gold = new THREE.MeshStandardMaterial({ color: 0xffb627, metalness: 1, roughness: 0.25 });
    var coin = new THREE.Mesh(coinG, [gold,
      new THREE.MeshStandardMaterial({ map: coinFace("AWS", "$", "CLOUD CREDITS"), metalness: 0.75, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ map: coinFace("BUILD ON", "AWS", "NO BILL ANXIETY"), metalness: 0.75, roughness: 0.3 })]);
    coin.geometry.rotateX(Math.PI / 2);
    items.push({ obj: coin, name: "Cloud credits", text: "Promotional AWS credits for active members and student teams, so you can deploy on real AWS services." });
    /* badge: hexagonal prism */
    var bG = new THREE.CylinderGeometry(1.2, 1.2, 0.2, 6);
    var vio = new THREE.MeshStandardMaterial({ color: 0x6f5cff, metalness: 0.8, roughness: 0.3 });
    var badge = new THREE.Mesh(bG, [vio,
      new THREE.MeshStandardMaterial({ map: badgeFace("BUILDER", "MYU CHAPTER"), metalness: 0.4, roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ map: badgeFace("SWAG", "SHIRTS · PINS", "STICKERS · CERTIFICATES"), metalness: 0.4, roughness: 0.35 })]);
    badge.geometry.rotateX(Math.PI / 2);
    items.push({ obj: badge, name: "Swag & badges", text: "Official AWS merchandise and recognised certificates for active builders and hackathon teams." });

    /* cylinder caps map UVs around the circle; turn the textures so the text reads upright */
    [coin, badge].forEach(function(m){
      m.material[1].map.center.set(0.5, 0.5); m.material[1].map.rotation = Math.PI / 2;
      m.material[2].map.center.set(0.5, 0.5); m.material[2].map.rotation = Math.PI / 2;
    });

    var ring = new THREE.Group(); scene.add(ring);
    items.forEach(function(it, i){
      it.base = i / items.length * Math.PI * 2;
      it.flip = 0; it.flipT = 0;
      it.obj.userData.i = i;
      it.glow = glowSprite([0x00e67a, 0xffb627, 0x9d8cff][i], 3.4, 0.25);
      ring.add(it.glow); ring.add(it.obj);
    });
    var orbitR = 3.1, ang = 0, active = -1;
    function setCaption(i){
      if(!caption) return;
      caption.innerHTML = i < 0 ? "<b>Member rewards</b><span>Click a reward to flip it.</span>"
        : "<b>" + items[i].name + "</b><span>" + items[i].text + "</span>";
    }
    setCaption(-1);
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    canvas.style.cursor = "pointer";
    canvas.addEventListener("click", function(e){
      var r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var hit = ray.intersectObjects(items.map(function(it){ return it.obj; }), false)[0];
      if(!hit) return;
      var i = hit.object.userData.i;
      items[i].flipT += Math.PI; active = i; setCaption(i);
      if(SITE.sound) SITE.sound("flip");
    });
    st.onResize = function(w, h){ var a = w / h; orbitR = a < 1 ? 1.9 : 3.1; ring.scale.setScalar(a < 1 ? 0.62 : a < 1.4 ? 0.8 : 1); };
    st.start(function(s){
      if(!reduced) ang += s.dt * 0.22;
      ring.rotation.x = 0.12 + s.cy * 0.1;
      items.forEach(function(it, i){
        var a = it.base + ang + s.cx * 0.3;
        var x = Math.sin(a) * orbitR, z = Math.cos(a) * orbitR * 0.55;
        it.obj.position.set(x, Math.sin(s.t * 0.9 + i * 2) * 0.18, z);
        it.glow.position.set(x, it.obj.position.y, z - 0.4);
        it.flip += (it.flipT - it.flip) * (reduced ? 1 : 0.09);
        it.obj.rotation.y = it.flip + Math.sin(s.t * 0.6 + i) * 0.25 - x * 0.08;
        it.obj.rotation.x = Math.sin(s.t * 0.5 + i) * 0.08;
        var depth = (z / orbitR / 0.55 + 1) / 2;                 /* 0 back .. 1 front */
        var sc = (0.72 + depth * 0.32) * (i === active ? 1.08 : 1);
        it.obj.scale.setScalar(sc);
        it.glow.material.opacity = 0.12 + depth * 0.28;
      });
    });
  });

  /* ================================================================
     FAQ + JOIN — the logo chip as a showcase object with orbit rings
     ================================================================ */
  function chipShowcase(canvasId, page, opts){
    var canvas = document.getElementById(canvasId);
    if(!canvas) return null;
    var host = canvas.parentElement;
    var st = stage3D(canvas, page, { host: host, fov: 32 });
    if(!st){ host.classList.add("no-gl"); return null; }
    var scene = st.scene; st.camera.position.set(0, 0, opts.camZ || 8);
    addLights(scene);
    var root = new THREE.Group(); scene.add(root);
    var halo = glowSprite(0x00e67a, 5, 0.3); root.add(halo);
    var chip = makeChip(opts.size || 2.4); root.add(chip.group);
    var rings = [];
    [[2.0, 0x00e67a, 1.2, 0.3], [2.35, 0x2e9bff, -0.9, -0.5], [2.7, 0x9d8cff, 0.6, 0.9]].slice(0, opts.rings || 2).forEach(function(r){
      var ring = new THREE.Mesh(new THREE.TorusGeometry(r[0], 0.014, 8, 160), new THREE.MeshBasicMaterial({ color: r[1], transparent: true, opacity: 0.7 }));
      ring.rotation.x = Math.PI / 2 + r[3]; ring.userData.sp = r[2];
      var bead = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), new THREE.MeshBasicMaterial({ color: r[1] }));
      bead.position.x = r[0]; ring.add(bead); ring.add(glowSprite(r[1], 0.5, 0.9)); ring.children[1].position.x = r[0];
      root.add(ring); rings.push(ring);
    });
    var api = { spin: 0, chip: chip, angle: 0, flash: 0, speed: 1 };
    var ringTarget = null, tmpC = new THREE.Color();
    /* tint every ring towards a category colour (FAQ), then drift back */
    api.react = function(hex, spin){ ringTarget = new THREE.Color(hex); api.tintT = st.t; api.spin += spin == null ? 14 : spin; };
    /* "power up": flash, rings race, pins glow (Join) */
    api.activate = function(){ api.flash = 1; api.spin += 26; api.speed = 7; };
    var baseCols = rings.map(function(r){ return r.material.color.clone(); });
    st.start(function(s){
      api.flash *= 0.94; api.speed += (1 - api.speed) * 0.03;
      halo.material.opacity = 0.3 + api.flash * 0.7;
      halo.scale.setScalar(5 + api.flash * 4);
      if(ringTarget && s.t - api.tintT > 5) ringTarget = null;
      rings.forEach(function(r, i){
        tmpC.copy(ringTarget || baseCols[i]);
        r.material.color.lerp(tmpC, 0.08);
        r.children[0].material.color.copy(r.material.color);
        r.children[1].material.color.copy(r.material.color);
      });
      /* faces the viewer with a gentle sway; a "spin" impulse adds whole turns that settle back to front */
      api.angle += api.spin * s.dt; api.spin *= 0.95;
      if(api.spin < 0.3){ var home = Math.round(api.angle / 6.2832) * 6.2832; api.angle += (home - api.angle) * 0.05; }
      chip.group.rotation.y = api.angle + Math.sin(s.t * 0.5) * 0.55;
      chip.group.rotation.x = Math.sin(s.t * 0.5) * 0.15;
      if(reduced) chip.group.rotation.y = 0.5;
      root.rotation.y = s.cx * 0.35; root.rotation.x = s.cy * 0.25;
      rings.forEach(function(r){ r.userData.a = (r.userData.a || 0) + r.userData.sp * api.speed * s.dt; r.rotation.z = reduced ? 0.6 : r.userData.a; });
      chip.pinMat.emissiveIntensity = 0.28 + Math.min(api.spin, 10) * 0.04 + api.flash * 1.4;
    });
    return api;
  }
  onPage3D("faq", function initFaqChip(){
    SITE.faqChip = chipShowcase("faqGl", "faq", { size: 2.4, rings: 2, camZ: 8.4 });
  });
  onPage3D("join", function initJoinChip(){
    var api = SITE.joinChip = chipShowcase("joinGl", "join", { size: 2.2, rings: 3, camZ: 9 });
    if(!api) return;
    var box = document.getElementById("joinChip");
    if(box && !box.dataset.bound){ box.dataset.bound = 1; box.addEventListener("pointerenter", function(){ if(SITE.joinChip) SITE.joinChip.spin += 12; }); }
  });

  /* ---------- home: stats count-up ---------- */
  (function initStats(){
    var nums = document.querySelectorAll(".stat b[data-to]");
    if(reduced || !("IntersectionObserver" in window)) return;
    function run(el){
      var to = +el.getAttribute("data-to"), suf = el.getAttribute("data-suffix") || "", t0 = performance.now();
      (function f(now){
        var k = Math.min((now - t0) / 1400, 1);
        el.textContent = Math.round(to * easeOut(k)) + suf;
        if(k < 1) requestAnimationFrame(f);
      })(t0);
    }
    var sio = new IntersectionObserver(function(en){
      en.forEach(function(x){ if(x.isIntersecting){ run(x.target); sio.unobserve(x.target); } });
    }, { threshold: 0.6 });
    nums.forEach(function(el){ el.textContent = "0" + (el.getAttribute("data-suffix") || ""); sio.observe(el); });
  })();

  runPageInits(currentPage);
