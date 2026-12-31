// ✨ New Worlds (PLAN_TOWN.md) — the hub of small worlds on trial, and the ONE
// shell every one of them plays in.
//
// A world registers itself (Town.register) with its levels and a play(api,
// level) that builds the level into api.stage. The shell owns everything a
// world must never re-invent: the hub and each world's home of level doors,
// the play screen and its bar, the ⭐ save (josh-town-v1), the spoken prompt
// and 👂, the hint ring, the hammer's echo, the party at the end of a level,
// and timers that die with the screen. Routes: #town-home (the hub),
// #town-<world> (its levels) and #town-play (a level). main.js delegates every
// town-* hash here (try/catch-isolated like the other worlds); never
// registered in JoshFramework, so his Sticker Book is unchanged.
//
// THE TEST CONTRACT (the framework's, so one harness plays every level of
// every world): the next thing to tap carries data-correct (api.next sets it,
// and it is the ONE writer); the screen's data-done is "1" once the level is
// finished. Kid laws, all on: no failure (a wrong tap wiggles and says what to
// do), no timer, big taps, sound off by default and playable muted (the
// prompt strip and the hint ring carry the play). A control a world marks
// data-free (a track tile that turns, a square of a song) is a MOVE in any
// order, never a wrong tap: data-correct only marks the suggested one.

(function (global) {
  "use strict";
  const doc = global.document;
  if (!doc) return;
  const $ = (id) => doc.getElementById(id);
  const A = () => global.JoshAudio;
  const now = () => (global.performance && global.performance.now ? global.performance.now() : Date.now());
  const reduce = () => { try { return global.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  const KEY = "josh-town-v1";
  const ECHO_MS = 350;
  const HINT_MS = 7000;
  const WORLDS = [];

  const worldOf = (id) => WORLDS.find((w) => w.id === id) || null;
  const levelOf = (w, id) => (w && w.levels.find((l) => l.id === id)) || null;
  const keyOf = (w, l) => w.id + "/" + l.id;

  // ---- The save ---------------------------------------------------------------
  // stars["dig/fill"] = how many times that level was finished, and
  // gold["train/maze"] = 1 once a level was done the HARD way (a world says
  // what that is: the Train Yard's golden ticket is arriving on the first ▶).
  // Nothing else is kept: a level is a minute or two, so leaving one starts it
  // over.
  function freshSave() { return { v: 1, stars: {}, gold: {}, gen: 0 }; }
  const nat = (n) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
  function genOf(g) { return typeof g === "number" && Number.isFinite(g) && g > 0 && g <= Date.now() + 864e5 ? Math.floor(g) : 0; }
  function coerce(text) {
    const s = freshSave();
    let raw = null;
    try { raw = JSON.parse(text); } catch (e) { raw = null; }
    if (!raw || typeof raw !== "object") return s;
    if (raw.stars && typeof raw.stars === "object") {
      for (const k of Object.keys(raw.stars)) {
        const [w, l] = k.split("/");
        if (levelOf(worldOf(w), l) && nat(raw.stars[k]) > 0) s.stars[k] = nat(raw.stars[k]);
      }
    }
    if (raw.gold && typeof raw.gold === "object") {
      for (const k of Object.keys(raw.gold)) {
        const [w, l] = k.split("/");
        if (levelOf(worldOf(w), l) && raw.gold[k] === 1) s.gold[k] = 1;
      }
    }
    s.gen = genOf(raw.gen);
    return s;
  }
  function readStored() { try { return global.localStorage.getItem(KEY); } catch (e) { return null; } }
  let save = null; // read once every world has registered
  const S = () => save || (save = coerce(readStored()));
  // Two tabs: ⭐ only grow, so a write folds in the other tab's — unless a
  // grown-up reset the worlds there since (a newer gen): then this tab takes
  // the reset, keeping only the levels it finished since its last write.
  const own = new Set();
  function syncSave() {
    const disk = coerce(readStored());
    if (disk.gen > S().gen) {
      for (const k of own) { if (save.stars[k]) disk.stars[k] = save.stars[k]; if (save.gold[k]) disk.gold[k] = 1; }
      save = disk;
      return true;
    }
    return false;
  }
  function persist() {
    const disk = coerce(readStored());
    if (disk.gen > S().gen) syncSave();
    else {
      for (const k of Object.keys(disk.stars)) save.stars[k] = Math.max(save.stars[k] || 0, disk.stars[k]);
      for (const k of Object.keys(disk.gold)) save.gold[k] = 1; // a ticket, once won, stays
    }
    own.clear();
    try { global.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode: play on */ }
  }
  // Grown-ups only (the ⚙️ on the hub, through the ONE gate, JoshGate): every
  // ⭐ in every new world goes. The ONE wipe: the button and the hook call it.
  function resetProgress() {
    const disk = coerce(readStored());
    const had = Object.keys(S().stars).length || Object.keys(disk.stars).length || Object.keys(S().gold).length || Object.keys(disk.gold).length;
    save = freshSave();
    save.gen = Math.max(Date.now(), disk.gen + 1, S().gen + 1);
    own.clear();
    try { global.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
    if (global.JoshStickers) global.JoshStickers.clearCups("town");
    return had;
  }
  const starsOf = (w, l) => S().stars[keyOf(w, l)] || 0;
  const goldOf = (w, l) => !!S().gold[keyOf(w, l)];

  // ---- Timers that die with the screen ----------------------------------------
  const timers = new Set();
  function later(fn, ms) {
    const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
    timers.add(t);
    return t;
  }
  // (and a gold cup still in the air goes with them)
  function clearLater() { for (const t of timers) clearTimeout(t); timers.clear(); if (global.JoshStickers) global.JoshStickers.drop(play); }

  // ---- Screens -----------------------------------------------------------------
  let hub = null, play = null, built = false;
  const homes = {}; // world id -> its screen
  let spoken = "";  // what 👂 says again on the screen that is up
  const visible = (el) => !!(el && !el.hidden);
  function sayLive(text, opts) {
    const a = A();
    if (!a || !text) return;
    if (!visible(hub) && !visible(play) && !Object.values(homes).some(visible)) return;
    a.say(text, opts);
  }
  function bar(back, backLabel, title) {
    return '<div class="game__bar town-bar">' +
      '<button class="btn-round game__home town-back" type="button" aria-label="' + backLabel + '">' + back + "</button>" +
      '<h1 class="game__title town-title">' + title + "</h1>" +
      '<button class="btn-round game__hear town-hear" type="button" aria-label="Hear it again">👂</button>' +
      "</div>";
  }
  function screen(id, cls, html) {
    const s = doc.createElement("section");
    s.id = id;
    s.className = "screen town-screen " + cls;
    s.hidden = true;
    s.innerHTML = html;
    $("screens").appendChild(s);
    s.querySelector(".town-hear").addEventListener("click", () => sayLive(spoken));
    return s;
  }
  function build() {
    if (built || !$("screens")) return;
    built = true;
    // Every level of a world finished: its gold cup, on its door here
    if (global.JoshStickers) global.JoshStickers.cupSets("town", (id) => { const w = worldOf(id); return { won: w ? w.levels.filter((l) => starsOf(w, l) > 0).length : 0, all: w ? w.levels.length : 0 }; });
    hub = screen("screen-town-home", "town-hub",
      bar("🚪", "Back to the front door", "New Worlds") +
      '<div class="town-doors" role="list"></div>' +
      '<button class="reset-stars town-reset" type="button" data-adult="1" aria-label="Grown-ups: start the new worlds over">⚙️ Grown-ups</button>');
    hub.querySelector(".town-back").addEventListener("click", () => { location.hash = ""; });
    hub.querySelector(".town-reset").addEventListener("click", () => {
      if (!global.JoshGate) return;
      global.JoshGate.ask({
        label: "Grown-ups: start the new worlds over",
        msg: "This clears every ⭐ in the new worlds.<br>Type <b>reset</b> to confirm.",
        confirm: () => { resetProgress(); paintHub(); wearCups(); return "The new worlds are fresh again."; },
      });
    });
    for (const w of WORLDS) {
      const h = screen("screen-town-" + w.id, "town-world town-world--" + w.id,
        bar("🏠", "Back to the new worlds", w.name) + '<div class="town-levels" role="list"></div>');
      h.querySelector(".town-back").addEventListener("click", () => { location.hash = "#town-home"; });
      homes[w.id] = h;
    }
    play = screen("screen-town-play", "game town-play",
      bar("🏠", "Back to the levels", "") +
      '<div class="town-prompt" aria-live="polite"></div>' +
      '<div class="town-stage"></div>' +
      '<div class="town-party" hidden>' +
        '<span class="party-pal" aria-hidden="true"><span class="party-pal__who art-fill"></span><span class="party-pal__star">⭐</span></span>' +
        '<button class="btn-big town-again" type="button" aria-label="Play it again">🔁</button>' +
        '<button class="btn-big town-next" type="button" aria-label="Next">▶</button>' +
      "</div>");
    // the level writes emojis; the page shows their pictures (the signs and the party small)
    const T = global.JoshToys;
    if (T && T.things) { T.things(play.querySelector(".town-prompt"), true); T.things(play.querySelector(".town-party"), true); T.things(play.querySelector(".town-stage")); }
    play.querySelector(".town-back").addEventListener("click", () => { const w = cur ? cur.w : lastWorld; location.hash = "#town-" + (w ? w.id : "home"); });
    play.querySelector(".town-again").addEventListener("click", () => { if (cur) start(cur.w, cur.l); });
    play.querySelector(".town-next").addEventListener("click", () => {
      if (!cur) return;
      const i = cur.w.levels.indexOf(cur.l);
      if (i + 1 < cur.w.levels.length) start(cur.w, cur.w.levels[i + 1]);
      else location.hash = "#town-" + cur.w.id;
    });
  }
  function door(cls, icon, name, aria, sub) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = cls + " tap";
    b.setAttribute("role", "listitem");
    b.setAttribute("aria-label", aria);
    b.innerHTML = '<span class="town-door__pic" aria-hidden="true">' + icon + "</span>" +
      '<span class="town-door__name">' + name + "</span>" +
      (sub ? '<span class="town-door__sub" aria-hidden="true">' + sub + "</span>" : "");
    return b;
  }
  function paintHub() {
    const g = hub.querySelector(".town-doors");
    g.innerHTML = "";
    for (const w of WORLDS) {
      const done = w.levels.filter((l) => starsOf(w, l) > 0).length;
      const pic = global.JoshToys ? global.JoshToys.cover("hub", WORLDS.indexOf(w), w.icon) : w.icon;
      const b = door("town-door town-door--world", pic, w.name, w.name + ", " + done + " of " + w.levels.length + " done", "⭐ " + done + " / " + w.levels.length);
      b.style.setProperty("--town-color", w.color || "#fff3c4");
      b.style.setProperty("--edge", global.JoshLogic.darker(w.color || "#fff3c4", 0.78));
      b.dataset.world = w.id;
      b.dataset.cup = "town:" + w.id;
      b.addEventListener("click", () => { location.hash = "#town-" + w.id; });
      g.appendChild(b);
    }
  }
  // The gold cups, once the hub's doors are up (`arrive`: he has just come to it).
  function wearCups(arrive) {
    if (global.JoshStickers) global.JoshStickers.paintCups(hub, arrive);
    if (global.JoshToys && global.JoshToys.wear) global.JoshToys.wear(hub);
  }
  function paintWorld(w) {
    const g = homes[w.id].querySelector(".town-levels");
    if (w.place && global.JoshToys) global.JoshToys.place(w.place, g); // its doors stand where its games are played
    g.innerHTML = "";
    // A world may show something above its doors (the garden shows his
    // garden). It is built from what the world reads, so it is fresh each visit.
    let top = homes[w.id].querySelector(".town-banner");
    if (typeof w.banner === "function") {
      if (!top) { top = doc.createElement("div"); top.className = "town-banner"; g.parentNode.insertBefore(top, g); }
      try { top.innerHTML = w.banner(); } catch (e) { top.innerHTML = ""; }
    } else if (top) top.remove();
    const next = w.levels.find((l) => !starsOf(w, l));
    // a world with only a few levels gives each a bigger door (his phone is tall)
    const rows = Math.ceil(w.levels.length / 2);
    g.className = "town-levels" + (rows <= 3 ? " town-levels--few town-levels--" + rows : "");
    w.levels.forEach((l, i) => {
      const n = starsOf(w, l);
      const pic = n && l.doneIcon ? l.doneIcon : l.icon;
      const gold = goldOf(w, l) && w.goldIcon;
      const b = door("town-door town-door--level" + (n ? " town-door--done" : "") + (l === next ? " town-door--next" : ""),
        pic, l.name, l.name + (n ? ", done" : "") + (gold ? ", " + (w.goldName || "gold") : ""), (i + 1) + (n ? " ⭐" : "") + (gold ? " " + w.goldIcon : ""));
      b.style.setProperty("--town-color", w.color || "#fff3c4");
      b.style.setProperty("--edge", global.JoshLogic.darker(w.color || "#fff3c4", 0.78));
      // a level may name the picture its door wears: [toy, frame] (scripts/toys.js)
      if (l.doorPic && global.JoshToys) {
        const t = global.JoshToys.toy(l.doorPic[0], () => pic), slot = b.querySelector(".town-door__pic");
        const s = global.JoshToys.SHEETS[l.doorPic[0]];
        t.show(l.doorPic[1]);
        t.el.style.width = "calc(" + Math.round(Math.min(108, 84 * s.w / s.h)) + "px * var(--door-k, 1))"; // a tall crane and a wide lorry take the same room
        slot.textContent = "";
        slot.classList.add("town-door__pic--toy");
        if (l.doorPic[0] === "track") slot.classList.add("town-door__pic--tile");
        slot.appendChild(t.el);
      }
      b.dataset.level = l.id;
      b.addEventListener("click", () => { pending = { w, l }; location.hash = "#town-play"; });
      g.appendChild(b);
    });
  }

  // ---- A level ---------------------------------------------------------------------
  let cur = null;     // { w, l, run }
  let pending = null; // the level a door asked for
  let lastWorld = null;
  let run = 0;        // which start() a timer belongs to
  let closed = false; // the level is finished: its board answers nothing
  let hintT = null;
  const stageEl = () => play.querySelector(".town-stage");
  // A small seeded rng per level start (no Math.random: a test can pin it).
  function rngFrom(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  let seedNext = null;
  // A world whose puzzle IS finding the next move (🚂 Train Yard) sets
  // `noAutoHint`: a ring on the right tile after a pause would be the answer.
  let autoHint = true;
  function armHint() {
    if (hintT) clearTimeout(hintT);
    timers.delete(hintT);
    const st = stageEl();
    st.querySelectorAll(".town-hint").forEach((e) => e.classList.remove("town-hint"));
    if (!autoHint) return;
    hintT = later(() => {
      if (closed || !visible(play)) return;
      st.querySelectorAll("[data-correct]").forEach((e) => e.classList.add("town-hint"));
    }, HINT_MS);
  }
  // THE FINISHED LEVEL FITS THE PHONE, party and all. The party's row made a tall level
  // taller than the screen, and scrolling down to it pushed 🏠 up under the Dynamic
  // Island (measured 2026-12: in five of the eight worlds). What has done its work steps
  // aside first (the signs that asked, the level's own ▶); if that is not enough, the
  // board he finished is shown a little smaller. Nothing on it answers any more.
  function fitParty() {
    const s = stageEl(), d = doc.documentElement, over = () => d.scrollHeight - d.clientHeight;
    if (over() <= 0) return;
    play.classList.add("town-play--tight");
    const o = over();
    if (o <= 0) return;
    const h = s.getBoundingClientRect().height, k = Math.max(0.75, (h - o) / h);
    s.style.transformOrigin = "50% 0";
    s.style.transform = "scale(" + k.toFixed(4) + ")";
    s.style.marginBottom = -Math.ceil(h * (1 - k)) + "px";
  }

  // How far a thing stands from its home right now, and the furthest it may go
  // sideways (dx, from home) with everything of it that shows still on the screen:
  // it, its picture (a little wider than it is) and whatever hangs beside it.
  const shiftOf = (el) => { const at = /matrix\(([^)]+)\)/.exec(global.getComputedStyle(el).transform); return at ? at[1].split(",").slice(4).map(Number) : [0, 0]; };
  function inside(el, dx) {
    const tx = shiftOf(el)[0], W = doc.documentElement.clientWidth;
    let left = Infinity, right = -Infinity;
    for (const e of [el, ...el.children, ...el.querySelectorAll(":scope > .tap > .pic")]) {
      const q = e.getBoundingClientRect();
      if (q.width) { left = Math.min(left, q.left - tx); right = Math.max(right, q.right - tx); }
    }
    return Math.max(Math.min(0, 4 - left), Math.min(Math.max(0, W - 4 - right), dx));
  }

  function start(w, l) {
    clearLater();
    autoHint = !w.noAutoHint;
    run += 1;
    closed = false;
    cur = { w, l, run };
    lastWorld = w;
    const me = run;
    play.dataset.done = "0";
    play.querySelector(".town-title").textContent = l.name;
    play.querySelector(".town-party").hidden = true;
    play.className = "screen town-screen game town-play town-play--" + w.id;
    const st = stageEl();
    st.innerHTML = "";
    st.style.cssText = "";
    st.removeAttribute("inert");
    if (w.place && global.JoshToys) global.JoshToys.place(w.place, st);
    else { const was = play.querySelector(":scope > .place"); if (was) was.remove(); }
    const prompt = play.querySelector(".town-prompt");
    prompt.textContent = "";
    spoken = "";
    const seed = seedNext != null ? seedNext : Math.floor(Date.now() % 2147483647);
    seedNext = null;
    const api = {
      stage: st,
      rng: rngFrom(seed),
      reduce,
      live: () => me === run && visible(play),
      // A real picture (toys.js) for the stage: { el, show, play }. `old(frame)`
      // is the drawing that stands in if it never arrives.
      pic(id, old, f) { const t = global.JoshToys.toy(id, old); if (f) t.show(f); return t; },
      later(fn, ms) { return later(() => { if (me === run && visible(play)) fn(); }, ms); },
      prompt(icons, line) { prompt.textContent = icons || ""; spoken = line || ""; sayLive(spoken); },
      say: (t, o) => { if (me === run) sayLive(t, o); },
      sayZh: (t) => { if (me === run) sayLive(t, { lang: "zh-CN" }); },
      // What a thing SOUNDS like (sounds.js), only while this level is on the screen.
      fx(name, opts) { const a = A(); if (a && a.play && me === run && visible(play)) a.play(name, opts); },
      // The ONE writer of data-correct: these are what to tap next.
      next(els) {
        st.querySelectorAll("[data-correct]").forEach((e) => { delete e.dataset.correct; e.classList.remove("town-hint"); });
        for (const e of [].concat(els || [])) if (e) e.dataset.correct = "1";
        armHint();
      },
      // `freq`: the note it says "yes" on, for a count that climbs
      good(el, line, freq) {
        const a = A();
        if (a && me === run) a.goodCue(freq);
        if (el) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
        if (line) this.say(line);
      },
      bump(el, line) {
        const a = A();
        if (a && me === run) a.bumpCue();
        if (el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
        if (line) this.say(line);
        armHint();
      },
      // Move a thing (a wrapper, never the button: .bump and .pop own the
      // button's transform) by dx/dy px; instant under reduced motion.
      // Never past the side of the screen: that pushed the whole page sideways.
      move(el, dx, dy, ms) {
        if (dx) dx = inside(el, dx);
        el.style.transition = reduce() ? "none" : "transform " + (ms == null ? 500 : ms) + "ms ease-in-out";
        el.style.transform = dx || dy ? "translate(" + Math.round(dx) + "px, " + Math.round(dy) + "px)" : "";
      },
      // The move() that puts a's centre on b's (to send a truck to a hole). It is
      // measured from a's HOME, wherever a is now, because that is what move()
      // counts from: the road roller, already out on the road, was sent back to
      // the top of the screen instead of on to the next piece.
      gap(a, b) {
        const s = b.getBoundingClientRect(), r = a.getBoundingClientRect(), [tx, ty] = shiftOf(a);
        return { dx: inside(a, (s.left + s.width / 2) - (r.left - tx + r.width / 2)), dy: (s.top + s.height / 2) - (r.top - ty + r.height / 2) };
      },
      // The level is finished: the board closes (nothing on it answers), the
      // ⭐ is recorded at once, and the party comes after a beat.
      // opts.gold: he did it the hard way (the world says what that is and
      // what it is called: w.goldIcon) — kept on the level's door for good.
      done(cheer, opts) {
        if (me !== run || closed) return;
        closed = true;
        play.classList.add("town-play--closed");
        st.setAttribute("inert", ""); // a picture of what he did now, not a board: nothing on it is a button
        st.querySelectorAll("[data-correct]").forEach((e) => { delete e.dataset.correct; e.classList.remove("town-hint"); });
        S().stars[keyOf(w, l)] = starsOf(w, l) + 1;
        const gold = !!(opts && opts.gold && w.goldIcon);
        if (gold) S().gold[keyOf(w, l)] = 1;
        own.add(keyOf(w, l));
        persist();
        play.dataset.done = "1";
        const a = A();
        if (a) a.winCue();
        try { if (global.JoshEffects && !reduce()) global.JoshEffects.confetti(); } catch (e) { /* ignore */ }
        sayLive(cheer || "You did it!");
        spoken = cheer || "You did it!";
        later(() => {
          if (me !== run) return;
          const p = play.querySelector(".town-party");
          // His buddy has both arms up, and the ⭐ he won is on his shoulder. (The ticket
          // is under the star: beside it, it took the width 🔁 and ▶ need on a 320px
          // phone, where they fell to 68px.)
          const pal = p.querySelector(".party-pal");
          try { pal.querySelector(".party-pal__who").innerHTML = global.JoshBuddy.art(null, true); } catch (e) { /* the star is there */ }
          pal.querySelector(".party-pal__star").innerHTML = "⭐" + (gold ? '<span class="party-pal__gold">' + w.goldIcon + "</span>" : "");
          p.hidden = false;
          const last = w.levels.indexOf(l) === w.levels.length - 1;
          play.querySelector(".town-next").textContent = last ? "🏠" : "▶";
          play.querySelector(".town-next").setAttribute("aria-label", last ? "Back to the levels" : "Next");
          fitParty();
          try { p.scrollIntoView({ block: "nearest", behavior: reduce() ? "auto" : "smooth" }); } catch (e) { /* ignore */ }
          if (global.JoshStickers) global.JoshStickers.giveCup("town:" + w.id, { on: play, to: play.querySelector(".town-back"), live: () => me === run && visible(play), later, say: sayLive, wait: 1300 });
        }, 900);
      },
    };
    try { w.play(api, l); } catch (e) { console.error("New Worlds: " + w.id + "/" + l.id + " failed:", e); }
  }

  // ---- The hammer's echo (the framework's rules, for these screens) --------------
  // A finished board answers nothing, whoever taps. A FINGER's second tap
  // inside 350ms on the same control, or on a control that was not on screen
  // when the first tap began (a door it opened, a step that just appeared), is
  // the echo of one tap he meant. Keyboard and synthetic clicks are never an
  // echo (detail 0 / untrusted): a harness or a demo is not a finger.
  let lastTap = null;
  function onScreenControls(scr) {
    const set = new Set();
    for (const b of scr.querySelectorAll("button")) if (b.getClientRects().length) set.add(b);
    return set;
  }
  doc.addEventListener("click", (e) => {
    const scr = e.target && e.target.closest ? e.target.closest(".town-screen") : null;
    if (!scr) return;
    const ctl = e.target.closest("button");
    const swallow = () => { e.stopImmediatePropagation(); e.preventDefault(); };
    if (closed && scr === play && stageEl().contains(e.target)) { swallow(); return; }
    if (!e.isTrusted || !e.detail) return;
    const t = now();
    if (lastTap && t - lastTap.t < ECHO_MS && (ctl === lastTap.el || (ctl && !lastTap.seen.has(ctl)))) {
      lastTap.t = t; // a hammer streak ends only when the hand pauses
      swallow();
      return;
    }
    lastTap = { t, el: ctl, seen: onScreenControls(doc.body) };
  }, true);

  // ---- Routing (main.js delegates every town-* hash) --------------------------------
  function show(s) {
    for (const x of [hub, play, ...Object.values(homes)]) if (x) x.hidden = x !== s;
    doc.body.classList.add("town-mode");
    s.__shownAt = now();
    global.scrollTo(0, 0);
  }
  const Town = {
    // How many New Worlds levels he has finished (each level counts once).
    starCount() { const st = S().stars; return Object.keys(st).filter((k) => st[k] > 0).length; },
    // How many of a world's levels were done the hard way (its goldIcon).
    goldCount(id) { return Object.keys(S().gold).filter((k) => k.split("/")[0] === id).length; },
    register(def) {
      if (!def || !def.id || worldOf(def.id) || built) return;
      WORLDS.push(def);
    },
    route(id) {
      build();
      if (!hub) return false;
      syncSave();
      if (id === "town-home") {
        if (visible(play)) leavePlay();
        doc.body.classList.remove("in-game");
        paintHub();
        if (global.JoshToys) global.JoshToys.place("glade", hub);
        wearCups(true);
        show(hub);
        spoken = "Pick a world!";
        window.JoshAudio.greet(() => { if (visible(hub)) sayLive(spoken); });
        return true;
      }
      if (id === "town-play") {
        // A level is a minute or two, so a level he left starts over; a bare
        // #town-play opens the first unfinished level of the last world.
        let p = pending;
        pending = null;
        if (!p) { const w = lastWorld || WORLDS[0]; if (!w) return false; p = { w, l: w.levels.find((l) => !starsOf(w, l)) || w.levels[0] }; }
        doc.body.classList.add("in-game");
        show(play);
        start(p.w, p.l);
        return true;
      }
      const w = worldOf(id.replace(/^town-/, ""));
      if (w) {
        if (visible(play)) leavePlay();
        doc.body.classList.remove("in-game");
        paintWorld(w);
        show(homes[w.id]);
        spoken = w.say || ("Welcome to the " + w.name + "!");
        window.JoshAudio.greet(() => { if (visible(homes[w.id])) sayLive(spoken); });
        return true;
      }
      return false;
    },
    onLeave() {
      if (visible(play)) leavePlay();
      clearLater();
      for (const x of [hub, play, ...Object.values(homes)]) if (x) x.hidden = true;
      if (doc.body) doc.body.classList.remove("town-mode");
    },
  };
  function leavePlay() { clearLater(); if (cur) lastWorld = cur.w; cur = null; }
  global.Town = Town;
  global.addEventListener("storage", (e) => {
    if (e.key !== KEY || !syncSave()) return;
    if (visible(hub)) { paintHub(); wearCups(); }
    for (const w of WORLDS) if (visible(homes[w.id])) paintWorld(w);
  });

  // The front door's ✨ wears the worlds inside it.
  doc.addEventListener("DOMContentLoaded", () => {
    try {
      const mark = doc.querySelector("#start-town .cover__old, #start-town .start-tile__art:not(.worn)");
      if (mark && WORLDS.length) {
        mark.innerHTML = '<span class="town-mark">' + WORLDS.slice(0, 4).map((w) => "<span>" + w.icon + "</span>").join("") + "</span>";
        mark.classList.add("town-mark--n" + Math.min(4, WORLDS.length));
      }
    } catch (e) { /* the ✨ stays */ }
  });

  // ---- Test hooks (the __COLOR / __SEEK precedent) ----------------------------------
  global.__TOWN = {
    worlds: () => WORLDS.map((w) => ({ id: w.id, levels: w.levels.map((l) => l.id) })),
    start(wid, lid, opts) {
      const w = worldOf(wid), l = levelOf(w, lid);
      if (!w || !l) return false;
      if (opts && opts.seed != null) seedNext = opts.seed;
      pending = { w, l };
      if (location.hash === "#town-play") { pending = null; start(w, l); } else location.hash = "#town-play";
      return true;
    },
    state: () => (cur ? { world: cur.w.id, level: cur.l.id, done: play.dataset.done === "1", closed } : null),
    save: () => JSON.parse(JSON.stringify(S())),
    reset: () => resetProgress(),
    timers: () => timers.size,
    hintMs: HINT_MS,
  };
})(typeof window !== "undefined" ? window : globalThis);
