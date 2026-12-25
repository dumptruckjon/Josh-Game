// PWA offline guardrail (Chromium): the site advertises "works offline (great
// for car rides)", so prove it — load once online, drop the network, and assert
// the FULL app boots from the service-worker cache (the front door visible, the
// game registry present, in-world navigation working, AND no "Unexpected token
// '<'" from a script that fell back to index.html). Locks the fix for the ?v=<sha> version-query cache miss: the SW
// precaches unversioned paths while the page requests versioned ones, so the
// offline fallback must be { ignoreSearch: true } (see sw.js + site.test.js).
//
// Against the live site (JOSH_BASE_URL) nobody can pull the plug, so only the last test
// runs there: the real worker, on the real server, in a window of its own.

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

test("offline: boots even when the page asks for another build's addresses — a ?v= the phone does not have resolves via ignoreSearch", async () => {
  if (LIVE) return;
  // The page and the stored scripts can be a build apart (he opens it in the car right
  // after an update). Move every stored script to another build's address, so only the
  // ignoreSearch fallback can serve them. Without it the app is a dead shell here.
  const moved = await page.evaluate(async () => {
    const c = await caches.open((await caches.keys()).find((k) => k !== "josh-pictures"));
    let n = 0;
    for (const r of await c.keys()) if (/\.(js|css)\?v=/.test(r.url)) { const res = await c.match(r); await c.put(r.url.replace(/\?v=.*/, "?v=another"), res); await c.delete(r); n++; }
    return n;
  });
  assert.ok(moved >= 60, "fixture: every script was stored under the address the page asks for it by (" + moved + ")");
  await reloadOfflineAndAssertBoot("another build's addresses");
});

test("in the car the signal is weak, not gone: with a server that never answers, the app still opens from the phone, and a page that does answer is never the old one", async () => {
  if (LIVE) return;
  await page.reload({ waitUntil: "load" }); // an ordinary look first, with a good signal
  await page.waitForTimeout(500);
  const raw = server.listeners("request")[0], held = [];
  const hold = (req, res) => { held.push(res); };
  server.removeListener("request", raw); server.on("request", hold);
  try {
    const t = Date.now();
    await page.evaluate(() => { window.__old = 1; location.hash = "#home"; setTimeout(() => location.reload(), 0); }); // (as he opens it: Playwright's own reload would wait for every script twice)
    await page.waitForFunction(() => !window.__old && window.JoshGames && window.JoshGames.length > 200 && !document.getElementById("screen-home").hidden, null, { timeout: 15000 });
    const took = Date.now() - t;
    assert.ok(held.length >= 4, "fixture: they were asked for and nobody answered (" + held.length + ": a browser keeps six lines open)");
    assert.ok(took > 2500, "fixture: the page was asked for first, and given its three seconds (" + took + "ms)");
    assert.ok(took < 9000, "it opened in " + took + "ms, not a minute");
  } finally {
    held.forEach((r) => r.destroy());
    server.removeListener("request", hold); server.on("request", raw);
  }
  // the page itself comes from the network whenever it answers: an update shows at this look
  try {
    setHijack((req) => (req.url === "/" ? { status: 200, type: "text/html", body: asset("index.html").toString().replace("<body", '<body data-new="1"') } : null));
    await page.reload({ waitUntil: "load" });
    assert.equal(await page.evaluate(() => document.body.dataset.new), "1", "the new page, at once");
  } finally { setHijack(null); await page.evaluate(() => { location.hash = ""; }); await page.reload({ waitUntil: "load" }); }
});

test("offline: every puzzle's picture was stored on the first visit, so a jigsaw he never opened can be built in the car", async () => {
  if (LIVE) return;
  const ids = await page.evaluate(() => JigData.PUZZLES.map((p) => p.id));
  assert.equal(ids.length, 10);
  await page.waitForFunction(async (n) => {
    const c = await caches.open("josh-pictures");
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
    const c = await caches.open("josh-pictures");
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
    const c = await caches.open("josh-pictures");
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

// …and what the shelf holds, by its address; and what the page is SHOWN when it asks (a picture's size says which it is)
const shelf = (u) => page.evaluate(async (q) => { const r = await (await caches.open("josh-pictures")).match(q); return r ? (await r.blob()).size : 0; }, u);
const shown = (u) => page.evaluate(async (q) => { const b = await (await fetch(q)).blob(); try { const i = await createImageBitmap(b); return i.width + "x" + i.height; } catch (e) { return "no picture"; } }, u);
const asset = (f) => fs.readFileSync(path.join(__dirname, "..", f));

test("a picture the phone already has is shown from its own copy at once and nobody is asked for it; and only the picture an address names is ever kept there", async () => {
  if (LIVE) return;
  const bar = await page.evaluate(() => JoshToys.srcOf("tl-bar")), other = asset("assets/toys/piggy.webp"), size = asset("assets/toys/tl-bar.webp").length;
  assert.match(bar, /^assets\/toys\/tl-bar\.webp\?h=[0-9a-f]{12}$/, "a picture's address says what is in it");
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), "fixture: the worker is at work");
  await page.waitForFunction(async (q) => !!(await (await caches.open("josh-pictures")).match(q)), bar);
  assert.equal(await shelf(bar), size);
  const was = await shown(bar);
  // the server never answers: a signal too weak to bring a picture
  let asks = 0; const held = [], raw = server.listeners("request")[0];
  const hold = (req, res) => { if (/tl-bar\.webp|cardback/.test(req.url)) { asks++; held.push(res); } else raw(req, res); };
  server.removeListener("request", raw); server.on("request", hold);
  try {
    assert.equal(await Promise.race([shown(bar), new Promise((ok) => setTimeout(() => ok("still waiting"), 4000))]), was, "with the network stuck, his own copy is on the screen");
    // (a picture the stylesheet wears asks by the build it was written with: the same copy)
    assert.equal(await Promise.race([shown("assets/toys/cardback.webp?v=__BUILD__"), new Promise((ok) => setTimeout(() => ok("still waiting"), 4000))]), await shown(await page.evaluate(() => JoshToys.srcOf("cardback"))), "and so is the stylesheet's");
    await page.waitForTimeout(400);
    assert.equal(asks, 0, "they are the right ones, so nobody is asked");
  } finally {
    held.forEach((r) => r.destroy());
    server.removeListener("request", hold); server.on("request", raw);
  }
  // gone from the phone (it was full, say), and what comes back is not that picture: a hotel's
  // sign-in page, then an old copy from a slow server. Neither may stay.
  const lose = () => page.evaluate(async (q) => { await (await caches.open("josh-pictures")).delete(q); }, bar);
  try {
    for (const [what, answer] of [["a sign-in page", { status: 200, type: "text/html", body: "<html>Sign in</html>" }], ["another picture", { status: 200, type: "image/webp", body: other }], ["an error", { status: 500, type: "image/webp", body: asset("assets/toys/tl-bar.webp") }]]) {
      await lose();
      setHijack((req) => (/tl-bar/.test(req.url) ? answer : null));
      await shown(bar); await page.waitForTimeout(250);
      assert.equal(await shelf(bar), 0, what + " is not kept as this picture");
    }
  } finally { setHijack(null); }
  assert.equal(await shown(bar), was, "asked again, the right one comes");
  await page.waitForFunction(async (q) => !!(await (await caches.open("josh-pictures")).match(q)), bar);
  assert.equal(await shelf(bar), size, "…and stays");
});

test("an update of the app fetches only the pictures that changed: the rest stay on the phone, and the old ones go", async () => {
  if (LIVE) return;
  const crypto = require("node:crypto"), P = require("../scripts/pics.js"), N = Object.keys(P).length;
  await page.waitForFunction(async (n) => (await (await caches.open("josh-pictures")).keys()).length === n, N, { timeout: 20000 });
  // the next build: the drum was drawn again, a picture was added, the piggy bank is gone
  const drum = "assets/toys/drum.webp", fresh = "assets/toys/brand-new.webp", piggy = "assets/toys/piggy.webp";
  const next = { ...P, [drum]: null, [fresh]: null }; delete next[piggy];
  const body = asset("assets/toys/croc.webp"), h = crypto.createHash("sha256").update(body).digest("hex").slice(0, 12);
  next[drum] = next[fresh] = h;
  const asked = [], keys = () => page.evaluate(async () => (await (await caches.open("josh-pictures")).keys()).map((r) => new URL(r.url).pathname.slice(1) + new URL(r.url).search));
  try {
    setHijack((req) => {
      const u = req.url.split("?")[0].slice(1);
      if (/^assets\/(toys|puzzles|poopa)\/|launch/.test(u)) asked.push(u);
      if (u === "sw.js") return { status: 200, type: "text/javascript", body: asset("sw.js").toString().replaceAll("__BUILD__", "next") };
      // (only the next build's worker asks for the next build's list: the browser may be half way through a look of its own at this
      // build, and a server that changes under it makes a worker with this build's name and the next one's pictures)
      if (u === "scripts/pics.js" && /v=next/.test(req.url)) return { status: 200, type: "text/javascript", body: "self.JoshPics = " + JSON.stringify(next) + ";" };
      if (u === drum || u === fresh) return { status: 200, type: "image/webp", body };
      return null;
    });
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); const now = new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true })); await r.update(); await now; });
    await page.waitForFunction(async (n) => (await (await caches.open("josh-pictures")).keys()).length === n, N, { timeout: 20000 });
    assert.deepEqual(asked.sort(), [fresh, drum].sort(), "only what changed is fetched");
    const now = await keys();
    assert.deepEqual(now.filter((k) => /drum|brand-new|piggy/.test(k)).sort(), [fresh + "?h=" + h, drum + "?h=" + h].sort(), "the old drum and the piggy bank are gone, the new ones are here");
    const left = () => page.evaluate(() => caches.keys()).then((k) => k.sort().join());
    for (let k = 0; k < 100 && (await left()) !== "josh-next,josh-pictures"; k++) await page.waitForTimeout(50);
    assert.equal(await left(), "josh-next,josh-pictures", "the last build's scripts are cleared, its pictures are not");
  } finally {
    // …and back to this build, for the tests that follow
    setHijack(null);
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); const now = new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true })); await r.update(); await now; });
    await page.waitForFunction(async (n) => (await (await caches.open("josh-pictures")).keys()).length === n && (await caches.keys()).length === 2, N, { timeout: 20000 });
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

test("the worker does its job on the real server: every picture is stored and is the right one, and the second visit is opened by it", async () => {
  // The one test that lets the LIVE site's worker run (tests/helpers.js keeps it out of
  // every other window there, or each would send for all 25MB of pictures again).
  const own = LIVE ? { browser: await launchBrowser(), baseURL: process.env.JOSH_BASE_URL } : { browser, baseURL };
  const ctx = await own.browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "allow" });
  try {
    const p = await ctx.newPage();
    await p.goto(own.baseURL, { waitUntil: "load" });
    // the worker only takes over once it has put everything away, and a picture is kept
    // only if its bytes match its stamp: so a full shelf is the right picture, every one
    await p.waitForFunction(() => navigator.serviceWorker && !!navigator.serviceWorker.controller, null, { timeout: 240000, polling: 500 });
    const got = await p.evaluate(async () => {
      const all = Object.keys(window.JoshPics), kept = (await (await caches.open("josh-pictures")).keys()).map((r) => new URL(r.url).pathname);
      return { all: all.length, lost: all.filter((f) => !kept.some((k) => k.endsWith("/" + f))) };
    });
    assert.ok(got.all >= 200, `fixture: the app names its pictures (${got.all})`);
    assert.deepEqual(got.lost, [], `${got.lost.length} of ${got.all} pictures were not stored for the car`);
    await p.reload({ waitUntil: "load" });
    const again = await p.evaluate(() => ({ byWorker: performance.getEntriesByType("navigation")[0].workerStart > 0, games: window.JoshGames.length }));
    assert.ok(again.byWorker, "the second visit must be opened by the worker");
    assert.ok(again.games >= 200, `and the whole app must be there (${again.games} games)`);
  } finally { await ctx.close(); if (LIVE) await own.browser.close(); }
});
