/* AnimKit – Amit's shared animation library (started 18 Dec 2026).
   The rules live HERE as code, so no animation has to remember them.
   Rules built in so far (Combined Animation Rules):
     1.15 a  an arrow never goes inside a box (tip a few px outside the border)
     1.15 b  left or right edge, whichever side the arrow comes from; top/bottom only when
             left/right is impossible; the tip is level with the box title
     1.15 c  an arrow stays until its job is done (AnimKit.arrows.keep / done)
     1.15 e  box inside a box: the arrow goes to the OUTER box
     1.2 b4  part number and title in the top bar, nothing written at the bottom (partTitle)
     1.16    progress line = time line of the playing part only (AnimKit.Timeline)
   Every box an arrow can point at gets the class "ak-box". AnimKit.check() lists every
   arrow tip that is inside a box, so a Playwright test can fail the build. */
(function (root) {
  "use strict";
  const GAP = 8;             // how far outside the border the tip stays (px)
  const NS = "http://www.w3.org/2000/svg";

  const rect = el => { const r = el.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; };
  const asEl = x => typeof x === "string" ? document.querySelector(x) : x;

  // 1.15 e: an arrow always goes to the outermost box that holds this box
  function outerBox(el) {
    let box = el.closest(".ak-box") || el, up = box.parentElement && box.parentElement.closest(".ak-box");
    while (up) { box = up; up = box.parentElement && box.parentElement.closest(".ak-box"); }
    return box;
  }

  /* Where the arrow ends: decided fresh every time it is drawn, from where the box is NOW.
     from: {x,y} point (screen px) or an element (its centre is used).
     to: the box element (or an element inside it – the outer box is used). */
  function tipFor(from, to, opts = {}) {
    const f = from.nodeType ? (r => ({x: r.x + r.w / 2, y: r.y + r.h / 2}))(rect(from)) : from;
    const box = outerBox(asEl(to)), b = rect(box);
    const title = opts.titleEl ? rect(asEl(opts.titleEl)) : null;
    const yLevel = title ? title.y + title.h / 2 : b.y + Math.min(14, b.h / 2);
    const y = Math.max(b.y + 6, Math.min(b.y + b.h - 6, yLevel));
    if (f.x <= b.x - GAP) return {x: b.x - GAP, y, side: "left", box};             // comes from the left
    if (f.x >= b.x + b.w + GAP) return {x: b.x + b.w + GAP, y, side: "right", box}; // comes from the right
    // straight above or below the box: left/right impossible, so top or bottom edge
    const x = Math.max(b.x + 10, Math.min(b.x + b.w - 10, f.x));
    return f.y < b.y ? {x, y: b.y - GAP, side: "top", box} : {x, y: b.y + b.h + GAP, side: "bottom", box};
  }

  /* Where the arrow starts on a piece of text: at the end of the text that faces the box
     (box on the right → right end, box on the left → left end, box below → bottom middle),
     so the arrow never runs across the letters (Diagram Rules 2, Bubble line 1.13 b). */
  function startFor(el, to) {
    const r = rect(el), b = rect(outerBox(asEl(to))), cy = r.y + r.h / 2;
    if (b.x >= r.x + r.w) return {x: r.x + r.w + 4, y: cy};
    if (b.x + b.w <= r.x) return {x: r.x - 4, y: cy};
    return b.y > r.y ? {x: r.x + r.w / 2, y: r.y + r.h + 3} : {x: r.x + r.w / 2, y: r.y - 3};
  }

  // a soft hand-drawn curve (no 90° corners – Diagram Rules 3)
  function curve(f, t) {
    const dx = t.x - f.x, dy = t.y - f.y, k = 0.55;
    const c1 = t.side === "top" || t.side === "bottom" ? {x: f.x, y: f.y + dy * k} : {x: f.x + dx * k, y: f.y};
    const c2 = t.side === "left" || t.side === "right" ? {x: t.x - dx * k * 0.6, y: t.y} : {x: t.x, y: t.y - dy * k * 0.6};
    return `M${f.x},${f.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${t.x},${t.y}`;
  }

  /* 1.15 c: arrows that stay until their job is done.
     layer = an <svg> that covers the page (position:fixed; inset:0; pointer-events:none).
     keep(id, from, to) draws the arrow if it is missing, or moves it if the box moved;
     it never removes and redraws an arrow that is already there. done(id) removes it. */
  const arrows = {
    layer: null, list: new Map(),
    use(svg) { this.layer = asEl(svg); return this; },
    keep(id, from, to, opts = {}) {
      if (!this.layer) throw Error("AnimKit: call AnimKit.arrows.use(svg) first");
      let a = this.list.get(id);
      if (!a) {
        const p = document.createElementNS(NS, "path");
        p.setAttribute("class", "ak-arrow" + (opts.dotted ? " ak-dotted" : ""));
        p.setAttribute("fill", "none"); p.setAttribute("stroke", opts.color || "#E6E6E6"); p.setAttribute("stroke-width", opts.width || 1.6);
        if (opts.dotted) p.setAttribute("stroke-dasharray", "3 4");
        p.setAttribute("marker-end", "url(#ak-head)"); p.dataset.akId = id;
        this.layer.append(p); a = {p, from, to, opts, isNew: true}; this.list.set(id, a); ensureHead(this.layer, opts.color);
      } else { a.from = from; a.to = to; a.isNew = false; }
      const f = from.nodeType || typeof from === "string" ? asEl(from) : from;
      const ptFrom = f.nodeType ? startFor(f, to) : f;
      const t = tipFor(ptFrom, to, opts); a.tip = t;
      const L = this.layer.getBoundingClientRect();
      a.p.setAttribute("d", curve({x: ptFrom.x - L.left, y: ptFrom.y - L.top}, {x: t.x - L.left, y: t.y - L.top, side: t.side}));
      return a;
    },
    has(id) { return this.list.has(id); },
    done(id) { const a = this.list.get(id); if (a) { a.p.remove(); this.list.delete(id); } },
    clear() { for (const id of [...this.list.keys()]) this.done(id); },
    redraw() { for (const [id, a] of this.list) this.keep(id, a.from, a.to, a.opts); }
  };
  function ensureHead(svg, color) {
    if (svg.querySelector("#ak-head")) return;
    const d = document.createElementNS(NS, "defs");
    d.innerHTML = `<marker id="ak-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${color || "#E6E6E6"}"/></marker>`;
    svg.prepend(d);
  }

  /* 1.16: the progress line is a TIME line of the playing part only.
     parts: [{name, slides:[ms, ms, …]}]. Line and time left come from the same numbers,
     so the line reaches the end exactly at 0:00. */
  class Timeline {
    constructor(parts) { this.parts = parts; }
    part(p) { const s = this.parts[p].slides, tot = s.reduce((a, b) => a + b, 0); return {name: this.parts[p].name, n: s.length, tot, start: k => s.slice(0, k).reduce((a, b) => a + b, 0)}; }
    // slide k of part p, ms already played inside that slide → {fill 0..1, left "m:ss"}
    at(p, k, msInSlide) {
      const P = this.part(p), done = Math.min(P.tot, P.start(k) + Math.min(msInSlide, this.parts[p].slides[k]));
      return {fill: P.tot ? done / P.tot : 1, leftMs: P.tot - done, left: Timeline.mmss(P.tot - done)};
    }
    // dragging: a place on the line (0..1) → {slide, msInSlide}; halfway = half the part's time
    seek(p, frac) {
      const s = this.parts[p].slides, P = this.part(p); let t = Math.max(0, Math.min(1, frac)) * P.tot;
      for (let k = 0; k < s.length; k++) { if (t <= s[k] || k === s.length - 1) return {slide: k, msInSlide: Math.min(t, s[k])}; t -= s[k]; }
    }
    static mmss(ms) { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  }

  /* 1.2 b4 (18 Dec 2026): the part number and title go in the TOP BAR, in place of the chapter title;
     nothing is written below or above the progress line. partTitle(el, 2, "await in Playwright") →
     "Part 2 await in Playwright"; partTitle(el, null) puts the chapter title back. */
  function partTitle(el, no, title) {
    el = asEl(el); if (!el) return;
    if (!el.dataset.akChapter) el.dataset.akChapter = el.textContent;
    const want = no == null ? el.dataset.akChapter : "Part " + no + " " + title;
    if (el.textContent !== want) el.textContent = want;
  }

  /* The checker: every arrow tip must be OUTSIDE every box. Returns a list of problems
     (empty list = all good). A Playwright test calls it on every slide. */
  function check() {
    const bad = [], boxes = [...document.querySelectorAll(".ak-box")];
    for (const p of document.querySelectorAll("path.ak-arrow")) {
      const len = p.getTotalLength(); if (!len) continue;
      const end = p.getPointAtLength(len), m = p.getScreenCTM(); if (!m) continue;
      const x = end.x * m.a + end.y * m.c + m.e, y = end.x * m.b + end.y * m.d + m.f;
      for (const b of boxes) { const r = rect(b); if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) bad.push({arrow: p.dataset.akId || "?", box: b.id || b.className, x: Math.round(x), y: Math.round(y)}); }
    }
    return bad;
  }

  root.AnimKit = {version: "0.1 (18 Dec 2026)", tipFor, startFor, outerBox, arrows, Timeline, partTitle, check, GAP};
})(window);
