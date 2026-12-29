// Science & sorting games — a fresh, confidence-building domain for Josh (his
// science skills are all mastered but under-used). One shared tap-to-sort
// mechanic, several category sets. Test contract kept (correct bin = data-correct).
(function () {
  const F = window.JoshFramework;
  const L = window.JoshLogic;
  const C = window.JoshContent || {};
  if (!F || !L) return;

  // Factory: build a "tap the right bin for this item" game from a config.
  function sorter(cfg) {
    F.register({
      id: cfg.id,
      icon: cfg.icon,
      title: cfg.title,
      skill: cfg.skill,
      start(api) {
        const ROUNDS = 6;
        let round = 0;
        const itemEl = api.el("div", { class: "sort__item", aria: { hidden: "true" } });
        const bins = api.el("div", { class: "sort__bins" });
        api.stage.append(itemEl, bins);
        api.mascot(); // a friendly buddy fills the space and reacts to each sort

        function newRound() {
          // Adaptive: once Josh has mastered the easy sort (a clean streak), a
          // harder set kicks in (e.g. a 3-bin variant), so it stops being a 50/50
          // guess — and it eases back to the simple set the moment he stumbles.
          const pool = (api.shouldRamp(2) && cfg.hardSets) ? cfg.hardSets : cfg.sets;
          // a FRESH item: never the one just sorted (the set may change too)
          const { set, r } = api.fresh(() => { const set = api.randItem(pool); return { set, r: L.makeSort(set) }; }, (x) => x.r.item);
          // A rotating multi-domain tile (science-sort runs alive/sink-float/
          // plant-animal) names EACH round's question via the set's own prompt,
          // so a sound-off child knows which sort this is; single-domain tiles
          // just use the game's prompt.
          api.setPrompt(set.prompt || cfg.prompt, set.icons || cfg.icons);
          api.speak();
          itemEl.textContent = r.item;
          itemEl.style.visibility = "";
          itemEl.classList.remove("pop");
          void itemEl.offsetWidth;
          itemEl.classList.add("pop");
          bins.classList.toggle("sort__bins--3", r.bins.length === 3);
          bins.innerHTML = "";
          r.bins.forEach((b, i) => {
            const word = /^[a-z]+$/.test(b.emoji); // letters on the sign need no second copy below it
            const crate = window.JoshToys.crate(b.label, i, api.el("span", { class: word ? "sort__binLetters" : "sort__binIcon", aria: { hidden: "true" }, text: b.emoji }));
            const btn = api.el("button", {
              class: "sort__bin tap", type: "button",
              dataset: i === r.correctIndex ? { correct: "1" } : {}, aria: { label: b.label },
            }, [crate.el, word ? null : api.el("span", { class: "sort__binLabel", text: b.label })].filter(Boolean));
            btn.addEventListener("click", () => {
              if (i === r.correctIndex) {
                btn.classList.add("sort__bin--hit");
                crate.drop(itemEl); api.later(() => api.fx("knock"), 300); // as it lands
                // B#1: say WHY it belongs here, so a correct-by-guess tap still
                // teaches (turns a 50/50 into a little lesson).
                const why = set.bins[r.correctIndex] && set.bins[r.correctIndex].why;
                api.says(r.item, why); // (an owl hoots, and then why it is a night friend)
                round += 1;
                // a beat to SEE it go into the crate
                if (round >= ROUNDS) api.win({ after: 900 });
                else { api.roundWin(); api.nextRound(newRound, 1100); }
              } else api.tryAgain(btn);
            });
            bins.appendChild(btn);
          });
        }
        newRound();
      },
    });
  }

  sorter({ id: "science-sort", icon: "🔬", title: "Alive or Not?", skill: "science sort [M]", sets: C.SORT_SETS, prompt: "Where does it go?", icons: ["👀", "🔬", "👉"] });
  sorter({ id: "color-sort", icon: "🎨", title: "Sort the Colors", skill: "sort by color [M→W]", sets: C.COLOR_SETS, hardSets: C.COLOR_SETS_3, prompt: "Which color bin?", icons: ["👀", "🎨", "👉"] });
  sorter({ id: "law-sort", icon: "🌍", title: "Land, Air, Water", skill: "sort L/A/W [M]", sets: C.LAW_SETS, threeBins: true, prompt: "Land, air, or water?", icons: ["👀", "🌍", "👉"] });
  sorter({ id: "day-night", icon: "🌗", title: "Day or Night?", skill: "sort day/night [M]", sets: C.DAY_NIGHT_SETS, prompt: "Is it day or night?", icons: ["👀", "🌗", "👉"] });
  sorter({ id: "hot-cold", icon: "🌡️", title: "Hot or Cold?", skill: "sort hot/cold [M]", sets: C.HOT_COLD_SETS, prompt: "Is it hot or cold?", icons: ["👀", "🌡️", "👉"] });
  sorter({ id: "magnet-magic", icon: "🧲", title: "Will It Stick?", skill: "magnetic or not [M]", sets: C.MAGNET_SETS, prompt: "Will the magnet grab it?", icons: ["👀", "🧲", "👉"] });
  sorter({ id: "blue-planet", icon: "🌊", title: "Land or Water?", skill: "land & water [M]", sets: C.BLUE_PLANET_SETS, prompt: "Is it land or water?", icons: ["👀", "🌊", "👉"] });
  sorter({ id: "plant-animal", icon: "🌿", title: "Plant or Animal?", skill: "plant vs animal [M]", sets: C.PLANT_ANIMAL_SETS, prompt: "Is it a plant or an animal?", icons: ["👀", "🌿", "🐾"] });
  sorter({ id: "night-friends", icon: "🦉", title: "Awake at Night?", skill: "day/night animals [M]", sets: C.NIGHT_DAY_SETS, prompt: "Awake at night, or in the day?", icons: ["👀", "🌙", "☀️"] });
  sorter({ id: "fast-slow", icon: "🐆", title: "Fast or Slow?", skill: "speed sort [M]", sets: C.FAST_SLOW_SETS, prompt: "Is it fast or slow?", icons: ["👀", "🐆", "🐌"] });
  // Two-Letter Teams (consonant blends st/sn/fr) — a Letters game built on the
  // shared sorter; the bin "why" speaks the blend ("Star starts with s-t!").
  sorter({ id: "blend-sort", icon: "🤝", title: "Two-Letter Teams", skill: "consonant blends [P]", sets: C.BLEND_SETS, threeBins: true, prompt: "Which team starts the word?", icons: ["👂", "🔤", "👉"] });

  // ---- Shape's Real Twin: match a 3D solid to a real object of that shape ----
  // Geometry solids are one of Josh's working edges — and this diversifies the
  // science strand away from tap-a-bin sorters.
  F.register({
    id: "solid-match",
    icon: "🔺",
    title: "Shape's Real Twin",
    skill: "3D solids [W]",
    start(api) {
      const ROUNDS = 5;
      let round = 0;
      const pic = window.JoshToys.toy("solids", (f) => '<svg viewBox="0 0 100 100">' + C.SOLID_SETS[f].svg + "</svg>");
      const solid = api.el("div", { class: "solid__shape", aria: { hidden: "true" } }, [pic.el]);
      const label = api.el("div", { class: "solid__label" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(solid, label, choices);
      api.mascot();

      function newRound() {
        const r = api.fresh(() => L.makeSolidMatch(C.SOLID_SETS), (x) => x.name);
        pic.show(C.SOLID_SETS.findIndex((x) => x.name === r.name)); // the sheet has them in this order
        label.textContent = r.name;
        // ONE spoken question that carries the name. It used to be the generic
        // prompt plus a bare "Ball" in the same breath, and since a line said in
        // the same turn used to cancel the one before it, every round after the
        // first said only "Ball" — the question was never heard.
        api.setPrompt("Which real thing is shaped like " + L.article(r.name) + " " + r.name.toLowerCase() + "?", ["👀", "🔺", "👆"]);
        api.speak();
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice tap", type: "button", text: ch.emoji,
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "object" },
          });
          b.addEventListener("click", () => {
            if (ch.correct) { round += 1; if (round >= ROUNDS) api.win({ say: "That's the shape!" }); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Make an Island (landforms — a gentle [P] "place it, name it") ----
  // A 3×3 top-down map that MATCHES the words: the whole grid starts as the
  // surround (all ocean for an island, all field for a lake) and Josh taps the
  // MIDDLE to place the feature — so the result is literally "land with water
  // ALL AROUND" (island) / "water with land all around" (lake). The middle is
  // the only correct tap ("Tap the middle" is now true); a tap on the water/
  // land around is a soft nudge, never a fail. When the feature lands, the
  // surround ripples ("…all around!"), a friendly picture pops ON the landform,
  // and audio names it. The reveal celebrates the landform you just made and
  // ONLY advances after it has played (so last round's picture never bleeds
  // onto the next round's grid — the old duck-over-mountain bug).
  const LF_CENTER = 4; // the middle of the 3×3 — the feature you place
  F.register({
    id: "landform-maker",
    icon: "🏝️",
    title: "Make an Island",
    skill: "landforms [P]",
    start(api) {
      const LFS = C.LANDFORMS || [];
      if (!LFS.length) return;
      const ROUNDS = 3; // island → lake → island (a short, gentle arc)
      let round = 0, current = null;
      const label = api.el("div", { class: "lf__label" });
      const wrap = api.el("div", { class: "lf__wrap" });
      const grid = api.el("div", { class: "lf__grid" });
      // One picture under nine see-through squares: only sea, then an island in
      // it; only grass, then a lake in it (LANDFORMS, two frames each).
      const land = window.JoshToys.toy("landform", (f) => (LFS[f >> 1] || LFS[0])[f % 2 ? "feature" : "base"]);
      wrap.append(land.el, grid);
      api.stage.append(label, wrap);

      function newRound() {
        current = LFS[round % LFS.length];
        const a = L.article(current.name); // "a Island" → "an Island"
        label.textContent = "Make " + a + " " + current.name + "!";
        api.setPrompt("Make " + a + " " + current.name + "! Tap the middle.", ["👆", "🏝️", "😊"]);
        api.speak();
        grid.innerHTML = "";
        land.show(LFS.indexOf(current) * 2); wrap.classList.remove("lf__wrap--made");
        for (let i = 0; i < 9; i++) {
          const isCenter = i === LF_CENTER;
          const cell = api.el("button", {
            class: "lf__cell tap" + (isCenter ? " lf__cell--target" : ""), type: "button",
            dataset: isCenter ? { correct: "1" } : {},
            aria: { label: isCenter ? "middle" : "around" },
          });
          cell.addEventListener("click", () => {
            if (!isCenter) { api.tryAgain(cell); return; } // the water/land around: gentle nudge to the middle
            if (cell.dataset.done) return;
            cell.dataset.done = "1"; delete cell.dataset.correct; cell.classList.remove("lf__cell--target");
            // The island comes up out of the sea (or the lake in the grass), and what is all around it lights up.
            land.show(LFS.indexOf(current) * 2 + 1); api.fx("splash"); wrap.classList.add("lf__wrap--made");
            land.el.classList.remove("pop"); void land.el.offsetWidth; land.el.classList.add("pop");
            grid.querySelectorAll(".lf__cell").forEach((c, ci) => {
              if (ci === LF_CENTER) return;
              c.classList.remove("lf__around--pulse"); void c.offsetWidth; c.classList.add("lf__around--pulse");
            });
            api.say(current.say);
            round += 1;
            if (round >= ROUNDS) { api.win({ say: "You made all the landforms!" }); return; }
            api.roundWin();
            // Let the reveal celebrate THIS landform, THEN build the next round.
            api.nextRound(newRound, 1000);
          });
          grid.appendChild(cell);
        }
      }
      newRound();
    },
  });

  // ---- Find the Shape (2D plane shapes → a real-world object) ----
  // Plane shapes / geometry cabinet is a working edge; this parallels the 3D
  // solid-match with flat shapes.
  F.register({
    id: "plane-shape",
    icon: "🔷",
    title: "Find the Shape",
    skill: "plane shapes [W]",
    start(api) {
      const ROUNDS = 5;
      let round = 0;
      const shapeEl = api.el("div", { class: "solid__shape art-fill", aria: { hidden: "true" } });
      const label = api.el("div", { class: "solid__label" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(shapeEl, label, choices);
      api.mascot();

      function newRound() {
        const r = api.fresh(() => L.makeSolidMatch(C.PLANE_SHAPES), (x) => x.name);
        shapeEl.innerHTML = window.JoshArt.plastic(r.svg, "#4fb3f2");
        label.textContent = r.name;
        // One spoken question carrying the name (see Shape's Real Twin above).
        api.setPrompt("Which real thing is shaped like " + L.article(r.name) + " " + r.name.toLowerCase() + "?", ["👀", "🔷", "👆"]);
        api.speak();
        choices.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice tap", type: "button", text: ch.emoji,
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "object" },
          });
          b.addEventListener("click", () => {
            if (ch.correct) { round += 1; if (round >= ROUNDS) api.win({ say: "That's the shape!" }); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- The continents as map pieces: their real outlines (scripts/map-shapes.js,
  // the map Fly Around the World draws), each a thick wooden piece in its
  // Montessori color. `piece` is one on its own, on the sea; `worldBoard` is all
  // seven where they belong, every animal at home and the asked one's bigger.
  const LAND = {};
  function land(id) {
    if (LAND[id]) return LAND[id];
    const svg = ((window.JoshMaps || {}).WORLD_MAP || { svg: "" }).svg;
    const m = new RegExp('<path data-region="' + id + '"[^>]*>').exec(svg);
    const parts = m ? / d="([^"]+)"/.exec(m[0])[1].split("M").filter(Boolean) : [];
    const spans = parts.map((p) => {
      const n = p.match(/-?[\d.]+/g).map(Number), xs = n.filter((v, i) => i % 2 === 0), ys = n.filter((v, i) => i % 2);
      return { d: "M" + p, n: n.length, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    });
    const big = spans.slice().sort((a, b) => b.n - a.n)[0];
    // the tip of Siberia is over the date line, on the map's other edge: true on the board, not part of the piece
    const near = spans.filter((s) => Math.abs(s.x0 - big.x0) < 130);
    const x = Math.min(...near.map((s) => s.x0)), y = Math.min(...near.map((s) => s.y0));
    LAND[id] = { d: near.map((s) => s.d).join(""), all: spans.map((s) => s.d).join(""), x, y, w: Math.max(...near.map((s) => s.x1)) - x, h: Math.max(...near.map((s) => s.y1)) - y };
    return LAND[id];
  }
  function wood(d, color, thick, rim) {
    const side = window.JoshArt.shade(color, -0.34), on = (c, w) => ' fill="' + c + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linejoin="round"';
    return '<path d="' + d + '" transform="translate(0 ' + (thick * 1.7).toFixed(2) + ')" fill="#12507a" fill-opacity="0.28" stroke="#12507a" stroke-opacity="0.28" stroke-width="' + (thick * 1.2).toFixed(2) + '" stroke-linejoin="round"/>' +
      (rim ? '<path d="' + d + '"' + on("#ffffff", (thick * 2.6).toFixed(2)) + "/>" : "") +
      [1, 0.66, 0.33].map((k) => '<path d="' + d + '" transform="translate(0 ' + (thick * k).toFixed(2) + ')"' + on(side, "0.9") + "/>").join("") +
      '<path d="' + d + '"' + on(color, "0.9") + "/>" + '<path d="' + d + '" fill="url(#jart-lit) none"/>';
  }
  // Antarctica on its own is drawn from above the South Pole, round as it is on a globe
  // (on the flat world it is a strip along the bottom edge: true on the board, no shape at all on a card)
  function piece(k) {
    const above = k.region === "an" && (((window.JoshMaps || {}).WORLD_MAP || {}).polar || {}).an;
    const l = above ? { d: above, x: 5, y: 5, w: 90, h: 90 } : land(k.region), size = Math.max(l.w, l.h * 1.05), pad = size * 0.09, t = size * 0.045;
    return '<svg viewBox="' + [l.x + l.w / 2 - size / 2 - pad, l.y + l.h / 2 - size / 2 - pad + t, size + 2 * pad, size + 2 * pad].map((v) => v.toFixed(1)).join(" ") + '" aria-hidden="true">' + wood(l.d, k.color, t) + "</svg>";
  }
  function worldBoard(conts, home) {
    const spots = ((window.JoshMaps || {}).WORLD_MAP || { spots: {} }).spots;
    const at = (k) => { const p = spots[k.region] || [50, 50]; return [p[0] * 3.4, p[1] * 4]; };
    const face = (k, size) => { const [x, y] = at(k); return '<text x="' + x.toFixed(1) + '" y="' + (y + size * 0.36).toFixed(1) + '" font-size="' + size + '" text-anchor="middle">' + k.animal + "</text>"; };
    const order = conts.filter((k) => k !== home).concat(home ? [home] : []);
    return '<svg viewBox="32 104 300 192" aria-hidden="true">' + order.map((k) => wood(land(k.region).all, k.color, 2.4, k === home)).join("") +
      order.map((k) => face(k, k === home ? 28 : 16)).join("") + "</svg>";
  }

  // ---- Animal Homes (single-continent identification — no on-map giveaway) ----
  // Harder than "Where Do They Live?": the animal is shown ALONE, and each chip
  // is ONE continent, the piece itself, so the child must know where the animal
  // lives and know that place by its shape.
  F.register({
    id: "continent-home",
    icon: "🗺️",
    title: "Animal Homes",
    skill: "continents / geography [W]",
    start(api) {
      const CONTS = C.CONTINENTS || [];
      const ROUNDS = 6;
      let round = 0;
      const animalEl = api.el("div", { class: "geo__animal geo__animal--alone", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(animalEl, chips);

      function newRound() {
        const r = api.fresh(() => L.makeContinentMatch(CONTS), (x) => x.animal);
        animalEl.textContent = r.animal;
        api.setPrompt("Where does it live? Find its home!", ["👀", "🗺️", "👆"]);
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice geo__chip tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name }, html: piece(CONTS.find((c) => c.name === ch.name)),
          });
          b.addEventListener("click", () => {
            if (ch.correct) { b.appendChild(api.el("span", { class: "geo__here pop", aria: { hidden: "true" } }, [r.animal])); api.say(ch.name); round += 1; if (round >= ROUNDS) api.win({ say: "You know where they live!" }); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Where Do They Live? (continents — his #1 geography working edge) ----
  // A friendly Montessori-colored world map. Each animal sits on its home
  // continent (self-checking); tap the chip whose color matches that continent.
  F.register({
    id: "continent-match",
    icon: "🐨",
    title: "Where Do They Live?",
    skill: "continents / geography [W]",
    start(api) {
      const CONTS = C.CONTINENTS || [];
      const ROUNDS = 6;
      let round = 0;
      const animalEl = api.el("div", { class: "geo__animal", aria: { hidden: "true" } });
      const mapWrap = api.el("div", { class: "geo__map", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(animalEl, mapWrap, chips);

      function newRound() {
        const r = api.fresh(() => L.makeContinentMatch(CONTS), (x) => x.animal);
        mapWrap.innerHTML = worldBoard(CONTS, CONTS[r.targetIndex]);
        animalEl.textContent = r.animal;
        api.setPrompt("Where does it live? Tap its home!", ["👀", "🌍", "👆"]);
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice geo__chip tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name }, html: piece(CONTS.find((c) => c.name === ch.name)),
          });
          b.addEventListener("click", () => {
            if (ch.correct) { api.say(ch.name); round += 1; if (round >= ROUNDS) api.win({ say: "You know your continents!" }); else { api.roundWin(); api.nextRound(newRound); } }
            else api.tryAgain(b);
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- 🎨 Mix It! Paint Lab (real color mixing — cause→effect magic) ----
  // Pour pot A, pour pot B (the strict data-correct chain), the bowl swirls
  // into the NEW color, then "What did we make?" — 3 color choices, each a
  // real mixable color. Truth table lives in content.js MIXES.
  F.register({
    id: "color-mix",
    icon: "🌈",
    title: "Mix It!",
    skill: "color mixing [P]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [], r = null, step = 0;
      const bench = api.el("div", { class: "mix__bench" });
      // the tins and the bowl come in every paint there is (toys.js, in this order)
      const PAINTS = ["red", "yellow", "blue", "white", "orange", "green", "purple", "pink"];
      const dab = (hex) => '<span class="mix__paint" style="background:' + hex + '"></span>';
      const tin = (paint) => { const t = window.JoshToys.toy("paints", () => dab(paint.hex)); t.show(PAINTS.indexOf(paint.name)); return t.el; };
      const inBowl = window.JoshToys.toy("mixbowl", (f) => (f ? dab([].concat(...C.MIXES.map((m) => [m.a, m.b, m.out])).find((x) => x.name === PAINTS[f - 1]).hex) : "🥣"));
      const bowl = api.el("div", { class: "mix__bowl", aria: { hidden: "true" } }, [inBowl.el]);
      const choices = api.el("div", { class: "choices choices--3 mix__choices", hidden: "" });
      api.stage.append(bench, bowl, choices);

      function newRound() {
        r = L.makeColorMix(C.MIXES, undefined, asked);
        asked.push(r.idx);
        step = 0;
        api.setPrompt("Pour the paints — what will they make?", ["🎨", "💧", "🌈"], "Pour the " + r.mix.a.name + " paint!");
        api.speak();
        inBowl.show(0);
        bowl.classList.remove("mix__bowl--swirl");
        choices.hidden = true;
        choices.innerHTML = ""; // last round's chips (the old answer still flagged) go with it
        bench.innerHTML = "";
        // Either pot may be poured first (order can't be "wrong" — no-fail law);
        // data-correct simply rides whichever pot hasn't been poured yet so the
        // harness always has a valid next tap.
        [r.mix.a, r.mix.b].forEach((pot, i) => {
          const b = api.el("button", {
            class: "mix__pot tap", type: "button",
            dataset: i === 0 ? { correct: "1" } : {}, aria: { label: pot.name + " paint" },
          }, [tin(pot)]);
          b.addEventListener("click", () => {
            if (b.dataset.done || step >= 2) return;
            b.dataset.done = "1"; delete b.dataset.correct;
            b.classList.add("mix__pot--poured");
            api.fx("pour");
            if (step === 0) {
              step = 1;
              inBowl.show(PAINTS.indexOf(pot.name) + 1); // the first color fills the bowl
              const otherPot = [...bench.querySelectorAll(".mix__pot")].find((p) => !p.dataset.done);
              if (otherPot) otherPot.dataset.correct = "1";
              api.say("Now pour the " + (i === 0 ? r.mix.b.name : r.mix.a.name) + "!");
            } else {
              step = 2;
              inBowl.show(PAINTS.indexOf(r.mix.out.name) + 1); // the mix reveals itself
              bowl.classList.add("mix__bowl--swirl");
              api.say("Look! What color did we make?");
              choices.hidden = false;
              choices.innerHTML = "";
              r.choices.forEach((ch) => {
                const cb = api.el("button", {
                  class: "choice mix__chip tap", type: "button",
                  dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name },
                }, [tin(ch)]);
                cb.addEventListener("click", () => {
                  if (!ch.correct) { api.tryAgain(cb); return; }
                  cb.classList.add("pop");
                  round += 1;
                  if (round >= ROUNDS) api.win({ say: r.mix.a.name + " and " + r.mix.b.name + " make " + r.mix.out.name + "! You're a paint scientist!" });
                  else { api.roundWin({ say: r.mix.a.name + " and " + r.mix.b.name + " make " + r.mix.out.name + "!" }); api.nextRound(newRound); }
                });
                choices.appendChild(cb);
              });
            }
          });
          bench.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- 🛁 Sink or Float? (predict → then SEE the answer — the science method) ----
  // Josh predicts by tapping ⬇️ or ⬆️; the item then plops into the tub and
  // sinks to the bottom or bobs on top — the water itself confirms the truth.
  F.register({
    id: "sink-float",
    icon: "🛁",
    title: "Sink or Float?",
    skill: "sink vs float [M] — predict & test",
    start(api) {
      const ROUNDS = 5;
      let round = 0, r = null;
      const tub = api.el("div", { class: "tub", aria: { hidden: "true" } }, [window.JoshToys.toy("tank", () => "🛁").el]);
      const floater = api.el("span", { class: "tub__item" });
      const water = api.el("div", { class: "tub__water" });
      tub.append(floater, water);
      const bins = api.el("div", { class: "choices choices--2 tub__choices" });
      api.stage.append(tub, bins);

      function newRound() {
        r = api.fresh(() => L.makeSinkFloat(C.SINK_FLOAT_SET), (x) => x.item);
        api.setPrompt("Will it sink or float?", ["👀", "🛁", "🤔"]);
        api.speak();
        floater.textContent = r.item;
        floater.className = "tub__item"; // reset position (above the water)
        bins.innerHTML = "";
        [{ key: "sink", label: "Sinks", emoji: "⬇️" }, { key: "float", label: "Floats", emoji: "⬆️" }].forEach((opt) => {
          const b = api.el("button", {
            class: "choice tub__guess tap", type: "button",
            dataset: opt.key === r.answer ? { correct: "1" } : {}, aria: { label: opt.label },
          }, [opt.emoji]);
          b.addEventListener("click", () => {
            if (opt.key !== r.answer) { api.tryAgain(b); return; }
            // The experiment: drop it in and let the water show the answer.
            floater.classList.add(r.answer === "sink" ? "tub__item--sink" : "tub__item--float"); api.later(() => api.fx("splash"), 200);
            api.say(r.why);
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You tested them all, scientist!", after: 650 });
            else { api.roundWin(); api.nextRound(newRound, 950); }
          });
          bins.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- 🐣 Mama & Baby (match each baby animal to its mama) ----
  F.register({
    id: "mama-baby",
    icon: "🐣",
    title: "Mama & Baby",
    skill: "baby animals [M]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [], r = null;
      const babyEl = api.el("div", { class: "mb__baby", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(babyEl, chips);
      api.mascot();

      function newRound() {
        r = L.makeMamaBaby(C.MAMA_BABY, undefined, asked);
        asked.push(r.idx);
        api.setPrompt("Who is the mama?", ["🐣", "👀", "💞"], "I'm a " + r.pair.babyName + "! Where's my mama?");
        api.says(r.pair.baby, api.speak, { young: true }); // a little voice calls…
        babyEl.textContent = r.pair.baby;
        babyEl.classList.remove("pop"); void babyEl.offsetWidth; babyEl.classList.add("pop");
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice mb__mama tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: ch.name },
          }, [ch.emoji]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            // The nuzzle: baby hops over to its mama + hearts.
            b.classList.add("mb__mama--nuzzle");
            const heart = api.el("span", { class: "mb__heart", text: "💞", aria: { hidden: "true" } });
            b.appendChild(heart);
            setTimeout(() => heart.remove(), 1100);
            round += 1;
            api.says(ch.emoji, "The " + r.pair.babyName + "'s mama is the " + ch.name + "!"); // …and its mama answers
            if (round >= ROUNDS) api.win({ say: "Every baby found its mama!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Who Says Moo? (match the sound to its animal) [M] ----
  // The sound word is one of the few CHILD-facing words in the app — deliberate,
  // because he decodes 3-4 letter words. Sounds unique, animals unique.
  F.register({
    id: "animal-sounds",
    icon: "🐮",
    title: "Who Says Moo?",
    skill: "animal sounds [M]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [], r = null;
      const items = (C.ANIMAL_SOUNDS || []).map((s) => ({ q: s.sound, a: s.animal, name: s.name }));
      const call = (it, words) => api.says(it.a, words); // MOO is the word he reads, and what the cow really says
      const bubble = api.el("div", { class: "sound__bubble" });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(bubble, chips);
      function newRound() {
        r = L.makePairPick(items, undefined, asked);
        asked.push(r.idx);
        const mine = r;
        api.setPrompt("Who says " + r.item.q + "?", ["🔊", "🐾", "👉"]);
        api.speak();
        api.later(() => { if (r === mine) call(mine.item); }, 2600); // the question, and then the animal itself (an iPhone turns everything else down for a second after it speaks)
        bubble.textContent = r.item.q;
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice tap", type: "button",
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "animal" },
          }, [ch.a]);
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); call(items.find((x) => x.a === ch.a)); return; } // …and that one says what IT says
            // the animal first, then the words, then the next question
            const it = r.item;
            call(it, "The " + it.name + " says " + it.q + "!"); r = null;
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know all the animal sounds!", after: 2400 });
            else { api.roundWin(); api.nextRound(newRound, 2400); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ================= Road to 140 — Wave 4 =================

  // ---- Who Eats This? (animal diets) ----
  // Show a food; tap the animal that eats it. Distractors are animals that do
  // NOT eat this food (the no-distractor-is-also-correct rule, generalized).
  F.register({
    id: "who-eats",
    icon: "🍌",
    title: "Who Eats This?",
    skill: "animal diets [M]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [];
      const food = api.el("div", { class: "eats__food", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(food, chips);
      function newRound() {
        const r = L.makeWhoEats(C.FOOD_EATERS, undefined, asked); asked.push(r.idx);
        food.textContent = r.food.food;
        api.setPrompt("Who eats " + r.food.say + "?", ["🍽️", "🐾", "👉"]);
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice tap", type: "button", text: ch.animal,
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "animal" },
          });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            api.says(ch.animal, "Yes! " + r.food.say + " — yum!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know what everyone eats!" });
            else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ---- Simon Says: Touch! (body vocabulary) ----
  // A friend figure with five big zone buttons. "Touch the KNEE!" — tap the
  // right zone (each zone wears its emoji, so it works with sound off too).
  F.register({
    id: "body-parts",
    icon: "🙋",
    title: "Simon Says: Touch!",
    skill: "body words [M]",
    start(api) {
      const ROUNDS = 5;
      let round = 0, asked = [];
      const parts = C.BODY_PARTS || [];
      const wrap = api.el("div", { class: "body__wrap" });
      // Josh, from his hair to his shoes, and each part does something when it is
      // touched: a nod, a wave, a tickle, a knee up, a kick (toys.js "simon").
      const DOES = ["head", "hand", "tummy", "knee", "foot"];
      const fig = window.JoshToys.toy("simon", () => "");
      fig.el.classList.add("body__fig");
      wrap.appendChild(fig.el);
      api.stage.append(wrap);
      const zones = parts.map((p) => {
        const b = api.el("button", {
          class: "body__zone tap", type: "button",
          aria: { label: p.label },
        });
        b.style.left = p.x + "%"; b.style.top = p.y + "%";
        b.__key = p.key;
        wrap.appendChild(b);
        return b;
      });
      function newRound() {
        const r = L.makePartPick(parts, undefined, asked); asked.push(r.correctIdx);
        api.setPrompt("Simon says: touch the " + r.part.label + "!", [r.part.emoji, "🙋", "👆"]);
        api.speak();
        fig.show(0);
        zones.forEach((b) => {
          b.classList.remove("body__zone--hit");
          if (b.__key === r.part.key) b.dataset.correct = "1"; else delete b.dataset.correct;
        });
        zones.forEach((b) => {
          b.onclick = () => {
            if (b.__key !== r.part.key) { api.tryAgain(b); return; }
            b.classList.add("body__zone--hit"); delete b.dataset.correct;
            fig.show(DOES.indexOf(b.__key) + 1);
            api.say("You found your " + r.part.label + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know all your body parts!" });
            else { api.roundWin(); api.nextRound(newRound, 1000); }
          };
        });
      }
      newRound();
    },
  });

  // ================= Road to 180 — Set 2, Wave 5 =================
  // A tiny shared builder for "show a big picture, tap the right one of 3 chips"
  // pick games (five-senses, weather-clues, who-lives-here) — all makePairPick.
  function pickGame(cfg) {
    F.register({
      id: cfg.id, icon: cfg.icon, title: cfg.title, skill: cfg.skill,
      start(api) {
        const ROUNDS = 4;
        let round = 0, asked = [], r = null;
        const big = api.el("div", { class: "pick__big" + (cfg.wide ? " pick__big--pic" : ""), aria: { hidden: "true" } });
        const chips = api.el("div", { class: "choices choices--3" });
        api.stage.append(big, chips);
        api.mascot();
        function newRound() {
          r = L.makePairPick(cfg.items, undefined, asked); asked.push(r.idx);
          window.JoshToys.show(big, cfg.big(r.item), cfg.wide);
          api.setPrompt(cfg.prompt(r.item), cfg.icons(r.item));
          api.speak();
          chips.innerHTML = "";
          r.choices.forEach((ch) => {
            const b = api.el("button", {
              class: "choice tap", type: "button", text: ch.a,
              dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "answer" },
            });
            b.addEventListener("click", () => {
              if (!ch.correct) { api.tryAgain(b); return; }
              api.says(r.item.a, cfg.win(r.item));
              round += 1;
              if (round >= ROUNDS) api.win({ say: cfg.done }); else { api.roundWin(); api.nextRound(newRound); }
            });
            chips.appendChild(b);
          });
        }
        newRound();
      },
    });
  }

  // Five Senses — the SENSE is named, the BODY PART is the answer (1:1).
  pickGame({
    id: "five-senses", icon: "👂", title: "See, Hear, Smell!", skill: "the five senses [M]",
    items: (C.SENSES || []),
    big(item) {
      const things = (C.SENSE_THINGS || []).filter((t) => t.sense === item.q);
      return things.length ? things[0].thing : "🌟";
    },
    prompt: (item) => "Which part of you can " + item.q + "?",
    icons: (item) => ["👀", item.a, "👉"],
    win: (item) => "You " + item.q + " with your " + item.name + "!",
    done: "You know your five senses!",
  });

  // What Made This? — effect → its single unambiguous cause.
  pickGame({
    id: "weather-clues", icon: "🌦️", title: "What Made This?", skill: "cause inference [W]",
    items: (C.WEATHER_CLUES || []),
    big: (item) => item.q,
    prompt: (item) => item.ask,
    icons: (item) => [item.q, "❓", "🌦️"],
    win: (item) => item.tell,
    done: "You're a weather detective!",
  });

  // Whose Home Is This? — structure → dweller.
  pickGame({
    id: "who-lives-here", icon: "🏠", title: "Whose Home Is This?", skill: "animal homes [M]",
    items: (C.ANIMAL_HOMES2 || []),
    big: (item) => item.q, wide: true,
    prompt: (item) => "Who lives in " + item.name + "?",
    icons: () => ["🏠", "❓", "🐾"],
    win: (item) => L.article(item.who) + " " + item.who + " lives in " + item.name + "!",
    done: "You found everyone's home!",
  });

  // Who Uses This? — community helpers; no distractor also uses the tool.
  F.register({
    id: "helper-tools",
    icon: "👩‍🚒",
    title: "Who Uses This?",
    skill: "community helpers [M]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [];
      const tool = api.el("div", { class: "pick__big", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(tool, chips);
      function newRound() {
        const r = L.makeHelperTool(C.HELPER_TOOLS, undefined, asked); asked.push(r.idx);
        tool.textContent = r.item.tool;
        api.setPrompt("Who uses " + r.item.toolName + " at work?", [r.item.tool, "🧑‍💼", "👉"], "Who uses " + r.item.toolName + "?");
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", {
            class: "choice tap", type: "button", text: ch.helper,
            dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "helper" },
          });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            api.say("The " + r.item.helperName + " uses " + r.item.toolName + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know your helpers!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
      api.mascot(); // the buddy fills the empty phone below the play (iPhone 17 Pro pass)
    },
  });

  // ================= Road to 180 — Set 2, Wave 8 =================
  // ---- Grow a Flower (plant needs, ordered ritual) ----
  // Each growth stage needs WATER then SUN (the flag alternates). Three full
  // water→sun cycles carry the plant seed → sprout → bud → flower. Pure ritual +
  // transformation teaches "plants need water and sunlight."
  F.register({
    id: "plant-care", icon: "🌱", title: "Grow a Flower", skill: "plant needs [M]",
    start(api) {
      const STAGES = ["🌱", "🌿", "🌷", "🌻"]; // seed → sprout → bud → flower
      const SUPPLIES = [
        { key: "water", emoji: "💧", say: "Water!" },
        { key: "sun", emoji: "☀️", say: "Sunshine!" },
      ];
      let stage = 0, need = "water";
      // Two frames to a stage, dry and just watered, then the flower (toys.js).
      const pic = window.JoshToys.toy("flower", (f) => STAGES[Math.floor(f / 2)]);
      const pot = api.el("div", { class: "plant__pot", aria: { hidden: "true" } }, [pic.el]);
      const row = api.el("div", { class: "choices choices--2 plant__supplies" });
      api.stage.append(pot, row);
      window.JoshToys.place("garden", api.stage);
      const btns = SUPPLIES.map((s) => {
        const b = api.el("button", { class: "choice plant__supply tap", type: "button", text: s.emoji, aria: { label: s.key }, dataset: { key: s.key } });
        b.addEventListener("click", () => {
          if (s.key !== need) { api.tryAgain(b); api.say("It needs " + need + " first!"); return; }
          b.classList.remove("plant__supply--use"); void b.offsetWidth; b.classList.add("plant__supply--use");
          api.say(s.say); api.fx(s.key === "water" ? "pour" : "twinkle");
          if (need === "water") { pic.show(stage * 2 + 1); need = "sun"; flag(); return; }
          // completed a water→sun cycle: the plant grows
          stage += 1;
          pic.show(Math.min(stage, STAGES.length - 1) * 2);
          pot.classList.remove("pop"); void pot.offsetWidth; pot.classList.add("pop");
          need = "water";
          if (stage >= STAGES.length - 1) { flag(true); api.win({ say: "You grew a beautiful flower! Plants need water and sunshine." }); return; }
          api.roundWin();
          flag();
        });
        row.appendChild(b);
        return b;
      });
      function flag(done) {
        btns.forEach((b) => { if (!done && b.dataset.key === need) b.dataset.correct = "1"; else delete b.dataset.correct; });
      }
      api.setPrompt("Give the plant water, then sunshine!", ["💧", "☀️", "🌻"]);
      api.speak();
      flag();
    },
  });

  // ================= Road to 200 — Set 3, Wave 9 =================
  // ---- Baby to Big! (life cycles — reuses the story-order machinery) ----
  F.register({
    id: "life-cycle", icon: "🐛", title: "Baby to Big!", skill: "life cycles [W]",
    start(api) {
      const ROUNDS = 3, asked = [];
      let round = 0, step = 0;
      const track = api.el("div", { class: "story__track" });
      const choices = api.el("div", { class: "choices choices--3" });
      api.stage.append(track, choices);
      api.mascot();
      function newRound() {
        const r = L.makeStoryOrder(C.LIFE_CYCLES, undefined, asked);
        asked.push(r.idx);
        step = 0;
        api.setPrompt("Put it in order — baby to big!", ["👶", "➡️", "👨"], "Put the " + r.name + " in order, from baby to big!");
        api.speak();
        track.innerHTML = ""; track.style.setProperty("--n", r.order.length);
        choices.className = "choices choices--" + (r.order.length === 4 ? "2 choices--stages" : 3); // four stages: two and two
        for (let i = 0; i < r.order.length; i++) track.appendChild(api.el("span", { class: "story__slot", aria: { hidden: "true" } }, [String(i + 1)]));
        choices.innerHTML = "";
        r.tiles.forEach((tile) => {
          const b = api.el("button", {
            class: "choice tap", type: "button",
            dataset: tile.rank === 0 ? { correct: "1" } : {}, aria: { label: "stage" },
          });
          window.JoshToys.show(b, tile.emoji);
          b.addEventListener("click", () => {
            if (tile.rank === step) {
              b.disabled = true; b.classList.add("choice--used"); delete b.dataset.correct;
              window.JoshToys.show(track.children[step], tile.emoji); api.fx("knock", { gain: 0.6 }); step += 1;
              if (step >= r.tiles.length) {
                round += 1;
                if (round >= ROUNDS) api.win({ say: "You know how things grow!" }); else { api.roundWin(); api.nextRound(newRound); }
              } else {
                [...choices.children].forEach((c, idx) => { if (!c.disabled && r.tiles[idx].rank === step) c.dataset.correct = "1"; else if (!c.disabled) delete c.dataset.correct; });
              }
            } else api.tryAgain(b);
          });
          choices.appendChild(b);
        });
      }
      newRound();
    },
  });

  // ---- Fur, Feathers, Scales (animal-coverings sorter via the factory) ----
  sorter({ id: "animal-coats", icon: "🪶", title: "Fur, Feathers, Scales", skill: "animal coverings [M]", sets: C.COAT_SETS, threeBins: true, prompt: "Fur, feathers, or scales?", icons: ["🐻", "🐦", "🐟"] });

  // ---- Where Does It Come From? (food origins — reuses the helper-tool shape) ----
  F.register({
    id: "food-from", icon: "🥛", title: "Where Does It Come From?", skill: "food origins [M]",
    start(api) {
      const ROUNDS = 4;
      let round = 0, asked = [];
      const foodEl = api.el("div", { class: "sort__item", aria: { hidden: "true" } });
      const chips = api.el("div", { class: "choices choices--3" });
      api.stage.append(foodEl, chips);
      api.mascot();
      function newRound() {
        const r = L.makeHelperTool(C.FOOD_FROM, undefined, asked); asked.push(r.idx);
        foodEl.textContent = r.item.tool; foodEl.classList.remove("pop"); void foodEl.offsetWidth; foodEl.classList.add("pop");
        api.setPrompt("Where does " + r.item.toolName + " come from?", ["🤔", r.item.tool, "👉"]);
        api.speak();
        chips.innerHTML = "";
        r.choices.forEach((ch) => {
          const b = api.el("button", { class: "choice tap", type: "button", text: ch.helper, dataset: ch.correct ? { correct: "1" } : {}, aria: { label: "source" } });
          b.addEventListener("click", () => {
            if (!ch.correct) { api.tryAgain(b); return; }
            api.say(r.item.toolName + " comes from " + r.item.helperName + "!");
            round += 1;
            if (round >= ROUNDS) api.win({ say: "You know where food comes from!" }); else { api.roundWin(); api.nextRound(newRound); }
          });
          chips.appendChild(b);
        });
      }
      newRound();
    },
  });
})();
