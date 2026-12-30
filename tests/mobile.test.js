// Mobile / iOS Safari checks. Real WebKit (Safari's engine) in CI, Chromium
// iPhone-emulation locally. Validates responsive layout AND the kid tap rules on
// the home launcher AND every game screen: no horizontal overflow at 390 & 320,
// every visible tap target >= 75px, and no overlapping/too-close targets.
//
// Set JOSH_BASE_URL to run against the LIVE deployed site (CI verify-live).

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchMobileBrowser, BOARD_MIDTURN, fastRounds, rewriteServed } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");
const BOARD_DATA = require("../scripts/board-data.js");
const DATA_BOXES = BOARD_DATA.BOXES.length;
// Every box on the shelf, each with someone to play it (a friend in the iPad,
// or a person here, in turn). DERIVED: a hand-typed list of boxes is how a
// new game would skip this audit entirely. (☄️ Comet Moon is Moon Race's
// board with comets, so its screen is Moon Race's.)
const PLAY_BOXES = BOARD_DATA.BOXES.filter((b) => b.id !== "comet").map((b, k) => {
  const who = ["river", "dad", "viraj", "mom", "raegar", "grandma"][k % 6];
  return [b.id, who, BOARD_DATA.FRIENDS.some((f) => f.id === who)];
});

const MIN_TAP = 75;
const MIN_GAP = 14; // design target is 16px; 2px slack absorbs sub-pixel measurement

const IPHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 " +
    "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
};

let server, browser, context, page, engine, baseURL;
const pageErrors = [];

before(async () => {
  ({ server, baseURL } = await startServer());
  ({ browser, engine } = await launchMobileBrowser());
  const opts = engine === "webkit"
    ? { viewport: IPHONE.viewport, hasTouch: true, isMobile: true }
    : IPHONE;
  context = await browser.newContext(opts);
  await fastRounds(context);
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(baseURL, { waitUntil: "load" });
  // eslint-disable-next-line no-console
  console.log(`[mobile] engine=${engine} url=${baseURL}`);
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

async function gameIds() {
  return page.evaluate(() => (window.JoshGames || []).map((g) => g.id));
}

// Navigate to a screen by hash, RESILIENT to a dropped hashchange event. Walking
// ~200 screens in one long-lived WebKit context, the browser can coalesce/drop a
// hashchange under load, so the router never switches and the target stays
// `hidden` (observed as "N× resolved to hidden" until timeout — the screen is
// fine, the event was lost). Re-firing the hash (dummy → target) forces a fresh
// hashchange. This never weakens the audit — the screen still MUST become
// visible; it just makes the trigger reliable so load can't redden CI.
// A LAND's page: the screen is already visible when the test moves from one
// land to the next, so showScreen returns at once, and if the hashchange has
// not run yet the walk counts the PREVIOUS land's doors. verify-live caught it
// (Crazy Land's 12 counted as Hero Night's 6, at 768x1024 against the live
// site). Wait until the page names THIS land — the router sets the title in
// the same synchronous step that shows the land's doors, so the door count
// the walk then asserts is still a real check, never one this wait made true.
async function showLand(p, ld) {
  await showScreen(p, "#hole-land-" + ld.id, "#screen-hole-land");
  try {
    await p.waitForFunction((name) => {
      const t = document.querySelector("#screen-hole-land .hole-landtitle");
      return !!t && t.textContent === name;
    }, ld.name, { timeout: 8000 });
  } catch (e) {
    const t = await p.evaluate(() => { const x = document.querySelector("#screen-hole-land .hole-landtitle"); return x && x.textContent; });
    assert.fail(`the land page never named ${ld.name} after #hole-land-${ld.id} (it says "${t}")`);
  }
}
async function showScreen(p, hash, sel) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await p.evaluate((h) => { if (location.hash === h) location.hash = "#__renav"; location.hash = h; }, hash);
    try { await p.locator(sel).waitFor({ state: "visible", timeout: 5000 }); return; }
    catch (e) { /* dropped/slow under load — re-fire and retry */ }
  }
  await p.locator(sel).waitFor({ state: "visible", timeout: 8000 });
}

// ONE owner of "which boxes the tap-spacing audit measures". It is shared by
// the normal pass and by the Safari-14 flex-gap simulation below, which asks
// the SAME question under a platform this sandbox does not have — two copies of
// the predicate is how the two would come to disagree about what a tap target is.
const TAP_BOXES = () => {
  const scr = [...document.querySelectorAll(".screen")].find((s) => !s.hidden);
  const els = scr ? scr.querySelectorAll("button, a[href], [role='button']") : [];
  const out = [];
  for (const el of els) {
    // [data-adult] controls (the grown-ups reset gate) are intentionally small
    // so a preschooler ignores them — the ≥75px rule is a KID-tap requirement.
    // (…nor what is on a finished board, which is [inert]: it answers nothing — town.test.js)
    if (el.hidden || el.closest("[hidden]") || el.closest("[data-adult]") || el.closest("[inert]") || el.offsetParent === null) continue;
    // (a visibility:hidden control takes no tap at all — 🎲 the pads a choice
    // row of dice or numbers stands over — so it is no neighbour to overlap)
    if (getComputedStyle(el).visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    out.push({ x: r.x, y: r.y, r: r.right, b: r.bottom, k: ((el.id || el.className || el.tagName) + "").slice(0, 30) });
  }
  return out;
};

function tightestGap(boxes) {
  let overlaps = 0, worst = Infinity, who = "";
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], c = boxes[j];
      const ox = Math.min(a.r, c.r) - Math.max(a.x, c.x);
      const oy = Math.min(a.b, c.b) - Math.max(a.y, c.y);
      if (ox > 1 && oy > 1) { overlaps++; continue; }
      let g = Infinity;
      if (ox > 4) g = Math.max(a.y, c.y) - Math.min(a.b, c.b);
      else if (oy > 4) g = Math.max(a.x, c.x) - Math.min(a.r, c.r);
      if (g < worst) { worst = g; who = `${a.k} | ${c.k}`; }
    }
  }
  return { overlaps, worst, who };
}

// Audit the currently-visible screen: size of ALL visible tap targets, and the
// spacing/overlap of tap targets WITHIN the active play surface.
async function auditActiveScreen(p, label) {
  const tooSmall = await p.evaluate((min) => {
    const out = [];
    for (const el of document.querySelectorAll("button, a[href], [role='button']")) {
      // [data-adult] controls (the grown-ups reset gate) are intentionally small
      // so a preschooler ignores them — the ≥75px rule is a KID-tap requirement.
      if (el.hidden || el.closest("[hidden]") || el.closest("[data-adult]") || el.closest("[inert]") || el.offsetParent === null) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.width < min || r.height < min) out.push((el.id || el.className) + ":" + Math.round(r.width) + "x" + Math.round(r.height));
    }
    return out;
  }, MIN_TAP);
  assert.deepEqual(tooSmall, [], `[${label}] tap targets under ${MIN_TAP}px: ${tooSmall.join(", ")}`);

  let tight = { worst: Infinity, who: "", at: "" };
  for (const { at, boxes } of await tapBoxesAllPhases(p)) {
    const g = tightestGap(boxes);
    assert.equal(g.overlaps, 0, `[${label}] ${g.overlaps} pairs of tap targets overlap${at}`);
    if (g.worst < tight.worst) tight = { worst: g.worst, who: g.who, at };
  }
  assert.ok(tight.worst >= MIN_GAP, `[${label}] targets too close${tight.at}: tightest ${isFinite(tight.worst) ? tight.worst.toFixed(1) : "n/a"}px (< ${MIN_GAP})${tight.who ? " — " + tight.who : ""}`);
}

// The boxes now — or, when a tap target (or something round it) moves for EVER,
// its boxes at eight moments of that movement. One reading of a button that
// never stands still is a coin flip: Poopa's next book swayed and grew into the
// gap beside it (12.6px of 16), passed a whole local run at a lucky moment and
// stopped the deploy at an unlucky one. (A one-off cue is a different question,
// asked by the scale-cue test: it may claim the gap for a moment, never the
// neighbour.)
const PHASES = 8;
async function tapBoxesAllPhases(p) {
  return p.evaluate(({ fn, n }) => {
    const boxes = (0, eval)("(" + fn + ")");
    const scr = [...document.querySelectorAll(".screen")].find((s) => !s.hidden), TAP = "button, a[href], [role='button']";
    const moving = document.getAnimations().filter((a) => {
      const e = a.effect, t = e && e.target;
      return t && !e.pseudoElement && scr && scr.contains(t) && e.getComputedTiming().iterations === Infinity && (t.matches(TAP) || t.querySelector(TAP));
    });
    if (!moving.length) return [{ at: "", boxes: boxes() }];
    const was = moving.map((a) => a.currentTime), out = [];
    moving.forEach((a) => a.pause());
    for (let k = 0; k < n; k++) {
      moving.forEach((a) => { a.currentTime = (k / n) * a.effect.getComputedTiming().duration; });
      out.push({ at: ` at ${Math.round((100 * k) / n)}% of its movement`, boxes: boxes() });
    }
    moving.forEach((a, i) => { a.currentTime = was[i]; a.play(); });
    return out;
  }, { fn: TAP_BOXES.toString(), n: PHASES });
}


async function noOverflow(p, label) {
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `[${label}] overflows horizontally by ${overflow}px`);
}

test("a button that never stands still is measured through its WHOLE movement, not at one lucky moment", async () => {
  // Two buttons 16px apart, one growing for ever: at rest the gap is fine, so a
  // single reading passes or fails by when it was taken.
  const fixture = (frames) => page.evaluate((f) => {
    const s = document.createElement("section");
    s.className = "screen"; s.id = "screen-zz-moving"; s.dataset.shown = "";
    s.innerHTML = '<div style="display:grid;grid-template-columns:100px 100px;gap:16px"><button style="height:100px">a</button><button style="height:100px">b</button></div>';
    for (const o of document.querySelectorAll(".screen")) if (!o.hidden) { o.hidden = true; s.dataset.shown = o.id; }
    document.body.appendChild(s);
    s.querySelector("button").animate(f, { duration: 1800, iterations: Infinity });
  }, frames);
  const drop = () => page.evaluate(() => { const s = document.getElementById("screen-zz-moving"), o = document.getElementById(s.dataset.shown); s.remove(); if (o) o.hidden = false; });
  await showScreen(page, "#start", "#screen-start");
  try {
    await fixture([{ transform: "none" }, { transform: "scale(1.06)" }, { transform: "none" }]);
    await assert.rejects(auditActiveScreen(page, "fixture"), /too close at 50% of its movement: tightest 13\.0px/, "the tightest moment is found, and named");
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target.closest("#screen-zz-moving")).every((a) => a.playState === "running")), true, "and it is left moving");
    await drop();
    await fixture([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }]);
    await auditActiveScreen(page, "a button that glows but stays put is fine");
  } finally {
    await drop();
  }
});

test("the viewport meta opts into safe areas", async () => {
  const content = await page.getAttribute('meta[name="viewport"]', "content");
  assert.match(content, /width=device-width/);
  assert.match(content, /viewport-fit=cover/);
});

test("the front door: ten giant world tiles, all ABOVE THE FOLD, marks equally weighted", async () => {
  // This test ran at a fixed 780px height, which is exactly why it never saw
  // the defect: measured on the shipped build, the THIRD door was 152px below
  // the fold at 320x568, 42px at 360x640, 15px at 375x667 and 63px in
  // landscape at 844x390 — with nothing on screen hinting the 🏰 world exists.
  // A world you have to scroll to find is a world a four-year-old does not
  // know about, on the ONLY screen that leads anywhere.
  // 🎲 Game Night made it FIVE (2026-10): two columns with Game Night as a
  // wide door across the bottom (five across in landscape). One column of
  // five measured 42-134px past the fold on phones, so the layout changed
  // rather than the doors shrinking; 360x640, 667x375 and 834x1112 joined
  // the list because they are where that measurement was taken.
  // 🔍 Seek & Find made it SIX (2026-11): three full rows of two, the same
  // three rows five took, and six across in landscape.
  // 🎨 Color Book made it SEVEN (2026-11): in portrait the wide door across
  // the bottom, its picture beside its name so the fourth row is a short one
  // (and the doors a little shorter on tall phones); seven across in landscape.
  // POOPA made it TEN (2026-12), and it is Josh's own game, so it is the one
  // door that is a different shape on purpose: the whole width across the top,
  // with his drawn title between his drawings. On its side, five over five.
  for (const [w, h] of [[390, 780], [320, 780], [320, 568], [360, 640], [375, 667], [844, 390], [667, 375], [810, 1080], [834, 1112], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await showScreen(page, "#start", "#screen-start");
    await page.waitForFunction(() => document.querySelector("#start-poopa .poopa-door__title")); // his pictures have arrived
    // 🕳️ Gobble Hole joined as the fourth door (2026-09): four tiles, not
    // three, must now fit above the fold at every size in this list.
    assert.equal(await page.locator(".start-tile").count(), 10, "ten world tiles (POOPA wide across the top; 🎨 Color Book, 🧩 Puzzles and ✨ New Worlds share a short last row)");
    await noOverflow(page, `start@${w}x${h}`);
    await auditActiveScreen(page, `start@${w}x${h}`);
    const m = await page.evaluate(() => {
      const all = [...document.querySelectorAll(".start-tile")], poopa = document.getElementById("start-poopa");
      const upright = innerHeight > innerWidth, r0 = (e) => e.getBoundingClientRect();
      // upright POOPA's door is its own shape (measured by itself below)
      const ts = upright ? all.filter((t) => t !== poopa) : all;
      // three to a row, so narrower than the rows of two (on its side, all alike)
      const narrow = (t) => t.classList.contains("start-tile--short") && r0(t).width < r0(ts[0]).width - 4;
      const pb = r0(poopa), kids = [...poopa.querySelectorAll("canvas")].map(r0).filter((q) => q.width);
      return {
        poopa: { upright, first: all[0] === poopa, top: all.every((t) => t === poopa || r0(t).top >= pb.top - 1), wide: pb.width / r0(poopa.parentNode).width,
          drawn: kids.length, inside: kids.every((q) => q.left >= pb.left && q.right <= pb.right && q.top >= pb.top && q.bottom <= pb.bottom),
          gap: upright ? kids.map((q) => [q.left, q.right]).sort((a, b) => a[0] - b[0]).reduce((g, q, i, a) => (i ? Math.min(g, q[0] - a[i - 1][1]) : g), 99) : 0,
          title: Math.round(r0(poopa.querySelector(".poopa-door__title") || poopa).height) },
        last: Math.max(...ts.map((t) => t.getBoundingClientRect().bottom)),
        // Where each label sits INSIDE its own tile: the three mark boxes used
        // to differ (Josh's SVG portrait inks 56x77 where 👵🏻 inks 58x63 and
        // 🏰 inks 72x70), so the doors did not read as peers.
        // A door whose picture sits BESIDE its name (the wide 🎨 door in
        // portrait) is a different shape, so it is not compared with the
        // stacked doors; its name must be centred in it instead.
        // The three short doors of the fourth row are a different shape too: they
        // are compared with each other, not with the tall doors.
        short: ts.filter((t) => narrow(t))
          .map((t) => Math.round(t.querySelector(".start-tile__label").getBoundingClientRect().top - t.getBoundingClientRect().top)),
        offsets: ts.filter((t) => !(narrow(t))).filter((t) => {
          const a = t.querySelector(".start-tile__art"), l = t.querySelector(".start-tile__label");
          return !a || l.getBoundingClientRect().top >= a.getBoundingClientRect().bottom - 2;
        }).map((t) => Math.round(t.querySelector(".start-tile__label").getBoundingClientRect().top - t.getBoundingClientRect().top)),
        beside: ts.filter((t) => {
          const a = t.querySelector(".start-tile__art"), l = t.querySelector(".start-tile__label");
          return a && l.getBoundingClientRect().top < a.getBoundingClientRect().bottom - 2;
        }).map((t) => {
          const r = t.getBoundingClientRect(), l = t.querySelector(".start-tile__label").getBoundingClientRect();
          return Math.round(Math.abs((l.top + l.bottom) / 2 - (r.top + r.bottom) / 2));
        }),
        // …and every label fits its door on ONE line, with room. Two columns
        // made the doors narrow (112px of content at 320 wide), and one label
        // that wraps makes its whole ROW taller, so the label beside it — centred
        // in a taller door — drops 10px ("Josh's Games" did at 320x780). Measured
        // in the page's font AND in DejaVu Sans, keeping the wider: CI's real
        // WebKit renders system-ui as DejaVu, about 10% wider than the sandbox's
        // Inter (the Gobble door lesson, "Chocolate" fitting by half a pixel).
        room: (() => {
          const c = document.createElement("canvas").getContext("2d");
          let best = { px: Infinity, name: "" };
          for (const t of ts) {
            const l = t.querySelector(".start-tile__label"), cs = getComputedStyle(l), bs = getComputedStyle(t);
            const measure = (fam) => { c.font = cs.fontWeight + " " + cs.fontSize + " " + fam; return c.measureText(l.textContent).width; };
            const wide = Math.max(measure(cs.fontFamily), measure('"DejaVu Sans", ' + cs.fontFamily));
            const box = t.getBoundingClientRect().width - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight);
            if (box - wide < best.px) best = { px: Math.round((box - wide) * 10) / 10, name: l.textContent };
          }
          return best;
        })(),
        vh: innerHeight,
      };
    });
    assert.ok(m.last <= m.vh,
      `all ten doors must be reachable without scrolling at ${w}x${h} — the last one ends ${Math.round(m.last - m.vh)}px past the fold`);
    const pd = m.poopa;
    assert.ok(pd.first && pd.top, `POOPA is the first door, at the top, at ${w}x${h}`);
    assert.ok(pd.drawn >= (pd.upright ? 4 : 2) && pd.inside, `his drawings are on the door and inside it at ${w}x${h} (${JSON.stringify(pd)})`);
    if (pd.upright) assert.ok(pd.wide > 0.99 && pd.gap >= 0 && pd.title >= 40, `upright it spans the whole width, his title big, no drawing on another, at ${w}x${h} (${JSON.stringify(pd)})`);
    assert.ok(m.room.px >= 3,
      `every door's name must fit on one line with room at ${w}x${h} — "${m.room.name}" has ${m.room.px}px to spare`);
    assert.ok(Math.max(...m.offsets) - Math.min(...m.offsets) <= 4,
      `the doors must carry equally-weighted marks at ${w}x${h} — label offsets ${m.offsets.join("/")}`);
    assert.ok(m.offsets.length >= 6, `at least six stacked doors to compare at ${w}x${h} (saw ${m.offsets.length})`);
    if (m.short.length) assert.ok(Math.max(...m.short) - Math.min(...m.short) <= 2, `the two short doors carry their names at one height at ${w}x${h} — ${m.short.join("/")}`);
    for (const d of m.beside) assert.ok(d <= 6, `a door with its name beside its picture must centre the name at ${w}x${h} (off by ${d}px)`);
  }
});

test("✨ New Worlds fits every screen: the hub, every world's levels, and every level start to party — big taps, 16px apart, no sideways scroll", async () => {
  // a LAYOUT audit: animations off, so a sample is never a mid-flight frame
  // (the scale-cue lesson) and a level plays out without waiting on its rides
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    for (const [w, h] of [[320, 568], [390, 844], [834, 1112], [844, 390], [667, 375]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => window.__TOWN && window.__TOWN.reset());
      await showScreen(page, "#town-home", "#screen-town-home");
      await noOverflow(page, `new worlds@${w}x${h}`);
      await auditActiveScreen(page, `new worlds@${w}x${h}`);
      for (const wd of await page.evaluate(() => window.__TOWN.worlds())) {
        await showScreen(page, "#town-" + wd.id, "#screen-town-" + wd.id);
        await noOverflow(page, `${wd.id}@${w}x${h}`);
        await auditActiveScreen(page, `${wd.id}@${w}x${h}`);
        for (const l of wd.levels) {
          await page.evaluate(([a, b]) => window.__TOWN.start(a, b, { seed: 3 }), [wd.id, l]);
          await page.waitForTimeout(250);
          await noOverflow(page, `${wd.id}/${l}@${w}x${h}`);
          await auditActiveScreen(page, `${wd.id}/${l}@${w}x${h}`);
          // play it out: tap what is next, then wait for the NEXT thing to tap
          // (or the end), never a fixed beat — a fixed 700ms a tap made this
          // the slowest test in the suite (27 min) and the eighteen-level
          // Train Yard took it past its limit
          for (let i = 0; i < 80; i++) {
            const more = await page.evaluate(() => { if (document.querySelector("#screen-town-play").dataset.done === "1") return false; const e = document.querySelector("#screen-town-play [data-correct]"); if (e) e.click(); return true; });
            if (!more) break;
            await page.waitForTimeout(40);
            await page.waitForFunction(() => document.querySelector("#screen-town-play").dataset.done === "1" || document.querySelector("#screen-town-play [data-correct]"),
              null, { polling: 50, timeout: 15000 });
          }
          await page.waitForFunction(() => !document.querySelector("#screen-town-play .town-party").hidden, null, { timeout: 5000 });
          await noOverflow(page, `${wd.id}/${l} party@${w}x${h}`);
          await auditActiveScreen(page, `${wd.id}/${l} party@${w}x${h}`);
          const party = await page.evaluate(() => { const r = document.querySelector("#screen-town-play .town-next").getBoundingClientRect(); return { b: r.bottom, vh: innerHeight }; });
          assert.ok(party.b <= party.vh + 1, `${wd.id}/${l}@${w}x${h}: the party's ▶ is on screen (ends ${Math.round(party.b)} of ${party.vh})`);
          // the party can scroll a tall level, and the 🔇 rides with its bar: a
          // FIXED mute stayed put while the bar scrolled away, and sat on the prompt
          const rows = await page.evaluate(() => ({ mute: document.getElementById("sound-toggle").getBoundingClientRect().top, hear: document.querySelector("#screen-town-play .town-hear").getBoundingClientRect().top, y: scrollY }));
          assert.ok(Math.abs(rows.mute - rows.hear) <= 2, `${wd.id}/${l} party@${w}x${h}: 🔇 stays in its slot on the bar (🔇 top ${Math.round(rows.mute)}, 👂 top ${Math.round(rows.hear)}, scrolled ${Math.round(rows.y)})`);
        }
      }
    }
  } finally {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: null });
  }
});

test("💩 Poopa fits every screen: his shelf, a page, the tooth brushing and the party — big taps, 16px apart (the mute too), the page never scrolls, the whole oval on screen", async () => {
  // How wide the round page must be at each size: his picture is the game, so
  // the pads and the bar may never squeeze it. Josh plays on an iPhone 17 Pro,
  // upright, and nothing else (the test after next runs every page there, with
  // the island and the home bar); a small phone and a phone on its side are here
  // so that nothing breaks. Measured, and floored a little under.
  const least = { "402x874": 395, "320x568": 255, "874x402": 200 };
  try {
    for (const at of Object.keys(least)) {
      const [w, h] = at.split("x").map(Number);
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => window.PoopaRender.load());
      for (const won of [0, 7]) {
        await page.evaluate((n) => {
          window.__POOPA.reset();
          const done = {}; for (let i = 1; i <= n; i++) done[i] = 1 + (i % 3);
          localStorage.setItem("josh-poopa-v1", JSON.stringify({ v: 1, done, at: null, seen: {}, gen: Date.now() + 2000 }));
        }, won);
        await showScreen(page, "#start", "#screen-start");
        await showScreen(page, "#poopa-home", "#screen-poopa-home");
        await page.waitForTimeout(150);
        await noOverflow(page, `poopa shelf ${won}@${at}`);
        await auditActiveScreen(page, `poopa shelf ${won}@${at}`);
        assert.ok(await page.evaluate(() => document.getAnimations().some((a) => a.effect.target.closest && a.effect.target.closest(".poopa-book--next"))), `${at}: the next book sways, so he sees it`);
        const b = await page.evaluate(() => { const q = document.querySelector(".poopa-book--next").getBoundingClientRect(); return { t: q.top, b: q.bottom, vh: innerHeight, n: document.querySelectorAll(".poopa-book").length }; });
        assert.ok(b.n === 1 || b.n >= 6, `fixture: the shelf holds what he finished (${b.n})`);
        // all of it on every upright phone; a phone on its side (and the 480px
        // one) shows the top of it, so he can see there is a book to scroll to
        assert.ok(h >= 560 ? b.b <= b.vh + 1 : b.t + 60 <= b.vh, `${at}: the next book is on the first screen (${Math.round(b.t)}..${Math.round(b.b)} of ${b.vh})`);
      }
      await showScreen(page, "#poopa-play", "#screen-poopa-play");
      for (const what of ["page 1", "HUGE", "brushing"]) {
        await page.evaluate((k) => {
          const P = window.__POOPA;
          P.open(k === "page 1" ? 1 : 4, k === "page 1" ? 0 : 2, k === "brushing" ? 1 : 0);
          if (k === "brushing") window.PoopaLogic.startBrush(P.state());
        }, what);
        // (the page is measured once it is drawn: on a busy machine its first frame took more than 200ms)
        await page.waitForFunction(() => window.__POOPA.stage() && window.__POOPA.stage().view.k !== 1, null, { timeout: 15000 });
        await page.waitForTimeout(what === "brushing" ? 500 : 200);
        if (what === "brushing") assert.equal(await page.evaluate(() => window.__POOPA.state().phase), "brush", "fixture: he is brushing");
        await noOverflow(page, `poopa ${what}@${at}`);
        await auditActiveScreen(page, `poopa ${what}@${at}`);
        const m = await page.evaluate(() => {
          const r = (e) => e.getBoundingClientRect(), c = r(document.querySelector(".poopa-page")), v = window.__POOPA.stage().view;
          const oval = { l: c.left + v.ox, t: c.top + v.oy, r: c.left + v.ox + 100 * v.k, b: c.top + v.oy + 140 * v.k };
          const btns = [...document.querySelectorAll("#screen-poopa-play button")].map(r).filter((q) => q.width), mute = r(document.getElementById("sound-toggle"));
          const gap = (p, q) => Math.max(q.left - p.right, p.left - q.right, q.top - p.bottom, p.top - q.bottom);
          return { w: 100 * v.k, on: oval.l >= -1 && oval.t >= -1 && oval.r <= innerWidth + 1 && oval.b <= innerHeight + 1,
            clear: btns.every((q) => q.left >= oval.r - 1 || q.right <= oval.l + 1 || q.top >= oval.b - 1 || q.bottom <= oval.t + 1),
            last: Math.max(oval.b, ...btns.map((q) => q.bottom)), doc: document.documentElement.scrollHeight, vh: innerHeight, mute: Math.min(...btns.map((q) => gap(mute, q))) };
        });
        assert.ok(m.w >= least[at], `poopa ${what}@${at}: the round page is ${Math.round(m.w)}px wide, wanted ${least[at]}`);
        assert.ok(m.on && m.clear, `poopa ${what}@${at}: the whole oval is on screen and no button covers it (${JSON.stringify(m)})`);
        assert.ok(m.last <= m.vh + 1 && m.doc <= m.vh + 1, `poopa ${what}@${at}: nothing below the fold, nothing scrolls (${Math.round(m.last)}, ${m.doc} of ${m.vh})`);
        assert.ok(m.mute >= 15, `poopa ${what}@${at}: the mute stands clear of the bar (${Math.round(m.mute)}px)`);
      }
      // the pad to press now hops: what is on it, never the pad (on its side the
      // two pads stand one above the other, 16px apart)
      for (const [pad, book, pg] of [["spit", 1, null], ["brush", 4, 2]]) {
        const got = await page.evaluate(({ pad, book, pg }) => {
          const P = window.__POOPA, L = window.PoopaLogic, pages = pg == null ? window.PoopaData.PAGES.map((q, i) => i) : [pg];
          for (const i of pages) {
            P.open(book, i, pad === "brush" ? 1 : 0);
            for (let k = 0; k < 60 * 120 && P.state().phase === "play"; k++) {
              const s = P.state(), a = L.advice(s), j = a.do === "eat" && s.J.find((q) => q.id === a.id);
              if (a.do === pad) { P.run(1, { x: s.P.x, y: s.P.y }); return true; }
              L.step(s, j ? { x: j.x, y: j.y } : null); L.take(s);
            }
          }
          return false;
        }, { pad, book, pg });
        assert.ok(got, `fixture: book ${book} asks for ${pad}`);
        await page.locator(`.poopa-${pad}.poopa-pad--go`).waitFor({ state: "attached", timeout: 4000 });
        const hop = await page.evaluate((k) => document.getAnimations().filter((a) => a.effect.target.closest && a.effect.target.closest(".poopa-" + k)).length, pad);
        assert.ok(hop >= 1, `fixture: ${pad} is hopping at ${at} (${hop})`);
        await auditActiveScreen(page, `poopa ${pad} now@${at}`);
      }
      await page.evaluate(() => {
        const P = window.__POOPA, L = window.PoopaLogic;
        P.open(1, 3, 0); P.quick(true);
        for (let i = 0; i < 60 * 400 && !P.state().over; i++) {
          const s = P.state(), a = L.advice(s), j = a.do === "eat" && s.J.find((q) => q.id === a.id);
          if (a.do === "spit" && i % 20 === 0) L.spit(s);
          if (a.do === "brush" && i % 30 === 0) L.startBrush(s);
          if (a.do === "rub" && i % 12 === 0) L.dabNext(s);
          const to = j ? { x: j.x, y: j.y } : null;
          if (s.phase === "play" || s.phase === "brush") { L.step(s, to); if (s.phase === "play" || s.phase === "brush") { L.take(s); continue; } }
          P.run(20, to);
        }
      });
      await page.waitForFunction(() => !document.querySelector(".poopa-party").hidden, null, { timeout: 8000 });
      await page.waitForTimeout(200);
      await noOverflow(page, `poopa party@${at}`);
      await auditActiveScreen(page, `poopa party@${at}`);
      const e = await page.evaluate(() => ({ b: [".poopa-again", ".poopa-next"].concat(innerHeight > 620 ? [".poopa-party__by"] : []).map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [q, r.top, r.bottom, r.width]; }), vh: innerHeight, doc: document.documentElement.scrollHeight }));
      for (const [q, t, b, wide] of e.b) assert.ok(wide > 40 && t >= 0 && b <= e.vh + 1, `${q} is on screen with no scrolling at ${at} (${Math.round(t)}..${Math.round(b)} of ${e.vh})`);
      assert.ok(e.doc <= e.vh + 1, `the party never scrolls at ${at}`);
    }
  } finally {
    await page.evaluate(() => { window.__POOPA.quick(false); window.__POOPA.reset(); });
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test("🔍 Seek & Find fits every screen: its doors, the picture with its list, and the party — big taps, 16px apart, no sideways scroll, the picture never squeezed away", async () => {
  // The list of things to find is four 75px+ cards in a row from 376px up and
  // two by two below; a phone on its side puts it beside the picture. Each size
  // here is where one of those layouts is tightest.
  try {
    for (const [w, h] of [[320, 568], [360, 640], [375, 667], [402, 874], [390, 844], [834, 1112], [844, 390], [667, 375]]) {
      await page.setViewportSize({ width: w, height: h });
      await showScreen(page, "#seek-home", "#screen-seek-home");
      await page.waitForTimeout(150);
      await noOverflow(page, `seek home@${w}x${h}`);
      await auditActiveScreen(page, `seek home@${w}x${h}`);
      await showScreen(page, "#seek-album", "#screen-seek-album");
      await page.waitForTimeout(150);
      await noOverflow(page, `seek album@${w}x${h}`);
      await auditActiveScreen(page, `seek album@${w}x${h}`);
      await page.evaluate(() => { window.__SEEK.reset(); location.hash = "#seek-play"; window.__SEEK.start("park", {}); });
      await page.locator("#screen-seek-play").waitFor({ state: "visible" });
      await page.waitForTimeout(200);
      await noOverflow(page, `seek play@${w}x${h}`);
      await auditActiveScreen(page, `seek play@${w}x${h}`);
      const m = await page.evaluate(() => {
        const v = document.querySelector(".seek-view").getBoundingClientRect();
        const cards = [...document.querySelectorAll(".seek-card")].map((c) => c.getBoundingClientRect());
        return { view: v.height, cardsBottom: Math.max(...cards.map((c) => c.bottom)), vh: innerHeight, doc: document.documentElement.scrollHeight };
      });
      assert.ok(m.view >= 180, `the picture keeps room to look at (${Math.round(m.view)}px) at ${w}x${h}`);
      if (h >= 500) {
        assert.ok(m.cardsBottom <= m.vh + 1, `the list is on screen at ${w}x${h} (ends at ${Math.round(m.cardsBottom)})`);
        assert.ok(m.doc <= m.vh + 1, `only the picture scrolls, never the page, at ${w}x${h} (${m.doc} in ${m.vh})`);
      }
      // the party
      await page.evaluate(() => { for (const [it, i] of window.__SEEK.items().map((x, i) => [x, i])) if (it.role === "find" || it.role === "buddy") window.__SEEK.markForTest(i); });
      await page.locator(".seek-win").waitFor({ state: "visible", timeout: 4000 });
      await page.waitForTimeout(450);
      await auditActiveScreen(page, `seek party@${w}x${h}`);
      for (const sel of [".seek-again", ".seek-next"]) {
        const b = await page.locator(sel).boundingBox();
        assert.ok(b && b.y >= 0 && b.y + b.height <= h + 1, `${sel} is on screen with no scrolling at ${w}x${h}`);
      }
    }
  } finally {
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test("🧩 Puzzles fits every screen: the shelf, the smallest and the biggest puzzle, a piece in hand, and the party — big taps, 16px apart (the mute too), the page never scrolls, the board as big as there is room", async () => {
  // On a phone the tray is two rows of four 76px+ places (one row on a short
  // phone) and the board takes all the rest; on its side they stand beside each
  // other. Each size here is where one of those layouts is tightest.
  const least = { "320x568": 250, "360x640": 290, "375x667": 320, "402x874": 340, "390x844": 340, "834x1112": 500, "844x390": 180, "667x375": 170 };
  try {
    for (const [w, h] of [[320, 568], [360, 640], [375, 667], [402, 874], [390, 844], [834, 1112], [844, 390], [667, 375]]) {
      const at = `${w}x${h}`;
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => { localStorage.setItem("josh-jig-v1", JSON.stringify({ v: 1, demo: true, stars: { puppy: 1, truck: 1 }, runs: { truck: [0, 1], sea: [3] } })); });
      await showScreen(page, "#jig-home", "#screen-jig-home");
      await page.waitForTimeout(120);
      await noOverflow(page, `puzzle shelf@${at}`);
      await auditActiveScreen(page, `puzzle shelf@${at}`);
      for (const id of ["puppy", "town"]) {
        await page.evaluate((k) => { location.hash = "#jig-play"; window.__JIG.start(k); }, id);
        await page.waitForFunction((k) => { const s = window.__JIG.state(); return s && s.id === k && s.ready; }, id);
        await page.evaluate(() => document.querySelector(".jig-slot[data-piece]").click());
        await noOverflow(page, `${id} puzzle@${at}`);
        await auditActiveScreen(page, `${id} puzzle@${at}`);
        const m = await page.evaluate(() => {
          const r = (e) => e.getBoundingClientRect(), b = r(document.querySelector(".jig-board"));
          const controls = [...document.querySelectorAll("#screen-jig-play button")].map(r).filter((q) => q.width);
          const mute = r(document.getElementById("sound-toggle"));
          const gap = (p, q) => Math.max(q.left - p.right, p.left - q.right, q.top - p.bottom, p.top - q.bottom);
          return { bw: b.width, bh: b.height, inField: b.top >= 0 && b.left >= 0 && b.right <= innerWidth, last: Math.max(b.bottom, ...controls.map((c) => c.bottom)), vh: innerHeight, doc: document.documentElement.scrollHeight,
            board: Math.min(...controls.map((c) => gap(b, c))), mute: Math.min(...controls.map((c) => gap(mute, c))),
            slots: document.querySelectorAll(".jig-slot").length };
        });
        assert.ok(m.bw >= least[at], `${id}@${at}: the board is ${Math.round(m.bw)}px wide, wanted ${least[at]}`);
        assert.ok(Math.abs(m.bh / m.bw - 4 / 3) < 0.02, `${id}@${at}: the board keeps the picture's shape`);
        assert.ok(m.inField && m.last <= m.vh + 1, `${id}@${at}: everything is on screen (ends at ${Math.round(m.last)})`);
        assert.ok(m.doc <= m.vh + 1, `${id}@${at}: the page never scrolls (${m.doc} in ${m.vh})`);
        assert.ok(m.board >= 6, `${id}@${at}: the board touches nothing (${Math.round(m.board)}px)`);
        assert.ok(m.mute >= 15, `${id}@${at}: the mute stands clear of the bar (${Math.round(m.mute)}px)`);
        assert.ok(m.slots >= (w < 384 ? 2 : 3), `${id}@${at}: ${m.slots} pieces to choose from`);
      }
      await page.evaluate(() => { window.__JIG.start("puppy"); });
      await page.waitForFunction(() => { const s = window.__JIG.state(); return s && s.id === "puppy" && s.ready; });
      await page.evaluate(() => { for (let k = 0; k < 6; k++) { const b = document.querySelector(".jig-slot[data-piece]"); b.click(); b.click(); } });
      await page.locator(".jig-party").waitFor({ state: "visible" });
      await page.waitForTimeout(120);
      await auditActiveScreen(page, `puzzle party@${at}`);
      for (const sel of [".jig-again", ".jig-next"]) {
        const b = await page.locator(sel).boundingBox();
        assert.ok(b && b.y >= 0 && b.y + b.height <= h + 1, `${sel} is on screen with no scrolling at ${at}`);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), `the party never scrolls at ${at}`);
    }
  } finally {
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test("🎨 Color Book fits every screen: its book, a page with its pots, and free paint with its crayons — big taps, 16px apart, no sideways scroll, the page a big square", async () => {
  // The pots are 76px circles in as many columns as fit (two rows of four on a
  // phone, three rows below 376px); a phone on its side puts them beside the
  // page. Each size here is where one of those layouts is tightest.
  try {
    for (const [w, h] of [[320, 568], [360, 640], [375, 667], [402, 874], [390, 844], [834, 1112], [844, 390], [667, 375]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => window.__COLOR.reset());
      await showScreen(page, "#color-home", "#screen-color-home");
      await page.waitForTimeout(150);
      await noOverflow(page, `color book@${w}x${h}`);
      await auditActiveScreen(page, `color book@${w}x${h}`);
      // a GIANT picture (two or three screens tall, the most pots there are):
      // it scrolls inside its frame, as wide as the frame, and the screen never scrolls
      const giant = await page.evaluate(() => ColorData.PAGES.filter((p) => p.h).reduce((a, p) => (p.colors.length > a.colors.length ? p : a)).id);
      await page.evaluate((id) => { location.hash = "#color-play"; window.__COLOR.start(id, {}); }, giant);
      await page.locator("#screen-color-play").waitFor({ state: "visible" });
      await page.waitForTimeout(250);
      await noOverflow(page, `giant color page@${w}x${h}`);
      await auditActiveScreen(page, `giant color page@${w}x${h}`);
      const gm = await page.evaluate(() => {
        const f = document.querySelector(".color-holder"), s = f.querySelector("svg").getBoundingClientRect(), fr = f.getBoundingClientRect();
        const pots = [...document.querySelectorAll(".color-pot")].map((c) => c.getBoundingClientRect());
        return { sw: s.width, sh: s.height, fw: fr.width, fh: fr.height, scroll: f.scrollHeight - f.clientHeight, potsBottom: Math.max(...pots.map((c) => c.bottom)), vh: innerHeight, doc: document.documentElement.scrollHeight };
      });
      assert.ok(gm.sh > gm.sw * 1.9, `a giant page is drawn tall at ${w}x${h} (${Math.round(gm.sw)}x${Math.round(gm.sh)})`);
      assert.ok(gm.scroll > gm.fh * 0.5, `and scrolls inside its frame at ${w}x${h}`);
      assert.ok(gm.sw <= gm.fw + 1 && gm.sw >= Math.min(gm.fw, 280) - 1, `it is as wide as its frame allows at ${w}x${h} (${Math.round(gm.sw)} in ${Math.round(gm.fw)})`);
      assert.ok(gm.fh >= (h >= 500 ? 240 : 120), `the frame keeps room to paint (${Math.round(gm.fh)}px) at ${w}x${h}`);
      assert.ok(gm.potsBottom <= gm.vh + 1, `every pot of a giant page is on screen at ${w}x${h} (ends at ${Math.round(gm.potsBottom)})`);
      assert.ok(gm.doc <= gm.vh + 1, `the screen never scrolls on a giant page at ${w}x${h} (${gm.doc} in ${gm.vh})`);
      // the biggest palette on a one-screen page (nine, on a big picture)
      const last = await page.evaluate(() => ColorData.PAGES.filter((p) => !p.h).reduce((a, p) => (p.colors.length > a.colors.length ? p : a)).id);
      await page.evaluate((id) => { location.hash = "#color-play"; window.__COLOR.start(id, {}); }, last);
      await page.locator("#screen-color-play").waitFor({ state: "visible" });
      await page.waitForTimeout(250);
      await noOverflow(page, `color page@${w}x${h}`);
      await auditActiveScreen(page, `color page@${w}x${h}`);
      const m = await page.evaluate(() => {
        const s = document.querySelector(".color-holder svg").getBoundingClientRect();
        const pots = [...document.querySelectorAll(".color-pot")].map((c) => c.getBoundingClientRect());
        return { w: s.width, h: s.height, top: s.top, bottom: s.bottom, potsBottom: Math.max(...pots.map((c) => c.bottom)), vh: innerHeight, doc: document.documentElement.scrollHeight };
      });
      assert.ok(Math.abs(m.w - m.h) <= 1, `the page is a square at ${w}x${h} (${Math.round(m.w)}x${Math.round(m.h)})`);
      assert.ok(m.w >= (h >= 500 ? 240 : 150), `the page keeps room to paint (${Math.round(m.w)}px) at ${w}x${h}`);
      assert.ok(m.potsBottom <= m.vh + 1, `every pot is on screen at ${w}x${h} (ends at ${Math.round(m.potsBottom)})`);
      assert.ok(m.doc <= m.vh + 1, `the page never scrolls at ${w}x${h} (${m.doc} in ${m.vh})`);
      // …nor while the first-time finger sits on the bottom row of pots: an
      // absolute finger hung 5px below the page on an iPad (CI's Safari, which
      // is slow enough to measure while it shows)
      const g = await page.evaluate(async () => {
        const out = [];
        for (let t = 0; t < 10; t++) { await new Promise((r) => setTimeout(r, 120)); out.push([document.documentElement.scrollHeight, window.__COLOR.ghost()]); }
        return out;
      });
      assert.ok(g.some((x) => x[1]), `the first-time finger shows at ${w}x${h}`);
      for (const [hgt] of g) assert.ok(hgt <= m.vh + 1, `the finger never makes the page scroll at ${w}x${h} (${hgt} in ${m.vh})`);
      // a finished page: the crayon box
      await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem("josh-color-v1") || "{}");
        s.stars = { sun: 1 }; s.runs = {}; localStorage.setItem("josh-color-v1", JSON.stringify(s));
      });
      await page.reload({ waitUntil: "load" });
      await page.evaluate(() => { location.hash = "#color-play"; window.__COLOR.start("sun", {}); });
      await page.locator(".color-box").waitFor({ state: "visible" });
      await page.waitForTimeout(250);
      await noOverflow(page, `color free paint@${w}x${h}`);
      await auditActiveScreen(page, `color free paint@${w}x${h}`);
      const f = await page.evaluate(() => {
        const s = document.querySelector(".color-holder svg").getBoundingClientRect();
        const box = document.querySelector(".color-box");
        box.scrollTop = 1e6;
        const again = document.querySelector(".color-again").getBoundingClientRect();
        return { w: s.width, again: again.bottom, vh: innerHeight };
      });
      assert.ok(f.w >= 150, `the finished page keeps room to look at (${Math.round(f.w)}px) at ${w}x${h}`);
      assert.ok(f.again <= f.vh + 1, `🔁 and ▶ can be reached at ${w}x${h}`);
    }
  } finally {
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test("🎲 Game Night: the 🌙 Tonight tile keeps everything inside itself with its WIDEST night (three drawn pictures, not emoji), in the page's font AND in CI's wider DejaVu Sans", async () => {
  // Tonight is picked by the DATE, so a fixed run sees one night: the test
  // builds the widest one itself (each box picture's real width, the three
  // widest), or a law about its fit passes or fails with the calendar
  try {
    for (const [w, h] of [[320, 568], [360, 640], [390, 844], [320, 480]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => { const done = {}; for (const b of window.BoardData.BOXES) if (b.unlockAfter) done[b.unlockAfter.box] = 2; window.__BOARD.reset({ introSeen: true, done }); });
      await page.reload({ waitUntil: "load" });
      await showScreen(page, "#board-home", "#screen-board-home");
      for (const font of [null, "DejaVu Sans"]) {
        const r = await page.evaluate((f) => {
          let tag = document.getElementById("__font");
          if (!tag) { tag = document.createElement("style"); tag.id = "__font"; document.head.appendChild(tag); }
          tag.textContent = f ? '#screen-board-home *{font-family:"' + f + '" !important}' : "";
          const t = document.querySelector(".bn-tonight"), pics = t.querySelector(".bn-tonight__pics");
          // the widest three box pictures, measured as the tile draws them
          const all = [...document.querySelectorAll(".bn-box__pic")].map((p) => p.innerHTML);
          const probe = document.createElement("span"); probe.className = "bn-tonight__pic"; pics.appendChild(probe);
          const wide = all.map((html) => { probe.innerHTML = html; return [probe.getBoundingClientRect().width, html]; }).sort((a, b) => b[0] - a[0]);
          probe.remove();
          pics.innerHTML = wide.slice(0, 3).map((x) => '<span class="bn-tonight__pic">' + x[1] + "</span>").join("");
          const tb = t.getBoundingClientRect(), out = [];
          for (const el of t.querySelectorAll("*")) { const b = el.getBoundingClientRect(); if (b.width && (b.right > tb.right + 0.5 || b.left < tb.left - 0.5)) out.push(el.className.baseVal == null ? el.className : "svg"); }
          return { out, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, widest: Math.round(wide[0][0]) };
        }, font);
        assert.deepEqual(r.out, [], `${w}x${h} ${font || "page font"}: inside the Tonight tile (widest picture ${r.widest}px)`);
        assert.ok(r.sw <= r.cw, `${w}x${h} ${font || "page font"}: the shelf does not scroll sideways (${r.sw} > ${r.cw})`);
      }
    }
  } finally {
    await page.evaluate(() => { const t = document.getElementById("__font"); if (t) t.remove(); });
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test("🎲 Game Night: the shelf, who's playing, both boards and the party fit, every tap big and apart, and play never scrolls", async () => {
  // Kid laws fully ON. The board is sized FROM the space between the bar and
  // the pads, so the play screen must never scroll in portrait, and a phone on
  // its side must still fit (landscape is not a design target, but it must
  // keep working) — opened fresh at every size here, and TURNED mid-game below.
  // 1112x834 (an iPad on its side) and 360x640 each earned their place by
  // CATCHING something: on the iPad 🧠 and 🏴‍☠️ filled the board's height and
  // sat 12px from a pad; at 360 🐟's wrapped strip put his cards 11px from one
  // 667x375 (a small phone on its side) was dropped 2026-11-21: Josh plays in
  // portrait only, landscape just has to keep working, and 844x390 covers that;
  // 667x375 had caught nothing, and it cost ~19s of every CI run here.
  for (const [w, h] of [[390, 844], [320, 568], [375, 667], [834, 1112], [844, 390], [1112, 834], [360, 640]]) {
    await page.setViewportSize({ width: w, height: h });
    // the fullest shelf: four boxes (two by two), one with a game waiting on it
    await page.evaluate(() => {
      // (every box that waits on another opened: derived from the shelf)
      const done = {};
      for (const b of window.BoardData.BOXES) if (b.unlockAfter) done[b.unlockAfter.box] = Math.max(done[b.unlockAfter.box] || 0, b.unlockAfter.games);
      window.__BOARD.reset({ introSeen: true, done });
      const s = window.BoardLogic.create({ board: "moon", seats: [{ who: "josh" }, { who: "viraj", cpu: true }], seed: 4, first: 0 });
      const raw = JSON.parse(localStorage.getItem("josh-board-v1"));
      raw.games.moon = { st: s, at: Date.now() };
      localStorage.setItem("josh-board-v1", JSON.stringify(raw));
    });
    await page.reload({ waitUntil: "load" });
    for (const [hash, sel, lbl] of [["#board-home", "#screen-board-home", "shelf"], ["#board-who-moon", "#screen-board-who", "who"],
      ["#board-pick-moon-cpu", "#screen-board-pick", "pick-cpu"], ["#board-pick-moon-here", "#screen-board-pick", "pick-here"]]) {
      await showScreen(page, hash, sel);
      await noOverflow(page, `board-${lbl}@${w}x${h}`);
      await auditActiveScreen(page, `board-${lbl}@${w}x${h}`);
      // Two shelves of boxes are more than one phone screen, so the shelf
      // SCROLLS on a phone (Gobble Hole's land pages are the precedent): the
      // first screen must hold at least three full rows of boxes, and the
      // last box must be reachable by scrolling. (§18 E: the 🌙 Tonight tile
      // above the shelves is a row of CHOICE too — the one a non-reader is
      // meant to reach for at bedtime — so it counts: on a 320x568 phone it
      // costs 88px against 66px of slack, and no layout of it keeps three box
      // rows there. It must itself be on the first screen, whole.)
      if (lbl === "shelf" && h > w) {
        assert.equal(await page.locator(".bn-box").count(), DATA_BOXES, "fixture: the shelf holds every box (every unlocking box unlocked)");
        const tile = await page.evaluate(() => { const t = document.querySelector(".bn-tonight"); return t ? t.getBoundingClientRect().bottom : null; });
        assert.ok(tile != null && tile <= h, `[shelf@${w}x${h}] the 🌙 Tonight tile is on the first screen`);
        const rows = await page.evaluate((vh) => new Set([...document.querySelectorAll(".bn-box, .bn-tonight")].filter((b) => b.getBoundingClientRect().bottom <= vh).map((b) => Math.round(b.getBoundingClientRect().top))).size, h);
        assert.ok(rows >= 3, `[shelf@${w}x${h}] only ${rows} full rows of choices on the first screen`);
        // (he scrolls until he is there: one push, in the moment a slow page was still settling, was taken back on the live site)
        let last;
        for (let k = 0; k < 20; k++) {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.waitForTimeout(80);
          last = await page.evaluate(() => { const d = document.documentElement; return { end: Math.max(...[...document.querySelectorAll(".bn-box")].map((b) => b.getBoundingClientRect().bottom)), at: scrollY, tall: d.scrollHeight, view: d.clientHeight, hash: location.hash }; });
          if (last.end <= h + 1) break;
        }
        assert.ok(last.end <= h + 1, `[shelf@${w}x${h}] the last box is out of reach however he scrolls: ${JSON.stringify(last)}`);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    }
    assert.ok(PLAY_BOXES.length >= 13 && PLAY_BOXES.some((p) => p[2]) && PLAY_BOXES.some((p) => !p[2]), "fixture: every box, played against the computer and with a person here");
    for (const [box, who, cpu] of PLAY_BOXES) {
      await page.evaluate((a) => window.__BOARD.start(a[0], a[1], a[2], 3, 0), [box, who, cpu]);
      await page.locator("#screen-board-play").waitFor({ state: "visible" });
      await page.waitForTimeout(300);
      await noOverflow(page, `board-${box}@${w}x${h}`);
      await auditActiveScreen(page, `board-${box}@${w}x${h}`);
      const fit = await page.evaluate(() => {
        const b = document.querySelector(".bn-board").getBoundingClientRect();
        const pads = [...document.querySelectorAll(".bn-pad")].map((p) => p.getBoundingClientRect());
        const chart = document.querySelector(".bn-num");
        return { sh: document.documentElement.scrollHeight, vh: innerHeight, cell: b.width / window.BoardData.board(window.__BOARD.state().board).cols, chart: !!chart,
          num: chart ? Math.min(...[...document.querySelectorAll(".bn-num")].map((t) => t.getBoundingClientRect().height)) : 0,
          padBottom: Math.max(...pads.map((p) => p.bottom)),
          overlap: pads.some((p) => p.left < b.right && p.right > b.left && p.top < b.bottom && p.bottom > b.top) };
      });
      assert.ok(fit.sh <= fit.vh + 1, `[${box}@${w}x${h}] the play screen scrolls: ${fit.sh} in ${fit.vh}`);
      assert.ok(fit.padBottom <= fit.vh + 1, `[${box}@${w}x${h}] a pad sits below the fold (${Math.round(fit.padBottom)} of ${fit.vh})`);
      assert.ok(!fit.overlap, `[${box}@${w}x${h}] a pad covers the board`);
      // the smallest board still has squares a child can tell apart; a
      // portrait phone gets a real board, not a postage stamp
      // (💯 a hundred chart is ten across, so its squares are smaller; what
      // must stay readable there is the NUMBER, which is the square)
      // Ten across is the WIDTH a phone has: measured, 35px squares with 11px
      // numbers on a 390 phone (37 / 11 on the owner's 402 iPhone), 31 / 10
      // at 360 — but 24 / 8 on a 320x568 and 20 / 6 at 320x480, where the
      // board is HEIGHT-limited as well. So the readable floor is held on a
      // portrait phone 360 wide or more; smaller screens keep a real board.
      if (fit.chart) {
        const big = h > w && w >= 360;
        assert.ok(fit.cell >= (big ? 30 : 18), `[${box}@${w}x${h}] the chart's squares are only ${fit.cell.toFixed(1)}px`);
        assert.ok(fit.num >= (big ? 10 : 6), `[${box}@${w}x${h}] the chart's numbers are only ${fit.num.toFixed(1)}px tall`);
      } else assert.ok(fit.cell >= (h > w ? 38 : 30), `[${box}@${w}x${h}] squares only ${fit.cell.toFixed(1)}px`);
      // a tall phone gives the pads the room the square board leaves: the die
      // (the card, the spinner) grows past its small-phone size
      if (h >= 780 && w < 600) {
        const act = await page.evaluate(() => document.querySelector(".bn-pad--0 .bn-pad__act > *").getBoundingClientRect().width);
        assert.ok(act >= 80, `[${box}@${w}x${h}] the pad's die/card/spinner is only ${Math.round(act)}px on a tall phone`);
      }
    }
    // the party: both buttons on screen, big and apart
    assert.ok(await page.evaluate(() => {
      const s = window.BoardLogic.create({ board: "moon", seats: [{ who: "josh" }, { who: "river", cpu: true }], seed: 3, first: 0 });
      // with a ⭐ haul under each face: the tallest party there is
      s.seats.forEach((x, i) => { x.pos = 36; x.home = true; x.stars = i ? 2 : 3; }); s.phase = "done"; s.order = [0, 1];
      return window.__BOARD.load("moon", s);
    }), "fixture: a finished game loads");
    await page.locator(".bn-party").waitFor({ state: "visible" });
    await page.waitForTimeout(300);
    await noOverflow(page, `board-party@${w}x${h}`);
    await auditActiveScreen(page, `board-party@${w}x${h}`);
    const pb = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".bn-party button")].map((b) => b.getBoundingClientRect().bottom)));
    assert.ok(pb <= h + 1, `[party@${w}x${h}] the party's buttons end at ${Math.round(pb)}, below the fold`);
    // the whole party box sits inside its scrim (in short landscape the ⭐ row
    // once pushed it out of the field, past the fold)
    const pbox = await page.evaluate(() => { const b = document.querySelector(".bn-party__box").getBoundingClientRect(), o = document.querySelector(".bn-party").getBoundingClientRect(); return { b: b.bottom, t: b.top, ob: o.bottom, ot: o.top, haul: [...document.querySelectorAll(".bn-party__haul")].filter((x) => !x.hidden).length }; });
    assert.equal(pbox.haul, 2, `[party@${w}x${h}] fixture: both ⭐ hauls show`);
    assert.ok(pbox.t >= pbox.ot - 1 && pbox.b <= pbox.ob + 1, `[party@${w}x${h}] the party box (${Math.round(pbox.t)}..${Math.round(pbox.b)}) spills out of its scrim (${Math.round(pbox.ot)}..${Math.round(pbox.ob)})`);
  }
  // A ROTATION mid-game, and a tall window made short: the board must follow
  // the space it is given down as well as up. Every size above opened FRESH,
  // which a board sitting in the page's flow also passes — it held the field
  // at its old size, so turning the phone on its side scrolled 88px.
  try {
    await page.setViewportSize({ width: 834, height: 1112 });
    await page.evaluate(() => window.__BOARD.start("moon", "river", true, 3, 0));
    await page.locator("#screen-board-play").waitFor({ state: "visible" });
    for (const [w, h] of [[834, 1112], [320, 568], [390, 844], [844, 390], [390, 844]]) {
      await page.setViewportSize({ width: w, height: h });
      // the board re-lays out on the resize event: wait for THAT (a fixed
      // 300ms read the old layout on a starved live WebKit run, #531:
      // "929 in 568"), then hold it to the laws
      const measure = () => page.evaluate(() => {
        const fl = document.querySelector(".bn-field").getBoundingClientRect(), b = document.querySelector(".bn-board").getBoundingClientRect();
        return { sh: document.documentElement.scrollHeight, vh: innerHeight, l: b.left - fl.left, r: fl.right - b.right, t: b.top - fl.top, bt: fl.bottom - b.bottom };
      });
      let f = await measure();
      // (…and up to 20 seconds of it: GitHub's Safari once still had the page at its old height after five, in a test that took two minutes there)
      for (let k = 0; k < 200 && !(f.sh <= f.vh + 1 && Math.abs(f.l - f.r) <= 2 && Math.abs(f.t - f.bt) <= 2); k++) {
        await page.waitForTimeout(100);
        f = await measure();
      }
      assert.ok(f.sh <= f.vh + 1, `[turned to ${w}x${h}] the play screen scrolls: ${f.sh} in ${f.vh}`);
      assert.ok(f.l >= -1 && f.r >= -1 && f.t >= -1 && f.bt >= -1, `[turned to ${w}x${h}] the board leaves its field: ${JSON.stringify(f)}`);
      assert.ok(Math.abs(f.l - f.r) <= 2 && Math.abs(f.t - f.bt) <= 2, `[turned to ${w}x${h}] the board is not centred in its field: ${JSON.stringify(f)}`);
    }
  } finally {
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test("🕳️ Gobble Hole: its home, the game and the win screen fit, and every tap is big and apart — phone AND iPad", async () => {
  // Kid laws are fully ON in this world (unlike the fort). The play screen is a
  // canvas that sizes itself to its field, so the page must never scroll in
  // portrait — a drag is the whole game, and a page that moves under the
  // finger is the one thing it must not do.
  for (const [w, h] of [[390, 844], [320, 568], [834, 1112]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    await showScreen(page, "#hole-home", "#screen-hole-home");
    await noOverflow(page, `hole-home@${w}x${h}`);
    await auditActiveScreen(page, `hole-home@${w}x${h}`);
    // a land's page (§17): its doors, the same laws
    await showScreen(page, "#hole-land-town", "#screen-hole-land");
    await noOverflow(page, `hole-land@${w}x${h}`);
    await auditActiveScreen(page, `hole-land@${w}x${h}`);
    await page.evaluate(() => window.__HOLE.start("party", {}));
    await showScreen(page, "#hole-play", "#screen-hole-play");
    await page.waitForTimeout(300);
    // a fresh place opens with a look at the whole island; end it, as a
    // finger would, so every point below is worked out in the view he plays in
    await page.evaluate(() => window.__HOLE.snap());
    await noOverflow(page, `hole-play@${w}x${h}`);
    await auditActiveScreen(page, `hole-play@${w}x${h}`);
    const fit = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, vh: innerHeight,
      field: document.querySelector(".hole-field").getBoundingClientRect().height }));
    assert.ok(fit.sh <= fit.vh + 1, `hole-play@${w}x${h}: the page must not scroll in portrait (${fit.sh} > ${fit.vh})`);
    assert.ok(fit.field >= 200, `hole-play@${w}x${h}: the field gets a real share of the screen (${Math.round(fit.field)}px)`);
    // A TOUCH drag moves Gobble (pointer events, as a finger sends them). It is
    // measured in THREE separable parts, because on real WebKit the one-number
    // version failed with "0.0 units" and nothing else (CI run #500), which
    // cannot tell a dead input path from a frame loop that never ticks:
    //   1. INPUT  — the finger's pointer events re-aim Gobble. Synchronous: no
    //               frame has to run for the engine's target to move.
    //   2. LOOP   — the page's own frame loop steps the game on this engine.
    //               Polled up to a few seconds, never a fixed sleep: a slow
    //               headless frame rate is not the thing under test.
    //   3. MOTION — so he glides to where the finger went.
    // Each assertion carries the whole record, including whether this page
    // runs animation frames AT ALL (an independent probe, not the game's own
    // loop) and whether the document reports itself visible.
    const d = await page.evaluate(async () => {
      const H = window.__HOLE, st = H.state(), h = st.hole, cv = document.querySelector(".hole-canvas");
      // drag from Gobble up by 30% of the view (the place is several screens
      // tall now, so a fraction of the WORLD would be off the screen)
      const a = H.toScreen(h.x, h.y), b = H.toScreen(h.x, h.y - H.camera().span * 0.3);
      const ev = (type, p) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 11, isPrimary: true, pointerType: "touch",
        clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
      const out = { vis: document.visibilityState, running: H.running(), y0: h.y, ty0: h.ty };
      out.rafIn500ms = await new Promise((r) => {
        let n = 0; const t0 = performance.now();
        const f = () => { n++; if (performance.now() - t0 < 500) requestAnimationFrame(f); else r(n); };
        requestAnimationFrame(f);
        setTimeout(() => r(n), 2500);
      });
      ev("pointerdown", a);
      for (let i = 1; i <= 6; i++) ev("pointermove", { x: a.x, y: a.y + ((b.y - a.y) * i) / 6 });
      out.ty1 = h.ty;
      const tick0 = st.tick, t0 = performance.now();
      // (up to 15s: the loop stops waiting at 20 steps, so a healthy engine
      // pays nothing; a starved live WebKit run, #531, managed 7 in 6s)
      while (st.tick - tick0 < 20 && performance.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 50));
      out.ticks = st.tick - tick0;
      out.ms = Math.round(performance.now() - t0);
      ev("pointerup", b);
      out.y1 = h.y;
      out.sameRun = H.state() === st;
      out.runningEnd = H.running();
      out.visEnd = document.visibilityState;
      out.playHiddenEnd = document.getElementById("screen-hole-play").hidden;
      out.hash = location.hash;
      return out;
    });
    d.focus = await page.evaluate(() => document.hasFocus());
    if (!(d.ty0 - d.ty1 > 5)) {
      // Diagnostic ONLY (it runs just before the INPUT assertion fails): does
      // a TRUSTED pointer — the browser's own input path, not a synthetic
      // event — re-aim him? That separates "this engine does not deliver a
      // constructed PointerEvent" from "the handler is broken".
      const p = await page.evaluate(() => {
        const H = window.__HOLE, st = H.state(), hh = st.hole;
        return { a: H.toScreen(hh.x, hh.y), b: H.toScreen(hh.x, hh.y - H.camera().span * 0.3), ty: hh.ty };
      });
      await page.mouse.move(p.a.x, p.a.y);
      await page.mouse.down();
      await page.mouse.move(p.b.x, p.b.y, { steps: 6 });
      d.trustedRetarget = p.ty - (await page.evaluate(() => window.__HOLE.state().hole.ty));
      await page.mouse.up();
    }
    const why = JSON.stringify(d);
    assert.ok(d.sameRun, `hole-play@${w}x${h}: fixture — the run must not be replaced mid-drag: ${why}`);
    assert.ok(d.ty0 - d.ty1 > 5, `hole-play@${w}x${h}: a touch drag must re-aim Gobble (INPUT): ${why}`);
    assert.ok(d.ticks >= 20, `hole-play@${w}x${h}: the frame loop must step the game on this engine (LOOP): ${why}`);
    assert.ok(d.y0 - d.y1 > 5, `hole-play@${w}x${h}: …so Gobble glides where the finger went (MOTION): ${why}`);
    // the win screen
    await page.evaluate(() => window.__HOLE.autoplay(60 * 120));
    await page.locator(".hole-win").waitFor({ state: "visible", timeout: 5000 });
    await noOverflow(page, `hole-win@${w}x${h}`);
    await auditActiveScreen(page, `hole-win@${w}x${h}`);
    // The buttons must be ON SCREEN with no scrolling at all — not "the box
    // overflows, so it can be scrolled to" (overflow is not reachability, a
    // proxy this repo has paid for; and a four-year-old will not scroll a
    // dialog to find what to tap next). Measured: with the wall first, the
    // buttons sat below the fold at 320x568.
    const btn = await page.evaluate(() => [".hole-again", ".hole-next"].map((q) => {
      const b = document.querySelector(q).getBoundingClientRect();
      const box = document.querySelector(".hole-win__box").getBoundingClientRect();
      return { q, top: Math.round(b.top), bottom: Math.round(b.bottom), boxBottom: Math.round(box.bottom), vh: innerHeight };
    }));
    for (const b of btn) {
      assert.ok(b.bottom <= b.boxBottom && b.bottom <= b.vh && b.top >= 0,
        `hole-win@${w}x${h}: ${b.q} must be visible without scrolling (it spans ${b.top}..${b.bottom}, the box ends at ${b.boxBottom}, the screen at ${b.vh})`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
});

// A notched iPhone opened from its home screen (how Josh plays — no URL bar)
// lays the page out under its status bar and home indicator: the topbar takes
// the top inset (env(safe-area-inset-top)) and #screens the bottom one. No
// browser here can emulate a notch, so a test that means "on the real phone"
// adds the same padding the device would. A plain 390x844 viewport is not the
// phone: Gobble's home measured ZERO slack there, which on a real iPhone 12-15
// put most of its last row of doors below the fold.
async function freshPage(w, h, inset) {
  const ctx = await browser.newContext(engine === "webkit"
    ? { viewport: { width: w, height: h }, hasTouch: true, isMobile: true }
    : { ...IPHONE, viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => pageErrors.push(String(e)));
  await p.goto(baseURL, { waitUntil: "load" });
  if (inset && (inset[0] || inset[1])) {
    await p.addStyleTag({ content: `.topbar{padding-top:calc(${inset[0]}px + 10px)!important}` +
      `#screens{padding-bottom:calc(${inset[1]}px + 16px)!important}` +
      // on a phone a menu's bar (and a game's) starts under the inset itself, not under the topbar
      `@media (max-width:599px){body.nav-bar #screens,body.in-game:not(.td-mode) #screens{padding-top:calc(${inset[0]}px + 16px)!important}}` });
  }
  return { ctx, p };
}

test("🕳️ Gobble's WIN box shows the cheer AND 🔁/▶ with no scrolling at EVERY size — a phone on its side, a small phone, a status bar — and the meter is a real bar", async () => {
  // The box sits over the FIELD (so 🏠 and 👂 stay usable), so it only gets the
  // field's height, and the full layout is ~330px tall. The shipped check ran
  // at 390x844, 320x568 and 834x1112 only — the sizes where it fits — while at
  // 844x390 the field is 270px and 🔁/▶ sat wholly below the box's fold, at
  // 568x320 the treasures did too, and a 320x568 phone opened from its home
  // screen lost 20px to its status bar and cut the buttons as well. A
  // four-year-old will not scroll a dialog to find what to tap next (the law
  // the check above states), so a short screen gets a compact box (main.css).
  // A viewport list IS the test: these are the sizes where the two states differ.
  // [w, h, [topInset, bottomInset]]
  const SIZES = [[320, 480, [0, 0]], [320, 568, [20, 0]], [568, 320, [0, 0]], [667, 375, [0, 0]],
    [844, 390, [0, 21]], [932, 430, [0, 21]], [390, 844, [47, 34]], [402, 874, [62, 34]], [834, 1112, [24, 20]], [1024, 768, [24, 20]]];
  for (const [w, h, inset] of SIZES) {
    const { ctx, p } = await freshPage(w, h, inset);
    try {
      const at = `${w}x${h}${inset[0] || inset[1] ? " +inset " + inset.join("/") : ""}`;
      await p.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
      await showScreen(p, "#hole-play", "#screen-hole-play");
      await p.evaluate(() => window.__HOLE.start("party", {}));
      // The growth meter: at 320 wide its bar was 14px — nothing to read
      // progress off. Its own Gobble face steps aside on the narrowest phones.
      const track = await p.evaluate(() => document.querySelector(".hole-meter__track").getBoundingClientRect().width);
      assert.ok(track >= 48, `${at}: the growth meter's bar must be a real bar (${Math.round(track)}px)`);
      const r = await p.evaluate(() => window.__HOLE.autoplay(60 * 400));
      assert.ok(r && r.done, `${at}: fixture — the bot finishes the party`);
      await p.locator(".hole-win").waitFor({ state: "visible", timeout: 6000 });
      await p.waitForTimeout(350);
      const m = await p.evaluate(() => {
        const box = document.querySelector(".hole-win__box").getBoundingClientRect();
        const vh = document.documentElement.clientHeight;
        const out = { box: [Math.round(box.top), Math.round(box.bottom)], vh, parts: [] };
        for (const q of [".hole-win__cheer", ".hole-win__count", ".hole-win__gold", ".hole-again", ".hole-next"]) {
          const e = document.querySelector(q);
          if (!e || e.hidden) { out.parts.push({ q, absent: true }); continue; }
          const b = e.getBoundingClientRect();
          out.parts.push({ q, top: Math.round(b.top), bottom: Math.round(b.bottom),
            ok: b.top >= box.top - 0.5 && b.bottom <= box.bottom + 0.5 && b.bottom <= vh + 0.5 && b.top >= -0.5 });
        }
        return out;
      });
      for (const part of m.parts) {
        if (part.absent) {
          // Treasures are optional (a win can find none); the rest never are.
          assert.equal(part.q, ".hole-win__gold", `${at}: ${part.q} must be there`);
          continue;
        }
        assert.ok(part.ok, `${at}: ${part.q} must be on screen with no scrolling — it spans ${part.top}..${part.bottom}, ` +
          `the box ${m.box[0]}..${m.box[1]}, the screen ends at ${m.vh}`);
      }
      assert.ok(m.parts.filter((x) => !x.absent).length >= 4, `${at}: fixture — the cheer, the count and both buttons were measured`);
    } finally { await ctx.close(); }
  }
});

test("🕳️ Gobble's home: every LAND door on the FIRST screen at every size, notch included; and every land's page an even grid of kid-sized doors — all on one iPad screen either way up, three full rows on a phone that scrolls (never sideways) to the last — every name inside its door", async () => {
  // Since the owner doubled the places again (2026-10-08: 48) the home is the
  // LANDS (§17), each a big picture door; a land's page holds its places —
  // and since Hero Night (2026-10-14, §19) a fifth land of six, so the home
  // is three doors over two and Hero Night's page is three across. On
  // an iPad — Josh's own device — every door of a land is on one screen, in
  // portrait AND on its side; on a phone a land's page may scroll (as Josh's
  // own launcher does), but never sideways, its first screen shows at least
  // three full rows, and the last door is reachable. The insets are the real
  // ones (no browser emulates a notch): a status bar above the topbar, a home
  // indicator below.
  // [w, h, [topInset, bottomInset]]
  const PHONES = [[320, 568, [20, 0]], [360, 640, [0, 0]], [375, 667, [20, 0]], [375, 812, [50, 34]], [390, 844, [47, 34]],
    [393, 852, [59, 34]], [402, 874, [62, 34]], [414, 896, [48, 34]], [430, 932, [59, 34]]];
  const TABLETS = [[768, 1024, [20, 0]], [810, 1080, [24, 20]], [834, 1112, [24, 20]], [1024, 1366, [24, 20]],
    [1024, 768, [24, 20]], [1194, 834, [24, 20]]];
  const doorsOn = ({ bottomInset, sel }) => {
    const vh = document.documentElement.clientHeight;
    const els = [...document.querySelectorAll(sel)].filter((b) => b.getClientRects().length > 0);
    const R = els.map((b) => b.getBoundingClientRect());
    // ROWS: each row of doors, and whether it spans the whole grid. Five
    // lands are three over two (§19), so "the count divides the columns" is
    // no law for the home; the law is that no row is ragged — every row
    // runs from the grid's left edge to its right, its doors all one width.
    const grid = els.length ? els[0].parentElement.getBoundingClientRect() : null;
    const byRow = new Map();
    for (const r of R) { const k = Math.round(r.top); if (!byRow.has(k)) byRow.set(k, []); byRow.get(k).push(r); }
    const ragged = [...byRow.values()].filter((row) => {
      const l = Math.min(...row.map((r) => r.left)), rt = Math.max(...row.map((r) => r.right));
      const ws = row.map((r) => r.width);
      return Math.abs(l - grid.left) > 1.5 || Math.abs(rt - grid.right) > 1.5 || Math.max(...ws) - Math.min(...ws) > 1.5;
    }).map((row) => row.length + " doors");
    return { n: R.length, clear: vh - bottomInset, rows: byRow.size, ragged,
      cols: new Set(R.map((r) => Math.round(r.left))).size,
      last: Math.round(Math.max(...R.map((r) => r.bottom))),
      hidden: R.filter((r) => r.bottom > vh - bottomInset + 0.5).length,
      minSide: Math.round(Math.min(...R.map((r) => Math.min(r.width, r.height)))),
      // a name wider than its door (one long word cannot wrap) spills out of
      // it: "Supermarket" did on every phone and on a 768 iPad
      spill: els.map((d) => d.querySelector(".hole-door__label, .hole-land__label")).filter((l) => {
        const d = l.parentElement.getBoundingClientRect(), r = l.getBoundingClientRect();
        return l.scrollWidth > l.clientWidth + 0.5 || r.left < d.left - 0.5 || r.right > d.right + 0.5;
      }).map((l) => l.textContent),
      // …and ROOM: a name that only JUST fits here spills on a device whose
      // font is a little wider ("Chocolate" fit a 320px door by half a pixel).
      // The tightest name: its widest word against its door's own content box.
      // Measured in the page's font AND in DejaVu Sans, keeping the WIDER: the
      // label is system-ui, which is Inter in the dev sandbox and DejaVu Sans
      // on CI's runner, about 10% wider — so "Chocolate" passed here with 7.8px
      // and failed on CI's real WebKit with 0.5. Where DejaVu Sans is not
      // installed the second measure falls back to the page's own font, so
      // this can only ever be stricter than measuring the page font alone.
      room: (() => {
        const c = document.createElement("canvas").getContext("2d");
        let best = { px: Infinity, name: "" };
        for (const b of els) {
          const l = b.querySelector(".hole-door__label, .hole-land__label");
          const cs = getComputedStyle(l), bs = getComputedStyle(b);
          const measure = (fam) => { c.font = cs.fontWeight + " " + cs.fontSize + " " + fam;
            return Math.max(...l.textContent.split(/\s+/).map((w2) => c.measureText(w2).width)); };
          const widest = Math.max(measure(cs.fontFamily), measure('"DejaVu Sans", ' + cs.fontFamily));
          const box = b.getBoundingClientRect().width - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight) -
            parseFloat(bs.borderLeftWidth) - parseFloat(bs.borderRightWidth);
          if (box - widest < best.px) best = { px: Math.round((box - widest) * 10) / 10, name: l.textContent };
        }
        return best;
      })(),
      // …and a LAND door's ⭐ count, which must stay on ONE line: in CI's
      // DejaVu Sans "⭐ 0 / 12" wrapped in an 85px door at 320 wide, every
      // door grew 16px, and the second row of lands fell below the fold of a
      // 320x568 phone (CI's real WebKit caught it; the sandbox's Inter fit).
      // Measured at its WORST — a finished land, "⭐ 12 / 12" — in both fonts.
      countRoom: (() => {
        const c = document.createElement("canvas").getContext("2d");
        let best = { px: Infinity, text: "", lines: 0 };
        for (const b of els) {
          const s = b.querySelector(".hole-land__stars");
          if (!s) continue;
          const cs = getComputedStyle(s), bs = getComputedStyle(b);
          const m = s.textContent.match(/(\d+)\s*\/\s*(\d+)/);
          const worst = m ? s.textContent.replace(m[1], m[2]) : s.textContent;
          const measure = (fam) => { c.font = cs.fontWeight + " " + cs.fontSize + " " + fam; return c.measureText(worst).width; };
          const wide = Math.max(measure(cs.fontFamily), measure('"DejaVu Sans", ' + cs.fontFamily));
          const box = b.getBoundingClientRect().width - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight) -
            parseFloat(bs.borderLeftWidth) - parseFloat(bs.borderRightWidth);
          best.lines = Math.max(best.lines, Math.round(s.getBoundingClientRect().height / parseFloat(cs.fontSize)));
          if (box - wide < best.px) Object.assign(best, { px: Math.round((box - wide) * 10) / 10, text: worst });
        }
        return best;
      })() };
  };
  const LANDS = await page.evaluate(() => window.HoleData.LANDS);
  for (const [w, h, inset] of [...PHONES, ...TABLETS]) {
    const { ctx, p } = await freshPage(w, h, inset);
    try {
      const at = `${w}x${h} +inset ${inset.join("/")}`;
      await p.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
      // THE HOME: the lands
      await showScreen(p, "#hole-home", "#screen-hole-home");
      await p.evaluate(() => scrollTo(0, 0));
      const m = await p.evaluate(doorsOn, { bottomInset: inset[1], sel: ".hole-land" });
      const hero = await p.evaluate(() => Math.round(document.querySelector(".hole-hero").getBoundingClientRect().height));
      assert.equal(m.n, LANDS.length, `${at}: one door per land`);
      assert.deepEqual(m.ragged, [], `${at}: every row of land doors spans the whole grid, its doors one width (${m.n} doors in ${m.rows} rows)`);
      assert.ok(m.rows <= 2, `${at}: the land doors are at most two rows (${m.rows})`);
      // the home's doors are narrower three to a row (§19): every land's name
      // still has room in its door, in a device's wider font too
      assert.ok(m.room.px >= 3, `${at}: every land's longest word has room to spare in its door — "${m.room.name}" has ${m.room.px}px (a wider device font would break it)`);
      assert.equal(m.countRoom.lines, 1, `${at}: every land's ⭐ count is on ONE line (the tallest took ${m.countRoom.lines})`);
      assert.ok(m.countRoom.px >= 3, `${at}: a land's ⭐ count fits its door on one line even when the land is finished — "${m.countRoom.text}" has ${m.countRoom.px}px (in CI's DejaVu Sans it wrapped, and the doors fell below the fold)`);
      await auditActiveScreen(p, `hole-home@${at}`);
      await noOverflow(p, `hole-home@${at}`);
      assert.ok(m.minSide >= 75, `${at}: big land doors (${m.minSide}px)`);
      assert.deepEqual(m.spill, [], `${at}: every land's name stays inside its door`);
      assert.equal(m.hidden, 0, `${at}: every land door is on the first screen, clear of the home indicator — ${m.hidden} end below ${m.clear} (the last at ${m.last})`);
      // The control both ways: Gobble's picture (under the doors) stays only
      // where it fits WITH every door — a tall phone or a tall tablet, upright —
      // and steps aside elsewhere
      if (h > w && (w >= 600 ? h >= 1040 : h >= 840)) assert.ok(hero > 0, `${at}: a tall screen keeps Gobble's picture on the home`);
      else assert.equal(hero, 0, `${at}: Gobble's picture steps aside for the doors`);
      // The grown-ups ⚙️ (start Gobble Hole over): on the home AFTER the last
      // land door, never between doors, and reachable at every size. It is
      // adult-only (data-adult), so the kid audit above skips it; this is what
      // checks it is there at all.
      const g = await p.evaluate(() => {
        const b = document.getElementById("hole-reset"), r = b.getBoundingClientRect();
        const lastDoor = Math.max(...[...document.querySelectorAll(".hole-land")].map((d) => d.getBoundingClientRect().bottom));
        return { below: Math.round(r.top - lastDoor), left: r.left, right: r.right, vw: document.documentElement.clientWidth };
      });
      assert.ok(g.below >= 16, `${at}: the grown-ups ⚙️ sits after the last land door (${g.below}px below it)`);
      assert.ok(g.left >= 0 && g.right <= g.vw, `${at}: the grown-ups ⚙️ is inside the screen`);
      // A grown-up scrolls to the end of the page to reach it — not
      // scrollIntoViewIfNeeded, which does nothing for a button already
      // inside the viewport, even one sitting under the home indicator (an
      // 810x1080 iPad left it 3px in that strip until scrolled)
      await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const gb = await p.locator("#hole-reset").boundingBox();
      assert.ok(gb && gb.y >= 0 && gb.y + gb.height <= h - inset[1] + 0.5,
        `${at}: at the end of the page the grown-ups ⚙️ is all on screen, clear of the home indicator (${gb && Math.round(gb.y)}..${gb && Math.round(gb.y + gb.height)})`);
      // EVERY LAND's page
      for (const ld of LANDS) {
        await showLand(p, ld);
        await p.evaluate(() => scrollTo(0, 0));
        const d = await p.evaluate(doorsOn, { bottomInset: inset[1], sel: "#screen-hole-land .hole-door" });
        const lat = `${at} ${ld.id}`;
        assert.equal(d.n, ld.places.length, `${lat}: one door per place in the land`);
        assert.equal(d.n % d.cols, 0, `${lat}: the grid fills evenly (${d.n} doors in ${d.cols} columns)`);
        assert.deepEqual(d.ragged, [], `${lat}: no row of doors is ragged`);
        await auditActiveScreen(p, `hole-land@${lat}`);
        await noOverflow(p, `hole-land@${lat}`);
        assert.ok(d.minSide >= 75, `${lat}: kid-sized doors (${d.minSide}px)`);
        assert.deepEqual(d.spill, [], `${lat}: every place's name stays inside its door`);
        assert.ok(d.room.px >= 3, `${lat}: every place's longest word has room to spare in its door — "${d.room.name}" has ${d.room.px}px (a wider device font would break it)`);
        if (w >= 600) {
          assert.equal(d.hidden, 0, `${lat}: on an iPad every door of a land is on the first screen, clear of the home indicator — ${d.hidden} end below ${d.clear} (the last at ${d.last})`);
        } else {
          assert.ok(d.n - d.hidden >= Math.min(9, d.n), `${lat}: a phone's first screen shows at least three full rows (${d.n - d.hidden} of ${d.n})`);
          // the last door: the page scrolls to it
          const last = p.locator("#screen-hole-land .hole-door:not([hidden])").last();
          await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); // (scrollIntoViewIfNeeded leaves a door that is under the home bar)
          const r = await last.boundingBox();
          assert.ok(r && r.y >= 0 && r.y + r.height <= h - inset[1] + 0.5, `${lat}: scrolled to, the last door is all on screen (${r && Math.round(r.y)}..${r && Math.round(r.y + r.height)})`);
        }
      }
    } finally { await ctx.close(); }
  }
});

test("home launcher: no overflow + big well-spaced tiles at phone AND tablet sizes", async () => {
  // 768x1024 and 1024x768 are here because a viewport list IS the test — the
  // lesson this repo has now learned three times (the pad-under-CALL audit ran
  // at the only two sizes where the button happens to miss; the flex-gap law
  // guarded only main.css; the VS16 scan named its files by hand). Josh's real
  // device is an iPad and NOTHING measured it: the launcher grew in COLUMN
  // COUNT, so at 768, 810 and 834 wide it served SEVEN columns of 85x120px —
  // the same tile as a 320px phone, at maximum density, with 45-57px of dead
  // gutter each side.
  for (const [w, h] of [[390, 780], [320, 780], [768, 1024], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await showScreen(page, "#home", "#screen-home");
    await noOverflow(page, `home@${w}x${h}`);
    await auditActiveScreen(page, `home@${w}x${h}`);
  }
  // …and the tiles must actually get BIGGER, not just more numerous.
  const widthAt = async (w) => {
    await page.setViewportSize({ width: w, height: 1024 });
    await showScreen(page, "#home", "#screen-home");
    return page.evaluate(() => document.querySelector("#screen-home .tile").getBoundingClientRect().width);
  };
  const small = await widthAt(320), big = await widthAt(810);
  assert.ok(big >= small * 1.4,
    `on a tablet the tiles must SCALE, not just multiply — 320px gives ${Math.round(small)}px tiles and 810px gives ${Math.round(big)}px`);
});

test("EVERY category screen: no overflow + big well-spaced tiles at 320px", async () => {
  // Josh's categories route as #cat-<id>; 华丽's (#hl-cat-…) are audited in
  // their own test below, so enumerate only the tiles on HIS home grid.
  const cats = await page.evaluate(() => [...document.querySelectorAll("#screen-home .tile--cat")].map((t) => t.dataset.cat));
  assert.ok(cats.length >= 3, "expected several categories");
  for (const [w, h] of [[320, 780], [768, 1024]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const c of cats) {
      await showScreen(page, "#cat-" + c, `#screen-cat-${c}`);
      await noOverflow(page, `cat-${c}@${w}`);
      await auditActiveScreen(page, `cat-${c}@${w}`);
    }
  }
});

test("🌞 Today and 📊 Progress: no overflow + big well-spaced taps at phone AND tablet sizes", async () => {
  // Two screens on Josh's own home that NO size audit opened: the launcher
  // test walks #home, the category test walks #cat-*, and both of these were
  // added after them. A viewport list is the test, and so is a SCREEN list.
  // Today is a kid screen (three big game doors); Progress is the grown-up's,
  // so its own controls carry [data-adult] and the 75px kid floor skips them —
  // what binds there is that it never scrolls sideways.
  for (const [w, h] of [[390, 780], [320, 568], [834, 1112]]) {
    await page.setViewportSize({ width: w, height: h });
    await showScreen(page, "#today", "#screen-today");
    await noOverflow(page, `today@${w}x${h}`);
    await auditActiveScreen(page, `today@${w}x${h}`);
    const doors = await page.evaluate(() => document.querySelectorAll("#screen-today button, #screen-today a[href]").length);
    assert.ok(doors >= 3, `today@${w}: only ${doors} controls — the audit measured the wrong screen`);
    // The day's three are the three biggest things on the page, one per row:
    // on a 402 phone they used to be three ~123px tiles in one row, the rest of
    // the screen empty.
    const tiles = await page.evaluate(() => [...document.querySelectorAll("#screen-today .today__tile")]
      .map((t) => t.getBoundingClientRect().width / innerWidth));
    assert.equal(tiles.length, 3, `today@${w}: three tiles`);
    if (w < 600) assert.ok(tiles.every((f) => f >= 0.8), `today@${w}: each of the day's games is a whole-width card (${tiles.map((f) => f.toFixed(2))})`);
    await showScreen(page, "#progress", "#screen-progress");
    await noOverflow(page, `progress@${w}x${h}`);
    await auditActiveScreen(page, `progress@${w}x${h}`);
  }
});

test("EVERY game screen: no overflow + >=75px well-spaced targets at 320px", async () => {
  const ids = await gameIds();
  await page.setViewportSize({ width: 320, height: 780 });
  for (const id of ids) {
    await showScreen(page, "#" + id, `#screen-${id}`);
    await noOverflow(page, id);
    await auditActiveScreen(page, id);
    // the game's NAME may step aside on a narrow phone, but its ink may never
    // sit under a bar button (at 320 every title once ran under 👂)
    const under = await page.evaluate((i) => {
      const s = document.getElementById("screen-" + i);
      const t = s && s.querySelector(".game__title");
      if (!t) return null;
      const rg = document.createRange(); rg.selectNodeContents(t);
      // what is PAINTED: each line clipped to the title's own box (a name that
      // stepped aside is clipped to 1px and paints nothing)
      const box = t.getBoundingClientRect();
      const lines = [...rg.getClientRects()].map((r) => ({
        left: Math.max(r.left, box.left), right: Math.min(r.right, box.right),
        top: Math.max(r.top, box.top), bottom: Math.min(r.bottom, box.bottom),
      })).filter((r) => r.right - r.left > 2 && r.bottom - r.top > 2);
      const btns = [...document.querySelectorAll(".game__bar button, .topbar button")].filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect());
      for (const l of lines) for (const b of btns) if (l.right > b.left + 1 && l.left < b.right - 1 && l.bottom > b.top + 1 && l.top < b.bottom - 1) return t.textContent;
      return null;
    }, id);
    assert.equal(under, null, `[${id}] its title "${under}" sits under a bar button at 320px`);
  }
});

// Safari 14.0 (Josh's iPad floor) drops `gap` in a FLEX container. Setting it
// to `normal` on every computed-flex element is exactly that, and grid gap is
// left alone because it WORKS there.
const DROP_FLEX_GAP = () => {
  const scr = [...document.querySelectorAll(".screen")].find((x) => !x.hidden);
  if (!scr) return { n: 0, moved: 0 };
  const hit = [];
  for (const el of scr.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.display !== "flex" && cs.display !== "inline-flex") continue;
    if ((parseFloat(cs.rowGap) || 0) + (parseFloat(cs.columnGap) || 0) === 0) continue;
    if (el.children.length < 2 || el.offsetParent === null) continue;
    hit.push(el);
  }
  const span = () => hit.reduce((a, el) => { const r = el.getBoundingClientRect(); return a + r.width + r.height; }, 0);
  const before = span();
  for (const el of hit) {
    el.dataset.sim14 = "1";
    el.style.setProperty("row-gap", "normal", "important");
    el.style.setProperty("column-gap", "normal", "important");
  }
  return { n: hit.length, moved: Math.round(before - span()) };
};

const RESTORE_FLEX_GAP = () => {
  for (const el of document.querySelectorAll("[data-sim14]")) {
    el.style.removeProperty("row-gap");
    el.style.removeProperty("column-gap");
    delete el.dataset.sim14;
  }
};

test("no tap spacing may depend on a flex GAP — Safari 14.0 drops it (simulated)", async () => {
  // THE ALLOWLIST IS A CLAIM; this makes it a measurement. ~50 selectors are
  // exempt from the flex-gap ban as "purely decorative — the children are not
  // tappable", and TWO of those claims have already gone stale and shipped a
  // real defect: `.td-hud` stopped being "readouts, not tappable" the moment the
  // ⚙️ became a button, and `.glue__parts` was not decoration at all — it was
  // the ANSWER ANIMATION of "Two Words Make One", which therefore glued nothing
  // on Josh's iPad. An allowlist entry goes stale exactly like a comment, with
  // the difference that the guardrail then actively LOOKS AWAY.
  //
  // Every audit that could contradict such an entry runs in a browser where flex
  // gap WORKS, so a stale one is green in CI and flush on the real device. This
  // one asks the SAME question the audit above asks, with the platform simulated
  // — the move the Two Words Make One test makes by forcing `gap: normal`.
  //
  // Measured clean today across all 243 screens, so this is COVERAGE, not a fix.
  // It also catches a shape BOTH text laws are structurally blind to: a modifier
  // that flips `display` to flex while the gap lives in its BASE rule
  // (`.find__field--dense` was exactly that: four of its crowd in a row on a new
  // phone, five on an old one. Only the grid sets a gap there now).
  //
  // The FORT is deliberately not walked: its spacing standard is an adult 8px,
  // below this kid floor, and it measured 8.0 → 8.0 under the same simulation,
  // i.e. unchanged — so a clause here could only fire on its floor, not on a gap.
  //
  // MUTATION-PROVEN, and the first attempt was CONFOUNDED: turning `.choices`
  // from grid to flex fired this test AND the shipped 75px size clause, because
  // flex items shrink to content where grid tracks do not — so it proved nothing
  // about scope. The clean one changes only the spacing MECHANISM: `.sb__tiles`'
  // child margins become an allowlisted flex `gap: 16px`, which is byte-identical
  // on a modern browser. This test then reports `#sentence-build: tightest 0.0px
  // [choice sb__tile tap | choice sb__tile tap]` while BOTH shipped laws stay
  // green — the audit above because Chromium honours the gap, and the flex-gap
  // ban because the entry is allowlisted. That pair of controls IS the argument.
  //
  // RESTORE_FLEX_GAP is hygiene, not a proven clause: measured, neutering it
  // leaves the next audited screen green, because the simulation only ever
  // touches elements inside the VISIBLE screen. Said plainly rather than implied.
  //
  // REDUCED MOTION IS LOAD-BEARING, and it cost a red verify-live to learn.
  // Run #445 failed here with `#copy-beat: tightest 12.0px [cb__drum tap
  // cb__drum--hit | cb__drum tap]` — the `--hit` class naming a 300ms
  // `cbHit` bounce to scale(1.18) that had eaten 4px of a 16px GRID gap. That
  // is not this test's subject (grid gap works on Safari 14, and the sim never
  // touches a grid container): it is a transient animation frame, and this repo
  // has already REJECTED exactly that as a finding on 照样敲 — "the documented
  // law is about a PERSISTENT lit pad she has to aim around; a 300ms feedback
  // bounce is not the same thing". Sampling it is noise, and it only ever
  // reproduced under the live site's latency. Emulating reduced motion turns
  // the animation off (main.css already gates `.cb__drum--hit` there) so this
  // measures the STATIC layout, which is the only thing a platform-feature
  // question is about. NOTE the shipped audit above samples at an arbitrary
  // moment too and has the same latent exposure; it has never been observed to
  // hit it, and blanket-disabling motion there would hide a persistent lit
  // state implemented as an animation, so it is left alone deliberately.
  const ids = await gameIds();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  let moved = 0, containers = 0;
  const tight = [];
  for (const hash of ["#home", "#stickers", "#hl-home", ...ids.map((i) => "#" + i)]) {
    await showScreen(page, hash, "#screen" + hash.replace("#", "-"));
    try {
      const shift = await page.evaluate(DROP_FLEX_GAP);
      containers += shift.n;
      if (shift.moved > 0) moved += 1;
      const { overlaps, worst, who } = tightestGap(await page.evaluate(TAP_BOXES));
      if (overlaps > 0 || worst < MIN_GAP) {
        tight.push(`${hash}: ${overlaps} overlaps, tightest ${isFinite(worst) ? worst.toFixed(1) : "n/a"}px [${who}]`);
      }
    } finally {
      await page.evaluate(RESTORE_FLEX_GAP);
    }
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.deepEqual(tight, [],
    `these screens lose their tap spacing when flex gap is dropped, so they are flush on Josh's iPad while every headless browser shows them fine:\n  ${tight.join("\n  ")}`);
  // NON-VACUITY: a simulation that changes nothing would report a clean sweep
  // forever. Measured, 439 gapped flex containers exist and 241 of 245 screens
  // genuinely move under it (worst shrink 82px), so the bar is a separation from
  // zero rather than a number sitting beside the value.
  assert.ok(moved >= 100 && containers >= 200,
    `the simulation must actually reproduce the platform \u2014 only ${moved} screens moved and ${containers} gapped flex containers were seen; it is measuring nothing`);
});

// Safari 14.0 has NO `aspect-ratio` (it arrived in Safari 15). Forcing it to
// `auto` on every element is exactly that.
const DROP_ASPECT_RATIO = () => {
  const scr = [...document.querySelectorAll(".screen")].find((x) => !x.hidden);
  if (!scr) return 0;
  let n = 0;
  for (const el of scr.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (!cs.aspectRatio || cs.aspectRatio === "auto") continue;
    el.dataset.arsim = "1";
    el.style.setProperty("aspect-ratio", "auto", "important");
    n += 1;
  }
  return n;
};

const RESTORE_ASPECT_RATIO = () => {
  for (const el of document.querySelectorAll("[data-arsim]")) {
    el.style.removeProperty("aspect-ratio");
    delete el.dataset.arsim;
  }
};

test("no tap SIZE may depend on aspect-ratio — Safari 14.0 has none (simulated)", async () => {
  // The shipped text law requires every aspect-ratio cell to pair a real height
  // fallback, because `.tg__cell` once shipped `min-height: 0` and rendered as
  // invisible untappable strips on the real device. That law checks a fallback
  // EXISTS. It cannot check the fallback leaves a TAPPABLE box — and a
  // min-height fallback can only ever fix the HEIGHT.
  //
  // Measured, that gap was live: `.dig__patch` is square only because
  // aspect-ratio transfers its 84px min-height into a min-WIDTH, which inflates
  // its grid tracks from 56px to 84px. Drop aspect-ratio and Dino Dig's NINE
  // patches — the game's only tap targets — render 56x84 at every width, under
  // the 75px law, with every shipped test green. Fixed by giving the grid fixed
  // 84px tracks; this asks the question that found it.
  //
  // Reduced motion for the same reason as its flex-gap sibling: a transient
  // `scale()` cue moves a SIZE as readily as it moves a gap, and an animation
  // frame is not what a platform-feature question is asking about.
  const ids = await gameIds();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  let cells = 0, screens = 0;
  const bad = [];
  for (const hash of ["#home", "#stickers", "#hl-home", ...ids.map((i) => "#" + i)]) {
    await showScreen(page, hash, "#screen" + hash.replace("#", "-"));
    try {
      const n = await page.evaluate(DROP_ASPECT_RATIO);
      cells += n;
      if (n > 0) screens += 1;
      if (n === 0) continue;
      const small = await page.evaluate((min) => {
        const out = [];
        for (const el of document.querySelectorAll("button, a[href], [role='button']")) {
          if (el.hidden || el.closest("[hidden]") || el.closest("[data-adult]") || el.offsetParent === null) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue;
          if (r.width < min || r.height < min) out.push(((el.id || el.className) + "").slice(0, 32) + ":" + Math.round(r.width) + "x" + Math.round(r.height));
        }
        return out;
      }, MIN_TAP);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (small.length || overflow > 1) bad.push(`${hash}: ${n} aspect-ratio cells, overflow ${overflow}, under ${MIN_TAP}px: ${small.slice(0, 5).join(", ")}`);
    } finally {
      await page.evaluate(RESTORE_ASPECT_RATIO);
    }
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.deepEqual(bad, [],
    `these collapse on Josh's iPad, where aspect-ratio does nothing:\n  ${bad.join("\n  ")}`);
  // NON-VACUITY: measured, 358 aspect-ratio elements exist across 17 screens.
  // The FORT is not walked because it declares none at all, so a clause there
  // could not fire.
  assert.ok(cells >= 100 && screens >= 8,
    `the simulation must actually reproduce the platform — only ${cells} aspect-ratio cells on ${screens} screens; it is measuring nothing`);
});

// DERIVED: every @keyframes whose peak scale exceeds 1, and every rule that
// plays it. 19 of them ship, from fwBurst's 1.9 down to mbNuzzle's 1.06 — so
// "a transient cue transiently grows a tap target" is a design LANGUAGE, not a
// one-off, and it must be asked as a question over the whole language.
//
// NO cue is exempt, deliberately. `pointer-events: none` looks like the obvious
// exemption — `.lh__balloon--pop` is the widest cue in the app (1.25, taking
// Letter Hunt's 16px gap to 3.2px) and is inert for its whole life — but it
// clears the law on its own, so exempting it would add a branch no mutation can
// fire. The inertness is why 3.2px is not alarming, not why it passes.
function scaleCues() {
  const cues = [];
  for (const file of ["styles/main.css", "styles/td.css"]) {
    const css = fs.readFileSync(path.join(__dirname, "..", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const peaks = new Map();
    const kf = /@keyframes\s+([A-Za-z0-9_-]+)\s*\{/g;
    let m;
    while ((m = kf.exec(css))) {
      let i = kf.lastIndex, depth = 1;
      while (i < css.length && depth > 0) { if (css[i] === "{") depth++; else if (css[i] === "}") depth--; i++; }
      let peak = 0;
      for (const fn of css.slice(kf.lastIndex, i - 1).match(/\bscale(?:3d|X|Y)?\([^)]*\)/g) || [])
        for (const n of fn.match(/[-\d.]+/g) || []) { const v = parseFloat(n); if (Number.isFinite(v) && v > peak) peak = v; }
      if (peak > 1) peaks.set(m[1], peak);
    }
    const rule = /([^{}]+)\{([^{}]*)\}/g;
    while ((m = rule.exec(css))) {
      const raw = m[1].trim().replace(/\s+/g, " "), body = m[2];
      if (raw.startsWith("@") || /^(\d+%|from|to)\b/.test(raw)) continue;
      const use = body.match(/animation(?:-name)?\s*:\s*([^;]*)/);
      if (!use) continue;
      for (const [name, peak] of peaks) {
        if (!new RegExp("\\b" + name + "\\b").test(use[1])) continue;
        for (const sel of raw.split(",")) cues.push({ sel: sel.trim(), peak, name });
      }
    }
  }
  // the element a cue is ADDED to: the last compound, each class with its
  // `--modifier` stripped (`.cb__drum--hit` is put on a `.cb__drum`).
  for (const c of cues)
    c.base = "." + c.sel.split(/\s+/).pop().split(".").filter(Boolean)
      .map((x) => x.replace(/--[a-z0-9-]+$/i, "")).join(".");
  return cues;
}

test("no transient scale cue may make two tap targets OVERLAP", async () => {
  // MEASURED FIRST, and the result is why this asserts OVERLAP and not the 14px
  // spacing floor. NINE cues land on a live tap target in a gapped grid and
  // every one of them crosses that floor while it plays:
  //
  //   .lh__balloon--pop 3.2px · .cb__drum--hit 7.7 · .plant__supply--use 10.3
  //   .sort__bin--hit 10.9 · .song__note--play 11.9 · .grandma__cell--found 12.2
  //   .mb__mama--nuzzle 12.7 · .body__zone--hit 12.8 · .ord__animal--hop 12.9
  //                                          (all from 16.0, across 24 screens)
  //
  // That is NOT a defect, and the mechanism is the whole reason: the spacing
  // floor exists so a finger aimed at B cannot land on A, and a grow moves only
  // A — B's box never moves, so a tap aimed at B still lands on B. The grown
  // element claims DEAD GAP, nothing else. Verified per handler that a stray tap
  // in that dead space is harmless: the popped balloon is `pointer-events: none`,
  // the drum forgives a re-hit within 350ms, the sort bin and the body zone are
  // rebuilt in the same tick (their cue never even paints), grandma-helper
  // returns early on a consumed cell, and team-song / plant-care / ordinal-line
  // / mama-baby answer with api.tryAgain, which RULE 5 makes a no-loss bump.
  //
  // An OVERLAP is the different thing: there a finger aimed at B's edge really
  // does land on A. It measures clean on all 26 checks, with the closest cue
  // 3.2px short of it (lhPop would have to go 1.25 -> ~1.32, cbHit 1.18 ->
  // ~1.35), so this is the neighbouring law that measures true-for-all — and
  // the population is DERIVED, so a 20th keyframe, or a cue added to a tighter
  // grid than any that ships today, inherits it without this test being edited.
  //
  // Its two sibling simulations emulate reduced motion because they sample the
  // layout at an arbitrary moment; this one does NOT need to, and the reason is
  // worth stating rather than leaving as an inconsistency: it kills transitions
  // outright, and it takes the before and after reads inside ONE synchronous
  // evaluate, where the animation clock cannot advance between them.
  const cues = scaleCues();
  assert.ok(cues.length >= 15,
    `the cue derivation must find the app's scale keyframes — saw ${cues.length}`);
  const ids = await gameIds();
  await page.setViewportSize({ width: 390, height: 844 });
  const bad = [];
  let checks = 0, matched = 0, moved = 0;
  for (const hash of ["#home", "#stickers", "#hl-home", ...ids.map((i) => "#" + i)]) {
    await showScreen(page, hash, "#screen" + hash.replace("#", "-"));
    const r = await page.evaluate(({ cues, boxFn }) => {
      // eslint-disable-next-line no-new-func
      const TAP = new Function("return (" + boxFn + ")")();
      const scr = [...document.querySelectorAll(".screen")].find((s) => !s.hidden);
      if (!scr) return { checks: 0, matched: 0, rows: [] };
      const tapSet = new Set(scr.querySelectorAll("button, a[href], [role='button']"));
      const out = { checks: 0, matched: 0, rows: [] };
      // Every `.choice` declares `transition: transform 0.08s`, and a transition
      // makes a geometry read return the value it is coming FROM — so setting
      // the scale reads as a no-op, and restoring it reads as still-scaled. Both
      // halves of that bit: the first hid five of the nine cues below, and the
      // second made a "before" captured after the loop report the SCALED box.
      // Killing transitions for the whole screen removes the class.
      // …and animations too: a drum still bouncing from the game's own demo is scaled ALREADY,
      // and two neighbours caught in the same bounce read as an overlap no cue makes.
      const off = document.createElement("style");
      off.textContent = "*{transition:none!important;animation:none!important}";
      document.head.appendChild(off);
      try {
        const base = TAP(); // measured BEFORE anything is scaled
        for (const c of cues) {
          let els;
          try { els = [...scr.querySelectorAll(c.base)].filter((e) => tapSet.has(e) && e.offsetParent); } catch (e) { continue; }
          if (!els.length) continue;
          out.checks += 1; out.matched += els.length;
          const frames = [];
          for (const el of els) {
            const own = getComputedStyle(el).transform;
            const prev = el.style.transform;
            // COMPOSE, never replace: `.body__zone` carries its own
            // translate(-50%,-50%), and clobbering it moves the element 40px.
            el.style.transform = (own && own !== "none" ? own + " " : "") + "scale(" + c.peak + ")";
            frames.push(TAP());
            el.style.transform = prev;
          }
          out.rows.push({ sel: c.sel, peak: c.peak, n: els.length, base, frames });
        }
      } finally { off.remove(); }
      return out;
    }, { cues, boxFn: TAP_BOXES.toString() });
    checks += r.checks; matched += r.matched;
    for (const row of r.rows) {
      const b = tightestGap(row.base);
      let worst = Infinity, ov = b.overlaps, who = "";
      for (const f of row.frames) {
        const g = tightestGap(f);
        if (g.worst < worst) { worst = g.worst; who = g.who; }
        if (g.overlaps > ov) { ov = g.overlaps; who = g.who; }
      }
      if (worst < b.worst - 0.5) moved += 1;
      if (ov > b.overlaps)
        bad.push(`${hash}: ${row.sel} x${row.peak} makes ${ov - b.overlaps} tap target(s) OVERLAP (gap was ${b.worst.toFixed(1)}px) [${who}]`);
    }
  }
  assert.deepEqual(bad, [],
    `a cue that grows a tap target ONTO its neighbour steals a tap aimed at the neighbour:\n  ${bad.join("\n  ")}`);
  // NON-VACUITY, and the second clause is the load-bearing one: if the scale
  // stops applying (a transition left on, a `transform: none !important`), every
  // check passes forever while measuring nothing, and BOTH halves of that bit
  // here — a stray `transition` made the set read as a no-op AND made a restore
  // read as still-scaled. Measured once the games had pictures (a sorting bin's
  // sign and a letter balloon light up INSIDE their button now, so the button
  // itself no longer grows): 10 checks over 38 tap targets, of which 8 narrow a
  // gap. Without the transition kill it reads 4, so 6 is a separation, not a slack.
  assert.ok(checks >= 8 && matched >= 30,
    `the sweep must find the cues on real tap targets — only ${checks} checks over ${matched} targets`);
  assert.ok(moved >= 6,
    `the simulation must actually move the geometry — only ${moved} of ${checks} cue-checks narrowed a gap; it is measuring nothing`);
});

test("the Sticker Book: no overflow + >=75px well-spaced slots at phone AND tablet sizes", async () => {
  for (const w of [390, 320, 768, 1024]) {
    await page.setViewportSize({ width: w, height: 780 });
    await showScreen(page, "#stickers", "#screen-stickers");
    await noOverflow(page, `stickers@${w}`);
    await auditActiveScreen(page, `stickers@${w}`);
  }
});

test("the Buddy picker: no overflow + >=75px options at 390 and 320", async () => {
  for (const w of [390, 320]) {
    await page.setViewportSize({ width: w, height: 780 });
    await showScreen(page, "#home", "#screen-home");
    await page.locator(".buddy__pick").click();
    await page.locator(".buddyc").waitFor({ state: "visible" });
    await noOverflow(page, `buddyc@${w}`);
    await auditActiveScreen(page, `buddyc@${w}`); // the size audit covers the visible picker options
    await page.locator(".buddyc").evaluate((el) => { el.hidden = true; }); // close before the next screen
  }
});

test("华丽's screens: home, all 7 categories and her sticker book pass the audit at 390 & 320", async () => {
  // Her nav shells open directly now (the name gate was removed by request).
  const cats = await page.evaluate(() =>
    (window.HualiContent ? window.HualiContent.CATEGORIES : []).map((c) => c.id));
  assert.equal(cats.length, 7, "expected her 7 categories");
  for (const w of [390, 320, 768, 1024]) {
    await page.setViewportSize({ width: w, height: 780 });
    await showScreen(page, "#hl-home", "#screen-hl-home");
    await noOverflow(page, `hl-home@${w}`);
    await auditActiveScreen(page, `hl-home@${w}`);
    for (const c of cats) {
      await showScreen(page, "#hl-cat-" + c, `#screen-hl-cat-${c}`);
      await noOverflow(page, `hl-cat-${c}@${w}`);
      await auditActiveScreen(page, `hl-cat-${c}@${w}`);
    }
    await showScreen(page, "#hl-stickers", "#screen-hl-stickers");
    await noOverflow(page, `hl-stickers@${w}`);
    await auditActiveScreen(page, `hl-stickers@${w}`);
  }
  // Her navigation is READ, unlike Josh's. It shipped as the smallest text on
  // the whole site — 12.8px game titles and 15.2px category titles — for the
  // only person here who reads, while her in-game prompt was already sized up
  // to 18.4px. Chinese needs the size: stroke density, not cap height, is the
  // legibility limit. And a title that wraps mid-word ("麻将牌 / 艺") is worse
  // than a small one, which is what three columns produced at 390px.
  for (const w of [390, 320]) {
    await page.setViewportSize({ width: w, height: 780 });
    for (const id of ["#hl-home", "#hl-cat-" + cats[0]]) {
      await showScreen(page, id, "#screen-" + id.slice(1));
      const bad = await page.evaluate((sid) => {
        const out = [];
        for (const l of document.querySelectorAll("#screen-" + sid + " .tile__label")) {
          const fs = parseFloat(getComputedStyle(l).fontSize);
          const rng = document.createRange();
          rng.selectNodeContents(l);
          const lines = rng.getClientRects().length;
          if (fs < 16 || lines > 1) out.push(`${l.textContent} (${fs}px, ${lines} line${lines === 1 ? "" : "s"})`);
        }
        return out;
      }, id.slice(1));
      assert.equal(bad.length, 0,
        `${id}@${w}: every one of her tile labels must be >= 16px and fit on ONE line — ${bad.join("; ")}`);
    }
  }
});

test("a game is playable by touch (Odd-One-Out to a win)", async () => {
  await page.setViewportSize(IPHONE.viewport);
  await page.evaluate(() => { location.hash = "#odd-one-out"; });
  const screen = page.locator("#screen-odd-one-out");
  await screen.waitFor({ state: "visible" });
  let won = false;
  for (let i = 0; i < 60 && !won; i++) {
    won = await screen.evaluate((el) => el.dataset.won === "1");
    if (won) break;
    const correct = screen.locator('[data-correct="1"]').first();
    if ((await correct.count()) === 0) { await page.waitForTimeout(20); continue; }
    await correct.tap({ force: true });
    // A real child looks at each new round before tapping it. Without the pause
    // this loop is a hammer: framework.js swallows a real tap in the 350ms after
    // a round is won (the ECHO of the winning tap), and each swallowed tap
    // re-arms that window, so a bot tapping every few ms would never get in.
    await page.waitForTimeout(400);
  }
  assert.ok(won, "should be winnable by touch");
});

test("iOS touch hygiene: no accidental double-tap zoom, no long-press text selection", async () => {
  // Reported from real play: "sometimes when double tapping the screen will zoom
  // in and it's often hard to zoom back out", and "touch and hold will highlight
  // element as if it were text". Both came from the same gap — touch-action and
  // user-select were set on TAPPABLE elements only, so every gap between tiles,
  // every label and all the screen padding kept the iOS defaults, and that is
  // exactly where a stray double-tap lands.
  await page.goto(baseURL, { waitUntil: "load" });
  await page.waitForTimeout(200);
  const root = await page.evaluate(() => {
    const cs = (s) => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
    const b = cs("body"), h = cs("html");
    return { bodyTouch: b.touchAction, htmlTouch: h.touchAction, bodySel: b.webkitUserSelect || b.userSelect };
  });
  assert.equal(root.bodyTouch, "manipulation", "body must disable double-tap zoom page-wide");
  assert.equal(root.htmlTouch, "manipulation", "…and html, so the ancestor intersection cannot leave a gap");
  assert.equal(root.bodySel, "none", "a long-press on the page must not start a text selection");

  // The exemptions are the RISKY half of this fix: kill selection everywhere and
  // you silently break the only two flows that need a caret and the iOS paste
  // menu — the fort's 💾 Backup box (copy a save out, paste one back) and the
  // type-the-word "reset" gates. Losing paste there is worse than the bug fixed.
  const gate = await page.evaluate(() => {
    const el = document.createElement("input"); document.body.appendChild(el);
    const t = document.createElement("textarea"); document.body.appendChild(t);
    const r = { input: getComputedStyle(el).webkitUserSelect || getComputedStyle(el).userSelect,
                textarea: getComputedStyle(t).webkitUserSelect || getComputedStyle(t).userSelect };
    el.remove(); t.remove(); return r;
  });
  assert.equal(gate.input, "text", "text inputs keep selection — the reset gates must stay typeable");
  assert.equal(gate.textarea, "text", "textareas keep selection — the fort's Backup box must stay copy/pasteable");

  // …and the fort's canvas must KEEP the stricter value: it owns its own
  // gestures, and `none ∩ manipulation` is still `none`. A blanket `*` rule
  // would have loosened it, which is why this fix is scoped, not universal.
  await page.goto(baseURL + "#td-play", { waitUntil: "load" });
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__TD.resetSave(); window.__TD.newGame(1, { seed: 7 }); });
  await page.waitForTimeout(200);
  const canvas = await page.evaluate(() => getComputedStyle(document.querySelector(".td-canvas")).touchAction);
  assert.equal(canvas, "none", "the battlefield canvas still owns its gestures");
  await page.evaluate(() => { window.__TD.resetSave(); });
});

test("no uncaught page errors on mobile", () => {
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("; ")}`);
});

test("a game that asks you to COMPARE keeps the two things close, at every size", async () => {
  // 华丽 plays on an iPad, and 两幅找不同's whole task is comparing a top row with
  // a bottom row. The game stage is a grid whose auto rows STRETCH to fill a tall
  // screen — deliberate, and what stops a game stranding its play in the top
  // third — but it was three stage rows, so on 834x1112 the free space split
  // three ways and handed the one-line "▲ above · below ▼" label a 209px row:
  // measured 245x45 on a phone and 245x205 there, with the two pictures ~800px
  // apart and a big empty plate between them. The phone was fine, which is
  // exactly why 390/320 could not see it — a viewport list IS the test.
  //
  // Scoped on purpose. 127 of 240 games have a stretched stage row and for nearly
  // all of them that is the feature working; it is only a defect when the stretch
  // separates the things being COMPARED. So this pins the comparison game rather
  // than changing the stage rule under 240 games.
  // Each size gets a FRESH context, which is how a real device loads the page.
  // Resizing the existing page instead does NOT reproduce the defect: with the
  // fix reverted, setViewportSize(834) still measured 40px while a fresh 834
  // context measured 220px — so the first cut of this test survived its own
  // mutation and was proving nothing.
  const sizes = [{ w: 320, h: 568 }, { w: 390, h: 844 }, { w: 834, h: 1112 }];
  const seen = [];
  for (const s of sizes) {
    const ctx2 = await browser.newContext({ viewport: { width: s.w, height: s.h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    await p2.goto(baseURL, { waitUntil: "load" });
    await p2.evaluate(() => { location.hash = "#hl-diff"; });
    await p2.locator("#screen-hl-diff").waitFor({ state: "visible" });
    await p2.waitForTimeout(320);
    const m = await p2.evaluate(() => {
      const q = (sel) => document.querySelector("#screen-hl-diff " + sel).getBoundingClientRect();
      const top = q(".hl-diffrow--ref"), bot = q(".hl-diffrow:not(.hl-diffrow--ref)"), vs = q(".hl-diffvs");
      return { gap: Math.round(bot.top - top.bottom), vsH: Math.round(vs.height), rows: Math.round(top.height) };
    });
    await ctx2.close();
    seen.push({ ...s, ...m });
    // the fixture must be real, or the comparison below is vacuous
    assert.ok(m.rows > 20, `${s.w}x${s.h}: the picture rows must actually render (got ${m.rows}px)`);
    assert.ok(m.gap <= 90,
      `${s.w}x${s.h}: the two pictures she must compare are ${m.gap}px apart — the stage stretch is separating them`);
    assert.ok(m.vsH <= 90,
      `${s.w}x${s.h}: the one-line label between them inflated to ${m.vsH}px, so it reads as an empty panel`);
  }
  // …and the layout must not DEPEND on the height: a tablet must get the same
  // spacing as a phone, which is the property that actually broke.
  const gaps = seen.map((x) => x.gap);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 24,
    "the comparison spacing must not grow with the screen: " + JSON.stringify(seen));
});

test("a question stays with its answers when the screen gets TALLER", async () => {
  // The property that actually broke: the visible distance between a question
  // and the answers it belongs to must not GROW with the screen. The stage is a
  // grid whose auto rows used to stretch, so free space was injected BETWEEN the
  // question and the choices — on a tablet that reached 466px on the worst game.
  //
  // Measured ink-to-ink, not box-to-box. A box metric structurally cannot see
  // this defect: the question's own box IS the stretched row, so it reported a
  // 24px gap on a game whose visible emptiness was ~340px. A Range hugs the
  // glyphs; an element box does not.
  const inkBottomAbove = (limitName) => limitName; // (documentation only)
  const sample = ["place-value", "build-word", "end-sound", "fair-share", "hl-mw", "hl-idiom", "hl-riddle"];
  const measure = async (w, h) => {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    await p2.goto(baseURL, { waitUntil: "load" });
    const out = {};
    for (const id of sample) {
      await p2.evaluate((x) => { location.hash = "#" + x; }, id);
      try { await p2.locator("#screen-" + id).waitFor({ state: "visible", timeout: 3000 }); } catch { continue; }
      await p2.waitForTimeout(220);
      out[id] = await p2.evaluate((x) => {
        const st = document.querySelector("#screen-" + x + " .game__stage");
        if (!st) return null;
        const ans = [...st.querySelectorAll(".choice, .sort__bin, .tap")].filter((n) => n.getBoundingClientRect().height > 8);
        if (!ans.length) return null;
        const top = Math.min(...ans.map((n) => n.getBoundingClientRect().top));
        let ink = -1e9;
        const walk = (node) => {
          if (node.nodeType === 3) {
            if (!node.nodeValue.trim()) return;
            const r = document.createRange(); r.selectNodeContents(node);
            for (const rect of r.getClientRects()) {
              if (rect.height >= 1 && rect.bottom <= top + 1) ink = Math.max(ink, rect.bottom);
            }
            return;
          }
          if (node.nodeType !== 1) return;
          const cs = getComputedStyle(node);
          if (cs.visibility === "hidden" || cs.display === "none") return;
          // a mat he can SEE (the one Build the Number's rods land on) is not
          // emptiness; a box with no colour of its own still is
          const mat = /^rgba?\(([^)]+)\)/.exec(cs.backgroundColor), al = mat ? mat[1].split(",").map(Number)[3] : 0;
          if (node !== st && mat && (al === undefined || al >= 0.5)) {
            const q = node.getBoundingClientRect();
            if (q.height >= 1 && q.bottom <= top + 1) ink = Math.max(ink, q.bottom);
          }
          for (const kid of node.childNodes) walk(kid);
        };
        walk(st);
        return ink < -1e8 ? null : Math.round(top - ink);
      }, id);
    }
    await ctx2.close();
    return out;
  };
  const phone = await measure(390, 844);
  const tablet = await measure(834, 1112);   // 华丽's actual device
  const checked = Object.keys(phone).filter((k) => phone[k] != null && tablet[k] != null);
  assert.ok(checked.length >= 5,
    `the fixture must actually measure games (got ${checked.length}) — a vacuous pass is not a pass`);
  for (const id of checked) {
    assert.ok(tablet[id] <= 160,
      `${id}: ${tablet[id]}px of empty space between the question and its answers on a tablet`);
    assert.ok(tablet[id] - phone[id] <= 80,
      `${id}: the question drifts ${tablet[id] - phone[id]}px further from its answers on a taller screen ` +
      `(phone ${phone[id]}, tablet ${tablet[id]}) — free space is being injected between them`);
  }
});

test("a picture she must COUNT or TELL APART grows with the screen", async () => {
  // 华丽 plays on an iPad. Her find-and-count games doubled their CELLS on a
  // tablet (79 -> 169px) while the glyph inside stayed a phone-sized 32-35px, so
  // 池塘数数 asked a 70-year-old to count turtles among fish and ducks at 32px on
  // a ten-inch screen and 找一找 hid a 35px orange in twelve 230x90px cards, about
  // 5% ink. Josh's world already fixed exactly this for .choice and
  // .sort__binIcon; hers never inherited it.
  //
  // The assertion is a RATIO between two real renders, not a pixel constant —
  // the same shape as the frame-budget guardrail. And the phone value is pinned
  // separately, because the fix is only safe if it changes nothing at 390.
  const glyph = async (w, h) => {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    await p2.goto(baseURL, { waitUntil: "load" });
    const out = {};
    for (const id of ["hl-koi", "hl-panda", "hl-lantern", "hl-sudoku", "hl-char-odd", "hl-changed", "hl-who-hid"]) {
      await p2.evaluate((x) => { location.hash = "#" + x; }, id);
      try { await p2.locator("#screen-" + id).waitFor({ state: "visible", timeout: 3000 }); } catch { continue; }
      await p2.waitForTimeout(250);
      out[id] = await p2.evaluate((x) => {
        const st = document.querySelector("#screen-" + x + " .game__stage");
        // the things she tells apart are pictures now (their width), a character or a number still a glyph
        const pics = [...st.querySelectorAll(".hl-pondcell .pic, .hl-spot .pic, .hl-row > .pic, .hl-lineupcell .pic")];
        if (pics.length) return Math.round(Math.min(...pics.map((n) => n.getBoundingClientRect().width)));
        const leaves = [...st.querySelectorAll(".hl-sudoku .sudoku__cell, .hl-charchip")];
        if (!leaves.length) return null;
        return Math.round(Math.min(...leaves.map((n) => parseFloat(getComputedStyle(n).fontSize))));
      }, id);
    }
    await ctx2.close();
    return out;
  };
  const phone = await glyph(390, 844);
  const tablet = await glyph(834, 1112);
  const ids = Object.keys(phone).filter((k) => phone[k] && tablet[k]);
  assert.ok(ids.length >= 7, `the fixture must measure every listed game (got ${ids.length})`);
  for (const id of ids) {
    assert.ok(tablet[id] >= phone[id] * 1.4,
      `${id}: the thing she must tell apart is ${tablet[id]}px on a tablet vs ${phone[id]}px on a phone — ` +
      `the screen grew and the picture did not`);
    // and on her phone it is big enough to be told apart: a character 30px, a picture 58
    assert.ok(phone[id] >= (/sudoku|char-odd/.test(id) ? 30 : 58), `${id}: only ${phone[id]}px on her phone`);
  }
});

test("a card that grows must not keep a phone-sized picture (derived, no lists)", async () => {
  // The sibling of the test above, and the reason both exist: that one names its
  // games and selectors, which is this repo's most-repeated failure mode — a
  // scan's own list is part of the scan. This one names nothing. It walks every
  // game in BOTH worlds, finds each tappable card whose content is a PICTURE (a
  // leaf with no letters and no digits — the "is this ART" test), and asks
  // whether the picture kept its share of the card when the screen doubled.
  //
  // IT SHIPPED SCOPED TO HER 40 GAMES, which was the same defect it is named
  // for, committed in the test itself: Josh plays on an iPad too, and measured
  // across his 200 the very next day, 64 of 96 picture-card games were below
  // this bar — `.choice` alone accounted for 27, and `.find__cell` was a flat
  // 2.2rem with no clamp at all, so a 35px emoji sat in a 229px card. The
  // filter is gone; the scope is now every registered game.
  //
  // BE CLEAR ABOUT WHAT IT CANNOT SEE: it catches "the card grew and the picture
  // did not", which was the defect in 找一找, 池塘数数 and 月亮圆缺. It would NOT
  // have caught 两幅找不同, where NEITHER grew and the ratio stayed a perfect 1.0.
  // So the two tests are complementary and neither is sufficient alone.
  //
  // The bar is a RATCHET on shipped behaviour chosen so it can actually FAIL:
  // measured today the eight cards keep 0.73 / 0.78 / 0.78 / 0.83 / 1.0 / 1.0 /
  // 1.29 / 1.42, while pinning 月亮圆缺's moon back to its old fixed 2.6rem
  // computes 0.556. 0.65 sits between the two. An earlier 0.5 passed that
  // mutation, i.e. it could not catch the very defect it was written for.
  const shot = async (w, h) => {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    // The same luck on both screens, game by game: a round with three stages on the phone and
    // one with four (two and two, so twice as wide) on the big screen compares nothing.
    await p2.addInitScript(() => { let s = 1; window.__luck = (n) => { s = n; }; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; });
    await p2.goto(baseURL, { waitUntil: "load" });
    const ids = await p2.evaluate(() => (window.JoshGames || []).map((g) => g.id));
    const out = {};
    for (const id of ids) {
      await p2.evaluate(([x, n]) => { window.__luck(n); location.hash = "#" + x; }, [id, 1000 + ids.indexOf(id)]);
      try { await p2.locator("#screen-" + id).waitFor({ state: "visible", timeout: 2500 }); } catch { continue; }
      await p2.waitForTimeout(190);
      const m = await p2.evaluate((x) => {
        const st = document.querySelector("#screen-" + x + " .game__stage");
        if (!st) return null;
        const cards = [...st.querySelectorAll("button, .choice")].filter((n) => {
          const t = (n.textContent || "").trim();
          return t && !/[\p{L}\p{Nd}]/u.test(t);
        });
        // A picture whose size is set INLINE is one whose size IS the answer —
        // "find the tiniest star", "smallest to biggest", "will it fit?" each
        // compute a per-round px/rem size in JS. CSS cannot scale those, and
        // scaling them WOULD change the puzzle: bigger absolute differences on
        // a tablet make the discrimination easier. So they are exempt, and the
        // exemption is DERIVED from the inline style rather than a game list.
        const inlineSized = (n) =>
          !!(n.style && n.style.fontSize) ||
          [...n.querySelectorAll("*")].some((k) => k.style && k.style.fontSize);
        const leafSize = (n) => {
          // The picture is either a leaf CHILD (a card with a face and a back)
          // or the card's own text, which is the common case. Seeding with the
          // card's own font-size measured the CARD rather than the picture;
          // seeding with 0 dropped every card that has no children at all.
          // (where a picture lies over the emoji it is the picture that he sees, drawn or not yet: its room, whichever kind it is)
          const pic = n.querySelector(":scope > .thing--alone, :scope > .cover:not(.cover--fill)");
          if (pic) return parseFloat(getComputedStyle(pic).fontSize) * (pic.classList.contains("cover") ? 1.36 : 1.26) / 1.26;
          let best = 0;
          let kids = 0;
          for (const k of n.querySelectorAll("*")) {
            if (k.children.length || !(k.textContent || "").trim()) continue;
            if (getComputedStyle(k).display === "none") continue;
            kids++; best = Math.max(best, parseFloat(getComputedStyle(k).fontSize) || 0);
          }
          return kids ? best : (parseFloat(getComputedStyle(n).fontSize) || 0);
        };
        let bw = 0, bf = 0;
        for (const n of cards) {   // empty for a game with no picture card — the box below still applies
          if (inlineSized(n)) continue;
          const r = n.getBoundingClientRect();
          if (r.width > bw) { bw = r.width; bf = leafSize(n); }
        }
        const d = document.documentElement;
        const over = d.scrollWidth - d.clientWidth;
        // Smallest tappable thing on the stage, so the >=75px law is checked at
        // this size too. [data-adult] is exempt for the same reason the 320px
        // audit exempts it: the grown-ups reset gate is deliberately small.
        let minTap = Infinity, tapWho = "";
        for (const n of st.querySelectorAll("button, a, [role=button]")) {
          if (n.closest("[data-adult]") || n.hidden || n.offsetParent === null) continue;
          const r = n.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          const sm = Math.min(r.width, r.height);
          if (sm < minTap) { minTap = sm; tapWho = String(n.className || n.tagName).split(" ")[0]; }
        }
        const box = { over, minTap: minTap === Infinity ? null : minTap, tapWho };
        // The picture-ratio half only applies to games that HAVE a picture card;
        // the overflow and tap halves apply to every game, so they are returned
        // either way. Returning null here is what limited the overflow check to
        // ~96 of 240 games when it was first folded in.
        return bw > 0 && bf > 0 ? { w: bw, f: bf, ...box } : box;
      }, id);
      if (m) out[id] = m;
    }
    await ctx2.close();
    return out;
  };
  const phone = await shot(390, 844);
  const tablet = await shot(834, 1112);
  const ids = Object.keys(phone).filter((k) => tablet[k] && phone[k].f && tablet[k].f);

  // Free coverage, because this walk is already at 834: the shipped overflow
  // audit runs at 390 and 320, and the clamp pass that made this test necessary
  // only changes anything ABOVE ~453px wide — so its entire effect landed in
  // the one width class nothing checked. Measured 0 of 240 when it shipped.
  const everyGame = Object.keys(tablet);
  assert.ok(everyGame.length >= 200,
    `the overflow/tap halves must see EVERY game, not just the ones with picture cards (saw ${everyGame.length})`);
  // A shared failure here is usually ONE css rule, so the message names a few
  // and counts the rest — a mutation flagged 160 games and printed an
  // unreadable wall, which is a message nobody acts on.
  const brief = (list) => list.length <= 8 ? list.join(", ")
    : `${list.slice(0, 8).join(", ")} … and ${list.length - 8} more`;
  const spill = everyGame.filter((id) => tablet[id].over > 0)
    .map((id) => `${id} (+${tablet[id].over}px)`);
  assert.equal(spill.length, 0, `games that scroll sideways on a tablet: ${brief(spill)}`);

  // …and the >=75px law holds at this size too. Measured 76px at its tightest
  // (count-feed's snack) when this shipped, so the margin is one pixel — which
  // is precisely why it is worth asserting at the size nothing else checks.
  const tiny = everyGame.filter((id) => tablet[id].minTap !== null && tablet[id].minTap < 75)
    .map((id) => `${id} ${Math.round(tablet[id].minTap)}px (${tablet[id].tapWho})`);
  assert.equal(tiny.length, 0, `taps under 75px on a tablet: ${brief(tiny)}`);
  // (a card that holds a rendered picture sizes it as a share of the card, so what
  // is left to measure here is every card that still WRITES: a number, a word, an emoji)
  assert.ok(ids.length >= 70,
    `the scan must actually find both worlds' picture cards (got ${ids.length}) — a vacuous pass is not a pass`);
  const kept = (id) => (tablet[id].f / tablet[id].w) / (phone[id].f / phone[id].w);
  const lost = ids.filter((id) => kept(id) < 0.65).map((id) => `${id}: the card grew ${Math.round(phone[id].w)}->${Math.round(tablet[id].w)}px but its picture only ` +
    `${Math.round(phone[id].f)}->${Math.round(tablet[id].f)}px, keeping ${kept(id).toFixed(2)} of its share of the card`);
  assert.equal(lost.length, 0, `${lost.length} games: ${lost.slice(0, 12).join("; ")}`);
});

test("Word Cards on the real engine: no card is clipped, at any width", async () => {
  // THE PAGE JOSH ACTUALLY READS ON HAD NEVER BEEN RENDERED BY THIS FILE. All
  // seven of its tests live in e2e.test.js, which launches Chromium; this is
  // the file that runs on REAL WebKit in CI, and it did not mention
  // wordcards.html at all. That gap matters here more than almost anywhere:
  // the card is MADE of emoji, up to 12rem of it, and both of its text runs
  // are sized by a shrink loop measured against `card.clientWidth` — and this
  // repo has been bitten three separate times by iOS rendering emoji WIDER
  // than headless Chromium (the tower panel's stat line, the next-wave pill,
  // the ability tile), every time with the headless measure saying it fit.
  //
  // THE CLAIM IS NOT "the page does not scroll sideways", which is already
  // asserted twice on Chromium. The faces carry `overflow: hidden`, so a
  // metric difference does not overflow the PAGE — it CLIPS the word or the
  // picture inside the card, where no page-level assertion can see it. Nothing
  // anywhere checks that: the Chromium test measures the sound-out strip and
  // neither the word nor the picture, and the picture's 12rem cap is the
  // newest and least-measured value on the page.
  //
  // Measured clean on Chromium at all three widths, so this half is COVERAGE
  // rather than a fix — the honest half to say out loud. It is non-vacuous by
  // construction (it walks the whole 500-card deck and asserts it did) and
  // mutation-proven by shrinking the card.
  const WIDTHS = [
    [390, 844],   // his phone size
    [320, 568],   // the narrowest audited width, and the ONLY one where the
                  // word's shrink loop actually engages
    [834, 1112],  // the iPad: where the picture's 12rem cap binds and the
                  // emoji is at its largest, so it is the width a wider glyph
                  // would clip first
  ];
  for (const [w, h] of WIDTHS) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    try {
      await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      // With every 新字 learned, the 中文 deck is all 218: the new characters'
      // meanings are the longest on any card back ("air (气球 = balloon, 天气 =
      // weather)"), so the walk must see them, not just the 120.
      await p2.evaluate(() => localStorage.setItem("wc-xin-met", JSON.stringify(XINZI.map((c) => c[0]))));
      await p2.reload({ waitUntil: "load" });
      await p2.waitForSelector(".chip");

      const r = await p2.evaluate((MIN) => {
        // Each full-width button opens a WHOLE deck — "Every word", and the 120
        // characters of the 第2級總字表 — so walking every one of them needs no
        // list and picks a new deck up on the day it lands. (It used to click
        // them all and walk whichever happened to be last, which was the same
        // thing only while there was one.)
        //
        // The Chinese half is where this file earns its keep twice over: those
        // glyphs come from a DIFFERENT FONT (PingFang SC on iOS, whatever this
        // engine has otherwise) and a han character carries several times the
        // stroke detail of a four-letter word at the same point size, so a
        // width the headless measure calls a fit is precisely the claim a real
        // engine is needed to check.
        const buttons = [...document.querySelectorAll("#menu .all")];
        const face = document.getElementById("frontFace");
        const backF = document.getElementById("backFace");
        const wd = document.getElementById("word");
        const pic = document.getElementById("pic");
        const ltr = document.getElementById("letters");
        const over = (el, box) => el.scrollWidth > box.clientWidth + 1;
        const bad = { word: [], pic: [], strip: [], back: [] };
        let hanBacks = 0;
        const taps = [];
        let cards = 0, decks = 0, navMost = 0, ovf = 0, cardW = 0;
        for (const b of buttons) {
          b.click();
          decks += 1;
          for (let k = 0; k < deck.length; k++) {
            i = k; unflipInstantly(); render(false);
            if (over(wd, face)) bad.word.push(deck[k][0]);
            if (over(pic, backF)) bad.pic.push(deck[k][0]);
            if (over(ltr, backF)) bad.strip.push(deck[k][0]);
            // A Chinese card's back is four lines of text (pinyin · meaning,
            // sentence, translation) under its picture, and the learned 新字
            // carry the longest meanings in the app: the back must hold them.
            if (deck[k][2] === "hanzi" || deck[k][2] === "xin") {
              const bq = backF.getBoundingClientRect();
              for (const el of backF.querySelectorAll("*")) {
                if (!el.getClientRects().length) continue;
                const q = el.getBoundingClientRect();
                if (q.right > bq.right + 1 || q.left < bq.left - 1 || q.bottom > bq.bottom + 1) { bad.back.push(deck[k][0]); break; }
              }
              hanBacks += 1;
            }
          }
          cards += deck.length;
          // The tap floor on EVERY whole deck, not just the first: the 中文
          // cards put an English speaker between ◀ and ▶, so theirs is the
          // tightest row on the page — and on an English deck that button is
          // display:none and no tap target at all, which is what
          // getClientRects() drops (a control shown but squashed keeps a rect).
          const shown = [...document.querySelectorAll("#deck button")].filter((t) => t.getClientRects().length);
          for (const t of shown) {
            const q = t.getBoundingClientRect();
            const s = Math.round(Math.min(q.width, q.height));
            if (s < MIN) taps.push({ deck: b.id, id: t.id, s });
          }
          navMost = Math.max(navMost, shown.filter((t) => t.closest(".nav")).length);
          ovf = Math.max(ovf, document.documentElement.scrollWidth - document.documentElement.clientWidth);
          cardW = document.getElementById("card").clientWidth;   // read while the deck is up
          document.getElementById("back").click();
        }
        return {
          bad, cards, decks, buttons: buttons.length, taps, navMost, ovf, cardW, hanBacks,
        };
      }, MIN_TAP);

      // NON-VACUITY: a walk that measured nothing passes every clause below.
      // Both halves — every full-width deck was entered, and together they hold
      // the whole library. A derived count rather than a per-deck literal, so a
      // card added or a third deck shipped needs no edit here.
      assert.equal(r.decks, r.buttons, `${w}px: only ${r.decks} of ${r.buttons} whole-library decks were walked`);
      assert.ok(r.decks >= 2, `${w}px: ${r.decks} deck(s) — the English words and the Chinese characters are both whole decks`);
      assert.ok(r.cards >= 700, `${w}px: the walk only saw ${r.cards} cards — the learned 新字 must be in it`);
      assert.equal(r.hanBacks, 218, `${w}px: the walk measured ${r.hanBacks} Chinese card backs, not all 218`);
      for (const [what, list] of Object.entries(r.bad))
        assert.deepEqual(list.slice(0, 6), [],
          `${w}px (card ${r.cardW}px): ${list.length} card(s) clip their ${what} — ` +
          `e.g. ${list.slice(0, 6).join(", ")}`);

      // …and the deliberate DUPLICATES: the tap floor and the page not moving
      // sideways are both asserted on Chromium already, and they are here for
      // the one reason this whole file exists — a different engine.
      assert.deepEqual(r.taps, [], `${w}px: deck controls below the 75px floor`);
      assert.ok(r.navMost >= 3,
        `${w}px: no deck showed three nav buttons (saw ${r.navMost}) — the 中文 cards' English speaker was never measured`);
      assert.ok(r.ovf <= 0, `${w}px: the deck scrolls sideways by ${r.ovf}px`);
      assert.deepEqual(errs, [], `${w}px: page errors`);
    } finally {
      await ctx2.close();
    }
  }
});

test("Word Cards' MENU on the real engine: every control 16px apart, every label inside its chip", async () => {
  // THE MENU'S TAPS WERE AUDITED FOR SIZE AND NEVER FOR SPACING. The 76px floor
  // came in with a comment saying nothing had audited the menu's taps, and the
  // fix stopped at size: the chip grid kept the 12px gap the page shipped with,
  // under RULE 5's 16px, at every width, on the page's most-tapped targets.
  // Every pair of controls is measured here, not chip against chip, so the
  // full-width deck buttons and the home link are held to it too.
  //
  // A wider gap takes width off each chip, so the second clause is the one that
  // change put at risk: a chip's words must fit inside it. A word cannot break,
  // so one wider than the chip's text box runs past it. Measured at 320px,
  // "Describing" is the longest word on any chip: 0.3px over its text box at the
  // old 12px gap and 2.3px over at 16px until the chip's side padding gave way on
  // narrow phones. 320 is the width that separates the two, which is why it is
  // here.
  const WIDTHS = [
    [320, 568],   // the narrowest, where the label room binds
    [390, 844],   // his phone size
    [834, 1112],  // the iPad
  ];
  for (const [w, h] of WIDTHS) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    try {
      await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      await p2.waitForSelector(".chip");
      const r = await p2.evaluate(() => {
        const ctl = [...document.querySelectorAll("#menu button, #menu a")].filter((b) => b.getClientRects().length);
        const boxes = ctl.map((b) => { const q = b.getBoundingClientRect();
          return { x: q.x, y: q.y, r: q.right, b: q.bottom,
                   k: b.id || (b.querySelector(".nm") || b).textContent.trim().slice(0, 18) }; });
        // Each word of each text run, set in that run's own font: the widest one
        // against the chip's text box.
        const probe = document.createElement("span");
        probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0;";
        document.body.appendChild(probe);
        const over = [];
        const chips = [...document.querySelectorAll("#menu .chip")];
        for (const c of chips) {
          const cs = getComputedStyle(c);
          const room = c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          for (const run of c.querySelectorAll(".ic, .nm, .ct")) {
            const f = getComputedStyle(run);
            probe.style.font = f.font;
            probe.style.letterSpacing = f.letterSpacing;
            for (const word of run.textContent.split(/\s+/).filter(Boolean)) {
              probe.textContent = word;
              const wd = probe.getBoundingClientRect().width;
              if (wd > room + 1) over.push(`${word} ${wd.toFixed(1)} in ${room.toFixed(1)}`);
            }
          }
        }
        probe.remove();
        return {
          boxes, over, chips: chips.length,
          grids: [...document.querySelectorAll("#menu .grid")].map((g) => g.querySelectorAll(".chip").length),
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

      // NON-VACUITY: a walk that found no chips passes every clause below.
      assert.ok(r.chips >= 30, `${w}px: only ${r.chips} chips on the menu — the walk found the wrong screen`);
      assert.ok(r.grids.length >= 4 && r.grids.every((n) => n > 0),
        `${w}px: every chip grid on the menu must hold chips (saw ${JSON.stringify(r.grids)})`);
      assert.ok(r.boxes.length > r.chips, `${w}px: the deck buttons and the home link were not measured`);

      const { overlaps, worst, who } = tightestGap(r.boxes);
      assert.equal(overlaps, 0, `${w}px: ${overlaps} pairs of menu controls overlap`);
      assert.ok(worst >= MIN_GAP,
        `${w}px: menu controls ${worst.toFixed(1)}px apart (${who}) — little hands need 16`);
      assert.deepEqual(r.over, [], `${w}px: these words run past their chip's text box`);
      assert.ok(r.ovf <= 0, `${w}px: the menu scrolls sideways by ${r.ovf}px`);
      assert.deepEqual(errs, [], `${w}px: page errors`);
    } finally {
      await ctx2.close();
    }
  }
});

test("Word Cards' MATCHING board on the real engine: eight taps, nothing small, nothing cut off", async () => {
  // The board is the one screen on this page made ENTIRELY of tap targets —
  // eight of them, in a fixed grid — so it is where the kid tap floor and the
  // 16px spacing law bind hardest, and where a wider emoji has nowhere to go.
  // 4 rows of 76px plus three 16px gaps is 352px of board: both numbers are
  // laws, so the page's own chrome is what yields on a short phone, and the
  // clause below is what proves it yielded enough.
  //
  // And it is walked on REAL WebKit because a han character carries several
  // times the stroke detail of a four-letter word at the same point size, and
  // because grid `gap` is the one gap Safari 14 keeps — a flex row here would
  // put every tile against its neighbour on the device and nowhere else.
  const WIDTHS = [
    [390, 844],   // his phone
    [320, 480],   // the shortest audited screen, where the tile floor binds
    [320, 568],   // the narrowest, where the columns have least slack
    [834, 1112],  // the iPad, where the emoji are largest
  ];
  for (const [w, h] of WIDTHS) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    try {
      await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      // The board REMEMBERS its round, so a key left by another test would open
      // it part-way through and the walk would measure a different board.
      await p2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await p2.reload();
      await p2.click("#matchBtn");
      await p2.waitForSelector("#match:not(.hidden)");

      const r = await p2.evaluate((MIN) => {
        const tiles = [...document.querySelectorAll("#match .mtile")];
        const box = tiles.map((t) => t.getBoundingClientRect());
        // The tightest gap between ANY two tiles, which is the spacing law's
        // own question — and it is measured rather than read off the CSS,
        // because a dropped `gap` computes as zero and still parses.
        let gap = Infinity;
        for (let a = 0; a < box.length; a++) for (let b = a + 1; b < box.length; b++) {
          const dx = Math.max(box[a].left, box[b].left) - Math.min(box[a].right, box[b].right);
          const dy = Math.max(box[a].top, box[b].top) - Math.min(box[a].bottom, box[b].bottom);
          if (dx > -1 || dy > -1) gap = Math.min(gap, Math.max(dx, dy));
        }
        // A character is ONE glyph and cannot wrap, so a tile narrower than it
        // reports its own clipping honestly.
        // (A picture is laid OVER its emoji and is a little wider than it, so what is asked is
        // whether what he sees stays inside the tile, with emoji as narrow as an iPhone's too.)
        const thin = document.createElement("style");
        thin.textContent = "#match .thing__old{display:inline-block;width:1em;overflow:hidden}#match .thing__new{display:block}";
        const cut = () => tiles.filter((t) => {
          const q = t.getBoundingClientRect(), g = t.querySelector(".mchar") || t.querySelector(".mpic"), r = document.createRange();
          r.selectNodeContents(g);
          return [...g.querySelectorAll(".thing__new")].map((x) => x.getBoundingClientRect()).filter((x) => x.width)
            .concat([r.getBoundingClientRect()]).some((x) => x.left < q.left + 2 || x.right > q.right - 2 || x.width > q.width);
        }).map((t) => t.dataset.ch);
        const clipped = cut();
        document.head.appendChild(thin); clipped.push(...cut()); thin.remove();
        return {
          tiles: tiles.length, clipped, pics: document.querySelectorAll("#match .mpic .thing__new").length,
          gap: Math.round(gap),
          taps: [...document.querySelectorAll("#match button")]
            .map((b) => { const q = b.getBoundingClientRect();
                          return { id: b.id || b.dataset.ch || b.className, s: Math.round(Math.min(q.width, q.height)) }; })
            .filter((t) => t.s < MIN),
          buttons: document.querySelectorAll("#match button").length,
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          scrollY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
          bottom: Math.round(Math.max(...box.map((q) => q.bottom))),
          vh: window.innerHeight,
        };
      }, MIN_TAP);

      // NON-VACUITY: a walk that opened nothing passes every clause below.
      assert.equal(r.tiles, 8, `${w}x${h}: a board is four pairs — saw ${r.tiles} tiles`);
      assert.ok(r.buttons >= 10, `${w}x${h}: only ${r.buttons} controls — the walk found the wrong screen`);

      assert.deepEqual(r.taps, [],
        `${w}x${h}: matching controls below the ${MIN_TAP}px floor: ` +
        `${r.taps.map((t) => t.id + "=" + t.s).join(", ")}`);
      assert.ok(r.gap >= 14,
        `${w}x${h}: the tightest gap between two tiles is ${r.gap}px — little hands need 16`);
      assert.equal(r.pics, 4, `${w}x${h}: the four pictures are pictures (${r.pics})`);
      assert.deepEqual(r.clipped, [],
        `${w}x${h}: what these tiles show runs out of them: ${r.clipped.join(", ")}`);
      assert.ok(r.ovf <= 0, `${w}x${h}: the board scrolls sideways by ${r.ovf}px`);
      // PORTRAIT is the mode, and both sibling screens fit the shortest phone
      // with zero scroll — so a board that did not would be this screen's own
      // regression rather than an inherited limit. Measured: without the
      // short-height rule it runs 14px past the fold at 320x480.
      assert.ok(r.bottom <= r.vh,
        `${w}x${h}: the last row sits at ${r.bottom} of ${r.vh} — the board runs past the fold`);
      assert.equal(r.scrollY, 0, `${w}x${h}: the board makes the page scroll by ${r.scrollY}px`);
      assert.deepEqual(errs, [], `${w}x${h}: page errors`);
    } finally {
      await ctx2.close();
    }
  }
});

test("Word Cards' LISTENING board on the real engine: nothing small, no word cut off", async () => {
  // Hear it, find it is three stacked word tiles under a prompt tile that is
  // itself a tap target — so on the shortest phone the kid tap floor and the
  // 16px spacing law bind together, exactly as they do on the matching board,
  // and the page's chrome (the meter) is what yields. The words are WRITTEN,
  // one line each, so a word wider than its tile would be cut off rather than
  // wrap — and iOS's font is not this sandbox's. So EVERY word on the ladder is
  // set into a live tile at every width and asked, not just the three a fresh
  // board happens to show.
  const WIDTHS = [
    [390, 844],   // his phone
    [320, 480],   // the shortest audited screen, where the tile floor binds
    [320, 568],   // the narrowest
    [834, 1112],  // the iPad
  ];
  for (const [w, h] of WIDTHS) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    try {
      await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      // It REMEMBERS its place, so a key left by another test would open it on
      // a different board.
      await p2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await p2.reload();
      await p2.click("#hearBtn");
      await p2.waitForSelector("#hear:not(.hidden)");

      const r = await p2.evaluate((MIN) => {
        const tiles = [...document.querySelectorAll("#hchoices .mtile")];
        // EVERY pair of controls, not word against word: this measured only the
        // three words, so ‹ back sitting 12px above the prompt tile on a short
        // screen (the short-height rule hides the meter that normally sits
        // between them) was invisible to it, and so was the prompt 12px above
        // the words. All three rows are tap targets.
        const boxes = [...document.querySelectorAll("#hear button")].filter((b) => b.getClientRects().length)
          .map((b) => { const q = b.getBoundingClientRect();
                        return { x: q.x, y: q.y, r: q.right, b: q.bottom, k: b.id || b.dataset.word || b.className }; });
        // Every word, in a live tile: a word is one unbreakable line, so one
        // wider than the tile's content box is a word he cannot fully see.
        const tile = tiles[0], word = tile.querySelector(".hword"), keep = word.textContent;
        const pad = parseFloat(getComputedStyle(tile).paddingLeft) + parseFloat(getComputedStyle(tile).paddingRight);
        const room = tile.clientWidth - pad;
        const clipped = [];
        for (const c of hDeck) {
          word.textContent = c[0];
          if (word.getBoundingClientRect().width > room + 1) clipped.push(c[0]);
        }
        word.textContent = keep;
        const all = [...document.querySelectorAll("#hear button")];
        return {
          tiles: tiles.length, words: hDeck.length, clipped, boxes,
          taps: all.map((b) => { const q = b.getBoundingClientRect();
                                 return { id: b.id || b.dataset.word, s: Math.round(Math.min(q.width, q.height)) }; })
                   .filter((t) => t.s < MIN),
          buttons: all.length,
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          scrollY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
          bottom: Math.round(Math.max(...all.map((b) => b.getBoundingClientRect().bottom))),
          vh: window.innerHeight,
          // the page's own bottom padding (26px + the home-bar inset): content
          // that runs into it sits where a notched phone's home bar lives
          padBottom: parseFloat(getComputedStyle(document.getElementById("hear")).paddingBottom),
        };
      }, MIN_TAP);

      // NON-VACUITY: a walk that opened nothing, or measured no words, passes
      // every clause below.
      assert.equal(r.tiles, 3, `${w}x${h}: a board is three words — saw ${r.tiles}`);
      assert.ok(r.words >= 400, `${w}x${h}: only ${r.words} words on the ladder — the walk measured nothing`);
      assert.ok(r.buttons >= 7, `${w}x${h}: only ${r.buttons} controls — the walk found the wrong screen`);

      assert.deepEqual(r.taps, [],
        `${w}x${h}: listening controls below the ${MIN_TAP}px floor: ` +
        `${r.taps.map((t) => t.id + "=" + t.s).join(", ")}`);
      assert.ok(r.boxes.length >= 7, `${w}x${h}: only ${r.boxes.length} shown controls were measured for spacing`);
      const { overlaps, worst, who } = tightestGap(r.boxes);
      assert.equal(overlaps, 0, `${w}x${h}: ${overlaps} pairs of listening controls overlap`);
      assert.ok(worst >= MIN_GAP,
        `${w}x${h}: listening controls ${worst.toFixed(1)}px apart (${who}) — little hands need 16`);
      assert.deepEqual(r.clipped, [], `${w}x${h}: these words do not fit their tile: ${r.clipped.join(", ")}`);
      assert.ok(r.ovf <= 0, `${w}x${h}: the board scrolls sideways by ${r.ovf}px`);
      // PORTRAIT is the mode: like its sibling boards, it fits the shortest
      // phone with no scroll — and it stays OUT of the page's bottom padding,
      // which is where a notched phone's home bar sits. That is the clause the
      // short-height rule exists for: measured at 320x480, without it the last
      // word stops 6px from the edge, 20px into the padding. (Plain "above the
      // fold" cannot fail here — the padding silently absorbs the overflow.)
      assert.ok(r.bottom <= r.vh - r.padBottom + 1,
        `${w}x${h}: the last word ends at ${r.bottom} of ${r.vh}, inside the ${r.padBottom}px bottom padding`);
      assert.equal(r.scrollY, 0, `${w}x${h}: the board makes the page scroll by ${r.scrollY}px`);
      assert.deepEqual(errs, [], `${w}x${h}: page errors`);
    } finally {
      await ctx2.close();
    }
  }
});

test("Word Cards' WRITING pad on the real engine: nothing crushed, nothing small", async () => {
  // THE NEWEST SCREEN ON THE PAGE HAD NEVER BEEN RENDERED BY THIS FILE. The
  // test above it exists because "the page Josh actually reads on" was only
  // ever launched in Chromium; 写字 shipped after it was written, so the deck
  // got that coverage and the writing pad did not. It is opened by exactly
  // three tests, all of them in e2e.test.js, and not one of them measures a
  // SIZE — so the >= 75px kid floor and the no-sideways-scroll law have never
  // been applied to it on the engine Josh's iPad actually uses.
  //
  // IT IS THE MOST EMOJI-DENSE CONTROL ROW IN THE APP, which is what makes the
  // engine matter rather than being a formality: `.wlabel` is
  // `grid-template-columns: auto minmax(0,1fr) auto` with a 38px emoji in the
  // first track and a 30px one in the last, so the words sit in whatever the
  // two pictures leave — and this repo has been bitten three separate times by
  // iOS rendering emoji WIDER than headless Chromium (the tower panel's stat
  // line, the next-wave pill, the ability tile), every time with the headless
  // measure saying it fit.
  //
  // AND THE LAW ALREADY ON THIS FILE IS STRUCTURALLY BLIND TO THAT. Simulating
  // a wider-emoji engine by scaling just those two glyphs, the middle track
  // goes 49.0% of the row -> 34.1% -> 19.1% -> 0.0% at 1x / 1.5x / 2x / 3x,
  // and the page's horizontal overflow stays at 0 the whole way: `minmax(0,…)`
  // means the pinyin VANISHES rather than the row spilling, exactly as the
  // faces' `overflow: hidden` means a wide card clips instead of scrolling.
  // So the claim here is the pinyin itself, which is one unbreakable word and
  // therefore the one run that reports its own clipping (the meaning WRAPS, so
  // it never can — measured, its overflow is unobservable by construction).
  //
  // Measured clean on Chromium at every width, so this is COVERAGE rather than
  // a fix — the honest half to say out loud — and mutation-proven by scaling
  // the two emoji, which clips 17 of the 120 at 2x.
  const WIDTHS = [
    [390, 844],   // his phone
    [320, 568],   // the narrowest audited width, where the row has least slack
    [834, 1112],  // the iPad, where the emoji are largest
  ];
  for (const [w, h] of WIDTHS) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    try {
      await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      // The pad REMEMBERS where he got to, so a key left by another test would
      // open it part-way through the deck and the walk below would start there.
      await p2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await p2.reload();
      await p2.click("#writeBtn");
      await p2.waitForSelector("#write:not(.hidden)");

      const r = await p2.evaluate((MIN) => {
        const py = document.getElementById("wpy");
        const pad = document.getElementById("wpad");
        const total = Object.keys(window.HANZI_STROKES).length;
        const clipped = [];
        let seen = 0;
        for (let k = 0; k < total; k++) {
          const ch = pad.getAttribute("aria-label").split(",")[0];
          // A single word cannot wrap, so a box narrower than the word is the
          // one case this reports honestly. (`.wmean` is several words and
          // reflows instead, which is why it is not asked the same question.)
          if (py.scrollWidth > py.clientWidth + 1) clipped.push(ch + " " + py.textContent);
          seen += 1;
          document.getElementById("wnext").click();
        }
        return {
          clipped, seen, total,
          taps: [...document.querySelectorAll("#write button")]
            .map((b) => { const q = b.getBoundingClientRect();
                          return { id: b.id || b.className, s: Math.round(Math.min(q.width, q.height)) }; })
            .filter((t) => t.s < MIN),
          buttons: document.querySelectorAll("#write button").length,
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          // The nav is the only way forward, so it has to be reachable at
          // these sizes. (CORRECTED: this comment used to say a short
          // LANDSCAPE phone kept the nav "on screen" — it did, UNDER the pad:
          // the pad's row had a 0 floor, so its 200px minimum overflowed the
          // row and painted over ◀ ▶. The row's floor is the pad's own 200px
          // now, so a screen that short scrolls to the nav instead; the
          // overlap law in "nothing paints over a control" below holds it.)
          navBottom: Math.round(document.querySelector("#write .nav").getBoundingClientRect().bottom),
          vh: window.innerHeight,
          // The pad and the thick edge behind it are two boxes laid on each other; in Safari's
          // engine the second one once pushed the pad 30px past the page's side.
          pad: (() => {
            const row = document.querySelector(".wpadwrap"), a = pad.getBoundingClientRect(), b = row.getBoundingClientRect(), e = getComputedStyle(row, "::before");
            return { past: Math.round(Math.max(b.left - a.left, a.right - b.right)), off: Math.round(Math.max(Math.abs(parseFloat(e.width) - a.width), Math.abs(parseFloat(e.height) - a.height))) };
          })(),
        };
      }, MIN_TAP);
      assert.deepEqual({ past: Math.max(0, r.pad.past), off: r.pad.off }, { past: 0, off: 0 }, `${w}px: the pad is inside its row, and its edge is its own size`);

      // NON-VACUITY: a walk that opened nothing passes every clause below.
      assert.equal(r.seen, r.total, `${w}px: walked ${r.seen} of ${r.total} characters`);
      assert.ok(r.seen >= 100, `${w}px: the deck is 120 characters and the walk saw ${r.seen}`);
      assert.ok(r.buttons >= 6, `${w}px: only ${r.buttons} controls on the writing screen — the walk found the wrong screen`);

      assert.deepEqual(r.clipped.slice(0, 6), [],
        `${w}px: ${r.clipped.length} character(s) have their pinyin clipped by the row's two emoji — ` +
        `e.g. ${r.clipped.slice(0, 6).join(", ")}`);
      assert.deepEqual(r.taps, [],
        `${w}px: writing-pad controls below the ${MIN_TAP}px floor: ` +
        `${r.taps.map((t) => t.id + "=" + t.s).join(", ")}`);
      assert.ok(r.ovf <= 0, `${w}px: the writing pad scrolls sideways by ${r.ovf}px`);
      assert.ok(r.navBottom <= r.vh,
        `${w}px: the next/back nav sits at ${r.navBottom} of ${r.vh} — off the bottom, so there is no way on`);
      assert.deepEqual(errs, [], `${w}px: page errors`);
    } finally {
      await ctx2.close();
    }
  }
});

test("Word Cards' LESSONS on the real engine: nothing small, nothing cut off, a drawing worth watching", async () => {
  // 新字 is one stage and one row: the stage shows a new character, WRITES it
  // stroke by stroke, and shows the sentence it lives in; the row is ▶ beside
  // the 🇺🇸 button that says it in English, or the three tiles of a question. Walked on REAL WebKit because every piece of it
  // is han text, an emoji or an SVG whose size the engine's fonts decide — and
  // walked over EVERY character, because the longest note or sentence is the
  // one that breaks. The stage clips (overflow: hidden), so anything that does
  // not fit is silently cut off rather than scrolled: the check is that every
  // box inside it stays inside it.
  //
  // The drawing bar is MEASURED, not picked: the smallest drawing anywhere is
  // 167px (喜 at 320x480), and before the grown-up's line yielded on short
  // phones it was 133px at 320x568 — 114px with text as wide as a wider engine
  // font sets it — and 49px at 320x480. 150 sits between the two states.
  const DRAWING_MIN = 150;
  const WIDTHS = [
    [390, 844],   // his phone
    [320, 480],   // the shortest audited screen
    [320, 568],   // the narrowest, where the grown-up's line used to squeeze the drawing
    [834, 1112],  // the iPad
  ];
  for (const [w, h] of WIDTHS) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    try {
      await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      // It REMEMBERS its place, so a key left by another test would open it on
      // a different page.
      await p2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await p2.reload();
      await p2.click("#learnBtn");
      await p2.waitForSelector("#learn:not(.hidden)");

      const r = await p2.evaluate((MIN) => {
        const stage = document.getElementById("lstage");
        // every box on the stage must stay inside it, or the stage clips it
        const outside = (what) => {
          const s = stage.getBoundingClientRect(), bad = [];
          for (const el of document.querySelectorAll("#lview *")) {
            if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
            const q = el.getBoundingClientRect();
            if (!q.width || !q.height) continue;
            if (q.left < s.left - 1 || q.right > s.right + 1 || q.top < s.top - 1 || q.bottom > s.bottom + 1)
              bad.push(what + " ." + String(el.getAttribute("class") || el.tagName));
          }
          return bad;
        };
        const controls = () => [...document.querySelectorAll("#learn button")].filter((b) => b.getClientRects().length)
          .map((b) => { const q = b.getBoundingClientRect();
                        return { x: q.x, y: q.y, r: q.right, b: q.bottom, k: b.id || b.dataset.ch || b.className,
                                 s: Math.round(Math.min(q.width, q.height)) }; });
        const cut = [];
        let drawn = Infinity, drawnCh = "", meets = 0;
        for (let k = 0; k < lPages.length; k++) {
          if (lPages[k].kind !== "meet") continue;
          meets += 1;
          lp = k; lRender();                               // MEET
          const ch = lCard()[0];
          cut.push(...outside(ch + " meet"));
          lShow("see");                                   // SEE
          const g = document.querySelector("#lview .lsvg").getBoundingClientRect();
          if (g.height < drawn) { drawn = g.height; drawnCh = ch; }
          cut.push(...outside(ch + " see"));
          lShow("find");                                  // FIND
          cut.push(...outside(ch + " find"));
          lShow("read");                                  // READ
          cut.push(...outside(ch + " read"));
        }
        // the question step shows the most controls: the bar, the stage and three tiles
        lp = 0; lRender(); lShow("find");
        const asking = controls();
        lShow("look");
        const meeting = controls();
        // …and a four-character lesson's review and cheer, the widest rows
        lp = lPages.findIndex((x) => x.kind === "review" && x.cards.length === 4); lRender();
        cut.push(...outside("review ask"));
        lShow("cheer");
        cut.push(...outside("review cheer"));
        return {
          meets, cut: cut.slice(0, 10), nCut: cut.length,
          drawn: Math.round(drawn), drawnCh, asking, meeting,
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          scrollY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
          padBottom: parseFloat(getComputedStyle(document.getElementById("learn")).paddingBottom),
          vh: window.innerHeight,
        };
      }, MIN_TAP);

      // NON-VACUITY: a walk that opened nothing, or met no characters, passes
      // every clause below.
      assert.ok(r.meets >= 90, `${w}x${h}: only ${r.meets} characters walked — the walk measured nothing`);
      assert.ok(r.asking.length >= 7, `${w}x${h}: the question step shows ${r.asking.length} controls — the walk found the wrong screen`);
      assert.ok(r.meeting.some((c) => c.k === "lsay"),
        `${w}x${h}: the meet step's English button was not among the controls measured, so nothing below audits it`);

      for (const [step, list] of [["question", r.asking], ["meet", r.meeting]]) {
        const small = list.filter((c) => c.s < MIN_TAP);
        assert.deepEqual(small.map((c) => c.k + "=" + c.s), [],
          `${w}x${h}: controls below the ${MIN_TAP}px floor in the ${step} step`);
        // Every pair, not only tile against tile: the bar sits on the stage and
        // the stage on the row, and all three are tap targets.
        const { overlaps, worst, who } = tightestGap(list);
        assert.equal(overlaps, 0, `${w}x${h}: ${overlaps} pairs of controls overlap in the ${step} step`);
        assert.ok(worst >= MIN_GAP,
          `${w}x${h}: controls ${worst.toFixed(1)}px apart in the ${step} step (${who}) — little hands need 16`);
        const bottom = Math.max(...list.map((c) => c.b));
        assert.ok(bottom <= r.vh - r.padBottom + 1,
          `${w}x${h}: the ${step} step's last control ends at ${Math.round(bottom)} of ${r.vh}, inside the ${r.padBottom}px bottom padding`);
      }
      assert.deepEqual(r.cut, [], `${w}x${h}: ${r.nCut} boxes run off the stage, which clips them`);
      assert.ok(r.drawn >= DRAWING_MIN,
        `${w}x${h}: ${r.drawnCh} is written only ${r.drawn}px tall — the drawing is the lesson of that step`);
      assert.ok(r.ovf <= 0, `${w}x${h}: the lesson scrolls sideways by ${r.ovf}px`);
      assert.equal(r.scrollY, 0, `${w}x${h}: the lesson makes the page scroll by ${r.scrollY}px`);
      assert.deepEqual(errs, [], `${w}x${h}: page errors`);
    } finally {
      await ctx2.close();
    }
  }
});

test("🎲 Game Night MID-TURN: the boards whose buttons CHANGE inside a turn stay big, apart and on one screen in that state too", async () => {
  // Every size above opened a board FRESH, and a fresh board is only the roll
  // (or the first ask): the card he covers (🔢), the hand he answers from with
  // its 🎣 (🐟), a held flower (🍯), the snowman he builds (⛄) and the doors
  // he shuts (🚪) appear only once a turn is under way. Measured before this
  // test: on a 320x568 phone the bingo card's squares were 41px and touching,
  // and Go Fish overlapped and scrolled — the other hand's small cards had
  // inherited the 75px card floor and wrapped a five-card hand into a 172px
  // strip. Each state is reached through the ENGINE and loaded, so the test
  // does not depend on a dice roll landing.
  // 1112x834 (an iPad on its side) and 360x640 each earned their place by
  // CATCHING something: on the iPad 🧠 and 🏴‍☠️ filled the board's height and
  // sat 12px from a pad; at 360 🐟's wrapped strip put his cards 11px from one
  // 667x375 (a small phone on its side) was dropped 2026-11-21: Josh plays in
  // portrait only, landscape just has to keep working, and 844x390 covers that;
  // 667x375 had caught nothing, and it cost ~19s of every CI run here.
  for (const [w, h] of [[390, 844], [320, 568], [375, 667], [834, 1112], [844, 390], [1112, 834], [360, 640]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const [box, drive] of BOARD_MIDTURN) {
      const ok = await page.evaluate((a) => {
        window.__BOARD.reset({ introSeen: true });
        const L = window.BoardLogic;
        // 🐟 the computer asks first, so the person here is the one answering
        const st = L.create({ board: a[0], seats: [{ who: "josh" }, { who: "river", cpu: true }], seed: 5, first: a[0] === "gofish" ? 1 : 0 });
        if (!(0, eval)("(" + a[1] + ")")(L, st)) return false;
        return window.__BOARD.load(a[0], st);
      }, [box, drive.toString()]);
      assert.ok(ok, `[${box}@${w}x${h}] fixture: the engine reached the mid-turn state and it loads`);
      await page.locator("#screen-board-play").waitFor({ state: "visible" });
      await page.waitForTimeout(300);
      // (🔭 Moon Call's three numbers stand over the pads, in the choice row)
      const btns = await page.evaluate(() => [...document.querySelectorAll("#screen-board-play .bn-field button, #screen-board-play .bn-choose button")].filter((b) => b.offsetParent).length);
      assert.ok(btns >= (box === "snowman" ? 1 : 2), `[${box}@${w}x${h}] fixture: the board's own buttons are up (${btns})`);   // ⛄ his snowman is the one button
      await noOverflow(page, `board-${box}-midturn@${w}x${h}`);
      await auditActiveScreen(page, `board-${box}-midturn@${w}x${h}`);
      const sh = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      assert.ok(sh <= 1, `[${box}-midturn@${w}x${h}] the play screen scrolls ${sh}px`);
    }
  }
});

test("🎲 Game Night: what a PAD shows stays inside its card, on every box (a short phone's pad card is 44px)", async () => {
  // Measured on a 320px phone before this test: Colour Match's "🃏 3" ran 12px
  // out of its pad card (side by side, it could never fit 44px) and Mouse
  // Maze's 🐭 sat in a fixed 52px ring inside that 44px card. No overflow
  // check could see either: the pad itself does not overflow, only its card's
  // contents do. Every run of text in every pad card is measured against the
  // card, on every box, at the sizes where the pad gives way (short phones and
  // a phone on its side) and at a roomy one.
  for (const [w, h] of [[320, 568], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    let cards = 0;
    for (const b of BOARD_DATA.BOXES) {
      await page.evaluate((id) => {
        window.__BOARD.reset({ introSeen: true });
        const L = window.BoardLogic;
        window.__BOARD.load(id, L.create({ board: window.BoardData.box(id).board, seats: [{ who: "josh" }, { who: "river", cpu: true }], seed: 5, first: 0 }));
      }, b.id);
      await page.locator("#screen-board-play").waitFor({ state: "visible" });
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const out = []; let n = 0;
        for (const card of document.querySelectorAll("#screen-board-play .bn-pad .bn-card")) {
          if (!card.getClientRects().length) continue;
          n++;
          const c = card.getBoundingClientRect();
          const tw = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
          let t;
          while ((t = tw.nextNode())) {
            if (!t.textContent.trim()) continue;
            const rg = document.createRange(); rg.selectNodeContents(t);
            const e = rg.getBoundingClientRect();
            if (!e.width) continue; // the old mark under a picture: not shown, so it has no box
            const over = Math.max(c.left - e.left, e.right - c.right, c.top - e.top, e.bottom - c.bottom);
            if (over > 1) out.push(JSON.stringify(t.textContent.trim()) + " " + over.toFixed(1) + "px out");
          }
        }
        return { out, n };
      });
      cards += r.n;
      assert.deepEqual(r.out, [], `[${b.id}@${w}x${h}] a pad card's contents spill out of it`);
    }
    assert.ok(cards >= BOARD_DATA.BOXES.length, `[${w}x${h}] fixture: only ${cards} pad cards measured`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
});

test("🎲 Game Night: nothing on a board's own button is cut off by it, on every box (a 19's last row of dots ran out through the bottom of its card)", async () => {
  // Every piece (a dot, a number, a mark) of every card and button in the field, against the
  // inside of its border; and the numbers played on the table, at Teen Top Card's biggest.
  const spills = () => page.evaluate(() => {
    const out = []; let n = 0;
    for (const card of document.querySelectorAll("#screen-board-play .bn-field button, #screen-board-play .bn-tc")) {
      const r = card.getBoundingClientRect(), cs = getComputedStyle(card); if (!r.width) continue;
      const px = (k) => parseFloat(cs["border" + k + "Width"]);
      for (const e of card.querySelectorAll("*")) {
        if (e.children.length || e.closest(".thing, .cover, .pic, svg") || !e.getClientRects().length) continue;
        const q = e.getBoundingClientRect(); n += 1;
        const over = Math.max(q.bottom - r.bottom + px("Bottom"), q.right - r.right + px("Right"), r.top + px("Top") - q.top, r.left + px("Left") - q.left);
        if (q.width && over > 0.5) { out.push(card.className + ": " + e.className + " " + over.toFixed(1) + "px out"); break; }
      }
    }
    return { out, n };
  });
  try {
    for (const [w, h] of [[402, 778], [320, 568], [360, 640], [844, 390]]) {
      await page.setViewportSize({ width: w, height: h });
      let n = 0;
      for (const b of BOARD_DATA.BOXES) {
        await page.evaluate((id) => {
          window.__BOARD.reset({ introSeen: true });
          const L = window.BoardLogic, st = L.create({ board: window.BoardData.box(id).board, seats: [{ who: "josh" }, { who: "river", cpu: true }], seed: 5, first: 0 });
          if (st.table && st.hands) L.playCard(st, Math.max(...st.hands[st.turn])); // a card on the table too
          window.__BOARD.load(id, st);
        }, b.id);
        await page.locator("#screen-board-play").waitFor({ state: "visible" });
        await page.waitForTimeout(60);
        const r = await spills(); n += r.n;
        assert.deepEqual(r.out, [], `[${b.id}@${w}x${h}] a card cuts off what is on it`);
        if (b.id === "topteen") assert.equal(await page.locator("#screen-board-play .bn-tc--table .bn-tc__n--teen").count(), 1, "fixture: a teen card lies on the table");
      }
      assert.ok(n > 300, `[${w}x${h}] fixture: the cards' pieces were measured (${n})`);
    }
  } finally { await page.setViewportSize({ width: 390, height: 844 }); }
});

test("Word Cards 📚 Stories on the real engine: every page of every book fits a phone, nothing small, no word cut off", async () => {
  // Every word on a page is its own tap target, so a page is a WRAPPING row of
  // buttons — the 76px floor and the 16px spacing law bind on every pair, and
  // the spacing is child margins (flex gap is dropped on Josh's iOS 14.2 iPad).
  // A page that needed a third row would squeeze the picture to nothing or run
  // past the fold, so EVERY page of every book is laid out and asked, not the
  // first page a fresh open happens to show.
  const SIZES = [[390, 844], [320, 480], [320, 568], [834, 1112]];
  for (const [w, h] of SIZES) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    try {
      await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      // Every 新字 lesson finished, so the 读一读 shelf holds every book — the
      // unit books join it only then, and they must fit a phone like the rest.
      await p2.evaluate(() => localStorage.setItem("wc-xin-met", JSON.stringify(XINZI.map((c) => c[0]))));
      await p2.reload({ waitUntil: "load" });
      assert.equal(await p2.evaluate(() => hzShelf().length), await p2.evaluate(() => HZ_STORIES.length), "fixture: every book must be on the shelf");
      for (const [btn, which] of [["#storyBtn", "en"], ["#hzStoryBtn", "zh"]]) {
      await p2.evaluate(() => { for (const id of ["shelf", "story"]) document.getElementById(id).classList.add("hidden"); document.getElementById("menu").classList.remove("hidden"); });
      await p2.click(btn);
      await p2.waitForSelector("#shelf:not(.hidden)");
      const shelf = await p2.evaluate(() => [...document.querySelectorAll("#shelf button")].filter((b) => b.getClientRects().length)
        .map((b) => { const q = b.getBoundingClientRect(); return { x: q.x, y: q.y, r: q.right, b: q.bottom, s: Math.min(q.width, q.height), k: b.id || b.dataset.book }; }));
      assert.ok(shelf.length >= 10, `${w}x${h} ${which}: only ${shelf.length} shelf controls — the walk found the wrong screen`);
      assert.deepEqual(shelf.filter((t) => t.s < MIN_TAP).map((t) => t.k), [], `${w}x${h}: shelf controls under ${MIN_TAP}px`);
      const g0 = tightestGap(shelf);
      assert.equal(g0.overlaps, 0, `${w}x${h}: shelf controls overlap`);
      assert.ok(g0.worst >= MIN_GAP, `${w}x${h}: shelf controls ${g0.worst.toFixed(1)}px apart (${g0.who})`);

      // Walked TWICE: in the page's own font, and with the words forced into
      // DejaVu Sans — CI's real WebKit draws them in it, and it is wider, which
      // is exactly how "Dad got it. Mom is glad!" took a third row there while
      // passing here. Josh's iPad may draw wider still; the page fits its own
      // rows, so whatever the font, the claim below must hold.
      for (const font of [null, '"DejaVu Sans"']) {
      const pages = await p2.evaluate(({ MIN, font, which }) => {
        let st = document.getElementById("__font");
        if (!st) { st = document.createElement("style"); st.id = "__font"; document.head.appendChild(st); }
        st.textContent = font ? `.sw{font-family:${font} !important}` : "";
        const out = [];
        for (const b of (which === "zh" ? HZ_STORIES : STORIES)) {
          sOpen(b.id);
          for (let p = 0; p <= b.pages.length; p += 1) {
            sPage = p; sRender();
            const ws = [...document.querySelectorAll("#swords .sw")];
            const all = [...document.querySelectorAll("#story button")].filter((x) => x.getClientRects().length);
            out.push({
              at: b.id + "/" + p,
              words: ws.length,
              rows: new Set(ws.map((x) => Math.round(x.getBoundingClientRect().top))).size,
              boxes: all.map((x) => { const q = x.getBoundingClientRect(); return { x: q.x, y: q.y, r: q.right, b: q.bottom, k: x.id || x.textContent }; }),
              small: all.filter((x) => { const q = x.getBoundingClientRect(); return Math.min(q.width, q.height) < MIN; }).map((x) => x.id || x.textContent),
              clipped: ws.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent),
              font: Math.min(...ws.map((x) => parseFloat(getComputedStyle(x).fontSize))),
              pic: Math.round(document.getElementById("sstage").getBoundingClientRect().height),
              bottom: Math.round(Math.max(...all.map((x) => x.getBoundingClientRect().bottom))),
              scrollY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
              ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              vh: innerHeight,
            });
          }
          sToShelf();
        }
        return out;
      }, { MIN: MIN_TAP, font, which });
      assert.ok(pages.length >= 40, `${w}x${h} ${which}: only ${pages.length} pages walked — the walk measured nothing`);
      for (const p0 of pages) {
        const p = Object.assign({}, p0, { at: p0.at + (font ? " (DejaVu)" : "") });
        assert.ok(p.font >= 18, `${w}x${h} ${p.at}: the words shrank to ${p.font}px to fit`);
        assert.ok(p.words >= 1, `${w}x${h} ${p.at}: no words drawn`);   // a Chinese page can be ONE word tile (找到了！)
        assert.deepEqual(p.small, [], `${w}x${h} ${p.at}: controls under ${MIN_TAP}px`);
        const g = tightestGap(p.boxes);
        assert.equal(g.overlaps, 0, `${w}x${h} ${p.at}: controls overlap`);
        assert.ok(g.worst >= MIN_GAP, `${w}x${h} ${p.at}: controls ${g.worst.toFixed(1)}px apart (${g.who})`);
        assert.deepEqual(p.clipped, [], `${w}x${h} ${p.at}: a word does not fit its button`);
        assert.ok(p.rows <= 2, `${w}x${h} ${p.at}: the words take ${p.rows} rows`);
        assert.ok(p.ovf <= 0, `${w}x${h} ${p.at}: the page scrolls sideways by ${p.ovf}px`);
        assert.ok(p.bottom <= p.vh && p.scrollY <= 0,
          `${w}x${h} ${p.at}: the page runs past the fold (bottom ${p.bottom} of ${p.vh}, scroll ${p.scrollY})`);
        assert.ok(p.pic >= 48, `${w}x${h} ${p.at}: the picture is squeezed to ${p.pic}px`);
      }
      }
      }
      assert.deepEqual(errs, [], `${w}x${h}: page errors`);
    } finally {
      await ctx2.close();
    }
  }
});

test("Word Cards: nothing on any screen paints over a control, at the short sizes and on a phone on its side", async () => {
  // TWO SCREENS DREW THEIR BIG PICTURE STRAIGHT OVER THEIR OWN BUTTONS, and no
  // law could see it: every other check here measures SIZE, spacing or
  // clipping, and an overlap breaks none of those. Both were a grid row with a
  // 0 floor holding content that has a minimum of its own. 写字's pad keeps
  // 200px whatever its row gets, so on a phone on its side it covered ◀ ▶
  // completely (and half-covered them at 320x480); 📚 Stories' picture kept its
  // 96px on a stage squeezed to 0 at 568x320 and sat on the words. Both rows
  // carry a floor now and a screen that short scrolls instead.
  //
  // The claim is derived over every visible control of every screen, plus the
  // three big pieces of content that can grow over one (the pad, the story
  // picture, the lesson drawing), so a new screen inherits it.
  const SIZES = [[320, 480], [320, 568], [568, 320], [667, 375], [844, 390]];
  const OPEN = ["hanziBtn", "hzTodayBtn", "hzTodayWriteBtn", "hzHearBtn", "hzStoryBtn",
                "storyBtn", "hearBtn", "writeBtn", "matchBtn", "learnBtn", "allBtn",
                // 📘 a unit's page: opened from its chip, which has no id; the
                // last unit has the longest reading row of the eight
                "unit:7"];
  // How many controls each screen must offer for the walk to have measured
  // anything (a unit's page has five: ‹, cards, 配对, 听一听 and ✍️).
  const FLOOR = {};
  let screensSeen = 0;
  for (const [w, h] of SIZES) {
    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    try {
      for (const id of OPEN) {
        await p2.goto(baseURL + "wordcards.html", { waitUntil: "load" });
        await p2.evaluate((id) => id.indexOf("unit:") === 0
          ? document.querySelectorAll("#unitGrid .chip")[+id.slice(5)].click()
          : document.getElementById(id).click(), id);
        await p2.waitForTimeout(250);
        if (id === "storyBtn" || id === "hzStoryBtn") {
          await p2.evaluate(() => document.querySelector("#books .book").click());
          await p2.waitForTimeout(250);
        }
        const r = await p2.evaluate(() => {
          const vis = (e) => { const b = e.getBoundingClientRect();
            return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
          const scr = [...document.querySelectorAll(".wrap")].find((x) => !x.classList.contains("hidden") && vis(x));
          if (!scr) return { scr: null, bad: [] };
          const els = [...scr.querySelectorAll("button, svg.wpad, #spic, .lpic, .lchar")]
            .filter(vis).filter((e) => !e.parentElement.closest("button"));
          const name = (e) => e.id || (e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className);
          const bad = [];
          for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
            if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
            const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
            const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (ox > 1 && oy > 1) bad.push(name(els[i]) + " over " + name(els[j]) + " by " + Math.round(ox) + "x" + Math.round(oy));
          }
          return { scr: scr.id, n: els.length, bad };
        });
        assert.ok(r.scr, `${w}x${h}: ${id} opened no screen`);
        assert.ok(r.n >= (FLOOR[id] || 3), `${w}x${h}: ${id} found only ${r.n} controls on #${r.scr} — the walk measured nothing`);
        screensSeen += 1;
        assert.deepEqual(r.bad, [], `${w}x${h}: on #${r.scr} (via ${id}) something paints over a control`);
      }
    } finally {
      await ctx2.close();
    }
  }
  assert.equal(screensSeen, SIZES.length * OPEN.length, "every screen at every size was measured");
});

// ---------------------------------------------------------------------------
// JOSH'S OWN PHONE. The owner (2026-11): these games are played ONLY in
// portrait, ONLY on an iPhone 17 Pro — 402x874 CSS px, opened from the home
// screen, where the Dynamic Island takes 62px at the top and the home bar 34px
// at the bottom. No browser emulates a notch, so the safe area is put in by
// REWRITING every `env(safe-area-inset-*)` the served CSS and HTML actually
// use to the phone's real values: the pages' own padding rules then apply
// exactly as they do on the device, rather than a test guessing where they go.
// ---------------------------------------------------------------------------
const IP17 = { w: 402, h: 874, top: 62, bottom: 34 };
async function ip17Page() {
  const ctx = await browser.newContext({ viewport: { width: IP17.w, height: IP17.h }, isMobile: true, hasTouch: true });
  await rewriteServed(ctx, /\.(css|html)(\?.*)?$|\/$/, (body) => body.replace(/env\(\s*safe-area-inset-(top|right|bottom|left)\s*(,[^()]*(\([^()]*\))?[^()]*)?\)/g,
    (m, side) => (side === "top" ? IP17.top : side === "bottom" ? IP17.bottom : 0) + "px"));
  return { ctx, p: await ctx.newPage() };
}

test("📱 Josh's iPhone 17 Pro: every one of his games fits the screen, under the Dynamic Island and above the home bar", async () => {
  // Measured on the device's geometry, Copy My Picture's bottom row of cells
  // ran 21px past the bottom of the screen (its cells grew to 102px), and the
  // top bar — "Josh's Games" plus the mute — took 157px above EVERY game. In a
  // game the mute now floats into the game bar's fourth slot, so the bar the
  // title used to need is the game's.
  //
  // THE CLAIM: on the first round of every game, (1) no control starts under
  // the Dynamic Island, (2) none runs off the bottom of the screen, (3) none has
  // its CENTRE in the home-bar strip, where a tap meets the swipe-home gesture,
  // and (4) nothing scrolls sideways. A control that merely dips into the strip
  // with its centre above it is still a comfortable tap, so that is allowed.
  const { ctx, p } = await ip17Page();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const pad = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".topbar")).paddingTop));
    assert.ok(pad >= IP17.top, `fixture: the safe-area rewrite did not apply (top bar padding ${pad}px)`);
    const door = await p.evaluate(() => ({ over: document.documentElement.scrollHeight - innerHeight, last: Math.max(...[...document.querySelectorAll(".start-tile")].map((e) => e.getBoundingClientRect().bottom)) }));
    assert.ok(door.over <= 0, `the front door stands still: nothing to scroll (${door.over}px)`);
    assert.ok(door.last <= IP17.h - IP17.bottom, `every door ends above the home bar (${Math.round(door.last)})`);
    const ids = await p.evaluate(() => (window.JoshGames || []).filter((g) => !g.hl).map((g) => g.id));
    assert.ok(ids.length >= 200, `fixture: only ${ids.length} of Josh's games found`);
    const bad = [];
    for (const id of ids) {
      await p.evaluate((h) => { location.hash = h; }, "#" + id);
      await p.waitForFunction((id) => { const s = document.getElementById("screen-" + id); return s && !s.hidden; }, id);
      await p.waitForTimeout(60);
      const r = await p.evaluate(([T, B, H]) => {
        const scr = [...document.querySelectorAll(".screen")].find((s) => !s.hidden);
        const out = [];
        for (const e of document.querySelectorAll("button, a[href], [role=button], [data-correct], [data-toy]")) {
          if (e.closest("[hidden]") || e.closest("[data-adult]")) continue;
          const q = e.getBoundingClientRect();
          if (!q.width || !q.height || getComputedStyle(e).visibility === "hidden" || getComputedStyle(e).opacity === "0") continue;
          const k = ((e.id || e.className || e.tagName) + "").slice(0, 28);
          if (q.top < T - 1) out.push(k + " under the island (top " + Math.round(q.top) + ")");
          if (q.bottom > H + 1) out.push(k + " off the bottom (" + Math.round(q.bottom) + ")");
          else if ((q.top + q.bottom) / 2 > H - B) out.push(k + " centred in the home bar (" + Math.round((q.top + q.bottom) / 2) + ")");
        }
        const ovf = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        if (ovf > 1) out.push("scrolls sideways " + ovf + "px");
        // The mute floats over the game in its own corner (it lives in the top
        // bar, outside every screen, so the per-screen spacing audits cannot see
        // it): it must be a full kid tap and clear every control of the game.
        const m = document.getElementById("sound-toggle").getBoundingClientRect();
        if (m.width < 75 || m.height < 75) out.push("the mute is " + Math.round(m.width) + "px");
        for (const e of scr.querySelectorAll("button, a[href], [role=button]")) {
          if (e.closest("[hidden]")) continue;
          const q = e.getBoundingClientRect(); if (!q.width) continue;
          const ox = Math.min(q.right, m.right) - Math.max(q.left, m.left), oy = Math.min(q.bottom, m.bottom) - Math.max(q.top, m.top);
          const gap = ox > 4 ? Math.max(q.top, m.top) - Math.min(q.bottom, m.bottom) : oy > 4 ? Math.max(q.left, m.left) - Math.min(q.right, m.right) : 99;
          if ((ox > 1 && oy > 1) || gap < 14) out.push("the mute crowds " + ((e.className || e.tagName) + "").slice(0, 20) + " (gap " + Math.round(gap) + ")");
        }
        return out;
      }, [IP17.top, IP17.bottom, IP17.h]);
      if (r.length) bad.push(id + ": " + r.slice(0, 3).join("; "));
    }
    assert.deepEqual(bad, [], `on an iPhone 17 Pro:\n${bad.join("\n")}`);
  } finally {
    await ctx.close();
  }
});

test("📱 Josh's iPhone 17 Pro: all ten puzzles — every piece, the board, the box lid and the party sit between the Dynamic Island and the home bar, and every place on the board can be reached by the finger that holds a piece", async () => {
  const { ctx, p } = await ip17Page();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const pad = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".topbar")).paddingTop));
    assert.ok(pad >= IP17.top, "fixture: the safe area applied");
    const ids = await p.evaluate(() => JigData.PUZZLES.map((q) => q.id)), bad = [];
    assert.equal(ids.length, 10);
    for (const id of ids) {
      await p.evaluate((k) => { location.hash = "#jig-play"; window.__JIG.start(k); }, id);
      await p.waitForFunction((k) => { const s = window.__JIG.state(); return s && s.id === k && s.ready; }, id);
      bad.push(...await p.evaluate(([k, T, B, H]) => {
        const out = [], r = (e) => e.getBoundingClientRect(), b = r(document.querySelector(".jig-board"));
        const all = [...document.querySelectorAll("#screen-jig-play button")].map((e) => [e.className, r(e)]).filter((x) => x[1].width).concat([["board", b]]);
        for (const [n, q] of all) { if (q.top < T) out.push(n + " under the island"); if (q.bottom > H - B + 1) out.push(n + " in the home bar (" + Math.round(q.bottom) + ")"); }
        if (b.width < 330) out.push("the board is only " + Math.round(b.width) + "px");
        if (document.documentElement.scrollHeight > H + 1) out.push("the page scrolls");
        // a held piece rides above the finger: for the bottom row the finger is
        // lowest, and it must still be on the glass above the home bar
        const n = JigData.PUZZLES.find((q) => q.id === k), low = window.__JIG.spot(n.cols * n.rows - 1);
        if (low.y + window.__JIG.lift > H - B) out.push("the bottom row needs a finger in the home bar");
        // the pieces are big enough to see what is on them
        for (const c of document.querySelectorAll(".jig-slot canvas")) { const q = r(c), s = Math.min(q.width / c.width, q.height / c.height); if (Math.max(c.width * s, c.height * s) < 66) out.push("a tiny piece"); }
        return out.map((x) => k + ": " + x);
      }, [id, IP17.top, IP17.bottom, IP17.h]));
      await p.evaluate(() => { for (let g = 0; g < 60 && document.querySelector(".jig-slot[data-piece]"); g++) { const b = document.querySelector(".jig-slot[data-piece]"); b.click(); b.click(); } });
      await p.locator(".jig-party").waitFor({ state: "visible" });
      const end = await p.locator(".jig-next").boundingBox();
      if (end.y + end.height > IP17.h - IP17.bottom + 1) bad.push(id + ": ▶ in the home bar");
    }
    assert.deepEqual(bad, []);
  } finally {
    await ctx.close();
  }
});

test("📱 Josh's iPhone 17 Pro: every page of every Poopa book, the brushing, the bang and the party sit between the Dynamic Island and the home bar, his round page as wide as the phone", async () => {
  const { ctx, p } = await ip17Page();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(baseURL + "#poopa-home", { waitUntil: "load" });
    const pad = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".topbar")).paddingTop));
    assert.ok(pad >= IP17.top, "fixture: the safe area applied");
    await p.waitForFunction(() => window.PoopaRender.isReady());
    const bad = [];
    const look = (label) => p.evaluate(([k, T, B, H]) => {
      const out = [], r = (e) => e.getBoundingClientRect(), won = !document.querySelector(".poopa-party").hidden;
      for (const e of document.querySelectorAll("#screen-poopa-play button, #sound-toggle")) {
        const q = r(e); if (!q.width) continue;
        const n = String(e.className).split(" ").pop() || e.id;
        if (q.top < T) out.push(n + " under the island (" + Math.round(q.top) + ")");
        if (q.bottom > H - B + 1) out.push(n + " in the home bar (" + Math.round(q.bottom) + ")");
      }
      const c = r(document.querySelector(".poopa-page")), v = window.__POOPA.stage().view;
      const top = c.top + v.oy, bottom = top + 140 * v.k, left = c.left + v.ox, right = left + 100 * v.k;
      if (top < T || bottom > H - B + 1 || left < -1 || right > innerWidth + 1) out.push("his page runs off the glass");
      if (!won && 100 * v.k < 372) out.push("his page is only " + Math.round(100 * v.k) + "px wide");
      if (document.documentElement.scrollHeight > H + 1) out.push("the page scrolls");
      return out.map((x) => k + ": " + x);
    }, [label, IP17.top, IP17.bottom, IP17.h]);
    await p.evaluate(() => { location.hash = "#poopa-play"; });
    await p.locator("#screen-poopa-play").waitFor({ state: "visible" });
    await p.waitForFunction(() => window.__POOPA.stage().view.k > 1, null, { timeout: 8000 }); // his page takes its size with its first frame: online, on a busy machine, this looked before that
    const shape = await p.evaluate(() => [window.PoopaData.BOOKS.length, window.PoopaData.PAGES.length]);
    assert.deepEqual(shape, [8, 4], "eight books of four pages");
    for (let b = 1; b <= shape[0]; b++) for (let g = 0; g < shape[1]; g++) {
      await p.evaluate(([x, y]) => window.__POOPA.open(x, y, 0), [b, g]);
      await p.waitForTimeout(60);
      bad.push(...await look("book " + b + " page " + (g + 1)));
      // every piece of junk is where a finger can reach it, on the glass
      bad.push(...await p.evaluate(([k, T, B, H]) => {
        const c = document.querySelector(".poopa-page").getBoundingClientRect(), v = window.__POOPA.stage().view;
        return window.__POOPA.state().J.map((j) => ({ x: c.left + v.ox + j.x * v.k, y: c.top + v.oy + j.y * v.k }))
          .filter((q) => q.x < 6 || q.x > innerWidth - 6 || q.y < T || q.y > H - B).map(() => k + ": junk off the glass");
      }, ["book " + b + " page " + (g + 1), IP17.top, IP17.bottom, IP17.h]));
    }
    await p.evaluate(() => { const P = window.__POOPA; P.open(1, 3, 1); window.PoopaLogic.startBrush(P.state()); });
    await p.waitForTimeout(500);
    bad.push(...await look("brushing"));
    await p.evaluate(() => {
      const P = window.__POOPA, L = window.PoopaLogic;
      P.open(1, 3, 0); P.quick(true);
      for (let i = 0; i < 60 * 400 && !P.state().over; i++) {
        const s = P.state(), a = L.advice(s), j = a.do === "eat" && s.J.find((q) => q.id === a.id);
        if (a.do === "spit" && i % 20 === 0) L.spit(s);
        if (a.do === "brush" && i % 30 === 0) L.startBrush(s);
        if (a.do === "rub" && i % 12 === 0) L.dabNext(s);
        const to = j ? { x: j.x, y: j.y } : null;
          if (s.phase === "play" || s.phase === "brush") { L.step(s, to); if (s.phase === "play" || s.phase === "brush") { L.take(s); continue; } }
          P.run(20, to);
      }
    });
    await p.waitForFunction(() => !document.querySelector(".poopa-party").hidden, null, { timeout: 8000 });
    await p.waitForTimeout(150);
    bad.push(...await look("the party"));
    assert.deepEqual(bad, [], "on an iPhone 17 Pro");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

// The test above walks Josh's registered games; everything that is NOT a
// registered game — the launcher's own screens, every Gobble place, every Game
// Night box (fresh and mid-turn) and Word Cards (its menu, every mode and every
// page of every book) — had been measured on phones without the island and the
// home bar, never on the phone he holds. Measured clean when written (2026-11):
// this is coverage, not a fix, and it exists so the next screen inherits it.
// Inside an inner scroller a control below the scroller's edge is not "off the
// screen", it is the next thing to scroll to — so the scroller is scrolled to
// its end and its LAST control must come to rest above the home bar.
// Everything he can pick on his own home, on one screen. A quarter of it was
// below the edge of his phone: a "Josh's Games" row nobody reads, his buddy on a
// line of his own and Today on another left Science, Fun, Friends and World to
// be scrolled to. The mute sits in the menu's own bar now, as it does in a game.
test("📱 iPhone 17 Pro: his home shows everything he can pick with no scrolling, and on every menu in the app the mute sits in the bar with nothing above it", async () => {
  const { ctx, p } = await ip17Page();
  const bad = [];
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const cats = await p.evaluate(() => [...document.querySelectorAll("#screen-home [data-cat]")].map((t) => "cat-" + t.dataset.cat));
    assert.equal(cats.length, 8, "fixture: his eight categories");
    for (const wide of [false, true]) {
      if (wide) await p.addStyleTag({ content: "* { font-family: 'DejaVu Sans', sans-serif !important; }" });
      const worlds = ["hole-home", "board-home", "seek-home", "color-home", "jig-home", "town-home", "town-dig", "poopa-home"];
      for (const id of ["home", "today", "stickers", "progress"].concat(cats, worlds)) {
        await p.evaluate((h) => { location.hash = h; }, "#" + id);
        await p.waitForFunction((k) => { const s = document.getElementById("screen-" + k); return s && !s.hidden; }, id);
        await p.waitForTimeout(80);
        const r = await p.evaluate(([T, B, H]) => {
          const s = document.querySelector(".screen:not([hidden])"), out = [];
          if (document.querySelector(".brand").offsetWidth) out.push("a \"Josh's Games\" row above the bar");
          const m = document.getElementById("sound-toggle").getBoundingClientRect(), back = s.querySelector(".game__bar button").getBoundingClientRect();
          if (m.width < 75 || m.top < T || Math.abs((m.top + m.bottom) - (back.top + back.bottom)) > 4) out.push("the mute is not in the bar (" + Math.round(m.top) + ", the bar's button at " + Math.round(back.top) + ")");
          if (back.top > T + 20) out.push("the bar starts at " + Math.round(back.top) + ": something sits above it");
          for (const e of s.querySelectorAll("button, a[href], .game__title")) {
            const q = e.getBoundingClientRect(); if (!q.width) continue;
            const gap = Math.max(q.left - m.right, m.left - q.right, q.top - m.bottom, m.top - q.bottom);
            if (gap < (e.matches(".game__title") ? 0 : 15)) out.push("the mute crowds " + (e.className || e.id) + " (" + Math.round(gap) + ")");
          }
          if (s.id === "screen-home") {
            const picks = [...s.querySelectorAll(".tile, .buddy__pick")];
            if (picks.length !== 12) out.push(picks.length + " things to pick");
            for (const e of picks) {
              const q = e.getBoundingClientRect(), k = e.getAttribute("aria-label");
              if (q.top < T || q.bottom > H - B) out.push(k + " is not on the first screen (" + Math.round(q.top) + ".." + Math.round(q.bottom) + ")");
              const l = e.querySelector(".tile__label"); if (!l) continue;
              const rg = document.createRange(); rg.selectNodeContents(l);
              const ink = rg.getBoundingClientRect();
              if (ink.left < q.left + 2 || ink.right > q.right - 2 || rg.getClientRects().length > 1) out.push(k + ": its name does not fit on it");
              const c = e.querySelector(".cover").getBoundingClientRect();
              if (c.width < 70 || c.bottom > ink.top + 4 && c.right > ink.left + 4) out.push(k + ": its picture (" + Math.round(c.width) + "px) is small or under its name");
            }
          }
          return out;
        }, [IP17.top, IP17.bottom, IP17.h]);
        if (r.length) bad.push(id + (wide ? " (wide font)" : "") + ": " + r.slice(0, 4).join("; "));
      }
    }
    assert.deepEqual(bad, [], "on an iPhone 17 Pro:\n" + bad.join("\n"));
  } finally { await ctx.close(); }
});

test("📱 iPhone 17 Pro: the screens that are not games fit too — launcher, Gobble, Game Night, Seek & Find, New Worlds, Word Cards", async () => {
  const { ctx, p } = await ip17Page();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const check = (label) => p.evaluate(([T, B, Hh, label]) => {
    const out = [];
    const scroller = (el) => { let s = el.parentElement; while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement; return s; };
    const fits = document.documentElement.scrollHeight <= Hh + 1;
    for (const e of document.querySelectorAll("button, a[href], [role=button], [data-correct], [data-toy]")) {
      if (e.closest("[hidden]") || e.closest("[data-adult]")) continue;
      const cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.display === "none") continue;
      const q = e.getBoundingClientRect(); if (!q.width || !q.height) continue;
      const k = ((e.id || e.className || e.tagName) + "").slice(0, 28);
      if (q.top + scrollY < T - 1) out.push(k + " under the island (" + Math.round(q.top + scrollY) + ")");
      const sc = scroller(e);
      if (sc) { const sq = sc.getBoundingClientRect(); if (q.top < sq.top - 1 || q.bottom > sq.bottom + 1) continue; }
      if (fits && q.bottom > Hh + 1) out.push(k + " off the bottom (" + Math.round(q.bottom) + ")");
      else if (fits && (q.top + q.bottom) / 2 > Hh - B) out.push(k + " centred in the home bar (" + Math.round((q.top + q.bottom) / 2) + ")");
    }
    let scrollers = 0;
    for (const sc of document.querySelectorAll("*")) {
      if (!sc.offsetParent || !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) continue;
      scrollers++;
      const prev = sc.scrollTop; sc.scrollTop = 1e6;
      const last = [...sc.querySelectorAll("button")].filter((b) => b.offsetParent).pop();
      if (last) { const q = last.getBoundingClientRect(); if ((q.top + q.bottom) / 2 > Hh - B) out.push("the last control in " + (sc.id || sc.className) + " rests in the home bar (" + Math.round((q.top + q.bottom) / 2) + ")"); }
      sc.scrollTop = prev;
    }
    const ovf = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (ovf > 1) out.push("scrolls sideways " + ovf + "px");
    return out.length ? label + ": " + out.slice(0, 3).join("; ") : "";
  }, [IP17.top, IP17.bottom, IP17.h, label]);
  const bad = [], seen = { nav: 0, hole: 0, board: 0, mid: 0, seek: 0, color: 0, town: 0, wc: 0, pages: 0 };
  const note = (r) => { if (r) bad.push(r); };
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    // 1. the launcher's own screens (derived: every screen that is not a game)
    const screens = await p.evaluate(() => [...document.querySelectorAll(".screen")].map((s) => s.id.replace(/^screen-/, ""))
      .filter((id) => id !== "start" && !(window.JoshGames || []).some((g) => g.id === id)));
    for (const h of screens) {
      await p.evaluate((h) => { location.hash = h; }, "#" + h);
      await p.waitForTimeout(80);
      if (!(await p.evaluate((h) => { const s = document.getElementById("screen-" + h); return s && !s.hidden; }, h))) continue;
      seen.nav++; note(await check(h));
    }
    // 2. Gobble: every land page and every place
    for (const ld of await p.evaluate(() => HoleData.LANDS.map((l) => l.id))) {
      await p.evaluate((h) => { location.hash = h; }, "#hole-land-" + ld);
      await p.waitForTimeout(80); seen.nav++; note(await check("hole-land-" + ld));
    }
    await p.evaluate(() => window.__HOLE.reset({ demoSeen: true }));
    for (const id of await p.evaluate(() => HoleData.SCENES.map((s) => s.id))) {
      await p.evaluate((id) => { location.hash = "#hole-play"; window.__HOLE.start(id, {}); }, id);
      await p.waitForTimeout(40); seen.hole++; note(await check("gobble " + id));
    }
    // 3. Game Night: every box fresh against the computer, then every mid-turn state
    for (const id of await p.evaluate(() => BoardData.BOXES.map((b) => b.id))) {
      await p.evaluate((id) => { window.__BOARD.reset({ introSeen: true }); location.hash = "#board-play"; window.__BOARD.start(id, "river", true, 7); }, id);
      await p.waitForTimeout(150); seen.board++; note(await check("board " + id));
    }
    for (const [box, drive] of BOARD_MIDTURN) {
      const ok = await p.evaluate((a) => {
        window.__BOARD.reset({ introSeen: true });
        const L = window.BoardLogic;
        const st = L.create({ board: a[0], seats: [{ who: "josh" }, { who: "river", cpu: true }], seed: 5, first: a[0] === "gofish" ? 1 : 0 });
        if (!(0, eval)("(" + a[1] + ")")(L, st)) return false;
        return window.__BOARD.load(a[0], st);
      }, [box, drive.toString()]);
      assert.ok(ok, `fixture: ${box}'s mid-turn state loads`);
      await p.waitForTimeout(250); seen.mid++; note(await check("board " + box + " mid-turn"));
    }
    // 3b. Seek & Find: every place, and the party
    await p.evaluate(() => window.__SEEK.reset());
    for (const id of await p.evaluate(() => SeekData.PLACES.map((x) => x.id))) {
      await p.evaluate((id) => { location.hash = "#seek-play"; window.__SEEK.start(id, {}); }, id);
      await p.waitForTimeout(120); seen.seek++; note(await check("seek " + id));
    }
    await p.evaluate(() => { const r = window.__SEEK; for (const it of r.items().map((x, i) => [x, i])) if (it[0].role === "find" || it[0].role === "buddy") window.__SEEK.markForTest(it[1]); });
    await p.locator(".seek-win").waitFor({ state: "visible", timeout: 4000 });
    seen.seek++; note(await check("seek party"));
    await p.evaluate(() => { location.hash = "#seek-album"; });
    await p.locator("#screen-seek-album").waitFor({ state: "visible" });
    await p.waitForTimeout(120); seen.seek++; note(await check("seek album"));
    // 3c. 🎨 Color Book: every page, and a finished page's crayon box
    await p.evaluate(() => window.__COLOR.reset());
    for (const id of await p.evaluate(() => ColorData.PAGES.map((x) => x.id).concat("draw"))) {
      await p.evaluate((id) => { location.hash = "#color-play"; window.__COLOR.start(id, {}); }, id);
      await p.waitForTimeout(120); seen.color = (seen.color || 0) + 1; note(await check("color " + id));
    }
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("josh-color-v1") || "{}");
      s.stars = { sun: 1 }; s.runs = {}; localStorage.setItem("josh-color-v1", JSON.stringify(s));
    });
    await p.reload({ waitUntil: "load" });
    await p.evaluate(() => { location.hash = "#color-play"; window.__COLOR.start("sun", {}); });
    await p.waitForTimeout(200); seen.color++; note(await check("color free paint"));
    // 3d. ✨ New Worlds: the hub, every world's levels, and every level at
    // its start, two steps in, and at its party (derived from the registry)
    await p.evaluate(() => window.__TOWN.reset());
    await p.evaluate(() => { location.hash = "#town-home"; });
    await p.waitForTimeout(120); seen.town++; note(await check("new worlds"));
    for (const w of await p.evaluate(() => window.__TOWN.worlds())) {
      await p.evaluate((h) => { location.hash = h; }, "#town-" + w.id);
      await p.waitForTimeout(120); seen.town++; note(await check("new worlds " + w.id));
      for (const l of w.levels) {
        await p.evaluate(([a, b]) => window.__TOWN.start(a, b, { seed: 3 }), [w.id, l]);
        await p.waitForTimeout(200); seen.town++; note(await check(w.id + "/" + l));
        for (let i = 0; i < 40; i++) {
          const more = await p.evaluate(() => { if (document.querySelector("#screen-town-play").dataset.done === "1") return false; const e = document.querySelector("#screen-town-play [data-correct]"); if (e) e.click(); return true; });
          if (!more) break;
          await p.waitForTimeout(i === 1 ? 900 : 700);
          if (i === 1) { seen.town++; note(await check(w.id + "/" + l + " two steps in")); }
        }
        await p.waitForTimeout(1200); seen.town++; note(await check(w.id + "/" + l + " party"));
      }
    }
    // 4. Word Cards: the menu, every button on it, and every page of every book
    const wc = async () => { await p.goto(baseURL + "wordcards.html", { waitUntil: "load" }); await p.waitForTimeout(80); };
    await wc(); note(await check("word cards menu"));
    const n = await p.evaluate(() => document.querySelectorAll("#menu button").length);
    for (let i = 0; i < n; i++) {
      await wc();
      const b = await p.evaluate((i) => { const b = document.querySelectorAll("#menu button")[i]; if (!b || !b.offsetParent || b.classList.contains("jump") /* it only scrolls this menu: toys.test.js */) return null; b.click(); return { id: b.id, t: b.textContent.trim().slice(0, 24) }; }, i);
      if (!b) continue;
      await p.waitForTimeout(250); seen.wc++; note(await check("word cards " + b.t));
      if (b.id !== "storyBtn" && b.id !== "hzStoryBtn") continue;
      for (const book of await p.evaluate(() => [...document.querySelectorAll(".book")].filter((x) => x.offsetParent).map((x) => x.dataset.book))) {
        await p.evaluate((id) => [...document.querySelectorAll(".book")].find((x) => x.dataset.book === id).click(), book);
        await p.waitForTimeout(250);
        for (let g = 0; g < 20; g++) {
          seen.pages++; note(await check("book " + book + " page " + (g + 1)));
          const more = await p.evaluate(() => { const m = /(\d+)\s*\/\s*(\d+)/.exec(document.getElementById("scount").textContent); if (!m || +m[1] >= +m[2]) return false; document.getElementById("snext").click(); return true; });
          if (!more) break;
          await p.waitForTimeout(250);
        }
        await p.evaluate(() => document.getElementById("sback").click());
        await p.waitForTimeout(250);
      }
    }
    // a walk that silently skipped a section would pass on nothing
    assert.ok(seen.nav >= 25 && seen.hole >= 70 && seen.board >= 40 && seen.mid >= 10 && seen.seek >= 7 && seen.color >= 29 && seen.town >= 14 && seen.wc >= 40 && seen.pages >= 140,
      `fixture: too little was measured ${JSON.stringify(seen)}`);
    assert.deepEqual(bad, [], `on an iPhone 17 Pro:\n${bad.join("\n")}`);
    assert.deepEqual(errs, [], "no page errors");
  } finally {
    await ctx.close();
  }
});

test("📱 iPhone 17 Pro: on EVERY Color Book page, each number he taps is his own shape, inside the safe area — and ▶ shows a giant page he can see", async () => {
  // The audit (2026-12) played all 51 pages here to the end with real taps; this
  // is its cheap, every-number half. For each numbered shape: bring it into view
  // the way a finger's tap does, then ask the BROWSER what is on top at its
  // number. Only the browser can see an ink line, a label or a later shape
  // covering it; the engine's owner grid cannot.
  const { ctx, p } = await ip17Page();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    await p.evaluate(() => window.__COLOR.reset());
    const bad = [];
    let checked = 0;
    for (const id of await p.evaluate(() => ColorData.PAGES.map((x) => x.id))) {
      await p.evaluate((id) => { location.hash = "#color-play"; window.__COLOR.start(id, {}); }, id);
      await p.locator("#screen-color-play").waitFor({ state: "visible" });
      const r = await p.evaluate(({ top, h, bottom }) => {
        const out = [];
        for (const t of window.__COLOR.todo()) {
          const q = window.__COLOR.pointOf(t.i);
          const e = document.elementFromPoint(q.x, q.y);
          if (q.y < top || q.y > h - bottom) out.push("#" + t.i + " at y" + Math.round(q.y));
          else if (!e || e.getAttribute("data-i") !== String(t.i)) out.push("#" + t.i + " is under " + (e ? e.tagName + (e.getAttribute("data-i") ? "#" + e.getAttribute("data-i") : "." + e.className) : "nothing"));
        }
        return { out, n: window.__COLOR.todo().length };
      }, IP17);
      checked += r.n;
      for (const x of r.out) bad.push(id + ": " + x);
    }
    assert.ok(checked >= 2000, "fixture: the walk reached the numbers (" + checked + ")");
    assert.deepEqual(bad, [], "a number on the iPhone 17 Pro that a tap cannot reach:\n" + bad.slice(0, 20).join("\n"));
    // ▶ on a finished page shows the NEXT page: for a giant one, a square from
    // its middle, never the whole page squeezed to an 11px strip
    const pair = await p.evaluate(() => { const P = ColorData.PAGES; const k = P.findIndex((x, j) => j + 1 < P.length && P[j + 1].h); return [P[k].id, P[k + 1].id]; });
    await p.evaluate((id) => { const s = JSON.parse(localStorage.getItem("josh-color-v1") || "{}"); s.stars = { [id]: 1 }; s.runs = {}; localStorage.setItem("josh-color-v1", JSON.stringify(s)); }, pair[0]);
    await p.reload({ waitUntil: "load" });
    await p.evaluate((id) => { location.hash = "#color-play"; window.__COLOR.start(id, {}); }, pair[0]);
    await p.locator(".color-next").waitFor({ state: "visible" });
    const vb = await p.evaluate(() => document.querySelector(".color-next__pic svg").getAttribute("viewBox").split(" ").map(Number));
    assert.ok(vb[0] === 0 && vb[2] === vb[3], pair[1] + ": ▶'s picture is a square of the page, not the whole tall page in a square (" + vb.join(" ") + ")");
  } finally { await ctx.close(); }
});

test("📱 iPhone 17 Pro: every Chinese UNIT page — the ✓ never touches a character, no count breaks apart, every button on the first screen", async () => {
  // The audit on the 17 Pro found the known ✓ drawn INSIDE the tile's top
  // right, running into 冷, 甜, 节, 动 — any character with ink up there — and
  // the progress line leaving "yet" alone on a line. Walked here for every
  // unit with every character known (the most ✓s) and with a mix of states.
  const { ctx, p } = await ip17Page();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    const bad = []; let badges = 0, units = 0;
    for (const mix of [false, true]) {
      await p.evaluate((mix) => {
        localStorage.clear();
        const days = ["2026-12-01", "2026-12-02", "2026-12-03"], seen = {}, pile = [];
        [...new Set(UNITS.map((u) => u[0]).join(""))].forEach((h, k) => {
          if (!mix || k % 3 === 0) seen[h] = { d: days, m: 0 };
          else if (k % 3 === 1) { seen[h] = { d: days.slice(0, 1), m: 1 }; pile.push(h); }
        });
        localStorage.setItem("wc-hz-seen", JSON.stringify(seen));
        localStorage.setItem("wc-hzpile", JSON.stringify(pile));
      }, mix);
      await p.reload({ waitUntil: "load" });
      const n = await p.evaluate(() => UNITS.length);
      for (let u = 0; u < n; u++) {
        await p.evaluate((u) => [...document.querySelectorAll("#unitGrid .chip")][u].click(), u);
        await p.waitForTimeout(120);
        const r = await p.evaluate(([T, B, Hh]) => {
          const out = [], unit = document.getElementById("unit"), sq = unit.getBoundingClientRect();
          let badges = 0;
          for (const t of unit.querySelectorAll(".uchars span.known")) {
            const a = getComputedStyle(t, "::after"), tr = t.getBoundingClientRect();
            const w = parseFloat(a.width), h = parseFloat(a.height);
            const bx = { l: tr.right + parseFloat(a.right) * -1 - w, t: tr.top + parseFloat(a.top), r: tr.right - parseFloat(a.right), b: tr.top + parseFloat(a.top) + h };
            const rg = document.createRange(); rg.selectNodeContents(t); const ink = rg.getBoundingClientRect();
            badges++;
            if (bx.l < ink.right && bx.r > ink.left && bx.t < ink.bottom && bx.b > ink.top) out.push(t.textContent + "'s ✓ touches the character");
            if (bx.r > sq.right || bx.l < sq.left) out.push(t.textContent + "'s ✓ is clipped by the page edge");
          }
          for (const s of document.querySelectorAll("#uprog span"))
            if (s.getClientRects().length > 1) out.push('"' + s.textContent + '" breaks across lines');
          const btns = [...unit.querySelectorAll("button")].filter((b) => b.getClientRects().length);
          for (const b of btns) {
            const q = b.getBoundingClientRect();
            if (q.width < 75 || q.height < 75) out.push(b.id + " is " + Math.round(q.width) + "x" + Math.round(q.height));
            if (q.top < T - 1) out.push(b.id + " under the island");
          }
          // Every button on the FIRST screen, no scrolling: one to a row put
          // ✍️ Write 133-185px past the bottom, so he had to scroll for it.
          unit.scrollTop = 0;
          for (const b of btns) {
            const q = b.getBoundingClientRect();
            if (q.bottom > Hh - B + 1) out.push(b.id + " ends at " + Math.round(q.bottom) + ", below the screen (the home bar starts at " + (Hh - B) + ")");
            // two across makes each label three short lines: none may leave its button
            for (const s of b.querySelectorAll("span, small, b, i")) {
              const rg = document.createRange(); rg.selectNodeContents(s); const k = rg.getBoundingClientRect();
              if (k.width && (k.left < q.left || k.right > q.right || k.top < q.top || k.bottom > q.bottom)) out.push(b.id + ": \"" + s.textContent + "\" leaves its button");
            }
          }
          return { out, badges, buttons: btns.filter((b) => b.closest(".uacts")).length, prog: document.querySelectorAll("#uprog > span").length };
        }, [IP17.top, IP17.bottom, IP17.h]);
        units++; badges += r.badges;
        if (r.buttons !== 5) bad.push("unit " + (u + 1) + ": " + r.buttons + " buttons, not 5 (a page with fewer would fit by losing one)");
        if (r.prog !== 3) bad.push("unit " + (u + 1) + ": the progress line has " + r.prog + " counts, not 3");
        for (const o of r.out) bad.push("unit " + (u + 1) + (mix ? " (mixed)" : "") + ": " + o);
        await p.evaluate(() => document.getElementById("uback").click());
        await p.waitForTimeout(120);
      }
    }
    // a walk that drew no ✓ would pass on nothing
    assert.ok(units >= 16 && badges >= 200, `fixture: ${units} unit pages, ${badges} ✓ badges measured`);
    assert.deepEqual(bad, [], "a unit page on the iPhone 17 Pro:\n" + bad.join("\n"));
    assert.deepEqual(errs, [], "no page errors");
  } finally {
    await ctx.close();
  }
});

test("📱 iPhone 17 Pro: a 新字 lesson's WRITE step — one character on the pad, every control big, nothing off the screen", async () => {
  // After he reads a character his class asks him to write, ▶ opens the 写字
  // pad on that one character, with no ◀ ▶ and no meter. Walked for EVERY such
  // character (derived from the page), so a long meaning on one of them cannot
  // hide below the fold or crowd the bar.
  const { ctx, p } = await ip17Page();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try {
    await p.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await p.evaluate(() => { localStorage.clear(); document.getElementById("learnBtn").click(); });
    const pages = await p.evaluate(() => lPages.map((x, k) => [x, k]).filter(([x]) => x.kind === "meet" && xinWrites(x.card)).map(([, k]) => k));
    const bad = []; let walked = 0, smallest = Infinity;
    for (const k of pages) {
      const r = await p.evaluate(([k, T, B, Hh]) => {
        lp = k; lRender(); lShow("read");
        document.getElementById("lgo").click();
        const out = [], w = document.getElementById("write");
        const ch = lCard()[0];
        if (w.classList.contains("hidden")) return { ch, out: ["the pad did not open"], pad: 0 };
        const btns = [...w.querySelectorAll("button")].filter((b) => b.getClientRects().length).map((b) => [b, b.getBoundingClientRect()]);
        for (const [b, q] of btns) {
          if (q.width < 75 || q.height < 75) out.push(b.id + " is " + Math.round(q.width) + "x" + Math.round(q.height));
          if (q.top < T - 1) out.push(b.id + " under the island");
          if ((q.top + q.bottom) / 2 > Hh - B) out.push(b.id + " in the home bar");
        }
        for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
          const a = btns[i][1], c = btns[j][1];
          const gap = Math.max(c.left - a.right, a.left - c.right, c.top - a.bottom, a.top - c.bottom);
          if (gap < 16) out.push(btns[i][0].id + " and " + btns[j][0].id + " are " + Math.round(gap) + "px apart");
        }
        const pad = document.getElementById("wpad").getBoundingClientRect();
        if (pad.bottom > Hh - B + 1) out.push("the pad runs into the home bar (" + Math.round(pad.bottom) + ")");
        for (const id of ["wpy", "wmean"]) {
          const e = document.getElementById(id);
          if (e.scrollWidth > e.clientWidth + 1) out.push(id + " is clipped: \"" + e.textContent + "\"");
        }
        if (document.documentElement.scrollHeight > Hh + 1) out.push("the page scrolls " + (document.documentElement.scrollHeight - Hh) + "px");
        if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push("scrolls sideways");
        document.getElementById("wback").click();
        return { ch, out, pad: Math.min(pad.width, pad.height) };
      }, [k, IP17.top, IP17.bottom, IP17.h]);
      walked++; smallest = Math.min(smallest, r.pad);
      for (const o of r.out) bad.push(r.ch + ": " + o);
    }
    assert.ok(walked >= 20, `fixture: only ${walked} write steps walked`);
    assert.ok(smallest >= 300, `the pad he writes on is only ${Math.round(smallest)}px on the 17 Pro`);
    assert.deepEqual(bad, [], "a 新字 write step on the iPhone 17 Pro:\n" + bad.join("\n"));
    // On a small phone the pad's row is what lets it grow past its 200px floor:
    // measured 284px at 320x568 and 252 at 320x480 with the solo row template,
    // 200 at both without it (the meter's and the nav's rows were left standing).
    for (const [w, h, min] of [[320, 568, 260], [320, 480, 230]]) {
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      const q = await c2.newPage();
      try {
        await q.goto(baseURL + "wordcards.html", { waitUntil: "load" });
        const pad = await q.evaluate(() => {
          document.getElementById("learnBtn").click();
          lp = lPages.findIndex((x) => x.kind === "meet" && xinWrites(x.card)); lRender(); lShow("read");
          document.getElementById("lgo").click();
          const r = document.getElementById("wpad").getBoundingClientRect();
          return Math.min(r.width, r.height);
        });
        assert.ok(pad >= min, `at ${w}x${h} the lesson's pad is only ${Math.round(pad)}px — its row is not giving it the room`);
      } finally { await c2.close(); }
    }
    assert.deepEqual(errs, [], "no page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards: 句子 fits every sentence, Chinese AND English — the card holds its picture and its words, the tiles are big — on a phone, a short phone, an iPad and on its side", async () => {
  // Walked for EVERY sentence his books can make (all of them, not only a fresh
  // save's), built to the end so the line is at its longest. Measured as INK
  // (a Range over the text), because a box can fit while the glyph spills: at
  // 320x480 a width-sized picture once ran out of the top of its card.
  // The English board (🧩 Build a sentence, over the 📚 Stories) is walked
  // twice: in the page's font and with its words forced into DejaVu Sans, the
  // wider face CI's WebKit draws them in (the "Chocolate" lesson).
  const SIZES = [[402, 874], [390, 844], [320, 568], [320, 480], [834, 1112], [844, 390], [568, 320]];
  const LANGS = [[false, false], [true, false], [true, true]];
  const bad = []; let walked = 0, walkedEn = 0, odds = 0;
  for (const [en, dejavu] of LANGS) for (const [w, h] of SIZES) {
    const c2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const q = await c2.newPage();
    const errs = []; q.on("pageerror", (e) => errs.push(e.message));
    try {
      await q.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      const r = await q.evaluate(([en, dejavu]) => {
        localStorage.clear();
        if (dejavu) { const st = document.createElement("style"); st.textContent = "#sent .jline, #sent .jword { font-family: 'DejaVu Sans' !important; }"; document.head.appendChild(st); }
        document.getElementById(en ? "sentEnBtn" : "sentBtn").click();
        jPool = en ? sentPool(STORIES, true) : sentPool(HZ_STORIES);
        const out = [], ink = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return rg.getBoundingClientRect(); };
        const portrait = innerHeight > innerWidth;
        let odd = 0;
        for (ji = 0; ji < jPool.length; ji++) {
          jRender();
          const st = jCur(), stage = document.getElementById("jstage").getBoundingClientRect();
          const tiles = [...document.querySelectorAll("#jtiles .jtile")];
          const rs = tiles.map((b) => b.getBoundingClientRect());
          rs.forEach((t, k) => {
            if (t.width < 75 || t.height < 75) out.push(st.text + ": a tile is " + Math.round(t.width) + "x" + Math.round(t.height));
            const g = ink(tiles[k].querySelector(".jword"));
            if (g.left < t.left || g.right > t.right) out.push(st.text + ": " + tiles[k].dataset.w + " spills out of its tile");
            for (let j = k + 1; j < rs.length; j++) {
              const u = rs[j], gap = Math.max(u.left - t.right, t.left - u.right, u.top - t.bottom, t.top - u.bottom);
              if (gap < 16) out.push(st.text + ": two tiles are " + Math.round(gap) + "px apart");
            }
          });
          // one left over in the last row stands in the middle of it, not alone at the left
          const T = document.getElementById("jtiles").getBoundingClientRect(), z = rs[rs.length - 1];
          if (rs.filter((t) => Math.abs(t.top - z.top) < 2).length === 1 && rs.length > 1) { odd += 1; if (Math.abs((z.left + z.right) / 2 - (T.left + T.right) / 2) > 2 || Math.abs(z.width - rs[0].width) > 1) out.push(st.text + ": the last tile stands alone at one side"); }
          // built to the end, the longest the line gets
          document.querySelectorAll("#jline .jslot").forEach((x, k, all) => { x.classList.add("in"); if (k === all.length - 1) x.textContent += st.end; });
          for (const [what, el] of [["picture", document.getElementById("jpic")], ["sentence", document.getElementById("jline")]]) {
            const g = ink(el);
            if (g.top < stage.top || g.bottom > stage.bottom || g.left < stage.left || g.right > stage.right)
              out.push(st.text + ": the " + what + " runs out of the card");
          }
          if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push(st.text + ": scrolls sideways");
          if (portrait && document.documentElement.scrollHeight > innerHeight + 1) out.push(st.text + ": the page scrolls");
        }
        return { out, n: jPool.length, odd };
      }, [en, dejavu]);
      walked += r.n; odds += r.odd; if (en) walkedEn += r.n;
      for (const o of r.out.slice(0, 6)) bad.push((en ? (dejavu ? "EN/DejaVu " : "EN ") : "") + w + "x" + h + " " + o);
      if (errs.length) bad.push(w + "x" + h + " page errors: " + errs.join("; "));
    } finally { await c2.close(); }
  }
  assert.ok(walked >= 55 * SIZES.length, `fixture: only ${walked} sentence screens measured`);
  assert.ok(walkedEn >= 2 * 90 * SIZES.length, `fixture: only ${walkedEn} English sentence screens measured`);
  assert.ok(odds >= 200, `fixture: only ${odds} boards with one tile left over`);
  assert.deepEqual(bad, [], "句子 on a phone or a tablet:\n" + bad.join("\n"));
});

test("📱 iPhone 17 Pro: the games that GROW still fit in their later rounds", async () => {
  // A first-round audit cannot see a game that grows. Walking all 200 games
  // round by round on the 17 Pro found four that outgrew the screen: Find the
  // Heroes reached 17 cells in three columns (a hero he hunts could be in the
  // row below the screen), The Big One's grid went 13px off the bottom, Team
  // Number Tower's ninth block pushed the second player's button off, and Team
  // Hop's token stood at left:100% when a player got home, scrolling the page
  // 24px sideways. Each is driven here to the round that broke it.
  // (Measured: reverting the side-by-side buttons ALONE leaves Team Number
  // Tower inside the screen now, because the in-game title also got smaller —
  // it fits by two fixes, either of which would do; the other three cases each
  // go red on their own fix's mutation.)
  const CASES = [["find-hero", 13], ["big-red-one", 4], ["team-build", 9], ["team-hop", 10]];
  const { ctx, p } = await ip17Page();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const bad = [];
    for (const [id, steps] of CASES) {
      await p.evaluate((h) => { location.hash = h; }, "#__x");
      await p.evaluate((h) => { location.hash = h; }, "#" + id);
      await p.waitForFunction((id) => { const s = document.getElementById("screen-" + id); return s && !s.hidden; }, id);
      let tapped = 0;
      // a round's end closes the board for a beat (api.nextRound), so each tap
      // waits for the next thing to tap rather than for a fixed time — under a
      // loaded machine a fixed 1.1s landed inside the beat and missed taps
      for (let k = 0; k < steps; k++) {
        await p.waitForFunction((id) => { const s = document.getElementById("screen-" + id);
          return s.dataset.won || s.querySelector("[data-correct]") || s.querySelector("[data-toy]:not([disabled])"); }, id, { timeout: 8000 }).catch(() => {});
        const ok = await p.evaluate((id) => { const s = document.getElementById("screen-" + id);
          const t = s.querySelector("[data-correct]") || s.querySelector("[data-toy]:not([disabled])"); if (t) t.click(); return !!t; }, id);
        if (ok) tapped += 1;
        await p.waitForTimeout(400);
      }
      // a game whose rounds are random sizes (find-hero asks for 2 to 4
      // heroes a round) can be WON in fewer taps than the typical walk — a won
      // game has played its last round, which is what this walk is for
      const won = await p.evaluate((id) => !!document.getElementById("screen-" + id).dataset.won, id);
      assert.ok(tapped >= steps - 1 || won, `fixture: ${id} took only ${tapped} of ${steps} taps and is not won — the walk did not reach the late round`);
      const r = await p.evaluate(([id, B, H]) => {
        const s = document.getElementById("screen-" + id), out = [];
        for (const e of s.querySelectorAll("button, [data-correct]")) {
          const q = e.getBoundingClientRect(), cs = getComputedStyle(e);
          if (!q.width || cs.opacity === "0" || cs.visibility === "hidden" || e.closest("[hidden]")) continue;
          if (q.bottom > H + 1) out.push(((e.className || "") + "").slice(0, 24) + " off the bottom (" + Math.round(q.bottom) + ")");
          else if ((q.top + q.bottom) / 2 > H - B) out.push(((e.className || "") + "").slice(0, 24) + " centred in the home bar");
        }
        const ovf = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        if (ovf > 1) out.push("scrolls sideways " + ovf + "px");
        return out;
      }, [id, IP17.bottom, IP17.h]);
      if (r.length) bad.push(id + ": " + r.slice(0, 3).join("; "));
    }
    assert.deepEqual(bad, [], `late rounds on an iPhone 17 Pro:\n${bad.join("\n")}`);
  } finally {
    await ctx.close();
  }
});

test("📱 iPhone 17 Pro: every game fits ONE screen from the first tap to the party, with nothing to scroll", async () => {
  // Found by playing all of them on the device's shape (2026-12). Two defects:
  // (1) WHILE HE PLAYED, nine games were taller than the phone, so their last
  // answers sat below the screen (古筝 by 233px, the countdown by 205). (2) At the
  // WIN, the page scrolled down to reach Again, and in 31 games that pushed 🏠
  // up under the Dynamic Island. Again now STICKS to the bottom of the screen,
  // and a finished screen that is still too tall gives up its caption.
  //
  // THE CLAIM, over every game in the registry (both worlds): at no moment of
  // play is the page taller than the phone; and at the win nothing has
  // scrolled, 🏠 is clear of the island, and Again is above the home bar and is
  // what a finger at its middle really hits.
  const pages = [];
  try {
    for (let i = 0; i < 4; i++) { const q = await ip17Page(); await fastRounds(q.ctx, 0.12); pages.push(q); }
    await Promise.all(pages.map(async ({ p }) => { await p.emulateMedia({ reducedMotion: "reduce" }); await p.goto(baseURL, { waitUntil: "load" }); }));
    const ids = await pages[0].p.evaluate(() => window.JoshGames.map((g) => g.id));
    assert.ok(ids.length >= 240, `fixture: only ${ids.length} games found`);
    const queue = ids.slice(), bad = [];
    let won = 0;
    await Promise.all(pages.map(async ({ p }) => {
      while (queue.length) {
        const id = queue.shift();
        const r = await p.evaluate(async ({ id }) => {
          const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), D = document.documentElement;
          location.hash = "#" + id;
          await nap(60);
          const s = document.getElementById("screen-" + id);
          let tall = 0;
          for (const t0 = Date.now(); !s.dataset.won && Date.now() - t0 < 25000;) {
            tall = Math.max(tall, D.scrollHeight - D.clientHeight);
            const t = [...s.querySelectorAll("[data-correct],[data-toy]")].find((e) => !e.disabled);
            if (t) t.click();
            // …and at once, in the very same moment as the tap: his buddy steps aside with the round,
            // not a frame later (real Safari was caught in between, and Grandma's menu was 100px too tall)
            if (t && !s.dataset.won) tall = Math.max(tall, D.scrollHeight - D.clientHeight);
            await nap(20);
          }
          if (!s.dataset.won) return { tall, won: false };
          await nap(400);
          const h = s.querySelector(".game__home").getBoundingClientRect(), again = s.querySelector(".game__again"), a = again.getBoundingClientRect();
          return { tall, won: true, sy: Math.round(scrollY), home: Math.round(h.top), top: Math.round(a.top), again: Math.round(a.bottom),
            hit: again.contains(document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2)) };
        }, { id });
        if (r.tall > 0) bad.push(`${id}: ${r.tall}px taller than the phone while he plays`);
        if (!r.won) { bad.push(`${id}: never reached its win`); continue; }
        won++;
        if (r.sy) bad.push(`${id}: the page scrolled ${r.sy}px at the win`);
        if (r.home < IP17.top) bad.push(`${id}: 🏠 is at ${r.home}, under the Dynamic Island (it ends at ${IP17.top})`);
        if (r.again > IP17.h - IP17.bottom) bad.push(`${id}: Again ends at ${r.again}, under the home bar (it starts at ${IP17.h - IP17.bottom})`);
        if (!r.hit) bad.push(`${id}: something covers Again (${r.top}..${r.again})`);
      }
    }));
    assert.deepEqual(bad, [], `on an iPhone 17 Pro:\n${bad.join("\n")}`);
    assert.equal(won, ids.length, "every game was played to its win");

    // Build a Number is as tall as the number it asks for, so a random run
    // rarely meets its tallest moment: nine blocks up, one to go.
    const { p } = pages[0];
    const t = await p.evaluate(async () => {
      const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), D = document.documentElement, rnd = Math.random;
      const s = document.getElementById("screen-number-builder");
      location.hash = "#number-builder"; await nap(60);
      Math.random = () => 0.9999;
      try { s.querySelector(".game__again").click(); } finally { Math.random = rnd; }
      const target = Number(s.querySelector(".build__target").textContent);
      for (let i = 0; i < 9; i++) { s.querySelector("[data-correct]").click(); await nap(5); }
      await nap(60);
      return { target, blocks: s.querySelectorAll(".build__block").length, over: D.scrollHeight - D.clientHeight };
    });
    assert.deepEqual([t.target, t.blocks], [10, 9], "fixture: nine blocks of ten are up");
    assert.ok(t.over <= 0, `Build a Number at nine blocks is ${t.over}px taller than the phone`);
  } finally {
    for (const { ctx } of pages) await ctx.close();
  }
});

test("📱 iPhone 17 Pro: his buddy steps aside AT ONCE when a round needs his room — dealt, tapped, on a timer or after an answer — and is back the moment there is room", async () => {
  // Real Safari was caught between two frames with Grandma's menu 100px taller than the phone:
  // he was asked to step aside at the next frame, not with the round. The board's own watcher
  // (ResizeObserver) hides such a gap most of the time, so here there is none: a made-up game
  // whose board grows in each of the four ways a real one can, looked at in the very same moment.
  const { ctx, p } = await ip17Page();
  try {
    await p.addInitScript(() => { delete window.ResizeObserver; });
    await p.goto(baseURL, { waitUntil: "load" });
    const r = await p.evaluate(async () => {
      const F = window.JoshFramework, D = document.documentElement, out = {};
      let api, box, first = 500;
      const grow = (h) => { box.style.height = h + "px"; };
      const def = { id: "fit-buddy", icon: "🐼", title: "Fit", skill: "test", cat: "calm", start(a) {
        api = a; api.setPrompt("tap", ["👉"]); box = document.createElement("button"); box.style.cssText = "width:200px;flex:none"; grow(first); api.stage.append(box); api.mascot();
        box.addEventListener("click", () => grow(+box.dataset.to));
      } };
      const s = F.buildGameScreen(def); document.getElementById("screens").append(s); document.querySelectorAll(".screen").forEach((x) => { x.hidden = x !== s; }); document.body.classList.add("in-game");
      const look = (k) => { const m = s.querySelector(".game__mascot"); out[k] = [D.scrollHeight - D.clientHeight, getComputedStyle(m).display === "none" ? "aside" : "here"]; };
      s.__start(); look("dealt big");
      box.dataset.to = 80; box.click(); look("tapped small");
      box.dataset.to = 500; box.click(); look("tapped big");
      await new Promise((ok) => { api.later(() => { grow(80); Promise.resolve().then(() => { look("timer small"); ok(); }); }, 5); });
      await new Promise((ok) => { api.later(() => { grow(500); Promise.resolve().then(() => { look("timer big"); ok(); }); }, 5); });
      F.pace = 0.01;
      await new Promise((ok) => { api.nextRound(() => { grow(80); Promise.resolve().then(() => { look("round small"); ok(); }); }, 300); });
      await new Promise((ok) => { api.nextRound(() => { grow(500); Promise.resolve().then(() => { look("round big"); ok(); }); }, 300); });
      first = 80; s.__start(); look("dealt small");
      grow(1400); box.dataset.to = 1400; box.click(); look("too big for the phone without him");
      return out;
    });
    for (const k of ["dealt big", "tapped big", "timer big", "round big"]) assert.deepEqual([Math.max(0, r[k][0]), r[k][1]], [0, "aside"], k + ": " + JSON.stringify(r));
    for (const k of ["dealt small", "tapped small", "timer small", "round small"]) assert.deepEqual([Math.max(0, r[k][0]), r[k][1]], [0, "here"], k + ": " + JSON.stringify(r));
    assert.ok(r["too big for the phone without him"][0] > 0, "fixture: a board taller than the phone on its own");
  } finally { await ctx.close(); }
});

// Josh's home: 🌞 Today across the top, then the category tiles. Their count
// (8 categories + Surprise + Stickers) divides by none of the column counts a
// phone and an iPad give, so the World category once sat alone on the last row.
// The last row's tiles stretch to fill it — at every size, and again after the
// phone is turned (the column count changes under the same page).
test("Josh's home grid: the last row of tiles always reaches the edge, even after a turn", async () => {
  const lastRow = (p) => p.evaluate(() => {
    const grid = document.getElementById("home-grid");
    const tiles = [...grid.children].filter((t) => t.offsetWidth && !t.classList.contains("tile--today"));
    const g = grid.getBoundingClientRect();
    const bottom = Math.max(...tiles.map((t) => t.getBoundingClientRect().top));
    const row = tiles.filter((t) => Math.abs(t.getBoundingClientRect().top - bottom) < 2).map((t) => t.getBoundingClientRect());
    return { n: tiles.length, cols: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
      left: Math.round(Math.min(...row.map((r) => r.left)) - g.left), right: Math.round(g.right - Math.max(...row.map((r) => r.right))) };
  });
  for (const s of [{ w: 320, h: 568 }, { w: 402, h: 874 }, { w: 834, h: 1112 }, { w: 1024, h: 768 }]) {
    const ctx2 = await browser.newContext({ viewport: { width: s.w, height: s.h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    // The fill once cleared every span and set it again inside its own
    // ResizeObserver callback, which moved the grid and re-fired the observer:
    // WebKit then reported "ResizeObserver loop completed" as a page error
    // (verify-live, 2026-11-20). An observer must not be able to loop.
    const errs = [];
    p2.on("pageerror", (e) => errs.push(String(e)));
    await p2.addInitScript(() => {
      window.__roLoops = 0;
      window.addEventListener("error", (e) => { if (/ResizeObserver loop/.test(e.message || "")) window.__roLoops++; });
    });
    try {
      await p2.goto(baseURL + "#home", { waitUntil: "load" });
      await p2.waitForSelector("#screen-home:not([hidden])");
      // the fill runs on a task after the grid's size settles, so wait for it
      // (a real defect stays ragged for good; 3s is only a ceiling)
      const settled = async () => { let r; for (let i = 0; i < 30; i++) { r = await lastRow(p2); if (r.left <= 1 && r.right <= 1) break; await p2.waitForTimeout(100); } return r; };
      await p2.waitForTimeout(150);
      let r = await settled();
      assert.ok(r.n >= 10, `fixture: the home holds its tiles (${r.n})`);
      assert.ok(r.left <= 1 && r.right <= 1, `${s.w}x${s.h}: the last row is ragged (${JSON.stringify(r)})`);
      await p2.setViewportSize({ width: s.h, height: s.w });
      await p2.waitForTimeout(250);
      r = await settled();
      assert.ok(r.left <= 1 && r.right <= 1, `${s.h}x${s.w} (turned): the last row is ragged (${JSON.stringify(r)})`);
      assert.equal(await p2.evaluate(() => window.__roLoops), 0, `${s.w}x${s.h}: the last-row fill looped its ResizeObserver`);
      assert.deepEqual(errs, [], `${s.w}x${s.h}: page errors`);
    } finally { await ctx2.close(); }
  }
});

test("📱 iPhone 17 Pro: every game uses its play area — tall cards, the buddy, and no card text spilling", async () => {
  // Measured on the 17 Pro (402x874, portrait — the only way Josh plays), a
  // third of his games (69 of 208) drew one thin row in the middle of a 560px
  // play area, the worst (Who Hid?) using 14% of it. Cards on a tall phone now
  // grow with the height, the flat games carry the buddy, and the ending-sound
  // picture got the size it never had. THE CLAIM, over every game: (1) the
  // play spans at least 30% of the stage's height, (2) a card in an answer
  // row (.choices) is at least 125px tall unless its rows already fill the stage, and (3) no text runs out of its card — a bigger card
  // must never come with words that do not fit it. (Pump the Balloon was exempt
  // from (1), because it starts small; now the balloon has its own sky to grow in.)
  const { ctx, p } = await ip17Page();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const ids = await p.evaluate(() => (window.JoshGames || []).filter((g) => !g.hl).map((g) => g.id));
    assert.ok(ids.length >= 200, `fixture: only ${ids.length} games found`);
    const bad = [];
    let cards = 0;
    for (const id of ids) {
      await p.evaluate((h) => { location.hash = h; }, "#" + id);
      await p.waitForFunction((id) => { const s = document.getElementById("screen-" + id); return s && !s.hidden; }, id);
      await p.waitForTimeout(60);
      const r = await p.evaluate(() => {
        const st = document.querySelector(".screen:not([hidden]) .game__stage"), S = st.getBoundingClientRect();
        let t = 1e9, b = -1e9;
        for (const c of st.querySelectorAll("*")) {
          const q = c.getBoundingClientRect();
          if (!q.width || !q.height || getComputedStyle(c).visibility === "hidden") continue;
          t = Math.min(t, q.top); b = Math.max(b, q.bottom);
        }
        const short = [], spill = [];
        let n = 0;
        for (const c of st.querySelectorAll(".choice")) {
          const C = c.getBoundingClientRect();
          if (!C.width || c.closest("[hidden]")) continue;
          n++;
          // height: answer ROWS only — a 3x3 grid or a line of five must stay
          // small, or its last row runs off the bottom (the gate caught it)
          if (C.height < 125 && c.parentElement.closest(".choices")) short.push(Math.round(C.height)); // judged below
          const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
          for (let x; (x = w.nextNode());) {
            if (!x.textContent.trim()) continue;
            const rg = document.createRange(); rg.selectNodeContents(x); let q = rg.getBoundingClientRect();
            if (!q.width) continue;            // the old mark under a picture: it is not shown, so it has no box
            for (let e = x.parentElement; e && e !== c; e = e.parentElement) { // half a toy (Fix the Toys): the half that is cut away is not there to run out
              const cut = getComputedStyle(e).clipPath.match(/^inset\((.+)\)$/); if (!cut) continue;
              const v = cut[1].split(" ").map(parseFloat), B = e.getBoundingClientRect(), r = v[1] === undefined ? v[0] : v[1], l = v[3] === undefined ? r : v[3];
              q = { left: Math.max(q.left, B.left + B.width * l / 100), right: Math.min(q.right, B.right - B.width * r / 100) };
            }
            if (q.left < C.left - 1 || q.right > C.right + 1) spill.push(x.textContent.trim().slice(0, 10));
          }
        }
        return { fill: (b - t) / S.height, short, spill, n };
      });
      cards += r.n;
      if (r.fill < 0.30) bad.push(`${id}: the play spans ${Math.round(r.fill * 100)}% of its stage`);
      // a card may be shorter only where the rows already FILL the stage (Tidy Up's four)
      if (r.short.length && r.fill < 0.85) bad.push(`${id}: choice cards only ${r.short.slice(0, 3).join(",")}px tall`);
      if (r.spill.length) bad.push(`${id}: card text runs out of its card (${r.spill.slice(0, 3).join(", ")})`);
    }
    assert.ok(cards >= 300, `fixture: only ${cards} choice cards were measured`);
    assert.deepEqual(bad, [], `on an iPhone 17 Pro:\n${bad.join("\n")}`);
  } finally { await ctx.close(); }
});

test("📱 iPhone 17 Pro: every New Worlds level fits on ONE screen as it opens AND when it is finished, its buttons clear of the home bar, and a farm stop never hides its track", async () => {
  // Measured 2026-12: sixteen of Train Yard's eighteen were 27 to 43px taller than
  // his phone, so the yard slid under his finger and ▶ stood in the home bar. And the
  // party's row made 28 of the 47 taller than it at the END: the page scrolled down to
  // it, and 🏠 went up under the Dynamic Island (town-main.js fitParty).
  const { ctx, p } = await ip17Page();
  try {
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.goto(baseURL, { waitUntil: "load" });
    const levels = await p.evaluate(() => window.__TOWN.worlds().flatMap((w) => w.levels.map((l) => [w.id, l])));
    assert.ok(levels.length >= 45, "fixture: " + levels.length + " levels");
    const bad = [], innerH = IP17.h;
    let herds = 0;
    let stops = 0;
    for (const [w, l] of levels) {
      await p.evaluate(([w, l]) => window.__TOWN.start(w, l, { seed: 3 }), [w, l]);
      await p.locator("#screen-town-play").waitFor({ state: "visible" });
      await p.waitForTimeout(120);
      const v = await p.evaluate(() => {
        const s = document.getElementById("screen-town-play");
        const low = Math.max(...[...s.querySelectorAll("button")].filter((b) => b.getClientRects().length).map((b) => b.getBoundingClientRect().bottom));
        return { small: s.querySelector(".town-stage").style.transform, tall: document.documentElement.scrollHeight - innerHeight, low, floor: innerHeight - 34, hides: [...s.querySelectorAll(".trn-stop")].map((e) => e.getBoundingClientRect().height / e.closest(".trn-cell").getBoundingClientRect().height) };
      });
      if (v.tall > 1) bad.push(w + "/" + l + " is " + v.tall + "px taller than the phone");
      if (v.small) bad.push(w + "/" + l + " opens as small as the last one ended: " + v.small);
      if (v.low > v.floor + 1) bad.push(w + "/" + l + ": a button ends " + Math.round(v.low - v.floor) + "px into the home bar");
      for (const h of v.hides) { stops += 1; if (h > 0.4) bad.push(w + "/" + l + ": the farm stop covers " + Math.round(h * 100) + "% of its track"); }
      const played = await p.evaluate(async () => {
        const s = document.getElementById("screen-town-play"), t0 = performance.now();
        while (s.dataset.done !== "1" && performance.now() - t0 < 25000) { const t = s.querySelector("[data-correct]"); if (t) t.click(); await new Promise((ok) => setTimeout(ok, 25)); }
        return s.dataset.done === "1";
      });
      assert.ok(played, w + "/" + l + " played to its end");
      await p.waitForFunction(() => !document.querySelector("#screen-town-play .town-party").hidden);
      const e = await p.evaluate(() => {
        const s = document.getElementById("screen-town-play"), D = document.documentElement, box = (q) => s.querySelector(q).getBoundingClientRect(), g = s.querySelector(".town-stage"), r = g.getBoundingClientRect(), party = box(".town-party");
        const cows = [...g.querySelectorAll(".trn-train__riders")].filter((x) => x.textContent.trim());
        return { tall: D.scrollHeight - D.clientHeight, home: box(".town-back").top, size: g.offsetHeight ? r.height / g.offsetHeight : 1, low: Math.max(...[...s.querySelectorAll(".town-party button")].map((b) => b.getBoundingClientRect().bottom)), cows: cows.map((x) => party.top - x.getBoundingClientRect().bottom) };
      });
      if (e.tall > 0) bad.push(w + "/" + l + " is " + e.tall + "px taller than the phone when it is finished");
      if (e.home < 62) bad.push(w + "/" + l + ": 🏠 is under the Dynamic Island at the party (" + Math.round(e.home) + ")");
      if (e.low > innerH - 34 + 1) bad.push(w + "/" + l + ": the party ends in the home bar");
      if (e.size < 0.88) bad.push(w + "/" + l + ": what he made is shown at " + Math.round(e.size * 100) + "%");
      for (const c of e.cows) { herds += 1; if (c < 8) bad.push(w + "/" + l + ": the cows it brought home stand in the party (" + Math.round(c) + "px above it)"); }
    }
    assert.ok(stops >= 6 && herds >= 5, "fixture: " + stops + " farm stops, " + herds + " trains came home with animals");
    assert.deepEqual(bad, []);
  } finally { await ctx.close(); }
});

test("📱 iPhone 17 Pro: FORT JOSH fits too — its home, every dialog, and all forty battlefields with every place to build, the powers, the pause menu and the end, between the Dynamic Island and the home bar", async () => {
  const { ctx, p } = await ip17Page(), errs = [], bad = [], seen = { levels: 0, pads: 0, dialogs: 0, ends: 0 };
  p.on("pageerror", (e) => errs.push(e.message));
  // everything he can press on what is on top just now: clear of the island and the home bar, 44px or more
  // (it is Dad's world), and on the page. What scrolls is judged where it stands once it is scrolled to.
  const check = async (label, still) => {
    const out = await p.evaluate(([T, B, W, Hh, still]) => {
      const out = [], d = document.documentElement, scr = [...document.querySelectorAll("section.screen")].find((s) => !s.hidden), top = [...document.querySelectorAll(".td-overlay")].filter((e) => e.getClientRects().length).pop() || scr;
      if (d.scrollWidth - d.clientWidth > 0) out.push("slides sideways " + (d.scrollWidth - d.clientWidth) + "px");
      if (still && d.scrollHeight > Hh + 1) out.push("the page scrolls " + (d.scrollHeight - Hh) + "px");
      for (const e of top.querySelectorAll("button, a[href], input, textarea")) {
        const c = getComputedStyle(e); if (!e.getClientRects().length || c.visibility === "hidden") continue;
        if (!still) e.scrollIntoView({ block: "center" });
        const q = e.getBoundingClientRect(), k = (e.getAttribute("aria-label") || e.textContent.trim() || e.className).slice(0, 26);
        if (q.top < T - 1) out.push(k + " is under the island (" + Math.round(q.top) + ")");
        if ((q.top + q.bottom) / 2 > Hh - B) out.push(k + " is in the home bar (" + Math.round((q.top + q.bottom) / 2) + ")");
        if (q.left < -1 || q.right > W + 1) out.push(k + " hangs off the side");
        if (Math.min(q.width, q.height) < 43.5) out.push(k + " is only " + Math.round(q.width) + "x" + Math.round(q.height));
      }
      if (!still) scrollTo(0, 0);
      return out;
    }, [IP17.top, IP17.bottom, IP17.w, IP17.h, !!still]);
    if (out.length) bad.push(label + ": " + [...new Set(out)].slice(0, 4).join("; "));
  };
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    await p.evaluate(() => { location.hash = "#td-home"; });
    await p.locator("#screen-td-home").waitFor({ state: "visible" });
    await check("the fort's home");
    // every button on its home that opens a dialog, read off the page
    const n = await p.evaluate(() => document.querySelectorAll("#screen-td-home .td-metabtn, #screen-td-home .td-adminrow button").length);
    for (let i = 0; i < n; i++) {
      const name = await p.evaluate((k) => { const b = document.querySelectorAll("#screen-td-home .td-metabtn, #screen-td-home .td-adminrow button")[k]; b.click(); return b.textContent.trim(); }, i);
      if (!(await p.evaluate(() => document.querySelectorAll(".td-overlay").length))) continue;
      seen.dialogs += 1; await check("dialog " + name);
      await p.evaluate(() => { document.querySelectorAll(".td-overlay").forEach((e) => e.remove()); });
    }
    // the battlefields
    await p.evaluate(() => { location.hash = "#td-play"; });
    for (const l of await p.evaluate(() => TDData.LEVELS.map((x) => x.id))) {
      const r = await p.evaluate(async ([l, T, B, W, Hh]) => {
        window.__TD.newGame(l, { seed: 3 }); if (location.hash !== "#td-play") location.hash = "#td-play";
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        const c = document.querySelector(".td-canvas"), q = c.getBoundingClientRect(), R = window.__TD.render(), out = []; let pads = 0;
        if (q.top < T || q.bottom > Hh - B || q.left < -1 || q.right > W + 1) out.push("the field is " + [q.left, q.top, q.right, q.bottom].map(Math.round));
        for (const pad of TDData.LEVELS.find((x) => x.id === l).pads) {
          const s = R.worldToScreen(pad.cx + 0.5, pad.cy + 0.5), x = q.left + s.x, y = q.top + s.y; pads += 1;
          const on = document.elementFromPoint(x, y);
          if (on !== c) out.push("the place to build at " + Math.round(x) + "," + Math.round(y) + " is under " + (on ? on.className || on.tagName : "nothing"));
        }
        return { out, pads };
      }, [l, IP17.top, IP17.bottom, IP17.w, IP17.h]);
      seen.levels += 1; seen.pads += r.pads; if (r.out.length) bad.push("level " + l + ": " + r.out.slice(0, 3).join("; "));
      await check("level " + l, true);
    }
    // the pause menu, and both endings
    await p.evaluate(() => { window.__TD.newGame(1, { seed: 3 }); });
    for (let i = 0; i < 2 && !(await p.evaluate(() => document.querySelectorAll(".td-overlay").length)); i++) { await p.evaluate(() => document.querySelector(".td-pause").click()); await p.waitForTimeout(60); }
    seen.ends += await p.evaluate(() => document.querySelectorAll(".td-overlay").length); await check("the pause menu");
    await p.evaluate(() => { window.__TD.newGame(1, { seed: 3 }); window.__TD.winL1(); });
    await p.locator(".td-overlay").waitFor(); seen.ends += 1; await check("he won");
    await p.evaluate(() => { window.__TD.newGame(2, { seed: 3 }); window.__TD.script(Array.from({ length: 60 }, () => [["call"], ["tick", 900]]).flat()); });
    await p.waitForFunction(() => document.querySelector(".td-overlay")); seen.ends += 1; await check("he lost");
    assert.ok(seen.levels >= 40 && seen.pads >= 450 && seen.dialogs >= 8 && seen.ends === 3, "fixture: too little was measured " + JSON.stringify(seen));
    assert.deepEqual(bad, [], "Fort Josh on an iPhone 17 Pro:\n" + bad.join("\n"));
    assert.deepEqual(errs, []);
  } finally { await ctx.close(); }
});

test("👆 a finger the phone forgot: when a lifted finger is never reported, his next one still steers Gobble and Poopa, picks up a piece, draws and writes", async () => {
  // Each of these follows ONE finger and leaves the others alone. If the "up" of that one is
  // ever lost (a call comes in, the phone turns), it used to wait for it for good: nothing
  // answered him any more. A new first finger means the old one is gone.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 778 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), p = await ctx.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  // `lost` goes down and is never lifted; then the next one, down at the first point, along the others and up
  const play = (sel, lost, way) => p.evaluate(([sel, lost, way]) => {
    const on = (q) => (sel === "at" ? document.elementFromPoint(q[0], q[1]).closest(".jig-slot") : document.querySelector(sel));
    const el = [on(lost), on(way[0])], ev = (e, type, id, q, first) => e.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: first, pointerType: "touch", clientX: q[0], clientY: q[1], bubbles: true, cancelable: true, button: 0, buttons: 1 }));
    ev(el[0], "pointerdown", 41, lost, true);
    ev(el[1], "pointerdown", 42, way[0], true);
    for (const q of way.slice(1)) ev(el[1], "pointermove", 42, q, true);
    window.__seen = window.__look && window.__look();
    ev(el[1], "pointerup", 42, way[way.length - 1], true);
  }, [sel, lost, way]);
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    // Gobble
    const open = async (hash, go) => { await p.evaluate((h) => { location.hash = h; }, hash); await p.locator("#screen-" + hash.slice(1)).waitFor({ state: "visible" }); await p.evaluate(go); await p.waitForTimeout(600); };
    await p.evaluate(() => { window.__HOLE.reset({ demoSeen: true }); });
    await open("#hole-play", () => { window.__HOLE.start("picnic"); });
    await p.waitForFunction(() => window.__HOLE.scene() === "picnic");
    await p.evaluate(() => { window.__HOLE.snap(); window.__look = () => { const h = window.__HOLE.state().hole; return window.__HOLE.toScreen(h.tx, h.ty); }; });
    const cv = await p.evaluate(() => { const r = document.querySelector(".hole-canvas").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    const on = (x, y) => [cv[0] + cv[2] * x, cv[1] + cv[3] * y];
    await play(".hole-canvas", on(0.3, 0.3), [on(0.5, 0.6), on(0.6, 0.6), on(0.7, 0.62)]);
    const g = await p.evaluate(() => window.__seen), to = on(0.7, 0.62);
    assert.ok(Math.hypot(g.x - to[0], g.y - to[1]) < 12, "Gobble heads for the new finger: " + JSON.stringify([g, to]));
    // Poopa
    await p.evaluate(() => { localStorage.setItem("josh-poopa-v1", JSON.stringify({ v: 1, done: {}, at: null, seen: { drag: true, spit: true, can: true, brush: true }, gen: Date.now() + 3000 })); location.hash = "#poopa-home"; });
    await p.locator("#screen-poopa-home").waitFor({ state: "visible" });
    await p.evaluate(() => { location.hash = "#poopa-play"; });
    await p.waitForFunction(() => window.__POOPA.state());
    await p.waitForTimeout(600);
    const pg = await p.evaluate(() => { window.__look = () => JSON.parse(JSON.stringify(window.__POOPA.target())); const v = window.__POOPA.stage().view, r = document.querySelector(".poopa-page").getBoundingClientRect(); return [[30, 60], [60, 70], [70, 90]].map(([x, y]) => [r.left + v.ox + x * v.k, r.top + v.oy + y * v.k]); });
    await play(".poopa-page", pg[0], [pg[1], pg[2]]);
    const t = await p.evaluate(() => window.__seen);
    assert.ok(t && t.held && Math.abs(t.x - 70) < 1.5 && Math.abs(t.y - 90) < 1.5, "Poopa follows the new finger: " + JSON.stringify(t));
    // a puzzle: the forgotten piece is back in the tray, and the new one is in his hand
    await open("#jig-play", () => { window.__JIG.start(window.JigData.PUZZLES[0].id); });
    await p.waitForFunction(() => window.__JIG.state());
    const [a, b] = await p.evaluate(() => { window.__look = () => ({ sel: window.__JIG.state().sel, air: document.querySelectorAll(".jig-fly").length }); return [...document.querySelectorAll(".jig-slot[data-piece]")].slice(0, 2).map((e) => { const r = e.getBoundingClientRect(); return { i: +e.dataset.piece, at: [r.left + r.width / 2, r.top + r.height / 2] }; }); });
    await play("at", a.at, [b.at, [b.at[0], b.at[1] - 40], [b.at[0], b.at[1] - 120]]);
    assert.deepEqual(await p.evaluate(() => window.__seen), { sel: b.i, air: 1 }, "the second piece is the one in the air");
    // his own drawing: the line he had begun is kept, and the new one is drawn
    await open("#color-play", () => { window.__COLOR.start("draw"); window.__look = null; });
    await p.waitForFunction(() => window.__COLOR.state() && window.__COLOR.state().draw);
    const h = await p.evaluate(() => { const r = document.querySelector(".color-holder").getBoundingClientRect(); return [r.left, r.top, r.width]; });
    await play(".color-holder", [h[0] + h[2] * 0.3, h[1] + 80], [[h[0] + h[2] * 0.5, h[1] + 90], [h[0] + h[2] * 0.6, h[1] + 120], [h[0] + h[2] * 0.7, h[1] + 160]]);
    assert.equal(await p.evaluate(() => window.__COLOR.save().draw.length), 2, "both lines are on the page");
    // the writing pad: a stroke written after it still counts
    await p.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await p.locator("#writeBtn").click();
    const way = await p.evaluate(() => { const r = wpad.getBoundingClientRect(); return { m: wData().m[0], r: [r.left, r.top, r.width, r.height], step: wStep }; });
    assert.equal(way.step, 0);
    const pt = await p.evaluate((m) => m.map(([x, y]) => { const r = wpad.getBoundingClientRect(); let best = null; for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) { const c = { clientX: r.left + r.width * i / 60, clientY: r.top + r.height * j / 60 }, q = wPt(c); if (!q) continue; const d = Math.hypot(q[0] - x, q[1] - y); if (!best || d < best[0]) best = [d, [c.clientX, c.clientY]]; } return best[1]; }), way.m);
    await play("#wpad", [way.r[0] + 10, way.r[1] + 10], pt);
    assert.equal(await p.evaluate(() => wStep), 1, "the stroke he wrote is inked");
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test("📱 iPhone 17 Pro: a toddler with the phone — a robot taps, double taps and scrolls anywhere in every world and in Word Cards, in the menus and in the games, with the sound ON, and nothing breaks, gets stuck, slides sideways or talks on and on", async () => {
  // where each starts, and what puts a game of it on the screen (so the taps land in play, not only on its doors)
  const WORLDS = [["josh", "#home", "#odd-one-out #count-feed #sort-count #memory #bubbles #dump-truck #name-spell"], ["huali", "#hl-home", "#hl-tile-pair #hl-guzheng #hl-koi"],
    ["town", "#town-home", '__TOWN.start("garden",__TOWN.worlds().find((w)=>w.id==="garden").levels[k%4],{seed:k});'], ["seek", "#seek-home", 'location.hash="#seek-play";setTimeout(()=>__SEEK.start(SeekData.PLACES[k%18].id,{fresh:true,night:k%3===2}),60);'],
    ["color", "#color-home", 'location.hash="#color-play";setTimeout(()=>__COLOR.start(ColorData.PAGES[(k*7)%ColorData.PAGES.length].id),60);'], ["jig", "#jig-home", 'location.hash="#jig-play";setTimeout(()=>__JIG.start(JigData.PUZZLES[k%10].id),60);'],
    ["fort", "#td-home", '__TD.newGame(1+(k*3)%40,{seed:k});location.hash="#td-play";'], ["hole", "#hole-home", 'location.hash="#hole-play";setTimeout(()=>__HOLE.start(HoleData.SCENES[(k*11)%72].id),60);'],
    ["board", "#board-home", '__BOARD.start(BoardData.BOXES[(k*5)%BoardData.BOXES.length].id,"river",false,k);'], ["poopa", "#poopa-home", 'location.hash="#poopa-play";setTimeout(()=>__POOPA.open(k%8,0),60);'],
    ["words", "wordcards.html", '{const b=[...document.querySelectorAll("#menu button")].filter((x)=>x.getClientRects().length&&!x.disabled);b[(k*13)%b.length].click();}']];
  // a voice that takes its time, as his phone's does (there is none here): what is waiting to be said, and since when
  const voice = () => {
    try { if (!localStorage.getItem("josh-muted")) localStorage.setItem("josh-muted", "0"); if (!localStorage.getItem("wc-sound")) localStorage.setItem("wc-sound", "1"); } catch (e) { /* fine */ }
    const q = window.__voice = [], said = window.__said = { n: 0, most: 0, by: "" };
    let t = 0;
    const next = () => { clearTimeout(t); if (q.length) t = setTimeout(() => { const u = q.shift(); if (u.onend) u.onend({}); next(); }, 250 + q[0].text.length * 55); };
    window.SpeechSynthesisUtterance = function (text) { this.text = String(text); };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      speak(u) { u.at = performance.now(); q.push(u); said.n += 1; if (q.length > said.most) { said.most = q.length; said.by = q.map((x) => x.text).join(" / ").slice(0, 300); } if (q.length === 1) next(); },
      cancel() { q.length = 0; clearTimeout(t); }, getVoices: () => [], pause() {}, resume() {}, addEventListener() {}, get speaking() { return q.length > 0; }, get pending() { return q.length > 1; } } });
  };
  const TURNS = 4, TAPS = 22, all = {};
  let next = 0;
  const robot = async () => {
    while (next < WORLDS.length) {
      const mine = next++, [name, home, play] = WORLDS[mine], { ctx, p } = await ip17Page(), errs = [], bad = new Set(), screens = new Set(), words = name === "words";
      let seed = 8 + mine, taps = 0, games = 0, said = 0, most = [0, ""];
      const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      p.on("pageerror", (e) => errs.push(e.message));
      p.on("dialog", (d) => { errs.push("a browser dialog: " + d.message()); d.dismiss().catch(() => {}); });
      await p.addInitScript(voice);
      // his tap may have opened another page (Word Cards, or the way back): then ask that one
      const ask = async (fn, a) => { for (let k = 0; ; k++) try { return await p.evaluate(fn, a); } catch (e) { if (k > 2 || !/context was destroyed|navigat/i.test(e.message)) throw e; await p.waitForLoadState("load"); } };
      try {
        await p.goto(baseURL + home, { waitUntil: "load" });
        for (let turn = 0; turn < TURNS; turn++) {
          const start = turn === 0 ? (words ? "0" : "location.hash=" + JSON.stringify(home)) : /^#/.test(play) ? "location.hash=" + JSON.stringify(play.split(" ")[(turn - 1) % play.split(" ").length]) : "{const k=" + (turn + mine) + ";" + play + "}";
          await ask(start); await p.waitForTimeout(500);
          const inPlay = () => (window.JoshGames ? /play|^#(?!.*home)/.test(location.hash) : !!document.querySelector(".wrap:not(.hidden):not(#menu)"));
          if (turn) { await p.waitForFunction(inPlay, null, { timeout: 8000 }).catch(() => {}); if (await ask(inPlay)) games += 1; }
          for (let i = 0; i < TAPS; i++) {
            if (/wordcards/.test(p.url()) !== words) break; // he opened Word Cards, or left it: another page
            const s = await ask((H) => {
              const v = window.JoshGames ? [...document.querySelectorAll("section.screen")].filter((x) => !x.hidden) : [...document.querySelectorAll(".wrap:not(.hidden)")], d = document.documentElement;
              const bs = [...document.querySelectorAll("button, a, [data-toy], canvas, .seek-scene, svg [data-r]")].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 8 && q.bottom > 62 && q.top < H - 34 && !x.disabled && !/grown|reset|restore|sound/i.test(x.className + " " + x.textContent + " " + (x.getAttribute("aria-label") || "")); })
                .map((x) => { const q = x.getBoundingClientRect(); return [q.left + q.width * 0.5, Math.min(H - 36, Math.max(64, q.top + q.height * 0.5))]; });
              return { h: window.JoshGames ? location.hash : "Word Cards " + (v[0] && v[0].id), n: v.length, bs, over: d.scrollWidth - d.clientWidth };
            }, IP17.h);
            screens.add(s.h);
            if (s.n !== 1) bad.add(s.h + ": " + s.n + " screens at once");
            if (s.over > 0) bad.add(s.h + ": slides sideways " + s.over + "px");
            if (!s.bs.length) bad.add(s.h + ": nothing to press");
            const [x, y] = s.bs.length && R() < 0.75 ? s.bs[Math.floor(R() * s.bs.length)] : [8 + R() * (IP17.w - 16), 70 + R() * (IP17.h - 120)];
            await p.touchscreen.tap(x, y); taps += 1;
            if (R() < 0.25) await p.touchscreen.tap(x, y);
            if (R() < 0.08) await ask((d) => { // (Safari's engine has no mouse wheel on a phone)
              let e = document.elementFromPoint(200, 480); while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
              (e || document.scrollingElement).scrollTop += d;
            }, (R() - 0.4) * 700);
            await p.waitForTimeout(20 + R() * 90);
          }
          const v = await ask(() => [window.__said.n, window.__said.most, window.__said.by]); said = Math.max(said, v[0]); if (v[1] > most[0]) most = [v[1], v[2]];
          // whatever he did, the way home still works (Word Cards is another page), and what was being said there is not said on
          if (words) { await p.goto(baseURL + home, { waitUntil: "load" }); continue; }
          if (await ask(() => !window.JoshGames)) await p.goto(baseURL + home, { waitUntil: "load" });
          else await ask((h) => { location.hash = "#__renav"; setTimeout(() => { location.hash = h; }, 30); }, home);
          await p.waitForFunction((h) => { const e = document.getElementById("screen-" + h.slice(1)); return e && !e.hidden; }, home);
          const on = await ask(() => new Promise((ok) => { const was = performance.now() - 5; setTimeout(() => ok(window.__voice.filter((u) => u.at < was).map((u) => u.text)), 60); }));
          if (on.length > 1) bad.add("home again, and still saying " + on.join(" / "));
        }
        if (most[0] > 6) bad.add(most[0] + " things waiting to be said: " + most[1]);
        all[name] = { said, most: most[0], taps, games, screens: screens.size, bad: [...bad], errs: [...new Set(errs)] };
      } finally { await ctx.close(); }
    }
  };
  await Promise.all([robot(), robot(), robot(), robot()]);
  assert.equal(Object.keys(all).length, WORLDS.length);
  assert.deepEqual(Object.fromEntries(Object.entries(all).filter(([, r]) => r.errs.length || r.bad.length).map(([k, r]) => [k, r.errs.concat(r.bad)])), {}, "what he could do to it");
  if (process.env.SHOW) console.log("ALL " + JSON.stringify(all));
  const thin = Object.entries(all).filter(([name, r]) => !(r.taps >= 50 && r.games >= 2 && r.screens >= 2 && (r.said > 3 || name === "fort"))); // (nobody talks in the fort)
  assert.deepEqual(thin, [], "fixture: the robot hardly played these: " + JSON.stringify(thin));
});

test("📱 iPhone 17 Pro: nothing that MOVES pushes the page sideways — every game and every New Worlds level, looked at on every frame while it is played", async () => {
  // Every other check here looks when things stand still. A butterfly on its way to
  // the far flower took its thought bubble 48px past the edge, and for that half
  // second the whole page could slide; the truck at the hole, the "yes!" of a piece
  // of road and the egg's wobble did the same by 4 to 7px (2026-12-30).
  const watch = () => {
    window.__wide = {};
    const D = document.documentElement;
    const look = () => {
      window.__looks = (window.__looks || 0) + 1;
      const o = D.scrollWidth - D.clientWidth;
      if (o > 0) {
        let far = null, x = D.clientWidth;
        for (const e of document.querySelectorAll("section.screen:not([hidden]) *")) {
          const r = e.getBoundingClientRect();
          if (r.right <= x) continue;
          let q = e.parentElement;
          while (q && getComputedStyle(q).overflowX === "visible") q = q.parentElement;
          if (!q || q === document.body) { x = r.right; far = e; }
        }
        const was = window.__wide[window.__at];
        if (!was || was.o < o) window.__wide[window.__at] = { o, by: far && String(far.parentElement.className + " > " + far.className) };
      }
      requestAnimationFrame(look);
    };
    look();
  };
  const jobs = [];
  const bad = [];
  let played = 0, looks = 0;
  const helper = async () => {
    const { ctx, p } = await ip17Page();
    try {
      await p.goto(baseURL, { waitUntil: "load" });
      if (!jobs.length && !played) {
        const all = await p.evaluate(() => ({ games: window.JoshGames.map((g) => g.id), levels: window.__TOWN.worlds().flatMap((w) => w.levels.map((l) => [w.id, l])) }));
        assert.ok(all.games.length >= 260 && all.levels.length >= 45, "fixture: " + all.games.length + " games, " + all.levels.length + " levels");
        jobs.push(...all.levels.map((l) => ({ level: l })), ...all.games.map((id) => ({ id })));
        go();
      } else await ready;
      await p.evaluate(watch);
      for (let j; (j = jobs.shift());) {
        played += 1;
        await p.evaluate(async (j) => {
          const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
          window.__at = j.id || j.level.join("/");
          if (j.id) location.hash = "#" + j.id; else window.__TOWN.start(j.level[0], j.level[1], { seed: 3 });
          await wait(150);
          const s = document.getElementById(j.id ? "screen-" + j.id : "screen-town-play"), t0 = performance.now();
          const over = () => (j.id ? performance.now() - t0 > 800 : s.dataset.done === "1" || performance.now() - t0 > 4500);
          // first what is NOT right, at the right-hand edge: its "no" is a wiggle, and it pushed the page by 6px
          if (!j.id) for (const b of [...s.querySelectorAll(".town-stage button:not([data-correct])")].filter((e) => e.getClientRects().length).sort((a, c) => c.getBoundingClientRect().right - a.getBoundingClientRect().right).slice(0, 2)) { b.click(); await wait(320); }
          while (!over()) { const t = s.querySelector("[data-correct]") || s.querySelector("[data-toy]"); if (t) t.click(); await wait(230); } // (tapped faster, a wobble is begun again before it has gone anywhere)
        }, j);
      }
      const r = await p.evaluate(() => ({ wide: window.__wide, looks: window.__looks }));
      looks += r.looks;
      for (const [k, v] of Object.entries(r.wide)) bad.push(k + ": " + v.o + "px too wide, by " + v.by);
    } finally { await ctx.close(); }
  };
  let go;
  const ready = new Promise((ok) => { go = ok; });
  const first = helper();
  await Promise.race([ready, first]);
  await Promise.all([first, helper(), helper(), helper()]);
  assert.ok(played >= 305, "fixture: played " + played);
  assert.ok(looks > played * 8, "fixture: looked " + looks + " times at " + played + " games and levels");
  assert.deepEqual(bad.sort(), []);
});

// Every World game, read off the category table in main.js (a map game is one
// whose def names its `map`; the rest are pick games) — not a list typed here,
// or a new World game is never measured.
async function worldGames(p) {
  const WORLD = [...fs.readFileSync(path.join(__dirname, "..", "scripts", "main.js"), "utf8").matchAll(/"([a-z0-9-]+)": "world"/g)].map((m) => m[1]);
  assert.ok(WORLD.length >= 9, `fixture: the World games were read off main.js (${WORLD})`);
  const mapIds = await p.evaluate(() => window.JoshGames.filter((g) => g.map).map((g) => g.id));
  const MAPS = WORLD.filter((id) => mapIds.includes(id)), PICKS = WORLD.filter((id) => !mapIds.includes(id));
  assert.ok(MAPS.length >= 5 && PICKS.length >= 4, `fixture: maps ${MAPS} and picks ${PICKS}`);
  return { MAPS, PICKS };
}

test("🗺️ the World games FILL a phone: big cards, a big picture, a full-width map — and still fit a small one", async () => {
  // On an iPhone 17 Pro the pick games showed one row of three 96px cards in a
  // 560px play area (17% of it used) and the maps were pinned at 340px on a
  // 370px stage. THE CLAIM: on the device, the play spans at least 45% of the
  // stage's height, a pick card is a big target (≥140px tall) and a map takes
  // the stage's full width; and on a short phone (and one on its side) the pick
  // games still fit without scrolling — the buddy steps aside there.
  let MAPS = [], PICKS = [];
  const look = (p) => p.evaluate(() => {
    const s = document.querySelector(".screen:not([hidden])");
    const st = s.querySelector(".game__stage"), S = st.getBoundingClientRect();
    let t = 1e9, b = -1e9;
    for (const c of st.querySelectorAll("*")) {
      const q = c.getBoundingClientRect();
      if (!q.width || !q.height) continue;
      t = Math.min(t, q.top); b = Math.max(b, q.bottom);
    }
    const card = s.querySelector(".choices--world .choice"), map = s.querySelector(".map__stage");
    return { fill: (b - t) / S.height, stageW: S.width, card: card ? card.getBoundingClientRect().height : 0,
      mapW: map ? map.getBoundingClientRect().width : 0, scroll: document.documentElement.scrollHeight - innerHeight,
      pins: map ? (() => {
        const M = map.getBoundingClientRect(), z = [...map.querySelectorAll(".scene__zone")].map((e) => e.getBoundingClientRect());
        let gap = 1e9, out = 0;
        for (let i = 0; i < z.length; i++) {
          if (z[i].left < M.left - 1 || z[i].right > M.right + 1 || z[i].top < M.top - 1 || z[i].bottom > M.bottom + 1) out++;
          for (let j = i + 1; j < z.length; j++) gap = Math.min(gap, Math.max(z[j].left - z[i].right, z[i].left - z[j].right, z[j].top - z[i].bottom, z[i].top - z[j].bottom));
        }
        return { n: z.length, size: Math.min(...z.map((q) => Math.min(q.width, q.height))), gap, out };
      })() : null };
  });
  const { ctx, p } = await ip17Page();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    ({ MAPS, PICKS } = await worldGames(p));
    for (const id of PICKS.concat(MAPS)) {
      await p.evaluate((h) => { location.hash = h; }, "#" + id);
      await p.waitForFunction((id) => { const s = document.getElementById("screen-" + id); return s && !s.hidden; }, id);
      await p.waitForTimeout(60);
      const r = await look(p);
      assert.ok(r.fill >= 0.45, `iPhone 17 Pro ${id}: the play spans only ${Math.round(r.fill * 100)}% of its stage`);
      if (PICKS.includes(id)) assert.ok(r.card >= 140, `iPhone 17 Pro ${id}: a pick card is only ${Math.round(r.card)}px tall`);
      else {
        assert.ok(r.mapW >= r.stageW - 2, `iPhone 17 Pro ${id}: the map is ${Math.round(r.mapW)}px on a ${Math.round(r.stageW)}px stage`);
        // the pins grow with the map on the device (78 -> 96), still apart and inside it
        assert.ok(r.pins.n >= 4, `fixture: ${id} drew ${r.pins.n} pins`);
        assert.ok(r.pins.size >= 90, `iPhone 17 Pro ${id}: a map pin is only ${Math.round(r.pins.size)}px`);
        assert.ok(r.pins.gap >= 16, `iPhone 17 Pro ${id}: two pins are only ${Math.round(r.pins.gap)}px apart`);
        assert.equal(r.pins.out, 0, `iPhone 17 Pro ${id}: ${r.pins.out} pin(s) hang off the map`);
        assert.ok(r.scroll <= 0, `iPhone 17 Pro ${id}: the page scrolls ${r.scroll}px — the map runs past the home bar`);
      }
    }
  } finally { await ctx.close(); }
  for (const s of [{ w: 320, h: 568 }, { w: 375, h: 667 }, { w: 844, h: 390 }]) {
    const ctx2 = await browser.newContext({ viewport: { width: s.w, height: s.h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    try {
      await p2.goto(baseURL, { waitUntil: "load" });
      for (const id of PICKS) {
        await p2.evaluate((h) => { location.hash = h; }, "#" + id);
        await p2.waitForFunction((id) => { const s = document.getElementById("screen-" + id); return s && !s.hidden; }, id);
        await p2.waitForTimeout(60);
        const r = await look(p2);
        assert.ok(r.scroll <= 8, `${s.w}x${s.h} ${id}: the page scrolls ${r.scroll}px — the cards no longer fit a short screen`);
      }
    } finally { await ctx2.close(); }
  }
});

test("🗺️ the World maps grow on a tablet, keeping their shape, with every place inside and well apart", async () => {
  // A map that stays 340px wide on an iPad is a phone picture in a ten-inch
  // column. On a tall screen it grows; the 78px places do not, so only the
  // room between them grows. On a phone (and an iPad on its side) it keeps the
  // size the content.test geometry proves.
  const measure = (p) => p.evaluate(() => {
    const s = document.querySelector(".screen:not([hidden])");
    const st = s.querySelector(".map__stage").getBoundingClientRect();
    const z = [...s.querySelectorAll(".scene__zone")].map((b) => b.getBoundingClientRect());
    let gap = 1e9;
    for (let i = 0; i < z.length; i++) for (let j = i + 1; j < z.length; j++) {
      const a = z[i], b = z[j];
      gap = Math.min(gap, Math.max(Math.max(b.left - a.right, a.left - b.right), Math.max(b.top - a.bottom, a.top - b.bottom)));
    }
    const inside = z.every((b) => b.left >= st.left - 1 && b.right <= st.right + 1 && b.top >= st.top - 1 && b.bottom <= st.bottom + 1);
    return { w: st.width, h: st.height, n: z.length, gap, inside, low: Math.max(...z.map((b) => b.bottom)), vh: innerHeight };
  });
  const sizes = {};
  let MAPS = [];
  for (const s of [{ w: 402, h: 874 }, { w: 834, h: 1112 }, { w: 768, h: 1024 }, { w: 1024, h: 768 }]) {
    const ctx2 = await browser.newContext({ viewport: { width: s.w, height: s.h }, hasTouch: true, isMobile: true });
    const p2 = await ctx2.newPage();
    try {
      if (!MAPS.length) { await p2.goto(baseURL, { waitUntil: "load" }); ({ MAPS } = await worldGames(p2)); }
      for (const id of MAPS) {
        await p2.goto(baseURL + "#" + id, { waitUntil: "load" });
        await p2.waitForSelector("#screen-" + id + ":not([hidden]) .map__stage");
        const r = await measure(p2);
        assert.ok(r.n >= 4, `fixture: ${id} drew its places (${r.n})`);
        assert.ok(r.inside, `${s.w}x${s.h} ${id}: a place sticks out of the map (${JSON.stringify(r)})`);
        assert.ok(r.gap >= 14, `${s.w}x${s.h} ${id}: two places are ${r.gap}px apart (${JSON.stringify(r)})`);
        assert.ok(r.low <= r.vh, `${s.w}x${s.h} ${id}: the lowest place is below the fold (${Math.round(r.low)} of ${r.vh})`);
        sizes[s.w + "x" + s.h + " " + id] = r;
      }
    } finally { await ctx2.close(); }
  }
  assert.ok(MAPS.length >= 5, `fixture: the tablet test measured the map games (${MAPS})`);
  for (const id of MAPS) {
    const phone = sizes["402x874 " + id], pad = sizes["834x1112 " + id], side = sizes["1024x768 " + id];
    assert.ok(pad.w >= phone.w * 1.3, `${id}: the map is ${pad.w}px on an iPad against ${phone.w}px on a phone — it must grow`);
    assert.ok(Math.abs(pad.h / pad.w - phone.h / phone.w) < 0.02, `${id}: the tablet map changed shape (${(pad.h / pad.w).toFixed(3)} vs ${(phone.h / phone.w).toFixed(3)})`);
    assert.ok(Math.abs(side.w - phone.w) < 1, `${id}: an iPad on its side keeps the phone map (${side.w} vs ${phone.w})`);
  }
});
