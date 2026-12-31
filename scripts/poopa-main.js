// POOPA — a game by JOSH (author and illustrator). The screens (PLAN_POOPA.md):
// #poopa-home (his title, the shelf of books, his credits) and #poopa-play (the
// page, SPIT and BRUSH). main.js routes poopa-* here (try/catch-isolated, like
// the other worlds); never registered in JoshFramework.
//
// Put a finger on the page and Poopa waddles to it. SPIT and BRUSH are the two
// big buttons; a second finger may press them, never must. Kid laws, all on: he
// cannot lose (the BANG is the prize), no timer he can see, every control 76px
// or more, sound off by default and playable muted, and no page ever scrolls.
(function (global) {
  "use strict";
  const doc = global.document;
  const D = global.PoopaData, L = global.PoopaLogic, V = global.PoopaRender;
  if (!doc || !D || !L || !V) return;
  const { PAGES, BOOKS, RULES, SAY } = D;
  const $ = (id) => doc.getElementById(id);
  const now = () => (global.performance && global.performance.now ? global.performance.now() : Date.now());
  const reduce = () => { try { return global.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const KEY = "josh-poopa-v1";
  const ECHO_MS = 350;      // the hammer's second tap
  const LAST = BOOKS.length;

  // ---- The save ---------------------------------------------------------------
  // done: how many times each book was finished (each one is a pyramid) · at:
  // the page he is on, and how dirty his teeth are · seen: he has been shown
  // how · gen: when a grown-up last reset it (a time).
  function freshSave() { return { v: 1, done: {}, at: null, seen: {}, gen: 0 }; }
  const nat = (n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
  // A gen from the future is not a real one (a hand-edited save): never reset.
  const genOf = (g) => (nat(g) && g <= Date.now() + 864e5 ? nat(g) : 0);
  const HOW = ["drag", "spit", "can", "brush"];
  function coerce(text) {
    const s = freshSave();
    let raw = null;
    try { raw = JSON.parse(text); } catch (e) { raw = null; }
    if (!raw || typeof raw !== "object") return s;
    for (let b = 1; b <= LAST; b++) { const n = raw.done && typeof raw.done === "object" ? nat(raw.done[b]) : 0; if (n) s.done[b] = n; }
    s.at = placeOf(raw.at, s);
    for (const k of HOW) if (raw.seen && raw.seen[k] === true) s.seen[k] = true;
    s.gen = genOf(raw.gen);
    return s;
  }
  // a parked page must be one he could have reached
  function placeOf(a, s) {
    if (!a || typeof a !== "object") return null;
    const book = nat(a.book), page = a.page;
    if (!book || book > openTo(s) || !Number.isInteger(page) || page < 0 || page >= PAGES.length) return null;
    const dirt = typeof a.dirt === "number" && a.dirt >= 0 && a.dirt <= 1 ? a.dirt : 0;
    return { book, page, dirt };
  }
  // the books on his shelf: every finished one, and the next
  function openTo(s) { let b = 1; while (b < LAST && s.done[b]) b++; return b; }
  const pyramids = (s) => Object.keys(s.done).reduce((n, k) => n + s.done[k], 0);
  function readStored() { try { return global.localStorage.getItem(KEY); } catch (e) { return null; } }
  let save = coerce(readStored());
  // Two tabs: pyramids only grow, so a write folds in what the other tab
  // stored; the page he is on is this tab's once this tab has played (`mine`).
  // A grown-up's reset in the other tab (a newer gen) wins, keeping only what
  // this tab changed since its last write (`own`).
  let mine = false;
  const own = { done: {}, at: false };
  function adopt(disk) {
    for (const b of Object.keys(own.done)) disk.done[b] = (disk.done[b] || 0) + own.done[b];
    for (const k of HOW) if (save.seen[k]) disk.seen[k] = true;
    if (own.at) disk.at = placeOf(save.at, disk);
    mine = own.at;
    save = disk;
  }
  function syncSave() {
    const disk = coerce(readStored());
    if (disk.gen > save.gen) { adopt(disk); return true; }
    fold(disk);
    return false;
  }
  function fold(disk) {
    for (let b = 1; b <= LAST; b++) { const n = Math.max(save.done[b] || 0, disk.done[b] || 0); if (n) save.done[b] = n; }
    for (const k of HOW) if (disk.seen[k]) save.seen[k] = true;
    if (!mine) save.at = disk.at;
  }
  function persist() {
    const disk = coerce(readStored());
    if (disk.gen > save.gen) adopt(disk); else fold(disk);
    own.done = {}; own.at = false;
    try { global.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode: play on */ }
  }
  function park(at) { save.at = at; mine = own.at = true; persist(); }
  function shown(k) { if (!save.seen[k]) { save.seen[k] = true; persist(); } }
  // Grown-ups only (the ⚙️ under the shelf, through the ONE gate, JoshGate).
  // The ONE wipe: it drops the page parked in memory too, or leaving the
  // screen would save it straight back, and writes without folding.
  function resetProgress(opts) {
    const disk = coerce(readStored());
    const had = [save, disk].some((s) => pyramids(s) || s.at);
    const seen = opts && opts.keepSeen ? Object.assign({}, disk.seen, save.seen) : {};
    const gen = Math.max(Date.now(), save.gen + 1, disk.gen + 1);
    clearLater();
    save = freshSave();
    save.gen = gen;
    save.seen = seen;
    st = null;
    mine = false; own.done = {}; own.at = false;
    try { global.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
    if (home) paintHome();
    return had;
  }

  // ---- Sound: through JoshAudio only, and only while a screen of ours is up ---
  const up = (s) => !!s && !s.hidden && !doc.hidden;
  const visible = () => up(play) || up(home);
  function audioOK() { const a = global.JoshAudio; return !!a && !a.isMuted() && visible(); }
  function say(text) { if (text && audioOK()) global.JoshAudio.say(text); }
  function tone(f, o) { if (audioOK()) global.JoshAudio.tone(f, o); }
  function noise(o) { if (audioOK() && global.JoshAudio.noise) global.JoshAudio.noise(o); }
  const SCALE = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  function giggle(k) { [0, 90, 180, 290].forEach((ms, i) => later(() => tone((k ? 620 : 520) * (1 + (i % 2) * 0.22 - i * 0.03), { type: "triangle", duration: 0.09, gain: 0.16, to: (k ? 760 : 640) }), ms)); }
  const SOUND = {
    // a chomp: a crunch, and a note that climbs as he fills up
    bite(e) { noise({ from: 2600, to: 500, duration: 0.09, gain: 0.3, band: true }); later(() => noise({ from: 1900, to: 400, duration: 0.08, gain: 0.22, band: true }), 90); tone(SCALE[Math.min(SCALE.length - 1, Math.floor((e.n / e.of) * (SCALE.length - 1)))], { type: "square", duration: 0.12, gain: 0.12 }); },
    lastbite() { noise({ from: 2600, to: 400, duration: 0.12, gain: 0.3, band: true }); tone(150, { type: "sawtooth", duration: 2.4, gain: 0.12, to: 620 }); },
    look() { tone(220, { type: "sine", duration: 0.5, gain: 0.2, to: 880 }); },
    spit() { tone(480, { type: "sine", duration: 0.16, gain: 0.24, to: 160 }); noise({ from: 1600, to: 300, duration: 0.1, gain: 0.14 }); },
    born() { tone(200, { type: "sine", duration: 0.13, gain: 0.26, to: 90 }); later(() => tone(660, { type: "triangle", duration: 0.18, gain: 0.2, to: 990 }), 130); later(() => giggle(1), 330); },
    hit() { tone(330, { type: "square", duration: 0.12, gain: 0.14 }); noise({ from: 3000, to: 900, duration: 0.1, gain: 0.16, band: true }); },
    lid() { tone(523, { type: "square", duration: 0.2, gain: 0.14 }); noise({ from: 5000, to: 900, duration: 0.35, gain: 0.22, band: true }); later(() => tone(392, { type: "triangle", duration: 0.2, gain: 0.16 }), 120); },
    shut() { tone(294, { type: "square", duration: 0.09, gain: 0.1 }); },
    splat() { noise({ from: 900, to: 120, duration: 0.18, gain: 0.26 }); tone(170, { type: "sine", duration: 0.14, gain: 0.2, to: 70 }); },
    boing() { tone(180, { type: "triangle", duration: 0.3, gain: 0.24, to: 520 }); later(() => giggle(0), 160); },
    kick() { tone(240, { type: "sine", duration: 0.12, gain: 0.22, to: 420 }); later(() => giggle(1), 90); },
    hop() { tone(420, { type: "sine", duration: 0.14, gain: 0.16, to: 760 }); },
    yuck() { tone(196, { type: "triangle", duration: 0.2, gain: 0.16, to: 150 }); },
    yucky() { tone(247, { type: "triangle", duration: 0.28, gain: 0.18, to: 165 }); },
    tooth(e) { tone(SCALE[Math.min(SCALE.length - 1, 10 - e.left)] * 2, { type: "sine", duration: 0.35, gain: 0.2 }); },
    clean() { [0, 110, 220, 330].forEach((ms, i) => later(() => tone([784, 988, 1175, 1568][i], { type: "sine", duration: 0.4, gain: 0.2 }), ms)); },
    poke() { tone(160 + Math.random() * 60, { type: "sine", duration: 0.12, gain: 0.2, to: 320 }); },
    bang(e) {
      noise({ from: 5200, to: 60, duration: 1.7, gain: 0.55 });
      tone(120, { type: "sawtooth", duration: 1.1, gain: 0.34, to: 34 });
      tone(70, { type: "sine", duration: 1.5, gain: 0.4, to: 30 });
      for (let i = 0; i < (e.last ? 8 : 5); i++) later(() => { noise({ from: 700, to: 120, duration: 0.12, gain: 0.2 }); tone(190 - i * 9, { type: "sine", duration: 0.1, gain: 0.16, to: 80 }); }, 620 + i * 170);
    },
    pyramid() { [392, 392, 392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => later(() => tone(f, { type: "triangle", duration: i === 6 ? 0.8 : 0.2, gain: 0.24 }), [0, 130, 260, 400, 560, 720, 900][i])); },
    full() { [523.25, 659.25, 783.99].forEach((f, i) => later(() => tone(f, { type: "triangle", duration: 0.24, gain: 0.22 }), i * 110)); },
  };

  const timers = new Set();
  function later(fn, ms) {
    const id = global.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function clearLater() { for (const id of timers) global.clearTimeout(id); timers.clear(); }

  // ---- Screens -------------------------------------------------------------------
  let home = null, play = null, stage = null, sceneDraw = null, canvas = null, spitBtn = null, brushBtn = null, partyEl = null;
  let st = null, target = null, rubbing = null, brushAt = null, raf = 0, lastT = 0, acc = 0, pending = null, gunk = null, meter = -1, quick = false, seed = 0, demoT = 0, dressed = false;

  function build() {
    const screens = $("screens");
    if (!screens || $("screen-poopa-home")) return;
    home = doc.createElement("section");
    home.id = "screen-poopa-home";
    home.className = "screen poopa-screen poopa-home";
    home.hidden = true;
    home.innerHTML =
      '<div class="game__bar poopa-bar">' +
        '<button class="btn-round game__home poopa-exit" type="button" aria-label="Back to the front door">🚪</button>' +
        '<span></span>' +
        '<button class="btn-round game__hear poopa-homehear" type="button" aria-label="Hear it again">👂</button>' +
      "</div>" +
      '<h1 class="poopa-title"><span class="sr-only">Poopa, a game by Josh</span></h1>' +
      '<canvas class="poopa-scene" aria-hidden="true"></canvas>' +
      '<div class="poopa-shelf" role="list" aria-label="Poopa books"></div>' +
      '<p class="poopa-tag"><span class="sr-only">Poopa is a very simple game. As you play, it gets harder.</span></p>' +
      '<p class="poopa-credits"><span class="sr-only">Author is Josh. Illustrator is Josh.</span></p>' +
      '<button class="reset-stars poopa-reset" id="poopa-reset" type="button" data-adult="1" aria-label="Grown-ups: start Poopa over">⚙️ Grown-ups</button>';
    screens.appendChild(home);
    home.querySelector(".poopa-exit").addEventListener("click", () => { location.hash = ""; });
    home.querySelector(".poopa-homehear").addEventListener("click", () => { say(SAY.home + " " + SAY.credits); });
    home.querySelector(".poopa-reset").addEventListener("click", () => {
      const G = global.JoshGate;
      if (!G) return;
      G.ask({
        label: "Start Poopa over",
        msg: "Grown-ups: type <b>reset</b> to clear Poopa’s&nbsp;pyramids and start at Book&nbsp;1",
        confirm: () => (resetProgress({ keepSeen: true }) ? "Poopa starts over! ✨" : "Nothing to clear yet."),
      });
    });
    guardEcho(home);
    home.__onHide = stopLoop;

    play = doc.createElement("section");
    play.id = "screen-poopa-play";
    play.className = "screen poopa-screen poopa-play";
    play.hidden = true;
    play.innerHTML =
      '<div class="game__bar poopa-bar">' +
        '<button class="btn-round game__home poopa-back" type="button" aria-label="Back to the Poopa books">🏠</button>' +
        '<h1 class="sr-only poopa-name">Poopa</h1><span class="poopa-count" aria-hidden="true"></span>' +
        '<button class="btn-round game__hear poopa-hear" type="button" aria-label="Hear it again">👂</button>' +
      "</div>" +
      '<div class="poopa-field"><canvas class="poopa-page" role="img" aria-label="Poopa’s page"></canvas></div>' +
      '<div class="poopa-pads">' +
        '<button class="poopa-pad poopa-spit" type="button" aria-label="Spit"></button>' +
        '<button class="poopa-pad poopa-brush" type="button" aria-label="Brush his teeth"></button>' +
      "</div>" +
      '<div class="poopa-party" hidden>' +
        '<p class="poopa-party__by"><span class="sr-only">Author is Josh. Illustrator is Josh.</span></p>' +
        '<div class="poopa-party__row">' +
          '<button class="btn-big poopa-again" type="button" aria-label="Read this book again">🔁</button>' +
          '<button class="btn-big poopa-next" type="button" aria-label="Next book"><span aria-hidden="true">▶</span></button>' +
        "</div>" +
      "</div>" +
      '<p class="sr-only poopa-live" aria-live="polite"></p>';
    screens.appendChild(play);
    canvas = play.querySelector(".poopa-page");
    stage = V.stage(canvas);
    spitBtn = play.querySelector(".poopa-spit");
    brushBtn = play.querySelector(".poopa-brush");
    partyEl = play.querySelector(".poopa-party");
    play.querySelector(".poopa-back").addEventListener("click", () => { location.hash = "#poopa-home"; });
    play.querySelector(".poopa-hear").addEventListener("click", () => { say(lineNow()); demoT = 2.6; });
    play.querySelector(".poopa-again").addEventListener("click", () => { if (st) open(st.book, 0); });
    play.querySelector(".poopa-next").addEventListener("click", () => { if (st) open(nextBook(st.book), 0); });
    // The pads act the moment a finger lands: a second finger on a pad makes no
    // `click` on an iPhone while the first is still steering.
    press(spitBtn, doSpit);
    press(brushBtn, doBrush);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    for (const e of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(e, lift);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    guardEcho(play);
    play.__onHide = leavePlay;
    doc.addEventListener("keydown", key);
    doc.addEventListener("keyup", (e) => { held.delete(e.key); });
    doc.addEventListener("visibilitychange", () => { if (doc.hidden) { held.clear(); rubbing = null; leavePage(); stopLoop(); } else if (up(play) || up(home)) startLoop(); });
    const tile = V.paper();
    if (tile) doc.body.style.setProperty("--poopa-paper", "url(" + tile + ")");
  }
  function press(b, fn) {
    let at = -1e9;
    b.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (now() - Math.max(play.__shownAt || -1e9, play.__changedAt || -1e9) < ECHO_MS) return;
      at = now();
      fn();
    });
    b.addEventListener("click", (e) => { if (now() - at > 700 || e.detail === 0) fn(); });
  }
  // The echo of a double tap lands on the screen that just appeared under the
  // finger: it was not aimed at it. (🏠 is never what just appeared.)
  function guardEcho(el) {
    el.addEventListener("click", (e) => {
      if (!e.isTrusted || e.detail === 0) return;
      const bar = e.target.closest && e.target.closest(".poopa-bar");
      if (now() - Math.max(el.__shownAt || -1e9, bar ? -1e9 : el.__changedAt || -1e9) < ECHO_MS) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }
  // Once his pictures are here: the title, the words, the pads.
  function dress() {
    if (dressed || !V.isReady()) return;
    dressed = true;
    if (V.has("title")) home.querySelector(".poopa-title").appendChild(V.pic("title", 96, "poopa-title__pic"));
    else home.querySelector(".poopa-title .sr-only").className = "poopa-plain";
    if (V.has("tVERY")) {
      home.querySelector(".poopa-tag").appendChild(V.writing([["tIS", "tA", "tVERY"], ["tSIMPLE", "tGAME"], ["tAS", "tYOU", "tPLAY"], ["tIT", "tGETS", "tHARDER"]], 26, "poopa-ink"));
      for (const el of [home.querySelector(".poopa-credits"), play.querySelector(".poopa-party__by")]) el.appendChild(V.writing([["cAUTHOR", "cIS", "cJOSH"], ["cILL", "cIS2", "cJOSH2"]], 26, "poopa-ink"));
    } else for (const el of doc.querySelectorAll(".poopa-tag .sr-only, .poopa-credits .sr-only, .poopa-party__by .sr-only")) el.className = "poopa-plain";
    spitBtn.appendChild(V.pic("glob", 40, "poopa-pad__pic"));
    spitBtn.appendChild(V.wordPic("SPIT", 25, "poopa-pad__word"));
    const t = doc.createElement("span");
    t.className = "poopa-pad__teeth";
    t.setAttribute("aria-hidden", "true");
    t.appendChild(V.pic("tooth", 42, "poopa-pad__pic"));
    gunk = V.pic("gunk2", 34, "poopa-pad__gunk");
    t.appendChild(gunk);
    brushBtn.appendChild(t);
    brushBtn.appendChild(V.wordPic("BRUSH", 25, "poopa-pad__word"));
    sceneDraw = V.scene(home.querySelector(".poopa-scene"));
    paintHome();
    paintPads(true);
  }

  // ---- His shelf ------------------------------------------------------------------
  const nextBook = (b) => (b < LAST ? b + 1 : openTo(save) < LAST ? openTo(save) : 1);
  function paintHome() {
    if (!home) return;
    const shelf = home.querySelector(".poopa-shelf"), top = openTo(save);
    shelf.innerHTML = "";
    const on = save.at ? save.at.book : top;
    // the next book first, so it is always on the first screen
    for (let b = top; b >= 1; b--) {
      const k = doc.createElement("button"), n = save.done[b] || 0, here = !!save.at && save.at.book === b;
      k.type = "button";
      k.className = "poopa-book tap" + (n ? " poopa-book--done" : "") + (b === on ? " poopa-book--next" : "");
      k.dataset.book = String(b);
      k.setAttribute("role", "listitem");
      k.setAttribute("aria-label", "Book " + b + (n ? ", " + (n === 1 ? "one pyramid" : n + " pyramids") : "") + (here && save.at.page > 0 ? ", keep going" : ""));
      if (V.isReady()) {
        const pic = doc.createElement("span");
        pic.className = "poopa-book__pic";
        pic.appendChild(V.pic(BOOKS[b - 1].pic, 44, "poopa-book__what"));
        k.appendChild(V.pic("n" + b, 30, "poopa-book__n"));
        k.appendChild(pic);
        if (n) { const p = doc.createElement("span"); p.className = "poopa-book__won"; for (let i = 0; i < Math.min(3, n); i++) p.appendChild(V.pic("pyramid", 24, "")); k.appendChild(p); }
      } else k.textContent = String(b);
      k.addEventListener("click", () => { pending = { book: b, page: here ? save.at.page : 0, dirt: here ? save.at.dirt : 0 }; location.hash = "#poopa-play"; });
      shelf.appendChild(k);
    }
  }

  // ---- A page of the book ----------------------------------------------------------
  function open(book, page, dirt) {
    clearLater();
    seed = (seed * 48271 + 11 + book * 7 + page) % 2147483647;
    st = L.create(book, page, seed || 1, { dirt: dirt || 0 });
    rubbing = brushAt = null;
    // a finger still on the page keeps steering on the next one
    target = finger != null && at ? { x: at.x, y: at.y, held: true } : null;
    held.clear();
    acc = 0; demoT = 0;
    stage.clear();
    partyEl.hidden = true;
    play.classList.remove("poopa-play--won");
    play.__changedAt = now();
    park({ book, page, dirt: st.dirt });
    if (PAGES[page].num) stage.number(PAGES[page].num);
    paintPads(true);
    describe();
    const mineNow = st;
    later(() => { if (st === mineNow && up(play)) say(opening()); }, 420);
  }
  function opening() {
    const p = PAGES[st.page].id;
    if (p === "1") return SAY.book(st.book) + (st.book > 1 ? BOOKS[st.book - 1].news + " " : "") + (st.book === 1 ? SAY.p1 + (save.seen.drag ? "" : " " + SAY.drag) : SAY.eat);
    if (p === "2") return SAY.p2 + (save.seen.can ? "" : " " + SAY.spit2);
    if (p === "3") return SAY.p3;
    return SAY.back;
  }
  // what 👂 says: the one thing to do now
  function lineNow() {
    if (!st) return "";
    if (!partyEl.hidden) return SAY.pyramid + " " + SAY.credits;
    const a = L.advice(st).do;
    if (a === "rub") return SAY.brush;
    if (a === "brush") return SAY.yucky;
    if (a === "spit") return st.born ? SAY.spit2 : SAY.spit1;
    if (st.phase === "last") return SAY.last;
    if (st.phase === "wobble") return SAY.lastgo;
    if (st.phase === "bang") return SAY.boom;
    return SAY.eat + " " + SAY.drag;
  }
  function describe() {
    if (!st) return;
    const p = PAGES[st.page].id;
    canvas.setAttribute("aria-label", (p === "back" ? "The back page" : "Page " + p) + " of book " + st.book + ". Poopa ate " + st.eaten + " of " + st.need + " pieces of junk.");
  }
  function announce(t) { play.querySelector(".poopa-live").textContent = t; }

  function doSpit() {
    if (!st || !up(play) || stage.busy()) return;
    if (st.phase === "wobble") { L.poke(st); return; }
    if (L.spit(st)) { shown("spit"); if (st.C.length) shown("can"); }
  }
  function doBrush() {
    if (!st || !up(play) || stage.busy()) return;
    if (st.phase === "wobble") { L.poke(st); return; }
    if (st.phase === "brush") { L.dabNext(st); return; }
    if (L.startBrush(st)) { target = null; brushAt = null; demoT = save.seen.brush ? 0 : 3; }
    else if (st.phase === "play") { tone(1568, { type: "sine", duration: 0.2, gain: 0.14 }); say(SAY.clean); }
  }
  // the pads: which one wants pressing, and how yucky his teeth are
  function paintPads(force) {
    if (!st || !gunk) return;
    const a = L.advice(st), g = Math.round(clamp(st.dirt, 0, 1) * 20) / 20;
    if (force || g !== meter) { meter = g; gunk.style.opacity = String(st.yucky ? 1 : g * 0.85); }
    const inert = st.phase !== "play" && st.phase !== "wobble";
    spitBtn.classList.toggle("poopa-pad--go", a.do === "spit");
    brushBtn.classList.toggle("poopa-pad--go", a.do === "brush");
    play.querySelector(".poopa-pads").classList.toggle("poopa-pads--rest", inert);
  }

  // ---- His finger -------------------------------------------------------------------
  function spot(e) { const r = canvas.getBoundingClientRect(); return stage.world(e.clientX - r.left, e.clientY - r.top); }
  let finger = null, at = null, downAt = 0;   // which finger steers, where it is, since when
  function down(e) {
    // (a new FIRST finger means the old one is gone, even if the phone never said so:
    // without this, one lost "up" and Poopa would never follow a finger again)
    if (!st || (finger != null && !e.isPrimary) || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    rubbing = null;
    finger = e.pointerId;
    downAt = now();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const p = at = spot(e);
    // The echo of the tap that opened this page is not aimed at it. But a
    // finger that STAYS down is his: steer() takes it up in a moment.
    if (downAt - Math.max(play.__shownAt || -1e9, play.__changedAt || -1e9) < ECHO_MS || stage.busy()) return;
    if (st.phase === "brush") { startRub(p); return; }
    if (st.phase === "wobble") { L.poke(st); return; }
    target = { x: p.x, y: p.y, held: true };
  }
  function startRub(p) {
    const m = stage.inMouth(p);
    brushAt = { x: p.x, y: p.y, on: true };
    rubbing = { x: m.x, y: m.y, moved: 0 };
    demoT = 0;
  }
  function move(e) {
    if (!st || e.pointerId !== finger) return;
    const p = at = spot(e);
    if (st.phase === "brush") {
      if (!rubbing) startRub(p);
      const m = stage.inMouth(p), d = Math.hypot(m.x - rubbing.x, m.y - rubbing.y);
      const got = L.rub(st, rubbing.x, rubbing.y, m.x, m.y);
      rubbing.moved += d;
      if (got > 0 || d > 3) { scrub(p, got); }
      rubbing.x = m.x; rubbing.y = m.y;
      brushAt = { x: p.x, y: p.y, on: true };
      return;
    }
    if (st.phase !== "play" && st.phase !== "last") return;
    if (!target) target = { held: true };
    target.x = p.x; target.y = p.y; target.held = true;
    shown("drag");
  }
  function lift(e) {
    if (e.pointerId !== finger) return;
    finger = null;
    if (rubbing) {
      if (st && st.phase === "brush" && rubbing.moved < 4 && e.type === "pointerup") { if (L.dab(st, rubbing.x, rubbing.y)) scrub(stage.world(0, 0) && brushAt, 1); }
      rubbing = null;
      if (brushAt) brushAt.on = false;
    }
    if (target) target.held = false;   // he walks on to where the finger was
  }
  let scrubAt = 0;
  function scrub(p, got) {
    if (got > 0) { stage.foam(p.x, p.y); if (!reduce()) stage.foam(p.x, p.y); shown("brush"); }
    if (now() - scrubAt > 95) { scrubAt = now(); noise({ from: 3600, to: 2400, duration: 0.07, gain: got > 0 ? 0.13 : 0.06, band: true }); }
  }

  const held = new Set();
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  function key(e) {
    if (!up(play) || !st || e.altKey || e.ctrlKey || e.metaKey) return;
    if (ARROWS[e.key]) { held.add(e.key); e.preventDefault(); return; }
    if (e.target && e.target.closest && e.target.closest("button")) return;
    if (e.key === " " && !e.repeat) { e.preventDefault(); if (st.phase === "brush") { if (L.dabNext(st)) scrub({ x: 50, y: 70 }, 1); } else doSpit(); }
    if (e.key === "b" && !e.repeat) doBrush();
  }
  function steer() {
    if (held.size && st) {
      let x = 0, y = 0;
      for (const k of held) { x += ARROWS[k][0]; y += ARROWS[k][1]; }
      return { x: st.P.x + x * 14, y: st.P.y + y * 14 };
    }
    if (!target && finger != null && at && now() - downAt > ECHO_MS && (st.phase === "play" || st.phase === "last")) target = { x: at.x, y: at.y, held: true };
    if (target && !target.held && Math.hypot(target.x - st.P.x, target.y - st.P.y) < 1) target = null;
    return target;
  }

  // ---- What just happened ------------------------------------------------------------
  function happen(e) {
    stage.event(e, st);
    if (SOUND[e.t]) SOUND[e.t](e);
    if (e.t === "bite") {
      describe();
      if (!st.born && st.eaten === 2) say(SAY.spit1);
    } else if (e.t === "born") { say(SAY.born); shown("spit"); }
    else if (e.t === "yucky") { say(SAY.yucky); announce(SAY.yucky); }
    else if (e.t === "brush") { play.classList.add("poopa-play--brush"); say(SAY.brush); }
    else if (e.t === "clean") { play.classList.remove("poopa-play--brush"); say(SAY.clean); park({ book: st.book, page: st.page, dirt: 0 }); rubbing = null; }
    else if (e.t === "look" && e.look === "b2") say(SAY.again);
    else if (e.t === "look" && e.look === "super") say(SAY.super);
    else if (e.t === "last") { target = null; say(SAY.last); }
    else if (e.t === "lastbite") { target = null; say(PAGES[st.page].last ? SAY.super : SAY.lastgo); }
    else if (e.t === "bang") {
      // it counts the moment he goes bang, even if he walks away now
      if (PAGES[st.page].last) won(); else park({ book: st.book, page: st.page + 1, dirt: st.dirt });
      announce(SAY.boom);
      later(() => say(PAGES[st.page].last ? SAY.oops : SAY.boom), 500);
    }
    else if (e.t === "pyramid") { say(SAY.pyramid); announce(SAY.pyramid); }
    else if (e.t === "full") pageOver();
    else if (e.t === "finish") party();
  }
  function pageOver() {
    const b = st.book, p = st.page + 1, dirt = st.dirt, was = st;
    if (p >= PAGES.length) return;
    // it is saved the moment the page is over, whatever happens next
    park({ book: b, page: p, dirt });
    later(() => {
      if (st !== was || !up(play)) return;
      stage.turn(() => open(b, p, dirt));
    }, PAGES[st.page].bang || quick ? 40 : 750);
  }
  function won() {
    save.done[st.book] = (save.done[st.book] || 0) + 1;
    own.done[st.book] = (own.done[st.book] || 0) + 1;
    park(null);
  }
  function party() {
    if (!st) return;
    play.classList.add("poopa-play--won");
    play.__changedAt = now();
    const n = nextBook(st.book), b = play.querySelector(".poopa-next");
    b.setAttribute("aria-label", "Next: book " + n);
    b.querySelectorAll("canvas").forEach((c) => c.remove());
    if (V.isReady()) b.appendChild(V.pic("n" + n, 34, "poopa-next__n"));
    partyEl.hidden = false;
    const fx = global.JoshEffects;
    if (fx && fx.confetti && up(play)) fx.confetti();
    later(() => say(SAY.done(pyramids(save)) + " " + SAY.credits), 900);
  }

  // ---- The loop: only while one of our screens is up -----------------------------------
  function startLoop() { if (!raf) { lastT = 0; raf = global.requestAnimationFrame(loop); } }
  function stopLoop() { if (raf) global.cancelAnimationFrame(raf); raf = 0; }
  function loop(t) {
    raf = 0;
    if (!visible()) return;
    const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 1 / 60;
    lastT = t;
    if (up(home)) { if (sceneDraw) sceneDraw(dt); } else if (st && V.isReady()) tick(dt);
    raf = global.requestAnimationFrame(loop);
  }
  function tick(dt) {
    acc += dt;
    while (acc >= L.DT) {
      acc -= L.DT;
      if (stage.busy()) continue;    // the page is turning
      const was = st;
      L.step(st, steer());
      for (const e of L.take(st)) { if (st === was) happen(e); }
      if (st !== was) { acc = 0; break; }
    }
    paintPads(false);
    demoT = Math.max(0, demoT - dt);
    stage.draw(st, dt, extras());
  }
  // The quiet help: the nearest junk hops after a while, and the first time a
  // ghost finger shows him what to do.
  function extras() {
    const o = {}, a = L.advice(st), t = now() / 1000;
    if (st.quiet > RULES.hint || (demoT > 0 && a.do === "eat")) o.hint = a;
    if (st.phase === "brush") {
      o.brush = brushAt;
      if (!brushAt || demoT > 0) { const q = stage.tooth(((st.teeth || []).find((k) => !k.done) || { i: 1 }).i), w = reduce() ? 0 : Math.sin(t * 6) * 9; o.brush = { x: q.x + w, y: q.y + 6, on: false }; }
      return o;
    }
    const show = !target && !held.size && a.do === "eat" && ((!save.seen.drag && st.t > 1.4) || demoT > 0);
    if (show) {
      const j = st.J.find((q) => q.id === a.id);
      if (j) { const u = reduce() ? 1 : clamp(((t * 0.55) % 1) * 1.5, 0, 1), e = u * u * (3 - 2 * u); o.show = { x: st.P.x + (j.x - st.P.x) * e, y: st.P.y + (j.y - st.P.y) * e, a: reduce() ? 0.85 : 0.95 - Math.max(0, u - 0.9) * 6 }; }
    }
    return o;
  }

  // ---- Coming and going ------------------------------------------------------------------
  function leavePage() { if (st && ["bang", "full", "pyramid"].indexOf(st.phase) < 0) park({ book: st.book, page: st.page, dirt: st.dirt }); }
  function leavePlay() {
    leavePage();
    stopLoop();
    clearLater();
    held.clear();
    finger = null; rubbing = null;
    if (target) target.held = false;
    play.classList.remove("poopa-play--brush");
    // a page that was over is over: he comes back to the next one (it is parked)
    if (st && ["bang", "full", "pyramid"].indexOf(st.phase) >= 0) st = null;
  }
  function route(id) {
    if (!home || !play || (id !== "poopa-home" && id !== "poopa-play")) return false;
    if (syncSave()) st = null;       // another tab started Poopa over
    doc.body.classList.add("poopa-mode");
    if (id === "poopa-home") {
      if (!play.hidden) leavePlay();
      play.hidden = true;
      doc.body.classList.remove("in-game");
      dress();
      paintHome();
      home.hidden = false;
      home.__shownAt = now();
      window.JoshAudio.greet(() => { if (up(home)) say(SAY.home); });
    } else {
      home.hidden = true;
      doc.body.classList.add("in-game");
      play.hidden = false;
      play.__shownAt = now();
      dress();
      const go = pending || save.at || { book: openTo(save), page: 0, dirt: 0 };
      pending = null;
      if (!st || st.book !== go.book || st.page !== go.page) open(go.book, go.page, go.dirt);
      else { play.classList.toggle("poopa-play--brush", st.phase === "brush"); paintPads(true); }
    }
    V.load().then(dress);
    startLoop();
    global.scrollTo(0, 0);
    return true;
  }
  // His own title and his own Poopa on the front door, put on when the door is on
  // the screen (main.js asks): a page that opens straight on a game fetches none.
  let doored = false;
  function door() {
    if (doored) return;
    doored = true;
    V.load(["small", "text"]).then(() => {
      const d = $("start-poopa");
      if (!d) return;
      const art = d.querySelector(".start-tile__art"), label = d.querySelector(".start-tile__label");
      art.classList.add("worn"); // (hidden until now: its emoji is not the first thing he sees)
      if (!V.has("title") || !V.has("poopa")) return; // the emoji stays
      art.textContent = "";
      art.appendChild(V.pic("poopa", 90, "poopa-door__him"));
      label.textContent = "";
      label.appendChild(V.pic("title", 60, "poopa-door__title"));
      art.insertAdjacentElement("afterend", label);
      const f = doc.createElement("span");
      f.className = "poopa-door__friends";
      f.setAttribute("aria-hidden", "true");
      for (const k of ["f2", "f3"]) f.appendChild(V.pic(k, 80, ""));
      d.appendChild(f);
    });
  }
  function onLeave() {
    if (play && !play.hidden) leavePlay(); else clearLater();
    stopLoop();
    if (doc.body) doc.body.classList.remove("poopa-mode");
  }
  global.addEventListener("storage", (e) => { 
    if (e.key !== KEY && e.key !== null) return;
    const reset = syncSave();
    if (up(home)) { if (reset) st = null; paintHome(); }   // mid-page, he plays on
  });

  global.PoopaGame = { route, onLeave, door };
  // For the tests: the page he is on, a step at a time.
  global.__POOPA = {
    state: () => st, save: () => save, open, stage: () => stage, ready: () => V.isReady() && dressed,
    quick(on) { quick = on !== false; },
    reset() { resetProgress(); },
    pause() { stopLoop(); },
    resume() { startLoop(); },
    // n steps of the engine and its events, with a finger at p; no clock needed
    run(n, p) { for (let i = 0; i < n && st; i++) { if (stage.busy()) { stage.draw(st, 1 / 60, extras()); continue; } const was = st; L.step(st, p || steer()); for (const e of L.take(st)) if (st === was) happen(e); if (st !== was) break; } if (st) { paintPads(false); stage.draw(st, 1 / 60, extras()); } },
    timers: () => timers.size, running: () => !!raf,
    target: () => target,
  };

  try { build(); } catch (e) { console.error("Poopa: build failed:", e); }
})(typeof window !== "undefined" ? window : null);
