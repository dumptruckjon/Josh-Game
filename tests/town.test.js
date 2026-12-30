// ✨ New Worlds — browser tests (Chromium; mobile.test.js measures the layout
// on the iPhone 17 Pro geometry and on real WebKit in CI). The shell's TEST
// CONTRACT is the framework's: the next thing to tap carries data-correct, so
// ONE walk plays every level of every world, DERIVED from the registry — a
// ninth world is covered the day it registers.

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser } = require("./helpers");

let server, browser, context, page, baseURL;
const pageErrors = [];

before(async () => {
  ({ server, baseURL } = await startServer());
  browser = await launchBrowser();
  context = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.addInitScript(() => {
    window.__said = [];
    try { localStorage.setItem("josh-muted", "0"); } catch (e) { /* ignore */ }
  });
  await page.goto(baseURL, { waitUntil: "load" });
});
after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

async function spy() {
  await page.evaluate(() => {
    const A = window.JoshAudio;
    if (A.__spied) return;
    const say = A.say;
    window.__zh = [];
    A.say = function (t, o) { window.__said.push(String(t)); if (o && o.lang === "zh-CN") window.__zh.push(String(t)); return say.call(this, t, o); };
    A.__spied = true;
  });
}
async function go(hash, sel) {
  await page.evaluate(() => { location.hash = "#__renav"; });
  await page.waitForTimeout(40);
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.locator(sel).waitFor({ state: "visible", timeout: 8000 });
  await page.waitForTimeout(400); // the echo guard: a child looks first
}
const worlds = () => page.evaluate(() => window.__TOWN.worlds());
const done = () => page.evaluate(() => document.querySelector("#screen-town-play").dataset.done === "1");
// Play the level on screen to its end by the contract: tap what is marked.
async function playOut(label) {
  for (let i = 0; i < 80; i++) {
    if (await done()) return i;
    const tapped = await page.evaluate(() => {
      const e = [...document.querySelectorAll("#screen-town-play [data-correct]")].find((x) => x.getClientRects().length);
      if (!e) return false;
      e.click();
      return true;
    });
    await page.waitForTimeout(tapped ? 120 : 150);
  }
  assert.fail(label + ": never finished in 80 taps");
}

test("the front door's LAST door opens New Worlds: a door per world, each with its levels, and 🚪 comes back", async () => {
  await go("", "#screen-start");
  assert.equal(await page.locator(".start-tile").count(), 10, "ten world doors");
  assert.equal(await page.locator(".start-tile").last().getAttribute("id"), "start-town", "New Worlds is the last door");
  assert.ok(await page.locator("#start-town .town-mark").count(), "the door wears the worlds inside it");
  await page.locator("#start-town").click();
  await page.locator("#screen-town-home").waitFor({ state: "visible" });
  const ws = await worlds();
  assert.ok(ws.length >= 1, "at least one world is registered");
  assert.equal(await page.locator("#screen-town-home .town-door--world").count(), ws.length, "a door per registered world");
  for (const w of ws) {
    assert.ok(w.levels.length >= 3, w.id + ": a world starts with a few levels");
    await go("#town-" + w.id, "#screen-town-" + w.id);
    assert.equal(await page.locator("#screen-town-" + w.id + " .town-door--level").count(), w.levels.length, w.id + ": a door per level");
    // its name lies on a white patch of its own: behind it is a shelf of books, a string of flags, an awning
    // (the patch comes with the picture of the place: before that there is nothing behind the name)
    await page.locator("#screen-town-" + w.id + ".game--place").waitFor({ state: "attached", timeout: 15000 });
    const patch = await page.locator("#screen-town-" + w.id + " .town-title").evaluate((e) => {
      const c = getComputedStyle(e), r = document.createRange(); r.selectNodeContents(e);
      const t = r.getBoundingClientRect(), b = e.getBoundingClientRect();
      return { bg: c.backgroundColor.match(/[\d.]+/g).map(Number), holds: t.left >= b.left - 1 && t.right <= b.right + 1 && t.top >= b.top - 4 && t.bottom <= b.bottom + 4 };
    });
    assert.ok(patch.bg.slice(0, 3).every((v) => v >= 240) && (patch.bg.length < 4 || patch.bg[3] >= 0.8) && patch.holds, w.id + ": the name is on its patch: " + JSON.stringify(patch));
  }
  await go("#town-home", "#screen-town-home");
  await page.locator("#screen-town-home .town-back").click();
  await page.locator("#screen-start").waitFor({ state: "visible" });
  assert.deepEqual(pageErrors, []);
});

test("EVERY level of EVERY world plays to its end by the contract, records a ⭐, and ▶ walks on to the next level", async () => {
  await page.evaluate(() => window.__TOWN.reset());
  for (const w of await worlds()) {
    for (let k = 0; k < w.levels.length; k++) {
      const l = w.levels[k];
      for (const seed of [1, 7]) {
        await page.evaluate(([a, b, s]) => window.__TOWN.start(a, b, { seed: s }), [w.id, l, seed]);
        await page.locator("#screen-town-play").waitFor({ state: "visible" });
        await page.waitForFunction(([a, b]) => { const s = window.__TOWN.state(); return s && s.world === a && s.level === b && !s.done; }, [w.id, l]);
        const taps = await playOut(w.id + "/" + l + " seed " + seed);
        assert.ok(taps >= 3, `${w.id}/${l}: a level is more than a tap or two (${taps})`);
      }
      const st = await page.evaluate(() => window.__TOWN.save().stars);
      assert.equal(st[w.id + "/" + l], 2, `${w.id}/${l}: each finish records a ⭐`);
      // the party: 🔁 and ▶ appear, ▶ goes on (or home after the last)
      await page.locator("#screen-town-play .town-party").waitFor({ state: "visible", timeout: 3000 });
      // ...and the finished board's OWN big buttons are gone: the yard's ▶ and the
      // band's ▶ answer nothing now, and beside the party's ▶ one looked like the other
      const live = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .town-stage .btn-big")].filter((b) => getComputedStyle(b).visibility !== "hidden" && b.getClientRects().length).map((b) => b.textContent.trim()));
      assert.deepEqual(live, [], `${w.id}/${l}: a finished board shows no big button of its own beside the party's (saw ${live.join(" ")})`);
      // ...and it is a picture now, not a board (screen readers and a stray finger skip it);
      // his buddy is at the party, both arms up, with the ⭐
      const pal = await page.evaluate(() => { const s = document.querySelector("#screen-town-play"), c = s.querySelector(".party-pal .cover"); return [s.querySelector(".town-stage").hasAttribute("inert"), c && c.className.match(/cover--(\S+)/)[1], c && c.dataset.cover, /⭐/.test(s.querySelector(".party-pal__star").textContent)]; });
      assert.deepEqual(pal, [true, "bud-red", "1", true], `${w.id}/${l}: his buddy cheers at the party`);
      await page.waitForTimeout(400);
      await page.locator("#screen-town-play .town-next").click();
      if (k + 1 < w.levels.length) {
        await page.waitForFunction((b) => { const s = window.__TOWN.state(); return s && s.level === b && !s.done; }, w.levels[k + 1]);
        assert.deepEqual(await page.evaluate(() => { const g = document.querySelector("#screen-town-play .town-stage"); return [g.hasAttribute("inert"), g.style.transform, document.querySelector("#screen-town-play").classList.contains("town-play--tight")]; }), [false, "", false], `${w.id}: the next level is a board again, full size, with its signs`);
      } else {
        await page.locator("#screen-town-" + w.id).waitFor({ state: "visible" });
        assert.equal(await page.locator("#screen-town-" + w.id + " .town-door--done").count(), w.levels.length, w.id + ": every level door wears its ⭐");
      }
    }
  }
  assert.deepEqual(pageErrors, []);
});

test("no failure: a wrong tap wiggles and SAYS what to do; the level carries on", async () => {
  await spy();
  for (const w of await worlds()) {
    for (const l of w.levels) {
      await page.evaluate(([a, b]) => window.__TOWN.start(a, b, { seed: 3 }), [w.id, l]);
      await page.waitForFunction(([a, b]) => { const s = window.__TOWN.state(); return s && s.level === b && s.world === a; }, [w.id, l]);
      // a level may SHOW first (Copy Me plays its notes before his turn): judge a
      // wrong tap once there is a next step to keep
      await page.waitForFunction(() => document.querySelector("#screen-town-play [data-correct]"), null, { timeout: 6000 });
      await page.waitForTimeout(100);
      const r = await page.evaluate(() => {
        window.__said.length = 0;
        // a data-free control (a track tile) is a move in any order, never wrong
        const all = [...document.querySelectorAll("#screen-town-play .town-stage button")].filter((b) => b.getClientRects().length && !b.disabled && !b.dataset.free);
        const wrong = all.find((b) => !b.dataset.correct);
        if (!wrong) return { none: true };
        wrong.click();
        return { said: window.__said.slice(), bumped: wrong.classList.contains("bump"), still: !!document.querySelector("#screen-town-play [data-correct]") };
      });
      if (r.none) continue;
      assert.ok(r.bumped, `${w.id}/${l}: a wrong tap wiggles`);
      assert.ok(r.said.length >= 1, `${w.id}/${l}: a wrong tap says what to do`);
      assert.ok(r.still, `${w.id}/${l}: the next step is still there to tap`);
      assert.ok(!(await done()), `${w.id}/${l}: a wrong tap never ends the level`);
    }
  }
});

test("the hammer's echo: a real double tap is ONE tap — on a step, and on a level door (it never answers the level underneath)", async () => {
  await page.evaluate(() => window.__TOWN.reset());
  await go("#town-dig", "#screen-town-dig");
  // A double tap on the level door: the second tap lands where the digger is
  // about to be, and must not dig.
  const d = await page.locator('#screen-town-dig [data-level="hole"]').boundingBox();
  await page.mouse.click(d.x + d.width / 2, d.y + d.height / 2);
  await page.waitForTimeout(150);
  await page.mouse.click(d.x + d.width / 2, d.y + d.height / 2);
  await page.locator("#screen-town-play").waitFor({ state: "visible" });
  await page.waitForTimeout(300);
  const rocks = () => page.evaluate(() => +document.querySelector("#screen-town-play .dig-truck .pic").dataset.frame); // frames 0-3: that many rocks in the bed
  assert.equal(await rocks(), 0, "the echo of the door never dug");
  await page.waitForTimeout(500);
  // A double tap on the digger digs ONE scoop.
  const g = await page.locator("#screen-town-play .dig-digger .dig-thing").boundingBox();
  await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
  await page.waitForTimeout(150);
  await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
  await page.waitForTimeout(500);
  assert.equal(await rocks(), 1, "a double tap on the digger is one scoop");
  // …and after a pause, the next tap is his.
  await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
  await page.waitForTimeout(500);
  assert.equal(await rocks(), 2, "a deliberate tap after a pause digs");
});

test("a finished board answers nothing, and leaving a level leaves no timer running", async () => {
  // EVERY level: a world's own handler need not know the level is over (the
  // shell closes the board), so one level that would answer is enough to fail.
  for (const w of await worlds()) {
    for (const l of w.levels) {
      await page.evaluate(([a, b]) => window.__TOWN.start(a, b, { seed: 2 }), [w.id, l]);
      await page.waitForFunction(([a, b]) => { const s = window.__TOWN.state(); return s && s.world === a && s.level === b; }, [w.id, l]);
      await playOut(w.id + "/" + l);
      // what the finish itself still moves (a drum coming to rest) settles first
      const still = () => page.evaluate(() => document.querySelector("#screen-town-play .town-stage").innerHTML);
      let before = await still();
      for (let k = 0; k < 20; k++) { await page.waitForTimeout(400); const now = await still(); if (now === before) break; before = now; }
      await page.evaluate(() => { for (const b of document.querySelectorAll("#screen-town-play .town-stage button")) b.click(); });
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => document.querySelector("#screen-town-play .town-stage").innerHTML), before, w.id + "/" + l + ": taps on a finished board change nothing");
    }
  }
  assert.deepEqual(pageErrors, [], "and throw nothing");
  // leave mid-level
  await page.evaluate(() => window.__TOWN.start("dig", "hole", { seed: 2 }));
  await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector("#screen-town-play [data-correct]").click());
  await go("", "#screen-start");
  assert.equal(await page.evaluate(() => window.__TOWN.timers()), 0, "no New Worlds timer outlives the screen");
});

test("the save: ⭐ and 🎫 fold across tabs, a hostile save is coerced, and only the grown-ups gate resets", async () => {
  await page.evaluate(() => window.__TOWN.reset());
  await page.evaluate(() => localStorage.setItem("josh-town-v1", JSON.stringify({ v: 1, stars: { "dig/hole": 3, "dig/nope": 9, "zzz/hole": 2, "dig/road": -4, "dig/tower": "x" },
    gold: { "train/maze": 1, "train/nope": 1, "zzz/maze": 1, "train/coal": 2, "train/first": true }, gen: 1e18 })));
  await page.reload({ waitUntil: "load" });
  await go("#town-home", "#screen-town-home");
  assert.deepEqual(await page.evaluate(() => window.__TOWN.save()), { v: 1, stars: { "dig/hole": 3 }, gold: { "train/maze": 1 }, gen: 0 }, "unknown levels, bad counts, a ticket that is not 1 and a gen from the future are dropped");
  // another tab finished a level and won a ticket: this tab's next write keeps both
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("josh-town-v1")); s.stars["dig/road"] = 2; s.gold["train/bend"] = 1; localStorage.setItem("josh-town-v1", JSON.stringify(s)); });
  await page.evaluate(() => window.__TOWN.start("dig", "tower", { seed: 4 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "tower"; });
  await playOut("dig/tower");
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem("josh-town-v1")).stars);
  assert.equal(s["dig/road"], 2, "the other tab's ⭐ is kept");
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("josh-town-v1")).gold), { "train/maze": 1, "train/bend": 1 }, "the other tab's 🎫 is kept");
  assert.equal(s["dig/tower"], 1, "this tab's ⭐ is written");
  // the gate: a wrong word does nothing, "reset" clears every ⭐
  await go("#town-home", "#screen-town-home");
  await page.locator("#screen-town-home .town-reset").click();
  await page.locator(".gate__input").fill("nope");
  await page.locator(".gate__ok").click();
  assert.ok(Object.keys(await page.evaluate(() => window.__TOWN.save().stars)).length > 0, "a wrong word resets nothing");
  await page.locator(".gate__input").fill("reset");
  await page.locator(".gate__ok").click();
  await page.waitForTimeout(200);
  assert.deepEqual(await page.evaluate(() => window.__TOWN.save().stars), {}, "reset clears every ⭐");
  assert.deepEqual(await page.evaluate(() => window.__TOWN.save().gold), {}, "and every 🎫");
  assert.equal(await page.locator("#screen-town-home .town-door--world .town-door__sub").first().textContent(), "⭐ 0 / " + (await worlds())[0].levels.length);
  assert.deepEqual(pageErrors, []);
});

test("🚧 Dig Site: Fill the Hole counts scoops and loads, and the full hole turns into a garden", async () => {
  await spy();
  await page.evaluate(() => window.__TOWN.start("dig", "hole", { seed: 1 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "hole" && !s.done; });
  await page.evaluate(() => { window.__said.length = 0; });
  const tap = (sel) => page.evaluate((q) => document.querySelector("#screen-town-play " + q).click(), sel);
  const shows = (sel) => page.evaluate((q) => +document.querySelector("#screen-town-play " + q + " .pic").dataset.frame, sel);
  const seen = async (sel, f, msg) => { for (let k = 0; k < 60 && (await shows(sel)) !== f; k++) await page.waitForTimeout(50); assert.equal(await shows(sel), f, msg); };
  // each scoop is SEEN: one more heap in the truck (and the next tap waits for it)
  for (let i = 1; i <= 3; i++) { await tap(".dig-digger .dig-thing"); await seen(".dig-truck", i, "scoop " + i + " is in the truck"); }
  let said = await page.evaluate(() => window.__said.slice());
  assert.ok(["One!", "Two!", "Three!"].every((x) => said.includes(x)), "each scoop is counted aloud: " + said.join(" | "));
  assert.equal(await page.evaluate(() => document.querySelector("#screen-town-play .dig-truck .dig-thing").dataset.correct), "1", "a full truck is the next thing to tap");
  await tap(".dig-truck .dig-thing");
  await page.waitForFunction(() => document.querySelector("#screen-town-play .dig-digger .dig-thing").dataset.correct === "1");
  assert.equal(await page.locator("#screen-town-play .dig-pip--full").count(), 1, "one load is in the hole");
  assert.deepEqual([await shows(".dig-hole"), await shows(".dig-truck"), await shows(".dig-digger")], [1, 0, 0], "and it SHOWS there: a load in the hole, the truck empty again, the digger's arm up");
  said = await page.evaluate(() => window.__said.slice());
  assert.ok(said.some((x) => /One load/.test(x)), "the load is counted aloud");
  await playOut("dig/hole");
  assert.equal(await page.locator("#screen-town-play .dig-hole--garden").count(), 1, "the full hole is a garden");
  assert.equal(await shows(".dig-hole"), 4, "and that is the picture he sees");
  assert.equal(await page.locator("#screen-town-play .dig-pip--full").count(), 3, "three loads");
});

test("🚧 Dig Site: the roller goes 1 2 3 4, a tower matches its plan, and the cement follows its card", async () => {
  // road: a number out of order is a wiggle, never a step
  await page.evaluate(() => window.__TOWN.start("dig", "road", { seed: 1 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "road" && !s.done; });
  for (let i = 1; i <= 4; i++) {
    await page.evaluate(() => document.querySelector("#screen-town-play [data-correct]").click());
    await page.waitForFunction((n) => document.querySelectorAll("#screen-town-play .dig-seg--clear").length === n && (n === 4 || !document.querySelector("#screen-town-play .dig-seg--clear[data-correct]")), i, { timeout: 5000 });
  }
  await page.waitForFunction(() => document.querySelector("#screen-town-play .dig-road--numbers"), null, { timeout: 5000 }); // after the rocks, the road shows its numbers
  await page.evaluate(() => document.querySelectorAll("#screen-town-play .dig-seg")[2].click());
  await page.waitForTimeout(80);
  assert.equal(await page.locator("#screen-town-play .dig-seg--smooth").count(), 0, "number three before one rolls nothing");
  const bits = () => page.evaluate(() => [...document.querySelectorAll("#screen-town-play .dig-seg .pic")].map((p) => +p.dataset.frame));
  assert.deepEqual(await bits(), [1, 1, 1, 1], "four pieces of road with no rock on them");
  assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#screen-town-play .dig-side .pic").length, +document.querySelector("#screen-town-play .dig-machine .pic").dataset.frame]), [4, 1], "the four rocks are at the side, and the roller has come");
  // the roller really drives onto each piece as it flattens it, and never off the
  // side of the screen (it once went back to the top from the second piece on)
  for (let k = 0; k < 3; k++) {
    await page.locator("#screen-town-play .dig-seg[data-correct]").click();
    await page.waitForFunction((n) => document.querySelectorAll("#screen-town-play .dig-seg--smooth").length === n, k + 1);
    const o = await page.evaluate((n) => {
      const m = document.querySelector("#screen-town-play .dig-machine").getBoundingClientRect(), g = document.querySelectorAll("#screen-town-play .dig-seg")[n].getBoundingClientRect();
      return { dx: Math.round(m.left + m.width / 2 - g.left - g.width / 2), dy: Math.round(m.top + m.height / 2 - g.top - g.height / 2), side: document.documentElement.scrollWidth - document.documentElement.clientWidth, half: g.width / 2 };
    }, k);
    assert.ok(Math.abs(o.dx) < o.half * 0.7 && o.dy <= -10 && o.dy >= -60, `the roller is ON piece ${k + 1}: ${JSON.stringify(o)}`);
    assert.equal(o.side, 0, "and the page never slides sideways");
  }
  await playOut("dig/road");
  assert.equal(await page.locator("#screen-town-play .dig-seg--smooth").count(), 4);
  assert.deepEqual(await bits(), [2, 2, 2, 2], "the whole road is flat, with its line");
  // tower: built bottom to top exactly as the plan says
  await page.evaluate(() => window.__TOWN.start("dig", "tower", { seed: 9 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "tower" && !s.done; });
  const plan = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .dig-plan__row")].map((r) => r.dataset.block).reverse());
  await playOut("dig/tower");
  const built = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .dig-tower__block")].map((b) => [b.dataset.block, +b.querySelector(".pic").dataset.frame]).reverse());
  const cardPics = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .dig-plan__row")].map((b) => [b.dataset.block, +b.querySelector(".pic").dataset.frame]).reverse());
  assert.equal(built.length, 4, "four blocks high");
  assert.deepEqual(built, cardPics, "the tower matches the plan, bottom to top, block for block and picture for picture");
  assert.equal(new Set(built.map((b) => b[1])).size, 4, "four different blocks");
  assert.deepEqual(built.map((b) => b[0]), plan);
  // cement: the sand count is the card's
  await page.evaluate(() => window.__TOWN.start("dig", "cement", { seed: 5 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "cement" && !s.done; });
  const want = await page.evaluate(() => +document.querySelector("#screen-town-play .dig-recipe__row b").textContent);
  let sand = 0;
  while (await page.evaluate(() => document.querySelector("#screen-town-play .dig-sand .dig-thing").dataset.correct === "1")) {
    await page.evaluate(() => document.querySelector("#screen-town-play .dig-sand .dig-thing").click());
    sand += 1;
    await page.waitForTimeout(60);
    assert.ok(sand <= 6, "the sand stops");
  }
  assert.equal(sand, want, "exactly the card's sand");
  await playOut("dig/cement");
  assert.equal(await page.evaluate(() => +document.querySelector("#screen-town-play .dig-mold .pic").dataset.frame), 5, "the whole path is poured, and little feet have crossed it");
  assert.deepEqual(pageErrors, []);
});

test("🍳 Little Kitchen: every recipe is cooked exactly as its CARD says, served to its friend, and Grandma's dumplings count in Chinese", async () => {
  await spy();
  const recipes = (await worlds()).find((w) => w.id === "kitchen").levels;
  assert.ok(recipes.length >= 4, "four recipes to start");
  for (const id of recipes) {
    for (const seed of [2, 11]) {
      await page.evaluate(([l, sd]) => window.__TOWN.start("kitchen", l, { seed: sd }), [id, seed]);
      await page.waitForFunction((l) => { const s = window.__TOWN.state(); return s && s.level === l && !s.done; }, id);
      await page.evaluate(() => { window.__said.length = 0; window.__zh.length = 0; });
      // the card: a picture and a count per step, read off the screen
      const card = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .kit-step")].map((c) => {
        const n = c.querySelector(".kit-step__n");
        return { tool: c.dataset.tool, frame: +c.querySelector(".pic").dataset.frame, n: n ? +n.textContent.replace(/\D/g, "") : 1 };
      }));
      // play by the contract, recording which tool each tap was
      const taps = [];
      for (let i = 0; i < 40 && !(await done()); i++) {
        const t = await page.evaluate(() => {
          const e = document.querySelector("#screen-town-play [data-correct]");
          if (!e) return null;
          e.click();
          return { tool: e.dataset.tool, frame: +e.querySelector(".pic").dataset.frame };
        });
        if (t) taps.push(t);
        await page.waitForTimeout(t ? 30 : 120);
      }
      assert.ok(await done(), `${id}@${seed}: cooked to the end`);
      const runs = [];
      for (const t of taps) { if (runs.length && runs[runs.length - 1].tool === t.tool) runs[runs.length - 1].n += 1; else runs.push({ tool: t.tool, frame: t.frame, n: 1 }); }
      assert.deepEqual(runs, card, `${id}@${seed}: the taps follow the card, step by step and count by count`);
      const r = await page.evaluate(() => ({
        happy: document.querySelector("#screen-town-play .kit-eater").classList.contains("kit-eater--happy"),
        yum: getComputedStyle(document.querySelector("#screen-town-play .kit-eater__yum")).display !== "none",
        plate: +document.querySelector("#screen-town-play .kit-eater__plate .pic").dataset.frame,
        inDish: [...document.querySelectorAll("#screen-town-play .kit-bit")].map((b) => b.dataset.food).reduce((o, f) => Object.assign(o, { [f]: (o[f] || 0) + 1 }), {}),
        face: !!document.querySelector("#screen-town-play .kit-eater__face svg"),
        grandma: (document.querySelector("#screen-town-play .kit-eater__face .cover--family") || { dataset: {} }).dataset.cover,
        ticks: document.querySelectorAll("#screen-town-play .kit-step--done").length,
      }));
      assert.ok(r.happy && r.yum, `${id}: the friend is served and says yum`);
      assert.equal(["", "salad", "pancakes", "pizza", "sundae", "dumplings"][r.plate], id, `${id}: the dish on the plate is the dish the recipe makes`);
      // what is in the dish is what he put in it, one for one, so he can count it
      const LEFT = { straw: "straw", banana: "banana", grape: "grape", mush: "shrooms", olive: "ring", scoop: "ball", choc: "choc", cherry: "cherry", pan: "pancake", fill: "dumpling" };
      const wantIn = {};
      for (const c of card) if (LEFT[c.tool]) wantIn[LEFT[c.tool]] = c.n;
      assert.deepEqual(r.inDish, wantIn, `${id}@${seed}: the dish holds what the card asked for`);
      assert.equal(r.ticks, card.length, `${id}: every step on the card is ticked`);
      const said = await page.evaluate(() => window.__said.slice());
      const zh = await page.evaluate(() => window.__zh.slice());
      if (id === "dumplings") {
        const n = card[1].n;
        assert.deepEqual(zh.slice(0, n), ["一", "二", "三", "四", "五", "六"].slice(0, n), "the dumplings are counted in Chinese");
        assert.equal(r.grandma, "2", "Grandma is her own portrait, as big in her card as the friends are (she was a small figure off the front door)");
        assert.ok(zh.includes("好吃！"), "Grandma says hao chi in a Chinese voice");
        assert.ok(said.some((x) => /Grandma says hao chi/.test(x)), "and what it means, in English");
      } else {
        assert.ok(r.face, `${id}: the friend is drawn as the app draws them (JoshArt.friend), not an emoji`);
        assert.equal(zh.length, 0, `${id}: no Chinese in an English recipe`);
        assert.ok(said.some((x) => /says yum/.test(x)), `${id}: the friend says yum`);
      }
      // every counted step is counted aloud (one! two! …), in order
      const counts = said.filter((x) => /^(One|Two|Three|Four|Five|Six)!$/.test(x));
      const want = card.filter((c) => c.n > 1 && !(id === "dumplings" && c.tool === "fill")).flatMap((c) => ["One!", "Two!", "Three!", "Four!", "Five!", "Six!"].slice(0, c.n));
      assert.deepEqual(counts, want, `${id}@${seed}: every count is said aloud`);
    }
  }
  assert.deepEqual(pageErrors, []);
});

test("🚂 Train Yard: every square is track and NOTHING shows which tile is right — he lays a route and ▶ tests it; the train stops where it breaks, bolts can't turn, stops must be passed, help comes only after three tries; every level is generated SOLVABLE and never solved (proven in node)", async () => {
  const TL = require("../scripts/town-train.js");
  // node: the old route rules still hold
  assert.ok(TL.check({ rows: 2, cols: 2, path: [[0, 0], [1, 1]] }), "a diagonal step is refused");
  assert.ok(TL.check({ rows: 2, cols: 2, path: [[0, 0], [0, 1]] }), "a path that never reaches the end is refused");
  assert.ok(TL.LEVELS.length >= 18, "eighteen levels");
  // the first dozen climb by route length; after them each level brings a new
  // way to think (dead ends, coal, two trains) and the last is the longest
  const grandAt = TL.LEVELS.findIndex((l) => l.id === "grand");
  for (let k = 1; k <= grandAt; k++) assert.ok(TL.LEVELS[k].len[1] >= TL.LEVELS[k - 1].len[1] - 2, TL.LEVELS[k].id + ": no big step back");
  assert.equal(Math.max(...TL.LEVELS.map((l) => l.len[1])), TL.LEVELS[TL.LEVELS.length - 1].len[1], "the last level has the longest route");
  assert.equal(TL.LEVELS[TL.LEVELS.length - 1].traps, Math.max(...TL.LEVELS.map((l) => l.traps || 0)), "the last level asks for the most dead ends");
  for (const want of ["coal", "trains", "traps"]) assert.ok(TL.LEVELS.slice(grandAt + 1).some((l) => l[want] && (want !== "traps" || l.traps >= 3)), "a level after The Grand Line brings " + want);
  // one picture, one place: "First Track" went to a 🏡 called "house" and the
  // farm levels to the same 🏡 called "farm"
  const allEnds = TL.LEVELS.flatMap((l) => TL.endsOf(l).map((e) => Object.assign({ id: l.id }, e)));
  for (const a of allEnds) for (const b of allEnds) {
    if (a.to === b.to) assert.equal(a.toName, b.toName, `${a.id} and ${b.id} share the picture ${a.to} but call it "${a.toName}" and "${b.toName}"`);
  }
  // every level, many seeds: generated as asked, never solved at the start,
  // solved once the route is laid, rocks OFF the route, bolts and stops ON it
  for (const lv of TL.LEVELS) {
    let met = 0;
    const N = 80;
    for (let seed = 1; seed <= N; seed++) {
      let x = seed * 7919;
      const rng = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
      const pz = TL.makePuzzle(lv, rng);
      assert.ok(pz, `${lv.id}@${seed}: a puzzle is made`);
      const ts = TL.trainsOf(pz);
      assert.equal(ts.length, lv.trains || 1, `${lv.id}@${seed}: its trains`);
      for (const t of ts) {
        assert.equal(TL.check({ rows: lv.rows, cols: lv.cols, path: t.path }), "", `${lv.id}@${seed}: the route is fair`);
        if (!lv.coal) assert.ok(t.path.length >= lv.len[0] && t.path.length <= lv.len[1], `${lv.id}@${seed}: route length ${t.path.length} in ${lv.len}`);
      }
      const cells = pz.cells.flat();
      assert.equal(cells.filter((c) => c.rock).length, lv.rocks || 0, `${lv.id}@${seed}: its rocks`);
      assert.equal(cells.filter((c) => c.bolt).length, lv.bolts || 0, `${lv.id}@${seed}: its bolted tracks`);
      assert.equal(pz.stops.length, lv.stops || 0, `${lv.id}@${seed}: its stops`);
      const onRoute = new Set(ts.flatMap((t) => t.path.map((p) => p.join(","))));
      assert.equal(onRoute.size, ts.reduce((a, t) => a + t.path.length, 0), `${lv.id}@${seed}: two trains never share a square`);
      pz.cells.forEach((row, r) => row.forEach((c, cc) => { if (c.rock) assert.ok(!onRoute.has(r + "," + cc), `${lv.id}@${seed}: a rock is never on the route`); }));
      for (const s of pz.stops) {
        const path = ts[s.train || 0].path;
        const i = path.findIndex((p) => p.join(",") === s.at.join(","));
        assert.ok(i > 0 && i < path.length - 1, `${lv.id}@${seed}: a stop is in the middle of its train's route`);
      }
      // every square that is not a rock is track (decoys everywhere): finding the route is the puzzle
      assert.equal(cells.filter((c) => !c.rock && !c.kind).length, 0, `${lv.id}@${seed}: every square is rock or track`);
      assert.equal(TL.wins(pz).ok, false, `${lv.id}@${seed}: never solved at the start`);
      // stronger: no train even ARRIVES on a first ▶ (a route of decoys that
      // reached the end would skip the stops by luck)
      ts.forEach((t, i) => assert.equal(TL.follow(pz, i).ok, false, `${lv.id}@${seed}: a first ▶ never brings train ${i + 1} to an end`));
      assert.ok(cells.filter((c) => c.good).every((c) => c.good.indexOf(c.r) < 0), `${lv.id}@${seed}: every turnable route track starts turned wrong`);
      assert.ok(cells.filter((c) => c.bolt).every((c) => TL.goodTurns(TL.needs({ rows: lv.rows, cols: lv.cols, path: ts[c.train || 0].path })[c.route]).indexOf(c.r) >= 0), `${lv.id}@${seed}: a bolted track is bolted the RIGHT way (it is a clue)`);
      // THE board asks one question: its route is the ONLY way the tiles can
      // be laid (a coal level: the only way short enough)
      const sols = TL.solutions(pz, 10);
      assert.equal(sols.length, 1, `${lv.id}@${seed}: exactly one way to lay it (${sols.length})`);
      if (lv.coal) {
        // ...and a LONGER way that works too, until the coal runs out
        assert.equal(pz.coal, ts[0].path.length, `${lv.id}@${seed}: a log of coal for every track of the short way`);
        const c = pz.coal;
        pz.coal = 0;
        const all = TL.solutions(pz, 10);
        pz.coal = c;
        assert.ok(all.some((x) => x[0].length > c), `${lv.id}@${seed}: there is a longer way that runs out of coal`);
        met += 1;
      } else {
        const tr = TL.trapsOf(pz);
        assert.ok(tr >= (lv.traps || 0) - 1, `${lv.id}@${seed}: ${tr} dead ends, the level asks for ${lv.traps}`);
        if (tr >= (lv.traps || 0)) met += 1;
      }
      TL.solve(pz);
      assert.equal(TL.wins(pz).ok, true, `${lv.id}@${seed}: laying the route solves it`);
    }
    assert.ok(met >= N * 0.7, `${lv.id}: its dead ends are on ${met} of ${N} boards`);
  }
  // A TRAP: a wrong turn that runs on for squares before it dies. Laid by
  // hand: a 3x3 yard whose route goes straight down the middle column, with a
  // curve at the top that could turn into a long dead end down the left.
  const C = (r) => ({ kind: "curve", r }), S = (r) => ({ kind: "straight", r });
  const yard = { rows: 3, cols: 3, sc: 1, ec: 1, path: [[0, 1], [1, 1], [2, 1]], stops: [],
    cells: [[S(0), S(0), S(0)], [S(0), S(0), S(0)], [S(0), S(0), S(0)]] };
  assert.equal(TL.trapsOf(yard), 0, "straights only: no turn to get wrong");
  yard.cells = [[C(0), S(0), S(0)], [S(0), S(0), S(0)], [S(0), S(0), S(0)]];
  yard.path = [[0, 0], [1, 0], [2, 0]]; yard.sc = 0; yard.ec = 0;
  assert.equal(TL.solutions(yard, 5).length, 0, "a curve at the top of the left column can't go straight down");
  // coal: the train stops when its logs are burnt
  const lg = { rows: 3, cols: 1, sc: 0, ec: 0, stops: [], cells: [[S(0)], [S(0)], [S(0)]] };
  assert.equal(TL.follow(lg).ok, true, "three straights arrive");
  lg.coal = 2;
  const out = TL.follow(lg);
  assert.ok(!out.ok && out.why === "coal" && out.cells.length === 2, "with two logs the train stops after two tracks: " + JSON.stringify(out));
  lg.coal = 3;
  assert.equal(TL.follow(lg).ok, true, "three logs are enough for three tracks");
  // two trains: a train that leaves by the OTHER train's end went the wrong way
  const tw = { rows: 1, cols: 2, stops: [], trains: [{ sc: 0, ec: 1 }, { sc: 1, ec: 0 }], cells: [[S(0), S(0)]] };
  assert.equal(TL.follow(tw, 0).why, "wrong", "straight down to the other train's end is the wrong place");
  assert.equal(TL.wins(tw).ok, false, "both trains must reach their OWN ends");
  // follow() is the one rule: ANY route that joins counts, and a stop off the
  // route is a miss even when the train arrives
  // a hand-built 2x2 yard: station over the left column, the end under the right
  const pz = { rows: 2, cols: 2, sc: 0, ec: 1, stops: [], cells: [
    [{ kind: "curve", r: 0 } /* north + east */, { kind: "curve", r: 2 } /* south + west */],
    [{ kind: "straight", r: 0 }, { kind: "straight", r: 0 } /* north + south */]] };
  assert.equal(TL.follow(pz).ok, true, "a route that joins arrives (whatever route it is)");
  pz.stops = [{ at: [1, 0], kind: TL.STOP_KINDS[0], n: 2 }];
  const w = TL.wins(pz);
  assert.ok(w.follow.ok && !w.ok && w.missed.length === 1, "arriving without passing a stop is not a win");
  pz.cells[1][1] = { kind: "curve", r: 1 }; // east + south: the train can't enter it from the north
  assert.equal(TL.follow(pz).why, "turned", "a track not facing the train stops it");
  pz.cells[0][0] = { rock: true };
  const rk = TL.follow(pz);
  assert.ok(rk.why === "rock" && rk.cells.length === 0 && !rk.ok, "a rock stops the train dead: it never drives through one");

  await spy();
  const st = () => page.evaluate(() => {
    const scr = document.querySelector("#screen-town-play");
    const tiles = [...scr.querySelectorAll(".trn-tile")];
    return { tiles: tiles.length, rocks: scr.querySelectorAll(".trn-cell--rock").length, cells: scr.querySelectorAll(".trn-cell").length,
      lit: scr.querySelectorAll(".trn-tile--lit, .town-hint").length, help: scr.querySelectorAll(".trn-tile--help").length,
      bolts: scr.querySelectorAll(".trn-tile--bolt").length, stops: scr.querySelectorAll(".trn-stop").length,
      correct: [...scr.querySelectorAll("[data-correct]")].map((e) => e.classList.contains("trn-go") ? "go" : "tile") };
  });
  const seeded = (a) => () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // the shell's own rng
  const cellsOf = (lv, seed) => TL.makePuzzle(lv, seeded(seed)).cells.flat();
  for (const lv of TL.LEVELS) {
    await page.evaluate((id) => window.__TOWN.start("train", id, { seed: 4 }), lv.id);
    await page.waitForFunction((l) => { const s = window.__TOWN.state(); return s && s.level === l && !s.done; }, lv.id);
    const s0 = await st();
    assert.equal(s0.cells, lv.rows * lv.cols, `${lv.id}: a square for every place in the yard`);
    assert.equal(s0.tiles + s0.rocks, s0.cells, `${lv.id}: every square is a track or a rock (no scenery to rule out)`);
    assert.equal(s0.rocks, lv.rocks || 0, `${lv.id}: its rocks`);
    assert.equal(s0.bolts, lv.bolts || 0, `${lv.id}: its bolted tracks`);
    assert.equal(s0.stops, lv.stops || 0, `${lv.id}: its stops`);
    assert.equal(s0.lit, 0, `${lv.id}: nothing is lit`);
    // each picture is the track the puzzle was made of: a straight looks straight
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .trn-cell")].map((c) => +c.querySelector(".pic").dataset.frame)),
      cellsOf(lv, 4).map((c) => (c.rock ? 4 : (c.kind === "curve" ? 1 : 0) + (c.bolt ? 2 : 0))), `${lv.id}: every square shows its own track`);
    if (lv.stops) {
      // the animals waiting must SHOW: a white sheep on a white badge vanished.
      // The badge is never near-white (WCAG contrast against white >= 1.5).
      const c = await page.evaluate(() => {
        const m = getComputedStyle(document.querySelector("#screen-town-play .trn-stop")).backgroundColor.match(/\d+(\.\d+)?/g).map(Number);
        const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const L = 0.2126 * lin(m[0]) + 0.7152 * lin(m[1]) + 0.0722 * lin(m[2]);
        return 1.05 / (L + 0.05);
      });
      assert.ok(c >= 1.5, `${lv.id}: the stop badge stands apart from a white sheep (contrast ${c.toFixed(2)})`);
    }
  }
  // A level of everything (The Grand Line): a decoy turns; a bolt refuses;
  // ▶ too early runs the train to where it breaks and brings it home; three
  // such runs and the next broken route track shines; the shell never rings
  await page.evaluate(() => window.__TOWN.start("train", "grand", { seed: 4 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "grand" && !s.done; });
  const dec = await page.evaluate(() => {
    const b = [...document.querySelectorAll("#screen-town-play .trn-tile")].find((t) => t.dataset.free === "1" && t.dataset.fits == null);
    const before = b.querySelector(".trn-tile__in").style.transform;
    b.click();
    return { bump: b.classList.contains("bump"), turned: b.querySelector(".trn-tile__in").style.transform !== before };
  });
  assert.ok(dec.turned && !dec.bump, "a decoy track turns: a move, never a wrong tap");
  const bolt = await page.evaluate(() => {
    window.__said.length = 0;
    const b = document.querySelector("#screen-town-play .trn-tile--bolt");
    const before = b.querySelector(".trn-tile__in").style.transform;
    b.click();
    return { bump: b.classList.contains("bump"), same: b.querySelector(".trn-tile__in").style.transform === before, said: window.__said.join(" ") };
  });
  assert.ok(bolt.bump && bolt.same && /bolted/.test(bolt.said), "a bolted track wiggles, stays put and says why: " + bolt.said);
  // THE owner's report: a track must look the SAME whether or not it fits —
  // turn the next broken route track until it fits, and nothing but its
  // rotation may change
  const join = await page.evaluate(() => {
    const t = document.querySelector("#screen-town-play .trn-tile[data-correct]");
    const look = () => [t.className.replace(/\b(pop|bump)\b/g, "").replace(/\s+/g, " ").trim(), getComputedStyle(t).backgroundColor, getComputedStyle(t).boxShadow, t.querySelector(".pic").dataset.frame].join(" | ");
    const before = look();
    let n = 0;
    while (t.dataset.fits !== "1" && n < 4) { t.click(); n++; }
    return { fits: t.dataset.fits, before, after: look() };
  });
  assert.equal(join.fits, "1", "fixture: a route track was turned until it fits");
  assert.equal(join.after, join.before, "a track that joins looks exactly like one that doesn't (no colour to hunt for)");
  for (let k = 1; k <= 3; k++) {
    await page.evaluate(() => { window.__said.length = 0; document.querySelector("#screen-town-play .trn-go").click(); });
    await page.waitForFunction(() => document.querySelector("#screen-town-play [data-correct]"), null, { timeout: 6000 });
    const r = await st();
    const said = await page.evaluate(() => window.__said.join(" "));
    assert.ok(/stops here|rock|edge|back on itself|didn't stop/.test(said), `run ${k}: the train says why it stopped: ${said}`);
    assert.notEqual(await page.evaluate(() => document.querySelector("#screen-town-play").dataset.done), "1", `run ${k}: not done`);
    assert.equal(r.help, k < 3 ? 0 : 1, `run ${k}: ${k < 3 ? "no help yet" : "after three runs ONE track shines"}`);
  }
  const helped = await page.evaluate(() => { const h = document.querySelector("#screen-town-play .trn-tile--help"); return { fits: h.dataset.fits, correct: h.hasAttribute("data-correct") }; });
  assert.deepEqual(helped, { fits: "0", correct: true }, "the shining track is the next broken one on a real route");
  await page.waitForTimeout(7600); // longer than the shell's hint ring
  assert.equal(await page.locator("#screen-town-play .town-hint").count(), 0, "the shell never rings the answer in the Train Yard");
  await page.evaluate(() => window.__TOWN.reset());
  // play every level to the end by the contract (seed 9): the harness lays the
  // route, then ONE ▶ — a golden ticket each time — and check the arrival
  for (const lv of TL.LEVELS) {
    await page.evaluate((id) => window.__TOWN.start("train", id, { seed: 9 }), lv.id);
    await page.waitForFunction((l) => { const s = window.__TOWN.state(); return s && s.level === l && !s.done; }, lv.id);
    await page.evaluate(() => { window.__said.length = 0; });
    const pre = await page.evaluate(() => {
      const scr = document.querySelector("#screen-town-play");
      const st = [...scr.querySelectorAll(".trn-end--from > span")].map((e) => e.getBoundingClientRect().top);
      return { logs: scr.querySelectorAll(".trn-log").length, route: scr.querySelectorAll(".trn-tile[data-fits]").length, stationTops: st, trains: scr.querySelectorAll(".trn-train").length,
        badges: scr.querySelectorAll(".trn-end--to .trn-badge").length };
    });
    const n = lv.trains || 1;
    assert.equal(pre.trains, n, `${lv.id}: a train for each route`);
    assert.equal(pre.stationTops.length, n, `${lv.id}: a station for each train`);
    assert.ok(pre.stationTops.every((t) => Math.abs(t - pre.stationTops[0]) < 2), `${lv.id}: the stations stand in ONE row: ${pre.stationTops}`);
    assert.equal(pre.badges, n > 1 ? n : 0, `${lv.id}: with two trains each end wears its train`);
    if (lv.coal) assert.equal(pre.logs, pre.route, `${lv.id}: a log of coal for every track of the short way (${pre.logs} logs, ${pre.route} tracks)`);
    else assert.equal(pre.logs, 0, `${lv.id}: no coal`);
    await playOut("train/" + lv.id);
    await page.waitForFunction(() => !document.querySelector("#screen-town-play .town-party").hidden);
    const r = await page.evaluate(() => {
      const scr = document.querySelector("#screen-town-play");
      const trs = [...scr.querySelectorAll(".trn-train")], tos = [...scr.querySelectorAll(".trn-end--to > span")];
      const at = trs.map((t, i) => {
        const tr = t.getBoundingClientRect(), to = tos[i].getBoundingClientRect();
        const cx = tr.left + tr.width / 2, cy = tr.top + tr.height / 2;
        return cx >= to.left && cx <= to.right && cy >= to.top - 8 && cy <= to.bottom + 8;
      });
      return { at, riders: scr.querySelector(".trn-train__riders").textContent, said: window.__said.join(" "), burnt: scr.querySelectorAll(".trn-log--burnt").length, logs: scr.querySelectorAll(".trn-log").length,
        party: scr.querySelector(".party-pal__star").textContent };
    });
    assert.ok(r.at.every(Boolean), `${lv.id}: every train stops ON its own end, not beside it: ${r.at}`);
    assert.equal(r.burnt, r.logs, `${lv.id}: the short way burns every log`);
    assert.ok(/golden ticket/.test(r.said) && r.party.includes("🎫"), `${lv.id}: there on the first ▶ is a golden ticket: ${r.said} | ${r.party}`);
    if (lv.stops) {
      for (const k of TL.STOP_KINDS.slice(0, lv.stops)) {
        assert.ok(r.riders.includes(k.pic), `${lv.id}: the ${k.many} rode the train`);
        assert.ok(r.said.includes(k.many + " hop on!"), `${lv.id}: the ${k.many} are counted on: ${r.said}`);
      }
    }
  }
  // the tickets are KEPT: each level's door wears one and the Train Yard counts them
  assert.equal(Object.keys(await page.evaluate(() => window.__TOWN.save().gold)).length, TL.LEVELS.length, "a ticket for every level won in one go");
  await go("#town-train", "#screen-town-train");
  const home = await page.evaluate(() => ({ banner: document.querySelector("#screen-town-train .town-banner").textContent,
    doors: [...document.querySelectorAll("#screen-town-train .town-door--level")].map((d) => d.dataset.level + ":" + d.querySelector(".town-door__sub").textContent) }));
  assert.equal(home.banner, "🎫 " + TL.LEVELS.length + " / " + TL.LEVELS.length, "the Train Yard counts the tickets");
  assert.equal(home.doors.length, TL.LEVELS.length, "a door for every level");
  for (const d of home.doors) assert.ok(d.includes("🎫"), "a ticket on the door of every level won in one go: " + d);
  // 🎫 a GOLDEN TICKET is arriving on the FIRST ▶: a level won after a run
  // that didn't get there wins its ⭐ and no ticket
  await page.evaluate(() => window.__TOWN.reset());
  await page.evaluate(() => window.__TOWN.start("train", "zigzag", { seed: 9 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "zigzag" && !s.done; });
  await page.evaluate(() => document.querySelector("#screen-town-play .trn-go").click());
  await page.waitForFunction(() => document.querySelector("#screen-town-play [data-correct]"), null, { timeout: 6000 });
  await playOut("train/zigzag after a miss");
  assert.deepEqual(await page.evaluate(() => [window.__TOWN.save().stars["train/zigzag"], window.__TOWN.save().gold["train/zigzag"]]), [1, undefined], "a ⭐ and no ticket after a run that didn't get there");
  await go("#town-train", "#screen-town-train");
  assert.equal(await page.evaluate(() => document.querySelector("#screen-town-train .town-banner").textContent), "🎫 0 / " + TL.LEVELS.length, "no ticket to count");
  assert.ok(!(await page.evaluate(() => document.querySelector('#screen-town-train .town-door--level[data-level="zigzag"] .town-door__sub').textContent)).includes("🎫"), "and none on its door");
  assert.deepEqual(pageErrors, []);
});

test("📮 Delivery Day: every parcel's house is the ONE that matches it (pet, letter, the WORD for a picture, the NUMBER of dots), a wrong house says what it is, and the truck empties", async () => {
  const ML = require("../scripts/town-mail.js");
  // node: a street never has two houses alike, and every parcel has its house
  let x = 1;
  const rng = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  for (const kind of Object.keys(ML.POOL)) {
    for (let i = 0; i < 300; i++) {
      const st = ML.street(kind, rng);
      assert.equal(new Set(st.addr).size, ML.HOUSES, kind + ": six different houses");
      assert.equal(new Set(st.parcels).size, ML.PARCELS, kind + ": four different parcels");
      assert.ok(st.parcels.every((p) => st.addr.includes(p)), kind + ": every parcel has its house on the street");
    }
  }
  // a word's picture is never the parcel itself, and is a word he can read
  for (const [pic, w] of ML.WORDS) {
    assert.notEqual(pic, "📦", w + ": its picture must not be the parcel");
    assert.match(w, /^[a-z]{3,4}$/, w + ": three or four letters");
  }
  await spy();
  const KIND = { pets: "pet", letters: "letter", words: "word", numbers: "number" };
  for (const id of Object.keys(KIND)) {
    for (const seed of [3, 8]) {
      await page.evaluate(([l, sd]) => window.__TOWN.start("mail", l, { seed: sd }), [id, seed]);
      await page.waitForFunction((l) => { const s = window.__TOWN.state(); return s && s.level === l && !s.done; }, id);
      for (let k = 0; k < 4; k++) {
        await page.waitForFunction(() => document.querySelector("#screen-town-play .mail-parcel__tag") && document.querySelector("#screen-town-play .mail-house[data-correct]"), null, { timeout: 10000 });
        const r = await page.evaluate(() => {
          const tag = document.querySelector("#screen-town-play .mail-parcel__tag");
          const pic = tag.querySelector(".mail-pic"), letter = tag.querySelector(".mail-letter"), dots = tag.querySelectorAll(".mail-dots i");
          const right = document.querySelector("#screen-town-play .mail-house[data-correct]");
          const sign = (h) => h.querySelector(".mail-house__sign").textContent.trim();
          return { pic: pic && pic.textContent, letter: letter && letter.textContent, dots: dots.length, right: sign(right),
            rights: document.querySelectorAll("#screen-town-play .mail-house[data-correct]").length,
            pile: document.querySelectorAll("#screen-town-play .mail-pile .pic").length };
        });
        assert.equal(r.rights, 1, `${id}@${seed}: exactly one house is right`);
        assert.equal(r.pile, 3 - k, `${id}@${seed}: the truck holds ${3 - k} more after this one`);
        if (id === "pets") assert.equal(r.right, r.pic, "the pet on the parcel is the pet on the house");
        if (id === "letters") assert.equal(r.right, r.letter, "the letter on the parcel is the letter on the house");
        if (id === "words") assert.equal(r.right, ML.WORDS.find((w) => w[0] === r.pic)[1], "the house says the word for the parcel's picture");
        if (id === "numbers") assert.equal(+r.right, r.dots, "the house's number is how many dots the parcel has");
        if (k === 0) {
          // a wrong house first: it wiggles and SAYS what it is
          const w = await page.evaluate(() => {
            window.__said.length = 0;
            const h = [...document.querySelectorAll("#screen-town-play .mail-house")].find((x) => !x.dataset.correct);
            h.click();
            return { said: window.__said.join(" | "), bump: h.classList.contains("bump"), sign: h.querySelector(".mail-house__sign").textContent.trim() };
          });
          assert.ok(w.bump, `${id}: a wrong house wiggles`);
          if (id === "letters" || id === "words") assert.ok(w.said.includes("That house says " + w.sign), `${id}: a wrong house says what it says: ` + w.said);
        }
        await page.evaluate(() => document.querySelector("#screen-town-play .mail-house[data-correct]").click());
        await page.waitForTimeout(120);
      }
      await page.waitForFunction(() => document.querySelector("#screen-town-play").dataset.done === "1", null, { timeout: 4000 });
      const end = await page.evaluate(() => ({ got: document.querySelectorAll("#screen-town-play .mail-house--got").length, box: +document.querySelector("#screen-town-play .mail-parcel .pic").dataset.frame,
        homes: [...document.querySelectorAll("#screen-town-play .mail-house")].map((h) => [h.classList.contains("mail-house--got"), +h.querySelector(".pic").dataset.frame]) }));
      assert.equal(end.got, 4, `${id}: four houses have their parcels`);
      assert.equal(end.box, 1, `${id}: the last box is open and empty at the end`);
      assert.deepEqual(end.homes.map((h) => h[1]), end.homes.map((h, i) => i + (h[0] ? 6 : 0)), `${id}: six different houses, and somebody waves from every one that got its parcel (and from no other)`);
    }
  }
  // Two seeds deal only some of the words, so a word drawn with the WRONG picture
  // would hide in the rest. Deal the first parcel on seed after seed until every
  // word has been on a parcel, and check each one's picture against its house.
  const seen = new Map();
  for (let sd = 1; sd <= 80 && seen.size < ML.WORDS.length; sd++) {
    await page.evaluate((x) => window.__TOWN.start("mail", "words", { seed: x }), sd);
    await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "words" && !s.done; });
    const r = await page.evaluate(() => {
      const pic = document.querySelector("#screen-town-play .mail-parcel__tag .mail-pic");
      const right = document.querySelector("#screen-town-play .mail-house[data-correct]");
      return { pic: pic && pic.textContent, word: right && right.dataset.addr };
    });
    if (r.word) seen.set(r.word, r.pic);
  }
  assert.equal(seen.size, ML.WORDS.length, "every word must be dealt on a parcel at least once (saw " + [...seen.keys()].join(",") + ")");
  for (const [w, shown] of seen) assert.equal(shown, ML.WORDS.find((x) => x[1] === w)[0], `the parcel for "${w}" must show ${w}'s own picture, not ${shown}`);
  assert.deepEqual(pageErrors, []);
});

test("🌱 Josh's Garden: the garden GROWS with everything he finishes, a flower takes dig, seed, two waters and the sun in order, the carrots match the sign, only red apples are picked, and each butterfly finds its own flower", async () => {
  await spy();
  // The garden counts what he has finished anywhere: Josh's games (never
  // 华丽's) and the New Worlds levels, read through their owners.
  await page.evaluate(() => {
    window.__TOWN.reset();
    for (const k of Object.keys(localStorage)) if (k.indexOf("josh-won-") === 0) localStorage.removeItem(k);
    window.JoshProgress.markWon("count-feed");
    window.JoshProgress.markWon("number-builder");
    window.JoshProgress.markWon("hl-tile-pair"); // her world: never a flower in his garden
    window.JoshProgress.markWon("zz-a-game-that-is-gone"); // a stale id: not a game of his
  });
  const garden = async () => {
    await go("#town-garden", "#screen-town-garden");
    return page.evaluate(() => {
      const p = document.querySelector("#screen-town-garden .town-banner .gar-plot");
      return p && { label: p.getAttribute("aria-label"), flowers: [...p.textContent].filter((c) => /\p{Extended_Pictographic}/u.test(c) && c !== "🌱").length };
    });
  };
  let g = await garden();
  assert.ok(g, "the garden's home shows his garden above the jobs");
  assert.equal(g.label, "Josh's garden has 2 flowers", "two of his games beaten (her world's, and a stale id, never count)");
  assert.equal(g.flowers, 2, "and it draws two flowers");
  // a real bed: his flowers first, a sprout in every place the next will stand, whole rows of ten, on real soil
  for (const [n, row] of [[0, 10], [2, 10], [10, 20], [13, 20], [30, 30]]) {
    const bed = await page.evaluate((k) => {
      window.__TOWN.reset(); for (const x of Object.keys(localStorage)) if (x.indexOf("josh-won-") === 0) localStorage.removeItem(x);
      window.JoshGames.filter((d) => !d.hl).slice(0, k).forEach((d) => window.JoshProgress.markWon(d.id));
      location.hash = "#town-home"; return new Promise((ok) => setTimeout(() => { location.hash = "#town-garden"; setTimeout(() => {
        const p = document.querySelector("#screen-town-garden .gar-plot"), all = [...p.querySelectorAll(":scope > span:not(.cover)")];
        ok({ kinds: all.map((e) => (e.classList.contains("gar-plot__next") ? "." : "F")).join(""), soil: !!p.querySelector(".cover--gg-patch"), wide: p.scrollWidth <= p.clientWidth + 1 });
      }, 120); }, 60));
    }, n);
    assert.equal(bed.kinds, "F".repeat(n) + ".".repeat(row - n), n + " flowers in a bed of " + row);
    assert.ok(bed.soil && bed.wide, "on soil, and inside its frame");
  }
  await page.evaluate(() => { window.__TOWN.reset(); for (const x of Object.keys(localStorage)) if (x.indexOf("josh-won-") === 0) localStorage.removeItem(x); ["count-feed", "number-builder"].forEach((x) => window.JoshProgress.markWon(x)); });

  // 1. Plant Flowers: the tools work only in their order, water is counted.
  await page.evaluate(() => window.__TOWN.start("garden", "plant", { seed: 5 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "plant" && !s.done; });
  const tool = (label) => page.evaluate((l) => { const b = document.querySelector('#screen-town-play .gar-tool[aria-label="' + l + '"]'); window.__said.length = 0; b.classList.remove("bump"); b.click(); return { said: window.__said.slice(), bump: b.classList.contains("bump"), right: !!b.dataset.correct }; }, label);
  const out = await tool("Water");
  assert.ok(out.bump && out.said.join(" ").includes("Not yet!"), "watering before digging wiggles and says what comes first: " + out.said);
  const grown = [await page.evaluate(() => +document.querySelector("#screen-town-play .gar-bed .pic").dataset.frame)];
  for (const [step, said] of [["Dig", null], ["Seed", null], ["Water", "One!"], ["Water", "Two!"]]) {
    await page.waitForTimeout(150);
    const r = await tool(step);
    assert.ok(!r.bump, step + " is the right tool now");
    grown.push(await page.evaluate(() => +document.querySelector("#screen-town-play .gar-bed .pic").dataset.frame));
    if (said) assert.ok(r.said.includes(said), step + " is counted: " + r.said);
  }
  await page.waitForTimeout(150);
  assert.ok(!(await tool("Sun")).bump, "then the sun");
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.querySelectorAll("#screen-town-play .gar-bed--bloom").length), 1, "the sun makes the first bed bloom");
  await playOut("garden/plant");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#screen-town-play .gar-bed--bloom").length), 3, "three flowers bloom");
  assert.deepEqual(grown, [0, 1, 2, 3, 3], "bare soil, a hole, a seed in it, a wet sprout");
  assert.ok((await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .gar-bed .pic")].map((p) => +p.dataset.frame))).every((f) => f >= 5), "and every bed shows a flower");

  // 2. Pull Carrots: exactly as many as the sign says.
  for (const seed of [1, 2, 3, 4]) {
    await page.evaluate((s) => window.__TOWN.start("garden", "carrots", { seed: s }), seed);
    await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "carrots" && !s.done; });
    const want = +(await page.evaluate(() => document.querySelector("#screen-town-play .gar-sign b").textContent));
    assert.ok(want >= 3 && want <= 5, "the sign asks for three to five carrots");
    await playOut("garden/carrots");
    const got = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .gar-in .pic")].filter((p) => p.dataset.pic === "carrot" && p.dataset.frame === "2").length);
    assert.equal(got, want, `the basket holds exactly the ${want} carrots the sign asked for`);
    const holes = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .gar-top--pulled .pic")].map((p) => p.dataset.frame));
    assert.deepEqual(holes, Array(want).fill("1"), "and each one left a hole where it grew");
  }

  // 3. Pick Apples: a green apple wiggles and stays; every red one is picked.
  for (const seed of [1, 2, 3]) {
    await page.evaluate((s) => window.__TOWN.start("garden", "apples", { seed: s }), seed);
    await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "apples" && !s.done; });
    const a = await page.evaluate(() => {
      const all = [...document.querySelectorAll("#screen-town-play .gar-apple")];
      const green = all.find((b) => b.dataset.kind === "green");
      window.__said.length = 0;
      green.click();
      return { red: all.filter((b) => b.dataset.kind === "red").length, greenFlag: all.some((b) => b.dataset.kind === "green" && b.dataset.correct), bump: green.classList.contains("bump"), said: window.__said.join(" "), stays: !green.disabled,
        pics: all.map((b) => [b.dataset.kind, +b.querySelector(".pic").dataset.frame]) };
    });
    assert.ok(!a.greenFlag, "a green apple is never the thing to tap");
    assert.ok(a.bump && a.stays && /green/.test(a.said), "a green apple wiggles, stays on the tree and says it is green: " + a.said);
    assert.ok(a.pics.every(([kind, f]) => f === (kind === "red" ? 0 : 1)), "a red apple is the red picture, a green one the green (which wears a big leaf, so they differ by more than colour)");
    await playOut("garden/apples");
    const got = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .gar-in .pic")].filter((p) => p.dataset.pic === "apple" && p.dataset.frame === "0").length);
    assert.equal(got, a.red, "the basket holds every red apple and no green one");
  }

  // 4. Butterflies: each lands on the flower of its OWN colour.
  for (const seed of [1, 2]) {
    await page.evaluate((s) => window.__TOWN.start("garden", "butterflies", { seed: s }), seed);
    await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "butterflies" && !s.done; });
    for (let k = 0; k < 3; k++) {
      const r = await page.evaluate(() => {
        const fly = document.querySelector("#screen-town-play .gar-fly");
        const right = document.querySelector("#screen-town-play .gar-flower[data-correct]");
        const f = (x) => +x.querySelector(".pic").dataset.frame;
        return { fly: fly.getAttribute("aria-label"), wings: Math.floor(f(fly) / 2), dot: f(fly.querySelector(".gar-fly__dot")), right: right.getAttribute("aria-label"), pic: f(right) };
      });
      assert.equal(r.fly.replace("butterfly", "flower"), r.right, "the butterfly's colour is its flower's colour");
      assert.ok(r.fly.includes(["red", "yellow", "pink"][r.wings]), "its wings are the colour it is called: " + r.fly);
      assert.equal(r.dot, r.pic, "and it is thinking of that very flower, so the match reads without the colour");
      await page.evaluate(() => document.querySelector("#screen-town-play .gar-flower[data-correct]").click());
      await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => document.querySelector("#screen-town-play").dataset.done === "1", null, { timeout: 4000 });
  }

  // The garden grew: each job finished is one more flower.
  g = await garden();
  assert.equal(g.label, "Josh's garden has 6 flowers", "two games and four garden jobs");
  assert.equal(g.flowers, 6);
  assert.deepEqual(pageErrors, []);
});

test("🧩 Shape Builder: every picture is built from its OWN parts in order, the tray always holds exactly ONE piece that fits (proven in node), a wrong piece names itself, and the finished picture comes alive", async () => {
  const SL = require("../scripts/town-shapes.js");
  // node: every tray holds the right kind once and two OTHER kinds
  let x = 9;
  const rng = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  for (const pic of SL.PICS) {
    assert.ok(pic.parts.length >= 3, pic.id + ": a picture has three or more parts");
    for (const p of pic.parts) {
      assert.ok(SL.KINDS.includes(p.k), pic.id + ": every part is a shape he knows");
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 200 && p.y + p.h <= 200, pic.id + ": every part sits on the page");
      // A part LOOKS like what it is called: a square or circle is even, a
      // rectangle is clearly long — or the square in the tray would also fit.
      const long = Math.max(p.w, p.h) / Math.min(p.w, p.h);
      if (p.k === "rectangle") assert.ok(long >= 1.4, `${pic.id}: a rectangle ${p.w}x${p.h} must be clearly longer one way (it reads as a square)`);
      else if (p.k !== "triangle") assert.ok(long <= 1.15, `${pic.id}: a ${p.k} ${p.w}x${p.h} must be even`);
      for (let i = 0; i < 50; i++) {
        const t = SL.tray(p.k, rng);
        assert.equal(t.length, 3, "three pieces in the tray");
        assert.equal(new Set(t).size, 3, "three DIFFERENT shapes");
        assert.equal(t.filter((k) => k === p.k).length, 1, "exactly one piece fits");
      }
    }
  }
  await spy();
  const TAG = { circle: "ellipse", triangle: "polygon", square: "rect", rectangle: "rect" };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  assert.equal(new Set(SL.PICS.map((p) => p.room)).size, SL.PICS.length, "every picture stands in a place of its own");
  for (const pic of SL.PICS) {
    await page.evaluate((id) => window.__TOWN.start("shapes", id, { seed: 4 }), pic.id);
    await page.waitForFunction((id) => { const s = window.__TOWN.state(); return s && s.level === id && !s.done; }, pic.id);
    await page.waitForFunction(() => document.querySelector("#screen-town-play .shp-board > .backdrop"));
    const back = await page.evaluate(() => { const b = document.querySelector("#screen-town-play .shp-board"), i = b.querySelector(":scope > .backdrop"), r = i.getBoundingClientRect(), q = b.getBoundingClientRect();
      return { on: window.JoshToys.sheetOf(i.src), fills: r.width >= b.clientWidth - 1 && r.height >= b.clientHeight - 1, under: i === b.firstElementChild, square: Math.abs(q.width - q.height) < 2, taps: getComputedStyle(i).pointerEvents }; });
    assert.deepEqual(back, { on: pic.room, fills: true, under: true, square: true, taps: "none" }, pic.id + ": it is built where it belongs");
    for (let k = 0; k < pic.parts.length; k++) {
      const r = await page.evaluate(() => {
        const now = document.querySelector("#screen-town-play .shp-board .shp-now");
        const right = [...document.querySelectorAll("#screen-town-play .shp-piece[data-correct]")];
        const s = right[0] && right[0].querySelector(".pic");
        const box = (e) => { const r = e.getBBox(); return r.height > r.width * 1.15 ? "tall" : r.width > r.height * 1.15 ? "wide" : "even"; };
        return { now: now && now.tagName, nowBox: now && box(now), rights: right.length, kind: right[0] && right[0].dataset.kind, frame: s && s.dataset.pic + ":" + s.dataset.frame,
          frames: [...document.querySelectorAll("#screen-town-play .shp-piece .pic")].map((e) => +e.dataset.frame),
          hidden: now && [...document.querySelectorAll("#screen-town-play .shp-part--in")].some((e) => Number(getComputedStyle(e).zIndex) >= Number(getComputedStyle(now.closest(".shp-lines")).zIndex)),
          up: [...document.querySelectorAll("#screen-town-play .shp-part")].map((e) => getComputedStyle(e).visibility === "visible"),
          card: getComputedStyle(document.querySelector("#screen-town-play .shp-piece")).backgroundColor,
          pieces: [...document.querySelectorAll("#screen-town-play .shp-piece")].map((b) => b.dataset.kind) };
      });
      const want = pic.parts[k];
      const seen = contrast(rgb(want.fill), r.card.match(/[\d.]+/g).slice(0, 3).map(Number));
      assert.ok(seen >= 1.4, `${pic.id} step ${k}: the piece can be seen on its card (${want.fill} on ${r.card}: ${seen.toFixed(2)}; the rocket's white wings were on white)`);
      assert.equal(r.rights, 1, `${pic.id} step ${k}: exactly one piece is right`);
      assert.equal(r.kind, want.k, `${pic.id} step ${k}: the right piece is the part that glows`);
      assert.equal(r.now, TAG[want.k], `${pic.id} step ${k}: the glowing slot is drawn as that shape`);
      assert.equal(r.frame, "shp-tray:" + SL.pieceFrame(want.k, want), `${pic.id} step ${k}: and the piece's picture is that shape, in the part's own colour`);
      if (want.k === "rectangle") assert.equal(Math.floor(r.frame.split(":")[1] / SL.COLOURS.length), r.nowBox === "tall" ? 4 : 3, `${pic.id} step ${k}: a rectangle piece stands the way its slot does`);
      assert.equal(new Set(r.frames.map((f) => f % SL.COLOURS.length)).size, 1, `${pic.id} step ${k}: every piece wears the same colour, so only its SHAPE tells it apart`);
      assert.deepEqual(r.up, pic.parts.map((p, i) => i < k).concat(false), `${pic.id} step ${k}: exactly the blocks he has placed are up`);
      assert.equal(r.hidden, false, `${pic.id} step ${k}: the glowing outline is drawn over the blocks already there (a door is ON its wall)`);
      assert.equal(new Set(r.pieces).size, 3, `${pic.id} step ${k}: three different pieces`);
      if (k === 0) {
        const w = await page.evaluate(() => {
          window.__said.length = 0;
          const b = document.querySelector("#screen-town-play .shp-piece:not([data-correct])");
          b.click();
          return { kind: b.dataset.kind, said: window.__said.join(" "), bump: b.classList.contains("bump") };
        });
        assert.ok(w.bump && w.said.includes("That's a " + w.kind), `${pic.id}: a wrong piece wiggles and names itself: ` + w.said);
      }
      await page.evaluate(() => document.querySelector("#screen-town-play .shp-piece[data-correct]").click());
      await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => document.querySelector("#screen-town-play").dataset.done === "1", null, { timeout: 4000 });
    const end = await page.evaluate(() => {
      const b = document.querySelector("#screen-town-play .shp-board");
      return { cls: b.className, dashed: b.querySelectorAll("[stroke-dasharray]").length, up: [...b.querySelectorAll(".shp-part")].map((e) => getComputedStyle(e).visibility === "visible"),
        frames: [...b.querySelectorAll(".shp-part .pic")].map((e) => e.dataset.pic + ":" + e.dataset.frame) };
    });
    assert.equal(end.dashed, 0, pic.id + ": every part is filled in");
    assert.ok(end.up.every(Boolean), pic.id + ": every block is up, and the finished picture over them");
    assert.deepEqual(end.frames, pic.parts.concat(0).map((p, i) => "shp-" + pic.id + ":" + i), pic.id + ": each block is its own picture, and the last is the whole thing");
    assert.ok(end.cls.includes("shp-alive--" + pic.alive), pic.id + ": the finished picture comes alive");
  }
  assert.deepEqual(pageErrors, []);
});

test("🎸 Band Room: the card asks a real song (every row has a quiet beat, proven in node), the squares to light are exactly the card's, a quiet beat says so, ▶ plays each lit square, Copy Me follows the band's own order, and Your Song is free", async () => {
  const BL = require("../scripts/town-band.js");
  let x = 11;
  const rng = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  for (let i = 0; i < 400; i++) {
    for (const row of BL.pattern(3, rng)) {
      assert.equal(row.length, BL.BEATS, "a row has a square per beat");
      assert.equal(row.filter(Boolean).length, BL.BEATS - 1, "a row plays on all but ONE beat: never empty, never all");
    }
  }
  await spy();
  for (const [lv, rows] of [["drum", 1], ["two", 2]]) {
    await page.evaluate((id) => window.__TOWN.start("band", id, { seed: 7 }), lv);
    await page.waitForFunction((id) => { const s = window.__TOWN.state(); return s && s.level === id && !s.done; }, lv);
    const r = await page.evaluate((B) => {
      const scr = document.querySelector("#screen-town-play");
      const dots = [...scr.querySelectorAll(".band-card__dot")].map((d) => d.classList.contains("band-card__dot--on"));
      const cells = [...scr.querySelectorAll(".band-cell")];
      const right = cells.map((c) => c.hasAttribute("data-correct"));
      const pics = cells.map((c) => +c.querySelector(".pic").dataset.frame);
      return { dots, right, pics, n: cells.length, B };
    }, BL.BEATS);
    assert.equal(r.n, rows * BL.BEATS, lv + ": a square per animal per beat");
    assert.equal(r.dots.length, r.n, lv + ": the card has a dot per square");
    // the card is the song as it will LOOK: the row's own animal playing on every beat, an empty square where it is quiet
    const small = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .band-card__dot")].map((d) => { const p = d.querySelector(".pic"); return p ? +p.dataset.frame : null; }));
    assert.deepEqual(small, r.dots.map((on, i) => (on ? Math.floor(i / BL.BEATS) * 2 + 1 : null)), lv + ": who plays, and when");
    // every square wears its own animal, so a row needs no label
    r.pics.forEach((p, i) => assert.equal(p, Math.floor(i / BL.BEATS) * 2, lv + ": square " + i + " wears its row's animal, waiting"));
    // the squares to light are EXACTLY the card's lit dots, in any order
    assert.deepEqual(r.right, r.dots, lv + ": the right squares are the card's lit dots, and only those");
    // a quiet beat is never lit; it wiggles and says so
    const quiet = r.dots.indexOf(false);
    const w = await page.evaluate((q) => {
      window.__said.length = 0;
      const b = document.querySelectorAll("#screen-town-play .band-cell")[q];
      b.click();
      return { bump: b.classList.contains("bump"), on: b.classList.contains("band-cell--on"), said: window.__said.join(" ") };
    }, quiet);
    assert.ok(w.bump && !w.on && /quiet/.test(w.said), lv + ": a quiet beat wiggles, stays dark and says so: " + w.said);
    // ▶ before the song is lit says what to do
    const early = await page.evaluate(() => {
      window.__said.length = 0;
      document.querySelector("#screen-town-play .band-play").click();
      return window.__said.join(" ");
    });
    assert.match(early, /Light up the song/, lv + ": ▶ too early says what to do");
    // light the card, square by square, by the contract
    for (let k = 0; k < 12; k++) {
      const more = await page.evaluate(() => { const e = document.querySelector("#screen-town-play .band-cell[data-correct]"); if (!e) return false; e.click(); return true; });
      if (!more) break;
      await page.waitForTimeout(140);
    }
    const lit = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .band-cell")].map((c) => c.classList.contains("band-cell--on")));
    assert.deepEqual(lit, r.dots, lv + ": the lit squares are exactly the card");
    const playing = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .band-cell .pic")].map((e) => e.dataset.frame % 2 === 1));
    assert.deepEqual(playing, r.dots, lv + ": and the animal in a lit square is PLAYING");
    await page.waitForFunction(() => [...document.querySelectorAll("#screen-town-play .band-star .pic")].every((e) => e.dataset.frame % 2 === 0)); // the last note he lit has rung out
    // ▶ plays the song: every lit square pops (seen with the sound off), every quiet one does not
    await page.evaluate(() => {
      window.__pops = new Set();
      const cells = [...document.querySelectorAll("#screen-town-play .band-cell")];
      window.__popObs = new MutationObserver((ms) => {
        cells.forEach((c, i) => { if (c.classList.contains("pop")) window.__pops.add(i); });
        for (const m of ms) if (m.target.closest(".band-star") && m.target.dataset.frame % 2 === 1) window.__notes[m.target.dataset.frame >> 1] += 1;
      });
      cells.forEach((c) => window.__popObs.observe(c, { attributes: true, attributeFilter: ["class"] }));
      const stars = [...document.querySelectorAll("#screen-town-play .band-star .pic")];
      window.__notes = stars.map(() => 0);
      stars.forEach((s) => window.__popObs.observe(s, { attributes: true, attributeFilter: ["data-frame"] }));
      document.querySelector("#screen-town-play .band-play[data-correct]").click();
    });
    await page.waitForFunction(() => document.querySelector("#screen-town-play").dataset.done === "1", null, { timeout: 5000 });
    const pops = await page.evaluate(() => { window.__popObs.disconnect(); return [...window.__pops].sort((a, b) => a - b); });
    assert.deepEqual(pops, r.dots.map((on, i) => (on ? i : -1)).filter((i) => i >= 0), lv + ": ▶ plays every lit square, and only those");
    const notes = await page.evaluate(() => window.__notes);
    assert.deepEqual(notes, Array(rows).fill(BL.BEATS - 1), lv + ": each animal on the stage plays once for every beat it has");
    await page.waitForFunction(() => [...document.querySelectorAll("#screen-town-play .band-star .pic")].every((e) => e.dataset.frame % 2 === 0), null, { timeout: 3000 });
  }
  // Copy Me: the band shows its order first; the right animal follows that order
  await page.evaluate(() => {
    window.__lit = [];
    // classList.remove() of an absent class still writes the attribute, so one note
    // can show up as two records: count a note once (the band never repeats one in a row)
    window.__litObs = new MutationObserver((ms) => ms.forEach((m) => { const t = m.target; if (t.classList.contains("band-animal--lit") && !(m.oldValue || "").includes("band-animal--lit") && window.__lit[window.__lit.length - 1] !== t.dataset.id) window.__lit.push(t.dataset.id); }));
    window.__litObs.observe(document.querySelector("#screen-town-play"), { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ["class"] });
    window.__TOWN.start("band", "echo", { seed: 5 });
  });
  await page.waitForFunction(() => document.querySelector("#screen-town-play .band-animal"));
  const watch = await page.evaluate(() => {
    window.__said.length = 0;
    const b = document.querySelector("#screen-town-play .band-animal");
    b.click();
    return window.__said.join(" ");
  });
  assert.match(watch, /Watch the band first/, "a tap while the band plays first says watch: " + watch);
  await page.waitForFunction(() => document.querySelector("#screen-town-play .band-animal[data-correct]"), null, { timeout: 5000 });
  const order = await page.evaluate(() => window.__lit.slice());
  assert.equal(order.length, 3, "the band plays three notes: " + order.join(","));
  for (let k = 0; k < 3; k++) {
    const r = await page.evaluate(() => {
      const right = [...document.querySelectorAll("#screen-town-play .band-animal[data-correct]")];
      return { n: right.length, id: right[0] && right[0].dataset.id };
    });
    assert.equal(r.n, 1, "one animal is next");
    assert.equal(r.id, order[k], "step " + k + ": the next animal is the band's note " + (k + 1));
    if (k === 0) {
      const w = await page.evaluate(() => {
        window.__said.length = 0;
        const b = document.querySelector("#screen-town-play .band-animal:not([data-correct])");
        b.click();
        return { bump: b.classList.contains("bump"), said: window.__said.join(" ") };
      });
      assert.ok(w.bump && /Not that one/.test(w.said), "a wrong animal wiggles and says so: " + w.said);
    }
    await page.evaluate(() => document.querySelector("#screen-town-play .band-animal[data-correct]").click());
    await page.waitForTimeout(150);
  }
  await page.waitForFunction(() => document.querySelector("#screen-town-play").dataset.done === "1", null, { timeout: 4000 });
  await page.evaluate(() => window.__litObs.disconnect());
  // Your Song: any square, on or off, is a move; ▶ waits for four
  await page.evaluate(() => window.__TOWN.start("band", "song", { seed: 3 }));
  await page.waitForFunction(() => { const s = window.__TOWN.state(); return s && s.level === "song" && !s.done; });
  const free = await page.evaluate(() => [...document.querySelectorAll("#screen-town-play .band-cell")].every((c) => c.dataset.free === "1"));
  assert.ok(free, "Your Song: every square is free (a move, never a wrong tap)");
  const s1 = await page.evaluate(() => {
    window.__said.length = 0;
    const cells = [...document.querySelectorAll("#screen-town-play .band-cell")];
    cells[4].click(); cells[4].click(); // on, then off again
    const off = !cells[4].classList.contains("band-cell--on");
    cells[0].click(); cells[2].click(); cells[6].click();
    document.querySelector("#screen-town-play .band-play").click();
    return { off, said: window.__said.join(" ") };
  });
  assert.ok(s1.off, "Your Song: a lit square turns off again");
  assert.match(s1.said, /Light up 1 more/, "▶ with three squares asks for ONE more: " + s1.said);
  await playOut("Your Song");
  assert.deepEqual(pageErrors, []);
});

test("⚙️ Marble Run: every level is SOLVABLE (proven in node), a piece that would roll the marble off the board or miss the bucket is never placed, the right pieces are exactly the ones that keep the bucket in reach, and the marble lands IN the bucket", async () => {
  const ML = require("../scripts/town-marble.js");
  for (const lv of ML.LEVELS) {
    assert.ok(lv.s >= 0 && lv.s < lv.cols && lv.t >= 0 && lv.t < lv.cols, lv.id + ": the marble and the bucket are on the board");
    assert.ok(ML.solvable(lv), lv.id + ": the level can be finished");
    // the ok rule is exactly "a path from here still exists": brute force every piece sequence
    const paths = (p, i) => (i === lv.gaps ? (p === lv.t ? 1 : 0) : ML.MOVES.reduce((n, m) => n + (ML.offered(lv, p, m.d) ? paths(p + m.d, i + 1) : 0), 0));
    for (let i = 0; i < lv.gaps; i++) for (let p = 0; p < lv.cols; p++) for (const m of ML.MOVES) {
      const real = ML.offered(lv, p, m.d) && paths(p + m.d, i + 1) > 0;
      assert.equal(ML.ok(lv, p, i, m.d), real, `${lv.id}: gap ${i}, marble at ${p}, ${m.id} — ok() must equal "a path still exists"`);
    }
  }
  await spy();
  const at = () => page.evaluate(() => {
    const cells = [...document.querySelectorAll("#screen-town-play .mrb-cell")];
    const i = cells.findIndex((c) => c.querySelector(".mrb-marble"));
    const now = cells.findIndex((c) => c.classList.contains("mrb-cell--now"));
    const right = [...document.querySelectorAll("#screen-town-play .mrb-piece")].filter((b) => b.hasAttribute("data-correct")).map((b) => b.dataset.move);
    const off = [...document.querySelectorAll("#screen-town-play .mrb-piece")].filter((b) => b.getAttribute("aria-disabled") === "true").map((b) => b.dataset.move);
    return { i, now, right, off };
  });
  for (const lv of ML.LEVELS) {
    await page.evaluate((id) => window.__TOWN.start("marble", id, { seed: 2 }), lv.id);
    await page.waitForFunction((id) => { const s = window.__TOWN.state(); return s && s.level === id && !s.done; }, lv.id);
    let p = lv.s;
    for (let g = 0; g < lv.gaps; g++) {
      await page.waitForFunction(() => document.querySelector("#screen-town-play .mrb-piece[data-correct]"), null, { timeout: 3000 });
      const r = await at();
      assert.equal(r.i, g * lv.cols + p, `${lv.id} gap ${g}: the marble sits at column ${p}`);
      assert.equal(r.now, (g + 1) * lv.cols + p, `${lv.id} gap ${g}: the glowing gap is right under the marble`);
      assert.deepEqual(r.right.sort(), ML.MOVES.filter((m) => ML.ok(lv, p, g, m.d)).map((m) => m.id).sort(), `${lv.id} gap ${g}: the right pieces are exactly the ones that keep the bucket in reach`);
      assert.deepEqual(r.off.sort(), ML.MOVES.filter((m) => !ML.offered(lv, p, m.d)).map((m) => m.id).sort(), `${lv.id} gap ${g}: a piece off the board is greyed`);
      // every WRONG piece is refused with a word, and nothing moves
      for (const m of ML.MOVES.filter((mm) => !ML.ok(lv, p, g, mm.d))) {
        const w = await page.evaluate((id) => {
          window.__said.length = 0;
          const b = document.querySelector(`#screen-town-play .mrb-piece[data-move="${id}"]`);
          b.click();
          return { said: window.__said.join(" "), placed: document.querySelectorAll("#screen-town-play .mrb-cell--placed").length };
        }, m.id);
        assert.equal(w.placed, g, `${lv.id} gap ${g}: a wrong ${m.id} is never placed`);
        assert.match(w.said, ML.offered(lv, p, m.d) ? /miss the bucket/ : /off the board/, `${lv.id} gap ${g}: a wrong ${m.id} says why: ${w.said}`);
        await page.waitForTimeout(60);
      }
      const pick = await page.evaluate(() => { const b = document.querySelector("#screen-town-play .mrb-piece[data-correct]"); b.click(); return b.dataset.move; });
      p += ML.MOVES.find((m) => m.id === pick).d;
      await page.waitForTimeout(150);
    }
    await page.waitForFunction(() => document.querySelector("#screen-town-play").dataset.done === "1", null, { timeout: 4000 });
    const end = await page.evaluate(() => {
      const m = document.querySelector("#screen-town-play .mrb-marble");
      // where it is DRAWN, not which element holds it: it shipped as the bucket's
      // sibling in a second grid row, so it sat BELOW the bucket while a DOM
      // check said "in"
      const b = m.parentNode.querySelector(".mrb-bucket");
      const r = m.getBoundingClientRect(), q = b ? b.getBoundingClientRect() : null;
      return { bucket: +b.querySelector(".pic").dataset.frame, gone: getComputedStyle(m).visibility === "hidden", geo: q && { mx: (r.left + r.right) / 2, my: (r.top + r.bottom) / 2, l: q.left, rt: q.right, t: q.top, h: q.height }, placed: document.querySelectorAll("#screen-town-play .mrb-cell--placed").length };
    });
    assert.equal(p, lv.t, lv.id + ": the path ends over the bucket");
    const g = end.geo;
    assert.ok(g && g.mx > g.l && g.mx < g.rt && g.my > g.t - 10 && g.my < g.t + g.h / 2,
      `${lv.id}: the marble is drawn IN the bucket's mouth (marble centre ${g && Math.round(g.mx)},${g && Math.round(g.my)}; bucket x ${g && Math.round(g.l)}-${g && Math.round(g.rt)}, top ${g && Math.round(g.t)}, height ${g && Math.round(g.h)})`);
    assert.ok(end.bucket === 5 && end.gone, lv.id + ": and now the bucket's own picture holds it, so there is one marble, not two");
    assert.equal(end.placed, lv.gaps, lv.id + ": every gap has its piece");
  }
  assert.deepEqual(pageErrors, []);
});
