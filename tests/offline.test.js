// PWA offline guardrail (Chromium): the site advertises "works offline (great
// for car rides)", so prove it — load once online, drop the network, and assert
// the FULL app boots from the service-worker cache (the front door visible, the
// game registry present, in-world navigation working, AND no "Unexpected token
// '<'" from a script that fell back to index.html). Locks the fix for the ?v=<sha> version-query cache miss: the SW
// precaches unversioned paths while the page requests versioned ones, so the
// offline fallback must be { ignoreSearch: true } (see sw.js + site.test.js).
//
// Skipped against a live URL (JOSH_BASE_URL) — we must not poke a real SW/cache.

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");

const LIVE = !!process.env.JOSH_BASE_URL;

let server, browser, context, page, baseURL, pause, resume, setHijack;
const pageErrors = [];

before(async () => {
  if (LIVE) return;
  ({ server, baseURL, pause, resume, setHijack } = await startServer());
  browser = await launchBrowser();
  context = await browser.newContext();
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(baseURL, { waitUntil: "load" });
  // Wait for the service worker to be active and its precache to settle.
  await page.evaluate(async () => { try { await navigator.serviceWorker.ready; } catch (e) {} });
  await page.waitForFunction(async () => {
    try { const k = await caches.keys(); if (!k.length) return false; const c = await caches.open(k[0]); return (await c.keys()).length >= 10; }
    catch (e) { return false; }
  }, null, { timeout: 15000 }).catch(() => {});
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

async function reloadOfflineAndAssertBoot(label) {
  pageErrors.length = 0;
  // HARD offline (audit): context.setOffline() does NOT gate service-worker
  // fetches — the SW happily reached the local server during an "offline"
  // reload, so this guardrail could pass while offline was actually broken.
  // Pausing the server (close + destroy sockets) makes SW fetches really fail;
  // setOffline stays on as belt-and-suspenders for the navigation request.
  await context.setOffline(true);
  await pause();
  try {
    await page.reload({ waitUntil: "load", timeout: 20000 });
    const visible = await page.locator("#screen-start").waitFor({ state: "visible", timeout: 10000 }).then(() => true).catch(() => false);
    const booted = await page.evaluate(() => Array.isArray(window.JoshGames) && window.JoshGames.length > 0).catch(() => false);
    const syntax = pageErrors.filter((e) => /Unexpected token '<'|SyntaxError/.test(e));
    assert.ok(visible, `${label}: the front-door screen must be visible offline`);
    assert.ok(booted, `${label}: the game registry (window.JoshGames) must load offline — a broken shell means scripts 404'd to the HTML fallback`);
    assert.equal(syntax.length, 0, `${label}: no script may parse as HTML offline (got: ${syntax.join("; ")})`);
    // In-world navigation must work offline too (a car ride is exactly when
    // Josh taps his tile) — hop through the door to his launcher and back.
    await page.evaluate(() => { location.hash = "#home"; });
    const homeVisible = await page.locator("#screen-home").waitFor({ state: "visible", timeout: 5000 }).then(() => true).catch(() => false);
    assert.ok(homeVisible, `${label}: Josh's launcher must open from the front door offline`);
    await page.evaluate(() => { location.hash = ""; });
  } finally {
    await resume();
    await context.setOffline(false);
  }
}

test("offline: the app fully boots from the SW cache after one online visit", async () => {
  if (LIVE) return;
  await reloadOfflineAndAssertBoot("as-cached");
});

test("offline: boots even PRECACHE-ONLY — the ?v= versioned requests resolve via ignoreSearch", async () => {
  if (LIVE) return;
  // Delete every runtime-cached versioned entry, leaving only the unversioned
  // CORE precache. This reproduces a true first-offline-open where the SW never
  // runtime-cached the ?v=<sha> assets; only the ignoreSearch fallback can serve
  // them. Without the fix the app is a dead shell here.
  const deleted = await page.evaluate(async () => {
    const k = await caches.keys(); const c = await caches.open(k[0]); const rs = await c.keys();
    let d = 0; for (const r of rs) { if (/\?v=/.test(r.url)) { await c.delete(r); d++; } }
    return d;
  });
  // (deleted may be 0 if the SW didn't runtime-cache versioned URLs — the point is
  // that only unversioned precache remains, which is the exact scenario we harden.)
  assert.ok(deleted >= 0);
  await reloadOfflineAndAssertBoot("precache-only");
});

test("offline: every puzzle's picture was stored on the first visit, so a jigsaw he never opened can be built in the car", async () => {
  if (LIVE) return;
  const ids = await page.evaluate(() => JigData.PUZZLES.map((p) => p.id));
  assert.equal(ids.length, 10);
  await page.waitForFunction(async (n) => {
    const c = await caches.open((await caches.keys())[0]);
    return (await c.keys()).filter((r) => /assets\/puzzles\//.test(r.url)).length >= n;
  }, ids.length * 2, { timeout: 15000 });
  await context.setOffline(true);
  await pause();
  try {
    await page.reload({ waitUntil: "load" });
    const got = await page.evaluate(async (list) => {
      const out = [];
      for (const id of list) for (const s of ["", "-s"]) {
        const i = new Image();
        out.push(await new Promise((ok) => { i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = "assets/puzzles/" + id + s + ".jpg"; }));
      }
      return out;
    }, ids);
    assert.deepEqual(got, ids.flatMap(() => [1080, 360]), "every picture opens with the plug pulled");
    await page.evaluate(() => { location.hash = "#jig-play"; window.__JIG.start("town"); });
    await page.waitForFunction(() => { const s = window.__JIG.state(); return s && s.ready && s.picture; });
  } finally {
    await resume();
    await context.setOffline(false);
    await page.goto(baseURL, { waitUntil: "load" });
  }
});

test("offline: every toy and scene in his games was stored on the first visit, so Dump Truck looks the same in the car", async () => {
  if (LIVE) return;
  const urls = await page.evaluate(() => Object.keys(JoshToys.SHEETS).concat(JoshToys.PLACES).map((id) => JoshToys.srcOf(id)));
  assert.ok(urls.length >= 9);
  await page.waitForFunction(async (n) => {
    const c = await caches.open((await caches.keys())[0]);
    return (await c.keys()).filter((r) => /assets\/toys\//.test(r.url)).length >= n;
  }, urls.length, { timeout: 20000 });
  await context.setOffline(true);
  await pause();
  try {
    await page.reload({ waitUntil: "load" });
    const lost = await page.evaluate(async (list) => {
      const out = [];
      for (const u of list) { const i = new Image(); await new Promise((ok) => { i.onload = i.onerror = ok; i.src = u; }); if (!i.naturalWidth) out.push(u); }
      return out;
    }, urls);
    assert.deepEqual(lost, [], "every one opens with the plug pulled");
    await page.evaluate(() => { location.hash = "#dump-truck"; });
    await page.waitForFunction(() => document.querySelector("#screen-dump-truck .truck__rig .pic__sheet") && document.querySelector("#screen-dump-truck .place__pic"));
  } finally {
    await resume();
    await context.setOffline(false);
    await page.goto(baseURL, { waitUntil: "load" });
  }
});

test("offline: Poopa opens and plays in the car though he never opened it at home — his drawings were stored on the first visit", async () => {
  if (LIVE) return;
  await page.waitForFunction(async () => {
    const c = await caches.open((await caches.keys())[0]);
    return (await c.keys()).filter((r) => /assets\/poopa\//.test(r.url)).length >= 3;
  }, null, { timeout: 15000 });
  await context.setOffline(true);
  await pause();
  try {
    await page.reload({ waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector("#start-poopa .poopa-door__title")); // his door wears his own drawing
    await page.evaluate(() => { location.hash = "#poopa-home"; });
    await page.waitForFunction(() => window.PoopaRender.isReady());
    assert.deepEqual(await page.evaluate(() => ["poopa", "title", "tVERY", "cJOSH", "boom", "tooth"].filter((k) => !window.PoopaRender.has(k))), [], "every sheet of his drawings opened with the plug pulled");
    await page.evaluate(() => { location.hash = "#poopa-play"; });
    await page.waitForFunction(() => window.__POOPA.state());
    const ate = await page.evaluate(() => {
      const P = window.__POOPA, L = window.PoopaLogic;
      for (let i = 0; i < 1200 && P.state().eaten < 2; i++) { const s = P.state(), a = L.advice(s), j = s.J.find((q) => q.id === a.id); P.run(1, j ? { x: j.x, y: j.y } : null); }
      return P.state().eaten;
    });
    assert.ok(ate >= 2, "and he can eat (" + ate + ")");
  } finally {
    await resume();
    await context.setOffline(false);
    await page.goto(baseURL, { waitUntil: "load" });
  }
});

test("a picture the phone already has is shown from its own copy, never kept waiting for the network; a newer one is stored behind it for next time; another build's address goes to the network", async () => {
  if (LIVE) return;
  const T = (id) => page.evaluate((k) => JoshToys.srcOf(k), id);
  // what the page is SHOWN when it asks for this address (its size says which picture)
  const shown = (u) => page.evaluate(async (q) => { const b = await (await fetch(q)).blob(); const i = await createImageBitmap(b); return i.width + "x" + i.height; }, u);
  const stored = (u) => page.evaluate(async (q) => { const c = await caches.open((await caches.keys())[0]), r = await c.match(q); return r ? (await r.blob()).size : 0; }, u);
  const bar = await T("tl-bar"), plain = bar.split("?")[0], other = fs.readFileSync(path.join(__dirname, "..", "assets/toys/piggy.webp"));
  assert.match(bar, /^assets\/toys\/tl-bar\.webp\?v=.+/, "a picture's address carries the build");
  await page.waitForFunction(async (q) => !!(await (await caches.open((await caches.keys())[0])).match(q)), plain);
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), "fixture: the worker is at work");
  const was = await shown(bar), size = await stored(plain);
  let asks = 0;
  // the server never answers: a signal too weak to bring a picture
  const held = [];
  const raw = server.listeners("request")[0];
  const hold = (req, res) => { if (/tl-bar\.webp/.test(req.url)) { asks++; held.push(res); } else raw(req, res); };
  server.removeListener("request", raw); server.on("request", hold);
  try {
    assert.equal(await Promise.race([shown(bar), new Promise((ok) => setTimeout(() => ok("still waiting"), 4000))]), was, "with the network stuck, his own copy is on the screen");
    for (let k = 0; k < 40 && !asks; k++) await page.waitForTimeout(50);
    assert.equal(asks, 1, "and the server is asked behind it");
  } finally {
    held.forEach((r) => r.destroy());
    server.removeListener("request", hold); server.on("request", raw);
  }
  try {
    // a sign-in page instead of the picture is never stored over it
    setHijack((req) => (/tl-bar/.test(req.url) ? { status: 200, type: "text/html", body: "<html>Sign in</html>" } : null));
    assert.equal(await shown(bar), was); await page.waitForTimeout(300);
    assert.equal(await stored(plain), size, "a hotel's sign-in page is not a picture");
    // the server has a newer one: this look is his own copy, the next is the new one
    setHijack((req) => (/tl-bar/.test(req.url) ? { status: 200, type: "image/webp", body: other } : null));
    assert.equal(await shown(bar), was, "at once, from the phone");
    await page.waitForFunction(async ([q, n]) => (await (await (await caches.open((await caches.keys())[0])).match(q)).blob()).size === n, [plain, other.length]);
    assert.notEqual(await shown(bar), was, "and the new one the next time");
    // the page of a newer build, while the old worker is still here
    setHijack((req) => (/drum\.webp\?v=next/.test(req.url) ? { status: 200, type: "image/webp", body: other } : null));
    const drum = (await T("drum")).split("?")[0];
    const drumWas = await shown(await T("drum"));
    assert.notEqual(await shown(drum + "?v=next"), drumWas, "another build's picture comes from the network, never this build's copy");
  } finally {
    setHijack(null);
    await shown(bar); // the right one goes back behind this look
    await page.waitForFunction(async ([q, n]) => (await (await (await caches.open((await caches.keys())[0])).match(q)).blob()).size === n, [plain, size]);
  }
});

test("offline: a captive portal cannot poison the runtime cache (audit guardrail)", async () => {
  if (LIVE) return;
  // A hotel/plane captive portal answers 200 text/html for EVERY URL. Without
  // the res.ok/content-type gate in sw.js, that HTML body would be runtime-cached
  // over a script entry and — offline — the exact-match poisoned entry beats the
  // healthy precache: the app boots as a dead shell ("Unexpected token '<'").
  const PORTAL = "<html><body>Please sign in to Sky-Fi</body></html>";
  setHijack((req) => (/scripts\/effects\.js/.test(req.url) ? { status: 200, type: "text/html", body: PORTAL } : null));
  await page.reload({ waitUntil: "load", timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(400); // let the SW's runtime cache.put settle
  setHijack(null);
  pageErrors.length = 0;
  await reloadOfflineAndAssertBoot("post-portal");
  const effectsAlive = await page.evaluate(() => !!(window.JoshEffects && window.JoshEffects.confetti)).catch(() => false);
  assert.ok(effectsAlive, "post-portal: effects.js must load from the healthy cache, not the portal HTML");
});

test("offline: every shipped PAGE serves ITSELF, not the index.html fallback", async () => {
  if (LIVE) return;
  // The site advertises "works offline (great for car rides)", and the 🃏 Word
  // Cards button is a real navigation to a SECOND page. Its precache entry was
  // a STRUCTURAL claim only — site.test.js proves "./wordcards.html" is in CORE
  // and nothing had ever driven the page with the plug pulled. That is the
  // standing pairing: a scan proves a call site exists, only driving it proves
  // the call does anything.
  //
  // The failure this catches is SILENT, which is what makes it worth a test.
  // The SW falls back to index.html for NAVIGATIONS, so a page missing from the
  // precache does not 404 offline — it serves Josh's launcher under the game's
  // own URL. No error, no blank screen, just the wrong page, on a car ride.
  //
  // Derived from the repo's own pages so a third one inherits it, and the
  // assertion is each page's OWN <title> read from disk rather than a literal.
  const root = path.join(__dirname, "..");
  const titleOf = (f) => (fs.readFileSync(path.join(root, f), "utf8").match(/<title[^>]*>([^<]*)<\/title>/) || [])[1];
  const pages = fs.readdirSync(root).filter((f) => /\.html$/.test(f) && f !== "index.html").sort();
  assert.ok(pages.length >= 1, `no secondary pages found — this test is vacuous (saw ${pages.join(", ")})`);
  const shell = titleOf("index.html");

  await context.setOffline(true);
  await pause();                       // HARD offline — setOffline does not gate SW fetches
  try {
    for (const f of pages) {
      pageErrors.length = 0;
      const want = titleOf(f);
      assert.ok(want && want !== shell, `${f}: needs its own <title> for this check to mean anything`);
      // NOTE the trailing-slash trim: baseURL ends in "/", and "//wordcards.html"
      // is a DIFFERENT path from the precached one — it misses the cache, falls
      // back to index.html, and reports the exact defect this test hunts. The
      // false failure looked identical to the real one, which is why it is
      // written down here rather than silently fixed.
      const url = baseURL.replace(/\/$/, "") + "/" + f;
      await page.goto(url, { waitUntil: "load", timeout: 20000 });
      const got = await page.evaluate(() => ({
        title: document.title,
        shell: !!document.getElementById("screen-start"),
        path: location.pathname,
      }));
      assert.equal(got.path, "/" + f, `${f}: probe asked for the wrong path (${got.path})`);
      assert.equal(got.title, want,
        `${f}: offline it served "${got.title}" instead of itself — a page missing from the SW precache falls back to index.html for a NAVIGATION, so the button silently opens the wrong screen`);
      assert.ok(!got.shell, `${f}: offline it served Josh's launcher shell under the game's own URL`);
      const syntax = pageErrors.filter((e) => /Unexpected token '<'|SyntaxError/.test(e));
      assert.equal(syntax.length, 0, `${f}: offline script errors: ${syntax.join("; ")}`);
    }
  } finally {
    await resume();
    await context.setOffline(false);
    await page.goto(baseURL, { waitUntil: "load", timeout: 20000 }).catch(() => {});
  }
});

test("every shipped page names its own icon, so a browser never asks the server for a /favicon.ico that does not exist", () => {
  // Word Cards had no <link rel="icon">, so every open of it logged a 404 for
  // /favicon.ico (a quota probe surfaced it). Derived over the repo's pages.
  const fs = require("fs"), path = require("path");
  const root = path.join(__dirname, "..");
  const pages = fs.readdirSync(root).filter((f) => f.endsWith(".html"));
  assert.ok(pages.length >= 2, "fixture: the pages were found");
  for (const f of pages) {
    const html = fs.readFileSync(path.join(root, f), "utf8");
    assert.match(html, /<link rel="icon" href="[^"]+"/, `${f} has no <link rel="icon">`);
    assert.match(html, /<link rel="apple-touch-icon" href="assets\/apple-touch-icon\.png"/, `${f} has no apple-touch-icon`);
  }
});
