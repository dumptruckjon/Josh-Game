// 🧩 Puzzle World — browser tests (Chromium; mobile.test.js runs the layout on
// the iPhone 17 Pro and on real WebKit in CI). Pieces are dragged and placed
// with REAL touches at screen coordinates (CDP), because a drop is judged by
// where the piece is on the screen. window.__JIG only says WHERE things are.

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser, decodePng, fingers } = require("./helpers");

let server, browser, context, page, cdp, baseURL;
const pageErrors = [];

before(async () => {
  ({ server, baseURL } = await startServer());
  browser = await launchBrowser();
  context = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.addInitScript(() => { window.__said = []; window.__tones = []; });
  await page.goto(baseURL, { waitUntil: "load" });
  cdp = await fingers(context, page);
});
after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

const wait = (ms) => page.waitForTimeout(ms);
const state = () => page.evaluate(() => window.__JIG.state());
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("josh-jig-v1") || "null"));
const spot = (i) => page.evaluate((k) => window.__JIG.spot(k), i);
const slot = (i) => page.evaluate((k) => window.__JIG.slot(k), i);
const count = (id) => page.evaluate((k) => { const p = JigData.PUZZLES.find((q) => q.id === k); return p.cols * p.rows; }, id);
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((p, k) => ({ x: p.x, y: p.y, id: p.id == null ? k : p.id })) });
async function tap(p) { await touch("touchStart", [p]); await touch("touchEnd", []); }
async function drag(from, to, steps) {
  const n = steps || 6;
  await touch("touchStart", [from]);
  for (let k = 1; k <= n; k++) await touch("touchMove", [{ x: from.x + ((to.x - from.x) * k) / n, y: from.y + ((to.y - from.y) * k) / n }]);
  await touch("touchEnd", []);
}
async function go(hash, sel) {
  await page.evaluate(() => { location.hash = "#__renav"; });
  await wait(30);
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.locator(sel).waitFor({ state: "visible", timeout: 8000 });
}
// Open a puzzle as his finger would find it: past the demo and the echo.
async function open(id, opts) {
  await page.evaluate(([k, o]) => {
    const s = { v: 1, demo: !o.demo, stars: o.stars || {}, runs: o.runs || {}, last: k };
    localStorage.removeItem("josh-jig-v1");
    window.__JIG.reset();
    localStorage.setItem("josh-jig-v1", JSON.stringify(Object.assign({ gen: Date.now() + 5000 }, s)));
  }, [id, opts || {}]);
  await go("#jig-home", "#screen-jig-home");
  await page.evaluate((k) => { location.hash = "#jig-play"; window.__JIG.start(k); }, id);
  await page.locator("#screen-jig-play").waitFor({ state: "visible" });
  await page.waitForFunction((k) => { const s = window.__JIG.state(); return s && s.id === k && s.ready; }, id);
  await wait(420);
}
const firstPiece = async () => (await state()).tray.find((i) => i != null);
// Every remaining piece, by the keyboard's two presses, asking for more never needed.
const finishAllBut = (left) => page.evaluate((n) => {
  for (let guard = 0; guard < 200; guard++) {
    const s = window.__JIG.state();
    const rest = s.tray.filter((i) => i != null).length + s.pile.length;
    if (rest <= n) return rest;
    const b = document.querySelector('.jig-slot[data-piece="' + s.tray.find((i) => i != null) + '"]');
    b.click(); b.click();
  }
  throw new Error("never finished");
}, left);

test("the front door's Puzzles door opens the shelf: ten boxes that say their name and size, the first one breathing, and 🚪 comes back", async () => {
  await page.evaluate(() => { window.__JIG.reset(); location.hash = ""; });
  await page.locator("#screen-start").waitFor({ state: "visible" });
  assert.equal(await page.locator("#start-jig .start-tile__art svg path").count(), 4, "the door wears four toy pieces");
  await wait(400);
  await page.locator("#start-jig").click();
  await page.locator("#screen-jig-home").waitFor({ state: "visible" });
  assert.ok(await page.evaluate(() => document.body.classList.contains("jig-mode")));
  const cards = await page.evaluate(() => [...document.querySelectorAll(".jig-card")].map((c) => ({ id: c.dataset.puzzle, label: c.getAttribute("aria-label"), n: c.querySelector(".jig-card__n").textContent, next: c.classList.contains("jig-card--next") })));
  assert.equal(cards.length, 10);
  assert.deepEqual(cards.map((c) => Number(c.n.replace(/\D+/g, ""))), [6, 9, 12, 16, 20, 24, 30, 35, 42, 48]);
  for (const c of cards) assert.match(c.label, new RegExp("^[A-Z][a-z ]+, " + Number(c.n.replace(/\D+/g, "")) + " pieces$"), "a box says its name and its size: " + c.label);
  assert.deepEqual(cards.filter((c) => c.next).map((c) => c.id), ["puppy"], "one box is suggested");
  await page.waitForFunction(() => [...document.querySelectorAll(".jig-card img")].every((i) => i.complete && i.naturalWidth === 360));
  await wait(400);
  await page.locator(".jig-exit").click();
  await page.locator("#screen-start").waitFor({ state: "visible" });
  assert.ok(!(await page.evaluate(() => document.body.classList.contains("jig-mode"))), "the theme goes with it");
});

test("he builds a whole puzzle by DRAGGING: every piece rides above his finger and locks into its place, the seams melt, one party, one ⭐", async () => {
  await open("puppy");
  const n = await count("puppy");
  for (let k = 0; k < n; k++) {
    const i = await firstPiece(), from = await slot(i), to = await spot(i), lift = await page.evaluate(() => window.__JIG.lift);
    await touch("touchStart", [from]);
    await touch("touchMove", [{ x: from.x + 4, y: from.y - 40 }]);
    if (k === 0) {
      const fly = await page.locator(".jig-fly").boundingBox();
      assert.ok(Math.abs(fly.y + fly.height / 2 - (from.y - 40 - lift)) < 2, "the piece rides above the finger, where he can see it");
      const c = await page.locator(".jig-board").boundingBox();
      assert.ok(fly.width > c.width / 2, "at the size it has on the board");
    }
    // the piece over its place: the finger is a little below it
    await touch("touchMove", [{ x: to.x + 6, y: to.y + lift - 8 }]);
    await touch("touchEnd", []);
    await wait(420);
    const s = await state();
    assert.equal(s.placed.length, k + 1, "piece " + i + " is home");
    if (k < n - 1) assert.deepEqual((await saved()).runs.puppy, s.placed, "and saved at once");
  }
  const s = await state();
  assert.equal(s.won, true);
  assert.equal(await page.locator(".jig-party").isVisible(), true);
  assert.equal(await page.locator(".jig-tray").isVisible(), false, "the tray makes room for the party");
  assert.equal(await page.locator(".jig-fly").count(), 0, "nothing left in the air");
  const sv = await saved();
  assert.deepEqual([sv.stars.puppy, sv.runs.puppy], [1, undefined]);
  await page.locator(".jig-back").click();
  await page.locator("#screen-jig-home").waitFor({ state: "visible" });
  const c = page.locator('.jig-card[data-puzzle="puppy"]');
  assert.equal(await c.locator(".jig-card__star").textContent(), "⭐");
  assert.match(await c.getAttribute("aria-label"), /, finished$/);
  assert.equal(await page.locator(".jig-card--next").getAttribute("data-puzzle"), "truck", "the next box is suggested");
});

test("…or by TAPPING: a tap picks a piece up, a tap near its place puts it down, and ▶ opens the next puzzle", async () => {
  await open("truck", { stars: { puppy: 1 } });
  const n = await count("truck");
  for (let k = 0; k < n; k++) {
    const i = await firstPiece();
    await tap(await slot(i));
    assert.equal((await state()).sel, i, "picked up");
    assert.equal(await page.locator(".jig-slot--sel").count(), 1);
    assert.equal(await page.locator(".jig-slot--sel").getAttribute("aria-pressed"), "true");
    const b = await page.locator(".jig-board").boundingBox(), to = await spot(i);
    // half a cell out: a small finger's aim
    await tap({ x: to.x + b.width / 3 * 0.45 * (k % 2 ? 1 : -1), y: to.y + b.height / 3 * 0.4 * (k % 3 ? 1 : -1) });
    await wait(400);
    assert.equal((await state()).placed.length, k + 1);
    assert.equal((await state()).sel, null, "his hand is empty again");
  }
  assert.equal((await state()).won, true);
  assert.equal(await page.locator(".jig-next").getAttribute("aria-label"), "Next puzzle: rocket", "▶ is the first puzzle he has not built");
  await wait(400);
  await page.locator(".jig-next").click();
  await page.waitForFunction(() => { const s = window.__JIG.state(); return s && s.id === "rocket" && s.ready; });
  assert.equal(await page.locator(".jig-party").isVisible(), false);
  assert.equal(await page.locator(".jig-tray").isVisible(), true);
});

test("a wrong spot costs nothing: the piece flies home and stays in his hand, nothing is placed, and after three tries its own spot glows", async () => {
  await open("dino");
  const i = await firstPiece(), lift = await page.evaluate(() => window.__JIG.lift);
  const wrong = await page.evaluate((k) => { const p = JigData.PUZZLES.find((q) => q.id === "dino"); const n = p.cols * p.rows; const a = window.__JIG.spot(k); let best = null; for (let j = 0; j < n; j++) { const b = window.__JIG.spot(j), d = Math.hypot(a.x - b.x, a.y - b.y); if (!best || d > best.d) best = { d, x: b.x, y: b.y }; } return best; }, i);
  await drag(await slot(i), { x: wrong.x, y: wrong.y + lift });
  await wait(700);
  let s = await state();
  assert.deepEqual([s.placed.length, s.sel, s.miss[i]], [0, i, 1], "back in the tray, still picked up, one try");
  assert.equal(await page.locator(".jig-fly").count(), 0);
  assert.equal(await page.locator(".jig-slot--out").count(), 0, "it is back in its place");
  for (let k = 2; k <= 3; k++) { await tap(wrong); await wait(420); assert.equal((await state()).miss[i], k); assert.equal(await page.evaluate(() => window.__JIG.glows()), k === 3 ? 1 : 0, "the spot glows on the third try, not before"); }
  // the glow is on the piece's OWN spot, and that is where it goes
  const g = await page.locator(".jig-glow").boundingBox(), to = await spot(i);
  assert.ok(to.x > g.x && to.x < g.x + g.width && to.y > g.y && to.y < g.y + g.height);
  await tap(to);
  await wait(400);
  s = await state();
  assert.deepEqual([s.placed, await page.evaluate(() => window.__JIG.glows())], [[i], 0]);
  // let go over the tray: he changed his mind, that is no try at all
  const j = await firstPiece(), from = await slot(j);
  await drag(from, { x: from.x + 90, y: from.y + 20 });
  await wait(450);
  s = await state();
  assert.deepEqual([s.sel, s.miss[j] || 0, s.placed.length], [null, 0, 1]);
});

test("a tap on the board with nothing in his hand moves nothing: the pieces wave and the voice asks him to pick one", async () => {
  await open("dino");
  await page.evaluate(() => { localStorage.setItem("josh-muted", "0"); });
  const b = await page.locator(".jig-board").boundingBox();
  await tap({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  assert.ok(await page.locator(".jig-tray--here").count(), "the tray waves");
  await wait(900);
  assert.equal(await page.locator(".jig-tray--here").count(), 0);
  assert.equal((await state()).placed.length, 0);
});

test("the hammer: a double tap on a piece keeps it, on its spot places it once and picks nothing new up, on the pile turns it over once, on a box opens it and nothing else", async () => {
  await open("sea");
  const twice = async (p) => { await tap(p); await wait(110); await tap(p); };
  const i = await firstPiece();
  await twice(await slot(i));
  assert.equal((await state()).sel, i, "still in his hand");
  await wait(400);
  await twice(await spot(i));
  await wait(420);
  let s = await state();
  assert.deepEqual([s.placed, s.sel, Object.values(s.miss).reduce((a, b) => a + b, 0)], [[i], null, 0]);
  assert.equal(await page.locator(".jig-tray--here").count(), 0, "the echo is not a tap with an empty hand");
  // a doubled tap on one wrong spot is one try
  const j = await firstPiece();
  await tap(await slot(j));
  await wait(400);
  const far = await page.evaluate((k) => { const a = window.__JIG.spot(k); let best = null; for (let q = 0; q < 20; q++) { const b = window.__JIG.spot(q), d = Math.hypot(a.x - b.x, a.y - b.y); if (!best || d > best.d) best = { d, x: b.x, y: b.y }; } return best; }, j);
  await twice(far);
  await wait(400);
  assert.equal((await state()).miss[j], 1);
  // the pile
  s = await state();
  const pb = await page.locator(".jig-pile").boundingBox();
  await twice({ x: pb.x + pb.width / 2, y: pb.y + pb.height / 2 });
  await wait(100);
  const t = await state();
  assert.deepEqual(t.tray, s.pile.slice(0, 7), "the next seven, not the seven after them");
  assert.equal(t.sel, null);
  // a box on the shelf: its second tap lands on the screen that just opened
  await go("#jig-home", "#screen-jig-home");
  await wait(400);
  const c = await page.locator('.jig-card[data-puzzle="truck"]').boundingBox();
  const at = { x: c.x + c.width / 2, y: Math.min(700, c.y + c.height - 10) };
  await tap(at); await wait(90); await tap(at);
  await page.waitForFunction(() => { const q = window.__JIG.state(); return q && q.id === "truck" && q.ready; });
  await wait(300);
  assert.deepEqual([(await state()).sel, await page.locator(".jig-big").isVisible()], [null, false], "nothing was picked up");
  await wait(200);
  await tap(await slot(await firstPiece()));
  assert.notEqual((await state()).sel, null, "a tap once he has looked works");
});

test("one finger at a time: a second finger never moves or drops the piece, and a touch the phone takes away puts it back", async () => {
  await open("dino");
  const i = await firstPiece(), a = await slot(i), to = await spot(i);
  await touch("touchStart", [{ ...a, id: 1 }]);
  await touch("touchMove", [{ x: a.x + 20, y: a.y - 60, id: 1 }]);
  const p0 = await page.locator(".jig-fly").boundingBox();
  const b = await slot((await state()).tray[1]);
  await touch("touchStart", [{ x: a.x + 20, y: a.y - 60, id: 1 }, { ...b, id: 2 }]);
  await touch("touchMove", [{ x: a.x + 20, y: a.y - 60, id: 1 }, { x: b.x + 60, y: b.y - 90, id: 2 }]);
  assert.equal(await page.locator(".jig-fly").count(), 1, "one piece in the air");
  const p1 = await page.locator(".jig-fly").boundingBox();
  assert.ok(Math.abs(p0.x - p1.x) < 1 && Math.abs(p0.y - p1.y) < 1, "and it did not follow the second finger");
  await touch("touchCancel", []);
  await wait(100);
  let s = await state();
  assert.deepEqual([s.placed.length, s.dragging, await page.locator(".jig-fly").count(), await page.locator(".jig-slot--out").count()], [0, false, 0, 0], "back in its place");
  await wait(300);
  const lift = await page.evaluate(() => window.__JIG.lift);
  await drag(await slot(i), { x: to.x, y: to.y + lift });
  await wait(400);
  assert.deepEqual((await state()).placed, [i], "and it can be dragged again");
});

test("a drop counts where the FINGER is too: a child who puts his finger on the spot means that spot", async () => {
  await open("castle");
  // an inner spot in the lower half: the lifted piece is a cell above it
  await page.evaluate(() => { for (let k = 0; k < 8 && !window.__JIG.state().tray.some((i) => i >= 24 && i < 36); k++) document.querySelector(".jig-pile").click(); });
  const i = (await state()).tray.find((v) => v >= 24 && v < 36);
  await drag(await slot(i), await spot(i));
  await wait(400);
  assert.deepEqual((await state()).placed, [i]);
});

test("a half-built puzzle waits for him: 🏠 and back, and a reload, find every placed piece; its box shows how far he is", async () => {
  await open("rocket");
  await finishAllBut(7);
  const s = await state();
  assert.equal(s.placed.length, 5);
  await page.locator(".jig-back").click();
  await page.locator("#screen-jig-home").waitFor({ state: "visible" });
  const card = page.locator('.jig-card[data-puzzle="rocket"]');
  assert.equal(await card.locator(".jig-card__bar").isVisible(), true);
  assert.equal(await card.locator(".jig-card__bar i").evaluate((e) => e.style.width), "42%");
  assert.match(await card.getAttribute("aria-label"), /5 placed so far/);
  assert.equal(await page.locator('.jig-card[data-puzzle="sea"] .jig-card__bar').isVisible(), false, "a box he has not opened shows none");
  await page.reload({ waitUntil: "load" });
  await page.locator("#screen-jig-home").waitFor({ state: "visible" });
  await wait(400);
  await card.click();
  await page.waitForFunction(() => { const q = window.__JIG.state(); return q && q.ready; });
  const t = await state();
  assert.deepEqual([t.id, t.placed, t.won], ["rocket", s.placed, false]);
  assert.deepEqual(new Set(t.tray.filter((i) => i != null).concat(t.pile)), new Set(s.tray.filter((i) => i != null).concat(s.pile)), "and the same pieces are left");
});

test("EVERY puzzle can be built to its party, from its real picture, and the finished board IS the picture", async () => {
  const ids = await page.evaluate(() => JigData.PUZZLES.map((p) => p.id));
  assert.equal(ids.length, 10);
  for (const id of ids) {
    await open(id);
    assert.equal((await state()).picture, true, id + ": the picture loaded");
    await finishAllBut(0);
    await page.locator(".jig-party").waitFor({ state: "visible", timeout: 4000 });
    const s = await state();
    assert.deepEqual([s.won, s.placed.length], [true, await count(id)], id);
    // the canvas against the picture itself, at a grid of points
    const off = await page.evaluate(async (k) => {
      const img = new Image(); img.src = "assets/puzzles/" + k + ".jpg"; await img.decode();
      const c = document.querySelector(".jig-board canvas"), t = document.createElement("canvas");
      t.width = c.width; t.height = c.height;
      const x = t.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, t.width, t.height);
      const a = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, b = x.getImageData(0, 0, c.width, c.height).data;
      let worst = 0; for (let q = 0; q < a.length; q += 4 * 97) worst = Math.max(worst, Math.abs(a[q] - b[q]), Math.abs(a[q + 1] - b[q + 1]), Math.abs(a[q + 2] - b[q + 2]));
      return worst;
    }, id);
    assert.ok(off <= 3, `${id}: no seam and no gap left in the finished picture (off by ${off})`);
    assert.equal(await page.evaluate(() => { const c = document.querySelector(".jig-party .party-pal .cover"); return c && c.offsetWidth > 60 && c.dataset.cover; }), "1", id + ": his buddy is at the party, both arms up");
    assert.equal((await saved()).stars[id], 1);
  }
});

test("a placed piece is really drawn on the board, in its own place, and nowhere else", async () => {
  await open("truck");
  // the board's own pixels, not a screenshot: confetti still falling from the
  // party before this test drifted across one on a busy machine
  const shot = async () => decodePng(Buffer.from((await page.evaluate(() => document.querySelector(".jig-board canvas").toDataURL("image/png"))).split(",")[1], "base64"));
  await wait(300);
  const a = await shot(), i = await firstPiece();
  await page.evaluate((k) => { const b = document.querySelector('.jig-slot[data-piece="' + k + '"]'); b.click(); b.click(); }, i);
  await wait(900);
  const b = await shot();
  const at = (p, x, y) => { return p.px(Math.round(x), Math.round(y)); };
  const cw = a.w / 3, ch = a.h / 3;
  let mine = 0, others = 0;
  for (let j = 0; j < 9; j++) {
    let d = 0;
    for (let u = 0; u < 5; u++) for (let v = 0; v < 5; v++) {
      const x = (j % 3 + 0.42 + u * 0.04) * cw, y = (Math.floor(j / 3) + 0.42 + v * 0.04) * ch /* the middle, which no knob reaches */, p = at(a, x, y), q = at(b, x, y);
      d += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
    }
    if (j === i) mine = d / 25; else others = Math.max(others, d / 25);
  }
  assert.ok(mine > 40, `its place turned from faint to real (${mine.toFixed(0)})`);
  assert.ok(others < 3, `no other place changed (${others.toFixed(1)})`);
});

test("the first time, a ghost finger shows a piece going home; it steps aside for his finger and never comes back on its own once he has placed one", async () => {
  await open("puppy", { demo: true });
  await page.waitForFunction(() => window.__JIG.ghost());
  const g = await page.locator(".jig-ghost").evaluate((e) => getComputedStyle(e).position + " " + getComputedStyle(e).pointerEvents);
  assert.equal(g, "fixed none", "it can be tapped through and never makes the page scroll");
  const i = await firstPiece();
  await tap(await slot(i));
  assert.equal(await page.evaluate(() => window.__JIG.ghost()), false);
  await tap(await spot(i));
  await wait(500);
  assert.equal((await saved()).demo, true);
  await go("#jig-home", "#screen-jig-home");
  await page.evaluate(() => { location.hash = "#jig-play"; window.__JIG.start("truck"); });
  await wait(900);
  assert.equal(await page.evaluate(() => window.__JIG.ghost()), false);
  await page.locator(".jig-hear").click();
  assert.equal(await page.evaluate(() => window.__JIG.ghost()), true, "👂 shows it again whenever he asks");
});

test("after a long quiet while one spot glows; touching a piece puts the wait back to the start", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  try {
    await p.clock.install();
    await p.addInitScript(() => { localStorage.setItem("josh-jig-v1", JSON.stringify({ v: 1, demo: true, last: "dino" })); });
    await p.goto(baseURL + "#jig-play", { waitUntil: "load" });
    await p.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready; });
    const ms = await p.evaluate(() => window.__JIG.hintMs);
    assert.ok(ms >= 15000, "a LONG quiet while");
    const glows = () => p.evaluate(() => window.__JIG.glows());
    await p.clock.runFor(ms - 3000);
    assert.equal(await glows(), 0);
    await p.evaluate(() => document.querySelector(".jig-pile").click());
    await p.clock.runFor(ms - 3000);
    assert.equal(await glows(), 0, "he did something: the wait starts over");
    await p.clock.runFor(4000);
    assert.equal(await glows(), 1);
  } finally { await ctx.close(); }
});

test("the box lid shows the whole picture, big, and any tap goes back to the pieces", async () => {
  await open("panda");
  await page.locator(".jig-lid").click();
  await page.locator(".jig-big").waitFor({ state: "visible" });
  const b = await page.locator(".jig-big").boundingBox();
  assert.ok(b.width >= 400 && b.height >= 860, "over the whole screen");
  await page.waitForFunction(() => { const i = document.querySelector(".jig-big img"); return i.complete && i.naturalWidth === 1080; });
  await wait(400);
  await page.locator(".jig-big").click();
  assert.equal(await page.locator(".jig-big").isVisible(), false);
  assert.equal((await state()).placed.length, 0);
});

test("a keyboard or a screen reader can build it too: one press picks a piece up, the next puts it home, the focus stays in the tray, and no label says where a piece goes", async () => {
  await open("truck");
  const labels = await page.evaluate(() => [...document.querySelectorAll(".jig-slot")].map((b) => b.getAttribute("aria-label")));
  assert.deepEqual(labels, [1, 2, 3, 4, 5, 6, 7].map((n) => "Puzzle piece " + n));
  assert.match(await page.locator(".jig-pile").getAttribute("aria-label"), /^2 more pieces/);
  await page.locator(".jig-slot").first().focus();
  for (let k = 0; k < 9; k++) {
    await page.keyboard.press("Enter");
    if (k === 0) assert.equal(await page.locator(".jig-slot--sel").count(), 1);
    await page.keyboard.press("Enter");
    if (k === 0) assert.match(await page.locator(".jig-board").getAttribute("aria-label"), /1 of 9 pieces/);
  }
  assert.equal((await state()).won, true);
});

test("sound: off by default and silent; on, it names the puzzle, climbs a note a piece, says one more and cheers; leaving cuts the rest off", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 } });
  const p = await ctx.newPage();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    await p.evaluate(() => {
      window.__said = []; window.__tones = [];
      const A = window.JoshAudio, say = A.say, tone = A.tone, play = A.play;
      // (what is HEARD: with the sound off these two are asked and stay silent)
      A.say = (t, o) => { window.__said.push(t); return say(t, o); };
      A.tone = (f, o) => { if (!A.isMuted()) window.__tones.push(f); return tone(f, o); };
      A.play = (n, o) => { if (!A.isMuted()) window.__tones.push(o && o.freq ? o.freq : n); return play(n, o); };
    });
    const openIt = async (id) => {
      await p.evaluate((k) => { window.__said.length = 0; window.__tones.length = 0; location.hash = "#jig-play"; window.__JIG.start(k); }, id);
      await p.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready; });
      await p.waitForTimeout(500);
    };
    const press = () => p.evaluate(() => { const b = document.querySelector(".jig-slot[data-piece]"); b.click(); b.click(); });
    await openIt("puppy");
    await press();
    await p.waitForTimeout(400);
    assert.deepEqual(await p.evaluate(() => [window.__said, window.__tones]), [[], []], "sound is off by default: nothing at all");
    await p.evaluate(() => window.JoshAudio.setMuted(false));
    await p.evaluate(() => { location.hash = "#jig-home"; });
    await openIt("truck");
    assert.match((await p.evaluate(() => window.__said))[0], /^Let's build the dump truck! 9 pieces\./);
    for (let k = 0; k < 9; k++) { await press(); await p.waitForTimeout(260); }
    await p.waitForTimeout(300);
    const said = await p.evaluate(() => window.__said);
    assert.ok(said.includes("One more piece!"), "it says one more: " + said.join(" | "));
    assert.equal(said.filter((s) => /You built the dump truck/.test(s)).length, 1, "one cheer");
    const tones = await p.evaluate(() => window.__tones);
    assert.ok(tones.filter((f) => f === "click").length >= 8, "each piece snaps in: " + tones.join(" "));
    const climb = tones.filter((f) => [523.25, 587.33, 659.25, 783.99].includes(f)).slice(0, 4);
    assert.deepEqual(climb, [523.25, 587.33, 659.25, 783.99], "each piece a note higher");
    // he leaves in the middle of the tune
    await p.evaluate(() => { location.hash = "#home"; window.__tones.length = 0; });
    await p.waitForTimeout(1600);
    assert.deepEqual(await p.evaluate(() => [window.__tones, window.__JIG.timers()]), [[], 0], "nothing sounds or ticks once he has gone");
  } finally { await ctx.close(); }
});

test("leaving with the LAST piece still in the air keeps the ⭐, and coming back finds a fresh puzzle, not a stuck one", async () => {
  await open("puppy");
  await finishAllBut(1);
  const i = await firstPiece();
  await tap(await slot(i));
  await wait(400);
  const to = await spot(i);
  await page.evaluate((p) => {
    const b = document.querySelector(".jig-board");
    b.dispatchEvent(new MouseEvent("click", { clientX: p.x, clientY: p.y, bubbles: true }));
    location.hash = "#jig-home";
  }, to);
  await page.locator("#screen-jig-home").waitFor({ state: "visible" });
  assert.equal((await saved()).stars.puppy, 1);
  assert.equal(await page.locator('.jig-card[data-puzzle="puppy"] .jig-card__star').textContent(), "⭐");
  await wait(500);
  await page.locator('.jig-card[data-puzzle="puppy"]').click();
  await page.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready; });
  const s = await state();
  assert.deepEqual([s.placed.length, s.won, await page.locator(".jig-party").isVisible()], [0, false, false]);
});

test("a picture that never arrives (offline, the first time) still leaves a puzzle he can build", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block" });
  await ctx.route(/puzzles\//, (r) => r.abort());
  const p = await ctx.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  try {
    await p.goto(baseURL + "#jig-home", { waitUntil: "load" });
    await p.evaluate(() => { location.hash = "#jig-play"; window.__JIG.start("puppy"); });
    await p.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready; });
    assert.equal(await p.evaluate(() => window.__JIG.state().picture), false);
    for (let k = 0; k < 6; k++) await p.evaluate(() => { const b = document.querySelector(".jig-slot[data-piece]"); b.click(); b.click(); });
    await p.locator(".jig-party").waitFor({ state: "visible" });
    assert.deepEqual(errs, []);
  } finally { await ctx.close(); }
});

test("any save he could be left with opens: junk, wrong types, pieces that do not exist, a finished run, and storage switched off", async () => {
  const junk = ["", "null", "[]", "7", "{", '{"v":1}', '{"stars":7,"runs":3}', '{"stars":{"puppy":"x","nope":3,"truck":-2,"sea":1e999},"runs":{"puppy":[0,0,1,99,-1,"a",2.5],"truck":"x","nope":[1]},"last":"nope","demo":"yes","gen":9e15}',
    '{"runs":{"puppy":[0,1,2,3,4,5]}}'];
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 } });
  const p = await ctx.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    for (const j of junk) {
      await p.evaluate((t) => { location.hash = ""; localStorage.setItem("josh-jig-v1", t); }, j);
      await p.reload({ waitUntil: "load" });
      await p.evaluate(() => { location.hash = "#jig-home"; });
      await p.locator("#screen-jig-home").waitFor({ state: "visible" });
      const text = await p.locator(".jig-shelf").evaluate((e) => [...e.querySelectorAll("[aria-label]")].map((x) => x.getAttribute("aria-label")).join("|"));
      assert.ok(!/NaN|undefined/.test(text), j + " -> " + text);
      await p.evaluate(() => { location.hash = "#jig-play"; window.__JIG.start("puppy"); });
      await p.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready; });
      const s = await p.evaluate(() => window.__JIG.state());
      assert.deepEqual([s.id, s.won, s.placed.concat(s.tray.filter((i) => i != null), s.pile).sort().join()], ["puppy", false, "0,1,2,3,4,5"], j);
      if (j.includes("99")) {
        assert.deepEqual(s.placed, [0, 1], "the real pieces are kept, the junk is not");
        const sv = await p.evaluate(() => window.__JIG.save());
        assert.deepEqual([sv.stars, sv.gen], [{}, 0], "no star from junk, and a reset time from the future is not believed");
      }
    }
    const blocked = await browser.newContext({ viewport: { width: 402, height: 874 } });
    const q = await blocked.newPage();
    q.on("pageerror", (e) => errs.push(String(e)));
    await q.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
    await q.goto(baseURL, { waitUntil: "load" });
    await q.evaluate(() => { location.hash = "#jig-play"; window.__JIG.start("puppy"); });
    await q.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready; });
    for (let k = 0; k < 6; k++) await q.evaluate(() => { const b = document.querySelector(".jig-slot[data-piece]"); b.click(); b.click(); });
    await q.locator(".jig-party").waitFor({ state: "visible" });
    await blocked.close();
    assert.deepEqual(errs, []);
  } finally { await ctx.close(); }
});

test("two tabs keep each other's ⭐ and half-built puzzles; a grown-up's reset in one wins over the other's old ⭐", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 } });
  const a = await ctx.newPage(), b = await ctx.newPage();
  const build = (p, id, n) => p.evaluate(async ([k, m]) => {
    location.hash = "#jig-play"; window.__JIG.start(k);
    for (let g = 0; g < 200 && !(window.__JIG.state() && window.__JIG.state().ready); g++) await new Promise((r) => setTimeout(r, 25));
    for (let q = 0; q < m; q++) { const x = document.querySelector(".jig-slot[data-piece]"); x.click(); x.click(); }
  }, [id, n]);
  const stored = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("josh-jig-v1")));
  try {
    // each tab deaf to the other's news, so only what a write folds in counts
    for (const p of [a, b]) { await p.addInitScript(() => window.addEventListener("storage", (e) => { if (window.__deaf) e.stopImmediatePropagation(); }, true)); await p.goto(baseURL, { waitUntil: "load" }); await p.evaluate(() => { window.__deaf = true; }); }
    await build(a, "puppy", 6);
    await b.waitForFunction(() => JSON.parse(localStorage.getItem("josh-jig-v1") || "{}").stars);
    await build(b, "truck", 9);
    await a.waitForFunction(() => (JSON.parse(localStorage.getItem("josh-jig-v1")).stars || {}).truck);
    await build(a, "rocket", 3);
    let s = await stored(a);
    assert.deepEqual([s.stars, s.runs.rocket.length], [{ puppy: 1, truck: 1 }, 3]);
    await b.waitForFunction(() => (JSON.parse(localStorage.getItem("josh-jig-v1")).runs || {}).rocket);
    await build(b, "dino", 2);
    s = await stored(b);
    assert.deepEqual([s.runs.rocket.length, s.runs.dino.length], [3, 2], "the other tab's half-built puzzle is not lost");
    // the reset in b; a still holds every old ⭐ in memory
    await b.evaluate(() => window.__JIG.reset());
    await a.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem("josh-jig-v1")).stars).length);
    await build(a, "sea", 1);
    s = await stored(a);
    assert.deepEqual([s.stars, Object.keys(s.runs)], [{}, ["sea"]], "the wiped ⭐ stay wiped; what he does now counts");
  } finally { await ctx.close(); }
});

test("only a grown-up starts the puzzles over: ⚙️ wants the word, a wrong one changes nothing, the right one clears the ⭐ and the puzzle parked in memory", async () => {
  await open("rocket", { stars: { puppy: 2 } });
  await finishAllBut(9);
  await page.locator(".jig-back").click();
  await page.locator("#screen-jig-home").waitFor({ state: "visible" });
  await page.locator("#jig-reset").scrollIntoViewIfNeeded();
  await wait(400);
  await page.locator("#jig-reset").click();
  const input = page.locator(".gate input");
  await input.waitFor({ state: "visible" });
  await input.fill("nope");
  await page.keyboard.press("Enter");
  assert.deepEqual((await saved()).stars, { puppy: 2 });
  await input.fill("reset");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem("josh-jig-v1")).stars).length);
  assert.equal(await page.locator(".jig-card--done, .jig-card--run").count(), 0, "the shelf shows it at once");
  await go("#home", "#screen-home");
  const s = await saved();
  assert.deepEqual([s.stars, s.runs, s.demo], [{}, {}, true], "leaving does not save the old puzzle back, and he still knows how to play");
});

test("reduced motion: nothing flies or pulses, and the whole puzzle still works", async () => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await open("puppy", { demo: true });
    assert.equal(await page.evaluate(() => window.__JIG.ghost()), false, "no moving finger");
    await wait(300);
    assert.equal(await page.evaluate(() => window.__JIG.glows()), 1, "the spot is shown, still");
    for (let k = 0; k < 6; k++) { const i = await firstPiece(); await tap(await slot(i)); await wait(380); await tap(await spot(i)); await wait(380); }
    assert.equal((await state()).won, true);
    const moving = await page.evaluate(() => document.getAnimations().filter((x) => x.effect.target.closest && x.effect.target.closest(".jig-play")).length);
    assert.equal(moving, 0);
  } finally { await page.emulateMedia({ reducedMotion: null }); }
});

test("turning the phone keeps the puzzle: the same pieces placed, none lost, and the piece in his hand can still go home", async () => {
  await open("sea");
  await finishAllBut(15);
  const before = await state();
  try {
    for (const [w, h] of [[874, 402], [402, 600], [402, 874]]) {
      await page.setViewportSize({ width: w, height: h });
      await wait(300);
      const s = await state();
      assert.deepEqual(s.placed, before.placed);
      assert.deepEqual(s.tray.filter((i) => i != null).concat(s.pile).sort(), before.tray.filter((i) => i != null).concat(before.pile).sort());
      assert.equal(s.tray.length, h === 600 ? 3 : 7, "a short phone's tray holds three");
    }
    const i = await firstPiece();
    await tap(await slot(i)); await wait(380); await tap(await spot(i)); await wait(400);
    assert.equal((await state()).placed.length, before.placed.length + 1);
  } finally { await page.setViewportSize({ width: 402, height: 874 }); }
});

test("no uncaught page errors in the puzzle run", () => {
  assert.deepEqual(pageErrors, []);
});
