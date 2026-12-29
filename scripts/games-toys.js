// Gentle cause->effect toys (confidence / calm). No win state — pure play.
(function () {
  const F = window.JoshFramework;
  if (!F) return;

  // "Say hi to the animals" — tap the giant card: it celebrates and a brand-new
  // animal pops in (never the same twice in a row). No wrong move, no timer.
  F.register({
    id: "animals",
    icon: "🐾",
    title: "Hi, Animals!",
    skill: "hello / confidence [M]",
    start(api) {
      const C = api.C;
      let idx = api.randInt(0, C.ANIMALS.length - 1);
      api.setPrompt("Tap the animal to say hi!", ["👉", "🐾", "🎉"]);

      // The animal itself: picture 0 looks at him, picture 1 waves back. A tap
      // says hi to THIS one; when it has waved, the next one comes along.
      const pic = window.JoshToys.toy("hello", (f) => C.ANIMALS[f >> 1].emoji);
      const name = api.el("span", { class: "animal__name" });
      const card = api.el("button", {
        class: "animal-card tap", type: "button",
        dataset: { toy: "1" }, aria: { label: "animal" },
      }, [api.el("span", { class: "animal__pic", aria: { hidden: "true" } }, [pic.el]), name]);

      function show(i, wave) {
        pic.show(i * 2 + (wave ? 1 : 0));
        name.textContent = C.ANIMALS[i].name;
        card.setAttribute("aria-label", C.ANIMALS[i].name);
      }
      function next() { idx = api.pickIndex(C.ANIMALS.length, idx); }
      show(idx);

      // Endless toy, but it's still collectible: after a few friendly hellos Josh
      // earns this game's sticker ONCE (api.win), then keeps playing forever. So
      // every tile in the Sticker Book can be filled — no permanently-empty slot.
      let hellos = 0, won = false, waved = 0;
      card.addEventListener("click", () => {
        api.tickPlay();
        // tapped again while it is still waving: the next one says hi at once
        if (waved) next();
        const mine = waved = hellos + 1;
        show(idx, true);
        card.classList.remove("animal-card--hi", "animal-card--new");
        void card.offsetWidth;
        card.classList.add("animal-card--hi");
        hellos += 1;
        const a = C.ANIMALS[idx];
        if (a.voice) api.fx(a.voice);
        // A few taps (not a timer) earns the sticker — kept low because Josh plays
        // these endless toys in short bursts, so the win must land fast.
        if (hellos === 4 && !won) { won = true; api.win({ say: a.hi + " You said hi to so many animals! Yay!" }); }
        else {
          api.roundWin();
          // the animal first, then the words (unless he has gone on to another)
          api.later(() => { if (waved === mine) api.say("Hi, " + a.name + "! " + a.hi); }, a.voice ? 900 : 0);
        }
        api.later(() => {
          if (waved !== mine) return; // he has said hi to another since
          waved = 0; next(); show(idx);
          card.classList.remove("animal-card--hi"); card.classList.add("animal-card--new");
        }, 1500);
      });

      api.stage.appendChild(card);
    },
  });
})();
