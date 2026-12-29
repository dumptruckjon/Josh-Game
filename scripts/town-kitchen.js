// 🍳 Little Kitchen — the second New World (PLAN_TOWN.md §3): Josh cooks from
// PICTURE recipes. A recipe card shows each step as a picture and a count
// (🍓 ×3); he taps the right thing on the counter that many times, the bowl or
// pan changes with every tap, and the dish is served to a friend who says yum.
// Counting, sequencing and following a recipe (Montessori practical life).
// Grandma's dumplings count in CHINESE (一 二 三 …) and she says 好吃.
//
// A recipe is DATA (steps: a tool and how many taps); one engine plays them
// all through the New Worlds shell: api.next marks the tool to tap, a wrong
// tool wiggles and says which one comes next.

(function (global) {
  "use strict";
  const T = global.Town;
  if (!T) return;
  const doc = global.document;
  const el = (tag, cls, html) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  // What is on the counter. `say` is how a step names it ("three strawberries").
  const TOOLS = {
    straw: { pic: "🍓", label: "Strawberries", one: "strawberry", many: "strawberries", add: "🍓" },
    banana: { pic: "🍌", label: "Bananas", one: "banana", many: "bananas", add: "🍌" },
    grape: { pic: "🍇", label: "Grapes", one: "bunch of grapes", many: "bunches of grapes", add: "🍇" },
    egg: { pic: "🥚", label: "Eggs", one: "egg", many: "eggs", add: "🥚" },
    milk: { pic: "🥛", label: "Milk", one: "cup of milk", many: "cups of milk", add: "🥛" },
    flour: { pic: "🌾", label: "Flour", one: "scoop of flour", many: "scoops of flour", add: "🌾" },
    spoon: { pic: "🥄", label: "Spoon", one: "stir with the spoon", say1: "a stir with the spoon", act: "stir", verb: "give it" },
    pan: { pic: "🍳", label: "Pan", one: "pancake", many: "pancakes", act: "cook", verb: "cook" },
    dough: { pic: "⚪", label: "Dumpling skins", one: "dumpling skin", say1: "the dumpling skins", act: "skins", verb: "lay out" },
    fill: { pic: "🥬", label: "Filling", one: "dumpling", many: "dumplings", act: "fill", verb: "fill" },
    pot: { pic: "🍲", label: "Pot", one: "pot", say1: "the pot", act: "boil", verb: "put them in" },
    sauce: { pic: "🍅", label: "Tomato sauce", one: "tomato sauce", say1: "the tomato sauce", act: "sauce", verb: "spread" },
    cheese: { pic: "🧀", label: "Cheese", one: "cheese", say1: "the cheese", add: "🧀" },
    mush: { pic: "🍄", label: "Mushrooms", one: "mushroom", many: "mushrooms", add: "🍄" },
    olive: { pic: "🫒", label: "Olives", one: "olive", many: "olives", add: "🫒" },
    scoop: { pic: "🍦", label: "Ice cream", one: "scoop of ice cream", many: "scoops of ice cream", add: "🍦" }, // never the dish's own 🍨: the card would show the finished sundae as its first step
    choc: { pic: "🍫", label: "Chocolate", one: "piece of chocolate", many: "pieces of chocolate", add: "🍫" },
    cherry: { pic: "🍒", label: "Cherries", one: "cherry", many: "cherries", add: "🍒" },
    oven: { pic: "🔥", label: "Oven", one: "oven", say1: "the oven", act: "bake", verb: "put it in" },
  };
  // What each one sounds like (sounds.js); fruit and toppings just land in the bowl.
  const SOUND = { egg: "crack", milk: "pour", flour: "scoop", spoon: "scrub", pan: "spray", dough: "flick", pot: "splash", sauce: "splat", cheese: "scoop", scoop: "splat" };
  // The pictures (toys.js, drawn by tools/town-art.py). FOODS is the sheet's own
  // order: everything on the counter, then the small things a dish is built from.
  const FOODS = ["straw", "banana", "grape", "egg", "milk", "flour", "spoon", "pan", "dough", "fill", "pot", "sauce", "cheese", "mush", "olive", "scoop", "choc", "cherry", "oven",
    "yolk", "pancake", "skin", "dumpling", "shrooms", "ring", "ball", "splash", "heap"];
  const OLD_BIT = { yolk: "🍳", pancake: "🥞", skin: "⚪", dumpling: "🥟", shrooms: "🍄", ring: "🫒", ball: "🍨", splash: "🥛", heap: "🌾" };
  // What one tap leaves in the dish (an egg is a yolk, a mushroom is a slice).
  const BIT = { straw: "straw", banana: "banana", grape: "grape", egg: "yolk", milk: "splash", flour: "heap", mush: "shrooms", olive: "ring", scoop: "ball", choc: "choc", cherry: "cherry" };
  const VESSEL = { bowl: 0, batter: 1, pan: 2, dough: 3, sauce: 4, cheese: 5, baked: 6, board: 7, steam: 8, glass: 9 };
  const OLD_VESSEL = ["🥣", "🥣", "🍳", "🫓", "🍅", "🧀", "🍕", "🟫", "🍲", "🍨"];
  const DISHES = ["", "salad", "pancakes", "pizza", "sundae", "dumplings"];
  // Where the k-th thing of n lies in a dish: [left %, top %, width %] of its middle.
  function spot(where, k, n) {
    if (where === "board") return n > 3 ? [k < 3 ? 27 + k * 23 : 38 + (k - 3) * 23, k < 3 ? 40 : 62, 25] : [50 + (k - (n - 1) / 2) * 26, 50, 26]; // two rows, so four or five stay on the board
    if (where === "steam") return [50 + (k - (n - 1) / 2) * 11, 41 + 5 * (k % 2), 15];
    if (where === "pan") return [42, 56 - k * 6.5, 42];
    if (where === "glass") return [[34, 40, 33], [58, 40, 33], [46, 24, 33]][k % 3];
    if (where === "topping") return [[24, 36, 14], [50, 32, 14], [66, 38, 14]][k % 3];
    if (where === "cherry") return [[46, 5, 15], [62, 18, 15]][k % 2];
    const a = k * 2.4, r = Math.sqrt((k + 0.35) / 9); // seeds in a sunflower: never two on one spot
    if (where === "pizza") return [50 + 26 * r * Math.cos(a), 49 + 21 * r * Math.sin(a), 15];
    return [49 + 27 * r * Math.cos(a), 40 + 13 * r * Math.sin(a), 24]; // a bowl
  }
  const COUNT = ["", "one", "two", "three", "four", "five", "six"];
  const ZH = ["", "一", "二", "三", "四", "五", "六"];
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // What to DO on a step, said aloud: "add four strawberries", "cook four
  // pancakes", "fill five dumplings" (a thing to add has no verb of its own).
  const todo = (tool, n) => (tool.verb || "add") + " " + many(tool, n);
  const many = (tool, n) => (n === 1 ? tool.say1 || (/^[aeiou]/.test(tool.one) ? "an " : "a ") + tool.one : COUNT[n] + " " + tool.many);

  // Each recipe: who eats it, the dish, the counter, and the steps. A step's
  // `n` may be a range [lo, hi], drawn once per play from the shell's rng.
  const RECIPES = [
    { id: "salad", name: "Fruit Salad", icon: "🥗", doneIcon: "🥗", dish: "🥗", eater: "River", vessel: "bowl",
      tools: ["straw", "banana", "grape", "spoon"],
      steps: [{ t: "straw", n: [2, 4] }, { t: "banana", n: [1, 3] }, { t: "grape", n: [1, 2] }, { t: "spoon", n: 1 }] },
    { id: "pancakes", name: "Pancakes", icon: "🥞", doneIcon: "🥞", dish: "🥞", eater: "Raegar", vessel: "bowl",
      tools: ["egg", "milk", "flour", "spoon", "pan"],
      steps: [{ t: "egg", n: 2 }, { t: "milk", n: 1 }, { t: "flour", n: [1, 2] }, { t: "spoon", n: 1 }, { t: "pan", n: [2, 4] }] },
    { id: "pizza", name: "Pizza", icon: "🍕", doneIcon: "🍕", dish: "🍕", eater: "Viraj", vessel: "dough",
      tools: ["sauce", "cheese", "mush", "olive", "oven"],
      steps: [{ t: "sauce", n: 1 }, { t: "cheese", n: 1 }, { t: "mush", n: [2, 4] }, { t: "olive", n: [2, 3] }, { t: "oven", n: 1 }] },
    { id: "sundae", name: "Ice Cream Sundae", icon: "🍨", doneIcon: "🍨", dish: "🍨", eater: "Asher", vessel: "glass",
      // no spoon: nobody STIRS a sundae (the cherries go on top, and it's done)
      tools: ["scoop", "choc", "cherry"],
      steps: [{ t: "scoop", n: [2, 3] }, { t: "choc", n: [1, 3] }, { t: "cherry", n: [1, 2] }] },
    { id: "dumplings", name: "Grandma's Dumplings", icon: "🥟", doneIcon: "🥟", dish: "🥟", eater: "Grandma", eaterPic: "👵🏻", vessel: "board", zh: true,
      tools: ["dough", "fill", "pot"],
      steps: [{ t: "dough", n: 1 }, { t: "fill", n: [3, 5] }, { t: "pot", n: 1 }] },
  ];

  function faceOf(r) {
    const C = global.JoshContent, Art = global.JoshArt;
    const f = r.eaterPic ? null : C && C.FRIENDS && C.FRIENDS.find((x) => x.name === r.eater);
    if (f && Art && Art.friend) { try { return Art.friend(f.art); } catch (e) { /* fall back */ } }
    if (r.eaterPic) return Art && Art.family ? Art.family(r.eater, r.eaterPic) : r.eaterPic; // (a portrait, as big in its card as the friends')
    return (f && f.emoji) || "🙂";
  }

  function play(api, r) {
    const rng = api.rng;
    const steps = r.steps.map((s) => ({ t: s.t, n: Array.isArray(s.n) ? s.n[0] + Math.floor(rng() * (s.n[1] - s.n[0] + 1)) : s.n }));
    const food = (id) => api.pic("foods", (f) => OLD_BIT[FOODS[f]] || TOOLS[FOODS[f]].pic, FOODS.indexOf(id));
    const scene = el("div", "kit-scene");
    // the recipe card: a picture and a count per step
    const card = el("div", "kit-card");
    card.setAttribute("role", "img");
    card.setAttribute("aria-label", "The recipe: " + steps.map((s) => many(TOOLS[s.t], s.n)).join(", "));
    const cells = steps.map((s) => {
      const c = el("span", "kit-step", (s.n > 1 ? '<span class="kit-step__n">×' + s.n + "</span>" : "") + '<span class="kit-step__tick" aria-hidden="true">✓</span>');
      c.dataset.tool = s.t;
      c.prepend(food(s.t).el);
      card.appendChild(c);
      return c;
    });
    // the bowl / pan / board, and who is waiting to eat
    const bench = el("div", "kit-bench");
    const vessel = api.pic("vessel", (f) => OLD_VESSEL[f], VESSEL[r.vessel]);
    const pot = el("div", "kit-pot");
    pot.append(vessel.el);
    pot.setAttribute("role", "img");
    pot.setAttribute("aria-label", { bowl: "The bowl", dough: "The pizza dough", board: "The board", glass: "The ice cream dish" }[r.vessel]);
    const inPot = []; // what is in the dish, in the order he put it there
    function put(id, where, k, n) {
      const b = el("span", "kit-bit"), at = spot(where, k, n);
      b.dataset.food = id;
      b.setAttribute("aria-hidden", "true");
      b.appendChild(food(id).el);
      b.style.left = at[0].toFixed(1) + "%"; b.style.top = at[1].toFixed(1) + "%"; b.style.width = at[2] + "%";
      pot.appendChild(b);
      inPot.push(b);
      return b;
    }
    const clear = () => { inPot.splice(0).forEach((b) => b.remove()); };
    // A friend is drawn the way the rest of the app draws them (JoshArt.friend
    // from content.js FRIENDS), so River looks like River here too.
    const eater = el("div", "kit-eater", '<span class="kit-eater__face" aria-hidden="true">' + faceOf(r) + '</span><span class="kit-eater__yum" aria-hidden="true">😋</span><span class="kit-eater__plate" aria-hidden="true"></span>');
    const plate = api.pic("dish", (f) => (f ? r.dish : "🍽️"));
    eater.querySelector(".kit-eater__plate").appendChild(plate.el);
    eater.setAttribute("role", "img");
    eater.setAttribute("aria-label", r.eater + " is waiting");
    bench.append(pot, eater);
    // the counter: one big button per tool
    const counter = el("div", "kit-counter kit-counter--" + r.tools.length);
    const btn = {};
    for (const id of r.tools) {
      const b = el("button", "kit-tool tap");
      b.appendChild(food(id).el);
      b.type = "button";
      b.setAttribute("aria-label", TOOLS[id].label);
      b.dataset.tool = id;
      btn[id] = b;
      counter.appendChild(b);
    }
    scene.append(card, bench, counter);
    api.stage.appendChild(scene);

    let k = 0, done = 0, total = 0, busy = false;
    const step = () => steps[k];
    const ask = () => {
      const s = step();
      cells.forEach((c, i) => c.classList.toggle("kit-step--now", i === k));
      api.next(btn[s.t]);
    };
    const intro = r.zh ? "Let's make Grandma's dumplings! Look at the card." : "Let's make " + r.name.toLowerCase() + " for " + r.eater + "! Look at the card.";
    api.prompt("📋 ➡️ " + r.dish, intro + " First, " + todo(TOOLS[steps[0].t], steps[0].n) + ".");
    ask();

    function advance() {
      done = 0;
      cells[k].classList.add("kit-step--done");
      k += 1;
      if (k < steps.length) {
        const s = step();
        api.say("Now " + todo(TOOLS[s.t], s.n) + ".");
        ask();
        return;
      }
      serve();
    }
    function serve() {
      cells.forEach((c) => c.classList.remove("kit-step--now"));
      busy = true;
      api.next([]);
      api.later(() => {
        pot.classList.add("kit-pot--served");
        eater.classList.add("kit-eater--happy");
        api.fx("munch");
        plate.show(DISHES.indexOf(r.id));
        eater.setAttribute("aria-label", r.eater + " is eating");
        if (r.zh) { api.sayZh("好吃！"); api.later(() => api.done("Grandma says hao chi! That means yummy!"), 900); }
        else api.done(r.eater + " says yum! You made " + r.name.toLowerCase() + "!");
      }, api.reduce() ? 0 : 500);
    }
    // what one tap of a tool does to the dish
    function act(id) {
      const s = step(), tool = TOOLS[id];
      done += 1;
      total += 1;
      const n = done;
      if (id === "cheese") vessel.show(VESSEL.cheese);
      else if (tool.add) {
        const where = r.vessel === "dough" ? "pizza" : r.vessel !== "glass" ? "bowl" : id === "scoop" ? "glass" : id === "choc" ? "topping" : "cherry";
        put(BIT[id], where, where === "pizza" || where === "bowl" ? inPot.length : n - 1);
      } else if (tool.act === "stir") {
        pot.classList.add("kit-pot--mixed");
        // batter turns smooth; a fruit salad gets tossed
        if (steps.some((x) => x.t === "pan")) { clear(); vessel.show(VESSEL.batter); }
        else inPot.forEach((b, i) => { const at = spot("bowl", (i * 5 + 2) % 9); b.style.left = at[0].toFixed(1) + "%"; b.style.top = at[1].toFixed(1) + "%"; b.style.transform = "translate(-50%, -50%) rotate(" + (i * 47 % 90 - 45) + "deg)"; });
      } else if (tool.act === "cook") { vessel.show(VESSEL.pan); put("pancake", "pan", n - 1); }
      else if (tool.act === "skins") { const all = steps.find((x) => x.t === "fill").n; for (let i = 0; i < all; i++) put("skin", "board", i, all); }
      else if (tool.act === "fill") { const skin = inPot[n - 1]; skin.dataset.food = "dumpling"; skin.innerHTML = ""; skin.appendChild(food("dumpling").el); }
      else if (tool.act === "boil") { const many = inPot.length; clear(); vessel.show(VESSEL.steam); for (let i = 0; i < many; i++) put("dumpling", "steam", i, many); }
      else if (tool.act === "sauce") vessel.show(VESSEL.sauce);
      else if (tool.act === "bake") vessel.show(VESSEL.baked); // the toppings stay: it is HIS pizza
      api.fx(SOUND[id] || "knock");
      api.good(pot, "", NOTES[Math.min(NOTES.length - 1, n - 1)]);
      if (r.zh && tool.act === "fill") api.sayZh(ZH[n]);
      else if (s.n > 1) api.say(cap(COUNT[n]) + "!");
      else if (tool.act === "stir") api.say("Stir, stir, stir!");
      else if (tool.act === "boil") api.say("Into the pot! Bubble, bubble!");
      else if (tool.act === "bake") api.say("Into the oven! Hot, hot!");
      else api.say(tool.label + "!");
      if (n >= s.n) {
        if (r.zh && tool.act === "fill") api.say(cap(COUNT[n]) + " dumplings!");
        busy = true;
        api.next([]);
        api.later(() => { busy = false; advance(); }, api.reduce() ? 0 : 450);
      }
    }
    for (const id of r.tools) {
      btn[id].addEventListener("click", () => {
        if (busy || k >= steps.length) return;
        const s = step();
        if (id !== s.t) {
          const need = TOOLS[s.t];
          api.bump(btn[id], done ? "One more " + need.one + "! Look at the card." : "Look at the card! Now " + todo(need, s.n) + ".");
          return;
        }
        act(id);
      });
    }
  }

  T.register({
    id: "kitchen",
    name: "Little Kitchen",
    icon: "🍳",
    color: "#ffd6c2",
    place: "kitchen",
    say: "Welcome to the Little Kitchen! What shall we cook?",
    levels: RECIPES.map((r) => ({ id: r.id, name: r.name, icon: r.icon, doneIcon: r.doneIcon, doorPic: ["dish", DISHES.indexOf(r.id)], recipe: r })),
    play(api, level) { play(api, level.recipe); },
    recipes: RECIPES,
    tools: TOOLS,
  });
})(typeof window !== "undefined" ? window : globalThis);
