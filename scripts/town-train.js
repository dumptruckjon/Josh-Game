// 🚂 Train Yard — the third New World (PLAN_TOWN.md §3): track puzzles. The
// station is at the top, the destination at the bottom, and EVERY square
// between them is a track tile. He turns tiles (a tap turns one a quarter) to
// lay a route, then presses ▶: the train drives as far as the track joins and
// stops where it breaks, so he has to work out what to fix. Nothing lights up
// as it joins — the owner's ask (2026-12): Josh found the lit tile and stopped
// thinking. The route is his to find; any route that joins counts.
//
// Twelve levels, each adding ONE thing: decoy tracks everywhere (finding the
// route is the puzzle), longer and twistier routes, 🪨 rocks to go round,
// 🔩 bolted tracks that cannot turn (a clue: the route must use them as they
// are), and farm STOPS the train must pass to pick up animals. After three
// runs that don't get there, the next broken track on a real route glows —
// help, never a giveaway at the start.
//
// A puzzle is GENERATED from the level and the shell's seeded rng: a random
// route from the station to the end, its tiles derived from their neighbours
// (so it always joins), every other square a random tile, everything turned
// wrong. TrainLogic.follow is the ONE rule of where the train goes, used by
// the game and by the tests that prove every level solvable and never solved
// at the start.

(function (global) {
  "use strict";
  // sides: 0 north, 1 east, 2 south, 3 west
  const STEP = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const opp = (s) => (s + 2) % 4;
  function sideTo(a, b) { for (let s = 0; s < 4; s++) if (a[0] + STEP[s][0] === b[0] && a[1] + STEP[s][1] === b[1]) return s; return -1; }
  // What each cell of a route needs: the two sides it must join.
  function needs(level) {
    const p = level.path, out = [];
    for (let i = 0; i < p.length; i++) {
      const a = i === 0 ? 0 : sideTo(p[i], p[i - 1]);          // the station is to the north of the first cell
      const b = i === p.length - 1 ? 2 : sideTo(p[i], p[i + 1]); // the end is to the south of the last
      out.push([a, b].sort());
    }
    return out;
  }
  // A tile is a straight (base sides 0,2) or a curve (base 0,1), turned r quarters.
  const kindOf = (pair) => (pair[1] - pair[0] === 2 ? "straight" : "curve");
  function sidesOf(kind, r) { const base = kind === "straight" ? [0, 2] : [0, 1]; return base.map((s) => (s + r) % 4).sort(); }
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  function goodTurns(pair) { const k = kindOf(pair); return [0, 1, 2, 3].filter((r) => same(sidesOf(k, r), pair)); }
  // A route is fair: on the grid, never a cell twice, each step to a neighbour,
  // from the top row to the bottom row, and every tile reachable by turning.
  function check(level) {
    const p = level.path, seen = new Set();
    if (!p || !p.length) return "no path";
    for (let i = 0; i < p.length; i++) {
      const [r, c] = p[i];
      if (r < 0 || c < 0 || r >= level.rows || c >= level.cols) return "cell off the grid";
      if (seen.has(r + "," + c)) return "a cell twice";
      seen.add(r + "," + c);
      if (i && sideTo(p[i - 1], p[i]) < 0) return "a step that is not to a neighbour";
    }
    if (p[0][0] !== 0) return "the first cell must touch the station (top row)";
    if (p[p.length - 1][0] !== level.rows - 1) return "the last cell must touch the end (bottom row)";
    for (const pair of needs(level)) if (pair[0] === pair[1] || !goodTurns(pair).length) return "a tile no turn can fit";
    return "";
  }

  // THE rule of where the train goes. pz: { rows, cols, sc, ec, cells } where
  // cells[r][c] is { rock } or { kind, r }. The train enters the station
  // column's top cell from the north and follows each tile's two sides; it
  // stops at the first square it cannot enter (a rock, a track that does not
  // face it, the edge of the yard, or a square it has been on). It ARRIVES when
  // it leaves the end column's bottom cell to the south.
  function follow(pz) {
    const at = [], seen = new Set();
    let cell = [0, pz.sc], enter = 0;
    for (;;) {
      const [r, c] = cell;
      if (r < 0 || c < 0 || r >= pz.rows || c >= pz.cols) return { cells: at, ok: false, why: "edge" };
      const k = r + "," + c;
      if (seen.has(k)) return { cells: at, ok: false, why: "loop", stop: cell };
      const t = pz.cells[r][c];
      if (!t || t.rock) return { cells: at, ok: false, why: "rock", stop: cell };
      const sides = sidesOf(t.kind, t.r);
      if (sides.indexOf(enter) < 0) return { cells: at, ok: false, why: "turned", stop: cell };
      seen.add(k);
      at.push(cell);
      const exit = sides[0] === enter ? sides[1] : sides[0];
      if (r === pz.rows - 1 && c === pz.ec && exit === 2) return { cells: at, ok: true };
      cell = [r + STEP[exit][0], c + STEP[exit][1]];
      enter = opp(exit);
    }
  }
  // A run is a WIN when the train arrives having passed every stop.
  function wins(pz) {
    const f = follow(pz);
    const passed = new Set(f.cells.map((x) => x[0] + "," + x[1]));
    const missed = (pz.stops || []).filter((s) => !passed.has(s.at[0] + "," + s.at[1]));
    return { follow: f, missed, ok: f.ok && !missed.length };
  }

  // A random route from the top row to the bottom row, length in [lo, hi]
  // (a seeded depth-first search that backtracks; a level is small enough).
  function route(rows, cols, lo, hi, rng) {
    const pick = (a) => a.splice(Math.floor(rng() * a.length), 1)[0];
    for (let tries = 0; tries < 400; tries++) {
      const sc = Math.floor(rng() * cols);
      const path = [[0, sc]], seen = new Set(["0," + sc]);
      let budget = 4000;
      const go = () => {
        if (--budget < 0) return false;
        const [r, c] = path[path.length - 1];
        if (r === rows - 1 && path.length >= lo && path.length <= hi && rng() < 0.6) return true;
        if (path.length >= hi) return r === rows - 1 && path.length >= lo;
        const opts = [0, 1, 2, 3].filter((s) => {
          const n = [r + STEP[s][0], c + STEP[s][1]];
          return n[0] >= 0 && n[1] >= 0 && n[0] < rows && n[1] < cols && !seen.has(n[0] + "," + n[1]);
        });
        while (opts.length) {
          const s = pick(opts);
          const n = [r + STEP[s][0], c + STEP[s][1]];
          path.push(n); seen.add(n[0] + "," + n[1]);
          if (go()) return true;
          path.pop(); seen.delete(n[0] + "," + n[1]);
        }
        return r === rows - 1 && path.length >= lo;
      };
      if (go() && check({ rows, cols, path }) === "") return path;
    }
    return null;
  }

  // The STOPS a level can ask for, in the order they are introduced.
  const STOP_KINDS = [
    { pic: "🐄", one: "cow", many: "cows" },
    { pic: "🐑", one: "sheep", many: "sheep" },
  ];
  // Build a puzzle: the route, rocks off it, bolted tracks ON it (turned
  // right — a clue), stops on it (never its first or last square), every other
  // square a random tile, and every turnable track turned wrong.
  function makePuzzle(lv, rng) {
    const rnd = (n) => Math.floor(rng() * n);
    for (let tries = 0; tries < 60; tries++) {
      const path = route(lv.rows, lv.cols, lv.len[0], lv.len[1], rng);
      if (!path) continue;
      const need = needs({ rows: lv.rows, cols: lv.cols, path });
      const onPath = new Map(path.map((p, i) => [p[0] + "," + p[1], i]));
      const off = [];
      for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) if (!onPath.has(r + "," + c)) off.push([r, c]);
      if (off.length < (lv.rocks || 0)) continue;
      const rocks = new Set();
      const offPool = off.slice();
      for (let i = 0; i < (lv.rocks || 0); i++) { const p = offPool.splice(rnd(offPool.length), 1)[0]; rocks.add(p[0] + "," + p[1]); }
      // stops and bolts: different squares in the MIDDLE of the route
      const mid = path.slice(1, -1).map((p, i) => i + 1);
      if (mid.length < (lv.stops || 0) + (lv.bolts || 0)) continue;
      const take = () => mid.splice(rnd(mid.length), 1)[0];
      const stops = [];
      for (let i = 0; i < (lv.stops || 0); i++) stops.push({ at: path[take()], kind: STOP_KINDS[i % STOP_KINDS.length], n: 2 + rnd(2) });
      const bolts = new Set();
      for (let i = 0; i < (lv.bolts || 0); i++) bolts.add(take());
      const cells = [];
      for (let r = 0; r < lv.rows; r++) {
        cells.push([]);
        for (let c = 0; c < lv.cols; c++) {
          const k = r + "," + c;
          if (rocks.has(k)) { cells[r].push({ rock: true }); continue; }
          const i = onPath.get(k);
          if (i == null) { cells[r].push({ kind: rng() < 0.55 ? "curve" : "straight", r: rnd(4) }); continue; }
          const kind = kindOf(need[i]), good = goodTurns(need[i]);
          if (bolts.has(i)) { cells[r].push({ kind, r: good[0], bolt: true, route: i }); continue; }
          const wrong = [0, 1, 2, 3].filter((x) => good.indexOf(x) < 0);
          cells[r].push({ kind, r: wrong[rnd(wrong.length)], route: i, good });
        }
      }
      const pz = { rows: lv.rows, cols: lv.cols, sc: path[0][1], ec: path[path.length - 1][1], path, cells, stops };
      // never solved at the start — nor even reaching the end on a route of
      // decoys, or a first ▶ would arrive (skipping the stops) by luck. Measured,
      // the generator has never made one (0 of 36,000 seeds), so this guarantees
      // by construction what the tests check as a property of the data.
      if (follow(pz).ok) continue;
      return pz;
    }
    return null;
  }
  // The solution laid in (what a test turns every route tile to).
  function solve(pz) {
    for (const row of pz.cells) for (const t of row) if (t.good) t.r = t.good[0];
    return pz;
  }

  const LEVELS = [
    { id: "first", name: "First Track", icon: "🛤️", rows: 3, cols: 3, len: [3, 3], to: "🏞️", toName: "park" },
    { id: "bend", name: "Round the Bend", icon: "↪️", rows: 3, cols: 3, len: [5, 5], to: "🏰", toName: "castle" },
    { id: "zigzag", name: "Zig Zag", icon: "〰️", rows: 4, cols: 3, len: [6, 7], to: "🎡", toName: "fair" },
    { id: "longway", name: "The Long Way", icon: "🧭", rows: 4, cols: 3, len: [8, 9], to: "🏖️", toName: "beach" },
    { id: "rocks", name: "Rocky Road", icon: "🪨", rows: 4, cols: 3, len: [6, 8], rocks: 2, to: "🏔️", toName: "mountain" },
    { id: "bigyard", name: "Big Yard", icon: "🗺️", rows: 5, cols: 3, len: [8, 10], to: "🏫", toName: "school" },
    { id: "bolts", name: "Bolted Down", icon: "🔩", rows: 4, cols: 3, len: [7, 9], bolts: 2, to: "🏭", toName: "factory" },
    { id: "cows", name: "Pick Up the Cows", icon: "🐄", rows: 4, cols: 3, len: [7, 9], stops: 1, to: "🏡", toName: "farm" },
    { id: "rockbolt", name: "Rocks and Bolts", icon: "⛏️", rows: 5, cols: 3, len: [8, 10], rocks: 2, bolts: 2, to: "🏟️", toName: "stadium" },
    { id: "farm", name: "Farm Run", icon: "🌾", rows: 5, cols: 3, len: [9, 11], rocks: 1, stops: 1, to: "🏡", toName: "farm" },
    { id: "twostops", name: "Two Stops", icon: "🐑", rows: 5, cols: 3, len: [9, 12], stops: 2, to: "🏡", toName: "farm" },
    { id: "grand", name: "The Grand Line", icon: "🚄", rows: 5, cols: 3, len: [11, 13], rocks: 1, bolts: 2, stops: 2, to: "🏙️", toName: "city" },
  ];
  const TrainLogic = { needs, kindOf, sidesOf, goodTurns, check, sideTo, follow, wins, route, makePuzzle, solve, LEVELS, STOP_KINDS };
  if (typeof module !== "undefined" && module.exports) module.exports = TrainLogic;
  global.TrainLogic = TrainLogic;

  const T = global.Town;
  const doc = global.document;
  if (!T || !doc) return;
  const el = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  const COUNT = ["", "One", "Two", "Three", "Four", "Five"];
  const HELP_AFTER = 3; // runs that don't get there, then the next broken track glows

  // One track tile, drawn with its base sides (0,2 or 0,1); the button turns it.
  function tileSvg(kind) {
    const d = kind === "straight" ? "M50 0 L50 100" : "M50 0 Q50 50 100 50";
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
      '<path class="trn-ties" d="' + d + '" fill="none" stroke-width="34" stroke-dasharray="6 9"/>' +
      '<path class="trn-rail" d="' + d + '" fill="none" stroke-width="24"/>' +
      '<path class="trn-gap" d="' + d + '" fill="none" stroke-width="14"/>' +
      "</svg>";
  }
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

  function play(api, lv) {
    const pz = makePuzzle(lv, api.rng);
    const scene = el("div", "trn-scene");
    // the yard is sized by its ROWS as well as its columns, so a five-row yard
    // still fits his phone with the station, the end and ▶ on screen
    scene.style.setProperty("--cols", lv.cols);
    scene.style.setProperty("--rows", lv.rows);
    const top = el("div", "trn-end trn-end--from", '<span aria-hidden="true">🚉</span>');
    top.setAttribute("role", "img");
    top.setAttribute("aria-label", "The station");
    const grid = el("div", "trn-grid");
    grid.style.setProperty("--cols", lv.cols);
    const bottom = el("div", "trn-end trn-end--to", '<span aria-hidden="true">' + lv.to + "</span>");
    bottom.setAttribute("role", "img");
    bottom.setAttribute("aria-label", "The " + lv.toName);
    top.style.setProperty("--cols", lv.cols);
    bottom.style.setProperty("--cols", lv.cols);
    top.firstChild.style.gridColumn = String(pz.sc + 1);
    bottom.firstChild.style.gridColumn = String(pz.ec + 1);
    const stopAt = new Map(pz.stops.map((s) => [s.at[0] + "," + s.at[1], s]));
    const tiles = []; // every turnable or bolted tile, row by row
    const at = {};    // "r,c" -> tile
    for (let r = 0; r < lv.rows; r++) {
      for (let c = 0; c < lv.cols; c++) {
        const cell = pz.cells[r][c];
        if (cell.rock) {
          const d = el("div", "trn-cell trn-cell--rock", '<span aria-hidden="true">🪨</span>');
          d.setAttribute("role", "img");
          d.setAttribute("aria-label", "A rock");
          grid.appendChild(d);
          continue;
        }
        const stop = stopAt.get(r + "," + c);
        const t = { cell, rc: [r, c], turns: 0 };
        t.b = el("button", "trn-cell trn-tile tap" + (cell.bolt ? " trn-tile--bolt" : ""),
          '<span class="trn-tile__in">' + tileSvg(cell.kind) + "</span>" +
          (cell.bolt ? '<span class="trn-bolt" aria-hidden="true">🔩</span>' : "") +
          (stop ? '<span class="trn-stop" aria-hidden="true">' + stop.kind.pic.repeat(stop.n) + "</span>" : ""));
        t.b.type = "button";
        t.b.setAttribute("aria-label", (cell.bolt ? "Bolted track" : "Track") + (stop ? ", " + stop.n + " " + stop.kind.many + " waiting" : ""));
        t.b.dataset.row = r;
        t.b.dataset.col = c;
        // A turn is a move, never a wrong tap (data-free); a bolted track is
        // the one that can't turn, and says so.
        if (!cell.bolt) t.b.dataset.free = "1";
        grid.appendChild(t.b);
        tiles.push(t);
        at[r + "," + c] = t;
      }
    }
    // the animals that get on ride ON the train (absolute, so the yard never moves)
    const train = el("span", "trn-train", '🚂<span class="trn-train__riders"></span>');
    train.setAttribute("aria-hidden", "true");
    const riders = train.querySelector(".trn-train__riders");
    const gridWrap = el("div", "trn-gridwrap");
    gridWrap.append(grid, train);
    const go = el("button", "btn-big trn-go tap", "▶");
    go.type = "button";
    go.setAttribute("aria-label", "Go, train!");
    go.dataset.free = "1"; // a run is a test, never a wrong tap
    // ▶ stands in the END row, in a column away from the destination, so the
    // whole yard and its button fit one phone screen
    go.style.gridColumn = String(pz.ec <= lv.cols - 2 ? lv.cols : 1);
    go.style.gridRow = "1";
    bottom.firstChild.style.gridRow = "1";
    bottom.appendChild(go);
    scene.append(top, gridWrap, bottom);
    api.stage.appendChild(scene);

    const paint = (t) => {
      t.b.querySelector(".trn-tile__in").style.transform = "rotate(" + (t.cell.r * 90 + t.turns * 360) + "deg)";
      // data-fits: what a test reads (never shown) — does a ROUTE tile fit its place
      if (t.cell.good) t.b.dataset.fits = t.cell.good.indexOf(t.cell.r) >= 0 ? "1" : "0";
    };
    tiles.forEach(paint);
    // The test contract: the next route track that does not fit yet, or ▶
    // once the route is laid. data-correct is never drawn (noAutoHint), so it
    // gives a child nothing; it is how the harness plays a level.
    const nextBroken = () => {
      for (let i = 0; i < pz.path.length; i++) {
        const t = at[pz.path[i][0] + "," + pz.path[i][1]];
        if (t.cell.good && t.cell.good.indexOf(t.cell.r) < 0) return t;
      }
      return null;
    };
    const ask = () => { const t = nextBroken(); api.next(t ? t.b : go); };
    let rolling = false, fails = 0;

    function home() {
      train.dataset.dx = 0; train.dataset.dy = 0;
      train.classList.remove("trn-train--on");
      api.move(train, 0, 0, 1);
    }
    function run() {
      rolling = true;
      tiles.forEach((t) => t.b.classList.remove("trn-tile--help"));
      api.next([]);
      const res = wins(pz);
      const stops = res.follow.cells.map((p) => at[p[0] + "," + p[1]].b);
      if (res.follow.ok) stops.push(bottom.firstChild);
      train.classList.add("trn-train--on");
      const onBoard = [];
      let j = 0;
      const hop = () => {
        if (j < stops.length) {
          const g = api.gap(train, stops[j]);
          const dx = +(train.dataset.dx || 0) + g.dx, dy = +(train.dataset.dy || 0) + g.dy;
          train.dataset.dx = dx; train.dataset.dy = dy;
          api.move(train, dx, dy, 360);
          api.tone(NOTES[j % NOTES.length], { duration: 0.12, gain: 0.12 });
          const p = res.follow.cells[j];
          const stop = p && stopAt.get(p[0] + "," + p[1]);
          if (stop) {
            onBoard.push(stop);
            riders.textContent = onBoard.map((s) => s.kind.pic.repeat(s.n)).join(" ");
            api.say(COUNT[stop.n] + " " + stop.kind.many + " hop on!");
          }
          j += 1;
          api.later(hop, api.reduce() ? 0 : 400);
          return;
        }
        if (res.ok) {
          const cargo = onBoard.length ? list(onBoard.map((s) => COUNT[s.n].toLowerCase() + " " + s.kind.many)) : "";
          api.done(cargo ? "Choo choo! You took " + cargo + " to the " + lv.toName + "!" : "Choo choo! The train got to the " + lv.toName + "!");
          return;
        }
        // not there yet: say where it stopped, then back to the station
        fails += 1;
        let line;
        if (res.follow.ok) line = "The train got to the " + lv.toName + ", but it didn't stop for the " + list(res.missed.map((s) => s.kind.many)) + "! Find a way past them.";
        else if (res.follow.why === "rock") line = "Bump! A rock is in the way.";
        else if (res.follow.why === "edge") line = "Whoa! The track runs off the edge.";
        else if (res.follow.why === "loop") line = "Round and round! The track goes back on itself.";
        else line = "The track stops here! Turn some more.";
        const stopEl = res.follow.stop && at[res.follow.stop[0] + "," + res.follow.stop[1]];
        api.bump(stopEl ? stopEl.b : train, line);
        api.later(() => {
          home();
          riders.textContent = "";
          rolling = false;
          if (fails >= HELP_AFTER) {
            const t = nextBroken();
            if (t) { t.b.classList.add("trn-tile--help"); api.say("Look at the shining track!"); }
          }
          ask();
        }, api.reduce() ? 0 : 1300);
      };
      hop();
    }

    tiles.forEach((t) => t.b.addEventListener("click", () => {
      if (rolling) return;
      if (t.cell.bolt) { api.bump(t.b, "That track is bolted down! It can't turn. Make the others join it."); return; }
      t.cell.r = (t.cell.r + 1) % 4;
      if (t.cell.r === 0) t.turns += 1; // keep turning the same way round
      paint(t);
      t.b.classList.remove("trn-tile--help");
      api.tone(392, { duration: 0.08, gain: 0.1 });
      ask();
    }));
    go.addEventListener("click", () => { if (!rolling) run(); });

    const extra = [];
    if (lv.rocks) extra.push("Go round the rocks.");
    if (lv.bolts) extra.push("Bolted tracks can't turn.");
    if (pz.stops.length) extra.push("Pick up the " + list(pz.stops.map((s) => s.kind.many)) + " on the way!");
    api.prompt("🚉 🛤️ " + (pz.stops.map((s) => s.kind.pic).join(" ") + " ").trimStart() + "➡️ " + lv.to,
      "Make a track from the station to the " + lv.toName + ", then press go! " + extra.join(" "));
    ask();
  }

  T.register({
    id: "train",
    name: "Train Yard",
    icon: "🚂",
    color: "#cfe8ff",
    say: "Welcome to the Train Yard! Pick a track.",
    noAutoHint: true,
    levels: LEVELS.map((l) => Object.assign({ doneIcon: "🚂" }, l)),
    play(api, level) { play(api, level); },
    logic: TrainLogic,
  });
})(typeof window !== "undefined" ? window : globalThis);
