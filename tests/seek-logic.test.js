// 🔍 Seek & Find — the engine, headless: every place laid out on every level
// over many seeds, and every picture proven FAIR before a child sees it.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const D = require("../scripts/seek-data.js");
const L = require("../scripts/seek-logic.js");
const P = require("../scripts/seek-pics.js");

const SEEDS = Array.from({ length: 16 }, (_, i) => i * 7919 + 3);
const LEVELS = D.LEVELS.map((_, i) => i);
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

// A picture is laid out ONCE and shared by every test that looks at it (laying them out is
// most of this file's time), so it is frozen: a test that changes one lays out its own.
const laid = new Map();
function lay(id, seed, level) {
  const k = id + "/" + level + "/" + seed;
  if (!laid.has(k)) {
    const o = L.layout(id, { seed, level });
    o.items.forEach(Object.freeze); o.list.forEach(Object.freeze);
    laid.set(k, Object.freeze(o));
  }
  return laid.get(k);
}
function each(fn) {
  for (const p of D.PLACES) for (const level of LEVELS) for (const seed of SEEDS) fn(p, level, seed, lay(p.id, seed, level));
}

test("the content is whole: every place's kinds exist, every find lives in a zone, every count kind can be said in the plural", () => {
  assert.ok(D.PLACES.length >= 18, "eighteen places at least (the owner's minimum)");
  const ids = new Set();
  for (const p of D.PLACES) {
    assert.ok(!ids.has(p.id), "unique place id " + p.id);
    ids.add(p.id);
    assert.ok(D.KINDS[p.door], p.id + ": its door picture is a kind");
    const inZones = new Set();
    for (const z of p.zones) {
      for (const k of Object.keys(z.kinds || {})) { assert.ok(D.KINDS[k], p.id + "/" + z.id + ": unknown kind " + k); inZones.add(k); }
      for (const k of z.props || []) assert.ok(D.KINDS[k] && D.KINDS[k].prop, p.id + "/" + z.id + ": " + k + " is scenery");
      for (const k of z.fixed || []) assert.ok(D.KINDS[k], p.id + ": fixed " + k);
      const [x, y, w, h] = z.rect;
      assert.ok(x >= 0 && y >= 0 && x + w <= D.W && y + h <= p.h, p.id + "/" + z.id + " lies inside the picture");
    }
    for (const h of p.hide) assert.ok(p.zones.some((z) => (z.props || []).includes(h)), p.id + ": the buddy hides behind " + h + ", which some zone stands up");
    const counts = [], singles = [];
    for (const k of Object.keys(p.finds)) {
      assert.ok(inZones.has(k), p.id + ": the list may ask for " + k + ", so a zone must hold it");
      assert.ok(!D.KINDS[k].prop, p.id + ": scenery is never asked for (" + k + ")");
      if (p.finds[k] === "count") { counts.push(k); assert.ok(D.KINDS[k].many, k + " is counted, so it needs a plural"); }
      else singles.push(k);
    }
    assert.ok(counts.length >= 3 && singles.length >= 6, p.id + ": enough to vary the list (" + counts.length + " to count, " + singles.length + " single)");
  }
});

test("a place never holds two kinds a child would call by the same word (so a spoken name points at one picture)", () => {
  for (const p of D.PLACES) {
    const seen = new Map();
    const kinds = new Set();
    for (const z of p.zones) for (const k of Object.keys(z.kinds || {}).concat(z.props || [], z.fixed || [])) kinds.add(k);
    for (const k of kinds) {
      const w = D.KINDS[k].say;
      assert.ok(!seen.has(w) || L.groupOf(seen.get(w)) === L.groupOf(k), p.id + ': "' + w + '" names both ' + seen.get(w) + " and " + k);
      seen.set(w, k);
    }
  }
});

test("NOTHING FLOATS: over the sky or a wall there is only what flies, or what stands on a shelf; nobody stands on a roof; and what stands on a line stands up straight", () => {
  // where the ground of a picture starts: its first floor, lawn or water from edge to edge
  const ground = (p) => Math.min(...p.ground.filter((g) => ["floor", "lawn", "water", "field", "rect"].includes(g[0]) && g[1] === 0 && g[2] > 0 && g[3] >= D.W).map((g) => g[2]));
  const WEIGHTLESS = ["space", "sea"]; // where things really do float
  let onShelf = 0, roofs = 0, straight = 0, stood = 0;
  each((p, level, seed, o) => {
    const top = ground(p), lines = p.zones.filter((z) => z.lanes), houses = p.ground.filter((g) => g[0] === "building");
    for (const it of o.items) {
      const k = D.KINDS[it.kind];
      if (it.kind === "buddy" || it.hidden || k.sky || L.FLIERS.includes(it.kind)) continue;
      const feet = it.y + it.size / 2, line = lines.find((z) => z.kinds[it.kind] && L.inZone(z, it.x, it.y));
      if (line && it.role !== "prop") { straight++; assert.equal(it.rot, 0, p.id + ": the " + it.kind + " on a line leans"); }
      if (!WEIGHTLESS.includes(p.id)) {
        if (feet < top) {
          assert.ok(line, p.id + " L" + level + " seed " + seed + ": the " + it.kind + " floats, " + Math.round(top - feet) + " above the ground");
          if (p.ground.some((g) => g[0] === "shelf" && it.x >= g[1] && it.x <= g[1] + g[3] && Math.abs(feet - g[2]) < 12)) onShelf++;
          else assert.fail(p.id + " seed " + seed + ": the " + it.kind + " stands where there is no shelf (" + Math.round(it.x) + ", " + Math.round(feet) + ")");
        } else stood++;
      }
      for (const [, x, y, w, h] of houses) if (it.x > x && it.x < x + w) { roofs++; assert.ok(feet > y + h - 12, p.id + " L" + level + " seed " + seed + ": the " + it.kind + " stands on a building, not in front of it"); }
    }
  });
  assert.ok(onShelf > 200 && roofs > 1000 && straight > 1000 && stood > 50000, "fixture: " + [onShelf, roofs, straight, stood]);
});

test("writing and clock faces are never shown backwards, and other things do turn round", () => {
  let read = 0, turned = 0;
  each((p, level, seed, o) => { for (const it of o.items) { if (it.kind === "buddy") continue; if (D.KINDS[it.kind].reads) { read++; assert.equal(it.flip, false, p.id + ": the " + it.kind + " reads backwards"); } else if (it.flip) turned++; } });
  assert.ok(read > 50 && turned > 1000, read + " to read, " + turned + " turned round");
});

test("FAIR: each find is in the picture exactly as often as the list says, nothing else of its group is, and the buddy is there once", () => {
  let pictures = 0;
  each((p, level, seed, o) => {
    pictures++;
    const tag = p.id + " L" + level + " seed " + seed;
    assert.equal(o.list.length, 4, tag + ": two finds, one count, the buddy");
    assert.equal(o.list[o.list.length - 1].kind, "buddy", tag + ": the buddy comes last");
    const groups = o.list.filter((e) => e.kind !== "buddy").map((e) => L.groupOf(e.kind));
    assert.equal(new Set(groups).size, groups.length, tag + ": the list never asks for two of one group");
    const counted = o.list.filter((e) => e.n > 1);
    assert.equal(counted.length, 1, tag + ": exactly one thing to count");
    const [lo, hi] = D.LEVELS[level].count;
    assert.ok(counted[0].n >= lo && counted[0].n <= hi, tag + ": the count fits the level");
    for (const e of o.list) {
      if (e.kind === "buddy") { assert.equal(o.items.filter((it) => it.role === "buddy").length, 1, tag + ": one buddy"); continue; }
      const same = o.items.filter((it) => L.groupOf(it.kind) === L.groupOf(e.kind));
      if (e.clue) {
        // a clue hunt: the one it asks for, and one or two of the SAME thing
        // that do not fit the clue — the clue picks out exactly one
        assert.ok(D.LEVELS[level].clue, tag + ": no clue before its level");
        const finds = same.filter((it) => it.role === "find"), decoys = same.filter((it) => it.role === "decoy");
        assert.equal(finds.length, 1, tag + ": one " + e.kind + " fits the clue");
        assert.equal(finds[0].art, e.art, tag + ": …and it is the card's picture");
        assert.ok(decoys.length >= 1 && decoys.length <= D.CLUES.decoys, tag + ": " + decoys.length + " that do not");
        assert.equal(decoys.length + 1, same.length, tag + ": nothing else of its group");
        assert.ok(L.clueHolds(p, o.items, e), tag + ": the clue (" + e.clue.word + ") is TRUE of exactly one");
        continue;
      }
      assert.equal(same.length, e.n, tag + ": " + e.kind + " is in the picture " + same.length + " times, the list says " + e.n);
      assert.ok(same.every((it) => it.role === "find" && it.kind === e.kind), tag + ": every " + e.kind + " is one of the finds");
      assert.ok(same.every((it) => it.art === e.art), tag + ": every " + e.kind + " is the SAME picture as its card");
    }
  });
  assert.ok(pictures >= 250, "laid out " + pictures + " pictures");
});

test("CLUE hunts: most harder pictures ask for one thing with a position or colour word; the clue is true of exactly one, the decoys plainly not; a colour clue's shirts are three different named colours", () => {
  let pics = 0, clued = 0;
  const types = {};
  each((p, level, seed, o) => {
    const c = o.list.filter((e) => e.clue);
    assert.ok(c.length <= 1, "at most one clue a picture");
    if (!D.LEVELS[level].clue) { assert.equal(c.length, 0, p.id + ": no clue on level " + level); assert.equal(o.items.filter((it) => it.role === "decoy").length, 0, "no decoys without a clue"); return; }
    pics++;
    if (!c.length) return;
    clued++;
    const e = c[0];
    types[e.clue.type] = (types[e.clue.type] || 0) + 1;
    assert.ok(!D.KINDS[e.kind].sky && e.n === 1, p.id + ": a clue asks for ONE thing on the ground");
    if (e.clue.type === "colour") {
      const same = o.items.filter((it) => it.kind === e.kind);
      const shirts = same.map((it) => it.art.split("~")[1]);
      assert.equal(new Set(shirts).size, shirts.length, p.id + ": every " + e.kind + " wears a different shirt");
      for (const sh of shirts) assert.ok(D.CLUES.colours[sh], p.id + ": shirt " + sh + " has a plain colour name");
      assert.ok(D.CLUES.colourKinds.indexOf(e.kind) >= 0, p.id + ": " + e.kind + "'s shirt really changes");
    } else {
      assert.match(e.clue.word, /^(under|on|next to) the [a-z ]+$/, "a position word and a thing: " + e.clue.word);
      // the decoys are not merely outside the clue: they are plainly far
      const marks = L.anchors(p, o.items).filter((a) => a.say === e.clue.say);
      assert.ok(marks.length >= 1, p.id + ": the " + e.clue.say + " is in the picture");
      for (const it of o.items.filter((x) => x.role === "decoy")) for (const a of marks) {
        const d = Math.hypot(it.x - a.x, it.y + it.size / 2 - a.foot);
        assert.ok(d > a.w / 2 + it.size * 0.7 + L.FAR - 0.01, p.id + ": a decoy " + it.kind + " stands well away from every " + a.say);
      }
    }
  });
  assert.ok(clued / pics >= 0.85, "most harder pictures carry a clue (" + clued + "/" + pics + ")");
  for (const t of ["under", "next", "on", "colour"]) assert.ok(types[t] >= 10, "clues of every kind turn up: " + t + " " + (types[t] || 0));
});

test("HIDING INSIDE: on the harder levels one thing hides in a piece of scenery big enough to hold it; a tap cannot reach it until it is out, and out it shows like any find", () => {
  let pics = 0, hid = 0;
  each((p, level, seed, o) => {
    const inside = o.items.filter((it) => it.inside);
    if (!D.LEVELS[level].inside) { assert.equal(inside.length, 0, p.id + ": nothing hides before its level"); return; }
    pics++;
    if (!inside.length) return;
    hid++;
    assert.equal(inside.length, 1, "one thing a picture");
    const it = inside[0], i = o.items.indexOf(it);
    assert.ok(it.hidden && it.role === "find", "it is a hidden find");
    const e = o.list.find((x) => x.kind === it.kind);
    assert.ok(e && e.n === 1 && !e.clue && e.inside, p.id + ": the list knows " + it.kind + " is inside a " + e.inside);
    assert.ok(!p.zones.some((z) => z.lanes && z.kinds[it.kind]), p.id + ": what drives on a road never hides in a tree");
    const b = o.items.findIndex((x) => x.holds);
    assert.ok(b >= 0, p.id + ": the scenery that holds it");
    assert.equal(L.heldBy(o.items, b), i, p.id + ": heldBy finds it");
    assert.ok(o.items[b].size >= it.size * 1.4, p.id + ": the box is big enough");
    assert.ok(i > b, "out, it is drawn in front of its box");
    assert.ok(L.visibleFrac(o.items, i) >= 0.78, p.id + ": out, it shows");
    // a tap where it is lands on the box, never on it
    assert.notEqual(L.hitTest(o.items, it.x, it.y, 0), i, p.id + ": hidden, it cannot be tapped");
    const buddy = o.items.find((x) => x.role === "buddy");
    assert.ok(!(Math.hypot(o.items[b].x - buddy.x, o.items[b].y - buddy.y) < L.rOf(o.items[b]) + L.rOf(buddy)), p.id + ": never the buddy's hiding place");
  });
  assert.ok(hid / pics >= 0.7, "most harder pictures hide something (" + hid + "/" + pics + ")");
});

test("a STORY's friends are Josh's own friends, and every new line is words", () => {
  const C = require("../scripts/content.js");
  const names = (C.FRIENDS || []).map((f) => f.name);
  for (const f of D.FRIENDS) assert.ok(names.indexOf(f) >= 0, f + " is one of his friends");
  const lines = [D.SAY.clue("dog", "under the tree"), D.SAY.decoy("the dog"), D.SAY.popped("dog", "tent"), D.SAY.storyStart("River", "the dog"),
    D.SAY.storyNext("River", "x"), D.SAY.storyCount("River", "3 x"), D.SAY.storyBuddy("River", "Spidey"), D.SAY.storyEnd("River"), D.SAY.notYet, D.SAY.night, D.SAY.lightsOn];
  for (const l of lines) assert.ok(!EMOJI.test(l), "no picture in: " + l);
  for (const l of lines) assert.ok(!/\b(he|she|his|her)\b/i.test(l), "no pronoun guessed for a friend: " + l);
});

test("FAIR: every find shows (nothing in front covers more than a little of it), the buddy peeks by the level's share, and all of it is inside the picture", () => {
  let worstFind = 1, buddyLo = 1, buddyHi = 0;
  each((p, level, seed, o) => {
    const tag = p.id + " L" + level + " seed " + seed;
    o.items.forEach((it, i) => {
      assert.ok(it.x - it.size / 2 >= -0.5 && it.x + it.size / 2 <= D.W + 0.5, tag + ": " + it.kind + " inside left/right");
      assert.ok(it.y - it.size / 2 >= -0.5 && it.y + it.size / 2 <= p.h + 0.5, tag + ": " + it.kind + " inside top/bottom");
      if (it.role === "find") {
        const v = L.visibleFrac(o.items, i);
        worstFind = Math.min(worstFind, v);
        assert.ok(v >= 0.78, tag + ": the " + it.kind + " shows only " + v.toFixed(2));
      }
      if (it.role === "buddy") {
        const v = L.visibleFrac(o.items, i);
        buddyLo = Math.min(buddyLo, v); buddyHi = Math.max(buddyHi, v);
        const [lo, hi] = D.LEVELS[level].buddy;
        assert.ok(v >= lo - 0.02, tag + ": the buddy shows only " + v.toFixed(2) + " (the level asks " + lo + ")");
        assert.ok(v <= hi + 0.08, tag + ": the buddy is not hiding at all (" + v.toFixed(2) + ")");
        const behind = o.items.slice(i + 1).some((o2) => o2.role === "prop" && Math.hypot(o2.x - it.x, o2.y - it.y) < L.rOf(o2) + L.rOf(it));
        assert.ok(behind, tag + ": the buddy peeks out from BEHIND scenery");
      }
    });
  });
  // the measurement is real: the buddy really is partly hidden
  assert.ok(buddyLo < 0.6 && buddyHi > 0.6, "the buddy's share ranges with the level (" + buddyLo.toFixed(2) + ".." + buddyHi.toFixed(2) + ")");
});

test("a picture is BUSY: the levels add things, and the same seed always gives the same picture", () => {
  for (const p of D.PLACES) {
    const n = LEVELS.map((level) => SEEDS.reduce((a, seed) => a + lay(p.id, seed, level).items.length, 0) / SEEDS.length);
    assert.ok(n[0] >= 60, p.id + ": a busy picture (" + n[0].toFixed(0) + " things on level 0)");
    for (let i = 1; i < n.length; i++) assert.ok(n[i] > n[i - 1], p.id + ": level " + i + " is busier than " + (i - 1));
    const a = JSON.stringify(L.layout(p.id, { seed: 99, level: 1 }));
    assert.equal(JSON.stringify(L.layout(p.id, { seed: 99, level: 1 })), a, p.id + ": deterministic");
    assert.notEqual(JSON.stringify(L.layout(p.id, { seed: 100, level: 1 })), a, p.id + ": another seed, another picture");
  }
});

test("TRICKY levels: shadows from the fourth picture, look-alikes from the fifth — every look-alike a real thing of ANOTHER name, from its own place, crowding round what he is after", () => {
  const shadowAt = D.LEVELS.findIndex((l) => l.shadow);
  const likeAt = D.LEVELS.findIndex((l) => l.like);
  assert.ok(shadowAt >= 3 && likeAt > shadowAt, "the easy levels stay easy; shadows come first, then look-alikes");
  // the pairs: real kinds, never scenery, never the same group (a look-alike
  // of the same group would be a second right answer)
  for (const [k, likes] of Object.entries(D.LIKE)) {
    assert.ok(D.KINDS[k] && !D.KINDS[k].prop, "LIKE: " + k + " is a findable kind");
    for (const x of likes) {
      assert.ok(D.KINDS[x] && !D.KINDS[x].prop, "LIKE: " + k + " -> " + x + " is a kind");
      assert.notEqual(L.groupOf(x), L.groupOf(k), "LIKE: " + k + " and " + x + " share a group, so " + x + " would also be right");
    }
  }
  let pics = 0, withLikes = 0;
  for (const p of D.PLACES) {
    const has = new Set();
    for (const z of p.zones) for (const k of Object.keys(z.kinds || {})) has.add(k);
    let mine = 0;
    for (const seed of SEEDS) {
      const o = lay(p.id, seed, likeAt);
      const want = new Set(o.list.map((e) => L.groupOf(e.kind)));
      const likes = o.items.filter((it) => it.like);
      pics++;
      if (likes.length) withLikes++;
      mine += likes.length;
      for (const it of likes) {
        assert.ok(has.has(it.kind), p.id + ": a look-alike " + it.kind + " belongs to this place");
        assert.ok(!want.has(L.groupOf(it.kind)), p.id + ": a look-alike is never of a group the list asks for");
        assert.ok((D.LIKE[it.like] || []).indexOf(it.kind) >= 0, p.id + ": " + it.kind + " is a look-alike of " + it.like);
      }
      // and on the levels below, none
      assert.equal(lay(p.id, seed, likeAt - 1).items.filter((it) => it.like).length, 0, p.id + ": no look-alikes before their level");
    }
    assert.ok(mine / SEEDS.length >= 1.2, p.id + ": look-alikes really turn up (" + (mine / SEEDS.length).toFixed(1) + " a picture)");
  }
  assert.ok(withLikes / pics >= 0.8, "most tricky pictures have look-alikes (" + withLikes + "/" + pics + ")");
});

test("a tap: the topmost body under the finger, else the nearest within reach, else nothing", () => {
  const items = [
    { kind: "a", x: 100, y: 100, size: 100 },
    { kind: "b", x: 140, y: 100, size: 100 },   // in front, overlapping
  ];
  assert.equal(L.hitTest(items, 120, 100, 0), 1, "where both cover, the one in FRONT");
  assert.equal(L.hitTest(items, 70, 100, 0), 0, "where only the back one covers, the back one");
  assert.equal(L.hitTest(items, 100, 160, 0), -1, "an empty corner of a box is not the thing");
  assert.equal(L.hitTest(items, 100, 160, 20), 0, "…but a finger just beside it still gets it");
  assert.equal(L.hitTest(items, 400, 400, 20), -1, "far away is nothing");
  // in real pictures, a tap on a find's centre (or the buddy's top) lands on it
  let tried = 0;
  for (const p of D.PLACES) for (const seed of SEEDS.slice(0, 4)) {
    const o = lay(p.id, seed, 2);
    o.items.forEach((it, i) => {
      if (it.role !== "find" && it.role !== "buddy") return;
      if (it.hidden) return;                   // inside scenery: its box is tapped (HIDING INSIDE)
      // a point on the visible part of its body
      const R = L.rOf(it);
      let hit = false;
      for (let gy = -3; gy <= 3 && !hit; gy++) for (let gx = -3; gx <= 3 && !hit; gx++) {
        const x = it.x + (gx / 3) * R * 0.9, y = it.y + (gy / 3) * R * 0.9;
        if (L.hitTest(o.items, x, y, 0) === i) hit = true;
      }
      tried++;
      assert.ok(hit, p.id + " seed " + seed + ": the " + it.kind + " can be tapped somewhere on it");
    });
  }
  assert.ok(tried > 100, "checked " + tried + " finds");
});

test("a finger a little off still gets what he is after: a tap on the buddy (or a find) PEEKING OUT from behind scenery is meant for him, not the tree in front", () => {
  // Measured on Josh's iPhone 17 Pro (the picture is ~370px across), 8px-off
  // taps on the buddy landed on the tree he hides behind about half the time
  // ("That's a tree.") — while he could plainly see the buddy there.
  const tree = { kind: "tree", role: "prop", x: 100, y: 100, size: 120 };
  const buddy = { kind: "buddy", role: "buddy", x: 130, y: 70, size: 60 };
  const items = [buddy, tree];                // the tree is in FRONT of him
  const want = (j) => items[j].role === "buddy";
  const at = (x, y) => L.peekThrough(items, L.hitTest(items, x, y, 0), x, y, want);
  assert.equal(L.hitTest(items, 120, 80, 0), 1, "fixture: the tree in front takes this tap");
  assert.equal(at(120, 80), 0, "…but it lands on the buddy's body, so it is the buddy");
  assert.equal(at(70, 130), 1, "a tap on the tree away from him is still the tree");
  assert.equal(L.peekThrough(items, 1, 120, 80, () => false), 1, "once he is found (not wanted), the tree is the tree");
  assert.equal(L.peekThrough(items, 0, 120, 80, want), 0, "a tap on a thing that is not scenery is left alone");
  const hid = [{ ...buddy, hidden: true }, tree];
  assert.equal(L.peekThrough(hid, 1, 120, 80, (j) => hid[j].role === "buddy"), 1, "a thing hidden INSIDE scenery is never reached through it");
  // and over every real picture: taps 8px off a find or the buddy reach it
  const VIEW = 370, k = D.W / VIEW, TOL = 22 * k, ERR = 8 * k;
  let tot = 0, miss = 0;
  for (const p of D.PLACES) for (const level of LEVELS) for (const seed of SEEDS.slice(0, 4)) {
    const its = lay(p.id, seed, level).items;
    const w = (j) => its[j].role === "find" || its[j].role === "buddy";
    its.forEach((it, i) => {
      if (!w(i) || it.hidden) return;
      for (let a = 0; a < 8; a++) {
        const x = it.x + Math.cos(a * Math.PI / 4) * ERR, y = it.y + Math.sin(a * Math.PI / 4) * ERR;
        tot++; if (L.peekThrough(its, L.hitTest(its, x, y, TOL), x, y, w) !== i) miss++;
      }
    });
  }
  assert.ok(tot > 10000, "fixture: " + tot + " taps tried");
  assert.ok(miss / tot < 0.02, "an 8px-off tap misses what he aimed at " + (miss / tot * 100).toFixed(1) + "% of the time");
});

test("the pictures: every place's sheet holds exactly the things its pictures can show, each in a square of its own, and the album every sticker", () => {
  const tool = fs.readFileSync(path.join(__dirname, "..", "tools", "seek-people.py"), "utf8");
  const list = (n) => [...new RegExp("^" + n + " = \\[([\\s\\S]*?)\\]$", "m").exec(tool)[1].matchAll(/\("(\w+)", /g)].map((m) => m[1]);
  // the people: one sheet, in the order the tool draws them; a crowd's by shirt, anybody else's by skin tone
  const people = list("CROWD").concat(list("SELF"), list("HATS")), first = {};
  let n = 0;
  for (const k of people) { first[k] = n; n += L.inCrowd(k) ? L.SHIRTS : D.TONES.length; }
  assert.deepEqual(P.FOLK, first, "where each person's pictures start");
  assert.deepEqual(people.slice().sort(), Object.keys(D.KINDS).filter((k) => D.KINDS[k].tone).sort(), "everybody with a skin tone is drawn");
  assert.ok(n <= P.SHAPE.folk[1] * P.SHAPE.folk[2] && n > P.SHAPE.folk[1] * (P.SHAPE.folk[2] - 1), "…and fits the sheet");
  assert.deepEqual(Object.keys(P.AT), D.PLACES.map((p) => p.id), "a sheet a place");
  for (const p of D.PLACES) {
    const mine = L.kindsIn(p.id), at = P.AT[p.id], [, cols, rows] = P.SHAPE[p.id], taken = new Set();
    assert.deepEqual(Object.keys(at).sort(), mine.filter((k) => !(k in P.FOLK)), p.id + ": exactly the things it can show (run tools/seek-sheets.py)");
    for (const k in at) {
      const [x, y, m] = at[k];
      assert.equal(m, D.KINDS[k].size >= 138 ? 2 : 1, p.id + ": " + k + " has the dots it is drawn at");
      assert.ok(x >= 0 && y >= 0 && x + m <= cols && y + m <= rows, p.id + ": " + k + " is on the sheet");
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const c = (x + i) + "," + (y + j); assert.ok(!taken.has(c), p.id + ": " + k + " shares a square"); taken.add(c); }
    }
    const emoji = mine.map((k) => D.KINDS[k].art);
    assert.equal(new Set(emoji).size, emoji.length, p.id + ": no two things stand in as the same emoji");
    // …whatever the level and the picture
    for (let level = 0; level < D.LEVELS.length; level++) for (let seed = 1; seed <= 6; seed++) {
      for (const it of lay(p.id, seed, level).items) if (it.role !== "buddy") assert.ok(mine.includes(it.kind), p.id + ": " + it.kind + " is on its sheet");
    }
  }
  assert.deepEqual(P.ALBUM, L.albumKinds(), "the album's stickers, in its own order");
  assert.ok(P.ALBUM.length <= P.SHAPE.album[1] * P.SHAPE.album[2], "…and they fit");
});

test("the furniture: every bench, house and stall of the ground has a picture of its own, standing where its drawing does", () => {
  const used = {}, tool = fs.readFileSync(path.join(__dirname, "..", "tools", "seek-set.py"), "utf8");
  for (const p of D.PLACES) for (let seed = 1; seed <= 5; seed++) {
    const svg = L.groundSvg(p.id, seed);
    for (const m of svg.matchAll(/<g data-set="([^"]*)" data-at="([^"]*)">/g)) {
      const [x, y, w, h] = m[2].split(" ").map(Number), pic = P.SET[m[1]];
      assert.ok(pic, p.id + ": no picture of a " + m[1] + " (run tools/seek-sheets.py)");
      assert.ok([x, y, w, h].every(Number.isFinite) && (w > 0 || h > 0), p.id + ": " + m[0]);
      const wide = w || h * pic[2] / pic[3], tall = h || wide * pic[3] / pic[2];
      assert.ok(x > -60 && x < D.W + 60 && y > 0 && y - tall < p.h, p.id + ": the " + m[1] + " is in the picture");
      // a picture that is told both its sides is not pulled out of shape
      if (w && h) assert.ok(Math.abs(Math.log(wide / tall / (pic[2] / pic[3]))) < 0.35, p.id + ": the " + m[1] + " keeps its shape");
      used[m[1]] = true;
    }
    // every kind of piece we have a model of is told apart from the drawn ones
    for (const g of p.ground) if (["bench", "lamp", "bush", "tree", "bed", "building", "marketstall", "rocks", "fence", "kelp", "reef"].includes(g[0])) assert.ok(svg.includes("data-set="), p.id + ": its " + g[0]);
  }
  assert.deepEqual(Object.keys(P.SET).sort(), Object.keys(used).sort(), "nothing on the sheet that no picture uses");
  const order = [.../^ORDER = \{([\s\S]*?)^\}/m.exec(tool)[1].matchAll(/: "([^"]+)"/g)].flatMap((m) => m[1].split(" "));
  assert.deepEqual(order.slice().sort(), Object.keys(P.SET).sort(), "the tool draws exactly these");
  const all = Object.entries(P.SET);
  all.forEach(([a, [x, y, w, h]], i) => {
    assert.ok(x >= 0 && y >= 0 && x + w <= P.SIZE[0] && y + h <= P.SIZE[1], a + " is on the sheet");
    all.slice(i + 1).forEach(([b, r]) => assert.ok(x + w <= r[0] || r[0] + r[2] <= x || y + h <= r[1] || r[1] + r[3] <= y, a + " and " + b + " share dots"));
  });
  // the five houses: the tool's own list is the town's
  const homes = [.../^HOMES = \((.*)\)$/m.exec(tool)[1].matchAll(/\((\d+), (\d+), "(#\w+)", "(#\w+)", (True|False)\)/g)].map((m) => [+m[1], +m[2], m[3], m[4], m[5] === "True"]);
  const town = L.placeOf("town").ground.filter((g) => g[0] === "building").map((g) => [g[3], g[4], g[5], g[6], g[7] === "peak"]);
  assert.deepEqual(homes, town, "the houses are the ones the town asks for");
  const stalls = new Set(D.PLACES.flatMap((p) => p.ground.filter((g) => g[0] === "marketstall").map((g) => g[4]))), awnings = /^COLOURS = \((.*)\)$/m.exec(tool)[1].match(/#\w+/g);
  for (const c of stalls) assert.ok(awnings.includes(c), "a stall's awning is " + c);
});

test("🏞️ the ground is ONE picture a place, built from the page's own list: as tall as the place, and every piece of a place is either drawn by the tool, a picture of its own, or hangs in the air", () => {
  const S = require("../scripts/seek-scenery.js"), T = require("../scripts/toys.js"), py = fs.readFileSync(path.join(__dirname, "..", "tools", "seek-ground.py"), "utf8");
  assert.deepEqual(Object.keys(T.SHEETS).filter((i) => /^sg-/.test(i)).sort(), D.PLACES.map((p) => "sg-" + p.id).sort(), "a ground for every place, and for nobody else");
  for (const p of D.PLACES) assert.deepEqual([T.SHEETS["sg-" + p.id].w, T.SHEETS["sg-" + p.id].h], [D.W * 1.5, p.h * 1.5], p.id + ": a dot and a half to a unit, the whole place");
  assert.equal(+/^U, EL, SCALE = 30, G\.EL, ([\d.]+)/m.exec(py)[1], 1.5);
  assert.deepEqual([.../^KIT = \{([\s\S]*?)^\}/m.exec(py)[1].matchAll(/^    "(\w+)": dict\(/gm)].map((m) => m[1]).sort(), D.PLACES.map((p) => p.id).sort(), "the tool knows every place");
  assert.ok(/seek-data\.js/.test(py), "…and reads what is where from the page's own list");
  // what the tool leaves to the page is exactly what the page still draws over the picture
  const left = /^SKIP = set\("([^"]+)"/m.exec(py)[1].split(" ");
  assert.deepEqual([...left].sort(), S.PIECES.concat(S.AIR).sort(), "nothing is drawn twice, and nothing by nobody");
  const drawn = /^HANDLE = .* in "([^"]+)"\.split/m.exec(py)[1].split(" ").concat([...py.matchAll(/^HANDLE\["(\w+)"\]/gm)].map((m) => m[1]));
  for (const p of D.PLACES) {
    assert.deepEqual(p.marks || [], [], p.id + ": a scattered mark would only be in the old drawing");
    for (const g of p.ground) {
      const svg = S.draw(g, L.rng(1)), by = left.includes(g[0]);
      if (by) assert.ok(/^(<g data-(set|air)="[^"]*"[^>]*>[\s\S]*<\/g>)+$/.test(svg), p.id + ": the " + g[0] + " says it stands over the picture");
      else assert.ok(!/data-(set|air)=/.test(svg), p.id + ": the " + g[0] + " is the ground itself, and steps aside");
      if (!by && !["rect", "ellipse", "path", "glow"].includes(g[0])) assert.ok(drawn.includes(g[0]), p.id + ": the tool draws a " + g[0]);
    }
  }
});

test("the ground: one flat svg per picture — no ids, no filters, no gradients (nothing to collide with another svg on the page) — and every mark kind a place uses is drawn", () => {
  for (const p of D.PLACES) {
    const g = L.groundSvg(p.id, 5);
    assert.ok(!/\sid=/.test(g) && !/<filter|Gradient/.test(g), p.id + ": a flat drawing");
    for (const m of p.marks || []) assert.ok(L.MARK[m[0]], p.id + ": mark kind " + m[0] + " has a drawing");
    assert.equal(L.groundSvg(p.id, 5), g, p.id + ": the same seed draws the same ground");
  }
});

test("a WORLD, not a backdrop (the owner, 2026-11-24): every place is built from set pieces — paths, ponds, buildings, benches, beds, stalls, rails — with detail scattered over it, and its things are a crowd of small ones", () => {
  const S = require("../scripts/seek-scenery.js");
  const FLAT = new Set(["rect", "ellipse", "path"]);
  for (const p of D.PLACES) {
    const pieces = p.ground.filter((g) => !FLAT.has(g[0]));
    for (const g of p.ground) assert.ok(S.kinds.indexOf(g[0]) >= 0, p.id + ": unknown set piece " + g[0]);
    assert.ok(pieces.length >= 5, p.id + ": at least five set pieces build its world (" + pieces.length + ")");
    assert.ok(new Set(pieces.map((g) => g[0])).size >= 3, p.id + ": of at least three kinds");
    const svg = L.groundSvg(p.id, 5);
    const shapes = (svg.match(/<(rect|circle|ellipse|path|polygon|line) /g) || []).length;
    assert.ok(shapes >= 200, p.id + ": the world is DETAILED — " + shapes + " shapes, not a few flat bands");
    for (const g of pieces) assert.ok(S.draw(g, L.rng(1)).length > 0, p.id + ": " + g[0] + " draws something");
    const n = SEEDS.slice(0, 4).reduce((a, seed) => a + lay(p.id, seed, 0).items.length, 0) / 4;
    assert.ok(n >= 110, p.id + ": a crowd of things (" + n.toFixed(0) + " on level 0)");
  }
  // every set piece the library offers is used somewhere (none dead)
  const used = new Set();
  for (const p of D.PLACES) for (const g of p.ground) used.add(g[0]);
  for (const k of S.kinds) if (!FLAT.has(k)) assert.ok(used.has(k), "set piece " + k + " is used by some place");
});

test("things stand IN the world: what lives on a road, rails or a runway stands on a lane line; a little scene is set where the world is built for it", () => {
  let laned = 0;
  for (const p of D.PLACES) {
    for (const seed of SEEDS.slice(0, 4)) {
      const o = lay(p.id, seed, 2);
      const want = new Set(o.list.map((e) => L.groupOf(e.kind)));
      for (const z of p.zones) {
        if (z.lanes) {
          for (const it of o.items) {
            if (it.role === "prop" || !L.inZone(z, it.x, it.y) || !z.kinds[it.kind]) continue;
            const feet = it.y + it.size / 2;
            const d = Math.min(...z.lanes.map((ly) => Math.abs(feet - (ly + it.size * 0.1))));
            assert.ok(d <= it.size * 0.3, p.id + "/" + z.id + ": " + it.kind + " stands on a lane (" + d.toFixed(1) + " off)");
            laned++;
          }
        }
        for (const v of z.at || []) {
          const here = o.items.some((it) => it.fixed && it.kind === v[0] && it.x === v[1] && it.y === v[2]);
          assert.equal(here, !want.has(L.groupOf(v[0])), p.id + ": the " + v[0] + " of a little scene is in place unless the list asks for its group");
        }
      }
    }
  }
  assert.ok(laned >= 50, "lanes are really used (" + laned + ")");
  // a street's buildings all stand on its line: Busy Town's shops used to float in front of the houses
  let built = 0;
  for (const p of D.PLACES) for (const z of p.zones.filter((q) => q.street)) for (const seed of SEEDS.slice(0, 4)) {
    const items = lay(p.id, seed, 1).items;
    for (const k of z.props) {
      const it = items.find((q) => q.kind === k && q.role === "prop");
      assert.ok(Math.abs(it.y + it.size / 2 - z.street) < 0.01, p.id + ": the " + k + " stands on the street, not above it");
      built++;
    }
  }
  assert.ok(built >= 20, "streets are really used (" + built + ")");
});

test("a crowd wears every colour: a shirt has a picture of its own, on a skin tone that goes round with it", () => {
  for (const kind of D.CLUES.colourKinds) for (let sh = 0; sh < L.SHIRTS; sh++) {
    const a = L.personAs(kind, 0, sh);
    assert.ok(a.includes(D.TONES[sh % 3]) && a.endsWith("~" + sh), kind + " " + a);
    assert.equal(L.variantOf(kind, a), sh, "the picture is the shirt's");
    assert.ok(!L.artBase(a).includes("~"), "…and the emoji has no shirt in it");
  }
  D.TONES.forEach((t, i) => { const a = L.personAs("cook", i, 5); assert.ok(a.includes(t) && !a.includes("~")); assert.equal(L.variantOf("cook", a), i, "anybody else's picture is their skin tone's"); });
  // a real picture's people wear several shirts
  const o = L.layout("park", { seed: 11, level: 2 });
  const shirts = new Set(o.items.filter((it) => L.inCrowd(it.kind)).map((it) => L.variantOf(it.kind, it.art)));
  assert.ok(shirts.size >= 4, "a crowd in several colours (" + [...shirts].join(",") + ")");
  // the shirt a clue names is the color its card shows (tools/seek-people.py paints them)
  const paint = /^SHIRTS = \((.*)\)$/m.exec(fs.readFileSync(path.join(__dirname, "..", "tools", "seek-people.py"), "utf8"))[1].match(/#\w{6}/g);
  assert.equal(paint.length, L.SHIRTS);
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  for (const sh in D.CLUES.swatch) assert.ok(Math.hypot(...rgb(paint[sh]).map((v, i) => v - rgb(D.CLUES.swatch[sh])[i])) < 60, D.CLUES.colours[sh] + ": the shirt and the card's dot are one color");
});

test("every line the world says is words, never a picture", () => {
  const lines = [D.SAY.pick, D.SAY.win, D.SAY.look, D.SAY.find("x"), D.SAY.found("x"), D.SAY.foundAll(3, "x"), D.SAY.buddy("x"), D.SAY.that("a x"), D.SAY.album(2, 9), D.SAY.albumEmpty, D.SAY.sticker("x"), D.SAY.ghost("x")];
  for (const k of Object.keys(D.KINDS)) { lines.push(D.KINDS[k].say); if (D.KINDS[k].many) lines.push(D.KINDS[k].many); }
  for (const l of lines) assert.ok(!EMOJI.test(l), "no picture in: " + l);
});

test("every door wears its own picture, and every place has its own name", () => {
  const doors = D.PLACES.map((p) => p.door), names = D.PLACES.map((p) => p.name);
  assert.equal(new Set(doors).size, doors.length, "no two doors share a picture");
  assert.equal(new Set(names).size, names.length, "no two places share a name");
});
