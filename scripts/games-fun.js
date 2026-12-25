// Pure-delight cause->effect games. Big, forgiving, no reading. Some are toys
// (no win), some are gentle "do it N times" wins. Test contract kept.
(function () {
  const F = window.JoshFramework;
  const A = window.JoshAudio;
  const C = window.JoshContent || {};
  if (!F) return;

  // ---- Pop the Bubbles (pop them all) ----
  F.register({
    id: "bubbles",
    icon: "🔵",
    title: "Pop the Bubbles",
    skill: "cause→effect / counting",
    start(api) {
      const N = api.randInt(6, 10);
      let popped = 0;
      const field = api.el("div", { class: "bub__field" });
      api.stage.append(field);
      window.JoshToys.place("garden", api.stage);
      api.setPrompt("Pop all the bubbles!", ["👆", "🔵", "🎉"]);
      api.speak();
      for (let i = 0; i < N; i++) {
        const b = api.el("button", { class: "bub tap", type: "button", dataset: { correct: "1" }, aria: { label: "bubble" } });
        const pic = window.JoshToys.toy("bubble", (f) => (f ? "✨" : "🔵"));
        b.appendChild(pic.el);
        b.style.setProperty("--drift", (i % 5) * -0.7 + "s"); // each one bobs on its own
        b.addEventListener("click", () => {
          if (b.dataset.done) return;
          b.dataset.done = "1"; delete b.dataset.correct;
          b.classList.add("bub--pop"); pic.show(1);
          popped += 1;
          api.say(String(popped));
          if (popped === N) api.win({ say: "You popped them all!" });
        });
        field.appendChild(b);
      }
    },
  });

  // ---- Peekaboo (tap a door, a friend pops out) ----
  F.register({
    id: "peekaboo",
    icon: "🙈",
    title: "Peekaboo!",
    skill: "cause→effect / object permanence",
    start(api) {
      const ART = window.JoshArt;
      const grid = api.el("div", { class: "peek__grid" });
      api.stage.append(grid);
      api.setPrompt("Tap a door — who is hiding?", ["👆", "🚪", "🐰"]);
      api.speak();
      // Behind the doors: Josh & his friends, the heroes, and some animals — so
      // "who is hiding?" is often someone he knows.
      const reveals = [];
      (C.FRIENDS || []).forEach((f) => reveals.push({ art: (ART && ART.friend && f.art) ? ART.friend(f.art) : null, emoji: f.emoji, name: f.name }));
      (C.HEROES || []).forEach((h) => reveals.push({ art: (ART && ART.hero) ? ART.hero(h.color) : null, emoji: h.emoji, name: h.name }));
      (C.ANIMALS || [{ emoji: "🐰", name: "Bunny" }]).forEach((a) => reveals.push({ art: null, emoji: a.emoji, name: a.name }));
      const pool = api.shuffle(reveals);
      // Endless toy, but collectible: after a handful of peekaboos Josh earns this
      // game's sticker ONCE (api.win), then keeps playing. Every tile fillable.
      let opens = 0, won = false;
      for (let i = 0; i < 6; i++) {
        const who = pool[i % pool.length];
        let open = false;
        const cell = api.el("button", { class: "peek tap", type: "button", dataset: { toy: "1" }, aria: { label: "a door" } });
        const door = window.JoshToys.toy("door", (f) => (f % 2 ? "" : "🚪")); // six colors, each shut and open
        door.show(i * 2);
        const inside = api.el("span", { class: "peek__who art-fill", aria: { hidden: "true" } });
        cell.append(door.el, inside);
        cell.addEventListener("click", () => {
          open = !open;
          door.show(i * 2 + (open ? 1 : 0));
          inside.innerHTML = "";
          cell.setAttribute("aria-label", open ? who.name : "a door");
          if (open) {
            if (who.art) inside.innerHTML = who.art; else inside.textContent = who.emoji;
            cell.classList.add("peek--open");
            api.tickPlay();
            opens += 1;
            // A few peekaboos (not a timer) earns the sticker — kept low for short bursts.
            if (opens === 4 && !won) { won = true; api.win({ say: "Peekaboo! You found everyone!" }); }
            else { api.roundWin(); api.say(who.name); }
          } else {
            cell.classList.remove("peek--open");
          }
        });
        grid.appendChild(cell);
      }
    },
  });

  // ---- Pump the Balloon (pump it big, watch it float) ----
  F.register({
    id: "balloon",
    icon: "🎈",
    title: "Pump the Balloon",
    skill: "cause→effect / counting",
    start(api) {
      const ROUNDS = 3;
      const FULL = 5;
      const COLORS = ["#f0483e", "#3b93f0", "#f7b91f"]; // the three in the picture, for the drawing that stands in
      let round = 0, pumps = 0;
      // A balloon with a face (toys.js): it wonders, smiles as it fills, and laughs
      // when it goes. The pump's handle really goes down.
      const T = window.JoshToys;
      let color = 0;
      const pic = T.toy("balloon", () => window.JoshArt.balloon(COLORS[color]));
      const pump = T.toy("pump", () => "⬆️");
      const art = api.el("div", { class: "balloon__art", aria: { hidden: "true" } }, [pic.el]);
      const bal = api.el("div", { class: "balloon" }, [art]);
      const pumpBtn = api.el("button", { class: "choice balloon__pump tap", type: "button", dataset: { correct: "1" }, aria: { label: "Pump!" } }, [pump.el, api.el("span", { class: "balloon__word", text: "Pump!" })]);
      const nextBtn = api.el("button", { class: "btn-big", type: "button", hidden: "" }, ["Again 🎈"]);
      // The pump and "Again" share one place, so the balloon never hops
      api.stage.append(api.el("div", { class: "balloon__sky" }, [bal]), api.el("div", { class: "toy__yard" }, [pumpBtn, nextBtn]));
      T.place("glade", api.stage);

      function draw() {
        art.style.setProperty("--full", String(pumps / FULL));
        pic.show(color * 3 + (pumps >= FULL ? 2 : pumps >= 2 ? 1 : 0));
      }
      function newRound() {
        pumps = 0;
        color = round % 3;
        draw();
        bal.classList.remove("balloon--float");
        pumpBtn.hidden = false; pumpBtn.dataset.correct = "1";
        api.setPrompt("Pump the balloon BIG!", ["👆", "🎈", "⬆️"]);
        api.speak();
      }
      pumpBtn.addEventListener("click", () => {
        if (pumps >= FULL) return;
        pumps += 1;
        draw();
        pump.play([1, 0], 150);
        api.say(String(pumps));
        if (pumps === FULL) {
          delete pumpBtn.dataset.correct; pumpBtn.hidden = true;
          bal.classList.add("balloon--float");
          round += 1;
          if (round >= ROUNDS) api.win({ say: "Whee! Up it goes!" });
          else { api.roundWin(); nextBtn.hidden = false; nextBtn.dataset.correct = "1"; }
        }
      });
      nextBtn.addEventListener("click", () => { nextBtn.hidden = true; delete nextBtn.dataset.correct; newRound(); });
      newRound();
    },
  });

  // ---- Music Pad (tap colorful pads to make notes; sound-on) ----
  F.register({
    id: "music-pad",
    icon: "🎵",
    title: "Music Pad",
    skill: "cause→effect / music",
    start(api) {
      const NOTES = [262, 294, 330, 392, 440, 523]; // a friendly pentatonic-ish set
      const pad = api.el("div", { class: "choices choices--3 music" });
      api.stage.append(pad);
      api.setPrompt("Tap the bells to make music!", ["👆", "🎵", "😊"]);
      api.speak();
      const note = api.el("div", { class: "music__hint" }, ["🔈 Turn the volume up — and check the side switch isn't on silent!"]);
      api.stage.append(note);
      // Sound goes through the shared, iOS-safe JoshAudio.tone() — never a
      // per-game AudioContext (a guardrail test enforces that, so the iOS
      // resume-before-schedule fix can never regress in one game).
      pad.addEventListener("pointerdown", function warm() { if (A && A.unlock) A.unlock(); pad.removeEventListener("pointerdown", warm); }, { once: true });
      // Endless toy, but collectible: after playing a little tune Josh earns this
      // game's sticker ONCE (api.win), then keeps making music. Every tile fillable.
      let notes = 0, won = false;
      NOTES.forEach((n, i) => { // six bells, big and low to little and high
        const bell = window.JoshToys.toy("bells", () => "🔔"); bell.show(i * 2);
        const bar = api.el("button", { class: "choice music__pad tap", type: "button", dataset: { toy: "1" }, aria: { label: "note " + (i + 1) } }, [bell.el]);
        bar.addEventListener("click", () => {
          api.tickPlay();
          bell.play([i * 2 + 1, i * 2], 420);
          if (A && A.tone) A.tone(n);
          notes += 1;
          // A few notes (not a timer) earns the sticker — kept low for short bursts.
          if (notes === 5 && !won) { won = true; api.win({ say: "You made a song! Yay!" }); }
        });
        pad.appendChild(bar);
      });
    },
  });

  // ---- Grow! (Numberblocks homage — tap to stack cubes 1→10) ----
  // His #1 interest (number-friends) turns plain counting-to-ten into a
  // satisfying morph-and-grow toy. Uses the original SVG numberFriend art.
  F.register({
    id: "grow",
    icon: "🧱",
    title: "Grow!",
    skill: "counting 1→10 / number friends [M]",
    start(api) {
      window.JoshToys.place("glade", api.stage); // nothing tall behind the friend he is growing
      const GOAL = 10;
      const BLOCKS = C.BLOCK_COLORS || ["#ff5e5e", "#ff9f43", "#ffd24d", "#7be08a", "#3ec7c7", "#5ec8ff", "#8a7bff", "#c77dff", "#ff7ac0", "#a0d468"];
      let n = 1;
      // A faint ghost of the GOAL friend stands behind, so the little one has a
      // buddy and a visible height to grow INTO (was: a tiny friend alone in space).
      const wrap = api.el("div", { class: "grow__wrap" });
      const ghost = api.el("div", {
        class: "grow__ghost art-fill", aria: { hidden: "true" },
        html: (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.number(GOAL, "#c9d3e0") : "",
      });
      const stage = api.el("button", {
        class: "grow__stage tap art-fill", type: "button", dataset: { correct: "1" },
        aria: { label: "grow the number" },
      });
      wrap.append(ghost, stage);
      const num = api.el("div", { class: "grow__num", aria: { hidden: "true" } }, ["1"]);
      api.stage.append(wrap, num);
      api.setPrompt("Tap to grow the number friend!", ["👆", "🧱", "🔟"]);
      api.speak();

      function draw() {
        stage.innerHTML = (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.number(n, BLOCKS[(n - 1) % BLOCKS.length]) : "🧱";
        num.textContent = String(n);
      }
      draw();

      stage.addEventListener("click", () => {
        if (n >= GOAL) return;
        n += 1;
        stage.classList.remove("grow--pop"); void stage.offsetWidth; stage.classList.add("grow--pop");
        draw();
        api.say(String(n));
        if (n >= GOAL) { delete stage.dataset.correct; api.win({ say: "Ten! You made Ten!" }); }
      });
    },
  });

  // ---- Thwip! Web Up (Spidey homage cause→effect: web up the bugs) ----
  // Each tap shoots an SVG web strand from the hero to that bug and wraps it;
  // when all are webbed a full web has visibly built up (transformation, not a
  // bolted-on reward). Sound goes through the shared iOS-safe JoshAudio.tone.
  F.register({
    id: "thwip-web",
    icon: "🕸️",
    title: "Thwip! Web Up",
    skill: "cause→effect / hero play",
    start(api) {
      const NEED = 6;
      let webbed = 0;
      const heroColor = (api.hero() || {}).color || "#e23636";
      const stage = api.el("div", { class: "thwip" });
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("class", "thwip__web");
      svg.setAttribute("preserveAspectRatio", "none");
      const hero = api.el("div", { class: "thwip__hero art-fill", aria: { hidden: "true" }, html: (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.big(heroColor) : "🕷️" });
      const grid = api.el("div", { class: "choices choices--3 thwip__bugs" });
      stage.append(svg, hero, grid);
      api.stage.append(stage);
      api.setPrompt("Thwip! Web up all the bugs!", ["👆", "🕸️", "🐛"]);
      api.speak();
      grid.addEventListener("pointerdown", function warm() { if (A && A.unlock) A.unlock(); grid.removeEventListener("pointerdown", warm); }, { once: true });

      function drawStrand(bug) {
        try {
          const s = stage.getBoundingClientRect();
          const h = hero.getBoundingClientRect();
          const r = bug.getBoundingClientRect();
          if (!s.width || !s.height) return;
          svg.setAttribute("viewBox", "0 0 " + s.width + " " + s.height);
          const line = document.createElementNS(svgNS, "line");
          line.setAttribute("x1", (h.left + h.width / 2 - s.left).toFixed(1));
          line.setAttribute("y1", (h.top + h.height / 2 - s.top).toFixed(1));
          line.setAttribute("x2", (r.left + r.width / 2 - s.left).toFixed(1));
          line.setAttribute("y2", (r.top + r.height / 2 - s.top).toFixed(1));
          line.setAttribute("class", "thwip__strand");
          svg.appendChild(line);
        } catch (e) { /* strand is decorative; never let it break play */ }
      }
      for (let i = 0; i < NEED; i++) {
        const bug = window.JoshToys.toy("bugs", (f) => (f % 2 ? "🕸️" : "🐛")), kind = (i % 3) * 2; // a caterpillar, a ladybird, a fly: loose, then webbed
        bug.show(kind);
        const b = api.el("button", { class: "choice thwip__bug tap", type: "button", dataset: { correct: "1" }, aria: { label: "bug" } }, [bug.el]);
        b.addEventListener("click", () => {
          if (b.dataset.done) return;
          b.dataset.done = "1"; delete b.dataset.correct;
          bug.show(kind + 1); b.classList.add("thwip__bug--webbed", "pop");
          drawStrand(b);
          // Sound is OFF by default — only thwip when the grown-up turned it on.
          try { if (A && A.tone && A.isMuted && !A.isMuted()) A.tone(520 + webbed * 45, { duration: 0.22, type: "square", gain: 0.18 }); } catch (e) { /* ignore */ }
          webbed += 1; api.say("Thwip!");
          if (webbed >= NEED) api.win({ say: "You webbed them all! Go, web-warrior!" });
        });
        grid.appendChild(b);
      }
    },
  });

  // ---- Color by Number (coarse pixel picture; pick a color, tap its numbers) ----
  F.register({
    id: "color-number",
    icon: "🎨",
    title: "Color by Number",
    skill: "color / number match",
    start(api) {
      const CC = C.CBN_COLORS || {};
      const PICS = C.CBN_PICTURES || [{ name: "Heart", reveal: "❤️", rows: ["101", "111", "010"] }];
      const ROUNDS = Math.min(3, PICS.length);
      let round = 0, cells = [], selected = null, remaining = {}, currentPic = null;

      const legend = api.el("div", { class: "cbn__legend" });
      const grid = api.el("div", { class: "cbn__grid" });
      const reveal = api.el("div", { class: "cbn__reveal", aria: { hidden: "true" } });
      api.stage.append(legend, grid, reveal);

      function markPalette() {
        selected = null;
        [...legend.children].forEach((b) => {
          b.classList.remove("cbn__swatch--sel");
          if (remaining[b.dataset.num] > 0) b.dataset.correct = "1"; else delete b.dataset.correct;
        });
        cells.forEach((c) => delete c.dataset.correct);
      }
      function selectColor(num, btn) {
        selected = num;
        [...legend.children].forEach((b) => { b.classList.remove("cbn__swatch--sel"); delete b.dataset.correct; });
        btn.classList.add("cbn__swatch--sel");
        cells.forEach((c) => { if (!c.dataset.done && c.dataset.num === num) c.dataset.correct = "1"; else delete c.dataset.correct; });
      }
      function onCell(cell) {
        if (cell.dataset.done) return;
        if (selected && cell.dataset.num === selected) {
          cell.dataset.done = "1"; delete cell.dataset.correct;
          cell.classList.add("cbn__cell--done");
          cell.style.background = CC[selected] || "#ccc";
          cell.textContent = "";
          remaining[selected] -= 1;
          api.say("Color");
          if (cells.every((c) => c.dataset.done)) finishPicture();
          else if (remaining[selected] === 0) markPalette();
        } else api.tryAgain(cell);
      }
      // A#5: reveal the finished picture big (name + emoji) — the payoff that
      // turns "colour a grid of numbers" into "look what you made!".
      function finishPicture() {
        const pic = currentPic || {};
        legend.hidden = true; // no more colors to pick: the picture he made takes their place, on the same screen
        reveal.textContent = pic.reveal || "🎉";
        reveal.classList.remove("cbn__reveal--on"); void reveal.offsetWidth; reveal.classList.add("cbn__reveal--on");
        api.say("You made a " + (pic.name || "picture") + "!");
        round += 1;
        if (round >= ROUNDS) { api.win({ say: "Beautiful!", after: 520 }); }
        else { api.roundWin(); api.nextRound(() => { reveal.classList.remove("cbn__reveal--on"); reveal.textContent = ""; newRound(); }, 660); }
      }
      function newRound() {
        const pic = PICS[round % PICS.length];
        currentPic = pic;
        cells = []; selected = null; remaining = {}; legend.hidden = false;
        reveal.classList.remove("cbn__reveal--on"); reveal.textContent = "";
        api.setPrompt("Pick a color, then tap its numbers!", ["🎨", "🔢", "👆"]);
        api.speak();
        grid.style.setProperty("--cbn-cols", String(pic.rows[0].length));
        grid.innerHTML = "";
        pic.rows.forEach((row) => {
          for (const ch of row) {
            if (ch === "0") { // background — pre-filled, not a tap target, not counted
              const bg = api.el("div", { class: "cbn__cell cbn__cell--bg", dataset: { done: "1", num: "0" }, aria: { hidden: "true" }, style: { background: CC["0"] || "#eef" } });
              grid.appendChild(bg); cells.push(bg);
              continue;
            }
            remaining[ch] = (remaining[ch] || 0) + 1;
            const cell = api.el("button", { class: "cbn__cell tap", type: "button", dataset: { num: ch }, aria: { label: "number " + ch } }, [ch]);
            cell.addEventListener("click", () => onCell(cell));
            grid.appendChild(cell); cells.push(cell);
          }
        });
        legend.innerHTML = "";
        const nums = [...new Set(pic.rows.join("").split(""))].filter((n) => n !== "0").sort();
        nums.forEach((num) => {
          const btn = api.el("button", { class: "cbn__swatch tap", type: "button", dataset: { num: num }, style: { background: CC[num] || "#ccc" }, aria: { label: "color " + num } }, [num]);
          btn.addEventListener("click", () => selectColor(num, btn));
          legend.appendChild(btn);
        });
        markPalette();
      }
      newRound();
    },
  });

  // ---- Thwip the Villains (Spidey web-up cause->effect TOY) ----
  // Silly baddies pop up and BOB in place (they never run off, no timer). Josh
  // taps one → THWIP, it's wrapped in a web cocoon with a comic pop + sound. Web
  // the whole batch → confetti → a fresh batch. Endless, missless, no reading.
  F.register({
    id: "thwip-villains",
    icon: "👺",
    title: "Thwip the Villains",
    skill: "cause→effect / Spidey play [P]",
    start(api) {
      const villains = (C.VILLAINS && C.VILLAINS.length) ? C.VILLAINS : [{ name: "Baddie", emoji: "👾" }];
      api.setPrompt("Web up the silly baddies!", ["🕸️", "👉", "😆"]);
      const heroSvg = (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.big("#e23636") : "🕷️";
      const hero = api.el("div", { class: "villains__hero art-fill", aria: { hidden: "true" }, html: heroSvg });
      const field = api.el("div", { class: "villains" });
      api.stage.append(hero, field);

      let webbed = 0, won = false;
      function thwip(btn) {
        if (btn.classList.contains("villain--webbed")) return;
        btn.classList.add("villain--webbed"); btn.web();
        delete btn.dataset.toy; // consumed — the harness moves to the next baddie
        api.tickPlay();
        // A quick "thwip" — only when sound is on (off by default), iOS-safe path.
        try { if (A && A.tone && A.isMuted && !A.isMuted()) A.tone(760, { duration: 0.1, type: "sawtooth" }); } catch (e) { /* ignore */ }
        webbed += 1;
        if (webbed >= field.children.length) {
          // Clearing the whole batch earns this game's sticker ONCE (api.win), then
          // a fresh batch keeps the endless play going. So the tile is collectible.
          if (!won) { won = true; api.win({ say: "You webbed them all! Web-warrior!" }); }
          else api.roundWin();
          webbed = 0; setTimeout(spawn, 700);
        }
      }
      function spawn() {
        field.innerHTML = "";
        webbed = 0;
        for (let i = 0; i < 6; i++) {
          const v = api.randItem(villains), at = villains.indexOf(v) * 2;
          const guy = window.JoshToys.toy("baddies", () => v.emoji); guy.show(at); // loose, then webbed and dizzy
          const btn = api.el("button", { class: "villain tap", type: "button", dataset: { toy: "1" }, aria: { label: v.name } }, [
            api.el("span", { class: "villain__guy", aria: { hidden: "true" } }, [guy.el]),
          ]);
          btn.web = () => guy.show(at + 1);
          btn.addEventListener("click", () => thwip(btn));
          field.appendChild(btn);
        }
      }
      spawn();
    },
  });

  // ---- 🌦️ Dress Me! (weather → the right gear, worn ON the friend) ----
  // Look out the window, pick the right gear, and the friend VISIBLY gets it:
  // cap on the head, umbrella overhead, mittens in hand. Wrong-weather gear is
  // a giggle (mittens in the sunshine!), redirected gently.
  F.register({
    id: "dress-me",
    icon: "🌦️",
    title: "Dress Me!",
    skill: "weather & dressing [M→W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 3;
      let round = 0, asked = [], r = null;
      const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
      const scene = api.el("div", { class: "dm__scene", aria: { hidden: "true" } });
      const windowEl = api.el("span", { class: "dm__window" });
      const kid = api.el("span", { class: "dm__kid art-fill" });
      const gearSpot = api.el("span", { class: "dm__gear" });
      scene.append(windowEl, kid, gearSpot);
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(scene, chips);

      function newRound() {
        r = L.makeWeather(C.WEATHERS, undefined, asked);
        asked.push(r.idx);
        const friend = api.friend();
        if (window.JoshArt && window.JoshArt.friend && friend.art) kid.innerHTML = window.JoshArt.friend(friend.art);
        else kid.textContent = friend.emoji;
        api.setPrompt("What should " + friend.name + " wear?", ["👀", r.weather.sky, "🤔"], r.weather.say + " What should " + friend.name + " wear?");
        api.speak();
        windowEl.textContent = r.weather.sky;
        gearSpot.textContent = "";
        gearSpot.className = "dm__gear";
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice dm__chip tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name },
          }, [ch.emoji]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); api.say(cap(ch.say) + "? Not today! Hee hee."); return; }
            gearSpot.textContent = ch.emoji; // the friend actually GETS the gear
            gearSpot.classList.add("dm__gear--" + r.weather.spot, "pop");
            kid.classList.remove("pop"); void kid.offsetWidth; kid.classList.add("pop");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "All dressed for every weather!" });
            else { api.roundWin({ say: cap(ch.say) + " — perfect for " + r.weather.for + "!" }); api.nextRound(newRound, 900); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- 🌈 Season Windows (which season does it belong to?) ----
  // Four tinted season windows; each right answer flies the item INTO its
  // window, so the seasons visibly fill with their own things.
  F.register({
    id: "seasons",
    icon: "🌈",
    title: "Season Windows",
    skill: "seasons [M]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0, r = null;
      const itemEl = api.el("div", { class: "sw__item", aria: { hidden: "true" } });
      const grid = api.el("div", { class: "sw__grid" });
      api.stage.append(itemEl, grid);

      const windows = C.SEASONS.map((s, i) => {
        const inner = api.el("span", { class: "sw__collected", aria: { hidden: "true" } });
        const view = window.JoshToys.toy("seasons", () => s.icon); // that season, through a window
        view.show(i);
        const b = api.el("button", { class: "sw__window tap", type: "button", aria: { label: s.name } }, [view.el, inner]);
        b.__inner = inner;
        b.addEventListener("click", () => {
          if (i !== r.seasonIdx) { api.tryAgain(b); return; }
          b.__inner.textContent += r.item; // the item joins its season
          b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
          delete b.dataset.correct;
          round += 1;
          if (round >= ROUNDS) api.win({ say: "You know all the seasons!" });
          // NAME it — a spoken picture is silence (" belongs in Spring!").
          else { api.roundWin({ say: (C.SEASON_ITEM_NAMES[r.item] || r.item) + " belongs in " + r.seasonName + "!" }); api.nextRound(newRound); }
        });
        grid.appendChild(b);
        return b;
      });

      function newRound() {
        r = api.fresh(() => L.makeSeasonItem(C.SEASONS), (x) => x.item);
        api.setPrompt("Which season does it belong to?", ["👀", "🌈", "👉"], "Where does this belong? Which season?");
        api.speak();
        itemEl.textContent = r.item;
        itemEl.classList.remove("pop"); void itemEl.offsetWidth; itemEl.classList.add("pop");
        windows.forEach((w, i) => { if (i === r.seasonIdx) w.dataset.correct = "1"; else w.removeAttribute("data-correct"); });
      }
      newRound();
    },
  });

  // ================= Road to 140 — Wave 4 =================

  // ---- Fireworks Show (tap the sky → a burst; counts them) ----
  F.register({
    id: "fireworks",
    icon: "🎆",
    title: "Fireworks Show",
    crowd: true, // he and three friends are in the picture, looking up
    skill: "cause→effect / counting [P]",
    start(api) {
      api.setPrompt("Tap the sky for fireworks!", ["👆", "🎆", "✨"]);
      window.JoshToys.place("night", api.stage); // the town asleep under a big dark sky
      const sky = api.el("button", { class: "fw__sky tap", type: "button", dataset: { toy: "1" }, aria: { label: "night sky" } });
      api.stage.append(sky);
      const COLORS = ["#ffd166", "#ef476f", "#06d6a0", "#4cc9f0", "#f78c6b", "#c77dff"];
      // One firework: two rings of sparks in two colors, streaks inside, a white heart.
      const firework = () => {
        const c = api.shuffle(COLORS.slice()), ring = (n, r, w, col, turn) => Array.from({ length: n }, (_, i) => {
          const a = ((i + turn) / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), f = (v) => v.toFixed(1);
          return '<path d="M' + f(x * r * 0.42) + " " + f(y * r * 0.42) + "L" + f(x * r) + " " + f(y * r) + '" stroke="' + col + '" stroke-width="' + w + '"/><circle cx="' + f(x * (r + 3)) + '" cy="' + f(y * (r + 3)) + '" r="' + w + '" fill="' + col + '"/>';
        }).join("");
        return '<svg viewBox="-50 -50 100 100" aria-hidden="true"><g fill="none" stroke-linecap="round">' + ring(14, 42, 1.7, c[0], 0) + ring(10, 25, 1.9, c[1], 0.5) + '</g><circle r="4.5" fill="#fffbe6"/></svg>';
      };
      let bursts = 0, won = false;
      sky.addEventListener("click", (e) => {
        const burst = api.el("span", { class: "fw__burst", aria: { hidden: "true" }, html: firework() });
        // It goes off where his finger is; a key press picks a spot of its own.
        const box = sky.getBoundingClientRect(), at = e.detail && e.clientX ? [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height] : [api.randInt(20, 80) / 100, api.randInt(14, 60) / 100];
        burst.style.left = (at[0] * 100).toFixed(1) + "%";
        burst.style.top = (at[1] * 100).toFixed(1) + "%";
        sky.appendChild(burst);
        setTimeout(() => burst.remove(), 950);
        api.tickPlay();
        try { if (A && A.tone && A.isMuted && !A.isMuted()) A.tone(api.randInt(420, 720), { duration: 0.12, type: "triangle" }); } catch (e) { /* ignore */ }
        bursts += 1;
        api.say(String(bursts));
        if (bursts >= 6) {
          if (!won) { won = true; api.win({ say: "What a show!" }); } else api.roundWin();
        }
      });
    },
  });

  // ---- Silly Face Maker (cycle a hat / face / glasses — pure autonomy) ----
  // Three see-through pictures of one head, laid on each other (toys.js), so
  // every hat and every pair of glasses fits every face: 90 of them. Each button
  // wears the one he has now.
  F.register({
    id: "silly-face",
    icon: "😜",
    title: "Silly Face Maker",
    skill: "cause→effect / autonomy [P]",
    start(api) {
      const T = window.JoshToys;
      const LAYERS = [
        { key: "face", pic: "silly-face", label: "face", opts: ["😀", "😜", "🤪", "😮", "😂", "😆"] },
        { key: "spex", pic: "silly-specs", label: "glasses", opts: ["🕶️", "👓", "🤩"] },
        { key: "hat", pic: "silly-hat", label: "hat", opts: ["🎩", "👑", "🧢", "🎉", "⛑️"] },
      ];
      api.setPrompt("Make a silly face!", ["🎩", "😜", "🕶️"]);
      const face = api.el("div", { class: "silly2__stage", aria: { hidden: "true" } });
      const btns = api.el("div", { class: "choices choices--3" });
      let taps = 0, won = false;
      const old = (ly) => (f) => '<span class="silly2__' + ly.key + '">' + ly.opts[f] + "</span>";
      LAYERS.forEach((ly) => { ly.idx = 0; ly.on = T.toy(ly.pic, old(ly)); face.appendChild(ly.on.el); });
      ["hat", "face", "spex"].forEach((key) => {
        const ly = LAYERS.find((l) => l.key === key);
        const look = T.toy(ly.pic, (f) => "<b>" + ly.opts[f] + "</b>");
        const b = api.el("button", { class: "choice silly2__btn silly2__btn--" + key + " tap", type: "button", dataset: { toy: "1" }, aria: { label: "change " + ly.label } }, [look.el]);
        b.addEventListener("click", () => {
          ly.idx = (ly.idx + 1) % ly.opts.length;
          ly.on.show(ly.idx); look.show(ly.idx);
          face.classList.remove("silly2__stage--boing"); void face.offsetWidth; face.classList.add("silly2__stage--boing");
          api.tickPlay();
          api.tone(500 + ly.idx * 40, { duration: 0.08 });
          taps += 1;
          if (taps >= 6) {
            if (!won) { won = true; api.win({ say: "What a fantastic silly face!" }); } else api.roundWin();
          }
        });
        btns.appendChild(b);
      });
      api.stage.append(face, btns);
      T.place("party", api.stage);
    },
  });

  // ---- Web Swing! (tap the numbered buildings in order; hero hops across) ----
  F.register({
    id: "web-swing",
    icon: "🏙️",
    title: "Web Swing!",
    skill: "ordered taps / hero play [P]",
    start(api) {
      const N = 5, ROUNDS = 2;
      let round = 0, step = 0, dir = 1;
      const heroSvg = (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.big("#e23636") : "🕷️";
      const city = api.el("div", { class: "swing__city" });
      api.stage.append(city);
      window.JoshToys.place("city", api.stage);
      let buildings = [];
      function newRound() {
        step = 0; city.innerHTML = ""; buildings = [];
        const seq = dir === 1 ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0];
        api.setPrompt("Swing across the city — tap 1, 2, 3…", ["👆", "🕸️", "🏙️"]);
        api.speak();
        for (let i = 0; i < N; i++) {
          const rank = seq.indexOf(i);
          const tower = window.JoshToys.toy("towers", () => '<span class="swing__old"></span>');
          tower.show(i);
          const b = api.el("button", { class: "swing__bldg swing__bldg--" + (i % 2 ? "tall" : "low") + " tap", type: "button", aria: { label: "building " + (rank + 1) } }, [
            tower.el,
            api.el("span", { class: "swing__num", aria: { hidden: "true" } }, [String(rank + 1)]),
            api.el("span", { class: "swing__hero art-fill", aria: { hidden: "true" } }),
          ]);
          b.__rank = rank;
          if (rank === 0) b.dataset.correct = "1";
          b.addEventListener("click", () => {
            if (b.__rank !== step) { api.tryAgain(b); return; }
            [...city.querySelectorAll(".swing__hero")].forEach((h) => (h.innerHTML = ""));
            b.querySelector(".swing__hero").innerHTML = heroSvg;
            delete b.dataset.correct;
            step += 1;
            if (step >= N) {
              round += 1; dir = -dir;
              if (round >= ROUNDS) api.win({ say: "You swung across the whole city!" });
              else { api.roundWin(); api.nextRound(newRound, 350); }
            } else {
              const next = buildings.find((bb) => bb.__rank === step);
              if (next) next.dataset.correct = "1";
            }
          });
          buildings.push(b); city.appendChild(b);
        }
      }
      newRound();
    },
  });

  // ---- Birthday Cake (put 5 candles on, then blow them out) ----
  F.register({
    id: "birthday-cake",
    icon: "🎂",
    title: "Birthday Cake",
    skill: "counting / celebrate [P]",
    start(api) {
      const NEED = 5;
      let candles = 0, phase = "add";
      // Frames 0-5 are that many candles alight, 6 is all five blown out (toys.js).
      const OUT = 6;
      const pic = window.JoshToys.toy("cake", (f) => '<span class="cake__flames">' + (f === OUT ? "💨" : "🕯️".repeat(f)) + '</span><span class="cake__base">🎂</span>');
      const cake = api.el("button", { class: "cake__cake tap", type: "button", aria: { label: "the cake" } }, [pic.el]);
      const pile = api.el("button", { class: "choice cake__pile tap", type: "button", dataset: { correct: "1" }, aria: { label: "add a candle" } }, ["🕯️"]);
      api.stage.append(cake, pile);
      window.JoshToys.place("party", api.stage);
      api.setPrompt("Josh is turning FIVE! Add 5 candles!", ["🎂", "🕯️", "5️⃣"]);
      api.speak();
      pile.addEventListener("click", () => {
        if (phase !== "add") return;
        candles += 1;
        pic.show(candles);
        api.say(String(candles));
        if (candles >= NEED) {
          phase = "blow";
          delete pile.dataset.correct; pile.disabled = true; pile.classList.add("choice--used");
          cake.dataset.correct = "1";
          api.setPrompt("Now blow them out!", ["🎂", "💨", "🎉"]);
          api.speak();
        }
      });
      cake.addEventListener("click", () => {
        if (phase !== "blow") return;
        phase = "done";
        delete cake.dataset.correct;
        pic.show(OUT);
        api.tone(240, { duration: 0.3, type: "triangle" });
        api.win({ say: "Happy birthday, Josh! Hooray!" });
      });
    },
  });

  // ---- Hatch the Egg! (tap to crack, the 4th tap hatches a surprise baby) ----
  // A picture for every tap (toys.js `egg`): whole, a crack, a bigger crack, two
  // eyes peeping out, then a baby. All eight hatch before any comes back, and
  // the baby STAYS until he taps for a new egg, so he has time to look at it.
  F.register({
    id: "hatch-egg",
    icon: "🥚",
    title: "Hatch the Egg!",
    skill: "cause→effect / surprise [P]",
    start(api) {
      const BABIES = C.EGG_BABIES, LOOK_MS = 900;
      const L = window.JoshLogic;
      const now = () => performance.now();
      const pic = window.JoshToys.toy("egg", (f) => (f < 4 ? "🥚" : BABIES[f - 4].emoji));
      const egg = api.el("button", { class: "egg tap", type: "button", dataset: { toy: "1" }, aria: { label: "egg" } }, [pic.el]);
      api.stage.append(egg);
      window.JoshToys.place("glade", api.stage);
      let taps = 0, won = false, bag = [], baby = null, since = 0;
      function lay() {
        taps = 0; baby = null;
        pic.show(0);
        egg.classList.remove("egg--hatched");
        egg.setAttribute("aria-label", "egg");
        api.setPrompt("Tap the egg to hatch it!", ["👆", "🥚", "🐣"]);
      }
      const next = () => {
        if (!bag.length) {
          const last = baby;
          bag = api.shuffle(BABIES);
          if (last && bag[bag.length - 1] === last) bag.unshift(bag.pop());
        }
        return bag.pop();
      };
      egg.addEventListener("click", () => {
        api.tickPlay();
        egg.classList.remove("egg--wobble"); void egg.offsetWidth; egg.classList.add("egg--wobble");
        if (taps >= 4) {
          // still looking at who came out: say hello again, then a new egg
          if (now() - since < LOOK_MS) { api.say("Hello, little " + baby.name + "!"); return; }
          const was = baby;
          lay(); baby = was; // so the next bag does not open with the same one
          api.say("A new egg!");
          return;
        }
        taps += 1;
        if (taps < 4) { api.say(String(taps)); pic.show(taps); return; }
        baby = next(); since = now();
        pic.show(4 + BABIES.indexOf(baby));
        egg.classList.add("egg--hatched");
        egg.setAttribute("aria-label", "a baby " + baby.name + " in its shell");
        api.setPrompt("Tap again for a new egg!", ["👋", "👆", "🥚"]);
        const hello = "It's " + L.article(baby.name) + " " + baby.name + "! Hello, little one!";
        if (!won) { won = true; api.win({ say: hello }); } else api.roundWin({ say: hello });
      });
      lay();
    },
  });

  // ---- Splat Studio (tap the canvas → a color splat; sponge wipes it clean) ----
  F.register({
    id: "paint-splat",
    icon: "🎨",
    title: "Splat Studio",
    skill: "creative cause→effect [P]",
    start(api) {
      const COLORS = api.C.SPLAT_COLORS || [{ hex: "#e23636", name: "red" }];
      api.setPrompt("Tap the canvas to splat paint!", ["👆", "🎨", "🌈"]);
      const canvas = api.el("button", { class: "splat__canvas tap", type: "button", dataset: { toy: "1" }, aria: { label: "canvas" } });
      // The paints (toys.js `paints`, the tins of Mix It!), a surprise and the sponge.
      const TINS = ["red", "yellow", "blue", "white", "orange", "green", "purple", "pink"];
      const row = api.el("div", { class: "splat__tins" });
      api.stage.append(canvas, row);
      let splats = 0, won = false, pick = null, last = null;
      const tin = (label, face, onTap) => {
        const b = api.el("button", { class: "splat__tin tap", type: "button", dataset: { toy: "1" }, aria: { label } }, [face]);
        b.addEventListener("click", () => { api.tickPlay(); onTap(b); });
        row.appendChild(b);
        return b;
      };
      const choose = (b, c) => { pick = c; row.querySelectorAll(".splat__tin--on").forEach((x) => x.classList.remove("splat__tin--on")); b.classList.add("splat__tin--on"); api.say(c ? c.name : "Surprise!"); };
      COLORS.forEach((c) => {
        const t = window.JoshToys.toy("paints", () => '<span class="splat__dab" style="background:' + c.hex + '"></span>');
        t.show(Math.max(0, TINS.indexOf(c.name)));
        tin(c.name, t.el, (b) => choose(b, c));
      });
      tin("surprise colors", "🌈", (b) => choose(b, null)).classList.add("splat__tin--on"); // a different one each time, until he picks
      tin("wipe clean", "🧽", () => { [...canvas.children].forEach((b) => { b.classList.add("splat__blob--gone"); api.later(() => b.remove(), 320); }); api.say("All clean!"); });
      canvas.addEventListener("click", (e) => {
        const c = pick || api.randItem(COLORS.filter((x) => x !== last));
        last = c;
        const blob = api.el("span", { class: "splat__blob", aria: { hidden: "true" }, html: window.JoshArt.splat(c.hex) });
        // It lands where his finger is; a key press picks a spot of its own.
        const box = canvas.getBoundingClientRect(), rim = canvas.clientLeft; // (the wooden frame is not canvas)
        const at = e.detail && e.clientX ? [(e.clientX - box.left - rim) / canvas.clientWidth, (e.clientY - box.top - rim) / canvas.clientHeight] : [api.randInt(14, 86) / 100, api.randInt(14, 82) / 100];
        blob.style.left = (at[0] * 100).toFixed(1) + "%"; blob.style.top = (at[1] * 100).toFixed(1) + "%";
        blob.style.width = api.randInt(96, 150) + "px";
        canvas.appendChild(blob);
        if (canvas.children.length > 40) canvas.firstChild.remove(); // the oldest is under the rest by then
        api.tickPlay(); api.say(c.name);
        splats += 1;
        if (splats >= 6) { if (!won) { won = true; api.win({ say: "A masterpiece!" }); } else if (splats % 6 === 0) api.roundWin(); }
      });
    },
  });

  // ================= Road to 180 — Set 2, Wave 8 =================
  // ---- The Car Wash (ordered stations transform a muddy car) ----
  // Four stations carry the flag one at a time (soap → scrub → rinse → dry);
  // each visibly changes the car. A sparkling car honks thanks → win. ROUNDS=2.
  F.register({
    id: "car-wash", icon: "🚗", title: "The Car Wash", skill: "ordered stations [M]",
    start(api) {
      const STATIONS = C.CAR_WASH_STATIONS || [];
      const CARS = C.CAR_WASH_CARS || ["🚗"];
      const ROUNDS = 2;
      let round = 0;
      // Muddy, soapy, scrubbed, under the water, sparkling: a picture for every
      // station (toys.js). The classes only colour the drawing that stands in.
      const T = window.JoshToys, PICS = ["car-red", "car-blue"];
      const carEl = api.el("div", { class: "cw__car cw--muddy", aria: { hidden: "true" } });
      const row = api.el("div", { class: "choices choices--4 cw__stations" });
      api.stage.append(carEl, row);
      T.place("wash", api.stage);

      function newRound() {
        let step = 0;
        const emoji = CARS[round % CARS.length], pic = T.toy(PICS[round % PICS.length], () => emoji);
        carEl.className = "cw__car cw--muddy cw__car--in";
        carEl.innerHTML = ""; carEl.appendChild(pic.el);
        row.innerHTML = "";
        api.setPrompt("Wash the car! Soap, scrub, rinse, dry.", ["🧼", "🧽", "💨"]);
        api.speak();
        const btns = STATIONS.map((st, i) => {
          const b = api.el("button", { class: "choice cw__station tap", type: "button", text: st.emoji, aria: { label: st.name } });
          b.addEventListener("click", () => {
            if (i !== step) { api.tryAgain(b); return; }
            b.disabled = true; b.classList.add("choice--used"); delete b.dataset.correct;
            carEl.classList.add(st.cls);
            api.say(st.say);
            step += 1;
            pic.show(step);
            if (step >= STATIONS.length) {
              carEl.classList.add("cw--clean"); carEl.classList.remove("cw--muddy");
              try { if (A && A.tone && A.isMuted && !A.isMuted()) A.tone(520, { duration: 0.14, type: "square" }); } catch (e) { /* ignore */ }
              round += 1;
              if (round >= ROUNDS) api.win({ say: "Sparkly clean! Beep beep — thank you!" });
              else { api.roundWin({ say: "All clean! Here comes another one." }); api.nextRound(newRound, 1600); }
              return;
            }
            flag();
          });
          row.appendChild(b);
          return b;
        });
        function flag() { btns.forEach((b, i) => { if (i === step && !b.disabled) b.dataset.correct = "1"; else delete b.dataset.correct; }); }
        flag();
      }
      newRound();
    },
  });

  // ================= Road to 200 — Set 3, Wave 9 =================
  // ---- Dump Truck! (load the rocks, count, then DUMP — the namesake game) ----
  F.register({
    id: "dump-truck", icon: "🚚", title: "Dump Truck!", skill: "load, count & dump [M]",
    start(api) {
      const LOADS = C.TRUCK_LOADS || [3, 4, 5];
      let round = 0;
      // Real pictures (toys.js `truck`): frames 0-5 are that many rocks in the
      // bed, and a load of 3, 4 or 5 has three more of its own where the bed
      // tips and exactly those rocks slide, fall and land in a heap. Every rock
      // can be counted in every one of them. Without the pictures the old
      // drawing (JoshArt.truck) fills and tips instead.
      const T = window.JoshToys, ART = window.JoshArt;
      const tipOf = (n) => 6 + (n - 3) * 3;
      const rig = T.toy("truck", (f) => ART.truck("#ffb703", f < 6 ? { tip: 0, load: f } : { tip: 1, load: 3 + Math.floor((f - 6) / 3) }));
      const truck = api.el("div", { class: "truck__rig", aria: { hidden: "true" } }, [rig.el]);
      const cue = (cls) => { truck.classList.remove("truck__rig--in", "truck__rig--bump"); void truck.offsetWidth; truck.classList.add(cls); };
      const rocks = api.el("div", { class: "choices choices--3 truck__rocks" });
      const lever = api.el("button", { class: "btn-big truck__lever", type: "button", hidden: "" }, ["⬇️ DUMP!"]);
      // The rocks and the lever share one place, so the truck never hops when the
      // last rock goes and the lever comes.
      api.stage.append(truck, api.el("div", { class: "truck__yard" }, [rocks, lever]));
      T.place("site", api.stage);

      function newRound() {
        const n = LOADS[round % LOADS.length];
        let loaded = 0;
        truck.dataset.loaded = "0";
        truck.classList.remove("truck__rig--dump");
        rig.show(0);
        cue("truck__rig--in");
        lever.hidden = true; delete lever.dataset.correct;
        rocks.innerHTML = "";
        api.setPrompt("Load the rocks, then pull the DUMP lever!", ["🪨", "🚚", "⬇️"], "Load " + n + " rocks into the truck!");
        api.speak();
        for (let i = 0; i < n; i++) {
          const r = api.el("button", { class: "choice truck__rock tap", type: "button", dataset: { correct: "1" }, aria: { label: "rock" } });
          const look = T.toy("rocks", () => "🪨");
          look.show(i); r.appendChild(look.el);
          r.addEventListener("click", () => {
            if (r.dataset.loaded) return;
            r.dataset.loaded = "1"; delete r.dataset.correct;
            r.classList.add("truck__rock--gone"); r.disabled = true;
            loaded += 1;
            truck.dataset.loaded = String(loaded);
            rig.show(loaded);   // the rock lands IN the bed
            cue("truck__rig--bump");
            try { if (A && A.tone && A.isMuted && !A.isMuted()) A.tone(300 + loaded * 40, { duration: 0.1 }); } catch (e) { /* ignore */ }
            api.say(String(loaded));
            if (loaded >= n) { lever.hidden = false; lever.dataset.correct = "1"; api.say("Now pull the DUMP lever!"); }
          });
          rocks.appendChild(r);
        }
      }
      const loadedNow = () => Number(truck.dataset.loaded || 0);
      lever.addEventListener("click", () => {
        if (lever.hidden || lever.dataset.done) return;
        lever.dataset.done = "1"; delete lever.dataset.correct;
        // Up goes the bed and out they come, rumbling as they land.
        const from = tipOf(loadedNow());
        truck.classList.add("truck__rig--dump");
        rig.play([from, from + 1, from + 2], 190);
        [0, 190, 380].forEach((t, k) => api.later(() => api.tone(170 - k * 30, { duration: 0.16, type: "triangle" }), t));
        api.say("Dump!");
        // "Dump!" is the round's beat: the load is out, and the next one (or the
        // win) follows it — on a closed board, so the rig cannot be re-dumped.
        round += 1;
        if (round >= LOADS.length) api.win({ say: "You dumped them all! Beep beep!", after: 1300 });
        else api.nextRound(() => { api.roundWin(); delete lever.dataset.done; newRound(); }, 1300);
      });
      newRound();
    },
  });

  // ================= Road to 200 — Set 3, Wave 10 =================
  // ---- Puppy Love (nurture toy — pat, brush, treat) ----
  F.register({
    id: "puppy-love", icon: "🐶", title: "Puppy Love", skill: "nurture / warmth [M]",
    start(api) {
      const ART = window.JoshArt;
      const NEED = 5;
      let cared = 0, won = false;
      const collars = (api.C.PUPS || [{ collar: "#e23636" }]);
      const thePup = api.randItem(collars) || { collar: "#e23636" };
      const collar = thePup.collar || "#e23636";
      // One of three puppies (toys.js), and what he does is what the picture
      // does: a pat wags its tail, the soap is a bubble bath, the bone is in its
      // mouth, and best friends wave. Without the pictures, one of the six drawn
      // pups (its whole look, not just its collar) stands in.
      const pic = window.JoshToys.toy(api.randItem(["pup-gold", "pup-spot", "pup-grey"]), () => ART.pup(collar, thePup.art));
      const pupEl = api.el("div", { class: "puppy__pup", aria: { hidden: "true" } }, [pic.el]);
      const SIT = 0, WAVE = 5;
      const CARES = [
        { emoji: "🖐️", name: "pat", say: "The puppy loves pats!", act: [1, 2, 1, 2] },
        { emoji: "🧼", name: "brush", say: "So shiny and clean!", act: [3] },
        { emoji: "🦴", name: "treat", say: "Yum, a treat! Woof!", act: [4] },
      ];
      let turn = 0;
      const row = api.el("div", { class: "choices choices--3 puppy__cares" });
      api.stage.append(pupEl, row);
      window.JoshToys.place("garden", api.stage);
      CARES.forEach((c) => {
        const b = api.el("button", { class: "choice puppy__care tap", type: "button", text: c.emoji, dataset: { toy: "1" }, aria: { label: c.name } });
        b.addEventListener("click", () => {
          api.tickPlay();
          pupEl.classList.remove("puppy__pup--happy"); void pupEl.offsetWidth; pupEl.classList.add("puppy__pup--happy");
          const heart = api.el("span", { class: "puppy__heart", aria: { hidden: "true" }, text: "💗" });
          pupEl.appendChild(heart); setTimeout(() => heart.remove(), 1000);
          api.say(c.say);
          cared += 1;
          const mine = ++turn; // only the newest care decides when the puppy sits again
          if (cared >= NEED && !won) { won = true; pic.show(WAVE); api.win({ say: "The puppy loves you! Best friends!" }); return; }
          pic.play(c.act, 190);
          api.later(() => { if (mine === turn) pic.show(won ? WAVE : SIT); }, 1300);
        });
        row.appendChild(b);
      });
      api.setPrompt("Take care of the puppy!", ["🐶", "💗", "🦴"]);
      api.speak();
    },
  });

  // ---- Boing! Boing! (the buddy plays — cause→effect intensity) ----
  // The FIRST game where Josh's CHOSEN buddy stars in play. Read-only JoshBuddy
  // (single-owner law): render its art, never write josh-buddy.
  F.register({
    id: "buddy-bounce", icon: "⬆️", title: "Boing! Boing!", skill: "cause→effect / counting [M]",
    start(api) {
      const B = window.JoshBuddy;
      const TOP = 5;
      let height = 0, bounces = 0, won = false;
      const pole = api.el("div", { class: "bounce__pole", aria: { hidden: "true" } });
      for (let i = 0; i < TOP; i++) pole.appendChild(api.el("span", { class: "bounce__notch" }));
      const buddy = api.el("button", { class: "bounce__buddy tap art-fill", type: "button", dataset: { toy: "1" }, aria: { label: "bounce the buddy" }, html: (B && B.art) ? B.art() : "⭐" });
      const bed = window.JoshToys.toy("tramp", () => "🟦"); // flat, sat right down in, flung up
      const tramp = api.el("div", { class: "bounce__tramp", aria: { hidden: "true" } }, [bed.el]);
      const stage = api.el("div", { class: "bounce__stage" }, [pole, buddy, tramp]);
      api.stage.append(stage);
      window.JoshToys.place("garden", api.stage);
      buddy.addEventListener("click", () => {
        api.tickPlay();
        height = height >= TOP ? 1 : height + 1;
        bounces += 1;
        [...pole.children].forEach((n, i) => n.classList.toggle("bounce__notch--on", i < height));
        buddy.style.setProperty("--boing", String(height / TOP)); // of the room there is above him
        bed.play([1, 2, 0], 120);
        buddy.classList.remove("bounce__buddy--boing"); void buddy.offsetWidth; buddy.classList.add("bounce__buddy--boing");
        api.say(String(bounces));
        if (height >= TOP) {
          buddy.classList.add("bounce__buddy--flip");
          setTimeout(() => buddy.classList.remove("bounce__buddy--flip"), 600);
          if (!won) { won = true; api.win({ say: "To the top! Boing boing boing!" }); }
        }
      });
      api.setPrompt("Tap to bounce higher and higher!", ["⬆️", "😄", "🎉"]);
      api.speak();
    },
  });
})();
