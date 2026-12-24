// POOPA — Josh's own game, tested headless (PLAN_POOPA.md). The engine is pure
// and seeded, so node plays every page of every book, a toddler's random taps
// included, in a couple of seconds.

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const D = require("../scripts/poopa-data.js");
const L = require("../scripts/poopa-logic.js");
const ART = require("../scripts/poopa-art.js");
const root = path.join(__dirname, "..");
const { BOOKS, PAGES, LOOKS, JUNK, RULES, TEETH, SAY, W, H } = D;
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const rand = (s) => () => { s = (s * 48271) % 2147483647; return s / 2147483647; };

// A child who does the next sensible thing, straight away.
function player(st, t) {
  const a = L.advice(st);
  if (a.do === "spit" && t % 20 === 0) L.spit(st);
  if (a.do === "brush" && t % 30 === 0) L.startBrush(st);
  if (a.do === "rub" && t % 12 === 0) L.dabNext(st);
  const j = a.do === "eat" && st.J.find((q) => q.id === a.id);
  return j ? { x: j.x, y: j.y } : null;
}
function play(book, page, seed, o) {
  const st = (o && o.st) || L.create(book, page, seed, { dirt: (o && o.dirt) || 0 });
  const ev = [];
  for (let t = 0; t < 60 * 400; t++) {
    const p = player(st, t);
    L.step(st, p);
    if (o && o.each) o.each(st, t);
    for (const e of L.take(st)) { ev.push(e); if (e.t === "full" || e.t === "finish") return { st, ev, s: t / 60 }; }
  }
  return { st, ev, s: null };
}
const count = (ev, t) => ev.filter((e) => e.t === t).length;

test("the books: as you play it gets harder, every page, and each book brings one new thing with its own picture", () => {
  assert.equal(BOOKS.length, 8);
  assert.deepEqual(PAGES.map((p) => p.id), ["1", "2", "3", "back"], "his pages: 1, 2, 3 (the bang is page 4) and the back page");
  const total = BOOKS.map((b) => b.need.reduce((a, n) => a + n, 0));
  for (let i = 0; i < BOOKS.length; i++) {
    const b = BOOKS[i], p = BOOKS[i - 1];
    assert.equal(b.need.length, PAGES.length);
    assert.ok(ART[b.pic], `book ${i + 1}'s cover picture ${b.pic}`);
    assert.ok(b.news.length > 10);
    if (!p) continue;
    assert.ok(total[i] >= total[i - 1], `book ${i + 1} is no shorter`);
    for (const k of ["lids", "hop", "roll", "float", "dance", "kick", "run"]) assert.ok(b[k] >= p[k], `book ${i + 1}: ${k} never gets easier`);
    for (const k of ["brush", "dash"]) assert.ok(b[k] <= p[k], `book ${i + 1}: ${k} never gets easier`);
    const harder = ["lids", "hop", "roll", "float", "dance", "kick", "run", "brush", "dash"].some((k) => b[k] !== p[k]);
    assert.ok(harder, `book ${i + 1} is really harder than the one before`);
  }
  assert.equal(new Set(BOOKS.map((b) => b.pic)).size, 8, "eight different covers");
  assert.ok(total[7] > total[0], "the last book is longer than the first");
});

test("his story: tiny, then a little bigger, then HUGE — and after the bang even smaller than before, then bigger than ever", () => {
  for (let i = 0; i < PAGES.length; i++) assert.ok(PAGES[i].h[1] > PAGES[i].h[0] * 1.5, `he grows on page ${PAGES[i].id}`);
  for (let i = 1; i < 3; i++) assert.ok(PAGES[i].h[0] >= PAGES[i - 1].h[1], `page ${i + 1} starts where he left off`);
  assert.ok(PAGES[3].h[0] < PAGES[0].h[0], "even smaller than before");
  assert.ok(PAGES[3].h[1] >= PAGES[2].h[1], "Super Poopa is the biggest of all");
  assert.ok(PAGES[2].h[1] > H * 0.75, "HUGE fills the page");
  assert.deepEqual(PAGES.map((p) => !!p.bang), [false, false, true, true], "he explodes twice");
  const { ev, st } = play(1, 3, 5);
  assert.deepEqual(ev.filter((e) => e.t === "look").map((e) => e.look), ["b2", "b3", "super"], "the back page's own drawings, in his order");
  const order = ev.map((e) => e.t).filter((t) => ["last", "lastbite", "bang", "pyramid", "finish"].includes(t));
  assert.deepEqual(order, ["last", "lastbite", "bang", "pyramid", "finish"], "one more bite, BOOM, and he turns into a pyramid");
  assert.ok(st.over);
});

test("page 1: three friends, and he spits out one more — the page waits for the fourth", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const r = play(1, 0, seed);
    assert.equal(count(r.ev, "born"), 1, "exactly one more friend");
    assert.equal(r.st.F.length, 4);
    assert.deepEqual(r.st.F.map((f) => f.kind), ["f1", "f2", "f3", "kid"]);
  }
  // …even for a child who eats it all and never spits
  const st = L.create(1, 0, 3);
  for (let t = 0; t < 60 * 60; t++) {
    const js = L.edible(st)[0];
    L.step(st, js ? { x: js.x, y: js.y } : null);
    if (st.eaten >= st.need) break;
  }
  assert.ok(st.eaten >= st.need, "he can eat it all first");
  assert.equal(st.phase, "play", "but the page waits");
  assert.equal(L.advice(st).do, "spit", "and SPIT is what glows");
  assert.ok(L.spit(st));
  for (let t = 0; t < 120 && st.phase === "play"; t++) L.step(st, null);
  assert.equal(st.phase, "full", "one spit, and the page turns");
  for (const page of [1, 2, 3]) assert.equal(L.create(1, page, 1).F.length, 4, "all four friends are there from then on");
});

test("only Poopa eats, so only Poopa grows: the friends play for five minutes and nothing is eaten", () => {
  for (const book of [1, 8]) for (let page = 0; page < 4; page++) {
    const st = L.create(book, page, 11);
    st.P.x = 50; st.P.y = 118;
    const h = st.P.h;
    let ate = 0, played = 0;
    for (let t = 0; t < 60 * 300; t++) {
      st.J = st.J.filter((j) => !L.touches(st, j.x, j.y, RULES.reach + 9)); // nothing near him: only the friends could take it
      const before = new Set(st.J.map((j) => j.id));
      L.step(st, null);
      for (const e of L.take(st)) { if (e.t === "bite") ate++; if (e.t === "boing" || e.t === "kick") played++; }
      for (const j of before) if (!st.J.some((q) => q.id === j)) ate++;
    }
    assert.equal(ate, 0, `book ${book} page ${page}: a friend never eats`);
    assert.equal(st.P.h, h, "and he did not grow");
    assert.ok(played > 10, `but they do play (${played} times)`);
  }
});

test("every page of every book can be finished, on every seed, and it takes a while but never long", () => {
  const secs = [];
  for (let book = 1; book <= BOOKS.length; book++) {
    let sum = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let dirt = 0;
      for (let page = 0; page < PAGES.length; page++) {
        const r = play(book, page, seed * 131 + page, { dirt });
        assert.ok(r.s != null, `book ${book} page ${page} seed ${seed} stuck: ${r.st.phase} ${r.st.eaten}/${r.st.need}`);
        assert.equal(count(r.ev, "bite"), BOOKS[book - 1].need[page], "he ate exactly what the page asks for");
        dirt = r.st.dirt;
        sum += r.s;
      }
    }
    secs.push(sum / 10);
  }
  // the quickest child there could be still plays about a minute
  assert.ok(secs[0] > 45 && secs[0] < 120, `book 1 takes the quickest player ${secs[0].toFixed(0)}s`);
  assert.ok(secs[7] > secs[0] * 1.35, `the last book takes longer (${secs.map((s) => s.toFixed(0)).join(" ")})`);
});

test("he is never stuck: whatever is on the page, there is always one thing he can do, and it can really be done", () => {
  for (const book of [1, 4, 8]) for (let page = 0; page < 4; page++) {
    let idle = 0, worst = 0;
    play(book, page, 77 + page, {
      each(st) {
        const a = L.advice(st);
        if (a.do === "eat") assert.ok(st.J.some((j) => j.id === a.id && !j.eat), "the junk it points at is there");
        if (a.do === "spit") assert.ok(!st.born || st.C.some((c) => !c.open), "there is something to spit at");
        if (a.do === "brush") assert.ok(L.canBrush(st));
        if (a.do === "watch" && st.phase === "play") { idle++; worst = Math.max(worst, idle); } else idle = 0;
      },
    });
    assert.ok(worst < 60 * 3.2, `never more than a moment with nothing to do (book ${book} page ${page}: ${(worst / 60).toFixed(1)}s)`);
  }
});

test("a toddler mashing everything breaks nothing, and the page can still be finished afterwards", () => {
  for (let seed = 1; seed <= 24; seed++) {
    const r = rand(seed * 991), book = 1 + (seed % 8), page = seed % 4;
    const st = L.create(book, page, seed);
    let p = null, done = false;
    for (let t = 0; t < 60 * 90 && !done; t++) {
      if (r() < 0.05) p = r() < 0.2 ? null : { x: r() * 160 - 30, y: r() * 200 - 30 };
      if (r() < 0.06) L.spit(st);
      if (r() < 0.02) L.startBrush(st);
      if (r() < 0.05) L.poke(st);
      if (r() < 0.2) L.rub(st, r() * 100, r() * 140, r() * 100, r() * 140);
      if (r() < 0.05) L.dab(st, r() * 100, r() * 140);
      L.step(st, p);
      for (const e of L.take(st)) if (e.t === "full" || e.t === "finish") done = true;
      const P = st.P;
      for (const v of [P.x, P.y, P.h, P.vx, P.vy, st.dirt, st.clock]) assert.ok(Number.isFinite(v), `seed ${seed}: a number went bad`);
      assert.ok(P.x > 0 && P.x < W && P.y > 0 && P.y < H, "he stays on the page");
      for (const o of [...st.J.filter((j) => !j.eat), ...st.F]) assert.ok(o.x > -1 && o.x < W + 1 && o.y > -1 && o.y < H + 1, `seed ${seed}: something left the page`);
      assert.ok(st.J.length <= 14, "the page never fills up with junk");
      assert.ok(st.F.length <= 4, "never more than his four friends");
    }
    if (!done) assert.ok(play(book, page, seed, { st }).s != null, `seed ${seed}: it can still be finished`);
  }
});

test("yucky teeth are no loss: he cannot chomp, the junk bounces off and stays, and brushing puts it right", () => {
  const st = L.create(1, 1, 4, { dirt: 1 });
  assert.ok(st.yucky);
  assert.equal(L.advice(st).do, "brush");
  const n = st.J.length;
  let yuck = 0;
  for (let t = 0; t < 600; t++) { const j = st.J[0]; L.step(st, { x: j.x, y: j.y }); for (const e of L.take(st)) { assert.notEqual(e.t, "bite"); if (e.t === "yuck") yuck++; } }
  assert.ok(yuck >= 2, "it bounces off his nose");
  assert.equal(st.J.length, n, "nothing is lost");
  assert.ok(L.startBrush(st));
  assert.equal(st.phase, "brush");
  assert.equal(st.teeth.length, TEETH.length);
  for (let i = 0; i < 60 && st.phase === "brush" && st.clock >= 0; i++) L.dabNext(st);
  assert.ok(L.take(st).some((e) => e.t === "clean"));
  assert.ok(!st.yucky && st.dirt === 0);
  for (let t = 0; t < 90 && st.phase === "brush"; t++) L.step(st, null);
  assert.equal(st.phase, "play");
  let bit = false;
  for (let t = 0; t < 600 && !bit; t++) { const j = L.edible(st)[0]; L.step(st, j ? { x: j.x, y: j.y } : null); bit = L.take(st).some((e) => e.t === "bite"); }
  assert.ok(bit, "and he chomps again");
  // clean teeth do not need brushing
  assert.equal(L.startBrush(L.create(1, 0, 1)), false);
});

test("brushing: rubbing cleans the tooth under the brush, a little at a time, and only that one", () => {
  const fresh = () => { const st = L.create(1, 1, 9, { dirt: 1 }); L.startBrush(st); L.take(st); return st; };
  for (let i = 0; i < TEETH.length; i++) {
    const st = fresh(), q = TEETH[i];
    let n = 0;
    while (!st.teeth[i].done && n < 60) { const s = n % 2 ? 1 : -1; L.rub(st, q.x - 6 * s, q.y, q.x + 6 * s, q.y); n++; }
    assert.ok(st.teeth[i].done, `tooth ${i} comes clean`);
    assert.ok(n >= 2 && n <= 5, `tooth ${i}: a few rubs, not one and not twenty (${n})`);
    const far = TEETH.map((t, k) => [k, Math.hypot(t.x - q.x, t.y - q.y)]).filter(([, d]) => d > RULES.rubR + 8);
    for (const [k] of far) assert.equal(st.teeth[k].done, false, `tooth ${k} is far away and still yucky`);
  }
  const st = fresh();
  const before = st.teeth.map((t) => t.d);
  L.rub(st, 50, 70, 60, 72); L.rub(st, 50, 70, 50, 70);
  assert.deepEqual(st.teeth.map((t) => t.d), before, "rubbing his tongue cleans no tooth, and holding still cleans nothing");
  // no tooth sits where a brush cannot tell it from its neighbour, or off the mouth
  for (const t of TEETH) assert.ok(t.x > 12 && t.x < 88 && t.y > 12 && t.y < D.MOUTH_H - 12);
  // a tap on a tooth counts: nobody has to be able to drag
  let taps = 0;
  while (st.teeth.some((t) => !t.done) && taps < 60) { const k = st.teeth.findIndex((t) => !t.done); assert.ok(L.dab(st, TEETH[k].x + 4, TEETH[k].y - 4)); taps++; }
  assert.ok(taps <= TEETH.length * 3, `all clean in ${taps} taps`);
  assert.equal(L.dab(fresh(), 50, 70), false, "a tap on his tongue is no tooth");
});

test("SPIT: at the nearest shut can, as many spits as the book says, and out tumbles more junk — inside the page", () => {
  for (let book = 1; book <= 8; book++) for (let seed = 1; seed <= 6; seed++) {
    const st = L.create(book, 2, seed);
    const m = L.mouthAt(st), near = st.C.slice().sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
    let spits = 0;
    for (let t = 0; t < 900 && !near.open; t++) {
      if (!st.S.length && L.spit(st)) { spits++; assert.equal(st.S[0].can, near.id, "it goes to the nearest one"); }
      L.step(st, null);
    }
    assert.ok(near.open, "the lid comes off");
    assert.equal(spits, BOOKS[book - 1].lids, `book ${book}: ${BOOKS[book - 1].lids} spit(s)`);
    L.take(st);
    let ate = 0;                            // he may be lying where some of it lands
    const had = st.J.length;
    for (let t = 0; t < 150; t++) { L.step(st, null); ate += L.take(st).filter((e) => e.t === "bite").length; }
    assert.ok(had >= 3 && st.J.length + ate >= 3, `more junk (${had}, then ${st.J.length} and ${ate} eaten)`);
    for (const j of st.J) assert.ok(Math.hypot(j.x - L.CX, j.y - L.CY) <= L.rim(Math.atan2(j.y - L.CY, j.x - L.CX)) + 0.5, "all of it inside the rim");
  }
  // two spits cannot leave his mouth at once: a hammering finger is fine
  const st = L.create(2, 1, 3);
  assert.equal(L.spit(st), true);
  assert.equal(L.spit(st), false);
  // with every can open it goes to a friend, who only laughs
  st.S = []; st.wait = 0; st.C.forEach((c) => { c.open = true; });
  const got = [];
  for (let t = 0; t < 60 * 20 && !got.some((e) => e.t === "splat" && e.friend); t++) { L.spit(st); st.C.forEach((c) => { c.t = 0; }); L.step(st, null); got.push(...L.take(st)); }
  assert.ok(got.some((e) => e.t === "splat" && e.friend), "splat! a friend");
  assert.equal(st.F.length, 4);
});

test("all the junk can be reached, wherever it lies and however big he is", () => {
  for (let page = 0; page < 4; page++) for (const f of [0, 0.5, 0.95]) for (let k = 0; k < 24; k++) {
    const st = L.create(1, page, 5);
    st.C = []; st.F = []; st.next = 1e9; st.eaten = Math.floor(st.need * f);
    st.P.h = PAGES[page].h[0] + (PAGES[page].h[1] - PAGES[page].h[0]) * f; st.P.look = L.looksAt(page, f);
    const j = Object.assign({}, st.J[0], L.at((k / 24) * Math.PI * 2, 0.93), { vx: 0, vy: 0, z: 0, vz: 0, hops: 0 });
    L.hold(j, 7);
    st.J = [j];
    const n = st.eaten;
    let ok = false;
    for (let t = 0; t < 240 && !ok; t++) { L.step(st, { x: j.x, y: j.y }); ok = st.eaten > n; }
    assert.ok(ok, `page ${page}, ${Math.round(st.P.h)} tall: junk at ${Math.round(j.x)},${Math.round(j.y)} is out of reach`);
  }
});

test("junk that gets away gets tired: a sock hops off a few times, and then he has it", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const st = L.create(7, 0, seed);
    st.F = []; st.next = 1e9;
    st.J = [Object.assign({}, st.J[0], { k: "sock", x: 60, y: 60, vx: 0, vy: 0, z: 0, vz: 0, hops: 1 + (seed % 2), wait: 0, rx: null, f: null })];
    const id = st.J[0].id;
    let hops = 0, ate = false;
    for (let t = 0; t < 60 * 20 && !ate; t++) { const j = st.J.find((q) => q.id === id); L.step(st, j ? { x: j.x, y: j.y } : null); for (const e of L.take(st)) { if (e.t === "hop") hops++; } ate = !st.J.some((q) => q.id === id); }
    assert.ok(ate, `seed ${seed}: caught in the end`);
    assert.ok(hops >= 1 && hops <= 1 + (seed % 2), `seed ${seed}: it has ${1 + (seed % 2)} hop(s) in it, and hopped ${hops}`);
  }
});

test("a friend bumping into him bounces him, less the bigger he is, and takes nothing away", () => {
  const push = (page) => {
    const st = L.create(1, page, 2);
    st.next = 1e9; st.J = [];
    const f = st.F[0];
    f.mode = "dash"; f.t = 0; f.x = st.P.x - 60; f.y = st.P.y;
    const x = st.P.x, y = st.P.y;
    let hit = false, far = 0;
    for (let t = 0; t < 400; t++) { st.J = []; L.step(st, null); if (L.take(st).some((e) => e.t === "boing")) hit = true; if (hit) far = Math.max(far, Math.hypot(st.P.x - x, st.P.y - y)); }
    assert.ok(hit, "boing");
    assert.equal(st.eaten, 0); assert.equal(st.dirt, 0);
    return far;
  };
  const a = push(0), b = push(2);
  assert.ok(a > 4, `tiny Poopa is bounced ${a.toFixed(1)}`);
  assert.ok(b < a / 2, `HUGE Poopa hardly moves (${b.toFixed(1)})`);
});

test("the last bite: one cookie comes down, he wobbles, and BOOM — sooner if he is poked, by itself if he is not", () => {
  const toWobble = () => { const st = L.create(1, 2, 8); for (let t = 0; t < 60 * 200 && st.phase !== "wobble"; t++) L.step(st, player(st, t)); L.take(st); assert.equal(st.phase, "wobble"); return st; };
  const time = (st, every) => { let t = 0; while (st.phase === "wobble" && t < 60 * 20) { if (every && t % every === 0) L.poke(st); L.step(st, null); t++; } return t / 60; };
  const alone = time(toWobble()), poked = time(toWobble(), 15);
  assert.ok(Math.abs(alone - RULES.wobble) < 0.1, `by itself after ${alone.toFixed(1)}s`);
  assert.ok(poked < alone / 2, `poked, after ${poked.toFixed(1)}s`);
  assert.equal(L.poke(L.create(1, 0, 1)), false, "poking him any other time does nothing");
  // yucky teeth never keep him from the last cookie
  const st = L.create(1, 2, 8);
  st.eaten = st.need - 1;
  for (let t = 0; t < 60 * 60 && st.phase === "play"; t++) L.step(st, player(st, t));
  st.yucky = true; st.dirt = 1;
  for (let t = 0; t < 60 * 20 && st.phase === "last"; t++) L.step(st, player(st, t));
  assert.equal(st.phase, "wobble");
});

test("the rim is his own line, and nothing gets past it", () => {
  for (const [x, y] of D.OVAL) {
    assert.ok(Math.abs(Math.hypot(x - L.CX, y - L.CY) - L.rim(Math.atan2(y - L.CY, x - L.CX))) < 0.6, "the rim passes through every point he drew");
    assert.ok(x > 1 && x < W - 1 && y > 1 && y < H - 1);
  }
  for (let i = 0; i < 360; i++) { const o = { x: L.CX + Math.cos(i) * 200, y: L.CY + Math.sin(i) * 200 }; assert.ok(L.hold(o, 7)); assert.ok(!L.hold(o, 6.9), "held once is held"); }
  const inside = { x: L.CX, y: L.CY }; assert.equal(L.hold(inside, 7), false); assert.deepEqual(inside, { x: L.CX, y: L.CY });
});

test("the same seed and the same finger make the same page", () => {
  const run = (seed) => { const st = L.create(6, 2, seed); for (let t = 0; t < 3000; t++) L.step(st, player(st, t)); return JSON.stringify(st); };
  assert.equal(run(9), run(9));
  assert.notEqual(run(9), run(10));
  assert.ok(!/Math\.random|Date\.now|performance/.test(read("scripts/poopa-logic.js").replace(/\/\/.*$/gm, "")), "no clock and no dice of its own");
});

test("his pictures: every one the game asks for is there, inside its sheet, and stored for the car", () => {
  const size = {};
  for (const n of ["small", "text", "big"]) {
    const b = fs.readFileSync(path.join(root, "assets/poopa/" + n + ".webp"));
    assert.equal(b.toString("latin1", 0, 4) + b.toString("latin1", 8, 12), "RIFFWEBP");
    assert.equal(b.toString("latin1", 12, 16), "VP8X", "with a see-through background");
    size[n] = [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    assert.ok(b.length < 1e6, `${n}.webp is ${Math.round(b.length / 1024)}KB`);
    assert.ok(require("../scripts/pics.js")["assets/poopa/" + n + ".webp"], "the phone stores it");
  }
  for (const [k, [n, x, y, w, h]] of Object.entries(ART)) assert.ok(x >= 0 && y >= 0 && w > 8 && h > 8 && x + w <= size[n][0] && y + h <= size[n][1], `${k} is inside ${n}.webp`);
  for (const [k, l] of Object.entries(LOOKS)) assert.ok(Math.abs(l.ar - ART[k][3] / ART[k][4]) < 0.012, `${k}: the engine knows its shape (${l.ar} against ${(ART[k][3] / ART[k][4]).toFixed(4)})`);
  const want = [...Object.keys(LOOKS), ...Object.keys(JUNK), ...BOOKS.map((b, i) => "n" + (i + 1)), "f1", "f2", "f3", "kid", "bin", "lid", "glob", "splat", "burst", "boom", "pyramid", "cookie", "spark", "bubble", "tooth", "toothbrush", "gunk1", "gunk2", "gunk3", "mouth", "eye1", "eye2", "hach1", "hach2", "title"];
  // …and every picture the drawing code names
  const src = read("scripts/poopa-render.js") + read("scripts/poopa-main.js");
  for (const m of src.matchAll(/(?:put|pic|flip|one)\("([a-z]\w+)"(?! \+)/g)) want.push(m[1]);
  for (const m of src.matchAll(/"([tc][A-Z][A-Z0-9]+)"/g)) want.push(m[1]);
  assert.ok(want.length > 70);
  for (const k of want) assert.ok(ART[k], `${k} was cut out`);
  // every letter of every word it writes is one of his
  for (const m of src.matchAll(/(?:text: |word\(x, |wordPic\()"([^"]+)"/g)) for (const c of m[1].replace(/ /g, "")) assert.ok(ART["L" + c] || c === "1", `his letter ${c} (in ${m[1]})`);
});

test("the credits are his page, first name only: AUTHOR IS JOSH, ILLUSTRATOR IS JOSH", () => {
  assert.equal(SAY.credits, "Author is Josh. Illustrator is Josh.");
  const main = read("scripts/poopa-main.js");
  assert.match(main, /\[\["cAUTHOR", "cIS", "cJOSH"\], \["cILL", "cIS2", "cJOSH2"\]\]/);
  // the last word on each line of that page is not his to put on the internet:
  // four letters wide is JOSH, any wider is more than that
  for (const [k, most] of [["cJOSH", 3.4], ["cJOSH2", 2.3]]) assert.ok(ART[k][3] / ART[k][4] < most, `${k} is just the first name (${(ART[k][3] / ART[k][4]).toFixed(2)} wide for its height)`);
  assert.deepEqual(Object.keys(ART).filter((k) => /^c[A-Z]/.test(k)).sort(), ["cAUTHOR", "cILL", "cIS", "cIS2", "cJOSH", "cJOSH2"], "and nothing else from that page is cut out");
  assert.ok(!fs.readdirSync(path.join(root, "assets/poopa")).some((f) => /jpe?g|photo/i.test(f)), "no photograph of a page is in the repo");
});

test("what it says: plain words a voice can read, and the story in his own words", () => {
  const lines = [...Object.values(SAY).map((s) => (typeof s === "function" ? s(3) : s)), ...BOOKS.map((b) => b.news), SAY.done(1)];
  for (const l of lines) assert.match(l, /^[A-Z][A-Za-z ,.!']*[0-9]?[A-Za-z ,.!']*$/, `"${l}" reads aloud`);
  assert.match(SAY.p1, /so tiny/);
  assert.match(SAY.p2, /a little bigger/);
  assert.match(SAY.p3, /eyes got bigger, and his smile/);
  assert.match(SAY.back, /even smaller than before/);
  assert.match(SAY.pyramid, /turned into a pyramid/);
  assert.equal(BOOKS[0].news, "Poopa is a very simple game. As you play, it gets harder!");
});
