// Math games. Weighted to Josh's edges but this file opens with a confidence
// [M] counting game. Each game keeps the test contract (data-correct / won).
(function () {
  const F = window.JoshFramework;
  if (!F) return;

  // ---- Count & Feed (counting 1:1, [M] confidence) ----
  // Feed a hungry friend EXACTLY N snacks: tap each snack, count 1..N aloud, the
  // friend chomps. Control-of-error is concrete — exactly N snacks are present.
  // An alarm clock (toys.js "clock") with the numbers and the hands drawn on its
  // empty face. A hand always turns forward, the way a clock does.
  function clockPic(api, minutes) {
    let nums = "";
    for (let h = 1; h <= 12; h++) {
      const a = (h * 30 - 90) * Math.PI / 180;
      nums += '<text x="' + (50 + 39.5 * Math.cos(a)).toFixed(1) + '" y="' + (50 + 39.5 * Math.sin(a) + 4.4).toFixed(1) + '">' + h + "</text>";
    }
    const face = api.el("div", { class: "clock__face", html: '<svg viewBox="0 0 100 100"><g class="clock__nums">' + nums + "</g>" +
      (minutes ? '<line class="clock__hand clock__hand--min" x1="50" y1="56" x2="50" y2="19"/>' : "") +
      '<line class="clock__hand clock__hand--hour" x1="50" y1="55" x2="50" y2="26"/><circle cx="50" cy="50" r="4" fill="#33445a"/></svg>' });
    const el = api.el("div", { class: "clock", aria: { hidden: "true" } }, [window.JoshToys.toy("clock", () => '<svg viewBox="0 0 520 600"><circle cx="260" cy="323" r="207" fill="#fff" stroke="#33a7f0" stroke-width="24"/></svg>').el, face]);
    const at = { hour: 0, min: 0 };
    const turn = (which, deg) => {
      const hand = face.querySelector(".clock__hand--" + which);
      if (!hand) return;
      at[which] += (((deg - at[which]) % 360) + 360) % 360;
      hand.style.transform = "rotate(" + at[which] + "deg)";
    };
    return { el, set(hour, min) { turn("hour", (hour % 12) * 30 + (min || 0) / 2); turn("min", (min || 0) * 6); } };
  }

  F.register({
    id: "count-feed",
    icon: "🍎",
    title: "Count & Feed",
    skill: "counting 1-10 [M]",
    start(api) {
      const C = api.C;
      const ROUNDS = 4;
      let round = 0;

      // Each friend waits, opens wide and munches (toys.js `eaters`: three frames
      // each, in the order of EATERS).
      let who = 0;
      const pic = window.JoshToys.toy("eaters", (f) => C.EATERS[Math.floor(f / 3)].emoji);
      const eaterEl = api.el("div", { class: "feed__eater", aria: { hidden: "true" } }, [pic.el]);
      const countEl = api.el("div", { class: "feed__count", aria: { live: "polite" } });
      const tray = api.el("div", { class: "feed__tray" });
      api.stage.append(eaterEl, countEl, tray);
      window.JoshToys.place("glade", api.stage);

      function newRound() {
        const eater = api.randItem(C.EATERS);
        who = C.EATERS.indexOf(eater) * 3;
        const n = api.fresh(() => api.randInt(1, 8), (x) => x);
        const snack = api.randItem(C.SNACKS);
        let fed = 0;

        pic.show(who);
        countEl.textContent = "0 / " + n;
        api.setPrompt("Feed " + eater.name + " " + n + "!", ["👀", snack, "😋"]);
        api.speak();

        tray.innerHTML = "";
        tray.classList.toggle("feed__tray--threes", n === 5 || n === 6);
        for (let i = 0; i < n; i++) {
          const b = api.el("button", {
            class: "feed__snack tap", type: "button", text: snack,
            dataset: { correct: "1" }, aria: { label: "snack" },
          });
          b.addEventListener("click", () => {
            if (b.dataset.done) return;
            b.dataset.done = "1";
            delete b.dataset.correct;
            b.classList.add("eaten"); api.fx("munch");
            fed += 1;
            countEl.textContent = fed + " / " + n;
            eaterEl.classList.remove("chomp");
            void eaterEl.offsetWidth;
            eaterEl.classList.add("chomp");
            pic.play([who + 1, who + 2, who + 2, who], 200);
            api.say(String(fed));
            if (fed === n) {
              round += 1;
              if (round >= ROUNDS) {
                api.win({ say: "You fed everyone! Yay!" });
              } else {
                api.roundWin();
                api.nextRound(newRound, 1000); // …once the last bite has gone down
              }
            }
          });
          tray.appendChild(b);
        }
      }

      newRound();
    },
  });

  // ---- Build a Number (Numberblock-style, counting/build [M/W]) ----
  F.register({
    id: "number-builder",
    icon: "🧱",
    title: "Build a Number",
    skill: "count & build [M/W]",
    start(api) {
      const C = api.C;
      const ROUNDS = 4;
      let round = 0, target = 0, count = 0;

      const targetEl = api.el("div", { class: "build__target", aria: { hidden: "true" } });
      const tower = window.JoshToys.numTower(C.BLOCK_COLORS);
      const addBtn = api.el("button", { class: "btn-big", type: "button", dataset: { correct: "1" } }, ["➕ Add a block"]);
      const nextBtn = api.el("button", { class: "btn-big build__next", type: "button", hidden: "" }, ["Next ▶"]);
      tower.el.append(targetEl); // the number to build, on a sign beside the tower
      api.stage.append(tower.el, addBtn, nextBtn);

      function newRound() {
        target = api.fresh(() => api.randInt(1, 10), (x) => x);
        count = 0;
        tower.clear();
        targetEl.textContent = target;
        addBtn.hidden = false;
        addBtn.dataset.correct = "1";
        api.setPrompt("Build the number " + target + "!", ["👀", "🧱", "🔢"]);
        api.speak();
      }

      addBtn.addEventListener("click", () => {
        if (count >= target) return;
        count = tower.add(); api.fx("click");
        api.say(String(count));
        if (count === target) {
          // The plain blocks morph into a friendly number-friend character.
          tower.done(api.el("div", {
            class: "build__friend pop",
            html: (window.JoshArt && window.JoshArt.pic)
              ? window.JoshArt.pic.number(target, C.BLOCK_COLORS[(target - 1) % C.BLOCK_COLORS.length])
              : "😄",
          }));
          delete addBtn.dataset.correct;
          addBtn.hidden = true;
          round += 1;
          if (round >= ROUNDS) api.win({ say: "You built them all!" });
          else { api.roundWin(); nextBtn.hidden = false; nextBtn.dataset.correct = "1"; }
        }
      });
      nextBtn.addEventListener("click", () => {
        nextBtn.hidden = true;
        delete nextBtn.dataset.correct;
        newRound();
      });

      newRound();
      tower.el.append(api.mascot()); // his buddy stands on the plate and watches, too
    },
  });

  // ---- Skip-Count Hop (count by 2s / 5s / 10s, [W]) ----
  F.register({
    id: "skip-hop",
    icon: "🐸",
    title: "Hop & Count",
    skill: "count by 2s/5s [W]",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;

      const path = api.el("div", { class: "hop__path" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(path, choices);

      function newRound() {
        const len = 5 + Math.min(round, 2); // longer runs to track as it goes (5 → 7)
        const r = api.fresh(() => L.makeSkipCount(api.randItem(C.SKIP_STEPS), len), (x) => x.step + ":" + x.answer);
        api.setPrompt("Count by " + r.step + "s. Which is missing?", ["👀", "🐸", "❓"]);
        api.speak();

        path.innerHTML = ""; path.style.setProperty("--n", L.perRow(len));
        r.sequence.forEach((v, i) => {
          const isQ = i === r.hideIndex;
          path.appendChild(api.el("span", { class: "hop__stone" + (isQ ? " hop__stone--q" : "") }, [isQ ? "❓" : String(v)]));
        });

        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            const q = path.children[r.hideIndex]; // the count is whole again: his number takes the ❓'s place
            q.textContent = String(ch.n); q.classList.remove("hop__stone--q");
            round += 1; if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); }
          });
          choices.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Take-Away (simple subtraction, [P]) ----
  F.register({
    id: "take-away",
    icon: "✋",
    title: "How Many Are Left?",
    skill: "subtraction [P]",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;

      const scene = api.el("div", { class: "take__scene" });
      const eq = api.el("div", { class: "take__eq", aria: { hidden: "true" } });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(scene, eq, choices);

      function newRound() {
        const r = api.fresh(() => L.makeTakeAway(), (x) => x.start + "-" + x.minus);
        const obj = api.randItem(C.COUNT_OBJECTS);
        api.setPrompt("Some hop away. How many are left?", ["👀", "👋", "🔢"]);
        api.speak();

        scene.innerHTML = "";
        for (let i = 0; i < r.start; i++) {
          scene.appendChild(api.el("span", { class: "take__obj" + (i >= r.answer ? " take__obj--gone" : ""), text: obj }));
        }
        eq.textContent = r.start + " − " + r.minus + " = ?";

        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (ch.correct) eq.textContent = eq.textContent.replace("?", String(ch.n)); // the sum, finished
            if (ch.correct) { round += 1; if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Which Has More (compare quantities, [P]) ----
  F.register({
    id: "which-more",
    icon: "🍇",
    title: "Which Has More?",
    skill: "compare quantities [P]",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;

      const row = api.el("div", { class: "more__row" });
      const ask = api.el("div", { class: "choices choices--3 more__ask", hidden: "" });
      api.stage.append(row, ask);

      function panel(n, obj, correct) {
        const p = api.el("button", {
          class: "more__panel tap", type: "button",
          dataset: correct ? { correct: "1" } : {}, aria: { label: n + " things" },
        });
        for (let i = 0; i < n; i++) p.appendChild(api.el("span", { class: "more__dot", text: obj }));
        return p;
      }

      function advance() {
        round += 1;
        if (round >= ROUNDS) api.win();
        else { api.roundWin(); api.nextRound(newRound); }
      }
      // B#3 / depth: after finding the bigger side, count HOW MANY MORE — turns a
      // simple "which is bigger?" ([P]) into real difference-counting ([W]).
      function howMany(diff) {
        api.setPrompt("How many MORE? Tap the number!", ["🔢", "👆", "😊"]);
        api.speak();
        const opts = new Set([diff]);
        while (opts.size < 3) { const d = api.randInt(1, Math.max(diff + 2, 4)); if (d !== diff) opts.add(d); }
        ask.innerHTML = "";
        api.shuffle([...opts]).forEach((nOpt) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(nOpt),
            dataset: nOpt === diff ? { correct: "1" } : {}, aria: { label: String(nOpt) },
          });
          b.addEventListener("click", () => { if (nOpt === diff) { api.say(String(diff) + " more"); advance(); } else api.tryAgain(b); });
          ask.appendChild(b);
        });
        ask.hidden = false;
      }
      function newRound() {
        const r = api.fresh(() => L.makeCompare(), (x) => [x.a, x.b].sort().join());
        const obj = api.randItem(C.COUNT_OBJECTS);
        const diff = Math.abs(r.a - r.b);
        let picked = false;
        ask.hidden = true; ask.innerHTML = "";
        api.setPrompt("Tap the side with MORE.", ["👀", "👉", "🔢"]);
        api.speak();
        row.innerHTML = "";
        const left = panel(r.a, obj, r.moreLeft);
        const right = panel(r.b, obj, !r.moreLeft);
        [left, right].forEach((p) => p.addEventListener("click", () => {
          if (picked) return;
          if (p.dataset.correct) {
            picked = true;
            p.classList.add("more__panel--win");
            delete left.dataset.correct; delete right.dataset.correct;
            howMany(diff);
          } else api.tryAgain(p);
        }));
        row.append(left, right);
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Coin Shop (money, brand-new [NA] — scaffold from zero) ----
  F.register({
    id: "coin-shop",
    icon: "🪙",
    title: "Penny Shop",
    skill: "money / coins [NEW]",
    start(api) {
      const C = api.C;
      const ROUNDS = 4;
      let round = 0, price = 0, paid = 0;

      // the stall: what he is buying stands on the counter, its price hangs beside it, and
      // his pennies go into the row on the front (scripts/toys.js `shop`)
      const stall = window.JoshToys.toy("shop", () => '<span class="coin__stall"></span>');
      const goods = api.el("div", { class: "coin__goods" });
      const jar = api.el("div", { class: "coin__jar" });
      const shop = api.el("div", { class: "coin__shop" }, [stall.el, goods, jar]);
      const pile = api.el("div", { class: "coin__pile" });
      const nextBtn = api.el("button", { class: "btn-big", type: "button", hidden: "" }, ["Next ▶"]);
      api.stage.append(shop, pile, nextBtn);

      function newRound() {
        price = api.fresh(() => api.randInt(1, 5), (x) => x);
        paid = 0;
        const sticker = api.randItem(C.STICKERS);
        goods.innerHTML = "";
        goods.append(
          api.el("div", { class: "coin__sticker", text: sticker }),
          api.el("div", { class: "coin__price", text: price + "¢" })
        );
        goods.classList.remove("coin__goods--sold");
        jar.innerHTML = "";
        for (let i = 0; i < price; i++) jar.appendChild(api.el("span", { class: "coin__slot", html: '<span class="cent cent--gone"></span>' }));
        pile.innerHTML = "";
        pile.hidden = false;
        pile.classList.toggle("coin__pile--five", price === 5);
        shop.classList.toggle("coin__shop--five", price === 5); // two rows of pennies: the stall makes room
        for (let i = 0; i < price; i++) {
          const penny = api.el("button", {
            class: "coin__penny tap", type: "button", html: window.JoshArt.pic.cent(1),
            dataset: { correct: "1" }, aria: { label: "penny" },
          });
          penny.addEventListener("click", () => {
            if (penny.dataset.done) return;
            penny.dataset.done = "1";
            delete penny.dataset.correct;
            penny.classList.add("coin__penny--used"); api.fx("clink");
            const slot = jar.children[paid];
            if (slot) slot.innerHTML = window.JoshArt.pic.cent(1);
            paid += 1;
            api.say(paid + (paid === 1 ? " cent" : " cents"));
            if (paid === price) {
              goods.classList.add("coin__goods--sold"); // it is his: it hops, and its price tag is gone
              round += 1;
              if (round >= ROUNDS) api.win({ say: "You bought them all!" });
              else { api.roundWin(); pile.hidden = true; nextBtn.hidden = false; nextBtn.dataset.correct = "1"; } // every penny is in the jar now: Next takes their place
            }
          });
          pile.appendChild(penny);
        }
        api.setPrompt("Pay " + price + (price === 1 ? " penny" : " pennies") + " to buy it!", ["👀", "🪙", "🛍️"]);
        api.speak();
      }
      nextBtn.addEventListener("click", () => {
        nextBtn.hidden = true;
        delete nextBtn.dataset.correct;
        newRound();
      });
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Add It Up (combine two groups, [W]) ----
  F.register({
    id: "add-up",
    icon: "➕",
    title: "Add It Up",
    skill: "addition [W]",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;
      const scene = api.el("div", { class: "add__scene" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(scene, choices);

      // Numberblocks-style: each addend is a number-FRIEND (a stack of n cubes
      // with a face), so "3 + 2" is a 3-friend and a 2-friend that merge into a
      // 5-friend you tap to count — his favourite characters ARE the maths.
      const BC = C.BLOCK_COLORS || ["#5ec8ff", "#ff9f43", "#ffd24d", "#7be08a", "#3ec7c7", "#5ec8ff", "#8a7bff", "#c77dff", "#ff7ac0", "#a0d468"];
      const nf = (n) => (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.number(n, BC[(n - 1) % BC.length]) : "🧱";
      function group(count) {
        return api.el("div", { class: "add__group add__group--friend art-fill", aria: { hidden: "true" }, html: nf(count) });
      }
      function advance() {
        round += 1;
        if (round >= ROUNDS) api.win();
        else { api.roundWin(); api.nextRound(newRound, 60); }
      }
      // A#4 + B#3: on the right answer the two friends slide together into ONE
      // friend, then the child taps it to COUNT (a second thought per round, and
      // the transformation IS the concept: "add" = put them together and count).
      function merge(sum) {
        // his number stays, ringed, under the friend it turned out to be; the other two go (and leave
        // their room, so nothing on the screen moves)
        [...choices.children].forEach((b) => {
          delete b.dataset.correct; b.disabled = true;
          if (b.textContent === String(sum)) b.classList.add("is-right"); else b.style.visibility = "hidden";
        });
        scene.classList.add("add__scene--merge");
        api.say("Put them together");
        setTimeout(() => {
          scene.classList.remove("add__scene--merge");
          scene.innerHTML = "";
          const pile = api.el("button", { class: "add__pile add__pile--friend tap art-fill", type: "button", dataset: { correct: "1" }, aria: { label: "count the pile" }, html: nf(sum) });
          scene.appendChild(pile);
          api.setPrompt("Tap the friend to count them!", ["👆", "🔢", "😊"]);
          api.speak();
          pile.addEventListener("click", () => {
            delete pile.dataset.correct;
            pile.classList.remove("chomp"); void pile.offsetWidth; pile.classList.add("chomp");
            api.say(String(sum));
            advance();
          });
        }, 240);
      }
      function newRound() {
        const r = api.fresh(() => L.makeAddition(), (x) => [x.a, x.b].sort().join());
        const sum = r.a + r.b;
        api.setPrompt("How many all together?", ["👀", "➕", "🔢"]);
        api.speak();
        scene.innerHTML = "";
        scene.append(group(r.a), api.el("div", { class: "add__plus", text: "➕" }), group(r.b));
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", { class: "choice choice--num tap", type: "button", text: String(ch.n), dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) } });
          b.addEventListener("click", () => { if (ch.correct) merge(sum); else api.tryAgain(b); });
          choices.appendChild(b);
        });
        api.mascot();
      }
      newRound();
    },
  });

  // ---- Find the Number (numeral -> matching quantity, [M]) ----
  F.register({
    id: "number-match",
    icon: "🔢",
    title: "Find the Number",
    skill: "quantify 1-10 [M]",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;
      const numEl = api.el("div", { class: "nm__num", aria: { hidden: "true" } });
      const groups = api.el("div", { class: "choices choices--3" });
      api.stage.append(numEl, groups);
      api.mascot();

      // Each group is a Numberblocks-style number-FRIEND of that many cubes, so
      // "which has this many?" is matched by counting a friend's blocks.
      const BC = C.BLOCK_COLORS || ["#5ec8ff", "#ff9f43", "#ffd24d", "#7be08a", "#3ec7c7", "#5ec8ff", "#8a7bff", "#c77dff", "#ff7ac0", "#a0d468"];
      const nf = (n) => (window.JoshArt && window.JoshArt.pic) ? window.JoshArt.pic.number(n, BC[(n - 1) % BC.length]) : "🧱";
      function newRound() {
        const r = api.fresh(() => L.makeNumberMatch(), (x) => x.n);
        numEl.textContent = String(r.n);
        api.setPrompt("Tap the friend with this many blocks.", ["👀", "🔢", "👉"], "Tap the friend with this many blocks." + " " + (String(r.n)));
        api.speak();
        groups.innerHTML = "";
        r.groups.forEach((g) => {
          const b = api.el("button", { class: "choice nm__group nm__group--friend tap art-fill", type: "button", dataset: g.correct ? { correct: "1" } : {}, aria: { label: g.count + " blocks" }, html: nf(g.count) });
          b.addEventListener("click", () => { if (g.correct) { round += 1; if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); } } else api.tryAgain(b); });
          groups.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- What Time? (o'clock, [P]) ----
  F.register({
    id: "clock",
    icon: "🕐",
    title: "What Time?",
    skill: "clock / time [P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;
      const clock = clockPic(api, true);
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(clock.el, choices);

      const draw = (hour, min) => clock.set(hour, min || 0);
      function newRound() {
        // Adaptive: o'clock only until Josh masters it, then add half-past (:30).
        const ramp = api.shouldRamp(2);
        const r = api.fresh(() => L.makeClock(undefined, ramp), (x) => x.hour + ":" + x.min);
        draw(r.hour, r.min);
        api.setPrompt("What time is it?", ["👀", "🕐", "🔢"], "What time does the clock say?");
        api.speak();
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", { class: "choice choice--time tap", type: "button", text: ch.label, dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.label } });
          const says = r.min === 30 ? "Half past " + r.hour + "!" : r.hour + " o'clock!"; // the time, once he has read it: saying it in the question gave it away
          b.addEventListener("click", () => { if (ch.correct) { round += 1; if (round >= ROUNDS) api.win({ say: says }); else { api.roundWin({ say: says }); api.nextRound(newRound); } } else api.tryAgain(b); });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Build the Number (place value: tens + ones, [W]) ----
  F.register({
    id: "place-value",
    icon: "🏢",
    title: "Build the Number",
    skill: "place value [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4;
      let round = 0, target = 0, total = 0;
      const targetEl = api.el("div", { class: "pv__target", aria: { hidden: "true" } });
      // the tray has two halves, so the 1 of 19 is a place of its own: tens | ones
      const half = (n) => api.el("div", { class: "pv__half" }, [api.el("span", { class: "pv__head", aria: { hidden: "true" } }, [n])]);
      const tens = half("10"), ones = half("1"), built = api.el("div", { class: "pv__built" }, [tens, ones]);
      const tensBtn = api.el("button", { class: "pv__pile tap", type: "button", aria: { label: "add ten" } }, [window.JoshToys.units(1, 0), api.el("span", { class: "pv__plus" }, ["+10"])]);
      const onesBtn = api.el("button", { class: "pv__pile tap", type: "button", aria: { label: "add one" } }, [api.el("span", { class: "pv__one" }, [window.JoshToys.toy("isocube", () => "").el]), api.el("span", { class: "pv__plus" }, ["+1"])]);
      const piles = api.el("div", { class: "pv__piles" }, [tensBtn, onesBtn]);
      const nextBtn = api.el("button", { class: "btn-big", type: "button", hidden: "" }, ["Next ▶"]);
      api.stage.append(targetEl, built, piles, nextBtn);

      function refresh() {
        const remaining = target - total;
        if (remaining >= 10) { tensBtn.dataset.correct = "1"; delete onesBtn.dataset.correct; }
        else if (remaining > 0) { onesBtn.dataset.correct = "1"; delete tensBtn.dataset.correct; }
        else { delete tensBtn.dataset.correct; delete onesBtn.dataset.correct; }
        // Dim a pile that would overshoot, so a non-reader sees which to tap next
        // (a +10 tap with < 10 to go was a silent no-op). Mirrors piggy-bank coins.
        tensBtn.classList.toggle("pv__pile--off", remaining < 10);
        onesBtn.classList.toggle("pv__pile--off", remaining < 1);
        const t = L.tensOnes(total), rods = window.JoshToys.units(t.tens, 0);
        built.querySelectorAll(".units").forEach((u) => u.remove());
        tens.append(rods); ones.append(window.JoshToys.units(0, t.ones));
        if (total > 0 && rods.lastChild && !t.ones) rods.lastChild.classList.add("pop"); // the newest rod pops in; a one just stands on the ones
      }
      function check() {
        if (total === target) {
          delete tensBtn.dataset.correct; delete onesBtn.dataset.correct;
          round += 1;
          if (round >= ROUNDS) api.win({ say: "You built it!" });
          else { api.roundWin(); piles.hidden = true; nextBtn.hidden = false; nextBtn.dataset.correct = "1"; }
        }
      }
      function newRound() {
        // Climb toward 99 in later rounds (his ten-board-to-100 is mastered).
        target = api.fresh(() => (round < 2 ? api.randInt(11, 39) : api.randInt(41, 99)), (x) => x);
        total = 0;
        targetEl.textContent = String(target);
        api.setPrompt("Build the number " + target + "!", ["👀", "🔟", "1️⃣"]);
        api.speak();
        refresh();
      }
      tensBtn.addEventListener("click", () => { if (target - total >= 10) { total += 10; api.fx("knock"); api.say(String(total)); refresh(); check(); } });
      onesBtn.addEventListener("click", () => { if (target - total >= 1) { total += 1; api.fx("click"); api.say(String(total)); refresh(); check(); } });
      nextBtn.addEventListener("click", () => { nextBtn.hidden = true; piles.hidden = false; delete nextBtn.dataset.correct; newRound(); });
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Ten & Some More (teen numbers on a ten-frame, [M/W]) ----
  F.register({
    id: "ten-frame",
    icon: "🔟",
    title: "Ten & Some More",
    skill: "teen numbers 11-19 [M/W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4;
      let round = 0, target = 0, filled = 0, cells = [];
      const targetEl = api.el("div", { class: "pv__target", aria: { hidden: "true" } });
      const frame = api.el("div", { class: "tenf__grid" });
      const extra = api.el("div", { class: "tenf__grid tenf__grid--more" });
      const cell = () => { const t = window.JoshToys.toy("chips", () => "⚪"); const e = api.el("span", { class: "tenf__cell" }, [t.el]); e.__chip = t; return e; };
      const wrap = api.el("div", { class: "tenf" }, [frame, extra]);
      const addBtn = api.el("button", { class: "btn-big", type: "button", dataset: { correct: "1" } }, ["➕ Add one"]);
      const nextBtn = api.el("button", { class: "btn-big", type: "button", hidden: "" }, ["Next ▶"]);
      api.stage.append(targetEl, wrap, addBtn, nextBtn);

      function newRound() {
        const t = api.fresh(() => L.makeTeen(), (x) => x.target);
        target = t.target; filled = 0;
        targetEl.textContent = String(target);
        addBtn.hidden = false; addBtn.dataset.correct = "1";
        frame.innerHTML = ""; extra.innerHTML = ""; cells = [];
        for (let i = 0; i < 20; i++) { const c = cell(); (i < 10 ? frame : extra).appendChild(c); cells.push(c); }
        api.setPrompt("Fill ten, then some more — make " + target + "!", ["👀", "🔟", "➕"]);
        api.speak();
      }
      addBtn.addEventListener("click", () => {
        if (filled >= target) return;
        filled += 1; api.fx("click");
        cells[filled - 1].classList.add("tenf__cell--on", "pop"); cells[filled - 1].__chip.show(filled <= 10 ? 1 : 2);
        api.say(String(filled));
        if (filled === target) {
          delete addBtn.dataset.correct; addBtn.hidden = true;
          round += 1;
          if (round >= ROUNDS) api.win({ say: "You made " + target + "!" });
          else { api.roundWin(); nextBtn.hidden = false; nextBtn.dataset.correct = "1"; }
        }
      });
      nextBtn.addEventListener("click", () => { nextBtn.hidden = true; delete nextBtn.dataset.correct; newRound(); });
      newRound();
    },
  });

  // ---- Set the Clock (move the hour hand to the target time, [P]) ----
  F.register({
    id: "set-clock",
    icon: "🕓",
    title: "Set the Clock",
    skill: "clock / time [P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0, target = 0, hand = 12;
      const targetEl = api.el("div", { class: "setclock__target" });
      const clock = clockPic(api, false);
      const advBtn = api.el("button", { class: "btn-big", type: "button" }, ["Next hour ➡️"]);
      const setBtn = api.el("button", { class: "btn-big setclock__set", type: "button", hidden: "" }, ["Set it! ✓"]);
      const row = api.el("div", { class: "setclock__row" }, [advBtn, setBtn]);
      api.stage.append(targetEl, clock.el, row);

      const draw = () => clock.set(hand);
      function updateBtns() {
        // Disable the mover once aligned: a hammer double-tap otherwise advances
        // TWO hours per gesture, and with an odd distance to the target the wrap
        // keeps parity — the hand would skip the target forever (a real trap for
        // a rapid-tapping kid). Disabled, the doubled second tap dies harmlessly.
        if (hand === target) { advBtn.disabled = true; delete advBtn.dataset.correct; setBtn.hidden = false; setBtn.dataset.correct = "1"; }
        else { advBtn.disabled = false; advBtn.dataset.correct = "1"; setBtn.hidden = true; delete setBtn.dataset.correct; }
      }
      function newRound() {
        target = api.fresh(() => L.randInt(1, 12), (x) => x);
        hand = L.randInt(1, 12);
        if (hand === target) hand = (hand % 12) + 1;
        targetEl.textContent = "Make it " + target + " o'clock";
        api.setPrompt("Make the clock say " + target + " o'clock!", ["👀", "🕓", "➡️"]);
        api.speak();
        draw(); updateBtns();
      }
      advBtn.addEventListener("click", () => { hand = (hand % 12) + 1; draw(); api.fx("click"); api.say(hand + " o'clock"); updateBtns(); });
      setBtn.addEventListener("click", () => {
        if (hand !== target) { api.tryAgain(setBtn); return; }
        round += 1;
        if (round >= ROUNDS) api.win(); else { api.roundWin(); api.nextRound(newRound); }
      });
      newRound();
    },
  });

  // ---- Make Ten (number bonds to 10 — his foundation working edge, [W]) ----
  // A ten-frame shows some filled; tap how many MORE make ten. Control-of-error
  // is concrete: the empty cells ARE the answer, so a non-reader can self-check.
  F.register({
    id: "make-ten",
    icon: "🤲",
    title: "Make Ten",
    skill: "number bonds to 10 [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;
      const frame = api.el("div", { class: "tenf__grid maketen__grid" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(frame, choices);

      let cells = [];
      // A#4: on the right answer, the empty cells actually FILL up to ten (a quick
      // staggered pop), so the bond is something you SEE complete — not just a
      // number that disappears. The fill is the round's BEAT: the round is over
      // at the tap, and the celebration and the next round follow the fill.
      function fillToTen(have) {
        const beat = (10 - have) * 140 + 200;
        round += 1;
        if (round >= ROUNDS) api.win({ say: "You made ten!", after: beat });
        else api.nextRound(() => { api.roundWin(); api.nextRound(newRound); }, beat);
        let i = have;
        (function step() {
          if (i >= 10) return;
          const c = cells[i];
          if (c) { c.classList.remove("maketen__cell--empty"); c.classList.add("tenf__cell--on", "pop"); c.__chip.show(2); }
          i += 1;
          setTimeout(step, 140);
        })();
      }
      function newRound() {
        const r = api.fresh(() => L.makeMakeTen(), (x) => x.have);
        api.setPrompt("How many MORE to make ten?", ["👀", "➕", "🔟"]);
        api.speak();
        frame.innerHTML = ""; cells = [];
        for (let i = 0; i < 10; i++) {
          const on = i < r.have;
          const chip = window.JoshToys.toy("chips", () => (on ? "🔵" : "⚪")); chip.show(on ? 1 : 0);
          const c = api.el("span", { class: "tenf__cell" + (on ? " tenf__cell--on" : " maketen__cell--empty") }, [chip.el]);
          c.__chip = chip;
          frame.appendChild(c); cells.push(c);
        }
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (ch.correct) fillToTen(r.have);
            else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Big Add (two-digit addition — his HEADLINE math working edge, [W]) ----
  // a + b shown as golden-bead-style tens rods + ones dots (concrete), pick the
  // sum. No regrouping, so the count is honest and re-countable.
  F.register({
    id: "big-add",
    icon: "🧮",
    title: "Add Big Numbers",
    skill: "2-digit addition [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;
      const board = api.el("div", { class: "bigadd" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(board, choices);

      function group(tens, ones) {
        return api.el("div", { class: "bigadd__num", aria: { hidden: "true" } }, [window.JoshToys.units(tens, ones)]);
      }

      function newRound() {
        const r = api.fresh(() => L.makeBigAdd(undefined, round >= 2), (x) => [x.a, x.b].sort().join()); // later rounds may carry past ten
        api.setPrompt("Put them together — how many all together?", ["👀", "➕", "🔢"]);
        api.speak();
        board.innerHTML = "";
        board.append(
          group(r.aTens, r.aOnes),
          api.el("div", { class: "bigadd__plus", aria: { hidden: "true" } }, ["➕"]),
          group(r.bTens, r.bOnes)
        );
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (ch.correct) {
              // all of them together, ten ones traded for a ten
              const t = L.tensOnes(r.sum), all = group(t.tens, t.ones);
              all.classList.add("pop"); board.innerHTML = ""; board.append(all);
              round += 1;
              if (round >= ROUNDS) api.win({ say: "You added big numbers!", after: 1100 }); else { api.roundWin({ say: r.sum + "!" }); api.nextRound(newRound, 1700); }
            }
            else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Piggy Bank (coin VALUE — the next step in money, [NEW]) ----
  // Fill the piggy to an exact price. A penny is worth 1¢, a nickel 5¢ (drawn
  // as labeled discs — never a bare ambiguous coin). Running WORTH is spoken.
  F.register({
    id: "piggy-bank",
    icon: "🐷",
    title: "Piggy Bank",
    skill: "money / coin value [NEW]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4;
      let round = 0, price = 0, worth = 0;
      const tag = api.el("div", { class: "piggy__tag" });
      const worthEl = api.el("div", { class: "piggy__worth", aria: { live: "polite" } });
      const pig = window.JoshToys.toy("piggy", () => "🐷"); // waits, a coin goes in, full to the top
      const got = api.el("div", { class: "piggy__got", aria: { hidden: "true" } });
      const jar = api.el("div", { class: "piggy__jar" }, [pig.el, got]);
      const cent = window.JoshArt.pic.cent;
      const penny = api.el("button", { class: "coin coin--penny tap", type: "button", html: cent(1), aria: { label: "one cent penny" } });
      const nickel = api.el("button", { class: "coin coin--nickel tap", type: "button", html: cent(5), aria: { label: "five cent nickel" } });
      const nextBtn = api.el("button", { class: "btn-big", type: "button", hidden: "" }, ["Next ▶"]);
      const coins = api.el("div", { class: "piggy__coins" }, [penny, nickel]);
      api.stage.append(tag, worthEl, jar, coins, nextBtn);

      function refresh() {
        const left = price - worth;
        worthEl.textContent = worth + "¢ / " + price + "¢";
        // A coin is a correct next tap only if it won't overpay.
        [[penny, 1], [nickel, 5]].forEach(([btn, val]) => {
          if (val <= left) btn.dataset.correct = "1"; else delete btn.dataset.correct;
          btn.classList.toggle("coin--off", val > left);
        });
      }
      function drop(val) {
        // A FULL piggy is a round that is over — it waits on Next, so a coin tap
        // is nothing (it said "try again" to a child who had just filled it).
        if (worth >= price) return;
        if (val > price - worth) { api.tryAgain(val === 1 ? penny : nickel); return; }
        worth += val; api.fx("clink");
        // Always reflect the new total — including the coin that FILLS the piggy.
        // (Previously the display only updated in the not-yet-full branch, so a
        // finished round was left showing one coin short, e.g. "4¢ / 5¢".)
        worthEl.textContent = worth + "¢ / " + price + "¢";
        got.appendChild(api.el("span", { class: "piggy__coin pop", html: cent(val) }));
        if (worth >= price) pig.play([1, 2], 320); else pig.play([1, 0], 420);
        api.say(String(worth));
        if (worth >= price) {
          delete penny.dataset.correct; delete nickel.dataset.correct;
          penny.classList.add("coin--off"); nickel.classList.add("coin--off"); // full — no more coins needed
          round += 1;
          if (round >= ROUNDS) api.win({ say: "The piggy is full! Yay!" });
          else { api.roundWin(); nextBtn.hidden = false; nextBtn.dataset.correct = "1"; }
        } else refresh();
      }
      function newRound() {
        const r = api.fresh(() => L.makePiggyBank(), (x) => x.price);
        price = r.price; worth = 0;
        got.innerHTML = ""; pig.show(0);
        tag.textContent = "Fill to " + price + "¢";
        api.setPrompt("Fill the piggy to " + price + " cents!", ["👀", "🪙", "🐷"]);
        api.speak();
        refresh();
      }
      penny.addEventListener("click", () => drop(1));
      nickel.addEventListener("click", () => drop(5));
      nextBtn.addEventListener("click", () => { nextBtn.hidden = true; delete nextBtn.dataset.correct; newRound(); });
      newRound();
    },
  });

  // ---- Number Muncher (which numeral is BIGGER — symbolic magnitude, [P→W]) ----
  // Compares written numbers (a real step past which-more's dot groups). A tiny
  // tower of that height under each numeral is the concrete non-reader check.
  F.register({
    id: "number-muncher",
    icon: "🐊",
    title: "Which Is Bigger?",
    skill: "compare numerals [P→W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 5;
      let round = 0;
      const croc = window.JoshToys.toy("croc", () => "🐊"); // it waits, opens up at the bigger number, and munches
      const gator = api.el("div", { class: "muncher__gator", aria: { hidden: "true" } }, [croc.el]);
      const cards = api.el("div", { class: "muncher__cards" });
      api.stage.append(gator, cards);

      function card(n, correct) {
        const stack = (k, ten) => api.el("span", { class: "muncher__stack" + (ten ? " muncher__stack--ten" : "") }, Array.from({ length: k }, () => api.el("span", { class: "muncher__cube" })));
        const dots = api.el("div", { class: "muncher__tower", aria: { hidden: "true" } }, n > 10 ? [stack(10, true), stack(n - 10)] : [stack(n, n === 10)]);
        const b = api.el("button", {
          class: "muncher__card tap", type: "button",
          dataset: correct ? { correct: "1" } : {}, aria: { label: String(n) },
        }, [api.el("span", { class: "muncher__num" }, [String(n)]), dots]);
        b.addEventListener("click", () => {
          if (correct) { gator.classList.toggle("muncher__gator--left", b === cards.firstChild); croc.play([1, 1, 2], 260); round += 1; if (round >= ROUNDS) api.win({ say: "You found the bigger number!" }); else { api.roundWin(); api.nextRound(newRound); } }
          else api.tryAgain(b);
        });
        return b;
      }
      function newRound() {
        // Adaptive: stay in 1–10 until Josh shows mastery (2 clean wins in a row),
        // then ramp into the teens — and drop back to 1–10 if he stumbles.
        const max = api.shouldRamp(2) ? 19 : 10;
        const r = api.fresh(() => L.makeNumberCompare(1, max), (x) => [x.a, x.b].sort().join());
        api.setPrompt("The muncher wants the BIGGER number!", ["👀", "🐊", "🔢"]);
        api.speak();
        cards.innerHTML = ""; croc.show(0);
        cards.append(card(r.a, r.answer === "a"), card(r.b, r.answer === "b"));
      }
      newRound();
    },
  });

  // ---- 🍪 Fair Shares (deal treats equally — early division + fairness) ----
  // "One for you, one for you…": the NEXT friend to serve carries data-correct;
  // tap their plate and a treat lands on it. When the plate stack is empty,
  // every plate has the same count — the fairness is VISIBLE and spoken.
  F.register({
    id: "fair-share",
    icon: "🍪",
    title: "Fair Shares",
    skill: "share equally [W] — early division",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 3;
      let round = 0, r = null, dealt = 0, treat = "🍪";
      const pile = api.el("div", { class: "fs__pile", aria: { hidden: "true" } });
      const row = api.el("div", { class: "fs__row" });
      api.stage.append(pile, row);

      function plates() { return [...row.querySelectorAll(".fs__plate")]; }

      function newRound() {
        r = api.fresh(() => L.makeFairShare(undefined, api.shouldRamp(2)), (x) => x.friends + "x" + x.per);
        dealt = 0;
        treat = api.randItem(C.SHARE_TREATS || ["🍪"]);
        api.setPrompt("Share them out — one each!", ["🍪", "🤲", "😊"], "Share the treats so everyone gets the same!");
        api.speak();
        pile.textContent = treat.repeat(r.total);
        row.innerHTML = "";
        for (let i = 0; i < r.friends; i++) {
          const f = api.friend();
          const face = api.el("span", { class: "fs__face art-fill", aria: { hidden: "true" } });
          if (window.JoshArt && window.JoshArt.friend && f.art) face.innerHTML = window.JoshArt.friend(f.art);
          else face.textContent = f.emoji;
          const count = api.el("span", { class: "fs__count", aria: { hidden: "true" } });
          const plate = api.el("button", {
            class: "fs__plate tap", type: "button",
            dataset: i === 0 ? { correct: "1" } : {}, aria: { label: f.name + "'s plate" },
          }, [face, count]);
          plate.__n = 0;
          plate.__name = f.name;
          plate.addEventListener("click", () => {
            if (plate.dataset.correct !== "1") { api.tryAgain(plate); api.say(plate.__name + " has one — someone else's turn!"); return; }
            plate.__n += 1; api.fx("knock", { gain: 0.6 });
            dealt += 1;
            count.textContent = treat.repeat(plate.__n);
            plate.classList.remove("pop"); void plate.offsetWidth; plate.classList.add("pop");
            pile.textContent = treat.repeat(r.total - dealt);
            delete plate.dataset.correct;
            if (dealt >= r.total) {
              api.say("Look — everyone has " + r.per + "! That's fair!");
              round += 1;
              if (round >= ROUNDS) api.win({ say: "You shared everything fairly! What a kind friend!" });
              else { api.roundWin(); api.nextRound(newRound, 900); }
            } else {
              // The NEXT plate in the round-robin gets the turn.
              const ps = plates();
              const next = ps[dealt % ps.length];
              next.dataset.correct = "1";
              api.say(next.__name + "'s turn!");
            }
          });
          row.appendChild(plate);
        }
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- 👀 Quick Peek (subitizing — see how many WITHOUT counting) ----
  // The dots hide behind a friendly cloud. Josh taps the cloud to peek as many
  // times as he likes (fully self-paced — never a timer), then answers.
  F.register({
    id: "quick-peek",
    icon: "👀",
    title: "Quick Peek",
    skill: "subitizing 2-6 [W]",
    start(api) {
      const C = api.C;
      const L = window.JoshLogic;
      const ROUNDS = 4;
      let round = 0, r = null, shown = false;
      const stagebox = api.el("div", { class: "qp__box" });
      const dots = api.el("div", { class: "qp__dots", aria: { hidden: "true" } });
      const puff = window.JoshToys.toy("puff", () => "☁️"); // asleep over them, then up and peeping too
      const cloud = api.el("button", { class: "qp__cloud qp__cloud--pic tap", type: "button", aria: { label: "peek" } }, [puff.el]);
      stagebox.append(dots, cloud);
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(stagebox, chips);
      api.mascot();

      cloud.addEventListener("click", () => {
        shown = !shown;
        stagebox.classList.toggle("qp__box--open", shown);
        puff.show(shown ? 1 : 0);
        if (shown) api.say("Peek!");
      });

      function newRound() {
        r = api.fresh(() => L.makeQuickPeek(undefined, api.shouldRamp(2) ? 6 : 5), (x) => x.n);
        shown = false; puff.show(0);
        stagebox.classList.remove("qp__box--open");
        api.setPrompt("Peek! How many do you see?", ["☁️", "👀", "🔢"]);
        api.speak();
        const item = api.randItem(C.PEEK_ITEMS || ["⭐"]);
        dots.innerHTML = "";
        r.dots.forEach(([x, y]) => {
          dots.appendChild(api.el("span", { class: "qp__dot", text: item, style: { left: x + "%", top: y + "%" } }));
        });
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          }, [String(ch.n)]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            stagebox.classList.add("qp__box--open"); puff.show(1); // show the dots as the proof
            round += 1;
            if (round >= ROUNDS) api.win({ say: r.n + "! You saw it super fast!" });
            else { api.roundWin({ say: r.n + "! Quick eyes!" }); api.nextRound(newRound, 900); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Number Line Hop (a frog sits on the missing number) [M/W] ----
  F.register({
    id: "line-hop",
    icon: "🦘",
    title: "Number Line Hop",
    skill: "numbers on a line [M/W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4;
      let round = 0, r = null, frog = null;
      const line = api.el("div", { class: "line__row", aria: { hidden: "true" } }); // lily pads, and a frog on the one with no number
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(line, chips);
      function newRound() {
        const ramp = api.shouldRamp(2);
        const lo = ramp ? 8 : 0, hi = ramp ? 20 : 10;
        const list = []; for (let n = lo; n <= hi; n++) list.push(String(n));
        r = api.fresh(() => L.makeOrderTrain(list, undefined, { window: 4 }), (x) => x.answer);
        api.setPrompt("Which number is missing?", ["🐸", "🔢", "👉"]);
        api.speak();
        line.innerHTML = "";
        r.items.forEach((v, i) => {
          const pad = window.JoshToys.toy("lily", () => ""), blank = i === r.blankIdx;
          pad.show(i % 2);
          const cell = api.el("div", { class: "line__tile" + (blank ? " line__tile--blank" : "") }, [pad.el, api.el("span", { class: "line__num", text: blank ? "?" : v })]);
          if (blank) { frog = window.JoshToys.toy("actors", () => "🐸"); frog.show(3); frog.el.classList.add("line__frog"); cell.appendChild(frog.el); }
          line.appendChild(cell);
        });
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.value },
          }, [ch.value]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            const blank = line.querySelector(".line__tile--blank");
            if (blank) { blank.querySelector(".line__num").textContent = r.answer; blank.classList.remove("line__tile--blank"); blank.classList.add("line__tile--hop"); frog.play([4, 4, 3], 220); }
            api.say(r.answer + "!"); api.fx("boing", { gain: 0.7 });
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know the number line!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Nickel Trade (a nickel is worth 5 pennies) [NA→P] ----
  F.register({
    id: "nickel-trade", icon: "💵", title: "Nickel Trade", skill: "money / coins [NA→P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, r = null;
      const nickel = api.el("div", { class: "nickel__top", html: window.JoshArt.pic.cent(5) });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(nickel, chips);
      function newRound() {
        r = L.makeCoinTrade();
        api.setPrompt("A nickel is 5 pennies. Tap the pile of 5!", ["🪙", "👀", "👉"]);
        api.speak();
        chips.innerHTML = "";
        r.piles.forEach((p) => {
          const pile = api.el("button", {
            class: "choice nickel__pile tap", type: "button",
            dataset: p.correct ? { correct: "1" } : {}, aria: { label: p.count + " pennies" },
          });
          pile.innerHTML = Array.from({ length: p.count }, () => '<span class="nickel__coin">' + window.JoshArt.pic.cent(1) + "</span>").join("");
          pile.addEventListener("click", () => {
            if (!p.correct) { api.tryAgain(pile); return; }
            pile.classList.add("pop"); api.fx("clink");
            api.say("Five pennies make a nickel!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know your coins!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(pile);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Double It! (n + n; the mirrored wings are the control of error) [W] ----
  F.register({
    id: "double-up", icon: "🦋", title: "Double It!", skill: "doubles [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, r = null;
      function dots(n) { return Array.from({ length: n }, () => '<span class="double__dot">🔴</span>').join(""); }
      // a butterfly with the same spots on both wings (toys.js "butterfly", 1 to 5)
      const fly = window.JoshToys.toy("butterfly", (f) => '<div class="double__old"><div class="double__wing">' + dots(f + 1) + '</div><div class="double__body">🦋</div><div class="double__wing">' + dots(f + 1) + "</div></div>");
      const wings = api.el("div", { class: "double__wings", aria: { hidden: "true" } }, [fly.el]);
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(wings, chips);
      function newRound() {
        r = api.fresh(() => L.makeDouble(undefined, api.shouldRamp(2) ? 5 : 3), (x) => x.n);
        api.setPrompt(r.n + " and " + r.n + " — how many in all?", ["🦋", "➕", "🤔"], r.n + " spots and " + r.n + " spots. How many in all?");
        api.speak();
        fly.show(r.n - 1);
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            wings.classList.remove("pop"); void wings.offsetWidth; wings.classList.add("pop");
            api.say(r.n + " and " + r.n + " is " + r.sum + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "Double trouble — you got them all!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Long or Short? (compare caterpillar lengths) [P] ----
  F.register({
    id: "long-short", icon: "📏", title: "Long or Short?", skill: "measurement [P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, lastAsk = null, r = null;
      const rows = api.el("div", { class: "cater" });
      api.stage.append(rows);
      api.mascot();
      function newRound() {
        r = L.makeLengthPick(undefined, lastAsk); lastAsk = r.ask;
        api.setPrompt(r.ask === "longest" ? "Tap the LONGEST!" : "Tap the SHORTEST!", ["📏", r.ask === "longest" ? "↔️" : "🤏", "👉"]);
        api.speak();
        rows.innerHTML = "";
        r.rows.forEach((row) => {
          const b = api.el("button", {
            class: "choice cater__row tap", type: "button",
            dataset: row.correct ? { correct: "1" } : {}, aria: { label: row.len + " long" },
          });
          // a head, then `len` pieces of body; the last one is its tail
          for (let k = 0; k <= row.len; k++) {
            const bit = window.JoshToys.toy("crawl", () => (k ? "🟢" : "🐛"));
            bit.show(!k ? 0 : k === row.len ? 3 : k % 2 ? 1 : 2);
            bit.el.classList.add("cater__bit"); bit.el.style.setProperty("--k", k);
            b.append(bit.el);
          }
          b.addEventListener("click", () => {
            if (!row.correct) { api.tryAgain(b); return; }
            api.say(r.ask === "longest" ? "That's the longest!" : "That's the shortest!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You measured them all!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          rows.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Blast-Off Countdown (tap numbers biggest → smallest) [W] ----
  F.register({
    id: "count-down", icon: "🚀", title: "Blast-Off Countdown", skill: "descending order [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 3; let round = 0, step = 0, r = null;
      const rocket = window.JoshToys.toy("liftoff", () => window.JoshArt.rocket()); // on its pad, lit, away
      const rocketEl = api.el("div", { class: "cd__rocket", aria: { hidden: "true" } }, [rocket.el]);
      const numEl = api.el("div", { class: "cd__num", aria: { hidden: "true" } });
      const tray = api.el("div", { class: "choices choices--3 cd__nums" });
      api.stage.append(rocketEl, numEl, tray);
      function flagNext() {
        [...tray.children].forEach((c, i) => {
          if (!c.dataset.done && r.items[i].order === step) c.dataset.correct = "1";
          else if (!c.dataset.done) delete c.dataset.correct;
        });
      }
      function newRound() {
        r = L.makeCountdown(api.shouldRamp(2) ? 10 : 5);
        step = 0;
        api.setPrompt("Tap the numbers from BIGGEST to smallest — then blast off!", ["🚀", "🔢", "⬇️"]);
        api.speak();
        numEl.textContent = String(r.len);
        rocketEl.classList.remove("cd__rocket--launch");
        rocket.show(0);
        tray.innerHTML = "";
        tray.classList.toggle("cd__nums--many", r.items.length > 6); // ten go four across, five stay big in threes
        r.items.forEach((it) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(it.value),
            dataset: it.order === 0 ? { correct: "1" } : {}, aria: { label: String(it.value) },
          });
          b.addEventListener("click", () => {
            if (b.dataset.done) return;
            if (it.order !== step) { api.tryAgain(b); return; }
            b.dataset.done = "1"; b.classList.add("choice--used"); delete b.dataset.correct;
            api.fx("chime", { freq: 1046.5 * Math.pow(2, -it.order / 12) }); // each number a little lower
            step += 1;
            if (step >= r.items.length) {
              numEl.textContent = "0"; // …3, 2, 1, and zero is when it goes
              rocket.show(2);
              rocketEl.classList.add("cd__rocket--launch"); api.fx("blastoff");
              round += 1;
              if (round >= ROUNDS) api.win({ say: "Blast off! You counted down!" });
              else { api.roundWin(); api.nextRound(newRound); }
            } else { if (step === r.items.length - 1) rocket.show(1); numEl.textContent = String(it.value - 1); api.say(String(it.value - 1)); flagNext(); }
          });
          tray.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Heavy or Light? (the heavier side of the seesaw is DOWN) [P] ----
  F.register({
    id: "seesaw", icon: "⚖️", title: "Heavy or Light?", skill: "weight compare [P]",
    start(api) {
      const C = api.C; const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, asked = [], r = null;
      const plank = window.JoshToys.toy("seesaw", () => "");
      const pans = [0, 1].map((i) => api.el("span", { class: "seesaw__pan seesaw__pan--" + "ab"[i] }));
      const beam = api.el("div", { class: "seesaw", aria: { hidden: "true" } }, [plank.el].concat(pans));
      const chips = api.el("div", { class: "choices seesaw__choices" });
      api.stage.append(beam, chips);
      function newRound() {
        r = L.makeSeesaw(C.WEIGHT_PAIRS, undefined, asked); asked.push(r.idx);
        api.setPrompt(r.ask === "heavier" ? "Tap the HEAVIER one!" : "Tap the LIGHTER one!", ["⚖️", r.ask === "heavier" ? "⬇️" : "⬆️", "👉"]);
        api.speak();
        // Level for a moment, then the heavy side goes down. The class that says
        // which side is set at once, so leaving in between changes nothing.
        beam.className = "seesaw"; void beam.offsetWidth;
        beam.className = "seesaw " + (r.heavyLeft ? "seesaw--left" : "seesaw--right");
        plank.play([1, r.heavyLeft ? 0 : 2], 420);
        pans.forEach((p, i) => { p.textContent = r.sides[i].emoji; });
        chips.innerHTML = "";
        r.sides.forEach((s, i) => {
          const b = api.el("button", {
            class: "choice tap", type: "button", text: s.emoji,
            dataset: i === r.correctIdx ? { correct: "1" } : {}, aria: { label: s.name },
          });
          b.addEventListener("click", () => {
            if (i !== r.correctIdx) { api.tryAgain(b); return; }
            api.say("The " + s.name + " is " + r.ask + "!"); api.fx("knock");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know heavy and light!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Count the Sides (geometry × counting; circle = 0) [W] ----
  F.register({
    id: "side-count", icon: "🔺", title: "Count the Sides", skill: "geometry / counting [W]",
    start(api) {
      const C = api.C; const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, asked = [], r = null;
      const shapeEl = api.el("div", { class: "sides__shape", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(shapeEl, chips);
      api.mascot();
      function newRound() {
        r = L.makeSideCount(C.SIDE_SHAPES, undefined, asked); asked.push(r.idx);
        api.setPrompt("How many sides?", ["🔺", "🔢", "👉"]);
        api.speak();
        shapeEl.innerHTML = window.JoshArt.plastic(r.shape.svg, "#4f9df0");
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice choice--num tap", type: "button", text: String(ch.n),
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) },
          });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            api.say(r.sides === 0 ? "A circle has no straight sides — zero!" : r.sides + " sides!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You counted every side!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ================= Road to 180 — Set 2, Wave 6 =================
  // ---- Coin Mix-Up (a nickel + some pennies → the total) ----
  F.register({
    id: "coin-mix", icon: "💰", title: "Coin Mix-Up", skill: "money: nickel + pennies [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0;
      const pile = api.el("div", { class: "coinmix__pile", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(pile, chips);
      api.mascot();
      function newRound() {
        const r = api.fresh(() => L.makeCoinMix(), (x) => x.total);
        pile.innerHTML = "";
        pile.appendChild(api.el("span", { class: "coinmix__coin coinmix__coin--nickel" }, ["5¢"]));
        for (let i = 0; i < r.pennies; i++) pile.appendChild(api.el("span", { class: "coinmix__coin coinmix__coin--penny" }, ["1¢"]));
        api.setPrompt("How many cents in all?", ["🪙", "➕", "🔢"], "A nickel is 5 cents. How many cents in all?");
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", { class: "choice choice--num tap", type: "button", text: ch.n + "¢", dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.n + " cents" } });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            const nk = pile.querySelector(".coinmix__coin--nickel");
            if (nk) { nk.classList.remove("coinmix__coin--nickel"); nk.classList.add("coinmix__coin--penny", "pop"); nk.textContent = "1¢"; for (let i = 0; i < 4; i++) pile.insertBefore(api.el("span", { class: "coinmix__coin coinmix__coin--penny pop" }, ["1¢"]), nk.nextSibling); }
            api.say(r.total + " cents!"); api.fx("clink");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You counted the money!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- First, Second, Third! (ordinal position in a queue) ----
  F.register({
    id: "ordinal-line", icon: "🥇", title: "First, Second, Third!", skill: "ordinal words [P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0;
      const ORD = ["1st", "2nd", "3rd", "4th", "5th"];
      const POOL = (api.C.ANIMALS || []).map((a) => a.emoji || a).filter((e) => typeof e === "string");
      const line = api.el("div", { class: "ord__line" });
      api.stage.append(line);
      function newRound() {
        const r = api.fresh(() => L.makeOrdinal(undefined, {}), (x) => x.ord);
        const animals = api.shuffle((POOL.length ? POOL : ["🐶", "🐱", "🐰", "🐸", "🐵"]).slice()).slice(0, r.len);
        api.setPrompt("Tap the " + ORD[r.ord - 1] + " one in line!", ["🍦", "🔢", "👉"]);
        api.speak();
        line.innerHTML = "";
        line.appendChild(api.el("div", { class: "ord__stand", aria: { hidden: "true" } }, ["🍦"]));
        animals.forEach((em, i) => {
          const b = api.el("button", {
            class: "choice ord__animal tap", type: "button",
            dataset: i === r.correctIdx ? { correct: "1" } : {}, aria: { label: ORD[i] + " in line" },
          }, [
            api.el("span", { class: "ord__badge", aria: { hidden: "true" } }, [ORD[i]]),
            api.el("span", { class: "ord__face", aria: { hidden: "true" } }, [em]),
          ]);
          b.addEventListener("click", () => {
            if (i !== r.correctIdx) { api.tryAgain(b); return; }
            b.classList.add("ord__animal--hop"); api.say("The " + ORD[r.ord - 1] + " one!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know first, second, third!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          line.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- More or Fewer than 5? (number sense around a benchmark) ----
  F.register({
    id: "about-five", icon: "🖐️", title: "More or Fewer than 5?", skill: "number sense [W]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0;
      const OBJ = api.C.COUNT_OBJECTS || ["⭐"];
      const scene = api.el("div", { class: "af__scene", aria: { hidden: "true" } });
      const bins = api.el("div", { class: "choices choices--2" });
      api.stage.append(scene, bins);
      api.mascot();
      function newRound() {
        const r = api.fresh(() => L.makeAboutFive(), (x) => x.n);
        const em = api.randItem(OBJ);
        scene.innerHTML = "";
        for (let i = 0; i < r.n; i++) scene.appendChild(api.el("span", { class: "af__item" }, [em]));
        api.setPrompt("Fewer than 5, or more than 5?", ["🖐️", "❓", "🔢"]);
        api.speak();
        bins.innerHTML = "";
        [{ label: "Fewer than 5", emoji: "🤏" }, { label: "More than 5", emoji: "✋" }].forEach((bin, i) => {
          const b = api.el("button", {
            class: "choice af__bin tap", type: "button",
            dataset: i === r.answerIdx ? { correct: "1" } : {}, aria: { label: bin.label },
          }, [
            api.el("span", { class: "af__binIcon", aria: { hidden: "true" } }, [bin.emoji]),
            api.el("span", { class: "af__binText" }, [bin.label]),
          ]);
          b.addEventListener("click", () => {
            if (i !== r.answerIdx) { api.tryAgain(b); return; }
            api.say(r.n + "! That's " + (r.n < 5 ? "fewer" : "more") + " than 5.");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "Great number sense!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          bins.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- The Fruit Graph (pictograph reading — most / fewest) ----
  F.register({
    id: "fruit-graph", icon: "📊", title: "The Fruit Graph", skill: "pictograph reading [P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, lastAsk = null;
      const graph = api.el("div", { class: "choices choices--3 graph" });
      api.stage.append(graph);
      function newRound() {
        const r = L.makeGraphPick(api.C.GRAPH_FRUITS || ["🍎", "🍌", "🍇"], undefined, lastAsk); lastAsk = r.ask;
        api.setPrompt(r.ask === "most" ? "Which fruit is there the MOST of?" : "Which fruit is there the FEWEST of?", [r.ask === "most" ? "⬆️" : "⬇️", "📊", "👉"], r.ask === "most" ? "Which has the most?" : "Which has the fewest?");
        api.speak();
        graph.innerHTML = "";
        r.cols.forEach((c, i) => {
          const stack = api.el("button", { class: "choice graph__col tap", type: "button", dataset: i === r.answerIdx ? { correct: "1" } : {}, aria: { label: c.n + " fruit" } });
          for (let k = 0; k < c.n; k++) stack.appendChild(api.el("span", { class: "graph__fruit", aria: { hidden: "true" } }, [c.emoji]));
          stack.addEventListener("click", () => {
            if (i !== r.answerIdx) { api.tryAgain(stack); return; }
            api.say(c.n + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You read the graph!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          graph.appendChild(stack);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Fullest Glass (volume compare) ----
  F.register({
    id: "full-glass", icon: "🥛", title: "Fullest Glass", skill: "volume compare [P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0, lastAsk = null;
      const row = api.el("div", { class: "choices choices--3 glass__row" });
      api.stage.append(row);
      const LEVELS = [20, 50, 80]; // the picture's three (toys.js "glass"), a little to nearly full
      const glassSVG = (fill) => '<svg viewBox="0 0 60 110" width="100%" height="118" aria-hidden="true"><rect x="10" y="4" width="40" height="100" rx="6" fill="none" stroke="#8fb7d6" stroke-width="3"/><rect x="13" y="' + (104 - fill) + '" width="34" height="' + (fill - 3) + '" rx="4" fill="#ff9f43"/></svg>';
      function newRound() {
        const r = L.makeGlassPick(undefined, lastAsk); lastAsk = r.ask;
        api.setPrompt(r.ask === "full" ? "Tap the FULLEST glass!" : "Tap the EMPTIEST glass!", ["🥛", "👀", "👉"], r.ask === "full" ? "Which glass is the fullest?" : "Which glass is the emptiest?");
        api.speak();
        row.innerHTML = "";
        r.fills.forEach((f, i) => {
          const pic = window.JoshToys.toy("glass", () => glassSVG(f));
          pic.show(LEVELS.indexOf(f));
          const b = api.el("button", { class: "choice glass__glass tap", type: "button", dataset: i === r.answerIdx ? { correct: "1" } : {}, aria: { label: "glass" } }, [pic.el]);
          b.addEventListener("click", () => {
            if (i !== r.answerIdx) { api.tryAgain(b); return; }
            api.say(r.ask === "full" ? "That one is the fullest!" : "That one is the emptiest!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You compared them all!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          row.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Partner Up! (parity through pairing — mechanic A-lite, toy contract) ----
  F.register({
    id: "partner-up", icon: "👫", title: "Partner Up!", skill: "odd / even [P]",
    start(api) {
      const L = window.JoshLogic;
      const ROUNDS = 4; let round = 0;
      const banner = api.el("div", { class: "partner__say", aria: { live: "polite" } }, ["Can every duck find a partner?"]);
      const pond = api.el("div", { class: "choices choices--3 partner__pond" });
      api.stage.append(banner, pond);
      function newRound() {
        const r = api.fresh(() => L.makePartnerUp(), (x) => x.n);
        let held = null, paired = 0;
        banner.textContent = "Can every duck find a partner?";
        api.setPrompt("Tap two ducks to pair them!", ["🦆", "🤝", "🦆"]);
        api.speak();
        pond.innerHTML = "";
        pond.classList.toggle("choices--2", r.n === 4); pond.classList.toggle("choices--3", r.n !== 4); // four sit two and two
        const ducks = [], art = new Map(); // each duck's picture: on its own, with a partner, or left over in the rain
        function reflag() {
          ducks.forEach((d) => delete d.dataset.correct);
          ducks.forEach((d) => { if (!d.dataset.paired && d !== held) d.dataset.correct = "1"; });
        }
        function finish() {
          // Clear every flag BEFORE the deferred newRound — otherwise the just-
          // paired (now disabled) duck keeps its data-correct through the 950ms
          // gap, and the every-game harness spins on a disabled [data-correct]
          // (the "disabled-but-still-tagged control strands the harness" footgun).
          ducks.forEach((d) => delete d.dataset.correct);
          const leftover = ducks.find((d) => !d.dataset.paired);
          if (r.parity === "odd" && leftover) { art.get(leftover).show(2); banner.textContent = "ODD — one duck is left over!"; api.say("Odd! One duck is left over."); }
          else { banner.textContent = "EVEN — everyone has a partner!"; api.say("Even! Everyone has a partner!"); }
          round += 1;
          if (round >= ROUNDS) api.win({ say: "You know odd and even!" }); else { api.roundWin(); api.nextRound(newRound, 950); }
        }
        for (let i = 0; i < r.n; i++) {
          const t = window.JoshToys.toy("actors", (f) => (f === 2 ? "🦆☂️" : "🦆"));
          const b = api.el("button", { class: "choice partner__duck tap", type: "button", aria: { label: "duck" } }, [t.el]);
          art.set(b, t);
          b.addEventListener("click", () => {
            if (b.dataset.paired) return;
            if (held === b) return; // a double-tap keeps holding — never toggles the pick away (hammer-tap safe)
            if (!held) { held = b; b.classList.add("held"); reflag(); return; }
            [held, b].forEach((d) => { d.dataset.paired = "1"; d.classList.remove("held"); d.classList.add("partner__duck--paired"); art.get(d).show(1); d.disabled = true; });
            held = null; paired += 2; api.fx("splash", { gain: 0.6 });
            api.say("A pair!");
            if (r.n - paired < 2) finish(); else reflag();
          });
          pond.appendChild(b); ducks.push(b);
        }
        reflag();
      }
      newRound();
    },
  });

  // ================= Road to 200 — Set 3, Wave 9 =================
  // ---- Number Maker (trace digits 1-5 — the trace family's missing third) ----
  // Reuses Letter Maker's dot-order machinery verbatim over PATHS_DIGITS.
  F.register({
    id: "number-maker", icon: "✍️", title: "Number Maker", skill: "numeral formation / writing [M]",
    start(api) {
      const C = api.C, TR = window.JoshTrace;
      const ROUNDS = 4;
      const nums = api.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, ROUNDS);
      let round = 0;
      const spot = api.el("div", { class: "tr-word__page" });
      api.stage.append(spot);
      function newRound() {
        const n = nums[round];
        api.setPrompt("Write the number " + n + "!", ["🖍️", "👉", "😊"], "Write the number " + n + ".");
        api.speak();
        spot.innerHTML = "";
        spot.style.setProperty("--ink", TR.INKS[round % TR.INKS.length]);
        // the number friend with that many blocks is what the number means
        const pal = api.el("div", { class: "tr__pal", aria: { hidden: "true" }, html: window.JoshArt.numberFriend(n) });
        const b = TR.board({
          strokes: C.STROKES[n], tip: TR.crayon(round),
          onDone(ms) {
            b.el.style.setProperty("--wait", ms + "ms");
            round += 1;
            if (round >= ROUNDS) { api.win({ say: n + "! You wrote your numbers!", after: ms + 1100 }); return; }
            api.roundWin({ say: n + "!" });
            api.nextRound(newRound, ms + 1700);
          },
        });
        b.el.append(pal);
        spot.append(b.el);
      }
      newRound();
    },
  });

  // ---- Duck Pond Stories (acted-out spoken addition — mechanic G) ----
  // The pond PERFORMS a spoken story (a ducks swim in, then b more); the answer
  // is provable by re-counting what's on screen (the profile-legal word problem).
  F.register({
    id: "duck-add", icon: "🦆", title: "Duck Pond Stories", skill: "addition in a story [W]",
    start(api) {
      const L = window.JoshLogic;
      const C = api.C;
      const ROUNDS = 4;
      let round = 0, crew = [];
      // The pond, and in it whoever the story is about: each STORY_ACTORS animal
      // knows its picture (`pic`), and a frog or a duck has one for being counted.
      const water = window.JoshToys.toy("pond", () => "");
      const pond = api.el("div", { class: "pond__water" });
      const scene = api.el("div", { class: "pond__scene", aria: { hidden: "true" } }, [water.el, pond]);
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(scene, chips);
      function newRound() {
        const r = api.fresh(() => L.makeStoryAdd(C.STORY_ACTORS), (x) => x.total);
        pond.innerHTML = ""; crew = [];
        pond.classList.toggle("pond__water--full", r.total > 6);
        const aPart = r.a === 1 ? "one " + (r.actor.one || r.actor.name) + " " + (r.actor.verbOne || r.actor.verb) : numberWord(r.a) + " " + r.actor.name + " " + r.actor.verb;
        const bPart = r.b === 1 ? "Then one more comes!" : "Then " + numberWord(r.b) + " more come!";
        // The story IS the question, so it is the spoken prompt — and 👂 retells it.
        api.setPrompt("Listen to the story — how many " + r.actor.name + "?", ["👂", r.actor.emoji, "🔢"], aPart.charAt(0).toUpperCase() + aPart.slice(1) + " " + (r.actor.where || "in the pond") + ". " + bPart + " How many " + r.actor.name + " now?");
        api.speak();
        // Act it out: a ducks glide in, then b more (a beat later), each counting.
        function addDuck(extra) {
          const t = window.JoshToys.toy("actors", () => r.actor.emoji);
          t.show(r.actor.pic[0]); crew.push(t);
          pond.appendChild(api.el("span", { class: "pond__actor pop" + (extra ? " pond__actor--extra" : ""), aria: { hidden: "true" } }, [t.el]));
        }
        for (let i = 0; i < r.a; i++) addDuck(false);
        let coming = true; // the rest come a moment later, or at once if he already has the answer: then they are all there to be counted
        const arrive = () => { if (coming) for (let i = 0; i < r.b; i++) addDuck(true); coming = false; };
        api.later(arrive, 650);
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", { class: "choice choice--num tap", type: "button", text: String(ch.n), dataset: ch.correct ? { correct: "1" } : {}, aria: { label: String(ch.n) } });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            arrive(); api.fx("splash");
            const all = crew; // counted one by one, and the next story waits until the last of them has been
            all.forEach((t, i) => api.later(() => { const el = t.el.parentNode; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); t.show(r.actor.pic[1]); api.say(String(i + 1)); }, i * 200));
            round += 1;
            if (round >= ROUNDS) api.win({ say: "Yes! " + r.a + " and " + r.b + " make " + r.total + "!" }); else { api.roundWin({ say: r.a + " and " + r.b + " make " + r.total + "!" }); api.nextRound(newRound, 700 + r.total * 200); }
          });
          chips.appendChild(b);
        });
      }
      function numberWord(n) { return ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight"][n] || String(n); }
      newRound();
    },
  });

  // ================= Road to 200 — Set 3, Wave 10 =================
  // ---- How Tall? (measure a thing in unit blocks — mechanic M) ----
  // Stack unit blocks up to the thing's head; the dashed alignment line shows
  // when they're even. The flag clears on the COMPLETING block (piggy-bank law).
  F.register({
    id: "how-tall", icon: "📐", title: "How Tall?", skill: "measure with units [P→W]",
    start(api) {
      const L = window.JoshLogic;
      const THINGS = api.C.TALL_THINGS || [];
      const ROUNDS = 3;
      let round = 0, n = 0, stacked = 0, name = "";
      // Every picture on the sheet is exactly as tall as the next, so --n (how
      // many blocks) makes the giraffe just as high as the blocks that measure it.
      const pic = window.JoshToys.toy("talls", (f) => (THINGS[f] || {}).emoji || "");
      const measure = api.el("div", { class: "tall__measure" });
      const col = api.el("div", { class: "tall__col" });
      const thing = api.el("div", { class: "tall__thing", aria: { hidden: "true" } }, [pic.el]);
      measure.append(col, thing);
      const addBtn = api.el("button", { class: "btn-big tall__add", type: "button" }, ["➕ Add a block"]);
      api.stage.append(measure, addBtn);
      function newRound() {
        const r = api.fresh(() => L.makeHowTall(THINGS), (x) => x.height); n = r.height; stacked = 0;
        col.innerHTML = "";
        // ghost slots show the target height (control of error is visual)
        for (let i = 0; i < n; i++) col.appendChild(api.el("span", { class: "tall__slot" }));
        name = r.thing.name; pic.show(THINGS.indexOf(r.thing));
        measure.style.setProperty("--n", n);
        addBtn.dataset.correct = "1"; addBtn.disabled = false;
        api.setPrompt("Stack blocks to measure the " + r.thing.name + "!", ["📏", "🧱", "👆"], "How many blocks tall is the " + r.thing.name + "? Stack them up!");
        api.speak();
      }
      addBtn.addEventListener("click", () => {
        if (stacked >= n) return;
        const slot = col.children[stacked]; // the column is drawn bottom up, so the first block goes on the ground
        if (slot) {
          const block = window.JoshToys.toy("cube", () => "");
          block.show(stacked); slot.appendChild(block.el);
          slot.style.zIndex = stacked + 1; // a block sits on the bumps of the one below
          slot.classList.add("tall__slot--on", "pop");
        }
        stacked += 1; api.fx("click");
        api.say(String(stacked));
        if (stacked >= n) {
          delete addBtn.dataset.correct; addBtn.disabled = true;
          measure.classList.add("tall__measure--done");
          api.say("The " + name + " is " + stacked + " blocks tall!");
          round += 1;
          if (round >= ROUNDS) { api.win({ say: "You measured them all!", after: 300 }); return; }
          api.roundWin();
          api.nextRound(() => { measure.classList.remove("tall__measure--done"); newRound(); }, 900);
        }
      });
      newRound();
    },
  });
})();
