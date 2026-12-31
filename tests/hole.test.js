// 🕳️ Gobble Hole — browser tests (Chromium). They drive the REAL screen: the
// front door's fourth door, a real pointer drag that eats, tap-to-glide, the
// too-big bump, a grow and the meter's next picture, the win screen, the save
// and resume, sound gating, the loop pausing off-screen, and the double-tap
// echo guard — and, since the places became BIG worlds (PLAN_GOBBLE.md §9),
// the camera: it follows Gobble and stays on the island, the world is far
// bigger than the screen, a finger held to one side keeps him going, a grow
// zooms out, only what is on screen is drawn, the edge arrow finds the next
// bite, a fresh place opens with a look at the whole island, and the win pulls
// back to show all of it. The engine itself is proven headless in
// hole-logic.test.js; the shipped window.__HOLE hooks (the fort's __TD
// precedent) steer a greedy bot through the same engine and event path a
// finger uses.

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser, SAFARI, fingers } = require("./helpers");

let server, browser, context, page, baseURL;
const pageErrors = [];

before(async () => {
  ({ server, baseURL } = await startServer());
  browser = await launchBrowser();
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  // THE GAME HEARS AN EVENT AT ITS NEXT FRAME, and a busy machine can be a second away from one
  // (it was: "ice makes a sound" was red on GitHub after 450ms). So a test that hands it one waits
  // until it has been heard, and only then for what comes of it.
  await context.addInitScript(() => {
    window.__drained = async (ms) => {
      const nap = (t) => new Promise((r) => setTimeout(r, t));
      for (let k = 0; k < 320 && window.__HOLE.state().events.length; k++) await nap(25);
      await nap(ms);
    };
  });
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(baseURL, { waitUntil: "load" });
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

// Hop away first: setting the hash to the value it already has is a no-op, so
// the router would never run (a recorded fixture trap).
async function go(hash, sel) {
  await page.evaluate(() => { location.hash = "#__renav"; });
  await page.waitForTimeout(40);
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.locator(sel).waitFor({ state: "visible", timeout: 8000 });
}
// A screen that has just appeared ignores a finger for 350ms (the echo guard),
// so a test that TAPS waits the way a child who looked would. A fresh place
// opens with a 1.6s look at the whole island; a test that works out where
// things are ON SCREEN first ends that look (snap), exactly as a finger would.
// A place's door is on its LAND's page (§17: the home is four lands).
async function goLand(id) {
  const ld = await page.evaluate((sid) => window.HoleData.landOf(sid).id, id);
  await go("#hole-land-" + ld, "#screen-hole-land");
}
async function openScene(id, opts) {
  await page.evaluate((o) => window.__HOLE.reset(o), opts || { demoSeen: true });
  await goLand(id);
  await page.waitForTimeout(400);
  await page.locator(`.hole-door[data-scene="${id}"]`).click();
  // (a very slow machine takes the door's tap for the echo of the land's: then he taps again)
  await page.locator("#screen-hole-play").waitFor({ state: "visible", timeout: 6000 }).catch(() => page.locator(`.hole-door[data-scene="${id}"]`).click());
  await page.locator("#screen-hole-play").waitFor({ state: "visible" });
  await page.waitForFunction((sid) => window.__HOLE.scene() === sid, id);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__HOLE.snap());
}
const state = () => page.evaluate(() => {
  const s = window.__HOLE.state();
  return { eaten: s.eaten, total: s.total, level: s.hole.level, x: s.hole.x, y: s.hole.y, r: s.hole.r, tx: s.hole.tx, ty: s.hole.ty,
    won: s.won, done: s.done, tick: s.tick, W: s.W, H: s.H };
});
const cam = () => page.evaluate(() => window.__HOLE.camera());
// the canvas's box and its middle, in page coordinates
async function field() {
  const b = await page.locator(".hole-canvas").boundingBox();
  return { ...b, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
}

test("the front door's Gobble Hole door opens it, and 🚪 comes back", async () => {
  await page.evaluate(() => { location.hash = ""; });
  await page.locator("#screen-start").waitFor({ state: "visible" });
  assert.equal(await page.locator(".start-tile").count(), 10, "ten world doors (Josh's own POOPA is the first; 🎲 Game Night, 🔍 Seek & Find, 🎨 Color Book, 🧩 Puzzles and ✨ New Worlds joined after Gobble Hole)");
  const order = await page.evaluate(() => [...document.querySelectorAll(".start-tile")].map((t) => t.id));
  assert.equal(order.indexOf("start-hole"), order.indexOf("start-td") + 1, "the new door comes right after the fort's");
  const tile = page.locator("#start-hole");
  const box = await tile.boundingBox();
  assert.ok(box && box.width >= 75 && box.height >= 75, "a giant tap target");
  assert.equal(await page.locator("#start-hole .start-tile__art svg").count(), 1, "the door wears Gobble's drawing");
  await page.waitForTimeout(400);
  await tile.click();
  await page.locator("#screen-hole-home").waitFor({ state: "visible", timeout: 8000 });
  assert.ok(await page.evaluate(() => document.body.classList.contains("hole-mode")), "the Gobble theme is on");
  assert.equal(await page.locator(".hole-land").count(), await page.evaluate(() => window.HoleData.LANDS.length), "one big door per LAND");
  assert.equal(await page.locator(".hole-door").count(), await page.evaluate(() => window.HoleData.SCENES.length), "…and, on the lands' pages, one door per place");
  await page.waitForTimeout(400);
  await page.locator("#screen-hole-home .hole-exit").click();
  await page.locator("#screen-start").waitFor({ state: "visible", timeout: 8000 });
  assert.ok(!(await page.evaluate(() => document.body.classList.contains("hole-mode"))), "leaving drops the theme");
});

test("THE LANDS (§17): the home is one big door per land in an even grid, each saying how many of its places are finished; a land's page shows exactly its own places, kid-sized, in an even grid — every place in exactly one land — and 🏠 goes back up a level each time", async () => {
  // The owner doubled the places again (2026-10-08: 48), then added six for
  // Hero Night (2026-10-14: 54). That many doors
  // cannot be one screen of kid-sized targets, so the home is the LANDS (the
  // model Josh knows from his launcher: a category, then its games), each a
  // picture for a non-reader. mobile.test.js measures every size, with the
  // real insets, on the real engine.
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
  await go("#hole-home", "#screen-hole-home");
  await page.evaluate(() => scrollTo(0, 0));
  const D = await page.evaluate(() => ({ lands: window.HoleData.LANDS, n: window.HoleData.SCENES.length }));
  const h = await page.evaluate(() => {
    const L = [...document.querySelectorAll(".hole-land")].map((b) => ({ id: b.dataset.land, r: b.getBoundingClientRect().toJSON(), stars: b.querySelector(".hole-land__stars").textContent }));
    const g = document.querySelector(".hole-lands").getBoundingClientRect();
    // rows: no row is ragged (five lands are three over two, §19)
    const rows = new Map();
    for (const x of L) { const k = Math.round(x.r.top); rows.set(k, (rows.get(k) || []).concat([x.r])); }
    const ragged = [...rows.values()].filter((row) => Math.abs(Math.min(...row.map((r) => r.left)) - g.left) > 1.5 ||
      Math.abs(Math.max(...row.map((r) => r.right)) - g.right) > 1.5 || Math.max(...row.map((r) => r.width)) - Math.min(...row.map((r) => r.width)) > 1.5).length;
    return { L, rows: rows.size, ragged, total: document.querySelector(".hole-total").textContent, sw: document.documentElement.scrollWidth, vw: innerWidth };
  });
  assert.deepEqual(h.L.map((x) => x.id), D.lands.map((l) => l.id), "one door per land, in the lands' order");
  assert.equal(h.ragged, 0, "every row of land doors spans the whole grid, its doors one width (" + h.L.length + " in " + h.rows + " rows)");
  assert.ok(h.rows <= 2, "the land doors are two rows at most (" + h.rows + ")");
  assert.ok(h.L.every((x) => x.r.width >= 75 && x.r.height >= 75 && x.r.bottom <= 844), "every land door is a big target, all on the first screen");
  for (const x of h.L) assert.match(x.stars, /^⭐ 0 \/ \d+$/, x.id + " says how many of its places are finished (" + x.stars + ")");
  assert.match(h.total, new RegExp("⭐ 0 / " + D.n + "$"), "…and the home how many of ALL of them (" + h.total + ")");
  assert.ok(h.sw <= h.vw, "the home never scrolls sideways");
  // every place is in exactly ONE land, and every land holds the same number
  const all = D.lands.flatMap((l) => l.places);
  assert.equal(new Set(all).size, all.length, "no place is in two lands");
  assert.equal(all.length, D.n, "every place is in a land");
  // a land holds six places or twelve (Hero Night, §19, is six): each fills
  // its page evenly, which the page check below measures
  for (const ld of D.lands) assert.ok(ld.places.length === 6 || ld.places.length === 12, ld.id + " holds six places or twelve (" + ld.places.length + ")");
  // each land's page: exactly its places
  for (const ld of D.lands) {
    await page.waitForTimeout(400);
    await page.locator('.hole-land[data-land="' + ld.id + '"]').click();
    await page.locator("#screen-hole-land").waitFor({ state: "visible" });
    const m = await page.evaluate(() => {
      const doors = [...document.querySelectorAll("#screen-hole-land .hole-door")].filter((b) => !b.hidden);
      const R = doors.map((b) => b.getBoundingClientRect());
      return {
        ids: doors.map((b) => b.dataset.scene), title: document.querySelector(".hole-landtitle").textContent,
        cols: new Set(R.map((r) => Math.round(r.left))).size,
        minW: Math.min(...R.map((r) => r.width)), minH: Math.min(...R.map((r) => r.height)),
        sw: document.documentElement.scrollWidth, vw: innerWidth,
        boxed: doors.every((b) => b.getClientRects().length > 0),
      };
    });
    assert.deepEqual(m.ids, ld.places, ld.id + ": its page shows exactly its own places, in order");
    assert.equal(m.title, ld.name, ld.id + ": the page is titled with the land's name");
    assert.equal(m.ids.length % m.cols, 0, ld.id + ": its doors fill the grid evenly (" + m.ids.length + " in " + m.cols + " columns)");
    assert.ok(m.minW >= 75 && m.minH >= 75, ld.id + ": every door is a kid-sized target (" + Math.round(m.minW) + "x" + Math.round(m.minH) + ")");
    assert.ok(m.sw <= m.vw, ld.id + ": the page never scrolls sideways");
    // 🏠 goes back to the lands
    await page.waitForTimeout(400);
    await page.locator("#screen-hole-land .hole-landback").click();
    await page.locator("#screen-hole-home").waitFor({ state: "visible" });
  }
  // a place's 🏠 goes back to ITS land (not all the way home), and the last
  // place of the last land opens from its door
  const lastLand = D.lands[D.lands.length - 1], lastId = lastLand.places[lastLand.places.length - 1];
  await goLand(lastId);
  const last = page.locator('.hole-door[data-scene="' + lastId + '"]');
  await last.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await last.click();
  await page.waitForFunction((sid) => window.__HOLE.scene() === sid, lastId, { timeout: 8000 });
  await page.waitForTimeout(400);
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  assert.equal(await page.locator(".hole-landtitle").textContent(), lastLand.name, "🏠 from a place returns to its own land");
  // the counts must MOVE: a fresh save reads ⭐ 0 on every door, which a door
  // that counts nothing satisfies too. Finish a place in the SECOND land and
  // only that land, and the total, say so.
  const won = D.lands[1].places[0];
  await openScene(won);
  await page.evaluate(() => window.__HOLE.autoplay(60 * 200, { until: "win" }));
  assert.ok(await page.evaluate(() => window.__HOLE.state().won), "fixture: " + won + " was finished");
  await go("#hole-home", "#screen-hole-home");
  const after = await page.evaluate(() => ({
    L: [...document.querySelectorAll(".hole-land")].map((b) => b.querySelector(".hole-land__stars").textContent),
    total: document.querySelector(".hole-total").textContent,
  }));
  D.lands.forEach((ld, i) => assert.equal(after.L[i], "⭐ " + (i === 1 ? 1 : 0) + " / " + ld.places.length, ld.id + " counts the places finished in IT (" + after.L[i] + ")"));
  assert.match(after.total, new RegExp("⭐ 1 / " + D.n + "$"), "…and the home counts all of them (" + after.total + ")");
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
  await page.evaluate(() => scrollTo(0, 0));
});

test("EVERY place opens and draws: its floor, ALL its ground features in the opening look, and its things", async () => {
  // The engine tests prove each feature a place declares HAS a drawing; this
  // draws them, on the real canvas. The opening look shows the whole island,
  // so every feature must be in view and drawn — a feature that throws, or
  // whose box lands OFF the island (so the cull drops it), shows up here.
  // A NaN box does NOT: every cull comparison against NaN is false, so it is
  // never culled and still draws. The engine test's `b.every(Number.isFinite)`
  // carries that case, and is the one that goes red on it.
  const errs = pageErrors.length;
  const ids = await page.evaluate(() => window.HoleData.SCENES.map((d) => d.id));
  for (const id of ids) {
   let r;
   // (the look rests on the whole island for little more than half a second: a very slow machine may
   // show none of it, and then the place is opened again. One that never shows it all is still red)
   for (let go = 0; go < 4 && !(r && r.drawn.ok && r.drawn.objects === r.standing && r.drawn.decals === r.decals); go++) {
    await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    await goLand(id);
    await page.waitForTimeout(400);
    r = await page.evaluate(async (sid) => {
      document.querySelector('.hole-door[data-scene="' + sid + '"]').click();
      for (let i = 0; i < 50 && window.__HOLE.scene() !== sid; i++) await new Promise((res) => setTimeout(res, 20));
      // (the look is of the whole island only for its first moments: a slow machine's second frame may already be flying in, so: the frame that showed the most)
      let i, c, standing; // (counted at that same moment: he may gulp a starter at the next)
      for (let k = 0; k < 6; k++) { await new Promise((res) => requestAnimationFrame(res)); const q = window.__HOLE.info(); if (!i || !i.drawn.ok || q.drawn.decals > i.drawn.decals || (q.drawn.decals === i.drawn.decals && q.drawn.objects > i.drawn.objects)) { i = q; c = window.__HOLE.camera(); standing = window.__HOLE.state().objects.filter((o) => o.st === window.HoleLogic.IDLE).length; } }
      const def = window.HoleData.SCENES.find((d) => d.id === sid);
      return { scene: window.__HOLE.scene(), intro: c.intro, drawn: i.drawn, decals: def.decals.length, inkless: i.inkless,
        standing, air: i.air, wantAir: def.air[0] };
    }, id);
   }
    assert.equal(r.scene, id, "fixture: " + id + " opened");
    assert.ok(r.intro, id + ": a fresh place opens with the look at the whole island");
    assert.ok(r.drawn.ok && r.drawn.ground, id + ": the island and its floor are drawn");
    assert.equal(r.drawn.decals, r.decals, id + ": every ground feature is drawn in the look at the whole island (" + r.drawn.decals + " of " + r.decals + ")");
    // everything standing is in that look (a surprise still in its box is not)
    assert.ok(r.standing >= 250, "fixture: " + id + " is a big place (" + r.standing + " things standing)");
    assert.equal(r.drawn.objects, r.standing, id + ": the whole place is drawn in that look (" + r.drawn.objects + " of " + r.standing + " things)");
    assert.equal(r.inkless, 0, id + ": every picture has ink (none fell back to a coloured ball)");
    // …and once its pictures are here, the same look again made of them: every floor, path, pond and wall
    // (two courts had no colour of their own: nothing said so until the ground was made of something)
    await page.waitForFunction(() => !window.__HOLE.info().waiting, null, { timeout: 20000 });
    const m = await page.evaluate(() => { window.__HOLE.snap(); const i = window.__HOLE.info(); return { floor: i.floor, stuff: i.stuff }; });
    assert.deepEqual(m, { floor: "picture", stuff: "here" }, id + ": its ground is made of pictures");
    // its weather is in the air from the first frame (§15.4)
    assert.equal(r.air.kind, r.wantAir, id + ": its air is its own (" + r.wantAir + ")");
    assert.ok(r.air.drawn >= 2, id + ": its " + r.wantAir + " is drawn (" + r.air.drawn + " specks)");
    // …and it PAINTS: the same frame drawn with its air and without it differ
    // (a counter proves the loop ran, not that a speck reached the screen).
    // Measured against a CONTROL, because a frame is not steady for a draw or
    // two after the picture changes: in the toy room two identical draws in a
    // row differed by 2919 px, then 1746, then 18, then 0, and the first frame
    // without the air after one with it differed by 21. Every canvas call,
    // with its whole state and its coordinates, was identical each time, so
    // it is the browser's rasteriser warming up on the thin plank seams — and
    // an unsteady frame passed this check with the air drawing nothing at all.
    // So each picture is drawn until two frames in a row agree: without the
    // air, then with it, then without it again. The two without it must be the
    // same, and the one with it must not.
    // Over its own CYCLE, not one frozen frame. Sparkles are sparse — a phone
    // gets 8, a third of them in the off-screen margin, each dark for a third
    // of its 2.4s twinkle — so at a single moment the Water Park's one or two
    // on-screen sparkles were sometimes all dark: 2 of 150 measurements
    // painted 0 px and 12 under the 30 px bar, and CI caught one. So it is
    // measured up to 8 times, 320ms apart (one twinkle and a bit), stopping at
    // the first that paints: 0 of 60 runs needed more than 2, and a weather
    // that draws nothing still fails all 8.
    const paintOnce = () => page.evaluate(() => {
      const def = window.HoleData.SCENES.find((d) => d.id === window.__HOLE.scene());
      const cv = document.querySelector("#screen-hole-play .hole-canvas"), c = cv.getContext("2d");
      const grab = () => c.getImageData(0, 0, cv.width, cv.height).data;
      const diff = (a, b) => {
        let n = 0;
        for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) n++;
        return n;
      };
      const keep = def.air;
      const settle = (air) => {
        def.air = air ? keep : null;
        let prev = null;
        for (let i = 0; i < 12; i++) { window.__HOLE.snap(); const g = grab(); if (prev && diff(prev, g) === 0) return g; prev = g; }
        return null;
      };
      const without = settle(false), withAir = settle(true), again = settle(false);
      def.air = keep; window.__HOLE.snap();
      if (!without || !withAir || !again) return { settled: false };
      return { settled: true, control: diff(without, again), n: diff(withAir, without) };
    });
    let best = -1, tries = 0, clean = 0, noisy = [];
    for (; tries < 8 && best < 30; tries++) {
      if (tries) await page.waitForTimeout(320);
      const painted = await paintOnce();
      assert.ok(painted.settled, id + ": fixture: each picture comes out the same twice in a row within 12 draws");
      // the control is usually 0; in a full run Music Land once came back with
      // 3 px that settled differently (the same 1-12 px class the swirl test
      // measures), and on CI's WebKit the castle once with 19. A try whose
      // control is noisy cannot measure the air, so it is thrown away and the
      // next moment of the cycle is tried; at least one try must be clean.
      if (painted.control > 12) { noisy.push(painted.control); continue; }
      clean++;
      best = Math.max(best, painted.n);
    }
    assert.ok(clean > 0, id + ": fixture: the frame without its air never came out the same before and after the one with it (" + noisy.join(", ") + " px differ)");
    assert.ok(best >= 30, id + ": its " + r.wantAir + " paints the screen (at most " + best + " px change with it, over " + tries + " moments of its cycle)");
    // …and it plays: a few bites through the real event path
    const p = await page.evaluate(() => window.__HOLE.autoplay(60 * 3));
    assert.ok(p.eaten >= 3, id + ": Gobble eats in it (" + p.eaten + " in 3s)");
  }
  assert.deepEqual(pageErrors.slice(errs), [], "no page errors drawing any place");
});

test("the FINALE (§15.5): fireworks burst over the island in the place's own colours, a burst of its own weather blows out of Gobble, and each firework pops — none of it under reduced motion, and no weather either", async () => {
  // Won through the real event path; the renderer owns the fireworks' timing
  // and hands the page the burst times, so the pops are counted against
  // HoleRender.FIREWORKS rather than a second list.
  const FW = await page.evaluate(() => window.HoleRender.FIREWORKS);
  const winAndWatch = (ms) => page.evaluate(async (a) => {
    const A = window.JoshAudio;
    window.__pops = 0; let counting = false;
    A.__play = A.__play || A.play;
    A.play = (name) => { if (counting && name === "firework") window.__pops++; };
    A.setMuted(false);
    window.__HOLE.autoplay(60 * 200, { until: "win" });
    counting = true;
    const seen = { fw: 0, burst: 0, left: 0, air: 0 };
    const t0 = performance.now();
    while (performance.now() - t0 < a.ms) {
      await new Promise((r) => requestAnimationFrame(r));
      const f = window.__HOLE.info().fireworks;
      seen.fw = Math.max(seen.fw, f.drawn); seen.burst = Math.max(seen.burst, f.burst); seen.left = Math.max(seen.left, f.left);
      seen.air = Math.max(seen.air, window.__HOLE.info().air.drawn);
    }
    seen.pops = window.__pops;
    seen.won = window.__HOLE.state().won;
    return seen;
  }, { ms });
  const restore = () => page.evaluate(() => { const A = window.JoshAudio; if (A.__play) A.play = A.__play; A.setMuted(true); });
  const last = Math.max(...FW.at) + FW.rise;
  assert.ok(last <= 2, "fixture: every firework bursts within 2s of the win (" + last + "s)");
  try {
    await openScene("party");
    const r = await winAndWatch((last + 0.4) * 1000);
    assert.ok(r.won, "fixture: the party was won");
    assert.equal(r.left, FW.at.length, "all " + FW.at.length + " fireworks are launched: " + JSON.stringify(r));
    assert.ok(r.fw >= 2, "fireworks are DRAWN, several at once at their height: " + JSON.stringify(r));
    assert.ok(r.burst >= 10, "a burst of the place's own weather blows out of Gobble: " + JSON.stringify(r));
    assert.equal(r.pops, FW.at.length, "one pop for each firework, as it bursts: " + JSON.stringify(r));
  } finally { await restore(); }
  // under reduced motion: no weather, no fireworks, no burst — and so no pops
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await openScene("party");
    await frames(3);
    assert.equal(await page.evaluate(() => window.__HOLE.info().air.drawn), 0, "no drifting weather under reduced motion");
    const r = await winAndWatch((last + 0.4) * 1000);
    assert.ok(r.won, "fixture: the party was won");
    assert.deepEqual([r.left, r.fw, r.burst, r.air, r.pops], [0, 0, 0, 0, 0], "nothing launched, drawn or popped under reduced motion: " + JSON.stringify(r));
  } finally {
    await restore();
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
});

test("SUPER SLURP (§15.6): ten in a row and a SWIRL spins round him, as wide as his pull now reaches, with things streaking in — still drawn under reduced motion — and it has its own whoosh, while the sparkle stays at five", async () => {
  // The picture comes from a REAL run of gulps: the bot plays until one goes
  // off. Each frame is drawn until two in a row agree (the rasteriser warms
  // up for a draw or two after the picture changes), with the slurp and
  // without it, and the two without it must be the same.
  for (const reduce of [false, true]) {
    if (reduce) await page.emulateMedia({ reducedMotion: "reduce" });
    try {
      await openScene("toyroom");
      const r = await page.evaluate(() => {
        const H = window.__HOLE;
        H.autoplay(60 * 90, { until: "slurp" });
        const st = H.state();
        const on = st.slurpT, first = H.info().slurp;
        // a few more steps: things past the magnet's own reach come streaking
        let streaks = 0;
        for (let i = 0; i < 30 && st.slurpT > 0.5 && !streaks; i++) { H.autoplay(1); streaks = H.info().slurp.streaks; }
        const cv = document.querySelector("#screen-hole-play .hole-canvas"), c = cv.getContext("2d");
        const grab = () => c.getImageData(0, 0, cv.width, cv.height).data;
        const diff = (a, b) => {
          let n = 0;
          for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) n++;
          return n;
        };
        const keep = st.slurpT;
        const settle = (t) => {
          st.slurpT = t;
          let prev = null;
          for (let i = 0; i < 12; i++) { H.snap(); const g = grab(); if (prev && diff(prev, g) === 0) return g; prev = g; }
          return null;
        };
        // the SWIRL's own pixels: with no thing streaking in (the streaks and
        // the faint ring at the swirl's edge would clear any bar by themselves)
        const zooming = st.objects.filter((q) => q.zoom);
        for (const q of zooming) q.zoom = 0;
        const off = settle(0), withIt = settle(1), again = settle(0);
        const offInfo = H.info().slurp;
        for (const q of zooming) q.zoom = 1;
        st.slurpT = keep; H.snap();
        const settled = !!(off && withIt && again);
        return { on, first, streaks, offInfo, settled, control: settled ? diff(off, again) : -1, n: settled ? diff(withIt, off) : -1 };
      });
      const tag = reduce ? " (reduced motion)" : "";
      assert.ok(r.on > 0, "fixture: a real run of gulps set off a super slurp" + tag);
      assert.ok(r.first.on, "the frame knows it is on" + tag);
      assert.equal(r.first.arms, 4, "a swirl of four arms spins round him" + tag + ": " + JSON.stringify(r.first));
      assert.ok(r.streaks >= 1, "things past the magnet's own reach come streaking in" + tag + " (" + r.streaks + ")");
      assert.deepEqual([r.offInfo.on, r.offInfo.arms, r.offInfo.streaks], [false, 0, 0], "with it over, no swirl and no streaks" + tag);
      assert.ok(r.settled, "fixture: each picture comes out the same twice in a row within 12 draws" + tag);
      // After a big swirl the rasteriser settles a few pixels differently on
      // the floor's thin plank seams (measured 1-12 px, one row along a seam;
      // a frame-to-frame state leak was ruled out by its own test below).
      assert.ok(r.control <= 40, "fixture: the frame without it is the same before and after, but for seam warm-up" + tag + " (" + r.control + " px)");
      // Measured at this size: the swirl changes ~10,200 px, and with its
      // arms drawn invisible the faint ring at its edge still changes ~2,200.
      // The bar sits between, so only the arms can clear it.
      assert.ok(r.n >= 6000, "the swirl's arms PAINT the screen" + tag + " (" + r.n + " px change with it)");
    } finally {
      if (reduce) await page.emulateMedia({ reducedMotion: "no-preference" });
    }
  }
  // THE SOUND: a run of gulps through the real drain sparkles once, at five
  // (as it always has) — the tenth is the super slurp's, and its whoosh runs
  // all the way up the scale
  await openScene("toyroom");
  try {
    const heard = await page.evaluate(async () => {
      const A = window.JoshAudio, D = window.HoleData, L = window.HoleLogic;
      const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
      const st = window.__HOLE.state();
      const e = st.objects.map((o) => o.e).find((x) => D.tasteOf(x) === null);
      // a QUIET place: nothing left for the magnet to pull in, so the only
      // sounds are the events driven here (a real gulp or grow would sound too)
      for (const o of st.objects) if (o.st === L.IDLE) o.st = L.GONE;
      await sleep(600);
      A.__play = A.__play || A.play;
      window.__tones = [];
      A.play = (name, o) => { window.__tones.push((o && o.freq) || name); };
      A.setMuted(false);
      for (let c = 0; c <= 10; c++) { st.events.push({ type: "eat", id: 90000 + c, e, r: 2, tier: 1, combo: c }); await sleep(40); }
      await window.__drained(350);
      const gulps = window.__tones.slice();
      window.__tones = [];
      st.events.push({ type: "slurp" });
      await window.__drained(400);
      return { e, gulps, slurp: window.__tones.slice() };
    });
    assert.ok(heard.e, "fixture: a thing with no taste to gulp");
    const sparkles = heard.gulps.filter((f) => Math.abs(f - 1318.5) < 0.01).length;
    assert.equal(sparkles, 1, "the run sparkles once, at five — not again at ten (" + JSON.stringify(heard.gulps) + ")");
    assert.equal(heard.slurp[0], "slurp", "the super slurp SLURPS: " + JSON.stringify(heard.slurp));
    const run = heard.slurp.filter((f) => typeof f === "number");
    assert.ok(run.length >= 8 && run.length === heard.slurp.length - 1, "…with a run of notes (" + run.length + ")");
    assert.ok(run.every((f, i) => i === 0 || f > run[i - 1]), "…all the way up the scale: " + JSON.stringify(run));
  } finally {
    await page.evaluate(() => { const A = window.JoshAudio; if (A.__play) A.play = A.__play; A.setMuted(true); });
  }
});

test("a frame never depends on what the frame before LEFT BEHIND: whatever caps, joins, alpha or dashes the canvas was left with, the same state draws the same picture", async () => {
  // Several strokes leave round caps or joins set (the cave ends every frame
  // on a round join), so without a reset at the top of each frame a picture
  // was partly a picture of whatever the frame before happened to draw last:
  // measured 1794 px different in the toy room, 718 in the cave.
  for (const id of ["toyroom", "cave", "party"]) {
    await openScene(id);
    const r = await page.evaluate(() => {
      const H = window.__HOLE;
      H.autoplay(60 * 4);
      const cv = document.querySelector("#screen-hole-play .hole-canvas"), c = cv.getContext("2d");
      const grab = () => c.getImageData(0, 0, cv.width, cv.height).data;
      const diff = (a, b) => { let n = 0; for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) n++; return n; };
      const settle = (leave) => { let prev = null; for (let i = 0; i < 12; i++) { leave(); H.snap(); const g = grab(); if (prev && diff(prev, g) === 0) return g; prev = g; } return null; };
      const tidy = () => { c.lineCap = "butt"; c.lineJoin = "miter"; c.globalAlpha = 1; c.setLineDash([]); c.globalCompositeOperation = "source-over"; };
      const messy = () => { c.lineCap = "round"; c.lineJoin = "round"; c.globalAlpha = 0.6; c.setLineDash([5, 4]); c.lineDashOffset = 2; c.globalCompositeOperation = "multiply"; c.textAlign = "center"; c.textBaseline = "top"; };
      const a = settle(tidy), b = settle(messy), a2 = settle(tidy);
      tidy(); H.snap();
      return { ok: !!(a && b && a2), control: a && a2 ? diff(a, a2) : -1, left: a && b ? diff(a, b) : -1 };
    });
    assert.ok(r.ok, id + ": fixture: each picture settles within 12 draws");
    assert.ok(r.control <= 40, id + ": fixture: the same state draws the same picture (" + r.control + " px)");
    assert.ok(r.left <= 40, id + ": a canvas left messy by the frame before draws the same picture (" + r.left + " px different)");
  }
});

test("the first time, a ghost hand SHOWS him how — Gobble eats a bite with no input at all", async () => {
  await openScene("toyroom", {});                       // a fresh save: demo not yet seen
  await page.locator(".hole-hand").waitFor({ state: "visible", timeout: 4000 });
  await page.waitForFunction(() => window.__HOLE.state().eaten >= 1, null, { timeout: 6000 });
  await page.waitForFunction(() => !window.__HOLE.demo(), null, { timeout: 4000 });
  assert.ok(await page.locator(".hole-hand").isHidden(), "the hand goes away once the bite is eaten");
  assert.equal((await page.evaluate(() => window.__HOLE.save())).demo, true, "…and it is remembered");
  // 👂 shows it again whenever he asks
  await page.locator(".hole-hear").click();
  assert.ok(await page.evaluate(() => window.__HOLE.demo()), "👂 replays the demo");
});

test("a REAL drag: put a finger on Gobble and drag him onto a bite — it is eaten", async () => {
  await openScene("picnic");
  const s0 = await state();
  // a finger resting on his middle sends him nowhere: he heads for the spot
  // under the finger, and that spot is where he already is
  const grab = await page.evaluate(() => {
    const h = window.__HOLE.state().hole;
    return window.__HOLE.toScreen(h.x, h.y);
  });
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.waitForTimeout(250);
  const held = await state();
  assert.ok(Math.hypot(held.x - s0.x, held.y - s0.y) < 0.5, "a finger resting on Gobble keeps him where he is (" + Math.hypot(held.x - s0.x, held.y - s0.y).toFixed(2) + ")");
  // drag toward the nearest bite, slowly, like a finger
  const to = await page.evaluate(() => {
    const st = window.__HOLE.state(), h = st.hole;
    const bite = st.objects.find((o) => o.starter && o.st === 0);
    return window.__HOLE.toScreen(bite.x + h.r * 0.5, bite.y);
  });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.waitForTimeout(900);
  await page.mouse.up();
  const s1 = await state();
  assert.ok(s1.eaten > s0.eaten, "the drag ate something (" + s0.eaten + " -> " + s1.eaten + ")");
  assert.ok(Math.hypot(s1.x - s0.x, s1.y - s0.y) > 3, "Gobble moved with the finger");
});

test("tap anywhere and Gobble GLIDES there; a second finger is ignored", async () => {
  await openScene("build");
  const s0 = await state();
  // a spot he can SEE: up and to the left of him, on screen
  const f = await field();
  const spot = { screen: { x: f.cx - f.width * 0.3, y: f.cy - f.height * 0.3 } };
  spot.world = await page.evaluate((p) => window.__HOLE.worldAt(p.x, p.y), spot.screen);
  await page.mouse.click(spot.screen.x, spot.screen.y);
  await page.waitForTimeout(1600);
  const s1 = await state();
  const d0 = Math.hypot(s0.x - spot.world.x, s0.y - spot.world.y);
  const d1 = Math.hypot(s1.x - spot.world.x, s1.y - spot.world.y);
  assert.ok(d1 < d0 * 0.25, "Gobble glided to the tapped spot (" + d0.toFixed(1) + " -> " + d1.toFixed(1) + ")");
  // a secondary pointer (a second finger) must not steer him
  const before2 = await state();
  await page.evaluate(() => {
    const cv = document.querySelector(".hole-canvas"), r = cv.getBoundingClientRect();
    cv.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 7, isPrimary: false, pointerType: "touch", clientX: r.left + 10, clientY: r.top + 10, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(700);
  const after2 = await state();
  assert.ok(Math.hypot(after2.x - before2.x, after2.y - before2.y) < 1, "a second finger is ignored");
});

test("a thing that is TOO BIG wobbles and bumps — it is never eaten, and nothing fails", async () => {
  await openScene("toyroom");
  // the NEAREST big thing: a place is several screens across now
  const big = await page.evaluate(() => {
    const st = window.__HOLE.state(), h = st.hole;
    const o = st.objects.filter((ob) => ob.tier === 3).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
    window.__HOLE.moveTo(o.x, o.y);
    return o.id;
  });
  const before = await state();
  await page.waitForFunction(() => (window.__HOLE.counts().bump || 0) >= 1, null, { timeout: 8000 });
  const o = await page.evaluate((id) => window.__HOLE.state().objects[id].st, big);
  assert.equal(o, 0, "the big thing is still standing");
  const after = await state();
  assert.ok(after.level >= before.level && after.eaten >= before.eaten && after.r >= before.r,
    "a bump costs nothing — Gobble keeps his size and everything he ate");
});

test("growing: the meter ends in a PICTURE of the next thing he can eat, and it changes on a grow", async () => {
  await openScene("picnic");
  const icon = () => page.locator(".hole-meter__next").textContent();
  const tier = (t) => page.evaluate((k) => window.HoleData.SCENES.find((d) => d.id === "picnic").tiers[k - 1].items[0][0], t);
  assert.equal(await icon(), await tier(2), "at the start it shows a tier-2 thing");
  await page.evaluate(() => window.__HOLE.autoplay(60 * 30, { until: { level: 1 } }));
  assert.equal((await state()).level, 1, "Gobble grew");
  assert.equal(await icon(), await tier(3), "after the grow it shows a tier-3 thing");
  assert.match(await page.locator(".hole-meter").getAttribute("aria-label"), /percent/, "the meter says what it means");
  await page.evaluate(() => window.__HOLE.autoplay(60 * 60, { until: { level: 5 } }));
  const fin = await page.evaluate(() => window.HoleData.SCENES.find((d) => d.id === "picnic").finale.e);
  assert.equal(await icon(), fin, "at the top size it shows the finale — go and eat it!");
  assert.ok(await page.evaluate(() => document.querySelector(".hole-meter").classList.contains("hole-meter--ready")), "…and it pulses");
});

test("the WIN: the vortex slurps everything, Josh's buddy cheers, ⭐ is saved, ▶ goes on and 🔁 replays", async () => {
  // the LAST place, so ▶ wraps round to the first
  const [lastId, firstId, firstDoor] = await page.evaluate(() => { const S = window.HoleData.SCENES; return [S[S.length - 1].id, S[0].id, S[0].door]; });
  await openScene(lastId);
  const total = (await state()).total;
  await page.evaluate(() => window.__HOLE.autoplay(60 * 120));
  const s = await state();
  assert.ok(s.won && s.done, "the scene was finished");
  assert.equal((await page.evaluate(() => window.__HOLE.save())).done[lastId], true, "the ⭐ is recorded");
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 4000 });
  assert.equal(await page.locator(".hole-win__n").textContent(), String(total), "the count says how much Gobble ate");
  assert.equal(await page.locator(".hole-win__wall > span").count(), total, "a wall of everything he ate");
  const btns = await page.evaluate(() => [...document.querySelectorAll(".hole-win__row .btn-big")].map((b) => {
    const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.x, r: r.right };
  }));
  assert.equal(btns.length, 2);
  for (const b of btns) assert.ok(b.w >= 75 && b.h >= 75, "the win buttons are big (" + Math.round(b.w) + "x" + Math.round(b.h) + ")");
  assert.ok(btns[1].x - btns[0].r >= 14, "…and apart");
  assert.ok((await page.locator(".hole-next").textContent()).includes(firstDoor), "▶ shows the next place's door (the last place wraps round to the first)");
  await page.waitForTimeout(400);
  await page.locator(".hole-next").click();
  await page.waitForFunction((id) => window.__HOLE.scene() === id, firstId);
  assert.ok(await page.locator(".hole-win").isHidden(), "the win screen goes away");
  assert.equal((await state()).eaten, 0, "a fresh place");
  // 🔁 plays the same place again from the start
  await page.evaluate(() => window.__HOLE.autoplay(60 * 120));
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 4000 });
  await page.waitForTimeout(400);
  await page.locator(".hole-again").click();
  await page.waitForFunction((id) => window.__HOLE.scene() === id && window.__HOLE.state().eaten === 0, firstId);
  // back to its land: 🏠 goes to the land of the place he was in
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  const backTo = await page.evaluate(() => location.hash);
  assert.equal(backTo, "#hole-land-" + (await page.evaluate((id) => window.HoleData.landOf(id).id, firstId)), "🏠 goes back to the place's own land");
  // both finished places wear a ⭐, each on its own land's page
  for (const id of [lastId, firstId]) {
    await goLand(id);
    assert.ok(await page.locator(`.hole-door[data-scene="${id}"] .hole-door__star`).isVisible(), id + " wears its ⭐");
  }
  await goLand("picnic");
  assert.ok(await page.locator('.hole-door[data-scene="picnic"] .hole-door__star').isHidden(), "an unfinished place does not");
});

test("back from another app, or the phone turned, before the next frame: he is drawn at the right time, never with a mouth narrower than nothing", async () => {
  // Found in Safari's engine: while the game stands still there is no last frame, and a picture asked
  // for just then was drawn "at time 0", when his last bounce was still far in the future. His mouth
  // came out narrower than nothing: the canvas refused, and the picture stopped half way.
  await openScene("sports");
  const r = await page.evaluate(async () => {
    const H = window.__HOLE, P = CanvasRenderingContext2D.prototype, was = P.ellipse, bad = [];
    let away = false, bounced = 0, drawn = 0;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => away });
    P.ellipse = function (x, y, a, b) { drawn += 1; if (a < 0 || b < 0) bad.push([a, b].map(Math.round).join(" x ")); return was.apply(this, arguments); };
    try {
      for (let k = 0; k < 24; k++) {
        H.autoplay(60, { snap: false });
        await new Promise((ok) => setTimeout(ok, 23)); // (each time at another moment of the bounce)
        for (const a of [true, false]) { away = a; document.dispatchEvent(new Event("visibilitychange")); }
        try { H.snap(); } catch (e) { bad.push(e.name); }
        bounced = Math.max(bounced, H.state().eaten); // (the most in one go: a slow machine can finish the place, and start it again near the end)
        if (H.state().done) H.start("sports", { fresh: true });
      }
    } finally { P.ellipse = was; delete document.hidden; }
    return { bad: bad.slice(0, 4), bounced, drawn };
  });
  assert.ok(r.bounced > 20 && r.drawn > 500, "fixture: he ate his way through a place full of balls " + JSON.stringify(r));
  assert.deepEqual(r.bad, [], "his mouth is never narrower than nothing");
});

test("▶ after a win CARRIES ON a place he left half-eaten — winning one place never wipes another", async () => {
  // Half-eat the picnic and leave it: it is the place ▶ leads to after the
  // toy room. (openScene resets the save, so the toy room is opened by its
  // door directly — a second openScene would wipe the picnic.)
  await openScene("picnic");
  await page.evaluate(() => window.__HOLE.autoplay(150));
  // stop him where he is and let anything falling finish falling
  await page.evaluate(() => { const h = window.__HOLE.state().hole; window.__HOLE.moveTo(h.x, h.y); });
  await page.waitForTimeout(1500);
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  const saved = (await page.evaluate(() => window.__HOLE.save())).runs.picnic;
  assert.ok(saved && saved.eaten.length >= 3, "fixture: the picnic was left half-eaten (" + (saved && saved.eaten.length) + " eaten)");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="toyroom"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "toyroom");
  await page.evaluate(() => window.__HOLE.autoplay(60 * 120));
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 4000 });
  assert.match(await page.locator(".hole-next").textContent(), /🧺/, "fixture: ▶ leads to the picnic (its door is 🧺)");
  await page.waitForTimeout(400);
  await page.locator(".hole-next").click();
  await page.waitForFunction(() => window.__HOLE.scene() === "picnic");
  // GONE, not "not standing": a surprise still inside its box (a picnic tree's
  // fruit) is HIDDEN, and was never eaten
  const gone = await page.evaluate(() => window.__HOLE.state().objects.filter((o) => o.st === window.HoleLogic.GONE).map((o) => o.id).sort((a, b) => a - b));
  assert.deepEqual(gone, [...saved.eaten].sort((a, b) => a - b),
    "▶ must carry on the half-eaten picnic, not wipe it (" + gone.length + " gone, " + saved.eaten.length + " were eaten)");
  assert.ok((await page.evaluate(() => window.__HOLE.save())).done.toyroom, "…and the toy room still wears its ⭐");
});

test("progress is KEPT: leaving and coming back — even a reload — resumes the half-eaten place", async () => {
  await openScene("party");
  await page.evaluate(() => window.__HOLE.autoplay(150));
  // stop him and let everything settle, so nothing is still on its way in
  // when he leaves
  await page.evaluate(() => { const h = window.__HOLE.state().hole; window.__HOLE.moveTo(h.x, h.y); });
  await page.waitForTimeout(1500);
  const at = await state();
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  const saved = (await page.evaluate(() => window.__HOLE.save())).runs.party;
  assert.ok(saved && saved.eaten.length >= 3, "leaving saved the half-eaten place (" + (saved && saved.eaten.length) + " eaten)");
  // GONE, not "not standing": a sweet still inside its piñata is HIDDEN, and
  // was never eaten
  const gone = () => page.evaluate(() => window.__HOLE.state().objects.filter((o) => o.st === window.HoleLogic.GONE).map((o) => o.id).sort((a, b) => a - b));
  const want = [...saved.eaten].sort((a, b) => a - b);
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="party"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "party");
  assert.deepEqual(await gone(), want, "exactly the same things are gone");
  // Where he STOOD comes back too. This is the one thing only the leave hook
  // does — the loop, the sounds and the timers each ALSO check that the screen
  // is visible, so stopping them is guarded twice (a mutation removing the
  // hook stays green on those), but nothing else saves his position.
  const back = await state();
  assert.ok(Math.hypot(back.x - at.x, back.y - at.y) < 0.5,
    "Gobble is back where he was left (" + back.x.toFixed(1) + "," + back.y.toFixed(1) + " vs " + at.x.toFixed(1) + "," + at.y.toFixed(1) + ")");
  // a reload straight into the game carries on where he was
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => { location.hash = "#hole-play"; });
  await page.waitForFunction(() => window.__HOLE && window.__HOLE.scene() === "party", null, { timeout: 8000 });
  assert.deepEqual(await gone(), want, "a reload resumes too");
});

test("the save is written ONCE A FRAME, not once a gulp — a burst of gulps is one write, and a gulp in real play is saved within a frame or two", async () => {
  // The whole save is re-serialised on every write, and a super slurp can
  // swallow six things in a single 1/60s step: measured before this law, one
  // bot play of Party Time wrote 310 times, up to 29 a second and six in one
  // frame. Now a run is saved at the end of the frame in which he ate.
  await openScene("party");
  await page.evaluate(() => {
    window.__writes = 0;
    const set = Storage.prototype.setItem;
    if (!window.__setSpy) {
      window.__setSpy = true;
      Storage.prototype.setItem = function (k, v) { if (k === "josh-gobble-v1") window.__writes++; return set.call(this, k, v); };
    }
  });
  // many steps in ONE go (the test hook runs them inside a single frame)
  const before = (await state()).eaten;
  // read the count in the SAME evaluate: between two evaluates a real frame
  // can run, and if he is still eating (Party Time's piñatas spray treats
  // round him) that frame writes once more — correctly, it is another frame
  const burst = await page.evaluate(() => { window.__writes = 0; window.__HOLE.autoplay(600); return window.__writes; });
  const after = (await state()).eaten;
  assert.ok(after - before >= 15, "fixture: the burst ate a lot (" + (after - before) + ")");
  assert.equal(burst, 1, "a burst of " + (after - before) + " gulps in one frame is ONE write, not one a gulp (" + burst + ")");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("josh-gobble-v1")).runs.party);
  assert.ok(saved && saved.eaten.length >= after, "…and that one write holds every gulp (" + (saved && saved.eaten.length) + " of " + after + ")");
  // REAL frames: steer him onto the nearest thing he can eat and watch the
  // save catch up within a frame or two of the gulp
  const target = await page.evaluate(() => {
    const s = window.__HOLE.state(), h = s.hole;
    let best = null, bd = 1e9;
    for (const o of s.objects) {
      if (o.st !== window.HoleLogic.IDLE || o.lock || o.ride || o.r > h.r * window.HoleData.RULES.FIT) continue;
      const d = Math.hypot(o.x - h.x, o.y - h.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best && { id: best.id, x: best.x, y: best.y };
  });
  assert.ok(target, "fixture: something he can eat");
  await page.evaluate((t) => { window.__writes = 0; window.__HOLE.moveTo(t.x, t.y); }, target);
  await page.waitForFunction((id) => window.__HOLE.state().objects[id].st === window.HoleLogic.GONE, target.id, { timeout: 8000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const run = await page.evaluate(() => JSON.parse(localStorage.getItem("josh-gobble-v1")).runs.party);
  assert.ok(run.eaten.includes(target.id), "a gulp in real play is in the save within two frames");
  const frames = await page.evaluate(() => window.__writes);
  assert.ok(frames >= 1, "real frames wrote the save (" + frames + ")");
  await page.evaluate(() => { const h = window.__HOLE.state().hole; window.__HOLE.moveTo(h.x, h.y); });
});

test("the loop only runs while he is PLAYING — leaving pauses it completely", async () => {
  await openScene("town");
  assert.ok(await page.evaluate(() => window.__HOLE.running()), "the loop runs on the play screen");
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  assert.ok(!(await page.evaluate(() => window.__HOLE.running())), "…and stops on the land page");
  const t0 = (await state()).tick;
  await page.waitForTimeout(400);
  assert.equal((await state()).tick, t0, "no hidden simulation keeps ticking");
  assert.equal(await page.evaluate(() => window.__HOLE.timers()), 0, "and no timer outlives the screen");
});

test("sound is OFF by default and every note is mute-gated; with sound on, a gulp sounds", async () => {
  await openScene("toyroom");
  await page.evaluate(() => {
    const A = window.JoshAudio;
    window.__tones = 0; window.__said = [];
    A.__play = A.__play || A.play; A.__say = A.__say || A.say;
    A.play = () => { window.__tones++; };
    A.say = (t) => { if (!A.isMuted()) window.__said.push(t); };
    A.setMuted(true);
  });
  try {
    await page.evaluate(() => window.__HOLE.autoplay(90));
    await page.waitForTimeout(300);
    assert.ok((await state()).eaten >= 1, "something was eaten");
    assert.equal(await page.evaluate(() => window.__tones), 0, "muted: not a single note");
    await page.evaluate(() => window.JoshAudio.setMuted(false));
    await page.evaluate(() => window.__HOLE.autoplay(90));
    await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => window.__tones) > 0, "with sound on, the gulps sound");
  } finally {
    await page.evaluate(() => {
      const A = window.JoshAudio;
      A.play = A.__play; A.say = A.__say; A.setMuted(true);
    });
  }
});

test("a DOUBLE-TAP cannot walk him somewhere he did not aim: a just-shown screen ignores a finger for 350ms — the echo of a LAND door never opens the place under it", async () => {
  // The lands (§17) put a place door right where a land door was: the second
  // tap of a double-tap on a land would open whatever place sits under the
  // finger, a place he never chose.
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
  // where are the town's place doors on its page? (a land door's centre can
  // fall in the gap between two of them, so the spot is chosen, not assumed)
  await go("#hole-land-town", "#screen-hole-land");
  await page.waitForTimeout(400);
  const placeDoors = await page.evaluate(() => [...document.querySelectorAll(".hole-door")].filter((d) => !d.hidden)
    .map((d) => { const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
  await go("#hole-home", "#screen-hole-home");
  await page.waitForTimeout(400);
  const ld = await page.locator('.hole-land[data-land="town"]').boundingBox();
  const inLand = (p) => p.x > ld.x + 8 && p.x < ld.x + ld.width - 8 && p.y > ld.y + 8 && p.y < ld.y + ld.height - 8;
  const pt = placeDoors.find(inLand);
  assert.ok(pt, "fixture: a place door's centre lies inside the town's land door");
  // a real double-tap: the second tap 120ms after the first, on the same spot
  await page.mouse.click(pt.x, pt.y);
  await page.locator("#screen-hole-land").waitFor({ state: "visible", timeout: 4000 });
  const under = await page.evaluate((p) => { const e = document.elementFromPoint(p.x, p.y); const d = e && e.closest(".hole-door"); return d ? d.dataset.scene : null; }, pt);
  assert.ok(under, "fixture: a place door sits where the land door was");
  await page.waitForTimeout(120);
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(250);
  assert.ok(await page.locator("#screen-hole-land").isVisible(), "the echo was swallowed — still on the land page, " + under + " not opened");
  // …and a deliberate tap a moment later opens it
  await page.waitForTimeout(300);
  await page.mouse.click(pt.x, pt.y);
  await page.locator("#screen-hole-play").waitFor({ state: "visible", timeout: 4000 });
  await page.waitForFunction((sid) => window.__HOLE.scene() === sid, under);
});

test("a HOSTILE save is coerced field by field and never breaks the boot", async () => {
  // Off the play screen FIRST: a live run rewrites the save as the page
  // unloads, and the reload must boot the seed, not the run it replaced.
  await go("", "#screen-start");
  // The good run is the Busy Town's: a run with no fingerprint is trusted
  // only on a place NOT laid out again since (RULES.RELAID, §17).
  await page.evaluate(() => localStorage.setItem("josh-gobble-v1", JSON.stringify({
    v: 9, done: { toyroom: "yes", picnic: true, nowhere: true }, demo: 1, last: "nowhere",
    runs: { town: { v: window.HoleData.RULES.LAYOUT, scene: "town", aspect: "wide", eaten: [1, 1, "x", -3, 1.5] },
      space: "junk", party: { scene: "town" }, build: { v: "2", scene: "build", eaten: [1] } },
    gold: { toyroom: "3", picnic: 2.5, farm: 99, nowhere: 2, sports: 2, town: -1 },
    seen: { farm: "yes", sports: true, nowhere: true },
  })));
  const errs = pageErrors.length;
  await page.reload({ waitUntil: "load" });
  await go("#hole-land-town", "#screen-hole-land");
  const sv = await page.evaluate(() => window.__HOLE.save());
  assert.deepEqual(sv.done, { picnic: true }, "only a real `true` for a real place counts");
  assert.deepEqual(sv.gold, { farm: 3, sports: 2 }, "treasures: whole numbers for real places, never more than a place holds");
  assert.deepEqual(sv.seen, { sports: true }, "seen: only a real `true` for a real place");
  assert.equal(sv.demo, false, "a non-boolean demo flag is not trusted");
  assert.equal(sv.last, "toyroom", "an unknown place falls back to the first");
  assert.deepEqual(Object.keys(sv.runs), ["town"], "only a run whose scene matches its slot AND this layout survives");
  assert.ok(await page.locator('.hole-door[data-scene="picnic"] .hole-door__star').isVisible(), "the real ⭐ shows");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="town"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "town");
  assert.equal((await state()).eaten, 1, "the junk run resumes with only its one real bite");
  assert.equal(pageErrors.length, errs, "no page errors: " + pageErrors.slice(errs).join(" | "));
});

// ---- BIG worlds (PLAN_GOBBLE.md §9): the camera --------------------------------

test("the world is BIGGER than the screen: the camera shows a small part of it, follows Gobble, and never looks past the island", async () => {
  // a place where a straight walk from the start reaches the island's left
  // edge — no water, no wall of things on the way (derived, so a reshaped
  // place cannot quietly make the trip impossible: Busy Town became a plus
  // sign, and its start row now ends at the bar's side)
  const id = await page.evaluate(() => {
    const L = window.HoleLogic;
    for (const d of window.HoleData.SCENES) {
      const G = L.geomOf(d), sx = G.start.x, sy = G.start.y;
      let ok = sx > 140;
      for (let x = 4; ok && x <= sx; x += 2) if (G.walk(x, sy) > 0) ok = false;
      if (ok && L.layout(d).objects.some((o) => (o.solid || o.lock) && Math.abs(o.y - sy) < o.r + 4 && o.x < sx)) ok = false;
      if (ok) return d.id;
    }
    return null;
  });
  assert.ok(id, "fixture: some place has a clear walk from its start to the left edge");
  await openScene(id);
  const s0 = await state(), c0 = await cam();
  const MARGIN = await page.evaluate(() => window.HoleRender.MARGIN);
  const RULES = await page.evaluate(() => window.HoleData.RULES);
  const vw = (c) => c.view.x1 - c.view.x0, vh = (c) => c.view.y1 - c.view.y0;
  assert.ok(vw(c0) < s0.W / 3 && vh(c0) < s0.H / 3,
    "a phone shows a small part of the place (" + vw(c0).toFixed(0) + "x" + vh(c0).toFixed(0) + " of " + s0.W + "x" + s0.H + ")");
  const inView = (c, x, y) => x >= c.view.x0 && x <= c.view.x1 && y >= c.view.y0 && y <= c.view.y1;
  assert.ok(inView(c0, s0.x, s0.y), "Gobble is on screen");
  // send him to the island's left edge and watch the camera all the way
  await page.evaluate(() => { const h = window.__HOLE.state().hole; window.__HOLE.moveTo(0, h.y); });
  const EPS = 0.01;
  let far = 0;
  // long enough for the trip at his top start speed, plus a second and a half
  // to slow down at the rim (the world, not a constant, sets the distance)
  const steps = Math.ceil((s0.x / RULES.VMAX + 1.5) / 0.25);
  for (let i = 0; i < steps; i++) {
    await page.waitForTimeout(250);
    const s = await state(), c = await cam();
    assert.ok(inView(c, s.x, s.y), "the camera keeps Gobble on screen (step " + i + ")");
    assert.ok(c.view.x0 >= -MARGIN - EPS && c.view.x1 <= s.W + MARGIN + EPS &&
      c.view.y0 >= -RULES.TOP_SLACK - MARGIN - EPS && c.view.y1 <= s.H + 6 + MARGIN + EPS,
      "the camera never looks more than a rim past the island (" + JSON.stringify(c.view) + ")");
    far = Math.max(far, Math.abs(c.x - c0.x));
  }
  assert.ok(far > vw(c0) * 0.8, "the camera travelled with him (" + far.toFixed(1) + " units)");
  // at the edge the camera stops and HE carries on to the rim: the island's
  // edge is on screen, which says "this is the end" without words
  const end = await state(), ce = await cam();
  assert.ok(end.x < 12, "fixture: he reached the left edge (x " + end.x.toFixed(1) + ")");
  assert.ok(Math.abs(ce.view.x0 + MARGIN) < 0.5, "the view is pinned to the island's edge (x0 " + ce.view.x0.toFixed(2) + ")");
});

test("only what is ON SCREEN is drawn — the rest of a big place costs nothing", async () => {
  await openScene("space");
  const r = await page.evaluate(() => {
    const H = window.__HOLE, st = H.state(), c = H.camera(), i = H.info();
    const v = c.view;
    const onScreen = st.objects.filter((o) => o.st === 0 && o.x >= v.x0 && o.x <= v.x1 && o.y >= v.y0 && o.y <= v.y1).length;
    const decals = window.HoleData.SCENES.find((d) => d.id === "space").decals.length;
    return { drawn: i.drawn.objects, standing: i.drawn.standing, onScreen, decalsDrawn: i.drawn.decals, decals };
  });
  assert.ok(r.drawn >= r.onScreen, "nothing on screen is skipped (" + r.drawn + " drawn, " + r.onScreen + " on screen)");
  assert.ok(r.onScreen >= 3, "fixture: there are things on screen to draw (" + r.onScreen + ")");
  assert.ok(r.drawn < r.standing / 3, "only a fraction of the place is drawn (" + r.drawn + " of " + r.standing + ")");
  assert.ok(r.decalsDrawn < r.decals, "…and only the ground features in view (" + r.decalsDrawn + " of " + r.decals + ")");
});

test("hold a finger to one side and Gobble KEEPS GOING that way; let go and he stops", async () => {
  await openScene("picnic");
  const s0 = await state(), f = await field();
  const px = f.cx + 110, py = f.cy;
  const w0 = await page.evaluate((p) => window.__HOLE.worldAt(p.x, p.y), { x: px, y: py });
  const offset = w0.x - s0.x;
  assert.ok(offset > 5, "fixture: the finger is to his right (" + offset.toFixed(1) + " units)");
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.waitForTimeout(2000);
  const held = await state();
  await page.mouse.up();
  const went = held.x - s0.x;
  // the finger never moved: the spot under it kept moving AHEAD of him,
  // because the camera follows him — so he kept going
  assert.ok(went > offset * 4, "a still finger kept him going right (" + went.toFixed(1) + " units, the finger started " + offset.toFixed(1) + " ahead)");
  assert.ok(Math.abs(held.y - s0.y) < went * 0.2, "…in the finger's direction (dx " + went.toFixed(1) + ", dy " + (held.y - s0.y).toFixed(1) + ")");
  await page.waitForTimeout(700);
  const a = await state();
  await page.waitForTimeout(500);
  const b = await state();
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 0.5, "letting go lets him finish the trip and stop (" + Math.hypot(b.x - a.x, b.y - a.y).toFixed(2) + ")");
});

test("arrow keys step a QUARTER of what the screen shows — the same feel on a phone and an iPad, small or huge", async () => {
  await openScene("party");
  const s0 = await state(), c0 = await cam();
  await page.keyboard.press("ArrowRight");
  const s1 = await state();
  assert.ok(Math.abs(s1.tx - (s0.x + c0.span / 4)) < 0.01 && Math.abs(s1.ty - s0.y) < 0.01,
    "→ aims a quarter of the view to his right (" + (s1.tx - s0.x).toFixed(2) + " vs " + (c0.span / 4).toFixed(2) + ")");
  // bigger Gobble, wider view, bigger step
  await page.evaluate(() => window.__HOLE.autoplay(60 * 30, { until: { level: 2 } }));
  // the bot's last aim is still pulling him: stop him first, so the key is
  // measured from where he actually stands when it is pressed
  await page.evaluate(() => { const h = window.__HOLE.state().hole; window.__HOLE.moveTo(h.x, h.y); });
  await page.waitForFunction(() => { const h = window.__HOLE.state().hole; return Math.hypot(h.tx - h.x, h.ty - h.y) < 0.01; }, null, { timeout: 3000 });
  const c2 = await cam(), s2 = await state();
  await page.keyboard.press("ArrowUp");
  const s3 = await state();
  assert.ok(Math.abs(s3.ty - (s2.y - c2.span / 4)) < 0.01, "↑ aims a quarter of the (wider) view up");
  assert.ok(c2.span > c0.span * 1.5, "fixture: the view widened with him (" + c0.span.toFixed(1) + " -> " + c2.span.toFixed(1) + ")");
});

test("a grow ZOOMS OUT: the camera shows more of the world, and Gobble never looks smaller on the way", async () => {
  await openScene("picnic");
  const c0 = await cam(), s0 = await state();
  const before = s0.r * c0.s;
  // eat up to the grow in one go, then let the REAL frames carry it: the
  // world pulls back while he swells, and at no frame may he look smaller
  // than he did before it (a camera that zoomed out faster than he grew would
  // shrink him on screen at the very moment the game shouts "BIGGER!")
  await page.evaluate(() => window.__HOLE.autoplay(60 * 30, { until: { level: 1 }, snap: false }));
  assert.equal((await state()).level, 1, "fixture: Gobble grew");
  const samples = await page.evaluate(async () => {
    const out = [], t0 = performance.now();
    while (performance.now() - t0 < 1500) {
      await new Promise((r) => requestAnimationFrame(r));
      const st = window.__HOLE.state(), c = window.__HOLE.camera();
      out.push({ px: st.hole.r * c.s, span: c.span, follow: c.follow });
    }
    return out;
  });
  assert.ok(samples.length >= 10, "fixture: real frames ran (" + samples.length + ")");
  const low = Math.min(...samples.map((x) => x.px)), last = samples[samples.length - 1];
  assert.ok(low >= before * 0.98, "he never looks smaller through the grow (" + before.toFixed(1) + " px before, " + low.toFixed(1) + " at the lowest)");
  assert.ok(last.px > before * 1.05, "…and ends up bigger on screen (" + before.toFixed(1) + " -> " + last.px.toFixed(1) + " px)");
  assert.ok(last.span > c0.span * 1.2, "the view widened (" + c0.span.toFixed(1) + " -> " + last.span.toFixed(1) + " units)");
  assert.ok(Math.abs(last.span - last.follow) < 0.3, "…to the engine's view span for his new size (" + last.span.toFixed(2) + " vs " + last.follow.toFixed(2) + ")");
});

test("NEVER LOST: with nothing to eat in view, an arrow bubble points at a bite — tap it and he goes there", async () => {
  await openScene("picnic");
  // Fixture: leave exactly ONE thing he can eat, well off screen, and clear
  // every other edible thing — the moment the arrow exists for.
  const far = await page.evaluate(() => {
    const st = window.__HOLE.state(), h = st.hole, v = window.__HOLE.camera().view;
    const FIT = window.HoleData.RULES.FIT;
    const edible = st.objects.filter((o) => o.st === 0 && o.r <= h.r * FIT);
    const off = edible.filter((o) => o.x < v.x0 - 10 || o.x > v.x1 + 10 || o.y < v.y0 - 10 || o.y > v.y1 + 10);
    off.sort((a, b) => Math.abs(Math.hypot(a.x - h.x, a.y - h.y) - 110) - Math.abs(Math.hypot(b.x - h.x, b.y - h.y) - 110));
    const keep = off[0];
    for (const o of edible) if (o !== keep) o.st = 2;
    return { id: keep.id, e: keep.e, d: Math.hypot(keep.x - h.x, keep.y - h.y) };
  });
  await page.waitForFunction(() => window.__HOLE.arrow(), null, { timeout: 4000 });
  const a = await page.evaluate(() => window.__HOLE.arrow());
  const f = await field();
  assert.equal(a.id, far.id, "the arrow points at the one bite left");
  assert.equal(a.e, far.e, "…and holds its picture");
  assert.ok(a.x - a.r >= -1 && a.x + a.r <= f.width + 1 && a.y - a.r >= -1 && a.y + a.r <= f.height + 1,
    "the bubble is on screen (" + a.x.toFixed(0) + "," + a.y.toFixed(0) + " in " + f.width.toFixed(0) + "x" + f.height.toFixed(0) + ")");
  assert.ok(a.hit * 2 >= 75, "a kid-sized tap target (" + a.hit * 2 + "px across)");
  await page.mouse.click(f.x + a.x, f.y + a.y);
  const t = await state(), o = await page.evaluate((id) => { const ob = window.__HOLE.state().objects[id]; return { x: ob.x, y: ob.y }; }, far.id);
  assert.ok(Math.hypot(t.tx - o.x, t.ty - o.y) < 0.5, "a tap on the bubble sends him to the thing itself, however short the tap");
  await page.waitForFunction(() => !window.__HOLE.arrow(), null, { timeout: 6000 });
  await page.waitForFunction((id) => window.__HOLE.state().objects[id].st !== 0, far.id, { timeout: 8000 });
});

// Make Gobble the TOP size with the whole place still standing (what a grow
// to the last level does, without playing there).
const makeTop = () => page.evaluate(() => {
  const st = window.__HOLE.state(), top = st.levels.R.length - 1;
  st.hole.level = top; st.hole.R = st.hole.r = st.levels.R[top]; st.hole.xp = st.levels.C[top];
  return top;
});
// A wait that fails by NAME: a bare waitForFunction timeout reads as a slow
// page, when what it means is a feature that never showed up.
async function until(fn, arg, ms, what) {
  try { await page.waitForFunction(fn, arg, { timeout: ms }); }
  catch (e) { assert.fail(what + " (waited " + ms + "ms)"); }
}
const frames = (n) => page.evaluate((k) => new Promise((res) => {
  const go = (i) => (i <= 0 ? res() : requestAnimationFrame(() => go(i - 1)));
  go(k);
}), n || 2);

test("BIG ENOUGH for the finale: the arrow points at it from anywhere, Gobble wears a crown, and the finale calls him", async () => {
  // A wandering child, with nothing pointing at the finale, took 16-93s
  // (median, by place; up to two minutes) to find it once he was big
  // enough; with the arrow, 2-9s (PLAN_GOBBLE.md §12).
  await openScene("toyroom");
  await frames(2);
  let i = await page.evaluate(() => window.__HOLE.info());
  assert.equal(i.goal, null, "at the start there is no goal");
  assert.ok(i.face && !i.face.crown, "…and no crown");
  assert.ok(!i.arrow || !i.arrow.goal, "…and no goal arrow");
  await makeTop();
  // far from the finale, with plenty he can eat all round him — the arrow
  // used to wait for NOTHING edible to be in view; the goal does not
  const far = await page.evaluate(() => {
    const st = window.__HOLE.state();
    st.hole.x = st.hole.tx = st.W * 0.12; st.hole.y = st.hole.ty = st.H * 0.9;
    window.__HOLE.snap();
    const v = window.__HOLE.camera().view, FIT = window.HoleData.RULES.FIT, h = st.hole;
    const fin = st.objects.find((o) => o.finale);
    return {
      edibleInView: st.objects.filter((o) => o.st === 0 && o.r <= h.r * FIT && o.x > v.x0 && o.x < v.x1 && o.y > v.y0 && o.y < v.y1).length,
      fin: { id: fin.id, x: fin.x, y: fin.y, e: fin.e },
      finInView: fin.x > v.x0 && fin.x < v.x1 && fin.y > v.y0 && fin.y < v.y1,
    };
  });
  assert.ok(far.edibleInView >= 5, "fixture: plenty he can eat is in view (" + far.edibleInView + ")");
  assert.ok(!far.finInView, "fixture: the finale is off screen");
  await until(() => { const a = window.__HOLE.arrow(); return a && a.goal; }, null, 4000, "big enough and far away, the arrow points at the finale");
  const a = await page.evaluate(() => window.__HOLE.arrow());
  const f = await field();
  assert.equal(a.id, far.fin.id, "the arrow points at the finale");
  assert.equal(a.e, far.fin.e, "…and holds its picture");
  assert.ok(a.x - a.r >= -1 && a.x + a.r <= f.width + 1 && a.y - a.r >= -1 && a.y + a.r <= f.height + 1, "the bubble is on screen");
  assert.ok(a.hit * 2 >= 75, "a kid-sized tap target (" + a.hit * 2 + "px across)");
  assert.ok((await page.evaluate(() => window.__HOLE.info().face)).crown, "big enough: Gobble wears his crown");
  await page.waitForTimeout(400);
  await page.mouse.click(f.x + a.x, f.y + a.y);
  const t = await state();
  assert.ok(Math.hypot(t.tx - far.fin.x, t.ty - far.fin.y) < 0.5, "a tap on the bubble sends him to the finale");
  // beside it: the beacon is drawn round its foot, and it hops
  await page.evaluate((p) => { const st = window.__HOLE.state(); st.hole.x = st.hole.tx = p.x + 55; st.hole.y = st.hole.ty = p.y + 60; window.__HOLE.snap(); }, far.fin);
  await frames(3);
  i = await page.evaluate(() => window.__HOLE.info());
  assert.ok(i.goal && i.goal.id === far.fin.id, "on screen, the finale wears its beacon");
  assert.ok(!i.arrow || !i.arrow.goal, "…and the arrow steps aside");
});

test("SOUNDS: every challenge makes its own sound and the lines are said once in a while; every place opens with its OWN tune, and Music Land's gulps play it note by note", async () => {
  // The engine tests prove each mechanic EMITS its event (LOCK/KEY, BOX,
  // TREE, PORTALS, CURRENT, ICE) and a law there proves every event the
  // engine can emit reaches this page's drain. This drives each one through
  // the REAL drain and listens: every one sounds, the ones with a line say
  // it, and a line that could come a hundred times (a portal, a current, the
  // ice) is said once a run — a popping box at most once in 8 seconds.
  await page.evaluate(() => {
    const A = window.JoshAudio;
    window.__tones = []; window.__said = [];
    A.__play = A.__play || A.play; A.__say = A.__say || A.say;
    A.play = (name, o) => { window.__tones.push((o && o.freq) || name); };
    A.say = (t) => { if (!A.isMuted()) window.__said.push(t); };
    A.setMuted(false);
  });
  // the notes of `tune`, in order, among what was played (a starter the
  // magnet pulls in may gulp in between)
  const inOrder = (played, tune) => { let i = 0; for (const f of played) if (f === tune[i]) i++; return i === tune.length; };
  // wait for a place's opening tune — a failure names what was heard, never
  // a bare timeout
  const heardTune = async (id, tune) => {
    try {
      await page.waitForFunction((t) => { let i = 0; for (const f of window.__tones) if (f === t[i]) i++; return i === t.length; }, tune, { timeout: 6000 });
    } catch (e) {
      const heard = await page.evaluate(() => window.__tones.slice(0, 24));
      assert.fail(id + " never played its opening tune " + JSON.stringify(tune) + " — heard " + JSON.stringify(heard));
    }
  };
  try {
    const SAY = await page.evaluate(() => window.HoleData.SAY);
    const tuneOf = (id) => page.evaluate((sid) => window.HoleLogic.sceneById(sid).tune, id);
    // 1. a fresh place opens with its own tune
    await openScene("farm");
    const farmTune = await tuneOf("farm");
    await heardTune("farm", farmTune);
    // 2. every challenge, through the real drain
    const gate = await page.evaluate(() => window.__HOLE.state().objects.find((o) => o.lock).id);
    const fire = async (ev) => {
      await page.evaluate((e) => { window.__tones = []; window.__said = []; window.__HOLE.state().events.push(e); }, ev);
      await page.evaluate(() => window.__drained(350));
      return page.evaluate(() => ({ tones: window.__tones.length, said: window.__said.slice() }));
    };
    const at = { x: 100, y: 100 };
    const CASES = [
      [{ type: "bump", id: gate, solid: true, locked: true }, SAY.locked],
      [{ type: "unlock", key: "gate", ids: [gate] }, SAY.unlock],
      [{ type: "pop", id: gate, kids: [], x: at.x, y: at.y }, SAY.pop],
      [{ type: "shake", id: gate, kids: [], x: at.x, y: at.y }, null],
      [{ type: "warp", from: [at.x, at.y], to: [at.x + 50, at.y] }, SAY.warp],
      [{ type: "flow", look: "river" }, SAY.flow],
      [{ type: "ice" }, SAY.ice],
      [{ type: "slurp" }, SAY.slurp],
    ];
    for (const [ev, line] of CASES) {
      const r = await fire(ev);
      assert.ok(r.tones > 0, ev.type + (ev.locked ? " (locked)" : "") + " makes a sound");
      if (line) assert.deepEqual(r.said, [line], ev.type + " says its line: " + JSON.stringify(r.said));
      else assert.deepEqual(r.said, [], ev.type + " has a sound and no words");
    }
    // …and again at once: the sound plays, the words do not (a portal, a
    // current, the ice: once a run; a box: once in 8s; "too big": once in 9s)
    for (const [ev] of CASES) {
      const r = await fire(ev);
      assert.ok(r.tones > 0, ev.type + " still sounds the second time");
      if (ev.type !== "unlock") assert.deepEqual(r.said, [], ev.type + " is not said twice in a row: " + JSON.stringify(r.said));
    }
    // a wall of things too big (not locked) thuds, a different sound from
    // the locked gate's rattle
    const thud = await page.evaluate(async () => {
      const out = {};
      for (const [k, e] of [["locked", { type: "bump", id: 0, solid: true, locked: true }], ["solid", { type: "bump", id: 0, solid: true, locked: false }], ["big", { type: "bump", id: 0, solid: false, locked: false }]]) {
        window.__tones = []; window.__HOLE.state().events.push(e);
        await window.__drained(350);
        out[k] = window.__tones.join(",");
      }
      return out;
    });
    assert.ok(thud.locked && thud.solid && thud.big, "every bump sounds: " + JSON.stringify(thud));
    assert.equal(new Set([thud.locked, thud.solid, thud.big]).size, 3, "a locked gate, a wall of things and a thing too big each sound different: " + JSON.stringify(thud));
    // 3. Music Land: every gulp plays the NEXT note of its tune
    await openScene("music");
    const tune = await tuneOf("music");
    await heardTune("music", tune);
    await page.waitForTimeout(300);
    const notes = await page.evaluate(async (n) => {
      const st = window.__HOLE.state();
      window.__tones = [];
      for (let i = 0; i < n; i++) { st.events.push({ type: "eat", id: 1 + i, e: "🎵", r: 3, tier: 1, combo: 0 }); await new Promise((r) => setTimeout(r, 60)); }
      await window.__drained(300);
      return window.__tones.slice();
    }, tune.length + 2);
    assert.deepEqual(notes, [...tune, tune[0], tune[1]], "each gulp plays the next note of the tune, and round again");
    assert.ok(inOrder(notes, tune), "fixture: the scale is played in order");
  } finally {
    await page.evaluate(() => {
      const A = window.JoshAudio;
      A.play = A.__play; A.say = A.__say; A.setMuted(true);
    });
  }
});

test("TASTES (§15.3): a thing with a taste SOUNDS like itself instead of the gulp, SHOWS it on his face (hearts for a sweet, a shiver for a cold thing, a burst for the rest), and its word is said once — never over another line, never lost", async () => {
  // Driven through the REAL drain, one family at a time: the engine tests
  // prove the tables match; this proves what a child hears and sees.
  await openScene("picnic");
  await page.evaluate(() => {
    const A = window.JoshAudio;
    window.__tones = []; window.__said = [];
    A.__play = A.__play || A.play; A.__say = A.__say || A.say;
    A.play = (name, o) => { window.__tones.push(name + (o && o.freq ? ":" + Math.round(o.freq * 100) / 100 : "")); };
    A.say = (t) => { if (!A.isMuted()) window.__said.push(t); };
    A.setMuted(false);
  });
  try {
    const T = await page.evaluate(() => window.HoleData.TASTES);
    const LOOK = await page.evaluate(() => window.HoleRender.TASTE_LOOK);
    const SAY = await page.evaluate(() => window.HoleData.SAY);
    await page.waitForTimeout(2800);   // the opening tune is over and nothing has been said lately
    // How much of a colour is painted inside his two eyes right now (the
    // canvas, read back): what a child SEES, not what a timer says.
    await page.evaluate(() => {
      window.__eyeInk = (rgb, tol) => {
        const H = window.__HOLE, HR = window.HoleRender, inf = H.info(), h = H.state().hole, dpr = inf.dpr;
        const cv = document.querySelector("#screen-hole-play .hole-canvas"), rc = cv.getBoundingClientRect();
        const p = H.toScreen(h.x, h.y), cx = p.x - rc.left, cy = p.y - rc.top;
        const R = h.r * inf.view.s, eR = HR.eyeR(R), ey = cy - R * window.HoleData.RULES.SQ - eR * 0.25;
        const c = cv.getContext("2d");
        let n = 0;
        for (const side of [-1, 1]) {
          const x0 = Math.round((cx + side * R * 0.42 - eR * 1.3) * dpr), y0 = Math.round((ey - eR * 1.3) * dpr);
          const w = Math.round(eR * 2.6 * dpr), hgt = Math.round(eR * 2.6 * dpr);
          const d = c.getImageData(x0, y0, w, hgt).data;
          for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - rgb[0]) + Math.abs(d[i + 1] - rgb[1]) + Math.abs(d[i + 2] - rgb[2]) <= tol) n++;
        }
        return n;
      };
    });
    // one gulp of `e`: what it sounded like, what was said, and — over the
    // next ~700ms — every face DRAWN, the marks each kind of burst PAINTED,
    // the bursts in flight and whether the rim boinged; plus, for a face, the
    // canvas read back at the moment it was drawn
    const taste = (e, extra, ink) => page.evaluate(async (a) => {
      window.__tones = []; window.__said = [];
      window.__HOLE.state().events.push({ type: "eat", id: 99990, e: a.e, tier: 2, combo: 0, ...(a.extra || {}) });
      const seen = { faces: [], marks: {}, kinds: {}, boing: false, ink: 0 };
      for (let i = 0; i < 28; i++) {
        await new Promise((r) => setTimeout(r, 25));
        const inf = window.__HOLE.info(), f = inf.face && inf.face.taste;
        if (f && !seen.faces.includes(f)) seen.faces.push(f);
        if (a.ink && f === a.ink.face) seen.ink = Math.max(seen.ink, window.__eyeInk(a.ink.rgb, a.ink.tol));
        for (const [k, n] of Object.entries((inf.drawn && inf.drawn.tastes) || {})) seen.marks[k] = Math.max(seen.marks[k] || 0, n);
        for (const [k, n] of Object.entries(inf.fxKinds || {})) seen.kinds[k] = Math.max(seen.kinds[k] || 0, n);
        if (inf.boing) seen.boing = true;
      }
      return { tones: window.__tones.join(" "), said: window.__said.slice(), seen };
    }, { e, extra, ink });
    const HEART = [255, 79, 123], ICY = [216, 241, 255];
    const baseHeart = await page.evaluate((c) => window.__eyeInk(c, 60), HEART);
    // (a tight tolerance: the white frost twinkles round his face are a
    // near colour, and must not count as icy eyes)
    const baseIcy = await page.evaluate((c) => window.__eyeInk(c, 10), ICY);
    // 0. FIRST, while nothing has been said yet: a FINALE that has a taste
    //    (🍭 is Candy Land's) gulps as a finale — no taste look, no taste
    //    word (a sweet's word would be said at once if it were let through)
    assert.ok(T.sweet.includes("🍭"), "fixture: the finale used here is a sweet");
    const fin = await taste("🍭", { finale: true, tier: 6 });
    assert.ok(fin.tones, "fixture: the finale gulps");
    assert.ok(!fin.seen.faces.includes("hearts") && !fin.seen.marks.heart, "no taste look for a finale: " + JSON.stringify(fin.seen));
    assert.deepEqual(fin.said, [], "no taste word for a finale");
    await page.waitForTimeout(1200);   // its sound and shake are over
    // the plain gulp a tier-2 thing makes, for comparison
    const plain = await taste("🧺");
    assert.ok(plain.tones, "fixture: a tasteless thing gulps (" + JSON.stringify(plain) + ")");
    assert.equal(await page.evaluate(() => window.HoleData.tasteOf("🧺")), null, "fixture: the comparison thing has no taste");
    // 1. a sweet: its own sound, heart eyes, little hearts — and its word, at once (all was quiet)
    const sweet = await taste(T.sweet[0], null, { face: "hearts", rgb: HEART, tol: 60 });
    assert.notEqual(sweet.tones, plain.tones, "a sweet does not gulp like anything else");
    assert.ok(sweet.tones, "a sweet makes a sound");
    assert.ok(sweet.seen.faces.includes("hearts"), "a sweet melts his eyes into hearts: " + JSON.stringify(sweet.seen));
    assert.ok(sweet.seen.ink >= 40 && sweet.seen.ink > baseHeart * 4, "…and the hearts are PAINTED in his eyes (" + sweet.seen.ink + " heart-red px, " + baseHeart + " before)");
    assert.deepEqual(sweet.said, [SAY.taste.sweet], "the first sweet is named, once: " + JSON.stringify(sweet.said));
    assert.notEqual(fin.tones, sweet.tones, "the finale's own gulp won over its taste (step 0)");
    // 2. a cold thing straight after: it shivers and sounds, but its word WAITS (a word never talks over another)
    const cold = await taste(T.cold[0], null, { face: "shiver", rgb: ICY, tol: 10 });
    assert.ok(cold.seen.faces.includes("shiver"), "a cold thing makes him shiver: " + JSON.stringify(cold.seen));
    assert.ok(cold.seen.ink >= 40 && cold.seen.ink > baseIcy * 4, "…and his eyes turn icy (" + cold.seen.ink + " icy px, " + baseIcy + " before)");
    assert.deepEqual(cold.said, [], "its word waits for a quiet moment: " + JSON.stringify(cold.said));
    // 3. a second sweet: the sound again, never the word again
    const sweet2 = await taste(T.sweet[1]);
    assert.equal(sweet2.tones, sweet.tones, "every sweet sounds the same (the family's sound)");
    assert.deepEqual(sweet2.said, [], "a family's word is said once a run");
    // 4. a quiet moment later the cold word is said after all — it waited, it was not lost
    await page.waitForTimeout(2700);
    const cold2 = await taste(T.cold[1]);
    assert.deepEqual(cold2.said, [SAY.taste.cold], "the waiting word is said once it is quiet: " + JSON.stringify(cold2.said));
    // 5. every family: its own sound (not the gulp, not another family's) and its own look
    const heard = new Map(), gulpNotes = plain.tones.split(" ");
    for (const [fam, list] of Object.entries(T)) {
      const r = await taste(list[0]);
      assert.ok(r.tones && r.tones !== plain.tones, fam + " (" + list[0] + ") sounds like itself, not the gulp: " + r.tones);
      assert.ok(!gulpNotes.every((n) => r.tones.split(" ").includes(n)), fam + ": its sound plays INSTEAD of the gulp, never on top of it: " + r.tones);
      assert.ok(!heard.has(r.tones), fam + " sounds exactly like " + heard.get(r.tones));
      heard.set(r.tones, fam);
      const L = LOOK[fam];
      if (L.fx) assert.ok(r.seen.marks[L.fx] > 0, fam + " PAINTS its " + L.fx + " burst: " + JSON.stringify(r.seen));
      if (L.face) assert.ok(r.seen.faces.includes(L.face), fam + " shows its " + L.face + " face");
      if (L.boing) assert.ok(r.seen.boing, fam + " boings the rim");
      for (const line of r.said) assert.ok(Object.values(SAY.taste).includes(line), fam + ": nothing but a taste word is said: " + line);
    }
  } finally {
    await page.evaluate(() => {
      const A = window.JoshAudio;
      A.play = A.__play; A.say = A.__say; A.setMuted(true);
    });
  }
});

test("with sound on, Gobble NAMES the finale the moment he is big enough, and cheers a treasure", async () => {
  await openScene("toyroom");
  await page.evaluate(() => {
    const A = window.JoshAudio;
    window.__said = [];
    A.__play = A.__play || A.play; A.__say = A.__say || A.say;
    A.play = () => {};
    A.say = (t) => { if (!A.isMuted()) window.__said.push(t); };
    A.setMuted(false);
  });
  try {
    // a treasure, found by him (the tiny one, on a fresh island)
    const t = await page.evaluate(() => { const st = window.__HOLE.state(); const o = st.objects[st.gold[0]]; return { id: o.id, x: o.x, y: o.y }; });
    await page.evaluate((p) => { const st = window.__HOLE.state(); st.hole.x = st.hole.tx = p.x; st.hole.y = st.hole.ty = p.y; }, t);
    await page.evaluate(() => window.__HOLE.autoplay(90, { bot: false }));
    assert.equal(await page.evaluate((id) => window.__HOLE.state().objects[id].st, t.id), 2, "fixture: the treasure was eaten");
    assert.ok(await page.evaluate(() => window.__said.includes("Ooh, a treasure!")), "a treasure is cheered");
    // the grow that makes him big enough for the finale
    await page.evaluate(() => window.__HOLE.autoplay(60 * 120, { until: { level: 4 } }));
    await page.evaluate(() => { window.__said = []; });
    await page.evaluate(() => window.__HOLE.autoplay(60 * 60, { until: { level: 5 } }));
    assert.equal((await state()).level, 5, "fixture: he reached the top size");
    const said = await page.evaluate(() => window.__said);
    // the toy room's finale, named the way it is spoken (never a picture)
    const want = await page.evaluate(() => window.HoleData.SAY.ready.replace("{finale}", window.HoleLogic.sceneById("toyroom").finale.say));
    assert.ok(/the [a-z]/.test(want) && !want.includes("{"), "fixture: the ready line is filled in (" + want + ")");
    assert.ok(said.includes(want), "the ready line names the finale (" + want + "): " + JSON.stringify(said));
    assert.ok(!said.some((l) => ["Bigger!", "Yum! Bigger!", "Wow, so big!", "Gobble gobble!"].includes(l)), "…instead of an ordinary grow line: " + JSON.stringify(said));
  } finally {
    await page.evaluate(() => {
      const A = window.JoshAudio;
      A.play = A.__play; A.say = A.__say; A.setMuted(true);
    });
  }
});

test("a finale behind a BUTTON (§17, a real place: the Fire Station): the ready line sends him to the button, never at the shut door; rolling onto it opens the door and the finale is the goal", async () => {
  await openScene("firestation");
  await page.evaluate(() => {
    const A = window.JoshAudio;
    window.__said = [];
    A.__play = A.__play || A.play; A.__say = A.__say || A.say;
    A.play = () => {};
    A.say = (t) => { if (!A.isMuted()) window.__said.push(t); };
    A.setMuted(false);
  });
  try {
    // one bite short of the top size, standing on a crumb: the next gulp is
    // the grow that makes him big enough for the fire engine
    const pre = await page.evaluate(() => {
      const st = window.__HOLE.state(), lv = st.levels, top = lv.R.length - 1, h = st.hole;
      h.level = top - 1; h.R = h.r = lv.R[top - 1]; h.xp = lv.C[top] - 1;
      const crumb = st.objects.find((o) => o.tier === 1 && o.st === 0 && !o.press && !o.key && !o.box);
      h.x = h.tx = crumb.x; h.y = h.ty = crumb.y;
      return { top, shut: !st.unlocked.garage };
    });
    assert.ok(pre.shut, "fixture: the garage door is still shut");
    await page.evaluate(() => window.__HOLE.autoplay(90, { bot: false }));
    assert.equal((await state()).level, pre.top, "fixture: he grew to the top size");
    const said = await page.evaluate(() => window.__said);
    const want = await page.evaluate(() => window.HoleData.SAY.readyButton.replace("{finale}", window.HoleLogic.sceneById("firestation").finale.say));
    assert.ok(said.includes(want), "the ready line sends him to the BUTTON (" + want + "): " + JSON.stringify(said));
    const nowEat = await page.evaluate(() => window.HoleData.SAY.ready.replace("{finale}", window.HoleLogic.sceneById("firestation").finale.say));
    assert.ok(!said.includes(nowEat), "…and never tells him to eat a fire engine behind a shut door");
    // the goal (the arrow and the beacon follow it) is the button
    const b = await page.evaluate(() => { const g = window.HoleLogic.goalOf(window.__HOLE.state()); return g && { press: g.press, x: g.x, y: g.y, id: g.id }; });
    assert.ok(b && b.press === "garage", "the goal is the garage button (" + JSON.stringify(b) + ")");
    // roll onto it: the door opens, and the fire engine is the goal
    await page.evaluate((p) => window.__HOLE.moveTo(p.x, p.y), b);
    for (let i = 0; i < 40 && !(await page.evaluate(() => !!window.__HOLE.state().unlocked.garage)); i++) {
      await page.evaluate((p) => { window.__HOLE.moveTo(p.x, p.y); window.__HOLE.autoplay(60, { bot: false }); }, b);
    }
    const after = await page.evaluate(() => {
      const st = window.__HOLE.state(), g = window.HoleLogic.goalOf(st);
      return { open: !!st.unlocked.garage, finale: !!(g && g.finale), pressed: !!st.objects.find((o) => o.press).pressed };
    });
    assert.ok(after.pressed && after.open, "rolling onto the button presses it and opens the garage (" + JSON.stringify(after) + ")");
    assert.ok(after.finale, "with the door open the fire engine is the goal");
  } finally {
    await page.evaluate(() => {
      const A = window.JoshAudio;
      A.play = A.__play; A.say = A.__say; A.setMuted(true);
    });
  }
});

test("TREASURES glitter; eating one is a burst of gold and star eyes; the win shows what he FOUND — never what he missed", async () => {
  await openScene("toyroom");
  const t = await page.evaluate(() => { const st = window.__HOLE.state(); const o = st.objects[st.gold[0]]; return { id: o.id, x: o.x, y: o.y, e: o.e }; });
  await page.evaluate((p) => { const st = window.__HOLE.state(); st.hole.x = st.hole.tx = p.x + 16; st.hole.y = st.hole.ty = p.y + 10; window.__HOLE.snap(); }, t);
  await until(() => window.__HOLE.info().gold >= 1, null, 4000, "a treasure on screen glitters");
  const fx0 = await page.evaluate(() => window.__HOLE.info().fx);
  await page.evaluate((p) => window.__HOLE.moveTo(p.x, p.y), t);
  await until((id) => window.__HOLE.state().objects[id].st === 2, t.id, 6000, "fixture: Gobble eats the treasure he was sent to");
  const i = await page.evaluate(() => window.__HOLE.info());
  assert.ok(i.starEyes, "his eyes turn to stars");
  assert.ok(i.fx >= fx0 + 12, "a burst of gold stars (" + fx0 + " → " + i.fx + " effects)");
  // the win: the row shows the one he found
  await page.evaluate(() => window.__HOLE.autoplay(60 * 150));
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 6000 });
  const row = await page.evaluate(() => ({
    hidden: document.querySelector(".hole-win__gold").hidden,
    found: [...document.querySelectorAll(".hole-win__treasure")].map((s) => s.textContent),
    label: document.querySelector(".hole-win__gold").getAttribute("aria-label"),
  }));
  assert.ok(!row.hidden && row.found.includes(t.e), "the win shows the treasure he found (" + JSON.stringify(row.found) + ")");
  assert.equal(row.label, "Treasures found: " + row.found.length, "…and says how many");
  // a place won straight away: the slurp eats all three, and that is not
  // FINDING them — so the row is not there (no slot for a missed one)
  await openScene("party");
  await makeTop();
  await page.evaluate(() => { const st = window.__HOLE.state(); const f = st.objects.find((o) => o.finale); st.hole.x = st.hole.tx = f.x; st.hole.y = st.hole.ty = f.y + 30; window.__HOLE.moveTo(f.x, f.y); });
  await page.evaluate(() => window.__HOLE.autoplay(60 * 30, { bot: false }));
  assert.ok((await state()).done, "fixture: the party was won straight away and slurped up");
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 6000 });
  assert.ok(await page.locator(".hole-win__gold").isHidden(), "no treasures found: no row at all");
});

test("a half-eaten place's DOOR shows how far he got — a ring that fills — and a finished one its ⭐", async () => {
  await openScene("picnic");
  await page.evaluate(() => window.__HOLE.autoplay(60 * 20));
  await page.evaluate(() => { const h = window.__HOLE.state().hole; window.__HOLE.moveTo(h.x, h.y); });
  await page.waitForTimeout(1200);
  const total = (await state()).total;
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  // What he ate is what LEAVING saved — a bite still falling, or one the
  // magnet pulled in on the way out, counts — so read it there, not from the
  // board a moment before (that race once made the two disagree).
  const saved = (await page.evaluate(() => window.__HOLE.save())).runs.picnic;
  const eaten = saved ? new Set(saved.eaten).size : 0;
  assert.equal(await page.evaluate(() => window.__HOLE.scene()), null,
    "on the home screen no place is being PLAYED — the parked run must not answer scene(), or a test waiting for a door reads the wrong run");
  const d = await page.evaluate(() => {
    const door = document.querySelector('.hole-door[data-scene="picnic"]'), ring = door.querySelector(".hole-door__prog");
    const dr = door.getBoundingClientRect(), rr = ring.getBoundingClientRect(), ir = door.querySelector(".hole-door__icon").getBoundingClientRect();
    return {
      hidden: ring.hidden, p: ring.style.getPropertyValue("--p"), label: door.getAttribute("aria-label"),
      inside: rr.left >= dr.left && rr.right <= dr.right && rr.top >= dr.top && rr.bottom <= dr.bottom,
      others: [...document.querySelectorAll(".hole-door")].filter((b) => b !== door && !b.querySelector(".hole-door__prog").hidden).length,
    };
  });
  const pct = Math.max(1, Math.round((eaten / total) * 100));
  assert.ok(eaten >= 10, "fixture: the picnic is half-eaten (" + eaten + " of " + total + ")");
  assert.ok(!d.hidden, "its door shows the ring");
  assert.equal(d.p, pct + "%", "the ring is " + pct + "% full — what he ate of the place");
  assert.match(d.label, new RegExp(pct + " percent eaten"), "…and the door says so");
  assert.ok(d.inside, "the ring sits inside its door");
  assert.equal(d.others, 0, "no other door wears a ring");
  // finish it: the ring goes and the ⭐ comes
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="picnic"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "picnic");
  assert.equal((await state()).eaten, eaten, "fixture: the door carried on the half-eaten picnic");
  await page.evaluate(() => window.__HOLE.autoplay(60 * 150));
  assert.ok((await state()).done, "fixture: he finished it");
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 6000 });
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  assert.ok(await page.locator('.hole-door[data-scene="picnic"] .hole-door__prog').isHidden(), "finished: no ring");
  assert.ok(await page.locator('.hole-door[data-scene="picnic"] .hole-door__star').isVisible(), "…the ⭐ instead");
});

test("Gobble's FACE stays on screen at the island's top edge — eyes, hat and crown, even at his biggest", async () => {
  // At the back edge a big Gobble's eyes stood above the world's top, and
  // the camera stopped at the island: at the two biggest sizes his eyes were
  // cut off by up to 19px. The camera now looks up just far enough — and
  // since he wears something in every place (§15.2), far enough for THAT too.
  //   This test used to stand him at the BEACH's top edge, and it went
  // VACUOUS when phase 4 made the beach a ring of ovals: told to stand at
  // y=0, the engine put him back on walkable ground at y=37.5, where the
  // camera never needs headroom, and every assertion passed with nothing
  // tested. So the places are now DERIVED (an island that really reaches
  // the world's top edge), and the fixture asserts he really stands there.
  //   Of those places it takes the tallest HAT (it matters at the middle
  // sizes, before the crown takes its place) and the tallest thing at his
  // SIDE (it stays on beside the crown, so it matters at the biggest size).
  const pick = await page.evaluate(() => {
    const W = window.HoleRender.WEAR, L = window.HoleLogic, out = [];
    for (const d of window.HoleData.SCENES) {
      const st = L.createGame(d);
      st.hole.x = st.hole.tx = st.W * 0.3; st.hole.y = st.hole.ty = 0; L.step(st);
      if (st.hole.y < 1) out.push({ id: d.id, slot: W[d.wear[0]].slot, up: W[d.wear[0]].up(20, 30) });
    }
    const best = (slot) => out.filter((o) => o.slot === slot).sort((a, b) => b.up - a.up)[0];
    return { n: out.length, top: best("top"), side: best("side") };
  });
  assert.ok(pick.n >= 3 && pick.top && pick.side, "fixture: places whose island reaches the world's top edge, with a hat and with a thing at his side (" + JSON.stringify(pick) + ")");
  for (const id of [pick.top.id, pick.side.id]) {
    await openScene(id);
    for (const lv of [0, 2, 3, 4, 5]) {
      const y = await page.evaluate((lvl) => {
        const st = window.__HOLE.state();
        st.hole.level = lvl; st.hole.R = st.hole.r = st.levels.R[lvl];
        st.hole.x = st.hole.tx = st.W * 0.3; st.hole.y = st.hole.ty = 0;
        window.__HOLE.snap();
        return st.hole.y;
      }, lv);
      await frames(3);
      const f = await page.evaluate(() => window.__HOLE.info().face);
      const at = await page.evaluate(() => window.__HOLE.state().hole.y);
      assert.ok(y < 1 && at < 1, id + " level " + lv + ": fixture — Gobble really stands at the island's top edge (y " + at.toFixed(1) + ")");
      assert.ok(f.top >= 0, id + " level " + lv + ": his whole face is on screen, " + (f.wear || "crown") + " and all (its top at " + f.top.toFixed(1) + "px)");
      if (lv === 5) assert.ok(f.crown, id + ": at the top size the crown is on, and it is on screen too");
    }
  }
});

test("🎩 everything Gobble wears anywhere is a PICTURE of that very thing: in its own colors, inside the headroom it declares, and his eyes are pictures too", async () => {
  // Each place's own [kind, color, …] is drawn from the sheet (tools/gob-art.py) and
  // read back: a frame out of step with the list would put the pilot's cap on the chef.
  await openScene("toyroom");
  const all = await page.evaluate(() => window.HoleRender.wardrobe());
  assert.ok(all.length >= 50, "fixture: a wardrobe (" + all.length + ")");
  const res = await page.evaluate(async () => {
    const HR = window.HoleRender, out = [], frame = window.JoshToys.frame;
    const cv = document.createElement("canvas"); cv.width = 760; cv.height = 680;
    const c = cv.getContext("2d", { willReadFrequently: true });
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const hue = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (d < 28) return null; const h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
    const list = HR.wardrobe();
    // the stand-in, drawn by a kind and color no place has, to compare with
    const shot = (kind, col, col2, R, k, now) => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      const e = HR.eyeR(R) * k, sp = R * 0.42;
      c.save(); HR.WEAR[kind].draw(c, 360, 600, e, sp, col, col2, now); c.restore();
      return { d: c.getImageData(0, 0, cv.width, cv.height).data, limit: 600 - HR.WEAR[kind].up(e, sp) };
    };
    for (const [kind, col, col2] of list) {
      shot(kind, col, col2, 60, 1, 0);                      // asks for the picture
      for (let i = 0; i < 200 && window.__HOLE.info().waiting; i++) await new Promise((r) => setTimeout(r, 25));
      const row = { kind, col, over: 0, n: 0, own: 0 };
      for (const R of [18, 60, 160]) for (const k of [1, HR.EYE.wide]) for (const now of [0, 0.37, 1.1]) {
        const { d, limit } = shot(kind, col, col2, R, k, now);
        let top = -1;
        for (let y = 0; y < cv.height && top < 0; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 8) { top = y; break; }
        row.over = Math.max(row.over, limit - top);
        if (R !== 160 || k !== 1 || now) continue;
        const want = hue(rgb(col));
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 200) continue;
          row.n++;
          const h = hue([d[i], d[i + 1], d[i + 2]]);
          if (want === null ? h === null : h !== null && Math.min(Math.abs(h - want), 360 - Math.abs(h - want)) < 22) row.own++;
        }
      }
      const plain = document.createElement("canvas"); plain.width = plain.height = 240;
      const at = HR.FACE.length + list.findIndex((w) => w.join() === [kind, col, col2].filter(Boolean).join());
      await new Promise((r) => frame("gobble", at, (pic) => { const o = plain.getContext("2d"); o.drawImage(pic, 0, 0); let ink = 0; const q = o.getImageData(0, 0, 240, 240).data; for (let i = 3; i < q.length; i += 4) if (q[i] > 100) ink++; row.pic = ink; r(); }));
      out.push(row);
    }
    return out;
  });
  assert.equal(res.length, all.length);
  // what a kind is mostly made of, where that is not the color it is given
  const PART = { straw: 0.015, knight: 0.03, tophat: 0.3, propeller: 0.02, bubble: 0.02, party: 0.15, general: 0.1, rabbit: 0.2, mask: 0.3, bobble: 0.1, pirate: 0.2, headphones: 0.2, earflap: 0.1 };
  for (const r of res) {
    assert.ok(r.pic > 700, r.kind + " " + r.col + ": there is a picture of it on the sheet (" + r.pic + " px)");
    assert.ok(r.over <= 1, r.kind + " " + r.col + ": its picture reaches " + r.over.toFixed(1) + "px above the headroom it declares");
    if (r.kind !== "chef") assert.ok(r.own / r.n > (PART[r.kind] || 0.4), r.kind + " is " + r.col + " (" + Math.round(100 * r.own / r.n) + "% of its picture is)");
  }
  // and his eyes: two pictures a frame, in play
  await openScene("candy"); await frames(3);
  for (let i = 0; i < 100 && await page.evaluate(() => window.__HOLE.info().waiting); i++) await frames(3);
  await frames(2);
  assert.equal((await page.evaluate(() => window.__HOLE.info().face)).pics, 2, "both his eyes are pictures");
});

test("🚪 every way through a place, every button, bumper and sign is a picture — and a place asks for no more of them than it has", async () => {
  const list = await page.evaluate(() => {
    const seen = {};
    for (const d of window.HoleData.SCENES) {
      const st = window.HoleLogic.createGame(d), own = window.HoleRender.waysOf(d, st), at = (w, x, y) => { if (own.includes(w) && !seen[w]) seen[w] = [d.id, x, y]; };
      for (const E of window.HoleLogic.geomOf(d).ends) {
        if (!E.fly) at(window.HoleRender.WAYS.includes(E.look) ? E.look : "wormhole", E.x, E.y);
        else if (E.look === "cloud") at("cloud", E.x, E.y);
        else if (E.look !== "web") { at(E.live ? "barrel" : "target", E.x, E.y); at("stand", E.x, E.y); }
      }
      st.objects.forEach((o) => { if (o.press) { at("button", o.x, o.y); at("pressed", o.x, o.y); } if (o.bounce) at("bumper", o.x, o.y); });
      (d.signs || []).forEach((s) => at("plaque", s.x * st.W, s.y * st.H));
    }
    return { seen, all: window.HoleRender.WAYS };
  });
  assert.deepEqual(Object.keys(list.seen).sort(), list.all.slice().sort(), "each of the pictures is used by some place, and each place's are on the sheet");
  for (const [way, [id, x, y]] of Object.entries(list.seen)) {
    await page.evaluate(([id, x, y, way]) => {
      window.__HOLE.start(id);
      const st = window.__HOLE.state();
      st.hole.x = st.hole.tx = x; st.hole.y = st.hole.ty = y + 24;
      if (way === "pressed") st.objects.filter((o) => o.press).forEach((o) => { o.pressed = true; });
      window.__HOLE.snap();
    }, [id, x, y, way]);
    await page.waitForFunction(() => window.__HOLE.info().waiting === 0, null, { timeout: 15000 });
    const n = await page.evaluate(() => { window.__HOLE.snap(); return window.__HOLE.info().drawn.ways || 0; });
    assert.ok(n >= 1, way + " (" + id + "): drawn from its picture");
  }
});

test("🎩 with no pictures at all (the sheet never comes) Gobble still has his eyes and his hat, and nothing breaks", async () => {
  const c = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" });
  const p = await c.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.route(/assets\/toys\/gob(ble|ways)\.webp/, (r) => r.abort());
    await p.goto(baseURL + "#hole-play", { waitUntil: "load" });
    await p.waitForFunction(() => window.__HOLE && window.__HOLE.state());
    await p.evaluate(() => window.__HOLE.start("snow"));
    await p.waitForFunction(() => !window.__HOLE.info().waiting, null, { timeout: 15000 });
    await p.waitForTimeout(900);
    const f = await p.evaluate(() => { window.__HOLE.snap(); return window.__HOLE.info().face; });
    assert.ok(!f.pics, "fixture: the pictures never came");
    assert.equal(f.wear, "bobble", "his hat is drawn all the same");
    // the white of an eye beside the middle of his face, once he is done squinting at a gulp
    let white = 0;
    for (let t = 0; t < 40 && white <= 100; t++) { await p.waitForTimeout(100); white = await p.evaluate(() => {
      const st = window.__HOLE.state(), i = window.__HOLE.info(), cv = document.querySelector("#screen-hole-play canvas"), v = i.view, R = st.hole.r * v.s;
      const cy = v.oy + st.hole.y * v.s, x = v.ox + st.hole.x * v.s - R * 0.42, y = cy - (i.face.bottom - cy) - window.HoleRender.eyeR(R) * 0.25, k = cv.width / cv.clientWidth;
      const d = cv.getContext("2d").getImageData(Math.round((x - 12) * k), Math.round((y - 12) * k), Math.round(24 * k), Math.round(24 * k)).data; let n = 0;
      for (let q = 0; q < d.length; q += 4) if (d[q] > 245 && d[q + 1] > 245 && d[q + 2] > 245) n++;
      return n;
    }); }
    assert.ok(white > 100, "and his googly eyes (" + white + " white px)");
    assert.deepEqual(errs, []);
  } finally { await c.close(); }
});

test("every thing Gobble WEARS stays inside the headroom it declares — so the camera can never cut off a wizard's hat (ink checked at three sizes, plain and wide-eyed)", async () => {
  // The camera keeps `up` px above his eyes for what he wears (faceUp); a
  // drawing that pokes above its own `up` would be cut off at the island's
  // top edge with every number saying it fits. So each kind is DRAWN, and
  // its highest inked pixel is compared with what it declares.
  const res = await page.evaluate(() => {
    const HR = window.HoleRender, out = [];
    const cv = document.createElement("canvas"); cv.width = 760; cv.height = 680;
    const c = cv.getContext("2d");
    for (const kind of Object.keys(HR.WEAR)) {
      const W = HR.WEAR[kind];
      for (const R of [18, 60, 160]) for (const k of [1, HR.EYE.wide]) for (const now of [0, 0.37, 1.1]) {
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
        const e = HR.eyeR(R) * k, sp = R * 0.42, x = 360, y = 600;
        c.save(); W.draw(c, x, y, e, sp, "#ff5e7e", "#ffd24d", now); c.restore();
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        let top = -1, n = 0;
        for (let yy = 0; yy < cv.height && top < 0; yy++) {
          for (let xx = 0; xx < cv.width; xx++) if (d[(yy * cv.width + xx) * 4 + 3] > 8) { top = yy; break; }
        }
        for (let i = 3; i < d.length; i += 4 * 3) if (d[i] > 8) n++;
        out.push({ kind, R, k: +k.toFixed(2), now, top, n, limit: y - W.up(e, sp) });
      }
    }
    return out;
  });
  assert.ok(res.length >= 18 * 18, "fixture: every kind was drawn (" + res.length + ")");
  for (const r of res) {
    assert.ok(r.n > 20, r.kind + " R=" + r.R + ": it actually draws something (" + r.n + " px)");
    assert.ok(r.top >= r.limit - 1, r.kind + " R=" + r.R + " eyes x" + r.k + " t=" + r.now + ": its ink reaches " + (r.limit - r.top).toFixed(1) + "px above what it declares");
  }
});

test("a HAT gives way to the crown once he is big enough for the finale; a thing at his SIDE stays on", async () => {
  const kinds = await page.evaluate(() => {
    const W = window.HoleRender.WEAR, S = window.HoleData.SCENES;
    const top = S.find((d) => W[d.wear[0]].slot === "top"), side = S.find((d) => W[d.wear[0]].slot === "side");
    return { top: top.id, topWear: top.wear[0], side: side.id, sideWear: side.wear[0] };
  });
  await openScene(kinds.top);
  await frames(2);
  let f = await page.evaluate(() => window.__HOLE.info().face);
  assert.equal(f.wear, kinds.topWear, kinds.top + ": Gobble wears its " + kinds.topWear);
  assert.ok(!f.crown, "…and no crown yet");
  await makeTop();
  await frames(2);
  f = await page.evaluate(() => window.__HOLE.info().face);
  assert.ok(f.crown && f.wear === null, kinds.top + ": big enough, the " + kinds.topWear + " gives way to the crown (" + JSON.stringify(f) + ")");
  await openScene(kinds.side);
  await makeTop();
  await frames(2);
  f = await page.evaluate(() => window.__HOLE.info().face);
  assert.ok(f.crown && f.wear === kinds.sideWear, kinds.side + ": the " + kinds.sideWear + " stays on beside the crown (" + JSON.stringify(f) + ")");
});

test("HERO NIGHT (§19): Gobble wears a hero's MASK behind his eyes (it stays on beside the crown), and a WEB SWING hangs him from a web line all the way across", async () => {
  // a mask on his FACE: on from the start, and still on once crowned
  await openScene("webcity");
  await frames(2);
  let f = await page.evaluate(() => window.__HOLE.info().face);
  assert.equal(f.wear, "mask", "Web City: Gobble wears his hero's mask (" + JSON.stringify(f) + ")");
  await makeTop();
  await frames(2);
  f = await page.evaluate(() => window.__HOLE.info().face);
  assert.ok(f.crown && f.wear === "mask", "big enough: the mask stays on beside the crown (" + JSON.stringify(f) + ")");
  // THE WEB SWING: stand him by a swing and roll him on — while he flies,
  // a web line holds him (the frame's own record says so)
  await openScene("webcity");
  const flew = await page.evaluate(async () => {
    const st = window.__HOLE.state(), G = window.HoleLogic.geomOf("webcity");
    const E = G.ends.find((e) => e.fly && e.live && e.look === "web");
    const h = st.hole;
    h.x = h.tx = E.x; h.y = h.ty = E.y + 14; h.vx = h.vy = 0;
    window.HoleLogic.setTarget(st, E.x, E.y);
    let line = 0, flying = 0;
    for (let i = 0; i < 240 && !(flying && !st.fly); i++) {
      await new Promise((r) => requestAnimationFrame(r));
      if (!st.fly) { window.HoleLogic.setTarget(st, E.x, E.y); continue; }
      flying++;
      if (window.__HOLE.info().drawnNew.webline) line++;
    }
    return { flying, line };
  });
  assert.ok(flew.flying > 3, "fixture: he flew on the web swing (" + flew.flying + " frames)");
  assert.ok(flew.line >= flew.flying - 1, "a web line holds him all the way across (" + flew.line + " of " + flew.flying + " frames)");
});

test("a fresh place OPENS with a look at the whole island, then flies in to Gobble; a finger during it goes straight to him", async () => {
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
  await goLand("party");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="party"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "party");
  await page.waitForTimeout(80);
  const c0 = await cam();
  assert.ok(c0.intro, "a fresh place starts with the opening look");
  assert.ok(c0.span > c0.follow * 3, "…of (nearly) the whole island (" + c0.span.toFixed(0) + " vs " + c0.follow.toFixed(0) + " units)");
  // it RESTS there first — the moment a child sees the place's shape and
  // where its finale stands — rather than flying in from its first frame
  assert.ok(Math.abs(c0.span - c0.whole) < 0.5, "the look rests on the WHOLE island at first (" + c0.span.toFixed(1) + " of " + c0.whole.toFixed(1) + ")");
  await page.waitForFunction(() => !window.__HOLE.camera().intro, null, { timeout: 4000 });
  await page.waitForFunction(() => { const c = window.__HOLE.camera(); return Math.abs(c.span - c.follow) < 0.5; }, null, { timeout: 3000 });
  // again, and this time a finger lands during the opening look
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
  await goLand("party");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="party"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "party");
  // past the echo window (§20: a finger THAT soon after the door was the
  // door's echo, and rightly steers nothing) yet still inside the look
  await page.waitForTimeout(400);
  assert.ok((await cam()).intro, "fixture: the opening look is running");
  const f = await field();
  await page.mouse.move(f.cx + 60, f.cy - 60);
  await page.mouse.down();
  const c1 = await cam(), s1 = await state();
  await page.mouse.up();
  assert.ok(!c1.intro && Math.abs(c1.span - c1.follow) < 0.01, "a finger ends the look at once and the camera is on Gobble");
  assert.ok(s1.tx >= c1.view.x0 && s1.tx <= c1.view.x1 && s1.ty >= c1.view.y0 && s1.ty <= c1.view.y1,
    "…so the spot under the finger is a spot he can see");
});

test("a place he comes back to does NOT replay the opening look, and reduced motion never plays it", async () => {
  await openScene("build");
  await page.evaluate(() => window.__HOLE.autoplay(120));
  await page.evaluate(() => { const h = window.__HOLE.state().hole; window.__HOLE.moveTo(h.x, h.y); });
  await page.waitForTimeout(800);
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  assert.ok((await page.evaluate(() => window.__HOLE.save())).runs.build, "fixture: the place was left half-eaten");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="build"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "build");
  await page.waitForTimeout(80);
  assert.ok(!(await cam()).intro, "coming back starts right on Gobble");
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    await goLand("town");
    await page.waitForTimeout(400);
    await page.locator('.hole-door[data-scene="town"]').click();
    await page.waitForFunction(() => window.__HOLE.scene() === "town");
    await page.waitForTimeout(80);
    assert.ok(!(await cam()).intro, "under reduced motion a fresh place starts on Gobble too");
  } finally {
    await page.emulateMedia({ reducedMotion: null });
  }
});

test("the WIN pulls the camera all the way back: the whole island, and how much he ate", async () => {
  await openScene("toyroom");
  const c0 = await cam();
  assert.equal(c0.mode, "follow", "fixture: the camera follows him while he plays");
  await page.evaluate(() => window.__HOLE.autoplay(60 * 120, { until: "win" }));
  const s = await state(), c = await cam();
  assert.ok(s.won, "fixture: the place was won");
  assert.equal(c.mode, "whole", "the win switches the camera to the whole island");
  assert.ok(c.view.x0 <= 0 && c.view.x1 >= s.W && c.view.y0 <= 0 && c.view.y1 >= s.H,
    "…and every part of the island is in view (" + JSON.stringify(c.view) + ")");
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 5000 });
});

test("a finished place STOPS redrawing once its picture is still — and is drawn again when he comes back", async () => {
  // After the win the camera pulls back and the vortex empties the place;
  // once the last puff is gone nothing moves, and redrawing a still picture
  // behind the win dialog only takes time from its confetti.
  await openScene("space");
  await page.evaluate(() => window.__HOLE.autoplay(60 * 120));
  assert.ok((await state()).done, "fixture: the place is finished");
  // the camera is already all the way back (autoplay snaps it), but the
  // win's own moment — Gobble's wide eyes and the burp's puffs — is still to
  // play, so the picture is NOT still yet. (Two guards deliver this: the
  // eyes' timer and the pending puffs. Removing either alone stays green —
  // measured — because the other covers the same moment.)
  assert.ok(await page.evaluate(() => window.__HOLE.busy()), "the win's own moment keeps it busy until it has been drawn out");
  await page.waitForFunction(() => { const i = window.__HOLE.info(); return i && !window.__HOLE.busy(); }, null, { timeout: 8000 });
  const f0 = (await page.evaluate(() => window.__HOLE.info())).frames;
  await page.waitForTimeout(600);
  const f1 = (await page.evaluate(() => window.__HOLE.info())).frames;
  assert.ok(await page.evaluate(() => window.__HOLE.running()), "fixture: the loop is still running");
  assert.equal(f1, f0, "no redraw of a still picture (" + (f1 - f0) + " frames in 600ms)");
  // leave, turn the device (a new size CLEARS the canvas when he comes
  // back), and come back: the still picture must be painted again, or the
  // win dialog would sit on a blank field
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  await page.setViewportSize({ width: 414, height: 800 });
  try {
    await page.evaluate(() => { location.hash = "#hole-play"; });
    await page.locator("#screen-hole-play").waitFor({ state: "visible" });
    const drew = await page.waitForFunction((n) => window.__HOLE.info().frames > n, f1, { timeout: 4000 }).then(() => true, () => false);
    assert.ok(drew, "coming back must paint the still picture again — no frame was drawn");
    await page.waitForTimeout(100);
    const paint = await page.evaluate(() => {
    const cv = document.querySelector(".hole-canvas"), c = cv.getContext("2d");
    const d = c.getImageData(0, 0, cv.width, cv.height).data;
    let lit = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) lit++;
    return lit / Math.ceil(d.length / (4 * 97));
  });
    assert.ok(paint > 0.95, "coming back paints the whole field (" + (paint * 100).toFixed(0) + "% of the canvas)");
  } finally {
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test("a half-eaten place from the ONE-SCREEN version is dropped, and its ⭐ is kept", async () => {
  // Off the play screen FIRST: a live run rewrites the save (on a gulp, and
  // on leaving), and the reload must boot the seed, not re-open a place.
  await go("", "#screen-start");
  // a phase-1 save: no layout version on its run (its ids name a different,
  // one-screen island)
  await page.evaluate(() => localStorage.setItem("josh-gobble-v1", JSON.stringify({
    v: 1, done: { space: true }, demo: true, last: "picnic",
    runs: { picnic: { scene: "picnic", aspect: 1.2, eaten: [0, 1, 2, 3, 4], x: 60, y: 90 } },
  })));
  await page.reload({ waitUntil: "load" });
  await goLand("space");
  const sv = await page.evaluate(() => window.__HOLE.save());
  assert.ok(!("picnic" in sv.runs), "the old run is dropped (" + JSON.stringify(sv.runs) + ")");
  assert.deepEqual(sv.done, { space: true }, "the finished place is still finished");
  assert.ok(await page.locator('.hole-door[data-scene="space"] .hole-door__star').isVisible(), "…and wears its ⭐");
  await goLand("picnic");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="picnic"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "picnic");
  assert.equal((await state()).eaten, 0, "the picnic starts fresh in the big world");
  assert.ok((await cam()).intro, "…as a fresh place, with the opening look");
});

test("a half-eaten place from BEFORE it was laid out again is dropped on load — its door shows no ring for progress opening it would throw away, while an unchanged place keeps its ring", async () => {
  // Every run saved before fingerprints carries no `f`; restore trusts one
  // only on a place NOT in RULES.RELAID. The loader used to keep such runs,
  // so the door showed (say) a 15% ring and opening it started over — on
  // every device, for the twelve places phase 5 laid out again.
  const relaid = await page.evaluate(() => window.HoleData.RULES.RELAID.slice());
  assert.ok(relaid.includes("picnic") && !relaid.includes("build"), "fixture: the picnic was laid out again and the building site was not");
  await go("", "#screen-start");
  const ids = Array.from({ length: 40 }, (_, i) => i + 1);
  const v = await page.evaluate(() => window.HoleData.RULES.LAYOUT);
  await page.evaluate((o) => localStorage.setItem("josh-gobble-v1", JSON.stringify({
    v: 1, done: {}, demo: true, seen: { picnic: true, build: true },
    runs: {
      picnic: { v: o.v, scene: "picnic", eaten: o.ids, x: 100, y: 100 },
      build: { v: o.v, scene: "build", eaten: o.ids, x: 100, y: 100 },
    },
  })), { v, ids });
  await page.reload({ waitUntil: "load" });
  await go("#hole-home", "#screen-hole-home");
  const sv = await page.evaluate(() => window.__HOLE.save());
  assert.ok(!("picnic" in sv.runs), "the laid-out-again place's run is dropped on load (" + Object.keys(sv.runs) + ")");
  assert.ok("build" in sv.runs, "…while an unchanged place's run from before fingerprints is kept");
  await goLand("picnic");
  assert.ok(await page.locator('.hole-door[data-scene="picnic"] .hole-door__prog').isHidden(), "the picnic's door shows no ring");
  await goLand("build");
  assert.ok(await page.locator('.hole-door[data-scene="build"] .hole-door__prog').isVisible(), "the building site's door shows its ring");
  // and the ring tells the truth: opening the kept run resumes it
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="build"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "build");
  assert.equal((await state()).eaten, ids.length, "the building site resumes with what he ate");
  await go("", "#screen-start");
});

test("GROWN-UPS ONLY: ⚙️ starts Gobble Hole over — only the word 'reset' does it; every ⭐ and every half-eaten place go, the place he left cannot come back, and nothing outside Gobble Hole is touched", async () => {
  // The fixture: three finished places, seeded and booted from (a reload, or
  // the page keeps its own copy of the save), plus Josh's own ⭐ and a fort
  // save — neither of which this reset may touch.
  const KEY = "josh-gobble-v1";
  const FORT = JSON.stringify({ v: 1, stars: { casual: {}, normal: { 1: 3 }, heroic: {} }, settings: { sfx: true, music: false, dmgNumbers: false },
    difficulty: "normal", meta: [], ach: [], endlessBest: {}, midRun: null });
  // from the front door: a reload ON the play screen opens the last place again
  await go("", "#screen-start");
  await page.evaluate(({ k, fort }) => {
    localStorage.setItem(k, JSON.stringify({ v: 1, done: { toyroom: true, beach: true, space: true }, runs: {}, demo: true, last: "toyroom" }));
    localStorage.setItem("josh-won-count-feed", "1");
    localStorage.setItem("jon-td-save-v1", fort);
  }, { k: KEY, fort: FORT });
  await page.reload({ waitUntil: "load" });
  // …and one place he leaves HALF-eaten: it is saved, and it is also the run
  // parked in memory — the one ▶, a door or a deep link would carry on
  await goLand("picnic");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="picnic"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "picnic");
  await page.evaluate(() => { window.__HOLE.snap(); window.__HOLE.autoplay(60 * 20); const h = window.__HOLE.state().hole; window.__HOLE.moveTo(h.x, h.y); });
  await page.waitForTimeout(800);
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  await page.waitForTimeout(400);
  const doors = () => page.evaluate(() => ({
    stars: [...document.querySelectorAll(".hole-door__star")].filter((s) => !s.hidden).length,
    rings: [...document.querySelectorAll(".hole-door__prog")].filter((r) => !r.hidden).length,
    said: [...document.querySelectorAll(".hole-door")].filter((d) => /all eaten|percent eaten/.test(d.getAttribute("aria-label"))).length,
  }));
  const saved = await page.evaluate(() => window.__HOLE.save());
  assert.deepEqual(Object.keys(saved.done).sort(), ["beach", "space", "toyroom"], "fixture: three finished places");
  assert.ok(saved.runs.picnic && saved.runs.picnic.eaten.length >= 5, "fixture: the picnic is half-eaten and saved");
  assert.deepEqual(await doors(), { stars: 3, rings: 1, said: 4 }, "fixture: the doors show three ⭐ and one ring");

  // The button is a GROWN-UP's: small and quiet, on the home after the LAST
  // land door (never between doors), marked data-adult like Josh's own ⚙️
  await go("#hole-home", "#screen-hole-home");
  // a just-shown screen ignores a finger for 350ms (the echo guard)
  await page.waitForTimeout(400);
  const btn = await page.evaluate(() => {
    const b = document.getElementById("hole-reset"), r = b.getBoundingClientRect();
    const last = Math.max(...[...document.querySelectorAll(".hole-land")].map((d) => d.getBoundingClientRect().bottom));
    return { adult: b.dataset.adult, below: r.top - last, h: r.height, inHome: !!b.closest("#screen-hole-home") };
  });
  assert.equal(btn.adult, "1", "the button is marked adult-only");
  assert.ok(btn.inHome, "it lives on Gobble Hole's home");
  assert.ok(btn.below >= 16, "it sits after the last land door, clear of it (" + btn.below + "px)");
  assert.ok(btn.h < 75, "it is small and quiet, not a kid-sized target (" + btn.h + "px)");

  // A tap alone opens the gate and clears NOTHING; nor does OK with no word,
  // a wrong word, or Cancel
  const open = async () => {
    await page.locator("#hole-reset").scrollIntoViewIfNeeded();
    await page.locator("#hole-reset").click();
    await page.locator(".gate").waitFor({ state: "visible" });
  };
  await open();
  assert.match(await page.locator(".gate__msg").textContent(), /Gobble Hole/, "the gate says what it will clear");
  assert.equal(await page.locator(".gate__box").getAttribute("aria-label"), "Start Gobble Hole over", "…and its dialog is named for it");
  await page.locator(".gate__ok").click();
  assert.ok(await page.locator(".gate__err").isVisible(), "OK with no word only shows the hint");
  await page.locator(".gate__input").fill("banana");
  await page.locator(".gate__ok").click();
  assert.ok(await page.locator(".gate__err").isVisible(), "a wrong word only shows the hint");
  await page.locator(".gate__cancel").click();
  await page.locator(".gate").waitFor({ state: "hidden" });
  assert.deepEqual(await doors(), { stars: 3, rings: 1, said: 4 }, "nothing is cleared without the word");
  assert.deepEqual(await page.evaluate(() => window.__HOLE.save()), saved, "…and the save is untouched");

  // The word — any case — starts Gobble Hole over
  await page.waitForTimeout(400);
  await open();
  await page.locator(".gate__input").fill("Reset");
  await page.locator(".gate__ok").click();
  await page.locator(".gate").waitFor({ state: "hidden" });
  assert.match(await page.locator(".gate__done").last().textContent(), /Gobble Hole starts over/, "the grown-up is told it worked");
  assert.deepEqual(await doors(), { stars: 0, rings: 0, said: 0 }, "every ⭐ and every ring is gone from the doors");
  const after = await page.evaluate(() => window.__HOLE.save());
  assert.deepEqual(after.done, {}, "no place is finished any more");
  assert.deepEqual(after.runs, {}, "no place is half-eaten any more");
  assert.equal(after.demo, true, "how to play is not progress: he is not shown the ghost hand again (👂 still shows it)");

  // The place he left cannot come back. A wipe that left the run PARKED in
  // memory alive would put it straight back: a deep link carries the parked
  // run on, and leaving the play screen saves it. (A freshly opened place may
  // gulp a starter or two on its own — the magnet — so "fresh" means far
  // short of the old progress, not zero.)
  const old = saved.runs.picnic.eaten.length;
  assert.ok(old >= 10, "fixture: enough was eaten to tell old from fresh (" + old + ")");
  assert.equal(await page.evaluate(() => window.__HOLE.state()), null, "the run parked in memory is dropped too");
  await page.evaluate(() => { location.hash = "#hole-play"; });
  await page.waitForFunction(() => window.__HOLE.scene(), null, { timeout: 8000 });
  assert.notEqual(await page.evaluate(() => window.__HOLE.scene()), "picnic", "a deep link does not carry the old picnic on");
  await page.waitForTimeout(400); // a just-shown screen ignores a finger for 350ms (the echo guard)
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });
  await page.reload({ waitUntil: "load" });
  await goLand("picnic");
  const kept = await page.evaluate(() => window.__HOLE.save());
  assert.deepEqual(kept.done, {}, "after a reload no place is finished");
  assert.ok(!kept.runs.picnic, "…and the old picnic was never saved back");
  const d2 = await doors();
  assert.equal(d2.stars, 0, "…and no door wears a ⭐");
  assert.ok(await page.locator('.hole-door[data-scene="picnic"] .hole-door__prog').isHidden(), "…nor the picnic its ring");
  await page.waitForTimeout(400);
  await page.locator('.hole-door[data-scene="picnic"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "picnic");
  const fresh = (await state()).eaten;
  assert.ok(fresh <= 2, "its door opens the picnic FRESH (" + fresh + " eaten, against " + old + " before)");
  await page.waitForTimeout(400);
  await page.locator(".hole-back").click();
  await page.locator("#screen-hole-land").waitFor({ state: "visible" });

  // Nothing outside Gobble Hole was touched
  const out = await page.evaluate(() => ({ josh: localStorage.getItem("josh-won-count-feed"), fort: localStorage.getItem("jon-td-save-v1") }));
  assert.equal(out.josh, "1", "Josh's own ⭐ survives Gobble Hole's reset");
  assert.equal(out.fort, FORT, "…and so does the fort");

  // …and the other way round: Josh's ⭐ reset never touches Gobble Hole
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, done: { toyroom: true }, runs: {}, demo: true, last: "toyroom" })), KEY);
  await page.reload({ waitUntil: "load" });
  await go("#home", "#screen-home");
  await page.waitForTimeout(400);
  await page.locator("#reset-stars").scrollIntoViewIfNeeded();
  await page.locator("#reset-stars").click();
  await page.locator(".gate").waitFor({ state: "visible" });
  assert.equal(await page.locator(".gate__box").getAttribute("aria-label"), "Reset stars", "Josh's ⚙️ asks for its own reset");
  await page.locator(".gate__input").fill("reset");
  await page.locator(".gate__ok").click();
  await page.locator(".gate").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => localStorage.getItem("josh-won-count-feed")), null, "Josh's reset cleared his ⭐");
  const gob = await page.evaluate((k) => localStorage.getItem(k), KEY);
  assert.ok(gob, "…and left Gobble Hole's save alone");
  assert.deepEqual(JSON.parse(gob).done, { toyroom: true }, "…its ⭐ and all");
  await page.evaluate(() => { localStorage.removeItem("jon-td-save-v1"); window.__HOLE.reset({ demoSeen: true }); });
});

test("two places on the SAME ground draw their OWN floor marks (seeded by the place, not the ground) — and one place draws its floor the same way every time", async () => {
  // Phase 5 puts many places on a shared ground (two on grass, three on sand,
  // the cloud twice…). The floor marks were seeded by the GROUND, so two
  // places on grass drew the very same marks, square for square. Now each
  // place seeds its own. Two lab places identical but for their id, every
  // thing in them gone (so only the floor, the island and Gobble are drawn),
  // the same camera: the pictures must differ — and the same place drawn
  // again must not (the control: nothing else in the frame moves).
  await openScene("farm");
  // Gobble BLINKS every 2.5-5.5s, so two draws of one place can catch an eye
  // shut (measured: 411-760 px, all on his face at the screen's middle) —
  // the floor is what is compared here, so reduced motion holds his eyes open
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ids = await page.evaluate(() => {
    const mk = (id) => ({
      id, name: "Floor " + id, door: "🧪", color: "#888888", ground: "grass", hole: "gobble",
      backdrop: ["#ffffff", "#eeeeee"], start: [0.5, 0.9], starters: 0,
      tiers: [
        { r: [3.1, 3.6], items: [["🍬", 150]] }, { r: [4.8, 5.4], items: [["🍪", 90]] },
        { r: [7.0, 7.8], items: [["🍩", 60]] }, { r: [10.0, 11.0], items: [["🎁", 30]] }, { r: [14.0, 15.0], items: [["🏠", 16]] },
      ],
      finale: { e: "🏰", r: 20, at: [0.5, 0.12], say: "the castle" },
    });
    const a = mk("lab-floor-a"), b = mk("lab-floor-b");
    window.HoleData.SCENES.push(a, b);
    return [a.id, b.id];
  });
  try {
    const draw = async (sid) => {
      await page.evaluate((x) => window.__HOLE.start(x), sid);
      await page.waitForFunction((x) => window.__HOLE.scene() === x && !window.__HOLE.info().waiting && window.__HOLE.info().floor === "picture", sid);
      return page.evaluate(() => {
        const st = window.__HOLE.state(), L = window.HoleLogic;
        for (const o of st.objects) o.st = L.GONE;
        const h = st.hole; h.x = h.tx = st.W * 0.5; h.y = h.ty = st.H * 0.6; h.vx = h.vy = 0;
        const cv = document.querySelector("#screen-hole-play .hole-canvas"), c = cv.getContext("2d");
        // …without his face, in the middle of the screen: his eyes look about after a moment, and on a
        // slow machine one draw caught them before it and the next after (607 px, all of them his eyes)
        const grab = () => { const d = c.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, mx = W / 2, my = cv.height / 2; for (let y = Math.round(my - 70); y < my + 70; y++) d.fill(0, (y * W + Math.round(mx - 70)) * 4, (y * W + Math.round(mx + 70)) * 4); return d; };
        const same = (a, b) => { let n = 0; for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) n++; return n; };
        // the camera settles on him, then two frames in a row must agree
        let prev = null;
        for (let i = 0; i < 60; i++) { window.__HOLE.snap(); const g = grab(); if (prev && i > 20 && same(prev, g) === 0) return Array.from(g); prev = g; }
        return null;
      });
    };
    const a1 = await draw(ids[0]), b1 = await draw(ids[1]), a2 = await draw(ids[0]);
    assert.ok(a1 && b1 && a2, "fixture: each floor comes out the same twice in a row");
    const diff = (a, b) => { let n = 0; for (let k = 0; k < a.length; k += 4) if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) n++; return n; };
    assert.ok(diff(a1, a2) <= 60, "the same place draws its floor the same way every time (" + diff(a1, a2) + " px differ)");
    // the bar is a measured separation: 65,066 px differ with the marks seeded
    // by the place
    // (two things make it so: where a place's floor starts, and its own lights and darks)
    assert.ok(diff(a1, b1) >= 10000, "two places on one ground draw their own floor marks (" + diff(a1, b1) + " px differ)");
  } finally {
    await page.evaluate((x) => { const S = window.HoleData.SCENES; for (const id of x) S.splice(S.findIndex((d) => d.id === id), 1); }, ids);
    await page.emulateMedia({ reducedMotion: null });
  }
});

test("§17: every NEW thing is DRAWN where he can see it — a button and its wire, a gate's pips, a bumper's ring, a power-up's glow, a piñata's cracks, a cannon, a turntable, the count tally — and HEARD through the real drain, each with its own sound and words", async () => {
  // A test PLACE with one of everything, put in the list for this test only
  // (the engine's lab precedent): each new thing is driven on its own, away
  // from the shipped places' crowds.
  await openScene("farm");
  const id = await page.evaluate(() => {
    const def = {
      id: "lab-all", name: "Lab", door: "🧪", color: "#888888", ground: "wood", hole: "gobble",
      backdrop: ["#ffffff", "#eeeeee"], start: [0.5, 0.9], starters: 0,
      portals: [{ a: [0.15, 0.5], b: [0.85, 0.2], oneway: true, fly: true }],
      flows: [{ spin: [0.8, 0.62, 0.08], v: 20 }],
      count: { e: "🍬", by: 2, say: "sweets" },
      tiers: [
        { r: [3.1, 3.6], items: [["🍬", 150], ["🗝️", 2, { key: "g" }], ["🧲", 1, { power: "magnet" }], ["🌱", 1, { sprout: [["🌷", 2, 1]] }]] },
        { r: [4.8, 5.4], items: [["🍪", 90]] },
        { r: [7.0, 7.8], items: [["🍩", 60]] },
        { r: [10.0, 11.0], items: [["🎁", 30], ["🍄", 1, { bounce: true }], ["🪅", 1, { shake: [["🍬", 3, 1]], hits: 3 }],
          ["🔴", 1, { press: "g" }], ["🚧", 1, { lock: "g", at: { pts: [[0.5, 0.3]] } }]] },
        { r: [14.0, 15.0], items: [["🏠", 16]] },
      ],
      finale: { e: "🏰", r: 20, at: [0.5, 0.12], say: "the castle" },
    };
    window.HoleData.SCENES.push(def);
    return def.id;
  });
  try {
    await page.evaluate((sid) => window.__HOLE.start(sid), id);
    await page.waitForFunction((sid) => window.__HOLE.scene() === sid, id);
    // stand him next to a thing and draw one frame: what did the picture hold?
    const look = (pick) => page.evaluate((p) => {
      const st = window.__HOLE.state(), L = window.HoleLogic, G = L.geomOf("lab-all");
      let at = null;
      if (p === "cannon") at = G.ends.find((e) => e.fly && e.live);
      else if (p === "spin") at = G.flows.find((f) => f.spin).spin;
      else at = st.objects.find((o) => o[p] || (p === "sprout" && o.box === "sprout"));
      const h = st.hole;
      h.x = h.tx = at.x; h.y = h.ty = at.y + 24; h.vx = h.vy = 0;
      window.__HOLE.snap();
      const i = window.__HOLE.info();
      return { feat: i.feat, nw: i.drawnNew };
    }, pick);
    const b = await look("press");
    assert.ok(b.nw.buttons >= 1, "a button is drawn into the floor (" + JSON.stringify(b.nw) + ")");
    assert.ok(b.feat.wires >= 1, "…with a wire from the button to its gate (" + JSON.stringify(b.feat) + ")");
    const g = await look("lock");
    assert.ok(g.nw.pips >= 3, "a gate wanting three things wears a pip for each (" + g.nw.pips + ")");
    const bu = await look("bounce");
    assert.ok(bu.nw.bumpers >= 1, "a bumper too big to eat wears its bouncy ring (" + JSON.stringify(bu.nw) + ")");
    const pw = await look("power");
    assert.ok(pw.nw.powers >= 1, "a power-up glows (" + JSON.stringify(pw.nw) + ")");
    const cn = await look("cannon");
    assert.ok(cn.feat.cannons >= 1, "a cannon is drawn at its end (" + JSON.stringify(cn.feat) + ")");
    const sp = await look("spin");
    assert.ok(sp.feat.spin >= 1, "a turntable is drawn (" + JSON.stringify(sp.feat) + ")");
    assert.ok(sp.nw.tally > 0, "count mode shows its tally on screen (" + sp.nw.tally + ")");
    // a piñata bumped once wears a crack
    const cr = await page.evaluate(() => {
      const st = window.__HOLE.state(), p = st.objects.find((o) => o.hits);
      p.hit = 1;
      const h = st.hole;
      h.x = h.tx = p.x; h.y = h.ty = p.y + 24;
      window.__HOLE.snap();
      return window.__HOLE.info().drawnNew;
    });
    assert.ok(cr.cracks >= 1, "a bumped piñata shows its cracks (" + JSON.stringify(cr) + ")");

    // HEARD: every new event through the real drain — a sound, and the words.
    // The real frames go on running, so first everything is "met" (else
    // standing by the piñata above introduces it mid-check) and the place's
    // own opening line has been said.
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      const st = window.__HOLE.state(), h = st.hole;
      for (const k of ["keys", "button", "bounce", "hits", "power", "sprout", "launch", "swing", "spin", "count"]) st.met[k] = true;
      // …and he goes back to where he started, away from anything too big
      h.x = h.tx = st.start.x; h.y = h.ty = st.start.y; h.vx = h.vy = 0;
    });
    await page.evaluate(() => {
      const A = window.JoshAudio;
      window.__tones = []; window.__said = [];
      A.__play = A.__play || A.play; A.__say = A.__say || A.say;
      A.play = (name, o) => { window.__tones.push((o && o.freq) || name); };
      A.say = (t) => { if (!A.isMuted()) window.__said.push(t); };
      A.setMuted(false);
    });
    const SAY = await page.evaluate(() => window.HoleData.SAY);
    const ids = await page.evaluate(() => {
      const s = window.__HOLE.state();
      return { lock: s.objects.find((o) => o.lock).id, bump: s.objects.find((o) => o.bounce).id, pin: s.objects.find((o) => o.hits).id };
    });
    const fire = async (ev, wait) => {
      await page.evaluate((e) => { window.__tones = []; window.__said = []; window.__HOLE.state().events.push(e); }, ev);
      await page.evaluate((ms) => window.__drained(ms), wait || 350);
      return page.evaluate(() => ({ tones: window.__tones.slice(), said: window.__said.slice() }));
    };
    const CASES = [
      [{ type: "opener", key: "g", id: 1, how: "key", n: 1, of: 3 }, "One of three!"],
      [{ type: "opener", key: "g", id: 2, how: "key", n: 2, of: 3 }, "Two of three!"],
      [{ type: "opener", key: "g", id: 3, how: "press", n: 3, of: 3 }, null],
      [{ type: "unlock", key: "g", ids: [ids.lock] }, SAY.unlockPress],
      // (a bumper's words share the "too big" gap with every bump, and he
      // stood by it above, so its words are checked on a fresh run below)
      [{ type: "bump", id: ids.bump, solid: true, locked: false, bounce: true }, undefined],
      [{ type: "hit", id: ids.pin, n: 1, of: 3, kids: [], last: false, x: 100, y: 100 }, "One!"],
      [{ type: "hit", id: ids.pin, n: 3, of: 3, kids: [], last: true, x: 100, y: 100 }, SAY.hitLast],
      [{ type: "launch", from: [100, 100], to: [300, 300], portal: 0 }, SAY.launch],
      [{ type: "land", x: 300, y: 300 }, null],
      // a web swing (§19): a cannon's flight on a web — its own THWIP and word
      [{ type: "launch", from: [100, 100], to: [300, 300], portal: 1, look: "web" }, SAY.swing],
      [{ type: "meet", kind: "swing", id: -1, x: 100, y: 100, n: 0 }, SAY.meet.swing],
      [{ type: "flee", id: 5 }, SAY.flee],
      [{ type: "power", kind: "magnet", id: 6 }, SAY.power.magnet],
      [{ type: "power", kind: "zoom", id: 6 }, SAY.power.zoom],
      [{ type: "sprout", id: 7, kids: [], x: 100, y: 100 }, SAY.sprout],
      [{ type: "meet", kind: "button", id: 8, x: 100, y: 100, n: 0 }, SAY.meet.button],
      [{ type: "meet", kind: "keys", id: 8, x: 100, y: 100, n: 3 }, "This gate needs three things to open it! Find them all!"],
      [{ type: "meet", kind: "count", id: -1, x: 100, y: 100, n: 150 }, "Let's count the sweets!"],
    ];
    const sounds = {};
    for (const [ev, line] of CASES) {
      const r = await fire(ev);
      const name = ev.type + (ev.kind ? ":" + ev.kind : "") + (ev.how ? ":" + ev.how : "") + (ev.look ? ":" + ev.look : "") + (ev.last ? ":last" : "");
      assert.ok(r.tones.length > 0, name + " makes a sound");
      sounds[name] = r.tones.join(",");
      if (line) assert.deepEqual(r.said, [line], name + " says " + JSON.stringify(line) + ": " + JSON.stringify(r.said));
      else if (line === null) assert.deepEqual(r.said, [], name + " has a sound and no words: " + JSON.stringify(r.said));
    }
    // a bumper's knock is not the "too big" bump: it never sounds like a mistake
    // (nor like a wall of things too big: a bumper IS a solid, so the same
    // event without `bounce` is the wall's thud — it must sound unlike both)
    const plain = await fire({ type: "bump", id: ids.bump, solid: false, locked: false });
    const wall = await fire({ type: "bump", id: ids.bump, solid: true, locked: false });
    assert.notEqual(sounds["bump"], plain.tones.join(","), "a bumper boings, unlike a plain too-big bump");
    assert.notEqual(sounds["bump"], wall.tones.join(","), "…and unlike a wall's thud");
    // a web swing THWIPS: it never sounds like a cannon's boom
    assert.notEqual(sounds["launch:web"], sounds["launch"], "a web swing sounds unlike a cannon");
    // count mode: a number for each — rationed, so a slurp's three-at-once
    // never builds a queue of numbers that falls behind — and always the last
    const cnt = await page.evaluate(async () => {
      const st = window.__HOLE.state(), out = [];
      const pause = (ms) => new Promise((r) => setTimeout(r, ms));
      await pause(900);
      window.__said = [];
      st.events.push({ type: "count", k: 1, n: 2, of: 4, last: false }, { type: "count", k: 2, n: 4, of: 4, last: false });
      await window.__drained(350); out.push(window.__said.slice());
      await pause(500); window.__said = [];
      st.events.push({ type: "count", k: 3, n: 6, of: 4, last: false });
      await window.__drained(350); out.push(window.__said.slice());
      window.__said = [];
      st.events.push({ type: "count", k: 4, n: 8, of: 4, last: true });
      await window.__drained(350); out.push(window.__said.slice());
      return out;
    });
    assert.deepEqual(cnt[0], ["2"], "two at once: the first number is said, the second waits for the tally (" + JSON.stringify(cnt) + ")");
    assert.deepEqual(cnt[1], ["6"], "a moment later the next number is said again (by twos): " + JSON.stringify(cnt));
    assert.deepEqual(cnt[2], ["8! That's all the sweets!"], "the last one is always said, with the total, however soon: " + JSON.stringify(cnt));
    // a locked gate whose keys are all found asks for its BUTTON — it must
    // never send him looking for a key it does not have (a fresh run, so the
    // "too big" lines' shared gap is fresh too)
    // (a fresh run each, so the "too big" lines' shared gap is fresh too)
    const fresh = async () => {
      await page.evaluate((sid) => window.__HOLE.start(sid), id);
      await page.waitForTimeout(700);
      await page.evaluate(() => {
        const st = window.__HOLE.state();
        for (const k of ["keys", "button", "bounce", "hits", "power", "sprout", "launch", "swing", "spin", "count"]) st.met[k] = true;
      });
    };
    await fresh();
    const boing = await fire({ type: "bump", id: ids.bump, solid: true, locked: false, bounce: true });
    assert.deepEqual(boing.said, [SAY.boing], "a bumper too big to eat says boing, never 'locked': " + JSON.stringify(boing.said));
    await fresh();
    const asked = await page.evaluate(async () => {
      const st = window.__HOLE.state(), L = window.HoleLogic;
      for (const o of st.objects) if (o.key) o.st = L.GONE;
      window.__said = [];
      st.events.push({ type: "bump", id: st.objects.find((o) => o.lock).id, solid: true, locked: true });
      await window.__drained(350);
      return window.__said.slice();
    });
    assert.deepEqual(asked, [SAY.lockedButton], "keys found, button left: the gate asks for the button (" + JSON.stringify(asked) + ")");
  } finally {
    await page.evaluate((sid) => {
      const A = window.JoshAudio;
      if (A.__play) { A.play = A.__play; A.say = A.__say; }
      A.setMuted(true);
      const S = window.HoleData.SCENES, i = S.findIndex((d) => d.id === sid);
      if (i >= 0) S.splice(i, 1);
    }, id);
  }
});

test("§20: a DOUBLE-TAP on a place's door is ONE tap — its echo lands on the field just under the door and must neither end the opening look nor steer him; a tap he aims a moment later does", { skip: SAFARI && "a finger at its own moment, on a page made slow, is something only Chromium can do" }, async () => {
  // Found by an audit: the field steers on pointerdown, which the click-only
  // echo guard never saw, so the second tap of a double tap on a place's door
  // ended the look at the whole island and sent Gobble toward the spot under
  // the door. A four-year-old double-taps every door.
  const read = () => page.evaluate(() => {
    const st = window.__HOLE.state(), h = st.hole;
    return { scene: window.__HOLE.scene(), intro: window.__HOLE.camera().intro, off: Math.hypot(h.tx - h.x, h.ty - h.y) };
  });
  // A FINGER's taps: a phone stamps each touch with the moment the finger
  // landed, however busy the page is, and opening a place is heavy work — so
  // the echo's event waits in the queue and is HANDLED long after it
  // happened. page.touchscreen.tap waits for each tap to be handled, which
  // stretches a 140ms double tap to ~480ms and makes it not a double tap at
  // all; here each touch goes out at its real moment, carrying its real time.
  // The CPU is slowed 4x (a slower iPad) so "handled late" is certain: judged
  // by when it was HANDLED the echo is ~1s late and gets through, judged by
  // when the finger LANDED it is the door's own echo.
  const cdp = await fingers(context, page);
  const fingerTaps = async (x, y, gaps) => {
    const t0 = Date.now();
    for (const g of gaps) {
      const wait = t0 + g - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }], timestamp: (t0 + g) / 1000 });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], timestamp: (t0 + g + 50) / 1000 });
    }
  };
  // the echo must really REACH the field, or "it changed nothing" is vacuous.
  // The look is read the moment the echo is judged, before and after: it ends
  // by itself 2.2s in, and a read a busy machine made late blamed the echo.
  const countField = () => page.evaluate(() => {
    window.__fieldDowns = 0; window.__look = [];
    const cv = document.querySelector("#screen-hole-play canvas");
    const look = () => { window.__look.push(window.__HOLE.camera().intro); };
    if (!cv.__counting) {
      cv.__counting = true;
      cv.addEventListener("pointerdown", () => { look(); }, true);
      window.addEventListener("pointerdown", (e) => { if (e.target === cv) { look(); window.__fieldDowns++; } });
    }
  });
  const lookAtEcho = () => page.evaluate(() => window.__look.slice(0, 2));
  const echoLanded = () => page.waitForFunction(() => window.__fieldDowns >= 1, null, { timeout: 15000 });
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
  await goLand("castle");
  await page.waitForTimeout(450);
  await countField();
  const b = await page.locator('.hole-door[data-scene="castle"]').boundingBox();
  const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  try { await fingerTaps(c.x, c.y, [0, 140]); await echoLanded(); }
  finally { await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }); }
  const s = await read();
  assert.equal(s.scene, "castle", "the door opened its place");
  assert.deepEqual(await lookAtEcho(), [true, true], "the echo came during the opening look of the whole island, and did not end it");
  assert.ok(s.off < 0.01, "…nor steer him (his target is " + s.off.toFixed(1) + " units off)");
  // the control: a tap he aims once the place is up is a real tap
  await page.waitForTimeout(400);
  await page.touchscreen.tap(c.x, c.y + 40);
  await page.waitForTimeout(100);
  const t = await read();
  assert.equal(t.intro, false, "a tap a moment later goes straight to him");
  assert.ok(t.off > 1, "…and steers him (target " + t.off.toFixed(1) + " units off)");
  // ▶ opens the next place in this same spot, so its echo is the same trap
  await page.evaluate(() => window.__HOLE.autoplay(60 * 120));
  await page.locator(".hole-win").waitFor({ state: "visible", timeout: 6000 });
  await page.waitForTimeout(450);
  const nb = await page.locator(".hole-next").boundingBox();
  const n = { x: nb.x + nb.width / 2, y: nb.y + nb.height / 2 };
  await countField();
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  try { await fingerTaps(n.x, n.y, [0, 140]); await echoLanded(); }
  finally { await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }); }
  const u = await read();
  assert.notEqual(u.scene, "castle", "fixture: ▶ opened the next place");
  assert.deepEqual(await lookAtEcho(), [true, true], "the echo of ▶ came during the next place's opening look, and did not end it");
  assert.ok(u.off < 0.01, "…nor steer him (" + u.off.toFixed(1) + " units off)");
  await cdp.detach();
  await go("", "#screen-start");
});

test("§20: the FIRST-time ghost hand never fights his finger — a child who starts dragging at once keeps Gobble, and 👂 still shows the hand on request", async () => {
  // Found by an audit: the hand waits out the opening look, which his first
  // touch ends, so it started while his finger was down and took Gobble away
  // from it for a second and a half.
  await page.evaluate(() => { localStorage.removeItem("josh-gobble-v1"); window.__HOLE.reset(); });
  assert.equal(await page.evaluate(() => window.__HOLE.save().demo), false, "fixture: he has never been shown");
  await goLand("picnic");
  await page.waitForTimeout(450);
  await page.locator('.hole-door[data-scene="picnic"]').click();
  await page.waitForFunction(() => window.__HOLE.scene() === "picnic");
  await page.waitForTimeout(400);
  const cdp = await fingers(context, page);
  const cv = await page.evaluate(() => document.querySelector(".hole-canvas").getBoundingClientRect().toJSON());
  const f = { x: cv.left + cv.width * 0.2, y: cv.top + cv.height * 0.25 };
  const samples = [];
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: f.x, y: f.y, id: 1 }] });
    for (let i = 0; i < 25; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: f.x + (i % 2), y: f.y, id: 1 }] });
      await page.waitForTimeout(100);
      samples.push(await page.evaluate(async (p) => {
        const was = window.__HOLE.worldAt(p.x, p.y);
        await new Promise((ok) => requestAnimationFrame(ok));
        const h = window.__HOLE.state().hole, w = window.__HOLE.worldAt(p.x, p.y);
        // (less what the camera moved in one frame: on a slow machine that is several units)
        return { demo: window.__HOLE.demo(), off: Math.max(0, Math.hypot(h.tx - w.x, h.ty - w.y) - Math.hypot(w.x - was.x, w.y - was.y)) };
      }, f));
    }
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  }
  assert.equal(samples.filter((x) => x.demo).length, 0, "the hand never started under his finger (" + samples.map((x) => (x.demo ? "D" : "-") + x.off.toFixed(0)).join(" ") + ")");
  // A lone sample can read a few units off: the finger's world point is read
  // in the test while the camera moves (a grow zooms it out between the
  // engine's read and ours) — measured at 5.8 once in 10 runs, between 0.9s.
  // The defect lasts the hand's whole 1.5s, so TWO samples off in a row fail.
  const offs = samples.slice(2).map((x) => x.off >= 3);
  assert.ok(!offs.some((o, i) => o && offs[i + 1]), "Gobble heads for his finger the whole time (" + samples.map((x) => x.off.toFixed(1)).join(" ") + ")");
  // 👂 is an ASK: it shows the hand even though he has steered
  await page.waitForTimeout(400);
  await page.locator("#screen-hole-play .hole-hear").click();
  assert.ok(await page.evaluate(() => window.__HOLE.demo()), "👂 still shows the ghost hand");
  await go("", "#screen-start");
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
});

test("§20: a half-eaten run from before its place was laid out AGAIN (a fingerprint that no longer matches) is dropped on load — no door ring promises progress that opening it would drop", async () => {
  // Found by an audit after Volcano Island was laid out again: the loader
  // checked a fingerprinted run's shape but not its fingerprint, so the door
  // wore "17 percent eaten" and opening it started over.
  const P = await page.evaluate(() => window.HoleData.PRINTS);
  assert.equal(typeof P.volcano, "string", "fixture: the volcano has a pinned fingerprint");
  await go("", "#screen-start");
  const v = await page.evaluate(() => window.HoleData.RULES.LAYOUT);
  const ids = Array.from({ length: 40 }, (_, i) => i + 1);
  await page.evaluate((o) => localStorage.setItem("josh-gobble-v1", JSON.stringify({
    v: 1, done: {}, demo: true, seen: { volcano: true, build: true },
    runs: {
      volcano: { v: o.v, scene: "volcano", f: o.P.volcano + "-old", eaten: o.ids, pressed: [], x: 100, y: 100 },
      build: { v: o.v, scene: "build", f: o.P.build, eaten: o.ids, pressed: [], x: 100, y: 100 },
    },
  })), { v, ids, P });
  await page.reload({ waitUntil: "load" });
  await go("#hole-home", "#screen-hole-home");
  const sv = await page.evaluate(() => window.__HOLE.save());
  assert.ok(!("volcano" in sv.runs), "the run with a stale fingerprint is dropped on load (" + Object.keys(sv.runs) + ")");
  assert.ok("build" in sv.runs, "…while a run whose fingerprint matches is kept");
  await goLand("volcano");
  assert.ok(await page.locator('.hole-door[data-scene="volcano"] .hole-door__prog').isHidden(), "the volcano's door shows no ring");
  await goLand("build");
  assert.ok(await page.locator('.hole-door[data-scene="build"] .hole-door__prog').isVisible(), "the building site's door keeps its ring");
  await go("", "#screen-start");
  await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
});

test("§20: TWO TABS of the app never wipe each other's ⭐ — a tab left open from before folds in what the other stored; only the grown-ups reset writes without folding", async () => {
  // Found by an audit: each tab holds its own copy of the save, so a tab
  // opened earlier wrote its stale copy over a ⭐ the other tab had just won —
  // merely opening a door was enough.
  await page.evaluate(() => { localStorage.removeItem("josh-gobble-v1"); window.__HOLE.reset({ demoSeen: true }); });
  // tab A half-eats the picnic first, so tab B opens knowing that run
  await go("#hole-home", "#screen-hole-home");
  await page.evaluate(() => window.__HOLE.start("picnic"));
  await go("#hole-play", "#screen-hole-play");
  await page.evaluate(() => window.__HOLE.autoplay(300));
  assert.ok(await page.evaluate(() => !!JSON.parse(localStorage.getItem("josh-gobble-v1")).runs.picnic), "fixture: the half-eaten picnic is stored");
  const B = await context.newPage();
  B.on("pageerror", (e) => pageErrors.push("tab B: " + e));
  try {
    await B.goto(baseURL + "#hole-home", { waitUntil: "load" });
    await B.locator("#screen-hole-home").waitFor({ state: "visible" });
    assert.ok(await B.evaluate(() => !!window.__HOLE.save().runs.picnic), "fixture: tab B opened knowing the half-eaten picnic");
    // tab A now wins the picnic
    await page.bringToFront();
    await page.evaluate(() => { for (let i = 0; i < 5; i++) { if (window.__HOLE.autoplay(20000, { until: "win" }).won) break; } });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("josh-gobble-v1")).done.picnic === true);
    // tab B, open from before, opens the farm and eats a little
    await B.bringToFront();
    await B.evaluate(() => { location.hash = "#hole-land-town"; });
    await B.locator("#screen-hole-land").waitFor({ state: "visible" });
    await B.waitForTimeout(450);
    await B.locator('.hole-door[data-scene="farm"]').click();
    await B.waitForFunction(() => window.__HOLE.scene() === "farm");
    await B.evaluate(() => window.__HOLE.autoplay(600));
    const stored = await B.evaluate(() => JSON.parse(localStorage.getItem("josh-gobble-v1")));
    assert.equal(stored.done.picnic, true, "the picnic's ⭐ won in tab A survives tab B's writes");
    assert.ok(!stored.runs.picnic, "…and the half-eaten picnic tab B knew of is gone, not written back over the win");
    assert.ok(stored.runs.farm && stored.runs.farm.eaten.length > 0, "…and tab B's own farm run is stored");
    assert.equal((await B.evaluate(() => window.__HOLE.save())).done.picnic, true, "tab B now knows about the picnic's ⭐ too");
    // the one write that must not fold: a grown-up's reset. Tab A writes
    // LAST first, or B's reset has nothing to fold and the clause below
    // passes whether or not the reset folds.
    await page.bringToFront();
    const before = await page.evaluate(() => localStorage.getItem("josh-gobble-v1"));
    await page.evaluate(() => { window.__HOLE.start("toyroom"); window.__HOLE.autoplay(300); });
    assert.notEqual(await page.evaluate(() => localStorage.getItem("josh-gobble-v1")), before, "fixture: tab A wrote after tab B");
    // Tab A's own frames are stopped from here, so every write it makes
    // below is one this test chose: without that, A's frame loop wrote
    // between B's reset and B's read on a busy gate and the clause above
    // could see the old ⭐ come back (which is what found the bug next).
    await page.evaluate(() => { window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
    await page.waitForTimeout(120);
    await B.bringToFront();
    await B.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    const wiped = await B.evaluate(() => JSON.parse(localStorage.getItem("josh-gobble-v1")));
    assert.deepEqual(wiped.done, {}, "the grown-ups reset clears every ⭐ (it does not fold them back in)");
    // ...and tab A, open from before and still holding the picnic's ⭐ in
    // memory, must not put it back the next time it writes: its next gulp
    // folded every old ⭐ straight back in, so a reset in one tab only held
    // until the other tab ate something.
    await page.bringToFront();
    // Chromium gives each tab its own copy of localStorage and carries the
    // other tab's write over a moment later, so wait until tab A can SEE the
    // reset (as the §22 test does), or a busy gate reads the stale copy.
    await page.waitForFunction(() => {
      const s = JSON.parse(localStorage.getItem("josh-gobble-v1") || "{}");
      return s.done && Object.keys(s.done).length === 0;
    }, null, { timeout: 5000 });
    await page.evaluate(() => window.__HOLE.autoplay(300));
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem("josh-gobble-v1")));
    assert.deepEqual(after.done, {}, "a tab open from before does not undo another tab's reset (its old ⭐ stay gone)");
    assert.ok(!after.runs.picnic && !after.runs.farm, "…nor bring back a half-eaten place it held from before");
    assert.ok(after.runs.toyroom && after.runs.toyroom.eaten.length > 0, "…but the place on its own screen, which he is still eating, is kept");
    assert.deepEqual(await page.evaluate(() => window.__HOLE.save().done), {}, "tab A has taken the reset itself");
    // a ⭐ won in that tab AFTER the reset is new progress and must land, even
    // when the win is the very write that finds the reset
    await B.bringToFront();
    await B.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    await page.bringToFront();
    const won = await page.evaluate(() => { for (let i = 0; i < 5; i++) { if (window.__HOLE.autoplay(20000, { until: "win" }).won) return true; } return false; });
    assert.ok(won, "fixture: tab A wins the toy room");
    const final = await page.evaluate(() => JSON.parse(localStorage.getItem("josh-gobble-v1")));
    assert.deepEqual(final.done, { toyroom: true }, "the ⭐ won after the reset lands, and nothing from before comes with it");
  } finally {
    await page.evaluate(() => { if (window.__rafReal) { window.requestAnimationFrame = window.__rafReal; delete window.__rafReal; } });
    await B.close();
    await page.bringToFront();
    await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    await go("", "#screen-start");
  }
});

test("§22: a reset in one tab holds against a tab left open from before — even one that never HEARD about it: no parked place comes back, no ⭐ won since is lost, and a count can never collide", async () => {
  // A review of the §22 fix found what it still let through. Tab A here
  // can be made DEAF to the storage event, so a clause proves the save is
  // re-read where it is READ — a door, a write — not only when the other
  // tab's write is heard. Listeners on the window run in the order they were
  // added (measured in this Chromium: a blocker added after the page's own
  // listener cannot stop it), so the blocker is an init script that runs
  // before any page script, and does nothing until __deafOn is set.
  const KEY = "josh-gobble-v1";
  await page.addInitScript(() => {
    window.addEventListener("storage", (e) => { if (window.__deafOn) e.stopImmediatePropagation(); }, true);
  });
  await page.reload();
  const disk = (pg) => pg.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const winHere = (pg) => pg.evaluate(() => { for (let i = 0; i < 5; i++) { if (window.__HOLE.autoplay(20000, { until: "win" }).won) return true; } return false; });
  // a tab WRITES mid-play only when he eats something, and how far the next
  // bite is depends on how many real frames ran first (the live run ate
  // nothing in a fixed 240 steps, so its tab never wrote) — so play until he
  // does, and return the count
  const eatMore = (pg) => pg.evaluate(() => {
    const was = window.__HOLE.state().eaten;
    for (let i = 0; i < 40 && window.__HOLE.state().eaten === was; i++) window.__HOLE.autoplay(60);
    return window.__HOLE.state().eaten;
  });
  await page.evaluate((k) => { localStorage.removeItem(k); window.__HOLE.reset({ demoSeen: true }); }, KEY);
  // tab A: wins the picnic, half-eats the farm, and goes back to the land
  // page, so the farm is PARKED in its memory with a ring on its door
  await go("#hole-home", "#screen-hole-home");
  await page.evaluate(() => window.__HOLE.start("picnic"));
  await go("#hole-play", "#screen-hole-play");
  assert.ok(await winHere(page), "fixture: tab A wins the picnic");
  await page.evaluate(() => window.__HOLE.start("farm"));
  await page.evaluate(() => window.__HOLE.autoplay(300));
  await go("#hole-land-town", "#screen-hole-land");
  const pre = await disk(page);
  assert.ok(pre.done.picnic && pre.runs.farm && pre.runs.farm.eaten.length > 0, "fixture: the picnic's ⭐ and a half-eaten farm are stored");
  const deafen = () => page.evaluate(() => { window.__deafOn = true; });
  // Chromium gives each tab its OWN copy of localStorage and carries another
  // tab's write over a moment later, so tab A could read storage before tab
  // B's reset had reached it, take the old save for current and write it over
  // the reset (a flake the gate caught, about 1 run in 5). Each reset in tab B
  // therefore waits until tab A can see it — which is all it waits for: the
  // storage event is still blocked while A is deaf.
  const resetB = async () => {
    const gen = await B.evaluate(() => { window.__HOLE.reset({ demoSeen: true }); return window.__HOLE.save().gen; });
    await page.waitForFunction(([k, g]) => { try { return JSON.parse(localStorage.getItem(k)).gen >= g; } catch (e) { return false; } }, [KEY, gen]);
    return gen;
  };
  await deafen();
  const B = await context.newPage();
  B.on("pageerror", (e) => pageErrors.push("tab B: " + e));
  try {
    await B.goto(baseURL + "#hole-home", { waitUntil: "load" });
    await B.locator("#screen-hole-home").waitFor({ state: "visible" });
    await resetB();
    assert.deepEqual((await disk(B)).done, {}, "fixture: tab B's reset cleared every ⭐");
    await page.waitForTimeout(200);
    assert.ok((await page.evaluate(() => window.__HOLE.save())).done.picnic, "fixture: tab A never heard (its memory still holds the old ⭐)");
    // 1. tapping the ringed door in the tab that never heard opens the farm
    //    FRESH: it used to carry the cleared place on from its stale memory,
    //    and the first gulp stored it again
    await page.bringToFront();
    await page.waitForTimeout(450);
    await page.locator('.hole-door[data-scene="farm"]').click();
    await page.waitForFunction(() => window.__HOLE.scene() === "farm");
    assert.equal(await page.evaluate(() => window.__HOLE.state().eaten), 0, "a place the reset cleared opens fresh, not carried on from the stale tab's memory");
    let d = await disk(page);
    assert.deepEqual(d.done, {}, "…and opening it brings back no ⭐ from before the reset");
    // 2. opening it is still THIS tab's news: the place is seen and is the
    //    last one played (the door's route took the reset in first, so this
    //    is the tab's own write on top of it; clause 12 is the way in that
    //    does NOT pass through a route)
    assert.ok(d.seen.farm === true && d.last === "farm", "the place he just opened is stored as seen and as the last one played (" + JSON.stringify({ seen: d.seen, last: d.last }) + ")");
    // 3. the place he opened stays HIS while the other tab writes too: it
    //    used to drop out of this tab's places, so every write of the other
    //    tab replaced its run with the stored one (or none)
    await page.evaluate(() => window.__HOLE.autoplay(240));
    // each tab has its own copy of localStorage, carried over a moment later:
    // tab B waits until it can SEE tab A's write, or that write can arrive
    // AFTER B's own and replace it (CI run #529)
    // (at least as much of the farm as A had stored: A's own loop may eat on)
    const farmA = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).runs.farm.eaten.length, KEY);
    await B.waitForFunction(([k, n]) => { try { const f = JSON.parse(localStorage.getItem(k)).runs.farm; return !!f && f.eaten.length >= n; } catch (e) { return false; } }, [KEY, farmA]);
    await B.evaluate(() => { location.hash = "#hole-play"; });
    await B.locator("#screen-hole-play").waitFor({ state: "visible" });
    // tab B must really WRITE its toy room, so it eats until it does (a fixed
    // 240 steps can eat nothing on a slow runner, and then no toy-room run is
    // ever stored and the "kept too" clause below fails on working code — CI
    // run #524 did exactly that)
    // tab A's own frame loop must not write while tab B writes: a write A
    // makes before it can SEE B's arrives in B's copy afterwards and drops
    // B's toy room (failed 1 run in ~10 locally), so A's frames stop here
    // and it carries on only once B's write has reached it
    await page.evaluate(() => { window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
    await B.evaluate(() => window.__HOLE.start("toyroom"));
    assert.ok((await eatMore(B)) > 0, "fixture: tab B ate in the toy room");
    assert.ok((await disk(B)).runs.toyroom, "fixture: tab B's toy room is stored before tab A writes again");
    await page.waitForFunction((k) => { try { return !!JSON.parse(localStorage.getItem(k)).runs.toyroom; } catch (e) { return false; } }, KEY);
    await page.evaluate(() => { window.requestAnimationFrame = window.__rafReal; delete window.__rafReal; });
    const mine = await page.evaluate(() => window.__HOLE.state().eaten);
    await page.bringToFront();
    const mine2 = await eatMore(page);
    assert.ok(mine2 > mine, "fixture: tab A ate more after tab B wrote (" + mine + " then " + mine2 + ")");
    d = await disk(page);
    assert.ok(d.runs.farm && d.runs.farm.eaten.length >= mine2, "tab A's farm keeps its latest gulps through tab B's writes (" + (d.runs.farm ? d.runs.farm.eaten.length : "none") + " stored, " + mine2 + " eaten)");
    assert.ok(d.runs.toyroom, "…and tab B's toy room is kept too");
    // 4. a ⭐ won AGAIN after a reset — on a place that had its ⭐ before it,
    //    with the win as the very write that finds the reset — lands. A diff
    //    against what the tab last stored cannot see it (true equals true).
    await page.evaluate(() => window.__HOLE.start("picnic"));
    assert.ok(await winHere(page), "fixture: tab A wins the picnic");
    assert.ok((await disk(page)).done.picnic, "fixture: the picnic's ⭐ is stored, so the tab last stored it");
    await page.evaluate(() => { window.__HOLE.start("picnic"); window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
    await page.waitForTimeout(120);
    await B.bringToFront();
    await resetB();
    assert.deepEqual((await disk(B)).done, {}, "fixture: the second reset cleared the ⭐ again");
    await page.bringToFront();
    assert.ok(await winHere(page), "fixture: tab A wins the picnic again, after the reset");
    assert.deepEqual((await disk(page)).done, { picnic: true }, "a ⭐ won after the reset lands, even on a place that had one before it");
    await page.evaluate(() => { window.requestAnimationFrame = window.__rafReal; delete window.__rafReal; });
    // 5. a reset's gen can never collide with one a live tab holds: a tab
    //    running OLDER code writes a save with no gen at all, and a reset
    //    counted up from that reused the number tab A held, so A folded its
    //    ⭐ straight back over the reset
    const genA = await page.evaluate(() => window.__HOLE.save().gen);
    assert.ok(genA > 0, "fixture: tab A has taken a reset (gen " + genA + ")");
    await page.evaluate((k) => { const v = JSON.parse(localStorage.getItem(k)); delete v.gen; localStorage.setItem(k, JSON.stringify(v)); }, KEY);
    await B.bringToFront();
    await B.reload();
    await B.locator("#screen-hole-play").waitFor({ state: "visible" });
    await resetB();
    await page.bringToFront();
    await page.evaluate(() => window.__HOLE.start("farm"));
    await page.evaluate(() => window.__HOLE.autoplay(120));
    assert.deepEqual((await disk(page)).done, {}, "a reset made after an old tab dropped the gen still beats the gen tab A holds (its ⭐ stay gone)");
    // 6. a gen from the future (a hand-edited save) is not a real one: it
    //    reads as never reset, so a reset still holds against it. Both tabs
    //    are on a home screen first, so no game loop writes behind the test.
    for (const pg of [page, B]) {
      await pg.evaluate(() => { location.hash = "#hole-home"; });
      await pg.locator("#screen-hole-home").waitFor({ state: "visible" });
    }
    await page.evaluate((k) => { localStorage.setItem(k, JSON.stringify({ v: 1, gen: 9007199254740991, done: { picnic: true, farm: true }, runs: {}, gold: {}, seen: {}, demo: true })); }, KEY);
    for (const pg of [page, B]) {
      await pg.reload();
      await pg.locator("#screen-hole-home").waitFor({ state: "visible" });
      assert.equal(await pg.evaluate(() => window.__HOLE.save().gen), 0, "a gen from the future reads as never reset");
    }
    await deafen();
    await resetB();
    await page.bringToFront();
    await page.evaluate(() => { window.__HOLE.start("farm"); window.__HOLE.autoplay(120); });
    assert.deepEqual((await disk(page)).done, {}, "a reset holds against a save whose gen came from the future");
    // 8. a PARKED place is not carried on either: Back (or a deep link) to the
    //    play screen resumes the run parked in memory with no door at all
    await go("#hole-land-town", "#screen-hole-land");
    await page.waitForTimeout(450);
    await page.locator('.hole-door[data-scene="farm"]').click();
    await page.waitForFunction(() => window.__HOLE.scene() === "farm");
    await page.evaluate(() => window.__HOLE.autoplay(240));
    await go("#hole-land-town", "#screen-hole-land");
    assert.ok((await disk(page)).runs.farm, "fixture: a half-eaten farm is parked and stored");
    await resetB();
    await go("#hole-play", "#screen-hole-play");
    assert.equal(await page.evaluate(() => window.__HOLE.state().eaten), 0, "Back to the play screen after another tab's reset does not carry on the place it cleared");
    await page.evaluate(() => window.__HOLE.autoplay(60));
    assert.ok(!(await disk(page)).runs.farm, "…and nothing brings the cleared farm back to storage");
    // 9. ▶ after a win decides from what is STORED, not from the stale copy:
    //    the next place it opens is not carried on from before the reset
    await page.evaluate(() => { window.__HOLE.start("farm"); window.__HOLE.autoplay(240); });
    await page.evaluate(() => window.__HOLE.start("picnic"));
    await page.evaluate(() => { for (let i = 0; i < 6; i++) if (window.__HOLE.autoplay(60 * 120).done) break; });
    await page.locator(".hole-win").waitFor({ state: "visible", timeout: 6000 });
    assert.ok((await disk(page)).runs.farm, "fixture: the farm is half-eaten and stored, so ▶ would carry it on");
    await resetB();
    await page.waitForTimeout(450);
    await page.locator(".hole-next").click();
    await page.waitForFunction(() => window.__HOLE.scene() === "farm");
    assert.equal(await page.evaluate(() => window.__HOLE.state().eaten), 0, "▶ after another tab's reset opens the next place fresh, not carried on from the stale copy");
    // 12. 🔁 opens its place with no route at all, so the reset is found by
    //     the very write that records the place as seen and last played: those
    //     are this tab's own news, recorded where they are made (own.*), and
    //     carried into the reset — not lost with everything from before it
    await page.evaluate(() => window.__HOLE.start("picnic"));
    await page.evaluate(() => { for (let i = 0; i < 6; i++) if (window.__HOLE.autoplay(60 * 120).done) break; });
    await page.locator(".hole-win").waitFor({ state: "visible", timeout: 6000 });
    await resetB();
    await page.waitForTimeout(450);
    await page.locator(".hole-again").click();
    await page.waitForFunction(() => window.__HOLE.scene() === "picnic" && window.__HOLE.state().eaten === 0);
    d = await disk(page);
    assert.deepEqual(d.done, {}, "fixture: 🔁 took the reset (no ⭐ from before it)");
    assert.ok(d.seen.picnic === true && d.last === "picnic", "🔁 after another tab's reset stores the place as seen and as the last one played (" + JSON.stringify({ seen: d.seen, last: d.last }) + ")");
    // 11. a change whose write FAILED (storage full) is from before the reset
    //     that follows, and must not come back after it: what a tab carries
    //     into a reset is cleared on every write, kept or not
    await page.evaluate(() => window.__HOLE.start("picnic"));
    await page.evaluate((k) => {
      const real = Storage.prototype.setItem;
      window.__realSet = real;
      Storage.prototype.setItem = function (key, v) { if (key === k) throw new Error("QuotaExceededError"); return real.call(this, key, v); };
    }, KEY);
    assert.ok(await winHere(page), "fixture: tab A wins the picnic while its writes fail");
    await page.evaluate(() => { Storage.prototype.setItem = window.__realSet; delete window.__realSet; });
    assert.ok(!(await disk(page)).done.picnic, "fixture: the picnic's ⭐ never reached storage");
    await resetB();
    await page.evaluate(() => { window.__HOLE.start("farm"); window.__HOLE.autoplay(60); });
    assert.deepEqual((await disk(page)).done, {}, "a ⭐ a failed write never stored does not come back after a later reset");
    // 7. and a tab that DOES hear the other tab's write repaints at once: a
    //    land page left open shows no ⭐ the moment the reset lands
    await page.evaluate(() => window.__HOLE.start("picnic"));
    assert.ok(await winHere(page), "fixture: tab A wins the picnic");
    await go("#hole-land-town", "#screen-hole-land");
    assert.ok(await page.locator('.hole-door[data-scene="picnic"] .hole-door__star').isVisible(), "fixture: the land page shows the picnic's ⭐");
    await page.evaluate(() => { window.__deafOn = false; });
    await resetB();
    await page.waitForFunction(() => document.querySelector('.hole-door[data-scene="picnic"] .hole-door__star').hidden, null, { timeout: 5000 })
      .catch(() => assert.fail("a land page left open still shows a ⭐ another tab's reset cleared"));
    // 10. a tab that takes the reset WHILE he is eating keeps that place, and
    //     keeps it HIS: the other tab's later writes must not replace its run.
    //     Deaf again, so the reset is taken inside a write: a tab that HEARS
    //     each write re-snapshots its place before its next one, which hid
    //     this (a mutation that dropped the place stayed green that way)
    await page.waitForTimeout(450);
    await page.locator('.hole-door[data-scene="farm"]').click();
    await page.waitForFunction(() => window.__HOLE.scene() === "farm");
    await page.evaluate(() => window.__HOLE.autoplay(240));
    await deafen();
    // through resetB: Chromium copies another tab's localStorage write over a
    // moment later, and a write tab A makes before it sees the reset is a
    // fixture race, not the product (CI run #530 lost it once)
    const gB = await resetB();
    await eatMore(page);
    assert.equal(await page.evaluate(() => window.__HOLE.save().gen), gB, "fixture: tab A took the reset inside its own write");
    await B.evaluate(() => { window.__HOLE.start("toyroom"); window.__HOLE.autoplay(240); });
    const mine3 = await eatMore(page);
    const d3 = await disk(page);
    assert.ok(d3.runs.farm && d3.runs.farm.eaten.length >= mine3 && mine3 > 0, "the place he was eating when the reset came is still his after the other tab writes (" + (d3.runs.farm ? d3.runs.farm.eaten.length : "none") + " stored, " + mine3 + " eaten)");
  } finally {
    await page.evaluate(() => {
      if (window.__rafReal) { window.requestAnimationFrame = window.__rafReal; delete window.__rafReal; }
      delete window.__deafOn;
      if (window.__realSet) { Storage.prototype.setItem = window.__realSet; delete window.__realSet; }
    });
    await B.close();
    await page.bringToFront();
    await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    await go("", "#screen-start");
  }
});

test("§22: a reset still holds after the device's clock goes BACK — a gen loaded before it cannot outrank the reset made after", async () => {
  // A gen is the time of a reset, and a gen from the future reads as never
  // reset (a hand-edited save). So when the clock is put back, a tab that
  // loaded a real gen before must not keep comparing with it: a reset made
  // after reads a smaller time, and would lose to the old gen — the tab would
  // fold its old ⭐ back over the reset. Its own clock, in its own context, so
  // the shared page's time is never touched.
  const KEY = "josh-gobble-v1";
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const errs = [];
  try {
    const T0 = Date.now();
    await ctx.clock.setFixedTime(T0);
    const A = await ctx.newPage(), B = await ctx.newPage();
    for (const [pg, n] of [[A, "A"], [B, "B"]]) pg.on("pageerror", (e) => errs.push(n + ": " + e));
    await A.goto(baseURL + "#hole-home", { waitUntil: "load" });
    await A.locator("#screen-hole-home").waitFor({ state: "visible" });
    await A.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    const g0 = await A.evaluate(() => window.__HOLE.save().gen);
    assert.ok(g0 >= T0, "fixture: tab A's reset is stamped with the time (" + g0 + ")");
    await A.evaluate(() => window.__HOLE.start("picnic"));
    const won = await A.evaluate(() => { for (let i = 0; i < 5; i++) { if (window.__HOLE.autoplay(20000, { until: "win" }).won) return true; } return false; });
    assert.ok(won, "fixture: tab A wins the picnic");
    assert.ok(await A.evaluate((k) => JSON.parse(localStorage.getItem(k)).done.picnic, KEY), "fixture: the picnic's ⭐ is stored");
    // the clock goes back three days; tab B opens now, and resets
    await ctx.clock.setFixedTime(T0 - 3 * 864e5);
    await B.goto(baseURL + "#hole-home", { waitUntil: "load" });
    await B.locator("#screen-hole-home").waitFor({ state: "visible" });
    assert.equal(await B.evaluate(() => window.__HOLE.save().gen), 0, "fixture: to tab B, the stored gen is now from the future");
    await B.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    const gB = await B.evaluate(() => window.__HOLE.save().gen);
    assert.ok(gB < g0, "fixture: the reset made after the clock went back reads an EARLIER time (" + gB + " < " + g0 + ")");
    // each tab has its own copy of localStorage, carried over a moment later:
    // wait until tab A can SEE the reset, or it writes a stale save over it
    await A.waitForFunction(([k, g]) => { try { return JSON.parse(localStorage.getItem(k)).gen === g; } catch (e) { return false; } }, [KEY, gB]);
    // tab A, still holding the gen it loaded before, takes the reset anyway
    await A.evaluate(() => { window.__HOLE.start("farm"); window.__HOLE.autoplay(120); });
    assert.deepEqual(await A.evaluate((k) => JSON.parse(localStorage.getItem(k)).done, KEY), {}, "a reset made after the clock went back still holds (tab A's old ⭐ stay gone)");
    assert.deepEqual(errs, [], "no page errors: " + errs.join(" | "));
  } finally {
    await ctx.close();
  }
});

test("Gobble Hole never touches Josh's games: no registry entry, no sticker, its own storage", async () => {
  const r = await page.evaluate(() => ({
    reg: (window.JoshGames || []).some((g) => /hole|gobble/i.test(g.id)),
    // josh-last-<area> is the HOME shell's "last opened" stamp for the 📊
    // page, written by main.js's router, not by Gobble Hole: Gobble's own
    // storage is still exactly its one save.
    keys: Object.keys(localStorage).filter((k) => /gobble|hole/i.test(k) && k.indexOf("josh-last-") !== 0),
    shell: Object.keys(localStorage).filter((k) => k.indexOf("josh-last-") === 0),
  }));
  assert.equal(r.reg, false, "it is a world, not a registered game (Josh's book stays at 200)");
  assert.deepEqual(r.keys, ["josh-gobble-v1"], "one storage key");
  assert.ok(r.shell.every((k) => /^josh-last-(games|words|gobble|night)$/.test(k)), "the shell's stamps are only its four named areas: " + r.shell.join(", "));
});

test("no uncaught page errors anywhere in the Gobble run", () => {
  assert.deepEqual(pageErrors, [], "page errors: " + pageErrors.join(" | "));
});

test("🍎 every thing in EVERY place is one of the app's own pictures, painted right where it stands; and the day a sheet never comes, a moment of nothing, then the emoji", async () => {
  const ids = await page.evaluate(() => window.HoleData.SCENES.map((d) => d.id));
  assert.ok(ids.length >= 72, "fixture: every place (" + ids.length + ")");
  await go("#hole-home", "#screen-hole-home");
  const r = await page.evaluate(async (all) => {
    const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), bad = [];
    for (const id of all) {
      window.__HOLE.start(id);
      for (let k = 0; k < 60 && window.__HOLE.info().waiting; k++) await nap(50);
      const i = window.__HOLE.info(), want = new Set([...window.__HOLE.state().objects.map((o) => o.e), "👑", "🔒", "👇"]).size;
      if (i.waiting || i.pictures !== want) bad.push(id + ": " + i.pictures + " of " + want + ", " + i.waiting + " on their way");
    }
    return bad;
  }, ids);
  assert.deepEqual(r, [], "a place shows a plain emoji among the pictures");
  // …painted: the picture's own colors are on the ground, at its own size, where the
  // thing stands. The test sets the table: six different things on clear ground round
  // Gobble, everything else away for that one picture, then all of it back.
  const paint = async (p) => p.evaluate(async () => {
    const H = window.__HOLE, HR = window.HoleRender, L = window.HoleLogic, st = H.state(), out = [], six = [];
    for (const o of st.objects) if (six.length < 6 && o.st === L.IDLE && !o.finale && !o.ride && !o.solid && !o.lock && !o.run && !six.some((q) => q.e === o.e)) six.push(o);
    const pics = await Promise.all(six.map((o) => new Promise((ok) => window.JoshToys.cut(o.e, ok))));
    const was = st.objects.map((o) => [o, o.st, o.x, o.y]), cv = document.querySelector(".hole-canvas"), box = cv.getBoundingClientRect(), view = H.info().view, s = view.s;
    const mid = H.toScreen(st.hole.x, st.hole.y);
    for (const o of st.objects) if (!six.includes(o)) o.st = L.GONE;
    // (a third of the way out from the middle of the picture, two rows of three)
    six.forEach((o, k) => { o.x = st.hole.x + ((k % 3 - 1) * box.width * 0.32 + box.left + box.width / 2 - mid.x) / s; o.y = st.hole.y + ((k < 3 ? 0.28 : 0.93) * box.height + box.top - mid.y) / s; });
    H.snap();
    const x = cv.getContext("2d"), dpr = cv.width / box.width;
    six.forEach((o, k) => {
      const pic = pics[k];
      if (!pic) { out.push({ e: o.e, n: 0, hit: 0 }); return; }
      const n = pic.width, d = pic.getContext("2d").getImageData(0, 0, n, n).data;
      let x0 = n, y0 = n, x1 = 0, y1 = 0;
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (d[(v * n + u) * 4 + 3] > 24) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      const f = HR.VIS * o.r * s / Math.max(x1 + 1 - x0, y1 + 1 - y0), c = H.toScreen(o.x, o.y);
      // it hops and wobbles a little: the best of a few heights, on a grid of points well inside its ink
      let best = 0, count = 0;
      for (let dy = -14; dy <= 14; dy += 1) {
        let hit = 0, m = 0;
        for (let a = 1; a < 9; a++) for (let b = 1; b < 9; b++) {
          const u = Math.round(x0 + (x1 - x0) * a / 9), v = Math.round(y0 + (y1 - y0) * b / 9), q = (v * n + u) * 4;
          if (d[q + 3] < 250) continue;
          const px = x.getImageData(Math.round((c.x - box.left + (u - (x0 + x1) / 2) * f) * dpr), Math.round((c.y - box.top - (y1 - v) * f + dy) * dpr), 1, 1).data;
          m += 1; if (Math.abs(px[0] - d[q]) + Math.abs(px[1] - d[q + 1]) + Math.abs(px[2] - d[q + 2]) < 90) hit += 1;
        }
        if (m && hit / m > best) best = hit / m; count = m;
      }
      out.push({ e: o.e, n: count, hit: +best.toFixed(2) });
    });
    for (const [o, a, b, c] of was) { o.st = a; o.x = b; o.y = c; }
    H.snap();
    return out;
  });
  const hits = [];
  for (const id of ["picnic", "toyroom", "farm"]) {
    await openScene(id);
    await page.waitForFunction(() => !window.__HOLE.info().waiting);
    await page.evaluate(() => window.__HOLE.autoplay(4000, { until: { level: 2 } }));
    await page.waitForTimeout(300);
    const t = await paint(page);
    assert.equal(t.length, 6, "fixture: " + id + " has six things to look at");
    for (const k of t) { hits.push(k.hit); assert.ok(k.n >= 8 && k.hit > 0.5, id + ": " + k.e + " is painted as its own picture (" + k.hit + " of " + k.n + " points)"); }
  }
  assert.ok(hits.reduce((a, b) => a + b, 0) / hits.length > 0.75, "the ground is painted with the pictures: " + hits);
  // …the meter, and the wall of all he ate
  assert.equal(await page.evaluate(() => !!document.querySelector(".hole-meter__next .thing")), true, "the next thing he will fit is a picture too");
  await page.evaluate(() => window.__HOLE.autoplay(60000, {}));
  await page.locator(".hole-win__wall").waitFor({ state: "visible", timeout: 8000 });
  const wall = await page.evaluate(() => { const w = [...document.querySelectorAll(".hole-win__wall > span")]; return [w.length, w.filter((s) => s.querySelector(".thing")).length]; });
  assert.ok(wall[0] > 200 && wall[1] === wall[0], "everything on the wall: " + wall);
  // the sheets that never come
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), p = await c.newPage();
  try {
    const held = []; let lost = false;
    await c.route(/toys\/th-/, (route) => { if (lost) route.abort(); else held.push(route); });
    await p.goto(baseURL + "#hole-play", { waitUntil: "domcontentloaded" }); // ("load" would wait for the very pictures held back)
    await p.evaluate(() => { window.JoshToys.PATIENCE_MS = 700; window.__HOLE.reset({ demoSeen: true }); window.__HOLE.start("toyroom"); });
    const early = await p.evaluate(() => { const i = window.__HOLE.info(); return { waiting: i.waiting, pictures: i.pictures, sprites: i.sprites }; });
    assert.ok(early.waiting > 20 && !early.pictures && !early.sprites, "nothing is drawn for a picture still on its way: " + JSON.stringify(early));
    await p.waitForFunction(() => window.__HOLE.info().sprites > 0, null, { timeout: 5000 });
    assert.ok(await p.evaluate(() => window.__HOLE.info().waiting > 20), "patience over: the emojis, while the pictures are still on their way");
    lost = true;
    await Promise.all(held.map((route) => route.abort()));
    await p.waitForFunction(() => !window.__HOLE.info().waiting, null, { timeout: 5000 });
    await p.waitForTimeout(200);
    const late = await p.evaluate(() => { const i = window.__HOLE.info(); return { pictures: i.pictures, inkless: i.inkless, objects: i.drawn.objects }; });
    assert.ok(!late.pictures && !late.inkless && late.objects > 5, "the emojis he always had: " + JSON.stringify(late));
  } finally { await c.close(); }
});

test("LANTERN LAND speaks a little Chinese, through the real drain: the greeting on arrival, the word of the place, a SIGN said '<word>的<字>' then its English — once a visit, never two Chinese lines on top of each other — and the finale's Chinese name after the ready line", async () => {
  // Every line is captured WITH its voice, because a Chinese string read by an
  // English voice is noise, which reads exactly like a feature that never fired.
  await page.evaluate(() => {
    const A = window.JoshAudio;
    window.__said = [];
    A.__say = A.__say || A.say; A.__play = A.__play || A.play;
    A.play = () => {};
    A.say = (t, o) => { if (!A.isMuted()) window.__said.push([t, (o && o.lang) || "en"]); };
    A.setMuted(false);
  });
  try {
    await openScene("newyear");
    const def = await page.evaluate(() => window.HoleLogic.sceneById("newyear"));
    // 1. on arrival: "Happy New Year!" then 新年快乐, in a Chinese voice
    await until((g) => window.__said.some(([t, l]) => t === g && l === "zh-CN"), def.greet.zh, 4000, "the greeting " + def.greet.zh + " was never said in a Chinese voice");
    let said = await page.evaluate(() => window.__said.slice());
    const ie = said.findIndex(([t]) => t === def.greet.en), iz = said.findIndex(([t]) => t === def.greet.zh);
    assert.ok(ie >= 0 && ie < iz, "the greeting is said in English, then in Chinese (" + JSON.stringify(said) + ")");
    const fire = async (ev, wait) => {
      await page.evaluate((e) => { window.__said = []; window.__HOLE.state().events.push(e); }, ev);
      await page.evaluate((ms) => window.__drained(ms), wait || 250);
      return page.evaluate(() => window.__said.slice());
    };
    // a Chinese line waits its turn (no two within ZH_GAP_MS) — so wait it out
    const quiet = () => page.waitForTimeout(3300);
    // 2. the word of the place, the first time he eats its picture
    await quiet();
    said = await fire({ type: "eat", id: 99901, e: def.word.e, r: 3, tier: 2, combo: 0 });
    assert.deepEqual(said, [[def.word.en, "en"], [def.word.zh, "zh-CN"]], "eating " + def.word.e + " the first time says its word, English then Chinese");
    await quiet();
    said = await fire({ type: "eat", id: 99902, e: def.word.e, r: 3, tier: 2, combo: 0 });
    assert.ok(!said.some(([t]) => t === def.word.zh), "…and only the first time (" + JSON.stringify(said) + ")");
    // 3. a SIGN: "红色的红" in a Chinese voice, then "red"
    await quiet();
    said = await fire({ type: "sign", i: 0, ch: def.signs[0].ch });
    assert.deepEqual(said, [[def.signs[0].word + "的" + def.signs[0].ch, "zh-CN"], [def.signs[0].en, "en"]], "a sign is said the way a Chinese speaker names a character, then its English — never bare");
    // a second sign straight after waits (one Chinese line every few seconds)
    said = await fire({ type: "sign", i: 1, ch: def.signs[1].ch });
    assert.deepEqual(said, [], "a sign right after another waits its turn (" + JSON.stringify(said) + ")");
    await quiet();
    said = await fire({ type: "sign", i: 1, ch: def.signs[1].ch });
    assert.equal(said.length, 2, "…and is said when he comes by again (" + JSON.stringify(said) + ")");
    // a sign is said once a visit
    await quiet();
    said = await fire({ type: "sign", i: 0, ch: def.signs[0].ch });
    assert.deepEqual(said, [], "a sign already said this visit is not said again");
    // 4. big enough: the ready line, then the finale's Chinese name
    said = await fire({ type: "grow", level: 4, ready: true }, 400);
    const iz2 = said.findIndex(([t, l]) => t === def.finale.zh && l === "zh-CN");
    assert.ok(iz2 > 0 && said[iz2 - 1][1] === "en", "the ready line is followed by " + def.finale.zh + " (" + JSON.stringify(said) + ")");
    // muted means silent: nothing Chinese is said
    await page.evaluate(() => window.JoshAudio.setMuted(true));
    await quiet();
    said = await fire({ type: "sign", i: 2, ch: def.signs[2].ch });
    assert.deepEqual(said, [], "with the sound off nothing is said");
    // 5. a greeting may be English ONLY (Hutong House has no festival to
    // greet him with in Chinese): it replaces "I'm hungry!" and no Chinese
    // line rides with it — an undefined zh must be skipped, not said
    await page.evaluate(() => { window.JoshAudio.setMuted(false); window.__said = []; });
    await openScene("courtyard");
    const cy = await page.evaluate(() => window.HoleLogic.sceneById("courtyard"));
    assert.ok(cy.greet && cy.greet.en && !cy.greet.zh, "fixture: Hutong House's greeting is English only");
    await until((g) => window.__said.some(([t]) => t === g), cy.greet.en, 4000, "Hutong House never said " + cy.greet.en);
    said = await page.evaluate(() => window.__said.slice());
    const start = await page.evaluate(() => window.HoleData.SAY.start);
    assert.ok(!said.some(([t]) => t === start), "an English-only greeting still replaces '" + start + "' (" + JSON.stringify(said) + ")");
    assert.ok(!said.some(([t, l]) => l === "zh-CN" && !t), "no empty Chinese line rides with it (" + JSON.stringify(said) + ")");
    assert.ok(said.every(([t]) => typeof t === "string" && t.length), "nothing undefined is said (" + JSON.stringify(said) + ")");
  } finally {
    await page.evaluate(() => { const A = window.JoshAudio; A.say = A.__say; A.play = A.__play; A.setMuted(true); });
  }
});

test("LANTERN LAND pictures: a sign's plaque is DRAWN where he can see it, and Water Town's finale is a DRAGON boat — a head and a tail drawn on, in the boat's own transform", async () => {
  // 1. a sign on screen is drawn (the frame's own record) — park him by one
  await openScene("dumplings");
  const n = await page.evaluate(() => {
    const st = window.__HOLE.state(), g = window.HoleLogic.sceneById("dumplings").signs[0];
    const h = st.hole; h.x = h.tx = g.x * st.W; h.y = h.ty = g.y * st.H + 20; h.vx = h.vy = 0;
    window.__HOLE.snap();
    return window.__HOLE.info().feat.signs;
  });
  assert.ok(n >= 1, "a sign beside him is drawn (" + n + ")");
  // 2. the dragon boat: the same frame drawn with its head and tail and
  // without them must differ, round the finale and nowhere else
  await openScene("watertown");
  await makeTop();   // so the camera shows the whole boat
  const r = await page.evaluate(() => {
    const st = window.__HOLE.state(), def = window.HoleLogic.sceneById("watertown");
    const fin = st.objects.find((o) => o.finale), h = st.hole;
    h.x = h.tx = fin.x; h.y = h.ty = fin.y + fin.r * 2.6; h.vx = h.vy = 0;
    const cv = document.querySelector(".hole-canvas"), c = cv.getContext("2d"), k = cv.width / cv.clientWidth;
    const shot = () => { for (let i = 0; i < 4; i++) window.__HOLE.snap(); return c.getImageData(0, 0, cv.width, cv.height).data; };
    const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) d++; return d; };
    const keep = def.finale.deco;
    const on1 = shot(), on2 = shot();
    def.finale.deco = undefined;
    const off = shot();
    def.finale.deco = keep;
    const s = window.__HOLE.toScreen(fin.x, fin.y), b = cv.getBoundingClientRect();
    return { control: diff(on1, on2), deco: diff(on1, off), k, sx: s.x - b.left, sy: s.y - b.top, w: cv.clientWidth, hgt: cv.clientHeight };
  });
  assert.ok(r.sx > 0 && r.sx < r.w && r.sy > 0 && r.sy < r.hgt, "fixture: the finale is on screen (" + JSON.stringify(r) + ")");
  assert.ok(r.control < 50, "fixture: the same frame drawn twice is the same picture (" + r.control + " px differ)");
  assert.ok(r.deco > 400, "the dragon's head and tail are drawn on the boat (" + r.deco + " px)");
  // …and they ride the boat's own transform, so its wobble and its fall take
  // them along: they are drawn inside drawObject, between the sprite and the
  // restore (the falling clip draws through drawObject too)
  const rs = require("fs").readFileSync(require("path").join(__dirname, "../scripts/hole-render.js"), "utf8");
  const dob = rs.slice(rs.indexOf("function drawObject("), rs.indexOf("function dragonDeco("));
  const img = dob.indexOf("ctx.drawImage(sp.cv"), deco = dob.indexOf("dragonDeco(w, h)"), rest = dob.indexOf("ctx.restore();");
  assert.ok(img > 0 && deco > img && rest > deco, "the dragon is drawn after the boat's sprite and before its transform is undone");
  assert.ok(/function drawFalling[\s\S]*?drawObject\(o,/.test(rs), "a falling finale is drawn through drawObject too");
  assert.deepEqual(pageErrors, [], "no page errors");
});

test("LANTERN LAND batch B, through the real page: the Moon Garden COUNTS in Chinese (一 … 十, then the English), a CLOUD JUMP is flown on a cloud and said as one (never 'a cannon'), and a Great Wall BEACON lights when its button is pressed", async () => {
  await page.evaluate(() => {
    const A = window.JoshAudio;
    window.__said = [];
    A.__say = A.__say || A.say; A.__play = A.__play || A.play;
    A.play = () => {};
    A.say = (t, o) => { if (!A.isMuted()) window.__said.push([t, (o && o.lang) || "en"]); };
    A.setMuted(false);
  });
  try {
    // 1. THE CHINESE COUNT — the 1st, then the 10th and last
    await openScene("moongarden");
    const zh = await page.evaluate(() => window.HoleData.SAY.zhNum.slice());
    assert.deepEqual(zh, ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"], "fixture: the Chinese numbers");
    await page.waitForTimeout(3300);
    const fire = async (ev, wait) => {
      await page.evaluate((e) => { window.__said = []; window.__HOLE.state().events.push(e); }, ev);
      await page.evaluate((ms) => window.__drained(ms), wait || 250);
      return page.evaluate(() => window.__said.slice());
    };
    let said = await fire({ type: "count", k: 1, n: 1, of: 10, last: false });
    assert.deepEqual(said, [["一", "zh-CN"]], "the first lantern is 一, in a Chinese voice (" + JSON.stringify(said) + ")");
    await page.waitForTimeout(3300);
    said = await fire({ type: "count", k: 10, n: 10, of: 10, last: true });
    assert.deepEqual(said, [["十", "zh-CN"], ["Ten lanterns!", "en"]], "the last is 十, then 'Ten lanterns!' (" + JSON.stringify(said) + ")");
    // 2. THE CLOUD JUMP — roll him onto a cloud and he flies on one
    await page.waitForTimeout(3300);
    await openScene("monkeys");
    await page.evaluate(() => { window.__said = []; });
    const flew = await page.evaluate(async () => {
      const st = window.__HOLE.state(), G = window.HoleLogic.geomOf("monkeys");
      const E = G.ends.find((e) => e.fly && e.live && e.look === "cloud");
      const h = st.hole;
      h.x = h.tx = E.x; h.y = h.ty = E.y + 14; h.vx = h.vy = 0;
      window.HoleLogic.setTarget(st, E.x, E.y);
      let ride = 0, flying = 0;
      for (let i = 0; i < 240 && !(flying && !st.fly); i++) {
        await new Promise((r) => requestAnimationFrame(r));
        if (!st.fly) { window.HoleLogic.setTarget(st, E.x, E.y); continue; }
        flying++;
        if (window.__HOLE.info().drawnNew.cloudride) ride++;
      }
      return { flying, ride };
    });
    assert.ok(flew.flying > 3, "fixture: he flew a cloud jump (" + flew.flying + " frames)");
    assert.ok(flew.ride >= flew.flying - 1, "a cloud carries him all the way across (" + flew.ride + " of " + flew.flying + " frames)");
    said = await page.evaluate(() => window.__said.slice());
    const S = await page.evaluate(() => window.HoleData.SAY);
    assert.ok(said.some(([t]) => t === S.cloud || t === S.meet.cloud), "a cloud jump is said as a cloud (" + JSON.stringify(said) + ")");
    assert.ok(!said.some(([t]) => t === S.launch || t === S.meet.launch), "…never as a cannon (" + JSON.stringify(said) + ")");
    // 3. A BEACON: unlit, then lit once its button is pressed
    await openScene("greatwall");
    const parkAt = (which) => page.evaluate(async (w) => {
      const st = window.__HOLE.state();
      const b = st.objects.filter((o) => o.press).sort((a, c) => c.y - a.y)[w];
      st.hole.x = st.hole.tx = b.x; st.hole.y = st.hole.ty = b.y + 30; st.hole.vx = st.hole.vy = 0;
      window.__HOLE.camera().snap && window.__HOLE.camera().snap();
      for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r));
      return { feat: window.__HOLE.info().feat, id: b.id };
    }, which);
    let r = await parkAt(0);
    assert.ok(r.feat.unlit >= 1 && r.feat.lit === 0, "a beacon beside an unpressed button is unlit (" + JSON.stringify(r.feat) + ")");
    await page.evaluate((id) => { const o = window.__HOLE.state().objects.find((q) => q.id === id); o.pressed = true; }, r.id);
    r = await parkAt(0);
    assert.ok(r.feat.lit >= 1, "…and lit once that button is pressed (" + JSON.stringify(r.feat) + ")");
  } finally {
    await page.evaluate(() => { const A = window.JoshAudio; A.say = A.__say; A.play = A.__play; A.setMuted(true); });
  }
});

test("🌱 every floor JOINS ITSELF: laid edge to edge there is no line where two squares meet, and it keeps the colour its place was made for", async () => {
  const r = await page.evaluate(async () => {
    const out = [], T = window.JoshToys, get = (id, k) => new Promise((ok) => T.frame(id, k, ok));
    const look = async (id, k) => {
      const cv = await get(id, k); if (!cv) return { id, k, lost: true };
      const n = cv.width, d = cv.getContext("2d").getImageData(0, 0, n, n).data, at = (x, y) => (y * n + x) * 4;
      const step = (a, b) => (Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2])) / 3;
      // the step from the last column to the first, against the steps between neighbours all over it
      const across = (x, X) => { let t = 0; for (let y = 0; y < n; y++) t += step(at(x, y), at(X, y)); return t / n; };
      const down = (y, Y) => { let t = 0; for (let x = 0; x < n; x++) t += step(at(x, y), at(x, Y)); return t / n; };
      const xs = [], ys = []; for (let i = 1; i < n - 2; i++) { xs.push(across(i, i + 1)); ys.push(down(i, i + 1)); }
      const top = (l) => Math.max(...l); // (a line of grout may lie on the seam: then it is a step like the others)
      let m = [0, 0, 0]; for (let q = 0; q < d.length; q += 4) for (let c = 0; c < 3; c++) m[c] += d[q + c];
      return { id, k, x: across(n - 1, 0), y: down(n - 1, 0), tx: top(xs), ty: top(ys), mean: m.map((v) => v / (n * n)) };
    };
    for (const f of T.FLOORS) out.push(await look("gg-" + f, 0));
    for (let k = 0; k < 8; k++) out.push(await look("gg-stuff", k));
    return out;
  });
  assert.equal(r.length, 58, "fixture: fifty floors and eight materials");
  assert.deepEqual(r.filter((f) => f.lost), []);
  const seams = r.filter((f) => f.x > f.tx * 1.3 + 1.5 || f.y > f.ty * 1.3 + 1.5).map((f) => f.id + "/" + f.k + " " + [f.x, f.tx, f.y, f.ty].map((v) => v.toFixed(1)));
  assert.deepEqual(seams, [], "a line shows where two squares meet");
  // the greys are all one lightness: the game's own colour comes out as it was chosen
  for (const f of r.filter((g) => g.id === "gg-stuff")) assert.ok(Math.abs(f.mean[0] - 212) < 9 && Math.abs(f.mean[0] - f.mean[2]) < 3, "material " + f.k + " is grey, and as light as the page thinks: " + f.mean.map(Math.round));
});

test("🌱 on his phone the floor is laid without a GAP at any zoom, stays under him as he moves, and goes the day it never comes", async () => {
  const c = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion: "reduce" });
  const p = await c.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(baseURL + "#hole-play", { waitUntil: "load" });
    await p.waitForFunction(() => window.__HOLE && window.__HOLE.state());
    // a floor of one flat green laid over snow, every other thing away: whatever is not green is a gap (over grass, a gap is green too)
    const gaps = await p.evaluate(async () => {
      const T = window.JoshToys, real = T.frame;
      T.frame = (id, k, then) => { if (!/^gg-/.test(id)) return real(id, k, then); const cv = document.createElement("canvas"); cv.width = cv.height = 768; const x = cv.getContext("2d"); x.fillStyle = "#00c800"; x.fillRect(0, 0, 768, 768); then(cv); };
      window.__HOLE.reset({ demoSeen: true });
      window.HoleData.SCENES.push({ id: "lab-green", name: "Green", door: "🧪", color: "#888888", ground: "snow", hole: "gobble", backdrop: ["#ffffff", "#eeeeee"], start: [0.5, 0.9], starters: 0, decals: [],
        tiers: [{ r: [3.1, 3.6], items: [["🍬", 150]] }, { r: [4.8, 5.4], items: [["🍪", 90]] }, { r: [7.0, 7.8], items: [["🍩", 60]] }, { r: [10.0, 11.0], items: [["🎁", 30]] }, { r: [14.0, 15.0], items: [["🏠", 16]] }],
        finale: { e: "🏰", r: 20, at: [0.5, 0.12], say: "the castle" } });
      window.__HOLE.start("lab-green");
      const H = window.__HOLE, st = H.state(), cv = document.querySelector("#screen-hole-play canvas"), x = cv.getContext("2d"), out = [];
      st.objects.forEach((o) => { o.st = window.HoleLogic.GONE; });
      for (const level of [0, 1, 2]) for (const [dx, dy] of [[0, 0], [0.37, 0.71], [3.3, 1.9]]) {
        st.hole.level = level; st.hole.x = st.hole.tx = st.W / 2 + dx; st.hole.y = st.hole.ty = st.H * 0.62 + dy; H.snap(); H.snap(); H.snap();
        // wiped first: a gap shows what was painted before it, and that was the same green floor
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#ff00ff"; x.fillRect(0, 0, cv.width, cv.height); x.restore(); H.snap();
        // two strips, right across and right down, well clear of him
        const W = cv.width, Ht = cv.height; let bad = 0, seen = 0;
        for (const d of [x.getImageData(0, Math.round(Ht * 0.12), W, 3).data, x.getImageData(Math.round(W * 0.1), 0, 3, Ht).data]) for (let q = 0; q < d.length; q += 4) { seen++; if (!(d[q + 1] > d[q] + 60 && d[q + 1] > d[q + 2] + 60)) bad++; }
        out.push([level, dx, bad, seen, H.info().floor]);
      }
      T.frame = real; H.start("castle"); window.HoleData.SCENES.pop();
      return out;
    });
    for (const [level, dx, bad, seen, floor] of gaps) { assert.equal(floor, "picture"); assert.ok(seen > 5000 && bad === 0, "level " + level + ", moved " + dx + ": " + bad + " of " + seen + " points are not floor"); }
    assert.equal(gaps.length, 9);
    // the floor is part of the world: a mark on it moves exactly as far as the camera does
    const moved = await p.evaluate(async () => {
      window.__HOLE.start("castle"); for (let k = 0; k < 200 && window.__HOLE.info().waiting; k++) await new Promise((ok) => setTimeout(ok, 50));
      const H = window.__HOLE, st = H.state(), cv = document.querySelector("#screen-hole-play canvas"), x = cv.getContext("2d");
      st.objects.forEach((o) => { o.st = window.HoleLogic.GONE; }); st.hole.x = st.hole.tx = st.W * 0.5; st.hole.y = st.hole.ty = st.H * 0.6;
      const grab = () => { for (let k = 0; k < 4; k++) H.snap(); return { v: H.info().view, d: x.getImageData(0, 0, cv.width, cv.height) }; };
      const a = grab(); st.hole.y = st.hole.ty = st.hole.y + 11.3; const b = grab(), k = cv.width / cv.clientWidth, dy = Math.round((b.v.oy - a.v.oy) * k);
      const off = (s) => { let t = 0, n = 0; for (let y = 300; y < 700; y += 7) for (let u = 20; u < cv.width * 0.3; u += 7) { const p1 = (y * cv.width + u) * 4, p2 = ((y + s) * cv.width + u) * 4; t += Math.abs(a.d.data[p1] - b.d.data[p2]); n++; } return t / n; };
      return { floor: H.info().floor, dy, right: Math.min(off(dy - 1), off(dy), off(dy + 1)), wrong: Math.min(off(dy + 40), off(dy + 75)) };
    });
    assert.ok(moved.floor === "picture" && Math.abs(moved.dy) > 60, "fixture: the camera moved " + JSON.stringify(moved));
    assert.ok(moved.right < 4 && moved.wrong > moved.right * 2, "the floor moves with the world: " + JSON.stringify(moved));
    // the day no floor and no material comes: plain colour for a moment, then the floor that was always drawn
    await p.route(/assets\/toys\/gg-/, (route) => route.abort());
    await p.reload({ waitUntil: "load" });
    await p.waitForFunction(() => window.__HOLE && window.__HOLE.state());
    await p.evaluate(() => { window.JoshToys.PATIENCE_MS = 300; window.__HOLE.start("farm"); });
    await p.waitForFunction(() => { window.__HOLE.snap(); return !window.__HOLE.info().waiting && window.__HOLE.info().floor === "old"; }, null, { timeout: 15000 });
    const late = await p.evaluate(() => ({ stuff: window.__HOLE.info().stuff, eaten: window.__HOLE.autoplay(400).eaten, things: window.__HOLE.info().drawn.objects }));
    // and it is a floor, not a sheet of plain colour: on a place with nothing painted on it, every thing away, its own marks show
    const marks = await p.evaluate(() => {
      const H = window.__HOLE; window.HoleData.SCENES.push({ ...window.HoleData.SCENES.find((d) => d.id === "castle"), id: "lab-bare", ground: window.HoleData.SCENES.find((d) => d.id === "farm").ground, decals: [], blocks: [], bridges: [], tracks: [], flows: [], land: undefined }); H.start("lab-bare");
      const st = H.state(), cv = document.querySelector("#screen-hole-play canvas"), n = new Map();
      st.objects.forEach((o) => { o.st = window.HoleLogic.GONE; }); st.hole.x = st.hole.tx = st.W * 0.5; st.hole.y = st.hole.ty = st.H * 0.6; H.snap(); H.snap();
      const d = cv.getContext("2d").getImageData(0, Math.round(cv.height * 0.72), cv.width, Math.round(cv.height * 0.2)).data;
      for (let q = 0; q < d.length; q += 4) { const c = (d[q] >> 2 << 12) | (d[q + 1] >> 2 << 6) | d[q + 2] >> 2; n.set(c, (n.get(c) || 0) + 1); }
      const floor = H.info().floor; H.start("castle"); window.HoleData.SCENES.pop();
      return { floor, off: 1 - Math.max(...n.values()) / (d.length / 4) };
    });
    assert.ok(marks.floor === "old" && marks.off > (SAFARI ? 0.14 : 0.2), "the old floor has its marks: " + JSON.stringify(marks)); // 0.28 with them, 0.13 without
    assert.ok(late.stuff === "lost" && late.eaten > 2 && late.things > 0, "the place is played all the same: " + JSON.stringify(late));
    assert.deepEqual(errs, []);
  } finally { await c.close(); }
});
