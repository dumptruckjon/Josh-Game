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

// ---- part 2: nine more games ----
const now = (sel) => frame(page, sel);
const S = (id) => "#screen-" + id;

test("🚗 The Car Wash: muddy, soapy, scrubbed, rinsed, sparkling — a picture for every station, two different cars", async () => {
  await go(page, "car-wash");
  await ready(page);
  const cars = [];
  for (let round = 0; round < 2; round++) {
    await page.waitForFunction(() => document.querySelector("#screen-car-wash .cw__car .pic").dataset.frame === "0");
    cars.push(await page.evaluate(() => document.querySelector("#screen-car-wash .cw__car .pic").dataset.pic));
    for (let k = 1; k <= 4; k++) {
      await pause(page);
      await page.locator(S("car-wash") + " .cw__station[data-correct]").tap();
      await shows(page, ".cw__car", k, "station " + k);
    }
    if (!round) { await page.waitForTimeout(1200); assert.equal(await now(".cw__car"), 4, "he gets to see it sparkle before the next one"); }
  }
  assert.deepEqual(cars, ["car-red", "car-blue"]);
});

test("🦕 Dino Dig: the find really lies under the sand, whole tiles of it, and what he digs up is the answer", async () => {
  await go(page, "dino-dig");
  await ready(page);
  for (let round = 0; round < 2; round++) {
    await page.waitForFunction(() => document.querySelectorAll("#screen-dino-dig .dig__patch[data-correct]").length === 9);
    // not a hair of the find shows before the first brush: look at the seams
    const gaps = await page.evaluate(() => {
      const pit = document.querySelector(".dig__pit").getBoundingClientRect(), t = [...document.querySelectorAll(".dig__patch .pic")].map((e) => e.getBoundingClientRect());
      let bare = 0;
      for (let y = pit.top + 1; y < pit.bottom; y += 3) for (let x = pit.left + 1; x < pit.right; x += 3) if (!t.some((r) => x >= r.left - 0.5 && x <= r.right + 0.5 && y >= r.top - 0.5 && y <= r.bottom + 0.5)) bare += 1;
      return bare;
    });
    assert.equal(gaps, 0, "the sand covers the whole pit");
    const hidden = await now(".dig__found");
    for (let k = 0; k < 9; k++) await page.locator(S("dino-dig") + " .dig__patch[data-correct]").first().tap();
    await page.locator(S("dino-dig") + " .dig__chip[data-correct]").waitFor({ state: "visible" });
    assert.equal(await now(".dig__found"), hidden, "who was buried is who came up");
    assert.equal(await now(".dig__chip[data-correct]"), hidden, "and is the right answer");
    const all = await page.evaluate(() => [...document.querySelectorAll("#screen-dino-dig .dig__chip .pic")].map((e) => e.dataset.frame));
    assert.equal(new Set(all).size, 3, "three different animals to choose from");
    await pause(page);
    await page.locator(S("dino-dig") + " .dig__chip[data-correct]").tap();
  }
  await page.waitForFunction(() => document.querySelector("#screen-dino-dig").dataset.won === "1");
});

test("🎂 Birthday Cake: every tap lights one more candle, and one breath puts out all five", async () => {
  await go(page, "birthday-cake");
  await ready(page);
  for (let k = 1; k <= 5; k++) { await page.locator(".cake__pile").tap(); await shows(page, ".cake__cake", k, k + " candles"); }
  await pause(page);
  await page.locator(".cake__cake").tap();
  await shows(page, ".cake__cake", 6, "smoke");
  assert.equal(await page.evaluate(() => document.querySelector("#screen-birthday-cake").dataset.won), "1");
});

test("🎈 Pump the Balloon: it grows with every pump, cheers up on the way, laughs when it goes, and never pushes the pump about", async () => {
  await go(page, "balloon");
  await ready(page);
  const colors = [];
  // where the pump STANDS: a pressed button shrinks a little, which is not moving
  const stands = async () => { await page.locator(".balloon__pump").waitFor({ state: "visible" }); return page.evaluate(() => { let y = 0; for (let e = document.querySelector(".balloon__pump"); e; e = e.offsetParent) y += e.offsetTop; return y; }); };
  for (let round = 0; round < 3; round++) {
    const at = await stands();
    let last = 0;
    const moods = [];
    for (let k = 0; k <= 5; k++) {
      await page.waitForTimeout(330);
      const w = (await box(page, ".balloon__art")).w;
      assert.ok(w > last + 8, "pump " + k + ": " + Math.round(last) + " -> " + Math.round(w) + "px");
      last = w;
      const f = await now(".balloon__art"); moods.push(f % 3);
      if (!k) colors.push(Math.floor(f / 3));
      if (k < 5) { await page.locator(".balloon__pump").tap(); if (k < 4) assert.ok(Math.abs(await stands() - at) < 1, "the pump stays put"); }
    }
    assert.deepEqual(moods, [0, 0, 1, 1, 1, 2]);
    if (round < 2) { await page.waitForTimeout(100); await page.locator(S("balloon") + " .btn-big[data-correct]").tap(); }
  }
  assert.deepEqual(colors, [0, 1, 2], "a new colour every time");
  await page.waitForFunction(() => document.querySelector(".balloon").getBoundingClientRect().bottom < 0, null, { timeout: 4000 });
});

test("😜 Silly Face: his hat, face and glasses change on the head and on their own button, and every piece fits every head", async () => {
  await go(page, "silly-face");
  await ready(page);
  const at = () => page.evaluate(() => [...document.querySelectorAll("#screen-silly-face .silly2__stage .pic")].map((e) => { const r = e.getBoundingClientRect(); return { pic: e.dataset.pic, f: Number(e.dataset.frame), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }));
  const first = await at();
  assert.deepEqual(first.map((q) => q.pic), ["silly-face", "silly-specs", "silly-hat"], "the hat goes on last");
  assert.ok(first.every((q) => q.x === first[0].x && q.y === first[0].y && q.w === first[0].w && q.h === first[0].h), "three pictures of one head, exactly on top of each other");
  for (const [key, n] of [["hat", 5], ["face", 6], ["spex", 3]]) {
    for (let k = 1; k <= n; k++) {
      await page.locator(".silly2__btn--" + key).tap();
      const pic = { hat: "silly-hat", face: "silly-face", spex: "silly-specs" }[key];
      await settles(async () => (await at()).find((q) => q.pic === pic).f, k % n);
      await shows(page, ".silly2__btn--" + key, k % n, "the button wears it too");
    }
  }
});

test("🍎 Count & Feed: the friend he is told about is the one on the screen; every snack is a big bite, and the last one is seen", async () => {
  await go(page, "count-feed");
  await ready(page);
  for (let round = 0; round < 4; round++) {
    await page.waitForFunction(() => document.querySelectorAll("#screen-count-feed .feed__snack[data-correct]").length > 0 && Number(document.querySelector(".feed__eater .pic").dataset.frame) % 3 === 0);
    const who = Math.floor(await now(".feed__eater") / 3);
    const name = await page.evaluate((w) => window.JoshContent.EATERS[w].name, who);
    assert.match(await page.locator(S("count-feed") + " .game__promptText").textContent(), new RegExp("Feed " + name + " "));
    const n = await page.locator(S("count-feed") + " .feed__snack[data-correct]").count();
    for (let k = 0; k < n; k++) { await page.locator(S("count-feed") + " .feed__snack[data-correct]").first().tap(); await shows(page, ".feed__eater", who * 3 + 1, "wide open"); }
    if (round < 3) { await page.waitForTimeout(450); assert.equal(Math.floor(await now(".feed__eater") / 3), who, "still munching before the next friend comes"); }
    await page.waitForTimeout(700);
  }
});

test("🌻 Grow a Flower: wet after every drink, taller after every sun, and a flower with a face at the end", async () => {
  await go(page, "plant-care");
  await ready(page);
  const seen = [await now(".plant__pot")];
  for (let k = 0; k < 6; k++) { await pause(page); await page.locator(S("plant-care") + " .plant__supply[data-correct]").tap(); await shows(page, ".plant__pot", k + 1, "tap " + (k + 1)); seen.push(await now(".plant__pot")); }
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6]);
});

test("🏙️ Web Swing: five different towers, and he lands on each roof", async () => {
  await go(page, "web-swing");
  await ready(page);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#screen-web-swing .swing__bldg .pic")].map((e) => Number(e.dataset.frame)).sort()), [0, 1, 2, 3, 4]);
  // the roof, read off the picture: the first row of the tower's own colour
  const roofs = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.towers, img = new Image();
    img.src = T.srcOf("towers"); await img.decode();
    const c = document.createElement("canvas"); c.width = s.w * s.n; c.height = s.h;
    const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    return [0, 1, 2, 3, 4].map((i) => { for (let y = 0; y < s.h; y++) { const d = x.getImageData(i * s.w, y, s.w, 1).data; let n = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 250) n += 1; if (n > s.w * 0.55) return 1 - y / s.h; } return 0; });
  });
  for (let k = 0; k < 5; k++) {
    const b = page.locator(S("web-swing") + " .swing__bldg[data-correct]");
    const i = Number(await b.locator(".pic").getAttribute("data-frame"));
    await b.tap();
    const feet = await page.evaluate((f) => { const e = document.querySelector('#screen-web-swing .swing__bldg .pic[data-frame="' + f + '"]').closest(".swing__bldg"), r = e.querySelector(".pic").getBoundingClientRect(), h = e.querySelector(".swing__hero").getBoundingClientRect(); return e.querySelector(".swing__hero svg") ? (r.bottom - h.bottom) / r.height : -1; }, i);
    assert.ok(Math.abs(feet - roofs[i]) < 0.09, "tower " + i + ": his feet at " + feet.toFixed(2) + ", its roof at " + roofs[i].toFixed(2));
    await pause(page);
  }
});

test("⬆️ Boing: the trampoline gives under him and flings him up, higher every time", async () => {
  await go(page, "buddy-bounce");
  await ready(page);
  const tops = [];
  for (let k = 0; k < 4; k++) {
    await page.locator(".bounce__buddy").tap();
    await shows(page, ".bounce__tramp", 1, "right down in it");
    let top = 1e9;
    for (let q = 0; q < 12; q++) { top = Math.min(top, (await box(page, ".bounce__buddy")).y); await page.waitForTimeout(25); }
    tops.push(top);
    await until(page, ".bounce__tramp", 0);
    await page.waitForTimeout(150);
  }
  assert.ok(tops[3] < tops[0] - 40, "the fourth bounce is higher than the first: " + tops.map(Math.round));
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
  const games = [["dump-truck", ".truck__rig", 380], ["hatch-egg", ".egg", 330], ["puppy-love", ".puppy__pup", 300],
    ["car-wash", ".cw__car", 380], ["dino-dig", ".dig__pit", 300], ["birthday-cake", ".cake__cake", 330], ["balloon", ".balloon__sky", 300], ["silly-face", ".silly2__stage", 340],
    ["plant-care", ".plant__pot", 240], ["buddy-bounce", ".bounce__stage", 300], ["count-feed", ".feed__eater", 220]];
  // every game that stands in a place is in the list
  const used = await page.evaluate(() => [...document.querySelectorAll(".screen.game .place")].map((e) => e.closest(".screen").dataset.id));
  assert.deepEqual(used.filter((id) => id !== "web-swing" && !games.some((g) => g[0] === id)), [], "a picture game this test does not measure");
  for (const [id, toy, least] of games) {
    await go(page, id);
    await page.evaluate((i) => { const b = document.querySelector("#screen-" + i + " .game__again"); if (b && !b.hidden) b.click(); }, id);
    await ready(page);
    await page.waitForTimeout(700);
    const m = await page.evaluate(([i, q]) => {
      const s = document.querySelector("#screen-" + i), B = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width }; };
      const next = [...s.querySelectorAll(".choices, .truck__yard, .toy__yard, .cake__pile, .feed__tray")].filter((e) => !e.closest(q) && e.getClientRects().length).map(B);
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

test("🧸 no picture game ever has anything to scroll, from its first round to its last, in the font his phone uses or in a wider one", async () => {
  // Measured on the first round alone, Dump Truck fitted. Its second round can
  // have two rows of rocks, and in the font of the online machine its words
  // take two lines: 3px too tall, and only there.
  const dir = require("node:path").join(__dirname, "..", "scripts"), fs = require("node:fs");
  const ids = fs.readdirSync(dir).filter((f) => /^games-/.test(f)).flatMap((f) => fs.readFileSync(require("node:path").join(dir, f), "utf8").split("F.register({").slice(1))
    .filter((g) => /\.place\("/.test(g)).map((g) => /id: "([\w-]+)"/.exec(g)[1]);
  const play = async (font) => {
    const { c, p } = await open({ reducedMotion: "reduce" });
    await p.goto(baseURL, { waitUntil: "load" });
    if (font) await p.addStyleTag({ content: `* { font-family: "${font}", "Noto Color Emoji", sans-serif !important; }` });
    const bad = [];
    let steps = 0;
    for (const id of ids) {
      await go(p, id);
      const r = await p.evaluate(async (i) => {
        const s = document.querySelector("#screen-" + i), nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
        let over = 0, n = 0, wins = 0;
        for (let k = 0; k < 140 && wins < 2; k++) {
          if (s.dataset.won) { wins += 1; await nap(80); const a = s.querySelector(".game__again"); if (!a.hidden) a.click(); await nap(80); continue; }
          over = Math.max(over, document.documentElement.scrollHeight - innerHeight);
          const t = [...s.querySelectorAll("[data-correct], [data-toy]")].find((e) => e.getClientRects().length && !e.disabled);
          if (t) { t.click(); n += 1; }
          await nap(60);
        }
        return { over, n };
      }, id);
      steps += r.n;
      if (r.over > 0) bad.push(`${id}: ${r.over}px in ${font || "the page's font"}`);
    }
    await c.close();
    assert.ok(ids.length >= 3 && steps >= ids.length * 5, `fixture: ${ids.length} games, ${steps} taps`);
    return bad;
  };
  assert.deepEqual((await Promise.all([play(""), play("DejaVu Sans")])).flat(), []);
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
  const ids = ["dump-truck", "hatch-egg", "puppy-love", "car-wash", "birthday-cake", "web-swing", // one for every place
    "town:kitchen/pizza", "town:mail/pets", "town:train/first", "town:garden/plant", "town:band/drum", "town:shapes/house"];
  const places = [];
  for (const id of ids) {
    const town = /^town:(\w+)\/(\w+)/.exec(id);
    if (town) { await page.evaluate(([, w, l]) => window.__TOWN.start(w, l, { seed: 3 }), town); await page.locator("#screen-town-play").waitFor({ state: "visible" }); }
    else await go(page, id);
    await ready(page);
    await page.waitForTimeout(500);
    places.push(await page.evaluate(() => document.querySelector(".screen.game:not([hidden]) .place").dataset.place));
    // New Worlds asks in big pictures and a voice, so its title is the only writing there
    for (const sel of town ? [".game__title"] : [".game__title", ".game__promptText"]) {
      const q = "#screen-" + (town ? "town-play" : id) + " " + sel;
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
  assert.equal(runs, 18);
  assert.deepEqual(places.sort(), await page.evaluate(() => window.JoshToys.PLACES.slice().sort()), "every place was read over");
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

test("😜 Silly Face without its pictures: the old drawing's glasses are on the EYES (they sat on its chin)", async () => {
  const { c, p } = await open();
  await c.route(/assets\/toys\//, (r) => r.abort());
  await p.goto(baseURL, { waitUntil: "load" });
  await go(p, "silly-face");
  await p.waitForFunction(() => document.querySelectorAll(".silly2__stage .pic--old").length === 3);
  const m = await p.evaluate(() => { const B = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return { t: r.top, m: r.top + r.height / 2, h: r.height }; }; const f = B(".silly2__face"), g = B(".silly2__spex"); return (g.m - f.t) / f.h; });
  await c.close();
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

test("🧸 the covers: every door, every tile on his home and every Game Night box wears its own picture, big, inside its button — and the old marks come back the day it never arrives", async () => {
  // what a cover paints, read off the sheet the way the browser places it
  const wears = (p, root) => p.evaluate(async (sel) => {
    const out = [];
    for (const c of document.querySelectorAll(sel + " .cover:not(.cover--fill)")) {
      const n = c.querySelector(".cover__new"), o = c.querySelector(".cover__old"), r = c.getBoundingClientRect(), b = c.closest("button").getBoundingClientRect(), st = getComputedStyle(n);
      const on = st.display !== "none";
      out.push({ on, old: getComputedStyle(o).display !== "none", w: r.width, h: r.height, inside: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1, at: st.backgroundPosition, file: (/[\w-]+\.webp/.exec(st.backgroundImage) || [""])[0], k: Number(c.dataset.cover) });
    }
    return out;
  }, root);
  const { c, p } = await open();
  try {
    await p.goto(baseURL);
    const T = await p.evaluate(() => window.JoshToys.SHEETS);
    for (const [hash, root, sheet, n] of [["", "#screen-start", "front", 9], ["#home", "#screen-home .home-grid", "home", 11], ["#town-home", "#screen-town-home", "hub", 8], ["#board-home", "#screen-board-home .bn-boxes", "games", 0]]) {
      if (sheet === "games") await p.evaluate(() => { const done = {}; for (const b of window.BoardData.BOXES) if (b.unlockAfter) done[b.unlockAfter.box] = 9; window.__BOARD.reset({ introSeen: true, done }); });
      await p.evaluate((h) => { location.hash = h; }, hash);
      await p.waitForFunction((k) => document.documentElement.classList.contains("covers-" + k), sheet);
      const want = n || await p.evaluate(() => window.BoardData.BOXES.length);
      await p.waitForFunction(([r, k]) => document.querySelectorAll(r + " .cover:not(.cover--fill)").length === k, [root, want]);
      const got = await wears(p, root);
      const s = T[sheet];
      for (const g of got) {
        assert.ok(g.on && !g.old, sheet + " " + g.k + ": the picture, not the old mark");
        assert.equal(g.file, sheet + ".webp");
        assert.ok(g.inside && g.w >= 50 && Math.abs(g.w - g.h) < 1, sheet + " " + g.k + ": " + Math.round(g.w) + "x" + Math.round(g.h) + ", square and inside its button");
        // its own square of the sheet: a percentage position over (cols - 1) and (rows - 1) steps
        const [x, y] = g.at.split(" ").map(parseFloat), rows = Math.ceil(s.n / s.cols);
        assert.ok(Math.abs(x / 100 * (s.cols - 1) - g.k % s.cols) < 0.01 && Math.abs(y / 100 * (rows - 1) - Math.floor(g.k / s.cols)) < 0.01, sheet + " " + g.k + " shows square " + g.at);
      }
      assert.deepEqual(got.map((g) => g.k).sort((a, b) => a - b), Array.from({ length: want }, (_, i) => i), "every picture on the sheet is worn exactly once");
    }
  } finally { await c.close(); }
  const { c: c2, p: q } = await open();
  try {
    await c2.route(/assets\/toys\//, (r) => r.abort());
    await q.goto(baseURL);
    await q.waitForTimeout(400);
    const got = await wears(q, "#screen-start");
    assert.equal(got.length, 9);
    assert.ok(got.every((g) => !g.on && g.old), "no picture: the old marks stay");
  } finally { await c2.close(); }
});

test("🧸 his buddy: hello beside the question, arms up for a right answer and down again, one of him at the party, and a drawing when no picture comes", async () => {
  // what the buddy in `sel` is showing: which picture off which sheet, or his drawing
  const shows = (p, sel) => p.evaluate((s) => {
    const el = document.querySelector(s); if (!el) return null;
    const n = el.querySelector(".cover__new"), o = el.querySelector(".cover__old"), st = getComputedStyle(n), r = n.getBoundingClientRect();
    const cols = Number(/^(\d+)/.exec(st.backgroundSize)[1]) / 100;
    return { on: st.display !== "none", old: getComputedStyle(o).display !== "none", k: Math.round(parseFloat(st.backgroundPosition) / 100 * (cols - 1)), cols,
      file: (/[\w-]+\.webp/.exec(st.backgroundImage) || [""])[0], w: Math.round(r.width), h: Math.round(r.height), seen: getComputedStyle(el).visibility !== "hidden" };
  }, sel);
  const { c, p } = await open();
  const asked = [];
  p.on("request", (r) => { const m = /toys\/(bud-[\w]+)\.webp/.exec(r.url()); if (m) asked.push(m[1]); });
  try {
    await p.addInitScript(() => { if (!localStorage.getItem("josh-buddy")) localStorage.setItem("josh-buddy", "friend-river"); });
    await p.goto(baseURL + "#home");
    await p.waitForFunction(() => document.documentElement.classList.contains("covers-bud-river"));
    const home = await shows(p, ".buddy__face");
    assert.deepEqual([home.file, home.k, home.on, home.old], ["bud-river.webp", 0, true, false], "River says hello on the home screen");
    assert.ok(home.w >= 90 && home.w === home.h, "big, and square: " + home.w + "x" + home.h);
    assert.deepEqual([...new Set(asked)], ["bud-river"], "only the buddy he picked is fetched");
    // the chooser: all fifteen as pictures, fetched when it opens
    await p.click(".buddy__pick");
    await p.waitForFunction(() => document.querySelectorAll(".buddyc .cover__new").length === 15 && [...document.querySelectorAll(".buddyc .cover__new")].every((n) => getComputedStyle(n).display !== "none"));
    const all = await p.evaluate(() => [...document.querySelectorAll(".buddyc__opt")].map((o) => /[\w-]+\.webp/.exec(getComputedStyle(o.querySelector(".cover__new")).backgroundImage)[0]));
    assert.equal(new Set(all).size, 15, "fifteen different buddies");
    await p.click('.buddyc__opt[data-buddy="hero-spin"]');
    assert.equal((await shows(p, ".buddy__face")).file, "bud-blue.webp", "the one he taps is the one on his screen");

    // in a game: hello, arms up for a right answer, down for the next question
    await p.evaluate(() => { location.hash = "#first-sound"; });
    await p.waitForSelector("#screen-first-sound .game__mascot");
    const M = "#screen-first-sound .game__mascot";
    assert.deepEqual([(await shows(p, M)).file, (await shows(p, M)).k], ["bud-blue.webp", 0]);
    await p.evaluate(() => { window.JoshFramework.pace = 4; document.querySelector("#screen-first-sound .choice:not([data-correct])").click(); });
    assert.equal((await shows(p, M)).k, 0, "a wrong tap is not a cheer");
    await p.evaluate(() => document.querySelector("#screen-first-sound [data-correct]").click());
    assert.equal((await shows(p, M)).k, 1, "a right answer: his arms go up");
    await p.evaluate(() => { window.JoshFramework.pace = 1; });
    await p.waitForSelector("#screen-first-sound [data-correct]");
    assert.equal((await shows(p, M)).k, 0, "the next question: his arms are down");
    // the party: he jumps in cheering, and there is only ever one of him
    await p.evaluate(async () => {
      window.JoshFramework.pace = 0.02;
      const s = document.getElementById("screen-first-sound");
      for (let i = 0; i < 400 && !s.dataset.won; i++) { const t = s.querySelector("[data-correct]"); if (t) t.click(); await new Promise((ok) => setTimeout(ok, 5)); }
    });
    // he JUMPS in: once he has landed (a look in the first instant finds him tiny)
    await p.waitForFunction(() => { const e = document.querySelector("#screen-first-sound .win-hero .cover__new"); return e && e.getBoundingClientRect().width >= 150; }, null, { timeout: 1600, polling: 30 }).catch(() => { /* the size is asserted below */ });
    const pop = await shows(p, "#screen-first-sound .win-hero");
    assert.deepEqual([pop.file, pop.k, pop.on], ["bud-blue.webp", 1, true], "he cheers at the party");
    assert.ok(pop.w >= 150, "and he is big: " + pop.w);
    assert.equal((await shows(p, M)).seen, false, "the one beside the board is the one who jumped in");
    await p.waitForFunction(() => !document.querySelector("#screen-first-sound .win-hero"));
    assert.deepEqual([(await shows(p, M)).seen, (await shows(p, M)).k], [true, 1], "then he is back beside the board, still cheering");

    // his friends' portraits, where a game shows who is who
    await p.evaluate(() => { location.hash = "#world-hello"; });
    await p.waitForFunction(() => { const n = [...document.querySelectorAll("#screen-world-hello .cover__new")]; return n.length === 5 && n.every((x) => getComputedStyle(x).display !== "none"); });
    const faces = await p.evaluate(() => [...document.querySelectorAll("#screen-world-hello .cover")].map((x) => [x.dataset.cover, Math.round(x.getBoundingClientRect().width), Math.round(x.getBoundingClientRect().height)]));
    for (const [k, w, h] of faces) assert.ok(k === "2" && w >= 60 && w === h, "a portrait, square and big: " + [k, w, h]);
    assert.equal(await p.evaluate(() => document.querySelectorAll(".cover .cover").length), 0, "never a picture inside a picture");
  } finally { await c.close(); }

  const { c: c2, p: q } = await open();
  try {
    await c2.route(/assets\/toys\//, (r) => r.abort());
    await q.goto(baseURL + "#home");
    await q.waitForTimeout(400);
    const d = await q.evaluate(() => { const o = document.querySelector(".buddy__face .cover__old"), r = o.querySelector("svg").getBoundingClientRect(); return [getComputedStyle(o).display !== "none", r.width >= 90, r.height >= 90]; });
    assert.deepEqual(d, [true, true, true], "no picture: his drawing, as big");
  } finally { await c2.close(); }
});

test("🧸 a crowd: the hero he hunts, the pup he counts, the friend with that many blocks and the part that is gone are the ones in the PICTURES", async () => {
  const { c, p } = await open();
  // the picture (its place on its sheet) in every cover under `sel`, once the sheet is really up
  const ks = (sel) => p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => { const v = e.querySelector(".cover") || e; return getComputedStyle(v.querySelector(".cover__new")).display === "none" ? -1 : Number(v.dataset.cover); }), sel);
  const up = (id) => p.waitForFunction((x) => document.documentElement.classList.contains("covers-" + x), id);
  // play a game round by round: `look()` checks what is on the screen, then its right answers are tapped
  const rounds = async (id, look) => {
    await go(p, id);
    for (let k = 0; k < 40; k++) {
      await p.waitForFunction((g) => { const s = document.getElementById("screen-" + g); return s.dataset.won || s.querySelector("[data-correct]"); }, id);
      if (await p.evaluate((g) => !!document.getElementById("screen-" + g).dataset.won, id)) return k;
      await look("#screen-" + id + " ");
      await p.evaluate((g) => { const s = document.getElementById("screen-" + g), n = s.querySelectorAll("[data-correct]").length; for (let i = 0; i < n; i++) { const t = s.querySelector("[data-correct]"); if (t) t.click(); } }, id);
    }
    assert.fail(id + " never ended");
  };
  try {
    await p.goto(baseURL + "#home");
    await p.evaluate(() => { window.JoshFramework.pace = 0.05; window.JoshEffects.confetti = () => {}; });
    let n = await rounds("find-hero", async (s) => {
      await up("heroes");
      const want = (await ks(s + ".find__targetArt"))[0], right = await ks(s + ".find__cell[data-correct]"), other = await ks(s + ".find__cell:not([data-correct])");
      assert.ok(want >= 0 && right.length >= 2 && right.every((k) => k === want), "every one he must find looks like the one shown: " + [want, right]);
      assert.ok(other.length && other.every((k) => k >= 0 && k !== want), "and nobody else does: " + other);
    });
    assert.ok(n >= 3);
    const seen = new Set();
    for (let g = 0; g < 3; g++) {
      if (g) await p.evaluate(() => document.querySelector("#screen-rescue .game__again").click());
      await rounds("rescue", async (s) => {
        await up("pack");
        const want = (await ks(s + ".find__targetArt"))[0], dogs = await ks(s + ".find__dot"), name = await p.locator(s + ".find__targetLabel").textContent();
        assert.equal(want, await p.evaluate((x) => window.JoshContent.PUPS.findIndex((q) => q.name === x), name), name + " looks like " + name);
        assert.equal(dogs.filter((k) => k === want).length, Number(await p.locator(s + "[data-correct]").textContent()), "as many as the right answer says");
        seen.add(want);
      });
    }
    assert.ok(seen.size >= 4, "fixture: several different pups were asked for");
    await rounds("number-match", async (s) => {
      await up("numpals");
      const want = Number(await p.locator(s + ".nm__num").textContent());
      assert.deepEqual(await ks(s + ".nm__group[data-correct]"), [want - 1], "the friend with " + want + " blocks");
      assert.ok((await ks(s + ".nm__group:not([data-correct])")).every((k) => k >= 0 && k !== want - 1));
    });
    await rounds("add-up", async (s) => {
      const two = await ks(s + ".add__group"), pile = await ks(s + ".add__pile");
      if (two.length === 2) assert.equal(two[0] + two[1] + 2, Number(await p.locator(s + ".choices [data-correct]").textContent()), "the two friends really make the answer: " + two);
      else assert.equal(pile.length, 1, "and then they are one friend");
    });
    await rounds("who-is-it", async (s) => {
      const clue = await p.locator(s + ".wi__clue").first().textContent();
      assert.deepEqual(await ks(s + ".wi__card[data-correct]"), [{ "🔴": 0, "🔵": 2, "🟢": 3 }[clue]], "the one he picks wears the clue's color " + clue);
    });
    // Grow!: one more block with every tap, in front of the ten he will be
    await go(p, "grow");
    assert.deepEqual(await ks("#screen-grow .grow__ghost"), [9]);
    for (let k = 0; k < 10; k++) {
      assert.deepEqual(await ks("#screen-grow .grow__stage"), [k], k + 1 + " blocks");
      if (k < 9) await p.evaluate(() => document.querySelector("#screen-grow .grow__stage").click());
    }
    const G = await p.evaluate(() => ["ghost", "stage"].map((x) => { const r = document.querySelector("#screen-grow .grow__" + x + " .cover").getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
    assert.deepEqual(G[0], G[1], "he stands exactly where the ten stood");
    // What's Missing?: all twelve gaps, each its own picture, and whole again when he finds it
    const gaps = new Set();
    for (let g = 0; g < 14 && gaps.size < 12; g++) {
      if (g) await p.evaluate(() => { const b = document.querySelector("#screen-whats-missing .game__again"); if (document.getElementById("screen-whats-missing").dataset.won) b.click(); });
      await rounds("whats-missing", async (s) => {
        const r = await p.evaluate((q) => {
          const S = window.JoshContent.FIXABLE_SCENES, say = document.querySelector(q + ".game__promptText").textContent, at = S.findIndex((x) => say.includes(x.label));
          const b = document.querySelector(q + "[data-correct]"), f = () => Number(document.querySelector(q + ".miss__pic .pic").dataset.frame), before = f();
          const part = S[at].parts.findIndex((x) => x.label === b.getAttribute("aria-label"));
          b.click();
          return { before, want: at * 4 + 1 + part, after: f(), whole: at * 4 };
        }, s);
        assert.equal(r.before, r.want, "the part that is gone is the part he is asked for");
        assert.equal(r.after, r.whole, "and it is there again");
        gaps.add(r.before);
        await p.waitForFunction((q) => document.querySelector(q + "[data-correct]") || document.querySelector(q.trim()).dataset.won, s);
      });
    }
    assert.ok(gaps.size >= 9, "fixture: most of the twelve gaps came up (" + gaps.size + ")");
    // the two countdowns: on the pad, lit on the last number, and away
    for (const [id, sel] of [["count-down", ".cd__rocket"], ["team-rocket", ".rocket-art"]]) {
      await go(p, id);
      const f = [];
      for (let k = 0; k < 6; k++) {
        f.push(await frame(p, "#screen-" + id + " " + sel));
        if (f[f.length - 1] === 2) break;
        await p.evaluate((g) => { const t = document.querySelector("#screen-" + g + " [data-correct]"); window.JoshFramework.pace = 4; if (t) t.click(); }, id);
      }
      await p.evaluate(() => { window.JoshFramework.pace = 0.05; });
      assert.deepEqual(f, [0, 0, 0, 0, 1, 2], id + ": waiting, lit, away");
    }
  } finally { await c.close(); }
});

test("🧸 no page errors the whole way through", () => { assert.deepEqual(pageErrors, []); });
