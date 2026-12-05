"""Builds site/index.html (+ site/assets/) from the attached original site.

Run `node build/assets.js` first: it writes the images and three.min.js into site/assets/.

Layers applied on top of the original:
  1. WebGL shatter hero (hero_shatter.js) with the high-quality cut-out
  2. Chip logo + name lockup, favicon
  3. Home: urgency pill, stats, how it works, hackathon teaser
  4. About: Cloud City (day/night, click-to-fly panel)
  5. Events: copy link + add to calendar
  6. Benefits: 3D rewards (replaces the wireframe globe)
  7. FAQ: two event questions; Join: step tracker; 404 page
  8. Phone layout fixes (in features.css)
  9. Assets moved out of the HTML into site/assets/
"""
import pathlib
import re
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "build"
ASSETS = ROOT / "site" / "assets"
src = (ROOT / "attachments" / "original-site.html").read_text(encoding="utf-8")
hero_js = (B / "hero_shatter.js").read_text(encoding="utf-8")
pages_js = (B / "pages3d.js").read_text(encoding="utf-8")
pages_css = (B / "pages3d.css").read_text(encoding="utf-8")
feat_js = (B / "features.js").read_text(encoding="utf-8")
feat_css = (B / "features.css").read_text(encoding="utf-8")

for f in ["three.min.js", "hero-lanyard.webp", "poster.webp", "team-mohsin.webp", "team-abdullah.webp", "team-huzaifa.webp", "team-hozaifa.webp"]:
    if not (ASSETS / f).exists():
        raise SystemExit(f"missing site/assets/{f} - run `node build/assets.js` first")


def sub(text, old, new, count=1):
    n = text.count(old)
    if n != count:
        raise SystemExit(f"expected {count} match(es), found {n}: {old[:90]!r}")
    return text.replace(old, new)


def cut(text, start, end):
    i = text.index(start)
    j = text.index(end, i)
    return text[:i] + text[j:]


def resub(pattern, repl, text, count_expected=1, flags=0):
    out, n = re.subn(pattern, repl, text, flags=flags)
    if n != count_expected:
        raise SystemExit(f"regex expected {count_expected}, found {n}: {pattern[:80]!r}")
    return out


LUMA = "https://luma.com/julzfohj"
WA = "https://chat.whatsapp.com/K1Apv4qPphm21H7bYpgQLW"
LOGO_PATH = ("M2 0H3V1H4V0H5V1H6V0H7V2H2Z M2 9H3V8H4V9H5V8H6V9H7V7H2Z "
             "M0 2H2V7H0V6H1V5H0V4H1V3H0Z M9 2H7V7H9V6H8V5H9V4H8V3H9Z")
LOGO_SVG = ('<svg class="brand-logo" viewBox="0 0 9 9" role="img" aria-label="AWS Student Builder Group MYU logo">'
            f'<path fill="#00e582" d="{LOGO_PATH}"/></svg>')
LOGO_PLAIN = f'<svg viewBox="0 0 9 9" aria-hidden="true"><path d="{LOGO_PATH}"/></svg>'
FAVICON = "data:image/svg+xml," + urllib.parse.quote(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 11 11"><rect x="-1" y="-1" width="11" height="11" rx="2" fill="#070b0a"/>'
    f'<path fill="#00e582" d="{LOGO_PATH}"/></svg>')


BODY_START = """<div id="toast" role="status" aria-live="polite"></div>
"""

HERO_CSS = """
/* ---------- hero shatter (WebGL) ---------- */
.hero-gl{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:2;pointer-events:none}
.hero-gl-pending .hero-lanyard-img,.hero-gl-on .hero-lanyard-img{opacity:0}
.hero-gl-on .hero-glare{display:none}
.hero-gl-on{cursor:pointer}
.hero-lanyard-img{transition:opacity .3s ease}
"""

URGENT_PILL = (f'<a class="urgent-pill" data-urgency href="{LUMA}" target="_blank" rel="noopener">'
               '<i aria-hidden="true"></i><span data-urgency-text>Applications open · AI Hackathon</span></a>\n          ')

HOME_SECTIONS = f"""
  <section class="home-sec tight-top" aria-label="Chapter at a glance">
    <div class="wrap">
      <div class="stats rv">
        <div class="stat"><b data-to="900" data-suffix="+">900+</b><span>Hands-on labs on AWS Builder Center</span></div>
        <div class="stat"><b data-to="60" data-suffix="+">60+</b><span>Countries with AWS Student Builder Groups</span></div>
        <div class="stat"><b data-to="12">12</b><span>Months of Skill Builder access for members</span></div>
        <div class="stat"><b data-to="100" data-suffix="%">100%</b><span>Free to join for every MYU student</span></div>
      </div>
    </div>
  </section>

  <section class="home-sec" id="how">
    <div class="wrap">
      <div class="sec-head rv">
        <p class="kicker">How it works</p>
        <h2>From first login to <span class="hl">shipped project</span></h2>
      </div>
      <div class="steps">
        <article class="card tilt step rv"><p class="num mono">STEP 01</p><h3>Join the community</h3><p>Hop into the WhatsApp community. That is where sessions are announced, questions get answered and teams form.</p></article>
        <article class="card tilt step rv"><p class="num mono">STEP 02</p><h3>Learn by doing</h3><p>Hands-on labs, certification cohorts for CLF-C02 and SAA-C03, and sessions with industry experts.</p></article>
        <article class="card tilt step rv"><p class="num mono">STEP 03</p><h3>Build and ship</h3><p>Use cloud credits to deploy real projects, then show them off at chapter hackathons and earn AWS swag.</p></article>
      </div>
    </div>
  </section>

  <section class="home-sec" id="next-event">
    <div class="wrap">
      <div class="teaser rv">
        <div>
          <p class="kicker" data-urgency><span data-urgency-text>Next up · Applications open</span></p>
          <h3>AI Hackathon — Build with <span style="color:var(--violet)">Kiro</span></h3>
          <p>Saturday, 12 December 2026 · 9:30 AM – 5:30 PM. Solo or teams of up to four, sponsored by AWS and Kiro.</p>
          <p class="closed-note">Applications closed — see you at the build.</p>
          <div class="hero-ctas">
            <a class="btn btn-green apply-cta" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
            <a class="btn btn-ghost" href="#/events">Event details</a>
          </div>
        </div>
        <div class="count" aria-label="Countdown to the AI Hackathon">
          <div class="cell"><b data-cd="d">—</b><span>Days</span></div>
          <div class="cell"><b data-cd="h">—</b><span>Hours</span></div>
          <div class="cell"><b data-cd="m">—</b><span>Mins</span></div>
          <div class="cell"><b data-cd="s">—</b><span>Secs</span></div>
        </div>
      </div>
    </div>
  </section>

"""

CITY_STAGE = """      <div class="city-stage rv" id="cityStage">
        <canvas id="cityGl" aria-label="Interactive 3D Cloud City: each building is an AWS service you will learn. Click a building to explore it."></canvas>
        <div class="city-ctrl">
          <button type="button" id="cityDayNight" aria-pressed="false" aria-label="Toggle day and night">
            <svg class="moon" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>
            <svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
            <span>Night</span>
          </button>
        </div>
        <div class="city-tip" id="cityTip" aria-live="polite"></div>
        <aside class="city-panel" id="cityPanel" hidden aria-label="Service details">
          <button type="button" class="city-close" aria-label="Close">×</button>
          <p class="kicker">Cloud City · Service</p>
          <h3 data-f="name"></h3>
          <p data-f="desc"></p>
          <div class="lab"><b>Try it in a lab</b><p data-f="lab"></p></div>
          <a class="ext" data-f="url" href="#" target="_blank" rel="noopener"></a>
          <a class="btn btn-green btn-sm" href="https://chat.whatsapp.com/K1Apv4qPphm21H7bYpgQLW" target="_blank" rel="noopener">Join the next lab →</a>
        </aside>
        <div class="city-fallback" aria-hidden="true"><span>Amazon EC2</span><span>Amazon S3</span><span>AWS Lambda</span><span>Amazon Bedrock</span><span>Amazon DynamoDB</span><span>Amazon API Gateway</span><span>Amazon CloudFront</span></div>
        <span class="stage-tag">Cloud City · Hover to peek · Click a building to fly in</span>
      </div>
"""

EV_TOOLS = f"""
          <div class="ev-tools">
            <button type="button" class="btn btn-ghost btn-sm" data-copy-link="events"><svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Copy link</button>
            <button type="button" class="btn btn-ghost btn-sm" data-ics><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>Add to calendar</button>
            <a class="btn btn-ghost btn-sm" data-gcal href="#" target="_blank" rel="noopener">Google Calendar ↗</a>
          </div>"""

TEAM_IMG = {"Mohsin": "team-mohsin.webp", "Muhammad Abdullah": "team-abdullah.webp", "Huzaifa": "team-huzaifa.webp", "Hozaifa": "team-hozaifa.webp"}


FAQ_EVENTS = f"""
          <details class="faq-item">
            <summary>Can I enter the AI Hackathon solo?<span class="plus" aria-hidden="true">+</span></summary>
            <div class="ans">Yes. You can enter solo or with a team of up to four. Applications are on <a href="{LUMA}" target="_blank" rel="noopener" style="color:var(--green-soft)">Luma</a>, and the WhatsApp community is where teams form.</div>
          </details>
          <details class="faq-item">
            <summary>When and where do I find event updates?<span class="plus" aria-hidden="true">+</span></summary>
            <div class="ans">The AI Hackathon is on Saturday, 12 December 2026, 9:30 AM to 5:30 PM. Every announcement goes to the WhatsApp community first.</div>
          </details>
"""

JOIN_STEPS = f"""
      <div id="joinSteps" class="rv">
        <div class="jsteps-head"><p class="kicker" style="margin:0">Your onboarding</p><b data-steps-count>0 / 3</b></div>
        <div class="jsteps-bar"><i></i></div>
        <div class="jsteps">
          <article class="card jstep" data-step="whatsapp">
            <div class="top"><p class="num">STEP 01</p><button type="button" class="jcheck" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5"/></svg></button></div>
            <h3>Join the WhatsApp community</h3>
            <p>Announcements, labs and team-finding all happen here.</p>
            <a class="btn btn-green btn-sm jgo" href="{WA}" target="_blank" rel="noopener">Join WhatsApp →</a>
          </article>
          <article class="card jstep" data-step="builder">
            <div class="top"><p class="num">STEP 02</p><button type="button" class="jcheck" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5"/></svg></button></div>
            <h3>Activate AWS Builder Center</h3>
            <p>Unlock labs, Skill Builder and student rewards with your free account.</p>
            <a class="btn btn-green btn-sm jgo" href="https://builder.aws.com" target="_blank" rel="noopener">Open Builder Center ↗</a>
          </article>
          <article class="card jstep" data-step="hackathon">
            <div class="top"><p class="num">STEP 03</p><button type="button" class="jcheck" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5"/></svg></button></div>
            <h3>Apply to the AI Hackathon</h3>
            <p>Saturday, 12 December 2026. Solo or teams of up to four.</p>
            <a class="btn btn-green btn-sm jgo" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
          </article>
        </div>
      </div>
"""

PAGE_404 = f"""
  <!-- ============ PAGE : 404 ============ -->
  <div class="page" data-page="404" id="page-404">
  <section>
    <div class="wrap nf">
      <p class="kicker">Error</p>
      <div class="nf-code">4<span>0</span>4</div>
      <h2>This route isn't deployed.</h2>
      <pre class="nf-term">$ aws s3 cp s3://sbg-myu/<span id="nfRoute">page</span> .
<span class="err">An error occurred (NoSuchKey): The specified key does not exist.</span></pre>
      <div class="hero-ctas">
        <a class="btn btn-green" href="#/home">Back to home →</a>
        <a class="btn btn-ghost" href="#/events">See the hackathon</a>
      </div>
    </div>
  </section>
  </div><!-- /page-404 -->
"""

REWARDS = """
      <div class="rewards-stage rv" id="rewardsStage">
        <canvas id="rewardsGl" aria-label="3D member rewards: exam voucher, cloud credit coin and builder badge. Click one to flip it."></canvas>
        <div class="rewards-caption" id="rewardsCaption" aria-live="polite"><b>Member rewards</b><span>Exam vouchers, cloud credits and swag.</span></div>
        <span class="stage-tag">Click a reward to flip it</span>
      </div>
"""

MINI_COUNTDOWN = """
  /* ---------- home teaser countdown (shares the hackathon target) ---------- */
  (function(){
    var cells = document.querySelectorAll("[data-cd]");
    if(!cells.length) return;
    function mt(){
      var diff = Math.max(target - Date.now(), 0);
      var v = { d: Math.floor(diff / 864e5), h: pad(Math.floor(diff / 36e5) % 24), m: pad(Math.floor(diff / 6e4) % 60), s: pad(Math.floor(diff / 1e3) % 60) };
      cells.forEach(function(c){ c.textContent = v[c.getAttribute("data-cd")]; });
    }
    mt(); setInterval(mt, 1000);
  })();
"""

out = src

# ---------- 9. assets out of the HTML ----------
out = resub(r'<script src="data:application/javascript;base64,[^"]+"></script>', '<script src="assets/three.min.js"></script>', out)
out = resub(r'(<img class="hero-lanyard-img" src=")data:image/webp;base64,[^"]+"', r'\1assets/hero-lanyard.webp"', out)
out = sub(out, 'width="1047" height="1065" fetchpriority="high"', 'width="1006" height="1024" fetchpriority="high"')
out = resub(r'url\("data:image/jpeg;base64,[^"]+"\)', 'url("assets/poster.webp")', out)
out = resub(r'(<img src=")data:image/jpeg;base64,[^"]+(" alt="AI Hackathon)', r'\1assets/poster.webp\2', out)
for name, f in TEAM_IMG.items():
    out = resub(r'<img src="data:image/jpeg;base64,[^"]+" alt="Portrait of ' + re.escape(name) + ',',
                f'<img src="assets/{f}" width="640" height="853" alt="Portrait of {name},', out)
out = sub(out, '<link rel="preconnect" href="https://fonts.googleapis.com" />',
          '<link rel="preload" as="image" href="assets/hero-lanyard.webp" type="image/webp" fetchpriority="high" />\n'
          '<link rel="preload" as="script" href="assets/three.min.js" />\n<link rel="preconnect" href="https://fonts.googleapis.com" />')

# ---------- 1. hero shatter ----------
out = sub(out, "#heroTrack{height:175vh;position:relative}", "#heroTrack{height:230vh;position:relative}")
out = sub(out, "  #heroTrack{height:160vh}", "  #heroTrack{height:200vh}")
out = sub(out, '      <div class="hero-shade"></div>\n',
          '      <div class="hero-shade"></div>\n      <canvas id="heroGl" class="hero-gl" aria-hidden="true"></canvas>\n')
out = sub(out, '<div class="scroll-hint" aria-hidden="true"><span>Scroll</span>',
          '<div class="scroll-hint" aria-hidden="true"><span>Scroll to shatter</span>')
out = sub(out, '<p class="kicker">AWS Student Builder Group · MYU</p>\n          <h1>',
          URGENT_PILL + '<p class="kicker">AWS Student Builder Group · MYU</p>\n          <h1>')

# ---------- 2. logo + global chrome ----------
out = sub(out, '<link rel="icon" href="data:," />', f'<link rel="icon" href="{FAVICON}" />')
out = resub(r'<img src="data:image/png;base64,[^"]+" alt="AWS Student Builder Group MYU logo" />', LOGO_SVG, out)
out = resub(r'<img class="flogo" src="data:image/png;base64,[^"]+" alt="AWS Student Builder Group MYU logo" />',
            '<div class="foot-brand">' + LOGO_SVG + '<div><b>AWS Student Builder Group</b><span>Muslim Youth University</span></div></div>', out)
out = sub(out, '<body>\n', '<body>\n' + BODY_START)

# ---------- 3. home ----------
out = sub(out, "  </div><!-- /page-home -->", HOME_SECTIONS + "  </div><!-- /page-home -->")

# ---------- 4. about ----------
out = cut(out, '      <div class="sprite-stage rv" id="spriteStage">', '      <div class="grid3">\n        <article class="card tilt rv">\n          <p class="num">01</p>\n          <h3>Hands-on cloud labs')
out = sub(out, '      <div class="grid3">\n        <article class="card tilt rv">\n          <p class="num">01</p>\n          <h3>Hands-on cloud labs',
          CITY_STAGE + '      <div class="grid3">\n        <article class="card tilt rv">\n          <p class="num">01</p>\n          <h3>Hands-on cloud labs')
out = cut(out, "/* ---------- soft sprite cloud (About) ---------- */", "/* ---------- join / contact ---------- */")
out = cut(out, "  /* ================================================================\n     SOFT SPRITE CLOUD",
          "  /* ================================================================\n     BENEFITS")

# ---------- 5. events ----------
out = sub(out, f'''            <a class="btn btn-green" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
            <a class="btn btn-ghost" href="{WA}" target="_blank" rel="noopener">Find a team on WhatsApp</a>
          </div>''', f'''            <a class="btn btn-green apply-cta" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
            <a class="btn btn-ghost" href="{WA}" target="_blank" rel="noopener">Find a team on WhatsApp</a>
          </div>{EV_TOOLS}''')
out = sub(out, f'''          <div class="hero-ctas" style="margin-top:18px">
            <a class="btn btn-green" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
          </div>''', f'''          <p class="closed-note" style="margin-top:14px">Applications closed — see you at the build.</p>
          <div class="hero-ctas" style="margin-top:18px">
            <a class="btn btn-green apply-cta" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
          </div>''')

# ---------- 6. team + benefits ----------
out = sub(out, "      </div>\n\n      <div class=\"builder rv\">", "      </div>\n" + REWARDS + "\n      <div class=\"builder rv\">")

out = sub(out, '        <canvas id="benefitsGl" aria-hidden="true"></canvas>\n', '')
out = cut(out, "#benefitsGl{", ".builder-top{")
out = cut(out, "  /* ================================================================\n     BENEFITS — slowly rotating wireframe globe", "  /* ================================================================\n     HERO LANYARD")

# ---------- 7. faq / join / 404 ----------
out = sub(out, """            <div class="ans">Official AWS merchandise (t-shirts, stickers, notebooks, pins, badges) is distributed during in-person workshops, bootcamps, hackathons, and community challenge events.</div>
          </details>
        </div>""", """            <div class="ans">Official AWS merchandise (t-shirts, stickers, notebooks, pins, badges) is distributed during in-person workshops, bootcamps, hackathons, and community challenge events.</div>
          </details>""" + FAQ_EVENTS + """        </div>""")
out = sub(out, '      <div class="grid3" style="margin-top:20px">\n        <article class="card contact-card rv">',
          JOIN_STEPS + '\n      <div class="grid3" style="margin-top:20px">\n        <article class="card contact-card rv">')
out = sub(out, "  </div><!-- /page-join -->\n", "  </div><!-- /page-join -->\n" + PAGE_404)

# ---------- router: transitions, 404, scene lifecycle ----------
out = sub(out, 'var ROUTES = ["home","about","benefits","events","team","faq","join"];',
          'var ROUTES = ["home","about","benefits","events","team","faq","join","404"];')
out = sub(out, '    return LEGACY[h] || "home";', '    return LEGACY[h] || (h ? "404" : "home");')
out = sub(out, 'window.addEventListener("hashchange", function(){ showPage(routeFromHash()); });',
          'window.addEventListener("hashchange", function(){ transitionTo(routeFromHash()); });')
out = sub(out, "  function showPage(name){\n    currentPage = name;",
          "  function showPage(name){\n    if(currentPage !== name) leavePage3D(currentPage);\n    currentPage = name;\n"
          "    if(name === \"404\" && window.SBG && window.SBG.show404) window.SBG.show404();")
out = sub(out, "      readHeroProgress();\n    }); });",
          "      readHeroProgress();\n      runPageInits(name);\n    }); });")

# ---------- CSS + JS ----------
out = sub(out, "@media (prefers-reduced-motion: reduce){", HERO_CSS + pages_css + feat_css + "\n@media (prefers-reduced-motion: reduce){")
out = sub(out, "  /* ---------- scroll wiring ---------- */",
          hero_js + MINI_COUNTDOWN + pages_js + feat_js + "\n  /* ---------- scroll wiring ---------- */")

assert "spriteGl" not in out and "initSpriteCloud" not in out
assert "base64," not in out, "an embedded asset is still inline"
dest = ROOT / "site" / "index.html"
dest.write_text(out, encoding="utf-8")
print("wrote", dest, f"{len(out.encode()) // 1024} KB  (needs the assets/ folder next to it)")

# ---------- single-file build: everything inline, works from any host or straight from disk ----------
import base64
single = out
for f in sorted(p.name for p in ASSETS.glob("*.webp")):
    uri = "data:image/webp;base64," + base64.b64encode((ASSETS / f).read_bytes()).decode()
    single = single.replace(f'href="assets/{f}" type="image/webp" fetchpriority="high"', "")  # preload hint not needed
    single = single.replace(f"assets/{f}", uri)
single = re.sub(r'<link rel="preload" as="image" [^>]*/>\n', "", single)
single = sub(single, '<link rel="preload" as="script" href="assets/three.min.js" />\n', "")
three_src = (ASSETS / "three.min.js").read_text(encoding="utf-8")
assert "</script" not in three_src.lower()
single = sub(single, '<script src="assets/three.min.js"></script>', "<script>\n" + three_src + "\n</script>")
assert not re.search(r'(src|href)="assets/|url\("assets/', single), "single-file build still references assets/"
sdest = ROOT / "site-single" / "index.html"
sdest.parent.mkdir(exist_ok=True)
sdest.write_text(single, encoding="utf-8")
print("wrote", sdest, f"{len(single.encode()) // 1024} KB  (self-contained)")
