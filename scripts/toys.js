// 🧸 The toys in Josh's games (PLAN_TOYS.md): real pictures, modelled and
// rendered by tools/toy-art.py. A toy is ONE see-through sheet of frames, so a
// truck really tips and an egg really cracks; a place is the scene a game
// stands in. This file is their one owner: it loads them, shows a frame, plays
// a few in a row, and puts today's drawing in their place if a picture never
// arrives (a game must never wait for its art).
//
// Dual export: a node test holds SHEETS to the files that ship.
(function (global) {
  "use strict";
  const DIR = "assets/toys/";
  // n frames of w x h, `cols` to a row — as tools/toy-art.py lays them out.
  const SHEETS = {
    truck: { w: 800, h: 500, n: 15, cols: 4 },
    rocks: { w: 220, h: 220, n: 5, cols: 5 },
    "pup-gold": { w: 560, h: 600, n: 6, cols: 3 },
    "pup-spot": { w: 560, h: 600, n: 6, cols: 3 },
    "pup-grey": { w: 560, h: 600, n: 6, cols: 3 },
    egg: { w: 680, h: 640, n: 12, cols: 4 },
    "car-red": { w: 720, h: 500, n: 5, cols: 3 },
    "car-blue": { w: 720, h: 500, n: 5, cols: 3 },
    cake: { w: 640, h: 600, n: 7, cols: 4 },
    finds: { w: 560, h: 480, n: 5, cols: 3 },
    sand: { w: 240, h: 240, n: 9, cols: 3 },
    balloon: { w: 420, h: 560, n: 9, cols: 5 },
    pump: { w: 420, h: 420, n: 2, cols: 2 },
    "silly-face": { w: 560, h: 560, n: 6, cols: 3 },
    "silly-hat": { w: 560, h: 560, n: 5, cols: 3 },
    "silly-specs": { w: 560, h: 560, n: 3, cols: 3 },
    eaters: { w: 480, h: 500, n: 15, cols: 5 },
    flower: { w: 480, h: 640, n: 7, cols: 4 },
    tramp: { w: 560, h: 260, n: 3, cols: 3 },
    towers: { w: 300, h: 420, n: 5, cols: 5 },
  };
  // New Worlds (tools/town-art.py): the machines, the kitchen, the street, the garden, the trains.
  Object.assign(SHEETS, {
    digger: { w: 680, h: 540, n: 5, cols: 3 },
    hole: { w: 680, h: 480, n: 5, cols: 3 },
    roadwork: { w: 620, h: 520, n: 2, cols: 2 },
    roadbit: { w: 440, h: 330, n: 3, cols: 3 },
    blocks: { w: 300, h: 220, n: 5, cols: 5 },
    crane: { w: 560, h: 760, n: 1, cols: 1 },
    mixer: { w: 640, h: 540, n: 4, cols: 4 },
    mixstuff: { w: 360, h: 360, n: 2, cols: 2 },
    path: { w: 820, h: 330, n: 6, cols: 3 },
    foods: { w: 260, h: 260, n: 28, cols: 7 },
    vessel: { w: 700, h: 520, n: 10, cols: 4 },
    dish: { w: 440, h: 380, n: 6, cols: 3 },
    houses: { w: 440, h: 400, n: 12, cols: 4 },
    mailvan: { w: 640, h: 460, n: 1, cols: 1 },
    parcel: { w: 280, h: 260, n: 2, cols: 2 },
    bed: { w: 400, h: 460, n: 11, cols: 4 },
    gtools: { w: 280, h: 280, n: 4, cols: 4 },
    carrot: { w: 300, h: 320, n: 3, cols: 3 },
    appletree: { w: 800, h: 760, n: 1, cols: 1 },
    apple: { w: 240, h: 240, n: 2, cols: 2 },
    gbasket: { w: 420, h: 300, n: 1, cols: 1 },
    flutter: { w: 280, h: 260, n: 6, cols: 6 },
    track: { w: 260, h: 260, n: 5, cols: 5 },
    trains: { w: 360, h: 320, n: 3, cols: 3 },
    band: { w: 400, h: 420, n: 7, cols: 7 },
    run: { w: 320, h: 320, n: 6, cols: 6 },
    "shp-house": { w: 640, h: 640, n: 4, cols: 4 },
    "shp-car": { w: 640, h: 640, n: 5, cols: 4 },
    "shp-rocket": { w: 640, h: 640, n: 6, cols: 4 },
    "shp-robot": { w: 640, h: 640, n: 7, cols: 4 },
    "shp-tray": { w: 240, h: 240, n: 50, cols: 10 },
  });
  // The covers (tools/cover-art.py): the front door, New Worlds' doors, Game Night's boxes, his home's tiles.
  Object.assign(SHEETS, {
    front: { w: 420, h: 420, n: 9, cols: 3 },
    hub: { w: 360, h: 360, n: 8, cols: 4 },
    games: { w: 300, h: 300, n: 44, cols: 8 },
    home: { w: 360, h: 360, n: 11, cols: 4 },
  });
  // More of them, small, for the games that show a crowd (tools/buddy-art.py),
  // the countdown's rocket and the pictures with a part gone (tools/toy-art.py).
  Object.assign(SHEETS, {
    heroes: { w: 260, h: 260, n: 4, cols: 4 },
    pack: { w: 240, h: 240, n: 6, cols: 6 },
    numpals: { w: 440, h: 320, n: 10, cols: 5 },
    liftoff: { w: 360, h: 520, n: 3, cols: 3 },
    fixit: { w: 480, h: 480, n: 16, cols: 4 },
    simon: { w: 480, h: 800, n: 6, cols: 3 },
    cardback: { w: 420, h: 340, n: 3, cols: 3 }, // worn by CSS (.memory-card), so a card never waits for it
    door: { w: 320, h: 320, n: 12, cols: 4 },
    bubble: { w: 260, h: 260, n: 2, cols: 2 },
    worrybox: { w: 520, h: 440, n: 6, cols: 3 },
    worries: { w: 300, h: 240, n: 4, cols: 4 },
    cottage: { w: 600, h: 560, n: 7, cols: 4 },
    pizza: { w: 560, h: 560, n: 7, cols: 4 },
    plates: { w: 320, h: 240, n: 4, cols: 4 },
    bridge: { w: 680, h: 240, n: 7, cols: 3 },
    scale: { w: 560, h: 400, n: 4, cols: 2 },
    loco: { w: 340, h: 300, n: 2, cols: 2 },
    tank: { w: 640, h: 480, n: 1, cols: 1 },
    curtain: { w: 560, h: 480, n: 5, cols: 3 },
    glass: { w: 240, h: 330, n: 3, cols: 3 },
    piggy: { w: 520, h: 440, n: 3, cols: 3 },
    coins: { w: 220, h: 220, n: 2, cols: 2 }, // worn by CSS (.cent), the number on it is the page's
    puff: { w: 480, h: 340, n: 2, cols: 2 },
    paints: { w: 240, h: 250, n: 8, cols: 4 },
    mixbowl: { w: 480, h: 300, n: 9, cols: 3 },
    chest: { w: 480, h: 380, n: 7, cols: 4 },
    blooms: { w: 240, h: 290, n: 6, cols: 6 },
    roads: { w: 360, h: 440, n: 6, cols: 3 },
    lane: { w: 760, h: 240, n: 1, cols: 1 },
    homecar: { w: 260, h: 190, n: 1, cols: 1 },
    seasons: { w: 360, h: 320, n: 4, cols: 2 },
    spots: { w: 300, h: 270, n: 20, cols: 5 },
    setting: { w: 240, h: 240, n: 10, cols: 5 },
    table: { w: 740, h: 560, n: 1, cols: 1 },
    web: { w: 260, h: 260, n: 2, cols: 2 },
    clock: { w: 520, h: 600, n: 1, cols: 1 },
    robot: { w: 320, h: 380, n: 3, cols: 3 },
    croc: { w: 460, h: 340, n: 3, cols: 3 },
    drum: { w: 240, h: 240, n: 6, cols: 6 },
    pond: { w: 740, h: 440, n: 1, cols: 1 },
    actors: { w: 230, h: 220, n: 7, cols: 7 },
    lily: { w: 200, h: 150, n: 2, cols: 2 },
    seesaw: { w: 680, h: 250, n: 3, cols: 1 },
    bells: { w: 240, h: 220, n: 12, cols: 6 },
    bugs: { w: 240, h: 220, n: 6, cols: 6 },
    baddies: { w: 240, h: 220, n: 12, cols: 6 },
    landform: { w: 560, h: 500, n: 4, cols: 2 },
    die: { w: 260, h: 260, n: 3, cols: 3 },
    homes: { w: 280, h: 250, n: 8, cols: 4 },
    bush: { w: 240, h: 220, n: 1, cols: 1 },
    cube: { w: 200, h: 150, n: 10, cols: 5 },
    talls: { w: 300, h: 400, n: 4, cols: 4 },
    kart: { w: 260, h: 180, n: 2, cols: 2 },
    house: { w: 200, h: 190, n: 1, cols: 1 },
    crayon: { w: 300, h: 300, n: 6, cols: 6 },
    dotpics: { w: 444, h: 624, n: 11, cols: 4 },
    crates: { w: 340, h: 300, n: 12, cols: 6 },
    hunt: { w: 240, h: 300, n: 8, cols: 4 },
    lamp: { w: 200, h: 200, n: 8, cols: 8 },
    units: { w: 72, h: 440, n: 11, cols: 11 },
    chips: { w: 150, h: 150, n: 3, cols: 3 },
    crawl: { w: 150, h: 170, n: 4, cols: 4 },
    skybits: { w: 220, h: 220, n: 7, cols: 7 },
    isocube: { w: 240, h: 268, n: 2, cols: 2 },
    families: { w: 320, h: 300, n: 4, cols: 4 },
    // Game Night (part 11): the first three are worn by CSS
    gntiles: { w: 240, h: 240, n: 6, cols: 6 },
    gnbowl: { w: 360, h: 200, n: 2, cols: 2 },
    gnlog: { w: 740, h: 160, n: 1, cols: 1 },
    gnjar: { w: 460, h: 500, n: 1, cols: 1 },
    gncookie: { w: 200, h: 200, n: 2, cols: 2 },
    gnsnow: { w: 346, h: 520, n: 7, cols: 7 },
    gnmaze: { w: 200, h: 200, n: 4, cols: 4 },
    gndie: { w: 260, h: 260, n: 1, cols: 1 },
  });
  // Josh's buddies (tools/buddy-art.py), a sheet each, so only the one he picked
  // is fetched: 0 says hello, 1 cheers.
  // His friends have a third: their portrait.
  for (const b of ["bud-raegar", "bud-river", "bud-viraj", "bud-asher", "bud-josh"]) SHEETS[b] = { w: 540, h: 540, n: 3, cols: 3 };
  for (const b of ["bud-red", "bud-pink", "bud-blue", "bud-gold", "bud-spots", "bud-rose",
    "bud-num3", "bud-num5", "bud-num7", "bud-star"]) SHEETS[b] = { w: 540, h: 540, n: 2, cols: 2 };
  SHEETS.family = { w: 540, h: 540, n: 3, cols: 3 }; // Mom, Dad and Grandma, a portrait each (art.js `family`)
  const PLACES = ["site", "garden", "glade", "wash", "party", "city", "kitchen", "street", "yard", "plot", "show", "playroom", "night",
    "count", "read", "puzzle", "woods", "lab", "fair", "sea", "lounge", "teahouse", "gametable"];
  // A game with no scene of its own stands in its shelf's room (framework.js).
  const ROOMS = { numbers: "count", letters: "read", thinking: "puzzle", find: "woods", science: "lab", play: "fair", world: "sea", friends: "lounge", hl: "teahouse" };
  const srcOf = (id) => DIR + id + (SHEETS[id] ? ".webp" : ".jpg");

  const api = { SHEETS, PLACES, ROOMS, srcOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  const doc = global.document;

  // How long an empty box is fair before the old drawing stands in. The picture
  // still takes over the moment it does arrive.
  const PATIENCE_MS = 700;
  const LOADED = {}; // id -> { ok: true|false|null, waiting: [fn] }

  function load(id, then) {
    let q = LOADED[id];
    if (q && q.ok !== null) { then(q.ok); return; }
    if (q) { q.waiting.push(then); return; }
    q = LOADED[id] = { ok: null, waiting: [then] };
    const img = new Image();
    const done = (ok) => {
      if (q.ok !== null) return;
      q.ok = ok; q.img = ok ? img : null;
      const w = q.waiting; q.waiting = [];
      if (!ok) delete LOADED[id]; // a lost connection is not for ever: the next game asks again
      w.forEach((fn) => { try { fn(ok); } catch (e) { /* one toy must not cost another its picture */ } });
    };
    img.onload = () => {
      // decoded BEFORE it is shown, or the first frame is a blink of nothing
      if (img.decode) img.decode().then(() => done(true), () => done(true));
      else done(true);
    };
    img.onerror = () => done(false);
    img.src = srcOf(id);
  }

  const still = () => {
    try { return !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  };

  // A toy to put on the stage. `standIn(frame)` returns the old drawing's HTML.
  function toy(id, standIn) {
    const s = SHEETS[id];
    const el = doc.createElement("span");
    el.className = "pic"; el.setAttribute("aria-hidden", "true");
    el.dataset.pic = id;
    el.dataset.frame = "0"; // which picture it is, from the start, whether or not it has arrived
    const win = doc.createElement("span");
    win.className = "pic__win";
    win.style.paddingTop = (s.h / s.w * 100).toFixed(3) + "%"; // the frame's shape (Safari 14 has no aspect-ratio)
    const old = doc.createElement("span");
    old.className = "pic__old art-fill";
    el.append(win, old);
    let frame = 0, img = null, timer = 0, gaveUp = false;

    const paint = () => {
      el.dataset.frame = String(frame);
      if (img) {
        img.style.left = (-(frame % s.cols) * 100) + "%";
        img.style.top = (-Math.floor(frame / s.cols) * 100) + "%";
      } else if (gaveUp) {
        let html = "";
        try { html = standIn ? standIn(frame) : ""; } catch (e) { html = ""; }
        old.innerHTML = html;
      }
    };
    const giveUp = () => { if (!img && !gaveUp) { gaveUp = true; el.classList.add("pic--old"); paint(); } };
    load(id, (ok) => {
      if (!ok) { giveUp(); return; }
      img = LOADED[id].img.cloneNode(false);
      img.className = "pic__sheet"; img.alt = ""; img.draggable = false;
      img.style.width = s.cols * 100 + "%";
      img.style.height = Math.ceil(s.n / s.cols) * 100 + "%";
      win.appendChild(img);
      gaveUp = false; el.classList.remove("pic--old"); old.innerHTML = "";
      paint();
    });
    if (!img) global.setTimeout(giveUp, PATIENCE_MS);

    return {
      el,
      frame: () => frame,
      show(f) { global.clearTimeout(timer); frame = Math.max(0, Math.min(s.n - 1, f)); paint(); },
      // A few frames in a row, resting on the last. Someone who asked for less
      // motion gets the last one at once.
      play(list, ms) {
        global.clearTimeout(timer);
        if (still()) { frame = list[list.length - 1]; paint(); return; }
        let k = 0;
        const step = () => { frame = list[k]; k += 1; paint(); if (k < list.length) timer = global.setTimeout(step, ms); };
        step();
      },
    };
  }

  const span = (cls, ...kids) => { const e = doc.createElement("span"); e.className = cls; for (const k of kids) if (k) e.append(k); return e; };

  // A CRATE to sort into: the crate, whatever is dropped in it, then the crate's
  // own front again, so the thing really goes inside. `sign` is what the white
  // sign says. A color crate is that color; the rest have their own.
  const CRATE = { Red: 0, Hot: 0, Fast: 0, Sticks: 0, Blue: 1, Cold: 1, Water: 1, Scales: 1, Sinks: 1, Yellow: 2, Day: 2, Green: 3, Land: 3, Plant: 3, Alive: 3, Slow: 3, Floats: 4, Animal: 4, Fur: 4, Night: 5, Air: 5, Feathers: 5, No: 5, "Not alive": 5 };
  function crate(label, i, sign) {
    const k = label in CRATE ? CRATE[label] : [4, 5, 3][i % 3];
    const back = toy("crates", () => ""), front = toy("crates", () => ""), inside = span("bin__in");
    back.show(k); front.show(k + 6);
    const el = span("bin", span("bin__back", back.el), inside, span("bin__front", front.el), span("bin__sign", sign));
    return {
      el, color: k,
      // the thing he sorted flies from where it stood into the crate, and sticks out of the top
      drop(item) {
        const a = item.getBoundingClientRect(), b = inside.getBoundingClientRect();
        const it = span("bin__item"); it.innerHTML = item.innerHTML;
        it.style.setProperty("--fx", a.left + a.width / 2 - b.left - b.width / 2 + "px");
        it.style.setProperty("--fy", a.top + a.height / 2 - b.top - b.height / 2 + "px");
        inside.append(it);
        item.style.visibility = "hidden";
        el.classList.add("bin--in");
      },
    };
  }

  // A balloon with a letter or a number on it; pop() bursts it.
  function letterBalloon(k, text) {
    const b = toy("hunt", () => "🎈"), t = span("hb__text", text);
    b.show(k % 4);
    return { el: span("hb hb--" + (k % 4), b.el, t), pop() { b.show(k % 4 + 4); } };
  }

  // Ones and tens: a rod for every ten, and the ones standing in a stack beside
  // them, all cut from one size of cube.
  function units(tens, ones) {
    const el = span("units");
    const add = (f, cls) => { const u = toy("units", () => ""); u.show(f); u.el.classList.add(cls); el.append(u.el); return u; };
    for (let i = 0; i < tens; i++) add(10, "units__ten");
    if (ones) add(ones - 1, "units__one");
    return el;
  }

  // Blocks seen from their corner, each [column, row] on the floor, the far ones
  // first so a near one stands in front.
  function isoStack(cells, k) {
    const W = 100, H = W * 268 / 240, DX = 47, DY = 23.5; // one block is 94% of its picture wide
    const at = cells.slice().sort((a, b) => a[0] + a[1] - b[0] - b[1]).map((c) => [(c[0] - c[1]) * DX, (c[0] + c[1]) * DY]);
    const x0 = Math.min(...at.map((p) => p[0])), y0 = Math.min(...at.map((p) => p[1]));
    const w = Math.max(...at.map((p) => p[0])) - x0 + W, h = Math.max(...at.map((p) => p[1])) - y0 + H;
    const el = span("iso"), box = span("iso__box");
    box.style.paddingTop = (h / w * 100).toFixed(2) + "%";
    el.style.setProperty("--blocks", (w / W).toFixed(3));
    for (const [x, y] of at) {
      const t = toy("isocube", () => "🟧"); t.show(k);
      t.el.style.cssText = "position:absolute;left:" + ((x - x0) / w * 100).toFixed(2) + "%;top:" + ((y - y0) / h * 100).toFixed(2) + "%;width:" + (W / w * 100).toFixed(2) + "%";
      box.append(t.el);
    }
    el.append(box);
    return el;
  }

  // The scene behind a game. One per screen, under everything, and it never
  // takes a tap. Without its picture the app's own sky simply stays.
  function place(id, node) {
    const screen = node && node.closest ? node.closest(".screen") : null;
    if (!screen) return;
    // New Worlds has ONE play screen: the scene stays, or changes with the world.
    const up = screen.querySelector(":scope > .place");
    if (up && up.dataset.place === id) { if (up.firstChild) screen.classList.add("game--place"); return; }
    if (up) up.remove();
    screen.classList.remove("game--place");
    const el = doc.createElement("div");
    el.className = "place"; el.setAttribute("aria-hidden", "true"); el.dataset.place = id;
    screen.insertBefore(el, screen.firstChild);
    load(id, (ok) => {
      if (!ok) { el.remove(); return; }
      if (el.parentNode !== screen) return; // another world came up first
      const img = LOADED[id].img.cloneNode(false);
      img.className = "place__pic"; img.alt = ""; img.draggable = false;
      el.appendChild(img);
      screen.classList.add("game--place");
    });
  }

  // A cover's sheet is here: from now on, every one of its covers on the page
  // (whenever it was built) shows the picture and not the old mark.
  function arrived(id) {
    const root = doc.documentElement;
    if (root.classList.contains("covers-" + id)) return;
    root.classList.add("covers-" + id);
    const st = doc.createElement("style");
    st.textContent = ".cover--" + id + " > .cover__old { display: none; } .cover--" + id + " > .cover__new { display: block; }";
    doc.head.appendChild(st);
  }

  // A COVER: one picture off a sheet of many, worn by a door or a game's box. It
  // is a string, because most doors are built from strings. The old mark is
  // inside it and shows until the sheet is here; then CSS swaps every cover on
  // the page at once (`covers-<sheet>` on <html>), whenever it was built.
  // `fill`: as wide as its box and the picture's own shape, whatever the box says about height.
  function cover(id, k, old, fill) {
    const s = SHEETS[id];
    if (!s || !(k >= 0 && k < s.n)) return old;
    load(id, (ok) => { if (ok) arrived(id); });
    const part = (i, n) => (n > 1 ? +(i / (n - 1) * 100).toFixed(3) : 0) + "%";
    const rows = Math.ceil(s.n / s.cols);
    // a buddy's second picture is his cheer: CSS can put his arms up by class
    const up = fill ? "--cheer:" + part(1, s.cols) + ";" : "";
    const shape = fill && s.h !== s.w ? ' style="padding-top:' + (s.h / s.w * 100).toFixed(2) + '%"' : "";
    return '<span class="cover cover--' + id + (fill ? " cover--fill" : "") + '" data-cover="' + k + '"' + shape + '><span class="cover__old">' + old + "</span>" +
      '<span class="cover__new' + (fill ? " cover__new--b" : "") + '" style="' + up + 'background-image:url(' + srcOf(id) + ");background-size:" + s.cols * 100 + "% " + rows * 100 +
      "%;background-position:" + part(k % s.cols, s.cols) + " " + part(Math.floor(k / s.cols), rows) + '"></span></span>';
  }
  // The same for a mark that is already on the page.
  function dress(mark, id, k) {
    if (!mark || !SHEETS[id]) return;
    const old = [...mark.childNodes];
    mark.innerHTML = cover(id, k, "");
    const keep = mark.querySelector(".cover__old");
    old.forEach((n) => keep.appendChild(n));
  }

  global.JoshToys = Object.assign(api, { toy, crate, letterBalloon, units, isoStack, place, load, cover, dress, PATIENCE_MS });
})(typeof window !== "undefined" ? window : globalThis);
