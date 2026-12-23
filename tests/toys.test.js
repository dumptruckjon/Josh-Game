// 🧸 The toys in Josh's games, played in a real browser at his iPhone 17 Pro's
// size with REAL taps (PLAN_TOYS.md). What is checked is what he SEES: which
// frame is on the screen, that the picture changed, that nothing hops about or
// lands on anything else — and that a game still works the day a picture never
// arrives. (toys-logic.test.js holds the files.)

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser, decodePng } = require("./helpers");

let server, browser, context, page, baseURL;
const pageErrors = [];
const PHONE = { width: 402, height: 874 };
const INSET = { top: 62, bottom: 34 };

// His phone's Dynamic Island and home bar, through the page's own CSS.
async function insets(ctx) {
  await ctx.route((u) => /\.(css|html)$|\/$/.test(u.pathname), async (r) => {
    try {
      const f = await r.fetch();
      const t = (await f.text()).replace(/env\(safe-area-inset-top(, *0px)?\)/g, INSET.top + "px").replace(/env\(safe-area-inset-bottom(, *0px)?\)/g, INSET.bottom + "px");
      await r.fulfill({ response: f, body: t });
    } catch (e) { if (!/disposed|closed/i.test(String(e))) throw e; } // the page went away first
  });
}
async function open(opts) {
  const c = await browser.newContext(Object.assign({ viewport: PHONE, hasTouch: true, isMobile: true }, opts || {}));
  await insets(c);
  const p = await c.newPage();
  p.on("pageerror", (e) => pageErrors.push(String(e)));
  return { c, p };
}
async function go(p, id) {
  await p.evaluate(() => { location.hash = "#__renav"; });
  await p.waitForTimeout(30);
  await p.evaluate((h) => { location.hash = h; }, "#" + id);
  await p.locator("#screen-" + id).waitFor({ state: "visible" });
}
// every picture on the open game is really there and really painted
const ready = (p) => p.waitForFunction(() => {
  const s = document.querySelector(".screen.game:not([hidden])");
  const imgs = [...s.querySelectorAll(".pic__sheet, .place__pic")];
  return s.querySelectorAll(".pic").length > 0 && s.querySelectorAll(".pic").length === s.querySelectorAll(".pic__sheet").length && s.querySelector(".place__pic") && imgs.every((i) => i.complete && i.naturalWidth);
});
const frame = (p, sel) => p.evaluate((q) => Number(document.querySelector(q + " .pic").dataset.frame), sel);
const until = (p, sel, f) => p.waitForFunction(([q, n]) => Number(document.querySelector(q + " .pic").dataset.frame) === n, [sel, f], { timeout: 4000 });
const box = (p, sel) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
// …or is ABOUT to be: a tap's click can reach the page a moment after tap()
// returns, and on a busy machine a single look came too early
async function settles(get, want, msg) {
  let v;
  for (let k = 0; k < 50; k++) { v = await get(); if (v === want) return; await new Promise((r) => setTimeout(r, 50)); }
  assert.equal(v, want, msg);
}
async function shows(p, sel, f, msg) {
  try { await p.waitForFunction(([q, n]) => Number(document.querySelector(q + " .pic").dataset.frame) === n, [sel, f], { timeout: 2500 }); }
  catch (e) { assert.equal(await p.evaluate((q) => Number(document.querySelector(q + " .pic").dataset.frame), sel), f, msg || sel); throw e; }
}
const pause = (p) => p.waitForTimeout(420); // a child who looked, never the hammer's echo

before(async () => {
  ({ server, baseURL } = await startServer());
  browser = await launchBrowser();
  ({ c: context, p: page } = await open());
  await page.goto(baseURL, { waitUntil: "load" });
});
after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

test("🚚 Dump Truck: every tap puts one more rock in the bed, the lever tips exactly that load out, and the truck never hops", async () => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await go(page, "dump-truck");
  await ready(page);
  const loads = await page.evaluate(() => window.JoshContent.TRUCK_LOADS);
  for (let round = 0; round < loads.length; round++) {
    const n = loads[round];
    await page.waitForFunction((k) => document.querySelectorAll("#screen-dump-truck .truck__rock[data-correct]").length === k, n);
    assert.equal(await frame(page, ".truck__rig"), 0, "round " + (round + 1) + " starts empty");
    await page.waitForTimeout(700); // the truck has rolled in
    const start = await box(page, ".truck__rig");
    for (let i = 1; i <= n; i++) {
      await pause(page);
      await page.locator(".truck__rock[data-correct]").first().tap();
      await shows(page, ".truck__rig", i, "rock " + i + " is in the bed");
    }
    await pause(page);
    const full = await box(page, ".truck__rig");
    assert.ok(Math.abs(full.y - start.y) < 1.5, "the lever takes the rocks' place, so the truck stays where it was (" + start.y + " -> " + full.y + ")");
    const from = 6 + (n - 3) * 3, seen = [];
    await page.evaluate(() => {
      window.__f = [];
      const e = document.querySelector(".truck__rig .pic");
      window.__mo = new MutationObserver(() => window.__f.push(Number(e.dataset.frame)));
      window.__mo.observe(e, { attributes: true, attributeFilter: ["data-frame"] });
    });
    await page.locator(".truck__lever").tap();
    await until(page, ".truck__rig", from + 2);
    seen.push(...await page.evaluate(() => { window.__mo.disconnect(); return window.__f; }));
    assert.deepEqual(seen, [from, from + 1, from + 2], "the bed goes up, and " + n + " rocks slide, fall and land");
  }
  await page.waitForFunction(() => document.querySelector("#screen-dump-truck").dataset.won === "1");
});

test("🚚 every rock in the bed can be SEEN: each load looks different from the one before it, high up in the bed", async () => {
  // measured on the picture itself: he counts these
  const diffs = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.truck, img = new Image();
    img.src = T.srcOf("truck"); await img.decode();
    const shot = (f) => {
      const c = document.createElement("canvas"); c.width = s.w; c.height = s.h;
      const x = c.getContext("2d");
      x.fillStyle = "#e8c98a"; x.fillRect(0, 0, s.w, s.h);
      x.drawImage(img, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      return x.getImageData(0, 0, s.w, s.h).data;
    };
    const out = [];
    for (let k = 1; k <= 5; k++) {
      const a = shot(k - 1), b = shot(k);
      let n = 0, x0 = 1e9, x1 = -1;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) { n += 1; const x = (i / 4) % s.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      out.push({ n, wide: x1 - x0 });
    }
    return out;
  });
  // a rock is about 90px across in an 800px frame; half of one showing is ~2500
  diffs.forEach((d, i) => assert.ok(d.n > 1800, "rock " + (i + 1) + " adds " + d.n + " pixels he can see"));
});

test("🥚 Hatch the Egg: a picture for every tap, all eight babies before any comes back, and the baby he hears is the one he sees", async () => {
  await go(page, "hatch-egg");
  await ready(page);
  await page.evaluate(() => { window.__said = []; const A = window.JoshAudio; window.__say = window.__say || A.say; A.say = (t) => { window.__said.push(t); }; });
  try {
    const names = await page.evaluate(() => window.JoshContent.EGG_BABIES.map((b) => b.name));
    const got = [];
    for (let egg = 0; egg < names.length + 1; egg++) {
      assert.equal(await frame(page, ".egg"), 0, "a whole egg");
      for (let k = 1; k <= 3; k++) { await page.locator(".egg").tap(); await shows(page, ".egg", k, "tap " + k + " cracks it more"); }
      // The hatch and the tap straight after it, in one go inside the page: a
      // second tap at once says hello again, and never takes the baby away. (A
      // slow machine takes longer than the 0.9s look between two real taps.)
      const { f, said, label, again, saidAgain } = await page.evaluate(() => {
        const e = document.querySelector(".egg"), at = () => Number(e.querySelector(".pic").dataset.frame);
        window.__said = [];
        e.click();
        const r = { f: at(), said: window.__said.join(" "), label: e.getAttribute("aria-label") };
        window.__said = [];
        e.click();
        return Object.assign(r, { again: at(), saidAgain: window.__said.join(" ") });
      });
      const who = names[f - 4];
      assert.ok(who, "someone came out (frame " + f + ")");
      assert.match(said, new RegExp("It's an? " + who + "!"), "the baby he sees is the baby he hears: " + said);
      assert.match(label, new RegExp(who));
      got.push(who);
      assert.equal(again, f, "the baby stays while he is still tapping");
      assert.match(saidAgain, new RegExp("Hello, little " + who));
      await page.waitForTimeout(950);
      await page.locator(".egg").tap();
    }
    assert.equal(new Set(got.slice(0, names.length)).size, names.length, "all eight before any comes back: " + got.join(", "));
    assert.notEqual(got[names.length], got[names.length - 1], "and never the same one twice running");
  } finally { await page.evaluate(() => { window.JoshAudio.say = window.__say; }); }
});

test("🐶 Puppy Love: a pat wags, the soap is a bath, the bone is in its mouth, it sits again, and best friends wave", async () => {
  await go(page, "puppy-love");
  await ready(page);
  const care = (i) => page.locator("#screen-puppy-love .puppy__care").nth(i);
  assert.equal(await frame(page, ".puppy__pup"), 0);
  await care(1).tap(); await shows(page, ".puppy__pup", 3, "a bubble bath");
  await until(page, ".puppy__pup", 0);
  await care(2).tap(); await shows(page, ".puppy__pup", 4, "a bone");
  // a new care takes over from the one before, whose "sit again" must not cut it short
  await page.waitForTimeout(900);
  await care(1).tap();
  await page.waitForTimeout(700);
  assert.equal(await frame(page, ".puppy__pup"), 3, "still in the bath: the bone's own ending never cut it short");
  await until(page, ".puppy__pup", 0);
  await care(0).tap(); await shows(page, ".puppy__pup", 1, "a wag");
  await until(page, ".puppy__pup", 2);
  await until(page, ".puppy__pup", 0);
  await care(0).tap();
  await shows(page, ".puppy__pup", 5, "best friends: it waves");
  assert.equal(await page.evaluate(() => document.querySelector("#screen-puppy-love").dataset.won), "1");
});

test("🧸 less motion: the lever goes straight to the heap, and nothing rolls, bumps or fades", async () => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await go(page, "dump-truck");
    await page.evaluate(() => { const b = document.querySelector("#screen-dump-truck .game__again"); if (b && !b.hidden) b.click(); });
    await ready(page);
    const n = await page.evaluate(() => { const r = [...document.querySelectorAll("#screen-dump-truck .truck__rock[data-correct]")]; r.forEach((b) => b.click()); return r.length; });
    await pause(page);
    await page.locator(".truck__lever").tap();
    await shows(page, ".truck__rig", 6 + (n - 3) * 3 + 2, "the heap, at once");
    const moving = await page.evaluate(() => [...document.querySelectorAll("#screen-dump-truck .pic, #screen-dump-truck .place__pic, #screen-dump-truck .truck__rig")].filter((e) => { const c = getComputedStyle(e); return c.animationName !== "none" || parseFloat(c.transitionDuration) > 0; }).length);
    assert.equal(moving, 0);
  } finally { await page.emulateMedia({ reducedMotion: "no-preference" }); }
});

test("🧸 on his phone each toy is big, stands clear of the words and the buttons, nothing scrolls, and the scene reaches every edge", async () => {
  for (const [id, toy, least] of [["dump-truck", ".truck__rig", 380], ["hatch-egg", ".egg", 330], ["puppy-love", ".puppy__pup", 300]]) {
    await go(page, id);
    await page.evaluate((i) => { const b = document.querySelector("#screen-" + i + " .game__again"); if (b && !b.hidden) b.click(); }, id);
    await ready(page);
    await page.waitForTimeout(700);
    const m = await page.evaluate(([i, q]) => {
      const s = document.querySelector("#screen-" + i), B = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width }; };
      const next = [...s.querySelectorAll(".choices, .truck__yard")].map(B);
      return { toy: B(s.querySelector(q)), words: B(s.querySelector(".game__prompt")), next, place: B(s.querySelector(".place__pic")),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, tall: document.documentElement.scrollHeight - innerHeight,
        under: s.querySelector(".place").contains(document.elementFromPoint(6, innerHeight - 8)) };
    }, [id, toy]);
    assert.ok(m.toy.w >= least, id + "'s toy is " + Math.round(m.toy.w) + "px wide");
    assert.ok(m.toy.y >= m.words.b - 1, id + ": clear of the words");
    for (const n of m.next) assert.ok(n.y >= m.toy.b - 1, id + ": clear of the buttons");
    assert.ok(m.wide <= 0 && m.tall <= 0, id + " fits with nothing to scroll (" + m.wide + ", " + m.tall + ")");
    assert.ok(m.place.x <= 0 && m.place.y <= 0 && m.place.r >= PHONE.width && m.place.b >= PHONE.height, id + "'s scene reaches every edge, under the island and the home bar");
    assert.equal(m.under, false, id + ": the scene never takes a tap");
  }
});

test("🧸 the words over a scene are easy to read, as painted", async () => {
  // A picture has no colour the page could be asked for, so this reads the
  // screen: the words' own colour against what is really behind them.
  // On a page of its own, held still: confetti left falling by the test before
  // drifted behind a title and was read as part of the scene.
  const { c: own, p: page } = await open({ reducedMotion: "reduce" });
  await page.goto(baseURL, { waitUntil: "load" });
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (p) => 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
  let runs = 0;
  for (const id of ["dump-truck", "hatch-egg", "puppy-love"]) {
    await go(page, id);
    await ready(page);
    await page.waitForTimeout(500);
    for (const sel of [".game__title", ".game__promptText"]) {
      const q = "#screen-" + id + " " + sel;
      const ink = await page.evaluate((k) => getComputedStyle(document.querySelector(k)).color.match(/[\d.]+/g).slice(0, 3).map(Number), q);
      const b = await box(page, q);
      await page.evaluate((k) => { document.querySelector(k).style.visibility = "hidden"; }, q);
      const png = decodePng(await page.screenshot({ clip: { x: b.x, y: b.y, width: b.w, height: b.h } }));
      await page.evaluate((k) => { document.querySelector(k).style.visibility = ""; }, q);
      let worst = 99;
      const k = lum(ink);
      for (let y = 0; y < png.h; y += 2) for (let x = 0; x < png.w; x += 2) {
        const l = lum(png.px(x, y));
        worst = Math.min(worst, (Math.max(l, k) + 0.05) / (Math.min(l, k) + 0.05));
      }
      runs += 1;
      assert.ok(worst >= 4.5, id + " " + sel + " reads at " + worst.toFixed(2) + ":1 where the scene is worst for it");
    }
  }
  assert.equal(runs, 6);
  await own.close();
});

test("🧸 the day a picture never comes, today's drawings play the whole game; and one that comes late takes over", async () => {
  const { c, p } = await open();
  try {
    let block = true;
    const held = [];
    await c.route(/assets\/toys\//, (r) => { if (block === "hold") { held.push(r); return; } if (block) r.abort(); else r.continue(); });
    await p.goto(baseURL, { waitUntil: "load" });
    await go(p, "dump-truck");
    await p.waitForFunction(() => document.querySelector(".truck__rig .pic--old svg"));
    const rocks = () => p.evaluate(() => (document.querySelector(".truck__rig").innerHTML.match(/fill="#8d8b86"/g) || []).length);
    assert.equal(await rocks(), 0);
    const n = await p.locator(".truck__rock[data-correct]").count();
    for (let i = 1; i <= n; i++) { await pause(p); await p.locator(".truck__rock[data-correct]").first().tap(); await settles(rocks, i, "the drawing fills"); }
    await pause(p);
    await p.locator(".truck__lever").tap();
    await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => /rotate\(-(2\d|30)/.test(document.querySelector(".truck__rig").innerHTML)), "…and tips");
    assert.equal(await rocks(), n, "with the same load");
    assert.equal(await p.evaluate(() => document.querySelectorAll("#screen-dump-truck .place").length), 0, "no scene, so the app's own sky stays");
    await go(p, "hatch-egg");
    await p.waitForFunction(() => document.querySelector(".egg .pic--old") && /🥚/.test(document.querySelector(".egg").textContent));
    for (let i = 0; i < 4; i++) await p.locator(".egg").tap();
    assert.ok(await p.evaluate(() => window.JoshContent.EGG_BABIES.some((b) => document.querySelector(".egg").textContent.includes(b.emoji))), "a baby still hatches");
    await go(p, "puppy-love");
    await p.waitForFunction(() => document.querySelector(".puppy__pup .pic--old svg"));
    // a lost connection is not for ever: the next game that asks gets it
    block = "hold";
    await go(p, "hatch-egg");
    await p.evaluate(() => document.querySelector("#screen-hatch-egg .game__again").click());
    await p.waitForFunction(() => document.querySelector(".egg .pic--old"));
    await p.locator(".egg").tap();
    assert.ok(held.length, "fixture: the picture is on its way");
    block = false;
    for (const r of held) await r.continue();
    await p.waitForFunction(() => document.querySelector(".egg .pic__sheet") && !document.querySelector(".egg .pic--old"));
    assert.equal(await frame(p, ".egg"), 1, "the picture takes over at the very crack he is on");
    assert.equal(await p.evaluate(() => document.querySelector(".egg").textContent.trim()), "", "and the old drawing is gone");
  } finally { await c.close(); }
});

test("🧸 on its side the scene steps aside, and every game still fits its toy above its buttons", async () => {
  const { c, p } = await open({ viewport: { width: 874, height: 402 } });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    for (const id of ["dump-truck", "hatch-egg", "puppy-love"]) {
      await go(p, id);
      await p.waitForFunction(() => document.querySelector(".screen.game:not([hidden]) .pic__sheet"));
      const m = await p.evaluate(() => { const s = document.querySelector(".screen.game:not([hidden])"), pl = s.querySelector(".place"); return { place: pl ? getComputedStyle(pl).display : "none", wide: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
      assert.equal(m.place, "none"); assert.ok(m.wide <= 0, id + " does not run off the side");
    }
  } finally { await c.close(); }
});

test("😜 Silly Face: every pair of glasses is on the EYES, whatever face he picks", async () => {
  await go(page, "silly-face");
  const m = await page.evaluate(() => { const B = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return { t: r.top, m: r.top + r.height / 2, h: r.height }; }; const f = B(".silly2__face"), g = B(".silly2__spex"); return (g.m - f.t) / f.h; });
  assert.ok(m > 0.3 && m < 0.52, "the glasses' middle is " + Math.round(m * 100) + "% of the way down the face; the eyes are at about 40%");
});

test("🧸 every frame of every toy shows ITS OWN square of the sheet, and nothing of the ones beside it", async () => {
  // data-frame says which picture was asked for; this is which one is in the window.
  await go(page, "hatch-egg");
  const wrong = await page.evaluate(async () => {
    const T = window.JoshToys, stage = document.querySelector("#screen-hatch-egg .game__stage"), out = [];
    let seen = 0;
    for (const id of Object.keys(T.SHEETS)) {
      const s = T.SHEETS[id], t = T.toy(id, () => "");
      t.el.style.width = "200px";
      stage.appendChild(t.el);
      await new Promise((r) => T.load(id, r));
      const win = t.el.querySelector(".pic__win"), img = t.el.querySelector(".pic__sheet");
      if (getComputedStyle(win).overflow !== "hidden") out.push(id + ": its neighbours show");
      for (let f = 0; f < s.n; f++) {
        t.show(f);
        const w = win.getBoundingClientRect(), i = img.getBoundingClientRect();
        const col = (w.left - i.left) / w.width, row = (w.top - i.top) / w.height;
        if (Math.abs(col - (f % s.cols)) > 0.01 || Math.abs(row - Math.floor(f / s.cols)) > 0.01) out.push(id + " frame " + f + " shows column " + col.toFixed(2) + ", row " + row.toFixed(2));
        if (Math.abs(i.width / w.width - s.cols) > 0.01 || Math.abs(w.height / w.width - s.h / s.w) > 0.01) out.push(id + " is stretched");
        seen += 1;
      }
      t.el.remove();
    }
    return { out, seen };
  });
  assert.deepEqual(wrong.out, []);
  assert.ok(wrong.seen >= 50, "only " + wrong.seen + " frames looked at");
});

test("🧸 no page errors the whole way through", () => { assert.deepEqual(pageErrors, []); });
