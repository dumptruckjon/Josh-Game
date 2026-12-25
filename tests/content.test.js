// CORRECTNESS tests. This is a teaching tool for Josh, so every answer must be
// TRUE. These tests independently restate the ground truth for the content and
// assert the data agrees — so a future edit can never silently make an answer
// wrong. When you change a fact in content.js, update the truth here too; that
// friction is the point.

const test = require("node:test");
const assert = require("node:assert");
const content = require("../scripts/content.js");

// ---------- First sound: the keyed letter is really the word's first letter ----------
test("first-sound: letter is the word's beginning letter (and A-Z)", () => {
  for (const w of content.FIRST_SOUND_WORDS) {
    assert.match(w.letter, /^[A-Z]$/, `bad letter for ${w.word}`);
    assert.equal(w.letter, w.word[0].toUpperCase(), `${w.word} should start with ${w.letter}`);
    assert.ok(w.word.length >= 2, `word too short: ${w.word}`);
  }
});

// ---------- CVC: build-a-word / missing-letter words are truly consonant-vowel-consonant ----------
test("CVC words are exactly consonant-vowel-consonant", () => {
  const CVC = /^[bcdfghjklmnpqrstvwxyz][aeiou][bcdfghjklmnpqrstvwxyz]$/;
  for (const w of content.CVC_WORDS) {
    assert.match(w.word, CVC, `${w.word} is not a clean CVC word`);
  }
});

// ---------- Rhyme: every member of a group truly rhymes; groups never cross-rhyme ----------
const RHYME_KEY = {
  cat: "at", hat: "at", bat: "at",
  dog: "og", frog: "og", log: "og",
  star: "ar", car: "ar", guitar: "ar",
  bee: "ee", tree: "ee", key: "ee",
  moon: "oon", spoon: "oon",
  snail: "ale", whale: "ale",
};
test("rhyme groups: all members share one rhyme; each group's rhyme is unique", () => {
  const groupKeys = [];
  for (const group of content.RHYME_GROUPS) {
    const keys = group.map((it) => {
      assert.ok(RHYME_KEY[it.word], `no rhyme key known for "${it.word}" — verify it rhymes`);
      return RHYME_KEY[it.word];
    });
    assert.equal(new Set(keys).size, 1, `group ${group.map((g) => g.word)} does not all rhyme`);
    groupKeys.push(keys[0]);
  }
  // Distinct rhymes per group => a distractor from another group can never rhyme.
  assert.equal(new Set(groupKeys).size, groupKeys.length, "two rhyme groups share a rhyme (distractors could rhyme)");
});

// ---------- Sight words are genuinely common high-frequency (Dolch/Fry) words ----------
const SIGHT_OK = new Set([
  "the", "of", "and", "a", "to", "in", "is", "you", "that", "it", "he", "was", "for", "on", "are",
  "as", "with", "his", "they", "i", "at", "be", "this", "have", "from", "or", "one", "had", "by",
  "but", "not", "what", "all", "were", "we", "when", "your", "can", "said", "there", "use", "an",
  "which", "she", "do", "how", "their", "if", "will", "up", "look", "go", "see", "my", "like", "me",
  "come", "some", "make", "play", "run", "jump", "little", "big", "yes", "no",
]);
test("sight words are real common words (Dolch/Fry)", () => {
  for (const w of content.SIGHT_WORDS) {
    assert.ok(SIGHT_OK.has(w), `"${w}" is not a recognized common sight word`);
  }
});

// ---------- Digraphs: every "sh" picture starts with sh, every "ch" with ch ----------
const DIGRAPH_WORD = {
  "🚢": "ship", "🦐": "shrimp", "👟": "shoe", "🐚": "shell", "🦈": "shark",
  "🧀": "cheese", "🍒": "cherry", "🪑": "chair", "🐤": "chick", "🍫": "chocolate",
};
test("digraph pictures really start with their sound (sh / ch)", () => {
  const set = content.DIGRAPH_SETS[0];
  for (const bin of set.bins) {
    for (const emoji of bin.items) {
      const word = DIGRAPH_WORD[emoji];
      assert.ok(word, `no known word for digraph picture ${emoji}`);
      assert.ok(word.startsWith(bin.label), `${word} (${emoji}) does not start with "${bin.label}"`);
    }
  }
});

// ---------- Sorts: every item is in the TRUTHFUL bin (independent ground truth) ----------
// Each entry is the verified, real-world-correct membership. Content must match
// exactly; adding/moving an item requires updating this truth (a deliberate gate).
const SORT_TRUTH = {
  living: { Alive: ["🐶", "🐱", "🌳", "🌷", "🐝", "🐟", "🦋", "🐢", "🌻", "🐛", "🌵", "🐌"], "Not alive": ["🪨", "🚗", "⚽", "🥄", "📦", "🔑", "👟", "🪑", "🧱", "🤖", "🕯️", "⌚"] },
  sinkfloat: { Sinks: ["🪨", "🔑", "🥄", "🧱", "⚓", "🪙"], Floats: ["🍃", "🎈", "🦆", "🛶", "🪵", "🍎"] },
  plantanimal: { Plant: ["🌳", "🌻", "🌵", "🌷", "🌼", "🌴"], Animal: ["🐶", "🐱", "🐟", "🐘", "🦁", "🐸"] },
  daynight: { Day: ["🌻", "🌈", "⛅", "🏖️", "🪁", "🌅"], Night: ["⭐", "🦉", "🌌", "🛌", "🕯️", "🦇"] },
  hotcold: { Hot: ["☀️", "🌶️", "🍲", "☕", "🏜️", "🌋"], Cold: ["🧊", "⛄", "🍦", "🐧", "🏔️", "🥶"] },
  law: { Land: ["🚗", "🚙", "🚌", "🐘", "🦁", "🏠"], Air: ["✈️", "🚁", "🦅", "🎈", "🚀", "🦋"], Water: ["🐟", "🐬", "🚤", "🐠", "🐙", "⛵"] },
  redblue: { Red: ["🍎", "🍓", "🍅", "🌹", "❤️"], Blue: ["🫐", "💙", "🌀", "💧", "🐳"] },
  yellowgreen: { Yellow: ["🍌", "🌟", "🌻", "🧀", "🐤"], Green: ["🥦", "🐸", "🌲", "🥝", "🍀"] },
};
test("every sortable item is in the truthful bin", () => {
  const allSets = [
    ...content.SORT_SETS, ...content.COLOR_SETS, ...content.LAW_SETS,
    ...content.DAY_NIGHT_SETS, ...content.HOT_COLD_SETS,
  ];
  const byName = Object.fromEntries(allSets.map((s) => [s.name, s]));
  for (const [name, truth] of Object.entries(SORT_TRUTH)) {
    const set = byName[name];
    assert.ok(set, `missing sort set "${name}"`);
    // exact bin membership must equal the truth
    for (const bin of set.bins) {
      const truthItems = truth[bin.label];
      assert.ok(truthItems, `no truth for bin "${bin.label}" in set "${name}"`);
      assert.deepEqual([...bin.items].sort(), [...truthItems].sort(),
        `set "${name}" bin "${bin.label}" does not match verified truth`);
    }
    // and no extra bins beyond the truth
    assert.equal(set.bins.length, Object.keys(truth).length, `set "${name}" has an unexpected number of bins`);
  }
});

// ---------- A couple of config sanity checks ----------
test("skip-count steps and block colors are as intended", () => {
  assert.deepEqual(content.SKIP_STEPS, [2, 5, 10]);
  assert.equal(content.BLOCK_COLORS.length, 10, "need 10 tower colors (1..10)");
});

// ---------- I Spy categories are DISJOINT (a filler can never be a hidden member) ----------
test("find categories are disjoint and each item belongs to exactly one", () => {
  const seen = new Map();
  for (const cat of content.FIND_CATEGORIES) {
    assert.ok(cat.items.length >= 4, `category ${cat.id} needs several items`);
    for (const e of cat.items) {
      assert.ok(!seen.has(e), `"${e}" is in both ${seen.get(e)} and ${cat.id} — categories must be disjoint`);
      seen.set(e, cat.id);
    }
  }
});

// Sort and Count SPEAKS each category's `name` as a truthful umbrella ("How
// many things that go?"). It must be true for EVERY member — "cars and trucks"
// was a lie over a plane/bike/tractor. Pin the truthful labels.
test("find category names are truthful umbrellas for every member", () => {
  const NAME = { animals: "animals", vehicles: "things that go", food: "foods", sky: "sky things" };
  for (const cat of content.FIND_CATEGORIES) {
    assert.equal(cat.name, NAME[cat.id], `category ${cat.id} must be spoken as "${NAME[cat.id]}"`);
  }
  const vehicles = content.FIND_CATEGORIES.find((c) => c.id === "vehicles");
  assert.notEqual(vehicles.name, "cars and trucks", "vehicles holds planes/bikes/tractors — not a 'cars and trucks' claim");
});

// ---------- 3D solids: each real object is truly that solid's shape ----------
// Independent ground truth: object -> the ONE solid whose shape it has.
const SOLID_TRUTH = {
  "⚽": "Ball", "🏀": "Ball", "🌍": "Ball", "🍊": "Ball",
  "📦": "Box", "🎲": "Box", "🧊": "Box",
  "🍦": "Cone", "🥕": "Cone",
  "🥫": "Can", "🥁": "Can", "🔋": "Can",
};
test("every solid's objects really have that solid's 3D shape (and are disjoint)", () => {
  const seen = new Map();
  for (const solid of content.SOLID_SETS) {
    assert.ok(solid.objects.length >= 2, `${solid.name} needs >= 2 objects`);
    assert.ok(/^<.*>$/s.test(solid.svg.trim()), `${solid.name} needs an SVG body`);
    for (const o of solid.objects) {
      assert.equal(SOLID_TRUTH[o], solid.name, `${o} should be shaped like a ${solid.name}`);
      assert.ok(!seen.has(o), `${o} is used by two solids`);
      seen.set(o, solid.name);
    }
  }
});

// ---------- Who Is It? attributes make deduction solvable ----------
test("deduction attributes are distinct so a color+item clue is unique", () => {
  const colors = content.DEDUCE_COLORS.map((c) => c.key);
  const items = content.DEDUCE_ITEMS.map((i) => i.key);
  assert.equal(new Set(colors).size, colors.length, "colors must be distinct");
  assert.equal(new Set(items).size, items.length, "items must be distinct");
  assert.ok(colors.length >= 2 && items.length >= 2, "need >= 2 of each for 6 unique combos");
  for (const c of content.DEDUCE_COLORS) assert.match(c.hex, /^#[0-9a-f]{6}$/i, `${c.key} needs a hex`);
});

// ---------- Landforms build config is valid (3x3 plus-shape, known cells) ----------
test("landforms match their definition: a center feature with the surround all around", () => {
  assert.ok(content.LANDFORMS.length >= 2, "need at least two landforms");
  for (const lf of content.LANDFORMS) {
    // The picture must be the INVERSE of the old plus-fill: a `feature` placed in
    // the middle, surrounded on every side by a DIFFERENT `base` — so the grid
    // literally reads "<feature> with <base> all around".
    assert.ok(lf.name && lf.base && lf.feature, `${lf.name} needs a name, a base (surround) and a feature (middle)`);
    assert.notEqual(lf.base, lf.feature, `${lf.name}: the middle feature must differ from the surround (or nothing shows)`);
    assert.ok(lf.say && /all around/i.test(lf.say), `${lf.name}'s spoken line must teach the "all around" concept`);
  }
  // Island = land in water; Lake = water in land (the two must be true inverses).
  const island = content.LANDFORMS.find((l) => l.name === "Island");
  const lake = content.LANDFORMS.find((l) => l.name === "Lake");
  assert.ok(island && lake, "keep both Island and Lake");
  assert.equal(island.base, lake.feature, "the island's water-surround is the lake's water-middle");
  assert.equal(island.feature, lake.base, "the island's land-middle is the lake's land-surround");
  // Mountain was intentionally dropped (height can't be shown top-down).
  assert.ok(!content.LANDFORMS.some((l) => l.name === "Mountain"), "Mountain should be gone (not top-down representable)");
});

test("rescue pool is several distinct friendly faces", () => {
  assert.ok(content.RESCUE_POOL.length >= 4, "need a few faces to rescue");
  assert.equal(new Set(content.RESCUE_POOL).size, content.RESCUE_POOL.length, "distinct faces");
});

test("villains (Thwip the Villains) are several distinct silly baddies", () => {
  assert.ok(Array.isArray(content.VILLAINS) && content.VILLAINS.length >= 4, "need a few baddies to web");
  content.VILLAINS.forEach((v) => assert.ok(v.name && v.emoji, "a villain needs a name + emoji"));
  assert.equal(new Set(content.VILLAINS.map((v) => v.emoji)).size, content.VILLAINS.length, "villain emojis are distinct");
});

test("Listen & Answer stories: distinct characters + objects, each with a spoken name", () => {
  assert.ok(Array.isArray(content.LISTEN_STORIES) && content.LISTEN_STORIES.length >= 3, "need several stories");
  for (const s of content.LISTEN_STORIES) {
    assert.ok(Array.isArray(s.pairs) && s.pairs.length >= 2 && s.pairs.length <= 3, "2–3 pairs per story");
    const chars = s.pairs.map((p) => p.c), objs = s.pairs.map((p) => p.o);
    assert.equal(new Set(chars).size, chars.length, "characters are distinct (so 'who has it' is unique)");
    assert.equal(new Set(objs).size, objs.length, "objects are distinct (so the question has one answer)");
    s.pairs.forEach((p) => {
      assert.ok(p.c && p.o && p.cn && p.on, "each pair needs a character+object emoji and their spoken names");
    });
  }
});

test("Read & Do sentences: short words, and the correct picture really is one of the 3 choices", () => {
  assert.ok(Array.isArray(content.SENTENCES) && content.SENTENCES.length >= 4, "need several sentences");
  for (const s of content.SENTENCES) {
    assert.ok(typeof s.text === "string" && s.text.trim(), `sentence needs text`);
    const words = s.text.trim().split(/\s+/);
    assert.ok(words.length >= 2 && words.length <= 4, `"${s.text}" should be 2–4 short words`);
    assert.equal(s.text, s.text.toLowerCase(), `"${s.text}" stays lowercase (early reading)`);
    assert.ok(Array.isArray(s.pics) && s.pics.length === 3, `"${s.text}" needs exactly 3 picture choices`);
    assert.equal(new Set(s.pics).size, 3, `"${s.text}" choices must be distinct`);
    assert.ok(s.pics.includes(s.answer), `"${s.text}" answer must be one of its choices`);
  }
});

// ---------- Blue Planet: land features vs water, verified ----------
const LANDWATER_TRUTH = {
  Land: ["🏔️", "🌋", "🏜️", "🌳", "🏕️", "🏙️"],
  Water: ["🐟", "🐳", "⛵", "🏄", "💧", "🐠"],
};
test("blue-planet land/water sort matches verified truth", () => {
  const set = content.BLUE_PLANET_SETS[0];
  for (const bin of set.bins) {
    assert.deepEqual([...bin.items].sort(), [...LANDWATER_TRUTH[bin.label]].sort(),
      `land/water bin "${bin.label}" does not match the verified truth`);
  }
});

// ---------- Continents: distinct colors + one signature animal each ----------
test("continents have distinct colors and names and a signature animal", () => {
  const conts = content.CONTINENTS;
  assert.ok(conts.length >= 6, "need at least six continents");
  assert.equal(new Set(conts.map((c) => c.name)).size, conts.length, "names distinct");
  assert.equal(new Set(conts.map((c) => c.color)).size, conts.length, "colors distinct (so a color clue is unambiguous)");
  assert.equal(new Set(conts.map((c) => c.animal)).size, conts.length, "each continent has its own animal");
  for (const c of conts) {
    assert.match(c.color, /^#[0-9a-f]{6}$/i, `${c.name} needs a hex color`);
    assert.ok(content.WORLD_MAP.zones.some((z) => z.id === c.region && z.name === c.name), `${c.name} needs its own outline on the world map`);
  }
  // "Animal Homes" shows the animal ALONE, so each signature animal MUST be
  // single-continent-iconic for a preschooler — otherwise a genuinely-true home
  // gets marked wrong. Eagle (🦅) and deer (🦌) were multi-continent and are
  // banned here; bison→N.America and hedgehog→Europe replaced them.
  const HOME = {};
  conts.forEach((c) => { HOME[c.name] = c.animal; });
  assert.equal(HOME["North America"], "🦬", "N.America's animal must be the (single-continent) bison, not a multi-continent eagle");
  assert.equal(HOME["Europe"], "🦔", "Europe's animal must be the hedgehog, not a multi-continent deer");
  const MULTI_CONTINENT = ["🦅", "🦌", "🐺", "🦊", "🐻", "🦉"]; // ranges span several of these continents
  for (const c of conts) {
    assert.ok(!MULTI_CONTINENT.includes(c.animal),
      `${c.name}'s animal ${c.animal} has a multi-continent range — a lone-animal home quiz would mark a true tap wrong`);
  }
});

// ---------- Finish the Word: every word truly begins with its digraph ----------
test("digraph-finish words really start with their sh/ch/th", () => {
  const OK = new Set(["sh", "ch", "th"]);
  const digs = new Set();
  for (const w of content.DIGRAPH_FINISH) {
    assert.ok(OK.has(w.digraph), `${w.word} has an unexpected digraph ${w.digraph}`);
    assert.ok(w.word.startsWith(w.digraph), `${w.word} must start with ${w.digraph}`);
    digs.add(w.digraph);
  }
  assert.equal(digs.size, 3, "need all three of sh, ch, th present for distractors");
  // a picture's own name is the word: thumbs-up says "yes" to him, never "thumb" (JOSH_PROFILE)
  assert.ok(!content.DIGRAPH_FINISH.some((w) => /👍/.test(w.emoji) || w.word === "thumb"));
  assert.equal(new Set(content.DIGRAPH_FINISH.map((w) => w.emoji)).size, content.DIGRAPH_FINISH.length, "one picture, one word");
});

// ---------- Story sequences are clean 3-picture, distinct-emoji sequences ----------
test("story sequences are 3 distinct pictures each", () => {
  assert.ok(content.STORY_SEQUENCES.length >= 3, "need several sequences");
  for (const s of content.STORY_SEQUENCES) {
    assert.ok(s.steps.length >= 3, `${s.name} needs >= 3 steps`);
    assert.equal(new Set(s.steps).size, s.steps.length, `${s.name} steps must be distinct`);
    if (s.name === "Butterfly") assert.equal(s.steps[0], "grow:0|🥚", "a butterfly does not come out of a hen's egg");
  }
});

// ---------- Writing: every letter and number, the way a school teaches it ----------
// Restated by hand: how many times the crayon is lifted, and where it starts.
const STROKE_COUNT = {
  A: 3, B: 2, C: 1, D: 2, E: 4, F: 3, G: 1, H: 3, I: 3, J: 1, K: 2, L: 1, M: 2, N: 2, O: 1, P: 2, Q: 2, R: 2, S: 1, T: 2, U: 1, V: 1, W: 1, X: 2, Y: 2, Z: 1,
  a: 1, b: 2, c: 1, d: 1, e: 1, f: 2, g: 1, h: 2, i: 2, j: 2, k: 2, l: 1, m: 3, n: 2, o: 1, p: 2, q: 1, r: 2, s: 1, t: 2, u: 1, v: 1, w: 1, x: 2, y: 2, z: 1,
  0: 1, 1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 1, 7: 1, 8: 1, 9: 1,
};
// round ones start at the top (or its right) and go LEFT first: O and o were drawn clockwise until 2026-12
const LEFT_FIRST = [..."COQGSacdgoqs0689"];
// a straight back starts at the top and comes DOWN first
const DOWN_FIRST = [..."BDEFHIJKLMNPRTUbhijklmnprtu15"];
test("writing: all 26 capitals, all 26 small letters and 0-9, each with the right strokes, started in the right place, going the right way", () => {
  const T = require("../scripts/trace.js");
  assert.deepEqual(Object.keys(content.STROKES).sort(), Object.keys(STROKE_COUNT).sort());
  for (const [ch, strokes] of Object.entries(content.STROKES)) {
    assert.equal(strokes.length, STROKE_COUNT[ch], `${ch} is written in ${STROKE_COUNT[ch]} strokes`);
    const stops = T.stopsOf(strokes), first = stops[1];
    if (LEFT_FIRST.includes(ch)) assert.ok(first.line[3][0] < first.line[0][0], `${ch} starts by going left`);
    if (DOWN_FIRST.includes(ch)) assert.ok(first.line[3][1] > first.line[0][1] && Math.abs(first.x - stops[0].x) < 6, `${ch} starts by coming straight down`);
    const pts = stops.flatMap((s) => (s.line.length ? s.line : [[s.x, s.y]]));
    for (const [x, y] of pts) assert.ok(x >= 11 && x <= 89 && y >= 5.5 && y <= 94.5, `${ch} stays on the paper (${x.toFixed(1)}, ${y.toFixed(1)})`);
    // two stops in a row are far enough apart that a doubled tap never does both
    stops.forEach((s, i) => { if (!s.first) assert.ok(Math.hypot((s.x - stops[i - 1].x) * 3.4, (s.y - stops[i - 1].y) * 5) >= 60, `${ch}: stops ${i} and ${i + 1} are too close`); });
  }
  // letters that are easy to turn round
  const line = (ch, k) => T.stopsOf(content.STROKES[ch])[k];
  assert.ok(line("b", 3).x > line("b", 0).x, "b has its round part on the right");
  assert.ok(line("d", 1).x < line("d", 3).x, "d has its round part on the left");
  assert.ok(line("p", 3).x > line("p", 0).x && line("q", 1).x < line("q", 3).x, "p and q too");
  assert.ok(line("J", 2).x < line("J", 0).x && line("j", 2).x < line("j", 0).x, "J hooks to the left");
  assert.ok(line("s", 3).x < line("s", 2).x && line("S", 3).x < line("S", 2).x, "s ends at the bottom LEFT");
});
test("writing: small letters stand on the ground line, tall ones reach the sky, and five hang below it", () => {
  const T = require("../scripts/trace.js");
  for (const ch of "abcdefghijklmnopqrstuvwxyz") {
    const ys = T.stopsOf(content.STROKES[ch]).flatMap((s) => (s.line.length ? s.line : [[s.x, s.y]])).map((p) => p[1]);
    const top = Math.min(...ys), low = Math.max(...ys);
    if ("bdhkl".includes(ch)) assert.ok(top < 8, ch + " is tall"); else if (!"fijt".includes(ch)) assert.ok(top > 34 && top < 38.5, ch + " starts at the middle line (" + top + ")");
    if ("gjpqy".includes(ch)) assert.ok(low > 90, ch + " hangs down"); else assert.ok(low > 69.5 && low < 73.5, ch + " stands on the ground (" + low + ")");
  }
});
test("writing: the words begin with his own name, can all be written, have a picture, and use every letter", () => {
  const W = content.WRITE_WORDS;
  assert.equal(W[0].word, "Josh");
  assert.equal(new Set(W.map((w) => w.word)).size, W.length);
  for (const w of W) {
    assert.match(w.word, /^[A-Za-z][a-z]{2,4}$/, `${w.word}: 3 to 5 letters`);
    if (w.art) assert.ok(content.FRIENDS.some((f) => f.name === w.art && f.name === w.word), w.word + " is one of his friends");
    else assert.ok(w.emoji && w.word === w.word.toLowerCase(), w.word + " has a picture, and only a name has a capital");
    for (const ch of w.word + w.word.toUpperCase()) assert.ok(content.STROKES[ch], ch);
  }
  assert.deepEqual([...new Set(W.map((w) => w.word.toLowerCase()).join(""))].sort().join(""), "abcdefghijklmnopqrstuvwxyz");
});
test("a finger may wander: every letter, number, road and outline is drawn by a wobbly finger, and by none that cuts across or goes back", () => {
  const T = require("../scripts/trace.js");
  const all = [...Object.entries(content.STROKES), ...content.ROADS.map((r, i) => ["road " + i, [r]]), ...content.DOT_PICTURES.map((p) => [p.id, [p.line]])];
  let lines = 0;
  for (const [w, h] of [[340, 500], [292, 430]]) for (const [name, strokes] of all) for (const s of T.stopsOf(strokes)) {
    if (!s.line.length) continue;
    lines += 1;
    let at = 0;                                      // 28px off the line, all the way, on alternate sides
    s.line.forEach((p, k) => { at = T.follow(s.line, at, [p[0] + Math.sin(k * 0.7) * 28 / w * 100, p[1] + Math.cos(k * 0.9) * 28 / h * 100], w, h); });
    assert.ok(at >= T.N - 2, `${name}: a wobbly finger got ${at} of ${T.N} along`);
    // his finger jumps to the far end of a long line: the line does not
    const len = s.line.slice(1).reduce((n, p, k) => n + Math.hypot((p[0] - s.line[k][0]) * w / 100, (p[1] - s.line[k][1]) * h / 100), 0);
    if (len > 200) assert.equal(T.follow(s.line, 0, s.line[T.N], w, h), 0, `${name}: the far end is not a way to draw the line`);
    assert.equal(T.follow(s.line, 12, s.line[4], w, h) >= 12, true, "never back");
    assert.equal(T.follow(s.line, 5, [s.line[5][0] + 40, s.line[5][1] + 40], w, h), 5, `${name}: a finger far away draws nothing`);
  }
  assert.ok(lines > 500, "walked " + lines);
});
test("a brush stroke that folds back is not cut across: a finger going back towards its start never pulls the ink far on", () => {
  const T = require("../scripts/trace.js"), HL = require("../scripts/hl-content.js"), w = 346, h = 421, K = 0.262;
  const px = (a, b) => Math.hypot((a[0] - b[0]) * w / 100, (a[1] - b[1]) * h / 100);
  const stops = T.stopsOf(HL.FU_STROKES.map((s) => ({ line: s.mid.map(([x, y]) => [(185 + (x - 486) * K) / 3.7, (230 - (y - 411) * K) / 4.5]) })));
  assert.equal(stops.length, 26, "down and up, thirteen times");
  const worst = (room) => Math.max(...stops.filter((s) => s.line.length).flatMap((s) => s.line.slice(1, T.N).map((_, q) => {
    let most = 0;
    for (let j = 0; j <= q + 1; j++) { let far = 0; for (let k = q + 2, to = T.follow(s.line, q + 1, s.line[j], w, h, room); k <= to; k++) far += px(s.line[k - 1], s.line[k]); most = Math.max(most, far); }
    return most;
  })));
  assert.ok(worst(T.CLOSE) < 34, "a jump of " + worst(T.CLOSE).toFixed(0) + "px");
  assert.ok(worst(T.NEAR) > 50, "fixture: with a letter's wide room, it would jump right across");
  for (const s of stops) if (s.line.length) {      // …and going forward it does follow, wobble and all
    let at = 0;
    s.line.forEach((p, k) => { at = T.follow(s.line, at, [p[0] + Math.sin(k * 0.7) * 12 / w * 100, p[1] + Math.cos(k * 0.9) * 12 / h * 100], w, h, T.CLOSE); });
    assert.ok(at >= T.N - 5, `stroke ${s.stroke + 1}: a wobbly finger got ${at} of ${T.N} along`);
  }
});
test("Dot to Dot: a real outline that closes itself, dots a finger can tell apart, one picture each, easy ones first", () => {
  const W = 292, H = 430, SIZE = 76, GAP = 14, P = content.DOT_PICTURES;
  assert.equal(P.length, require("../scripts/toys.js").SHEETS.dotpics.n, "a picture for each");
  assert.equal(new Set(P.map((p) => p.id)).size, P.length);
  const n = P.map((p) => p.line.length - 1);
  assert.deepEqual(n, n.slice().sort((a, b) => a - b), "from the fewest dots to the most");
  for (const [a, b] of [[4, 5], [6, 6], [7, 9]]) assert.ok(n.filter((k) => k >= a && k <= b).length >= 3, `three or more pictures with ${a}-${b} dots, or a game repeats itself`);
  for (const p of P) {
    assert.match(p.name, /^an? [a-z ]+$/);
    assert.deepEqual(p.line[p.line.length - 1].slice(0, 2), p.line[0], p.id + " ends where it began");
    const box = p.line.slice(0, -1).map(([x, y]) => ({ x: x * W / 100, y: y * H / 100 }));
    box.forEach((a, i) => {
      assert.ok(a.x >= SIZE / 2 - 1 && a.x <= W - SIZE / 2 + 1 && a.y >= SIZE / 2 - 1 && a.y <= H - SIZE / 2 + 1, `${p.id} dot ${i + 1} is on the paper`);
      box.slice(i + 1).forEach((b, j) => {
        const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
        assert.ok(dx - SIZE >= GAP || dy - SIZE >= GAP || (dx > SIZE - 4 && dy > SIZE - 4), `${p.id}: dots ${i + 1} and ${i + j + 2} are too close`);
      });
    });
  }
  assert.equal(content.ROADS.length, 3);
  for (const r of content.ROADS) assert.equal(r.length, 5);
});

// ---------- Magnet sort: only truly magnetic (ferrous/metal) items stick ----------
// Only genuinely ferromagnetic (steel/iron) items stick. Coins/brass keys do NOT.
const MAGNET_TRUTH = {
  Sticks: ["🔩", "⚙️", "📎", "🥫", "🔧", "🧷"],
  No: ["🪵", "🧸", "🍎", "📗", "🧦", "🎈"],
};
test("magnet sort matches verified magnetic truth", () => {
  const set = content.MAGNET_SETS[0];
  for (const bin of set.bins) {
    assert.deepEqual([...bin.items].sort(), [...MAGNET_TRUTH[bin.label]].sort(),
      `magnet bin "${bin.label}" does not match the verified truth`);
  }
});

// ---------- Conjunction attributes are distinct (so a color+shape clue is unique) ----------
test("conjunction colors and shapes are distinct", () => {
  const colors = content.CONJ_COLORS.map((c) => c.name);
  const shapes = content.CONJ_SHAPES.map((s) => s.name);
  assert.equal(new Set(colors).size, colors.length, "distinct colors");
  assert.equal(new Set(shapes).size, shapes.length, "distinct shapes");
  assert.ok(colors.length >= 2 && shapes.length >= 2, "need >= 2 of each");
  for (const c of content.CONJ_COLORS) assert.match(c.hex, /^#[0-9a-f]{6}$/i, `${c.name} needs a hex`);
});

// ---------- Plane shapes: each object really has that shape ----------
const PLANE_TRUTH = {
  "🍪": "Circle", "🕐": "Circle",
  "🪟": "Square", "🧇": "Square",
  "🍕": "Triangle", "📐": "Triangle", "🔺": "Triangle",
  "⭐": "Star", "🌟": "Star", "✨": "Star",
  "❤️": "Heart", "💗": "Heart", "💖": "Heart",
};
test("every plane-shape's objects really have that shape (and are disjoint)", () => {
  const seen = new Map();
  for (const shape of content.PLANE_SHAPES) {
    assert.ok(shape.objects.length >= 2, `${shape.name} needs >= 2 objects`);
    assert.ok(/^<.*>$/s.test(shape.svg.trim()), `${shape.name} needs an SVG body`);
    for (const o of shape.objects) {
      assert.equal(PLANE_TRUTH[o], shape.name, `${o} should be shaped like a ${shape.name}`);
      assert.ok(!seen.has(o), `${o} is used by two shapes`);
      seen.set(o, shape.name);
    }
  }
});

// Self-healing guardrail (RULE 7): the same emoji must NEVER be taught as both a
// 2D plane shape AND a 3D solid — that contradicts itself for a 4-year-old (a ⚽
// can't be both "a circle" and "a ball"). The two truth tables passed on their
// own and never cross-checked, so a soccer ball slipped into Circle; lock it out.
test("no object is classified as BOTH a plane shape (2D) and a solid (3D)", () => {
  const plane = new Set(content.PLANE_SHAPES.flatMap((s) => s.objects));
  const overlap = content.SOLID_SETS.flatMap((s) => s.objects).filter((o) => plane.has(o));
  assert.deepEqual(overlap, [], `these emoji are taught as both a flat shape and a 3D solid: ${overlap.join(" ")}`);
});

// ---------- 3-bin color sort matches the verified 2-bin color truth ----------
test("the harder 3-bin color set is truthful (red/blue/yellow)", () => {
  const truth = { Red: ["🍎", "🍓", "🍅", "🌹", "❤️"], Blue: ["🫐", "💙", "🌀", "💧", "🐳"], Yellow: ["🍌", "🌟", "🌻", "🧀", "🐤"] };
  const set = content.COLOR_SETS_3[0];
  assert.equal(set.bins.length, 3, "3-bin set has three colors");
  for (const bin of set.bins) {
    assert.deepEqual([...bin.items].sort(), [...truth[bin.label]].sort(), `color bin "${bin.label}" must match the verified truth`);
  }
});

// ---------- Names are first-name-only (privacy) and letters match ----------
test("names are first-name-only, uppercase A-Z, letters match the name", () => {
  assert.ok(content.NAMES.some((n) => n.name === "Josh"), "Josh's name is present");
  for (const n of content.NAMES) {
    assert.ok(!/\s/.test(n.name), `${n.name} must be a single first name (privacy)`);
    assert.match(n.letters, /^[A-Z]+$/, `${n.name} letters must be uppercase A-Z`);
    assert.equal(n.letters, n.name.toUpperCase(), `${n.name} letters must spell the name`);
  }
});

test("picture-square trios are exactly 3 distinct, self-naming pictures", () => {
  assert.ok(content.SQUARE_TRIOS.length >= 3, "need several trios to rotate");
  for (const trio of content.SQUARE_TRIOS) {
    assert.equal(trio.length, 3, `trio ${trio} must have 3 symbols`);
    assert.equal(new Set(trio).size, 3, `trio ${trio} must be all distinct`);
  }
});

test("picture-square quads (the 4×4 tier) are exactly 4 distinct pictures", () => {
  assert.ok(Array.isArray(content.SQUARE_QUADS) && content.SQUARE_QUADS.length >= 3, "need several quads");
  for (const quad of content.SQUARE_QUADS) {
    assert.equal(quad.length, 4, `quad ${quad} must have 4 symbols`);
    assert.equal(new Set(quad).size, 4, `quad ${quad} must be all distinct`);
  }
});

test("color-by-number pictures are valid (equal-width rows; known colors; <=3 wide; reveal+name)", () => {
  const keys = new Set(Object.keys(content.CBN_COLORS));
  assert.ok(keys.has("0"), "'0' must be a known color (the silhouette background)");
  for (const pic of content.CBN_PICTURES) {
    assert.ok(pic.rows.length >= 2, `${pic.name} needs rows`);
    assert.ok(pic.name && pic.reveal, `${pic.name || "a picture"} must carry a name + reveal emoji (the payoff)`);
    const w = pic.rows[0].length;
    assert.ok(w <= 3, `${pic.name} must be <= 3 wide so cells stay >= 75px at 320px`);
    // At least one non-background cell, or there's nothing to colour.
    assert.ok(pic.rows.join("").split("").some((c) => c !== "0"), `${pic.name} must have colourable cells`);
    for (const row of pic.rows) {
      assert.equal(row.length, w, `${pic.name} rows must be equal width`);
      for (const ch of row) assert.ok(keys.has(ch), `${pic.name} uses undefined color number "${ch}"`);
    }
  }
});

test("odd-one-out FEATURE sets: base and odd differ (a real one-feature distinction)", () => {
  assert.ok(Array.isArray(content.ODD_FEATURES) && content.ODD_FEATURES.length >= 4, "need several feature sets");
  for (const s of content.ODD_FEATURES) {
    assert.ok(s.base && s.odd, `feature set "${s.name}" needs base + odd`);
    assert.notEqual(s.base, s.odd, `feature set "${s.name}" base and odd must differ`);
  }
});

test("rescue pups have distinct collar colours (so counting one kind is unambiguous)", () => {
  const pups = content.PUPS || [];
  assert.ok(pups.length >= 3, "need several pups");
  for (const p of pups) assert.match(p.collar || "", /^#[0-9a-f]{6}$/i, `${p.name} needs a collar colour`);
  const collars = pups.map((p) => p.collar);
  assert.equal(new Set(collars).size, collars.length, "every pup's collar colour is distinct");
  // …and a distinct COLLAR is not enough, which is the defect this law exists to
  // stop coming back. Every pup was the identical beige dog whose only mark was a
  // `<rect width="40" height="8">` — 16.8 x 3.4 CSS px at the rescue game's dot
  // size, repeated across 12-22 dogs, in a COUNTING game whose right answer
  // depends on telling them apart. So each one must differ in SILHOUETTE too:
  // coat, ear shape, patches, cap. Mirrors the FRIENDS distinctness law below.
  const EARS = ["floppy", "pointy", "round"];
  const sigs = [];
  for (const p of pups) {
    assert.ok(p.art && typeof p.art === "object", `${p.name} needs an art spec — a collar alone is a 3-pixel difference`);
    assert.match(p.art.coat || "", /^#[0-9a-f]{6}$/i, `${p.name} needs a coat colour`);
    assert.ok(EARS.indexOf(p.art.ears) >= 0, `${p.name}'s ears must be one of ${EARS.join("/")} (got ${p.art.ears})`);
    if (p.art.patch) assert.match(p.art.patch, /^#[0-9a-f]{6}$/i, `${p.name}'s patches need a colour`);
    if (p.art.cap) assert.match(p.art.cap, /^#[0-9a-f]{6}$/i, `${p.name}'s cap needs a colour`);
    sigs.push([p.art.coat, p.art.ears, p.art.patch || "", p.art.cap || ""].join("|"));
  }
  assert.equal(new Set(sigs).size, sigs.length,
    "no two pups may share a coat+ears+patch+cap silhouette — otherwise they differ only by collar again, which is the ambiguity this fixed");
});

test("each friend has a portrait spec and the four are clearly differentiable", () => {
  const friends = content.FRIENDS || [];
  assert.ok(friends.length >= 4, "need Josh + friends");
  const styles = ["fringe", "wavy", "bowl", "curly", "spiky", "short"];
  for (const f of friends) {
    assert.ok(f.art, `${f.name} needs an art spec`);
    for (const k of ["skin", "hair", "shirt", "style"]) assert.ok(f.art[k], `${f.name} art needs ${k}`);
    assert.ok(styles.includes(f.art.style), `${f.name} uses a known hair style`);
  }
  // "clearly differentiable": no two friends share the same shirt colour, and the
  // skin/hair/style combo is unique per friend (so Josh, Raegar, River, Viraj all
  // look like different kids).
  const shirts = friends.map((f) => f.art.shirt);
  assert.equal(new Set(shirts).size, shirts.length, "every friend has a distinct shirt colour");
  const combos = friends.map((f) => [f.art.skin, f.art.hair, f.art.style].join("|"));
  assert.equal(new Set(combos).size, combos.length, "every friend has a distinct skin+hair+style");
});

test("the narrated sorters carry a truthful 'why' on every bin", () => {
  // B#1: a correct-by-guess tap still teaches, so the flagged sorters must speak.
  const narrated = [...content.SORT_SETS, ...content.DAY_NIGHT_SETS, ...content.HOT_COLD_SETS];
  for (const set of narrated) {
    for (const bin of set.bins) {
      assert.ok(typeof bin.why === "string" && bin.why.length > 0,
        `sorter "${set.name}" bin "${bin.label}" needs a spoken why`);
    }
  }
});

test("science-sort's multi-domain rounds each name their own question", () => {
  // The "Alive or Not?" tile rotates 3 different domains; each set must carry its
  // OWN prompt + icons so a sound-off child knows which sort this round is.
  for (const set of content.SORT_SETS) {
    assert.ok(typeof set.prompt === "string" && set.prompt.length > 0,
      `SORT_SETS "${set.name}" needs its own prompt (it shares the science-sort tile)`);
    assert.ok(Array.isArray(set.icons) && set.icons.length >= 2,
      `SORT_SETS "${set.name}" needs an icon strip`);
  }
});

// ---------- 🎨 Mix It!: real color theory, restated ----------
test("color mixes match real color theory (and every choice color is real)", () => {
  const TRUTH = { "red+yellow": "orange", "yellow+blue": "green", "blue+red": "purple", "red+white": "pink" };
  assert.ok(content.MIXES.length >= 4, "need several mixes");
  for (const m of content.MIXES) {
    const key = m.a.name + "+" + m.b.name;
    assert.equal(m.out.name, TRUTH[key], `${key} must make ${TRUTH[key]}, not ${m.out.name}`);
    for (const c of [m.a, m.b, m.out]) {
      assert.match(c.hex, /^#[0-9a-f]{6}$/i, `${c.name} needs a real hex color`);
      assert.ok(c.name && c.name.length > 2, "every paint needs a spoken name");
    }
  }
  assert.equal(new Set(content.MIXES.map((m) => m.out.name)).size, content.MIXES.length,
    "each mix makes a DIFFERENT color (so answer choices can't collide)");
});

// ---------- 🛁 Sink or Float: shared truth set is wired to the tile ----------
test("sink/float: the dedicated game shares ONE truth set with Alive-or-Not's rotation", () => {
  assert.ok(content.SINK_FLOAT_SET, "SINK_FLOAT_SET must be exported for the tub game");
  assert.ok(content.SORT_SETS.includes(content.SINK_FLOAT_SET), "the SAME object must live in SORT_SETS (one truth, never forked)");
  // Restate the physical truth.
  const sinks = content.SINK_FLOAT_SET.bins.find((b) => b.label === "Sinks").items;
  const floats = content.SINK_FLOAT_SET.bins.find((b) => b.label === "Floats").items;
  for (const heavy of ["🪨", "🔑", "⚓", "🪙"]) assert.ok(sinks.includes(heavy), `${heavy} sinks`);
  for (const light of ["🦆", "🎈", "🪵", "🍎"]) assert.ok(floats.includes(light), `${light} floats (yes — apples float!)`);
});

test("plant/animal: the dedicated sorter shares ONE truth set with Alive-or-Not's rotation", () => {
  assert.ok(Array.isArray(content.PLANT_ANIMAL_SETS) && content.PLANT_ANIMAL_SETS.length === 1);
  assert.ok(content.SORT_SETS.includes(content.PLANT_ANIMAL_SETS[0]), "same object, one truth");
});

// ---------- 🐣 Mama & Baby: real pairs, restated ----------
test("mama & baby pairs are true (and every glyph is distinct)", () => {
  const TRUTH = { Chick: "Hen", Puppy: "Dog", Kitten: "Cat", Caterpillar: "Butterfly" };
  assert.ok(content.MAMA_BABY.length >= 4, "need several pairs");
  const glyphs = [];
  for (const p of content.MAMA_BABY) {
    assert.equal(p.mamaName, TRUTH[p.babyName], `${p.babyName}'s mama must be ${TRUTH[p.babyName]}`);
    assert.notEqual(p.baby, p.mama, `${p.babyName}: baby and mama need different pictures`);
    glyphs.push(p.baby, p.mama);
  }
  assert.equal(new Set(glyphs).size, glyphs.length, "no glyph may appear in two pairs (choices would collide)");
});

// ---------- 🔎 Letter Hunt: the letter pool is visually honest ----------
test("letter-hunt pool: uppercase A-Z only, unique, no I/O lookalike traps", () => {
  assert.ok(content.HUNT_LETTERS.length >= 10, "need a rich letter pool");
  assert.equal(new Set(content.HUNT_LETTERS).size, content.HUNT_LETTERS.length, "letters unique");
  for (const ch of content.HUNT_LETTERS) assert.match(ch, /^[A-Z]$/, `bad letter ${ch}`);
  for (const trap of ["I", "O", "Q"]) assert.ok(!content.HUNT_LETTERS.includes(trap), `${trap} is a lookalike trap (l/0) — keep it out`);
});

// ---------- 😊 Feelings: every story maps to a real feeling, sensibly ----------
test("feeling stories: truthful story→feeling mapping, spoken + pictured", () => {
  const TRUTH = {
    "Raegar's block tower fell down.": "sad",
    "River got a puppy for his birthday!": "happy",
    "Viraj's balloon popped. POP!": "surprised",
    "Someone took Josh's truck without asking.": "mad",
    "Raegar is going to the playground today!": "happy",
    "River dropped his ice cream on the ground.": "sad",
    "Josh found a surprise present on his chair!": "surprised",
    "Asher's kite flew high in the sky!": "happy",
    "Asher's sandcastle got washed away by a wave.": "sad",
  };
  const ids = new Set(content.FEELINGS.map((f) => f.id));
  assert.ok(ids.size >= 4, "need at least 4 distinct feelings");
  assert.equal(new Set(content.FEELINGS.map((f) => f.face)).size, content.FEELINGS.length, "feeling faces distinct");
  for (const s of content.FEELING_STORIES) {
    assert.equal(s.feel, TRUTH[s.say], `"${s.say}" should feel ${TRUTH[s.say]}`);
    assert.ok(ids.has(s.feel), `unknown feeling "${s.feel}"`);
    assert.match(s.pic, /^stories:\d+\|\p{Extended_Pictographic}/u, "every story needs its picture (non-reader law)");
    assert.ok(s.who && s.who.length, "every story names a friend");
  }
  // Every feeling is reachable (no dead choice face).
  const used = new Set(content.FEELING_STORIES.map((s) => s.feel));
  for (const id of ids) assert.ok(used.has(id), `feeling "${id}" is never the answer — add a story or drop the face`);
});

// ---------- 🤝 Kindness: exactly one kind option, others silly-neutral ----------
test("kindness scenarios: exactly ONE kind option; the rest never mean", () => {
  const MEAN = ["👊", "😡", "🤬", "💢", "😤"];
  assert.ok(content.KINDNESS.length >= 4, "need several scenarios");
  for (const sc of content.KINDNESS) {
    const kind = sc.options.filter((o) => o.kind);
    assert.equal(kind.length, 1, `"${sc.say}" needs exactly one kind option`);
    assert.equal(sc.options.length, 3, "three options each");
    assert.match(sc.pic, /^stories:\d+\|\p{Extended_Pictographic}/u, "picture support required");
    for (const o of sc.options) {
      assert.ok(!MEAN.includes(o.emoji), `option ${o.emoji} reads mean — un-kind options must be silly-neutral`);
      assert.ok(o.name && o.name.length > 2, "every option has a spoken name");
    }
  }
});

// The picture beside each story is the one of THAT story: restated here by what is drawn in it,
// and looked up in the order the tool draws them in.
test("feeling and kindness stories: each shows its own scene, and every scene drawn is shown", () => {
  const DRAWN = {
    "Raegar's block tower fell down.": "tower", "River got a puppy for his birthday!": "puppy", "Viraj's balloon popped. POP!": "popped",
    "Someone took Josh's truck without asking.": "taken", "Raegar is going to the playground today!": "playground", "River dropped his ice cream on the ground.": "dropped",
    "Josh found a surprise present on his chair!": "chair", "Asher's kite flew high in the sky!": "kite", "Asher's sandcastle got washed away by a wave.": "sandcastle",
    "River dropped all his crayons!": "crayons", "Raegar is feeling sad today.": "sad", "There is one cookie left, and Viraj wants one too.": "cookie",
    "Asher fell down and hurt his knee.": "knee", "Josh's friend's tower fell over.": "tower", "A new friend is standing all alone.": "alone",
  };
  const tool = require("fs").readFileSync(require("path").join(__dirname, "../tools/story-art.py"), "utf8");
  const order = /^STORIES = "([\w ]+)"\.split\(\)$/m.exec(tool)[1].split(" "), all = content.FEELING_STORIES.concat(content.KINDNESS);
  assert.equal(all.length, Object.keys(DRAWN).length, "every story is in this list");
  for (const s of all) assert.equal(order[+/^stories:(\d+)\|/.exec(s.pic)[1]], DRAWN[s.say], `"${s.say}" shows another story`);
  assert.deepEqual([...new Set(Object.values(DRAWN))].sort(), order.slice().sort(), "no scene is drawn for nobody");
  for (const n of order) assert.match(tool, new RegExp("^def " + n + "\\(\\):", "m"), "there is a scene called " + n);
  // How Do They Feel? may not answer itself: no scene of it is given a face that tells (the tool
  // turns Josh away from us, and only the kindness scenes ask for a sad one)
  for (const s of content.FEELING_STORIES) {
    const body = tool.split("def " + DRAWN[s.say] + "():")[1].split("\ndef ")[0];
    assert.ok(!/face=|friend_top\(/.test(body), `"${s.say}": its picture shows how he feels`);
  }
});

// ---------- 📅 Days: the real week, in order, with distinct rainbow colors ----------
test("day train: the 7 real days in calendar order, distinct colors", () => {
  const REAL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  assert.deepEqual(content.DAYS.map((d) => d.name), REAL, "days must be the real week, in order");
  assert.equal(new Set(content.DAYS.map((d) => d.color)).size, 7, "each day needs its own color (sound-off solvability)");
  for (const d of content.DAYS) assert.ok(d.abbr && d.abbr.length === 3, `${d.name} needs a 3-letter abbr`);
});

// ---------- 🌦️ Weather: truthful gear, one per weather ----------
test("dress-me weather: the gear truly matches the weather", () => {
  const TRUTH = { raining: "☂️", sunny: "🧢", snowing: "🧤" };
  assert.ok(content.WEATHERS.length >= 3);
  for (const w of content.WEATHERS) {
    assert.equal(w.gear, TRUTH[w.name], `${w.name} gear should be ${TRUTH[w.name]}`);
    assert.ok(["hat", "hand", "over"].includes(w.spot), `${w.name} needs a valid wear spot`);
    assert.ok(w.say && w.sky, "every weather is spoken and pictured");
  }
  assert.equal(new Set(content.WEATHERS.map((w) => w.gear)).size, content.WEATHERS.length, "gear distinct (choices can't collide)");
});

// ---------- 🌈 Seasons: truthful membership, items unique across seasons ----------
test("season items are truthful and belong to exactly one season", () => {
  const TRUTH = { "⛄": "Winter", "🧣": "Winter", "🌷": "Spring", "🐣": "Spring", "🍉": "Summer", "🍦": "Summer", "🎃": "Fall", "🍁": "Fall" };
  assert.equal(content.SEASONS.length, 4, "four seasons");
  const seen = new Map();
  for (const s of content.SEASONS) {
    assert.ok(s.icon && s.tint, `${s.name} needs an icon + window tint`);
    for (const item of s.items) {
      assert.equal(TRUTH[item], s.name, `${item} belongs in ${TRUTH[item]}, not ${s.name}`);
      assert.ok(!seen.has(item), `${item} appears in two seasons`);
      seen.set(item, s.name);
      // …and it must have a SPOKEN name. The win line is `<item> belongs in
      // <season>`, so a nameless picture is read aloud as " belongs in Spring!"
      // — nothing, on a non-reader's instruction channel.
      const spoken = content.SEASON_ITEM_NAMES[item];
      assert.ok(spoken && /^[a-z ]+$/.test(spoken),
        `${item} has no spoken name in SEASON_ITEM_NAMES — the round would SAY an emoji`);
    }
  }
});

// ================= Road to 140 — Wave 1 truth tables =================
test("W1 opposites: real opposite pairs; each concept in exactly one pair", () => {
  const P = content.OPPOSITE_PAIRS;
  assert.ok(P.length >= 6);
  const words = [], emojis = [];
  for (const p of P) {
    assert.ok(p.a && p.b && p.ae && p.be, "each pair needs word+emoji on both sides");
    assert.notEqual(p.a, p.b);
    words.push(p.a, p.b); emojis.push(p.ae, p.be);
  }
  assert.equal(new Set(words).size, words.length, "every concept appears once (so no distractor is also a valid opposite)");
  assert.equal(new Set(emojis).size, emojis.length, "every emoji distinct (a distractor never equals the prompt emoji)");
});

test("W1 tracks: each track type & each animal is unique (unambiguous inference)", () => {
  const T = content.TRACKS;
  assert.ok(T.length >= 4);
  assert.equal(new Set(T.map((t) => t.track)).size, T.length, "track types unique — the drawn track identifies ONE animal");
  assert.equal(new Set(T.map((t) => t.animal)).size, T.length, "animals unique");
  // A duck IS a bird: never offer a generic 🐦 alongside 🦆 (its track would be a
  // defensibly-correct distractor — the eagle/deer lesson, applied to tracks).
  const animals = T.map((t) => t.animal);
  assert.ok(!(animals.includes("🐦") && animals.includes("🦆")),
    "a duck IS a bird — the generic bird and the duck can never both be track answers");
});

test("W1 animal sounds: sounds unique, animals unique", () => {
  const S = content.ANIMAL_SOUNDS;
  assert.ok(S.length >= 5);
  assert.equal(new Set(S.map((s) => s.sound)).size, S.length, "sounds unique");
  assert.equal(new Set(S.map((s) => s.animal)).size, S.length, "animals unique");
  for (const s of S) assert.ok(/^[A-Z]+$/.test(s.sound), `${s.sound} should be an all-caps decodable sound word`);
});

test("W1 night/day + fast/slow sorters: single-bin items + spoken whys", () => {
  for (const setArr of [content.NIGHT_DAY_SETS, content.FAST_SLOW_SETS]) {
    for (const set of setArr) {
      const all = [];
      for (const bin of set.bins) {
        assert.ok(bin.why && bin.why.length > 0, `${set.name} ${bin.label} needs a spoken why`);
        assert.ok(bin.items.length >= 2);
        all.push(...bin.items);
      }
      assert.equal(new Set(all).size, all.length, `${set.name}: an item must sit in exactly ONE bin`);
    }
  }
});

// ================= Road to 140 — Wave 2 truth tables =================
test("W2 weight pairs: heavy != light; no emoji reused across pairs", () => {
  const P = content.WEIGHT_PAIRS;
  const seen = new Set();
  for (const p of P) {
    assert.notEqual(p.heavy, p.light);
    for (const e of [p.heavy, p.light]) { assert.ok(!seen.has(e), e + " reused"); seen.add(e); }
  }
});
test("W2 side shapes: side counts are the real geometric truth", () => {
  const TRUTH = { triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6, circle: 0 };
  for (const s of content.SIDE_SHAPES) {
    assert.equal(s.sides, TRUTH[s.name], s.name + " must have " + TRUTH[s.name] + " sides");
    assert.ok(/^<(polygon|rect|circle)/.test(s.svg.trim()), s.name + " needs an svg body");
  }
});
test("W2 end sounds: word truly ends with letter; all final letters unique", () => {
  const W = content.END_WORDS;
  for (const w of W) assert.equal(w.letter, w.word[w.word.length - 1].toUpperCase(), w.word + " ends with " + w.letter);
  assert.equal(new Set(W.map((w) => w.letter)).size, W.length, "final letters unique (a distractor can never also be right)");
});
test("W2 vowel words: keyed vowel is the middle letter of a CVC word", () => {
  const CVC = /^[bcdfghjklmnpqrstvwxyz][aeiou][bcdfghjklmnpqrstvwxyz]$/;
  for (const w of content.VOWEL_WORDS) {
    assert.match(w.word, CVC, w.word + " must be CVC");
    assert.equal(w.word[1], w.vowel, w.word + " middle vowel is " + w.vowel);
  }
});
test("W2 word families: every word ends with its rime; no word in two families", () => {
  const seen = new Set();
  for (const set of content.WORD_FAMILIES) {
    assert.equal(set.bins.length, 2, "two houses per round");
    for (const bin of set.bins) {
      const rime = bin.label.replace("-", "");
      for (const it of bin.words) {
        assert.ok(it.word.endsWith(rime), it.word + " must end with " + rime);
        assert.ok(!seen.has(it.word), it.word + " appears in two families");
        seen.add(it.word);
      }
    }
  }
});
test("W2 letter-pair pool excludes the i/l confusable and is roomy", () => {
  const P = content.LETTER_PAIR_POOL;
  assert.ok(P.length >= 6);
  assert.ok(!P.includes("I") && !P.includes("L"), "I and L are the iOS confusable pair — excluded");
  assert.equal(new Set(P).size, P.length, "unique");
});

// ================= Road to 140 — Wave 3 truth tables =================
test("W3 silly scenes: animals & items unique, and the two sets are disjoint", () => {
  const S = content.SILLY_SCENES;
  const animals = S.map((s) => s.animal), items = S.map((s) => s.item);
  assert.equal(new Set(animals).size, animals.length, "animals unique");
  assert.equal(new Set(items).size, items.length, "items unique");
  for (const a of animals) assert.ok(!items.includes(a), a + " is both an animal and an item");
  for (const s of S) assert.ok(s.say && s.say.length > 0, "each scene needs a spoken line");
});
test("W3 sentences: 2..5 words, non-empty, with a scene emoji", () => {
  for (const s of content.BUILD_SENTENCES) {
    assert.ok(s.words.length >= 2 && s.words.length <= 5, "sentence length 2..5");
    for (const w of s.words) assert.ok(w && w.length > 0);
    assert.ok(s.emoji && s.emoji.length > 0);
  }
});
test("W3 asymmetric shapes: exactly the curated four filled polygons", () => {
  const names = content.SHAPES_ASYM.map((s) => s.name);
  assert.deepEqual([...names].sort(), ["arrow", "bolt", "boot", "flag"], "curated asymmetric set only (no symmetric shapes)");
  for (const s of content.SHAPES_ASYM) assert.ok(/^<polygon/.test(s.svg.trim()), s.name + " must be a filled polygon");
});
test("W3 clue cards: 6 UNIQUE kind×color combos", () => {
  const combos = content.CLUE_CARDS.map((c) => c.kind + ":" + c.color);
  assert.equal(content.CLUE_CARDS.length, 6);
  assert.equal(new Set(combos).size, 6, "each kind×color combo appears once (a 2-clue pair narrows to one)");
  assert.equal(new Set(content.CLUE_CARDS.map((c) => c.emoji)).size, 6, "emojis unique");
});
test("W3 block layouts: every layout is single-height (no repeated cell)", () => {
  for (const layout of content.BLOCK_LAYOUTS) {
    const keys = layout.map((c) => c[0] + "," + c[1]);
    assert.equal(new Set(keys).size, keys.length, "no two cubes share a cell (single height, tops visible)");
    assert.ok(layout.length >= 3);
  }
});

// ================= Road to 140 — Wave 4 truth tables =================
test("W4 who-eats: each food's answer is in its eaters; foods & answers unique", () => {
  const F = content.FOOD_EATERS;
  const foods = F.map((f) => f.food);
  assert.equal(new Set(foods).size, foods.length, "foods unique");
  for (const f of F) {
    assert.ok(Array.isArray(f.eaters) && f.eaters.length >= 1, f.say + " needs eaters");
    assert.ok(f.eaters.includes(f.answer), f.say + "'s answer must be one of its eaters");
    assert.ok(f.say && f.say.length > 0, "each food needs a spoken name");
  }
  // No animal's diet crosses foods in a way that would make a distractor also-correct:
  // every (food, other-food.answer) pair must NOT be an eater of that food.
  for (const a of F) for (const b of F) {
    if (a === b) continue;
    assert.ok(!a.eaters.includes(b.answer), b.answer + " must not be a valid eater of " + a.say);
  }
});
test("W4 body-parts: 5 zones fit the box and every pair is >= minGap apart at 320px", () => {
  const parts = content.BODY_PARTS, box = content.BODY_FIGURE_BOX;
  assert.equal(parts.length, 5);
  assert.equal(new Set(parts.map((p) => p.key)).size, 5, "part keys unique");
  const r = box.dot / 2;
  const centers = parts.map((p) => ({ x: (p.x / 100) * box.w, y: (p.y / 100) * box.h, label: p.label }));
  // each zone stays inside the figure box
  for (const c of centers) {
    assert.ok(c.x - r >= -0.01 && c.x + r <= box.w + 0.01, c.label + " x within box");
    assert.ok(c.y - r >= -0.01 && c.y + r <= box.h + 0.01, c.label + " y within box");
  }
  // no two zones overlap, and axis-adjacent zones keep >= minGap (mirrors mobile audit)
  for (let i = 0; i < centers.length; i++) for (let j = i + 1; j < centers.length; j++) {
    const a = centers[i], c = centers[j];
    const dx = Math.abs(a.x - c.x), dy = Math.abs(a.y - c.y);
    const overlapX = dx < box.dot, overlapY = dy < box.dot;
    assert.ok(!(overlapX && overlapY), a.label + " overlaps " + c.label);
    if (overlapX) assert.ok(dy - box.dot >= box.minGap, a.label + "/" + c.label + " vertical gap < minGap");
    if (overlapY) assert.ok(dx - box.dot >= box.minGap, a.label + "/" + c.label + " horizontal gap < minGap");
  }
});
test("W4 greetings: each friend exists in FRIENDS and has a greeting word", () => {
  const names = content.FRIENDS.map((f) => f.name);
  for (const g of content.GREETINGS) {
    assert.ok(names.includes(g.name), g.name + " must be a real friend");
    assert.ok(g.word && g.word.length > 0, g.name + " needs a greeting word");
    assert.ok(g.say && g.say.length > 0, g.name + " needs a spoken form");
  }
  // Every friend gets exactly one greeting.
  assert.equal(new Set(content.GREETINGS.map((g) => g.name)).size, content.GREETINGS.length, "one greeting per friend");
});
test("W4 house steps: 6 ordered pieces, each with an emoji + spoken line", () => {
  assert.equal(content.HOUSE_STEPS.length, 6);
  for (const s of content.HOUSE_STEPS) {
    assert.ok(s.emoji && s.emoji.length > 0);
    assert.ok(s.say && s.say.length > 0);
  }
});
test("W4 grandma items: 3 targets, >=6 toys, and the two sets are disjoint", () => {
  const g = content.GRANDMA_ITEMS;
  assert.equal(g.targets.length, 3, "exactly 3 things to find");
  assert.ok(g.toys.length >= 6, "at least 6 toy distractors for a 9-cell grid");
  const targetEmoji = g.targets.map((t) => t.emoji);
  for (const t of g.targets) assert.ok(t.say && t.say.length > 0, "each target needs a spoken name");
  for (const toy of g.toys) assert.ok(!targetEmoji.includes(toy), toy + " is both a target and a toy");
  assert.equal(new Set(targetEmoji).size, 3, "target emojis unique");
});

// ================= Road to 180 — Set 2, Wave 5 truth tables =================
test("W5 months: 12 canonical months in order; each has abbr+icon+tint; Feb=heart", () => {
  const M = content.MONTHS;
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  assert.deepEqual(M.map((m) => m.name), names, "months in canonical order");
  for (const m of M) assert.ok(m.abbr && m.icon && m.tint, m.name + " needs abbr+icon+tint");
  assert.equal(M[1].icon, "💘", "February carries the birthday heart (the profile's Valentine hook)");
});
test("W5 cvc4: 4-letter, no repeated letter, picture self-names", () => {
  for (const w of content.CVC4_WORDS) {
    assert.equal(w.word.length, 4, w.word + " must be 4 letters");
    assert.equal(new Set(w.word.split("")).size, 4, w.word + " must have no repeated letters");
    assert.ok(w.emoji, w.word + " needs a self-naming picture");
  }
});
test("W5 senses: 5 sense->body-part pairs unique both ways; things tag a real sense", () => {
  const S = content.SENSES;
  assert.equal(S.length, 5);
  assert.equal(new Set(S.map((s) => s.q)).size, 5, "senses unique");
  assert.equal(new Set(S.map((s) => s.a)).size, 5, "body parts unique (1:1, no also-correct distractor)");
  const senses = new Set(S.map((s) => s.q));
  for (const t of content.SENSE_THINGS) assert.ok(senses.has(t.sense), t.thing + " must tag a real sense");
});
test("W5 weather clues: each effect has ONE cause; causes unique so distractors are safe", () => {
  const W = content.WEATHER_CLUES;
  assert.equal(new Set(W.map((w) => w.q)).size, W.length, "effects unique");
  assert.equal(new Set(W.map((w) => w.a)).size, W.length, "causes unique — a distractor can never also be right");
  for (const w of W) assert.ok(w.cause && w.name, "each clue needs a cause word + effect name");
  // Each clue asks and answers in its own words: the shared "What made the
  // umbrella?" said rain MADE an umbrella. Restated, so a sentence that says
  // something false cannot come back.
  const TRUTH = {
    "⛄": ["What made the snowman?", "Snow made the snowman!"],
    "🪁": ["What makes the kite fly?", "Wind makes the kite fly!"],
    "🌻": ["What makes the sunflower open?", "Sunshine makes the sunflower open!"],
    "🌂": ["What do we need the umbrella for?", "Rain! The umbrella keeps us dry."],
  };
  for (const w of W) assert.deepEqual([w.ask, w.tell], TRUTH[w.q], `${w.q} is asked and answered in its own words`);
});
test("W5 animal homes: homes unique, dwellers unique (each animal has one home)", () => {
  const H = content.ANIMAL_HOMES2;
  assert.equal(new Set(H.map((h) => h.q)).size, H.length, "homes unique");
  assert.equal(new Set(H.map((h) => h.a)).size, H.length, "dwellers unique");
  // restated, in the order the pictures were drawn in (tools/toy-art.py t_dens)
  assert.deepEqual(H.map((h, i) => [h.q.split("|")[0] === "dens:" + i, h.name, h.a, h.who]), [
    [true, "the web", "🕷️", "spider"], [true, "the hive", "🐝", "bee"], [true, "the shell", "🐌", "snail"], [true, "the burrow", "🐰", "rabbit"],
    [true, "the sea", "🐠", "fish"], [true, "the nest", "🐦", "bird"], [true, "this little house", "🐶", "dog"], [true, "the lodge", "🦫", "beaver"],
  ]);
  // nobody's name is in his home's, or the question answers itself; and what is also true is never offered as wrong
  for (const h of H) assert.ok(!h.name.includes(h.who), h.name);
  const by = Object.fromEntries(H.map((h) => [h.who, h]));
  assert.deepEqual([by.rabbit.avoid, by.fish.avoid], [["🦫"], ["🐌"]], "beavers dig burrows too, and there are sea snails");
});
test("W5 helper tools: helper is in its users; tools & helpers unique; no cross-use", () => {
  const T = content.HELPER_TOOLS;
  assert.equal(new Set(T.map((t) => t.tool)).size, T.length, "tools unique");
  assert.equal(new Set(T.map((t) => t.helper)).size, T.length, "helpers unique");
  for (const t of T) assert.ok(t.users.includes(t.helper), t.helperName + " must use " + t.toolName);
  for (const a of T) for (const b of T) if (a !== b) assert.ok(!a.users.includes(b.helper), b.helperName + " must not use " + a.toolName);
});
test("W5 blends: every picture's word starts with its blend; no picture in two bins", () => {
  const set = content.BLEND_SETS[0];
  const words = content.BLEND_WORDS;
  const seen = new Set();
  for (const bin of set.bins) {
    for (const e of bin.items) {
      assert.ok(!seen.has(e), e + " is in two blend bins"); seen.add(e);
      assert.ok(words[e], "no spoken word for " + e);
      assert.ok(words[e].startsWith(bin.label), words[e] + " (" + e + ") does not start with " + bin.label);
    }
  }
});
test("W5 table & match pools: named table items; unique match pairs; egg babies", () => {
  assert.ok(content.TABLE_ITEMS.length >= 3);
  for (const it of content.TABLE_ITEMS) assert.ok(it.emoji && it.name, "table item needs emoji+name");
  assert.ok(content.MATCH_PAIRS.length >= 3);
  assert.equal(new Set(content.MATCH_PAIRS).size, content.MATCH_PAIRS.length, "match pool unique (twins made by duplication)");
  // every one of them really hatches from an egg, and its picture is its name
  const HATCHES = { chick: "🐣", turtle: "🐢", snake: "🐍", dinosaur: "🦖", crocodile: "🐊", lizard: "🦎", penguin: "🐧", owl: "🦉" };
  assert.deepEqual(Object.fromEntries(content.EGG_BABIES.map((b) => [b.name, b.emoji])), HATCHES);
});

// ================= Road to 180 — Set 2, Wave 6 truth tables =================
test("W6 graph fruits: several distinct self-naming fruits", () => {
  assert.ok(content.GRAPH_FRUITS.length >= 4);
  assert.equal(new Set(content.GRAPH_FRUITS).size, content.GRAPH_FRUITS.length, "fruits unique");
});
test("W6 meal sets: foods and sillies are DISJOINT within each set (never mislabel food)", () => {
  for (const s of content.MEAL_SETS) {
    assert.ok(s.foods.length >= 3, s.name + " needs several foods");
    assert.ok(s.sillies.length >= 5, s.name + " needs enough silly non-foods for a 9-grid");
    for (const f of s.foods) assert.ok(!s.sillies.includes(f), f + " is both a food and a silly in " + s.name);
  }
});
test("W6 splat colors: each has a hex + a spoken color word; names unique", () => {
  assert.ok(content.SPLAT_COLORS.length >= 4);
  for (const c of content.SPLAT_COLORS) { assert.match(c.hex, /^#[0-9a-f]{6}$/i); assert.ok(c.name); }
  assert.equal(new Set(content.SPLAT_COLORS.map((c) => c.name)).size, content.SPLAT_COLORS.length, "color words unique");
});

// ================= Road to 180 — Set 2, Wave 7 truth tables =================
test("W7 grid patterns: six 3×3 booleans, each with 3-5 lit cells", () => {
  assert.equal(content.GRID_PATTERNS.length, 6);
  for (const p of content.GRID_PATTERNS) {
    assert.equal(p.length, 9);
    const lit = p.filter((v) => v).length;
    assert.ok(lit >= 3 && lit <= 5, "a simple shape uses 3-5 cells");
  }
});
test("W7 path trios: each layout is 3 polyline strings of points", () => {
  for (const trio of content.PATH_TRIOS) {
    assert.equal(trio.length, 3);
    for (const poly of trio) assert.ok(/^[\d., ]+$/.test(poly) && poly.split(" ").length >= 3, "a path is >=3 points");
  }
});
test("Which Path Leads Home?: every road fits its card, goes on to the right and ends at the house's door, and no round asks for a road twice", () => {
  const { w, h, door } = LOGIC.HOME_ROAD, roads = content.PATH_TRIOS.flat().map(LOGIC.homeRoad);
  assert.ok(content.PATH_TRIOS.length >= 3, "three rounds, so three sets of roads");
  assert.equal(new Set(roads.map((r) => r.join(" "))).size, roads.length, "every road is a different one");
  for (const r of roads) {
    assert.deepEqual(r[r.length - 1], door, "it ends at the door");
    assert.equal(r[r.length - 2][1], door[1], "it comes in along the ground, not from behind the house");
    r.forEach(([x, y], i) => {
      assert.ok(x >= 24 && x <= w - 24 && y >= 24 && y <= h - 20, `a road leaves its card at ${x},${y}`);
      if (i) assert.ok(x > r[i - 1][0] + 20, "it always goes on towards the house");
    });
    assert.ok(r[2][0] - 40 > r[0][0] + 20 && r[2][0] + 40 < door[0] - 60, "there is road to see on both sides of where a river runs");
  }
});
test("W7 dress order: only physically-forced pairs, each with emoji+name", () => {
  for (const p of content.DRESS_ORDER_PAIRS) {
    for (const it of [p.first, p.second]) { assert.ok(it.emoji && it.name); }
    assert.notEqual(p.first.name, p.second.name);
  }
});
test("W7 curtain pool: >=3 distinct silhouettes; emojis unique", () => {
  assert.ok(content.CURTAIN_POOL.length >= 6);
  assert.ok(new Set(content.CURTAIN_POOL.map((c) => c.silhouette)).size >= 3, "need >=3 silhouette classes for 3 distinct choices");
  assert.equal(new Set(content.CURTAIN_POOL.map((c) => c.emoji)).size, content.CURTAIN_POOL.length, "emojis unique");
});
test("W7 word pairs: real sight words; no two share their first TWO letters", () => {
  const pool = content.WORD_PAIR_POOL;
  assert.ok(pool.length >= 6);
  for (const w of pool) assert.ok(content.SIGHT_WORDS.includes(w), w + " must be a real sight word");
  const prefixes = pool.map((w) => w.slice(0, 2));
  assert.equal(new Set(prefixes).size, prefixes.length, "no two words share their first two letters (no near-form confusion)");
});
test("W7 treasure: 4 spots + position words with direction icons", () => {
  assert.equal(content.TREASURE_SPOTS.length, 4);
  for (const s of content.TREASURE_SPOTS) assert.ok(s.emoji && s.name);
  assert.ok(content.PREPOSITIONS.length >= 3);
  for (const p of content.PREPOSITIONS) assert.ok(p.word && p.icon);
});

// ================= Road to 180 — Set 2, Wave 8 content truth =================
test("W8 team song: the whole first line of Twinkle Twinkle (C-C-G-G-A-A-G), each a tone-safe freq + color", () => {
  const s = content.TEAM_SONG;
  assert.deepEqual(s.map((n) => n.name), ["C", "C", "G", "G", "A", "A", "G"], "Twin-kle twin-kle lit-tle star");
  for (const n of s) {
    assert.ok(n.freq >= 200 && n.freq <= 1000, "freq inside the tone-safe range");
    assert.ok(/^#[0-9a-f]{3,6}$/i.test(n.color));
  }
  // same note name → same pitch
  assert.equal(s[0].freq, s[1].freq);
  assert.equal(s[2].freq, s[3].freq);
});
test("W8 car wash: 4 stations in soap→scrub→rinse→dry order, each with a car class", () => {
  const st = content.CAR_WASH_STATIONS;
  assert.deepEqual(st.map((s) => s.name), ["soap", "scrub", "rinse", "dry"]);
  for (const s of st) { assert.ok(s.emoji && s.say && s.cls); }
  assert.ok(content.CAR_WASH_CARS.length >= 1);
});
test("W8 copy pads: 3 distinct color pads, each named", () => {
  const p = content.COPY_PADS;
  assert.equal(p.length, 3);
  assert.equal(new Set(p.map((x) => x.color)).size, 3, "distinct colors");
  for (const x of p) assert.ok(x.name && /^#[0-9a-f]{3,6}$/i.test(x.color));
});
test("W8 thank-you extras: named grown-ups with an emoji (grandma cameo)", () => {
  const e = content.THANKYOU_EXTRA;
  assert.ok(e.length >= 1);
  for (const x of e) assert.ok(x.name && x.emoji);
  assert.ok(e.some((x) => x.name === "Grandma"), "grandma is a warm cross-world cameo");
});

// ================= Road to 200 — Set 3, Wave 9 content truth =================
test("W9 story actors: each has an emoji, plural name, and a verb", () => {
  assert.ok(content.STORY_ACTORS.length >= 3);
  for (const a of content.STORY_ACTORS) assert.ok(a.emoji && a.name && a.verb);
});
test("W9 compounds: every part word is UNIQUE across the list (auto-safe distractors)", () => {
  const seen = new Map();
  for (const c of content.COMPOUND_WORDS) {
    assert.equal(c.parts.length, 2);
    for (const p of c.parts) {
      assert.ok(!seen.has(p), '"' + p + '" appears in two compounds — breaks the no-shared-part distractor law');
      seen.set(p, c.word);
    }
    assert.ok(c.a.emoji && c.b.emoji && c.result && c.word);
  }
});
test("W9 analogies: a/b/c/d + >=2 relation-neutral distractors, D not among them", () => {
  const RELS = { eats: 1, "lives in": 1, "grows into": 1, "goes with": 1 };
  for (const s of content.ANALOGY_SETS) {
    assert.ok(RELS[s.relation], "known relation: " + s.relation);
    for (const t of [s.a, s.b, s.c, s.d]) assert.ok(t.emoji && t.word);
    assert.ok(s.distractors.length >= 2);
    for (const d of s.distractors) assert.notEqual(d.emoji, s.d.emoji, "distractor is not the answer");
  }
});
test("W9 life cycles: canonical baby→big orders restated", () => {
  const TRUTH = {
    butterfly: ["grow:0|🥚", "🐛", "grow:1|🌿", "🦋"], // eggs on a leaf, caterpillar, chrysalis, butterfly
    chicken: ["🥚", "🐣", "🐔"],
    frog: ["grow:2|💧", "grow:3|🐟", "🐸"],            // spawn, tadpole, frog
    tree: ["🌰", "🌱", "grow:4|🌿", "🌳"],             // acorn, sprout, young tree, tree
  };
  for (const cyc of content.LIFE_CYCLES) {
    assert.deepEqual(cyc.steps, TRUTH[cyc.name], cyc.name + " must go baby→big in canonical order");
  }
  assert.deepEqual(content.LIFE_CYCLES.map((c) => c.name).sort(), Object.keys(TRUTH).sort());
});
test("W9 animal coats: 3 mutually-exclusive covering bins, no smooth-skinned frog", () => {
  const set = content.COAT_SETS[0];
  assert.equal(set.bins.length, 3);
  assert.deepEqual(set.bins.map((b) => b.label), ["Fur", "Feathers", "Scales"]);
  const seen = new Map();
  for (const bin of set.bins) for (const a of bin.items) {
    assert.ok(!seen.has(a), a + " in two covering bins — must be mutually exclusive");
    seen.set(a, bin.label);
    assert.notEqual(a, "🐸", "frogs are smooth-skinned — excluded from fur/feathers/scales");
  }
});
test("W9 food origins: a real milk animal (sheep) is never a WRONG milk distractor", () => {
  const milk = content.FOOD_FROM.find((f) => f.toolName === "milk");
  assert.ok(milk.users.includes("\ud83d\udc04"), "cow is a milk source");
  const sheep = content.FOOD_FROM.find((f) => f.helper === "\ud83d\udc11");
  if (sheep) assert.ok(milk.users.includes("\ud83d\udc11"), "sheep milk is real \u2014 sheep must be a valid milk source, never a wrong distractor");
});
test("W9 food origins: distinct PRIMARY sources; every food's primary is in its users list", () => {
  const primaries = new Set();
  for (const f of content.FOOD_FROM) {
    assert.ok(f.users.includes(f.helper), f.toolName + "'s primary source must be in its users list");
    assert.ok(!primaries.has(f.helper), f.helper + " is the primary source of two foods — primaries must be distinct so distractors stay wrong");
    primaries.add(f.helper);
  }
  // A food whose `users` names a SECOND animal (e.g. milk allows cow + sheep) means
  // that animal is a real source and is correctly excluded from being a distractor.
});
test("W9 half-toys: distinct keys and distinct emojis (silhouettes don't collide)", () => {
  assert.ok(content.HALF_TOYS.length >= 4);
  assert.equal(new Set(content.HALF_TOYS.map((t) => t.key)).size, content.HALF_TOYS.length);
  assert.equal(new Set(content.HALF_TOYS.map((t) => t.emoji)).size, content.HALF_TOYS.length);
});
test("W9 tidy sets: each set is a 1:1 toy↔bin bijection by home", () => {
  for (const set of content.TIDY_SETS) {
    assert.equal(set.items.length, set.bins.length);
    const itemHomes = set.items.map((i) => i.home).sort();
    const binHomes = set.bins.map((b) => b.home).sort();
    assert.deepEqual(itemHomes, binHomes, "every toy home has exactly one matching bin");
    assert.equal(new Set(binHomes).size, binHomes.length, "bins are distinct homes (no two-valid-bin ambiguity)");
  }
});
test("W9 truck loads: positive counts", () => {
  assert.ok(content.TRUCK_LOADS.length >= 1);
  for (const n of content.TRUCK_LOADS) assert.ok(Number.isInteger(n) && n >= 1);
});

// ================= Road to 200 — Set 3, Wave 10 content truth =================
const JoshArt = require("../scripts/art.js");
test("W10 tall things: each has an emoji + name", () => {
  assert.ok(content.TALL_THINGS.length >= 2);
  for (const t of content.TALL_THINGS) assert.ok(t.emoji && t.name);
});
test("W10 syllable counts are TRUE (independently restated)", () => {
  const TRUTH = { dog: 1, star: 1, rabbit: 2, apple: 2, robot: 2, butterfly: 3, banana: 3, elephant: 3 };
  for (const w of content.SYLLABLE_WORDS) {
    assert.ok(TRUTH[w.word] !== undefined, "unexpected word " + w.word + " — add its true syllable count");
    assert.equal(w.parts, TRUTH[w.word], w.word + " has " + TRUTH[w.word] + " syllables");
    assert.ok(w.parts >= 1 && w.parts <= 4);
  }
});
test("W10 fixable scenes: >=3 distinct parts, and each key really changes the drawing", () => {
  for (const scene of content.FIXABLE_SCENES) {
    assert.ok(scene.parts.length >= 3, scene.name + " needs >=3 parts (1 correct + 2 present distractors)");
    assert.equal(new Set(scene.parts.map((p) => p.key)).size, scene.parts.length, "part keys distinct");
    for (const p of scene.parts) {
      assert.ok(p.emoji && p.label);
      const withPart = JoshArt.fixable(scene.name, null);
      const without = JoshArt.fixable(scene.name, p.key);
      assert.ok(without.length < withPart.length, scene.name + " part '" + p.key + "' must exist in the drawing so removing it changes the SVG");
    }
  }
});
function zoneGeom(name, box, zones) {
  const r = box.dot / 2;
  const cs = zones.map((z) => ({ x: (z.x / 100) * box.w, y: (z.y / 100) * box.h, t: z.shape || z.peek || "z" }));
  for (const c of cs) {
    assert.ok(c.x - r >= -0.01 && c.x + r <= box.w + 0.01, name + " " + c.t + " x within box");
    assert.ok(c.y - r >= -0.01 && c.y + r <= box.h + 0.01, name + " " + c.t + " y within box");
  }
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], c = cs[j], dx = Math.abs(a.x - c.x), dy = Math.abs(a.y - c.y);
    const oX = dx < box.dot, oY = dy < box.dot;
    assert.ok(!(oX && oY), name + " zones overlap");
    if (oX) assert.ok(dy - box.dot >= box.minGap, name + " vertical gap < minGap");
    if (oY) assert.ok(dx - box.dot >= box.minGap, name + " horizontal gap < minGap");
  }
}
test("W10 shape-spy scene: zone geometry clean; each shape appears >=2x, >=3 kinds", () => {
  const s = content.SPY_SCENE;
  zoneGeom("shape-spy", s.box, s.zones);
  const byShape = {};
  s.zones.forEach((z) => { byShape[z.shape] = (byShape[z.shape] || 0) + 1; });
  assert.ok(Object.keys(byShape).length >= 3, ">=3 shape kinds");
  for (const [sh, n] of Object.entries(byShape)) assert.ok(n >= 2, sh + " appears >=2x");
});
test("W10 hide-seek scene: >=6 spots, zone geometry clean, each has a peek clue", () => {
  const s = content.HIDE_SCENE;
  assert.ok(s.spots.length >= 6);
  zoneGeom("hide-seek", s.box, s.spots);
  for (const sp of s.spots) assert.ok(sp.peek, "every spot has a peek clue");
});
test("W10 dig pool: >=3 finds, all DISTINCT silhouettes (curtain-peek discipline)", () => {
  assert.ok(content.DIG_POOL.length >= 3);
  assert.equal(new Set(content.DIG_POOL.map((d) => d.silhouette)).size, content.DIG_POOL.length, "silhouettes distinct");
  for (const d of content.DIG_POOL) assert.ok(d.emoji && d.name && d.silhouette);
});

// ===== Deep-audit truth pins (each verified defect stays fixed forever) =====

const LOGIC = require("../scripts/logic.js");

test("AUDIT Opposites: the big pair bans the small-looking snail, and makePairPick honors avoid", () => {
  const big = content.OPPOSITE_PAIRS.find((p) => p.a === "big");
  assert.ok((big.avoid || []).includes("🐌"), "big must list 🐌 in avoid — a snail is a defensible 'small'");
  const items = content.OPPOSITE_PAIRS.map((p) => ({ q: p.ae, a: p.be, word: p.a, avoid: p.avoid }));
  const rng = LOGIC.mulberry32 ? LOGIC.mulberry32(7) : Math.random;
  for (let i = 0; i < 800; i++) {
    const r = LOGIC.makePairPick(items, rng);
    for (const c of r.choices) {
      if (!c.correct) assert.ok(!(r.item.avoid || []).includes(c.a), `avoided answer ${c.a} offered as a distractor for ${r.item.word}`);
    }
  }
});

test("AUDIT What Made This?: rain is also-valid for the sunflower and never its distractor", () => {
  const sun = content.WEATHER_CLUES.find((w) => w.q === "🌻");
  assert.ok((sun.avoid || []).includes("🌧️"), "the sunflower must list 🌧️ in avoid — rain also makes flowers grow");
  const rng = LOGIC.mulberry32 ? LOGIC.mulberry32(11) : Math.random;
  for (let i = 0; i < 600; i++) {
    const r = LOGIC.makePairPick(content.WEATHER_CLUES, rng);
    if (r.item.q === "🌻") for (const c of r.choices) if (!c.correct) assert.notEqual(c.a, "🌧️", "🌧️ offered as a wrong cause for the sunflower");
  }
});

test("AUDIT Duck Pond: every actor has singular forms and no story can say 'one ducks swim'", () => {
  for (const a of content.STORY_ACTORS) {
    assert.ok(a.one && a.verbOne, `${a.name} needs one/verbOne singular forms`);
  }
  // mirror the game's sentence builder across every actor and both singular branches
  const numberWord = (n) => ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight"][n] || String(n);
  for (const actor of content.STORY_ACTORS) {
    for (const [a, b] of [[1, 3], [3, 1], [1, 1], [2, 2]]) {
      const aPart = a === 1 ? "one " + (actor.one || actor.name) + " " + (actor.verbOne || actor.verb) : numberWord(a) + " " + actor.name + " " + actor.verb;
      const bPart = b === 1 ? "Then one more comes!" : "Then " + numberWord(b) + " more come!";
      const sentence = aPart + " in the pond. " + bPart;
      assert.ok(!new RegExp("one " + actor.name + " ").test(sentence) || actor.one === actor.name, `ungrammatical: "${sentence}"`);
      assert.ok(!sentence.includes("one more come!"), `ungrammatical: "${sentence}"`);
    }
  }
});

test("AUDIT Little Detective: clue cards are kind×color unique and every color is emoji-TRUE on Apple", () => {
  const seen = new Set();
  for (const c of content.CLUE_CARDS) {
    const key = c.kind + "|" + c.color;
    assert.ok(!seen.has(key), `duplicate clue combo ${key}`);
    seen.add(key);
  }
  // Apple renders 🚜 with a RED body — it can never be the "green vehicle" card.
  assert.ok(!content.CLUE_CARDS.some((c) => c.emoji === "🚜"), "🚜 is red on Apple emoji — banned from color clues");
  const yellowVehicle = content.CLUE_CARDS.find((c) => c.kind === "vehicle" && c.color === "yellow");
  assert.ok(yellowVehicle && yellowVehicle.emoji === "🚕", "the yellow vehicle is 🚕 (yellow on every vendor)");
});

test("AUDIT I Spy sky: airborne emoji from other categories are excluded fillers (never 'wrong')", () => {
  const sky = content.FIND_CATEGORIES.find((c) => c.id === "sky");
  const airborne = [];
  for (const c of content.FIND_CATEGORIES) {
    if (c.id === "sky") continue;
    for (const e of c.items) if (["✈️", "🚁", "🚀", "🛸", "🎈", "🪁", "🦅", "🐦"].includes(e)) airborne.push(e);
  }
  for (const e of airborne) assert.ok((sky.excludeFillers || []).includes(e), `${e} flies — it must be in sky.excludeFillers`);
  const rng = LOGIC.mulberry32 ? LOGIC.mulberry32(3) : Math.random;
  for (let i = 0; i < 500; i++) {
    const h = LOGIC.makeCategoryHunt(content.FIND_CATEGORIES, 9, rng);
    if (h.catId === "sky") for (const cell of h.cells) if (!cell.correct) assert.ok(!(sky.excludeFillers || []).includes(cell.emoji), `excluded filler ${cell.emoji} appeared in a sky hunt`);
    const k = LOGIC.makeCategoryCount(content.FIND_CATEGORIES, rng);
    if (k.cat.id === "sky") for (const cell of k.cells) if (!cell.member) assert.ok(!(sky.excludeFillers || []).includes(cell.e), `excluded filler ${cell.e} appeared in a sky count`);
  }
});

test("AUDIT Who Uses This?: every tool's spoken name matches its picture", () => {
  const TRUTH = { "🧯": "extinguisher", "🩺": "stethoscope", "🚜": "tractor", "🍳": "pan", "🎨": "palette", "📚": "book" };
  for (const t of content.HELPER_TOOLS) {
    const want = TRUTH[t.tool];
    if (want) assert.ok(t.toolName.includes(want), `${t.tool} is spoken as "${t.toolName}" — must name the real thing (${want})`);
  }
});

// Spoken phrases are content too: a voice reads them exactly as built. Dress Me
// said "a mittens — perfect for snowing!" (the generic a/an rule cannot know
// mittens is plural) and This Goes With That said "rabbit eats carrot. monkey
// eats what?" (no articles, a lowercase sentence on the caption). Each picture
// now carries the phrase it is SPOKEN as, restated here.
test("spoken phrases: every gear and analogy picture is said with the right article", () => {
  const GEAR = { umbrella: ["an umbrella", "the rain"], cap: ["a cap", "the sun"], mittens: ["mittens", "the snow"] };
  for (const w of content.WEATHERS) {
    assert.deepEqual([w.gearSay, w.for], GEAR[w.gearName], `${w.gearName}: said as "${w.gearSay}", perfect for "${w.for}"`);
  }
  const SAY = { rabbit: "a rabbit", carrot: "a carrot", monkey: "a monkey", banana: "a banana", fish: "a fish", "the water": "the water",
    bird: "a bird", "a tree": "a tree", acorn: "an acorn", tree: "a tree", egg: "an egg", chick: "a chick", rain: "rain",
    umbrella: "an umbrella", sun: "the sun", sunglasses: "sunglasses" };
  let n = 0;
  for (const s of content.ANALOGY_SETS) for (const t of [s.a, s.b, s.c, s.d]) {
    assert.equal(t.say, SAY[t.word], `${t.word} must be said as "${SAY[t.word]}" (got "${t.say}")`);
    n++;
  }
  assert.ok(n >= 16, "fixture: the analogy sets were read");
  // Tidy Up said "The book goes in the Bookshelf!" — the bin's LABEL read
  // mid-sentence. Each bin says where a thing goes.
  const PUT = { box: "in the toy box", shelf: "on the bookshelf", art: "in the art cup", laundry: "in the laundry basket" };
  let bins = 0;
  for (const set of content.TIDY_SETS) for (const b of set.bins) { assert.equal(b.put, PUT[b.home], `the ${b.home} bin is said as "${PUT[b.home]}"`); bins++; }
  assert.ok(bins >= 8, "fixture: the tidy bins were read");
});

// ===== 🗺️ World + Story Dice + Hunt at Home (owner's picks, 2026-11) =====

test("🗺️ Washington Wonders: every Washington thing is really Washington, every far thing really is not", () => {
  // Restated truth (a teaching tool): the state's own things, and things that
  // are found far away (wild animals that do not live wild in Washington, and
  // landmarks in other places).
  const WA = { "🏔️": "Mount Rainier", "🍎": "apples", "🐟": "salmon", "⛴️": "the ferry", "🌲": "evergreen trees", "🐋": "whales", "🌧️": "rain" };
  const FAR = { "🐪": "a camel", "🦘": "a kangaroo", "🐊": "a crocodile", "🗽": "the Statue of Liberty", "🐼": "a panda" };
  const W = content.WA_WONDERS;
  assert.deepEqual(Object.fromEntries(W.wa.map((i) => [i.e, i.name])), WA);
  assert.deepEqual(Object.fromEntries(W.far.map((i) => [i.e, i.name])), FAR);
  for (const i of W.wa) assert.ok(/Washington/.test(i.fact) && /!$/.test(i.fact), `${i.name}'s fact names Washington and is a sentence`);
});

test("🗺️ Washington Animals: every Washington animal lives wild in the state, no far animal does", () => {
  const WA = { "🦅": "a bald eagle", "🐻": "a black bear", "🦦": "a sea otter", "🦌": "a deer", "🐙": "an octopus", "🦭": "a seal", "🦫": "a beaver", "🦉": "an owl" };
  const FAR = { "🐪": "a camel", "🦘": "a kangaroo", "🐼": "a panda", "🦒": "a giraffe", "🐧": "a penguin", "🦓": "a zebra", "🐨": "a koala", "🦛": "a hippo" };
  const W = content.WA_ANIMALS;
  assert.deepEqual(Object.fromEntries(W.wa.map((i) => [i.e, i.name])), WA);
  assert.deepEqual(Object.fromEntries(W.far.map((i) => [i.e, i.name])), FAR);
  for (const i of W.wa) assert.ok(/Washington/.test(i.fact) && /!$/.test(i.fact), `${i.name}'s fact names Washington and is a sentence`);
  // "a"/"an" by sound, since the wrong tap says the name aloud
  for (const i of W.wa.concat(W.far)) assert.equal(i.name.split(" ")[0], /^[aeiou]/.test(i.name.split(" ")[1]) ? "an" : "a", i.name);
});

// A map place's TRUE spot is its latitude and longitude (`at`): x grows east,
// y grows south, so "west of" is x < x and "north of" is y < y. The pin a
// child taps may sit beside its spot (tools/map-gen.js draws a line to it);
// where the pins go is checked below, from the generated scripts/map-shapes.js.
const geo = (scene) => Object.fromEntries(scene.zones.map((z) => [z.id, Object.assign({}, z, { x: z.at[0], y: -z.at[1] })]));
const MAPSHAPES = require("../scripts/map-shapes.js");

test("🗺️ Ocean Map: the five oceans, each on its real side", () => {
  const o = geo(content.OCEAN_MAP);
  assert.deepEqual(Object.keys(o).sort(), ["arctic", "atlantic", "indian", "pacific", "southern"], "the five oceans");
  assert.ok(o.pacific.x < o.atlantic.x && o.atlantic.x < o.indian.x, "the Pacific west of the Americas, the Atlantic, then the Indian east of Africa");
  for (const k of ["pacific", "atlantic", "indian", "southern"]) assert.ok(o.arctic.y < o[k].y, `the Arctic is at the top (above ${k})`);
  for (const k of ["pacific", "atlantic", "indian", "arctic"]) assert.ok(o.southern.y > o[k].y, `the Southern Ocean is at the bottom (below ${k})`);
});

test("🗺️ China Trip: every China thing with its Chinese word; every far thing is not from China", () => {
  const CHINA = { "🐼": "熊猫", "🥟": "饺子", "🏮": "灯笼", "🥢": "筷子", "🧧": "红包", "🐉": "龙" };
  const FAR = ["🦘", "🗽", "🦙", "🐧", "🌮"];
  const T = content.CHINA_TRIP;
  assert.deepEqual(Object.fromEntries(T.china.map((i) => [i.e, i.zh])), CHINA);
  assert.deepEqual(T.far.map((i) => i.e), FAR);
  for (const i of T.china) assert.ok(/China|Chinese/.test(i.fact), `${i.name}'s fact names China`);
});

test("🗺️ countries: each flag is its own country's, and a thing's `avoid` names every place it is also true", () => {
  const FLAG = { usa: "🇺🇸", china: "🇨🇳", india: "🇮🇳", russia: "🇷🇺", canada: "🇨🇦", japan: "🇯🇵", mexico: "🇲🇽", australia: "🇦🇺", uk: "🇬🇧", kenya: "🇰🇪", brazil: "🇧🇷" };
  const THING = { usa: "🗽", china: "🐼", india: "🐅", russia: "🪆", canada: "🍁", japan: "🗻", mexico: "🌮", australia: "🦘", uk: "💂", kenya: "🦒", brazil: "🦥" };
  // also true elsewhere among these eleven, so never offered against it either
  // way: wild tigers in China and Russia; maples wild in the USA, Japan, China,
  // the UK, Russia (Norway maple), India (the Himalayas) and Mexico (its
  // mountain sugar maple); tacos all over the USA; sloths in the south of Mexico.
  const ALSO = { india: ["china", "russia"], canada: ["usa", "japan", "china", "uk", "russia", "india", "mexico"], mexico: ["usa"], brazil: ["mexico"] };
  const C = content.COUNTRIES;
  assert.deepEqual(Object.fromEntries(C.map((c) => [c.id, c.flag])), FLAG);
  assert.deepEqual(Object.fromEntries(C.map((c) => [c.id, c.thing])), THING);
  for (const c of C) assert.deepEqual((c.avoid || []).slice().sort(), (ALSO[c.id] || []).slice().sort(), `${c.id}'s avoid list`);
  assert.equal(new Set(C.map((c) => c.thing)).size, C.length, "every country has its own picture");
  // a wrong tap says "That's X" or "Those are X", so a plural thing says so
  for (const c of C) assert.equal(!!c.plural, /s$/.test(c.thingName) && !/ss$/.test(c.thingName), `${c.thingName}: plural flag`);
});

test("🗺️ the two maps: places sit on their real sides, and the tap zones are ≥78px apart at the map's size AND squeezed to a 280px phone", () => {
  const wa = geo(content.WA_MAP);
  assert.ok(wa.ocean.x < wa.seattle.x && wa.seattle.x < wa.apples.x, "Washington: the ocean west, Seattle in between, the apples east");
  assert.ok(wa.rainier.y > wa.seattle.y, "Mount Rainier is south of Seattle");
  assert.ok(wa.rainier.x >= wa.seattle.x, "…and not west of it");
  const w = geo(content.WORLD_MAP);
  assert.equal(content.WORLD_MAP.zones.length, 7, "seven continents");
  assert.ok(w.na.x < w.eu.x && w.eu.x < w.as.x, "the Americas west, Europe, then Asia east");
  assert.ok(w.sa.y > w.na.y && Math.abs(w.sa.x - w.na.x) <= 50, "South America below North America");
  assert.ok(w.af.y > w.eu.y && Math.abs(w.af.x - w.eu.x) <= 10, "Africa below Europe");
  assert.ok(w.au.y > w.as.y && w.au.x >= w.as.x - 5, "Australia south-east, below Asia");
  for (const z of Object.values(w)) if (z.id !== "an") assert.ok(w.an.y > z.y, `Antarctica is at the bottom (below ${z.name})`);
  // every map scene in content, not a list: a new map is checked the day it lands
  const MAPS = Object.keys(content).filter((k) => /_MAP$/.test(k) && content[k] && content[k].zones);
  assert.ok(MAPS.length >= 4, `fixture: the map scenes were found (${MAPS})`);
  for (const [nm, m] of MAPS.map((k) => [k, content[k]])) {
    // the pins as the game places them: from the generated map, one per place
    const shape = MAPSHAPES[nm];
    assert.ok(shape, `${nm}: tools/map-gen.js has drawn this map`);
    assert.deepEqual(Object.keys(shape.pins).sort(), m.zones.map((z) => z.id).sort(), `${nm}: one pin per place, and none for a place that is gone`);
    const pinned = m.zones.map((z) => Object.assign({}, z, { x: shape.pins[z.id][0], y: shape.pins[z.id][1] }));
    zoneGeom(nm, m.box, pinned);
    zoneGeom(nm + "@280", Object.assign({}, m.box, { w: 280 }), pinned);
    for (const z of m.zones) assert.ok(Array.isArray(z.at) && z.at.length === 2, `${nm}: ${z.id} has its true spot (lon, lat)`);
    for (const z of m.zones) assert.ok(z.e, `${nm}: every place wears a picture, so the game plays with the sound off`);
  }
});

test("🗺️ USA Map and China Map: every place sits on its real side", () => {
  const u = geo(content.USA_MAP);
  assert.deepEqual(Object.keys(u).sort(), ["ak", "ca", "fl", "hi", "ny", "tx", "wa"], "the seven places on the USA map");
  assert.ok(u.wa.x < u.tx.x && u.tx.x < u.fl.x, "Washington west, Texas in the middle, Florida east");
  assert.ok(u.ca.y > u.wa.y && Math.abs(u.ca.x - u.wa.x) <= 5, "California is south of Washington, on the same west coast");
  assert.ok(u.ny.x > u.tx.x && u.ny.y < u.tx.y && u.ny.y < u.fl.y, "New York is in the north-east");
  assert.ok(u.fl.y > u.ny.y && u.fl.x >= u.tx.x, "Florida is the south-east corner");
  // Alaska is truly north-west of the lower 48 and Hawaii far out in the
  // Pacific; the map shows both in their own corner below (the AlbersUsa way)
  assert.ok(u.ak.y < u.wa.y && u.ak.x < u.wa.x, "Alaska is north-west of Washington");
  assert.ok(u.hi.y > u.fl.y && u.hi.x < u.ca.x, "Hawaii is south-west, out in the Pacific");
  const sp = MAPSHAPES.USA_MAP.spots;
  for (const k of ["wa", "ny", "ca"]) assert.ok(sp.ak[1] > sp[k][1] && sp.hi[1] > sp[k][1], `on the map, Alaska and Hawaii sit below the lower 48 (${k})`);
  const PIC = { wa: "🌲", ny: "🗽", ca: "🌉", tx: "🤠", fl: "🐊", ak: "🐻‍❄️", hi: "🌋" };
  assert.deepEqual(Object.fromEntries(Object.values(u).map((z) => [z.id, z.e])), PIC);
  const c = geo(content.CHINA_MAP);
  assert.deepEqual(Object.keys(c).sort(), ["beijing", "everest", "pandas", "shanghai", "wall"], "the five places on the China map");
  assert.ok(c.wall.y < c.pandas.y && c.wall.y < c.shanghai.y, "the Great Wall runs across the north");
  assert.ok(c.beijing.x > c.wall.x && c.beijing.x > c.pandas.x, "Beijing is east, at the wall's east end");
  assert.ok(c.shanghai.y > c.beijing.y && Math.abs(c.shanghai.x - c.beijing.x) <= 10, "Shanghai is south of Beijing on the coast");
  assert.ok(c.pandas.x < c.shanghai.x, "the panda forests (Sichuan) are inland, west of Shanghai");
  assert.ok(c.everest.x < c.pandas.x && c.everest.y > c.wall.y, "Mount Everest is on the far south-west edge");
});

test("🗺️ Europe, South America and Australia up close: every place sits on its real side", () => {
  const e = geo(content.EUROPE_MAP);
  assert.deepEqual(Object.keys(e).sort(), ["france", "italy", "norway", "russia", "spain", "uk"], "six places in Europe");
  assert.ok(e.uk.x < e.france.x && e.uk.y < e.france.y, "the UK is north-west of France");
  assert.ok(e.spain.x < e.france.x && e.spain.y > e.france.y, "Spain is south-west of France");
  assert.ok(e.italy.x > e.france.x && e.italy.y > e.france.y, "Italy is south-east of France");
  assert.ok(e.norway.y < e.france.y && e.norway.y < e.uk.y, "Norway is in the north");
  for (const k of ["uk", "france", "spain", "italy", "norway"]) assert.ok(e.russia.x > e[k].x, `Russia is east of ${k}`);
  const a = geo(content.SOUTH_AMERICA_MAP);
  assert.deepEqual(Object.keys(a).sort(), ["amazon", "argentina", "colombia", "peru"], "four places in South America");
  for (const k of ["amazon", "argentina", "peru"]) assert.ok(a.colombia.y < a[k].y, `Colombia is at the top (above ${k})`);
  for (const k of ["amazon", "colombia", "peru"]) assert.ok(a.argentina.y > a[k].y, `Argentina is at the bottom (below ${k})`);
  assert.ok(a.peru.x < a.amazon.x, "Peru is on the west coast, the Amazon east of it");
  const u = geo(content.AUSTRALIA_MAP);
  assert.deepEqual(Object.keys(u).sort(), ["perth", "reef", "sydney", "uluru"], "four places in Australia");
  assert.ok(u.perth.x < u.uluru.x && u.uluru.x < u.sydney.x, "Perth west, Uluru in the middle, Sydney east");
  assert.ok(u.reef.x > u.uluru.x && u.reef.y < u.uluru.y, "the reef is north-east");
  assert.ok(u.sydney.y > u.reef.y, "Sydney is south of the reef");
});

test("🗺️ Asia and Africa up close: every place sits on its real side", () => {
  const a = geo(content.ASIA_MAP);
  assert.deepEqual(Object.keys(a).sort(), ["arabia", "china", "india", "japan", "russia"], "five places in Asia");
  for (const k of ["china", "india", "japan", "arabia"]) assert.ok(a.russia.y < a[k].y, `Russia is at the top (above ${k})`);
  assert.ok(a.india.y > a.china.y && a.india.x < a.china.x, "India is south-west of China");
  for (const k of ["china", "india", "arabia", "russia"]) assert.ok(a.japan.x > a[k].x, `Japan is in the far east (east of ${k})`);
  for (const k of ["china", "india", "japan", "russia"]) assert.ok(a.arabia.x < a[k].x, `Saudi Arabia is in the west (west of ${k})`);
  const f = geo(content.AFRICA_MAP);
  assert.deepEqual(Object.keys(f).sort(), ["egypt", "kenya", "madagascar", "sahara", "southafrica"], "five places in Africa");
  assert.ok(f.egypt.x > f.sahara.x && f.egypt.y <= f.kenya.y, "Egypt is north-east, the Sahara west of it");
  for (const k of ["egypt", "sahara", "kenya", "madagascar"]) assert.ok(f.southafrica.y > f[k].y, `South Africa is at the bottom (below ${k})`);
  assert.ok(f.kenya.x > f.sahara.x && f.kenya.y > f.egypt.y, "Kenya is in the east, south of Egypt");
  assert.ok(f.madagascar.x > f.southafrica.x && f.madagascar.x > f.kenya.x, "Madagascar is the island off the east coast");
});

test("🗺️ North America and India up close: every place sits on its real side", () => {
  const n = geo(content.NORTH_AMERICA_MAP);
  assert.deepEqual(Object.keys(n).sort(), ["canada", "cuba", "greenland", "mexico", "usa"], "five places in North America");
  assert.ok(n.canada.y < n.usa.y && n.usa.y < n.mexico.y, "Canada, then the United States, then Mexico, top to bottom");
  for (const k of ["canada", "usa", "mexico", "cuba"]) assert.ok(n.greenland.y < n[k].y && n.greenland.x > n[k].x, `Greenland is up in the north-east (beyond ${k})`);
  assert.ok(n.cuba.x > n.mexico.x && n.cuba.y > n.usa.y, "Cuba is east of Mexico and south of the United States");
  const i = geo(content.INDIA_MAP);
  assert.deepEqual(Object.keys(i).sort(), ["delhi", "desert", "kerala", "mountains", "mumbai"], "five places in India");
  for (const k of ["delhi", "desert", "kerala", "mumbai"]) assert.ok(i.mountains.y < i[k].y, `the Himalayas are at the top (above ${k})`);
  for (const k of ["delhi", "desert", "mountains", "mumbai"]) assert.ok(i.kerala.y > i[k].y, `Kerala is the southernmost of the five (below ${k})`);
  assert.ok(i.desert.x < i.delhi.x && i.mumbai.x < i.kerala.x, "the desert and Mumbai are on the west side");
  assert.ok(i.mumbai.y > i.delhi.y && i.mumbai.y < i.kerala.y, "Mumbai is between Delhi and Kerala");
});

test("🗺️ Animal Safari: each animal's home, and EVERY other continent it lives wild on", () => {
  // Restated: the Animal Homes lesson — no animal that also lives wild on
  // another continent (a lion lives wild in India, a sloth in Central
  // America), so a right tap is never also a wrong one.
  const HOME = { "🦬": "na", "🦙": "sa", "🦔": "eu", "🦒": "af", "🦓": "af", "🦛": "af", "🐼": "as", "🐅": "as", "🦘": "au", "🐨": "au", "🐧": "an" };
  const A = content.ANIMAL_SAFARI;
  assert.deepEqual(Object.fromEntries(A.map((a) => [a.e, a.at])), HOME);
  const ids = new Set(content.WORLD_MAP.zones.map((z) => z.id));
  for (const a of A) {
    assert.ok(ids.has(a.at), `${a.name} lives on a continent the map has (${a.at})`);
    assert.match(a.name, /^the [a-z]+$/, `"${a.name}" reads in "Where does ___ live?"`);
  }
  // Restated: where else each one REALLY lives wild. A tap on one of these is
  // a right answer, so it may never be missing (penguins on the coasts of
  // South America, Africa and Australia; hedgehogs across Africa and Asia; the
  // European bison). Every other animal here lives wild on its home alone.
  const ALSO = { "🦬": ["eu"], "🦔": ["af", "as"], "🐧": ["af", "au", "sa"] };
  assert.deepEqual(Object.fromEntries(A.filter((a) => a.also).map((a) => [a.e, a.also.slice().sort()])), ALSO);
  for (const a of A) if (a.also) {
    for (const z of a.also) assert.ok(ids.has(z) && z !== a.at, `${a.name}: "${z}" is another continent on the map`);
  }
  for (const banned of ["🦁", "🦥", "🐪", "🦜", "🐘"]) assert.ok(!A.some((a) => a.e === banned), `${banned} lives wild on more than one continent`);
  // every continent is asked about (the pins carry no pictures, so none gives it away)
  assert.ok(new Set(A.map((a) => a.at)).size === 7, "every continent is somebody's home");
});

test("🗺️ every Chinese name in the World games is the real one", () => {
  // Restated with pinyin (a teaching tool for a child with a Chinese family):
  // these are said aloud in a zh-CN voice after the English.
  const ZH = {
    // Washington Map
    "the ocean": ["大海", "dàhǎi"], "Seattle": ["西雅图", "Xīyǎtú"], "Mount Rainier": ["雷尼尔山", "Léiní'ěr Shān"], "the apple orchards": ["苹果园", "píngguǒ yuán"],
    // the continents
    "North America": ["北美洲", "Běi Měizhōu"], "Europe": ["欧洲", "Ōuzhōu"], "Asia": ["亚洲", "Yàzhōu"], "South America": ["南美洲", "Nán Měizhōu"],
    "Africa": ["非洲", "Fēizhōu"], "Australia": ["澳洲", "Àozhōu"], "Antarctica": ["南极洲", "Nánjízhōu"],
    // the USA
    "Washington": ["华盛顿州", "Huáshèngdùn Zhōu"], "New York": ["纽约", "Niǔyuē"], "California": ["加利福尼亚", "Jiālìfúníyà"], "Texas": ["得克萨斯", "Dékèsàsī"],
    "Florida": ["佛罗里达", "Fóluólǐdá"], "Alaska": ["阿拉斯加", "Ālāsījiā"], "Hawaii": ["夏威夷", "Xiàwēiyí"],
    // China
    "the Great Wall": ["长城", "Chángchéng"], "Beijing": ["北京", "Běijīng"], "Shanghai": ["上海", "Shànghǎi"], "the panda forest": ["熊猫森林", "xióngmāo sēnlín"],
    "Mount Everest": ["珠穆朗玛峰", "Zhūmùlǎngmǎ Fēng"],
    // the oceans
    "the Arctic Ocean": ["北冰洋", "Běibīng Yáng"], "the Pacific Ocean": ["太平洋", "Tàipíng Yáng"], "the Atlantic Ocean": ["大西洋", "Dàxī Yáng"],
    "the Indian Ocean": ["印度洋", "Yìndù Yáng"], "the Southern Ocean": ["南大洋", "Nán Dàyáng"],
    // Europe, South America and Australia up close
    "France": ["法国", "Fǎguó"], "Spain": ["西班牙", "Xībānyá"], "Italy": ["意大利", "Yìdàlì"], "Norway": ["挪威", "Nuówēi"],
    "Colombia": ["哥伦比亚", "Gēlúnbǐyà"], "the Amazon rainforest": ["亚马孙雨林", "Yàmǎsūn yǔlín"], "Peru": ["秘鲁", "Bìlǔ"], "Argentina": ["阿根廷", "Āgēntíng"],
    "Saudi Arabia": ["沙特阿拉伯", "Shātè Ālābó"], "Egypt": ["埃及", "Āijí"], "the Sahara Desert": ["撒哈拉沙漠", "Sāhālā shāmò"],
    "Madagascar": ["马达加斯加", "Mǎdájiāsījiā"], "South Africa": ["南非", "Nánfēi"],
    "the United States": ["美国", "Měiguó"], "Greenland": ["格陵兰", "Gélínglán"], "Cuba": ["古巴", "Gǔbā"],
    "the Himalaya Mountains": ["喜马拉雅山", "Xǐmǎlāyǎ Shān"], "Delhi": ["德里", "Délǐ"], "the Thar Desert": ["塔尔沙漠", "Tǎ'ěr shāmò"],
    "Mumbai": ["孟买", "Mèngmǎi"], "Kerala": ["喀拉拉", "Kālālā"],
    "Perth": ["珀斯", "Pòsī"], "Uluru": ["乌鲁鲁", "Wūlǔlǔ"], "the Great Barrier Reef": ["大堡礁", "Dàbǎojiāo"], "Sydney": ["悉尼", "Xīní"],
    // the countries
    "the USA": ["美国", "Měiguó"], "China": ["中国", "Zhōngguó"], "India": ["印度", "Yìndù"], "Russia": ["俄罗斯", "Éluósī"], "Canada": ["加拿大", "Jiānádà"],
    "Japan": ["日本", "Rìběn"], "Mexico": ["墨西哥", "Mòxīgē"], "the UK": ["英国", "Yīngguó"], "Kenya": ["肯尼亚", "Kěnníyà"], "Brazil": ["巴西", "Bāxī"],
  };
  const COUNTRY_AU = ["澳大利亚", "Àodàlìyà"];
  const seen = {};
  for (const k of Object.keys(content).filter((k) => /_MAP$/.test(k) && content[k].zones)) {
    for (const z of content[k].zones) {
      const n = z.say || z.name;
      assert.ok(z.zh, `${k}: ${n} has a Chinese name`);
      assert.ok(ZH[n], `${k}: no restated truth for ${n}`);
      assert.equal(z.zh, ZH[n][0], `${k}: ${n} is ${ZH[n][0]} (${ZH[n][1]}), not ${z.zh}`);
      seen[n] = 1;
    }
  }
  for (const c of content.COUNTRIES) {
    const want = c.id === "australia" ? COUNTRY_AU : ZH[c.name];
    assert.ok(want, `no restated truth for ${c.name}`);
    assert.equal(c.zh, want[0], `${c.name} is ${want[0]} (${want[1]}), not ${c.zh}`);
    seen[c.name] = 1;
  }
  for (const n of Object.keys(ZH)) assert.ok(seen[n], `the truth table names ${n}, which no World place or country carries`);
  for (const v of Object.values(ZH).concat([COUNTRY_AU])) assert.match(v[0], /^[\u4e00-\u9fff]{2,}$/, `${v[0]} is a whole word, never one bare character a voice could misread`);
});

test("🎲 Story Dice and 🏠 Treasure Hunt: every face is spoken as a phrase that fits its sentence", () => {
  const D = content.STORY_DICE;
  assert.ok(D.who.length >= 8 && D.where.length >= 6 && D.uhoh.length >= 6, "enough faces to vary the stories");
  const friends = content.FRIENDS.map((f) => f.name);
  for (const f of D.who) {
    if (f.friend) assert.ok(friends.includes(f.friend) && f.say === f.friend, `${f.friend} is a real friend and is said by name`);
    else assert.match(f.say, /^an? [a-z]+$/, `"${f.say}" reads in "Once upon a time, ___ was…"`);
  }
  for (const f of D.where) assert.match(f.say, /^(at|in|on|under) /, `"${f.say}" is a place phrase`);
  for (const f of D.uhoh) assert.match(f.say, /^Then .+!$/, `"${f.say}" is the uh-oh sentence`);
  const H = content.HOME_HUNT;
  assert.ok(H.length >= 10, "enough things to hunt");
  assert.equal(new Set(H.map((h) => h.e)).size, H.length, "every hunt has its own picture");
  for (const h of H) assert.match(h.say, /^(something|a|an) /, `"${h.say}" reads after "Find"`);
});
