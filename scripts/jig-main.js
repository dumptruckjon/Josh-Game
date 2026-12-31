// 🧩 Puzzle World — the screens (PLAN_PUZZLE.md): #jig-home (the shelf, ten
// puzzle boxes) and #jig-play (the board, the tray of pieces, the party).
// main.js routes jig-* here (try/catch-isolated, like the other worlds); never
// registered in JoshFramework, so his Sticker Book stays as it is.
//
// Two ways to place a piece, both forgiving: DRAG it to its spot, or TAP it
// and tap the spot. JigLogic judges by geometry; a piece only ever locks into
// its own place. Kid laws, all on: no failure (a wrong spot and the piece just
// flies home), no timer, one finger, every control 76px or more, sound off by
// default and playable muted. The play screen never scrolls.
//
// Drawing: the board is one canvas (the faint picture, the empty places, the
// pieces already home); each piece in the tray is its own small canvas, cut
// out of the picture along JigLogic's curves. No filters, no roundRect.
(function (global) {
  "use strict";
  const doc = global.document;
  const D = global.JigData, L = global.JigLogic;
  if (!doc || !D || !L) return;
  const PUZZLES = D.PUZZLES, SAY = D.SAY;
  const $ = (id) => doc.getElementById(id);
  const now = () => (global.performance && global.performance.now ? global.performance.now() : Date.now());
  const reduce = () => { try { return global.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const puzzleOf = (id) => PUZZLES.find((p) => p.id === id) || null;

  const KEY = "josh-jig-v1";
  const ECHO_MS = 350;      // the hammer's second tap
  const DRAG_PX = 8;        // a finger that moved less than this only tapped
  const LIFT = 46;          // the piece rides above the finger, so he can see it
  const MISSES = 3;         // …then its spot glows
  const HINT_MS = 25000;    // a long quiet while: show him one
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

  // ---- The save ---------------------------------------------------------------
  // stars: how many times each puzzle was finished · runs: the pieces placed in
  // a half-built one · demo: he has been shown how · last · gen: when a
  // grown-up last reset it (a time).
  function freshSave() { return { v: 1, stars: {}, runs: {}, demo: false, last: PUZZLES[0].id, gen: 0 }; }
  const nat = (n) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
  // A gen from the future is not a real one (a hand-edited save): never reset.
  const genOf = (g) => (nat(g) && g <= Date.now() + 864e5 ? nat(g) : 0);
  function coerce(text) {
    const s = freshSave();
    let raw = null;
    try { raw = JSON.parse(text); } catch (e) { raw = null; }
    if (!raw || typeof raw !== "object") return s;
    for (const p of PUZZLES) {
      const n = raw.stars && typeof raw.stars === "object" ? nat(raw.stars[p.id]) : 0;
      if (n) s.stars[p.id] = n;
      const r = raw.runs && typeof raw.runs === "object" ? raw.runs[p.id] : null;
      if (!Array.isArray(r)) continue;
      const ok = [...new Set(r.filter((i) => Number.isInteger(i) && i >= 0 && i < L.count(p)))];
      if (ok.length && ok.length < L.count(p)) s.runs[p.id] = ok;
    }
    s.demo = raw.demo === true;
    if (puzzleOf(raw.last)) s.last = raw.last;
    s.gen = genOf(raw.gen);
    return s;
  }
  function readStored() { try { return global.localStorage.getItem(KEY); } catch (e) { return null; } }
  let save = coerce(readStored());
  // Two tabs: ⭐ only grow, so a write folds in what the other tab stored, and
  // a half-built puzzle is this tab's only if this tab played it (`mine`). A
  // grown-up's reset in the other tab (a newer gen) wins, keeping only what
  // this tab changed since its last write (`own`).
  const own = new Set(), mine = new Set();
  function adopt(disk) {
    for (const id of own) for (const k of ["stars", "runs"]) {
      if (save[k][id] != null) disk[k][id] = save[k][id]; else delete disk[k][id];
    }
    disk.demo = disk.demo || save.demo;
    if (st) disk.last = st.p.id;
    mine.clear();
    for (const id of own) mine.add(id);
    save = disk;
  }
  function syncSave() {
    const disk = coerce(readStored());
    if (disk.gen > save.gen) { adopt(disk); return true; }
    fold(disk);
    return false;
  }
  function fold(disk) {
    for (const p of PUZZLES) {
      const n = Math.max(save.stars[p.id] || 0, disk.stars[p.id] || 0);
      if (n) save.stars[p.id] = n;
      if (mine.has(p.id)) continue;
      if (disk.runs[p.id]) save.runs[p.id] = disk.runs[p.id]; else delete save.runs[p.id];
    }
    save.demo = save.demo || disk.demo;
  }
  function persist(id) {
    if (id) { own.add(id); mine.add(id); }
    const disk = coerce(readStored());
    if (disk.gen > save.gen) adopt(disk); else fold(disk);
    own.clear();
    try { global.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode: play on */ }
  }
  // Grown-ups only (the ⚙️ under the shelf, through the ONE gate, JoshGate).
  // The ONE wipe: it drops the puzzle parked in memory too, or leaving the
  // screen would save it straight back, and writes without folding.
  function resetProgress(opts) {
    const disk = coerce(readStored());
    const had = [save, disk].some((s) => Object.keys(s.stars).length || Object.keys(s.runs).length);
    const demo = !!(opts && opts.keepDemo) && (save.demo || disk.demo);
    const gen = Math.max(Date.now(), save.gen + 1, disk.gen + 1);
    clearLater();
    save = freshSave();
    save.gen = gen;
    save.demo = demo;
    st = null;
    own.clear();
    mine.clear();
    try { global.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
    if (home) paintShelf();
    if (global.JoshStickers) global.JoshStickers.clearCups("jig");
    return had;
  }

  // ---- Sound: through JoshAudio only, and only while a screen of ours is up ---
  const up = (s) => !!s && !s.hidden && !doc.hidden;
  const visible = () => up(play) || up(home);
  function audioOK() { const a = global.JoshAudio; return !!a && !a.isMuted() && visible(); }
  function say(text) { if (text && audioOK()) global.JoshAudio.say(text); }
  function cue(name) { const a = global.JoshAudio; if (a && a[name] && visible()) a[name](); }
  function tone(f, o) { if (audioOK()) global.JoshAudio.tone(f, o); }
  function fx(name, o) { if (audioOK() && global.JoshAudio.play) global.JoshAudio.play(name, o); }

  const timers = new Set();
  function later(fn, ms) {
    const id = global.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function cancel(id) { if (id != null) { global.clearTimeout(id); timers.delete(id); } }
  function clearLater() {
    for (const id of timers) global.clearTimeout(id);
    timers.clear();
    hintId = null;
    if (global.JoshStickers) global.JoshStickers.drop(play); // a gold cup still in the air goes with them
    // whatever a cancelled timer would have tidied away goes with it
    hideGhost();
    if (!play) return;
    for (const f of play.querySelectorAll(".jig-fly, .jig-sparkle")) f.parentNode.removeChild(f);
    for (const s of play.querySelectorAll(".jig-slot--no, .jig-slot--new, .jig-slot--here")) s.classList.remove("jig-slot--no", "jig-slot--new", "jig-slot--here");
    if (slotsEl) slotsEl.classList.remove("jig-tray--here");
  }

  // ---- The pictures -------------------------------------------------------------
  const IMG = {};
  const dated = (global.JoshToys && global.JoshToys.dated) || ((u) => u);
  const src = (id, small) => dated("assets/puzzles/" + id + (small ? "-s" : "") + ".jpg");
  // The picture, decoded; if it cannot be had (offline before it was ever
  // stored) the puzzle still plays, on a drawn stand-in.
  function load(p, then) {
    const have = IMG[p.id];
    if (have && have.ok) { then(have.img); return; }
    const img = new Image();
    img.onload = () => { IMG[p.id] = { ok: true, img }; then(img); };
    img.onerror = () => then(null);
    img.src = src(p.id);
  }
  function standIn(p, w, h) {
    const c = doc.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#8fd3ff"); g.addColorStop(0.5, "#ffd98f"); g.addColorStop(1, "#ff9ec4");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "#1f2333"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = Math.round(w * 0.6) + "px sans-serif";
    x.fillText(p.icon, w / 2, h / 2);
    return c;
  }

  // ---- Screens -------------------------------------------------------------------
  let home = null, play = null, field = null, board = null, canvas = null, over = null, slotsEl = null, pileBtn = null, partyEl = null, lid = null, big = null;
  let st = null, pending = null, drag = null, hintId = null, ghost = null, lastTap = -1e9, quietUntil = -1e9;

  function build() {
    const screens = $("screens");
    if (!screens || $("screen-jig-home")) return;
    home = doc.createElement("section");
    home.id = "screen-jig-home";
    home.className = "screen jig-screen jig-home";
    home.hidden = true;
    home.innerHTML =
      '<div class="game__bar jig-bar">' +
        '<button class="btn-round game__home jig-exit" type="button" aria-label="Back to the front door">🚪</button>' +
        '<h1 class="game__title jig-title">Puzzles</h1>' +
        '<button class="btn-round game__hear jig-homehear" type="button" aria-label="Hear it again">👂</button>' +
      "</div>" +
      '<div class="cup-stand" data-cup="jig:all" role="img" aria-label="All the puzzles"></div>' + // his gold cup, once every puzzle is finished
      '<div class="jig-shelf" role="list" aria-label="Puzzles"></div>' +
      '<button class="reset-stars jig-reset" id="jig-reset" type="button" data-adult="1" aria-label="Grown-ups: start the puzzles over">⚙️ Grown-ups</button>';
    screens.appendChild(home);
    home.querySelector(".jig-exit").addEventListener("click", () => { location.hash = ""; });
    home.querySelector(".jig-homehear").addEventListener("click", () => say(SAY.home));
    home.querySelector(".jig-reset").addEventListener("click", () => {
      const G = global.JoshGate;
      if (!G) return;
      G.ask({
        label: "Start the puzzles over",
        msg: "Grown-ups: type <b>reset</b> to clear every puzzle’s&nbsp;⭐ and start them all over",
        confirm: () => (resetProgress({ keepDemo: true }) ? "The puzzles start over! ✨" : "Nothing to clear yet."),
      });
    });
    const shelf = home.querySelector(".jig-shelf");
    for (const p of PUZZLES) {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "jig-card tap";
      b.dataset.puzzle = p.id;
      b.setAttribute("role", "listitem");
      b.innerHTML =
        '<span class="jig-card__pic" aria-hidden="true"><img alt="" data-puzzle="' + p.id + '" width="360" height="480">' +
          '<svg viewBox="0 0 ' + L.W + " " + L.H + '" preserveAspectRatio="none"><path d="' + L.seamsD(p) + '"/></svg></span>' +
        '<span class="jig-card__n" aria-hidden="true">🧩 ' + L.count(p) + "</span>" +
        '<span class="jig-card__star" aria-hidden="true"></span>' +
        '<span class="jig-card__bar" aria-hidden="true"><i></i></span>';
      b.addEventListener("click", () => { pending = p.id; location.hash = "#jig-play"; });
      shelf.appendChild(b);
    }
    guardEcho(home);
    if (global.JoshStickers) global.JoshStickers.cupSets("jig", () => ({ won: PUZZLES.filter((p) => save.stars[p.id] > 0).length, all: PUZZLES.length }));

    play = doc.createElement("section");
    play.id = "screen-jig-play";
    play.className = "screen jig-screen jig-play";
    play.hidden = true;
    play.innerHTML =
      '<div class="game__bar jig-bar">' +
        '<button class="btn-round game__home jig-back" type="button" aria-label="Back to the puzzles">🏠</button>' +
        '<button class="jig-lid tap" type="button" aria-label="Look at the picture on the box"><img alt="" width="360" height="480"></button>' +
        '<button class="btn-round game__hear jig-hear" type="button" aria-label="Hear it again">👂</button>' +
      "</div>" +
      '<h1 class="jig-name"></h1>' +
      '<div class="jig-field"><div class="jig-board" role="img"><canvas></canvas>' +
        '<svg class="jig-over" viewBox="0 0 ' + L.W + " " + L.H + '" aria-hidden="true"></svg></div></div>' +
      '<div class="jig-tray" role="group" aria-label="Puzzle pieces"></div>' +
      '<div class="jig-party" hidden>' +
        '<div class="jig-party__row">' +
          '<span class="party-pal" aria-hidden="true"><span class="party-pal__who art-fill"></span><span class="party-pal__star">⭐</span></span>' +
          '<button class="btn-big jig-again" type="button" aria-label="Build it again">🔁</button>' +
          '<button class="btn-big jig-next" type="button" aria-label="Next puzzle"><span aria-hidden="true">▶</span><img class="jig-next__pic" alt="" width="360" height="480"></button>' +
        "</div>" +
      "</div>" +
      '<button class="jig-big" type="button" hidden aria-label="Back to the pieces"><img alt="" width="1080" height="1440"></button>';
    screens.appendChild(play);
    field = play.querySelector(".jig-field");
    board = play.querySelector(".jig-board");
    canvas = board.querySelector("canvas");
    over = play.querySelector(".jig-over");
    slotsEl = play.querySelector(".jig-tray");
    partyEl = play.querySelector(".jig-party");
    if (global.JoshToys && global.JoshToys.things) global.JoshToys.things(partyEl, true);
    lid = play.querySelector(".jig-lid");
    big = play.querySelector(".jig-big");
    play.querySelector(".jig-back").addEventListener("click", () => { location.hash = "#jig-home"; });
    play.querySelector(".jig-hear").addEventListener("click", () => {
      if (!st) return;
      if (st.won) { say(st.p.cheer); return; }
      say(SAY.how);
      if (st.sel != null) glow(st.sel); else showGhost();
      armHint();
    });
    lid.addEventListener("click", () => {
      if (!st || st.won) return;
      select(null);
      big.hidden = false;
      say(SAY.lid(st.p));
    });
    big.addEventListener("click", () => { big.hidden = true; armHint(); });
    play.querySelector(".jig-again").addEventListener("click", () => { if (st) start(st.p.id, { fresh: true }); });
    play.querySelector(".jig-next").addEventListener("click", () => { if (st) start(nextAfter(st.p.id), {}); });
    board.addEventListener("click", onBoard);
    guardEcho(play);
    play.__onHide = leavePlay;
    global.addEventListener("resize", () => { if (up(play)) fit(); });
    // The iPad slept with a finger down, or the tab went away: put it back.
    doc.addEventListener("visibilitychange", () => { if (doc.hidden) dropBack(); });
  }

  // The echo of a double tap lands on the screen, the board or the party that
  // just appeared under the finger: it was not aimed at it.
  function guardEcho(el) {
    el.addEventListener("click", (e) => {
      if (!e.isTrusted || e.detail === 0) return;
      // what changed inside the screen (the party, the next puzzle) is never
      // under the bar, so 🏠 pressed right after the last piece still works
      const bar = e.target.closest && e.target.closest(".jig-bar");
      if (now() - Math.max(el.__shownAt || -1e9, bar ? -1e9 : el.__changedAt || -1e9) < ECHO_MS) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
  }

  const suggested = () => (PUZZLES.find((p) => !save.stars[p.id]) || PUZZLES[0]).id;
  function nextAfter(id) {
    const k = PUZZLES.findIndex((p) => p.id === id);
    for (let i = 1; i < PUZZLES.length; i++) { const p = PUZZLES[(k + i) % PUZZLES.length]; if (!save.stars[p.id]) return p.id; }
    return PUZZLES[(k + 1) % PUZZLES.length].id;
  }
  function paintShelf() {
    const sug = suggested();
    for (const b of home.querySelectorAll(".jig-card")) {
      const p = puzzleOf(b.dataset.puzzle), n = L.count(p), won = save.stars[p.id] || 0, run = save.runs[p.id];
      b.classList.toggle("jig-card--done", won > 0);
      b.classList.toggle("jig-card--next", p.id === sug);
      b.classList.toggle("jig-card--run", !!run);
      b.querySelector(".jig-card__star").textContent = won ? "⭐" : "";
      b.querySelector(".jig-card__bar i").style.width = (run ? Math.round((run.length / n) * 100) : 0) + "%";
      b.setAttribute("aria-label", p.name.replace(/^the /, "").replace(/^./, (c) => c.toUpperCase()) + ", " + n + " pieces" +
        (run ? ", " + run.length + " placed so far" : "") + (won ? ", finished" : ""));
    }
  }

  // ---- A puzzle -----------------------------------------------------------------------
  function start(id, opts) {
    const p = puzzleOf(id) || PUZZLES[0];
    clearLater();
    dropBack();
    if (opts && opts.fresh) delete save.runs[p.id];
    const placed = save.runs[p.id] || [];
    const g = L.deal(p, placed, slotCount(), save.stars[p.id] || 0);
    st = { p, g, sel: null, miss: {}, won: false, img: null, ready: false, streak: 0 };
    save.last = p.id;
    persist(opts && opts.fresh ? p.id : null);
    play.querySelector(".jig-name").textContent = "Puzzle: " + p.name;
    lid.querySelector("img").src = src(p.id, true);
    big.querySelector("img").src = src(p.id);
    big.hidden = true;
    partyEl.hidden = true;
    slotsEl.hidden = false;
    play.classList.remove("jig-play--won");
    over.innerHTML = "";
    play.__changedAt = now();
    const mineNow = st;
    fit();
    load(p, (img) => {
      if (st !== mineNow) return; // he has gone to another one
      st.img = img;
      st.ready = true;
      fit();
      if (!up(play)) return;
      later(() => {
        if (!up(play) || st !== mineNow) return;
        say(placed.length ? SAY.back(p) : SAY.open(p, L.count(p)) + " " + SAY.how);
        if (!save.demo) showGhost();
      }, 350);
      armHint();
    });
  }

  // ---- Fitting it all on the screen ---------------------------------------------------
  // The tray's shape is the stylesheet's (--jig-slots pieces and the pile);
  // the board is the biggest 3:4 picture the space above it holds.
  function slotCount() {
    const n = play ? parseInt(global.getComputedStyle(play).getPropertyValue("--jig-slots"), 10) : 0;
    return n > 0 ? n : 7;
  }
  function fit() {
    if (!st || !play || play.hidden) return;
    const n = slotCount();
    if (n !== st.g.tray.length) { select(null); L.resize(st.g, n); }
    const fw = field.clientWidth, fh = field.clientHeight;
    if (fw < 60 || fh < 60) return;
    const cw = Math.floor(Math.min(fw, fh * L.W / L.H)), ch = Math.floor(cw * L.H / L.W);
    const dpr = Math.min(3, Math.max(1, global.devicePixelRatio || 1));
    st.k = cw / L.W;      // CSS pixels in one unit
    st.dpr = dpr;
    board.style.width = cw + "px";
    board.style.height = ch + "px";
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    // the picture once, at the size it is shown: every piece is cut from this
    const pic = doc.createElement("canvas");
    pic.width = canvas.width; pic.height = canvas.height;
    const x = pic.getContext("2d");
    x.imageSmoothingQuality = "high";
    if (st.ready) x.drawImage(st.img || standIn(st.p, pic.width, pic.height), 0, 0, pic.width, pic.height);
    st.pic = pic;
    paintBoard();
    paintTray();
  }

  function trace(x, o, s) {
    x.beginPath();
    x.moveTo(o.x * s, o.y * s);
    for (const c of o.segs) x.bezierCurveTo(c[0] * s, c[1] * s, c[2] * s, c[3] * s, c[4] * s, c[5] * s);
    x.closePath();
  }
  // One piece, cut out of the picture with a soft lit edge (light from the
  // upper left, like all of his art).
  function drawPiece(x, i, s) {
    const o = L.outline(st.p, i), t = Math.max(1, s * 1.15);
    x.save();
    trace(x, o, s);
    x.clip();
    x.drawImage(st.pic, 0, 0);
    x.lineJoin = "round";
    x.lineWidth = t * 1.6;
    x.save(); x.translate(t * 0.7, t * 0.7); trace(x, o, s); x.strokeStyle = "rgba(255,255,255,0.55)"; x.stroke(); x.restore();
    x.save(); x.translate(-t * 0.7, -t * 0.7); trace(x, o, s); x.strokeStyle = "rgba(20,16,50,0.4)"; x.stroke(); x.restore();
    x.restore();
    trace(x, o, s);
    x.lineWidth = Math.max(1, s * 0.5);
    x.strokeStyle = "rgba(20,16,50,0.45)";
    x.stroke();
  }
  function paintBoard() {
    const x = canvas.getContext("2d"), s = canvas.width / L.W, w = canvas.width, h = canvas.height;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = "#fffaf0";
    x.fillRect(0, 0, w, h);
    if (st.won) { x.drawImage(st.pic, 0, 0); describe(); return; }
    x.globalAlpha = st.p.ghost;
    x.drawImage(st.pic, 0, 0);
    x.globalAlpha = 1;
    // the empty places: every seam, light beside dark, so it reads on any picture
    for (const [col, lw] of [["rgba(255,255,255,0.85)", 2.2], ["rgba(60,46,110,0.5)", 0.9]]) {
      x.strokeStyle = col;
      x.lineWidth = Math.max(1, lw * s);
      for (let i = 0; i < L.count(st.p); i++) if (st.g.placed.indexOf(i) < 0) { trace(x, L.outline(st.p, i), s); x.stroke(); }
    }
    for (const i of st.g.placed) drawPiece(x, i, s);
    describe();
  }
  function describe() {
    board.setAttribute("aria-label", "The puzzle of " + st.p.name + ": " + st.g.placed.length + " of " + L.count(st.p) + " pieces placed");
  }
  // A piece on a canvas of its own, at the size it has on the board (plus room
  // for its knobs and its shadow). margin: that room, in units. `tight` crops
  // it to the piece's own shape, so in the tray it fills its place.
  const marginOf = (p) => L.reach(p) + 3;
  function pieceCanvas(i, tight) {
    const p = st.p, c = L.cell(p), m = marginOf(p), s = canvas.width / L.W;
    const x0 = L.colOf(p, i) * c.w, y0 = L.rowOf(p, i) * c.h;
    const b = tight ? L.box(p, i, 3) : { x: x0 - m, y: y0 - m, w: c.w + 2 * m, h: c.h + 2 * m };
    const el = doc.createElement("canvas");
    el.className = "jig-piece";
    el.width = Math.ceil(b.w * s);
    el.height = Math.ceil(b.h * s);
    const x = el.getContext("2d");
    x.translate(-b.x * s, -b.y * s);
    // its shadow first (a canvas shadow, not a CSS filter)
    x.save();
    x.shadowColor = "rgba(30,20,70,0.45)";
    x.shadowBlur = 2.2 * s;
    x.shadowOffsetX = 0.6 * s;
    x.shadowOffsetY = 1.4 * s;
    x.fillStyle = "#6b5f8f";
    trace(x, L.outline(p, i), s);
    x.fill();
    x.restore();
    drawPiece(x, i, s);
    return el;
  }
  const pieceSize = () => { const c = L.cell(st.p), m = marginOf(st.p); return { w: (c.w + 2 * m) * st.k, h: (c.h + 2 * m) * st.k }; };

  function paintTray() {
    const g = st.g;
    slotsEl.innerHTML = "";
    if (st.won) return;
    g.tray.forEach((i, k) => slotsEl.appendChild(slotEl(i, k)));
    pileBtn = doc.createElement("button");
    pileBtn.type = "button";
    pileBtn.className = "jig-pile tap";
    pileBtn.innerHTML = '<span class="jig-pile__pic" aria-hidden="true">' + PILE_SVG + '</span><span class="jig-pile__n"></span>';
    pileBtn.addEventListener("click", onPile);
    slotsEl.appendChild(pileBtn);
    paintPile();
  }
  function paintPile() {
    const n = st.g.pile.length;
    pileBtn.querySelector(".jig-pile__n").textContent = "+" + n;
    pileBtn.setAttribute("aria-label", n + " more pieces in the pile. Show other pieces");
    pileBtn.style.visibility = n ? "" : "hidden";
  }
  function slotEl(i, k) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "jig-slot";
    b.dataset.k = String(k);
    if (i == null || !st.ready) {
      b.disabled = true;
      b.className += " jig-slot--empty";
      b.setAttribute("aria-label", "No piece here");
      return b;
    }
    b.dataset.piece = String(i);
    const sel = st.sel === i;
    b.setAttribute("aria-label", "Puzzle piece " + (k + 1));
    b.setAttribute("aria-pressed", String(sel));
    if (sel) b.classList.add("jig-slot--sel");
    b.appendChild(pieceCanvas(i, true));
    b.addEventListener("pointerdown", onDown);
    b.addEventListener("pointermove", onMove);
    b.addEventListener("pointerup", onUp);
    b.addEventListener("pointercancel", onCancel);
    b.addEventListener("lostpointercapture", onCancel);
    // a key or a screen reader has no finger to aim with: the first press
    // picks the piece up, the second puts it in its place
    b.addEventListener("click", (e) => {
      if (e.isTrusted && e.detail !== 0) return;
      if (st.won) return;
      if (st.sel === i) place(i, null); else select(i);
    });
    return b;
  }
  const slotOf = (i) => slotsEl.querySelector('.jig-slot[data-piece="' + i + '"]');

  // ---- Picking up -----------------------------------------------------------------
  function select(i) {
    if (!st) return;
    st.sel = i;
    if (i != null) hideGhost();
    for (const b of slotsEl.querySelectorAll(".jig-slot[data-piece]")) {
      const on = +b.dataset.piece === i;
      b.classList.toggle("jig-slot--sel", on);
      b.setAttribute("aria-pressed", String(on));
    }
    play.classList.toggle("jig-play--holding", i != null);
    if (i != null) { tone(440, { type: "triangle", duration: 0.09, gain: 0.14 }); if ((st.miss[i] || 0) >= MISSES) glow(i); }
  }
  function onDown(e) {
    if (!st || st.won || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    dropBack(); // (a new first finger while a piece is still in the air: the phone lost the "up". That piece goes home)
    // the tap that opened this screen is not a pick. (The echo of the tap that
    // put a piece home lands on the BOARD, never here, so the next piece can be
    // picked up as fast as he likes.)
    const at = Math.min(now(), e.timeStamp > 0 ? e.timeStamp : now());
    if (at - Math.max(play.__shownAt || -1e9, play.__changedAt || -1e9) < ECHO_MS) return;
    const b = e.currentTarget, i = +b.dataset.piece;
    hideGhost();
    clearGlow();
    drag = { id: e.pointerId, i, b, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false, lift: e.pointerType === "mouse" ? 0 : LIFT, fly: null };
    try { b.setPointerCapture(e.pointerId); } catch (err) { /* a test's pointer */ }
    if (global.JoshAudio && global.JoshAudio.unlock) global.JoshAudio.unlock();
    select(i);
    armHint();
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.on) {
      if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < DRAG_PX) return;
      drag.on = true;
      drag.fly = flyer(drag.i);
      drag.b.classList.add("jig-slot--out");
    }
    moveFly(drag.fly, drag.x, drag.y - drag.lift);
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.on) return;                       // a tap: the piece stays picked up
    d.x = e.clientX; d.y = e.clientY;
    const a = unit(d.x, d.y - d.lift), b = unit(d.x, d.y);
    // where the piece is, or where the finger is: a child may mean either
    if (L.near(st.p, d.i, a.x, a.y, L.DROP) || L.near(st.p, d.i, b.x, b.y, L.DROP)) { place(d.i, d.fly); return; }
    const tried = L.inside(a.x, a.y, 0) || L.inside(b.x, b.y, 0);
    flyHome(d);
    if (tried) missed(d.i, true); else select(null);
  }
  function onCancel(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    dropBack();
  }
  function dropBack() {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.fly && d.fly.parentNode) d.fly.parentNode.removeChild(d.fly);
    d.b.classList.remove("jig-slot--out");
  }
  // A screen point in the picture's units.
  function unit(cx, cy) {
    const r = canvas.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * L.W, y: ((cy - r.top) / r.height) * L.H };
  }
  function flyer(i) {
    const el = pieceCanvas(i), z = pieceSize();
    el.className = "jig-fly";
    el.setAttribute("aria-hidden", "true");
    el.style.width = z.w + "px";
    el.style.height = z.h + "px";
    play.appendChild(el);
    return el;
  }
  function moveFly(el, cx, cy, scale) {
    const w = parseFloat(el.style.width), h = parseFloat(el.style.height);
    el.style.transform = "translate(" + (cx - w / 2) + "px," + (cy - h / 2) + "px)" + (scale ? " scale(" + scale + ")" : "");
  }
  function spotPoint(i) {
    const r = canvas.getBoundingClientRect(), m = L.centre(st.p, i);
    return { x: r.left + (m.x / L.W) * r.width, y: r.top + (m.y / L.H) * r.height };
  }
  function flyHome(d) {
    const r = d.b.getBoundingClientRect(), z = pieceSize();
    const fly = d.fly, s = Math.min(1, (r.width - 8) / z.w, (r.height - 8) / z.h);
    if (reduce()) { fly.parentNode.removeChild(fly); d.b.classList.remove("jig-slot--out"); return; }
    fly.classList.add("jig-fly--go");
    moveFly(fly, r.left + r.width / 2, r.top + r.height / 2, s);
    later(() => { if (fly.parentNode) fly.parentNode.removeChild(fly); d.b.classList.remove("jig-slot--out"); }, 260);
  }

  // ---- Putting down ------------------------------------------------------------------
  function onBoard(e) {
    if (!st || st.won || !st.ready) return;
    if (e.isTrusted && now() < quietUntil) return;
    const u = unit(e.clientX, e.clientY);
    if (st.sel == null) {
      // nothing in his hand: the pieces wave
      slotsEl.classList.remove("jig-tray--here");
      void slotsEl.offsetWidth;
      slotsEl.classList.add("jig-tray--here");
      later(() => slotsEl.classList.remove("jig-tray--here"), 700);
      say(SAY.pick);
      armHint();
      return;
    }
    const i = st.sel;
    if (L.near(st.p, i, u.x, u.y, L.TAP)) {
      const fly = flyer(i), r = slotOf(i).getBoundingClientRect();
      moveFly(fly, r.left + r.width / 2, r.top + r.height / 2);
      void fly.offsetWidth;
      place(i, fly);
      return;
    }
    // his double tap on one wrong spot is one try
    if (e.isTrusted && now() - lastTap < ECHO_MS) return;
    lastTap = now();
    missed(i, false);
  }
  // Not that spot: nothing is lost. The piece wiggles and stays in his hand;
  // after three tries its own spot glows.
  function missed(i, dropped) {
    st.miss[i] = (st.miss[i] || 0) + 1;
    st.streak = 0;
    cue("bumpCue");
    const b = slotOf(i);
    if (b) later(() => {
      b.classList.remove("jig-slot--no");
      void b.offsetWidth;
      b.classList.add("jig-slot--no");
      later(() => b.classList.remove("jig-slot--no"), 450);
    }, dropped ? 240 : 0);
    if (st.miss[i] >= MISSES) { glow(i); say(SAY.look); }
    else if (st.miss[i] === 1) say(SAY.tryit);
    armHint();
  }

  function place(i, fly) {
    const g = st.g, k = g.tray.indexOf(i), n = L.count(st.p);
    if (!L.put(g, i)) { if (fly && fly.parentNode) fly.parentNode.removeChild(fly); return; }
    const mineNow = st, won = g.placed.length === n;
    st.sel = null;
    st.miss[i] = 0;
    play.classList.remove("jig-play--holding");
    quietUntil = now() + ECHO_MS;
    clearGlow();
    // recorded at once: leaving mid-flight loses nothing
    if (won) { delete save.runs[st.p.id]; save.stars[st.p.id] = (save.stars[st.p.id] || 0) + 1; }
    else save.runs[st.p.id] = g.placed.slice();
    save.demo = true;
    persist(st.p.id);
    // the next piece takes its place in the tray
    const old = slotsEl.querySelector('.jig-slot[data-k="' + k + '"]');
    if (old) {
      const hadFocus = doc.activeElement === old;
      const nu = slotEl(g.tray[k], k);
      if (g.tray[k] != null) { nu.classList.add("jig-slot--new"); later(() => nu.classList.remove("jig-slot--new"), 500); }
      slotsEl.replaceChild(nu, old);
      if (hadFocus) { const to = nu.disabled ? slotsEl.querySelector(".jig-slot[data-piece]") : nu; if (to) to.focus(); }
    }
    paintPile();
    const land = () => {
      if (fly && fly.parentNode) fly.parentNode.removeChild(fly);
      if (st !== mineNow) return;
      const x = canvas.getContext("2d");
      x.setTransform(1, 0, 0, 1, 0, 0);
      drawPiece(x, i, canvas.width / L.W);
      describe();
      sparkle(i);
      if (won) { win(); return; }
      const left = n - g.placed.length;
      fx("click"); // it snaps in, and the tune climbs
      fx("chime", { freq: SCALE[st.streak % SCALE.length], gain: 0.7 });
      st.streak++;
      if (left === 1) say(SAY.last);
      else if (n >= 12 && g.placed.length === Math.ceil(n / 2)) say(SAY.half);
    };
    if (won) st.won = true;
    if (fly && !reduce()) {
      const s = spotPoint(i);
      fly.classList.remove("jig-fly--go");
      void fly.offsetWidth;
      fly.classList.add("jig-fly--go");
      moveFly(fly, s.x, s.y);
      later(land, 170);
    } else land();
    armHint();
  }

  function sparkle(i) {
    if (reduce()) return;
    const c = L.outline(st.p, i);
    const el = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", L.pathD(c));
    el.setAttribute("class", "jig-sparkle");
    over.appendChild(el);
    later(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 520);
  }
  function glow(i) {
    clearGlow();
    const el = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", L.pathD(L.outline(st.p, i)));
    el.setAttribute("class", "jig-glow");
    over.appendChild(el);
  }
  function clearGlow() { for (const g of over.querySelectorAll(".jig-glow")) g.parentNode.removeChild(g); }

  function onPile(e) {
    if (!st || st.won) return;
    if (e.isTrusted && e.detail !== 0 && now() - (pileBtn.__at || -1e9) < ECHO_MS) return;
    if (!L.more(st.g)) return;
    st.sel = null;
    play.classList.remove("jig-play--holding");
    clearGlow();
    hideGhost();
    const keep = doc.activeElement === pileBtn;
    paintTray();
    pileBtn.__at = now();
    if (keep) pileBtn.focus();
    for (const b of slotsEl.querySelectorAll(".jig-slot[data-piece]")) b.classList.add("jig-slot--new");
    later(() => { for (const b of slotsEl.querySelectorAll(".jig-slot--new")) b.classList.remove("jig-slot--new"); }, 500);
    [392, 440, 523.25].forEach((f, q) => later(() => tone(f, { type: "triangle", duration: 0.1, gain: 0.12 }), q * 60));
    armHint();
  }

  // ---- The party ---------------------------------------------------------------------
  function win() {
    const mineNow = st;
    paintBoard();                      // the seams melt away: the whole picture
    slotsEl.innerHTML = "";
    slotsEl.hidden = true;
    partyEl.hidden = false;
    try { partyEl.querySelector(".party-pal__who").innerHTML = global.JoshBuddy.art(null, true); } catch (e) { /* the star is there */ }
    play.classList.add("jig-play--won");
    play.__changedAt = now();
    const nx = puzzleOf(nextAfter(st.p.id));
    play.querySelector(".jig-next__pic").src = src(nx.id, true);
    play.querySelector(".jig-next").setAttribute("aria-label", "Next puzzle: " + nx.name.replace(/^the /, ""));
    fit();
    cue("winCue");
    if (up(play) && global.JoshEffects) {
      global.JoshEffects.confetti();
      later(() => { if (st === mineNow && up(play)) global.JoshEffects.stars(); }, 700);
    }
    mineNow.p.tune.forEach((f, q) => later(() => tone(f, { type: "triangle", duration: 0.26, gain: 0.2 }), 900 + q * 190));
    say(mineNow.p.cheer);
    if (global.JoshStickers) global.JoshStickers.giveCup("jig:all", { on: play, to: play.querySelector(".jig-back"), live: () => st === mineNow && up(play), later, say, wait: 2600 });
  }

  // ---- Help: the first time, and after a long quiet while ------------------------------
  // The first time, a ghost finger drags one piece home. A hint, never a timer:
  // nothing is lost, and it comes back only after another quiet while.
  function showGhost() {
    hideGhost();
    if (!st || st.won || !st.ready || drag) return;
    const i = target();
    if (i == null) return;
    if (reduce()) { glow(i); return; }
    const b = slotOf(i), r = b.getBoundingClientRect(), s = spotPoint(i);
    const el = doc.createElement("div");
    el.className = "jig-ghost";
    el.setAttribute("aria-hidden", "true");
    const pc = pieceCanvas(i), z = pieceSize();
    pc.style.width = z.w + "px"; pc.style.height = z.h + "px";
    pc.style.marginLeft = -z.w / 2 + "px"; pc.style.marginTop = -z.h / 2 + "px";
    el.appendChild(pc);
    const f = doc.createElement("span");
    f.textContent = "👆";
    el.appendChild(f);
    el.style.setProperty("--x0", r.left + r.width / 2 + "px");
    el.style.setProperty("--y0", r.top + r.height / 2 + "px");
    el.style.setProperty("--x1", s.x + "px");
    el.style.setProperty("--y1", s.y + "px");
    play.appendChild(el);
    if (global.JoshToys && global.JoshToys.things) global.JoshToys.things(f);
    ghost = el;
    later(() => { if (ghost === el) hideGhost(); }, 5200);
  }
  function hideGhost() { if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost); ghost = null; }
  function target() {
    if (st.sel != null) return st.sel;
    const i = st.g.tray.find((v) => v != null);
    return i == null ? null : i;
  }
  function armHint() {
    cancel(hintId);
    hintId = null;
    if (!st || st.won) return;
    hintId = later(() => {
      hintId = null;
      if (!up(play) || !st || st.won || drag || !big.hidden) return;
      const i = target();
      if (i == null) return;
      glow(i);
      const b = slotOf(i);
      if (b) { b.classList.add("jig-slot--here"); later(() => b.classList.remove("jig-slot--here"), 3000); }
    }, HINT_MS);
  }

  function leavePlay() {
    dropBack();
    clearLater();
    if (over) clearGlow();
    if (big) big.hidden = true;
    if (st) st.sel = null;
  }

  // ---- Routing (main.js delegates jig-*) ---------------------------------------------
  const PuzzleWorld = {
    route(id) {
      if (!home || !play) return false;
      if (id === "jig-home") {
        // the ten pictures on the boxes, asked for the first time the shelf is seen
        for (const im of home.querySelectorAll("img[data-puzzle]")) if (!im.getAttribute("src")) im.src = src(im.dataset.puzzle, true);
        if (!play.hidden) leavePlay();
        play.hidden = true;
        doc.body.classList.add("jig-mode");
        doc.body.classList.remove("in-game");
        if (syncSave()) st = null;     // another tab started the puzzles over
        paintShelf();
        if (global.JoshStickers) global.JoshStickers.paintCups(home, true);
        if (global.JoshToys) { global.JoshToys.place("puzzle", home); global.JoshToys.wear(home); }
        home.hidden = false;
        home.__shownAt = now();
        global.scrollTo(0, 0);
        window.JoshAudio.greet(() => { if (up(home)) say(SAY.home); });
        return true;
      }
      if (id === "jig-play") {
        home.hidden = true;
        if (global.JoshToys) global.JoshToys.place("gametable", play); // a puzzle is made on a table
        doc.body.classList.add("jig-mode");
        doc.body.classList.add("in-game");
        play.hidden = false;
        play.__shownAt = now();
        global.scrollTo(0, 0);
        const p = pending;
        pending = null;
        if (syncSave()) st = null;
        start(p || (st && st.p.id) || save.last, {});
        return true;
      }
      return false;
    },
    onLeave() {
      if (play && !play.hidden) leavePlay(); else clearLater();
      if (doc.body) doc.body.classList.remove("jig-mode");
    },
  };
  global.PuzzleWorld = PuzzleWorld;
  global.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    const reset = syncSave();
    if (up(home)) { if (reset) st = null; paintShelf(); }
  });

  // Four toy pieces, the pile's picture and the front door's.
  const MINI = { id: "mini", cols: 2, rows: 2, seed: 5 };
  const miniSvg = (cols) => '<svg viewBox="-6 -6 ' + (L.W + 12) + " " + (L.H + 12) + '" aria-hidden="true">' +
    cols.map((c, i) => '<path d="' + L.pathD(L.outline(MINI, i)) + '" fill="' + c + '" stroke="#ffffff" stroke-width="9" stroke-linejoin="round"/>').join("") + "</svg>";
  const PILE_SVG = miniSvg(["#ff8a5c", "#4fb3ff", "#ffd34d", "#6fd08c"]);

  // ---- Test hooks (the __COLOR / __SEEK precedent) ----------------------------------
  global.__JIG = {
    state: () => (st && up(play) ? { id: st.p.id, sel: st.sel, tray: st.g.tray.slice(), pile: st.g.pile.slice(), placed: st.g.placed.slice(), won: st.won, ready: st.ready, picture: !!st.img, miss: Object.assign({}, st.miss), dragging: !!(drag && drag.on) } : null),
    save: () => JSON.parse(JSON.stringify(save)),
    reset() { resetProgress(); },
    start(id, opts) { start(id, opts || {}); },
    spot: (i) => spotPoint(i),
    slot(i) { const b = slotOf(i); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; },
    lift: LIFT,
    hintMs: HINT_MS,
    timers: () => timers.size,
    ghost: () => !!ghost,
    glows: () => (over ? over.querySelectorAll(".jig-glow").length : 0),
  };

  try { build(); } catch (e) { console.error("Puzzle World: build failed:", e); }
  try {
    const mark = doc.querySelector("#start-jig .cover__old, #start-jig .start-tile__art:not(.worn)");
    if (mark) mark.innerHTML = PILE_SVG;
  } catch (e) { /* the emoji fallback stays */ }
})(typeof window !== "undefined" ? window : globalThis);
