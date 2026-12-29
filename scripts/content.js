// ALL editable content for Josh's Games — words, emoji, colors, and per-game
// data as plain data. Edit here to personalize. Works BOTH in the browser
// (sets window.JoshContent) and in Node tests (module.exports).
//
// Built for Josh (age 4) — see JOSH_PROFILE.md. Emoji-first, zero reading
// required to play; every picture "names itself" so naming tasks are fair.

(function (global) {
  // Shared sort sets defined ONCE and referenced from both the Alive-or-Not
  // rotation (SORT_SETS) and their own dedicated game tiles — a single source
  // of truth, so the sink/float and plant/animal facts can never fork.
  const SINK_FLOAT_SET = { name: "sinkfloat", prompt: "Will it sink or float?", icons: ["👀", "⬇️", "⬆️"], bins: [
    { label: "Sinks", emoji: "⬇️", why: "It sinks — it's heavy for its size.", items: ["🪨", "🔑", "🥄", "🧱", "⚓", "🪙"] },
    { label: "Floats", emoji: "⬆️", why: "It floats — it's light and traps air.", items: ["🍃", "🎈", "🦆", "🛶", "🪵", "🍎"] },
  ] };
  const PLANT_ANIMAL_SET = { name: "plantanimal", prompt: "Is it a plant or an animal?", icons: ["👀", "🌿", "🐾"], bins: [
    // Note: no fungi (🍄 is not a plant) — keep the two categories truthful.
    { label: "Plant", emoji: "🌿", why: "It's a plant — it grows in one spot.", items: ["🌳", "🌻", "🌵", "🌷", "🌼", "🌴"] },
    { label: "Animal", emoji: "🐾", why: "It's an animal — it moves and eats.", items: ["🐶", "🐱", "🐟", "🐘", "🦁", "🐸"] },
  ] };

  const CONTENT = {
    TITLE: "Josh's Games",

    // ---- People Josh knows (rotate a different friend through each game) ----
    // Each friend has an original portrait spec so they show up as clearly
    // DIFFERENT kids (distinct skin + hair + shirt), gently reflecting each one.
    // Raegar: Indian/Russian · River: Chinese · Viraj: Indian · Josh: white/Chinese ·
    // Asher: Chinese (like River, but a different kid: his own spiky hair and shirt).
    // `pic` is each one's rendered picture (scripts/toys.js, tools/buddy-art.py),
    // made to match the rest of the line; the drawing stands in until it is here.
    FRIENDS: [
      { name: "Raegar", emoji: "🧑🏽", art: { pic: "bud-raegar", skin: "#d9a066", hair: "#3a2417", style: "wavy", shirt: "#4caf6d" } },
      { name: "River", emoji: "🧒🏻", art: { pic: "bud-river", skin: "#f3d0aa", hair: "#1b1b22", style: "bowl", shirt: "#2bb3c0" } },
      { name: "Viraj", emoji: "🧑🏾", art: { pic: "bud-viraj", skin: "#a9713f", hair: "#17110d", style: "curly", shirt: "#ff9f43" } },
      { name: "Asher", emoji: "👦🏻", art: { pic: "bud-asher", skin: "#f6d9b8", hair: "#101016", style: "spiky", shirt: "#e85d9e" } },
      { name: "Josh", emoji: "🧒", art: { pic: "bud-josh", skin: "#f1c9a5", hair: "#1a1a20", style: "fringe", shirt: "#e23636" } },
    ],
    // Josh's heroes (Spidey & His Amazing Friends), kept silly + friendly.
    // (Emoji + names only — original homage, not the copyrighted artwork.)
    HEROES: [
      { name: "Spidey", emoji: "🕷️", color: "#e23636", pic: "bud-red" },
      { name: "Ghost-Spider", emoji: "🕸️", color: "#ec4e9c", pic: "bud-pink" },
      { name: "Spin", emoji: "🕸️", color: "#2b6cff", pic: "bud-blue" },
    ],
    // Rescue pups (Paw Patrol homage) — a name + pup emoji + a rescue vehicle.
    // collar = each pup's signature colour, so the rescue scene shows visibly
    // DIFFERENT pups (not four identical 🐶) and you can count one kind.
    // `art` is what makes each pup a DIFFERENT DOG rather than the same beige
    // dog with a 3px collar tick — coat, ear shape, patches and cap, so they are
    // told apart by SILHOUETTE at thumbnail size. Rescue is a counting game whose
    // right answer depends on telling them apart, so this is correctness, not
    // decoration; `content.test.js` asserts the whole tuple is unique per pup.
    PUPS: [
      { name: "Chase", emoji: "🐕‍🦺", job: "🚓", collar: "#2b6cff", pic: "bud-gold",
        art: { coat: "#d8a86b", ears: "floppy", cap: "#2b6cff" } },
      { name: "Marshall", emoji: "🐶", job: "🚒", collar: "#e23636", pic: "bud-spots",
        art: { coat: "#f4ece0", ears: "floppy", patch: "#4a4038", cap: "#e23636" } },
      { name: "Skye", emoji: "🐩", job: "🚁", collar: "#ff7ac0", pic: "bud-rose",
        art: { coat: "#f6c9dd", ears: "round" } },
      { name: "Rubble", emoji: "🐶", job: "🚜", collar: "#ffd24d",
        art: { coat: "#c99a52", ears: "pointy", cap: "#ffd24d" } },
      { name: "Rocky", emoji: "🐶", job: "♻️", collar: "#7be08a",
        art: { coat: "#9db98d", ears: "pointy" } },
      { name: "Zuma", emoji: "🐶", job: "🚤", collar: "#ff9f43",
        art: { coat: "#e9a35f", ears: "round", patch: "#a86a2e" } },
    ],
    // Construction crew (Rubble & Crew homage).
    CREW: [
      { name: "Rubble", emoji: "🚧" }, { name: "Charger", emoji: "🏎️" },
      { name: "Wheeler", emoji: "🚜" }, { name: "Mix", emoji: "🚛" },
    ],
    // Silly (never scary) baddies for the Spidey web-up toy — original homage
    // names + friendly emoji only. They pop up and Josh webs them (no timer).
    VILLAINS: [
      { name: "Goblin", emoji: "👺" },
      { name: "Rhino", emoji: "🦏" },
      { name: "Doc Ock", emoji: "🐙" },
      { name: "Sandy", emoji: "🏜️" },
      { name: "Sparky", emoji: "⚡" },
      { name: "Vulture", emoji: "🦅" },
    ],

    // ---- Color by Number (coarse, 3-wide pixel pictures) ----
    // Each digit is a color number; the picture emerges as you color the cells.
    // "0" is background (not colored by the child) so the picture reads as a real
    // SHAPE emerging from the grid, not a solid rectangle of colour. Each picture
    // carries a `reveal` emoji shown big when it's finished (the payoff).
    CBN_COLORS: { 0: "#e9eef5", 1: "#ff5e5e", 2: "#bfe9ff", 3: "#7be08a", 4: "#ffd24d", 5: "#b98a5e", 6: "#ff9f43" },
    CBN_PICTURES: [
      // Rounds use the first three — keep those multi-colour and recognisable.
      { name: "House", reveal: "🏠", rows: ["010", "111", "222", "242"] },
      { name: "Tree", reveal: "🌳", rows: ["030", "333", "030", "050"] },
      { name: "Flower", reveal: "🌸", rows: ["101", "141", "101", "030"] },
      { name: "Heart", reveal: "❤️", rows: ["101", "111", "010"] },
      { name: "Sun", reveal: "☀️", rows: ["404", "444", "404"] },
      { name: "Star", reveal: "⭐", rows: ["040", "444", "404"] },
      { name: "Fish", reveal: "🐟", rows: ["060", "666", "060"] },
      { name: "Apple", reveal: "🍎", rows: ["030", "111", "111", "010"] },
      { name: "Butterfly", reveal: "🦋", rows: ["606", "666", "606"] },
    ],

    // Happy cheers (shown) and short spoken praise (spoken when sound is on).
    CHEERS: [
      "Yay! 🎉", "Hooray! 🌟", "Wheee! 🎈", "So fun! 💫",
      "Great job! 👏", "Woohoo! 🎊", "Amazing! 🌈", "You did it! ⭐",
    ],
    PRAISE_SPOKEN: [
      "Yay! You did it!", "Great job!", "Hooray!", "Awesome!",
      "You're amazing!", "Woohoo!", "Nice work!", "Super!",
    ],
    TRYAGAIN_SPOKEN: ["Try again!", "Almost! Try another.", "Oops, try again!", "So close! Try again."],

    // Bright, high-contrast confetti colors.
    CONFETTI_COLORS: ["#ff5e7e", "#ffd24d", "#5ec8ff", "#7be08a", "#c77dff", "#ffa64d"],

    // ---- "Say hi to the animals" toy ----
    // In the order of the pictures in tools/toy-art.py's `hello` (toys-logic.test.js): each looks at him, then waves.
    // voice: what it really sounds like (scripts/sounds.js); a turtle says nothing
    ANIMALS: [
      { emoji: "🐶", name: "Dog", voice: "woof", hi: "Woof woof!" },
      { emoji: "🐱", name: "Cat", voice: "meow", hi: "Meow!" },
      { emoji: "🐰", name: "Bunny", voice: "boing", hi: "Boing boing!" },
      { emoji: "🐻", name: "Bear", voice: "growl", hi: "Growl!" },
      { emoji: "🦁", name: "Lion", voice: "roar", hi: "Roar!" },
      { emoji: "🐸", name: "Frog", voice: "ribbit", hi: "Ribbit!" },
      { emoji: "🐷", name: "Pig", voice: "oink", hi: "Oink oink!" },
      { emoji: "🐵", name: "Monkey", voice: "ooh", hi: "Ooh ooh, ah ah!" },
      { emoji: "🐘", name: "Elephant", voice: "trumpet", hi: "Toot toot!" },
      { emoji: "🦊", name: "Fox", voice: "yip", hi: "Yip yip!" },
      { emoji: "🐧", name: "Penguin", voice: "squawk", hi: "Honk honk!" },
      { emoji: "🦄", name: "Unicorn", voice: "neigh", hi: "Neigh!" },
      { emoji: "🐢", name: "Turtle", hi: "Slow and steady!" },
      { emoji: "🐝", name: "Bee", voice: "buzz", hi: "Buzz buzz!" },
    ],

    // ---- Count & Feed (math [M], counting 1-10) ----
    // A hungry friend; tap snacks to feed exactly the target number.
    EATERS: [
      { emoji: "🦖", name: "Dino" }, { emoji: "🐵", name: "Monkey" },
      { emoji: "🐳", name: "Whale" }, { emoji: "🐰", name: "Bunny" },
      { emoji: "🐷", name: "Piggy" },
    ],
    SNACKS: ["🍎", "🍌", "🍓", "🍇", "🍪", "🧀", "🥕", "🍊"],

    // ---- Odd One Out (logic) ----
    // Each group is one "kind"; a round shows 3 from one group + 1 from another.
    ODD_GROUPS: [
      { name: "fruit", items: ["🍎", "🍌", "🍓", "🍇", "🍊", "🍉"] },
      { name: "animal", items: ["🐶", "🐱", "🐰", "🐸", "🐵", "🦊"] },
      { name: "vehicle", items: ["🚗", "🚌", "🚒", "🚜", "🚀", "🚲"] },
      { name: "food", items: ["🍕", "🍔", "🌭", "🍟", "🍩", "🍪"] },
      { name: "shape", items: ["⭐", "❤️", "🔵", "🔺", "⬛", "🟢"] },
      { name: "bug", items: ["🐝", "🐛", "🦋", "🐞", "🐜", "🕷️"] },
    ],
    // Harder "which is different": three identical + one differing by ONE feature
    // (orientation or colour) within the same family. Used in later rounds.
    ODD_FEATURES: [
      { name: "up/down", base: "⬆️", odd: "⬇️" },
      { name: "left/right", base: "➡️", odd: "⬅️" },
      { name: "point", base: "👉", odd: "👈" },
      { name: "thumb", base: "👍", odd: "👎" },
      { name: "moon", base: "🌑", odd: "🌕" },
      { name: "heart colour", base: "❤️", odd: "💙" },
      { name: "circle colour", base: "🔴", odd: "🔵" },
      { name: "dot colour", base: "🟢", odd: "🟡" },
    ],

    // ---- What Comes Next (pattern logic) ----
    // Token sets used to build AB / ABC / AABB patterns.
    PATTERN_SETS: [
      ["🔴", "🔵"], ["⭐", "🌙"], ["🍎", "🍌"], ["🐶", "🐱"],
      ["🔺", "🟩"], ["🚗", "🚀"], ["❤️", "💛"], ["🌸", "🌻"],
    ],

    // Countable objects reused by Take-Away and Which Has More.
    COUNT_OBJECTS: ["🍎", "🐸", "⭐", "🚗", "🐟", "🌼", "🧸", "🍌", "🐤", "🎈"],
    // Skip-count steps: 2s and 5s are his growth edges; 10s is confidence.
    SKIP_STEPS: [2, 5, 10],
    // Coin Shop rewards — a sticker to "buy" with pennies.
    STICKERS: ["⭐", "🌈", "🚀", "🦄", "🍭", "🎈", "🐶", "🌸", "🦋", "🍩"],
    // Numberblock-style tower block colors (1..10).
    BLOCK_COLORS: ["#ff5e5e", "#ff9f43", "#ffd24d", "#7be08a", "#3ec7c7",
      "#5ec8ff", "#8a7bff", "#c77dff", "#ff7ac0", "#a0d468"],

    // ---- Literacy ----
    // First-sound: each picture NAMES ITSELF and its beginning letter is clear.
    FIRST_SOUND_WORDS: [
      { emoji: "🍎", word: "apple", letter: "A" },
      { emoji: "🐝", word: "bee", letter: "B" },
      { emoji: "🐱", word: "cat", letter: "C" },
      { emoji: "🐶", word: "dog", letter: "D" },
      { emoji: "🥚", word: "egg", letter: "E" },
      { emoji: "🐟", word: "fish", letter: "F" },
      { emoji: "🦁", word: "lion", letter: "L" },
      { emoji: "🌙", word: "moon", letter: "M" },
      { emoji: "☀️", word: "sun", letter: "S" },
      { emoji: "🐢", word: "turtle", letter: "T" },
    ],
    // Rhyme groups — every member's picture names itself.
    RHYME_GROUPS: [
      [{ emoji: "🐱", word: "cat" }, { emoji: "🎩", word: "hat" }, { emoji: "🦇", word: "bat" }],
      [{ emoji: "🐶", word: "dog" }, { emoji: "🐸", word: "frog" }, { emoji: "🪵", word: "log" }],
      [{ emoji: "⭐", word: "star" }, { emoji: "🚗", word: "car" }, { emoji: "🎸", word: "guitar" }],
      [{ emoji: "🐝", word: "bee" }, { emoji: "🌳", word: "tree" }, { emoji: "🔑", word: "key" }],
      [{ emoji: "🌙", word: "moon" }, { emoji: "🥄", word: "spoon" }],
      [{ emoji: "🐌", word: "snail" }, { emoji: "🐋", word: "whale" }],
    ],
    // Sight (non-phonetic) words — visual matching, audio-reinforced.
    SIGHT_WORDS: ["the", "you", "was", "are", "see", "my", "he", "she", "we", "and", "go", "like"],
    // CVC words to build — clear, self-naming pictures.
    CVC_WORDS: [
      { emoji: "🐱", word: "cat" }, { emoji: "🐶", word: "dog" }, { emoji: "☀️", word: "sun" },
      { emoji: "🐷", word: "pig" }, { emoji: "🚌", word: "bus" }, { emoji: "🎩", word: "hat" },
      { emoji: "🛏️", word: "bed" }, { emoji: "📦", word: "box" },
    ],

    // ---- Logic & puzzles ----
    MEMORY_EMOJIS: ["🐶", "🐱", "🦊", "🐼", "🐸", "🦄", "🐝", "🐢", "🍎", "⭐", "🚗", "🌈"],
    // Shadow match uses distinct GEOMETRIC shapes (inline SVG) so silhouettes are
    // clearly different even when solid black — emoji silhouettes look identical.
    SHAPES: [
      { name: "circle", svg: '<circle cx="50" cy="50" r="44"/>' },
      { name: "square", svg: '<rect x="12" y="12" width="76" height="76" rx="10"/>' },
      { name: "triangle", svg: '<polygon points="50,8 92,88 8,88"/>' },
      { name: "star", svg: '<polygon points="50,5 61,38 96,38 68,59 79,92 50,71 21,92 32,59 4,38 39,38"/>' },
      { name: "heart", svg: '<path d="M50 30 C35 8 5 14 5 40 C5 66 35 76 50 92 C65 76 95 66 95 40 C95 14 65 8 50 30 Z"/>' },
      { name: "diamond", svg: '<polygon points="50,6 92,50 50,94 8,50"/>' },
      // the inner arc's radius must be at least half the 80-unit chord, or the
      // browser stretches it to 40 and it retraces the outer arc: zero area, a
      // blank card (it was A32 — the moon shadow and moon piece drew nothing)
      { name: "moon", svg: '<path d="M66 10 A40 40 0 1 0 66 90 A50 50 0 0 1 66 10 Z"/>' },
      { name: "hexagon", svg: '<polygon points="50,6 88,28 88,72 50,94 12,72 12,28"/>' },
      { name: "arrow", svg: '<polygon points="8,38 58,38 58,18 94,50 58,82 58,62 8,62"/>' },
      { name: "plus", svg: '<polygon points="38,8 62,8 62,38 92,38 92,62 62,62 62,92 38,92 38,62 8,62 8,38 38,38"/>' },
    ],
    ORDER_POOL: ["🐟", "⭐", "🎈", "🍎", "🐛", "🚗", "❤️", "🌟", "🐰", "🍩"],

    // ---- Science & sorting (each SET has 2-3 bins; the item's bin is correct) ----
    SORT_SETS: [
      { name: "living", prompt: "Is it alive?", icons: ["👀", "🌱", "🪨"], bins: [
        // Tricky-but-true edge cases (a snail/cactus ARE alive; a robot/candle/
        // watch are NOT, though they move or flicker) so it stops being obvious.
        { label: "Alive", emoji: "🌱", why: "It's alive — it grows and needs food.", items: ["🐶", "🐱", "🌳", "🌷", "🐝", "🐟", "🦋", "🐢", "🌻", "🐛", "🌵", "🐌"] },
        { label: "Not alive", emoji: "🪨", why: "It's not alive — it doesn't grow or eat.", items: ["🪨", "🚗", "⚽", "🥄", "📦", "🔑", "👟", "🪑", "🧱", "🤖", "🕯️", "⌚"] },
      ] },
      SINK_FLOAT_SET,
      PLANT_ANIMAL_SET,
    ],
    // The same sets, surfaced for their DEDICATED game tiles (same objects —
    // one truth). PLANT_ANIMAL_SETS feeds the sorter engine; SINK_FLOAT_SET
    // feeds the predict-then-see tub game.
    SINK_FLOAT_SET,
    PLANT_ANIMAL_SETS: [PLANT_ANIMAL_SET],
    COLOR_SETS: [
      { name: "redblue", bins: [
        { label: "Red", emoji: "🔴", items: ["🍎", "🍓", "🍅", "🌹", "❤️"] },
        { label: "Blue", emoji: "🔵", items: ["🫐", "💙", "🌀", "💧", "🐳"] },
      ] },
      { name: "yellowgreen", bins: [
        { label: "Yellow", emoji: "🟡", items: ["🍌", "🌟", "🌻", "🧀", "🐤"] },
        { label: "Green", emoji: "🟢", items: ["🥦", "🐸", "🌲", "🥝", "🍀"] },
      ] },
    ],
    LAW_SETS: [
      { name: "law", bins: [
        { label: "Land", emoji: "🚗", items: ["🚗", "🚙", "🚌", "🐘", "🦁", "🏠"] },
        { label: "Air", emoji: "✈️", items: ["✈️", "🚁", "🦅", "🎈", "🚀", "🦋"] },
        { label: "Water", emoji: "🐟", items: ["🐟", "🐬", "🚤", "🐠", "🐙", "⛵"] },
      ] },
    ],
    DAY_NIGHT_SETS: [
      { name: "daynight", bins: [
        { label: "Day", emoji: "🌞", why: "We see it in the daytime.", items: ["🌻", "🌈", "⛅", "🏖️", "🪁", "🌅"] },
        { label: "Night", emoji: "🌙", why: "We see it at night.", items: ["⭐", "🦉", "🌌", "🛌", "🕯️", "🦇"] },
      ] },
    ],
    HOT_COLD_SETS: [
      { name: "hotcold", bins: [
        { label: "Hot", emoji: "🔥", why: "It's hot!", items: ["☀️", "🌶️", "🍲", "☕", "🏜️", "🌋"] },
        { label: "Cold", emoji: "❄️", why: "It's cold!", items: ["🧊", "⛄", "🍦", "🐧", "🏔️", "🥶"] },
      ] },
    ],

    // ---- Digraphs (sh / ch) — every picture names itself and starts with the sound ----
    DIGRAPH_SETS: [
      { name: "shch", bins: [
        { label: "sh", emoji: "sh", items: ["🚢", "🦐", "👟", "🐚", "🦈"] }, // ship, shrimp, shoe, shell, shark
        { label: "ch", emoji: "ch", items: ["🧀", "🍒", "🪑", "🐤", "🍫"] }, // cheese, cherry, chair, chick, chocolate
      ] },
    ],
    // Spoken word for each digraph picture, so the sort game NAMES the picture
    // aloud like every other literacy game (removes any self-naming ambiguity
    // when sound is on — e.g. 🦐 is "shrimp", 🐤 is "chick").
    DIGRAPH_WORDS: {
      "🚢": "ship", "🦐": "shrimp", "👟": "shoe", "🐚": "shell", "🦈": "shark",
      "🧀": "cheese", "🍒": "cherry", "🪑": "chair", "🐤": "chick", "🍫": "chocolate",
    },
    // ---- Spot-the-difference picture pool (distinct, self-naming) ----
    SPOT_POOL: ["🐶", "🐱", "🐰", "🦊", "🐸", "🐵", "🐷", "🐻", "🦁", "🐼",
      "🐝", "🦋", "🐟", "🐢", "⭐", "❤️", "🚗", "🎈", "🍎", "🌈"],
    // ---- Find-it games (visual search) — big, varied, clearly-different set ----
    FIND_POOL: ["🐶", "🐱", "🐰", "🦊", "🐸", "🐵", "🐷", "🐻", "🦁", "🐼",
      "🐝", "🦋", "🐟", "🐢", "🐙", "🐧", "🦄", "⭐", "❤️", "🚗", "🚀", "🎈", "🍎", "🌈"],

    // ---- Spell My Name (personalized letter-order) — FIRST NAMES ONLY (privacy) ----
    NAMES: [
      { name: "Josh", letters: "JOSH" },
      { name: "Raegar", letters: "RAEGAR" },
      { name: "River", letters: "RIVER" },
      { name: "Viraj", letters: "VIRAJ" },
      { name: "Asher", letters: "ASHER" },
    ],

    // ---- Plane shapes (2D) → a real-world object of that shape ----
    PLANE_SHAPES: [
      { name: "Circle", svg: '<circle cx="50" cy="50" r="40"/>', objects: ["🍪", "🕐"] }, // cookie, clock — genuinely FLAT circles (a ⚽ soccer ball is a 3D sphere, taught in Shape's Real Twin)
      { name: "Square", svg: '<rect x="14" y="14" width="72" height="72" rx="6"/>', objects: ["🪟", "🧇"] }, // window, waffle — both genuinely FLAT squares (a gift box is a 3D box, taught in Shape's Real Twin)
      { name: "Triangle", svg: '<polygon points="50,12 88,84 12,84"/>', objects: ["🍕", "📐"] }, // (a red triangle is not a real thing shaped like one)
      { name: "Star", svg: '<polygon points="50,8 61,38 94,38 67,58 78,90 50,70 22,90 33,58 6,38 39,38"/>', objects: ["⭐", "🌟"] }, // (sparkles are not shaped like a star)
      { name: "Heart", svg: '<path d="M50 30 C36 10 8 16 8 40 C8 64 36 74 50 90 C64 74 92 64 92 40 C92 16 64 10 50 30 Z"/>', objects: ["❤️", "💗", "💖"] },
    ],

    // ---- Sort the Colors: a harder 3-bin (primary colors) set for later rounds ----
    COLOR_SETS_3: [
      { name: "rby", bins: [
        { label: "Red", emoji: "🔴", items: ["🍎", "🍓", "🍅", "🌹", "❤️"] },
        { label: "Blue", emoji: "🔵", items: ["🫐", "💙", "🌀", "💧", "🐳"] },
        { label: "Yellow", emoji: "🟡", items: ["🍌", "🌟", "🌻", "🧀", "🐤"] },
      ] },
    ],

    // ---- Web Rescue Reveal — friendly faces to free from the webs ----
    RESCUE_POOL: ["🐶", "🐱", "🐰", "🐦", "🐹", "🐢", "🦋", "🐝", "🦸", "🕷️"],

    // ---- Make an Island (landform maker) — place the feature, name it ----
    // A picture from above that MATCHES the definition (the "landform" sheet, two
    // frames each, in this order): only sea, then an island in it; only grass, then
    // a lake in it. He taps the MIDDLE, so the result is literally "land with water
    // all around" or "water with land all around", and `say` names it (gentle [P]
    // exposure). `base`/`feature` stand in if the picture never comes. Mountain was
    // dropped — height can't be seen from above, so it never read as a mountain.
    LANDFORMS: [
      { name: "Island", base: "💧", feature: "🟩", say: "That's an island — land with water all around!" },
      { name: "Lake", base: "🟩", feature: "💧", say: "That's a lake — water with land all around!" },
    ],

    // ---- 🎨 Mix It! Paint Lab — real color theory, one mix per round ----
    // Pour pot a + pot b → the bowl turns `out`. The truth table is restated in
    // content.test.js so a mix can never silently go wrong.
    MIXES: [
      { a: { name: "red", hex: "#e23636" }, b: { name: "yellow", hex: "#ffd24d" }, out: { name: "orange", hex: "#ff9331" } },
      { a: { name: "yellow", hex: "#ffd24d" }, b: { name: "blue", hex: "#2b6cff" }, out: { name: "green", hex: "#3fa34d" } },
      { a: { name: "blue", hex: "#2b6cff" }, b: { name: "red", hex: "#e23636" }, out: { name: "purple", hex: "#8c4fd8" } },
      { a: { name: "red", hex: "#e23636" }, b: { name: "white", hex: "#f6f7fb" }, out: { name: "pink", hex: "#ff9ec2" } },
    ],

    // ---- 🐣 Mama & Baby — each baby's real mama (self-naming pictures) ----
    MAMA_BABY: [
      { baby: "🐤", babyName: "Chick", mama: "🐔", mamaName: "Hen" },
      { baby: "🐶", babyName: "Puppy", mama: "🐕", mamaName: "Dog" },
      { baby: "🐱", babyName: "Kitten", mama: "🐈", mamaName: "Cat" },
      { baby: "🐛", babyName: "Caterpillar", mama: "🦋", mamaName: "Butterfly" },
    ],

    // ---- 👀 Quick Peek (subitizing) — the countable that hides behind a cloud ----
    PEEK_ITEMS: ["⭐", "🍓", "🐞", "🔵"],

    // ---- 🍪 Fair Shares — treats to deal around the friends ----
    SHARE_TREATS: ["🍪", "🍓", "🧁"],

    // ---- 🔎 Letter Hunt — visually clear letters (no I/O lookalike traps) ----
    HUNT_LETTERS: ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K", "L", "M", "N", "P", "R", "S", "T"],

    // ---- 😊 How Do They Feel? (SEL — name the feeling, then help) ----
    // Four clear feeling faces. Every story's `feel` maps to one of them; a
    // truth table in content.test.js keeps story→feeling honest. Naming a
    // feeling is never "wrong to have" — the game only ever identifies.
    FEELINGS: [
      { id: "happy", face: "😊", name: "happy" },
      { id: "sad", face: "😢", name: "sad" },
      { id: "mad", face: "😠", name: "mad" },
      { id: "surprised", face: "😲", name: "surprised" },
    ],
    // (`pic`: what happened, in tools/story-art.py's order; it never shows how he feels)
    FEELING_STORIES: [
      { who: "Raegar", say: "Raegar's block tower fell down.", pic: "stories:0|🧱⬇️", feel: "sad" },
      { who: "River", say: "River got a puppy for his birthday!", pic: "stories:1|🎁🐶", feel: "happy" },
      { who: "Viraj", say: "Viraj's balloon popped. POP!", pic: "stories:2|🎈💥", feel: "surprised" },
      { who: "Josh", say: "Someone took Josh's truck without asking.", pic: "stories:3|🚚🙅", feel: "mad" },
      { who: "Raegar", say: "Raegar is going to the playground today!", pic: "stories:4|🎠🎉", feel: "happy" },
      { who: "River", say: "River dropped his ice cream on the ground.", pic: "stories:5|🍦⬇️", feel: "sad" },
      { who: "Josh", say: "Josh found a surprise present on his chair!", pic: "stories:6|🎁✨", feel: "surprised" },
      { who: "Asher", say: "Asher's kite flew high in the sky!", pic: "stories:7|🪁☀️", feel: "happy" },
      { who: "Asher", say: "Asher's sandcastle got washed away by a wave.", pic: "stories:8|🏖️🌊", feel: "sad" },
    ],

    // ---- 🤝 Kind Helpers (SEL — tap the kind thing to do) ----
    // Exactly ONE kind option per scenario (truth-tabled); the others are
    // silly-neutral, never mean, so a miss is a giggle and a redirect.
    KINDNESS: [
      { say: "River dropped all his crayons!", pic: "stories:9|🖍️⬇️",
        options: [{ emoji: "🤲", name: "help pick them up", kind: true }, { emoji: "🏃", name: "run away", kind: false }, { emoji: "😴", name: "take a nap", kind: false }] },
      { say: "Raegar is feeling sad today.", pic: "stories:10|😢💭",
        options: [{ emoji: "🤗", name: "give him a hug", kind: true }, { emoji: "🙈", name: "hide", kind: false }, { emoji: "🍕", name: "eat pizza", kind: false }] },
      { say: "There is one cookie left, and Viraj wants one too.", pic: "stories:11|🍪🤔",
        options: [{ emoji: "🤝", name: "share it", kind: true }, { emoji: "🏃", name: "run away with it", kind: false }, { emoji: "🙈", name: "hide it", kind: false }] },
      { say: "Asher fell down and hurt his knee.", pic: "stories:12|🦵🤕",
        options: [{ emoji: "🩹", name: "get him a bandage", kind: true }, { emoji: "🙈", name: "hide", kind: false }, { emoji: "😴", name: "take a nap", kind: false }] },
      { say: "Josh's friend's tower fell over.", pic: "stories:0|🧱💥",
        options: [{ emoji: "🤲", name: "help build it again", kind: true }, { emoji: "😴", name: "take a nap", kind: false }, { emoji: "🦖", name: "play dinosaurs alone", kind: false }] },
      { say: "A new friend is standing all alone.", pic: "stories:13|🧍💭",
        options: [{ emoji: "👋", name: "say hi and play together", kind: true }, { emoji: "🙈", name: "hide", kind: false }, { emoji: "🍕", name: "eat pizza", kind: false }] },
    ],

    // ---- 📅 Day Train (days of the week, in rainbow order) ----
    DAYS: [
      { name: "Sunday", abbr: "Sun", color: "#e23636" },
      { name: "Monday", abbr: "Mon", color: "#ff9f43" },
      { name: "Tuesday", abbr: "Tue", color: "#ffd24d" },
      { name: "Wednesday", abbr: "Wed", color: "#7be08a" },
      { name: "Thursday", abbr: "Thu", color: "#5ec8ff" },
      { name: "Friday", abbr: "Fri", color: "#7a5cd6" },
      { name: "Saturday", abbr: "Sat", color: "#ec4e9c" },
    ],

    // ---- 🌦️ Dress Me! (weather → the right gear, worn ON the friend) ----
    // `spot` places the gear on the portrait: hat = on the head, hand = beside
    // the body (held), over = floating above (an umbrella).
    // `gearSay` is the gear SPOKEN, article and all ("mittens" is plural, so
    // the generic article rule said "a mittens"), and `for` is the weather as
    // a noun ("perfect for the snow", not "perfect for snowing").
    WEATHERS: [
      { sky: "🌧️", name: "raining", say: "It's raining!", gear: "☂️", gearName: "umbrella", gearSay: "an umbrella", for: "the rain", spot: "over" },
      { sky: "☀️", name: "sunny", say: "It's sunny!", gear: "🧢", gearName: "cap", gearSay: "a cap", for: "the sun", spot: "hat" },
      { sky: "❄️", name: "snowing", say: "It's snowing!", gear: "🧤", gearName: "mittens", gearSay: "mittens", for: "the snow", spot: "hand" },
    ],

    // ---- 🌈 Season Windows (which season does it belong to?) ----
    // Items are unique across seasons (truth-tabled) and name themselves.
    SEASONS: [
      { name: "Winter", icon: "❄️", tint: "#dff1ff", items: ["⛄", "🧣"] },
      { name: "Spring", icon: "🌸", tint: "#e8f8e0", items: ["🌷", "🐣"] },
      { name: "Summer", icon: "☀️", tint: "#fff3c9", items: ["🍉", "🍦"] },
      { name: "Fall", icon: "🍂", tint: "#ffe1c4", items: ["🎃", "🍁"] },
    ],
    // …and they must name themselves ALOUD too. The round's confirmation was
    // `item + " belongs in " + season`, which a speech voice reads as
    // " belongs in Spring!" — a picture is silence on the channel that carries
    // the instruction for a non-reader. Same fix as 🧯 → "the fire
    // extinguisher"; content.test.js pins one name per SEASONS item.
    SEASON_ITEM_NAMES: {
      "⛄": "the snowman", "🧣": "the scarf", "🌷": "the tulip", "🐣": "the baby chick",
      "🍉": "the watermelon", "🍦": "the ice cream", "🎃": "the pumpkin", "🍁": "the leaf",
    },

    // ---- Continents (Montessori colors + a signature animal that lives there) ----
    // `region` is its real outline in scripts/map-shapes.js (WORLD_MAP). The animal
    // sits on its home continent so the picture is self-checking. Colors follow the
    // Montessori continent-map convention.
    // Each continent's signature animal must be ICONIC to ONE continent for a
    // preschooler, so "Animal Homes" (which shows the animal alone) never marks a
    // genuinely-true home wrong. Bison→N.America and hedgehog→Europe replace the
    // old eagle/deer, whose multi-continent ranges made a correct tap get bumped
    // (eagles + deer live across several of these continents). Panda/kangaroo/
    // llama/lion/penguin are each single-continent-iconic for a child.
    CONTINENTS: [
      { name: "North America", color: "#ff8c42", animal: "🦬", region: "na" },
      { name: "South America", color: "#ff6fa5", animal: "🦙", region: "sa" },
      { name: "Europe", color: "#e0524f", animal: "🦔", region: "eu" },
      { name: "Africa", color: "#4caf50", animal: "🦁", region: "af" },
      { name: "Asia", color: "#f4c430", animal: "🐼", region: "as" },
      { name: "Australia", color: "#a0693c", animal: "🦘", region: "au" },
      { name: "Antarctica", color: "#cdd8e3", animal: "🐧", region: "an" },
    ],

    // ---- Blue Planet: Land or Water? (geography sort) ----
    BLUE_PLANET_SETS: [
      { name: "landwater", bins: [
        { label: "Land", emoji: "🏝️", items: ["🏔️", "🌋", "🏜️", "🌳", "🏕️", "🏙️"] },
        { label: "Water", emoji: "🌊", items: ["🐟", "🐳", "⛵", "🏄", "💧", "🐠"] },
      ] },
    ],

    // ---- Finish the Word (sh / ch / th) — each word starts with its digraph ----
    DIGRAPH_FINISH: [
      { emoji: "🚢", word: "ship", digraph: "sh" },
      { emoji: "🐚", word: "shell", digraph: "sh" },
      { emoji: "👟", word: "shoe", digraph: "sh" },
      { emoji: "🦈", word: "shark", digraph: "sh" },
      { emoji: "🪑", word: "chair", digraph: "ch" },
      { emoji: "🧀", word: "cheese", digraph: "ch" },
      { emoji: "🍒", word: "cherry", digraph: "ch" },
      { emoji: "🐤", word: "chick", digraph: "ch" },
      { emoji: "🧵", word: "thread", digraph: "th" },
      { emoji: "grow:6|3️⃣", word: "three", digraph: "th" },
      { emoji: "🌡️", word: "thermometer", digraph: "th" },
    ],

    // ---- Put the Story in Order — steps are in TRUE first→last order ----
    STORY_SEQUENCES: [
      { name: "Chicken", steps: ["🥚", "🐣", "🐔"] },   // egg → chick → hen
      { name: "Butterfly", steps: ["grow:0|🥚", "🐛", "🦋"] }, // eggs on a leaf → caterpillar → butterfly
      { name: "Tree", steps: ["🌱", "grow:4|🌿", "🌳"] },       // sprout → young tree → tree
      { name: "Grow up", steps: ["👶", "🧒", "🧓"] },     // baby → child → grown
      { name: "Apple", steps: ["🌱", "🌸", "🍎"] },       // sprout → blossom → fruit
    ],

    // ---- Writing (Letter Maker, Little Letter Maker, Number Maker; scripts/trace.js) ----
    // How each one is WRITTEN: its strokes, in the order and the direction a school
    // teaches them (round letters start at the top right and go left; the crayon is
    // lifted between strokes). A stroke is its points: [x, y] is a straight line
    // there, [x, y, ax, ay, bx, by] a curve. All in hundredths of the paper.
    STROKES: {
      A: [[[50, 9], [14, 91]], [[50, 9], [86, 91]], [[29, 60], [71, 60]]],
      B: [[[24, 9], [24, 91]], [[24, 9], [70, 29, 56, 9, 70, 14], [24, 48, 70, 44, 56, 48], [78, 70, 62, 48, 78, 54], [24, 91, 78, 86, 62, 91]]],
      C: [[[83, 24], [16, 50, 62, -2, 16, 6], [83, 76, 16, 94, 62, 102]]],
      D: [[[24, 9], [24, 91]], [[24, 9], [82, 50, 60, 9, 82, 24], [24, 91, 82, 76, 60, 91]]],
      E: [[[26, 9], [26, 91]], [[26, 9], [78, 9]], [[26, 50], [68, 50]], [[26, 91], [78, 91]]],
      F: [[[28, 9], [28, 91]], [[28, 9], [80, 9]], [[28, 49], [70, 49]]],
      G: [[[83, 24], [16, 50, 62, -2, 16, 6], [84, 76, 16, 94, 60, 104], [84, 54], [54, 54]]],
      H: [[[20, 9], [20, 91]], [[80, 9], [80, 91]], [[20, 50], [80, 50]]],
      I: [[[50, 9], [50, 91]], [[26, 9], [74, 9]], [[26, 91], [74, 91]]],
      J: [[[66, 9], [66, 64], [18, 72, 66, 100, 22, 100]]],
      K: [[[24, 9], [24, 91]], [[78, 9], [25, 52], [80, 91]]],
      L: [[[26, 9], [26, 91], [80, 91]]],
      M: [[[15, 9], [15, 91]], [[15, 9], [50, 62], [85, 9], [85, 91]]],
      N: [[[20, 9], [20, 91]], [[20, 9], [80, 91], [80, 9]]],
      O: [[[50, 9], [15, 50, 30.7, 9, 15, 27.4], [50, 91, 15, 72.6, 30.7, 91], [85, 50, 69.3, 91, 85, 72.6], [50, 9, 85, 27.4, 69.3, 9]]],
      P: [[[26, 9], [26, 91]], [[26, 9], [78, 31, 62, 9, 78, 15], [26, 53, 78, 47, 62, 53]]],
      Q: [[[50, 9], [15, 48.5, 30.7, 9, 15, 26.7], [50, 88, 15, 70.3, 30.7, 88], [85, 48.5, 69.3, 88, 85, 70.3], [50, 9, 85, 26.7, 69.3, 9]], [[56, 68], [86, 93]]],
      R: [[[25, 9], [25, 91]], [[25, 9], [76, 30, 62, 9, 76, 15], [25, 51, 76, 45, 62, 51], [80, 91]]],
      S: [[[80, 24], [20, 30, 66, 0, 20, 4], [80, 69, 20, 54, 80, 44], [18, 76, 80, 97, 32, 100]]],
      T: [[[50, 9], [50, 91]], [[16, 9], [84, 9]]],
      U: [[[18, 9], [18, 58], [82, 58, 18, 102, 82, 102], [82, 9]]],
      V: [[[16, 9], [50, 91], [84, 9]]],
      W: [[[13, 9], [32, 91], [50, 32], [68, 91], [87, 9]]],
      X: [[[18, 9], [82, 91]], [[82, 9], [18, 91]]],
      Y: [[[18, 9], [50, 50]], [[82, 9], [50, 50], [50, 91]]],
      Z: [[[18, 9], [82, 9], [18, 91], [82, 91]]],
      // small letters stand on lines: 7 is the sky, 36 the middle, 71 the ground, 93 below it
      a: [[[74, 43], [26, 54, 68, 32, 26, 32], [74, 64, 26, 76, 66, 76], [74, 36], [74, 71]]],
      b: [[[27, 7], [27, 71]], [[27, 46], [75, 53.5, 34, 31, 75, 31], [27, 62, 75, 76, 34, 76]]],
      c: [[[74, 44], [26, 53.5, 62, 31, 26, 31], [74, 63, 26, 76, 62, 76]]],
      d: [[[74, 43], [26, 54, 68, 32, 26, 32], [74, 64, 26, 76, 66, 76], [74, 7], [74, 71]]],
      e: [[[27, 53], [74, 53], [50, 36, 74, 42, 64, 36], [26, 54, 36, 36, 26, 43], [72, 64, 26, 76, 62, 75]]],
      f: [[[72, 13], [44, 24, 62, 4, 44, 6], [44, 71]], [[26, 36], [66, 36]]],
      g: [[[74, 43], [26, 54, 68, 32, 26, 32], [74, 64, 26, 76, 66, 76], [74, 36], [74, 78], [28, 87, 74, 98, 36, 97]]],
      h: [[[27, 7], [27, 71]], [[27, 47], [73, 52, 33, 32, 73, 31], [73, 71]]],
      i: [[[50, 36], [50, 71]], [[50, 16]]],
      j: [[[58, 36], [58, 78], [26, 86, 58, 98, 32, 97]], [[58, 16]]],
      k: [[[28, 7], [28, 71]], [[70, 36], [29, 55], [72, 71]]],
      l: [[[50, 7], [50, 71]]],
      m: [[[16, 36], [16, 71]], [[16, 46], [50, 50, 22, 33, 50, 32], [50, 71]], [[50, 46], [84, 50, 56, 33, 84, 32], [84, 71]]],
      n: [[[27, 36], [27, 71]], [[27, 47], [73, 52, 33, 32, 73, 31], [73, 71]]],
      o: [[[50, 36], [25, 53.5, 36.2, 36, 25, 43.8], [50, 71, 25, 63.2, 36.2, 71], [75, 53.5, 63.8, 71, 75, 63.2], [50, 36, 75, 43.8, 63.8, 36]]],
      p: [[[27, 36], [27, 93]], [[27, 46], [75, 53.5, 34, 31, 75, 31], [27, 62, 75, 76, 34, 76]]],
      q: [[[73, 43], [25, 54, 67, 32, 25, 32], [73, 64, 25, 76, 65, 76], [73, 36], [73, 93]]],
      r: [[[34, 36], [34, 71]], [[34, 48], [70, 41, 40, 34, 60, 33]]],
      s: [[[70, 42], [30, 45, 62, 32, 30, 34], [70, 62, 30, 56, 70, 51], [28, 65, 70, 75, 38, 74]]],
      t: [[[50, 15], [50, 71]], [[27, 36], [73, 36]]],
      u: [[[27, 36], [27, 55], [73, 56, 27, 76, 73, 76], [73, 36], [73, 71]]],
      v: [[[24, 36], [50, 71], [76, 36]]],
      w: [[[13, 36], [32, 71], [50, 40], [68, 71], [87, 36]]],
      x: [[[26, 36], [74, 71]], [[74, 36], [26, 71]]],
      y: [[[26, 36], [51, 69]], [[76, 36], [34, 93]]],
      z: [[[26, 36], [74, 36], [26, 71], [74, 71]]],
      "0": [[[50, 9], [18, 50, 32.3, 9, 18, 27.4], [50, 91, 18, 72.6, 32.3, 91], [82, 50, 67.7, 91, 82, 72.6], [50, 9, 82, 27.4, 67.7, 9]]],
      "1": [[[50, 9], [50, 91]]],
      "2": [[[20, 28], [79, 30, 24, 2, 79, 4], [20, 91, 79, 54, 40, 74], [82, 91]]],
      "3": [[[22, 21], [46, 48, 40, -4, 104, 34], [20, 79, 108, 58, 52, 112]]],
      "4": [[[34, 9], [16, 60], [84, 60]], [[64, 9], [64, 91]]],
      "5": [[[28, 9], [25, 44], [20, 80, 108, 28, 76, 112]], [[28, 9], [78, 9]]],
      "6": [[[68, 9], [19, 64, 40, 18, 19, 40], [50, 91, 19, 82, 32, 91], [81, 67, 68, 91, 81, 81], [21, 62, 81, 46, 34, 44]]],
      "7": [[[18, 9], [82, 9], [38, 91]]],
      "8": [[[76, 24], [23, 29, 66, 4, 23, 4], [79, 70, 23, 50, 79, 48], [50, 91, 79, 83, 66, 91], [21, 70, 34, 91, 21, 83], [76, 24, 21, 50, 76, 46]]],
      "9": [[[79, 31], [50, 9, 79, 17, 67, 9], [21, 31, 33, 9, 21, 17], [50, 53, 21, 45, 33, 53], [79, 31, 67, 53, 79, 45], [70, 91, 80, 50, 76, 74]]],
    },
    // The words he writes, one letter at a time: his own name first, then his
    // friends' and ones he can read. Together they use every letter.
    WRITE_WORDS: [
      { word: "Josh", art: "Josh" }, { word: "River", art: "River" }, { word: "Viraj", art: "Viraj" }, { word: "Asher", art: "Asher" },
      { word: "mom", emoji: "👩" }, { word: "dad", emoji: "👨" }, { word: "cat", emoji: "🐱" }, { word: "dog", emoji: "🐶" },
      { word: "fox", emoji: "🦊" }, { word: "bus", emoji: "🚌" }, { word: "van", emoji: "🚐" }, { word: "bug", emoji: "🐞" },
      { word: "zoo", emoji: "grow:5|🦁" }, { word: "frog", emoji: "🐸" }, { word: "duck", emoji: "🦆" }, { word: "fish", emoji: "🐟" },
      { word: "milk", emoji: "🥛" }, { word: "swim", emoji: "🏊" }, { word: "yes", emoji: "👍" }, { word: "jet", emoji: "✈️" },
      { word: "pizza", emoji: "🍕" }, { word: "queen", emoji: "👸" }, { word: "truck", emoji: "🚚" }, { word: "web", emoji: "🕸️" },
    ],

    // ---- The Big Red One (feature-conjunction: color × shape) ----
    CONJ_COLORS: [
      { name: "red", hex: "#e23636" }, { name: "blue", hex: "#2b6cff" },
      { name: "green", hex: "#38b000" }, { name: "yellow", hex: "#f6bd16" },
    ],
    CONJ_SHAPES: [
      { name: "circle", svg: '<circle cx="50" cy="50" r="40"/>' },
      { name: "square", svg: '<rect x="14" y="14" width="72" height="72" rx="10"/>' },
      { name: "star", svg: '<polygon points="50,8 61,38 94,38 67,58 78,90 50,70 22,90 33,58 6,38 39,38"/>' },
      { name: "heart", svg: '<path d="M50 30 C36 10 8 16 8 40 C8 64 36 74 50 90 C64 74 92 64 92 40 C92 16 64 10 50 30 Z"/>' },
    ],

    // ---- Will It Stick? (magnetic vs not — a science sort) ----
    // NOTE ON TRUTH: only clearly ferromagnetic (steel/iron) items go in "Sticks".
    // Coins (🪙) are NOT magnetic and keys (🔑) are usually brass — both removed to
    // avoid teaching a falsehood a child would disprove with a real magnet.
    MAGNET_SETS: [
      { name: "magnet", bins: [
        { label: "Sticks", emoji: "🧲", items: ["🔩", "⚙️", "📎", "🥫", "🔧", "🧷"] },
        { label: "No", emoji: "🚫", items: ["🪵", "🧸", "🍎", "📗", "🧦", "🎈"] },
      ] },
    ],

    // ---- I Spy: Find Them All (category hunt) ----
    // DISJOINT sets — every emoji belongs to exactly ONE category, so a filler
    // from another category can never accidentally be a hidden member.
    // `name` is the SPOKEN umbrella term (Sort and Count reads it aloud). It
    // MUST be true for EVERY item in the set — "things that go" covers a plane,
    // a bike and a tractor, whereas "cars and trucks" would falsely name them
    // (a correctness bug for a non-reader whose audio is the instruction).
    FIND_CATEGORIES: [
      { id: "animals", icon: "🐾", name: "animals", items: ["🐶", "🐱", "🐰", "🦊", "🐸", "🐵", "🐷", "🐻", "🦁", "🐼"] },
      { id: "vehicles", icon: "🚦", name: "things that go", items: ["🚗", "🚌", "🚒", "🚜", "🚲", "✈️", "🚁", "🚚"] },
      { id: "food", icon: "🍽️", name: "foods", items: ["🍎", "🍌", "🍓", "🍇", "🍊", "🍪", "🍕", "🥕"] },
      { id: "sky", icon: "🌌", name: "sky things", items: ["⭐", "🌙", "☀️", "🌈", "☁️", "🌟"], excludeFillers: ["✈️", "🚁"] }, // a plane IS a defensible sky thing — never a "wrong" filler (audit)
    ],

    // ---- Shape's Real Twin (3D solids → a real-world object of that shape) ----
    // Each solid has a friendly SVG and self-naming real objects. Disjoint sets.
    SOLID_SETS: [
      { name: "Ball", objects: ["⚽", "🏀", "🌍", "🍊"],
        svg: '<circle cx="50" cy="55" r="34" fill="#5ec8ff" stroke="#2b6cff" stroke-width="2.5"/><ellipse cx="40" cy="44" rx="11" ry="7" fill="rgba(255,255,255,0.55)"/>' },
      { name: "Box", objects: ["📦", "🎲", "🧊"],
        svg: '<polygon points="30,38 60,38 72,26 42,26" fill="#ffe08a"/><rect x="30" y="38" width="30" height="36" fill="#ffb703"/><polygon points="60,38 72,26 72,62 60,74" fill="#e59400"/>' },
      { name: "Cone", objects: ["🍦", "🥕"],
        svg: '<polygon points="50,22 68,72 32,72" fill="#ff8fa3"/><ellipse cx="50" cy="72" rx="18" ry="6" fill="#e05e77"/>' },
      { name: "Can", objects: ["🥫", "🥁", "🔋"],
        svg: '<ellipse cx="50" cy="30" rx="20" ry="7" fill="#a0d468"/><rect x="30" y="30" width="40" height="42" fill="#7be08a"/><ellipse cx="50" cy="72" rx="20" ry="7" fill="#5cc46a"/>' },
    ],

    // ---- Picture Squares (mini picture-sudoku) — trios of distinct pictures ----
    SQUARE_TRIOS: [
      ["🍎", "🍌", "🍓"],
      ["🐶", "🐱", "🐰"],
      ["⭐", "❤️", "🔵"],
      ["🚗", "🚀", "🚌"],
      ["☀️", "🌙", "🌈"],
      ["🐝", "🦋", "🐞"],
    ],
    // 4-picture sets for the harder 4×4 Picture Squares tier (mastery-gated).
    SQUARE_QUADS: [
      ["🍎", "🍌", "🍓", "🍇"],
      ["🐶", "🐱", "🐰", "🐸"],
      ["⭐", "❤️", "🔵", "🟢"],
      ["🚗", "🚀", "🚌", "🚂"],
      ["☀️", "🌙", "🌈", "⚡"],
    ],
    // ---- Read & Do: first decodable sentences (read → tap the matching picture) ----
    // Each sentence is a few short, decodable/sight words ABOUT its `answer`
    // picture; `pics` are the 3 choices (answer + 2 distractors). The spoken
    // prompt reads the whole sentence (👂), so it's playable with sound off too.
    // Ground truth (answer really matches the sentence) is locked in content.test.
    SENTENCES: [
      { text: "the dog can run", answer: "🐶", pics: ["🐶", "🐱", "🐰"] },
      { text: "a cat is sad", answer: "🐱", pics: ["🐱", "🐶", "🐭"] },
      { text: "the sun is hot", answer: "☀️", pics: ["☀️", "🌙", "⭐"] },
      { text: "a big pig", answer: "🐷", pics: ["🐷", "🐔", "🐭"] },
      { text: "the bug is red", answer: "🐞", pics: ["🐞", "🦋", "🐝"] },
      { text: "a fish can swim", answer: "🐟", pics: ["🐟", "🐦", "🐸"] },
      { text: "the frog can hop", answer: "🐸", pics: ["🐸", "🐢", "🐍"] },
      { text: "a red bus", answer: "🚌", pics: ["🚌", "🚗", "🚂"] },
    ],
    // ---- Listen & Answer: hear a tiny story, tap who has the thing ----
    // Each story is 3 (character has object) pairs. The 👂 narrates it, but the
    // scene also SHOWS each pairing, so it's playable with sound off (look &
    // answer). Names (cn/on) drive the narration; the truth (who has what) is
    // locked in content.test — a story can never point to the wrong answer.
    LISTEN_STORIES: [
      { pairs: [{ c: "🐶", cn: "dog", o: "🦴", on: "bone" }, { c: "🐱", cn: "cat", o: "🐟", on: "fish" }, { c: "🐰", cn: "bunny", o: "🥕", on: "carrot" }] },
      { pairs: [{ c: "🐻", cn: "bear", o: "🍯", on: "honey" }, { c: "🐭", cn: "mouse", o: "🧀", on: "cheese" }, { c: "🐵", cn: "monkey", o: "🍌", on: "banana" }] },
      { pairs: [{ c: "🐧", cn: "penguin", o: "🐟", on: "fish" }, { c: "🦁", cn: "lion", o: "🥩", on: "meat" }, { c: "🐴", cn: "horse", o: "🍎", on: "apple" }] },
      { pairs: [{ c: "🧒", cn: "Josh", o: "⚽", on: "ball" }, { c: "👦", cn: "River", o: "🎈", on: "balloon" }, { c: "🧑", cn: "Viraj", o: "🚗", on: "car" }] },
      { pairs: [{ c: "👦🏻", cn: "Asher", o: "🪁", on: "kite" }, { c: "🧑🏽", cn: "Raegar", o: "🛴", on: "scooter" }, { c: "🧒", cn: "Josh", o: "🚚", on: "truck" }] },
    ],

    // ---- Who Is It? (multi-attribute deduction) ----
    // Two positive attributes: a body color and a held item. All 6 combos are
    // distinct, so a (color + item) clue pair always narrows to exactly one.
    DEDUCE_COLORS: [
      { key: "red", hex: "#e23636", dot: "🔴" },
      { key: "blue", hex: "#2b6cff", dot: "🔵" },
      { key: "green", hex: "#38b000", dot: "🟢" },
    ],
    DEDUCE_ITEMS: [
      { key: "star", emoji: "⭐" },
      { key: "balloon", emoji: "🎈" },
    ],

    // ---- Follow the Path: the road the car drives home, one stroke each (scripts/trace.js) ----
    ROADS: [
      [[20, 10], [74, 26, 48, 6, 74, 10], [26, 48, 74, 40, 26, 34], [74, 68, 26, 62, 74, 54], [48, 88, 74, 80, 62, 88]],
      [[78, 10], [30, 22, 60, 6, 30, 6], [50, 42, 30, 36, 50, 28], [22, 66, 50, 58, 22, 50], [70, 86, 22, 88, 52, 92]],
      [[50, 9], [20, 30, 34, 10, 20, 16], [78, 46, 20, 46, 78, 30], [66, 72, 78, 58, 80, 72], [24, 86, 50, 72, 24, 66]],
    ],
    // ---- Dot to Dot and ABC Dots: a real outline, and the picture that is exactly
    // that shape (tools/toy-art.py cuts it out along these very lines). The last
    // point is the first one again: the crayon closes it by itself. Easiest first.
    DOT_PICTURES: [
      { id: "kite", name: "a kite", line: [[50, 9], [86, 36], [50, 82], [14, 36], [50, 9]] },
      { id: "house", name: "a house", line: [[16, 88], [16, 44], [50, 13], [84, 44], [84, 88], [16, 88]] },
      { id: "star", name: "a star", line: [[27, 73], [50, 22], [73, 73], [13.2, 41.5], [86.8, 41.5], [27, 73]] },
      { id: "gem", name: "a diamond", line: [[28, 20], [72, 20], [87, 44], [50, 86], [13, 44], [28, 20]] },
      { id: "heart", name: "a heart", line: [[50, 36], [73, 14, 52, 22, 62, 14], [87, 42, 84, 14, 88, 28], [50, 86, 86, 60, 62, 74], [13, 42, 38, 74, 14, 60], [27, 14, 12, 28, 16, 14], [50, 36, 38, 14, 48, 22]] },
      { id: "cone", name: "an ice cream", line: [[50, 91], [80, 53], [80, 27, 91, 46, 90, 32], [50, 9, 80, 15, 66, 9], [20, 27, 34, 9, 20, 15], [20, 53, 10, 32, 9, 46], [50, 91]] },
      { id: "fish", name: "a fish", line: [[13, 48], [44, 26, 18, 36, 28, 26], [87, 24, 62, 26, 66, 50], [76, 48, 80, 32, 76, 40], [87, 72, 76, 56, 80, 64], [44, 70, 66, 46, 62, 70], [13, 48, 28, 70, 18, 60]] },
      { id: "crown", name: "a crown", line: [[14, 80], [14, 30], [33, 54], [50, 18], [67, 54], [86, 30], [86, 80], [14, 80]] },
      { id: "truck", name: "a truck", line: [[13, 72], [13, 42], [46, 42], [46, 20], [78, 20], [87, 46], [87, 72], [13, 72]] },
      { id: "cat", name: "a cat", line: [[34, 38], [66, 38, 44, 35, 56, 35], [82, 16], [87, 60, 90, 30, 91, 46], [50, 85, 85, 75, 70, 85], [13, 60, 30, 85, 15, 75], [18, 16, 9, 46, 10, 30], [34, 38]] },
      { id: "rocket", name: "a rocket", line: [[50, 9], [72, 34, 64, 13, 72, 23], [72, 60], [87, 88, 83, 65, 88, 76], [50, 82, 76, 84, 64, 82], [13, 88, 36, 82, 24, 84], [28, 60, 12, 76, 17, 65], [28, 34], [50, 9, 28, 23, 36, 13]] },
    ],

    // ================= Road to 140 — Wave 1 content =================
    // Opposites: ONE direction per pair (prompt = a-emoji, answer = b-emoji) so a
    // distractor (another pair's b) can never be a valid opposite of the prompt
    // AND never equals the prompt emoji. Each concept appears in exactly one pair.
    OPPOSITE_PAIRS: [
      { a: "hot", ae: "🔥", b: "cold", be: "🧊" },
      { a: "big", ae: "🐘", b: "small", be: "🐭", avoid: ["🐌"] }, // a snail reads as "small" too — never its distractor (audit)
      { a: "day", ae: "☀️", b: "night", be: "🌙" },
      { a: "up", ae: "⬆️", b: "down", be: "⬇️" },
      { a: "happy", ae: "😊", b: "sad", be: "😢" },
      { a: "open", ae: "📖", b: "closed", be: "📕" },
      { a: "wet", ae: "💧", b: "dry", be: "🏜️" },
      { a: "fast", ae: "🐆", b: "slow", be: "🐌" },
    ],
    // Tracks: each track TYPE appears once and each animal once, so the drawn
    // track uniquely identifies the answer among any 3 distinct-animal choices.
    // A duck IS a bird, so a generic 🐦 can never coexist with 🦆 (its track would
    // be a defensibly-correct distractor). The cloven print belongs to a 🦌 deer,
    // not a single-hoofed 🐴 horse. Every animal is its own distinct category.
    TRACKS: [
      { track: "paw", animal: "🐶", name: "dog" },
      { track: "snake", animal: "🐍", name: "snake" },
      { track: "hoof", animal: "🦌", name: "deer" },
      { track: "web", animal: "🦆", name: "duck" },
      { track: "hop", animal: "🐰", name: "bunny" },
      { track: "claw", animal: "🐻", name: "bear" },
    ],
    // Animal sounds: sounds unique, animals unique (self-naming pictures). 🐑 is
    // fine here — both "sheep" and "lamb" say BAA, so the answer is unambiguous.
    // (each word is also the name of the real sound in scripts/sounds.js, which he hears)
    ANIMAL_SOUNDS: [
      { sound: "MOO", animal: "🐮", name: "cow" },
      { sound: "WOOF", animal: "🐶", name: "dog" },
      { sound: "MEOW", animal: "🐱", name: "cat" },
      { sound: "QUACK", animal: "🦆", name: "duck" },
      { sound: "BAA", animal: "🐑", name: "sheep" },
      { sound: "OINK", animal: "🐷", name: "pig" },
    ],
    // Nocturnal sort (its own tile, distinct from the day/night SCENE sorter).
    NIGHT_DAY_SETS: [
      { name: "nightday", bins: [
        { label: "Night", emoji: "🌙", why: "Owls wake up when the moon comes out!", items: ["🦉", "🦇", "🦝"] },
        { label: "Day", emoji: "☀️", why: "These friends play when the sun is up!", items: ["🐓", "🐝", "🦋"] },
      ] },
    ],
    // Speed sort.
    FAST_SLOW_SETS: [
      { name: "fastslow", bins: [
        { label: "Fast", emoji: "💨", why: "A cheetah is the fastest runner of all!", items: ["🐆", "🚀", "🏎️", "⚡"] },
        { label: "Slow", emoji: "🐌", why: "A snail creeps along ever so slowly.", items: ["🐌", "🐢", "🦥", "🚶"] },
      ] },
    ],
    // Star Search distractor pool (space things that are NOT a star).
    STAR_POOL: ["🌙", "☁️", "🚀", "🛸", "🪐"],

    // ================= Road to 140 — Wave 2 content =================
    // Weight pairs (heavier listed FIRST). Kid-obvious only; no emoji in two pairs.
    WEIGHT_PAIRS: [
      { heavy: "🐘", heavyName: "elephant", light: "🐭", lightName: "mouse" },
      { heavy: "🐻", heavyName: "bear", light: "🐰", lightName: "bunny" },
      { heavy: "🚗", heavyName: "car", light: "🎈", lightName: "balloon" },
      { heavy: "🐋", heavyName: "whale", light: "🐟", lightName: "fish" },
      { heavy: "🪨", heavyName: "rock", light: "🍃", lightName: "leaf" },
      { heavy: "🐴", heavyName: "horse", light: "🐤", lightName: "chick" },
    ],
    // Shapes for Count the Sides (circle = 0 straight sides).
    SIDE_SHAPES: [
      { name: "triangle", sides: 3, svg: '<polygon points="50,8 92,88 8,88"/>' },
      { name: "square", sides: 4, svg: '<rect x="14" y="14" width="72" height="72"/>' },
      { name: "rectangle", sides: 4, svg: '<rect x="8" y="26" width="84" height="48"/>' },
      { name: "pentagon", sides: 5, svg: '<polygon points="50,6 92,38 76,90 24,90 8,38"/>' },
      { name: "hexagon", sides: 6, svg: '<polygon points="50,6 88,28 88,72 50,94 12,72 12,28"/>' },
      { name: "circle", sides: 0, svg: '<circle cx="50" cy="50" r="42"/>' },
    ],
    // Ending sounds: word's LAST letter, all final letters DISTINCT, self-naming.
    END_WORDS: [
      { emoji: "🚌", word: "bus", letter: "S" },
      { emoji: "🐱", word: "cat", letter: "T" },
      { emoji: "☀️", word: "sun", letter: "N" },
      { emoji: "🥤", word: "cup", letter: "P" },
      { emoji: "🐶", word: "dog", letter: "G" },
      { emoji: "⭐", word: "star", letter: "R" },
      { emoji: "🛏️", word: "bed", letter: "D" },
      { emoji: "🧦", word: "sock", letter: "K" },
    ],
    // Missing middle vowel of a pictured CVC word (the picture is control-of-error).
    VOWEL_WORDS: [
      { emoji: "🐱", word: "cat", vowel: "a" },
      { emoji: "🐶", word: "dog", vowel: "o" },
      { emoji: "☀️", word: "sun", vowel: "u" },
      { emoji: "🐷", word: "pig", vowel: "i" },
      { emoji: "🛏️", word: "bed", vowel: "e" },
      { emoji: "🎩", word: "hat", vowel: "a" },
      { emoji: "🕸️", word: "web", vowel: "e" },
      { emoji: "🐛", word: "bug", vowel: "u" },
    ],
    // Word families: 3 sets of two disjoint rimes; every picture self-names.
    WORD_FAMILIES: [
      { name: "at-og", bins: [
        { label: "-at", words: [{ emoji: "🐱", word: "cat" }, { emoji: "🎩", word: "hat" }, { emoji: "🦇", word: "bat" }] },
        { label: "-og", words: [{ emoji: "🐶", word: "dog" }, { emoji: "🪵", word: "log" }, { emoji: "🐸", word: "frog" }] },
      ] },
      { name: "en-ug", bins: [
        { label: "-en", words: [{ emoji: "🐔", word: "hen" }, { emoji: "🖊️", word: "pen" }, { emoji: "🔟", word: "ten" }] },
        { label: "-ug", words: [{ emoji: "🐛", word: "bug" }, { emoji: "☕", word: "mug" }] },
      ] },
      { name: "ed-un", bins: [
        { label: "-ed", words: [{ emoji: "🛏️", word: "bed" }, { emoji: "🔴", word: "red" }, { emoji: "🛷", word: "sled" }] },
        { label: "-un", words: [{ emoji: "☀️", word: "sun" }, { emoji: "🏃", word: "run" }] },
      ] },
    ],
    // Big/little letter concentration — upper/lower differ visibly; NO I or L
    // (their lowercase forms are the iOS confusable pair).
    LETTER_PAIR_POOL: ["A", "B", "D", "E", "G", "M", "N", "Q", "R", "T"],

    // ================= Road to 140 — Wave 3 content =================
    // Silly Stories: absurd animal+item combos. Animals and items are DISJOINT
    // sets (an item never doubles as an animal) so the composite card is clear.
    SILLY_SCENES: [
      { animal: "🐶", item: "🎩", say: "The dog wears a hat!" },
      { animal: "🐱", item: "👑", say: "The cat wears a crown!" },
      { animal: "🐸", item: "👟", say: "The frog wears a shoe!" },
      { animal: "🐷", item: "🎈", say: "The pig holds a balloon!" },
      { animal: "🐵", item: "🕶️", say: "The monkey wears sunglasses!" },
      { animal: "🐰", item: "☂️", say: "The bunny holds an umbrella!" },
    ],
    // Build the Sentence: short, spoken-supported, decodable-leaning; <= 5 words.
    BUILD_SENTENCES: [
      { emoji: "🐶💤", words: ["The", "dog", "naps"] },
      { emoji: "🐱🥛", words: ["The", "cat", "likes", "milk"] },
      { emoji: "☀️🔆", words: ["The", "sun", "is", "hot"] },
      { emoji: "🐸🦘", words: ["The", "frog", "can", "hop"] },
      { emoji: "🐦🎵", words: ["The", "bird", "can", "sing"] },
      { emoji: "🐟🌊", words: ["The", "fish", "can", "swim"] },
    ],
    // Mental rotation — ASYMMETRIC filled shapes only (a rotated symmetric shape
    // would be indistinguishable). Curated to exactly these four.
    SHAPES_ASYM: [
      { name: "arrow", svg: '<polygon points="8,38 58,38 58,20 92,50 58,80 58,62 8,62"/>' },
      { name: "flag", svg: '<polygon points="20,8 20,92 27,92 27,52 72,36 27,20 27,8"/>' },
      { name: "boot", svg: '<polygon points="30,8 55,8 55,60 88,60 88,88 30,88"/>' },
      { name: "bolt", svg: '<polygon points="56,6 24,52 46,52 36,94 80,40 56,40 70,6"/>' },
    ],
    // More-in-scene: two kinds counted against each other.
    SCENE_KINDS: [
      { a: "🐟", b: "🦆" }, { a: "🐸", b: "🐢" }, { a: "⛵", b: "🦦" }, { a: "🦫", b: "🐠" }, // all of them at home in a pond (there used to be cars in it)
    ],
    // Little Detective: 6 UNIQUE kind×color cards, so a (kind + color) clue pair
    // always narrows to exactly one. Each emoji truly is that kind and color.
    CLUE_CARDS: [
      { kind: "animal", color: "red", emoji: "🐞" },
      { kind: "animal", color: "blue", emoji: "🐳" },
      { kind: "animal", color: "green", emoji: "🐸" },
      { kind: "vehicle", color: "red", emoji: "🚗" },
      { kind: "vehicle", color: "blue", emoji: "🚙" },
      { kind: "vehicle", color: "yellow", emoji: "🚕" }, // 🚜 renders RED on Apple emoji (audit) — 🚕 is yellow on every vendor
    ],
    // Count the Blocks — single-height iso layouts (grid [col,row] cells).
    BLOCK_LAYOUTS: [
      [[0, 0], [1, 0], [2, 0]],
      [[0, 0], [1, 0], [2, 0], [3, 0]],
      [[0, 0], [1, 0], [0, 1], [1, 1]],
      [[0, 0], [1, 0], [2, 0], [0, 1]],
      [[0, 0], [0, 1], [0, 2]],
      [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1]],
      [[0, 0], [1, 0], [0, 1]],
      [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1]],
    ],

    // ================= Road to 140 — Wave 4 content =================
    // Who Eats This? — SIX iconic food↔animal pairs whose diets don't overlap in
    // kid-canon (rabbit-carrot, dog-bone, panda-bamboo, monkey-banana,
    // squirrel-acorn, mouse-cheese). `eaters` lists every plausible eater in the
    // pool so no distractor is ever also-correct (the alsoOk discipline).
    FOOD_EATERS: [
      { food: "🥕", say: "the carrot", answer: "🐰", eaters: ["🐰"] },
      { food: "🦴", say: "the bone", answer: "🐶", eaters: ["🐶"] },
      { food: "🎋", say: "the bamboo", answer: "🐼", eaters: ["🐼"] },
      { food: "🍌", say: "the banana", answer: "🐵", eaters: ["🐵"] },
      { food: "🌰", say: "the acorn", answer: "🐿️", eaters: ["🐿️"] },
      { food: "🧀", say: "the cheese", answer: "🐭", eaters: ["🐭"] },
    ],
    // Simon Says: Touch! — five zones, each on that part of the picture of Josh
    // (tools/buddy-art.py t_simon, one 3:5 picture). x/y are CENTER percentages of
    // it; 80px zone buttons. The box below is the smallest one (a 320px phone), and
    // every pair is ≥14px apart in it (restated + checked in content.test.js).
    BODY_PARTS: [
      { key: "head", label: "head", emoji: "😀", x: 50, y: 27 },
      { key: "hand", label: "hand", emoji: "✋", x: 14, y: 50.5 },
      { key: "tummy", label: "tummy", emoji: "🎽", x: 50, y: 51 },
      { key: "knee", label: "knee", emoji: "🦵", x: 37, y: 73 },
      { key: "foot", label: "foot", emoji: "👣", x: 67, y: 91.5 },
    ],
    BODY_FIGURE_BOX: { w: 288, h: 480, dot: 80, minGap: 14 },
    // Team House Build — fixed 6-step build order, each with a spoken line.
    HOUSE_STEPS: [
      { emoji: "🟫", say: "the floor" },
      { emoji: "🧱", say: "a wall" },
      { emoji: "🪟", say: "a window" },
      { emoji: "🚪", say: "the door" },
      { emoji: "🔺", say: "the roof" },
      { emoji: "🚩", say: "a flag on top" },
    ],
    // Hello Around the World — each friend greets in a language from their
    // heritage (matches FRIENDS + the profile). The zh line uses the zh-CN voice.
    GREETINGS: [
      { name: "Josh", word: "Hello!", say: "Hello!" },
      { name: "River", word: "你好!", say: "你好", lang: "zh-CN" },
      { name: "Viraj", word: "Namaste!", say: "Namaste!" },
      { name: "Raegar", word: "Privet!", say: "Privet!" },
      { name: "Asher", word: "你好呀!", say: "你好呀", lang: "zh-CN" },
    ],
    // Grandma's Visit — hunt grandma's 3 things among Josh's toys (disjoint sets).
    GRANDMA_ITEMS: {
      targets: [
        { emoji: "🀄", say: "her mahjong tile" },
        { emoji: "🏮", say: "her red lantern" },
        { emoji: "🍵", say: "her cup of tea" },
      ],
      toys: ["🚗", "🧸", "⚽", "🎈", "🦖", "🚀"],
    },

    // ================= Road to 180 — Set 2, Wave 5 content =================
    // Month Train — canonical order; each car carries a season tint + icon. Feb
    // gets the birthday 💘 (the profile's Valentine hook). All emoji ≤ Emoji 13.0.
    MONTHS: [
      { name: "January", abbr: "Jan", icon: "❄️", tint: "#5ec8ff" },
      { name: "February", abbr: "Feb", icon: "💘", tint: "#ec4e9c" },
      { name: "March", abbr: "Mar", icon: "🌱", tint: "#7be08a" },
      { name: "April", abbr: "Apr", icon: "🌧️", tint: "#7be08a" },
      { name: "May", abbr: "May", icon: "🌷", tint: "#7be08a" },
      { name: "June", abbr: "Jun", icon: "☀️", tint: "#ffd24d" },
      { name: "July", abbr: "Jul", icon: "🏖️", tint: "#ff9f43" },
      { name: "August", abbr: "Aug", icon: "🌻", tint: "#ff9f43" },
      { name: "September", abbr: "Sep", icon: "🍎", tint: "#ff9f43" },
      { name: "October", abbr: "Oct", icon: "🎃", tint: "#ff7043" },
      { name: "November", abbr: "Nov", icon: "🍂", tint: "#a1887f" },
      { name: "December", abbr: "Dec", icon: "🎄", tint: "#5ec8ff" },
    ],
    // Spell the Big Word — 4-letter, NO repeated letters, picture self-names.
    CVC4_WORDS: [
      { emoji: "🐸", word: "frog" }, { emoji: "🐟", word: "fish" }, { emoji: "⭐", word: "star" },
      { emoji: "🥁", word: "drum" }, { emoji: "✋", word: "hand" }, { emoji: "🥛", word: "milk" },
    ],
    // Five Senses — the SENSE is asked, the BODY PART is the answer (unique 1:1),
    // so a thing that touches several senses can never make a distractor correct.
    SENSES: [
      { q: "see", a: "👁️", name: "eyes" },
      { q: "hear", a: "👂", name: "ears" },
      { q: "smell", a: "👃", name: "nose" },
      { q: "taste", a: "👅", name: "tongue" },
      { q: "touch", a: "✋", name: "hands" },
    ],
    SENSE_THINGS: [
      { thing: "🌸", sense: "smell" }, { thing: "🎵", sense: "hear" }, { thing: "🌈", sense: "see" },
      { thing: "🔔", sense: "hear" }, { thing: "🍋", sense: "taste" }, { thing: "🧸", sense: "touch" },
    ],
    // What Made This? — each effect has ONE unambiguous cause; causes are unique
    // across the set, so any distractor is automatically also-wrong.
    // Each clue carries its own question and answer line: "What made the
    // umbrella?" was the one-size question, and rain does not MAKE an umbrella.
    WEATHER_CLUES: [
      { q: "⛄", name: "the snowman", a: "❄️", cause: "snow", ask: "What made the snowman?", tell: "Snow made the snowman!" },
      { q: "🪁", name: "the flying kite", a: "💨", cause: "wind", ask: "What makes the kite fly?", tell: "Wind makes the kite fly!" },
      { q: "🌻", name: "the open sunflower", a: "☀️", cause: "sunshine", avoid: ["🌧️"], ask: "What makes the sunflower open?", tell: "Sunshine makes the sunflower open!" }, // rain ALSO makes flowers grow — never its distractor (audit)
      { q: "🌂", name: "the umbrella", a: "🌧️", cause: "rain", ask: "What do we need the umbrella for?", tell: "Rain! The umbrella keeps us dry." },
    ],
    // Whose Home Is This? — structure → dweller. Homes unique, animals unique,
    // and every animal lives in exactly ONE of these homes (no overlap).
    ANIMAL_HOMES2: [
      // (the pictures are tools/toy-art.py's "dens", in its order; `avoid`: also right, so never offered as wrong)
      { q: "dens:0|🕸️", name: "the web", a: "🕷️", who: "spider" },
      { q: "dens:1|🍯", name: "the hive", a: "🐝", who: "bee" },
      { q: "dens:2|🐚", name: "the shell", a: "🐌", who: "snail" },
      { q: "dens:3|🕳️", name: "the burrow", a: "🐰", who: "rabbit", avoid: ["🦫"] }, // some beavers dig one
      { q: "dens:4|🌊", name: "the sea", a: "🐠", who: "fish", avoid: ["🐌"] },       // there are sea snails
      { q: "dens:5|🥚", name: "the nest", a: "🐦", who: "bird" },
      { q: "dens:6|🏠", name: "this little house", a: "🐶", who: "dog" },              // his bowl and a bone tell
      { q: "dens:7|🌿", name: "the lodge", a: "🦫", who: "beaver" },
    ],
    // Who Uses This? — community helpers. `users` lists EVERY plausible user of a
    // tool (mutually-exclusive iconic tools here), so distractors are never right.
    HELPER_TOOLS: [
      { tool: "🧯", toolName: "the fire extinguisher", helper: "👩‍🚒", helperName: "firefighter", users: ["👩‍🚒"] }, // 🧯 IS an extinguisher — speak its true name (audit)
      { tool: "🩺", toolName: "the stethoscope", helper: "🧑‍⚕️", helperName: "doctor", users: ["🧑‍⚕️"] },
      { tool: "📚", toolName: "the school books", helper: "🧑‍🏫", helperName: "teacher", users: ["🧑‍🏫"] },
      { tool: "🚜", toolName: "the tractor", helper: "🧑‍🌾", helperName: "farmer", users: ["🧑‍🌾"] },
      { tool: "🍳", toolName: "the frying pan", helper: "👨‍🍳", helperName: "chef", users: ["👨‍🍳"] },
      { tool: "🎨", toolName: "the paint palette", helper: "🧑‍🎨", helperName: "artist", users: ["🧑‍🎨"] },
    ],
    // Two-Letter Teams — consonant blends st / sn / fr. Every picture self-names
    // with a word that starts with its blend (spoken via BLEND_WORDS).
    BLEND_SETS: [{
      name: "blends", prompt: "Which team starts the word?", icons: ["👂", "🔤", "👉"],
      bins: [
        { label: "st", emoji: "st", why: "Star starts with s-t!", items: ["⭐", "🛑"] },
        { label: "sn", emoji: "sn", why: "Snail starts with s-n!", items: ["🐌", "❄️"] },
        { label: "fr", emoji: "fr", why: "Frog starts with f-r!", items: ["🐸", "🍟"] },
      ],
    }],
    BLEND_WORDS: { "⭐": "star", "🛑": "stop", "🐌": "snail", "❄️": "snow", "🐸": "frog", "🍟": "fries" },
    // Set the Table — three items settle into their ghosted outlines (mechanic A).
    TABLE_ITEMS: [
      { emoji: "🍽️", name: "the plate" },
      { emoji: "🥤", name: "the cup" },
      { emoji: "🍴", name: "the fork" },
      { emoji: "🥄", name: "the spoon" },
      { emoji: "🧻", name: "the napkin" },
    ],
    // Hatch the Egg — the surprise babies that hatch out.
    // In the order of the egg's frames (tools/toy-art.py BABIES). Every one of
    // them really hatches from an egg.
    EGG_BABIES: [
      { emoji: "🐣", name: "chick" }, { emoji: "🐢", name: "turtle" },
      { emoji: "🐍", name: "snake" }, { emoji: "🦖", name: "dinosaur" },
      { emoji: "🐊", name: "crocodile" }, { emoji: "🦎", name: "lizard" },
      { emoji: "🐧", name: "penguin" }, { emoji: "🦉", name: "owl" },
    ],
    // Match Them All — the pairs pool (identical-emoji twins).
    MATCH_PAIRS: ["🧤", "🧦", "🥤", "🎩", "👟", "🧩"],

    // ================= Road to 180 — Set 2, Wave 6 content =================
    // The Fruit Graph — the fruits a pictograph can be built from.
    GRAPH_FRUITS: ["🍎", "🍌", "🍇", "🍓", "🍊", "🥝", "🍐", "🍒"],
    // Sandwich Shop — each set's foods are truly edible, the sillies never are.
    MEAL_SETS: [
      { name: "a sandwich", foods: ["🍞", "🧀", "🍅", "🥬"], sillies: ["🧦", "🧸", "🖍️", "⚽", "🪥"] },
      { name: "a fruit salad", foods: ["🍎", "🍌", "🍓", "🍇"], sillies: ["🔑", "🧦", "🚗", "🖍️", "🧱"] },
      { name: "a pizza", foods: ["🍅", "🧀", "🍄", "🌶️"], sillies: ["🎈", "🧦", "🪀", "🔨", "🧸"] },
    ],
    // Splat Studio — the paint colors that splat (color WORD spoken for free).
    SPLAT_COLORS: [
      { hex: "#e23636", name: "red" }, { hex: "#2b6cff", name: "blue" }, { hex: "#38b000", name: "green" },
      { hex: "#f4c430", name: "yellow" }, { hex: "#c77dff", name: "purple" }, { hex: "#ff9f43", name: "orange" },
    ],

    // ================= Road to 180 — Set 2, Wave 7 content =================
    // Copy My Picture / Finish the Butterfly — 3×3 boolean patterns, 3-5 lit cells
    // each, forming simple shapes (index 0..8 = row-major).
    GRID_PATTERNS: [
      [true, false, true, true, true, true, false, false, false],  // heart top (5)
      [false, true, false, true, true, true, false, true, false],  // plus
      [true, false, false, false, true, false, false, false, true], // back-slash
      [true, false, true, false, false, false, true, false, true],  // 4 corners
      [true, true, true, false, true, false, false, true, false],   // T
      [false, false, true, false, true, false, true, false, false], // forward-slash
    ],
    // Left or Right? — any two of these stand side by side; which they are never matters
    LEFT_RIGHT: ["🐶", "🚗", "🍎", "🦖", "⚽", "🐸", "🚀", "🧸", "🎈", "🐱", "🍌", "🐝"],
    // Which Path Leads Home? — each trio is 3 polylines (hero left → house right);
    // the generator picks the unbroken one, the game draws the others with a gap.
    PATH_TRIOS: [
      ["6,50 30,26 54,54 78,34 94,50", "6,50 34,64 58,44 82,64 94,50", "6,50 24,72 50,56 76,72 94,50"],
      ["6,50 22,34 46,52 70,32 94,50", "6,50 30,66 54,48 78,66 94,50", "6,50 40,40 56,72 80,44 94,50"],
      ["6,30 26,64 52,36 74,70 94,50", "6,70 28,44 50,70 76,30 94,50", "6,44 24,30 48,66 72,56 94,50"],
    ],
    // What Goes First? — ONLY physically-forced dressing orders (a truth test
    // restates these). Judgment-call pairs (hat/scarf) are intentionally excluded.
    DRESS_ORDER_PAIRS: [
      { first: { emoji: "🧦", name: "sock" }, second: { emoji: "👟", name: "shoe" } },
      { first: { emoji: "🩲", name: "underwear" }, second: { emoji: "👖", name: "pants" } },
      { first: { emoji: "👕", name: "shirt" }, second: { emoji: "🧥", name: "coat" } },
      { first: { emoji: "👖", name: "pants" }, second: { emoji: "🥾", name: "boots" } },
    ],
    // Who's Behind the Curtain? — each entry carries a SILHOUETTE class; the picker
    // never shows two of the same class together (no look-alike ambiguity).
    CURTAIN_POOL: [
      { emoji: "🐶", name: "a puppy", silhouette: "quadruped" },
      { emoji: "🐦", name: "a bird", silhouette: "flyer" },
      { emoji: "🐟", name: "a fish", silhouette: "swimmer" },
      { emoji: "🚗", name: "a car", silhouette: "vehicle" },
      { emoji: "🌳", name: "a tree", silhouette: "plant" },
      { emoji: "🧑", name: "a person", silhouette: "biped" },
      { emoji: "🐢", name: "a turtle", silhouette: "quadruped" },
      { emoji: "🦋", name: "a butterfly", silhouette: "flyer" },
    ],
    // Word Pairs (sight-word concentration) — visually DISTINCT words (a truth test
    // asserts no two share their first two letters, so no near-form confusion).
    WORD_PAIR_POOL: ["the", "you", "was", "are", "see", "and", "like"],
    // Treasure Hunt — four scene spots + position words (each carries a direction
    // icon). The named spot is the answer; the preposition is spoken flavor.
    TREASURE_SPOTS: [
      { emoji: "🌳", name: "the tree" },
      { emoji: "🪨", name: "the rock" },
      { emoji: "🪑", name: "the bench" },
      { emoji: "🏠", name: "the little house" },
    ],
    PREPOSITIONS: [
      { word: "under", icon: "⬇️" },
      { word: "on top of", icon: "⬆️" },
      { word: "behind", icon: "↩️" },
      { word: "next to", icon: "↔️" },
    ],

    // ================= Road to 180 — Set 2, Wave 8 content =================
    // Team Song — the opening of "Twinkle Twinkle Little Star": C C G G A.
    // Freqs are standard equal-temperament and inside the tone-safe range used
    // elsewhere (Quiet Garden runs 330-523). A truth test asserts 5 notes and
    // the C-C-G-G-A shape.
    TEAM_SONG: [
      { name: "C", freq: 262, color: "#ff6b6b" },
      { name: "C", freq: 262, color: "#ff6b6b" },
      { name: "G", freq: 392, color: "#4dabf7" },
      { name: "G", freq: 392, color: "#4dabf7" },
      { name: "A", freq: 440, color: "#ffd43b" },
      { name: "A", freq: 440, color: "#ffd43b" },
      { name: "G", freq: 392, color: "#4dabf7" },
    ],
    // The Car Wash — four stations in a FIXED order that visibly transform the
    // car. NOTE: soap uses 🧼 (a bar), NOT the bubbles emoji U+1FAE7 (Emoji 14.0),
    // which renders as tofu on iOS 14.2. Each station's `cls` toggles the car art.
    CAR_WASH_STATIONS: [
      { emoji: "🧼", name: "soap", say: "Soap!", cls: "cw--soap" },
      { emoji: "🧽", name: "scrub", say: "Scrub scrub!", cls: "cw--scrub" },
      { emoji: "💦", name: "rinse", say: "Rinse!", cls: "cw--rinse" },
      { emoji: "💨", name: "dry", say: "Dry!", cls: "cw--dry" },
    ],
    CAR_WASH_CARS: ["🚗", "🚙"],
    // Team Copy — three color pads; the leader lights one, the follower copies.
    COPY_PADS: [
      { name: "red", color: "#ff6b6b" },
      { name: "blue", color: "#4dabf7" },
      { name: "green", color: "#69db7c" },
    ],
    // Thank-You Hearts — every card is a valid choice (gratitude has no wrong
    // answer); grandma 👵🏻 is a warm cross-world cameo. Names come from FRIENDS at
    // runtime; this list is the extra grown-ups.
    THANKYOU_EXTRA: [
      { name: "Grandma", emoji: "👵🏻" },
      { name: "Mom", emoji: "👩" },
    ],

    // ================= Road to 200 — Set 3, Wave 9 content =================
    // Duck Pond Stories — acted-out addition. Each actor self-names + has a verb.
    STORY_ACTORS: [
      // one/verbOne: the SINGULAR forms so a spoken story never says "one ducks
      // swim" (audit — the audio IS the instruction for a non-reader).
      // pic: its two frames on the "actors" sheet (toys.js) — waiting, and being counted.
      { emoji: "🦆", name: "ducks", verb: "swim", one: "duck", verbOne: "swims", pic: [0, 1] },
      { emoji: "🐸", name: "frogs", verb: "hop", one: "frog", verbOne: "hops", pic: [3, 4] },
      { emoji: "🐝", name: "bees", verb: "buzz", one: "bee", verbOne: "buzzes", pic: [5, 5], where: "over the pond" },
      { emoji: "🐟", name: "fish", verb: "swim", one: "fish", verbOne: "swims", pic: [6, 6] },
    ],
    // Two Words Make One — TRANSPARENT compounds; each part word is UNIQUE across
    // the list (so the "no shared part" distractor law is auto-satisfied). a/b are
    // the spoken/shown halves; result is the whole-word picture.
    COMPOUND_WORDS: [
      { a: { emoji: "☀️", word: "sun" }, b: { emoji: "🌸", word: "flower" }, result: "🌻", word: "sunflower", parts: ["sun", "flower"] },
      { a: { emoji: "🌧️", word: "rain" }, b: { emoji: "🎀", word: "bow" }, result: "🌈", word: "rainbow", parts: ["rain", "bow"] },
      { a: { emoji: "❄️", word: "snow" }, b: { emoji: "👨", word: "man" }, result: "⛄", word: "snowman", parts: ["snow", "man"] },
      { a: { emoji: "🥤", word: "cup" }, b: { emoji: "🍰", word: "cake" }, result: "🧁", word: "cupcake", parts: ["cup", "cake"] },
      { a: { emoji: "🧈", word: "butter" }, b: { emoji: "🪰", word: "fly" }, result: "🦋", word: "butterfly", parts: ["butter", "fly"] },
      { a: { emoji: "🦷", word: "tooth" }, b: { emoji: "🖌️", word: "brush" }, result: "🪥", word: "toothbrush", parts: ["tooth", "brush"] },
    ],
    // This Goes With That — picture analogies A:B :: C:D. Distractors are curated
    // UNRELATED objects (a truth test restates that none satisfies the relation
    // with C), so no distractor is ever also-correct.
    ANALOGY_SETS: [
      // `say` is how a picture is SPOKEN in a sentence, article and all: the
      // bare word ("rabbit eats carrot. monkey eats what?") was what the voice
      // read, and the caption showed it lowercase. A content test pins every
      // `say` to its `word`.
      { relation: "eats", a: { emoji: "🐰", word: "rabbit", say: "a rabbit" }, b: { emoji: "🥕", word: "carrot", say: "a carrot" }, c: { emoji: "🐵", word: "monkey", say: "a monkey" }, d: { emoji: "🍌", word: "banana", say: "a banana" }, distractors: [{ emoji: "🚗", word: "car" }, { emoji: "⭐", word: "star" }] },
      { relation: "lives in", a: { emoji: "🐟", word: "fish", say: "a fish" }, b: { emoji: "🌊", word: "the water", say: "the water" }, c: { emoji: "🐦", word: "bird", say: "a bird" }, d: { emoji: "🌳", word: "a tree", say: "a tree" }, distractors: [{ emoji: "🍕", word: "pizza" }, { emoji: "🎈", word: "balloon" }] },
      { relation: "grows into", a: { emoji: "🌰", word: "acorn", say: "an acorn" }, b: { emoji: "🌳", word: "tree", say: "a tree" }, c: { emoji: "🥚", word: "egg", say: "an egg" }, d: { emoji: "🐣", word: "chick", say: "a chick" }, distractors: [{ emoji: "🚗", word: "car" }, { emoji: "🧦", word: "sock" }] },
      { relation: "goes with", a: { emoji: "🌧️", word: "rain", say: "rain" }, b: { emoji: "☂️", word: "umbrella", say: "an umbrella" }, c: { emoji: "☀️", word: "sun", say: "the sun" }, d: { emoji: "🕶️", word: "sunglasses", say: "sunglasses" }, distractors: [{ emoji: "🍎", word: "apple" }, { emoji: "🐠", word: "fish" }] },
    ],
    // Baby to Big! — life cycles ordered egg/seed → middle → grown. Reuses the
    // story-order machinery; a truth test restates every canonical order.
    LIFE_CYCLES: [
      // (a picture no emoji has is named outright: the sheet and the place, then the stand-in)
      { name: "butterfly", steps: ["grow:0|🥚", "🐛", "grow:1|🌿", "🦋"] }, // eggs on a leaf → caterpillar → chrysalis → butterfly
      { name: "chicken", steps: ["🥚", "🐣", "🐔"] },
      { name: "frog", steps: ["grow:2|💧", "grow:3|🐟", "🐸"] },            // frogspawn → tadpole → frog
      { name: "tree", steps: ["🌰", "🌱", "grow:4|🌿", "🌳"] },
    ],
    // Fur, Feathers, Scales — a 3-bin covering sort (mutually exclusive; frogs
    // are EXCLUDED — a frog's skin is smooth, neither fur/feathers/scales).
    COAT_SETS: [
      { name: "coverings", prompt: "Fur, feathers, or scales?", icons: ["🐻", "🐦", "🐟"], bins: [
        { label: "Fur", emoji: "🐻", why: "It has fur!", items: ["🐻", "🐰", "🐱", "🐶", "🦁", "🐭"] },
        { label: "Feathers", emoji: "🐦", why: "It has feathers!", items: ["🐦", "🦆", "🐧", "🦉", "🐔", "🦜"] },
        { label: "Scales", emoji: "🐟", why: "It has scales!", items: ["🐟", "🐍", "🦎", "🐊", "🐠", "🐡"] },
      ] },
    ],
    // Where Does It Come From? — food → its single kid-canon source (reuses the
    // helper-tool exclusion shape: `users` is the ONLY valid source, so every
    // distractor is auto-excluded). Truth-tested.
    FOOD_FROM: [
      { tool: "🥛", toolName: "milk", helper: "🐄", helperName: "a cow", users: ["🐄", "🐑"] }, // sheep milk is real → 🐑 is never a WRONG milk distractor
      { tool: "🥚", toolName: "an egg", helper: "🐔", helperName: "a hen", users: ["🐔"] },
      { tool: "🍯", toolName: "honey", helper: "🐝", helperName: "a bee", users: ["🐝"] },
      { tool: "🍎", toolName: "an apple", helper: "🌳", helperName: "a tree", users: ["🌳"] },
      { tool: "🧶", toolName: "wool", helper: "🐑", helperName: "a sheep", users: ["🐑"] },
      { tool: "🥕", toolName: "a carrot", helper: "🌱", helperName: "the garden", users: ["🌱"] },
    ],
    // Fix the Toys — each toy is shown split into a left + right CSS-clipped half;
    // matching the two halves (by key) makes the toy whole. Distinct silhouettes.
    HALF_TOYS: [
      { key: "teddy", emoji: "🧸" }, { key: "car", emoji: "🚗" }, { key: "ball", emoji: "⚽" },
      { key: "balloon", emoji: "🎈" }, { key: "drum", emoji: "🥁" }, { key: "train", emoji: "🚂" },
    ],
    // Tidy Up Time — pick-and-place (mechanic A): each toy has ONE home bin
    // (matched by `home`). Homes are PICTURE-OBVIOUS and non-overlapping — toys→box,
    // books→shelf, art→cup, CLOTHES→laundry basket (a sock never goes in the toy
    // box, so no bin is an also-valid home). The game also SPEAKS the destination
    // when an item is picked up, so a non-reader never has to read the bin label.
    // `put` is where the voice says a thing goes ("The book goes ON the
    // bookshelf"): the label read mid-sentence said "goes in the Bookshelf".
    TIDY_SETS: [
      { items: [
        { emoji: "🧱", name: "block", home: "box" }, { emoji: "📕", name: "book", home: "shelf" },
        { emoji: "🖍️", name: "crayon", home: "art" }, { emoji: "🧦", name: "sock", home: "laundry" },
      ], bins: [
        { emoji: "📦", label: "Toy box", put: "in the toy box", home: "box" }, { emoji: "📚", label: "Bookshelf", put: "on the bookshelf", home: "shelf" },
        { emoji: "✏️", label: "Art cup", put: "in the art cup", home: "art" }, { emoji: "🧺", label: "Laundry basket", put: "in the laundry basket", home: "laundry" },
      ] },
      { items: [
        { emoji: "🚗", name: "car", home: "box" }, { emoji: "📗", name: "book", home: "shelf" },
        { emoji: "🖌️", name: "paintbrush", home: "art" }, { emoji: "👕", name: "shirt", home: "laundry" },
      ], bins: [
        { emoji: "📦", label: "Toy box", put: "in the toy box", home: "box" }, { emoji: "📚", label: "Bookshelf", put: "on the bookshelf", home: "shelf" },
        { emoji: "✏️", label: "Art cup", put: "in the art cup", home: "art" }, { emoji: "🧺", label: "Laundry basket", put: "in the laundry basket", home: "laundry" },
      ] },
    ],
    // Dump Truck! — how many rocks to load each round before the DUMP.
    TRUCK_LOADS: [3, 4, 5],

    // ================= Road to 200 — Set 3, Wave 10 content =================
    // How Tall? — things to measure in unit blocks (self-naming pictures).
    TALL_THINGS: [
      { emoji: "🦒", name: "giraffe" }, { emoji: "🌳", name: "tree" },
      { emoji: "🏠", name: "house" }, { emoji: "🚀", name: "rocket" },
    ],
    // Drum the Word — syllable counts are GROUND TRUTH (a truth test restates
    // every count). Pictures self-name; counts mix 1/2/3 parts.
    SYLLABLE_WORDS: [
      { emoji: "🐶", word: "dog", parts: 1 }, { emoji: "⭐", word: "star", parts: 1 },
      { emoji: "🐰", word: "rabbit", parts: 2 }, { emoji: "🍎", word: "apple", parts: 2 },
      { emoji: "🤖", word: "robot", parts: 2 }, { emoji: "🦋", word: "butterfly", parts: 3 },
      { emoji: "🍌", word: "banana", parts: 3 }, { emoji: "🐘", word: "elephant", parts: 3 },
    ],
    // What's Missing? — each scene's part KEYS match JoshArt.fixable's FIX_PARTS.
    // Every part is DISTINCT and its chip emoji names it; distractors are drawn
    // from the parts still PRESENT (a truth test asserts parts>=3 and key match).
    FIXABLE_SCENES: [
      { name: "face", label: "face", parts: [
        { key: "eyes", emoji: "👀", label: "eyes" }, { key: "nose", emoji: "👃", label: "nose" }, { key: "mouth", emoji: "👄", label: "mouth" },
      ] },
      { name: "house", label: "house", parts: [
        { key: "roof", emoji: "🔺", label: "roof" }, { key: "door", emoji: "🚪", label: "door" }, { key: "window", emoji: "🪟", label: "window" },
      ] },
      { name: "flower", label: "flower", parts: [
        { key: "petals", emoji: "🌸", label: "petals" }, { key: "stem", emoji: "🌿", label: "stem" }, { key: "leaf", emoji: "🍃", label: "leaf" },
      ] },
      { name: "snowman", label: "snowman", parts: [
        { key: "eyes", emoji: "👀", label: "eyes" }, { key: "nose", emoji: "🥕", label: "nose" }, { key: "hat", emoji: "🎩", label: "hat" },
      ] },
    ],
    // Drive Home — what sits on a blocked fork branch (a river / a boulder).
    // In the order of the pictures (toys.js "roads": two open roads, then these).
    FORK_BLOCKERS: ["🌊", "🪨", "🌳", "🚧"],
    FORK_BLOCKER_SAY: { "🌊": "The river is in the way!", "🪨": "Rocks are in the way!", "🌳": "A tree fell on the road!", "🚧": "They are fixing the road!" },
    // Shape Spy — one scene of shape zones (geometry-tested: 80px zones on a
    // 300×340 box, >=14px apart, all inside). Each shape kind appears 3× so every
    // round has 3 targets. `shape` is the target key; the glyph is a picture.
    SPY_SCENE: { box: { w: 280, h: 340, dot: 78, minGap: 14 }, zones: [
      { shape: "circle", x: 15, y: 16, emoji: "🔴" }, { shape: "square", x: 50, y: 16, emoji: "🟦" }, { shape: "triangle", x: 85, y: 16, emoji: "🔺" },
      { shape: "square", x: 15, y: 48, emoji: "🟩" }, { shape: "triangle", x: 50, y: 48, emoji: "🔻" }, { shape: "circle", x: 85, y: 48, emoji: "🟠" },
      { shape: "triangle", x: 15, y: 84, emoji: "🔺" }, { shape: "circle", x: 50, y: 84, emoji: "🟢" }, { shape: "square", x: 85, y: 84, emoji: "🟪" },
    ] },
    SPY_SHAPE_NAMES: { circle: "circles", square: "squares", triangle: "triangles" },
    // Hide & Seek! — 6 hiding spots (geometry-tested on a 300×300 box); each round
    // 4 hide a friend (with a peek clue), 2 are empty decoys.
    HIDE_SCENE: { box: { w: 280, h: 300, dot: 78, minGap: 14 }, spots: [
      { x: 15, y: 25, peek: "👟" }, { x: 50, y: 25, peek: "🧢" }, { x: 85, y: 25, peek: "🐾" },
      { x: 15, y: 75, peek: "🎀" }, { x: 50, y: 75, peek: "🧣" }, { x: 85, y: 75, peek: "👓" },
    ] },
    // Dino Dig — buried finds, each a DISTINCT silhouette (curtain-peek discipline);
    // makeCurtainPeek picks 3 with distinct silhouette tags.
    DIG_POOL: [
      { emoji: "🦕", name: "a long-neck", silhouette: "longneck" },
      { emoji: "🦖", name: "a T-Rex", silhouette: "biped" },
      { emoji: "🦣", name: "a mammoth", silhouette: "tusked" },
      { emoji: "🐢", name: "a turtle", silhouette: "shell" },
      { emoji: "🦎", name: "a lizard", silhouette: "crawler" },
    ],

    // ---- 🎲 Story Dice (Calm & Friends): roll WHO, WHERE and an UH-OH, then
    // he tells the story out loud. Every story is right, so it is a toy. Each
    // face carries the phrase it is SPOKEN as ("a puppy", "at the beach").
    // A `friend` face is drawn as that friend's portrait.
    STORY_DICE: {
      who: [
        { e: "🐶", say: "a puppy" }, { e: "🦖", say: "a dinosaur" }, { e: "🤖", say: "a robot" },
        { e: "🐱", say: "a kitty" }, { e: "🦄", say: "a unicorn" }, { e: "🐸", say: "a frog" },
        { friend: "Raegar", say: "Raegar" }, { friend: "River", say: "River" },
        { friend: "Viraj", say: "Viraj" }, { friend: "Asher", say: "Asher" }, { friend: "Josh", say: "Josh" },
      ],
      where: [
        { e: "🏖️", say: "at the beach" }, { e: "🪐", say: "in space" }, { e: "🏰", say: "at a castle" },
        { e: "🌲", say: "in the forest" }, { e: "🌊", say: "under the sea" }, { e: "🏔️", say: "on a big mountain" },
        { e: "🏫", say: "at school" }, { e: "🎪", say: "at the circus" }, { e: "🎠", say: "on a merry-go-round" },
      ],
      uhoh: [
        { e: "🌧️", say: "Then it started to rain!" }, { e: "👟", say: "Then a shoe went missing!" },
        { e: "🎈", say: "Then the balloon flew away!" }, { e: "🍦", say: "Then the ice cream fell down!" },
        { e: "🌙", say: "Then it got very dark!" }, { e: "🐉", say: "Then a dragon sneezed!" },
        { e: "🔑", say: "Then the key got lost!" }, { e: "🌬️", say: "Then a big wind blew!" },
        { e: "💥", say: "Then something went BOOM!" }, { e: "🎁", say: "Then a big present came!" }, { e: "🤕", say: "Then somebody got a bump!" },
      ],
    },

    // ---- 🏠 Treasure Hunt at Home (Find It): find a real thing in the room
    // and tap ✅. Honour system, no camera, no timer. `say` is spoken after
    // "Find" and after "You found".
    HOME_HUNT: [
      { e: "🔴", say: "something red" }, { e: "🔵", say: "something blue" }, { e: "🟡", say: "something yellow" },
      { e: "🟢", say: "something green" }, { e: "⚽", say: "something round" }, { e: "🧸", say: "something soft" },
      { e: "🔔", say: "something that makes a sound" }, { e: "🐜", say: "something tiny" }, { e: "📖", say: "a book" },
      { e: "🧦", say: "a sock" }, { e: "🥄", say: "a spoon" }, { e: "👟", say: "a shoe" },
      { e: "🍎", say: "something you can eat" }, { e: "🖍️", say: "something you can draw with" },
    ],

    // ===== 🗺️ WORLD (geography) — Washington, the USA, China and the world =====
    // Washington Wonders: one Washington thing among things found far away.
    // Every `wa` item is really part of Washington; every `far` item is not
    // (a wild thing, or a landmark somewhere else; never a lion, since
    // mountain lions live wild in Washington). Restated in content.test.
    WA_WONDERS: {
      wa: [
        { e: "🏔️", name: "Mount Rainier", fact: "Mount Rainier is a giant snowy mountain in Washington!" },
        { e: "🍎", name: "apples", fact: "Lots and lots of apples grow in Washington!" },
        { e: "🐟", name: "salmon", fact: "Salmon swim up Washington's rivers!" },
        { e: "⛴️", name: "the ferry", fact: "Big ferries carry cars across the water in Washington!" },
        { e: "🌲", name: "evergreen trees", fact: "Washington is the Evergreen State — tall green trees everywhere!" },
        { e: "🐋", name: "whales", fact: "Orca whales swim in the sea by Washington!" },
        { e: "🌧️", name: "rain", fact: "It rains a lot in Washington — that's why it's so green!" },
      ],
      far: [
        { e: "🐪", name: "a camel" }, { e: "🦘", name: "a kangaroo" }, { e: "🐊", name: "a crocodile" },
        { e: "🗽", name: "the Statue of Liberty" }, { e: "🐼", name: "a panda" },
      ],
    },
    // Washington Animals: one animal that lives WILD in Washington among
    // animals that do not live wild anywhere in the state. Restated in
    // content.test (no farm or zoo animal on the far list: a llama is farmed
    // here, so it is not offered; nor a lion: mountain lions, cougars, live wild
    // all over Washington, so "a lion" is a true answer).
    WA_ANIMALS: {
      wa: [
        { e: "🦅", name: "a bald eagle", fact: "Bald eagles fly over Washington's rivers!" },
        { e: "🐻", name: "a black bear", fact: "Black bears live in Washington's forests!" },
        { e: "🦦", name: "a sea otter", fact: "Sea otters float in the sea by Washington!" },
        { e: "🦌", name: "a deer", fact: "Deer munch grass all over Washington!" },
        { e: "🐙", name: "an octopus", fact: "Giant octopuses hide in the water by Washington!" },
        { e: "🦭", name: "a seal", fact: "Seals rest on the rocks by Washington's beaches!" },
        { e: "🦫", name: "a beaver", fact: "Beavers build dams in Washington's streams!" },
        { e: "🦉", name: "an owl", fact: "Owls hoot at night in Washington's woods!" },
      ],
      far: [
        { e: "🐪", name: "a camel" }, { e: "🦘", name: "a kangaroo" },
        { e: "🐼", name: "a panda" }, { e: "🦒", name: "a giraffe" }, { e: "🐧", name: "a penguin" },
        { e: "🦓", name: "a zebra" }, { e: "🐨", name: "a koala" }, { e: "🦛", name: "a hippo" },
      ],
    },
    // The continents up close (JOSH_PROFILE: the individual continent maps are
    // his working edge). Each place sits on its real side of its continent,
    // restated in content.test; a picture on each pin plays it muted.
    EUROPE_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "uk", e: "💂", say: "the UK", zh: "英国", region: "uk", ask: "Tap the UK — the island in the north-west!", at: [-1.8, 53.0] },
      { id: "norway", e: "❄️", say: "Norway", zh: "挪威", region: "norway", ask: "Tap Norway — the snowy north!", at: [9.5, 61.5] },
      { id: "russia", e: "🪆", say: "Russia", zh: "俄罗斯", region: "russia", ask: "Tap Russia — the big land in the east!", at: [33, 58] },
      { id: "france", e: "🗼", say: "France", zh: "法国", region: "france", ask: "Tap France — where the Eiffel Tower stands!", at: [2.4, 46.6] },
      { id: "spain", e: "💃", say: "Spain", zh: "西班牙", region: "spain", ask: "Tap Spain — in the sunny south-west!", at: [-3.7, 40.2] },
      { id: "italy", e: "🍕", say: "Italy", zh: "意大利", region: "italy", ask: "Tap Italy — the boot, where pizza comes from!", at: [12.6, 42.8] },
    ] },
    SOUTH_AMERICA_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "colombia", e: "☕", say: "Colombia", zh: "哥伦比亚", region: "colombia", ask: "Tap Colombia — at the very top!", at: [-73.5, 4.2] },
      { id: "amazon", e: "🌳", say: "the Amazon rainforest", zh: "亚马孙雨林", region: "amazon", ask: "Tap the Amazon rainforest — the giant jungle!", at: [-62, -4] },
      { id: "peru", e: "🦙", say: "Peru", zh: "秘鲁", region: "peru", ask: "Tap Peru — where the llamas live, by the sea in the west!", at: [-75.5, -9.6] },
      { id: "argentina", e: "🐧", say: "Argentina", zh: "阿根廷", region: "argentina", ask: "Tap Argentina — down at the bottom, where penguins live!", at: [-65, -35] },
    ] },
    AUSTRALIA_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "perth", e: "🌅", say: "Perth", zh: "珀斯", region: "perth", ask: "Tap Perth — the city on the west coast!", at: [115.86, -31.95] },
      { id: "uluru", e: "🪨", say: "Uluru", zh: "乌鲁鲁", region: "uluru", ask: "Tap Uluru — the giant red rock in the middle!", at: [131.04, -25.34] },
      { id: "reef", e: "🐠", say: "the Great Barrier Reef", zh: "大堡礁", region: "reef", ask: "Tap the Great Barrier Reef — in the sea in the north-east!", at: [150.4, -19.6] },
      { id: "sydney", e: "🏙️", say: "Sydney", zh: "悉尼", region: "sydney", ask: "Tap Sydney — the big city on the south-east coast!", at: [151.21, -33.87] },
    ] },
    // Asia and Africa up close: the biggest continent, wide, so its box is
    // wide too, and Africa from the Sahara to the Cape. Each place on its real
    // side (restated in content.test), each pin a picture so it plays muted.
    ASIA_MAP: { box: { w: 340, h: 360, dot: 78, minGap: 14 }, zones: [
      { id: "russia", e: "🐻", say: "Russia", zh: "俄罗斯", region: "russia", ask: "Tap Russia — the big cold land at the top!", at: [97, 60] },
      { id: "china", e: "🐼", say: "China", zh: "中国", region: "china", ask: "Tap China — where the pandas live!", at: [104, 34] },
      { id: "india", e: "🐘", say: "India", zh: "印度", region: "india", ask: "Tap India — where the elephants walk, in the south!", at: [79, 22] },
      { id: "japan", e: "🗻", say: "Japan", zh: "日本", region: "japan", ask: "Tap Japan — the islands far in the east!", at: [138.5, 36.5] },
      { id: "arabia", e: "🐪", say: "Saudi Arabia", zh: "沙特阿拉伯", region: "arabia", ask: "Tap Saudi Arabia — the desert in the west, where camels walk!", at: [45, 24] },
    ] },
    AFRICA_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "egypt", e: "🐫", say: "Egypt", zh: "埃及", region: "egypt", ask: "Tap Egypt — the pyramids by the river, at the top!", at: [30, 26.5] },
      { id: "sahara", e: "🏜️", say: "the Sahara Desert", zh: "撒哈拉沙漠", region: "sahara", ask: "Tap the Sahara — the giant sandy desert!", at: [2, 23] },
      { id: "kenya", e: "🦒", say: "Kenya", zh: "肯尼亚", region: "kenya", ask: "Tap Kenya — where the giraffes roam, in the east!", at: [37.9, 0.5] },
      { id: "madagascar", e: "🦎", say: "Madagascar", zh: "马达加斯加", region: "madagascar", ask: "Tap Madagascar — the big island where chameleons live!", at: [46.8, -19.5] },
      { id: "southafrica", e: "🐧", say: "South Africa", zh: "南非", region: "southafrica", ask: "Tap South Africa — at the very bottom, where penguins live!", at: [24, -29.5] },
    ] },
    // North America and India up close. North America from Greenland's ice to
    // Cuba's beaches; India for Viraj's family: the mountains in the north,
    // Delhi, the desert, Mumbai on the west coast and Kerala in the far south.
    NORTH_AMERICA_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "canada", e: "🍁", say: "Canada", zh: "加拿大", region: "canada", ask: "Tap Canada — the big land in the north, with the maple leaf!", at: [-105, 57] },
      { id: "usa", e: "🗽", say: "the United States", zh: "美国", region: "usa", ask: "Tap the United States — where we live, in the middle!", at: [-98, 39] },
      { id: "mexico", e: "🌮", say: "Mexico", zh: "墨西哥", region: "mexico", ask: "Tap Mexico — south of the United States, where tacos come from!", at: [-102, 23.5] },
      { id: "greenland", e: "🐻‍❄️", say: "Greenland", zh: "格陵兰", region: "greenland", ask: "Tap Greenland — the icy island at the top, where polar bears live!", at: [-41, 73] },
      { id: "cuba", e: "🏝️", say: "Cuba", zh: "古巴", region: "cuba", ask: "Tap Cuba — the warm island in the sea, south of Florida!", at: [-79, 21.8] },
    ] },
    INDIA_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "mountains", e: "🏔️", say: "the Himalaya Mountains", zh: "喜马拉雅山", region: "mountains", ask: "Tap the Himalayas — the giant snowy mountains at the top!", at: [77.6, 34.0] },
      { id: "delhi", e: "🏛️", say: "Delhi", zh: "德里", region: "delhi", ask: "Tap Delhi — the big capital city in the north!", at: [77.2, 28.6] },
      { id: "desert", e: "🐪", say: "the Thar Desert", zh: "塔尔沙漠", region: "desert", ask: "Tap the Thar Desert — the sandy land in the west, where camels walk!", at: [72.5, 26.8] },
      { id: "mumbai", e: "🌊", say: "Mumbai", zh: "孟买", region: "mumbai", ask: "Tap Mumbai — the big city by the sea on the west coast!", at: [72.88, 19.08] },
      { id: "kerala", e: "🥥", say: "Kerala", zh: "喀拉拉", region: "kerala", ask: "Tap Kerala — the green coconut land by the sea, far in the south!", at: [76.4, 10.2] },
    ] },
    // Ocean Map: the five oceans round a drawn world map, each where it really
    // is (the Pacific west of the Americas, the Atlantic between the Americas
    // and Africa, the Indian south of Asia, the Arctic at the top and the
    // Southern Ocean round Antarctica). Geometry tested like the other maps.
    OCEAN_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "arctic", e: "🧊", say: "the Arctic Ocean", zh: "北冰洋", region: "arctic", ask: "Tap the Arctic Ocean — the icy ocean at the top!", at: [10, 82] },
      { id: "pacific", e: "🐋", say: "the Pacific Ocean", zh: "太平洋", region: "pacific", ask: "Tap the Pacific Ocean — the biggest ocean, by Washington!", at: [-140, 0] },
      { id: "atlantic", e: "⛵", say: "the Atlantic Ocean", zh: "大西洋", region: "atlantic", ask: "Tap the Atlantic Ocean — between America and Africa!", at: [-35, 5] },
      { id: "indian", e: "🐢", say: "the Indian Ocean", zh: "印度洋", region: "indian", ask: "Tap the Indian Ocean — south of India!", at: [75, -20] },
      { id: "southern", e: "🐧", say: "the Southern Ocean", zh: "南大洋", region: "southern", ask: "Tap the Southern Ocean — all around Antarctica!", at: [20, -62] },
    ] },
    // Washington Map: four places on a drawn map of the state, at their real
    // sides (the ocean west, Seattle on the water, Mount Rainier south-east of
    // it, apple orchards east of the mountains). Geometry tested like SPY_SCENE.
    WA_MAP: { box: { w: 340, h: 360, dot: 78, minGap: 14 }, zones: [
      { id: "ocean", e: "🌊", say: "the ocean", zh: "大海", region: "sea", ask: "Tap the ocean — it's on Washington's west side!", at: [-125.2, 47.2] },
      { id: "seattle", e: "🏙️", say: "Seattle", zh: "西雅图", region: "seattle", ask: "Tap Seattle — the big city by the water!", at: [-122.33, 47.61] },
      { id: "rainier", e: "🏔️", say: "Mount Rainier", zh: "雷尼尔山", region: "rainier", ask: "Tap Mount Rainier — the giant mountain!", at: [-121.76, 46.85] },
      { id: "apples", e: "🍎", say: "the apple orchards", zh: "苹果园", region: "dry", ask: "Tap where the apples grow — over the mountains!", at: [-119.6, 47.25] },
    ] },
    // China Trip: one thing from China among things from far away. Each China
    // thing says its Chinese word too (in a zh-CN voice).
    CHINA_TRIP: {
      china: [
        { e: "🐼", name: "a panda", zh: "熊猫", fact: "Pandas live in the bamboo forests of China!" },
        { e: "🥟", name: "dumplings", zh: "饺子", fact: "Families in China make dumplings together!" },
        { e: "🏮", name: "a red lantern", zh: "灯笼", fact: "Red lanterns glow for Chinese New Year!" },
        { e: "🥢", name: "chopsticks", zh: "筷子", fact: "In China people eat with chopsticks!" },
        { e: "🧧", name: "a red envelope", zh: "红包", fact: "At New Year, kids in China get red envelopes!" },
        { e: "🐉", name: "a dragon", zh: "龙", fact: "Dragons dance at festivals in China!" },
      ],
      far: [
        { e: "🦘", name: "a kangaroo" }, { e: "🗽", name: "the Statue of Liberty" }, { e: "🦙", name: "a llama" },
        { e: "🐧", name: "a penguin" }, { e: "🌮", name: "a taco" },
      ],
    },
    // Flag Friends + Where in the World?: each country's real flag, a picture
    // it is known for, and how it is spoken.`avoid` names countries whose flag must
    // never be a WRONG choice for this thing because it is also true there:
    // wild tigers live in China and Russia too, maple trees grow wild in the USA,
    // Japan, China, the UK, Russia, the Himalayas of India and the mountains of Mexico, tacos are everywhere in the USA, and sloths live in
    // the south of Mexico. The clash goes both ways (logic.js makeFlagPick).
    COUNTRIES: [
      { id: "usa", zh: "美国", flag: "🇺🇸", name: "the USA", thing: "🗽", thingName: "the Statue of Liberty" },
      { id: "china", zh: "中国", flag: "🇨🇳", name: "China", thing: "🐼", thingName: "the panda" },
      { id: "india", zh: "印度", flag: "🇮🇳", name: "India", thing: "🐅", thingName: "the tiger", avoid: ["china", "russia"] },
      { id: "russia", zh: "俄罗斯", flag: "🇷🇺", name: "Russia", thing: "🪆", thingName: "the nesting dolls", plural: true },
      { id: "canada", zh: "加拿大", flag: "🇨🇦", name: "Canada", thing: "🍁", thingName: "the maple leaf", avoid: ["usa", "japan", "china", "uk", "russia", "india", "mexico"] },
      { id: "japan", zh: "日本", flag: "🇯🇵", name: "Japan", thing: "🗻", thingName: "Mount Fuji" },
      { id: "mexico", zh: "墨西哥", flag: "🇲🇽", name: "Mexico", thing: "🌮", thingName: "the taco", avoid: ["usa"] },
      { id: "australia", zh: "澳大利亚", flag: "🇦🇺", name: "Australia", thing: "🦘", thingName: "the kangaroo" },
      { id: "uk", zh: "英国", flag: "🇬🇧", name: "the UK", thing: "💂", thingName: "the royal guards", plural: true },
      { id: "kenya", zh: "肯尼亚", flag: "🇰🇪", name: "Kenya", thing: "🦒", thingName: "the giraffe" },
      { id: "brazil", zh: "巴西", flag: "🇧🇷", name: "Brazil", thing: "🦥", thingName: "the sloth", avoid: ["mexico"] },
    ],
    // Fly Around the World: the seven continents on a drawn world map, laid out
    // where they really are relative to each other (the Americas west, Europe
    // above Africa, Asia east, Australia south-east, Antarctica at the bottom).
    // Each wears an animal or landmark so the game plays with the sound off.
    WORLD_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "na", zh: "北美洲", region: "na", name: "North America", e: "🗽", hint: "where we live", at: [-100, 45] },
      { id: "eu", zh: "欧洲", region: "eu", name: "Europe", e: "🏰", hint: "where the castles are", at: [15, 50] },
      { id: "as", zh: "亚洲", region: "as", name: "Asia", e: "🐼", hint: "where China is", at: [95, 45] },
      { id: "sa", zh: "南美洲", region: "sa", name: "South America", e: "🦙", hint: "where the llamas live", at: [-60, -12] },
      { id: "af", zh: "非洲", region: "af", name: "Africa", e: "🦁", hint: "where the lions live", at: [20, 5] },
      { id: "au", zh: "澳洲", region: "au", name: "Australia", e: "🦘", hint: "where the kangaroos hop", at: [134, -25] },
      { id: "an", zh: "南极洲", region: "an", name: "Antarctica", e: "🐧", hint: "the icy land of penguins", at: [30, -74] },
    ] },
    // Animal Safari: an animal in the question, the seven continents on the
    // same world map with NO pictures on them (the pictures would be the
    // answers), so he has to know where it lives. A lion (also wild in India) and
    // a sloth (Central America) are left out; the three that do live wild on a
    // second continent say so through `also`.
    // `at` is the home a child is taught; `also` lists every OTHER continent it
    // really lives wild on (European bison; hedgehogs in Africa and Asia;
    // penguins in South America, Africa and Australia), so a true tap there is
    // a right answer, never a "try again".
    ANIMAL_SAFARI: [
      { e: "🦬", name: "the bison", at: "na", also: ["eu"] },
      { e: "🦙", name: "the llama", at: "sa" },
      { e: "🦔", name: "the hedgehog", at: "eu", also: ["af", "as"] },
      { e: "🦒", name: "the giraffe", at: "af" },
      { e: "🦓", name: "the zebra", at: "af" },
      { e: "🦛", name: "the hippo", at: "af" },
      { e: "🐼", name: "the panda", at: "as" },
      { e: "🐅", name: "the tiger", at: "as" },
      { e: "🦘", name: "the kangaroo", at: "au" },
      { e: "🐨", name: "the koala", at: "au" },
      { e: "🐧", name: "the penguin", at: "an", also: ["sa", "af", "au"] },
    ],
    // USA Map: five states where they really sit (Washington top-left where we
    // live, California south of it on the same coast, Texas in the middle of
    // the south, Florida the south-east corner, New York the north-east) and
    // Alaska and Hawaii in their own boxes, the way a US map draws them.
    USA_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "wa", e: "🌲", say: "Washington", zh: "华盛顿州", region: "wa", ask: "Tap Washington — where we live!", at: [-120.5, 47.4] },
      { id: "ny", e: "🗽", say: "New York", zh: "纽约", region: "ny", ask: "Tap New York — the Statue of Liberty!", at: [-75.5, 42.9] },
      { id: "ca", e: "🌉", say: "California", zh: "加利福尼亚", region: "ca", ask: "Tap California — the Golden Gate Bridge!", at: [-119.6, 37.2] },
      { id: "tx", e: "🤠", say: "Texas", zh: "得克萨斯", region: "tx", ask: "Tap Texas — the cowboys!", at: [-99.3, 31.3] },
      { id: "fl", e: "🐊", say: "Florida", zh: "佛罗里达", region: "fl", ask: "Tap Florida — the alligators!", at: [-81.7, 28.3] },
      { id: "ak", e: "🐻‍❄️", say: "Alaska", zh: "阿拉斯加", region: "ak", ask: "Tap Alaska — the polar bears!", at: [-152, 63.5] },
      { id: "hi", e: "🌋", say: "Hawaii", zh: "夏威夷", region: "hi", ask: "Tap Hawaii — the islands with volcanoes!", at: [-155.5, 19.6] },
    ] },
    // China Map: the Great Wall across the north, Beijing at its east end,
    // Shanghai south of Beijing on the coast, the panda forests inland in the
    // west (Sichuan), and Mount Everest on China's far south-west edge.
    CHINA_MAP: { box: { w: 340, h: 400, dot: 78, minGap: 14 }, zones: [
      { id: "wall", e: "🧱", say: "the Great Wall", zh: "长城", region: "wall", ask: "Tap the Great Wall — the longest wall in the world!", at: [110.5, 40.3] },
      { id: "beijing", e: "🦆", say: "Beijing", zh: "北京", region: "beijing", ask: "Tap Beijing — the big city of Peking duck!", at: [116.4, 39.9] },
      { id: "shanghai", e: "🏙️", say: "Shanghai", zh: "上海", region: "shanghai", ask: "Tap Shanghai — the big city by the sea!", at: [121.47, 31.23] },
      { id: "pandas", e: "🐼", say: "the panda forest", zh: "熊猫森林", region: "pandas", ask: "Tap the panda forest — where the pandas live!", at: [103.4, 30.9] },
      { id: "everest", e: "🏔️", say: "Mount Everest", zh: "珠穆朗玛峰", region: "everest", ask: "Tap Mount Everest — the tallest mountain in the world!", at: [86.925, 27.99] },
    ] },
  };

  if (typeof module !== "undefined" && module.exports) module.exports = CONTENT;
  else global.JoshContent = CONTENT;
})(typeof window !== "undefined" ? window : globalThis);
