// Calm / fine-motor / co-op games. These protect Josh's growth edges
// (frustration tolerance, confidence) and lean on his TOP lever: 2-player co-op.
// No losing, gentle pace. Test contract kept.
(function () {
  const F = window.JoshFramework;
  const C = window.JoshContent || {};
  if (!F) return;

  const FRIENDS = C.FRIENDS || [];
  const artOf = (nm) => (FRIENDS.find((f) => f.name === nm) || {}).art;
  // Whose it is, everywhere in a two-player game: that player's own PORTRAIT, on
  // the turn line, on their button and on their token (the picture, or the drawing).
  function coopFace(player) {
    const spec = player.art || artOf(player.name);
    const face = document.createElement("span");
    face.className = "coop__face art-fill";
    face.setAttribute("aria-hidden", "true");
    face.innerHTML = (window.JoshArt && window.JoshArt.friend && spec) ? window.JoshArt.friend(spec) : (player.emoji || "");
    return face;
  }
  function coopTurn(turnEl, player, tail) {
    turnEl.innerHTML = "";
    turnEl.append(coopFace(player), document.createTextNode(" " + player.name + "’s turn" + (tail || "!")));
  }

  // ---- Breathing Star (calm corner / SEL) ----
  // Tap the star to take slow breaths. No wrong answer — a reset for hard moments.
  F.register({
    id: "breathe",
    icon: "🌬️",
    title: "Breathing Star",
    skill: "calm down / SEL [W]",
    start(api) {
      const BREATHS = 4;
      let n = 0;
      const star = api.el("button", {
        class: "breathe__star breathe__star--art tap art-fill", type: "button",
        dataset: { correct: "1" }, aria: { label: "breathe" },
        html: (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.star() : "⭐",
      });
      const label = api.el("div", { class: "breathe__label" }, ["Tap the star and breathe"]);
      api.stage.append(star, label);
      api.setPrompt("Tap the star. Breathe in… and out…", ["🌬️", "⭐", "😌"]);
      api.speak();

      star.addEventListener("click", () => {
        if (n >= BREATHS) return; // already calm & won — don't re-fire the celebration
        n += 1;
        star.classList.add("breathe--big");
        setTimeout(() => star.classList.remove("breathe--big"), 1600);
        label.textContent = "Breathe in… and out…  (" + n + ")";
        api.say("Breathe");
        if (n >= BREATHS) {
          delete star.dataset.correct;
          api.win({ say: "Nice and calm. Good job." });
        }
      });
    },
  });

  // ---- "I Did It!" Certificate (autonomy / confidence) ----
  F.register({
    id: "certificate",
    icon: "🏅",
    title: "I Did It!",
    skill: "confidence / autonomy [W]",
    start(api) {
      const NEED = 3;
      let placed = 0;
      // Josh, head to foot; his arms go up when it is his
      const me = (cheer) => (window.JoshBuddy && window.JoshBuddy.art ? window.JoshBuddy.art("friend-josh", cheer) : window.JoshArt && artOf("Josh") ? window.JoshArt.friend(artOf("Josh")) : "");
      const cert = api.el("div", { class: "cert" }, [
        api.el("div", { class: "cert__title" }, ["🌟 Great job, Josh! 🌟"]),
        api.el("div", { class: "cert__face art-fill", aria: { hidden: "true" }, html: me(false) }),
      ]);
      const stickers = api.el("div", { class: "cert__stickers" });
      cert.appendChild(stickers);
      const addBtn = api.el("button", { class: "btn-big", type: "button", dataset: { correct: "1" } }, ["Add a sticker 🌟"]);
      const finishBtn = api.el("button", { class: "btn-big cert__finish", type: "button", hidden: "" }, ["I did it! 🎉"]);
      api.stage.append(cert, addBtn, finishBtn);
      api.setPrompt("Decorate your prize, then tap “I did it!”", ["🌟", "✍️", "🎉"]);
      api.speak();

      addBtn.addEventListener("click", () => {
        if (placed >= NEED) return;
        placed += 1;
        stickers.appendChild(api.el("span", { class: "cert__sticker pop", text: api.randItem(C.STICKERS || ["⭐"]) }));
        api.say("Sticker!");
        if (placed >= NEED) {
          delete addBtn.dataset.correct;
          addBtn.hidden = true;
          finishBtn.hidden = false;
          finishBtn.dataset.correct = "1";
        }
      });
      let finished = false;
      finishBtn.addEventListener("click", () => {
        if (finished) return; // don't re-fire the celebration on extra taps
        finished = true;
        delete finishBtn.dataset.correct;
        cert.querySelector(".cert__face").innerHTML = me(true); cert.classList.add("cert--won"); finishBtn.hidden = true;
        api.win({ say: "You did it, Josh! I'm so proud of you!" });
      });
    },
  });

  // ---- Trace-the-Path (lacing / fine-motor) ----
  // Follow the dashed trail: tap green start → red finish, in order.
  F.register({
    id: "trace-path",
    icon: "🧵",
    title: "Follow the Path",
    skill: "lacing / fine-motor [W]",
    start(api) {
      const TR = window.JoshTrace, TOY = window.JoshToys;
      const roads = api.shuffle(C.ROADS.slice());
      let round = 0;

      // The car drives the road home: along it under his finger, or from stop to stop.
      function newRound() {
        api.setPrompt("Drive the car home!", ["🚗", "〰️", "🏠"], "Drive the car home. Follow the road!");
        api.speak();
        api.stage.innerHTML = "";
        const road = roads[round % roads.length], end = road[road.length - 1];
        const car = TOY.toy("homecar", () => "🚗");
        const home = api.el("div", { class: "tr__home", aria: { hidden: "true" } }, [TOY.toy("house", () => "🏠").el]);
        home.style.left = end[0] + "%"; home.style.top = end[1] + "%";
        const b = TR.board({
          strokes: [road], look: "tr--road", tip: car.el,
          label: (i) => (i === road.length - 1 ? "🏁" : String(i + 1)), quiet: (i) => i === road.length - 1, aria: (i) => (i === road.length - 1 ? "home" : "stop " + (i + 1)),
          // it is drawn facing right, so it turns round when the road goes left
          onMove(at, to) { if (to && Math.abs(to[0] - at[0]) > 0.05) car.el.style.setProperty("--way", to[0] < at[0] ? "-1" : "1"); },
          onDone(ms) {
            round += 1;
            home.classList.add("tr__home--in");
            if (round >= roads.length) { api.win({ say: "You drove home every time!", after: ms + 500 }); return; }
            api.roundWin({ say: "Home!" });
            api.nextRound(newRound, ms + 1100);
          },
        });
        b.el.insertBefore(home, b.el.querySelector(".tr__edgebox"));
        // bushes, wherever the road is not
        TR.clearOf(b.stops, 4).forEach(([x, y]) => {
          const bush = api.el("div", { class: "tr__bush", aria: { hidden: "true" } }, [TOY.toy("bush", () => "🌳").el]);
          bush.style.left = x + "%"; bush.style.top = y + "%";
          b.el.insertBefore(bush, home);
        });
        api.stage.append(b.el);
      }
      newRound();
    },
  });

  // ---- Team Hop (2-player co-op — HIS TOP LEVER) ----
  // Take turns tapping to hop your hero home. Nobody loses: when BOTH reach home
  // you win together. A turn indicator shows whose go it is (no adult referee).
  F.register({
    id: "team-hop",
    icon: "🤝",
    title: "Team Hop (2 players)",
    skill: "co-op / turn-taking [W]",
    start(api) {
      const GOAL = 5;
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [
        { name: "Josh", emoji: "🕷️", pos: 0, done: false },
        { name: friend.name, emoji: "🕸️", pos: 0, done: false },
      ];
      let turn = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const lanes = api.el("div", { class: "coop__lanes" });
      api.stage.append(turnEl, lanes);

      const laneEls = players.map((p) => {
        const token = api.el("span", { class: "coop__token" }, [coopFace(p)]);
        const home = api.el("span", { class: "coop__home" }, [window.JoshToys.toy("house", () => "🏠").el]);
        const track = api.el("div", { class: "coop__track" }, [token, home]);
        const btn = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: p.name + " hop" } }, [coopFace(p), " Hop!"]);
        const lane = api.el("div", { class: "coop__lane" }, [track, btn]);
        lanes.appendChild(lane);
        btn.addEventListener("click", () => hop(players.indexOf(p)));
        return { token, btn };
      });

      // The token's CENTRE runs from 20px in to 20px short of the far end, so at
      // the goal it stands on the 🏠 instead of hanging past the lane (at 100%
      // it pushed the whole page 24px sideways the moment a player got home).
      function place(idx) { laneEls[idx].token.style.left = "calc(20px + (100% - 40px) * " + (players[idx].pos / GOAL) + ")"; }

      function updateTurn() {
        if (players[0].done && players[1].done) return;
        if (players[turn].done) turn = turn === 0 ? 1 : 0;
        players.forEach((p, idx) => {
          const active = idx === turn && !p.done;
          laneEls[idx].btn.classList.toggle("coop__btn--active", active);
          if (active) laneEls[idx].btn.dataset.correct = "1"; else delete laneEls[idx].btn.dataset.correct;
        });
        coopTurn(turnEl, players[turn]);
      }

      function hop(idx) {
        if (players[idx].done) return;
        if (idx !== turn) { api.tryAgain(laneEls[idx].btn); return; }
        players[idx].pos += 1;
        place(idx);
        api.say("Hop!");
        if (players[idx].pos >= GOAL) { players[idx].done = true; laneEls[idx].token.textContent = "🎉"; }
        if (players[0].done && players[1].done) { api.win({ say: "You both got home! Yay!" }); return; }
        turn = turn === 0 ? 1 : 0;
        updateTurn();
      }

      api.setPrompt("Take turns! Help both heroes hop home.", ["🕷️", "🔁", "🏠"]);
      api.speak();
      players.forEach((_, i) => place(i));
      updateTurn();
    },
  });

  // ---- Team Tower (2-player co-op build) ----
  // Take turns adding blocks to a SHARED tower; reach the goal together = win.
  F.register({
    id: "team-build",
    icon: "🏗️",
    title: "Team Number Tower (2 players)",
    skill: "co-op / count to 10 [M]",
    start(api) {
      const GOAL = 10;
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️" }];
      let turn = 0, count = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const tower = api.el("div", { class: "build__tower" });
      const p0 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[0].name + " add block" } }, [coopFace(players[0]), " Add block"]);
      const p1 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[1].name + " add block" } }, [coopFace(players[1]), " Add block"]);
      const btns = api.el("div", { class: "coop__lanes coop__pair" }, [p0, p1]);
      api.stage.append(turnEl, tower, btns);
      const laneBtns = [p0, p1];

      function update() {
        laneBtns.forEach((b, i) => {
          const active = i === turn;
          b.classList.toggle("coop__btn--active", active);
          if (active) b.dataset.correct = "1"; else delete b.dataset.correct;
        });
        coopTurn(turnEl, players[turn]);
      }
      function add(i) {
        if (i !== turn) { api.tryAgain(laneBtns[i]); return; }
        count += 1;
        const cube = window.JoshToys.toy("cube", () => ""); // ten colors, one for each number
        cube.show(count - 1);
        const block = api.el("div", { class: "build__block build__block--cube pop", style: { zIndex: count } },
          [cube.el, api.el("span", { class: "build__n", text: String(count) })]); // numbered like a Numberblock — count aloud as it grows
        tower.insertBefore(block, tower.firstChild);
        api.say(String(count));
        if (count >= GOAL) { api.win({ say: "You built a tower of ten together! Yay!" }); return; }
        turn = turn === 0 ? 1 : 0;
        update();
      }
      p0.addEventListener("click", () => add(0));
      p1.addEventListener("click", () => add(1));
      api.setPrompt("Take turns adding blocks to your tower!", ["🕷️", "🔁", "🏗️"]);
      api.speak();
      update();
    },
  });

  // ---- Team Count (2-player co-op: take turns counting to 10 together) ----
  F.register({
    id: "team-count",
    icon: "🔟",
    title: "Team Count by 2s (2 players)",
    skill: "co-op / count by 2s [W]",
    start(api) {
      const GOAL = 10;
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️" }];
      let turn = 0, count = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const countEl = api.el("div", { class: "tc__count" }, ["0"]);
      const dots = api.el("div", { class: "tc__dots" });
      const p0 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[0].name + " add two" } }, [coopFace(players[0]), " +2"]);
      const p1 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[1].name + " add two" } }, [coopFace(players[1]), " +2"]);
      const btns = api.el("div", { class: "coop__lanes coop__pair" }, [p0, p1]);
      api.stage.append(turnEl, countEl, dots, btns);
      const laneBtns = [p0, p1];
      for (let i = 0; i < GOAL; i++) dots.appendChild(api.el("span", { class: "tc__dot" }));

      function update() {
        laneBtns.forEach((b, i) => {
          const active = i === turn;
          b.classList.toggle("coop__btn--active", active);
          if (active) b.dataset.correct = "1"; else delete b.dataset.correct;
        });
        coopTurn(turnEl, players[turn]);
      }
      function add(i) {
        if (i !== turn) { api.tryAgain(laneBtns[i]); return; }
        count += 2; // skip-count by 2s: 2, 4, 6, 8, 10
        countEl.textContent = String(count);
        for (let d = count - 2; d < count; d++) if (dots.children[d]) dots.children[d].classList.add("tc__dot--on");
        api.say(String(count));
        if (count >= GOAL) { laneBtns.forEach((b) => delete b.dataset.correct); api.win({ say: "You counted by twos to ten! Yay!" }); return; }
        turn = turn === 0 ? 1 : 0;
        update();
      }
      p0.addEventListener("click", () => add(0));
      p1.addEventListener("click", () => add(1));
      api.setPrompt("Take turns! Count by 2s to 10 together.", ["🕷️", "🔁", "🔢"]);
      api.speak();
      update();
    },
  });

  // ---- Team Rocket (2-player co-op: take turns fueling, then blast off) ----
  F.register({
    id: "team-rocket",
    icon: "🚀",
    title: "Team Countdown (2 players)",
    skill: "co-op / count down [W]",
    start(api) {
      const START = 5;
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️" }];
      let turn = 0, remaining = START;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const rocket = window.JoshToys.toy("liftoff", () => window.JoshArt.rocket()); // on its pad, lit, away
      const rocketEl = api.el("div", { class: "rocket-art", aria: { hidden: "true" } }, [rocket.el]);
      // A big live number so the countdown is VISIBLE (5→4→3→2→1→🚀), not only
      // spoken — a non-reader can watch it drop.
      const numEl = api.el("div", { class: "tc__num", aria: { hidden: "true" }, text: String(START) });
      const gauge = api.el("div", { class: "tc__dots" });
      const p0 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[0].name + " count down" } }, [coopFace(players[0]), " Count down"]);
      const p1 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[1].name + " count down" } }, [coopFace(players[1]), " Count down"]);
      const btns = api.el("div", { class: "coop__lanes coop__pair" }, [p0, p1]);
      api.stage.append(turnEl, rocketEl, numEl, gauge, btns);
      const laneBtns = [p0, p1];
      // Start with all lights ON; each turn takes one away as we count down.
      for (let i = 0; i < START; i++) gauge.appendChild(api.el("span", { class: "tc__dot tc__dot--on" }));

      function update() {
        laneBtns.forEach((b, i) => {
          const active = i === turn;
          b.classList.toggle("coop__btn--active", active);
          if (active) b.dataset.correct = "1"; else delete b.dataset.correct;
        });
        coopTurn(turnEl, players[turn], " — fuel up!");
      }
      function add(i) {
        if (i !== turn) { api.tryAgain(laneBtns[i]); return; }
        remaining -= 1;
        if (gauge.children[remaining]) gauge.children[remaining].classList.remove("tc__dot--on");
        numEl.textContent = remaining > 0 ? String(remaining) : "🚀";
        api.say(remaining > 0 ? String(remaining) : "Blast off!");
        if (remaining === 1) rocket.show(1);
        if (remaining <= 0) {
          rocket.show(2);
          rocketEl.classList.add("rocket-art--launch");
          laneBtns.forEach((b) => delete b.dataset.correct);
          api.win({ say: "Zero — blast off! You counted down together!" });
          return;
        }
        turn = turn === 0 ? 1 : 0;
        update();
      }
      p0.addEventListener("click", () => add(0));
      p1.addEventListener("click", () => add(1));
      api.setPrompt("Take turns counting down: 5, 4, 3, 2, 1… blast off!", ["🕷️", "🔁", "🚀"]);
      api.speak();
      update();
    },
  });

  // ---- Team Sound Hunt (2-player co-op: take turns finding a starting sound) ----
  F.register({
    id: "team-sound-hunt",
    icon: "👂",
    title: "Team Sound Hunt (2 players)",
    skill: "co-op / beginning sounds [W]",
    start(api) {
      const L = window.JoshLogic;
      const WORDS = api.C.FIRST_SOUND_WORDS || [];
      const GOAL = 6;
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️" }];
      let turn = 0, found = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const targetEl = api.el("div", { class: "find__target" });
      const basket = api.el("div", { class: "tt2__chest" });
      const field = api.el("div", { class: "find__field" });
      api.stage.append(turnEl, targetEl, basket, field);
      for (let i = 0; i < GOAL; i++) basket.appendChild(api.el("span", { class: "tt2__slot" }, ["▫️"]));

      function place() {
        const r = L.makeSoundHunt(WORDS, 6);
        coopTurn(turnEl, players[turn]);
        targetEl.innerHTML = "";
        targetEl.append(
          api.el("span", { class: "find__targetEmoji", text: r.letter }),
          api.el("span", { class: "find__targetLabel", text: "find this sound" })
        );
        api.setPrompt("Find something that starts with " + r.letter + "!", ["👂", r.letter, "👆"]);
        api.speak();
        field.innerHTML = "";
        r.cells.forEach((cell) => {
          const b = api.el("button", {
            class: "find__cell tap", type: "button", text: cell.emoji,
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: cell.word },
          });
          b.addEventListener("click", () => {
            if (!cell.correct) { api.tryAgain(b); return; }
            found += 1;
            if (basket.children[found - 1]) basket.children[found - 1].textContent = "⭐";
            api.say(cell.word);
            if (found >= GOAL) { field.innerHTML = ""; api.win({ say: "Great teamwork! You found them all!" }); return; }
            turn = turn === 0 ? 1 : 0;
            place();
          });
          field.appendChild(b);
        });
      }
      api.setPrompt("Take turns! Find the starting sound together.", ["🕷️", "🔁", "👂"]);
      api.speak();
      place();
    },
  });

  // ---- Memory Together (2-player co-op concentration — find pairs as a team) ----
  F.register({
    id: "memory-together",
    icon: "🧠",
    title: "Memory Together (2 players)",
    skill: "co-op / memory [M]",
    start(api) {
      const L = window.JoshLogic;
      const C = api.C;
      const PAIRS = 4;
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️" }];
      let turn = 0, first = null, lock = false, matched = 0, cards = [];

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const grid = api.el("div", { class: "memory-grid" });
      api.stage.append(turnEl, grid);

      function showTurn() { coopTurn(turnEl, players[turn]); }
      function syncFlags() {
        cards.forEach((c) => delete c.dataset.correct);
        if (first) {
          const m = cards.find((c) => c !== first && !c.dataset.matched && c.dataset.emoji === first.dataset.emoji);
          if (m) m.dataset.correct = "1";
        } else {
          const rem = cards.filter((c) => !c.dataset.matched);
          if (rem.length) {
            const e = rem[0].dataset.emoji;
            rem.filter((c) => c.dataset.emoji === e).forEach((c) => (c.dataset.correct = "1"));
          }
        }
      }
      function flip(card) {
        if (lock || card.dataset.matched || card === first || card.classList.contains("flipped")) return;
        card.classList.add("flipped");
        card.textContent = card.dataset.emoji;
        if (!first) { first = card; syncFlags(); return; }
        if (card.dataset.emoji === first.dataset.emoji) {
          card.dataset.matched = "1"; first.dataset.matched = "1";
          card.classList.add("matched"); first.classList.add("matched");
          first = null; matched += 1;
          syncFlags();
          api.roundWin();
          if (matched === PAIRS) { api.win({ say: "You found them all — together!" }); return; }
          turn = turn === 0 ? 1 : 0; showTurn(); // a match passes the turn too (fair, no-lose)
        } else {
          lock = true;
          const a = first; first = null;
          setTimeout(() => {
            a.classList.remove("flipped"); a.textContent = "";
            card.classList.remove("flipped"); card.textContent = "";
            lock = false; turn = turn === 0 ? 1 : 0; showTurn(); syncFlags();
          }, 700);
        }
      }
      function build() {
        const pool = L.shuffle(C.MEMORY_EMOJIS).slice(0, PAIRS);
        const deck = L.shuffle([...pool, ...pool]);
        cards = []; first = null; lock = false; matched = 0; turn = 0;
        api.setPrompt("Take turns! Find the matching pairs together.", ["🕷️", "🔁", "🃏"]);
        api.speak();
        grid.innerHTML = "";
        deck.forEach((em) => {
          const card = api.el("button", { class: "memory-card tap", type: "button", dataset: { emoji: em }, aria: { label: "card" } }, [""]);
          card.addEventListener("click", () => flip(card));
          grid.appendChild(card); cards.push(card);
        });
        showTurn();
        syncFlags();
      }
      build();
    },
  });

  // ---- Team Treasure Hunt (2-player co-op find — take turns, share the chest) ----
  F.register({
    id: "team-treasure",
    icon: "💎",
    title: "Team Treasure (2 players)",
    skill: "co-op / visual search [W]",
    start(api) {
      const L = window.JoshLogic;
      const GOAL = 6;
      const POOL = (api.C.FIND_POOL || ["🐶", "🐱", "⭐"]);
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️" }];
      let turn = 0, found = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const gems = window.JoshToys.toy("chest", (f) => "💎".repeat(f) || "🧰"); // one more jewel in it each time
      const chest = api.el("div", { class: "tt2__chest", aria: { hidden: "true" } }, [gems.el]);
      const field = api.el("div", { class: "find__field" });
      api.stage.append(turnEl, chest, field);

      function place() {
        coopTurn(turnEl, players[turn], " — find the 💎!");
        const size = 9;
        // one treasure among distractors (distractors are never 💎)
        const distract = L.sample(POOL.filter((e) => e !== "💎"), size - 1);
        const cells = L.shuffle([{ emoji: "💎", correct: true }, ...distract.map((e) => ({ emoji: e, correct: false }))]);
        field.innerHTML = "";
        cells.forEach((cell) => {
          const b = api.el("button", {
            class: "find__cell tap", type: "button", text: cell.emoji,
            dataset: cell.correct ? { correct: "1" } : {}, aria: { label: cell.correct ? "treasure" : "picture" },
          });
          b.addEventListener("click", () => {
            if (!cell.correct) { api.tryAgain(b); return; }
            found += 1;
            gems.show(found);
            api.say("Treasure! " + found);
            if (found >= GOAL) { field.innerHTML = ""; api.win({ say: "You filled the treasure chest together! Yay!" }); return; }
            turn = turn === 0 ? 1 : 0;
            place();
          });
          field.appendChild(b);
        });
      }
      api.setPrompt("Take turns! Fill the chest!", ["🕷️", "🔁", "💎"]);
      api.speak();
      place();
    },
  });

  // ---- Stepping-Stone Bridge (2-player co-op: build ONE shared path) ----
  // Unlike Team Hop's two parallel lanes, both kids build a SINGLE bridge across
  // the river in order, then cross together — pure cooperation, nobody "ahead."
  F.register({
    id: "team-bridge",
    icon: "🌉",
    title: "Team Bridge (2 players)",
    skill: "co-op / counting together [W]",
    start(api) {
      const GOAL = 6;
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️" }];
      let turn = 0, placed = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      // Josh on one bank, his friend on the other, and a stone more between them each time.
      const river = api.el("div", { class: "bridge", aria: { hidden: "true" } });
      const pic = window.JoshToys.toy("bridge", (f) => "🪨".repeat(f) || "🌊");
      const who = (p, side, cheer) => {
        const B = window.JoshBuddy;
        return api.el("span", { class: "bridge__hero bridge__hero--" + side + " art-fill", html: B && B.art ? B.art("friend-" + p.name.toLowerCase(), cheer) : p.emoji });
      };
      river.append(pic.el, who(players[0], "l"), who(players[1], "r"));

      const p0 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[0].name + " place a stone" } }, [coopFace(players[0]), " Stone"]);
      const p1 = api.el("button", { class: "coop__btn tap", type: "button", aria: { label: players[1].name + " place a stone" } }, [coopFace(players[1]), " Stone"]);
      const btns = api.el("div", { class: "coop__lanes coop__pair" }, [p0, p1]);
      api.stage.append(turnEl, river, btns);
      const laneBtns = [p0, p1];

      function update() {
        laneBtns.forEach((b, i) => {
          const active = i === turn;
          b.classList.toggle("coop__btn--active", active);
          if (active) b.dataset.correct = "1"; else delete b.dataset.correct;
        });
        coopTurn(turnEl, players[turn], " — place a stone!");
      }
      function add(i) {
        if (placed >= GOAL) return; // bridge done — a doubled final tap must not index past the stones
        if (i !== turn) { api.tryAgain(laneBtns[i]); return; }
        // Stones fill strictly left→right so the bridge is always continuous.
        placed += 1;
        pic.show(placed);
        api.say(String(placed));
        if (placed >= GOAL) {
          laneBtns.forEach((b) => delete b.dataset.correct);
          river.classList.add("bridge--cross"); // they meet in the middle
          const up = (sel, p, side) => river.querySelector(sel).replaceChildren(...who(p, side, true).childNodes);
          up(".bridge__hero--l", players[0], "l"); up(".bridge__hero--r", players[1], "r");
          api.win({ say: "You built the bridge and crossed together! Yay!" });
          return;
        }
        turn = turn === 0 ? 1 : 0;
        update();
      }
      p0.addEventListener("click", () => add(0));
      p1.addEventListener("click", () => add(1));
      api.setPrompt("Take turns building one bridge, then cross together!", ["🕷️", "🔁", "🌉"]);
      api.speak();
      update();
    },
  });

  // ---- Friends Race (co-op skill race — take turns, everyone's a winner) ----
  // Two friends race up the track by answering a real skill (which rhymes?),
  // personalised with the friends' own PORTRAITS as the racers. No losing: when
  // the first reaches the flag, both hop to the finish and celebrate together.
  F.register({
    id: "friend-race",
    icon: "🏁",
    title: "Friends Race (2 players)",
    skill: "co-op + rhyming [W]",
    start(api) {
      const L = window.JoshLogic || {};
      const ART = window.JoshArt;
      const FRIENDS = C.FRIENDS || [];
      const GOAL = 4;
      const specOf = (nm) => (FRIENDS.find((f) => f.name === nm) || {}).art;
      const face = (spec) => (ART && ART.friend) ? ART.friend(spec) : "";
      let other = api.friend(); if (other.name === "Josh") other = api.friend();
      const players = [
        { name: "Josh", spec: specOf("Josh"), step: 0 },
        { name: other.name, spec: specOf(other.name), step: 0 },
      ];
      let turn = 0, done = false;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const target = api.el("div", { class: "big-pic", aria: { hidden: "true" } });
      const choices = api.el("div", { class: "choices choices--3" });
      const track = api.el("div", { class: "race__track" });
      const tokens = players.map((p, i) => {
        const rail = api.el("div", { class: "race__rail" });
        const kart = window.JoshToys.toy("kart", () => "🏎️"); kart.show(i);
        const tok = api.el("div", { class: "race__token", aria: { hidden: "true" } }, [api.el("span", { class: "race__driver art-fill", html: face(p.spec) }), kart.el]);
        rail.appendChild(tok);
        track.appendChild(api.el("div", { class: "race__lane" }, [rail, api.el("span", { class: "race__flag" }, ["🏁"])]));
        return tok;
      });
      api.stage.append(turnEl, target, choices, track);

      function place() { players.forEach((p, i) => { tokens[i].style.left = (4 + (p.step / GOAL) * 76) + "%"; }); }
      function showTurn() {
        turnEl.innerHTML = "";
        turnEl.append(
          api.el("span", { class: "race__mini art-fill", aria: { hidden: "true" }, html: face(players[turn].spec) }),
          document.createTextNode(" " + players[turn].name + "’s turn!")
        );
      }
      function newRound() {
        showTurn();
        const r = L.makeRhyme(C.RHYME_GROUPS);
        target.textContent = r.target.emoji;
        api.setPrompt("Which one rhymes? " + players[turn].name + "’s turn!", ["👀", "👂", "🏁"]);
        api.speak();
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice tap", type: "button", text: ch.emoji,
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.word || "picture" },
          });
          b.addEventListener("click", () => {
            if (done) return;
            if (!ch.correct) { api.tryAgain(b); return; }
            players[turn].step += 1;
            place();
            if (players[turn].step >= GOAL) {
              done = true;
              players.forEach((p) => { p.step = GOAL; }); place();
              delete b.dataset.correct;
              api.win({ say: "You both raced to the finish! Hooray!" });
              return;
            }
            turn = turn === 0 ? 1 : 0;
            api.roundWin();
            api.nextRound(newRound);
          });
          choices.appendChild(b);
        });
      }
      place();
      newRound();
    },
  });

  // ---- 😊 How Do They Feel? (SEL — name the feeling, then help with a breath) ----
  // Identifying a feeling is NEVER judged — the game names it, then models the
  // helping move (one big breath together). This is Josh's real growth edge.
  F.register({
    id: "feelings",
    icon: "😊",
    title: "How Do They Feel?",
    skill: "feelings / empathy [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4;
      let round = 0, asked = [], r = null;
      const sceneIcons = api.el("div", { class: "fl__icons", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(sceneIcons, chips);
      api.mascot();

      function newRound() {
        r = L.makeFeeling(C.FEELINGS, C.FEELING_STORIES, undefined, asked);
        asked.push(r.idx);
        api.setPrompt("How do they feel?", ["👂", "🤔", "💛"], r.story.say + " How does " + r.story.who + " feel?");
        api.speak();
        sceneIcons.textContent = r.story.icons.join(" ");
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice fl__face tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name },
          }, [ch.face]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            b.classList.add("pop");
            const helped = ch.id === "happy" || ch.id === "surprised"
              ? "Yes — " + r.story.who + " feels " + ch.name + "!"
              : "Yes — " + r.story.who + " feels " + ch.name + ". Let's take a big breath together. Breathe in... and out. That helps!";
            round += 1;
            if (round >= ROUNDS) api.win({ say: helped + " You're so good at feelings!" });
            else { api.roundWin({ say: helped }); api.nextRound(newRound, 700); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- 🤝 Kind Helpers (SEL — tap the kind thing to do) ----
  // The un-kind options are silly-neutral (nap, pizza, hide), never mean; a
  // miss is a giggle and a gentle "what would HELP?" redirect.
  F.register({
    id: "kind-helpers",
    icon: "💗",
    title: "Kind Helpers",
    skill: "kindness / conflict resolution [W]",
    start(api) {
      const L = window.JoshLogic;
      const A = window.JoshAudio || { say() {} };
      const ROUNDS = 4;
      let round = 0, asked = [], r = null;
      const sceneIcons = api.el("div", { class: "fl__icons", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(sceneIcons, chips);
      api.mascot();

      function newRound() {
        r = L.makeKindness(C.KINDNESS, undefined, asked);
        asked.push(r.idx);
        api.setPrompt("What's the KIND thing to do?", ["👂", "💛", "👉"], r.scenario.say + " What's the kind thing to do?");
        api.speak();
        sceneIcons.textContent = r.scenario.icons.join(" ");
        chips.innerHTML = "";
        r.options.forEach((opt) => {
          const b = api.el("button", {
            class: "choice kh__opt tap", type: "button",
            dataset: opt.kind ? { correct: "1" } : {}, aria: { label: opt.name },
          }, [opt.emoji]);
          b.addEventListener("click", () => {
            if (!opt.kind) { api.tryAgain(b); A.say("Hmm — what would HELP?"); return; }
            const heart = api.el("span", { class: "kh__heart", text: "💞", aria: { hidden: "true" } });
            b.appendChild(heart);
            setTimeout(() => heart.remove(), 1100);
            round += 1;
            if (round >= ROUNDS) api.win({ say: opt.name + " — that's so kind! You're a wonderful helper!" });
            else { api.roundWin({ say: opt.name + " — that's so kind!" }); api.nextRound(newRound, 700); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- 📅 Day Train (days of the week in rainbow order) ----
  // The week rolls in with one missing day-car. Choices SPEAK their day on the
  // correct tap, and the color rainbow keeps it solvable with sound off (the
  // missing car's color matches its choice — position + color, not reading).
  F.register({
    id: "day-train",
    icon: "📅",
    title: "Day Train",
    skill: "days of the week [M]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4;
      let round = 0, lastBlank = -1, r = null;
      const train = api.el("div", { class: "dt__train train", aria: { hidden: "true" } });
      const engine = window.JoshToys.toy("loco", () => "🚂"); // it puffs when the week is whole
      engine.el.classList.add("train__engine");
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(train, chips);

      function newRound() {
        r = L.makeDayTrain(C.DAYS, undefined, lastBlank);
        lastBlank = r.blankIdx;
        api.setPrompt("Which day is missing?", ["📅", "🚂", "🤔"], "Which day is missing? It comes after " + C.DAYS[r.blankIdx - 1].name + "!");
        api.speak();
        train.innerHTML = ""; engine.show(0); train.appendChild(engine.el);
        C.DAYS.forEach((d, i) => {
          train.appendChild(api.el("span", {
            class: "dt__car" + (i === r.blankIdx ? " dt__car--blank" : ""),
            style: i === r.blankIdx ? {} : { background: d.color },
            text: i === r.blankIdx ? "?" : d.abbr,
          }));
        });
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice dt__choice tap", type: "button",
            style: { background: ch.color },
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name },
          }, [ch.abbr]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); api.say("That's " + ch.name + ". Which one is missing?"); return; }
            const blank = train.querySelector(".dt__car--blank");
            if (blank) { blank.textContent = ch.abbr; blank.style.background = ch.color; blank.classList.remove("dt__car--blank"); blank.classList.add("pop"); }
            engine.show(1);
            api.say(ch.name + "! " + C.DAYS.map((d) => d.name).join(", ") + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know the whole week!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Team Story Time (2 players take turns ordering a story) [W] ----
  F.register({
    id: "team-story",
    icon: "📖",
    title: "Team Story Time (2 players)",
    skill: "co-op / sequencing [W]",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 2;
      let round = 0, step = 0, turn = 0;
      let friend = api.friend(); if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️", art: friend.art }];
      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const track = api.el("div", { class: "story__track" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(turnEl, track, choices);
      function newRound() {
        const r = L.makeStoryOrder(C.STORY_SEQUENCES);
        step = 0;
        api.setPrompt("Take turns! What happens first, next, last?", ["1️⃣", "2️⃣", "3️⃣"]);
        api.speak();
        coopTurn(turnEl, players[turn], " — your turn!");
        track.innerHTML = "";
        for (let i = 0; i < r.order.length; i++) track.appendChild(api.el("span", { class: "story__slot", aria: { hidden: "true" } }, [String(i + 1)]));
        choices.innerHTML = "";
        r.tiles.forEach((tile, idx) => {
          const b = api.el("button", {
            class: "choice tap", type: "button", text: tile.emoji,
            dataset: tile.rank === 0 ? { correct: "1" } : {}, aria: { label: "picture" },
          });
          b.addEventListener("click", () => {
            if (tile.rank !== step) { api.tryAgain(b); return; }
            b.disabled = true; b.classList.add("choice--used"); delete b.dataset.correct;
            track.children[step].textContent = tile.emoji;
            step += 1;
            turn = turn === 0 ? 1 : 0;
            if (step >= r.tiles.length) {
              round += 1;
              if (round >= ROUNDS) api.win({ say: "You told the whole story together!" });
              else { api.roundWin(); api.nextRound(newRound); }
            } else {
              coopTurn(turnEl, players[turn], " — your turn!");
              [...choices.children].forEach((c, i) => { if (!c.disabled && r.tiles[i].rank === step) c.dataset.correct = "1"; else if (!c.disabled) delete c.dataset.correct; });
            }
          });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Quiet Garden (a calm cause→effect toy; buds bloom with a soft note) [M] ----
  F.register({
    id: "garden",
    icon: "🌷",
    title: "Quiet Garden",
    skill: "calm / cause→effect [M]",
    start(api) {
      const A = window.JoshAudio || { tone() {}, unlock() {} };
      const NOTES = [330, 392, 440, 494, 523];
      const FLOWERS = ["🌷", "🌸", "🌼", "🌺", "🌻"]; // the pictures' own order (toys.js "blooms": a bud, then these)
      window.JoshToys.place("garden", api.stage);
      const pad = api.el("div", { class: "choices choices--3 garden" });
      api.stage.append(pad);
      api.setPrompt("Tap a bud and watch it bloom.", ["🌱", "👆", "😌"]);
      api.speak();
      pad.addEventListener("pointerdown", function warm() { if (A.unlock) A.unlock(); pad.removeEventListener("pointerdown", warm); }, { once: true });
      let bloomed = 0, won = false;
      for (let i = 0; i < 5; i++) {
        const bud = api.el("button", { class: "choice garden__bud tap", type: "button", dataset: { toy: "1" }, aria: { label: "flower bud" } });
        const pot = window.JoshToys.toy("blooms", (f) => (f ? FLOWERS[f - 1] : "🌱"));
        bud.appendChild(pot.el);
        let open = false;
        bud.addEventListener("click", () => {
          api.tickPlay();
          if (!open) {
            open = true; pot.show(i + 1); bud.classList.add("garden__bud--open");
            if (A.tone) A.tone(NOTES[i], { duration: 0.5 });
            bloomed += 1;
            if (bloomed >= 5 && !won) { won = true; api.win({ say: "What a peaceful garden." }); }
          } else { open = false; pot.show(0); bud.classList.remove("garden__bud--open"); }
        });
        pad.appendChild(bud);
      }
    },
  });

  // ================= Road to 140 — Wave 4 =================

  // ---- Team House Build (2 players — take turns placing pieces) ----
  F.register({
    id: "team-house",
    icon: "🏘️",
    title: "Team House Build (2 players)",
    skill: "co-op / build [W]",
    start(api) {
      const steps = api.C.HOUSE_STEPS || [];
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🧒" }, { name: friend.name, emoji: friend.emoji }];
      let turn = 0, step = 0;
      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      // the plot, and the house going up on it a piece at a time (toys.js "cottage")
      const pic = window.JoshToys.toy("cottage", (f) => steps.slice(0, f).map((st) => st.emoji).reverse().join(" "));
      const house = api.el("div", { class: "house__build", aria: { hidden: "true" } }, [pic.el]);
      const tray = api.el("div", { class: "choices choices--3 house__tray" });
      api.stage.append(turnEl, house, tray);
      const trayBtns = steps.map((st, i) => {
        const b = api.el("button", { class: "choice house__piece tap", type: "button", text: st.emoji, aria: { label: "build piece" } });
        b.addEventListener("click", () => {
          if (i !== step) { api.tryAgain(b); return; }
          b.disabled = true; b.classList.add("choice--used"); delete b.dataset.correct;
          api.say("We added " + st.say + "!");
          step += 1;
          pic.show(step);
          pic.el.classList.remove("house__drop"); void pic.el.offsetWidth; pic.el.classList.add("house__drop");
          if (step >= steps.length) { api.win({ say: "You built a house together! Home sweet home!" }); return; }
          turn = turn === 0 ? 1 : 0;
          update();
        });
        return b;
      });
      trayBtns.forEach((b) => tray.appendChild(b));
      function update() {
        trayBtns.forEach((b, i) => { if (i === step && !b.disabled) b.dataset.correct = "1"; else delete b.dataset.correct; });
        coopTurn(turnEl, players[turn], " — add the next piece!");
      }
      api.setPrompt("Take turns building the house!", ["🔁", "🏗️", "🏠"]);
      api.speak();
      update();
    },
  });

  // ---- Hello Around the World (greet each friend in their language) ----
  F.register({
    id: "world-hello",
    icon: "👋",
    title: "Hello Around the World",
    skill: "hello / cultures [M]",
    start(api) {
      const A = window.JoshAudio;
      const greetings = api.C.GREETINGS || [];
      let greeted = 0;
      const bubble = api.el("div", { class: "hello__bubble", aria: { live: "polite" } }, ["Tap a friend to say hello!"]);
      const grid = api.el("div", { class: "choices choices--4 hello__grid" });
      api.stage.append(bubble, grid);
      greetings.forEach((g) => {
        const spec = artOf(g.name);
        const b = api.el("button", {
          class: "choice hello__friend tap art-fill", type: "button",
          dataset: { correct: "1" }, aria: { label: "say hello to " + g.name },
          html: (window.JoshArt && window.JoshArt.friend && spec) ? window.JoshArt.friend(spec) : "🧒",
        });
        b.addEventListener("click", () => {
          b.classList.remove("hello__friend--wave"); void b.offsetWidth; b.classList.add("hello__friend--wave");
          bubble.textContent = g.name + ": " + g.word;
          if (g.lang && A && A.say) A.say(g.say, { lang: g.lang }); else api.say(g.say);
          if (b.dataset.correct) {
            delete b.dataset.correct; greeted += 1;
            if (greeted >= greetings.length) api.win({ say: "You said hello around the whole world!" });
          }
        });
        grid.appendChild(b);
      });
      api.setPrompt("Say hello to each friend!", ["👋", "🌍", "😊"]);
      api.speak();
    },
  });

  // ---- Team Pizza Party (2 players — deal the slices fairly) ----
  F.register({
    id: "team-pizza",
    icon: "🍕",
    title: "Team Pizza Party (2 players)",
    skill: "co-op / fair shares [W]",
    start(api) {
      let friend = api.friend();
      if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🧒" }, { name: friend.name, emoji: friend.emoji }];
      let turn = 0, left = 6;
      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const plates = api.el("div", { class: "pizza__plates", aria: { hidden: "true" } });
      const T = window.JoshToys, got = [0, 0];
      const plateEls = players.map((p) => {
        const pic = T.toy("plates", (f) => "🍕".repeat(f) || "🍽️");
        const spec = ((api.C.FRIENDS || []).find((f) => f.name === p.name) || {}).art;
        plates.appendChild(api.el("div", { class: "pizza__plate" }, [
          api.el("span", { class: "pizza__face art-fill", html: spec && window.JoshArt ? window.JoshArt.friend(spec) : p.emoji }), pic.el]));
        return pic;
      });
      // One pizza, cut in six: a slice is taken off the pizza itself. The board and
      // each slice are pictures of ONE camera laid over each other, and the button
      // for a slice sits on that slice.
      const pie = api.el("div", { class: "pizza__pie" });
      const layer = (k, old) => { const t = T.toy("pizza", () => old); t.show(k); t.el.classList.add("pizza__layer"); pie.appendChild(t.el); return t.el; };
      layer(0, "");
      api.stage.append(turnEl, plates, pie);
      const slices = [], cuts = [];
      for (let i = 0; i < 6; i++) cuts.push(layer(i + 1, i ? "" : "🍕"));
      for (let i = 0; i < 6; i++) {
        const b = api.el("button", { class: "pizza__slice tap", type: "button", aria: { label: "pizza slice" } });
        const a = (90 - 60 * i) * Math.PI / 180;
        b.style.left = "calc(50% + var(--r) * " + Math.cos(a).toFixed(4) + ")"; b.style.top = "calc(49% - (var(--r) - 2%) * " + Math.sin(a).toFixed(4) + ")";
        b.addEventListener("click", () => {
          if (b.disabled) return;
          b.disabled = true; delete b.dataset.correct;
          cuts[i].classList.add("pizza__layer--gone");
          got[turn] += 1; plateEls[turn].show(got[turn]);
          api.say(players[turn].name + " gets a slice!");
          left -= 1;
          if (left <= 0) { api.win({ say: "Three slices each — fair and square!" }); return; }
          turn = turn === 0 ? 1 : 0;
          update();
        });
        slices.push(b); pie.appendChild(b);
      }
      // The buttons have to keep apart, a slice does not: a finger on its tip or
      // its crust takes it too.
      pie.addEventListener("click", (e) => {
        if (e.target.closest(".pizza__slice") || !e.detail) return;
        const r = pie.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = 0.49 - (e.clientY - r.top) / r.height;
        if (Math.hypot(x, y) > 0.45) return;
        slices[(Math.round((90 - Math.atan2(y, x) * 180 / Math.PI) / 60) + 6) % 6].click();
      });
      function update() {
        slices.forEach((s) => { if (!s.disabled) s.dataset.correct = "1"; }); // any slice he likes
        coopTurn(turnEl, players[turn], " — take a slice!");
      }
      api.setPrompt("Take turns — one slice each!", ["🔁", "🍕", "😋"]);
      api.speak();
      update();
    },
  });

  // ---- Grandma's Visit (find Grandma's 3 things — a warm cross-world moment) ----
  F.register({
    id: "grandma-helper",
    icon: "👵🏻",
    title: "Grandma's Visit",
    skill: "find & help / warmth [M]",
    start(api) {
      const A = window.JoshAudio;
      const data = api.C.GRANDMA_ITEMS || { targets: [], toys: [] };
      const targets = data.targets || [], toys = data.toys || [];
      let found = 0;
      const grid = api.el("div", { class: "grandma__grid choices choices--3" });
      api.stage.append(grid);
      const cells = [];
      targets.forEach((t) => cells.push({ emoji: t.emoji, say: t.say, target: true }));
      api.shuffle(toys.slice()).slice(0, 9 - targets.length).forEach((e) => cells.push({ emoji: e, target: false }));
      api.shuffle(cells);
      cells.forEach((c) => {
        const b = api.el("button", {
          class: "choice grandma__cell tap", type: "button", text: c.emoji,
          dataset: c.target ? { correct: "1" } : {}, aria: { label: "thing" },
        });
        b.addEventListener("click", () => {
          if (!c.target) { api.tryAgain(b); return; }
          if (!b.dataset.correct) return;
          delete b.dataset.correct; b.classList.add("grandma__cell--found");
          api.say("You found " + c.say + "!");
          found += 1;
          if (found >= targets.length) {
            api.stage.appendChild(api.el("div", { class: "grandma__pop pop", aria: { hidden: "true" } }, [api.el("span", { class: "grandma__face", html: window.JoshArt && window.JoshArt.family ? window.JoshArt.family("Grandma", "👵🏻") : "👵🏻" })]));
            try { if (A && A.say) A.say("谢谢", { lang: "zh-CN" }); } catch (e) { /* ignore */ }
            api.win({ say: "Thank you, Josh!" });
          }
        });
        grid.appendChild(b);
      });
      api.setPrompt("Help Grandma find her things!", ["🀄", "🏮", "🍵"]);
      api.speak();
    },
  });

  // ================= Road to 180 — Set 2, Wave 5 =================
  // ---- Month Train (Day Train's big sibling — the months in order) ----
  F.register({
    id: "month-train",
    icon: "🚂",
    title: "Month Train",
    skill: "months of the year [M]",
    start(api) {
      const L = window.JoshLogic;
      const MONTHS = api.C.MONTHS || [];
      const ROUNDS = 4;
      let round = 0, lastStart = -1, r = null;
      const train = api.el("div", { class: "dt__train mt__train train", aria: { hidden: "true" } });
      const engine = window.JoshToys.toy("loco", () => "🚂");
      engine.el.classList.add("train__engine");
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(train, chips);
      function car(m) { return '<span class="mt__ico">' + m.icon + '</span><span class="mt__abbr">' + m.abbr + "</span>"; }
      function newRound() {
        r = L.makeOrderTrain(MONTHS, undefined, { window: 4, lastStart });
        lastStart = r.start;
        api.setPrompt("Which month is missing?", ["📅", "🚂", "🤔"]);
        api.speak();
        train.innerHTML = ""; engine.show(0); train.appendChild(engine.el);
        r.items.forEach((m, i) => {
          const blank = i === r.blankIdx;
          train.appendChild(api.el("span", {
            class: "dt__car mt__car" + (blank ? " dt__car--blank" : ""),
            style: blank ? {} : { background: m.tint },
            html: blank ? "?" : car(m),
          }));
        });
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const m = ch.value;
          const b = api.el("button", {
            class: "choice dt__choice mt__choice tap", type: "button", style: { background: m.tint },
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: m.name }, html: car(m),
          });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); api.say("That's " + m.name + "."); return; }
            const blank = train.querySelector(".dt__car--blank");
            if (blank) { blank.innerHTML = car(m); blank.style.background = m.tint; blank.classList.remove("dt__car--blank"); blank.classList.add("pop"); }
            engine.show(1);
            api.say(m.name + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know the months of the year!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Set the Table (mechanic A: pick-and-place) ----
  // NORMATIVE mechanic-A wiring (every future pick-and-place game copies this):
  // exactly ONE data-correct at a time — held=null flags every un-placed pick;
  // once an item is held, the flag MOVES to its matching (still-empty) slot.
  // A held item can be re-tapped to put it down. Wrong slot = gentle bump.
  F.register({
    id: "set-table",
    icon: "🍽️",
    title: "Set the Table",
    skill: "practical life [M]",
    start(api) {
      const A = window.JoshAudio;
      const ALL = api.C.TABLE_ITEMS || [];
      const ROUNDS = 2;
      let round = 0;
      // a real place at a real table: the mat, and where each thing goes on it
      const T = window.JoshToys;
      const PLACE = { "the plate": "plate", "the cup": "cup", "the fork": "fork", "the spoon": "spoon", "the napkin": "napkin" };
      const mat = T.toy("table", () => "");
      const spots = api.el("div", { class: "table__spots" });
      const outlines = api.el("div", { class: "table__outlines" }, [mat.el, spots]);
      const tray = api.el("div", { class: "choices choices--3 table__tray" });
      api.stage.append(outlines, tray);

      function newRound() {
        const items = ALL.slice(0, round === 0 ? 3 : 5);
        let held = null, placed = 0;
        const slotByName = {};
        spots.innerHTML = ""; tray.innerHTML = "";
        const pics = {};
        const thing = (it, f) => { const t = T.toy("setting", () => it.emoji); t.show(ALL.indexOf(it) + f); return t; }; // the thing, or (5 on) its place on the mat
        items.forEach((it) => {
          const pic = pics[it.name] = thing(it, 5);
          const slot = api.el("div", { class: "table__slot table__slot--" + PLACE[it.name], dataset: { name: it.name, empty: "1" }, aria: { hidden: "true" } }, [pic.el]);
          spots.appendChild(slot); slotByName[it.name] = slot;
        });
        const trayBtns = api.shuffle(items.slice()).map((it) => {
          const b = api.el("button", { class: "choice table__item table__item--" + PLACE[it.name] + " tap", type: "button", dataset: { name: it.name }, aria: { label: it.name } }, [thing(it, 0).el]);
          b.addEventListener("click", () => {
            if (b.dataset.placed) return;
            if (held === b) return; // a double-tap keeps holding — never toggles the pick away (hammer-tap safe)
            if (held) held.classList.remove("held");
            held = b; b.classList.add("held"); reflag();
          });
          tray.appendChild(b); return b;
        });
        function reflag() {
          trayBtns.forEach((t) => delete t.dataset.correct);
          Object.values(slotByName).forEach((s) => delete s.dataset.correct);
          outlines.classList.toggle("table__outlines--go", !!held);
          if (held) { const s = slotByName[held.dataset.name]; if (s && s.dataset.empty) s.dataset.correct = "1"; }
          else trayBtns.forEach((t) => { if (!t.dataset.placed) t.dataset.correct = "1"; });
        }
        Object.values(slotByName).forEach((slot) => {
          slot.addEventListener("click", () => {
            if (!held) return;
            if (slot.dataset.name === held.dataset.name && slot.dataset.empty) {
              slot.classList.add("table__slot--set"); delete slot.dataset.empty;
              pics[slot.dataset.name].show(ALL.findIndex((x) => x.name === slot.dataset.name));
              held.dataset.placed = "1"; held.classList.remove("held"); held.classList.add("choice--used"); held.disabled = true;
              held = null; placed += 1;
              try { if (A && A.tone && A.isMuted && !A.isMuted()) A.tone(660, { duration: 0.1 }); } catch (e) { /* ignore */ }
              api.say("There!");
              if (placed >= items.length) {
                round += 1;
                if (round >= ROUNDS) api.win({ say: "Dinner is ready! You set the whole table!" }); else { api.roundWin(); api.nextRound(newRound); }
              } else reflag();
            } else api.tryAgain(slot);
          });
        });
        api.setPrompt("Tap a thing, then its place!", ["🍽️", "👆", "😊"], "Set the table! Tap a thing, then tap its place.");
        api.speak();
        reflag();
      }
      newRound();
    },
  });

  // ================= Road to 180 — Set 2, Wave 7 =================
  // ---- What Goes First? (practical-life sequencing — physically-forced orders) ----
  F.register({
    id: "dress-order", icon: "🧦", title: "What Goes First?", skill: "getting-dressed order [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, asked = [];
      const friendEl = api.el("div", { class: "dress__friend art-fill", aria: { hidden: "true" } });
      const two = api.el("div", { class: "choices choices--2" });
      api.stage.append(friendEl, two);
      const spec = (api.friend() || {}).art;
      friendEl.innerHTML = (spec && window.JoshArt && window.JoshArt.friend) ? window.JoshArt.friend(spec) : "🧑";
      function newRound() {
        const r = L.makeDressOrder(api.C.DRESS_ORDER_PAIRS, undefined, asked); asked.push(r.idx);
        api.setPrompt("Which one goes on FIRST?", ["🧦", "1️⃣", "👉"]);
        api.speak();
        two.innerHTML = "";
        r.items.forEach((it, i) => {
          const b = api.el("button", {
            class: "choice dress__item tap", type: "button", text: it.emoji,
            dataset: i === r.firstIdx ? { correct: "1" } : {}, aria: { label: it.name },
          });
          b.addEventListener("click", () => {
            if (i !== r.firstIdx) { api.tryAgain(b); api.say("The " + r.pair.first.name + " goes on first!"); return; }
            b.classList.add("dress__item--on");
            api.say(r.pair.first.name + " first, then " + r.pair.second.name + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know how to get dressed!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          two.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ================= Road to 180 — Set 2, Wave 8 (co-op finale + SEL) =========
  // ---- Team Puzzle (2 players — alternate placing pieces, mechanic A) ----
  // A 2×2 picture jigsaw. Players alternate picking a tray piece (held) and
  // dropping it on its matching board slot (pick-and-place per mechanic A).
  F.register({
    id: "team-puzzle", icon: "🧩", title: "Team Puzzle (2 players)", skill: "co-op / puzzle [M]",
    start(api) {
      // A simple 4-quadrant scene (sky, tree, house, dog) — the jigsaw feel with
      // self-naming pieces so a non-reader always knows where each goes.
      const QUADS = [
        { key: "0", emoji: "🌤️" }, { key: "1", emoji: "🌳" },
        { key: "2", emoji: "🏠" }, { key: "3", emoji: "🐶" },
      ];
      let friend = api.friend(); if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️", art: friend.art }];
      let turn = 0, held = null, placed = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const board = api.el("div", { class: "tp__board", aria: { hidden: "true" } });
      const tray = api.el("div", { class: "choices choices--4 tp__tray" });
      api.stage.append(turnEl, board, tray);

      const slotByKey = {};
      QUADS.forEach((q) => {
        const slot = api.el("div", { class: "tp__slot", dataset: { key: q.key, empty: "1" }, aria: { hidden: "true" } }, [q.emoji]);
        board.appendChild(slot); slotByKey[q.key] = slot;
        slot.addEventListener("click", () => {
          if (!held) return;
          if (slot.dataset.key === held.dataset.key && slot.dataset.empty) {
            slot.classList.add("tp__slot--set", "pop"); slot.textContent = held.dataset.emoji; delete slot.dataset.empty;
            held.dataset.placed = "1"; held.classList.add("choice--used"); held.classList.remove("held"); held.disabled = true;
            held = null; placed += 1;
            api.say("There!");
            if (placed >= QUADS.length) {
              board.classList.add("tp__board--done");
              api.win({ say: "You finished the puzzle together! It's alive!" });
              return;
            }
            turn = turn === 0 ? 1 : 0;
            reflag();
          } else api.tryAgain(slot);
        });
      });
      const trayBtns = api.shuffle(QUADS.slice()).map((q) => {
        const b = api.el("button", { class: "choice tp__piece tap", type: "button", dataset: { key: q.key, emoji: q.emoji }, aria: { label: "puzzle piece" }, text: q.emoji });
        b.addEventListener("click", () => {
          if (b.dataset.placed) return;
          if (held === b) return; // a double-tap keeps holding — never toggles the pick away (hammer-tap safe)
          if (held) held.classList.remove("held");
          held = b; b.classList.add("held"); reflag();
        });
        tray.appendChild(b); return b;
      });
      function reflag() {
        trayBtns.forEach((t) => delete t.dataset.correct);
        Object.values(slotByKey).forEach((s) => delete s.dataset.correct);
        if (held) { const s = slotByKey[held.dataset.key]; if (s && s.dataset.empty) s.dataset.correct = "1"; }
        else trayBtns.forEach((t) => { if (!t.dataset.placed) t.dataset.correct = "1"; });
        coopTurn(turnEl, players[turn], " — place a piece!");
      }
      api.setPrompt("Take turns! Tap a piece, then where it goes.", ["🧩", "🔁", "😊"]);
      api.speak();
      reflag();
    },
  });

  // ---- Team Song (2 players — tap the notes in order to play a tune) ----
  // A 5-note path (Twinkle's opening) demos itself, then players alternate
  // tapping the NEXT note. Each tap sounds its pitch; finishing plays it back.
  F.register({
    id: "team-song", icon: "🎶", title: "Team Song (2 players)", skill: "co-op / music [W]",
    start(api) {
      const A = window.JoshAudio || { tone() {}, unlock() {} };
      const NOTES = api.C.TEAM_SONG || [];
      const BELL = { C: 0, G: 3, A: 4 }; // low notes are big bells, as on the Music Pad
      let friend = api.friend(); if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️", art: friend.art }];
      let turn = 0, step = 0;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      const staff = api.el("div", { class: "choices choices--3 song__staff" });
      api.stage.append(turnEl, staff);
      staff.addEventListener("pointerdown", function warm() { if (A.unlock) A.unlock(); staff.removeEventListener("pointerdown", warm); }, { once: true });

      const pads = NOTES.map((note, i) => {
        const bell = window.JoshToys.toy("bells", () => "🔔"); bell.show(BELL[note.name] * 2);
        const b = api.el("button", {
          class: "song__note tap", type: "button", aria: { label: "note " + (i + 1) },
        }, [bell.el, api.el("span", { class: "song__num" }, [String(i + 1)])]);
        b.addEventListener("click", () => {
          if (i !== step) { api.tryAgain(b); return; }
          try { if (A.tone) A.tone(note.freq, { duration: 0.4 }); } catch (e) { /* ignore */ }
          b.classList.remove("song__note--play"); void b.offsetWidth; b.classList.add("song__note--play");
          bell.play([BELL[note.name] * 2 + 1, BELL[note.name] * 2], 420);
          delete b.dataset.correct;
          step += 1;
          if (step >= NOTES.length) {
            // play the whole tune back — staggered so the notes sound in sequence
            NOTES.forEach((n, k) => { setTimeout(() => { api.tone(n.freq, { duration: 0.3 }); pads[k].__ring(); }, 500 + k * 340); });
            api.win({ after: 500 + NOTES.length * 340, say: "You played the whole song together! Twinkle twinkle!" });
            return;
          }
          turn = turn === 0 ? 1 : 0;
          flag();
        });
        b.__ring = () => bell.play([BELL[note.name] * 2 + 1, BELL[note.name] * 2], 300);
        staff.appendChild(b); return b;
      });
      function flag() {
        pads.forEach((b, i) => { if (i === step) b.dataset.correct = "1"; else delete b.dataset.correct; });
        coopTurn(turnEl, players[turn], " — play the next note!");
      }
      api.setPrompt("Take turns! Play the notes in order.", ["🎶", "🔁", "🎹"]);
      api.speak();
      flag();
    },
  });

  // ---- Team Balance (2 players — add blocks until the scale is level) ----
  // The left pan holds n blocks; players alternate adding to the right pan one
  // at a time. It BALANCES exactly at n (overshoot impossible — the flag clears
  // on the completing tap, the piggy-bank law). ROUNDS=3.
  F.register({
    id: "team-balance", icon: "⚖️", title: "Team Balance (2 players)", skill: "co-op / equal [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 3;
      let friend = api.friend(); if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️" }, { name: friend.name, emoji: "🕸️", art: friend.art }];
      let round = 0, turn = 0, n = 0, right = 0, last = -1;

      const turnEl = api.el("div", { class: "coop__turn", aria: { live: "polite" } });
      // The post, the beam and the two pans are pictures of their own (toys.js
      // "scale"): the beam tips, and each pan hangs level from its end of it.
      const T = window.JoshToys;
      const piece = (k, cls, old) => { const t = T.toy("scale", () => old || ""); t.show(k); t.el.classList.add(cls); return t.el; };
      const pan = (side) => api.el("div", { class: "bal__pan bal__pan--" + side }, [piece(2, "bal__dish", "🥣"), api.el("div", { class: "bal__load" })]);
      const leftPan = pan("l"), rightPan = pan("r");
      const beam = piece(1, "bal__beam", "⚖️");
      const scale = api.el("div", { class: "bal__scale", aria: { hidden: "true" } }, [piece(0, "bal__post"), beam, leftPan, rightPan]);
      const block = () => { const b = piece(3, "bal__cube", "🟦"); return api.el("span", { class: "bal__block" }, [b]); };
      const addBtn = api.el("button", { class: "coop__btn tap bal__add", type: "button", aria: { label: "add a block" } }, ["➕ Add a block"]);
      api.stage.append(turnEl, scale, addBtn);

      function tilt() {
        // negative = left-heavy (right needs more); 0 = balanced
        const diff = right - n;
        // 5° a block, never past 18°: at 6° a block a 5-block side tipped the
        // beam 30° and its raised end rose into the turn label above it
        const deg = Math.max(-18, Math.min(18, diff * 5)), a = deg * Math.PI / 180;
        beam.style.transform = "rotate(" + deg + "deg)";
        // a pan hangs from the end of the beam: 30.8% of the picture's width from its middle
        [[leftPan, -1], [rightPan, 1]].forEach(([p, s]) => { p.style.transform = "translate(" + (30.8 * s * (Math.cos(a) - 1)) + "%, " + (30.8 * s * Math.sin(a) / 0.714) + "%)"; });
        scale.classList.toggle("bal__scale--level", diff === 0);
      }
      function newRound() {
        const r = L.makeBalance(undefined, last); n = r.n; last = n; right = 0;
        const load = [leftPan, rightPan].map((p) => p.querySelector(".bal__load"));
        load.forEach((l) => { l.innerHTML = ""; });
        for (let i = 0; i < n; i++) load[0].appendChild(block());
        api.setPrompt("Take turns! Add blocks until the scale is even.", ["⚖️", "🔁", "🟦"], "The left side has " + n + ". Make them match!");
        api.speak();
        addBtn.dataset.correct = "1";
        tilt();
        coopTurn(turnEl, players[turn], " — add a block!");
      }
      addBtn.addEventListener("click", () => {
        if (right >= n) return;
        right += 1;
        const add = block(); add.classList.add("pop"); rightPan.querySelector(".bal__load").appendChild(add);
        api.say(String(right));
        tilt();
        if (right >= n) {
          delete addBtn.dataset.correct;
          api.say(n + " and " + n + " — balanced!");
          round += 1;
          if (round >= ROUNDS) { api.win({ say: "You balanced the scale together! Even and fair!" }); return; }
          api.roundWin();
          turn = turn === 0 ? 1 : 0;
          api.nextRound(newRound, 700);
          return;
        }
        turn = turn === 0 ? 1 : 0;
        coopTurn(turnEl, players[turn], " — add a block!");
      });
      newRound();
    },
  });

  // ---- Copy Me! (2 players — leader lights a pad, follower copies, roles swap) ----
  // One-item echo (mechanic D): the game auto-shows a pad, the follower taps the
  // SAME one. Roles swap each round — pure turn ritual, zero memory strain.
  F.register({
    id: "team-copy", icon: "🪞", title: "Copy Me! (2 players)", skill: "co-op / leader-follower [W]",
    start(api) {
      const PADS = api.C.COPY_PADS || [];
      const ROUNDS = 4;
      let friend = api.friend(); if (friend.name === "Josh") friend = api.friend();
      const players = [{ name: "Josh", emoji: "🕷️", art: (FRIENDS.find((f) => f.name === "Josh") || {}).art }, { name: friend.name, emoji: "🕸️", art: friend.art }];
      let round = 0, leader = 0, target = -1, lastTarget = -1;

      // both players are on the page the whole time; what changes is their job
      const who = api.el("div", { class: "copy__who", role: "img" });
      const jobs = players.map((p) => { const j = api.el("span", { class: "copy__job" }); who.append(api.el("span", { class: "copy__face", aria: { hidden: "true" } }, [coopFace(p), j])); return j; });
      const padRow = api.el("div", { class: "choices choices--3 copy__pads" });
      api.stage.append(who, padRow);

      const pads = PADS.map((p, i) => {
        const light = window.JoshToys.toy("lamp", () => ""); light.show(5 + i);
        const b = api.el("button", { class: "copy__pad tap", type: "button", aria: { label: p.name } }, [light.el]);
        b.__light = (on) => { b.classList.toggle("copy__pad--lit", on); light.show(on ? 2 + i : 5 + i); };
        b.addEventListener("click", () => {
          if (i !== target) { api.tryAgain(b); return; }
          light.play([5 + i, 2 + i, 5 + i], 180); b.classList.remove("copy__pad--lit");
          delete b.dataset.correct;
          api.say(PADS[i].name + "!");
          round += 1;
          if (round >= ROUNDS) { api.win({ say: "Great copying, team! You did it together!" }); return; }
          leader = leader === 0 ? 1 : 0;
          api.nextRound(newRound, 800);
        });
        padRow.appendChild(b); return b;
      });
      function newRound() {
        target = api.randInt(0, PADS.length - 1);
        if (target === lastTarget) target = (target + 1) % PADS.length;
        lastTarget = target;
        const follower = leader === 0 ? 1 : 0;
        pads.forEach((b, i) => {
          b.__light(i === target);
          if (i === target) b.dataset.correct = "1"; else delete b.dataset.correct;
        });
        jobs.forEach((j, i) => { j.textContent = i === leader ? "💡" : "👆"; j.parentElement.classList.toggle("copy__face--go", i === follower); });
        who.setAttribute("aria-label", players[leader].name + " shows, " + players[follower].name + " copies");
        api.setPrompt(players[leader].name + " shows, " + players[follower].name + " copies!", ["🪞", "👀", "👆"], players[leader].name + " shows, " + players[follower].name + " copies!" + " " + (PADS[target].name));
        api.speak();
      }
      newRound();
    },
  });

  // ---- The Worry Box (SEL — tuck each worry-cloud safely away) ----
  // A calm ritual toy: tap a worry-cloud and it floats into the box. Names the
  // move ("It can wait there."). All 4 tucked → a long exhale + win, then new
  // clouds drift in for endless practice. Pairs with Breathing Star.
  F.register({
    id: "worry-box", icon: "📦", title: "The Worry Box", skill: "calm / SEL [W]",
    start(api) {
      const A = window.JoshAudio || { tone() {}, unlock() {} };
      const NEED = 4;
      let tucked = 0, won = false;
      // open, a little fuller each time, and shut with a heart once they are all in
      const pic = window.JoshToys.toy("worrybox", () => "📦");
      const box = api.el("div", { class: "worry__box", aria: { hidden: "true" } }, [pic.el]);
      const clouds = api.el("div", { class: "choices choices--2 worry__clouds" });
      api.stage.append(box, clouds);
      clouds.addEventListener("pointerdown", function warm() { if (A.unlock) A.unlock(); clouds.removeEventListener("pointerdown", warm); }, { once: true });

      function spawn() {
        clouds.innerHTML = ""; tucked = 0; pic.show(0);
        for (let i = 0; i < NEED; i++) {
          const b = api.el("button", { class: "choice worry__cloud tap", type: "button", dataset: { toy: "1" }, aria: { label: "worry cloud" } });
          const cloud = window.JoshToys.toy("worries", () => "☁️");
          cloud.show(i); b.appendChild(cloud.el);
          b.addEventListener("click", () => {
            if (b.dataset.tucked) return;
            // Consume the cloud: drop data-toy so the every-game harness (which taps
            // the FIRST [data-toy]) moves on to a still-live cloud instead of a
            // disabled one — the "webbed baddie is consumed" pattern.
            b.dataset.tucked = "1"; delete b.dataset.toy; b.classList.add("worry__cloud--gone"); b.disabled = true;
            api.tickPlay();
            try { if (A.tone) A.tone(300, { duration: 0.35, type: "sine" }); } catch (e) { /* ignore */ }
            box.classList.remove("worry__box--tip"); void box.offsetWidth; box.classList.add("worry__box--tip");
            api.say("Put the worry in the box. It can wait there.");
            tucked += 1;
            if (tucked < NEED) pic.show(tucked); else pic.play([4, 5], 420); // the last one in, and the lid goes down
            if (tucked >= NEED) {
              if (!won) { won = true; api.win({ say: "All packed away. Breathe out. You're safe and calm." }); }
              setTimeout(() => { if (clouds.isConnected) spawn(); }, 900);
            }
          });
          clouds.appendChild(b);
        }
      }
      api.setPrompt("Tap a worry and tuck it in the box.", ["☁️", "📦", "😌"]);
      api.speak();
      spawn();
    },
  });

  // ---- Thank-You Hearts (SEL — send a heart to anyone who helped) ----
  // Gratitude has NO wrong answer: every card is valid (a toy). Each tap sends a
  // heart that lands on that person. Win at 4 hearts, then keep giving. Grandma
  // 👵🏻 is a warm cross-world cameo.
  F.register({
    id: "thank-you", icon: "💌", title: "Thank-You Hearts", skill: "gratitude / SEL [M/W]",
    start(api) {
      const NEED = 4;
      const cards = [];
      FRIENDS.forEach((f) => cards.push({ name: f.name, art: f.art }));
      (api.C.THANKYOU_EXTRA || []).slice(0, 1).forEach((e) => cards.push({ name: e.name, emoji: e.emoji }));
      let given = 0, won = false;
      const grid = api.el("div", { class: "choices choices--3 thanks__grid" });
      api.stage.append(grid);
      cards.forEach((c) => {
        const b = api.el("button", {
          class: "choice thanks__card tap art-fill", type: "button", dataset: { toy: "1" }, aria: { label: "thank " + c.name },
          html: (c.art && window.JoshArt && window.JoshArt.friend) ? window.JoshArt.friend(c.art) : window.JoshArt && window.JoshArt.family ? window.JoshArt.family(c.name, c.emoji || "🧑") : (c.emoji || "🧑"),
        });
        b.addEventListener("click", () => {
          api.tickPlay();
          const heart = api.el("span", { class: "thanks__heart", aria: { hidden: "true" }, text: "💗" });
          b.appendChild(heart);
          setTimeout(() => heart.remove(), 1100);
          b.classList.remove("thanks__card--glow"); void b.offsetWidth; b.classList.add("thanks__card--glow");
          api.say("Thank you, " + c.name + "!");
          given += 1;
          if (given >= NEED && !won) { won = true; api.win({ say: "So many thank-yous — that feels good!" }); }
        });
        grid.appendChild(b);
      });
      api.setPrompt("Who helped you? Send a thank-you heart!", ["💌", "💗", "😊"]);
      api.speak();
    },
  });

  // ================= Road to 200 — Set 3, Wave 9 =================
  // ---- Tidy Up Time (practical life — put each toy in its bin, mechanic A) ----
  // Normative mechanic-A wiring (set-table's machinery): exactly ONE data-correct
  // at a time. held=null flags every un-placed toy; once held, the flag MOVES to
  // its matching (still-empty) bin. Each toy has ONE home bin (1:1, truth-tested).
  F.register({
    id: "tidy-up", icon: "🧺", title: "Tidy Up Time", skill: "practical life / sorting [M/W]",
    start(api) {
      const A = window.JoshAudio;
      const SETS = api.C.TIDY_SETS || [];
      const HOMES = ["box", "shelf", "art", "laundry"]; // as they come on the "homes" sheet: empty, then with the thing put away
      let round = 0;
      const binsRow = api.el("div", { class: "choices choices--4 tidy__bins" });
      const toysRow = api.el("div", { class: "choices choices--4 tidy__toys" });
      api.stage.append(binsRow, toysRow);
      function newRound() {
        const set = SETS[round % SETS.length];
        let held = null, placed = 0;
        const binByHome = {};
        binsRow.innerHTML = ""; toysRow.innerHTML = "";
        set.bins.forEach((bin) => {
          const pic = window.JoshToys.toy("homes", () => bin.emoji), at = HOMES.indexOf(bin.home) * 2;
          pic.show(at);
          const el = api.el("button", { class: "choice tidy__bin tap", type: "button", dataset: { home: bin.home, empty: "1", put: bin.put }, aria: { label: bin.label } }, [
            api.el("span", { class: "tidy__binIcon", aria: { hidden: "true" } }, [pic.el]),
            api.el("span", { class: "tidy__binLabel", text: bin.label }),
          ]);
          binsRow.appendChild(el); binByHome[bin.home] = el;
          el.addEventListener("click", () => {
            if (!held) return;
            if (el.dataset.home === held.dataset.home && el.dataset.empty) {
              el.classList.add("tidy__bin--filled", "pop"); delete el.dataset.empty; pic.show(at + 1);
              held.dataset.placed = "1"; held.classList.remove("held"); held.classList.add("choice--used"); held.disabled = true;
              const goneName = held.dataset.name; held = null; placed += 1;
              try { if (A && A.tone && A.isMuted && !A.isMuted()) A.tone(660, { duration: 0.1 }); } catch (e) { /* ignore */ }
              api.say("The " + goneName + " goes " + el.dataset.put + "!");
              if (placed >= set.items.length) {
                round += 1;
                if (round >= SETS.length) api.win({ say: "All tidy! Great cleaning up!" }); else { api.roundWin(); api.nextRound(newRound); }
              } else reflag();
            } else api.tryAgain(el);
          });
        });
        const toyBtns = api.shuffle(set.items.slice()).map((it) => {
          const b = api.el("button", { class: "choice tidy__toy tap", type: "button", dataset: { home: it.home, name: it.name }, aria: { label: it.name }, text: it.emoji });
          b.addEventListener("click", () => {
            if (b.dataset.placed) return;
            if (held === b) return; // a double-tap keeps holding — never toggles the pick away (hammer-tap safe)
            if (held) held.classList.remove("held");
            held = b; b.classList.add("held"); reflag();
            // Speak the destination so a non-reader never has to read a bin label.
            const dest = binByHome[it.home]; if (dest) api.say("The " + it.name + " goes " + dest.dataset.put + "!");
          });
          toysRow.appendChild(b); return b;
        });
        function reflag() {
          toyBtns.forEach((t) => delete t.dataset.correct);
          Object.values(binByHome).forEach((s) => delete s.dataset.correct);
          if (held) { const s = binByHome[held.dataset.home]; if (s && s.dataset.empty) s.dataset.correct = "1"; }
          else toyBtns.forEach((t) => { if (!t.dataset.placed) t.dataset.correct = "1"; });
        }
        api.setPrompt("Tidy up — tap a toy, then where it goes!", ["🧺", "👆", "✨"]);
        api.speak();
        reflag();
      }
      newRound();
    },
  });

  // ---- 🎲 Story Dice: roll WHO, WHERE and an UH-OH, then tell the story ----
  // His own story, out loud — every story is right, so it is a TOY: three
  // stories earn the sticker and he can keep rolling. ROLL is always a toy (a
  // second tap just rolls again — a story he does not like is re-rolled), and
  // THE END becomes one only once there is a story to end. The won board closes
  // everything that is not a toy at the moment it is tapped, so a Roll that
  // lost its flag after rolling could re-roll only once after the win. The end
  // comes FIRST in the DOM (Roll stays on the left by CSS `order`) because the
  // every-game harness taps the first [data-toy]: before a roll that is Roll,
  // after one it is The end. With the sound off the three pictures ARE the prompt.
  F.register({
    id: "story-dice",
    icon: "🎲",
    title: "Story Dice",
    skill: "storytelling / speaking [W]",
    start(api) {
      const D = api.C.STORY_DICE || { who: [], where: [], uhoh: [] };
      const KINDS = [["who", "who"], ["where", "where"], ["uhoh", "uh-oh"]];
      const dice = {};
      const row = api.el("div", { class: "sdice", aria: { hidden: "true" } });
      KINDS.forEach(([k, label]) => {
        const face = api.el("span", { class: "sdice__face art-fill" }, ["❓"]);
        const cube = window.JoshToys.toy("die", () => ""); // a red one, a blue one, a yellow one, each with an empty front
        cube.show(KINDS.findIndex((q) => q[0] === k));
        const box = api.el("span", { class: "sdice__box" }, [cube.el, face]);
        const die = api.el("div", { class: "sdice__die" }, [box, api.el("span", { class: "sdice__label", text: label })]);
        dice[k] = { die, face, last: -1, pick: null };
        row.appendChild(die);
      });
      const roll = api.el("button", { class: "btn-big sdice__roll", type: "button", dataset: { toy: "1" }, aria: { label: "Roll the dice" } }, ["🎲 Roll!"]);
      const end = api.el("button", { class: "btn-big sdice__end", type: "button", aria: { label: "The end" } }, ["🎉 The end!"]);
      // Until there is a story, The end only asks for a roll — so it LOOKS
      // asleep (aria-disabled, not disabled: a tap still answers "Roll first").
      const wake = (on) => { end.setAttribute("aria-disabled", on ? "false" : "true"); end.classList.toggle("sdice__end--off", !on); };
      wake(false);
      const btns = api.el("div", { class: "sdice__btns" }, [end, roll]);
      api.stage.append(row, btns);
      let rolled = false, stories = 0, won = false;
      const draw = (f) => {
        if (f.friend) {
          const spec = artOf(f.friend);
          return (window.JoshArt && window.JoshArt.friend && spec) ? window.JoshArt.friend(spec) : "🧒";
        }
        return f.e;
      };
      api.setPrompt("Roll the dice, then tell the story!", ["🎲", "🗣️", "🎉"]);
      api.speak();
      roll.addEventListener("click", () => {
        api.tickPlay();
        const pick = {};
        KINDS.forEach(([k]) => {
          const list = D[k] || [];
          let i = api.randInt(0, list.length - 1);
          if (list.length > 1 && i === dice[k].last) i = (i + 1) % list.length;
          dice[k].last = i; pick[k] = list[i];
          dice[k].face.innerHTML = draw(list[i]);
          dice[k].die.classList.remove("sdice__die--roll"); void dice[k].die.offsetWidth; dice[k].die.classList.add("sdice__die--roll");
        });
        rolled = true;
        end.dataset.toy = "1"; wake(true);
        const story = "Once upon a time, " + pick.who.say + " was " + pick.where.say + ". " + pick.uhoh.say + " What happens next?";
        api.setPrompt("Tell the story — then tap The end!", [pick.who.e || "🧒", pick.where.e, pick.uhoh.e], story);
        api.speak();
      });
      end.addEventListener("click", () => {
        if (!rolled) { api.say("Roll the dice first!"); return; }
        api.tickPlay();
        rolled = false; stories += 1;
        delete end.dataset.toy; wake(false);
        dice.who.die.classList.remove("pop"); void dice.who.die.offsetWidth; dice.who.die.classList.add("pop");
        api.setPrompt("Roll again for a new story!", ["🎲", "🗣️", "🎉"]);
        if (!won && stories >= 3) { won = true; api.win({ say: "Three stories! You're a real storyteller!" }); }
        else api.roundWin({ say: "The end! What a great story!" });
      });
    },
  });
})();
