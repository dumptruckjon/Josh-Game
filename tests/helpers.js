// Shared helpers for the Playwright browser tests: locate a browser binary and
// serve the site (locally, or point at a live URL via JOSH_BASE_URL).

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright");

const ROOT = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp",
};

// Prefer the browser Playwright expects; otherwise scan the preinstalled dir.
function findExecutable(prefix) {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || "/opt/pw-browsers";
  if (!fs.existsSync(base)) return null;
  for (const dir of fs.readdirSync(base)) {
    if (!new RegExp(`^${prefix}`).test(dir)) continue;
    for (const rel of [
      "chrome-linux/chrome", "chrome-linux64/chrome", "chrome-linux/headless_shell",
      "pw_run.sh", "minibrowser-gtk/MiniBrowser",
    ]) {
      const cand = path.join(base, dir, rel);
      if (fs.existsSync(cand)) return cand;
    }
  }
  return null;
}

function findChromium() {
  try {
    const p = chromium.executablePath();
    if (p && fs.existsSync(p)) return p;
  } catch (_) { /* ignore */ }
  return findExecutable("chromium");
}

// Is a real WebKit (Safari engine) browser available to launch?
function webkitAvailable() {
  try {
    const p = webkit.executablePath();
    return !!(p && fs.existsSync(p));
  } catch (_) {
    return false;
  }
}

// Start a local static server — UNLESS JOSH_BASE_URL is set, in which case tests
// run against that live URL and no server is started.
async function startServer(root = ROOT) {
  if (process.env.JOSH_BASE_URL) {
    return { server: null, baseURL: process.env.JOSH_BASE_URL };
  }
  // Optional per-test request hijack (e.g. simulate a captive portal answering
  // 200 text/html for a script URL). setHijack(fn) — fn(req) returns
  // {status, type, body} to override, or falsy to serve normally.
  let hijack = null;
  const server = http.createServer((req, res) => {
    if (hijack) {
      const h = hijack(req);
      if (h) {
        res.statusCode = h.status || 200;
        res.setHeader("Content-Type", h.type || "text/html");
        return res.end(h.body || "");
      }
    }
    let urlPath = decodeURIComponent(req.url.split("?")[0]);
    if (urlPath === "/") urlPath = "/index.html";
    const file = path.join(root, urlPath);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404;
      return res.end("not found");
    }
    res.setHeader("Content-Type", MIME[path.extname(file)] || "application/octet-stream");
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  // HARD-offline support (audit: Playwright's setOffline does NOT gate
  // service-worker fetches — 25 SW requests reached this server during an
  // "offline" reload, so an offline test could pass while offline was broken).
  // pause() closes the listener AND destroys live sockets so every request —
  // including the SW's — really fails; resume() re-listens on the same port.
  const sockets = new Set();
  server.on("connection", (s) => { sockets.add(s); s.on("close", () => sockets.delete(s)); });
  const pause = () => new Promise((r) => { server.close(() => r()); for (const s of sockets) s.destroy(); });
  const resume = () => new Promise((r) => server.listen(port, r));
  const setHijack = (fn) => { hijack = fn; };
  return { server, baseURL: `http://localhost:${port}/`, pause, resume, setHijack };
}

// A page navigation is the ONE place these tests touch a network they do not
// control. Against a local server that is in-process and reliable; against the
// LIVE site (JOSH_BASE_URL, the verify-live job) it is a CDN, and a CDN resets
// sockets. Run #365 died on
//   "page.goto: Peer failed to perform TLS handshake: Connection reset by peer"
// in the two heaviest live tests — the ones that walk 240 games at two viewports,
// so they make hundreds of navigations and are the first to be hit. `test` and
// `deploy` had both passed, so the site was live and correct and the red said
// otherwise.
//   That erodes what a red verify-live MEANS, which is the same argument the
// bounded `playwright install` retry was built on: a transient becomes a retry, a
// real failure stays a fast, visible red. Every attempt is announced, so a retry
// is never silent, and the error is re-thrown unchanged once the attempts are
// spent — a site that is genuinely down still fails, and fails saying why.
const NAV_ATTEMPTS = 3;
// Only transport-level failures are retried. An assertion, a page error, a 404
// or a timeout waiting for content is a REAL failure and must not be masked —
// retrying those would turn this from a flake filter into a bug filter.
const TRANSIENT = /TLS handshake|Connection reset|ECONNRESET|ECONNREFUSED|EPIPE|socket hang up|net::ERR_(CONNECTION|NETWORK|SOCKET|EMPTY_RESPONSE)|WebKit encountered an internal error/i;

// A navigation can SUCCEED and still leave the page half-built: `goto` resolves
// on `load`, and a `<script defer>` whose fetch failed fires no error anybody is
// listening for, so the page boots with that file's globals simply absent. That
// is not hypothetical — a live run went red on FIVE assertions about 华丽's
// world, all of them saying she had 20 games instead of 40, because
// `games-hl-a.js` (exactly one of her two files) never arrived from the CDN
// edge. Nothing in the failure named a script; the deploy's own pre-flight had
// already fetched every versioned asset and got 200 for each, seconds earlier,
// from a different connection.
//
// Which SCRIPTS: derived from the page, never a list — the same reason the
// precache scan reads `<script src>` out of index.html rather than naming files.
// And whether each one RAN is asked of the script itself: the browser tells every
// <script> "load" when its file has come and been run, and "error" when it has not.
// (retryNavigation puts the listener on every page before the page's own first line.)
//
// It used to be guessed from the file's SIZE in Resource Timing, and that was wrong
// twice on a site that was fine. When the browser asks "has this changed?" and the
// server says no (304), the script runs from the browser's own copy and its size is 0:
// 46 reds in run #652. That one answer was let off — and the browser's copy went on
// saying 0 every time the page was loaded again after it, with no 304 in sight: 14 reds
// in run #653. A size was never the question. Ask the thing you mean.
const noteWhatRan = () => {
  const ran = window.__ran = new Set();
  // a page with its scripts switched OFF (a test looks at what is there before any has run)
  // calls nobody, not even this: `listening` says that somebody could have told us
  document.addEventListener("DOMContentLoaded", () => { ran.listening = true; });
  document.addEventListener("load", (e) => { if (e.target && e.target.tagName === "SCRIPT" && e.target.src) ran.add(e.target.src); }, true);
};
async function missingScripts(page) {
  try {
    return await page.evaluate(() => {
      // no listener on this page, one that nobody calls, or a page still being read: there
      // is nothing to say (yet)
      if (!window.__ran || !window.__ran.listening) return [];
      return [...document.querySelectorAll("script[src]")].map((el) => new URL(el.getAttribute("src"), location.href))
        .filter((u) => u.origin === location.origin && !window.__ran.has(u.href)) // (another site's script is not ours to police)
        .map((u) => u.pathname + u.search);
    });
  } catch (_) {
    return [];   // no page to ask (a closed context) is not a missing script
  }
}

// …and WHY it did not come decides what to do about it: a busy server is waited out,
// one lost file is simply asked for again. (Run #647's live check went red on one map
// game that never opened, and the log could not say why.) So the page's own traffic is
// watched as well: a script or a stylesheet the page asks for whose last answer was an
// error, or nothing at all, or that broke off half way, is a file that did not arrive.
function watchFiles(page) {
  if (typeof page.on !== "function" || page.__lost) return; // (a fake page has no traffic)
  const lost = page.__lost = new Map(), errs = page.__errs = [];
  const ours = (r) => /^(script|stylesheet)$/.test(r.resourceType());
  page.on("response", (res) => {
    const r = res.request();
    if (!ours(r)) return;
    if (res.status() >= 400) lost.set(r.url(), "answered " + res.status());
    else if (res.status() === 200 && res.headers()["content-length"] === "0") lost.set(r.url(), "came with nothing in it");
    else lost.delete(r.url());
  });
  page.on("requestfailed", (r) => { if (ours(r) && !/^answered/.test(lost.get(r.url()) || "")) lost.set(r.url(), (r.failure() || {}).errorText || "broke off"); });
  page.on("pageerror", (e) => { errs.push(String((e && e.message) || e).split("\n")[0]); if (errs.length > 3) errs.shift(); });
}
async function refusedFiles(page) {
  if (!page.__lost || !page.__lost.size) return [];
  const asks = await page.evaluate(() => [...document.querySelectorAll('script[src], link[rel~="stylesheet"]')].map((e) => e.src || e.href)
    .filter((u) => u.startsWith(location.origin))).catch(() => []);
  return asks.filter((u) => page.__lost.has(u)).map((u) => `${new URL(u).pathname} (${page.__lost.get(u)})`);
}

// Files changed on their way to the page (his phone's safe area written into the CSS, another
// build's stamp). A page may be closed while one is still on its way: then there is nobody left to
// give it to, and Playwright says "Response has been disposed". One suite knew that and its sibling
// did not, so every test passed and the file went red (2026-12). The ONE way to do it; site.test.js
// lets no test fetch a routed file by itself.
const CUT = /ECONNRESET|ECONNREFUSED|EPIPE|socket hang up/;
function rewriteServed(ctx, which, change) {
  return ctx.route(which, async (route) => {
    try {
      // (a connection cut on the way is asked once more, as the page's own would be; cut again, the page is told so)
      const res = await route.fetch().catch((e) => { if (!CUT.test(String(e))) throw e; return route.fetch(); });
      await route.fulfill({ response: res, body: change(await res.text(), route.request().url()) });
    } catch (e) {
      if (CUT.test(String(e))) return route.abort("connectionreset").catch(() => {});
      if (!/disposed|closed/i.test(String(e))) throw e;
    }
  });
}

// A wait that runs out says what it was waiting FOR. What decides the next hour is what
// the page was SHOWING instead, so every wait that times out adds it.
async function whatItShows(page) {
  const late = new Promise((ok) => setTimeout(ok, 3000, null));
  const see = page.evaluate(() => ({
    at: location.pathname + location.hash, state: document.readyState, games: (window.JoshGames || []).length,
    screens: [...document.querySelectorAll(".screen")].filter((s) => !s.hidden && s.getClientRects().length).map((s) => s.id),
  })).catch(() => null);
  const it = await Promise.race([see, late]);
  const lost = [...(page.__lost || [])].map(([u, why]) => `${u.split("/").pop()} ${why}`);
  return (it ? `the page was at ${it.at} (${it.state}), showing ${it.screens.join(", ") || "no screen"}, with ${it.games} games` : "the page did not answer")
    + (lost.length ? `; files that did not arrive: ${lost.join(", ")}` : "") + ((page.__errs || []).length ? `; errors on the page: ${page.__errs.join(" | ")}` : "");
}
function sayWhatItShows(page, name, on) {
  on = on || page;
  const real = on[name].bind(on);
  on[name] = async (...args) => {
    try { return await real(...args); } catch (e) {
      if (e && e.name === "TimeoutError") e.message += `\n  (${await whatItShows(page)})`;
      throw e;
    }
  };
}

// A RELOAD is a navigation too, and it was the hole: this guard wrapped only
// `page.goto`, so a live run (#617) went red on 88 tests in one file — tests
// 1-90 passed, then the Moon Call test called `page.reload()`, one script did
// not arrive from the CDN, and every later test on that shared page found
// `__BOARD` and `JoshAudio` undefined. One navigation's flake became 88 reds
// that named no script. So `goto` and `reload` share ONE guarded loop: two
// copies of a retry are how one of them goes stale.
//
// And a server that says "too many requests" (or is on its knees) is not one lost file: it
// says so to EVERYTHING for minutes. In run #648 that was 18 reds in a row, each of them a
// page with no scripts on it. Trying again one second later only asks once more; so those
// answers are waited out, longer each time, and then it is red and says so.
const busy = { waits: [5, 15, 30, 60, 90] }; // seconds
const BUSY = /answered (429|5\d\d)/;
function guardNav(page, name, real) {
  return async function (...args) {
    const what = name === "reload" ? "reload of " + (page.url ? page.url() : "the page") : String(args[0]);
    let last, quick = 0, slow = 0;
    for (;;) {
      let full = false;
      try {
        const res = await real(...args);
        // …and then the same question one layer down. A script that fetched
        // NOTHING is the transport shape, so it is retried exactly like a
        // connection that never opened — and a script genuinely missing from
        // the build fails every attempt and is then named, which is strictly
        // better than the five downstream assertions it used to produce.
        const refused = await refusedFiles(page), st = res && typeof res.status === "function" ? res.status() : 0;
        if (st === 429 || st >= 500) refused.push(`the page itself (answered ${st})`);
        const gone = (await missingScripts(page)).filter((f) => !refused.some((r) => r.startsWith(f.split("?")[0] + " "))).concat(refused);
        if (!gone.length) return res;
        full = gone.some((g) => BUSY.test(g));
        last = new Error(`the page loaded but these scripts did not run: ${gone.join(", ")}`);
        if (full ? slow >= busy.waits.length : ++quick >= NAV_ATTEMPTS) break;
        console.warn(`  ⚠️  ${what} booted without ${gone.join(", ")} — ` +
          (full ? `the server is busy: waiting ${busy.waits[slow]}s, then again` : `attempt ${quick} of ${NAV_ATTEMPTS}, retrying`));
      } catch (err) {
        last = err;
        if (err && err.name === "TimeoutError" && page.__open) err.message += `\n  (still waiting for: ${[...page.__open].slice(0, 8).map((r) => r.url()).join(", ") || "nothing"})`;
        if (!TRANSIENT.test(String(err && err.message))) throw err;   // a real failure, unmasked
        if (++quick >= NAV_ATTEMPTS) break;
        console.warn(`  ⚠️  ${what} failed (${String(err.message).split("\n")[0]}) — ` +
          `attempt ${quick} of ${NAV_ATTEMPTS}, retrying`);
        await new Promise((r) => setTimeout(r, 1000 * quick));
        continue;
      }
      await new Promise((r) => setTimeout(r, 1000 * (full ? busy.waits[slow++] : quick)));
      // Going to an address the page is already at, #and all, loads nothing: leave first,
      // or the next tries only look at the same half-built page again.
      if (name === "goto" && page.url) await real("about:blank");
    }
    throw last;
  };
}

// A page can DIE: Safari's page process ran out of memory in run #641, nothing
// ever answered again, and the whole suite sat still until somebody stopped it.
// A dead page ends its test file at once, saying which page it was; it can only
// get worse from there, because the file's later tests share that page.
const crash = { end(why) { process.stderr.write(why + "\n", () => process.exit(1)); } };
function watchCrash(page) {
  if (typeof page.on !== "function" || page.__watched) return; // (browser.newPage goes through newContext: once is enough)
  page.__watched = true;
  // …and what it has asked for and not been given: a page that never finishes loading says what
  // it is still waiting for, not only that thirty seconds went by.
  const open = page.__open = new Set();
  page.on("request", (r) => open.add(r)); page.on("requestfinished", (r) => open.delete(r)); page.on("requestfailed", (r) => open.delete(r));
  page.on("crash", () => crash.end("THE PAGE DIED (its browser process was killed, most often out of memory) at " + (page.url ? page.url() : "?")));
}

async function retryNavigation(page) {
  watchCrash(page);
  if (typeof page.addInitScript === "function") await page.addInitScript(noteWhatRan); // (a fake page has none)
  watchFiles(page);
  for (const wait of ["waitForSelector", "waitForFunction", "click"]) if (typeof page[wait] === "function") sayWhatItShows(page, wait);
  if (typeof page.locator === "function") { const find = page.locator.bind(page); page.locator = (...a) => { const l = find(...a); sayWhatItShows(page, "waitFor", l); return l; }; }
  page.goto = guardNav(page, "goto", page.goto.bind(page));
  if (typeof page.reload === "function") page.reload = guardNav(page, "reload", page.reload.bind(page));
  return page;
}

// Wrap the BROWSER, not the call sites: there are 14 `page.goto`s across four
// files and six places that build a page, so a per-call-site helper is a list
// someone forgets to join. A page made from a wrapped browser inherits the retry
// however it was made.
function withNavRetries(browser) {
  if (!browser || browser.__navRetries) return browser;
  browser.__navRetries = true;
  // Every new window on the LIVE site is a new phone: its service worker sends for all the
  // pictures the app keeps for the car (25MB), hundreds of windows a run, from a server
  // that is not ours, while the next page is asking it for its scripts. So on the live
  // site a window has no worker unless its test asks for one; offline.test.js proves the
  // live worker (every picture stored, a second visit opened by it) in a window of its own.
  // In the tests' Safari too: opening a page again that a worker answers for ends, now and then, in
  // "WebKit encountered an internal error" or in nothing at all (two practice runs of 2026-12-30).
  const noWorker = () => process.env.JOSH_BASE_URL || (browser.browserType && browser.browserType().name() === "webkit");
  const asked = (o) => (noWorker() && !(o && "serviceWorkers" in o) ? { ...o, serviceWorkers: "block" } : o);
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (o) => retryNavigation(await newPage(asked(o)));
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (o) => {
    const ctx = await newContext(asked(o));
    const ctxNewPage = ctx.newPage.bind(ctx);
    ctx.newPage = async (...b) => retryNavigation(await ctxNewPage(...b));
    return ctx;
  };
  return browser;
}

// JOSH_ENGINE=webkit runs every world's own suite in Safari's engine, the one on his phone
// (rehearsal.yml, "in Safari"): until 2026-12 only mobile.test.js had ever used it.
const SAFARI = process.env.JOSH_ENGINE === "webkit";
async function launchBrowser() {
  if (SAFARI) return withNavRetries(await webkit.launch());
  const executablePath = findChromium();
  return withNavRetries(await chromium.launch({
    args: ["--no-sandbox", "--use-gl=swiftshader"],
    ...(executablePath ? { executablePath } : {}),
  }));
}

// A finger that goes down, moves and comes up. Chromium has a door for it (CDP); Safari's
// engine has none, so there the first finger is the mouse, which the page hears as a real
// pointer, and a second one is told to the page.
async function fingers(context, page) {
  if (!SAFARI && process.env.JOSH_FINGERS !== "mouse") return context.newCDPSession(page);
  const touch = () => Object.defineProperty(PointerEvent.prototype, "pointerType", { configurable: true, get: () => "touch" });
  await page.addInitScript(touch); await page.evaluate(touch);
  let down = null;
  const second = new Map(); // id -> where it is
  const tell = (type, p) => page.evaluate(([type, p]) => {
    const at = document.elementFromPoint(p.x, p.y) || document.body;
    const e = (window.__second = window.__second || {}), on = type === "pointerdown" ? (e[p.id] = at) : e[p.id] || at;
    on.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 100 + p.id, pointerType: "touch", isPrimary: false, clientX: p.x, clientY: p.y, buttons: type === "pointerup" ? 0 : 1 }));
  }, [type, p]);
  return {
    async send(name, { type, touchPoints } = {}) {
      if (name !== "Input.dispatchTouchEvent") return; // (only Chromium can be slowed down)
      const pts = (touchPoints || []).map((p, k) => ({ x: p.x, y: p.y, id: p.id == null ? k : p.id }));
      for (const [id, p] of second) if (!pts.some((q) => q.id === id)) { second.delete(id); await tell("pointerup", p); }
      if (down != null && !pts.some((q) => q.id === down)) {
        down = null;
        if (type === "touchCancel") await page.evaluate(() => window.__first.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, isPrimary: true, pointerId: window.__firstId })));
        await page.mouse.up();
      }
      for (const p of pts) {
        if (p.id === down) await page.mouse.move(p.x, p.y);
        else if (second.has(p.id)) { second.set(p.id, p); await tell("pointermove", p); }
        else if (down == null) {
          down = p.id;
          await page.mouse.move(p.x, p.y);
          await page.evaluate(() => window.addEventListener("pointerdown", (e) => { window.__first = e.target; window.__firstId = e.pointerId; }, { capture: true, once: true }));
          await page.mouse.down();
        }
        else { second.set(p.id, p); await tell("pointerdown", p); }
      }
    },
    async detach() {},
  };
}

// For mobile tests: real WebKit (Safari engine) when installed, else Chromium.
async function launchMobileBrowser() {
  if (webkitAvailable()) {
    return { browser: withNavRetries(await webkit.launch()), engine: "webkit" };
  }
  const executablePath = findChromium();
  return {
    browser: withNavRetries(await chromium.launch({
      args: ["--no-sandbox", "--use-gl=swiftshader"],
      ...(executablePath ? { executablePath } : {}),
    })),
    engine: "chromium",
  };
}

// Read the pixels of a Playwright screenshot. A test that asks "what does the
// player SEE?" has to read the painted image, because a computed-style metric
// cannot always answer it — a translucent fill over a gradient has no single
// colour, and scoring it against the gradient's stops can straddle the very bar
// being judged. Deliberately minimal: 8-bit RGB/RGBA, non-interlaced, which is
// what every Chromium and WebKit screenshot is; anything else THROWS rather than
// returning numbers, so an unsupported image can never read as a measurement.
// Returns { w, h, px(x, y) -> [r, g, b] }.
function decodePng(buf) {
  const zlib = require("node:zlib");
  const SIG = "89504e470d0a1a0a";
  if (buf.toString("hex", 0, 8) !== SIG) throw new Error("decodePng: not a PNG");
  let p = 8, w = 0, h = 0, ct = -1;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString("ascii", p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9];
      if (data[8] !== 8 || data[12] !== 0) throw new Error("decodePng: only 8-bit, non-interlaced");
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    p += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0;
  if (!bpp) throw new Error("decodePng: unsupported colour type " + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0;
      const b = y ? out[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0;
      let v = raw[row + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (f !== 0) throw new Error("decodePng: bad filter " + f);
      out[y * stride + x] = v & 255;
    }
  }
  return {
    w, h,
    px: (x, y) => { const i = (y * w + x) * bpp; return [out[i], out[i + 1], out[i + 2]]; },
  };
}

// 🎲 Game Night's MID-TURN states: the boards whose buttons and text appear only
// once a turn is under way (the card he covers, the snowman he builds, the doors
// he shuts, the hand he answers from, a held flower). Each drive takes the pure
// engine from a fresh game to that state, so no die has to land; mobile.test.js
// audits their layout and e2e.test.js their contrast — ONE list, so the two
// cannot drift.
const BOARD_MIDTURN = [
  ["bingo", (L, st) => { for (let g = 0; g < 80 && !(st.phase === "cover" && st.turn === 0); g++) { if (st.turn !== 0) L.autoTurn(st); else L.roll(st); } return st.phase === "cover" && st.turn === 0; }],
  ["snowman", (L, st) => { for (let g = 0; g < 80 && !(st.phase === "build" && st.turn === 0); g++) { if (st.turn !== 0) L.autoTurn(st); else L.roll(st); } return st.phase === "build" && st.turn === 0; }],
  ["doors", (L, st) => { for (let g = 0; g < 40 && st.phase === "roll"; g++) L.roll(st); return st.phase === "shut"; }],
  ["doors9", (L, st) => { for (let g = 0; g < 40 && st.phase === "roll"; g++) L.roll(st); return st.phase === "shut"; }],
  ["gofish", (L, st) => { L.askFish(st, 0); return st.phase === "answer" && st.seats[1 - st.turn].cpu !== true; }],
  ["honeyten", (L, st) => { L.tenPick(st, st.flowers.findIndex((n) => n)); return st.held != null; }],
  ["honey20", (L, st) => { L.tenPick(st, st.flowers.findIndex((n) => n)); return st.held != null; }],
  ["dicerun", (L, st) => { L.rollMatch(st); return st.phase === "keep"; }],
  // ➕ two dice over the card while he covers; 🔭 three numbers to call
  ["sums", (L, st) => { for (let g = 0; g < 80 && !(st.phase === "cover" && st.turn === 0); g++) { if (st.turn !== 0) L.autoTurn(st); else L.roll(st); } return st.phase === "cover" && st.turn === 0; }],
  // 🔺 a card of shapes, covering: the shapes are what he taps
  ["shapes", (L, st) => { for (let g = 0; g < 80 && !(st.phase === "cover" && st.turn === 0); g++) { if (st.turn !== 0) L.autoTurn(st); else L.roll(st); } return st.phase === "cover" && st.turn === 0; }],
  ["rainbow2", (L, st) => { for (let g = 0; g < 40 && !(st.phase === "twocards" && st.turn === 0); g++) { if (st.turn !== 0) L.autoTurn(st); else L.drawCard(st); } return st.phase === "twocards" && st.turn === 0; }],
  ["call", (L, st) => { for (let g = 0; g < 80 && !(st.phase === "call" && st.turn === 0); g++) { if (st.turn !== 0 || st.phase === "hop") L.autoTurn(st); else L.roll(st); } return st.phase === "call" && st.turn === 0; }],
];

// For a walk that plays EVERY game to its end: the beat that holds an answered
// board up for the child to see is shortened (framework.js `pace`), or the walk
// spends minutes looking at answers. Anything about the beat itself uses a
// context without this.
const fastRounds = (context, pace = 0.03) => context.addInitScript((k) => {
  let F;
  Object.defineProperty(window, "JoshFramework", { configurable: true, get: () => F, set(v) { v.pace = k; F = v; } });
}, pace);

module.exports = {
  fastRounds,
  findChromium, webkitAvailable, startServer, launchBrowser, launchMobileBrowser, SAFARI, fingers, ROOT,
  missingScripts, refusedFiles,
  withNavRetries, NAV_ATTEMPTS, TRANSIENT, busy, crash,
  decodePng, rewriteServed,
  BOARD_MIDTURN,
};
