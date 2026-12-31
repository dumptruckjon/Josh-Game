// 🧸 The toys in Josh's games, played in a real browser at his iPhone 17 Pro's
// size with REAL taps (PLAN_TOYS.md). What is checked is what he SEES: which
// frame is on the screen, that the picture changed, that nothing hops about or
// lands on anything else — and that a game still works the day a picture never
// arrives. (toys-logic.test.js holds the files.)

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser, decodePng, BOARD_MIDTURN, rewriteServed, fingers } = require("./helpers");

let server, browser, context, page, baseURL;
const pageErrors = [];
const PHONE = { width: 402, height: 874 };
const INSET = { top: 62, bottom: 34 };

// His phone's Dynamic Island and home bar, through the page's own CSS.
async function insets(ctx) {
  await rewriteServed(ctx, (u) => /\.(css|html)$|\/$/.test(u.pathname), (t) => t.replace(/env\(safe-area-inset-top(, *0px)?\)/g, INSET.top + "px").replace(/env\(safe-area-inset-bottom(, *0px)?\)/g, INSET.bottom + "px"));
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
// Start this game with THIS question. The maker gives it for as long as the game
// is dealing: a game draws again when he has had a question already, so a maker
// that hands it out once and then goes back to random is only right the first time.
const dealt = (p, id, maker, q) => p.evaluate(([id, maker, q]) => {
  const L = window.JoshLogic, was = L[maker];
  L[maker] = (actors) => ({ ...q, actor: actors.find((a) => a.name === q.who) });
  try { document.getElementById("screen-" + id).__start(); } finally { L[maker] = was; }
}, [id, maker, q]);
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

test("🐾 Hi, Animals!: the one he taps is the one that waves and is named, then the next one comes; a tap while it waves brings the next at once", async () => {
  await go(page, "animals");
  await ready(page);
  const Q = "#screen-animals ", now_ = () => page.evaluate((q) => { const c = document.querySelector(q + ".animal-card"); return { f: Number(c.querySelector(".pic").dataset.frame), name: c.querySelector(".animal__name").textContent, label: c.getAttribute("aria-label") }; }, Q);
  const NAMES = await page.evaluate(() => window.JoshContent.ANIMALS.map((a) => a.name)), HI = await page.evaluate(() => window.JoshContent.ANIMALS.map((a) => a.hi));
  await said(page);
  const a = await now_();
  assert.equal(a.f % 2, 0, "it looks at him");
  assert.equal(a.name, NAMES[a.f / 2], "and wears its own name"); assert.equal(a.label, a.name);
  // big, all on the screen, and nothing of it under its name
  const pic = await box(page, Q + ".pic"), plate = await box(page, Q + ".animal__name");
  assert.ok(pic.h > 280, "the animal is big (" + Math.round(pic.h) + "px)");
  assert.ok(plate.y > pic.y + pic.h * 0.9 && plate.b < PHONE.height - INSET.bottom, "its name is at its feet, on the screen");
  await tap(page, Q + ".animal-card");
  let b = await now_();
  assert.deepEqual([b.f, b.name], [a.f + 1, a.name], "THIS one waves: it is not swapped for another");
  const lines = []; // (the animal itself first — tests/sounds.test.js — and then the words)
  await settles(async () => { lines.push(...await said(page)); return lines.includes("Hi, " + a.name + "! " + HI[a.f / 2]); }, true, "and it says hi in its own way");
  await page.waitForFunction(([q, f]) => Number(document.querySelector(q + ".pic").dataset.frame) !== f, [Q, b.f], { timeout: 4000 });
  const c = await now_();
  assert.equal(c.f % 2, 0, "the next one comes and looks at him"); assert.notEqual(c.name, a.name, "and it is somebody else");
  // two quick hellos: each is answered, by two different animals
  await tap(page, Q + ".animal-card"); await tap(page, Q + ".animal-card");
  const d = await now_();
  assert.equal(d.f % 2, 1, "the second tap is answered by a wave"); assert.notEqual(d.name, c.name, "from the next one");
  await page.waitForTimeout(1250); // the first wave's end is long past, the second one's is not
  assert.equal((await now_()).name, d.name, "the first one's ending never cut the second short");
  await tap(page, Q + ".animal-card");
  await page.waitForFunction(() => document.getElementById("screen-animals").dataset.won, null, { timeout: 4000 });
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
      // (it takes a moment to grow: measured when it has stopped, however slow the machine)
      let w = 0;
      for (let t = 0; t < 40; t++) { await page.waitForTimeout(110); const was = w; w = (await box(page, ".balloon__art")).w; if (t > 1 && w === was && w > last + 8) break; }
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
    // (his mouth is open for a fifth of a second: written down from before the tap, not looked for after it)
    for (let k = 0; k < n; k++) {
      await page.evaluate(() => { const el = document.querySelector(".feed__eater .pic"); window.__bites = []; if (window.__mo) window.__mo.disconnect(); window.__mo = new MutationObserver(() => window.__bites.push(Number(el.dataset.frame))); window.__mo.observe(el, { attributes: true, attributeFilter: ["data-frame"] }); });
      await page.locator(S("count-feed") + " .feed__snack[data-correct]").first().tap();
      await settles(() => page.evaluate((f) => window.__bites.includes(f), who * 3 + 1), true, "wide open");
    }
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
    ["plant-care", ".plant__pot", 240], ["buddy-bounce", ".bounce__stage", 300], ["count-feed", ".feed__eater", 220], ["animals", ".animal__pic", 220]];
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
    "town:kitchen/pizza", "town:mail/pets", "town:train/first", "town:garden/plant", "town:band/drum", "town:shapes/house", "fireworks"];
  const places = [];
  for (const id of ids) {
    const town = /^town:(\w+)\/(\w+)/.exec(id);
    if (town) { await page.evaluate(([, w, l]) => window.__TOWN.start(w, l, { seed: 3 }), town); await page.locator("#screen-town-play").waitFor({ state: "visible" }); }
    else await go(page, id);
    if (id === "fireworks") await page.waitForFunction(() => { const i = document.querySelector("#screen-fireworks .place__pic"); return i && i.complete && i.naturalWidth; }); // a sky and nothing in it
    else await ready(page);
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
  assert.equal(runs, 20);
  assert.deepEqual(places.sort(), await page.evaluate(() => { const R = Object.values(window.JoshToys.ROOMS); return window.JoshToys.PLACES.filter((p) => !R.includes(p) && p !== "gametable" && p !== "bedroom" && p !== "fort").sort(); }), "every place a game asks for by name was read over (the shelves' rooms, Game Night's table and Word Cards' bedroom and Fort Josh's castle have their own tests)");
  await own.close();
});

// Every word written straight on a page's scene, and how well it reads there. The
// page has no colour to be asked for (a room is a picture), so this hides the ink
// and reads what is behind it. A word on a plain card is the card's; a number in a
// drawing (a clock, a board's squares) is the drawing's; a word on a card that is
// itself one of these pictures (a door, a pot) is read like one on the scene.
const wordsOnScene = async (p, id, cards, tries = 3) => { // `cards`: the words on plain cards and buttons too
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (q) => 0.2126 * lin(q[0]) + 0.7152 * lin(q[1]) + 0.0722 * lin(q[2]);
  const seen = await p.evaluate(async ([id, cards]) => {
    const root = id[0] === "#" ? id : "#screen-" + id, s = document.querySelector(root); // (Word Cards' screens have ids of their own)
    await Promise.all([...s.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const out = [], walk = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), alpha = (c) => { const m = (c.match(/[\d.]+/g) || []).map(Number); return m.length === 3 ? 1 : m[3]; };
    const pics = [...s.querySelectorAll(".game__stage .pic")].map((e) => e.getBoundingClientRect());
    while (walk.nextNode()) {
      const t = walk.currentNode, e = t.parentElement;
      if (!/[\p{L}\p{Nd}?]/u.test(t.data) || /\u20E3/.test(t.data) /* 1️⃣ is a picture */ || !e.getClientRects().length || e.ownerSVGElement || getComputedStyle(e).visibility !== "visible" || e.closest("[disabled], [aria-disabled=true]")) continue;
      const r = document.createRange(); r.selectNodeContents(t);
      const b = r.getBoundingClientRect(), c = getComputedStyle(e);
      if (e.getBoundingClientRect().width <= 2) continue; // a name kept for a screen reader, in a 1px box
      if (b.width < 2 || b.top < 0 || b.left < 0 || b.right > innerWidth || b.bottom > innerHeight) continue;
      let fades = 1, solid = false;
      for (let q = e; q; q = q.parentElement) fades *= +getComputedStyle(q).opacity;
      for (let q = e; q && q !== s; q = q.parentElement) { const k = getComputedStyle(q); if (/assets\/toys\/|blob:/.test(k.backgroundImage)) break; if (alpha(k.backgroundColor) > 0.95 || k.backgroundImage !== "none") { solid = true; break; } }
      const onPic = e.closest(".game__stage") && pics.some((q) => q.left <= b.left + b.width / 2 && q.right >= b.left + b.width / 2 && q.top <= b.top + b.height / 2 && q.bottom >= b.top + b.height / 2);
      if (fades > 0.9 && (cards || !solid) && !onPic) out.push({ at: [b.left, b.top], w: t.data.trim().slice(0, 24), cls: e.getAttribute("class"), lines: [...r.getClientRects()].filter((q) => q.width > 1).map((q) => ({ x: q.left, y: q.top, r: q.right, b: q.bottom })), ink: c.color.match(/[\d.]+/g).slice(0, 3).map(Number), px: parseFloat(c.fontSize), fat: +c.fontWeight >= 700 });
    }
    const st = document.createElement("style"); st.id = "noink"; st.textContent = root + " * { color: transparent !important; text-shadow: none !important; }"; document.head.append(st);
    return { words: out, places: [...s.querySelectorAll(".place")].map((e) => e.dataset.place) };
  }, [id, !!cards]);
  const png = decodePng(await p.screenshot());
  // (a finished board makes room for the party a moment later: read again what moved between the two looks)
  const still = await p.evaluate((root) => {
    document.getElementById("noink").remove();
    const s = document.querySelector(root), w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), at = [];
    while (w.nextNode()) { const e = w.currentNode.parentElement; if (e.getClientRects().length) { const r = document.createRange(); r.selectNodeContents(w.currentNode); const b = r.getBoundingClientRect(); at.push(Math.round(b.left) + "," + Math.round(b.top)); } }
    return at;
  }, id[0] === "#" ? id : "#screen-" + id);
  if (tries > 0 && seen.words.some((t) => !still.includes(Math.round(t.at[0]) + "," + Math.round(t.at[1])))) { await p.waitForTimeout(400); return wordsOnScene(p, id, cards, tries - 1); }
  const bad = [];
  for (const t of seen.words) {
    const ink = lum(t.ink);
    let worst = 99;
    // line by line (one box round a title on two lines also holds what stands beside its shorter one),
    // and the letters, not the empty line above and below them (a door's dots reach up into its number's)
    for (const q of t.lines) for (let hi = q.b - q.y, y = Math.floor(q.y + hi * 0.14); y < q.b - hi * 0.2; y += 2) for (let x = Math.floor(q.x); x < q.r; x += 2) { const l = lum(png.px(x, y)); worst = Math.min(worst, (Math.max(l, ink) + 0.05) / (Math.min(l, ink) + 0.05)); }
    const bar = t.px >= 24 || (t.px >= 18.66 && t.fat) ? 3 : 4.5;
    if (worst < bar) bad.push(id + " ." + t.cls + " “" + t.w + "” reads at " + worst.toFixed(2) + ":1, under " + bar);
  }
  return { places: seen.places, bad, runs: seen.words.length };
};

test("🏰 every word on the fort's home reads over the castle behind it, from the top of the page to the bottom", async () => {
  for (const [w, h, font] of [[402, 874, ""], [402, 874, "DejaVu Sans"], [320, 568, ""]]) {
    const { c, p } = await open({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    await p.goto(baseURL, { waitUntil: "load" });
    // half way through, with stars to spend and a battle left standing: every line it can show
    await p.evaluate(() => { const s = {}; for (let i = 1; i <= 14; i++) s[i] = 1 + i % 3; localStorage.setItem("jon-td-save-v1", JSON.stringify({ v: 1, stars: { casual: {}, normal: s, heroic: {} }, difficulty: "normal" })); });
    await p.reload({ waitUntil: "load" });
    if (font) await p.addStyleTag({ content: `* { font-family: "${font}" !important; }` });
    await p.evaluate(() => { window.__TD.newGame(2, { seed: 7 }); window.__TD.script([["call"], ["untilPhase", "build", 400000]]); location.hash = "#td-play"; });
    await p.waitForTimeout(200);
    await p.evaluate(() => { location.hash = "#td-home"; });
    await p.locator("#screen-td-home .td-resume").waitFor({ state: "visible" });
    await p.waitForFunction(() => { const i = document.querySelector("#screen-td-home .place__pic"); return i && i.complete && i.naturalWidth; });
    let runs = 0;
    const end = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; ; y = Math.min(end, y + h * 0.8)) {
      await p.evaluate((q) => window.scrollTo(0, q), y);
      await p.waitForTimeout(60);
      const r = await wordsOnScene(p, "td-home");
      assert.deepEqual(r.places, ["fort"], "fixture: his castle stands behind it");
      assert.deepEqual(r.bad, [], `${w}x${h} ${font} at ${Math.round(y)}`);
      runs += r.runs;
      if (y >= end) break;
    }
    assert.ok(runs >= 1, "fixture: its title stands straight on the picture (every other line has a card or a dark paper of its own)");
    await c.close();
  }
});

test("🧸 EVERY game stands somewhere: its own scene or its shelf's room, and every word it writes there can be read, as painted", async () => {
  // Josh's 220 and 华丽's 40, from the registry. A room has books and blocks in it,
  // so a word drawn straight on it can lose a letter.
  const walkers = await Promise.all([0, 1, 2].map(() => open({ reducedMotion: "reduce" })));
  try {
    await Promise.all(walkers.map(({ p }) => p.goto(baseURL, { waitUntil: "load" })));
    const { list, rooms } = await walkers[0].p.evaluate(() => ({ list: window.JoshGames.map((g) => ({ id: g.id, shelf: g.hl ? "hl" : g.cat })), rooms: window.JoshToys.ROOMS }));
    const all = list.length, bad = [], used = new Set(), own = new Set();
    let runs = 0;
    await Promise.all(walkers.map(async ({ p }) => {
      while (list.length && bad.length < 12) { // twelve say what is wrong; two hundred only say it slowly
        const g = list.shift();
        await go(p, g.id);
        await p.waitForFunction((id) => document.getElementById("screen-" + id).classList.contains("game--place"), g.id, { timeout: 8000 }).catch(() => bad.push(g.id + " stands nowhere"));
        const seen = await wordsOnScene(p, g.id);
        if (seen.places.length !== 1) bad.push(g.id + " has " + seen.places.length + " scenes");
        else if (seen.places[0] === rooms[g.shelf]) used.add(g.shelf);
        else if (Object.values(rooms).includes(seen.places[0])) bad.push(g.id + " (" + g.shelf + ") stands in the wrong room: " + seen.places[0]);
        else own.add(g.id);
        runs += seen.runs;
        bad.push(...seen.bad);
      }
    }));
    assert.deepEqual(bad, []);
    assert.ok(all >= 260 && runs >= all * 1.5, `fixture: ${all} games, ${runs} pieces of writing`);
    assert.deepEqual([...used].sort(), Object.keys(rooms).sort(), "every shelf's room has games in it");
    assert.ok(own.size >= 18, "and the games with a scene of their own still have it: " + own.size);
    // the menus stand in the same rooms as their games
    const { p } = walkers[0];
    for (const [hash, room] of [["cat-numbers", rooms.numbers], ["cat-world", rooms.world], ["hl-home", rooms.hl]]) {
      await go(p, hash);
      await p.waitForFunction(([h, r]) => { const e = document.querySelector("#screen-" + h + " > .place"); return e && e.dataset.place === r && e.querySelector("img"); }, [hash, room]);
    }
  } finally { for (const { c } of walkers) await c.close(); }
});

test("🎲 Game Night lies on a real table, every box of it, and every word on it can be read, as painted; ✨ and a new world's doors stand where its games are played", async () => {
  const walkers = await Promise.all([0, 1, 2].map(() => open({ reducedMotion: "reduce" })));
  try {
    await Promise.all(walkers.map(({ p }) => p.goto(baseURL, { waitUntil: "load" })));
    const p0 = walkers[0].p, bad = [];
    let runs = 0;
    const read = async (p, id, place, what) => {
      await p.waitForFunction((k) => document.getElementById("screen-" + k).classList.contains("game--place"), id, { timeout: 8000 }).catch(() => bad.push(what + " stands nowhere"));
      const v = await wordsOnScene(p, id);
      runs += v.runs;
      if (v.places.join() !== place) bad.push(what + " stands in " + (v.places.join() || "nothing") + ", not " + place);
      bad.push(...v.bad.map((t) => what + ": " + t));
    };
    // every box as it opens and nine turns in, and the moments in the middle of a turn
    const jobs = (await p0.evaluate(() => window.BoardData.BOXES.map((b) => b.id))).flatMap((id) => [[id, 0], [id, 9]]).concat(BOARD_MIDTURN.map(([id, go]) => [id, go.toString()]));
    const boxes = jobs.length;
    await Promise.all(walkers.map(async ({ p }) => {
      while (jobs.length && bad.length < 12) {
        const [id, how] = jobs.shift();
        const live = await p.evaluate(([id, how]) => {
          location.hash = "#board-home";
          window.__BOARD.reset({ introSeen: true });
          const L = window.BoardLogic, st = L.create({ board: window.BoardData.box(id).board, seats: [{ who: "josh" }, { who: "river" }], seed: 11, first: 0, birds: false, fox: false });
          if (typeof how === "string") (0, eval)("(" + how + ")")(L, st);
          else for (let k = 0; k < how && st.phase !== "done"; k++) L.autoTurn(st);
          if (st.phase === "done") return false; // the party is over all of it
          window.__BOARD.load(id, L.snapshot(st));
          return true;
        }, [id, how]);
        if (!live) continue;
        await p.evaluate(() => { location.hash = "#board-play"; });
        await p.locator("#screen-board-play").waitFor({ state: "visible" });
        await p.waitForTimeout(400); // the cards are down
        await read(p, "board-play", "gametable", id + (how ? " (" + (typeof how === "string" ? "mid-turn" : how + " turns in") + ")" : ""));
      }
    }));
    assert.deepEqual(bad, []);
    assert.ok(boxes >= 100 && runs > 140, "fixture: " + boxes + " boards, " + runs + " words on the table, the doors and the pots");
    for (const [h, id] of [["board-home", "board-home"], ["board-who-moon", "board-who"], ["board-pick-moon-here", "board-pick"], ["board-night", "board-who"]]) {
      await p0.evaluate((k) => { location.hash = "#" + k; }, h);
      await p0.locator("#screen-" + id).waitFor({ state: "visible" });
      await read(p0, id, "gametable", h);
    }
    const worlds = await p0.evaluate(() => window.__TOWN.worlds().map((w) => [w.id, w.levels[0]]));
    assert.equal(worlds.length, 8);
    for (const [w, l] of worlds) {
      await p0.evaluate(([w, l]) => window.__TOWN.start(w, l, { seed: 3 }), [w, l]);
      await p0.waitForFunction(() => document.querySelector("#screen-town-play > .place img"));
      const place = await p0.evaluate(() => document.querySelector("#screen-town-play > .place").dataset.place);
      await p0.evaluate((k) => { location.hash = "#town-" + k; }, w);
      await p0.locator("#screen-town-" + w).waitFor({ state: "visible" });
      await read(p0, "town-" + w, place, "town-" + w);
    }
    assert.deepEqual(bad, []);
  } finally { for (const { c } of walkers) await c.close(); }
});

test("🎲 the pictures on the boards say what the game says: the snowman's parts, the mice and the cheese, the cookies, the dug sand and the shut doors; and nobody who plays is an emoji", async () => {
  const { c, p } = await open({ reducedMotion: "reduce" });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    // a game N turns in, on screen, with every cover's sheet here
    const board = async (id, turns, seed) => {
      await p.evaluate(([id, turns, seed]) => {
        location.hash = "#board-home";
        window.__BOARD.reset({ introSeen: true });
        const L = window.BoardLogic, st = L.create({ board: window.BoardData.box(id).board, seats: [{ who: "josh" }, { who: "grandma" }], seed, first: 0, birds: false, fox: false });
        for (let k = 0; k < turns; k++) L.autoTurn(st);
        window.__BOARD.load(id, L.snapshot(st));
        location.hash = "#board-play";
      }, [id, turns, seed]);
      await p.locator("#screen-board-play").waitFor({ state: "visible" });
      await p.waitForFunction(() => { const n = [...document.querySelectorAll("#screen-board-play .cover__new")].filter((x) => x.parentElement.getClientRects().length); return n.length && n.every((x) => getComputedStyle(x).display !== "none"); });
      return p.evaluate(() => window.__BOARD.state());
    };
    const S = "#screen-board-play ";
    const ks = (sel) => p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => Number(e.dataset.cover)), S + sel);
    const parts = new Set();
    for (const [turns, seed] of [[2, 11], [8, 11], [14, 4], [22, 4]]) {
      const st = await board("snowman", turns, seed);
      if (st.phase === "done") continue;
      const men = await p.evaluate((q) => [...document.querySelectorAll(q)].map((m) => ({ svg: getComputedStyle(m.querySelector("svg")).display, pics: [...m.querySelectorAll(".bn-sm")].map((e) => { const r = e.getBoundingClientRect(), b = m.getBoundingClientRect(); return [Number(e.dataset.cover), Math.abs(r.x - b.x) < 1 && Math.abs(r.width - b.width) < 1]; }) })), S + ".bn-smen");
      assert.equal(men.length, 2);
      men.forEach((m, i) => {
        assert.deepEqual(m.pics.map((x) => x[0]).sort(), [0, ...st.parts[i]].sort(), "the snow and exactly the parts he has: " + JSON.stringify(st.parts[i]));
        assert.ok(m.pics.every((x) => x[1]), "every part a layer of the same picture");
        assert.equal(m.svg, "none", "and the old drawing gone from under it");
        st.parts[i].forEach((k) => parts.add(k));
      });
    }
    assert.ok(parts.size >= 5, "fixture: " + [...parts]);
    let st = await board("maze", 2, 3);
    assert.deepEqual(await ks(".bn-mouse:not(.bn-mouse--mini) .cover"), await p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => (e.classList.contains("bn-mouse--1") ? 3 : 2)), S + ".bn-mouse:not(.bn-mouse--mini)"), "a grey mouse in red for the first, a brown one in blue for the second");
    assert.equal((await ks(".bn-mouse:not(.bn-mouse--mini) .cover")).length, 2);
    assert.deepEqual(await ks(".bn-maze__cheese .cover"), [1]);
    assert.deepEqual([...new Set(await ks(".bn-maze__pot .cover"))], [0]);
    assert.equal((await ks(".bn-maze__pot .cover")).length, st.pots.length);
    st = await board("cookies", 1, 3);
    const jar = (await ks(".bn-cookie .cover")).sort(), left = await p.evaluate((q) => Number(document.querySelector(q).textContent), S + ".bn-jar__n");
    assert.deepEqual(jar, [...Array(left - 1).fill(0), 1], "as many cookies as the lid says, and one of them golden");
    const tiles = (sel) => p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => { const c = getComputedStyle(e); return /gntiles/.test(c.backgroundImage) ? Math.round(parseFloat(c.backgroundPosition) / 20) : -1; }), S + sel);
    st = await board("dig", 3, 5);
    const dug = await p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => e.classList.contains("bn-sand--dug")), S + ".bn-sand:not(.bn-sand--gem)");
    assert.ok(dug.includes(true) && dug.includes(false), "fixture: some dug, some not");
    assert.deepEqual(await tiles(".bn-sand:not(.bn-sand--gem)"), dug.map((d) => (d ? 1 : 0)), "a hole where he dug, smooth sand where he did not");
    st = await board("doors", 6, 5);
    const shut = await p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => e.classList.contains("bn-door--shut")), S + ".bn-door");
    assert.ok(shut.includes(true) && shut.includes(false), "fixture: some shut, some open");
    assert.deepEqual(await tiles(".bn-door"), shut.map((d) => (d ? 4 : 3)), "a wooden door where it is shut");
    await board("pairs", 0, 5);
    assert.deepEqual([...new Set(await tiles("button.bn-pc:not(.bn-pc--up)"))], [2], "face down: the back of a card");
    // who is playing: everybody has a face of their own
    await p.evaluate(() => { location.hash = "#board-pick-moon-here"; });
    await p.locator("#screen-board-pick").waitFor({ state: "visible" });
    const faces = await p.evaluate(() => [...document.querySelectorAll(".bn-person")].map((b) => { const c = b.querySelector(".cover"); return [b.dataset.who, c && /cover--([\w-]+)/.exec(c.className)[1], c && Number(c.dataset.cover)]; }));
    assert.deepEqual(faces, [["river", "bud-river", 2], ["raegar", "bud-raegar", 2], ["viraj", "bud-viraj", 2], ["asher", "bud-asher", 2], ["mom", "family", 0], ["dad", "family", 1], ["grandma", "family", 2]]);
  } finally { await c.close(); }
});

test("🧸 what he has to COUNT or look through lies on a plain mat, never on the trees and the books", async () => {
  // A room is busy at its edges, and these games ask about the little pictures on
  // it. Their pictures are hidden and what is left behind them must be one colour.
  const { c, p } = await open({ reducedMotion: "reduce" });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = (q) => 0.2126 * lin(q[0]) + 0.7152 * lin(q[1]) + 0.0722 * lin(q[2]);
    const spread = async (id, sel, bare) => {
      await go(p, id);
      await p.waitForFunction((q) => document.querySelector("#screen-" + q + " .place__pic"), id);
      const q = "#screen-" + id + " " + sel;
      await p.waitForSelector(q);
      const st = await p.addStyleTag({ content: q + " > * { visibility: hidden !important; }" + (bare ? q + " { background: none !important; box-shadow: none !important; }" : "") });
      const b = await box(p, q), png = decodePng(await p.screenshot({ clip: { x: b.x, y: b.y, width: b.w, height: b.h } }));
      await st.evaluate((e) => e.remove());
      let lo = 9, hi = 0;
      const m = Math.min(10, Math.floor(png.h / 3)); // inside its round corners
      for (let y = m; y < png.h - m; y += 3) for (let x = m; x < png.w - m; x += 3) { const l = lum(png.px(x, y)); lo = Math.min(lo, l); hi = Math.max(hi, l); }
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const [id, sel] of [["find-count", ".find__field"], ["rescue", ".find__field"], ["take-away", ".take__scene"], ["about-five", ".af__scene"], ["who-hid", ".wh__row"], ["category-count", ".catcount__scene"], ["drum-parts", ".drum__dots"]]) {
      const v = await spread(id, sel);
      assert.ok(v < 1.35, id + ": what is behind the pictures varies " + v.toFixed(2) + ":1");
    }
    // the measure can see the trees: without its mat the same field is far from one colour
    assert.ok((await spread("find-count", ".find__field", true)) > 1.8, "fixture: the woods show without the mat");
  } finally { await c.close(); }
});

test("🧸 the day a picture never comes, today's drawings play the whole game; and one that comes late takes over", async () => {
  const { c, p } = await open({ serviceWorkers: "block" });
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
    await p.evaluate(() => { window.JoshToys.PATIENCE_MS = 700; });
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
  const { c, p } = await open({ serviceWorkers: "block" });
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
      if (c.closest(".btn-round")) continue; // the bar's own marks have a test of their own
      const n = c.querySelector(".cover__new"), o = c.querySelector(".cover__old"), r = c.getBoundingClientRect(), b = c.closest("button").getBoundingClientRect(), st = getComputedStyle(n);
      const on = st.display !== "none";
      out.push({ on, old: getComputedStyle(o).display !== "none", w: r.width, h: r.height, inside: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1, at: st.backgroundPosition, file: window.JoshToys.sheetOf(st.backgroundImage).replace(/.$/, "$&.webp"), k: Number(c.dataset.cover) });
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
      await p.waitForFunction(([r, k]) => [...document.querySelectorAll(r + " .cover:not(.cover--fill)")].filter((c) => !c.closest(".btn-round")).length === k, [root, want]);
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

test("🧸 every game on every shelf wears its OWN picture, big, inside its tile, put on when the shelf is opened and not before; 🌞 Today's three wear theirs, and 华丽's shelves too", async () => {
  const { c, p } = await open();
  const asked = [];
  p.on("request", (r) => { const m = /assets\/toys\/(tl-[\w-]+)\.webp/.exec(r.url()); if (m) asked.push(m[1]); });
  // every tile on the shelf: whose it is, which square of which sheet it shows, and where that sits
  const shelf = (root, key) => p.evaluate(([sel, by]) => [...document.querySelectorAll(sel + " .tile")].filter((t) => t.getClientRects().length).map((t) => {
    const n = t.querySelector(".cover__new"), o = t.querySelector(".cover__old"), l = t.querySelector(".tile__label"), T = window.JoshToys;
    if (!n) return { id: t.dataset[by] || t.getAttribute("aria-label"), none: true };
    const st = getComputedStyle(n), r = n.getBoundingClientRect(), b = t.getBoundingClientRect(), sheet = window.JoshToys.sheetOf(st.backgroundImage), s = T.SHEETS[sheet];
    const [x, y] = st.backgroundPosition.split(" ").map(parseFloat), rows = Math.ceil(s.n / s.cols);
    const k = Math.round(y / 100 * (rows - 1)) * s.cols + Math.round(x / 100 * (s.cols - 1));
    const rg = document.createRange(); rg.selectNodeContents(l); const q = rg.getBoundingClientRect();
    return { id: t.querySelector(".tile__icon").dataset.pic, go: t.dataset[by], shows: T.TILES[sheet.slice(3)][k], sheet, on: st.display !== "none" && getComputedStyle(o).display === "none", w: r.width, h: r.height,
      inside: r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom, clear: q.left >= r.right - 1 || q.top >= r.bottom - 1 };
  }), [root, key]);
  const check = (got, where, big) => {
    for (const g of got) {
      assert.ok(!g.none, where + ": " + g.id + " has no picture");
      assert.equal(g.shows, g.id, where + ": " + g.id + " shows the picture of " + g.shows);
      assert.ok(g.on, where + ": " + g.id + " shows the picture, not the old mark");
      assert.ok(g.inside && g.clear && g.w >= big && Math.abs(g.w - g.h) < 1, where + ": " + g.id + "'s picture is " + Math.round(g.w) + "x" + Math.round(g.h) + ", inside its tile " + g.inside + ", clear of its name " + g.clear);
    }
  };
  try {
    await p.goto(baseURL + "#home");
    await p.waitForSelector("#screen-home:not([hidden])");
    await p.waitForFunction(() => document.documentElement.classList.contains("covers-tl-bar"));
    assert.deepEqual([...new Set(asked)], ["tl-bar"], "his home asks for no shelf he has not opened");
    const { cats, hl } = await p.evaluate(() => ({ cats: Object.keys(window.JoshToys.ROOMS).filter((k) => k !== "hl"), hl: window.HualiContent.CATEGORIES.map((x) => x.id) }));
    let games = 0;
    for (const k of cats) {
      await p.evaluate((h) => { location.hash = h; }, "#cat-" + k);
      await p.waitForFunction((x) => document.documentElement.classList.contains("covers-tl-" + x), k);
      const got = await shelf("#screen-cat-" + k, "go");
      check(got, k, 72);
      assert.ok(got.every((g) => g.go === g.id && g.sheet === "tl-" + k), k + ": a tile opens the game in its picture");
      games += got.length;
      const name = await p.evaluate((x) => { const n = document.querySelector("#screen-cat-" + x + " .game__title .cover__new"); return n && getComputedStyle(n).display !== "none" && n.getBoundingClientRect().width > 18 && Number(n.parentNode.dataset.cover); }, k);
      const tile = await p.evaluate((x) => Number(document.querySelector('#screen-home [data-cat="' + x + '"] .cover').dataset.cover), k);
      assert.equal(name, tile, k + ": the shelf's name wears the picture its tile on the home does");
    }
    assert.equal(games, await p.evaluate(() => window.JoshGames.filter((g) => !g.hl).length), "every game he has");
    assert.deepEqual([...new Set(asked)].sort(), ["tl-bar"].concat(cats.map((k) => "tl-" + k)).sort(), "one sheet a shelf, and none of 华丽's");
    await p.evaluate(() => { location.hash = "#today"; });
    await p.waitForSelector("#screen-today:not([hidden])");
    const day = await shelf("#screen-today", "today");
    assert.equal(day.length, 3);
    check(day, "today", 120);
    // any game can be one of the three: every name he has, in the font of the machine that
    // checks the site too (wider: it squashed the clock to 147x149 there), beside a square picture
    const long = await p.evaluate(() => {
      const t = document.querySelector("#screen-today .today__tile"), l = t.querySelector(".tile__label"), n = t.querySelector(".cover__new"), was = l.textContent, bad = [];
      let k = 0;
      for (const f of ["", "DejaVu Sans"]) for (const g of window.JoshGames.filter((g) => !g.hl)) {
        l.style.fontFamily = f; l.textContent = g.title; k++;
        const r = n.getBoundingClientRect(), b = t.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(l); const q = rg.getBoundingClientRect();
        if (Math.abs(r.width - r.height) >= 1 || q.left < r.right || q.right > b.right - 6 || q.top < b.top || q.bottom > b.bottom) bad.push(g.id + ": " + Math.round(r.width) + "x" + Math.round(r.height));
      }
      l.style.fontFamily = ""; l.textContent = was;
      return { bad, k };
    });
    assert.ok(long.k >= 400, "every name, in two fonts");
    assert.deepEqual(long.bad, []);
    await p.evaluate(() => { location.hash = "#hl-home"; });
    await p.waitForFunction(() => document.documentElement.classList.contains("covers-tl-huali-home"));
    const hers = await shelf("#screen-hl-home", "cat");
    assert.equal(hers.length, hl.length + 2, "her seven shelves, any game, and her book");
    check(hers, "hl-home", 72);
    let own = 0;
    for (const k of hl) {
      await p.evaluate((h) => { location.hash = h; }, "#hl-cat-" + k);
      await p.waitForFunction(() => document.documentElement.classList.contains("covers-tl-huali"));
      const got = await shelf("#screen-hl-cat-" + k, "go");
      check(got, k, 72);
      assert.ok(got.every((g) => g.go === g.id), k + ": a tile opens the game in its picture");
      own += got.length;
    }
    assert.equal(own, await p.evaluate(() => window.JoshGames.filter((g) => g.hl).length), "every game she has");
  } finally { await c.close(); }
});

test("🧸 every door of Gobble Hole and of Seek & Find wears its OWN picture, big and inside it, clear of its name; a land's sheet waits for its page; and every menu stands in a scene its words can be read on", async () => {
  const { c, p } = await open({ reducedMotion: "reduce" });
  const asked = new Set();
  p.on("request", (r) => { const m = /assets\/toys\/(tl-[\w-]+)\.webp/.exec(r.url()); if (m) asked.add(m[1]); });
  const doors = (sel, pic, name) => p.evaluate(([sel, pic, name]) => [...document.querySelectorAll(sel)].filter((b) => b.getClientRects().length).map((b) => {
    const m = b.querySelector(pic), n = m.querySelector(".cover__new"), T = window.JoshToys;
    if (!n) return { id: m.dataset.pic, none: true };
    const st = getComputedStyle(n), r = n.getBoundingClientRect(), q = b.getBoundingClientRect(), sheet = window.JoshToys.sheetOf(st.backgroundImage), s = T.SHEETS[sheet];
    const [x, y] = st.backgroundPosition.split(" ").map(parseFloat), rows = Math.ceil(s.n / s.cols);
    const k = Math.round(y / 100 * (rows - 1)) * s.cols + Math.round(x / 100 * (s.cols - 1));
    const rg = document.createRange(); rg.selectNodeContents(b.querySelector(name)); const l = rg.getBoundingClientRect();
    return { id: m.dataset.pic, of: b.dataset.scene || b.dataset.land || b.dataset.place, shows: T.TILES[sheet.slice(3)][k], on: st.display !== "none" && getComputedStyle(m.querySelector(".cover__old")).display === "none",
      w: r.width, h: r.height, inside: r.left >= q.left - 0.5 && r.right <= q.right + 0.5 && r.top >= q.top && r.bottom <= q.bottom, clear: l.top >= r.bottom - 1 };
  }), [sel, pic, name]);
  const check = (got, big, mark) => {
    for (const g of got) {
      assert.ok(!g.none, g.id + " has no picture");
      assert.equal(g.id, mark + g.of, "the picture is asked for by the place its door opens");
      assert.equal(g.shows, g.id, g.id + " shows the picture of " + g.shows);
      assert.ok(g.on && g.inside && g.clear && g.w >= big && Math.abs(g.w - g.h) < 1, g.id + ": " + JSON.stringify(g));
    }
    return got.length;
  };
  const here = (sheet) => p.waitForFunction((k) => document.documentElement.classList.contains("covers-" + k), sheet);
  let runs = 0;
  const reads = async (id, scene) => {
    await p.waitForFunction((k) => document.getElementById("screen-" + k).classList.contains("game--place"), id);
    await p.waitForTimeout(80);
    const v = await wordsOnScene(p, id);
    assert.deepEqual(v.places, [scene], id + "'s scene");
    assert.deepEqual(v.bad, [], id + " on " + scene);
    runs += v.runs;
  };
  try {
    await p.goto(baseURL + "#hole-home");
    await here("tl-lands");
    const LANDS = await p.evaluate(() => window.HoleData.LANDS.map((l) => ({ id: l.id, n: l.places.length })));
    assert.equal(check(await doors(".hole-land", ".hole-land__pic", ".hole-land__label"), 90, "gl-"), LANDS.length);
    await here("front"); // Gobble's own picture is asked for with this page, not at the start
    const him = await p.evaluate(() => { const e = document.querySelector(".hole-hero .cover__new"), r = e.getBoundingClientRect(), g = document.getElementById("hole-reset").getBoundingClientRect(); return { on: getComputedStyle(e).display !== "none", file: window.JoshToys.sheetOf(getComputedStyle(e).backgroundImage) === "front", k: +e.parentNode.dataset.cover, w: r.width, top: r.top, b: r.bottom, below: Math.max(...[...document.querySelectorAll(".hole-land")].map((d) => d.getBoundingClientRect().bottom)), grown: [g.top, g.bottom] }; });
    assert.ok(him.on && him.file && him.k === 3 && him.w >= 120 && him.top >= him.below && him.grown[0] >= him.b && him.grown[1] <= PHONE.height - INSET.bottom, "Gobble sits on the rug between the doors and the grown-ups' button, all on his first screen: " + JSON.stringify(him));
    await reads("hole-home", "playroom");
    assert.deepEqual([...asked].filter((k) => /^tl-hole/.test(k)), [], "no land's sheet is asked for before its page is opened");
    const scenes = new Set();
    for (const l of LANDS) {
      await p.evaluate((h) => { location.hash = h; }, "#hole-land-" + l.id);
      await here("tl-hole-" + l.id);
      await p.waitForFunction((k) => { const s = document.getElementById("screen-hole-land"); return s.dataset.land === k && s.querySelector(".place__pic"); }, l.id);
      assert.equal(check(await doors(".hole-door", ".hole-door__icon", ".hole-door__label"), 84, "g-"), l.n, l.id);
      assert.deepEqual([...asked].filter((k) => /^tl-hole/.test(k)).length, LANDS.indexOf(l) + 1, "one more sheet a page");
      const at = await p.evaluate(() => document.querySelector("#screen-hole-land > .place").dataset.place);
      scenes.add(at);
      await reads("hole-land", at);
    }
    assert.equal(scenes.size, LANDS.length, "each land in a scene of its own: " + [...scenes].join(" "));
    // ▶ after a win wears the next place's picture (toyroom's next is the picnic)
    for (const [id, scene] of [["seek-home", "woods"], ["seek-album", "woods"], ["color-home", "read"], ["jig-home", "puzzle"], ["town-home", "glade"], ["stickers", "playroom"]]) {
      await p.evaluate((h) => { location.hash = "#" + h; }, id);
      await p.locator("#screen-" + id).waitFor({ state: "visible" });
      if (id === "seek-home") {
        await here("tl-seek");
        assert.equal(check(await doors(".seek-door", ".seek-door__pic", ".seek-door__label"), 84, "s-"), await p.evaluate(() => window.SeekData.PLACES.length));
        // (theirs come off two other sheets, which may arrive after the doors')
        const extras = () => p.evaluate(() => [...document.querySelectorAll(".seek-extra__pic")].filter((e) => { const n = e.querySelector(".cover__new"); return n && n.getBoundingClientRect().width >= 50; }).length);
        for (let k = 0; k < 100 && await extras() < 3; k++) await p.waitForTimeout(50);
        assert.equal(await extras(), 3, "and the three buttons over them");
      }
      await reads(id, scene);
      if (id !== "color-home") continue; // the names of its shelves lie on paper, wherever the page is scrolled to
      for (let y = 1; y <= 4; y++) { await p.evaluate((n) => { const h = document.querySelectorAll("#screen-color-home .color-shelf"); h[n * 2].scrollIntoView({ block: "center" }); }, y); await p.waitForTimeout(60); await reads(id, scene); }
    }
    assert.ok(runs >= 18, "fixture: " + runs + " pieces of writing on the scenes");
  } finally { await c.close(); }
});

test("📖 both Sticker Books: every slot is its OWN game's picture, a faint ghost until he wins it and full color the moment he does, and no two prizes are alike", async () => {
  const { c, p } = await open({ reducedMotion: "reduce" });
  const asked = new Set();
  p.on("request", (r) => { const m = /assets\/toys\/(tl-[\w-]+)\.webp/.exec(r.url()); if (m) asked.add(m[1]); });
  const book = (id) => p.evaluate((id) => [...document.querySelectorAll("#screen-" + id + " .sticker-slot")].map((b) => {
    const art = b.querySelector(".sticker-slot__art"), n = b.querySelector(".cover__new"), T = window.JoshToys;
    if (!n) return { id: b.dataset.sticker, none: true };
    const st = getComputedStyle(n), sheet = window.JoshToys.sheetOf(st.backgroundImage), s = T.SHEETS[sheet], r = n.getBoundingClientRect(), q = b.getBoundingClientRect();
    const [x, y] = st.backgroundPosition.split(" ").map(parseFloat), rows = Math.ceil(s.n / s.cols);
    const k = Math.round((y || 0) / 100 * (rows - 1)) * s.cols + Math.round(x / 100 * (s.cols - 1));
    return { id: b.dataset.sticker, shows: T.TILES[sheet.slice(3)][k], won: b.classList.contains("is-won"), op: +getComputedStyle(art).opacity, filter: getComputedStyle(art).filter + getComputedStyle(n).filter,
      on: st.display !== "none" && getComputedStyle(b.querySelector(".cover__old")).display === "none", w: n.offsetWidth, sq: n.offsetWidth === n.offsetHeight,
      inside: r.left >= q.left && r.right <= q.right && r.top >= q.top && r.bottom <= q.bottom, words: b.innerText.trim() };
  }), id);
  try {
    await p.goto(baseURL + "#home");
    await p.evaluate(() => { localStorage.clear(); window.JoshGames.forEach((g, i) => { if (i % 3 === 0) localStorage.setItem("josh-won-" + g.id, "1"); }); });
    await p.reload();
    await p.waitForFunction(() => window.JoshGames && document.querySelector("#screen-home:not([hidden])"));
    await p.waitForTimeout(150);
    const shelves = await p.evaluate(() => Object.keys(window.JoshToys.ROOMS).filter((k) => window.JoshToys.TILES[k]).map((k) => "tl-" + k));
    assert.ok(shelves.length >= 8, "fixture: the shelves' sheets (" + shelves.join(" ") + ")");
    assert.deepEqual(shelves.filter((k) => asked.has(k)), [], "no book's pictures are fetched before a book is opened");
    const prizes = new Map();
    for (const [id, hl] of [["stickers", false], ["hl-stickers", true]]) {
      await p.evaluate((h) => { location.hash = "#" + h; }, id);
      await p.locator("#screen-" + id).waitFor({ state: "visible" });
      const all = () => p.evaluate((id) => [...document.querySelectorAll("#screen-" + id + " .cover__new")].every((n) => getComputedStyle(n).display !== "none"), id);
      for (let k = 0; k < 100 && !(await all()); k++) await p.waitForTimeout(50);
      const got = await book(id), games = await p.evaluate((hl) => window.JoshGames.filter((g) => !!g.hl === hl).map((g) => g.id), hl);
      assert.deepEqual(got.map((g) => g.id).sort(), games.slice().sort(), id + ": one slot a game");
      for (const g of got) {
        assert.ok(!g.none && g.on, g.id + " has its picture");
        assert.equal(g.shows, g.id, "the sticker of " + g.id + " is the picture of " + g.shows);
        assert.ok(g.w >= 60 && g.sq && g.inside, g.id + ": big and inside its slot " + JSON.stringify(g));
        assert.equal(g.filter, "nonenone", "no filter on art shown by the hundred (it once stalled Safari)");
        assert.ok(g.won ? g.op === 1 : g.op > 0.15 && g.op < 0.45, g.id + (g.won ? " is won, and in full color" : " is a ghost he can still make out") + " (" + g.op + ")");
        assert.equal(g.words, "", g.id + ": nothing is written over a sticker");
        assert.ok(!prizes.has(g.shows), g.shows + " is a prize twice"); prizes.set(g.shows, 1);
      }
      assert.ok(got.some((g) => g.won) && got.some((g) => !g.won), "fixture: some won, some not");
      // winning a game while the book is open turns its ghost into a sticker, there and then
      const next = got.find((g) => !g.won).id;
      await p.evaluate((k) => window.JoshProgress.markWon(k), next);
      await p.waitForFunction((k) => { const e = document.querySelector('.sticker-slot[data-sticker="' + k + '"]'); return e.classList.contains("is-won") && getComputedStyle(e.querySelector(".sticker-slot__art")).opacity === "1"; }, next);
      const v = await wordsOnScene(p, id);
      assert.deepEqual(v.places, [hl ? await p.evaluate(() => window.JoshToys.ROOMS.hl) : "playroom"], id + "'s scene");
      assert.deepEqual(v.bad, [], id + "'s words");
    }
    // her menus have no 👂 in the bar, so their names get its room: one line each
    const names = await p.evaluate(async () => {
      const out = [];
      for (const s of document.querySelectorAll(".hl-screen")) {
        const id = s.id.replace("screen-", ""), t = s.querySelector(".game__bar--three .game__title"); if (!t) { out.push([id, 0]); continue; }
        location.hash = "#" + id;
        await new Promise((r) => { const go = () => (s.hidden ? setTimeout(go, 10) : r()); go(); });
        const rg = document.createRange(); rg.selectNodeContents(t);
        const tops = new Set([...rg.getClientRects()].map((r) => Math.round(r.top / 12))), m = document.getElementById("sound-toggle").getBoundingClientRect(), q = t.getBoundingClientRect();
        out.push([id, tops.size, m.left - q.right]);
      }
      return out;
    });
    assert.ok(names.length >= 9, "fixture: " + names.length + " menus of hers");
    for (const [id, lines, gap] of names) assert.ok(lines === 1 && gap >= 8, id + "'s name is on " + lines + " line(s), " + gap + "px from the sound button");
  } finally { await c.close(); }
});

test("🧸 the round buttons mean the same thing in every world: home, hear it again, the way out and the sound each wear one picture everywhere, and the sound's changes with it", async () => {
  const WANT = { "🏠": "bar-home", "👂": "bar-again", "🔊": "bar-on", "🔇": "bar-off", "🚪": "bar-out", "🃏": "bar-cards" };
  const { c, p } = await open();
  const look = () => p.evaluate(() => [...document.querySelectorAll(".btn-round")].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== "hidden").map((b) => {
    const n = b.querySelector(".cover__new"), T = window.JoshToys, r = b.getBoundingClientRect();
    const o = { mark: b.textContent.trim().replace(/\uFE0F/g, ""), says: b.getAttribute("aria-label"), pic: null };
    if (n && getComputedStyle(n).display !== "none") {
      const q = n.getBoundingClientRect(), st = getComputedStyle(n), s = T.SHEETS["tl-bar"];
      o.pic = window.JoshToys.sheetOf(st.backgroundImage) === "tl-bar" ? T.TILES.bar[Math.round(parseFloat(st.backgroundPosition) / 100 * (s.cols - 1))] : "?";
      o.mid = Math.abs((q.left + q.right) / 2 - (r.left + r.right) / 2) < 1.5 && Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2) < 1.5;
      o.big = q.width / r.width;
    }
    return o;
  }));
  try {
    await p.goto(baseURL);
    const seen = new Set();
    for (const id of ["", "home", "cat-numbers", "today", "stickers", "progress", "count-feed", "rhyme", "hl-home", "hl-stickers", "hl-poem", "hole-home", "board-home", "seek-home", "seek-album", "color-home", "jig-home", "poopa-home", "town-home", "town-dig"]) {
      await p.evaluate((h) => { location.hash = h; }, id ? "#" + id : "");
      if (id) await p.waitForFunction((x) => location.hash === "#" + x && [...document.querySelectorAll(".screen")].some((s) => !s.hidden && s.id !== "screen-start"), id);
      await p.waitForFunction(() => document.documentElement.classList.contains("covers-tl-bar"));
      const got = await look();
      assert.ok(got.length >= 1, id + ": a round button is on the screen");
      for (const g of got) {
        assert.ok(WANT[g.mark], (id || "front door") + ": a round button with a mark nobody drew: " + g.mark);
        assert.equal(g.pic, WANT[g.mark], (id || "front door") + ": " + g.says);
        assert.ok(g.mid && g.big > 0.6 && g.big < 0.85 && g.says, (id || "front door") + ": " + g.pic + " sits in the middle of its button (" + g.big + ")");
        seen.add(g.pic);
      }
    }
    assert.deepEqual([...seen].sort(), ["bar-again", "bar-cards", "bar-home", "bar-off", "bar-out"]);
    await p.locator("#sound-toggle").click();
    assert.equal((await look()).find((g) => g.mark === "🔊").pic, "bar-on", "sound on");
    await p.locator("#sound-toggle").click();
    assert.equal((await look()).find((g) => g.mark === "🔇").pic, "bar-off", "and off again");
  } finally { await c.close(); }
});

test("🚂 Train Yard: the place each train goes to, and every cow and sheep that waits, is the picture of the thing the game names", async () => {
  const { c, p } = await open();
  try {
    await p.goto(baseURL + "#town-train");
    await p.waitForSelector("#screen-town-train:not([hidden])");
    const levels = await p.evaluate(() => window.TrainLogic.LEVELS.map((l) => l.id));
    let ends = 0, riders = 0;
    for (const id of levels) {
      await p.evaluate((x) => window.__TOWN.start("train", x, { seed: 7 }), id);
      await p.waitForFunction((x) => { const s = window.__TOWN.state(); return s && s.level === x && document.querySelector("#screen-town-play:not([hidden]) .trn-end--to") && document.documentElement.classList.contains("covers-stops"); }, id, { timeout: 5000 });
      const got = await p.evaluate(() => {
        const L = window.TrainLogic, pic = (n) => { const st = getComputedStyle(n.querySelector(".cover__new")), s = window.JoshToys.SHEETS.stops, [x, y] = st.backgroundPosition.split(" ").map(parseFloat); return { on: st.display !== "none", is: L.STOP_ART[Math.round(y / 100 * (Math.ceil(s.n / s.cols) - 1)) * s.cols + Math.round(x / 100 * (s.cols - 1))], w: n.getBoundingClientRect().width }; };
        const scr = document.querySelector("#screen-town-play");
        return { say: scr.textContent, to: [...scr.querySelectorAll(".trn-end--to .cover")].map(pic), stops: [...scr.querySelectorAll(".trn-stop .cover")].map(pic) };
      });
      const lv = await p.evaluate((x) => { const L = window.TrainLogic, l = L.LEVELS.find((q) => q.id === x); return { ends: L.endsOf(l).map((e) => e.toName), stops: l.stops || 0 }; }, id);
      assert.deepEqual(got.to.map((g) => g.is).sort(), lv.ends.slice().sort(), id + ": where its trains go");
      for (const g of got.to.concat(got.stops)) assert.ok(g.on && g.w >= 12, id + ": " + g.is + " is on the screen (" + Math.round(g.w) + "px)");
      for (const g of got.stops) assert.ok(g.is === "cow" || g.is === "sheep", id + ": " + g.is + " waits at a farm");
      assert.equal(got.stops.length > 0, lv.stops > 0, id + ": somebody waits only where the level says so");
      ends += got.to.length; riders += got.stops.length;
    }
    assert.ok(ends >= 18 && riders >= 6, "fixture: " + ends + " places, " + riders + " animals");
  } finally { await c.close(); }
});

test("🧸 a page fetches the pictures it SHOWS and no others: a game never brings the front door's, the jigsaws', Josh's Poopa or his grandma's panda with it", async () => {
  // his own drawings and the jigsaw boxes used to come with every page (1.7MB of 2.3)
  const others = { door: /toys\/front\.webp/, jigsaws: /puzzles\//, poopa: /poopa\//, panda: /bud-panda/ };
  const want = { "#count-feed": [], "#home": [], "": ["door", "poopa"], "#jig-home": ["jigsaws"], "#poopa-home": ["poopa"], "#hl-home": ["panda"] };
  for (const [hash, need] of Object.entries(want)) {
    const { c, p } = await open({ serviceWorkers: "block" });
    const asked = [];
    p.on("request", (r) => { if (/assets\/(toys|puzzles|poopa)\//.test(r.url())) asked.push(r.url()); });
    try {
      await p.goto(baseURL + hash, { waitUntil: "load" });
      await p.waitForFunction(() => document.documentElement.className.indexOf("covers-") >= 0);
      await p.waitForLoadState("networkidle");
      assert.deepEqual(Object.keys(others).filter((k) => asked.some((u) => others[k].test(u))).sort(), need, "on " + (hash || "the front door"));
      assert.ok(asked.length && asked.every((u) => /\?(h=[0-9a-f]{12}|v=.+)$/.test(u)), "every address says which picture it is (a stylesheet's, which build): " + asked.filter((u) => !/\?[hv]=/.test(u)));
      if (!hash) assert.ok(!asked.some((u) => /poopa\/big/.test(u)), "his door does not need the big drawings of the game itself");
      if (hash === "#jig-home") assert.equal(await p.evaluate(() => [...document.querySelectorAll(".jig-card__pic img")].filter((i) => i.complete && i.naturalWidth === 360).length), 10, "a picture on every box");
    } finally { await c.close(); }
  }
});

test("🧸 his buddy: hello beside the question, a hand at his chin when a tap was not the one, arms up for a right answer and down again, one of him at the party, and a drawing when no picture comes", async () => {
  // what the buddy in `sel` is showing: which picture off which sheet, or his drawing
  const shows = (p, sel) => p.evaluate((s) => {
    const el = document.querySelector(s); if (!el) return null;
    const n = el.querySelector(".cover__new"), o = el.querySelector(".cover__old"), st = getComputedStyle(n), r = n.getBoundingClientRect();
    const cols = Number(/^(\d+)/.exec(st.backgroundSize)[1]) / 100;
    return { on: st.display !== "none", old: getComputedStyle(o).display !== "none", k: Math.round(parseFloat(st.backgroundPosition) / 100 * (cols - 1)), cols,
      file: window.JoshToys.sheetOf(st.backgroundImage).replace(/.$/, "$&.webp"), w: Math.round(r.width), h: Math.round(r.height), seen: getComputedStyle(el).visibility !== "hidden" };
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
    const all = await p.evaluate(() => [...document.querySelectorAll(".buddyc__opt")].map((o) => window.JoshToys.sheetOf(getComputedStyle(o.querySelector(".cover__new")).backgroundImage) + ".webp"));
    assert.equal(new Set(all).size, 15, "fifteen different buddies");
    await p.click('.buddyc__opt[data-buddy="hero-spin"]');
    assert.equal((await shows(p, ".buddy__face")).file, "bud-blue.webp", "the one he taps is the one on his screen");

    // in a game: hello, arms up for a right answer, down for the next question
    await p.evaluate(() => { location.hash = "#first-sound"; });
    await p.waitForSelector("#screen-first-sound .game__mascot");
    const M = "#screen-first-sound .game__mascot";
    assert.deepEqual([(await shows(p, M)).file, (await shows(p, M)).k], ["bud-blue.webp", 0]);
    await p.evaluate(() => { window.JoshFramework.pace = 4; document.querySelector("#screen-first-sound .choice:not([data-correct])").click(); });
    const hm = await shows(p, M);
    assert.deepEqual([hm.k, hm.cols], [2, 3], "a wrong tap: he thinks it over with him (his last picture)");
    await p.waitForTimeout(900);
    assert.equal((await shows(p, M)).k, 2, "…and goes on thinking until the answer is found");
    await p.evaluate(() => document.querySelector("#screen-first-sound .choice:not([data-correct])").click());
    assert.equal((await shows(p, M)).k, 2, "a second one: still thinking");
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
    await p.waitForFunction(() => { const n = [...document.querySelectorAll("#screen-world-hello .game__stage .cover__new")]; return n.length === 5 && n.every((x) => getComputedStyle(x).display !== "none"); });
    const faces = await p.evaluate(() => [...document.querySelectorAll("#screen-world-hello .game__stage .cover")].map((x) => [x.dataset.cover, Math.round(x.getBoundingClientRect().width), Math.round(x.getBoundingClientRect().height)]));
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
  // (unless it says it tapped them itself: or the next round went by unseen)
  const rounds = async (id, look) => {
    await go(p, id);
    for (let k = 0; k < 40; k++) {
      await p.waitForFunction((g) => { const s = document.getElementById("screen-" + g); return s.dataset.won || s.querySelector("[data-correct]"); }, id);
      if (await p.evaluate((g) => !!document.getElementById("screen-" + g).dataset.won, id)) return k;
      if (await look("#screen-" + id + " ") === "answered") continue;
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
    await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect.getComputedTiming().iterations === Infinity)); // (he gives a little hop as he grows)
    const G = await p.evaluate(() => ["ghost", "stage"].map((x) => { const r = document.querySelector("#screen-grow .grow__" + x + " .cover").getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));
    assert.ok(G[0].every((v, i) => Math.abs(v - G[1][i]) <= 1), "he stands exactly where the ten stood " + JSON.stringify(G));
    // What's Missing?: all twelve gaps, each its own picture, and whole again when he finds it
    const gaps = new Set();
    for (let g = 0; g < 40 && gaps.size < 12; g++) {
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
        return "answered";
      });
    }
    assert.equal(gaps.size, 12, "all twelve gaps came up");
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
      assert.equal(await p.evaluate((id) => document.querySelector("#screen-" + id + " " + (id === "count-down" ? ".cd__num" : ".tc__num")).textContent, id), "0", id + ": and it goes at zero");
    }
  } finally { await c.close(); }
});

// the pictures of a game with no scene behind it are all here
const drawn = (p, id) => p.waitForFunction((g) => { const a = [...document.querySelectorAll("#screen-" + g + " .pic")]; return a.length && a.every((e) => { const i = e.querySelector(".pic__sheet"); return i && i.complete && i.naturalWidth; }); }, id);
const frames = (p, sel) => p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => Number((e.matches(".pic") ? e : e.querySelector(".pic")).dataset.frame)), sel);

test("🎨 Splat Studio: the paint lands under his finger, in the color of the tin he tapped; the surprise is a new color every time, the sponge wipes it clean, and the splats stay inside the frame", async () => {
  const { c, p } = await open();
  try {
    await p.goto(baseURL + "#home");
    await go(p, "paint-splat");
    await drawn(p, "paint-splat");
    const Q = "#screen-paint-splat ", tin = (i) => p.locator(Q + ".splat__tin").nth(i);
    const C = await p.evaluate(() => window.JoshContent.SPLAT_COLORS);
    // six tins, a surprise and a sponge: each tin shows the paint it gives
    const T = ["red", "yellow", "blue", "white", "orange", "green", "purple", "pink"]; // the order of the sheet
    assert.deepEqual(await frames(p, Q + ".splat__tin .pic"), C.map((x) => T.indexOf(x.name)), "each tin holds the color it says");
    assert.equal(await p.locator(Q + ".splat__tin").count(), C.length + 2);
    // where the canvas is, inside its wooden frame (it gives up room to Again when he wins)
    const inner = () => p.evaluate((q) => { const e = document.querySelector(q + ".splat__canvas"), r = e.getBoundingClientRect(); return { x: r.x + e.clientLeft, y: r.y + e.clientTop, width: e.clientWidth, height: e.clientHeight }; }, Q);
    let box = await inner();
    const landed = () => p.waitForFunction((q) => { const b = [...document.querySelectorAll(q + ".splat__blob")].pop(); return b && !b.getAnimations().length; }, Q);
    const last = () => p.evaluate((q) => {
      const b = [...document.querySelectorAll(q + ".splat__blob")].pop(), r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, wet: b.querySelectorAll("svg > g")[1].getAttribute("fill"), n: document.querySelectorAll(q + ".splat__blob").length };
    }, Q);
    const dab = async (fx, fy) => {
      box = await inner();
      await p.touchscreen.tap(box.x + box.width * fx, box.y + box.height * fy);
      await landed();
      box = await inner();
      const s = await last(), x = box.x + box.width * fx, y = box.y + box.height * fy;
      assert.ok(Math.hypot(s.x - x, s.y - y) <= 3, "a splat " + Math.round(Math.hypot(s.x - x, s.y - y)) + "px from his finger");
      return s;
    };
    // every tin in turn, all over the canvas, its corners too
    const at = [[0.12, 0.1], [0.88, 0.1], [0.5, 0.5], [0.12, 0.9], [0.88, 0.9], [0.3, 0.6]];
    for (let i = 0; i < C.length; i++) {
      await tin(i).tap();
      assert.deepEqual(await p.evaluate((q) => [...document.querySelectorAll(q + ".splat__tin")].map((b, k) => (b.classList.contains("splat__tin--on") ? k : -1)).filter((k) => k >= 0), Q), [i], "one tin is chosen");
      const s = await dab(...at[i % at.length]);
      assert.equal(s.wet, C[i].hex, C[i].name);
      assert.equal(s.n, i + 1);
      assert.ok(s.w >= 90, "and it is a big one");
    }
    assert.equal(await p.evaluate(() => document.getElementById("screen-paint-splat").dataset.won), "1", "six splats are a masterpiece");
    // no splat is painted over the wooden frame
    assert.equal(await p.evaluate((q) => { const s = getComputedStyle(document.querySelector(q + ".splat__canvas")); return s.overflow + " " + s.position; }, Q), "hidden relative");
    // the sponge
    await tin(C.length + 1).tap();
    await p.waitForFunction((q) => !document.querySelector(q + ".splat__blob"), Q);
    // the surprise: never the color it just was
    await tin(C.length).tap();
    let was = null;
    for (let k = 0; k < 8; k++) { const s = await dab(0.2 + 0.08 * k, 0.4); assert.notEqual(s.wet, was, "a new color"); was = s.wet; }
    // a key press paints too, somewhere on the canvas
    await p.locator(Q + ".splat__canvas").focus();
    await p.keyboard.press("Enter");
    await landed();
    const k = await last();
    assert.equal(k.n, 9);
    assert.ok(k.x > box.x && k.x < box.x + box.width && k.y > box.y && k.y < box.y + box.height, "on the canvas");
  } finally { await c.close(); }
});

test("🍎 Apple Spin's orchard: the picture has an apple, a cup and the pie exactly where the game keeps them; 🚂 and each car of the Pattern Train is the color it says, on a sign of its shape", async () => {
  const { c, p } = await open();
  try {
    await p.goto(baseURL + "#board-home");
    await p.waitForFunction(() => window.__BOARD);
    const start = async (box, friend, cpu, seed) => { await p.evaluate((a) => { window.__BOARD.reset({ introSeen: true }); window.__BOARD.start(...a); }, [box, friend, cpu, seed]); await p.waitForSelector("#screen-board-play:not([hidden])"); };
    await start("apple", "river", false, 7);
    await p.waitForFunction(() => { const e = document.querySelector(".bn-svgwrap .cover__new"); return e && getComputedStyle(e).display !== "none"; });
    // the picture covers the whole board, and nothing of the old drawing shows
    const lie = await p.evaluate(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }; return [r(".bn-svgwrap .cover__new"), r(".bn-board"), getComputedStyle(document.querySelector(".bn-svgwrap .cover__old")).display]; });
    assert.deepEqual(lie[0], lie[1]); assert.equal(lie[2], "none");
    // the color of the picture at every spot of the engine's
    const at = await p.evaluate(async () => {
      const T = window.JoshToys, R = window.BoardRender, im = new Image(); im.src = T.srcOf("orchard"); await im.decode();
      const cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const px = (s) => [...x.getImageData(Math.round(s.x / R.ORCH * cv.width), Math.round(s.y / R.ORCH * cv.height), 1, 1).data].slice(0, 3);
      const tree = [], cup = [], edge = [], pie = [];
      for (const i of [0, 1]) for (let k = 0; k < 10; k++) {
        if (k < 8) tree.push(px(R.treeSpot(i, k)));
        const s = R.slotOf(i, k); cup.push(px(s), px({ x: s.x - 17, y: s.y - 17 }), px({ x: s.x + 17, y: s.y + 17 }));
        if (k % 5 < 4) edge.push(px({ x: s.x + 27, y: s.y }));
      }
      for (let k = 0; k < 14; k++) pie.push(px(R.pieSpot(k)));
      return { tree, cup, edge, pie };
    });
    for (const [r, g, b] of at.tree) assert.ok(r > 170 && g < 110 && b < 130, "an apple hangs there: " + [r, g, b]);
    for (const q of at.cup) assert.ok(Math.min(...q) > 195, "a cup is there, right to its corners: " + q);
    for (const [r, g, b] of at.edge) assert.ok(r - b > 60, "and wood between two cups: " + [r, g, b]);
    for (const [r, g, b] of at.pie) assert.ok(r > 225 && g > 200 && b > 150, "the pie's filling: " + [r, g, b]);

    // the trains: a car is the wagon of its color, its shape inside its white sign
    for (const [box, cars] of [["train", 5], ["train2", 7]]) {
      await start(box, "river", false, 3);
      await p.waitForFunction(() => [...document.querySelectorAll(".bn-train .cover__new")].length && [...document.querySelectorAll(".bn-train .cover__new")].every((e) => getComputedStyle(e).display !== "none"));
      const v = await p.evaluate(() => {
        const T = window.JoshToys, st = window.__BOARD.state(), D = window.BoardData, hue = (h) => { const [r, g, b] = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), m = Math.max(r, g, b), n = Math.min(r, g, b), d = m - n || 1; return Math.round(60 * (m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4)); };
        const look = (e) => {
          const sign = e.querySelector(".bn-wagon__sign").getBoundingClientRect(), art = e.querySelector(".cover").getBoundingClientRect(), sh = e.querySelector("svg");
          const k = Number(e.querySelector(".cover").dataset.cover), q = sh && sh.getBoundingClientRect();
          return { k, hue: k < 9 ? hue(T.BOARDS[k]) : -1, on: sign.left > art.left && sign.right < art.right && sign.top > art.top && sign.bottom < art.top + art.height * 0.76, in: !q || (q.left >= sign.left && q.right <= sign.right && q.top >= sign.top && q.bottom <= sign.bottom) };
        };
        return { row: [...document.querySelectorAll(".bn-train__row .bn-wagon")].map(look), pick: [...document.querySelectorAll(".bn-carb .bn-wagon")].map(look), want: st.cars.map((c) => hue(D.colour(c).fill)), opts: st.options.map((c) => hue(D.colour(c).fill)) };
      });
      const near = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) <= 32;
      assert.equal(v.row.length, cars + 1, box + ": its cars and the one missing");
      v.want.forEach((h, k) => assert.ok(near(v.row[k].hue, h), box + ": car " + k + " is the color it says (" + v.row[k].hue + " for " + h + ")"));
      v.opts.forEach((h, k) => assert.ok(near(v.pick[k].hue, h), box + ": so is each one he can pick"));
      assert.equal(v.row[cars].k, 9, "the missing one is the empty white wagon");
      for (const w of [...v.row, ...v.pick]) assert.ok(w.on && w.in, box + ": the sign is on the wagon's side and the shape on the sign");
    }
  } finally { await c.close(); }
});

test("🎨🧩 his page and his puzzle lie on the wooden table, the whole screen of it, and every word over it can be read, as painted", async () => {
  const { c, p } = await open({ reducedMotion: "reduce" });
  try {
    let runs = 0;
    for (const [id, go] of [["color-play", () => { window.__COLOR.start("rocket"); location.hash = "#color-play"; }], ["jig-play", () => { window.__JIG.start("truck"); location.hash = "#jig-play"; }]]) {
      const home = id.replace("play", "home");
      await p.goto(baseURL + "#" + home);
      await p.waitForSelector("#screen-" + home + ":not([hidden])");
      await p.evaluate(go);
      await p.waitForFunction((k) => { const e = document.getElementById("screen-" + k); return e && !e.hidden && e.classList.contains("game--place"); }, id);
      await p.waitForTimeout(80);
      const v = await wordsOnScene(p, id);
      assert.deepEqual(v.places, ["gametable"], id);
      assert.deepEqual(v.bad, [], id);
      runs += v.runs;
      const at = await p.evaluate((k) => { const r = document.querySelector("#screen-" + k + " > .place").getBoundingClientRect(); return [r.left <= 0, r.top <= 0, r.right >= innerWidth, r.bottom >= innerHeight, document.querySelectorAll("#screen-" + k + " > .place").length]; }, id);
      assert.deepEqual(at, [true, true, true, true, 1], id + ": one table, to every edge");
    }
    assert.ok(runs >= 1, "fixture: his page's name is written on the table");
  } finally { await c.close(); }
});

test("🏠 the front door and his home stand in a scene to every edge of his phone, the title lies on it with no band of its own, and every word there can be read, as painted", async () => {
  const { c, p } = await open({ reducedMotion: "reduce" });
  try {
    for (const [hash, id, scene] of [["", "start", "glade"], ["#home", "home", "garden"]]) {
      await p.goto(baseURL + hash);
      await p.waitForFunction((k) => { const e = document.getElementById("screen-" + k); return e && !e.hidden && e.classList.contains("game--place"); }, id);
      await p.waitForFunction((k) => [...document.querySelectorAll("#screen-" + k + " .cover__new")].filter((e) => e.closest("button, a")).every((e) => getComputedStyle(e).display !== "none"), id);
      const v = await wordsOnScene(p, id);
      assert.deepEqual(v.places, [scene], id);
      assert.deepEqual(v.bad, [], id);
      const at = await p.evaluate((k) => { const r = document.querySelector("#screen-" + k + " > .place").getBoundingClientRect(), t = getComputedStyle(document.querySelector(".topbar")); return { all: r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, bar: t.backgroundColor, blur: t.backdropFilter || t.webkitBackdropFilter || "none" }; }, id);
      assert.deepEqual(at, { all: true, bar: "rgba(0, 0, 0, 0)", blur: "none" }, id);
    }
    // the title in the bar is a word on the scene too
    await p.goto(baseURL);
    await p.waitForSelector("#screen-start:not([hidden])");
    await p.evaluate(() => { document.querySelector(".topbar").id = "thebar"; });
    const bar = await wordsOnScene(p, "#thebar");
    assert.equal(bar.runs, 1, "Josh's Games"); assert.deepEqual(bar.bad, []);
  } finally { await c.close(); }
});

test("🗺️ every MENU too: every word on every page he picks from can be read, as painted, with its scene behind it", async () => {
  const walkers = await Promise.all([0, 1, 2].map(() => open({ reducedMotion: "reduce" })));
  try {
    await Promise.all(walkers.map(async ({ p }) => {
      await p.goto(baseURL, { waitUntil: "load" });
      await p.evaluate(() => window.__BOARD.reset({ done: Object.fromEntries(window.BoardData.BOXES.map((b) => [b.id, 2])) })); // every box on the shelf
    }));
    // [address, the screen it opens], from the page's own lists, so a new land, box or world is read too
    const jobs = await walkers[0].p.evaluate(() => {
      const own = ["start", "home", "stickers", "progress", "hl-home", "hl-stickers", "hole-home", "board-home", "seek-home", "seek-album", "color-home", "jig-home", "town-home"].map((h) => [h === "start" ? "" : h, h]);
      const cats = [...document.querySelectorAll("[id^=screen-cat-], [id^=screen-hl-cat-]")].map((e) => [e.id.slice(7), e.id.slice(7)]);
      return own.concat([["board-night", "board-who"], ["board-pick-moon-here", "board-pick"]], cats, window.HoleData.LANDS.map((l) => ["hole-land-" + l.id, "hole-land"]), window.BoardData.BOXES.map((b) => ["board-who-" + b.id, "board-who"]), [...document.querySelectorAll(".town-world")].map((e) => [e.id.slice(7), e.id.slice(7)]));
    });
    const pages = jobs.length, bad = [], standing = new Set();
    let runs = 0;
    await Promise.all(walkers.map(async ({ p }) => {
      while (jobs.length && bad.length < 12) {
        const [hash, id] = jobs.shift();
        await p.evaluate(() => { location.hash = "#__renav"; });
        await p.waitForTimeout(30);
        await p.evaluate((h) => { location.hash = h && "#" + h; }, hash);
        await p.locator("#screen-" + id).waitFor({ state: "visible", timeout: 8000 });
        if (id !== "progress") await p.waitForFunction((k) => document.getElementById("screen-" + k).classList.contains("game--place"), id, { timeout: 8000 }).then(() => standing.add(hash));
        const v = await wordsOnScene(p, id);
        runs += v.runs;
        bad.push(...v.bad.map((b) => "#" + hash + " " + b));
      }
    }));
    assert.deepEqual(bad, []);
    assert.ok(pages >= 75 && standing.size === pages - 1, "every page but the grown-ups' own stands in a scene: " + standing.size + " of " + pages);
    assert.ok(runs >= 80, "fixture: " + runs + " pieces of writing on them");
  } finally { for (const { c } of walkers) await c.close(); }
});

test("✨ every LEVEL of every New World too: every word on it can be read, as painted, when it opens, half way and at the party; and so can Seek & Find's page and POOPA's", async () => {
  const walkers = await Promise.all([0, 1, 2].map(() => open({ reducedMotion: "reduce" })));
  try {
    await Promise.all(walkers.map(({ p }) => p.goto(baseURL, { waitUntil: "load" })));
    const jobs = (await walkers[0].p.evaluate(() => window.__TOWN.worlds().flatMap((w) => w.levels.map((l) => [w.id, l])))), levels = jobs.length, bad = [];
    let runs = 0, parties = 0;
    const read = async (p, id, what) => { const v = await wordsOnScene(p, id, true); runs += v.runs; bad.push(...v.bad.map((t) => what + ": " + t)); return v; };
    await Promise.all(walkers.map(async ({ p }) => {
      while (jobs.length && bad.length < 12) {
        const [w, l] = jobs.shift(), what = w + "/" + l;
        await p.evaluate(([w, l]) => window.__TOWN.start(w, l, { seed: 3 }), [w, l]);
        await p.waitForFunction(() => { const i = document.querySelector("#screen-town-play > .place img"); return i && i.complete && i.naturalWidth && document.getElementById("screen-town-play").classList.contains("game--place"); });
        await p.waitForTimeout(150);
        await read(p, "town-play", what + " as it opens");
        const over = () => p.evaluate(() => document.querySelector("#screen-town-play").dataset.done === "1");
        for (let i = 0; i < 90 && !(await over()); i++) {
          await p.evaluate(() => { const e = [...document.querySelectorAll("#screen-town-play [data-correct]")].find((x) => x.getClientRects().length); if (e) e.click(); });
          await p.waitForTimeout(120);
          if (i === 3 && !(await over())) await read(p, "town-play", what + " after four taps");
        }
        assert.ok(await over(), "fixture: " + what + " was played to its end");
        parties += 1;
        await p.waitForTimeout(500);
        await read(p, "town-play", what + " at the party");
      }
    }));
    assert.deepEqual(bad, []);
    assert.ok(levels >= 45 && parties === levels, "fixture: " + parties + " of " + levels + " levels");
    // a picture to look through, a friend's story and a night hunt; and his own game's front page
    const { p } = walkers[0];
    for (const [place, stars] of [["park", 0], ["space", 1], ["sea", 4]]) {
      await p.evaluate(([place, stars]) => { window.__SEEK.reset(); window.__SEEK.setStars(place, stars); window.__SEEK.start(place, { seed: 5 }); location.hash = "#seek-play"; }, [place, stars]);
      await p.locator("#screen-seek-play").waitFor({ state: "visible" });
      await p.waitForTimeout(600);
      await read(p, "seek-play", "seek " + place);
    }
    await p.evaluate(() => { location.hash = "#poopa-home"; });
    await p.locator("#screen-poopa-home").waitFor({ state: "visible" });
    await p.waitForFunction(() => window.__POOPA.ready());
    await read(p, "poopa-home", "POOPA");
    assert.deepEqual(bad, []);
    assert.ok(runs >= levels * 3, "fixture: " + runs + " pieces of writing");
  } finally { for (const { c } of walkers) await c.close(); }
});

test("🙋 Simon Says: every ring is ON that part of Josh, a finger there is right, and he does something for each", async () => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await go(page, "body-parts");
  await drawn(page, "body-parts");
  // what the picture shows in the middle of each ring: read off the sheet itself
  const under = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.simon, img = new Image(); img.src = T.srcOf("simon"); await img.decode();
    const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d"); x.drawImage(img, 0, 0, s.w, s.h, 0, 0, s.w, s.h);
    const fig = document.querySelector(".body__fig .pic__win").getBoundingClientRect(), out = {};
    window.JoshContent.BODY_PARTS.forEach((p, k) => {
      const r = document.querySelectorAll(".body__zone")[k].getBoundingClientRect();
      const px = Math.round((r.x + r.width / 2 - fig.x) / fig.width * s.w), py = Math.round((r.y + r.height / 2 - fig.y) / fig.height * s.h);
      const d = x.getImageData(px - 6, py - 6, 13, 13).data; let a = [0, 0, 0, 0];
      for (let i = 0; i < d.length; i++) a[i % 4] += d[i] / 169;
      out[p.key] = a.map(Math.round);
    });
    return out;
  });
  const skin = ([r, g, b, a]) => a > 250 && r > 170 && g > 120 && b > 90 && r > b + 25 && g > b, red = ([r, g, b, a]) => a > 250 && r > 130 && r > g * 1.7 && r > b * 1.7, gold = ([r, g, b, a]) => a > 250 && r > 200 && g > 150 && b < 130;
  assert.ok(skin(under.head), "his face " + under.head);
  assert.ok(skin(under.hand), "his hand " + under.hand);
  assert.ok(gold(under.tummy) || red(under.tummy), "the star on his tummy " + under.tummy);
  assert.ok(skin(under.knee), "his bare knee " + under.knee);
  assert.ok(red(under.foot), "his red shoe " + under.foot);
  const seen = new Set();
  for (let k = 0; k < 5; k++) {
    await page.waitForFunction(() => document.querySelector("#screen-body-parts .body__zone[data-correct]"));
    await settles(() => frame(page, "#screen-body-parts"), 0, "he stands and waits");
    await pause(page);
    const n = await page.evaluate(() => [...document.querySelectorAll(".body__zone")].findIndex((z) => z.dataset.correct));
    const word = await page.evaluate((i) => window.JoshContent.BODY_PARTS[i].label, n);
    assert.match(await page.locator("#screen-body-parts .game__promptText").textContent(), new RegExp("touch the " + word));
    await page.locator(".body__zone").nth(n).tap();
    await shows(page, "#screen-body-parts", n + 1, "his " + word);
    seen.add(n);
  }
  assert.ok(seen.size >= 3, "fixture: several parts were asked for");
  await page.waitForFunction(() => document.querySelector("#screen-body-parts").dataset.won === "1");
});

test("🍕 Team Pizza: a finger on a slice takes THAT slice off the pizza and puts it on the plate of whoever's turn it is, three each", async () => {
  await go(page, "team-pizza");
  await drawn(page, "team-pizza");
  // each button's middle is on its own slice and on nobody else's
  const on = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.pizza, img = new Image(); img.src = T.srcOf("pizza"); await img.decode();
    const c = document.createElement("canvas"); c.width = s.w * s.cols; c.height = s.h * 2; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    const pie = document.querySelector(".pizza__pie").getBoundingClientRect();
    return [...document.querySelectorAll(".pizza__slice")].map((b) => {
      const r = b.getBoundingClientRect(), px = (r.x + r.width / 2 - pie.x) / pie.width * s.w, py = (r.y + r.height / 2 - pie.y) / pie.height * s.h;
      const hit = []; for (let f = 1; f < 7; f++) if (x.getImageData((f % s.cols) * s.w + px, Math.floor(f / s.cols) * s.h + py, 1, 1).data[3] > 200) hit.push(f);
      return hit;
    });
  });
  assert.deepEqual(on, [[1], [2], [3], [4], [5], [6]]);
  const gone = () => page.evaluate(() => [...document.querySelectorAll(".pizza__layer")].map((e) => Number(e.classList.contains("pizza__layer--gone"))));
  const order = [3, 0, 5, 1, 4, 2], off = [0, 0, 0, 0, 0, 0, 0], got = [0, 0]; // any slice he likes, in any order
  for (let k = 0; k < 6; k++) {
    await pause(page);
    // on its middle; on its tip, near the middle of the pizza; on its crust
    const at = await page.evaluate(([i, far]) => {
      const r = document.querySelector(".pizza__pie").getBoundingClientRect(), a = (90 - 60 * i) * Math.PI / 180;
      const x = r.x + r.width * (0.5 + far * Math.cos(a)), y = r.y + r.height * (0.49 - far * Math.sin(a));
      return { x, y, on: !!document.elementFromPoint(x, y).closest(".pizza__slice") };
    }, [order[k], [0.35, 0.12, 0.44][k % 3]]);
    if (k % 3 === 1) assert.ok(!at.on, "the tip of a slice is not under its button, so this tap is the pizza's to judge");
    await page.touchscreen.tap(at.x, at.y);
    off[order[k] + 1] = 1; got[k % 2] += 1;
    await settles(async () => JSON.stringify(await gone()), JSON.stringify(off), "slice " + order[k] + " is gone and no other");
    assert.deepEqual(await frames(page, ".pizza__plate"), got, "and it is on the right plate");
  }
  await page.waitForFunction(() => document.querySelector("#screen-team-pizza").dataset.won === "1");
});

test("🏠 the house goes up piece by piece, 🌉 the stones cross the river and the friends meet, 📦 the worries go in and the lid shuts", async () => {
  await go(page, "team-house");
  await drawn(page, "team-house");
  for (let k = 0; k < 6; k++) {
    assert.equal(await frame(page, "#screen-team-house"), k);
    await pause(page);
    await page.locator("#screen-team-house .house__piece[data-correct]").tap();
    await shows(page, "#screen-team-house", k + 1, "piece " + (k + 1) + " is on the house");
  }
  await go(page, "team-bridge");
  await drawn(page, "team-bridge");
  const who = () => page.evaluate(() => ["l", "r"].map((s) => { const r = document.querySelector(".bridge__hero--" + s).getBoundingClientRect(); return r.x + r.width / 2; }));
  const start = await who();
  for (let k = 0; k < 6; k++) {
    await pause(page);
    await page.locator("#screen-team-bridge .coop__btn[data-correct]").tap();
    await shows(page, "#screen-team-bridge", k + 1, k + 1 + " stones");
    if (k < 5) assert.deepEqual((await who()).map(Math.round), start.map(Math.round), "nobody steps on a bridge that is not finished");
  }
  await page.waitForTimeout(900);
  const end = await who(), mid = (start[0] + start[1]) / 2;
  assert.ok(end[0] > start[0] + 40 && end[1] < start[1] - 40 && end[0] < mid && end[1] > mid, "each comes from their own bank, and they meet in the middle: " + [start, end]);
  await go(page, "worry-box");
  await drawn(page, "worry-box");
  assert.deepEqual(await frames(page, ".worry__cloud"), [0, 1, 2, 3], "four worries, four faces");
  for (let k = 1; k <= 4; k++) {
    await pause(page);
    await page.locator(".worry__cloud[data-toy]").first().tap();
    await shows(page, ".worry__box", k < 4 ? k : 5, k < 4 ? k + " asleep in the box" : "all in, and the lid is down");
  }
});

test("⚖️ Team Balance: the full side hangs low, every pan and block stays on the screen, and even is LEVEL", async () => {
  await go(page, "team-balance");
  await drawn(page, "team-balance");
  const look = () => page.evaluate(() => {
    const b = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; };
    const pan = (s) => { const p = document.querySelector(".bal__pan--" + s), d = b(p.querySelector(".bal__load")); return { load: d, blocks: [...p.querySelectorAll(".bal__block")].map(b), y: d.b }; };
    return { l: pan("l"), r: pan("r"), level: document.querySelector(".bal__scale").classList.contains("bal__scale--level"), w: innerWidth, btn: b(document.querySelector(".bal__add")) };
  });
  for (let round = 0; round < 3; round++) {
    await page.waitForFunction(() => document.querySelector(".bal__add[data-correct]"));
    await page.waitForTimeout(500);
    let v = await look();
    const n = v.l.blocks.length;
    assert.ok(n >= 2 && v.r.blocks.length === 0 && v.l.y > v.r.y + 20, "the full side is down, the empty side is up");
    for (let k = 1; k <= n; k++) {
      await pause(page);
      await page.locator(".bal__add").tap();
      await page.waitForTimeout(470);
      v = await look();
      assert.equal(v.r.blocks.length, k);
      for (const q of v.l.blocks.concat(v.r.blocks)) assert.ok(q.x >= 0 && q.r <= v.w && q.b < v.btn.y, "every block is on the screen, above the button");
      if (k < n) assert.ok(v.l.y > v.r.y + 5 && !v.level, k + " of " + n + ": still leaning");
    }
    assert.ok(v.level && Math.abs(v.l.y - v.r.y) < 1, "even: both pans at one height");
  }
});

test("🙈 six doors in six colors, whoever hides stands inside the doorway, and 🔵 a bubble bobs inside a button that keeps still", async () => {
  await go(page, "peekaboo");
  await drawn(page, "peekaboo");
  assert.deepEqual(await frames(page, "#screen-peekaboo .peek"), [0, 2, 4, 6, 8, 10], "all shut, all different");
  for (const k of [0, 3, 5]) {
    await pause(page);
    await page.locator("#screen-peekaboo .peek").nth(k).tap();
    await settles(async () => (await frames(page, "#screen-peekaboo .peek"))[k], k * 2 + 1, "that door is open");
    await page.waitForTimeout(320);
    const v = await page.evaluate((i) => { const d = document.querySelectorAll("#screen-peekaboo .peek")[i], r = d.getBoundingClientRect(), w = d.querySelector(".peek__who"), g = document.createRange(); g.selectNodeContents(w); const q = (w.querySelector("svg, .cover") || g).getBoundingClientRect(); return { l: (q.x - r.x) / r.width, r: (q.right - r.x) / r.width, t: (q.y - r.y) / r.height, b: (q.bottom - r.y) / r.height, name: d.getAttribute("aria-label") }; }, k);
    assert.ok(v.l > 0.24 && v.r < 0.92 && v.t > 0.05 && v.b < 0.97 && v.r - v.l > 0.3, v.name + " is in the doorway: " + JSON.stringify(v));
    assert.notEqual(v.name, "a door");
  }
  await pause(page);
  await page.locator("#screen-peekaboo .peek").nth(3).tap();
  await settles(async () => (await frames(page, "#screen-peekaboo .peek"))[3], 6, "and shut again");
  await go(page, "bubbles");
  await ready(page);
  const spots = await page.evaluate(async () => { const b = document.querySelector(".bub"), pic = b.querySelector(".pic"), out = [new Set(), new Set()]; for (let k = 0; k < 8; k++) { out[0].add(Math.round(b.getBoundingClientRect().y * 10)); out[1].add(Math.round(pic.getBoundingClientRect().y * 10)); await new Promise((r) => setTimeout(r, 150)); } return out.map((s) => s.size); });
  assert.equal(spots[0], 1, "the button stands still under his finger");
  assert.ok(spots[1] > 3, "the bubble in it bobs");
  await page.locator(".bub").first().tap();
  await settles(async () => (await frames(page, ".bub"))[0], 1, "pop!");
});

test("🃏 the five memory games: a card face down wears a real back, a different one for each kind of game, and face up it is only the picture", async () => {
  const back = (id) => page.evaluate((g) => { const v = getComputedStyle(document.querySelector("#screen-" + g + " .memory-card:not(.flipped)")); return [v.backgroundImage.split(",")[0], v.backgroundPosition.split(",")[0]]; }, id);
  const at = {};
  for (const id of ["memory", "memory-together", "letter-pairs", "word-pairs", "rhyme-pairs"]) {
    await go(page, id);
    const [img, pos] = await back(id);
    assert.match(img, /assets\/toys\/cardback\.webp/, id);
    at[id] = pos;
    // the picture covers the whole card, whatever the card's shape
    const cover = await page.evaluate((g) => { const r = document.querySelector("#screen-" + g + " .memory-card").getBoundingClientRect(), s = window.JoshToys.SHEETS.cardback; return r.width * s.h / s.w - r.height; }, id);
    assert.ok(cover >= 0, id + ": no bare strip at the edge of a card (" + Math.round(cover) + ")");
    await page.locator("#screen-" + id + " .memory-card").first().tap();
    await page.waitForFunction((g) => document.querySelector("#screen-" + g + " .memory-card.flipped"), id);
    assert.doesNotMatch(await page.evaluate((g) => getComputedStyle(document.querySelector("#screen-" + g + " .memory-card.flipped")).backgroundImage, id), /cardback/, "face up, no back");
  }
  assert.deepEqual([at.memory, at["memory-together"], at["letter-pairs"], at["word-pairs"], at["rhyme-pairs"]], ["0px 50%", "0px 50%", "50% 50%", "50% 50%", "100% 50%"].map((v) => v.replace("0px 50%", at.memory)), "a star, a letter block, a note");
  assert.equal(new Set([at.memory, at["letter-pairs"], at["rhyme-pairs"]]).size, 3);
  assert.equal(await page.evaluate(async () => (await fetch("assets/toys/cardback.webp")).status), 200);
});

// where a thing is, in the fractions of the picture (or box) it is drawn on
const within = (p, inner, outer) => p.evaluate(([i, o]) => {
  const e = document.querySelector(i), R = document.querySelector(o).getBoundingClientRect(), g = document.createRange();
  g.selectNodeContents(e);
  const r = (e.querySelector("img, svg") || (e.textContent.trim() ? g : e)).getBoundingClientRect();
  return { l: (r.x - R.x) / R.width, r: (r.right - R.x) / R.width, t: (r.y - R.y) / R.height, b: (r.bottom - R.y) / R.height, m: ((r.y + r.bottom) / 2 - R.y) / R.height };
}, [inner, outer]);
const tap = async (p, sel) => { await pause(p); await p.locator(sel).first().tap(); };

test("🪙 the money: the coins in the piggy add up to its number, a penny and a nickel look different, and each pile shows its own count", async () => {
  await page.evaluate(() => { window.__mpb = window.JoshLogic.makePiggyBank; window.JoshLogic.makePiggyBank = () => ({ price: 7 }); }); // a nickel and two pennies
  await go(page, "piggy-bank");
  await drawn(page, "piggy-bank");
  const Q = "#screen-piggy-bank ";
  const inside = () => page.evaluate((q) => ({ coins: [...document.querySelectorAll(q + ".piggy__coin .cent")].reduce((n, c) => n + parseInt(c.textContent, 10), 0), says: document.querySelector(q + ".piggy__worth").textContent }), Q);
  assert.equal(await frame(page, Q + ".piggy__jar"), 0, "the pig waits");
  for (const coin of ["nickel", "penny", "penny"]) {
    await tap(page, Q + ".coin--" + coin);
    const v = await inside();
    const [has, wants] = v.says.match(/\d+/g).map(Number);
    assert.equal(v.coins, has, "the coins he can see are the cents it says");
    await page.waitForTimeout(500);
    await shows(page, Q + ".piggy__jar", has === wants ? 2 : 0, has + " of " + wants);
  }
  assert.equal(await frame(page, Q + ".piggy__jar"), 2, "5 and 1 and 1 fill it to 7");
  await page.evaluate(() => { window.JoshLogic.makePiggyBank = window.__mpb; });
  const metal = (sel) => page.evaluate((q) => { const e = document.querySelector(q), v = getComputedStyle(e), r = e.getBoundingClientRect(); return { img: v.backgroundImage, at: v.backgroundPosition.split(",")[0], w: r.width, h: r.height }; }, sel);
  // the same two coins in every money game: the nickel is the bigger one, and silver
  for (const [id, penny, nickel] of [["piggy-bank", ".coin--penny .cent", ".coin--nickel .cent"], ["coin-mix", ".coinmix__coin--penny", ".coinmix__coin--nickel"], ["nickel-trade", ".nickel__pile .cent", ".nickel__top .cent"]]) {
    if (id !== "piggy-bank") await go(page, id);
    const a = await metal("#screen-" + id + " " + penny), b = await metal("#screen-" + id + " " + nickel);
    for (const c of [a, b]) { assert.match(c.img, /assets\/toys\/coins\.webp/, id); assert.ok(Math.abs(c.w - c.h) < 1, id + ": a coin is round"); }
    assert.notEqual(a.at, b.at, id + ": two different coins");
    assert.ok(b.w > a.w * 1.15, id + ": the nickel is bigger");
  }
  const piles = await page.evaluate(() => [...document.querySelectorAll("#screen-nickel-trade .nickel__pile")].map((p) => { const R = p.getBoundingClientRect(); const c = [...p.querySelectorAll(".cent")].map((e) => e.getBoundingClientRect()); return { says: p.getAttribute("aria-label"), n: c.length, out: c.filter((r) => r.x < R.x || r.right > R.right || r.y < R.y || r.bottom > R.bottom).length }; }));
  for (const p of piles) { assert.equal(p.says, p.n + " pennies"); assert.equal(p.out, 0, "every penny is on its card"); }
  await go(page, "coin-shop");
  const costs = async () => Number((await page.locator("#screen-coin-shop .coin__price").textContent()).replace(/\D/g, ""));
  let price = await costs();
  if (price < 2) { await page.evaluate(() => document.querySelector("#screen-coin-shop .game__again").click()); price = await costs(); } // (never the same price twice running)
  assert.ok(price >= 2, "fixture: there is a look at it before it is sold (" + price + ")");
  for (let k = 1; k <= price; k++) {
    await tap(page, "#screen-coin-shop .coin__penny[data-correct]");
    if (k === 1) await drawn(page, "coin-shop");
    const at = await page.evaluate(() => { const r = (s) => document.querySelector("#screen-coin-shop " + s).getBoundingClientRect(), S = r(".coin__shop"), up = (y) => (y - S.top) / S.height, g = r(".coin__sticker"), t = r(".coin__price"); return { stands: up(g.bottom), under: up(g.top), left: (g.left - S.left) / S.width, right: (g.right - S.left) / S.width, tag: [(t.left - S.left) / S.width, (t.right - S.left) / S.width, up(t.top), up(t.bottom)], coins: [...document.querySelectorAll("#screen-coin-shop .coin__slot .cent")].map((c) => { const q = c.getBoundingClientRect(); return [(q.left - S.left) / S.width, (q.right - S.left) / S.width, up(q.top), up(q.bottom)]; }) }; });
    // the picture's own places: the awning ends at 31% and the counter's top runs from 67% to 73%; the row on the front is 14% to 86% across, 76% to 92.5% down
    // (once it is sold it jumps for joy: the last look can catch it in the air)
    if (k < price) assert.ok(at.stands > 0.67 && at.stands < 0.74 && at.under > 0.29 && at.left > 0.24 && at.right < 0.76, "what he is buying stands on the counter, under the awning, clear of the flower and the bell: " + JSON.stringify(at));
    assert.ok(at.tag[0] > 0.6 && at.tag[1] < 0.92 && at.tag[2] > 0.3 && at.tag[3] < 0.62, "its price hangs beside it: " + at.tag);
    for (const c of at.coins) assert.ok(c[0] > 0.135 && c[1] < 0.865 && c[2] > 0.755 && c[3] < 0.93, "every place for a penny is in the row on the front: " + c);
    assert.deepEqual(await page.evaluate(() => { const s = [...document.querySelectorAll("#screen-coin-shop .coin__slot .cent")]; return [s.filter((c) => c.classList.contains("cent--penny")).length, s.length]; }), [k, price], "a penny in a ring for each he pays");
  }
  assert.equal(await page.evaluate(async () => (await fetch("assets/toys/coins.webp")).status), 200);
});

test("☁️ the cloud gets right out of the way of the dots, 🥛 the fullest glass IS the fullest picture, 🎭 whoever is behind the curtain stands on the stage", async () => {
  await go(page, "quick-peek");
  await drawn(page, "quick-peek");
  const Q = "#screen-quick-peek ";
  assert.equal(await frame(page, Q + ".qp__cloud"), 0, "asleep over the dots");
  await tap(page, Q + ".qp__cloud");
  await shows(page, Q + ".qp__cloud", 1, "awake, and up");
  await page.waitForTimeout(450);
  const hid = await page.evaluate((q) => { const c = document.querySelector(q + ".qp__cloud .pic").getBoundingClientRect(); return [...document.querySelectorAll(q + ".qp__dot")].filter((d) => { const r = d.getBoundingClientRect(); return r.top + r.height / 2 < c.bottom && r.right > c.left && r.left < c.right; }).length; }, Q);
  assert.equal(hid, 0, "not a dot behind the cloud");

  await go(page, "full-glass");
  await drawn(page, "full-glass");
  for (let k = 0; k < 4; k++) {
    await page.waitForFunction(() => document.querySelector("#screen-full-glass .glass__glass[data-correct]"));
    const v = await page.evaluate(() => { const g = [...document.querySelectorAll("#screen-full-glass .glass__glass")]; return { all: g.map((e) => Number(e.querySelector(".pic").dataset.frame)), right: g.findIndex((e) => e.dataset.correct), full: /FULL/.test(document.querySelector("#screen-full-glass .game__promptText").textContent) }; });
    assert.deepEqual(v.all.slice().sort(), [0, 1, 2], "three different glasses");
    assert.equal(v.all[v.right], v.full ? 2 : 0, (v.full ? "fullest" : "emptiest") + " is the one with " + (v.full ? "the most" : "the least"));
    await tap(page, "#screen-full-glass .glass__glass[data-correct]");
  }

  await go(page, "curtain-peek");
  await drawn(page, "curtain-peek");
  const C = "#screen-curtain-peek ", front = () => page.evaluate((q) => Number(document.querySelector(q + ".curtain__front").dataset.frame), C);
  const seen = () => page.evaluate((q) => { const e = document.querySelector(q + ".curtain__who"), r = e.getBoundingClientRect(), x = r.x + r.width / 2; let n = 0; for (let y = r.y + 1; y < r.bottom; y += 2) if (document.elementsFromPoint(x, y).includes(e)) n += 1; return n; }, C);
  assert.deepEqual([await front(), await seen()], [0, 0], "shut: nobody to be seen");
  let last = 0;
  for (const step of [1, 2, 3]) {
    await tap(page, C + ".curtain__open");
    await settles(front, step, "the curtain goes up a step");
    await page.waitForTimeout(350);
    const now = await seen();
    assert.ok(now > last, "a little more of them each time: " + last + " -> " + now);
    last = now;
  }
  const at = await within(page, C + ".curtain__who", C + ".curtain__stage");
  assert.ok(at.b > 0.74 && at.b < 0.86 && at.t > 0.22 && at.l > 0.15 && at.r < 0.85, "standing on the boards, under the arch: " + JSON.stringify(at));
});

test("🛁 what sinks lies on the sand and what floats lies on top of the water, 🌈 and the bowl holds exactly the paint he poured", async () => {
  await go(page, "sink-float");
  await drawn(page, "sink-float");
  const Q = "#screen-sink-float ";
  const did = new Set();
  for (let k = 0; k < 5; k++) {
    await page.waitForFunction((q) => document.querySelector(q + ".tub__guess[data-correct]"), Q);
    // (the next thing comes up out of the tank and stops over it: 0.9s, and longer on a busy machine)
    let v = null;
    for (let w = 0; w < 50; w++) { await page.waitForTimeout(100); v = await within(page, Q + ".tub__item", Q + ".tub"); if (w > 3 && v.b < 0.12) break; }
    assert.ok(v.b < 0.12, "it waits over the tank: " + JSON.stringify(v));
    const way = await page.locator(Q + ".tub__guess[data-correct]").getAttribute("aria-label");
    await tap(page, Q + ".tub__guess[data-correct]");
    if (await page.evaluate((q) => !!document.querySelector(q).dataset.won, "#screen-sink-float")) break;
    await page.waitForTimeout(910); // it falls for 0.9 s, and the next one comes at 0.95
    v = await page.evaluate((q) => { const c = document.querySelector(q + ".tub__item").className; return /--sink/.test(c) ? "Sinks" : /--float/.test(c) ? "Floats" : "gone"; }, Q);
    if (v !== "gone") assert.equal(v, way);
    did.add(way);
  }
  assert.ok(did.size >= 1);
  // the two places it can come to rest, measured without a race against the next round
  const rest = await page.evaluate((q) => { const i = document.querySelector(q + ".tub__item"), T = document.querySelector(q + ".tub").getBoundingClientRect(), W = document.querySelector(q + ".tub__water").getBoundingClientRect(), out = {}; i.style.transition = "none"; i.textContent = "🦆"; for (const w of ["sink", "float"]) { i.className = "tub__item tub__item--" + w; const g = document.createRange(); g.selectNodeContents(i); const r = g.getBoundingClientRect(); out[w] = { t: (r.y - W.y) / W.height, b: (r.bottom - W.y) / W.height, tank: (r.bottom - T.y) / T.height }; } i.style.transition = ""; return out; }, Q);
  assert.ok(rest.float.t < -0.05 && rest.float.b > 0.1 && rest.float.b < 0.8, "half in and half out of the water: " + JSON.stringify(rest.float));
  assert.ok(rest.sink.t > 0.25 && rest.sink.b > 0.85 && rest.sink.tank < 0.95, "down on the sand, in the tank: " + JSON.stringify(rest.sink));

  await go(page, "color-mix");
  await drawn(page, "color-mix");
  const PAINTS = ["red", "yellow", "blue", "white", "orange", "green", "purple", "pink"], M = "#screen-color-mix ";
  const mixes = await page.evaluate(() => window.JoshContent.MIXES.map((m) => [m.a.name, m.b.name, m.out.name].join()));
  const made = [];
  for (let k = 0; k < 4; k++) {
    await page.waitForFunction((q) => document.querySelector(q + ".mix__choices").hidden && document.querySelectorAll(q + ".mix__pot[data-correct]").length, M);
    await drawn(page, "color-mix");
    assert.equal(await frame(page, M + ".mix__bowl"), 0, "an empty bowl");
    const pots = await page.evaluate((q) => [...document.querySelectorAll(q + ".mix__pot")].map((e) => [e.getAttribute("aria-label").replace(" paint", ""), Number(e.querySelector(".pic").dataset.frame)]), M);
    for (const [name, f] of pots) assert.equal(PAINTS[f], name, "the tin is the paint it says");
    const first = k % 2; // either tin may go first
    await tap(page, M + ".mix__pot:nth-child(" + (first + 1) + ")");
    await shows(page, M + ".mix__bowl", PAINTS.indexOf(pots[first][0]) + 1, pots[first][0] + " in the bowl");
    await tap(page, M + ".mix__pot:nth-child(" + (2 - first) + ")");
    const chips = await page.evaluate((q) => [...document.querySelectorAll(q + ".mix__chip")].map((e) => [e.getAttribute("aria-label"), Number(e.querySelector(".pic").dataset.frame), !!e.dataset.correct]), M);
    for (const [name, f] of chips) assert.equal(PAINTS[f], name);
    const out = chips.find((c) => c[2])[0];
    assert.ok(mixes.includes([pots[0][0], pots[1][0], out].join()), pots.map((p) => p[0]) + " make " + out);
    await shows(page, M + ".mix__bowl", PAINTS.indexOf(out) + 1, "and the bowl shows it");
    made.push(out);
    await tap(page, M + ".mix__chip[data-correct]");
  }
  assert.equal(new Set(made).size, 4, "four mixes, all different");
});

test("🚂 the wagons' words are judged on the color their boards are really PAINTED, and that is the color the page says it is", async () => {
  await page.goto(baseURL + "#home");
  const v = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.wagon, im = new Image();
    im.src = T.srcOf("wagon"); await im.decode();
    const cv = document.createElement("canvas"), x = cv.getContext("2d", { willReadFrequently: true }), w = Math.round(s.w * 0.78), h = Math.round(s.h * 0.4);
    cv.width = w; cv.height = h;
    return T.BOARDS.map((c, k) => {
      x.clearRect(0, 0, w, h);
      x.drawImage(im, (k % s.cols) * s.w + s.w * 0.11, Math.floor(k / s.cols) * s.h + s.h * 0.24, w, h, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, ch = [[], [], []];
      for (let i = 0; i < d.length; i += 4) for (const j of [0, 1, 2]) ch[j].push(d[i + j]);
      return { c, says: [1, 3, 5].map((j) => parseInt(c.slice(j, j + 2), 16)), is: ch.map((a) => a.sort((p, q) => p - q)[a.length >> 1]) };
    });
  });
  assert.equal(v.length, 10);
  for (const b of v) assert.ok(b.is.every((n, j) => Math.abs(n - b.says[j]) <= 10), b.c + " is painted " + b.is);
});

test("🚂 the trains: an engine in front that puffs when the train is whole, one line of wagons on the screen, each the color of its day with its words on its side, and the one he chose is the one that arrives", async () => {
  for (const [id, car] of [["alpha-train", ".at__car"], ["day-train", ".dt__car"], ["month-train", ".dt__car"]]) {
    await go(page, id);
    await drawn(page, id);
    const Q = "#screen-" + id + " ";
    // what each wagon shows and says, and what its words and color should be
    const look = () => page.evaluate(([q, c]) => {
      const T = window.JoshToys, C = window.JoshContent, by = Object.fromEntries([...C.DAYS.map((d) => [d.abbr, d.color]), ...C.MONTHS.map((m) => [m.abbr, m.tint])]);
      return [...document.querySelectorAll(q + c + "," + q + ".wagon--big")].map((w) => {
        const words = w.querySelector(".wagon__words"), says = (words.querySelector(".mt__abbr") || words).textContent, b = w.querySelector(".pic").getBoundingClientRect();
        const g = document.createRange(); g.selectNodeContents(words); const r = g.getBoundingClientRect();
        return { says, big: w.classList.contains("wagon--big"), k: Number(w.querySelector(".pic").dataset.frame), want: says === "?" ? T.WAGONS.length : T.WAGONS.indexOf(by[says] || "#ffd24d"),
          // the board he reads from: between the roof and the wheels, inside its two ends
          on: r.left >= b.left + b.width * 0.03 && r.right <= b.right - b.width * 0.03 && r.top >= b.top + b.height * 0.13 && r.bottom <= b.top + b.height * 0.8, at: [r.left - b.left, r.right - b.left, r.top - b.top, r.bottom - b.top].map(Math.round) + " in " + Math.round(b.width) + "x" + Math.round(b.height) };
      });
    }, [Q, car]);
    for (let k = 0; k < 3; k++) {
      await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]") && document.querySelector(q + ".train__engine").dataset.frame === "0", Q);
      const line = await page.evaluate(([q, c]) => { const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, r: b.right, b: b.bottom }; }; return { eng: r(document.querySelector(q + ".train__engine")), cars: [...document.querySelectorAll(q + c)].map(r), w: innerWidth }; }, [Q, car]);
      assert.ok(line.cars.length >= 4, id);
      assert.ok(line.eng.x >= 0 && line.eng.x < line.cars[0].x && line.cars[line.cars.length - 1].r <= line.w, id + ": the engine leads and nothing runs off the side");
      assert.equal(new Set(line.cars.map((c) => Math.round(c.b))).size, 1, id + ": one line of cars");
      const v = await look();
      assert.equal(v.filter((w) => w.big).length, 3, id + ": three wagons to choose from");
      assert.equal(v.filter((w) => !w.big && w.says === "?").length, 1, id + ": one is empty");
      for (const w of v) { assert.equal(w.k, w.want, id + ": the wagon that says " + w.says); assert.ok(w.on, id + ": " + w.says + " runs off its wagon (" + w.at + ")"); }
      const right = await page.evaluate((q) => document.querySelector(q + ".choice[data-correct] .wagon__words").textContent, Q);
      await tap(page, Q + ".choice[data-correct]");
      await shows(page, Q + ".train", 1, id + ": puff!");
      const after = await page.evaluate(([q, c]) => [...document.querySelectorAll(q + c)].filter((w) => w.classList.contains("pop")).map((w) => w.querySelector(".wagon__words").textContent + ":" + w.classList.contains("wagon--empty")), [Q, car]);
      assert.deepEqual(after, [right + ":false"], id + ": the wagon he chose is the one that arrives");
    }
  }
});

test("🃏 Word Cards wears the pictures too: every deck and game its own, the jumps land on their part of the menu, a short row fills up, and every word on his bedroom wall can be read, as painted", async () => {
  const { c, p } = await open({ reducedMotion: "reduce" });
  try {
    await p.goto(baseURL + "wordcards.html");
    await p.waitForFunction(() => ["tl-cards", "tl-bar"].every((k) => document.documentElement.classList.contains("covers-" + k)) && document.querySelector("#room img") && document.querySelector("#room img").complete);
    // each mark shows the frame of the sheet it asks for, big, inside its button and clear of the words
    const v = await p.evaluate(() => [...document.querySelectorAll("#menu [data-pic], #unit [data-pic]")].map((m) => {
      const T = window.JoshToys, n = m.querySelector(".cover__new"), b = m.closest("button"), st = n && getComputedStyle(n), s = T.SHEETS["tl-cards"];
      if (!n) return { id: m.dataset.pic, none: true };
      const [x, y] = st.backgroundPosition.split(" ").map(parseFloat), rows = Math.ceil(s.n / s.cols);
      const shows = T.TILES.cards[Math.round(y / 100 * (rows - 1)) * s.cols + Math.round(x / 100 * (s.cols - 1))];
      if (!b.getClientRects().length) return { id: m.dataset.pic, shows, on: window.JoshToys.sheetOf(st.backgroundImage) === "tl-cards", away: true, of: b.id };
      const r = n.getBoundingClientRect(), q = b.getBoundingClientRect(), words = [...b.children].filter((e) => !e.contains(m) && e !== m && e.getClientRects().length).map((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); });
      return { id: m.dataset.pic, shows, on: window.JoshToys.sheetOf(st.backgroundImage) === "tl-cards" && st.display !== "none", w: Math.round(r.width), jump: b.classList.contains("jump"), of: b.id || b.textContent.trim().slice(0, 20),
        inside: r.left >= q.left && r.right <= q.right && r.top >= q.top && r.bottom <= q.bottom, clear: words.every((k) => k.right <= r.left + 1 || k.left >= r.right - 1 || k.bottom <= r.top + 1 || k.top >= r.bottom - 1), alone: q.width > 300, name: b.getAttribute("aria-label") || b.textContent };
    }));
    assert.ok(v.length >= 38, "fixture: " + v.length + " pictures on the menu");
    for (const m of v) { assert.ok(!m.none && m.on, JSON.stringify(m)); assert.equal(m.shows, m.id, m.of + " shows the picture of " + m.shows); }
    for (const m of v.filter((x) => !x.away)) assert.ok(m.w >= (m.jump ? 50 : 88) && m.inside && m.clear, JSON.stringify(m));
    const tiles = v.filter((x) => !x.jump && !/^u(cards|match|hear|book|write)$/.test(x.of)).map((x) => x.id);
    assert.equal(new Set(tiles).size, tiles.length, "no two of them wear the same picture");
    // every deck that has a picture to wear wears one: only a number or a letter team is its own
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll("#menu .chip:not(.team), #menu .mode, #menu .all")].filter((b) => !b.querySelector("[data-pic]")).map((b) => b.textContent)), []);
    // a letter team shows the word it is "like", as that word's own card has it
    const like = await p.evaluate(() => [...document.querySelectorAll("#teamGrid .chip, #bossyGrid .chip")].map((b) => { const w = b.querySelector(".nm").textContent.replace("like ", ""); return [w, b.querySelector(".ex").textContent, WORDS.find((x) => x[0] === w)[1]]; }));
    assert.ok(like.length >= 20);
    for (const [w, shows, card] of like) assert.equal(shows, card, "like " + w);
    // the last row never leaves a hole, with the 🔁 pile and without it
    const rows = () => p.evaluate(() => ["enTiles", "zhTiles", "teamGrid", "bossyGrid", "unitGrid", "readGrid", "grid"].map((id) => {
      const g = document.getElementById(id), G = g.getBoundingClientRect(), on = [...g.children].filter((b) => b.tagName === "BUTTON" && b.getClientRects().length).map((b) => b.getBoundingClientRect());
      const last = on.filter((r) => Math.abs(r.top - on[on.length - 1].top) < 4);
      return [id, on.length, Math.abs(Math.min(...last.map((r) => r.left)) - G.left) < 2 && Math.abs(Math.max(...last.map((r) => r.right)) - G.right) < 2];
    }));
    const before = await rows();
    for (const [id, n, full] of before) assert.ok(n && full, id + ": the last of its " + n + " leave a hole");
    // the jumps: one tap, and that part's name is at the top of the screen, under the clock
    for (const k of [0, 1, 2, 3]) {
      await p.evaluate(() => { document.getElementById("menu").scrollTop = 0; });
      await pause(p);
      await p.locator(".jump").nth(k).tap();
      await p.waitForTimeout(60);
      const at = await p.evaluate((i) => { const b = document.querySelectorAll(".jump")[i], h = document.getElementById(b.dataset.to); return { says: b.textContent.trim(), part: h.textContent, y: h.getBoundingClientRect().top }; }, k);
      assert.ok(at.y >= INSET.top - 4 && at.y < INSET.top + 60, at.says + " lands on " + at.part + " at " + Math.round(at.y));
    }
    // every word that lies on the room, on every screen of the page
    let runs = 0;
    const reads = async (id, what) => { await p.waitForTimeout(60); const w = await wordsOnScene(p, id); assert.deepEqual(w.bad, [], what); runs += w.runs; };
    for (let y = 0; y < 5600; y += 640) { await p.evaluate((t) => { document.getElementById("menu").scrollTop = t; }, y); await reads("#menu", "the menu at " + y); }
    await p.evaluate(() => { localStorage.setItem("wc-pile", JSON.stringify(["was", "the"])); localStorage.setItem("wc-hzpile", JSON.stringify(["一"])); });
    for (const [open, id] of [["#allBtn", "#deck"], ["#hanziBtn", "#deck"], ["#writeBtn", "#write"], ["#matchBtn", "#match"], ["#hearBtn", "#hear"], ["#sentEnBtn", "#sent"], ["#learnBtn", "#learn"], ["#storyBtn", "#shelf"], ["#unitGrid .chip", "#unit"]]) {
      await p.reload();
      await p.waitForFunction(() => document.querySelector("#room img") && document.querySelector("#room img").complete);
      if (open === "#allBtn") for (const [g, n, full] of await rows()) { assert.ok(full, g + " with a pile: the last of its " + n + " leave a hole"); if (g === "enTiles" || g === "zhTiles") assert.equal(n, before.find((x) => x[0] === g)[1] + 1, "fixture: the pile is showing"); }
      await p.evaluate((q) => document.querySelector(q).click(), open);
      await p.locator(id).waitFor({ state: "visible" });
      await reads(id, id + " from " + open);
    }
    assert.ok(runs >= 10, "fixture: " + runs + " pieces of writing lie on the room");
  } finally { await c.close(); }
});

test("🧩 a shape puzzle is read off the picture: the toy's shadow, and the hole for a piece, are exactly its own outline and nobody else's", async () => {
  // drawn big and compared dot by dot: how much of the two outlines is shared
  const share = (pairs) => page.evaluate(async (list) => {
    const inkOf = async (svg) => {
      const g = document.getElementById("jart-lit"), im = new Image();
      const alone = svg.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ').replace(/(<svg[^>]*>)/, "$1<defs>" + g.outerHTML + "</defs>");
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(alone); await im.decode();
      const c = document.createElement("canvas"); c.width = c.height = 200;
      const x = c.getContext("2d"); x.drawImage(im, 0, 0, 200, 200);
      const d = x.getImageData(0, 0, 200, 200).data, a = new Uint8Array(40000);
      for (let i = 0; i < 40000; i++) a[i] = d[i * 4 + 3] > 127 ? 1 : 0;
      return a;
    };
    const out = [];
    for (const [a, b] of list) {
      const [p, q] = [await inkOf(a), await inkOf(b)]; let both = 0, any = 0;
      for (let i = 0; i < 40000; i++) { both += p[i] & q[i]; any += p[i] | q[i]; }
      out.push([both / any, any]);
    }
    return out;
  }, pairs);
  for (const [id, asked, answer] of [["shadow-match", ".shape--target", ".choice"], ["piece-fit", ".pf__hole", ".pf__piece"]]) {
    await go(page, id);
    if (id === "piece-fit") { // the mouse is up on its cheese, clear of the hole it nibbled and of the pieces
      await drawn(page, id);
      const Q = "#screen-piece-fit ", mouse = await box(page, Q + ".pf__mouse .pic"), cheese = await box(page, Q + ".pf__card"), hole = await box(page, Q + ".pf__hole");
      assert.equal(await frame(page, Q + ".pf__mouse"), 2, "a mouse");
      assert.ok(mouse.w > 60 && mouse.x > hole.r && mouse.r <= cheese.r && mouse.y >= cheese.y && mouse.b <= cheese.b + 2, "on the cheese, beside the hole");
    }
    for (let k = 0; k < 3; k++) {
      await page.waitForFunction((q) => document.querySelector(q + " [data-correct] svg"), "#screen-" + id);
      const v = await page.evaluate(([i, t, c]) => { const s = document.getElementById("screen-" + i); return { t: s.querySelector(t + " svg").outerHTML, c: [...s.querySelectorAll(c + ".choice, " + c + ".tap")].map((b) => [b.dataset.correct === "1", b.querySelector("svg").outerHTML]) }; }, [id, asked, answer]);
      assert.equal(v.c.length, 3, id);
      const got = await share(v.c.map((c) => [v.t, c[1]]));
      got.forEach(([s, ink], i) => {
        assert.ok(ink > 4000, id + " fixture: something is drawn (" + ink + ")");
        if (v.c[i][0]) assert.ok(s > 0.985, id + ": the right one is " + (s * 100).toFixed(1) + "% the same outline");
        else assert.ok(s < 0.93, id + ": a wrong one is " + (s * 100).toFixed(1) + "% the same outline, too close to tell");
      });
      await tap(page, "#screen-" + id + " .choice[data-correct]");
    }
  }
});

test("🦋 Double It!'s butterfly has as many spots on one wing as on the other, as many as the question says; and the solid he sees is the one it names", async () => {
  // counted on the picture itself: the blue spots, left of its middle and right
  const spots = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.butterfly, img = new Image();
    img.src = T.srcOf("butterfly"); await img.decode();
    const c = document.createElement("canvas"); c.width = s.w; c.height = s.h;
    const x = c.getContext("2d", { willReadFrequently: true }), out = [];
    for (let f = 0; f < s.n; f++) {
      x.clearRect(0, 0, s.w, s.h); x.drawImage(img, -(f % s.cols) * s.w, -Math.floor(f / s.cols) * s.h);
      const d = x.getImageData(0, 0, s.w, s.h).data, seen = new Uint8Array(s.w * s.h), sides = [0, 0];
      const blue = (i) => d[i * 4 + 3] > 200 && d[i * 4 + 2] > 190 && d[i * 4 + 1] > d[i * 4] + 25; // bluer than his purple body
      for (let i = 0; i < seen.length; i++) {
        if (seen[i] || !blue(i)) continue;
        const q = [i]; seen[i] = 1; let n = 0, sx = 0;
        while (q.length) { const p = q.pop(); n += 1; sx += p % s.w; for (const t of [p - 1, p + 1, p - s.w, p + s.w]) if (t >= 0 && t < seen.length && !seen[t] && blue(t)) { seen[t] = 1; q.push(t); } }
        if (n > 250) sides[sx / n < s.w / 2 ? 0 : 1] += 1;
      }
      out.push(sides);
    }
    return out;
  });
  assert.deepEqual(spots, [1, 2, 3, 4, 5].map((n) => [n, n]), "the same on both wings");
  await go(page, "double-up");
  await drawn(page, "double-up");
  const D = "#screen-double-up ";
  for (let k = 0; k < 4; k++) {
    await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), D);
    const v = await page.evaluate((q) => [parseInt(document.querySelector(q + ".game__promptText").textContent, 10), Number(document.querySelector(q + ".choice[data-correct]").textContent)], D);
    assert.equal(v[1], v[0] * 2, "fixture: " + v);
    await shows(page, D + ".double__wings", v[0] - 1, "a butterfly with " + v[0] + " a wing");
    await tap(page, D + ".choice[data-correct]");
  }
  await go(page, "solid-match");
  await drawn(page, "solid-match");
  const names = new Set();
  for (let k = 0; k < 4; k++) {
    await page.waitForFunction(() => document.querySelector("#screen-solid-match .choice[data-correct]"));
    const n = await page.evaluate(() => document.querySelector("#screen-solid-match .solid__label").textContent);
    names.add(n);
    await shows(page, "#screen-solid-match .solid__shape", ["Ball", "Box", "Cone", "Can"].indexOf(n), n);
    await tap(page, "#screen-solid-match .choice[data-correct]");
  }
  assert.ok(names.size >= 2, "fixture: more than one solid was looked at");
});

test("🧰 the chest holds one more jewel for every one they find, 🌷 every pot grows its own flower on the grass, ⭕ and a mark in Tic-Tac-Toe is that player's face", async () => {
  await go(page, "team-treasure");
  await drawn(page, "team-treasure");
  const T = "#screen-team-treasure ";
  for (let k = 1; k <= 6; k++) {
    await tap(page, T + ".find__cell[data-correct]");
    await shows(page, T + ".tt2__chest", k, k + " in the chest");
  }
  await go(page, "garden");
  await ready(page);
  const G = "#screen-garden ";
  assert.deepEqual(await frames(page, G + ".garden__bud"), [0, 0, 0, 0, 0]);
  for (const k of [3, 0]) {
    await pause(page);
    await page.locator(G + ".garden__bud").nth(k).tap();
    await settles(async () => (await frames(page, G + ".garden__bud"))[k], k + 1, "its own flower");
  }
  await pause(page);
  await page.locator(G + ".garden__bud").nth(3).tap();
  await settles(async () => (await frames(page, G + ".garden__bud")).join(), "1,0,0,0,0", "and closed again");
  await go(page, "tic-tac-toe");
  const X = "#screen-tic-tac-toe ";
  const who = () => page.evaluate((q) => document.querySelector(q + ".coop__turn").textContent.trim().split("’")[0], X);
  const art = (sel) => page.evaluate((q) => { const p = document.querySelector(q + " .cover"); return p ? p.className.match(/cover--(bud-\w+)/)[1] : ""; }, sel);
  for (const k of [0, 3, 1, 4]) {
    const name = await who(), face = await art(X + ".coop__turn");
    assert.equal(face, "bud-" + name.toLowerCase(), "the turn line shows whose turn it is");
    await pause(page);
    await page.locator(X + ".ttt__cell").nth(k).tap();
    assert.equal(await page.locator(X + ".ttt__cell").nth(k).getAttribute("aria-label"), name);
    assert.equal(await art(X + ".ttt__cell:nth-child(" + (k + 1) + ")"), face, "the same face in the square");
    assert.notEqual(await who(), name, "and the turn passes");
  }
  await tap(page, X + ".ttt__cell:nth-child(3)");
  assert.deepEqual(await page.evaluate((q) => [...document.querySelectorAll(q + ".ttt__cell")].map((c, i) => c.classList.contains("ttt__cell--won") ? i : -1).filter((i) => i >= 0), X), [0, 1, 2], "the three that won it light up");
});

test("🎆 a firework goes off where his finger is, over the town, and is gone a moment later", async () => {
  await go(page, "fireworks");
  await page.waitForFunction(() => { const i = document.querySelector("#screen-fireworks .place__pic"); return i && i.complete && i.naturalWidth; });
  const sky = await box(page, "#screen-fireworks .fw__sky");
  assert.ok(sky.x <= 0 && sky.r >= PHONE.width && sky.h > 380, "the sky is the whole width of his phone");
  for (const [x, y] of [[90, sky.y + 60], [320, sky.y + 200]]) {
    await pause(page);
    await page.touchscreen.tap(x, y);
    const at = await page.evaluate(() => { const b = [...document.querySelectorAll("#screen-fireworks .fw__burst")].pop(), S = document.querySelector("#screen-fireworks .fw__sky").getBoundingClientRect(); return { x: S.x + parseFloat(b.style.left) / 100 * S.width, y: S.y + parseFloat(b.style.top) / 100 * S.height, sparks: b.querySelectorAll("path").length }; });
    assert.ok(Math.abs(at.x - x) < 2 && Math.abs(at.y - y) < 2, "under his finger: " + JSON.stringify(at));
    assert.ok(at.sparks > 12);
  }
  await page.waitForFunction(() => !document.querySelector("#screen-fireworks .fw__burst"), null, { timeout: 5000 });
});

test("🕐 the clock: the numbers and the hands sit on its face, the hands say the time, and the question never says it for him", async () => {
  await go(page, "clock");
  await drawn(page, "clock");
  const Q = "#screen-clock ";
  const look = () => page.evaluate((q) => {
    const R = document.querySelector(q + ".clock .pic").getBoundingClientRect(), S = window.JoshToys.SHEETS.clock, k = R.width / S.w, cx = R.x + 260 * k, cy = R.y + 323 * k; // the middle of the painted face (tools/toy-art.py)
    const nums = [...document.querySelectorAll(q + ".clock__nums text")].map((t) => { const b = t.getBoundingClientRect(); return { n: Number(t.textContent), dx: b.x + b.width / 2 - cx, dy: b.y + b.height / 2 - cy }; });
    const hand = (w) => { const h = document.querySelector(q + ".clock__hand--" + w), m = h.getScreenCTM(), p = (x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }), t = p(50, Number(h.getAttribute("y2"))); return { deg: (Math.atan2(t.x - cx, cy - t.y) * 180 / Math.PI + 360) % 360, len: Math.hypot(t.x - cx, t.y - cy) }; };
    return { nums, r: 192 * k, hour: hand("hour"), min: hand("min"), right: document.querySelector(q + ".choice[data-correct]").textContent };
  }, Q);
  for (let k = 0; k < 4; k++) {
    await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), Q);
    await page.waitForTimeout(600); // the hands come round
    const v = await look();
    const [h, m] = v.right.split(":").map(Number);
    for (const n of v.nums) {
      const d = Math.hypot(n.dx, n.dy), a = (Math.atan2(n.dx, -n.dy) * 180 / Math.PI + 360) % 360, off = Math.abs(a - (n.n * 30) % 360);
      assert.ok(d < v.r * 0.92 && d > v.r * 0.6 && Math.min(off, 360 - off) < 5, n.n + " is where it belongs on the painted face");
    }
    const far = (a, b) => { const x = Math.abs(a - b) % 360; return Math.min(x, 360 - x); };
    assert.ok(far(v.min.deg, m * 6) < 2 && far(v.hour.deg, (h % 12) * 30 + m / 2) < 2, v.right + ": " + JSON.stringify([v.hour.deg, v.min.deg]));
    assert.ok(v.min.len > v.hour.len * 1.2 && v.min.len < v.r, "the long hand is the minutes, and stays on the face");
    await tap(page, Q + ".choice[data-correct]");
  }
  const said = await page.evaluate(async () => { const A = window.JoshAudio, was = A.say, out = []; A.say = (t) => { out.push(String(t)); }; location.hash = "#home"; await new Promise((r) => setTimeout(r, 200)); document.querySelector("#screen-clock .game__again").click(); location.hash = "#clock"; await new Promise((r) => setTimeout(r, 400)); document.querySelector("#screen-clock .game__replay, #screen-clock .btn-hear, #screen-clock .game__bar button:last-of-type").click(); A.say = was; return out; });
  assert.ok(said.length && said.every((t) => !/\d|half past/i.test(t)), "the question does not tell him the answer: " + said.join(" | "));
  // Set the Clock: the hand goes round the way a clock does, one number at a time
  await go(page, "set-clock");
  const C = "#screen-set-clock ", at = () => page.evaluate((q) => parseFloat(document.querySelector(q + ".clock__hand--hour").style.transform.replace("rotate(", "")), C);
  let last = await at();
  for (let k = 0; k < 13 && !(await page.locator(C + ".setclock__set").isVisible()); k++) {
    await tap(page, C + ".btn-big[data-correct]");
    const now = await at();
    assert.equal(now - last, 30, "one hour on, forwards, past twelve as well");
    last = now;
  }
  assert.ok(await page.locator(C + ".setclock__set").isVisible(), "it got there");
});

test("🚗 Drive Home: the open road is the right one, a blocked card shows what is on it, and the car gets nearer his house each time", async () => {
  await go(page, "drive-home");
  await drawn(page, "drive-home");
  const Q = "#screen-drive-home ";
  const blockers = await page.evaluate(() => window.JoshContent.FORK_BLOCKERS.length);
  const seen = new Set();
  let x = -1;
  for (let k = 0; k < 6; k++) {
    await page.waitForFunction((q) => document.querySelectorAll(q + ".drive__fork").length === 2 && document.querySelector(q + ".drive__fork[data-correct]"), Q);
    await page.waitForTimeout(650);
    const v = await page.evaluate((q) => ({ cards: [...document.querySelectorAll(q + ".drive__fork")].map((b) => ({ f: Number(b.querySelector(".pic").dataset.frame), ok: !!b.dataset.correct })), car: document.querySelector(q + ".drive__car").getBoundingClientRect().x, w: innerWidth }), Q);
    for (const c of v.cards) { assert.equal(c.f < 2, c.ok, "frame " + c.f + (c.ok ? " is an open road" : " is blocked")); assert.ok(c.f < 2 + blockers); seen.add(c.f); }
    if (k % 3) assert.ok(v.car > x + 30, "nearer: " + x + " -> " + v.car); else assert.ok(v.car < v.w * 0.2, "from the start of the street");
    x = v.car;
    await tap(page, Q + ".drive__fork[data-correct]");
  }
  assert.ok([...seen].some((f) => f > 1));
  assert.deepEqual(await page.evaluate(() => window.JoshContent.FORK_BLOCKERS.filter((b) => !window.JoshContent.FORK_BLOCKER_SAY[b])), [], "he is told what is in the way, whatever it is");
});

test("🗺️ Treasure Hunt: the piece turns up exactly where the words said, 🌈 each window is its own season, 🕸️ and a web tears to let a friend out", async () => {
  await go(page, "treasure-map");
  await drawn(page, "treasure-map");
  const T = "#screen-treasure-map ";
  const WORDS = ["under", "on top of", "behind", "next to"];
  assert.deepEqual(await frames(page, T + ".treasure__spot"), [0, 5, 10, 15], "a tree, a rock, a bench, a little house: nothing found yet");
  for (let k = 1; k <= 3; k++) {
    const v = await page.evaluate((q) => ({ says: document.querySelector(q + ".game__promptText").textContent, at: [...document.querySelectorAll(q + ".treasure__spot")].findIndex((b) => b.dataset.correct) }), T);
    const how = WORDS.findIndex((w) => v.says.includes(w));
    await tap(page, T + ".treasure__spot[data-correct]");
    await settles(async () => (await frames(page, T + ".treasure__spot"))[v.at], v.at * 5 + 1 + how, v.says);
    if (k < 3) assert.equal(await page.locator(T + ".treasure__shard--got").count(), k, "and a piece of the map is his");
  }
  await shows(page, T + ".treasure__chest", 6, "three pieces: the treasure");

  await go(page, "seasons");
  await drawn(page, "seasons");
  const W = "#screen-seasons ";
  assert.deepEqual(await page.evaluate((q) => [...document.querySelectorAll(q + ".sw__window")].map((b) => b.getAttribute("aria-label") + b.querySelector(".pic").dataset.frame), W), ["Winter0", "Spring1", "Summer2", "Fall3"]);
  const item = (await page.locator(W + ".sw__item").textContent()).trim();
  const right = await page.evaluate((q) => [...document.querySelectorAll(q + ".sw__window")].findIndex((b) => b.dataset.correct), W);
  await tap(page, W + ".sw__window[data-correct]");
  assert.equal((await page.locator(W + ".sw__window").nth(right).locator(".sw__collected").textContent()).trim(), item, "it stands on that window's sill");

  await go(page, "web-reveal");
  await drawn(page, "web-reveal");
  const R = "#screen-web-reveal ";
  assert.ok((await frames(page, R + ".web__cell")).every((f) => f === 0));
  await tap(page, R + ".web__cell[data-correct]");
  const out = await page.evaluate((q) => { const b = document.querySelector(q + ".web__cell--open"), f = b.querySelector(".web__friend"), R_ = b.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(f); const r = g.getBoundingClientRect(); return { frame: Number(b.querySelector(".pic").dataset.frame), who: f.textContent, dx: Math.abs(r.x + r.width / 2 - R_.x - R_.width / 2), dy: Math.abs(r.y + r.height / 2 - R_.y - R_.height / 2) }; }, R);
  assert.ok(out.frame === 1 && out.who && out.dx < 8 && out.dy < 12, "torn, and the friend is in the middle of it: " + JSON.stringify(out));
});

test("🍽️ Set the Table: every thing goes to its own place on the mat, no two places touch, and 🏅 his prize has him cheering on it", async () => {
  await go(page, "set-table");
  await drawn(page, "set-table");
  const Q = "#screen-set-table ";
  const NAMES = ["the plate", "the cup", "the fork", "the spoon", "the napkin"]; // the order of the pictures
  for (const n of [3, 5]) {
    await page.waitForFunction(([q, k]) => document.querySelectorAll(q + ".table__item:not([disabled])").length === k, [Q, n]);
    await drawn(page, "set-table");
    const v = await page.evaluate((q) => { const M = document.querySelector(q + ".table__outlines").getBoundingClientRect(); return { slots: [...document.querySelectorAll(q + ".table__slot")].map((s) => { const r = s.getBoundingClientRect(); return { name: s.dataset.name, f: Number(s.querySelector(".pic").dataset.frame), x: r.x, y: r.y, r: r.right, b: r.bottom }; }), M: { x: M.x, y: M.y, r: M.right, b: M.bottom } }; }, Q);
    assert.equal(v.slots.length, n);
    for (const s of v.slots) {
      assert.equal(s.f, 5 + NAMES.indexOf(s.name), s.name + ": its place is the shape of it");
      assert.ok(s.x >= v.M.x && s.r <= v.M.r && s.y >= v.M.y && s.b <= v.M.b && s.r - s.x >= 75 && s.b - s.y >= 72, s.name + " has room for a finger, on the table");
      for (const o of v.slots) if (o !== s) assert.ok(o.x >= s.r || s.x >= o.r || o.y >= s.b || s.y >= o.b, s.name + " and " + o.name + " do not touch");
    }
    for (let k = 0; k < n; k++) {
      await tap(page, Q + ".table__item[data-correct]");
      const name = await page.evaluate((q) => document.querySelector(q + ".table__item.held").dataset.name, Q);
      assert.equal(await page.locator(Q + ".table__outlines--go").count(), 1, "the empty places light up");
      await tap(page, Q + '.table__slot[data-name="' + name + '"]');
      await shows(page, Q + '.table__slot[data-name="' + name + '"]', NAMES.indexOf(name), name + " is on the table");
    }
  }
  await go(page, "certificate");
  const C = "#screen-certificate ";
  for (let k = 0; k < 4; k++) await tap(page, C + ".btn-big[data-correct]");
  await page.waitForFunction((q) => document.querySelector(q + ".cert--won"), C);
  assert.equal(await page.locator(C + ".cert__sticker").count(), 3);
  const on = await page.evaluate((q) => { const f = document.querySelector(q + ".cert__face"), a = f.getBoundingClientRect(), c = document.querySelector(q + ".cert").getBoundingClientRect(); return { josh: /bud-josh/.test(f.innerHTML), h: a.height, inside: a.x >= c.x && a.right <= c.right && a.y >= c.y && a.bottom <= c.bottom }; }, C);
  assert.ok(on.josh && on.h > 120 && on.inside, "Josh, big, on his own prize: " + JSON.stringify(on));
});

// what a picture did, frame by frame, while something happened
async function watch(p, sel, act, ms) {
  await p.evaluate((q) => { window.__seq = []; const e = document.querySelector(q); window.__mo = new MutationObserver(() => window.__seq.push(Number(e.dataset.frame))); window.__mo.observe(e, { attributes: true, attributeFilter: ["data-frame"] }); }, sel);
  await act();
  await p.waitForTimeout(ms);
  return p.evaluate(() => { window.__mo.disconnect(); return window.__seq; });
}

test("🤖 Robot Talk: his mouth opens once for every sound, and his arms go up when the word is right", async () => {
  await go(page, "robot-talk");
  await drawn(page, "robot-talk");
  const R = "#screen-robot-talk ", bot = R + ".robot__bot .pic";
  const n = await page.locator(R + ".robot__tile").count();
  const said = await watch(page, bot, () => tap(page, R + ".robot__play"), n * 520 + 500);
  assert.equal(said.filter((f) => f === 1).length, n, "a mouth for each of the " + n + " letters: " + said);
  assert.equal(said[said.length - 1], 0, "and then he listens again: " + said);
  await tap(page, R + ".choice[data-correct]");
  await shows(page, R + ".robot__bot", 2, "hooray");
  await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), R, { timeout: 6000 });
  assert.equal(await frame(page, R + ".robot__bot"), 0, "and he is ready for the next word");
});

test("🐊 Which Is Bigger?: the crocodile turns to the bigger number, opens wide and munches", async () => {
  await go(page, "number-muncher");
  await drawn(page, "number-muncher");
  const M = "#screen-number-muncher ", sides = new Set();
  for (let k = 0; k < 5; k++) {
    const v = await page.evaluate((q) => { const c = [...document.querySelectorAll(q + ".muncher__card")]; return { n: c.map((x) => +x.querySelector(".muncher__num").textContent), at: c.findIndex((x) => x.dataset.correct) }; }, M);
    assert.ok(v.n[v.at] > v.n[1 - v.at], "the flag is on the bigger one: " + v.n);
    const seq = await watch(page, M + ".muncher__gator .pic", () => tap(page, M + ".muncher__card[data-correct]"), 60);
    assert.equal(seq[0], 1, "it opens up: " + seq);
    // his nose is at the right end of the picture, so turned round it is on the left
    const left = await page.evaluate((q) => new DOMMatrix(getComputedStyle(document.querySelector(q + ".muncher__gator")).transform).a < 0, M);
    assert.equal(left, v.at === 0, "he faces the number he eats");
    sides.add(v.at);
    if (k < 4) await page.waitForFunction((q) => document.querySelector(q + ".muncher__card[data-correct]"), M);
  }
  await page.waitForFunction((q) => document.querySelector(q + ".muncher__gator .pic").dataset.frame === "2", M);
});

test("🥁 the drums: a red, a yellow and a blue one, only the one he hits is hit, and the word is drummed once for every part", async () => {
  await go(page, "copy-beat");
  await drawn(page, "copy-beat");
  const C = "#screen-copy-beat ";
  await page.waitForFunction((q) => document.querySelector(q + ".cb__drum[data-correct]"), C, { timeout: 8000 });
  await page.waitForTimeout(300);
  assert.deepEqual(await frames(page, C + ".cb__drum"), [0, 2, 4]);
  const at = await page.evaluate((q) => [...document.querySelectorAll(q + ".cb__drum")].findIndex((b) => b.dataset.correct), C);
  await page.evaluate((q) => { window.__all = []; [...document.querySelectorAll(q + ".cb__drum .pic")].forEach((e, i) => new MutationObserver(() => window.__all.push([i, +e.dataset.frame])).observe(e, { attributes: true, attributeFilter: ["data-frame"] })); }, C);
  await page.locator(C + ".cb__drum").nth(at).tap();
  await page.waitForFunction(() => window.__all.length >= 2);
  assert.deepEqual(await page.evaluate(() => window.__all.slice(0, 2)), [[at, at * 2 + 1], [at, at * 2]], "that drum, struck and then quiet");
  await go(page, "drum-parts");
  await drawn(page, "drum-parts");
  const D = "#screen-drum-parts ", parts = await page.locator(D + ".drum__dot").count();
  const beats = await watch(page, D + ".drum__play .pic", () => tap(page, D + ".drum__play"), parts * 430 + 400);
  assert.equal(beats.filter((f) => f === 1).length, parts, "a beat for each of the " + parts + " parts: " + beats);
  const b = await box(page, D + ".drum__play");
  assert.ok(b.w >= 140 && b.h >= 140, "the drum itself is the button, and big: " + JSON.stringify(b));
});

test("🦆 Duck Pond: as many of them as the story says, every one in the water, and 🦆 the duck with no partner has an umbrella", async () => {
  // the first story is the fullest there is: four frogs and four more
  await go(page, "duck-add");
  await dealt(page, "duck-add", "makeStoryAdd", { a: 4, b: 4, total: 8, who: "frogs", choices: [{ n: 7 }, { n: 8, correct: true }, { n: 6 }] });
  await drawn(page, "duck-add");
  const P = "#screen-duck-add ";
  for (let k = 0; k < 4; k++) {
    await page.waitForTimeout(900); // the second lot has come
    const v = await page.evaluate((q) => {
      const s = document.querySelector(q + ".pond__scene").getBoundingClientRect(), key = document.querySelector(q + ".choice[data-correct]");
      return { n: +key.textContent,
        who: [...document.querySelectorAll(q + ".pond__actor .pic")].map((e) => { const r = e.getBoundingClientRect(); return { f: +e.dataset.frame, x: (r.x + r.width / 2 - s.x) / s.width - 0.5, y: (r.y + r.height / 2 - s.y) / s.height - 0.5, w: r.width }; }) };
    }, P);
    assert.equal(v.who.length, v.n, "he can count them");
    const FRAMES = { ducks: 0, frogs: 3, bees: 5, fish: 6 }, asked = /how many (\w+)\?/.exec(await page.locator(P + ".game__promptText").textContent())[1];
    assert.ok(v.who.every((w) => w.f === FRAMES[asked]), "all of them " + asked + ": " + v.who.map((w) => w.f));
    // the water is an oval, 82% by 80% of the picture
    for (const w of v.who) assert.ok((w.x / 0.41) ** 2 + (w.y / 0.4) ** 2 < 0.8 && w.w > 50, "in the pond, and big enough: " + JSON.stringify(w));
    const now = await frames(page, P + ".pond__actor");
    await tap(page, P + ".choice[data-correct]");
    // every one of them is counted before the next story starts
    const last = await page.evaluate((f) => window.JoshContent.STORY_ACTORS.find((a) => a.pic[0] === f).pic[1], now[0]);
    if (last !== now[0]) await page.waitForFunction(([q, n, f]) => { const a = [...document.querySelectorAll(q + ".pond__actor .pic")]; return a.length === n && a.every((e) => +e.dataset.frame === f); }, [P, now.length, last], { timeout: 4000 });
    if (k < 3) await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), P, { timeout: 6000 });
  }
  await go(page, "partner-up");
  await drawn(page, "partner-up");
  const U = "#screen-partner-up ";
  let odd = 0;
  for (let k = 0; k < 4; k++) {
    const n = await page.locator(U + ".partner__duck").count();
    for (let j = 0; j < Math.floor(n / 2) * 2; j++) await page.locator(U + ".partner__duck[data-correct]").first().evaluate((e) => e.click());
    const f = await frames(page, U + ".partner__duck");
    assert.equal(f.filter((x) => x === 1).length, Math.floor(n / 2) * 2, n + " ducks: everyone with a partner is happy: " + f);
    assert.equal(f.filter((x) => x === 2).length, n % 2, "and one is left over only when it is odd: " + f);
    odd += n % 2;
    if (k < 3) await page.waitForFunction((q) => { const d = document.querySelectorAll(q + ".partner__duck"); return d.length && [...d].every((b) => !b.disabled); }, U, { timeout: 6000 });
  }
});

test("🦆 Duck Pond: a quick right answer brings the rest of them at once, so there are that many to be counted", async () => {
  await go(page, "duck-add");
  await dealt(page, "duck-add", "makeStoryAdd", { a: 2, b: 5, total: 7, who: "ducks", choices: [{ n: 6 }, { n: 7, correct: true }, { n: 8 }] });
  const n = await page.evaluate(async () => { // sooner than the second lot swims in by itself (0.65s)
    const s = document.querySelector("#screen-duck-add"), all = () => s.querySelectorAll(".pond__actor").length, out = [all()];
    s.querySelector(".choice[data-correct]").click(); out.push(all());
    await new Promise((ok) => setTimeout(ok, 1000)); out.push(all());
    return out;
  });
  assert.deepEqual(n, [2, 7, 7], "two, then all seven with the tap, and nobody comes twice");
});

test("🐸 Number Line Hop: a frog waits on the pad with no number, off to the side of it, and hops when the number is there", async () => {
  await go(page, "line-hop");
  await drawn(page, "line-hop");
  const L = "#screen-line-hop ";
  const v = await page.evaluate((q) => {
    const t = [...document.querySelectorAll(q + ".line__tile")], ink = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
    const f = document.querySelector(q + ".line__frog").getBoundingClientRect();
    return { nums: t.map((x) => x.querySelector(".line__num").textContent), at: t.findIndex((x) => x.querySelector(".line__frog")), frogs: document.querySelectorAll(q + ".line__frog").length,
      clear: ink(document.querySelector(q + ".line__tile--blank .line__num")).top - f.bottom, on: t.map((x) => { const r = x.getBoundingClientRect(); return f.x + f.width / 2 > r.x && f.x + f.width / 2 < r.right; }) };
  }, L);
  assert.equal(v.frogs, 1); assert.equal(v.nums[v.at], "?"); assert.equal(v.on.indexOf(true), v.at, "he stands on that pad");
  assert.ok(v.clear > -14, "he does not stand on the question mark: " + v.clear);
  const want = await page.evaluate((q) => document.querySelector(q + ".choice[data-correct]").textContent, L);
  const seq = await watch(page, L + ".line__frog", () => tap(page, L + ".choice[data-correct]"), 300);
  assert.equal(seq[0], 4, "up he goes: " + seq);
  assert.equal(await page.evaluate(([q, i]) => document.querySelectorAll(q + ".line__num")[i].textContent, [L, v.at]), want);
});

test("⚖️ Heavy or Light?: the heavy one's end goes down, and each thing sits on its own end of the plank", async () => {
  const seen = new Set();
  await go(page, "seesaw");
  await drawn(page, "seesaw");
  const W = "#screen-seesaw ";
  for (let k = 0; k < 4; k++) {
    await page.waitForTimeout(700); // it has tipped
    const v = await page.evaluate(async (q) => {
      const T = window.JoshToys, s = T.SHEETS.seesaw, pic = document.querySelector(q + ".seesaw .pic"), f = +pic.dataset.frame, P = pic.getBoundingClientRect();
      const img = new Image(); img.src = T.srcOf("seesaw"); await img.decode();
      const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d"); x.drawImage(img, 0, -f * s.h);
      const d = x.getImageData(0, 0, s.w, s.h).data;
      const topAt = (u) => { const px = Math.round(u * s.w); for (let y = 0; y < s.h; y++) if (d[(y * s.w + px) * 4 + 3] > 200) return P.y + y / s.h * P.height; return null; };
      const pans = [...document.querySelectorAll(q + ".seesaw__pan")].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, x: (r.x + r.width / 2 - P.x) / P.width, b: r.bottom }; });
      return { f, pans: pans.map((p) => ({ t: p.t, gap: topAt(Math.min(0.96, Math.max(0.04, p.x))) - p.b })), heavy: window.JoshContent.WEIGHT_PAIRS.find((p) => pans.every((n) => n.t === p.heavy || n.t === p.light)).heavy };
    }, W);
    const side = v.pans.findIndex((p) => p.t === v.heavy);
    assert.equal(v.f, side === 0 ? 0 : 2, v.heavy + " is heavier, so its end is down");
    v.pans.forEach((p) => assert.ok(Math.abs(p.gap) < 13, p.t + " sits on its end of the plank, not over it or through it: " + p.gap));
    seen.add(v.f);
    await tap(page, W + ".choice[data-correct]");
    if (k < 3) await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), W);
  }
});

test("📐 How Tall?: the giraffe really is as many blocks high as he counts, the first block goes on the ground, and they stand on each other", async () => {
  await go(page, "how-tall");
  await drawn(page, "how-tall");
  const H = "#screen-how-tall ";
  for (let k = 0; k < 3; k++) {
    await page.waitForFunction((q) => document.querySelector(q + ".tall__add[data-correct]") && !document.querySelector(q + ".tall__slot--on"), H);
    const n = await page.locator(H + ".tall__slot").count();
    for (let j = 1; j <= n; j++) {
      const on = await page.evaluate((q) => { document.querySelector(q + ".tall__add").click(); return [...document.querySelectorAll(q + ".tall__slot")].map((s) => ({ on: s.classList.contains("tall__slot--on"), y: s.getBoundingClientRect().y })).sort((a, b) => b.y - a.y).map((s) => s.on); }, H);
      assert.deepEqual(on, Array.from({ length: n }, (_, i) => i < j), "block " + j + " goes on top of the ones before it");
    }
    await page.waitForTimeout(450); // the last one has landed
    const v = await page.evaluate(async (q) => {
      const T = window.JoshToys;
      const inkOf = async (pic) => { // top and bottom of what is really painted, on the screen (its soft shadow is not it)
        const id = pic.dataset.pic, s = T.SHEETS[id], f = +pic.dataset.frame, img = new Image(); img.src = T.srcOf(id); await img.decode();
        const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d"); x.drawImage(img, -(f % s.cols) * s.w, -Math.floor(f / s.cols) * s.h);
        const d = x.getImageData(0, 0, s.w, s.h).data; let t = s.h, b = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 215) { const y = Math.floor(i / 4 / s.w); t = Math.min(t, y); b = Math.max(b, y); }
        const r = pic.getBoundingClientRect(); return { t: r.y + t / s.h * r.height, b: r.y + b / s.h * r.height };
      };
      const col = document.querySelector(q + ".tall__col").getBoundingClientRect(), thing = await inkOf(document.querySelector(q + ".tall__thing .pic"));
      const blocks = []; for (const e of document.querySelectorAll(q + ".tall__slot .pic")) blocks.push(await inkOf(e));
      return { col: { t: col.y, b: col.bottom }, thing, blocks: blocks.sort((a, b) => b.b - a.b), name: document.querySelector(q + ".game__promptText").textContent, f: +document.querySelector(q + ".tall__thing .pic").dataset.frame, names: window.JoshContent.TALL_THINGS.map((t) => t.name) };
    }, H);
    const one = (v.col.b - v.col.t) / n;
    assert.ok(v.name.includes(v.names[v.f]), "the picture is the " + v.names[v.f] + ": " + v.name);
    assert.ok(Math.abs((v.thing.b - v.thing.t) / one - n) < 0.25, "it is " + ((v.thing.b - v.thing.t) / one).toFixed(2) + " blocks high, and he counts " + n);
    assert.ok(Math.abs(v.thing.b - v.col.b) < 7, "both stand on the same ground");
    for (let j = 1; j < n; j++) assert.ok(Math.abs(v.blocks[j - 1].b - v.blocks[j].b - one) < 2 && v.blocks[j].b >= v.blocks[j - 1].t - 1, "no gap under block " + (j + 1));
  }
});

test("🔔 Music Pad: six bells, each its own color, and the one he taps rings", async () => {
  await go(page, "music-pad");
  await drawn(page, "music-pad");
  const B = "#screen-music-pad ";
  assert.deepEqual(await frames(page, B + ".music__pad"), [0, 2, 4, 6, 8, 10]);
  for (const i of [4, 0]) {
    const seq = await watch(page, B + ".music__pad:nth-child(" + (i + 1) + ") .pic", () => tap(page, B + ".music__pad:nth-child(" + (i + 1) + ")"), 700);
    assert.deepEqual(seq, [i * 2 + 1, i * 2], "it rings and is quiet again");
  }
});

test("🏝️ Make an Island: sea all round and land in the middle, then the other way about, all from the middle of the picture", async () => {
  await go(page, "landform-maker");
  await drawn(page, "landform-maker");
  const I = "#screen-landform-maker ";
  // what is under the middle square and under the eight round it, on the picture itself
  const under = () => page.evaluate(async (q) => {
    const T = window.JoshToys, s = T.SHEETS.landform, pic = document.querySelector(q + ".lf__wrap .pic"), f = +pic.dataset.frame, P = pic.getBoundingClientRect(), img = new Image(); img.src = T.srcOf("landform"); await img.decode();
    const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d"); x.drawImage(img, -(f % s.cols) * s.w, -Math.floor(f / s.cols) * s.h);
    // and all the way round the edge of the picture
    let rim = 0; const N = 120; for (let k = 0; k < N; k++) { const a = 2 * Math.PI * k / N, m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); const d = x.getImageData(s.w * (0.5 + 0.47 * Math.cos(a) / m), s.h * (0.5 + 0.47 * Math.sin(a) / m), 1, 1).data; if (d[2] > d[0] + 40 && d[2] > d[1] - 10) rim += 1 / N; }
    return { f, rim, at: [...document.querySelectorAll(q + ".lf__cell")].map((e) => { const r = e.getBoundingClientRect(); let blue = 0, n = 0; for (let a = 0.1; a < 1; a += 0.2) for (let b = 0.1; b < 1; b += 0.2) { const d = x.getImageData((r.x + r.width * a - P.x) / P.width * s.w, (r.y + r.height * b - P.y) / P.height * s.h, 1, 1).data; n += 1; if (d[2] > d[0] + 40 && d[2] > d[1] - 10) blue += 1; } return blue / n; }) };
  }, I);
  for (const [k, sea] of [[0, true], [1, false], [2, true]]) {
    await page.waitForFunction((q) => document.querySelector(q + ".lf__cell[data-correct]"), I);
    const a = await under();
    assert.ok(a.at.every((w) => (sea ? w > 0.8 : w < 0.1)), "round " + k + " starts as nothing but " + (sea ? "sea" : "grass") + ": " + a.at.map((w) => w.toFixed(1)));
    await tap(page, I + ".lf__cell:nth-child(5)");
    await shows(page, I + ".lf__wrap", a.f + 1);
    const b = await under();
    assert.ok(sea ? b.at[4] < 0.25 : b.at[4] > 0.6, "the middle is " + (sea ? "land" : "water") + " now: " + b.at[4]);
    assert.ok(sea ? b.rim > 0.9 : b.rim < 0.1, "and it is still all " + (sea ? "water" : "land") + " around, right round the edge: " + b.rim.toFixed(2));
  }
});

test("🎲 Story Dice: every picture lands inside the white front of its own die", async () => {
  await go(page, "story-dice");
  await drawn(page, "story-dice");
  const S = "#screen-story-dice ";
  assert.deepEqual(await frames(page, S + ".sdice__box"), [0, 1, 2]);
  for (let k = 0; k < 4; k++) {
    await tap(page, S + ".sdice__roll");
    await page.waitForTimeout(500);
    const v = await page.evaluate(async (q) => {
      const T = window.JoshToys, s = T.SHEETS.die, img = new Image(); img.src = T.srcOf("die"); await img.decode();
      const c = document.createElement("canvas"); c.width = s.w * 3; c.height = s.h; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
      return [...document.querySelectorAll(q + ".sdice__box")].map((b, i) => {
        const P = b.querySelector(".pic").getBoundingClientRect(), F = b.querySelector(".sdice__face"), kid = F.firstElementChild;
        let r; if (kid) r = kid.getBoundingClientRect(); else { const g = document.createRange(); g.selectNodeContents(F); r = g.getBoundingClientRect(); }
        const m = Math.min(r.width, r.height) * 0.42, X = r.x + r.width / 2, Y = r.y + r.height / 2;
        return [[-m, -m], [m, -m], [-m, m], [m, m], [0, 0]].map(([dx, dy]) => { const d = x.getImageData(i * s.w + (X + dx - P.x) / P.width * s.w, (Y + dy - P.y) / P.height * s.h, 1, 1).data; return Math.min(d[0], d[1], d[2]) > 200 && d[3] > 250; });
      });
    }, S);
    v.forEach((c, i) => assert.ok(c.every(Boolean), "die " + (i + 1) + ", roll " + (k + 1) + ": the picture is on the white: " + c));
  }
});

test("🧺 Tidy Up: each home is the right one, and the thing he put away is in it; 🙈 behind a bush with something sticking out is a friend", async () => {
  await go(page, "tidy-up");
  await drawn(page, "tidy-up");
  const T = "#screen-tidy-up ", HOMES = ["box", "shelf", "art", "laundry"];
  assert.deepEqual(await page.evaluate((q) => [...document.querySelectorAll(q + ".tidy__bin")].map((b) => [b.dataset.home, +b.querySelector(".pic").dataset.frame]), T), HOMES.map((h, i) => [h, i * 2]));
  for (let k = 0; k < 4; k++) {
    await tap(page, T + ".tidy__toy[data-correct]");
    const home = await page.evaluate((q) => document.querySelector(q + ".tidy__toy.held").dataset.home, T);
    await tap(page, T + '.tidy__bin[data-home="' + home + '"]');
    await shows(page, T + '.tidy__bin[data-home="' + home + '"]', HOMES.indexOf(home) * 2 + 1, "it is in the " + home);
  }
  await go(page, "hide-seek");
  await drawn(page, "hide-seek");
  const H = "#screen-hide-seek ";
  const v = await page.evaluate((q) => [...document.querySelectorAll(q + ".scene__zone")].map((b) => {
    const p = b.querySelector(".hide__peek"), bush = b.querySelector(".pic").getBoundingClientRect();
    if (!p) return { hiding: !!b.dataset.correct, out: null };
    const g = document.createRange(); g.selectNodeContents(p); const r = g.getBoundingClientRect();
    return { hiding: !!b.dataset.correct, out: bush.y + bush.height * 0.2 - r.y, tall: r.height };
  }), H);
  assert.equal(v.length, 6);
  assert.equal(v.filter((s) => s.hiding).length, 4);
  for (const s of v) { assert.equal(s.out !== null, s.hiding, "something sticks out only where somebody is"); if (s.hiding) assert.ok(s.out > s.tall * 0.35, "and enough of it to know what it is: " + JSON.stringify(s)); }
  await tap(page, H + ".scene__zone:not([data-correct])");
  assert.equal(await page.locator(H + ".hide__face").count(), 0, "nobody there");
  for (let k = 1; k <= 3; k++) {
    await tap(page, H + ".scene__zone[data-correct]");
    await settles(() => page.locator(H + ".hide__face").count(), k, "up comes a face");
  }
  assert.equal(await page.locator(H + ".hide__spot--found .hide__peek").count(), 0);
});

test("🕸️ the two web games: the bug he taps is the one in the web, and each baddie keeps being that baddie", async () => {
  await go(page, "thwip-web");
  await drawn(page, "thwip-web");
  const W = "#screen-thwip-web ";
  assert.deepEqual(await frames(page, W + ".thwip__bug"), [0, 2, 4, 0, 2, 4]);
  for (const i of [4, 0]) { await tap(page, W + ".thwip__bug:nth-child(" + (i + 1) + ")"); await shows(page, W + ".thwip__bug:nth-child(" + (i + 1) + ")", (i % 3) * 2 + 1); }
  assert.deepEqual(await frames(page, W + ".thwip__bug"), [1, 2, 4, 0, 3, 4], "and nobody else");
  await go(page, "thwip-villains");
  await drawn(page, "thwip-villains");
  const V = "#screen-thwip-villains ";
  const names = await page.evaluate(() => window.JoshContent.VILLAINS.map((v) => v.name));
  assert.equal(names.length, 6);
  const who = await page.evaluate((q) => [...document.querySelectorAll(q + ".villain")].map((b) => [b.getAttribute("aria-label"), +b.querySelector(".pic").dataset.frame]), V);
  who.forEach(([n, f]) => assert.equal(f, names.indexOf(n) * 2, n + " is loose"));
  await tap(page, V + ".villain:nth-child(3)");
  await shows(page, V + ".villain:nth-child(3)", who[2][1] + 1, who[2][0] + " is in the web");
});

test("🧱 the tower of ten: every number on the front of its own block, one color each, no gaps; 🏎️ and each driver sits in his own car", async () => {
  await go(page, "team-build");
  const B = "#screen-team-build ";
  for (let k = 0; k < 10; k++) await page.evaluate((q) => document.querySelector(q + ".coop__btn[data-correct]").click(), B);
  await page.waitForTimeout(500);
  const v = await page.evaluate((q) => [...document.querySelectorAll(q + ".build__block")].map((b) => { const r = b.getBoundingClientRect(), n = b.querySelector(".build__n").getBoundingClientRect(); return { n: +b.textContent, f: +b.querySelector(".pic").dataset.frame, t: r.y, b: r.bottom, off: Math.hypot(n.x + n.width / 2 - r.x - r.width / 2, n.y + n.height / 2 - r.y - r.height / 2) }; }), B);
  assert.deepEqual(v.map((x) => x.n), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], "ten at the top, one on the ground");
  v.forEach((x, i) => { assert.equal(x.f, x.n - 1); assert.ok(x.off < 3, "number " + x.n + " is in the middle of its block: " + x.off); if (i) assert.ok(Math.abs(v[i - 1].b - x.t) < 1.5, "block " + v[i - 1].n + " stands on block " + x.n); });
  // Build a Number stacks the same blocks, and the last one turns the tower into its number friend
  await go(page, "number-builder");
  const N = "#screen-number-builder ", want = await page.evaluate((q) => +document.querySelector(q + ".build__target").textContent, N);
  for (let k = 1; k <= want; k++) {
    await page.evaluate((q) => document.querySelector(q + "[data-correct]").click(), N);
    const up = await page.evaluate((q) => [...document.querySelectorAll(q + ".build__block")].map((b) => [+b.textContent, +b.querySelector(".pic").dataset.frame]), N);
    assert.deepEqual(up, k < want ? Array.from({ length: k }, (_, i) => [k - i, k - i - 1]) : [], "after " + k + " of " + want);
  }
  assert.equal(await page.locator(N + ".build__friend").count(), 1, "the tower is a friend now");
  await page.waitForFunction((q) => { const f = document.querySelector(q + ".build__friend"); return f.querySelector(".cover") && f.getAnimations({ subtree: true }).every((a) => a.playState === "finished"); }, N); // he has landed (he jumps in, and is bigger on the way)
  const end = await page.evaluate((q) => { const s = document.querySelector(q.trim()), at = (e) => s.querySelector(e).getBoundingClientRect(), f = at(".build__friend .cover"); return { g: +s.querySelector(".tower > .pic").dataset.frame, on: s.querySelectorAll(".tower__mark.is-on").length, buddy: getComputedStyle(s.querySelector(".tower .game__mascot")).visibility, fits: f.left >= 0 && f.right <= innerWidth + 1, hides: f.width < 100 || f.left < at(".tower__marks").right }; }, N);
  assert.deepEqual(end, { g: 1, on: want, buddy: "hidden", fits: true, hides: false }, "the giraffe is glad, her ruler is lit up to the number, and only the number friend stands on the plate");
  await go(page, "friend-race");
  await drawn(page, "friend-race");
  const R = "#screen-friend-race ";
  const cars = await page.evaluate((q) => [...document.querySelectorAll(q + ".race__token")].map((t) => { const c = t.querySelector(".pic").getBoundingClientRect(), d = t.querySelector(".race__driver").getBoundingClientRect(), l = t.parentElement.getBoundingClientRect(); return { f: +t.querySelector(".pic").dataset.frame, inX: (d.x + d.width / 2 - c.x) / c.width, sits: (d.bottom - c.y) / c.height, inLane: c.x >= l.x - 1 && c.right <= l.right + 1 && c.bottom <= l.bottom + 1 }; }), R);
  assert.deepEqual(cars.map((c) => c.f), [0, 1], "a red car and a blue one");
  cars.forEach((c) => assert.ok(c.inX > 0.3 && c.inX < 0.62 && c.sits > 0.4 && c.sits < 0.75 && c.inLane, "he sits in it: " + JSON.stringify(c)));
});

// ---- following a line, and the pieces many games share (part 9) ----
// (its own list: an earlier test has a `__said`, and takes its listener away again)
const said = (p) => p.evaluate(() => { if (!window.__heard) { window.__heard = []; const A = window.JoshAudio, say = A.say; A.say = function (t, o) { window.__heard.push(t); return say.call(A, t, o); }; } return window.__heard.splice(0); });
// where things are on the paper: the ink's last point, the crayon's own tip, the next dot
const paper = (p, S) => p.evaluate((q) => {
  const el = document.querySelector(q + ".tr"), r = el.getBoundingClientRect(), d = el.querySelector(".tr__ink").getAttribute("d");
  const pts = [...d.matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)].map((m) => [r.x + +m[1] * r.width / 100, r.y + +m[2] * r.height / 100]);
  const t = el.querySelector(".tr__tip").getBoundingClientRect(), dot = el.querySelector(".tr__dot--next"), b = dot && dot.getBoundingClientRect();
  return { r: { x: r.x, y: r.y, w: r.width, h: r.height }, n: pts.length, end: pts[pts.length - 1] || null, tip: [t.x + t.width * 0.08, t.y + t.height * 0.92], dot: b && [b.x + b.width / 2, b.y + b.height / 2], step: +(el.dataset.step || 0), done: el.classList.contains("tr--done") };
}, S);

test("✏️ the waiting crayon never lies across the words: not the question, and not the word he is writing", async () => {
  const seen = {};
  for (const id of ["letter-maker", "little-letters", "number-maker", "dot-dot", "abc-dots"]) {
    for (let k = 0; k < 4; k++) { // the numbers and the dot pictures start where they start
      await go(page, id);
      if (k) await page.evaluate((q) => document.getElementById("screen-" + q).__start(), id);
      await page.waitForSelector("#screen-" + id + " .tr__tip--rest .pic__sheet");
      const over = await page.evaluate((q) => {
        const s = document.getElementById("screen-" + q), a = s.querySelector(".tr__tip").getBoundingClientRect(), d = s.querySelector(".tr__dot--next").getBoundingClientRect();
        const words = [...s.querySelectorAll(".game__promptText, .tr-word__slot")].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }).filter((r) => r.width);
        const near = Math.min(...[[a.left, a.top], [a.left, a.bottom]].map(([x, y]) => Math.hypot(x - d.left - d.width / 2, y - d.top - d.height / 2)));
        return { hit: words.some((r) => r.left < a.right - 6 && r.right > a.left + 6 && r.top < a.bottom - 6 && r.bottom > a.top + 6), under: s.querySelector(".tr__tip").classList.contains("tr__tip--under"), near };
      }, id);
      assert.ok(!over.hit, id + ": the crayon covers a word");
      assert.ok(over.near < 48, id + ": …and still points at the first dot (" + over.near.toFixed(0) + "px)");
      seen[over.under] = 1;
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), ["false", "true"], "fixture: dots near the top and dots lower down");
});

test("✏️ Letter Maker: his own name first; every tap draws the next stroke with the crayon's TIP on the line, and the word fills up", async () => {
  await page.evaluate(() => localStorage.removeItem("josh-won-letter-maker"));
  await page.goto(baseURL, { waitUntil: "load" }); // a page where he has not written a word yet
  await said(page);
  await go(page, "letter-maker");
  await drawn(page, "letter-maker");
  const L = "#screen-letter-maker ";
  // the crayon's point really is where the page thinks it is (8% in, 8% up), in every color
  const tips = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.crayon, img = new Image(); img.src = T.srcOf("crayon"); await img.decode();
    return [...Array(s.n).keys()].map((f) => {
      const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d");
      x.drawImage(img, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      const d = x.getImageData(0, 0, s.w, s.h).data; let best = -1e9, at = null;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 120) { const px = ((i - 3) / 4) % s.w, py = Math.floor((i - 3) / 4 / s.w); if (py - px > best) { best = py - px; at = [px / s.w, py / s.h]; } }
      return at;
    });
  });
  for (const [x, y] of tips) assert.ok(Math.abs(x - 0.08) < 0.035 && Math.abs(y - 0.92) < 0.035, "the crayon's point: " + x.toFixed(3) + ", " + y.toFixed(3));
  const word = "JOSH", stops = await page.evaluate((w) => [...w].map((ch) => window.JoshTrace.stopsOf(window.JoshContent.STROKES[ch]).length), word);
  for (let k = 0; k < 4; k++) {
    await page.waitForFunction(([q, c]) => document.querySelector(q + ".game__promptText").textContent.includes("letter " + c), [L, word[k]]);
    assert.deepEqual(await page.evaluate((q) => [...document.querySelectorAll(q + ".tr-word__slot")].map((s) => (s.classList.contains("tr-word__slot--done") ? "done" : s.classList.contains("tr-word__slot--now") ? "now" : "")), L), [0, 1, 2, 3].map((i) => (i < k ? "done" : i === k ? "now" : "")), "the word so far");
    let ink = 0;
    for (let i = 0; i < stops[k]; i++) {
      await tap(page, L + ".tr__dot[data-correct]");
      await page.waitForTimeout(650);
      const v = await paper(page, L);
      assert.equal(v.step, i + 1, word[k] + ": one stop a tap");
      if (i) { assert.ok(v.n > ink, "more ink: " + ink + " -> " + v.n); assert.ok(Math.hypot(v.end[0] - v.tip[0], v.end[1] - v.tip[1]) < 6, "the crayon is where its line ends: " + JSON.stringify([v.end, v.tip])); }
      ink = v.n;
    }
  }
  await page.waitForFunction((q) => document.querySelector(q).dataset.won === "1", L.trim());
  const lines = (await said(page)).join(" | ");
  assert.match(lines, /Let's write Josh! J\./); assert.match(lines, /Now write O\..*Now write S\..*Now write H\..*You wrote Josh!/);
  // …and next time, another word, with its own picture
  await page.waitForTimeout(600);
  await page.locator(L + ".game__again").tap();
  await page.waitForFunction((q) => document.querySelectorAll(q + ".tr-word__slot").length && !document.querySelector(q + ".tr-word__slot--done"), L);
  assert.notEqual(await page.evaluate((q) => document.querySelector(q + ".tr-word").getAttribute("aria-label"), L), "Josh");
});

test("👆 a real finger writes: the line follows it, wobbles and all; a scribble across the paper, a tap beside the dot or a second finger draws nothing", async () => {
  const { c, p } = await open();
  await p.goto(baseURL + "#letter-maker", { waitUntil: "load" });
  await drawn(p, "letter-maker");
  const L = "#screen-letter-maker ", cdp = await fingers(c, p);
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const line = await p.evaluate(() => window.JoshTrace.stopsOf(window.JoshContent.STROKES.J).flatMap((s) => (s.line.length ? s.line : [[s.x, s.y]])));
  let v = await paper(p, L);
  const at = (q, w) => [v.r.x + q[0] / 100 * v.r.w + (w || 0), v.r.y + q[1] / 100 * v.r.h];
  // beside the dot: it only shows him where to go
  await p.touchscreen.tap(v.r.x + 60, v.r.y + 60);
  assert.equal((await paper(p, L)).step, 0, "a tap on the paper is not the dot");
  assert.ok(await p.evaluate((q) => document.querySelector(q + ".tr__dot").classList.contains("tr__dot--here"), L), "the dot waves");
  // a scribble that never goes near the start
  await touch("touchStart", [[v.r.x + 40, v.r.y + 60]]);
  for (let k = 0; k < 12; k++) await touch("touchMove", [[v.r.x + 40 + k * 8, v.r.y + 60 + k * 14]]);
  await touch("touchEnd", []);
  assert.deepEqual([(await paper(p, L)).step, (await paper(p, L)).n], [0, 0], "a scribble is not a letter");
  // half of it, then he lets go: it waits, and nothing scrolled
  const half = Math.floor(line.length * 0.4);
  await touch("touchStart", [at(line[0])]);
  for (let k = 1; k < half; k++) await touch("touchMove", [at(line[k], 18 * Math.sin(k))]);
  await p.waitForTimeout(120);
  const mid = await paper(p, L);
  assert.ok(mid.step === 1 && mid.n > 8, "the line is under his finger: " + JSON.stringify(mid));
  const f = at(line[half - 1]);
  assert.ok(Math.hypot(mid.end[0] - f[0], mid.end[1] - f[1]) < 40, "and close to it");
  await touch("touchEnd", []);
  await p.waitForTimeout(120);
  assert.equal((await paper(p, L)).n, mid.n, "what he drew stays");
  // the rest, with the side of his hand down too
  await touch("touchStart", [at(line[half - 1])]);
  for (let k = half; k < line.length; k++) await touch("touchMove", [at(line[k], 18 * Math.sin(k)), [v.r.x + 20, v.r.y + 470 - k]]);
  await touch("touchEnd", []);
  await p.waitForTimeout(120);
  v = await paper(p, L);
  assert.ok(v.done && v.step === 3, "a J, drawn by hand: " + JSON.stringify(v));
  assert.equal(await p.evaluate(() => window.scrollY), 0);
  await c.close();
});

test("🖌️ 描福字: one tap writes one whole stroke of a real 福 with the brush's own point, a double tap writes one, a finger can write it, and it turns to gold", async () => {
  const { c, p } = await open({ reducedMotion: "no-preference" });
  try {
    await p.goto(baseURL + "#hl-fu-trace", { waitUntil: "load" });
    await p.evaluate(() => localStorage.setItem("josh-muted", "1"));
    await drawn(p, "hl-fu-trace");
    const L = "#screen-hl-fu-trace ";
    await said(p);
    // the brush's point is where the page thinks it is, and the paper's own words are not crossed by it
    const point = await p.evaluate(async () => {
      const T = window.JoshToys, s = T.SHEETS.maobi, img = new Image(); img.src = T.srcOf("maobi"); await img.decode();
      const k = document.createElement("canvas"); k.width = s.w; k.height = s.h; const x = k.getContext("2d"); x.drawImage(img, 0, 0, s.w, s.h);
      const d = x.getImageData(0, 0, s.w, s.h).data; let best = -1e9, at = null;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 120) { const px = ((i - 3) / 4) % s.w, py = Math.floor((i - 3) / 4 / s.w); if (py - px > best) { best = py - px; at = [px / s.w, py / s.h]; } }
      return at;
    });
    assert.ok(Math.abs(point[0] - 0.08) < 0.035 && Math.abs(point[1] - 0.92) < 0.035, "the brush's point: " + point);
    // what is painted: how many strokes are ink, and the color of each stroke's middle on the screen
    const look = () => p.evaluate((q) => {
      const el = document.querySelector(q + ".tr"), dots = [...el.querySelectorAll(".tr__dot")], d = dots.find((b) => b.getClientRects().length);
      const t = el.querySelector(".tr__tip").getBoundingClientRect(), b = d && d.getBoundingClientRect(), n = b && d.querySelector(".tr__num").getBoundingClientRect();
      return { ink: [...el.querySelectorAll(".tr__dry")].filter((e) => getComputedStyle(e).visibility === "visible").length, ghosts: el.querySelectorAll(".tr__ghost").length,
        number: d ? d.textContent : "", says: d ? d.getAttribute("aria-label") : "", tap: b && [b.width, b.height], shown: dots.filter((e) => e.getClientRects().length).length,
        near: b && Math.hypot(t.x + t.width * 0.08 - b.x - b.width / 2, t.y + t.height * 0.92 - b.y - b.height / 2), num: n && n.width, step: +(el.dataset.step || 0), over: document.documentElement.scrollHeight - innerHeight };
    }, L);
    const NAME = ["点", "横撇", "竖", "点", "横", "竖", "横折", "横", "竖", "横折", "横", "竖", "横"], NTH = "一 二 三 四 五 六 七 八 九 十 十一 十二 十三".split(" ");
    let v = await look();
    assert.deepEqual([v.ghosts, v.ink, v.number, v.shown, v.over], [13, 0, "1", 1, 0], "thirteen pale strokes, one number, and it fits his phone");
    for (let i = 0; i < 13; i++) {
      v = await look();
      assert.deepEqual([v.ink, v.number, v.says], [i, String(i + 1), "第" + NTH[i] + "笔，" + NAME[i]]);
      assert.ok(v.tap[0] >= 75 && v.tap[1] >= 75 && v.near < 40, "a big number, the brush beside it: " + JSON.stringify(v));
      const at = await p.locator(L + ".tr__dot--next").boundingBox();
      await p.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
      if (i === 5) await p.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2); // the hammer, where the 7th stroke begins right beside the 6th: still one stroke
      if (i < 12) await p.waitForFunction(([q, n]) => { const d = document.querySelector(q + ".tr__dot--next"); return d && d.getClientRects().length && d.textContent === n; }, [L, String(i + 2)], { timeout: 4000 });
      await p.waitForTimeout(380); // the brush walks over to the next number
    }
    assert.deepEqual((await said(p)).filter((t) => /^第/.test(t)), NTH.map((n, i) => "第" + n + "笔，" + NAME[i]), "each stroke is counted and called by its name, once");
    await p.waitForFunction((q) => document.querySelector(q).dataset.won === "1", L.trim());
    await p.waitForTimeout(1200);
    assert.equal(await p.evaluate((q) => getComputedStyle(document.querySelector(q + ".tr__dry")).fill, L), "rgb(255, 212, 94)", "gold");
    // …and a finger: down the middle of the first stroke, wobbling
    await p.locator(L + ".game__again").tap();
    await p.waitForFunction((q) => document.querySelector(q + ".tr").dataset.step === undefined, L);
    const cdp = await fingers(c, p), touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const way = await p.evaluate((q) => {
      const HL = window.HualiContent, el = document.querySelector(q + ".tr"), r = el.getBoundingClientRect(), g = el.querySelectorAll(".tr__ghost")[1], m = g.getScreenCTM();
      return HL.FU_STROKES[0].mid.concat(HL.FU_STROKES[1].mid).map(([x, y]) => { const t = new DOMPoint(x, y).matrixTransform(m); return [t.x, t.y]; });
    }, L);
    const path = way.flatMap((a, k) => (k ? [0.25, 0.5, 0.75, 1].map((f) => [way[k - 1][0] + (a[0] - way[k - 1][0]) * f, way[k - 1][1] + (a[1] - way[k - 1][1]) * f]) : [a]));
    const part = () => p.evaluate((q) => [...document.querySelectorAll(q + ".tr__ink")].reduce((n, i) => n + (i.getAttribute("d").match(/[ML]/g) || []).length, 0), L); // points of wet ink
    const cut = path.length - 25; // where the second stroke begins: 7 points along its middle, then on
    await touch("touchStart", [path[0]]);
    for (let k = 0; k < path.length; k++) await touch("touchMove", [[path[k][0] + 7 * Math.sin(k), path[k][1]]]);
    await p.waitForTimeout(120);
    v = await look();
    assert.deepEqual([v.ink, v.step, await part()], [1, 2, 0], "a brush is lifted between two strokes: one long scribble is one stroke");
    await touch("touchEnd", []);
    await touch("touchStart", [path[cut - 12]]);
    let most = 0;
    for (let k = cut - 12; k < path.length; k++) {
      await touch("touchMove", [[path[k][0] + 5 * Math.sin(k), path[k][1]]]);
      if (k === cut) { await p.waitForTimeout(60); most = await part(); }
    }
    await p.waitForTimeout(120);
    v = await look();
    await touch("touchEnd", []);
    assert.ok(most > 3 && most < 14, "half way across, half of it is ink — it never jumps to the sweep below: " + most);
    assert.ok(v.ink === 2 && v.step === 4, "two strokes, by hand: " + JSON.stringify(v));
    assert.equal(await p.evaluate(() => window.scrollY), 0);
  } finally { await c.close(); }
});

test("✨ Dot to Dot: each picture is exactly the shape its dots draw, is not there until the last dot, and is said by name", async () => {
  // off the sheet itself: just inside the outline there is picture all the way round, and well outside it (almost) none
  const fit = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.dotpics, img = new Image(); img.src = T.srcOf("dotpics"); await img.decode();
    return window.JoshContent.DOT_PICTURES.map((pic, f) => {
      const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d");
      x.drawImage(img, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      const d = x.getImageData(0, 0, s.w, s.h).data, on = (px, py) => px >= 0 && py >= 0 && px < s.w && py < s.h && d[(Math.round(py) * s.w + Math.round(px)) * 4 + 3] > 128;
      const poly = new Path2D(window.JoshTrace.pathOf(window.JoshTrace.stopsOf([pic.line]), 1e9, 0) + "Z");
      const g = document.createElement("canvas").getContext("2d"); g.canvas.width = 100; g.canvas.height = 100; // hundredths, like the data
      let inn = 0, innOn = 0, out = 0, outOn = 0;
      g.lineWidth = 7;
      for (let py = 1; py < 100; py += 1.5) for (let px = 1; px < 100; px += 1.5) {
        const near = g.isPointInStroke(poly, px, py), inside = g.isPointInPath(poly, px, py, "nonzero");
        if (inside && !near) { inn++; if (on(px / 100 * s.w, py / 100 * s.h)) innOn++; }
        if (!inside && !near) { out++; if (on(px / 100 * s.w, py / 100 * s.h)) outOn++; }
      }
      return { id: pic.id, inside: innOn / inn, outside: outOn / out };
    });
  });
  assert.equal(fit.length, 11);
  for (const f of fit) { assert.ok(f.inside > 0.985, f.id + " fills its outline: " + f.inside.toFixed(3)); assert.ok(f.outside < 0.08, f.id + " stays in it, but for its wheels, flame or tail: " + f.outside.toFixed(3)); }
  for (const id of ["dot-dot", "abc-dots"]) {
    await said(page);
    await go(page, id);
    await drawn(page, id);
    const D = "#screen-" + id + " ";
    const dots = await page.locator(D + ".tr__dot").count();
    const see = () => page.evaluate((q) => +getComputedStyle(document.querySelector(q + ".tr__pic")).opacity, D);
    const f = await frame(page, D + ".tr__pic");
    assert.equal(await page.evaluate((k) => window.JoshContent.DOT_PICTURES[k].line.length - 1, f), dots, "this picture's own dots");
    for (let k = 0; k < dots; k++) { assert.equal(await see(), 0, "nothing given away at dot " + (k + 1)); await tap(page, D + ".tr__dot[data-correct]"); }
    await page.waitForFunction((q) => +getComputedStyle(document.querySelector(q + ".tr__pic")).opacity > 0.95, D);
    const v = await paper(page, D), first = await page.evaluate((k) => window.JoshContent.DOT_PICTURES[k].line[0], f);
    assert.ok(Math.hypot(v.end[0] - v.r.x - first[0] * v.r.w / 100, v.end[1] - v.r.y - first[1] * v.r.h / 100) < 3, "the crayon closed the outline by itself");
    const name = await page.evaluate((k) => window.JoshContent.DOT_PICTURES[k].name, f);
    assert.ok((await said(page)).includes("It's " + name + "!"), name);
  }
});

test("🚗 Follow the Path: the car stays on the road, faces the way it goes and gets home, and no bush grows on the road", async () => {
  await go(page, "trace-path");
  await drawn(page, "trace-path");
  const R = "#screen-trace-path ";
  const lawn = await page.evaluate((q) => { const t = document.querySelector(q + ".tr--road"), l = t.querySelector(":scope > .cover--gg-grass"), a = t.getBoundingClientRect(), b = l && l.getBoundingClientRect(); return !!l && t.firstElementChild === l && Math.abs(a.width - b.width) < 2 && Math.abs(a.height - b.height) < 2; }, R);
  assert.ok(lawn, "the road runs over real grass, all the way to the edges, and nothing is under it");
  for (let road = 0; road < 2; road++) {
    const look = () => page.evaluate((q) => {
      const el = document.querySelector(q + ".tr"), r = el.getBoundingClientRect();
      const mid = (e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2 - r.x, b.y + b.height / 2 - r.y]; };
      const line = [...el.querySelector(".tr__band").getAttribute("d").matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)].map((m) => [+m[1] * r.width / 100, +m[2] * r.height / 100]);
      const off = (p) => Math.min(...line.map((k) => Math.hypot(k[0] - p[0], k[1] - p[1])));
      return { car: mid(el.querySelector(".tr__tip")), off: off(mid(el.querySelector(".tr__tip"))), way: +getComputedStyle(el.querySelector(".tr__tip .pic")).getPropertyValue("--way"), home: mid(el.querySelector(".tr__home")), bushes: [...el.querySelectorAll(".tr__bush")].map((b) => { const p = mid(b); return off([p[0], p[1] + 14]); }), done: el.classList.contains("tr--done") };
    }, R);
    let v = await look();
    // which way it faces, on every frame of the drive
    await page.evaluate((q) => {
      const t = document.querySelector(q + ".tr__tip"), pic = t.querySelector(".pic"); window.__drive = { n: 0, bad: 0, last: null }; const me = window.__drive;
      (function look() { if (window.__drive !== me || !t.isConnected) return; const x = parseFloat(t.style.left), way = +getComputedStyle(pic).getPropertyValue("--way") || 1; if (me.last !== null && Math.abs(x - me.last) > 0.8) { me.n++; if ((x < me.last) !== (way < 0)) me.bad++; } me.last = x; requestAnimationFrame(look); })();
    }, R);
    assert.ok(v.bushes.length >= 3, "a bit of country"); for (const b of v.bushes) assert.ok(b > 52, "a bush " + Math.round(b) + "px from the middle of the road");
    for (let k = 0; k < 5; k++) {
      await tap(page, R + ".tr__dot[data-correct]");
      await page.waitForTimeout(650);
      v = await look();
      assert.ok(v.off < 26, "on the road at stop " + (k + 1) + ": " + v.off);
    }
    const d = await page.evaluate(() => { const v = window.__drive; window.__drive = null; return v; });
    assert.ok(d.n > 8, "watched it drive: " + d.n); assert.ok(d.bad <= 3, "it faces the way it goes: wrong on " + d.bad + " of " + d.n + " (a frame at a bend)");
    assert.ok(v.done && Math.hypot(v.car[0] - v.home[0], v.car[1] - v.home[1]) < 60, "home: " + JSON.stringify(v));
    if (!road) await page.waitForFunction((q) => !document.querySelector(q + ".tr--done"), R);
  }
});

const SORTERS = ["science-sort", "color-sort", "law-sort", "day-night", "hot-cold", "magnet-magic", "blue-planet", "plant-animal", "night-friends", "fast-slow", "blend-sort", "animal-coats", "digraph"];
test("📦 every sorting game: the thing he sorts drops INTO the crate he tapped and sticks out of the top; a color crate is that color; every sign fits its board", async () => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // (Tidy Up's homes are its own pictures.) Every set a sorter can deal, not only the ones that come up: a color's crate IS that color, and no two alike side by side
  const sets = await page.evaluate(() => Object.entries(window.JoshContent).filter(([k, v]) => /_SETS(_\d)?$/.test(k) && Array.isArray(v) && v[0] && v[0].bins && !v[0].bins[0].put).flatMap(([k, v]) => v.map((set) => ({ k, crates: set.bins.map((b, i) => [b.label, window.JoshToys.crate(b.label, i, "").color]) }))));
  assert.ok(sets.length >= 15, "saw " + sets.length);
  for (const { k, crates } of sets) {
    assert.equal(new Set(crates.map((c) => c[1])).size, crates.length, k + ": " + JSON.stringify(crates));
    for (const [label, c] of crates) { const want = { Red: 0, Blue: 1, Yellow: 2, Green: 3 }[label]; if (want !== undefined) assert.equal(c, want, "the " + label + " crate is " + label); }
  }
  for (const id of SORTERS) {
    await go(page, id);
    await drawn(page, id);
    const Q = "#screen-" + id + " ";
    const v = await page.evaluate((q) => [...document.querySelectorAll(q + ".sort__bin")].map((b) => {
      const sign = b.querySelector(".bin__sign").getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(b.querySelector(".bin__sign").firstChild);
      const t = g.getBoundingClientRect(), f = [...b.querySelectorAll(".pic")].map((x) => +x.dataset.frame);
      return { label: b.getAttribute("aria-label"), f, fits: t.width <= sign.width - 4 && t.height <= sign.height + 6, w: [t.width, sign.width, t.height, sign.height], mid: Math.abs(t.x + t.width / 2 - sign.x - sign.width / 2) };
    }), Q);
    assert.ok(v.length === 2 || v.length === 3, id);
    assert.equal(new Set(v.map((b) => b.f[0])).size, v.length, id + ": no two crates the same color");
    for (const b of v) {
      assert.equal(b.f[1], b.f[0] + 6, "a crate and its own front");
      assert.ok(b.fits && b.mid < 3, id + " " + b.label + ": the sign fits its board " + b.w.map(Math.round));
      const c = { Red: 0, Blue: 1, Yellow: 2, Green: 3 }[b.label];
      if (c !== undefined) assert.equal(b.f[0], c, "the " + b.label + " crate is " + b.label);
    }
    const what = await page.evaluate((q) => document.querySelector(q + ".sort__item").textContent, Q);
    await page.evaluate((q) => { window.__bin = document.querySelector(q + ".sort__bin[data-correct]"); }, Q);
    await tap(page, Q + ".sort__bin[data-correct]");
    await page.waitForTimeout(640);
    const d = await page.evaluate((q) => {
      const b = window.__bin, it = b.querySelector(".bin__item"), r = it.getBoundingClientRect(), box = b.querySelector(".bin").getBoundingClientRect(), sign = b.querySelector(".bin__sign").getBoundingClientRect();
      return { text: it.textContent, one: document.querySelectorAll(q + ".bin__item").length, x: Math.abs(r.x + r.width / 2 - box.x - box.width / 2), top: r.y - box.y, mid: r.y + r.height / 2 - box.y, rim: sign.y - box.y, gone: getComputedStyle(document.querySelector(q + ".sort__item")).visibility };
    }, Q);
    assert.equal(d.text, what, id); assert.equal(d.one, 1, "in one crate"); assert.equal(d.gone, "hidden", "and no longer up there");
    assert.ok(d.x < 4 && d.mid > 0 && d.mid < d.rim, id + ": in the mouth of the crate " + JSON.stringify(d));
    await page.waitForFunction((q) => { const e = document.querySelector(q + ".sort__bin[data-correct]"); return e && !document.querySelector(q + ".bin__item") && getComputedStyle(document.querySelector(q + ".sort__item")).visibility === "visible"; }, Q);
  }
});

test("🎈 the letter balloons: every letter in the middle of its own balloon, and the one he taps bursts where it hung", async () => {
  // where the balloon itself is in its picture
  const ink = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.hunt, img = new Image(); img.src = T.srcOf("hunt"); await img.decode();
    const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d"); x.drawImage(img, 0, 0, s.w, s.h, 0, 0, s.w, s.h);
    const d = x.getImageData(0, 0, s.w, s.h).data; let l = 1e9, r = -1, t = 1e9, wide = 0, at = 0;
    for (let y = 0; y < s.h; y++) { let a = 1e9, b = -1; for (let q = 0; q < s.w; q++) if (d[(y * s.w + q) * 4 + 3] > 128) { a = Math.min(a, q); b = Math.max(b, q); } if (b > 0) { t = Math.min(t, y); l = Math.min(l, a); r = Math.max(r, b); if (b - a > wide) { wide = b - a; at = y; } } }
    return { mid: (l + r) / 2 / s.w, belly: at / s.h };
  });
  for (const id of ["letter-hunt", "number-hunt", "name-hunt"]) {
    await go(page, id);
    await drawn(page, id);
    const Q = "#screen-" + id + " ";
    const v = await page.evaluate((q) => [...document.querySelectorAll(q + ".lh__balloon")].map((b) => { const p = b.querySelector(".pic").getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(b.querySelector(".hb__text")); const t = g.getBoundingClientRect(); return { x: (t.x + t.width / 2 - p.x) / p.width, y: (t.y + t.height / 2 - p.y) / p.height, w: t.width / p.width, f: +b.querySelector(".pic").dataset.frame }; }), Q);
    assert.ok(v.length >= 9);
    for (const b of v) { assert.ok(Math.abs(b.x - ink.mid) < 0.06 && Math.abs(b.y - ink.belly) < 0.1 && b.w < 0.62, id + ": " + JSON.stringify({ b, ink })); assert.ok(b.f < 4, "whole"); }
    v.forEach((b, i) => { if (i % 3) assert.notEqual(b.f, v[i - 1].f, "never the same color beside it"); });
    await page.evaluate((q) => { window.__b = document.querySelector(q + ".lh__balloon[data-correct]"); }, Q);
    const was = await page.evaluate(() => +window.__b.querySelector(".pic").dataset.frame);
    await tap(page, Q + ".lh__balloon[data-correct]");
    await settles(() => page.evaluate(() => +window.__b.querySelector(".pic").dataset.frame), was + 4, "it burst, in its own color");
  }
});

test("💡 the squares of light: he copies the picture exactly, the butterfly's halves match, and every round lights up in its own color", async () => {
  for (const id of ["copy-grid", "mirror-half", "peek-copy"]) {
    await go(page, id);
    await drawn(page, id);
    const Q = "#screen-" + id + " ", colors = new Set();
    for (let round = 0; round < 2; round++) {
      const model = await frames(page, Q + ".cg__cell"), k = Math.max(...model);
      assert.ok(k >= 1 && k <= 4, "lit"); colors.add(k);
      assert.ok((await frames(page, Q + ".tg__cell")).every((f) => f === 0), "his own squares start dark");
      const want = await page.evaluate((q) => [...document.querySelectorAll(q + ".tg__cell")].map((b) => (b.dataset.correct ? 1 : 0)), Q);
      for (let n = want.filter(Boolean).length; n > 0; n--) await tap(page, Q + ".tg__cell[data-correct]");
      const now = await frames(page, Q + ".tg__cell");
      assert.deepEqual(now, want.map((w) => w * k), "in the picture's own color");
      if (id === "mirror-half") for (let c = 0; c < 9; c++) assert.equal(now[c], model[(2 - Math.floor(c / 3)) * 3 + c % 3], "the other half of the butterfly");
      else assert.deepEqual(now, model, id);
      if (!round) await page.waitForFunction((q) => [...document.querySelectorAll(q + ".tg__cell .pic")].every((e) => e.dataset.frame === "0"), Q);
    }
    assert.equal(colors.size, 2, "a new color each time");
  }
});

test("🧱 ones and tens: ten little cubes stand exactly as tall as a ten, what he sees IS the number, and an answer shows them all together", async () => {
  const tall = await page.evaluate(async () => {
    const T = window.JoshToys, s = T.SHEETS.units, img = new Image(); img.src = T.srcOf("units"); await img.decode();
    return [...Array(s.n).keys()].map((f) => {
      const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d"); x.drawImage(img, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      const d = x.getImageData(0, 0, s.w, s.h).data; let a = 1e9, b = -1; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) { const y = Math.floor(i / 4 / s.w); a = Math.min(a, y); b = Math.max(b, y); } return b - a;
    });
  });
  assert.ok(Math.abs(tall[9] - tall[10]) <= 4, "ten ones " + tall[9] + ", a ten " + tall[10]);
  for (let k = 1; k < 10; k++) assert.ok(Math.abs((tall[k] - tall[k - 1]) - (tall[9] - tall[0]) / 9) < 4, "each cube adds the same");
  const count = (sel) => page.evaluate((q) => [...document.querySelectorAll(q)].map((u) => [...u.querySelectorAll(".pic")].reduce((n, e) => n + (+e.dataset.frame === 10 ? 10 : +e.dataset.frame + 1), 0)), sel);
  await go(page, "big-add"); await drawn(page, "big-add");
  const B = "#screen-big-add ";
  for (let k = 0; k < 3; k++) {
    const [a, b] = await count(B + ".bigadd .units");
    assert.equal(+(await page.locator(B + ".choice[data-correct]").textContent()), a + b, a + " and " + b);
    await tap(page, B + ".choice[data-correct]");
    await page.waitForFunction((q) => document.querySelectorAll(q + ".bigadd .units").length === 1, B);
    assert.deepEqual(await count(B + ".bigadd .units"), [a + b], "all of them together");
    assert.ok((await page.locator(B + ".units__one").count()) <= 1);
    await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), B);
  }
  await go(page, "place-value"); await drawn(page, "place-value");
  const P = "#screen-place-value ", want = +(await page.locator(P + ".pv__target").textContent());
  let sum = 0;
  while (sum < want) { const ten = want - sum >= 10; await tap(page, P + ".pv__pile[data-correct]"); sum += ten ? 10 : 1; assert.deepEqual([...(await count(P + ".pv__half:first-child .units")), "|", ...(await count(P + ".pv__half:last-child .units"))], [sum - (sum % 10), "|", sum % 10], "built so far: the tens in their half, the ones in theirs"); }
  await page.locator(P + ".btn-big[data-correct]").waitFor({ state: "visible" });
});

test("🔟 the ten frame: as many counters as the number, ten blue ones first and then the yellow; 🤲 Make Ten fills up to exactly ten", async () => {
  await go(page, "ten-frame"); await drawn(page, "ten-frame");
  const T = "#screen-ten-frame ", n = +(await page.locator(T + ".pv__target").textContent());
  for (let k = 1; k <= n; k++) { await tap(page, T + ".btn-big[data-correct]"); if (k === 10 || k === n) { const f = await frames(page, T + ".tenf__cell"); assert.deepEqual(f, f.map((_, i) => (i >= k ? 0 : i < 10 ? 1 : 2)), k + " counters"); } }
  await go(page, "make-ten"); await drawn(page, "make-ten");
  const M = "#screen-make-ten ", have = (await frames(page, M + ".tenf__cell")).filter((f) => f === 1).length;
  assert.equal(+(await page.locator(M + ".choice[data-correct]").textContent()), 10 - have);
  await tap(page, M + ".choice[data-correct]");
  await page.waitForFunction((q) => [...document.querySelectorAll(q + ".tenf__cell .pic")].filter((e) => e.dataset.frame === "2").length, M);
  await settles(async () => (await frames(page, M + ".tenf__cell")).join(""), "1".repeat(have) + "2".repeat(10 - have), "ten, and he sees which were his");
});

test("🐛 Long or Short?: every piece is one size, so the longest IS the longest, on one line; 🌟 the stars he finds are joined up", async () => {
  await go(page, "long-short"); await drawn(page, "long-short");
  const C = "#screen-long-short ";
  const v = await page.evaluate((q) => [...document.querySelectorAll(q + ".cater__row")].map((r) => { const b = [...r.querySelectorAll(".cater__bit")].map((e) => e.getBoundingClientRect()), o = r.getBoundingClientRect(); return { len: parseInt(r.getAttribute("aria-label"), 10), n: b.length - 1, w: b[b.length - 1].right - b[0].x, sizes: [...new Set(b.slice(1).map((x) => Math.round(x.width)))].length, line: Math.max(...b.map((x) => x.bottom)) - Math.min(...b.map((x) => x.bottom)), in: b[b.length - 1].right <= o.right && b[0].x >= o.x, f: [...r.querySelectorAll(".pic")].map((e) => +e.dataset.frame) }; }), C);
  v.sort((a, b) => a.len - b.len);
  v.forEach((x, i) => { assert.equal(x.n, x.len); assert.equal(x.sizes, 1); assert.ok(x.in && x.line < 16, JSON.stringify(x)); assert.equal(x.f[0], 0); assert.equal(x.f[x.f.length - 1], 3); if (i) assert.ok(x.w > v[i - 1].w + 40, "clearly longer"); });
  await go(page, "star-search"); await drawn(page, "star-search");
  const Q = "#screen-star-search ", need = await page.locator(Q + ".star__cell[data-correct]").count(), at = [];
  assert.ok((await page.evaluate((q) => [...document.querySelectorAll(q + ".star__cell")].every((b) => (b.getAttribute("aria-label") === "star") === (b.querySelector(".pic").dataset.frame === "0")), Q)), "a star is a star, and nothing else is");
  for (let k = 0; k < need; k++) {
    at.push(await page.evaluate((q) => { const b = document.querySelector(q + ".star__cell[data-correct]").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, Q));
    await tap(page, Q + ".star__cell[data-correct]");
    const line = await page.evaluate((q) => { const s = document.querySelector(q + ".star__lines").getBoundingClientRect(); return document.querySelector(q + ".star__lines polyline").getAttribute("points").split(" ").map((p) => p.split(",").map(Number)).map(([x, y]) => [s.x + x * s.width / 100, s.y + y * s.height / 100]); }, Q);
    assert.equal(line.length, k + 1 === need ? need + 1 : k + 1, "and back to the first when they are all found");
    at.forEach((p, i) => assert.ok(Math.hypot(p[0] - line[i][0], p[1] - line[i][1]) < 9, "star " + (i + 1) + " is on the line: " + JSON.stringify([p, line[i]])));
  }
});

test("🧊 the blocks: every one he has to count shows its own top, and the map from above is the same shape as the blocks", async () => {
  await go(page, "block-count"); await drawn(page, "block-count");
  const B = "#screen-block-count ";
  // every pile the game has, and the one on the screen
  const hidden = await page.evaluate((q) => {
    const host = document.querySelector(q + ".blocks__scene");
    const look = () => { const all = [...host.querySelectorAll(".iso .pic")].map((e) => e.getBoundingClientRect()); return all.map((a, i) => { const x = a.x + a.width / 2, y = a.y + a.height * 0.26; return all.slice(i + 1).some((b) => { const dx = Math.abs(x - b.x - b.width / 2) / (b.width / 2), t = (y - b.y) / b.height; return dx < 0.94 && t > 0.03 + dx * 0.21 && t < 0.97; }); }).filter(Boolean).length; };
    const out = [look()], keep = [...host.childNodes];
    for (const cells of window.JoshContent.BLOCK_LAYOUTS) { host.replaceChildren(window.JoshToys.isoStack(cells, 0)); out.push(look()); }
    host.replaceChildren(...keep);
    return out;
  }, B);
  assert.equal(hidden.length, 9); assert.deepEqual(hidden, hidden.map(() => 0), "a block is hiding behind another");
  for (let round = 0; round < 3; round++) {
    assert.equal(await page.locator(B + ".iso .pic").count(), +(await page.locator(B + ".choice[data-correct]").textContent()));
    await tap(page, B + ".choice[data-correct]");
    await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), B);
  }
  await go(page, "birds-eye"); await drawn(page, "birds-eye");
  const E = "#screen-birds-eye ";
  for (let round = 0; round < 3; round++) {
    const v = await page.evaluate((q) => {
      const mids = (list) => { const p = list.map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); return p; };
      const norm = (p, sx, sy) => { const x0 = p[0][0], y0 = p[0][1]; return p.map(([x, y]) => [Math.round((x - x0) / sx), Math.round((y - y0) / sy)].join(",")).sort().join(" "); };
      const blocks = [...document.querySelectorAll(q + ".iso .pic")], w = blocks[0].getBoundingClientRect().width;
      const key = (els, sx, sy) => { const p = mids(els).sort((a, b) => a[1] - b[1] || a[0] - b[0]); return norm(p, sx, sy); };
      return { scene: key(blocks, w * 0.47, w * 0.235), maps: [...document.querySelectorAll(q + ".be__choice")].map((b) => ({ ok: !!b.dataset.correct, map: key([...b.querySelectorAll(".be__cell--on")], 19, 19) })) };
    }, E);
    for (const m of v.maps) assert.equal(m.map === v.scene, m.ok, "only the right map is the blocks' own shape: " + JSON.stringify(v));
    await tap(page, E + ".choice[data-correct]");
    await page.waitForFunction((q) => document.querySelector(q + ".choice[data-correct]"), E);
  }
});

test("🔔 Team Song is the whole first line of Twinkle, one bell for one note; 🪞 only the pad to copy is lit; 🏠 each word family's sign fits its house", async () => {
  await go(page, "team-song"); await drawn(page, "team-song");
  const Q = "#screen-team-song ", notes = await page.evaluate(() => window.JoshContent.TEAM_SONG.map((n) => n.name)), f = await frames(page, Q + ".song__note");
  assert.equal(f.length, notes.length);
  notes.forEach((n, i) => notes.forEach((m, j) => assert.equal(f[i] === f[j], n === m, "the same note is the same bell")));
  for (let k = 0; k < notes.length; k++) {
    const seq = await watch(page, Q + ".song__note:nth-child(" + (k + 1) + ") .pic", () => tap(page, Q + ".song__note[data-correct]"), 40);
    assert.equal(seq[0], f[k] + 1, "bell " + (k + 1) + " rings");
  }
  await page.waitForFunction((q) => document.querySelector(q).dataset.won === "1", Q.trim(), { timeout: 8000 });
  await go(page, "team-copy"); await drawn(page, "team-copy");
  const C = "#screen-team-copy ";
  for (let k = 0; k < 3; k++) {
    const v = await page.evaluate((q) => [...document.querySelectorAll(q + ".copy__pad")].map((b, i) => ({ on: !!b.dataset.correct, f: +b.querySelector(".pic").dataset.frame, i })), C);
    for (const b of v) assert.equal(b.f, (b.on ? 2 : 5) + b.i, "lit is the one to copy");
    const who = await page.evaluate((q) => ({ jobs: [...document.querySelectorAll(q + ".copy__job")].map((j) => j.textContent), go: [...document.querySelectorAll(q + ".copy__face")].map((f) => f.classList.contains("copy__face--go")), said: document.querySelector(q + ".game__promptText").textContent, label: document.querySelector(q + ".copy__who").getAttribute("aria-label"), faces: document.querySelectorAll(q + ".copy__face .cover").length }), C);
    assert.deepEqual(who.jobs, k % 2 ? ["👆", "💡"] : ["💡", "👆"], "they take turns: one lights, one copies");
    assert.deepEqual(who.go, who.jobs.map((j) => j === "👆"), "the ring is round the one who taps");
    assert.ok(who.faces === 2 && who.said === who.label + "!" && /^Josh shows, /.test(who.label) === (k % 2 === 0), who.label + " | " + who.said);
    await tap(page, C + ".copy__pad[data-correct]");
    if (k < 2) await page.waitForFunction((q) => document.querySelector(q + ".copy__pad[data-correct]"), C);
  }
  await go(page, "word-family"); await drawn(page, "word-family");
  const W = "#screen-word-family ";
  const h = await page.evaluate((q) => [...document.querySelectorAll(q + ".wf__house")].map((b) => { const p = b.querySelector(".pic").getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(b.querySelector(".wf__sign")); const t = g.getBoundingClientRect(); return { f: +b.querySelector(".pic").dataset.frame, x: [(t.x - p.x) / p.width, (t.right - p.x) / p.width], y: [(t.y - p.y) / p.height, (t.bottom - p.y) / p.height] }; }), W);
  assert.notEqual(h[0].f, h[1].f);
  for (const b of h) assert.ok(b.x[0] > 0.2 && b.x[1] < 0.79 && b.y[0] > 0.46 && b.y[1] < 0.78, "on the white board: " + JSON.stringify(b));
});

test("🀄 Grandma's tiles: each is the tile it says it is, a card turns over to show it, the missing one drops into the row, and the tiles on the table and the lanterns under the envelope are as many as the answer", async () => {
  const names = await page.evaluate(() => { const H = window.HualiContent; return [].concat(...H.TILE_SUITS.map((s) => H.TILE_NUMBERS.map((n) => n + s))); });
  // what is DRAWN on a tile, counted off the sheet itself: two rings a dot, one stick a bamboo
  const drawnOn = await page.evaluate(async () => {
    const s = window.JoshToys.SHEETS.mahjong, img = new Image(); img.src = window.JoshToys.srcOf("mahjong"); await img.decode();
    const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const g = c.getContext("2d", { willReadFrequently: true });
    const count = (f, min) => {
      g.clearRect(0, 0, s.w, s.h); g.drawImage(img, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      const px = g.getImageData(0, 0, s.w, s.h).data, on = new Uint8Array(s.w * s.h), bottom = Math.round(s.h * 0.83); // the green under the tile is not on its face
      for (let y = 8; y < bottom; y++) for (let x = 14; x < s.w - 26; x++) { const i = (y * s.w + x) * 4; if (px[i + 3] > 200 && Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]) > 70) on[y * s.w + x] = 1; }
      let n = 0;
      for (let k = 0; k < on.length; k++) if (on[k]) { let size = 0; const q = [k]; on[k] = 0; while (q.length) { const v = q.pop(); size++; for (const d of [1, -1, s.w, -s.w]) if (on[v + d]) { on[v + d] = 0; q.push(v + d); } } if (size > min) n++; }
      return n;
    };
    return { dots: [2, 3, 4, 5, 6, 7, 8, 9].map((n) => count(9 + n - 1, 12) / 2), canes: [2, 3, 4, 5, 6, 7, 9].map((n) => count(18 + n - 1, 60)) };
  });
  assert.deepEqual(drawnOn, { dots: [2, 3, 4, 5, 6, 7, 8, 9], canes: [2, 3, 4, 5, 6, 7, 9] }, "二筒 has two dots, 九条 has nine canes");

  await go(page, "hl-tile-pair"); await ready(page);
  const P = "#screen-hl-tile-pair .hl-tilebtn", tiles = () => page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => { const r = b.querySelector(".pic").getBoundingClientRect(); return { says: b.getAttribute("aria-label"), f: +b.querySelector(".pic").dataset.frame, w: r.width, h: r.height, right: !!b.dataset.correct, ring: getComputedStyle(b).boxShadow }; }), P);
  const nine = await tiles();
  assert.equal(nine.length, 9);
  for (const t of nine) assert.ok(names[t.f] === t.says && t.w >= 96 && t.h >= 120, t.says + " is drawn as " + names[t.f] + ", " + Math.round(t.w) + "x" + Math.round(t.h));
  const twins = nine.map((t, i) => (t.right ? i : -1)).filter((i) => i >= 0);
  assert.equal(twins.length, 2); assert.equal(nine[twins[0]].f, nine[twins[1]].f, "the two to find look the same");
  await page.locator(P).nth(twins[0]).tap();
  await settles(async () => (await tiles())[twins[0]].ring !== "none", true, "the one she found is ringed");

  await go(page, "hl-tile-memory"); await ready(page);
  const M = "#screen-hl-tile-memory .hl-card", cards = () => page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => ({ t: b.dataset.tile, f: +b.querySelector(".pic").dataset.frame })), M);
  const deck = await cards();
  assert.ok(deck.length === 8 && deck.every((c) => c.f === 28), "all eight lie face down");
  const other = deck.findIndex((c) => c.t !== deck[0].t), twin = deck.findIndex((c, i) => i && c.t === deck[0].t);
  await page.locator(M).nth(0).tap();
  await settles(async () => names[(await cards())[0].f], deck[0].t, "the first shows its tile");
  await page.locator(M).nth(other).tap();
  await settles(async () => names[(await cards())[other].f], deck[other].t, "and the second");
  await settles(async () => (await cards()).every((c) => c.f === 28), true, "two that differ turn back over");
  await pause(page);
  await page.locator(M).nth(0).tap(); await pause(page); await page.locator(M).nth(twin).tap();
  await page.waitForTimeout(1000);
  assert.deepEqual((await cards()).map((c) => c.f !== 28), deck.map((c, i) => i === 0 || i === twin), "a pair stays up");

  await go(page, "hl-tile-run"); await ready(page);
  const row = () => page.evaluate(() => [...document.querySelectorAll("#screen-hl-tile-run .hl-runtile")].map((e) => (e.querySelector(".pic") ? +e.querySelector(".pic").dataset.frame : e.textContent)));
  const run = await row(), gap = run.indexOf("？"), first = run[gap ? 0 : 1] - (gap ? 0 : 1);
  assert.ok(gap >= 0 && run.length === 4 && run.every((f, i) => i === gap || f === first + i), "one after another, with one missing: " + run);
  await page.locator('#screen-hl-tile-run .hl-tilebtn[data-correct="1"]').tap();
  await settles(async () => (await row())[gap], first + gap, "the tile she picks drops into the gap");

  for (const [id, thing, f] of [["hl-tile-count", ".hl-countdot", 27], ["hl-tile-peek", ".hl-peekdot", 1]]) {
    await go(page, id); await ready(page);
    const see = () => page.evaluate(([id, thing]) => {
      const s = document.querySelector("#screen-" + id), rs = [...s.querySelectorAll(thing)].map((e) => e.querySelector(".pic").getBoundingClientRect()), b = s.querySelector(".hl-countfield, .qp__box").getBoundingClientRect(), env = s.querySelector(".hl-cloth .pic");
      const hit = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 7 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 7; // (a picture has a clear edge round it)
      return { n: rs.length, frames: [...s.querySelectorAll(thing + " .pic")].map((e) => +e.dataset.frame), answer: s.querySelector(".hl-numchip[data-correct]").textContent, inside: rs.every((r) => r.left >= b.left && r.right <= b.right && r.top >= b.top - 2 && r.bottom <= b.bottom + 2),
        apart: rs.every((a, i) => rs.every((c, j) => j <= i || !hit(a, c))), seen: +getComputedStyle(s.querySelector(thing).parentNode).opacity, over: env ? rs.filter((r) => hit(r, env.getBoundingClientRect())).length : 0, env: env && +env.dataset.frame };
    }, [id, thing]);
    // six is the fullest and turns up one time in five: ask for it (the online run met it, and two lanterns touched)
    await page.evaluate((id) => {
      const L = window.JoshLogic, real = L.makeQuickPeek; // (every draw of this round is a six: a game that has just shown one draws again)
      L.makeQuickPeek = (...a) => { let r; do { r = real(...a); } while (r.n !== 6); return r; };
      document.querySelector("#screen-" + id + " .game__again").click();
      L.makeQuickPeek = real;
    }, id);
    await ready(page);
    let v = await see();
    assert.equal(v.n, 6, id + " fixture: six of them");
    if (id === "hl-tile-peek") {
      assert.ok(v.seen === 0 && v.env === 4, "the red envelope hides them");
      await tap(page, "#screen-hl-tile-peek .hl-cloth");
      await page.waitForTimeout(500); v = await see();
      assert.ok(v.seen === 1 && v.over === 0, "and slides off every one of them (" + v.over + " still under it)");
    }
    assert.ok(String(v.n) === v.answer && v.frames.every((x) => x === f) && v.inside && v.apart, id + ": " + JSON.stringify(v));
  }
});

test("👵🏻 Grandma's things do what they are for: the one she strikes is struck, a lantern lights, the lotus opens and shuts with her breath, the string shakes, the tea gets made", async () => {
  await go(page, "hl-echo"); await ready(page);
  const E = "#screen-hl-echo .cb__drum";
  assert.deepEqual(await page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => b.innerText.trim()), E), ["鼓", "锣", "木鱼"], "each with its name under it");
  await page.waitForFunction((q) => document.querySelector(q + '[data-correct="1"]'), E, { timeout: 8000 });
  await page.waitForTimeout(400);
  const kit = () => page.evaluate((q) => [...document.querySelectorAll(q + " .pic")].map((e) => +e.dataset.frame), E);
  assert.deepEqual(await kit(), [0, 2, 4], "all three are quiet");
  await page.evaluate((q) => { window.__hits = []; [...document.querySelectorAll(q + " .pic")].forEach((e, i) => new MutationObserver(() => window.__hits.push([i, +e.dataset.frame])).observe(e, { attributes: true, attributeFilter: ["data-frame"] })); }, E);
  const at = await page.evaluate((q) => [...document.querySelectorAll(q)].findIndex((b) => b.dataset.correct), E);
  await page.locator(E).nth(at).tap();
  await settles(() => page.evaluate(() => window.__hits.length), 2, "struck, and quiet again");
  assert.deepEqual(await page.evaluate(() => window.__hits), [[at, at * 2 + 1], [at, at * 2]]);

  await go(page, "hl-lantern"); await ready(page);
  const N = "#screen-hl-lantern .hl-spot", lamps = () => page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => ({ f: +b.querySelector(".pic").dataset.frame, says: b.getAttribute("aria-label"), right: !!b.dataset.correct })), N);
  const all = await lamps();
  assert.ok(all.length === 9 && all.every((l) => (l.says === "灯笼") === (l.f === 0) && l.right === (l.f === 0)), "every dark lantern is one to light, and nothing else is: " + JSON.stringify(all));
  const dark = all.findIndex((l) => l.f === 0), not = all.findIndex((l) => l.f > 1);
  await page.locator(N).nth(not).tap(); await pause(page);
  await page.locator(N).nth(dark).tap();
  await settles(async () => (await lamps()).map((l) => l.f).join(), all.map((l, i) => (i === dark ? 1 : l.f)).join(), "that one lights, and only that one");

  await go(page, "hl-koi"); await ready(page);
  const pond = await page.evaluate(() => {
    const s = document.querySelector("#screen-hl-koi"), w = s.querySelector(".hl-pondbox").getBoundingClientRect(), H = window.HualiContent, rs = [...s.querySelectorAll(".hl-pondcell")];
    const ask = s.querySelector(".game__promptText").textContent, who = H.KOI_POOL.findIndex((k) => ask.includes(k.name));
    return { ask, n: rs.filter((e) => +e.querySelector(".pic").dataset.frame === who).length, all: rs.length, answer: s.querySelector(".hl-numchip[data-correct]").textContent, water: rs.every((e) => { const r = e.querySelector(".pic").getBoundingClientRect(); return r.left >= w.left + w.width * 0.06 && r.right <= w.right - w.width * 0.06 && r.top >= w.top + w.height * 0.05 && r.bottom <= w.bottom - w.height * 0.06; }), size: rs[0].querySelector(".pic").getBoundingClientRect().width };
  });
  assert.ok(String(pond.n) === pond.answer && pond.all === 12 && pond.water && pond.size >= 60, "as many as she is asked for, all of them in the water: " + JSON.stringify(pond));

  await go(page, "hl-mask-pair"); await ready(page);
  const masks = await page.evaluate(() => [...document.querySelectorAll("#screen-hl-mask-pair .hl-maskbtn")].map((b) => ({ f: +b.querySelector(".pic").dataset.frame, right: !!b.dataset.correct })));
  assert.ok(masks.length === 6 && new Set(masks.map((m) => m.f)).size === 5, "five faces, one of them twice");
  assert.equal(new Set(masks.filter((m) => m.right).map((m) => m.f)).size, 1);

  await go(page, "hl-guzheng"); await ready(page);
  const G = "#screen-hl-guzheng .hl-string";
  assert.deepEqual(await page.evaluate((q) => [...document.querySelectorAll(q + " .pic")].map((e) => +e.dataset.frame), G), [0, 1, 2, 3, 4], "the bridge steps along the five boards");
  const clear = await page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => { const n = b.querySelector(".hl-string__name").getBoundingClientRect(), p = b.querySelector(".pic").getBoundingClientRect(), l = b.querySelector(".hl-string__line").getBoundingClientRect(); return l.left > p.left && l.right < p.right && Math.abs((l.top + l.bottom) / 2 - (p.top + p.bottom) / 2) < 3 && n.top >= p.top && n.bottom <= p.bottom && b.getBoundingClientRect().height >= 76; }), G);
  assert.deepEqual(clear, [true, true, true, true, true], "each string runs along its own board, its name beside it");
  const shake = page.evaluate((q) => new Promise((r) => { const l = document.querySelectorAll(q)[2].querySelector(".hl-string__line"); l.addEventListener("animationstart", (e) => r(e.animationName), { once: true }); setTimeout(() => r("still"), 3000); }), G);
  await page.locator(G).nth(2).tap();
  assert.equal(await shake, "hlPluck", "the string she plucks shakes");

  await go(page, "hl-breathe"); await ready(page);
  const B = "#screen-hl-breathe .hl-lotus";
  assert.equal(await frame(page, B), 0, "a bud");
  await page.locator(B).tap();
  await shows(page, B, 4, "open, as she breathes in");
  await settles(() => frame(page, B), 0, "shut, as she breathes out").catch(async () => shows(page, B, 0, "shut, as she breathes out"));

  await go(page, "hl-hunt-two");
  const shapes = await page.evaluate(() => [...document.querySelectorAll("#screen-hl-hunt-two .hl-shapebtn")].map((b) => { const g = b.querySelector("svg.plastic > g > g[fill]:nth-of-type(4)"), c = window.HualiContent.HL_HUNT_COLORS.find((k) => b.getAttribute("aria-label").startsWith(k.key)); return { says: b.getAttribute("aria-label"), color: g && g.getAttribute("fill") === c.hex, shape: ({ circle: "圆形", rect: "方形", path: "三角" })[g && g.querySelector("circle, rect, path").tagName] }; }));
  for (const x of shapes) assert.ok(x.color && x.says.endsWith(x.shape), x.says + " is drawn as " + JSON.stringify(x));

  await go(page, "hl-tea"); await ready(page);
  const tea = () => frame(page, "#screen-hl-tea .hl-tearow");
  assert.equal(await tea(), 0, "nothing done yet");
  const wrong = page.locator("#screen-hl-tea .hl-teastep:not([data-correct])").first();
  await wrong.tap(); await pause(page);
  assert.equal(await tea(), 0, "the wrong step does nothing to the table");
  for (let k = 1; k <= 4; k++) { await page.locator('#screen-hl-tea .hl-teastep[data-correct="1"]').tap(); await settles(tea, k, "step " + k); await pause(page); }
});

test("👂 Listen & Answer: Josh and his friends are their own portraits, in the story and on the cards, and the one who has it is the right one", async () => {
  const all = await page.evaluate(() => { const C = window.JoshContent, was = C.LISTEN_STORIES; C.LISTEN_STORIES = was.filter((s) => s.pairs.some((p) => /^[A-Z]/.test(p.cn))); window.__was = was; return C.LISTEN_STORIES.length; });
  assert.ok(all >= 2, "fixture: stories about his friends");
  try {
    await page.evaluate(() => { const s = document.querySelector("#screen-listen-answer"); if (s && s.__started) s.__start(); });
    await go(page, "listen-answer");
    await page.waitForFunction(() => [...document.querySelectorAll("#screen-listen-answer .listen__kid .cover__new")].filter((e) => getComputedStyle(e).display !== "none").length === 6);
    const v = await page.evaluate(() => {
      const s = document.querySelector("#screen-listen-answer"), face = (e) => window.JoshToys.sheetOf(getComputedStyle(e.querySelector(".cover__new")).backgroundImage).replace("bud-", ""), C = window.JoshContent;
      const text = s.querySelector(".game__promptText").textContent, told = [...text.matchAll(/(\w+) has the (\w+)\./g)].map((m) => [m[1].toLowerCase(), m[2]]), ask = /Who has the (\w+)\?/.exec(text)[1];
      const thing = Object.fromEntries(C.LISTEN_STORIES.flatMap((x) => x.pairs.map((p) => [p.on, p.o])));
      return { told: told.map(([w, o]) => [w, thing[o]]), seen: [...s.querySelectorAll(".listen__pair")].map((e) => [face(e), e.querySelector(".listen__o").textContent]), who: told.find((t) => t[1] === ask)[0], cards: [...s.querySelectorAll(".choice")].map((b) => ({ face: face(b), says: b.getAttribute("aria-label").toLowerCase(), right: !!b.dataset.correct, w: b.querySelector(".listen__kid").getBoundingClientRect().width })) };
    });
    assert.deepEqual(v.seen, v.told, "each holds what the story says");
    assert.ok(v.cards.length === 3 && v.cards.every((c) => c.face === c.says && c.right === (c.face === v.who) && c.w >= 70), JSON.stringify(v));
  } finally { await page.evaluate(() => { window.JoshContent.LISTEN_STORIES = window.__was; }); }
});

test("👵🏻 a picture for every word she is asked about: the right one on every card, whole, clear of its name, and right after the answer too", async () => {
  // Read off the page: which picture each card shows, next to the word on it.
  const read = (id, q) => page.evaluate(([id, q]) => {
    const H = window.HualiContent, A = window.HualiArt, at = { zodiac: H.ZODIAC.map((z) => z.name), dishes: A.DISH_ORDER, hlthings: H.SPOT_POOL.map((e) => H.SPOT_NAMES[e]), festivals: A.FEASTS.map((f) => f.label), hlstall: H.MARKET.map((m) => m.name), seasons: ["冬", "春", "夏", "秋"] };
    at.hlsteps = H.SEQUENCES.flatMap((s) => s.steps);
    return [...document.querySelectorAll("#screen-" + id + " " + q)].map((e) => {
      const p = e.querySelector(".pic"), w = e.querySelector(".hl-picname, .hl-bigline"), g = document.createRange();
      const P = p && p.getBoundingClientRect(), E = e.getBoundingClientRect(); let clear = true;
      if (w) { g.selectNodeContents(w); const W = g.getBoundingClientRect(); clear = W.top >= P.bottom - 6 && W.left >= E.left - 1 && W.right <= E.right + 1 && W.bottom <= E.bottom + 1 && g.getClientRects().length === 1; }
      return { is: p && at[p.dataset.pic][+p.dataset.frame], came: !!(p && p.querySelector("img")), word: w && w.textContent, says: e.getAttribute("aria-label"), right: !!e.dataset.correct, clear, inside: !p || (P.left >= E.left - 1 && P.right <= E.right + 1 && P.top >= E.top - 1), size: P && P.width };
    });
  }, [id, q]);
  const good = (cards, n, what, size = 52) => { assert.equal(cards.length, n, what); for (const c of cards) assert.ok(c.came && c.is && (!c.word || c.word.startsWith(c.is)) && (!c.says || c.says.startsWith(c.is) || c.says === "牌") && c.clear && c.inside && c.size >= size, what + ": " + JSON.stringify(c)); return cards; };
  const word = (id) => page.evaluate((id) => document.querySelector("#screen-" + id + " .game__promptText").textContent, id);
  const answer = (id) => page.locator("#screen-" + id + ' [data-correct="1"]').first().tap();

  await go(page, "hl-who-hid"); await ready(page);
  const row = async () => (await read("hl-who-hid", ".hl-lineupcell")).map((c) => c.is), was = await row(), who = good(await read("hl-who-hid", ".hl-zochip"), 3, "who hid").find((c) => c.right).is;
  assert.equal(was.filter((x) => x === "红包").length, 1, "one of the four is behind the red envelope: " + was);
  await answer("hl-who-hid");
  await settles(async () => (await row()).join(), was.map((x) => (x === "红包" ? who : x)).join(), "and it is the one she says it is");

  await go(page, "hl-zodiac-order"); await ready(page);
  const run = () => read("hl-zodiac-order", ".hl-zocell"), gap = (await run()).findIndex((c) => !c.is), next = good(await read("hl-zodiac-order", ".hl-zochip"), 3, "zodiac order").find((c) => c.right).is;
  good((await run()).filter((c) => c.is), 3, "the three who are there");
  await answer("hl-zodiac-order");
  await settles(async () => { const c = (await run())[gap]; return c && c.is; }, next, "she takes her place in the line");
  const line = (await run()).map((c) => c.is), years = await page.evaluate(() => window.HualiContent.ZODIAC.map((z) => z.name));
  assert.ok(line.every((x, i) => !i || years.indexOf(x) === years.indexOf(line[i - 1]) + 1), "in the order of the years: " + line);

  await go(page, "hl-memory"); await ready(page);
  const deck = await page.evaluate(() => [...document.querySelectorAll("#screen-hl-memory .hl-card")].map((b) => ({ tile: b.dataset.tile, face: window.HualiContent.ZODIAC[+b.querySelector(".hl-cardface").dataset.frame].name, shown: getComputedStyle(b.querySelector(".hl-cardface")).display !== "none" })));
  assert.ok(deck.length === 12 && deck.every((c) => c.tile === c.face && !c.shown), "twelve cards, each with its own animal, all face down: " + JSON.stringify(deck));
  await page.locator("#screen-hl-memory .hl-card").first().tap();
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("#screen-hl-memory .hl-card")].map((b) => +(getComputedStyle(b.querySelector(".hl-cardface")).display !== "none") + "" + +(getComputedStyle(b.querySelector(".hl-cardback")).display !== "none")).join()), "10" + ",01".repeat(deck.length - 1), "the one she turns shows its animal and not its back");

  // 先后顺序: a picture for every step, and each she has done says which one it was
  const jobs = new Set(), order = await page.evaluate(() => window.HualiContent.SEQUENCES.map((s) => s.steps));
  await go(page, "hl-seq-order");
  for (let k = 0; k < 3; k++) {
    await ready(page);
    const cards = good(await read("hl-seq-order", ".hl-dish"), 4, "seq order"), steps = order.find((s) => s.includes(cards[0].is));
    jobs.add(steps.join());
    assert.deepEqual(cards.map((c) => c.is).sort(), steps.slice().sort(), "the four steps of one job");
    for (let n = 1; n <= 4; n++) {
      const one = page.locator('#screen-hl-seq-order .hl-dish[aria-label="' + steps[n - 1] + '"]');
      await one.tap();
      if (n === 4 && k === 2) break;
      const mark = await one.evaluate((e) => { const a = getComputedStyle(e, "::after"), s = getComputedStyle(e); return [a.content, a.backgroundColor, s.borderTopColor, /inset/.test(s.boxShadow), a.position]; });
      assert.deepEqual(mark, ['"' + n + '"', "rgb(44, 122, 63)", "rgb(44, 122, 63)", true, "absolute"], steps[n - 1] + " is marked as number " + n);
    }
    if (k < 2) await page.waitForFunction((was) => ![...document.querySelectorAll("#screen-hl-seq-order .hl-dish")].some((b) => was.includes(b.getAttribute("aria-label"))), steps);
  }
  assert.equal(jobs.size, 3, "all three jobs, each once");

  for (const [id, before, after] of [["hl-changed", "#screen-hl-changed .hl-row:not(.hl-row--after) > .pic", ".hl-spot"], ["hl-diff", "#screen-hl-diff .hl-diffrow--ref .pic", ".hl-diffbtn"]]) {
    await go(page, id); await ready(page);
    const top = await page.evaluate((q) => [...document.querySelectorAll(q)].map((e) => { const H = window.HualiContent, r = e.getBoundingClientRect(); return { is: H.SPOT_NAMES[H.SPOT_POOL[+e.dataset.frame]], x: r.left + r.width / 2, y: r.top }; }), before);
    const low = good(await read(id, after), 4, id), where = await page.evaluate((q) => [...document.querySelectorAll(q)].map((e) => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }), "#screen-" + id + " " + after);
    assert.deepEqual(top.map((t, i) => t.is === low[i].is), low.map((c) => !c.right), id + ": only the one to find has changed");
    assert.ok(top.every((t, i) => Math.abs(t.x - where[i]) < 14 && t.y === top[0].y), id + ": each stands right under the one it is to be compared with");
  }

  await go(page, "hl-panda"); await ready(page);
  const crowd = good(await read("hl-panda", ".hl-spot"), 12, "the crowd"), [wanted] = await read("hl-panda", ".hl-spottarget");
  assert.ok((await word("hl-panda")).includes(wanted.is) && crowd.filter((c) => c.is === wanted.is).length === 1 && crowd.find((c) => c.right).is === wanted.is, "she looks for " + wanted.is);

  await go(page, "hl-menu"); await ready(page);
  const menu = good(await read("hl-menu", ".hl-menuitem"), 3, "the menu").map((c) => c.is);
  await answer("hl-menu");
  const kitchen = good(await read("hl-menu", ".hl-dish"), 6, "the kitchen");
  assert.deepEqual(kitchen.filter((c) => c.right).map((c) => c.is).sort(), menu.slice().sort(), "she orders what was on the menu");

  await go(page, "hl-regional"); await ready(page);
  const served = good(await read("hl-regional", ".hl-served"), 1, "the dish", 180)[0].is;
  assert.ok((await word("hl-regional")).includes(served));

  await go(page, "hl-festival"); await ready(page);
  good(await read("hl-festival", ".hl-festbin"), 3, "the festivals");
  await go(page, "hl-season"); await ready(page);
  assert.deepEqual(good(await read("hl-season", ".hl-seasonbin"), 4, "the seasons", 100).map((c) => c.is), ["春", "夏", "秋", "冬"]);

  await go(page, "hl-market"); await ready(page);
  const buy = good(await read("hl-market", ".hl-stall"), 2, "the market", 90), price = await page.evaluate(() => Object.fromEntries(window.HualiContent.MARKET.map((m) => [m.name, m.price])));
  const sum = () => page.evaluate(() => document.querySelector("#screen-hl-market .hl-bigline").textContent), [a, b] = buy.map((c) => price[c.is]);
  assert.deepEqual([buy.map((c) => c.word), await sum()], [buy.map((c) => c.is + " " + price[c.is] + "元"), a + "元 + " + b + "元 = ?元"], "what they cost is on the cards and in the sum");
  await answer("hl-market");
  assert.equal(await sum(), a + "元 + " + b + "元 = " + (a + b) + "元", "and the answer is written in");
  // a price of two digits and its 元 stay on one line, inside the card, in both of her money games
  for (const id of ["hl-market", "hl-change"]) {
    await go(page, id); await page.waitForSelector("#screen-" + id + " .hl-numchip");
    const v = await page.evaluate((g) => [...document.querySelectorAll("#screen-" + g + " .hl-numchip")].map((b) => {
      b.firstChild.data = "20";
      const rg = document.createRange(), one = (n) => { rg.selectNodeContents(n); return rg.getBoundingClientRect(); }, all = one(b), num = one(b.firstChild), c = b.getBoundingClientRect();
      return { says: b.textContent, line: all.height <= num.height + 1, in: all.left >= c.left + 6 && all.right <= c.right - 6 };
    }), id);
    assert.deepEqual(v, Array(3).fill({ says: "20元", line: true, in: true }), id);
  }
});

test("🐼 her panda says hello on her home and jumps in when SHE wins; Josh's buddy is still the one who jumps in for Josh", async () => {
  // which picture is really worn, once it has come: the file, and how far along its sheet
  const worn = (q) => page.waitForFunction((q) => { const e = document.querySelector(q + " .cover__new"); return e && getComputedStyle(e).display !== "none"; }, q, { timeout: 5000 }).then(() => page.evaluate((q) => { const c = getComputedStyle(document.querySelector(q + " .cover__new")); return window.JoshToys.sheetOf(c.backgroundImage) + " " + c.backgroundPosition.split(" ")[0]; }, q));
  await page.evaluate(() => { location.hash = "#hl-home"; });
  await page.waitForSelector("#screen-hl-home:not([hidden])");
  assert.equal(await worn(".hl-hello"), "bud-panda 0%", "waving");
  const plate = await page.evaluate(() => { const h = document.querySelector(".hl-hello"), r = document.createRange(); r.selectNodeContents(h.querySelector(".hl-hello__say")); const w = r.getBoundingClientRect(), p = h.querySelector(".hl-hello__who").getBoundingClientRect(), H = h.getBoundingClientRect(), door = document.querySelector("#screen-hl-home .game__bar button").getBoundingClientRect(); return { same: h.querySelector(".hl-hello__say").textContent === window.HualiContent.GREETING, oneLine: r.getClientRects().length === 1, words: w.left >= p.left + p.width * 0.72 && w.right <= H.right, door: p.top + p.height * 0.17 >= door.bottom - 4 || p.left + p.width * 0.3 >= door.right }; });
  assert.deepEqual(plate, { same: true, oneLine: true, words: true, door: true }, "beside her name, clear of the words and of the way out");
  const who = async (id) => {
    await go(page, id);
    for (let k = 0; k < 60 && !(await page.evaluate((id) => document.querySelector("#screen-" + id).dataset.won, id)); k++) { await page.evaluate((id) => { const b = document.querySelector("#screen-" + id + ' [data-correct="1"]'); if (b) b.click(); }, id); await page.waitForTimeout(60); }
    return worn("#screen-" + id + " .win-hero");
  };
  assert.equal(await who("hl-compare"), "bud-panda 50%", "her own friend, arms up");
  const his = await who("which-more");
  assert.ok(/^bud-/.test(his) && !/panda/.test(his) && / (50|33\.333)%$/.test(his), "his own buddy, arms up: " + his);
});

test("🐼 her panda stands on the red rug and watches her play: a hand at his chin when a tap was not the one, arms up when it was, and he never covers a card", async () => {
  const { c, p } = await open();
  try {
    await p.goto(baseURL + "#hl-home");
    const ids = await p.evaluate(() => window.JoshGames.filter((g) => g.hl).map((g) => g.id));
    const has = [], bad = [];
    for (const id of ids) {
      await p.evaluate((h) => { location.hash = "#" + h; }, id);
      await p.waitForSelector("#screen-" + id + ":not([hidden])");
      await p.waitForTimeout(60);
      const v = await p.evaluate((id) => {
        const s = document.getElementById("screen-" + id), m = s.querySelector(".game__mascot");
        if (!m) return null;
        const r = m.getBoundingClientRect(), over = [...s.querySelectorAll(".game__stage button, .game__stage [data-correct]")].filter((b) => { const q = b.getBoundingClientRect(); return q.width && q.left < r.right - 4 && q.right > r.left + 4 && q.top < r.bottom - 4 && q.bottom > r.top + 4; }).length;
        return { panda: !!m.querySelector(".cover--bud-panda"), w: Math.round(r.width), low: Math.round(innerHeight - r.bottom), tall: document.documentElement.scrollHeight - innerHeight, over };
      }, id);
      if (!v) continue;
      has.push(id);
      if (!v.panda) bad.push(id + ": somebody else stands there");
      if (v.w < 100) bad.push(id + ": he is only " + v.w + "px wide");
      if (v.tall > 0 || v.low < 0) bad.push(id + ": with him the page is " + v.tall + "px too tall, and he ends " + v.low + "px above the edge");
      if (v.over) bad.push(id + ": he stands on a card");
    }
    assert.deepEqual(bad, []);
    assert.ok(has.length >= 25, "in " + has.length + " of her games");
    assert.ok(!has.includes("hl-panda"), "never in the game that hides a panda for her to find");
    // he goes with her: a wrong tap, a right one, and the next question
    await p.evaluate(() => { location.hash = "#hl-anton"; });
    await p.waitForFunction(() => { const n = document.querySelector("#screen-hl-anton .game__mascot .cover__new"); return n && getComputedStyle(n).display !== "none"; });
    const at = () => p.evaluate(() => getComputedStyle(document.querySelector("#screen-hl-anton .game__mascot .cover__new")).backgroundPosition.split(" ")[0]);
    assert.equal(await at(), "0%", "hello");
    await p.evaluate(() => { window.JoshFramework.pace = 4; document.querySelector("#screen-hl-anton .choice:not([data-correct])").click(); });
    assert.equal(await at(), "100%", "not that one: he thinks");
    await p.evaluate(() => document.querySelector("#screen-hl-anton [data-correct]").click());
    assert.equal(await at(), "50%", "that one: arms up");
    // a round with more on it than there is room for: he steps aside, and is back for the next one
    await p.evaluate(() => { window.JoshFramework.pace = 0.05; location.hash = "#hl-menu"; });
    await p.waitForSelector("#screen-hl-menu:not([hidden])"); await p.waitForTimeout(80);
    const there = () => p.evaluate(() => [getComputedStyle(document.querySelector("#screen-hl-menu .game__mascot")).display !== "none", document.documentElement.scrollHeight - document.documentElement.clientHeight]);
    assert.deepEqual(await there(), [true, 0], "three dishes to remember");
    await p.evaluate(() => document.querySelector("#screen-hl-menu [data-correct]").click()); await p.waitForTimeout(120);
    assert.deepEqual(await there(), [false, 0], "six to choose from: they have the room, and nothing scrolls");
    for (let k = 0; k < 3; k++) await p.evaluate(() => document.querySelector("#screen-hl-menu [data-correct]").click());
    await p.waitForFunction(() => getComputedStyle(document.querySelector("#screen-hl-menu .game__mascot")).display !== "none", null, { timeout: 5000 });
  } finally { await c.close(); }
});

test("🧸 thinking looks like thinking: every buddy's last picture has the little cloud and its question mark, and no other picture of his does", async () => {
  const ids = await page.evaluate(() => Object.keys(window.JoshToys.SHEETS).filter((k) => /^bud-/.test(k)));
  assert.equal(ids.length, 16);
  for (const id of ids) {
    // white, and the mark's blue, in the top right quarter of each of his pictures
    const v = await page.evaluate(async (id) => {
      const S = window.JoshToys.SHEETS[id], im = new Image(); im.src = "assets/toys/" + id + ".webp"; await im.decode();
      const out = [];
      for (let k = 0; k < S.n; k++) {
        const c = document.createElement("canvas"); c.width = S.w; c.height = S.h;
        const x = c.getContext("2d"); x.drawImage(im, -k * S.w, 0);
        const X = S.w / 2, Y = 0, W = S.w - X, H = Math.round(S.h * 0.36), d = x.getImageData(X, Y, W, H).data;
        let white = 0, blue = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) white++; if (d[i + 2] > 180 && d[i] < 120 && d[i + 1] < 160) blue++; }
        out.push([white, blue]);
      }
      return out;
    }, id);
    const last = v[v.length - 1];
    assert.ok(last[0] > 2500 && last[1] > 300, id + ": a cloud with a question mark in it: " + last);
    for (const [k, q] of v.slice(0, -1).entries()) assert.ok(q[0] < 2500 || q[1] < 60, id + ", picture " + k + ": no cloud over his head: " + q);
  }
});

test("🗺️ the animals' homes are the real continents: each piece is its own outline and color, each animal stands on its own land, and the right one goes home", async () => {
  await go(page, "continent-match");
  const seen = await page.evaluate(() => {
    const C = window.JoshContent.CONTINENTS, s = document.querySelector("#screen-continent-match"), svg = s.querySelector(".geo__map svg");
    const at = C.map((k) => {
      const t = [...svg.querySelectorAll("text")].find((e) => e.textContent === k.animal), size = +t.getAttribute("font-size");
      const p = svg.createSVGPoint(); p.x = +t.getAttribute("x"); p.y = +t.getAttribute("y") - size * 0.36;
      const on = [...svg.querySelectorAll("path")].filter((e) => !e.hasAttribute("transform") && /^#(?!ffffff)/.test(e.getAttribute("fill")) && (e.isPointInFill(p) || e.isPointInStroke(p))).map((e) => e.getAttribute("fill"));
      return { k: k.name, on, color: k.color, size };
    });
    const r = svg.getBoundingClientRect();
    return { at, w: r.width, asked: s.querySelector(".geo__animal").textContent, big: at.slice().sort((a, b) => b.size - a.size)[0].k, right: s.querySelector(".geo__chip[data-correct]").getAttribute("aria-label"), home: C.find((k) => k.animal === s.querySelector(".geo__animal").textContent).name };
  });
  for (const a of seen.at) assert.ok(a.on.includes(a.color), a.k + "'s animal stands on " + (a.on.join(" ") || "the sea") + ", not on " + a.color);
  assert.ok(seen.w >= 340 && seen.big === seen.home && seen.right === seen.home, "the one he is asked about is the big one: " + JSON.stringify(seen));
  // every one of the seven as a piece on its own: three rounds dealt so that all of them come up
  await page.evaluate(() => {
    const L = window.JoshLogic; let t = -3;
    L.__deal = L.makeContinentMatch;
    L.makeContinentMatch = (all) => { t += 3; const three = [t, t + 1, t + 2].map((i) => all[i % all.length]); return { targetIndex: t % all.length, animal: three[0].animal, name: three[0].name, choices: three.map((k, i) => ({ name: k.name, color: k.color, correct: i === 0 })) }; };
  });
  await go(page, "continent-home");
  const met = new Set();
  for (let round = 0; round < 3; round++) {
    const pieces = await page.evaluate(() => [...document.querySelectorAll("#screen-continent-home .geo__chip")].map((b) => {
      const C = window.JoshContent.CONTINENTS, k = C.find((x) => x.name === b.getAttribute("aria-label")), svg = b.querySelector("svg"), top = [...svg.querySelectorAll("path")].find((e) => e.getAttribute("fill") === k.color && !e.hasAttribute("transform"));
      const W = window.JoshMaps.WORLD_MAP, spot = k.region === "an" && W.polar ? [50 / 3.4, 50 / 4] : W.spots[k.region], p = svg.createSVGPoint(); p.x = spot[0] * 3.4; p.y = spot[1] * 4; // (Antarctica is drawn from above the pole, which is the middle of its card)
      const bb = top.getBBox(), v = svg.viewBox.baseVal, r = b.getBoundingClientRect();
      return { k: k.name, on: top.isPointInFill(p) || top.isPointInStroke(p), fits: bb.x >= v.x && bb.y >= v.y && bb.x + bb.width <= v.x + v.width && bb.y + bb.height <= v.y + v.height, fills: Math.max(bb.width / v.width, bb.height / v.height), mid: Math.abs(spot[0] * 3.4 - v.x - v.width / 2) / v.width, w: r.width, h: r.height };
    }));
    assert.equal(pieces.length, 3);
    for (const x of pieces) { met.add(x.k); assert.ok(x.on && x.fits && x.fills > 0.75 && x.mid < 0.18 && x.w >= 100 && x.h >= 100, JSON.stringify(x)); }
    if (round === 2) break;
    const was = pieces.map((x) => x.k).join();
    await page.locator('#screen-continent-home .geo__chip[data-correct="1"]').tap();
    await page.waitForFunction((w) => [...document.querySelectorAll("#screen-continent-home .geo__chip")].map((b) => b.getAttribute("aria-label")).join() !== w, was);
    await pause(page);
  }
  assert.equal(met.size, 7, "all seven: " + [...met].join(", "));
  await page.evaluate(() => { window.JoshLogic.makeContinentMatch = window.JoshLogic.__deal; });
  const who = await page.evaluate(() => document.querySelector("#screen-continent-home .geo__animal").textContent);
  await page.locator('#screen-continent-home .geo__chip[data-correct="1"]').tap();
  await settles(() => page.evaluate(() => (document.querySelector("#screen-continent-home .geo__here") || {}).textContent), who, "it goes to live there");
});

test("🧸 no page errors the whole way through", () => { assert.deepEqual(pageErrors, []); });

// ---- 🍎 the things he taps on (JoshToys.things, tools/thing-art.py)
test("🍎 in EVERY game the emoji he taps on is a picture, no row mixes a picture with a plain emoji, and not one thing on the board moved to make room for it", async () => {
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const ids = await p.evaluate(() => window.JoshGames.map((g) => g.id));
    assert.ok(ids.length >= 260, "fixture: every game");
    const bare = {}, moved = [], signs = []; let things = 0, games = 0, small = 0;
    for (const id of ids) {
      await p.evaluate((h) => { window.JoshFramework.pace = 0.05; location.hash = "#" + h; }, id);
      await p.waitForTimeout(25);
      const r = await p.evaluate(async (g) => {
        const s = document.getElementById("screen-" + g), stage = s.querySelector(".game__stage"), gap = (ms) => new Promise((ok) => setTimeout(ok, ms));
        const ONE = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|[\u{1F1E6}-\u{1F1FF}]{2}/gu;
        const look = () => { // every piece of text that is emoji and nothing else, still plain
          const out = [], w = document.createTreeWalker(stage, 4);
          while (w.nextNode()) { const n = w.currentNode, up = n.parentElement; if (!n.data.trim() || n.data.replace(ONE, "").trim() || up.closest(".thing, .pic, .cover, svg") || !up.getClientRects().length) continue; out.push(n.data.trim()); }
          return out;
        };
        const plain = new Set(look());
        for (let k = 0; k < 2 && !s.dataset.won; k++) { const t = s.querySelector("[data-correct]") || s.querySelector("[data-toy]"); if (t) t.click(); await gap(35); look().forEach((e) => plain.add(e)); }
        // take the pictures away again: the emoji alone must take exactly the room they did
        const rects = () => [...stage.querySelectorAll("*")].filter((e) => !e.closest(".thing, .things, .cover, .pic, svg")).map((e) => { const q = e.getBoundingClientRect(); return [e, q.left, q.top, q.width, q.height]; });
        const n = stage.querySelectorAll(".thing").length, a = rects();
        stage.__things.disconnect();
        stage.querySelectorAll(".thing").forEach((t) => t.replaceWith(t.querySelector(".thing__old").textContent));
        const b = rects(), off = b.length === a.length ? a.map((x, i) => (x.slice(1).some((v, k) => Math.abs(v - b[i][k + 1]) > 1.1) ? x[0].className + " " + x.slice(1).map(Math.round) + " > " + b[i].slice(1).map(Math.round) : 0)).filter(Boolean) : ["the board changed while it was measured"];
        // the row of signs over the question: a picture each, all off the one small sheet
        const row = s.querySelector(".game__icons"), left = row.cloneNode(true), sign = [...row.querySelectorAll(".thing")];
        left.querySelectorAll(".thing").forEach((x) => x.remove());
        return { plain: [...plain], n, off, sign: sign.length, keys: /\u20E3/.test(left.textContent), // (1️⃣ 2️⃣ 3️⃣ is a row of its own)
           all: sign.every((x) => x.classList.contains("thing--th-small")), rest: left.textContent.replace(/[\u{1F1E6}-\u{1F1FF}]{2}|[A-Z0-9]\uFE0F?\u20E3?/gu, "").trim() };
      }, id);
      if (r.rest || !(r.sign || r.keys) || !r.all) signs.push(id + ": " + r.sign + " signs, " + JSON.stringify(r.rest));
      small += r.sign;
      r.plain.forEach((e) => { (bare[e] = bare[e] || []).push(id); });
      if (r.off.length) moved.push(id + ": " + r.off.slice(0, 2).join("; "));
      if (r.n) games += 1;
      things += r.n;
    }
    assert.ok(games > 120 && things > 450, "fixture: the pictures were on (" + things + " in " + games + " games)");
    assert.deepEqual(signs, [], "the signs over the question are pictures too (a letter, a number or a flag is itself)");
    assert.ok(small > 700, "fixture: the signs were found (" + small + ")");
    assert.deepEqual(moved, [], "a picture lies over its emoji and takes no room of its own");
    // a flag is a flag; the rest are signs (a plus between two piles, a ▶ on a button, a star not won yet), and his grandma's teapot
    const left = Object.entries(bare).filter(([e]) => !/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(e) && !["▶️", "▶", "▫️", "🫖"].includes(e));
    assert.deepEqual(left, [], "a plain emoji he can see beside the pictures");
  } finally { await c.close(); }
});

test("🍎 a thing is the RIGHT picture and it is painted; it follows when a game changes the word; words are left alone; and the day a sheet never comes, the emoji is there", async () => {
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    await go(p, "first-sound");
    const put = (t) => p.evaluate(async (text) => { const s = document.querySelector("#screen-first-sound .game__stage"); s.innerHTML = "<div id='bench' style='font-size:80px;background:#fff;width:300px;text-align:center'></div>"; document.getElementById("bench").textContent = text; await new Promise((ok) => setTimeout(ok, 0)); }, t);
    const see = () => p.evaluate(() => [...document.querySelectorAll("#bench .thing")].map((t) => { const n = t.querySelector(".thing__new"), st = getComputedStyle(n); return { e: t.dataset.thing, on: st.display !== "none", old: getComputedStyle(t.querySelector(".thing__old")).opacity, file: window.JoshToys.sheetOf(st.backgroundImage), at: st.backgroundPosition, w: Math.round(n.getBoundingClientRect().width) }; }));
    const arrived = () => p.waitForFunction(() => [...document.querySelectorAll("#bench .thing__new")].every((n) => getComputedStyle(n).display !== "none"), null, { timeout: 5000 });
    // …each one is the cell of the sheet where the tool drew it
    await put("🐶"); await arrived();
    assert.deepEqual(await see(), [{ e: "🐶", on: true, old: "0", file: "th-animals", at: "0% 0%", w: 101 }]);
    await put("🐻‍❄️"); await arrived();
    const bear = (await see())[0];
    assert.deepEqual([bear.e, bear.file, bear.at.replace(/\d+\.\d+/, (n) => (+n).toFixed(3))], ["🐻‍❄", "th-wild", "57.143% 0%"], "a polar bear is three characters and ONE picture, the fifth of its sheet");
    // …painted: the dog's own tan is on the paper, and so is a green frog in his place
    const ink = async (rgb) => { const b = await p.locator("#bench").boundingBox(); const d = decodePng(await p.screenshot({ clip: { x: b.x + 90, y: b.y, width: 120, height: b.height } })); let n = 0; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const q = d.px(x, y); if (rgb.every((v, k) => Math.abs(v - q[k]) < 46)) n += 1; } return n; };
    await put("🐶"); await arrived(); await p.waitForTimeout(60);
    const tan = await ink([240, 200, 140]);
    await p.evaluate(() => { document.getElementById("bench").textContent = "🐸"; }); // a game changes its mind
    await p.waitForTimeout(60);
    const [tan2, green] = [await ink([240, 200, 140]), await ink([112, 215, 120])];
    assert.equal((await see())[0].e, "🐸");
    assert.ok(tan > 300 && tan2 < tan / 4 && green > 300, "the dog, then the frog: " + [tan, tan2, green]);
    // …a row of three is three pictures, with the same words for a screen reader
    await put("🍎🍌 🍓"); await arrived();
    assert.deepEqual((await see()).map((t) => t.e), ["🍎", "🍌", "🍓"]);
    assert.equal(await p.evaluate(() => document.getElementById("bench").innerText.replace(/\s/g, "")), "🍎🍌🍓");
    // …a frog among words is a small picture of its own, and the words are left exactly as written
    await put("Hop! 🐸 Hop!"); await arrived();
    const among = await see();
    assert.deepEqual([among.map((t) => [t.e, t.file]), await p.evaluate(() => document.getElementById("bench").textContent)], [[["🐸", "th-small"]], "Hop! 🐸 Hop!"]);
    // …words alone, and a row with something we have no picture of, stay exactly as written
    for (const t of ["Hop!", "🐸🥂", "3", "🇺🇸"]) { await put(t); assert.deepEqual([await see(), await p.evaluate(() => document.getElementById("bench").innerHTML)], [[], t]); }
    // …a screen reader hears the thing once
    await put("🐸");
    assert.equal(await p.evaluate(() => document.querySelector("#bench .thing__new").getAttribute("aria-hidden")), "true");
  } finally { await c.close(); }
  // the sheet that never comes: a moment of nothing, and then the emoji
  const lost = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  try {
    await lost.c.route(/toys\/th-/, (r) => r.abort());
    await lost.p.goto(baseURL, { waitUntil: "load" });
    await go(lost.p, "rhyme");
    await lost.p.waitForFunction(() => [...document.querySelectorAll("#screen-rhyme .choice .thing__old")].filter((e) => getComputedStyle(e).opacity === "1").length === 3, null, { timeout: 8000 });
    const v = await lost.p.evaluate(() => [...document.querySelectorAll("#screen-rhyme .choice .thing")].map((t) => [getComputedStyle(t.querySelector(".thing__old")).opacity, getComputedStyle(t.querySelector(".thing__new")).display]));
    assert.deepEqual(v, [["1", "none"], ["1", "none"], ["1", "none"]], "the emoji he always had");
  } finally { await lost.c.close(); }
});

test("🎲 Game Night's cards and squares are the same pictures: no plain emoji on any board, nothing moved for them, and the farm's animals stand in the drawing where their emojis are", async () => {
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const ids = await p.evaluate(() => window.BoardData.BOXES.map((b) => b.id));
    assert.ok(ids.length >= 40, "fixture: every box");
    await p.evaluate(() => Promise.all(Object.keys(window.JoshToys.THINGS).map((id) => new Promise((ok) => window.JoshToys.load(id, ok))))); // the pictures are here
    const bare = {}, moved = []; let n = 0, inked = 0;
    for (const id of ids) {
      await p.evaluate((b) => { window.__BOARD.reset({ introSeen: true }); window.__BOARD.start(b, "river", true, 5, 0, true); }, id);
      await p.waitForFunction(() => { const s = document.getElementById("screen-board-play"); return s && !s.hidden; });
      await p.waitForLoadState("networkidle");
      const r = await p.evaluate(async () => {
        const s = document.getElementById("screen-board-play"), gap = (ms) => new Promise((ok) => setTimeout(ok, ms));
        const ONE = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*/gu, plain = new Set();
        let inked = 0;
        const look = () => {
          const w = document.createTreeWalker(s, 4);
          while (w.nextNode()) {
            const t = w.currentNode, up = t.parentElement;
            if (!t.data.trim() || t.data.replace(ONE, "").trim() || up.closest(".thing, .pic, .cover") || !up.getClientRects().length) continue;
            const pic = up.nextElementSibling; // in a drawing the picture is the next thing, over the emoji's own middle
            if (up.namespaceURI !== document.documentElement.namespaceURI && pic && pic.classList.contains("thing__svg")) {
              const a = up.getBBox(), at = (k) => Number(pic.getAttribute(k)); inked += 1; // (the drawing's own units: a rect would be the whole sheet's)
              if (Math.abs(a.x + a.width / 2 - at("x") - at("width") / 2) > 2 || Math.abs(a.y + a.height / 2 - at("y") - at("height") / 2) > a.height * 0.2 || getComputedStyle(up).opacity !== "0") plain.add(t.data + " is not under its picture");
              continue;
            }
            plain.add(t.data.trim());
          }
        };
        await gap(80); look();
        const hit = s.querySelector("button.bn-pad--on:not([disabled]), .bn-field button:not([disabled])");
        if (hit) hit.click();
        await gap(500); look();
        const rects = () => [...s.querySelectorAll(".bn-field *, .bn-pad *")].filter((e) => !e.closest(".thing, .things, .cover, .pic, svg")).map((e) => { const q = e.getBoundingClientRect(); return [e, q.left, q.top, q.width, q.height]; });
        const n = s.querySelectorAll(".thing").length, a = rects(), was = [...s.querySelectorAll(".thing")].map((t) => [t, t.nextSibling, t.parentNode]);
        s.__things.disconnect(); // (put back below: this screen lives on)
        const texts = was.map(([t]) => { const x = document.createTextNode(t.querySelector(".thing__old").textContent); t.replaceWith(x); return x; });
        const b = rects(), off = b.length === a.length ? a.map((x, i) => (x.slice(1).some((v, k) => Math.abs(v - b[i][k + 1]) > 1.1) ? x[0].className + " " + x.slice(1).map(Math.round) + " > " + b[i].slice(1).map(Math.round) : 0)).filter(Boolean) : ["the board changed while it was measured"];
        texts.forEach((x, i) => x.replaceWith(was[i][0]));
        s.__things = null; window.JoshToys.things(s);
        return { plain: [...plain], n, inked, off };
      });
      r.plain.forEach((e) => { (bare[e] = bare[e] || []).push(id); });
      if (r.off.length) moved.push(id + ": " + r.off.slice(0, 2).join("; "));
      n += r.n; inked += r.inked;
    }
    assert.ok(n > 200 && inked > 60, "fixture: pictures were found (" + n + " on cards, " + inked + " in drawings)");
    assert.deepEqual(bare, {}, "a plain emoji on a board");
    assert.deepEqual(moved, [], "a picture took room of its own");
  } finally { await c.close(); }
});

test("✂️ a picture cut out for a game that paints (Gobble Hole) is the one the tool drew for that emoji, whole, for every one of them; what has no picture gives nothing", async () => {
  // Gobble Hole's own test compares the ground with what `cut` gives it, so it can
  // not see `cut` giving the wrong picture. This reads the sheets themselves.
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const r = await p.evaluate(async () => {
      const bad = [], T = JoshToys, SIDE = 280, ACROSS = 8;
      let n = 0;
      const read = (src, sx, sy, w) => { const v = document.createElement("canvas"); v.width = v.height = w; const x = v.getContext("2d", { willReadFrequently: true }); x.drawImage(src, sx, sy, w, w, 0, 0, w, w); return x.getImageData(0, 0, w, w).data; };
      for (const id in T.THINGS) {
        const im = new Image(); im.src = "./assets/toys/" + id + ".webp"; await im.decode();
        const names = T.THINGS[id].match(/[0-9]\u20e3|.(?:\u200d.)*/gu);
        for (let k = 0; k < names.length; k++) {
          const cv = await new Promise((ok) => T.cut(names[k], ok));
          if (!cv || cv.width !== SIDE || cv.height !== SIDE) { bad.push(names[k] + ": no picture of " + SIDE); continue; }
          const a = read(cv, 0, 0, SIDE), b = read(im, (k % ACROSS) * SIDE, Math.floor(k / ACROSS) * SIDE, SIDE);
          let off = 0, ink = 0;
          for (let y = 5; y < SIDE; y += 10) for (let u = 5; u < SIDE; u += 10) { const i = (y * SIDE + u) * 4; for (let h = 0; h < 4; h++) off = Math.max(off, Math.abs(a[i + h] - b[i + h])); if (b[i + 3] > 128) ink++; }
          if (off > 3) bad.push(names[k] + ": not its own picture"); else if (ink < 40) bad.push(names[k] + ": hardly anything on it (" + ink + " of 784)");
          n++;
        }
      }
      return { n, bad, none: await new Promise((ok) => T.cut("⛎", ok)), word: await new Promise((ok) => T.cut("A", ok)) };
    });
    assert.ok(r.n >= 800, "fixture: every picture (" + r.n + ")");
    assert.deepEqual(r.bad, []);
    assert.deepEqual([r.none, r.word], [null, null], "nothing for what was never drawn");
  } finally { await c.close(); }
});

test("🃏 Word Cards: every card's picture is one of these pictures, in the emoji's own place; the menu and the shelves bring only the small sheet; and the answer is still on the back alone", async () => {
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  const got = new Set();
  p.on("request", (q) => { const m = /toys\/(th-[\w-]+)\.webp/.exec(q.url()); if (m) got.add(m[1]); });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    const arrived = (q) => p.waitForFunction((s) => { const a = [...document.querySelectorAll(s + " .thing")].filter((e) => e.getClientRects().length); return a.length && a.every((e) => getComputedStyle(e.querySelector(".thing__new")).display !== "none"); }, q, { timeout: 8000 });
    const plain = (q) => p.evaluate((s) => {
      const E = /[0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}/u, w = document.createTreeWalker(document.querySelector(s), 4), bad = [];
      while (w.nextNode()) { const n = w.currentNode, up = n.parentElement; if (E.test(n.data) && !/^[‹›▶◀]$/.test(n.data.trim()) && up.getClientRects().length && !up.closest(".thing, .cover")) bad.push(n.data.trim()); }
      return bad;
    }, q);
    await arrived("#menu");
    assert.deepEqual([...got], ["th-small"], "the menu brings the small sheet and nothing else");
    assert.deepEqual(await plain("#menu"), [], "a plain emoji on the menu");
    for (const [btn, screen, back] of [["#storyBtn", "#shelf", "#shback"], ["#hzStoryBtn", "#shelf", "#shback"]]) {
      await p.evaluate((q) => document.querySelector(q).click(), btn);
      await arrived(screen);
      assert.deepEqual(await plain(screen), [], "a plain emoji on the shelf");
      await p.evaluate((q) => document.querySelector(q).click(), back);
    }
    assert.deepEqual([...got], ["th-small"], "…and so do both shelves");
    // one card: only its own sheet comes
    await p.evaluate(() => document.querySelector("#allBtn").click());
    await arrived("#deck");
    assert.equal(got.size, 2, "one card brings one more sheet: " + [...got]);
    assert.equal(await p.evaluate(() => !!document.querySelector("#pic .thing") && !!document.querySelector("#pic").closest("[aria-hidden=true]")), true, "the answer is not in the tree before the flip");
    const wrote = await p.evaluate(() => [document.querySelector("#card").innerText.replace(/\s/g, ""), document.querySelector("#pic").textContent.trim()]);
    assert.ok(wrote[1] && wrote[0].includes(wrote[1]), "fixture: the emoji is still what is written there: " + JSON.stringify(wrote));
    // every card of every kind, dealt one after the other: the picture is the card's own
    const r = await p.evaluate(async () => {
      const bad = [], N = (e) => e.replace(/\uFE0F/g, ""), same = (a, b) => JSON.stringify(JoshToys.thingOf(a)) === JSON.stringify(JoshToys.thingOf(b));
      const all = [...WORDS.filter((w) => w[2] !== "sight"), ...HANZI, ...XINZI], beat = () => new Promise((ok) => setTimeout(ok, 0));
      let n = 0;
      for (const w of all) {
        start([w], "x", "test", "grouped"); await beat();
        for (let k = 0; k < 80 && document.querySelector("#pic .thing__new") && getComputedStyle(document.querySelector("#pic .thing__new")).display === "none"; k++) await new Promise((ok) => setTimeout(ok, 25)); // its sheet, the first time
        const t = document.querySelector("#pic .thing"), box = document.querySelector("#pic").getBoundingClientRect(), s = t && t.querySelector(".thing__new").getBoundingClientRect();
        if (!t || document.querySelectorAll("#pic .thing").length !== 1 || !same(t.dataset.thing, N(w[1]))) bad.push(w[0] + " " + w[1]);
        else if (Math.abs(s.left + s.width / 2 - box.left - box.width / 2) > 4 || s.width > box.width * 1.05) bad.push(w[0] + ": not in the middle of its sticker");
        n += 1;
      }
      return { n, bad };
    });
    assert.ok(r.n > 680, "fixture: every card (" + r.n + ")");
    assert.deepEqual(r.bad, [], "a card without its picture");
    // …and every other screen he opens: the matching board, the listening game, the pad, a lesson, a page of a book, the sentences
    await p.evaluate(() => { document.querySelector("#back").click(); });
    for (const [btn, screen] of [["#matchBtn", "#match"], ["#hearBtn", "#hear"], ["#hzHearBtn", "#hear"], ["#writeBtn", "#write"], ["#learnBtn", "#learn"], ["#sentEnBtn", "#sent"], ["#storyBtn", "#story"]]) {
      await p.reload({ waitUntil: "load" });
      await p.evaluate((q) => document.querySelector(q).click(), btn);
      if (screen === "#story") await p.evaluate(() => document.querySelector("#books .book").click());
      await arrived(screen);
      assert.deepEqual(await plain(screen), [], "a plain emoji on " + screen);
    }
    assert.deepEqual(errs, []);
  } finally { await c.close(); }
});

test("🐢 pictures that come late move nothing: in every game and every New Worlds level the things he taps stay where they were, and meanwhile something is there to see", async () => {
  // On a very slow signal the old drawings stand in. They used to be a different
  // size from the pictures, so 112 of the 126 games with a picture jumped under his
  // finger the moment it came; three had nothing at all to tap or to count until then.
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  let come; const wait = new Promise((ok) => { come = ok; });
  await c.route(/assets\/toys\//, async (r) => { await wait; r.continue().catch(() => {}); });
  // where everything stands (a picture's insides, and the scene that arrives behind it all, aside)
  const where = (root) => p.evaluate((q) => {
    const s = document.querySelector(q);
    return { pics: s.querySelectorAll(".pic").length, old: s.querySelectorAll(".pic--old").length,
      bare: [...s.querySelectorAll(".pic--old")].filter((e) => e.getClientRects().length && !e.querySelector(".pic__old").innerHTML && getComputedStyle(e).backgroundImage === "none").map((e) => e.dataset.pic),
      small: [...s.querySelectorAll(".pic--flat")].filter((e) => { const a = e.getBoundingClientRect(), b = e.querySelector("svg"), g = b && b.getBoundingClientRect(); return b && a.height && (Math.abs(g.height - a.height) > 2 || g.bottom > a.bottom + 2); }).map((e) => e.dataset.pic),
      els: [...s.querySelectorAll("*")].filter((e) => !e.closest(".pic, .thing, .cover, .place, .backdrop, svg")).map((e) => { const r = e.getBoundingClientRect(); return [e.tagName + "." + String(e.className).slice(0, 40), Math.round(r.top), Math.round(r.height), e.matches("button, .tap") ? Math.round(r.left) : 0, e.matches("button, .tap") ? Math.round(r.width) : 0]; }) };
  }, root);
  const moved = (a, b) => {
    if (a.els.length !== b.els.length) return "a different board (" + a.els.length + " / " + b.els.length + ")";
    const k = a.els.findIndex((e, i) => [1, 2, 3, 4].some((j) => Math.abs(e[j] - b.els[i][j]) > 3)); // (down the page, or a button anywhere: words gain a paper behind them, sideways)
    return k < 0 ? "" : a.els[k] + " > " + b.els[k].slice(1);
  };
  try {
    await p.goto(baseURL, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.JoshGames && window.JoshGames.length > 250 && window.__TOWN);
    await p.evaluate(() => { window.JoshToys.PATIENCE_MS = 700; }); // (five seconds, for him)
    const ids = await p.evaluate(() => window.JoshGames.map((g) => g.id));
    const levels = (await p.evaluate(() => window.__TOWN.worlds())).flatMap((w) => w.levels.map((l) => [w.id, l]));
    // (Safari lets a page go to 200 places in ten seconds, and then stays where it is: ask again until it went)
    const game = (id, ms) => p.evaluate(async ([id, ms]) => { while (location.hash !== "#" + id) { location.hash = "#" + id; if (location.hash !== "#" + id) await new Promise((ok) => setTimeout(ok, 500)); } await new Promise((ok) => setTimeout(ok, ms)); }, [id, ms]);
    const level = async (w, l) => { await p.evaluate(async ([a, b]) => { do { window.__TOWN.start(a, b, { seed: 3 }); if (location.hash !== "#town-play") await new Promise((ok) => setTimeout(ok, 500)); } while (location.hash !== "#town-play"); }, [w, l]); await p.waitForFunction(([a, b]) => { const s = window.__TOWN.state(); return s && s.world === a && s.level === b; }, [w, l]); };
    for (const id of ids) await game(id, 4); // started, every one, so they wait together
    await p.waitForTimeout(1100);
    const before = {}, bad = [], bare = [], small = []; let late = 0;
    for (const id of ids) { await game(id, 20); const a = before[id] = await where("#screen-" + id + " .game__stage"); if (a.old) late += 1; if (a.bare.length) bare.push(id + ": " + [...new Set(a.bare)]); if (a.small.length) small.push(id + ": " + [...new Set(a.small)]); }
    const lv = {};
    for (const [w, l] of levels) { await level(w, l); await p.waitForFunction(() => { const s = document.getElementById("screen-town-play"); return !s.querySelector(".pic") || s.querySelector(".pic--old"); }); lv[w + "/" + l] = await where("#screen-town-play"); }
    assert.ok(late > 95 && Object.values(lv).filter((a) => a.old).length > 40, "fixture: the pictures were late (" + late + ")");
    come();
    await p.waitForFunction(() => Object.keys(window.JoshToys.SHEETS).every((id) => !document.querySelector('.pic--old[data-pic="' + id + '"]')), null, { timeout: 20000 });
    for (const id of ids) { await game(id, 20); const m = moved(before[id], await where("#screen-" + id + " .game__stage")); if (m) bad.push(id + ": " + m); }
    for (const [w, l] of levels) { await level(w, l); await p.waitForTimeout(60); const m = moved(lv[w + "/" + l], await where("#screen-town-play")); if (m) bad.push(w + "/" + l + ": " + m); }
    assert.deepEqual(bad, [], "a picture that comes late moved the game");
    // what is still bare has nothing to say yet: a finished drawing, tea not made, a pizza not begun, a wagon's own paint
    assert.deepEqual([...new Set(bare.flatMap((b) => b.split(": ")[1].split(",")))].sort(), ["dotpics", "pizza", "scale", "teaset", "wagon"], "a game with an empty place where its picture goes: " + bare.join("; "));
    assert.deepEqual(small, [], "an emoji that stands in is as big as the picture");
  } finally { come(); await c.close(); }
});

// Old art he can SEE: a mark, an emoji or a drawing that a picture is about to take the place of.
// (Flags, a ▶ on a button and her moons are not waiting for a picture; Poopa's world is Josh's own drawings.)
const OLD_ART = () => {
  const E = /[0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}/u, out = new Set();
  const seen = (el) => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.display === "none" || Number(c.opacity) < 0.05) return false; } const c = getComputedStyle(el); return c.visibility === "visible" && c.fontSize !== "0px"; };
  const w = document.createTreeWalker(document.body, 4);
  while (w.nextNode()) {
    const t = w.currentNode, u = t.parentElement, d = t.data.replace(/\u25B6(?!\uFE0F)/g, "");
    if (!E.test(d) || u.closest("script, style, .poopa-screen, .hl-moonchip, .hl-mooncell, .td-screen") || !u.getClientRects().length || !seen(u)) continue;
    out.add((u.getAttribute("class") || u.id || u.tagName) + " " + d.trim().slice(0, 30));
  }
  for (const s of document.querySelectorAll(".cover__old svg, .pic__old > *, .seek-ground [data-set]")) if (s.getClientRects().length && seen(s)) out.add("a drawing in " + (s.closest("[class]").parentElement.getAttribute("class") || "?"));
  return [...out];
};
test("🎨 the old art is NEVER the first thing he sees: with every picture still on its way, no menu, game, level, board, place or card shows an old emoji or drawing", async () => {
  // The menus used to show their old emojis until their pictures came, every time a shelf was
  // opened, and a game showed its old drawings after 0.7s: "I still see the old artwork flash".
  const bad = {}, open3 = await Promise.all([0, 1, 2].map(async () => {
    const o = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
    // a sheet never answers, and his five seconds of patience never run out
    await o.c.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => (ms >= 5000 ? 0 : st(f, ms, ...a)); });
    await o.c.route(/assets\/toys\//, () => {});
    return o;
  }));
  const look = async (p, name) => { const v = await p.evaluate(OLD_ART); if (v.length) bad[name] = v; };
  let screens = 0;
  try {
    // the page as it is written, before one script has run: what an app shows as it opens
    for (const f of ["", "wordcards.html"]) {
      const { c, p } = await open({ javaScriptEnabled: false, serviceWorkers: "block" });
      await p.goto(baseURL + f, { waitUntil: "load" }); await look(p, "no scripts yet: " + (f || "the front door")); await c.close(); screens += 1;
    }
    const first = open3[0].p;
    await first.goto(baseURL, { waitUntil: "domcontentloaded" });
    await first.waitForFunction(() => window.JoshGames && window.__TOWN);
    assert.ok(await first.evaluate(() => window.JoshToys.PATIENCE_MS) >= 4000, "a picture on an ordinary signal is given time to come");
    const list = await first.evaluate(() => {
      const L = ["", "home", "board-night"];
      document.querySelectorAll(".screen").forEach((s) => { const i = s.id.replace(/^screen-/, ""); if (!/^(td-|start$|board-who$|board-pick$|hole-land$|town-world$)|-play$/.test(i)) L.push(i); }); // (those four are opened with a name, below)
      window.JoshGames.forEach((g) => L.push(g.id));
      window.HoleData.LANDS.forEach((l) => L.push("hole-land-" + l.id));
      window.BoardData.BOXES.forEach((x) => L.push("board-who-" + x.id, "board-pick-" + x.id + "-cpu", ["__BOARD", x.id]));
      window.SeekData.PLACES.forEach((x) => L.push(["__SEEK", x.id]));
      window.__TOWN.worlds().forEach((w) => { L.push("town-" + w.id); w.levels.forEach((l) => L.push(["__TOWN", w.id, l])); });
      return L.filter((x, i) => L.indexOf(x) === i);
    });
    const at = (p, x) => p.evaluate(async (y) => {
      const all = {}; window.BoardData.BOXES.forEach((b) => { all[b.id] = 9; }); // (every box is on the shelf)
      if (typeof y === "string") { if (/^board-/.test(y)) window.__BOARD.reset({ introSeen: true, done: all }); location.hash = "#" + y; }
      else if (y[0] === "__BOARD") { window.__BOARD.reset({ introSeen: true, done: all }); window.__BOARD.start(y[1], "river", true, 5, 0, true); }
      else if (y[0] === "__SEEK") { location.hash = "#seek-play"; window.__SEEK.start(y[1]); }
      else window.__TOWN.start(y[1], y[2], { seed: 3 });
      await new Promise((ok) => setTimeout(ok, 40)); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      // it is really UP: a walk that opens nothing finds nothing
      const want = typeof y === "string" ? null : { __BOARD: "screen-board-play", __SEEK: "screen-seek-play", __TOWN: "screen-town-play" }[y[0]];
      const s = [...document.querySelectorAll(".screen")].filter((e) => !e.hidden).map((e) => e.id);
      return want ? s.join() === want : typeof y !== "string" || !y || s.join() !== "screen-start";
    }, x);
    await Promise.all(open3.map(async ({ p }, k) => {
      if (k) { await p.goto(baseURL, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.JoshGames && window.__TOWN); }
      for (let i = k; i < list.length; i += 3) { assert.ok(await at(p, list[i]), "fixture: " + list[i] + " did not open"); await look(p, String(list[i])); screens += 1; }
      if (k) return;
      // Word Cards: its menu, and every screen its buttons open
      await p.goto(baseURL + "wordcards.html", { waitUntil: "domcontentloaded" });
      const n = await p.evaluate(() => document.querySelectorAll("#menu button:not(.jump)").length);
      assert.ok(n > 50, "fixture: every button on her menu (" + n + ")");
      await look(p, "word cards"); screens += 1;
      for (let i = 0; i < n; i++) {
        const what = await p.evaluate(async (j) => {
          const b = document.querySelectorAll("#menu button:not(.jump)")[j]; if (!b.getClientRects().length) return "";
          b.click(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); return b.textContent.trim();
        }, i);
        if (what) { await look(p, "word cards, " + what); screens += 1; }
        await p.evaluate(() => { document.querySelectorAll(".wrap").forEach((w) => w.classList.toggle("hidden", w.id !== "menu")); });
      }
    }));
    assert.ok(screens > 500, "fixture: every screen was looked at (" + screens + ")");
    assert.deepEqual(bad, {}, "old art he sees while its picture is on its way");
  } finally { await Promise.all(open3.map((o) => o.c.close())); }
});

test("🎨 …and when they do come, every way a picture reaches the screen really shows it: a door, a tile, a round button, a sign, a thing he taps, a toy, a square of a board, and Seek & Find's crowd", async () => {
  // (one of the ways was left calling something that was gone: Seek & Find waited for ever, and only its party's test knew)
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" }), errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  const shown = async (sel, what) => {
    await p.waitForFunction((q) => { const e = [...document.querySelectorAll(q)].filter((x) => x.getClientRects().length || x.parentElement.getClientRects().length); return e.length && e.every((x) => { const s = getComputedStyle(x); return s.display !== "none" && (x.tagName === "IMG" || x.tagName === "svg" || /blob:/.test(s.backgroundImage)); }); }, sel, { timeout: 8000 })
      .catch(() => assert.fail(what + ": its picture never showed"));
    const old = await p.evaluate(OLD_ART); assert.deepEqual(old, [], what);
  };
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    await shown("#screen-start .cover__new", "the front door");
    await shown("#sound-toggle .cover__new", "a round button");
    await go(p, "home"); await shown("#screen-home .cover__new", "his home");
    await go(p, "rhyme"); await shown("#screen-rhyme .thing__new", "the signs, and the things he taps");
    await go(p, "dump-truck"); await shown("#screen-dump-truck .pic__sheet", "a toy");
    await p.evaluate(() => { window.__BOARD.reset({ introSeen: true }); window.__BOARD.start("hen", "river", true, 5, 0, true); });
    await shown("#screen-board-play .thing__svg", "the squares of the farm");
    for (const place of ["park", "dino"]) { await p.evaluate((x) => { location.hash = "#seek-play"; window.__SEEK.start(x); }, place); await p.locator("#screen-seek-play").waitFor({ state: "visible" }); await shown("#screen-seek-play .cover__new", "Seek & Find, " + place); }
    await p.evaluate(() => { location.hash = "#seek-album"; });
    await p.locator("#screen-seek-album").waitFor({ state: "visible", timeout: 5000 });
    await shown("#screen-seek-album .cover__new", "the sticker album");
    assert.deepEqual(errs, []);
  } finally { await c.close(); }
});

test("🎨 …and while he waits there is something soft where each picture will be; one dropped request does not cost him the picture", async () => {
  const { c, p } = await open({ serviceWorkers: "block" });
  let drop = 2, asked = 0;
  await c.route(/toys\/tl-numbers\.webp/, (r) => { asked += 1; if (drop > 0) { drop -= 1; r.abort(); } else r.continue(); });
  try {
    await p.goto(baseURL + "#home", { waitUntil: "load" });
    await p.evaluate(() => { location.hash = "#cat-numbers"; });
    await p.waitForFunction(() => { const s = getComputedStyle(document.querySelector("#screen-cat-numbers .cover--tl-numbers"), "::after"); return s.content !== "none" && Number(s.opacity) > 0.3; }, null, { timeout: 5000 });
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("#screen-cat-numbers .cover--tl-numbers .cover__old")).opacity), "0", "never the emoji, though the first try is lost");
    await p.waitForFunction(() => document.documentElement.classList.contains("covers-tl-numbers"), null, { timeout: 8000 });
    assert.equal(asked, 3, "asked again, twice");
    const v = await p.evaluate(() => { const t = document.querySelector("#screen-cat-numbers .cover--tl-numbers"); return [getComputedStyle(t.querySelector(".cover__new")).display, getComputedStyle(t.querySelector(".cover__old")).display, getComputedStyle(t, "::after").content]; });
    assert.deepEqual(v, ["block", "none", "none"], "the picture, and nothing left breathing over it");
  } finally { await c.close(); }
});

// A plain emoji he can see: any that is not under its picture. The ▶ on a button is lettering, a moon in her
// moon game wears its own drawing, and Poopa's world is Josh's own drawings.
const PLAIN = (q) => {
  const E = /[0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}/u, out = new Set(), w = document.createTreeWalker(document.querySelector(q), 4);
  while (w.nextNode()) {
    const t = w.currentNode, u = t.parentElement, d = t.data.replace(/\u25B6(?!\uFE0F)/g, "");
    if (!E.test(d) || !u.getClientRects().length || u.closest(".thing, .cover, .pic, script, style, .poopa-screen, .hl-moonchip, .hl-mooncell")) continue;
    const c = getComputedStyle(u); if (c.opacity === "0" || c.visibility === "hidden") continue;
    out.add((u.getAttribute("class") || u.tagName) + " " + d.trim().slice(0, 40));
  }
  return [...out];
};

// The things he taps, in rows: a last row that is not full stands in the middle of the board, not at
// the left with a hole beside it. (Whatever holds two or more buttons is a board; how many rows it
// has, and how wide they are, is read off the screen.)
const ROWS = (q) => {
  const out = [], S = document.querySelector(q);
  for (const g of new Set([...S.querySelectorAll(".game__stage button")].map((b) => b.parentElement))) {
    const R = [...g.children].filter((e) => e.tagName === "BUTTON" && e.offsetWidth && getComputedStyle(e).position !== "absolute").map((e) => ({ l: e.offsetLeft, r: e.offsetLeft + e.offsetWidth, y: e.offsetTop })), rows = [];
    for (const b of R) { const w = rows.find((x) => Math.abs(x.y - b.y) < 8); if (w) { w.n += 1; w.l = Math.min(w.l, b.l); w.r = Math.max(w.r, b.r); } else rows.push({ y: b.y, n: 1, l: b.l, r: b.r }); }
    if (rows.length < 2) continue;
    rows.sort((a, b) => a.y - b.y);
    const f = rows[0], z = rows[rows.length - 1], off = Math.round((z.l + z.r) / 2 - (f.l + f.r) / 2);
    if (z.n < f.n) out.push([g.className.split(" ").pop() + " " + rows.map((x) => x.n).join("+"), off]);
  }
  return out;
};

test("🎁 no plain emoji anywhere a child looks: every game from its first screen to its party, every menu, every New Worlds level — and on every board of every game a last row that is not full stands in the middle", async () => {
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    await p.evaluate(() => { window.JoshFramework.pace = 0.05; });
    const ids = await p.evaluate(() => window.JoshGames.map((g) => g.id)), bad = [], unfinished = [], short = {}, left = [];
    for (const id of ids) {
      await p.evaluate((h) => { location.hash = "#" + h; }, id);
      const r = await p.evaluate(async ([id, src, rsrc]) => {
        const look = eval(src), rows = eval(rsrc), short = {}, s = document.getElementById("screen-" + id), out = new Set(), gap = (ms) => new Promise((ok) => setTimeout(ok, ms)), see = () => { look("#screen-" + id).forEach((e) => out.add(e)); rows("#screen-" + id).forEach(([k, off]) => { short[k] = off; }); };
        await gap(50); see();
        for (let k = 0, t0 = performance.now(); performance.now() - t0 < 25000 && !s.dataset.won; k++) { const t = s.querySelector("[data-correct]") || s.querySelector("[data-toy]"); if (t) t.click(); await gap(k < 30 ? 14 : 30); see(); }
        await gap(50); see(); return { out: [...out], won: !!s.dataset.won, short };
      }, [id, "(" + PLAIN + ")", "(" + ROWS + ")"]);
      if (!r.won) unfinished.push(id);
      Object.entries(r.short).forEach(([k, off]) => { short[id] = 1; if (Math.abs(off) > 2) left.push(id + ": " + k + ", " + off + "px off the middle"); });
      r.out.forEach((e) => bad.push(id + ": " + e));
    }
    assert.ok(ids.length > 250); assert.deepEqual(unfinished, [], "fixture: every game was played to its party");
    assert.deepEqual(bad, [], "a plain emoji among the pictures in a game");
    assert.ok(Object.keys(short).length >= 8, "fixture: boards with a last row that is not full: " + Object.keys(short));
    assert.deepEqual(left, [], "a card left over by itself at the side");
    // the menus (whatever screen is not a game, but the front door, the fort and the ones a game is played on)
    const menus = await p.evaluate(() => [...document.querySelectorAll('.screen[id^="screen-"]')].map((s) => s.id.slice(7)).filter((h) => !window.JoshGames.some((g) => g.id === h) && !/^(td-|poopa|start$)|-play$/.test(h)));
    assert.ok(menus.length > 25, "fixture: the menus were found (" + menus.length + ")");
    for (const h of menus) { await p.evaluate((x) => { location.hash = "#" + x; }, h); await p.waitForTimeout(90); (await p.evaluate(PLAIN, "#screen-" + h)).forEach((e) => bad.push("#" + h + ": " + e)); }
    for (const w of await p.evaluate(() => window.__TOWN.worlds())) for (const l of w.levels) {
      await p.evaluate(([a, b]) => window.__TOWN.start(a, b, { seed: 3 }), [w.id, l]); await p.waitForTimeout(90);
      (await p.evaluate(PLAIN, "#screen-town-play")).forEach((e) => bad.push(w.id + "/" + l + ": " + e));
    }
    assert.deepEqual(bad, [], "a plain emoji among the pictures on a menu or in New Worlds");
  } finally { await c.close(); }
});

test("🗺️ the maps are thick: every piece of land has a darker side under it and light on it, nothing lies over a region's outline, and Antarctica is a round piece of its own", async () => {
  await page.goto(baseURL, { waitUntil: "load" });
  const maps = await page.evaluate(() => window.JoshGames.filter((g) => g.map).map((g) => [g.id, g.map]));
  assert.ok(maps.length >= 8, "fixture: the map games");
  for (const [id, map] of maps) {
    await go(page, id);
    const r = await page.evaluate(([id, map]) => {
      const water = /^(sea|pacific|atlantic|indian|arctic|southern|reef)$/, svg = document.querySelector("#screen-" + id + " .map__art svg"), all = [...svg.querySelectorAll("path")];
      const own = all.filter((e) => e.dataset.region), was = (window.JoshMaps[map].svg.match(/<path [^>]*data-region="/g) || []).length, bad = [];
      const lum = (c) => { const m = getComputedStyle(svg).color && c.match(/\w\w/g).map((h) => parseInt(h, 16)); return m[0] * 0.3 + m[1] * 0.6 + m[2] * 0.1; };
      for (const e of own) {
        if (water.test(e.dataset.region)) continue;
        const sides = all.filter((x) => !x.dataset.region && x.getAttribute("d") === e.getAttribute("d") && /^translate\(0 [1-9]/.test(x.getAttribute("transform") || ""));
        if (sides.length < 2) bad.push(e.dataset.region + ": no side");
        else if (sides.some((x) => all.indexOf(x) > all.indexOf(own.find((o) => !water.test(o.dataset.region))))) bad.push(e.dataset.region + ": its side lies over the land");
        else if (sides.some((x) => lum(x.getAttribute("fill")) > lum(e.getAttribute("fill")) * 0.85)) bad.push(e.dataset.region + ": its side is not darker");
      }
      const lit = all.filter((e) => /jart-lit/.test(e.getAttribute("fill") || ""));
      return { bad, own: own.length, was, land: own.filter((e) => !water.test(e.dataset.region)).length, lit: lit.length === 1 && all.indexOf(lit[0]) > all.indexOf(own[own.length - 1]) };
    }, [id, map]);
    assert.deepEqual(r.bad, [], id);
    assert.equal(r.own, r.was, id + ": every region is drawn once, as the map has it");
    assert.ok(r.land > 0 && r.lit, id + ": one light over all of its land");
  }
  // From the side of the world map Antarctica is a strip along the bottom edge; on its card it is seen from above
  const an = await page.evaluate(() => { const d = window.JoshMaps.WORLD_MAP.polar.an, s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), q = document.createElementNS("http://www.w3.org/2000/svg", "path"); q.setAttribute("d", d); s.append(q); document.body.append(s); const b = q.getBBox(); s.remove(); return b.width / b.height; });
  assert.ok(an > 0.75 && an < 1.5, "Antarctica from above is about as wide as it is tall (" + an.toFixed(2) + ")");
});

test("🧺 every sheet of pictures is held ONCE, however many games and buttons wear it (Safari kept a copy for each, and a long play filled its memory until the page died)", async () => {
  // Found when the online phone checks froze: Safari's engine gives every element that names a
  // picture by its web address a request and an unpacked copy (15MB) of its own, and keeps it
  // after the game is left. 160 games took the page from 0.7GB to 3.9GB; 413 killed it.
  const { c, p } = await open({ reducedMotion: "reduce", serviceWorkers: "block" });
  const asked = {}; p.on("request", (q) => { const m = /assets\/toys\/([\w-]+)\.(?:webp|jpg)/.exec(q.url()); if (m && q.resourceType() === "fetch") asked[m[1]] = (asked[m[1]] || 0) + 1; });
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const ids = await p.evaluate(() => window.JoshGames.map((g) => g.id).filter((id, k) => k % 4 === 0));
    for (const id of ids) await p.evaluate(async (h) => { location.hash = "#" + h; await new Promise((ok) => setTimeout(ok, 30)); }, id);
    await p.evaluate(() => window.__BOARD.start("hen", "river", true, 5, 0, true)); // the farm's animals are pictures inside a drawing
    // (they come a few at a time, on a busy machine with seconds between them: first most of them, then until no more have come for a second)
    await p.waitForFunction(() => [...document.documentElement.classList].filter((c) => c.startsWith("covers-")).length > 50, null, { timeout: 90000, polling: 250 }).catch(() => {});
    for (let k = 0, was = -1, same = 0; k < 120 && same < 4; k++) { const n = await p.evaluate(() => document.documentElement.classList.length + document.querySelectorAll(".pic--old, .pic--wait").length * 1000); same = n === was ? same + 1 : 0; was = n; await p.waitForTimeout(250); }
    const r = await p.evaluate(() => {
      const bad = [], by = {}; let n = 0;
      const see = (what, url) => { n += 1; const id = window.JoshToys.sheetOf(url); if (!/^(?:url\("?)?blob:/.test(url) || !id) bad.push(what + ": " + String(url).slice(0, 70)); else (by[id] = by[id] || new Set()).add(String(url).replace(/^url\("?|"?\)$/g, "")); };
      document.querySelectorAll(".pic__sheet, .place__pic").forEach((i) => see(i.className, i.src));
      document.querySelectorAll(".thing__svg image").forEach((i) => see("in a drawing", i.getAttribute("href")));
      // (every one that is on the page, the hidden games' too: a cover or a thing whose sheet is here)
      document.querySelectorAll(".cover__new, .thing__new").forEach((e) => { const b = getComputedStyle(e).backgroundImage; if (/assets\/toys/.test(e.getAttribute("style") || "")) bad.push("its own address: " + e.className); if (b !== "none") see(e.className, b); });
      return { n, bad: [...new Set(bad)].slice(0, 8), many: Object.entries(by).filter(([, s]) => s.size !== 1).map(([id]) => id), sheets: Object.keys(by).length };
    });
    assert.ok(r.n > 600 && r.sheets > 50, "fixture: pictures were found (" + r.n + " on " + r.sheets + " sheets)");
    assert.deepEqual(r.bad, [], "an element names a picture's web address, so Safari keeps a copy for it alone");
    assert.deepEqual(r.many, [], "a sheet with two addresses is held twice");
    assert.deepEqual(Object.entries(asked).filter(([, k]) => k !== 1), [], "each sheet is asked for once");
  } finally { await c.close(); }
});

test("🎉 the friend who jumps in STAYS where the game left him room: not on anything, above Again, gone with it — and where there is a board he goes, and only one of him anywhere", async () => {
  const { c, p } = await open();
  try {
    await p.goto(baseURL + "#home");
    await p.evaluate(() => { window.JoshGames.forEach((g) => localStorage.setItem("josh-won-" + g.id, "1")); window.JoshFramework.pace = 0.05; }); // (no stickers over him)
    const play = async (id) => {
      await p.evaluate((h) => { location.hash = "#" + h; }, id);
      await p.waitForSelector("#screen-" + id + ":not([hidden])");
      await p.evaluate(async (id) => { const s = document.getElementById("screen-" + id); for (let i = 0; i < 900 && !s.dataset.won; i++) { const t = s.querySelector("[data-correct]") || s.querySelector("[data-toy]"); if (t) t.click(); await new Promise((ok) => setTimeout(ok, 8)); } }, id);
      await p.waitForFunction((id) => { const s = document.getElementById("screen-" + id); return s.dataset.won && !s.querySelector(".win-hero"); }, id, { timeout: 15000 });
      return p.evaluate((id) => {
        const s = document.getElementById("screen-" + id), who = [...s.querySelectorAll(".win-stay")], m = s.querySelector(".game__mascot");
        const v = { n: who.length, m: m ? getComputedStyle(m).visibility : "", pop: s.classList.contains("has-pop") };
        if (who[0]) { const r = who[0].getBoundingClientRect(), a = [...s.querySelectorAll("button")].filter((b) => /Again|再来/.test(b.textContent) && b.offsetWidth)[0].getBoundingClientRect(); v.big = Math.round(r.width); v.clear = Math.round(a.top - r.bottom); v.pic = /cover--bud-/.test(who[0].innerHTML); }
        return v;
      }, id);
    };
    for (const id of ["bubbles", "balloon", "fix-toys", "match-all", "team-treasure"]) {
      const v = await play(id);
      assert.deepEqual([v.n, v.m, v.pop, v.pic], [1, "", false, true], id + ": he stays: " + JSON.stringify(v));
      assert.ok(v.big >= 150 && v.clear >= 0, id + ": big, and clear of Again: " + JSON.stringify(v));
      await p.evaluate((id) => { [...document.querySelectorAll("#screen-" + id + " button")].filter((b) => /Again/.test(b.textContent) && b.offsetWidth)[0].click(); }, id);
      assert.equal(await p.evaluate((id) => document.querySelectorAll("#screen-" + id + " .win-stay").length, id), 0, id + ": a new game, and he is off it");
    }
    for (const id of ["memory", "garden", "find-twins"]) assert.equal((await play(id)).n, 0, id + ": there is a board where he would stand");
    const q = await play("first-sound");
    assert.deepEqual([q.n, q.m], [0, "visible"], "the one beside the board is him: never two");
    // ROOM is about what can be SEEN. A picture is one square of a big sheet, and the rest of the sheet
    // reaches past its window: found when the treasure chest sent him away from an empty board, one
    // game in two. `where`: the foot of a window, measured from the top of his own box.
    const beside = (where, hides) => p.evaluate(async ({ where, hides }) => {
      const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), s = document.getElementById("screen-bubbles");
      location.hash = "#bubbles"; await nap(60); s.__start();
      const w = document.createElement("div"), sheet = document.createElement("div");
      w.style.cssText = "position:fixed;left:40%;width:20%;height:60px;top:-200px;" + (hides ? "overflow:hidden;" : "");
      sheet.style.cssText = "height:300px;background:#a33;"; w.append(sheet); s.querySelector(".game__stage").append(w);
      for (let i = 0; i < 400 && !s.dataset.won; i++) { const t = s.querySelector("[data-correct]"); if (t) t.click(); await nap(4); }
      let him; for (let i = 0; i < 100 && !(him = s.querySelector(".win-hero")); i++) await nap(10);
      const h = him.offsetParent ? him.offsetParent.getBoundingClientRect() : { top: 0 }, top = getComputedStyle(him).position === "fixed" ? him.offsetTop : h.top + him.offsetTop;
      w.style.top = top + where - 60 + "px";
      for (let i = 0; i < 100 && s.querySelector(".win-hero"); i++) await nap(50);
      return { n: s.querySelectorAll(".win-stay").length, top: Math.round(top), left: w.isConnected };
    }, { where, hides });
    const beyond = await beside(-20, true), foot = await beside(14, true), seen = await beside(-20, false), under = await beside(60, true);
    assert.ok(beyond.left && beyond.top > 300, "fixture: the picture is still on the finished board, above him " + JSON.stringify(beyond));
    assert.equal(beyond.n, 1, "a sheet hidden behind its window is not standing where he does");
    assert.equal(foot.n, 1, "a picture's foot at the air over his head is not in his way");
    assert.equal(seen.n, 0, "the same thing with nothing to hide it IS in his way");
    assert.equal(under.n, 0, "and so is a picture that comes down over him");
    // he walks home in the middle of the party: nobody is standing there on another screen
    await p.evaluate(() => { location.hash = "#bubbles"; }); await p.waitForSelector("#screen-bubbles:not([hidden])");
    await p.evaluate(() => { const s = document.getElementById("screen-bubbles"); for (let i = 0; i < 40 && !s.dataset.won; i++) { const t = s.querySelector("[data-correct]"); if (t) t.click(); } location.hash = "#home"; });
    await p.waitForTimeout(1900);
    assert.equal(await p.evaluate(() => document.querySelectorAll("#screen-bubbles .win-stay, #screen-bubbles .win-hero").length), 0);
  } finally { await c.close(); }
});

test("🚀 zero, and the rocket is GONE: it does not stand half-faded over the game's name; the pad has a new one for the next round — and a two-player game's name is just its name", async () => {
  const { c, p } = await open();
  try {
    await p.goto(baseURL + "#team-rocket");
    await p.waitForSelector("#screen-team-rocket:not([hidden])");
    assert.equal(await p.evaluate(() => document.querySelector("#screen-team-rocket .game__title").textContent), "Team Countdown");
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".screen.game .game__title")].map((e) => e.textContent).filter((t) => /player/.test(t))), [], "…in every one of them");
    assert.ok(await p.evaluate(() => window.JoshGames.filter((g) => /\(2 players\)$/.test(g.title)).length >= 15), "the shelf still says who it is for");
    const op = (q) => p.evaluate((q) => +getComputedStyle(document.querySelector(q)).opacity, q);
    assert.equal(await op("#screen-team-rocket .rocket-art"), 1);
    for (let k = 0; k < 5; k++) await p.evaluate(() => document.querySelector("#screen-team-rocket [data-correct]").click());
    await p.waitForTimeout(1100);
    assert.equal(await op("#screen-team-rocket .rocket-art"), 0);
    await p.evaluate(() => { location.hash = "#count-down"; }); await p.waitForSelector("#screen-count-down:not([hidden])");
    const round = () => p.evaluate(async () => { const s = document.getElementById("screen-count-down"), n = s.querySelectorAll(".cd__nums .choice").length; window.JoshFramework.pace = 6; for (let k = 0; k < n; k++) { const t = s.querySelector("[data-correct]"); if (t) t.click(); } });
    await round(); await p.waitForTimeout(1000);
    assert.equal(await op("#screen-count-down .cd__rocket"), 0, "off it goes");
    await p.waitForFunction(() => document.querySelector("#screen-count-down [data-correct]"), null, { timeout: 15000 });
    assert.equal(await op("#screen-count-down .cd__rocket"), 1, "a new rocket on the pad");
  } finally { await c.close(); }
});

// ---- PLAN_TOYS part 35: the plainest boards ----
// Boards of squares were white cards on a pale room, with the room showing between them:
// a four-year-old had to work out which squares belonged together.
// (each test has a phone of its own: a game another test left half played starts in the middle)
const onNewPhone = (play) => async () => { const { c, p } = await open({ serviceWorkers: "block", reducedMotion: "reduce" }); try { await p.goto(baseURL, { waitUntil: "load" }); await play(p); } finally { await c.close(); } };
const TRAYS = { "copy-grid": ".cg__grid", "mirror-half": ".cg__grid", "peek-copy": ".cg__grid", "color-number": ".cbn__grid", "picture-squares": ".sudoku__grid", "hl-sudoku": ".sudoku__grid", "little-matrix": ".mtx__grid",
  "tic-tac-toe": ".ttt", "what-next": ".pattern__seq", "pattern-fix": ".pattern__row", "skip-hop": ".hop__path", "story-order": ".story__track", "life-cycle": ".story__track", "team-story": ".story__track", "build-word": ".word__slots",
  "build-word-4": ".ns__slots", "name-spell": ".ns__slots", "name-hunt": ".ns__slots", "missing-letter": ".ml__word", "ten-frame": ".tenf__grid", "make-ten": ".tenf__grid", "team-count": ".tenf__grid", "team-rocket": ".tc__lights", "sentence-build": ".sb__line", "team-puzzle": ".tp__board" };

test("🧺 every board of squares lies in ONE wooden tray, whole and inside his screen, and the squares are inside the wood", onNewPhone(async (page) => {
  for (const [id, sel] of Object.entries(TRAYS)) {
    await go(page, id);
    for (let turn = 0; turn < 3; turn++) {
      const r = await page.evaluate(([id, sel, foot]) => {
        const t = document.querySelector("#screen-" + id + " " + sel), b = t.getBoundingClientRect(), st = getComputedStyle(t), kids = [...t.children].map((k) => k.getBoundingClientRect());
        // paper-thin wood is no tray: at least 5px of it round every square, and more below (its thick front edge)
        const inside = kids.every((k) => k.left >= b.left + 5 && k.right <= b.right - 5 && k.top >= b.top + 5 && k.bottom <= b.bottom - 9);
        let clash = 0; kids.forEach((a, i) => kids.slice(i + 1).forEach((c) => { if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 0.5 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 0.5) clash += 1; }));
        const d = document.documentElement;
        return { wood: (st.backgroundImage.match(/rgb\([^)]*\)/g) || []).length === 2, thick: (st.boxShadow.match(/inset/g) || []).length === 2, n: kids.length, inside, clash, on: b.left >= 0 && b.right <= d.clientWidth && b.bottom <= innerHeight - foot, over: d.scrollHeight - innerHeight };
      }, [id, sel, INSET.bottom]);
      assert.ok(r.wood && r.thick, `${id}: its squares lie on nothing (${JSON.stringify(r)})`);
      assert.ok(r.n >= 3 && r.inside, `${id}: a square hangs over the edge of its tray (${JSON.stringify(r)})`);
      assert.equal(r.clash, 0, `${id}: two squares lie on each other`);
      assert.ok(r.on && r.over <= 0, `${id}: the tray does not fit his phone (${JSON.stringify(r)})`);
      // …and still so when something has been put in it
      await page.evaluate((id) => { const e = document.querySelector("#screen-" + id + " [data-correct]"); if (e) e.click(); }, id);
      await page.waitForTimeout(60);
    }
  }
}));

test("🧺 a pattern lies in one row or two of the same length: never five and one alone; one with a hole in its middle is read along ONE line", onNewPhone(async (page) => {
  for (const [id, sel] of [["what-next", ".pattern__seq"], ["pattern-fix", ".pattern__row"], ["skip-hop", ".hop__path"]]) {
    for (let k = 0; k < 7; k++) {
      await go(page, id);
      const rows = await page.evaluate((q) => { const by = {}; for (const c of document.querySelector(q).children) { const y = Math.round(c.getBoundingClientRect().top); by[y] = (by[y] || 0) + 1; } return Object.values(by); }, "#screen-" + id + " " + sel);
      assert.ok(id === "pattern-fix" ? rows.length === 1 : rows.length === 1 ? rows[0] <= 6 : rows.length === 2 && rows[0] - rows[1] <= 1 && rows[0] >= rows[1], `${id}: its rows are ${rows.join(" + ")}`);
      // …and each picture stays inside its own square
      const out = await page.evaluate((q) => [...document.querySelector(q).children].filter((c) => { const t = c.querySelector(".thing__new"), a = c.getBoundingClientRect(); return t && t.offsetWidth > a.width + 1; }).length, "#screen-" + id + " " + sel);
      assert.equal(out, 0, `${id}: a picture is wider than its square`);
      await page.evaluate((id) => { const e = document.querySelector("#screen-" + id + " [data-correct]"); if (e) e.click(); }, id);
      await page.waitForTimeout(700);
    }
  }
}));

test("🔤 a letter he taps lands in the word: an empty place is a hole in the wood, a filled one a tile that stands up", onNewPhone(async (page) => {
  for (const [id, slot] of [["build-word", ".word__slot"], ["name-spell", ".ns__slot"], ["sentence-build", ".sb__slot"]]) {
    await go(page, id);
    const look = () => page.evaluate((q) => [...document.querySelectorAll(q)].map((e) => ({ t: e.textContent, hole: /inset/.test(getComputedStyle(e).boxShadow), tile: /^rgb[^)]*\) 0px 4px/.test(getComputedStyle(e).boxShadow) })), "#screen-" + id + " " + slot);
    const before = await look();
    assert.ok(before.length >= 3 && before.every((s) => s.t === "" && s.hole), `${id}: every place starts as an empty hole (${JSON.stringify(before)})`);
    await page.evaluate((id) => document.querySelector("#screen-" + id + " [data-correct]").click(), id);
    const after = await look();
    assert.ok(after[0].t !== "" && !after[0].hole && after[0].tile, `${id}: what he tapped stands in the first place (${JSON.stringify(after[0])})`);
    assert.ok(after.slice(1).every((s) => s.t === "" && s.hole), `${id}: and the others are still empty`);
  }
}));

test("🕵️ a card that is ruled out is still a card: only the picture on it fades, and the room never shows through", onNewPhone(async (page) => {
  for (const [id, card, dim] of [["who-is-it", ".wi__card", "wi__card--dim"], ["clue-hunt", ".clue__pick", "clue__pick--dim"]]) {
    await go(page, id);
    await page.waitForFunction(([q, d]) => document.querySelectorAll(q + "." + d).length >= 3, ["#screen-" + id + " " + card, dim], { timeout: 4000 });
    const r = await page.evaluate(([q, d]) => [...document.querySelectorAll(q)].map((e) => { const s = getComputedStyle(e); return { dim: e.classList.contains(d), right: !!e.dataset.correct, solid: s.opacity === "1" && !/rgba\([^)]*, 0(\.\d+)?\)$/.test(s.backgroundColor), bg: s.backgroundColor, img: s.backgroundImage, kids: [...e.children].map((k) => +getComputedStyle(k).opacity) }; }), ["#screen-" + id + " " + card, dim]);
    assert.ok(r.filter((x) => x.right).every((x) => !x.dim && x.kids.every((o) => o === 1)), `${id}: the answer never fades`);
    for (const x of r.filter((y) => y.dim)) {
      assert.ok(x.solid && x.bg !== "rgba(0, 0, 0, 0)", `${id}: a ruled-out card is see-through (${JSON.stringify(x)})`);
      assert.ok(x.kids.length && x.kids.every((o) => o < 0.5), `${id}: and what is on it must fade (${JSON.stringify(x)})`);
    }
  }
}));

test("🐊 Which Is Bigger?: a number stands beside just that many blocks, and past ten they are a ten and some more", onNewPhone(async (page) => {
  // (once the game goes past ten, a pair that really does: left to luck, one run in 47 never saw one)
  await page.evaluate(() => { const L = window.JoshLogic, make = L.makeNumberCompare; L.makeNumberCompare = (lo, hi) => { let r; do r = make(lo, hi); while (hi > 10 && r.a <= 10 && r.b <= 10); return r; }; });
  await go(page, "number-muncher");
  let big = 0;
  for (let k = 0; k < 5; k++) {
    const cards = await page.evaluate(() => [...document.querySelectorAll("#screen-number-muncher .muncher__card")].map((c) => ({ n: +c.querySelector(".muncher__num").textContent, stacks: [...c.querySelectorAll(".muncher__stack")].map((s) => s.children.length), ten: c.querySelectorAll(".muncher__stack--ten").length,
      fits: [...c.querySelectorAll(".muncher__cube")].every((b) => { const r = b.getBoundingClientRect(), o = c.getBoundingClientRect(); return r.width >= 20 && r.height >= 10 && r.bottom <= o.bottom && r.top >= o.top; }) })));
    for (const c of cards) {
      if (c.n > 10) big += 1;
      assert.deepEqual(c.stacks, c.n > 10 ? [10, c.n - 10] : [c.n], `${c.n} blocks`);
      assert.equal(c.ten, c.n >= 10 ? 1 : 0, `${c.n}: a full ten is a tower of its own color`);
      assert.ok(c.fits, `${c.n}: its blocks are on the card, and big enough to count`);
    }
    if (k === 4) break;
    await page.evaluate(() => document.querySelector("#screen-number-muncher [data-correct]").click());
    await page.waitForTimeout(700);
  }
  assert.ok(big > 0, "fixture: after two right answers the numbers go past ten");
}));

test("💯 the number he picks stays where he picked it, ringed, and the board does not slide: Make Ten and Add It Up", onNewPhone(async (page) => {
  for (const id of ["make-ten", "add-up"]) {
    await go(page, id);
    const r = await page.evaluate(async (id) => {
      const s = document.getElementById("screen-" + id), t = s.querySelector(".choices [data-correct]"), at = () => [t, s.querySelector(".game__stage").firstElementChild].map((e) => Math.round(e.getBoundingClientRect().top)), was = at(), out = [];
      t.click();
      for (let k = 0; k < 8; k++) { out.push({ here: t.isConnected && t.getClientRects().length > 0 && getComputedStyle(t).visibility === "visible", ring: t.classList.contains("is-right"), slid: at().map((y, i) => y - was[i]), flag: !!t.dataset.correct }); await new Promise((ok) => setTimeout(ok, 40)); }
      return { n: t.textContent, out };
    }, id);
    for (const x of r.out) assert.ok(x.here && x.ring && !x.flag && x.slid.every((d) => Math.abs(d) <= 2), `${id}: his "${r.n}" (${JSON.stringify(r.out)})`);
  }
  // …and the friend he then taps to count is as tall as his number says
  const f = await page.evaluate(async () => { for (let k = 0; k < 40 && !document.querySelector("#screen-add-up .add__pile"); k++) await new Promise((ok) => setTimeout(ok, 50)); return { blocks: Number(document.querySelector("#screen-add-up .add__pile .cover").dataset.cover) + 1, ringed: Number(document.querySelector("#screen-add-up .choices .is-right").textContent), others: [...document.querySelectorAll("#screen-add-up .choices .choice:not(.is-right)")].every((b) => getComputedStyle(b).visibility === "hidden" && b.disabled) }; });
  assert.equal(f.blocks, f.ringed, "the friend under his number has that many blocks");
  assert.ok(f.others, "the numbers it was not are gone, and nothing on them can be tapped");
}));

test("🔟 Team Count by 2s: every turn fills one column of the ten-frame in that player's color; Team Countdown puts out one light a turn", onNewPhone(async (page) => {
  await go(page, "team-count");
  const chips = () => page.evaluate(() => [...document.querySelectorAll("#screen-team-count .tenf__cell .pic")].map((e) => Number(e.dataset.frame)));
  assert.deepEqual(await chips(), Array(10).fill(0));
  for (let k = 1; k <= 5; k++) {
    await page.evaluate(() => document.querySelector("#screen-team-count [data-correct]").click());
    const c = await chips(), want = [0, 1, 2, 3, 4].map((x) => (x < k ? 1 + (x % 2) : 0));
    assert.deepEqual([c.slice(0, 5), c.slice(5)], [want, want], k * 2 + " counters, two by two");
    assert.equal(await page.evaluate(() => document.querySelector("#screen-team-count .tc__count").textContent), String(k * 2));
  }
  await go(page, "team-rocket");
  const lit = () => page.evaluate(() => [...document.querySelectorAll("#screen-team-rocket .tc__lights .pic")].map((e) => Number(e.dataset.frame) > 0));
  for (let left = 5; left > 0; left--) {
    assert.deepEqual(await lit(), [0, 1, 2, 3, 4].map((x) => x < left), left + " lights for " + left);
    assert.equal(await page.evaluate(() => document.querySelector("#screen-team-rocket .tc__num").textContent), String(left));
    await page.evaluate(() => document.querySelector("#screen-team-rocket [data-correct]").click());
  }
  assert.deepEqual(await lit(), Array(5).fill(false), "and it is dark at zero");
}));

test("🦒 the number towers: the giraffe's 1 to 10 stand level with their own blocks, and the button never moves under his finger", async () => {
  for (const [id, btn] of [["team-build", ".coop__pair"], ["number-builder", ".btn-big"]]) for (const [w, h] of [[402, 874], [375, 667], [320, 568]]) {
    const { c, p } = await open({ serviceWorkers: "block", reducedMotion: "reduce", viewport: { width: w, height: h } });
    try {
      await p.goto(baseURL, { waitUntil: "load" });
      if (id === "number-builder") await p.evaluate(() => { const r = Math.random; window.__r = r; Math.random = () => 0.9999; const s = document.getElementById("screen-number-builder"); location.hash = "#number-builder"; return new Promise((ok) => setTimeout(() => { s.querySelector(".game__again").click(); Math.random = r; ok(); }, 120)); });
      else await p.evaluate(() => { location.hash = "#team-build"; return new Promise((ok) => setTimeout(ok, 120)); });
      const S = "#screen-" + id + " ", see = () => p.evaluate(([q, btn]) => {
        const all = (e) => [...document.querySelectorAll(q + e)], mid = (r) => r.top + r.height / 2, box = (e) => e.getBoundingClientRect();
        const text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
        const b = document.querySelector(q + btn), t = box(document.querySelector(q + ".tower")), sign = document.querySelector(q + ".build__target");
        return { btn: Math.round(box(b).top), tower: [t.left, t.right], w: innerWidth, over: document.documentElement.scrollHeight - innerHeight,
          marks: all(".tower__mark").map((m) => [m.textContent, mid(text(m)), m.classList.contains("is-on")]), blocks: all(".build__block").map((k) => [k.textContent, mid(box(k)), box(k).left, box(k).height]),
          neck: Math.max(...all(".tower__mark").map((m) => text(m).right)), sign: sign && [text(sign).left, text(sign).right, box(sign).left, box(sign).right] };
      }, [S, btn]);
      const v0 = await see();
      assert.deepEqual(v0.marks.map((m) => m[0]), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
      assert.equal(v0.marks.filter((m) => m[2]).length, 0, "no number is lit before the first block");
      for (let k = 1; k <= 9; k++) {
        await p.evaluate((q) => document.querySelector(q + "[data-correct]").click(), S);
        const v = await see();
        assert.equal(v.btn, v0.btn, id + " at " + w + ": the button moved when block " + k + " went on");
        assert.deepEqual(v.marks.filter((m) => m[2]).map((m) => m[0]), v.marks.slice(0, k).map((m) => m[0]), "lit up to " + k);
      }
      await p.waitForTimeout(450); // the last block has landed
      const v = await see();
      assert.equal(v.blocks.length, 9, id + ": nine blocks up");
      for (const [n, y, left, tall] of v.blocks) {
        const m = v.marks.find((q) => q[0] === n);
        assert.ok(Math.abs(m[1] - y) < tall * 0.25, `${id} at ${w}: block ${n} is ${Math.round(m[1] - y)}px off its number on the ruler`);
        assert.ok(left > v.neck + 4, `${id} at ${w}: block ${n} covers the ruler's numbers`);
      }
      if (v.sign) assert.ok(v.sign[0] >= v.sign[2] + 2 && v.sign[1] <= v.sign[3] - 2 && v.sign[3] <= v.w - 8, "10 fits its sign, and the sign the phone: " + v.sign);
      if (h === 874) assert.ok(v.over <= 0, id + " is " + v.over + "px too tall");
    } finally { await c.close(); }
  }
});

test("🏢 tens | ones: nine tens and nine ones all lie inside their own half of the tray, on a small phone too", async () => {
  for (const [w, h] of [[402, 874], [360, 640], [320, 568]]) {
    const { c, p } = await open({ serviceWorkers: "block", reducedMotion: "reduce", viewport: { width: w, height: h } });
    try {
      await p.goto(baseURL + "#place-value", { waitUntil: "load" });
      await p.waitForFunction(() => document.querySelectorAll("#screen-place-value .pv__half .units").length === 2);
      const r = await p.evaluate(() => {
        const halves = [...document.querySelectorAll("#screen-place-value .pv__half")], tray = document.querySelector("#screen-place-value .pv__built").getBoundingClientRect();
        [[9, 0], [0, 9]].forEach((n, i) => halves[i].querySelector(".units").replaceWith(JoshToys.units(...n))); // 99, the most he is ever asked for
        return { heads: halves.map((x) => x.querySelector(".pv__head").textContent), pics: halves.map((x) => x.querySelectorAll(".pic").length), tray: [tray.left, tray.right, innerWidth],
          out: halves.flatMap((x) => { const b = x.getBoundingClientRect(), head = x.querySelector(".pv__head").getBoundingClientRect(); return [...x.querySelectorAll(".pic")].filter((e) => { const q = e.getBoundingClientRect(); return q.left < b.left - 0.5 || q.right > b.right + 0.5 || q.top < head.bottom - 1 || q.bottom > b.bottom + 0.5; }).length; }) };
      });
      assert.deepEqual(r.heads, ["10", "1"]); assert.deepEqual(r.pics, [9, 1]);
      assert.deepEqual(r.out, [0, 0], "at " + w + " a block leaves its half: " + JSON.stringify(r));
      assert.ok(r.tray[0] >= 8 && r.tray[1] <= r.tray[2] - 8, "the tray fits the phone: " + r.tray);
    } finally { await c.close(); }
  }
});

test("a card he has used up stays a card: solid and grey, with only what is ON it faded (the room never shows through)", onNewPhone(async (page) => {
  for (const [id, taps, off] of [["build-word", 1, ".choice--used"], ["story-order", 1, ".choice--used"], ["team-puzzle", 2, ".choice--used"], ["place-value", 0, ".pv__pile--off"], ["piggy-bank", 0, ".coin--off"]]) {
    await go(page, id);
    const S = "#screen-" + id + " ";
    for (let k = 0; k < taps; k++) await page.evaluate((q) => document.querySelector(q + "[data-correct]").click(), S);
    // a pile that is too much: tap on until there is one (the round always comes to it)
    for (let k = 0; k < 12 && !(await page.locator(S + off).count()); k++) await page.evaluate((q) => { const e = document.querySelector(q + "[data-correct]"); if (e) e.click(); }, S);
    await page.waitForTimeout(350);
    const r = await page.evaluate(([q, off]) => {
      const e = document.querySelector(q + off), s = getComputedStyle(e), n = (c) => c.match(/[\d.]+/g).map(Number);
      const kids = [...e.children].map((k) => +getComputedStyle(k).opacity), words = [...e.childNodes].some((k) => k.nodeType === 3 && k.textContent.trim());
      return { opacity: +s.opacity, bg: n(s.backgroundColor), kids, words, ink: n(s.color) };
    }, [S, off]);
    assert.equal(r.opacity, 1, id + ": the whole card is see-through");
    assert.ok((r.bg[3] === undefined || r.bg[3] === 1) && Math.min(...r.bg.slice(0, 3)) > 200, id + ": its face is solid and pale: " + r.bg);
    assert.ok(r.kids.every((o) => o < 0.5), id + ": what is on it fades: " + r.kids);
    if (r.words) assert.ok(Math.min(...r.ink.slice(0, 3)) > 140, id + ": its letter goes grey too: " + r.ink);
  }
}));

test("🎲 the right answer moves about: in no game is it always in the same place, unless the game is an ORDER", onNewPhone(async (page) => {
  // each of these starts at a place of its own on purpose
  const ORDER = { "abc-dots": "A comes first", "dot-dot": "1 comes first", "landform-maker": "an island starts in the middle", "team-song": "the first note", "web-swing": "building 1", "team-house": "a house starts with its floor", "car-wash": "soap comes first" };
  const r = await page.evaluate(async () => {
    window.JoshFramework.pace = 0.03; const out = [];
    window.__big = {}; window.__signs = 0; // …and, while it is here: a sign over any of these rounds that is not off the one small sheet
    for (const g of window.JoshGames) {
      location.hash = "#" + g.id; await new Promise((ok) => setTimeout(ok, 20));
      const s = document.getElementById("screen-" + g.id), places = new Set(); let n = 0, of = 0;
      for (let k = 0; k < 14; k++) {
        s.querySelector(".game__again").click();
        await Promise.resolve(); // (a sign puts its picture on a moment after it is written)
        s.querySelectorAll(".game__icons .thing").forEach((t) => { window.__signs += 1; if (!t.classList.contains("thing--th-small")) window.__big[g.id + " " + t.dataset.thing] = 1; });
        const a = s.querySelector("[data-correct]"); if (!a) continue;
        const like = [...a.parentElement.children].filter((e) => e.classList[0] === a.classList[0]), at = like.map((e, i) => (e.dataset.correct ? i : -1)).filter((i) => i >= 0);
        if (like.length >= 3 && at.length < like.length) { n += 1; of = like.length; places.add(at.join()); }
      }
      if (n >= 8) out.push([g.id, places.size, [...places][0], of]);
    }
    return out;
  });
  assert.ok(r.length >= 120, "fixture: the walk found the games with a choice to make (" + r.length + ")");
  const [big, signs] = await page.evaluate(() => [Object.keys(window.__big), window.__signs]);
  assert.ok(signs > 5000, "fixture: the signs were seen (" + signs + ")");
  assert.deepEqual(big, [], "a sign that brings a big sheet with it");
  const stuck = r.filter((x) => x[1] === 1);
  assert.deepEqual(stuck.filter((x) => !ORDER[x[0]]).map((x) => x[0] + " always at " + x[2] + " of " + x[3]), []);
  assert.deepEqual(Object.keys(ORDER).filter((id) => !stuck.some((x) => x[0] === id)), [], "an exception nothing uses");
}));

test("🦆 More in the Pond: both kinds swim in the water, mixed together, in one row or two even ones", onNewPhone(async (page) => {
  await go(page, "more-in-scene"); await drawn(page, "more-in-scene");
  const S = "#screen-more-in-scene "; let grouped = 0, rounds = 0, most = 0;
  for (let k = 0; k < 24; k++) {
    await page.evaluate((q) => { const s = document.querySelector(q.trim()); if (s.dataset.won) s.querySelector(".game__again").click(); }, S);
    const r = await page.evaluate((q) => {
      const box = (e) => e.getBoundingClientRect(), pic = box(document.querySelector(q + ".pond__scene > .pic")), items = [...document.querySelectorAll(q + ".more__item")];
      const mid = (e) => { const b = box(e); return [(b.left + b.width / 2 - pic.left - pic.width / 2) / (pic.width * 0.42), (b.top + b.height / 2 - pic.top - pic.height / 2) / (pic.height * 0.4)]; };
      const rows = {}; items.forEach((e) => { const y = Math.round((box(e).top + 4) / 14); rows[y] = (rows[y] || 0) + 1; });
      return { kinds: items.map((e) => e.textContent.trim()), dry: items.filter((e) => { const [x, y] = mid(e); return x * x + y * y > 1; }).length, rows: Object.keys(rows).length, chips: [...document.querySelectorAll(q + ".more__choice")].map((b) => [b.textContent.trim(), !!b.dataset.correct]) };
    }, S);
    const n = (e) => r.kinds.filter((x) => x === e).length, [a, b] = r.chips;
    assert.equal(a[1], n(a[0]) > n(b[0]), "the right answer is the kind there is more of: " + r.kinds.join(""));
    assert.equal(r.dry, 0, "somebody is out of the water: " + r.kinds.join(""));
    const turns = r.kinds.filter((x, i) => i && x !== r.kinds[i - 1]).length; rounds += 1; if (turns === 1) grouped += 1; most = Math.max(most, r.kinds.length);
    await page.evaluate((q) => document.querySelector(q + "[data-correct]").click(), S);
    await page.waitForFunction((q) => { const s = document.querySelector(q.trim()); return s.dataset.won || s.querySelector("[data-correct]"); }, S);
  }
  assert.ok(most >= 7, "fixture: a full pond was seen (" + most + ")");
  assert.ok(grouped < rounds / 2, "the two kinds stood in two groups " + grouped + " times of " + rounds + ": they are not mixed");
}));

// ⭐ PART 38: THE STICKER HE WON. A first win puts a sticker in his book, and until
// 2026-12 nothing told him: the book filled up behind his back.
const winNow = (page, id) => page.evaluate(async (id) => {
  for (const k in window.JoshToys.TILES) if (window.JoshToys.TILES[k].includes(id)) await new Promise((ok) => window.JoshToys.load("tl-" + k, ok)); // its picture is on his phone already
  window.JoshFramework.pace = 0.02;
  location.hash = "#" + id;
  const s = document.getElementById("screen-" + id), nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
  while (s.hidden) await nap(10);
  if (s.dataset.won) s.querySelector(".game__again").click();
  for (let k = 0; k < 400 && !s.dataset.won; k++) { const e = s.querySelector("[data-correct]"); if (e) e.click(); await nap(12); }
  window.JoshFramework.pace = 1;
  return s.dataset.won === "1";
}, id);
const fresh = (page) => page.evaluate(() => [...document.querySelectorAll(".tile--stickers")].map((t) => [(t.querySelector(".tile__new") || {}).textContent || "", t.getAttribute("aria-label")]));

test("⭐ his FIRST win of a game shows him its sticker: its own picture pops up, touches nothing he can tap, and flies home; a second win has none", onNewPhone(async (page) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => { localStorage.setItem("josh-muted", "0"); window.__said = []; window.JoshAudio.say = (t) => window.__said.push(t); });
  assert.ok(await winNow(page, "odd-one-out"));
  const S = "#screen-odd-one-out ";
  await page.waitForSelector(S + ".win-sticker.is-here", { timeout: 6000 });
  await page.waitForTimeout(700); // it has landed
  const v = await page.evaluate((S) => {
    const r = (q) => document.querySelector(S + q).getBoundingClientRect(), a = r(".win-sticker"), b = r(".game__again"), pic = document.querySelector(S + ".win-sticker .cover__new"), book = document.querySelector('.sticker-slot[data-sticker="odd-one-out"] .sticker-slot__art');
    window.JoshToys.wear(document.getElementById("screen-stickers")); // (the book asks for its pictures when it is opened)
    const at = (e) => { const c = e.querySelector(".cover__new"); return c.style.backgroundPosition + c.parentNode.className; };
    return { in: a.left >= 0 && a.right <= innerWidth && a.top >= 0, clear: a.bottom <= b.top + 1, w: a.width, gap: b.top - a.bottom, tap: document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2).closest(".win-sticker") !== null,
      painted: getComputedStyle(pic).backgroundImage.startsWith("url(") && pic.getBoundingClientRect().width > 100, same: at(document.querySelector(S + ".win-sticker")) === at(book), says: document.querySelector(S + ".win-sticker__name").textContent, name: document.querySelector(S + ".win-sticker__name").getBoundingClientRect().width };
  }, S);
  assert.ok(v.in && v.clear && v.w > 150 && v.name > 90, "big, on the screen, and above Again: " + JSON.stringify(v));
  assert.equal(v.tap, false, "a tap goes through it");
  assert.ok(v.painted && v.same, "it is the very picture that goes into his book");
  assert.equal(v.says, "New sticker!");
  await page.waitForSelector(S + ".win-sticker.is-off", { timeout: 4000 });
  const off = await page.evaluate((S) => { // where it is going, read off its own flight (one frame near the end is easily missed on a busy machine)
    const e = document.querySelector(S + ".win-sticker"), h = document.querySelector(S + ".game__home").getBoundingClientRect(), to = (k) => parseFloat(e.style.getPropertyValue(k));
    return { miss: Math.hypot(e.offsetLeft + e.offsetWidth / 2 + to("--to-x") - h.left - h.width / 2, e.offsetTop + e.offsetHeight / 2 + to("--to-y") - h.top - h.height / 2), moves: getComputedStyle(e).transitionProperty };
  }, S);
  assert.ok(off.miss < 6 && /transform/.test(off.moves), "it flies into 🏠: " + JSON.stringify(off));
  await page.waitForFunction((S) => !document.querySelector(S + ".win-sticker"), S, { timeout: 3000 });
  assert.equal((await page.evaluate(() => window.__said)).filter((t) => t === "You won a sticker!").length, 1);
  // again: he has that one
  assert.ok(await winNow(page, "odd-one-out"));
  await page.waitForTimeout(1800);
  assert.equal(await page.locator(".win-sticker").count(), 0, "a sticker is won once");
}));

test("⭐ the sticker holds nothing up: Again and 🏠 take it away at once, and it never comes up somewhere else", onNewPhone(async (page) => {
  assert.ok(await winNow(page, "odd-one-out"));
  await page.waitForSelector("#screen-odd-one-out .win-sticker.is-here", { timeout: 6000 });
  await page.waitForTimeout(400);
  await page.locator("#screen-odd-one-out .game__again").tap();
  await settles(() => page.locator(".win-sticker").count(), 0, "Again, and the next game starts clean");
  assert.ok(await winNow(page, "which-more"));
  await page.waitForTimeout(400); // not up yet
  await tap(page, "#screen-which-more .game__home");
  await page.waitForFunction(() => document.querySelector("#screen-which-more").hidden);
  await page.waitForTimeout(1600);
  assert.equal(await page.locator(".win-sticker").count(), 0, "he left: no sticker over the shelf");
  await go(page, "which-more");
  assert.equal(await page.locator(".win-sticker").count(), 0);
  // …and with less motion it simply shows, and goes
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.ok(await winNow(page, "missing-letter"));
  await page.waitForSelector("#screen-missing-letter .win-sticker.is-here", { timeout: 6000 });
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".win-sticker.is-here")).animationName), "none");
  await page.waitForFunction(() => !document.querySelector(".win-sticker"), null, { timeout: 5000 });
}));

test("⭐ the Sticker Book's tile counts the new ones, the book sticks them in before his eyes, and then none are new; Grandma's are hers", onNewPhone(async (page) => {
  // stickers from before are not new, and junk in the store is nothing at all
  await page.evaluate(() => { localStorage.setItem("josh-won-rhyme", "1"); });
  for (const junk of ["{", "7", '["nope", 3, null, "color-sort"]', '{"a":1}']) {
    await page.evaluate((j) => { localStorage.setItem("josh-stickers-new", j); }, junk);
    await page.reload(); await page.waitForFunction(() => window.JoshGames && document.querySelector(".hl-tile.tile--stickers"));
    assert.deepEqual((await fresh(page)).map((x) => x[0]), ["", ""], "junk: " + junk);
  }
  await page.evaluate(() => localStorage.removeItem("josh-stickers-new"));
  for (const id of ["odd-one-out", "which-more", "missing-letter", "hl-riddle"]) assert.ok(await winNow(page, id), id);
  assert.deepEqual(await fresh(page), [["3", "Sticker book, 3 new"], ["1", "🏮 我的贴纸，1张新的"]]);
  await page.reload(); await page.waitForFunction(() => window.JoshGames && document.querySelector(".hl-tile.tile--stickers"));
  assert.deepEqual((await fresh(page)).map((x) => x[0]), ["3", "1"], "it waits until he looks, whenever that is");
  await go(page, "home");
  const spot = await page.evaluate(() => { const t = document.querySelector("#screen-home .tile--stickers"), n = t.querySelector(".tile__new").getBoundingClientRect(), r = t.getBoundingClientRect(), l = t.querySelector(".tile__label").getBoundingClientRect(); return { in: n.top >= r.top && n.right <= r.right, big: Math.min(n.width, n.height), off: n.bottom <= l.top }; });
  assert.ok(spot.in && spot.off && spot.big >= 28, JSON.stringify(spot));

  await page.evaluate(() => {
    window.__stuck = []; const B = document.getElementById("screen-stickers");
    new MutationObserver((ms) => ms.forEach((m) => { const s = m.target; if (s.classList.contains("plop") && !/plop/.test(m.oldValue || "") && !window.__stuck.some((x) => x[0] === s.dataset.sticker)) { const r = s.getBoundingClientRect(); window.__stuck.push([s.dataset.sticker, r.top >= 0 && r.bottom <= innerHeight]); } })).observe(B, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["class"] });
    window.__said = []; localStorage.setItem("josh-muted", "0"); window.JoshAudio.say = (t) => window.__said.push(t);
  });
  await page.locator("#screen-home .tile--stickers").tap();
  await page.waitForSelector("#screen-stickers:not([hidden])");
  assert.ok(await page.locator("#screen-stickers .sticker-slot.is-waiting").count() >= 1, "they are not in it yet");
  // (a slow phone hears of two changes of address one after the other: told twice that the book is open, the show goes on)
  await page.evaluate(() => window.dispatchEvent(new HashChangeEvent("hashchange")));
  assert.deepEqual((await fresh(page)).map((x) => x[0]), ["", "1"], "seen: his are not new any more, and hers still are");
  await page.waitForFunction(() => window.__stuck.length === 3, null, { timeout: 8000 });
  const stuck = await page.evaluate(() => window.__stuck);
  assert.deepEqual(stuck.map((x) => x[0]).sort(), ["missing-letter", "odd-one-out", "which-more"]);
  assert.ok(stuck.every((x) => x[1]), "each one is on the screen when it goes in: " + JSON.stringify(stuck));
  assert.deepEqual(await page.evaluate(() => window.__said), ["Look! 3 new stickers!"]);
  await settles(() => page.locator("#screen-stickers .sticker-slot.is-waiting").count(), 0, "all of them are in");
  assert.equal(await page.locator("#screen-stickers .sticker-slot.is-won").count(), 4, "with the one he had");
  await go(page, "home"); await go(page, "stickers"); await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__stuck.length), 3, "the second time there is nothing new");

  // a finger on the page ends the show: they are all simply there
  // (six of them, a second each: with two, a busy machine's finger came when the show was already over.
  // What the book looked like when the finger came down is read in that same moment)
  for (const id of ["rhyme-train", "take-away", "digraph", "ten-frame", "order-size", "add-up"]) assert.ok(await winNow(page, id), id);
  await page.evaluate(() => {
    const n = (c) => document.querySelectorAll("#screen-stickers ." + c).length;
    window.addEventListener("pointerdown", () => { window.__down = window.__down || [n("is-waiting"), n("plop")]; }, true);
  });
  await go(page, "stickers");
  await page.waitForSelector("#screen-stickers .sticker-slot.is-waiting", { state: "attached", timeout: 3000 }).catch(() => {});
  await page.touchscreen.tap(201, 8);
  await settles(() => page.locator("#screen-stickers .sticker-slot.is-waiting").count(), 0, "a finger, and they are in");
  const [waiting, jumped] = await page.evaluate(() => window.__down);
  assert.ok(waiting >= 1 && waiting + jumped === 6, `fixture: the finger came while the show was on (${waiting} waiting, ${jumped} in)`);
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => document.querySelectorAll("#screen-stickers .plop").length), jumped, "and nothing more jumps about under it");

  // hers
  await page.evaluate(() => { window.__said = []; window.JoshAudio.say = (t) => window.__said.push(t); });
  await go(page, "hl-stickers");
  assert.deepEqual(await page.evaluate(() => window.__said), ["看，一张新贴纸！"]);
  await page.waitForFunction(() => document.querySelector('#screen-hl-stickers .sticker-slot[data-sticker="hl-riddle"].plop'), null, { timeout: 4000 });
  assert.deepEqual((await fresh(page)).map((x) => x[0]), ["", ""]);
}));

// every game on this one's shelf is won but this one
const allBut = (p, id) => p.evaluate((id) => {
  const on = (g) => (g.hl ? g.hlCat : g.cat), d = window.JoshGames.find((g) => g.id === id), all = window.JoshGames.filter((g) => on(g) === on(d));
  all.forEach((g) => { if (g.id !== id) localStorage.setItem("josh-won-" + g.id, "1"); });
  return all.length;
}, id);
const cupOn = async (p, home) => { await p.waitForFunction((h) => document.getElementById("screen-" + h).getAnimations({ subtree: true }).every((a) => !/cupLands/.test(a.animationName) || a.playState === "finished"), home); return p.evaluate((home) => [...document.querySelectorAll("#screen-" + home + " .tile--cat")].filter((t) => t.querySelector(".tile__cup")).map((t) => {
  const c = t.querySelector(".tile__cup"), r = c.getBoundingClientRect(), q = t.getBoundingClientRect(), n = c.querySelector(".cover__new");
  return [t.dataset.cat, c.classList.contains("is-landing"), t.getAttribute("aria-label"), c.querySelector(".cover") && c.querySelector(".cover").dataset.cover, r.left >= q.left && r.right <= q.right && r.width >= 40 && getComputedStyle(c).backgroundColor === "rgb(255, 255, 255)" && !!n];
}), home); };

test("🏆 the last game on a shelf wins its GOLD CUP: after the sticker, big, in nobody's way; then it lands on the shelf's own tile, once, and stands in the book", onNewPhone(async (page) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => { localStorage.setItem("josh-muted", "0"); window.__said = []; window.JoshAudio.say = (t) => window.__said.push(t); });
  const all = await allBut(page, "bubbles");
  assert.ok(all >= 15, "fixture: " + all + " games on that shelf");
  await go(page, "home");
  assert.deepEqual(await cupOn(page, "home"), [], "one game short: no cup yet");
  // a win on ANOTHER shelf brings a sticker and nothing after it
  assert.ok(await winNow(page, "odd-one-out"));
  await page.waitForSelector("#screen-odd-one-out .win-sticker.is-off", { timeout: 9000 });
  await page.waitForTimeout(1500);
  assert.equal(await page.locator(".win-sticker").count(), 0);
  assert.ok(await winNow(page, "bubbles"));
  const S = "#screen-bubbles ";
  await page.waitForSelector(S + ".win-sticker.is-here", { timeout: 6000 });
  assert.equal(await page.locator(S + ".win-sticker--cup").count(), 0, "the sticker first");
  await page.waitForSelector(S + ".win-sticker--cup.is-here", { timeout: 9000 });
  await page.waitForTimeout(700);
  const v = await page.evaluate((S) => {
    const r = (q) => document.querySelector(S + q).getBoundingClientRect(), a = r(".win-sticker--cup"), b = r(".game__again"), pic = document.querySelector(S + ".win-sticker--cup .cover__new"), q = pic.getBoundingClientRect();
    return { fits: q.left >= 0 && q.right <= innerWidth && q.top >= 62, w: q.width, clear: a.bottom <= b.top + 1, tap: !document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2).closest(".win-sticker"), painted: getComputedStyle(pic).backgroundImage.startsWith("url("),
      which: pic.parentNode.className + pic.parentNode.dataset.cover, says: document.querySelector(S + ".win-sticker__name").textContent, n: document.querySelectorAll(".win-sticker").length };
  }, S);
  assert.ok(v.fits && v.w > 180 && v.clear && v.tap && v.painted && /cover--cup/.test(v.which) && v.which.endsWith("0"), "the cup: " + JSON.stringify(v));
  assert.deepEqual([v.says, v.n], ["Gold cup!", 1]);
  assert.deepEqual((await page.evaluate(() => window.__said)).filter((t) => /gold cup/i.test(t)), ["You won every game on this shelf! You get a gold cup!"]);
  await page.waitForFunction(() => !document.querySelector(".win-sticker"), null, { timeout: 6000 });
  await go(page, "home");
  assert.deepEqual(await cupOn(page, "home"), [["play", true, "Fun & Play, gold cup", "0", true]], "it lands on its own shelf's tile, and no other wears one");
  await go(page, "cat-play"); await go(page, "home");
  assert.deepEqual((await cupOn(page, "home")).map((x) => x.slice(0, 2)), [["play", false]], "the next time it simply stands there");
  // winning one of its games again brings no second cup
  assert.ok(await winNow(page, "bubbles"));
  await page.waitForTimeout(4500);
  assert.equal(await page.locator(".win-sticker").count(), 0);
  // the book: a place for every shelf, telling the truth, and a way to each
  await go(page, "stickers");
  const spots = await page.evaluate(() => [...document.querySelectorAll("#screen-stickers .cup-spot")].map((b) => {
    const k = b.dataset.shelf, on = window.JoshGames.filter((g) => !g.hl && g.cat === k), r = b.getBoundingClientRect();
    return { k, says: b.lastChild.textContent, true: on.filter((g) => localStorage.getItem("josh-won-" + g.id) === "1").length + "/" + on.length, won: b.classList.contains("is-won"), dim: +getComputedStyle(b.firstChild).opacity, big: r.width >= 75 && r.height >= 75, label: b.getAttribute("aria-label") };
  }));
  assert.equal(spots.length, 8);
  spots.forEach((x) => { assert.equal(x.says, x.true, x.k); assert.ok(x.big, x.k + " is big enough to tap"); assert.equal(x.won, x.k === "play"); assert.ok(x.won ? x.dim === 1 : x.dim < 0.5, x.k + ": faint until it is his"); });
  assert.equal(spots.reduce((n, x) => n + Number(x.says.split("/")[1]), 0), await page.evaluate(() => window.JoshGames.filter((g) => !g.hl).length), "every game of his counts toward a cup");
  assert.equal(spots.find((x) => x.k === "play").label, "Fun & Play, " + all + " of " + all + ", gold cup");
  await page.locator('#screen-stickers .cup-spot[data-shelf="world"]').tap();
  await page.waitForSelector("#screen-cat-world:not([hidden])");
}));

test("🏆 a cup is KEPT: a new game on the shelf does not take it away, leaving in the middle of the party does not lose it, junk in the store gives none, and a reset of his leaves Grandma's", onNewPhone(async (page) => {
  await allBut(page, "bubbles");
  assert.ok(await winNow(page, "bubbles"));
  await page.waitForSelector("#screen-bubbles .win-sticker.is-here", { timeout: 6000 });
  await go(page, "home"); // he does not wait for it
  assert.deepEqual((await cupOn(page, "home")).map((x) => x.slice(0, 2)), [["play", true]], "it lands at home all the same");
  await page.evaluate(() => { const g = window.JoshGames.find((x) => x.id === "web-swing"); localStorage.removeItem("josh-won-" + g.id); }); // as if it were new
  await page.reload();
  await go(page, "home");
  assert.deepEqual((await cupOn(page, "home")).map((x) => x.slice(0, 2)), [["play", false]], "won is won");
  await go(page, "stickers");
  assert.deepEqual(await page.evaluate(() => { const b = document.querySelector('.cup-spot[data-shelf="play"]'), n = b.lastChild.textContent.split("/").map(Number); return [b.classList.contains("is-won"), n[1] - n[0]]; }), [true, 1], "and the count says there is one to play");
  // he plays the new one: a sticker, and not a second cup
  assert.ok(await winNow(page, "web-swing"));
  await page.waitForSelector("#screen-web-swing .win-sticker.is-off", { timeout: 9000 });
  await page.waitForTimeout(1500);
  assert.equal(await page.locator(".win-sticker").count(), 0, "one shelf, one cup");
  // Grandma's: her own cup, in Chinese, on her own shelf
  await allBut(page, "hl-tea");
  await page.evaluate(() => { localStorage.setItem("josh-muted", "0"); window.__said = []; window.JoshAudio.say = (t) => window.__said.push(t); });
  assert.ok(await winNow(page, "hl-tea"));
  await page.waitForSelector("#screen-hl-tea .win-sticker--cup.is-here", { timeout: 12000 });
  assert.deepEqual(await page.evaluate(() => [document.querySelector(".win-sticker--cup .win-sticker__name").textContent, document.querySelector(".win-sticker--cup .cover").dataset.cover, window.__said.filter((t) => /金奖杯/.test(t)).length]), ["金奖杯！", "1", 1]);
  await go(page, "hl-home");
  assert.deepEqual((await cupOn(page, "hl-home")).map((x) => [x[0], x[1], x[2], x[3]]), [["hlc-calm", true, "静心时光，金奖杯", "1"]]);
  await go(page, "hl-stickers");
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#screen-hl-stickers .cup-spot")].map((b) => b.classList.contains("is-won") ? b.dataset.shelf : "").join("")), "hlc-calm");
  // the grown-ups' reset takes his, and only his (with a new game on her shelf, too)
  await page.evaluate(() => localStorage.removeItem("josh-won-" + window.JoshGames.find((g) => g.hlCat === "hlc-calm" && g.id !== "hl-tea").id));
  await go(page, "home");
  await page.locator("#reset-stars").tap(); await page.locator(".gate__input").fill("reset"); await page.locator(".gate__ok").tap();
  await settles(async () => (await cupOn(page, "home")).length, 0, "his stars are gone, and his cup with them");
  await go(page, "hl-home");
  assert.equal((await cupOn(page, "hl-home")).length, 1, "hers stands");
  // junk
  for (const junk of ['"cup"', "[1,2]", '{"play":"yes","numbers":9,"letters":null}', "{", "null"]) {
    await page.evaluate((j) => localStorage.setItem("josh-cups", j), junk);
    await go(page, "home");
    assert.deepEqual(await cupOn(page, "home"), [], "no cup from " + junk);
  }
}));

// His other worlds have sets of their own to finish. Each one here: what is written in its save
// so that ONE is missing, how that last one is played, and where its cup then stands.
const CUP_WORLDS = [
  { key: "hole:town", home: "hole-home", stands: ".hole-land", label: /^Home Town, 12 of 12 places eaten, gold cup$/, play: async (p) => {
    await go(p, "hole-play"); await p.evaluate(() => window.__HOLE.autoplay(60 * 200, { until: "win" }));
  } },
  { key: "jig:all", home: "jig-home", stands: ".cup-stand", label: /^All the puzzles, gold cup$/, play: async (p) => {
    await go(p, "jig-play"); await p.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready; });
    await p.waitForTimeout(450); // (the tap that opened it is over)
    const at = await p.evaluate(() => { const i = window.__JIG.state().tray.find((v) => v != null); return [window.__JIG.slot(i), window.__JIG.spot(i)]; });
    await p.touchscreen.tap(at[0].x, at[0].y); await p.waitForTimeout(450); await p.touchscreen.tap(at[1].x, at[1].y);
  } },
  { key: "seek:all", home: "seek-home", stands: ".cup-stand", label: /^Every place, gold cup$/, play: async (p) => {
    await go(p, "seek-play"); await p.waitForFunction(() => window.__SEEK.run());
    await p.evaluate(() => { const S = window.__SEEK; S.items().forEach((it, i) => { if (it.role === "find" || it.role === "buddy") S.markForTest(i); }); const h = S.items().findIndex((it) => it.holds); if (h >= 0) S.markForTest(h); });
  } },
  { key: "color:numbers", home: "color-home", stands: ".color-shelf", label: /^Color by number, gold cup$/, play: async (p) => {
    await go(p, "color-play"); await p.waitForTimeout(450);
    for (let i = 0; i < 60; i++) {
      const at = await p.evaluate(() => { const C = window.__COLOR, s = C.state(); if (!s || s.free) return null; const t = C.todo().find((x) => x.n === s.sel); return t ? C.pointOf(t.i) : 0; });
      if (at === null) return;
      if (at) await p.touchscreen.tap(at.x, at.y);
      await p.waitForTimeout(400);
    }
  } },
  { key: "town:dig", home: "town-home", stands: ".town-door", label: /^Dig Site, 4 of 4 done, gold cup$/, play: async (p) => {
    await p.evaluate(() => window.__TOWN.start("dig", "hole"));
    await p.waitForFunction(() => { const s = document.querySelector("#screen-town-play"); if (!s) return false; if (s.dataset.done === "1") return true; const e = [...s.querySelectorAll("[data-correct]")].find((x) => x.getClientRects().length); if (e) e.click(); return false; }, null, { polling: 120, timeout: 30000 });
  } },
];
const allButOne = (p) => p.evaluate(() => {
  const but = (l, x) => Object.fromEntries(l.filter((k) => k !== x).map((k) => [k, 1])), put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const land = window.HoleData.LANDS[0].places; put("josh-gobble-v1", { v: 1, done: Object.fromEntries(land.slice(1).map((k) => [k, true])), demo: true, last: land[0] });
  const jig = window.JigData.PUZZLES, j = jig[0]; put("josh-jig-v1", { v: 1, stars: but(jig.map((x) => x.id), j.id), runs: { [j.id]: Array.from({ length: j.cols * j.rows - 1 }, (_, i) => i) }, demo: true, last: j.id });
  const seek = window.SeekData.PLACES.map((x) => x.id); put("josh-seek-v1", { v: 1, stars: but(seek, seek[0]), last: seek[0] });
  const on = window.ColorData.PAGES.filter((x) => x.shelf === "numbers").map((x) => x.id); put("josh-color-v1", { v: 1, stars: but(on, on[0]), demo: true, last: on[0] });
  put("josh-town-v1", { v: 1, stars: but(window.__TOWN.worlds().find((w) => w.id === "dig").levels.map((l) => "dig/" + l), "dig/hole") });
});
const standing = (p) => p.evaluate(() => [...document.querySelectorAll(".screen:not([hidden]) .tile__cup")].map((b) => {
  const host = b.parentNode, pic = b.querySelector(".cover__new"), r = b.getBoundingClientRect(), h = host.getBoundingClientRect();
  return { key: host.dataset.cup, cls: "." + [...host.classList].join("."), label: host.getAttribute("aria-label"), landing: b.classList.contains("is-landing"), painted: !!pic && getComputedStyle(pic).backgroundImage.startsWith("url("), inside: r.width >= 40 && r.right <= h.right + 1 && r.left >= h.left - 1 && r.right <= innerWidth };
}));

test("🏆 his other worlds have gold cups too: the last place of a land, the last puzzle, the last picture, the last page of a shelf, the last level of a world — at its party, once, and then it stands where he can see it", onNewPhone(async (page) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await allButOne(page);
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => { localStorage.setItem("josh-muted", "0"); window.JoshAudio.isMuted = () => false; window.__said = []; window.JoshAudio.say = (t) => window.__said.push(t); });
  for (const w of CUP_WORLDS) {
    await go(page, w.home);
    assert.deepEqual(await standing(page), [], w.key + ": one short, no cup yet");
    await page.evaluate(() => { window.__said.length = 0; });
    await w.play(page);
    await page.waitForSelector(".screen:not([hidden]) > .win-sticker--cup.is-here", { timeout: 12000 });
    await page.waitForTimeout(700);
    const v = await page.evaluate(() => {
      const el = document.querySelector(".win-sticker--cup"), a = el.getBoundingClientRect(), pic = el.querySelector(".cover__new"), q = pic.getBoundingClientRect();
      return { fits: q.left >= 0 && q.right <= innerWidth && q.top >= 62 && a.bottom <= innerHeight - 34, w: q.width, tap: !document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2).closest(".win-sticker"), painted: getComputedStyle(pic).backgroundImage.startsWith("url("),
        top: Number(getComputedStyle(el).zIndex), n: document.querySelectorAll(".win-sticker").length, name: el.querySelector(".win-sticker__name").textContent, said: window.__said.filter((t) => /gold cup/i.test(t)) };
    });
    assert.ok(v.fits && v.w > 180 && v.tap && v.painted, w.key + ": big, whole, and in nobody's way: " + JSON.stringify(v));
    assert.deepEqual([v.n, v.name, v.said], [1, "Gold cup!", ["You finished every one! You get a gold cup!"]], w.key);
    await page.waitForFunction(() => !document.querySelector(".win-sticker"), null, { timeout: 6000 });
    await go(page, w.home);
    await settles(async () => { const s = await standing(page); return s.length === 1 && s[0].painted; }, true, w.key + ": it stands there, painted");
    const [c] = await standing(page);
    assert.deepEqual([c.key, c.landing], [w.key, true], w.key + ": it lands on its own place: " + JSON.stringify(c));
    assert.ok(c.cls.includes(w.stands) && w.label.test(c.label), w.key + ": and says so: " + JSON.stringify(c));
    w.said = c.label;
  }
  await page.waitForTimeout(1400);
  for (const w of CUP_WORLDS) {
    await go(page, w.home);
    const [d] = await standing(page);
    assert.deepEqual([d.landing, d.inside, d.label], [false, true, w.said], w.key + ": the next time it simply stands, inside its place");
  }
  // a page painted again while it lands (another tab, two taps) lets it finish, on a new door too
  assert.deepEqual(await page.evaluate(() => {
    const S = window.JoshStickers, box = document.createElement("div"), door = () => { box.innerHTML = '<div data-cup="jig:all" aria-label="x"></div>'; };
    const now = Date.now, is = () => box.querySelector(".tile__cup").classList.contains("is-landing"), out = []; let t = now() + 60000;
    const was = localStorage.getItem("josh-cups"); localStorage.setItem("josh-cups", '{"jig:all":2}'); Date.now = () => t;
    try {
      door(); S.paintCups(box, true); out.push(is());
      t += 600; S.paintCups(box, true); out.push(is());
      door(); S.paintCups(box); out.push(is());
      t += 900; S.paintCups(box, true); out.push(is());
    } finally { Date.now = now; localStorage.setItem("josh-cups", was); }
    return out;
  }), [true, true, true, false], "it lands to the end, once");
  // a second time through the last puzzle brings no second cup
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("josh-jig-v1")), j = window.JigData.PUZZLES[0]; s.runs[j.id] = Array.from({ length: j.cols * j.rows - 1 }, (_, i) => i); s.last = j.id; localStorage.setItem("josh-jig-v1", JSON.stringify(s)); });
  await page.reload({ waitUntil: "load" });
  await CUP_WORLDS[1].play(page);
  await page.waitForSelector(".jig-party:not([hidden])"); await page.waitForTimeout(4200);
  assert.equal(await page.locator(".win-sticker").count(), 0, "one set, one cup");
  // Each reset takes its own cups and no others: first his stars at home, then each world's
  // (3: he has seen it standing there. A cup taken and won back at once would be a new one)
  const kept = () => page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem("josh-cups") || "{}")).map((x) => x.join("=")).sort().join(" "));
  const all = CUP_WORLDS.map((w) => w.key + "=3").sort();
  assert.equal(await kept(), all.join(" "));
  await go(page, "home");
  await page.locator("#reset-stars").tap(); await page.locator(".gate__input").fill("reset"); await page.locator(".gate__ok").tap();
  await page.waitForTimeout(300);
  assert.equal(await kept(), all.join(" "), "his stars are another world's business");
  for (const [w, hook] of [["hole", "__HOLE"], ["jig", "__JIG"], ["seek", "__SEEK"], ["color", "__COLOR"], ["town", "__TOWN"]]) {
    await page.evaluate((h) => window[h].reset(), hook);
    all.splice(all.findIndex((k) => k.startsWith(w + ":")), 1);
    assert.equal(await kept(), all.join(" "), w + ": its own cup, and only that one");
    await go(page, w + "-home");
    assert.deepEqual(await standing(page), [], w + ": gone from its page too");
  }
}));

test("🏆 he walks off with the cup still in the air: nothing hangs over the screen he comes back to, and it stands in its place all the same", onNewPhone(async (page) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await allButOne(page);
  await page.reload({ waitUntil: "load" });
  for (const w of CUP_WORLDS) {
    await w.play(page);
    await page.waitForSelector(".screen:not([hidden]) > .win-sticker--cup.is-here", { timeout: 12000 });
    await go(page, w.home);
    assert.equal(await page.locator(".win-sticker").count(), 0, w.key + ": it left with the party");
    assert.deepEqual((await standing(page)).map((x) => [x.key, x.landing]), [[w.key, true]], w.key);
  }
}));

// ---- PLAN_TOYS part 45: a picture where an emoji was only close ----
// "Who lives in the hive?" stood beside a pot of honey, and a butterfly hatched from a hen's
// egg. Each of these is a picture of its own, named outright in content.js ("dens:1|🍯").
const worn = (p, q) => p.evaluate((q) => {
  const el = document.querySelector(q), c = el && el.querySelector(".cover"), n = c && c.querySelector(".cover__new");
  if (!c) return null;
  const cs = getComputedStyle(n), b = c.getBoundingClientRect();
  return { k: +c.dataset.cover, sheet: c.className.replace(/.*cover--(?!fill)(\w+).*/, "$1"), painted: cs.display !== "none" && cs.backgroundImage.startsWith('url("blob:'), w: b.width, h: b.height, left: b.left, right: b.right };
}, q);

test("🏠 whose home is this?: every home is its own picture, big, with its door and nobody in it; the right one's name is never in the question", onNewPhone(async (page) => {
  const S = "#screen-who-lives-here ", seen = {};
  await page.evaluate(() => { localStorage.setItem("josh-muted", "0"); window.JoshAudio.isMuted = () => false; window.__said = []; window.JoshAudio.say = (t) => window.__said.push(t); });
  const homes = await page.evaluate(() => window.JoshContent.ANIMAL_HOMES2);
  for (let game = 0; game < 2; game++) {
    // eight homes, four a game: the second game is given the four the first did not ask
    const left = homes.map((h, i) => i).filter((i) => !seen[i]);
    await page.evaluate((left) => {
      const L = window.JoshLogic, was = window.__pick || (window.__pick = L.makePairPick); let k = 0;
      L.makePairPick = (items) => { const next = left[k++ % left.length]; return was(items, undefined, items.map((x, i) => i).filter((i) => i !== next)); }; // (all but one "asked already")
    }, left);
    await go(page, "who-lives-here");
    if (game) await page.evaluate(() => document.getElementById("screen-who-lives-here").__start());
    for (let round = 0; round < 4; round++) {
      await settles(async () => ((await worn(page, S + ".pick__big")) || {}).painted, true, "a home is painted");
      const v = await worn(page, S + ".pick__big"), h = homes[v.k];
      assert.equal(v.sheet, "dens");
      assert.ok(v.w >= 200 && v.left >= 0 && v.right <= 402 && Math.abs(v.w / v.h - 1.1) < 0.02, "big and whole: " + JSON.stringify(v));
      const asked = await page.evaluate(() => document.querySelector("#screen-who-lives-here .game__promptText").textContent);
      assert.equal(asked, "Who lives in " + h.name + "?");
      seen[v.k] = 1;
      const wrong = await page.evaluate((S) => [...document.querySelectorAll(S + ".choice:not([data-correct])")].map((b) => b.textContent), S);
      assert.ok(!wrong.some((w) => (h.avoid || []).includes(w)), h.name + ": " + wrong);
      assert.equal(await page.evaluate((S) => document.querySelector(S + ".choice[data-correct]").textContent, S), h.a);
      await pause(page);
      await page.locator(S + '.choice[data-correct="1"]').tap();
      await settles(() => page.evaluate((t) => window.__said.includes(t), (/^[aeiou]/.test(h.who) ? "an " : "a ") + h.who + " lives in " + h.name + "!"), true, "it says who lives there");
      if (round < 3) await page.waitForFunction(([S, k]) => { const c = document.querySelector(S + ".pick__big .cover"); return c && +c.dataset.cover !== k; }, [S, v.k], { timeout: 6000 });
    }
  }
  assert.deepEqual(Object.keys(seen).length, 8, "all eight were asked");
}));

test("🐛 baby to big and put in order: a stage no emoji has is a picture of its own, on its card and in its place, and four stages stand two and two", onNewPhone(async (page) => {
  const cycles = await page.evaluate(() => ({ "life-cycle": window.JoshContent.LIFE_CYCLES, "story-order": window.JoshContent.STORY_SEQUENCES, "team-story": window.JoshContent.STORY_SEQUENCES }));
  for (const id of Object.keys(cycles)) for (const [i, cyc] of cycles[id].entries()) {
    if (!cyc.steps.some((s) => s.includes("|"))) continue;
    const S = "#screen-" + id + " ";
    await page.evaluate(([id, i]) => { const L = window.JoshLogic, was = window.__order || (window.__order = L.makeStoryOrder); L.makeStoryOrder = (list) => Object.assign(was([list[i]]), { idx: i }); location.hash = "#home"; }, [id, i]);
    await go(page, id);
    await page.evaluate((id) => document.getElementById("screen-" + id).__start(), id);
    const want = cyc.steps.map((s) => (/^(\w+):(\d+)\|/.exec(s) || [s, "", s]).slice(1));
    // the signs over it say "baby, then big", never a step of what he is putting in order
    const signs = await page.evaluate((S) => document.querySelector(S + ".game__icons").textContent, S);
    if (id === "life-cycle") assert.ok(signs.length > 3 && !cyc.steps.some((s) => signs.includes(s.split("|").pop())), cyc.name + ": " + signs);
    const cols = await page.evaluate((S) => new Set([...document.querySelectorAll(S + ".choice")].map((b) => Math.round(b.getBoundingClientRect().left))).size, S);
    assert.equal(cols, want.length === 4 ? 2 : 3, id + "/" + cyc.name + ": " + cols + " in a row");
    for (const [n, [sheet, k]] of want.entries()) {
      const q = S + '.choice[data-correct="1"]';
      if (sheet) {
        await settles(async () => ((await worn(page, q)) || {}).painted, true, id + "/" + cyc.name + ": step " + n + " is painted");
        const v = await worn(page, q);
        assert.deepEqual([v.sheet, v.k], [sheet, +k], id + "/" + cyc.name + ", step " + n);
        assert.ok(v.w >= (want.length === 4 ? 80 : 50), "as big as its card can hold: " + v.w);
      } else assert.equal(await page.evaluate((q) => document.querySelector(q).textContent, q), k);
      if (n === want.length - 1) break;
      await pause(page);
      await page.locator(q).tap();
      const slot = S + ".story__slot:nth-child(" + (n + 1) + ")";
      if (sheet) assert.deepEqual(await worn(page, slot).then((v) => v && [v.sheet, v.k]), [sheet, +k], "…and it goes into its place");
      else assert.equal(await page.evaluate((q) => document.querySelector(q).textContent, slot), k);
    }
    const fits = await page.evaluate((S) => { const t = document.querySelector(S + ".story__track").getBoundingClientRect(), d = document.documentElement; return [t.left >= 0 && t.right <= d.clientWidth, d.scrollHeight <= innerHeight, new Set([...document.querySelectorAll(S + ".story__slot")].map((e) => Math.round(e.getBoundingClientRect().top))).size]; }, S);
    assert.deepEqual(fits, [true, true, 1], id + "/" + cyc.name + " fits his phone, its places in one row");
  }
}));

test("🦒 a zoo for ZOO and a big 3 for THREE; the animal he is asked about is big; and if a picture never comes its emoji stands in", onNewPhone(async (page) => {
  await page.evaluate(() => { const C = window.JoshContent, L = window.JoshLogic; C.WRITE_WORDS = C.WRITE_WORDS.filter((w) => w.word === "zoo"); const was = L.makeDigraphFinish; L.makeDigraphFinish = (l) => { let r; do r = was(l); while (r.word !== "three"); return r; }; });
  await go(page, "letter-maker");
  await settles(async () => { const v = await worn(page, "#screen-letter-maker .tr-word__pic"); return v && v.painted && v.sheet + v.k; }, "grow5", "the zoo's gate");
  const z = await page.evaluate(() => { const a = document.querySelector("#screen-letter-maker .tr-word__pic").getBoundingClientRect(), c = document.querySelector("#screen-letter-maker .tr-word__pic .cover").getBoundingClientRect(), s = document.querySelector("#screen-letter-maker .tr-word__slot").getBoundingClientRect(); return [c.width >= 48, c.right <= s.left + 1, Math.abs(c.left + c.width / 2 - a.left - a.width / 2) < 3]; });
  assert.deepEqual(z, [true, true, true], "in its place beside the word, clear of the first letter");
  await go(page, "digraph-finish");
  await settles(async () => { const v = await worn(page, "#screen-digraph-finish .big-pic"); return v && v.painted && v.sheet + v.k; }, "grow6", "a big 3");
  for (const [id, least] of [["continent-home", 110], ["continent-match", 80]]) {
    await go(page, id);
    const h = await page.evaluate((id) => document.querySelector("#screen-" + id + " .geo__animal .thing__new").getBoundingClientRect().height || parseFloat(getComputedStyle(document.querySelector("#screen-" + id + " .geo__animal")).fontSize) * 1.26, id);
    assert.ok(h >= least, id + ": the question is " + Math.round(h) + "px high");
  }
  // the sheet is lost: the stand-in is there, and the game is played on it
  await page.route(/toys\/(dens|grow)\.webp/, (r) => r.abort());
  await page.addInitScript(() => { Object.defineProperty(window, "JoshToys", { configurable: true, set(v) { v.PATIENCE_MS = 50; Object.defineProperty(window, "JoshToys", { value: v, writable: true }); } }); });
  await page.reload({ waitUntil: "load" });
  await go(page, "who-lives-here");
  await page.waitForFunction(() => { const o = document.querySelector("#screen-who-lives-here .pick__big .cover__old"); return o && getComputedStyle(o).visibility !== "hidden" && +getComputedStyle(o).opacity > 0.9; }, null, { timeout: 9000 });
  const old = await page.evaluate(() => { const c = document.querySelector("#screen-who-lives-here .pick__big .cover"); return [window.JoshContent.ANIMAL_HOMES2[+c.dataset.cover].q.split("|")[1], c.querySelector(".cover__old").textContent]; });
  assert.equal(old[1], old[0], "the home's own emoji");
}));

// ---- PLAN_TOYS part 47: what happened, as a picture ----
// "Raegar's block tower fell down" was "🧱 ⬇️": a grown-up can read that, a four-year-old cannot.
test("💛 How Do They Feel? and Kind Helpers: every story is told by its own picture, big and whole, with room for the answers; and if it never comes the emojis tell it", onNewPhone(async (page) => {
  const GAMES = { feelings: ["makeFeeling", "FEELING_STORIES", 9], "kind-helpers": ["makeKindness", "KINDNESS", 6] };
  const deal = (id, k) => page.evaluate(([id, maker, list, k]) => {
    const L = window.JoshLogic, was = window["__" + maker] || (window["__" + maker] = L[maker]);
    const n = window.JoshContent[list].length, rest = Array.from({ length: n }, (x, i) => i).filter((i) => i !== k); // (all but this one "asked already")
    L[maker] = maker === "makeFeeling" ? (f, s) => was(f, s, undefined, rest) : (s) => was(s, undefined, rest);
    document.getElementById("screen-" + id).__start();
  }, [id, GAMES[id][0], GAMES[id][1], k]);
  for (const id of Object.keys(GAMES)) {
    const S = "#screen-" + id + " ", list = await page.evaluate((l) => window.JoshContent[l], GAMES[id][1]);
    assert.equal(list.length, GAMES[id][2], "fixture: every story of " + id);
    await go(page, id);
    for (const [k, story] of list.entries()) {
      await deal(id, k);
      await settles(async () => ((await worn(page, S + ".fl__scene")) || {}).painted, true, story.say + " is painted");
      const v = await worn(page, S + ".fl__scene"), at = +/:(\d+)/.exec(story.pic)[1];
      assert.deepEqual([v.sheet, v.k], ["stories", at], story.say);
      assert.ok(v.w >= 300 && v.left >= 0 && v.right <= 402 && Math.abs(v.w / v.h - 1.4) < 0.02, "big, whole and its own shape: " + JSON.stringify(v));
      const r = await page.evaluate((S) => {
        const d = document.documentElement, s = document.querySelector(S + ".fl__scene").getBoundingClientRect(), b = [...document.querySelectorAll(S + ".choice")].map((e) => e.getBoundingClientRect());
        return { said: document.querySelector(S + ".game__promptText").textContent, over: d.scrollHeight - innerHeight, clear: b.every((x) => x.top >= s.bottom - 0.5), last: Math.max(...b.map((x) => x.bottom)), row: new Set(b.map((x) => Math.round(x.top))).size, n: b.length };
      }, S);
      assert.ok(r.n === 3 && r.row === 1 && r.clear && r.over <= 0 && r.last <= 874 - INSET.bottom, story.say + " fits his phone, its three answers under it: " + JSON.stringify(r));
    }
    // …and one is played with a finger: the next story brings its own picture
    const before = (await worn(page, S + ".fl__scene")).k;
    await page.evaluate((g) => { window.JoshLogic[g] = window["__" + g]; }, GAMES[id][0]);
    await pause(page);
    await page.locator(S + '.choice[data-correct="1"]').tap();
    await page.waitForFunction(([S, k]) => { const c = document.querySelector(S + ".fl__scene .cover"); return c && +c.dataset.cover !== k; }, [S, before], { timeout: 6000 });
  }
  await page.route(/toys\/stories\.webp/, (r) => r.abort());
  await page.addInitScript(() => { Object.defineProperty(window, "JoshToys", { configurable: true, set(v) { v.PATIENCE_MS = 50; Object.defineProperty(window, "JoshToys", { value: v, writable: true }); } }); });
  await page.reload({ waitUntil: "load" });
  await go(page, "feelings");
  await page.waitForFunction(() => { const o = document.querySelector("#screen-feelings .fl__scene .cover__old"); return o && getComputedStyle(o).visibility !== "hidden" && +getComputedStyle(o).opacity > 0.9; }, null, { timeout: 9000 });
  const old = await page.evaluate(() => { const o = document.querySelector("#screen-feelings .fl__scene .cover__old"), b = o.getBoundingClientRect(), s = document.querySelector("#screen-feelings .fl__scene").getBoundingClientRect(); return [window.JoshContent.FEELING_STORIES.some((x) => x.pic.split("|")[1] === o.textContent), b.left >= s.left - 1 && b.right <= s.right + 1, s.height > 200]; });
  assert.deepEqual(old, [true, true, true], "the story's own emojis, in the same room");
}));

test("🔢 things he counts are big: every one at least 44px wide on his phone, none on another, all on their mat, with the fullest round there is", onNewPhone(async (page) => {
  // [the game, its maker, the fullest round it can deal, what holds them, one of them, how many in a row]
  const GAMES = [
    ["take-away", "makeTakeAway", { start: 9, minus: 4, answer: 5, choices: [{ n: 5, correct: true }, { n: 4 }, { n: 6 }] }, ".take__scene", ".take__obj", 5],
    ["about-five", "makeAboutFive", { n: 8, answerIdx: 1 }, ".af__scene", ".af__item", 4],
    ["category-count", "makeCategoryCount", null, ".catcount__scene", ".catcount__item", 4],
    ["find-count", "makeFindCount", null, ".find__field", ".find__dot", 5],
    ["rescue", null, null, ".find__field", ".find__dot", 5],
    ["which-more", "makeCompare", { a: 7, b: 6, moreLeft: true, answer: "left" }, ".more__panel", ".more__dot", 3],
    ["silly-match", null, null, ".silly__card", "span[class^=silly__]", 1],
  ];
  for (const [id, maker, round, field, one, row] of GAMES) {
    await go(page, id);
    await page.evaluate(([id, maker, round]) => {
      const L = window.JoshLogic, was = maker && L[maker], s = document.getElementById("screen-" + id);
      if (round) { L[maker] = () => round; try { s.__start(); } finally { L[maker] = was; } return; }
      // five of the kind and five others; the last round of a crowd has twenty in it
      if (maker === "makeCategoryCount") { L[maker] = (cats) => { let r; do r = was(cats); while (r.cells.length < 10); return r; }; try { s.__start(); } finally { L[maker] = was; } return; }
      if (maker) { L[maker] = (pool) => was(pool, 20); try { s.__start(); } finally { L[maker] = was; } }
    }, [id, maker, round]);
    if (id === "rescue") for (let k = 1; k <= 4; k++) {
      await page.evaluate(() => document.querySelector('#screen-rescue [data-correct="1"]').click());
      await settles(() => page.evaluate(() => (document.querySelector('#screen-rescue [data-correct="1"]') ? document.querySelectorAll("#screen-rescue .find__dot").length : 0)), 12 + 2 * k, "round " + (k + 1) + " of the rescue");
    }
    const Q = "#screen-" + id + " ", see = () => page.evaluate(([Q, field, one]) => {
      const f = document.querySelector(Q + field), m = f.getBoundingClientRect(), d = document.documentElement;
      const ones = [...f.querySelectorAll(one)], at = ones.map((e) => { const p = e.querySelector(".thing__new, .cover__new") || e, b = p.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; });
      let on = 0; at.forEach((a, i) => at.slice(i + 1).forEach((b) => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 3 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 3) on += 1; }));
      const rows = {}; ones.forEach((e) => { const t = Math.round(e.getBoundingClientRect().top); rows[t] = (rows[t] || 0) + 1; });
      return { n: at.length, small: Math.min(...at.map((a) => Math.min(a.w, a.h))), on, out: at.filter((a) => a.l < m.left - 6 || a.r > m.right + 6 || a.t < m.top - 6 || a.b > m.bottom + 6).length, rows: Object.values(rows), over: d.scrollHeight - innerHeight };
    }, [Q, field, one]);
    await settles(async () => (await see()).small >= 44, true, id + ": the pictures are here, and big: " + JSON.stringify(await see()));
    const v = await see();
    assert.ok(v.on === 0 && v.out === 0 && v.over <= 0, id + ": apart, on the mat, and the page does not scroll: " + JSON.stringify(v));
    assert.equal(v.rows[0], row, id + ": " + row + " in a row (" + v.rows + ")");
    if (id !== "category-count") assert.equal(v.n, { "take-away": 9, "about-five": 8, "which-more": 7, "silly-match": 2 }[id] || 20, id + ": the fullest round");
  }
}));

test("🍪 Fair Shares: the most there is to share fits, big, and the plates stand still under his finger until every one is given", onNewPhone(async (page) => {
  await go(page, "fair-share");
  await page.evaluate(() => { const L = window.JoshLogic, was = L.makeFairShare; L.makeFairShare = () => ({ friends: 3, per: 3, total: 9 }); try { document.getElementById("screen-fair-share").__start(); } finally { L.makeFairShare = was; } });
  const Q = "#screen-fair-share ", see = () => page.evaluate((Q) => {
    const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 2) / 2); }, plates = [...document.querySelectorAll(Q + ".fs__plate")];
    const pile = [...document.querySelectorAll(Q + ".fs__pile .thing__new")].map((e) => e.getBoundingClientRect().width);
    // what each has been given is on his own plate
    const off = plates.filter((p) => { const a = p.getBoundingClientRect(); return [...p.querySelectorAll(".thing__new")].some((e) => { const b = e.getBoundingClientRect(); return b.left < a.left - 1 || b.right > a.right + 1 || b.bottom > a.bottom + 1; }); }).length;
    return { left: pile.length, small: Math.min(...pile, 999), plates: plates.map(box).join("|"), row: new Set(plates.map((p) => Math.round(p.getBoundingClientRect().top))).size, faces: Math.min(...plates.map((p) => p.querySelector(".fs__face").getBoundingClientRect().width)), given: plates.map((p) => p.querySelectorAll(".thing").length).join(), off, over: document.documentElement.scrollHeight - innerHeight };
  }, Q);
  await settles(async () => { const v = await see(); return v.left === 9 && v.small > 0; }, true, "nine to share, painted");
  const first = await see();
  assert.ok(first.small >= 46 && first.faces >= 64 && first.row === 1 && first.over <= 0, "big, and three plates side by side: " + JSON.stringify(first));
  for (let k = 1; k <= 9; k++) {
    await pause(page);
    await page.locator(Q + '.fs__plate[data-correct="1"]').tap();
    await settles(async () => { const v = await see(); return k < 9 ? v.left : v.given; }, k < 9 ? 9 - k : "3,3,3", "treat " + k + " is given");
    await page.waitForTimeout(260); // (the plate's own little hop is over)
    const v = await see();
    if (k < 9) assert.ok(v.plates === first.plates && v.off === 0 && v.over <= 0, "treat " + k + ": the plates stand still, and hold it: " + JSON.stringify([first.plates, v]));
  }
}));

// ---- PLAN_TOYS part 48: a card is solid ----
// There is a room behind every game and a table under every board, so a card dimmed by making it
// see-through shows the bookcase, or the wood, through it. What is ON a card may step back; the card may not.
const THIN = `(root, ghosts) => { const out = []; for (const e of root.querySelectorAll("*")) {
  if (!e.getClientRects().length || e.closest(ghosts)) continue;
  const cs = getComputedStyle(e), o = +cs.opacity; if (o > 0.96 || o < 0.05) continue;
  const bg = /rgba?\\(([^)]+)\\)/.exec(cs.backgroundColor), a = bg ? (bg[1].split(",").length > 3 ? +bg[1].split(",")[3] : 1) : 0, b = e.getBoundingClientRect();
  if ((a > 0.5 || cs.backgroundImage.includes("gradient")) && b.width > 30 && b.height > 30) out.push((e.className.baseVal || e.className) + " (" + o + ")");
} return [...new Set(out)]; }`;
test("🃏 no card in any game is see-through, not when it is done and not when it has to wait (there is a room behind it)", async () => {
  // what IS gone, or given away, is a ghost of itself: a snack he fed, a penny he spent, a pot he poured, the menu she has to remember
  // (and a coin that is too much for the piggy steps back ON its card, whichever of the two it is: the round decides)
  const GHOSTS = ".feed__snack.eaten, .coin__penny--used, .coin--off .cent, .mix__pot--poured, .hl-menu--dim, .breathe__star";
  const bad = {}; let games = 0;
  await Promise.all([0, 1].map((k) => onNewPhone(async (page) => {
    const ids = (await page.evaluate(() => window.JoshGames.map((g) => g.id))).filter((_, i) => i % 2 === k);
    for (const id of ids) {
      const seen = await page.evaluate(async ([id, THIN, GHOSTS]) => {
        const nap = () => new Promise((r) => setTimeout(r, 24)), thin = eval(THIN), all = new Set();
        location.hash = "#" + id; await nap(); await nap();
        const s = document.getElementById("screen-" + id); if (!s || s.hidden) return null;
        for (let t = 0; t < 4; t++) {
          thin(s.querySelector(".game__stage"), GHOSTS).forEach((x) => all.add(x));
          const e = s.querySelector('.game__stage [data-correct="1"], .game__stage [data-toy]'); if (!e) break;
          e.click(); await nap();
        }
        return [...all];
      }, [id, THIN, GHOSTS]);
      assert.ok(seen, id + " opened"); games += 1;
      if (seen.length) bad[id] = seen;
    }
  })()));
  assert.ok(games >= 260, "fixture: every game was opened (" + games + ")");
  assert.deepEqual(bad, {}, "the room shows through these");
});

test("🃏 nor in any level of New Worlds: a piece that will not fit, a beat that is quiet, a tool that must wait", async () => {
  const bad = {}; let levels = 0;
  await Promise.all([0, 1].map((k) => onNewPhone(async (page) => {
    const L = (await page.evaluate(() => window.__TOWN.worlds().flatMap((w) => w.levels.map((l) => [w.id, l])))).filter((_, i) => i % 2 === k);
    for (const [w, l] of L) {
      const seen = await page.evaluate(async ([w, l, THIN]) => {
        const nap = (t) => new Promise((r) => setTimeout(r, t)), thin = eval(THIN), all = new Set();
        window.__TOWN.start(w, l, { seed: 5 }); await nap(120);
        const s = document.querySelector("#screen-town-play"), st = s.querySelector(".town-stage");
        for (let t = 0; t < 4; t++) {
          thin(st, ".pop, .dig-mix").forEach((x) => all.add(x));
          const e = s.querySelector('[data-correct="1"], [data-correct]'); if (!e) break;
          e.click(); await nap(90);
        }
        return [...all];
      }, [w, l, THIN]);
      levels += 1; if (seen.length) bad[w + "/" + l] = seen;
    }
  })()));
  assert.ok(levels >= 45, "fixture: every level was opened (" + levels + ")");
  assert.deepEqual(bad, {}, "the room shows through these");
});

test("🎲 every die, and every bingo tile, is one piece of ivory: thick at the bottom, no drawn frame, and its dots big enough to count", onNewPhone(async (page) => {
  const ivory = [];
  for (const [box, q] of [["dicematch", ".bn-m3d"], ["dicerun", ".bn-m3d"], ["bingo", ".bn-bsq"], ["sums", ".bn-bsq"], ["shapes", ".bn-bsq"]]) {
    await page.evaluate((b) => { location.hash = "#board-home"; window.__BOARD.reset({ introSeen: true }); window.__BOARD.start(b, "river", false, 7); }, box);
    await page.waitForFunction((s) => document.querySelectorAll("#screen-board-play " + s).length >= 3, q);
    await page.waitForTimeout(200);
    const r = await page.evaluate((s) => [...document.querySelectorAll("#screen-board-play " + s)].map((e) => { const c = getComputedStyle(e), b = e.getBoundingClientRect(); return { bg: c.backgroundImage, border: parseFloat(c.borderTopWidth), edge: /0px 5px 0px 0px/.test(c.boxShadow), w: b.width, h: b.height, dot: Math.min(...[...e.querySelectorAll(".bn-dot")].filter((d) => d.getBoundingClientRect().width > 0).map((d) => d.getBoundingClientRect().width)) }; }), q);
    for (const t of r) {
      assert.ok(/gradient/.test(t.bg) && t.border === 0 && t.edge, box + ": a flat square with a frame drawn round it: " + JSON.stringify(t));
      assert.ok(t.w >= 75 && t.h >= 75 && Math.abs(t.w - t.h) < 1, box + ": big enough for his finger, and square");
      if (Number.isFinite(t.dot)) assert.ok(t.dot >= (q === ".bn-m3d" ? 12 : 6), box + ": a dot is " + t.dot + "px");
      ivory.push(t.bg);
    }
  }
  assert.equal(new Set(ivory).size, 1, "all cut from the same ivory");
}));

test("🗺️ every place on every map wears a round picture button he can see from across the room, clear of its neighbours, and still a big place to tap", onNewPhone(async (page) => {
  const ids = await page.evaluate(() => window.JoshGames.filter((g) => g.map).map((g) => g.id));
  assert.ok(ids.length >= 13, "fixture: " + ids.length + " maps");
  let pins = 0, bare = 0;
  for (const id of ids) {
    await page.evaluate((x) => { location.hash = "#" + x; }, id);
    await page.waitForFunction((x) => { const s = document.getElementById("screen-" + x); return s && !s.hidden && s.querySelectorAll(".scene__zone").length > 3; }, id);
    const m = await page.evaluate((x) => [...document.querySelectorAll("#screen-" + x + " .scene__zone")].map((z) => {
      const p = z.querySelector(".map__pin"), b = z.getBoundingClientRect(), r = p && p.getBoundingClientRect(), t = p && (p.querySelector(".thing") || p).getBoundingClientRect(), c = p && getComputedStyle(p);
      return { say: z.getAttribute("aria-label"), tap: Math.min(b.width, b.height), pin: r && { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, round: c.borderRadius === "50%", solid: /gradient/.test(c.backgroundImage), pic: Math.max(t.width, t.height) } };
    }), id);
    for (const z of m) {
      assert.ok(z.tap >= 75, id + ": " + z.say + " can be tapped");
      if (!z.pin) { bare += 1; continue; }
      pins += 1;
      assert.ok(z.pin.round && z.pin.solid && Math.abs(z.pin.w - z.pin.h) < 1 && z.pin.w >= 74, id + ": " + z.say + " stands on a round button (" + JSON.stringify(z.pin) + ")");
      assert.ok(z.pin.pic >= 50, id + ": the picture of " + z.say + " is only " + Math.round(z.pin.pic) + "px");
      for (const o of m) if (o !== z && o.pin) assert.ok(Math.hypot(o.pin.x - z.pin.x, o.pin.y - z.pin.y) >= z.pin.w + 8, id + ": " + z.say + " runs into " + o.say);
    }
  }
  assert.ok(pins > 60 && bare >= 6, "fixture: " + pins + " pins with a picture, " + bare + " without (Animal Safari: a picture there would be the answer)");
}));

test("🎲 Game Night: what is not his to tap just now is duller, never see-through, and what his friend picked is bright", onNewPhone(async (page) => {
  await page.evaluate(() => { location.hash = "#board-home"; });
  const boxes = await page.evaluate(() => window.BoardData.BOXES.map((b) => b.id)), kinds = new Set(); let with_ = 0;
  for (const id of boxes) {
    await page.evaluate((id) => { location.hash = "#home"; window.__BOARD.start(id, "river", true, 7, 1); }, id);
    // (his friend's turn: the whole of it is looked at, a frame at a time)
    // (in Higher or Lower until he has said which: that one lights up)
    const r = await page.evaluate(async (long) => {
      const out = {}, t0 = performance.now(); let said = !long;
      while (performance.now() < t0 + 500 || (!said && performance.now() < t0 + 6000)) {
        for (const e of document.querySelectorAll('#screen-board-play [class*="--still"]')) {
          if (!e.getClientRects().length) continue;
          let o = 1; for (let q = e; q && !q.classList.contains("screen"); q = q.parentElement) o *= +getComputedStyle(q).opacity;
          const n = /(bn-[a-z0-9]+)--still/.exec(e.className)[1], f = getComputedStyle(e).filter;
          out[n] = out[n] || { thin: 1, dull: false }; out[n].thin = Math.min(out[n].thin, o); out[n].dull = out[n].dull || f !== "none";
          if (/--said/.test(e.className)) { said = true; if (f !== "none") out[n].thin = 0; }
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
      return said ? out : { "his guess": { thin: "never seen" } };
    }, id === "hilo");
    if (Object.keys(r).length) with_ += 1;
    for (const n in r) { kinds.add(n); assert.equal(r[n].thin, 1, id + ": the table shows through " + n); if (/takeb|swatch|arrow|m3roll|hlg|bsq|flower|cmc|cmdeck/.test(n)) assert.ok(r[n].dull, id + ": " + n + " looks as if he could tap it"); }
  }
  assert.ok(with_ >= 14 && kinds.size >= 10, "fixture: the boards that wait were seen (" + with_ + ": " + [...kinds] + ")");
}));

test("📏 Small to Big: the biggest fills its card, the smallest is easy to see, and every step between is one he can see; 🔡 and what Grandma counts is big", onNewPhone(async (page) => {
  await go(page, "order-size");
  for (const n of [3, 4, 5]) {
    await page.evaluate((n) => { const L = window.JoshLogic, was = L.makeOrder; L.makeOrder = (pool) => was(pool, n); try { document.getElementById("screen-order-size").__start(); } finally { L.makeOrder = was; } }, n);
    const see = () => page.evaluate(() => [...document.querySelectorAll("#screen-order-size .order__item")].map((b) => { const c = b.getBoundingClientRect(), q = b.querySelector(".thing__new"), p = q ? q.getBoundingClientRect() : { width: 0 }; return { rank: +b.dataset.rank, w: p.width, in: p.left >= c.left - 0.5 && p.right <= c.right + 0.5 && p.top >= c.top - 0.5 && p.bottom <= c.bottom + 0.5 }; }).sort((a, b) => a.rank - b.rank));
    await settles(async () => { const v = await see(); return v.length === n && v.every((x) => x.w > 0); }, true, n + " of them, painted");
    const v = await see();
    assert.ok(v.every((x) => x.in), n + ": each inside its card: " + JSON.stringify(v));
    assert.ok(v[0].w >= 44 && v[n - 1].w >= 92, n + ": easy to see, and as big as its card: " + v.map((x) => Math.round(x.w)));
    for (let k = 1; k < n; k++) assert.ok(v[k].w - v[k - 1].w >= 11, n + ": step " + k + " is " + (v[k].w - v[k - 1].w).toFixed(1) + "px");
  }
  await go(page, "hl-mw");
  const M = "#screen-hl-mw ", mw = () => page.evaluate((M) => { const p = document.querySelector(M + ".hl-mwpic .thing__new"), t = document.querySelector(M + ".hl-bigline"); return { w: p ? p.getBoundingClientRect().width : 0, pic: document.querySelector(M + ".hl-mwpic").textContent, words: t.textContent, above: !!p && p.getBoundingClientRect().bottom <= t.getBoundingClientRect().top + 6, over: document.documentElement.scrollHeight - innerHeight }; }, M);
  await settles(async () => (await mw()).w > 0, true, "it is painted");
  const v = await mw(), pair = await page.evaluate((e) => window.HualiContent.MEASURE_WORDS.find((m) => m.emoji === e), v.pic);
  assert.ok(v.w >= 100 && v.above && v.over <= 0 && v.words === "一▢" + pair.noun, "big, over its own words: " + JSON.stringify(v));
  await pause(page);
  await page.locator(M + '.choice[data-correct="1"]').tap();
  await settles(async () => (await mw()).words, "一" + pair.mw + pair.noun, "the words are finished, the picture stays");
}));

test("🖼️ a card that is one picture is FILLED by it, in every round of every game, and the picture never leaves its card", async () => {
  const small = {}, out = {}, games = new Set(); let cards = 0;
  await Promise.all([0, 1].map((k) => onNewPhone(async (page) => {
    const ids = (await page.evaluate(() => window.JoshGames.map((g) => g.id))).filter((_, i) => i % 2 === k);
    for (const id of ids) {
      await page.evaluate((id) => { location.hash = "#" + id; }, id);
      for (let turn = 0; turn < 4; turn++) {
        await page.waitForFunction((id) => { const s = document.getElementById("screen-" + id); return s && !s.hidden && [...s.querySelectorAll(".game__stage .thing--alone, .game__stage .choice > .cover:not(.cover--fill)")].every((e) => !e.getClientRects().length || e.querySelector(".thing__new, .cover__new").getClientRects().length); }, id, { timeout: 8000 });
        const r = await page.evaluate((id) => {
          const s = document.getElementById("screen-" + id), v = [];
          for (const c of s.querySelectorAll(".game__stage .choice")) {
            const t = c.querySelector(":scope > .thing--alone > .thing__new, :scope > .cover:only-child:not(.cover--fill) > .cover__new"); if (!t || !t.getClientRects().length || c.style.fontSize) continue; // (its size IS the answer: the test below)
            const b = c.getBoundingClientRect(), p = t.getBoundingClientRect(), room = Math.min(b.width, b.height);
            v.push({ fills: +(p.width / room).toFixed(2), in: p.left >= b.left - 0.5 && p.right <= b.right + 0.5 && p.top >= b.top - 0.5 && p.bottom <= b.bottom + 0.5, big: Math.round(p.width) });
          }
          const e = s.querySelector('.game__stage [data-correct="1"], .game__stage [data-toy]'); if (e) e.click();
          return v;
        }, id);
        cards += r.length; if (r.length) games.add(id);
        for (const c of r) { if (!c.in) out[id] = c; if (c.fills < 0.6) small[id] = c; }
        await page.waitForTimeout(20);
      }
    }
  })()));
  assert.ok(games.size >= 50 && cards >= 400, `fixture: such cards were seen (${cards} in ${games.size} games)`);
  assert.deepEqual(out, {}, "a picture hangs over the edge of its card");
  assert.deepEqual(small, {}, "a small picture in the middle of a big card");
});

test("🌙 月亮圆缺: every moon is the same moon with as much light on it as its name says, filling from the right; the one that was missing lands in the row", onNewPhone(async (page) => {
  await go(page, "hl-moon");
  const M = "#screen-hl-moon ";
  await settles(() => page.evaluate((M) => { const v = [...document.querySelectorAll(M + ".hl-moonchip, " + M + ".hl-mooncell:not(.hl-runtile--blank)")]; return v.length === 6 && v.every((e) => { const q = e.querySelector(".cover--moons .cover__new"); return q && q.getClientRects().length > 0; }); }, M), true, "three in the row, three to choose from, all of them pictures");
  const lit = await page.evaluate(async () => {
    const s = window.JoshToys.SHEETS.moons, im = new Image(); im.src = "assets/toys/moons.webp"; await im.decode();
    const c = document.createElement("canvas"); c.width = s.w * s.n; c.height = s.h; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
    return Array.from({ length: s.n }, (_, k) => {
      const d = g.getImageData(k * s.w, 0, s.w, s.h).data; let all = 0, on = 0, right = 0;
      for (let y = 0; y < s.h; y += 2) for (let x = 0; x < s.w; x += 2) { const i = (y * s.w + x) * 4; if (d[i + 3] < 200) continue; all += 1; if (d[i] > d[i + 2] + 25) { on += 1; if (x > s.w / 2) right += 1; } }
      return { share: on / all, right: on ? right / on : 1, all };
    });
  });
  const want = [[0, 0.02], [0.14, 0.34], [0.46, 0.54], [0.66, 0.86], [0.98, 1]];
  lit.forEach((m, k) => assert.ok(m.share >= want[k][0] && m.share <= want[k][1], `moon ${k + 1} of 5: ${(m.share * 100).toFixed(0)}% of it is lit`));
  assert.ok(lit.slice(1, 3).every((m) => m.right > 0.95) && lit[3].right > 0.55, "the light comes from the right: " + JSON.stringify(lit));
  assert.ok(lit.every((m) => Math.abs(m.all - lit[0].all) < 30), "one moon, one size");
  const name = await page.evaluate((M) => { const b = document.querySelector(M + '.choice[data-correct="1"]'), k = b.querySelector(".cover").dataset.cover; b.click(); return [k, window.HualiContent.MOON_NAMES[window.HualiContent.MOON[k]], b.getAttribute("aria-label")]; }, M);
  assert.equal(name[1], name[2], "the picture on the card is the moon the card is called");
  assert.equal(await page.evaluate((M) => { const row = [...document.querySelectorAll(M + ".hl-mooncell .cover")].map((c) => Number(c.dataset.cover)); return row.length === 4 && row.every((k, i) => !i || k === row[i - 1] + 1); }, M), true, "and the row goes from moon to moon with none left out");
}));

test("🥁 while the drums play for him they are darker, never see-through (there is a room behind them), and full bright when it is his turn", onNewPhone(async (page) => {
  for (const id of ["copy-beat", "hl-echo"]) {
    const Q = "#screen-" + id + " .cb__drum", look = () => page.evaluate((q) => [...document.querySelectorAll(q)].map((b) => { let o = 1; for (let e = b; e && e.classList && !e.classList.contains("screen"); e = e.parentElement) o *= +getComputedStyle(e).opacity; return [o, getComputedStyle(b).filter, b.classList.contains("cb__drum--wait")]; }), Q);
    await go(page, id);
    await page.waitForFunction((q) => document.querySelectorAll(q + ".cb__drum--wait").length === 3, Q);
    for (const [o, f, wait] of await look()) assert.ok(wait && o === 1 && /^brightness\(0\.[78]\d*\)$/.test(f), id + ": his turn has not come: " + [o, f]);
    await page.waitForFunction((q) => document.querySelector(q + "[data-correct]") && !document.querySelector(q + ".cb__drum--wait"), Q, { timeout: 9000 });
    for (const [o, f] of await look()) assert.deepEqual([o, f], [1, "none"], id + ": his turn");
  }
}));

test("⭐ a grown-up's reset leaves no new stickers behind, and never touches Grandma's", onNewPhone(async (page) => {
  for (const id of ["odd-one-out", "hl-riddle"]) assert.ok(await winNow(page, id), id);
  await go(page, "home");
  await page.locator("#reset-stars").tap();
  await page.locator(".gate__input").fill("reset");
  await page.locator(".gate__ok").tap();
  await settles(async () => JSON.stringify((await fresh(page)).map((x) => x[0])), '["","1"]', "his are gone, hers is waiting");
  assert.ok(await winNow(page, "odd-one-out"));
  await page.waitForSelector("#screen-odd-one-out .win-sticker.is-here", { timeout: 6000 }); // and he can win it all over again
}));

test("🎨 not one plain emoji is left for him to see: every menu, and every world with a game going on in it, the pointing hand too", async () => {
  // The hands that show him how were the last two (the Color Book's and the puzzles', 2026-12-30):
  // they come a moment after the page, so no photograph of a page had caught them.
  const { c, p } = await open({ serviceWorkers: "block" });
  const MENUS = ["", "#home", "#today", "#stickers", "#progress", "#hl-home", "#hl-stickers", "#color-home", "#jig-home", "#seek-home", "#seek-album", "#town-home", "#hole-home", "#board-home", "#board-night", "#board-who-moon", "#td-home"];
  const PLAY = {
    color: 'location.hash="#color-play";setTimeout(()=>__COLOR.start(ColorData.PAGES[0].id),60)', jig: 'location.hash="#jig-play";setTimeout(()=>__JIG.start(JigData.PUZZLES[0].id),60)',
    seek: 'location.hash="#seek-play";setTimeout(()=>__SEEK.start("park",{fresh:true}),60)', hole: 'location.hash="#hole-play";setTimeout(()=>__HOLE.start("picnic"),60)',
    board: '__BOARD.start("moon","river",false,3)', town: '__TOWN.start("garden",__TOWN.worlds().find((w)=>w.id==="garden").levels[0],{seed:3})' };
  const HANDS = { color: ".cb-ghost", jig: ".jig-ghost > span" };
  const plain = () => p.evaluate(() => {
    const out = [], w = document.createTreeWalker(document.body, 4);
    for (let t; (t = w.nextNode());) {
      const m = t.data.match(/\p{Extended_Pictographic}/gu), e = t.parentElement;
      if (!m || /^(SCRIPT|STYLE)$/.test(e.tagName) || !e.getClientRects().length || e.closest("[data-adult], .reset-stars")) continue;
      let seen = true;
      for (let q = e; q && seen; q = q.parentElement) { const s = getComputedStyle(q); seen = s.visibility !== "hidden" && s.opacity !== "0" && s.color !== "rgba(0, 0, 0, 0)"; }
      if (seen) out.push((e.className || e.tagName) + " " + m.join(""));
    }
    return out;
  });
  // (a picture may still be on its way: ask until nothing plain is there, or it has had long enough)
  const left = async () => { let l; for (let k = 0; k < 25; k++) { l = await plain(); if (!l.length) return ""; await p.waitForTimeout(200); } return l.slice(0, 5).join(", "); };
  const bad = [];
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    for (const h of MENUS) { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(120); const l = await left(); if (l) bad.push((h || "the front door") + ": " + l); }
    for (const [name, go] of Object.entries(PLAY)) {
      await p.evaluate(go);
      if (HANDS[name]) await p.locator(HANDS[name]).waitFor({ state: "attached", timeout: 9000 }); else await p.waitForTimeout(700);
      if (HANDS[name]) assert.equal(await p.evaluate((q) => { const e = document.querySelector(q); return !!(e && e.querySelector(".thing")); }, HANDS[name]), true, name + ": the hand that shows him is a picture");
      const l = await left(); if (l) bad.push(name + ": " + l);
    }
    assert.deepEqual(bad, [], "plain emoji he can see");
  } finally { await c.close(); }
});
