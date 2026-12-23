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
  };
  const PLACES = ["site", "garden", "glade"];
  const srcOf = (id) => DIR + id + (SHEETS[id] ? ".webp" : ".jpg");

  const api = { SHEETS, PLACES, srcOf };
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

  // The scene behind a game. One per screen, under everything, and it never
  // takes a tap. Without its picture the app's own sky simply stays.
  function place(id, node) {
    const screen = node && node.closest ? node.closest(".screen") : null;
    if (!screen || screen.querySelector(":scope > .place")) return;
    const el = doc.createElement("div");
    el.className = "place"; el.setAttribute("aria-hidden", "true"); el.dataset.place = id;
    screen.insertBefore(el, screen.firstChild);
    load(id, (ok) => {
      if (!ok) { el.remove(); return; }
      const img = LOADED[id].img.cloneNode(false);
      img.className = "place__pic"; img.alt = ""; img.draggable = false;
      el.appendChild(img);
      screen.classList.add("game--place");
    });
  }

  global.JoshToys = Object.assign(api, { toy, place, load, PATIENCE_MS });
})(typeof window !== "undefined" ? window : globalThis);
