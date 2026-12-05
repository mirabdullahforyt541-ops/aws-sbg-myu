  /* ================================================================
     SITE FEATURES — transitions, boot screen, cursor grid, sound,
     hackathon urgency, calendar/links, timeline, team finder, flip
     cards, FAQ search, join steps, easter eggs, 404.
     Everything honours prefers-reduced-motion.
     ================================================================ */

  /* ---------- chapter config: edit these ---------- */
  var APPLY_DEADLINE = target;           /* when applications close; defaults to the event start */
  var CHAPTER_LIVE = {
    labsThisMonth: null,                 /* e.g. 42  -> shows the "labs completed this month" ring */
    labsGoal: 50
  };
  var EVENT = {
    title: "AI Hackathon — Build with Kiro",
    startUtc: "20261212T043000Z",        /* 9:30 AM Pakistan time (UTC+5) */
    endUtc: "20261212T123000Z",          /* 5:30 PM Pakistan time */
    url: "https://luma.com/julzfohj",
    details: "AWS Student Builder Group MYU. Solo or teams of up to 4. Sponsored by AWS and Kiro. Apply: https://luma.com/julzfohj"
  };
  var WHATSAPP = "https://chat.whatsapp.com/K1Apv4qPphm21H7bYpgQLW";

  var SBG = window.SBG = window.SBG || {};

  /* ---------- missing images: hide the broken icon + alt text, keep the layout ---------- */
  function markMissing(img){
    img.classList.add("img-missing");
    if(window.console) console.warn("Image failed to load: " + img.getAttribute("src").slice(0, 80) +
      " — upload the assets/ folder next to index.html, or use the single-file build.");
  }
  document.querySelectorAll("img").forEach(function(img){
    if(img.complete && img.naturalWidth === 0 && img.getAttribute("src")) markMissing(img);
    else img.addEventListener("error", function(){ markMissing(img); });
  });

  /* ---------- toast + confetti helpers ---------- */
  var toastEl = document.getElementById("toast"), toastTimer = 0;
  function toast(msg){
    if(!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(function(){ toastEl.classList.remove("on"); }, 2600);
  }
  SBG.toast = toast;
  var confettiCv = null, confettiBits = [], confettiRun = false;
  function confetti(x, y, n){
    if(reduced) return;
    if(!confettiCv){
      confettiCv = document.createElement("canvas"); confettiCv.className = "confetti"; confettiCv.setAttribute("aria-hidden", "true");
      document.body.appendChild(confettiCv);
    }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    confettiCv.width = innerWidth * dpr; confettiCv.height = innerHeight * dpr;
    var cols = ["#00e67a", "#7dffbe", "#2e9bff", "#ff9900", "#9d8cff", "#ffd23f"];
    for(var i = 0; i < (n || 90); i++){
      var a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9;
      confettiBits.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
        w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, c: cols[i % cols.length], life: 1 });
    }
    if(confettiRun) return;
    confettiRun = true;
    var g = confettiCv.getContext("2d");
    (function step(){
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
      confettiBits = confettiBits.filter(function(b){ return b.life > 0 && b.y < innerHeight + 40; });
      confettiBits.forEach(function(b){
        b.vy += 0.32; b.vx *= 0.985; b.x += b.vx; b.y += b.vy; b.r += b.vr; b.life -= 0.006;
        g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = Math.max(b.life, 0);
        g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore();
      });
      if(confettiBits.length) requestAnimationFrame(step); else { confettiRun = false; g.clearRect(0, 0, innerWidth, innerHeight); }
    })();
  }
  function confettiAt(el, n){ var r = el.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, n); }
  SBG.confetti = confetti;

  /* ---------- sound (off by default, remembered) ---------- */
  var soundOn = false, actx = null;
  try{ soundOn = localStorage.getItem("sbg-sound") === "1"; }catch(e){}
  var soundBtn = document.getElementById("soundBtn");
  function syncSoundBtn(){
    if(!soundBtn) return;
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
    soundBtn.setAttribute("aria-label", soundOn ? "Turn interface sounds off" : "Turn interface sounds on");
    soundBtn.classList.toggle("on", soundOn);
  }
  var TONES = { click: [880, 0.03, 0.05], open: [660, 0.06, 0.07], toggle: [520, 0.05, 0.06], flip: [740, 0.05, 0.09],
                wipe: [330, 0.08, 0.05], success: [988, 0.12, 0.08] };
  function sound(type){
    if(!soundOn) return;
    try{
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t = TONES[type] || TONES.click, now = actx.currentTime;
      var o = actx.createOscillator(), gn = actx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(t[0], now);
      o.frequency.exponentialRampToValueAtTime(t[0] * (type === "success" ? 1.5 : 0.7), now + t[1]);
      gn.gain.setValueAtTime(0.0001, now); gn.gain.exponentialRampToValueAtTime(t[2], now + 0.008);
      gn.gain.exponentialRampToValueAtTime(0.0001, now + t[1] + 0.05);
      o.connect(gn); gn.connect(actx.destination); o.start(now); o.stop(now + t[1] + 0.07);
    }catch(e){}
  }
  SBG.sound = sound;
  if(soundBtn){
    syncSoundBtn();
    soundBtn.addEventListener("click", function(){
      soundOn = !soundOn;
      try{ localStorage.setItem("sbg-sound", soundOn ? "1" : "0"); }catch(e){}
      syncSoundBtn(); sound("toggle");
      toast(soundOn ? "Interface sounds on" : "Interface sounds off");
    });
  }
  document.addEventListener("click", function(e){
    if(e.target.closest && e.target.closest("a,button,summary") && !e.target.closest("#soundBtn")) sound("click");
  });

  /* ---------- boot screen ---------- */
  (function boot(){
    var el = document.getElementById("boot");
    if(!el) return;
    var shownAt = SBG.bootStart || performance.now();
    var minMs = SBG.bootFast ? 150 : (reduced ? 300 : 1300);
    var done = false;
    function finish(){
      if(done) return; done = true;
      var wait = Math.max(0, minMs - (performance.now() - shownAt));
      setTimeout(function(){
        el.classList.add("out");
        SBG.booting = false;
        try{ sessionStorage.setItem("sbg-booted", "1"); }catch(e){}
        setTimeout(function(){ el.remove(); }, 650);
      }, wait);
    }
    if(document.readyState === "complete") finish(); else window.addEventListener("load", finish);
    setTimeout(finish, 6000); /* never trap the visitor behind the boot screen */
  })();

  /* ---------- page transitions (green wipe + slight 3D tilt) ---------- */
  var wipe = document.getElementById("wipe"), transitioning = false, wipeTimers = [];
  function resetWipe(){
    wipeTimers.forEach(clearTimeout); wipeTimers = [];
    if(wipe) wipe.classList.remove("in", "out");
    document.body.classList.remove("leaving");
    transitioning = false;
  }
  function transitionTo(name){
    if(name === currentPage && !transitioning){ showPage(name); return; }
    /* a second navigation mid-wipe force-finishes: the page always matches the URL right away */
    if(transitioning || reduced || !wipe){ resetWipe(); showPage(name); return; }
    transitioning = true;
    sound("wipe");
    wipe.classList.remove("out"); wipe.classList.add("in");
    document.body.classList.add("leaving");
    wipeTimers.push(setTimeout(function(){
      showPage(name);
      document.body.classList.remove("leaving");
      wipe.classList.remove("in"); wipe.classList.add("out");
      wipeTimers.push(setTimeout(resetWipe, 420));
    }, 380));
    /* safety net if the main thread is very slow (timers late): never leave the wipe stuck */
    wipeTimers.push(setTimeout(function(){ if(currentPage !== name) showPage(name); resetWipe(); }, 1500));
  }

  /* ---------- cursor-reactive grid ---------- */
  (function gridGlow(){
    var el = document.getElementById("gridGlow");
    if(!el || !window.matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    var x = -999, y = -999, pend = false;
    window.addEventListener("pointermove", function(e){
      x = e.clientX; y = e.clientY;
      if(pend) return; pend = true;
      requestAnimationFrame(function(){ pend = false; el.style.setProperty("--mx", x + "px"); el.style.setProperty("--my", y + "px"); el.classList.add("on"); });
    }, { passive: true });
    document.addEventListener("pointerleave", function(){ el.classList.remove("on"); });
  })();

  /* ---------- magnetic CTAs + holographic sheen on cards ---------- */
  if(!reduced && window.matchMedia("(hover:hover) and (pointer:fine)").matches){
    document.querySelectorAll(".hero-ctas .btn, .builder-bar, .magnetic").forEach(function(b){
      b.addEventListener("pointermove", function(e){
        var r = b.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        b.style.translate = (dx * 0.22).toFixed(1) + "px " + (dy * 0.3).toFixed(1) + "px";
      });
      b.addEventListener("pointerleave", function(){ b.style.translate = ""; });
    });
    document.querySelectorAll(".card, .ticket, .teaser, .face").forEach(function(c){
      c.classList.add("holo");
      c.addEventListener("pointermove", function(e){
        var r = c.getBoundingClientRect();
        c.style.setProperty("--hx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
        c.style.setProperty("--hy", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
      });
    });
  }

  /* ---------- hackathon urgency + closed state ---------- */
  (function urgency(){
    var pills = document.querySelectorAll("[data-urgency]");
    var wasClosed = null;
    function upd(){
      var diff = APPLY_DEADLINE - Date.now(), closed = diff <= 0, label;
      if(closed) label = "Applications closed — see you at the build";
      else if(diff < 864e5) label = "Final hours to apply · AI Hackathon";
      else { var d = Math.ceil(diff / 864e5); label = (d === 1 ? "Last day" : "Last " + d + " days") + " to apply · AI Hackathon"; }
      pills.forEach(function(p){ var t = p.querySelector("[data-urgency-text]") || p; t.textContent = label; });
      if(closed !== wasClosed){
        wasClosed = closed;
        document.body.classList.toggle("apps-closed", closed);
        pills.forEach(function(p){ if(closed && p.tagName === "A"){ p.href = "#/events"; p.removeAttribute("target"); } });
      }
      /* live ring: days until the build, over a 30-day window */
      var ring = document.getElementById("ringDays");
      if(ring){
        var left = Math.max(target - Date.now(), 0), days = left / 864e5;
        ring.style.setProperty("--p", Math.min(1, Math.max(0, 1 - days / 30)).toFixed(3));
        var lab = document.getElementById("ringDaysLabel");
        if(lab) lab.textContent = left <= 0 ? "Build day is here" : Math.ceil(days) + (Math.ceil(days) === 1 ? " day" : " days") + " to the AI Hackathon";
      }
    }
    upd(); setInterval(upd, 1000);
    var labs = document.getElementById("ringLabs");
    if(labs && CHAPTER_LIVE.labsThisMonth != null){
      labs.hidden = false;
      labs.style.setProperty("--p", Math.min(1, CHAPTER_LIVE.labsThisMonth / CHAPTER_LIVE.labsGoal).toFixed(3));
      document.getElementById("ringLabsLabel").textContent = CHAPTER_LIVE.labsThisMonth + " labs completed this month";
    }
  })();

  /* ---------- copy link / add to calendar ---------- */
  function copyText(txt, okMsg){
    function fallback(){
      var ta = document.createElement("textarea"); ta.value = txt; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try{ document.execCommand("copy"); toast(okMsg); }catch(e){ toast("Copy failed — select and copy manually"); }
      ta.remove();
    }
    if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(function(){ toast(okMsg); }, fallback);
    else fallback();
  }
  document.querySelectorAll("[data-copy-link]").forEach(function(b){
    b.addEventListener("click", function(){
      var url = location.href.split("#")[0] + "#/" + (b.getAttribute("data-copy-link") || "events");
      if(navigator.share && !window.matchMedia("(hover:hover)").matches){
        navigator.share({ title: EVENT.title, url: url }).catch(function(){});
      } else copyText(url, "Event link copied");
    });
  });
  function icsEscape(s){ return s.replace(/([,;\\])/g, "\\$1"); }
  document.querySelectorAll("[data-ics]").forEach(function(b){
    b.addEventListener("click", function(){
      var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
      var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AWS SBG MYU//Hackathon//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
        "BEGIN:VEVENT", "UID:ai-hackathon-2026@awssbgmyu", "DTSTAMP:" + stamp, "DTSTART:" + EVENT.startUtc, "DTEND:" + EVENT.endUtc,
        "SUMMARY:" + icsEscape(EVENT.title), "DESCRIPTION:" + icsEscape(EVENT.details), "URL:" + EVENT.url,
        "BEGIN:VALARM", "TRIGGER:-PT12H", "ACTION:DISPLAY", "DESCRIPTION:" + icsEscape(EVENT.title) + " tomorrow", "END:VALARM",
        "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ai-hackathon-build-with-kiro.ics";
      document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast("Calendar file downloaded");
    });
  });
  document.querySelectorAll("[data-gcal]").forEach(function(a){
    a.href = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(EVENT.title) +
      "&dates=" + EVENT.startUtc + "/" + EVENT.endUtc + "&details=" + encodeURIComponent(EVENT.details);
  });

  /* ---------- team finder: copy a post template, then open WhatsApp ---------- */
  document.querySelectorAll("[data-template]").forEach(function(b){
    b.addEventListener("click", function(){ copyText(b.getAttribute("data-template"), "Template copied — paste it in the WhatsApp community"); });
  });

  /* ---------- scroll-linked event timeline ---------- */
  (function timeline(){
    var tl = document.getElementById("timeline");
    if(!tl) return;
    var items = tl.querySelectorAll(".tl-item"), runner = tl.querySelector(".tl-runner"), fill = tl.querySelector(".tl-fill");
    function upd(){
      if(currentPage !== "events") return;
      var r = tl.getBoundingClientRect(), vh = innerHeight;
      var p = Math.min(1, Math.max(0, (vh * 0.62 - r.top) / r.height));
      if(reduced) p = 1;
      var y = p * r.height;
      runner.style.transform = "translate(-50%," + y.toFixed(1) + "px) rotate(" + (p * 360).toFixed(0) + "deg)";
      fill.style.height = y.toFixed(1) + "px";
      items.forEach(function(it){ it.classList.toggle("passed", it.offsetTop + 14 <= y); });
    }
    window.addEventListener("scroll", function(){ requestAnimationFrame(upd); }, { passive: true });
    window.addEventListener("resize", upd);
    SBG.timelineUpdate = upd;
  })();

  /* ---------- team flip cards: hover (CSS), tap or Enter ---------- */
  document.querySelectorAll("#team .member").forEach(function(card){
    card.addEventListener("click", function(e){
      if(e.target.closest("a")) return;
      card.classList.toggle("flipped"); sound("flip");
    });
    card.addEventListener("keydown", function(e){
      if(e.target !== card) return;
      if(e.key === "Enter" || e.key === " "){ e.preventDefault(); card.classList.toggle("flipped"); sound("flip"); }
    });
  });

  /* ---------- FAQ: live search + categories + chip reaction ---------- */
  (function faq(){
    var input = document.getElementById("faqSearch"), list = document.querySelector(".faq-list");
    if(!list) return;
    var items = list.querySelectorAll("details.faq-item"), empty = document.getElementById("faqEmpty");
    var cat = "all", chips = document.querySelectorAll("[data-faq-cat]");
    var COL = { joining: 0x00e67a, rewards: 0xff9900, events: 0x9d8cff };
    function apply(){
      var q = (input ? input.value : "").trim().toLowerCase(), shown = 0;
      items.forEach(function(d){
        var hit = (cat === "all" || d.getAttribute("data-cat") === cat) && (!q || d.textContent.toLowerCase().indexOf(q) >= 0);
        d.hidden = !hit; if(hit) shown++;
      });
      if(empty) empty.hidden = shown > 0;
    }
    if(input) input.addEventListener("input", apply);
    chips.forEach(function(c){
      c.addEventListener("click", function(){
        cat = c.getAttribute("data-faq-cat");
        chips.forEach(function(x){ x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
        apply();
        if(SBG.faqChip && COL[cat]) SBG.faqChip.react(COL[cat], 6);
      });
    });
    items.forEach(function(d){
      d.addEventListener("toggle", function(){
        if(d.open && SBG.faqChip) SBG.faqChip.react(COL[d.getAttribute("data-cat")] || 0x00e67a);
      });
    });
  })();

  /* ---------- join: step tracker + chip activation ---------- */
  (function joinSteps(){
    var box = document.getElementById("joinSteps");
    if(!box) return;
    var steps = box.querySelectorAll(".jstep"), bar = box.querySelector(".jsteps-bar i"), count = box.querySelector("[data-steps-count]");
    var state = {};
    try{ state = JSON.parse(localStorage.getItem("sbg-steps") || "{}"); }catch(e){}
    function render(){
      var n = 0;
      steps.forEach(function(s){
        var on = !!state[s.getAttribute("data-step")]; if(on) n++;
        s.classList.toggle("done", on);
        var cb = s.querySelector("button.jcheck"); cb.setAttribute("aria-pressed", on ? "true" : "false");
        cb.setAttribute("aria-label", (on ? "Mark not done: " : "Mark done: ") + s.querySelector("h3").textContent);
      });
      bar.style.width = (n / steps.length * 100) + "%";
      count.textContent = n + " / " + steps.length;
      return n;
    }
    function set(s, on){
      var k = s.getAttribute("data-step"), was = !!state[k];
      state[k] = on;
      try{ localStorage.setItem("sbg-steps", JSON.stringify(state)); }catch(e){}
      var n = render();
      if(on && !was){
        confettiAt(s.querySelector(".jcheck"), 70); sound("success");
        if(n === steps.length){ setTimeout(function(){ confetti(innerWidth / 2, innerHeight * 0.35, 160); toast("All set, builder — see you in the labs!"); }, 350); }
      }
    }
    steps.forEach(function(s){
      s.querySelector("a.jgo").addEventListener("click", function(){ set(s, true); });
      s.querySelector("button.jcheck").addEventListener("click", function(){ set(s, !state[s.getAttribute("data-step")]); });
    });
    render();
    /* "Become Member" powers up the chip; the link still opens WhatsApp in a new tab right away */
    document.querySelectorAll("#page-join .rings-content a[href*='chat.whatsapp.com']").forEach(function(a){
      a.addEventListener("click", function(){
        if(SBG.joinChip) SBG.joinChip.activate();
        var jc = document.getElementById("joinChip"); if(jc){ jc.classList.remove("flash"); void jc.offsetWidth; jc.classList.add("flash"); }
        var first = box.querySelector('[data-step="whatsapp"]'); if(first) set(first, true);
      });
    });
  })();

  /* ---------- 404: show the route that wasn't found ---------- */
  SBG.show404 = function(){
    var el = document.getElementById("nfRoute");
    if(el) el.textContent = (location.hash || "#/").replace(/^#\/?/, "") || "unknown";
  };

  /* ---------- easter eggs: console + Konami code ---------- */
  try{
    console.log("%c  ▣  AWS Student Builder Group · MYU  ", "background:#00e67a;color:#02130a;font:900 14px Archivo,system-ui;padding:6px 4px;border-radius:4px");
    console.log("%cReading the source? You're our kind of builder.\nWe're looking for people to help run labs, design and events → " + WHATSAPP +
      "\n\nPsst: try ↑ ↑ ↓ ↓ ← → ← → B A on the page.", "color:#7dffbe;font:13px 'JetBrains Mono',monospace");
  }catch(e){}
  (function konami(){
    var seq = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"], i = 0;
    document.addEventListener("keydown", function(e){
      var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      i = k === seq[i] ? i + 1 : (k === seq[0] ? 1 : 0);
      if(i < seq.length) return;
      i = 0;
      document.body.classList.add("builder-mode");
      setTimeout(function(){ document.body.classList.remove("builder-mode"); }, 6000);
      confetti(innerWidth / 2, innerHeight * 0.4, 200);
      sound("success");
      toast("Builder mode unlocked — you clearly read the docs.");
      if(SBG.joinChip) SBG.joinChip.activate();
      if(SBG.faqChip) SBG.faqChip.activate();
      var hv = document.getElementById("heroVisual"); if(hv && currentPage === "home") hv.click();
    });
  })();
