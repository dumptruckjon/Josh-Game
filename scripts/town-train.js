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

  // THE rule of where the train goes. pz: { rows, cols, cells, trains } where
  // cells[r][c] is { rock } or { kind, r } and each train has its station
  // column sc and end column ec (a one-train board may give sc/ec instead).
  // Train ti enters its station column's top cell from the north and follows
  // each tile's two sides; it stops at the first square it cannot enter (a
  // rock, a track that does not face it, the edge of the yard, a square it has
  // been on) or when its COAL is burnt (pz.coal squares). It ARRIVES when it
  // leaves its own end column's bottom cell to the south; leaving by another
  // train's end is "wrong".
  function follow(pz, ti) {
    const ts = trainsOf(pz), tr = ts[ti || 0];
    const at = [], seen = new Set();
    let cell = [0, tr.sc], enter = 0;
    for (;;) {
      if (pz.coal && at.length >= pz.coal) return { cells: at, ok: false, why: "coal" };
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
      if (r === pz.rows - 1 && exit === 2 && c === tr.ec) return { cells: at, ok: true };
      if (r === pz.rows - 1 && exit === 2 && ts.some((o) => o.ec === c)) return { cells: at, ok: false, why: "wrong" };
      cell = [r + STEP[exit][0], c + STEP[exit][1]];
      enter = opp(exit);
    }
  }
  // A run is a WIN when every train arrives and every stop was passed.
  function wins(pz) {
    const runs = trainsOf(pz).map((_, i) => follow(pz, i));
    const passed = new Set();
    for (const f of runs) for (const x of f.cells) passed.add(x[0] + "," + x[1]);
    const missed = (pz.stops || []).filter((s) => !passed.has(s.at[0] + "," + s.at[1]));
    return { follow: runs[0], runs, missed, ok: runs.every((f) => f.ok) && !missed.length };
  }

  // A random route from the top row to the bottom row, length in [lo, hi]
  // (a seeded depth-first search that backtracks; a level is small enough),
  // never on a BLOCKED square — the squares another train's route has taken.
  // `fix` pins the start and end columns (a second way between the same two).
  function route(rows, cols, lo, hi, rng, blocked, fix) {
    const pick = (a) => a.splice(Math.floor(rng() * a.length), 1)[0];
    const bl = blocked || new Set();
    const tops = [];
    for (let c = 0; c < cols; c++) if (!bl.has("0," + c)) tops.push(c);
    if (fix) tops.splice(0, tops.length, fix.sc);
    const atEnd = (r, c) => r === rows - 1 && (!fix || c === fix.ec);
    if (!tops.length) return null;
    for (let tries = 0, most = fix ? 12 : 400; tries < most; tries++) {
      const sc = tops[Math.floor(rng() * tops.length)];
      const path = [[0, sc]], seen = new Set(["0," + sc]);
      let budget = fix ? 500 : 4000;
      const go = () => {
        if (--budget < 0) return false;
        const [r, c] = path[path.length - 1];
        if (atEnd(r, c) && path.length >= lo && path.length <= hi && rng() < 0.6) return true;
        if (path.length >= hi) return atEnd(r, c) && path.length >= lo;
        const opts = [0, 1, 2, 3].filter((s) => {
          const n = [r + STEP[s][0], c + STEP[s][1]];
          return n[0] >= 0 && n[1] >= 0 && n[0] < rows && n[1] < cols && !seen.has(n[0] + "," + n[1]) && !bl.has(n[0] + "," + n[1]);
        });
        while (opts.length) {
          const s = pick(opts);
          const n = [r + STEP[s][0], c + STEP[s][1]];
          path.push(n); seen.add(n[0] + "," + n[1]);
          if (go()) return true;
          path.pop(); seen.delete(n[0] + "," + n[1]);
        }
        return atEnd(r, c) && path.length >= lo;
      };
      if (go() && check({ rows, cols, path }) === "") return path;
    }
    return null;
  }

  // ---- What a child can REASON about (2026-12) ---------------------------------
  // The first Train Yard was easy for a reason that measuring showed: on a
  // typical board every wrong turn died within a square or two (the edge of a
  // three-wide yard, a rock), so he could press ▶, fix the tile the train
  // stopped on, and press again — never thinking more than one square ahead.
  // Rocks and bolts made it EASIER, not harder: both cut wrong turns off. So
  // a board is now CHOSEN for what it asks: the solver below finds every route
  // the tiles allow, and a board is kept when its route is the only one and
  // its wrong turns run on for squares before they fail (a TRAP: he has to
  // notice that the mistake was back where he turned).
  const trainsOf = (pz) => pz.trains || [{ sc: pz.sc, ec: pz.ec, path: pz.path }];
  // The exits a train entering a square from `enter` could leave by: a
  // straight goes straight on, a curve turns either way, a bolt one way only.
  function exitsOf(t, enter) {
    if (!t || t.rock) return [];
    if (t.bolt) { const s = sidesOf(t.kind, t.r); return s.indexOf(enter) < 0 ? [] : [s[0] === enter ? s[1] : s[0]]; }
    return t.kind === "straight" ? [opp(enter)] : [(enter + 1) % 4, (enter + 3) % 4];
  }
  // Every route train `ti` COULD take (up to `cap`): it reaches its own end,
  // passes every stop placed for it, and burns no more than the coal.
  function routesFor(pz, ti, cap) {
    const tr = trainsOf(pz)[ti || 0];
    const need = (pz.stops || []).filter((s) => (s.train || 0) === (ti || 0)).map((s) => s.at[0] + "," + s.at[1]);
    const out = [], seen = new Set(), path = [];
    const lim = cap || 50;
    const go = (r, c, enter) => {
      if (out.length >= lim || r < 0 || c < 0 || r >= pz.rows || c >= pz.cols) return;
      const k = r + "," + c;
      if (seen.has(k) || (pz.coal && path.length >= pz.coal)) return;
      const ex = exitsOf(pz.cells[r][c], enter);
      if (!ex.length) return;
      seen.add(k); path.push([r, c]);
      for (const x of ex) {
        if (r === pz.rows - 1 && c === tr.ec && x === 2) { if (need.every((n) => seen.has(n))) out.push(path.slice()); continue; }
        go(r + STEP[x][0], c + STEP[x][1], opp(x));
      }
      seen.delete(k); path.pop();
    };
    go(0, tr.sc, 0);
    return out;
  }
  // How many ways the WHOLE board can be laid: one train's routes, or the
  // pairs of routes two trains can take without sharing a square.
  function solutions(pz, cap) {
    const ts = trainsOf(pz);
    if (ts.length === 1) return routesFor(pz, 0, cap).map((r) => [r]);
    const a = routesFor(pz, 0, cap), b = routesFor(pz, 1, cap), out = [];
    for (const x of a) {
      const used = new Set(x.map((p) => p[0] + "," + p[1]));
      for (const y of b) if (y.every((p) => !used.has(p[0] + "," + p[1]))) { out.push([x, y]); if (out.length >= (cap || 50)) return out; }
    }
    return out;
  }
  // The longest a wrong branch runs (squares) before it can go no further.
  function runOn(pz, r, c, enter, seen) {
    if (r < 0 || c < 0 || r >= pz.rows || c >= pz.cols) return 0;
    const k = r + "," + c;
    if (seen.has(k)) return 0;
    const ex = exitsOf(pz.cells[r][c], enter);
    if (!ex.length) return 0;
    seen.add(k);
    let best = 0;
    for (const x of ex) best = Math.max(best, runOn(pz, r + STEP[x][0], c + STEP[x][1], opp(x), seen));
    seen.delete(k);
    return best + 1;
  }
  // TRAPS: turns on the route where the wrong way runs on for at least
  // TRAP_RUN squares before it dies, so the mistake is a long way back.
  const TRAP_RUN = 3;
  function trapsOf(pz) {
    let n = 0;
    for (const tr of trainsOf(pz)) {
      const seen = new Set();
      let enter = 0;
      for (let i = 0; i < tr.path.length; i++) {
        const [r, c] = tr.path[i], t = pz.cells[r][c];
        const exit = i + 1 < tr.path.length ? sideTo(tr.path[i], tr.path[i + 1]) : 2;
        seen.add(r + "," + c);
        if (!t.bolt && t.kind === "curve") {
          const alt = [(enter + 1) % 4, (enter + 3) % 4].find((x) => x !== exit);
          if (runOn(pz, r + STEP[alt][0], c + STEP[alt][1], opp(alt), new Set(seen)) >= TRAP_RUN) n += 1;
        }
        enter = opp(exit);
      }
    }
    return n;
  }

  // The STOPS a level can ask for, in the order they are introduced.
  const STOP_KINDS = [
    { pic: "🐄", one: "cow", many: "cows" },
    { pic: "🐑", one: "sheep", many: "sheep" },
  ];
  // Each train has its own picture, and its end wears the same one.
  const TRAIN_PICS = ["🚂", "🚅"];
  // One candidate board: each train's route (the second never on the first's
  // squares), rocks off every route, bolted tracks ON a route (turned right —
  // a clue), stops on a route (never its first or last square), every other
  // square a random tile, and every turnable track turned wrong.
  function candidate(lv, rng) {
    const rnd = (n) => Math.floor(rng() * n);
    const n = lv.trains || 1;
    for (let tries = 0; tries < 60; tries++) {
      const paths = [], taken = new Set();
      for (let i = 0; i < n; i++) {
        const p = route(lv.rows, lv.cols, lv.len[0], lv.len[1], rng, taken);
        if (!p) break;
        paths.push(p);
        for (const q of p) taken.add(q[0] + "," + q[1]);
      }
      if (paths.length < n) continue;
      // A COAL level also lays a LONGER way between the same station and end
      // (the trap: a route that works, and runs out of coal). Where the two
      // share a square its tile must suit both.
      let alt = null;
      if (lv.coal) {
        const a = paths[0], na = needs({ rows: lv.rows, cols: lv.cols, path: a });
        const ia = new Map(a.map((p, i) => [p[0] + "," + p[1], i]));
        for (let k = 0; k < 12 && !alt; k++) {
          const b = route(lv.rows, lv.cols, a.length + 2, lv.len[1] + 4, rng, null, { sc: a[0][1], ec: a[a.length - 1][1] });
          if (!b) continue;
          const nb = needs({ rows: lv.rows, cols: lv.cols, path: b });
          if (b.every((p, j) => !ia.has(p[0] + "," + p[1]) || kindOf(na[ia.get(p[0] + "," + p[1])]) === kindOf(nb[j]))) alt = new Map(b.map((p, j) => [p[0] + "," + p[1], kindOf(nb[j])]));
        }
        if (!alt) continue;
      }
      const needAll = paths.map((path) => needs({ rows: lv.rows, cols: lv.cols, path }));
      const onPath = new Map();
      paths.forEach((path, ti) => path.forEach((p, i) => onPath.set(p[0] + "," + p[1], [ti, i])));
      const off = [];
      for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) if (!onPath.has(r + "," + c) && !(alt && alt.has(r + "," + c))) off.push([r, c]);
      if (off.length < (lv.rocks || 0)) continue;
      const rocks = new Set();
      for (let i = 0; i < (lv.rocks || 0); i++) { const p = off.splice(rnd(off.length), 1)[0]; rocks.add(p[0] + "," + p[1]); }
      // stops and bolts: different squares in the MIDDLE of a route
      const mid = [];
      paths.forEach((path, ti) => path.slice(1, -1).forEach((p, i) => { if (!alt || alt.has(p[0] + "," + p[1])) mid.push([ti, i + 1]); }));
      if (mid.length < (lv.stops || 0) + (lv.bolts || 0)) continue;
      const take = () => mid.splice(rnd(mid.length), 1)[0];
      const stops = [];
      for (let i = 0; i < (lv.stops || 0); i++) { const [ti, j] = take(); stops.push({ at: paths[ti][j], train: ti, kind: STOP_KINDS[i % STOP_KINDS.length], n: 2 + rnd(2) }); }
      const bolts = new Set();
      for (let i = 0; i < (lv.bolts || 0); i++) { const [ti, j] = take(); bolts.add(ti + ":" + j); }
      const cells = [];
      for (let r = 0; r < lv.rows; r++) {
        cells.push([]);
        for (let c = 0; c < lv.cols; c++) {
          const k = r + "," + c;
          if (rocks.has(k)) { cells[r].push({ rock: true }); continue; }
          const at = onPath.get(k);
          if (!at) { cells[r].push({ kind: alt && alt.has(k) ? alt.get(k) : rng() < 0.55 ? "curve" : "straight", r: rnd(4) }); continue; }
          const [ti, i] = at, pair = needAll[ti][i];
          const kind = kindOf(pair), good = goodTurns(pair);
          if (bolts.has(ti + ":" + i)) { cells[r].push({ kind, r: good[0], bolt: true, route: i, train: ti }); continue; }
          const wrong = [0, 1, 2, 3].filter((x) => good.indexOf(x) < 0);
          cells[r].push({ kind, r: wrong[rnd(wrong.length)], route: i, train: ti, good });
        }
      }
      const trains = paths.map((path) => ({ sc: path[0][1], ec: path[path.length - 1][1], path }));
      const pz = { rows: lv.rows, cols: lv.cols, trains, sc: trains[0].sc, ec: trains[0].ec, path: trains[0].path, cells, stops };
      if (lv.coal) pz.coal = 99; // set for real once the shortest route is known
      // never solved at the start — nor even reaching an end on a route of
      // decoys, or a first ▶ would arrive (skipping the stops) by luck
      if (trains.some((t, i) => follow(pz, i).ok)) continue;
      return pz;
    }
    return null;
  }
  // Make `sol` (one route per train) THE route: the squares it uses become
  // route tiles (turned wrong if they happened to fit), and what the old route
  // left behind is decoy track.
  function rebase(pz, sol) {
    for (const row of pz.cells) for (const t of row) { delete t.route; delete t.train; delete t.good; }
    sol.forEach((path, ti) => {
      const need = needs({ rows: pz.rows, cols: pz.cols, path });
      path.forEach((p, i) => {
        const t = pz.cells[p[0]][p[1]];
        t.route = i; t.train = ti;
        if (t.bolt) return;
        t.good = goodTurns(need[i]);
        if (t.good.indexOf(t.r) >= 0) t.r = [1, 2, 3].map((d) => (t.r + d) % 4).find((x) => t.good.indexOf(x) < 0);
      });
      pz.trains[ti] = { sc: path[0][1], ec: path[path.length - 1][1], path };
    });
    pz.sc = pz.trains[0].sc; pz.ec = pz.trains[0].ec; pz.path = pz.trains[0].path;
    return pz;
  }
  // How good a board is for its level, or -1 if it does not ask the level's
  // question at all. A coal level needs a LONGER route that works too (the
  // trap is a whole route that runs out of coal); every other level wants
  // its route to be the only one, with as many traps as it can get.
  function scoreOf(pz, lv) {
    const sols = solutions(pz, 40);
    if (!sols.length) return -1;
    if (lv.coal) {
      const len = (s) => s.reduce((a, r) => a + r.length, 0);
      const short = Math.min(...sols.map(len));
      if (!sols.some((s) => len(s) > short)) return -1;
      const best = sols.filter((s) => len(s) === short);
      if (best.length !== 1) return -1;
      rebase(pz, best[0]);
      pz.coal = short;
      return 1 + trapsOf(pz);
    }
    if (sols.length !== 1) return -1;
    return trapsOf(pz);
  }
  // A level's board: candidates until one has the level's `traps`, else the
  // best seen (a test proves every level reaches its target on most seeds).
  function makePuzzle(lv, rng) {
    const want = lv.traps || 0;
    let best = null, bestScore = -1, first = null;
    for (let k = 0; k < 400; k++) {
      const pz = candidate(lv, rng);
      if (!pz) continue;
      if (!first) first = pz;
      const s = scoreOf(pz, lv);
      if (s < 0) continue;
      if (s >= want + (lv.coal ? 1 : 0)) return pz;
      if (s > bestScore) { best = pz; bestScore = s; }
    }
    const pz = best || first;
    if (pz && pz.coal === 99) { const s = solutions(pz, 40); pz.coal = s.length ? Math.max(...s.map((x) => x.reduce((a, r) => a + r.length, 0))) : 99; }
    return pz;
  }
  // The solution laid in (what a test turns every route tile to).
  function solve(pz) {
    for (const row of pz.cells) for (const t of row) if (t.good) t.r = t.good[0];
    return pz;
  }

  const LEVELS = [
    { id: "first", name: "First Track", icon: "🛤️", doorPic: ["track", 0], rows: 3, cols: 3, len: [3, 3], to: "🏞️", toName: "park" },
    { id: "bend", name: "Round the Bend", icon: "↪️", doorPic: ["track", 1], rows: 3, cols: 3, len: [5, 5], traps: 1, to: "🏰", toName: "castle" },
    { id: "zigzag", name: "Zig Zag", icon: "〰️", doorPic: ["stops", 2], rows: 4, cols: 3, len: [6, 7], traps: 1, to: "🎡", toName: "fair" },
    { id: "longway", name: "The Long Way", icon: "🧭", doorPic: ["stops", 3], rows: 4, cols: 3, len: [8, 9], traps: 2, to: "🏖️", toName: "beach" },
    { id: "rocks", name: "Rocky Road", icon: "🪨", doorPic: ["track", 4], rows: 4, cols: 3, len: [6, 8], rocks: 2, traps: 1, to: "🏔️", toName: "mountain" },
    { id: "bigyard", name: "Big Yard", icon: "🗺️", doorPic: ["stops", 5], rows: 5, cols: 3, len: [8, 10], traps: 2, to: "🏫", toName: "school" },
    { id: "bolts", name: "Bolted Down", icon: "🔩", doorPic: ["track", 2], rows: 4, cols: 3, len: [7, 9], bolts: 2, traps: 1, to: "🏭", toName: "factory" },
    { id: "cows", name: "Pick Up the Cows", icon: "🐄", doorPic: ["stops", 12], rows: 4, cols: 3, len: [7, 9], stops: 1, traps: 2, to: "🏡", toName: "farm" },
    { id: "rockbolt", name: "Rocks and Bolts", icon: "⛏️", doorPic: ["stops", 8], rows: 5, cols: 3, len: [8, 10], rocks: 2, bolts: 2, traps: 1, to: "🏟️", toName: "stadium" },
    { id: "farm", name: "Farm Run", icon: "🌾", doorPic: ["stops", 7], rows: 5, cols: 3, len: [9, 11], rocks: 1, stops: 1, traps: 2, to: "🏡", toName: "farm" },
    { id: "twostops", name: "Two Stops", icon: "🐑", doorPic: ["stops", 13], rows: 5, cols: 3, len: [9, 12], stops: 2, traps: 2, to: "🏡", toName: "farm" },
    { id: "grand", name: "The Grand Line", icon: "🚄", doorPic: ["trains", 1], rows: 5, cols: 3, len: [11, 13], rocks: 1, bolts: 2, stops: 2, traps: 2, to: "🏙️", toName: "city" },
    { id: "maze", name: "Dead Ends", icon: "🧩", doorPic: ["stops", 10], rows: 5, cols: 3, len: [9, 11], traps: 3, to: "🎢", toName: "fun park" },
    { id: "coal", name: "Coal Run", icon: "🪵", doorPic: ["stops", 11], rows: 4, cols: 3, len: [5, 7], coal: true, to: "🏕️", toName: "camp" },
    { id: "twotrains", name: "Two Trains", icon: "🚅", doorPic: ["stops", 1], rows: 4, cols: 3, len: [4, 6], trains: 2, traps: 1, ends: [{ to: "🏰", toName: "castle" }, { to: "🏖️", toName: "beach" }] },
    { id: "coalcows", name: "Coal and Cows", icon: "🔥", doorPic: ["stops", 14], rows: 4, cols: 3, len: [6, 8], coal: true, stops: 1, to: "🏡", toName: "farm" },
    { id: "trainrocks", name: "Two Trains, Rocky", icon: "⛰️", doorPic: ["stops", 4], rows: 5, cols: 3, len: [5, 8], trains: 2, rocks: 1, traps: 1, ends: [{ to: "🏔️", toName: "mountain" }, { to: "🏙️", toName: "city" }] },
    { id: "bigpuzzle", name: "The Big Puzzle", icon: "🏆", doorPic: ["stops", 9], rows: 5, cols: 3, len: [11, 13], stops: 2, traps: 3, to: "🏙️", toName: "city" },
  ];
  // what each train is called and where it goes: a two-train level names
  // both ends; every other level's one train goes to `to`
  const endsOf = (lv) => lv.ends || [{ to: lv.to, toName: lv.toName }];
  // The places and the animals as pictures, in the order they come on their sheet
  // (tools/town-art.py `stops`), over the emoji.
  const STOP_ART = ["park", "castle", "fair", "beach", "mountain", "school", "factory", "farm", "stadium", "city", "fun park", "camp", "cow", "sheep", "coal", "book"];
  const art = (name, old) => (global.JoshToys && global.JoshToys.cover ? global.JoshToys.cover("stops", STOP_ART.indexOf(name), old) : old);
  const TrainLogic = { STOP_ART, needs, kindOf, sidesOf, goodTurns, check, sideTo, follow, wins, route, makePuzzle, solve, LEVELS, STOP_KINDS, TRAIN_PICS, TRAP_RUN, routesFor, solutions, trapsOf, trainsOf, endsOf, candidate, rebase };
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
  // Its picture is `track` (toys.js): straight, curve, the same two bolted down, a
  // rock — all lit from straight above, because the tiles TURN. This drawing
  // stands in if the picture never arrives.
  const TRACK = { straight: 0, curve: 1, bolt: 2, rock: 4 };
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
    const ts = trainsOf(pz), ends = endsOf(lv), two = ts.length > 1;
    const engine = (f) => api.pic("trains", (k) => ["🚂", "🚅", "🚉"][k], f); // two trains, and the station
    const scene = el("div", "trn-scene" + (pz.coal ? " trn-scene--coal" : ""));
    // the yard is sized by its ROWS as well as its columns, so a five-row yard
    // still fits his phone with the station, the end and ▶ on screen
    scene.style.setProperty("--cols", lv.cols);
    scene.style.setProperty("--rows", lv.rows + (pz.coal ? 0.5 : 0));
    // The station row: one station, or each train waiting at its own.
    const top = el("div", "trn-end trn-end--from");
    top.style.setProperty("--cols", lv.cols);
    const stations = ts.map((t, i) => {
      const sp = el("span", two ? "trn-station" : "");
      sp.appendChild(engine(two ? i : 2).el);
      sp.setAttribute("role", "img");
      sp.setAttribute("aria-label", two ? "Train " + (i + 1) + " waits here" : "The station");
      sp.style.gridColumn = String(t.sc + 1);
      sp.style.gridRow = "1"; // one row, whichever column comes first
      top.appendChild(sp);
      return sp;
    });
    // COAL: one log for every square the train can drive. It burns a log a
    // square, so a route longer than the logs runs out.
    let coal = null;
    if (pz.coal) {
      coal = el("div", "trn-coal");
      coal.setAttribute("role", "img");
      coal.setAttribute("aria-label", pz.coal + " logs of coal: enough for " + pz.coal + " tracks");
      for (let i = 0; i < pz.coal; i++) coal.appendChild(el("span", "trn-log", "🪵"));
    }
    const grid = el("div", "trn-grid");
    grid.style.setProperty("--cols", lv.cols);
    const bottom = el("div", "trn-end trn-end--to");
    bottom.style.setProperty("--cols", lv.cols);
    const endEls = ts.map((t, i) => {
      const e = ends[i] || ends[0];
      const sp = el("span", two ? "trn-dest" : "", art(e.toName, e.to) + (two ? '<span class="trn-badge" aria-hidden="true">' + TRAIN_PICS[i] + "</span>" : ""));
      sp.setAttribute("role", "img");
      sp.setAttribute("aria-label", "The " + e.toName + (two ? ", for train " + (i + 1) : ""));
      sp.style.gridColumn = String(t.ec + 1);
      sp.style.gridRow = "1";
      bottom.appendChild(sp);
      return sp;
    });
    const stopAt = new Map(pz.stops.map((s) => [s.at[0] + "," + s.at[1], s]));
    const tiles = []; // every turnable or bolted tile, row by row
    const at = {};    // "r,c" -> tile
    for (let r = 0; r < lv.rows; r++) {
      for (let c = 0; c < lv.cols; c++) {
        const cell = pz.cells[r][c];
        if (cell.rock) {
          const d = el("div", "trn-cell trn-cell--rock", '<span class="trn-tile__in"></span>');
          d.firstChild.appendChild(api.pic("track", () => "🪨", TRACK.rock).el);
          d.setAttribute("role", "img");
          d.setAttribute("aria-label", "A rock");
          grid.appendChild(d);
          continue;
        }
        const stop = stopAt.get(r + "," + c);
        const t = { cell, rc: [r, c], turns: 0 };
        t.b = el("button", "trn-cell trn-tile tap" + (cell.bolt ? " trn-tile--bolt" : ""),
          '<span class="trn-tile__in"></span>' +
          (cell.bolt ? '<span class="trn-bolt" aria-hidden="true">🔩</span>' : "") +
          (stop ? '<span class="trn-stop" aria-hidden="true">' + art(stop.kind.one, stop.kind.pic).repeat(stop.n) + "</span>" : ""));
        t.b.firstChild.appendChild(api.pic("track", () => tileSvg(cell.kind), TRACK[cell.kind] + (cell.bolt ? TRACK.bolt : 0)).el);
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
    // each train; the animals that get on ride ON it (absolute, so the yard
    // never moves)
    const gridWrap = el("div", "trn-gridwrap");
    gridWrap.appendChild(grid);
    const trains = ts.map((t, i) => {
      const e = el("span", "trn-train", '<span class="trn-train__riders"></span>');
      e.prepend(engine(i).el);
      e.setAttribute("aria-hidden", "true");
      gridWrap.appendChild(e);
      return { el: e, riders: e.querySelector(".trn-train__riders") };
    });
    const go = el("button", "btn-big trn-go tap", "▶");
    go.type = "button";
    go.setAttribute("aria-label", two ? "Go, trains!" : "Go, train!");
    go.dataset.free = "1"; // a run is a test, never a wrong tap
    // ▶ stands in the END row, in a column no train ends in, so the whole
    // yard and its button fit one phone screen
    const used = new Set(ts.map((t) => t.ec));
    const free = [lv.cols - 1, 0, 1, 2].find((c) => c < lv.cols && !used.has(c));
    go.style.gridColumn = String(free + 1);
    go.style.gridRow = "1";
    bottom.appendChild(go);
    scene.append(top);
    if (coal) scene.append(coal);
    scene.append(gridWrap, bottom);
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
      for (const tr of ts) for (const p of tr.path) {
        const t = at[p[0] + "," + p[1]];
        if (t.cell.good && t.cell.good.indexOf(t.cell.r) < 0) return t;
      }
      return null;
    };
    const ask = () => { const t = nextBroken(); api.next(t ? t.b : go); };
    let rolling = false, fails = 0, runs = 0;

    // a train waits, unseen, at its own station
    function home() {
      trains.forEach((tr, i) => {
        tr.el.classList.remove("trn-train--on");
        tr.riders.textContent = "";
        const g = api.gap(tr.el, stations[i]);
        tr.el.dataset.dx = g.dx; tr.el.dataset.dy = g.dy;
        api.move(tr.el, g.dx, g.dy, 1);
      });
      if (coal) coal.querySelectorAll(".trn-log--burnt").forEach((x) => x.classList.remove("trn-log--burnt"));
    }
    // a puff of steam where the train is (none under reduced motion)
    function puff(tr) {
      if (api.reduce()) return;
      const p = el("span", "trn-puff", "💨");
      p.setAttribute("aria-hidden", "true");
      p.style.transform = "translate(" + (+tr.el.dataset.dx || 0) + "px, " + (+tr.el.dataset.dy || 0) + "px)";
      gridWrap.appendChild(p);
      api.later(() => p.remove(), 800);
    }
    function lineFor(f, ti) {
      const who = two ? (ti ? "The second train" : "The first train") : "The train";
      if (f.why === "coal") return "Out of coal! " + who + " needs a shorter way.";
      if (f.why === "rock") return "Bump! A rock is in the way.";
      if (f.why === "edge") return "Whoa! The track runs off the edge.";
      if (f.why === "loop") return "Round and round! The track goes back on itself.";
      if (f.why === "wrong") return "Oops! " + who + " went to the other train's stop.";
      return "The track stops here! Turn some more.";
    }
    function run() {
      rolling = true;
      runs += 1;
      tiles.forEach((t) => t.b.classList.remove("trn-tile--help"));
      api.next([]);
      const res = wins(pz);
      const onBoard = ts.map(() => []);
      let ti = 0, j = 0;
      const legs = res.runs.map((f, i) => {
        const l = f.cells.map((p) => at[p[0] + "," + p[1]].b);
        if (f.ok) l.push(endEls[i]);
        return l;
      });
      const fail = (f, i) => {
        fails += 1;
        const line = res.runs.every((x) => x.ok) ? "The " + (two ? "trains" : "train") + " got there, but didn't stop for the " + list(res.missed.map((s) => s.kind.many)) + "! Find a way past them." : lineFor(f, i);
        const stopEl = f.stop && at[f.stop[0] + "," + f.stop[1]];
        api.bump(stopEl ? stopEl.b : trains[i].el, line);
        api.later(() => {
          home();
          rolling = false;
          if (fails >= HELP_AFTER) {
            const t = nextBroken();
            if (t) { t.b.classList.add("trn-tile--help"); api.say("Look at the shining track!"); }
          }
          ask();
        }, api.reduce() ? 0 : 1300);
      };
      const hop = () => {
        const tr = trains[ti], leg = legs[ti];
        if (j < leg.length) {
          tr.el.classList.add("trn-train--on");
          const g = api.gap(tr.el, leg[j]);
          tr.el.dataset.dx = g.dx; tr.el.dataset.dy = g.dy;
          api.move(tr.el, g.dx, g.dy, 360);
          api.tone(NOTES[j % NOTES.length], { duration: 0.12, gain: 0.12 });
          puff(tr);
          const p = res.runs[ti].cells[j];
          if (p && coal) { const log = coal.children[j]; if (log) log.classList.add("trn-log--burnt"); }
          const stop = p && stopAt.get(p[0] + "," + p[1]);
          if (stop) {
            onBoard[ti].push(stop);
            tr.riders.innerHTML = onBoard[ti].map((s) => art(s.kind.one, s.kind.pic).repeat(s.n)).join(" ");
            api.say(COUNT[stop.n] + " " + stop.kind.many + " hop on!");
          }
          j += 1;
          api.later(hop, api.reduce() ? 0 : 400);
          return;
        }
        if (!res.runs[ti].ok) { fail(res.runs[ti], ti); return; }
        api.tone(784, { duration: 0.18, gain: 0.12 }); // toot
        api.later(() => api.tone(659, { duration: 0.3, gain: 0.12 }), 160);
        if (ti + 1 < trains.length) { ti += 1; j = 0; api.later(hop, api.reduce() ? 0 : 500); return; }
        if (!res.ok) { fail(res.runs[0], 0); return; }
        // GOLDEN TICKET: there on the very first ▶ — the route was worked out
        // in his head, not found by testing
        const gold = runs === 1;
        const all = [].concat(...onBoard);
        const cargo = all.length ? list(all.map((s) => COUNT[s.n].toLowerCase() + " " + s.kind.many)) : "";
        const where = two ? "Both trains got there" : "The train got to the " + (ends[0].toName);
        const said = cargo ? (two ? "Both trains got there with " : "You took ") + cargo + (two ? "" : " to the " + ends[0].toName) + "!" : where + "!";
        api.done((gold ? "A golden ticket! You did it in one go! " : "Choo choo! ") + said, { gold });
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
    if (pz.coal) extra.push("There are " + pz.coal + " logs of coal: the train can only go " + pz.coal + " tracks!");
    if (pz.stops.length) extra.push("Pick up the " + list(pz.stops.map((s) => s.kind.many)) + " on the way!");
    extra.push("Get there on your first go for a golden ticket!");
    const icons = two
      ? ts.map((t, i) => TRAIN_PICS[i] + " ➡️ " + (ends[i] || ends[0]).to).join("   ")
      : "🚉 🛤️ " + (pz.coal ? "🪵 " : "") + (pz.stops.map((s) => s.kind.pic).join(" ") + " ").trimStart() + "➡️ " + ends[0].to;
    const line = two
      ? "Two trains! Make a track for each: the steam train goes to the " + ends[0].toName + " and the fast train to the " + ends[1].toName + ". Then press go! "
      : "Make a track from the station to the " + ends[0].toName + ", then press go! ";
    api.prompt(icons, line + extra.join(" "));
    // before the first run each train waits at its own station
    api.later(home, 0);
    ask();
  }

  T.register({
    id: "train",
    name: "Train Yard",
    icon: "🚂",
    place: "yard",
    color: "#cfe8ff",
    say: "Welcome to the Train Yard! Pick a track.",
    noAutoHint: true,
    // arriving on the FIRST ▶ is a golden ticket, kept on the level's door
    goldIcon: "🎫",
    goldName: "golden ticket",
    banner() {
      const n = T.goldCount("train");
      return '<div class="trn-tickets" role="img" aria-label="' + n + " golden ticket" + (n === 1 ? "" : "s") + " of " + LEVELS.length + '">🎫 ' + n + " / " + LEVELS.length + "</div>";
    },
    levels: LEVELS.map((l) => Object.assign({ doneIcon: "🚂" }, l)),
    play(api, level) { play(api, level); },
    logic: TrainLogic,
  });
})(typeof window !== "undefined" ? window : globalThis);
