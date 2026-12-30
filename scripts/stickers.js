// Sticker Book — the reward meta-layer for Josh's Games. Two small modules:
//
//   window.JoshProgress — the ONE owner of the josh-won-* "beaten this game"
//     flags. The framework records a win here, and the launcher's ⭐ badges,
//     the Sticker Book, and the grown-ups reset all read/write through it, so
//     the state can never drift between callers (RULE 7 centralization).
//
//   window.JoshStickers — JoshStickers.artFor(def): a DETERMINISTIC, valid
//     <svg> sticker for a game (same game → same sticker, always), drawn from
//     the existing JoshArt library (hero/pup/numberFriend/friend/…). It stands
//     under the game's own picture (JoshToys.wear, when a book is opened), for
//     the day a picture does not come. Beating a game "plops" it into the book.
//
// Runs in the browser (window.*) — no Node exports needed (syntax-checked only).

(function (global) {
  // ---- JoshProgress: the single source of truth for "games Josh has won" ----
  const PREFIX = "josh-won-";
  const keyFor = (id) => PREFIX + id;

  function isWon(id) {
    try { return localStorage.getItem(keyFor(id)) === "1"; } catch (e) { return false; }
  }
  // Says whether this was his FIRST win of it: that one has a sticker in it.
  function markWon(id) {
    if (!id) return false;
    const before = isWon(id);
    try { localStorage.setItem(keyFor(id), "1"); } catch (e) { /* storage may be unavailable */ }
    const first = !before && isWon(id);
    if (first) keepNew(newIds().concat([id]));
    // The launcher listens for this to badge the tile + fill the sticker slot.
    try { global.dispatchEvent(new CustomEvent("josh-won", { detail: { id: id } })); } catch (e) { /* ignore */ }
    return first;
  }
  // The stickers he has won and not yet SEEN in the book, in the order he won them.
  // Whatever is stored there, only games he really has won come back out.
  const NEW_KEY = "josh-stickers-new";
  function newIds() {
    let all = [];
    try { all = JSON.parse(localStorage.getItem(NEW_KEY)); } catch (e) { /* none, or junk */ }
    return Array.isArray(all) ? all.filter((id, i) => typeof id === "string" && all.indexOf(id) === i && isWon(id)) : [];
  }
  function keepNew(ids) {
    try { if (ids.length) localStorage.setItem(NEW_KEY, JSON.stringify(ids)); else localStorage.removeItem(NEW_KEY); } catch (e) { /* ignore */ }
  }
  function wonIds() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) out.push(k.slice(PREFIX.length));
      }
    } catch (e) { /* ignore */ }
    return out;
  }
  function wonCount() { return wonIds().length; }
  function clear() {
    let n = 0;
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) keys.push(k);
      }
      keys.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
      n = keys.length;
    } catch (e) { /* ignore */ }
    return n;
  }

  global.JoshProgress = { isWon, markWon, wonIds, wonCount, clear, newIds, PREFIX };

  // ---- JoshStickers: a deterministic sticker per game, reusing JoshArt ----
  // A stable hash of the game id picks the art kind + colour, so a given game
  // always shows the same sticker (a test asserts determinism + valid <svg>),
  // while the collection as a whole is colourful and varied — and it finally
  // uses the whole art library, including the otherwise-idle truck/rocket.
  const PALETTE = [
    "#e23636", "#2b6cff", "#3fa96b", "#ffa64d", "#c77dff", "#2bb3c0",
    "#ff5e7e", "#ffd24d", "#5ec8ff", "#ec4e9c", "#7be08a", "#6a4bd6",
  ];
  const KINDS = ["hero", "numberFriend", "pup", "balloon", "friend", "rocket", "truck", "star"];
  const HAIR = ["fringe", "wavy", "bowl", "curly", "short"];

  function hashStr(s) {
    s = String(s || "");
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }

  // A real sticker is a picture ON a shaped, coloured badge — and that BACKING is
  // what took the book from 73 unique pictures across 200 slots (with one group of
  // 25 byte-identical rockets) to 200 unique stickers. The old key was two axes,
  // kind x colour, so 8 x 12 = 96 combinations had to cover 200 games and 160 of
  // them collided. Each axis below reads a DISJOINT bit-field of the same hash, so
  // adding one multiplies the space instead of re-shuffling it, and every sticker
  // stays a pure deterministic function of the game id.
  const BACKINGS = ["disc", "ring", "burst", "squircle", "shield"];
  const SKINS = ["#f1c9a5", "#e0ac7e", "#c68642", "#8d5524", "#fadcbc"];
  const HAIRS = ["#2a1a12", "#1a1a20", "#6b4423", "#3b2f2f", "#0f0f14"];

  // The badge behind the picture. Drawn here rather than in JoshArt because it is
  // a sticker-book concept, not a character.
  // NO <radialGradient> here, and that is the point. The first cut gave every
  // badge `<defs><radialGradient id="bg">` — but SVG fragment identifiers resolve
  // DOCUMENT-WIDE, and the Sticker Book paints all 200 stickers into one page, so
  // every `url(#bg)` would have resolved to the FIRST sticker's gradient and
  // collapsed 200 carefully-varied badge colours into one. The uniqueness test
  // could never catch it: the STRINGS all differ, only the rendering collapses.
  // A flat fill plus a lighter top arc gives the same domed look, needs no id at
  // all (so it cannot collide), and skips 200 gradient objects on a page that a
  // WebKit device has to composite.
  function backing(shape, fill, edge) {
    // CHEAP shapes, deliberately. The first cut drew a 24-point rosette and a
    // 20-point burst, and the Sticker Book paints 200 of these at once — on
    // WebKit's software rasterizer (Josh's iPad, and CI) that many path points is
    // real cost for a page whose job is to look like a scrapbook. Every shape here
    // is <= 8 points and still visibly its own badge, so the five axes that make
    // 200 stickers unique are untouched.
    const dome = '<path d="M14 42 Q28 12 58 10 Q34 20 24 46 Z" fill="rgba(255,255,255,0.34)"/>';
    let body;
    if (shape === "ring") {
      body = '<circle cx="50" cy="50" r="47" fill="' + fill + '" stroke="' + edge + '" stroke-width="2.5"/>' +
        '<circle cx="50" cy="50" r="35" fill="none" stroke="' + edge + '" stroke-width="4"/>' + dome;
    } else if (shape === "burst") {
      let pts = "";
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2, rad = i % 2 ? 32 : 49;
        pts += (i ? " " : "") + (50 + Math.cos(a) * rad).toFixed(1) + "," + (50 + Math.sin(a) * rad).toFixed(1);
      }
      body = '<polygon points="' + pts + '" fill="' + fill + '" stroke="' + edge + '" stroke-width="2"/>' + dome;
    } else if (shape === "squircle") {
      body = '<rect x="4" y="4" width="92" height="92" rx="26" fill="' + fill + '" stroke="' + edge + '" stroke-width="2.5"/>' + dome;
    } else if (shape === "shield") {
      body = '<path d="M50 3 L94 17 V52 Q94 82 50 97 Q6 82 6 52 V17 Z" fill="' + fill + '" stroke="' + edge + '" stroke-width="2.5"/>' + dome;
    } else {
      body = '<circle cx="50" cy="50" r="47" fill="' + fill + '" stroke="' + edge + '" stroke-width="2.5"/>' + dome;
    }
    return body;
  }

  // Two more axes, because the badge alone left 5 colliding pairs out of 200 —
  // exactly the birthday count for the space it created (the six single-colour
  // kinds only had 12 x 5 x 12 x 3 = 2160 combinations to spread ~150 games
  // across). Sparkles and the rim multiply it by 8 and take the shipped set to
  // 200 unique. Both are deterministic and drawn OVER the badge, under the art.
  function sparkles(n, fill) {
    let out = "";
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2 + 0.5;
      const x = 50 + Math.cos(a) * 41, y = 50 + Math.sin(a) * 41;
      out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4" fill="' + fill + '"/>';
    }
    return out;
  }

  function artFor(def) {
    const ART = global.JoshArt;
    const id = (def && def.id) || String(def || "");
    const h = hashStr(id);
    // A SECOND, differently-seeded hash for the badge axes. Slicing one hash into
    // bit-fields correlates the axes through the modulo (12 and 5 do not divide a
    // power of two), and that left 5 colliding pairs out of 200; two independent
    // streams left none. The picture axes keep reading `h`, so no sticker that was
    // already unique changes its character — only its badge.
    const h2 = hashStr("badge:" + id);
    if (!ART) return "";
    const color = PALETTE[h % PALETTE.length];
    const kind = KINDS[(h >>> 4) % KINDS.length];
    const shape = BACKINGS[h2 % BACKINGS.length];
    // The badge colour must not be the picture's own colour, or the sticker
    // reads as a monochrome blob.
    let badge = PALETTE[(h2 >>> 5) % PALETTE.length];
    if (badge === color) badge = PALETTE[((h2 >>> 5) + 5) % PALETTE.length];
    const pose = (h2 >>> 11) % 3;                             // a slight tilt
    const spark = (h2 >>> 14) % 4;                            // 0-3 sparkles
    const rim = (h2 >>> 17) % 2;                              // a second inner ring
    const inner = (function () {
      switch (kind) {
        case "hero": return ART.hero(color);
        case "numberFriend": return ART.numberFriend((h % 9) + 1, color);
        case "pup": return ART.pup(color);
        case "balloon": return ART.balloon(color);
        case "friend": return ART.friend({
          skin: SKINS[(h >>> 20) % SKINS.length], hair: HAIRS[(h >>> 23) % HAIRS.length],
          style: HAIR[(h >>> 26) % HAIR.length], shirt: color,
        });
        case "rocket": return ART.rocket(color);
        case "truck": return ART.truck(color);
        default: return ART.star(color);
      }
    })();
    // Nest the character's own 0-100 svg inside the badge at 72% scale, so every
    // art function keeps its viewBox contract (a shipped art test asserts it).
    const tilt = [-7, 0, 7][pose];
    const body = String(inner).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
    const edge = ART.shade ? ART.shade(badge, -0.3) : badge;
    const ring = rim ? '<circle cx="50" cy="50" r="38" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-dasharray="5 4"/>' : "";
    return '<svg viewBox="0 0 100 100">' + backing(shape, badge, edge) + ring + sparkles(spark, "rgba(255,255,255,0.9)") +
      '<g transform="translate(50 50) rotate(' + tilt + ') scale(0.72) translate(-50 -50)">' + body + "</g></svg>";
  }

  // ---------------------------------------------------------------------
  // THE STICKER BOOK'S DOM, in one place.
  //
  // Both books — Josh's 200 and 华丽's 40 — built the same three meter elements
  // and the same slot structure from scratch, in main.js and hl-main.js, ~50
  // duplicated lines apart. The two are not free to drift: the shared CSS, the
  // live `josh-won` plop, the `[data-sticker]` lookup and the `is-won` replay
  // all assume one structure. A contrast fix landed in CSS this time, so the
  // duplication did not bite — the next one would have to be made twice, which
  // is exactly the shape of every "two owners" bug this project has recorded.
  // ---------------------------------------------------------------------

  // The star meter: returns the element plus a set(won, total, icon) that owns
  // both the fill width and the numeral.
  function meter() {
    const el = document.createElement("div");
    el.className = "sticker-meter";
    el.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "sticker-meter__fill";
    const text = document.createElement("div");
    text.className = "sticker-meter__text";
    el.append(fill, text);
    return {
      el,
      set(won, total, icon) {
        fill.style.width = total ? Math.round((won / total) * 100) + "%" : "0%";
        text.textContent = icon + " " + won + " / " + total;
      },
    };
  }

  // One slot. `art` is the picture (an <svg> string for Josh, an emoji for
  // 华丽); `onLocked` is what to say when a not-yet-won sticker is tapped —
  // a won one always replays its game, in both worlds.
  function slot(def, art, opts) {
    opts = opts || {};
    const el = document.createElement("button");
    el.className = "sticker-slot tap";
    el.type = "button";
    el.dataset.sticker = def.id;
    el.setAttribute("aria-label", def.title);
    const pic = document.createElement("span");
    pic.className = "sticker-slot__art " + (opts.artClass || "art-fill");
    pic.setAttribute("aria-hidden", "true");
    // The sticker is the game's own picture (JoshToys.wear puts it on when the book
    // is opened); the drawn one below stays for the day a picture does not come.
    pic.dataset.pic = def.id;
    if (opts.html) { try { pic.innerHTML = art; } catch (e) { pic.textContent = "⭐"; } }
    else pic.textContent = art;
    el.appendChild(pic);
    el.addEventListener("click", () => {
      if (el.classList.contains("is-won")) { location.hash = "#" + def.id; }
      else {
        if (opts.onLocked) opts.onLocked();
        el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
      }
    });
    return el;
  }

  // ---------------------------------------------------------------------
  // THE STICKER HE WON. Until 2026-12 the prize for a first win went into a book he
  // was not looking at, and nothing said so. Now he sees it three times: it pops up at
  // the party and flies home (the framework, through `prize`), the book's tile
  // wears how many new ones wait in it, and they go in one by one when he opens it.
  // Both worlds go through here; hers are the ones whose games begin with "hl-".
  // ---------------------------------------------------------------------
  const isHers = (id) => id.indexOf("hl-") === 0;
  const news = (hers) => newIds().filter((id) => isHers(id) === !!hers);
  const calm = () => !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // The sticker itself: the game's own picture, die-cut, with its name for the prize.
  // The picture is asked for at once and shown later, so it is not an empty card.
  function prize(def, words) {
    const el = document.createElement("div");
    el.className = "win-sticker";
    el.setAttribute("aria-hidden", "true");
    const card = document.createElement("div"), pic = document.createElement("span"), name = document.createElement("b");
    card.className = "win-sticker__card"; pic.className = "win-sticker__pic"; name.className = "win-sticker__name";
    pic.dataset.pic = def.id;
    name.textContent = words;
    card.appendChild(pic);
    el.append(card, name);
    return el;
  }
  // Is its picture here yet? A sticker with nothing on it is worse than none: the book has it.
  const painted = (el) => { const c = el.querySelector(".cover__new"); return !!c && global.getComputedStyle(c).backgroundImage !== "none"; };

  // How many new ones wait, on each book's own tile.
  function paintNew() {
    document.querySelectorAll(".tile--stickers").forEach((tile) => {
      const hers = tile.classList.contains("hl-tile"), n = news(hers).length;
      let b = tile.querySelector(".tile__new");
      if (!n) { if (b) b.remove(); }
      else {
        if (!b) { b = document.createElement("span"); b.className = "tile__new"; b.setAttribute("aria-hidden", "true"); tile.appendChild(b); }
        b.textContent = String(n);
      }
      if (!tile.dataset.name) tile.dataset.name = tile.getAttribute("aria-label");
      tile.setAttribute("aria-label", tile.dataset.name + (!n ? "" : hers ? "，" + n + "张新的" : ", " + n + " new"));
    });
  }

  // The book is opened: the new ones are not in it yet, and go in one by one, each
  // scrolled to. A finger on the page ends the show and they are all simply there.
  const SHOW_MAX = 8;
  let ending = null;
  function open(screen, hers) {
    // told twice that the book is open (two changes of address, handled one after the
    // other): the show that is on goes on
    if (ending && ending.on === screen && !news(hers).length) return 0;
    if (ending) ending();
    screen.querySelectorAll(".plop").forEach((s) => s.classList.remove("plop")); // (or last time's would jump again)
    const ids = news(hers);
    if (!ids.length) return 0;
    keepNew(newIds().filter((id) => isHers(id) !== !!hers));
    paintNew();
    const slots = Array.from(screen.querySelectorAll(".sticker-slot")).filter((s) => ids.indexOf(s.dataset.sticker) >= 0);
    const show = slots.slice(0, SHOW_MAX);
    show.forEach((s) => s.classList.add("is-waiting"));
    let timer = 0, k = 0;
    const end = ending = () => {
      clearTimeout(timer); ending = null;
      show.forEach((s) => s.classList.remove("is-waiting"));
      ["pointerdown", "wheel"].forEach((e) => document.removeEventListener(e, end));
    };
    end.on = screen;
    ["pointerdown", "wheel"].forEach((e) => document.addEventListener(e, end, { passive: true }));
    const next = () => {
      const s = show[k];
      if (!s || screen.hidden) { end(); return; }
      s.scrollIntoView({ block: "center", behavior: k && !calm() ? "smooth" : "auto" });
      timer = setTimeout(() => {
        if (screen.hidden) { end(); return; }
        s.classList.remove("is-waiting"); s.classList.add("plop");
        ring(523.25 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][k] / 12));
        k += 1;
        timer = setTimeout(next, 650);
      }, 420);
    };
    timer = setTimeout(next, 60); // after the page has gone back to its top
    return slots.length;
  }

  // ---------------------------------------------------------------------
  // A GOLD CUP FOR A WHOLE SHELF. When the last game on a shelf had been won, nothing
  // happened: its sticker went into the book like any other. Now the shelf's cup jumps
  // in after that sticker, stands on the shelf's own tile at home, and has a place in
  // the book, faint until it is his, with how many games are won so far.
  // A cup he has won he KEEPS (`josh-cups`: 1 won, 2 seen jumping in, 3 seen on its tile):
  // a new game on the shelf next month must not take it off him.
  // ---------------------------------------------------------------------
  const CUPS_KEY = "josh-cups";
  const herShelf = (key) => key.indexOf("hlc-") === 0;
  const shelfOf = (def) => (def && (def.hl ? def.hlCat : def.cat)) || "";
  function cups() {
    let all = null;
    try { all = JSON.parse(localStorage.getItem(CUPS_KEY)); } catch (e) { /* none, or junk */ }
    const out = {};
    if (all && typeof all === "object") for (const k in all) if (all[k] === 1 || all[k] === 2 || all[k] === 3) out[k] = all[k];
    return out;
  }
  function keepCup(key, n) {
    const all = cups();
    if (n) all[key] = Math.max(n, all[key] || 0); else delete all[key];
    try { if (Object.keys(all).length) localStorage.setItem(CUPS_KEY, JSON.stringify(all)); else localStorage.removeItem(CUPS_KEY); } catch (e) { /* ignore */ }
  }
  // HIS OTHER WORLDS have sets of their own to finish: a land of Gobble Hole, one of the
  // New Worlds, a shelf of the Color Book, all the puzzles, all of Seek & Find. Each world
  // says how far along one of its sets is (`cupSets("hole", (id) => ({ won, all }))`), and
  // its cup is kept under "hole:town". Everything else about a cup is the same.
  const SETS = {};
  function cupSets(world, count) { SETS[world] = count; }
  const worldOf = (key) => (key.indexOf(":") > 0 ? key.slice(0, key.indexOf(":")) : "");

  // How far along a shelf is, asked of the games that are on it now.
  function shelf(key) {
    const w = worldOf(key);
    if (w) return SETS[w] ? SETS[w](key.slice(w.length + 1)) : { won: 0, all: 0 };
    const on = (global.JoshGames || []).filter((g) => shelfOf(g) === key);
    return { won: on.filter((g) => isWon(g.id)).length, all: on.length };
  }
  function hasCup(key) {
    if (!key) return false;
    if (cups()[key]) return true;
    const n = shelf(key);
    if (!n.all || n.won < n.all) return false;
    keepCup(key, 1);
    return true;
  }
  // Asked once, at the party of the win that finished the shelf (`it`: the game, or the
  // key of a set in another world).
  const keyOf = (it) => (typeof it === "string" ? it : shelfOf(it));
  function cupNow(it) {
    const key = keyOf(it);
    if (!hasCup(key) || cups()[key] !== 1) return false;
    keepCup(key, 2);
    return true;
  }
  const cupPic = (key) => "cup:" + (herShelf(key) ? 1 : 0);
  // The cup itself, big, the way a sticker is shown.
  function cup(it, words) {
    const el = prize({ id: "" }, words);
    el.classList.add("win-sticker--cup");
    el.querySelector(".win-sticker__pic").dataset.pic = cupPic(keyOf(it));
    return el;
  }
  // (A screen that is left, or starts over, takes a prize that was still in the air with it.)
  function drop(screen) { if (screen) screen.querySelectorAll(".win-sticker").forEach((n) => n.remove()); }
  // A PRIZE JUMPS IN over the party, waits, and flies into the button that leads to where it
  // is kept (`to`). It takes no tap and holds nothing up. The screen it is on hands in its
  // own timers and voice (`live`, `later`, `say`), so it ends with that screen.
  const ring = (freq, gain) => { try { global.JoshAudio.play("bell", { freq, gain: gain || 0.5 }); } catch (e) { /* no sound */ } }; // little bells, for every prize
  function jumpIn(s, o) {
    const done = () => { if (o.then && o.live()) o.then(); };
    o.on.appendChild(s);
    if (global.JoshToys && global.JoshToys.wear) global.JoshToys.wear(s);
    let waits = 10; // its picture is nearly always here; on a slow day it gets two more seconds, and then the book has it anyway
    const up = () => {
      if (!o.live()) { s.remove(); return; }
      if (!painted(s)) { if (waits--) o.later(up, 200); else { s.remove(); done(); } return; }
      s.classList.add("is-here");
      o.tune.forEach((f, k) => {
        const play = () => { if (o.live()) ring(f, k === o.tune.length - 1 ? 0.6 : 0.45); };
        if (k) o.later(play, k * 110); else play();
      });
      o.say(o.words);
      o.later(() => {
        const a = s.getBoundingClientRect(), b = o.to.getBoundingClientRect();
        s.style.setProperty("--to-x", Math.round(b.left + b.width / 2 - a.left - a.width / 2) + "px");
        s.style.setProperty("--to-y", Math.round(b.top + b.height / 2 - a.top - a.height / 2) + "px");
        s.classList.add("is-off");
        o.later(() => { s.remove(); o.to.classList.remove("is-given"); void o.to.offsetWidth; o.to.classList.add("is-given"); done(); }, 620);
      }, o.stay);
    };
    o.later(up, o.wait);
  }
  // The cup of a set in one of his other worlds: at the party of the win that finished it.
  // `o`: the screen (`on`), its way out (`to`), its timers and voice, and the words to say.
  const CUP_TUNE = [523.25, 659.25, 784, 1046.5];
  function giveCup(key, o) {
    if (!o.live() || !cupNow(key)) return false;
    o.later(() => { if (o.live() && !calm() && global.JoshEffects) try { global.JoshEffects.confetti({ count: 160 }); } catch (e) { /* no confetti */ } }, o.wait);
    jumpIn(cup(key, "Gold cup!"), Object.assign({ words: "You finished every one! You get a gold cup!", tune: CUP_TUNE, stay: 2600 }, o));
    return true;
  }
  // On the tile of every shelf that has one, and on whatever stands for a set in another
  // world (`data-cup`: a door, a heading). `arrive`: that page has just been opened, and
  // a cup that was never seen there lands on its tile now.
  // (its landing takes a moment: a page painted again meanwhile lets it finish)
  const LANDS = {}; // key -> [from, till]
  function paintCups(root, arrive) {
    let late = 0;
    const now = Date.now();
    (root || document).querySelectorAll(".tile--cat[data-cat], [data-cup]").forEach((tile) => {
      const key = tile.dataset.cup || tile.dataset.cat, has = hasCup(key);
      let b = tile.querySelector(".tile__cup");
      if (!has) { if (b) b.remove(); }
      else if (!b) {
        b = document.createElement("span");
        b.className = "tile__cup"; b.setAttribute("aria-hidden", "true");
        b.dataset.pic = cupPic(key); b.textContent = "🏆";
        tile.appendChild(b);
      }
      const name = (tile.getAttribute("aria-label") || "").replace(/，金奖杯$|, gold cup$/, ""); // (a door says how many are done, and that changes)
      tile.setAttribute("aria-label", name + (!has ? "" : herShelf(key) ? "，金奖杯" : ", gold cup"));
      if (!b) return;
      if (has && arrive && cups()[key] !== 3) {
        keepCup(key, 3);
        const n = late++;
        LANDS[key] = [now + 500 + n * 450, now + 1300 + n * 450];
        setTimeout(() => { if (b.isConnected && !tile.closest(".screen[hidden]")) ring(784 * Math.pow(2, n / 6)); }, 700 + n * 450);
      }
      const at = LANDS[key], lands = !!at && now < at[1];
      if (lands && !b.classList.contains("is-landing")) b.style.animationDelay = at[0] - now + "ms";
      b.classList.toggle("is-landing", lands);
    });
  }
  // The cups in the book: a place for each shelf, which opens that shelf.
  function cupShelf(shelves) {
    const el = document.createElement("div");
    el.className = "cup-shelf"; el.setAttribute("role", "list");
    shelves.forEach((s) => {
      const b = document.createElement("button");
      b.className = "cup-spot tap"; b.type = "button"; b.dataset.shelf = s.key;
      b.setAttribute("role", "listitem");
      b.innerHTML = '<span class="cup-spot__cup" aria-hidden="true">🏆</span><span class="cup-spot__of" aria-hidden="true"></span><span class="cup-spot__n" aria-hidden="true"></span>';
      b.firstChild.dataset.pic = cupPic(s.key);
      b.children[1].textContent = s.icon; b.children[1].dataset.pic = s.pic;
      b.addEventListener("click", () => { location.hash = s.hash; });
      el.appendChild(b);
    });
    return { el, paint() {
      shelves.forEach((s, i) => {
        const b = el.children[i], n = shelf(s.key), has = hasCup(s.key);
        b.classList.toggle("is-won", has);
        b.lastChild.textContent = n.won + "/" + n.all;
        b.setAttribute("aria-label", s.title + (herShelf(s.key) ? "，" + n.won + " / " + n.all + (has ? "，金奖杯" : "") : ", " + n.won + " of " + n.all + (has ? ", gold cup" : "")));
      });
    } };
  }
  // A grown-ups' reset takes the cups of what it resets and no others: his stars, his own
  // shelves (hers stay); one of his other worlds, that world's.
  function clearCups(world) { Object.keys(cups()).forEach((k) => { if (world ? worldOf(k) === world : !worldOf(k) && !herShelf(k)) keepCup(k, 0); }); paintCups(); }

  global.JoshStickers = { artFor, meter, slot, prize, painted, paintNew, open, cup, cupNow, cupSets, giveCup, jumpIn, drop, hasCup, paintCups, cupShelf, clearCups };
})(typeof window !== "undefined" ? window : globalThis);
