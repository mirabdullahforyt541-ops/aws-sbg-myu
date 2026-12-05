"""Builds site/index.html (+ site/assets/) from the attached original site.

Run `node build/assets.js` first: it writes the images and three.min.js into site/assets/.

Layers applied on top of the original:
  1. WebGL shatter hero (hero_shatter.js) with the high-quality cut-out
  2. Chip logo + name lockup, favicon
  3. Home: urgency pill, stats + live ring, chip board, steps, teaser, explore
  4. About: Cloud City (day/night, click-to-fly panel)
  5. Events: copy link, calendar, ticket with QR, timeline, team finder
  6. Team: flip cards + connection lines; Benefits: 3D rewards + counters
  7. FAQ: search, categories; Join: step tracker, chip activation; 404 page
  8. Global: boot screen, page transitions, cursor grid, sound toggle, easter eggs
  9. Assets moved out of the HTML into site/assets/
"""
import pathlib
import re
import subprocess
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
QR_SVG = subprocess.run(["node", str(B / "qr.js"), LUMA], check=True, capture_output=True, text=True).stdout


def boot_cells():
    """The logo as 32 pixel cells that fly in from scattered positions."""
    cells = []
    for x in range(2, 7):
        cells += [(x, 1), (x, 7)]
    for x in (2, 4, 6):
        cells += [(x, 0), (x, 8)]
    for y in range(2, 7):
        cells += [(1, y), (7, y)]
    for y in (2, 4, 6):
        cells += [(0, y), (8, y)]
    out = []
    for i, (x, y) in enumerate(cells):
        # deterministic scatter (no randomness so builds are reproducible)
        a = (i * 137.5) % 360
        r = 6 + (i * 7) % 5
        import math
        tx = round(math.cos(math.radians(a)) * r, 2)
        ty = round(math.sin(math.radians(a)) * r, 2)
        tr = (i * 53) % 180 - 90
        d = round(0.02 * i, 2)
        out.append(f'<rect x="{x}" y="{y}" width="1" height="1" style="--tx:{tx}px;--ty:{ty}px;--tr:{tr}deg;--d:{d}s"/>')
    return "".join(out)


BOOT = f"""<div id="boot" role="status" aria-label="Loading">
  <div class="boot-inner">
    <svg class="boot-chip" viewBox="-0.5 -0.5 10 10" aria-hidden="true">{boot_cells()}<rect class="boot-core" x="2.4" y="2.4" width="4.2" height="4.2" style="--d:0s"/></svg>
    <p class="boot-title">Initializing</p>
    <div class="boot-bar"><i></i></div>
    <p class="boot-log" id="bootLog">&gt; booting AWS Student Builder Group MYU</p>
  </div>
</div>
<script>(function(){{var S=window.SBG=window.SBG||{{}};S.booting=true;S.bootStart=performance.now();
try{{if(sessionStorage.getItem("sbg-booted")){{S.bootFast=true;S.booting=false;var b=document.getElementById("boot");if(b)b.remove();}}}}catch(e){{}}
var L=["mounting /labs","provisioning cloud credits","warming up Bedrock","waking the ghost","assembling the chip"],i=0,el=document.getElementById("bootLog");
var iv=setInterval(function(){{if(!S.booting||!el||!el.isConnected){{clearInterval(iv);return;}}el.textContent="> "+L[i%L.length];i++;}},280);}})();</script>
<div id="wipe" aria-hidden="true">{LOGO_PLAIN}</div>
<div id="gridGlow" aria-hidden="true"></div>
<div id="toast" role="status" aria-live="polite"></div>
"""

SOUND_BTN = """<button id="soundBtn" type="button" aria-pressed="false" aria-label="Turn interface sounds on">
      <svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="waves" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/><path class="mute" d="m17 9 5 6m0-6-5 6"/></svg>
    </button>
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
      <div class="live-row rv">
        <div class="live"><span class="live-dot" aria-hidden="true"></span><div class="ring" id="ringDays"><b>LIVE</b></div><span id="ringDaysLabel">Counting down to the AI Hackathon</span></div>
        <div class="live" id="ringLabs" hidden><div class="ring"><b>LABS</b></div><span id="ringLabsLabel"></span></div>
      </div>
    </div>
  </section>

  <section class="home-sec" id="toolbox">
    <div class="wrap">
      <div class="sec-head rv">
        <p class="kicker">What you will build with</p>
        <h2>One chapter. The whole <span class="hl">AWS toolbox.</span></h2>
        <p class="lede">Every lab plugs into real AWS services. Hover a service to follow the data from the chip to the cloud.</p>
      </div>
      <div class="chip-stage rv" id="chipStage">
        <canvas id="chipGl" aria-label="3D chip wired to AWS services: EC2, S3, DynamoDB, Lambda, Bedrock and API Gateway"></canvas>
        <div class="chip-labels" id="chipLabels"></div>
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
      <div class="teaser urgent rv">
        <div>
          <p class="kicker" data-urgency><span data-urgency-text>Next up · Applications open</span></p>
          <h3>AI Hackathon — Build with <span style="color:var(--violet)">Kiro</span></h3>
          <p>Saturday, 12 December 2026 · 9:30 AM – 5:30 PM. Solo or teams of up to four, sponsored by AWS and Kiro.</p>
          <p class="closed-note">Applications closed — see you at the build.</p>
          <div class="hero-ctas">
            <a class="btn btn-green apply-cta magnetic" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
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

  <section class="home-sec" id="explore">
    <div class="wrap">
      <div class="sec-head rv">
        <p class="kicker">Explore the chapter</p>
        <h2>Everything in <span class="hl">one place</span></h2>
      </div>
      <div class="explore">
        <a class="card tilt explore-card rv" href="#/about"><p class="num">ABOUT</p><h3>Walk through Cloud City</h3><p>An interactive 3D town of the AWS services you will learn.</p><span class="go">Open →</span></a>
        <a class="card tilt explore-card rv" href="#/benefits"><p class="num">WHY JOIN</p><h3>Member benefits</h3><p>Expert sessions, exam vouchers, cloud credits and swag.</p><span class="go">Open →</span></a>
        <a class="card tilt explore-card rv" href="#/team"><p class="num">TEAM</p><h3>Meet the builders</h3><p>The core team running labs, events and the hackathon.</p><span class="go">Open →</span></a>
        <a class="card tilt explore-card rv" href="#/faq"><p class="num">FAQ</p><h3>Questions, answered</h3><p>Who can join, what you need, and how rewards work.</p><span class="go">Open →</span></a>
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
            <button type="button" class="btn btn-ghost btn-sm" data-ics><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>Add to calendar (.ics)</button>
            <a class="btn btn-ghost btn-sm" data-gcal href="#" target="_blank" rel="noopener">Google Calendar ↗</a>
          </div>"""

TIMELINE = [
    ("09:30", "Check-in & team formation", "Find your team or go solo. Get set up and online."),
    ("10:00", "Kickoff & theme reveal", "One theme for everyone, announced live."),
    ("10:30", "Build sprint begins", "Build with Kiro and AWS. Mentors walk the floor."),
    ("13:00", "Lunch & mentor check-ins", "Refuel, then a quick progress check with mentors."),
    ("15:30", "Submissions close", "Push your code and record what you built."),
    ("16:00", "Demos", "Every team shows their build."),
    ("17:00", "Judging & awards", "Winners announced, swag handed out."),
    ("17:30", "Wrap-up", "Photos, thanks and see you at the next one."),
]
TL_HTML = "".join(f'<li class="tl-item"><time>{t}</time><h3>{h}</h3><p>{p}</p></li>' for t, h, p in TIMELINE)

TEAM_FINDER_SOLO = "Looking for a team 🙋\nName:\nSkills (frontend / backend / AI / design):\nWhat I want to build:\nAvailable for the AI Hackathon on 12 Dec: yes"
TEAM_FINDER_LEAD = "Looking for members 🚀\nTeam name:\nWe have: (e.g. 2 devs)\nWe need: (e.g. designer, AI person)\nIdea in one line:\nDM me to join"


def attr(s):
    return s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")


EVENTS_EXTRA = f"""
      <div class="ticket-wrap rv">
        <div class="ticket tilt" id="ticket">
          <div class="ticket-main">
            <span class="ticket-admit">ADMIT ONE BUILDER</span>
            <p class="kicker">AWS Student Builder Group · MYU</p>
            <h3>AI Hackathon — Build with <span style="color:var(--violet)">Kiro</span></h3>
            <div class="ticket-meta">
              <div>Date<b>Sat, 12 Dec 2026</b></div>
              <div>Time<b>9:30 AM – 5:30 PM</b></div>
              <div>Format<b>Solo or teams of 4</b></div>
              <div>Sponsors<b>AWS &amp; Kiro</b></div>
              <div>Entry<b>Apply on Luma</b></div>
            </div>
            <p class="closed-note" style="margin-top:14px">Applications closed — see you at the build.</p>
          </div>
          <div class="ticket-stub">
            <a href="{LUMA}" target="_blank" rel="noopener" aria-label="Apply on Luma">{QR_SVG}</a>
            <span>Scan to apply</span>
          </div>
        </div>
      </div>

      <div class="tl-wrap">
        <div class="sec-head rv" style="margin-bottom:0">
          <p class="kicker">Build day</p>
          <h2>Saturday, <span class="hl">9:30 to 5:30</span></h2>
          <p class="lede">Scroll to follow the chip through the day.</p>
          <p class="tl-note">Times are a guide. The final agenda is shared in the WhatsApp community.</p>
        </div>
        <ol id="timeline" class="rv">
          <span class="tl-fill" aria-hidden="true"></span>
          <svg class="tl-runner" viewBox="0 0 9 9" aria-hidden="true"><path d="{LOGO_PATH}"/></svg>
          {TL_HTML}
        </ol>
      </div>

      <div class="finder">
        <article class="card rv">
          <h3><span class="tag">Solo</span>Looking for a team</h3>
          <p>Have skills but no team yet? Post a short intro in the WhatsApp community and teams will reach out.</p>
          <pre>{TEAM_FINDER_SOLO}</pre>
          <div class="row">
            <button type="button" class="btn btn-ghost btn-sm" data-template="{attr(TEAM_FINDER_SOLO)}">Copy template</button>
            <a class="btn btn-green btn-sm" href="{WA}" target="_blank" rel="noopener">Post on WhatsApp →</a>
          </div>
        </article>
        <article class="card rv">
          <h3><span class="tag b">Team</span>Looking for members</h3>
          <p>Got a team of one to three? Say who you need and pitch your idea in a line. Teams can be up to four.</p>
          <pre>{TEAM_FINDER_LEAD}</pre>
          <div class="row">
            <button type="button" class="btn btn-ghost btn-sm" data-template="{attr(TEAM_FINDER_LEAD)}">Copy template</button>
            <a class="btn btn-green btn-sm" href="{WA}" target="_blank" rel="noopener">Post on WhatsApp →</a>
          </div>
        </article>
      </div>
"""

TEAM_FOCUS = {
    "Mohsin": ["Chapter roadmap", "Community leadership", "AWS community liaison"],
    "Muhammad Abdullah": ["Day-to-day operations", "Events", "Community growth"],
    "Huzaifa": ["Hands-on labs", "Hackathon infrastructure", "Deployments"],
    "Hozaifa": ["Partnerships", "Sponsors", "Speakers & outreach"],
}
TEAM_IMG = {"Mohsin": "team-mohsin.webp", "Muhammad Abdullah": "team-abdullah.webp", "Huzaifa": "team-huzaifa.webp", "Hozaifa": "team-hozaifa.webp"}


def flip_member(m):
    inner = m.group(1)
    role = re.search(r'<span class="mrole">([^<]+)</span>', inner).group(1)
    name = re.search(r"<h3>([^<]+)</h3>", inner).group(1)
    link = re.search(r'(<a class="mlink".*?</a>)', inner, re.S).group(1)
    focus = "".join(f"<li>{f}</li>" for f in TEAM_FOCUS[name])
    back = (f'<div class="face back"><span class="mrole">{role}</span><h3>{name}</h3>'
            f'<p class="kicker">Focus areas</p><ul>{focus}</ul>{link}</div>')
    front = f'<div class="face front">{inner}<p class="flip-hint" style="padding:0 20px 16px;margin:0">Hover or tap to flip</p></div>'
    return (f'<article class="member tilt rv" tabindex="0" aria-label="{name}, {role}. Press Enter to flip the card.">'
            f'<div class="flip">{front}{back}</div></article>')


FAQ_TOOLS = """<div class="faq-tools">
            <label class="faq-search"><span class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Search questions</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
              <input id="faqSearch" type="search" placeholder="Search questions…" autocomplete="off" />
            </label>
            <div class="faq-cats" role="group" aria-label="Filter by category">
              <button type="button" data-faq-cat="all" aria-pressed="true">All</button>
              <button type="button" data-faq-cat="joining" aria-pressed="false">Joining</button>
              <button type="button" data-faq-cat="rewards" aria-pressed="false">Rewards</button>
              <button type="button" data-faq-cat="events" aria-pressed="false">Events</button>
            </div>
          </div>
          """

FAQ_EVENTS = f"""
          <details class="faq-item" data-cat="events">
            <summary>Can I enter the AI Hackathon solo?<span class="faq-tag events">Events</span><span class="plus" aria-hidden="true">+</span></summary>
            <div class="ans">Yes. You can enter solo or with a team of up to four. Applications are on <a href="{LUMA}" target="_blank" rel="noopener" style="color:var(--green-soft)">Luma</a>, and the WhatsApp community is where teams form.</div>
          </details>
          <details class="faq-item" data-cat="events">
            <summary>When and where do I find event updates?<span class="faq-tag events">Events</span><span class="plus" aria-hidden="true">+</span></summary>
            <div class="ans">The AI Hackathon is on Saturday, 12 December 2026, 9:30 AM to 5:30 PM. Every announcement goes to the WhatsApp community first.</div>
          </details>
          <p id="faqEmpty" hidden>No questions match. Ask us directly in the <a href="{WA}" target="_blank" rel="noopener">WhatsApp community</a>.</p>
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
      <div class="stats compact rv" style="margin-top:18px">
        <div class="stat"><b data-to="900" data-suffix="+">900+</b><span>Labs on Builder Center</span></div>
        <div class="stat"><b data-to="12">12</b><span>Months of Skill Builder access</span></div>
        <div class="stat"><b data-to="2">2</b><span>Certification tracks: CLF-C02 &amp; SAA-C03</span></div>
        <div class="stat"><b data-to="4">4</b><span>Reward types: vouchers, credits, swag, certificates</span></div>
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
out = sub(out, '<body>\n', '<body>\n' + BOOT)
out = sub(out, '    <button id="menuBtn"', '    ' + SOUND_BTN + '<button id="menuBtn"')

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
out = sub(out, '      <div class="countdown-band rv">\n', '      <div class="countdown-band rv">\n        <canvas id="eventGl" aria-hidden="true"></canvas>\n')
out = sub(out, f'''            <a class="btn btn-green" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
            <a class="btn btn-ghost" href="{WA}" target="_blank" rel="noopener">Find a team on WhatsApp</a>
          </div>''', f'''            <a class="btn btn-green apply-cta magnetic" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
            <a class="btn btn-ghost" href="{WA}" target="_blank" rel="noopener">Find a team on WhatsApp</a>
          </div>{EV_TOOLS}''')
out = sub(out, f'''          <div class="hero-ctas" style="margin-top:18px">
            <a class="btn btn-green" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
          </div>''', f'''          <p class="closed-note" style="margin-top:14px">Applications closed — see you at the build.</p>
          <div class="hero-ctas" style="margin-top:18px">
            <a class="btn btn-green apply-cta magnetic" href="{LUMA}" target="_blank" rel="noopener">Apply on Luma →</a>
          </div>''')
out = sub(out, "    </div>\n  </section>\n  </div><!-- /page-events -->", EVENTS_EXTRA + "    </div>\n  </section>\n  </div><!-- /page-events -->")

# ---------- 6. team + benefits ----------
out = sub(out, """      <div class="sec-head rv">
        <p class="kicker">Core team</p>
        <h2>The builders running the chapter</h2>
        <p class="lede">The founding core team of AWS Student Builder Group MYU — the people organising the labs, the workshops and the hackathon.</p>
      </div>""", """      <svg id="teamLines" aria-hidden="true"><path d=""/><circle r="5" cx="-20" cy="-20"/></svg>
      <div class="team-head">
        <div class="sec-head rv">
          <p class="kicker">Core team</p>
          <h2>The builders running the chapter</h2>
          <p class="lede">The founding core team of AWS Student Builder Group MYU — the people organising the labs, the workshops and the hackathon. Hover a card to find them on the network, and flip it to see what they focus on.</p>
        </div>
        <div id="teamNet" class="rv" aria-hidden="true"><canvas id="teamGl"></canvas></div>
      </div>""")
out = resub(r'<article class="member tilt rv">(.*?)</article>', flip_member, out, 4, re.S)
out = sub(out, "      </div>\n\n      <div class=\"builder rv\">", "      </div>\n" + REWARDS + "\n      <div class=\"builder rv\">")

# ---------- 7. faq / join / 404 ----------
out = sub(out, """          <h2>Questions, <span class="hl">answered.</span></h2>
        </div>""", """          <h2>Questions, <span class="hl">answered.</span></h2>
          <div class="faq-chip" aria-hidden="true"><canvas id="faqGl"></canvas><span class="stage-tag">Open a question — the chip reacts</span></div>
        </div>""")
out = sub(out, '        <div class="faq-list rv">\n', '        <div class="rv">\n          ' + FAQ_TOOLS + '<div class="faq-list">\n')
FAQ_CATS = [("Who can join", "joining", "Joining"), ("Do I need prior", "joining", "Joining"),
            ("How do I receive AWS Exam", "rewards", "Rewards"), ("How do I get official AWS Swags", "rewards", "Rewards")]
for start, cat, label in FAQ_CATS:
    out = resub(r'<details class="faq-item">\n(\s*)<summary>(' + re.escape(start) + r'[^<]*)<span class="plus"',
                rf'<details class="faq-item" data-cat="{cat}">\n\1<summary>\2<span class="faq-tag {cat}">{label}</span><span class="plus"', out)
out = sub(out, """            <div class="ans">Official AWS merchandise (t-shirts, stickers, notebooks, pins, badges) is distributed during in-person workshops, bootcamps, hackathons, and community challenge events.</div>
          </details>
        </div>""", """            <div class="ans">Official AWS merchandise (t-shirts, stickers, notebooks, pins, badges) is distributed during in-person workshops, bootcamps, hackathons, and community challenge events.</div>
          </details>""" + FAQ_EVENTS + """          </div>
        </div>""")
out = sub(out, '        <div class="rings-content">\n          <p class="kicker">Join the club</p>',
          '        <div class="rings-content">\n          <div id="joinChip" aria-hidden="true"><canvas id="joinGl"></canvas></div>\n          <p class="kicker">Join the club</p>')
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
          "      readHeroProgress();\n      runPageInits(name);\n      if(window.SBG && window.SBG.timelineUpdate) window.SBG.timelineUpdate();\n    }); });")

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
