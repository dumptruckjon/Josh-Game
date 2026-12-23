// 🎸 Band Room — the seventh New World (PLAN_TOWN.md §3): an animal band plays
// the song Josh lays out. A song is a little grid: a row per animal, a column
// per beat; a lit square means that animal plays on that beat. Pressing ▶
// plays it, column by column, each animal playing on the stage and in its square
// (so the song can be SEEN with the sound off).
//   1. Drum Beat   — copy the card's drum pattern (one row), then play it.
//   2. Two Friends — copy a two-row pattern (drum and bell).
//   3. Copy Me     — the band plays three notes; tap the animals in the same
//                    order (order only, never timing).
//   4. Your Song   — free: light any squares (four at least), then play.
// Patterns are seeded; a level never asks for a beat with no notes at all.

(function (global) {
  "use strict";
  const BAND = [
    { id: "frog", pic: "🐸", name: "the frog", plays: "drum", freq: 196 },
    { id: "cat", pic: "🐱", name: "the cat", plays: "bell", freq: 523.25 },
    { id: "bird", pic: "🐦", name: "the bird", plays: "whistle", freq: 880 },
  ];
  // Three beats: three squares and their gaps are the widest row that keeps every
  // square at the 75px tap floor on a 320px phone (four need 348px of 288).
  const BEATS = 3;
  const COUNT = ["", "One", "Two", "Three"];

  // A pattern: rows × BEATS of on/off, at least two on per row, never all on
  // (with three beats: exactly one quiet beat a row, so the card is a real ask).
  function pattern(rows, rng) {
    return Array.from({ length: rows }, () => {
      let r;
      do { r = Array.from({ length: BEATS }, () => rng() < 0.5); } while (r.filter(Boolean).length < 2 || r.every(Boolean));
      return r;
    });
  }

  const BandLogic = { BAND, BEATS, pattern };
  if (typeof module !== "undefined" && module.exports) module.exports = BandLogic;
  global.BandLogic = BandLogic;

  const T = global.Town;
  const doc = global.document;
  if (!T || !doc) return;
  const el = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  // One of the band (toys.js "band"): two pictures each, waiting and playing.
  const pic = (api, r, on) => api.pic("band", () => BAND[r].pic, r * 2 + (on ? 1 : 0));
  // The band itself, up on the stage: play(r) is one note of animal r.
  function performers(api, rows) {
    const row = el("div", "band-show band-show--" + rows);
    row.setAttribute("aria-hidden", "true");
    row.style.setProperty("--n", rows);
    const stars = [];
    for (let r = 0; r < rows; r++) {
      const s = el("span", "band-star"), p = pic(api, r, false);
      s.appendChild(p.el);
      row.appendChild(s);
      stars.push({ s, p, note: 0 });
    }
    return {
      row,
      play(r, ms) {
        const x = stars[r], me = (x.note += 1);
        x.p.show(r * 2 + 1);
        x.s.classList.remove("pop"); void x.s.offsetWidth; x.s.classList.add("pop");
        // only its LAST note puts it back to waiting: two notes close together overlap
        api.later(() => { if (x.note === me) x.p.show(r * 2); }, ms || 380);
      },
    };
  }
  function grid(api, rows, onTap) {
    const g = el("div", "band-grid band-grid--" + rows);
    g.style.setProperty("--beats", BEATS);
    const cells = [];
    for (let r = 0; r < rows; r++) {
      cells.push([]);
      for (let c = 0; c < BEATS; c++) {
        // the animal is IN its square (faint when quiet), so a row needs no label
        const b = el("button", "band-cell tap"), h = el("span", "band-cell__pic");
        h.setAttribute("aria-hidden", "true");
        b.__pic = pic(api, r, false);
        h.appendChild(b.__pic.el);
        b.appendChild(h);
        b.type = "button";
        b.setAttribute("aria-label", BAND[r].name + ", beat " + (c + 1) + ", off");
        b.addEventListener("click", () => onTap(r, c, b));
        g.appendChild(b);
        cells[r].push(b);
      }
    }
    return { g, cells };
  }
  const setCell = (b, on, r, c) => { b.classList.toggle("band-cell--on", on); b.__pic.show(r * 2 + (on ? 1 : 0)); b.setAttribute("aria-label", BAND[r].name + ", beat " + (c + 1) + (on ? ", on" : ", off")); };

  // Play a song column by column; each lit animal plays, on the stage and in its square.
  function playSong(api, song, cells, band, then) {
    let c = 0;
    const step = () => {
      cells.forEach((row) => row.forEach((b) => b.classList.remove("band-cell--now")));
      if (c >= BEATS) { then(); return; }
      song.forEach((row, r) => {
        cells[r][c].classList.add("band-cell--now");
        if (row[c]) { const b = cells[r][c]; api.tone(BAND[r].freq, { duration: 0.22, type: r === 0 ? "triangle" : "sine" }); b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); band.play(r); }
      });
      c += 1;
      api.later(step, api.reduce() ? 120 : 420);
    };
    step();
  }

  function copySong(api, rows) {
    const want = pattern(rows, api.rng);
    const scene = el("div", "band-scene");
    const card = el("div", "band-card");
    card.setAttribute("role", "img");
    card.setAttribute("aria-label", "The song card");
    card.style.setProperty("--beats", BEATS);
    want.forEach((row, r) => {
      const who = el("span", "band-card__who");
      who.appendChild(pic(api, r, false).el);
      card.appendChild(who);
      row.forEach((on) => card.appendChild(el("span", "band-card__dot" + (on ? " band-card__dot--on" : ""), "")));
    });
    const have = want.map((row) => row.map(() => false));
    const band = performers(api, rows);
    let playing = false;
    const { g, cells } = grid(api, rows, (r, c, b) => {
      if (playing || play.dataset.done === "1") return;
      if (have[r][c] === want[r][c] && want[r][c]) { api.bump(b, "That one is right already!"); return; }
      if (!want[r][c]) { api.bump(b, "Look at the card! That beat is quiet."); return; }
      have[r][c] = true;
      setCell(b, true, r, c);
      band.play(r);
      api.tone(BAND[r].freq, { duration: 0.2, type: r === 0 ? "triangle" : "sine" });
      api.good(b);
      next();
    });
    const play = el("button", "btn-big band-play", "▶");
    play.type = "button";
    play.setAttribute("aria-label", "Play the song");
    play.dataset.done = "0";
    scene.append(band.row, card, g, play);
    api.stage.appendChild(scene);
    const left = () => { const out = []; want.forEach((row, r) => row.forEach((on, c) => { if (on && !have[r][c]) out.push(cells[r][c]); })); return out; };
    function next() {
      const l = left();
      if (l.length) { api.next(l); return; }
      api.say("That's the song! Press play!");
      api.next(play);
    }
    play.addEventListener("click", () => {
      if (playing) return;
      if (left().length) { api.bump(play, "Light up the song from the card first!"); return; }
      playing = true;
      api.next([]);
      playSong(api, want, cells, band, () => { play.dataset.done = "1"; api.done(rows === 1 ? "What a drum beat!" : "The band played your song!"); });
    });
    api.prompt("🎵 ➡️ ▶️", rows === 1 ? "Copy the card! Light up the frog's drum beats." : "Copy the card! Light up the frog and the cat.");
    next();
  }

  function echo(api) {
    const scene = el("div", "band-scene");
    const stageRow = el("div", "band-stagerow");
    const bs = BAND.map((a, i) => {
      const b = el("button", "band-animal tap");
      b.__pic = pic(api, i, false);
      b.appendChild(b.__pic.el);
      b.type = "button";
      b.setAttribute("aria-label", a.name.replace("the ", ""));
      b.dataset.id = a.id;
      stageRow.appendChild(b);
      return b;
    });
    const again = el("button", "btn-big band-again", "👂");
    again.type = "button";
    again.setAttribute("aria-label", "Hear the band again");
    again.dataset.free = "1"; // hearing it again is never a wrong tap
    scene.append(stageRow, again);
    api.stage.appendChild(scene);
    const seq = [];
    for (let i = 0; i < 3; i++) { let k; do { k = Math.floor(api.rng() * 3); } while (i && k === seq[i - 1]); seq.push(k); }
    let k = 0, showing = true; // the band plays first: a tap before it has is "watch first"
    function demo(then) {
      showing = true;
      api.next([]);
      let i = 0;
      const step = () => {
        bs.forEach((b, r) => { b.classList.remove("band-animal--lit"); b.__pic.show(r * 2); });
        if (i >= seq.length) { showing = false; then(); return; }
        const b = bs[seq[i]];
        b.classList.add("band-animal--lit");
        b.__pic.show(seq[i] * 2 + 1);
        api.tone(BAND[seq[i]].freq, { duration: 0.3, type: seq[i] === 0 ? "triangle" : "sine" });
        i += 1;
        api.later(step, api.reduce() ? 250 : 700);
      };
      step();
    }
    const ask = () => api.next(bs[seq[k]]);
    api.prompt("👂 ➡️ 🐸🐱🐦", "Watch the band! Then tap the animals in the same order.");
    api.later(() => demo(ask), 600);
    again.addEventListener("click", () => { if (!showing && k < seq.length) { k = 0; bs.forEach((b) => b.classList.remove("band-animal--done")); demo(ask); } });
    bs.forEach((b, i) => b.addEventListener("click", () => {
      if (k >= seq.length) return;
      if (showing) { api.bump(b, "Watch the band first! Then it's your turn."); return; }
      if (i !== seq[k]) { api.bump(b, "Not that one! Who played " + (k === 0 ? "first" : "next") + "? Tap the ear to hear it again."); return; }
      api.tone(BAND[i].freq, { duration: 0.25, type: i === 0 ? "triangle" : "sine" });
      api.good(b, COUNT[k + 1] + "!");
      b.__pic.show(i * 2 + 1);
      api.later(() => b.__pic.show(i * 2), 450);
      b.classList.add("band-animal--done");
      k += 1;
      if (k === seq.length) { api.next([]); api.later(() => api.done("You copied the band! Great listening!"), api.reduce() ? 0 : 500); }
      else ask();
    }));
  }

  function freeSong(api) {
    const rows = 3, MIN = 4;
    const have = Array.from({ length: rows }, () => Array.from({ length: BEATS }, () => false));
    const band = performers(api, rows);
    let playing = false;
    const scene = el("div", "band-scene");
    const count = () => have.flat().filter(Boolean).length;
    const { g, cells } = grid(api, rows, (r, c, b) => {
      if (playing || play.dataset.done === "1") return;
      have[r][c] = !have[r][c];
      setCell(b, have[r][c], r, c);
      if (have[r][c]) { band.play(r); api.tone(BAND[r].freq, { duration: 0.2, type: r === 0 ? "triangle" : "sine" }); api.good(b); }
      ready();
    });
    // any square, in any order, on or off: a move, never a wrong tap (data-free)
    cells.flat().forEach((b) => { b.dataset.free = "1"; });
    const play = el("button", "btn-big band-play", "▶");
    play.type = "button";
    play.setAttribute("aria-label", "Play your song");
    play.dataset.done = "0";
    scene.append(band.row, g, play);
    api.stage.appendChild(scene);
    function ready() {
      if (count() >= MIN) api.next(play);
      else api.next(cells.flat().filter((b, i) => !have[Math.floor(i / BEATS)][i % BEATS]).slice(0, 1));
    }
    play.addEventListener("click", () => {
      if (playing) return;
      if (count() < MIN) { api.bump(play, "Light up " + (MIN - count()) + " more squares first!"); return; }
      playing = true;
      api.next([]);
      playSong(api, have, cells, band, () => { play.dataset.done = "1"; api.done("What a song! You made it yourself!"); });
    });
    api.prompt("🐸🐱🐦 ➡️ 🎵", "Make your own song! Light up four squares or more, then press play.");
    ready();
  }

  T.register({
    id: "band",
    name: "Band Room",
    icon: "🎸",
    color: "#ffe0e8",
    say: "Welcome to the Band Room! Let's make music.",
    place: "show",
    levels: [
      { id: "drum", name: "Drum Beat", icon: "🥁", doneIcon: "🥁", doorPic: ["band", 1], play: (api) => copySong(api, 1) },
      { id: "two", name: "Two Friends", icon: "🔔", doneIcon: "🔔", doorPic: ["band", 3], play: (api) => copySong(api, 2) },
      { id: "echo", name: "Copy Me", icon: "👂", doneIcon: "👂", doorPic: ["band", 5], play: echo },
      { id: "song", name: "Your Song", icon: "🎵", doneIcon: "🎶", doorPic: ["band", 6], play: freeSong },
    ],
    play(api, level) { level.play(api); },
    band: BAND,
  });
})(typeof window !== "undefined" ? window : globalThis);
