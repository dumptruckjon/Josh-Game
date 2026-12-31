// End-to-end tests (Chromium): a GENERIC harness that actually plays EVERY
// registered game via the shared test contract, so adding a game automatically
// gets it exercised. A win game is driven by tapping whatever carries
// data-correct="1" until screen.dataset.won==="1"; a toy is tapped and asserted
// to respond. The final test asserts there were no uncaught page errors.
//
// Set JOSH_BASE_URL to run against the LIVE deployed site (CI verify-live).

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser, BOARD_MIDTURN, fastRounds, rewriteServed } = require("./helpers");

let server, browser, context, page, baseURL;
const pageErrors = [];

before(async () => {
  ({ server, baseURL } = await startServer());
  browser = await launchBrowser();
  context = await browser.newContext();
  await fastRounds(context); // the shared page plays hundreds of rounds; what a round's beat DOES is tested on a real clock below
  // Stub WebAudio to model iOS Safari FAITHFULLY: the context starts "suspended",
  // resume() is ASYNC, and currentTime only advances once running. This is what
  // makes the real iPhone/iPad bug reproducible — a note scheduled before resume
  // resolves is played in the past and is silent. We record any note that starts
  // while still suspended so the test below can fail on that exact regression.
  await context.addInitScript(() => {
    window.__notes = 0;
    window.__startedWhileSuspended = 0;
    let now = 0;
    function Stub() {
      this.state = "suspended";
      this.destination = {};
      Object.defineProperty(this, "currentTime", { get: () => (this.state === "running" ? now : 0) });
    }
    Stub.prototype.resume = function () {
      const self = this;
      return new Promise((res) => setTimeout(() => { self.state = "running"; now = 5; res(); }, 5));
    };
    // The stub must model iOS Safari FAITHFULLY, and that includes the parts of
    // the API it has had since 2013. The first version gave GainNode only
    // setValueAtTime + exponentialRampToValueAtTime, so the moment the shared
    // envelope used linearRampToValueAtTime for a click-free tail, every note
    // in the app threw inside tone()'s try/catch and went SILENT — two shipped
    // tests timed out and it read exactly like a product bug. Suspect the
    // fixture: a stub less capable than every real browser invents failures.
    //   It also records the GRAPH (what each node connects to), so a test can
    // prove voices route through the master bus instead of the speaker.
    window.__graph = { toDestination: 0, comp: 0, filters: 0 };
    function param() {
      return {
        value: 0,
        setValueAtTime() { return this; },
        exponentialRampToValueAtTime() { return this; },
        linearRampToValueAtTime() { return this; },
        setTargetAtTime() { return this; },
        cancelScheduledValues() { return this; },
      };
    }
    function node(self, extra) {
      return Object.assign({
        context: self,
        connect(dest) { if (dest === self.destination) window.__graph.toDestination++; return dest; },
        disconnect() {},
      }, extra || {});
    }
    Stub.prototype.createOscillator = function () {
      const self = this;
      return node(self, {
        frequency: param(), detune: param(), type: "", onended: null,
        stop() {},
        start() { if (self.state !== "running") window.__startedWhileSuspended++; window.__notes++; },
      });
    };
    Stub.prototype.createGain = function () { return node(this, { gain: param() }); };
    Stub.prototype.createBiquadFilter = function () {
      window.__graph.filters++;
      return node(this, { type: "lowpass", frequency: param(), Q: param(), gain: param() });
    };
    Stub.prototype.createDynamicsCompressor = function () {
      window.__graph.comp++;
      return node(this, { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
    };
    window.AudioContext = Stub;
    window.webkitAudioContext = Stub;
  });
  page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto(baseURL, { waitUntil: "load" });
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((r) => server.close(r));
});

async function gameIds() {
  return page.evaluate(() => (window.JoshGames || []).map((g) => g.id));
}

// Every element that carries [hidden] and still has a box — the whole document,
// because an element under a hidden ancestor has none, so this only ever names
// a class whose `display` beat [hidden] (see site.test.js's [hidden] guardrail).
async function shownHidden(pg) {
  return (pg || page).evaluate(() => [...document.querySelectorAll("[hidden]")]
    .filter((n) => n.getClientRects().length)
    .map((n) => n.tagName.toLowerCase() + (n.getAttribute("class") ? "." + n.getAttribute("class").trim().split(/\s+/).join(".") : "")));
}

async function openGame(id) {
  // RESILIENT to a dropped hashchange: walking 200+ games in one context, the
  // browser can coalesce/drop a hashchange under load so the router never
  // switches and the screen stays hidden. Re-firing the hash (dummy → target)
  // forces a fresh event. Never weakens the assertion — the screen still MUST
  // appear; this just makes the trigger reliable so load can't redden CI.
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.evaluate((i) => { if (location.hash === "#" + i) location.hash = "#__renav"; location.hash = "#" + i; }, id);
    try { await page.locator(`#screen-${id}`).waitFor({ state: "visible", timeout: 5000 }); return; }
    catch (e) { /* dropped/slow under load — re-fire and retry */ }
  }
  await page.locator(`#screen-${id}`).waitFor({ state: "visible", timeout: 8000 });
}

test("the front door: boot lands on the world tiles; each opens its world DIRECTLY (no gates)", async () => {
  // By request (2026-07): the app opens on a start page — Josh's portrait tile,
  // 华丽's 👵🏻 tile, and the 🏰 fort tile — and the old name gates are GONE.
  // The fourth door, 🕳️ Gobble Hole (2026-09), is driven the same way in
  // hole.test.js, which also asserts there are exactly four.
  await page.evaluate(() => { location.hash = ""; });
  await page.locator("#screen-start").waitFor({ state: "visible" });
  assert.equal(await page.locator("#start-josh .start-tile__art svg").count(), 1, "the Josh tile wears his JoshArt portrait");
  assert.equal(await page.locator(".hl-gate, .td-gate").count(), 0, "no name-gate overlay exists anywhere");
  // 👵🏻 → her world directly (red-gold theme on), and her 🏠 returns to the door.
  await page.locator("#start-hl").click();
  await page.locator("#screen-hl-home").waitFor({ state: "visible", timeout: 15000 });
  assert.ok(await page.evaluate(() => document.body.classList.contains("hl-mode")), "her world turns red-gold");
  await page.locator("#screen-hl-home .game__home").click();
  await page.locator("#screen-start").waitFor({ state: "visible", timeout: 15000 });
  assert.ok(!(await page.evaluate(() => document.body.classList.contains("hl-mode"))), "leaving her world drops the theme");
  // 🏰 → the fort directly, and the fort's exit returns to the door.
  await page.locator("#start-td").click();
  await page.locator("#screen-td-home").waitFor({ state: "visible", timeout: 15000 });
  assert.ok(await page.evaluate(() => document.body.classList.contains("td-mode")), "the fort theme turns on");
  await page.locator("#screen-td-home .td-exit").click();
  await page.locator("#screen-start").waitFor({ state: "visible", timeout: 15000 });
  assert.ok(!(await page.evaluate(() => document.body.classList.contains("td-mode"))), "leaving the fort drops the theme");
  // Josh's portrait → his launcher, and his 🚪 returns to the door.
  await page.locator("#start-josh").click();
  await page.locator("#screen-home").waitFor({ state: "visible", timeout: 15000 });
  await page.locator("#home-door").click();
  await page.locator("#screen-start").waitFor({ state: "visible", timeout: 15000 });
});

test("the registry has several games and every one has a home tile", async () => {
  const ids = await gameIds();
  assert.ok(ids.length >= 4, `expected several games, got ${ids.length}`);
  for (const id of ids) {
    assert.equal(await page.locator(`.tile[data-go="${id}"]`).count(), 1, `no tile for ${id}`);
  }
});

test("home → category → game navigation works", async () => {
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });
  const catTile = page.locator(".tile--cat").first();
  const catId = await catTile.getAttribute("data-cat");
  await catTile.click();
  await page.locator(`#screen-cat-${catId}`).waitFor({ state: "visible", timeout: 15000 });
  const tile = page.locator(`#screen-cat-${catId} .tile[data-go]`).first();
  const gid = await tile.getAttribute("data-go");
  await tile.click();
  await page.locator(`#screen-${gid}`).waitFor({ state: "visible", timeout: 15000 });
  assert.ok(await page.locator(`#screen-${gid}`).isVisible());
});

test("the in-game Home button returns to the game's category", async () => {
  const ids = await gameIds();
  await openGame(ids[0]);
  await page.locator(`#screen-${ids[0]} .game__home`).click();
  await page.waitForFunction((id) => document.getElementById("screen-" + id).hidden, ids[0], { timeout: 15000 });
  assert.ok((await page.locator(".screen.category:not([hidden])").count()) >= 1, "a category screen should show after Home");
});

test("the category back button returns to the home menu", async () => {
  await page.evaluate(() => { location.hash = "#cat-numbers"; });
  await page.locator("#screen-cat-numbers").waitFor({ state: "visible" });
  await page.locator("#screen-cat-numbers .game__home").click();
  await page.locator("#screen-home").waitFor({ state: "visible", timeout: 15000 });
  assert.ok(await page.locator("#screen-home").isVisible());
});

test("the Surprise tile jumps to a game", async () => {
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });
  // (scoped to Josh's home — 华丽's hidden home has its own Surprise tile)
  await page.locator("#screen-home .tile--surprise").click();
  await page.waitForFunction(() => location.hash.length > 1, null, { timeout: 15000 });
  assert.ok((await page.evaluate(() => location.hash)).length > 1, "should navigate to some game");
});

test("EVERY game plays end-to-end to a WIN — every game is collectible", async () => {
  // The systemic guardrail behind "every tile can earn its sticker": drive EVERY
  // registered game to screen.dataset.won === "1". Win-games are tapped via their
  // [data-correct] target; endless cause→effect toys (Hi Animals, Peekaboo, Music
  // Pad, Thwip the Villains) are tapped via [data-toy] and MUST reach a gentle
  // one-time win too, so the Sticker Book can hit 100% with no permanently-empty
  // slot. A future game that can never be won fails here — forcing either a win
  // state or a deliberate exclusion from the board.
  // …and while we are driving all of them, listen. Sound is the PRIMARY
  // instruction channel (a non-reader for Josh, a 70-year-old for 华丽), so a
  // spoken line built out of emoji is silence: "🌷 belongs in Spring!" is read
  // aloud as " belongs in Spring!", and 华丽's spot-the-difference games said
  // "对！变成了！" — the whole sentence was two pictures. Wrapping JoshAudio.say
  // catches the STRINGS whatever the mute state (the framework calls say()
  // unconditionally; say() itself no-ops when muted). Generic on purpose: this
  // found one game in each world, and it is how the class stops coming back.
  const SPOKEN_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
  // …and HEAR it. A string handed to say() is not a line the child heard: say()
  // used to cancel before every line, so 594 lines in 192 games were killed in
  // the very turn that spoke them (a sorter's "why", "The opposite of happy is
  // sad!", every restatement before newRound()) while this capture recorded all
  // of them and stayed green. So for this walk sound is ON and the engine is a
  // stub that knows which TURN each line came from: a line cancelled in its own
  // turn was never heard, and every line a game says must reach the engine (or
  // be the same words as one it already said that turn — JoshAudio.lineKey is
  // the one owner of "same words"). A turn is one synchronous burst (a
  // microtask checkpoint ends it), which is what makes this deterministic
  // however fast the loop taps.
  await page.evaluate(() => {
    const A = window.JoshAudio, real = A.say.bind(A);
    window.__SAID = [];
    A.say = (t, o) => { window.__SAID.push(String(t)); return real(t, o); };
    window.__speechWas = { desc: Object.getOwnPropertyDescriptor(window, "speechSynthesis"), muted: A.isMuted(), key: localStorage.getItem("josh-muted"), bump: A.bumpCue };
    window.__BUMP = 0;
    A.bumpCue = function () { window.__BUMP++; return window.__speechWas.bump && window.__speechWas.bump.apply(this, arguments); };
    let turn = 0, open = false, q = [];
    const turnOf = () => { if (!open) { open = true; turn++; queueMicrotask(() => { open = false; }); } return turn; };
    window.__SPOKEN = []; window.__LOST = []; window.__TURNS = {};
    const synth = {
      get speaking() { return q.length > 0; }, get pending() { return q.length > 1; }, paused: false,
      getVoices() { return []; }, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
      speak(u) {
        const t = turnOf(), text = String(u.text);
        q.push({ text, turn: t }); window.__SPOKEN.push(text);
        (window.__TURNS[t] = window.__TURNS[t] || []).push(text);
      },
      cancel() { const t = turnOf(); for (const u of q) if (u.turn === t) window.__LOST.push(u.text); q = []; },
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => synth });
    A.setMuted(false);
  });

  const ids = await gameIds();
  let finished = 0;
  try {
    for (const id of ids) {
      await page.evaluate(() => { window.__SAID = []; window.__SPOKEN = []; window.__LOST = []; window.__TURNS = {}; });
      await openGame(id);
      const screen = page.locator(`#screen-${id}`);
      // [hidden] must HIDE (see site.test.js): at open, and again at the win.
      assert.deepEqual(await shownHidden(), [], `game "${id}" at open: an element with [hidden] still has a box — a class set \`display\` and beat [hidden]`);

      // Drive the contract with a DOM-level el.click() rather than a coordinate
      // (force) click: on a slow runner a growing/rebuilding field reflows or
      // scrolls between box-computation and dispatch, so a coordinate click can
      // repeatedly miss and the game gets "stuck" (observed on big-red-one's 16
      // inline-SVG cells under CPU load). A DOM click always hits the intended
      // element regardless of layout/scroll/overlay. Real touch realism (sizes, no
      // overlap, tappable) is covered separately by mobile.test.js's actual .tap().
      // Each iteration: tap the currently-correct target if there is one, else tap a
      // live toy control — so the SAME loop wins both win-games and endless toys.
      // 800 iterations ≈ taps + idle 20ms polls — headroom for games with
      // presentation beats (a demo to watch, a cloud that drifts in, a splash
      // between rounds; the echo games spend ~8s just demonstrating). Fast games
      // exit the loop the moment they win, so the cap only bounds the SLOWEST game.
      let won = false;
      // A flag on something with no BOX is a lie the harness will happily
      // click and a child never can — measured: Mix It! kept last round's
      // chips, the old answer still flagged, hidden behind the next round.
      const ghosts = new Set();
      for (let i = 0; i < 800 && !won; i++) {
        const st = await screen.evaluate((el) => ({
          won: el.dataset.won === "1",
          ghosts: [...el.querySelectorAll('[data-correct="1"]')].filter((n) => !n.getClientRects().length)
            .map((n) => (n.getAttribute("aria-label") || n.textContent || n.className || n.tagName).toString().trim().slice(0, 24)),
        }));
        won = st.won;
        st.ghosts.forEach((g) => ghosts.add(g));
        if (won) break;
        let target = screen.locator('[data-correct="1"]').first();
        if ((await target.count()) === 0) target = screen.locator("[data-toy]").first();
        if ((await target.count()) === 0) { await page.waitForTimeout(20); continue; }
        try { await target.evaluate((el) => el.click()); }
        catch (e) { await page.waitForTimeout(20); } // element detached mid-rebuild — re-query next loop
      }
      won = await screen.evaluate((el) => el.dataset.won === "1");
      assert.ok(won, `game "${id}" never reached a win — every game must be collectible (winnable)`);
      assert.deepEqual(await shownHidden(), [], `game "${id}" at its win: an element with [hidden] still has a box — a class set \`display\` and beat [hidden]`);
      assert.deepEqual([...ghosts], [],
        `game "${id}" flags an element a child cannot see (no box) — [data-correct] must mark a tap he can actually make: ${[...ghosts].join(" | ")}`);

      // Nothing this game SAID may be a picture (see the note above the loop).
      const said = await page.evaluate(() => window.__SAID);
      const mute = said.filter((line) => SPOKEN_EMOJI.test(line));
      assert.deepEqual(mute, [],
        `game "${id}" SPEAKS an emoji — a picture is silence on the audio channel. Give it a name (SEASON_ITEM_NAMES / SPOT_NAMES are the precedent): ${mute.join(" | ")}`);

      // …and everything it said must have been HEARD (see the note above the loop).
      // `missing` compares through JoshAudio.lineKey on purpose, so it cannot see
      // lineKey itself merging too much — that is the unit guardrail's job (it
      // fails the moment two different sentences are merged).
      const heard = await page.evaluate(() => {
        const key = window.JoshAudio.lineKey, spoken = new Set(window.__SPOKEN.map(key));
        return {
          lost: window.__LOST.slice(),
          missing: [...new Set(window.__SAID.filter(Boolean))].filter((t) => !spoken.has(key(t))),
          spoken: window.__SPOKEN.length,
          // A turn that ASKS twice is the old setPrompt + speak + say idiom coming
          // back in a shape the structural scan cannot see (a non-adjacent say).
          twoQ: Object.values(window.__TURNS)
            .filter((ls) => ls.filter((l) => /[?？]\s*$/.test(l)).length > 1)
            .map((ls) => ls.join(" / ")),
        };
      });
      assert.deepEqual(heard.lost, [],
        `game "${id}" said a line and CANCELLED it in the same turn, so it was never heard — speak through JoshAudio.say, which queues a turn's lines: ${heard.lost.join(" | ")}`);
      assert.deepEqual(heard.missing, [],
        `game "${id}" said a line that never reached the speech engine: ${heard.missing.join(" | ")}`);
      assert.ok(heard.spoken >= 1, `game "${id}" spoke nothing at all with sound ON — the stub or the unmute is not taking effect`);
      assert.deepEqual(heard.twoQ, [],
        `game "${id}" asks TWO questions in one turn — a round says ONE line: put it in setPrompt's 3rd argument (spoken), not a say() after speak(): ${heard.twoQ.join(" | ")}`);

      // …and the FINISHED board answers nothing (framework.js closes it on a
      // win). MEASURED before it did: 159 of 240 games said "try again" to a tap
      // on the finished board — to a child who had just won. A toy is exempt:
      // it earns its sticker and keeps playing.
      const after = await screen.evaluate((el) => {
        const b = [...el.querySelectorAll(".game__stage button, .game__stage [role=button]")]
          .filter((x) => x.getClientRects().length && !x.disabled && !x.closest("[data-toy]") && x.dataset.correct !== "1");
        if (!b.length) return null;
        const x = b[Math.floor(b.length / 2)], n0 = window.__BUMP;
        x.click();
        return { bumped: window.__BUMP > n0, label: String(x.getAttribute("aria-label") || x.textContent || "").trim().slice(0, 24) };
      });
      if (after) {
        finished += 1;
        assert.ok(!after.bumped, `game "${id}": a tap on its FINISHED board ("${after.label}") said "try again" to a child who has just won — the won board must answer nothing`);
      }

      // Winning reveals a working "Again" button that resets the won state. It
      // is pressed like a person would: not inside the 350ms after the win, when
      // framework.js treats a real tap on the board as the ECHO of the winning
      // one (a win's echo must not throw the celebration away).
      const again = screen.locator(".game__again");
      assert.ok(await again.isVisible(), `game "${id}" should show Again after winning`);
      await page.waitForTimeout(400);
      await again.click();
      assert.equal(await screen.evaluate((el) => el.dataset.won || ""), "", `Again should reset "${id}"`);
    }
    // the finished-board check is only worth something if it reached boards
    // (measured: 207 of 240 games leave a non-toy button on the finished board)
    assert.ok(finished >= 150, `only ${finished} finished boards were tapped — the check is not reaching them`);
  } finally {
    // Leave the page as the rest of the file expects it: muted, on the real engine.
    await page.evaluate(() => {
      const w = window.__speechWas, A = window.JoshAudio;
      if (!w) return;
      if (w.bump) A.bumpCue = w.bump;
      if (w.desc) Object.defineProperty(window, "speechSynthesis", w.desc); else delete window.speechSynthesis;
      A.setMuted(w.muted);
      try { if (w.key === null) localStorage.removeItem("josh-muted"); else localStorage.setItem("josh-muted", w.key); } catch (e) { /* ignore */ }
    });
  }
});

test("beating games marks them with a ⭐ on the launcher", async () => {
  // The previous test won every win-game; each should now carry a badge.
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });
  const badges = await page.locator(".tile__badge").count();
  assert.ok(badges >= 3, `expected several beaten-game star badges, got ${badges}`);
  // …and the trophy must not sit ON the picture. The tile's emoji is the only
  // cue a non-reader has, and the badge was overlapping it by 4x11px (the star
  // landing on 🧱's bricks, on ⚖️'s beam). The tile reserves a badge corner
  // now. It cannot reach zero on a 109px card with a centred 42px glyph — 6px
  // is a corner nick — so the bar is where the geometry actually lands.
  const worst = await page.evaluate(() => {
    let ox = 0, oy = 0;
    for (const b of document.querySelectorAll("#screen-home .tile__badge")) {
      const icon = b.parentElement.querySelector(".tile__icon");
      if (!icon) continue;
      const r = b.getBoundingClientRect(), i = icon.getBoundingClientRect();
      ox = Math.max(ox, Math.min(r.right, i.right) - Math.max(r.left, i.left));
      oy = Math.max(oy, Math.min(r.bottom, i.bottom) - Math.max(r.top, i.top));
    }
    return { ox: Math.round(ox), oy: Math.round(oy) };
  });
  assert.ok(worst.ox <= 6 || worst.oy <= 6,
    `the ⭐ badge must not cover the tile's picture — it overlaps the icon box by ${worst.ox}x${worst.oy}px`);
});

test("no two games on the SAME category screen wear the same picture", async () => {
  // RULE 5's first law is "zero reading required — icons carry the play". On
  // #cat-numbers a four-year-old saw THREE identical 🔟 tiles (Build the
  // Number, Ten & Some More, Make Ten); the only thing separating them was a
  // 12.8px English label he cannot read, so he could tell them apart solely by
  // remembering grid position. Measured on the shipped registry: 21 groups,
  // 45 of 240 tiles. This is the same defect the fort's pixel-hash guardrail
  // exists to catch ("no two enemy types may render identically") — never
  // applied to the ONE surface every game is reached through.
  //
  // Deliberately PER-CATEGORY, not global: cross-category reuse is fine
  // (a child never sees #cat-science and #cat-find side by side), and this
  // must read the live registry, because a Node require only loads part of it.
  const dupes = await page.evaluate(() => {
    const by = {};
    for (const g of (window.JoshGames || [])) {
      const cat = g.hl ? "华丽/" + (g.hlCat || "?") : (g.cat || "?");
      ((by[cat] = by[cat] || {})[g.icon] = by[cat][g.icon] || []).push(g.id);
    }
    const out = [];
    for (const [cat, icons] of Object.entries(by)) {
      for (const [icon, ids] of Object.entries(icons)) if (ids.length > 1) out.push(`${cat}: ${icon} on ${ids.join(", ")}`);
    }
    return out;
  });
  assert.equal(dupes.length, 0,
    `every tile on a category screen must be a DIFFERENT picture — ${dupes.join(" | ")}`);

  // …and the same law on the NAVIGATION tiles, which this check could not see.
  // It reads the REGISTRY, and a home screen's category / 随便玩 / sticker-book
  // tiles are built directly by main.js and hl-main.js — they are not registered
  // games. So 华丽's home shipped 🏮 on BOTH 贴纸 and 民俗文化: two identical red
  // lanterns side by side on the one screen a 70-year-old navigates by picture.
  // Read off the rendered DOM rather than the data, because that is what she
  // actually sees, and per SCREEN, because cross-screen reuse is fine.
  for (const [hash, sel] of [["#home", "#screen-home"], ["#hl-home", "#screen-hl-home"]]) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.locator(sel).waitFor({ state: "visible" });
    const nav = await page.evaluate((s) => {
      const seen = {};
      for (const t of document.querySelectorAll(s + " .tile")) {
        const ic = t.querySelector(".tile__icon"), lb = t.querySelector(".tile__label");
        const k = ic && ic.textContent.trim();
        if (k) (seen[k] = seen[k] || []).push((lb ? lb.textContent : "").trim());
      }
      return { total: Object.values(seen).reduce((a, b) => a + b.length, 0),
               dup: Object.entries(seen).filter(([, a]) => a.length > 1).map(([i, a]) => i + " on " + a.join(" & ")) };
    }, sel);
    assert.ok(nav.total >= 8, `${sel} rendered ${nav.total} nav tiles — too few to be auditing the real home`);
    assert.deepEqual(nav.dup, [],
      `${sel}: two navigation tiles wear the same picture — ${nav.dup.join("; ")}`);
  }
});

test("华丽's world is READABLE — no game shows her text below 16px", async () => {
  // Her world is the only one on this site whose user actually reads: Josh is a
  // non-reader by design (RULE 5's first law) and the fort is Jon's. The nav pass
  // already raised her home and category titles off 12.8/15.2px for exactly this
  // reason — and nobody had ever measured her GAME screens.
  //
  // Measured across all 40: the floor was 15.2px on two of them, 找不同's
  // "▲ 上图 · 下图哪里不同？ ▼" (the instruction itself) and 古筝's sound hint.
  // Both had already been through the CONTRAST pass, which measured colour and
  // never type — two passes over the same runs, each blind to the other's axis.
  //
  // Emoji runs are excluded: a picture is not type. 16px is the floor the other
  // 38 already held, so this is a ratchet on shipped behaviour, not an invention.
  const FLOOR = 16;
  const ids = await page.evaluate(() => (window.JoshGames || []).filter((g) => g.hl).map((g) => g.id));
  assert.ok(ids.length >= 40, `her world registers its games (${ids.length})`);
  const small = [];
  let checked = 0;
  for (const id of ids) {
    await page.evaluate((h) => { location.hash = h; }, id);
    await page.locator("#screen-" + id).waitFor({ state: "visible" });
    const found = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      const out = [];
      let runs = 0;
      for (const n of el.querySelectorAll("*")) {
        if (!n.offsetParent) continue;
        const t = [...n.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join("").trim();
        if (!t || !/[\p{L}\p{Nd}]/u.test(t)) continue;   // an emoji run is a PICTURE, not type
        runs++;
        const px = parseFloat(getComputedStyle(n).fontSize);
        if (px < 16) out.push(px.toFixed(1) + "px \"" + t.slice(0, 20) + "\"");
      }
      return { out, runs };
    }, "#screen-" + id);
    checked += found.runs;
    for (const f of found.out) small.push(id + ": " + f);
  }
  assert.ok(checked >= 80, `audited her real text (${checked} runs across ${ids.length} games)`);
  assert.deepEqual(small, [],
    `she reads this world — these runs are under ${FLOOR}px: ${small.join(" | ")}`);
});

test("华丽's 🏮 book gives every one of HER 40 games its own prize too", async () => {
  // The uniqueness guardrail next door is titled "Josh's 200 games" and is
  // scoped to his registry, so her book was never checked — the fourth instance
  // this session of a scan whose own scope was the defect (the flex-gap law
  // guarded only main.css, the VS16 scan hand-listed nine files, the nav tiles
  // above were invisible to the registry check).
  //
  // Measured through the SHIPPED hash, her 25-motif pool over 40 games gave **22
  // unique prizes, 28 of 40 games sharing one**, largest group 🐲 x4 — exactly
  // the defect Josh's book was fixed for and hers was not. (The slot wears the game's
  // own picture now; this is the drawn one under it, for the day a picture does not
  // come. toys.test.js holds the pictures.) Read off the RENDERED
  // slots rather than the data, because the prize is what she actually sees — and
  // because a probe that RETYPES the hash measures its own typo: the first pass
  // here used h*31 against a shipped FNV and confidently reported 19/33.
  await page.evaluate(() => { location.hash = "#hl-stickers"; });
  await page.locator("#screen-hl-stickers").waitFor({ state: "visible" });
  const seen = await page.evaluate(() => {
    const out = {};
    for (const slot of document.querySelectorAll("#screen-hl-stickers .sticker-slot")) {
      const seal = slot.querySelector(".hl-seal");
      // the prize IS motif + shape + colour; any one of the three alone repeats
      const key = seal
        ? [seal.textContent.trim(), [...seal.classList].filter((c) => /--s\d/.test(c)).join(""), seal.style.background].join("|")
        : slot.querySelector(".sticker-slot__art").textContent.trim();
      (out[key] = out[key] || []).push(slot.dataset.sticker);
    }
    return out;
  });
  const total = Object.values(seen).reduce((a, b) => a + b.length, 0);
  assert.ok(total >= 40, `her book rendered ${total} slots — too few to be auditing the real book`);
  const dup = Object.entries(seen).filter(([, a]) => a.length > 1).map(([k, a]) => k + " on " + a.join(", "));
  assert.deepEqual(dup, [],
    `${total - Object.keys(seen).length} of her ${total} games share a prize with another: ${dup.join(" | ")}`);
});

test("华丽's world names itself in the top bar, and Josh's names his", async () => {
  // The sticky bar is the one element on screen 100% of the time, and it said
  // "Josh's Games" in every world — English, in Josh's blue, inside her
  // red-gold world, for the only person here who reads. route() owns the name
  // (a per-world init goes stale on the junk-hash path, the documented
  // #hl-* theme bug), so it must also flip BACK on the way out.
  const brand = page.locator(".brand");
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });
  assert.equal((await brand.textContent()).trim(), "Josh's Games", "his world keeps his name");
  await page.evaluate(() => { location.hash = "#hl-home"; });
  await page.locator("#screen-hl-home").waitFor({ state: "visible" });
  const zh = await page.evaluate(() => window.HualiContent.BRAND);
  assert.equal((await brand.textContent()).trim(), zh, "her world says her name");
  await page.evaluate(() => { location.hash = "#hl-poem"; });
  await page.locator("#screen-hl-poem").waitFor({ state: "visible" });
  assert.equal((await brand.textContent()).trim(), zh, "…on her game screens too");
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });
  assert.equal((await brand.textContent()).trim(), "Josh's Games", "and it flips back on the way out");
  // Her home EXITS to the front door (🚪); a category returns to her home (🏠).
  await page.evaluate(() => { location.hash = "#hl-home"; });
  await page.locator("#screen-hl-home").waitFor({ state: "visible" });
  assert.equal(await page.locator("#screen-hl-home .game__home").textContent(), "🚪", "her home's button is the exit");
  await page.locator("#screen-hl-home .game__home").click();
  await page.locator("#screen-start").waitFor({ state: "visible" });
  await page.evaluate(() => { location.hash = "#hl-cat-hlc-words"; });
  await page.locator("#screen-hl-cat-hlc-words").waitFor({ state: "visible" });
  assert.equal(await page.locator("#screen-hl-cat-hlc-words .game__home").textContent(), "🏠", "a category's button goes home");
  await page.locator("#screen-hl-cat-hlc-words .game__home").click();
  await page.locator("#screen-hl-home").waitFor({ state: "visible" });
});

test("the Sticker Book has one slot per game and fills the ones Josh has won", async () => {
  // The every-game test above won every win-game, so the book should be full.
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });

  // artFor must be deterministic and produce a real <svg> sticker.
  const det = await page.evaluate(() => {
    const g = (window.JoshGames || [])[0];
    const a = window.JoshStickers.artFor(g);
    const b = window.JoshStickers.artFor(g);
    return { same: a === b, svg: /^<svg/.test(a || "") };
  });
  assert.ok(det.same, "JoshStickers.artFor must be deterministic for a given game");
  assert.ok(det.svg, "JoshStickers.artFor must return an <svg> sticker");

  // A home tile opens the book. (Scoped: 华丽's home has her own 🏮 tile.)
  await page.locator("#screen-home .tile--stickers").click();
  await page.locator("#screen-stickers").waitFor({ state: "visible", timeout: 15000 });

  // Josh's book holds one slot per JOSH game; 华丽's hidden games (def.hl)
  // live in her own 🏮 book (tested separately) and must NOT leak into his.
  const slots = await page.locator("#screen-stickers .sticker-slot").count();
  const games = await page.evaluate(() => (window.JoshGames || []).filter((g) => !g.hl).length);
  assert.equal(slots, games, "the Sticker Book must have exactly one slot per Josh game");

  const filled = await page.locator("#screen-stickers .sticker-slot.is-won").count();
  assert.ok(filled >= 3, `won games should fill sticker slots, got ${filled}`);
  const meter = await page.locator("#screen-stickers .sticker-meter__text").textContent();
  assert.match(meter || "", /\d+\s*\/\s*\d+/, "the star meter should show a filled / total count");

  // Tapping a FILLED sticker replays that game (navigates to its screen).
  const wonSlot = page.locator("#screen-stickers .sticker-slot.is-won").first();
  const gid = await wonSlot.getAttribute("data-sticker");
  await wonSlot.click();
  await page.locator(`#screen-${gid}`).waitFor({ state: "visible", timeout: 15000 });
  assert.ok(await page.locator(`#screen-${gid}`).isVisible(), "a won sticker should replay its game on tap");
});

test("grown-ups gate: only the word 'reset' clears the ⭐ badges", async () => {
  // The previous test won games, so badges exist now. The gate must reject
  // everything except the word "reset" (any case) and clear the badges + flags.
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });
  const before = await page.locator(".tile__badge").count();
  assert.ok(before >= 1, `expected badges to reset, got ${before}`);
  // The two worlds' resets are INDEPENDENT: seed a fort save and prove Josh's
  // reset leaves it byte-identical (the fort's own ⚙️ reset is the only thing
  // that clears it — see the mirror assertion in tests/td.test.js).
  const FORT_SAVE = JSON.stringify({
    v: 1, stars: { casual: {}, normal: { 1: 3, 2: 2 }, heroic: {} },
    settings: { sfx: true, music: false, dmgNumbers: false }, difficulty: "normal",
    meta: ["dartdmg"], ach: ["firstblood"], endlessBest: { bedroom: 9 }, midRun: null,
  });
  await page.evaluate((s) => { localStorage.setItem("jon-td-save-v1", s); }, FORT_SAVE);

  await page.locator("#reset-stars").click();
  await page.locator(".gate").waitFor({ state: "visible" });

  // A wrong word clears NOTHING and shows a gentle error.
  await page.locator(".gate__input").fill("banana");
  await page.locator(".gate__ok").click();
  assert.equal(await page.locator(".tile__badge").count(), before, "a wrong word must not clear badges");
  assert.ok(await page.locator(".gate__err").isVisible(), "wrong word shows the error");

  // The correct word — case-insensitive — clears JOSH's badges and won-flags.
  // 华丽's hidden world keeps hers: her stars are not part of Josh's reset.
  await page.locator(".gate__input").fill("Reset");
  await page.locator(".gate__ok").click();
  await page.waitForFunction(
    () => document.querySelectorAll(".screen:not(.hl-screen) .tile__badge, #home-grid .tile__badge").length === 0,
    null, { timeout: 15000 }
  );
  assert.equal(
    await page.locator(".screen:not(.hl-screen) .tile__badge, #home-grid .tile__badge").count(), 0,
    "‘Reset’ clears every Josh badge"
  );
  const flags = await page.evaluate(() => {
    let josh = 0, hl = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (k.indexOf("josh-won-hl-") === 0) hl++;
      else if (k.indexOf("josh-won-") === 0) josh++;
    }
    return { josh, hl };
  });
  assert.equal(flags.josh, 0, "the josh-won-* flags are cleared too");
  assert.ok(flags.hl >= 1, "华丽's josh-won-hl-* flags must SURVIVE Josh's reset");
  assert.ok(
    (await page.locator(".hl-screen .tile__badge").count()) >= 1,
    "华丽's tile badges must survive Josh's reset"
  );
  assert.equal(
    await page.evaluate(() => localStorage.getItem("jon-td-save-v1")), FORT_SAVE,
    "🏰 Fort Josh's save must survive Josh's reset UNTOUCHED — the two resets are independent"
  );

  // The reset must also EMPTY the Sticker Book (slots + star meter), not just tiles.
  await page.evaluate(() => { location.hash = "#stickers"; });
  await page.locator("#screen-stickers").waitFor({ state: "visible", timeout: 15000 });
  assert.equal(await page.locator("#screen-stickers .sticker-slot.is-won").count(), 0, "reset must clear every filled sticker slot");
  assert.equal(await page.locator("#screen-stickers").evaluate((el) => el.dataset.won || ""), "0", "reset resets the book's filled count to 0");

  // With the book empty, tapping an UNWON slot must NOT navigate (it just nudges).
  const emptySlot = page.locator("#screen-stickers .sticker-slot:not(.is-won)").first();
  await emptySlot.click();
  assert.equal(await page.evaluate(() => location.hash), "#stickers", "tapping an unwon sticker must not leave the book");
  assert.ok(await emptySlot.evaluate((el) => el.classList.contains("bump")), "an unwon sticker tap gives a gentle bump");
});

test("a wrong tap is forgiving — no score loss, target stays in play", async () => {
  // Drive Odd-One-Out: tap a NON-correct tile, assert it did not advance/win.
  await openGame("odd-one-out");
  const screen = page.locator("#screen-odd-one-out");
  const wrong = screen.locator('.choice:not([data-correct="1"])').first();
  await wrong.click({ force: true });
  assert.equal(await screen.evaluate((el) => el.dataset.won || ""), "", "a wrong tap must never win");
  // the correct tile is still present and playable
  assert.ok((await screen.locator('[data-correct="1"]').count()) >= 1, "correct choice stays in play");
});

test("with sound OFF (the default), winning a game plays NO notes at all", async () => {
  // The single most important audio property: sound is OFF by default, so the
  // win jingle / round tone / try-again bump must be completely silent until a
  // grown-up turns sound on. Guards against a cue escaping the mute gate.
  await page.evaluate(() => { try { localStorage.setItem("josh-muted", "1"); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => { window.__notes = 0; window.__startedWhileSuspended = 0; });

  await page.evaluate(() => { location.hash = "#odd-one-out"; });
  const screen = page.locator("#screen-odd-one-out");
  await screen.waitFor({ state: "visible", timeout: 15000 });
  let won = false;
  for (let i = 0; i < 80 && !won; i++) {
    won = await screen.evaluate((el) => el.dataset.won === "1");
    if (won) break;
    const correct = screen.locator('[data-correct="1"]').first();
    if ((await correct.count()) === 0) { await page.waitForTimeout(20); continue; }
    try { await correct.evaluate((el) => el.click()); } catch (e) { await page.waitForTimeout(20); }
  }
  assert.ok(won, "odd-one-out should reach a win");
  // Give any (buggy) async note a chance to fire, then assert total silence.
  await page.waitForTimeout(150);
  const notes = await page.evaluate(() => window.__notes || 0);
  assert.equal(notes, 0, `with sound off, a win must play ZERO notes; got ${notes}`);
});

test("with sound ON, winning a game plays a jingle (iOS-safe: never while suspended)", async () => {
  // Wins are celebrated with a rising jingle via JoshAudio — but only when sound
  // is on (off by default). Turn it on, win a game, and assert notes fired and
  // none started while the context was still suspended (that is silent on iOS).
  await page.evaluate(() => { try { localStorage.setItem("josh-muted", "0"); } catch (e) {} });
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => { window.__notes = 0; window.__startedWhileSuspended = 0; });

  await page.evaluate(() => { location.hash = "#odd-one-out"; });
  const screen = page.locator("#screen-odd-one-out");
  await screen.waitFor({ state: "visible", timeout: 15000 });
  let won = false;
  for (let i = 0; i < 80 && !won; i++) {
    won = await screen.evaluate((el) => el.dataset.won === "1");
    if (won) break;
    const correct = screen.locator('[data-correct="1"]').first();
    if ((await correct.count()) === 0) { await page.waitForTimeout(20); continue; }
    try { await correct.evaluate((el) => el.click()); } catch (e) { await page.waitForTimeout(20); }
  }
  assert.ok(won, "odd-one-out should reach a win");
  await page.waitForFunction(() => (window.__notes || 0) >= 1, null, { timeout: 15000 });
  const notes = await page.evaluate(() => window.__notes || 0);
  const bad = await page.evaluate(() => window.__startedWhileSuspended || 0);
  assert.ok(notes >= 1, `a win should play at least one jingle note; got ${notes}`);
  assert.equal(bad, 0, `jingle notes must never start while suspended (got ${bad}; silent on iOS)`);

  // Restore the default (muted) so later tests match the shipped default.
  await page.evaluate(() => { try { localStorage.setItem("josh-muted", "1"); } catch (e) {} });
});

test("Piggy Bank: the worth display reaches the full price when a round is filled (not stuck a coin short)", async () => {
  // Regression: the total only refreshed while the piggy was NOT yet full, so the
  // coin that filled it left the display one coin short (e.g. "4¢ / 5¢").
  await openGame("piggy-bank");
  const screen = page.locator("#screen-piggy-bank");
  const price = await screen.evaluate(() => {
    const t = (document.querySelector("#screen-piggy-bank .piggy__tag") || {}).textContent || "";
    const m = t.match(/(\d+)/);
    return m ? Number(m[1]) : 0;
  });
  assert.ok(price >= 3, `should have a target price, got ${price}`);
  // Fill the piggy by tapping affordable coins (they carry data-correct until full).
  for (let i = 0; i < 20; i++) {
    const coin = screen.locator('.coin[data-correct="1"]').first();
    if ((await coin.count()) === 0) break; // full → coins drop data-correct, Next appears
    await coin.evaluate((el) => el.click());
  }
  const worthText = (await screen.locator(".piggy__worth").textContent()) || "";
  assert.match(
    worthText,
    new RegExp("^\\s*" + price + "¢\\s*/\\s*" + price + "¢"),
    `filled piggy should read "${price}¢ / ${price}¢", got "${worthText}"`
  );
  // Both coins dim once the piggy is full (no more coins are needed).
  assert.ok(await screen.locator(".coin--penny").evaluate((el) => el.classList.contains("coin--off")), "the penny dims when the piggy is full");
  assert.ok(await screen.locator(".coin--nickel").evaluate((el) => el.classList.contains("coin--off")), "the nickel dims when the piggy is full");
});

test("one class, two games: What Comes Next, Coin Mix-Up and Piggy Bank each draw their OWN design", async () => {
  // `.pattern__cell` and `.coin` were each declared twice, for two different
  // games, so the later rule won every property they shared and each earlier
  // game drew the other game's design. The CSS law in site.test.js stops a
  // declaration being dead; this proves what the three games actually RENDER,
  // because a stylesheet cannot see a leak — Piggy Bank's `min-width` was ALIVE,
  // it was just alive in the wrong game.
  //
  // 1. What Comes Next: the ❓ slot is marked out. Its rule sat ABOVE
  //    `.pattern__cell`, both one class on the same element, so it lost on
  //    source order and never painted once.
  await openGame("what-next");
  const wn = await page.evaluate(() => {
    const st = document.querySelector("#screen-what-next");
    const q = st.querySelector(".pattern__q"), c = st.querySelector(".pattern__cell:not(.pattern__q)");
    return { q: q && getComputedStyle(q).backgroundColor, c: c && getComputedStyle(c).backgroundColor };
  });
  assert.ok(wn.q && wn.c, `fixture: What Comes Next must show a ❓ slot and an ordinary cell (${JSON.stringify(wn)})`);
  assert.notEqual(wn.q, wn.c, `the ❓ slot must stand out from the cells around it — both painted ${wn.c}`);

  // 2. Coin Mix-Up: a nickel is drawn BIGGER than a penny — true of real coins,
  //    and erased while Piggy Bank's `min-width` leaked in and drew them alike.
  await openGame("coin-mix");
  const cm = await page.evaluate(() => {
    const st = document.querySelector("#screen-coin-mix");
    const w = (sel) => { const el = st.querySelector(sel); return el ? el.getBoundingClientRect().width : 0; };
    return { penny: w('.coinmix__pile [class*="--penny"]'), nickel: w('.coinmix__pile [class*="--nickel"]') };
  });
  assert.ok(cm.penny > 0 && cm.nickel > 0, `fixture: the pile must show a nickel and a penny (${JSON.stringify(cm)})`);
  assert.ok(cm.nickel >= cm.penny * 1.2,
    `a nickel must be drawn bigger than a penny — saw nickel ${Math.round(cm.nickel)}px, penny ${Math.round(cm.penny)}px`);

  // 3. Piggy Bank: each coin BUTTON fills its half of the grid with a label a
  //    four-year-old can read — not a 76px circle stranded at the left of its
  //    track wearing Coin Mix-Up's 15px label.
  await openGame("piggy-bank");
  const pb = await page.evaluate(() => {
    const grid = document.querySelector("#screen-piggy-bank .piggy__coins");
    if (!grid) return null;
    const g = grid.getBoundingClientRect(), gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
    return {
      track: (g.width - gap) / 2,
      coins: [...grid.querySelectorAll(".coin")].map((c) => ({
        w: c.getBoundingClientRect().width, font: parseFloat(getComputedStyle(c).fontSize),
      })),
    };
  });
  assert.ok(pb && pb.coins.length === 2, `fixture: Piggy Bank offers a penny and a nickel (${JSON.stringify(pb)})`);
  for (const c of pb.coins) {
    assert.ok(c.w >= pb.track - 2,
      `a Piggy Bank coin must fill its ${Math.round(pb.track)}px grid track — saw ${Math.round(c.w)}px`);
    assert.ok(c.font >= 24, `a Piggy Bank coin's label must be big enough to read — saw ${c.font}px`);
  }
});

test("colour law, browser half: a state carried by a TRANSLUCENT fill is judged on the pixels it PAINTS", async () => {
  // The colour law in site.test.js weighs a state pair from the stylesheet,
  // and one kind of pair is out of its reach: a side whose fill is TRANSLUCENT
  // has no lightness of its own — rgba(122,92,214,0.18) is whatever is behind
  // it, tinted — so when nothing structural separates the two states, the
  // stylesheet cannot say whether they can be told apart. tests/state-cues.js
  // is the ONE owner of how each such pair is classified (site.test.js requires
  // it to EQUAL what it derives), and every entry it marks `composite` is
  // measured here, where a player sees it: the pixel the browser actually
  // paints, off and on, on the backdrop the element really sits on, at the
  // sizes a phone, a small phone, an iPad and a landscape phone give it.
  //
  // PIXELS, not a compositor, and the first cut is why. It composited the
  // computed styles up the ancestor chain, and the stage behind Drum the Word
  // is a GRADIENT, which has no single colour: scored against its best stop the
  // dots read 3.68:1, against its worst 2.87:1 — so the metric straddled the
  // very bar it exists to judge, and would have passed or failed on which stop
  // it happened to prefer. The painted pixel is 3.66-3.69:1 at every size
  // measured. When a computed metric disagrees with the pixels, the pixels are
  // right; and a test that asserts X should measure X.
  //
  // The bar is WCAG 1.4.11's 3:1 for a graphical object that carries state —
  // Drum the Word's lit dots ARE its sound-off channel, so a child with the
  // sound off counts them.
  const CUES = require("./state-cues.js");
  const { decodePng } = require("./helpers.js");
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (p) => 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const rgba = (css) => { const m = String(css).match(/[\d.]+/g) || []; return { c: m.slice(0, 3).map(Number), a: m.length > 3 ? Number(m[3]) : 1 }; };

  const composites = Object.entries(CUES).filter(([, c]) => c.cue === "composite");
  // A derivation fails OPEN: with no entry this test would pass on nothing. If
  // the last such pair is ever resolved structurally, delete this test as a
  // conscious act rather than letting it go quietly vacuous.
  assert.ok(composites.length >= 1, "state-cues.js lists no `composite` pair, so this test measures nothing");

  const SIZES = [[390, 844], [320, 568], [834, 1112], [844, 390]];
  const bad = [], rows = [];
  let checked = 0;
  for (const [pair, c] of composites) {
    for (const k of ["game", "base", "state"]) {
      assert.ok(c[k], `${pair}: a composite cue must name its ${k}, or there is nothing to open and measure`);
    }
    for (const [w, h] of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", deviceScaleFactor: 1 });
      const pg = await ctx.newPage();
      try {
        await pg.goto(baseURL + "#" + c.game);
        await pg.waitForSelector(`#screen-${c.game}:not([hidden])`);
        const els = pg.locator(`#screen-${c.game} ${c.base}`);
        const n = await els.count();
        assert.ok(n >= 1, `${pair} at ${w}x${h}: #screen-${c.game} has no ${c.base} to measure`);
        for (let i = 0; i < n; i++) {
          const el = els.nth(i);
          const set = (on) => el.evaluate((e, [cls, v]) => e.classList.toggle(cls, v), [c.state, on]);
          await set(false);
          await el.scrollIntoViewIfNeeded();
          const bb = await el.boundingBox();
          const x = Math.round(bb.x + bb.width / 2), y = Math.round(bb.y + bb.height / 2);
          // The sample must BE the element: a point that lands on a neighbour,
          // or on something painted over it, would score that thing instead.
          const hit = await el.evaluate((e, [px, py]) => document.elementFromPoint(px, py) === e, [x, y]);
          assert.ok(hit, `${pair} at ${w}x${h}: ${c.base} #${i}'s centre (${x},${y}) is not the element itself`);
          const shot = async () => decodePng(await pg.screenshot({
            clip: { x: x - 1, y: y - 1, width: 3, height: 3 }, animations: "disabled",
          })).px(1, 1);
          const fill = () => el.evaluate((e) => getComputedStyle(e).backgroundColor).then(rgba);
          const off = await shot(), offStyle = await fill();
          await set(true);
          const on = await shot(), onStyle = await fill();
          await set(false);
          // Self-check, so the numbers mean something: wherever a side is
          // OPAQUE its painted pixel must equal its declared colour. That proves
          // the decoder reads the screenshot correctly and that the state class
          // really took — without it a broken decoder or a no-op toggle would
          // hand this test two arbitrary colours to compare.
          for (const [side, px, st] of [["off", off, offStyle], ["on", on, onStyle]]) {
            if (st.a !== 1) continue;
            const drift = Math.max(...px.map((v, k) => Math.abs(v - st.c[k])));
            assert.ok(drift <= 3, `${pair} at ${w}x${h}: the ${side} side painted rgb(${px}) but declares ` +
              `rgb(${st.c}) — the screenshot is not being read correctly, or the state class did not apply`);
            checked++;
          }
          const r = ratio(off, on);
          rows.push({ pair, size: `${w}x${h}`, i, r });
          if (r < 3) bad.push(`${pair} at ${w}x${h}, ${c.base} #${i}: off rgb(${off}) vs on rgb(${on}) = ${r.toFixed(2)}:1`);
        }
      } finally {
        await ctx.close();
      }
    }
  }
  assert.ok(checked >= 1, "no sample could be checked against a declared opaque colour, so nothing proves the pixels were read correctly");
  assert.ok(rows.length >= composites.length * SIZES.length, `only ${rows.length} samples were measured`);
  assert.deepEqual(bad, [], "a state carried only by a translucent fill must still clear WCAG 1.4.11's 3:1 where it is PAINTED:\n  " + bad.join("\n  "));
});

test("Look From Above: the answer map is a diamond whose N/E/W/S cells match the scene orientation", async () => {
  // The fix re-laid the top-down map as a diamond matching the isometric scene
  // (back block = top of the map). Pin the rendered geometry so a CSS swap can't
  // silently reintroduce the 45° misalignment while the suite stays green.
  await openGame("birds-eye");
  const q = await page.evaluate(() => {
    const grid = document.querySelector("#screen-birds-eye .be__grid");
    if (!grid) return null;
    const c = (sel) => { const el = grid.querySelector(sel); const b = el.getBoundingClientRect(); return { cx: b.left + b.width / 2, cy: b.top + b.height / 2 }; };
    return { n: c(".be__cell--n"), e: c(".be__cell--e"), w: c(".be__cell--w"), s: c(".be__cell--s") };
  });
  assert.ok(q, "birds-eye should render a diamond footprint map");
  assert.ok(q.n.cy < q.e.cy && q.n.cy < q.w.cy, "N (the back block) must be the TOP map cell");
  assert.ok(q.s.cy > q.e.cy && q.s.cy > q.w.cy, "S (the front block) must be the BOTTOM map cell");
  assert.ok(q.w.cx < q.n.cx && q.w.cx < q.s.cx, "W must be the LEFT map cell");
  assert.ok(q.e.cx > q.n.cx && q.e.cx > q.s.cx, "E must be the RIGHT map cell");
});

test("Adaptivity: a clean round grows the streak (api.shouldRamp); a miss resets it", async () => {
  // The invisible difficulty engine. Drive Number Muncher: a clean win advances
  // the streak; a wrong tap mid-round breaks it back to 0 (so difficulty eases).
  await openGame("number-muncher");
  const screen = page.locator("#screen-number-muncher");
  const again = screen.locator(".game__again");
  if (await again.isVisible().catch(() => false)) await again.click(); // fresh start

  // Round A — win cleanly → streak becomes 1.
  await screen.locator('.muncher__card[data-correct="1"]').first().evaluate((el) => el.click());
  await page.waitForFunction(() => document.getElementById("screen-number-muncher").dataset.streak === "1", null, { timeout: 15000 });
  // the answered board is closed for a beat: a wrong tap on it is not a miss, so wait for round B
  await screen.locator('.muncher__card[data-correct="1"]').first().waitFor({ state: "attached" });

  // Round B — miss once (wrong card = a gentle try-again), THEN win → streak resets to 0.
  await screen.locator('.muncher__card:not([data-correct="1"])').first().evaluate((el) => el.click());
  assert.equal(await screen.evaluate((el) => el.dataset.won || ""), "", "a wrong tap must never win");
  await screen.locator('.muncher__card[data-correct="1"]').first().evaluate((el) => el.click());
  await page.waitForFunction(() => document.getElementById("screen-number-muncher").dataset.streak === "0", null, { timeout: 15000 });
  assert.equal(await screen.evaluate((el) => el.dataset.streak), "0", "a miss during a round breaks the clean streak");
});

test("Buddy: pick a companion — it persists and stars in the win celebration", async () => {
  // The roster is built from real content/art; every buddy makes a valid <svg>.
  const roster = await page.evaluate(() =>
    (window.JoshBuddy.list() || []).map((b) => ({ id: b.id, ok: /^<svg/.test((b.make && b.make()) || "") }))
  );
  assert.ok(roster.length >= 6, `expected several buddies, got ${roster.length}`);
  assert.ok(roster.every((b) => b.id && b.ok), "every buddy must have an id + a valid <svg>");
  const ids = roster.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length, "buddy ids are unique");

  // The home screen shows a companion; open the picker and choose a NON-default one.
  await page.evaluate(() => { location.hash = "#home"; });
  await page.locator("#screen-home").waitFor({ state: "visible" });
  await page.locator(".buddy__pick").click();
  await page.locator(".buddyc").waitFor({ state: "visible" });
  const pickId = ids[ids.length - 1]; // the Star — differs from the default (first)
  await page.locator(`.buddyc__opt[data-buddy="${pickId}"]`).click();
  await page.locator(".buddyc").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => window.JoshBuddy.currentId()), pickId, "the chosen buddy persists");

  // Winning a game must pop THAT buddy (not a random hero) as the celebration.
  await page.evaluate(() => { location.hash = "#odd-one-out"; });
  const screen = page.locator("#screen-odd-one-out");
  await screen.waitFor({ state: "visible" });
  const again = screen.locator(".game__again");
  if (await again.isVisible().catch(() => false)) await again.click(); // reset for a FRESH win
  // The .win-hero pop is removed 1700ms after the win, so read the won flag AND
  // capture the pop's HTML in the SAME evaluate — atomically, the instant the win
  // is detected (the element was just appended synchronously) — never racing the
  // removal timer under slow CI. Read the LAST pop: a prior win on this screen can
  // leave a stale pop (with the DEFAULT buddy) briefly present, and the fresh pop
  // is appended after it — querySelector(first) could grab the stale one.
  let won = false, popHtml = "";
  for (let i = 0; i < 100 && !won; i++) {
    const st = await screen.evaluate((el) => {
      const pops = el.querySelectorAll(".win-hero");
      const wh = pops.length ? pops[pops.length - 1] : null;
      return { won: el.dataset.won === "1", pop: wh ? wh.innerHTML : "" };
    });
    won = st.won;
    if (won) { popHtml = st.pop; break; } // capture the pop atomically with the win
    const correct = screen.locator('[data-correct="1"]').first();
    if ((await correct.count()) === 0) { await page.waitForTimeout(20); continue; }
    try { await correct.evaluate((el) => el.click()); } catch (e) { await page.waitForTimeout(20); }
  }
  assert.ok(won, "odd-one-out should reach a win");
  // Normalise the expected buddy art through the DOM (innerHTML re-serialises SVG).
  const expected = await page.evaluate(() => { const t = document.createElement("div"); t.innerHTML = window.JoshBuddy.art(null, true); return t.innerHTML; });
  assert.ok(popHtml && popHtml === expected, "the win celebration must pop the chosen buddy's art");
});

test("winning brings the Again button INTO VIEW, and the buddy pop never covers it", async () => {
  // MEASURED 2026-07 on the shipped build, driving real wins at five viewports:
  // the just-revealed Again button landed BELOW THE FOLD on a 320x568 phone in
  // odd-one-out (37px past the bottom) and music-pad (35px), on a 360x640 in
  // count-feed (64px), and 156-220px down in EVERY game sampled in landscape.
  // Josh wins and the one button he wants is off the screen. Nothing tested it,
  // because the win tests only ever read screen.dataset.won.
  // The pop is the other half: it is position:fixed, so at some heights its
  // bottom edge sat exactly where the Again button's top is.
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } });
  const p = await ctx.newPage();
  try {
    for (const id of ["odd-one-out", "music-pad"]) {
      await p.goto(baseURL + "#" + id, { waitUntil: "load" });
      const screen = p.locator("#screen-" + id);
      await screen.waitFor({ state: "visible" });
      let won = false;
      for (let i = 0; i < 300 && !won; i++) {
        won = await screen.evaluate((el) => el.dataset.won === "1");
        if (won) break;
        const hit = await screen.evaluate((el) => {
          const t = el.querySelector('[data-correct="1"]') || el.querySelector("[data-toy]");
          if (!t) return false; t.click(); return true;
        });
        if (!hit) await p.waitForTimeout(20);
      }
      assert.ok(won, `${id} should reach a win`);
      await p.waitForTimeout(500); // let the scroll settle
      const m = await p.evaluate((gid) => {
        const s = document.getElementById("screen-" + gid);
        const ag = s.querySelector(".game__again");
        const hero = document.querySelector(".win-hero");
        const R = (e) => { const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; };
        return { again: ag && !ag.hidden ? R(ag) : null, hero: hero ? R(hero) : null, vh: innerHeight };
      }, id);
      assert.ok(m.again, `${id}: the Again button is shown after a win`);
      assert.ok(m.again.t >= 0 && m.again.b <= m.vh,
        `${id}: Again must be ON SCREEN after a win (top ${m.again.t}, bottom ${m.again.b}, viewport ${m.vh})`);
      if (m.hero) {
        assert.ok(m.hero.b <= m.again.t,
          `${id}: the buddy pop must sit clear ABOVE the Again button (pop bottom ${m.hero.b}, button top ${m.again.t})`);
        assert.ok(m.hero.t >= 0 && m.hero.b <= m.vh,
          `${id}: the buddy pop stays in view (top ${m.hero.t}, bottom ${m.hero.b}, viewport ${m.vh})`);
      }
    }
    // The pop is position:FIXED, so whether it lands on the button depends only
    // on its `bottom` offset versus the space the Again button reserves at the
    // foot of a page whose content FITS. Measure that reserve from the app (a
    // tall viewport where nothing scrolls) rather than hard-coding it, then
    // check the pop clears it at every short height — a plain percentage does
    // not (14% of 640 is 90px against a 92px reserve, which is the 2px overlap
    // that was measured on the shipped build).
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(120);
    const reserve = await p.evaluate(() => {
      const ag = document.querySelector(".screen:not([hidden]) .game__again");
      return ag && !ag.hidden ? Math.round(innerHeight - ag.getBoundingClientRect().top) : null;
    });
    assert.ok(reserve && reserve > 0, "measured the space the Again button reserves at the foot of a page that fits");
    for (const vh of [568, 640, 700, 844]) {
      await p.setViewportSize({ width: 390, height: vh });
      await p.waitForTimeout(60);
      const bottom = await p.evaluate(() => {
        const d = document.createElement("div");
        d.className = "win-hero";
        document.body.appendChild(d);
        const v = parseFloat(getComputedStyle(d).bottom);
        d.remove();
        return v;
      });
      assert.ok(bottom >= reserve,
        `at ${vh}px tall the buddy pop sits ${bottom}px up, but the Again button reserves ${reserve}px — the pop would land on the button`);
    }
  } finally { await ctx.close(); }
});

test("What Time? draws both clock hands (half-past tier ready)", async () => {
  await openGame("clock");
  const lines = await page.locator("#screen-clock .clock svg line").count();
  assert.ok(lines >= 2, `the clock must draw an hour AND a minute hand, got ${lines}`);
});

test("Picture Squares ramps to a 4×4 grid after a clean streak (adaptive tier)", async () => {
  await openGame("picture-squares");
  const screen = page.locator("#screen-picture-squares");
  const again = screen.locator(".game__again");
  if (await again.isVisible().catch(() => false)) await again.click();
  // Two clean wins → api.shouldRamp(2) engages → the next round is the 4×4 tier.
  for (let r = 0; r < 2; r++) {
    await screen.locator('.choice[data-correct="1"]').first().evaluate((el) => el.click());
    await page.waitForTimeout(40);
  }
  await page.waitForFunction(
    () => { const g = document.querySelector("#screen-picture-squares .sudoku__grid"); return g && g.classList.contains("sudoku__grid--4"); },
    null, { timeout: 15000 }
  );
  assert.equal(await screen.locator(".sudoku__cell").count(), 16, "the 4×4 tier has 16 cells");
  assert.equal(await screen.locator(".choices .choice").count(), 4, "the 4×4 tier offers 4 picture choices");
});

test("Thwip the Villains: tapping a baddie webs it (no-fail cause→effect toy)", async () => {
  await openGame("thwip-villains");
  const screen = page.locator("#screen-thwip-villains");
  const count = await screen.locator(".villain").count();
  assert.ok(count >= 4, `expected a batch of baddies, got ${count}`);
  const first = screen.locator(".villain").first();
  assert.ok(!(await first.evaluate((el) => el.classList.contains("villain--webbed"))), "a baddie starts un-webbed");
  await first.evaluate((el) => el.click());
  assert.ok(await first.evaluate((el) => el.classList.contains("villain--webbed")), "tapping a baddie wraps it in a web");
  // Webbing consumes it (no data-toy) so play moves on — and there is no fail state.
  assert.equal(await first.evaluate((el) => el.dataset.toy || ""), "", "a webbed baddie is consumed");
  // A single web is NOT yet a win — only clearing the whole batch earns the sticker
  // (so the endless toy is still collectible without a win firing on every tap).
  assert.equal(await screen.evaluate((el) => el.dataset.won || ""), "", "one web must not win — no fail/early-win state");
});

test("the Music Pad actually plays notes on iOS (audio fires only once the context is RUNNING)", async () => {
  await page.evaluate(() => { window.__notes = 0; window.__startedWhileSuspended = 0; });
  await openGame("music-pad");
  const pads = page.locator("#screen-music-pad .music__pad");
  await pads.nth(0).click();
  await pads.nth(2).click();
  await pads.nth(4).click();
  // Notes fire only after the async resume() resolves — wait for them.
  await page.waitForFunction(() => (window.__notes || 0) >= 2, null, { timeout: 15000 });
  const notes = await page.evaluate(() => window.__notes || 0);
  const bad = await page.evaluate(() => window.__startedWhileSuspended || 0);
  assert.ok(notes >= 2, `tapping pads should start notes; got ${notes}`);
  // The iOS regression: scheduling a note while suspended plays it in the past → silent.
  assert.equal(bad, 0, `notes must never start while the context is suspended (got ${bad}; that is silent on iOS)`);
});

test("the 4 endless toys are each collectible — they reach a gentle one-time win", async () => {
  // Hi Animals, Peekaboo, Music Pad and Thwip the Villains have no quiz answer;
  // each now earns its sticker after a little play (then keeps playing forever),
  // so no Sticker Book slot is permanently empty and the star meter can reach 100%.
  for (const id of ["animals", "peekaboo", "music-pad", "thwip-villains"]) {
    await openGame(id);
    const screen = page.locator(`#screen-${id}`);
    const again = screen.locator(".game__again");
    if (await again.isVisible().catch(() => false)) await again.click(); // fresh, un-won round
    assert.equal(await screen.evaluate((el) => el.dataset.won || ""), "", `${id} should start un-won`);

    let won = false;
    for (let i = 0; i < 80 && !won; i++) {
      won = await screen.evaluate((el) => el.dataset.won === "1");
      if (won) break;
      const toy = screen.locator("[data-toy]").first();
      if ((await toy.count()) === 0) { await page.waitForTimeout(20); continue; }
      try { await toy.evaluate((el) => el.click()); } catch (e) { await page.waitForTimeout(20); }
    }
    // (The party waits for an animal that is still speaking, and eighty taps can be over
    // sooner than that. Run #655 was red here: see the Peekaboo test below.)
    if (!won) won = await page.waitForFunction((i) => document.getElementById("screen-" + i).dataset.won === "1", id, { timeout: 15000 }).then(() => true, () => false);
    assert.ok(won, `endless toy "${id}" must reach a gentle win so its sticker is earnable`);
    // The win is recorded like every other game's (JoshProgress owns josh-won-<id>),
    // which is exactly what fills the tile badge and the Sticker Book slot.
    const flagged = await page.evaluate((i) => !!(window.JoshProgress && window.JoshProgress.isWon(i)), id);
    assert.ok(flagged, `${id}'s win must record its josh-won flag (fills the Sticker Book slot)`);
  }
});

test("Peekaboo: a child who never stops tapping still gets his party — an animal's voice holds it back once, not for ever", async () => {
  await openGame("peekaboo");
  const was = await page.evaluate(() => ({ muted: window.JoshAudio.isMuted(), pace: window.JoshFramework.pace }));
  try {
    const r = await page.evaluate(async () => {
      const A = window.JoshAudio, sc = document.getElementById("screen-peekaboo");
      window.JoshFramework.pace = 1; // the voices as long as he hears them (this file hurries them)
      if (A.isMuted()) A.toggle();
      const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
      // until the friend behind the first door is one that speaks for itself
      for (let k = 0; k < 200; k++) {
        sc.__start();
        const door = sc.querySelector("[data-toy]");
        door.click(); // open: 1
        if (!window.JoshSounds.says(sc.querySelector(".peek__who").textContent)) continue;
        for (let i = 0; i < 6; i++) door.click(); // open: 4, and the party is due
        const held = sc.dataset.won !== "1", t0 = performance.now();
        let taps = 0;
        while (sc.dataset.won !== "1" && performance.now() - t0 < 12000) { door.click(); taps++; await nap(200); }
        return { who: k, held, taps, won: sc.dataset.won === "1", ms: Math.round(performance.now() - t0) };
      }
      return null;
    });
    assert.ok(r, "fixture: an animal that speaks must turn up behind the first door");
    assert.ok(r.held && r.taps >= 2, `fixture: the party must be waiting for the animal while he taps on (${JSON.stringify(r)})`);
    assert.ok(r.won, `he tapped on for 12 seconds and the party never came (${JSON.stringify(r)})`);
  } finally {
    await page.evaluate((w) => { const A = window.JoshAudio; window.JoshFramework.pace = w.pace; if (A.isMuted() !== w.muted) A.toggle(); }, was);
  }
});

test("Make an Island: tap the MIDDLE to place the feature, surrounded on all sides", async () => {
  await openGame("landform-maker");
  const screen = page.locator("#screen-landform-maker");
  const cells = screen.locator(".lf__cell");
  await cells.first().waitFor({ state: "visible" });
  assert.equal(await cells.count(), 9, "a 3×3 landform grid");

  // The ONLY correct tap is the centre (index 4) — so "Tap the middle" is now true.
  assert.equal(await screen.locator('.lf__cell[data-correct="1"]').count(), 1, "exactly one target");
  const targetIndex = await screen.evaluate(() =>
    [...document.querySelectorAll("#screen-landform-maker .lf__cell")].findIndex((c) => c.dataset.correct === "1")
  );
  assert.equal(targetIndex, 4, "the target is the CENTRE of the 3×3");

  // It starts as nothing but the surround (frame 0: only sea; toys.test.js reads
  // the picture itself), and tapping AROUND the middle changes nothing.
  const pic = () => screen.evaluate((el) => Number(el.querySelector(".lf__wrap .pic").dataset.frame));
  assert.equal(await pic(), 0, "the first picture is only sea");
  await cells.nth(0).evaluate((el) => el.click());
  assert.equal(await screen.evaluate((el) => el.dataset.won || ""), "", "tapping the surround never wins");
  assert.equal(await pic(), 0, "a surround tap leaves the picture as it was");

  // Tap the MIDDLE → up comes the island. Read in the same breath as the tap
  // (the round moves on by itself).
  const snap = await screen.evaluate((el) => {
    el.querySelectorAll(".lf__cell")[4].click();
    return { frame: Number(el.querySelector(".lf__wrap .pic").dataset.frame), lit: [...el.querySelectorAll(".lf__cell")].map((c) => c.classList.contains("lf__around--pulse")) };
  });
  assert.equal(snap.frame, 1, "the middle becomes the island");
  assert.deepEqual(snap.lit, [true, true, true, true, false, true, true, true, true], "and everything all around it lights up");

  // Finish the same way — tap the middle each round — to a win.
  let won = false;
  for (let i = 0; i < 160 && !won; i++) {
    won = await screen.evaluate((el) => el.dataset.won === "1");
    if (won) break;
    const c = screen.locator('.lf__cell[data-correct="1"]').first();
    if ((await c.count()) === 0) { await page.waitForTimeout(20); continue; }
    try { await c.evaluate((el) => el.click()); } catch (e) { await page.waitForTimeout(20); }
  }
  assert.ok(won, "Make an Island reaches a win by tapping the middle each round");
});

test("toddler chaos guardrail: hammer double-taps can't double-celebrate, soft-lock, or crash", async () => {
  // The chaos audit found three real bug classes under DOUBLE-clicked taps (a
  // 4-year-old hammer-taps everything): (1) framework win() ran twice off the
  // doubled final tap (two buddy pops) — now guarded in ONE place; (2) the
  // pick-and-place games toggled the held item back OUT on the second tap
  // (pick→unpick = net nothing, soft-lock); (3) set-clock's mover advanced 2
  // hours per gesture (odd distance + wrap = never lands), the echo games wiped
  // the whole echo on the doubled re-hit, and team-bridge/pattern-fix indexed
  // past their arrays (TypeError). Drive each representative to a win clicking
  // EVERY target twice; assert it wins, with at most ONE celebration pop.
  const CHAOS_IDS = [
    "odd-one-out",                                            // win()-guard representative
    "set-table", "team-puzzle", "tidy-up", "match-all", "fix-toys", "partner-up", // pick-and-place
    "set-clock", "copy-beat", "hl-echo",                      // parity trap + echo forgiveness
    "team-bridge", "pattern-fix",                             // double-advance crashes
  ];
  for (const id of CHAOS_IDS) {
    await openGame(id);
    const screen = page.locator(`#screen-${id}`);
    const again = screen.locator(".game__again");
    if (await again.isVisible().catch(() => false)) await again.click(); // fresh run
    let won = false, pops = 0;
    for (let i = 0; i < 800 && !won; i++) {
      const st = await screen.evaluate((el) => ({
        won: el.dataset.won === "1", pops: el.querySelectorAll(".win-hero").length,
      }));
      if (st.won) { won = true; pops = st.pops; break; } // pops read atomically with the win
      let target = screen.locator('[data-correct="1"]').first();
      if ((await target.count()) === 0) target = screen.locator("[data-toy]").first();
      if ((await target.count()) === 0) { await page.waitForTimeout(20); continue; }
      try { await target.evaluate((el) => { el.click(); el.click(); }); } // the toddler hammer-tap
      catch (e) { await page.waitForTimeout(20); }
    }
    assert.ok(won, `game "${id}" must still be winnable when every tap is a double-tap`);
    assert.ok(pops <= 1, `game "${id}" must celebrate ONCE on a doubled final tap, got ${pops} pops`);
  }
});

test("the hammer's ECHO: each rule catches the case only it can see, and a deliberate tap always gets through", async () => {
  // framework.js swallows a finger's ECHO — the second tap a four-year-old
  // makes for every tap he means — with four rules (see the note beside
  // ECHO_MS). Each rule gets a tiny fixture game built so that ONLY that rule
  // can catch its case, and each exemption gets one that must get THROUGH, so
  // deleting any one clause turns exactly one check red.
  //
  // The gaps are the claim, so they must be exact: a paused fake clock
  // (performance.now is faked too) makes "150ms later" mean 150ms in the page,
  // where a real clock on a loaded CI runner can stretch a 150ms echo past the
  // 350ms window and pass for the wrong reason. The taps are REAL (page.mouse),
  // because only a trusted tap can be an echo.
  const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  try {
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL, { waitUntil: "load" });
    await p.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await p.evaluate(() => {
      const F = window.JoshFramework, A = window.JoshAudio;
      window.__log = [];
      for (const k of ["goodCue", "winCue", "bumpCue", "say"]) {
        const real = A[k];
        A[k] = function () { window.__log.push(k); return real && real.apply(this, arguments); };
      }
      const mk = (id, start) => document.getElementById("screens")
        .appendChild(F.buildGameScreen({ id, icon: "🧪", title: id, skill: "echo fixture", start }));
      const btn = (api, label, dataset) => {
        const b = api.el("button", { class: "choice tap", type: "button", text: label, aria: { label }, dataset: dataset || {} });
        api.stage.appendChild(b);
        return b;
      };
      // RULE 1 — the SAME button is the answer round after round and the next
      // prompt is set at once: rule 2 is already cleared, rule 3 knows the
      // button, rule 4 exempts it (it IS the correct next tap). Only the
      // round-over window stands between the echo and a second round.
      mk("echo-r1", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => { window.__log.push("answer"); api.roundWin(); api.setPrompt("again", []); });
        api.setPrompt("tap A", []);
      });
      // RULE 2 — a round that shows its answer for a beat: the flag stays on the
      // finished button (the stale-flag shape) and the next round is presented
      // 800ms later. A re-tap at 500ms is no echo (past the window) — only the
      // finished-round rule can hold it.
      mk("echo-r2", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => {
          window.__log.push("answer");
          api.roundWin();
          api.later(() => api.setPrompt("next", []), 800);
        });
        api.setPrompt("tap A", []);
      });
      // RULE 2 is only the ANSWER that won — a control the win REVEALS (Number
      // Builder's "Next ▶") is the next thing to press. The first cut closed the
      // whole stage and made Next deaf for 1.5s; the real-game probe caught it.
      mk("echo-next", (api) => {
        const a = btn(api, "A", { correct: "1" });
        const next = api.el("button", { class: "btn-big echo-next__go", type: "button", text: "Next", hidden: "" });
        api.stage.appendChild(next);
        a.addEventListener("click", () => { window.__log.push("answer"); api.roundWin(); next.hidden = false; next.dataset.correct = "1"; });
        next.addEventListener("click", () => { window.__log.push("next"); api.setPrompt("round 2", []); });
        api.setPrompt("tap A", []);
      });
      // RULE 2 ends when he plays ON — Grow a Flower's shape: two buttons taken
      // in turn, a round won on the second, and no new prompt between rounds.
      mk("echo-turns", (api) => {
        const two = ["water", "sun"].map((k) => {
          const b = btn(api, k, k === "water" ? { correct: "1" } : {});
          b.classList.add("echo-turns__" + k);
          b.addEventListener("click", () => {
            window.__log.push(k);
            two.forEach((x) => { if (x === b) delete x.dataset.correct; else x.dataset.correct = "1"; });
            if (k === "sun") api.roundWin();
          });
          return b;
        });
        api.setPrompt("water, then sun", []);
      });
      // RULE 2 needs a RECENT tap to blame: a round won by a timer long after any
      // tap (a demo, a toy's auto-finish) must not deafen whatever was tapped last.
      mk("echo-timer", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => window.__log.push("tap"));
        api.later(() => api.roundWin(), 2000);
        api.setPrompt("wait", []);
      });
      // RULE 2's CAP — a game that never sets its next prompt: the finished
      // round must not stay deaf for ever.
      mk("echo-cap", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => { window.__log.push("answer"); api.roundWin(); });
        api.setPrompt("tap A", []);
      });
      // RULE 3 — a turn that rebuilds WITHOUT a roundWin (the Team Sound Hunt
      // shape): a brand-new button lands under the finger. No window is open,
      // and it is a different element, so only "an echo cannot land on
      // something new" can catch it.
      mk("echo-r3", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => {
          window.__log.push("step");
          a.remove();
          const b = btn(api, "B");
          b.addEventListener("click", () => api.tryAgain(b));
        });
        api.setPrompt("tap A", []);
      });
      // RULE 3 sees what was ON SCREEN, not merely in the DOM — a step that
      // hides its button and REVEALS one that was waiting hidden, with no
      // roundWin (the "I Did It!" shape: the last sticker reveals "I did it!"
      // under the finger). The revealed button EXISTED when the first tap
      // began, so a DOM-presence snapshot calls it known and the echo finishes
      // the game. B is hidden through its WRAPPER, so "has no box" is what is
      // tested, not "carries the hidden attribute" (and .choice sets display,
      // so [hidden] on a .choice would not hide it at all).
      mk("echo-reveal", (api) => {
        const a = btn(api, "A", { correct: "1" });
        const b = api.el("button", { class: "btn-big echo-reveal__b", type: "button", text: "B" });
        const wrap = api.el("div", { class: "echo-reveal__wrap", hidden: "" }, [b]);
        api.stage.appendChild(wrap);
        a.addEventListener("click", () => {
          window.__log.push("step");
          a.style.display = "none"; delete a.dataset.correct;
          wrap.hidden = false; b.dataset.correct = "1";
        });
        b.addEventListener("click", () => { window.__log.push("b"); api.win(); });
        api.setPrompt("tap A", []);
      });
      // RULE 4 — a step that leaves its button in place, no longer correct, with
      // a naive wrong branch (the Little Letter Maker shape: a re-tapped done
      // dot said "try again").
      mk("echo-r4", (api) => {
        const a = btn(api, "A", { correct: "1" }), b = btn(api, "B");
        let done = false;
        a.addEventListener("click", () => {
          if (done) { api.tryAgain(a); return; }
          done = true; delete a.dataset.correct; b.dataset.correct = "1";
          window.__log.push("step");
        });
        b.addEventListener("click", () => window.__log.push("b"));
        api.setPrompt("tap A then B", []);
      });
      // EXEMPTION — a pump: the same button stays the correct next tap, so a
      // fast second tap is a real second pump.
      mk("echo-pump", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => window.__log.push("pump"));
        api.setPrompt("pump", []);
      });
      // EXEMPTION — a toy: its play IS rapid tapping, even the instant it wins.
      mk("echo-toy", (api) => {
        const t = btn(api, "T", { toy: "1" });
        let n = 0;
        t.addEventListener("click", () => { n += 1; window.__log.push("toy"); if (n === 1) api.win(); });
        api.setPrompt("play", []);
      });
      // WIN — the answer that wins the GAME: win() CLOSES the board (see "THE
      // ANSWERED ROUND IS OVER" in framework.js), so its flag comes down and
      // nothing on the finished board answers again. AGAIN — the one foot
      // control: a win's echo must not restart the game.
      mk("echo-win", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => { window.__log.push("answer"); api.win(); });
        api.setPrompt("tap A", []);
      });
      // WIN AFTER A BEAT — the Again button appears 600ms after the last tap, so
      // it is not an echo by rules 3 or 4 (no tap in the last 350ms). Only the
      // window the deferred win() opens stands between a finger that is still
      // tapping and an Again that throws the celebration away.
      mk("echo-win-after", (api) => {
        const a = btn(api, "A", { correct: "1" });
        a.addEventListener("click", () => { window.__log.push("answer"); api.win({ after: 600 }); });
        api.setPrompt("tap A", []);
      });
    });

    const open = async (id) => {
      await p.evaluate((i) => { location.hash = "#" + i; }, id);
      await p.locator("#screen-" + id).waitFor({ state: "visible" });
      await p.evaluate(() => window.__log.splice(0)); // opening speaks the prompt
    };
    const at = (sel) => p.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, sel);
    const tap = ([x, y]) => p.mouse.click(x, y);
    const wait = (ms) => p.clock.runFor(ms);
    const log = () => p.evaluate(() => window.__log.splice(0));
    // the answer, then its echo 150ms later
    const echo = async (xy) => { await tap(xy); const first = await log(); await wait(150); await tap(xy); return { first, echo: await log() }; };

    // RULE 1
    await open("echo-r1");
    let A = await at("#screen-echo-r1 .choice");
    let r = await echo(A);
    assert.deepEqual(r.first, ["answer", "goodCue"], "fixture: the first tap answers the round");
    assert.deepEqual(r.echo, [],
      "rule 1: an echo 150ms after a round is WON must be swallowed — here the same button is the next round's answer, so only the round-over window can stop it being answered twice");
    await wait(250); await tap(A); // 400ms after the answer: past its window, 250 after the swallowed echo
    assert.deepEqual(await log(), [],
      "rule 1: a swallowed echo RE-ARMS the window, so a hammer streak ends only when the hand pauses");
    await wait(500); await tap(A);
    assert.deepEqual(await log(), ["answer", "goodCue"], "a deliberate tap after the pause must get through");
    // a synthetic click is code, never a finger
    await wait(10);
    await p.evaluate(() => document.querySelector("#screen-echo-r1 .choice").click());
    assert.deepEqual(await log(), ["answer", "goodCue"],
      "a SYNTHETIC click must never be swallowed (isTrusted) — it is a demo or a test harness, not an echo");
    // …and neither is a keyboard activation (click detail 0): deliberate, never a finger's echo
    await wait(400);
    await p.focus("#screen-echo-r1 .choice");
    await p.keyboard.press("Enter");
    assert.deepEqual(await log(), ["answer", "goodCue"], "fixture: Enter answers the round");
    await wait(150); await p.keyboard.press("Enter");
    assert.deepEqual(await log(), ["answer", "goodCue"],
      "a KEYBOARD activation 150ms after a won round must still land (detail 0) — a keyboard user is deliberate, and the guard is for a finger");
    // the bar is never swallowed: 🏠 and 👂 always answer
    await wait(400); await tap(A); await log(); await wait(100);
    await tap(await at("#screen-echo-r1 .game__hear"));
    assert.deepEqual(await log(), ["say"], "👂 must answer even inside the window — only the board can echo");

    // RULE 2 (+ setPrompt reopens it)
    await open("echo-r2");
    A = await at("#screen-echo-r2 .choice");
    await tap(A); assert.deepEqual(await log(), ["answer", "goodCue"], "fixture: the first tap answers the round");
    await wait(500); await tap(A);
    assert.deepEqual(await log(), [],
      "rule 2: a re-tap of the FINISHED round (500ms: past the echo window, before the next prompt) must be swallowed, or a round that shows its answer for a beat is answered twice");
    await wait(500); await tap(A); // 1000ms: the next round was presented at 800
    assert.deepEqual(await log(), ["answer", "goodCue"],
      "rule 2 ends when the next round's prompt is set — the reused button must answer again");

    // RULE 2 does not close what the win reveals
    await open("echo-next");
    await tap(await at("#screen-echo-next .choice"));
    assert.deepEqual(await log(), ["answer", "goodCue"], "fixture: the first tap answers the round");
    await wait(500);
    await tap(await at("#screen-echo-next .echo-next__go"));
    assert.deepEqual(await log(), ["next"],
      "rule 2 closes only the ANSWER that won: the Next button the win revealed must take a deliberate tap at once, not after FINISHED_MS");

    // RULE 2 ends when he plays on
    await open("echo-turns");
    const water = await at("#screen-echo-turns .echo-turns__water"), sun = await at("#screen-echo-turns .echo-turns__sun");
    const took = [];
    for (const xy of [water, sun, water, sun]) { await tap(xy); took.push(...(await log()).filter((x) => x !== "goodCue")); await wait(420); }
    assert.deepEqual(took, ["water", "sun", "water", "sun"],
      "rule 2 ends the moment he plays ON: the second sun, 840ms after the one that won the round, is the next right answer and must be taken (Grow a Flower dropped it)");

    // RULE 2 blames only a recent tap
    await open("echo-timer");
    A = await at("#screen-echo-timer .choice");
    await tap(A); await log();
    await wait(2000); // the timer wins the round, 2000ms after the last tap
    assert.deepEqual(await log(), ["goodCue"], "fixture: the timer won the round");
    await wait(400); await tap(A);
    assert.deepEqual(await log(), ["tap"],
      "rule 2 must not blame a tap made long before a TIMER won the round — that button was not the answer");

    // RULE 2's cap
    await open("echo-cap");
    A = await at("#screen-echo-cap .choice");
    await tap(A); await log();
    await wait(700); await tap(A);
    assert.deepEqual(await log(), [], "rule 2 holds a finished round with no next prompt (700ms)");
    await wait(900); await tap(A); // 1600ms
    assert.deepEqual(await log(), ["answer", "goodCue"],
      "rule 2 is CAPPED (FINISHED_MS): a game that never sets its next prompt must not stay deaf for ever");

    // RULE 3
    await open("echo-r3");
    A = await at("#screen-echo-r3 .choice");
    await tap(A);
    assert.deepEqual(await log(), ["step"], "fixture: the first tap is a step that rebuilds under the finger");
    await wait(150);
    assert.equal(await p.evaluate(([x, y]) => (document.elementFromPoint(x, y).closest(".choice") || {}).textContent, A), "B",
      "fixture: the NEW button must be under the finger, or the echo lands on nothing and this passes vacuously");
    await tap(A);
    assert.deepEqual(await log(), [],
      "rule 3: an echo landing on a button that did not EXIST when the first tap began must be swallowed — nobody can aim at it (here it would say 'try again' on a turn nobody saw)");

    // RULE 3 — hidden then is as new as built since
    await open("echo-reveal");
    A = await at("#screen-echo-reveal .choice");
    await tap(A);
    assert.deepEqual(await log(), ["step"], "fixture: the first tap is a step that reveals a hidden button");
    await wait(150);
    assert.equal(await p.evaluate(([x, y]) => (document.elementFromPoint(x, y).closest("button") || {}).textContent, A), "B",
      "fixture: the REVEALED button must be under the finger, or the echo lands on nothing and this passes vacuously");
    assert.equal(await p.evaluate(() => document.querySelector("#screen-echo-reveal .echo-reveal__b").isConnected), true,
      "fixture: the revealed button must have EXISTED all along — that is the case a DOM-presence snapshot calls known");
    await tap(A);
    assert.deepEqual(await log(), [],
      "rule 3: an echo landing on a button that was HIDDEN when the first tap began must be swallowed — it was not on screen, so nobody aimed at it (here it would finish the game unseen)");
    await wait(500); await tap(A);
    assert.deepEqual((await log()).filter((x) => x === "b"), ["b"], "a deliberate tap on the revealed button after the pause must get through");

    // RULE 4
    await open("echo-r4");
    r = await echo(await at("#screen-echo-r4 .choice"));
    assert.deepEqual(r.first, ["step"], "fixture: the first tap is an accepted step");
    assert.deepEqual(r.echo, [],
      "rule 4: an echo of the SAME button that is no longer the correct tap must be swallowed — a hammered correct answer is not a wrong one");
    await wait(250); await tap(await at("#screen-echo-r4 .choice"));
    assert.deepEqual(await log(), [],
      "rule 4: a hammer STREAK stays swallowed — each swallowed echo refreshes the last tap, so 400ms after the answer (250 after its echo) is still the same hand");

    // EXEMPTION: the pump
    await open("echo-pump");
    r = await echo(await at("#screen-echo-pump .choice"));
    assert.deepEqual([...r.first, ...r.echo], ["pump", "pump"],
      "a button that is STILL the correct next tap ([data-correct]) must take a fast second tap — two pumps are two pumps");

    // EXEMPTION: the toy, even the instant it wins
    await open("echo-toy");
    r = await echo(await at("#screen-echo-toy .choice"));
    assert.deepEqual(r.first.filter((x) => x === "toy"), ["toy"], "fixture: the toy plays");
    assert.deepEqual(r.echo.filter((x) => x === "toy"), ["toy"],
      "a TOY ([data-toy]) is never deafened — its play is rapid tapping, even the instant it wins");

    // WIN: the echo of the answer that won the game
    await open("echo-win");
    const W = await at("#screen-echo-win .choice");
    await tap(W);
    assert.equal(await p.evaluate(() => document.getElementById("screen-echo-win").dataset.won), "1", "fixture: the game is won");
    await log();
    await wait(150);
    assert.deepEqual(await p.evaluate(([x, y]) => {
      const c = document.elementFromPoint(x, y).closest(".choice");
      return [!!c, !!(c && c.dataset.correct)];
    }, W), [true, false],
      "a won game takes its flags DOWN: the winning answer is still under the finger, and no longer the correct next tap");
    await tap(W);
    assert.deepEqual((await log()).filter((x) => x === "answer"), [],
      "a win's ECHO on the very answer that won must be swallowed (held twice over: the closed board, and the window win() opens)");
    await wait(600); await tap(W);
    assert.deepEqual(await log(), [],
      "a DELIBERATE tap on the finished board (750ms after the win: no echo) must do nothing — no second answer, and never 'try again' to a child who has won");
    // AGAIN: nor may it land on the Again button the win revealed
    const again = await at("#screen-echo-win .game__again");
    await wait(150); await tap(again);
    assert.equal(await p.evaluate(() => document.getElementById("screen-echo-win").dataset.won), "1",
      "a win's ECHO must not press the Again button it just revealed — that throws the celebration away");
    await wait(500); await tap(again);
    assert.equal(await p.evaluate(() => document.getElementById("screen-echo-win").dataset.won || ""), "",
      "a deliberate tap on Again after the pause must restart the game");

    // WIN AFTER A BEAT: Again appears with no recent tap to echo
    await open("echo-win-after");
    await tap(await at("#screen-echo-win-after .choice"));
    assert.deepEqual(await log(), ["answer", "goodCue"], "fixture: the last answer is in, and heard; the win waits for its beat");
    await wait(650);
    assert.equal(await p.evaluate(() => document.getElementById("screen-echo-win-after").dataset.won), "1", "fixture: the beat is over and the game is won");
    await log();
    const againAfter = await at("#screen-echo-win-after .game__again");
    await tap(againAfter); // 50ms after Again appeared, 650ms after the last tap: not an echo by rules 3 or 4
    assert.equal(await p.evaluate(() => document.getElementById("screen-echo-win-after").dataset.won), "1",
      "a tap on Again 50ms after a DEFERRED win revealed it must be swallowed — nobody aimed at it, and only the window win() opens can see that (no tap in the last 350ms)");
    await wait(500); await tap(againAfter);
    assert.equal(await p.evaluate(() => document.getElementById("screen-echo-win-after").dataset.won || ""), "",
      "a deliberate tap on Again after the pause must restart the game");

    assert.deepEqual(errs, [], "no page errors while echoing");
  } finally {
    await ctx.close();
  }
});

test("an ANSWERED round is over: api.nextRound closes its board, and the next round waits for the child", async () => {
  // MEASURED 2026-09 before api.nextRound existed: 39 places answered a round
  // and built the next one behind their own timer, and through that beat the
  // answered board stayed LIVE — 23 games said "try again" to a deliberate tap
  // on it (a child who had just got it right), 15 left the winning answer
  // flagged for the harness, 23 ran the next round on a HIDDEN screen when the
  // child pressed 🏠 inside the beat, and Duck Pond (an api.later) left him on
  // the answered board when he came back. After a WIN it was worse: 159 of 240
  // games said "try again" to a tap on the finished board. This fixture pins
  // each property of the one owner on a paused clock (the gaps are the claim):
  // a closed board answers nothing, whoever taps it; its flags come down; the
  // beat pauses while the screen is hidden and ends the moment he is back; a
  // win after a beat is RECORDED at the tap and celebrated after it; a won
  // game's board answers nothing either.
  const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  try {
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL, { waitUntil: "load" });
    await p.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await p.evaluate(() => {
      const F = window.JoshFramework, A = window.JoshAudio;
      window.__log = [];
      for (const k of ["goodCue", "winCue", "bumpCue"]) {
        const real = A[k];
        A[k] = function () { window.__log.push(k); return real && real.apply(this, arguments); };
      }
      // Three rounds of three chips, the answer always A. A round ends with a
      // beat (nextRound, 800ms); the last with a win after a beat (after: 600).
      document.getElementById("screens").appendChild(F.buildGameScreen({
        id: "ro-game", icon: "🧪", title: "ro-game", skill: "round-over fixture",
        start(api) {
          let round = 0;
          function newRound() {
            api.clear();
            window.__log.push("round " + (round + 1));
            ["A", "B", "C"].forEach((label) => {
              const b = api.el("button", { class: "choice tap", type: "button", text: label, aria: { label }, dataset: label === "A" ? { correct: "1" } : {} });
              b.addEventListener("click", () => {
                if (label !== "A") { api.tryAgain(b); return; }
                round += 1;
                window.__log.push("answer");
                if (round >= 3) api.win({ say: "done", after: 600 });
                else { api.roundWin(); api.nextRound(newRound, 800); }
              });
              api.stage.appendChild(b);
            });
            api.setPrompt("tap A", []);
          }
          newRound();
        },
      }));
    });
    const S = "#screen-ro-game";
    const at = (label) => p.evaluate(([s, l]) => {
      const r = document.querySelector(s + ' .choice[aria-label="' + l + '"]').getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, [S, label]);
    const tap = ([x, y]) => p.mouse.click(x, y);
    const wait = (ms) => p.clock.runFor(ms);
    const log = () => p.evaluate(() => window.__log.splice(0));
    const state = () => p.evaluate((s) => {
      const el = document.querySelector(s);
      return { closed: el.dataset.closed === "1", flags: el.querySelectorAll(".game__stage [data-correct]").length, won: el.dataset.won === "1" };
    }, S);
    const go = async (hash) => {
      await p.evaluate((h) => { location.hash = h; }, hash);
      if (hash === "#ro-game") await p.locator(S).waitFor({ state: "visible" });
    };

    await go("#ro-game");
    assert.deepEqual(await log(), ["round 1"], "fixture: the game opens on round 1");

    // ROUND 1 is answered: its board closes at once
    const B1 = await at("B");
    await tap(await at("A"));
    assert.deepEqual(await log(), ["answer", "goodCue"], "fixture: A answers round 1");
    assert.deepEqual(await state(), { closed: true, flags: 0, won: false },
      "an answered round's board CLOSES at once, and every [data-correct] on it comes down — nothing on it is the next tap any more");
    await wait(500); // past the echo window: a DELIBERATE second tap, inside the beat
    await tap(B1);
    assert.deepEqual(await log(), [],
      "a deliberate tap on a WRONG chip of the answered board (500ms: no echo, inside the beat) must do nothing — never 'try again' for a round he has just won");
    await p.evaluate((s) => document.querySelector(s + ' .choice[aria-label="A"]').click(), S);
    assert.deepEqual(await log(), [],
      "a SYNTHETIC click on the answer that won must do nothing either — the board is closed to everyone, so a harness cannot win the round twice");
    await p.focus(S + ' .choice[aria-label="B"]');
    await p.keyboard.press("Enter");
    assert.deepEqual(await log(), [], "…and to a keyboard");
    await wait(300); // 800ms: the beat is over
    assert.deepEqual(await log(), ["round 2"], "the next round follows the beat");
    assert.deepEqual(await state(), { closed: false, flags: 1, won: false }, "the new round's board is OPEN, with its answer flagged");
    await wait(400);
    await tap(await at("B"));
    assert.deepEqual(await log(), ["bumpCue"], "a wrong tap on the NEW round is a gentle try-again — the closure ends when the next round begins");

    // ROUND 2 is answered, and he leaves inside the beat
    await wait(400);
    await tap(await at("A"));
    assert.deepEqual(await log(), ["answer", "goodCue"], "fixture: A answers round 2");
    const answered = await p.evaluate((s) => document.querySelector(s + " .game__stage").innerHTML, S);
    await wait(200);
    await go("#home");
    await wait(3000);
    assert.equal(await p.evaluate((s) => document.querySelector(s + " .game__stage").innerHTML, S), answered,
      "a round must not advance on a HIDDEN screen — the beat waits while he is away");
    assert.deepEqual(await log(), [], "…and nothing at all happens while he is away");
    await go("#ro-game");
    assert.deepEqual(await log(), ["round 3"],
      "coming back ends the answered round AT ONCE — its beat is long over, and he must never be stranded on the answered board");
    assert.deepEqual(await state(), { closed: false, flags: 1, won: false }, "…and he is on an open board");

    // ROUND 3 wins the game after a beat: recorded at the tap
    await wait(400);
    await tap(await at("A"));
    assert.deepEqual(await log(), ["answer", "goodCue"], "the last answer is in: it rings at the tap, and the party (its jingle too) waits for the beat");
    assert.equal(await p.evaluate(() => localStorage.getItem("josh-won-ro-game")), "1",
      "a win after a beat is RECORDED at the tap — he earned it, and keeps the sticker even if he never sees the party");
    assert.deepEqual(await state(), { closed: true, flags: 0, won: false }, "…the board is closed through the beat, and the party has not started");
    await wait(100);
    await go("#home");
    await wait(2000);
    assert.deepEqual(await log(), [], "the party waits for him: no jingle for a screen he has left");
    await go("#ro-game");
    assert.deepEqual(await log(), ["winCue"], "…and it plays the moment he comes back");
    assert.equal((await state()).won, true, "the game is won");

    // a WON game's board answers nothing
    await wait(600);
    await tap(await at("B"));
    assert.deepEqual(await log(), [], "a tap on the FINISHED board does nothing — never 'try again' to a child who has won");
    await wait(400);
    await tap(await p.evaluate((s) => {
      const r = document.querySelector(s + " .game__again").getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, S));
    assert.deepEqual(await log(), ["round 1"], "Again starts a fresh game");
    assert.deepEqual(await state(), { closed: false, flags: 1, won: false }, "…on an OPEN board");

    assert.deepEqual(errs, [], "no page errors");
  } finally {
    await ctx.close();
  }
});

test("EVERY game: an answered round answers nothing, and its next round waits for the child", async () => {
  // The fixture above pins api.nextRound's contract; this proves every REAL
  // game keeps it, derived from the registry so a new game is checked the day
  // it lands. For each game the first round is won through the [data-correct]
  // contract (synthetic clicks), and then — unless the next round began in the
  // same task (its prompt was set) — the round is OVER and nothing has taken
  // its place:
  //   • 450ms later (past the echo window: a deliberate tap, not an echo), a
  //     REAL tap on the answered board must do nothing — not "try again", not
  //     a second round (measured before the fix: 23 games said "try again",
  //     and Piggy Bank's full piggy did the same while it waited on Next);
  //   • if nothing on the board is the next tap (no Next ▶ appeared), the
  //     board must be CLOSED (screen.dataset.closed) with no flag still up
  //     (measured: 15 games left the winning answer flagged);
  //   • a closed round's end survives navigation: leaving inside the beat
  //     must not advance the hidden screen (measured: 23 games did), and
  //     coming back must end the round at once (Duck Pond stranded him).
  // A paused fake clock keeps every gap exact on a loaded runner.
  const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  try {
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL, { waitUntil: "load" });
    await p.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await p.evaluate(() => {
      const A = window.JoshAudio;
      window.__n = { good: 0, win: 0, bump: 0 };
      for (const [k, c] of [["goodCue", "good"], ["winCue", "win"], ["bumpCue", "bump"]]) {
        const real = A[k];
        A[k] = function () { window.__n[c]++; return real && real.apply(this, arguments); };
      }
    });
    const ids = await p.evaluate(() => (window.JoshGames || []).map((g) => g.id));
    assert.ok(ids.length >= 200, `the registry must be walked (saw ${ids.length})`);
    const bad = [];
    let over = 0, tapped = 0, left = 0;
    for (const id of ids) {
      await p.evaluate((i) => { location.hash = "#" + i; }, id);
      const screen = p.locator(`#screen-${id}`);
      await screen.waitFor({ state: "visible" });
      for (let i = 0; i < 300; i++) {
        const r = await screen.evaluate((el) => {
          if (el.dataset.won === "1") return { won: true };
          const t = el.querySelector('[data-correct="1"]');
          if (!t) return { none: true };
          const stage = el.querySelector(".game__stage");
          const prompt = el.querySelector(".game__prompt-text") || el.querySelector(".game__prompt");
          const board = [...stage.querySelectorAll("button, [role=button]")];
          const mo = new MutationObserver(() => {});
          if (prompt) mo.observe(prompt, { childList: true, characterData: true, subtree: true });
          const n = window.__n, before = n.good;
          t.click();
          const prompted = mo.takeRecords().length > 0;
          mo.disconnect();
          if (!(n.good > before) || el.dataset.won === "1") return { step: true };
          // this tap WON a round
          window.__board = board.filter((x) => x !== t && !x.contains(t) && !t.contains(x) && !x.closest("[data-toy]"));
          window.__winner = t;
          window.__html = stage.innerHTML;
          // a blank the round asked about, still showing its question mark (the
          // one on Listen & Answer's card says "listen", there is nothing to fill)
          const blanks = [];
          const tw = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
          for (let x; (x = tw.nextNode());) {
            if (/^(❓|\?|？|_)$|= ?\?$|\?元$/.test(x.data.trim()) && x.parentElement.getClientRects().length && !x.parentElement.closest(".listen__qmark")) blanks.push(x.data.trim());
          }
          // the last dot of a letter he is writing goes with the tap: what he got
          // right is the whole letter, there on the paper
          // (…and the last stroke of 福: the brush is on its way with it, and the twelve before it stay)
          const drew = [...stage.querySelectorAll(".tr--done .tr__ink")].some((x) => (x.getAttribute("d") || "").length > 4 && x.getClientRects().length)
            || [...stage.querySelectorAll(".tr--fu .tr__dry")].filter((x) => x.style.visibility !== "hidden" && x.getClientRects().length).length === 12;
          return {
            over: !prompted, toy: !!t.closest("[data-toy]"), blanks,
            seen: drew || (t.isConnected && t.getClientRects().length > 0), lit: drew || t.classList.contains("is-right"),
            next: [...stage.querySelectorAll('[data-correct="1"]')].some((x) => x !== t),
            closed: el.dataset.closed === "1",
            label: String(t.getAttribute("aria-label") || t.textContent || "").trim().slice(0, 24),
          };
        });
        if (r.won) break;
        // nothing flagged yet (a demo to watch, a line-up drifting in): wait in
        // bigger steps; an accepted step flags its successor at once
        if (r.none) { await p.clock.runFor(250); continue; }
        if (r.step) { await p.clock.runFor(60); continue; }
        // The next round began in the same tap. In 2026-12 that was still 130
        // games: the board changed under his finger, and nothing ever showed him
        // which card had been right. (A game ends every round the same way, so
        // its first round is the claim.)
        if (!r.over) { bad.push(`${id}: the tap on "${r.label}" won a round and set the NEXT question at once — he never sees what he got right (end it with api.nextRound)`); break; }
        if (r.closed) {
          if (!r.seen) bad.push(`${id}: "${r.label}" was the right answer and vanished with the tap`);
          else if (!r.lit) bad.push(`${id}: the right answer "${r.label}" is not marked (is-right) on the finished board`);
          if (r.blanks.length) bad.push(`${id}: the round is answered and its blank still reads "${r.blanks[0]}" — put his answer in it`);
        }
        over += 1;
        await p.clock.runFor(450);
        const g = await screen.evaluate((el) => {
          const stage = el.querySelector(".game__stage");
          const up = (window.__board || []).filter((x) => x.isConnected && x.getClientRects().length && !x.disabled && x.dataset.correct !== "1");
          const w = window.__winner, stale = !!(w && w.isConnected && w.getClientRects().length && w.dataset.correct === "1");
          if (!up.length) return { gone: true, closed: el.dataset.closed === "1", stale };
          const x = up[Math.floor(up.length / 2)];
          x.scrollIntoView({ block: "center" });
          const rc = x.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
          const u = document.elementFromPoint(cx, cy);
          return {
            x: cx, y: cy, ok: !!u && (u === x || x.contains(u)), closed: el.dataset.closed === "1", stale,
            label: String(x.getAttribute("aria-label") || x.textContent || "").trim().slice(0, 24), n: Object.assign({}, window.__n),
          };
        });
        if (!r.next && !g.gone && !g.closed) bad.push(`${id}: after "${r.label}" won a round, its board is still OPEN with no next round — end the round with api.nextRound`);
        if (g.stale) bad.push(`${id}: after "${r.label}" won a round, that answer is STILL flagged [data-correct] 450ms later — the harness can win the round again`);
        if (!g.gone && g.ok) {
          await p.mouse.click(g.x, g.y);
          tapped += 1;
          const a = await p.evaluate(() => Object.assign({}, window.__n));
          if (a.bump > g.n.bump) bad.push(`${id}: after "${r.label}" won a round, a deliberate tap on "${g.label}" was called WRONG`);
          if (a.good + a.win > g.n.good + g.n.win) bad.push(`${id}: after "${r.label}" won a round, a tap on "${g.label}" COUNTED another round`);
        }
        if (g.closed) {
          // Leave inside the beat, and come back. "The round ended" is read off
          // the closure lifting or the prompt being set — NOT off the stage
          // changing, because a round's cosmetic timers (a 💞 that fades, tiles
          // that light in turn) rightly keep running on a hidden screen.
          await screen.evaluate((el) => {
            const prompt = el.querySelector(".game__prompt-text") || el.querySelector(".game__prompt");
            window.__prompted = false;
            window.__pmo = new MutationObserver(() => { window.__prompted = true; });
            if (prompt) window.__pmo.observe(prompt, { childList: true, characterData: true, subtree: true });
          });
          await p.evaluate(() => { location.hash = "#home"; });
          await p.clock.runFor(1500); // longer than any beat (the longest is 1000ms)
          const hidden = await screen.evaluate((el) => ({ ended: el.dataset.closed !== "1" || window.__prompted }));
          await p.evaluate((i) => { location.hash = "#" + i; }, id);
          await screen.waitFor({ state: "visible" });
          const back = await screen.evaluate((el) => { window.__pmo.disconnect(); return { closed: el.dataset.closed === "1" && el.dataset.won !== "1" }; }); // (a win that waited for its beat: the party is on, and its board stays shut)
          left += 1;
          if (hidden.ended) bad.push(`${id}: the answered round ENDED on a HIDDEN screen — a round's end must wait for the child`);
          if (back.closed) bad.push(`${id}: coming back after leaving inside the beat left him on the ANSWERED board — the round must end the moment he returns`);
        }
        break; // one round per game is the claim
      }
    }
    assert.deepEqual(bad, [], "a round that is over must answer nothing and wait for the child:\n" + bad.join("\n"));
    // A walk that reached no round ends proves nothing. MEASURED on the shipped
    // 240: 44 first rounds end without starting the next at once, 34 answered
    // boards are tapped, 28 games are left and returned to inside a beat; since
    // every game ends its rounds with a beat (2026-12) those are about 200, 180
    // and 200. The floors sit well under that, and fail if the driving stops
    // reaching them.
    assert.ok(over >= 150, `only ${over} games had a round end that did not start the next at once — the walk is not reaching them`);
    assert.ok(tapped >= 120, `only ${tapped} answered boards were tapped`);
    assert.ok(left >= 150, `only ${left} games were left and returned to inside a beat`);
    assert.deepEqual(errs, [], "no page errors");
  } finally {
    await ctx.close();
  }
});

test("EVERY game ignores the hammer's echo, and still takes a deliberate tap", async () => {
  // The fixture test above proves each rule on a game built for it; this proves
  // them on the REAL ones, derived from the registry so a new game is checked the
  // day it lands. MEASURED 2026-09 before the guard: a second tap 150ms after a
  // correct one misbehaved in 173 of 240 games. Per game:
  //   • the first round WON by a tap is echoed 150ms later, exactly where the
  //     finger was (page.mouse — only a trusted tap can be an echo). The echo
  //     must be swallowed and do NOTHING: no second round, no "try again", no
  //     restart;
  //   • the first accepted STEP that does not win a round gets the same echo and
  //     must not be called wrong (a repeat that is still the correct next tap —
  //     a pump, a coin — may count, because two taps there are two answers);
  //   • after the echo, the next round's answer, tapped after a pause like a
  //     child who looked at it, must get THROUGH — the guard must never leave a
  //     game deaf.
  // A paused fake clock keeps every gap exact on a loaded runner (see the
  // fixture test); the game is driven through the [data-correct] contract.
  const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  try {
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL, { waitUntil: "load" });
    await p.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await p.evaluate(() => {
      const A = window.JoshAudio;
      window.__n = { good: 0, win: 0, bump: 0, reach: 0 };
      for (const [k, c] of [["goodCue", "good"], ["winCue", "win"], ["bumpCue", "bump"]]) {
        const real = A[k];
        A[k] = function () { window.__n[c]++; return real && real.apply(this, arguments); };
      }
    });
    const ids = await p.evaluate(() => (window.JoshGames || []).map((g) => g.id));
    assert.ok(ids.length >= 200, `the registry must be walked (saw ${ids.length})`);
    const counts = () => p.evaluate(() => Object.assign({}, window.__n));
    const bad = [];
    let echoed = 0, stepped = 0, deliberate = 0;
    for (const id of ids) {
      await p.evaluate((i) => { location.hash = "#" + i; }, id);
      const screen = p.locator(`#screen-${id}`);
      await screen.waitFor({ state: "visible" });
      await screen.evaluate((el) => {
        window.__done = null;
        if (el.__reachHook) return;
        el.__reachHook = true;
        // a capture listener INSIDE the screen runs after the screen's own
        // capture guard, so it counts only a tap the guard let through
        for (const s of [".game__stage", ".game__foot"]) {
          el.querySelector(s).addEventListener("click", () => { window.__n.reach++; }, true);
        }
      });
      await p.clock.runFor(500); // nothing below is an echo of the opening
      let echo = false, step = false, delib = false, waited = 0;
      for (let i = 0; i < 300 && !(echo && step && delib); i++) {
        if (echo && !delib) {
          // the NEXT round's answer, after a pause: never the answer that just won
          await p.clock.runFor(450);
          const t = await screen.evaluate((el) => {
            if (el.dataset.won === "1") return { won: true };
            const d = window.__done;
            const n = [...el.querySelectorAll('[data-correct="1"]')]
              .find((x) => !(d && (x === d || x.contains(d) || d.contains(x))));
            if (!n) return { none: true };
            n.scrollIntoView({ block: "center" });
            const r = n.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            const u = document.elementFromPoint(x, y);
            return { x, y, ok: !!u && (u === n || n.contains(u)), label: String(n.getAttribute("aria-label") || n.textContent || "").trim().slice(0, 30) };
          });
          if (t.won) { delib = true; continue; } // the echoed round was the last one
          if (t.none) {
            waited += 450;
            // a reused answer: the next round has had every chance to begin
            if (waited > 1600) await screen.evaluate(() => { window.__done = null; });
            continue;
          }
          delib = true;
          if (!t.ok) continue;
          const before = await counts();
          await p.mouse.click(t.x, t.y);
          const after = await counts();
          deliberate += 1;
          if (after.reach === before.reach) bad.push(`${id}: a deliberate tap on the next round's answer ("${t.label}") was SWALLOWED — the guard made the game deaf`);
          await p.clock.runFor(450);
          continue;
        }
        const r = await screen.evaluate((el) => {
          if (el.dataset.won === "1") return { won: true };
          let t = el.querySelector('[data-correct="1"]');
          const toy = !t;
          if (!t) t = el.querySelector("[data-toy]");
          if (!t) return { none: true };
          if (toy) { t.click(); return { toy: true }; }
          t.scrollIntoView({ block: "center" });
          const rc = t.getBoundingClientRect(), x = rc.left + rc.width / 2, y = rc.top + rc.height / 2;
          const u = document.elementFromPoint(x, y);
          const n = window.__n, before = n.good + n.win;
          t.click();
          const won1 = n.good + n.win > before;
          if (won1) window.__done = t;
          return { x, y, won1, ok: !!u && (u === t || t.contains(u)), label: String(t.getAttribute("aria-label") || t.textContent || "").trim().slice(0, 30) };
        });
        if (r.won) break;
        if (r.none || r.toy) { await p.clock.runFor(50); continue; }
        if (!r.ok || (r.won1 ? echo : step)) { await p.clock.runFor(r.won1 ? 450 : 50); continue; }
        await p.clock.runFor(150);
        const pre = await screen.evaluate((el, [x, y]) => {
          const h = document.elementFromPoint(x, y);
          const onBoard = !!h && el.contains(h) && !el.querySelector(".game__bar").contains(h) && !h.closest("[data-toy]");
          return { onBoard, flagged: !!(h && h.closest('[data-correct="1"]')), n: Object.assign({}, window.__n) };
        }, [r.x, r.y]);
        if (!pre.onBoard) { await p.clock.runFor(450); continue; }
        await p.mouse.click(r.x, r.y);
        const post = await counts(), b = pre.n;
        const through = post.reach > b.reach, again = post.good + post.win > b.good + b.win, called = post.bump > b.bump;
        if (r.won1) {
          echo = true; echoed += 1;
          if (through || again || called) {
            bad.push(`${id}: the echo of the tap that WON a round ("${r.label}") ${[through && "got through the guard", again && "answered again", called && "was called wrong"].filter(Boolean).join(", ")}`);
          }
        } else {
          step = true; stepped += 1;
          if (called || (again && !pre.flagged)) {
            bad.push(`${id}: the echo of an accepted step ("${r.label}") ${called ? "was called wrong" : "answered something that was not the next tap"}`);
          }
        }
        await p.clock.runFor(450);
      }
    }
    assert.deepEqual(bad, [], "the hammer's echo must be harmless in every game, and a deliberate tap must always get through:\n" + bad.join("\n"));
    // A walk that echoed nothing proves nothing: the floors sit well under what
    // the shipped 240 measure, and fail if the driving stops reaching the board.
    assert.ok(echoed >= 150, `only ${echoed} games had the echo of a WINNING tap checked — the walk is not reaching the board`);
    assert.ok(deliberate >= 100, `only ${deliberate} deliberate taps were checked`);
    assert.ok(stepped >= 20, `only ${stepped} games had the echo of an accepted STEP checked`);
    assert.deepEqual(errs, [], "no page errors while echoing");
  } finally {
    await ctx.close();
  }
});

test("a celebration never fires on a screen the player has already left", async () => {
  // MEASURED 2026-08. framework.js gated winCue/goodCue/bumpCue and every spoken
  // line on `!screen.hidden` — and left the two lines BETWEEN them, FX.confetti()
  // and FX.stars(), ungated. Four games defer their win behind a raw setTimeout
  // (300-650ms) whose `isConnected` guard can never be false, because route()
  // only HIDES a screen. So: tap the last answer, press 🏠 inside the delay, and
  // full-screen confetti + stars rain over the launcher. All four leaked; the
  // fix is ONE `live()` predicate that every cue goes through.
  //
  // Two earlier versions of this measurement found NOTHING, both for fixture
  // reasons worth remembering: one navigated home only after dataset.won had
  // flipped (after the deferred win had fired), and one guessed at "the last
  // tap" with a heuristic that fires in round 1 of a 4-round game. Don't guess —
  // leave after EVERY tap, wait out the longest deferral, and come back.
  const DEFERRED_WIN = ["color-number", "drive-home", "how-tall", "sink-float"];
  for (const id of DEFERRED_WIN) {
    await openGame(id);
    await page.evaluate(() => {
      const FX = window.JoshEffects;
      window.__LEAK = [];
      if (FX.__wrapped) return;
      FX.__wrapped = true;
      for (const name of ["confetti", "stars"]) {
        const real = FX[name];
        if (!real) continue;
        FX[name] = function (...a) {
          const vis = Array.from(document.querySelectorAll(".screen")).filter((s) => !s.hidden)
            .map((s) => s.id).join("+") || "(none)";
          window.__LEAK.push(name + " on " + vis);
          return real.apply(this, a);
        };
      }
    });
    const leaks = [];
    let won = false;
    for (let i = 0; i < 90 && !won; i++) {
      // Tap and leave in ONE evaluate — a round trip would eat most of a 300ms
      // deferral and the window under test would close before we got there.
      const acted = await page.evaluate((g) => {
        const el = document.querySelector("#screen-" + g);
        if (!el || el.dataset.won === "1") return "won";
        const t = el.querySelector('[data-correct="1"]') || el.querySelector("[data-toy]");
        if (!t) return "none";
        window.__LEAK = [];
        t.click();
        location.hash = "#home";
        return "tapped";
      }, id);
      if (acted === "won") break;
      if (acted === "none") { await page.waitForTimeout(30); continue; }
      await page.waitForTimeout(750); // outlasts the longest deferral (650ms)
      for (const s of await page.evaluate((g) =>
        (window.__LEAK || []).filter((x) => x.indexOf("screen-" + g) === -1), id)) {
        if (leaks.indexOf(s) === -1) leaks.push(s);
      }
      await page.evaluate((g) => { location.hash = "#" + g; }, id);
      await page.waitForTimeout(60);
      won = await page.evaluate((g) => document.querySelector("#screen-" + g).dataset.won === "1", id);
    }
    assert.ok(won, `"${id}" must still finish when the player keeps stepping out`);
    assert.deepEqual(leaks, [], `"${id}" celebrated on a screen the player had left: ${leaks.join(", ")}`);
  }
});

// ================= 华丽的世界 (grandma's world) =================

test("华丽 entry: her world opens directly from the front door — no gate, greeted by name", async () => {
  // The old Chinese name gate was removed by request (2026-07): the 👵🏻 tile
  // (and a plain #hl-home deep link) opens her red-gold world immediately.
  await page.evaluate(() => { location.hash = ""; });
  await page.locator("#screen-start").waitFor({ state: "visible" });
  await page.locator("#start-hl").click();
  await page.locator("#screen-hl-home").waitFor({ state: "visible", timeout: 15000 });
  assert.equal(await page.locator(".hl-gate").count(), 0, "no name gate exists any more");
  assert.ok(await page.evaluate(() => document.body.classList.contains("hl-mode")), "her world turns on the red-gold theme");
  const hello = await page.locator(".hl-hello").textContent();
  assert.ok(hello.includes("华丽"), "the home screen greets her by name");
});

test("华丽 home: 7 categories + surprise + sticker tiles; a category lists her games", async () => {
  const catTiles = await page.locator("#screen-hl-home .tile--cat").count();
  assert.equal(catTiles, 7, "all 7 of her categories have tiles");
  assert.equal(await page.locator("#screen-hl-home .tile--surprise").count(), 1);
  assert.equal(await page.locator("#screen-hl-home .tile--stickers").count(), 1);

  const firstCat = page.locator("#screen-hl-home .tile--cat").first();
  const catId = await firstCat.getAttribute("data-cat");
  await firstCat.click();
  await page.locator(`#screen-hl-cat-${catId}`).waitFor({ state: "visible", timeout: 15000 });
  const gameTiles = await page.locator(`#screen-hl-cat-${catId} .tile[data-go]`).count();
  assert.ok(gameTiles >= 4, `her ${catId} category should list several games, got ${gameTiles}`);
  // Every tile in her world routes to an hl- game.
  const gos = await page.evaluate((id) =>
    [...document.querySelectorAll(`#screen-hl-cat-${id} .tile[data-go]`)].map((t) => t.dataset.go), catId);
  for (const g of gos) assert.match(g, /^hl-/, `tile ${g} in her category must be an hl- game`);
});

test("华丽 world spans 40 games across her 7 categories, all Chinese-titled", async () => {
  const info = await page.evaluate(() => {
    const hl = (window.JoshGames || []).filter((g) => g.hl);
    const byCat = {};
    hl.forEach((g) => { byCat[g.hlCat] = (byCat[g.hlCat] || 0) + 1; });
    return {
      count: hl.length,
      byCat,
      allZh: hl.every((g) => g.lang === "zh"),
      allPrefixed: hl.every((g) => g.id.indexOf("hl-") === 0),
      allTitled: hl.every((g) => /[一-鿿]/.test(g.title)),
    };
  });
  assert.equal(info.count, 40, "her world must hold 40 games");
  assert.ok(info.allZh, "every hl game speaks Chinese (lang zh)");
  assert.ok(info.allPrefixed, "every hl game id is hl- prefixed");
  assert.ok(info.allTitled, "every hl game title is Chinese");
  for (const [cat, n] of Object.entries(info.byCat)) {
    assert.ok(n >= 4, `category ${cat} should hold >= 4 games, got ${n}`);
  }
});

test("华丽 game screens speak her language: zh chrome + Again label", async () => {
  await page.evaluate(() => { location.hash = "#hl-anton"; });
  const screen = page.locator("#screen-hl-anton");
  await screen.waitFor({ state: "visible", timeout: 15000 });
  assert.ok(await screen.evaluate((el) => el.classList.contains("game--hl")), "her screens carry the hl theme class");
  const again = await screen.locator(".game__again").evaluate((el) => el.textContent);
  assert.ok(again.includes("再来"), "the Again button reads 再来");
});

test("华丽: a quiz SAYS its own answer, and an ordinal is a word not a digit", async () => {
  // BEHAVIOURAL PASS 2026-08 — the tap-harness proves a game is winnable, never
  // that its instruction makes sense, so all 40 of her games were driven with
  // JoshAudio.say captured and every line READ. Two games were speaking less
  // than they should: 月亮圆缺 was the one quiz that never restated its answer
  // (its siblings all say "对！是兔！" / "西瓜是夏天的"), so the game about
  // moon phases never once named a phase; and 描福字 spoke the bare numeral it
  // prints in the dot — the digit-shaped cousin of speaking a picture.
  const said = async (id, taps) => {
    await openGame(id);
    await page.evaluate(() => {
      const A = window.JoshAudio;
      if (!A.__cap) { A.__cap = A.say.bind(A); }
      window.__SAID = [];
      A.say = (t, o) => { window.__SAID.push(String(t)); return A.__cap(t, o); };
    });
    const screen = page.locator(`#screen-${id}`);
    for (let i = 0; i < taps; i++) {
      const ok = await page.evaluate((g) => {
        const t = document.querySelector("#screen-" + g + ' [data-correct="1"]');
        if (!t) return false;
        t.click(); return true;
      }, id);
      if (!ok) break;
      await page.waitForTimeout(60);
    }
    await screen.waitFor({ state: "visible" });
    return page.evaluate(() => window.__SAID.slice());
  };

  const NAMES = ["新月", "蛾眉月", "上弦月", "盈凸月", "满月"];
  const moon = await said("hl-moon", 1);
  assert.ok(moon.some((s) => NAMES.some((n) => s.includes(n))),
    `月亮圆缺 must NAME the phase it just filled in; heard: ${JSON.stringify(moon)}`);

  const fu = await said("hl-fu-trace", 2);
  assert.ok(fu.includes("第一笔，点"),
    `描福字 must say which stroke it is and what it is called, not a bare digit; heard: ${JSON.stringify(fu)}`);
  assert.ok(!fu.some((s) => /^\d+$/.test(s)),
    `描福字 must never speak a bare numeral; heard: ${JSON.stringify(fu)}`);
});

test("华丽 sticker book: one slot per hl game, filled by the wins, meter at 40", async () => {
  // The every-game harness earlier won ALL games (hers included).
  await page.evaluate(() => { location.hash = "#hl-stickers"; });
  await page.locator("#screen-hl-stickers").waitFor({ state: "visible", timeout: 15000 });
  const slots = await page.locator("#screen-hl-stickers .sticker-slot").count();
  assert.equal(slots, 40, "her book must hold exactly one slot per hl game");
  const won = await page.locator("#screen-hl-stickers .sticker-slot.is-won").count();
  assert.equal(won, 40, "after winning every game her book is full");
  const meter = await page.locator("#screen-hl-stickers .sticker-meter__text").textContent();
  assert.match(meter || "", /40\s*\/\s*40/, "her star meter reads 40 / 40");
  // A filled slot replays its game.
  const slot = page.locator("#screen-hl-stickers .sticker-slot.is-won").first();
  const gid = await slot.getAttribute("data-sticker");
  await slot.click();
  await page.locator(`#screen-${gid}`).waitFor({ state: "visible", timeout: 15000 });
});

test("华丽 nav: her home is openly deep-linkable, and a junk hash lands on the front door", async () => {
  // No gate: a plain #hl-home deep link opens her world (grandma can bookmark
  // it). A junk #hl-* hash must still clear to the front door WITHOUT painting
  // the red-gold theme over it (the junk-hash theme lesson).
  await page.evaluate(() => { location.hash = "#__renav"; });
  await page.waitForTimeout(50);
  await page.evaluate(() => { location.hash = "#hl-home"; });
  await page.locator("#screen-hl-home").waitFor({ state: "visible", timeout: 15000 });
  assert.ok(await page.evaluate(() => document.body.classList.contains("hl-mode")), "deep-linked hl-home paints her theme");
  await page.evaluate(() => { location.hash = "#hl-nonexistent"; });
  await page.waitForFunction(() => location.hash === "", null, { timeout: 15000 });
  await page.locator("#screen-start").waitFor({ state: "visible", timeout: 15000 });
  assert.ok(!(await page.evaluate(() => document.body.classList.contains("hl-mode"))), "a junk hl-* hash never leaves the theme painted");
});


test("AUDIT: hammer-tapping a toy never stacks confetti canvases (ONE shared canvas, capped pool)", async () => {
  // A toddler taps 40 times in a burst; each old burst() made a NEW full-screen
  // canvas + rAF loop (66 concurrent canvases, 59→14fps). The singleton keeps it
  // to at most one canvas total.
  await page.evaluate(() => { location.hash = "#bubbles"; });
  await page.locator("#screen-bubbles").waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(300);
  const counts = await page.evaluate(async () => {
    let maxCanvases = 0;
    for (let i = 0; i < 40; i++) {
      window.JoshEffects.confetti({ count: 30 });
      if (i % 5 === 0) await new Promise((r) => setTimeout(r, 16));
      maxCanvases = Math.max(maxCanvases, document.querySelectorAll("body > canvas").length);
    }
    return maxCanvases;
  });
  assert.ok(counts <= 1, `at most ONE shared confetti canvas may exist (saw ${counts})`);
});

test("AUDIT: a navigated-away game falls SILENT and stops advancing (api.later + speech gate)", async () => {
  // duck-add defers its next round until every animal has been counted, 2.3s at the most, after a correct answer. Hop away
  // inside that window: the hidden screen's timer must be cleared (prompt does
  // not change) and no utterance may be in flight after the route's cancel.
  // (At its own pace: this file plays at 0.03 of it, and 70ms is over before we have hopped.)
  await page.evaluate(() => { window.JoshFramework.pace = 1; location.hash = "#duck-add"; });
  await page.locator("#screen-duck-add").waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => document.querySelector("#screen-duck-add .game__prompt-text, #screen-duck-add .game__prompt")?.textContent || "");
  await page.locator('#screen-duck-add [data-correct]').first().click();
  await page.evaluate(() => { location.hash = "#home"; }); // hop home mid-defer
  await page.locator("#screen-home").waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(2500); // past the deferred newRound
  const after = await page.evaluate(() => document.querySelector("#screen-duck-add .game__prompt-text, #screen-duck-add .game__prompt")?.textContent || "");
  await page.evaluate(() => { window.JoshFramework.pace = 0.03; });
  assert.equal(after, before, "the hidden game must not advance its round after navigation (timer cleared)");
  const speaking = await page.evaluate(() => !!(window.speechSynthesis && window.speechSynthesis.speaking));
  assert.ok(!speaking, "no utterance may still be speaking after the route cancelled speech");
});

// (Dump Truck!'s bed filling and tipping, as pictures and as the drawing that
// stands in for them, is played with real taps in toys.test.js.)

test("[hidden] HIDES on every navigation screen and on the fort's", async () => {
  // The game screens are checked at open and at their win by the every-game
  // walk; this covers the rest of the app — the front door, Josh's home and
  // categories, the Sticker Book, 华丽's screens, and the fort's home and play
  // screens (which carried eleven per-class [hidden] patches of their own).
  // The list is DERIVED from the DOM's non-game screens, so a new screen is
  // walked the day it exists.
  const ids = await page.evaluate(() => [...document.querySelectorAll(".screen:not(.game)")].map((s) => s.id.replace(/^screen-/, "")));
  assert.ok(ids.length >= 15, `derived the navigation screens (saw ${ids.length}) — a broken query would make this vacuous`);
  const bad = [], seen = new Set();
  const visit = async () => {
    const vis = await page.evaluate(() => [...document.querySelectorAll(".screen")].filter((s) => !s.hidden).map((s) => s.id));
    vis.forEach((v) => seen.add(v));
    for (const x of await shownHidden()) bad.push(vis.join("+") + ": " + x);
  };
  for (const id of ids) {
    await page.evaluate((i) => { location.hash = "#__renav"; location.hash = i === "start" ? "" : "#" + i; }, id);
    await page.waitForTimeout(80);
    await visit();
  }
  // the fort's play screen, with a live run on it
  await page.evaluate(() => { location.hash = "#td-play"; });
  await page.locator("#screen-td-play").waitFor({ state: "visible" });
  await page.evaluate(() => window.__TD.newGame(1, { seed: 3 }));
  await page.evaluate(() => { location.hash = "#__renav"; location.hash = "#td-play"; });
  await page.locator("#screen-td-play").waitFor({ state: "visible" });
  await page.waitForTimeout(200);
  await visit();
  assert.ok(seen.size >= 15, `actually SHOWED the screens it walked (saw ${seen.size}) — a route that bounced everywhere would check nothing`);
  assert.ok(seen.has("screen-td-play"), "the fort's play screen was visited with a run on it");
  assert.deepEqual(bad, [], "an element with [hidden] still has a box on screen — a class set `display` and beat [hidden]");
  // leave no parked fort run behind for the tests after this one
  await page.evaluate(() => { location.hash = "#__renav"; location.hash = "#home"; });
  await page.evaluate(() => window.__TD && window.__TD.resetSave && window.__TD.resetSave());
});

test("last round's chips do not linger behind the next one (Who Hid?, Mix It!)", async () => {
  // Both games HIDE their answer chips while the next round is set up — the
  // line-up beat, the pouring — and `.choices` sets `display: grid`, so before
  // [hidden] had one owner the previous round's chips stayed ON SCREEN, the old
  // answer still flagged: a real tap on it during Who Hid?'s line-up counted a
  // round nobody had asked (measured). The every-game walk cannot reach that
  // window — its clicks win the next rounds through the still-visible chip
  // before the line-up starts — so this drives each game to it.
  const chipsAt = (sel) => page.evaluate((s) => {
    const n = document.querySelector(s);
    return { boxes: n.getClientRects().length, kids: n.children.length, flagged: n.querySelectorAll('[data-correct="1"]').length };
  }, sel);
  await openGame("who-hid");
  const again = page.locator("#screen-who-hid .game__again");
  if (await again.isVisible().catch(() => false)) { await page.waitForTimeout(400); await again.click(); }
  await page.waitForFunction(() => document.querySelector('#screen-who-hid .choices [data-correct="1"]'), null, { timeout: 5000 });
  await page.evaluate(() => document.querySelector('#screen-who-hid .choices [data-correct="1"]').click());
  await page.waitForTimeout(1100); // past the 900ms deferred round: round 2's line-up
  assert.ok(await page.evaluate(() => document.querySelector("#screen-who-hid .choices").hidden === true),
    "fixture: this must be round 2's line-up (only newRound hides the chips), before the cloud drifts in");
  assert.deepEqual(await chipsAt("#screen-who-hid .choices"), { boxes: 0, kids: 0, flagged: 0 },
    "Who Hid?: during the next round's line-up, last round's chips must be GONE — not on screen, and not lingering flagged");
  await openGame("color-mix");
  for (let k = 0; k < 2; k++) {
    await page.evaluate(() => document.querySelector('#screen-color-mix .mix__pot[data-correct="1"]').click());
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => document.querySelector('#screen-color-mix .mix__choices [data-correct="1"]').click());
  await page.waitForTimeout(100);
  assert.ok(await page.evaluate(() => !!document.querySelector('#screen-color-mix .mix__pot[data-correct="1"]')),
    "fixture: this must be the next round's pouring");
  assert.deepEqual(await chipsAt("#screen-color-mix .mix__choices"), { boxes: 0, kids: 0, flagged: 0 },
    "Mix It!: while the next round pours, last round's chips must be GONE — not on screen, and not lingering flagged");
});

test("ONE LIGHT: the shared gradients paint from the upper left, and stay inside the body", async () => {
  // The string guardrail in site.test.js proves the CONTRACT (one shared block,
  // alpha-only stops, every reference carries the ` none` fallback). Two things
  // it cannot see are pixel questions:
  //   1. is the gradient actually pointed the right way?
  //   2. does the light stay INSIDE the body it belongs to? `lit()` emits the
  //      flat fill and the highlight from ONE template precisely so a highlight
  //      can never drift off its shape — this is what proves that holds.
  //
  // (1) is deliberately measured on a NEUTRAL GREY SWATCH, not on a character:
  // the first attempt sampled "the upper left of the head", landed inside the
  // dark hair, and reported a confident -63 on art that was correct.
  //
  // What is NOT asserted here, on purpose: that a missing shared block degrades
  // to the flat drawing instead of a black blob. It is true, and the ` none`
  // fallback that guarantees it is pinned by the string guardrail — but the
  // mutation that removes the fallback still renders identically in Chromium,
  // which already treats an unresolved paint server as `none`. A pixel
  // assertion for it could not fail on the engine that runs it, and a test that
  // cannot fail is worse than no test.
  const out = await page.evaluate(async () => {
    const defs = document.querySelector(".jart-defs").innerHTML;
    const strip = (s) => String(s).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
    const draw = async (inner) => {
      const doc = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">' +
        defs + inner + "</svg>";
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res; img.onerror = () => rej(new Error("svg failed to load"));
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(doc);
      });
      const c = document.createElement("canvas"); c.width = c.height = 200;
      const g = c.getContext("2d");
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, 200, 200);
      g.drawImage(img, 0, 0, 200, 200);
      return g.getImageData(0, 0, 200, 200);
    };
    const at = (A, cx, cy, r) => {
      let s = 0, n = 0;
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        const i = (y * A.width + x) * 4;
        s += 0.2126 * A.data[i] + 0.7152 * A.data[i + 1] + 0.0722 * A.data[i + 2]; n++;
      }
      return s / n;
    };
    const res = {};
    for (const id of ["jart-lit", "jart-dome"]) {
      const A = await draw('<rect x="12" y="12" width="76" height="76" fill="#808080"/>' +
        '<rect x="12" y="12" width="76" height="76" fill="url(#' + id + ') none"/>');
      // both samples sit on the SAME grey, well inside the swatch, on the light axis
      res[id] = at(A, 68, 56, 14) - at(A, 132, 144, 14);
    }
    // Does the surface light stay inside its body? Compare the shipped art
    // against the SAME art with the surface passes neutralized. `jart-ground`
    // is left in BOTH — a contact shadow is deliberately ink on the floor,
    // outside the body, which is the whole point of it.
    const hero = strip(window.JoshArt.hero("#e23636"));
    const flat = await draw(hero.replace(/url\(#jart-(?:lit|dome)\)/g, "url(#none-here)"));
    const shipped = await draw(hero);
    let outside = 0, inside = 0;
    for (let i = 0; i < flat.data.length; i += 4) {
      const bg = flat.data[i] > 250 && flat.data[i + 1] > 250 && flat.data[i + 2] > 250;
      const changed = Math.abs(flat.data[i] - shipped.data[i]) > 6 ||
        Math.abs(flat.data[i + 1] - shipped.data[i + 1]) > 6 ||
        Math.abs(flat.data[i + 2] - shipped.data[i + 2]) > 6;
      if (changed) { if (bg) outside++; else inside++; }
    }
    res.outside = outside;
    res.inside = inside;
    return res;
  });
  assert.ok(out["jart-lit"] > 8,
    `the shared surface gradient must be brighter up-LEFT than down-right (delta ${out["jart-lit"].toFixed(1)})`);
  assert.ok(out["jart-dome"] > 8,
    `…and so must the dome, or two pictures side by side disagree about where the light is ` +
    `(delta ${out["jart-dome"].toFixed(1)})`);
  assert.ok(out.inside > 400,
    `the light must actually reach the drawing (only ${out.inside} pixels changed inside it)`);
  // A handful of pixels along an antialiased edge is inevitable; a highlight
  // that has drifted off its shape is hundreds.
  assert.ok(out.outside < 60,
    `the surface light must stay INSIDE the body it belongs to — ${out.outside} pixels of it ` +
    "landed on bare background, which is a highlight drawn from geometry that no longer matches " +
    "its body (exactly what lit()'s single template exists to prevent)");
});

test("AUDIO: every voice goes through the limiter, and the voice cap holds AND releases", async () => {
  // Every sound in all three worlds used to connect its oscillator straight to
  // `destination`, so simultaneous cues simply SUM with no headroom — and they
  // really do pile up: `die` fires once per kill with no throttle, so a mortar
  // splash that clears a group asks for a dozen voices in one tick on top of
  // `splash` and `shoot`. On a phone speaker that clips into a crackle.
  //   Two claims, and the SECOND is the one that is easy to get wrong: a cap
  // that never released would make the game go permanently silent, which is a
  // far worse bug than the pile-up it prevents. "It caps" and "it frees" are
  // different tests — the corpse-fx lesson, in the audio layer.
  await page.goto(baseURL);
  await page.waitForSelector("#screen-start", { state: "visible" });
  const out = await page.evaluate(async () => {
    // The suite stubs WebAudio to model iOS; the stub records the graph, so the
    // question "did anything bypass the bus?" is answerable without a real
    // context — and `__notes` already counts every oscillator that started.
    window.__notes = 0;
    window.__graph.toDestination = 0; window.__graph.comp = 0;
    localStorage.setItem("josh-muted", "0");
    const A = window.JoshAudio;
    A.setMuted(false);
    A.unlock();
    await new Promise((r) => setTimeout(r, 60));   // let the async resume land
    window.__notes = 0;
    // A burst far larger than the cap, all in one tick — the splash case.
    const BURST = 50;
    for (let i = 0; i < BURST; i++) A.tone(400 + i * 7, { duration: 0.05, gain: 0.05 });
    await new Promise((r) => setTimeout(r, 150));
    const capped = window.__notes;
    // …then let them finish and fire again: the cap must have RELEASED.
    await new Promise((r) => setTimeout(r, 1500));
    const before = window.__notes;
    for (let i = 0; i < 5; i++) A.tone(500, { duration: 0.05, gain: 0.05 });
    await new Promise((r) => setTimeout(r, 150));
    return {
      burst: BURST, capped, afterRelease: window.__notes - before,
      comp: window.__graph.comp, toDestination: window.__graph.toDestination,
    };
  });
  assert.ok(out.comp >= 1, "the master bus builds a limiter (a compressor) — without it overlapping cues clip");
  assert.equal(out.toDestination, 1,
    `exactly ONE node may reach the speaker (the bus); ${out.toDestination} did, so voices are bypassing the limiter`);
  assert.ok(out.capped > 0, "the burst made some sound at all");
  assert.ok(out.capped < out.burst,
    `a ${out.burst}-voice burst must be capped, not all played (got ${out.capped} notes)`);
  assert.ok(out.afterRelease >= 5,
    `the voice cap must RELEASE — after the burst finished, 5 fresh tones produced only ${out.afterRelease} notes, so the game would go quieter and quieter`);
});

test("a script that never arrives is NOTICED, not left to five downstream failures", async () => {
  // The half a fake page cannot prove. A live run went red on five assertions
  // about 华丽's world — all of them saying she had 20 games instead of 40 —
  // because exactly one of her two game files never arrived from the CDN edge.
  // Not one of the five named a script, and the deploy's own pre-flight had
  // fetched every versioned asset and got 200 for each seconds earlier, from a
  // different connection. `goto` resolves on `load`, and a `<script defer>`
  // whose fetch failed fires no error anybody is listening for.
  //
  // The RETRY POLICY is driven with a fake page in site.test.js; this is the
  // DETECTION: does a real DOM actually notice.
  const { missingScripts } = require("./helpers.js");

  // 1. The control, and the reason this is not a false-positive machine. It
  //    must be silent on the very page every other test in this file uses.
  const clean = await missingScripts(page);
  const total = await page.evaluate(() => document.querySelectorAll("script[src]").length);
  assert.ok(total >= 20, `fixture: the page must carry its real script set (saw ${total})`);
  assert.deepEqual(clean, [], `a healthy page must report nothing missing (got ${clean.join(", ")})`);

  // 2. The real failure, reproduced by blocking exactly the file that vanished.
  //    Its own context, so nothing else in this file inherits the route.
  const ctx = await browser.newContext({ serviceWorkers: "block" }); // (in Safari the app's own worker fetches it past the route, at the second try)
  try {
    await ctx.route("**/games-hl-a.js*", (r) => r.abort());
    const p2 = await ctx.newPage();
    let threw = "";
    const warn = console.warn; console.warn = () => {};
    try { await p2.goto(baseURL, { waitUntil: "load" }); } catch (e) { threw = String(e.message); }
    finally { console.warn = warn; }
    assert.match(threw, /games-hl-a\.js/,
      `a script that never arrived must be named, not inferred (threw: ${threw || "nothing"})`);
    // …and the fixture is self-verifying: this really does produce the live
    // symptom, so the clause above is aimed at the defect rather than beside it.
    const hl = await p2.evaluate(() => (window.JoshGames || []).filter((g) => g.hl).length);
    assert.ok(hl > 0 && hl < 40,
      `fixture: blocking one of her two files must reproduce the live symptom (saw ${hl} of 40)`);
  } finally { await ctx.close(); }

  // 3. THE FAILURE DIRECTION: a page nobody listens to must make the check say nothing —
  //    never a machine that flags every script and fails the run three retries later. And
  //    a page that is still being read has not lost anything yet.
  const blind = await browser.newContext();
  try {
    const p3 = await blind.newPage();
    await p3.goto(baseURL, { waitUntil: "load" });
    assert.deepEqual(await missingScripts(p3), []);
    const n3 = await p3.evaluate(() => { const n = window.__ran.size; window.__ran.clear(); return n; });
    assert.ok(n3 >= 20, `fixture: the listener heard the page's scripts run (${n3})`);
    assert.equal((await missingScripts(p3)).length, total, "scripts that never said they ran are all named");
    await p3.evaluate(() => { window.__ran.listening = false; });
    assert.deepEqual(await missingScripts(p3), [], "a page still being read has lost nothing yet");
    await p3.evaluate(() => { delete window.__ran; });
    assert.deepEqual(await missingScripts(p3), [], "a page nobody listens to has nothing to say");
  } finally { await blind.close(); }
  // 4. …and a page whose scripts are switched OFF on purpose (what he sees before any has
  //    run) opens at the first try. Here the check cried wolf the day it was written.
  const off = await browser.newContext({ javaScriptEnabled: false });
  const warn = console.warn, cried = []; console.warn = (m) => cried.push(String(m));
  try {
    const p4 = await off.newPage();
    await p4.goto(baseURL, { waitUntil: "load" });
    assert.ok(await p4.locator(".start-tile").count() >= 9, "fixture: the page as it is written");
    assert.deepEqual(cried, [], "a page with its scripts off has lost none");
  } finally { console.warn = warn; await off.close(); }
});

test("a file the server REFUSES is noticed too, the retry really loads the page again, and a wait that runs out says what was on the screen", async () => {
  // Run #647: one map game never opened on the live site, and thirty seconds later the log
  // said only that.
  const warn = console.warn, said = [], { busy } = require("./helpers.js"), waits = busy.waits;
  const open = async (times, addr) => {
    const ctx = await browser.newContext({ serviceWorkers: "block" });
    let asked = 0;
    await ctx.route("**/games-world.js*", (r) => (++asked <= times ? r.fulfill({ status: 503, contentType: "text/html", body: "<html>busy</html>" }) : r.continue()));
    const p = await ctx.newPage();
    let threw = "";
    console.warn = (m) => said.push(String(m));
    try { await p.goto(baseURL + addr, { waitUntil: "load" }); } catch (e) { threw = String(e.message); } finally { console.warn = warn; }
    return { ctx, p, threw, asked };
  };
  // refused once: the second try is a real load, though the address (its # and all) is the same
  busy.waits = [0, 0, 0, 0];
  let one, all;
  try { one = await open(1, "#wa-map"); all = await open(99, ""); } finally { busy.waits = waits; }
  try {
    assert.equal(one.threw, "", "a script refused once must be fetched again, not fail the run");
    assert.equal(one.asked, 2, "the second try must ask the server again");
    assert.ok(said.some((m) => /games-world\.js \(answered 503\)/.test(m)), `the retry must name the file and what came instead (${said.join(" | ")})`);
    await one.p.waitForSelector("#screen-wa-map:not([hidden]) .map__stage", { timeout: 5000 });
  } finally { await one.ctx.close(); }
  // refused every time: red, by name
  try {
    assert.equal(all.asked, 5, "a busy server is asked again after each wait, and then no more");
    assert.match(all.threw, /did not run: .*games-world\.js \(answered 503\)/, "a script the server never gives must be named");
    // …and a wait on that half-built page says what is there instead of what is not
    await all.p.evaluate(() => { location.hash = "#wa-map"; });
    let why = "";
    await all.p.waitForSelector("#screen-wa-map:not([hidden])", { timeout: 600 }).catch((e) => { why = e.message; });
    assert.match(why, /showing screen-start, with \d+ games/, `a wait that runs out must say what the page showed (${why})`);
    assert.match(why, /games-world\.js\S* answered 503/, "…and which file it is missing");
    why = ""; await all.p.locator("#screen-wa-map").waitFor({ state: "visible", timeout: 400 }).catch((e) => { why = e.message; });
    assert.match(why, /showing screen-start/, "a locator that waits says it too");
  } finally { await all.ctx.close(); }
});

test("a script that has NOT CHANGED is not a missing one, on the visit the server says so and on every visit after it", async () => {
  // Runs #652 and #653: 60 of the live check's 61 reds were this check's own mistake. A page
  // asked "has this script changed?", was told no (304) and ran its own copy — whose size is 0,
  // on that visit AND on the next ones, when the copy is fresh again and nobody is asked. Only
  // a server like the live one can show it, so here is one: `fresh` is how long a file is good.
  let fresh = "no-cache";
  const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), { ROOT, missingScripts } = require("./helpers.js");
  const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" };
  let lose = "", blank = "", asked = 0;
  const server = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
    if (f.endsWith(path.sep)) f += "index.html";
    if (lose && f.endsWith(lose)) return q.socket.destroy();
    if (blank && f.endsWith(blank)) { r.writeHead(200, { "content-type": "text/javascript", "content-length": 0, "cache-control": "no-store" }); return r.end(); }
    fs.readFile(f, (e, body) => {
      if (e) { r.writeHead(404); return r.end(); }
      const tag = '"' + body.length + '"', type = TYPES[path.extname(f)] || "application/octet-stream";
      asked++;
      if (q.headers["if-none-match"] === tag) { r.writeHead(304, { etag: tag, "cache-control": fresh }); return r.end(); }
      r.writeHead(200, { "content-type": type, etag: tag, "cache-control": fresh });
      r.end(body);
    });
  });
  await new Promise((ok) => server.listen(0, ok));
  let ctx = await browser.newContext({ serviceWorkers: "block" });
  const warn = console.warn;
  try {
    const p = await ctx.newPage(), said = [];
    console.warn = (m) => said.push(String(m));
    await p.goto(`http://localhost:${server.address().port}/`, { waitUntil: "load" });
    const sizes = () => p.evaluate(() => {
      const js = performance.getEntriesByType("resource").filter((e) => /\.js(\?|$)/.test(e.name));
      return { empty: js.filter((e) => !e.decodedBodySize).length, games: (window.JoshGames || []).length };
    });
    fresh = "max-age=600"; // "not changed, and good for ten minutes": the live server's own words
    await p.reload({ waitUntil: "load" });
    const first = await sizes(), before = asked;
    await p.goto("about:blank"); await p.goto(`http://localhost:${server.address().port}/`, { waitUntil: "load" });
    const second = await sizes();
    for (const [it, when] of [[first, "on the visit it is asked"], [second, "on the visit after"]]) {
      assert.ok(it.empty >= 20, `fixture: ${when}, most scripts must come back with no size (${JSON.stringify(it)})`);
      assert.ok(it.games >= 240, `fixture: and every one of them ran (${it.games} games)`);
    }
    assert.ok(asked - before < 20, `fixture: the second visit must run the browser's own copies (${asked - before} files asked for)`);
    assert.deepEqual(await missingScripts(p), [], "a script the browser already had is not missing");
    assert.deepEqual(said, [], "…and the page is not loaded again for it");
    // …and one that really does not come is still named, on a page it was fine on a moment ago:
    // a connection that breaks, and a good answer with nothing in it
    fresh = "no-cache"; // (a new window, where every file is asked for every time)
    await ctx.close();
    ctx = await browser.newContext({ serviceWorkers: "block" });
    const q = await ctx.newPage();
    await q.goto(`http://localhost:${server.address().port}/`, { waitUntil: "load" });
    const again = () => q.reload({ waitUntil: "load" }).then(() => "nothing", (e) => e.message);
    lose = "games-hl-a.js";
    let why = await again();
    assert.match(why, /did not run: \S*games-hl-a\.js[^,]*$/, `only the lost one is named (${why})`);
    lose = ""; blank = "games-hl-b.js";
    why = await again();
    assert.match(why, /did not run: \S*games-hl-b\.js[^,]*$/, `a script with nothing in it is named (${why})`);
  } finally { console.warn = warn; await ctx.close(); server.closeAllConnections(); server.close(); }
});

test("Two Words Make One GLUES — and not with a flex gap (Safari 14 has none)", async () => {
  // The two halves sliding together IS this game's payoff, and it was animated
  // with flex `gap: 12px -> 0`. Safari 14 has no flex gap, so on Josh's actual
  // iPad the halves never parted and nothing ever moved: the whole point of the
  // game was invisible on the one device it is played on. It hid behind the
  // flex-gap law's DECORATIVE allowlist, exactly the way `.td-hud`'s "readouts,
  // not tappable" entry hid a gap that had become a button's spacing.
  //
  // A Chromium test cannot see that by playing normally, because Chromium HAS
  // flex gap — so the drop is SIMULATED: forcing `gap: normal` is precisely what
  // Safari 14 does with the declaration. That is what makes this test able to
  // FAIL on the shipped defect rather than merely describe the fix.
  //
  // Reduced motion is emulated so the join lands instantly: the game rebuilds
  // the round 850ms after a correct tap, and racing that timer is how this test
  // would go flaky.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const drop = await page.addStyleTag({ content: ".glue__parts { gap: normal !important; }" });
  try {
    // …and at his own speed: these tests play at a fraction of the beat, and the
    // next pair of words was already up before the join could be measured
    await page.evaluate(() => { window.JoshFramework.pace = 2; location.hash = "#word-glue"; });
    await page.waitForTimeout(220);
    const split = () => page.evaluate(() => {
      const w = document.querySelectorAll("#screen-word-glue .glue__parts .glue__word");
      return Math.round(w[1].getBoundingClientRect().left - w[0].getBoundingClientRect().right);
    });
    const apart = await split();
    assert.ok(apart > 20,
      `the halves must start APART even with flex gap dropped — got ${apart}px, so nothing can slide`);
    await page.locator("#screen-word-glue [data-correct]").first().click();
    await page.waitForTimeout(80);
    const joined = await split();
    assert.ok(apart - joined >= 20,
      `tapping the answer must GLUE the halves together — measured ${apart}px -> ${joined}px`);
  } finally {
    // A style tag and a media emulation both outlive the test on a shared page,
    // and this suite has already been bitten by a fixture that left the viewport
    // rotated and took the NEXT test down with it.
    await drop.evaluate((n) => n.remove());
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => { window.JoshFramework.pace = 0.03; });
  }
});

test("two games' MECHANIC is a clip-path, and it must actually clip", async () => {
  // `.curtain__who`'s graded 100/68/42/0 reveal IS the puzzle of Who's Behind
  // the Curtain?, and `.fix__glyph` shows each card's clipped HALF of a toy in
  // Fix the Toys. Both were shipped as UNPREFIXED `clip-path` while this app
  // prefixes nine other properties (styles/main.css now carries the twin, and
  // site.test.js keeps every prefixed property consistent). This is the other
  // half: proof that the property is load-bearing, so the twin is insurance for
  // a real mechanic and a future refactor cannot quietly drop the clip.
  //
  // NO IMAGE DECODING IS NEEDED, because clip-path affects HIT TESTING: a point
  // inside the element's BOX but outside its clip does not hit the element.
  // That is crisper than a pixel diff and needs no PNG decoder.
  const hits = (sel) => page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const at = (fx, fy) => {
      const h = document.elementFromPoint(Math.round(r.left + r.width * fx), Math.round(r.top + r.height * fy));
      return h === el || (h ? el.contains(h) : false);
    };
    return { clip: getComputedStyle(el).clipPath, centre: at(0.5, 0.5), tl: at(0.25, 0.25), br: at(0.75, 0.75) };
  }, sel);

  // The curtain opens CLOSED: inset(100%) clips everything away, so nothing in
  // the box is hittable. Without the clip the whole character is simply there —
  // which is the game giving its own answer away.
  await openGame("curtain-peek");
  const shut = await hits(".curtain__who");
  assert.ok(shut, "the curtain stage must render its hidden character");
  assert.match(shut.clip, /inset\(\s*100%/, `the closed curtain must clip everything away — got "${shut.clip}"`);
  assert.deepEqual([shut.centre, shut.tl, shut.br], [false, false, false],
    `no point of the closed curtain may be hittable, or the answer is on screen from the first frame: ${JSON.stringify(shut)}`);

  // Fix the Toys shows the LEFT or the RIGHT half — one quarter hits, the
  // opposite one must not, which is the half-toy geometry itself.
  await openGame("fix-toys");
  const half = await page.evaluate(() => {
    const el = document.querySelector(".fix__card--l .fix__glyph, .fix__card--r .fix__glyph");
    return el ? el.parentElement.className : null;
  });
  assert.ok(half, "Fix the Toys must render a clipped half-card");
  const cut = await hits(".fix__card--l .fix__glyph, .fix__card--r .fix__glyph");
  assert.match(cut.clip, /inset\(.*50%/, `a half-card must clip half its glyph away — got "${cut.clip}"`);
  assert.notEqual(cut.tl, cut.br,
    `a half-card must be hittable on ONE side only, or both cards show the whole toy: ${JSON.stringify(cut)} on ${half}`);

  // CONTROL: both readings are caused by the clip, not by the layout. With
  // clip-path forced off, every point hits — which is exactly what an engine
  // without clip-path would render.
  await page.addStyleTag({ content: "* { -webkit-clip-path: none !important; clip-path: none !important; }" });
  const open = await hits(".fix__card--l .fix__glyph, .fix__card--r .fix__glyph");
  assert.deepEqual([open.centre, open.tl, open.br], [true, true, true],
    `with clip-path off the whole glyph must be hittable, or this test is measuring something else: ${JSON.stringify(open)}`);
  await page.evaluate(() => { const t = [...document.querySelectorAll("style")].pop(); if (t) t.remove(); });
});

test("no uncaught page errors during the whole run", () => {
  assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("; ")}`);
});

test("Word Cards: the home button opens it, it plays, and it comes back", async () => {
  // A structural scan proves the link and the precache EXIST; only following it
  // proves the button is not a dead end. Driven at 320 as well as 390 because
  // the deck bar is the tightest row and 320 is the narrowest audited width.
  for (const [w, h] of [[390, 844], [320, 568]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(String(e)));
    try {
      await pg.goto(baseURL, { waitUntil: "load" });
      await pg.evaluate(() => { location.hash = "#home"; });
      await pg.locator("#screen-home").waitFor({ state: "visible" });

      const btn = await pg.evaluate(() => {
        const a = document.getElementById("home-cards");
        if (!a) return null;
        const r = a.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height) };
      });
      assert.ok(btn, `${w}px: no Word Cards button on Josh's home`);
      assert.ok(btn.w >= 75 && btn.h >= 75,
        `${w}px: the Word Cards button is ${btn.w}x${btn.h} — RULE 5 wants >= 75px for little hands`);
      // …and the glyph must sit IN the circle. A <button> centres its content by
      // UA default and an <a> does not, so this shipped with 🃏 jammed in the
      // top-left (offsets L0/T-3, 43px empty to the right) beside a 🚪 door that
      // looked identical in every box measurement. Centring now lives on
      // .btn-round itself, so the door is the control: both must agree.
      const ink = await pg.evaluate(() => {
        const off = (sel) => {
          const el = document.querySelector(sel), b = el.getBoundingClientRect();
          const r = document.createRange(); r.selectNodeContents(el);
          const t = r.getBoundingClientRect();
          return { lr: Math.round((t.left - b.left) - (b.right - t.right)),
                   tb: Math.round((t.top - b.top) - (b.bottom - t.bottom)) };
        };
        return { cards: off("#home-cards"), door: off("#home-door") };
      });
      for (const [who, o] of Object.entries(ink)) {
        assert.ok(Math.abs(o.lr) <= 4 && Math.abs(o.tb) <= 4,
          `${w}px: the ${who} glyph is off-centre in its circle (h ${o.lr}px, v ${o.tb}px) — ` +
          "a round button with its picture in the corner reads as broken");
      }

      await pg.locator("#home-cards").click();          // FOLLOW the real link
      await pg.waitForLoadState("load");
      const menu = await pg.evaluate(() => ({
        path: location.pathname,
        total: document.querySelector("#allBtn small").textContent.trim(),
        chips: [...document.querySelectorAll("#grid .chip")].map((c) => c.querySelector(".ct").textContent.trim()),
        reading: [...document.querySelectorAll("#readGrid .chip")].map((c) => c.querySelector(".nm").textContent.trim()),
        home: !!document.querySelector(".home"),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      assert.match(menu.path, /wordcards\.html$/, `${w}px: the button did not open the game (${menu.path})`);
      assert.ok(menu.home, `${w}px: no way back to Josh's home from the game`);
      assert.ok(menu.chips.length >= 10, `${w}px: only ${menu.chips.length} picture decks rendered`);
      // The reading decks are the point of the thing: he is learning to read,
      // and the deck already held the whole phonics spine without exposing it.
      assert.deepEqual(menu.reading, ["First Words", "Word Families", "Sound Teams", "Sight Words"],
        `${w}px: the reading decks are missing from the menu`);
      assert.ok(menu.overflow <= 0, `${w}px: the menu scrolls sideways by ${menu.overflow}px`);
      // …and the MENU's taps are audited too. Only the deck's were, which is how
      // "Every word" shipped at 354x70 against the 75px floor.
      const menuTaps = await pg.evaluate(() => [...document.querySelectorAll("#menu .chip, #menu .all, #menu .home")]
        .map((el) => { const b = el.getBoundingClientRect();
          return { n: (el.querySelector(".nm") || el).textContent.trim().slice(0, 20),
                   s: Math.round(Math.min(b.width, b.height)) }; })
        .filter((t) => t.s < 75));
      assert.deepEqual(menuTaps, [], `${w}px: menu controls below the 75px floor`);

      // The counts must be COUNTED, not stored: every rendered figure has to
      // equal what the page's own data holds. A stale literal fails here.
      const truth = await pg.evaluate(() => {
        const by = {};
        for (const c of CATS) by[c.label] = WORDS.filter((x) => x[2] === c.key).length;
        return { total: WORDS.length, by, labels: CATS.map((c) => c.label) };
      });
      assert.equal(menu.total, truth.total + " cards",
        `${w}px: the deck says "${menu.total}" but holds ${truth.total} cards`);
      menu.chips.forEach((txt, i) => {
        assert.equal(txt, truth.by[truth.labels[i]] + " cards",
          `${w}px: "${truth.labels[i]}" says "${txt}" but holds ${truth.by[truth.labels[i]]}`);
      });

      // …and it PLAYS: open a deck, flip a card, step on.
      await pg.locator(".chip").first().click();
      await pg.locator("#deck").waitFor({ state: "visible" });
      const play = await pg.evaluate(() => {
        const g = (s) => document.querySelector(s);
        const first = g("#word").textContent;
        g("#card").click();
        const flipped = g("#card").classList.contains("flipped");
        const pic = g("#pic").textContent.trim();
        g("#next").click();
        return {
          first, flipped, pic, second: g("#word").textContent, count: g("#count").textContent,
          // Controls with a BOX: the 中文 cards' English speaker is display:none
          // on an English deck, and a control that is not on the page is not a
          // tap target — measured, it is 0x0 and would read as a 0px button.
          // `getClientRects()` drops only a display:none subtree, so a control
          // that is shown but squashed still has a rect and still fails.
          taps: [...document.querySelectorAll("#deck button")].filter((b) => b.getClientRects().length).map((b) => {
            const r = b.getBoundingClientRect();
            return Math.round(Math.min(r.width, r.height));
          }),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      assert.ok(play.flipped, `${w}px: tapping the card did not turn it over`);
      assert.ok(play.pic.length > 0, `${w}px: the card's back is empty — the picture IS the answer`);
      assert.notEqual(play.second, play.first, `${w}px: Next did not move on (still "${play.first}")`);
      assert.match(play.count, /^2 \/ \d+$/, `${w}px: the counter reads "${play.count}" after one step`);
      const small = play.taps.filter((t) => t < 75);
      assert.deepEqual(small, [], `${w}px: deck controls below the 75px floor: ${small.join(", ")}`);
      assert.ok(play.overflow <= 0, `${w}px: the deck scrolls sideways by ${play.overflow}px`);

      // …and the way OUT works, or the button is a trap on a kid's tablet.
      await pg.locator("#back").click();
      // the menu's home button sits in the corner ‹ back just left, so it is
      // pressed like a child who LOOKED would — a double-tap on back must not
      // walk him out of Word Cards (see the page's echo guard)
      await pg.waitForTimeout(400);
      await pg.locator(".home").click();
      await pg.waitForLoadState("load");
      const back = await pg.evaluate(() => ({
        hash: location.hash,
        homeVisible: !document.getElementById("screen-home").hidden,
      }));
      assert.equal(back.hash, "#home", `${w}px: the game's home button landed on "${back.hash}"`);
      assert.ok(back.homeVisible, `${w}px: Josh's launcher is not showing after coming back`);
      assert.deepEqual(errs, [], `${w}px: uncaught page errors: ${errs.join(" | ")}`);
    } finally {
      await ctx.close();      // a test that opens a context owns closing it, even on failure
    }
  }
});

test("Word Cards: a double-tap cannot flip the card back, skip a card, or reach through a screen change", async () => {
  // MEASURED before the guard: the card flip is a TOGGLE, so a four-year-old's
  // double-tap flipped the card and flipped it straight back — he never saw the
  // answer; Next ran twice and skipped a card nobody saw; and a double-tap on a
  // deck chip opened the deck and landed its echo on the card beneath the
  // finger. The page loads no framework, so it carries its own two-rule guard
  // (see ECHO_MS in wordcards.html), and its screen rule is a COORDINATE rule:
  // the echo lands where the first tap did. Real taps (page.mouse) on a paused clock,
  // so "150ms later" means exactly that however loaded the runner is.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    const center = (sel) => pg.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, sel);
    const tap = ([x, y]) => pg.mouse.click(x, y);
    const wait = (ms) => pg.clock.runFor(ms);
    const state = () => pg.evaluate(() => ({
      deck: !document.getElementById("deck").classList.contains("hidden"),
      menu: !document.getElementById("menu").classList.contains("hidden"),
      flipped: document.getElementById("card").classList.contains("flipped"),
      count: document.getElementById("count").textContent,
    }));

    // Find a deck chip whose spot, once the deck is open, is the CARD — so the
    // chip's echo has something live to land on (or this would check nothing).
    // Open and close a deck with SYNTHETIC clicks to measure it: code is never
    // an echo, so the guard lets them straight through.
    const card = await pg.evaluate(() => {
      document.querySelector("#readGrid .chip").click();
      const r = document.getElementById("card").getBoundingClientRect();
      document.getElementById("back").click();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    });
    const chipSel = await pg.evaluate((c) => {
      const chips = [...document.querySelectorAll("#readGrid .chip")];
      const i = chips.findIndex((b) => {
        const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        return x > c.l + 10 && x < c.r - 10 && y > c.t + 10 && y < c.b - 10;
      });
      return i < 0 ? null : `#readGrid .chip:nth-child(${i + 1})`;
    }, card);
    assert.ok(chipSel, "fixture: some deck chip must sit where the card will be");
    const chip = await center(chipSel);

    // 1. the chip's echo lands on the card of the deck it opened — and does nothing
    await tap(chip);
    let s = await state();
    assert.ok(s.deck && !s.flipped, "fixture: the chip opens its deck, card face up");
    await wait(150); await tap(chip);
    s = await state();
    assert.ok(s.deck && !s.flipped,
      "a double-tap on a deck chip must not flip the card that appears under the finger — the echo cannot have been aimed at a screen that did not exist");

    // 2. the card's echo does not flip it back
    const cardXY = await center("#card");
    await wait(400); await tap(cardXY);
    assert.ok((await state()).flipped, "fixture: a deliberate tap flips the card");
    await wait(150); await tap(cardXY);
    assert.ok((await state()).flipped,
      "a double-tap on the card must leave it FLIPPED — the flip is a toggle, and the echo undid it");
    await wait(250); await tap(cardXY); // 400ms after the first tap — past its window — but 250 after the swallowed echo
    assert.ok((await state()).flipped, "a hammer STREAK stays swallowed until the hand pauses — each swallowed echo re-arms the window");
    await wait(400); await tap(cardXY);
    assert.ok(!(await state()).flipped, "a deliberate tap after the pause flips it back");

    // 3. Next's echo does not skip a card
    const next = await center("#next");
    const c0 = (await state()).count;
    await wait(400); await tap(next);
    const c1 = (await state()).count;
    assert.notEqual(c1, c0, "fixture: Next moves on");
    await wait(150); await tap(next);
    assert.equal((await state()).count, c1, "a double-tap on Next must move ONE card — the echo skipped a card nobody saw");
    await wait(400); await tap(next);
    assert.notEqual((await state()).count, c1, "a deliberate Next after the pause moves on");

    // 3b. an echo is a COORDINATE: a fast tap somewhere ELSE on a new screen
    // was aimed, however fast, and must get through
    await wait(400); await tap(await center("#back"));
    assert.ok((await state()).menu, "fixture: back to the menu");
    await wait(400); await tap(chip);
    const k0 = (await state()).count;
    await wait(120); await tap(next); // 120ms after the chip, on the new screen, far from it
    assert.notEqual((await state()).count, k0,
      "a fast tap somewhere ELSE on the new screen is aimed, not an echo — the screen rule is a coordinate rule");

    // 3c. a keyboard activation is never an echo (click detail 0)
    await wait(400);
    const f0 = (await state()).flipped;
    await pg.focus("#card");
    await pg.keyboard.press("Enter"); await wait(100); await pg.keyboard.press("Enter");
    assert.equal((await state()).flipped, f0,
      "two quick keyboard activations must BOTH land — nobody hammers Enter by accident");

    // 4. code is never an echo
    await wait(400);
    const flips = await pg.evaluate(() => {
      const c = document.getElementById("card"), was = c.classList.contains("flipped");
      c.click(); c.click();
      // el.click() carries detail 0, which the keyboard exemption also lets
      // through — so a synthetic click WITH a detail is what proves isTrusted
      const mk = () => new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 });
      const was2 = c.classList.contains("flipped");
      c.dispatchEvent(mk()); c.dispatchEvent(mk());
      return was === was2 && was2 === c.classList.contains("flipped");
    });
    assert.ok(flips, "two SYNTHETIC clicks must both land (isTrusted) — a demo or a test is not a finger");

    // 5. back to the menu: the echo must not open another deck
    const back = await center("#back");
    await wait(400); await tap(back);
    assert.ok((await state()).menu, "fixture: back returns to the menu");
    await wait(150); await tap(back);
    assert.ok((await state()).menu, "a double-tap on back must stay on the menu — its echo lands on whatever chip is under the finger");
    assert.deepEqual(errs, [], "no page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards: he cannot guess the next card, and the sounds are right", async () => {
  // The owner's report, measured on the deck as supplied: 12 of 14 categories
  // were sorted short -> long (animals ran 3 to 8 letters), numbers ran
  // zero..ten in counting order, and opposites sat back to back — wet/dry,
  // old/new, fast/slow, cold/warm, dirty/clean, mom/dad, grandma/grandpa.
  // All three let him predict the next card instead of READING it.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });

    const r = await pg.evaluate(() => {
      const NUM = ["zero","one","two","three","four","five","six","seven","eight","nine","ten"];
      const decks = [];
      const look = (name, list) => {
        const len = list.map((c) => c[0].length);
        let clashes = 0, sorted = true;
        for (let k = 1; k < list.length; k++) {
          if (clash(list[k - 1], list[k])) clashes += 1;
          if (len[k] < len[k - 1]) sorted = false;
        }
        // a deck whose words are ALL one length (First Words is 3-letter CVC)
        // is trivially "sorted"; only a real spread can be sorted by length.
        const spread = new Set(len).size > 1;
        decks.push({ name, n: list.length, clashes, rampedByLength: sorted && spread });
      };
      for (const c of CATS) look(c.label, teachingOrder(WORDS.filter((x) => x[2] === c.key), c.label));
      // Every whole-library deck, CHECKED against the page's own buttons
      // rather than merely listed: this page's `.all` walk has already been
      // narrowed once by a second deck arriving (mobile.test.js clicked both
      // buttons and walked whichever was last), so a list here is how the
      // Chinese deck's dealt order goes unguarded. The seed must be the one
      // the BUTTON passes, or this measures a deal no player is ever dealt.
      const whole = [["All words", WORDS.slice()], ["Chinese", HANZI.slice()]];
      for (const [name, list] of whole) look(name, teachingOrder(list, name));
      look("First Words", teachingOrder(firstWords(), "First Words"));
      const nums = teachingOrder(WORDS.filter((x) => x[2] === "numbers"), "Numbers").map((x) => x[0]);
      let counting = 0;
      for (let k = 1; k < nums.length; k++) {
        const a = NUM.indexOf(nums[k - 1]);
        if (a >= 0 && NUM.indexOf(nums[k]) === a + 1) counting += 1;
      }
      // Two cards in one PICTURE deck can be linked by GRAMMAR rather than by
      // meaning — a cardinal and its ordinal, a singular and its plural — and
      // those give the next card away exactly as an opposite does. The counting
      // chain and the ordinal chain were each in PAIRS and the links BETWEEN
      // them were not, which is how "first one" and "second two" came to sit
      // side by side in the numbers deck. Derived rather than listed, so a
      // sixth link is covered when the deck grows. Sight cards are excluded on
      // purpose: they carry no picture, so there is nothing to give away, and
      // telling two similar sight words apart (a / as) IS the skill.
      const ORD = { one: "first", two: "second", three: "third" };
      const IRREG = [["foot", "feet"], ["tooth", "teeth"], ["mouse", "mice"]];
      const byW = {}; for (const x of WORDS) byW[x[0]] = x;
      const morphGaps = [], morphSeen = [];
      for (const c of [...new Set(WORDS.map((x) => x[2]))]) {
        if (c === "sight") continue;
        const words = WORDS.filter((x) => x[2] === c).map((x) => x[0]);
        const S = new Set(words), link = [];
        for (const a of words) {
          for (const suf of ["s", "es"]) if (S.has(a + suf)) link.push([a, a + suf]);
          if (ORD[a] && S.has(ORD[a])) link.push([a, ORD[a]]);
          for (const ir of IRREG) if (a === ir[0] && S.has(ir[1])) link.push(ir);
        }
        for (const q of link) {
          morphSeen.push(c + ": " + q.join("/"));
          if (!clash(byW[q[0]], byW[q[1]])) morphGaps.push(c + ": " + q.join("/"));
        }
      }

      // the same seed must give the same order every time, or a grown-up
      // cannot tell where he got to
      const twice = teachingOrder(WORDS.filter((x) => x[2] === "animals"), "Animals").map((x) => x[0]);
      const again = teachingOrder(WORDS.filter((x) => x[2] === "animals"), "Animals").map((x) => x[0]);
      return {
        decks, counting, nums, morphGaps, morphSeen,
        whole: whole.map((w) => w[0]),
        allButtons: [...document.querySelectorAll("#menu .all")].length,
        stable: twice.join() === again.join(),
        joinFails: WORDS.filter((x) => sounds(x[0]).join("") !== x[0]).map((x) => x[0]),
        firsts: firstWords().map((c) => c[0]), teams: teamDeck().map((c) => c[0]),
        ship: sounds("ship"), duck: sounds("duck"), sing: sounds("sing"),
        penguin: sounds("penguin"), koala: sounds("koala"), cat: sounds("cat"),
      };
    });

    for (const d of r.decks) {
      assert.equal(d.clashes, 0,
        `"${d.name}": ${d.clashes} places where the next card gives itself away ` +
        "(same picture, or an opposite he can guess from the one before)");
      assert.ok(!d.rampedByLength, `"${d.name}" is still sorted short -> long, so the deck is predictable`);
      assert.ok(d.n > 0, `"${d.name}" is empty`);
    }
    assert.equal(r.whole.length, r.allButtons,
      `${r.allButtons} whole-library deck button(s) on the page but ${r.whole.length} walked ` +
      `(${r.whole.join(", ")}) — a deck nobody deals-tests is a deck that can give itself away`);
    assert.equal(r.counting, 0, `the numbers still run in counting order: ${r.nums.join(" ")}`);
    assert.ok(r.stable, "the same deck must come out in the same order every time");

    // The clause above (clashes === 0) is satisfied trivially if a pair is
    // DELETED from the avoid list, so it cannot protect the list's contents.
    // This one asserts the relation itself: every grammatical link inside a
    // picture deck must be something clash() refuses to place side by side.
    assert.deepEqual(r.morphGaps, [],
      "a cardinal beside its own ordinal, or a singular beside its plural, gives the next card " +
      "away as surely as an opposite does — but clash() would allow it");
    assert.ok(r.morphSeen.length >= 5,
      `only ${r.morphSeen.length} grammatical links were derived — the scan found nothing to check, ` +
      "so the clause above passed on an empty set");

    // A deck's LABEL is a claim: First Words promises you can blend it, so a
    // final w/y/r is disqualifying (k-e-y blends to nothing), and Sound Teams
    // must not hand him the two words where ch is NOT the sound it teaches.
    assert.ok(r.firsts.length >= 40, `only ${r.firsts.length} First Words`);
    const unblendable = r.firsts.filter((w) => /[wyr]$/.test(w));
    assert.deepEqual(unblendable, [], "First Words holds words he cannot sound out");
    assert.ok(r.teams.length >= 30, `only ${r.teams.length} Sound Teams words`);
    for (const w of ["anchor", "parachute"])
      assert.ok(!r.teams.includes(w), `"${w}" is in Sound Teams but its ch is a different sound`);

    // …and the sound strip splits by SOUND. "ship" is three sounds, not four.
    assert.deepEqual(r.joinFails, [], "a sound split that does not spell its own word");
    assert.deepEqual(r.ship, ["sh", "i", "p"], "ship is sh-i-p, not s-h-i-p");
    assert.deepEqual(r.duck, ["d", "u", "ck"], "duck is d-u-ck, not d-u-c-k");
    assert.deepEqual(r.sing, ["s", "i", "ng"], "sing is s-i-ng");
    assert.deepEqual(r.cat, ["c", "a", "t"], "a word with no letter team is still one tile per letter");
    // the exceptions are the whole reason this is data and not a regex
    assert.deepEqual(r.penguin, ["p","e","n","g","u","i","n"], "penguin's n and g are SEPARATE sounds");
    assert.deepEqual(r.koala, ["k","o","a","l","a"], "koala's o and a are separate sounds");

    // the tiles must SHOW a letter team as one tile, or the split is invisible
    await pg.evaluate(() => document.querySelectorAll("#readGrid .chip")[2].click());
    const tiles = await pg.evaluate(() => {
      document.getElementById("card").click();
      return [...document.querySelectorAll("#letters span")]
        .map((el) => ({ t: el.textContent, team: el.classList.contains("team") }));
    });
    const teams = tiles.filter((t) => t.team);
    assert.ok(teams.length >= 1 && teams.every((t) => t.t.length > 1),
      `a Sound Teams card drew no multi-letter tile: ${JSON.stringify(tiles)}`);

    // …and it can SAY the word: control of error with no grown-up in the room.
    const audio = await pg.evaluate(() => {
      const said = [];
      // `window.speechSynthesis` is a read-only accessor, so a plain assignment
      // silently does nothing and the real (silent) engine answers instead —
      // which is a stub that never installed, not a feature that never fired.
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true, value: { speak: (u) => said.push(u.text), cancel() {} },
      });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      // self-verifying, or the clause below cannot tell "the stub never
      // installed" from "the feature never fired" — which is the bug it
      // just caught. `!said.push` was dead: said is always an array.
      window.speechSynthesis.speak({ text: "__probe__" });
      if (said.join() !== "__probe__") throw new Error("the speech stub did not install");
      said.length = 0;
      const btn = document.getElementById("sound");
      const before = btn.getAttribute("aria-pressed");
      document.getElementById("card").click();          // flip back, muted
      const whileOff = said.length;
      btn.click();                                       // turn sound on
      document.getElementById("card").click();           // flip to the picture
      return { before, on: btn.getAttribute("aria-pressed"), whileOff, said,
               stored: localStorage.getItem("wc-sound") };
    });
    assert.equal(audio.before, "false", "sound must start OFF (RULE 5)");
    assert.equal(audio.whileOff, 0, "nothing may be spoken while sound is off");
    assert.equal(audio.on, "true", "the sound button did not turn on");
    assert.equal(audio.stored, "1", "the sound choice is not remembered");
    assert.ok(audio.said.length >= 1, "with sound on, turning a card over must say the word");

    // …and it remembers where he got to. The seeded order is only worth having
    // if you can carry on: a five-minute session is about twenty cards, so
    // without this the back of a 503-card deck is never reached.
    const place = await pg.evaluate(() => {
      const cats = [...document.querySelectorAll("#grid .chip")];
      document.getElementById("back").click();
      cats[0].click();
      for (let k = 0; k < 3; k++) document.getElementById("next").click();
      const at = document.getElementById("count").textContent;
      const word = document.getElementById("word").textContent;
      document.getElementById("back").click();
      cats[0].click();                                   // come back to it
      const resumed = document.getElementById("count").textContent;
      const resumedWord = document.getElementById("word").textContent;
      document.getElementById("back").click();
      cats[1].click();                                   // a DIFFERENT deck
      return { at, word, resumed, resumedWord, other: document.getElementById("count").textContent };
    });
    assert.equal(place.resumed, place.at, "coming back to a deck must not start it over");
    assert.equal(place.resumedWord, place.word, `resumed on "${place.resumedWord}", left on "${place.word}"`);
    assert.match(place.at, /^4 \//, `stepping three times landed on "${place.at}"`);
    assert.match(place.other, /^1 \//, "each deck keeps its OWN place, not a shared one");

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();      // a test that opens a context owns closing it, even on failure
  }
});

test("Word Cards: the sound-out strip scales with the card", async () => {
  // wordcards.html is a standalone PAGE with its own inline CSS — it never
  // loads main.css, so none of the tablet work done for Josh's launcher reaches
  // it, and nothing had ever measured it at the size he actually reads on.
  //
  // Everything on the back comes off the card's width: the picture two fifths of
  // it, the sound tiles an eighth. (They were a fifth and a flat 30px: the thing
  // he is learning was the smallest thing on the card, under a lot of nothing.)
  //
  // Fresh CONTEXT per size, never setViewportSize — the documented reason a
  // tablet check once survived its own mutation.
  const read = async (w, h) => {
    const c = await browser.newContext({ viewport: { width: w, height: h } });
    const pg = await c.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    try {
      await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      await pg.click("#grid .chip");
      await pg.waitForSelector(".card");
      // Walk the WHOLE deck: fit() shrinks per word, so the widest split is
      // what actually has to stay inside the card.
      const r = await pg.evaluate(() => {
        const card = document.querySelector(".card");
        const L = document.querySelector(".letters");
        const face = L.parentElement;
        const next = document.getElementById("next");
        const first = parseFloat(getComputedStyle(L).fontSize), pic = parseFloat(getComputedStyle(document.querySelector(".back-face .pic")).fontSize);
        let over = 0, n = 0;
        while (next && document.getElementById("fin").classList.contains("hidden") && n++ < 600) { // (to the party after the last card)
          // layout-only, so the back face's 3D transform cannot skew it
          if (L.scrollWidth > card.clientWidth - 44) over += 1;
          if (face.scrollHeight > face.clientHeight) over += 1;
          next.click();
        }
        return { first, cardW: card.clientWidth, over, cards: n, pic };
      });
      assert.deepEqual(errs, [], `${w}px: uncaught page errors: ${errs.join(" | ")}`);
      return r;
    } finally {
      await c.close();
    }
  };

  const narrow = await read(320, 568);
  const phone = await read(390, 844);
  const tablet = await read(834, 1112);

  assert.ok(phone.cards > 40, `fixture: the walk must cover a real deck (saw ${phone.cards})`);
  assert.ok(tablet.cardW > phone.cardW * 1.4,
    `fixture: the tablet card must really be wider (${phone.cardW} -> ${tablet.cardW})`);

  assert.equal(phone.first, 42, `a phone's strip is 42px, saw ${phone.first}`);
  for (const v of [narrow, phone, tablet]) assert.ok(v.pic >= v.cardW * (v === tablet ? 0.32 : 0.36) && v.pic <= v.cardW * 0.46, `the picture is two fifths of the card: ${Math.round(v.pic)}px of ${v.cardW}`);

  // A card half again as wide must carry a bigger strip (a flat one is x1.00).
  const grew = tablet.first / phone.first;
  assert.ok(grew >= 1.3,
    `the strip must scale with the card: ${phone.first}px on a ${phone.cardW}px card vs ` +
    `${tablet.first}px on a ${tablet.cardW}px one (x${grew.toFixed(2)}, need x1.3)`);

  // ... and it must still fit, on every word in the deck, at every width. 320 is
  // the tightest, for the width of a long word and for the height of the lot.
  assert.equal(narrow.over, 0, `the strip left the card at 320px (${narrow.over} of ${narrow.cards} cards)`);
  assert.equal(phone.over, 0, `the strip left the card on a phone (${phone.over} of ${phone.cards} cards)`);
  assert.equal(tablet.over, 0, `the strip left the card on a tablet (${tablet.over} of ${tablet.cards} cards)`);
});

// Page-side auditor. The population is DERIVED — every text node actually on
// screen — never a list of selectors, because a list is what the next author
// forgets to join, and because the runs this found that I had NOT enumerated
// are the whole reason it exists.
function auditContrast() {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (p) => 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
  const ratio = (a, b) => {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const parse = (v) => {
    const m = String(v).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const q = m[1].split(",").map(parseFloat);
    return { rgb: [q[0], q[1], q[2]], a: q.length > 3 ? q[3] : 1 };
  };
  const over = (fg, a, bg) => [0, 1, 2].map((i) => a * fg[i] + (1 - a) * bg[i]);

  // Composite the REAL backdrop: every translucent background layer from the
  // element up to the first opaque one. That is the cascade rather than a guess
  // about which rule won — the digraph tile is a translucent plate sitting on
  // the card, and getting that one wrong is the entire finding this pins.
  const backdrop = (el) => {
    const stack = [];
    for (let n = el; n; n = n.parentElement) {
      const bg = parse(getComputedStyle(n).backgroundColor);
      if (!bg || !bg.a) continue;
      stack.push(bg);
      if (bg.a >= 1) break;
    }
    if (!stack.length || stack[stack.length - 1].a < 1) stack.push({ rgb: [255, 255, 255], a: 1 });
    let base = stack[stack.length - 1].rgb;
    for (let k = stack.length - 2; k >= 0; k--) base = over(stack[k].rgb, stack[k].a, base);
    return base;
  };

  const name = (el) => el.tagName.toLowerCase() +
    (el.id ? "#" + el.id : "") +
    (typeof el.className === "string" && el.className.trim()
      ? "." + el.className.trim().split(/\s+/).join(".") : "");

  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const txt = (n.nodeValue || "").trim();
    if (!txt) continue;
    // ART, not text — a picture has no contrast requirement. Deliberately "has
    // a letter or a digit" and NOT an emoji property: \p{Emoji_Component}
    // MATCHES THE ASCII DIGITS (they are keycap bases), so an emoji test would
    // silently exempt every number on the page, which is how the fort's own
    // audit once skipped its prices, gold and lives.
    if (!/[\p{L}\p{Nd}]/u.test(txt) || /^[0-9]\uFE0F?\u20E3$/.test(txt)) continue; // (1️⃣ is a picture)
    const el = n.parentElement;
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;

    // Occlusion — the audit must score what is PAINTED. Measured, removing this
    // changes no verdict today and the comment says so rather than implying a
    // protection: the card's two faces share one backdrop, so the unpainted one
    // scores identically, and the menu-behind-a-deck case is already handled by
    // `.hidden{display:none}`. It earns its place the moment a covered run sits
    // on a DIFFERENT backdrop, which is exactly how the fort's own audit once
    // scored the screen behind a dialog.
    const cx = Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1);
    const cy = Math.min(Math.max(r.top + r.height / 2, 1), window.innerHeight - 1);
    const top = document.elementFromPoint(cx, cy);
    if (!top || !(el === top || el.contains(top) || top.contains(el))) continue;

    // This model folds `opacity` into the TEXT, which is exact for a run that
    // dims itself and WRONG for one dimmed by a parent (a parent dims its own
    // background too). Report that rather than compute a wrong number — and it
    // doubles as the mid-animation guard, since .pop ramps opacity .3 -> 1.
    let ancestorOpacity = 1;
    for (let q = el.parentElement; q; q = q.parentElement) {
      ancestorOpacity *= parseFloat(getComputedStyle(q).opacity || "1");
    }

    const col = parse(cs.color) || { rgb: [0, 0, 0], a: 1 };
    const bg = backdrop(el);
    const fg = over(col.rgb, col.a * parseFloat(cs.opacity || "1"), bg);
    const size = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    // WCAG AA: large text is >= 24px, or >= 18.66px when bold.
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    out.push({
      sel: name(el), text: txt.slice(0, 22), size, weight,
      onCard: !!el.closest(".face"),
      bar: large ? 3.0 : 4.5,
      ratio: ratio(fg, bg),
      bg: bg.map(Math.round).join(","),
      ancestorOpacity,
    });
  }
  return out;
}

test("CONTRAST: every ACTIVE text run in Josh's and 华丽's worlds clears AA", async () => {
  // Both worlds had a ONE-OFF contrast pass and neither left a guardrail: the
  // fort's audit is scoped to fort surfaces and Word Cards' to its own page, so
  // 240 + 40 game screens had nothing checking them and a new game inherits no
  // protection at all. The recorded objection was cost — the 华丽 pass decoded
  // screenshots and took 77s — and it is obsolete: compositing COMPUTED styles
  // measures the same thing in ~13s for 245 surfaces, which is why this can be
  // a test rather than a memory.
  //
  // It found 80 real sub-AA runs across NINE css rules, led by `color: #2b5`
  // on the white answer card — the big tappable numeral in 50+ games, at
  // 2.29:1 — and .truck__lever, which replaced .btn-big's audited pink
  // gradient with YELLOW while inheriting its white ink (1.44:1), i.e. it
  // inherited the parent's promise without the property.
  //
  // THREE THINGS IT DELIBERATELY DOES NOT JUDGE, each because the metric
  // cannot model them, and each measured rather than assumed:
  //
  //  positional — a run over a GRADIENT is scored at every stop. If they all
  //    fail, position cannot save it and it is a finding ("tight"); if any
  //    passes, where the run sits decides. That is not hypothetical: 华丽's
  //    poem line is cream on a body gradient running #8E1414 -> #E0A339 and
  //    scores 1.92 against the gold END, while the line sits at 41% of the
  //    screen over the dark red. Scoring the worst stop alone contradicted her
  //    painted (screenshot) pass, which reported zero, on 9 runs.
  //  shadowed — a text-shadow is a real legibility device that a ratio cannot
  //    see. 44 runs carry one (white 900-weight numerals on saturated cards:
  //    .dt__car, .song__note, .cbn__swatch, .mt__abbr).
  //  inactive — WCAG 1.4.3 exempts an inactive component, and dimming IS the
  //    signal for .coin--off (a coin that would overshoot) exactly as it is
  //    for the fort's locked star-tree nodes.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  try {
    await pg.goto(baseURL, { waitUntil: "load" });

    const AUDIT = (lbl) => {
      const px = (t) => (t.match(/-?[\d.]+/g) || []).slice(0, 4).map(Number);
      const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };
      const mix = (fg, bg, a) => [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));
      // Composite the PAINTED backdrop from the bottom up. The first cut treated
      // a gradient as opaque and reported 200 false failures on .game__promptText:
      // .screen.game carries a TRANSLUCENT rgba(120,214,140,..) "floor" over the
      // body gradient, so the raw green stop is a colour never actually painted.
      const bgOf = (el) => {
        const layers = []; let n = el;
        while (n && n !== document.documentElement) {
          const cs = getComputedStyle(n);
          // A scene (toys.js place) lies over the screen's own background. The
          // night has a dark one under its picture; how words read over every
          // picture itself is measured as painted, in toys.test.js.
          const scene = n.classList.contains("screen") && n.querySelector(":scope > .place");
          const night = scene && scene.getClientRects().length ? (getComputedStyle(scene).backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(px) : [];
          if (night.length) { layers.push({ grad: night }); n = null; break; }
          // A train's wagon is a PICTURE, in the color the page asked for: that is what its words lie on.
          if (n.classList.contains("wagon")) { const h = cs.getPropertyValue("--paint").trim(); layers.push({ c: [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), a: 1 }); n = null; break; }
          if (/gradient/.test(cs.backgroundImage)) {
            const st = (cs.backgroundImage.match(/rgba?\([^)]*\)/g) || []).map(px).filter((c) => c.length >= 3);
            if (st.length) layers.push({ grad: st });
          }
          const c = px(cs.backgroundColor);
          const al = c[3] === undefined ? 1 : c[3];
          if (al > 0) layers.push({ c: c.slice(0, 3), a: al });
          if (al === 1) { n = null; break; }   // opaque: nothing beneath is painted
          n = n.parentElement;
        }
        layers.push({ c: [255, 255, 255], a: 1 });
        let out = [[255, 255, 255]];
        for (let i = layers.length - 1; i >= 0; i--) {
          const L = layers[i];
          if (L.grad) {
            const next = [];
            for (const base of out) for (const st of L.grad)
              next.push(mix(st.slice(0, 3), base, st[3] === undefined ? 1 : st[3]));
            out = next.slice(0, 24);
          } else out = out.map((base) => mix(L.c, base, L.a));
        }
        return { bgs: out, grad: layers.some((L) => L.grad) };
      };
      // ART is "no letter and no digit". The obvious spelling is a trap:
      // \p{Emoji_Component} MATCHES THE ASCII DIGITS, which once made the fort's
      // own audit skip every price and score in the game.
      const isArt = (t) => !/[\p{L}\p{Nd}]/u.test(t) || /^[0-9]\uFE0F?\u20E3$/.test(t); // (1️⃣ is a picture)
      const out = { runs: 0, judged: 0, shadowed: 0, exempt: 0, positional: 0, fails: [] };
      const seen = new Set();
      for (const el of document.querySelectorAll("*")) {
        if (!el.offsetParent && getComputedStyle(el).position !== "fixed") continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
        if (!txt) continue;
        out.runs += 1;
        if (isArt(txt)) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
        const cx = Math.min(innerWidth - 1, Math.max(1, r.left + Math.min(6, r.width / 2)));
        const cy = Math.min(innerHeight - 1, Math.max(1, r.top + r.height / 2));
        const top = document.elementFromPoint(cx, cy);
        if (top && top !== el && !el.contains(top) && !top.contains(el)) continue;   // occluded
        if (el.closest('[disabled], [aria-disabled="true"], [class*="--locked"], [class*="__dim"], [class*="--dim"], [class*="--off"]')) { out.exempt += 1; continue; }
        if (cs.textShadow && cs.textShadow !== "none") { out.shadowed += 1; continue; }
        const c = px(cs.color);
        const { bgs, grad } = bgOf(el);
        const size = parseFloat(cs.fontSize), weight = Number(cs.fontWeight);
        const bar = (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3 : 4.5;
        let worst = Infinity, best = -Infinity, worstBg = null;
        for (const bg of bgs) {
          const ink = mix(c.slice(0, 3), bg, (c[3] === undefined ? 1 : c[3]) * Number(cs.opacity));
          const rr = ratio(ink, bg);
          if (rr < worst) { worst = rr; worstBg = bg; }
          if (rr > best) best = rr;
        }
        out.judged += 1;
        if (worst >= bar) continue;
        if (grad && best >= bar) { out.positional += 1; continue; }   // position decides — not a finding
        const key = String(el.className) + "|" + txt.slice(0, 24);
        if (seen.has(key)) continue;
        seen.add(key);
        out.fails.push(`${lbl}: .${String(el.className).slice(0, 40)} "${txt.slice(0, 24)}" is ` +
          `${worst.toFixed(2)}:1 on rgb(${worstBg}) at ${size}px/w${weight}, below AA's ${bar}:1`);
      }
      return out;
    };

    const fails = [];
    let surfaces = 0, runs = 0, judged = 0;
    const look = async (hash, sel, lbl) => {
      await pg.evaluate((h) => { location.hash = "#__x"; location.hash = h; }, hash);
      try { await pg.locator(sel).waitFor({ state: "visible", timeout: 5000 }); }
      catch { assert.fail(`${lbl}: ${sel} never became visible`); }
      const o = await pg.evaluate(AUDIT, lbl);   // IN THE PAGE, not in node
      surfaces += 1; runs += o.runs; judged += o.judged; fails.push(...o.fails);
    };

    await look("#home", "#screen-home", "josh home");
    await look("", "#screen-start", "front door");
    await look("#stickers", "#screen-stickers", "sticker book");
    // 📊 the grown-ups' page, with both still-learning piles holding something,
    // so its word and character chips are on screen to be scored
    await pg.evaluate(() => { localStorage.setItem("wc-pile", JSON.stringify(["cat", "ship"])); localStorage.setItem("wc-hzpile", JSON.stringify(["大"])); });
    await look("#progress", "#screen-progress", "progress");
    await look("#hl-home", "#screen-hl-home", "hl home");
    await look("#hl-stickers", "#screen-hl-stickers", "hl book");
    await look("#hole-home", "#screen-hole-home", "gobble home");   // 🕳️ the fourth world's picker
    // 🎲 Game Night (the fifth world): its shelf, who's playing, both pickers,
    // and a game of each kind on the board
    await pg.evaluate(() => window.__BOARD.reset({ introSeen: true, done: { moon: 2 } }));
    await look("#board-home", "#screen-board-home", "game night shelf");
    await look("#board-who-moon", "#screen-board-who", "game night who");
    await look("#board-pick-moon-cpu", "#screen-board-pick", "game night pick cpu");
    await look("#board-pick-moon-here", "#screen-board-pick", "game night pick here");
    // mid-game, both players holding ⭐s, so the WAITING pad's star count is
    // on screen to be scored (a fresh game has none, and could not fail)
    await pg.evaluate(() => {
      const s = window.BoardLogic.create({ board: "moon", seats: [{ who: "josh" }, { who: "river", cpu: true }], seed: 3, first: 0 });
      s.seats[0].pos = 15; s.seats[0].stars = 2; s.seats[1].pos = 20; s.seats[1].stars = 1;
      window.__BOARD.load("moon", s);
    });
    await look("#board-play", "#screen-board-play", "game night moon");
    // 🔍 Seek & Find (the sixth world): its doors, then a picture with one
    // find done, so a ticked card and a count are on screen to be scored
    await pg.evaluate(() => window.__SEEK.reset());
    await look("#seek-home", "#screen-seek-home", "seek home");
    await pg.evaluate(() => { location.hash = "#seek-play"; window.__SEEK.start("park", {}); const it = window.__SEEK.items(); const i = it.findIndex((x) => x.role === "find"); window.__SEEK.markForTest(i); });
    await look("#seek-play", "#screen-seek-play", "seek play");
    // 🧩 Puzzles: the shelf with every kind of box on it, then a puzzle half built
    await pg.evaluate(() => { window.__JIG.reset(); });
    await look("#jig-home", "#screen-jig-home", "puzzles");
    await pg.evaluate(() => { location.hash = "#jig-play"; window.__JIG.start("town"); });
    await look("#jig-play", "#screen-jig-play", "puzzle play");
    // 💩 POOPA: his shelf with a book finished, a page, the brush, and the party
    await pg.evaluate(() => window.PoopaRender.load());
    await pg.evaluate(() => { window.__POOPA.reset(); const s = window.__POOPA.save(); s.done[1] = 2; });
    await look("#poopa-home", "#screen-poopa-home", "poopa home");
    await pg.evaluate(() => { location.hash = "#poopa-play"; });
    await look("#poopa-play", "#screen-poopa-play", "poopa play");
    // ✨ New Worlds: the hub, every world's levels, and every level at its
    // start (derived from the registry, so a new world is audited the day it lands)
    await pg.evaluate(() => window.__TOWN.reset());
    await look("#town-home", "#screen-town-home", "new worlds");
    for (const w of await pg.evaluate(() => window.__TOWN.worlds())) {
      await look("#town-" + w.id, "#screen-town-" + w.id, "new worlds " + w.id);
      for (const l of w.levels) {
        await pg.evaluate(([a, b]) => window.__TOWN.start(a, b, { seed: 3 }), [w.id, l]);
        await pg.waitForTimeout(150);
        const o = await pg.evaluate(AUDIT, w.id + "/" + l);
        surfaces += 1; runs += o.runs; judged += o.judged; fails.push(...o.fails);
      }
    }
    assert.ok(await pg.evaluate(() => /⭐ 1/.test(document.querySelector(".bn-pad--1 .bn-pad__stars").textContent)), "fixture: the waiting pad shows its ⭐ count");
    await pg.evaluate(() => window.__BOARD.start("rainbow", "mom", false, 3, 0));
    await look("#board-play", "#screen-board-play", "game night rainbow");
    // EVERY box on the shelf, DERIVED from the data: this audit used to play
    // Moon Race and Rainbow Trail only, while the shelf grew to thirty games,
    // each drawing its own board (doors, pots, cards, hands, a bingo card…)
    const boxes = await pg.evaluate(() => window.BoardData.BOXES.map((b) => b.id));
    assert.ok(boxes.length >= 20, `fixture: only ${boxes.length} Game Night boxes`);
    for (const box of boxes) {
      await pg.evaluate((b) => { window.__BOARD.reset({ introSeen: true, done: { moon: 2, apple: 2 } }); window.__BOARD.start(b, "river", true, 3, 0); }, box);
      await look("#board-play", "#screen-board-play", "game night " + box);
    }
    // …and the states whose text only appears MID-TURN (the card he covers,
    // the hand he answers from, a held flower, the doors he shuts), reached
    // through the engine so no die has to land
    for (const [box, drive] of BOARD_MIDTURN) {
      const ok = await pg.evaluate((a) => {
        window.__BOARD.reset({ introSeen: true });
        const L = window.BoardLogic;
        const st = L.create({ board: a[0], seats: [{ who: "josh" }, { who: "river", cpu: true }], seed: 5, first: a[0] === "gofish" ? 1 : 0 });
        if (!(0, eval)("(" + a[1] + ")")(L, st)) return false;
        return window.__BOARD.load(a[0], st);
      }, [box, drive.toString()]);
      assert.ok(ok, `fixture: ${box} reached its mid-turn state`);
      await look("#board-play", "#screen-board-play", "game night " + box + " mid-turn");
    }
    // DERIVED from the live registry, so a 241st game is audited the day it lands
    const ids = await pg.evaluate(() => (window.JoshGames || []).map((g) => g.id));
    assert.ok(ids.length >= 200, `only ${ids.length} games registered — the walk would be near-vacuous`);
    for (const id of ids) await look("#" + id, "#screen-" + id, id);

    assert.deepEqual(fails.slice(0, 8), [],
      `${fails.length} text run(s) below WCAG AA (first 8 shown; grouped by CSS rule they are usually far fewer)`);
    // A derivation fails OPEN: a broken walk, a blinded text scan or a bgOf that
    // returns nothing all pass on an empty set, so the population is asserted.
    assert.ok(surfaces >= 240, `only ${surfaces} surfaces audited`);
    assert.ok(runs >= 2000, `only ${runs} text runs seen — the scan went blind`);
    assert.ok(judged >= 500, `only ${judged} runs were actually SCORED — the exemptions swallowed the audit`);
  } finally { await ctx.close(); }
});

test("Word Cards: every text run clears WCAG AA on all eight card colours", async () => {
  // wordcards.html is the one standalone PAGE in this app — its own inline CSS,
  // it never loads main.css — so no contrast pass had ever reached it. Measured
  // from the shipped literals, four runs were below AA and every one of them was
  // on a LIGHT fill, which is the mechanism: dark ink on this card's eight hues
  // is only 5.01:1 at its WORST, so there is no headroom to dim on and even
  // opacity .90 breaches (4.39). On the dark ground the same trick is fine —
  // white at .50 there is 5.22 — which is why the failures cluster.
  //
  //   .all small       16px/700 ink .50   3.35:1 on white   (the 503-card count)
  //   .chip .ct        14px/700 ink .55   2.46..3.51        (each deck's count)
  //   .hint            15px/700 ink .42   1.95..2.49        ("tap me")
  //   .letters .team   on a .14 INK plate 2.78 on purple    (sh / ch / th)
  //
  // The last is the sharpest and is a different defect from the other three: a
  // dark plate under already-dark ink DARKENS the background it sits on, so the
  // highlighted tile rendered fainter than its plain siblings (3.18..5.33) —
  // below even the 3.0 large-text bar — on the digraph skill his June 2026
  // report lists as his working edge. A highlight has to be the clearest mark
  // on the strip, not the faintest.
  //
  // reducedMotion is LOAD-BEARING, not precautionary: `.face` carries
  // `transition: background .35s ease`, so sampling after a Next click would
  // read a card colour still BLENDING between two hues rather than either of
  // them — and `.pop` ramps the word's opacity from .3. Both are gated under
  // reduce, which is the fix a red verify-live already taught this repo.
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, reducedMotion: "reduce",
  });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    const runs = [];
    const cardHues = new Set();
    const boardFills = new Set();
    const sweep = async () => {
      for (const r of await pg.evaluate(auditContrast)) runs.push(r);
    };
    // The card's OWN fill, read off `.face`. Counting distinct backgrounds
    // across all runs looked like the same thing and is not: the menu shows
    // eight chips in the eight hues, so that count sits at 8 even if the card
    // never advances past its first colour. Assert the property.
    const noteHue = async () => cardHues.add(
      await pg.evaluate(() => getComputedStyle(document.querySelector(".face")).backgroundColor));
    const openDeck = async (label) => {
      await pg.evaluate((l) => {
        const b = [...document.querySelectorAll(".chip")].find((x) => x.textContent.includes(l));
        if (b) b.click();
      }, label);
      await pg.waitForSelector(".card");
    };

    // THE MENU IS AN INNER SCROLLER AND THE AUDIT ONLY SCORES WHAT IS PAINTED,
    // so a single sweep saw one screenful of it and silently dropped the rest.
    // It passed for as long as `.all` happened to sit above the fold; adding a
    // section pushed it below and the fixture floor caught it. Walk the whole
    // scroller instead, which also means every deck chip is audited rather than
    // the first four.
    const sweepMenu = async () => {
      await sweep();
      let more = true;
      while (more) {
        more = await pg.evaluate(() => {
          const m = document.querySelector("#menu");
          const at = m.scrollTop;
          m.scrollTop = Math.min(at + m.clientHeight * 0.85, m.scrollHeight);
          return m.scrollTop > at + 1;
        });
        if (more) await sweep();
      }
      await pg.evaluate(() => { document.querySelector("#menu").scrollTop = 0; });
    };

    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await sweepMenu();                               // the MENU: chips, counts, headings

    // Eight cards, because `--card` cycles COLORS[i % 8] — so a walk of eight
    // is what scores every hue the card can take. Both FACES of each: the front
    // carries the word and the hint, the back the picture and the sound strip.
    await openDeck("Sound Teams");                   // the deck that has team tiles
    for (let k = 0; k < 8; k++) {
      await noteHue();
      await sweep();
      await pg.click(".card");                       // flip
      await sweep();
      await pg.click("#next");
    }
    await pg.click("#back");
    await pg.waitForSelector("#grid .chip");
    // A letter-team deck marks the team on the FRONT of the card too, on the
    // same .55 white plate the strip gives a team tile — and the front word is
    // FULL ink where the strip is .7, so it is the lighter case of a pair this
    // test already scores. Walked anyway rather than argued: a new text run on
    // a new plate is exactly what an audit scoped to known surfaces misses.
    await openDeck("like duck");                     // the ck deck
    for (let k = 0; k < 4; k++) {
      await sweep();
      await pg.click(".card");
      await sweep();
      await pg.click("#next");
    }
    await pg.click("#back");
    await pg.waitForSelector("#grid .chip");
    await openDeck("Sight Words");                   // the deck that renders .pic.sentence
    for (let k = 0; k < 4; k++) {
      await sweep();
      await pg.click(".card");
      await sweep();
      await pg.click("#next");
    }
    await pg.click("#back");
    await pg.waitForSelector("#grid .chip");
    // …and the Chinese deck, whose back is THREE runs where every other card's
    // is one picture or one sentence. Those runs take the 4.5 bar rather than
    // the strip's 3.0 — they are not large text — and on a light fill there is
    // no headroom to dim, which is the mechanism behind every finding this test
    // was written for. A brand-new set of runs is exactly what an audit scoped
    // to the surfaces it was written against misses.
    await pg.click("#hanziBtn");
    await pg.waitForSelector(".card");
    for (let k = 0; k < 4; k++) {
      await sweep();
      await pg.click(".card");
      await sweep();
      await pg.click("#next");
    }
    // …AND THE MATCHING BOARD, whose character tile takes THREE different fills
    // — white while it waits, the card yellow while it is held, green once it
    // is matched — so one run is scored against three backgrounds that exist
    // nowhere else on this page. That is exactly the case this audit's own
    // comment above says it misses: a brand-new set of runs on new fills.
    await pg.click("#back");
    await pg.waitForSelector("#grid .chip");
    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");
    const noteTile = async () => boardFills.add(await pg.evaluate(() =>
      getComputedStyle(document.querySelector("#mchars .mtile")).backgroundColor));
    await noteTile();
    await sweep();                                   // plain
    await pg.evaluate(() => document.querySelector("#mchars .mtile").click());
    await noteTile();
    await sweep();                                   // held
    await pg.evaluate(() => {
      const ch = document.querySelector("#mchars .mtile").dataset.ch;
      document.querySelector('#mpics [data-ch="' + ch + '"]').click();
    });
    await noteTile();
    await sweep();                                   // matched

    // …AND THE LISTENING BOARD. Its words sit on the matching board's own white
    // tile and a found word turns the same green, but a SIGHT word's reward is
    // a SENTENCE on the prompt tile, which takes the card's colour — so eight
    // sight rounds in a row score it on all eight hues.
    await pg.click("#mback");
    await pg.waitForSelector("#grid .chip");
    const hearHues = new Set();
    const firstSight = await pg.evaluate(() => hDeckOnce().findIndex((w) => w[2] === "sight"));
    assert.ok(firstSight > 0, "fixture: the listening ladder has no sight words");
    for (let k = 0; k < 8; k++) {
      await pg.evaluate((n) => localStorage.setItem("wc-hear-at", String(n)), firstSight + k);
      await pg.click("#hearBtn");
      await pg.waitForSelector("#hear:not(.hidden)");
      if (k === 0) await sweep();                    // the three words, waiting
      await pg.evaluate(() => document.querySelector("#hchoices [data-correct]").click());
      hearHues.add(await pg.evaluate(() => getComputedStyle(document.getElementById("hsay")).backgroundColor));
      await sweep();                                 // the found word + its sentence
      await pg.click("#hback");
      await pg.waitForSelector("#grid .chip");
    }

    // …AND THE 新字 SCREEN, which prints text nowhere else on this page does:
    // the character's key line, its word with the new character MARKED, the
    // part glyphs in their two part colours, the grown-up's note, the marked
    // sentence and its translation, and the lesson's cheer. Every step is
    // walked, because each one is a different set of runs on the stage.
    await pg.evaluate(() => { localStorage.removeItem("wc-learn-at"); document.getElementById("learnBtn").click(); });
    await pg.waitForSelector("#learn:not(.hidden)");
    const lgo = () => pg.evaluate(() => document.getElementById("lgo").click());
    await sweep();                                   // meet: the character and its key line
    await lgo(); await sweep();                      // see: a WORD story (its word, marked)
    await lgo(); await sweep();                      // find: three white tiles
    await pg.evaluate(() => document.querySelector('#lrow [data-correct="1"]').click());
    await sweep();                                   // …one of them answered
    await pg.waitForTimeout(1700);
    await sweep();                                   // read: the marked sentence + its translation
    await lgo(); await lgo(); await sweep();         // the next character's see: a PARTS story
    await pg.evaluate(() => {                        // straight to the lesson's review
      lp = lPages.findIndex((p) => p.kind === "review"); lRender();
    });
    await sweep();                                   // ask: the review board
    for (let k = 0; k < 4 && (await pg.evaluate(() => lPhase)) === "ask"; k++) {
      await pg.evaluate(() => document.querySelector('#lrow [data-correct="1"]').click());
      await pg.waitForTimeout(1700);
    }
    await sweep();                                   // cheer: the lesson's characters
    await pg.evaluate(() => { document.getElementById("lback").click(); localStorage.removeItem("wc-learn-at"); });

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);

    // FIXTURE FLOOR. A derived population fails OPEN — a walker that stopped
    // matching would audit nothing and report a clean sweep, which is exactly
    // how a contrast pass can pass while measuring the screen behind it.
    assert.ok(runs.length >= 120, `the audit must find real text (saw ${runs.length} runs)`);
    assert.equal(cardHues.size, 8,
      `the card cycles eight hues and each must be scored (saw ${cardHues.size}: ` +
      `${[...cardHues].join(" ")})`);
    assert.ok(runs.some((r) => r.onCard), "fixture: no run was scored on a card at all");
    const saw = (s) => runs.some((r) => r.sel.includes(s));
    assert.ok(saw(".team"), "fixture: no digraph tile was audited — it is the point of this test");
    // The front-of-card mark shares the .team class with the strip's tile (that
    // is the point — one mark, two surfaces), so `sel` cannot tell them apart.
    // A SPLIT word can: `duck` yields the text run "du" beside a marked "ck"
    // only when the front is marked at all, so this is the front one.
    assert.ok(runs.some((r) => r.sel.includes("word") && r.text === "du"),
      "fixture: the front of the card never showed a split word, so its team mark went unaudited");
    assert.ok(saw(".hint"), "fixture: the front-of-card hint was never audited");
    assert.ok(saw(".ct"), "fixture: the deck chips' card counts were never audited");
    assert.ok(saw("small"), "fixture: the Every-word card count was never audited");
    for (const run of ["hz__key", "hz__zh", "hz__en"])
      assert.ok(saw(run), `fixture: the Chinese card's ${run} run was never audited`);
    assert.ok(saw("mchar"), "fixture: the matching board's character tile was never audited");
    assert.ok(saw("hword"), "fixture: the listening board's words were never audited");
    assert.ok(saw("hcue"), "fixture: a sight word's sentence on the prompt tile was never audited");
    // the listening tile is white paper in a frame of the card's color, so its
    // sentence sits on one background, whatever the color of the day
    assert.deepEqual([...hearHues].map((h) => h.replace(/\D+/g, " ").trim()), ["255 255 255"], "a sentence on the prompt tile sits on white paper");
    // By CLASS, not substring: "lchar" is inside "lchar1", so a substring
    // match let the cheer's characters stand in for the meet step's big one.
    const sawClass = (k) => runs.some((r) => r.sel.split(/[.#]/).slice(1).includes(k));
    for (const run of ["lchar", "lkey", "lword", "lmark", "lnote", "lpartg", "lzh", "len", "lchar1", "lsayn"])
      assert.ok(sawClass(run), `fixture: the 新字 screen's ${run} run was never audited`);
    // …and the 中文 cards' own English speaker, a white card in the deck's nav
    // that exists on no other deck — by CLASS, so 新字's "lsayn" cannot stand in.
    assert.ok(sawClass("nsayn"), "fixture: the 中文 cards' English speaker label was never audited");
    assert.equal(boardFills.size, 3,
      "a board tile takes three fills — waiting, held and matched — and each is a " +
      `different background the same run has to clear (saw ${boardFills.size}: ` +
      `${[...boardFills].join(" ")})`);

    // The compositing model's own precondition, asserted rather than assumed.
    const dimmed = [...new Set(runs.filter((r) => r.ancestorOpacity < 0.999).map((r) => r.sel))];
    assert.deepEqual(dimmed, [],
      `an ancestor dims its whole subtree, so this model would score these wrong: ${dimmed.join(", ")}`);

    const fails = runs.filter((r) => r.ratio < r.bar);
    const worst = [...new Map(fails.map((f) =>
      [f.sel + f.bg, `${f.sel} "${f.text}" ${f.ratio.toFixed(2)}:1 on rgb(${f.bg}) (bar ${f.bar})`],
    )).values()];
    assert.equal(fails.length, 0,
      `${fails.length} text run(s) below WCAG AA: ${worst.slice(0, 8).join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: the strip stays LARGE text, so its .7 ink keeps the 3.0 bar", async () => {
  // The strip is the one run whose WCAG bar can move under it. `fit()` shrinks
  // per word down to a floor of 13px, and at 26px/800 the strip is LARGE text
  // (bar 3.0), where ink at .7 measures 3.18..5.33 and passes on every card.
  // Below 18.66px bold it becomes NORMAL text, bar 4.5, and that same ink fails
  // on six of the eight hues — a contrast failure caused by a LENGTH, with no
  // colour changed anywhere.
  //
  // 320 is the viewport that can separate those two states and the only one:
  // measured, the shrink loop engages ONLY there (helicopter takes it to 24px)
  // while 390 and 834 never leave their start size. So this is a real second
  // size rather than a fence — the bar is a property of the rendered font size,
  // and 320 is where that size is smallest.
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 568 }, reducedMotion: "reduce",
  });
  const pg = await ctx.newPage();
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.click("#allBtn");
    await pg.waitForSelector(".card");
    const r = await pg.evaluate(() => {
      const L = document.querySelector(".letters");
      const next = document.getElementById("next");
      let min = Infinity, worst = "", n = 0;
      while (next && document.getElementById("fin").classList.contains("hidden") && n++ < 700) { // (to the party after the last card)
        const s = parseFloat(getComputedStyle(L).fontSize);
        if (s < min) { min = s; worst = document.getElementById("word").textContent; }
        next.click();
      }
      return { min, worst, n, weight: parseInt(getComputedStyle(L).fontWeight, 10) };
    });
    assert.ok(r.n > 400, `fixture: the walk must cover the whole deck (saw ${r.n})`);
    assert.ok(r.weight >= 700, `fixture: the large-text threshold assumes bold (saw ${r.weight})`);
    assert.ok(r.min >= 18.66,
      `the sound strip shrank to ${r.min}px on "${r.worst}", which is NORMAL text — ` +
      `its .7 ink is 3.18:1 at worst and needs 4.5 there, so a long word would ` +
      `become a contrast failure with no colour changed`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: the card grows with the screen, and the MENU deliberately does not", async () => {
  // The strip test one above proved the SOUND STRIP scales. It did not ask
  // whether the CARD does, and measured, it did not: `.wrap` capped at 560px,
  // so from 600px up the card froze at 524 while the viewport grew to 1024 —
  // 89-91% of the width on every phone, then 68 / 63 / 51%. Its contents froze
  // with it: the picture pinned to its 8rem cap and the word to a literal 132,
  // so THE WORD HE READS WAS EXACTLY THE SAME SIZE on a 390px phone and an
  // 834px iPad. That is "a tablet must never be stingier than a phone" on the
  // one page no audit reaches.
  //
  // Note why the earlier pass missed it, because the shape recurs: it measured
  // picture / card WIDTH, found a constant 24% at every size, and concluded the
  // picture was not shortchanged. True — and useless, because BOTH terms capped
  // at the same 600px breakpoint. A ratio that holds while both of its terms
  // are frozen tells you nothing about either.
  const read = async (w, h) => {
    const c = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    const pg = await c.newPage();
    try {
      await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      const menu = await pg.evaluate(() => document.getElementById("menu").clientWidth);
      // The word is sized to fit, so its px depends on WHICH word: open the deck
      // on "pig" by its saved place, never on whatever the shuffle puts first —
      // adding flashlight reshuffled "All words" from pig to flower, and the
      // pin below moved with no layout change at all.
      await pg.evaluate(() => localStorage.setItem("wc-at-all",
        String(teachingOrder(WORDS.slice(), "All words").findIndex((w) => w[0] === "pig"))));
      await pg.click("#allBtn");
      await pg.waitForSelector(".card");
      assert.equal(await pg.textContent("#word"), "pig", "fixture: the deck opened on pig");
      await pg.click(".card");                       // the picture lives on the back
      const r = await pg.evaluate(() => {
        const card = document.querySelector(".card");
        const px = (el) => parseFloat(getComputedStyle(el).fontSize);
        return {
          card: card.clientWidth,
          word: px(document.querySelector(".word")),
          pic: px(document.querySelector(".back-face .pic")),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      return { ...r, menu };
    } finally {
      await c.close();
    }
  };

  const sizes = [[320, 568], [390, 844], [414, 896], [768, 1024], [834, 1112], [1024, 1366]];
  const got = [];
  for (const [w, h] of sizes) got.push({ w, ...(await read(w, h)) });
  const at = (w) => got.find((g) => g.w === w);
  const phone = at(390), tablet = at(834);

  // Nothing may spill sideways at any of them — a wider card is only an
  // improvement if it still fits.
  for (const g of got) assert.equal(g.overflow, 0, `${g.w}px overflows by ${g.overflow}px`);

  // THE PHONE IS UNCHANGED BY CONSTRUCTION, and pinned so it stays a conscious
  // decision. Not by a breakpoint — the deck's cap is UNCONDITIONAL, because a
  // `max-width` on a `width: 100%` box can only cap and never expand, so it is
  // inert at every phone width on its own. The word's vw track crosses 132 only
  // at 471px, above every phone. (The picture was 86px here, a fifth of the card,
  // until 2026-12: it IS the answer, so it takes two fifths now, on its sticker.)
  assert.deepEqual(
    { card: at(320).card, word: at(320).word, pic: Math.round(at(320).pic) },
    { card: 284, word: 123, pic: 118 }, "320px must render exactly as it shipped");
  assert.deepEqual(
    { card: phone.card, word: phone.word, pic: Math.round(phone.pic) },
    { card: 354, word: 132, pic: 144 }, "390px must render exactly as it shipped");
  assert.equal(at(414).word, 132, "414px is still a phone and must not gain");

  // ...and a tablet must genuinely GAIN. The bars are measured separations
  // between the two states, not slacks: on the shipped-before code these read
  // card x1.48, word x1.00 and picture x1.49, and they now read x2.21, x1.77
  // and x2.13. The WORD is the sharpest — it was literally the same number.
  const grew = (k) => tablet[k] / phone[k];
  assert.ok(grew("word") >= 1.4,
    `the word he READS must be bigger on a tablet: ${phone.word}px at 390 vs ` +
    `${tablet.word}px at 834 (x${grew("word").toFixed(2)}, need x1.4)`);
  assert.ok(grew("card") >= 1.8,
    `the card must grow with the screen: ${phone.card}px vs ${tablet.card}px ` +
    `(x${grew("card").toFixed(2)}, need x1.8)`);
  assert.ok(grew("pic") >= 1.8,
    `the picture must grow with the screen: ${Math.round(phone.pic)}px vs ` +
    `${Math.round(tablet.pic)}px (x${grew("pic").toFixed(2)}, need x1.8)`);

  // No width may hand back LESS than a narrower one. This cannot catch the
  // defect above (the old values were flat, never decreasing) — it is here for
  // the opposite regression, a cap that starts binding too early.
  for (let k = 1; k < got.length; k++) {
    for (const f of ["card", "word", "pic"]) {
      assert.ok(got[k][f] >= got[k - 1][f] - 0.01,
        `${f} shrinks from ${got[k - 1].w}px to ${got[k].w}px ` +
        `(${Math.round(got[k - 1][f])} -> ${Math.round(got[k][f])})`);
    }
  }

  // THE SIGHT DECK'S SENTENCE IS THE SIBLING CAP, and it is checked here rather
  // than in a test of its own because it is the same claim: `.pic.sentence` had
  // the identical 2.6rem ceiling and went the WRONG way against the card — 60%
  // of its width on a phone and 41% on an 834 tablet. Raising one cap and
  // leaving its neighbour one CSS line below is the fix-it-where-you-found-it
  // class this project keeps paying for.
  const sentence = async (w, h) => {
    const c = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    const pg = await c.newPage();
    try {
      await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      await pg.evaluate(() => {
        const b = [...document.querySelectorAll(".chip")].find((x) => x.textContent.includes("Sight Words"));
        if (b) b.click();
      });
      await pg.waitForSelector(".card");
      await pg.click(".card");
      return await pg.evaluate(() => ({
        px: parseFloat(getComputedStyle(document.querySelector(".back-face .pic")).fontSize),
        card: document.querySelector(".card").clientWidth,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
    } finally {
      await c.close();
    }
  };
  const sPhone = await sentence(390, 844), sTablet = await sentence(834, 1112);
  assert.equal(sPhone.overflow, 0, "the sight deck overflows on a phone");
  assert.equal(sTablet.overflow, 0, "the sight deck overflows on a tablet");
  assert.equal(Math.round(sPhone.px), 41, `the phone's sentence is 41px (saw ${sPhone.px})`);
  const sGrew = sTablet.px / sPhone.px;
  assert.ok(sGrew >= 1.7,
    `the sight sentence must grow with the card too: ${Math.round(sPhone.px)}px at 390 vs ` +
    `${Math.round(sTablet.px)}px at 834 (x${sGrew.toFixed(2)}, need x1.7)`);

  // AND THE MENU IS A DELIBERATE NON-CHANGE, pinned so nobody "finishes the
  // job" by widening it too. Its chips already measure 255px at 834, and 14
  // categories fill EVENLY only at two columns — 3 and 4 both orphan a card,
  // which is the same even-fill law the fort's contents row is held to. So the
  // menu keeps the 560 cap while the deck leaves it.
  assert.equal(tablet.menu, at(390).menu > 560 ? tablet.menu : 560,
    `the menu must keep its 560px cap (saw ${tablet.menu})`);
  assert.ok(tablet.card > tablet.menu,
    `the deck must be the one that grew: card ${tablet.card} vs menu ${tablet.menu}`);
});

test("Word Cards: every control SAYS what it is, and the answer stays off the tree", async () => {
  // The axis this page had never been measured on. Josh's world, 华丽's world
  // and the fort have all had an accessible-name pass; the one standalone PAGE
  // in the app had not — the same scope hole its contrast pass turned out to
  // have. Measured on the shipped page, three defects, all the recorded class:
  //
  //   18 of 18 menu chips carried NO aria-label, so each announced its icon,
  //     its name and its count run together — "First Words46 cards" — exactly
  //     as the fort's difficulty chips read "Normal24/40" before their fix;
  //   the card's name was a STATIC "Flip the card", byte-identical before and
  //     after the flip, so the one control this page exists for never said
  //     which card it was nor what had just happened; and
  //   `backface-visibility` hides a face from the EYE and not from assistive
  //     tech, so both faces sat in the tree at once and the card read
  //     "elephanttap me [picture]elephant" — the ANSWER, before it was turned.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.waitForSelector(".chip");

    // ── the menu ────────────────────────────────────────────────────────────
    const menu = await pg.evaluate(() => {
      const out = [];
      for (const b of document.querySelectorAll("#menu .chip")) {
        out.push({
          label: b.getAttribute("aria-label"),
          nm: b.querySelector(".nm").textContent.trim(),
          // DERIVED from what the chip actually PRINTS, never a literal here:
          // a hard-coded count in the label is then caught on the first deck
          // whose size differs from it.
          ct: b.querySelector(".ct").textContent.trim(),
          raw: b.textContent.replace(/\s+/g, " ").trim(),
        });
      }
      // DERIVED over every deck button. This read `getElementById("allBtn")`,
      // and the moment a SECOND one landed (the 中文 deck) the law quietly
      // narrowed to the one button it was written against. It takes the `.mode`
      // buttons too — 写字, 配对, 👂 and 新字 print a name and a count exactly
      // as a deck button does, and walking `.all` alone left all four out.
      const alls = [...document.querySelectorAll("#menu .all, #menu .mode")].map((b) => {
        const small = b.querySelector("small");
        const ct = small.textContent.trim();
        return {
          id: b.id,
          // the name half is whatever the button says BESIDES its count
          lbl: b.textContent.replace(small.textContent, "").replace(/\s+/g, " ").trim(),
          ct,
          name: (b.getAttribute("aria-label") || b.textContent).replace(/\s+/g, " ").trim(),
        };
      });
      const title = document.querySelector(".title");
      const tcs = getComputedStyle(title);
      return {
        chips: out,
        alls,
        outline: [...document.querySelectorAll("h1,h2,h3,h4")].map((h) => h.tagName + ":" + h.textContent.trim()),
        titleTag: title.tagName,
        titleMargin: tcs.marginTop + " " + tcs.marginBottom,
      };
    });

    // FIXTURE, and it is what makes the count clause falsifiable: the decks are
    // genuinely different sizes, so a label that prints one fixed number is
    // wrong on all but one of them. A suite where every deck held the same
    // count could not tell a derived label from a typed one.
    assert.ok(menu.chips.length >= 15, `expected the full deck menu, saw ${menu.chips.length} chips`);
    const sizes = new Set(menu.chips.map((c) => c.ct));
    assert.ok(sizes.size >= 3,
      `fixture: the decks must differ in size or a hard-coded count would pass (saw ${sizes.size} distinct)`);

    for (const c of menu.chips) {
      assert.ok(c.label, `the "${c.nm}" chip has no aria-label, so it announces ${JSON.stringify(c.raw)}`);
      assert.ok(c.label.includes(c.nm), `the "${c.nm}" chip must be announced by NAME (saw ${JSON.stringify(c.label)})`);
      const n = c.ct.match(/\d+/)[0];
      assert.ok(new RegExp("(^|\\D)" + n + "(\\D|$)").test(c.label),
        `the "${c.nm}" chip prints ${c.ct} and announces ${JSON.stringify(c.label)} — the two must agree`);
      // the defect itself: name and number colliding into one spoken word
      assert.ok(!c.label.includes(c.nm + n),
        `the "${c.nm}" chip runs its name into its count: ${JSON.stringify(c.label)}`);
    }

    // A RECORDED NON-CHANGE: a deck button needs no aria-label, because its two
    // parts are already separate text nodes and it announces "Every word 503
    // cards". Pinned as the property (both parts, not run together) rather than
    // as an absence, so it stays true whichever way a future edit takes it.
    //
    // THE CLAIM IS ABOUT THE DOM TEXT, NOT THE ACCESSIBLE NAME, and that is the
    // whole point of this clause. The 中文 button shipped as `</span><small>`
    // with no whitespace between them, i.e. "…Characters120 cards" in the DOM —
    // and Chromium's accname algorithm inserts a space at the grid-item
    // boundary, so it read back perfectly here with the defect present. An
    // accname assertion could not have failed on it. A literal space in the
    // markup makes the separation true on every engine, which matters because
    // the engine Josh's iPad speaks with is WebKit and this sandbox has none.
    //
    // Floor first: this is exactly how the law was lost. Narrow the walk back
    // to one button and the second deck is checked by nothing.
    assert.ok(menu.alls.length >= 6,
      `expected every deck and mode button, saw ${menu.alls.length} — a narrowed walk checks nothing`);
    for (const a of menu.alls) {
      assert.ok(a.lbl, `a deck button announces no name at all (${a.id})`);
      assert.ok(/\d/.test(a.ct), `the "${a.lbl}" deck button prints no count (saw ${JSON.stringify(a.ct)})`);
      const n = a.ct.match(/\d+/)[0];
      assert.ok(a.name.includes(a.lbl),
        `the "${a.lbl}" deck button must be announced by NAME (saw ${JSON.stringify(a.name)})`);
      assert.ok(new RegExp("(^|\\D)" + n + "(\\D|$)").test(a.name),
        `the "${a.lbl}" deck button prints ${a.ct} and announces ${JSON.stringify(a.name)} — the two must agree`);
      // the defect itself: the deck's name and its size colliding into one word
      assert.ok(!a.name.includes(a.lbl + n),
        `the "${a.lbl}" deck button runs its name into its count: ${JSON.stringify(a.name)}`);
    }

    // ── the document's own outline ─────────────────────────────────────────
    // It began at h2 with no h1, so the page's NAME was in no heading at all
    // and a reader navigating by heading landed straight in "Learning to read".
    // The swap is free ONLY because `.title` overrides all three properties an
    // h1 differs by — measured byte-identical at 320, 390 and 834 (same box,
    // same first chip, same document height) — so the margin is pinned here:
    // drop it from `.title` and the UA's own 0.67em would move the whole menu.
    assert.equal(menu.titleTag, "H1", `the page's name must be its top-level heading (saw <${menu.titleTag}>)`);
    assert.equal(menu.titleMargin, "6px 2px",
      `.title must keep declaring its own margin, or an h1 takes the UA's (saw ${menu.titleMargin})`);
    // The claim is "never skips a level", and this was a LITERAL ["H1","H2","H2"]
    // — which cannot express that and breaks the moment a section is added, as
    // the Letter teams section did. Asserted as the property instead, so a
    // fourth section inherits it, with a floor because a walk that stopped
    // matching would pass on an empty outline.
    const levels = menu.outline.map((h) => parseInt(h.split(":")[0].slice(1), 10));
    assert.ok(levels.length >= 3, `the menu's outline is missing (saw ${levels.length} headings)`);
    assert.equal(levels[0], 1, `the outline must open at h1 (saw h${levels[0]})`);
    for (let k = 1; k < levels.length; k++)
      assert.ok(levels[k] <= levels[k - 1] + 1,
        `the outline skips a level: ${JSON.stringify(menu.outline)}`);

    // ── the card ────────────────────────────────────────────────────────────
    const openDeck = async (host, name) => {
      await pg.evaluate(({ host, name }) => {
        for (const b of document.querySelectorAll(host + " .chip"))
          if (b.querySelector(".nm").textContent.trim() === name) b.click();
      }, { host, name });
      await pg.waitForTimeout(250);
    };
    const readCard = () => pg.evaluate(() => {
      const card = document.getElementById("card");
      return {
        flipped: card.classList.contains("flipped"),
        label: card.getAttribute("aria-label"),
        word: document.getElementById("word").textContent,
        // the sound tiles as the STRIP renders them — the label must read the
        // same split, or the two have drifted
        parts: [...document.querySelectorAll("#letters span")].map((s) => s.textContent),
        back: document.getElementById("pic").textContent,
        frontHidden: document.getElementById("frontFace").getAttribute("aria-hidden"),
        backHidden: document.getElementById("backFace").getAttribute("aria-hidden"),
        backLabel: document.getElementById("back").getAttribute("aria-label"),
      };
    });

    await openDeck("#grid", "Animals");
    let c = await readCard();

    assert.notEqual(c.label, "Flip the card",
      "the card's name must say WHICH card it is, not a fixed instruction");
    assert.ok(c.label.includes(c.word), `the card must be announced by its word (saw ${JSON.stringify(c.label)})`);
    assert.match(c.label, /picture/i, `an unflipped picture card must say what tapping shows (saw ${JSON.stringify(c.label)})`);
    assert.equal(c.frontHidden, "false", "the face you can SEE must be in the accessibility tree");
    assert.equal(c.backHidden, "true",
      `the turned-away face must NOT be — it holds the answer (${JSON.stringify(c.back)})`);

    // and the deck's own back button: "Animals" does not say it LEAVES Animals
    assert.ok(c.backLabel && /back/i.test(c.backLabel),
      `the deck's back button must name where it goes (saw ${JSON.stringify(c.backLabel)})`);

    const before = c.label;
    await pg.click("#card");
    await pg.waitForTimeout(650);
    c = await readCard();

    assert.ok(c.flipped, "fixture: the tap must have flipped the card");
    assert.notEqual(c.label, before, "the name must change when the card turns over — it is a different side");
    assert.ok(c.label.includes(c.word), `the flipped card must still name its word (saw ${JSON.stringify(c.label)})`);
    // The tiles are separate boxes on screen and run together as text, so the
    // split has to be spoken one sound at a time or the strip's whole point is
    // lost on the channel it matters most for.
    assert.ok(c.parts.length >= 2, `fixture: "${c.word}" must split into tiles (saw ${c.parts.length})`);
    assert.ok(c.label.includes(c.parts.join(", ")),
      `the label must read the SAME split the strip renders (${c.parts.join("-")} vs ${JSON.stringify(c.label)})`);
    assert.equal(c.frontHidden, "true", "the turned-away front must leave the tree in its turn");
    assert.equal(c.backHidden, "false", "the face you can now SEE must be in the tree");

    // ── moving on resets it ────────────────────────────────────────────────
    await pg.click("#next");
    await pg.waitForTimeout(250);
    const d = await readCard();
    assert.notEqual(d.word, c.word, "fixture: Next must reach a different card");
    assert.ok(d.label.includes(d.word), `the name must follow the NEW word (saw ${JSON.stringify(d.label)})`);
    assert.match(d.label, /picture/i, "a fresh card is unflipped, so its name must offer the picture again");
    assert.equal(d.backHidden, "true", "a fresh card hides its answer again");

    // ── the sight deck asks a different question ───────────────────────────
    await pg.click("#back");
    await pg.waitForTimeout(200);
    await openDeck("#readGrid", "Sight Words");
    let s = await readCard();
    assert.match(s.label, /sentence/i,
      `a sight card shows a SENTENCE, not a picture (saw ${JSON.stringify(s.label)})`);
    assert.doesNotMatch(s.label, /picture/i, "a sight card must not promise a picture it does not have");
    await pg.click("#card");
    await pg.waitForTimeout(650);
    s = await readCard();
    assert.ok(s.label.includes(s.back),
      `a flipped sight card must read its sentence (${JSON.stringify(s.back)} vs ${JSON.stringify(s.label)})`);

    // ── 新字: every control on the screen names itself, in every step ─────
    // DERIVED over the screen's buttons, so a control added to it later is
    // held to the same bar: a name that is not just a picture, and never the
    // answer while he is being asked for it.
    await pg.click("#back");
    await pg.waitForTimeout(200);
    await pg.evaluate(() => document.getElementById("learnBtn").click());
    const learnNames = () => pg.evaluate(() => {
      const ch = lCard()[0];
      return {
        ch, phase: lPhase,
        stage: document.getElementById("lstage").getAttribute("aria-label"),
        buttons: [...document.querySelectorAll("#learn button")].filter((b) => b.getClientRects().length)
          .map((b) => ({ id: b.id || b.className, name: (b.getAttribute("aria-label") || b.textContent).trim(),
                         lang: (b.querySelector("[lang]") || b).getAttribute("lang") })),
      };
    });
    const seenPhases = new Set();
    for (let step = 0; step < 3; step++) {
      const l = await learnNames();
      seenPhases.add(l.phase);
      assert.ok(l.buttons.length >= 5, `fixture: the 新字 screen shows only ${l.buttons.length} controls`);
      for (const b of l.buttons)
        assert.match(b.name, /\p{L}/u, `the 新字 control "${b.id}" in the ${l.phase} step is named only by a picture: ${JSON.stringify(b.name)}`);
      if (l.phase === "find") {
        assert.ok(!l.stage.includes(l.ch), `the stage names the answer while asking for it: "${l.stage}"`);
        const tiles = l.buttons.filter((b) => b.id === "mtile");
        assert.equal(tiles.length, 3, "fixture: the find board is three tiles");
        for (const t of tiles) assert.equal(t.lang, "zh-CN", `a tile named ${t.name} is not marked Chinese`);
      } else {
        assert.ok(l.stage.includes(l.ch), `the ${l.phase} step must name its character: "${l.stage}"`);
      }
      await pg.evaluate(() => document.getElementById("lgo").click());
    }
    assert.deepEqual([...seenPhases], ["look", "see", "find"], "fixture: the walk must reach the question");

    assert.deepEqual(errs, [], "no page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards: every letter team he is learning has its own deck", async () => {
  // Josh's profile puts phonograms / digraphs on the WORKING list — his
  // challenge edge, the thing to practise. The splitter already knew fourteen
  // letter teams and exactly THREE of them (sh, ch, th) had a deck: measured on
  // the deck as supplied, ck carried 15 words, oo 18, ow 14, ee 12 and not one
  // was reachable as a lesson. A phonogram also generalises where a rime does
  // not — -ock only ever helps with rock and sock, while ck helps with bucket,
  // ticket and backpack too, which is exactly the step from decoding a 3-letter
  // word (his MASTERED) to reading a two-syllable one.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });

    const r = await pg.evaluate(() => {
      // The chips live in TWO grids now — Letter teams and Bossy R — so the
      // population claim below has to read both. This test caught the split
      // itself when bossy r shipped, which is the right failure: its claim is
      // "every team that clears the bar has a deck", and reading one CONTAINER
      // quietly narrowed that to "...and is in this grid". Which grid a team
      // lands in is the bossy-r test's business, not this one's.
      const grab = (id) => [...document.querySelectorAll("#" + id + " .chip")].map((b) => ({
        pg: b.querySelector(".ic").textContent,
        nm: b.querySelector(".nm").textContent,
        ct: b.querySelector(".ct").textContent,
        say: b.getAttribute("aria-label"),
      }));
      const teamChips = grab("teamGrid"), chips = [...teamChips, ...grab("bossyGrid")];
      // What the DATA says a chip should exist for, computed the same way the
      // page does but read back out, so the two can be compared.
      const eligible = SOUND_RULES.map((x) => x[0]).filter((p) => teamWords(p).length >= TEAM_MIN);
      const decks = {};
      for (const p of eligible) decks[p] = teamWords(p).map((w) => w[0]);
      // Is every card in a team's deck a card the SPLITTER puts that team in?
      const strays = [];
      for (const p of eligible)
        for (const w of decks[p])
          if (!sounds(w).some((t) => t.toLowerCase() === p)) strays.push(p + ":" + w);
      return { chips, teamChips, eligible, decks, strays, min: TEAM_MIN, like: TEAM_LIKE,
               plain: eligible.filter((p) => !BOSSY.test(p)),
               count: Object.fromEntries(SOUND_RULES.map((x) => [x[0], teamWords(x[0]).length])),
               sh: decks.sh, ck: decks.ck };
    });

    // 1. THE POPULATION IS DERIVED. A chip exists for exactly the teams that
    //    clear the bar — so a team that reaches it when a card is added gets a
    //    deck with no code change, and a thin one (tch, ay, oi, oy) is
    //    excluded by the count rather than by being left off a list.
    //    That deepEqual is a WIRING check and it FLATTENS: both sides read
    //    TEAM_MIN, so moving the bar moves both and it stays green. It proves
    //    the chips FOLLOW the data and nothing about how many there are — the
    //    two clauses under it are what cannot flatten, and what a hard-coded
    //    list of three fires on.
    assert.deepEqual([...r.chips.map((c) => c.pg)].sort(), [...r.eligible].sort(),
      "a team that clears the bar has no chip in either grid");
    assert.deepEqual(r.teamChips.map((c) => c.pg), r.plain,
      "the Letter teams grid is not the non-bossy teams the data says clear the bar");
    assert.ok(r.eligible.length >= 10,
      `only ${r.eligible.length} letter teams have a deck — the section is barely a section`);
    // igh joined with flashlight 🔦 (2026-12): light, lightning, firefighter
    // left it one card short of the bar, and a missing picture kept it there.
    for (const p of ["sh", "ch", "th", "ck", "ng", "ee", "oo", "ow", "igh"])
      assert.ok(r.eligible.includes(p), `${p} has no deck of its own`);

    // 2. EVERY DECK IS DERIVED FROM THE SPLITTER, which is what stops a chip
    //    promising a team the card then splits some other way. anchor and
    //    parachute leave the ch deck by the splitter excepting them, not by a
    //    second list remembering to.
    assert.deepEqual(r.strays, [],
      `a team deck holds a card whose own sound strip does not show that team: ${r.strays.join(", ")}`);
    for (const w of ["anchor", "parachute"])
      assert.ok(!r.decks.ch.includes(w), `"${w}" is in the ch deck but its ch is a different sound`);

    // 3. THE COUNT IS COUNTED. Falsifiable only because the decks differ in
    //    size: a typed "15 cards" is caught on whichever chip is not 15.
    for (const c of r.chips)
      assert.equal(c.ct, r.decks[c.pg].length + " cards",
        `the ${c.pg} chip prints ${c.ct} for a deck of ${r.decks[c.pg].length}`);

    // 4. THE CHIP SAYS ITS TEAM. The team is printed in the icon slot and an
    //    icon slot is aria-hidden, so without an explicit label the one thing
    //    the chip is about is the one thing it never announces.
    for (const c of r.chips)
      assert.equal(c.say, c.pg + ", " + c.nm + ", " + c.ct,
        `the ${c.pg} chip announces ${JSON.stringify(c.say)}`);

    // 5. THE EXEMPLAR LEADS ITS OWN DECK AND IS A REAL MEMBER OF IT. Picked by
    //    length alone the oo deck led with "hook", which teaches one of oo's
    //    two sounds while the name everybody knows is "oo like MOON".
    for (const p of r.eligible) {
      assert.ok(r.like[p], `the ${p} deck has no declared exemplar`);
      assert.equal(r.decks[p][0], r.like[p],
        `the ${p} deck opens on ${r.decks[p][0]}, not on its own exemplar ${r.like[p]}`);
    }
    assert.equal(r.like.oo, "moon", "oo is taught as moon, not as one of its other sound's words");
    //    ...and the MIRROR of that, which is the half that was missing. Every
    //    DECLARED exemplar must still HAVE a deck. Clause 1's deepEqual
    //    FLATTENS (chips and eligible both read TEAM_MIN and teamWords), so a
    //    deck falling below the bar removes the chip from the page AND from
    //    the expectation and stays green; the floor beside it tolerates losing
    //    EIGHT decks. Measured, three decks sit at EXACTLY the bar (oa, ph, qu
    //    at 4 cards), so one card leaving any of them — re-split by a new
    //    splitter exception, say — silently deletes a lesson from the section.
    //    This needs no count of its own: TEAM_LIKE declares which teams are
    //    LESSONS, the bar is the MECHANISM, and the two must agree. The upward
    //    direction is already the clause above (a 19th deck is red until its
    //    exemplar is declared), so the two halves together are two-sided.
    const orphan = Object.keys(r.like).filter((p) => !r.eligible.includes(p));
    assert.deepEqual(orphan, [],
      "a team is taught in TEAM_LIKE but no longer clears the " + r.min + "-card bar, so its "
      + "chip silently vanished from the page: "
      + orphan.map((p) => p + " (" + r.count[p] + " cards)").join(", "));

    // 6. SCAFFOLDED SHORT WORD FIRST — after the exemplar a deck never steps
    //    back down in length, so it opens on the 3- and 4-letter words he
    //    already decodes and walks out to the two-syllable ones.
    for (const p of r.eligible) {
      const len = r.decks[p].slice(1).map((w) => w.length);
      for (let k = 1; k < len.length; k++)
        assert.ok(len[k] >= len[k - 1],
          `the ${p} deck steps back down in length at ${r.decks[p][k + 1]}`);
    }
    // (joystick joined at backpack's length, so the claim is the LENGTH, not one word.)
    assert.equal(r.ck[r.ck.length - 1].length, Math.max(...r.ck.map((w) => w.length)), "the ck deck should end on its longest word");
    assert.ok(r.ck.includes("backpack"), "backpack, the word with ck twice, must stay in the ck deck");

    // 7. THE TEAM IS MARKED ON THE FRONT OF THE CARD, on exactly the tiles the
    //    strip will show a moment later — never on a substring that merely
    //    looks like the team. backpack is what makes that falsifiable: it
    //    carries TWO ck tiles, so a mark built with indexOf finds one.
    const mark = await pg.evaluate(() => {
      [...document.querySelectorAll("#teamGrid .chip")]
        .find((b) => b.querySelector(".ic").textContent === "ck").click();
      const out = [];
      const word = document.querySelector(".word");
      for (let k = 0; k < teamWords("ck").length; k++) {
        out.push({
          text: word.textContent,
          marked: [...word.querySelectorAll(".team")].map((s) => s.textContent),
          tiles: sounds(word.textContent).filter((t) => t.toLowerCase() === "ck").length,
        });
        document.querySelector("#next").click();
      }
      return out;
    });
    for (const m of mark) {
      assert.ok(m.marked.length > 0, `"${m.text}" is in the ck deck with no ck marked on it`);
      assert.equal(m.marked.length, m.tiles,
        `"${m.text}" has ${m.tiles} ck tiles but ${m.marked.length} marked`);
      for (const t of m.marked)
        assert.equal(t.toLowerCase(), "ck", `the ck deck marked ${JSON.stringify(t)}`);
    }
    assert.ok(mark.some((m) => m.text === "backpack" && m.marked.length === 2),
      "backpack carries two ck tiles and both must be marked");

    assert.deepEqual(errs, [], `page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: bossy r is its own lesson, and not a substring match", async () => {
  // The letter-teams pass measured bossy r as the single biggest win left for
  // two-syllable words — er alone carries 42 substring hits, ar 27, or 16, ir
  // 13, ur 8 — and deliberately scoped it OUT, because "substring matching is
  // about half wrong". That is the whole difficulty and it is a content
  // problem, not a code one: bear, hare and pear carry "ar" and say /air/;
  // earth says /er/; heart says /ar/ but is SPELLED ear; parrot and carrot are
  // a short a; lizard and wizard end in /erd/; worm says "werm"; and doctor,
  // tractor and anchor end in the /er/ sound while being spelled -or.
  //
  // So the deck is derived from the SPLITTER, exactly like every other team,
  // and the judgement lives in the splitter's own exception lists. The clauses
  // that matter here are the ones that drive those exclusions, because a
  // substring implementation passes everything else in this test.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });

    const r = await pg.evaluate(() => {
      const grab = (id) => [...document.querySelectorAll("#" + id + " .chip")].map((b) => ({
        pg: b.querySelector(".ic").textContent,
        nm: b.querySelector(".nm").textContent,
        ct: b.querySelector(".ct").textContent,
        say: b.getAttribute("aria-label"),
      }));
      const eligible = SOUND_RULES.map((x) => x[0]).filter((p) => teamWords(p).length >= TEAM_MIN);
      const decks = {};
      for (const p of eligible) decks[p] = teamWords(p).map((w) => w[0]);
      return {
        bossy: grab("bossyGrid"), team: grab("teamGrid"), eligible, decks, like: TEAM_LIKE,
        // The predicate itself, read back so it can be held to the DEFINITION
        // rather than to today's five answers.
        isPattern: typeof BOSSY === "object" && BOSSY instanceof RegExp,
        vowelR: ["ar", "er", "ir", "or", "ur"].filter((x) => BOSSY.test(x)),
        teamR: ["air", "oar", "ear"].filter((x) => BOSSY.test(x)),
        notR: ["sh", "ow", "ee", "oo"].filter((x) => BOSSY.test(x)),
        splits: { chair: sounds("chair").join("-"), skateboard: sounds("skateboard").join("-"),
                  squirrel: sounds("squirrel").join("-"), bear: sounds("bear").join("-"),
                  four: sounds("four").join("-"), door: sounds("door").join("-"),
                  watch: sounds("watch").join("-") },
      };
    });

    // 1. THE PARTITION IS DERIVED, AND IT IS THE PHONICS DEFINITION. A vowel
    //    with an r after it stops saying its own name; air/oar/ear are vowel
    //    TEAMS with an r and are a different lesson, which is why the pattern
    //    is a single vowel rather than one-or-more.
    assert.ok(r.isPattern, "the Bossy R partition is no longer a pattern");
    assert.deepEqual(r.vowelR, ["ar", "er", "ir", "or", "ur"],
      "a single vowel followed by r must be bossy r — that is the definition");
    assert.deepEqual(r.teamR, [], `${r.teamR.join(", ")} is a vowel TEAM with an r, not bossy r`);
    assert.deepEqual(r.notR, [], `${r.notR.join(", ")} has no r in it at all`);

    // 2. THE TWO GRIDS SPLIT THE SAME POPULATION AND LOSE NOTHING. This is a
    //    wiring check and it FLATTENS — both sides read BOSSY — so it proves
    //    the grids FOLLOW the pattern and nothing about which teams are in it.
    //    Clause 1 is what cannot flatten; the structural half (no hand-written
    //    list of the five) lives in site.test.js.
    const bossyPgs = r.bossy.map((c) => c.pg), teamPgs = r.team.map((c) => c.pg);
    assert.deepEqual([...teamPgs, ...bossyPgs].sort(), [...r.eligible].sort(),
      "a team that clears the bar landed in neither grid, or in both");
    assert.deepEqual(bossyPgs, r.eligible.filter((p) => /^[aeiou]r$/.test(p)),
      "the Bossy R grid is not the vowel+r teams that clear the bar");
    assert.equal(bossyPgs.length, 5, `Bossy R shows ${bossyPgs.length} chips, not the five`);
    assert.ok(teamPgs.every((p) => !/^[aeiou]r$/.test(p)),
      "a bossy r team is still sitting in the Letter teams grid");

    // 3. THE EXCLUSIONS — the whole reason this took a content pass. Every word
    //    below carries its team's letters and does NOT say that team, and a
    //    substring implementation puts every one of them in the deck.
    const OUT = {
      ar: ["bear", "pear", "hare", "heart", "earth", "beard", "scared",
           "parrot", "carrot", "parachute", "lizard", "wizard", "kangaroo"],
      er: ["berry", "cherry", "ferry", "strawberry", "zero", "deer"],
      ir: ["fire", "firefighter", "giraffe", "siren", "mirror", "chair", "fairy"],
      or: ["worm", "doctor", "tractor", "anchor", "scissors", "mirror", "motorbike", "door"],
      ur: ["four", "dinosaur", "burrito"],
    };
    for (const p of Object.keys(OUT))
      for (const w of OUT[p])
        assert.ok(!r.decks[p].includes(w),
          `"${w}" is in the ${p} deck — its letters do not say that team, so the deck teaches a lie`);

    // 4. AND THE POSITIVES ARE REALLY THERE, or clause 3 is satisfied by an
    //    empty deck. These are the words the lesson is built on.
    const IN = {
      ar: ["car", "star", "shark", "farmer", "guitar"],
      er: ["tiger", "water", "butter", "mermaid", "helicopter"],
      ir: ["bird", "girl", "shirt", "squirrel", "third"],
      or: ["corn", "fork", "storm", "horse", "unicorn"],
      ur: ["turtle", "purple", "surf", "burger"],
    };
    for (const p of Object.keys(IN))
      for (const w of IN[p])
        assert.ok(r.decks[p].includes(w), `"${w}" is missing from the ${p} deck`);

    // 5. THE SPLITTER'S PRECEDENCE, driven rather than read. air has to beat ai
    //    and oar has to beat oa, or chair and skateboard split through the
    //    middle of the sound. squirrel is the one that shows the split is
    //    syllable-honest: squir|rel, so ir takes the first r and the second
    //    starts the next syllable rather than the pair collapsing to "rr".
    assert.equal(r.splits.chair, "ch-air", "chair must split ch-air — air out-ranks ai");
    assert.equal(r.splits.skateboard, "s-k-a-t-e-b-oar-d",
      "skateboard must split with an oar tile — oar out-ranks oa");
    assert.equal(r.splits.squirrel, "s-qu-ir-r-e-l", "squirrel splits squir|rel");
    assert.equal(r.splits.bear, "b-e-a-r", "bear must not take an ar tile — it says /air/");
    assert.equal(r.splits.four, "f-o-u-r", "four must not take a ur tile — it says /or/");
    assert.equal(r.splits.door, "d-o-o-r", "door must not take an or tile — its /or/ is spelled oor");
    //    tch is in this clause because its guarantee is PRESENCE and not order:
    //    ch cannot match a string starting "tch", so the two can never compete,
    //    and the "tch before ch" pin that used to stand in site.test.js could
    //    not fail. This one can — delete the rule and watch splits w-a-t-ch.
    assert.equal(r.splits.watch, "w-a-tch", "watch must take a tch tile, or the tch rule is gone");

    // 6. EACH DECK OPENS ON THE NAME EVERYBODY USES FOR IT, and that name is a
    //    real member of the deck it names. ar/er/ir/or/ur are traditionally
    //    taught as car / her / bird / corn / hurt, and three of those five have
    //    no picture at Emoji <= 13.0 — so the exemplars are the picture words
    //    closest to them, which is a judgement and therefore declared.
    for (const p of bossyPgs) {
      assert.ok(r.like[p], `the ${p} deck has no declared exemplar`);
      assert.ok(r.decks[p].includes(r.like[p]),
        `the ${p} deck is taught as "${r.like[p]}", which is not one of its own cards`);
      assert.equal(r.decks[p][0], r.like[p],
        `the ${p} deck opens on ${r.decks[p][0]}, not on its own exemplar ${r.like[p]}`);
    }
    assert.equal(r.like.ar, "car", "ar is taught as car");
    assert.equal(r.like.ir, "bird", "ir is taught as bird");

    // 7. THE CHIP SAYS ITS TEAM AND COUNTS ITS OWN CARDS. Falsifiable only
    //    because the five decks differ in size: a typed count is caught on
    //    whichever chip is not that number.
    for (const c of r.bossy) {
      assert.equal(c.ct, r.decks[c.pg].length + " cards",
        `the ${c.pg} chip prints ${c.ct} for a deck of ${r.decks[c.pg].length}`);
      assert.equal(c.say, c.pg + ", " + c.nm + ", " + c.ct,
        `the ${c.pg} chip announces ${JSON.stringify(c.say)}`);
    }
    assert.ok(new Set(r.bossy.map((c) => c.ct)).size >= 4,
      "the bossy decks are all the same size, so a typed count could not be caught");

    assert.deepEqual(errs, [], `page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});



test("Word Cards: the families deck underlines the ending it is teaching", async () => {
  // The families deck's whole lesson is the MARK. Seeing -at in cat, bat, rat
  // and hat IS the pattern, which is why that deck is grouped rather than
  // shuffled, and the render's own comment says so. Its sibling — the letter
  // team's mark — is driven and mutation-proven in the test above; this one was
  // named by no test at all, so the underline could have stopped painting with
  // the suite green and Word Families would have quietly become a plain list of
  // words. Measured before writing: 74 cards, 28 rimes, exactly one correct
  // mark on every one. So this is COVERAGE, not a fix.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });

    // Walks a whole reading deck card by card, reporting what the word says,
    // what is underlined on it, and which family the DATA declares it in.
    const walk = (name) => pg.evaluate((want) => {
      const chip = [...document.querySelectorAll("#readGrid .chip")]
        .find((b) => b.querySelector(".nm").textContent.indexOf(want) >= 0);
      if (!chip) return { err: `no "${want}" chip on the reading row` };
      chip.click();
      const declared = {};
      for (const [rime, list] of FAMILIES) for (const w of list) declared[w] = rime;
      const wordEl = document.getElementById("word");
      const out = [];
      for (let n = 0; n < deck.length; n++) {
        const marks = [...wordEl.querySelectorAll(".rime")];
        const text = wordEl.textContent;
        out.push({
          text,
          marks: marks.map((s) => s.textContent),
          declared: declared[text] || null,
        });
        document.getElementById("next").click();
      }
      return { out, members: Object.keys(declared).length, taught: FAMILIES.map((f) => f[0]) };
    }, name);

    const fam = await walk("Families");
    assert.ok(!fam.err, fam.err);

    // 1. NON-VACUITY. A walk that visited nothing, or a deck that lost most of
    //    its rimes, must not read as a pass.
    assert.ok(fam.out.length >= 50, `only ${fam.out.length} family cards walked`);
    assert.equal(fam.out.length, fam.members,
      `the deck deals ${fam.out.length} cards for ${fam.members} declared family words`);
    const rimes = new Set(fam.out.map((c) => c.declared));
    assert.ok(rimes.size >= 20, `only ${rimes.size} distinct rimes across the deck`);

    for (const c of fam.out) {
      assert.ok(c.declared, `"${c.text}" is in the families deck but in no family`);
      // 2. EVERY card carries exactly one mark — the failure mode is silence.
      assert.equal(c.marks.length, 1,
        `"${c.text}" shows ${c.marks.length} underlined endings, not 1`);
      // 3. And it is the family the word is DECLARED in, which is what
      //    separates a membership lookup from a suffix match: FAMILIES lists
      //    -at before -oat and -ar before -ear, so a suffix-first rimeOf marks
      //    goat as -at and bear as -ar. (The expectation is read from FAMILIES,
      //    as rimeOf is — that half cannot fail. What it pins is the RENDER,
      //    and those two words are what make it falsifiable.)
      assert.equal(c.marks[0], c.declared,
        `"${c.text}" underlines -${c.marks[0]}, but it is taught in -${c.declared}`);
    }
    // (A fourth clause — that the mark is the word's last node — was written
    // and DELETED: on this data it cannot fail on its own. The card's text is
    // checked, the mark's text is checked, and a site.test.js clause already
    // proves every family word ends with its rime, so any mutation that moves
    // the mark trips one of the three above first. Every mutation tried fired
    // an earlier clause, which is the definition of decoration here.)

    // 4. GROUPED, not shuffled. The other half of the same lesson: cat-bat-rat
    //    -hat sitting together is what makes the underline mean anything, and
    //    start() branches on exactly that. Each family must be ONE unbroken run.
    const runs = {};
    let prev = null, order = [];
    for (const c of fam.out) {
      if (c.declared !== prev) { order.push(c.declared); prev = c.declared; }
      runs[c.declared] = (runs[c.declared] || 0) + 1;
    }
    const split = [...new Set(order.filter((r, n) => order.indexOf(r) !== n))];
    assert.deepEqual(split, [],
      `the families deck is not grouped: -${split.slice(0, 5).join(", -")}` +
      `${split.length > 5 ? ` and ${split.length - 5} more` : ""} dealt in more than one run`);
    // ("one run per family" is implied by the clause above — order cannot repeat
    //  and hold a duplicate — so instead pin the SEQUENCE, which grouping alone
    //  does not: the families are taught short-a first and a reversed deal
    //  passes every clause above it.)
    assert.deepEqual(order, fam.taught,
      "the families are not dealt in the order they are taught");
    for (const w of ["goat", "bear"])
      assert.ok(fam.out.some((c) => c.text === w),
        `${w} is what makes clause 3 falsifiable and it is no longer in the deck`);

    // 5. CONTROL. First Words is full of the same three-letter words, and must
    //    show no underline at all — otherwise "mark the last two letters of
    //    everything" would satisfy every clause above.
    const first = await walk("First Words");
    assert.ok(!first.err, first.err);
    const shared = first.out.filter((c) => c.declared).length;
    assert.ok(shared >= 3,
      `only ${shared} First Words cards are family members, so this control proves nothing`);
    const stray = first.out.filter((c) => c.marks.length);
    assert.deepEqual(stray.map((c) => c.text), [],
      "First Words is not a families deck and must underline nothing");

    assert.deepEqual(errs, [], `page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: the Chinese deck teaches a CHARACTER, and says so in Chinese", async () => {
  // The owner asked for the 120 characters of the 第2級總字表 as their own
  // button, working "just like the English game": flip it, hear it, see a
  // picture and a sentence. Everything below is that promise, driven.
  //
  // The card's shape is genuinely different from every other deck here, which
  // is why it needs its own test: the front is ONE character rather than a
  // word, and the back answers three questions (how do I say it, what does it
  // mean, what does it look like in use) where every other back is one picture
  // or one sentence.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    const SC = /PingFang|Hiragino Sans GB|Heiti|Source Han Sans SC|Noto Sans CJK SC|Microsoft YaHei/;

    const r = await pg.evaluate(() => {
      const btn = document.getElementById("hanziBtn");
      const label = btn.getAttribute("aria-label") || btn.textContent;
      const count = btn.querySelector("small").textContent;
      btn.click();
      const cd = document.getElementById("card"), wd = document.getElementById("word"),
            pic = document.getElementById("pic"), L = document.getElementById("letters");
      const fam = (el) => getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "").trim();
      const read = () => {
        const c = deck[i];
        const front = cd.getAttribute("aria-label");
        cd.click();                                   // flip
        const back = cd.getAttribute("aria-label");
        const out = {
          card: c, front, back,
          ch: wd.textContent, chLang: wd.getAttribute("lang"), chFam: fam(wd),
          chPx: parseFloat(getComputedStyle(wd).fontSize),
          pic: pic.textContent, picCls: pic.className,
          frontHidden: document.getElementById("frontFace").getAttribute("aria-hidden"),
          backHidden: document.getElementById("backFace").getAttribute("aria-hidden"),
          teamTiles: L.querySelectorAll("span.team").length,
          kids: [...L.children].map((el) => ({
            cls: el.className, text: el.textContent,
            lang: el.getAttribute("lang"), fam: fam(el),
          })),
        };
        cd.click();                                   // and back to the front
        return out;
      };
      const first = read();
      i = 7; unflipInstantly(); render(false);
      const later = read();
      return { label, count, n: deck.length, first, later,
               kind: (function(){ try { return atKey(); } catch (e) { return null; } })() };
    });
    assert.deepEqual(errs, [], `page errors: ${errs.join(" | ")}`);

    // (1) The button. Its printed count and the deck it actually opens are two
    //     independent quantities, so a typed label cannot satisfy this.
    assert.equal(r.n, 120, `the Chinese deck holds ${r.n} cards, not the 120 of the printed table`);
    assert.equal(r.count, r.n + " cards",
      `the button says "${r.count}" and opens ${r.n} cards`);
    assert.match(r.label, /Chinese/i, "the button never says what it opens");
    assert.equal(r.kind, "wc-at-hanzi",
      "the Chinese deck shares its saved place with another deck, so finishing one moves the other");

    for (const [when, c] of [["first card", r.first], ["card 8", r.later]]) {
      const [ch, picture, , py, gloss, sentence, translation] = c.card;

      // (2) The FRONT is the character, in a Simplified Chinese face and marked
      //     as Chinese — this page's own family opens with a JAPANESE font, so
      //     inheriting it would have drawn Japanese forms and dropped the
      //     simplified-only characters entirely.
      assert.equal(c.ch, ch, `${when}: the front shows "${c.ch}" and the card is ${ch}`);
      assert.equal(c.chLang, "zh-CN", `${when}: the character is not marked as Chinese`);
      assert.match(c.chFam, SC, `${when}: the character renders in "${c.chFam}", not a Simplified Chinese face`);
      assert.ok(c.chPx >= 90, `${when}: the character is only ${c.chPx}px — a han glyph carries far more stroke detail than a word`);

      // (3) The BACK: the picture, then how to SAY it, what it MEANS, and the
      //     sentence with its translation.
      assert.equal(c.pic, picture, `${when}: the back shows the wrong picture`);
      assert.match(c.picCls, /\bhz\b/, `${when}: the picture is not sized for a card that also carries three lines of text`);
      assert.deepEqual(c.kids.map((k) => k.cls), ["hz__key", "hz__zh", "hz__en"],
        `${when}: the back is not [how to say it, the sentence, the translation]`);
      assert.equal(c.kids[0].text, py + " · " + gloss, `${when}: the reading and the meaning are wrong`);
      assert.equal(c.kids[1].text, sentence, `${when}: the sentence is wrong`);
      assert.equal(c.kids[2].text, translation, `${when}: the translation is wrong`);
      assert.equal(c.kids[1].lang, "zh-CN", `${when}: the sentence is not marked as Chinese`);
      assert.match(c.kids[1].fam, SC, `${when}: the sentence renders in "${c.kids[1].fam}", not a Simplified Chinese face`);
      assert.equal(c.kids[0].lang, null, `${when}: the pinyin line is marked Chinese, so it would be read as han`);

      // (4) sounds() splits ENGLISH letters. Run on a character it returns one
      //     tile of noise, and a strip of noise under the answer is worse than
      //     no strip, so a hanzi card has none.
      assert.equal(c.teamTiles, 0, `${when}: a sound-out tile appeared on a Chinese card`);

      // (5) The card's own name. The front must not give the answer away — the
      //     character IS the question — so it names the CARD and nothing else;
      //     the back carries the reading, the meaning and the translation,
      //     because that IS the answer.
      assert.ok(!c.front.includes(sentence) && !c.front.includes(translation),
        `${when}: the front of the card announces the answer: "${c.front}"`);
      for (const part of [py, gloss, translation])
        assert.ok(c.back.includes(part), `${when}: the back never says "${part}": "${c.back}"`);
      // …and the face that is turned away stays off the tree, or both are read.
      assert.equal(c.frontHidden, "true", `${when}: the front is still readable once flipped`);
      assert.equal(c.backHidden, "false", `${when}: the back is hidden while it is showing`);
    }
    // The two cards must genuinely differ, or every clause above could be
    // satisfied by one hard-coded card.
    assert.notEqual(r.first.card[0], r.later.card[0], "fixture: both reads landed on the same card");
    assert.equal(r.first.front.replace(/\d+/g, "#"), r.later.front.replace(/\d+/g, "#"),
      "the front label differs between cards, so something about the answer is leaking into it");
  } finally {
    await ctx.close();
  }
});

test("Word Cards: a Chinese card is SPOKEN in Chinese, character and sentence", async () => {
  // A character is one syllable and its tone is most of what makes it a word,
  // so the card says the SENTENCE too — which is also the only thing on the
  // card a grown-up who reads no Chinese can use. And the language has to
  // travel with the text: left on the page's en-US voice, 我有五个手指 is read
  // as letter noise, which sounds exactly like a broken feature.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    // speechSynthesis is a READ-ONLY accessor, so a plain assignment silently
    // no-ops and the real (silent, headless) engine answers — which reads as a
    // feature that never fired rather than a stub that never installed. Same
    // trap as localStorage in the private-mode test, so the stub verifies
    // itself before anything is measured.
    const ok = await pg.evaluate(() => {
      window.__said = [];
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          __stub: true, cancel() {}, getVoices() { return []; },
          speak(u) { window.__said.push({ text: u.text, lang: u.lang }); },
        },
      });
      return !!window.speechSynthesis.__stub;
    });
    assert.ok(ok, "fixture: the speech stub never installed, so nothing below measures anything");

    // The sound toggle lives on the DECK screen, not the menu, so a deck has to
    // be open before it can be turned on — and it is remembered from there.
    await pg.click("#hanziBtn");
    await pg.waitForSelector(".card");
    await pg.click("#sound");                            // RULE 5: off by default
    const say = async (open) => pg.evaluate((sel) => {
      window.__said.length = 0;
      if (sel) document.querySelector(sel).click();
      document.getElementById("card").click();          // flip -> speak
      const c = deck[i];
      return { said: window.__said.slice(), card: c };
    }, open);

    const zh = await say(null);
    assert.equal(zh.said.length, 1, `a flip must speak exactly once (spoke ${zh.said.length} times)`);
    assert.equal(zh.said[0].lang, "zh-CN",
      `a Chinese card is spoken as "${zh.said[0].lang}", so an English voice reads the characters as letters`);
    assert.ok(zh.said[0].text.includes(zh.card[0]),
      `the spoken line "${zh.said[0].text}" does not contain the character ${zh.card[0]}`);
    assert.ok(zh.said[0].text.includes(zh.card[5]),
      `the spoken line "${zh.said[0].text}" does not contain the card's sentence, which is the only place its tone lives in a word`);

    // THE CONTROL, and the clause that makes the one above mean anything: a
    // page that always said zh-CN would pass every assertion so far.
    await pg.click("#back");
    await pg.waitForSelector("#grid .chip");
    const en = await say("#allBtn");
    assert.equal(en.said[0].lang, "en-US", `an English card is now spoken as "${en.said[0].lang}"`);
    assert.equal(en.said[0].text, en.card[0],
      `an English card speaks "${en.said[0].text}" rather than just its word`);
    assert.deepEqual(errs, [], `page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: the 中文 cards' 🇺🇸 button SAYS what a character means, and its sentence, in English", async () => {
  // The owner (2026-09): "he's only 4 so he can't even read English yet by
  // himself. He also needs to know the English translation of each word." 新字
  // got a button that says it; the 中文 cards carried the same meaning and the
  // same translation as TEXT only. This drives the real button:
  //   - it is offered on the Chinese cards and NOWHERE else (an English card is
  //     already English), and it fits between ◀ and ▶ at the tap floor, 16px
  //     clear of both, on the narrowest phone;
  //   - pressed on the FRONT it turns the card over, because the translation is
  //     of the sentence on the BACK, and it never turns the card back;
  //   - it says the CURRENT card, with a Chinese word in a Chinese voice;
  //   - with sound off it is a request for sound, not a dead button;
  //   - and the flip itself still says the CHINESE, and only the Chinese.
  for (const [w, h] of [[390, 844], [320, 568]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    try {
      await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      const offered = () => pg.evaluate(() => document.getElementById("nsay").getClientRects().length > 0);
      await pg.evaluate(() => document.querySelector("#grid .chip").click());
      assert.ok(!(await offered()), `${w}px: an ENGLISH card offers the English speaker — the card is already English`);
      await pg.evaluate(() => document.getElementById("back").click());
      await pg.evaluate(() => document.getElementById("hanziBtn").click());
      assert.ok(await offered(), `${w}px: the Chinese cards must offer the English speaker`);
      const row = await pg.evaluate(() => {
        const b = (id) => {
          const q = document.getElementById(id).getBoundingClientRect();
          return { l: q.left, r: q.right, t: Math.round(q.top), w: q.width, h: q.height };
        };
        return { prev: b("prev"), say: b("nsay"), next: b("next"),
                 vw: document.documentElement.clientWidth,
                 ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      for (const k of ["prev", "say", "next"])
        assert.ok(Math.min(row[k].w, row[k].h) >= 75,
          `${w}px: the ${k} button is ${row[k].w}x${row[k].h} — RULE 5 wants >= 75px for little hands`);
      assert.ok(row.prev.r <= row.say.l && row.say.r <= row.next.l, `${w}px: the row must read ◀ 🇺🇸 ▶`);
      const gaps = [row.say.l - row.prev.r, row.next.l - row.say.r].map(Math.round);
      assert.ok(gaps.every((g) => g >= 16), `${w}px: the English speaker sits ${gaps.join(" / ")}px from ◀ / ▶ — RULE 5 wants >= 16`);
      assert.ok(row.say.t === row.prev.t && row.next.t === row.prev.t,
        `${w}px: the three nav buttons must share ONE row (tops ${row.prev.t} / ${row.say.t} / ${row.next.t})`);
      assert.ok(row.prev.l >= 0 && row.next.r <= row.vw, `${w}px: the nav row runs off the screen`);
      assert.ok(row.ovf <= 0, `${w}px: the deck scrolls sideways by ${row.ovf}px`);
      assert.deepEqual(errs, [], `${w}px: page errors: ${errs.join(" | ")}`);
    } finally {
      await ctx.close();
    }
  }

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed, so nothing below measures anything");
    await pg.evaluate(() => document.getElementById("hanziBtn").click());
    // Put a named card in front of him, unturned — the same way the Chinese
    // deck's own test reaches card 8 — and read everything a tap changes.
    const show = (ch) => pg.evaluate((c) => {
      i = deck.findIndex((r) => r[0] === c); unflipInstantly(); render(false);
      return i;
    }, ch);
    const press = (sel) => pg.evaluate((q) => {
      window.__said.length = 0;
      document.querySelector(q).click();
      const cd = document.getElementById("card");
      return {
        said: window.__said.map((x) => [x.text, x.lang]),
        flipped: cd.classList.contains("flipped"),
        sound: document.getElementById("sound").getAttribute("aria-pressed"),
        label: cd.getAttribute("aria-label"),
        name: document.getElementById("nsay").getAttribute("aria-label"),
        card: deck[i],
      };
    }, sel);

    // ── SOUND OFF, the card on its FRONT ─────────────────────────────────────
    assert.ok((await show("的")) >= 0, "fixture: 的 is not in the Chinese deck");
    let r = await press("#nsay");
    assert.equal(r.sound, "true", "with sound off, the English button must turn sound on — a tap on it asks for sound");
    assert.ok(r.flipped, "pressed on the front, the English button must turn the card over — the translation is of the sentence on the BACK");
    assert.deepEqual(r.said, [["of, belonging to. Dad's car.", "en-US"]],
      "the English button must say what 的 means, and its sentence, in English — never a bare 's");
    assert.ok(r.label.includes(r.card[4]),
      `turned over by the English button, the card must be announced as its back (saw ${JSON.stringify(r.label)})`);
    assert.ok(!r.name.includes(r.card[0]) && !r.name.includes(r.card[4]),
      `the English button's own name must not carry the answer (saw ${JSON.stringify(r.name)})`);

    // ── pressed AGAIN on the back: it says it again and leaves the card alone ─
    r = await press("#nsay");
    assert.ok(r.flipped, "the English button must never turn the card back to the front");
    assert.deepEqual(r.said, [["of, belonging to. Dad's car.", "en-US"]], "…and it says the same line again");

    // ── another card, with its word in a Chinese voice ───────────────────────
    await show("奶");
    r = await press("#nsay");
    assert.deepEqual(r.said,
      [["grandma.", "en-US"], ["牛奶", "zh-CN"], ["means milk. Grandma loves me.", "en-US"]],
      "the button must say the CURRENT card, and a Chinese word inside the meaning in a Chinese voice");

    // ── the real ▶: the NEXT card's line, never the last one's ───────────────
    const was = r.card;
    await pg.evaluate(() => document.getElementById("next").click());
    r = await press("#nsay");
    assert.notEqual(r.card[0], was[0], "fixture: ▶ must reach a different card");
    const tail = r.said[r.said.length - 1] || ["", ""];
    assert.ok(tail[1] === "en-US" && tail[0].endsWith(r.card[6]) && !tail[0].endsWith(was[6]),
      `after ▶ the English button must say ${r.card[0]}'s sentence ("${r.card[6]}"), said ${JSON.stringify(r.said)}`);
    for (const [t, l] of r.said)
      assert.ok(l === "zh-CN" ? /^[一-鿿]+$/.test(t) : !/[一-鿿]/.test(t),
        `an English voice must never be handed Chinese, nor a Chinese voice English: ${JSON.stringify([t, l])}`);

    // ── THE CONTROL: the flip itself still says the Chinese, and only that ────
    await show("的");
    r = await press("#card");
    assert.ok(r.flipped, "fixture: the tap must flip the card");
    assert.deepEqual(r.said, [["的。爸爸的车。", "zh-CN"]],
      "the flip must still say the character and its sentence in Chinese — the English is on demand, not added to every flip");

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: the writing pad teaches stroke ORDER, and cannot be got wrong", async () => {
  // Writing a Chinese character IS its stroke order — taught from the first day
  // of school, and a habit that has to be untaught if it is learned wrong. So
  // the three refusals below are the feature, not a detail of it: a pad that
  // accepted any stroke drawn anywhere would be finger-painting with extra
  // steps. And the fourth clause is the other half of RULE 5: it must be
  // impossible to get STUCK, so three tries and the pad writes it for him.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(String(e)));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    // The pad remembers where he got to, so a stale key from another test would
    // open it on a different character and every clause below would measure
    // something else.
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload();
    await pg.click("#writeBtn");
    await pg.waitForSelector("#write:not(.hidden)");

    // Read everything off the real screen — the character from the pad's own
    // accessible name, the stroke being asked for from the hint it is drawing.
    const state = () => pg.evaluate(() => {
      const pad = document.getElementById("wpad");
      const lab = pad.getAttribute("aria-label") || "";
      return {
        ch: lab.split(",")[0],
        lab,
        inked: document.getElementById("wdone").children.length,
        ghost: document.getElementById("wghost").children.length,
        done: pad.classList.contains("done"),
      };
    });
    // The median of the stroke the pad is currently hinting, in SCREEN pixels.
    const hintPath = () => pg.evaluate(() => {
      const pl = document.querySelector("#whint polyline");
      if (!pl) return null;
      const m = document.getElementById("wglyph").getScreenCTM();
      return pl.getAttribute("points").split(" ").map((s) => {
        const [x, y] = s.split(",").map(Number);
        const p = new DOMPoint(x, y).matrixTransform(m);
        return [p.x, p.y];
      });
    });
    const drag = async (pts) => {
      await pg.mouse.move(pts[0][0], pts[0][1]);
      await pg.mouse.down();
      for (const [x, y] of pts.slice(1)) await pg.mouse.move(x, y, { steps: 4 });
      await pg.mouse.up();
      await pg.waitForTimeout(40);
    };

    // 一 is one stroke, so the ladder has to be past it before there is a
    // SECOND stroke to trace out of turn. 二 is the first character that can
    // separate "it accepted a stroke" from "it accepted the RIGHT stroke".
    await pg.click("#wnext");
    const start = await state();
    assert.equal(start.ch, "二", `fixture: the ladder's second card should be 二, got ${start.ch}`);
    assert.equal(start.inked, 0, "a fresh character starts with nothing written");

    // 1. WRONG ORDER, the easy case. 二 is two horizontal strokes and the top
    //    one is written first; tracing the bottom one neatly must still be
    //    refused, or stroke order is decoration. NOTE which half of the judge
    //    carries this: 二's strokes are 439 units apart against a tolerance of
    //    210, so the ABSOLUTE gate alone refuses it and the "is this really the
    //    stroke I asked for" comparison is never reached. That comparison has
    //    its own clause below, on a character where it is the only thing
    //    standing between him and the wrong stroke — measured, it is what
    //    refuses 82 stroke pairs across 28 characters, and a first draft that
    //    tested only 二 passed with the comparison deleted.
    const second = await pg.evaluate(() => {
      const d = window.HANZI_STROKES["二"];
      const m = document.getElementById("wglyph").getScreenCTM();
      return d.m[1].map(([x, y]) => {
        const p = new DOMPoint(x, y).matrixTransform(m);
        return [p.x, p.y];
      });
    });
    await drag(second);
    assert.equal((await state()).inked, 0,
      "tracing stroke 2 while stroke 1 is being asked for must be refused — that refusal IS the lesson");

    // 2. BACKWARDS. Direction is the other half of stroke order: a Chinese
    //    horizontal is written left to right, and right-to-left is a different
    //    (wrong) stroke however neatly it lands on the same ink.
    const first = await hintPath();
    assert.ok(first && first.length >= 2, "the pad must hint the stroke it wants");
    await drag(first.slice().reverse());
    assert.equal((await state()).inked, 0, "a stroke drawn backwards must be refused");

    // 3. …and the right stroke, the right way, is accepted.
    await drag(first);
    const afterOne = await state();
    assert.equal(afterOne.inked, 1, "tracing the hinted stroke correctly must ink it");
    assert.match(afterOne.lab, /stroke 2 of 2/, "and the pad must move on to the next stroke");

    // 4. NO-FAIL (RULE 5). Three scribbles nowhere near it, and the pad simply
    //    writes the stroke for him. There is no score and no way to be stuck.
    const box = await pg.$eval("#wpad", (el) => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width * 0.12, r.top + r.height * 0.12, r.width * 0.2];
    });
    for (let k = 0; k < 3; k++) {
      await drag([[box[0], box[1]], [box[0] + box[2], box[1] + box[2] * 0.4], [box[0] + box[2] * 0.4, box[1] + box[2]]]);
    }
    await pg.waitForTimeout(600);
    const end = await state();
    assert.equal(end.inked, 2, "after three tries the pad writes the stroke for him — nothing here may get stuck");
    assert.ok(end.done, "and the character is finished");

    // 5. The finished character has to LOOK finished, and this is the one
    //    clause a behaviour test would have missed: the cue first greened the
    //    GHOST, which on a finished character is covered pixel-for-pixel by the
    //    ink drawn over it — so 一 finished looked exactly like 一 unfinished.
    //    Only a screenshot found it. It greens the INK now, and the second
    //    clause is what says WHY the ghost was the wrong element.
    const fin = await pg.evaluate(() => getComputedStyle(document.getElementById("wdone")).fill);
    const idle = await pg.evaluate(() => {
      const pad = document.getElementById("wpad");
      pad.classList.remove("done");
      const f = getComputedStyle(document.getElementById("wdone")).fill;
      pad.classList.add("done");
      return f;
    });
    assert.notEqual(fin, idle,
      `a finished character must not be painted the same as an unfinished one (both ${fin}) — the cue has to land on something the player can see`);
    const cover = await state();
    assert.equal(cover.inked, cover.ghost,
      "the finished ink covers every ghost stroke exactly, which is why greening the GHOST could never show");

    // 6. WRONG ORDER, the case only the COMPARISON can refuse. 鸟's third
    //    stroke sits inside its second — every point of it is within 77 units
    //    of the second, against a 210 tolerance — so re-drawing the stroke he
    //    has just finished scores 112 and the absolute gate waves it through.
    //    Only "is this a better match for some OTHER stroke?" catches it.
    const near = await pg.evaluate(() => {
      const el = document.getElementById("wnext");
      for (let k = 0; k < 200; k++) {
        if (document.getElementById("wpad").getAttribute("aria-label").split(",")[0] === "鸟") break;
        el.click();
      }
      const d = window.HANZI_STROKES["鸟"];
      // Self-verifying precondition: the wrong stroke has to be near enough
      // that the absolute gate would accept it, or this clause is vacuous and
      // would silently stop separating the two states.
      let worst = 0;
      for (const p of d.m[1]) {
        let best = Infinity;
        for (const q of d.m[2]) { const dx = p[0] - q[0], dy = p[1] - q[1]; best = Math.min(best, dx * dx + dy * dy); }
        worst = Math.max(worst, Math.sqrt(best));
      }
      return { ch: document.getElementById("wpad").getAttribute("aria-label").split(",")[0], strokes: d.s.length, worst: Math.round(worst) };
    });
    assert.equal(near.ch, "鸟", `fixture: could not reach 鸟 in the ladder (stopped on ${near.ch})`);
    assert.ok(near.worst <= 260,
      `fixture: 鸟's strokes 2 and 3 are ${near.worst} units apart — too far for the absolute gate to accept the wrong one, so this clause no longer separates the two states`);

    // write the first two strokes with ✍, then offer stroke 2 again
    await pg.click("#wshow");
    await pg.waitForTimeout(520);
    await pg.click("#wshow");
    await pg.waitForTimeout(520);
    const atThree = await state();
    assert.match(atThree.lab, /stroke 3 of 5/, `fixture: expected to be on 鸟's third stroke, saw "${atThree.lab}"`);
    const redo = await pg.evaluate(() => {
      const m = document.getElementById("wglyph").getScreenCTM();
      return window.HANZI_STROKES["鸟"].m[1].map(([x, y]) => {
        const p = new DOMPoint(x, y).matrixTransform(m);
        return [p.x, p.y];
      });
    });
    await drag(redo);
    assert.equal((await state()).inked, 2,
      "re-drawing the stroke he has just finished must be refused even though it lands inside the tolerance — that is the whole job of the better-match comparison");

    assert.deepEqual(errs, [], "the writing pad must raise no page errors");
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

test("Word Cards: the writing ladder climbs from one stroke to fifteen", async () => {
  // A four-year-old meeting the deck in its printed table order would hit 蝴
  // (15 strokes) on card ten. The ladder is derived from the stroke data, so
  // this walks what the pad actually deals rather than what a list says — and
  // the layout audit rides along, because the pad is a new screen and RULE 5's
  // floors apply to it like any other.
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload();
    // The two Chinese buttons are a PAIR — read them, write them — so they must
    // read as one. The first label was "Write the Characters", which wraps to a
    // third line at 320 and 390 while its sibling takes two, and only the
    // screenshot showed it: every box measurement passed. Asserting the EQUALITY
    // rather than a pixel bound is what keeps this honest if the type changes.
    const pair = await pg.evaluate(() => [
      Math.round(document.getElementById("hanziBtn").getBoundingClientRect().height),
      Math.round(document.getElementById("writeBtn").getBoundingClientRect().height),
    ]);
    assert.equal(pair[1], pair[0],
      `the writing button is ${pair[1]}px against the reading button's ${pair[0]}px — a label that wraps one line further makes the pair read as two unrelated things`);

    // …and the writing button must NOT wear `.all`. That class means "opens a
    // whole-library card DECK" to two derived walks — the deal-order test and
    // the mobile clipping walk both take their population from `#menu .all` —
    // so a full-width button that opens something else gets clicked by both,
    // leaves two .wrap screens visible at once, and body's flex halves the
    // width. It shipped that way for one gate: the failures read "3 deck
    // buttons but 2 walked" and "the deck's back button is 36px", which are
    // both true and neither of which names the cause. This clause does.
    const meaning = await pg.evaluate(() => {
      const out = [];
      for (const b of document.querySelectorAll("#menu .all")) {
        b.click();
        out.push({ id: b.id, opensDeck: !document.getElementById("deck").classList.contains("hidden") });
        document.getElementById("back").click();
      }
      return out;
    });
    assert.ok(meaning.length >= 2, `only ${meaning.length} .all buttons — this clause would be vacuous`);
    const notDecks = meaning.filter((m) => !m.opensDeck).map((m) => m.id);
    assert.deepEqual(notDecks, [],
      `#${notDecks.join(", #")} wears .all but does not open the card deck — .all is the population two derived walks use, so give a non-deck button .mode instead`);

    await pg.click("#writeBtn");
    await pg.waitForSelector("#write:not(.hidden)");

    // The walk is sized by the DECK — HANZI, the 120 characters he reads — and
    // NOT by the stroke file. The two were the same set until 新字, whose
    // lessons write 96 characters he has never seen, put them in the same
    // file: sized by the file (216), the walk wrapped the 120-card deck and
    // read every character twice. What the pad deals is also asserted as a
    // SET, so a writing deck that started reading the stroke file's keys — the
    // new characters, as a recall game — is caught here too.
    const { walk, deck } = await pg.evaluate(() => {
      const out = [];
      const total = HANZI.length;
      for (let k = 0; k < total; k++) {
        const ch = document.getElementById("wpad").getAttribute("aria-label").split(",")[0];
        out.push([ch, window.HANZI_STROKES[ch].s.length]);
        document.getElementById("wnext").click();
      }
      return { walk: out, deck: HANZI.map((r) => r[0]) };
    });
    assert.ok(walk.length >= 100, `only ${walk.length} cards dealt — this walk would be vacuous`);
    assert.equal(new Set(walk.map((w) => w[0])).size, walk.length,
      "every character appears exactly once in the writing deck");
    assert.deepEqual(walk.map((w) => w[0]).sort(), deck.slice().sort(),
      "the writing pad deals exactly the 120 characters he reads — the 新字 characters are introduced by their lessons, never dealt as a recall card");
    const back = walk.findIndex((w, k) => k && w[1] < walk[k - 1][1]);
    assert.equal(back, -1, back < 0 ? "" :
      `the ladder goes backwards at card ${back + 1}: ${walk[back - 1][0]} has ${walk[back - 1][1]} strokes and ${walk[back][0]} has ${walk[back][1]}`);
    assert.equal(walk[0][1], 1, `the ladder must open on the one-stroke character, got ${walk[0][0]}`);
    assert.ok(walk[walk.length - 1][1] >= 12,
      `the ladder must END on the hard ones, got ${walk[walk.length - 1][0]} at ${walk[walk.length - 1][1]} strokes`);

    // RULE 5 on the narrowest phone: nothing under the 75px kid floor, and the
    // page must not scroll sideways.
    const lay = await pg.evaluate(() => ({
      small: [...document.querySelectorAll("#write button")]
        .map((b) => { const r = b.getBoundingClientRect(); return [b.id, Math.round(r.width), Math.round(r.height)]; })
        .filter((t) => t[1] < 75 || t[2] < 75),
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    assert.deepEqual(lay.small, [], `every control on the writing pad must clear 75px: ${JSON.stringify(lay.small)}`);
    assert.equal(lay.sideways, 0, "the writing pad must not make the page scroll sideways at 320px");
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

test("Word Cards: the writing pad can SAY the character on demand", async () => {
  // Everything else on this screen speaks only when the character CHANGES or is
  // FINISHED, so mid-character there was no way to hear it again — and the only
  // repeat available was to navigate away, which throws the strokes away. The
  // flash deck has no such gap (flipping the card back and forth re-speaks it),
  // which is why this is scoped to the pad rather than to both.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload();
    // speechSynthesis is a READ-ONLY accessor, so a plain assignment silently
    // no-ops and the real (silent, headless) engine answers — which reads as a
    // feature that never fired rather than a stub that never installed. The
    // stub verifies itself before anything below is measured.
    const ok = await pg.evaluate(() => {
      window.__said = [];
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          __stub: true, cancel() {}, getVoices() { return []; },
          speak(u) { window.__said.push({ text: u.text, lang: u.lang }); },
        },
      });
      return !!window.speechSynthesis.__stub;
    });
    assert.ok(ok, "fixture: the speech stub never installed, so nothing below measures anything");

    await pg.click("#writeBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    const muted = await pg.evaluate(() => document.getElementById("wsound").classList.contains("on"));
    assert.equal(muted, false,
      "fixture: sound must start OFF (RULE 5), or the while-muted clause below proves nothing");

    // 1. It speaks, WHILE MUTED. Sound off means "do not speak at me
    //    automatically" and a tap on the word is not automatic — it is the one
    //    unambiguous request for audio on the screen. So it turns sound on
    //    rather than refusing: a control that silently does nothing is
    //    indistinguishable from a broken one to a four-year-old, and this way
    //    the toggle in the bar always matches what the device is doing.
    const first = await pg.evaluate(() => {
      window.__said.length = 0;
      document.getElementById("wsaybtn").click();
      return {
        said: window.__said.slice(),
        on: document.getElementById("wsound").classList.contains("on"),
        want: (() => { const c = wDeck[wi]; return { text: c[0] + "。" + c[5], ch: c[0] }; })(),
      };
    });
    assert.equal(first.said.length, 1,
      `the say-it button must speak exactly once, spoke ${first.said.length} times`);
    assert.equal(first.on, true,
      "a say-it tap while muted must turn sound ON, or the toggle claims silence while the device speaks");

    // 2. It goes through the ONE owner (wSpeak -> cardSpeech), so the LANGUAGE
    //    travels with the text and it says exactly what the flash card says. A
    //    Chinese line left on the page's own en-US voice is read as letter
    //    noise, which sounds precisely like a broken feature.
    assert.equal(first.said[0].lang, "zh-CN",
      `the character must be spoken in zh-CN, got ${first.said[0].lang}`);
    assert.equal(first.said[0].text, first.want.text,
      "the say-it button must say what the flash card says — the character AND its sentence, because one syllable's tone is most of what makes it a word");

    // 3. It REPEATS mid-character without disturbing the round. This is the
    //    whole point: the repeat that existed was to navigate away and back,
    //    which resets every stroke he has written.
    await pg.click("#wshow");
    await pg.waitForFunction(() => document.querySelectorAll("#wdone path").length > 0, null, { timeout: 4000 });
    const mid = await pg.evaluate(() => {
      const state = () => ({
        inked: document.querySelectorAll("#wdone path").length,
        card: document.getElementById("wcount").textContent.trim(),
        ch: wDeck[wi][0],
      });
      const was = state();
      window.__said.length = 0;
      document.getElementById("wsaybtn").click();
      return { was, now: state(), said: window.__said.slice() };
    });
    assert.ok(mid.was.inked > 0, "fixture: a stroke must be written first, or this clause proves nothing");
    assert.equal(mid.said.length, 1, `a mid-character tap must speak again, spoke ${mid.said.length} times`);
    assert.deepEqual(mid.now, mid.was,
      `saying the word must not disturb the round — it went from ${JSON.stringify(mid.was)} to ${JSON.stringify(mid.now)}`);

    // 4. It names the character it will say. An explicit label REPLACES the
    //    content for assistive tech, and the picture beside it is aria-hidden,
    //    so the character has to be IN the label or it is announced by pinyin
    //    alone. Two different cards, because a hard-coded string passes on one.
    const labels = await pg.evaluate(() => {
      const out = [];
      for (let k = 0; k < 2; k++) {
        out.push({ label: document.getElementById("wsaybtn").getAttribute("aria-label"), ch: wDeck[wi][0] });
        document.getElementById("wnext").click();
      }
      return out;
    });
    // The two-card LOOP is what makes this falsifiable: a label hard-coded to
    // one character passes on that card and fails on the next. A separate
    // "the two labels must differ" clause was written and DELETED as dominated
    // — if each label names its own card's character and the characters differ,
    // the labels differ too, so it could never fail on its own.
    for (const l of labels)
      assert.ok(l.label && l.label.includes(l.ch),
        `the say-it button must name the character it will say — ${l.ch} is not in ${JSON.stringify(l.label)}`);

    assert.deepEqual(errs, [], "no uncaught page errors while saying a character");
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

test("Word Cards: the writing pad keeps its place, INCLUDING the last character", async () => {
  // `wc-write-at` was named by NO test in the whole suite while both of its
  // siblings were driven, and the gap hid a real defect. The three place
  // memories restore with TWO different bounds and BOTH are correct, which is
  // exactly why the third had to be read rather than copied:
  //
  //   flash deck   go() is CLAMPED  -> the last card is terminal (a dead Next
  //                                   button), so `< n - 1` is a deliberate
  //                                   wrap-to-the-start
  //   配对        mGo() is MODULAR -> every index is playable, so `< len`
  //   写字        wGo() is MODULAR -> every index is playable... and it
  //                                   shipped with the DECK's bound, so
  //                                   parking on the last character and coming
  //                                   back silently started him over at 一
  //
  // That is the defect the 配对 audit identified and refused to introduce
  // ("harmonising the board onto its siblings makes round 30 silently
  // unreachable"), live in the one sibling that audit never read. The LAST
  // clause is the one that pins the difference — the first two pass on either
  // bound, so a test that only drove the middle of the ladder would have
  // shipped proving nothing about the end of it.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });

    // Put a place in the ENGLISH deck first, so the separate-key clause has
    // something it could actually collide with. A shared key looks exactly
    // like this feature working, right up until it loses one of the two.
    await pg.click("#allBtn");
    await pg.waitForSelector(".card");
    for (let k = 0; k < 2; k++) { await pg.waitForTimeout(400); await pg.click("#next"); } // a step at a time, not a burst
    await pg.click("#back");

    await pg.click("#writeBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    const opened = await pg.evaluate(() => ({ at: wi, n: wDeck.length }));
    assert.equal(opened.n, 120, `fixture: the writing ladder is ${opened.n} characters, not the deck's 120`);
    assert.equal(opened.at, 0,
      `the pad opened at character ${opened.at + 1} of a ladder he has never seen — it is reading another screen's saved place`);

    // one character at a time, the way a child steps — five presses in a burst
    // are the hammer, and the page's echo guard rightly takes them as one
    for (let k = 0; k < 5; k++) { await pg.waitForTimeout(400); await pg.click("#wnext"); }
    const walked = await pg.evaluate(() => ({
      at: wi,
      saved: localStorage.getItem("wc-write-at"),
      deckKeys: Object.keys(localStorage).filter((k) => k.startsWith("wc-at-")).sort(),
    }));
    assert.equal(walked.at, 5, "fixture: the walk did not advance five characters");
    assert.equal(walked.saved, "5",
      `the pad must save where he stopped — wc-write-at reads ${JSON.stringify(walked.saved)}`);
    assert.deepEqual(walked.deckKeys, ["wc-at-all"],
      `writing must not move his place in a flash deck: ${walked.deckKeys.join(", ")}`);

    await pg.reload({ waitUntil: "load" });
    const back = await pg.evaluate(() => {
      document.getElementById("writeBtn").click();
      const at = wi;
      document.getElementById("wback").click();
      document.getElementById("allBtn").click();
      return { at, en: i };
    });
    assert.equal(back.at, 5, `the pad reopened at character ${back.at + 1}, not where he stopped`);
    assert.equal(back.en, 2, `working through 写字 moved his place in the English deck to ${back.en}`);

    // THE CLAUSE THAT PINS THE BOUND. wGo() is modular, so ◀ from the first
    // character is a real tap that parks him on the LAST one — and with the
    // flash deck's `< len - 1` that is the one character in 120 he can never
    // come back to.
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    await pg.click("#writeBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    const fresh = await pg.evaluate(() => wi);
    assert.equal(fresh, 0, `fixture: a cleared pad must open at the first character, not ${fresh}`);
    await pg.click("#wprev");
    const parked = await pg.evaluate(() => ({ at: wi, n: wDeck.length, saved: localStorage.getItem("wc-write-at") }));
    assert.equal(parked.at, parked.n - 1,
      `fixture: the ladder must wrap, so one tap back from the first character is the last one — landed on ${parked.at}`);
    assert.equal(parked.saved, String(parked.n - 1), "fixture: parking on the last character must have been saved");

    await pg.reload({ waitUntil: "load" });
    const reopened = await pg.evaluate(() => {
      document.getElementById("writeBtn").click();
      return { at: wi, n: wDeck.length };
    });
    assert.equal(reopened.at, reopened.n - 1,
      `every index in a MODULAR ladder is a playable index, so parking on the last character must reopen there — it reopened at ${reopened.at + 1} of ${reopened.n}`);

    assert.deepEqual(errs, [], "no uncaught page errors while keeping the pad's place");
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

test("Word Cards: the Chinese deck keeps its OWN place in the deck", async () => {
  // A seeded order is only worth having if you can carry on from it, and a
  // 120-card deck is six sittings at a four-year-old's pace. The place is keyed
  // on the deck, so working through the Chinese must not move where he is in
  // the English — driven, because the two decks sharing a key would look
  // exactly like this feature working right up until it lost his place.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.click("#allBtn");
    await pg.waitForSelector(".card");
    for (let k = 0; k < 2; k++) { await pg.waitForTimeout(400); await pg.click("#next"); } // a step at a time, not a burst
    await pg.click("#back");
    await pg.click("#hanziBtn");
    await pg.waitForSelector(".card");
    // FIRST, before advancing: a deck he has never opened starts at its first
    // card whatever he has done in another one. This clause comes first because
    // a shared key lands here — it opens at the OTHER deck's place — and would
    // otherwise trip the advance check below with a message about the fixture
    // rather than about the defect.
    const opened = await pg.evaluate(() => i);
    assert.equal(opened, 0,
      `the Chinese deck opened at card ${opened + 1} of a deck he has never seen — it is reading the English deck's saved place`);
    // one card at a time (a burst of five is the hammer — see the echo guard)
    for (let k = 0; k < 5; k++) { await pg.waitForTimeout(400); await pg.click("#next"); }
    const at = await pg.evaluate(() => ({ zh: i, keys: Object.keys(localStorage).filter((k) => k.startsWith("wc-at-")).sort() }));
    assert.equal(at.zh, 5, "fixture: the walk did not advance five cards");
    assert.deepEqual(at.keys, ["wc-at-all", "wc-at-hanzi"],
      `the two decks do not keep separate places: ${at.keys.join(", ")}`);

    await pg.reload({ waitUntil: "load" });
    const back = await pg.evaluate(() => {
      document.getElementById("hanziBtn").click();
      const zh = i;
      document.getElementById("back").click();
      document.getElementById("allBtn").click();
      return { zh, en: i };
    });
    assert.equal(back.zh, 5, `the Chinese deck reopened at card ${back.zh + 1}, not where he stopped`);
    assert.equal(back.en, 2, `working through the Chinese moved his place in the English deck to ${back.en}`);
  } finally {
    await ctx.close();
  }
});


test("Word Cards: the matching board deals all 120, and no round is ambiguous", async () => {
  // The board's whole correctness lives in how a round is CHOSEN. Four
  // characters and their four pictures is only a fair question if no two of
  // them could answer for each other — 蝴 and 蝶 both mean butterfly and
  // literally share 🦋, and 看 "look" beside 找 "look for" is the same defect
  // one step subtler. clash() already owned that question for the deck, so the
  // board reuses it, and this drives the SHIPPED builder rather than a copy.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    const r = await pg.evaluate(() => {
      const rounds = matchRounds();
      const seen = {};
      for (const c of rounds.flat()) seen[c[0]] = (seen[c[0]] || 0) + 1;
      const bad = [];
      rounds.forEach((rd, n) => {
        for (let a = 0; a < rd.length; a++) for (let b = a + 1; b < rd.length; b++)
          if (clash(rd[a], rd[b])) bad.push(`round ${n + 1}: ${rd[a][0]} + ${rd[b][0]}`);
      });
      return {
        rounds: rounds.length,
        sizes: [...new Set(rounds.map((rd) => rd.length))],
        dealt: rounds.flat().length,
        dupes: Object.keys(seen).filter((k) => seen[k] > 1),
        missing: HANZI.filter((c) => !seen[c[0]]).map((c) => c[0]),
        bad,
        stable: JSON.stringify(matchRounds()) === JSON.stringify(rounds),
        // the picture column is a DERANGEMENT of the character column
        lined: rounds.map((rd, n) => mPicOrder(rd, "pic" + n).filter((c, k) => c === rd[k]).length)
                     .reduce((a, b) => a + b, 0),
      };
    });

    assert.ok(r.rounds >= 25, `fixture: only ${r.rounds} rounds were dealt`);
    assert.deepEqual(r.sizes, [4], `every round is four pairs — saw sizes ${r.sizes.join(", ")}`);
    assert.deepEqual(r.dupes, [], `a character deals twice, so one round is unwinnable: ${r.dupes.join(" ")}`);
    assert.deepEqual(r.missing, [], `never dealt at all: ${r.missing.join(" ")}`);
    assert.equal(r.dealt, 120, `the board must walk all 120 characters, not ${r.dealt}`);
    assert.deepEqual(r.bad, [],
      `a round holds two cards that could answer for each other: ${r.bad.slice(0, 5).join(" | ")}`);
    assert.ok(r.stable, "the same seed must deal the same board, or he cannot carry on from it");
    // Position must never answer the question. A plain shuffle of four leaves a
    // pair on its own row about 37% of the time and lines the whole board up 1
    // time in 24, so the right column is a derangement and not merely shuffled.
    assert.equal(r.lined, 0, `${r.lined} pair(s) sit on the same row, so position gives the answer away`);

    // THE ANSWER MUST STAY OFF THE TREE. A picture tile is labelled with the
    // card's MEANING, because an emoji's announced name is a platform detail
    // while the meaning is what the deck already taught — and 14 of the 120
    // gloss themselves with the word they live in (阳 "sun (太阳)", 什 "what
    // (什么)", 蝶 "butterfly (蝴蝶)"), so the RAW meaning hands a screen-reader
    // user the very character the tile matches. Invisible to a sighted player
    // and invisible to every layout measure, which is exactly how this page's
    // own law gets lost on a new screen. Walked over all 120 rather than the
    // four on screen: a round is a sample, and 14 in 120 hides in one.
    //
    // Read off the RENDERED tile, walking every round. The first cut of this
    // called mMeaning() on the data instead, and pointing the tile back at the
    // raw c[4] left it GREEN: a clause that asks the helper cannot see the CALL
    // SITE change. What a screen reader would actually be handed is the claim.
    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");
    const labels = await pg.evaluate(() => {
      const out = { leak: [], mute: [], seen: 0 };
      for (let n = 0; n < mRounds.length; n++) {
        for (const t of document.querySelectorAll("#mpics .mtile")) {
          const l = (t.getAttribute("aria-label") || "").trim();
          out.seen += 1;
          if (!l) out.mute.push(t.dataset.ch);
          else if (l.includes(t.dataset.ch)) out.leak.push(t.dataset.ch + " → " + l);
        }
        mGo(1);                                    // the shipped way on to the next board
      }
      return out;
    });
    assert.equal(labels.seen, 120,
      `fixture: the walk read ${labels.seen} picture tiles, not the whole deck`);
    assert.deepEqual(labels.leak, [],
      `a picture tile's label names the character it matches: ${labels.leak.slice(0, 6).join(", ")}`);
    // …and the strip must never leave a tile with nothing to announce. Three
    // meanings are ENTIRELY parenthetical (只, 了, 个), which is what the
    // fallback is for, so this is the clause that keeps the fix honest.
    assert.deepEqual(labels.mute, [],
      `these picture tiles would announce nothing: ${labels.mute.join(", ")}`);

    // Every screen that can speak carries a toggle, DERIVED — paintSound used
    // to hold a list of two and this screen would simply have been missed.
    const snd = await pg.evaluate(() => [...document.querySelectorAll(".wrap")]
      .map((w) => ({ id: w.id, has: !!w.querySelector(".icon.snd") })));
    const noToggle = snd.filter((w) => w.id !== "menu" && !w.has).map((w) => w.id);
    assert.deepEqual(noToggle, [], `these screens speak with no sound toggle: ${noToggle.join(", ")}`);
    assert.ok(snd.length >= 4, `fixture: only ${snd.length} screens found`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: no two states of a matching tile are told apart by COLOUR alone", async () => {
  // The board has three tile states — plain, held, matched — and it is the
  // first colour-coded state language on this page. Measured, the two that
  // matter most are the SAME LIGHTNESS: held #FFC93C is L=0.634 and done
  // #B7E4C7 is L=0.697, a contrast of 1.09:1, so a viewer who cannot separate
  // gold from green has NOTHING left on the fill. They survive only because
  // the held tile carries a 5px white ring and the matched tile has its drop
  // shadow removed — two structural cues that nothing anywhere declared to be
  // load-bearing, so a tidy-up could delete either and every shipped test
  // would stay green. This is the fort roster's own finding (hue was never
  // doing the separating work; shape was) landing on a UI state machine.
  //
  // The law is deliberately flat and carries NO luminance threshold: for every
  // PAIR of states the box-shadow must differ too. A bar would sit next to the
  // shipped 1.09 and be the invented threshold this project keeps refusing,
  // and the claim it would be approximating is simply "colour is never the
  // only channel" — which is checkable directly.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload();
    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");

    // Drive the three states into existence on ONE board: match a pair, then
    // hold a second character. Reading them off the live DOM rather than from
    // the stylesheet is what makes this see the cascade a player actually gets.
    const st = await pg.evaluate(() => {
      const chars = [...document.querySelectorAll("#mchars .mtile")];
      const pics = [...document.querySelectorAll("#mpics .mtile")];
      const a = chars[0], b = pics.find((p) => p.dataset.ch === a.dataset.ch);
      a.click(); b.click();
      chars[1].click();
      const read = (el) => {
        const cs = getComputedStyle(el);
        return { fill: cs.backgroundColor, shadow: cs.boxShadow };
      };
      return {
        plain: read(chars[2]),
        held: read(chars[1]),
        done: read(chars[0]),
        cls: { plain: chars[2].className, held: chars[1].className, done: chars[0].className },
      };
    });

    // The fixture has to have produced three DIFFERENT states, or every clause
    // below passes on three readings of the same tile.
    assert.ok(/\bheld\b/.test(st.cls.held), `fixture: the second tap did not hold (${st.cls.held})`);
    assert.ok(/\bdone\b/.test(st.cls.done), `fixture: the pair did not match (${st.cls.done})`);
    assert.ok(!/\b(held|done)\b/.test(st.cls.plain), `fixture: the control tile is not plain (${st.cls.plain})`);

    const pairs = [["plain", "held"], ["plain", "done"], ["held", "done"]];
    const hueOnly = pairs.filter(([x, y]) =>
      st[x].fill !== st[y].fill && st[x].shadow === st[y].shadow);
    assert.deepEqual(hueOnly.map((p) => p.join("/")), [],
      "these tile states differ ONLY in fill colour, so hue is the only thing " +
      "telling them apart: " +
      hueOnly.map(([x, y]) => `${x} vs ${y} (both ${st[x].shadow})`).join(" | "));

    // …and the states must genuinely be three, or "no pair differs by colour
    // alone" is satisfied by a board where nothing changes at all.
    assert.equal(new Set([st.plain.fill, st.held.fill, st.done.fill]).size, 3,
      `the three tile states must LOOK like three states (saw fills ` +
      `${[st.plain.fill, st.held.fill, st.done.fill].join(" ")})`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: the matching board says the CHARACTER and never the answer", async () => {
  // Four branches, none of them driven until now, and the order below is the
  // whole test: each clause has to be reached by an input that can actually
  // get there. The sharpest is the FIRST — mPick speaks only `if (side ===
  // "char")`, and without that guard tapping a picture would pronounce the
  // character it matches, i.e. the board would read the answer aloud before he
  // has chosen anything. That is this page's "the answer stays off the tree"
  // law in the AUDIO channel.
  //
  // A picture tapped while a CHARACTER is held never reaches mPick at all (it
  // is a guess, so it goes to mBump), so it cannot prove that guard — the
  // input that reaches it is a picture tapped with NOTHING held, which the
  // design explicitly allows as an opening move. Both silences are real and
  // they are different branches, so both are asserted, separately.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload();
    // speechSynthesis is a READ-ONLY accessor, so a plain assignment silently
    // no-ops and the real (silent, headless) engine answers — which reads as a
    // feature that never fired rather than a stub that never installed.
    const ok = await pg.evaluate(() => {
      window.__said = [];
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          __stub: true, cancel() {}, getVoices() { return []; },
          speak(u) { window.__said.push({ text: u.text, lang: u.lang }); },
        },
      });
      return !!window.speechSynthesis.__stub;
    });
    assert.ok(ok, "fixture: the speech stub never installed, so nothing below measures anything");

    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");
    // Sound is OFF by default (RULE 5), so nothing below can speak until the
    // board's own toggle is used — which also proves the toggle reaches it.
    const wasMuted = await pg.evaluate(() =>
      !document.getElementById("msound").classList.contains("on"));
    assert.ok(wasMuted, "fixture: sound must start OFF, or the toggle proves nothing");
    await pg.click("#msound");

    // 1. PICTURE FIRST, nothing held — must be SILENT. This is the only input
    //    that reaches mPick with a picture, and so the only one that can prove
    //    the guard.
    const first = await pg.evaluate(() => {
      window.__said.length = 0;
      const p = document.querySelector("#mpics .mtile");
      p.click();
      return {
        said: window.__said.slice(),
        held: p.classList.contains("held"),
        ch: p.dataset.ch,
      };
    });
    assert.ok(first.held, "fixture: the picture did not take the hold, so mPick was never reached");
    assert.deepEqual(first.said, [],
      `tapping a picture spoke the character it matches — the board read the answer ` +
      `aloud before he chose: ${first.said.map((s) => s.text).join(", ")}`);

    // 2. Its partner CHARACTER completes the pair, and a match confirms out
    //    loud — the only audio a correct tap earns.
    const pair = await pg.evaluate((ch) => {
      window.__said.length = 0;
      const a = [...document.querySelectorAll("#mchars .mtile")].find((c) => c.dataset.ch === ch);
      a.click();
      return { said: window.__said.slice(), done: a.classList.contains("done") };
    }, first.ch);
    assert.ok(pair.done, "fixture: the partner did not pair");
    assert.equal(pair.said.length, 1,
      `a match must confirm out loud — spoke ${pair.said.length} times`);
    assert.equal(pair.said[0].lang, "zh-CN",
      `the confirmation must keep its language (got ${pair.said[0].lang})`);

    // 3. A CHARACTER tap speaks it — in zh-CN, through the ONE cardSpeech
    //    owner, so the character carries its sentence and its language. The
    //    pair above cleared the hold, so this reaches mPick.
    const one = await pg.evaluate(() => {
      window.__said.length = 0;
      const a = [...document.querySelectorAll("#mchars .mtile")].find((c) => !c.classList.contains("done"));
      a.click();
      const c = mCard(a.dataset.ch);
      return { said: window.__said.slice(), want: cardSpeech(c), ch: a.dataset.ch };
    });
    assert.equal(one.said.length, 1,
      `tapping a character must say it out loud — spoke ${one.said.length} times`);
    assert.equal(one.said[0].lang, "zh-CN",
      `a Chinese character on the page's en-US voice is read as letter noise (got ${one.said[0].lang})`);
    assert.equal(one.said[0].text, one.want[0],
      `the board must speak what cardSpeech says, not a second spelling of it ` +
      `(said "${one.said[0].text}", owner says "${one.want[0]}")`);
    assert.ok(one.said[0].text.startsWith(one.ch),
      `the character itself must lead the line (said "${one.said[0].text}")`);

    // 4. …and a WRONG GUESS — a picture tapped while that character is held —
    //    stays silent too. Different branch (mBump, not mPick), same law.
    const miss = await pg.evaluate((ch) => {
      window.__said.length = 0;
      const wrong = [...document.querySelectorAll("#mpics .mtile")]
        .find((p) => p.dataset.ch !== ch && !p.classList.contains("done"));
      wrong.click();
      return { said: window.__said.slice(), consumed: wrong.classList.contains("done") };
    }, one.ch);
    assert.deepEqual(miss.said, [],
      `a wrong guess spoke — the board answered the guess out loud: ` +
      `${miss.said.map((s) => s.text).join(", ")}`);
    assert.equal(miss.consumed, false, "a wrong tap must not consume the tile (RULE 5: no failure state)");

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: matching is no-fail — a wrong tap costs nothing and three misses show him", async () => {
  // RULE 5 does not allow a failure state, and a matching game is where one
  // would naturally creep in. So a wrong tap bumps the tile he touched, keeps
  // his pick, removes nothing and scores nothing; three of them and the board
  // shows him the partner, which is the 写字 rescue one screen over. Driven
  // through the real DOM, because every one of those is a claim about what
  // happens on a tap rather than about what the code says.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");

    const look = () => pg.evaluate(() => ({
      chars: [...document.querySelectorAll("#mchars .mtile")].map((t) => t.dataset.ch),
      pics: [...document.querySelectorAll("#mpics .mtile")].map((t) => t.dataset.ch),
      held: [...document.querySelectorAll("#match .held")].map((t) => t.dataset.ch),
      pressed: [...document.querySelectorAll('#match [aria-pressed="true"]')].map((t) => t.dataset.ch),
      done: [...document.querySelectorAll("#match .done")].map((t) => t.dataset.ch),
      round: document.getElementById("mcount").textContent.trim(),
      tiles: document.querySelectorAll("#match .mtile").length,
    }));
    // A DOM click, which is how this suite drives every tap: it reaches the
    // handler whatever the tile's state, so a consumed tile refusing the tap is
    // the product's doing and not the harness's.
    const tap = (sel) => pg.evaluate((s) => document.querySelector(s).click(), sel);

    let s = await look();
    assert.equal(s.tiles, 8, `a board is four pairs — saw ${s.tiles} tiles`);
    assert.equal(s.chars.length, 4, "fixture: the character column did not deal");
    assert.deepEqual([...s.chars].sort(), [...s.pics].sort(),
      "the two columns must hold the same four cards, or a pair has no partner");
    assert.notDeepEqual(s.chars, s.pics, "the picture column must not repeat the character column's order");

    // 1. PICK — either side may be picked first, so this starts on the left.
    await tap(`#mchars [data-ch="${s.chars[0]}"]`);
    s = await look();
    assert.deepEqual(s.held, [s.chars[0]], "tapping a character must pick it up");
    assert.deepEqual(s.pressed, [s.chars[0]], "a picked tile must say so to a screen reader");

    // 2. A DOUBLED tap KEEPS the hold. A four-year-old hammer-taps, and
    //    un-picking on the second tap gives him a dead-feeling hand — the
    //    documented pick-and-place defect, which cost six games a fix once.
    await tap(`#mchars [data-ch="${s.chars[0]}"]`);
    s = await look();
    assert.deepEqual(s.held, [s.chars[0]], "a doubled tap must keep the pick, never cancel it");

    // 3. WRONG — nothing is removed, nothing is scored, the pick survives.
    const held = s.held[0];
    const wrong = s.pics.filter((c) => c !== held);
    await tap(`#mpics [data-ch="${wrong[0]}"]`);
    s = await look();
    assert.deepEqual(s.done, [], "a wrong tap must not consume anything");
    assert.deepEqual(s.held, [held], "a wrong tap must not throw away his pick");
    assert.equal(s.tiles, 8, "a wrong tap must not remove a tile from the board");

    // 4. THREE misses and the board shows him the partner.
    await tap(`#mpics [data-ch="${wrong[1]}"]`);
    await tap(`#mpics [data-ch="${wrong[2]}"]`);
    const hinted = await pg.evaluate(() => [...document.querySelectorAll("#match .hintme")].map((t) => t.dataset.ch));
    assert.deepEqual(hinted, [held],
      `three misses must show him the partner — hinted ${JSON.stringify(hinted)} for ${held}`);

    // 5. RIGHT — both halves lock together and stop answering taps.
    await tap(`#mpics [data-ch="${held}"]`);
    s = await look();
    assert.deepEqual(s.done.sort(), [held, held], "a correct match must consume BOTH halves");
    assert.deepEqual(s.held, [], "a match must release the pick");
    await tap(`#mchars [data-ch="${held}"]`);
    s = await look();
    assert.deepEqual(s.held, [], "a matched tile must not be pickable again");

    // 6. CLEAR the board, and it deals the next round by itself.
    for (const ch of s.chars) {
      if (s.done.includes(ch)) continue;
      await tap(`#mchars [data-ch="${ch}"]`);
      await tap(`#mpics [data-ch="${ch}"]`);
    }
    const first = s.chars.slice();
    await pg.waitForFunction(
      (prev) => {
        const now = [...document.querySelectorAll("#mchars .mtile")].map((t) => t.dataset.ch);
        return now.length === 4 && now.join() !== prev.join();
      }, first, { timeout: 5000 });
    s = await look();
    assert.deepEqual(s.done, [], "a fresh round must start with a clear board");
    assert.equal(s.round, "2 / 30", `a cleared board deals the next round — saw ${JSON.stringify(s.round)}`);

    // 7. …and it remembers where he got to, like the other two modes.
    const at = await pg.evaluate(() => localStorage.getItem("wc-match-at"));
    assert.equal(at, "1", `the board must keep its place — saw ${JSON.stringify(at)}`);
    await pg.reload({ waitUntil: "load" });
    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");
    const back = await look();
    assert.equal(back.round, "2 / 30", `it must reopen where he stopped — saw ${JSON.stringify(back.round)}`);
    assert.deepEqual(back.chars, s.chars, "reopening must deal the same board he left");

    assert.deepEqual(errs, [], `uncaught page errors on the matching board: ${errs.join(" | ")}`);
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

test("Word Cards: matching can be sent back to round 1, but only by a grown-up", async () => {
  // REPORTED FROM REAL PLAY: "I just did some testing and now can't get back to
  // page 1." True, and my fault. The two sibling screens each carry a ◀ ▶ nav
  // and this one cannot — four rows at the tap floor already fill a 320x480
  // screen to within 2px, so there is no room for a nav row — which left
  // clearing thirteen more boards as the only way off round 17.
  //
  // The cure needs its own gate or it becomes a second defect: a bar button a
  // four-year-old can reach is a button he WILL press, and on a plain tap he
  // would live on round 1 for ever and the place memory would be pointless. So
  // it takes a HOLD, which is the gate RULE 5 names. The clause that matters
  // here is therefore the NEGATIVE one — a short tap must do nothing — because
  // that is the whole difference between a gate and a button.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    const park = async (n) => {
      await pg.evaluate((v) => localStorage.setItem("wc-match-at", v), String(n));
      await pg.reload({ waitUntil: "load" });
      await pg.click("#matchBtn");
      await pg.waitForSelector("#match:not(.hidden)");
    };
    const at = () => pg.evaluate(() => ({
      round: document.getElementById("mcount").textContent.trim(),
      stored: localStorage.getItem("wc-match-at"),
      filling: document.getElementById("mreset").classList.contains("holding"),
    }));
    const press = async (ms, slideOff) => {
      const box = await (await pg.$("#mreset")).boundingBox();
      await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await pg.mouse.down();
      await pg.waitForTimeout(ms);
      if (slideOff) {
        await pg.mouse.move(box.x + box.width / 2, box.y + box.height + 140);
        await pg.waitForTimeout(900);
      }
      await pg.mouse.up();
    };

    // FIXTURE: he really is deep in the deck, or every clause below is moot.
    await park(17);
    let s = await at();
    assert.equal(s.round, "18 / 30", `fixture: the board did not reopen where it was parked (${s.round})`);

    // 1. A SHORT TAP DOES NOTHING. This is the gate.
    await press(150);
    s = await at();
    assert.equal(s.round, "18 / 30", "a tap must not send him back — the control is a HOLD");
    assert.equal(s.stored, "17", "a tap must not touch his saved place");

    // …and it still SHOWS that something is happening, or a grown-up pressing
    // it once learns only that the button is broken.
    const box = await (await pg.$("#mreset")).boundingBox();
    await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await pg.mouse.down();
    await pg.waitForTimeout(150);
    const mid = await at();
    await pg.mouse.up();
    assert.equal(mid.filling, true, "the button must fill while held, or the gate is a secret");
    assert.equal((await at()).filling, false, "letting go must reset the fill");

    // 2. SLIDING OFF mid-hold is how a grown-up changes their mind.
    await press(300, true);
    s = await at();
    assert.equal(s.round, "18 / 30", "sliding off the button mid-hold must cancel it");
    assert.equal(s.stored, "17", "a cancelled hold must not touch his saved place");

    // 3. A REAL HOLD sends him back, and forgets the place so a fresh open
    //    starts there too.
    await press(1000);
    s = await at();
    assert.equal(s.round, "1 / 30", `holding must go back to round 1 — saw ${s.round}`);
    assert.equal(s.stored, null, "going back to round 1 must forget the saved place");
    const first = await pg.evaluate(() =>
      [...document.querySelectorAll("#mchars .mtile")].map((t) => t.dataset.ch));
    assert.equal(first.length, 4, "round 1 must deal a full board");
    assert.deepEqual((await at()).round, "1 / 30");

    // …and it really is the FIRST board, not just a relabelled one.
    const dealt = await pg.evaluate(() => mRounds[0].map((c) => c[0]));
    assert.deepEqual(first, dealt, "the board shown must be round 1's own cards");

    // 4. A KEYBOARD is not a four-year-old's finger, so it acts at once — a
    //    hold-only control would be operable by touch and mouse and nothing
    //    else, which is not a gate, it is an exclusion.
    await park(9);
    assert.equal((await at()).round, "10 / 30", "fixture: the second park did not take");
    await pg.evaluate(() => {
      const el = document.getElementById("mreset");
      el.focus();
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    s = await at();
    assert.equal(s.round, "1 / 30", `Enter must work without a hold — saw ${s.round}`);
    assert.equal(s.stored, null, "the keyboard path must forget the place too");

    // 5. …AND THE LAST ROUND MUST STILL BE RESUMABLE. The three place-memory
    //    restores on this page disagree by one: the deck and the writer accept
    //    `v < len - 1` and the board accepts `v < len`. Both are RIGHT for
    //    their own semantics — the deck saves the card he is LOOKING at and its
    //    last card is terminal (a dead Next button), while mGo is modular so a
    //    parked round is always a playable index and finishing the last one
    //    wraps to 0 by itself. Three siblings and two correct rules is exactly
    //    the shape a later author "harmonises", and harmonising this one makes
    //    the final board silently unreachable on resume — the mirror of the
    //    complaint that put the ⏮️ on this bar. The index is DERIVED, so a
    //    31st round inherits the clause.
    const lastIdx = await pg.evaluate(() => mRounds.length - 1);
    await park(lastIdx);
    s = await at();
    assert.equal(s.round, `${lastIdx + 1} / ${lastIdx + 1}`,
      `parking on the LAST round must reopen there, not start over — saw ${s.round}`);

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

test("Word Cards: Hear it, find it — he hears a word and finds it by READING it", async () => {
  // The owner's pick (2026-09). The page says a word and he taps it from three
  // written words, which is the mechanic his profile names for exactly this
  // skill. Every claim below is a claim about what HE experiences: what he
  // hears, what a wrong tap costs (nothing), what a right tap shows him, and
  // that nothing can strand him on a word he has already found.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  // speechSynthesis is a READ-ONLY accessor, so the stub is installed with
  // defineProperty and verifies itself — a plain assignment silently no-ops
  // and the real (silent) engine answers, which reads as a feature that never
  // fired. It is lost on every reload, so every reload re-installs it.
  const stub = () => pg.evaluate(() => {
    window.__said = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { __stub: true, cancel() {}, getVoices() { return []; },
               speak(u) { window.__said.push(u.text); } },
    });
    return !!window.speechSynthesis.__stub;
  });
  const st = () => pg.evaluate(() => ({
    said: window.__said.slice(),
    word: hDeck[hi] && hDeck[hi][0], pic: hDeck[hi] && hDeck[hi][1], cat: hDeck[hi] && hDeck[hi][2],
    choices: [...document.querySelectorAll("#hchoices .mtile")].map((b) => b.dataset.word),
    done: [...document.querySelectorAll("#hchoices .done")].map((b) => b.dataset.word),
    disabled: document.querySelectorAll('#hchoices [aria-disabled="true"]').length,
    flagged: [...document.querySelectorAll("#hchoices [data-correct]")].map((b) => b.dataset.word),
    glowing: [...document.querySelectorAll("#hchoices .hintme")].map((b) => b.dataset.word),
    cueShown: !document.getElementById("hcue").classList.contains("hidden"),
    cue: document.getElementById("hcue").textContent,
    blank: !!document.querySelector("#hcue .hblank"),
    mark: (document.querySelector("#hcue .hmark") || {}).textContent || null,
    label: document.getElementById("hsay").getAttribute("aria-label"),
    sound: document.getElementById("hsound").getAttribute("aria-pressed"),
    count: document.getElementById("hcount").textContent,
    stored: localStorage.getItem("wc-hear-at"),
    total: hDeck.length,
  }));
  // Taps are DOM clicks — this suite's way to drive a tap, and never an echo.
  // The wiggle class from an EARLIER miss lingers for 420ms, so it is cleared
  // first: otherwise "did THIS tap wiggle?" reads the previous tap's answer.
  const tap = (w) => pg.evaluate((x) => {
    window.__said.length = 0;
    const b = document.querySelector(`#hchoices [data-word="${x}"]`);
    b.classList.remove("miss");
    b.click();
    return b.classList.contains("miss");
  }, w);
  const open = async () => {
    await pg.click("#hearBtn");
    await pg.waitForSelector("#hear:not(.hidden)");
  };
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed, so nothing below measures anything");

    // 0. RULE 5: sound starts OFF — and opening a LISTENING game is the request
    //    for it, so the toggle turns on and the first word is SAID.
    assert.equal(await pg.evaluate(() => soundOn), false, "fixture: sound must start off");
    await open();
    let s = await st();
    const first = s.word;
    assert.equal(s.sound, "true", "opening the listening game must turn sound on — its question IS a sound");
    assert.equal(s.count, `1 / ${s.total}`, `a fresh start must open on the first word (${s.count})`);
    assert.deepEqual(s.said, [s.word], `opening must SAY the first word, once (said ${JSON.stringify(s.said)})`);
    assert.equal(s.choices.length, 3, "three written words to choose from");
    assert.equal(s.choices.filter((w) => w === s.word).length, 1, "the word he hears must be on the board once");
    // The question is the SOUND: no picture yet, and nothing on the tree names it.
    assert.equal(s.cueShown, false, "with sound on the prompt must not show the picture — that answers it");
    assert.ok(!s.label.includes(s.word), `the prompt's label "${s.label}" names the word before he has found it`);

    // 1. A WRONG TAP COSTS NOTHING: a wiggle, the word again, the round goes on.
    const wrong = s.choices.filter((w) => w !== s.word);
    assert.equal(await tap(wrong[0]), true, "a wrong tap must wiggle the word he tapped");
    s = await st();
    assert.deepEqual(s.done, [], "a wrong tap must not end the round");
    assert.deepEqual(s.said, [s.word], "a wrong tap must say the word again, so he can compare");
    assert.deepEqual(s.glowing, [], "one miss is not yet a rescue");

    // 2. THREE MISSES AND THE RIGHT WORD GLOWS — 写字's and 配对's rescue.
    await tap(wrong[1]);
    await tap(wrong[0]);
    s = await st();
    assert.deepEqual(s.glowing, [s.word], `after three misses the right word must glow (saw ${s.glowing})`);

    // 3. THE RIGHT TAP: it goes green, the picture is the reward, the word is
    //    said again, and the board CLOSES — an answered board answers nothing.
    await tap(s.word);
    s = await st();
    assert.deepEqual(s.done, [first], "the word he found must be marked found");
    assert.equal(s.disabled, 3, "an answered board must answer nothing");
    assert.deepEqual(s.flagged, [], "no answer may stay flagged once it is found");
    assert.equal(s.cueShown, true, "finding the word must show its picture");
    assert.equal(s.cue, s.pic, `the reward must be the word's OWN picture (saw ${s.cue})`);
    assert.ok(s.label.includes(first), "once found, the prompt may name the word");
    assert.deepEqual(s.said, [first], "finding it must say it again");
    assert.equal(s.stored, "1", "the NEXT word must be saved the moment this one is found");

    // 4. …and a tap on the answered board does NOTHING — no wiggle, no voice.
    assert.equal(await tap(wrong[0]), false, "a wrong word on an answered board must not wiggle");
    assert.deepEqual((await st()).said, [], "a tap on an answered board must not speak");

    // 5. After the beat, the next word — and it is SAID, not just shown.
    await pg.waitForTimeout(1700);
    s = await st();
    assert.equal(s.count, `2 / ${s.total}`, `the next word must follow the beat (${s.count})`);
    assert.notEqual(s.word, first, "the next round must be a different word");
    assert.deepEqual(s.said, [s.word], `the next word must be said (said ${JSON.stringify(s.said)})`);

    // 6. LEAVING DURING THE BEAT must not bring him back to a word he found.
    await tap(s.word);
    await pg.evaluate(() => { document.getElementById("hback").click(); document.getElementById("hearBtn").click(); });
    s = await st();
    assert.equal(s.count, `3 / ${s.total}`, `coming back mid-beat must land on the NEXT word (${s.count})`);
    assert.deepEqual(s.done, [], "the word he comes back to must be a fresh board");

    // 7. SOUND OFF: the picture becomes the clue, so it still works silently.
    await pg.click("#hsound");
    s = await st();
    assert.equal(s.sound, "false", "fixture: the toggle did not turn sound off");
    assert.equal(s.cueShown, true, "with sound off the prompt must show the picture instead");
    assert.equal(s.cue, s.pic, "the silent clue must be the word's own picture");

    // …and a SIGHT word has no picture, so its clue is its sentence with a
    // BLANK where the word goes — never the word itself.
    const sight = await pg.evaluate(() => hDeck.findIndex((w) => w[2] === "sight"));
    assert.ok(sight > 0, "fixture: the ladder has no sight words");
    await pg.evaluate((n) => localStorage.setItem("wc-hear-at", String(n)), sight);
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the stub did not survive the reload");
    await open();
    await pg.click("#hsound");                      // opening turned sound on again
    s = await st();
    assert.equal(s.cat, "sight", `fixture: the parked word "${s.word}" is not a sight word`);
    assert.equal(s.blank, true, "a silent sight word must show its sentence with a blank");
    assert.ok(!s.cue.split(/\s+/).includes(s.word),
      `the silent clue "${s.cue}" contains the very word he is looking for`);
    await tap(s.word);
    s = await st();
    assert.equal(s.mark, s.word, "once found, the sentence must show the word, marked");

    // 8. PLACE MEMORY: the ladder is modular, so the LAST word is a real place
    //    to stop and coming back must land on it — not on the first.
    const last = s.total - 1;
    await pg.evaluate((n) => localStorage.setItem("wc-hear-at", String(n)), last);
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the stub did not survive the reload");
    await open();
    s = await st();
    assert.equal(s.count, `${s.total} / ${s.total}`, `parking on the LAST word must reopen there (${s.count})`);

    // 9. A GROWN-UP's HOLD sends him back to the first word; a TAP does not.
    const press = async (ms) => {
      const box = await (await pg.$("#hreset")).boundingBox();
      await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await pg.mouse.down();
      await pg.waitForTimeout(ms);
      await pg.mouse.up();
    };
    await press(150);
    s = await st();
    assert.equal(s.count, `${s.total} / ${s.total}`, "a tap on ⏮️ must not send him back — it is a HOLD");
    await press(1000);
    s = await st();
    assert.equal(s.count, `1 / ${s.total}`, `holding ⏮️ must go back to the first word (${s.count})`);
    assert.equal(s.stored, null, "going back to the first word must forget the saved place");
    assert.equal(s.word, first, "the first word must be the ladder's own first word");

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

// ---------- 新字: the characters he has never seen ----------
// speechSynthesis is a READ-ONLY accessor, so a plain assignment silently
// no-ops and the real (silent, headless) engine answers — which reads as a
// feature that never fired rather than a stub that never installed.
const wcStubSpeech = (pg) => pg.evaluate(() => {
  window.__said = [];
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      __stub: true, cancel() {}, getVoices() { return []; },
      speak(u) { window.__said.push({ text: u.text, lang: u.lang }); },
    },
  });
  return !!window.speechSynthesis.__stub;
});
// One snapshot of the 新字 screen, read from the DOM and the page's own state.
// It DRAINS the speech log, so each read reports what was said since the last.
const wcLearnState = (pg) => pg.evaluate(() => {
  const p = lPage(), c = lCard();
  const vis = (id) => !document.getElementById(id).classList.contains("hidden");
  return {
    lp, phase: lPhase, kind: p && p.kind, ch: c && c[0], pages: lPages.length,
    shown: vis("learn"), menu: vis("menu"), go: vis("lgo"), wear: vis("lwear"),
    count: document.getElementById("lcount").textContent,
    tiles: [...document.querySelectorAll("#lrow .mtile")].map((b) => ({
      ch: b.dataset.ch, ok: b.dataset.correct === "1", done: b.classList.contains("done"),
      off: b.getAttribute("aria-disabled") === "true", miss: b.classList.contains("miss"),
      glow: b.classList.contains("hintme"), label: b.getAttribute("aria-label"),
      lang: (b.querySelector(".mchar") || b).getAttribute("lang"),
    })),
    label: document.getElementById("lstage").getAttribute("aria-label"),
    text: document.getElementById("lview").textContent,
    strokes: [...document.querySelectorAll("#lview .lstroke")].map((x) => x.getAttribute("d")),
    said: window.__said ? window.__said.splice(0) : [],
    stored: localStorage.getItem("wc-learn-at"),
    sound: soundOn,
  };
});

test("Word Cards: 新字 introduces a character in four steps, and a lesson ends on a review", async () => {
  // The owner's point: he has never seen these 96, so a flash card or a
  // matching board — both of which ask him to RECALL a pairing — cannot teach
  // them. Each one is MET (the character, its picture and its word, said), SEEN
  // (written stroke by stroke while the parts it is built from are coloured to
  // match), FOUND beside two characters he already knows, and READ in a
  // sentence; each lesson then asks for them again among each other. Every
  // clause below is one of those promises, driven through the real screen on a
  // paused clock, so "after the beat" means exactly that.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed, so nothing below measures anything");
    const S = () => wcLearnState(pg);
    const run = (ms) => pg.clock.runFor(ms);
    const tap = (sel) => pg.evaluate((s) => document.querySelector(s).click(), sel);
    const tapTile = (which) => pg.evaluate((w) => {
      const ts = [...document.querySelectorAll("#lrow .mtile")];
      const t = w === "right" ? ts.find((b) => b.dataset.correct === "1") : ts.find((b) => b.dataset.correct !== "1");
      t.click();
      return t.dataset.ch;
    }, which);
    // what the page's OWN rules say should be heard, asked of the page
    const expect = () => pg.evaluate(() => {
      const c = lCard();
      return { hello: xinHello(c), ask: xinAsk(c), sentence: c[5], word: c[8] };
    });

    // ── the button, and opening it ─────────────────────────────────────────
    const btn = await pg.evaluate(() => ({ n: XINZI.length,
      small: document.querySelector("#learnBtn small").textContent, sound: soundOn }));
    assert.equal(btn.small, btn.n + " characters", `the button says "${btn.small}" and teaches ${btn.n}`);
    assert.equal(btn.sound, false, "fixture: sound must start OFF (RULE 5), or opening it proves nothing");
    await tap("#learnBtn");
    let s = await S();
    assert.ok(s.shown && !s.menu, "新字 must open its own screen");
    assert.equal(s.sound, true,
      "characters he cannot read have no other way in — opening the lessons must turn sound on, as the listening game does");
    assert.equal(s.count, `1 / ${s.pages}`, `a fresh start must open on the first page (saw ${s.count})`);

    // ── 1. MEET ────────────────────────────────────────────────────────────
    let want = await expect();
    assert.equal(s.phase, "look", `the first step is to MEET it (saw ${s.phase})`);
    assert.ok(s.text.includes(s.ch), `the character ${s.ch} is not on the screen`);
    assert.deepEqual(s.said, [{ text: want.hello, lang: "zh-CN" }],
      `meeting a character must SAY it, with its word, in Chinese: ${JSON.stringify(s.said)}`);
    assert.ok(s.go && !s.wear && s.tiles.length === 0, "the meet step offers ▶ and no answers");

    // ── 2. SEE — the first character is a word story: its word, marked ─────
    await tap("#lgo");
    s = await S();
    assert.equal(s.phase, "see");
    const word = await pg.evaluate(() => {
      const w = document.querySelector("#lview .lword");
      return w && { text: w.textContent, marks: [...w.querySelectorAll(".lmark")].map((m) => m.textContent) };
    });
    assert.ok(word && word.text === want.word, `a word story must show its word ${want.word} (saw ${JSON.stringify(word)})`);
    assert.ok(word.marks.length >= 1 && word.marks.every((m) => m === s.ch),
      `the new character must be MARKED inside its word (saw ${JSON.stringify(word)})`);

    // ── 3. FIND ────────────────────────────────────────────────────────────
    await run(20000);
    await tap("#lgo");
    s = await S();
    assert.equal(s.phase, "find");
    assert.ok(!s.go && s.wear, "while he is asked, ▶ goes and the say-it mark shows");
    assert.equal(s.tiles.length, 3, `the find board is three tiles (saw ${s.tiles.length})`);
    assert.equal(s.tiles.filter((t) => t.ok).length, 1, "exactly ONE tile is right");
    assert.equal(s.tiles.find((t) => t.ok).ch, s.ch, "the flagged tile must be the character itself");
    for (const t of s.tiles) {
      assert.equal(t.lang, "zh-CN", `the tile ${t.ch} is not marked Chinese, so it is read with an English voice`);
      assert.equal(t.label, null, `the tile ${t.ch} carries a label — the character IS its name`);
    }
    assert.ok(!s.label.includes(s.ch), `the stage names the answer while asking for it: "${s.label}"`);
    assert.deepEqual(s.said.map((x) => [x.text, x.lang]), [[want.ask, "zh-CN"]], "the find step must ASK, in Chinese");

    // a wrong tap costs nothing: it wiggles, asks again, and removes nothing
    const w1 = await tapTile("wrong");
    s = await S();
    assert.ok(s.tiles.find((t) => t.ch === w1).miss, "a wrong tap must wiggle the tile he touched");
    assert.equal(s.tiles.length, 3, "a wrong tap must not remove anything (RULE 5)");
    assert.ok(s.tiles.every((t) => !t.done && !t.off), "a wrong tap must not end or lock the board");
    assert.deepEqual(s.said.map((x) => x.text), [want.ask], "a wrong tap must ask the question again");
    assert.ok(!s.tiles.some((t) => t.glow), "one miss must not give the answer away");
    await tapTile("wrong"); await tapTile("wrong");
    s = await S();
    assert.ok(s.tiles.find((t) => t.ok).glow, "three misses must make the right one glow");

    // the right one: marked, the board closes, and after the beat it is READ
    const right = await tapTile("right");
    s = await S();
    assert.equal(right, s.ch, "fixture: tapped the wrong tile as the right one");
    assert.ok(s.tiles.find((t) => t.ch === right).done, "the right tile must show it is right");
    assert.ok(s.tiles.every((t) => t.off && !t.ok), "an answered board must answer nothing and carry no flag");
    assert.deepEqual(s.said.map((x) => x.text), [want.hello], "a right answer must say the character again");
    await run(500);                        // the old wiggles wear off; still inside the beat
    await pg.evaluate(() => [...document.querySelectorAll("#lrow .mtile")]
      .find((b) => !b.classList.contains("done")).click());    // a WRONG tile, in the beat
    s = await S();
    assert.ok(!s.tiles.some((t) => t.miss), "a tap during the beat must do nothing at all — it was judged");
    assert.deepEqual(s.said, [], "…and must say nothing");
    await run(900);
    s = await S();
    assert.equal(s.phase, "find", "the board must stay up for the beat, so he sees he was right");
    await run(200);

    // ── 4. READ ────────────────────────────────────────────────────────────
    s = await S();
    assert.equal(s.phase, "read", `after the beat he READS it (saw ${s.phase})`);
    const read = await pg.evaluate(() => ({
      zh: document.querySelector("#lview .lzh").textContent,
      marks: [...document.querySelectorAll("#lview .lzh .lmark")].map((m) => m.textContent),
      en: document.querySelector("#lview .len").textContent,
      row: lCard(),
    }));
    assert.equal(read.zh, want.sentence, "the READ step must show the character's own sentence");
    assert.equal(read.marks.length, [...want.sentence].filter((x) => x === s.ch).length,
      "every place the character appears in its sentence must be marked");
    assert.equal(read.en, read.row[6], "the grown-up's translation must sit under it");
    assert.deepEqual(s.said.map((x) => [x.text, x.lang]), [[want.sentence, "zh-CN"]], "the sentence must be said");
    assert.equal(s.stored, String(s.lp + 1), "a character he has read is MET — coming back must not start it again");
    assert.ok(s.go, "▶ comes back once he has answered");

    // ── the second character is built from PARTS: colours that match ──────
    await tap("#lgo");
    s = await S();
    assert.equal(s.lp, 1, "▶ after reading moves to the next character");
    await tap("#lgo");                                        // see
    const parts = await pg.evaluate(() => {
      const c = lCard();
      return {
        ch: c[0], story: c[9], ink: XIN_INK, plain: XIN_PLAIN, strokes: STROKES[c[0]].s,
        tiles: [...document.querySelectorAll("#lview .lpart")].map((t) => ({
          border: getComputedStyle(t).borderBottomColor,
          glyph: (t.querySelector(".lpartg") || {}).textContent || "",
          colour: t.querySelector(".lpartg") ? getComputedStyle(t.querySelector(".lpartg")).color : null,
        })),
      };
    });
    assert.equal(parts.story[0], "parts", `fixture: the second character (${parts.ch}) must be a parts story`);
    const rgb = (h) => `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)})`;
    const named = parts.story[2].filter((p) => p[0] || p[2]);
    assert.equal(parts.tiles.length, named.length, `every part it names must be a tile (saw ${parts.tiles.length})`);
    parts.story[2].forEach((p, n) => {
      if (!p[0]) return;
      const t = parts.tiles.find((x) => x.glyph === p[0]);
      assert.ok(t, `the part ${p[0]} of ${parts.ch} has no tile`);
      assert.equal(t.border, rgb(parts.ink[n]), `the ${p[0]} tile is not in its part's colour`);
      assert.equal(t.colour, rgb(parts.ink[n]), `the ${p[0]} glyph is not in its part's colour`);
    });
    // …and the character is WRITTEN in stroke order, each stroke in the colour
    // of the part it belongs to. Sampled as it goes, so order is checked, not
    // just the end state.
    const seen = [];
    for (let k = 0; k < 40; k++) {
      seen.push((await S()).strokes.length);
      await run(500);
    }
    s = await S();
    const n = parts.strokes.length;
    assert.equal(seen[0], 0, "the character must not be drawn before the brush starts");
    for (let k = 1; k < seen.length; k++)
      assert.ok(seen[k] >= seen[k - 1], `strokes disappeared while it was being written: ${seen.join(",")}`);
    assert.ok(new Set(seen).size >= 4, `the strokes must arrive ONE AT A TIME, not all at once (saw ${seen.join(",")})`);
    assert.deepEqual(s.strokes, parts.strokes, `${parts.ch} must be written stroke by stroke, in stroke ORDER`);
    const fills = await pg.evaluate(() => [...document.querySelectorAll("#lview .lstroke")].map((x) => x.getAttribute("fill")));
    parts.story[2].forEach((p, pi) => {
      for (const k of p[1]) {
        const shown = p[0] || p[2];
        assert.equal(fills[k], shown ? parts.ink[pi] : parts.plain,
          `stroke ${k + 1} of ${parts.ch} belongs to ${p[0] || "an unnamed part"} and is painted ${fills[k]}`);
      }
    });
    // a tap on the stage writes it again, from the first stroke
    await tap("#lstage");
    assert.equal((await S()).strokes.length, 0, "tapping the stage in the SEE step must write the character again");

    // ── through to the lesson's review ────────────────────────────────────
    const lessonLen = await pg.evaluate(() => lPage().lesson === 0 && xinLessons()[0].length);
    // peek, not S(): S() drains the speech log, and the review's first question
    // is asked the moment the last meet page ends.
    const peek = () => pg.evaluate(() => ({ kind: lPage().kind, phase: lPhase }));
    for (let guard = 0; (await peek()).kind === "meet" && guard < 20; guard++) {
      if ((await peek()).phase === "find") { await tapTile("right"); await run(1600); }
      else { await tap("#lgo"); await run(50); }
    }
    s = await S();
    assert.equal(s.kind, "review", `after the lesson's ${lessonLen} characters comes its REVIEW (saw ${s.kind})`);
    assert.equal(s.phase, "ask");
    const order = await pg.evaluate(() => ({ asked: lRounds.map((c) => c[0]), met: lPage().cards.map((c) => c[0]),
      words: lPage().cards.map((c) => (XIN_SAY_AS[c[0]] ? null : c[8] === c[0] ? c[0] : c[8])) }));
    assert.deepEqual([...order.asked].sort(), [...order.met].sort(), "the review must ask for each character once");
    assert.notDeepEqual(order.asked, order.met, "the review must not ask in the order he met them — position would do the remembering");
    for (let r = 0; r < order.asked.length; r++) {
      if (r > 0) s = await S();
      const q = await expect();
      assert.equal(s.phase, "ask", `round ${r + 1} of the review must be asking`);
      assert.equal(s.ch, order.asked[r], `round ${r + 1} asks for ${s.ch}, the order says ${order.asked[r]}`);
      assert.ok(s.said.some((x) => x.text === q.ask), `round ${r + 1} must ASK for ${s.ch} out loud`);
      assert.ok(!s.label.includes(s.ch), `the stage names the answer while asking for it: "${s.label}"`);
      await tapTile("right");
      await run(1600);
    }
    s = await S();
    assert.equal(s.phase, "cheer", `a finished review ends on the lesson's cheer (saw ${s.phase})`);
    const cheer = await pg.evaluate(() => [...document.querySelectorAll("#lview .lchar1")].map((x) => x.textContent));
    assert.deepEqual(cheer, order.met, "the cheer must show the lesson's characters");
    // The cheer is the LAST line said: the one before it confirmed the last
    // answer, and it names that character's word too.
    const last = s.said[s.said.length - 1] || {};
    assert.equal(last.lang, "zh-CN", "the cheer must be said in Chinese");
    const said = last.text || "";
    const words = order.words.filter(Boolean).filter((w, k, a) => a.indexOf(w) === k);
    for (const w of words) assert.ok(said.includes(w), `the cheer must say ${w} (said "${said}")`);
    for (const w of words) assert.equal(said.split(w).length - 1, 1, `the cheer says ${w} twice — a stammer (said "${said}")`);
    assert.equal(s.stored, String(s.lp + 1), "a finished lesson is done — coming back must start the next one");
    await tap("#lgo");
    s = await S();
    assert.equal(s.kind, "meet", "▶ after the cheer starts the next lesson");
    assert.equal(s.phase, "look");

    // ── fonts: every han run is asked for in a Simplified face ────────────
    const SC = /PingFang|Hiragino Sans GB|Heiti|Source Han Sans SC|Noto Sans CJK SC|Microsoft YaHei/;
    const fams = await pg.evaluate(() => {
      const fam = (el) => getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "").trim();
      return [...document.querySelectorAll("#learn .lchar, #learnBtn b")].map((el) => [el.className || el.tagName, fam(el)]);
    });
    assert.ok(fams.length >= 2, "fixture: no character on the screen to check the face of");
    for (const [what, f] of fams) assert.match(f, SC, `${what} renders in "${f}", not a Simplified Chinese face`);

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: a 新字 lesson has him WRITE a character his class writes, on the same pad, and then goes on", async () => {
  // Meeting, seeing, finding and reading a character never asked him to WRITE
  // it. After he reads a character his class asks him to write (a 会写 row), ▶
  // opens the 写字 pad on that ONE character — the same pad and the same judge
  // as everywhere else — and when it is written the lesson moves on. Every
  // clause is driven through the real screens, strokes by a real mouse.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload();
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    const fx = await pg.evaluate(() => {
      document.getElementById("learnBtn").click();
      const w = lPages.findIndex((p) => p.kind === "meet" && xinWrites(p.card));
      const n = lPages.findIndex((p) => p.kind === "meet" && !xinWrites(p.card));
      return { w, n, ch: lPages[w].card[0], bare: xinBare(lPages[w].card), hello: xinHello(lPages[w].card) };
    });
    assert.ok(fx.w >= 0 && fx.n >= 0, "fixture: needs a page that writes and one that does not");
    const toRead = (k) => pg.evaluate((k) => { lp = k; lRender(); lShow("read"); window.__said.splice(0); }, k);
    const S = () => pg.evaluate(() => {
      const vis = (id) => !document.getElementById(id).classList.contains("hidden");
      const w = document.getElementById("write"), pad = document.getElementById("wpad");
      return {
        lp, phase: lPhase, write: vis("write"), learn: vis("learn"), solo: w.classList.contains("wsolo"),
        nav: getComputedStyle(w.querySelector(":scope > .nav")).display,
        meter: getComputedStyle(w.querySelector(":scope > .meter")).display,
        back: document.getElementById("wback").textContent,
        ch: (pad.getAttribute("aria-label") || "").split(",")[0], done: pad.classList.contains("done"),
        inked: document.getElementById("wdone").children.length,
        said: window.__said.splice(0), pile: localStorage.getItem("wc-hzpile"), seen: localStorage.getItem("wc-hz-seen"),
      };
    });
    const hintPath = () => pg.evaluate(() => {
      const pl = document.querySelector("#whint polyline");
      if (!pl) return null;
      const m = document.getElementById("wglyph").getScreenCTM();
      return pl.getAttribute("points").split(" ").map((t) => {
        const [x, y] = t.split(",").map(Number);
        const p = new DOMPoint(x, y).matrixTransform(m);
        return [p.x, p.y];
      });
    });
    const drag = async (pts) => {
      await pg.mouse.move(pts[0][0], pts[0][1]);
      await pg.mouse.down();
      for (const [x, y] of pts.slice(1)) await pg.mouse.move(x, y, { steps: 4 });
      await pg.mouse.up();
      await pg.waitForTimeout(40);
    };

    // ── a character he only READS: ▶ goes straight to the next page ───────
    await toRead(fx.n);
    await pg.evaluate(() => document.getElementById("lgo").click());
    let s = await S();
    assert.ok(!s.write && s.learn, "a character his class does not ask him to write must not open the pad");
    assert.equal(s.lp, fx.n + 1, "…▶ after reading it moves to the next page");

    // ── one he WRITES: the pad, on that one character ─────────────────────
    await toRead(fx.w);
    await pg.evaluate(() => document.getElementById("lgo").click());
    s = await S();
    assert.ok(s.write && !s.learn, `after reading ${fx.ch}, ▶ must open the writing pad`);
    assert.equal(s.ch, fx.ch, `the pad must be on ${fx.ch} (saw ${s.ch})`);
    assert.ok(s.solo && s.nav === "none" && s.meter === "none",
      `one character: no ◀ ▶ to another and no "1 / 1" meter (nav ${s.nav}, meter ${s.meter})`);
    assert.ok(s.back.includes("新字"), `‹ must say where it goes back to (saw "${s.back}")`);
    assert.deepEqual(s.said.map((x) => [x.text, x.lang]), [["写一写，" + fx.bare + "！", "zh-CN"]],
      "opening the pad must ask him to write it, in Chinese");

    // every stroke traced for real, the way the hint goes
    const total = await pg.evaluate((ch) => STROKES[ch].s.length, fx.ch);
    for (let k = 0; k < total; k++) {
      const path = await hintPath();
      assert.ok(path && path.length >= 2, `stroke ${k + 1}: the pad must hint it`);
      await drag(path);
      s = await S();
      assert.equal(s.inked, k + 1, `stroke ${k + 1} of ${total}, traced right, must ink`);
      if (k < total - 1) assert.deepEqual(s.said, [], `stroke ${k + 1} is not the last: nothing is said yet`);
      if (k === 0 && total > 1) {
        // A one-card deck stays on the same card whatever an arrow does, so the
        // claim is read off the STROKES: an arrow must not start it over.
        await pg.keyboard.press("ArrowRight");
        s = await S();
        assert.ok(s.ch === fx.ch && s.inked === 1, `an arrow key must not move or restart a lesson's one character (inked ${s.inked})`);
      }
    }
    assert.ok(s.write && s.done, "the finished character stays up for the beat, so he sees it whole");
    assert.deepEqual(s.said.map((x) => x.text), [fx.hello], "finishing it must say the character");
    assert.equal(s.pile, null, "a lesson's first try is not a test: writing it puts nothing on 还要练");
    assert.equal(s.seen, null, "…and records nothing in his progress");
    await pg.waitForTimeout(2000);
    s = await S();
    assert.ok(s.learn && !s.write && !s.solo, "after the beat the lesson takes him back");
    assert.equal(s.lp, fx.w + 1, `…on to the next page (saw ${s.lp}, wanted ${fx.w + 1})`);
    assert.equal(s.phase, "look", "…which starts at MEET");

    // ── ✍ in a lesson writes it for him, and still puts nothing on the pile ─
    await toRead(fx.w);
    await pg.evaluate(() => document.getElementById("lgo").click());
    for (let k = 0; k < total; k++) { await pg.evaluate(() => document.getElementById("wshow").click()); await pg.waitForTimeout(470); }
    s = await S();
    assert.ok(s.done, "✍ must be able to write every stroke");
    assert.equal(s.pile, null, "✍ in a lesson is help on a first try, not a miss — nothing goes on 还要练");
    // ‹ in the beat goes on ONCE: the stale beat must not move him a second page
    await pg.evaluate(() => document.getElementById("wback").click());
    await pg.waitForTimeout(2000);
    s = await S();
    assert.ok(s.learn && !s.write, "‹ goes back into the lesson");
    assert.equal(s.lp, fx.w + 1, `‹ during the beat must move on exactly one page (saw ${s.lp})`);
    // …and a beat left behind must not reach a pad opened SINCE: finish, ‹ in
    // the beat, open the pad again at once — the old beat must leave it alone.
    await toRead(fx.w);
    await pg.evaluate(() => document.getElementById("lgo").click());
    for (let k = 0; k < total; k++) { await pg.evaluate(() => document.getElementById("wshow").click()); await pg.waitForTimeout(470); }
    await pg.evaluate(() => document.getElementById("wback").click());
    await toRead(fx.w);
    await pg.evaluate(() => document.getElementById("lgo").click());
    await pg.waitForTimeout(2000);
    s = await S();
    assert.ok(s.write && !s.done && s.lp === fx.w,
      `a beat from a pad he already left must not close the one he opened since (write ${s.write}, lp ${s.lp})`);
    await pg.evaluate(() => document.getElementById("wback").click());

    // ── ‹ before writing anything: the lesson carries on (nothing is failed) ─
    await toRead(fx.w);
    await pg.evaluate(() => document.getElementById("lgo").click());
    await pg.evaluate(() => document.getElementById("wback").click());
    s = await S();
    assert.ok(s.learn && !s.write && !s.solo, "‹ from the pad must return to the lesson, not the menu");
    assert.equal(s.lp, fx.w + 1, "…and the lesson carries on");

    // ── the ordinary 写字 deck afterwards is the ordinary one ─────────────
    await pg.evaluate(() => { document.getElementById("lback").click(); document.getElementById("writeBtn").click(); });
    s = await S();
    assert.ok(s.write && !s.solo && s.nav !== "none" && s.meter !== "none",
      "the 写字 deck after a lesson must have its ◀ ▶ and meter back");
    await pg.evaluate(() => document.getElementById("wshow").click());
    await pg.waitForTimeout(470);
    s = await S();
    assert.ok(s.pile && JSON.parse(s.pile).includes(s.ch),
      `outside a lesson ✍ still puts the character on 还要练 (pile ${s.pile}, ${s.ch})`);
    assert.deepEqual(errs, [], "no page errors");
  } finally { await ctx.close(); }
});

test("Word Cards: 句子 — he hears a sentence from his books and builds it, tile by tile, and cannot fail", async () => {
  // Driven through the real screen on a paused clock, so "after the beat" means
  // exactly that. Every expectation is asked of the page's own rules.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    const run = (ms) => pg.clock.runFor(ms);
    const S = () => pg.evaluate(() => {
      const vis = (id) => !document.getElementById(id).classList.contains("hidden");
      return {
        shown: vis("sent"), menu: vis("menu"), ji, n: jPool.length, cur: jCur(),
        count: document.getElementById("jcount").textContent,
        line: document.getElementById("jline").textContent,
        placed: [...document.querySelectorAll("#jline .jslot.in")].map((x) => x.textContent),
        slots: document.querySelectorAll("#jline .jslot").length,
        done: document.getElementById("jstage").classList.contains("done"),
        tiles: [...document.querySelectorAll("#jtiles .jtile")].map((b) => ({ w: b.dataset.w, ok: b.dataset.correct === "1",
          used: b.classList.contains("done"), off: b.getAttribute("aria-disabled") === "true", miss: b.classList.contains("miss"),
          glow: b.classList.contains("hintme"), label: b.getAttribute("aria-label"), lang: b.querySelector(".jword").getAttribute("lang") })),
        said: window.__said.splice(0), stored: localStorage.getItem("wc-sent-at"), pile: localStorage.getItem("wc-hzpile"), sound: soundOn,
      };
    });
    const tap = (which) => pg.evaluate((w) => {
      const ts = [...document.querySelectorAll("#jtiles .jtile")].filter((b) => b.getAttribute("aria-disabled") !== "true");
      const t = w === "right" ? ts.find((b) => b.dataset.correct === "1") : ts.find((b) => b.dataset.correct !== "1");
      t.click(); return t.dataset.w;
    }, which);

    // ── the button counts what he can build NOW, from the shelf he has ────
    const counts = await pg.evaluate(() => ({ small: document.querySelector("#sentBtn small").textContent,
      n: sentPool(hzShelf()).length, all: sentPool(HZ_STORIES).length, sound: soundOn }));
    assert.equal(counts.small, counts.n + " sentences", `the button says "${counts.small}"; his shelf makes ${counts.n}`);
    assert.ok(counts.n < counts.all, "fixture: a fresh save must have books still locked, or the shelf clause below proves nothing");
    assert.equal(counts.sound, false, "fixture: sound must start OFF (RULE 5)");
    await pg.evaluate(() => document.getElementById("sentBtn").click());
    let s = await S();
    assert.ok(s.shown && !s.menu, "句子 must open its own screen");
    assert.equal(s.sound, true, "he builds what he HEARS — opening it must turn sound on, as the listening game does");
    assert.equal(s.count, `1 / ${s.n}`);
    const first = s.cur;
    assert.deepEqual(s.said.map((x) => [x.text, x.lang]), [[first.text, "zh-CN"]], "a new sentence must be said, in Chinese");
    assert.equal(s.slots, first.words.length, "one blank per word");
    assert.deepEqual(s.placed, [], "nothing is placed yet");
    assert.deepEqual(s.tiles.map((t) => t.w).sort(), first.words.slice().sort(), "the tiles are exactly its words");
    assert.notDeepEqual(s.tiles.map((t) => t.w), first.words, "the tiles must not already be in order");
    assert.equal(s.tiles.filter((t) => t.ok).length, 1, "exactly ONE tile is the next right one");
    for (const t of s.tiles) {
      assert.equal(t.lang, "zh-CN", `the tile ${t.w} is not marked Chinese`);
      assert.equal(t.label, null, `the tile ${t.w} carries a label — the word IS its name`);
    }
    const line0 = await pg.evaluate(() => getComputedStyle(document.querySelector("#jline .jslot")).color);
    assert.equal(line0, "rgba(0, 0, 0, 0)", "an empty blank must not show its word — that would be the answer");

    // ── a wrong tile costs nothing ────────────────────────────────────────
    const w1 = await tap("wrong");
    s = await S();
    assert.ok(s.tiles.find((t) => t.w === w1).miss, "a wrong tile must wiggle");
    assert.ok(s.tiles.every((t) => !t.used && !t.off), "a wrong tile must not place or lock anything");
    assert.deepEqual(s.said.map((x) => x.text), [first.text], "a wrong tile must say the sentence again");
    assert.ok(!s.tiles.some((t) => t.glow), "one miss must not give the answer away");
    await tap("wrong"); await tap("wrong");
    s = await S();
    assert.ok(s.tiles.find((t) => t.ok).glow, "three misses must make the next right tile glow");
    assert.equal(s.pile, null, "sentences are not characters: nothing goes on 还要练");

    // ── right tiles fill the blanks in order, each word said ──────────────
    for (let k = 0; k < first.words.length; k++) {
      const w = await tap("right");
      s = await S();
      assert.equal(w, first.words[k], `the flagged tile must be word ${k + 1} (${first.words[k]}), was ${w}`);
      assert.deepEqual(s.placed, first.words.slice(0, k).concat(k === first.words.length - 1 ? [first.words[k] + first.end] : [first.words[k]]),
        `after ${k + 1} right tiles the blanks read ${JSON.stringify(s.placed)}`);
      assert.ok(s.tiles.filter((t) => t.used).length === k + 1 && s.tiles.filter((t) => t.used).every((t) => t.off), "a used tile stays, green and dead");
      if (k < first.words.length - 1) assert.deepEqual(s.said.map((x) => x.text), [w], "a right tile says its word");
    }
    assert.ok(s.done, "a built sentence must show it is done");
    assert.equal(s.line, first.text + first.end, "the end mark comes back once it is built");
    assert.deepEqual(s.said.map((x) => [x.text, x.lang]), [[first.text, "zh-CN"]], "the whole sentence is said");
    assert.equal(s.tiles.filter((t) => t.ok).length, 0, "an answered board carries no flag");
    await run(1000);
    s = await S();
    assert.equal(s.ji, 0, "the built sentence stays up for the beat");
    await run(600);
    s = await S();
    assert.equal(s.ji, 1, "after the beat, the next sentence");
    assert.equal(s.stored, s.cur.text, "his place is kept by the SENTENCE");
    assert.equal(s.count, `2 / ${s.n}`);

    // ── a reload carries on where he was, by the sentence itself ──────────
    const at = s.cur.text;
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: stub after reload");
    await pg.evaluate(() => document.getElementById("sentBtn").click());
    s = await S();
    assert.equal(s.cur.text, at, `coming back must reopen "${at}", not "${s.cur.text}"`);

    // ── a lesson finished elsewhere brings its book's sentences ───────────
    const before = s.n;
    const grown = await pg.evaluate(() => {
      document.getElementById("jback").click();
      xinMeet(XINZI.filter((c) => c[7] === 1));
      return { small: document.querySelector("#sentBtn small").textContent, n: sentPool(hzShelf()).length,
        u1: hzShelf().some((b) => b.id === "zh-u1") };
    });
    assert.ok(grown.u1, "fixture: unit 1's book must join the shelf once its characters are met");
    assert.ok(grown.n > before, `learning unit 1 must bring more sentences (${before} → ${grown.n})`);
    assert.equal(grown.small, grown.n + " sentences", "…and the button must say so without a reload");
    await pg.evaluate(() => document.getElementById("sentBtn").click());
    s = await S();
    assert.equal(s.n, grown.n, "the screen must deal from the shelf he has now");
    assert.equal(s.cur.text, at, "…and still carry on where he was");

    // ── only a grown-up starts it over: a keyboard acts at once, a tap does not ─
    await pg.evaluate(() => document.getElementById("jreset").click());
    assert.equal((await S()).ji, s.ji, "a plain tap on ⏮ must do nothing");
    await pg.focus("#jreset");
    await pg.keyboard.press("Enter");
    s = await S();
    assert.equal(s.ji, 0, "⏮ must go back to the first sentence");
    assert.equal(s.stored, null, "…and forget the place");

    // ── ‹ in the beat after a built sentence: the beat must not go on ─────
    const here = (await S()).ji;
    for (let k = 0; k < (await S()).cur.words.length; k++) await tap("right");
    await S();
    await pg.evaluate(() => document.getElementById("jback").click());
    await run(3000);
    s = await S();
    assert.equal(s.ji, here, "‹ during the beat must stop it — the next sentence must not be dealt behind him");
    assert.deepEqual(s.said, [], "…and nothing may be said after he has left");
    await pg.evaluate(() => document.getElementById("sentBtn").click());
    await S();

    // ── ‹ goes back, and nothing is left running ──────────────────────────
    await tap("right");
    await S();                                          // drain the word it said
    await pg.evaluate(() => document.getElementById("jback").click());
    await run(3000);
    s = await S();
    assert.ok(!s.shown && s.menu, "‹ must go back to the menu");
    assert.deepEqual(s.said, [], "nothing may speak after he has left");
    assert.deepEqual(errs, [], "no page errors");
  } finally { await ctx.close(); }
});

test("Word Cards: 新字's 🇺🇸 button SAYS what the character means, and its sentence, in English", async () => {
  // The owner (2026-09): "Remember he's only 4 so he can't even read English
  // yet by himself. He also needs to know the English translation of each
  // word." The meaning and the translation were English TEXT — the grown-up's
  // lines. This drives the real button through a lesson: it says the CURRENT
  // character's meaning and sentence on every step that offers it (never the
  // last character's), the sentence is the one the READ step shows, a Chinese
  // word inside the meaning is said in a Chinese voice, it gives way to the
  // tiles while he is being asked, the cheer goes round the lesson, and with
  // sound off a tap on it is a request for sound rather than a dead button.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed, so nothing below measures anything");
    const S = () => wcLearnState(pg);
    const run = (ms) => pg.clock.runFor(ms);
    const tap = (sel) => pg.evaluate((q) => document.querySelector(q).click(), sel);
    // Tap it and return what was said since — S() drains the log, so each
    // call reports only this tap.
    const say = async () => { await tap("#lsay"); return (await S()).said.map((x) => [x.text, x.lang]); };
    const offered = () => pg.evaluate(() => !document.getElementById("lsay").classList.contains("hidden"));

    await tap("#learnBtn");
    let s = await S();                                        // drains the Chinese greeting
    assert.equal(s.ch, "岁", `fixture: a fresh start meets 岁 first (saw ${s.ch})`);

    // ── MEET and SEE: what it means, then its sentence ─────────────────────
    const EN1 = [["years old. The kitten is one year old.", "en-US"]];
    assert.ok(await offered(), "the meet step must offer the English button");
    assert.deepEqual(await say(), EN1, "the English button must say what 岁 means, and its sentence, in English");
    await tap("#lgo");
    assert.equal((await S()).phase, "see");
    assert.ok(await offered(), "the see step must offer the English button");
    // The SEE step teaches how the character is built, so there the button
    // says THAT note — the one on the screen — mixing voices as it goes.
    const note = await pg.evaluate(() => document.querySelector("#lview .lnote").textContent);
    assert.equal(note, "几岁 means how old: 你几岁了? How old are you?", "fixture: the see step shows 岁's note");
    assert.deepEqual(await say(),
      [["几岁", "zh-CN"], ["means how old", "en-US"], ["你几岁了", "zh-CN"], ["How old are you?", "en-US"]],
      "on the see step the English button must say how the character is built, the Chinese in a Chinese voice");

    // ── FIND: the row is the three tiles, so it gives way ─────────────────
    await run(20000);
    await tap("#lgo");
    s = await S();
    assert.equal(s.phase, "find");
    assert.equal(s.tiles.length, 3, "fixture: the find board is three tiles");
    assert.ok(!(await offered()), "while he is asked, the row is the three tiles — the English button gives way");
    await pg.evaluate(() => document.querySelector('#lrow [data-correct="1"]').click());
    await run(1600);

    // ── READ: the sentence it says is the one on the screen ────────────────
    s = await S();
    assert.equal(s.phase, "read", `fixture: after the beat he reads it (saw ${s.phase})`);
    assert.ok(await offered(), "the read step must offer the English button");
    const read = await say();
    const shown = await pg.evaluate(() => document.querySelector("#lview .len").textContent);
    assert.ok(read.length && read[read.length - 1][1] === "en-US" && read[read.length - 1][0].endsWith(shown),
      `the English line must end on the translation the READ step shows ("${shown}"), said ${JSON.stringify(read)}`);

    // ── the NEXT character: its own line, with its word in a Chinese voice ──
    await tap("#lgo");
    s = await S();
    assert.equal(s.ch, "喜", `fixture: the second character is 喜 (saw ${s.ch})`);
    assert.deepEqual(await say(),
      [["happy.", "en-US"], ["喜欢", "zh-CN"], ["means like. I like puppies.", "en-US"]],
      "the button must say the CURRENT character, and the word it lives in (喜欢) in a Chinese voice");
    // …and 喜's SEE step, whose note is a PARTS note: the drum (壴) and the
    // mouth (口) each said in a Chinese voice between the English words.
    await tap("#lgo");
    assert.equal((await S()).phase, "see", "fixture: 喜's see step");
    assert.deepEqual(await say(), [["喜", "zh-CN"], ["was drawn as a drum", "en-US"], ["壴", "zh-CN"],
      ["over a mouth", "en-US"], ["口", "zh-CN"], ["drumming and singing, happy!", "en-US"]],
      "a parts note is said part by part, each character in a Chinese voice");

    // ── the lesson's CHEER: each character, then what it means ─────────────
    await pg.evaluate(() => { lp = lPages.findIndex((p) => p.kind === "review"); lRender(); lShow("cheer"); });
    s = await S();
    assert.equal(s.phase, "cheer", "fixture: the lesson's cheer");
    assert.ok(await offered(), "the cheer must offer the English button");
    assert.deepEqual(await say(), [
      ["岁", "zh-CN"], ["years old.", "en-US"], ["喜", "zh-CN"], ["happy.", "en-US"],
      ["喜欢", "zh-CN"], ["means like.", "en-US"], ["欢", "zh-CN"], ["glad.", "en-US"],
    ], "the cheer's English goes round the lesson, and says the word 喜 and 欢 share once");

    // ── SOUND OFF: a tap on it is a request for sound ─────────────────────
    await tap("#lsound");
    s = await S();
    assert.equal(s.sound, false, "fixture: the grown-up's toggle must have turned sound off");
    await tap("#lsay");
    s = await S();
    const pressed = await pg.evaluate(() => document.getElementById("lsound").getAttribute("aria-pressed"));
    assert.equal(s.sound, true, "with sound off, a tap on the English button must turn sound on, not do nothing");
    assert.equal(pressed, "true", "…and the sound toggle must show it is on, so it matches the device");
    assert.ok(s.said.length > 0 && s.said.every((x) => x.lang === "en-US" || x.lang === "zh-CN"),
      `…and say its line (said ${JSON.stringify(s.said)})`);

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: 新字 keeps his place, including the last page, and only a grown-up starts it over", async () => {
  // The sibling boards' law: the place is saved, a fresh open lands on it, the
  // bound is the MODULAR one (the last page is a real place to stop — that is
  // the defect 写字 once shipped), junk falls back to the start, and the ⏮️
  // is a HOLD, because a four-year-old will press a bar button.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    const park = async (v) => {
      await pg.evaluate((x) => { if (x === null) localStorage.removeItem("wc-learn-at"); else localStorage.setItem("wc-learn-at", x); }, v);
      await pg.reload({ waitUntil: "load" });
      await pg.evaluate(() => document.getElementById("learnBtn").click());
      return wcLearnState(pg);
    };
    let s = await park(null);
    const total = s.pages;
    assert.equal(s.lp, 0, "fixture: a fresh open starts on page 1");

    // Reading a character saves the NEXT one, and a fresh open lands there.
    await pg.evaluate(async () => {
      document.getElementById("lgo").click();                 // see
      document.getElementById("lgo").click();                 // find
      document.querySelector('#lrow [data-correct="1"]').click();
    });
    await pg.waitForTimeout(1700);
    s = await wcLearnState(pg);
    assert.equal(s.phase, "read", "fixture: the first character was not read");
    assert.equal(s.stored, "1", "reading the first character must save the second as his place");
    s = await park("1");
    assert.equal(s.lp, 1, `a fresh open must land on his saved place (saw page ${s.lp + 1})`);
    assert.equal(s.phase, "look", "a saved place opens on a fresh MEET, not half-way through a step");

    // The LAST page is a real place to stop.
    s = await park(String(total - 1));
    assert.equal(s.lp, total - 1, `parking on the last page must reopen there, not start over — saw page ${s.lp + 1}`);
    // …and junk falls back to the start rather than breaking the screen.
    for (const junk of ["-1", String(total), "abc", ""]) {
      s = await park(junk);
      assert.equal(s.lp, 0, `a stored "${junk}" must open page 1 (saw page ${s.lp + 1})`);
    }

    // ⏮️ — a short tap does nothing; a hold starts over and forgets the place.
    s = await park("5");
    assert.equal(s.lp, 5, "fixture: the park did not take");
    const box = await (await pg.$("#lreset")).boundingBox();
    const press = async (ms) => {
      await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await pg.mouse.down();
      await pg.waitForTimeout(ms);
      await pg.mouse.up();
    };
    await press(150);
    s = await wcLearnState(pg);
    assert.equal(s.lp, 5, "a TAP on ⏮️ must not send him back — it is a grown-up's hold");
    assert.equal(s.stored, "5", "a tap must not touch his saved place");
    await press(1000);
    s = await wcLearnState(pg);
    assert.equal(s.lp, 0, `holding ⏮️ must go back to the first page — saw page ${s.lp + 1}`);
    assert.equal(s.stored, null, "going back to the start must forget the saved place");
    assert.equal(s.phase, "look", "the first page must open on its MEET");

    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} }).catch(() => {});
    await ctx.close();
  }
});

test("Word Cards: a double-tap on ▶ cannot answer the question that replaces it", async () => {
  // The FIND step swaps ▶ for three answer tiles in the same place, on the
  // same screen, so a four-year-old's double-tap on ▶ used to land its echo on
  // a tile and answer a question nobody had seen. The page's echo guard asks
  // what was ON SCREEN at the first tap, and the tiles were not. Real taps
  // (page.mouse) on a paused clock.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await wcStubSpeech(pg);
    await pg.evaluate(() => document.getElementById("learnBtn").click());
    // ▶ spans the row's last two columns (the 🇺🇸 button has the first), so its
    // CENTRE is the 16px gap between two tiles-to-be. Aim at the middle of the
    // first column ▶ covers instead: a point ON ▶ where a tile will stand.
    const go = await pg.evaluate(() => {
      const row = document.getElementById("lrow"), g = document.getElementById("lgo").getBoundingClientRect();
      const cs = getComputedStyle(row), cols = cs.gridTemplateColumns.split(" ").map(parseFloat);
      const x = row.getBoundingClientRect().left + cols[0] + (parseFloat(cs.columnGap) || 0) + cols[1] / 2;
      return x > g.left && x < g.right ? [x, g.top + g.height / 2] : null;
    });
    assert.ok(go, "fixture: the point aimed at must be ON ▶");
    const tap = () => pg.mouse.click(go[0], go[1]);
    const wait = (ms) => pg.clock.runFor(ms);

    // 1. ▶'s own echo does not skip a step
    await wait(400); await tap();
    let s = await wcLearnState(pg);
    assert.equal(s.phase, "see", "fixture: a deliberate ▶ moves to the SEE step");
    await wait(150); await tap();
    s = await wcLearnState(pg);
    assert.equal(s.phase, "see", "a double-tap on ▶ must move ONE step — the echo skipped the character being written");

    // 2. ▶ into FIND: the echo lands on a tile that did not exist a moment ago
    await wait(20000); await tap();
    s = await wcLearnState(pg);
    assert.equal(s.phase, "find", "fixture: a deliberate ▶ opens the FIND step");
    const under = await pg.evaluate(([x, y]) => {
      const t = document.elementFromPoint(x, y);
      return t && t.closest(".mtile") ? t.closest(".mtile").dataset.ch : null;
    }, go);
    assert.ok(under, "fixture: a tile must sit where ▶ was, or the echo has nothing to land on");
    await wait(150); await tap();
    s = await wcLearnState(pg);
    assert.ok(s.tiles.every((t) => !t.done && !t.miss && !t.off),
      `the echo of ▶ answered the question it revealed (tile ${under}): ${JSON.stringify(s.tiles)}`);
    assert.equal(s.phase, "find", "the echo must not have answered, or moved on");

    // 3. …and a deliberate tap after the pause is his answer
    await wait(400); await tap();
    s = await wcLearnState(pg);
    assert.ok(s.tiles.some((t) => t.done || t.miss), "a deliberate tap on a tile after the pause must be judged");
    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: leaving 新字 mid-step leaves nothing running behind it", async () => {
  // route-style hiding is how this page leaves a screen, so every timer on the
  // 新字 screen — the brush writing a character, the beat after a right answer
  // — must ask whether the screen is still up before it acts. Measured the way
  // it fails: leave in the middle, run the clock long past, and look.
  //
  // Each half is an outcome TWO guards deliver, and that is measured rather
  // than implied: the back button bumps the brush's token and clears the beat,
  // AND every timer asks lLive() — so removing either one alone stays green,
  // and only removing both turns this red. The second is the one that covers a
  // way off the screen that is not the back button.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await wcStubSpeech(pg);
    const click = (id) => pg.evaluate((x) => document.getElementById(x).click(), id);

    // 1. mid-WRITING: leave with the brush half-way, and nothing more is drawn
    await click("learnBtn");
    await click("lgo");                                        // see
    await pg.clock.runFor(1500);
    const mid = (await wcLearnState(pg)).strokes.length;
    assert.ok(mid >= 1, "fixture: the brush must have started before he leaves");
    await click("lback");
    await wcLearnState(pg);                                    // drain the log
    await pg.clock.runFor(30000);
    let s = await wcLearnState(pg);
    assert.ok(s.menu && !s.shown, "fixture: back must return to the menu");
    assert.equal(s.strokes.length, mid, "the brush kept writing on a screen nobody can see");
    assert.deepEqual(s.said, [], "leaving must silence the lesson");

    // 2. mid-BEAT: leave after a right answer, before the READ step
    await click("learnBtn");
    s = await wcLearnState(pg);
    assert.equal(s.phase, "look", "coming back must open a fresh MEET");
    await click("lgo"); await click("lgo");                    // see, find
    await pg.evaluate(() => document.querySelector('#lrow [data-correct="1"]').click());
    await click("lback");
    await wcLearnState(pg);
    await pg.clock.runFor(5000);
    s = await wcLearnState(pg);
    assert.equal(s.phase, "find", "the beat moved the hidden screen on to READ behind his back");
    assert.equal(s.stored, null, "a step he never saw must not be saved as done");
    assert.deepEqual(s.said, [], "a hidden screen must say nothing");

    // …and reopening starts that character again, cleanly
    await click("learnBtn");
    s = await wcLearnState(pg);
    assert.equal(s.lp, 0, "the character he left before reading must be the one he comes back to");
    assert.equal(s.phase, "look");
    assert.deepEqual(errs, [], `uncaught page errors: ${errs.join(" | ")}`);
  } finally {
    await ctx.close();
  }
});

test("Word Cards: a 新字 character joins the practice games only once its lesson is finished", async () => {
  // The owner (2026-12): "He needs to practice and master these new
  // characters." 新字 TEACHES a character he has never seen; the 中文 cards,
  // 配对, 听一听, 🌞 今天 and 还要练 ask him to RECALL one. So a new character
  // must reach the recall games — and before this change it never did: he met
  // each one once, in its lesson, and nothing brought it back. It joins them
  // the moment its lesson's REVIEW is done, and not before.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    const counts = () => pg.evaluate(() => ({
      rows: hzRows().length, xin: hzRows().filter((c) => c[2] === "xin").map((c) => c[0]),
      cards: document.querySelector("#hanziBtn small").textContent,
      hear: document.querySelector("#hzHearBtn small").textContent,
      match: document.querySelector("#matchBtn small").textContent,
      met: localStorage.getItem("wc-xin-met"), pile: JSON.parse(localStorage.getItem("wc-hzpile") || "[]"),
    }));

    // ── 1. before any lesson: the 120, and only the 120 ─────────────────────
    let c = await counts();
    assert.equal(c.rows, 120, `a fresh start must practise exactly the 120 (saw ${c.rows})`);
    assert.deepEqual(c.xin, [], "no 新字 character may be practised before he has been taught it");
    assert.equal(c.cards, "120 cards");
    assert.equal(c.hear, "120 characters");
    assert.equal(c.match, "30 rounds");

    // ── 2. play lesson 1's REVIEW for real, with one miss ───────────────────
    await pg.click("#learnBtn");
    const lesson = await pg.evaluate(() => {
      const k = lPages.findIndex((p) => p.kind === "review" && p.lesson === 0);
      lp = k; lRender();
      return lPages[k].cards.map((x) => x[0]);
    });
    assert.ok(lesson.length >= 2, `fixture: lesson 1 has ${lesson.length} characters`);
    const beat = await pg.evaluate(() => LEARN_BEAT);
    const tapTile = (right) => pg.evaluate((r) => {
      const ts = [...document.querySelectorAll("#lrow .mtile")];
      const t = ts.find((b) => (b.dataset.correct === "1") === r);
      t.click();
      return t.dataset.ch;
    }, right);
    const asked = await pg.evaluate(() => lCard()[0]);
    await tapTile(false);
    c = await counts();
    assert.deepEqual(c.pile, [asked],
      `a miss in the REVIEW is a character he has met and not yet got, so it goes on 还要练 (saw ${JSON.stringify(c.pile)})`);
    assert.equal(c.rows, 120, "a character is not learned while its review is still going");
    for (let k = 0; k < lesson.length; k++) {
      const st = await wcLearnState(pg);
      assert.equal(st.phase, "ask", `fixture: review step ${k + 1} is ${st.phase}`);
      await tapTile(true);
      await pg.clock.runFor(beat + 50);
    }
    assert.equal((await wcLearnState(pg)).phase, "cheer", "fixture: the review never reached its cheer");
    // …and the review's answers are on his record like any game's: the one he
    // missed is marked missed, the ones he got first time are marked right.
    const seen = await pg.evaluate(() => JSON.parse(localStorage.getItem("wc-hz-seen") || "{}"));
    assert.equal(seen[asked] && seen[asked].m, 1, `the review miss on ${asked} must be on his record`);
    for (const h of lesson.filter((x) => x !== asked))
      assert.equal(seen[h] && seen[h].d.length, 1, `${h}, right first time in the review, must count as a right answer today`);

    // ── 3. …and now its characters are his to practise ──────────────────────
    c = await counts();
    assert.deepEqual([...c.xin].sort(), [...lesson].sort(),
      `finishing lesson 1 must add exactly its characters (${lesson.join("")}), saw ${c.xin.join("")}`);
    const n = 120 + lesson.length;
    assert.equal(c.rows, n);
    assert.equal(c.cards, n + " cards", "the 中文 button must count what it now deals");
    assert.equal(c.hear, n + " characters", "听一听 must count them too");
    const more = await pg.evaluate(() => ({
      hear: hzChars(), today: hzTodayPick("2026-01-01", lPages.find((p) => p.kind === "review").cards.map((x) => x[0])),
      dealt: matchRounds().flat().map((x) => x[0]),
    }));
    for (const h of lesson) {
      assert.ok(more.hear.includes(h), `听一听 never asks for ${h}`);
      assert.ok(more.dealt.includes(h), `配对 never deals ${h}`);
    }
    assert.ok(lesson.some((h) => more.today.includes(h)),
      "🌞 今天 must be able to pick a learned character off his pile");

    // ── 4. a learned 新字 card IS a Chinese card: drawn, said and labelled so ─
    await pg.click("#lback");
    await pg.click("#hanziBtn");
    await pg.waitForSelector("#deck:not(.hidden)");
    const card = await pg.evaluate((h) => {
      i = deck.findIndex((x) => x[0] === h); unflipInstantly(); render(false);
      window.__said.splice(0);
      document.getElementById("card").click();
      return { at: i, lang: document.getElementById("word").getAttribute("lang"),
        label: document.getElementById("card").getAttribute("aria-label"),
        said: window.__said.slice(), sentence: deck[i][5] };
    }, lesson[0]);
    assert.ok(card.at >= 0, `the 中文 deck does not deal ${lesson[0]}`);
    assert.equal(card.lang, "zh-CN", "a 新字 card must be drawn as a Chinese character");
    assert.ok(card.said.some((x) => x.lang === "zh-CN" && x.text.includes(card.sentence)),
      `turning it over must say its sentence in Chinese: ${JSON.stringify(card.said)}`);
    assert.ok(/meaning/.test(card.label), "its turned-over label must say what it means");
    // A bare 多音字 is said through its one-reading stand-in, as in the lessons.
    const [wei, weiSentence] = await pg.evaluate(() => [cardSpeech(hzBy["为"]), hzBy["为"][5]]);
    assert.equal(wei[1], "zh-CN");
    assert.ok(wei[0].indexOf("位") === 0 && wei[0].includes(weiSentence),
      `为 alone is wéi to a voice; the card must say it as 位, then its sentence (said "${wei[0]}")`);

    // ── 5. the learned list only grows; an old save is read from its place ──
    const kept = await pg.evaluate(() => { lRestart(); return hzRows().length; });
    assert.equal(kept, n, "⏮️ starts the TEACHING over; it must not forget what he has practised since");
    const legacy = await pg.evaluate(() => {
      localStorage.removeItem("wc-xin-met");
      const k = lPages.findIndex((p) => p.kind === "review" && p.lesson === 1);
      localStorage.setItem("wc-learn-at", String(k + 1));
      const want = lPages.filter((p, j) => p.kind === "review" && j <= k).flatMap((p) => p.cards.map((x) => x[0]));
      return { got: xinMetRead(), want };
    });
    assert.deepEqual(legacy.got, legacy.want,
      "a save from before the learned list existed must be read from where he had got to in the lessons");
    const hostile = await pg.evaluate(() => ["{\"a\":1}", "7", "nonsense", JSON.stringify(["岁", "岁", "x", 3, "一"])]
      .map((v) => { localStorage.setItem("wc-xin-met", v); return xinMetRead(); }));
    assert.deepEqual(hostile, [[], [], [], ["岁"]],
      "a damaged list must read as the 新字 characters it really names, once each — never a crash, never a stranger");

    // ── 6. with EVERY 新字 learned, every board is still fair ───────────────
    const all = await pg.evaluate(() => {
      localStorage.setItem("wc-xin-met", JSON.stringify(XINZI.map((x) => x[0])));
      const rows = hzRows(), rounds = matchRounds();
      const seen = new Set(), bad = [], twice = [];
      rounds.forEach((rd, k) => {
        const chars = rd.map((x) => x[0]);
        if (new Set(chars).size !== chars.length) twice.push(k + 1);
        chars.forEach((h) => seen.add(h));
        for (let a = 0; a < rd.length; a++) for (let b = a + 1; b < rd.length; b++)
          if (clash(rd[a], rd[b])) bad.push(rd[a][0] + rd[b][0]);
      });
      const hear = [];
      for (const h of hzChars()) {
        const b = hzHearChoices(h), x = hzBy[h];
        if (b.length !== 3 || b.indexOf(h) < 0 || b.some((o) => o !== h && !hzHearOk(x, hzBy[o]))) hear.push(h);
      }
      return { rows: rows.length, sizes: [...new Set(rounds.map((r) => r.length))], missing: rows.filter((x) => !seen.has(x[0])).length,
        bad, twice, hear };
    });
    assert.equal(all.rows, 218, "all 98 新字 learned is 218 characters to practise");
    assert.deepEqual(all.sizes, [4], `every 配对 board is four pairs, even when the deck does not divide by four (saw ${all.sizes})`);
    assert.equal(all.missing, 0, "every learned character is dealt");
    assert.deepEqual(all.twice, [], "no board holds the same character twice");
    assert.deepEqual(all.bad, [], `a board holds two cards that could answer for each other: ${all.bad.slice(0, 6).join(" ")}`);
    assert.deepEqual(all.hear, [], `an unfair 听一听 board once everything is learned: ${all.hear.join(" ")}`);
    assert.deepEqual(errs, [], "page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 📘 a unit: its characters, and ✍️ writes its 会写 row, easiest first, with its own place", async () => {
  // His class's list splits each unit into 会认 (read) and 会写 (write), and the
  // owner wants him to practise writing what his class asks him to write. A
  // chip per unit opens a page with that unit's characters; ✍️ opens the pad on
  // its 会写 row. Every count and every list here is read from UNITS, so the
  // test cannot agree with a page that has drifted from itself.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    // A DOM click: back buttons sit where the last screen's back button was,
    // and a real tap that quick would be the hammer's echo by design.
    const tap = (id) => pg.evaluate((x) => document.getElementById(x).click(), id);
    const vis = (id) => pg.evaluate((x) => !document.getElementById(x).classList.contains("hidden"), id);

    // ── the chips: one per unit, in order, counting what the page shows ─────
    const chips = await pg.evaluate(() => [...document.querySelectorAll("#unitGrid .chip")].map((b) => b.getAttribute("aria-label")));
    const units = await pg.evaluate(() => UNITS.map((u) => [[...new Set(u[0])].join(""), [...new Set(u[1])].join("")]));
    assert.equal(chips.length, units.length, `one chip per unit: ${chips.length} chips for ${units.length} units`);
    assert.ok(units.length >= 8, `fixture: only ${units.length} units`);
    chips.forEach((c, k) => assert.equal(c, `Unit ${k + 1}, ${[...units[k][0]].length} cards`, `chip ${k + 1} says "${c}"`));

    // ── a unit's page: its 会认 row, each character once ────────────────────
    const N = 2; // Unit 3: 两 is on its reading row and NOT on the 中文 cards' first ten — a real mix
    await pg.evaluate((n) => document.querySelectorAll("#unitGrid .chip")[n].click(), N);
    assert.ok(await vis("unit") && !(await vis("menu")), "a unit chip must open its own page");
    const page = await pg.evaluate(() => ({ back: document.getElementById("uback").textContent,
      chars: [...document.querySelectorAll("#uchars span")].map((s) => s.textContent).join(""),
      write: document.querySelector("#uwrite small").textContent }));
    assert.match(page.back, new RegExp("Unit " + (N + 1) + "$"), `the back button names the unit (saw "${page.back}")`);
    assert.equal(page.chars, units[N][0], "the page shows the unit's 会认 row, in printed order");
    assert.equal(page.write, [...units[N][1]].length + " characters", "✍️ counts the unit's 会写 row");

    // ── ✍️: the 会写 row, easiest first, on its own place ─────────────────
    await tap("uwrite");
    assert.ok(await vis("write"), "✍️ must open the writing pad");
    const pad = await pg.evaluate(() => ({ chars: wDeck.map((c) => c[0]), n: wDeck.map((c) => window.HANZI_STROKES[c[0]].s.length),
      key: wKey, back: document.getElementById("wback").textContent }));
    assert.deepEqual([...pad.chars].sort(), [...units[N][1]].sort(), "the pad deals exactly the unit's 会写 characters");
    for (let k = 1; k < pad.n.length; k++)
      assert.ok(pad.n[k] >= pad.n[k - 1], `easiest first: ${pad.chars[k]} (${pad.n[k]} strokes) comes after ${pad.chars[k - 1]} (${pad.n[k - 1]})`);
    assert.equal(pad.key, "wc-write-unit-" + (N + 1) + "-at", "each unit keeps its own place");
    assert.match(pad.back, new RegExp("Unit " + (N + 1) + "$"));
    await tap("wnext");
    assert.equal(await pg.evaluate((k) => localStorage.getItem(k), pad.key), "1", "moving on saves the unit's place");

    // ‹ goes back to the UNIT, not to the menu: he came from there
    await tap("wback");
    assert.ok(await vis("unit") && !(await vis("write")) && !(await vis("menu")),
      "the pad's ‹ must return to the unit page that opened it");
    await tap("uwrite");
    assert.equal(await pg.evaluate(() => wi), 1, "reopening the unit's pad carries on where he stopped");
    await tap("wback");
    await tap("uback");
    assert.ok(await vis("menu") && !(await vis("unit")), "the unit's ‹ returns to the menu");

    // another unit starts at its own beginning, and the main ladder is untouched
    await pg.evaluate(() => document.querySelectorAll("#unitGrid .chip")[3].click());
    await tap("uwrite");
    assert.equal(await pg.evaluate(() => [wi, wKey].join(" ")), "0 wc-write-unit-4-at", "unit 4 has its own place, from the start");
    await tap("wback");
    await tap("uback");
    await tap("writeBtn");
    assert.equal(await pg.evaluate(() => [wDeck.length, wKey].join(" ")), "120 wc-write-at", "写字 still writes the 120 on its own place");
    await tap("wback");
    assert.ok(await vis("menu") && !(await vis("unit")), "写字 opened from the menu goes back to the menu");
    assert.deepEqual(errs, [], "page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 📘 a unit's cards, 配对 and 听一听 practise just that unit, each on its own place, and come back to it", async () => {
  // The owner wants him to drill whatever unit his class is on. Each of the
  // three recall games, opened from a unit's page, must deal THAT unit's 会认
  // row and nothing else, keep its own place per unit (never the main game's),
  // and its ‹ must return to the unit. Every expectation is read from UNITS.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    // DOM clicks: each ‹ sits where the last screen's ‹ was (see the unit test above)
    const tap = (id) => pg.evaluate((x) => document.getElementById(x).click(), id);
    const vis = (id) => pg.evaluate((x) => !document.getElementById(x).classList.contains("hidden"), id);
    const N = 4; // Unit 5: holds 后 and 从, and 新字 he has not reached in the lessons
    const want = await pg.evaluate((n) => [...new Set(UNITS[n][0])], N);
    await pg.evaluate((n) => document.querySelectorAll("#unitGrid .chip")[n].click(), N);
    const smalls = await pg.evaluate(() => ["ucards", "umatch", "uhear"].map((x) => document.querySelector("#" + x + " small").textContent));
    assert.equal(smalls[0], want.length + " cards");
    assert.equal(smalls[2], want.length + " characters");

    // ── 中文 cards ──────────────────────────────────────────────────────────
    await tap("ucards");
    let r = await pg.evaluate(() => ({ chars: deck.map((c) => c[0]), kind: deckKind, han: deck.every((c) => c[2] === "hanzi" || c[2] === "xin") }));
    assert.deepEqual([...r.chars].sort(), [...want].sort(), "the unit's cards are exactly its 会认 row — 新字 not yet reached included");
    assert.ok(r.han, "every card in a unit deck is a Chinese card");
    assert.equal(r.kind, "unit-" + (N + 1));
    await tap("next");
    assert.equal(await pg.evaluate((k) => localStorage.getItem(k), "wc-at-unit-" + (N + 1)), "1", "the unit's deck keeps its own place");
    assert.equal(await pg.evaluate(() => localStorage.getItem("wc-at-hanzi")), null, "…and never moves the 中文 deck's place");
    await tap("back");
    assert.ok(await vis("unit") && !(await vis("deck")), "the deck's ‹ returns to the unit page");

    // ── 配对 ────────────────────────────────────────────────────────────────
    await tap("umatch");
    r = await pg.evaluate(() => {
      const bad = [];
      mRounds.forEach((rd, k) => { for (let a = 0; a < rd.length; a++) for (let b = a + 1; b < rd.length; b++)
        if (clash(rd[a], rd[b]) || rd[a] === rd[b]) bad.push(k + 1 + ":" + rd[a][0] + rd[b][0]); });
      return { chars: [...new Set(mRounds.flat().map((c) => c[0]))], sizes: [...new Set(mRounds.map((x) => x.length))],
        n: mRounds.length, key: mKey, bad, label: document.querySelector("#umatch small") && document.getElementById("mback").textContent };
    });
    assert.deepEqual([...r.chars].sort(), [...want].sort(), "the unit's board deals exactly its 会认 row");
    assert.deepEqual(r.sizes, [4], `every board in a unit is four pairs (saw ${r.sizes})`);
    assert.deepEqual(r.bad, [], `a unit board holds two answers for one picture: ${r.bad.join(" ")}`);
    assert.equal(smalls[1], r.n + " rounds", "the unit's 配对 button counts the rounds it deals");
    assert.equal(r.key, "wc-match-unit-" + (N + 1) + "-at");
    await tap("mback");
    assert.ok(await vis("unit") && !(await vis("match")), "配对's ‹ returns to the unit page");

    // ── 听一听 ──────────────────────────────────────────────────────────────
    await tap("uhear");
    r = await pg.evaluate(() => {
      const bad = [];
      for (const c of hDeck) {
        const b = hzHearChoices(c[0]);
        if (b.length !== 3 || b.indexOf(c[0]) < 0 || b.some((o) => o !== c[0] && !hzHearOk(c, hzBy[o]))) bad.push(c[0]);
      }
      return { chars: hDeck.map((c) => c[0]), key: hMode.key, bad };
    });
    assert.deepEqual(r.chars, want, "the unit's 听一听 asks for its 会认 row, in printed order");
    assert.deepEqual(r.bad, [], `an unfair board in the unit: ${r.bad.join(" ")}`);
    assert.equal(r.key, "wc-hzhear-unit-" + (N + 1) + "-at");
    await tap("hback");
    assert.ok(await vis("unit") && !(await vis("hear")), "听一听's ‹ returns to the unit page");

    // ── the main games are untouched, and still go back to the menu ─────────
    await tap("uback");
    await tap("matchBtn");
    r = await pg.evaluate(() => ({ n: mRounds.length, key: mKey }));
    assert.deepEqual(r, { n: 30, key: "wc-match-at" }, "the main 配对 still deals the 120 on its own place");
    await tap("mback");
    assert.ok(await vis("menu"), "the main 配对's ‹ returns to the menu");
    await tap("hanziBtn");
    assert.equal(await pg.evaluate(() => deck.length), 120);
    await tap("back");
    assert.ok(await vis("menu"), "the 中文 deck's ‹ returns to the menu");

    // ── every unit's board is fair and four-wide ────────────────────────────
    const all = await pg.evaluate(() => UNITS.map((u, n) => {
      const rows = unitRows(n, 0), rounds = matchRounds(rows, uSeed(n)), dealt = new Set(rounds.flat().map((c) => c[0]));
      const ok = rounds.every((rd) => rd.length === 4 && rd.every((a, i) => rd.every((b, j) => i === j || (a !== b && !clash(a, b)))));
      return ok && rows.every((c) => dealt.has(c[0])) ? "" : "unit " + (n + 1);
    }).filter(Boolean));
    assert.deepEqual(all, [], "every unit's 配对 deals all of its characters, four to a fair board");
    assert.deepEqual(errs, [], "page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 📘 progress: a character is KNOWN once he gets it right on three different days, and the unit page shows where he stands", async () => {
  // The owner wants to see, per unit, which characters Josh knows, which are
  // shaky and which he hasn't met. Every game that can tell right from wrong
  // already reports to the 还要练 pile; the pile's two calls keep the record
  // too, so this drives a REAL game (听一听 on a unit, by real taps) across
  // three calendar days and reads the unit page — never a hand-seeded record.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-03-02T09:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    const tap = (id) => pg.evaluate((x) => document.getElementById(x).click(), id);
    const N = 2;
    const openUnit = async () => {
      await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      await wcStubSpeech(pg);
      await pg.evaluate((n) => document.querySelectorAll("#unitGrid .chip")[n].click(), N);
    };
    const page = () => pg.evaluate(() => ({
      prog: document.getElementById("uprog").textContent,
      tiles: Object.fromEntries([...document.querySelectorAll("#uchars span")].map((t) => [t.textContent, t.className || "new"])),
    }));
    const beat = await pg.evaluate(() => HEAR_BEAT);
    // Answer the first board of the unit's 听一听, right or wrong, then come back
    const answer = async (right) => {
      // always the unit's FIRST character: 听一听 moves on after a right answer
      await pg.evaluate((n) => localStorage.removeItem("wc-hzhear-unit-" + (n + 1) + "-at"), N);
      await tap("uhear");
      const r = await pg.evaluate((ok) => {
        const h = hDeck[hi][0];
        const t = [...document.querySelectorAll("#hchoices .mtile")].find((b) => (b.dataset.word === h) === ok);
        t.click();
        return h;
      }, right);
      await pg.clock.runFor(beat + 100);
      await tap("hback");
      return r;
    };

    // ── a fresh start: nothing practised ───────────────────────────────────
    await openUnit();
    const n0 = await pg.evaluate((n) => unitRows(n, 0).length, N);
    let p = await page();
    assert.equal(p.prog, `✅ 0 known · 0 still learning · ${n0} not practised yet`);
    assert.ok(Object.values(p.tiles).every((c) => c === "new"), "no tile may wear a state before he has practised");

    // ── day 1: right first time — practised, not yet known ──────────────────
    const h = await answer(true);
    p = await page();
    assert.equal(p.tiles[h], "shaky", `one right answer is not KNOWING ${h} — it is still being learned`);
    assert.equal(p.prog, `✅ 0 known · 1 still learning · ${n0 - 1} not practised yet`,
      "coming back from a game must repaint the unit page");
    // the same day again does not count twice
    await answer(true);
    assert.equal(await pg.evaluate((x) => JSON.parse(localStorage.getItem("wc-hz-seen"))[x].d.length, h), 1,
      "two right answers on ONE day are one day");

    // ── days 2 and 3: known ────────────────────────────────────────────────
    for (const day of ["2026-03-03T09:00:00", "2026-03-05T18:00:00"]) {
      await pg.clock.setSystemTime(new Date(day));
      await openUnit();
      await answer(true);
    }
    p = await page();
    assert.equal(p.tiles[h], "known", `right on three different days: ${h} is known`);
    assert.equal(p.prog, `✅ 1 known · 0 still learning · ${n0 - 1} not practised yet`);
    const look = await pg.evaluate((x) => {
      const t = [...document.querySelectorAll("#uchars span")].find((s) => s.textContent === x);
      const a = getComputedStyle(t), b = getComputedStyle(t, "::after");
      return { ring: a.boxShadow, tick: b.content };
    }, h);
    assert.match(look.tick, /✓/, "a known character wears a ✓, so the state is not colour alone");
    assert.notEqual(look.ring, "none", "a known character wears a ring");

    // ── a miss after knowing it: back to still learning, until he gets it again ─
    await answer(false);
    p = await page();
    assert.equal(p.tiles[h], "shaky", "a miss puts it on 还要练, and a character on the pile is not known");
    await pg.clock.setSystemTime(new Date("2026-03-06T09:00:00"));
    await openUnit();
    await answer(true);
    p = await page();
    assert.equal(p.tiles[h], "known", "getting it right again takes it off the pile, and it is known again");

    // ── the record only keeps what it needs, and survives a damaged save ────
    const rec = await pg.evaluate((x) => JSON.parse(localStorage.getItem("wc-hz-seen"))[x], h);
    assert.equal(rec.d.length, 3, "only the last three days are kept");
    assert.equal(rec.m, 1, "a miss is remembered");
    const hostile = await pg.evaluate(() => ["[1,2]", "7", "nonsense",
      JSON.stringify({ 太: { d: ["2026-01-01", "2026-01-01", "x", 4, "2026-01-02"], m: "yes" }, cat: { d: [] }, 月: 3 })]
      .map((v) => { localStorage.setItem("wc-hz-seen", v); return hzSeenRead(); }));
    assert.deepEqual(hostile, [{}, {}, {}, { 太: { d: ["2026-01-01", "2026-01-02"], m: 1 } }],
      "a damaged record reads as the real characters' real days, once each — never a crash");
    assert.deepEqual(errs, [], "page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards: the brush travels, and under reduced motion each stroke simply appears", async () => {
  // Watching it written IS the lesson, so the brush draws each stroke in the
  // direction it goes. Under prefers-reduced-motion it must not travel — each
  // stroke appears in turn, which keeps the ORDER, the one thing this is for.
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion });
    const pg = await ctx.newPage();
    try {
      await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
      await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
      await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
      await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await wcStubSpeech(pg);
      await pg.evaluate(() => { document.getElementById("learnBtn").click(); document.getElementById("lgo").click(); });
      await pg.clock.runFor(400);
      const r = await pg.evaluate(() => {
        const b = document.querySelector("#lview .lbrush");
        const cs = getComputedStyle(b);
        return { n: document.querySelectorAll("#lview .lbrush").length, dur: cs.transitionDuration };
      });
      assert.ok(r.n >= 1, `fixture: no brush stroke was drawn (${reducedMotion})`);
      const secs = parseFloat(r.dur) * (/ms$/.test(r.dur) ? 0.001 : 1);
      if (reducedMotion === "reduce") assert.equal(secs, 0, `under reduced motion the brush must not travel (saw ${r.dur})`);
      else assert.ok(secs > 0.1, `the brush must travel along the stroke (saw ${r.dur})`);
    } finally {
      await ctx.close();
    }
  }
});

test("private mode: the app boots and plays with storage BLOCKED", async () => {
  // NOTHING IN THIS SUITE HAS EVER BLOCKED STORAGE. CLAUDE.md records
  // "storage-BLOCKED Safari (private mode) still boots and plays" as an audit
  // finding, and an audit is a measurement taken once — the standing pairing
  // says a scan proves a call site exists and only driving it proves the call
  // does anything, and here the "call site" is a try/catch nobody drives.
  //
  // Measured clean before this was written, so it is COVERAGE and not a fix:
  // all four of Word Cards' storage touches are already guarded, and so is the
  // launcher's. What it protects against is the NEXT unguarded access, whose
  // failure is silent and total — a throw at boot hands Josh a blank page on a
  // car ride, which is the same class the offline dead-shell test exists for.
  // Word Cards has the most to lose: storage carries his place in the deck,
  // and its own design note says a seeded order is only worth having if you
  // can carry on.
  const BLOCK = () => {
    // `localStorage` is a READ-ONLY accessor on window, so a plain assignment
    // silently does nothing and the real store answers — which reads exactly
    // like a feature that never fired rather than a stub that never installed.
    // (The same trap as window.speechSynthesis, recorded when a Word Cards
    // speech test stubbed nothing and passed.)
    const boom = () => { throw new DOMException("The operation is insecure.", "SecurityError"); };
    Object.defineProperty(window, "localStorage", { get: boom, configurable: true });
  };

  for (const who of ["cards", "launcher"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(BLOCK);
    const pg = await ctx.newPage();
    const errs = [];
    pg.on("pageerror", (e) => errs.push(String(e).split("\n")[0]));
    // …and the CONSOLE too, because main.js deliberately isolates each feature
    // (`try { init(); } catch (e) { console.error("Josh: init failed:", e) }`),
    // so on the launcher a storage throw never reaches `pageerror` at all — it
    // is swallowed and logged, and a message that guessed "a real hang" would
    // point the next reader at the wrong thing.
    const logged = [];
    pg.on("console", (m) => { if (m.type() === "error") logged.push(m.text().split("\n")[0]); });
    try {
      await pg.goto(baseURL + (who === "cards" ? "wordcards.html" : ""), { waitUntil: "load" });

      // SELF-VERIFYING FIXTURE: if the block did not install, every clause
      // below passes against a perfectly ordinary browser and proves nothing.
      const blocked = await pg.evaluate(() => {
        try { localStorage.getItem("x"); return false; } catch (e) { return true; }
      });
      assert.ok(blocked, `${who}: the storage block did not install — the run would be vacuous`);

      // A boot throw kills the page and every wait below then reports a bare
      // "Timeout 5000ms exceeded", which sends the next reader hunting a slow
      // page instead of an unguarded storage access. Name the cause.
      const appear = async (sel, what) => {
        try { await pg.waitForSelector(sel, { state: "visible", timeout: 5000 }); }
        catch (e) {
          const why = errs.length ? `the page threw at boot: ${errs.join(" | ")}`
            : logged.length ? `something swallowed a throw and logged: ${logged.join(" | ")}`
            : "and nothing threw or logged, so look for a hang rather than a storage guard";
          assert.fail(`private mode: ${what} never appeared — ${why}`);
        }
      };

      if (who === "cards") {
        await appear(".chip", "the deck menu");
        await pg.evaluate(() => { document.querySelector("#grid .chip").click(); });
        await pg.locator("#deck").waitFor({ state: "visible" });
        await pg.click("#card");
        await pg.waitForTimeout(400);
        await pg.click("#next");
        await pg.waitForTimeout(150);
        await pg.click("#sound");                      // the one write it makes on purpose
        const r = await pg.evaluate(() => ({
          word: document.getElementById("word").textContent,
          count: document.getElementById("count").textContent,
          sound: document.getElementById("sound").getAttribute("aria-pressed"),
          flipped: document.getElementById("card").classList.contains("flipped"),
        }));
        assert.ok(r.word.length > 0, "private mode: the card is blank");
        assert.match(r.count, /^2 \/ \d+$/, `private mode: Next did not move on (counter "${r.count}")`);
        assert.equal(r.sound, "true", "private mode: the sound toggle did not take");
        assert.equal(r.flipped, false, "private mode: Next must leave the next card word-side up");
      } else {
        await pg.evaluate(() => { location.hash = "#home"; });
        await appear("#screen-home", "Josh's launcher");
        const r = await pg.evaluate(() => ({
          games: (window.JoshGames || []).length,
          tiles: document.querySelectorAll("#screen-home .tile").length,
        }));
        // the dead-shell signature: the page paints and no script ran
        assert.ok(r.games >= 200, `private mode: only ${r.games} games registered`);
        assert.ok(r.tiles >= 8, `private mode: only ${r.tiles} tiles on the launcher`);
      }
      assert.deepEqual(errs, [], `${who}: uncaught page errors in private mode`);
    } finally {
      await ctx.close();
    }
  }
});

test("Word Cards 📚 Stories: a shelf of books he READS — a word says itself, 🗣️ reads along word by word, The End earns a ⭐", async () => {
  // Every claim is about what he experiences: nothing is read TO him until he
  // asks (he reads first), a tapped word is that word, the read-along lights
  // each word as it is said and in order, leaving stops it, and a finished
  // book is remembered on the shelf.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  // A read-only accessor, so defineProperty — and the stub verifies itself.
  const stub = () => pg.evaluate(() => {
    window.__said = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { __stub: true, cancel() {}, getVoices() { return []; }, speak(u) { window.__said.push(u.text); } },
    });
    return !!window.speechSynthesis.__stub;
  });
  const st = () => pg.evaluate(() => ({
    said: window.__said.slice(),
    shelf: !document.getElementById("shelf").classList.contains("hidden"),
    story: !document.getElementById("story").classList.contains("hidden"),
    menu: !document.getElementById("menu").classList.contains("hidden"),
    words: [...document.querySelectorAll("#swords .sw")].map((b) => b.textContent),
    lit: [...document.querySelectorAll("#swords .sw")].findIndex((b) => b.classList.contains("now")),
    count: document.getElementById("scount").textContent,
    prev: document.getElementById("sprev").getAttribute("aria-disabled"),
    next: document.getElementById("snext").getAttribute("aria-label"),
    pic: document.getElementById("spic").textContent,
    sound: document.getElementById("ssound").getAttribute("aria-pressed"),
    done: (() => { try { return JSON.parse(localStorage.getItem("wc-story-done") || "[]"); } catch (e) { return null; } })(),
  }));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed, so nothing below measures anything");
    const books = await pg.evaluate(() => STORIES.map((b) => ({ id: b.id, title: b.title, pages: b.pages.map((p) => p[1]) })));
    assert.equal(await pg.textContent("#storyBtn small"), books.length + " books", "the menu's count must be the books there are");

    // 0. THE SHELF: one big button per book, ≥75px, each named by its title.
    await pg.click("#storyBtn");
    let s = await st();
    assert.ok(s.shelf && !s.menu, "📚 must open the shelf");
    const shelf = await pg.evaluate(() => [...document.querySelectorAll("#books .book")].map((b) => {
      const r = b.getBoundingClientRect();
      return { id: b.dataset.book, w: r.width, h: r.height, label: b.getAttribute("aria-label"), star: !!b.querySelector(".done") };
    }));
    assert.deepEqual(shelf.map((b) => b.id), books.map((b) => b.id), "the shelf must hold every book, in order");
    for (const b of shelf) {
      assert.ok(b.w >= 75 && b.h >= 75, `${b.id}: a book is ${b.w}x${b.h}, under the 75px floor`);
      assert.equal(b.label, books.find((x) => x.id === b.id).title, `${b.id}: a book is named by its title`);
      assert.equal(b.star, false, `${b.id}: a fresh shelf has no ⭐`);
    }

    // 1. OPENING A BOOK READS NOTHING: he reads first. Page 1, ◀ has nowhere to go.
    const pup = books.find((b) => b.id === "pup");
    await pg.click('#books [data-book="pup"]');
    s = await st();
    assert.ok(s.story && !s.shelf, "a book must open the reader");
    assert.equal(s.count, `1 / ${pup.pages.length}`);
    assert.deepEqual(s.words, pup.pages[0].split(/\s+/), "every word of the page must be its own button, in order");
    assert.deepEqual(s.said, [], "opening a book must not read it to him");
    assert.equal(s.sound, "false", "fixture: sound starts off");
    assert.equal(s.prev, "true", "◀ on the first page has nowhere to go");
    await pg.evaluate(() => document.getElementById("sprev").click());
    assert.equal((await st()).count, `1 / ${pup.pages.length}`, "◀ on the first page must not move");

    // 2. A TAPPED WORD SAYS ITSELF — without its full stop — and is lit.
    const last = s.words.length - 1;
    await pg.evaluate((k) => document.querySelectorAll("#swords .sw")[k].click(), last);
    s = await st();
    assert.deepEqual(s.said, [s.words[last].replace(/[^A-Za-z']/g, "")], `a tapped word must say exactly that word (said ${JSON.stringify(s.said)})`);
    assert.equal(s.lit, last, "the tapped word must be lit");
    assert.equal(s.sound, "true", "tapping a word is asking to hear it, so sound turns on");

    // 3. 🗣️ READS ALONG: each word lit as it is said, in order, then none.
    await pg.evaluate(() => {
      window.__said.length = 0;
      window.__lit = [];
      const host = document.getElementById("swords");
      new MutationObserver(() => {
        const k = [...host.children].findIndex((b) => b.classList.contains("now"));
        if (window.__lit[window.__lit.length - 1] !== k) window.__lit.push(k);
      }).observe(host, { attributes: true, subtree: true, attributeFilter: ["class"] });
      document.getElementById("sread").click();
    });
    await pg.waitForFunction((n) => window.__said.length >= n && !document.querySelector("#swords .now"), s.words.length, { timeout: 15000 });
    const along = await pg.evaluate(() => ({ said: window.__said.slice(), lit: window.__lit.slice() }));
    assert.deepEqual(along.said, s.words.map((w) => w.replace(/[^A-Za-z']/g, "")), "the read-along must say every word, in order, once");
    // The tapped word was still lit when 🗣️ began, so the trail may open on -1 (its clear).
    const trail = along.lit.filter((k, n) => !(n === 0 && k === -1));
    assert.deepEqual(trail, [...s.words.keys(), -1], `each word must be lit in turn, then none (lit ${JSON.stringify(along.lit)})`);

    // 4. TURNING THE PAGE MID-READ STOPS IT: nothing more is said or lit.
    await pg.evaluate(() => { window.__said.length = 0; document.getElementById("sread").click(); document.getElementById("snext").click(); });
    const heard = (await st()).said.length;
    await pg.waitForTimeout(1800);
    s = await st();
    assert.equal(s.said.length, heard, `a page turn must stop the read-along (said ${JSON.stringify(s.said)})`);
    assert.equal(s.lit, -1, "a new page starts with no word lit");
    assert.equal(s.count, `2 / ${pup.pages.length}`);
    assert.equal(s.prev, "false", "◀ works from page 2");

    // 5. THE END: one past the last page, 🎉, the book is remembered, ▶ is 📚.
    for (let k = 2; k < pup.pages.length; k += 1) await pg.evaluate(() => document.getElementById("snext").click());
    s = await st();
    assert.equal(s.next, "Next page", "fixture: still on the last page");
    await pg.evaluate(() => document.getElementById("snext").click());
    s = await st();
    assert.deepEqual(s.words, ["The", "End!"], "after the last page comes The End");
    assert.equal(s.pic, "🎉");
    assert.equal(s.next, "Back to the bookshelf", "on The End, ▶ takes him back to the shelf");
    assert.deepEqual(s.done, ["pup"], "finishing a book must remember it");
    await pg.evaluate(() => document.getElementById("snext").click());
    s = await st();
    assert.ok(s.shelf && !s.story, "▶ on The End must go to the shelf");
    const star = await pg.evaluate(() => [...document.querySelectorAll("#books .book")].filter((b) => b.querySelector(".done")).map((b) => [b.dataset.book, b.getAttribute("aria-label")]));
    assert.deepEqual(star, [["pup", pup.title + ", read"]], "only the finished book wears a ⭐, and says so");

    // 6. LEAVING MID-READ is silent, and the ⭐ survives a reload.
    // With sound ON as well: a book that read itself aloud on opening would
    // pass step 1 on a muted page and still read to him here.
    await pg.evaluate(() => { window.__said.length = 0; });
    await pg.click('#books [data-book="fox"]');
    s = await st();
    assert.equal(s.sound, "true", "fixture: sound is on for this open");
    assert.deepEqual(s.said, [], `opening a book with sound on must still not read it to him (said ${JSON.stringify(s.said)})`);
    await pg.evaluate(() => { window.__said.length = 0; document.getElementById("sread").click(); document.getElementById("sback").click(); });
    const left = (await st()).said.length;
    await pg.waitForTimeout(1800);
    s = await st();
    assert.equal(s.said.length, left, "leaving the book must stop the read-along");
    assert.ok(s.shelf, "‹ in a book goes back to the shelf");
    await pg.click("#shback");
    assert.ok((await st()).menu, "‹ on the shelf goes back to the menu");
    await pg.reload({ waitUntil: "load" });
    await pg.click("#storyBtn");
    assert.equal(await pg.locator('#books [data-book="pup"] .done').count(), 1, "the ⭐ must survive a reload");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 🔁 Still learning: a word he misses in 👂 goes on a pile he can practise, and leaves when he finds it first time", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const stub = () => pg.evaluate(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true, value: { __stub: true, cancel() {}, getVoices() { return []; }, speak() {} },
    });
    return !!window.speechSynthesis.__stub;
  });
  const st = () => pg.evaluate(() => ({
    pile: JSON.parse(localStorage.getItem("wc-pile") || "[]"),
    shown: !document.getElementById("pileBtn").classList.contains("hidden"),
    count: document.querySelector("#pileBtn small").textContent,
    word: hDeck[hi] && hDeck[hi][0],
  }));
  const tap = (w) => pg.evaluate((x) => document.querySelector(`#hchoices [data-word="${x}"]`).click(), w);
  const openHear = async () => { await pg.click("#hearBtn"); await pg.waitForSelector("#hear:not(.hidden)"); };
  const back = async () => { await pg.evaluate(() => document.getElementById("hback").click()); await pg.waitForSelector("#menu:not(.hidden)"); };
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed");
    let s = await st();
    assert.equal(s.shown, false, "an empty pile must not show a button");

    // 1. A WRONG FIRST TAP puts the word on the pile — and finding it after a
    //    miss does NOT take it off: he did not know it.
    await openHear();
    s = await st();
    const first = s.word;
    const wrong = (await pg.evaluate(() => [...document.querySelectorAll("#hchoices .mtile")].map((b) => b.dataset.word))).filter((w) => w !== first);
    await tap(wrong[0]);
    assert.deepEqual((await st()).pile, [first], "a wrong first tap must put the word on the pile");
    await tap(wrong[1]);
    assert.deepEqual((await st()).pile, [first], "a second miss must not add it twice");
    await tap(first);
    assert.deepEqual((await st()).pile, [first], "found after a miss, the word stays on the pile");
    await back();
    s = await st();
    assert.equal(s.shown, true, "a pile with a word in it must show its button");
    assert.equal(s.count, "1 word", "the count says how many, in the singular for one");

    // 2. THE PILE IS A DECK of exactly those words.
    await pg.click("#pileBtn");
    await pg.waitForSelector("#deck:not(.hidden)");
    const deckWords = await pg.evaluate(() => deck.map((c) => c[0]));
    assert.deepEqual(deckWords, [first], "the still-learning deck must be the pile, no more and no less");
    await pg.evaluate(() => document.getElementById("back").click());
    await pg.waitForSelector("#menu:not(.hidden)");

    // 3. A FIRST-TIME FIND takes it off, and the empty pile hides its button.
    await pg.evaluate(() => localStorage.setItem("wc-hear-at", "0"));
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed after reload");
    assert.equal((await st()).shown, true, "the pile must survive a reload");
    await openHear();
    assert.equal((await st()).word, first, "fixture: back on the missed word");
    await tap(first);
    s = await st();
    assert.deepEqual(s.pile, [], "found on the first tap, the word must leave the pile");
    await back();
    assert.equal((await st()).shown, false, "an emptied pile must hide its button again");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 🔁 还要练: a character missed in 配对 or written FOR him in 写字 goes on its own pile, and leaves when he gets it alone", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const stub = () => pg.evaluate(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true, value: { __stub: true, cancel() {}, getVoices() { return []; }, speak() {} },
    });
    return !!window.speechSynthesis.__stub;
  });
  const st = () => pg.evaluate(() => ({
    pile: JSON.parse(localStorage.getItem("wc-hzpile") || "[]"),
    english: JSON.parse(localStorage.getItem("wc-pile") || "[]"),
    shown: !document.getElementById("hzPileBtn").classList.contains("hidden"),
    count: document.querySelector("#hzPileBtn small").textContent,
  }));
  const round = () => pg.evaluate(() => [...document.querySelectorAll("#mchars .mtile")].map((b) => b.dataset.ch));
  const tap = (side, ch) => pg.evaluate(([sd, c]) => document.querySelector(`#m${sd} .mtile[data-ch="${c}"]`).click(), [side, ch]);
  const toMenu = async (id) => { await pg.evaluate((x) => document.getElementById(x).click(), id); await pg.waitForSelector("#menu:not(.hidden)"); };
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed");
    assert.equal((await st()).shown, false, "an empty pile must not show a button");

    // Learn the first board, then seed the pile with ONE of its characters so
    // a first-time pair has something to take off.
    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");
    const [a, b, c, d] = await round();
    assert.ok(a && b && c && d, "fixture: a board of four");
    await toMenu("mback");
    await pg.evaluate((x) => { localStorage.setItem("wc-hzpile", JSON.stringify([x])); localStorage.setItem("wc-match-at", "0"); }, d);
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed after reload");
    let s = await st();
    assert.equal(s.shown, true, "a seeded pile must show its button");
    assert.equal(s.count, "1 character", "the count says how many, in the singular for one");
    await pg.click("#matchBtn");
    await pg.waitForSelector("#match:not(.hidden)");
    assert.deepEqual(await round(), [a, b, c, d], "fixture: the same board after the reload");

    // 1. A WRONG GUESS puts the held character on the pile, and pairing it
    //    afterwards does NOT take it off.
    await tap("chars", a); await tap("pics", b);
    assert.deepEqual((await st()).pile, [d, a], "a wrong guess must put the held character on the pile");
    await tap("pics", a);
    assert.deepEqual((await st()).pile, [d, a], "paired after a miss, the character stays on the pile");

    // 2. Missing, switching away and coming back must not count as knowing it.
    await tap("chars", c); await tap("pics", b);
    await tap("chars", b); await tap("chars", c); await tap("pics", c);
    assert.deepEqual((await st()).pile, [d, a, c], "a miss earlier on the board must keep it on, even after switching away");

    // 3. A FIRST-TIME pair takes a character off; a picture held first counts too.
    await tap("pics", d); await tap("chars", d);
    s = await st();
    assert.deepEqual(s.pile, [a, c], "paired with no miss, the character must leave the pile");
    assert.deepEqual(s.english, [], "the Chinese pile must never touch the English one");
    await toMenu("mback");
    s = await st();
    assert.equal(s.count, "2 characters", "the count follows the pile");

    // 4. THE PILE IS A DECK of exactly those characters, shown as Chinese cards.
    await pg.click("#hzPileBtn");
    await pg.waitForSelector("#deck:not(.hidden)");
    const deckChars = await pg.evaluate(() => deck.map((x) => x[0]).sort());
    assert.deepEqual(deckChars, [a, c].sort(), "the still-learning deck must be the pile, no more and no less");
    assert.equal(await pg.evaluate(() => document.getElementById("word").getAttribute("lang")), "zh-CN", "a pile card is a Chinese card");
    await toMenu("back");

    // 5. 写字: a stroke written FOR him (✍) puts the character on the pile and
    //    finishing it does not take it off; writing it all himself does.
    await pg.click("#writeBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    const w = await pg.evaluate(() => wDeck[wi][0]);
    assert.ok(![a, c].includes(w), "fixture: the first writing character is not already on the pile");
    await pg.evaluate(() => document.getElementById("wshow").click());
    assert.ok((await st()).pile.includes(w), "a stroke written for him must put the character on the pile");
    await pg.waitForFunction(() => wStep >= 1);
    await pg.evaluate(() => { const n = STROKES[wDeck[wi][0]].s.length; while (wStep < n) wInk(); });
    assert.ok((await st()).pile.includes(w), "finished after a rescue, the character stays on the pile");
    await pg.evaluate((x) => { wi = wDeck.findIndex((q) => q[0] === x); wGo(0); }, a);
    assert.equal(await pg.evaluate(() => wDeck[wi][0]), a, "fixture: moved to a character on the pile");
    await pg.evaluate(() => { const n = STROKES[wDeck[wi][0]].s.length; while (wStep < n) wInk(); });
    assert.ok(!(await st()).pile.includes(a), "written all by himself, the character must leave the pile");
    await toMenu("wback");

    // 6. Empty it and the button hides again; it survives a reload until then.
    await pg.reload({ waitUntil: "load" });
    assert.equal((await st()).shown, true, "the pile must survive a reload");
    await pg.evaluate(() => localStorage.setItem("wc-hzpile", "[\"not-a-character\"]"));
    await pg.reload({ waitUntil: "load" });
    assert.equal((await st()).shown, false, "an entry that is not one of the 120 must not count");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("📊 Grown-ups: the progress page reads every world's own save, writes nothing, and survives junk", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const read = () => pg.evaluate(() => {
    const sc = document.getElementById("screen-progress");
    return {
      text: sc.innerText,
      rows: [...sc.querySelectorAll(".progress__row")].map((r) => [r.querySelector(".progress__label").textContent, r.querySelector(".progress__num").textContent]),
      // his own games' card, found by its heading: its rows are the categories
      cats: [...(([...sc.querySelectorAll(".progress__card")].find((c) => /^⭐/.test(c.querySelector(".progress__h").textContent)) || sc).querySelectorAll(".progress__row"))]
        .map((r) => [r.querySelector(".progress__label").textContent, r.querySelector(".progress__num").textContent]),
      chips: [...sc.querySelectorAll(".progress__chip")].map((c) => [c.textContent, c.lang || ""]),
    };
  });
  const dump = () => pg.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  try {
    await pg.goto(baseURL + "#home", { waitUntil: "load" });
    // What the registry and each world's own data say the totals are.
    const want = await pg.evaluate(() => {
      const games = window.JoshGames.filter((g) => !g.hl);
      return { josh: games.length, hl: window.JoshGames.length - games.length, scenes: window.HoleData.SCENES.length,
        first: games[0].id, second: games[1].id, scene: window.HoleData.SCENES[0].id, box: window.BoardData.BOXES[0].id };
    });
    await pg.evaluate((w) => {
      localStorage.clear();
      localStorage.setItem("josh-won-" + w.first, "1");
      localStorage.setItem("josh-won-" + w.second, "1");
      localStorage.setItem("wc-pile", JSON.stringify(["cat", "ship", 7, "cat"]));
      localStorage.setItem("wc-hzpile", JSON.stringify(["大"]));
      localStorage.setItem("wc-story-done", JSON.stringify(["fish", "hat", "fish"]));
      localStorage.setItem("josh-gobble-v1", JSON.stringify({ v: 1, done: { [w.scene]: true, "not-a-place": true } }));
      localStorage.setItem("josh-board-v1", JSON.stringify({ v: 1, done: { [w.box]: 3, "not-a-box": 9 } }));
      // When each area was last opened, counted in CALENDAR days, not hours.
      // (Yesterday noon reads "yesterday" at any hour; an hours-based count
      // gets it wrong before noon, so that mutation is caught half the day.)
      const d = new Date(); d.setHours(12, 0, 0, 0);
      localStorage.setItem("josh-last-games", String(Date.now()));
      localStorage.setItem("josh-last-words", String(d.getTime() - 864e5));
      localStorage.setItem("josh-last-gobble", String(d.getTime() - 3 * 864e5));
      localStorage.setItem("josh-last-night", String(Date.now() + 10 * 864e5));   // a clock put back: not trusted
    }, want);
    await pg.reload({ waitUntil: "load" });
    await pg.waitForSelector("#screen-home:not([hidden])");
    const before = await dump();
    const btn = pg.locator("#progress-btn");
    assert.equal(await btn.getAttribute("data-adult"), "1", "a grown-ups control, quiet and exempt from the kid tap audit");
    await btn.click();
    await pg.waitForSelector("#screen-progress:not([hidden])");
    const r = await read();

    // The total reads the registry. Today that IS 200, so a hard-coded 200
    // passes this clause too (measured) — the per-category sum below is what
    // ties every row to the registry, and a 201st game moves both.
    assert.ok(r.text.includes("2 of " + want.josh + " games won"), "the total must be the registry's own count — saw: " + r.text.slice(0, 200));
    // the category rows are the rows of HIS card, found by its heading — a
    // list of other rows to leave out went stale twice (a sixth world's bar,
    // then the Chinese units' rows in the Word Cards card)
    assert.ok(r.cats.length >= 7 && r.cats.length < r.rows.length, `fixture: ${r.cats.length} category rows of ${r.rows.length}`);
    const catSum = r.cats.reduce((n, [, v]) => n + Number(v.split(" / ")[1]), 0);
    assert.equal(catSum, want.josh, "the category rows must add up to every game he has");
    assert.equal(r.cats.reduce((n, [, v]) => n + Number(v.split(" / ")[0]), 0), 2, "the category rows must add up to his two wins");
    assert.deepEqual(r.chips, [["cat", ""], ["ship", ""], ["大", "zh-CN"]], "the piles must be shown once each, junk dropped, Chinese marked as Chinese");
    assert.ok(r.text.includes("Stories read to The End: 2"), "a story finished twice is one story");
    const gob = r.rows.find(([l]) => l.includes("Gobble"));
    assert.deepEqual(gob && gob[1], "1 / " + want.scenes, "only a real place counts, out of every place there is");
    assert.ok(r.text.includes("Game Night: 3 games finished"), "only a real box's games count");
    const sk = r.rows.find(([l]) => l.includes("Seek"));
    assert.deepEqual(sk && sk[1], "0 / " + (await pg.evaluate(() => window.SeekData.PLACES.length)), "Seek & Find's places are counted out of every place");
    const cb = r.rows.find(([l]) => l.includes("Color Book"));
    assert.deepEqual(cb && cb[1], "0 / " + (await pg.evaluate(() => window.ColorData.PAGES.length)), "Color Book's pages are counted out of every page");
    const po = r.rows.find(([l]) => l.includes("Poopa"));
    assert.deepEqual(po && po[1], "0 / " + (await pg.evaluate(() => window.PoopaData.BOOKS.length)), "Poopa's books are counted out of every book");
    const hl = r.rows.find(([l]) => l.includes("华丽"));
    assert.deepEqual(hl && hl[1], "0 / " + want.hl, "her games are counted out of her own total");
    const lasts = await pg.evaluate(() => [...document.querySelectorAll("#screen-progress .progress__last")].map((p) => p.textContent));
    assert.deepEqual(lasts, ["Last played: today", "Last opened: yesterday",
      "🕳️ Gobble Hole last played: 3 days ago", "🎲 Game Night last played: not yet", "🔍 Seek & Find last played: not yet", "🎨 Color Book last played: not yet", "🧩 Puzzles last played: not yet", "Poopa last played: not yet"],
      "each area says when it was last opened, in calendar days, and a time from the future is not trusted");
    // Every bar on a card lines up: the count beside it ("0 / 9", "1 / 66")
    // must not change how long the bar is.
    const bars = await pg.evaluate(() => [...document.querySelectorAll("#screen-progress .progress__card")].map((c) =>
      [...c.querySelectorAll(".progress__track")].map((t) => { const b = t.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; })));
    bars.forEach((card, i) => card.forEach((b) => assert.deepEqual(b, card[0], "card " + i + ": every bar starts and ends in line — saw " + JSON.stringify(card))));
    assert.ok(bars.flat().length >= 9, "the bars were measured");
    assert.deepEqual(await dump(), before, "the page must write nothing");

    // Junk in every save shows smaller numbers, never a broken page.
    await pg.evaluate(() => {
      localStorage.setItem("wc-pile", "{not json");
      localStorage.setItem("wc-hzpile", JSON.stringify({ a: 1 }));
      localStorage.setItem("wc-story-done", "7");
      localStorage.setItem("josh-gobble-v1", "null");
      localStorage.setItem("josh-board-v1", JSON.stringify({ done: { moon: "lots" } }));
    });
    await pg.evaluate(() => { location.hash = "#home"; });
    await pg.waitForSelector("#screen-home:not([hidden])");
    await pg.evaluate(() => { location.hash = "#progress"; });
    await pg.waitForSelector("#screen-progress:not([hidden])");
    const j = await read();
    assert.deepEqual(j.chips, [], "a broken pile shows as empty");
    assert.ok(j.text.includes("No English words") && j.text.includes("No Chinese characters"), "an empty pile says so");
    assert.ok(j.text.includes("Stories read to The End: 0") && j.text.includes("Game Night: 0 games finished"), "junk counts as nothing");
    // Its 🏠 goes home.
    await pg.click("#screen-progress .game__home");
    await pg.waitForSelector("#screen-home:not([hidden])");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 🌞 今天: six characters a day, his still-learning ones first, the same six all day, a fresh set tomorrow", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const open = async () => {
    await pg.click("#hzTodayBtn");
    await pg.waitForSelector("#deck:not(.hidden)");
    const r = await pg.evaluate(() => ({
      deck: deck.map((c) => c[0]), cats: deck.map((c) => c[2]), at: i,
      saved: JSON.parse(localStorage.getItem("wc-hztoday") || "null"), today: hzDayKey(),
    }));
    await pg.evaluate(() => document.getElementById("back").click());
    await pg.waitForSelector("#menu:not(.hidden)");
    return r;
  };
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.equal(await pg.textContent("#hzTodayBtn small"), "6 characters", "the button says how many");

    // 1. Six real, different Chinese cards, saved against today's date.
    let r = await open();
    assert.equal(r.deck.length, 6, "six characters a day");
    assert.equal(new Set(r.deck).size, 6, "no character twice");
    assert.ok(r.cats.every((c) => c === "hanzi"), "every card is one of the 120 Chinese cards");
    assert.deepEqual(r.saved && r.saved.day, r.today, "the set is saved against today's date");
    assert.deepEqual([...r.deck].sort(), [...r.saved.chars].sort(), "the deck is the saved set");

    // 2. His still-learning characters come first: up to three of them.
    const pile = await pg.evaluate(() => HANZI.slice(10, 15).map((c) => c[0]));
    await pg.evaluate((p) => { localStorage.setItem("wc-hzpile", JSON.stringify(p)); localStorage.removeItem("wc-hztoday"); }, pile);
    await pg.reload({ waitUntil: "load" });
    r = await open();
    assert.equal(r.deck.filter((h) => pile.includes(h)).length, 3, "three of today's six must come from his pile of five");
    const pile1 = await pg.evaluate(() => HANZI.slice(20, 21).map((c) => c[0]));
    const one = await pg.evaluate(([p, d]) => hzTodayPick(d, p), [pile1, r.today]);
    assert.equal(one.length, 6, "a pile of one still makes six");
    assert.ok(one.includes(pile1[0]), "a pile of one is always in today's set");

    // 3. FROZEN for the day: the pile changing does not swap a card out.
    const first = r.deck.slice().sort();
    await pg.evaluate(() => localStorage.setItem("wc-hzpile", "[]"));
    await pg.reload({ waitUntil: "load" });
    r = await open();
    assert.deepEqual([...r.deck].sort(), first, "the same six all day, whatever happens to the pile");

    // 4. A NEW DAY is a new set and starts from its first card.
    await pg.evaluate(() => {
      localStorage.setItem("wc-hztoday", JSON.stringify({ day: "2000-01-01", chars: HANZI.slice(0, 6).map((c) => c[0]) }));
      localStorage.setItem("wc-at-hztoday", "3");
    });
    await pg.reload({ waitUntil: "load" });
    r = await open();
    assert.equal(r.saved.day, r.today, "yesterday's set is replaced by today's");
    assert.equal(r.at, 0, "a new day starts at the first card");
    const days = await pg.evaluate(() => ["2026-01-01", "2026-01-02", "2026-01-03"].map((d) => hzTodayPick(d, []).join("")));
    assert.equal(new Set(days).size, 3, "different days give different sets");
    assert.equal(await pg.evaluate(() => hzTodayPick("2026-01-01", []).join("")), days[0], "the same day always gives the same set");

    // 5. A broken save is replaced, not trusted.
    for (const junk of ["{nope", JSON.stringify({ day: "x", chars: 7 }), JSON.stringify({ day: r.today, chars: ["not", "real", "a", "b", "c", "d"] })]) {
      await pg.evaluate((j) => localStorage.setItem("wc-hztoday", j), junk);
      await pg.reload({ waitUntil: "load" });
      const k = await open();
      assert.ok(k.deck.length === 6 && k.cats.every((c) => c === "hanzi"), "junk in the save must give a real set — " + junk);
    }
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 👂 听一听: hear a character, tap it from three — every board fair, misses on the Chinese pile, its own place", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const stub = () => pg.evaluate(() => {
    window.__said = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true, value: { __stub: true, cancel() {}, getVoices() { return []; }, speak(u) { window.__said.push([u.text, u.lang]); } },
    });
    return !!window.speechSynthesis.__stub;
  });
  const st = () => pg.evaluate(() => ({
    word: hDeck[hi] && hDeck[hi][0], cat: hDeck[hi] && hDeck[hi][2],
    tiles: [...document.querySelectorAll("#hchoices .mtile")].map((b) => [b.dataset.word, b.querySelector(".hword").lang]),
    hz: JSON.parse(localStorage.getItem("wc-hzpile") || "[]"), en: JSON.parse(localStorage.getItem("wc-pile") || "[]"),
    at: localStorage.getItem("wc-hzhear-at"), enAt: localStorage.getItem("wc-hear-at"),
    back: document.getElementById("hback").textContent, said: window.__said.slice(),
  }));
  const tap = (w) => pg.evaluate((x) => document.querySelector(`#hchoices [data-word="${x}"]`).click(), w);
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed");

    // 1. EVERY board of the 120 is fair: three different characters, the
    //    right one among them, none sounding like it, none sharing its picture
    //    or a declared pair, none in the sentence the voice reads after it.
    const bad = await pg.evaluate(() => {
      const out = [];
      for (const h of hzChars()){
        const b = hzHearChoices(h), c = hzBy[h];
        const why = [];
        if (b.length !== 3 || new Set(b).size !== 3 || b.indexOf(h) < 0) why.push("not three with the answer");
        for (const o of b) if (o !== h){
          const d = hzBy[o];
          if (!d) why.push(o + " not a card");
          else {
            if (hzSyllable(d[3]) === hzSyllable(c[3])) why.push(o + " sounds like it");
            if (clash(c, d)) why.push(o + " shares its picture or a pair");
            if (c[5].indexOf(o) >= 0) why.push(o + " is in its sentence");
          }
        }
        if (why.length) out.push(h + ": " + why.join(", "));
      }
      return out;
    });
    assert.deepEqual(bad, [], "every 听一听 board must have one fair answer");
    // The rule itself, on pairs that must be refused whether or not a seed
    // ever draws them: the same picture, a declared pair, the same syllable,
    // a character in the answer's own sentence — and a plain stranger allowed.
    const rule = await pg.evaluate(() => {
      const ok = (a, b) => hzHearOk(hzBy[a], hzBy[b]);
      const inSentence = [...hzBy["大"][5]].find((h) => h !== "大" && hzBy[h]);
      return { butterfly: ok("蝴", "蝶"), pair: ok("大", "小"), syllable: ok("下", "夏"),
        sentence: inSentence ? ok("大", inSentence) : "none", stranger: ok("大", "水") };
    });
    assert.deepEqual(rule, { butterfly: false, pair: false, syllable: false, sentence: false, stranger: true },
      "the fair-wrong-answer rule must refuse look-alike, paired, same-sounding and spoken characters");
    const spread = await pg.evaluate(() => hzChars().map((h) => hzHearChoices(h).indexOf(h)));
    assert.equal(new Set(spread).size, 3, "the answer must not always sit in the same place");

    // 2. Opening it: Chinese tiles, its own back label, the character AND its
    //    sentence said in a Chinese voice.
    await pg.click("#hzHearBtn");
    await pg.waitForSelector("#hear:not(.hidden)");
    let s = await st();
    assert.equal(s.cat, "hanzi", "听一听 asks for the Chinese characters");
    assert.ok(s.tiles.length === 3 && s.tiles.every(([, l]) => l === "zh-CN"), "every tile is a Chinese character, marked so");
    assert.ok(s.back.includes("听一听"), "the back button names the Chinese board");
    const first = s.word, c5 = await pg.evaluate((h) => hzBy[h][5], first);
    assert.ok(s.said.some(([t, l]) => l === "zh-CN" && t.indexOf(first) === 0 && t.includes(c5)), "the character and its sentence, in a Chinese voice");

    // 3. A wrong first tap goes on the CHINESE pile, never the English one;
    //    found after a miss it stays; the next character's place is saved.
    const wrong = s.tiles.map(([w]) => w).filter((w) => w !== first);
    await tap(wrong[0]);
    s = await st();
    assert.deepEqual(s.hz, [first], "a miss goes on the Chinese pile");
    assert.deepEqual(s.en, [], "and never on the English one");
    await tap(first);
    s = await st();
    assert.deepEqual(s.hz, [first], "found after a miss, it stays on the pile");
    assert.equal(s.at, "1", "the next character is saved as his place");
    assert.equal(s.enAt, null, "the English board's place is untouched");

    // 4. Back on the menu, the English board is still the English board.
    await pg.evaluate(() => { clearTimeout(hTimer); document.getElementById("hback").click(); });
    await pg.waitForSelector("#menu:not(.hidden)");
    await pg.click("#hearBtn");
    await pg.waitForSelector("#hear:not(.hidden)");
    s = await st();
    assert.notEqual(s.cat, "hanzi", "opening English after Chinese must give the English deck");
    assert.ok(s.back.includes("Hear it"), "and its own back label");
    assert.ok(s.tiles.every(([, l]) => l === ""), "English tiles carry no Chinese lang");
    await pg.evaluate(() => { clearTimeout(hTimer); document.getElementById("hback").click(); });
    await pg.waitForSelector("#menu:not(.hidden)");

    // 5. A first-time find takes it off the pile, and the place survives a reload.
    await pg.evaluate(() => localStorage.setItem("wc-hzhear-at", "0"));
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed after reload");
    await pg.click("#hzHearBtn");
    await pg.waitForSelector("#hear:not(.hidden)");
    assert.equal((await st()).word, first, "fixture: back on the missed character");
    await tap(first);
    assert.deepEqual((await st()).hz, [], "found on the first tap, it leaves the Chinese pile");
    assert.equal(await pg.textContent("#hzHearBtn small"), (await pg.evaluate(() => HANZI.length)) + " characters", "the button says how many");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 📚 读一读: Chinese books he reads word by word, in a Chinese voice, with their own shelf and a ⭐ at 好了", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const stub = () => pg.evaluate(() => {
    window.__said = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true, value: { __stub: true, cancel() {}, getVoices() { return []; }, speak(u) { window.__said.push([u.text, u.lang]); } },
    });
    return !!window.speechSynthesis.__stub;
  });
  const shelf = () => pg.evaluate(() => ({
    ids: [...document.querySelectorAll("#books .book")].map((b) => b.dataset.book),
    stars: [...document.querySelectorAll("#books .book")].filter((b) => b.querySelector(".done")).map((b) => b.dataset.book),
    back: document.getElementById("shback").textContent,
  }));
  const toMenu = async () => { await pg.evaluate(() => document.getElementById("shback").click()); await pg.waitForSelector("#menu:not(.hidden)"); };
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await stub(), "fixture: the speech stub never installed");
    // A fresh save: only the books written in the 120 — each unit's book waits
    // for its lesson characters (hzShelf), so he is never handed one he cannot read.
    const want = await pg.evaluate(() => ({ zh: HZ_STORIES.filter((b) => !b.unit && !b.review).map((b) => b.id), en: STORIES.map((b) => b.id) }));
    assert.ok(want.zh.length >= 8, `fixture: only ${want.zh.length} books in the 120`);
    assert.equal(await pg.textContent("#hzStoryBtn small"), want.zh.length + " books", "the button counts the Chinese books he can read");

    // 1. Its own shelf: the Chinese books only, titles marked Chinese.
    await pg.click("#hzStoryBtn");
    await pg.waitForSelector("#shelf:not(.hidden)");
    let sh = await shelf();
    assert.deepEqual(sh.ids, want.zh, "the 读一读 shelf holds the Chinese books, and only those");
    assert.ok(sh.back.includes("读一读"), "the shelf's back button names it");
    assert.ok(await pg.evaluate(() => [...document.querySelectorAll("#books .book .nm")].every((n) => n.lang === "zh-CN")), "every title is marked Chinese");

    // 2. A page: word tiles marked Chinese; a tap says that word, no stop, in a Chinese voice.
    const id = want.zh[0];
    await pg.evaluate((x) => document.querySelector(`#books [data-book="${x}"]`).click(), id);
    await pg.waitForSelector("#story:not(.hidden)");
    const tiles = await pg.evaluate(() => [...document.querySelectorAll("#swords .sw")].map((w) => [w.textContent, w.lang]));
    assert.ok(tiles.length >= 2 && tiles.every(([, l]) => l === "zh-CN"), "every word tile is marked Chinese");
    await pg.evaluate(() => document.querySelectorAll("#swords .sw")[1].click());
    let said = await pg.evaluate(() => window.__said.slice());
    const last = said[said.length - 1];
    assert.deepEqual(last, [tiles[1][0].replace(/[。！？，]/g, ""), "zh-CN"], "a tapped word is said alone, without its stop, in a Chinese voice");

    // 3. Read to him: every word on the page said in order, all in Chinese.
    await pg.evaluate(() => { window.__said = []; document.getElementById("sread").click(); });
    await pg.waitForFunction((n) => window.__said.length >= n, tiles.length, { timeout: 15000 });
    said = await pg.evaluate(() => window.__said.slice());
    assert.deepEqual(said.map(([t]) => t), tiles.map(([w]) => w.replace(/[。！？，]/g, "")), "the read-along says each word in turn");
    assert.ok(said.every(([, l]) => l === "zh-CN"), "in a Chinese voice");

    // 4. The last page is 好了！, and the book wears a ⭐ on the shelf.
    const pages = await pg.evaluate((x) => HZ_STORIES.find((b) => b.id === x).pages.length, id);
    for (let k = 0; k < pages; k += 1) await pg.evaluate(() => document.getElementById("snext").click());
    assert.equal(await pg.evaluate(() => [...document.querySelectorAll("#swords .sw")].map((w) => w.textContent).join("")), "好了！", "the Chinese end page");
    await pg.evaluate(() => document.getElementById("snext").click());
    await pg.waitForSelector("#shelf:not(.hidden)");
    sh = await shelf();
    assert.deepEqual(sh.stars, [id], "the finished book wears a ⭐");
    await toMenu();

    // 5. The English shelf is still the English shelf, English voice and all.
    await pg.click("#storyBtn");
    await pg.waitForSelector("#shelf:not(.hidden)");
    sh = await shelf();
    assert.deepEqual(sh.ids, want.en, "the Stories shelf holds the English books, and only those");
    assert.ok(sh.back.includes("Stories"), "and its own back label");
    await pg.evaluate((x) => document.querySelector(`#books [data-book="${x}"]`).click(), want.en[0]);
    await pg.waitForSelector("#story:not(.hidden)");
    await pg.evaluate(() => { window.__said = []; document.querySelector("#swords .sw").click(); });
    said = await pg.evaluate(() => window.__said.slice());
    assert.ok(said.length && said[0][1] !== "zh-CN", "an English word is never said in a Chinese voice");
    assert.ok(await pg.evaluate(() => [...document.querySelectorAll("#swords .sw")].every((w) => !w.lang)), "English tiles carry no Chinese lang");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards ✍️ 写今天的字: today's six on the writing pad, easiest first, with their own place", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const st = () => pg.evaluate(() => ({
    deck: wDeck.map((c) => c[0]), strokes: wDeck.map((c) => STROKES[c[0]].s.length), at: wi,
    today: JSON.parse(localStorage.getItem("wc-hztoday") || "null"),
    key: localStorage.getItem("wc-write-today-at"), all: localStorage.getItem("wc-write-at"),
    back: document.getElementById("wback").textContent,
  }));
  const back = async () => { await pg.evaluate(() => document.getElementById("wback").click()); await pg.waitForSelector("#menu:not(.hidden)"); };
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    await pg.click("#hzTodayWriteBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    let s = await st();
    assert.deepEqual([...s.deck].sort(), [...s.today.chars].sort(), "the pad deals exactly today's six");
    assert.ok(s.strokes.every((n, k) => k === 0 || n >= s.strokes[k - 1]), "easiest first, by stroke count");
    assert.ok(s.back.includes("今天"), "the back button names today's set");
    await pg.evaluate(() => wGo(2));
    s = await st();
    assert.equal(s.key, "2", "today's place is saved under its own key");
    assert.equal(s.all, null, "and never moves the 120's place");
    await back();

    // The 120 open on their own deck and place, and a reopened today comes back where he was.
    await pg.click("#writeBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    s = await st();
    assert.equal(s.deck.length, await pg.evaluate(() => HANZI.length), "the full pad is still all of them");
    assert.ok(s.back.includes("Writing"), "with its own back label");
    assert.equal(s.at, 0, "and its own place");
    await back();
    await pg.click("#hzTodayWriteBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    assert.equal((await st()).at, 2, "today's six come back where he stopped");
    await back();

    // A new day: a new six, starting from the first.
    await pg.evaluate(() => localStorage.setItem("wc-hztoday", JSON.stringify({ day: "2000-01-01", chars: HANZI.slice(0, 6).map((c) => c[0]) })));
    await pg.reload({ waitUntil: "load" });
    await pg.click("#hzTodayWriteBtn");
    await pg.waitForSelector("#write:not(.hidden)");
    s = await st();
    assert.equal(s.at, 0, "a new day's six start from the first character");
    assert.equal(await pg.textContent("#hzTodayWriteBtn small"), "6 characters", "the button says how many");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("📊 last played: each area stamps only its own key when it is opened", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const lasts = () => pg.evaluate(() => Object.fromEntries(["games", "words", "gobble", "night", "seek", "color", "jig", "poopa"].map((k) => [k, localStorage.getItem("josh-last-" + k)])));
  const go = async (h, sel) => { await pg.evaluate((x) => { location.hash = x; }, h); await pg.waitForSelector(sel + ":not([hidden])"); };
  try {
    await pg.goto(baseURL + "#home", { waitUntil: "load" });
    await pg.evaluate(() => localStorage.clear());
    await pg.reload({ waitUntil: "load" });
    await go("#home", "#screen-home");
    await go("#progress", "#screen-progress");
    await go("#stickers", "#screen-stickers");
    assert.deepEqual(await lasts(), { games: null, words: null, gobble: null, night: null, seek: null, color: null, jig: null, poopa: null }, "home, progress and the sticker book open no area");
    const id = await pg.evaluate(() => window.JoshGames.find((g) => !g.hl).id);
    await go("#" + id, "#screen-" + id);
    let l = await lasts();
    assert.ok(Number(l.games) > 0 && !l.words && !l.gobble && !l.night, "a game stamps games, and only games");
    await go("#hole-home", "#screen-hole-home");
    l = await lasts();
    assert.ok(Number(l.gobble) > 0 && !l.night, "Gobble Hole stamps gobble");
    await go("#board-home", "#screen-board-home");
    l = await lasts();
    assert.ok(Number(l.night) > 0 && !l.words, "Game Night stamps night");
    await go("#seek-home", "#screen-seek-home");
    l = await lasts();
    assert.ok(Number(l.seek) > 0 && !l.words, "Seek & Find stamps seek");
    await go("#color-home", "#screen-color-home");
    l = await lasts();
    assert.ok(Number(l.color) > 0 && !l.words, "Color Book stamps color");
    await go("#jig-home", "#screen-jig-home");
    l = await lasts();
    assert.ok(Number(l.jig) > 0 && !l.words, "Puzzles stamps jig");
    await go("#poopa-home", "#screen-poopa-home");
    l = await lasts();
    assert.ok(Number(l.poopa) > 0 && !l.words, "Poopa stamps poopa");
    await pg.evaluate(() => { location.hash = "#hl-home"; });
    await pg.waitForSelector("#screen-hl-home:not([hidden])");
    const before = await lasts();
    await pg.evaluate(() => { location.hash = "#" + window.JoshGames.find((g) => g.hl).id; });
    await pg.waitForTimeout(200);
    assert.deepEqual(await lasts(), before, "华丽's games stamp nothing of Josh's");
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    assert.ok(Number((await lasts()).words) > 0, "Word Cards stamps words when it opens");
  } finally {
    await ctx.close();
  }
});

test("🌞 Today: three games for the day — Numbers, Letters and one more — that come back to the set, wear a ✅ when won, and end in a party", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const go = async (h, sel) => { await pg.evaluate((x) => { location.hash = x; }, h); await pg.waitForSelector(sel + ":not([hidden])"); };
  const tiles = () => pg.evaluate(() => [...document.querySelectorAll("#screen-today .today__tile")].map((t) => ({
    id: t.dataset.today, done: t.classList.contains("is-done") && !!t.querySelector(".today__done"), label: t.getAttribute("aria-label"),
  })));
  const party = () => pg.evaluate(() => !document.querySelector("#screen-today .today__party").hidden);
  // Win the game on screen through the test contract, as the every-game harness does.
  const winOn = async (id) => {
    for (let k = 0; k < 800; k += 1) {
      const won = await pg.evaluate((x) => {
        const s = document.getElementById("screen-" + x);
        if (s.dataset.won === "1") return true;
        const t = s.querySelector('[data-correct="1"]') || s.querySelector("[data-toy]");
        if (t) t.click();
        return false;
      }, id);
      if (won) return true;
      await pg.waitForTimeout(20);
    }
    return false;
  };
  try {
    await pg.goto(baseURL, { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    await go("#home", "#screen-home");
    assert.equal(await pg.locator("#screen-home .tile--today").count(), 1, "Josh's home must offer 🌞 Today");
    await pg.evaluate(() => document.querySelector("#screen-home .tile--today").click());
    await pg.waitForSelector("#screen-today:not([hidden])");

    // 1. THREE GAMES, one Numbers, one Letters, one thinking / finding / science.
    let t = await tiles();
    const ids = t.map((x) => x.id);
    assert.equal(ids.length, 3, "today is three games");
    const cats = await pg.evaluate((xs) => xs.map((x) => (window.JoshGames.find((g) => g.id === x) || {}).cat), ids);
    assert.equal(cats[0], "numbers", `the first is a Numbers game (${cats})`);
    assert.equal(cats[1], "letters", `the second is a Letters game (${cats})`);
    // the third shelf list is the picker's own (World joined it, 2026-11-20)
    const others = await pg.evaluate(() => window.JoshLogic.TODAY_OTHERS);
    assert.ok(others.length >= 3 && others.includes("thinking"), `fixture: the third-pick shelves (${others})`);
    assert.ok(others.includes(cats[2]), `the third is one of ${others} (${cats})`);
    assert.deepEqual(t.map((x) => x.done), [false, false, false], "nothing is done at the start of the day");
    assert.equal(await party(), false, "no party before anything is played");
    const stored = await pg.evaluate(() => JSON.parse(localStorage.getItem("josh-today")));
    assert.deepEqual(stored.ids, ids, "the day's three are stored, so they cannot reshuffle");
    assert.deepEqual(stored.ids, await pg.evaluate((d) => {
      const by = {}; for (const g of window.JoshGames) if (!g.hl && g.cat) (by[g.cat] = by[g.cat] || []).push(g.id);
      return window.JoshLogic.todayPicks(d, by, () => false);
    }, stored.day), "the three are the pure picker's for this date");

    // 2. PLAYED FROM THE SET: won, its 🏠 comes back to Today, and it wears a ✅.
    await pg.evaluate((x) => document.querySelector(`#screen-today [data-today="${x}"]`).click(), ids[0]);
    await pg.waitForSelector(`#screen-${ids[0]}:not([hidden])`);
    assert.ok(await winOn(ids[0]), `fixture: ${ids[0]} never reached a win`);
    await pg.evaluate((x) => document.querySelector(`#screen-${x} .game__home`).click(), ids[0]);
    await pg.waitForSelector("#screen-today:not([hidden])");
    t = await tiles();
    assert.deepEqual(t.map((x) => x.done), [true, false, false], "the game he won must wear its ✅");
    assert.ok(t[0].label.endsWith(", done"), `the done tile must say so (${t[0].label})`);

    // 3. THE SAME GAME FROM ITS CATEGORY goes back to the category, not Today.
    await go("#cat-" + cats[0], "#screen-cat-" + cats[0]);
    await pg.evaluate((x) => document.querySelector(`#screen-cat-${x.c} [data-go="${x.id}"]`).click(), { c: cats[0], id: ids[0] });
    await pg.waitForSelector(`#screen-${ids[0]}:not([hidden])`);
    await pg.evaluate((x) => document.querySelector(`#screen-${x} .game__home`).click(), ids[0]);
    await pg.waitForSelector(`#screen-cat-${cats[0]}:not([hidden])`);

    // 4. IT IS REMEMBERED, and the other two finish the set — with a party.
    await pg.reload({ waitUntil: "load" });
    await go("#today", "#screen-today");
    assert.deepEqual((await tiles()).map((x) => x.done), [true, false, false], "the ✅ must survive a reload");
    for (const id of ids.slice(1)) {
      await pg.evaluate((x) => document.querySelector(`#screen-today [data-today="${x}"]`).click(), id);
      await pg.waitForSelector(`#screen-${id}:not([hidden])`);
      assert.ok(await winOn(id), `fixture: ${id} never reached a win`);
      await pg.evaluate((x) => document.querySelector(`#screen-${x} .game__home`).click(), id);
      await pg.waitForSelector("#screen-today:not([hidden])");
    }
    assert.deepEqual((await tiles()).map((x) => x.done), [true, true, true]);
    assert.equal(await party(), true, "all three done must be a party");

    // 4b. LEFT OPEN OVERNIGHT, which is what a phone does: picked up in the morning,
    // it is the new day's three. Put down and picked up the same evening, nothing moves.
    const away = (hours) => pg.evaluate((h) => {
      const D = window.Date, on = (v) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); };
      on(true);
      if (h) { const plus = h * 36e5; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + plus); } static now() { return D.now() + plus; } }; }
      on(false);
      window.Date = D; delete document.hidden;
    }, hours);
    const kept = await pg.evaluate(() => localStorage.getItem("josh-today"));
    await away(0);
    assert.deepEqual((await tiles()).map((x) => x.done), [true, true, true], "the same evening: still done");
    await away(24);
    assert.deepEqual((await tiles()).map((x) => x.done), [false, false, false], "the app was open all night: this morning's three are new");
    assert.equal(await party(), false, "…and yesterday's party is over");
    await pg.evaluate((v) => localStorage.setItem("josh-today", v), kept);

    // 5. A NEW DAY is a new set, with nothing done.
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem("josh-today")); s.day = "2000-01-01"; localStorage.setItem("josh-today", JSON.stringify(s)); });
    await pg.reload({ waitUntil: "load" });
    await go("#today", "#screen-today");
    assert.deepEqual((await tiles()).map((x) => x.done), [false, false, false], "a new day starts with nothing done");
    assert.equal(await party(), false, "a new day has no party yet");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Robot Talk: the blend a correct tap replays never says the NEXT round's word, and leaving mid-blend is silent", async () => {
  // The parked bug: play() sounded a letter every 520ms and said the word 260ms
  // after the last one, reading the CURRENT round at that moment — while a
  // correct tap dealt the next round 900ms in. So the robot announced the next
  // round's answer before he had heard it.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "#robot-talk", { waitUntil: "load" });
    await pg.waitForSelector("#screen-robot-talk:not([hidden])");
    // Record what reaches the audio module, whatever the mute state says.
    await pg.evaluate(() => {
      const A = window.JoshAudio;
      window.__heard = [];
      const say = A.say, play = A.play;
      A.say = function (t) { window.__heard.push(["say", String(t)]); return say.apply(this, arguments); };
      A.play = function (n) { window.__heard.push([n]); return play.apply(this, arguments); };
    });
    const word = () => pg.evaluate(() => [...document.querySelectorAll("#screen-robot-talk .choice")]
      .find((b) => b.dataset.correct === "1").getAttribute("aria-label"));
    const words = await pg.evaluate(() => window.JoshContent.CVC_WORDS.map((w) => w.word));

    for (let round = 0; round < 3; round += 1) {
      const w1 = await word();
      await pg.evaluate(() => { window.__heard.length = 0; document.querySelector('#screen-robot-talk .choice[data-correct="1"]').click(); });
      // the blend (a letter every 520ms, then the word) and the next round
      await pg.waitForTimeout(3200);
      const w2 = await word();
      assert.notEqual(w1, w2, "fixture: the next round must be a different word");
      const said = await pg.evaluate(() => window.__heard.filter((h) => h[0] === "say").map((h) => h[1]));
      // The words the robot says whole are CVC words; letters are one character.
      const whole = said.filter((t) => words.includes(t));
      assert.ok(whole.includes(w1), `the replay must say ${w1} (said ${JSON.stringify(said)})`);
      assert.ok(!said.some((t) => t === w2 || t.includes(" " + w2 + "!")),
        `round ${round + 1}: the robot said the NEXT round's word "${w2}" before he heard it (said ${JSON.stringify(said)})`);
    }

    // Leaving mid-blend: nothing sounds after the screen is gone.
    await pg.evaluate(() => { document.querySelector("#screen-robot-talk .robot__play").click(); });
    await pg.waitForTimeout(150);
    await pg.evaluate(() => { location.hash = "#home"; });
    await pg.waitForSelector("#screen-home:not([hidden])");
    await pg.evaluate(() => { window.__heard.length = 0; });
    await pg.waitForTimeout(2000);
    const after = await pg.evaluate(() => window.__heard.slice());
    assert.deepEqual(after, [], `Robot Talk kept sounding after he left (${JSON.stringify(after)})`);

    // …and ▶ still works when he comes back, even though the blend was cut.
    await pg.evaluate(() => { location.hash = "#robot-talk"; });
    await pg.waitForSelector("#screen-robot-talk:not([hidden])");
    await pg.evaluate(() => { window.__heard.length = 0; document.querySelector("#screen-robot-talk .robot__play").click(); });
    await pg.waitForTimeout(1800);
    const back = await pg.evaluate(() => window.__heard.filter((h) => h[0] === "robot").length);
    assert.ok(back >= 3, `▶ must play the blend again after coming back (${back} beeps)`);
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 📘 读一读 unit books: each unit has a book built on its new characters, on the shelf once he has learned them, and on its unit's page always", async () => {
  // His class reads its own unit; the shelf offers a book only when every
  // character in it is one he has learned (the 120 plus finished 新字 lessons).
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    const info = await pg.evaluate(() => HZ_STORIES.filter((b) => b.unit).map((b) => ({ id: b.id, unit: b.unit,
      need: [...new Set(storyChars(b).filter((h) => XINZI.some((c) => c[0] === h)))] })));
    assert.equal(info.length, 8, "one book per unit");
    const shelfIds = async () => {
      await pg.evaluate(() => { for (const id of ["shelf", "story", "unit"]) document.getElementById(id).classList.add("hidden");
        document.getElementById("menu").classList.remove("hidden"); document.getElementById("hzStoryBtn").click(); });
      await pg.waitForSelector("#shelf:not(.hidden)");
      return pg.evaluate(() => [...document.querySelectorAll("#books .book")].map((b) => b.dataset.book));
    };
    // fresh: no unit book on the shelf
    assert.ok((await shelfIds()).every((x) => !/^zh-u/.test(x)), "a fresh shelf holds no unit book");

    // learn unit 3's book's characters EXCEPT one: still not on the shelf
    const u3 = info.find((b) => b.unit === 3);
    await pg.evaluate((c) => localStorage.setItem("wc-xin-met", JSON.stringify(c)), u3.need.slice(1));
    await pg.reload({ waitUntil: "load" });
    assert.ok(!(await shelfIds()).includes(u3.id), `${u3.id} must wait while ${u3.need[0]} is unlearned`);
    // …and all of them: it joins, and the count follows
    await pg.evaluate((c) => localStorage.setItem("wc-xin-met", JSON.stringify(c)), u3.need);
    await pg.reload({ waitUntil: "load" });
    const ids = await shelfIds();
    assert.ok(ids.includes(u3.id), `${u3.id} joins the shelf once its characters are learned`);
    assert.equal(await pg.textContent("#hzStoryBtn small"), ids.length + " books", "the count follows the shelf");
    // …and finishing a lesson moves the count at once, with no reload
    const u1 = info.find((b) => b.unit === 1);
    await pg.evaluate((c) => xinMeet(c.map((h) => XINZI.find((r) => r[0] === h))), u1.need);
    assert.equal(await pg.textContent("#hzStoryBtn small"), (ids.length + 1) + " books", "a finished lesson puts its unit's book on the shelf at once");
    // A REVIEW book follows the same rule: it waits for every new character
    // in it, from every unit it reviews, and joins the moment they are learned.
    const r4 = await pg.evaluate(() => [...new Set(storyChars(HZ_STORIES.find((b) => b.id === "zh-r4"))
      .filter((h) => XINZI.some((c) => c[0] === h)))]);
    assert.ok(r4.length >= 2, `fixture: zh-r4 reviews only ${r4.length} new characters`);
    assert.ok(!(await shelfIds()).includes("zh-r4"), "a review book waits while its characters are unlearned");
    await pg.evaluate((c) => xinMeet(c.map((h) => XINZI.find((r) => r[0] === h))), r4);
    assert.ok((await shelfIds()).includes("zh-r4"), "a review book joins the shelf once its characters are learned");

    // the unit page opens its own book whatever the lessons say, and ‹ goes back to the unit
    await pg.evaluate(() => { localStorage.clear(); });
    await pg.reload({ waitUntil: "load" });
    await pg.evaluate(() => document.querySelectorAll("#unitGrid .chip")[6].click());
    await pg.waitForSelector("#unit:not(.hidden)");
    assert.match(await pg.textContent("#ubook small"), /^\d+ pages$/);
    await pg.evaluate(() => document.getElementById("ubook").click());
    await pg.waitForSelector("#story:not(.hidden)");
    const first = await pg.evaluate(() => [...document.querySelectorAll("#swords .sw")].map((w) => w.textContent).join(""));
    const u7 = await pg.evaluate(() => HZ_STORIES.find((b) => b.unit === 7).pages[0][1].replace(/\s+/g, ""));
    assert.equal(first, u7, "the unit page opens THAT unit's book");
    assert.ok(await pg.evaluate(() => document.getElementById("unit").classList.contains("hidden")), "the unit page hides under the book");
    await pg.evaluate(() => document.getElementById("sback").click());
    await pg.waitForSelector("#unit:not(.hidden)");
    assert.ok(await pg.evaluate(() => document.getElementById("shelf").classList.contains("hidden")), "‹ goes back to the unit, not to a shelf");
    // and the 读一读 shelf afterwards is the full shelf again, not the one book
    const after = await shelfIds();
    assert.ok(after.length >= 8 && !after.includes("zh-u7"), "the shelf after a unit book is the real shelf");
    // and a book opened from that shelf goes back to the SHELF, not to the unit it last came from
    await pg.evaluate((x) => document.querySelector(`#books [data-book="${x}"]`).click(), after[0]);
    await pg.waitForSelector("#story:not(.hidden)");
    await pg.evaluate(() => document.getElementById("sback").click());
    await pg.waitForSelector("#shelf:not(.hidden)");
    assert.ok(await pg.evaluate(() => document.getElementById("unit").classList.contains("hidden")), "a shelf book never comes back to the unit page");
    assert.deepEqual(errs, [], "page errors");
  } finally {
    await ctx.close();
  }
});

test("Word Cards 📚 Stories: a page's picture is its scene, on his phone: the place fills it, everyone stands where the page puts them, and it is there before he turns to it", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(), errs = [], asked = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  pg.on("request", (r) => { const m = /assets\/toys\/([\w-]+)\./.exec(r.url()); if (m) asked.push(m[1]); });
  const look = () => pg.evaluate(() => {
    const box = document.getElementById("sscene"), st = document.getElementById("sstage"), r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; };
    const img = box.querySelector(".sc__place img"), set = box.querySelector(".sc__set");
    return { on: st.classList.contains("sstage--scene"), place: box.dataset.place, sky: (box.querySelector(".sc__sky") || {}).className || "", what: [...box.querySelectorAll(".sc__it")].map((e) => e.dataset.what),
      moves: [...box.querySelectorAll(".sc__it")].map((e) => getComputedStyle(e).animationName), box: r(box), img: img && r(img), set: set && r(set), emoji: document.getElementById("spic").textContent, bare: getComputedStyle(document.getElementById("spic")).display,
      shown: [...box.querySelectorAll(".cover__new")].map((e) => getComputedStyle(e).backgroundImage !== "none" && e.getBoundingClientRect().width > 4) };
  });
  const arrived = () => pg.waitForFunction(() => { const b = document.getElementById("sscene"); return b.querySelector(".sc__place img") && [...b.querySelectorAll(".cover__new")].every((e) => getComputedStyle(e).backgroundImage !== "none"); }, null, { timeout: 15000 });
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    assert.ok(!asked.some((x) => /^(cast|props|beasts|st-)/.test(x)), "no book's pictures are fetched until he opens one (" + asked.join(" ") + ")");
    await pg.click("#storyBtn"); await pg.click('#books [data-book="chop"]');
    await arrived();
    const EN = await pg.evaluate(() => StoryScenes.EN.chop.map((l) => StoryScenes.parse(l)));
    for (let p = 0; p < EN.length; p += 1) {
      if (p) { await pg.waitForTimeout(400); await pg.click("#snext"); await arrived(); } // (a second tap inside 350ms is the hammer's echo)
      const s = await look(), q = EN[p];
      assert.ok(s.on && s.bare === "none", `page ${p + 1}: the scene, not the old picture`);
      assert.equal(s.place, q.place); assert.deepEqual(s.what, q.items.map((x) => x.what), `page ${p + 1}: everyone is there, back to front`);
      assert.equal(/--(\w+)$/.exec(s.sky) ? /--(\w+)$/.exec(s.sky)[1] : "", q.sky, `page ${p + 1}: its hour or weather`);
      assert.ok(s.img[0] <= s.box[0] + 0.5 && s.img[1] <= s.box[1] + 0.5 && s.img[2] >= s.box[2] - 0.5 && s.img[3] >= s.box[3] - 0.5, `page ${p + 1}: the place reaches every edge (${s.img} in ${s.box})`);
      assert.ok(s.set[0] >= s.box[0] - 0.5 && s.set[2] <= s.box[2] + 0.5 && s.set[1] >= s.box[1] - 0.5 && Math.abs(s.set[3] - s.box[3]) < 1, `page ${p + 1}: the square they stand in fits the picture, at its foot`);
      assert.ok(s.shown.length === s.what.length && s.shown.every(Boolean), `page ${p + 1}: every one of them is painted`);
    }
    // The End is the party it always was
    await pg.waitForTimeout(400); await pg.click("#snext"); let s = await look();
    assert.ok(!s.on && s.emoji === "🎉" && !s.what.length, "The End has its own picture");
    // …and the empty scene lies over nothing: a finger still reaches every button
    assert.deepEqual(await pg.evaluate(() => [...document.querySelectorAll("#story button")].filter((b) => b.getClientRects().length).filter((b) => { const q = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); }).map((b) => b.id || b.textContent)), [], "covered at The End");
    // the page after this one is already on its way
    await pg.evaluate(() => { sToShelf(); });
    await pg.evaluate(() => sOpen("moon")); await arrived();       // page 1 is the garden at night, page 2 is space
    for (let i = 0; i < 50 && !asked.includes("st-space"); i += 1) await pg.waitForTimeout(100);
    assert.ok(asked.includes("st-space") && (await look()).place === "garden", "the next page's place is fetched while he reads this one");
    // Something on the page moves; with less motion asked for, nothing does.
    await pg.evaluate(() => sOpen("pup")); await arrived(); s = await look();
    assert.ok(s.moves.includes("scHop"), "the pup hops");
    await pg.emulateMedia({ reducedMotion: "reduce" }); s = await look();
    assert.ok(s.moves.every((m) => m === "none"), "nothing moves when less motion is asked for: " + s.moves);
    assert.deepEqual(errs, []);
  } finally { await ctx.close(); }
});

test("Word Cards 📚 Stories: where the page thinks everyone's feet are is where they are drawn", async () => {
  // scripts/story-ink.js is worked out from the sheets by a tool. A sheet drawn again and the
  // tool forgotten would float everybody off the ground, so the ink is measured here again.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 } }), pg = await ctx.newPage();
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    const r = await pg.evaluate(async () => {
      const by = {}, bad = []; let n = 0;
      for (const k in StoryInk) (by[StoryInk[k][0]] = by[StoryInk[k][0]] || []).push(k);
      for (const id in by) {
        await new Promise((ok, no) => JoshToys.load(id, (x) => (x ? ok() : no(new Error(id + " never came")))));
        const S = JoshToys.SHEETS[id], c = document.createElement("canvas"); c.width = S.w; c.height = S.h;
        const g = c.getContext("2d", { willReadFrequently: true }), img = JoshToys.picture(id);
        await img.decode();
        for (const k of by[id]) {
          const f = StoryInk[k][1]; g.clearRect(0, 0, S.w, S.h); g.drawImage(img, -(f % S.cols) * S.w, -Math.floor(f / S.cols) * S.h);
          const d = g.getImageData(0, 0, S.w, S.h).data; let l = S.w, t = S.h, rr = 0, b = 0;
          for (let bar = 200; bar >= 60 && !rr; bar -= 140) for (let y = 0; y < S.h; y += 1) for (let x = 0; x < S.w; x += 1) if (d[(y * S.w + x) * 4 + 3] > bar) { if (x < l) l = x; if (x > rr) rr = x; if (y < t) t = y; if (y > b) b = y; }
          const got = [l / S.w, t / S.h, (rr + 1) / S.w, (b + 1) / S.h].map((v) => Math.round(v * 100)); n += 1;
          if (got.some((v, i) => Math.abs(v - StoryInk[k][2 + i]) > 1)) bad.push(k + ": " + got + " but the page says " + StoryInk[k].slice(2));
        }
      }
      return { n, bad };
    });
    assert.ok(r.n >= 250, "fixture: " + r.n + " things measured"); assert.deepEqual(r.bad, [], "run tools/story-ink.py");
  } finally { await ctx.close(); }
});

test("Word Cards 📚 Stories: a picture that never comes leaves the page its old one, and the next page tries again", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), pg = await ctx.newPage(), errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  let shut = true;
  await pg.route(/toys\/cast\.webp/, (r) => (shut ? r.abort() : r.continue()));
  const now = () => pg.evaluate(() => ({ on: document.getElementById("sstage").classList.contains("sstage--scene"), pic: document.getElementById("spic").textContent, size: parseFloat(getComputedStyle(document.getElementById("spic")).fontSize), left: document.querySelectorAll("#sscene *").length }));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.click("#storyBtn"); await pg.click('#books [data-book="chop"]');
    const old = await pg.evaluate(() => STORIES.find((b) => b.id === "chop").pages.map((p) => p[0]));
    await pg.waitForFunction(() => !document.getElementById("sstage").classList.contains("sstage--scene"), null, { timeout: 30000 });
    const s = await now();
    assert.equal(s.pic, old[0], "the picture the page always had"); assert.ok(s.size > 100 && s.left === 0, "big, and nothing half drawn behind it (" + s.size + "px, " + s.left + ")");
    shut = false;
    await pg.click("#snext");
    await pg.waitForFunction(() => document.querySelectorAll("#sscene .sc__it").length && document.querySelector("#sscene .sc__place img"));
    assert.ok((await now()).on, "with the picture there, the page is a scene again");
    assert.deepEqual(errs, []);
  } finally { await ctx.close(); }
});

test("Word Cards 📚 Stories, the letter-team shelf: each book underlines its team exactly where the page's sound splitter makes it one sound", async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.click("#storyBtn");
    const r = await pg.evaluate(() => {
      const out = { books: 0, marked: 0, bad: [], plain: 0, unmarked: [] };
      for (const b of STORIES) {
        sOpen(b.id);
        for (let p = 0; p <= b.pages.length; p += 1) {
          sPage = p; sRender();
          // A team book teaches its team on EVERY page: a page where the
          // splitter makes none of its letters that team (heart, four) is a
          // page that does not teach it, whatever the spelling says.
          if (b.team && p < b.pages.length && !document.querySelector("#swords .steam")) out.unmarked.push(b.id + "/" + p);
          for (const el of document.querySelectorAll("#swords .sw")) {
            const word = el.textContent, core = word.replace(/[^A-Za-z']/g, "");
            const marks = [...el.querySelectorAll(".steam")].map((x) => x.textContent.toLowerCase());
            // What the splitter says this word holds, as the expectation:
            const want = (b.team && p < b.pages.length) ? sounds(core).filter((t) => t.toLowerCase() === b.team).length : 0;
            if (marks.length !== want || marks.some((m) => m !== b.team)) out.bad.push(`${b.id}/${p} "${word}": marked ${JSON.stringify(marks)}, want ${want}`);
            if (el.getAttribute("aria-label") !== core) out.bad.push(`${b.id}/${p} "${word}": label ${el.getAttribute("aria-label")}`);
            out.marked += marks.length;
            if (!b.team) out.plain += el.querySelectorAll(".steam").length;
          }
        }
        if (b.team) out.books += 1;
        sToShelf();
      }
      out.badges = [...document.querySelectorAll("#books .book .bteam")].map((x) => x.textContent);
      out.teams = STORIES.filter((b) => b.team).map((b) => b.team);
      return out;
    });
    assert.ok(r.books >= 6, `only ${r.books} letter-team books`);
    assert.ok(r.marked >= 40, `only ${r.marked} team marks drawn — the marking did nothing`);
    assert.equal(r.plain, 0, "a book with no team must underline nothing");
    assert.deepEqual(r.unmarked, [], "every page of a letter-team book must show its team at least once");
    assert.deepEqual(r.bad, [], "a word's marks disagree with the sound splitter");
    assert.deepEqual(r.badges, r.teams, "each letter-team book's tile shows its team");
    assert.deepEqual(errs, [], "no uncaught page errors");
  } finally {
    await ctx.close();
  }
});

test("Dress Me, This Goes With That and Tidy Up SAY their pictures with the right words", async () => {
  // A voice reads a line exactly as built. Dress Me said "a mittens — perfect
  // for snowing!" and This Goes With That "rabbit eats carrot. monkey eats
  // what?"; each picture now carries the phrase it is spoken as (content.test
  // restates them). Here the games are PLAYED, wrong taps included, and every
  // line they say is read.
  await page.evaluate(() => { const A = window.JoshAudio; window.__SAY0 = A.say; window.__SAID2 = []; A.say = (t, o) => { window.__SAID2.push(String(t)); return window.__SAY0.call(A, t, o); }; });
  try {
    for (const id of ["dress-me", "goes-with", "tidy-up", "weather-clues", "word-glue"]) {
      await openGame(id);
      for (let k = 0; k < 40; k++) {
        const won = await page.evaluate((id) => { const s = document.getElementById("screen-" + id); if (s.dataset.won) return true;
          const wrong = id !== "tidy-up" && s.querySelector(".choice:not([data-correct])"); if (wrong) wrong.click();
          const t = s.querySelector("[data-correct]"); if (t) t.click(); return false; }, id);
        if (won) break;
        await page.waitForTimeout(id === "tidy-up" ? 450 : 1100);
      }
      assert.ok(await page.evaluate((id) => !!document.getElementById("screen-" + id).dataset.won, id), `fixture: ${id} was not won`);
    }
    const said = await page.evaluate(() => window.__SAID2);
    const caps = said.filter((l) => /\s/.test(l) && /^\p{Ll}/u.test(l));
    assert.deepEqual(caps, [], `a spoken sentence starts lowercase — it was built from a bare word: ${caps.join(" | ")}`);
    const bad = said.filter((l) => /\b(a|an) mittens\b|perfect for (raining|sunny|snowing)|\b(rabbit|monkey|fish|bird|acorn|egg) (eats|lives in|grows into)/i.test(l) && !/\b(a|an) (rabbit|monkey|fish|bird|acorn|egg) /i.test(l));
    assert.deepEqual(bad, [], `a picture was said without its phrase: ${bad.join(" | ")}`);
    assert.ok(said.some((l) => /— perfect for the (rain|sun|snow)!/.test(l)), "fixture: Dress Me confirmed a round");
    assert.ok(said.some((l) => / what\?$/.test(l)), "fixture: This Goes With That asked its question");
    assert.deepEqual(said.filter((l) => /made the (umbrella|flying kite|open sunflower)/.test(l)), [], "What Made This? never says weather MADE an umbrella");
    assert.ok(said.some((l) => /^(Snow made the snowman|Wind makes the kite fly|Sunshine makes the sunflower open|Rain! The umbrella keeps us dry)/.test(l)), "fixture: What Made This? confirmed a round");
    assert.ok(said.some((l) => / make \w+!$/.test(l) && / and /.test(l)), "fixture: Two Words Make One joined a word");
    const tidy = said.filter((l) => / goes (in|on) the /.test(l));
    assert.ok(tidy.length >= 4, "fixture: Tidy Up said where things go");
    assert.deepEqual(tidy.filter((l) => !/ goes (in the toy box|on the bookshelf|in the art cup|in the laundry basket)!$/.test(l)), [], "Tidy Up says each home as a phrase (a book goes ON the bookshelf)");
  } finally {
    await page.evaluate(() => { window.JoshAudio.say = window.__SAY0; });
  }
});

test("an app left open picks up a new version when it comes back — on a menu screen, never mid-game", async () => {
  // A home-screen app that iOS keeps in memory is never reloaded (screens are
  // hash changes), so it could run an old version for days. main.js asks which
  // build is current when the app returns after a minute away. Here the page
  // is served as build "aaa" and the server then answers with "bbb".
  // The stamp is the literal __BUILD__ locally and the commit id on the LIVE
  // site (the deploy rewrites it), so the fixture swaps WHICHEVER it finds —
  // swapping only the literal made this test unable to see a newer build when
  // verify-live ran it, and it timed out waiting for a reload that was right
  // not to happen. Service workers are blocked so every fetch goes through
  // the route (a worker can answer index.html itself).
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block" });
  const STAMP = /(\?v=)(__BUILD__|[0-9a-f]{7,40})(?=["&])/g;
  let served = "aaa", checks = 0;
  await rewriteServed(ctx, /index\.html|\/(\?.*)?(#.*)?$/, (body, url) => {
    if (/check=/.test(url)) { checks++; body = body.replace(STAMP, "$1" + served); }
    else body = body.replace(STAMP, "$1aaa");
    assert.ok(/main\.js\?v=(aaa|bbb)"/.test(body), "fixture: the served page carries the swapped build stamp");
    return body;
  });
  const pg = await ctx.newPage();
  const away = () => pg.evaluate(() => {
    const set = (h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); };
    set(true); const now = Date.now; Date.now = () => now() + 120000; set(false); Date.now = now;
  });
  try {
    await pg.goto(baseURL + "#home", { waitUntil: "load" });
    await pg.evaluate(() => { window.__sameDoc = 1; });
    // 1. the same build: nothing happens
    served = "aaa"; await away(); await pg.waitForTimeout(600);
    assert.ok(checks >= 1, "fixture: coming back after a minute asks the server for the current build");
    assert.equal(await pg.evaluate(() => window.__sameDoc), 1, "the same build must not reload");
    // 2. a newer build while he is mid-game: it waits
    await pg.evaluate(() => { location.hash = "#count-feed"; });
    await pg.locator("#screen-count-feed").waitFor({ state: "visible" });
    served = "bbb"; await away(); await pg.waitForTimeout(600);
    assert.equal(await pg.evaluate(() => window.__sameDoc), 1, "a newer build must NOT reload the page in the middle of a game");
    // 3. he goes back to a menu: now it reloads, onto the same screen
    await Promise.all([pg.waitForEvent("load", { timeout: 8000 }), pg.evaluate(() => { location.hash = "#cat-numbers"; })]);
    assert.equal(await pg.evaluate(() => window.__sameDoc), undefined, "landing on a menu screen with a newer build waiting must reload");
    assert.equal(await pg.evaluate(() => location.hash), "#cat-numbers", "the reload keeps him on the screen he chose");
  } finally {
    await ctx.close();
  }
});

test("the owner's new picks play as designed: Story Dice, Hunt at Home and the 🗺️ World", async () => {
  // (The animals' own voices come before the words about them; that is sounds.test.js, "the animal he
  // found answers in its own voice". Here they say nothing, so every line is there at the tap.)
  await page.evaluate(() => { const A = window.JoshAudio; window.__VOICES1 = A.says; A.says = () => 0; window.__SAY1 = A.say; window.__S1 = []; A.say = (t, o) => { window.__S1.push([String(t), (o && o.lang) || ""]); return window.__SAY1.call(A, t, o); }; });
  const said = () => page.evaluate(() => window.__S1.splice(0));
  try {
    // 🎲 Story Dice: The end before a roll is not a story; a roll tells one and
    // hands the toy flag to The end; three stories win; it keeps playing.
    await openGame("story-dice");
    await said();
    const d0 = await page.evaluate(() => { const s = document.getElementById("screen-story-dice"); s.querySelector(".sdice__end").click(); return { won: !!s.dataset.won, toy: [...s.querySelectorAll("[data-toy]")].map((b) => b.className) }; });
    assert.ok(!d0.won && d0.toy.length === 1 && /sdice__roll/.test(d0.toy[0]), "before a roll only Roll carries the toy flag");
    const asleep = () => page.evaluate(() => document.querySelector("#screen-story-dice .sdice__end").getAttribute("aria-disabled"));
    assert.equal(await asleep(), "true", "before a roll The end looks asleep — it can only ask for a roll");
    assert.deepEqual((await said()).map((x) => x[0]), ["Roll the dice first!"], "The end before a roll asks for a roll, it is not a story");
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => document.querySelector("#screen-story-dice .sdice__roll").click());
      const story = (await said()).map((x) => x[0]).find((l) => /^Once upon a time, /.test(l));
      assert.match(story || "", /^Once upon a time, .+ was (at|in|on|under) .+\. Then .+! What happens next\?$/, "a roll tells the story it rolled");
      const faces = await page.evaluate(() => [...document.querySelectorAll("#screen-story-dice .sdice__face")].map((f) => f.textContent.length || f.innerHTML.length));
      assert.ok(faces.every((n) => n > 0), "all three dice show a picture");
      assert.ok(await page.evaluate(() => !!document.querySelector("#screen-story-dice .sdice__end[data-toy]")), "after a roll, The end carries the toy flag");
      assert.ok(await page.evaluate(() => !!document.querySelector("#screen-story-dice .sdice__roll[data-toy]")), "Roll stays a toy after rolling, so a story can always be re-rolled");
      assert.equal(await asleep(), "false", "after a roll The end is awake");
      await page.evaluate(() => document.querySelector("#screen-story-dice .sdice__end").click());
      await page.waitForTimeout(150);
    }
    assert.ok(await page.evaluate(() => !!document.getElementById("screen-story-dice").dataset.won), "three stories earn the sticker");
    await page.evaluate(() => document.querySelector("#screen-story-dice .sdice__roll").click());
    assert.ok((await said()).some((x) => /^Once upon a time/.test(x[0])), "after the win the dice still roll");
    // …and roll AGAIN without telling it: the won board closes whatever is not
    // a toy, and a Roll that lost its flag after rolling went dead right here.
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector("#screen-story-dice .sdice__roll").click());
    assert.ok((await said()).some((x) => /^Once upon a time/.test(x[0])), "after the win a story can be re-rolled, not only rolled once");
    await page.evaluate(() => document.querySelector("#screen-story-dice .sdice__end").click());
    assert.ok((await said()).some((x) => /The end/.test(x[0])), "after the win The end still ends a re-rolled story");

    // 🏠 Treasure Hunt: a double tap is one find; five finds win.
    await openGame("home-hunt");
    await said();
    await page.evaluate(() => { const b = document.querySelector("#screen-home-hunt .hhunt__got"); b.click(); b.click(); });
    assert.equal(await page.evaluate(() => document.querySelector("#screen-home-hunt .hhunt__count").textContent), "⭐", "a doubled tap counts ONE find");
    for (let k = 0; k < 4; k++) { await page.waitForTimeout(850); await page.evaluate(() => document.querySelector("#screen-home-hunt .hhunt__got").click()); }
    assert.ok(await page.evaluate(() => !!document.getElementById("screen-home-hunt").dataset.won), "five finds earn the sticker");
    const hunt = (await said()).map((x) => x[0]);
    // It keeps playing after the sticker, through many reshuffles of its 14
    // finds — and a fresh shuffle never opens on the thing he just found (it
    // used to, about one reshuffle in fourteen). A fake clock skips the 800ms
    // double-tap guard so ~70 reshuffles run in one go.
    const repeats = await page.evaluate(() => {
      const realNow = performance.now.bind(performance);
      let t = realNow() + 1e6;
      performance.now = () => (t += 1000);
      try {
        const b = document.querySelector("#screen-home-hunt .hhunt__got");
        const cap = () => document.querySelector("#screen-home-hunt .game__prompt").textContent;
        let prev = cap(), n = 0, taps = 0;
        for (; taps < 1000; taps++) { b.click(); const c = cap(); if (c === prev) n += 1; prev = c; }
        return { n, taps };
      } finally { performance.now = realNow; }
    });
    assert.equal(repeats.taps, 1000, "fixture: the taps ran");
    assert.equal(repeats.n, 0, "no find is asked for twice in a row, even across a reshuffle (" + repeats.n + " repeats in 1000 finds)");
    assert.ok(hunt.some((l) => /^You found (something|a|an) .+! Find /.test(l)), "each find is named, then the next hunt");
    const praise = hunt.indexOf("Five treasures! You're a super finder!");
    assert.ok(praise >= 0, "the fifth find is praised");
    // the win's praise is not preceded (in its own tap) by the NEXT hunt
    assert.ok(!/^Find /.test(hunt[praise - 1] || ""), `the fifth find is praised before any next hunt (${JSON.stringify(hunt.slice(-3))})`);
    assert.ok(!hunt.slice(praise).some((l) => /^Find /.test(l) || /! Find /.test(l)), "and the next hunt is not said over the win");

    // 🐼 China Trip: the right answer says its fact, then its Chinese word in a Chinese voice.
    await openGame("china-trip");
    await said();
    // a wrong tap names what it was and says it is not from CHINA ("Not here!"
    // was the old line, and "here" is home, not China)
    const cw = await page.evaluate(() => { const b = document.querySelector("#screen-china-trip .choice:not([data-correct])"); const n = b.getAttribute("aria-label"); b.click(); return n; });
    assert.ok((await said()).some((x) => x[0] === cw.charAt(0).toUpperCase() + cw.slice(1) + "? That's not from China!"), `a wrong China Trip tap names it and says it is not from China (${cw})`);
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector("#screen-china-trip [data-correct]").click());
    const cn = await said();
    assert.ok(cn.some((x) => /China|Chinese/.test(x[0]) && x[1] === ""), "the fact is said in English");
    assert.ok(cn.some((x) => /^[一-鿿]+$/.test(x[0]) && x[1] === "zh-CN"), `the Chinese word is said in a zh-CN voice (${JSON.stringify(cn)})`);

    // ✈️ Fly Around the World: a wrong continent wiggles and no plane lands; the right one gets the plane.
    await openGame("world-fly");
    const fly = await page.evaluate(() => {
      const s = document.getElementById("screen-world-fly");
      window.__S1.length = 0;
      const wrong = s.querySelector(".scene__zone:not([data-correct])"); const wrongName = wrong.getAttribute("aria-label"); wrong.click();
      const wrongSaid = window.__S1.map((x) => x[0]);
      const after = s.querySelectorAll(".map__marker").length;
      const right = s.querySelector(".scene__zone[data-correct]"); const name = right.getAttribute("aria-label"); right.click();
      return { after, landed: !!right.querySelector(".map__marker"), name, wrongName, wrongSaid, prompt: s.querySelector(".game__promptText").textContent };
    });
    assert.ok(fly.wrongSaid.includes("That's " + fly.wrongName + ". Fly to " + fly.name + "!"), `a wrong continent is named, then the goal again (${JSON.stringify(fly.wrongSaid)})`);
    assert.equal(fly.after, 0, "a wrong continent lands no plane");
    assert.ok(fly.landed, `the plane lands on ${fly.name}`);

    // 🦒 Animal Safari: the question is an animal; the continents carry no
    // pictures (they would be the answers); a wrong continent is named, the
    // right one says where it lives, then its Chinese name in a Chinese voice.
    // the shuffle is pinned to the data's own order (Math.random → 0.999 makes
    // the Fisher-Yates swap nothing), which puts Africa's three animals side by
    // side — so the no-repeat rule below is exercised on every run, not by luck
    await page.evaluate(() => { window.__RND = Math.random; Math.random = () => 0.999; });
    await openGame("animal-safari");
    await said();
    const saf = await page.evaluate(() => {
      const s = document.getElementById("screen-animal-safari");
      const pins = s.querySelectorAll(".map__pin").length, zones = s.querySelectorAll(".scene__zone").length;
      const icon = s.querySelector(".game__icons").textContent;
      window.__S1.length = 0;
      // a continent that is neither its home nor one it ALSO lives wild on
      const it = window.JoshContent.ANIMAL_SAFARI.find((a) => s.querySelector(".game__promptText").textContent === "Where does " + a.name + " live?");
      const names = Object.fromEntries(window.JoshContent.WORLD_MAP.zones.map((z) => [z.name, z.id]));
      const wrong = [...s.querySelectorAll(".scene__zone:not([data-correct])")].find((b) => !(it.also || []).includes(names[b.getAttribute("aria-label")]));
      const wn = wrong.getAttribute("aria-label"); wrong.click();
      const wrongSaid = window.__S1.map((x) => x[0]); window.__S1.length = 0;
      const right = s.querySelector(".scene__zone[data-correct]"); const rn = right.getAttribute("aria-label"); right.click();
      const home = (right.querySelector(".map__marker") || {}).textContent || "";
      return { pins, zones, icon, wn, rn, home, wrongSaid, rightSaid: window.__S1.slice(), prompt: s.querySelector(".game__promptText").textContent };
    });
    assert.equal(saf.zones, 7, "Animal Safari shows the seven continents");
    assert.equal(saf.pins, 0, "…with no pictures on them (a picture would be the answer)");
    const safAnimal = (await page.evaluate(() => window.JoshContent.ANIMAL_SAFARI)).find((a) => saf.prompt === "Where does " + a.name + " live?");
    assert.ok(safAnimal, `the question names an animal (${saf.prompt})`);
    assert.ok(saf.icon.includes(safAnimal.e), `the icon strip shows the animal, so it plays with the sound off (${saf.icon})`);
    assert.equal(saf.home, safAnimal.e, "the found continent shows the animal that lives there, not an empty green box");
    assert.ok(saf.wrongSaid.includes("That's " + saf.wn + ". Where does " + safAnimal.name + " live?"), `a wrong continent is named (${JSON.stringify(saf.wrongSaid)})`);
    assert.ok(saf.rightSaid.some((x) => x[0] === safAnimal.name.charAt(0).toUpperCase() + safAnimal.name.slice(1) + " lives in " + saf.rn + "!"), `the right one says where it lives (${JSON.stringify(saf.rightSaid)})`);
    assert.ok(saf.rightSaid.some((x) => /^[一-鿿]+$/.test(x[0]) && x[1] === "zh-CN"), `…then the continent's Chinese name in a zh-CN voice (${JSON.stringify(saf.rightSaid)})`);
    // …and never the same continent twice running (the same pin twice is no
    // question): play the rest of the game, reading each round's home.
    const homes = [saf.rn];
    for (let k = 0; k < 5; k++) {
      await page.waitForFunction((n) => { const s = document.getElementById("screen-animal-safari"); const c = s.querySelector(".scene__zone[data-correct]"); return s.dataset.won || (c && !c.classList.contains("scene__zone--found")); }, null, { timeout: 5000 });
      const h = await page.evaluate(() => { const c = document.querySelector("#screen-animal-safari .scene__zone[data-correct]"); if (!c) return null; const n = c.getAttribute("aria-label"); c.click(); return n; });
      if (!h) break;
      homes.push(h);
    }
    assert.equal(homes.length, 6, `fixture: Animal Safari played its six rounds (${homes})`);
    for (let k = 1; k < homes.length; k++) assert.notEqual(homes[k], homes[k - 1], `Animal Safari asked about ${homes[k]} twice running (${homes})`);
    assert.ok(await page.evaluate(() => !!document.getElementById("screen-animal-safari").dataset.won), "six right homes win Animal Safari");
    // A continent the animal ALSO lives wild on is a RIGHT answer — the bison
    // (first, with the shuffle pinned) lives wild in Europe too, so a tap there
    // is no "try again": it is named as true, it is found, and it counts.
    await page.waitForTimeout(400); // past the echo window: a child who looked, then pressed Again
    await page.evaluate(() => document.querySelector("#screen-animal-safari .game__again").click());
    await page.waitForFunction(() => !document.getElementById("screen-animal-safari").dataset.won, null, { timeout: 5000 });
    await said();
    const also = await page.evaluate(() => {
      const s = document.getElementById("screen-animal-safari");
      const prompt = s.querySelector(".game__promptText").textContent;
      const eu = [...s.querySelectorAll(".scene__zone")].find((b) => b.getAttribute("aria-label") === "Europe");
      window.__S1.length = 0; eu.click();
      return { prompt, said: window.__S1.map((x) => x[0]), found: eu.classList.contains("scene__zone--found"),
        wiggle: eu.classList.contains("bump"), flags: s.querySelectorAll("[data-correct]").length };
    });
    assert.equal(also.prompt, "Where does the bison live?", `fixture: the pinned shuffle opens on the bison (${also.prompt})`);
    assert.ok(also.said.includes("Yes! The bison lives in Europe too!"), `a true second home is named as true (${JSON.stringify(also.said)})`);
    assert.ok(!also.said.some((x) => /^That's /.test(x)), `…never as a wrong answer (${JSON.stringify(also.said)})`);
    assert.ok(also.found && !also.wiggle, "the tapped continent is found, not wiggled");
    assert.equal(also.flags, 0, "…and the round is over (no answer left flagged)");
    for (let k = 0; k < 5; k++) {
      await page.waitForFunction(() => { const s = document.getElementById("screen-animal-safari"); const c = s.querySelector(".scene__zone[data-correct]"); return s.dataset.won || (c && !c.classList.contains("scene__zone--found")); }, null, { timeout: 5000 });
      if (!(await page.evaluate(() => { const c = document.querySelector("#screen-animal-safari .scene__zone[data-correct]"); if (!c) return false; c.click(); return true; }))) break;
    }
    assert.ok(await page.evaluate(() => !!document.getElementById("screen-animal-safari").dataset.won), "the also-home counted as one of the six rounds");
    await page.evaluate(() => { Math.random = window.__RND; });

    // 🇺🇸 USA Map and 🧱 China Map: the right place says its name, then its Chinese name.
    for (const id of ["usa-map", "china-map", "wa-map", "world-fly"]) {
      await openGame(id);
      await said();
      const m = await page.evaluate((id) => {
        const s = document.getElementById("screen-" + id); window.__S1.length = 0;
        const right = s.querySelector(".scene__zone[data-correct]"); right.click();
        return { said: window.__S1.slice(), label: right.getAttribute("aria-label") };
      }, id);
      const zh = await page.evaluate(([id, label]) => {
        const g = window.JoshGames.find((x) => x.id === id);
        const z = window.JoshContent[g.map].zones.find((q) => (q.say || q.name) === label);
        return z && z.zh;
      }, [id, m.label]);
      assert.ok(zh, `fixture: ${id}'s ${m.label} has a Chinese name`);
      const at = m.said.findIndex((x) => x[0] === zh && x[1] === "zh-CN");
      assert.ok(at > 0, `${id}: ${m.label} is said, then ${zh} in a zh-CN voice (${JSON.stringify(m.said)})`);
      assert.ok(m.said.slice(0, at).some((x) => x[1] === "" && x[0].includes(m.label)), `${id}: the English name comes first (${JSON.stringify(m.said)})`);
    }

    // 🌍 Where in the World?: a THING big, three FLAGS; a wrong flag says whose flag it is.
    await openGame("where-world");
    await said();
    const ww = await page.evaluate(() => {
      const s = document.getElementById("screen-where-world"), b = s.querySelector(".choice--flag:not([data-correct])");
      const big = s.querySelector(".pick__big").textContent, n = s.querySelectorAll(".choice--flag").length;
      b.click(); return { label: b.getAttribute("aria-label"), big, n, things: s.querySelectorAll(".choice--thing").length };
    });
    assert.equal(ww.n, 3, "Where in the World? offers three flags");
    assert.equal(ww.things, 0, "…and no things");
    assert.ok(!/[\u{1F1E6}-\u{1F1FF}]/u.test(ww.big), `its question is a thing, not a flag (${ww.big})`);
    assert.ok((await said()).some((x) => "That's " + ww.label + "." === x[0]), `a wrong flag is named (${ww.label})`);

    // 🚩 Flag Friends is the other way round: a FLAG big, three THINGS; a wrong thing says where it is from.
    await openGame("flag-friends");
    await said();
    const ff = await page.evaluate(() => {
      const s = document.getElementById("screen-flag-friends"), b = s.querySelector(".choice--thing:not([data-correct])");
      const big = s.querySelector(".pick__big").textContent, n = s.querySelectorAll(".choice--thing").length;
      const c = (window.JoshContent.COUNTRIES || []).find((x) => x.thingName === b.getAttribute("aria-label"));
      b.click(); return { big, n, flags: s.querySelectorAll(".choice--flag").length, label: b.getAttribute("aria-label"), from: c && c.name, plural: !!(c && c.plural) };
    });
    assert.equal(ff.n, 3, "Flag Friends offers three things");
    assert.equal(ff.flags, 0, "…and no flags");
    assert.ok(/[\u{1F1E6}-\u{1F1FF}]/u.test(ff.big), `its question is a flag (${ff.big})`);
    // a plural thing is "Those are the royal guards" (the wrong pick is random, so this
    // test once failed only when it happened to land on the UK)
    assert.ok((await said()).some((x) => (ff.plural ? "Those are " : "That's ") + ff.label + ", from " + ff.from + "." === x[0]), `a wrong thing says where it is from (${ff.label})`);
    // the right answer says the country, then its Chinese name in a Chinese voice
    await page.waitForTimeout(400);
    const big = await page.evaluate(() => { const s = document.getElementById("screen-flag-friends"); const f = s.querySelector(".pick__big").textContent; s.querySelector("[data-correct]").click(); return f; });
    const fc = await page.evaluate((f) => window.JoshContent.COUNTRIES.find((c) => c.flag === f), big);
    const ffs = await said();
    const fat = ffs.findIndex((x) => x[0] === fc.zh && x[1] === "zh-CN");
    assert.ok(fat > 0 && / is known for /.test(ffs[fat - 1][0]), `Flag Friends says ${fc.name} is known for…, then ${fc.zh} in a zh-CN voice (${JSON.stringify(ffs)})`);
  } finally {
    await page.evaluate(() => { window.JoshAudio.say = window.__SAY1; window.JoshAudio.says = window.__VOICES1; if (window.__RND) Math.random = window.__RND; });
  }
});

test("Which Path Leads Home?: the right road is whole, every other one has a river across it, and the picture's road is the line the spider walks", async () => {
  // The first roads were drawn as they came, taller than their picture, so the
  // RIGHT road was cut in the middle too and the question had no answer he could
  // see (2026-12, found by looking at a screenshot; every test of the game passed).
  await openGame("which-path");
  const seen = new Map();
  for (let k = 0; k < 40 && seen.size < 9; k++) {
    const r = await page.evaluate(() => {
      const s = document.getElementById("screen-which-path");
      if (s.dataset.won) s.querySelector(".game__again").click();
      return [...s.querySelectorAll(".wp__path")].map((c) => {
        const card = c.getBoundingClientRect(), pic = c.querySelector(".wp__map > .pic"), b = pic.getBoundingClientRect(), l = c.querySelector(".wp__line").getBoundingClientRect();
        return { d: c.querySelector(".wp__road").getAttribute("d"), right: c.dataset.correct === "1", frame: +pic.dataset.frame, w: b.width,
          inCard: b.top >= card.top - 1 && b.bottom <= card.bottom + 1 && b.left >= card.left - 1 && b.right <= card.right + 1,
          onIt: Math.max(Math.abs(l.left - b.left), Math.abs(l.top - b.top), Math.abs(l.width - b.width), Math.abs(l.height - b.height)) };
      });
    });
    assert.equal(r.length, 3, "three roads");
    assert.equal(r.filter((c) => c.right).length, 1, "one right answer");
    for (const c of r) {
      assert.ok(c.w > 280, `the picture is ${c.w}px wide`);
      assert.ok(c.inCard, "the picture stays inside its card");
      assert.ok(c.onIt < 1.5, `the line she walks lies ${c.onIt}px off the picture`);
      assert.equal(c.frame % 2, c.right ? 0 : 1, c.right ? "the right road has a river across it" : "a wrong road looks whole");
      if (seen.has(c.d)) assert.equal(seen.get(c.d), c.frame >> 1, "one road, one picture");
      seen.set(c.d, c.frame >> 1);
    }
    await page.evaluate(() => { const t = document.querySelector("#screen-which-path [data-correct]"); if (t) t.click(); });
    await page.waitForFunction(() => { const s = document.getElementById("screen-which-path"); return s.dataset.won || s.querySelector("[data-correct]"); });
  }
  assert.equal(seen.size, 9, "all nine roads were looked at");
  assert.equal(new Set(seen.values()).size, 9, "every road has a picture of its own");
  // The pictures themselves: sand under the whole line on an open road, water in the
  // middle of a cut one, and no water on an open one (a petal or two is blue-ish).
  const pics = await page.evaluate(async (roads) => {
    const s = JoshToys.SHEETS.homeway, im = new Image(); im.src = "./assets/toys/homeway.webp"; await im.decode();
    const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d", { willReadFrequently: true });
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path"), k = s.w / JoshLogic.HOME_ROAD.w, out = [];
    for (const [d, i] of roads) for (const cut of [0, 1]) {
      const f = i * 2 + cut; x.clearRect(0, 0, s.w, s.h); x.drawImage(im, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      const at = (px, py) => { const q = x.getImageData(Math.round(px * k), Math.round(py * k), 1, 1).data; return q[2] > q[0] + 30 && q[2] > 150 ? "water" : q[0] > 190 && q[0] >= q[1] && q[0] > q[2] + 25 ? "sand" : "other"; };
      path.setAttribute("d", d); const n = path.getTotalLength(), on = []; for (let u = 0; u <= 60; u++) { const q = path.getPointAtLength((n * u) / 60); on.push([q.x, at(q.x, q.y)]); }
      let wet = 0; for (let px = 4; px < 250; px += 3) for (let py = 4; py < 114; py += 3) if (at(px, py) === "water") wet += 1;
      out.push({ f, cut, sand: on.filter((q) => q[1] === "sand").length / on.length, water: on.filter((q) => q[1] === "water").length, wet });
    }
    return out;
  }, [...seen]);
  assert.equal(pics.length, 18);
  for (const q of pics) {
    if (q.cut) assert.ok(q.water >= 4 && q.wet > 250, `picture ${q.f} should have a river across its road: ${JSON.stringify(q)}`);
    else assert.ok(q.sand >= 0.9 && q.water === 0 && q.wet < 6, `picture ${q.f} should be an open road right under the line: ${JSON.stringify(q)}`);
  }
  // the right road ends with the spider at home
  await openGame("home-hunt"); await openGame("which-path");
  await page.evaluate(() => { const s = document.getElementById("screen-which-path"); if (s.dataset.won) s.querySelector(".game__again").click(); window.JoshFramework.pace = 1; });
  try {
    const walk = await page.evaluate(async () => {
      const c = document.querySelector("#screen-which-path [data-correct]"), w = c.querySelector(".wp__walker"), at = () => parseFloat(w.style.left), a = at();
      const spiders = [...document.querySelectorAll("#screen-which-path .wp__path")].map((p) => { const r = p.querySelector(".wp__walker").getBoundingClientRect(), q = p.getBoundingClientRect(); return r.left >= q.left - 2 && r.right <= q.right && r.width > 24; });
      c.click();
      for (let i = 0; i < 80 && at() < 85.5; i++) await new Promise((ok) => setTimeout(ok, 25));
      await new Promise((ok) => setTimeout(ok, 40));
      return [a, at(), w.querySelector(".pic").dataset.frame, spiders.join()]; // the walk stops the moment its card leaves the page, so home was reached on screen
    });
    assert.ok(walk[0] < 17 && walk[1] >= 84, `the spider walks the whole road before the next one comes (${walk})`);
    assert.deepEqual(walk.slice(2), ["1", "true,true,true"], "she waves when she is home, and one stands at the start of every road");
  } finally { await page.evaluate(() => { window.JoshFramework.pace = 0.03; }); }
});

test("a right answer is SEEN before the next round: the sort bin and Simon's zone light up for a beat", async () => {
  // The sorters (12 games) and Simon Says rebuilt the board in the same tap as
  // the right answer, so the green ring and pop on the answer never painted
  // except on the final win. A round now ends through api.nextRound: the lit
  // answer stays on screen for a beat, closed, then the next question comes.
  for (const [id, sel, hit] of [["hot-cold", ".sort__bin", "sort__bin--hit"], ["body-parts", ".body__zone", "body__zone--hit"]]) {
    await openGame(id);
    const r = await page.evaluate(([id, sel, hit]) => {
      const s = document.getElementById("screen-" + id);
      const b = s.querySelector(sel + "[data-correct]"); b.click();
      return { lit: b.isConnected && b.classList.contains(hit) && b.getClientRects().length > 0, flags: s.querySelectorAll("[data-correct]").length };
    }, [id, sel, hit]);
    assert.ok(r.lit, `${id}: the right answer is still on screen, lit, after the tap`);
    assert.equal(r.flags, 0, `${id}: the answered board is closed (no flag left up) during the beat`);
    await page.waitForFunction(([id, sel]) => !!document.querySelector("#screen-" + id + " " + sel + "[data-correct]"), [id, sel], { timeout: 4000 });
  }
});

test("🗺️ every map place's TRUE spot sits on its OWN drawn region, on real outlines (Seattle by the water, west of the mountains)", async () => {
  // A map game teaches where things ARE, so the picture under each place is
  // part of its truth. The maps are real (Natural Earth outlines projected by
  // tools/map-gen.js) and each place has its true spot (lon, lat); a pin that
  // could not fit there sits beside it with a line to a dot on the spot. At
  // every TRUE spot the TOPMOST drawn region must be the one the place names.
  // Every map game, from the registry (a def that names its `map`).
  const MAPGAMES = await page.evaluate(() => window.JoshGames.filter((g) => g.map).map((g) => [g.id, g.map]));
  assert.ok(MAPGAMES.length >= 8, `fixture: the map games were found (${JSON.stringify(MAPGAMES)})`);
  for (const [id, map] of MAPGAMES) {
    await openGame(id);
    const got = await page.evaluate(([id, map]) => {
      const scene = window.JoshContent[map], shape = window.JoshMaps[map];
      const svg = document.querySelector("#screen-" + id + " .map__art svg");
      const vb = svg.viewBox.baseVal;
      const regions = [...svg.querySelectorAll("[data-region]")];
      const topAt = (x, y) => { const q = svg.createSVGPoint(); q.x = x; q.y = y; const h = regions.filter((r) => r.isPointInFill(q)); return h.length ? h[h.length - 1].dataset.region : null; };
      const out = { paths: svg.querySelectorAll("path[data-region]").length, len: svg.outerHTML.length, places: {} };
      for (const z of scene.zones) {
        const s = shape.spots[z.id], x = vb.width * s[0] / 100, y = vb.height * s[1] / 100;
        // the water nearest the spot (for "by the water"), searched outwards
        let sea = Infinity;
        for (let r = 1; r <= 40 && sea === Infinity; r++) for (let k = 0; k < 24; k++) {
          const a = (2 * Math.PI * k) / 24;
          if (topAt(x + r * Math.cos(a), y + r * Math.sin(a)) === "sea") { sea = r; break; }
        }
        // the pin a child taps: on the page, and the line from it reaches the spot
        const btn = [...document.querySelectorAll("#screen-" + id + " .scene__zone")].find((b) => b.getAttribute("aria-label") === (z.say || z.name));
        out.places[z.id] = { top: topAt(x, y), sea, pinned: !!btn, region: z.region };
      }
      return out;
    }, [id, map]);
    // a real outline, not a blob: many shapes and real detail
    assert.ok(got.paths >= 3 && got.len > 5000, `${id}: the map is drawn from real outlines (${got.paths} shapes, ${got.len} bytes)`);
    for (const [zid, g] of Object.entries(got.places)) {
      assert.ok(g.pinned, `${id}: ${zid} has a pin to tap`);
      assert.equal(g.top, g.region, `${id}: the true spot of "${zid}" lies on "${g.top}", not "${g.region}"`);
    }
    if (id === "wa-map") {
      assert.notEqual(got.places.seattle.top, "cascades", "Seattle is west of the Cascades, not on them");
      assert.ok(got.places.seattle.sea <= 12, `Seattle is "by the water" but ${got.places.seattle.sea} map units from the sea`);
    }
  }
});

test("every shape in C.SHAPES and C.SHAPES_ASYM actually DRAWS — a blank card is no question", async () => {
  // The moon drew nothing (an arc too short for its radius retraced the other
  // one), so Match the Shadow and Which Piece Fits? showed an empty white card,
  // sometimes as the right answer. Each shape is rasterised as its game draws
  // it (a 100x100 viewBox, one fill) and must ink a real share of its box.
  const ink = await page.evaluate(async () => {
    const C = window.JoshContent, out = {};
    for (const s of [...C.SHAPES, ...(C.SHAPES_ASYM || [])]) {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" style="fill:#000">' + s.svg + "</svg>";
      const img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
      const c = document.createElement("canvas"); c.width = 100; c.height = 100;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, 100, 100).data;
      let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 128) n++;
      out[s.name + (C.SHAPES.includes(s) ? "" : " (asym)")] = n / 10000;
    }
    return out;
  });
  assert.ok(Object.keys(ink).length >= 12, `fixture: the shapes were drawn (${Object.keys(ink)})`);
  for (const [name, f] of Object.entries(ink)) assert.ok(f >= 0.12, `the ${name} shape inks only ${(f * 100).toFixed(1)}% of its box — it draws as an empty card`);
});

test("⚖️ Team Balance: the tilted scale never rises into the turn label above it, at any tilt", async () => {
  // The beam tips toward the heavy side, and its RAISED end climbs; at 6° a
  // block a five-block side tipped it 30° and the raised end crossed "Josh's
  // turn — add a block!". Every round's every tilt is walked, largest first.
  // The beam is a picture with empty sky round it, so what is measured is its
  // INK, turned as the beam is turned — and that no end is cut off by the box.
  await openGame("team-balance");
  const ink = await page.evaluate(async () => {
    const T = window.JoshToys, q = T.SHEETS.scale, img = new Image(); img.src = T.srcOf("scale"); await img.decode();
    const c = document.createElement("canvas"); c.width = q.w; c.height = q.h; const x = c.getContext("2d");
    x.drawImage(img, -(1 % q.cols) * q.w, -Math.floor(1 / q.cols) * q.h);
    const d = x.getImageData(0, 0, q.w, q.h).data; let l = q.w, r = 0, t = q.h, b = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 150) { const n = (i - 3) / 4, px = n % q.w, py = Math.floor(n / q.w); l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py); }
    return { l: l / q.w, r: r / q.w, t: t / q.h, b: b / q.h };
  });
  assert.ok(ink.r - ink.l > 0.5 && ink.b - ink.t < 0.5, `fixture: the beam's own ink was found (${JSON.stringify(ink)})`);
  const worst = [];
  for (let r = 0; r < 3; r++) {
    await page.waitForFunction(() => { const s = document.getElementById("screen-team-balance"); return s.dataset.won || s.querySelector(".bal__add[data-correct]"); }, null, { timeout: 5000 });
    if (await page.evaluate(() => !!document.getElementById("screen-team-balance").dataset.won)) break;
    for (let k = 0; k < 8; k++) {
      const m = await page.evaluate((k) => {
        const s = document.getElementById("screen-team-balance"), beam = s.querySelector(".bal__beam"), cs = getComputedStyle(beam);
        const t = s.querySelector(".coop__turn").getBoundingClientRect(), box = s.querySelector(".bal__scale").getBoundingClientRect();
        const add = s.querySelector(".bal__add[data-correct]");
        const m = new DOMMatrix(cs.transform), [ox, oy] = cs.transformOrigin.split(" ").map(parseFloat), W = beam.offsetWidth, H = beam.offsetHeight;
        const ys = [[k.l, k.t], [k.r, k.t], [k.l, k.b], [k.r, k.b]].map(([x, y]) => m.transformPoint(new DOMPoint(x * W - ox, y * H - oy)).y + oy);
        const top = box.top + Math.min(...ys);
        return { gap: top - t.bottom, inside: Math.min(...ys), blocks: s.querySelectorAll(".bal__pan--l .bal__block").length, more: !!add };
      }, ink);
      worst.push(m);
      if (!m.more) break;
      await page.evaluate(() => document.querySelector("#screen-team-balance .bal__add").click());
      await page.waitForTimeout(450);
    }
  }
  assert.ok(worst.some((m) => m.blocks >= 3), `fixture: a round with a heavy side was measured (${JSON.stringify(worst)})`);
  for (const m of worst) assert.ok(m.gap >= 4, `the scale's raised end is ${(-m.gap).toFixed(0)}px into the turn label (${JSON.stringify(m)})`);
  for (const m of worst) assert.ok(m.inside >= 0, `the scale's raised end is cut off (${JSON.stringify(m)})`);
});

test("🐾 Whose Tracks?: every print is big enough to read, and is the print of the animal he is asked for", async () => {
  // Each print was ~30px on a phone, smaller than the answer pictures under
  // it — and the prints ARE the question. They are pressed into real mud now
  // (toys.js "prints"), so the picture itself is measured: how big the dark
  // hollows of each are, on his phone, and that no two animals leave the same.
  await openGame("whose-tracks");
  const seen = {};
  for (let k = 0; k < 40 && Object.keys(seen).length < 6; k++) {
    const m = await page.evaluate(() => {
      const s = document.getElementById("screen-whose-tracks"), c = s.querySelector("[data-correct]"), p = s.querySelector(".tracks__scene > .pic"), T = window.JoshContent.TRACKS;
      return c && { want: T.findIndex((t) => c.textContent.trim() === t.animal), frame: +p.dataset.frame, w: p.getBoundingClientRect().width };
    });
    if (m) { assert.equal(m.frame, m.want, "the prints belong to the right answer"); assert.ok(m.w > 280, "the path is " + m.w + "px wide"); seen[m.frame] = m.w; }
    await page.evaluate(() => { const s = document.getElementById("screen-whose-tracks"); if (s.dataset.won) s.querySelector(".game__again").click(); else { const c = s.querySelector("[data-correct]"); if (c) c.click(); } });
    await page.waitForFunction(() => { const s = document.getElementById("screen-whose-tracks"); return s.dataset.won || s.querySelector("[data-correct]"); });
  }
  assert.equal(Object.keys(seen).length, 6, "every animal's prints were looked at");
  const marks = await page.evaluate(async () => {
    const s = JoshToys.SHEETS.prints, im = new Image(); im.src = "./assets/toys/prints.webp"; await im.decode();
    const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; const x = c.getContext("2d", { willReadFrequently: true }), out = [];
    for (let f = 0; f < s.n; f++) {
      x.clearRect(0, 0, s.w, s.h); x.drawImage(im, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      const d = x.getImageData(0, 0, s.w, s.h).data, dark = (i) => d[i] < 185 && d[i] > d[i + 1] + 15 && d[i + 1] > d[i + 2]; // the wet bottom of a print: brown, and darker than the path
      const thirds = [0, 1, 2].map((t) => { let a = 1e9, b = -1, l = 1e9, r = -1, n = 0; for (let py = 24; py < s.h - 24; py += 2) for (let px = Math.round((t * s.w) / 3); px < ((t + 1) * s.w) / 3; px += 2) if (dark((py * s.w + px) * 4)) { n += 1; a = Math.min(a, py); b = Math.max(b, py); l = Math.min(l, px); r = Math.max(r, px); } return { n, w: r - l, h: b - a }; });
      const key = []; for (let gy = 0; gy < 12; gy++) for (let gx = 0; gx < 30; gx++) { let n = 0; for (let q = 0; q < 16; q++) if (dark((Math.floor(((gy + (q >> 2) / 4) * s.h) / 12) * s.w + Math.floor(((gx + (q & 3) / 4) * s.w) / 30)) * 4)) n += 1; key.push(n > 6 ? 1 : 0); }
      out.push({ thirds, key });
    }
    return out;
  });
  const scale = Math.min(...Object.values(seen)) / 720;
  marks.forEach((m, f) => m.thirds.forEach((t, i) => assert.ok(t.n > 250 && Math.max(t.w, t.h) * scale >= 44, `picture ${f}, print ${i + 1}: ${Math.round(Math.max(t.w, t.h) * scale)}px of ${t.n} dark dots — too small to read`)));
  marks.forEach((a, f) => marks.slice(f + 1).forEach((b, g) => { const n = a.key.filter((v, i) => v !== b.key[i]).length; assert.ok(n >= 22, `pictures ${f} and ${f + 1 + g} look alike (${n})`); }));
});

test("a card that was tapped rightly LOOKS it: in every game, while the round goes on, it is not the same card as before", async () => {
  // Grandma's 先后顺序, 找福字, 脸谱找对 and 泡茶 marked nothing: the four rules for it
  // lost to `.game--hl .choice`, so with the sound off a right tap did nothing she
  // could see. Every game is played from the registry; the card is read before and
  // after its tap, with everything on it.
  const OK = {                                     // the answer is somewhere else on the page
    "world-hello": "the friend says hello above", "team-song": "the note is played", "set-clock": "the hand moves on the clock", "plant-care": "the plant drinks, and grows", "hl-menu": "the button that hides the menu",
  }, same = {};
  let read = 0;
  const look = async (part, parts) => {
    const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" }), p = await ctx.newPage();
    try {
      await p.goto(baseURL, { waitUntil: "load" });
      const ids = (await p.evaluate(() => window.JoshGames.map((g) => g.id))).filter((_, i) => i % parts === part);
      for (const id of ids) {
        const v = await p.evaluate(async (id) => {
          const wait = (n) => new Promise((ok) => setTimeout(ok, n)), s = document.getElementById("screen-" + id);
          const PROP = ["backgroundImage", "backgroundColor", "color", "borderTopColor", "borderTopWidth", "boxShadow", "opacity", "transform", "outlineStyle", "visibility", "display", "filter", "content"];
          const one = (e, ps) => { const c = getComputedStyle(e, ps); return PROP.map((q) => c[q]).join(); };
          const snap = (e) => [e, ...e.querySelectorAll("*")].slice(0, 30).map((x) => one(x) + one(x, "::after") + one(x, "::before") + (x.dataset.frame || "") + (x.children.length ? "" : x.textContent) + (x.getAttribute("d") || "")).join("|");
          window.JoshFramework.pace = 0.03;
          location.hash = "#" + id; await wait(20); s.__start(); await wait(20);
          let n = 0, bad = 0;
          for (let k = 0; k < 14 && !s.dataset.won; k++) {
            const e = s.querySelector("[data-correct]"); if (!e) { await wait(30); continue; }
            e.style.transition = "none"; const was = snap(e); e.click(); await wait(12);
            if (!e.isConnected || !e.getClientRects().length || e.dataset.correct || !s.querySelector("[data-correct]")) continue; // a new round, or the same one again
            n += 1; if (snap(e) === was) bad += 1;
          }
          return [n, bad];
        }, id);
        read += v[0]; if (v[1]) same[id] = v[1] + " of " + v[0];
      }
    } finally { await ctx.close(); }
  };
  await Promise.all([0, 1, 2].map((k) => look(k, 3)));
  assert.ok(read > 250, "fixture: " + read + " cards read");
  assert.deepEqual(Object.keys(same).filter((id) => !OK[id]), [], "tapped rightly, and not a thing changed on it: " + JSON.stringify(same));
});

test("a right answer is never followed by the SAME question — every game that draws one, from the registry", async () => {
  // Read & Zap asked "pig", he tapped the pig, and it asked "pig" again: to a
  // four-year-old his right answer did nothing. A probe over all of Josh's
  // games found 20 that drew each question with no memory of the last (the
  // sorters, Read & Zap, Sight Word, Rescue, Word Family, First Sound…). They
  // draw through api.fresh(make, key) now, which logs each round's question
  // key on the screen. Every game whose screen keeps that log is played for
  // ten rounds or more (Again after a win), on a fast clock, and no two
  // rounds running may share a key.
  const logs = {}, starts = {};
  const play = async (part, parts) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }), p = await ctx.newPage(); // (a clock belongs to a whole context)
    try {
    await p.clock.install();
    await p.goto(baseURL, { waitUntil: "load" });
    const ids = (await p.evaluate(() => window.JoshGames.map((g) => g.id))).filter((_, i) => i % parts === part);
    for (const id of ids) {
      await p.evaluate((h) => { location.hash = h; }, "#" + id);
      await p.clock.runFor(200);
      if (!(await p.evaluate((id) => !!document.getElementById("screen-" + id).__freshLog, id))) continue;
      for (let k = 0; k < 220; k++) { // (one question of Letter Maker is a whole word: a dozen taps)
        const n = await p.evaluate((id) => {
          const s = document.getElementById("screen-" + id);
          if (s.__freshLog.length >= 11) return -1;
          if (s.dataset.won) s.querySelector(".game__again").click();
          else { const b = s.querySelector("[data-correct]"); if (b) b.click(); }
          return s.__freshLog.length;
        }, id);
        if (n < 0) break;
        await p.clock.runFor(2500);
      }
      logs[id] = await p.evaluate((id) => document.getElementById("screen-" + id).__freshLog.slice(), id);
      starts[id] = await p.evaluate((id) => (document.getElementById("screen-" + id).__freshStarts || [0]).slice(), id);
      await p.evaluate(() => { location.hash = "#home"; });
      await p.clock.runFor(100);
    }
    } finally { await ctx.close(); }
  };
  {
    await Promise.all([0, 1, 2].map((k) => play(k, 3)));
    const n = Object.keys(logs).length;
    assert.ok(n >= 95, `fixture: the games that draw a fresh question were found and played (${n}: ${Object.keys(logs)})`);
    for (const [id, log] of Object.entries(logs)) {
      assert.ok(log.length >= 8, `fixture: ${id} was played for only ${log.length} rounds`);
      assert.ok(log.every((q) => !/undefined|NaN|\[object/.test(String(q))), `${id}'s questions have no name of their own: ${log[0]}`);
      for (let k = 1; k < log.length; k++) assert.notEqual(log[k], log[k - 1], `${id} asked "${log[k]}" twice running (${log.join(", ")})`);
    }
    // …and in one game a question only comes back once he has had all the others:
    // a key that repeats while a NEW one still turns up later was asked too soon
    let games = 0;
    for (const [id, log] of Object.entries(logs)) {
      starts[id].forEach((from, i) => {
        const one = log.slice(from, starts[id][i + 1]);
        if (one.length < 3) return;
        games += 1;
        const back = one.findIndex((q, k) => one.indexOf(q) < k), later = one.slice(back + 1).filter((q, k) => back >= 0 && one.indexOf(q) === back + 1 + k);
        assert.deepEqual(back < 0 ? [] : later, [], `${id} asked "${one[back]}" again while it still had others (${one.join(", ")})`);
      });
    }
    assert.ok(games >= 95, "fixture: whole games were read (" + games + ")");
  }
});

test("a wrong tap's shake never MOVES the button — in every game, with motion and with reduced motion", async () => {
  // Measured 2026-11-22: 22 games (every map, the trace games, Simon Says,
  // Shape Spy, Hide & Seek) centre a button on its spot with
  // transform: translate(-50%, -50%), and the shared bump keyframe REPLACED
  // that transform, so a wrong tap threw the pin half its own size down and
  // right — and under reduced motion `.bump { transform: none !important }`
  // left it there, on the wrong place of the map. The cues now compose onto
  // --center. Derived from the registry, so a new game is checked too.
  // A FRESH context per setting, as a device has: switching the media query
  // on a page that has already played a mode left the old state behind, and
  // the reduced-motion half then could not fail (measured: a mutation of the
  // reduced-motion rule stayed green).
  const moved = [];
  let measured = 0, centred = 0;
  for (const motion of ["no-preference", "reduce"]) {
    const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: motion });
    const pg = await ctx.newPage();
    try {
      await pg.goto(baseURL + "#home");
      const ids = await pg.evaluate(() => window.JoshGames.map((g) => g.id));
      for (const id of ids) {
        await pg.goto(baseURL + "#home"); await pg.goto(baseURL + "#" + id);
        await pg.waitForSelector("#screen-" + id + ":not([hidden])", { timeout: 5000 }).catch(() => {});
        const r = await pg.evaluate(() => {
          const s = document.querySelector(".screen.game:not([hidden])"); if (!s) return null;
          const b = [...s.querySelectorAll(".game__stage button")].find((x) => !x.dataset.correct && !x.dataset.toy && !x.disabled && x.getClientRects().length && !x.closest("[data-correct]"));
          if (!b) return null;
          const c = getComputedStyle(b).getPropertyValue("--center").trim() !== "";
          const a = b.getBoundingClientRect();
          b.click();
          // seek the shake to its far left (25%), where a replaced transform shows most
          for (const an of b.getAnimations()) { an.pause(); an.currentTime = (an.effect.getComputedTiming().duration || 0) * 0.25; }
          const z = b.getBoundingClientRect();
          // only a "try again" shake is judged: a tap that does something on
          // purpose (Mix It!'s pot tips to pour) is meant to move
          if (!b.classList.contains("bump")) return null;
          return { cls: b.className, c, dx: z.left - a.left, dy: z.top - a.top };
        });
        if (!r) continue;
        measured++; if (r.c) centred++;
        // the shake is 8px side to side; a lost centring is half the button (38-48px)
        if (Math.abs(r.dy) > 1 || Math.abs(r.dx) > (motion === "reduce" ? 1 : 9)) moved.push(`${motion} ${id} [${r.cls}] moved ${r.dx.toFixed(0)},${r.dy.toFixed(0)}px`);
      }
    } finally { await ctx.close(); }
  }
  assert.deepEqual(moved, [], "a wrong tap moved the button off its spot:\n" + moved.join("\n"));
  assert.ok(measured >= 300, `fixture: wrong taps measured in both motion settings (saw ${measured})`);
  assert.ok(centred >= 34, `fixture: transform-centred buttons were among them (saw ${centred})`);
});

test("Word Cards: 句子 — EVERY sentence on a full shelf can be built, in order, and the board walks round to the first again", async () => {
  // The screen test above builds one sentence; this builds all of them, the
  // way the harness plays every game: tap the one tile flagged data-correct,
  // and check after each tap that the flag was the word the sentence needed,
  // the blank it filled is the right one, and the built line reads as the
  // sentence. A full shelf (every 新字 lesson done) puts every book's
  // sentences in the pool. Then a REAL double tap — a four-year-old's — on a
  // wrong tile must count as one miss, not two.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); localStorage.setItem("wc-xin-met", JSON.stringify(XINZI.map((x) => x[0]))); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    const full = await pg.evaluate(() => ({ shelf: hzShelf().length, all: HZ_STORIES.length,
      n: sentPool(hzShelf()).length, every: sentPool(HZ_STORIES).length }));
    assert.equal(full.shelf, full.all, "fixture: with every lesson done, every 读一读 book must be on his shelf");
    assert.equal(full.n, full.every, "a full shelf must offer every sentence the books can make");
    assert.ok(full.n >= 55, `only ${full.n} sentences — the pool shrank`);
    await pg.evaluate(() => document.getElementById("sentBtn").click());

    const step = () => pg.evaluate(() => {
      const st = jCur(), want = st.words[jNext];
      const flagged = [...document.querySelectorAll("#jtiles .jtile[data-correct]")];
      const out = { ji, n: flagged.length, word: flagged[0] && flagged[0].dataset.w, want, at: jNext };
      if (flagged[0]) flagged[0].click();
      out.placed = [...document.querySelectorAll("#jline .jslot.in")].map((x) => x.textContent);
      out.built = document.getElementById("jstage").classList.contains("done");
      out.line = document.getElementById("jline").textContent;
      return out;
    });
    const texts = new Set();
    const bad = [];
    for (let k = 0; k < full.n; k++) {
      const cur = await pg.evaluate(() => ({ ji, st: jCur(), count: document.getElementById("jcount").textContent,
        tiles: [...document.querySelectorAll("#jtiles .jtile")].map((b) => b.dataset.w),
        said: window.__said.splice(0) }));
      assert.equal(cur.ji, k, `after sentence ${k} the board must be on the next one`);
      assert.equal(cur.count, `${k + 1} / ${full.n}`);
      texts.add(cur.st.text);
      if (JSON.stringify(cur.tiles.slice().sort()) !== JSON.stringify(cur.st.words.slice().sort())) bad.push(`${cur.st.text}: tiles ${cur.tiles}`);
      if (!cur.said.some((x) => x.text === cur.st.text && x.lang === "zh-CN")) bad.push(`${cur.st.text}: not said in Chinese when shown`);
      for (let w = 0; w < cur.st.words.length; w++) {
        const s = await step();
        if (s.n !== 1) { bad.push(`${cur.st.text}: ${s.n} tiles flagged at word ${w + 1}`); break; }
        if (s.word !== s.want || s.at !== w) bad.push(`${cur.st.text}: flagged ${s.word} where ${s.want} was needed`);
        if (JSON.stringify(s.placed) !== JSON.stringify(cur.st.words.slice(0, w + 1).map((x, i, a) => i === a.length - 1 && w === cur.st.words.length - 1 ? x + cur.st.end : x)))
          bad.push(`${cur.st.text}: after word ${w + 1} the line reads ${s.placed.join("|")}`);
        if (s.built !== (w === cur.st.words.length - 1)) bad.push(`${cur.st.text}: built=${s.built} after word ${w + 1}`);
        if (w === cur.st.words.length - 1 && s.line !== cur.st.text + cur.st.end) bad.push(`${cur.st.text}: built line reads "${s.line}"`);
      }
      await pg.clock.runFor(1600);
    }
    assert.deepEqual(bad, [], "a sentence could not be built cleanly by following its flag");
    assert.equal(texts.size, full.n, "the walk must meet every sentence once");
    assert.deepEqual(await pg.evaluate(() => { const up = finUp(); document.getElementById("finagain").click(); return [up, ji]; }), [true, 0], "after the last sentence there is a party, and Again comes round to the first");

    // ── the same word twice: no shipped sentence has one yet (measured: 0 of
    // the pool), so the "either tile" rule is proven on an injected sentence a
    // future book could write. Exactly one tile is flagged, and the OTHER copy
    // of the needed word counts too — refusing it would mark a right answer
    // wrong.
    const dup = await pg.evaluate(() => {
      const keep = jPool;
      jPool = [{ book: "t", pic: "🐱", words: ["小猫", "看", "小猫"], end: "。", text: "小猫看小猫" }]; ji = 0; jRender();
      const flags = () => document.querySelectorAll("#jtiles .jtile[data-correct]").length;
      const out = { flags0: flags() };
      const cats = [...document.querySelectorAll("#jtiles .jtile")].filter((b) => b.dataset.w === "小猫");
      const other = cats.find((b) => !b.dataset.correct);
      other.click();
      out.after1 = jNext; out.flags1 = flags();
      document.querySelector("#jtiles .jtile[data-correct]").click();
      document.querySelector("#jtiles .jtile[data-correct]").click();
      out.line = document.getElementById("jline").textContent;
      out.built = document.getElementById("jstage").classList.contains("done");
      clearTimeout(jTimer); jPool = keep; ji = 0; jRender();
      return out;
    });
    assert.equal(dup.flags0, 1, "a sentence with a word twice must flag exactly ONE tile");
    assert.equal(dup.after1, 1, "the unflagged copy of the needed word must count — it is the same word");
    assert.equal(dup.flags1, 1, "after one copy is used, exactly one tile must be flagged again");
    assert.ok(dup.built && dup.line === "小猫看小猫。", `the repeated-word sentence must build: "${dup.line}"`);

    // ── a real double tap on a wrong tile is ONE miss ─────────────────────
    const box = await pg.evaluate(() => {
      const b = [...document.querySelectorAll("#jtiles .jtile")].find((t) => !t.dataset.correct);
      const r = b.getBoundingClientRect(); window.__said.splice(0);
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
    await pg.mouse.click(box[0], box[1]);
    await pg.mouse.click(box[0], box[1]);            // the echo, 0ms later on the page clock
    let m = await pg.evaluate(() => ({ miss: jMiss, said: window.__said.splice(0).length }));
    assert.equal(m.miss, 1, "a doubled tap on a wrong tile counted twice — the echo reached 句子");
    assert.equal(m.said, 1, "a doubled wrong tap must say the sentence once");
    await pg.clock.runFor(400);
    await pg.mouse.click(box[0], box[1]);            // a deliberate second tap gets through
    m = await pg.evaluate(() => ({ miss: jMiss }));
    assert.equal(m.miss, 2, "a deliberate tap after a pause must count");
    assert.deepEqual(errs, [], "no page errors");
  } finally { await ctx.close(); }
});

test("Word Cards 📚 every book on both shelves can be read to The End through its own buttons, and every word says ITSELF in the right voice", async () => {
  // The Stories tests above read one book; the mobile walk lays every page
  // out. This READS every book, the way he does — the book's chip, ▶ page by
  // page, a tap on every word — and asks of each page: does each word say its
  // own text (punctuation off, no empty word, nothing a voice would spell
  // out), in a Chinese voice on the 读一读 shelf and an English one on
  // Stories; does the page count; and does The End earn the ⭐ the shelf then
  // shows. The read-along on each book's first page lights and says every
  // word in order.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); localStorage.setItem("wc-xin-met", JSON.stringify(XINZI.map((x) => x[0]))); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    const bad = [];
    let books = 0, pages = 0, words = 0;
    for (const [btn, zh] of [["storyBtn", false], ["hzStoryBtn", true]]) {
      const ids = await pg.evaluate((b) => {
        for (const id of ["shelf", "story"]) document.getElementById(id).classList.add("hidden");
        document.getElementById("menu").classList.remove("hidden");
        document.getElementById(b).click();
        return [...document.querySelectorAll("#books .book")].map((x) => x.dataset.book);
      }, btn);
      const want = await pg.evaluate((z) => (z ? HZ_STORIES : STORIES).map((b) => b.id), zh);
      assert.deepEqual(ids, want, `${btn}: the shelf must offer every book (a full save)`);
      for (const id of ids) {
        books++;
        const r = await pg.evaluate(({ id, zh }) => {
          const out = { pages: 0, words: 0, bad: [] };
          window.__said.splice(0);
          document.querySelector(`#books .book[data-book="${id}"]`).click();
          const b = sBooks().find((x) => x.id === id);
          if (document.getElementById("story").classList.contains("hidden")) { out.bad.push(id + ": the book did not open"); return out; }
          if (document.getElementById("sprev").getAttribute("aria-disabled") !== "true") out.bad.push(id + ": ‹ is live on page 1");
          for (let p = 0; p < b.pages.length; p++) {
            out.pages++;
            const count = document.getElementById("scount").textContent;
            if (count !== `${p + 1} / ${b.pages.length}`) out.bad.push(`${id}/${p + 1}: count reads "${count}"`);
            const ws = [...document.querySelectorAll("#swords .sw")];
            const line = ws.map((w) => w.textContent).join(" ");
            if (line !== b.pages[p][1].split(/\s+/).filter(Boolean).join(" ")) out.bad.push(`${id}/${p + 1}: the page shows "${line}"`);
            for (const w of ws) {
              out.words++;
              window.__said.splice(0);
              w.click();
              const said = window.__said.splice(0);
              const text = w.textContent, spoken = said.length === 1 ? said[0].text : null;
              const lang = said.length === 1 ? said[0].lang : "none";
              const plain = zh ? /^[\u4e00-\u9fff]+$/ : /^[A-Za-z']+$/;
              if (said.length !== 1) out.bad.push(`${id}/${p + 1}: "${text}" said ${said.length} lines`);
              else if (!spoken || !plain.test(spoken)) out.bad.push(`${id}/${p + 1}: "${text}" is said as "${spoken}"`);
              else if (spoken !== text.replace(zh ? /[。！？，]/g : /[^A-Za-z']/g, "")) out.bad.push(`${id}/${p + 1}: "${text}" said as "${spoken}"`);
              if (zh ? lang !== "zh-CN" : lang === "zh-CN") out.bad.push(`${id}/${p + 1}: "${text}" said in voice ${lang}`);
              if (w.getAttribute("aria-label") !== spoken) out.bad.push(`${id}/${p + 1}: "${text}" is labelled "${w.getAttribute("aria-label")}"`);
            }
            document.getElementById("snext").click();
          }
          // The End: the star is stored at once, and ▶ goes back to the shelf.
          const end = [...document.querySelectorAll("#swords .sw")].map((w) => w.textContent).join(" ");
          if (end !== (zh ? "好了！" : "The End!")) out.bad.push(`${id}: the last page reads "${end}"`);
          if (sDone().indexOf(id) < 0) out.bad.push(`${id}: The End did not earn its ⭐`);
          document.getElementById("snext").click();
          const chip = document.querySelector(`#books .book[data-book="${id}"]`);
          if (document.getElementById("shelf").classList.contains("hidden")) out.bad.push(`${id}: ▶ at The End did not return to the shelf`);
          else if (!chip || !chip.querySelector(".done") || !/, read$/.test(chip.getAttribute("aria-label")))
            out.bad.push(`${id}: the shelf does not show it as read`);
          return out;
        }, { id, zh });
        pages += r.pages; words += r.words; bad.push(...r.bad);
      }
      // The read-along, once per book on its first page: every word lit and
      // said in order, then nothing lit.
      for (const id of ids) {
        await pg.evaluate((id) => { window.__said.splice(0); document.querySelector(`#books .book[data-book="${id}"]`).click(); document.getElementById("sread").click(); }, id);
        // Stepped by the page's own beat per word, so each sample lands on the
        // word that should be lit; a fixed step drifts across short words.
        const beats = await pg.evaluate(() => [...document.querySelectorAll("#swords .sw")].map((w) => storyBeat(w.textContent)));
        const n = beats.length, lit = [];
        for (let k = 0; k < n; k++) {
          lit.push(await pg.evaluate(() => sLit));
          await pg.clock.runFor(beats[k]);
        }
        await pg.clock.runFor(50);
        const r = await pg.evaluate(() => ({ said: window.__said.splice(0).map((x) => x.text),
          want: [...document.querySelectorAll("#swords .sw")].map((w) => w.getAttribute("aria-label")), lit: sLit }));
        if (JSON.stringify(lit) !== JSON.stringify([...Array(n).keys()])) bad.push(`${id}: the read-along lit ${lit}`);
        if (JSON.stringify(r.said) !== JSON.stringify(r.want)) bad.push(`${id}: the read-along said ${r.said.join("|")}`);
        if (r.lit !== -1) bad.push(`${id}: a word stays lit after the read-along`);
        await pg.evaluate(() => document.getElementById("sback").click());
      }
    }
    assert.deepEqual(bad, [], "a book could not be read cleanly");
    // Derived, so a walk that silently skipped a book or a page cannot pass.
    const all = await pg.evaluate(() => { const L = STORIES.concat(HZ_STORIES);
      return { books: L.length, pages: L.reduce((a, b) => a + b.pages.length, 0) }; });
    assert.equal(books, all.books, "the walk must open every book on both shelves");
    assert.equal(pages, all.pages, "the walk must turn every page of every book");
    assert.ok(words >= 900, `only ${words} words tapped — the walk measured little`);
    assert.deepEqual(errs, [], "no page errors");
  } finally { await ctx.close(); }
});

test("Word Cards 🧩 Build a sentence (English): EVERY sentence from his Stories can be built by following its flag, in an English voice, with its own place", async () => {
  // The English twin of 句子, over the 📚 Stories pages. Every sentence is
  // built by tapping the one flagged tile, checking after each tap that the
  // flag was the word needed, the blank filled is the right one, and the built
  // line reads exactly as the page. Its place is its own: building English
  // sentences must not move 句子's place, and the other way round.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-01-01T09:00:00"));
    await pg.evaluate(() => { try { localStorage.clear(); localStorage.setItem("wc-sent-at", sentPool(hzShelf())[1].text); } catch (e) {} });
    await pg.reload({ waitUntil: "load" });
    assert.ok(await wcStubSpeech(pg), "fixture: the speech stub never installed");
    const info = await pg.evaluate(() => ({ n: sentPool(STORIES, true).length, small: document.querySelector("#sentEnBtn small").textContent,
      zhAt: localStorage.getItem("wc-sent-at") }));
    assert.ok(info.n >= 90, `only ${info.n} English sentences`);
    assert.equal(info.small, info.n + " sentences", "the button's count is the pool's size");
    await pg.evaluate(() => document.getElementById("sentEnBtn").click());
    const look = await pg.evaluate(() => ({ en: jEn, cls: document.getElementById("sent").classList.contains("en"),
      back: document.getElementById("jback").textContent, line: document.getElementById("jline").lang,
      font: getComputedStyle(document.querySelector("#jtiles .jword")).fontFamily, ji }));
    assert.ok(look.en && look.cls, "the English button opens the board in English");
    assert.match(look.back, /Sentences/, "its back button says where it is");
    assert.equal(look.line, "en", "the line is marked English");
    assert.doesNotMatch(look.font, /PingFang|Hiragino Sans GB|Noto Sans SC/i, "English words must not be set in the Chinese face");
    assert.equal(look.ji, 0, "a fresh English board starts at its first sentence, whatever 句子's place is");

    const step = () => pg.evaluate(() => {
      const st = jCur(), want = st.words[jNext];
      const flagged = [...document.querySelectorAll("#jtiles .jtile[data-correct]")];
      const out = { n: flagged.length, word: flagged[0] && flagged[0].dataset.w, want, at: jNext };
      if (flagged[0]) flagged[0].click();
      out.placed = [...document.querySelectorAll("#jline .jslot.in")].map((x) => x.textContent);
      out.built = document.getElementById("jstage").classList.contains("done");
      out.said = window.__said.slice(-1)[0];
      return out;
    });
    const bad = [], texts = new Set();
    for (let k = 0; k < info.n; k++) {
      const cur = await pg.evaluate(() => ({ ji, st: jCur(), count: document.getElementById("jcount").textContent,
        tiles: [...document.querySelectorAll("#jtiles .jtile")].map((b) => b.dataset.w),
        langs: [...document.querySelectorAll("#jtiles .jword")].map((b) => b.lang),
        said: window.__said.splice(0) }));
      assert.equal(cur.ji, k, `after sentence ${k} the board must be on the next one`);
      assert.equal(cur.count, `${k + 1} / ${info.n}`);
      texts.add(cur.st.text);
      if (JSON.stringify(cur.tiles.slice().sort()) !== JSON.stringify(cur.st.words.slice().sort())) bad.push(`${cur.st.text}: tiles ${cur.tiles}`);
      if (cur.langs.some((l) => l !== "en")) bad.push(`${cur.st.text}: a tile is not marked English`);
      if (!cur.said.some((x) => x.text === cur.st.text && x.lang !== "zh-CN")) bad.push(`${cur.st.text}: not said in an English voice when shown`);
      for (let w = 0; w < cur.st.words.length; w++) {
        const s = await step();
        if (s.n !== 1) { bad.push(`${cur.st.text}: ${s.n} tiles flagged at word ${w + 1}`); break; }
        if (s.word !== s.want || s.at !== w) bad.push(`${cur.st.text}: flagged ${s.word} where ${s.want} was needed`);
        const last = w === cur.st.words.length - 1;
        const want = cur.st.shown.slice(0, w + 1).map((x, i) => (last && i === w ? x + cur.st.end : x));
        if (JSON.stringify(s.placed) !== JSON.stringify(want)) bad.push(`${cur.st.text}: after word ${w + 1} the line reads ${s.placed.join("|")}`);
        if (s.built !== last) bad.push(`${cur.st.text}: built=${s.built} after word ${w + 1}`);
        if (!s.said || s.said.lang === "zh-CN") bad.push(`${cur.st.text}: word ${w + 1} was said in a Chinese voice`);
      }
      await pg.clock.runFor(1600);
    }
    assert.deepEqual(bad, [], "an English sentence could not be built cleanly by following its flag");
    assert.equal(texts.size, info.n, "the walk must meet every sentence once");
    assert.deepEqual(await pg.evaluate(() => { const up = finUp(); document.getElementById("finagain").click(); return [up, ji]; }), [true, 0], "after the last sentence there is a party, and Again comes round to the first");

    // Its own place: go on two, leave, come back to the same sentence — and
    // 句子's place never moved.
    await pg.evaluate(() => { jGo(1); jGo(1); });
    const here = await pg.evaluate(() => jCur().text);
    await pg.evaluate(() => document.getElementById("jback").click());
    const keys = await pg.evaluate(() => ({ en: localStorage.getItem("wc-sent-en-at"), zh: localStorage.getItem("wc-sent-at") }));
    assert.equal(keys.en, here, "the English place is kept by the sentence");
    assert.equal(keys.zh, info.zhAt, "building English sentences must not move 句子's place");
    await pg.evaluate(() => document.getElementById("sentEnBtn").click());
    assert.equal(await pg.evaluate(() => jCur().text), here, "coming back opens the same English sentence");
    await pg.evaluate(() => document.getElementById("jback").click());
    await pg.evaluate(() => document.getElementById("sentBtn").click());
    const zh = await pg.evaluate(() => ({ text: jCur().text, en: jEn, cls: document.getElementById("sent").classList.contains("en"),
      back: document.getElementById("jback").textContent, line: document.getElementById("jline").lang }));
    assert.equal(zh.text, info.zhAt, "句子 opens on its own place");
    assert.ok(!zh.en && !zh.cls && zh.line === "zh-CN" && /句子/.test(zh.back), "句子 opens in Chinese again after the English board");
    assert.deepEqual(errs, [], "no page errors");
  } finally { await ctx.close(); }
});

test("Word Cards 🌞 今天 is the SPACED plan: the deck it deals is the page's own plan for today's record, and a due known character comes back", async () => {
  // The planner is proven over hand-built days in node (site.test.js); this
  // proves the BUTTON deals it: the six on the deck are exactly the plan for
  // today's date, his record and his pile — not the old shuffle.
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  try {
    await pg.clock.install({ time: new Date("2026-03-20T08:00:00") });
    await pg.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    await pg.clock.pauseAt(new Date("2026-03-20T09:00:00"));
    const seed = await pg.evaluate(() => {
      localStorage.clear();
      const h = HANZI.map((c) => c[0]), seen = {};
      // twenty known, last right 2 days ago (not due); one known, last right 30 days ago (due)
      h.slice(0, 20).forEach((x) => { seen[x] = { d: ["2026-03-10", "2026-03-14", "2026-03-18"], m: 0 }; });
      seen[h[20]] = { d: ["2026-02-10", "2026-02-15", "2026-02-18"], m: 0 };
      // ten still being learned, practised on different days
      h.slice(30, 40).forEach((x, k) => { seen[x] = { d: ["2026-03-" + String(5 + k).padStart(2, "0")], m: 1 }; });
      localStorage.setItem("wc-hz-seen", JSON.stringify(seen));
      localStorage.setItem("wc-hzpile", JSON.stringify([h[50]]));
      return { due: h[20], recent: h.slice(0, 20), shaky: h.slice(30, 40), pile: h[50] };
    });
    await pg.reload({ waitUntil: "load" });
    await pg.evaluate(() => document.getElementById("hzTodayBtn").click());
    await pg.waitForSelector("#deck:not(.hidden)");
    const r = await pg.evaluate(() => ({ deck: deck.map((c) => c[0]), day: hzDayKey(),
      plan: hzTodayPlan(hzDayKey(), hzChars(), hzPileRead(), hzSeenRead()) }));
    assert.equal(r.day, "2026-03-20", "fixture: the page clock is on the planned day");
    assert.deepEqual(r.deck.slice().sort(), r.plan.slice().sort(), "the 今天 deck must be the spaced plan");
    assert.ok(r.deck.includes(seed.pile), "the missed character comes first");
    assert.ok(r.deck.includes(seed.due), "the known character last right a month ago comes back");
    assert.equal(r.deck.filter((x) => seed.recent.includes(x)).length, 0, "known characters practised two days ago wait");
    // the stalest still-learning ones: 03-05, 03-06, 03-07 (one new takes a slot)
    for (const x of seed.shaky.slice(0, 3)) assert.ok(r.deck.includes(x), `${x} was practised longest ago and must be today's`);
    // He only flips them (nothing is recorded), and the next day brings others:
    // the page remembers which six it showed. The SAME day stays the same six.
    await pg.reload({ waitUntil: "load" });
    const again = await pg.evaluate(() => hzToday());
    assert.deepEqual(again.slice().sort(), r.deck.slice().sort(), "the same six all day");
    await pg.clock.pauseAt(new Date("2026-03-21T09:00:00"));
    const next = await pg.evaluate(() => { document.getElementById("hzTodayBtn").click(); return { day: hzDayKey(), deck: deck.map((c) => c[0]) }; });
    assert.equal(next.day, "2026-03-21", "fixture: the clock moved to the next day");
    const kept = next.deck.filter((x) => r.deck.includes(x) && x !== seed.pile);
    assert.deepEqual(kept, [], "only a missed character may come back the very next day");
    // Junk in the shown list is dropped, never a broken page.
    for (const junk of ["7", "[]", '{"x":1,"\u4e00":5,"\u4e8c":"soon"}', "{"]) {
      const got = await pg.evaluate((j) => { localStorage.setItem("wc-hzshown", j); localStorage.removeItem("wc-hztoday"); return [JSON.stringify(hzShownRead()), hzToday().length]; }, junk);
      assert.deepEqual(got, ["{}", 6], `junk ${junk}`);
    }
    assert.equal(r.deck.filter((x) => seed.shaky.slice(3).includes(x)).length, 0, "the recently practised still-learning ones wait");
    assert.deepEqual(errs, [], "no page errors");
  } finally { await ctx.close(); }
});

test("📊 Grown-ups: each Chinese unit shows how many of its characters he KNOWS, counted by Word Cards' own rule, and junk counts as nothing", async () => {
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce" });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  const H = require("../scripts/hz-units.js");
  const read = () => pg.evaluate(() => {
    const sc = document.getElementById("screen-progress");
    return { rows: [...sc.querySelectorAll(".progress__row")].map((r) => [r.querySelector(".progress__label").textContent, r.querySelector(".progress__num").textContent]),
      text: sc.innerText };
  });
  try {
    await pg.goto(baseURL + "#home", { waitUntil: "load" });
    const u1 = H.unitChars(0), u3 = H.unitChars(2);
    const days = ["2026-01-01", "2026-01-02", "2026-01-03"];
    const seen = {};
    u1.slice(0, 7).forEach((h) => { seen[h] = { d: days, m: 0 }; });           // 7 known
    u1.slice(7, 10).forEach((h) => { seen[h] = { d: days.slice(0, 1), m: 1 }; }); // 3 still learning
    seen[u1[10]] = { d: days, m: 1 };                                            // known by days, but on the pile
    seen[u3[0]] = { d: ["2026-01-01", "2026-01-01", "2026-01-01"], m: 0 };     // one day, three times: still learning
    seen[u3[1]] = { d: "2026-01-01" };                                          // junk: not a record
    seen[u3[2]] = 7;                                                            // junk
    await pg.evaluate(([s, p]) => { localStorage.setItem("wc-hz-seen", JSON.stringify(s)); localStorage.setItem("wc-hzpile", JSON.stringify(p)); },
      [seen, [u1[10]]]);
    await pg.evaluate(() => { location.hash = "#progress"; });
    await pg.waitForSelector("#screen-progress:not([hidden])");
    let r = await read();
    const units = r.rows.filter(([l]) => /Unit \d/.test(l));
    assert.equal(units.length, H.UNITS.length, `one row per unit (saw ${units.length})`);
    units.forEach(([l, num], n) => {
      assert.equal(l, "📘 Unit " + (n + 1));
      // The expectation is counted here by hand, never by the shared rule.
      const total = H.unitChars(n).length;
      const known = n === 0 ? 7 : 0;
      assert.equal(num, known + " / " + total, `unit ${n + 1}`);
    });
    assert.match(r.text, /Unit 1: 4 more still being learned/, "unit 1 has three learning and one known-but-missed: four still being learned");
    assert.match(r.text, /Unit 3: 1 more still being learned/, "a character right three times on ONE day is still being learned, junk is nothing");
    assert.doesNotMatch(r.text, /Unit 2: /, "a unit he has not practised says nothing more");
    assert.match(r.text, /right first time on 3 different days/, "the page says what known means");

    // Junk in the record or the pile shows smaller numbers, never a broken page.
    for (const junk of ["{nope", "[1,2]", "null", JSON.stringify({ x: { d: [1, 2, 3] } })]) {
      await pg.evaluate((j) => { localStorage.setItem("wc-hz-seen", j); localStorage.setItem("wc-hzpile", "{bad"); }, junk);
      await pg.evaluate(() => { location.hash = "#home"; });
      await pg.evaluate(() => { location.hash = "#progress"; });
      await pg.waitForSelector("#screen-progress:not([hidden])");
      r = await read();
      const rows = r.rows.filter(([l]) => /Unit \d/.test(l));
      assert.equal(rows.length, H.UNITS.length, "junk must still show every unit — " + junk);
      assert.ok(rows.every(([, num]) => /^0 \/ \d+$/.test(num)), "junk counts as nothing known — " + junk);
    }
    assert.deepEqual(errs, [], "no page errors");
  } finally { await ctx.close(); }
});

// THE END OF A DECK (2026-12). ▶ went dead on the last card, and the three games that go
// round simply started over: a child who had done all 46 was told nothing.
const WC_ENDS = {
  // the button he comes in by, the game's saved place, how many, what they are called, and how the last one is finished
  "[data-fin='wc-at-team:oa']": { key: "wc-at-team:oa", n: () => deck.length, what: "cards", last: () => {}, on: "#next" },
  "#hzTodayBtn": { key: "wc-at-hztoday", n: () => deck.length, what: "cards", last: () => {}, on: "#next" },
  "#matchBtn": { key: "wc-match-at", n: () => mRounds.length, what: "boards", last: () => { for (const c of mRound().slice()) for (const t of document.querySelectorAll("#match .mtile")) if (t.dataset.ch === c[0]) t.click(); } },
  "#hearBtn": { key: "wc-hear-at", n: () => hDeck.length, what: "words", last: () => document.querySelector('#hchoices [data-word="' + hCard()[0] + '"]').click() },
  "#hzHearBtn": { key: "wc-hzhear-at", n: () => hDeck.length, what: "characters", last: () => document.querySelector('#hchoices [data-word="' + hCard()[0] + '"]').click() },
  "#sentBtn": { key: "wc-sent-at", n: () => jPool.length, what: "sentences", last: () => { for (let k = 0; k < 12; k++) { const t = document.querySelector("#jtiles [data-correct]"); if (t) t.click(); } } },
  "#sentEnBtn": { key: "wc-sent-en-at", n: () => jPool.length, what: "sentences", last: () => { for (let k = 0; k < 12; k++) { const t = document.querySelector("#jtiles [data-correct]"); if (t) t.click(); } } },
  "#writeBtn": { key: "wc-write-at", n: () => wDeck.length, what: "characters", last: async () => { while (wStep < wData().s.length) { document.getElementById("wshow").click(); await new Promise((ok) => setTimeout(ok, 30)); } }, on: "#wnext" },
};
const wcPage = async (opts, seed) => {
  const c = await browser.newContext(Object.assign({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" }, opts || {}));
  const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
  await p.addInitScript(() => { // the voice, as text
    window.__said = [];
    Object.defineProperty(window, "speechSynthesis", { value: { speak: (u) => window.__said.push([u.text, u.lang]), cancel() {}, getVoices: () => [], addEventListener() {} } });
  });
  if (seed) await p.addInitScript(seed);
  await p.goto(baseURL + "wordcards.html", { waitUntil: "load" });
  return { c, p };
};
// put him on the last one of it, by the game's own hand, and finish that one
const wcFinish = (p, sel) => p.evaluate(async ([sel, src]) => {
  const E = (0, eval)("(" + src + ")"), nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), up = () => !document.getElementById("fin").classList.contains("hidden");
  document.querySelector(sel).click();
  const n = E.n();
  if (E.what === "cards") { i = n - 1; render(false); } else if (E.what === "boards") { mr = n - 1; mRender(); } else if (E.what === "sentences") { ji = n - 1; jRender(); }
  else if (E.on === "#wnext") { wi = n - 1; wRender(); } else { hi = n - 1; hRender(); }
  const early = up();
  await E.last();
  if (E.on) { document.querySelector(E.on).click(); }
  for (let k = 0; k < 400 && !up(); k++) await nap(10);
  return { n, early, up: up(), key: E.key, what: E.what };
}, [sel, "{" + Object.entries(WC_ENDS[sel]).map(([k, v]) => k + ":" + (typeof v === "function" ? v.toString() : JSON.stringify(v))).join(",") + "}"]);

test("Word Cards: the end of every deck and every game is a party — his own buddy cheers, it says how many he did, and the button he came in by wears a star", async () => {
  const { c, p } = await wcPage({}, () => { if (!localStorage.getItem("seeded")) { localStorage.setItem("seeded", "1"); localStorage.setItem("josh-buddy-pic", "bud-river"); localStorage.setItem("wc-sound", "1"); } });
  try {
    for (const sel of Object.keys(WC_ENDS)) {
      const r = await wcFinish(p, sel), words = "All " + r.n + " " + r.what + "!";
      assert.ok(r.up && !r.early && r.n > 3, sel + ": a party, and not before the last one: " + JSON.stringify(r));
      const v = await p.evaluate(() => ({ says: document.getElementById("finp").textContent, who: document.querySelector("#finwho .cover").className, up: document.querySelector("#finwho .cover").dataset.cover, said: window.__said.slice(-1)[0], at: document.activeElement.id }));
      assert.equal(v.says, words, sel);
      assert.ok(/cover--bud-river/.test(v.who) && v.up === "1", "the buddy he picked, with his arms up: " + v.who);
      assert.deepEqual(v.said, ["You did it! " + words, "en-US"], sel);
      assert.equal(await p.evaluate((k) => localStorage.getItem(k), r.key), null, sel + ": next time it starts from the start");
      // Again: the first one, and the party is gone
      await p.evaluate(() => { window.__at0 = null; document.getElementById("finagain").click(); });
      const first = await p.evaluate((w) => ({ up: !document.getElementById("fin").classList.contains("hidden"), at: w === "cards" ? i : w === "boards" ? mr : w === "sentences" ? ji : document.getElementById("write").classList.contains("hidden") ? hi : wi }), r.what);
      assert.deepEqual(first, { up: false, at: 0 }, sel + ": again, from the first one");
      // …and once more, this time back to the menu
      const back = sel; await p.evaluate(() => [...document.querySelectorAll(".wrap:not(.hidden) .back")].forEach((b) => b.click()));
      await wcFinish(p, back);
      await p.evaluate(() => document.getElementById("finback").click());
      const m = await p.evaluate((q) => ({ menu: !document.getElementById("menu").classList.contains("hidden"), open: document.querySelectorAll(".wrap:not(.hidden)").length, stars: document.querySelector(q).querySelectorAll(".fst").length }), sel);
      assert.deepEqual(m, { menu: true, open: 1, stars: 1 }, sel + ": the menu, and one star on its button");
    }
    // the stars are there tomorrow, on those and no others
    await p.reload({ waitUntil: "load" });
    const stars = await p.evaluate(() => [...document.querySelectorAll("[data-fin]")].filter((b) => b.querySelector(".fst")).map((b) => b.dataset.fin).sort());
    assert.deepEqual(stars, Object.values(WC_ENDS).map((e) => e.key).sort());
    assert.match(await p.getAttribute("[data-fin='wc-at-team:oa']", "aria-label"), /^oa, like \w+, \d+ cards, finished$/);
    // …but today's six are new tomorrow: with the page left open all night (his phone does that)…
    assert.equal(await p.locator("#hzTodayBtn .fst").count(), 1, "fixture: today's six are done");
    const wake = () => p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); return [document.querySelectorAll("#hzTodayBtn .fst").length, document.querySelectorAll("#matchBtn .fst").length]; });
    assert.deepEqual(await wake(), [1, 1], "the same day: every star stays");
    await p.evaluate(() => { const v = JSON.parse(localStorage.getItem("wc-hztoday")); window.__was = localStorage.getItem("wc-hztoday"); v.day = "2020-01-01"; localStorage.setItem("wc-hztoday", JSON.stringify(v)); });
    assert.deepEqual(await wake(), [0, 1], "in the morning today's six have no star, and the others keep theirs");
    await p.evaluate(() => localStorage.setItem("wc-hztoday", window.__was));
    // …before he has opened them and after
    await p.evaluate(() => { const v = JSON.parse(localStorage.getItem("wc-hztoday")); v.day = "2020-01-01"; localStorage.setItem("wc-hztoday", JSON.stringify(v)); });
    await p.reload({ waitUntil: "load" });
    assert.equal(await p.locator("#hzTodayBtn .fst").count(), 0, "a new day's six have not been done");
    await p.evaluate(() => { document.getElementById("hzTodayBtn").click(); backBtn.click(); });
    await p.reload({ waitUntil: "load" });
    assert.equal(await p.locator("#hzTodayBtn .fst").count(), 0, "…and opening them is not doing them");
    assert.equal(await p.locator("#matchBtn .fst").count(), 1);
    assert.deepEqual(p.errs, []);
  } finally { await c.close(); }
});

test("Word Cards: the party is earned, stands alone, and holds nothing up", async () => {
  const { c, p } = await wcPage({}, () => { localStorage.setItem("josh-buddy-pic", "../../x"); if (!localStorage.getItem("wc-finished")) localStorage.setItem("wc-finished", '{"a":1}'); });
  try {
    assert.equal(await p.locator(".fst").count(), 0, "junk in the store is no star");
    // 写字: ▶ past the last character without writing it is only a step
    await p.click("#writeBtn");
    await p.evaluate(() => { wi = wDeck.length - 1; wRender(); wGo(1); });
    assert.deepEqual(await p.evaluate(() => [finUp(), wi]), [false, 0], "a character he did not write earns nothing");
    await p.evaluate(() => $("wback").click());
    // the last card says something is coming, and the others do not
    await p.evaluate(() => document.querySelector("[data-fin='wc-at-team:oa']").click());
    const nav = () => p.evaluate(() => [$("next").textContent.trim(), $("next").getAttribute("aria-label"), $("next").disabled]);
    assert.deepEqual(await nav(), ["\u203a", "Next card", false]);
    await p.evaluate(() => { i = deck.length - 1; render(false); });
    assert.deepEqual(await nav(), ["\u{1f386}", "Finish", false]);
    await p.waitForTimeout(500);
    await p.tap("#next");
    await p.waitForSelector("#fin:not(.hidden)");
    // junk for a buddy: the star cheers instead
    assert.match(await p.evaluate(() => document.querySelector("#finwho .cover").className), /cover--bud-star/);
    // everything under it waits
    await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowRight");
    assert.deepEqual(await p.evaluate(() => [finUp(), i === deck.length - 1]), [true, true]);
    assert.equal(await p.evaluate(() => { const r = $("card").getBoundingClientRect(); return !!document.elementFromPoint(r.left + 8, r.bottom - 8).closest("#fin"); }), true, "no tap reaches the card behind it");
    await p.keyboard.press("Escape");
    assert.deepEqual(await p.evaluate(() => [finUp(), menu.classList.contains("hidden")]), [false, false]);
    // one card is a card
    await p.evaluate(() => { localStorage.setItem("wc-pile", '["cat"]'); });
    await p.reload({ waitUntil: "load" });
    await p.evaluate(() => { $("pileBtn").click(); go(1); });
    assert.equal(await p.textContent("#finp"), "1 card!");
    assert.deepEqual(p.errs, []);
  } finally { await c.close(); }
  // it fits every screen, whole, with room to tap
  for (const [w, h] of [[402, 874], [390, 844], [375, 667], [320, 568], [320, 480], [844, 390], [667, 375]]) {
    const { c: c2, p: q } = await wcPage({ viewport: { width: w, height: h } });
    try {
      await q.evaluate(() => { document.querySelector("#allBtn").click(); i = deck.length - 1; go(1); });
      const v = await q.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), b = r(".finbox"), a = r("#finback"), g = r("#finagain"); return { in: a.top >= 0 && g.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth, w: Math.min(a.width, g.width), h: Math.min(a.height, g.height), gap: g.left - a.right, who: r("#finwho").width, top: b.top, scrolls: document.querySelector(".finbox").scrollHeight - document.querySelector(".finbox").clientHeight }; });
      assert.ok(v.in && v.top >= 0 && v.scrolls <= 1 && v.w >= 76 && v.h >= 76 && v.gap >= 16 && v.who >= 90, w + "x" + h + ": " + JSON.stringify(v));
    } finally { await c2.close(); }
  }
});

test("the buddy he picks on his home is the one who cheers in Word Cards", async () => {
  const c = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block" }), p = await c.newPage();
  try {
    await p.goto(baseURL, { waitUntil: "load" });
    const all = await p.evaluate(() => JoshBuddy.list().map((b) => { const was = localStorage.getItem("josh-buddy-pic"); JoshBuddy.choose(b.id); return [b.pic, localStorage.getItem("josh-buddy-pic"), was]; }));
    assert.equal(all[0][2], all[0][0], "somebody is there from the first day: " + all[0]);
    assert.ok(all.length >= 12 && all.every((x) => x[0] && x[0] === x[1]), JSON.stringify(all));
    await p.goto(baseURL + "wordcards.html", { waitUntil: "load" });
    for (const [pic] of all) assert.equal(await p.evaluate((id) => { localStorage.setItem("josh-buddy-pic", id); return finBuddy(); }, pic), pic, "Word Cards has a picture of every one of them");
  } finally { await c.close(); }
});

test("no script uses a name that is not there: a helper taken away while something still asks for it is found here, not by him at the end of a shelf", async () => {
  // Gobble Hole's sounds were tidied and its `tone` went; the gold cup for the last place of a land still handed it in, so
  // that one win in sixty threw in the middle of its party and brought no cup (2026-12). A name like that throws only
  // when its line runs. So: every name each script uses and does not itself declare, asked of the page that loads it.
  const fs = require("fs"), path = require("path"), { babelParse, traverse } = require("playwright/lib/transform/babelBundle");
  const ROOT = path.join(__dirname, ".."), walk = typeof traverse === "function" ? traverse : traverse.default;
  const uses = (src, name) => { const out = {}; walk(babelParse(src, name, false), { Program(p) { for (const [k, at] of Object.entries(p.scope.globals)) out[k] = name + ":" + at.loc.start.line; } }); return out; };
  assert.deepEqual(Object.keys(uses("const a = 1; function f(b) { return a + b + gone(c2); }", "x")).sort(), ["c2", "gone"], "the check itself sees one");
  const c = await browser.newContext({ serviceWorkers: "block" }), p = await c.newPage(); let scripts = 0, names = 0;
  try {
    for (const f of fs.readdirSync(ROOT).filter((x) => x.endsWith(".html"))) {
      const html = fs.readFileSync(path.join(ROOT, f), "utf8"), all = {};
      for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
        const src = /\bsrc="([^"?]+)/.exec(m[1]);
        Object.assign(all, src ? uses(fs.readFileSync(path.join(ROOT, src[1]), "utf8"), src[1]) : uses(m[2], f)); scripts += 1;
      }
      delete all.module; delete all.require; delete all.undefined; // (asked for with typeof: the scripts that node reads too)
      await p.goto(baseURL + f, { waitUntil: "load" });
      const gone = await p.evaluate((list) => list.filter((n) => (0, eval)("typeof " + n) === "undefined"), Object.keys(all));
      names += Object.keys(all).length;
      assert.deepEqual(gone.map((n) => `${n} (${all[n]})`), [], f + ": used, and nobody has it");
    }
  } finally { await c.close(); }
  assert.ok(scripts >= 60 && names >= 60, `fixture: ${scripts} scripts and ${names} names were read`);
});

test("🌙 the phone does not lock while he is playing: a touch keeps its screen on for three minutes, on every page; put down, it sleeps as it always did; the fort looks after itself", async () => {
  const { launchBrowser: launch, startServer: serve } = require("./helpers.js");
  const { server: srv, baseURL: url } = await serve(), b = await launch();
  try {
    for (const where of ["#home", "#count-feed", "#poopa-home", "wordcards.html"]) {
      const ctx = await b.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, serviceWorkers: "block", reducedMotion: "reduce" }), p = await ctx.newPage(), errs = [];
      p.on("pageerror", (e) => errs.push(String(e)));
      await p.addInitScript(() => {
        const w = window.__wl = { held: 0, asked: 0, all: [] };
        Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async (what) => {
          if (what !== "screen") throw new Error(what);
          const l = new EventTarget(); w.asked += 1; w.held += 1; w.all.push(l);
          l.release = async () => { if (l.gone) return; l.gone = true; w.held -= 1; l.dispatchEvent(new Event("release")); };
          return l;
        } } });
      });
      await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
      await p.goto(url + where);
      const held = () => p.evaluate(() => window.__wl.held), touch = async () => { await p.touchscreen.tap(201, 868); await p.clock.runFor(50); };
      assert.equal(await held(), 0, where + ": nobody has touched it yet");
      await touch();
      assert.equal(await held(), 1, where + ": a touch, and the screen stays on");
      for (let k = 0; k < 4; k++) { await p.clock.fastForward(100000); await touch(); }
      assert.equal(await held(), 1, where + ": still playing nearly seven minutes later: on, and asked for once at a time");
      await p.clock.fastForward(170000);
      assert.equal(await held(), 1, where + ": thinking");
      await p.clock.fastForward(15000);
      assert.equal(await held(), 0, where + ": put down three minutes ago: the phone may sleep");
      await touch();
      assert.equal(await held(), 1, where + ": picked up again");
      // the phone takes it back when he leaves for another app; back again within the time, it is on
      const show = (state) => p.evaluate((s) => { Object.defineProperty(document, "hidden", { configurable: true, value: s === "hidden" }); if (s === "hidden") window.__wl.all.filter((l) => !l.gone).forEach((l) => l.release()); document.dispatchEvent(new Event("visibilitychange")); }, state);
      await show("hidden"); await p.clock.fastForward(1000); assert.equal(await held(), 0, where + ": away");
      await show("visible"); await p.clock.runFor(50); assert.equal(await held(), 1, where + ": and back");
      if (where === "#home") { // Dad's fort asks for itself (a battle nobody touches): this one lets go
        await p.evaluate(() => { location.hash = "#td-home"; }); await p.clock.fastForward(6000); await touch();
        assert.equal(await held(), 0, "in the fort it is the fort's");
      }
      assert.deepEqual(errs, []);
      await ctx.close();
    }
    // a phone that has no such thing, or says no
    for (const no of [() => { delete Navigator.prototype.wakeLock; }, () => { Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: () => Promise.reject(new Error("no")) } }); }]) {
      const p = await (await b.newContext({ serviceWorkers: "block", hasTouch: true })).newPage(), errs = [];
      p.on("pageerror", (e) => errs.push(String(e)));
      await p.addInitScript(no); await p.goto(url); await p.touchscreen.tap(5, 5); await p.waitForTimeout(100);
      assert.deepEqual(errs, []);
      await p.context().close();
    }
  } finally { await b.close(); if (srv) srv.close(); }
});

test("🎊 the confetti for a right answer comes from under his finger; the stars are toy stars; and the app on his home screen asks the phone to keep what he has won", async () => {
  const { launchBrowser: launch, startServer: serve } = require("./helpers.js");
  const { server: srv, baseURL: url } = await serve(), b = await launch();
  const open = async (init) => {
    const c = await b.newContext({ viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true, serviceWorkers: "block" }), p = await c.newPage();
    p.errs = []; p.on("pageerror", (e) => p.errs.push(String(e)));
    await p.addInitScript(() => { window.__kept = 0; const no = !navigator.storage; const st = no ? {} : navigator.storage; Object.defineProperty(st, "persist", { configurable: true, value: () => { window.__kept += 1; return Promise.resolve(true); } }); if (no) Object.defineProperty(navigator, "storage", { value: st }); });
    if (init) await p.addInitScript(init);
    return p;
  };
  try {
    const p = await open(() => { Object.defineProperty(navigator, "standalone", { value: true }); });
    await p.goto(url + "#odd-one-out");
    await p.waitForSelector("#screen-odd-one-out:not([hidden]) [data-correct]");
    assert.equal(await p.evaluate(() => window.__kept), 1, "opened from the home screen: asked once");
    await p.evaluate(() => { const FX = window.JoshEffects, real = FX.confetti; window.__fx = []; FX.confetti = (o) => { window.__fx.push(o); real(o); }; });
    for (let k = 0; k < 2; k++) {
      const at = await p.evaluate(() => { const r = document.querySelector("#screen-odd-one-out [data-correct]").getBoundingClientRect(); return [r.left + r.width * 0.3, r.top + r.height * 0.4]; });
      await p.touchscreen.tap(at[0], at[1]);
      await p.waitForFunction((n) => window.__fx.length > n, k, { timeout: 5000 });
      const from = await p.evaluate((n) => window.__fx[n].at, k);
      assert.ok(from && Math.abs(from.x - at[0]) < 2 && Math.abs(from.y - at[1]) < 2, `he tapped ${at.map(Math.round)}, and it came from ${JSON.stringify(from)}`);
      await p.waitForFunction(() => !document.querySelector("#screen-odd-one-out").dataset.closed && document.querySelector("#screen-odd-one-out [data-correct]"), null, { timeout: 8000 });
      await p.waitForTimeout(400); // (a second tap at once is the first one's echo)
    }
    // the star that falls is the one on the sheet of signs: gold, and see-through round it
    const star = await p.evaluate(() => new Promise((ok) => window.JoshToys.cut("⭐", (cv) => {
      if (!cv) { ok(null); return; }
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, px = (x, y) => [...d.slice((y * cv.width + x) * 4, (y * cv.width + x) * 4 + 4)];
      ok({ w: cv.width, mid: px(cv.width >> 1, cv.height >> 1), corner: px(1, 1) });
    }, true)));
    assert.ok(star && star.w === 84 && star.corner[3] === 0 && star.mid[3] === 255 && star.mid[0] > 200 && star.mid[1] > 160 && star.mid[2] < 140, JSON.stringify(star));
    assert.deepEqual(p.errs, []);
    // in a browser's own window nobody is asked anything
    const q = await open(); await q.goto(url); await q.waitForSelector("#screen-start:not([hidden])");
    assert.equal(await q.evaluate(() => window.__kept), 0);
    // …and a phone that says no, or has no such thing, opens all the same
    for (const no of [() => { Object.defineProperty(navigator, "standalone", { value: true }); Object.defineProperty(navigator, "storage", { value: { persist: () => Promise.reject(new Error("no")) } }); }, () => { Object.defineProperty(navigator, "standalone", { value: true }); Object.defineProperty(navigator, "storage", { value: undefined }); }]) {
      const n = await (await b.newContext({ serviceWorkers: "block" })).newPage(), errs = []; n.on("pageerror", (e) => errs.push(String(e)));
      await n.addInitScript(no); await n.goto(url); await n.waitForSelector("#screen-start:not([hidden])"); await n.waitForTimeout(100);
      assert.deepEqual(errs, []); await n.context().close();
    }
  } finally { await b.close(); if (srv) srv.close(); }
});

test("nothing piles up: every game opened twice, and every world's places, leave the page exactly as big as once, and no clock running at home", async () => {
  // Forty-five minutes of play from world to world (2026-12-30): the page grew all the way, because
  // a game's screen is built the first time he opens it and stays. The second time it must cost nothing.
  const WORLDS = {
    games: [260, async (k) => { // (open, and dealt: a slow machine is given the time)
      const id = window.JoshGames[k].id; location.hash = "#" + id;
      for (let i = 0; i < 100; i++) { const s = document.getElementById("screen-" + id); if (s && !s.hidden && s.querySelector(".game__stage").children.length) return; await new Promise((ok) => setTimeout(ok, 10)); }
    }, 40],
    town: [47, (k) => { const l = window.__TOWN.worlds().flatMap((w) => w.levels.map((x) => [w.id, x])); window.__TOWN.start(l[k][0], l[k][1], { seed: 3 }); }, 110],
    board: [44, (k) => { window.__BOARD.start(window.BoardData.BOXES[k].id, "river", false, k); }, 110],
    seek: [18, (k) => { location.hash = "#seek-play"; setTimeout(() => window.__SEEK.start(window.SeekData.PLACES[k].id, { fresh: true, seed: 5 }), 20); }, 260],
    color: [16, (k) => { location.hash = "#color-play"; setTimeout(() => window.__COLOR.start(window.ColorData.PAGES[k * 3].id), 20); }, 200],
    rest: [18, (k) => {
      if (k < 8) { location.hash = "#hole-play"; setTimeout(() => window.__HOLE.start(window.HoleData.SCENES[k * 9].id), 20); }
      else if (k < 14) { window.__TD.newGame(k, { seed: k }); location.hash = "#td-play"; }
      else { location.hash = "#jig-play"; setTimeout(() => window.__JIG.start(window.JigData.PUZZLES[k - 14].id), 20); }
    }, 300] };
  const out = {}, jobs = Object.entries(WORLDS);
  const one = async () => {
    for (let j; (j = jobs.shift());) {
      const [name, [n, go, ms]] = j;
      const c = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" }), p = await c.newPage();
      try {
        await p.addInitScript(() => { // the clocks that are running
          const on = window.__clocks = new Set(), I = window.setInterval, C = window.clearInterval;
          window.setInterval = (...a) => { const i = I(...a); on.add(i); return i; };
          window.clearInterval = (i) => { on.delete(i); C(i); };
        });
        await p.goto(baseURL, { waitUntil: "load" });
        const size = async () => {
          await p.evaluate(() => { location.hash = "#home"; });
          await p.waitForTimeout(1200);
          return p.evaluate(() => [document.querySelectorAll("*").length, window.__clocks.size]);
        };
        const pass = async () => { for (let k = 0; k < n; k++) { await p.evaluate(go, k); await p.waitForTimeout(ms); } return size(); };
        const start = await size(), a = await pass(), b = await pass(), d = await pass();
        out[name] = { start, a, b, d };
      } finally { await c.close(); }
    }
  };
  await Promise.all([one(), one(), one()]);
  assert.equal(Object.keys(out).length, 6);
  assert.ok(out.games.a[0] > out.games.start[0] + 5000, "fixture: the games were really opened");
  for (const [name, r] of Object.entries(out)) {
    const same = name === "seek" ? 60 : 0; // (a picture's crowd is not the same number twice)
    assert.ok(Math.abs(r.d[0] - r.b[0]) <= same && r.b[0] <= r.a[0] + same, name + " piles up: " + JSON.stringify(r));
    assert.ok(r.d[1] <= r.start[1] + 1, name + " leaves a clock running at home: " + JSON.stringify(r));
  }
  if (process.env.SHOW) console.log("SIZE " + JSON.stringify(out));
});

test("a home he comes to twice in a moment greets him once: every world's home and door page, with the sound on", async () => {
  const p = await (await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" })).newPage();
  try {
    await p.addInitScript(() => {
      localStorage.setItem("josh-muted", "0");
      const S = window.__heard = [];
      const synth = { speaking: true, pending: true, paused: false, cancel() { S.length = 0; }, speak(u) { S.push(u.text); }, getVoices: () => [], addEventListener() {}, resume() {}, pause() {} };
      Object.defineProperty(window, "speechSynthesis", { configurable: true, get: () => synth });
    });
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL, { waitUntil: "load" });
    const list = await p.evaluate(() => ["color-home", "jig-home", "poopa-home", "seek-home", "seek-album", "board-home", "board-night", "hole-home", "town-home"]
      .concat(window.HoleData.LANDS.map((l) => "hole-land-" + l.id), window.__TOWN.worlds().map((w) => "town-" + w.id), window.BoardData.BOXES.filter((b) => !b.unlockAfter).map((b) => "board-who-" + b.id)));
    assert.ok(list.length > 30, "fixture: every home is asked");
    const said = {}, go = (h) => p.evaluate((h) => { location.hash = h; }, h);
    for (const h of list) {
      await go("home"); await p.clock.runFor(1200);
      await go(h); await p.clock.runFor(60);
      await go("home"); await p.clock.runFor(60);
      await go(h); await p.clock.runFor(1500);
      said[h] = await p.evaluate(() => window.__heard.slice());
    }
    for (const [h, lines] of Object.entries(said)) assert.equal(new Set(lines).size, lines.length, h + " said it twice: " + lines.join(" / "));
    const quiet = Object.keys(said).filter((h) => !said[h].length);
    assert.deepEqual(quiet, [], "…and once is not never");
  } finally { await p.context().close(); }
});
