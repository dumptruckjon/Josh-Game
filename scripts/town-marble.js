// ⚙️ Marble Run — the eighth New World (PLAN_TOWN.md §3): a marble waits at
// the top, a bucket waits at the bottom, and between them are gaps. For each
// gap he picks a piece — a ramp that rolls the marble left, a chute straight
// down, or a ramp right — and the marble rolls on to the next gap. Planning
// ahead (where is the bucket? which way must it go?), with no physics and no
// precision: a tap picks the piece, and it places itself.
// No failure: a piece that would make the marble miss the bucket is not
// placed — the marble wobbles, and he hears that it would miss. A piece that
// would roll it off the board is never offered.
//
// A level is DATA (columns, gaps, where the marble starts, where the bucket
// is); MarbleLogic.solvable proves every level can be finished, and
// MarbleLogic.ok is the ONE rule of which pieces keep the bucket in reach.

(function (global) {
  "use strict";
  const MOVES = [{ id: "left", d: -1, say: "a ramp to the left" }, { id: "down", d: 0, say: "a chute straight down" }, { id: "right", d: 1, say: "a ramp to the right" }];
  const LEVELS = [
    { id: "first", name: "First Drop", icon: "⚪", doorPic: ["run", 5], cols: 3, gaps: 3, s: 1, t: 1 },
    { id: "slide", name: "Slide Over", icon: "↘️", doorPic: ["run", 2], cols: 3, gaps: 3, s: 0, t: 2 },
    { id: "zigzag", name: "Zig Zag", icon: "〰️", doorPic: ["run", 0], cols: 4, gaps: 4, s: 0, t: 1 },
    { id: "long", name: "Long Drop", icon: "⬇️", doorPic: ["run", 1], cols: 4, gaps: 4, s: 3, t: 0 },
  ];
  // Can the marble at column p, with `left` gaps still to go, reach the bucket?
  const reach = (lv, p, left) => p >= 0 && p < lv.cols && Math.abs(lv.t - p) <= left;
  // Is this piece offered at all (it never rolls the marble off the board)?
  const offered = (lv, p, d) => p + d >= 0 && p + d < lv.cols;
  // Does this piece keep the bucket in reach (gap i of the level, marble at p)?
  const ok = (lv, p, i, d) => offered(lv, p, d) && reach(lv, p + d, lv.gaps - i - 1);
  const solvable = (lv) => reach(lv, lv.s, lv.gaps);
  const MarbleLogic = { MOVES, LEVELS, reach, offered, ok, solvable };
  if (typeof module !== "undefined" && module.exports) module.exports = MarbleLogic;
  global.MarbleLogic = MarbleLogic;

  const T = global.Town;
  const doc = global.document;
  if (!T || !doc) return;
  const el = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const NOTES = [523.25, 659.25, 783.99, 987.77, 1174.66];
  const ART = {
    left: '<path d="M84 22 L16 78" stroke="#8b5a2b" stroke-width="14" stroke-linecap="round"/><path d="M84 22 L16 78" stroke="#d9a86a" stroke-width="6" stroke-linecap="round"/>',
    down: '<path d="M32 10 L32 90 M68 10 L68 90" stroke="#8b5a2b" stroke-width="10" stroke-linecap="round"/>',
    right: '<path d="M16 22 L84 78" stroke="#8b5a2b" stroke-width="14" stroke-linecap="round"/><path d="M16 22 L84 78" stroke="#d9a86a" stroke-width="6" stroke-linecap="round"/>',
  };
  // The pictures (toys.js "run"): the three pieces, the marble, the bucket, and
  // the bucket with the marble in it. Each has its drawing to stand in.
  const PIC = { left: 0, down: 1, right: 2, marble: 3, bucket: 4, home: 5 };
  const OLD = [() => piece("left"), () => piece("down"), () => piece("right"), () => '<span class="mrb-ball"></span>', () => "🪣", () => "🪣"];
  const piece = (id) => '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + ART[id] + "</svg>";

  function play(api, lv) {
    const scene = el("div", "mrb-scene");
    const board = el("div", "mrb-board");
    board.style.setProperty("--cols", lv.cols);
    board.style.setProperty("--rows", lv.gaps + 2);
    board.setAttribute("role", "img");
    board.setAttribute("aria-label", "The marble run");
    const rows = lv.gaps + 2;
    const cells = [];
    for (let r = 0; r < rows; r++) {
      cells.push([]);
      for (let c = 0; c < lv.cols; c++) {
        const d = el("div", "mrb-cell" + (r === 0 ? " mrb-cell--top" : r === rows - 1 ? " mrb-cell--bottom" : ""), "");
        board.appendChild(d);
        cells[r].push(d);
      }
    }
    const pic = (id) => api.pic("run", (f) => OLD[f](), PIC[id]);
    const bucket = el("span", "mrb-bucket"), pail = pic("bucket");
    bucket.setAttribute("aria-hidden", "true");
    bucket.appendChild(pail.el);
    cells[rows - 1][lv.t].appendChild(bucket);
    const marble = el("span", "mrb-marble"), ball = pic("marble").el;
    marble.appendChild(ball);
    marble.setAttribute("aria-hidden", "true");
    const tray = el("div", "mrb-tray");
    const btns = MOVES.map((m) => {
      const b = el("button", "mrb-piece tap");
      b.appendChild(pic(m.id).el);
      b.type = "button";
      b.setAttribute("aria-label", m.say.replace(/^a /, "A "));
      b.dataset.move = m.id;
      tray.appendChild(b);
      return b;
    });
    scene.append(board, tray);
    api.stage.appendChild(scene);
    let p = lv.s, i = 0, busy = false;
    // The marble ROLLS to where it goes next: down onto the piece, along it, and
    // it spins the way it rolls. (It is moved first and animated from where it
    // was, so a quick next tap can never lose it.)
    function roll(to, spin, ms) {
      const a = marble.getBoundingClientRect();
      to.appendChild(marble);
      if (api.reduce() || !marble.animate || !a.width) return;
      const b = marble.getBoundingClientRect(), dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
      const at = (x, y) => ({ transform: "translate(" + Math.round(x) + "px," + Math.round(y) + "px)" });
      marble.animate(spin ? [at(dx, dy), at(dx, dy * 0.45), at(0, 0)] : [at(dx, dy), at(dx * 0.5, dy * 0.4), at(0, 0)], { duration: ms, easing: "ease-in" });
      ball.animate([{ transform: "rotate(" + -spin * 300 + "deg)" }, { transform: "none" }], { duration: ms, easing: "ease-in" });
    }
    const put = () => { cells[i][p].appendChild(marble); };
    function ask() {
      cells.forEach((row, r) => row.forEach((c) => c.classList.toggle("mrb-cell--now", r === i + 1 && c === row[p])));
      btns.forEach((b, j) => {
        const m = MOVES[j];
        const on = offered(lv, p, m.d);
        // never disabled: a tap on it still answers, and says why (no dead button)
        b.setAttribute("aria-disabled", on ? "false" : "true");
        b.classList.toggle("mrb-piece--off", !on);
      });
      api.next(btns.filter((b, j) => ok(lv, p, i, MOVES[j].d)));
    }
    put();
    api.prompt("⚪ ➡️ 🪣", "Get the marble into the bucket! Pick a piece for the gap.");
    ask();
    btns.forEach((b, j) => b.addEventListener("click", () => {
      if (busy || i >= lv.gaps) return;
      const m = MOVES[j];
      if (!offered(lv, p, m.d)) { api.bump(b, "That ramp would roll the marble off the board! Try another piece."); return; }
      if (!ok(lv, p, i, m.d)) {
        api.bump(marble, "Hmm, then the marble would miss the bucket! Try another piece.");
        api.bump(b);
        return;
      }
      busy = true;
      api.next([]);
      const cell = cells[i + 1][p];
      const set = el("span", "mrb-placed");
      set.appendChild(pic(m.id).el);
      cell.appendChild(set);
      cell.classList.add("mrb-cell--placed");
      i += 1;
      p += m.d;
      api.tone(NOTES[Math.min(NOTES.length - 1, i - 1)], { duration: 0.18 });
      api.later(() => {
        roll(cells[i][p], m.d, 420);
        if (i < lv.gaps) { busy = false; api.good(marble); ask(); return; }
        cells.forEach((row) => row.forEach((c) => c.classList.remove("mrb-cell--now")));
        api.later(() => {
          roll(cells[rows - 1][p], 0, 320);
          api.later(() => {
            // in: the bucket's own picture has the marble in it from here on
            pail.show(PIC.home);
            marble.classList.add("mrb-marble--in");
            api.tone(NOTES[4], { duration: 0.4 });
            api.done("Plink! The marble is in the bucket!");
          }, api.reduce() ? 0 : 320);
        }, api.reduce() ? 0 : 460);
      }, api.reduce() ? 0 : 300);
    }));
  }

  T.register({
    id: "marble",
    name: "Marble Run",
    icon: "⚙️",
    color: "#e6ecf5",
    say: "Welcome to Marble Run! Help the marble reach the bucket.",
    place: "playroom",
    levels: LEVELS.map((l) => Object.assign({ doneIcon: "🪣" }, l)),
    play(api, level) { play(api, level); },
    logic: MarbleLogic,
  });
})(typeof window !== "undefined" ? window : globalThis);
