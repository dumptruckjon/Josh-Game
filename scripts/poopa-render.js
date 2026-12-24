// POOPA's drawing: Josh's own pictures, moving. Reads the engine's state and
// never changes it. Everything on the page is one of his drawings (or one made
// to go with them), wiggled a little seven times a second the way a flipbook
// wiggles (three versions of each, bent differently), on the paper they came
// from. Words are written in his own letters. No filters, no roundRect.
(function (global) {
  "use strict";
  const doc = global.document;
  const D = global.PoopaData, L = global.PoopaLogic, ART = global.PoopaArt;
  if (!doc || !D || !L || !ART) return;
  const { W, H, OVAL, LOOKS, PAGES, JUNK, TEETH } = D;
  const PAPER = "#fbf7ec", INK = "#2c303c", BROWN = "#8f5334";
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const reduce = () => { try { return global.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  // ---- The pictures -----------------------------------------------------------
  const SHEETS = ["small", "text", "big"], IMG = {};
  const dated = (global.JoshToys && global.JoshToys.dated) || ((u) => u);
  const src = (n) => dated("assets/poopa/" + n + ".webp");
  const asked = {};
  let ready = false;
  const sheet = (n) => asked[n] || (asked[n] = new Promise((ok) => {
    const im = new Image();
    im.onload = () => { IMG[n] = im; ok(); };
    im.onerror = () => { ok(); };   // offline before it was ever stored: play on, with plain shapes
    im.src = src(n);
  }));
  // His door on the front page wants two of the three (the big one is only for the
  // game itself), and asks for them by name.
  const load = (some) => (some ? Promise.all(some.map(sheet)) : Promise.all(SHEETS.map(sheet)).then(() => { ready = true; }));
  const has = (k) => !!(ART[k] && IMG[ART[k][0]]);
  const canvas = (w, h) => { const c = doc.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  // A plain stand-in for a picture that never arrived.
  function stand(k) {
    const c = canvas(160, 200), x = c.getContext("2d");
    x.lineWidth = 6; x.strokeStyle = INK; x.lineJoin = "round";
    const who = LOOKS[k] || /^(f[123]|kid|pyramid|glob)$/.test(k);
    x.fillStyle = who && k !== "pyramid" ? BROWN : k === "tooth" ? "#fff" : /^gunk/.test(k) ? "#8a9a3a" : "#e8b45a";
    x.beginPath();
    if (who) { x.moveTo(80, 10); x.lineTo(150, 188); x.lineTo(10, 188); x.closePath(); } else x.arc(80, 100, 70, 0, TAU);
    if (/^(boom|splat|burst|spark)$/.test(k)) x.stroke(); else { x.fill(); x.stroke(); }
    if (who && k !== "pyramid") { x.beginPath(); x.arc(62, 104, 5, 0, TAU); x.moveTo(103, 104); x.arc(98, 104, 5, 0, TAU); x.moveTo(100, 134); x.arc(80, 130, 20, 0.2, Math.PI - 0.2); x.stroke(); }
    return c;
  }
  const cuts = {};
  function cut(k) {
    if (cuts[k]) return cuts[k];
    if (!has(k)) return (cuts[k] = stand(k));
    const [n, sx, sy, w, h] = ART[k], c = canvas(w, h);
    c.getContext("2d").drawImage(IMG[n], sx, sy, w, h, 0, 0, w, h);
    return (cuts[k] = c);
  }
  // Three versions of a drawing, each bent a hair differently: slices slid
  // sideways, then slices slid up and down.
  const BIG = { huge: 0.0045, super: 0.0045, boom: 0.006, grow: 0.007, mouth: 0 };
  const PAD = 0.03;
  const flips = {};
  function flip(k, f) {
    const key = k + "/" + f;
    if (flips[key]) return flips[key];
    const s = cut(k), amp = (BIG[k] == null ? 0.013 : BIG[k]) * s.height;
    if (!f || !amp) return (flips[key] = pad(s));
    const p = Math.ceil(s.height * PAD), w = s.width + 2 * p, h = s.height + 2 * p;
    const a = canvas(w, h), x = a.getContext("2d"), st = Math.max(3, Math.round(s.height / 90));
    const q = f * 2.1 + k.length, wave = (t) => (Math.sin(t * 9 + q) + 0.6 * Math.sin(t * 17 + q * 2.3)) * amp * 0.62;
    for (let y = 0; y < s.height; y += st) x.drawImage(s, 0, y, s.width, Math.min(st, s.height - y), p + wave(y / s.height), p + y, s.width, Math.min(st, s.height - y));
    const b = canvas(w, h), z = b.getContext("2d");
    for (let i = 0; i < w; i += st) z.drawImage(a, i, 0, st, h, i, wave(i / w + 3), st, h);
    return (flips[key] = b);
  }
  function pad(s) {
    const p = Math.ceil(s.height * PAD), c = canvas(s.width + 2 * p, s.height + 2 * p);
    c.getContext("2d").drawImage(s, p, p);
    return c;
  }
  const ratio = (k) => { const s = cut(k); return s.width / s.height; };

  // ---- His handwriting ----------------------------------------------------------
  const RED = "#c8322b";
  const tinted = {};
  function glyph(ch, col) {
    const k = ch === "1" ? "n1" : "L" + ch; // his page 1 numeral is the only 1 he wrote
    if (!has(k)) return null;
    if (!col) return cut(k);
    const key = k + col;
    if (tinted[key]) return tinted[key];
    const s = cut(k), c = canvas(s.width, s.height), x = c.getContext("2d");
    x.drawImage(s, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = col;
    x.fillRect(0, 0, c.width, c.height);
    return (tinted[key] = c);
  }
  const CAP = 120, LOW = { M: 0.9, C: 0.92 };
  // each letter's place in a word: [ch, x, y, w, h], in units of the cap height
  function spell(text) {
    const out = [];
    let x = 0;
    for (const ch of text) {
      if (ch === " ") { x += 0.5; continue; }
      const g = glyph(ch), w = g ? g.width / CAP : 0.6, h = g ? g.height / CAP : 1;
      const y = ch === "." ? 1 - h : (1 - h) * (LOW[ch] || 0.55);
      out.push([ch, x, y, w, h]);
      x += w + 0.16;
    }
    return { at: out, w: Math.max(0.1, x - 0.16) };
  }
  // A word, centred, letters popping in one after another. t: seconds since.
  function word(x, text, cx, cy, h, t, o) {
    const s = spell(text), k = Math.min(h, o && o.max ? o.max / s.w : h), calm = reduce();
    s.at.forEach(([ch, lx, ly, lw, lh], i) => {
      const u = calm ? 1 : clamp((t - i * 0.05) / 0.22, 0, 1);
      if (u <= 0) return;
      const pop = u < 1 ? 0.3 + 1.05 * u - 0.35 * u * u + Math.sin(u * Math.PI) * 0.22 : 1;
      const px = cx + (lx + lw / 2 - s.w / 2) * k, py = cy + (ly + lh / 2 - 0.5) * k + (calm ? 0 : Math.sin(t * 9 + i * 1.7) * k * 0.025);
      x.save();
      x.translate(px, py);
      x.rotate(calm ? 0 : Math.sin(i * 2.7 + 1) * 0.07 + Math.sin(t * 7 + i) * 0.03);
      x.scale(pop, pop);
      const g = glyph(ch, o && o.col);
      if (o && o.halo) { const p = glyph(ch, PAPER); if (p) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7]]) x.drawImage(p, (-lw / 2 + dx * 0.05) * k, (-lh / 2 + dy * 0.05) * k, lw * k, lh * k); }
      if (g) x.drawImage(g, -lw / 2 * k, -lh / 2 * k, lw * k, lh * k);
      else { x.fillStyle = (o && o.col) || INK; x.font = "bold " + k + "px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(ch, 0, 0); }
      x.restore();
    });
  }
  // A picture or a word as an element, sharp at `h` CSS pixels tall.
  function pic(k, h, cls) {
    const s = cut(k), c = canvas(h * (s.width / s.height) * 3, h * 3);
    c.getContext("2d").drawImage(s, 0, 0, c.width, c.height);
    return dress(c, h, cls);
  }
  function wordPic(text, h, cls, col) {
    const s = spell(text), m = 0.16, c = canvas((s.w + 2 * m) * h * 3, (1 + 2.6 * m) * h * 3), x = c.getContext("2d");
    x.scale(3, 3);
    for (const [ch, lx, ly, lw, lh] of s.at) { const g = glyph(ch, col); if (g) x.drawImage(g, (lx + m) * h, (ly + 1.3 * m) * h, lw * h, lh * h); }
    return dress(c, (1 + 2.6 * m) * h, cls);
  }
  // lines of whole words he wrote: [["tIS","tA"],[…]] at one height for a line
  function writing(lines, h, cls) {
    const gap = h * 0.62, row = h * 1.25, sizes = lines.map((l) => l.map((k) => { const s = cut(k), g = /^L/.test(k) ? 0.62 : 1; return [s, s.width * g, s.height * g]; }));
    const unit = h / 92; // he wrote about 92px tall in the lifted sheet
    const ws = sizes.map((l) => l.reduce((a, [, w]) => a + w * unit + gap, -gap));
    const c = canvas(Math.max(...ws) * 3, row * lines.length * 3), x = c.getContext("2d");
    x.scale(3, 3);
    sizes.forEach((l, i) => {
      let px = (Math.max(...ws) - ws[i]) / 2;
      for (const [s, w, q] of l) { x.drawImage(s, px, i * row + (row - q * unit) / 2, w * unit, q * unit); px += w * unit + gap; }
    });
    return dress(c, row * lines.length, cls);
  }
  function dress(c, h, cls) {
    c.className = cls || "";
    c.style.width = (c.width / c.height) * h + "px";
    c.style.height = h + "px";
    c.setAttribute("aria-hidden", "true");
    return c;
  }

  // The paper: one small tile of tooth, drawn once.
  let tile = null;
  function paper() {
    if (tile) return tile;
    const n = 160, c = canvas(n, n), x = c.getContext("2d");
    x.fillStyle = PAPER; x.fillRect(0, 0, n, n);
    let s = 77;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? "rgba(120,96,60,0.05)" : "rgba(255,255,255,0.5)"; x.fillRect(Math.floor(r() * n), Math.floor(r() * n), 1 + Math.floor(r() * 2), 1); }
    try { tile = c.toDataURL(); } catch (e) { tile = ""; }
    return tile;
  }

  // ---- A stage: one canvas showing one page -------------------------------------
  function stage(el) {
    const x = el.getContext("2d");
    const v = { k: 1, ox: 0, oy: 0, w: 1, h: 1, dpr: 1 };
    let rims = null;
    const fx = [], face = { h: 0, hv: 0, look: null, pop: 0 };
    let shake = 0, clock = 0, wipe = null, card = null, splats = [];

    function size() {
      const w = el.clientWidth, h = el.clientHeight;
      if (w < 40 || h < 40) return false;
      const dpr = clamp(global.devicePixelRatio || 1, 1, 3);
      if (v.w === w && v.h === h && v.dpr === dpr) return true;
      v.w = w; v.h = h; v.dpr = dpr;
      el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
      v.k = Math.min(w / W, h / H);
      v.ox = (w - W * v.k) / 2; v.oy = (h - H * v.k) / 2;
      rims = null;
      return true;
    }
    const world = (px, py) => ({ x: (px - v.ox) / v.k, y: (py - v.oy) / v.k });
    const frame = (n) => (reduce() ? 0 : (Math.floor(clock * 7) + (n || 0)) % 3);

    // His pencil: two or three light passes, never quite the same.
    function pencilRim(f) {
      const c = canvas(el.width, el.height), z = c.getContext("2d"), q = v.k * v.dpr;
      z.lineCap = z.lineJoin = "round";
      z.strokeStyle = INK;
      for (let p = 0; p < 2; p++) {
        z.beginPath();
        const n = OVAL.length, pts = [];
        for (let i = 0; i < n; i++) for (let t = 0; t < 6; t++) {
          const [a, b, d, e] = [OVAL[(i + n - 1) % n], OVAL[i], OVAL[(i + 1) % n], OVAL[(i + 2) % n]], u = t / 6;
          pts.push([0, 1].map((m) => 0.5 * (2 * b[m] + (d[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * u * u + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * u * u * u)));
        }
        const end = pts.length + (p ? 0 : 5);
        for (let i = 0; i <= end; i++) {
          const [px, py] = pts[i % pts.length], g = f * 2 + p * 3;
          const X = (v.ox + (px + Math.sin(i * 0.21 + g) * 0.4 + p * 0.5) * v.k) * v.dpr, Y = (v.oy + (py + Math.cos(i * 0.17 + g * 1.7) * 0.4) * v.k) * v.dpr;
          if (i) z.lineTo(X, Y); else z.moveTo(X, Y);
        }
        z.globalAlpha = p ? 0.4 : 0.8;
        z.lineWidth = q * (p ? 0.35 : 0.62);
        z.stroke();
      }
      return c;
    }

    // One of his drawings. (cx, cy) its middle, h its height, in page units.
    function put(k, cx, cy, h, o) {
      o = o || {};
      const s = flip(k, o.still ? 0 : frame(o.n));
      const p = 1 + 2 * PAD, hh = h * p, ww = hh * (s.width / s.height);
      x.save();
      if (o.a != null) x.globalAlpha = o.a;
      x.translate(cx, cy);
      if (o.rot) x.rotate(o.rot);
      x.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
      x.drawImage(s, -ww / 2, -hh / 2, ww, hh);
      x.restore();
    }
    function shadow(cx, cy, w, a) {
      x.save();
      x.globalAlpha = a == null ? 0.16 : a;
      x.fillStyle = "#4a3a2a";
      x.beginPath(); x.ellipse(cx, cy, w, w * 0.32, 0, 0, TAU); x.fill();
      x.restore();
    }
    function scrawl(pts, w, col, a) {
      x.save();
      x.globalAlpha = a == null ? 1 : a;
      x.strokeStyle = col || INK; x.lineWidth = w; x.lineCap = x.lineJoin = "round";
      x.beginPath();
      pts.forEach(([a1, b1], i) => (i ? x.lineTo(a1, b1) : x.moveTo(a1, b1)));
      x.stroke();
      x.restore();
    }
    // wavy stink, the way he drew it over every poop
    function stink(cx, cy, s, col, n) {
      const t = reduce() ? 0 : clock;
      for (let i = 0; i < 3; i++) {
        const u = ((t * 0.7 + i * 0.33 + n * 0.2) % 1), bx = cx + (i - 1) * s * 0.42, by = cy - u * s * 0.7;
        const pts = [];
        for (let j = 0; j <= 14; j++) pts.push([bx + Math.sin(j * 0.7 + t * 5 + i) * s * 0.065, by - j * s * 0.034]);
        scrawl(pts, s * 0.045, col, 0.75 * Math.sin(Math.min(1, u * 1.15) * Math.PI));
      }
    }

    // ---- What just happened ---------------------------------------------------------
    function add(o) { fx.push(Object.assign({ t: 0, T: 0.8 }, o)); if (fx.length > 90) fx.shift(); }
    function crumbs(cx, cy, n, cols, v0) {
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.sin(i * 7.3) * 0.5; add({ what: "crumb", x: cx, y: cy, vx: Math.cos(a) * v0 * (0.6 + (i % 3) * 0.3), vy: Math.sin(a) * v0 * (0.6 + (i % 4) * 0.2) - v0 * 0.4, r: 0.5 + (i % 3) * 0.35, col: cols[i % cols.length], T: 0.55 }); }
    }
    const COLS = { crust: ["#de9e4e", "#facc46"], peel: ["#fad030", "#7a4e26"], donut: ["#f684b6", "#d69656"], core: ["#d62c30", "#faf0c4"], chips: ["#fa8c28", "#ffe050"], bones: ["#cfd9de", "#2c303c"], sock: ["#4a96e2", "#ffffff"], can: ["#e23a34", "#c4cad4"], wrapper: ["#ec488c", "#ffd0e4"], cookie: ["#ce9254", "#54321e"] };
    function event(e, st) {
      const P = st.P;
      if (e.t === "bite" || e.t === "lastbite") {
        const m = L.mouthAt(st);
        crumbs(m.x, m.y, 9, COLS[e.k || "cookie"], 26);
        face.pop = 1;
        if (e.t === "bite") {
          const words = ["CHOMP!", "YUM!", "MORE!"], w = e.n === 1 ? "CHOMP!" : e.n % 3 === 0 ? words[(e.n / 3) % 3 | 0] : null;
          if (w) add({ what: "word", text: w, x: clamp(m.x + P.dir * 10, 20, 80), y: clamp(m.y - P.h * 0.25 - 8, 12, 120), h: 8, T: 0.75, col: RED });
        }
      } else if (e.t === "look") { face.pop = 1.6; add({ what: "poof", x: P.x, y: P.y, s: P.h * 1.1, T: 0.5 }); }
      else if (e.t === "spit") { const m = L.mouthAt(st); add({ what: "puff", x: m.x + P.dir * 3, y: m.y, T: 0.3 }); }
      else if (e.t === "born") { add({ what: "word", text: "POP!", x: clamp(e.x, 16, 84), y: clamp(e.y - 13, 10, 120), h: 10, T: 1.1, col: RED }); add({ what: "poof", x: e.x, y: e.y, s: 20, T: 0.5 }); }
      else if (e.t === "hit") { add({ what: "word", text: "BOP!", x: clamp(e.x, 16, 84), y: clamp(e.y - 14, 8, 126), h: 7, T: 0.7 }); splat(e.x, e.y + 2, 9); }
      else if (e.t === "lid") { add({ what: "lid", x: e.x, y: e.y, T: 0.9, vx: e.x > 50 ? 16 : -16 }); splat(e.x, e.y + 4, 9); add({ what: "poof", x: e.x, y: e.y, s: 16, T: 0.35 }); }
      else if (e.t === "splat") { splat(e.x, e.y + 5, 13); if (e.friend) hach(e.x, e.y - 12, 0); }
      else if (e.t === "boing") { hach(e.x, e.y - 14, 1); add({ what: "poof", x: e.x, y: e.y, s: 12, T: 0.3 }); }
      else if (e.t === "kick") hach(e.x, e.y - 14, 0);
      else if (e.t === "yuck") add({ what: "word", text: "TEETH!", x: clamp(e.x, 22, 78), y: clamp(e.y - 8, 10, 126), h: 7, T: 0.8, col: "#5f7a1c" });
      else if (e.t === "tooth") { const q = tooth(e.i); add({ what: "spark", x: q.x, y: q.y, s: 24, T: 0.7, over: true }); }
      else if (e.t === "last") add({ what: "word", text: "1 MORE!", x: 50, y: 64, h: 13, T: 1.5, col: RED });
      else if (e.t === "poke") { shake = Math.max(shake, 0.5); crumbs(P.x, P.y - P.h * 0.2, 5, ["#8f5334"], 30); }
      else if (e.t === "bang") {
        shake = 1.6;
        fx.length = 0;
        for (let i = 0; i < 34; i++) { const a = i * 2.399, s = 34 + (i % 7) * 15; add({ what: "chunk", x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 26, k: i % 4 === 0 ? "burst" : "glob", s: 5 + (i % 4) * 2.2, spin: (i % 2 ? 1 : -1) * (2 + (i % 5)), T: 2.1 + (i % 5) * 0.16 }); }
        splats = [];
      } else if (e.t === "pyramid") { shake = 0.5; fx.length = 0; for (let i = 0; i < 9; i++) add({ what: "spark", x: 50 + Math.cos(i * 0.7) * 38, y: 66 + Math.sin(i * 0.7) * 46, s: 13 + (i % 3) * 4, T: 1.4 + i * 0.2 }); }
    }
    function hach(px, py, n) { add({ what: "hach", k: n ? "hach1" : "hach2", x: clamp(px, 17, 83), y: clamp(py, 10, 124), T: 1.05 }); }
    function splat(px, py, s) { splats.push({ x: px, y: py, s, a: 0.85 }); if (splats.length > 7) splats.shift(); }

    // ---- The page ----------------------------------------------------------------------
    function draw(st, dt, extra) {
      if (!size()) return;
      clock += dt;
      extra = extra || {};
      const calm = reduce();
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, el.width, el.height);
      if (!st) return;
      age(dt);
      shake = Math.max(0, shake - dt * 1.3);
      const sh = calm ? 0 : Math.min(1, shake) * 2.2;
      x.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      if (st.phase === "brush") { brushing(st, extra); veil(dt); return; }
      if (!rims) rims = calm ? [pencilRim(0)] : [0, 1, 2].map(pencilRim);
      x.save();
      x.setTransform(1, 0, 0, 1, Math.sin(clock * 61) * sh * v.dpr * 2, Math.cos(clock * 53) * sh * v.dpr * 2);
      x.drawImage(rims[frame() % rims.length], 0, 0);
      x.restore();
      x.save();
      x.translate(v.ox + Math.sin(clock * 61) * sh * 2, v.oy + Math.cos(clock * 53) * sh * 2);
      x.scale(v.k, v.k);
      const over = st.phase === "bang" || st.phase === "pyramid" || (st.phase === "full" && PAGES[st.page].bang);
      const num = over && !PAGES[st.page].last ? "n4" : PAGES[st.page].num;
      if (num) put(num, 11, 128, 13, { n: 1, a: 0.9 });
      if (!over) tally(st);
      for (const s of splats) put("splat", s.x, s.y, s.s, { a: s.a, still: true });
      const list = [];
      if (!over) {
        for (const c of st.C) list.push([c.y + 8, () => can(c)]);
        for (const j of st.J) list.push([j.y + 2, () => junk(j, st, extra)]);
        list.push([st.P.y + st.P.h * 0.42, () => poopa(st, dt), true]);
      }
      const F = st.F;
      hands(st);
      for (const f of F) list.push([f.y + 9, () => friend(f, st)]);
      // a big Poopa fills the page: everyone else stands in front of him
      if (st.P.h > 40 && !over) list.find((q) => q[2])[0] = -1;
      list.sort((a, b) => a[0] - b[0]);
      for (const s of st.S) list.push([999, () => flying(s)]);
      if (over) finale(st);
      for (const [, f] of list) f();
      if (st.phase === "wobble" && PAGES[st.page].last) word(x, st.clock < 1.3 ? "SUPER..." : "OOPS!", 50, 13, 13, st.clock < 1.3 ? st.clock : st.clock - 1.3, { col: RED, max: 80, halo: true });
      effects(false);
      if (st.phase === "bang" && st.clock > 0.12) word(x, "BOOM!", 50, 68, 19, st.clock - 0.12, { col: RED, max: 54, halo: true });
      if (extra.show) finger(extra.show);
      x.restore();
      veil(dt);
    }
    // eaten so far: his circles, coloured in with brown crayon
    function tally(st) {
      const n = st.need, cols = 3;
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / cols), px = 97 - (i % cols) * 5.4, py = 5 + r * 5.6;
        x.save();
        x.beginPath(); x.arc(px, py, 2, 0, TAU);
        if (i < st.eaten) { x.fillStyle = BROWN; x.fill(); }
        x.lineWidth = 0.35; x.strokeStyle = INK; x.globalAlpha = i < st.eaten ? 1 : 0.55; x.stroke();
        x.restore();
      }
    }
    function can(c) {
      const wob = reduce() ? 0 : Math.sin(clock * 40) * c.shake * 0.14;
      shadow(c.x, c.y + 8, 7.5);
      put("bin", c.x, c.y, 17, { rot: wob, n: c.id });
      if (!c.open) put("lid", c.x, c.y - 9.6 - c.shake * 1.4, 6.6, { rot: wob * 1.6 + (reduce() ? 0 : Math.sin(clock * 2.2 + c.id) * 0.02), n: c.id });
    }
    function junk(j, st, extra) {
      const s = j.k === "cookie" ? 13 : JUNK[j.k].s, big = j.eat ? Math.max(0.15, 1 - j.eat * 0.75) : 1;
      if (!j.eat) shadow(j.x, j.y + s * 0.42, s * 0.42 * (1 - Math.min(0.6, j.z / 70)), 0.14);
      const near = extra.hint && extra.hint.do === "eat" && extra.hint.id === j.id && !reduce();
      const hop = near ? Math.abs(Math.sin(clock * 6)) * 3 : 0;
      if (near || j.k === "cookie") put("spark", j.x, j.y - j.z - hop, s * 1.9, { a: 0.9, rot: clock * 0.6 });
      put(j.k, j.x, j.y - j.z - hop, s * big, { rot: j.a, n: j.id, a: j.gone ? clamp(2 - j.gone, 0, 1) : 1 });
    }
    function poopa(st, dt) {
      const P = st.P, calm = reduce();
      // he swells up past his new size, then settles
      if (!face.h || Math.abs(face.h - P.h) > 60) { face.h = P.h; face.hv = 0; }
      face.hv += ((P.h - face.h) * 170 - face.hv * 13) * Math.min(dt, 0.033);
      face.h += face.hv * Math.min(dt, 0.033);
      face.pop = Math.max(0, face.pop - dt * 3);
      let h = face.h, sx = 1, sy = 1, rot = 0, up = 0, dx = 0;
      if (!calm) {
        const step = P.walk / clamp(P.h * 0.35, 5, 22), moving = clamp(Math.hypot(P.vx, P.vy) / 20, 0, 1);
        rot = Math.sin(step) * 0.11 * moving; up = Math.abs(Math.sin(step)) * P.h * 0.05 * moving;
        const c = Math.sin(P.chew * Math.PI * 3) * 0.09 * P.chew, q = Math.sin(P.squash * Math.PI) * 0.16;
        const br = Math.sin(clock * 2.6) * 0.012;
        sx = 1 + c + q + br + face.pop * 0.05; sy = 1 - c - q - br + face.pop * 0.05;
      }
      if (st.phase === "wobble") {
        const u = clamp(st.clock / D.RULES.wobble, 0, 1);
        h *= 1 + u * 0.13;
        if (!calm) { rot += Math.sin(clock * (14 + u * 26)) * 0.035 * (0.4 + u); dx = Math.sin(clock * 47) * u * 1.6; sx *= 1 + Math.sin(clock * 21) * 0.05 * u; sy *= 1 - Math.sin(clock * 21) * 0.05 * u; }
      }
      const foot = P.y + P.h * 0.5, cy = foot - h * 0.5 * sy - up;
      if (P.h < 60) shadow(P.x, foot - P.h * 0.03, P.h * LOOKS[P.look].ar * 0.42);
      put(P.look, P.x + dx, cy, h, { rot, flip: P.dir < 0, sx, sy });
      if (st.yucky) stink(L.mouthAt(st).x, L.mouthAt(st).y - 2, clamp(P.h * 0.5, 12, 34), "#6f8f22", 1);
    }
    function friend(f, st) {
      const h = L.friendsH(f), calm = reduce(), run = f.mode === "dash" || f.mode === "back" ? 13 : 7;
      const bob = calm || f.mode === "splat" ? 0 : Math.abs(Math.sin(clock * run + f.slot * 1.3)) * 2.2;
      const rot = f.mode === "splat" ? f.spin : calm ? 0 : Math.sin(clock * run + f.slot * 1.3) * (f.laugh > 0 ? 0.2 : 0.1);
      shadow(f.x, f.y + h * 0.48, h * 0.24, 0.12);
      put(f.kind, f.x, f.y - f.z - bob, h, { rot, flip: f.dir < 0 && f.kind !== "f3", n: f.slot });
    }
    // holding hands: a pencil line from one to the next
    function hands(st) {
      const F = st.F.filter((f) => f.mode === "rim").sort((a, b) => a.slot - b.slot);
      for (let i = 1; i < F.length; i++) {
        const a = F[i - 1], b = F[i], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (b.slot - a.slot !== 1 || d > 34 || d < 6) continue;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + 3 + (reduce() ? 0 : Math.sin(clock * 7 + i) * 0.8);
        scrawl([[a.x, a.y], [lerp(a.x, mx, 0.6), lerp(a.y, my, 0.8)], [mx, my], [lerp(b.x, mx, 0.6), lerp(b.y, my, 0.8)], [b.x, b.y]], 0.7, INK, 0.85);
      }
    }
    function flying(s) {
      // his pencil line, from Poopa's mouth to what came out
      if (s.what === "kid") scrawl([[s.x0, s.y0], [lerp(s.x0, s.x, 0.5), lerp(s.y0, s.y, 0.5) - s.z * 0.8], [s.x, s.y - s.z]], 0.5, INK, 0.7);
      put(s.what === "kid" ? "kid" : "glob", s.x, s.y - s.z, s.what === "kid" ? 11 : 7.5, { rot: reduce() ? 0 : s.t * 11, n: s.id });
    }

    // ---- BOOM ----------------------------------------------------------------------------
    function finale(st) {
      const t = st.phase === "bang" ? st.clock : 99, calm = reduce(), last = PAGES[st.page].last;
      if (st.phase === "pyramid" || (st.phase === "full" && last)) { pyramid(st.phase === "pyramid" ? st.clock : 99); return; }
      const u = calm ? 1 : clamp(t / 0.28, 0, 1), s = calm ? 118 : 118 * (0.15 + 1.06 * u - 0.21 * u * u) * (1 + 0.012 * Math.sin(t * 20));
      const fade = clamp((D.RULES.bang - t) / 0.4, 0, 1);
      if (last) for (let i = 0; i < 3; i++) put("boom", 50 + Math.cos(i * 2.1) * 9, 70 + Math.sin(i * 2.1) * 12, s * (0.72 + i * 0.12), { rot: i * 1.1 + 0.4, a: 0.55 * fade, n: i });
      put("boom", 50, 70, s, { a: fade, rot: last ? -0.12 : 0 });
    }
    // the last page: the triangle draws itself
    function pyramid(t) {
      const calm = reduce(), u = calm ? 1 : clamp(t / 1.1, 0, 1), h = 78, cy = 72, s = flip("pyramid", frame()), p = 1 + 2 * PAD, hh = h * p, ww = hh * (s.width / s.height);
      shadow(50, cy + h * 0.46, 26, 0.12 * u);
      x.save();
      x.beginPath(); x.rect(50 - ww, cy - hh / 2, ww * 2, hh * u); x.clip();
      x.drawImage(s, 50 - ww / 2, cy - hh / 2, ww, hh);
      x.restore();
    }

    // ---- Brushing: his giant smile ---------------------------------------------------------
    // the mouth is 100 units wide in its own space; here is where it sits
    const M = { x: 11, y: 26, k: 0.79 };
    const tooth = (i) => ({ x: M.x + TEETH[i].x * M.k, y: M.y + TEETH[i].y * M.k });
    const inMouth = (p) => ({ x: (p.x - M.x) / M.k, y: (p.y - M.y) / M.k });
    function brushing(st, extra) {
      x.save();
      x.translate(v.ox, v.oy);
      x.scale(v.k, v.k);
      const calm = reduce(), done = st.clock < 0, bob = calm ? 0 : Math.sin(clock * 3) * 0.7;
      put("eye1", 35, 15 + bob, 27, { n: 0 });
      put("eye2", 64, 15 + bob, 29, { n: 1 });
      put("mouth", M.x + 50 * M.k, M.y + 71 * M.k, 142 * M.k, { still: true });
      for (let i = 0; i < TEETH.length; i++) {
        const q = tooth(i), t = st.teeth && st.teeth[i], h = 22 * M.k * TEETH[i].s * 1.12, up = i >= 4;
        const jig = done && !calm ? Math.sin(clock * 16 + i) * 0.06 : 0;
        put("tooth", q.x, q.y, h, { rot: (up ? Math.PI : -0.07) + jig, n: i });
        if (t && t.d > 0) put("gunk" + (1 + (i % 3)), q.x, q.y, h * 0.86, { a: clamp(0.25 + t.d * 0.85, 0, 1), rot: i * 1.3, still: true });
      }
      effects(true);
      const b = extra.brush;
      if (b && !done) {
        const sc = calm ? 0 : Math.sin(clock * 34) * (b.on ? 0.8 : 0);
        put("toothbrush", b.x + 30 + sc, b.y - 3, 17, { rot: 0.1, still: true });
      }
      if (done) word(x, "YAY!", 50, 78, 17, 1.1 + st.clock, { col: RED, halo: true });
      x.restore();
    }
    function foam(px, py) { add({ what: "bubble", x: px + Math.sin(clock * 91) * 4, y: py + Math.cos(clock * 77) * 3, vx: Math.sin(clock * 57) * 7, vy: -8 - Math.abs(Math.sin(clock * 31)) * 8, s: 3 + Math.abs(Math.sin(clock * 47)) * 4, T: 0.8, over: true }); }

    // ---- Effects ---------------------------------------------------------------------------
    function age(dt) {
      for (const f of fx) {
        f.t += dt;
        if (f.vx != null) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.what === "crumb" || f.what === "chunk" || f.what === "lid") f.vy += (f.what === "lid" ? 90 : 70) * dt; if (f.what === "lid" && f.t < 0.02) f.vy = -52; }
      }
      for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t >= fx[i].T) fx.splice(i, 1);
      for (const s of splats) s.a -= dt * 0.12;
      splats = splats.filter((s) => s.a > 0);
    }
    function effects(over) {
      const calm = reduce();
      for (const f of fx) {
        if (!!f.over !== over) continue;
        const u = f.t / f.T, a = clamp((1 - u) * 3, 0, 1);
        if (f.what === "crumb") { x.save(); x.globalAlpha = a; x.fillStyle = f.col; x.beginPath(); x.arc(f.x, f.y, f.r, 0, TAU); x.fill(); x.restore(); }
        else if (f.what === "word") { x.save(); x.globalAlpha = a; word(x, f.text, f.x, f.y - (calm ? 0 : u * 4), f.h, f.t, { col: f.col, max: 76, halo: true }); x.restore(); }
        else if (f.what === "hach") put(f.k, f.x, f.y - (calm ? 0 : u * 5), f.k === "hach1" ? 15 : 8.5, { a, rot: calm ? 0 : Math.sin(f.t * 22) * 0.07 });
        else if (f.what === "poof") { const s = f.s * (0.6 + u * 0.7); for (let i = 0; i < 8; i++) { const q = i * 0.785 + 0.3; scrawl([[f.x + Math.cos(q) * s * 0.42, f.y + Math.sin(q) * s * 0.42], [f.x + Math.cos(q) * s * 0.62, f.y + Math.sin(q) * s * 0.62]], 0.8, INK, a * 0.8); } }
        else if (f.what === "puff") scrawl([[f.x - 2, f.y - 2 - u * 3], [f.x + 1, f.y - 3 - u * 4], [f.x + 3, f.y - 1 - u * 2]], 0.6, INK, a);
        else if (f.what === "lid") put("lid", f.x, f.y, 6.6, { rot: calm ? 0 : f.t * 9 * (f.vx > 0 ? 1 : -1), a });
        else if (f.what === "spark") put("spark", f.x, f.y, f.s * (calm ? 1 : 0.5 + Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * 0.7), { a, rot: calm ? 0 : f.t * 1.4 });
        else if (f.what === "chunk") put(f.k, f.x, f.y, f.s, { rot: calm ? 0 : f.t * f.spin, a });
        else if (f.what === "bubble") put("bubble", f.x, f.y, f.s, { a: a * 0.95, still: true });
      }
    }
    // the ghost finger that shows him how
    function finger(s) {
      x.save();
      x.globalAlpha = s.a == null ? 0.9 : s.a;
      x.font = "15px sans-serif"; x.textAlign = "center"; x.textBaseline = "top"; x.fillStyle = INK;
      x.fillText("👆", s.x, s.y);
      x.restore();
    }

    // ---- Turning the page: a brown scribble across it, and gone ------------------------------
    const WIPE = 0.5;
    let wax = null;
    function crayon() {
      if (wax) return wax;
      const n = 150, c = canvas(n, n), z = c.getContext("2d");
      z.fillStyle = BROWN; z.fillRect(0, 0, n, n);
      let s = 4321;
      const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < 620; i++) { z.fillStyle = r() < 0.72 ? "rgba(251,247,236,0.55)" : "rgba(90,48,26,0.5)"; z.fillRect(r() * n, r() * n, 1 + r() * 4, 0.8 + r() * 1.2); }
      return (wax = x.createPattern(c, "repeat") || BROWN);
    }
    function turn(mid, then) {
      if (reduce()) { mid(); if (then) then(); return; }
      wipe = { t: 0, mid, then, half: false };
    }
    function veil(dt) {
      if (wipe) {
        wipe.t += dt;
        const u = wipe.t / WIPE;
        if (u >= 1 && !wipe.half) { wipe.half = true; const m = wipe.mid; m(); }
        const p = u < 1 ? u : 1, q = u < 1.2 ? 0 : (u - 1.2), n = 17;
        if (q >= 1) { const f = wipe.then; wipe = null; if (f) f(); }
        else {
          // two scribbles, one leaning each way, so the paper is nearly gone
          const y0 = -30, y1 = v.h + 30, row = (y1 - y0) / n, a = q * n, b = p * n;
          x.save();
          x.strokeStyle = crayon(); x.lineCap = x.lineJoin = "round";
          for (let s = 0; s < 2; s++) {
            x.lineWidth = row * (s ? 0.72 : 0.95);
            x.beginPath();
            for (let i = Math.floor(a); i <= b; i++) {
              const j = Math.sin(i * 5.7 + s * 2) * row * 0.3, y = y0 + (i + s * 0.5) * row + j, yy = y + row * (s ? 1.9 : 0.6), L1 = i % 2 ? v.w + 24 : -24, R1 = i % 2 ? -24 : v.w + 24;
              const f0 = i < a ? a - i : 0, f1 = i + 1 > b ? b - i : 1;
              if (f1 <= f0) continue;
              x.moveTo(lerp(L1, R1, f0), lerp(y, yy, f0));
              x.lineTo(lerp(L1, R1, f1), lerp(y, yy, f1));
            }
            x.stroke();
          }
          x.restore();
        }
      }
      if (card) {
        card.t += dt;
        const u = card.t / card.T;
        if (u >= 1) card = null;
        else {
          x.save();
          x.translate(v.ox, v.oy); x.scale(v.k, v.k);
          const g = clamp((u - 0.55) / 0.45, 0, 1), e = g * g * (3 - 2 * g);
          x.globalAlpha = clamp(u * 6, 0, 1);
          put(card.k, lerp(50, 11, e), lerp(66, 128, e), lerp(52, 13, e), {});
          x.restore();
        }
      }
    }
    function number(k) { card = k && !reduce() ? { k, t: 0, T: 1.15 } : null; }

    return {
      draw, event, size, world, inMouth, tooth, foam, turn, number, view: v,
      busy: () => !!wipe, clear() { fx.length = 0; splats = []; face.h = 0; shake = 0; wipe = null; card = null; },
      fx: () => fx, still: () => frame(0),
    };
  }

  // The front page's little scene: his friends holding hands, and Poopa.
  function scene(el) {
    const x = el.getContext("2d");
    let t = 0;
    return function draw(dt) {
      const w = el.clientWidth, h = el.clientHeight;
      if (w < 40 || h < 40) return;
      const dpr = clamp(global.devicePixelRatio || 1, 1, 3), calm = reduce();
      if (el.width !== Math.round(w * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
      t += dt;
      const f = calm ? 0 : Math.floor(t * 7);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, w, h);
      const one = (k, cx, foot, hh, n, hop) => {
        const s = flip(k, calm ? 0 : (f + n) % 3), p = 1 + 2 * PAD, H1 = hh * p, W1 = H1 * (s.width / s.height), up = calm ? 0 : Math.abs(Math.sin(t * 5 + n * 1.1)) * hop;
        x.save(); x.translate(cx, foot - hh / 2 - up); x.rotate(calm ? 0 : Math.sin(t * 5 + n) * 0.05);
        x.drawImage(s, -W1 / 2, -H1 / 2, W1, H1); x.restore();
      };
      const u = Math.min(w / 370, h / 190), cx = w / 2, foot = h - 6 * u;
      one("f1", cx - 128 * u, foot - 6 * u, 118 * u, 0, 6 * u);
      one("f2", cx - 52 * u, foot - 14 * u, 124 * u, 1, 7 * u);
      one("f3", cx + 128 * u, foot - 4 * u, 128 * u, 2, 6 * u);
      one("kid", cx - 2 * u, foot, 52 * u, 4, 9 * u);
      one("poopa", cx + 48 * u, foot, 126 * u, 3, 11 * u);
      const l = calm ? 0.5 : (t % 3.4) / 3.4;
      if (l < 0.42) { const s = flip("hach1", f % 3), H1 = 62 * u, W1 = H1 * (s.width / s.height); x.globalAlpha = clamp(Math.min(l, 0.42 - l) * 14, 0, 1); x.drawImage(s, cx - 116 * u, 2 * u, W1, H1); x.globalAlpha = 1; }
      else if (l > 0.5 && l < 0.92) { const s = flip("hach2", f % 3), H1 = 34 * u, W1 = H1 * (s.width / s.height); x.globalAlpha = clamp(Math.min(l - 0.5, 0.92 - l) * 14, 0, 1); x.drawImage(s, cx + 84 * u, 4 * u, W1, H1); x.globalAlpha = 1; }
    };
  }

  global.PoopaRender = { load, isReady: () => ready, has, stage, scene, pic, wordPic, writing, paper, ratio, spell, PAPER, INK, BROWN };
})(typeof window !== "undefined" ? window : null);
