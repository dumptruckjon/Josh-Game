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
  assert.deepEqual(fs.readdirSync(DIR).sort(), ids.map((i) => i + ".webp").concat(T.PLACES.map((p) => p + ".jpg")).sort(), "nothing missing, nothing left over");
  let total = 0;
  for (const id of ids) {
    const s = T.SHEETS[id], f = webp(path.join(DIR, id + ".webp"));
    assert.deepEqual([f.w, f.h], [s.w * Math.min(s.cols, s.n), s.h * Math.ceil(s.n / s.cols)], id + ": " + s.n + " frames of " + s.w + "x" + s.h + ", " + s.cols + " to a row");
    assert.ok(f.alpha, id + " is see-through, so it can stand on any ground");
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
  assert.ok(total < 12e6, "all of them together stay light (" + Math.round(total / 1e5) / 10 + "MB)");
});

test("🧸 the page's table and the tool that draws the sheets agree, frame for frame", () => {
  const py = read("tools/toy-art.py"), seen = {};
  for (const m of py.matchAll(/^@toy\((\d+), (\d+), (\d+), (\d+)\)\ndef t_(\w+)/gm)) seen[m[5].replace(/_/g, "-")] = { w: +m[1], h: +m[2], n: +m[3], cols: +m[4] };
  // the puppies are one drawing in three coats
  const pup = /\n    toy\((\d+), (\d+), (\d+), (\d+)\)\(f\)/.exec(py), coats = [...py.slice(py.indexOf("COATS = {"), py.indexOf("def _pup(")).matchAll(/^    "(\w+)":/gm)].map((m) => m[1]);
  assert.ok(pup && coats.length === 3, "the puppies' own line in the tool");
  for (const c of coats) seen["pup-" + c] = { w: +pup[1], h: +pup[2], n: +pup[3], cols: +pup[4] };
  assert.deepEqual(seen, T.SHEETS, "the same toys, the same frames");
  assert.deepEqual([...py.matchAll(/^@place\ndef p_(\w+)/gm)].map((m) => m[1]).sort(), T.PLACES.slice().sort(), "the same places");
});

test("🧸 every toy and place is used by a game, every one a game asks for exists, and all are stored for the car", () => {
  const src = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => f.endsWith(".js") && f !== "toys.js").map((f) => strip(read("scripts/" + f))).join("\n");
  const asked = [...src.matchAll(/\btoy\(\s*"([\w-]+)"/g)].map((m) => m[1]), places = [...src.matchAll(/\bplace\(\s*"([\w-]+)"/g)].map((m) => m[1]);
  assert.ok(asked.length >= 3 && places.length >= 3, "fixture: the games' own calls were found");
  for (const id of asked) assert.ok(T.SHEETS[id], "a game asks for a toy that does not exist: " + id);
  for (const id of places) assert.ok(T.PLACES.includes(id), "a game asks for a place that does not exist: " + id);
  for (const id of Object.keys(T.SHEETS)) assert.ok(new RegExp('"' + id + '"').test(src), "no game uses the toy " + id);
  for (const id of T.PLACES) assert.ok(places.includes(id), "no game stands in the place " + id);
  const m = /const PICTURES = ([\s\S]*?);\n/.exec(read("sw.js"));
  const list = new Function("return " + m[1])().filter((u) => /\/toys\//.test(u));
  assert.deepEqual(list.sort(), Object.keys(T.SHEETS).concat(T.PLACES).map((id) => "./" + T.srcOf(id)).sort(), "sw.js stores every one");
  assert.ok(!/assets\/toys/.test(/const CORE = \[([\s\S]*?)\n\];/.exec(read("sw.js"))[1]), "…but not in CORE, whose addAll is all or nothing");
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
});
