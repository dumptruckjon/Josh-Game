// Josh's Games — launcher + router + boot. Builds the home grid from the game
// registry (window.JoshGames), mounts each game's screen, and switches screens
// via the URL hash (so the phone Back button works and games are deep-linkable
// and testable). Feature-isolated: one broken game can't take down the rest.

(function () {
  const C = window.JoshContent || {};
  const A = window.JoshAudio || { isMuted: () => true, toggle() {} };
  const F = window.JoshFramework;

  // Safari does not put a <canvas> back on the screen when the page it is on is hidden and
  // shown again: it keeps the drawing and paints nothing until something is drawn on it. So
  // POOPA's door was an empty box once he had been anywhere, and his own title, his story and
  // the words on SPIT and BRUSH were gone the second time he opened his game. Whatever is shown
  // again has every canvas in it touched: drawn on with nothing, which changes no dot of it.
  function repaint(at) {
    for (const c of at.tagName === "CANVAS" ? [at] : at.querySelectorAll("canvas")) {
      const x = c.getContext && c.getContext("2d");
      if (!x) continue;
      x.save();
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalCompositeOperation = "source-over";
      x.fillStyle = "rgba(0, 0, 0, 0)";
      x.fillRect(0, 0, c.width, c.height);
      x.restore();
    }
  }
  try {
    new MutationObserver((seen) => {
      const back = [...new Set(seen.map((m) => m.target))].filter((el) => !el.hidden);
      if (back.length) requestAnimationFrame(() => back.forEach(repaint));
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  } catch (e) { /* an engine without it draws as it always did */ }

  // Top-level categories (the home menu). Icons carry the meaning for a non-reader.
  // The home grid's column count follows the screen (3 on a phone, 4 on an
  // iPad, 5 on a wide one), so a fixed count of tiles leaves one or two alone
  // on the last row at some sizes — the World category did exactly that. Each
  // time the grid's size changes, the last row's tiles stretch to fill it (a
  // banner that spans the whole row, like 🌞 Today, is not counted).
  // It writes a style only where the span really changes, and the observer
  // hands the work to a task: clearing every span and setting it again inside
  // the callback changed the grid's height, which re-fired the observer, and
  // WebKit reported "ResizeObserver loop completed" as a page error. A task,
  // not an animation frame: headless WebKit can go a long while without a
  // frame, and the row stayed ragged until one came.
  function fillLastRow(grid) {
    const fit = () => {
      const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length;
      const tiles = [...grid.children].filter((t) => t.classList.contains("tile") && !t.classList.contains("tile--today"));
      const want = tiles.map(() => "");
      const rem = cols < 2 ? 0 : tiles.length % cols;
      if (rem && cols % rem === 0) for (let i = tiles.length - rem; i < tiles.length; i++) want[i] = "span " + (cols / rem);
      else if (rem) want[tiles.length - 1] = "span " + (cols - rem + 1);
      tiles.forEach((t, i) => { if (t.style.gridColumn !== want[i]) t.style.gridColumn = want[i]; });
    };
    fit();
    let queued = false;
    const later = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; fit(); }, 0); };
    if (window.ResizeObserver) new ResizeObserver(later).observe(grid);
    else window.addEventListener("resize", later);
  }

  const CATEGORIES = [
    { id: "numbers", icon: "🔢", title: "Numbers", color: "#5ec8ff" },
    { id: "letters", icon: "🔤", title: "Letters", color: "#ff7ac0" },
    { id: "thinking", icon: "🧠", title: "Thinking", color: "#c77dff" },
    { id: "find", icon: "🔍", title: "Find It", color: "#3ec7c7" },
    { id: "science", icon: "🔬", title: "Science", color: "#7be08a" },
    { id: "play", icon: "🎉", title: "Fun & Play", color: "#ffa64d" },
    { id: "friends", icon: "🤝", title: "Calm & Friends", tile: "Friends", color: "#ff5e7e" },
    { id: "world", icon: "🗺️", title: "World", color: "#4c8dff" },
  ];
  // The home's tiles in the order of their pictures on the `home` sheet.
  const HOME_PICS = [".tile--today", ".tile--surprise", ".tile--stickers"].concat(
    ["numbers", "letters", "thinking", "find", "science", "play", "world", "friends"].map((c) => '[data-cat="' + c + '"]'));
  // Which category each game belongs to. Every registered game MUST appear here
  // (a test fails otherwise, so a new game can't slip in uncategorized).
  const CATEGORY_OF = {
    "count-feed": "numbers", "number-builder": "numbers", "skip-hop": "numbers", "take-away": "numbers",
    "which-more": "numbers", "coin-shop": "numbers", "add-up": "numbers", "number-match": "numbers",
    "clock": "numbers", "place-value": "numbers", "ten-frame": "numbers", "set-clock": "numbers",
    "make-ten": "numbers", "big-add": "numbers", "piggy-bank": "numbers", "number-muncher": "numbers",
    "fair-share": "numbers", "quick-peek": "numbers", "line-hop": "numbers",
    "nickel-trade": "numbers", "double-up": "numbers", "long-short": "numbers",
    "count-down": "numbers", "seesaw": "numbers", "side-count": "numbers",
    "coin-mix": "numbers", "ordinal-line": "numbers", "about-five": "numbers",
    "fruit-graph": "numbers", "full-glass": "numbers", "partner-up": "numbers",
    "number-maker": "numbers", "duck-add": "numbers", "how-tall": "numbers",
    "first-sound": "letters", "rhyme": "letters", "build-word": "letters", "sight-word": "letters",
    "digraph": "letters", "letter-match": "letters", "missing-letter": "letters", "read-zap": "letters",
    "rhyme-train": "letters", "digraph-finish": "letters", "letter-maker": "letters", "name-spell": "letters",
    "read-do": "letters", "listen-answer": "letters", "alpha-train": "letters",
    "end-sound": "letters", "vowel-pick": "letters", "word-family": "letters", "letter-pairs": "letters",
    "sentence-build": "letters", "silly-match": "letters", "abc-dots": "letters",
    "build-word-4": "letters", "blend-sort": "letters",
    "little-letters": "letters", "word-pairs": "letters",
    "rhyme-pairs": "letters", "name-hunt": "letters",
    "word-glue": "letters", "drum-parts": "letters", "robot-talk": "letters",
    "odd-one-out": "thinking", "what-next": "thinking", "shadow-match": "thinking", "order-size": "thinking",
    "memory": "thinking", "order-num": "thinking", "spot-diff": "thinking", "color-number": "thinking",
    "who-is-it": "thinking", "picture-squares": "thinking", "story-order": "thinking", "birds-eye": "thinking",
    "piece-fit": "thinking", "who-hid": "thinking", "copy-beat": "thinking", "opposites": "thinking",
    "pattern-fix": "thinking", "little-matrix": "thinking", "left-right": "thinking",
    "block-count": "thinking", "turn-match": "thinking",
    "copy-grid": "thinking", "mirror-half": "thinking", "peek-copy": "thinking",
    "goes-with": "thinking", "whats-missing": "thinking", "drive-home": "thinking",
    "fits-inside": "thinking", "which-path": "thinking", "curtain-peek": "thinking",
    "find-hero": "find", "find-crowd": "find", "find-count": "find", "dot-dot": "find", "rescue": "find",
    "find-twins": "find", "i-spy": "find", "big-red-one": "find", "web-reveal": "find", "letter-hunt": "find",
    "number-hunt": "find", "star-search": "find", "whose-tracks": "find",
    "more-in-scene": "find", "clue-hunt": "find",
    "category-count": "find", "smallest-hunt": "find", "sandwich-shop": "find",
    "treasure-map": "find",
    "fix-toys": "find", "shape-spy": "find", "hide-seek": "find", "dino-dig": "find",
    "science-sort": "science", "color-sort": "science", "law-sort": "science", "day-night": "science", "hot-cold": "science",
    "solid-match": "science", "magnet-magic": "science", "blue-planet": "science", "continent-match": "science",
    "landform-maker": "science", "plane-shape": "science", "continent-home": "science",
    "plant-animal": "science", "color-mix": "science", "sink-float": "science", "mama-baby": "science",
    "animal-sounds": "science", "night-friends": "science", "fast-slow": "science",
    "who-eats": "science", "body-parts": "science",
    "five-senses": "science", "weather-clues": "science", "who-lives-here": "science", "helper-tools": "science",
    "plant-care": "science",
    "life-cycle": "science", "animal-coats": "science", "food-from": "science",
    "tic-tac-toe": "friends",
    "animals": "play", "bubbles": "play", "peekaboo": "play", "balloon": "play", "music-pad": "play",
    "grow": "play", "thwip-web": "play", "thwip-villains": "play", "dress-me": "play", "seasons": "play",
    "fireworks": "play", "silly-face": "play", "web-swing": "play", "birthday-cake": "play",
    "hatch-egg": "play", "paint-splat": "play", "car-wash": "play",
    "dump-truck": "play", "puppy-love": "play", "buddy-bounce": "play",
    "breathe": "friends", "certificate": "friends", "trace-path": "friends", "team-hop": "friends", "team-build": "friends",
    "team-count": "friends", "team-rocket": "friends", "team-bridge": "friends", "team-treasure": "friends",
    "team-sound-hunt": "friends", "memory-together": "friends", "friend-race": "friends",
    "feelings": "friends", "kind-helpers": "friends", "day-train": "friends",
    "team-story": "friends", "garden": "friends",
    "team-house": "friends", "world-hello": "friends", "team-pizza": "friends", "grandma-helper": "friends",
    "month-train": "friends", "set-table": "friends", "match-all": "find",
    "dress-order": "friends", "story-dice": "friends", "home-hunt": "find",
    "wa-wonders": "world", "wa-map": "world", "china-trip": "world", "flag-friends": "world",
    "where-world": "world", "world-fly": "world", "animal-safari": "world", "usa-map": "world", "china-map": "world", "wa-animals": "world", "ocean-map": "world", "europe-map": "world", "south-america-map": "world", "australia-map": "world", "asia-map": "world", "africa-map": "world", "north-america-map": "world", "india-map": "world",
    "team-puzzle": "friends", "team-song": "friends", "team-balance": "friends",
    "team-copy": "friends", "worry-box": "friends", "thank-you": "friends",
    "tidy-up": "friends",
  };

  // Set by initLauncher once the Sticker Book screen exists; re-syncs every slot
  // + the star meter from JoshProgress. Held at module scope so the router and
  // the grown-ups reset can refresh the book too.
  let refreshStickers = null;

  document.addEventListener("DOMContentLoaded", () => {
    for (const init of [initSound, initStart, initLauncher, initParentGate, initBuddy]) {
      try { init(); } catch (e) { console.error("Josh: init failed:", e); }
    }
  });

  // ---- The front door (#screen-start): five tiles, one per world ----
  // The app opens here. Each tile navigates DIRECTLY to its world — no name
  // gates (removed by request 2026-07): Josh's 200 games, 华丽's 40, the fort,
  // 🕳️ Gobble Hole (2026-09) and 🎲 Game Night (2026-10).
  // Every door wears a real picture (JoshToys.doors), from the first time it is on the
  // screen, so a page that opens on a game fetches none of them.
  if (!window.JoshToys) document.documentElement.classList.add("no-pics"); // the emojis are all there is
  function dressDoors(screen) {
    if (window.JoshToys) window.JoshToys.doors(screen);
    try { if (window.PoopaGame && window.PoopaGame.door) window.PoopaGame.door(); } catch (e) { /* its emoji stays */ }
  }
  function initStart() {
    const screen = document.getElementById("screen-start");
    if (!screen) return;
    // Josh's tile wears his real portrait — the same JoshArt.friend the games use.
    const mark = screen.querySelector("#start-josh .start-tile__art"), face = mark && (mark.querySelector(".cover__old") || mark);
    if (face) {
      const josh = (C.FRIENDS || []).find((f) => f.name === "Josh") || {};
      let art = "";
      try { art = window.JoshArt && window.JoshArt.friend ? window.JoshArt.friend(Object.assign({}, josh.art, { pic: "" })) : ""; } catch (e) { art = ""; }
      if (art) face.innerHTML = art; else face.textContent = josh.emoji || "🧒";
    }
    const wire = (id, hash) => {
      const b = document.getElementById(id);
      if (b) b.addEventListener("click", () => { location.hash = hash; });
    };
    wire("start-poopa", "#poopa-home");
    wire("start-josh", "#home");
    wire("start-hl", "#hl-home");
    wire("start-td", "#td-home");
    wire("start-hole", "#hole-home");
    wire("start-board", "#board-home");
    wire("start-seek", "#seek-home");
    wire("start-color", "#color-home");
    wire("start-jig", "#jig-home");
    wire("start-town", "#town-home");
    wire("home-door", ""); // 🚪 on Josh's home returns to the front door
  }

  // Mount Josh's buddy companion on the home screen (above the game grid).
  function initBuddy() {
    const home = document.getElementById("screen-home");
    const grid = document.getElementById("home-grid");
    if (home && window.JoshBuddy && window.JoshBuddy.mount) window.JoshBuddy.mount(home, grid.firstChild);
  }

  // Register the service worker (PWA / offline). Best-effort; never blocks UI.
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((e) =>
        console.warn("Josh: service worker registration failed:", e)
      );
    });
  }

  // ---- Everything he has won stays on the phone ----
  // His stars, stickers and pyramids live only here, and a phone that is running out of
  // room may clear what a website keeps. An app opened from the home screen can ask to be
  // left out of that; an iPhone just says yes, with no question on the screen. (In a
  // browser's own window some browsers would ask him, so there we do not.)
  try {
    const home = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    if (home && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) { /* a phone too old to be asked */ }

  // ---- Stay current while the app stays open ----
  // A home-screen app that iOS keeps in memory is never reloaded: moving
  // between screens only changes the hash, so it could run an old version for
  // days after a fix ships. When the app comes back to the screen after being
  // away a minute or more, it asks the server which build is current (the
  // `?v=` the deploy stamps on every asset) and, if it is newer, reloads — but
  // only on a menu screen, never in the middle of a game (a pending update
  // waits for him to land on one). Offline, the check simply fails and nothing
  // happens. Locally the build is the literal token, so it never runs.
  const UPDATE_AWAY_MS = 60000;
  const myBuild = (() => {
    const el = document.querySelector('script[src*="scripts/main.js"]');
    const m = el && /[?&]v=([^&]+)/.exec(el.getAttribute("src"));
    return m ? m[1] : null;
  })();
  let awayAt = 0, newerBuild = false;
  function updateSafeHere() {
    return !location.hash || /^#(home|cat-|stickers|today|progress|hole-home|hole-land-|board-home|seek-home|seek-album|color-home|jig-home|poopa-home|town-(?!play)|hl-home|td-home)/.test(location.hash);
  }
  function reloadIfNewer() {
    if (newerBuild && !document.hidden && updateSafeHere()) location.reload();
  }
  function checkForUpdate() {
    if (!myBuild || myBuild === "__" + "BUILD__" || !window.fetch) return;
    fetch("index.html?check=" + Date.now(), { cache: "no-store" })
      .then((r) => (r.ok ? r.text() : ""))
      .then((t) => {
        const m = /scripts\/main\.js\?v=([^"&]+)/.exec(t);
        if (m && m[1] !== myBuild) { newerBuild = true; reloadIfNewer(); }
      })
      .catch(() => { /* offline or blocked: try again next time */ });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) awayAt = Date.now();
    else if (awayAt && Date.now() - awayAt >= UPDATE_AWAY_MS) { awayAt = 0; checkForUpdate(); }
  });
  window.addEventListener("hashchange", reloadIfNewer);
  // A phone keeps the app open for days, so "today" has to be looked at again when
  // he comes BACK, not only when a page is opened: put down on 🌞 Today at bedtime,
  // it still said "All three today!" in the morning. Only the screens that show the
  // day, and by the one router, so each draws itself as it always does.
  let dayShown = "";
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { dayShown = todayKey(); return; }
    if (dayShown && dayShown !== todayKey() && /^#(today|progress|board-home|board-night|td-home)$/.test(location.hash)) route();
    dayShown = "";
  });

  // ---- Grown-ups: the ONE type-the-word parent gate (the kid worlds) ----
  // A box that ONLY accepts the word "reset" (any case); nothing else does
  // anything. Josh's ⭐ reset (below) and Gobble Hole's reset both ask through
  // JoshGate.ask, so the two can never disagree on what unlocks them, how a
  // wrong word is shown, or how the grown-up is told it worked (RULE 7: one
  // owner — the fort's own reset is an adult dialog in its own overlay
  // system). Its buttons are marked data-adult: exempt from the kid ≥75px
  // audit, and deliberately small and quiet so a preschooler ignores them.
  // A request is { label, msg, confirm } — `confirm` runs only on the word,
  // and returns the line the toast shows.
  let gate = null, gateReq = null;
  function gateEl() {
    if (gate) return gate;
    const overlay = document.createElement("div");
    overlay.className = "gate";
    overlay.hidden = true;
    overlay.dataset.adult = "1";
    overlay.innerHTML =
      '<div class="gate__box" role="dialog" aria-modal="true" aria-label="Reset">' +
        '<p class="gate__msg"></p>' +
        '<input class="gate__input" type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="Type the word reset" />' +
        '<p class="gate__err" hidden>That’s not the word. Type <b>reset</b>.</p>' +
        '<div class="gate__row">' +
          '<button class="gate__cancel" type="button" data-adult="1">Cancel</button>' +
          '<button class="gate__ok" type="button" data-adult="1">OK</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    const input = overlay.querySelector(".gate__input");
    const err = overlay.querySelector(".gate__err");
    const box = overlay.querySelector(".gate__box");

    function close() { overlay.hidden = true; gateReq = null; }
    function toast(msg) {
      const t = document.createElement("div");
      t.className = "gate__done";
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 1600);
    }
    function submit() {
      if (input.value.trim().toLowerCase() === "reset") {
        const req = gateReq;
        close();
        let msg = "";
        try { msg = req && req.confirm ? req.confirm() : ""; } catch (e) { console.error("Josh: reset failed:", e); }
        if (msg) toast(msg);
      } else {
        err.hidden = false;
        box.classList.remove("bump"); void box.offsetWidth; box.classList.add("bump");
        try { input.select(); } catch (e) { /* ignore */ }
      }
    }

    overlay.querySelector(".gate__ok").addEventListener("click", submit);
    overlay.querySelector(".gate__cancel").addEventListener("click", close);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } });
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); }); // tap the dim area to cancel
    gate = overlay;
    return gate;
  }
  function askGate(req) {
    const g = gateEl();
    gateReq = req;
    g.querySelector(".gate__box").setAttribute("aria-label", req.label);
    g.querySelector(".gate__msg").innerHTML = req.msg;
    g.querySelector(".gate__err").hidden = true;
    const input = g.querySelector(".gate__input");
    input.value = "";
    g.hidden = false;
    setTimeout(() => { try { input.focus(); } catch (e) { /* ignore */ } }, 30);
  }
  window.JoshGate = { ask: askGate };

  // ---- Grown-ups: reset Josh's ⭐ badges (through the gate above) ----
  // A small, discreet button (marked data-adult so it is exempt from the kid
  // ≥75px audit — it is deliberately small so a preschooler ignores it).
  // Clearing removes every josh-won-* flag and its ⭐ badge.
  function clearStars() {
    // Clears JOSH's stars only. 华丽's progress (josh-won-hl-*) is deliberately
    // preserved — her collection is hers, not part of Josh's reset.
    let n = 0;
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf("josh-won-") === 0 && k.indexOf("josh-won-hl-") !== 0) keys.push(k);
      }
      keys.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
      n = keys.length;
    } catch (e) { /* localStorage may be unavailable */ }
    document.querySelectorAll(".screen:not(.hl-screen) .tile__badge, #home-grid .tile__badge").forEach((b) => b.remove());
    document.querySelectorAll("#screen-stickers .sticker-slot.is-won").forEach((s) => s.classList.remove("is-won"));
    if (typeof refreshStickers === "function") refreshStickers();
    window.JoshStickers.paintNew(); // nothing he has not won can be new
    window.JoshStickers.clearCups();
    return n;
  }

  function initParentGate() {
    const home = document.getElementById("screen-home");
    if (!home) return;

    const btn = document.createElement("button");
    btn.id = "reset-stars";
    btn.className = "reset-stars";
    btn.type = "button";
    btn.dataset.adult = "1"; // exempt from the kid tap-size audit (adult-only control)
    btn.setAttribute("aria-label", "Grown-ups: reset stars");
    btn.textContent = "⚙️ Grown-ups";
    home.appendChild(btn);

    // 📊 Read-only, so no gate: it changes nothing. Quiet like the reset, so a
    // preschooler passes it by; a tap he does make just shows a page of
    // numbers with a 🏠 home.
    const prog = document.createElement("button");
    prog.id = "progress-btn";
    prog.className = "reset-stars";
    prog.type = "button";
    prog.dataset.adult = "1";
    prog.setAttribute("aria-label", "Grown-ups: how Josh is doing");
    prog.textContent = "📊 Progress";
    prog.addEventListener("click", () => { location.hash = "#progress"; });
    home.insertBefore(prog, btn);

    gateEl(); // built now, so the page is the same at load as it always was
    btn.addEventListener("click", () => askGate({
      label: "Reset stars",
      msg: "Grown-ups: type <b>reset</b> to clear all&nbsp;⭐",
      confirm: () => (clearStars() ? "Stars cleared! ✨" : "No stars to clear."),
    }));
  }

  // ---- Big sound on/off toggle (off by default) ----
  function initSound() {
    const btn = document.getElementById("sound-toggle");
    if (!btn) return;
    function upd() {
      const m = A.isMuted();
      btn.textContent = m ? "🔇" : "🔊";
      btn.setAttribute("aria-label", m ? "Sound is off. Tap to turn sound on." : "Sound is on. Tap to turn sound off.");
      btn.setAttribute("aria-pressed", String(!m));
      if (window.JoshToys && window.JoshToys.marks) window.JoshToys.marks(btn.parentNode);
    }
    upd();
    btn.addEventListener("click", () => { A.toggle(); upd(); });
    // A big button makes a small click as it goes down: every door, tile and round button, in
    // every world. Not what lies on a game's board (each thing there has a sound of its own),
    // not a button that has just made one, and not in Poopa, whose sounds are Josh's to choose,
    // or the fort.
    const BOARD = '.game__stage *, .screen[id$="-play"] :not(.btn-round), .screen[id^="screen-td"] *, .screen[id^="screen-poopa"] *, [data-adult]';
    if (!A.asked) return;
    let before = 0;
    window.addEventListener("click", () => { before = A.asked(); }, true);
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("button, a");
      if (b && b.isConnected && !b.matches(BOARD) && A.asked() === before) A.play("click", { gain: 0.4 });
    });
  }

  // ---- Launcher: category tiles -> per-category game grids -> games ----
  function wonAlready(id) {
    if (window.JoshProgress) return window.JoshProgress.isWon(id);
    try { return localStorage.getItem("josh-won-" + id) === "1"; } catch (e) { return false; }
  }
  function addBadge(tile) {
    if (tile && !tile.querySelector(".tile__badge")) {
      const s = document.createElement("span");
      s.className = "tile__badge";
      s.setAttribute("aria-hidden", "true");
      s.textContent = "⭐";
      tile.appendChild(s);
    }
  }
  function markTileWon(id) { addBadge(document.querySelector('.tile[data-go="' + id + '"]')); }

  function gameTile(def) {
    const tile = document.createElement("button");
    tile.className = "tile tap";
    tile.type = "button";
    tile.dataset.go = def.id;
    tile.setAttribute("role", "listitem");
    tile.setAttribute("aria-label", def.title);
    tile.innerHTML = '<span class="tile__icon" aria-hidden="true"></span><span class="tile__label"></span>';
    tile.querySelector(".tile__icon").textContent = def.icon;
    tile.querySelector(".tile__icon").dataset.pic = def.id; // its own picture, put on when the shelf is opened
    tile.querySelector(".tile__label").textContent = def.title;
    tile.addEventListener("click", () => { location.hash = "#" + def.id; });
    if (wonAlready(def.id)) addBadge(tile);
    return tile;
  }

  function initLauncher() {
    const screens = document.getElementById("screens");
    const grid = document.getElementById("home-grid");
    if (!screens || !grid || !F) return;
    // 华丽's hidden games (def.hl) share the registry + framework but NEVER
    // appear in Josh's menus, Surprise pool, or Sticker Book — hl-main.js
    // builds her own shell. Screens are still built for ALL games below.
    const allGames = window.JoshGames || [];
    const games = allGames.filter((g) => !g.hl);

    // Group games by category; record each game's category on its def so the
    // in-game Home button can return to the right category screen.
    const byCat = {};
    games.forEach((def) => {
      const cat = CATEGORY_OF[def.id] || "";
      def.cat = cat;
      if (cat) (byCat[cat] = byCat[cat] || []).push(def);
    });

    // Home: a "Surprise!" tile + one big tile per category.
    const surprise = document.createElement("button");
    surprise.className = "tile tile--surprise tap";
    surprise.type = "button";
    surprise.setAttribute("role", "listitem");
    surprise.setAttribute("aria-label", "Surprise game");
    surprise.innerHTML = '<span class="tile__icon" aria-hidden="true">🎲</span><span class="tile__label">Surprise!</span>';
    surprise.addEventListener("click", () => {
      const g = games[Math.floor(Math.random() * games.length)];
      if (g) location.hash = "#" + g.id;
    });
    grid.appendChild(surprise);

    // 🌞 Today: three games for TODAY, one Numbers, one Letters and one more,
    // picked by JoshLogic.todayPicks from the date (see buildToday below).
    const todayTile = document.createElement("button");
    todayTile.className = "tile tile--today tap";
    todayTile.type = "button";
    todayTile.setAttribute("role", "listitem");
    todayTile.setAttribute("aria-label", "Today's three games");
    todayTile.innerHTML = '<span class="tile__icon" aria-hidden="true">🌞</span><span class="tile__label">Today</span>';
    todayTile.addEventListener("click", () => { location.hash = "#today"; });
    // FIRST, as a banner: his buddy and Today share the top row.
    grid.insertBefore(todayTile, grid.firstChild);

    // A Sticker Book tile: opens a scrapbook that fills as Josh wins games.
    const stickersTile = document.createElement("button");
    stickersTile.className = "tile tile--stickers tap";
    stickersTile.type = "button";
    stickersTile.setAttribute("role", "listitem");
    stickersTile.setAttribute("aria-label", "Sticker book");
    stickersTile.innerHTML = '<span class="tile__icon" aria-hidden="true">📖</span><span class="tile__label">Stickers</span>';
    stickersTile.addEventListener("click", () => { location.hash = "#stickers"; });
    grid.appendChild(stickersTile);

    CATEGORIES.forEach((cat) => {
      const list = byCat[cat.id] || [];
      if (!list.length) return;

      const tile = document.createElement("button");
      tile.className = "tile tile--cat tap";
      tile.type = "button";
      tile.dataset.cat = cat.id;
      tile.setAttribute("role", "listitem");
      tile.setAttribute("aria-label", cat.title);
      tile.style.setProperty("--cat-color", cat.color);
      tile.style.setProperty("--edge", window.JoshLogic.darker(cat.color));
      tile.innerHTML = '<span class="tile__icon" aria-hidden="true"></span><span class="tile__label"></span>';
      tile.querySelector(".tile__icon").textContent = cat.icon;
      tile.querySelector(".tile__label").textContent = cat.tile || cat.title;
      tile.addEventListener("click", () => { location.hash = "#cat-" + cat.id; });
      grid.appendChild(tile);

      // A screen holding this category's games.
      const screen = document.createElement("section");
      screen.className = "screen category";
      screen.id = "screen-cat-" + cat.id;
      screen.hidden = true;
      const bar = document.createElement("div");
      bar.className = "game__bar";
      const back = document.createElement("button");
      back.className = "btn-round game__home";
      back.type = "button";
      back.setAttribute("aria-label", "Home");
      back.textContent = "🏠";
      back.addEventListener("click", () => { location.hash = "#home"; });
      const title = document.createElement("h2");
      title.className = "game__title";
      const mark = document.createElement("span"); // the same picture its tile wears
      mark.className = "title__pic"; mark.dataset.pic = "home:" + HOME_PICS.indexOf('[data-cat="' + cat.id + '"]'); mark.setAttribute("aria-hidden", "true");
      mark.textContent = cat.icon;
      title.append(mark, " " + cat.title);
      bar.append(back, title, document.createElement("span"));
      const cgrid = document.createElement("div");
      cgrid.className = "home-grid";
      cgrid.style.setProperty("--edge", cat.color); // his games stand on their shelf's color
      list.forEach((def) => cgrid.appendChild(gameTile(def)));
      screen.append(bar, cgrid);
      screens.appendChild(screen);
    });
    fillLastRow(grid);
    // The home's own pictures (tools/cover-art.py, `home`): each one is the same
    // thing its emoji was, because the picture is how he finds his way.
    HOME_PICS.forEach((sel, n) => {
      if (window.JoshToys) window.JoshToys.dress(grid.querySelector(sel + " .tile__icon"), "home", n);
    });

    // Build the actual game screens — for EVERY registered game, Josh's and
    // 华丽's alike (the framework owns all game screens; only tiles differ).
    allGames.forEach((def) => { screens.appendChild(F.buildGameScreen(def)); });

    // ---- Sticker Book: a scrapbook with one slot per game ----
    // Every win "plops" that game's signature sticker (from JoshStickers) into
    // its slot, and a star meter shows how full the book is — turning the
    // invisible josh-won flags into something Josh can flip through.
    buildStickerBook(screens, games);
    buildToday(screens, games, byCat);
    buildProgress(screens, games, allGames);

    // Live-badge a game the moment it's first beaten, and fill its sticker slot.
    window.addEventListener("josh-won", (e) => {
      if (!e.detail || !e.detail.id) return;
      todayWon(e.detail.id);
      markTileWon(e.detail.id);
      const slot = document.querySelector('.sticker-slot[data-sticker="' + e.detail.id + '"]');
      if (slot) slot.classList.add("is-won"); // it is stuck in before his eyes when he opens the book (JoshStickers.open)
      if (typeof refreshStickers === "function") refreshStickers();
      window.JoshStickers.paintNew();
    });

    window.JoshStickers.paintNew();
    window.addEventListener("hashchange", route);
    route();
  }

  // ---- 🌞 Today: three games a day, played as a little set ----
  // The day's three are FROZEN when the day is first opened (josh-today), so
  // beating one cannot reshuffle the others under him. A game opened from here
  // comes back here (its 🏠 is pointed at #today while it is played from the
  // set), its tile wears a ✅ once it is won today, and finishing all three is
  // a party. Storage can throw in private mode: the set still works for the
  // visit, it just is not remembered.
  let todayDefs = {}, todayFrom = null, todayState = null, todayCheered = false;
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function todayLoad(byCat) {
    const day = todayKey();
    if (todayState && todayState.day === day) return todayState;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem("josh-today") || "null"); } catch (e) { saved = null; }
    const valid = saved && saved.day === day && Array.isArray(saved.ids) && Array.isArray(saved.done) &&
      saved.ids.length === 3 && saved.ids.every((id) => todayDefs[id]);
    if (valid) {
      todayState = { day, ids: saved.ids, done: saved.done.filter((id) => saved.ids.indexOf(id) >= 0) };
    } else {
      const L = window.JoshLogic;
      const ids = L && L.todayPicks ? L.todayPicks(day, byCat, wonAlready) : [];
      todayState = { day, ids, done: [] };
      todaySave();
    }
    todayCheered = todayState.done.length === todayState.ids.length;
    return todayState;
  }
  function todaySave() {
    try { localStorage.setItem("josh-today", JSON.stringify(todayState)); } catch (e) { /* private mode */ }
  }
  function todayWon(id) {
    if (!todayState || todayState.day !== todayKey()) return;
    if (todayState.ids.indexOf(id) < 0 || todayState.done.indexOf(id) >= 0) return;
    todayState.done.push(id);
    todaySave();
  }
  let paintToday = () => {};
  function buildToday(screens, games, byCat) {
    games.forEach((g) => { todayDefs[g.id] = g; });
    // The picker takes IDS per category; the launcher's byCat holds the game
    // objects themselves.
    const idsByCat = {};
    Object.keys(byCat).forEach((c) => { idsByCat[c] = byCat[c].map((g) => g.id); });
    const screen = document.createElement("section");
    screen.className = "screen today";
    screen.id = "screen-today";
    screen.hidden = true;
    const bar = document.createElement("div");
    bar.className = "game__bar";
    const back = document.createElement("button");
    back.className = "btn-round game__home";
    back.type = "button";
    back.setAttribute("aria-label", "Home");
    back.textContent = "🏠";
    back.addEventListener("click", () => { location.hash = "#home"; });
    const title = document.createElement("h2");
    title.className = "game__title";
    title.textContent = "🌞 Today";
    bar.append(back, title, document.createElement("span"));
    const tgrid = document.createElement("div");
    tgrid.className = "home-grid today__grid";
    const party = document.createElement("div");
    party.className = "today__party";
    party.hidden = true;
    party.innerHTML = '<span class="today__partyIcon" aria-hidden="true">🎉</span><span class="today__partyText">All three today!</span>';
    screen.append(bar, tgrid, party);
    screens.appendChild(screen);
    paintToday = () => {
      const st = todayLoad(idsByCat);
      tgrid.textContent = "";
      st.ids.forEach((id) => {
        const def = todayDefs[id];
        if (!def) return;
        const done = st.done.indexOf(id) >= 0;
        const tile = document.createElement("button");
        tile.className = "tile tap today__tile" + (done ? " is-done" : "");
        tile.type = "button";
        tile.dataset.today = id;
        tile.style.setProperty("--edge", (CATEGORIES.find((c) => c.id === def.cat) || CATEGORIES[0]).color);
        tile.setAttribute("role", "listitem");
        tile.setAttribute("aria-label", def.title + (done ? ", done" : ""));
        tile.innerHTML = '<span class="tile__icon" aria-hidden="true"></span><span class="tile__label"></span>' +
          (done ? '<span class="today__done" aria-hidden="true">✅</span>' : "");
        tile.querySelector(".tile__icon").textContent = def.icon;
        tile.querySelector(".tile__icon").dataset.pic = id;
        tile.querySelector(".tile__label").textContent = def.title;
        tile.addEventListener("click", () => { todayFrom = id; location.hash = "#" + id; });
        tgrid.appendChild(tile);
      });
      if (window.JoshToys) { window.JoshToys.place("garden", screen); window.JoshToys.wear(tgrid); }
      const all = st.ids.length > 0 && st.done.length === st.ids.length;
      party.hidden = !all;
      if (all && !todayCheered) {
        todayCheered = true;
        try { if (window.JoshEffects && window.JoshEffects.confetti) window.JoshEffects.confetti(); } catch (e) { /* ignore */ }
        try { if (window.JoshAudio && window.JoshAudio.say) window.JoshAudio.say("You did all three today!"); } catch (e) { /* ignore */ }
      }
    };
  }

  // ---- 📊 Grown-ups: how is he getting on? ----
  // ONE read-only page for the grown-up, reached from a quiet button beside
  // the ⚙️ reset. It writes NOTHING and owns no storage: every number is read
  // from the save that already owns it (JoshProgress for the ⭐, Word Cards'
  // two still-learning piles and its stories, Gobble Hole's and Game Night's
  // own saves), each through a coercion, because a hand-edited or half-written
  // save must show a smaller number, never a broken page. Counts are derived —
  // a total is the registry's or the world's own data, never a literal.
  let paintProgress = () => {};
  // When each area was last opened, for the 📊 page: ONE key per area
  // (josh-last-<area>), each written only by that area's own entrance, so no
  // two writers ever share a key. Word Cards writes its own from its page.
  function markLast(area) {
    try { localStorage.setItem("josh-last-" + area, String(Date.now())); } catch (e) { /* private mode */ }
  }
  function lastSeen(area, now) {
    const v = parseInt(progRead("josh-last-" + area), 10);
    if (!(v > 0) || v > now + 60000) return "not yet";
    const day = (t) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
    const n = Math.round(day(now) - day(v));
    return n <= 0 ? "today" : n === 1 ? "yesterday" : n + " days ago";
  }
  function progRead(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; }
  }
  function progStrings(key) {
    const v = progRead(key);
    return Array.isArray(v) ? v.filter((x, i) => typeof x === "string" && x && v.indexOf(x) === i) : [];
  }
  function progressData(games, allGames) {
    const cats = CATEGORIES.map((c) => {
      const mine = games.filter((g) => CATEGORY_OF[g.id] === c.id);
      return { icon: c.icon, title: c.title, won: mine.filter((g) => wonAlready(g.id)).length, total: mine.length };
    });
    const hl = allGames.filter((g) => g.hl);
    const out = {
      josh: { won: games.filter((g) => wonAlready(g.id)).length, total: games.length, cats },
      huali: { won: hl.filter((g) => wonAlready(g.id)).length, total: hl.length },
      words: progStrings("wc-pile"),
      chars: progStrings("wc-hzpile"),
      stories: progStrings("wc-story-done").length,
      units: null,
      gobble: null,
      night: null,
      seek: null,
      color: null,
      jig: null,
      poopa: null,
    };
    // His class's units, from Word Cards' own record (wc-hz-seen) through the
    // ONE shared rule and checker (HzUnits), so this page and the unit pages in
    // Word Cards always count the same characters as known.
    try {
      const HU = window.HzUnits;
      if (HU && HU.UNITS) {
        const raw = progRead("wc-hz-seen");
        const rec = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
        const pile = out.chars;
        out.units = HU.UNITS.map((u, n) => {
          const chars = HU.unitChars(n), t = { n: n + 1, total: chars.length, known: 0, shaky: 0 };
          chars.forEach((h) => {
            const s = HU.stateOf(Object.prototype.hasOwnProperty.call(rec, h) ? HU.cleanEntry(rec[h]) : null, pile.indexOf(h) >= 0);
            if (s === "known") t.known += 1; else if (s === "shaky") t.shaky += 1;
          });
          return t;
        });
      }
    } catch (e) { /* the page still shows the rest */ }
    try {
      const HD = window.HoleData;
      if (HD && HD.SCENES) {
        const g = progRead("josh-gobble-v1");
        const done = g && g.done && typeof g.done === "object" ? g.done : {};
        out.gobble = { won: HD.SCENES.filter((sc) => done[sc.id] === true).length, total: HD.SCENES.length };
      }
    } catch (e) { /* the page still shows the rest */ }
    try {
      const BD = window.BoardData;
      if (BD && BD.BOXES) {
        const b = progRead("josh-board-v1");
        const done = b && b.done && typeof b.done === "object" ? b.done : {};
        let n = 0;
        BD.BOXES.forEach((box) => { const k = done[box.id]; if (typeof k === "number" && isFinite(k) && k > 0) n += Math.floor(k); });
        out.night = n;
      }
    } catch (e) { /* the page still shows the rest */ }
    try {
      const SD = window.SeekData;
      if (SD && SD.PLACES) {
        const k = progRead("josh-seek-v1");
        const st = k && k.stars && typeof k.stars === "object" ? k.stars : {};
        out.seek = { won: SD.PLACES.filter((p) => typeof st[p.id] === "number" && st[p.id] > 0).length, total: SD.PLACES.length };
      }
    } catch (e) { /* the page still shows the rest */ }
    try {
      const CD = window.ColorData;
      if (CD && CD.PAGES) {
        const k = progRead("josh-color-v1");
        const st = k && k.stars && typeof k.stars === "object" ? k.stars : {};
        out.color = { won: CD.PAGES.filter((p) => typeof st[p.id] === "number" && st[p.id] > 0).length, total: CD.PAGES.length };
      }
    } catch (e) { /* the page still shows the rest */ }
    try {
      const JD = window.JigData;
      if (JD && JD.PUZZLES) {
        const k = progRead("josh-jig-v1");
        const st = k && k.stars && typeof k.stars === "object" ? k.stars : {};
        out.jig = { won: JD.PUZZLES.filter((p) => typeof st[p.id] === "number" && st[p.id] > 0).length, total: JD.PUZZLES.length };
      }
    } catch (e) { /* the page still shows the rest */ }
    try {
      const PD = window.PoopaData;
      if (PD && PD.BOOKS) {
        const k = progRead("josh-poopa-v1");
        const dn = k && k.done && typeof k.done === "object" ? k.done : {};
        out.poopa = { won: PD.BOOKS.filter((b, i) => typeof dn[i + 1] === "number" && dn[i + 1] > 0).length, total: PD.BOOKS.length };
      }
    } catch (e) { /* the page still shows the rest */ }
    return out;
  }
  function buildProgress(screens, games, allGames) {
    const screen = document.createElement("section");
    screen.className = "screen progress";
    screen.id = "screen-progress";
    screen.hidden = true;
    const bar = document.createElement("div");
    bar.className = "game__bar";
    const back = document.createElement("button");
    back.className = "btn-round game__home";
    back.type = "button";
    back.setAttribute("aria-label", "Home");
    back.textContent = "🏠";
    back.addEventListener("click", () => { location.hash = "#home"; });
    const title = document.createElement("h2");
    title.className = "game__title";
    title.textContent = "📊 How Josh is doing";
    bar.append(back, title, document.createElement("span"));
    const body = document.createElement("div");
    body.className = "progress__body";
    screen.append(bar, body);
    screens.appendChild(screen);

    function card(heading) {
      const c = document.createElement("section");
      c.className = "progress__card";
      const h = document.createElement("h3");
      h.className = "progress__h";
      h.textContent = heading;
      c.appendChild(h);
      body.appendChild(c);
      return c;
    }
    function line(parent, text, cls) {
      const p = document.createElement("p");
      p.className = "progress__line" + (cls ? " " + cls : "");
      p.textContent = text;
      parent.appendChild(p);
      return p;
    }
    function bar2(parent, label, n, total) {
      const row = document.createElement("div");
      row.className = "progress__row";
      const l = document.createElement("span");
      l.className = "progress__label";
      l.textContent = label;
      const track = document.createElement("span");
      track.className = "progress__track";
      track.setAttribute("aria-hidden", "true");
      const fill = document.createElement("span");
      fill.className = "progress__fill";
      fill.style.width = (total ? Math.round((n / total) * 100) : 0) + "%";
      track.appendChild(fill);
      const v = document.createElement("span");
      v.className = "progress__num";
      v.textContent = n + " / " + total;
      row.append(l, track, v);
      parent.appendChild(row);
    }
    function chips(parent, list, lang) {
      const wrap = document.createElement("div");
      wrap.className = "progress__chips";
      list.forEach((w) => {
        const c = document.createElement("span");
        c.className = "progress__chip";
        if (lang) c.lang = lang;
        c.textContent = w;
        wrap.appendChild(c);
      });
      parent.appendChild(wrap);
    }

    paintProgress = () => {
      const d = progressData(games, allGames);
      body.textContent = "";
      const now = Date.now();
      const g = card("⭐ Josh's games");
      line(g, d.josh.won + " of " + d.josh.total + " games won", "progress__big");
      line(g, "Last played: " + lastSeen("games", now), "progress__last");
      d.josh.cats.forEach((c) => bar2(g, c.icon + " " + c.title, c.won, c.total));

      const w = card("🃏 Word Cards");
      line(w, d.words.length ? "Still learning (missed in 👂 Hear it, find it):" :
        "No English words on the still-learning pile.");
      if (d.words.length) chips(w, d.words);
      line(w, d.chars.length ? "Chinese still learning (missed in 配对 or 听一听, or helped in 写字):" :
        "No Chinese characters on the still-learning pile.");
      if (d.chars.length) chips(w, d.chars, "zh-CN");
      if (d.units) {
        line(w, "📘 His class's Chinese units — known means right first time on " +
          window.HzUnits.HZ_KNOWN + " different days:");
        d.units.forEach((u) => {
          bar2(w, "📘 Unit " + u.n, u.known, u.total);
          if (u.shaky) line(w, "Unit " + u.n + ": " + u.shaky + " more still being learned", "progress__last");
        });
      }
      line(w, "📚 Stories read to The End: " + d.stories);
      line(w, "Last opened: " + lastSeen("words", now), "progress__last");

      const o = card("🌍 The other worlds");
      if (d.gobble) bar2(o, "🕳️ Gobble Hole places", d.gobble.won, d.gobble.total);
      line(o, "🕳️ Gobble Hole last played: " + lastSeen("gobble", now), "progress__last");
      if (d.night !== null) line(o, "🎲 Game Night: " + d.night + (d.night === 1 ? " game" : " games") + " finished");
      line(o, "🎲 Game Night last played: " + lastSeen("night", now), "progress__last");
      if (d.seek) bar2(o, "🔍 Seek & Find places", d.seek.won, d.seek.total);
      line(o, "🔍 Seek & Find last played: " + lastSeen("seek", now), "progress__last");
      if (d.color) bar2(o, "🎨 Color Book pages", d.color.won, d.color.total);
      line(o, "🎨 Color Book last played: " + lastSeen("color", now), "progress__last");
      if (d.jig) bar2(o, "🧩 Puzzles", d.jig.won, d.jig.total);
      line(o, "🧩 Puzzles last played: " + lastSeen("jig", now), "progress__last");
      if (d.poopa) bar2(o, "Poopa books", d.poopa.won, d.poopa.total);
      line(o, "Poopa last played: " + lastSeen("poopa", now), "progress__last");
      bar2(o, "华丽's games", d.huali.won, d.huali.total);
      screen.dataset.won = String(d.josh.won);
    };
  }

  // Build the #screen-stickers scrapbook and wire refreshStickers().
  function buildStickerBook(screens, games) {
    const ST = window.JoshStickers;
    const screen = document.createElement("section");
    screen.className = "screen stickers";
    screen.id = "screen-stickers";
    screen.hidden = true;

    const bar = document.createElement("div");
    bar.className = "game__bar";
    const back = document.createElement("button");
    back.className = "btn-round game__home";
    back.type = "button";
    back.setAttribute("aria-label", "Home");
    back.textContent = "🏠";
    back.addEventListener("click", () => { location.hash = "#home"; });
    const title = document.createElement("h2");
    title.className = "game__title";
    title.textContent = "📖 My Stickers";
    bar.append(back, title, document.createElement("span"));

    // The meter and the slots come from JoshStickers, the ONE owner of the
    // book's DOM — 华丽's book builds hers through the same two helpers.
    const meter = ST.meter();
    const cups = ST.cupShelf(CATEGORIES.map((c) => ({ key: c.id, title: c.title, icon: c.icon, hash: "#cat-" + c.id,
      pic: "home:" + HOME_PICS.indexOf('[data-cat="' + c.id + '"]') })));

    const sgrid = document.createElement("div");
    sgrid.className = "sticker-grid";
    games.forEach((def) => {
      let art = "";
      try { art = ST.artFor(def); } catch (e) { art = ""; }
      sgrid.appendChild(ST.slot(def, art, {
        html: true,
        onLocked: () => { if (A.say) A.say("Play to win this one!"); },
      }));
    });

    screen.append(bar, meter.el, cups.el, sgrid);
    screens.appendChild(screen);

    refreshStickers = function () {
      const total = games.length;
      let won = 0;
      games.forEach((def) => {
        const slot = sgrid.querySelector('.sticker-slot[data-sticker="' + def.id + '"]');
        const isWon = wonAlready(def.id);
        if (slot) slot.classList.toggle("is-won", isWon);
        if (isWon) won += 1;
      });
      meter.set(won, total, "⭐");
      cups.paint();
      screen.dataset.won = String(won);
    };
    refreshStickers();
  }

  // The Color Book's screens: exactly these two hashes (Josh's games color-sort,
  // color-number and color-mix share the "color-" prefix and must stay games).
  const COLOR_WORLD = /^color-(home|play)$/;

  // A menu with a bar of its own takes the mute into it, as a game does. Asked of
  // the screen that is UP after routing, so a new world's shelf inherits it. The
  // front door has no bar, 华丽's screens and the fort dress their own.
  function route() {
    openScreen();
    const up = [...document.querySelectorAll(".screen")].find((s) => !s.hidden);
    const bar = up && !up.matches(".hl-screen, .td-screen") && up.querySelector(".game__bar");
    document.body.classList.toggle("nav-bar", !!bar && !document.body.classList.contains("in-game"));
    const door = document.getElementById("screen-start");
    document.body.classList.toggle("at-door", !!door && !door.hidden); // (the title lies on the scene there)
    // the bar's round buttons wear their pictures
    if (up && window.JoshToys && window.JoshToys.marks) window.JoshToys.marks(up);
    // …and what a menu writes ("⭐ 3 / 12", "🔬 Science") wears its picture as it does in a
    // game. Josh's Poopa is all his own drawing; the front door writes no emoji.
    if (up && window.JoshToys && window.JoshToys.things && !document.body.classList.contains("in-game") && !up.matches(".poopa-screen, #screen-start")) window.JoshToys.things(up, true);
    if (bar) bar.classList.toggle("game__bar--four", bar.children.length > 2 && bar.lastElementChild.matches("button, a"));
  }
  function openScreen() {
    const id = (location.hash || "").replace(/^#/, "");
    const home = document.getElementById("screen-home");
    // The sticky top bar is the one element on screen 100% of the time, and it
    // said "Josh's Games" in every world — English, in Josh's blue, inside
    // 华丽's red-gold world, for the only person here who reads. route() is
    // the ONE writer: it already knows which world it is entering, so the name
    // can never go stale the way a per-world init would (the junk-#hl-* hash
    // lesson). The fort hides the bar entirely, so it needs no branch.
    try {
      const brand = document.querySelector(".brand");
      if (brand) {
        const hl = window.HualiContent;
        brand.textContent = id.indexOf("hl-") === 0 && hl && hl.BRAND ? hl.BRAND : "Josh's Games";
      }
    } catch (e) { /* ignore */ }
    // AUDIT: leaving a screen must actually STOP it — clear its api.later timers
    // (via __onHide) and cancel any in-flight utterance, or the hidden game keeps
    // narrating over the new one (screens are hidden, never detached, so
    // isConnected guards can't help).
    document.querySelectorAll(".screen").forEach((s) => {
      if (!s.hidden && s.__onHide) { try { s.__onHide(); } catch (e) { /* ignore */ } }
    });
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    document.querySelectorAll(".screen").forEach((s) => { s.hidden = true; });

    // Leaving 🕳️ Gobble Hole for anywhere else parks its run and drops its
    // theme. This runs BEFORE the fort's branch returns, so walking from one
    // delegated world straight into the other still leaves the first cleanly.
    if (id.indexOf("hole-") !== 0) {
      try { if (window.GobbleHole && window.GobbleHole.onLeave) window.GobbleHole.onLeave(); } catch (e) { /* ignore */ }
    }

    // …and 🎲 Game Night likewise: leaving parks its game in progress.
    if (id.indexOf("board-") !== 0) {
      try { if (window.GameNight && window.GameNight.onLeave) window.GameNight.onLeave(); } catch (e) { /* ignore */ }
    }

    // …and 🔍 Seek & Find: leaving parks its half-found picture.
    if (id.indexOf("seek-") !== 0) {
      try { if (window.SeekFind && window.SeekFind.onLeave) window.SeekFind.onLeave(); } catch (e) { /* ignore */ }
    }

    // …and ✨ New Worlds: leaving a level starts it over next time.
    if (id.indexOf("town-") !== 0) {
      try { if (window.Town && window.Town.onLeave) window.Town.onLeave(); } catch (e) { /* ignore */ }
    }

    // …and 🎨 Color Book: leaving keeps its half-painted page in the save.
    if (!COLOR_WORLD.test(id)) {
      try { if (window.ColorBook && window.ColorBook.onLeave) window.ColorBook.onLeave(); } catch (e) { /* ignore */ }
    }

    // …and 🧩 Puzzle World: leaving keeps its half-built puzzle in the save.
    if (id.indexOf("jig-") !== 0) {
      try { if (window.PuzzleWorld && window.PuzzleWorld.onLeave) window.PuzzleWorld.onLeave(); } catch (e) { /* ignore */ }
    }

    // …and Poopa: leaving keeps the page he is on in the save.
    if (id.indexOf("poopa-") !== 0) {
      try { if (window.PoopaGame && window.PoopaGame.onLeave) window.PoopaGame.onLeave(); } catch (e) { /* ignore */ }
    }

    // 🏰 the fort (Dad's TD world, opened from the front door — no gate).
    // JonTD.route handles every known td-* hash; an unknown one falls through
    // to the front door. Leaving the fort pauses its game loop and drops the
    // theme. The try/catch isolation stays: a fort failure can never break
    // Josh's site.
    if (id.indexOf("td-") === 0) {
      try {
        if (window.JonTD && window.JonTD.route && window.JonTD.route(id)) return;
      } catch (e) { /* fort failure must never break Josh's site */ }
      location.hash = "";
      return;
    }
    try { if (window.JonTD && window.JonTD.onLeave) window.JonTD.onLeave(); } catch (e) { /* ignore */ }

    // 🕳️ Gobble Hole (a hole-eating game, PLAN_GOBBLE.md): GobbleHole.route
    // handles every known hole-* hash; an unknown one falls through to the
    // front door. Isolated like the fort: its failure can never break the site.
    if (id.indexOf("hole-") === 0) {
      markLast("gobble");
      try {
        if (window.GobbleHole && window.GobbleHole.route && window.GobbleHole.route(id)) return;
      } catch (e) { /* a Gobble failure must never break Josh's site */ }
      location.hash = "";
      return;
    }

    // 🎲 Game Night (board games, PLAN_BOARD.md): GameNight.route handles
    // every known board-* hash; an unknown one falls through to the front
    // door. Isolated: its failure can never break Josh's site.
    if (id.indexOf("board-") === 0) {
      markLast("night");
      try {
        if (window.GameNight && window.GameNight.route && window.GameNight.route(id)) return;
      } catch (e) { /* a Game Night failure must never break Josh's site */ }
      location.hash = "";
      return;
    }

    // 🔍 Seek & Find (a look-and-find world): SeekFind.route handles every
    // known seek-* hash; an unknown one falls through to the front door.
    // Isolated: its failure can never break Josh's site.
    if (id.indexOf("seek-") === 0) {
      markLast("seek");
      try {
        if (window.SeekFind && window.SeekFind.route && window.SeekFind.route(id)) return;
      } catch (e) { /* a Seek & Find failure must never break Josh's site */ }
      location.hash = "";
      return;
    }

    // 🎨 Color Book (color by number, PLAN_COLOR.md): ColorBook.route handles
    // its two screens. NOT every color-* hash: Josh's own games color-sort,
    // color-number and color-mix share the prefix, and a prefix match sent
    // them to the Color Book (which bounced them to the front door).
    // Isolated: its failure can never break Josh's site.
    if (COLOR_WORLD.test(id)) {
      markLast("color");
      try {
        if (window.ColorBook && window.ColorBook.route && window.ColorBook.route(id)) return;
      } catch (e) { /* a Color Book failure must never break Josh's site */ }
      location.hash = "";
      return;
    }

    // 🧩 Puzzle World (jigsaws, PLAN_PUZZLE.md): PuzzleWorld.route handles
    // every known jig-* hash; an unknown one falls through to the front door.
    // Isolated: its failure can never break Josh's site.
    if (id.indexOf("jig-") === 0) {
      markLast("jig");
      try {
        if (window.PuzzleWorld && window.PuzzleWorld.route && window.PuzzleWorld.route(id)) return;
      } catch (e) { /* a Puzzle World failure must never break Josh's site */ }
      location.hash = "";
      return;
    }

    // POOPA (Josh's own game, PLAN_POOPA.md): PoopaGame.route handles every
    // known poopa-* hash; an unknown one falls through to the front door.
    // Isolated: its failure can never break the rest of the site.
    if (id.indexOf("poopa-") === 0) {
      markLast("poopa");
      try {
        if (window.PoopaGame && window.PoopaGame.route && window.PoopaGame.route(id)) return;
      } catch (e) { /* a Poopa failure must never break Josh's site */ }
      location.hash = "";
      return;
    }

    // ✨ New Worlds (small worlds on trial, PLAN_TOWN.md): Town.route handles
    // every known town-* hash; an unknown one falls through to the front door.
    // Isolated: its failure can never break Josh's site.
    if (id.indexOf("town-") === 0) {
      try {
        if (window.Town && window.Town.route && window.Town.route(id)) return;
      } catch (e) { /* a New Worlds failure must never break Josh's site */ }
      location.hash = "";
      return;
    }

    // The front door: no hash (or #start) shows the world tiles.
    const startScreen = document.getElementById("screen-start");
    if ((!id || id === "start") && startScreen) {
      startScreen.hidden = false;
      if (window.JoshToys) window.JoshToys.place("glade", startScreen.firstElementChild);
      dressDoors(startScreen);
      document.body.classList.remove("in-game");
      window.scrollTo(0, 0);
      return;
    }
    if (!id || id === "home" || id.indexOf("cat-") === 0) todayFrom = null;
    if (!id || id === "home") {
      if (home) home.hidden = false;
      if (home && window.JoshToys) window.JoshToys.place("garden", home.firstElementChild); // his home has a garden
      if (home) { window.JoshStickers.paintCups(home, true); if (window.JoshToys) window.JoshToys.wear(home); }
      document.body.classList.remove("in-game");
      window.scrollTo(0, 0);
      return;
    }
    // A category screen (#cat-<id>) stays "out of game".
    if (id.indexOf("cat-") === 0) {
      const cs = document.getElementById("screen-" + id);
      if (cs) {
        cs.hidden = false;
        document.body.classList.remove("in-game");
        window.scrollTo(0, 0);
        const T = window.JoshToys, room = T && T.ROOMS && T.ROOMS[id.slice(4)];
        if (room) T.place(room, cs); // the shelf stands in the same room its games do
        if (T && T.wear) T.wear(cs);
        return;
      }
    }
    // 🌞 Today is an out-of-game screen too; it re-reads the day on show, so
    // a set left open past midnight turns into the new day's three.
    if (id === "today") {
      const ts = document.getElementById("screen-today");
      if (ts) {
        ts.hidden = false;
        document.body.classList.remove("in-game");
        paintToday();
        window.scrollTo(0, 0);
        return;
      }
    }
    // 📊 the grown-ups' progress page re-reads every save on show.
    if (id === "progress") {
      const ps = document.getElementById("screen-progress");
      if (ps) {
        ps.hidden = false;
        document.body.classList.remove("in-game");
        paintProgress();
        window.scrollTo(0, 0);
        return;
      }
    }
    // The Sticker Book (#stickers) is an out-of-game screen; re-sync it on show.
    if (id === "stickers") {
      const ss = document.getElementById("screen-stickers");
      if (ss) {
        ss.hidden = false;
        document.body.classList.remove("in-game");
        if (window.JoshToys) { window.JoshToys.place("playroom", ss); window.JoshToys.wear(ss); } // the book lies open on the playroom floor
        if (typeof refreshStickers === "function") refreshStickers();
        window.scrollTo(0, 0);
        const fresh = window.JoshStickers.open(ss, false);
        if (fresh && A.say) A.say(fresh === 1 ? "Look! A new sticker!" : "Look! " + fresh + " new stickers!");
        return;
      }
    }
    const target = document.getElementById("screen-" + id);
    if (target) {
      // A game played FROM 🌞 Today comes back to it; any other way in goes
      // back to its category, as before. Only Josh's games are touched: 华丽's
      // carry their own homeHash.
      const def = todayDefs[id];
      if (def && !def.hl) def.homeHash = todayFrom === id ? "#today" : undefined;
      // todayDefs holds Josh's games only, so 华丽's never stamp his key (the
      // browser test proves it; an hl check here could never fire).
      if (def) markLast("games");
      target.hidden = false;
      document.body.classList.add("in-game");
      if (!target.__started) { target.__start(); target.__started = true; }
      if (target.__onShow) target.__onShow();
      window.scrollTo(0, 0);
    } else {
      const fallback = startScreen || home;
      if (fallback) fallback.hidden = false;
      document.body.classList.remove("in-game");
      // AUDIT: a junk hash (e.g. #hl-nonexistent) lands here, but hl-main's
      // hashchange theme-sync saw "hl-" and painted the page red-gold for a
      // screen that doesn't exist. Clearing the hash fires hashchange, which
      // re-syncs the theme (replaceState alone would NOT — no event fires).
      if (id) { location.hash = ""; return; }
    }
  }
})();
