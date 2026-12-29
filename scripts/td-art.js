// Fort Josh's pictures: every bad guy, boss, tower and army guy as a little 3D toy.
// This file knows which picture is which and paints one; td-render.js says where.
// The sheets are drawn by tools/fort-art.py, in the orders written here (a test holds
// the two together), and are fetched only when a battle opens.
//
//   TDArt.want(world)                    ask for the sheets this battle needs
//   TDArt.foe(type, step) / boss / tower / crew     -> [sheet, frame] or null
//   TDArt.paint(ctx, pic, x, y, w, opts) -> true (painted), "soon" (on its way: paint
//                                           nothing yet) or false (it will not come: draw it)
(function (global) {
  // Two steps each, in this order. The last one is the mole while it is under the ground.
  const FOES = ["sock", "marble", "balloon", "blob", "mudlet", "knight", "bull", "healer", "pinata", "brick",
    "ghost", "battery", "mole", "hawk", "cushion", "screw", "slime", "tinplane",
    "racer", "bucket", "bubblewrap", "duck", "drum", "sparkler", "boombox",
    "acorn", "ant", "yoyo", "die", "mitten", "yarn", "rag", "cog", "wad", "peanut", "chair", "housekey",
    "carton", "clip", "leaflet", "reject", "pellet", "offcut", "popper", "sweet", "streamer", "molehill"];
  // Two steps, then the same two with red eyes and a big shout: nearly beaten.
  const BOSSES = ["bedmonster", "tickmaster", "titan", "movingvan", "housedog", "bigmagnet", "stamper", "bigpresent", "vacuumking", "thestatic"];
  const ANGRY_AT = 0.34;
  // The towers: how many pictures each look has. `turn`: five sides (it faces what it
  // shoots at; the other three are the mirror image), `spin`: it goes round by itself.
  const LOOKS = [
    ["dart1", 5, "turn"], ["dart2", 5, "turn"], ["dart3", 5, "turn"], ["darta", 5, "turn"], ["dartb", 10, "turn"], ["dartc", 5, "turn"],
    ["mortar1", 5, "turn"], ["mortar2", 5, "turn"], ["mortar3", 5, "turn"], ["mortara", 5, "turn"], ["mortarb", 5, "turn"],
    ["fan1", 3, "spin"], ["fan2", 3, "spin"], ["fan3", 3, "spin"], ["fana", 3, "spin"], ["fanb", 3, "spin"], ["fanc", 3, "spin"],
    ["camp1", 2, "wave"], ["camp2", 2, "wave"], ["camp3", 2, "wave"], ["campa", 2, "wave"], ["campb", 2, "wave"]];
  const SIDES = 5;
  const CREW = ["1", "2", "3", "a", "b"];      // the camp's rank or its final form; step, step, swing
  // The places, in this order on the road, the furniture and the doorway sheets.
  const WORLDS = ["bedroom", "backyard", "toystore", "attic", "garage", "moving", "newhouse", "sortline", "toyworks", "party"];
  const MARKS = ["pad", "power", "lever0", "lever1", "flag", "door"];
  // One square of road: along ("h"), up ("v"), or a corner. `siding`: the lever's other track.
  const road = (world, way, n) => { const w = world === "siding" ? WORLDS.length : WORLDS.indexOf(world); return w < 0 ? null : ["td-road", w * 5 + (way === "h" ? n & 1 : way === "v" ? 2 + (n & 1) : 4)]; };
  const room = (world, kind) => { const w = WORLDS.indexOf(world); return w < 0 ? null : ["td-room", w * 3 + kind % 3]; };
  const mark = (name) => { const i = MARKS.indexOf(name), w = WORLDS.indexOf(name); return i >= 0 ? ["td-marks", i] : w >= 0 ? ["td-marks", MARKS.length + w] : null; };
  const floorId = (world) => "td-floor-" + world;
  // Where the ground is in each sheet's frame (0 the top, 1 the bottom) and how wide the
  // frame is, in the units the models are built in.
  const FRAME = {
    "td-foes": { ground: 0.9266, wide: 3.2 }, "td-boss": { ground: 0.889, wide: 4 },
    "td-towers": { ground: 0.7526, wide: 3.36 }, "td-crew": { ground: 0.88, wide: 3 },
    "td-room": { ground: 0.8009, wide: 2.7 }, "td-marks": { ground: 0.795, wide: 2.7 }, "td-road": { ground: 0.5, wide: 1 },
  };

  const start = {}; { let n = 0; for (const [name, c] of LOOKS) { start[name] = n; n += c; } }
  const looks = {}; for (const [name, c, how] of LOOKS) looks[name] = { n: c, how };
  const foe = (type, step) => { const i = FOES.indexOf(type); return i < 0 ? null : ["td-foes", i * 2 + (step & 1)]; };
  const boss = (type, step, angry) => { const i = BOSSES.indexOf(type); return i < 0 ? null : ["td-boss", i * 4 + (angry ? 2 : 0) + (step & 1)]; };
  const lookOf = (line, tier, branch) => line + (tier >= 4 ? branch || "a" : tier);
  // `side`: how far round from "at him" it points, 0..4 (an eighth of a turn each).
  function tower(line, tier, branch, side, step) {
    const name = lookOf(line, tier, branch), L = looks[name];
    if (!L) return null;
    const k = L.how === "turn" ? side + SIDES * (step % (L.n / SIDES)) : step % L.n;
    return ["td-towers", start[name] + k];
  }
  const crew = (rank, pose) => { const i = CREW.indexOf(String(rank)); return i < 0 ? null : ["td-crew", i * 3 + pose]; };

  // ---- fetching and painting ----
  const asked = {};                            // sheet -> { at, ok }
  const cuts = new Map();                      // sheet|frame|size|tint -> a small canvas
  const T = () => global.JoshToys;
  function ask(id) {
    if (asked[id] && asked[id].ok !== false) return;
    const q = asked[id] = { at: Date.now(), ok: null };
    if (!T() || !T().load) { q.ok = false; return; }
    T().load(id, (ok) => { q.ok = !!ok; api.came += 1; });
  }
  const placeOf = (world) => (WORLDS.includes(world) ? [floorId(world), "td-road", "td-room", "td-marks"] : []);
  const want = (world) => placeOf(world).concat("td-towers", "td-foes", "td-crew", "td-boss").forEach(ask);
  // "here" when the whole place can be laid, "soon" while any of it is on its way, else "late".
  function place(world) {
    const ids = placeOf(world);
    return !ids.length ? "late" : ids.every(here) ? "here" : ids.some((id) => !here(id) && late(id)) ? "late" : "soon";
  }
  const here = (id) => !!(asked[id] && asked[id].ok);
  const late = (id) => { const q = asked[id]; return !q || q.ok === false || (q.ok === null && Date.now() - q.at > ((T() && T().PATIENCE_MS) || 5000)); };

  // One picture at the size it is drawn, with a dark edge round it: on a road full of
  // toys, on a pale floor, the edge is what keeps one from running into the next.
  function cutOut(id, k, px, tint) {
    if (id === "td-road") return flatCut(id, k, px);
    const key = id + "|" + k + "|" + px + "|" + (tint || "");
    let cv = cuts.get(key);
    if (cv) return cv;
    T().frame(id, k, (full) => {               // (at once: its sheet is here)
      if (!full) return;
      const h = Math.max(1, Math.round(px * full.height / full.width)), dark = document.createElement("canvas");
      cv = document.createElement("canvas"); cv.width = dark.width = px; cv.height = dark.height = h;
      const d = dark.getContext("2d"), o = cv.getContext("2d"), e = Math.max(id === "td-marks" ? 1 : 1.45, px * 0.018);
      d.imageSmoothingQuality = o.imageSmoothingQuality = "high";
      d.drawImage(full, 0, 0, px, h);
      d.globalCompositeOperation = "source-in"; d.fillStyle = "#181230"; d.fillRect(0, 0, px, h);
      for (let i = 0; i < 8; i++) o.drawImage(dark, e * Math.cos(i * Math.PI / 4), e * Math.sin(i * Math.PI / 4));
      o.drawImage(full, 0, 0, px, h);
      if (tint) { o.globalCompositeOperation = "source-atop"; o.fillStyle = tint; o.fillRect(0, 0, px, h); }
    });
    if (!cv) return null;
    if (cuts.size > 500) cuts.clear();
    cuts.set(key, cv);
    return cv;
  }
  // …and a square of floor or road, which has no edge: it runs into the next one.
  function flatCut(id, k, px) {
    const key = id + "|" + k + "|" + px;
    if (!cuts.has(key)) T().frame(id, k, (full) => {
      if (!full) return;
      const cv = document.createElement("canvas"); cv.width = cv.height = px;
      const o = cv.getContext("2d"); o.imageSmoothingQuality = "high"; o.drawImage(full, 0, 0, px, px);
      cuts.set(key, cv);
    });
    return cuts.get(key) || null;
  }
  const floor = (world, px) => (here(floorId(world)) ? flatCut(floorId(world), 0, px) : null);
  // How far the top of the picture is above its ground, in frames (read off it once).
  const tops = new Map();
  function topOf(pic) {
    const key = pic[0] + "|" + (pic[0] === "td-marks" ? pic[1] + "m" : pic[1] >> 1);
    if (tops.has(key)) return tops.get(key);
    let t = null;
    T().frame(pic[0], pic[1], (cv) => {
      if (!cv) return;
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let i = 3; while (i < d.length && d[i] < 90) i += 4;
      t = (cv.height * FRAME[pic[0]].ground - Math.floor(i / 4 / cv.width)) / cv.width;
    });
    if (t !== null) tops.set(key, t);
    return t;
  }
  // …and how much of its frame it fills from side to side.
  const wides = new Map();
  function wideOf(pic) {
    const key = pic.join("|");
    if (!wides.has(key)) T().frame(pic[0], pic[1], (cv) => {
      if (!cv) return;
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let l = cv.width, r = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 90) { const x = (i >> 2) % cv.width; if (x < l) l = x; if (x > r) r = x; }
      wides.set(key, r > l ? (r - l + 1) / cv.width : 1);
    });
    return wides.get(key) || 1;
  }
  // Paint `pic` so that its ground is at (x, y) and its frame is `w` wide.
  function paint(ctx, pic, x, y, w, opts) {
    if (!pic) return false;
    const id = pic[0], o = opts || {};
    if (!here(id)) return late(id) ? false : "soon";
    const cv = cutOut(id, pic[1], Math.max(8, Math.round(w * (o.dpr || 1))), o.tint);
    if (!cv) return false;
    const h = w * cv.height / cv.width;
    if (o.mid) { ctx.drawImage(cv, x - w / 2, y - h / 2, w, h); return true; }      // (laid flat: its middle at x, y)
    if (o.flip) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(cv, -w / 2, y - h * FRAME[id].ground, w, h); ctx.restore(); }
    else ctx.drawImage(cv, x - w / 2, y - h * FRAME[id].ground, w, h);
    return true;
  }

  // (`came`: how many sheets have arrived or been given up, so a board that is standing
  // still knows to paint itself again)
  const api = global.TDArt = { came: 0, FOES, BOSSES, LOOKS, SIDES, CREW, FRAME, ANGRY_AT, WORLDS, MARKS, foe, boss, tower, crew, road, room, mark, floor, floorId, place, lookOf, want, ask, here, late, paint, topOf, wideOf, clear: () => cuts.clear() };
  if (typeof module !== "undefined" && module.exports) module.exports = global.TDArt;
})(typeof window !== "undefined" ? window : globalThis);
