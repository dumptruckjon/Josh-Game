// Find-style games — Josh's favorite (he loves searching, the harder the
// better). Difficulty scales up each round (more to search). Plus Tic-Tac-Toe.
(function () {
  const F = window.JoshFramework;
  const L = window.JoshLogic;
  const C = window.JoshContent || {};
  if (!F || !L) return;

  // Shared scene-region helper (mechanic K, the ONE normative implementation —
  // RULE 7). Places ≥75px absolutely-positioned buttons at each zone's x%/y%
  // inside a stated content box; the per-scene geometry is truth-tested in
  // content.test.js (the BODY_FIGURE_BOX precedent). Used by shape-spy + hide-seek.
  function sceneZones(api, box, zones, onTap) {
    const stage = api.el("div", { class: "scene__stage" });
    stage.style.maxWidth = box.w + "px";
    stage.style.height = box.h + "px";
    const btns = zones.map((z, i) => {
      const b = api.el("button", { class: "scene__zone tap", type: "button", aria: { label: z.label || "spot" } });
      b.style.left = z.x + "%"; b.style.top = z.y + "%";
      b.addEventListener("click", () => onTap(z, b, i));
      stage.appendChild(b);
      return b;
    });
    return { stage, btns };
  }
  // Shared so the 🗺️ World maps use the ONE implementation (RULE 7).
  F.sceneZones = sceneZones;

  // ---- Find the Heroes: tap every copy of the target hidden in the field ----
  F.register({
    id: "find-hero",
    icon: "🔎",
    title: "Find the Heroes",
    skill: "visual search",
    start(api) {
      const ROUNDS = 5;
      let round = 0, found = 0, need = 0;
      const target = api.el("div", { class: "find__target" });
      const field = api.el("div", { class: "find__field" });
      api.stage.append(target, field);

      // The heroes are drawn as original masked-hero art (red = Spidey, pink =
      // Ghost-Spider, blue = Spin); "find all the red ones" is a colour search.
      const HERO_COLORS = (C.HEROES || []).map((h) => h.color).filter(Boolean);
      const POOL = HERO_COLORS.length >= 3 ? HERO_COLORS : ["#e23636", "#ec4e9c", "#2b6cff"];
      const heroArt = (c) => (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.hero(c) : "🕷️";
      function newRound() {
        const size = L.huntSize(round); // harder each round
        const r = api.fresh(() => L.makeFindHero(POOL, size), (x) => x.target + x.count);
        need = r.count; found = 0;
        target.innerHTML = "";
        target.append(
          api.el("span", { class: "find__targetArt art-fill", aria: { hidden: "true" }, html: heroArt(r.target) }),
          api.el("span", { class: "find__targetLabel", text: "Find " + r.count + "!" })
        );
        api.setPrompt(r.count === 2 ? "Find both of these heroes!" : "Find all " + r.count + " of these heroes!", ["👀", "🕷️", "👆"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((cell) => {
          const b = api.el("button", {
            class: "find__cell find__cell--art tap", type: "button",
            html: '<span class="find__cellArt art-fill" aria-hidden="true">' + heroArt(cell.emoji) + "</span>",
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: "hero" },
          });
          b.addEventListener("click", () => {
            if (cell.correct && !b.dataset.done) {
              b.dataset.done = "1"; delete b.dataset.correct; b.classList.add("find__cell--found");
              found += 1; api.say(String(found));
              if (found >= need) { round += 1; if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); } }
            } else if (!cell.correct) api.tryAgain(b);
          });
          field.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Spot the One: a crowd all the same but ONE — find the different one ----
  F.register({
    id: "find-crowd",
    icon: "🙋",
    title: "Spot the One",
    skill: "visual search",
    start(api) {
      const ROUNDS = 5;
      let round = 0;
      const field = api.el("div", { class: "find__field" });
      api.stage.append(field);

      function newRound() {
        const size = L.huntSize(round);
        const r = api.fresh(() => L.makeCrowd(C.FIND_POOL, size), (x) => x.odd);
        api.setPrompt("They're all the same but ONE. Find it!", ["👀", "🕵️", "👆"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((cell) => {
          const b = api.el("button", {
            class: "find__cell tap", type: "button", text: cell.emoji,
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: "picture" },
          });
          b.addEventListener("click", () => {
            if (cell.correct) { round += 1; if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          field.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Count in the Scene: count the target in a busy field, tap the number ----
  F.register({
    id: "find-count",
    icon: "🧮",
    title: "Count Them All",
    skill: "count in a scene",
    start(api) {
      const ROUNDS = 5;
      let round = 0;
      const target = api.el("div", { class: "find__target" });
      const field = api.el("div", { class: "find__field find__field--dense" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(target, field, choices);

      function newRound() {
        const r = api.fresh(() => L.makeFindCount(C.FIND_POOL, 12 + round * 2), (x) => x.target);
        target.innerHTML = "";
        target.append(
          api.el("span", { class: "find__targetEmoji", text: r.target }),
          api.el("span", { class: "find__targetLabel", text: "How many?" })
        );
        api.setPrompt("How many of these do you see?", ["👀", "🔢", "🧮"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((e) => field.appendChild(api.el("span", { class: "find__dot", text: e })));
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (ch.correct) { round += 1; if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Tic-Tac-Toe (2 players, take turns; celebrate any win, no "you lose") ----
  F.register({
    id: "tic-tac-toe",
    icon: "⭕",
    title: "Tic-Tac-Toe (2 players)",
    skill: "co-op / strategy",
    start(api) {
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const marks = ["🕷️", "🕸️"];
      const names = ["Josh", friend.name];
      let turn = 0, over = false;
      const board = ["", "", "", "", "", "", "", "", ""];

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const grid = api.el("div", { class: "ttt" });
      api.stage.append(turnEl, grid);
      const cells = [];

      // their marks are their own faces
      const face = (k) => { const spec = ((api.C.FRIENDS || []).find((f) => f.name === names[k]) || {}).art; return '<span class="ttt__face art-fill" aria-hidden="true">' + (spec && window.JoshArt ? window.JoshArt.friend(spec) : marks[k]) + "</span>"; };
      function update() { turnEl.innerHTML = face(turn); turnEl.append(" " + names[turn] + "’s turn!"); }
      function place(i) {
        if (over || board[i]) return;
        board[i] = marks[turn];
        cells[i].innerHTML = face(turn);
        cells[i].setAttribute("aria-label", names[turn]);
        cells[i].classList.add("ttt__cell--set"); api.fx("knock", { gain: 0.6 });
        delete cells[i].dataset.correct;
        const w = L.tttWinner(board);
        if (w) { over = true; cells.forEach((c) => delete c.dataset.correct); L.tttLine(board).forEach((k) => cells[k].classList.add("ttt__cell--won")); turnEl.innerHTML = face(turn); turnEl.append(" 🎉"); api.win({ say: names[turn] + " got three in a row! Yay!" }); return; }
        if (board.every(Boolean)) { over = true; api.win({ say: "Good game! Play again?" }); return; }
        turn = turn === 0 ? 1 : 0;
        update();
      }
      for (let i = 0; i < 9; i++) {
        const c = api.el("button", { class: "ttt__cell tap", type: "button", dataset: { correct: "1" }, aria: { label: "square" } });
        c.addEventListener("click", () => place(i));
        grid.appendChild(c); cells.push(c);
      }
      api.setPrompt("Take turns! Get three in a row.", ["🕷️", "🔁", "⭕"]);
      api.speak();
      update();
    },
  });

  // ---- Dot to Dot: tap the numbers 1..N in order to reveal a picture ----
  F.register({
    id: "dot-dot",
    icon: "✏️",
    title: "Dot to Dot",
    skill: "number order / reveal",
    start(api) {
      const pics = window.JoshTrace.pickPictures(api.C.DOT_PICTURES, api.shuffle);
      let round = 0;
      function newRound() {
        const p = pics[round];
        api.setPrompt("Tap the numbers in order: 1, 2, 3…", ["👆", "🔢", "✨"]);
        api.speak();
        api.stage.innerHTML = "";
        // the picture is under the paper the whole time, exactly the shape he draws
        const pic = window.JoshToys.toy("dotpics", () => "");
        pic.show(p.frame);
        const sheet = api.el("div", { class: "tr__pic", aria: { hidden: "true" } }, [pic.el]);
        const b = window.JoshTrace.board({
          strokes: [p.line], shut: true, all: true, look: "tr--dots", tip: window.JoshTrace.crayon(round), sheet,
          onWrong: (dot) => api.tryAgain(dot),
          onDone(ms) {
            b.el.style.setProperty("--wait", ms + "ms");
            round += 1;
            if (round >= pics.length) { api.win({ say: "It's " + p.name + "! You joined every dot!", after: ms + 900 }); return; }
            api.roundWin({ say: "It's " + p.name + "!" });
            api.nextRound(newRound, ms + 2000);
          },
        });
        api.stage.append(b.el);
      }
      newRound();
    },
  });

  // ---- Paw Patrol Rescue: count how many of a pup you can find (homage) ----
  F.register({
    id: "rescue",
    icon: "🚒",
    title: "Paw Patrol Rescue",
    skill: "count / find",
    start(api) {
      const C = api.C;
      const ROUNDS = 5;
      let round = 0;
      const target = api.el("div", { class: "find__target" });
      const field = api.el("div", { class: "find__field find__field--dense" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(target, field, choices);

      // Pups are drawn as original rescue-pup art. This used to thread only the
      // COLLAR colour through the scene, which made the whole "which dog is this"
      // question a 16.8 x 3.4 px colour tick on 12-22 otherwise-identical dogs —
      // in a COUNTING game whose right answer depends on telling them apart. The
      // whole pup now goes through, so each one's coat, ears, patches and cap
      // (content.js PUPS[].art) actually reach the field.
      const pupArt = (p) => (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.pup(p) : "🐶";
      function newRound() {
        const PUPS = C.PUPS || [{ name: "Pup", job: "🚒", collar: "#e23636" }];
        const pup = api.fresh(() => api.randItem(PUPS), (p) => p.name);
        const others = PUPS.filter((p) => p.collar !== pup.collar);
        const K = api.randInt(2, 5);
        const total = 12 + round * 2;
        const cells = [];
        for (let i = 0; i < K; i++) cells.push(pup);
        for (let i = 0; i < total - K; i++) cells.push(api.randItem(others) || pup);
        const scene = L.shuffle(cells);
        const used = new Set([K]); const wrongs = [];
        while (wrongs.length < 2) { const w = api.randInt(1, 9); if (!used.has(w)) { used.add(w); wrongs.push(w); } }
        const chs = L.shuffle([{ n: K, correct: true }, ...wrongs.map((n) => ({ n, correct: false }))]);

        target.innerHTML = "";
        target.append(api.el("span", { class: "find__targetArt art-fill", aria: { hidden: "true" }, html: pupArt(pup) }), api.el("span", { class: "find__targetLabel", text: pup.name }));
        api.setPrompt("How many " + pup.name + " pups can you find?", ["👀", "🐶", pup.job]);
        api.speak();
        field.innerHTML = "";
        scene.forEach((p) => field.appendChild(api.el("span", { class: "find__dot find__dot--art art-fill", aria: { hidden: "true" }, html: pupArt(p) })));
        choices.innerHTML = "";
        chs.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (ch.correct) { round += 1; if (round >= ROUNDS) api.win({ say: "Paw Patrol saved the day!" }); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Web Rescue Reveal: clear the webs to free the trapped friends ----
  // A find game with occlusion: every cell is web-covered, some hide a friend.
  // Tapping reveals what's underneath — an empty puff (no-fail) or a rescue.
  F.register({
    id: "web-reveal",
    icon: "🕸️",
    title: "Web Rescue",
    skill: "visual search / reveal",
    start(api) {
      const C = api.C;
      const ROUNDS = 5;
      let round = 0, need = 0, freed = 0;
      const target = api.el("div", { class: "find__target" });
      const field = api.el("div", { class: "find__field" });
      api.stage.append(target, field);

      function newRound() {
        const size = Math.min(12, L.huntSize(round));
        const r = L.makeWebRescue(C.RESCUE_POOL, size);
        need = r.count; freed = 0;
        target.innerHTML = "";
        target.append(
          api.el("span", { class: "find__targetEmoji", text: "🕸️" }),
          api.el("span", { class: "find__targetLabel", text: "Free " + r.count + "!" })
        );
        api.setPrompt("Tap the webs to free your friends!", ["👆", "🕸️", "🐾"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((cell) => {
          const b = api.el("button", {
            class: "find__cell web__cell tap", type: "button",
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: "web" },
          });
          const web = window.JoshToys.toy("web", (f) => (f ? "" : "🕸️")), inside = api.el("span", { class: "web__friend" });
          b.append(web.el, inside);
          b.addEventListener("click", () => {
            if (b.dataset.done) return;
            b.dataset.done = "1"; b.classList.add("web__cell--open"); web.show(1); api.fx("thwip", { gain: 0.8 }); // torn, and whoever was in it is out
            if (cell.correct) {
              delete b.dataset.correct; inside.textContent = cell.friend; inside.classList.add("pop"); b.setAttribute("aria-label", "a friend");
              freed += 1; api.say("Rescued!");
              if (freed >= need) { round += 1; if (round >= ROUNDS) api.win({ say: "You freed all your friends! Hooray!" }); else { api.roundWin(); api.nextRound(newRound); } }
            } else {
              inside.textContent = "✨"; // an empty web — no-fail, just a puff
            }
          });
          field.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- The Big Red One: find the one matching BOTH clues (color + shape) ----
  // Feature-conjunction search — genuinely harder (hold two attributes at once),
  // which Josh loves. Exactly one cell has the target color AND shape.
  F.register({
    id: "big-red-one",
    icon: "🎯",
    title: "The Big One",
    skill: "two-clue visual search [W]",
    start(api) {
      const COLORS = C.CONJ_COLORS || [{ name: "red", hex: "#e23636" }, { name: "blue", hex: "#2b6cff" }];
      const SHAPES = C.CONJ_SHAPES || [{ name: "circle", svg: '<circle cx="50" cy="50" r="40"/>' }];
      const ROUNDS = 5;
      let round = 0;
      const clue = api.el("div", { class: "conj__clue", aria: { live: "polite" } });
      const field = api.el("div", { class: "find__field" });
      api.stage.append(clue, field);

      function tile(cell, correct) {
        const shape = SHAPES.find((s) => s.name === cell.shape) || SHAPES[0];
        const color = COLORS.find((c) => c.name === cell.color) || COLORS[0];
        const b = api.el("button", {
          class: "find__cell conj__cell tap", type: "button",
          dataset: correct ? { correct: "1" } : {}, aria: { label: cell.color + " " + cell.shape },
          html: window.JoshArt.plastic(shape.svg, color.hex),
        });
        b.addEventListener("click", () => {
          if (correct) { round += 1; if (round >= ROUNDS) api.win({ say: "You found it!" }); else { api.roundWin(); api.nextRound(newRound); } }
          else api.tryAgain(b);
        });
        return b;
      }
      function newRound() {
        const size = L.huntSize(round);
        const r = api.fresh(() => L.makeConjunctionHunt(COLORS.map((c) => c.name), SHAPES.map((s) => s.name), size), (x) => x.color + " " + x.shape);
        const color = COLORS.find((c) => c.name === r.color);
        const shape = SHAPES.find((s) => s.name === r.shape);
        clue.innerHTML = "";
        clue.append(
          api.el("span", { class: "conj__swatch", style: { background: color.hex }, aria: { hidden: "true" } }),
          api.el("span", { class: "conj__plus" }, ["+"]),
          api.el("span", { class: "conj__shapeIcon art-fill", aria: { hidden: "true" }, html: window.JoshArt.plastic(shape.svg, "#8d99ad") })
        );
        api.setPrompt("Find the one that matches BOTH!", ["👀", "🎯", "👆"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((cell) => field.appendChild(tile(cell, cell.correct)));
      }
      newRound();
    },
  });

  // ---- Find the Twins: everything is different except ONE matching pair ----
  // A brand-new find mechanic (vs copies-of-a-target / one-odd-in-a-crowd). Tap
  // one twin, then its match. The field grows each round (he loves it harder).
  F.register({
    id: "find-twins",
    icon: "👯",
    title: "Find the Twins",
    skill: "visual matching",
    start(api) {
      const ROUNDS = 5;
      let round = 0, firstPicked = null;
      const field = api.el("div", { class: "find__field" });
      api.stage.append(field);

      function newRound() {
        const size = Math.min(16, L.huntSize(round));
        const r = api.fresh(() => L.makeTwins(C.FIND_POOL, size), (x) => x.twin);
        firstPicked = null;
        api.setPrompt("Find the TWO that are the same!", ["👀", "👯", "👆"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((cell) => {
          const b = api.el("button", {
            class: "find__cell tap", type: "button", text: cell.emoji,
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: "picture" },
          });
          b.addEventListener("click", () => {
            if (!cell.correct) { api.tryAgain(b); return; }
            if (b.dataset.done) return;
            if (!firstPicked) {
              // First twin chosen: lift it and wait for its partner. Remove its
              // data-correct so the harness taps the OTHER twin next.
              firstPicked = b;
              b.dataset.done = "1"; delete b.dataset.correct;
              b.classList.add("find__cell--found");
              api.say("One!");
            } else {
              // Second twin: match! Ribbon snap, round advances.
              b.classList.add("find__cell--found");
              delete b.dataset.correct;
              round += 1;
              if (round >= ROUNDS) api.win({ say: "You found the twins!" }); else { api.roundWin(); api.nextRound(newRound); }
            }
          });
          field.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- I Spy: Find Them All — tap EVERY picture in the named category ----
  F.register({
    id: "i-spy",
    icon: "🔦",
    title: "I Spy: Find Them All",
    skill: "sort in a scene / category",
    start(api) {
      const ROUNDS = 5;
      let round = 0, need = 0, got = 0;
      const target = api.el("div", { class: "find__target" });
      const field = api.el("div", { class: "find__field" });
      api.stage.append(target, field);

      function newRound() {
        const size = L.huntSize(round);
        const r = api.fresh(() => L.makeCategoryHunt(C.FIND_CATEGORIES, size), (x) => x.catId);
        need = r.count; got = 0;
        // Show a meta category icon PLUS three example members ("find things LIKE
        // these"), so a non-reader reads it as a whole group, not one exact emoji.
        const cat = (C.FIND_CATEGORIES || []).find((c) => c.id === r.catId);
        const egs = cat ? cat.items.slice(0, 3) : [];
        target.innerHTML = "";
        target.append(
          api.el("span", { class: "find__targetEmoji", text: r.catIcon }),
          api.el("span", { class: "find__targetLabel", text: "Find them all!" }),
          api.el("span", { class: "find__egs", aria: { hidden: "true" } }, egs.map((e) => api.el("span", { class: "find__eg", text: e })))
        );
        api.setPrompt("Find all of these!", ["👀", r.catIcon, "👆"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((cell) => {
          const b = api.el("button", {
            class: "find__cell tap", type: "button", text: cell.emoji,
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: "picture" },
          });
          b.addEventListener("click", () => {
            if (cell.correct && !b.dataset.done) {
              b.dataset.done = "1"; delete b.dataset.correct; b.classList.add("find__cell--found");
              got += 1; api.say(String(got));
              if (got >= need) { round += 1; if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); } }
            } else if (!cell.correct) api.tryAgain(b);
          });
          field.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- 🔎 Letter Hunt (pop every balloon with the target letter) ----
  // Letter recognition as a hunt: a sky of letter balloons; pop each one that
  // matches. Once Josh is ramping, lowercase twins sneak in (B and b are the
  // same letter — the core case-pairing insight).
  F.register({
    id: "letter-hunt",
    icon: "🎈",
    title: "Letter Hunt",
    skill: "letter recognition [M→W]",
    start(api) {
      const ROUNDS = 3;
      let round = 0, need = 0;
      const targetEl = api.el("div", { class: "lh__target" });
      const field = api.el("div", { class: "lh__field" });
      api.stage.append(targetEl, field);

      function newRound() {
        const r = api.fresh(() => L.makeLetterHunt(C.HUNT_LETTERS, undefined, { mixCase: api.shouldRamp(2) }), (x) => x.target);
        need = r.need;
        api.setPrompt("Pop every " + r.target + " balloon!", ["🔎", "🎈", r.target], "Pop every balloon with " + r.target + "!");
        api.speak();
        targetEl.textContent = r.target;
        field.innerHTML = "";
        r.cells.forEach((cell, k) => {
          const balloon = window.JoshToys.letterBalloon(k, cell.ch);
          const b = api.el("button", {
            class: "lh__balloon tap", type: "button",
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: cell.ch },
          }, [balloon.el]);
          b.addEventListener("click", () => {
            if (!cell.correct) { api.tryAgain(b); return; }
            if (b.dataset.done) return;
            b.dataset.done = "1"; delete b.dataset.correct;
            b.classList.add("lh__balloon--pop"); balloon.pop(); api.fx("pop", { freq: 420 });
            api.say(cell.ch === cell.ch.toLowerCase() ? "Little " + r.target + "!" : r.target + "!");
            need -= 1;
            if (need <= 0) {
              round += 1;
              if (round >= ROUNDS) api.win({ say: "You found every letter!" });
              else { api.roundWin(); api.nextRound(newRound); }
            }
          });
          field.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Number Hunt (letter-hunt's numeral sibling) [M→W] ----
  F.register({
    id: "number-hunt",
    icon: "7️⃣",
    title: "Number Hunt",
    skill: "numeral recognition [M→W]",
    start(api) {
      const ROUNDS = 3;
      let round = 0, need = 0;
      const targetEl = api.el("div", { class: "lh__target" });
      const field = api.el("div", { class: "lh__field" });
      api.stage.append(targetEl, field);
      function newRound() {
        const ramp = api.shouldRamp(2);
        const lo = ramp ? 7 : 1, hi = ramp ? 19 : 9;
        const pool = []; for (let n = lo; n <= hi; n++) pool.push(String(n));
        const r = api.fresh(() => L.makeLetterHunt(pool, undefined, { mixCase: false }), (x) => x.target);
        need = r.need;
        api.setPrompt("Pop every " + r.target + " balloon!", ["🔎", "🎈", r.target], "Pop every balloon with the number " + r.target + "!");
        api.speak();
        targetEl.textContent = r.target;
        field.innerHTML = "";
        r.cells.forEach((cell, k) => {
          const balloon = window.JoshToys.letterBalloon(k, cell.ch);
          const b = api.el("button", {
            class: "lh__balloon tap", type: "button",
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: cell.ch },
          }, [balloon.el]);
          b.addEventListener("click", () => {
            if (!cell.correct) { api.tryAgain(b); return; }
            if (b.dataset.done) return;
            b.dataset.done = "1"; delete b.dataset.correct; b.classList.add("lh__balloon--pop"); balloon.pop(); api.fx("pop", { freq: 420 });
            api.say(r.target + "!");
            need -= 1;
            if (need <= 0) { round += 1; if (round >= ROUNDS) api.win({ say: "You found every number!" }); else { api.roundWin(); api.nextRound(newRound); } }
          });
          field.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Star Search (a cozy space hunt; found stars light a constellation) [M] ----
  F.register({
    id: "star-search",
    icon: "🌟",
    title: "Star Search",
    skill: "visual search / space [M]",
    start(api) {
      const ROUNDS = 3;
      let round = 0, need = 0;
      const grid = api.el("div", { class: "star__field" });
      // the stars he finds are joined up in the order he finds them
      const NS = "http://www.w3.org/2000/svg", sky = document.createElementNS(NS, "svg"), join = document.createElementNS(NS, "polyline");
      sky.setAttribute("class", "star__lines"); sky.setAttribute("viewBox", "0 0 100 100"); sky.setAttribute("preserveAspectRatio", "none"); sky.setAttribute("aria-hidden", "true");
      sky.append(join);
      api.stage.append(api.el("div", { class: "star__sky" }, [grid, sky]));
      window.JoshToys.place("night", api.stage);
      const SKY = ["⭐", null].concat(api.C.STAR_POOL); // the sheet's own order: a star, a found one, then the rest
      let found = [];
      function newRound() {
        const K = api.shouldRamp(2) ? 4 : 3;
        const distract = (api.C.STAR_POOL || ["🌙", "🚀"]);
        const cells = api.shuffle([
          ...Array.from({ length: K }, () => ({ emoji: "⭐", correct: true })),
          ...Array.from({ length: 9 - K }, () => ({ emoji: api.randItem(distract), correct: false })),
        ]);
        need = K; found = []; join.setAttribute("points", "");
        api.setPrompt("Find and tap all the stars!", ["🌟", "👀", "👆"]);
        api.speak();
        grid.classList.remove("star__field--constellation");
        grid.innerHTML = "";
        cells.forEach((cell, k) => {
          const pic = window.JoshToys.toy("skybits", () => cell.emoji); pic.show(SKY.indexOf(cell.emoji));
          const b = api.el("button", {
            class: "star__cell tap", type: "button",
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: cell.correct ? "star" : "not a star" },
          }, [pic.el]);
          b.addEventListener("click", () => {
            if (!cell.correct) { api.tryAgain(b); return; }
            if (b.dataset.done) return;
            b.dataset.done = "1"; delete b.dataset.correct; b.classList.add("star__cell--lit"); pic.show(1); api.fx("twinkle");
            found.push([(k % 3 + 0.5) / 3 * 100, (Math.floor(k / 3) + 0.5) / 3 * 100]);
            join.setAttribute("points", found.concat(need === 1 ? [found[0]] : []).map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" "));
            api.say("Star!");
            need -= 1;
            if (need <= 0) {
              grid.classList.add("star__field--constellation");
              round += 1;
              if (round >= ROUNDS) api.win({ say: "You found every star! Look — a constellation!", after: 900 });
              else { api.roundWin(); api.nextRound(newRound, 1300); }
            }
          });
          grid.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Whose Tracks? (infer the animal from its footprints) [W] ----
  // Each track TYPE maps to ONE animal, so the drawn track uniquely identifies
  // the answer among any three distinct-animal choices (no ambiguity).
  function trackSVG(type) { // drawn flat, for a phone that never got the picture
    const stamp = {
      paw: '<g><circle cx="0" cy="14" r="7"/><circle cx="-9" cy="2" r="3.2"/><circle cx="-3" cy="-3" r="3.2"/><circle cx="3" cy="-3" r="3.2"/><circle cx="9" cy="2" r="3.2"/></g>',
      snake: '<path d="M-14 0 Q-7 -12 0 0 T14 0" stroke="#3a2417" stroke-width="4" fill="none" stroke-linecap="round"/>',
      // Deer: a CLOVEN print — two facing crescents (true to a deer, not a horse).
      // (Two SOLID halves with a thin split, so three prints read as three
      // prints — two thin crescents, drawn big, read as a row of brackets.)
      hoof: '<g fill="#3a2417"><path d="M-2 -11 C-13 -8 -12 9 -2 12 Z"/><path d="M2 -11 C13 -8 12 9 2 12 Z"/></g>',
      // Duck: a WEBBED foot — a filled membrane fans between three toes, so it can
      // never read as a songbird's separate-toed track.
      web: '<g stroke="#3a2417" stroke-width="3" stroke-linecap="round"><polygon points="0,10 -10,-8 0,-11 10,-8" fill="#3a2417" opacity="0.5" stroke="none"/><path d="M0 10 L-10 -8 M0 10 L0 -11 M0 10 L10 -8" fill="none"/></g>',
      hop: '<g><circle cx="-6" cy="-6" r="5"/><circle cx="6" cy="-6" r="5"/><circle cx="-4" cy="9" r="3"/><circle cx="4" cy="9" r="3"/></g>',
      // Bear: a big pad with four long claw slashes above it.
      claw: '<g><ellipse cx="0" cy="11" rx="9" ry="7" fill="#3a2417"/><path d="M-9 -1 l-2 -8 M-3 -5 l-1 -9 M3 -5 l1 -9 M9 -1 l2 -8" stroke="#3a2417" stroke-width="3" stroke-linecap="round" fill="none"/></g>',
    };
    const one = stamp[type] || stamp.paw;
    // Each print drawn 2.2x (at 1x a print was ~30px on a phone — the whole
    // question, smaller than the answer pictures), on a patch of mud.
    let out = '<svg viewBox="0 0 300 120" role="img" aria-hidden="true" fill="#5a3a22">' +
      '<rect x="4" y="4" width="292" height="112" rx="26" fill="#e9d8b8"/>';
    for (let i = 0; i < 3; i++) out += '<g transform="translate(' + (62 + i * 88) + ',' + (50 + i * 10) + ') scale(2.2)">' + one + "</g>";
    return out + "</svg>";
  }
  F.register({
    id: "whose-tracks",
    icon: "🐾",
    title: "Whose Tracks?",
    skill: "inference / animals [W]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [], r = null;
      const items = (api.C.TRACKS || []).map((t) => ({ q: t.track, a: t.animal, name: t.name }));
      // prints pressed into the mud of a path, one picture for each of TRACKS, in its order
      const prints = window.JoshToys.toy("prints", (f) => trackSVG(items[f].q));
      const scene = api.el("div", { class: "tracks__scene", aria: { hidden: "true" } }, [prints.el]);
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(scene, chips);
      function newRound() {
        r = L.makePairPick(items, undefined, asked);
        asked.push(r.idx);
        api.setPrompt("Who made these tracks?", ["🐾", "🤔", "👉"]);
        api.speak();
        prints.show(r.idx);
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "animal" },
          }, [ch.a]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            api.says(ch.a, "The " + r.item.name + " made those tracks!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You're a great tracker!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ================= Road to 140 — Wave 3 =================

  // ---- Which Has More? (count two kinds in one scene) ----
  // A pond mixes two kinds at different counts. Tap the KIND there are more of —
  // counting-and-compare where both groups share the same space.
  F.register({
    id: "more-in-scene",
    icon: "🦆",
    title: "More in the Pond",
    skill: "count & compare in a scene [W]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [];
      const pond = api.el("div", { class: "pond__water more__pond" });
      const scene = api.el("div", { class: "pond__scene", aria: { hidden: "true" } }, [window.JoshToys.toy("pond", () => "").el, pond]); // Duck Pond's own pond
      const choices = api.el("div", { class: "choices choices--2" });
      api.stage.append(scene, choices);
      function newRound() {
        const r = L.makeSceneCompare(api.C.SCENE_KINDS, undefined, asked); asked.push(r.idx);
        // Build a shuffled mix so neither kind is clustered (real counting).
        const mix = [];
        for (let i = 0; i < r.a.n; i++) mix.push(r.a.emoji);
        for (let i = 0; i < r.b.n; i++) mix.push(r.b.emoji);
        pond.innerHTML = "";
        pond.style.setProperty("--n", String(L.perRow(mix.length, 5))); // one row, or two even ones
        api.shuffle(mix).forEach((e) => pond.appendChild(api.el("span", { class: "more__item" }, [e])));
        api.setPrompt("Which are there more of?", [r.a.emoji, "❓", r.b.emoji]);
        api.speak();
        choices.innerHTML = "";
        [r.a, r.b].forEach((g, i) => {
          const b = api.el("button", {
            class: "choice more__choice tap", type: "button", text: g.emoji,
            dataset: i === r.answerIdx ? { correct: "1" } : {}, aria: { label: "more of these" },
          });
          b.addEventListener("click", () => {
            if (i !== r.answerIdx) { api.tryAgain(b); return; }
            api.say("Yes! There are more of those!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "Great counting!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Little Detective (two-clue deduction) ----
  // Two clues — a KIND (🐾 animal / 🚦 goes) and a COLOR dot — narrow six unique
  // cards to exactly one. The scene self-checks: non-matching cards fade, so the
  // answer reveals itself even before Josh taps.
  F.register({
    id: "clue-hunt",
    icon: "🕵️",
    title: "Little Detective",
    skill: "two-clue deduction [W]",
    start(api) {
      const ROUNDS = 4;
      let round = 0;
      const KIND_ICON = { animal: "🐾", vehicle: "🚦" };
      const KIND_WORD = { animal: "animal", vehicle: "one that goes vroom" };
      const COLOR_DOT = { red: "🔴", blue: "🔵", green: "🟢", yellow: "🟡" };
      const bar = api.el("div", { class: "clue__bar", aria: { hidden: "true" } });
      const grid = api.el("div", { class: "clue__grid choices choices--3" });
      api.stage.append(bar, grid);
      function newRound() {
        const r = api.fresh(() => L.makeClueHunt(api.C.CLUE_CARDS), (x) => x.clues.map((c) => c.value).join("+"));
        const kind = r.clues[0].value, color = r.clues[1].value;
        bar.innerHTML = "";
        bar.appendChild(api.el("span", { class: "clue__card" }, [KIND_ICON[kind]]));
        bar.appendChild(api.el("span", { class: "clue__plus" }, ["+"]));
        bar.appendChild(api.el("span", { class: "clue__card" }, [COLOR_DOT[color]]));
        api.setPrompt("Find the one that matches BOTH clues!", [KIND_ICON[kind], COLOR_DOT[color], "🔍"], "Find the " + color + " " + KIND_WORD[kind] + "!");
        api.speak();
        grid.innerHTML = "";
        const btns = r.cards.map((card, i) => {
          const b = api.el("button", {
            class: "choice clue__pick tap", type: "button", text: card.emoji,
            dataset: i === r.answerIdx ? { correct: "1" } : {}, aria: { label: "clue card" },
          });
          b.addEventListener("click", () => {
            if (i !== r.answerIdx) { api.tryAgain(b); return; }
            api.say("Detective! You found it!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "Super detective!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          return b;
        });
        btns.forEach((b) => grid.appendChild(b));
        // Self-checking elimination (visual only; the answer never dims).
        setTimeout(() => { r.cards.forEach((c, i) => { if (c.kind !== kind) btns[i].classList.add("clue__pick--dim"); }); }, 650);
        setTimeout(() => { r.cards.forEach((c, i) => { if (c.color !== color) btns[i].classList.add("clue__pick--dim"); }); }, 1300);
      }
      newRound();
    },
  });

  // ================= Road to 180 — Set 2, Wave 5 =================
  // ---- Match Them All (face-up pair clearing — mechanic A, no memory load) ----
  // Same normative pick-and-place contract as set-table: held=null flags every
  // un-matched card; once a card is held, ONLY its twin holds the flag.
  F.register({
    id: "match-all",
    icon: "🧤",
    title: "Match Them All",
    skill: "matching pairs [M]",
    start(api) {
      const POOL = api.C.MATCH_PAIRS || ["🧤", "🧦", "🥤"];
      const ROUNDS = 3;
      let round = 0;
      const grid = api.el("div", { class: "choices choices--3 match__grid" });
      api.stage.append(grid);
      function newRound() {
        const picks = api.shuffle(POOL.slice()).slice(0, 3);
        const deck = api.shuffle(picks.reduce((a, e) => a.concat([e, e]), []));
        let held = null, matched = 0;
        grid.innerHTML = "";
        const cards = deck.map((e) => {
          const b = api.el("button", { class: "choice match__card tap", type: "button", dataset: { face: e }, aria: { label: "card" }, text: e });
          b.addEventListener("click", () => {
            if (b.dataset.done) return;
            if (held === b) return; // a double-tap keeps holding — never toggles the pick away (hammer-tap safe)
            if (!held) { held = b; b.classList.add("held"); reflag(); return; }
            if (b.dataset.face === held.dataset.face) {
              b.dataset.done = held.dataset.done = "1";
              b.classList.add("match__card--gone"); held.classList.add("match__card--gone");
              b.classList.remove("held"); held.classList.remove("held");
              b.disabled = held.disabled = true;
              held = null; matched += 1; api.fx("click");
              api.say("Match!");
              if (matched >= picks.length) {
                round += 1;
                if (round >= ROUNDS) api.win({ say: "You matched them all!" }); else { api.roundWin(); api.nextRound(newRound); }
              } else reflag();
            } else api.tryAgain(b);
          });
          grid.appendChild(b); return b;
        });
        function reflag() {
          cards.forEach((c) => delete c.dataset.correct);
          if (held) {
            const twin = cards.find((c) => c !== held && !c.dataset.done && c.dataset.face === held.dataset.face);
            if (twin) twin.dataset.correct = "1";
          } else cards.forEach((c) => { if (!c.dataset.done) c.dataset.correct = "1"; });
        }
        api.setPrompt("Tap a card, then find its twin!", ["🧤", "🤝", "😊"]);
        api.speak();
        reflag();
      }
      newRound();
    },
  });

  // ================= Road to 180 — Set 2, Wave 6 =================
  // ---- Sort and Count (categorize-then-count: filter, THEN count) ----
  F.register({
    id: "category-count", icon: "🦓", title: "Sort and Count", skill: "categorize then count [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, asked = [];
      // The spoken umbrella term lives in content.js (FIND_CATEGORIES[].name) so a
      // truth test can prove it fits every item (vehicles = "things that go", not
      // "cars and trucks" — a plane/bike are neither). Fallback keeps old ids safe.
      const CATNAME = { animals: "animals", vehicles: "things that go", food: "foods", sky: "sky things" };
      const scene = api.el("div", { class: "catcount__scene", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(scene, chips);
      api.mascot();
      function newRound() {
        const r = L.makeCategoryCount(api.C.FIND_CATEGORIES, undefined, asked); asked.push(r.idx);
        const nm = r.cat.name || CATNAME[r.cat.id] || r.cat.id;
        scene.innerHTML = "";
        r.cells.forEach((c) => scene.appendChild(api.el("span", { class: "catcount__item" }, [c.e])));
        api.setPrompt("How many " + nm + "?", [r.cat.icon, "🔢", "👀"]);
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", { class: "choice choice--num tap", type: "button", text: String(ch.n), dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) } });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            [...scene.children].forEach((el, i) => { if (r.cells[i] && r.cells[i].member) el.classList.add("catcount__item--hit"); });
            api.say(r.k + " " + nm + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You counted them!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Big or Tiny? (size discrimination; uniform hit box, varying glyph) ----
  F.register({
    id: "smallest-hunt", icon: "🔬", title: "Big or Tiny?", skill: "size discrimination [M]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, lastAsk = null;
      const sky = api.el("div", { class: "choices choices--3 sizehunt__sky" });
      api.stage.append(sky);
      api.mascot();
      function newRound() {
        const r = L.makeSizePick(undefined, lastAsk); lastAsk = r.ask;
        api.setPrompt(r.ask === "biggest" ? "Tap the BIGGEST star!" : "Tap the TINIEST star!", [r.ask === "biggest" ? "⭐" : "✨", "👀", "👉"], r.ask === "biggest" ? "Which star is the biggest?" : "Which star is the tiniest?");
        api.speak();
        sky.innerHTML = "";
        r.sizes.forEach((sz, i) => {
          const b = api.el("button", { class: "choice sizehunt__star tap", type: "button", dataset: i === r.answerIdx ? { correct: "1" } : {}, aria: { label: "star" } }, [
            api.el("span", { class: "sizehunt__glyph", style: { fontSize: sz + "px" }, aria: { hidden: "true" } }, ["⭐"]),
          ]);
          b.addEventListener("click", () => {
            if (i !== r.answerIdx) { api.tryAgain(b); return; }
            api.say(r.ask === "biggest" ? "The biggest one!" : "The tiniest one!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You have sharp eyes!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          sky.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Sandwich Shop (functional category — foods go in, silly things don't) ----
  F.register({
    id: "sandwich-shop", icon: "🥪", title: "Sandwich Shop", skill: "functional category [M]",
    start(api) {
      const ROUNDS = 3; let round = 0;
      const tray = api.el("div", { class: "sandwich__tray", aria: { hidden: "true" } });
      const grid = api.el("div", { class: "choices choices--3 sandwich__grid" });
      api.stage.append(tray, grid);
      function newRound() {
        const sets = api.C.MEAL_SETS || [];
        const idx = api.fresh(() => api.randInt(0, sets.length - 1), (x) => x);
        const set = sets[idx];
        const foods = set.foods.slice();
        const sillies = api.shuffle(set.sillies.slice()).slice(0, Math.max(0, 9 - foods.length));
        const cells = api.shuffle(foods.map((e) => ({ e, food: true })).concat(sillies.map((e) => ({ e, food: false }))));
        let found = 0;
        tray.innerHTML = "";
        api.setPrompt("Make " + set.name + " — find everything that goes in it!", ["🥪", "🔍", "😋"], "Find everything that goes in " + set.name + "!");
        api.speak();
        grid.innerHTML = "";
        cells.forEach((c) => {
          const b = api.el("button", { class: "choice sandwich__cell tap", type: "button", text: c.e, dataset: c.food ? { correct: "1" } : {}, aria: { label: "food" } });
          b.addEventListener("click", () => {
            if (!c.food) { api.tryAgain(b); api.say("Silly! That doesn't go in " + set.name + "! Hee hee."); return; }
            if (!b.dataset.correct) return;
            delete b.dataset.correct; b.disabled = true; b.classList.add("sandwich__cell--got");
            tray.appendChild(api.el("span", { class: "sandwich__layer pop", aria: { hidden: "true" } }, [c.e]));
            found += 1; api.fx("knock", { gain: 0.5 });
            if (found >= foods.length) { round += 1; if (round >= ROUNDS) api.win({ say: "Yum! You made it!" }); else { api.roundWin(); api.nextRound(newRound); } }
          });
          grid.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ================= Road to 180 — Set 2, Wave 7 =================
  // ---- Treasure Hunt! (position words — a 3-clue arc; mechanic F-ish) ----
  F.register({
    id: "treasure-map", icon: "🗺️", title: "Treasure Hunt!", skill: "position words + listening [P]",
    start(api) {
      const L = window.JoshLogic;
      const SPOTS = api.C.TREASURE_SPOTS || [];
      const PREP = api.C.PREPOSITIONS || [];
      const T = window.JoshToys;
      const chest = api.el("div", { class: "treasure__chest", aria: { hidden: "true" } }, [0, 1, 2].map(() => api.el("span", { class: "treasure__shard" })));
      const grid = api.el("div", { class: "choices choices--4 treasure__grid" });
      api.stage.append(chest, grid);
      let used = [], shards = 0, cur = null;
      const btns = SPOTS.map((s, i) => {
        const b = api.el("button", { class: "choice treasure__spot tap", type: "button", aria: { label: s.name } });
        const pic = T.toy("spots", (f) => s.emoji + (f % 5 ? "🧩" : "")); // five of each: nothing yet, then the piece under, on top of, behind or next to it
        pic.show(i * 5); b.appendChild(pic.el);
        b.addEventListener("click", () => {
          if (!cur || i !== cur.correctIdx || !b.dataset.correct) { api.tryAgain(b); return; }
          delete b.dataset.correct; b.classList.add("treasure__spot--dug");
          pic.show(i * 5 + 1 + PREP.indexOf(cur.preposition)); // there it is, just where the words said
          chest.children[shards].classList.add("treasure__shard--got", "pop");
          used.push(i); shards += 1; api.fx("scoop");
          api.say("You found a piece of the map!");
          if (shards >= 3) { const box = T.toy("chest", () => "🧰"); box.show(6); chest.replaceChildren(box.el); chest.classList.add("pop", "treasure__chest--open"); api.win({ say: "X marks the spot — you found the treasure!" }); }
          else nextClue();
        });
        return b;
      });
      btns.forEach((b) => grid.appendChild(b));
      function nextClue() {
        cur = L.makeTreasureClue(SPOTS, PREP, undefined, used);
        btns.forEach((b, i) => { if (i === cur.correctIdx) b.dataset.correct = "1"; else delete b.dataset.correct; });
        api.setPrompt("Look " + cur.preposition.word + " " + cur.spot.name + "!", [cur.preposition.icon, cur.spot.emoji, "🔍"]);
        api.speak();
      }
      nextClue();
    },
  });

  // ================= Road to 200 — Set 3, Wave 9 =================
  // ---- Fix the Toys (rejoin split halves — part-whole, mechanic A) ----
  // Six cards = 3 toys, each shown as a CSS-clipped LEFT + RIGHT half. Pick a
  // half (held) → its matching half flags → they snap the toy whole. Mirrors
  // match-all's pair-clearing (the normative mechanic-A pair machinery).
  F.register({
    id: "fix-toys", icon: "🧸", title: "Fix the Toys", skill: "part & whole halves [M]",
    start(api) {
      const POOL = api.C.HALF_TOYS || [];
      const ROUNDS = 2;
      let round = 0;
      const grid = api.el("div", { class: "choices choices--3 fix__grid" });
      api.stage.append(grid);
      function newRound() {
        const r = api.fresh(() => L.makeHalvesDeck(POOL), (x) => x.toys.map((t) => t.emoji || t).sort().join());
        let held = null, joined = 0;
        grid.innerHTML = "";
        api.setPrompt("Find the two halves that make a toy!", ["🧩", "👆", "😊"]);
        api.speak();
        const cards = r.cards.map((cd) => {
          const b = api.el("button", {
            class: "choice fix__card fix__card--" + cd.half.toLowerCase() + " tap", type: "button",
            dataset: { key: cd.key, half: cd.half }, aria: { label: "toy half" },
          }, [api.el("span", { class: "fix__glyph", aria: { hidden: "true" }, text: cd.emoji })]);
          b.addEventListener("click", () => {
            if (b.dataset.done) return;
            if (held === b) return; // a double-tap keeps holding — never toggles the pick away (hammer-tap safe)
            if (!held) { held = b; b.classList.add("held"); reflag(); return; }
            if (b.dataset.key === held.dataset.key && b.dataset.half !== held.dataset.half) {
              b.dataset.done = held.dataset.done = "1";
              b.classList.add("fix__card--fixed"); held.classList.add("fix__card--fixed");
              b.classList.remove("held"); held.classList.remove("held");
              b.disabled = held.disabled = true;
              held = null; joined += 1; api.fx("click");
              api.say("You fixed it!");
              if (joined >= r.toys.length) {
                round += 1;
                if (round >= ROUNDS) api.win({ say: "You fixed all the toys!" }); else { api.roundWin(); api.nextRound(newRound); }
              } else reflag();
            } else api.tryAgain(b);
          });
          grid.appendChild(b); return b;
        });
        function reflag() {
          cards.forEach((c) => delete c.dataset.correct);
          if (held) {
            const twin = cards.find((c) => c !== held && !c.dataset.done && c.dataset.key === held.dataset.key && c.dataset.half !== held.dataset.half);
            if (twin) twin.dataset.correct = "1";
          } else {
            const rem = cards.filter((c) => !c.dataset.done);
            if (rem.length) rem.forEach((c) => (c.dataset.correct = "1"));
          }
        }
        reflag();
      }
      newRound();
    },
  });

  // ================= Road to 200 — Set 3, Wave 10 =================
  // ---- Shape Spy (find every shape of a kind IN a scene — mechanic K) ----
  F.register({
    id: "shape-spy", icon: "🔷", title: "Shape Spy", skill: "embedded shapes [W]",
    start(api) {
      const scene = api.C.SPY_SCENE, NAMES = api.C.SPY_SHAPE_NAMES || {};
      const ROUNDS = 3;
      let round = 0, found = 0, need = 0;
      // A visible target swatch so a SOUND-OFF non-reader sees which shape to hunt.
      const target = api.el("div", { class: "spy__target", aria: { hidden: "true" } });
      const wrap = api.el("div", { class: "spy__wrap" });
      api.stage.append(target, wrap);
      function newRound() {
        const r = api.fresh(() => L.makeShapeSpy(scene), (x) => x.shape); found = 0; need = r.need;
        wrap.innerHTML = "";
        const nm = NAMES[r.shape] || (r.shape + "s");
        const exemplar = (r.zones.find((z) => z.shape === r.shape) || {}).emoji || "🔎";
        target.innerHTML = "";
        target.append(
          api.el("span", { class: "spy__targetGlyph", text: exemplar }),
          api.el("span", { class: "spy__targetLabel", text: "find these" })
        );
        api.setPrompt("Find all the " + nm + "!", ["🔎", exemplar, "👉"], "Tap all the " + nm + "!");
        api.speak();
        const built = sceneZones(api, scene.box, r.zones, (z, b) => {
          if (b.dataset.done) return;
          if (z.shape !== r.shape) { api.tryAgain(b); return; }
          b.dataset.done = "1"; delete b.dataset.correct; b.classList.add("scene__zone--found");
          found += 1;
          if (found >= need) {
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You found every shape! Sharp eyes!" }); else { api.roundWin(); api.nextRound(newRound); }
          }
        });
        built.btns.forEach((b, i) => { b.textContent = r.zones[i].emoji; if (r.zones[i].shape === r.shape) b.dataset.correct = "1"; });
        wrap.appendChild(built.stage);
      }
      newRound();
    },
  });

  // ---- Hide & Seek! (find friends by their peek clues — mechanic K) ----
  F.register({
    id: "hide-seek", icon: "🙈", title: "Hide & Seek!", skill: "visual inference hunt [M/W]",
    start(api) {
      const ART = window.JoshArt;
      const FRIENDS = (api.C.FRIENDS || []).map((f) => f.art).filter(Boolean);
      const scene = api.C.HIDE_SCENE;
      const ROUNDS = 2;
      let round = 0, found = 0, need = 0;
      const wrap = api.el("div", { class: "hide__wrap" });
      api.stage.append(wrap);
      window.JoshToys.place("garden", api.stage);
      function newRound() {
        const r = L.makeHideSpots(scene.spots, FRIENDS.length ? FRIENDS : [null], undefined); found = 0; need = r.need;
        wrap.innerHTML = "";
        api.setPrompt("Find all 4 hiding friends!", ["🙈", "👀", "🎉"], "Someone is hiding at each peeking spot. Find all four friends!");
        api.speak();
        const built = sceneZones(api, scene.box, r.spots, (z, b) => {
          if (b.dataset.done) return;
          if (!z.hiding) { api.tryAgain(b); api.say("Nobody here! Look for a peeking clue."); return; }
          b.dataset.done = "1"; delete b.dataset.correct;
          b.classList.add("hide__spot--found");
          b.querySelector(".hide__peek").outerHTML = '<span class="hide__face art-fill pop">' + ((ART && ART.friend && z.friend) ? ART.friend(z.friend) : "🧒") + "</span>";
          found += 1;
          if (found >= need) {
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You found everybody! Hooray!" }); else { api.roundWin(); api.nextRound(newRound); }
          }
        });
        // A bush at every spot. Behind four of them is somebody, and something of
        // theirs sticks out at the top; when he finds them, up comes the face.
        built.btns.forEach((b, i) => {
          const z = r.spots[i];
          if (z.hiding) { b.dataset.correct = "1"; b.appendChild(api.el("span", { class: "hide__peek", text: z.peek })); b.classList.add("hide__spot--clue"); }
          else b.classList.add("hide__spot--empty");
          b.appendChild(window.JoshToys.toy("bush", () => "🌿").el);
        });
        wrap.appendChild(built.stage);
      }
      newRound();
    },
  });

  // ---- Dino Dig (brush the sand, then identify — mechanic L) ----
  // Brush every sand patch (each stays flagged so the harness converges), then
  // the buried find is revealed and named among silhouette-distinct choices.
  F.register({
    id: "dino-dig", icon: "🦴", title: "Dino Dig", skill: "excavate & identify [W]",
    start(api) {
      const POOL = api.C.DIG_POOL || [];
      const ROUNDS = 2;
      let round = 0, asked = [];
      // Whoever is buried is really there under the sand (toys.js), so a tail or
      // a trunk shows first and he can start to guess.
      const T = window.JoshToys;
      const look = (silhouette) => {
        const t = T.toy("finds", (f) => POOL[f].emoji);
        t.show(POOL.findIndex((d) => d.silhouette === silhouette));
        return t.el;
      };
      const site = api.el("div", { class: "dig__pit" });
      const finder = api.el("div", { class: "dig__found", aria: { hidden: "true" } });
      const grid = api.el("div", { class: "choices choices--3 dig__patches" });
      const chips = api.el("div", { class: "choices choices--3 dig__chips" });
      site.append(finder, grid);
      api.stage.append(site, chips);
      T.place("site", api.stage);
      function newRound() {
        const r = L.makeCurtainPeek(POOL, undefined, asked); asked.push(r.idx);
        let brushed = 0;
        finder.innerHTML = ""; finder.classList.remove("dig__found--up", "pop");
        finder.appendChild(look(r.answer.silhouette));
        site.classList.remove("dig__pit--done");
        grid.innerHTML = ""; chips.innerHTML = ""; grid.hidden = false;
        api.setPrompt("Brush away the sand to dig it up!", ["🖌️", "🏖️", "👀"], "Brush away all the sand to see what's buried!");
        api.speak();
        for (let i = 0; i < 9; i++) {
          const p = api.el("button", { class: "dig__patch tap", type: "button", dataset: { correct: "1" }, aria: { label: "sand" } });
          const sand = T.toy("sand", () => '<span class="dig__old"></span>');
          sand.show(i); p.appendChild(sand.el);
          p.addEventListener("click", () => {
            if (p.dataset.done) return;
            p.dataset.done = "1"; delete p.dataset.correct; p.classList.add("dig__patch--clear");
            brushed += 1; api.fx("scoop", { gain: 0.8 });
            if (brushed >= 9) reveal(r);
          });
          grid.appendChild(p);
        }
      }
      function reveal(r) {
        grid.hidden = true;
        site.classList.add("dig__pit--done");
        finder.classList.add("dig__found--up", "pop");
        api.setPrompt("Who did we dig up?", ["🦴", "🤔", "👉"]);
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", { class: "choice dig__chip tap", type: "button", dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name } }, [look(ch.silhouette)]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            b.classList.add("choice--used");
            api.say("Yes! It's " + r.answer.name + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You're a great dino digger!" }); else { api.roundWin(); api.nextRound(newRound, 1000); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- 🏠 Treasure Hunt at Home: find a REAL thing in the room ----
  // "Find something red!" — he runs off, finds it and taps ✅. Off the screen
  // and on his feet; honour system, no camera, no timer, no wrong answer, so it
  // is a TOY: five finds earn the sticker and the hunt goes on. A find that
  // lands within a moment of the last one is the same tap twice (a toy is
  // exempt from the framework's echo guard), so it only counts once.
  F.register({
    id: "home-hunt",
    icon: "🧭",
    title: "Hunt at Home",
    skill: "colors, shapes & words in the real world [M]",
    start(api) {
      const LIST = api.C.HOME_HUNT || [{ e: "🔴", say: "something red" }];
      const GOAL = 5, SAME_TAP_MS = 800;
      const card = api.el("div", { class: "hhunt__card", aria: { hidden: "true" } });
      const pic = api.el("span", { class: "hhunt__pic" });
      const count = api.el("div", { class: "hhunt__count" });
      card.append(pic, count);
      const got = api.el("button", { class: "btn-big hhunt__got", type: "button", dataset: { toy: "1" }, aria: { label: "Got it!" } }, ["✅ Got it!"]);
      api.stage.append(card, got);
      let order = api.shuffle(LIST.slice()), at = 0, finds = 0, won = false, lastAt = -1e9;
      const now = () => (window.performance && performance.now ? performance.now() : Date.now());
      const show = (lead, quiet) => {
        const it = order[at % order.length];
        pic.textContent = it.e;
        count.textContent = "⭐".repeat(Math.min(finds, GOAL));
        api.setPrompt("Find " + it.say + "!", ["👀", it.e, "✅"], (lead ? lead + " " : "") + "Find " + it.say + "! Then tap Got it.");
        if (!quiet) api.speak();
      };
      got.addEventListener("click", () => {
        const t = now();
        if (t - lastAt < SAME_TAP_MS) return;
        lastAt = t;
        api.tickPlay();
        const it = order[at % order.length];
        finds += 1; at += 1;
        if (at % order.length === 0) {
          // a fresh shuffle never opens on the thing he just found
          order = api.shuffle(LIST.slice());
          if (order.length > 1 && order[0] === it) order.push(order.shift());
        }
        card.classList.remove("pop"); void card.offsetWidth; card.classList.add("pop");
        const lead = "You found " + it.say + "!";
        // the praise first; the next find waits on screen (👂 says it)
        if (!won && finds >= GOAL) { won = true; show(null, true); api.win({ say: "Five treasures! You're a super finder!" }); }
        else show(lead);
      });
      show();
    },
  });
})();
