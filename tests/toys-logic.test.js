// 🧸 The toys in Josh's games (PLAN_TOYS.md), without a browser: the pictures
// that ship are the ones the page asks for, each is the shape the page thinks
// it is, they are all stored for the car, and what a frame SHOWS agrees with
// what the game says. (toys.test.js plays them.)

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const T = require("../scripts/toys.js");
const C = require("../scripts/content.js");
const DIR = path.join(ROOT, "assets/toys");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/([^:"'])\/\/ .*$/gm, "$1");

// The size of a WebP, read from its own header.
function webp(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString("latin1", 0, 4) + b.toString("latin1", 8, 12), "RIFFWEBP", path.basename(file) + " is a WebP");
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), alpha: !!(b[20] & 16), bytes: b.length };
  if (kind === "VP8L") { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff), alpha: !!((v >> 28) & 1), bytes: b.length }; }
  return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, alpha: false, bytes: b.length };
}
function jpeg(file) {
  const b = fs.readFileSync(file);
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) { i += 1; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), bytes: b.length };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error("no size in " + file);
}

test("🧸 the pictures that ship are exactly the ones the page knows, and each sheet has the shape the page thinks it has", () => {
  const ids = Object.keys(T.SHEETS);
  assert.ok(ids.length >= 6 && T.PLACES.length >= 3, "fixture: there are toys and places");
  assert.deepEqual(fs.readdirSync(DIR).sort(), ids.map((i) => i + ".webp").concat(T.PLACES.concat(T.SPREADS).map((p) => p + ".jpg")).sort(), "nothing missing, nothing left over");
  // tiles that meet edge to edge fill their frames: the tools mark those True
  const SOLID = [...(read("tools/toy-art.py") + read("tools/town-art.py")).matchAll(/^@toy\(\d+, \d+, \d+, \d+, True\)\ndef t_(\w+)/gm)].map((m) => m[1]);
  assert.deepEqual(SOLID, ["sand", "cardback", "gntiles", "homeway", "prints", "landform", "orchard", "track"]);
  SOLID.push("td-road", ...ids.filter((i) => /^td-floor-/.test(i))); // the fort's floors and road (its own test, below, reads its tool)
  SOLID.push(...ids.filter((i) => /^gg-/.test(i))); // Gobble Hole's floors and materials (the same)
  SOLID.push(...ids.filter((i) => /^sg-/.test(i))); // Seek & Find's grounds (seek-logic.test.js reads their tool)
  let total = 0;
  for (const id of ids) {
    const s = T.SHEETS[id], f = webp(path.join(DIR, id + ".webp"));
    assert.deepEqual([f.w, f.h], [s.w * Math.min(s.cols, s.n), s.h * Math.ceil(s.n / s.cols)], id + ": " + s.n + " frames of " + s.w + "x" + s.h + ", " + s.cols + " to a row");
    if (!SOLID.includes(id)) assert.ok(f.alpha, id + " is see-through, so it can stand on any ground");
    assert.ok(f.bytes < 900e3, id + " is light (" + Math.round(f.bytes / 1000) + "KB)");
    assert.ok(f.w <= 4096 && f.h <= 4096 && f.w * f.h < 8.5e6, id + " is small enough for a phone to hold in one piece");
    total += f.bytes;
  }
  for (const p of T.PLACES) {
    const f = jpeg(path.join(DIR, p + ".jpg"));
    assert.ok(Math.abs(f.w / f.h - 402 / 874) < 0.006, p + " has his phone's own shape, so nothing is cropped off it");
    assert.ok(f.bytes < 260e3, p + " is light (" + Math.round(f.bytes / 1000) + "KB)");
    total += f.bytes;
  }
  // (14 since every game got a picture of its own on its shelf: 260 of them, 2.5MB)
  // (15 with the last flat shapes, and Word Cards' menu and bedroom)
  // (19 with the 460 things he taps on, in ten sheets and a small one)
  // (23 with everything on Word Cards' cards and everything Gobble can eat: seven
  //  more sheets. They come down once, behind the page, and are then his to keep.)
  // (28 with Seek & Find's: a sheet for each of its eighteen pictures, the people, the
  //  furniture and the album — and 2MB of drawn emoji gone from its scripts)
  // (30 with Fort Josh in 3D: 35 kinds of toy and their cousins, bosses, towers, ten floors, 1.5MB)
  // (32 with his little books: everybody in them, whole animals, ten places)
  for (const p of T.SPREADS) {
    const f = jpeg(path.join(DIR, p + ".jpg"));
    assert.deepEqual([f.w, f.h], [900, 900], p + " is square, like a page's picture");
    assert.ok(f.bytes < 160e3, p + " is light (" + Math.round(f.bytes / 1000) + "KB)");
    total += f.bytes;
  }
  // (37 with Gobble Hole's ground: fifty floors, and what paths, ponds and walls are made of)
  assert.ok(total < 37e6, "all of them together stay light (" + Math.round(total / 1e5) / 10 + "MB)");
});

test("🧸 the page's table and the tool that draws the sheets agree, frame for frame", () => {
  const py = read("tools/toy-art.py") + "\n" + read("tools/town-art.py") + "\n" + read("tools/cover-art.py") + "\n" + read("tools/fort-art.py").replace("@T.place", "@place"), seen = {};
  for (const m of py.matchAll(/^@toy\((\d+), (\d+), (\d+), (\d+)\)\ndef t_(\w+)/gm)) seen[m[5].replace(/_/g, "-")] = { w: +m[1], h: +m[2], n: +m[3], cols: +m[4] };
  // (a sheet that fills its frames to the edges is marked True)
  for (const m of py.matchAll(/^@toy\((\d+), (\d+), (\d+), (\d+), True\)\ndef t_(\w+)/gm)) seen[m[5].replace(/_/g, "-")] = { w: +m[1], h: +m[2], n: +m[3], cols: +m[4] };
  // the puppies are one drawing in three coats, the car one in two
  const pup = /\n    toy\((\d+), (\d+), (\d+), (\d+)\)\(f\)/.exec(py), coats = [...py.slice(py.indexOf("COATS = {"), py.indexOf("def _pup(")).matchAll(/^    "(\w+)":/gm)].map((m) => m[1]);
  assert.ok(pup && coats.length === 3, "the puppies' own line in the tool");
  for (const c of coats) seen["pup-" + c] = { w: +pup[1], h: +pup[2], n: +pup[3], cols: +pup[4] };
  const car = /\n    toy\((\d+), (\d+), (\d+), (\d+)\)\(f\)\n\n\nfor _k, _c in ([^\n]+)/.exec(py);
  assert.ok(car, "the cars' own line in the tool");
  for (const m of car[5].matchAll(/\("(\w+)", \("#/g)) seen["car-" + m[1]] = { w: +car[1], h: +car[2], n: +car[3], cols: +car[4] };
  // the buddies: one line each in the tool's own tables, three pictures (his friends, four)
  const bud = read("tools/buddy-art.py"), size = /^W, H = (\d+), (\d+)/m.exec(bud);
  const keys = (name) => [...new RegExp("^" + name + " = \\{([\\s\\S]*?)\\}", "m").exec(bud)[1].matchAll(/"(\w+)": [("]/g)].map((m) => m[1]);
  const add = (id, n) => { seen["bud-" + id] = { w: +size[1], h: +size[2], n, cols: n }; };
  assert.ok(/_reg\(_k, lambda up, v=_v: kid\(\*v, up\), 4\)/.test(bud), "a friend has a portrait, too");
  // the page asks for them by place: 0 hello, 1 hooray, 2 a friend's portrait, and the LAST is him thinking
  assert.ok(/how = \(False, True, HM\) if n == 3 else \(False, True, None, HM\)/.test(bud), "hello, hooray, (a portrait,) and thinking, last");
  for (const k of keys("FRIENDS")) add(k, 4);
  for (const k of keys("HEROES").concat(keys("PUPS"), keys("NUMS").map((n) => "num" + n), [...bud.matchAll(/^_reg\("(\w+)", \w+\)$/gm)].map((m) => m[1]))) add(k, 3); // (the star, 华丽's panda)
  for (const m of bud.matchAll(/^@A\.toy\((\d+), (\d+), (\d+), (\d+)\)\ndef t_(\w+)/gm)) seen[m[5]] = { w: +m[1], h: +m[2], n: +m[3], cols: +m[4] };
  // (the shelves' own pictures are put together by tools/tile-sheets.py; the next test is theirs)
  const drawn = Object.fromEntries(Object.entries(T.SHEETS).filter(([id]) => !/^(tl|sk|sg|td|gg)-/.test(id) && !T.THINGS[id] && id !== "th-small")); // …and so are the things he taps on, Seek & Find's (seek-logic.test.js) the fort's and Gobble Hole's ground (below)
  // Gobble's face and wardrobe: as many as he has faces and things to wear, in that order
  const gob = read("tools/gob-art.py"), gs = /^@A\.toy\((\d+), (\d+), len\(FIRST\) \+ len\(LIST\) \+ len\(LAST\), (\d+)\)\ndef t_gobble/m.exec(gob);
  require("../scripts/hole-data.js"); require("../scripts/hole-logic.js");
  const HR = require("../scripts/hole-render.js"), first = /^FIRST = \[(.+)\]$/m.exec(gob)[1].replace(/\([^()]*\)/g, "").split(",").length;
  assert.equal(first, HR.FACE.length, "the tool draws the faces the page names (" + HR.FACE.join(", ") + ")");
  assert.ok(/require\('\.\/scripts\/hole-render\.js'\)\)\.wardrobe\(\)/.test(gob), "…and asks the page itself what he wears");
  const kinds = [...new Set(HR.wardrobe().map((w) => w[0]))].sort();
  assert.deepEqual(/^WEAR = \{k: globals\(\)\[k\] for k in "(.+)"\.split\(\)\}$/m.exec(gob)[1].split(" ").sort(), kinds, "a model for every kind he wears");
  assert.equal(/^LAST = \[(.+)\]$/m.exec(gob)[1].split(",").length, HR.LOCALS.length, "…and who lives in a place (" + HR.LOCALS.join(", ") + ")");
  seen.gobble = { w: +gs[1], h: +gs[2], n: HR.FACE.length + HR.wardrobe().length + HR.LOCALS.length, cols: +gs[3] };
  // …and the ways through a place, in the page's own order: what lies down, then what stands
  const gw = /^@A\.toy\((\d+), (\d+), len\(LYING\) \+ len\(STANDING\), (\d+)\)\ndef t_gobways/m.exec(gob);
  const fns = (n) => new RegExp("^" + n + " = \\[(.+)\\]$", "m").exec(gob)[1].split(", ").map((x) => ({ cloudpad: "cloud", "lambda: button(0)": "button", "lambda: button(1)": "pressed" })[x] || x);
  assert.deepEqual(fns("LYING").concat(fns("STANDING")), HR.WAYS, "the ways through a place, in one order");
  assert.equal(HR.WAYS.indexOf("lift"), fns("LYING").length, "…and the page knows which of them stand up");
  seen.gobways = { w: +gw[1], h: +gw[2], n: HR.WAYS.length, cols: +gw[3] };
  // …and the scenes of How Do They Feel? and Kind Helpers
  const st = read("tools/story-art.py"), sm = /^@A\.toy\((\d+), (\d+), len\(STORIES\), (\d+)\)\ndef t_stories/m.exec(st);
  seen.stories = { w: +sm[1], h: +sm[2], n: /^STORIES = "([\w ]+)"/m.exec(st)[1].split(" ").length, cols: +sm[3] };
  // …and his little books: the people, what a page is set with, the whole animals
  const SS = require("../scripts/story-scenes.js"), ca = read("tools/cast-art.py"), sp = read("tools/seek-people.py");
  for (const [id, src, list, names] of [["cast", ca, "CAST", SS.CAST], ["props", ca, "PROPS", SS.PROPS], ["beasts", sp, "BEASTS", SS.BEASTS]]) {
    const m = new RegExp("^@A\\.toy\\((\\d+), (\\d+), len\\(" + list + "\\), (\\d+)\\)\\ndef t_" + id, "m").exec(src);
    seen[id] = { w: +m[1], h: +m[2], n: names.length, cols: +m[3] };
  }
  const poses = [...ca.slice(ca.indexOf("POSES = {"), ca.indexOf("CAST = [")).matchAll(/"(\w+)": "([\w ]+)"\.split\(\)/g)].flatMap((m) => m[2].split(" ").map((p) => m[1] + "-" + p));
  assert.deepEqual(poses.concat([.../^CAST = .* \+ \[(.*)\]$/m.exec(ca)[1].matchAll(/"([\w-]+)"/g)].map((m) => m[1])), SS.CAST, "the people and their poses, in the order they are drawn");
  assert.deepEqual(/^PROPS = "([\w ]+)"\.split\(\)$/m.exec(ca)[1].split(" "), SS.PROPS, "what a page is set with, in the order it is drawn");
  assert.deepEqual([...sp.slice(sp.indexOf("\nBEASTS = ["), sp.indexOf("def t_beasts")).matchAll(/\("(\w+)", /g)].map((m) => m[1]), SS.BEASTS, "the animals, in the order they are drawn");
  assert.deepEqual([...ca.matchAll(/^@place\ndef p_(\w+)/gm)].map((m) => m[1].replace("_", "-")), T.SPREADS, "the books' own places");
  // …and Grandma's moons, put together out of two others (its own numbers are checked with her other pictures)
  const mo = read("tools/moon-art.py"), ms = Number(/^COLS, CELL, SIZE = \d+, \d+, (\d+)/m.exec(mo)[1]), mn = /^EDGE = \[(.*)\]/m.exec(mo)[1].split(",").length;
  seen.moons = { w: ms, h: ms, n: mn, cols: mn };
  assert.deepEqual(seen, drawn, "the same toys, the same frames");
  assert.deepEqual([...py.matchAll(/^@place\ndef p_(\w+)/gm)].map((m) => m[1]).sort(), T.PLACES.slice().sort(), "the same places");
});

test("🧸 every toy and place is used by a game, every one a game asks for exists, and all are stored for the car", () => {
  const src = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => f.endsWith(".js") && f !== "toys.js").map((f) => strip(read("scripts/" + f))).join("\n");
  const asked = [...src.matchAll(/\b(?:toy|api\.pic|cover)\(\s*"([\w-]+)"/g)].map((m) => m[1]), places = [...src.matchAll(/\bplace(?:\(|:)\s*"([\w-]+)"/g)].map((m) => m[1]);
  assert.ok(asked.length >= 3 && places.length >= 3, "fixture: the games' own calls were found");
  // a shelf's room: every shelf of the menu has one, and no two share it (framework.js puts it there)
  const shelves = [...new Set([...read("scripts/main.js").matchAll(/"[\w-]+": "(\w+)",/g)].map((m) => m[1]).filter((c) => new RegExp('id: "' + c + '", icon:').test(read("scripts/main.js"))))];
  assert.deepEqual(Object.keys(T.ROOMS).sort(), shelves.concat("hl").sort(), "every shelf has its room");
  assert.equal(new Set(Object.values(T.ROOMS)).size, shelves.length + 1, "…and nobody else's");
  assert.ok(/T\.ROOMS\[def\.hl \? "hl" : def\.cat\]/.test(read("scripts/framework.js")), "the framework puts a game in it");
  places.push(...Object.values(T.ROOMS));
  places.push(...[...read("wordcards.html").matchAll(/JoshToys\.srcOf\("([\w-]+)"\)/g)].map((m) => m[1])); // his bedroom, behind a page of its own
  for (const id of asked) assert.ok(T.SHEETS[id], "a game asks for a toy that does not exist: " + id);
  for (const id of places) assert.ok(T.PLACES.includes(id), "a game asks for a place that does not exist: " + id);
  const css = strip(read("styles/main.css")); // the back of a memory card is worn by the stylesheet
  // …named by a file that really asks for pictures (Gobble Hole has a "cottage" of its own)
  const wear = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => f.endsWith(".js") && f !== "toys.js").map((f) => strip(read("scripts/" + f))).filter((t) => /JoshToys|api\.pic|\bcover\(|\bpic: "bud-/.test(t)).join("\n") +
    ["cast", "props", "beasts"].filter((id) => new RegExp('\\["' + id + '", ').test(read("scripts/story-ink.js"))).map((id) => '"' + id + '"').join("\n") + // …or by his little books
    [...strip(read("scripts/toys.js")).matchAll(/\btoy\("([\w-]+)"/g)].map((m) => m[0].slice(4)).join("\n"); // …or built there, for several games (a crate, a balloon with a letter)
  // …or named outright in what a game deals ("grow:3|🐟"): a real place on a real sheet, an
  // emoji we have a picture of behind it, and no picture drawn that nobody names
  const named = [...strip(read("scripts/content.js")).matchAll(/"([\w-]+):(\d+)\|([^"]+)"/g)].map((m) => [m[1], +m[2], m[3]]), places_ = {};
  for (const [id, k, e] of named) {
    assert.ok(T.SHEETS[id] && k < T.SHEETS[id].n, `${id}:${k} is not on any sheet`);
    assert.ok(/^\p{Extended_Pictographic}|^3/u.test(e), `${id}:${k} has an emoji to stand in (${e})`);
    (places_[id] = places_[id] || new Set()).add(k);
  }
  assert.deepEqual(Object.keys(places_).sort(), ["dens", "grow", "stories"], "fixture: the pictures named outright were found");
  for (const id in places_) assert.equal(places_[id].size, T.SHEETS[id].n, "every picture of " + id + " is shown by a game");
  for (const id of Object.keys(T.SHEETS).filter((s) => !/^(tl|sk|sg|td|gg)-/.test(s) && !T.THINGS[s] && s !== "th-small" && !places_[s])) assert.ok(new RegExp('"' + id + '(?:"|:" \\+ )').test(wear) || css.includes("url(\"../" + T.srcOf(id) + "?v=__BUILD__\")"), "no game uses the toy " + id);
  for (const id of T.PLACES) assert.ok(places.includes(id), "no game stands in the place " + id);
  const list = Object.keys(require("../scripts/pics.js")).filter((u) => /\/toys\//.test(u));
  assert.deepEqual(list.sort(), Object.keys(T.SHEETS).concat(T.PLACES, T.SPREADS).map((id) => T.srcOf(id)).sort(), "the phone stores every one");
});

test("🧸 every game has a picture of its own on its shelf: drawn in the page's own order, no two alike on a shelf, and each made of things that are there", () => {
  const tool = read("tools/tile-sheets.py"), shelves = {};
  for (const m of tool.matchAll(/^shelf\("([\w-]+)", """\n([\s\S]*?)\n"""\)/gm)) shelves[m[1]] = m[2].split("\n").map((l) => { const i = l.indexOf(" "); return [l.slice(0, i), l.slice(i + 1)]; });
  assert.deepEqual(Object.keys(shelves), Object.keys(T.TILES), "the same shelves");
  let n = 0;
  const big = Object.fromEntries([.../^SIZES = \{(.*)\}/m.exec(tool)[1].matchAll(/"([\w-]+)": (\d+)/g)].map((m) => [m[1], +m[2]]));
  for (const k in shelves) {
    assert.deepEqual(shelves[k].map((r) => r[0]), T.TILES[k], k + ": the tool draws them in the order the page asks for them");
    assert.equal(new Set(T.TILES[k]).size, T.TILES[k].length, k + ": each once");
    assert.equal(new Set(shelves[k].map((r) => r[1])).size, shelves[k].length, k + ": no two pictures are made of the same things");
    assert.deepEqual(T.SHEETS["tl-" + k], { w: big[k] || 200, h: big[k] || 200, n: T.TILES[k].length, cols: 6 }, k + "'s sheet");
    n += shelves[k].length;
  }
  // every piece of every picture is a real frame of a real sheet, or one of the tool's own small models
  const own = (f) => /^BITS = \(([\s\S]*?)\)\.split/m.exec(read("tools/" + f))[1].replace(/"/g, "").split(/\s+/).filter(Boolean);
  const bits = { bits: own("tile-art.py"), hbits: own("hole-art.py") }, used = new Set();
  let pieces = 0;
  for (const k in shelves) for (const [id, r] of shelves[k]) for (const t of r.split(" ")) {
    const p = /^([a-z][\w-]*)\.([\w-]+?)(?:\*\w)?@/.exec(t);
    if (!p || p[1] === "o") continue; // (o.r is a round counter, not a sheet)
    pieces++;
    if (bits[p[1]]) {
      const hit = bits[p[1]].filter((b) => p[2].startsWith(b)).sort((a, b) => b.length - a.length)[0];
      assert.ok(hit, id + ": no such model: " + p[2]);
      used.add(p[1] + "." + hit);
      continue;
    }
    const s = T.SHEETS[p[1]];
    assert.ok(s && parseInt(p[2], 10) < s.n, id + ": no such frame: " + t);
  }
  assert.deepEqual(bits.hbits.filter((b) => !used.has("hbits." + b)), [], "every model made for Gobble Hole's doors is on one");
  assert.ok(n >= 350 && pieces > 600, "fixture: the recipes were read (" + n + " pictures, " + pieces + " pieces)");
  // the shelf he finds a game on is the shelf its picture is on (main.js, and 华丽's own list)
  const cat = /const CATEGORY_OF = \{([\s\S]*?)\n  \};/.exec(read("scripts/main.js"))[1], of = {};
  for (const m of cat.matchAll(/"([\w-]+)": "(\w+)"/g)) (of[m[2]] = of[m[2]] || []).push(m[1]);
  for (const k in of) assert.deepEqual(of[k].slice().sort(), T.TILES[k].slice().sort(), k + ": a picture for every game on it, and nothing left over");
  const hl = [...(read("scripts/games-hl-a.js") + read("scripts/games-hl-b.js")).matchAll(/\bid: "(hl-[\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(hl)].sort(), T.TILES.huali.slice().sort(), "华丽's games too");
  // Gobble Hole: a bigger one for each land, and a sheet a land for its places; Seek & Find: one a picture
  const H = require("../scripts/hole-data.js"), S = require("../scripts/seek-data.js");
  assert.deepEqual(T.TILES.lands, H.LANDS.map((l) => "gl-" + l.id));
  for (const l of H.LANDS) assert.deepEqual(T.TILES["hole-" + l.id], l.places.map((q) => "g-" + q), l.id + ": a door's picture for each of its places, in their order");
  assert.deepEqual(Object.keys(T.TILES).filter((k) => /^hole-/.test(k)), H.LANDS.map((l) => "hole-" + l.id));
  assert.deepEqual(T.TILES.seek, S.PLACES.map((q) => "s-" + q.id));
  const all = Object.keys(shelves).filter((k) => /^hole-|^lands$/.test(k)).flatMap((k) => shelves[k].map((r) => r[1]));
  assert.equal(new Set(all).size, all.length, "no two doors in all of Gobble Hole look the same");
});

test("🧸 the buddies are the friends, heroes and pups he knows: each picture is made from the same skin, hair, shirt, coat and hat as the drawing", () => {
  const bud = read("tools/buddy-art.py");
  const table = (name) => {
    const body = new RegExp("^" + name + " = \\{([^\\n]*\\n[\\s\\S]*?)\\n?\\}", "m").exec(bud)[1].replace(/#[^"\n]*$/gm, "").replace(/\bNone\b/g, "null").replace(/\(/g, "[").replace(/\)/g, "]");
    return JSON.parse("{" + body.trim().replace(/,\s*$/, "") + "}");
  };
  const F = table("FRIENDS"), P = table("PUPS");
  assert.equal(C.FRIENDS.length, Object.keys(F).length);
  for (const f of C.FRIENDS) {
    assert.equal(f.art.pic, "bud-" + f.name.toLowerCase());
    assert.deepEqual(F[f.name.toLowerCase()], [f.art.skin, f.art.hair, f.art.style, f.art.shirt], f.name + " looks like " + f.name);
  }
  const heroes = JSON.parse(/^HEROES = (\{.*\})/m.exec(bud)[1]);
  assert.deepEqual(C.HEROES.map((h) => [h.pic, h.color]), Object.entries(heroes).map(([k, c]) => ["bud-" + k, c]));
  const pups = C.PUPS.filter((p) => p.pic);
  assert.equal(pups.length, Object.keys(P).length);
  for (const p of pups) assert.deepEqual(P[p.pic.slice(4)], [p.art.coat, p.art.ears, p.art.patch || null, p.art.cap || null, p.collar], p.name);
});

test("🧸 what a frame shows is what the game says: the truck's loads have their own tipping frames, and the eggs hatch what is named", () => {
  // frames 6-8, 9-11 and 12-14 tip a load of 3, 4 and 5
  for (const n of C.TRUCK_LOADS) assert.ok(n >= 3 && n <= 5, "no frame tips a load of " + n);
  assert.equal(T.SHEETS.truck.n, 6 + 3 * 3);
  assert.ok(T.SHEETS.rocks.n >= Math.max(...C.TRUCK_LOADS), "a rock to look at for every rock to load");
  // the egg: four of the shell, then the babies, in the tool's own order
  const drawn = /^BABIES = \[([^\]]*)\]/m.exec(read("tools/toy-art.py"))[1].match(/\w+/g);
  const MEANS = { chick: "chick", turtle: "turtle", snake: "snake", dino: "dinosaur", croc: "crocodile", lizard: "lizard", penguin: "penguin", owl: "owl" };
  assert.deepEqual(drawn.map((k) => MEANS[k]), C.EGG_BABIES.map((b) => b.name), "the baby he hears is the baby he sees");
  assert.equal(T.SHEETS.egg.n, 4 + C.EGG_BABIES.length);
  // who is fed, who is buried and what the wash does, in the frames' own order
  const py = read("tools/toy-art.py");
  assert.deepEqual([...py.slice(py.indexOf("def t_eaters("), py.indexOf("# ============================ GROW A FLOWER")).matchAll(/who == \d: +# (\w+)|    else: +# (\w+)/g)].map((m) => m[1] || m[2]),
    C.EATERS.map((e) => ({ Dino: "Dino", Monkey: "Monkey", Whale: "Whale", Bunny: "Bunny", Piggy: "Piggy" })[e.name]), "the friend he feeds is the friend he is told");
  assert.equal(T.SHEETS.eaters.n, 3 * C.EATERS.length);
  assert.deepEqual([...py.slice(py.indexOf("def t_finds("), py.indexOf("def t_sand(")).matchAll(/i == \d: +# ([\w -]+)|    else: +# ([\w -]+)/g)].map((m) => (m[1] || m[2]).replace(/^a (long neck)$/, "a long-neck")), C.DIG_POOL.map((d) => d.name), "the find he sees is the name he hears");
  assert.equal(T.SHEETS["car-red"].n, 1 + C.CAR_WASH_STATIONS.length, "muddy, then a picture for every station");
});

const each = (s) => s.match(/[0-9]\u20E3|.(?:\u200D.)*/gu);      // a polar bear is three characters, a number block two: one picture
test("🍎 the things he taps on: every emoji a game deals has its picture, every picture is one a game deals, and they stand in the tool's own order", () => {
  const py = read("tools/thing-art.py"), drawn = Object.fromEntries([...py.matchAll(/^    "(th-[\w-]+)": "(.+)",$/gm)].map((m) => [m[1], m[2]]));
  assert.ok(Object.keys(drawn).length === 18, "fixture: the tool's eighteen sheets were read");
  assert.deepEqual(T.THINGS, drawn, "the page and the tool name the same pictures, in the same order");
  assert.ok(/@A\.toy\(280, 280, n, cols\)/.test(py) && /def sheet\(name, make, cols=8\)/.test(py) && !/sheet\("th-[\w-]+", \w+, /.test(py), "every sheet is 280 square, eight to a row");
  const all = Object.values(T.THINGS).flatMap(each), set = new Set(all);
  assert.equal(set.size, all.length, "no thing is drawn twice");
  for (const id in T.THINGS) assert.deepEqual(T.SHEETS[id], { w: 280, h: 280, n: each(T.THINGS[id]).length, cols: 8 }, id);
  // …and the ten a game writes from again on the small sheet, for the signs over a question,
  // with the covers of his little books after them
  const ten = Object.keys(T.THINGS).slice(0, 10).flatMap((id) => each(T.THINGS[id])), covers = each(T.COVERS);
  assert.equal(/^COVERS = "(.+?)"/m.exec(py)[1], T.COVERS, "the page and the tool name the same covers");
  assert.ok(/for j, k in enumerate\(SHEETS\)/.test(py) && /if j < 10 or e in COVERS/.test(py) && covers.every((e) => set.has(e) && !ten.includes(e)), "the small sheet is the ten, then the covers");
  const px = /^    n, q = (\d+), \[\]/m.exec(py), wide = /Image\.new\("RGBA", \((\d+) \* n/.exec(py);
  assert.deepEqual(T.SHEETS["th-small"], { w: Number(px[1]), h: Number(px[1]), n: ten.length + covers.length, cols: Number(wide[1]) }, "the small sheet is the tool's own");
  assert.ok(T.SHEETS["th-small"].w >= 28.8 * 1.26 * 2, "sharp at the size a sign is on his phone");
  // what the games deal: every string of content.js and board-data.js that is emoji and nothing else
  const EACH = /[0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|[\u{1F1E6}-\u{1F1FF}]{2}/gu;
  const dealt = {}, seen = new Set();
  (function walk(v, at) {
    if (typeof v === "string") { if (v && !v.replace(EACH, "").trim()) for (const e of v.replace(/\uFE0F/g, "").match(EACH) || []) (dealt[e] = dealt[e] || new Set()).add(at); return; }
    if (v && typeof v === "object" && !seen.has(v)) { seen.add(v); for (const k in v) walk(v[k], Array.isArray(v) ? at : at + "." + k); }
  })({ C, B: require("../scripts/board-data.js") }, "");
  assert.ok(Object.keys(dealt).length > 350, "fixture: the games' emoji were found (" + Object.keys(dealt).length + ")");
  // left as they are: a flag is a flag, and his friends, the pups, the crew and the baddies have pictures of their own
  // (Game Night's boxes have covers, and its grown-ups are his family)
  const own = /^\.B\.(?:BOXES\.pic|PEOPLE\.emoji)$|^\.C\.(?:FRIENDS|PUPS|CREW|VILLAINS|THANKYOU_EXTRA)\.emoji$|^\.C\.LISTEN_STORIES\.pairs\.c$|^\.C\.COUNTRIES\.flag$/;
  const missing = Object.entries(dealt).filter(([e, at]) => !set.has(e) && ![...at].every((a) => own.test(a))).map(([e, at]) => e + " " + [...at]);
  assert.deepEqual(missing, [], "a row would show a picture beside a plain emoji");
  const src = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => /^(?:games-|board-|town-).*\.js$/.test(f)).map((f) => strip(read("scripts/" + f))).join("\n");
  // (a game writes a few of the number blocks; the word cards count to nine with them, and wear some of the rest)
  const cards = strip(read("wordcards.html").replace(/<!--[\s\S]*?-->/g, "")).replace(/\uFE0F/g, "");
  assert.deepEqual(ten.filter((e) => !dealt[e] && !/^[0-9]/.test(e) && !src.replace(/\uFE0F/g, "").includes(e) && !cards.includes('"' + e + '"')), [], "a picture no game and no card can show");
  // …and Game Night writes some of its own (an arrow in the sand, a fishing rod): all of them pictures
  // (a button's own bare ▶ is lettering, never swapped)
  const night = ["scripts/board-main.js", "scripts/board-render.js"].flatMap((f) => strip(read(f)).replace(/\uFE0F/g, "").match(EACH) || []);
  const same = Object.keys(JSON.parse(/const SAME = (\{[^}]+\})/.exec(read("scripts/toys.js"))[1]));
  assert.ok(night.length > 60, "fixture: Game Night's own were read");
  assert.deepEqual([...new Set(night)].filter((e) => !set.has(e) && !same.includes(e)).sort(), [], "a board would show a plain emoji");
  const fw = strip(read("scripts/framework.js"));
  assert.ok(/JoshToys\.things\(stage\)/.test(fw) && /JoshToys\.things\(iconsEl, true\)/.test(fw) && /JoshToys\.things\(play\)/.test(strip(read("scripts/board-main.js"))), "turned on for every game, for the signs, and for Game Night");
});

test("🃏🕳️ every picture on his word cards and everything Gobble can eat is one of these too, and nothing was drawn that neither can show", () => {
  const EACH = /[0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|[\u{1F1E6}-\u{1F1FF}]{2}/gu;
  const all = Object.values(T.THINGS).flatMap(each), same = JSON.parse(/const SAME = (\{[^}]+\})/.exec(read("scripts/toys.js"))[1]);
  for (const k in same) assert.ok(all.includes(same[k]) && !all.includes(k), k + " is another way to write a thing that is drawn");
  const have = new Set([...all, ...Object.keys(same)]);
  // Word Cards: every string of the page that is emoji and nothing else (a card, a tile, a book's cover, a page of it)
  const page = strip(read("wordcards.html").replace(/<!--[\s\S]*?-->/g, "")), cards = new Set();
  for (const m of page.matchAll(/"([^"\n]+)"/g)) if (!m[1].replace(EACH, "").trim()) for (const e of m[1].replace(/\uFE0F/g, "").match(EACH) || []) cards.add(e);
  assert.ok(cards.size > 500, "fixture: the cards' pictures were found (" + cards.size + ")");
  assert.deepEqual([...cards].filter((e) => !have.has(e)), [], "a card would show a plain emoji among the pictures");
  assert.ok(/JoshToys\.things\(w, w\.id === "shelf" \|\| w\.id === "menu"\)/.test(page), "turned on, a screen at a time");
  // a shelf shows a hundred covers at once: every one of them is on the small sheet
  const small = [...Object.keys(T.THINGS).slice(0, 10).flatMap((id) => each(T.THINGS[id])), ...each(T.COVERS)];
  const covers = [...page.matchAll(/cover:\s*"([^"]+)"/g)].map((m) => m[1].replace(/\uFE0F/g, ""));
  assert.ok(covers.length > 95, "fixture: the books' covers were found (" + covers.length + ")");
  assert.deepEqual([...new Set(covers)].filter((e) => !small.includes(same[e] || e)), [], "a cover that would bring a big sheet to the shelf");
  // More in the Pond asks with the animals themselves, in the signs: a swan there brought a big sheet, one round in four
  const pond = require("../scripts/content.js").SCENE_KINDS.flatMap((k) => [k.a, k.b]).map((e) => e.replace(/\uFE0F/g, ""));
  assert.ok(pond.length >= 8 && new Set(pond).size === pond.length, "fixture: the pond's animals, each once");
  assert.deepEqual(pond.filter((e) => !small.includes(same[e] || e)), [], "a sign over the pond that would bring a big sheet");
  // Gobble Hole: everything on the ground of every place, its finale, and what the renderer draws itself
  const H = require("../scripts/hole-data.js"), eaten = new Set();
  for (const s of H.SCENES) { for (const t of s.tiers) for (const i of t.items) eaten.add(i[0]); eaten.add(s.finale.e); }
  for (const m of strip(read("scripts/hole-render.js")).matchAll(/glyph\("([^"]+)"/g)) eaten.add(m[1]);
  assert.ok(eaten.size > 300, "fixture: what Gobble eats was found (" + eaten.size + ")");
  assert.deepEqual([...eaten].map((e) => e.replace(/\uFE0F/g, "")).filter((e) => !have.has(e)), [], "a place would show a plain emoji among the pictures");
  const hr = strip(read("scripts/hole-render.js"));
  assert.ok(/T\.cut\(e, /.test(hr) && /own\.forEach\(ask\)/.test(hr) && /JoshToys\.things\(play, true\)/.test(strip(read("scripts/hole-main.js"))), "turned on for the ground, the meter and the wall of all he ate");
  // New Worlds and the menus write emojis too: every one a picture, and on the small sheet
  // (a level's signs and a menu's headings must not bring a big one)
  const towns = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => /^town-.*\.js$/.test(f)).map((f) => strip(read("scripts/" + f)));
  assert.ok(towns.length >= 9, "fixture: the New Worlds were found");
  const signs = towns.flatMap((s) => [...s.matchAll(/prompt\(\s*("[^"]*"(?: \+ \w+(?:\.\w+)? \+ "[^"]*")?)/g)].flatMap((m) => m[1].replace(/\uFE0F/g, "").match(EACH) || []));
  for (const s of towns) for (const m of s.matchAll(/(?:dish|icon): "([^"]+)"/g)) signs.push(...(m[1].replace(/\uFE0F/g, "").match(EACH) || []));
  assert.ok(new Set(signs).size > 30, "fixture: their signs were read (" + new Set(signs).size + ")");
  const door = new Set("🚧🍳🚂📮🌱🧩🎸⚙🥁🔔👏🎶⛰↪🧭🚄".match(EACH)); // (a door's own icon stands under its picture and is never seen)
  assert.deepEqual([...new Set(signs)].filter((e) => !door.has(e) && !small.includes(same[e] || e)), [], "a sign would be a plain emoji, or bring a big sheet");
  // Fort Josh: everything its menus, lists and hints write (a button's own bare ▶ and its
  // ⏮ ✕ ↩ are lettering). Its bad guys, towers and doorways have sheets of their own.
  const fort = ["td-data", "td-logic", "td-ui", "td-main"].map((f) => strip(read("scripts/" + f + ".js"))).join("\n").replace(/\uFE0F/g, "");
  const writes = [...new Set(fort.match(EACH) || [])];
  assert.ok(writes.length > 90, "fixture: the fort's own were read (" + writes.length + ")");
  assert.deepEqual(writes.filter((e) => !have.has(e)), [], "the fort would show a plain emoji among the pictures");
  assert.ok(/JoshToys\.things\(s, true\)/.test(strip(read("scripts/td-main.js"))) && /!up\.matches\("\.poopa-screen, #screen-start"\)\) window\.JoshToys\.things\(up, true\)/.test(strip(read("scripts/main.js"))), "turned on for the battle, and for its home as for every menu");
  const text = (fort + page.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)) + read("scripts/hole-data.js") + towns.join("") + read("scripts/color-data.js") + read("scripts/main.js")).replace(/\uFE0F/g, ""); // (a button's mark is written as its number)
  assert.deepEqual(Object.keys(T.THINGS).slice(10).flatMap((id) => each(T.THINGS[id])).filter((e) => !text.includes(e)), [], "a picture nothing can show");
});

test("🏰 Fort Josh: every bad guy, boss, tower, army guy, floor, road, piece of furniture and doorway has its picture, in the order its tool draws them", () => {
  const py = read("tools/fort-art.py"), A = require("../scripts/td-art.js"), D = require("../scripts/td-data.js"), S = T.SHEETS;
  // the order of each sheet, as the tool gives it: the models in the order they are written
  const made = (mark) => [...py.matchAll(new RegExp("^@" + mark + "\\ndef (\\w+)\\(", "gm"))].map((m) => m[1]);
  assert.deepEqual(made("foe"), A.FOES, "the bad guys");
  assert.deepEqual(made("boss").map((n) => n.replace(/^b_/, "")), A.BOSSES, "the bosses");
  assert.deepEqual([...py.matchAll(/look\("(\w+)", (\d+),/g)].map((m) => [m[1], +m[2]]), A.LOOKS.map((l) => [l[0], l[1]]), "the towers, and how many pictures each has");
  assert.deepEqual(/^WORLDS = "([\w ]+)"\.split/m.exec(py)[1].split(" "), A.WORLDS, "the places");
  assert.deepEqual(/^MARKS = \[(.+)\] \+/m.exec(py)[1].split(", ").map((x) => ({ "lambda: pad(0)": "pad", "lambda: pad(1)": "power", "lambda: lever(0)": "lever0", "lambda: lever(1)": "lever1", banner: "flag", door: "door" })[x]), A.MARKS, "the marks");
  // …each sheet is as big as that makes it
  const n = { "td-foes": A.FOES.length * 2, "td-boss": A.BOSSES.length * 4, "td-towers": A.LOOKS.reduce((a, l) => a + l[1], 0), "td-crew": A.CREW.length * 3, "td-road": (A.WORLDS.length + 1) * 5, "td-room": A.WORLDS.length * 3, "td-marks": A.MARKS.length + A.WORLDS.length };
  for (const id in n) {
    const at = new RegExp("^@T\\.toy\\((\\d+), (\\d+), \\d+, (\\d+)(?:, solid=True)?\\)\\ndef t_" + id.replace("-", "_") + "\\(", "m").exec(py);
    assert.ok(at, "the tool draws " + id);
    assert.deepEqual(S[id], { w: +at[1], h: +at[2], n: n[id], cols: +at[3] }, id);
  }
  assert.deepEqual(Object.keys(S).filter((i) => /^td-/.test(i)).sort(), Object.keys(n).concat(A.WORLDS.map(A.floorId)).sort(), "and no other");
  // everything the game's own data can put on the board has a picture
  const on = (p, what) => { assert.ok(p && S[p[0]] && p[1] >= 0 && p[1] < S[p[0]].n, what + " has a picture (" + p + ")"); return p.join(":"); };
  const used = new Set();
  for (const id in D.ENEMIES) { const f = A.boss(id, 0) || A.foe(id, 0); used.add(on(f, id)); assert.equal(f[0] === "td-boss", !!D.ENEMIES[id].boss, id + " is on the right sheet"); }
  assert.equal(used.size, Object.keys(D.ENEMIES).length, "no two wear the same one");
  assert.deepEqual(A.FOES.concat(A.BOSSES).filter((f) => !D.ENEMIES[f] && f !== "molehill"), [], "nothing drawn that never marches");
  const looks = new Set();
  for (const line in D.TOWERS) {
    for (let t = 1; t <= D.TOWERS[line].tiers.length; t++) looks.add(on(A.tower(line, t, null, 0, 0), line + " " + t));
    for (const b in D.TOWERS[line].branches) looks.add(on(A.tower(line, 4, b, 0, 0), line + " " + b));
  }
  assert.equal(looks.size, A.LOOKS.length, "every tower and every final form has a look of its own, and none is left over");
  assert.deepEqual(Object.keys(D.WORLDS).sort(), A.WORLDS.slice().sort(), "every place");
  for (const w of A.WORLDS) { assert.ok(T.SHEETS[A.floorId(w)], w + "'s floor"); on(A.mark(w), w + "'s doorway"); for (const way of ["h", "v", "x"]) on(A.road(w, way, 1), w + "'s road"); for (const k of [0, 1, 2]) on(A.room(w, k), w + "'s furniture"); }
  on(A.road("siding", "x", 0), "the other track");
  for (const r of A.CREW) for (const p of [0, 1, 2]) on(A.crew(r, p), "army guy " + r);
});

test("🐾 Hi, Animals!: a picture of each animal looking at him and one of it waving, drawn in the order the game knows them", () => {
  const py = read("tools/toy-art.py"), at = py.indexOf("def t_hello(");
  const drawn = [...py.slice(at, py.indexOf("# ============================ COUNT & FEED")).matchAll(/(?:who == \d+|else): +# (\w+)/g)].map((m) => m[1]);
  assert.deepEqual(drawn, C.ANIMALS.map((a) => a.name));
  assert.equal(T.SHEETS.hello.n, C.ANIMALS.length * 2, "two each");
  for (const a of C.ANIMALS) assert.match(a.hi, /^[A-Z][a-z ,]+!$/, a.name + " has a hello of its own to say, in words a voice can read");
  assert.equal(new Set(C.ANIMALS.map((a) => a.hi)).size, C.ANIMALS.length, "and no two say the same");
});

test("🧸 a crowd's pictures stand in the game's own order: heroes by color, pups by name, number friends by count, and the thing with a part gone", () => {
  const bud = read("tools/buddy-art.py"), toy = read("tools/toy-art.py"), list = (n) => JSON.parse(new RegExp("^" + n + " = (\\[[^\\n]*\\])", "m").exec(bud)[1]);
  const A = require("../scripts/art.js");
  assert.deepEqual(A.CROWD, list("CROWD"), "the page and the tool line the heroes up the same way");
  for (const h of C.HEROES) assert.ok(A.CROWD.includes(h.color), h.name + " is in the crowd");
  const who = /key: "red", hex: "(#\w+)"[\s\S]*?key: "blue", hex: "(#\w+)"[\s\S]*?key: "green", hex: "(#\w+)"/.exec(read("scripts/content.js"));
  for (const c of who.slice(1)) assert.ok(A.CROWD.includes(c), "Who Is It? asks for a hero in " + c);
  const pack = JSON.parse("[" + /^PACK = \[([\s\S]*?)\]\n/m.exec(bud)[1].replace(/\bNone\b/g, "null").replace(/\(/g, "[").replace(/\)/g, "]") + "]");
  assert.deepEqual(pack, C.PUPS.map((p) => [p.art.coat, p.art.ears, p.art.patch || null, p.art.cap || null, p.collar]), "each pup looks like the one it is called");
  assert.equal(T.SHEETS.pack.n, C.PUPS.length);
  assert.deepEqual(list("BLOCKS"), C.BLOCK_COLORS, "each number friend in its own color");
  assert.equal(T.SHEETS.numpals.n, 10);
  // what is missing: the tool's if-has(1..3) are the scene's own three parts, in order
  const fix = toy.slice(toy.indexOf("def t_fixit("), toy.indexOf("def t_liftoff(")), OF = { "a friendly round face": "face", "a house": "house", "a flower": "flower", "a snowman": "snowman" };
  const drawn = [...fix.matchAll(/(?:who == \d|else): +# ([\w ]+): ([^\n]+)/g)].map((m) => [OF[m[1]], m[2].replace(/^a hat$/, "hat").split(/, /).map((x) => x.replace(/^(a|an) /, "").replace(/^carrot nose$/, "nose"))]);
  assert.deepEqual(drawn, C.FIXABLE_SCENES.map((s) => [s.name, s.parts.map((p) => p.key)]), "the part that is gone is the part he is asked for");
  assert.equal(T.SHEETS.fixit.n, 4 * C.FIXABLE_SCENES.length, "whole, and without each of its three parts");
});

test("🧸 the pictures he builds or shares out have a frame for every step: the house, the bridge, the pizza, the worries, six doors, and Josh for every part of him", () => {
  const C = require(path.join(ROOT, "scripts/content.js")), src = strip(read("scripts/games-calm.js"));
  assert.equal(T.SHEETS.cottage.n, C.HOUSE_STEPS.length + 1, "the empty plot, then one more thing on it each time");
  assert.equal(T.SHEETS.bridge.n, Number(/id: "team-bridge"[\s\S]*?const GOAL = (\d+)/.exec(src)[1]) + 1, "the open water, then a stone at a time");
  assert.equal(T.SHEETS.pizza.n, 7, "the board and six slices");
  assert.equal(T.SHEETS.plates.n, 4, "none, one, two or three slices on a plate: six shared by two");
  const need = Number(/id: "worry-box"[\s\S]*?const NEED = (\d+)/.exec(src)[1]);
  assert.equal(T.SHEETS.worrybox.n, need + 2, "empty, one more worry each time, then shut");
  assert.equal(T.SHEETS.worries.n, need, "every worry has a face of its own");
  assert.equal(T.SHEETS.door.n, 12, "six doors, each shut and open");
  assert.equal(T.SHEETS.simon.n, C.BODY_PARTS.length + 1, "Josh waiting, and what each touch does to him");
  // the tool draws him in the order the game asks for
  assert.match(strip(read("scripts/games-science.js")), new RegExp("const DOES = \\[" + C.BODY_PARTS.map((p) => '"' + p.key + '"').join(", ") + "\\]"));
});

test("🧸 New Worlds: the kitchen's list of foods is the sheet's own order, every tool has its picture, and there is a frame for every flower, block and house", () => {
  const kit = read("scripts/town-kitchen.js"), py = read("tools/town-art.py");
  const words = (s) => s.match(/"(\w+)"/g).map((w) => w.slice(1, -1));
  const foods = words(/const FOODS = \[([\s\S]*?)\];/.exec(kit)[1]);
  assert.deepEqual(foods, words(/^FOODS = \[([\s\S]*?)\]/m.exec(py)[1]), "the food he taps is the food he sees");
  assert.equal(foods.length, T.SHEETS.foods.n);
  const tools = [...kit.slice(kit.indexOf("const TOOLS = {"), kit.indexOf("const FOODS")).matchAll(/^    (\w+): \{ pic:/gm)].map((m) => m[1]);
  assert.ok(tools.length >= 19, "fixture: the tools were found (" + tools.length + ")");
  for (const t of tools) assert.ok(foods.includes(t), t + " has a picture");
  // what goes in the dish is a food too, and every dish has its plate
  for (const m of /const BIT = \{([^}]*)\}/.exec(kit)[1].matchAll(/"(\w+)"/g)) assert.ok(foods.includes(m[1]), m[1] + " has a picture");
  const dishes = words(/const DISHES = \[([^\]]*)\]/.exec(kit)[1].replace('""', '"none"'));
  assert.deepEqual(dishes.slice(1), [...kit.slice(kit.indexOf("const RECIPES")).matchAll(/\{ id: "(\w+)", name:/g)].map((m) => m[1]), "a plate for every recipe, in their own order");
  assert.equal(dishes.length, T.SHEETS.dish.n);
  const gar = read("scripts/town-garden.js");
  assert.equal(5 + [.../const FLOWERS = \[([^\]]*)\]/.exec(gar)[1].matchAll(/"[^"]+"/g)].length, T.SHEETS.bed.n, "soil, hole, seed, sprout, leaves, then a frame for each flower");
  assert.equal(2 * require("../scripts/town-mail.js").HOUSES, T.SHEETS.houses.n, "each house twice: shut, and with somebody waving");
  const dig = read("scripts/town-dig.js");
  assert.equal([...dig.slice(dig.indexOf("const BLOCKS = ["), dig.indexOf("const TALL")).matchAll(/\{ id:/g)].length, T.SHEETS.blocks.n, "a picture for every block");
});

test("🚂 Train Yard: every place a train goes and every animal that waits has its own picture, drawn in the order the page asks for; and no two doors of a new world wear the same one", () => {
  const L = require("../scripts/town-train.js"), py = read("tools/town-art.py");
  const fn = py.slice(py.indexOf("def t_stops("), py.indexOf("def t_trains("));
  const drawn = [...fn.matchAll(/(?:if|elif) i == (\d+): +# the ([\w ]+)/g)].map((m) => [Number(m[1]), m[2]]);
  assert.ok(drawn.length >= 11, "fixture: the tool names what it draws (" + drawn.length + ")");
  for (const [k, what] of drawn) assert.equal(L.STOP_ART[k], what, "picture " + k);
  assert.match(fn, /\n    else: +# the camp/); assert.equal(L.STOP_ART[11], "camp");
  assert.equal(L.STOP_ART.length, T.SHEETS.stops.n);
  assert.equal(new Set(L.STOP_ART).size, L.STOP_ART.length);
  for (const lv of L.LEVELS) for (const e of L.endsOf(lv)) assert.ok(L.STOP_ART.indexOf(e.toName) >= 0 && L.STOP_ART.indexOf(e.toName) < 12, lv.id + " goes to a " + e.toName + ", which has a picture");
  for (const k of L.STOP_KINDS) assert.ok(["cow", "sheep"].includes(k.one) && L.STOP_ART.indexOf(k.one) >= 12, k.one);
  // every level of every world: its door's picture is a real frame, and nobody else's
  for (const f of fs.readdirSync(path.join(__dirname, "..", "scripts")).filter((x) => /^town-(?!main)/.test(x))) {
    const pics = [...read("scripts/" + f).matchAll(/id: "(\w+)",[^\n]*?doorPic: \["([\w-]+)", (\d+)\]/g)];
    for (const [, id, sheet, k] of pics) assert.ok(T.SHEETS[sheet] && Number(k) < T.SHEETS[sheet].n, f + " " + id + ": " + sheet + " " + k);
    assert.equal(new Set(pics.map((m) => m[2] + m[3])).size, pics.length, f + ": two doors wear one picture");
  }
  assert.equal([...read("scripts/town-train.js").matchAll(/doorPic:/g)].length, L.LEVELS.length, "every train level has one");
});

test("🧸 the covers: every door and every box wears ITS OWN picture, because the sheets are drawn in the doors' own order", () => {
  // Shape Builder: the tool draws the page's own parts, in its order, and the
  // tray's sheet is every kind (a rectangle lying and standing) in every colour.
  const SL = require("../scripts/town-shapes.js"), tw = read("tools/town-art.py");
  const SHP = tw.slice(tw.indexOf("SHP = {"), tw.indexOf("\n}\n", tw.indexOf("SHP = {")));
  for (const pic of SL.PICS) {
    const line = new RegExp('"' + pic.id + '": \\[(.*)\\],').exec(SHP)[1];
    assert.deepEqual([...line.matchAll(/\("(\w+)", (\d+), (\d+), (\d+), (\d+), "(#\w+)"\)/g)].map((m) => [m[1], +m[2], +m[3], +m[4], +m[5], m[6]]),
      pic.parts.map((p) => [p.k, p.x, p.y, p.w, p.h, p.fill]), pic.id + ": every block is rendered where its outline is drawn");
    assert.equal(T.SHEETS["shp-" + pic.id].n, pic.parts.length + 1, pic.id + ": a picture for every part, and one of it finished");
    for (const p of pic.parts) assert.ok(SL.COLOURS.includes(p.fill), pic.id + ": the tray has a piece in " + p.fill);
  }
  assert.deepEqual([.../SHPC = \[([^\]]+)\]/.exec(tw)[1].matchAll(/#\w+/g)].map((m) => m[0]), SL.COLOURS, "the tray's colours, in one order");
  assert.deepEqual([.../SHPK = \[(.+)\]\n/.exec(tw)[1].matchAll(/"(\w+)", \d+, \d+, (\d+), (\d+)/g)].map((m) => m[1] + (m[1] === "rectangle" ? (+m[3] > +m[2] ? " standing" : " lying") : "")),
    [...SL.KINDS.slice(0, 3), "rectangle lying", "rectangle standing"], "and its kinds");
  assert.equal(T.SHEETS["shp-tray"].n, (SL.KINDS.length + 1) * SL.COLOURS.length);
  assert.match(read("scripts/town-shapes.js"), /doorPic: \[p\.art, p\.parts\.length\]/, "a door shows its picture finished");
  assert.equal(T.SHEETS.band.n, 2 * require("../scripts/town-band.js").BAND.length + 1, "each animal waiting, and playing, and then all of them");
  const py = read("tools/cover-art.py"), order = (n) => new RegExp("^" + n + ' = "([^"]+)"\\.split\\(\\)', "m").exec(py)[1].split(" ");
  const boxes = require("../scripts/board-data.js").BOXES.map((b) => b.id);
  assert.deepEqual(order("GAMES"), boxes, "Game Night's boxes, in the shelf's own order");
  assert.equal(T.SHEETS.games.n, boxes.length);
  // the front door: the tool's names beside the doors toys.js dresses
  const doors = T.DOORS;
  const DOOR = { josh: "josh", hl: "hl", fort: "td", hole: "hole", games: "board", seek: "seek", color: "color", jig: "jig", town: "town" };
  assert.deepEqual(order("FRONT").map((n) => DOOR[n]), doors);
  assert.equal(T.SHEETS.front.n, doors.length);
  // his own home: the tiles main.js dresses, beside the tool's names
  const main = read("scripts/main.js"), TILE = { fun: "play", calm: "friends" };
  const tilesOf = /const HOME_PICS = \[([^\]]*)\]\.concat\(\s*\[([^\]]*)\]/.exec(main);
  const home = [...tilesOf[1].matchAll(/tile--(\w+)/g)].map((m) => m[1]).concat([...tilesOf[2].matchAll(/"(\w+)"/g)].map((m) => m[1]));
  assert.deepEqual(order("HOME").map((n) => TILE[n] || n), home);
  assert.equal(T.SHEETS.home.n, home.length);
  assert.deepEqual(home.slice(3).sort(), [...main.slice(main.indexOf("const CATEGORIES"), main.indexOf("const HOME_PICS")).matchAll(/\{ id: "(\w+)"/g)].map((m) => m[1]).sort(), "every category has its picture");
  // the grandma waiting for her dumplings is one of the family's portraits, the one with the gray bun
  const eater = /eater: "(\w+)", eaterPic:/.exec(read("scripts/town-kitchen.js"))[1], kin = JSON.parse(/const FAMILY = (\[[^\]]*\]);/.exec(read("scripts/art.js"))[1]);
  const drawn = [.../^FAMILY = \[(.*)\]$/m.exec(read("tools/buddy-art.py"))[1].matchAll(/\([^)]*\)/g)].map((m) => m[0]);
  assert.equal(T.SHEETS.family.n, kin.length); assert.equal(drawn.length, kin.length);
  assert.match(drawn[kin.indexOf(eater)] || "", /"#d5d6de", "bun"/, eater + " is drawn as a grandma");
  // a level's door in New Worlds shows a picture that exists, and no two in a world show the same one
  for (const w of ["dig", "garden", "kitchen", "band", "marble"]) {
    const src = read("scripts/town-" + w + ".js"), pics = [...src.matchAll(/doorPic: \["(\w+)", (\d+)\]/g)].map((m) => [m[1], +m[2]]);
    if (w === "kitchen") { assert.match(src, /doorPic: \["dish", DISHES\.indexOf\(r\.id\)\]/); continue; }
    assert.equal(pics.length, 4, w + ": every level has its picture");
    for (const [id, f] of pics) assert.ok(T.SHEETS[id] && f < T.SHEETS[id].n, w + ": " + id + " " + f);
    assert.equal(new Set(pics.map(String)).size, 4, w + ": four different pictures");
  }
  const html = read("index.html"), tiles = [...html.matchAll(/id="start-(\w+)" class="start-tile/g)].map((m) => m[1]);
  assert.deepEqual(tiles.filter((t) => !doors.includes(t)), ["poopa"], "only the drawing Josh made is left as it is");
  // New Worlds: the worlds register in the order the page loads them
  const worlds = [...html.matchAll(/scripts\/town-(\w+)\.js/g)].map((m) => m[1]).filter((w) => w !== "main");
  assert.deepEqual(order("HUB"), worlds);
  assert.equal(T.SHEETS.hub.n, worlds.length);
});

test("👵🏻 Grandma's things are drawn in the order her own lists name them: a tile for every suit and number, a mask, a string, a step of the tea", () => {
  const HL = require("../scripts/hl-content.js"), n = (id) => T.SHEETS[id].n, tool = read("tools/toy-art.py");
  assert.deepEqual([HL.TILE_SUITS, HL.TILE_NUMBERS.join("")], [["万", "筒", "条"], "一二三四五六七八九"], "the sheet is these three suits, one to nine each, in this order");
  assert.ok(tool.includes('zi("一二三四五六七八九"[n - 1]'), "and the tool counts the same way");
  assert.equal(n("mahjong"), 27 + 2, "every tile, 中, and one face down");
  assert.deepEqual(HL.ECHO_INSTRUMENTS.map((x) => x.name), ["鼓", "锣", "木鱼"]);
  assert.equal(n("hlbeat"), HL.ECHO_INSTRUMENTS.length * 2, "each of the three, quiet and struck");
  assert.equal(n("masks"), HL.MASK_COLORS.length);
  assert.deepEqual(HL.LANTERN_POOL, ["🏮", "🎈", "🎐"], "a lantern (dark, lit), a balloon, a wind chime, and the red envelope");
  assert.equal(n("lanterns"), HL.LANTERN_POOL.length + 2);
  assert.deepEqual(HL.KOI_POOL.map((k) => k.name), ["金鱼", "鸭子", "乌龟", "荷花"]);
  assert.equal(n("pondlife"), HL.KOI_POOL.length);
  assert.equal(n("guzheng"), HL.PENTATONIC.length, "a board for every string");
  assert.equal(n("teaset"), HL.TEA_STEPS.length + 1, "nothing done yet, then one picture a step");
});

test("👵🏻 her words have pictures: every dish, animal, festival, stall and thing she is asked about, each at its own place in its list", () => {
  const HL = require("../scripts/hl-content.js"), tool = read("tools/toy-art.py"), n = (id) => T.SHEETS[id].n;
  // the tool's own names for its frames, written beside each one it draws
  const drawn = (id) => {
    const from = tool.indexOf("def t_" + id + "(i):"), body = tool.slice(from, tool.indexOf("\n# ----", from));
    assert.ok(from > 0 && body.length > 400, "the tool draws " + id);
    const out = [];
    for (const m of body.matchAll(/^    if i (?:== (\d+)|in \((\d+), (\d+)\)):\s+# ([^\n]+)/gm)) {
      const names = m[4].match(/[\u4e00-\u9fff]+/g) || [];
      if (m[1]) out[+m[1]] = names[0]; else { out[+m[2]] = names[0]; out[+m[3]] = names[1]; }
    }
    return out;
  };
  const dishes = HL.DISHES.concat(HL.REGIONAL.map((r) => r.dish));
  assert.equal(new Set(dishes).size, dishes.length, "no dish is on both lists, or it would have two pictures");
  assert.equal(n("dishes"), dishes.length);
  assert.deepEqual(drawn("dishes"), dishes);
  // 先后顺序's twelve little pictures, in the order its three jobs are done
  assert.deepEqual(/^STEPS = "([^"]+)"\.split\(\)$/m.exec(read("tools/toy-art.py"))[1].split(" "), HL.SEQUENCES.flatMap((s) => s.steps));
  assert.equal(n("hlsteps"), HL.SEQUENCES.length * 4, "four steps each, which is how a card finds its own");
  assert.deepEqual(HL.STEP_EMOJI.map((e) => e.length), HL.SEQUENCES.map((s) => s.steps.length));
  assert.equal(n("zodiac"), HL.ZODIAC.length);
  assert.deepEqual(drawn("zodiac"), HL.ZODIAC.map((z) => z.name));
  assert.equal(n("hlstall"), HL.MARKET.length);
  assert.deepEqual(drawn("hlstall"), HL.MARKET.map((m) => m.name));
  assert.equal(n("hlthings"), HL.SPOT_POOL.length);
  // the five moons are put together out of the two on the sky sheet, so the tool has to know where those are
  const mo = read("tools/moon-art.py");
  assert.equal(n("moons"), HL.MOON.length); assert.equal(/^EDGE = \[(.*)\]/m.exec(mo)[1].split(",").length, HL.MOON.length);
  assert.equal(/^SKY = "(.+)"$/m.exec(mo)[1], T.THINGS["th-sky"], "the sky sheet's order"); assert.ok(mo.includes(`COLS, CELL, SIZE = ${T.SHEETS["th-sky"].cols}, ${T.SHEETS["th-sky"].w}, ${T.SHEETS.moons.w}`));
  assert.deepEqual(drawn("hlthings"), HL.SPOT_POOL.map((e) => HL.SPOT_NAMES[e]));
  const feasts = [].concat(...HL.FESTIVAL_SETS.map((s) => s.bins.map((b) => b.label)));
  assert.equal(n("festivals"), feasts.length);
  assert.deepEqual(drawn("festivals"), feasts);
  assert.deepEqual(HL.HL_SEASONS.map((s) => s.name), ["春", "夏", "秋", "冬"], "Josh's windows start with winter, so hers are one along");
  assert.deepEqual(C.SEASONS.map((s) => s.name), ["Winter", "Spring", "Summer", "Fall"]);
});

test("🗺️ every continent of the animal games is a real one: its outline is on the world map, whole, and its own animal's spot is on it", () => {
  const C = require("../scripts/content.js"), M = require("../scripts/map-shapes.js").WORLD_MAP;
  const zones = Object.fromEntries(C.WORLD_MAP.zones.map((z) => [z.id, z.name]));
  assert.equal(C.CONTINENTS.length, 7);
  for (const k of C.CONTINENTS) {
    assert.equal(zones[k.region], k.name, k.name + " is drawn as " + zones[k.region]);
    const d = (new RegExp('<path data-region="' + k.region + '"[^>]*>').exec(M.svg) || [""])[0];
    assert.ok(/ d="M[^"]{300,}"/.test(d), k.name + " has an outline");
  }
  // French Guiana is France and it is in South America; the tip of Siberia is over the date line
  const xs = (id) => new RegExp('<path data-region="' + id + '"[^>]* d="([^"]+)"').exec(M.svg)[1].match(/-?[\d.]+(?=,)/g).map(Number);
  assert.ok(Math.min(...xs("eu")) > 140, "nothing of Europe is drawn over America (" + Math.min(...xs("eu")) + ")");
  assert.ok(Math.min(...xs("as")) < 60, "the tip of Siberia is Asia's, on the map's other edge");
});

test("🚂 a wagon for every color a train can ask for, words on it he can read; a solid for every twin; and enough spots on the butterfly", () => {
  const L = require("../scripts/logic.js");
  const asked = [...C.DAYS.map((d) => d.color), ...C.MONTHS.map((m) => m.tint), "#ffd24d"];
  for (const c of asked) assert.ok(T.WAGONS.includes(c), "no wagon is " + c);
  assert.deepEqual(T.WAGONS.filter((c) => !asked.includes(c)), [], "and none that nothing asks for");
  assert.equal(T.SHEETS.wagon.n, T.WAGONS.length + 1, "one more: the empty white one");
  const lum = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, k) => a + c * [0.2126, 0.7152, 0.0722][k], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  // (toys.test.js holds BOARDS to what the sheet really paints)
  assert.equal(T.BOARDS.length, T.SHEETS.wagon.n, "a board for every wagon");
  for (const c of T.BOARDS) assert.ok(ratio(T.WAGON_INK, c) >= 4.5, `the words on ${c}: ${ratio(T.WAGON_INK, c).toFixed(2)}:1`);
  // the sheet's own list, in the same order
  const tool = read("tools/toy-art.py");
  assert.equal(/WAGONS = \[([^\]]*)\]/.exec(tool)[1].split(",").length, T.SHEETS.wagon.n, "the tool draws as many");
  assert.deepEqual(C.SOLID_SETS.map((s) => s.name), ["Ball", "Box", "Cone", "Can"], "the order tools/toy-art.py draws them in");
  assert.equal(T.SHEETS.solids.n, C.SOLID_SETS.length);
  let most = 0, least = 9;
  for (let k = 0; k < 400; k++) { const r = L.makeDouble(undefined, 5); most = Math.max(most, r.n); least = Math.min(least, r.n); }
  assert.deepEqual([least, most], [1, T.SHEETS.butterfly.n], "every double has its butterfly");
});

test("🧺 a sheet's web address is used in ONE place, where it is loaded (whatever else names it makes Safari keep a second copy)", () => {
  const js = strip(read("scripts/toys.js"));
  const uses = js.split("\n").filter((l) => /srcOf\(/.test(l));
  assert.deepEqual(uses.filter((l) => !/(?:const|function) srcOf|srcOf = |fetch\(srcOf\(id\)\)|img\.src = q\.url = srcOf\(id\)/.test(l)), [], "a picture named by its address again");
  assert.equal(uses.length, 2, "the fetch, and the one for a browser that cannot fetch");
  const others = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => f !== "toys.js" && f !== "pics.js" && /\.js$/.test(f)).filter((f) => /JoshToys\.srcOf\(|assets\/toys\//.test(strip(read("scripts/" + f))));
  assert.deepEqual(others, [], "a game that names a toy's file itself");
});

test("🕳️ Gobble Hole's ground: every floor a place stands on has its picture, no picture is for nobody, and what lies on it is made of a material the tool draws", () => {
  const py = read("tools/hole-ground.py"), hr = read("scripts/hole-render.js"), H = require("../scripts/hole-data.js"), D = require("../scripts/hole-render.js"), R = globalThis.HoleRender || D;
  const drawn = [...py.matchAll(/^@kind\("(#[0-9a-f]{6})"\)\ndef g_(\w+)\(/gm)].map((m) => m[2]), used = [...new Set(H.SCENES.map((s) => s.ground))];
  assert.ok(used.length >= 50, "fixture: " + used.length + " floors");
  for (const [what, list] of [["the page lists", T.FLOORS], ["places stand on", used], ["are still drawn by hand if a picture is lost", Object.keys(R.GROUND_ART)]]) assert.deepEqual([...list].sort(), [...drawn].sort(), "the floors " + what);
  // the materials, in one order in both
  const stuff = JSON.parse(/const STUFF = (\[[^\]]*\])/.exec(hr)[1]);
  assert.deepEqual(/^STUFF = \[([^\]]*)\]/m.exec(py)[1].split(",").map((x) => x.trim().replace("s_", "")), stuff.map((k) => (k === "water" ? "None" : k)));
  assert.equal(T.SHEETS["gg-stuff"].n, stuff.length);
  const code = hr.replace(/^\s*\/\/.*$/gm, ""), named = [...code.matchAll(/stuff\((?:c|ctx), "(\w+)"/g), ...code.matchAll(/made: "(\w+)"/g), ...code.matchAll(/"(\w+):(?:#[0-9a-f]{6}"|" \+ C\[)/g)].map((m) => m[1]);
  assert.ok(named.length > 60, "fixture: " + named.length + " things made of something");
  assert.deepEqual([...new Set(named)].filter((k) => !stuff.includes(k)), [], "a material nobody drew");
  assert.deepEqual(stuff.filter((k) => !named.includes(k)), [], "a material nobody uses");
  // whatever a place says the colour of is said as a colour the page can dye with
  const mute = [];
  for (const s of H.SCENES) for (const d of s.decals || []) if (/\bd\.c\b(?! \|\|)/.test(String(R.DECALS[d.k].draw)) && d.k !== "drift" && !/^#[0-9a-f]{6}$/i.test(d.c || "")) mute.push(s.id + " " + d.k);
  assert.deepEqual(mute, [], "a painted thing with no colour of its own");
});
