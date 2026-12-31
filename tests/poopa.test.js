// POOPA — Josh's own game, in a real browser (PLAN_POOPA.md). Played with REAL
// touches (CDP) at screen coordinates; window.__POOPA only says where things
// are, or plays the dull middle of a page through the same engine and the same
// event code. (mobile.test.js runs the layout on his iPhone 17 Pro.)

const { test, before, after, afterEach } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser, decodePng, fingers } = require("./helpers");

let server, browser, context, page, cdp, baseURL;
const pageErrors = [];
const KEY = "josh-poopa-v1";

before(async () => {
  ({ server, baseURL } = await startServer());
  browser = await launchBrowser();
  context = await browser.newContext({ viewport: { width: 402, height: 778 }, hasTouch: true, isMobile: true });
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(baseURL, { waitUntil: "load" });
  await drawn();
  cdp = await fingers(context, page);
  await helpers(page);
});
// A test that fails with a finger down must not leave it on the glass for the next one (one red was three).
afterEach(async () => { await touch("touchEnd", []).catch(() => {}); });
after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

// All three sheets of his drawings are here (the front door only asks for two).
const drawn = () => page.evaluate(() => window.PoopaRender.load());

// In the page: a player who does the next sensible thing.
const helpers = (pg) => pg.evaluate(() => {
  window.__play = (n, until) => {
    const P = window.__POOPA, L = window.PoopaLogic;
    const stop = until && new Function("s", "return " + until);
    for (let i = 0; i < n; i++) {
      const st = P.state();
      if (!st) return "gone";
      if (stop && stop(st)) return i;
      const a = L.advice(st), j = a.do === "eat" && st.J.find((q) => q.id === a.id);
      if (a.do === "spit" && i % 20 === 0) L.spit(st);
      if (a.do === "brush" && i % 30 === 0) L.startBrush(st);
      if (a.do === "rub" && i % 12 === 0) L.dabNext(st);
      P.run(1, j ? { x: j.x, y: j.y } : null);
    }
    return "never";
  };
  // page units -> the screen
  window.__at = (x, y) => { const v = window.__POOPA.stage().view, r = document.querySelector(".poopa-page").getBoundingClientRect(); return { x: r.left + v.ox + x * v.k, y: r.top + v.oy + y * v.k }; };
});
const wait = (ms) => page.waitForTimeout(ms);
const S = (f, a) => page.evaluate(f, a);
const saved = () => S((k) => JSON.parse(localStorage.getItem(k) || "null"), KEY);
const touch = (type, pts, c) => (c || cdp).send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((p, k) => ({ x: p.x, y: p.y, id: p.id == null ? k : p.id })) });
const mid = (sel) => S((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
const at = (x, y) => S(([a, b]) => window.__at(a, b), [x, y]);
async function go(hash, sel) {
  await S(() => { location.hash = "#__renav"; });
  await wait(30);
  await S((h) => { location.hash = h; }, hash);
  await page.locator(sel).waitFor({ state: "visible", timeout: 8000 });
}
// Open one page of one book, past the echo, with him already shown how.
async function open(book, pg, o) {
  await S(([k, b]) => {
    window.__POOPA.reset();
    const done = {};
    for (let i = 1; i < b; i++) done[i] = 1;
    localStorage.setItem(k, JSON.stringify({ v: 1, done, at: null, seen: { drag: true, spit: true, can: true, brush: true }, gen: Date.now() + 3000 }));
  }, [KEY, book]);
  await go("#poopa-home", "#screen-poopa-home");
  await go("#poopa-play", "#screen-poopa-play");
  await S(([b, p, d]) => { window.__POOPA.resume(); window.__POOPA.open(b, p, d); }, [book, pg, (o && o.dirt) || 0]);
  await wait(420);
}

test("the front door: POOPA is the first and widest door, in his own drawing, and opens straight onto Book 1", async () => {
  await go("#", "#screen-start");
  const d = await S(() => {
    const t = [...document.querySelectorAll(".start-tile")], r = t.map((e) => e.getBoundingClientRect()), p = document.getElementById("start-poopa");
    return { first: t[0].id, widest: r[0].width > r[1].width * 1.8, top: r.slice(1).every((q) => q.top >= r[0].bottom), pics: p.querySelectorAll("canvas").length, name: p.getAttribute("aria-label"), emoji: p.textContent.trim() };
  });
  assert.deepEqual(d, { first: "start-poopa", widest: true, top: true, pics: 4, name: "Poopa, a game by Josh", emoji: "" });
  await S(() => window.__POOPA.reset());
  await page.locator("#start-poopa").click();
  await page.locator("#screen-poopa-home").waitFor({ state: "visible" });
  assert.deepEqual(await S(() => [...document.querySelectorAll(".poopa-book")].map((b) => b.getAttribute("aria-label"))), ["Book 1"], "one book to begin with, and no padlocks");
  const words = await S(() => document.querySelector("#screen-poopa-home").innerText.replace(/\s+/g, " ") + " " + [...document.querySelectorAll("#screen-poopa-home .sr-only")].map((e) => e.textContent).join(" "));
  assert.match(words, /Poopa, a game by Josh/);
  assert.match(words, /Poopa is a very simple game\. As you play, it gets harder\./);
  assert.match(words, /Author is Josh\. Illustrator is Josh\./);
  assert.equal(await page.locator(".poopa-title canvas, .poopa-tag canvas, .poopa-credits canvas").count(), 3, "his title, his words and his credits, in his own hand");
  await wait(400);
  await page.locator(".poopa-exit").click();
  await page.locator("#screen-start").waitFor({ state: "visible" });
});

test("page 1 with a real finger: Poopa waddles to it, eats, grows; SPIT makes the fourth friend; and the page turns", async () => {
  await open(1, 0);
  const h0 = await S(() => window.__POOPA.state().P.h);
  const t0 = Date.now();
  let down = false, spat = 0;
  for (;;) {
    const s = await S(() => { const st = window.__POOPA.state(), a = PoopaLogic.advice(st), j = a.do === "eat" && st.J.find((q) => q.id === a.id); return { page: st.page, eaten: st.eaten, do: a.do, busy: window.__POOPA.stage().busy(), h: st.P.h, p: j ? window.__at(j.x, j.y) : null, friends: st.F.length }; });
    if (s.page === 1) break;
    assert.ok(Date.now() - t0 < 60000, "page 1 never ended: " + JSON.stringify(s));
    if (s.eaten >= 3) assert.ok(s.h > h0, "he grows as he eats");
    if (s.do === "spit" && !s.busy) {
      if (down) { await touch("touchEnd", []); down = false; }
      if (!spat) assert.ok(await S(() => document.querySelector(".poopa-spit").classList.contains("poopa-pad--go")), "SPIT is the pad that hops");
      await page.touchscreen.tap(...Object.values(await mid(".poopa-spit"))); spat++;
      await wait(120);
    } else if (s.p) { await touch(down ? "touchMove" : "touchStart", [s.p]); down = true; }
    await wait(40);
  }
  if (down) await touch("touchEnd", []);
  assert.ok(spat >= 1 && spat <= 3, "one spit is enough");
  const st = await S(() => ({ page: window.__POOPA.state().page, F: window.__POOPA.state().F.length }));
  assert.deepEqual(st, { page: 1, F: 4 }, "page 2, with all four friends");
  assert.deepEqual((await saved()).at.page, 1, "and page 2 is saved already");
});

test("a finger he never lifts keeps steering across the page turn, and one put down while the page is turning is taken up too", async () => {
  await open(1, 0);
  await touch("touchStart", [await at(50, 60)]);
  await S(() => { const s = window.__POOPA.state(); s.born = true; s.eaten = s.need - 1; s.J = [Object.assign(s.J[0], { x: 50, y: 60, k: "crust", z: 0, vz: 0 })]; s.C = []; });
  await page.waitForFunction(() => window.__POOPA.state().page === 1, null, { timeout: 8000 });
  // (he walks as fast as the machine draws, so wait for HIM, not for the clock)
  const comes = (x, y, d) => page.waitForFunction(([x, y, d]) => { const p = window.__POOPA.state().P; return Math.hypot(p.x - x, p.y - y) < d; }, [x, y, d], { timeout: 8000 }).then(() => true, () => false);
  assert.ok(await comes(50, 60, 8), "he comes to the finger that is still down");
  await touch("touchMove", [await at(26, 90)]);
  assert.ok(await comes(26, 90, 12), "and it still steers him");
  await touch("touchEnd", []);
  // put down in the middle of the turn
  await S(() => { const s = window.__POOPA.state(); s.phase = "full"; window.__POOPA.stage().turn(() => window.__POOPA.open(1, 2)); });
  await wait(120);
  assert.ok(await S(() => window.__POOPA.stage().busy()), "fixture: the page is turning");
  await touch("touchStart", [await at(64, 90)]);
  await page.waitForFunction(() => window.__POOPA.state().page === 2 && !window.__POOPA.stage().busy(), null, { timeout: 5000 });
  assert.ok(await page.waitForFunction(() => { const t = window.__POOPA.target(); return !!t && Math.abs(t.x - 64) < 2 && t.held; }, null, { timeout: 8000 }).then(() => true, () => false), "the finger that stayed down steers");
  await touch("touchEnd", []);
});

test("two hands: SPIT answers a second finger while the first one goes on steering", async () => {
  await open(2, 1);
  await touch("touchStart", [await at(50, 70)]);
  await wait(100);
  const spit = await mid(".poopa-spit"), p = await at(40, 60);
  const n = await S(() => { window.__spits = 0; const o = PoopaLogic.spit; const ev = window.__POOPA.stage().event; window.__POOPA.stage().event = function (e, s) { if (e.t === "spit") window.__spits++; return ev(e, s); }; return !!o; });
  assert.ok(n);
  await touch("touchStart", [{ x: p.x, y: p.y, id: 0 }, { x: spit.x, y: spit.y, id: 1 }]);
  await touch("touchEnd", [{ x: p.x, y: p.y, id: 0 }]);
  await page.waitForFunction(() => window.__spits >= 1, null, { timeout: 3000 });
  await touch("touchMove", [{ x: p.x + 20, y: p.y, id: 0 }]);
  await wait(60);
  assert.ok(await S(() => window.__POOPA.target() && window.__POOPA.target().held), "the first finger still has him");
  await touch("touchEnd", []);
  assert.equal(await S(() => window.__spits), 1, "one press, one spit");
});

test("yucky teeth: BRUSH hops, his giant smile fills the page, scrubbing with a finger cleans each tooth, and he chomps again", async () => {
  await open(1, 1, { dirt: 1 });
  await page.waitForFunction(() => document.querySelector(".poopa-brush").classList.contains("poopa-pad--go"));
  assert.equal(await S(() => document.querySelector(".poopa-pad__gunk").style.opacity), "1", "the tooth on the pad is all yucky");
  await page.touchscreen.tap(...Object.values(await mid(".poopa-brush")));
  await page.waitForFunction(() => window.__POOPA.state().phase === "brush");
  await wait(100);
  const tooth = (i) => S((k) => { const q = window.__POOPA.stage().tooth(k); return window.__at(q.x, q.y); }, i);
  for (let i = 0; i < 6; i++) {
    const q = await tooth(i);
    await touch("touchStart", [{ x: q.x - 16, y: q.y }]);
    for (let k = 1; k <= 14; k++) { await touch("touchMove", [{ x: q.x + (k % 2 ? 16 : -16), y: q.y + (k % 3) }]); if (await S((n) => window.__POOPA.state().teeth[n].done, i)) break; }
    await touch("touchEnd", []);
    assert.ok(await S((n) => window.__POOPA.state().teeth[n].done, i), `tooth ${i} is clean`);
  }
  assert.equal(await S(() => window.__POOPA.state().phase), "brush", "one more to go");
  const q = await tooth(6);
  for (let k = 0; k < 4 && (await S(() => !window.__POOPA.state().teeth || !window.__POOPA.state().teeth[6].done)); k++) { await page.touchscreen.tap(q.x, q.y); await wait(60); }
  await page.waitForFunction(() => window.__POOPA.state().phase === "play", null, { timeout: 4000 });
  const s = await S(() => ({ dirt: window.__POOPA.state().dirt, yucky: window.__POOPA.state().yucky, eaten: window.__POOPA.state().eaten }));
  assert.ok(!s.yucky && s.dirt < 0.3, "taps on a tooth clean it too, and they all sparkle");
  assert.equal(await S((n) => window.__play(900, "s.eaten > " + n), s.eaten) === "never", false, "he chomps again");
});

test("BOOM is the prize: a whole book, page by page, to the pyramid — his credits, one party, one pyramid on the shelf, and Book 2", async () => {
  await open(1, 0);
  await S(() => { window.__POOPA.pause(); window.__POOPA.quick(); window.__pages = []; window.__seen = {}; const s = window.__POOPA.stage(), ev = s.event; s.event = function (e, st) { window.__seen[e.t] = (window.__seen[e.t] || 0) + 1; return ev(e, st); }; });
  for (let p = 0; p < 3; p++) {
    const r = await S((n) => { const a = window.__play(60 * 200, "s.page !== " + n + " || s.phase === 'full'"); window.__pages.push(window.__POOPA.state().phase); return a; }, p);
    assert.notEqual(r, "never", "page " + (p + 1) + " ends");
    for (let k = 0; k < 20 && (await S(() => window.__POOPA.state().page)) === p; k++) {
      await wait(90);                                      // the page turns on its own timer…
      await S((n) => window.__play(400, "s.page !== " + n), p); // …and its scribble
    }
    assert.equal(await S(() => window.__POOPA.state().page), p + 1, "the next page");
  }
  const end = await S(() => window.__play(60 * 300, "s.over"));
  assert.notEqual(end, "never");
  await S(() => window.__POOPA.run(2));
  assert.deepEqual(await S(() => ({ bang: window.__seen.bang, pyramid: window.__seen.pyramid, born: window.__seen.born })), { bang: 2, pyramid: 1, born: 1 }, "he exploded twice and is a pyramid");
  await page.locator(".poopa-party").waitFor({ state: "visible" });
  assert.equal(await page.locator(".poopa-party__by canvas").count(), 1, "AUTHOR IS JOSH, ILLUSTRATOR IS JOSH");
  assert.equal(await page.locator(".poopa-pads").isVisible(), false, "no pads at the party");
  const s = await saved();
  assert.deepEqual([s.done, s.at], [{ 1: 1 }, null]);
  await wait(400);
  await page.locator(".poopa-next").click();
  await page.waitForFunction(() => window.__POOPA.state().book === 2 && window.__POOPA.state().page === 0);
  await go("#poopa-home", "#screen-poopa-home");
  assert.deepEqual(await S(() => [...document.querySelectorAll(".poopa-book")].map((b) => b.getAttribute("aria-label"))), ["Book 2", "Book 1, one pyramid"], "the next book first, then the one he finished");
  assert.equal(await page.locator(".poopa-book--done .poopa-book__won canvas").count(), 1);
  assert.equal(await page.locator('.poopa-book[data-book="2"].poopa-book--next').count(), 1);
});

test("the bang counts the moment it happens: 🏠 in the middle of it keeps the pyramid, and page 3's bang is never played twice", async () => {
  await open(1, 3);
  await S(() => { window.__POOPA.pause(); window.__play(60 * 300, "s.phase === 'bang'"); });
  await go("#poopa-home", "#screen-poopa-home");
  assert.equal((await saved()).done[1], 1);
  await open(1, 2);
  await S(() => { window.__POOPA.pause(); window.__play(60 * 300, "s.phase === 'bang'"); });
  await page.reload({ waitUntil: "load" });
  await drawn();
  await helpers(page);
  assert.deepEqual((await saved()).at.page, 3, "after a reload he is on the back page");
  await go("#poopa-home", "#screen-poopa-home");
  assert.equal(await S(() => document.querySelector(".poopa-book--next").getAttribute("aria-label")), "Book 1, keep going");
  await wait(400);
  await page.touchscreen.tap(...Object.values(await mid(".poopa-book--next")));
  await page.waitForFunction(() => window.__POOPA.state() && window.__POOPA.state().page === 3);
});

test("leaving in the middle of a page: 🏠 and back finds it just as it was; a reload finds the page, and how yucky his teeth were", async () => {
  await open(2, 1);
  await S(() => { window.__POOPA.pause(); window.__play(60 * 60, "s.eaten >= 3"); });
  const b = await S(() => { const s = window.__POOPA.state(); return { eaten: s.eaten, dirt: s.dirt, x: Math.round(s.P.x) }; });
  await go("#poopa-home", "#screen-poopa-home");
  assert.equal(await S(() => window.__POOPA.running()), true, "the front page's friends are dancing");
  await go("#home", "#screen-home");
  assert.deepEqual(await S(() => [window.__POOPA.running(), window.__POOPA.timers(), document.body.classList.contains("poopa-mode")]), [false, 0, false], "nothing of his runs once he has left");
  await go("#poopa-play", "#screen-poopa-play");
  const a = await S(() => { window.__POOPA.pause(); const s = window.__POOPA.state(); return { eaten: s.eaten, dirt: s.dirt, x: Math.round(s.P.x) }; });
  assert.ok(a.eaten >= b.eaten && Math.abs(a.x - b.x) < 12, "the very same page");
  await page.reload({ waitUntil: "load" });
  await drawn();
  await helpers(page);
  await go("#poopa-play", "#screen-poopa-play");
  const c = await S(() => { const s = window.__POOPA.state(); return { book: s.book, page: s.page, dirt: s.dirt }; });
  assert.equal(c.book, 2); assert.equal(c.page, 1);
  assert.ok(Math.abs(c.dirt - a.dirt) < 0.3 && c.dirt > 0, "his teeth are as yucky as they were");
});

test("the hammer: a double tap on a book, on ▶ or on a pad does it once, and the tap that opened a page never steers", async () => {
  await S((k) => { window.__POOPA.reset(); localStorage.setItem(k, JSON.stringify({ v: 1, done: {}, seen: {}, gen: Date.now() + 3000 })); }, KEY);
  await go("#poopa-home", "#screen-poopa-home");
  await wait(450);
  const b = await mid(".poopa-book");
  const start = await S(() => PoopaLogic.create(1, 0, 1).P.x);
  await page.touchscreen.tap(b.x, b.y); await page.touchscreen.tap(b.x, b.y);
  await page.waitForFunction(() => window.__POOPA.state());
  await wait(250);
  assert.equal(await S(() => window.__POOPA.target()), null, "the second tap was not aimed at his page");
  assert.ok(Math.abs(await S(() => window.__POOPA.state().P.x) - start) < 1);
  // SPIT, hammered
  await open(2, 1);
  const s = await mid(".poopa-spit");
  await S(() => { window.__n = 0; const g = window.__POOPA.stage(), ev = g.event; g.event = (e, st) => { if (e.t === "spit") window.__n++; return ev(e, st); }; });
  await page.touchscreen.tap(s.x, s.y); await page.touchscreen.tap(s.x, s.y);
  await wait(200);
  assert.equal(await S(() => window.__n), 1);
  // one tap on BRUSH opens his mouth and no more: the pad answers the finger as
  // it lands, so the click that follows must not scrub a tooth he has not seen
  await open(4, 1, { dirt: 0.6 });
  const br = await mid(".poopa-brush");
  await page.touchscreen.tap(br.x, br.y);
  await page.waitForFunction(() => window.__POOPA.state().phase === "brush");
  await wait(150);
  const dirt = await S(() => window.__POOPA.state().teeth.map((t) => t.d));
  assert.ok(dirt.length >= 5 && dirt.every((d) => d > 0.5), "no tooth was touched: " + dirt.map((d) => d.toFixed(2)));
});

test("a toddler mashes the whole screen for a while: nothing breaks, and he can still play", async () => {
  await open(3, 1);
  let seed = 5;
  const r = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 130; i++) {
    const p = { x: 8 + r() * 386, y: 190 + r() * 570 };
    if (r() < 0.55) { await touch("touchStart", [p]); if (r() < 0.5) await touch("touchMove", [{ x: 8 + r() * 386, y: 190 + r() * 420 }]); await touch("touchEnd", []); } else {
      const q = { x: 8 + r() * 386, y: 190 + r() * 570, id: 1 };
      await touch("touchStart", [{ ...p, id: 0 }]); await touch("touchStart", [{ ...p, id: 0 }, q]); await touch("touchMove", [{ x: p.x + 30, y: p.y, id: 0 }, q]); await touch(r() < 0.3 ? "touchCancel" : "touchEnd", []);
    }
    if (i % 20 === 0) { const ok = await S(() => { const s = window.__POOPA.state(); return !!s && Number.isFinite(s.P.x) && s.P.x > 0 && s.P.x < 100; }); assert.ok(ok); }
  }
  assert.ok(await page.locator("#screen-poopa-play").isVisible(), "he is still in his game");
  await S(() => { window.__POOPA.pause(); });
  assert.notEqual(await S(() => { const n = window.__POOPA.state().page; return window.__play(60 * 200, "s.page !== " + n + " || s.phase === 'full' || s.phase === 'bang'"); }), "never");
});

test("his drawings really move and really are drawn: the page changes from beat to beat like a flipbook, and holds still for reduced motion", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 778 }, reducedMotion: "no-preference" });
  try {
    for (const calm of [false, true]) {
      const p = await ctx.newPage();
      p.on("pageerror", (e) => pageErrors.push("motion: " + e));
      await p.emulateMedia({ reducedMotion: calm ? "reduce" : "no-preference" });
      await p.goto(baseURL + "#poopa-play", { waitUntil: "load" });
      await p.waitForFunction(() => window.__POOPA.ready());
      const m = await p.evaluate(() => {
        window.__POOPA.pause();
        window.__POOPA.open(1, 2);
        const c = document.querySelector(".poopa-page"), g = window.__POOPA.stage(), x = c.getContext("2d"), st = window.__POOPA.state();
        st.J = []; st.C = []; st.F = []; st.quiet = 0; st.P.h = 112;
        const shot = (dt) => { g.draw(st, dt, {}); return x.getImageData(0, 0, c.width, c.height).data; };
        for (let i = 0; i < 90; i++) g.draw(st, 1 / 30, {});   // he has settled, the page number is down
        const a = shot(0.001), b = shot(0.001), d = shot(0.15);
        let ink = 0, same = 0, moved = 0, rim = 0;
        // his oval on the right, where Poopa does not reach: it moves only if the drawing itself is redrawn
        const v = g.view, from = (v.ox + 89 * v.k) * v.dpr;
        for (let i = 3; i < a.length; i += 4) { if (a[i] > 60) ink++; if (Math.abs(a[i] - b[i]) > 40) same++; if (Math.abs(a[i] - d[i]) > 40) { moved++; if (((i - 3) / 4) % c.width > from) rim++; } }
        return { ink: ink / (a.length / 4), same, moved, rim };
      });
      assert.ok(m.ink > 0.2, `HUGE Poopa covers the page (${(m.ink * 100).toFixed(0)}% inked)`);
      if (calm) assert.equal(m.moved, 0, "reduced motion: the drawing holds still");
      else { assert.ok(m.moved > 1500, `a beat later the lines have wiggled (${m.moved}px)`); assert.ok(m.rim > 150, `his pencil line too, all by itself (${m.rim}px)`); assert.ok(m.same < m.moved / 5, `but not between beats (${m.same}px)`); }
      // the page turn: a crayon scribble, or none at all
      const busy = await p.evaluate(() => { let n = 0; const g = window.__POOPA.stage(); g.turn(() => { n++; }); return { busy: g.busy(), n }; });
      assert.deepEqual(busy, calm ? { busy: false, n: 1 } : { busy: true, n: 0 });
      await p.close();
    }
  } finally { await ctx.close(); }
});

test("his drawings are there AGAIN when he comes back: the front door, his title page, the words on the pads", async () => {
  // Safari keeps a canvas and paints nothing of it once its page was hidden and shown (seen in
  // the real engine, 2026-12: the door was an empty box after any game). Chromium paints it
  // either way, so two things are asked: the same dots as before, and (what makes Safari paint)
  // that every drawing on the page was drawn on as the page came back.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 778 }, reducedMotion: "reduce" }), p = await ctx.newPage();
  try {
    await p.addInitScript(() => {
      window.__touched = new Set();
      const real = CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect = function (...a) { window.__touched.add(this.canvas); return real.apply(this, a); };
    });
    await p.goto(baseURL);
    await p.waitForFunction(() => document.querySelectorAll("#start-poopa canvas").length === 4);
    const places = [["", "#screen-start", "#start-poopa", 4], ["#poopa-home", "#screen-poopa-home", ".poopa-title", 3], ["#poopa-play", "#screen-poopa-play", ".poopa-pads", 2]];
    for (const [hash, screen, part, least] of places) {
      const show = async () => { await p.evaluate((h) => { location.hash = h; }, hash); await p.locator(screen).waitFor({ state: "visible" }); };
      await show();
      await p.waitForFunction(([q, n]) => document.querySelectorAll(q + " canvas").length >= n, [screen, least]);
      await p.waitForTimeout(400);
      const box = p.locator(screen + " " + part).first(), was = decodePng(await box.screenshot());
      await p.evaluate(() => { location.hash = "#cat-numbers"; });
      await p.locator("#screen-cat-numbers").waitFor({ state: "visible" });
      await p.evaluate(() => window.__touched.clear());
      await show();
      await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      const missed = await p.evaluate((q) => [...document.querySelectorAll(q + " canvas")].filter((c) => !window.__touched.has(c)).map((c) => c.className || c.parentElement.className), screen);
      assert.deepEqual(missed, [], `${screen}: a drawing nobody drew on again is one Safari leaves out`);
      const now = decodePng(await box.screenshot());
      let off = 0, ink = 0;
      for (let y = 0; y < was.h; y++) for (let x = 0; x < was.w; x++) { const a = was.px(x, y), b = now.px(x, y); if (a.some((v, i) => Math.abs(v - b[i]) > 40)) off++; if (a[0] + a[1] + a[2] < 300) ink++; }
      assert.ok(ink > 150, `fixture: ${screen} has his drawing on it (${ink} dark dots)`);
      assert.ok(off < ink * 0.05, `${screen}: it looks as it did (${off} dots changed, ${ink} drawn)`);
    }
  } finally { await ctx.close(); }
});

test("sound: silent until it is turned on; then it tells his story, chomps, booms, and never talks once he has left", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 778 }, isMobile: true, hasTouch: true });
  try {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => pageErrors.push("sound: " + e));
    await p.goto(baseURL + "#poopa-home", { waitUntil: "load" });
    await p.waitForFunction(() => window.__POOPA.ready());
    await helpers(p);
    await p.evaluate(() => { window.__said = []; window.__beeps = 0; const A = window.JoshAudio, s = A.say; A.say = (t) => { window.__said.push(t); return s.call(A, t); }; for (const k of ["tone", "noise"]) { const o = A[k]; A[k] = (...a) => { window.__beeps++; return o.apply(A, a); }; } });
    const run = () => p.evaluate(async () => {
      window.__said.length = 0; window.__beeps = 0;
      window.__POOPA.reset();
      location.hash = "#poopa-play";
      await new Promise((r) => setTimeout(r, 700));
      window.__POOPA.pause(); window.__POOPA.quick();
      window.__play(60 * 90, "s.page === 1 || s.phase === 'full'");
      window.__POOPA.open(1, 2); await new Promise((r) => setTimeout(r, 480));
      window.__play(60 * 200, "s.phase === 'bang' && s.clock > .1");
      await new Promise((r) => setTimeout(r, 600));
      return { said: window.__said.slice(), beeps: window.__beeps };
    });
    const off = await run();
    assert.deepEqual(off, { said: [], beeps: 0 }, "sound off is really silent");
    await p.evaluate(() => { location.hash = "#poopa-home"; window.JoshAudio.setMuted(false); });
    await p.waitForTimeout(200);
    const on = await run();
    for (const re of [/This is Poopa\. He is so tiny!/, /Spit out one more friend!/, /One more friend!/, /His eyes got bigger, and his smile!/, /One more bite!/, /Boom! He exploded!/]) assert.ok(on.said.some((s) => re.test(s)), `it says ${re} (${on.said.join(" | ")})`);
    assert.ok(on.beeps > 40, `and it chomps, plops and booms (${on.beeps} sounds)`);
    // leaving hushes everything that was still to come
    const after = await p.evaluate(async () => { location.hash = "#home"; await new Promise((r) => setTimeout(r, 120)); const n = window.__said.length, b = window.__beeps; await new Promise((r) => setTimeout(r, 1300)); return [window.__said.slice(n), window.__beeps - b]; });
    assert.deepEqual(after, [[], 0]);
    // and so does putting the phone to sleep in the middle of his book
    const asleep = await p.evaluate(async () => {
      location.hash = "#poopa-play"; await new Promise((r) => setTimeout(r, 200));
      window.__POOPA.pause(); window.__POOPA.open(1, 2);
      window.__play(60 * 200, "s.phase === 'bang' && s.clock > .1");   // the poops are still to come down, one by one
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      const n = window.__said.length, b = window.__beeps; await new Promise((r) => setTimeout(r, 1500));
      delete document.hidden;
      return [window.__said.slice(n), window.__beeps - b];
    });
    assert.deepEqual(asleep, [[], 0], "nothing plays in a pocket");
  } finally { await ctx.close(); }
});

test("without a finger: arrows steer, Space spits (and scrubs), B brushes — and each button says what it is", async () => {
  await open(2, 1, { dirt: 0.6 });
  const x = await S(() => { window.__POOPA.state().J = []; return window.__POOPA.state().P.x; });
  await page.keyboard.down("ArrowRight"); await wait(350); await page.keyboard.up("ArrowRight");
  assert.ok(await S(() => window.__POOPA.state().P.x) > x + 5, "→ moves him right");
  await S(() => { window.__POOPA.state().S = []; window.__POOPA.state().wait = 0; });
  await page.keyboard.press("Space"); await wait(40);
  assert.ok(await S(() => window.__POOPA.state().S.length + window.__POOPA.state().C.filter((c) => c.open || c.shake).length) >= 1, "Space spits");
  await page.keyboard.press("b");
  await page.waitForFunction(() => window.__POOPA.state().phase === "brush");
  for (let i = 0; i < 30 && (await S(() => window.__POOPA.state().phase === "brush" && window.__POOPA.state().clock >= 0)); i++) await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__POOPA.state().phase === "play");
  const names = await S(() => [...document.querySelectorAll("#screen-poopa-play button")].map((b) => b.getAttribute("aria-label")));
  assert.ok(names.every((n) => n && n.length > 3), names.join(" | "));
  assert.match(await S(() => document.querySelector(".poopa-page").getAttribute("aria-label")), /^Page 2 of book 2\. Poopa ate \d+ of 10 pieces of junk\.$/);
});

test("any save he could be left with opens: junk, wrong types, a page he has not reached, and storage switched off", async () => {
  const bad = ["{", "null", "7", "[]", '{"done":7,"at":7}', '{"done":{"1":"x","2":-3,"99":4},"at":{"book":8,"page":1}}', '{"done":{"1":1},"at":{"book":2,"page":1.5}}', '{"at":{"book":1,"page":9,"dirt":"yes"}}', '{"done":{"1":1e999},"at":{"book":1,"page":2,"dirt":7},"seen":4,"gen":"soon"}', '{"gen":9007199254740991,"done":{"1":2}}'];
  for (const j of bad) {
    await S(([k, v]) => { window.__POOPA.reset(); localStorage.setItem(k, v); }, [KEY, j]);
    await page.reload({ waitUntil: "load" });
    await drawn();
    await go("#poopa-home", "#screen-poopa-home");
    const labels = await S(() => [...document.querySelectorAll(".poopa-book")].map((b) => b.getAttribute("aria-label")));
    assert.ok(labels.length >= 1 && labels.length <= 2 && !/NaN|undefined|Infinity/.test(labels.join()), j + " -> " + labels.join(" | "));
    await go("#poopa-play", "#screen-poopa-play");
    const s = await S(() => ({ b: window.__POOPA.state().book, p: window.__POOPA.state().page, d: window.__POOPA.state().dirt }));
    assert.ok(s.b >= 1 && s.b <= 2 && s.p >= 0 && s.p <= 3 && s.d >= 0 && s.d <= 1, j + " -> " + JSON.stringify(s));
  }
  await helpers(page);
  const ctx = await browser.newContext({ viewport: { width: 402, height: 778 } });
  try {
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(String(e)));
    await p.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
    await p.goto(baseURL + "#poopa-play", { waitUntil: "load" });
    await p.waitForFunction(() => window.__POOPA && window.__POOPA.ready() && window.__POOPA.state());
    await helpers(p);
    assert.notEqual(await p.evaluate(() => window.__play(3000, "s.eaten >= 3")), "never", "he plays with storage switched off");
    assert.deepEqual(errs, []);
  } finally { await ctx.close(); }
});

test("two tabs keep each other's pyramids; a grown-up's reset in one wins over the other's old ones", async () => {
  await S(() => { window.__POOPA.reset(); });
  await go("#poopa-home", "#screen-poopa-home");
  const b = await context.newPage();
  try {
    b.on("pageerror", (e) => pageErrors.push("tab b: " + e));
    // a tab that never hears about the other's writes (asleep in the background)
    // must still find them when it writes
    await b.addInitScript(() => { const add = window.addEventListener; window.addEventListener = function (t, f, o) { return add.call(this, t, t === "storage" ? (e) => { if (!window.__deaf) f(e); } : f, o); }; });
    await b.goto(baseURL + "#poopa-home", { waitUntil: "load" });
    await b.waitForFunction(() => window.__POOPA && window.__POOPA.ready());
    await helpers(b);
    const finish = (pg, book) => pg.evaluate((n) => { location.hash = "#poopa-play"; window.__POOPA.pause(); window.__POOPA.open(n, 3); window.__POOPA.pause(); return window.__play(60 * 300, "s.phase === 'bang' && s.clock > .05"); }, book);
    await b.evaluate(() => { location.hash = "#poopa-play"; window.__deaf = true; });
    await b.locator("#screen-poopa-play").waitFor({ state: "visible" });
    assert.notEqual(await finish(page, 2), "never");
    await b.waitForFunction((k) => { const s = JSON.parse(localStorage.getItem(k) || "{}"); return s.done && s.done[2] === 1; }, KEY);
    assert.notEqual(await finish(b, 1), "never");
    await page.waitForFunction((k) => { const s = JSON.parse(localStorage.getItem(k) || "{}"); return s.done && s.done[1] === 1; }, KEY);
    assert.deepEqual((await saved()).done, { 1: 1, 2: 1 }, "both tabs' pyramids");
    await b.evaluate(() => { window.__deaf = false; });
    await b.evaluate(() => { location.hash = "#poopa-home"; window.__POOPA.reset(); });
    await page.waitForFunction((k) => Object.keys(JSON.parse(localStorage.getItem(k)).done).length === 0, KEY);
    await go("#poopa-home", "#screen-poopa-home");
    assert.equal(await page.locator(".poopa-book").count(), 1, "the old pyramids do not come back");
    await go("#poopa-play", "#screen-poopa-play"); await go("#poopa-home", "#screen-poopa-home");
    assert.deepEqual((await saved()).done, {});
  } finally { await b.close(); }
});

test("only a grown-up starts Poopa over: ⚙️ wants the word, a wrong one changes nothing", async () => {
  await open(3, 1);
  await go("#poopa-home", "#screen-poopa-home");
  await wait(400);
  await page.locator("#poopa-reset").click();
  await page.locator(".gate:not([hidden]) input").fill("no");
  await page.locator(".gate:not([hidden]) button").last().click().catch(() => {});
  assert.equal(Object.keys((await saved()).done).length, 2, "a wrong word changes nothing");
  await page.locator(".gate:not([hidden]) input").fill("reset");
  await page.keyboard.press("Enter");
  await page.waitForFunction((k) => Object.keys(JSON.parse(localStorage.getItem(k)).done).length === 0, KEY);
  assert.equal(await page.locator(".poopa-book").count(), 1);
  assert.equal(await S(() => window.__POOPA.state()), null, "the page parked in memory went too");
  const s = await saved();
  assert.ok(s.gen > 0 && s.at === null && s.seen.drag, "he still knows how to play");
  await S(() => { const g = document.querySelector(".gate:not([hidden])"); if (g) g.hidden = true; });
});

test("pictures that never arrive (offline, the first time) still leave a game he can play", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 778 } });
  try {
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", (e) => errs.push(String(e)));
    await p.route(/assets\/poopa\//, (r) => r.abort());
    await p.goto(baseURL + "#poopa-home", { waitUntil: "load" });
    await p.waitForFunction(() => window.__POOPA && window.__POOPA.ready());
    assert.match(await p.evaluate(() => document.querySelector("#screen-poopa-home").innerText), /a game by Josh/, "the words stand in for his lettering");
    await p.evaluate(() => { location.hash = "#poopa-play"; });
    await helpers(p);
    await p.waitForFunction(() => window.__POOPA.state());
    const ink = await p.evaluate(() => { window.__POOPA.pause(); window.__play(600, "s.eaten >= 2"); const c = document.querySelector(".poopa-page"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 100) n++; return [window.__POOPA.state().eaten, n]; });
    assert.ok(ink[0] >= 2 && ink[1] > 3000, `he eats, drawn plainly (${ink})`);
    assert.deepEqual(errs, []);
  } finally { await ctx.close(); }
});

test("pictures that come late (a slow road) dress his game the moment they arrive", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 778 } });
  try {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => pageErrors.push("late: " + e));
    let let_go; const gate = new Promise((r) => { let_go = r; });
    await p.route(/assets\/poopa\//, async (r) => { await gate; await r.continue(); });
    await p.goto(baseURL + "#poopa-home", { waitUntil: "domcontentloaded" });
    await p.locator(".poopa-book").first().waitFor({ state: "visible" });
    assert.equal(await p.locator(".poopa-title__pic").count(), 0, "fixture: they are not here yet");
    let_go();
    await p.locator(".poopa-title__pic").waitFor({ state: "visible" });
    assert.ok(await p.locator(".poopa-book canvas").count() >= 2 && await p.locator(".poopa-credits canvas").count() >= 1, "his books and his credits wear his drawings");
    await p.evaluate(() => { location.hash = "#poopa-play"; });
    await p.locator(".poopa-spit canvas").first().waitFor({ state: "visible" });
  } finally { await ctx.close(); }
});

test("the first time, a ghost finger shows him the way; it steps aside for his own and does not come back", async () => {
  await S((k) => { window.__POOPA.reset(); localStorage.removeItem(k); }, KEY);
  await go("#poopa-home", "#screen-poopa-home");
  await go("#poopa-play", "#screen-poopa-play");
  const spy = () => S(() => { const g = window.__POOPA.stage(); if (!g.__d) { g.__d = g.draw; g.draw = (s, d, e) => { window.__show = !!(e && e.show); return g.__d(s, d, e); }; } });
  await spy();
  await page.waitForFunction(() => window.__show === true, null, { timeout: 6000 });
  await touch("touchStart", [await at(50, 60)]);
  await touch("touchMove", [await at(52, 62)]);
  await page.waitForFunction(() => window.__show === false, null, { timeout: 2000 });
  await touch("touchEnd", []);
  await wait(1200);
  assert.equal(await S(() => window.__show), false);
  assert.equal((await saved()).seen.drag, true);
  // 👂 says what to do and shows it once more
  await S(() => { window.__POOPA.state().J.forEach((j) => { j.x = 20; j.y = 40; }); });
  await page.locator(".poopa-hear").click();
  await page.waitForFunction(() => window.__show === true, null, { timeout: 3000 });
});

test("turning the phone keeps his page: the whole oval fits either way, and nothing scrolls", async () => {
  await open(2, 1);
  const look = () => S(() => { const v = window.__POOPA.stage().view, c = document.querySelector(".poopa-page"); return { fits: v.ox >= -0.5 && v.oy >= -0.5 && v.ox + 100 * v.k <= c.clientWidth + 0.5 && v.oy + 140 * v.k <= c.clientHeight + 0.5, k: v.k, scroll: document.documentElement.scrollHeight - innerHeight, side: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
  const n = await S(() => window.__POOPA.state().page);
  const a = await look();
  try {
    await page.setViewportSize({ width: 778, height: 402 });
    await wait(250);
    const b = await look();
    for (const q of [a, b]) assert.ok(q.fits && q.k > 1.4 && q.side <= 0, JSON.stringify(q));
    assert.ok(a.scroll <= 0, "upright, the page never scrolls");
  } finally { await page.setViewportSize({ width: 402, height: 778 }); }
  await wait(200);
  assert.equal(await S(() => window.__POOPA.state().page), n);
  assert.ok((await look()).fits);
});

test("no uncaught page errors in the whole Poopa run", () => {
  assert.deepEqual(pageErrors, []);
});
