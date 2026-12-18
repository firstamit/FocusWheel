/* AnimKit – Amit's shared animation library (started 18 Dec 2026, version 0.2). Written in JavaScript.
   The rules live HERE as code, so no animation has to remember them. Numbers in brackets are
   rule numbers in "Combined Animation Rules". What can NOT be code (what to explain, in which
   order, which example) stays in the rule document.

   Modules:
     AnimKit.DEFAULTS   every number from the rules (times, speeds, pause roller, colours, voices)
     AnimKit.player()   the ONE shared player: top bar, bottom bar, progress line, keys, memory
     AnimKit.zoom()     pinch / trackpad / Ctrl+scroll zoom around the fingers, pan, − + buttons
     AnimKit.focus()    only the focus is bright, the rest dark; at most 3 places
     AnimKit.mark()     thin rounded highlight box, soft glow, light sweep, two soft blinks
     AnimKit.fly() / born()   slow flight with soft stop (no overshoot); birth from the centre
     AnimKit.bubble     the ONE commentary bubble: placement, crosshair side, line to the thing
     AnimKit.arrows     arrows that never go inside a box and stay until their job is done
     AnimKit.Timeline   the progress line as a time line of the playing part
     AnimKit.partTitle  part number and title in the top bar
     AnimKit.speakable  code names split into words for the voice
     AnimKit.exampleIntro  "Example 3 of 5 · title" screen before every example
     AnimKit.check()    finds rule breaks on the screen (for a Playwright test) */
(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const $ = s => typeof s === "string" ? document.querySelector(s) : s;
  const rect = el => { const r = el.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem("ak." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("ak." + k, JSON.stringify(v)); } catch (e) {} }
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const overlap = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

  /* ---------- Every number from the rules ---------- */
  const DEFAULTS = {
    holdMs: 2500,            // 1.4 a  the eyes stay at least 2.5 s on a spot
    zoomMs: 1700,            // 1.4 c  every zoom about 1.7 s
    stillStepMs: 1500,       // 1.4 d  a step where nothing moves still lasts 1.5 s
    autoplayGapMs: 2500,     // 1.4 e  reading pause between slides (not after a part's last slide, 1.16 c)
    bubbleFlyMaxGapMs: 2000, // 1.14 l bubble gone ≤ 2 s → it flies; longer → it is born at the new place
    pauseMs: 2000,           // pause before every move; default 2 s (decided 17 Dec 2026, replaces 0.5 s of 1.14 d)
    pauseSteps: [0, 250, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 12000, 15000,
      20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000, 60000], // 1.14 e pause roller
    speeds: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], // b3f speed roller; starts at 1× (1.2 d)
    maxFocus: 3,             // 1.5 b  one focus, at most 2–3 places together
    arrowGap: 8,             // 1.15 a tip a few px outside the border
    breathMs: 2000,          // b3b   the progress tip glows inside once every 2 s while playing
    voice: {intellij: {lang: "hi", name: "Tripti"}, browser: {lang: "en", name: "Jessica"}}, // 1.9 d
    colours: {               // 3.10 a fixed colours, one per part, forever
      runner: "#7F8CFF", worker: "#C0DD97", fixture: "#4FC3F7", failed: "#E24B4A", gold: "#FAC775",
      page: "#0D0D0D", text: "#E6E6E6", running: "#2D5BD7"
    }
  };

  /* ---------- Look (injected once) ---------- */
  function css() {
    if ($("#ak-css")) return;
    const s = document.createElement("style"); s.id = "ak-css"; s.textContent = `
.ak-top{position:fixed;left:0;right:0;top:0;height:44px;display:flex;align-items:center;gap:8px;padding:0 10px;z-index:60;
  background:rgba(13,13,13,.72);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font:13px -apple-system,system-ui,sans-serif;color:${DEFAULTS.colours.text}}
.ak-top .ak-ttl{flex:1;text-align:center;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ak-btn{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);color:inherit;border-radius:9px;min-width:34px;height:30px;padding:0 9px;font:inherit;cursor:pointer}
.ak-bottom{position:fixed;left:50%;transform:translateX(-50%);bottom:10px;width:min(760px,calc(100% - 20px));z-index:60;font:12px -apple-system,system-ui,sans-serif;color:${DEFAULTS.colours.text}}
.ak-line{position:relative;height:26px;margin:0 4px 6px;cursor:pointer;touch-action:none}
.ak-line .ak-track{position:absolute;left:0;right:56px;top:12px;height:2px;border-radius:2px;background:rgba(255,255,255,.18)}
.ak-line .ak-fill{position:absolute;left:0;top:0;height:2px;border-radius:2px;background:#fff}
.ak-line .ak-tip{position:absolute;top:-4px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:#fff;z-index:2}
.ak-line .ak-dot{position:absolute;top:-2px;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:rgba(255,255,255,.45)}
.ak-line .ak-dot.ak-on{width:8px;height:8px;top:-3px;margin-left:-4px;background:#fff}
.ak-line .ak-left{position:absolute;right:0;top:4px;width:52px;text-align:right;opacity:.8}
.ak-line .ak-hover{position:absolute;bottom:24px;transform:translateX(-50%);padding:3px 8px;border-radius:8px;white-space:nowrap;
  background:rgba(30,30,30,.8);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.15);display:none}
.ak-playing .ak-tip{animation:ak-breath ${DEFAULTS.breathMs}ms ease-in-out infinite}
@keyframes ak-breath{0%,100%{background:#d8d8d8}50%{background:#fff}}
.ak-pill{display:flex;justify-content:center;align-items:center;gap:6px;padding:6px 10px;border-radius:16px;
  background:rgba(25,25,25,.72);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.12)}
.ak-roll{min-width:52px;text-align:center;touch-action:none;user-select:none}
.ak-dim{opacity:.22!important;filter:saturate(.4);transition:opacity .5s,filter .5s}
.ak-undim{transition:opacity .5s,filter .5s}
.ak-mark{position:fixed;pointer-events:none;border:1.5px solid ${DEFAULTS.colours.gold};border-radius:7px;box-shadow:0 0 10px ${DEFAULTS.colours.gold}88;z-index:40;overflow:hidden}
.ak-mark::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.35),transparent);animation:ak-sweep 1.1s ease-out 1 forwards}
@keyframes ak-sweep{to{left:110%}}
.ak-blink{animation:ak-blink .9s ease-in-out 2}
@keyframes ak-blink{50%{filter:brightness(1.6)}}
.ak-bubble{position:fixed;z-index:50;max-width:340px;padding:10px 13px;border-radius:14px;color:#fff;font:14px/1.4 -apple-system,system-ui,sans-serif;box-sizing:border-box;
  background:rgba(40,40,46,.55);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1.5px solid rgba(255,255,255,.28);
  transition:left .7s cubic-bezier(.25,.8,.25,1),top .7s cubic-bezier(.25,.8,.25,1),opacity .35s,filter .45s;opacity:0;filter:blur(6px)}
.ak-bubble.ak-in{opacity:1;filter:none}
.ak-bubble b{display:block;margin-bottom:3px}
.ak-bline{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:49}
.ak-intro{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.88);
  color:#fff;font:600 26px -apple-system,system-ui,sans-serif;opacity:0;transition:opacity .6s}
.ak-intro.ak-in{opacity:1}`;
    document.head.append(s);
  }
  const btn = (txt, label, fn) => { const b = document.createElement("button"); b.className = "ak-btn"; b.textContent = txt; b.setAttribute("aria-label", label); b.onclick = fn; return b; };

  /* ---------- 1.16 Timeline: the progress line is a time line of the playing part ---------- */
  class Timeline {
    constructor(parts) { this.parts = parts; }
    part(p) { const s = this.parts[p].slides, tot = s.reduce((a, b) => a + b, 0); return {name: this.parts[p].name, n: s.length, tot, start: k => s.slice(0, k).reduce((a, b) => a + b, 0)}; }
    at(p, k, msInSlide) {
      const P = this.part(p), done = Math.min(P.tot, P.start(k) + Math.min(msInSlide, this.parts[p].slides[k]));
      return {fill: P.tot ? done / P.tot : 1, leftMs: P.tot - done, left: Timeline.mmss(P.tot - done)};
    }
    seek(p, frac) {
      const s = this.parts[p].slides, P = this.part(p); let t = Math.max(0, Math.min(1, frac)) * P.tot;
      for (let k = 0; k < s.length; k++) { if (t <= s[k] || k === s.length - 1) return {slide: k, msInSlide: Math.min(t, s[k])}; t -= s[k]; }
    }
    static mmss(ms) { const s = Math.ceil(Math.max(0, ms) / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  }

  /* ---------- 1.2 b4 part number and title in the top bar ---------- */
  function partTitle(el, no, title) {
    el = $(el); if (!el) return;
    if (!el.dataset.akChapter) el.dataset.akChapter = el.textContent;
    const want = no == null ? el.dataset.akChapter : "Part " + no + " " + title;
    if (el.textContent !== want) el.textContent = want;
  }

  /* ---------- The ONE shared player (1.2, 1.3, 1.4, 1.16, 2.5 b3–b3h) ----------
     slides: [{part:1, partTitle:"await in JavaScript", name:"…", ms: 9000}]  (ms = how long the slide plays at 1×)
     show(i, msInSlide) is called by the player to draw that moment; the animation draws, the player keeps time.
     opts: {chapter:"1.a.1 Promise…", slides, show, onSpeed, onSound, mapUrl} */
  function player(opts) {
    css();
    const S = opts.slides, P = {i: 0, t: 0, playing: false, speed: store.get("speed", 1), sound: store.get("sound", true),
      pause: store.get("pause", DEFAULTS.pauseMs), gap: 0, last: 0};
    const parts = []; S.forEach((s, k) => { let p = parts[parts.length - 1]; if (!p || p.no !== s.part) parts.push(p = {no: s.part, title: s.partTitle, from: k, slides: []}); p.slides.push(s.ms); });
    const TL = new Timeline(parts.map(p => ({name: p.title, slides: p.slides})));
    const partOf = i => parts.findIndex(p => i >= p.from && i < p.from + p.slides.length);
    // top bar: [back to map] [−] [+] [↻] … part title (1.2 b, b2, b4, c2)
    const top = document.createElement("div"); top.className = "ak-top";
    const from = new URLSearchParams(location.search).get("from") || opts.mapUrl || "";
    if (from) top.append(btn("← Map", "Back to the map", () => { location.href = from; }));  // b2: on EVERY slide
    const zOut = btn("−", "Zoom out", () => P.zoom && P.zoom.by(1 / 1.25)), zIn = btn("+", "Zoom in", () => P.zoom && P.zoom.by(1.25));
    const ttl = document.createElement("div"); ttl.className = "ak-ttl"; ttl.textContent = opts.chapter || document.title;
    top.append(zOut, zIn, btn("↻", "Reload", () => location.reload()), ttl);
    // bottom: progress line (time left on its right) above the pill, never the lowest thing (b3g)
    const bot = document.createElement("div"); bot.className = "ak-bottom";
    const line = document.createElement("div"); line.className = "ak-line";
    line.innerHTML = '<div class="ak-track"><div class="ak-fill"></div><div class="ak-tip"></div></div><div class="ak-left"></div><div class="ak-hover"></div>';
    const pill = document.createElement("div"); pill.className = "ak-pill";
    const bPlay = btn("❚❚", "Play or pause", () => P.playing ? pause() : play());
    const bAuto = btn("⟳", "Autoplay", () => { P.auto = !P.auto; store.set("auto", P.auto); bAuto.style.opacity = P.auto ? 1 : .45; });
    P.auto = store.get("auto", true); bAuto.style.opacity = P.auto ? 1 : .45;
    const roll = (get, set, list, fmt, label) => { // b3f / 1.14 e: tap = one step, drag up/down = roll
      const b = btn(fmt(get()), label, null); b.classList.add("ak-roll"); let y0 = null, moved = false;
      const step = d => { const k = list.indexOf(get()), n = list[Math.max(0, Math.min(list.length - 1, (k < 0 ? 0 : k) + d))]; set(n); b.textContent = fmt(n); };
      b.onpointerdown = e => { y0 = e.clientY; moved = false; try { b.setPointerCapture(e.pointerId); } catch (x) {} };
      b.onpointermove = e => { if (y0 == null) return; const d = Math.trunc((y0 - e.clientY) / 18); if (d) { step(d); y0 = e.clientY; moved = true; } };
      b.onpointerup = () => { if (!moved) { const k = list.indexOf(get()); step(k === list.length - 1 ? -k : 1); } y0 = null; };
      return b;
    };
    const bSpeed = roll(() => P.speed, v => { P.speed = v; store.set("speed", v); opts.onSpeed && opts.onSpeed(v); }, DEFAULTS.speeds, v => v + "×", "Speed");
    const bPause = roll(() => P.pause, v => { P.pause = v; store.set("pause", v); }, DEFAULTS.pauseSteps, v => (v / 1000) + "s", "Pause before every move");
    const bSound = btn(P.sound ? "🔊" : "🔇", "Sound on or off", () => { P.sound = !P.sound; store.set("sound", P.sound); bSound.textContent = P.sound ? "🔊" : "🔇"; opts.onSound && opts.onSound(P.sound); });
    pill.append(btn("⏮", "Back", () => go(P.i - 1)), bPlay, btn("⏭", "Next", () => go(P.i + 1)), bAuto, bSpeed, bPause, bSound);
    bot.append(line, pill); document.body.append(top, bot); // b3: always shown, also on the intro slide
    const track = line.querySelector(".ak-track"), fill = line.querySelector(".ak-fill"), tip = line.querySelector(".ak-tip"), left = line.querySelector(".ak-left"), hov = line.querySelector(".ak-hover");

    function drawLine() {
      const p = partOf(P.i), part = parts[p], k = P.i - part.from;
      const st = TL.at(p, k, P.t), W = track.clientWidth, Pp = TL.part(p);
      [...track.querySelectorAll(".ak-dot")].forEach(d => d.remove());
      for (let j = 0; j < part.slides.length; j++) { const d = document.createElement("i"); d.className = "ak-dot" + (j === k ? " ak-on" : ""); d.style.left = (Pp.tot ? Pp.start(j) / Pp.tot * W : 0) + "px"; track.insertBefore(d, tip); }
      fill.style.width = st.fill * W + "px"; tip.style.left = st.fill * W + "px"; left.textContent = st.left + " left";
      partTitle(ttl, part.no, part.title);
      line.classList.toggle("ak-playing", P.playing);
    }
    function show() { opts.show && opts.show(P.i, P.t); drawLine(); }
    function go(i, t = 0) { P.i = Math.max(0, Math.min(S.length - 1, i)); P.t = t; P.gap = 0; show(); }
    function play() { P.playing = true; bPlay.textContent = "❚❚"; P.last = performance.now(); drawLine(); }  // 1.2 a: button = state
    function pause() { P.playing = false; bPlay.textContent = "▶"; drawLine(); }
    function frame(now) {
      if (P.playing) {
        const dt = (now - P.last) * P.speed; P.last = now;
        const ms = S[P.i].ms;
        if (P.t < ms) { P.t = Math.min(ms, P.t + dt); show(); }
        else {
          const lastOfPart = P.i === S.length - 1 || S[P.i + 1].part !== S[P.i].part; // 1.16 c: no gap after a part's last slide
          P.gap += dt;
          if (!P.auto) pause();
          else if (lastOfPart || P.gap >= DEFAULTS.autoplayGapMs) { if (P.i < S.length - 1) go(P.i + 1); else pause(); }
        }
      } else P.last = now;
      requestAnimationFrame(frame);
    }
    // b3h: drag by the second; dragging never starts playing
    const seekAt = x => { const r = track.getBoundingClientRect(), p = partOf(P.i), s = TL.seek(p, (x - r.left) / r.width); go(parts[p].from + s.slide, s.msInSlide); };
    let dragging = false;
    line.addEventListener("pointerdown", e => { dragging = true; try { line.setPointerCapture(e.pointerId); } catch (x) {} seekAt(e.clientX); });
    line.addEventListener("pointermove", e => { // b3d: slide name on touch / hover
      const r = track.getBoundingClientRect(), p = partOf(P.i), s = TL.seek(p, (e.clientX - r.left) / r.width), j = parts[p].from + s.slide;
      hov.style.display = "block"; hov.style.left = (e.clientX - line.getBoundingClientRect().left) + "px"; hov.textContent = (j + 1) + " · " + S[j].name;
      if (dragging) seekAt(e.clientX); });
    line.addEventListener("pointerup", () => { dragging = false; });
    line.addEventListener("pointerleave", () => { if (!dragging) hov.style.display = "none"; });
    // 1.2 e keys
    addEventListener("keydown", e => { if (e.target.closest && e.target.closest("input,textarea")) return;
      if (e.key === "ArrowRight") go(P.i + 1); else if (e.key === "ArrowLeft") go(P.i - 1); else if (e.key === " ") { e.preventDefault(); P.playing ? pause() : play(); } });
    addEventListener("resize", drawLine);
    go(0); play(); requestAnimationFrame(frame);   // 1.2 a: opens playing
    return {go, play, pause, get state() { return {i: P.i, t: P.t, playing: P.playing, speed: P.speed, pause: P.pause, sound: P.sound, auto: P.auto}; },
      get pauseMs() { return P.pause; }, timeline: TL, parts, top, bottom: bot, title: ttl, attachZoom(z) { P.zoom = z; }};
  }

  /* ---------- 1.2 c, c2, c2a, c2a2 zoom around the fingers, pan, − + around the middle ---------- */
  function zoom(stageEl, opts = {}) {
    const st = $(stageEl), Z = {k: 1, x: 0, y: 0, min: opts.min || 0.4, max: opts.max || 5};
    st.style.transformOrigin = "0 0"; st.style.touchAction = "none";
    const apply = () => { st.style.transform = `translate(${Z.x}px,${Z.y}px) scale(${Z.k})`; arrows.redraw(); };
    const at = (f, cx, cy) => { const k = Math.max(Z.min, Math.min(Z.max, Z.k * f)); f = k / Z.k; Z.x = cx - (cx - Z.x) * f; Z.y = cy - (cy - Z.y) * f; Z.k = k; apply(); };
    const pts = new Map(); let pin = null;
    st.addEventListener("pointerdown", e => { pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); try { st.setPointerCapture(e.pointerId); } catch (x) {} });
    st.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; const old = pts.get(e.pointerId); pts.set(e.pointerId, {x: e.clientX, y: e.clientY});
      if (pts.size >= 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), c = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
        if (pin) { Z.x += c.x - pin.c.x; Z.y += c.y - pin.c.y; at(d / pin.d, c.x, c.y); } pin = {d, c}; }  // pinch at the fingers + two-finger move
      else { Z.x += e.clientX - old.x; Z.y += e.clientY - old.y; apply(); } });  // one finger / mouse drags
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pin = null; };
    st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
    st.addEventListener("wheel", e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) at(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY); else { Z.x -= e.deltaX; Z.y -= e.deltaY; apply(); } }, {passive: false});
    let g0 = 1; st.addEventListener("gesturestart", e => { e.preventDefault(); g0 = 1; });          // Safari trackpad pinch
    st.addEventListener("gesturechange", e => { e.preventDefault(); at(e.scale / g0, e.clientX, e.clientY); g0 = e.scale; });
    return {by: f => at(f, innerWidth / 2, innerHeight / 2), at, get state() { return {...Z}; }, reset() { Z.k = 1; Z.x = Z.y = 0; apply(); }};
  }

  /* ---------- 1.5 a, b, i: only the focus is bright, the rest dark; at most 3 places ---------- */
  function focus(scopeSel, targets) {
    const list = (Array.isArray(targets) ? targets : [targets]).map($).filter(Boolean);
    if (list.length > DEFAULTS.maxFocus) console.warn("AnimKit.focus: more than " + DEFAULTS.maxFocus + " places at once (rule 1.5 b)");
    const keep = el => list.some(t => t === el || t.contains(el) || el.contains(t));
    document.querySelectorAll(scopeSel + " .ak-part").forEach(p => { const on = keep(p); p.classList.toggle("ak-dim", !on); p.classList.add("ak-undim"); });
    return list;
  }
  /* 1.5 f, i, 2.5 b4: thin rounded box around the exact thing, light sweeps once, soft glow, two soft blinks */
  function mark(el, opts = {}) {
    css(); el = $(el); const r = rect(el), pad = opts.pad == null ? 4 : opts.pad, m = document.createElement("div");
    m.className = "ak-mark"; Object.assign(m.style, {left: r.x - pad + "px", top: r.y - pad + "px", width: r.w + 2 * pad + "px", height: r.h + 2 * pad + "px"});
    document.body.append(m); if (opts.blink !== false) { el.classList.remove("ak-blink"); void el.offsetWidth; el.classList.add("ak-blink"); }
    return {el: m, remove() { m.remove(); }};
  }

  /* ---------- 1.6 a, b; 1.4 c: fly slowly with a soft stop (no overshoot); birth from the centre ---------- */
  function fly(el, to, ms = DEFAULTS.zoomMs, speed = 1) {
    el = $(el); const a = rect(el), dx = to.x - a.x, dy = to.y - a.y, t0 = performance.now(), dur = ms / speed;
    const base = el.style.transform || "";
    return new Promise(res => { const step = now => { const u = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - u, 3);
      el.style.transform = `${base} translate(${dx * e}px,${dy * e}px)`; if (u < 1) requestAnimationFrame(step); else res(); }; requestAnimationFrame(step); });
  }
  function born(el, ms = 700) { // 1.6 b, h: grows from its centre with a small bounce, only when the code makes it
    el = $(el); el.style.visibility = "visible";
    return el.animate([{transform: "scale(0)", opacity: 0}, {transform: "scale(1.08)", opacity: 1, offset: .7}, {transform: "scale(1)", opacity: 1}],
      {duration: ms, easing: "cubic-bezier(.2,.8,.3,1)"}).finished;
  }

  /* Only the WRITTEN text of an element (1.13 d, e): not its padding, line number or band */
  function textRect(el) {
    const rg = document.createRange(); rg.selectNodeContents(el); const rs = [...rg.getClientRects()].filter(r => r.width > 0);
    if (!rs.length) return rect(el);
    const x = Math.min(...rs.map(r => r.left)), y = Math.min(...rs.map(r => r.top)), x2 = Math.max(...rs.map(r => r.right)), y2 = Math.max(...rs.map(r => r.bottom));
    return {x, y, w: x2 - x, h: y2 - y};
  }

  /* ---------- 1.15 arrows ---------- */
  function outerBox(el) {
    let box = el.closest(".ak-box") || el, up = box.parentElement && box.parentElement.closest(".ak-box");
    while (up) { box = up; up = box.parentElement && box.parentElement.closest(".ak-box"); }
    return box;
  }
  /* opts.rect: the animation's own measuring function (e.g. stage coordinates); opts.dy: move the tip down a little
     (e.g. so two arrows to the same box do not end in the same point); opts.titleEl: the box's title (tip level with it) */
  function tipFor(from, to, opts = {}) {
    const RC = opts.rect || rect, G = DEFAULTS.arrowGap, f = from.nodeType ? (r => ({x: r.x + r.w / 2, y: r.y + r.h / 2}))(RC(from)) : from;
    const box = outerBox($(to)), b = RC(box), title = opts.titleEl ? RC($(opts.titleEl)) : null;
    const y = Math.max(b.y + 6, Math.min(b.y + b.h - 6, (title ? title.y + title.h / 2 : b.y + Math.min(14, b.h / 2)) + (opts.dy || 0)));
    let t;
    if (f.x <= b.x - G) t = {x: b.x - G, y, side: "left", box};
    else if (f.x >= b.x + b.w + G) t = {x: b.x + b.w + G, y, side: "right", box};
    else { const x = Math.max(b.x + 10, Math.min(b.x + b.w - 10, f.x)); t = f.y < b.y ? {x, y: b.y - G, side: "top", box} : {x, y: b.y + b.h + G, side: "bottom", box}; }
    return opts.id ? spread(t, opts.id, b) : t;
  }
  /* Two arrows never end in the same spot on a box (heads would hide each other, Diagram Rules 2):
     the arrow that came first keeps its spot, a later one moves 14 px further along the edge.
     Spots not drawn again for 1 s are forgotten (the arrow is gone). */
  const TIPS = new Map();
  function spread(t, id, b) {
    const now = performance.now(), list = (TIPS.get(t.box) || []).filter(e => now - e.at < 1000 || e.id === id);
    let me = list.find(e => e.id === id); if (!me) { me = {id, first: now}; list.push(me); }
    const along = t.side === "left" || t.side === "right" ? "y" : "x", lo = along === "y" ? b.y + 6 : b.x + 10, hi = along === "y" ? b.y + b.h - 6 : b.x + b.w - 10;
    let v = t[along];
    for (let n = 0; n < 6; n++) { const clash = list.some(e => e !== me && e.first < me.first && e.side === t.side && Math.abs(e.v - v) < 12); if (!clash) break; v = v + 14 > hi ? Math.max(lo, v - 28) : v + 14; }
    Object.assign(me, {side: t.side, v, at: now}); TIPS.set(t.box, list);
    return {...t, [along]: v};
  }
  function startFor(el, to) {
    const r = textRect(el), b = rect(outerBox($(to))), cy = r.y + r.h / 2;
    if (b.x >= r.x + r.w) return {x: r.x + r.w + 4, y: cy};
    if (b.x + b.w <= r.x) return {x: r.x - 4, y: cy};
    return b.y > r.y ? {x: r.x + r.w / 2, y: r.y + r.h + 3} : {x: r.x + r.w / 2, y: r.y - 3};
  }
  function curve(f, t) {
    const dx = t.x - f.x, dy = t.y - f.y, k = 0.55;
    const c1 = t.side === "top" || t.side === "bottom" ? {x: f.x, y: f.y + dy * k} : {x: f.x + dx * k, y: f.y};
    const c2 = t.side === "left" || t.side === "right" ? {x: t.x - dx * k * 0.6, y: t.y} : {x: t.x, y: t.y - dy * k * 0.6};
    return `M${f.x},${f.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${t.x},${t.y}`;
  }
  function ensureHead(svg, color) {
    if (svg.querySelector("#ak-head")) return; const d = document.createElementNS(NS, "defs");
    d.innerHTML = `<marker id="ak-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${color || "#E6E6E6"}"/></marker>`;
    svg.prepend(d);
  }
  const arrows = {
    layer: null, list: new Map(),
    use(svg) { this.layer = $(svg); return this; },
    keep(id, from, to, opts = {}) {
      if (!this.layer) { const s = document.createElementNS(NS, "svg"); s.setAttribute("class", "ak-bline"); document.body.append(s); this.layer = s; }
      let a = this.list.get(id);
      if (!a) { const p = document.createElementNS(NS, "path"); p.setAttribute("class", "ak-arrow" + (opts.dotted ? " ak-dotted" : ""));
        p.setAttribute("fill", "none"); p.setAttribute("stroke", opts.color || "#E6E6E6"); p.setAttribute("stroke-width", opts.width || 1.6);
        if (opts.dotted) p.setAttribute("stroke-dasharray", "3 4"); p.setAttribute("marker-end", "url(#ak-head)"); p.dataset.akId = id;
        this.layer.append(p); a = {p, isNew: true}; this.list.set(id, a); ensureHead(this.layer, opts.color);
      } else a.isNew = false;
      Object.assign(a, {from, to, opts});
      const f = from.nodeType || typeof from === "string" ? $(from) : from, ptFrom = f.nodeType ? startFor(f, to) : f;
      const t = tipFor(ptFrom, to, opts); a.tip = t; const L = this.layer.getBoundingClientRect();
      a.p.setAttribute("d", curve({x: ptFrom.x - L.left, y: ptFrom.y - L.top}, {x: t.x - L.left, y: t.y - L.top, side: t.side}));
      return a;
    },
    has(id) { return this.list.has(id); },
    done(id) { const a = this.list.get(id); if (a) { a.p.remove(); this.list.delete(id); } },
    clear() { for (const id of [...this.list.keys()]) this.done(id); },
    redraw() { for (const [id, a] of this.list) this.keep(id, a.from, a.to, a.opts); }
  };

  /* ---------- 1.12–1.14 the ONE commentary bubble ----------
     bubble.say({title, text, target}) – waits the pause first (old text stays), then moves.
     target: the thing the sentence is about (code line element, box …) or null (resting place).
     A place is used only if it covers nothing that matters (1.14 k, m): the thing, the running
     line (.ak-running), any .ak-box, any written code (.ak-code), other lines; and it stays on screen. */
  const bubble = {
    el: null, svg: null, goneAt: -1e9, rest: null, pauseMs: () => DEFAULTS.pauseMs,
    init(opts = {}) {
      css(); if (!this.el) {
        this.el = document.createElement("div"); this.el.className = "ak-bubble"; this.el.hidden = true; document.body.append(this.el);
        this.svg = document.createElementNS(NS, "svg"); this.svg.setAttribute("class", "ak-bline ak-bubble-line"); document.body.append(this.svg);
      }
      if (opts.rest) this.rest = opts.rest; if (opts.pauseMs) this.pauseMs = opts.pauseMs; return this;
    },
    async say({title = "", text = "", target = null}) {
      this.init();
      if (!title && !text) return this.hide();                          // 1.12 d no empty bubble
      if (!this.el.hidden) await sleep(this.pauseMs());                 // 1.14 d pause first, old text stays
      const B = this.el, wasGone = B.hidden, gap = performance.now() - this.goneAt;
      B.innerHTML = ""; if (title) { const b = document.createElement("b"); b.textContent = title; B.append(b); } B.append(document.createTextNode(text));
      B.hidden = false; B.style.transition = "none"; B.style.width = "max-content";
      fitWidth(B);                                                      // 1.14 n narrow as the text allows
      const T = target && $(target), spot = this.place(T);
      this.svg.innerHTML = "";                                          // 1.13 g line hidden while the bubble moves
      const flies = !wasGone || gap <= DEFAULTS.bubbleFlyMaxGapMs;      // 1.14 l fly, or be born at the new place
      if (wasGone && !flies) B.classList.remove("ak-in");
      if (!wasGone) { void B.offsetWidth; B.style.transition = ""; }
      B.style.left = spot.x + "px"; B.style.top = spot.y + "px";
      if (wasGone) { void B.offsetWidth; B.style.transition = ""; }
      B.classList.add("ak-in");
      await sleep(wasGone ? 400 : 740);
      if (T) this.line(T);
      return spot;
    },
    hide() { if (!this.el) return; this.el.classList.remove("ak-in"); this.el.hidden = true; this.svg.innerHTML = ""; this.goneAt = performance.now(); },
    // which end of the thing the line touches (1.13 b–e, 1.14 g crosshair)
    anchor(T) {
      const mid = innerWidth / 2, isCode = T.matches(".ak-code") || !!T.closest(".ak-code");
      if (isCode) { const r = textRect(T); return r.x < mid ? {x: r.x + r.w + 2, y: r.y + r.h / 2, side: "right"} : {x: r.x - 2, y: r.y + r.h / 2, side: "left"}; }
      const r = rect(T);
      return r.x + r.w / 2 > mid ? {x: r.x - 2, y: r.y + Math.min(14, r.h / 2), side: "left"} : {x: r.x + r.w + 2, y: r.y + Math.min(14, r.h / 2), side: "right"};
    },
    place(T) {
      const B = this.el, w = B.offsetWidth, h = B.offsetHeight, M = 10, topBar = 52, botBar = 110;
      const inView = p => p.x >= M && p.y >= topBar && p.x + w <= innerWidth - M && p.y + h <= innerHeight - botBar; // 1.14 h
      const block = [...document.querySelectorAll(".ak-box,.ak-running")].map(rect);
      document.querySelectorAll(".ak-code").forEach(c => { if (c.textContent.trim()) block.push(textRect(c)); });
      if (T) block.push(rect(T));
      document.querySelectorAll("path.ak-arrow").forEach(p => { const r = p.getBoundingClientRect(); block.push({x: r.left, y: r.top, w: r.width, h: r.height}); });
      const free = p => inView(p) && !block.some(b => overlap({x: p.x, y: p.y, w, h}, b, 4));
      if (!T) return this.rest ? this.rest(w, h) : {x: innerWidth / 2 - w / 2, y: innerHeight - botBar - h - 20};
      const a = this.anchor(T), r = rect(T), g = 18, list = [];
      list.push(a.side === "right" ? {x: a.x + g, y: a.y - h / 2} : {x: a.x - g - w, y: a.y - h / 2});  // nearest, on the crosshair side
      list.push({x: r.x, y: r.y + r.h + g}, {x: r.x, y: r.y - h - g},
        {x: a.x + g, y: r.y + r.h + g}, {x: a.x - w - g, y: r.y + r.h + g}, {x: a.x + g, y: r.y - h - g}, {x: a.x - w - g, y: r.y - h - g});
      for (let d = 30; d < 500; d += 30) list.push({x: a.x + g, y: a.y - h / 2 + d}, {x: a.x + g, y: a.y - h / 2 - d}, {x: a.x - g - w, y: a.y - h / 2 + d}, {x: a.x - g - w, y: a.y - h / 2 - d},
        {x: r.x + d, y: r.y + r.h + g}, {x: r.x - d, y: r.y + r.h + g});
      const hit = list.find(free); if (hit) return hit;
      const p = list[0]; return {x: Math.max(M, Math.min(innerWidth - w - M, p.x)), y: Math.max(topBar, Math.min(innerHeight - botBar - h, p.y))};
    },
    line(T) {
      const a = this.anchor(T), b = rect(this.el);
      const sx = a.x > b.x + b.w ? b.x + b.w : a.x < b.x ? b.x : b.x + b.w / 2, sy = a.y > b.y + b.h ? b.y + b.h : a.y < b.y ? b.y : b.y + b.h / 2; // starts ON the bubble's edge (1.13 g)
      this.svg.innerHTML = `<path d="M${sx},${sy} C${(sx + a.x) / 2},${sy} ${(sx + a.x) / 2},${a.y} ${a.x},${a.y}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".9"/>
        <circle cx="${a.x}" cy="${a.y}" r="3.5" fill="#fff"><animate attributeName="opacity" values="1;.5;1" dur="2s" repeatCount="indefinite"/></circle>`;
      this.lineEnd = a; return a;
    }
  };
  function fitWidth(B) { // as narrow as possible without adding a line (1.14 n)
    const h0 = B.offsetHeight; let lo = 80, hi = Math.min(340, B.offsetWidth);
    while (hi - lo > 3) { const m = (lo + hi) / 2; B.style.width = m + "px"; if (B.offsetHeight > h0) lo = m; else hi = m; }
    B.style.width = Math.ceil(hi) + "px";
  }

  /* ---------- 1.8 d code names split into words for the voice; no symbols read aloud ---------- */
  function speakable(t) {
    return String(t)
      .replace(/\b([A-Za-z]\w*)\.([A-Za-z]\w*)/g, "$1 dot $2")   // r.json → r dot json
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")                    // addEventListener → add Event Listener
      .replace(/\(\)/g, "").replace(/[(){}\[\];"'`=<>]/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  /* ---------- 1.7 i, j: "Example 3 of 5 · title" in the middle, then the title stays at the top ---------- */
  async function exampleIntro(n, total, title, holdMs = DEFAULTS.holdMs, titleEl) {
    css(); const d = document.createElement("div"); d.className = "ak-intro"; d.textContent = `Example ${n} of ${total} · ${title}`;
    document.body.append(d); void d.offsetWidth; d.classList.add("ak-in"); await sleep(holdMs);
    d.classList.remove("ak-in"); await sleep(600); d.remove(); if (titleEl) $(titleEl).textContent = `Example ${n} of ${total} · ${title}`;
  }

  /* ---------- check(): rule breaks on the screen; empty list = all good ---------- */
  function check() {
    const bad = [], add = (rule, what) => bad.push({rule, what});
    const boxes = [...document.querySelectorAll(".ak-box")];
    for (const p of document.querySelectorAll("path.ak-arrow")) {           // 1.15 a
      const len = p.getTotalLength(); if (!len) continue; const e = p.getPointAtLength(len), m = p.getScreenCTM(); if (!m) continue;
      const x = e.x * m.a + e.y * m.c + m.e, y = e.x * m.b + e.y * m.d + m.f;
      for (const b of boxes) { const r = rect(b); if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) add("1.15 a", `arrow ${p.dataset.akId} ends inside ${b.id || "a box"}`); }
    }
    document.querySelectorAll(".ak-box,.ak-label,.ak-bubble,.ak-code").forEach(el => {   // 1.11 a nothing cut off
      if (el.hidden || !el.offsetParent && getComputedStyle(el).position !== "fixed") return; const cs = getComputedStyle(el);
      if ((el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) && /hidden|clip/.test(cs.overflowX + cs.overflowY)) add("1.11 a", `text cut off in ${el.id || el.className}`);
    });
    const outer = boxes.filter(b => outerBox(b) === b && b.getClientRects().length);   // 1.11 b, 1.14 m boxes never cover each other
    for (let i = 0; i < outer.length; i++) for (let j = i + 1; j < outer.length; j++) if (overlap(rect(outer[i]), rect(outer[j]))) add("1.11 b", `${outer[i].id || "box"} overlaps ${outer[j].id || "box"}`);
    const bubbles = [...document.querySelectorAll(".ak-bubble")].filter(b => !b.hidden);
    if (bubbles.length > 1) add("1.12 c", "more than one bubble on screen");
    bubbles.forEach(b => { const r = rect(b);
      if (!b.textContent.trim()) add("1.12 d", "empty bubble");
      if (r.x < 0 || r.y < 0 || r.x + r.w > innerWidth || r.y + r.h > innerHeight) add("1.14 h", "bubble leaves the screen");
      document.querySelectorAll(".ak-running").forEach(l => { if (overlap(r, textRect(l))) add("1.14 i", "bubble covers the running line"); });
      document.querySelectorAll(".ak-code").forEach(l => { if (l.textContent.trim() && overlap(r, textRect(l))) add("1.12 b", "bubble covers written code"); });
      outer.forEach(o => { if (overlap(r, rect(o))) add("1.14 m", `bubble covers ${o.id || "a box"}`); });
    });
    const foc = [...document.querySelectorAll(".ak-part")].filter(p => !p.classList.contains("ak-dim"));
    if (document.querySelector(".ak-part.ak-dim") && foc.length > DEFAULTS.maxFocus) add("1.5 b", "more than 3 places in focus");
    const bot = document.querySelector(".ak-bottom");                               // 1.2 b3
    if (bot && (bot.hidden || getComputedStyle(bot).display === "none")) add("1.2 b3", "player at the bottom is hidden");
    return bad;
  }

  root.AnimKit = {version: "0.2 (18 Dec 2026)", DEFAULTS, player, zoom, focus, mark, fly, born, arrows, tipFor, startFor, outerBox, textRect,
    bubble, Timeline, partTitle, speakable, exampleIntro, check, store};
})(window);
