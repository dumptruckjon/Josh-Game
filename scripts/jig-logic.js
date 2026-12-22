// 🧩 Puzzle World — the PURE part (dual export: window.JigLogic + module.exports).
// No DOM, no Math.random: the cut, the deal, the tray and the judge, so node
// can check every piece of every puzzle.
//
// Units: a picture is W=300 wide and H=400 tall (they are all 3:4). Piece i is
// row floor(i / cols), column i % cols. A seam between two pieces is ONE list
// of curves both of them use (one of them walks it backwards), so neighbours
// always fit exactly.
(function (global) {
  "use strict";
  const W = 300, H = 400;

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const count = (p) => p.cols * p.rows;
  const cell = (p) => ({ w: W / p.cols, h: H / p.rows });
  const rowOf = (p, i) => Math.floor(i / p.cols);
  const colOf = (p, i) => i % p.cols;
  function centre(p, i) { const c = cell(p); return { x: (colOf(p, i) + 0.5) * c.w, y: (rowOf(p, i) + 0.5) * c.h }; }
  const isEdge = (p, i) => rowOf(p, i) === 0 || colOf(p, i) === 0 || rowOf(p, i) === p.rows - 1 || colOf(p, i) === p.cols - 1;
  const isCorner = (p, i) => (rowOf(p, i) === 0 || rowOf(p, i) === p.rows - 1) && (colOf(p, i) === 0 || colOf(p, i) === p.cols - 1);

  // How far a knob may stick out of its cell (what a piece's picture needs
  // around it), as a share of the cell's shorter side.
  const KNOB = 0.36;
  const reach = (p) => { const c = cell(p); return Math.min(c.w, c.h) * KNOB; };

  // One seam from A to B with its knob to the side `s` (+1: to the left of the
  // walk, -1: to its right): four cubic curves, [c1x,c1y,c2x,c2y,x,y] each.
  function seam(ax, ay, bx, by, s, T, slide, fat) {
    const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L;
    const nx = uy * s, ny = -ux * s, m = L / 2 + slide * T, k = T * fat;
    const at = (u, v) => [ax + ux * u + nx * v, ay + uy * u + ny * v];
    const c = (a, b, d) => [...at(a[0], a[1]), ...at(b[0], b[1]), ...at(d[0], d[1])];
    return [
      c([m * 0.55, 0.035 * k], [m - 0.03 * k, -0.035 * k], [m - 0.095 * k, 0.065 * k]),
      c([m - 0.235 * k, 0.17 * k], [m - 0.175 * k, 0.335 * k], [m, 0.335 * k]),
      c([m + 0.175 * k, 0.335 * k], [m + 0.235 * k, 0.17 * k], [m + 0.095 * k, 0.065 * k]),
      c([m + 0.03 * k, -0.035 * k], [L - (L - m) * 0.55, 0.035 * k], [L, 0]),
    ];
  }
  // The same curves walked the other way.
  function back(ax, ay, curves) {
    const out = [];
    for (let i = curves.length - 1; i >= 0; i--) {
      const c = curves[i], from = i ? [curves[i - 1][4], curves[i - 1][5]] : [ax, ay];
      out.push([c[2], c[3], c[0], c[1], from[0], from[1]]);
    }
    return out;
  }

  // Every seam of a puzzle. down[i]: between i and the piece below it, walked
  // left to right; right[i]: between i and the piece to its right, walked top
  // to bottom. Cached: the cut never changes.
  const cache = {};
  function cut(p) {
    const key = p.id + ":" + p.cols + "x" + p.rows + ":" + p.seed;
    if (cache[key]) return cache[key];
    const r = rng(p.seed * 7919 + 13), c = cell(p), T = Math.min(c.w, c.h);
    const down = {}, right = {};
    for (let i = 0; i < count(p); i++) {
      const x0 = colOf(p, i) * c.w, y0 = rowOf(p, i) * c.h, x1 = x0 + c.w, y1 = y0 + c.h;
      const s1 = r() < 0.5 ? 1 : -1, a1 = (r() - 0.5) * 0.16, f1 = 0.94 + r() * 0.12;
      const s2 = r() < 0.5 ? 1 : -1, a2 = (r() - 0.5) * 0.16, f2 = 0.94 + r() * 0.12;
      if (rowOf(p, i) < p.rows - 1) down[i] = { a: [x0, y1], b: [x1, y1], s: s1, curves: seam(x0, y1, x1, y1, s1, T, a1, f1) };
      if (colOf(p, i) < p.cols - 1) right[i] = { a: [x1, y0], b: [x1, y1], s: s2, curves: seam(x1, y0, x1, y1, s2, T, a2, f2) };
    }
    return (cache[key] = { down, right });
  }

  // A piece's outline: { x, y, segs }, clockwise from its top left corner; a
  // straight side is a curve too, so a drawer needs only bezierCurveTo.
  const straight = (ax, ay, bx, by) => [[ax + (bx - ax) / 3, ay + (by - ay) / 3, ax + (bx - ax) * 2 / 3, ay + (by - ay) * 2 / 3, bx, by]];
  function outline(p, i) {
    const k = cut(p), c = cell(p);
    const x0 = colOf(p, i) * c.w, y0 = rowOf(p, i) * c.h, x1 = x0 + c.w, y1 = y0 + c.h;
    const up = k.down[i - p.cols], dn = k.down[i], rt = k.right[i], lf = colOf(p, i) ? k.right[i - 1] : null;
    const segs = [].concat(
      up ? up.curves : straight(x0, y0, x1, y0),
      rt ? rt.curves : straight(x1, y0, x1, y1),
      dn ? back(dn.a[0], dn.a[1], dn.curves) : straight(x1, y1, x0, y1),
      lf ? back(lf.a[0], lf.a[1], lf.curves) : straight(x0, y1, x0, y0)
    );
    return { x: x0, y: y0, segs };
  }
  const f2 = (v) => +v.toFixed(2);
  const pathD = (o) => "M" + f2(o.x) + " " + f2(o.y) + o.segs.map((s) => "C" + s.map(f2).join(" ")).join("") + "Z";
  // All the seams as one SVG path (the lines on a shelf card and the board).
  function seamsD(p) {
    const k = cut(p);
    return [k.down, k.right].map((set) => Object.keys(set).map((i) => "M" + set[i].a.map(f2).join(" ") + set[i].curves.map((s) => "C" + s.map(f2).join(" ")).join("")).join("")).join("");
  }
  // The outline as points.
  function points(p, i, n) {
    const o = outline(p, i), out = [];
    let x = o.x, y = o.y;
    for (const s of o.segs) {
      for (let q = 1; q <= n; q++) {
        const t = q / n, u = 1 - t;
        out.push([
          u * u * u * x + 3 * u * u * t * s[0] + 3 * u * t * t * s[2] + t * t * t * s[4],
          u * u * u * y + 3 * u * u * t * s[1] + 3 * u * t * t * s[3] + t * t * t * s[5],
        ]);
      }
      x = s[4]; y = s[5];
    }
    return out;
  }

  // The box a piece really fills, knobs and all, with `m` units round it.
  function box(p, i, m) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const [x, y] of points(p, i, 8)) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    return { x: a - m, y: b - m, w: c - a + 2 * m, h: d - b + 2 * m };
  }

  // ---- The deal ------------------------------------------------------------------
  // The order pieces come out of the box: corners, then the border, then the
  // middle on a puzzle that says `edges`; the corners and then everything mixed
  // on the big ones. `turn` (how many times he has built it) reshuffles.
  function order(p, turn) {
    const r = rng(p.seed * 104729 + (turn || 0) * 7907 + 1);
    const all = Array.from({ length: count(p) }, (_, i) => i);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const rank = (i) => (isCorner(p, i) ? 0 : p.edges && isEdge(p, i) ? 1 : 2);
    return all.map((v, k) => [rank(v), k, v]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((e) => e[2]);
  }
  // A game: what is placed, what lies in the tray (null: an empty place) and
  // what waits in the pile.
  function deal(p, placed, slots, turn) {
    const done = new Set(placed);
    const rest = order(p, turn).filter((i) => !done.has(i));
    const g = { placed: [...done], tray: rest.slice(0, slots), pile: rest.slice(slots) };
    while (g.tray.length < slots) g.tray.push(null);
    return g;
  }
  // The piece is home: the next one from the pile takes its place in the tray.
  function put(g, i) {
    const k = g.tray.indexOf(i);
    if (k < 0) return false; // not in the tray: placed already, or still in the pile
    g.placed.push(i);
    g.tray[k] = g.pile.length ? g.pile.shift() : null;
    return true;
  }
  // More pieces, please: the tray goes to the back of the pile.
  function more(g) {
    if (!g.pile.length) return false;
    const n = g.tray.length, all = g.pile.concat(g.tray.filter((i) => i != null));
    g.tray = all.slice(0, n);
    g.pile = all.slice(n);
    while (g.tray.length < n) g.tray.push(null);
    return true;
  }
  // The screen turned and the tray holds more or fewer: keep what is out.
  function resize(g, slots) {
    const out = g.tray.filter((i) => i != null);
    const all = out.concat(g.pile);
    g.tray = all.slice(0, slots);
    g.pile = all.slice(slots);
    while (g.tray.length < slots) g.tray.push(null);
  }

  // ---- The judge -----------------------------------------------------------------
  // Is this point meant for piece i's own spot? `tol` is a share of a cell,
  // measured apart across and down, so a spot is a big soft rectangle.
  const DROP = 0.62, TAP = 0.72;
  function near(p, i, x, y, tol) {
    const c = cell(p), m = centre(p, i);
    return Math.abs(x - m.x) <= c.w * tol && Math.abs(y - m.y) <= c.h * tol;
  }
  const inside = (x, y, m) => x >= -m && y >= -m && x <= W + m && y <= H + m;

  const api = { W, H, KNOB, DROP, TAP, rng, count, cell, rowOf, colOf, centre, isEdge, isCorner, reach, cut, outline, pathD, seamsD, points, box, order, deal, put, more, resize, near, inside };
  global.JigLogic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
