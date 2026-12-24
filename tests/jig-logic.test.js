// 🧩 Puzzle World — the pure half (no browser): the ten puzzles, the cut, the
// deal, the tray and the judge, over every piece of every puzzle.

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const D = require("../scripts/jig-data.js");
const L = require("../scripts/jig-logic.js");
const ROOT = path.join(__dirname, "..");
const P = D.PUZZLES;

const area = (q) => { let a = 0; for (let i = 0; i < q.length; i++) { const [x, y] = q[i], [u, v] = q[(i + 1) % q.length]; a += x * v - u * y; } return a / 2; };
const all = (p) => Array.from({ length: L.count(p) }, (_, i) => i);
// width and height of a JPEG, from its frame header
function jpegSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.readUInt16BE(0), 0xffd8, file + " is a JPEG");
  for (let i = 2; i < b.length;) {
    const m = b[i + 1], n = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), bytes: b.length };
    i += 2 + n;
  }
  throw new Error("no frame in " + file);
}

test("🧩 ten puzzles of ten different sizes, easy to medium: five up to 20 pieces, five up to 48, never past 50, and the help fades as they grow", () => {
  assert.equal(P.length, 10);
  const n = P.map(L.count);
  assert.equal(new Set(n).size, 10, "every puzzle is its own size");
  assert.deepEqual(n, [...n].sort((a, b) => a - b), "they grow along the shelf");
  assert.ok(n[0] <= 6, "the first is one he can finish in a minute");
  assert.equal(n.filter((x) => x <= 20).length, 5, "five easy ones");
  assert.ok(n[9] >= 45 && n[9] <= 50, "the biggest is about fifty (" + n[9] + ")");
  for (let i = 1; i < 10; i++) assert.ok(P[i].ghost <= P[i - 1].ghost, P[i].id + ": the picture under the board never helps MORE on a bigger puzzle");
  for (const p of P) assert.ok(p.ghost >= 0.2 && p.ghost <= 0.5, p.id + ": the faint picture is there, and faint");
  for (const k of ["id", "icon", "name", "cheer", "seed"]) assert.equal(new Set(P.map((p) => p[k])).size, 10, "every " + k + " is its own");
});

test("🧩 every line is said as words: no picture is ever read aloud, and the piece counts in a cheer are right", () => {
  const lines = [];
  for (const [k, v] of Object.entries(D.SAY)) lines.push(...(typeof v === "function" ? P.map((p) => v(p, L.count(p))) : [v]));
  for (const p of P) lines.push(p.name, p.cheer);
  assert.ok(lines.length > 40);
  for (const s of lines) {
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), "a picture in a spoken line: " + s);
    assert.ok(!/undefined|NaN/.test(s) && /[a-z]/.test(s), s);
  }
  assert.match(P[9].cheer, /Forty-eight/);
  assert.equal(L.count(P[9]), 48, "the town's cheer says its real size");
});

test("🧩 every picture ships: 3:4 and sharp for his phone, a small copy for the shelf, all stored for offline, nothing extra, and light enough", () => {
  const dir = path.join(ROOT, "assets/puzzles");
  assert.deepEqual(fs.readdirSync(dir).sort(), P.flatMap((p) => [p.id + "-s.jpg", p.id + ".jpg"]).sort(), "exactly the ten pictures and their small copies");
  let total = 0;
  for (const p of P) {
    const a = jpegSize(path.join(dir, p.id + ".jpg")), b = jpegSize(path.join(dir, p.id + "-s.jpg"));
    assert.deepEqual([a.w, a.h], [1080, 1440], p.id + ": three pixels for every one of the 360 his board is wide");
    assert.deepEqual([b.w, b.h], [360, 480], p.id + "'s small copy");
    assert.ok(b.bytes < 60000, p.id + "'s small copy is small");
    total += a.bytes + b.bytes;
  }
  assert.ok(total < 5e6, "all of them together stay light (" + Math.round(total / 1000) + "KB)");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const m = /const PICTURES = (\[[\s\S]*?\]\s*\.flatMap\([\s\S]*?\));\n/.exec(sw);
  assert.ok(m, "sw.js lists the pictures");
  const list = new Function("return " + m[1])();
  for (const u of list) assert.ok(fs.existsSync(path.join(ROOT, u)), "sw.js stores a picture that is there: " + u);
  // (Poopa's drawings are stored the same way; poopa-logic.test.js holds those)
  assert.deepEqual(list.filter((u) => /\/puzzles\//.test(u)).sort(), P.flatMap((p) => ["./assets/puzzles/" + p.id + ".jpg", "./assets/puzzles/" + p.id + "-s.jpg"]).sort(), "every picture is stored for the car");
  assert.match(sw, /PICTURES\.map\(\(u\) => cache\.add\(new Request\(u, \{ cache: "no-cache" \}\)\)\.catch/, "one by one: a lost picture never costs the app its scripts");
  assert.ok(!/puzzles/.test(/const CORE = \[([\s\S]*?)\n\];/.exec(sw)[1]), "…so none of them is in CORE, whose addAll is all or nothing");
});

test("🧩 the cut: the pieces of every puzzle cover its picture exactly, none is a sliver, and every knob stays inside the room its canvas keeps", () => {
  for (const p of P) {
    const c = L.cell(p), room = L.reach(p);
    let sum = 0;
    for (const i of all(p)) {
      const q = L.points(p, i, 12), a = area(q), m = L.centre(p, i);
      sum += a;
      assert.ok(a > 0.5 * c.w * c.h && a < 1.6 * c.w * c.h, `${p.id} piece ${i}: ${(a / (c.w * c.h)).toFixed(2)} of a cell`);
      for (const [x, y] of q) {
        assert.ok(x > -0.01 && y > -0.01 && x < L.W + 0.01 && y < L.H + 0.01, `${p.id} piece ${i} stays inside the picture`);
        assert.ok(Math.abs(x - m.x) <= c.w / 2 + room && Math.abs(y - m.y) <= c.h / 2 + room, `${p.id} piece ${i}: a knob past its room`);
      }
      const b = L.box(p, i, 0);
      assert.ok(b.w >= c.w * 0.99 && b.h >= c.h * 0.99, "its box holds its cell");
    }
    assert.ok(Math.abs(sum - L.W * L.H) < 1, `${p.id}: the pieces add up to the picture (${sum.toFixed(1)})`);
  }
});

test("🧩 neighbours fit: every seam is one curve both pieces share, with a real knob on it; the picture's edge is straight", () => {
  const key = ([x, y]) => x.toFixed(3) + "," + y.toFixed(3);
  let seams = 0, borders = 0;
  for (const p of P) {
    const pts = all(p).map((i) => new Set(L.points(p, i, 8).map(key)));
    const c = L.cell(p), T = Math.min(c.w, c.h);
    for (const i of all(p)) {
      const q = L.points(p, i, 8);
      for (const [j, side, line] of [[i + 1, "right", (L.colOf(p, i) + 1) * c.w], [i + p.cols, "below", (L.rowOf(p, i) + 1) * c.h]]) {
        const last = side === "right" ? L.colOf(p, i) === p.cols - 1 : L.rowOf(p, i) === p.rows - 1;
        const ax = side === "right" ? 0 : 1;
        if (last) {
          borders++;
          const far = Math.max(...q.map((v) => v[ax]));
          assert.ok(Math.abs(far - line) < 0.01, `${p.id} piece ${i}: a straight border`);
          continue;
        }
        const shared = [...pts[i]].filter((k) => pts[j].has(k)).map((k) => k.split(",").map(Number));
        assert.ok(shared.length >= 32, `${p.id}: ${i} and ${j} share their whole seam (${shared.length} points)`);
        const bulge = Math.max(...shared.map((v) => Math.abs(v[ax] - line)));
        assert.ok(bulge > T * 0.28, `${p.id}: a knob between ${i} and ${j} (${(bulge / T).toFixed(2)})`);
        seams++;
      }
    }
  }
  assert.ok(seams > 350 && borders > 80, `${seams} seams, ${borders} borders`);
});

test("🧩 no two seams cross: a knob never bites into another piece's knob", () => {
  const cross = (a, b, c, d) => {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < -1e-9 && o(c, d, a) * o(c, d, b) < -1e-9;
  };
  for (const p of P) for (const i of all(p)) {
    const q = L.points(p, i, 10), n = q.length;
    for (let a = 0; a < n; a++) for (let b = a + 2; b < n; b++) {
      if (a === 0 && b === n - 1) continue;
      assert.ok(!cross(q[a], q[(a + 1) % n], q[b], q[(b + 1) % n]), `${p.id} piece ${i}'s outline crosses itself`);
    }
  }
});

test("🧩 the cut never changes and the deal does: the same pieces every time, dealt in a new order each time he builds it", () => {
  for (const p of P) {
    const q = Object.assign({}, p, { id: p.id + "-copy" }); // past the cache
    assert.equal(L.seamsD(p), L.seamsD(q), p.id + ": the same cut every time");
    assert.deepEqual(L.order(p, 0), L.order(p, 0));
    if (L.count(p) > 6) assert.notDeepEqual(L.order(p, 0), L.order(p, 1), p.id + ": a new order the second time");
    for (let t = 0; t < 6; t++) {
      const o = L.order(p, t);
      assert.deepEqual([...o].sort((a, b) => a - b), all(p), p.id + ": every piece once");
      assert.ok(o.slice(0, 4).every((i) => L.isCorner(p, i)), p.id + ": the four corners come first");
      if (p.edges) {
        const e = all(p).filter((i) => L.isEdge(p, i)).length;
        assert.ok(o.slice(0, e).every((i) => L.isEdge(p, i)), p.id + ": then the border");
      }
    }
  }
  assert.notEqual(L.seamsD(P[0]), L.seamsD(Object.assign({}, P[0], { id: "x", seed: 999 })), "the seed is what cuts it");
});

test("🧩 the tray never loses a piece or shows one twice: placing, asking for more and turning the phone, in any order, on every puzzle", () => {
  let steps = 0;
  for (const p of P) for (let seed = 1; seed <= 12; seed++) {
    const r = L.rng(seed * 31), n = L.count(p);
    const start = all(p).filter(() => r() < 0.3).slice(0, n - 1);
    const g = L.deal(p, start, 7, seed);
    const check = () => {
      const seen = g.placed.concat(g.tray.filter((i) => i != null), g.pile);
      assert.deepEqual([...seen].sort((a, b) => a - b), all(p), "every piece is in exactly one place");
      if (g.pile.length) assert.ok(g.tray.every((i) => i != null), "no empty place while the pile has pieces");
    };
    check();
    while (g.placed.length < n) {
      steps++;
      assert.ok(steps < 60000, "it ends");
      const k = r(), out = g.tray.filter((i) => i != null);
      if (k < 0.2) { const before = g.tray.slice(), had = g.pile.length; assert.equal(L.more(g), had > 0); if (had) assert.notDeepEqual(g.tray, before, "more pieces really shows others"); }
      else if (k < 0.3) L.resize(g, r() < 0.5 ? 3 : 7);
      else {
        const i = out[Math.floor(r() * out.length)], at = g.tray.indexOf(i), next = g.pile.length ? g.pile[0] : null;
        assert.equal(L.put(g, i), true);
        assert.equal(g.tray[at], next, "the next piece takes the empty place, and nothing else moves");
        assert.equal(L.put(g, i), false, "a piece is placed once");
      }
      check();
    }
    assert.equal(L.more(g), false, "nothing left to show");
  }
  assert.ok(steps > 2000, steps + " steps");
});

test("🧩 asking for more shows EVERY waiting piece before any comes round again", () => {
  for (const p of P) {
    const g = L.deal(p, [], 7, 0), seen = new Set(g.tray);
    for (let k = 0; k < Math.ceil(L.count(p) / 7); k++) { L.more(g); g.tray.forEach((i) => seen.add(i)); }
    seen.delete(null);
    assert.equal(seen.size, L.count(p), p.id);
  }
});

test("🧩 the judge is forgiving and never wrong: a piece near its own place is home, over the middle of any other place it is not", () => {
  const r = L.rng(5);
  for (const p of P) {
    const c = L.cell(p);
    for (const i of all(p)) {
      const m = L.centre(p, i);
      for (const tol of [L.DROP, L.TAP]) {
        for (let k = 0; k < 6; k++) assert.ok(L.near(p, i, m.x + (r() * 2 - 1) * c.w * 0.5, m.y + (r() * 2 - 1) * c.h * 0.5, tol), "anywhere in its own cell counts");
        for (const j of all(p)) if (j !== i) { const o = L.centre(p, j); assert.ok(!L.near(p, i, o.x, o.y, tol), `${p.id}: ${i} dropped on the middle of ${j}`); }
      }
    }
  }
  assert.ok(L.DROP >= 0.55 && L.TAP >= L.DROP && L.TAP < 1);
});
