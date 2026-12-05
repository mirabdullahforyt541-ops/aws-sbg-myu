  /* ================================================================
     SITE FEATURES — hackathon urgency, copy link / add to calendar,
     join step tracker, 404, missing-image guard.
     Everything honours prefers-reduced-motion.
     ================================================================ */

  /* ---------- chapter config: edit these ---------- */
  var APPLY_DEADLINE = target;           /* when applications close; defaults to the event start */
  var EVENT = {
    title: "AI Hackathon — Build with Kiro",
    startUtc: "20261212T043000Z",        /* 9:30 AM Pakistan time (UTC+5) */
    endUtc: "20261212T123000Z",          /* 5:30 PM Pakistan time */
    url: "https://luma.com/julzfohj",
    details: "AWS Student Builder Group MYU. Solo or teams of up to 4. Sponsored by AWS and Kiro. Apply: https://luma.com/julzfohj"
  };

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

  /* ---------- page switch: plain swap (the CSS fades the new page in) ---------- */
  function transitionTo(name){ showPage(name); }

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
    }
    upd(); setInterval(upd, 1000);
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

  /* ---------- join: step tracker ---------- */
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
        confettiAt(s.querySelector(".jcheck"), 70);
        if(n === steps.length){ setTimeout(function(){ confetti(innerWidth / 2, innerHeight * 0.35, 160); toast("All set, builder — see you in the labs!"); }, 350); }
      }
    }
    steps.forEach(function(s){
      s.querySelector("a.jgo").addEventListener("click", function(){ set(s, true); });
      s.querySelector("button.jcheck").addEventListener("click", function(){ set(s, !state[s.getAttribute("data-step")]); });
    });
    render();
  })();

  /* ---------- 404: show the route that wasn't found ---------- */
  SBG.show404 = function(){
    var el = document.getElementById("nfRoute");
    if(el) el.textContent = (location.hash || "#/").replace(/^#\/?/, "") || "unknown";
  };

