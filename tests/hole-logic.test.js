// 🕳️ Gobble Hole — engine tests (node, no browser). The engine is pure and
// deterministic (a 60Hz fixed step, a seeded RNG, zero DOM), so whole places
// are laid out and PLAYED here headless, exactly as the browser plays them.
// PLAN_GOBBLE.md §8, §9.8 and §14 list what these pin.
//
// Phase 2 (§9): a place is a BIG world — far larger than the screen, which is
// a camera that follows Gobble and pulls back as he grows. Phase 4 (§14, the
// owner's pick of 2026-10-06: "double the levels … the layout and shape of
// the level and challenge should feel different"): twenty-four places, each
// with its own SHAPE (a heart, a spiral, islands, a maze, a music note …) and
// its own CHALLENGE (walls, water, keys, portals, currents, ice, the dark,
// things that ride, boxes that pop, rows that topple). So beside the laws of
// a world worth moving around in, these pin that no place is a reskin of
// another, that every gate really shuts, and that Gobble can never stand
// where the rules say he cannot.

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const DATA = require("../scripts/hole-data.js");
const L = require("../scripts/hole-logic.js");

const { RULES, SCENES } = DATA;
// A picture's top may overhang the world's back edge by TOP_SLACK; nothing
// stands closer to it than EDGE (the engine's own rule, restated).
const topMin = (r) => Math.max(RULES.EDGE, RULES.SPRITE_H * r - RULES.TOP_SLACK);
const tiersOf = (def) => def.tiers.length + 1;   // + the finale
// Every item line of a place, through the engine's own reader (a line is
// [emoji, count, zone?, clump?] or [emoji, count, {options}]).
const itemsOf = (def) => def.tiers.flatMap((t, i) => t.items.map((raw) => ({ ...L.itemOf(raw), tier: i + 1 })));
// The surprises inside the boxes and trees: [emoji, count, tier].
const kidsOf = (def) => itemsOf(def).flatMap((it) => (it.pop || it.shake || []).map((k) => ({ e: k[0], n: k[1], tier: k[2] || 1, box: it.e })));
// A plain bite: tier 1 and nothing special (the starters and the trails are
// made of these — the engine's own rule, restated).
const plain = (it) => it.tier === 1 && !it.zone && !(it.clump > 1) && !it.ride && !it.at && !it.pop && !it.shake && !it.key && !it.lock && !it.solid && !it.chain;
// Where Gobble's centre may stand (the engine's freeAt, restated): on ground
// he can walk, outside the core of every wall of things.
const freeAt = (st, G, x, y) => G.walk(x, y) <= 1e-6 && st.objects.every((o) => !L.activeSolid(st, o) || L.gdist(x, y, o.x, o.y) >= o.r * RULES.CORE - 1e-6);

// Play a run with the greedy bot (the same one the browser hook uses). With
// `check`, every step asserts Gobble stands where he may.
function playOut(st, maxSeconds, check) {
  const log = [];
  const G = check ? L.geomOf(st.id) : null;
  let bad = null;
  while (!st.done && st.t < maxSeconds) {
    if (!st.won) { const tg = L.botTarget(st); if (tg) L.setTarget(st, tg.x, tg.y); }
    L.step(st, L.DT);
    for (const ev of st.events) log.push({ t: st.t, ...ev });
    st.events.length = 0;
    // (a CANNON's flight, §17, is in the air: he may cross water and lava)
    if (G && !bad && !st.fly && !freeAt(st, G, st.hole.x, st.hole.y)) bad = { t: st.t, x: st.hole.x, y: st.hole.y, walk: G.walk(st.hole.x, st.hole.y) };
  }
  if (check) assert.equal(bad, null, st.id + ": Gobble's centre stood where it may not (in water, off the ground or inside a wall): " + JSON.stringify(bad));
  return log;
}
// Park Gobble at a spot (and aim him there), as a test fixture.
function park(st, x, y) { const h = st.hole; h.x = h.tx = x; h.y = h.ty = y; h.vx = h.vy = 0; }
function run(st, seconds, aim) {
  const evs = [];
  const n = Math.round(seconds / L.DT);
  for (let i = 0; i < n; i++) {
    if (aim) L.setTarget(st, aim.x, aim.y);
    L.step(st);
    evs.push(...st.events);
    st.events.length = 0;
  }
  return evs;
}
// Put Gobble at the TOP size: big enough for the finale (what a grow to the
// last level does, without playing there).
function makeTop(st) {
  const top = st.levels.R.length - 1;
  st.hole.level = top; st.hole.R = st.hole.r = st.levels.R[top]; st.hole.xp = st.levels.C[top];
  return top;
}
// ...or any level.
function makeLevel(st, lv) { st.hole.level = lv; st.hole.R = st.hole.r = st.levels.R[lv]; st.hole.xp = st.levels.C[lv]; }

test("the data: SEVENTY-TWO places, five tiers each (six in a GIANT place) plus a finale, every door, picture, district, track and trail present", () => {
  // The owner doubled the places three times (2026-10-01: six became twelve;
  // 2026-10-06: twelve became twenty-four; 2026-10-08: twenty-four became
  // forty-eight), then asked for six more, a web hero's and Halloween's
  // (2026-10-14, §19: fifty-four), then Lantern Land's first six (2026-10-21,
  // §21: sixty), then its second six (batch B: sixty-six), then Hero Night's
  // six everyday heroes (2026-11-21: seventy-two). A place quietly
  // dropped from the data would leave a
  // door-less hole in the journey ▶ walks through. (This floor and the test's
  // name stayed at fifty-four for a release after §21 shipped: a floor that is
  // not raised with the data tolerates exactly the drop it is here to catch.)
  assert.ok(SCENES.length >= 72, "seventy-two places to eat (" + SCENES.length + ")");
  const ids = new Set();
  for (const def of SCENES) {
    const where = def.id;
    assert.ok(!ids.has(def.id), "scene ids are unique: " + def.id);
    ids.add(def.id);
    // five size tiers — or six in a GIANT place (§17): its sixth tier is the
    // shared T6 size, so the tier law still holds, and its finale is bigger
    assert.ok(def.tiers.length === 5 || def.tiers.length === 6, where + " has five size tiers (six if it is a giant place)");
    if (def.tiers.length === 6) {
      assert.ok(def.tiers[5].r[0] >= 19.5 && def.tiers[5].r[1] <= 21, where + ": a giant place's sixth tier is the shared T6 size");
      assert.ok(def.finale.r >= 26, where + ": a giant place builds to a GIANT finale (" + def.finale.r + ")");
    }
    assert.ok(def.finale && def.finale.e && def.finale.r > 0, where + " has a finale");
    assert.ok(def.door && def.name && /^#[0-9a-f]{6}$/i.test(def.color), where + " has a door, a name and a colour");
    assert.ok(Array.isArray(def.backdrop) && def.backdrop.length === 2, where + " has a two-stop backdrop");
    for (let i = 1; i < def.tiers.length; i++) {
      assert.ok(def.tiers[i].r[0] > def.tiers[i - 1].r[1], where + ": tier " + (i + 1) + " is bigger than tier " + i);
    }
    assert.ok(def.finale.r > def.tiers[def.tiers.length - 1].r[1], where + ": the finale is the biggest thing");
    for (const [what, p] of [["the finale's stage", def.finale.at], ["the start", def.start]]) {
      assert.ok(Array.isArray(p) && p[0] > 0 && p[0] < 1 && p[1] > 0 && p[1] < 1, where + ": " + what + " is inside the world");
    }
    // A place may have a world of its own shape (a wide airport, a tall
    // jungle), but never less ground than the default: "make each level even
    // larger" (2026-10-01) — at least twice phase 2's 300 x 420 worlds.
    const { W, H } = L.worldOf(def);
    assert.ok(Number.isFinite(W) && Number.isFinite(H) && W * H >= 2 * 300 * 420 * 0.98, where + ": a big world (" + W + "x" + H + ")");
    const G = L.geomOf(def);   // every shape compiles, and there is ground to stand on
    const items = itemsOf(def);
    // DISTRICTS: every zone an item names exists and has ground to stand on,
    // and every zone is used (a district nothing stands in is a patch of
    // ground that promises a thing and has none) — by an item, or as the
    // ice or a private district
    const zones = def.zones || {};
    for (const it of items) {
      if (!it.zone) continue;
      const Z = G.zone(it.zone);
      assert.ok(Z, where + ": " + it.e + " names a zone that exists (" + it.zone + ")");
      assert.ok(Z.cells.length > 0, where + ": zone " + it.zone + " has ground to stand on");
    }
    const usedZ = new Set(items.map((it) => it.zone).filter(Boolean));
    for (const z of def.private || []) usedZ.add(z);
    if (Array.isArray(def.slide)) for (const z of def.slide) usedZ.add(z);
    for (const z of Object.keys(zones)) assert.ok(usedZ.has(z), where + ": zone " + z + " is used by something");
    // TRACKS: every rider names a track, and every track carries something
    // (a road with no cars on it is a promise the place does not keep)
    const ridden = new Set(items.filter((it) => it.ride).map((it) => it.ride));
    for (const r of ridden) assert.ok(def.tracks && def.tracks[r], where + ": a rider names a track that exists (" + r + ")");
    for (const t of Object.keys(def.tracks || {})) assert.ok(ridden.has(t), where + ": track " + t + " carries something");
    // CLUMPS: a group of 2-5, and a count that comes in whole groups
    for (const it of items) {
      if (!(it.clump > 1)) continue;
      assert.ok(Number.isInteger(it.clump) && it.clump >= 2 && it.clump <= 5, where + ": " + it.e + " clumps in 2s to 5s (" + it.clump + ")");
      assert.equal(it.n % it.clump, 0, where + ": " + it.n + " " + it.e + " come in whole clumps of " + it.clump);
    }
    // TRAILS lead out from the start, each made of a PLAIN tier-1 bite (a
    // spiral has one way out, so one trail; most places have two)
    assert.ok(Array.isArray(def.trails) && def.trails.length >= 1, where + ": a trail of bites leads out from the start");
    for (const tr of def.trails) {
      assert.ok(items.some((it) => it.e === tr.e && plain(it)), where + ": a trail is made of a plain tier-1 bite (" + tr.e + ")");
    }
    // …and there are plain bites for the starters (else the layout places
    // none — Building Site shipped that way, all its tier-1 bites zoned)
    assert.ok(items.some(plain), where + ": there are plain bites for the starters and trails");
    assert.ok(Array.isArray(def.decals) && def.decals.length >= 1, where + ": the ground has a feature to find your way by");
    // KEEP-OUTS: a private zone is a real zone of this place (ground nothing
    // may stand on — lava, the sea, a pond — is a BLOCK)
    for (const z of def.private || []) assert.ok(Array.isArray(zones[z]) && zones[z].length, where + ": private zone " + z + " exists");
    // PORTALS: both ends on ground he can stand on, inside the world
    for (const p of def.portals || []) {
      for (const q of [p.a, p.b]) {
        assert.ok(q[0] > 0 && q[0] < 1 && q[1] > 0 && q[1] < 1, where + ": a portal end is inside the world");
        assert.ok(G.walk(q[0] * W, q[1] * H) <= -RULES.PORTAL_R * 0.5, where + ": a portal end stands on ground (" + q + ")");
      }
    }
    // a place's TUNE (the notes its gulps play, §14.4): real notes
    assert.ok(Array.isArray(def.tune) && def.tune.length >= 4 && def.tune.every((f) => f >= 100 && f <= 2000), where + ": a tune of real notes");
  }
  // every place has its own door picture (two doors wearing one picture is a
  // home screen a non-reader cannot tell apart), its own name and its own
  // finale (the thing the whole place builds to)
  assert.equal(new Set(SCENES.map((d) => d.door)).size, SCENES.length, "every door wears its own picture");
  assert.equal(new Set(SCENES.map((d) => d.name)).size, SCENES.length, "every place has its own name");
  assert.equal(new Set(SCENES.map((d) => d.finale.e)).size, SCENES.length, "every place builds to its own finale");
});

test("each picture belongs to ONE tier in its scene (so a grow's 'now you can eat us!' is true) — the surprises too", () => {
  // The growth meter ends in a PICTURE of the next thing Gobble can eat, and a
  // grow makes the newly edible tier hop. Both lie if one emoji sits in two
  // tiers — a small 🚗 you may eat beside a big 🚗 you may not. (The
  // shop of Shopping Day first had its till trolleys a tier above its aisle
  // trolleys.)
  for (const def of SCENES) {
    const tierOf = new Map();
    const note = (e, tier, what) => {
      const prev = tierOf.get(e);
      assert.ok(prev === undefined || prev === tier, def.id + ": " + e + " is in tier " + prev + " AND tier " + tier + " (" + what + ")");
      tierOf.set(e, tier);
    };
    for (const it of itemsOf(def)) note(it.e, it.tier, "an item");
    for (const k of kidsOf(def)) note(k.e, k.tier, "inside the " + k.box);
    assert.ok(!tierOf.has(def.finale.e), def.id + ": the finale is not also an ordinary thing");
  }
});

test("NOTHING ALIVE gets eaten: no animals, no people (checked by Unicode range, not by a list)", () => {
  // PLAN_GOBBLE.md §1. A list of banned emoji only catches what someone
  // thought of; the Unicode blocks for animals and people catch the next one.
  const ALIVE = [
    [0x1F400, 0x1F43F, "animals"], [0x1F980, 0x1F9AE, "animals"], [0x1F54A, 0x1F54A, "a dove"],
    [0x1F577, 0x1F578, "a spider"], [0x1F466, 0x1F487, "people"], [0x1F574, 0x1F575, "people"],
    [0x1F645, 0x1F64F, "people"], [0x1F6B4, 0x1F6B6, "people"], [0x1F6C0, 0x1F6C0, "a person"],
    // The sports block is NOT all people: 1F3C5-1F3C6 are a medal and a
    // trophy, 1F3C8-1F3C9 two footballs. One coarse range 1F3C2-1F3CC once
    // counted 🏆 and 🏈 as alive (Sports Day caught it); the people in it are
    // the snowboarder, runner and surfer, the rider on a horse, and the
    // swimmer, lifter and golfer.
    [0x1F3C2, 0x1F3C4, "people"], [0x1F3C7, 0x1F3C7, "a rider and a horse"], [0x1F3CA, 0x1F3CC, "people"],
    [0x1F926, 0x1F93E, "people"], [0x1F9CD, 0x1F9DF, "people"],
    [0x1F9B8, 0x1F9B9, "people"], [0x1F385, 0x1F385, "a person"], [0x1F46A, 0x1F46F, "people"],
  ];
  const bad = [];
  for (const def of SCENES) {
    // everything he can eat: the things, the surprises inside them, the
    // trails' bites and the finale (and the door, which wears one of them)
    const pics = [def.door, def.finale.e, ...def.trails.map((t) => t.e), ...itemsOf(def).map((it) => it.e), ...kidsOf(def).map((k) => k.e)];
    for (const e of pics) {
      for (const ch of Array.from(e)) {
        const cp = ch.codePointAt(0);
        const hit = ALIVE.find(([a, b]) => cp >= a && cp <= b);
        if (hit) bad.push(def.id + ": " + e + " (" + hit[2] + ")");
      }
    }
  }
  assert.deepEqual(bad, [], "Gobble must never eat anything alive:\n" + bad.join("\n"));
  // …and the check is not vacuous: it really does catch an animal and a
  // person — and it knows a trophy is a thing, not somebody.
  const alive = (cp) => ALIVE.some(([a, b]) => cp >= a && cp <= b);
  assert.ok(alive(0x1F436), "the scan must know a dog 🐶 is alive");
  for (const cp of [0x1F3C3, 0x1F3C4, 0x1F3C7, 0x1F3CA]) assert.ok(alive(cp), "the scan must know " + String.fromCodePoint(cp) + " is a person");
  for (const cp of [0x1F3C5, 0x1F3C6, 0x1F3C8, 0x1F3C9]) assert.ok(!alive(cp), String.fromCodePoint(cp) + " is a thing, not a person");
});

test("layout: every place fills its world — on ground he can walk, no overlaps, a clear start, nothing squeezed, every thing in its district", () => {
  for (const def of SCENES) {
    const lay = L.layout(def), G = L.geomOf(def);
    const where = def.id;
    const { W, H } = L.worldOf(def);
    assert.deepEqual([lay.W, lay.H], [W, H], where + ": the world is its fixed size — the screen is only a camera onto it");
    assert.equal(lay.relaxed, 0, where + ": every thing found a spot without squeezing");
    assert.equal(lay.zoneMiss, 0, where + ": every zoned thing found a spot in its zone");
    assert.equal(lay.broken, 0, where + ": every clump stood together, every formation on its ground, every surprise by its box");
    assert.equal(lay.objects.length, L.countOf(def), where + ": every thing (and every surprise inside one) is placed");
    // a big world is FULL of things. (Phase 3's rectangles held 360+; a place
    // with water, walls or open sky holds fewer on less ground — the time
    // law in the bot test is what keeps every place a long one.)
    assert.ok(lay.objects.length >= 280, where + ": a big world is full of things (" + lay.objects.length + ")");
    for (const o of lay.objects) {
      if (o.ride) continue;   // a rider is ON its track; the track is a keep-out for everyone else
      // a formation stands exactly where the data says (a gate, a row of
      // dominoes), a starter in its little arc: both on ground; everything
      // else with its whole footprint on ground, EDGE clear of water, walls
      // and the island's edge
      const need = o.finale || o.form || o.starter ? -o.r * 0.6 : -(o.r + RULES.EDGE);
      assert.ok(G.walk(o.x, o.y) <= need + 1e-6, where + ": " + o.e + " stands on ground he can walk (" + G.walk(o.x, o.y).toFixed(2) + " vs " + need.toFixed(2) + ")");
      assert.ok(o.y >= topMin(o.r) - 1e-3 && o.x >= 0 && o.x <= lay.W && o.y <= lay.H, where + ": " + o.e + " is inside the world, its picture on the screen");
      if (!o.starter) {
        assert.ok(L.gdist(o.x, o.y, lay.start.x, lay.start.y) >= RULES.START_CLEAR + o.r - 1e-3, where + ": " + o.e + " keeps clear of Gobble's start");
      }
    }
    const still = lay.objects.filter((o) => !o.ride);
    for (let i = 0; i < still.length; i++) {
      for (let j = i + 1; j < still.length; j++) {
        const p = still[i], q = still[j];
        if (p.form && q.form && p.e === q.e) continue;   // a formation's own members touch (a wall of bricks)
        assert.ok(L.gdist(p.x, p.y, q.x, q.y) >= RULES.SEP * (p.r + q.r) - 1e-3, where + ": " + p.e + " and " + q.e + " overlap");
      }
    }
    // Zoned things stand in their district — checked on the GEOMETRY (the
    // engine's own zone test: a rect, a shape or a stretch of the journey),
    // not on the layout's own counter.
    // (One picture may come in several lines — logs in a clump and one log
    // that is a locked gate — so the count in each district is what is
    // checked: at least as many in it as the lines that put them there.)
    const byPic = new Map();
    for (const it of itemsOf(def)) {
      if (it.ride || it.at) continue;
      if (!byPic.has(it.e)) byPic.set(it.e, []);
      byPic.get(it.e).push(it);
    }
    for (const [e, lines] of byPic) {
      const objs = lay.objects.filter((o) => o.e === e && !o.ride && !o.form && o.par == null);
      for (const z of new Set(lines.map((l) => l.zone).filter(Boolean))) {
        const want = lines.filter((l) => l.zone === z).reduce((s, l) => s + l.n, 0), Z = G.zone(z);
        const inZ = objs.filter((o) => Z.test(o.x, o.y)).length;
        assert.ok(inZ >= want, where + ": " + want + " " + e + " stand in their " + z + " (" + inZ + " do)");
        if (lines.every((l) => l.zone === z)) {
          for (const o of objs) assert.ok(Z.test(o.x, o.y), where + ": " + e + " stands in its " + z + " (at " + o.x.toFixed(1) + "," + o.y.toFixed(1) + ")");
        }
      }
    }
  }
});

test("layout: the finale stands on its stage at the end of the journey, three bites sit right beside Gobble, and TRAILS of bites lead out", () => {
  for (const def of SCENES) {
    const st = L.createGame(def), G = L.geomOf(def);
    const fin = st.objects.find((o) => o.finale);
    const at = def.finale.at;
    assert.ok(Math.abs(fin.x - st.W * at[0]) < 0.01, def.id + ": the finale stands on its stage (x; positions are rounded to 0.001)");
    assert.ok(Math.abs(fin.y - Math.max(st.H * at[1], topMin(fin.r))) < 0.01, def.id + ": …and y");
    assert.ok(G.walk(fin.x, fin.y) <= -fin.r, def.id + ": its whole footprint is on its stage");
    // "far away" is measured by the WALK: at the centre of a spiral or a
    // maze the finale is near the start as the crow flies and a long way
    // round on foot (the old law, "in the far half of the screen", is false
    // for every place whose journey winds)
    assert.ok(G.routeFrac(fin.x, fin.y) >= 0.6, def.id + ": the finale is at the far end of the journey (" + G.routeFrac(fin.x, fin.y).toFixed(2) + ")");
    const starters = st.objects.filter((o) => o.starter);
    assert.equal(starters.length, def.starters, def.id + ": " + def.starters + " starters");
    for (const s of starters) {
      assert.equal(s.tier, 1, def.id + ": a starter is a tier-1 bite");
      assert.ok(L.gdist(s.x, s.y, st.start.x, st.start.y) < 14, def.id + ": a starter sits right beside Gobble");
    }
    // Every trail: bites from a short glide out, each one further along the
    // WALK than the last (round a pond, round a spiral), none skipped,
    // heading where it points.
    let total = 0;
    def.trails.forEach((tr, ti) => {
      const bites = st.objects.filter((o) => o.trail === ti + 1);   // in placement order
      const where = def.id + " trail " + (ti + 1) + " (" + tr.e + ")";
      total += bites.length;
      assert.ok(bites.length >= 4, where + ": at least 4 bites to follow (" + bites.length + ")");
      assert.ok(bites.every((o) => o.e === tr.e && o.tier === 1), where + ": made of its own bite");
      assert.ok(L.gdist(bites[0].x, bites[0].y, st.start.x, st.start.y) < 30, where + ": the first bite is a short glide from the start");
      const along = bites.map((o) => G.routeFrac(o.x, o.y) * G.rdMax);
      for (let i = 1; i < bites.length; i++) {
        assert.ok(along[i] >= along[i - 1] + 4, where + ": bite " + (i + 1) + " is further along the way than bite " + i);
        const gap = Math.hypot(bites[i].x - bites[i - 1].x, bites[i].y - bites[i - 1].y);
        assert.ok(gap <= 1.6 * RULES.TRAIL_STEP, where + ": no bite is skipped (a gap of " + gap.toFixed(1) + ")");
      }
      const to = { x: st.W * tr.to[0], y: st.H * tr.to[1] }, last = bites[bites.length - 1];
      assert.ok(L.gdist(last.x, last.y, to.x, to.y) < L.gdist(st.start.x, st.start.y, to.x, to.y), where + ": it leads toward where it points");
    });
    assert.ok(total >= 8, def.id + ": the trails lay at least 8 bites to follow (" + total + ")");
  }
});

test("layout: a CLUMP stands together — one pass hoovers up the lot", () => {
  for (const def of SCENES) {
    const lay = L.layout(def);
    const groups = new Map();
    for (const o of lay.objects) {
      if (!o.clump) continue;
      if (!groups.has(o.clump)) groups.set(o.clump, []);
      groups.get(o.clump).push(o);
    }
    const want = itemsOf(def).reduce((n, it) => n + (it.clump > 1 ? it.n / it.clump : 0), 0);
    assert.equal(groups.size, want, def.id + ": every clump the data asks for was laid out");
    for (const g of groups.values()) {
      assert.equal(new Set(g.map((o) => o.e)).size, 1, def.id + ": a clump is one kind of thing");
      const k = itemsOf(def).find((it) => it.e === g[0].e && it.clump > 1).clump;
      assert.equal(g.length, k, def.id + ": a clump of " + g[0].e + " has " + k);
      for (const m of g) {
        const link = Math.min(...g.filter((n) => n !== m).map((n) => L.gdist(m.x, m.y, n.x, n.y) / (m.r + n.r)));
        assert.ok(link <= 1.1, def.id + ": " + m.e + " stands with its clump (link " + link.toFixed(3) + ")");
      }
      let spread = 0;
      for (const m of g) for (const n of g) spread = Math.max(spread, L.gdist(m.x, m.y, n.x, n.y) / (m.r + n.r));
      assert.ok(spread <= 1.1 * (k - 1), def.id + ": a clump of " + k + " " + g[0].e + " is one bunch (spread " + spread.toFixed(2) + ")");
    }
  }
});

test("layout: KEEP-OUTS — a private district holds only its own things, and nothing stands on a track, a current, a bridge or a portal", () => {
  // The airport's runways hold only aeroplanes; a train never drives through
  // a house; no sweet floats on the river (unless the river is FOR things); a
  // bridge and a portal's pad stay clear to walk. Checked on the GEOMETRY of
  // the laid-out world, not on the layout's own bookkeeping.
  const seen = { privs: 0, tracks: 0, flows: 0, bridges: 0, portals: 0 };
  const segD = (px, py, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
    return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
  };
  const lineD = (gp, x, y) => {
    if (gp.length === 1) return Math.hypot(x - gp[0][0], y - gp[0][1]);
    let d = Infinity;
    for (let i = 1; i < gp.length; i++) d = Math.min(d, segD(x, y, gp[i - 1], gp[i]));
    return d;
  };
  for (const def of SCENES) {
    const lay = L.layout(def), G = L.geomOf(def);
    const zoneOf = new Map(itemsOf(def).filter((it) => it.zone).map((it) => [it.e, it.zone]));
    for (const z of def.private || []) {
      seen.privs++;
      const Z = G.zone(z);
      const own = lay.objects.filter((o) => !o.finale && zoneOf.get(o.e) === z);
      assert.ok(own.length > 0, def.id + ": the private " + z + " holds its own things");
      const intruders = lay.objects.filter((o) => !o.finale && !o.ride && zoneOf.get(o.e) !== z && Z.test(o.x, o.y));
      assert.deepEqual(intruders.map((o) => o.e + "@" + o.x.toFixed(0) + "," + o.y.toFixed(0)), [], def.id + ": only " + z + " things stand in the " + z);
    }
    // the lines things move along, with how much room each keeps
    const riderR = {};
    for (const o of lay.objects) if (o.ride) riderR[o.ride] = Math.max(riderR[o.ride] || 0, o.r);
    const keeps = [];
    for (const [id, rmax] of Object.entries(riderR)) { keeps.push({ what: "track " + id, gp: G.tracks[id].gp, half: rmax + RULES.KEEP_LANE }); seen.tracks++; }
    for (const f of G.flows) if (!f.things) { keeps.push({ what: "the " + f.look, gp: f.gp, half: f.w / 2 }); seen.flows++; }
    for (const b of G.bridges) { keeps.push({ what: "a bridge", gp: b.gp, half: b.w / 2 + 1 }); seen.bridges++; }
    for (const e of G.ends) { keeps.push({ what: "a portal", gp: [[e.x, e.y / RULES.SQ]], half: RULES.PORTAL_R + 4 }); seen.portals++; }
    for (const o of lay.objects) {
      if (o.ride || o.form || o.starter || o.finale) continue;   // a rider is ON its line; a formation and the starters stand where the data says
      for (const k of keeps) {
        assert.ok(lineD(k.gp, o.x, o.y / RULES.SQ) - k.half >= o.r - 1e-3, def.id + ": " + o.e + " stands clear of " + k.what);
      }
    }
  }
  // not vacuous: the places really have every kind of keep-out
  for (const [k, n] of Object.entries(seen)) assert.ok(n >= 1, "fixture: some place has " + k + " (" + n + ")");
});

test("layout is deterministic, and the screen has NO say in it", () => {
  for (const def of SCENES) {
    assert.deepEqual(L.layout(def), L.layout(def), def.id + ": the same layout every time");
  }
  // phase 1 laid a place out for the screen's aspect; a leftover option must
  // change nothing (a save made on a phone resumes on an iPad)
  for (const def of SCENES) {
    assert.equal(L.hashState(L.createGame(def, { aspect: 1.7 })), L.hashState(L.createGame(def)), def.id + ": no aspect, no screen");
  }
});

test("THE TIER LAW: each tier is edible at exactly its level — too big one level earlier", () => {
  // Level L eats every tier <= L+1. R[L] is DERIVED (biggest of tier L+1 /
  // FIT * HEAD); the law is that tier L+2 does NOT fit yet, so every tier has
  // its "too big — grow first!" moment and growing always unlocks something.
  for (const def of SCENES) {
    const st = L.createGame(def);
    const { R } = st.levels;
    assert.equal(R.length, tiersOf(def), def.id + ": one level per tier (the last eats the finale)");
    for (let lv = 0; lv < R.length; lv++) {
      const inTier = (t) => st.objects.filter((o) => o.tier === t).map((o) => o.r);
      const edible = Math.max(...inTier(lv + 1));
      assert.ok(edible <= R[lv] * RULES.FIT + 1e-9, def.id + ": at level " + lv + " all of tier " + (lv + 1) + " fits");
      if (lv + 2 <= tiersOf(def)) {
        const next = Math.min(...inTier(lv + 2));
        assert.ok(next > R[lv] * RULES.FIT, def.id + ": at level " + lv + " tier " + (lv + 2) + " is still too big");
      }
      if (lv > 0) assert.ok(R[lv] > R[lv - 1], def.id + ": Gobble really grows at level " + lv);
    }
  }
});

test("GROWING is derived: a grow needs GROW_BITES bites of the newest tier — reachable with most of the place still standing", () => {
  for (const def of SCENES) {
    const st = L.createGame(def);
    const { C } = st.levels;
    assert.equal(C[0], 0);
    for (let lv = 1; lv < C.length; lv++) {
      // restated here from the rule, not read back from the engine
      const tier = st.objects.filter((o) => o.tier === lv);
      const mean = tier.reduce((s, o) => s + o.xp, 0) / tier.length;
      const bites = RULES.GROW_BITES[Math.min(lv - 1, RULES.GROW_BITES.length - 1)];
      assert.equal(C[lv], Math.round(C[lv - 1] + bites * mean), def.id + ": level " + lv + " costs " + bites + " bites of tier " + lv);
      assert.ok(C[lv] > C[lv - 1], def.id + ": thresholds increase");
      // at most half of everything edible so far: a missed sweet behind a big
      // thing, or a whole district he never visits, never blocks a grow
      const reachable = st.objects.filter((o) => o.tier <= lv).reduce((s, o) => s + o.xp, 0);
      assert.ok(C[lv] <= 0.5 * reachable, def.id + ": level " + lv + " needs " + C[lv] + " of " + reachable + " reachable");
    }
    // the first "BIGGER!" comes after about six sweets
    assert.equal(RULES.GROW_BITES[0], 6, "fixture: six bites to the first grow");
  }
});

test("the camera's ZOOM and Gobble's SPEED are one curve: he crosses about a screen a second at every size", () => {
  const st = L.createGame("town");
  const top = st.levels.R.length - 1;
  assert.equal(L.zoomScale(st, 0), 1, "no zoom at the start");
  let prev = 0;
  for (let lv = 0; lv <= top; lv++) {
    const z = L.zoomScale(st, lv);
    assert.ok(Math.abs(z - Math.pow(st.levels.R[lv] / st.levels.R[0], RULES.ZOOM)) < 1e-9, "the zoom follows the level's radius (" + lv + ")");
    assert.ok(z > prev, "the view widens with every grow");
    prev = z;
    // screens per second: speed over the view — the same at every size
    const perSec = (RULES.VMAX * z) / L.viewSpan(st, 400, lv);
    assert.ok(Math.abs(perSec - RULES.VMAX / RULES.VIEW0) < 1e-9 && perSec > 0.8 && perSec < 1.5,
      "at level " + lv + " he crosses " + perSec.toFixed(2) + " screens a second");
  }
  // the view widens SLOWER than he grows, so he also grows ON screen
  assert.ok(st.levels.R[top] / st.levels.R[0] > L.zoomScale(st, top) * 1.4, "he grows on screen too");
  // and the engine really moves him at that speed: a long straight trip,
  // measured in one step, at the start and at the top size
  const speed = (lv) => {
    const s = L.createGame("town");
    for (const o of s.objects) o.st = L.GONE;          // an empty road: nothing to stop for
    s.hole.level = lv; s.hole.R = s.hole.r = s.levels.R[lv];
    s.hole.x = s.hole.tx = 60; s.hole.y = s.hole.ty = 300;
    L.setTarget(s, 60 + 200, 300);
    const x0 = s.hole.x;
    L.step(s);
    return (s.hole.x - x0) / L.DT;
  };
  const v0 = speed(0), vt = speed(top);
  assert.ok(Math.abs(v0 - RULES.VMAX) < 1e-6, "at the start he glides at VMAX (" + v0.toFixed(2) + ")");
  assert.ok(Math.abs(vt / v0 - L.zoomScale(st, top)) < 1e-6, "at the top he is faster by exactly the zoom (" + (vt / v0).toFixed(3) + ")");
});

test("the world is far BIGGER than the screen: the camera shows a small part of it, and more as Gobble grows", () => {
  const st = L.createGame("toyroom");
  const top = st.levels.R.length - 1;
  for (const px of [320, 390, 834]) {   // a small phone, a phone, an iPad's short side
    const v0 = L.viewSpan(st, px, 0), vt = L.viewSpan(st, px, top);
    assert.ok(v0 * 4 < st.W, px + "px: at the start the screen shows under a quarter of the world's width (" + v0.toFixed(1) + " of " + st.W + ")");
    assert.ok(vt < st.W, px + "px: even at the top size the world is bigger than the view (" + vt.toFixed(1) + ")");
    // Gobble's share of the screen's short side: a fair size, and growing
    const f0 = (2 * st.levels.R[0]) / v0, ft = (2 * st.levels.R[top]) / vt;
    assert.ok(f0 > 0.1 && f0 < 0.25, px + "px: at the start Gobble is " + (f0 * 100).toFixed(0) + "% of the screen");
    assert.ok(ft > f0 * 1.4 && ft < 0.4, px + "px: at the top he is " + (ft * 100).toFixed(0) + "% — bigger on screen, never filling it");
  }
  // a bigger screen shows MORE world, not a blow-up of the same
  assert.ok(L.viewSpan(st, 834, 0) > L.viewSpan(st, 390, 0) * 1.3, "an iPad shows more of the world than a phone");
  // a junk size never breaks the camera
  for (const junk of [0, -5, NaN, undefined]) assert.ok(Number.isFinite(L.viewSpan(st, junk, 0)), "a junk screen size falls back");
});

test("physics: a thing that fits falls in and is eaten; the hole's xp grows", () => {
  const st = L.createGame("toyroom");
  const o = st.objects.find((ob) => ob.starter);
  const xp0 = st.hole.xp;
  L.setTarget(st, o.x, o.y);
  const seen = new Set();
  for (let i = 0; i < 180 && o.st !== L.GONE; i++) {
    L.step(st);
    for (const ev of st.events) if (ev.id === o.id) seen.add(ev.type);
    st.events.length = 0;
  }
  assert.equal(o.st, L.GONE, "the starter was eaten");
  assert.ok(seen.has("fall") && seen.has("eat"), "it FELL, then was eaten (" + [...seen] + ")");
  assert.ok(st.hole.xp >= xp0 + o.xp, "its xp went to Gobble");
});

test("physics: a thing that is TOO BIG wobbles and says so — it never falls in", () => {
  const st = L.createGame("toyroom");
  const big = st.objects.find((ob) => ob.tier === 3);
  // park Gobble right on top of it
  st.hole.x = st.hole.tx = big.x; st.hole.y = st.hole.ty = big.y;
  let bumps = 0;
  for (let i = 0; i < 240; i++) {
    L.step(st);
    bumps += st.events.filter((e) => e.type === "bump" && e.id === big.id).length;
    st.events.length = 0;
    st.hole.tx = big.x; st.hole.ty = big.y;
  }
  assert.equal(big.st, L.IDLE, "a tier-3 thing never falls into a level-0 Gobble");
  assert.ok(bumps >= 2 && bumps <= 4, "it bumps — throttled, not every frame (" + bumps + " in 4s)");
});

test("physics: the magnet pulls a thing that fits toward the rim (forgiving aim)", () => {
  const st = L.createGame("toyroom");
  const o = st.objects.find((ob) => ob.tier === 1 && !ob.starter);
  const h = st.hole;
  // stand just outside the rim, inside the magnet's reach
  const reach = h.r + o.r + RULES.PULL[0] + h.r * RULES.PULL[1];
  const d = (h.r + reach) / 2;
  h.x = h.tx = o.x - d; h.y = h.ty = o.y;
  const before = L.gdist(o.x, o.y, h.x, h.y);
  L.step(st);
  const after = L.gdist(o.x, o.y, h.x, h.y);
  assert.ok(after < before, "the thing slid toward Gobble (" + before.toFixed(2) + " -> " + after.toFixed(2) + ")");
  assert.ok(o.pull > 0, "it leans in (the renderer tilts it)");
});

test("a greedy bot finishes EVERY place: an instant first gulp, a quick first grow, every grow in order (five, six in a GIANT place), then the finale", () => {
  const wins = [];
  let slurps = 0;
  for (const def of SCENES) {
    const st = L.createGame(def);
    // …and every step of the way his centre stands where it may (never
    // in the water, off the island or inside a wall of things)
    const log = playOut(st, 120, true);
    const where = def.id;
    assert.ok(st.done, where + ": the bot finished the place");
    assert.equal(st.eaten, st.total, where + ": everything was eaten");
    const grows = log.filter((e) => e.type === "grow");
    // one grow per tier: 1..5, and 1..6 in a GIANT place (§17)
    const want = def.tiers.map((_, i) => i + 1);
    assert.deepEqual(grows.map((g) => g.level), want, where + ": grows 1.." + want.length + " in order");
    assert.ok(grows[0].t < 3, where + ": the first grow comes fast (" + grows[0].t.toFixed(1) + "s for the bot)");
    const first = log.find((e) => e.type === "eat");
    assert.ok(first.t < 1.5, where + ": the first gulp is almost instant");
    const win = log.find((e) => e.type === "win");
    assert.ok(win, where + ": eating the finale wins");
    const fin = st.objects.find((o) => o.finale);
    assert.ok(log.find((e) => e.type === "eat" && e.id === fin.id), where + ": the win is the finale going down");
    wins.push(win.t);
    // the SUPER SLURP (§15.6) in real play: it goes off on the way, never
    // after the win, and none is still running once the place is done
    for (const s of log.filter((e) => e.type === "slurp")) {
      assert.ok(s.t <= win.t, where + ": a super slurp went off after the win (" + s.t.toFixed(2) + "s, the win at " + win.t.toFixed(2) + "s)");
      slurps++;
    }
    assert.equal(st.slurpT, 0, where + ": no super slurp is still running when the place is done");
    // "so they take more time" (the owner, 2026-10-01): even this perfect,
    // greedy eater — far quicker than a four-year-old — needs a while. Phase
    // 2's smaller worlds took it 14-25 game-seconds; the bigger ones 25-45.
    assert.ok(win.t >= 20, where + ": a place takes the bot at least 20s to win (" + win.t.toFixed(1) + "s)");
  }
  const mean = wins.reduce((a, b) => a + b, 0) / wins.length;
  assert.ok(mean >= 30, "on average a place takes the bot at least 30s (phase 2: about 20s) — " + mean.toFixed(1) + "s");
  // measured 61 across the 24 places: a real thing that happens in play,
  // not a fixture-only one
  assert.ok(slurps >= 24, "the bot sets off the super slurp in real play — about two a place (" + slurps + " in " + SCENES.length + " places)");
});

test("the win: the VORTEX empties even a big world by itself — no hunt for the last crumb", () => {
  for (const def of SCENES) {
    const st = L.createGame(def);
    const top = makeTop(st);
    // Start Gobble at the TOP size with every gate open (a lock is a wall
    // until its keys are eaten and its buttons pressed) and send him for the
    // finale — round water and walls, through portals — so most of the world
    // is still standing when it goes down: a vortex with nothing left to
    // slurp would prove nothing.
    for (const o of st.objects) if (o.key || o.press) st.unlocked[o.key || o.press] = true;
    const fin = st.objects.find((o) => o.finale);
    const evs = [];
    while (!st.won && st.t < 120) {
      // no run of gulps builds on the way: a super slurp would hoover up a
      // swathe of the place first, and this is about the vortex
      st.combo = 0;
      L.setTarget(st, fin.x, fin.y);
      L.step(st); evs.push(...st.events); st.events.length = 0;
    }
    assert.ok(st.won, def.id + ": won by eating the finale");
    const left = st.objects.filter((o) => o.st !== L.GONE).length;
    assert.ok(left >= st.total * 0.6, def.id + ": most of the world is still standing at the win (" + left + " of " + st.total + ")");
    const tWin = st.t;
    while (!st.done && st.t < tWin + 12) { L.step(st); evs.push(...st.events); st.events.length = 0; }
    assert.ok(st.done, def.id + ": the vortex finished (" + left + " things were left)");
    assert.ok(st.t - tWin < 8, def.id + ": …within a few seconds (" + (st.t - tWin).toFixed(1) + "s)");
    assert.equal(st.eaten, st.total, def.id + ": everything is gone — the surprises still in their boxes too");
    assert.equal(evs.filter((e) => e.type === "allgone").length, 1, def.id + ": exactly one allgone");
    assert.equal(evs.filter((e) => e.type === "win").length, 1, def.id + ": exactly one win");
    assert.equal(st.hole.level, top, def.id + ": Gobble is at the top size");
  }
});

test("the hint: after a few quiet seconds Gobble points at the nearest thing it can eat", () => {
  const st = L.createGame("picnic");
  // stand still somewhere empty (the start with the starters removed)
  for (const o of st.objects) if (o.starter) o.st = L.GONE;
  assert.equal(st.hint, -1);
  for (let i = 0; i < Math.ceil(RULES.HINT_AFTER / L.DT) + 2; i++) { L.step(st); st.events.length = 0; }
  assert.ok(st.hint >= 0, "a hint is showing");
  const n = L.nearestEdible(st);
  assert.equal(st.hint, n.id, "it points at the nearest edible thing");
  assert.ok(L.edible(st, st.objects[st.hint]), "…which Gobble really can eat");
});


test("THE GOAL: once Gobble is big enough for the finale, it is what he is here for — the hint points at it from anywhere", () => {
  for (const def of SCENES) {
    const st = L.createGame(def);
    const fin = st.objects.find((o) => o.finale);
    assert.equal(fin.id, 0, def.id + ": the finale is placed first, so it is id 0 (the door's ring relies on it)");
    for (let lv = 0; lv < st.levels.R.length - 1; lv++) {
      st.hole.level = lv;
      assert.equal(L.goalOf(st), null, def.id + ": no goal at level " + lv + " — he cannot eat the finale yet");
    }
    makeTop(st);
    // a finale shut away behind a gate makes its KEY (or BUTTON) the goal
    // first — that has its own test below; here every gate is open
    for (const k of st.objects) {
      if (k.key) { st.unlocked[k.key] = true; k.st = L.GONE; }
      if (k.press) st.unlocked[k.press] = true;
    }
    assert.equal(L.goalOf(st), fin, def.id + ": at the top size the finale IS the goal");
    // the hint: stand at the start, where plenty is edible and far nearer
    // than the finale, and wait — the hint points at the finale anyway
    st.hole.x = st.hole.tx = st.start.x; st.hole.y = st.hole.ty = st.start.y;
    const near = L.nearestEdible(st);
    assert.notEqual(near.id, fin.id, def.id + ": fixture — something nearer than the finale is edible");
    st.sinceEat = RULES.HINT_AFTER;
    L.step(st); st.events.length = 0;
    assert.equal(st.hint, fin.id, def.id + ": the hint points at the finale, not at the nearest crumb");
    fin.st = L.GONE;
    assert.equal(L.goalOf(st), null, def.id + ": once it is eaten there is no goal");
  }
});

test("a finale BEHIND A GATE: while the gate is shut the goal is its KEY (the hint, the arrow and the beacon all ask goalOf); eat the key and the finale is the goal", () => {
  // Found by the wandering-child model (§15.1): on the farm the goal pointed
  // at the pumpkin through its locked fence, and from "big enough" to the win
  // took a median 200s, against 3-12s everywhere else. Which gates guard a
  // finale is DERIVED from the walking grid, so a new gated place inherits
  // this without being named here.
  const D = require("../scripts/hole-data.js");
  let guarded = 0;
  for (const def of SCENES) {
    const st = L.createGame(def);
    const fin = st.objects.find((o) => o.finale);
    makeTop(st);
    const keys = st.objects.filter((o) => o.key);
    const g = L.goalOf(st);
    if (!g || g === fin) {
      // no gate in the way: the finale is the goal (and nothing is guarded)
      assert.equal(g, fin, def.id + ": the finale is the goal");
      continue;
    }
    guarded++;
    // an OPENER: a key to eat or (§17) a button to roll onto
    assert.ok(g.key || g.press, def.id + ": a goal that is not the finale must be a key or a button (" + g.e + ")");
    // the hint (which the arrow follows) points at the opener, not the finale
    st.hole.x = st.hole.tx = st.start.x; st.hole.y = st.hole.ty = st.start.y;
    st.sinceEat = RULES.HINT_AFTER;
    L.step(st); st.events.length = 0;
    assert.equal(st.hint, g.id, def.id + ": the hint points at the opener " + g.e);
    // each opener it names must be reachable with every gate shut — a key
    // behind its own gate would make the place unwinnable. A gate may want
    // SEVERAL (§17: three keys, three buttons): the goal walks him from one
    // to the next, and only the last opens the gate.
    const st2 = L.createGame(def);
    makeTop(st2);
    const done = (o) => (o.key ? o.st === L.GONE : !!o.pressed);
    let taken = 0;
    for (let g2 = L.goalOf(st2); g2 && g2 !== st2.objects[fin.id]; g2 = L.goalOf(st2)) {
      assert.ok(g2.key || g2.press, def.id + ": every goal before the finale is an opener (" + g2.e + ")");
      for (let i = 0; i < 2400 && !done(g2); i++) { L.setTarget(st2, g2.x, g2.y); L.step(st2); st2.events.length = 0; }
      assert.ok(done(g2), def.id + ": Gobble can get to the opener " + g2.e + " with the gate still shut, and take it");
      assert.ok(++taken <= 12, def.id + ": the goal walks him through the openers and ends");
    }
    // …and once they are all taken, the finale is the goal again
    assert.equal(L.goalOf(st2), st2.objects[fin.id], def.id + ": with every opener taken the finale is the goal (" + taken + " taken)");
    // the line at the ready grow says "find the key", never "now eat" a
    // finale he cannot reach
    assert.ok(D.SAY.readyKey.includes("{finale}") && /key/i.test(D.SAY.readyKey), "the ready line for a gated finale names the key and the finale");
    // a shut gate with its openers already taken is open: no stale goal
    for (const k of keys) { st.unlocked[k.key] = true; k.st = L.GONE; }
    for (const b of st.objects) if (b.press) { st.unlocked[b.press] = true; b.pressed = true; }
    assert.equal(L.goalOf(st), fin, def.id + ": every gate open, the finale is the goal");
  }
  assert.ok(guarded >= 2, "the farm's pumpkin and the castle sit behind locked gates, so at least those two goals must be a KEY first (saw " + guarded + ")");
});

test("the grow that makes him big enough for the finale SAYS so (ready) — exactly one, the last", () => {
  for (const def of SCENES) {
    const log = playOut(L.createGame(def), 120);
    const grows = log.filter((e) => e.type === "grow");
    const ready = grows.filter((g) => g.ready);
    assert.equal(ready.length, 1, def.id + ": exactly one grow is the ready one");
    assert.equal(ready[0], grows[grows.length - 1], def.id + ": …and it is the last grow");
  }
});

test("TREASURES: three things glitter in every place — a tiny one early on the way, a small one halfway, a medium one far along", () => {
  for (const def of SCENES) {
    const st = L.createGame(def), G = L.geomOf(def);
    const where = def.id;
    assert.equal(st.gold.length, 3, where + ": three treasures");
    const g = st.gold.map((id) => st.objects[id]);
    assert.deepEqual(g.map((o) => o.tier), [1, 2, 3], where + ": a tiny one, a small one and a medium one");
    g.forEach((o, i) => {
      // the bands are stretches of the JOURNEY (by walk), so on a spiral or
      // a river "far along" means far to walk, not far down the screen
      const b = L.GOLD_BANDS[i], f = G.routeFrac(o.x, o.y);
      assert.ok(f >= b[0] && f <= b[1], where + ": treasure " + (i + 1) + " is in its stretch of the journey (" + f.toFixed(2) + ")");
      assert.ok(!o.starter && !o.trail && !o.finale && !o.ride && o.par == null && !o.lock && !o.key && !o.solid && !o.kids,
        where + ": a treasure is an ordinary thing — never a starter, a trail bite, the finale, a rider, a key, a gate, a box or what is inside one");
      assert.ok(L.gdist(o.x, o.y, st.start.x, st.start.y) >= 150, where + ": treasure " + (i + 1) + " is far from the start — a thing to FIND");
      // apart from each other (a crescent or a spiral is narrow, so this is
      // looser than "far from the start")
      for (let j = 0; j < i; j++) assert.ok(L.gdist(o.x, o.y, g[j].x, g[j].y) >= 120, where + ": treasures " + (j + 1) + " and " + (i + 1) + " are far apart");
    });
    assert.equal(st.objects.filter((o) => o.gold).length, 3, where + ": exactly the three carry the gold mark");
    // picked FROM the layout, never added to it: the world is exactly what
    // it was, so a saved run keeps its meaning
    const lay = L.layout(def);
    assert.deepEqual(st.objects.map((o) => [o.e, o.x, o.y, o.r]), lay.objects.map((o) => [o.e, o.x, o.y, o.r]), where + ": the treasures change nothing about where things stand");
    assert.deepEqual(L.createGame(def).gold, st.gold, where + ": the same three every time");
    assert.deepEqual(L.restore(L.snapshot(st)).gold, st.gold, where + ": …and after a restore");
  }
});

test("eating a treasure says so (gold); the win's slurp is not finding one (vortex)", () => {
  const st = L.createGame("toyroom");
  const t1 = st.objects[st.gold[0]];
  st.hole.x = st.hole.tx = t1.x + 6; st.hole.y = st.hole.ty = t1.y;
  const evs = [];
  for (let i = 0; i < 240 && t1.st !== L.GONE; i++) { L.setTarget(st, t1.x, t1.y); L.step(st); evs.push(...st.events); st.events.length = 0; }
  const eat = evs.find((e) => e.type === "eat" && e.id === t1.id);
  assert.ok(eat, "the tiny treasure was eaten");
  assert.equal(eat.gold, true, "its eat event carries gold");
  assert.equal(eat.vortex, false, "…and he found it himself");
  assert.ok(evs.filter((e) => e.type === "eat" && e.id !== t1.id).every((e) => e.gold === false), "an ordinary thing is not gold");
  // the finale goes down with the other two treasures still standing: the
  // slurp eats them, and that is not FINDING them
  makeTop(st);
  const fin = st.objects.find((o) => o.finale);
  const all = [];
  while (!st.done && st.t < 200) { if (!st.won) L.setTarget(st, fin.x, fin.y); L.step(st); all.push(...st.events); st.events.length = 0; }
  const late = all.filter((e) => e.type === "eat" && e.gold);
  assert.equal(late.length, 2, "the other two went down in the slurp");
  assert.ok(late.every((e) => e.vortex === true), "…marked vortex, not found");
});

test("countOf: how many things a place holds comes from its DATA alone — exactly what the layout places", () => {
  for (const def of SCENES) assert.equal(L.countOf(def), L.layout(def).objects.length, def.id);
});

test("every finale has a spoken NAME, and no line Gobble says reads a picture aloud", () => {
  const pict = /\p{Extended_Pictographic}/u;
  for (const def of SCENES) {
    const n = def.finale.say;
    assert.ok(typeof n === "string" && /^the [A-Za-z]/.test(n), def.id + ": the finale is named, like 'the castle' (" + n + ")");
    assert.ok(!pict.test(n), def.id + ": its name is words, not a picture");
  }
  assert.ok(DATA.SAY.ready.includes("{finale}"), "the ready line names the finale");
  // every line, however deep it sits (SAY.taste is a table of lines) — a
  // check that met the table itself would test the words "[object Object]"
  let lines = 0;
  const walk = (v, at) => {
    if (typeof v === "string") { lines++; assert.ok(!pict.test(v), at + " speaks words, not a picture: " + v); }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, at + "[" + i + "]"));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, at + "." + k);
    else assert.fail(at + " is not a line: " + v);
  };
  walk(DATA.SAY, "SAY");
  // 32 today; a walk that never went inside a table would reach 17
  assert.ok(lines >= 25, "fixture: the walk reached the lines, nested ones too (" + lines + ")");
});

test("determinism: the same inputs replay to the identical state", () => {
  const run = () => {
    const st = L.createGame("party");
    const moves = [[80, 300], [220, 240], [150, 380], [40, 200]];
    for (let i = 0; i < 1200; i++) {
      if (i % 300 === 0) { const m = moves[(i / 300) % moves.length]; L.setTarget(st, m[0], m[1]); }
      L.step(st); st.events.length = 0;
    }
    return L.hashState(st);
  };
  assert.equal(run(), run());
});

test("save → restore keeps what was eaten, the size and where Gobble stood — and names the layout it belongs to", () => {
  const st = L.createGame("build");
  while (st.hole.level < 2 && st.t < 60) {
    const tg = L.botTarget(st); if (tg) L.setTarget(st, tg.x, tg.y);
    L.step(st); st.events.length = 0;
  }
  // let whatever is mid-gulp finish, so the live xp is settled
  L.setTarget(st, st.hole.x, st.hole.y);
  for (let i = 0; i < 120 && st.objects.some((o) => o.st === L.FALL); i++) { L.step(st); st.events.length = 0; }
  const snap = JSON.parse(JSON.stringify(L.snapshot(st)));   // through JSON, like localStorage
  assert.equal(snap.v, RULES.LAYOUT, "a save names the layout its ids belong to");
  assert.ok(typeof snap.f === "string" && snap.f === st.print, "…and carries its layout's fingerprint");
  const back = L.restore(snap);
  assert.equal(back.id, st.id);
  assert.equal(back.eaten, st.objects.filter((o) => o.st === L.GONE).length);
  assert.deepEqual(back.objects.filter((o) => o.st === L.GONE).map((o) => o.id).sort(), [...snap.eaten].sort());
  assert.equal(back.hole.level, st.hole.level, "the same size");
  assert.equal(back.hole.xp, st.hole.xp, "the same xp (re-derived, never stored)");
  assert.ok(Math.abs(back.hole.x - st.hole.x) < 0.01 && Math.abs(back.hole.y - st.hole.y) < 0.01, "Gobble stands where he was");
  playOut(back, 120);
  assert.ok(back.done, "a restored run can still be finished");
  // A run from ANOTHER layout names ids that mean different things here. It
  // is dropped, never guessed at (the ⭐ lives elsewhere in the save).
  const { v, ...phase1 } = snap;
  assert.equal(v, RULES.LAYOUT);
  assert.equal(L.restore(phase1), null, "a save with no layout version (phase 1) is dropped");
  assert.equal(L.restore({ ...snap, v: RULES.LAYOUT + 1 }), null, "…and so is one from any other layout");
  // phase 2 was layout 2, phase 3's bigger worlds layout 3; the shaped
  // places of phase 4 are layout 4 (a phase-3 run of the Building Site names
  // ids laid out on a plain rectangle)
  assert.equal(RULES.LAYOUT, 4, "fixture: the shaped places are layout 4");
  for (const old of [2, 3]) assert.equal(L.restore({ ...snap, v: old }), null, "…and so is one from layout " + old);
  assert.equal(L.restore({ ...snap, v: String(RULES.LAYOUT) }), null, "…and a version must be the number itself");
});

// Every place's layout FINGERPRINT at layout 4, when runs began to carry
// one. A run saved before that has no `f`, and is trusted for a place whose
// layout is still this one; a place laid out again since must be listed in
// RULES.RELAID, or its old runs would name different things.
const LAYOUT4 = {
  toyroom: "1947k3a", picnic: "1g4vkq1", farm: "13blerv", build: "ywvw66", town: "17yvt8h", sports: "v53ml2",
  party: "f6dnu", beach: "jt44zz", volcano: "1jc48z9", snow: "1envzaw", airport: "1491zr1", space: "n3kc7a",
  market: "faztxz", maze: "n0qcoy", cave: "118mqfl", castle: "2bnkqq", factory: "1l7a1tb", circus: "17vc6ur",
  jungle: "zlixaj", cloud: "1pd56ev", pirate: "uv2cyg", themepark: "1k92zh0", candy: "1oadlp4", music: "fcwsf7",
};

test("a run carries its layout's FINGERPRINT: edit ONE place and only that place's half-eaten run is dropped — never re-pointed at different things", () => {
  // An id means "the n-th thing this layout placed". Measured before this
  // law: one sweet added to the Toy Room re-pointed 24 of a 64-bite run's
  // ids at other pictures and handed Gobble a level he never earned, while
  // the save's version still matched. Bumping the version instead would
  // have dropped the half-eaten runs of EVERY place.
  // (a place NOT in RULES.RELAID — the legacy half below needs one whose
  // layout is unchanged since layout 4)
  const at = SCENES.findIndex((d) => d.id === "build");
  assert.ok(at >= 0 && !RULES.RELAID.includes("build"), "fixture: the Building Site exists and was never laid out again");
  const orig = SCENES[at];
  const st = L.createGame(orig);
  playOut(st, 6);
  assert.ok(st.eaten >= 6, "fixture: the run has eaten a few things (" + st.eaten + ")");
  const snap = JSON.parse(JSON.stringify(L.snapshot(st)));
  const other = JSON.parse(JSON.stringify(L.snapshot(L.createGame("town"))));
  // the same place, edited: one more sweet among its tier-1 things
  const edited = JSON.parse(JSON.stringify(orig));
  edited.tiers[0].items[0][1] += 1;
  SCENES[at] = edited;
  try {
    assert.notEqual(L.createGame(edited).print, st.print, "fixture: the edit really moved the layout");
    assert.equal(L.restore(snap), null, "a run from before the edit is dropped, not re-pointed");
    assert.ok(L.restore(other), "…while every OTHER place's run still restores");
    const fresh = L.createGame(edited);
    playOut(fresh, 4);
    assert.ok(L.restore(JSON.parse(JSON.stringify(L.snapshot(fresh)))), "a run played on the edited layout restores");
  } finally { SCENES[at] = orig; }
  assert.ok(L.restore(snap), "back on its own layout, the run restores");
  // a hostile fingerprint never passes
  for (const f of [7, null, "", "nope", { x: 1 }]) assert.equal(L.restore({ ...snap, f }), null, "a fingerprint of " + JSON.stringify(f) + " is dropped");
  // a run saved before fingerprints (no `f`) is trusted… unless its place
  // has been laid out again since
  const { f, ...legacy } = snap;
  assert.ok(f, "fixture: the run had a fingerprint");
  assert.ok(L.restore(legacy), "a run from before fingerprints restores on an unchanged place");
  // runCouldRestore is restore's CHEAP half (everything but the print), and
  // the page's loader asks it so a door never wears a ring for a run opening
  // it would drop: it must agree with restore on every legacy shape
  assert.equal(L.runCouldRestore(legacy), true, "the cheap check keeps it too");
  RULES.RELAID.push("build");
  try {
    assert.equal(L.restore(legacy), null, "…and is dropped once its place is listed as laid out again");
    assert.equal(L.runCouldRestore(legacy), false, "…and the cheap check drops it as well (the door ring must agree with opening the door)");
  } finally { RULES.RELAID.pop(); }
  for (const f of [7, null, { x: 1 }]) assert.equal(L.runCouldRestore({ ...snap, f }), false, "a fingerprint of " + JSON.stringify(f) + " fails the cheap check too");
  for (const bad of [null, "x", { ...snap, v: RULES.LAYOUT + 1 }, { ...snap, scene: "no-such-place" }]) assert.equal(L.runCouldRestore(bad), false, "the cheap check drops " + JSON.stringify(bad && bad.scene));
});

test("RELAID is exact: a place whose layout changed since layout 4 is listed (or its old runs would re-point), and no listed place is unchanged", () => {
  assert.ok(Array.isArray(RULES.RELAID), "RULES.RELAID is a list");
  for (const id of RULES.RELAID) assert.ok(LAYOUT4[id], id + " is listed as laid out again, but no such place existed at layout 4");
  for (const [id, print] of Object.entries(LAYOUT4)) {
    assert.ok(L.sceneById(id), id + " existed at layout 4 and must still exist (a removed place strands its runs)");
    const now = L.createGame(id).print;
    if (now !== print) assert.ok(RULES.RELAID.includes(id), id + "'s layout changed since layout 4 (" + print + " -> " + now + "): list it in RULES.RELAID, or a run saved before fingerprints re-points at different things");
    else assert.ok(!RULES.RELAID.includes(id), id + " is listed in RULES.RELAID but its layout is unchanged — its players would lose a half-eaten run for nothing");
  }
});

test("restore RE-DERIVES what the gulps did: keys turned, boxes popped, trees shaken — never stored, never trusted", () => {
  // A save stores only WHICH things were eaten; what eating them DID is
  // worked out again, so a door eaten-open stays open and a box's sweets
  // stay out after a restore — and a hand-edited save cannot open a door.
  const farm = L.createGame("farm");
  const key = farm.objects.find((o) => o.key);
  const back = L.restore({ v: RULES.LAYOUT, scene: "farm", f: farm.print, eaten: [key.id] });
  assert.ok(back.unlocked[key.key], "the key was eaten, so its door is open");
  const gate = back.objects.find((o) => o.lock === key.key);
  assert.ok(!L.activeSolid(back, gate), "…and the gate is no longer a wall");
  assert.ok(!L.restore({ v: RULES.LAYOUT, scene: "farm", f: farm.print, eaten: [] }).unlocked[key.key], "an untouched farm's gate is locked");
  // a box (party piñatas, factory parcels): eaten → its surprises are out
  for (const id of ["party", "factory", "pirate"]) {
    const fresh = L.createGame(id);
    const box = fresh.objects.find((o) => o.box === "pop");
    assert.ok(box, "fixture: " + id + " has a box");
    assert.ok(box.kids.every((k) => fresh.objects[k].st === L.HIDDEN), id + ": the surprises start hidden");
    const b2 = L.restore({ v: RULES.LAYOUT, scene: id, f: fresh.print, eaten: [box.id] });
    assert.ok(box.kids.every((k) => b2.objects[k].st === L.IDLE), id + ": after a restore with the box eaten, its surprises are out");
  }
  // a tree (the picnic's): one of its fruit eaten means it WAS shaken
  const pic = L.createGame("picnic");
  const tree = pic.objects.find((o) => o.box === "shake");
  assert.ok(tree, "fixture: the picnic has a fruit tree");
  const b3 = L.restore({ v: RULES.LAYOUT, scene: "picnic", f: pic.print, eaten: [tree.kids[0]] });
  assert.ok(b3.objects[tree.id].shook, "a fruit eaten means its tree was shaken");
  assert.ok(tree.kids.slice(1).every((k) => b3.objects[k].st === L.IDLE), "…so the rest of its fruit is out");
});

test("leaving MID-GULP: a thing already falling in is saved as eaten, never brought back on the rim", () => {
  const st = L.createGame("toyroom");
  const o = st.objects.find((ob) => ob.starter);
  L.setTarget(st, o.x, o.y);
  for (let i = 0; i < 180 && o.st === L.IDLE; i++) { L.step(st); st.events.length = 0; }
  assert.equal(o.st, L.FALL, "fixture: the bite is falling");
  const snap = L.snapshot(st);
  const back = L.restore(JSON.parse(JSON.stringify(snap)));
  assert.equal(back.objects[o.id].st, L.GONE, "restored as eaten");
  const xp = back.objects.filter((ob) => ob.st === L.GONE).reduce((s, ob) => s + ob.xp, 0);
  assert.ok(xp >= o.xp && back.hole.xp === xp, "…and its xp counts");
});

test("a HOSTILE save can never inflate Gobble or crash the restore", () => {
  assert.equal(L.restore(null), null);
  assert.equal(L.restore("nope"), null);
  assert.equal(L.restore({ v: RULES.LAYOUT, scene: "no-such-place" }), null);
  const def = SCENES[0];
  const fresh = L.createGame(def);
  const fin = fresh.objects.find((o) => o.finale).id;
  const [a, b] = fresh.objects.filter((o) => !o.finale).map((o) => o.id);   // two real bites
  const junk = L.restore({
    v: RULES.LAYOUT, scene: def.id, f: fresh.print,
    eaten: [a, a, b, b + 0.5, -1, 9999, String(b + 1), null, fin, { id: b + 2 }],
    x: "left", y: Infinity,
  });
  assert.ok(junk, "a junk save still restores the place");
  assert.equal(junk.eaten, 2, "only real, unique, non-finale ids count");
  const xp = junk.objects.filter((o) => o.st === L.GONE).reduce((s, o) => s + o.xp, 0);
  assert.equal(junk.hole.xp, xp, "xp is re-derived from what was really eaten");
  assert.ok(!junk.won && junk.objects.find((o) => o.finale).st === L.IDLE, "the finale can never be pre-eaten");
  assert.ok(Number.isFinite(junk.hole.x) && Number.isFinite(junk.hole.y), "a junk position falls back to the start");
  // eaten everything-but-the-finale: the level is derived, capped, and sane
  const all = L.restore({ v: RULES.LAYOUT, scene: def.id, f: fresh.print, eaten: fresh.objects.filter((o) => !o.finale).map((o) => o.id) });
  assert.equal(all.hole.level, all.levels.R.length - 1, "eating everything else earns exactly the top size");
});

test("every ground feature, ground and hole a place declares has a DRAWING, with a real box on the island", () => {
  // A decal kind with no entry in the renderer draws NOTHING, silently — the
  // "a data field with no implementation" class (the fort's bedroom declared
  // a `carpet` floor with no branch and painted bare). And a decal's box is
  // what the renderer culls by, so a NaN box is a feature that never draws:
  // the gravel pile shipped that way in the first cut, because its box was
  // handed its prep object as a size factor.
  const HR = require("../scripts/hole-render.js");
  let n = 0;
  for (const def of SCENES) {
    const { W, H } = L.worldOf(def);
    for (const d of def.decals || []) assert.ok(HR.DECALS[d.k], def.id + ": decal kind '" + d.k + "' has no drawing");
    const ds = HR.prepDecals(def, W, H);
    assert.equal(ds.length, (def.decals || []).length, def.id + ": every decal was prepared");
    for (const x of ds) {
      const b = x.box;
      assert.ok(b.length === 4 && b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3], def.id + ": '" + x.d.k + "' has a real box (" + b + ")");
      assert.ok(b[2] > 0 && b[0] < W && b[3] > 0 && b[1] < H, def.id + ": '" + x.d.k + "' lies on the island");
      n++;
    }
    const G = HR.GROUND_ART[def.ground];
    assert.ok(G && typeof G.base === "function" && typeof G.marks === "function", def.id + ": ground '" + def.ground + "' has a floor (a base and its marks)");
    assert.ok(HR.GROUNDS[def.ground] && HR.BACKDROPS[HR.GROUNDS[def.ground].backdrop], def.id + ": ground '" + def.ground + "' has an edge and a backdrop");
    assert.ok(HR.HOLES[def.hole], def.id + ": hole '" + def.hole + "' has its colours (else it silently draws as another)");
  }
  assert.ok(n >= 40, "fixture: the places declare their features (" + n + ")");
  // …and nothing the renderer can draw is dead
  const used = new Set(SCENES.flatMap((d) => (d.decals || []).map((x) => x.k)));
  for (const k of Object.keys(HR.DECALS)) assert.ok(used.has(k), "decal kind '" + k + "' is drawn by no place");
});

test("every DOOR's label meets WCAG AA against BOTH ends of its backdrop, in the ink the page picks for it", () => {
  // The page picks white or #2e2a55 from the backdrop's SECOND stop alone,
  // and a backdrop with a luminance between 0.18 and 0.295 fails AA in
  // either ink. The browser contrast audit sees only the doors on its first
  // screen (twelve of them), so a new place's door is judged here instead,
  // through the renderer's own darkHex — the ONE owner of the choice.
  const HR = require("../scripts/hole-render.js");
  const css = fs.readFileSync(path.join(__dirname, "../styles/main.css"), "utf8");
  const inkOf = (sel) => {
    const m = new RegExp(sel.replace(/[.]/g, "\\.") + "\\s*\\{[^}]*?[^-]color:\\s*(#[0-9a-f]{6})", "i").exec(css);
    assert.ok(m, "fixture: main.css sets the colour of " + sel);
    return m[1];
  };
  const light = inkOf(".hole-door__label"), dark = inkOf(".hole-door--dark .hole-door__label");
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  let darkDoors = 0;
  for (const def of SCENES) {
    const ink = HR.darkHex(def.backdrop[1]) ? dark : light;
    if (ink === dark) darkDoors++;
    for (const stop of def.backdrop) {
      assert.ok(ratio(ink, stop) >= 4.5, def.id + ": its door label (" + ink + ") is only " + ratio(ink, stop).toFixed(2) + ":1 against its backdrop's " + stop + " — AA needs 4.5");
    }
  }
  // not vacuous: both inks are in use, and the rule really does pick by
  // the backdrop (a mid-luminance backdrop fails in both)
  assert.ok(darkDoors >= 1 && darkDoors < SCENES.length, "fixture: some doors are dark and some light (" + darkDoors + " dark)");
  assert.ok(ratio(light, "#8a8a8a") < 4.5 && ratio(dark, "#8a8a8a") < 4.5, "fixture: a mid-grey backdrop fails in either ink");
});

test("every place DRESSES Gobble (§15.2): what it wears is drawn, and every kind the renderer can draw is worn somewhere", () => {
  // A wear kind with no drawing would leave Gobble bare in that place with
  // nothing going red (the bedroom's `carpet` class); a drawing nobody wears
  // is dead code a test still has to carry.
  const HR = require("../scripts/hole-render.js");
  const hex = /^#[0-9a-f]{6}$/i;
  const worn = new Set();
  for (const def of SCENES) {
    assert.ok(Array.isArray(def.wear) && def.wear.length >= 2 && def.wear.length <= 3, def.id + ": wear is [kind, colour, colour2?]");
    const W = HR.WEAR[def.wear[0]];
    assert.ok(W && typeof W.draw === "function" && typeof W.up === "function", def.id + ": wear '" + def.wear[0] + "' has a drawing");
    assert.ok(W.slot === "top" || W.slot === "side" || W.slot === "face", def.id + ": '" + def.wear[0] + "' sits on his head, at his side or on his face");
    // a thing on his FACE (a hero's mask, §19) goes on behind his eyes — they
    // are its eye-holes — or it would paint over them and he would be blind
    if (W.slot === "face") assert.ok(W.behind === true, def.id + ": a '" + def.wear[0] + "' on his face is drawn behind his eyes");
    for (const c of def.wear.slice(1)) assert.ok(hex.test(c), def.id + ": wear colour '" + c + "' is #rrggbb");
    worn.add(def.wear[0]);
  }
  for (const k of Object.keys(HR.WEAR)) assert.ok(worn.has(k), "wear kind '" + k + "' is worn in no place");
  assert.ok(worn.size >= 15, "the places dress him in many different things, not a few (" + worn.size + ")");
  // two eyes are two eyes: even as tiny as the look at the whole island draws him, they stand
  // side by side and never one on top of the other (they did, below about 8px)
  for (const R of [2, 5, 8, 12, 18, 40, 160]) assert.ok(HR.eyeGap(R) * 2 > HR.eyeR(R) * 1.8, "R=" + R + ": his eyes stand apart");
  assert.equal(HR.eyeGap(40), 40 * 0.42, "…and at playing size they are where they always were");
  // the headroom the camera keeps covers whatever he wears, at every size
  for (const def of SCENES) {
    for (const R of [12, 40, 90, 160]) {
      const e = HR.eyeR(R) * HR.EYE.wide, line = R * DATA.RULES.SQ + HR.eyeR(R) * 0.25;
      const W = HR.WEAR[def.wear[0]];
      assert.ok(HR.faceUp(R, false, def.wear) >= line + W.up(e, HR.eyeGap(R)) - 1e-9, def.id + " R=" + R + ": the camera's headroom covers its " + def.wear[0]);
    }
  }
});

test("every place has WEATHER (§15.4): its air is drawn, every kind the renderer can draw blows somewhere, a dark place's is drawn after the dark, and the finale's fireworks all burst before the win box comes up", () => {
  // The same both-ways law as what Gobble wears: a kind with no drawing would
  // leave a place still; a drawing no place uses is dead code a test carries.
  const HR = require("../scripts/hole-render.js");
  const hex = /^#[0-9a-f]{6}$/i;
  const used = new Set();
  for (const def of SCENES) {
    assert.ok(Array.isArray(def.air) && def.air.length >= 1 && def.air.length <= 2, def.id + ": air is [kind, colour?]");
    const A = HR.AIR[def.air[0]];
    assert.ok(A && typeof A.draw === "function", def.id + ": air '" + def.air[0] + "' has a drawing");
    assert.ok(A.n > 0 && A.size > 0, def.id + ": its " + def.air[0] + " has specks and a size");
    if (def.air[1]) {
      assert.ok(hex.test(def.air[1]), def.id + ": air colour '" + def.air[1] + "' is #rrggbb");
      // confetti and sprinkles bring their own colours: a colour given to them is never used
      assert.ok(A.col !== null, def.id + ": '" + def.air[0] + "' brings its own colours, so the colour given to it is dead data");
    }
    used.add(def.air[0]);
  }
  for (const k of Object.keys(HR.AIR)) assert.ok(used.has(k), "air kind '" + k + "' blows in no place");
  assert.ok(used.size >= 12, "the places have many different weathers, not a few (" + used.size + ")");
  // a dark place's weather is drawn AFTER the dark, so fireflies glow in it
  // rather than under it (read from the frame's own drawing order)
  const src = fs.readFileSync(path.join(__dirname, "../scripts/hole-render.js"), "utf8");
  const dark = src.indexOf("\n      drawDark();\n"), air = src.indexOf("\n      drawAir(now);\n");
  assert.ok(dark > 0 && air > 0, "fixture: the frame draws the dark and the air");
  assert.ok(air > dark, "the air is drawn after the dark");
  assert.ok(SCENES.some((d) => d.dark), "fixture: there is a dark place");
  // …and it must be weather that GLOWS (fireflies, the haunted house's
  // friendly ghosts): rain or dust in the dark is weather nobody can see.
  // `glows` is a claim the renderer makes, so it is only ever given to a kind
  // that draws a halo — and not to every kind, or the law could not fail.
  for (const d of SCENES.filter((x) => x.dark)) assert.ok(HR.AIR[d.air[0]].glows === true, d.id + ": a dark place's air glows (" + d.air[0] + ")");
  const glowing = Object.keys(HR.AIR).filter((k) => HR.AIR[k].glows);
  assert.ok(glowing.length >= 1 && glowing.length < Object.keys(HR.AIR).length / 2, "fixture: a few kinds glow, not every kind (" + glowing + ")");
  // the finale's fireworks: six, and every one bursts within 2s of the win —
  // the win box comes up soon after and covers the field
  const F = HR.FIREWORKS;
  assert.equal(F.at.length, 6, "six fireworks");
  assert.ok(F.at.every((t, i) => i === 0 || t > F.at[i - 1]), "launched one after another");
  assert.ok(Math.max(...F.at) + F.rise <= 2, "the last bursts within 2s of the win (" + (Math.max(...F.at) + F.rise) + "s)");
});

test("TASTES (§15.3): a thing with a taste SOUNDS, LOOKS and is NAMED like itself — every family has all three, every picture listed is one he can really eat, and none is listed twice", () => {
  // A family with no sound would gulp like anything else; one with no look
  // would vanish with the sound off (and Josh plays with it off); a picture
  // listed that no place serves is dead data, and a picture written a hair
  // differently from the place's own (a missing U+FE0F) would never taste of
  // anything at all, silently. So all of it is derived, both ways.
  const HR = require("../scripts/hole-render.js");
  const T = DATA.TASTES, fams = Object.keys(T).sort();
  assert.ok(fams.length >= 10, "fixture: the families were found (" + fams.length + ")");
  // the page's sounds are a table in hole-main.js (a page script — the
  // browser test drives them through the real drain)
  const main = fs.readFileSync(path.join(__dirname, "../scripts/hole-main.js"), "utf8");
  const at = main.indexOf("const TASTE_SFX = {");
  assert.ok(at > 0, "fixture: the page has its taste sounds");
  const sfx = [...main.slice(at, main.indexOf("\n  };", at)).matchAll(/^ {4}(\w+): \(k?\) =>/gm)].map((m) => m[1]).sort();
  assert.deepEqual(sfx, fams, "every family has its own SOUND, and every sound a family");
  assert.deepEqual(Object.keys(HR.TASTE_LOOK).sort(), fams, "every family has its own LOOK, and every look a family");
  assert.deepEqual(Object.keys(DATA.SAY.taste).sort(), fams, "every family has its first-time WORD, and every word a family");
  for (const f of fams) {
    const look = HR.TASTE_LOOK[f];
    assert.ok(look.face || look.fx || look.boing, f + ": its look shows something (a face, a burst or a boing)");
    if (look.col) assert.ok(/^#[0-9a-f]{6}$/i.test(look.col), f + ": its colour is #rrggbb");
  }
  // no two families sound alike (a sound is its table entry's text)
  const bodies = new Map();
  for (const m of main.slice(at, main.indexOf("\n  };", at)).matchAll(/^ {4}(\w+): \(k?\) => (.*)$/gm)) {
    const body = m[2].replace(/\s*\/\/.*$/, "");
    assert.ok(body.length > 6, m[1] + " has a sound"); // (whether that sound exists: sounds.test.js)
    assert.ok(!bodies.has(body), m[1] + " sounds exactly like " + bodies.get(body));
    bodies.set(body, m[1]);
  }
  // every picture is in ONE family
  const fam = new Map();
  for (const [f, list] of Object.entries(T)) {
    for (const e of list) { assert.ok(!fam.has(e), e + " tastes of both " + fam.get(e) + " and " + f); fam.set(e, f); }
  }
  // …and is something a place really serves (its own things, the surprises
  // in its boxes and trees). Four are also some place's FINALE (🍭 🎂 🤖 🧸):
  // there the finale's own gulp wins, which the browser test drives.
  const served = new Set();
  for (const def of SCENES) {
    for (const it of itemsOf(def)) served.add(it.e);
    for (const k of kidsOf(def)) served.add(k.e);
  }
  for (const [e, f] of fam) {
    assert.ok(served.has(e), f + ": " + e + " is listed but no place serves it (dead data — or written differently from the place's own)");
    assert.equal(DATA.tasteOf(e), f, "tasteOf(" + e + ") is its family");
  }
  // a thing a place serves that differs from a listed picture only by its
  // emoji-presentation mark would never taste of anything — say so
  const bare = (e) => e.replace(/️/g, "");
  const byBare = new Map([...fam.keys()].map((e) => [bare(e), e]));
  for (const e of served) {
    const twin = byBare.get(bare(e));
    if (twin) assert.equal(e, twin, "a place serves " + JSON.stringify(e) + " but TASTES lists " + JSON.stringify(twin) + " — it would never taste of " + fam.get(twin));
  }
  // tasteless things gulp as before
  const plainOne = [...served].find((e) => !fam.has(e));
  assert.ok(plainOne && DATA.tasteOf(plainOne) === null, "a thing with no taste has none (" + plainOne + ")");
  // tastes are COMMON: most places serve several families, and every place at least one
  let many = 0;
  for (const def of SCENES) {
    const here = new Set([...itemsOf(def), ...kidsOf(def)].map((it) => DATA.tasteOf(it.e)).filter(Boolean));
    assert.ok(here.size >= 1, def.id + ": nothing here tastes of anything");
    if (here.size >= 3) many++;
  }
  assert.ok(many >= SCENES.length / 2, "most places serve three families or more (" + many + " of " + SCENES.length + ")");
});

test("every field a place DECLARES is read by the code, and every field the code reads off a place is declared by one — no dead data, no dead feature", () => {
  // Two fields died in phase 4 with every test green: lava and the sea became
  // BLOCKS, which left the engine still reading `avoid` (rects nothing stands
  // in) and `holes` (voids cut out of the island) that no place declared any
  // more — code no test could reach, guarded by loops over nothing. The other
  // way round is the older, quieter defect: a field a place declares that
  // nothing reads (a typo — `brigdes`) does nothing at all, silently. Derived
  // both ways from the sources, comments stripped (a sentence ABOUT a field
  // is not a read of it).
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const src = ["hole-logic.js", "hole-render.js", "hole-main.js"]
    .map((f) => strip(fs.readFileSync(path.join(__dirname, "../scripts/" + f), "utf8"))).join("\n");
  const readOffPlace = new Set([...src.matchAll(/\bdef\.(\w+)/g)].map((m) => m[1]));
  const declared = new Set();
  for (const def of SCENES) for (const k of Object.keys(def)) declared.add(k);
  assert.ok(readOffPlace.size >= 15 && declared.size >= 15, "fixture: the scan found the fields (" + readOffPlace.size + " read, " + declared.size + " declared)");
  for (const k of readOffPlace) {
    assert.ok(declared.has(k), "the code reads `def." + k + "` but no place declares it — a feature nothing can reach (delete it, or give a place one)");
  }
  for (const k of declared) {
    assert.ok(new RegExp("\\." + k + "\\b").test(src), "places declare `" + k + "` but nothing in the game reads it");
  }
});

test("every ITEM OPTION a place uses is one the layout reads, and every option the layout reads is used by some place — no typo that silently does nothing, no mechanic nothing can reach", () => {
  // The place-field law above, one level down: an item's options (`{ key:
  // "gate" }`, `{ bounce: true }`) are copied into the layout by name, so a
  // typo (`{ bouce: true }`) is simply ignored, and a mechanic whose option no
  // place uses is code no child can reach (phase 5 built eleven of them before
  // a single place used one — this law is what made the places due).
  const src = fs.readFileSync(path.join(__dirname, "../scripts/hole-logic.js"), "utf8");
  const i = src.indexOf("const it = itemOf(raw);"), j = src.indexOf("});", src.indexOf("want.push({", i));
  assert.ok(i > 0 && j > i, "fixture: found the layout's list of what it reads off an item");
  const read = new Set([...src.slice(i, j).matchAll(/\bit\.(\w+)/g)].map((m) => m[1]));
  read.delete("e"); read.delete("n");
  assert.ok(read.size >= 15, "fixture: the scan found the options (" + [...read].join(",") + ")");
  const used = new Map();
  for (const def of SCENES) {
    for (const t of def.tiers) {
      for (const raw of t.items) {
        const o = raw[2];
        if (o && typeof o === "object" && !Array.isArray(o)) { for (const k of Object.keys(o)) used.set(k, (used.get(k) || []).concat(def.id)); }
        else { if (raw[2]) used.set("zone", (used.get("zone") || []).concat(def.id)); if (raw[3]) used.set("clump", (used.get("clump") || []).concat(def.id)); }
      }
    }
  }
  for (const [k, ids] of used) assert.ok(read.has(k), "`" + k + "` is an item option in " + [...new Set(ids)].join(", ") + " but the layout never reads it — it does nothing");
  for (const k of read) assert.ok(used.has(k), "the layout reads the item option `" + k + "` but no place uses it — a mechanic nothing can reach (give a place one, or delete it)");
});

test("every LOOK a place gives a block, bridge, track, current, turntable or portal is one the renderer can draw — and every look it can draw, some place uses", () => {
  // An unknown look draws the default (an unknown bridge is planks, an
  // unknown track draws nothing at all), so a typo is silent; and a look no
  // place uses is drawing code nothing can reach. Derived both ways: the
  // tables the renderer exports, and the branches of its draw functions.
  const R = require("../scripts/hole-render.js");
  const rs = fs.readFileSync(path.join(__dirname, "../scripts/hole-render.js"), "utf8");
  const fnBody = (name) => { const a = rs.indexOf("function " + name + "("); assert.ok(a > 0, "fixture: " + name); return rs.slice(a, rs.indexOf("\n    }\n", a)); };
  const branch = (name, v) => new Set([...fnBody(name).matchAll(new RegExp("\\b" + v + "\\.look === \"(\\w+)\"", "g"))].map((m) => m[1]));
  const spinCols = rs.match(/const SPIN_COLS = \{([^}]*)\}/);
  assert.ok(spinCols, "fixture: the turntable colours");
  const DRAW = {
    block: new Set(Object.keys(R.BLOCK_LOOKS)),
    bridge: new Set(Object.keys(R.BRIDGE_LOOKS)),
    // a track that is part of a road decal is drawn by the decal: "none"
    track: new Set([...branch("drawTracks", "t"), "none"]),
    // the default branch is the river
    flow: new Set([...branch("drawFlows", "f"), "river"]),
    spin: new Set([...spinCols[1].matchAll(/(\w+):/g)].map((m) => m[1])),
    // a cannon is drawn by its own function; the default branch is the wormhole
    portal: new Set([...branch("drawPortals", "E"), "wormhole", "cannon"]),
  };
  for (const [k, set] of Object.entries(DRAW)) assert.ok(set.size >= 2, "fixture: " + k + " looks found (" + [...set].join(",") + ")");
  const used = { block: new Map(), bridge: new Map(), track: new Map(), flow: new Map(), spin: new Map(), portal: new Map() };
  const use = (k, look, id) => used[k].set(look, (used[k].get(look) || new Set()).add(id));
  for (const def of SCENES) {
    for (const b of def.blocks || []) use("block", b.look || "water", def.id);
    for (const b of def.bridges || []) use("bridge", b.look || "planks", def.id);
    for (const t of Object.values(def.tracks || {})) use("track", t.look || (t.orbit ? "orbit" : "lane"), def.id);
    for (const f of def.flows || []) { if (f.spin) use("spin", f.look || "turntable", def.id); else use("flow", f.look || "river", def.id); }
    for (const p of def.portals || []) use("portal", p.look || (p.fly ? "cannon" : "wormhole"), def.id);
  }
  for (const k of Object.keys(DRAW)) {
    for (const [look, ids] of used[k]) assert.ok(DRAW[k].has(look), [...ids].join(", ") + ": a " + k + " looks \"" + look + "\", which the renderer cannot draw (it would draw the default)");
    for (const look of DRAW[k]) assert.ok(used[k].has(look), "the renderer can draw a " + k + " that looks \"" + look + "\", but no place has one — dead drawing code");
  }
});

test("the engine is PURE: no Math.random, no DOM, dual export", () => {
  const src = fs.readFileSync(path.join(__dirname, "../scripts/hole-logic.js"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  assert.ok(!/Math\.random/.test(src), "hole-logic.js must use its seeded rng, never Math.random");
  assert.ok(!/\bdocument\b|\bwindow\.|localStorage|requestAnimationFrame/.test(src), "hole-logic.js must not touch the DOM");
  assert.equal(typeof L.step, "function");
  assert.equal(typeof L.createGame, "function");
  for (const f of ["hole-render.js", "hole-main.js"]) {
    const s = fs.readFileSync(path.join(__dirname, "../scripts/" + f), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
    assert.ok(!/Math\.random/.test(s), f + " must not use Math.random (a run replays identically)");
  }
});

// ---- phase 4 (§14): SHAPES, CHALLENGES, and the rules of where he can go ----

// The CHALLENGE of a place: the set of mechanics it uses, read off its data.
// A place's challenge set: the engine's own reader (one owner).
const twistsOf = (def) => L.twistsOf(def);
// The SHAPE of a place: where he can walk, on a 32 x 32 grid over its world.
function maskOf(def) {
  const G = L.geomOf(def), M = 32, m = new Uint8Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) m[j * M + i] = G.walk(((i + 0.5) / M) * G.W, ((j + 0.5) / M) * G.H) <= 0 ? 1 : 0;
  return { m, aspect: G.W / G.H };
}
// Two places are a RESKIN of each other when their ground is the same shape
// (on the same kind of world) AND their challenge is all but the same.
function reskin(a, b) {
  let i = 0, u = 0;
  for (let k = 0; k < a.mask.m.length; k++) { if (a.mask.m[k] && b.mask.m[k]) i++; if (a.mask.m[k] || b.mask.m[k]) u++; }
  const iou = i / u, asp = Math.max(a.mask.aspect / b.mask.aspect, b.mask.aspect / a.mask.aspect);
  let diff = 0;
  for (const x of a.tw) if (!b.tw.has(x)) diff++;
  for (const x of b.tw) if (!a.tw.has(x)) diff++;
  return { same: iou >= 0.9 && asp < 1.15 && diff < 2, iou, asp, diff };
}

test("every EVENT the engine can emit reaches the page: a sound for each (or a stated reason it has none)", () => {
  // A new mechanic speaks to the page through an event; an event the page
  // never listens for is a challenge that happens in silence (the fort found
  // two of those by diffing its emit list against its dispatcher). Derived
  // from the sources: every `emit(st, { type: "x"` and every kind reveal()
  // is called with, against every `ev.type === "x"` in hole-main's drain.
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  const logic = strip(fs.readFileSync(path.join(__dirname, "../scripts/hole-logic.js"), "utf8"));
  const main = strip(fs.readFileSync(path.join(__dirname, "../scripts/hole-main.js"), "utf8"));
  const emitted = new Set([
    ...[...logic.matchAll(/emit\(st, \{ type: "(\w+)"/g)].map((m) => m[1]),
    ...[...logic.matchAll(/reveal\(st, [^,]+, "(\w+)"\)/g)].map((m) => m[1]),
  ]);
  const at = main.indexOf("function drain(");
  assert.ok(at > 0, "fixture: the page has its drain");
  const drain = main.slice(at, main.indexOf("\n  }\n", at));
  const heard = new Set([...drain.matchAll(/ev\.type === "(\w+)"/g)].map((m) => m[1]));
  // the gulp sounds on `eat`, a moment after the fall begins — a sound at the
  // fall as well would double every gulp
  const SILENT = { fall: "the gulp sounds on eat" };
  assert.ok(emitted.size >= 10, "fixture: the engine's events were found (" + [...emitted] + ")");
  for (const t of emitted) assert.ok(heard.has(t) || SILENT[t], "the engine emits '" + t + "' and the page never listens for it");
  for (const t of Object.keys(SILENT)) assert.ok(emitted.has(t), "'" + t + "' is excused but the engine no longer emits it");
});

test("NO PLACE IS A RESKIN: every place has a challenge of its own, and no two share both a shape and a challenge", () => {
  // The owner (2026-10-06): "make sure the setup of objects varies per
  // level significantly. i dont want each level to just a copy with a
  // different skin. the layout and shape of the level and challenge should
  // feel different". So: every place has a twist; no two places have the
  // same set of twists; and for every PAIR, their ground differs (the
  // walkable shape, or the world's own proportions) or their challenge
  // differs by at least two mechanics.
  const dna = SCENES.map((def) => ({ id: def.id, tw: twistsOf(def), mask: maskOf(def) }));
  for (const d of dna) assert.ok(d.tw.size >= 1, d.id + ": a place has a challenge of its own");
  const sig = new Map();
  for (const d of dna) {
    const k = [...d.tw].sort().join("|");
    assert.ok(!sig.has(k), d.id + " and " + sig.get(k) + " pose the very same challenge (" + k + ")");
    sig.set(k, d.id);
  }
  for (let x = 0; x < dna.length; x++) {
    for (let y = x + 1; y < dna.length; y++) {
      const r = reskin(dna[x], dna[y]);
      assert.ok(!r.same, dna[x].id + " and " + dna[y].id + " are a reskin: the same ground (" + r.iou.toFixed(2) + ") and nearly the same challenge (" + r.diff + " apart)");
    }
  }
  // not vacuous: the measure does call a place a reskin of itself, and of a
  // copy with one mechanic more
  const toy = dna.find((d) => d.id === "toyroom");
  assert.ok(reskin(toy, toy).same, "fixture: a place is a reskin of itself");
  assert.ok(reskin(toy, { ...toy, tw: new Set([...toy.tw, "dark"]) }).same, "fixture: …and of itself with one mechanic more");
  // and the places really do spread over the shapes: there is more than one
  // kind of ground (a heart, a spiral, islands …), not a dozen rectangles
  const shapes = [];
  for (const d of dna) if (!shapes.some((s) => reskin({ ...s, tw: d.tw }, d).same)) shapes.push(d);
  assert.ok(shapes.length >= 15, "at least 15 different shapes of ground among the places (" + shapes.length + ")");
});

test("PROGRESS: at every size there is at least TWICE the next grow's worth he can reach and eat — round every wall still too big, behind no door still locked — and the finale can be reached", () => {
  // The old law ("at most half of everything edible") counts things across
  // the moat as if he could walk to them. This one walks: the engine's own
  // progressOf floods the ground from the start with every wall of things
  // too big for him still standing, turns a key only when he can reach it,
  // and counts what he can reach and eat.
  for (const def of SCENES) {
    const p = L.progressOf(def);
    for (const lv of p.levels) {
      if (lv.need == null) continue;
      assert.ok(lv.avail >= 2 * lv.need, def.id + ": at level " + lv.level + " there is " + lv.avail + " to reach and eat for a grow that needs " + lv.need);
    }
    assert.ok(p.finale, def.id + ": at the top size the finale can be reached");
    // …and NEVER STRANDED: no portal or cannon he can reach drops him where
    // he cannot get home from (§17 — a one-way cannon could)
    assert.deepEqual(p.trapped, [], def.id + ": a one-way end lands him where he can never get back from " + JSON.stringify(p.trapped));
    // an OPENER is a key to eat or (§17) a button to roll onto
    const locks = [...new Set(itemsOf(def).filter((it) => it.lock).map((it) => it.lock))].sort();
    const keys = [...new Set(itemsOf(def).filter((it) => it.key || it.press).map((it) => it.key || it.press))].sort();
    assert.deepEqual(keys, locks, def.id + ": every lock has its opener and every key or button its lock");
    for (const k of locks) assert.ok(p.unlocked.includes(k), def.id + ": the openers of " + k + " can all be reached and taken");
  }
});

test("every GATE shuts: a wall of things too big to eat, or a locked door, closes its gap — Gobble's centre cannot squeeze past", () => {
  // Only Gobble's CENTRE meets a wall (his mouth slides over a fence), so a
  // gate's things must cover their whole gap with their cores. The Sunny
  // Farm's locked log stood in a gap 16.7 units wide with a 13.4 core, and he
  // could walk past the gate without the key. Measured on the GEOMETRY: a
  // window round each gate sampled finely, the free ground in it (on ground
  // he can walk, outside the gate's cores) split into pieces — with the gate
  // standing, the ground it guards must be a different piece from the ground
  // he comes from; with it eaten, one.
  const sides = (G, g, up, box) => {
    const res = 0.25, [x0, y0, x1, y1] = box;
    const nx = Math.ceil((x1 - x0) / res) + 1, ny = Math.ceil((y1 - y0) / res) + 1;
    const free = new Uint8Array(nx * ny), core = new Uint8Array(nx * ny), lab = new Int32Array(nx * ny).fill(-1);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const x = x0 + i * res, y = y0 + j * res, k = j * nx + i;
        if (G.walk(x, y) > 0) continue;
        const inCore = g.some((o) => L.gdist(x, y, o.x, o.y) < o.r * RULES.CORE);
        core[k] = inCore ? 1 : 0;
        free[k] = up && inCore ? 0 : 1;
      }
    }
    const q = new Int32Array(nx * ny);
    let n = 0;
    for (let s = 0; s < nx * ny; s++) {
      if (!free[s] || lab[s] >= 0) continue;
      let h = 0, t = 0;
      q[t++] = s; lab[s] = n;
      while (h < t) {
        const k = q[h++], i = k % nx, j = (k / nx) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          const m = jj * nx + ii;
          if (free[m] && lab[m] < 0) { lab[m] = n; q[t++] = m; }
        }
      }
      n++;
    }
    // the pieces that reach the window's edge (the ways in and out) AND
    // touch the gate (the ground it guards, and the ground he comes from)
    const edge = new Set(), touch = new Set();
    for (let k = 0; k < nx * ny; k++) {
      if (lab[k] < 0) continue;
      const i = k % nx, j = (k / nx) | 0;
      if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) edge.add(lab[k]);
      if (!core[k]) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < nx && jj < ny && core[jj * nx + ii]) { touch.add(lab[k]); break; }
      }
    }
    return [...touch].filter((p) => edge.has(p)).length;
  };
  let gates = 0;
  for (const def of SCENES) {
    const st = L.createGame(def), G = L.geomOf(def);
    // a gate is a formation of wall things: the same picture, standing close
    const groups = [];
    for (const o of st.objects.filter((ob) => ob.solid || ob.lock)) {
      let g = groups.find((gr) => gr.some((m) => m.e === o.e && L.gdist(m.x, m.y, o.x, o.y) < 3 * (m.r + o.r)));
      if (!g) groups.push((g = []));
      g.push(o);
    }
    for (const g of groups) {
      gates++;
      const pad = 30, box = [Math.min(...g.map((o) => o.x)) - pad, Math.min(...g.map((o) => o.y)) - pad, Math.max(...g.map((o) => o.x)) + pad, Math.max(...g.map((o) => o.y)) + pad];
      const up = sides(G, g, true, box), gone = sides(G, g, false, box);
      assert.ok(up >= 2, def.id + ": the " + g[0].e + " gate shuts its gap (" + up + " side(s) with it standing — it leaks)");
      assert.equal(gone, 1, def.id + ": with the " + g[0].e + " gate eaten, the way is open (" + gone + ")");
    }
  }
  assert.ok(gates >= 5, "fixture: the places have gates to shut (" + gates + ")");
});

test("OUTLINES: every edge the renderer draws — the island's, the water's, the walls' — is a CLOSED ring, never a scrap", () => {
  // The picture's edge and the walking edge are one line: marching squares
  // over the place's own fields. A shape still INSIDE at the edge of the
  // sampled grid (a lava river running to the coast) left an open chain, and
  // tracing it from its middle split it into scraps: the Volcano Island's
  // rivers drew as a row of little bits and its crater filled in.
  const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
  const gap = (P) => Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]);
  let n = 0;
  for (const def of SCENES) {
    const O = L.outlineOf(def);
    assert.ok(O.land.length >= 1, def.id + ": the island has an outline");
    for (const [what, rings] of [["the island", O.land], ...Object.entries(O.blocks)]) {
      for (const R of rings) {
        n++;
        assert.ok(R.length >= 3 && gap(R) <= 3 * RULES.FIELD, def.id + ": a ring of " + what + " closes (" + gap(R).toFixed(1) + " from its end to its start)");
        assert.ok(area(R) >= 6, def.id + ": a ring of " + what + " is a shape, not a scrap (area " + area(R).toFixed(1) + ")");
      }
    }
  }
  assert.ok(n >= 40, "fixture: the places have outlines (" + n + ")");
  // a wall's outline is only drawn where it stands ON the island: a fence
  // that runs off the edge (the farm's do) stops at the coast, never draws
  // over the sea
  let off = 0, pts = 0;
  for (const def of SCENES) {
    const G = L.geomOf(def), O = L.outlineOf(def);
    for (const rings of Object.values(O.blocks)) for (const R of rings) for (const p of R) {
      pts++;
      if (G.isl(p[0], p[1]) > RULES.FIELD) off++;
    }
  }
  assert.ok(pts >= 200, "fixture: the places have walls to outline (" + pts + " points)");
  assert.equal(off, 0, "every wall's outline lies on the island (" + off + " of " + pts + " points stand off it)");
  // the bug itself, in miniature: a band of field INSIDE along the grid's
  // left edge is one closed ring round the band
  const nx = 20, ny = 12, F = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[j * nx + i] = i < 6 ? -1 : 1;
  const rings = L.contours(F, nx, ny, 0, 0, 1);
  assert.equal(rings.length, 1, "one shape, one ring (" + rings.length + ")");
  assert.ok(gap(rings[0]) <= 2, "…and it closes (" + gap(rings[0]).toFixed(2) + ")");
  assert.ok(Math.abs(area(rings[0]) - 5.5 * 11) < 1, "…round the whole band (area " + area(rings[0]).toFixed(2) + ", want 60.5)");
});

test("the SEGMENT INDEX is exact where it matters: within reach it is the true distance to the nearest line, beyond it never less than the reach", () => {
  // Lines (a hedge ring, a spiral path, a lava river, the layout's keep-outs)
  // are measured through an index that only looks at the segments near a
  // point — a speed-up that must not change one answer that matters.
  const segD = (x, y, g) => {
    const dx = g.bx - g.ax, dy = g.by - g.ay, l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - g.ax) * dx + (y - g.ay) * dy) / l2)) : 0;
    return Math.hypot(x - g.ax - dx * t, y - g.ay - dy * t) - g.half;
  };
  const r = L.rng(L.hashStr("segindex"));
  let near = 0, far = 0;
  for (let trial = 0; trial < 40; trial++) {
    const pts = [];
    const n = 1 + Math.floor(r() * 9);
    for (let i = 0; i < n; i++) pts.push([r() * 300, r() * 300]);
    const segs = L.segsOf(pts, 1 + r() * 20);
    const f = L.segIndex(segs, L.SHAPE_CAP);
    for (let k = 0; k < 300; k++) {
      const x = r() * 420 - 60, y = r() * 420 - 60;
      const brute = Math.min(...segs.map((g) => segD(x, y, g)));
      const v = f(x, y);
      if (brute < L.SHAPE_CAP) { near++; assert.ok(Math.abs(v - brute) < 1e-9, "within reach the index is exact (" + v + " vs " + brute + ")"); }
      else { far++; assert.ok(v >= L.SHAPE_CAP - 1e-9, "beyond reach the index never says nearer (" + v + ")"); }
    }
  }
  assert.ok(near > 2000 && far > 500, "fixture: points both near and far were tried (" + near + " / " + far + ")");
});

test("RIDERS ride their tracks — a train keeps its row, a lane goes there and back — and one the magnet catches leaves its track and is eaten", () => {
  const st = L.createGame("toyroom"), G = L.geomOf("toyroom");
  const cars = st.objects.filter((o) => o.ride);
  assert.ok(cars.length >= 3 && G.tracks[cars[0].ride].train, "fixture: the toy train has cars");
  const T = G.tracks[cars[0].ride];
  const onTrack = (o) => {
    let d = Infinity;
    for (let i = 1; i < T.gp.length; i++) {
      const a = T.gp[i - 1], b = T.gp[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((o.x - a[0]) * dx + (o.y / RULES.SQ - a[1]) * dy) / l2)) : 0;
      d = Math.min(d, Math.hypot(o.x - a[0] - dx * t, o.y / RULES.SQ - a[1] - dy * t));
    }
    return d;
  };
  const before = cars.map((o) => [o.x, o.y]);
  for (let s = 0; s < 4; s++) {
    run(st, 0.5, st.start);   // Gobble waits at the start
    for (const o of cars) assert.ok(onTrack(o) < 0.5, "a car stays on its rails (" + onTrack(o).toFixed(2) + " off)");
    // a train's cars keep their gap along the rails (round a corner the
    // straight distance shrinks a little, never to a pile-up)
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      assert.ok(L.gdist(cars[i].x, cars[i].y, cars[j].x, cars[j].y) >= 0.8 * (cars[i].r + cars[j].r), "two cars never pile up");
    }
  }
  cars.forEach((o, i) => assert.ok(Math.hypot(o.x - before[i][0], o.y - before[i][1]) > 5, "the train moves (" + o.e + ")"));
  // an open line goes there and back
  const lane = Object.values(L.geomOf("town").tracks).find((t) => !t.loop);
  assert.ok(lane, "fixture: the town has a street that is not a loop");
  for (const d of [1, 7, 19]) {
    const a = lane.pos(lane.len + d), b = lane.pos(lane.len - d);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6, "past its end a rider comes back the way it went");
  }
  // the magnet catches a car: it leaves the rails and goes down
  makeTop(st);
  const car = cars[0], p = T.pos(car.s0 + T.speed * st.t + Math.sign(T.speed) * 8);
  park(st, p.x, p.y);
  const evs = run(st, 3, { x: p.x, y: p.y });
  assert.ok(car.free || car.st === L.GONE, "the car left its track when the magnet caught it");
  assert.ok(evs.some((e) => e.type === "eat" && e.id === car.id), "…and was eaten");
});

test("a SOLID thing is a wall while it is too big — he bumps it and cannot pass — and once he is big enough he eats his way through", () => {
  // The Building Site: barrels stand in the gap of the wall between the
  // yards. Only Gobble's centre meets a wall.
  const st = L.createGame("build"), G = L.geomOf("build");
  const barrels = st.objects.filter((o) => o.solid && o.e === "🛢️");
  assert.equal(barrels.length, 2, "fixture: two barrels shut the gap");
  assert.ok(barrels.every((o) => L.activeSolid(st, o)), "at the start they are a wall");
  const gx = barrels[0].x, gy = (barrels[0].y + barrels[1].y) / 2;
  park(st, gx + 22, gy);
  const far = { x: gx - 40, y: gy };
  let evs = [], crossed = false, bad = null;
  for (let i = 0; i < 240; i++) {
    L.setTarget(st, far.x, far.y);
    L.step(st);
    evs.push(...st.events); st.events.length = 0;
    if (st.hole.x < gx - 3) crossed = true;
    if (!bad && !freeAt(st, G, st.hole.x, st.hole.y)) bad = [st.hole.x, st.hole.y];
  }
  assert.equal(bad, null, "his centre never entered a barrel");
  assert.ok(!crossed, "he could not squeeze through the gate");
  assert.ok(evs.some((e) => e.type === "bump" && e.solid), "he bumped the wall (and it said so)");
  // big enough: they are not walls any more — he eats them and walks through
  makeLevel(st, 2);
  assert.ok(barrels.every((o) => !L.activeSolid(st, o)), "at level 2 the barrels are things to eat");
  evs = run(st, 6, far);
  assert.ok(barrels.some((o) => o.st === L.GONE), "he ate a barrel");
  assert.ok(st.hole.x < gx - 10, "…and walked through the gap");
});

test("ICE CITY's ice wall (Lantern Land batch B) shuts the north of the city off until he is big enough, then he eats through it — the whole width, with no gap at the edges", () => {
  const st = L.createGame("icecity"), G = L.geomOf("icecity");
  const ice = st.objects.filter((o) => o.solid && o.e === "🧊");
  assert.equal(ice.length, 24, "fixture: 24 blocks of ice in a row");
  assert.ok(ice.every((o) => L.activeSolid(st, o)), "at the start every block is a wall");
  const wy = ice[0].y;
  // pushed north at the middle AND at both edges, he never gets past
  for (const fx of [0.5, 0.06, 0.94]) {
    const st2 = L.createGame("icecity"), x = fx * G.W;
    park(st2, x, wy + 24);
    let crossed = false, bumped = false;
    for (let i = 0; i < 240; i++) {
      L.setTarget(st2, x, wy - 40); L.step(st2);
      if (st2.events.some((e) => e.type === "bump" && e.solid)) bumped = true;
      st2.events.length = 0;
      if (st2.hole.y < wy - 3) crossed = true;
    }
    assert.ok(!crossed, "little Gobble cannot get through the ice at x=" + x.toFixed(0));
    assert.ok(bumped, "…and he bumps it, so it says why (x=" + x.toFixed(0) + ")");
  }
  // big enough: the ice is a thing to eat, and he eats his way north
  let lv = 0;
  while (lv < st.levels.R.length - 1 && ice.some((o) => L.activeSolid(st, o))) makeLevel(st, ++lv);
  assert.ok(lv >= 2 && ice.every((o) => !L.activeSolid(st, o)), "the ice turns to food only once he has grown a few times (at level " + lv + ")");
  park(st, G.W / 2, wy + 24);
  run(st, 6, { x: G.W / 2, y: wy - 40 });
  assert.ok(ice.some((o) => o.st === L.GONE), "he ate a block of ice");
  assert.ok(st.hole.y < wy - 10, "…and went through the wall");
});

test("a LOCK holds until its KEY is eaten: he bumps it, the hint points at the key at once, eating the key opens the way", () => {
  const st = L.createGame("farm"), G = L.geomOf("farm");
  const gate = st.objects.find((o) => o.lock), key = st.objects.find((o) => o.key === gate.lock);
  assert.ok(gate && key, "fixture: the farm has a locked gate and its key");
  makeLevel(st, 2);   // big enough to eat the log, were it not locked
  assert.ok(gate.r <= st.hole.r * RULES.FIT && L.activeSolid(st, gate) && !L.edible(st, gate), "the locked log is a wall, not food");
  // he walks up from the farmyard below and pushes on the gate
  park(st, gate.x, gate.y + 24);
  const inside = { x: gate.x, y: gate.y - 40 };
  let evs = [];
  for (let i = 0; i < 150; i++) { L.setTarget(st, inside.x, inside.y); L.step(st); evs.push(...st.events); st.events.length = 0; }
  assert.ok(evs.some((e) => e.type === "bump" && e.id === gate.id && e.locked), "he bumped the gate, and it said LOCKED");
  assert.equal(st.wantKey, gate.lock, "Gobble wants the key");
  assert.equal(st.hint, key.id, "the hint points at the key straight away (no waiting)");
  assert.ok(st.hole.y > gate.y, "he did not get past the gate");
  assert.equal(gate.st, L.IDLE, "the gate still stands");
  // the key: eat it and the gate opens
  park(st, key.x, key.y);
  evs = run(st, 3, { x: key.x, y: key.y });
  assert.ok(key.st === L.GONE && evs.some((e) => e.type === "unlock" && e.key === gate.lock && e.ids.includes(gate.id)), "eating the key opens the gate (unlock)");
  assert.ok(!L.activeSolid(st, gate) && L.edible(st, gate), "…and the log is now a thing to eat");
  assert.equal(st.wantKey, null, "…and he no longer wants a key");
  park(st, gate.x, gate.y + 24);
  run(st, 5, inside);
  assert.equal(gate.st, L.GONE, "he ate the gate");
  assert.ok(st.hole.y < gate.y - 10, "…and walked into the pumpkin patch");
});

test("a BOX pops when eaten and its surprises spill out; a TREE shakes its fruit down the first time he bumps it — once", () => {
  // the party's piñatas
  const st = L.createGame("party");
  const box = st.objects.find((o) => o.box === "pop");
  assert.ok(box && box.kids.length, "fixture: a piñata full of sweets");
  makeTop(st);
  park(st, box.x + 6, box.y);
  const evs = run(st, 3, { x: box.x, y: box.y });
  const pop = evs.find((e) => e.type === "pop" && e.id === box.id);
  assert.ok(box.st === L.GONE && pop, "eating the piñata pops it");
  assert.deepEqual(pop.kids.slice().sort((a, b) => a - b), box.kids.slice().sort((a, b) => a - b), "…and every sweet inside comes out");
  for (const id of box.kids) assert.notEqual(st.objects[id].st, L.HIDDEN, "a sweet is out (" + st.objects[id].e + ")");
  // the picnic's fruit trees
  const p = L.createGame("picnic");
  const tree = p.objects.find((o) => o.box === "shake");
  assert.ok(tree && tree.kids.length, "fixture: a fruit tree");
  assert.ok(tree.r > p.hole.r * RULES.FIT, "fixture: the tree is too big to eat at the start");
  park(p, tree.x + p.hole.r + tree.r * 0.3, tree.y);
  const e1 = run(p, 1.5, { x: tree.x, y: tree.y });
  assert.equal(e1.filter((e) => e.type === "shake" && e.id === tree.id).length, 1, "bumping the tree shakes it");
  assert.ok(tree.kids.every((id) => p.objects[id].st !== L.HIDDEN), "…and its fruit falls out");
  const e2 = run(p, 4, { x: tree.x, y: tree.y });
  assert.equal(e2.filter((e) => e.type === "shake").length, 0, "a tree shakes once — bumping again does nothing more");
});

test("a CHAIN topples: eat one of a row and the rest roll in after it, one by one, with Gobble standing still", () => {
  for (const id of ["sports", "music"]) {
    const st = L.createGame(id);
    const first = st.objects.find((o) => o.chain);
    const row = st.objects.filter((o) => o.chain === first.chain);
    assert.ok(row.length >= 5, "fixture: " + id + " has a row that topples (" + row.length + ")");
    makeLevel(st, first.tier - 1);
    // stand right on the end of the row
    const end = row.reduce((a, o) => (o.order < a.order ? o : a), row[0]);
    park(st, end.x, end.y);
    const at = { x: end.x, y: end.y };
    const evs = run(st, 5, at);
    assert.ok(row.every((o) => o.st === L.GONE), id + ": the whole row rolled in (" + row.filter((o) => o.st === L.GONE).length + " of " + row.length + ")");
    const order = evs.filter((e) => e.type === "eat" && row.some((o) => o.id === e.id)).map((e) => st.objects[e.id].order);
    assert.equal(order.length, row.length, id + ": each went down once");
    assert.ok(Math.hypot(st.hole.x - at.x, st.hole.y - at.y) < 2, id + ": …while he stood still");
  }
});

test("a CURRENT carries him (a river, a conveyor belt, a moving walkway, a rainbow slide) — let go and he floats along", () => {
  for (const id of ["jungle", "factory", "airport", "cloud"]) {
    const st = L.createGame(id), G = L.geomOf(id);
    const f = G.flows[0];
    const k = Math.floor(f.pts.length / 2), a = f.pts[Math.max(0, k - 1)], b = f.pts[Math.min(f.pts.length - 1, k)];
    const mid = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    park(st, mid.x, mid.y);
    L.setTarget(st, mid.x, mid.y);   // a finger let go where he stands
    const x0 = st.hole.x, y0 = st.hole.y, evs = [];
    for (let i = 0; i < 60; i++) { L.step(st); evs.push(...st.events); st.events.length = 0; }
    // downstream: along the flow's own direction (on the ground)
    const ux = b[0] - a[0], uy = (b[1] - a[1]) / RULES.SQ, ul = Math.hypot(ux, uy);
    const moved = ((st.hole.x - x0) * ux + ((st.hole.y - y0) / RULES.SQ) * uy) / ul;
    assert.ok(moved > f.v * 0.3, id + ": the " + f.look + " carried him " + moved.toFixed(1) + " units downstream in a second");
    assert.equal(evs.filter((e) => e.type === "flow").length, 1, id + ": stepping in says so, once (" + f.look + ")");
  }
});

test("ICE: on the ice he SLIDES — slow to start, slow to stop — and off it he stops at once", () => {
  const st = L.createGame("snow"), G = L.geomOf("snow");
  const Z = G.zone(L.sceneById("snow").slide[0]);
  // the middle of the ice
  let sx = 0, sy = 0;
  for (const k of Z.cells) { sx += G.cx(k); sy += G.cy(k); }
  const c = G.okNear(sx / Z.cells.length, sy / Z.cells.length), mid = { x: G.cx(c), y: G.cy(c) };
  assert.ok(G.slideAt(mid.x, mid.y), "fixture: the middle of the lake is ice");
  park(st, mid.x, mid.y);
  let evs = run(st, 0.15, { x: mid.x + 60, y: mid.y });
  const sp = Math.hypot(st.hole.vx, st.hole.vy);
  assert.ok(sp < RULES.VMAX * 0.5, "on ice he gets going slowly (" + sp.toFixed(1) + " after 0.15s)");
  assert.equal(evs.filter((e) => e.type === "ice").length, 1, "stepping on the ice says so, once");
  run(st, 0.6, { x: mid.x + 60, y: mid.y });
  // let go: he slides on
  const x1 = st.hole.x;
  evs = run(st, 0.3, { x: st.hole.x, y: st.hole.y });
  assert.ok(st.hole.x - x1 > 3, "let go on the ice and he slides on (" + (st.hole.x - x1).toFixed(1) + ")");
  // the same off the ice: he stops at once
  const g = L.createGame("snow");
  park(g, g.start.x, g.start.y);
  assert.ok(!G.slideAt(g.start.x, g.start.y), "fixture: the start is not ice");
  run(g, 0.15, { x: g.start.x + 30, y: g.start.y });
  const x2 = g.hole.x;
  run(g, 0.3, { x: g.hole.x, y: g.hole.y });
  assert.ok(Math.abs(g.hole.x - x2) < 0.5, "off the ice he stops where the finger lets go");
});

test("PORTALS: step on one and out of its partner you come — and you are not bounced straight back", () => {
  for (const id of ["space", "circus"]) {
    const st = L.createGame(id), G = L.geomOf(id);
    const e = G.ends.find((x) => x.live), to = G.ends[e.to];
    park(st, e.x, e.y);
    let evs = run(st, L.DT, { x: e.x, y: e.y });
    const w = evs.find((x) => x.type === "warp");
    assert.ok(w, id + ": stepping on the portal warps him");
    assert.ok(L.gdist(st.hole.x, st.hole.y, to.x, to.y) < 1, id + ": …out of its partner");
    evs = run(st, 1, { x: st.hole.x, y: st.hole.y });
    assert.equal(evs.filter((x) => x.type === "warp").length, 0, id + ": standing on the far end does not send him back");
    // walk off and come back: now it works again
    // a spot a short straight walk from the far end, on the same ground
    const straight = (p) => { for (let t = 0; t <= 1; t += 0.05) if (G.walk(to.x + (p.x - to.x) * t, to.y + (p.y - to.y) * t) > -1) return false; return true; };
    const away = G.okCells.map((k) => ({ x: G.cx(k), y: G.cy(k) })).find((p) => {
      const d = L.gdist(p.x, p.y, to.x, to.y);
      return d > RULES.PORTAL_R * 2 + 12 && d < RULES.PORTAL_R * 2 + 20 && straight(p) && G.ends.every((x) => L.gdist(p.x, p.y, x.x, x.y) > RULES.PORTAL_R * 2);
    });
    assert.ok(away, id + ": fixture: somewhere to walk off to");
    run(st, 2, away);
    assert.equal(st.warpLock, -1, id + ": walking away wakes the far end again");
  }
});

test("ROUTES: a finger across the water sends him ROUND it (or over a bridge) — never through it", () => {
  for (const id of ["themepark", "castle", "picnic"]) {
    const st = L.createGame(id), G = L.geomOf(id);
    const water = L.outlineOf(id).blocks.water;
    assert.ok(water && water.length, "fixture: " + id + " has water");
    // just off the water's left and right, at its middle height
    const R = water[0];
    const xs = R.map((p) => p[0]), ys = R.map((p) => p[1]);
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const okAt = (x, y) => G.walk(x, y) <= -2 && G.routeFrac(x, y) < 1;
    let A = null, B = null;
    for (let d = 6; d < 60 && !(A && B); d += 2) {
      if (!A && okAt(Math.min(...xs) - d, cy)) A = { x: Math.min(...xs) - d, y: cy };
      if (!B && okAt(Math.max(...xs) + d, cy)) B = { x: Math.max(...xs) + d, y: cy };
    }
    assert.ok(A && B, "fixture: ground on both sides of " + id + "'s water");
    park(st, A.x, A.y);
    let bad = null, arrived = false;
    for (let i = 0; i < 60 * 30 && !arrived; i++) {
      L.setTarget(st, B.x, B.y);
      L.step(st); st.events.length = 0;
      if (!bad && !freeAt(st, G, st.hole.x, st.hole.y)) bad = [st.hole.x.toFixed(1), st.hole.y.toFixed(1)];
      if (L.gdist(st.hole.x, st.hole.y, B.x, B.y) < 3) arrived = true;
    }
    assert.equal(bad, null, id + ": he never stood in the water");
    assert.ok(arrived, id + ": he got to the other side");
  }
});

test("PRESSED AGAINST A HEDGE he still finds his way (he plans from his own side of it, not from the nearest open cell across it)", () => {
  // The hedge maze: where his centre stands so close to a hedge that no
  // walking cell is free, the nearest free cell by straight distance can be
  // on the far side — a path planned from there starts across the hedge and
  // he never moved (the bot played the maze for ever). Found by searching the
  // maze for such spots, so the test does not depend on one coordinate.
  const G = L.geomOf("maze");
  const spots = [];
  for (let y = 4; y < G.H - 4 && spots.length < 8; y += 0.5) {
    for (let x = 4; x < G.W - 4 && spots.length < 8; x += 0.5) {
      if (G.walk(x, y) > -0.2) continue;
      const k = G.cellOf(x, y);
      if (G.ok[k]) continue;
      const m = G.okNear(x, y);
      let crosses = false;
      for (let t = 0.1; t <= 1; t += 0.1) if (G.walk(x + (G.cx(m) - x) * t, y + (G.cy(m) - y) * t) > 0) { crosses = true; break; }
      if (crosses && G.routeFrac(x, y) < 1) spots.push({ x, y });
    }
  }
  assert.ok(spots.length >= 3, "fixture: the maze has spots pressed against a hedge (" + spots.length + ")");
  for (const s of spots) {
    const st = L.createGame("maze");
    park(st, s.x, s.y);
    run(st, 3, G.mid);
    // Measured: planning from his own side, he is ~210 units on his way in
    // three seconds; planning from across the hedge, he only eases 8-15
    // units along it (round the corner) and stops. So "set off" means far.
    assert.ok(L.gdist(st.hole.x, st.hole.y, s.x, s.y) > 60, "from (" + s.x + "," + s.y + ") he set off toward the middle (moved " + L.gdist(st.hole.x, st.hole.y, s.x, s.y).toFixed(1) + ")");
  }
});

// ---- THE SUPER SLURP (§15.6) ---------------------------------------------
// Where the magnet's own pull ends for a thing, and how much further the
// super slurp reaches (the engine's two formulas, restated).
const magnetReach = (h, o) => h.r + o.r + RULES.PULL[0] + h.r * RULES.PULL[1];
const slurpReach = (h, o) => magnetReach(h, o) + RULES.SLURP.reach[0] + h.r * RULES.SLURP.reach[1];
// The straight line from a to b, judged by brute force at a fine step:
// does it cross water (or the edge of the world), a wall of things, or a
// live portal end? (The engine traces it; this samples it every 0.1 unit.)
function lineOf(st, G, x0, y0, x1, y1) {
  const solids = st.objects.filter((o) => L.activeSolid(st, o));
  const d = Math.hypot(x1 - x0, y1 - y0), out = { water: false, solid: false, portal: false };
  for (let s = 0; s <= d; s += 0.1) {
    const x = x0 + ((x1 - x0) * s) / d, y = y0 + ((y1 - y0) * s) / d;
    if (G.walk(x, y) > 0) out.water = true;
    if (solids.some((o) => L.gdist(x, y, o.x, o.y) < o.r * RULES.CORE)) out.solid = true;
    if (G.ends.some((E) => E.live && L.gdist(x, y, E.x, E.y) < RULES.PORTAL_R * 1.2)) out.portal = true;
  }
  out.open = !out.water && !out.solid && !out.portal;
  return out;
}
// A spot for Gobble at ground distance `d` from thing o where his centre may
// stand, whose line to o is open air (want "open") or crosses water and
// nothing else (want "water").
function spotFor(st, G, o, d, want) {
  // a line to o crosses water only if something within d of o is not
  // ground: when a fine scan of that disc finds nothing, no spot can be
  // across water from it (this skip only ever shortens the search)
  if (want === "water") {
    let wet = false;
    for (let rr = 1.5; rr <= d + 1e-9 && !wet; rr += 1.5) {
      const n = Math.max(8, Math.ceil((2 * Math.PI * rr) / 1.5));
      for (let k = 0; k < n && !wet; k++) {
        const ang = (k / n) * Math.PI * 2;
        if (G.walk(o.x + Math.cos(ang) * rr, o.y + Math.sin(ang) * rr * RULES.SQ) > 0) wet = true;
      }
    }
    if (!wet) return null;
  }
  for (let a = 0; a < 64; a++) {
    const ang = (a / 64) * Math.PI * 2;
    const x = o.x + Math.cos(ang) * d, y = o.y + Math.sin(ang) * d * RULES.SQ;
    if (x < 1 || y < 1 || x > G.W - 1 || y > G.H - 1 || !freeAt(st, G, x, y) || G.walk(x, y) > -1) continue;
    const ln = lineOf(st, G, x, y, o.x, o.y);
    if (want === "open" ? ln.open : ln.water && !ln.solid && !ln.portal) return { x, y };
  }
  return null;
}
// Clear the ground round a spot of every other thing he could eat, so a
// fixture measures ONE thing (a gulp of a neighbour would grow him, and a
// bigger Gobble reaches further).
function clearAround(st, P, keep, radius) {
  for (const o of st.objects) {
    if (o === keep || o.st !== L.IDLE || L.activeSolid(st, o)) continue;
    if (L.gdist(o.x, o.y, P.x, P.y) < radius) o.st = L.GONE;
  }
}

test("SUPER SLURP (§15.6): ten in a row sets it off — exactly once a run, for SLURP.secs, however long the run goes on; a run that breaks and builds again sets it off again", () => {
  const S = RULES.SLURP;
  const st = L.createGame("toyroom"), h = st.hole;
  // things that fit, dropped onto him 0.2s apart (a run keeps going while
  // each gulp comes within 0.6s of the last)
  const bites = st.objects.filter((o) => o.tier === 1 && o.st === L.IDLE && !o.ride && !o.chain && !o.key && o.r <= h.r * RULES.FIT);
  assert.ok(bites.length >= 30, "fixture: plenty of bites to drop (" + bites.length + ")");
  const log = [], timer = [];
  let n = 0, k = 0, maxT = 0;
  const tick = () => {
    L.setTarget(st, h.x, h.y); L.step(st);
    for (const e of st.events) log.push({ n, slurpT: st.slurpT, ...e });
    st.events.length = 0;
    timer[n] = st.slurpT;
    maxT = Math.max(maxT, st.slurpT);
    n++;
  };
  const runOf = (gulps) => { for (let i = 0; i < gulps * 12; i++) { if (i % 12 === 0) { const o = bites[k++]; o.x = h.x; o.y = h.y; } tick(); } };
  const rest = (secs) => { for (let i = 0; i < Math.round(secs / L.DT); i++) tick(); };
  runOf(15);                     // 15 gulps: the combo tops out at 10 and stays there
  const n1 = n;
  rest(3);                       // the run breaks (>0.6s), and the slurp runs out
  runOf(15);
  rest(3);
  const slurps = log.filter((e) => e.type === "slurp");
  assert.equal(slurps.length, 2, "one super slurp for each run of gulps — it does not go off again while a run tops out at " + S.at);
  assert.ok(slurps[0].n < n1 && slurps[1].n >= n1, "one in each run");
  for (const s of slurps) {
    // the gulp that set it off is in the same step: the combo is exactly AT
    const set = log.filter((e) => e.type === "eat" && e.n === s.n);
    assert.equal(set.length, 1, "fixture: one gulp in the step that set it off");
    assert.equal(set[0].combo, S.at, "it goes off on the gulp whose combo reaches " + S.at + " (saw " + set[0].combo + ")");
    assert.equal(s.slurpT, S.secs, "it starts at SLURP.secs");
    // …and it lasts SLURP.secs (the run keeps gulping, which must not stretch it)
    let end = s.n;
    while (end < timer.length && timer[end] > 0) end++;
    const lasted = (end - s.n) * L.DT;
    assert.ok(Math.abs(lasted - S.secs) <= 2 * L.DT, "it lasts " + S.secs + "s (" + lasted.toFixed(3) + "s)");
  }
  // no gulp short of AT ever set one off
  for (const e of log.filter((x) => x.type === "eat" && x.combo < S.at)) {
    assert.ok(!log.some((s) => s.type === "slurp" && s.n === e.n), "a gulp with combo " + e.combo + " set off a slurp");
  }
  assert.equal(maxT, S.secs, "it never stacks past SLURP.secs");
  assert.equal(st.slurpT, 0, "and it runs out");
  // the combo really did top out and stay there in each run (or "once a run"
  // would be untested)
  const tens = log.filter((e) => e.type === "eat" && e.combo === S.at).length;
  assert.ok(tens >= 6, "fixture: the runs kept gulping at the top of the combo (" + tens + " gulps at " + S.at + ")");
});

test("SUPER SLURP: while it lasts his pull reaches FURTHER — a thing past the magnet's own reach zooms in through open air — and pulls SLURP.speed times as FAST", () => {
  const S = RULES.SLURP;
  // THE SPEED: one step's pull on the same thing in the same spot, inside
  // the magnet's own reach, without and with a slurp (neither step reaches
  // the rim, so neither is cut short)
  {
    const pullOnce = (slurp) => {
      const st = L.createGame("toyroom"), h = st.hole;
      const o = st.objects.find((ob) => ob.tier === 1 && !ob.starter && !ob.ride);
      const d = (h.r - o.r * 0.35 + magnetReach(h, o)) / 2;
      clearAround(st, { x: o.x - d, y: o.y }, o, slurpReach(h, o) + 20);
      park(st, o.x - d, o.y);
      st.slurpT = slurp ? S.secs : 0;
      const x0 = o.x, y0 = o.y;
      L.step(st); st.events.length = 0;
      assert.equal(o.st, L.IDLE, "fixture: one step does not reach the rim");
      return L.gdist(o.x, o.y, x0, y0);
    };
    const plain = pullOnce(false), fast = pullOnce(true);
    assert.ok(plain > 0, "fixture: the magnet pulls it");
    assert.ok(Math.abs(fast / plain - S.speed) < 1e-6, "the pull is " + S.speed + " times as fast (" + (fast / plain).toFixed(4) + "x)");
  }
  // THE REACH: in every place, a thing halfway between the magnet's own
  // reach and the slurp's, with open air between — without a slurp it does
  // not stir; with one it zooms in and is eaten while the slurp lasts
  let tested = 0;
  for (const def of SCENES) {
    const G = L.geomOf(def);
    const st0 = L.createGame(def), h0 = st0.hole;
    let o0 = null, P = null;
    for (const o of st0.objects) {
      if (o.st !== L.IDLE || o.ride || o.finale || o.starter || L.activeSolid(st0, o) || o.r > h0.r * RULES.FIT) continue;
      P = spotFor(st0, G, o, (magnetReach(h0, o) + slurpReach(h0, o)) / 2, "open");
      if (P) { o0 = o; break; }
    }
    if (!o0) continue;
    tested++;
    for (const slurp of [false, true]) {
      const st = L.createGame(def), o = st.objects[o0.id];
      clearAround(st, P, o, slurpReach(st.hole, o) + 20);
      park(st, P.x, P.y);
      const x0 = o.x, y0 = o.y;
      let zoom = false;
      for (let i = 0; i < Math.round(S.secs / L.DT) && o.st !== L.GONE; i++) {
        if (slurp && i === 0) st.slurpT = S.secs;
        L.setTarget(st, P.x, P.y); L.step(st); st.events.length = 0;
        if (o.zoom) zoom = true;
      }
      if (!slurp) {
        assert.ok(o.x === x0 && o.y === y0 && o.st === L.IDLE, def.id + ": without a slurp a thing past the magnet's reach does not stir");
        assert.ok(!zoom, def.id + ": …and nothing zooms");
      } else {
        assert.equal(o.st, L.GONE, def.id + ": with a slurp it zooms in and is eaten while the slurp lasts (" + o.e + ", " + L.gdist(o.x, o.y, P.x, P.y).toFixed(1) + " away at the end)");
        assert.ok(zoom, def.id + ": …drawn zooming (it came from past the magnet's own reach)");
      }
    }
  }
  assert.ok(tested >= 20, "fixture: most places have open air to slurp across (" + tested + " of " + SCENES.length + ")");
});

test("SUPER SLURP: the pull never reaches ACROSS WATER, and never takes the FINALE (which he goes to eat himself) — not even as the tenth gulp in a row", () => {
  const S = RULES.SLURP;
  // ACROSS WATER: a thing in the slurp's reach, but over water from him
  let crossed = 0;
  for (const def of SCENES) {
    const G = L.geomOf(def);
    let fx = null;
    const st0 = L.createGame(def);   // the search changes nothing, so one game serves every size
    for (let lv = 0; lv <= 4 && !fx; lv++) {
      makeLevel(st0, lv);
      const h0 = st0.hole;
      for (const o of st0.objects) {
        // (a RUNAWAY moves on its own, so "it stays put" cannot be its question)
        if (o.st !== L.IDLE || o.ride || o.run || o.finale || L.activeSolid(st0, o) || o.r > h0.r * RULES.FIT) continue;
        const P = spotFor(st0, G, o, (magnetReach(h0, o) + slurpReach(h0, o)) / 2, "water");
        if (P) { fx = { lv, id: o.id, P }; break; }
      }
    }
    if (!fx) continue;
    crossed++;
    const st = L.createGame(def); makeLevel(st, fx.lv);
    const o = st.objects[fx.id];
    clearAround(st, fx.P, o, slurpReach(st.hole, o) + 20);
    park(st, fx.P.x, fx.P.y);
    st.slurpT = S.secs;
    const x0 = o.x, y0 = o.y;
    let zoom = false;
    for (let i = 0; i < Math.round(S.secs / L.DT); i++) { L.setTarget(st, fx.P.x, fx.P.y); L.step(st); st.events.length = 0; if (o.zoom) zoom = true; }
    assert.ok(o.x === x0 && o.y === y0 && o.st === L.IDLE && !zoom, def.id + ": a thing over the water from him stays put (" + o.e + ")");
  }
  assert.ok(crossed >= 6, "fixture: places with water (or a gap in the world) to slurp across (" + crossed + ")");
  // THE FINALE: in reach of the slurp, through open air, at the top size —
  // and it stays put
  let finales = 0;
  for (const def of SCENES) {
    const G = L.geomOf(def);
    const st = L.createGame(def);
    makeTop(st);
    for (const o of st.objects) if (o.key) st.unlocked[o.key] = true;
    const fin = st.objects.find((o) => o.finale);
    assert.ok(fin.r <= st.hole.r * RULES.FIT, "fixture: " + def.id + "'s finale fits at the top size");
    const P = spotFor(st, G, fin, magnetReach(st.hole, fin) + (slurpReach(st.hole, fin) - magnetReach(st.hole, fin)) * 0.4, "open");
    if (!P) continue;
    finales++;
    clearAround(st, P, fin, slurpReach(st.hole, fin) + 20);
    park(st, P.x, P.y);
    st.slurpT = S.secs;
    const x0 = fin.x, y0 = fin.y;
    for (let i = 0; i < 60; i++) { L.setTarget(st, P.x, P.y); L.step(st); st.events.length = 0; }
    assert.ok(fin.x === x0 && fin.y === y0 && fin.st === L.IDLE && !fin.zoom, def.id + ": the slurp leaves the finale where it stands — he goes and eats it himself");
  }
  assert.ok(finales >= 20, "fixture: the finale has open ground round it in most places (" + finales + ")");
  // THE FINALE AS THE TENTH IN A ROW: eating it never sets one off (the win
  // takes the stage)
  for (const id of ["toyroom", "party"]) {
    const st = L.createGame(id);
    makeTop(st);
    const fin = st.objects.find((o) => o.finale);
    for (const o of st.objects) if (o !== fin) o.st = L.GONE;
    park(st, fin.x, fin.y);
    const evs = [];
    for (let i = 0; i < 180 && !st.won; i++) {
      st.combo = S.at - 1; st.lastEatT = st.t;     // the run is one gulp short
      L.setTarget(st, fin.x, fin.y); L.step(st); evs.push(...st.events); st.events.length = 0;
    }
    const ate = evs.find((e) => e.type === "eat" && e.finale);
    assert.ok(ate && ate.combo === S.at, id + ": fixture: the finale went down as the tenth in a row (combo " + (ate && ate.combo) + ")");
    assert.equal(evs.filter((e) => e.type === "slurp").length, 0, id + ": eating the finale never sets off a super slurp");
    assert.equal(st.slurpT, 0, id + ": …and none is running");
  }
});

test("PORTALS: standing on the end he came out of, with the way back through it, he walks off, it wakes, and back through he goes — never stood on it for ever", () => {
  // Found in space once a super slurp sent the bot back for a crumb: the end
  // he arrives at sleeps until he has walked away from it, and a way that
  // went back through that same end headed him for the spot he was already
  // standing on — so he stood there, and it never woke. Derived: every live
  // end of every place with portals, small and big.
  let cases = 0;
  for (const def of SCENES) {
    const G = L.geomOf(def);
    G.ends.forEach((X, xi) => {
      if (!X.live) return;
      const to = G.ends[X.to];
      // a spot just past the far end, on open ground and off every portal
      let T = null;
      for (const k of G.okCells) {
        const x = G.cx(k), y = G.cy(k), d = L.gdist(x, y, to.x, to.y);
        if (d < RULES.PORTAL_R * 2 + 6 || d > RULES.PORTAL_R * 2 + 16) continue;
        if (G.ends.some((E) => L.gdist(x, y, E.x, E.y) < RULES.PORTAL_R * 2)) continue;
        if (!T || d < T.d) T = { x, y, d };
      }
      assert.ok(T, def.id + ": fixture: open ground past end " + xi + "'s partner");
      for (const lv of [0, 3]) {
        const st = L.createGame(def); makeLevel(st, lv);
        park(st, X.x, X.y);
        st.warpLock = xi;                  // he has just come out of this end
        let through = false, there = false;
        for (let i = 0; i < 60 * 4 && !there; i++) {
          L.setTarget(st, T.x, T.y); L.step(st);
          // a portal says "warp"; a CANNON (§17) says "launch" and flies him
          for (const e of st.events) if ((e.type === "warp" || e.type === "launch") && e.from[0] === Math.round(X.x * 1000) / 1000 && e.from[1] === Math.round(X.y * 1000) / 1000) through = true;
          st.events.length = 0;
          there = L.gdist(st.hole.x, st.hole.y, T.x, T.y) < 3;
        }
        assert.ok(through && there, def.id + " level " + lv + ": from the sleeping end " + xi + " he went back through it and on (through " + through + ", there " + there + ", " + L.gdist(st.hole.x, st.hole.y, X.x, X.y).toFixed(1) + " from where he stood)");
        cases++;
      }
    });
  }
  assert.ok(cases >= 24, "fixture: every live end of the portal places, twice (" + cases + ")");
});

test("a LINE that looks clear but grazes a wall: he still gets there (the straight-line check traces the line, it does not sample it every 2 units)", () => {
  // Two spots the bot found stuck for good once a super slurp sent it past
  // them: a cave wall that juts out by half a unit, and a beach shore that
  // juts out by a tenth of one, each between the samples of the old
  // every-2-units look. It called the way straight, he was pressed into the
  // bulge, and he never moved again (0.0 units in 5s on both). Random lines
  // that graze a wall do NOT reproduce it — 26 measured, and the old look
  // got there on every one by sliding — so these two, found by play, are
  // the fixtures that can tell the two looks apart. Each asserts the
  // geometry that makes it one.
  const looksClear2 = (G, a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
    for (let i = 1; i <= n; i++) if (G.walk(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n) > 0) return false;
    return true;
  };
  const grazes = (G, a, b) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    let w = -Infinity;
    for (let s = 0; s <= d; s += 0.05) w = Math.max(w, G.walk(a.x + ((b.x - a.x) * s) / d, a.y + ((b.y - a.y) * s) / d));
    return w;
  };
  for (const fx of [
    // the cave: the straight line itself grazes a jutting wall
    { id: "cave", lv: 3, A: { x: 275.36, y: 387.23 }, B: { x: 273.5, y: 404.9 }, via: { x: 273.5, y: 404.9 } },
    // the beach: the line to the first path cell on the way grazes the shore
    { id: "beach", lv: 4, A: { x: 121.32, y: 456.8 }, B: { x: 118.6, y: 529.8 }, via: { x: 122.5, y: 522.5 } },
  ]) {
    const G = L.geomOf(fx.id);
    const st = L.createGame(fx.id); makeLevel(st, fx.lv);
    assert.ok(freeAt(st, G, fx.A.x, fx.A.y) && freeAt(st, G, fx.B.x, fx.B.y), "fixture: " + fx.id + ": both ends are ground he may stand on");
    assert.ok(looksClear2(G, fx.A, fx.via), "fixture: " + fx.id + ": a look every 2 units sees no wall on the line");
    assert.ok(grazes(G, fx.A, fx.via) > 0.05, "fixture: " + fx.id + ": …but the line does cross the ground's edge (" + grazes(G, fx.A, fx.via).toFixed(3) + ")");
    park(st, fx.A.x, fx.A.y);
    let there = -1, bad = null;
    for (let i = 0; i < 60 * 3 && there < 0; i++) {
      L.setTarget(st, fx.B.x, fx.B.y); L.step(st); st.events.length = 0;
      if (!bad && !freeAt(st, G, st.hole.x, st.hole.y)) bad = [st.hole.x.toFixed(2), st.hole.y.toFixed(2)];
      if (L.gdist(st.hole.x, st.hole.y, fx.B.x, fx.B.y) < 1) there = st.t;
    }
    assert.equal(bad, null, fx.id + ": his centre never stood where it may not");
    assert.ok(there >= 0, fx.id + ": he got there (moved " + L.gdist(st.hole.x, st.hole.y, fx.A.x, fx.A.y).toFixed(1) + ", still " + L.gdist(st.hole.x, st.hole.y, fx.B.x, fx.B.y).toFixed(1) + " away)");
  }
});

// ---- phase 5 (§17): the new things a place can do --------------------------
// A small test PLACE, put in the list for the length of one test (sceneById
// reads the list), so each new rule is driven on its own, away from the
// shipped places' crowds.
const TR = [[3.1, 3.6], [4.8, 5.4], [7.0, 7.8], [10.0, 11.0], [14.0, 15.0], [19.5, 21.0]];
function lab(id, extra, add) {
  // about the crowd of a real place (the farm holds 155 / 96 / 69 / 34 / 16):
  // every grow needs its bites to be there
  const base = [[["🍬", 150]], [["🍪", 90]], [["🍩", 60]], [["🎁", 30]], [["🏠", 16]]];
  const tiers = base.map((items, i) => ({ r: TR[i], items: items.concat((add && add[i]) || []) }));
  return Object.assign({
    id: "lab-" + id, name: "Lab", door: "🧪", color: "#888888", ground: "wood", hole: "gobble",
    backdrop: ["#ffffff", "#eeeeee"], start: [0.5, 0.9], starters: 0, tiers,
    finale: { e: "🏰", r: 20, at: [0.5, 0.12], say: "the castle" },
  }, extra);
}
function withLab(def, fn) {
  SCENES.push(def);
  try { return fn(def); } finally { SCENES.splice(SCENES.indexOf(def), 1); }
}
// Steer onto a spot every step for `seconds`, collecting the events.
function steerTo(st, x, y, seconds, each) {
  const evs = [];
  for (let i = 0, n = Math.round(seconds / L.DT); i < n; i++) {
    L.setTarget(st, x, y); L.step(st);
    evs.push(...st.events.map((e) => ({ t: st.t, ...e })));
    st.events.length = 0;
    if (each) each(i);
  }
  return evs;
}
// Eat one thing: park right on it and wait for the gulp.
function eatOne(st, o) {
  park(st, o.x, o.y);
  const evs = run(st, 1.2, { x: o.x, y: o.y });
  assert.equal(o.st, L.GONE, "fixture: " + o.e + " was eaten");
  return evs;
}

test("OPENERS (§17): a lock waits for EVERY key and button with its name — each says how far it has got, the last opens it, once", () => {
  withLab(lab("open", {}, [
    [["🗝️", 3, { key: "gate", glow: true }]], [], [],
    [["🔴", 1, { press: "gate", at: { pts: [[0.2, 0.6]] } }], ["🚧", 2, { lock: "gate", at: { line: [[0.45, 0.4], [0.55, 0.4]] } }]],
  ]), (def) => {
    const st = L.createGame(def.id), G = L.geomOf(def.id);
    const keys = st.objects.filter((o) => o.key), button = st.objects.find((o) => o.press), gates = st.objects.filter((o) => o.lock);
    assert.equal(keys.length, 3, "fixture: three keys");
    assert.ok(button && gates.length === 2, "fixture: a button and two gates");
    assert.ok(gates.every((g) => L.activeSolid(st, g)), "the gates start shut");
    assert.ok(!L.edible(st, button) && L.wanted(st, button), "a button is never food — but it is somewhere to go");
    // the hint, asked for a key, points at the NEAREST opener still to do
    // (one key used to be kept per name; a second was invisible)
    st.wantKey = "gate";
    const firstHint = L.nextOpener(st, "gate");
    assert.ok(firstHint && !firstHint.pressed, "the hint has an opener to point at");
    const all = [];
    let n = 0;
    for (const k of keys) {
      const evs = eatOne(st, k);
      all.push(...evs);
      n++;
      const op = evs.find((e) => e.type === "opener");
      assert.ok(op && op.how === "key" && op.n === n && op.of === 4 && op.key === "gate", "key " + n + " says " + n + " of 4 (" + JSON.stringify(op) + ")");
      assert.ok(gates.every((g) => L.activeSolid(st, g)), "…and the gates stay shut");
      assert.ok(!evs.some((e) => e.type === "unlock"), "…and nothing opens yet");
    }
    assert.equal(L.nextOpener(st, "gate"), button, "only the button is left: the hint points at it");
    assert.deepEqual(L.botTarget(st), { x: button.x, y: button.y }, "…and so does the bot");
    // roll onto the button from a little way off
    park(st, button.x + 24, button.y);
    const evs = steerTo(st, button.x, button.y, 2);
    all.push(...evs);
    const press = evs.find((e) => e.type === "opener" && e.how === "press");
    assert.ok(button.pressed && press && press.n === 4 && press.of === 4, "rolling onto the button presses it: 4 of 4");
    assert.equal(all.filter((e) => e.type === "unlock").length, 1, "the gate opens exactly once");
    assert.ok(gates.every((g) => !L.activeSolid(st, g)), "…and the gates are open");
    assert.equal(button.st, L.IDLE, "a pressed button stays in the floor (never eaten by rolling over it)");
    assert.ok(G.walk(button.x, button.y) <= 0, "fixture: the button stands on the ground");
  });
});

test("OPENERS: a save keeps the keys and the buttons — the lock opens on restore only if EVERY opener was done; a hostile save presses nothing else", () => {
  withLab(lab("opensave", {}, [
    [["🗝️", 2, { key: "gate" }]], [], [],
    [["🔴", 1, { press: "gate", at: { pts: [[0.2, 0.6]] } }], ["🚧", 2, { lock: "gate", at: { line: [[0.45, 0.4], [0.55, 0.4]] } }]],
  ]), (def) => {
    const st = L.createGame(def.id);
    const keys = st.objects.filter((o) => o.key), button = st.objects.find((o) => o.press);
    eatOne(st, keys[0]);
    button.pressed = true;
    const half = L.restore(L.snapshot(st));
    assert.ok(half && !half.unlocked.gate, "one key and the button: still locked after a restore");
    assert.ok(half.objects[button.id].pressed, "…the button is still pressed");
    eatOne(st, keys[1]);
    const done = L.restore(L.snapshot(st));
    assert.ok(done.unlocked.gate, "every opener done: open after a restore");
    // hostile: a key id, junk and out-of-range values in `pressed`
    const snap = L.snapshot(L.createGame(def.id));
    snap.pressed = [keys[0].id, "x", 1e9, -1, 2.5, null, button.id];
    const h = L.restore(snap);
    assert.ok(h, "a hostile save still restores");
    assert.ok(h.objects[button.id].pressed && !h.objects[keys[0].id].pressed, "only a real button can be pressed by a save");
    assert.ok(!h.unlocked.gate, "…and the lock stays shut (its keys were never eaten)");
  });
  // a place with ONE key behaves exactly as before: it opens, and says only that
  const st = L.createGame("farm");
  const key = st.objects.find((o) => o.key);
  const evs = eatOne(st, key);
  assert.ok(evs.some((e) => e.type === "unlock"), "the farm's one key still opens its gate");
  assert.ok(!evs.some((e) => e.type === "opener"), "…and a single key needs no 'one of one'");
});

test("BUMPERS (§17): a bouncy thing too big to eat knocks him back — boing — never into the water, and once he is big enough he eats it", () => {
  withLab(lab("bump", { blocks: [{ circle: [0.5 + 52 / 420, 0.5, 0.03] }] }, [
    [], [], [], [["🍄", 1, { bounce: true, at: { pts: [[0.5, 0.5]] } }]],
  ]), (def) => {
    const st = L.createGame(def.id), G = L.geomOf(def.id);
    const b = st.objects.find((o) => o.bounce);
    assert.ok(b && b.r > st.hole.r * RULES.FIT && L.activeSolid(st, b), "fixture: a bumper too big to eat is a wall");
    // he comes at it from the side the pond is on: every knock throws him
    // toward the water
    park(st, b.x + b.r * RULES.CORE + 6, b.y);
    // how far from the bumper he gets once he has touched it: held against a
    // plain wall he stays pressed on it; a knock throws him back out
    const touch = b.r * RULES.CORE + 1;
    let bad = null, knocks = 0, inside = 0, touched = false, thrown = 0;
    const evs = steerTo(st, b.x, b.y, 5, () => {
      if (!bad && !freeAt(st, G, st.hole.x, st.hole.y)) bad = [st.hole.x.toFixed(2), st.hole.y.toFixed(2)];
      const d = L.gdist(st.hole.x, st.hole.y, b.x, b.y);
      if (d < b.r * RULES.CORE - 1e-6) inside++;
      if (d < touch) touched = true;
      else if (touched) thrown = Math.max(thrown, d - touch);
    });
    knocks = evs.filter((e) => e.type === "bump" && e.id === b.id && e.bounce).length;
    assert.ok(knocks >= 3, "held against it he is knocked back again and again (" + knocks + " in 5s)");
    // the events above are emitted whether or not the knock moves him: it
    // must really throw him back off the bumper, far enough to SEE. Held on
    // it, the glide used to pull him straight back in (0.3-0.5 units of a
    // 48-unit view); a tenth of the view sits between that and the 9 now.
    const span = L.viewSpan(st);
    assert.ok(touched && thrown >= 0.1 * span, "a knock really throws him back, held on it (" + thrown.toFixed(1) + " units off the bumper, of a " + Math.round(span) + "-unit view)");
    assert.equal(bad, null, "a knock never puts his centre in the water or inside a wall");
    assert.equal(inside, 0, "…and never inside the bumper");
    assert.ok(evs.some((e) => e.type === "meet" && e.kind === "bounce"), "the first one is introduced");
    // big enough: it is a thing to eat, with no knock
    makeLevel(st, 3);
    park(st, b.x + 30, b.y - 30);
    const e2 = steerTo(st, b.x, b.y, 3);
    assert.equal(b.st, L.GONE, "once he is big enough he eats it");
    assert.ok(!e2.some((e) => e.type === "bump" && e.bounce), "…and it never knocks him again");
  });
});

test("COUNTING (§17): every counted thing says the next number — by twos here — in order, to the end, the win's slurp included; a save keeps the count", () => {
  withLab(lab("count", { count: { e: "🧦", by: 2, say: "socks" }, trails: [{ e: "🧦", to: [0.5, 0.4] }] }, [[["🧦", 10]]]), (def) => {
    const st = L.createGame(def.id);
    assert.ok(L.twistsOf(def).has("count"), "a counting place has the count twist");
    const log = playOut(st, 400);
    const counts = log.filter((e) => e.type === "count");
    assert.ok(st.done, "fixture: the bot finished the place");
    assert.equal(counts.length, 10, "every sock counted once");
    counts.forEach((c, i) => {
      assert.equal(c.k, i + 1, "the " + (i + 1) + "th sock is number " + (i + 1));
      assert.equal(c.n, (i + 1) * 2, "…and says " + (i + 1) * 2);
      assert.equal(c.last, i === 9, "…and only the tenth is the last");
      assert.equal(c.of, 10, "…of ten");
    });
    const meet = log.filter((e) => e.type === "meet" && e.kind === "count");
    assert.ok(meet.length === 1 && meet[0].t >= RULES.MEET_T, "counting is introduced once, after the opening look");
    // a save keeps the count
    const s2 = L.createGame(def.id);
    const socks = s2.objects.filter((o) => o.e === "🧦").slice(0, 3);
    for (const o of socks) eatOne(s2, o);
    const back = L.restore(L.snapshot(s2));
    assert.equal(back.counted, 3, "three socks eaten, three counted after a restore");
  });
});

test("PIÑATA (§17): bonk it and a share of its treats tumbles out — once a bump, never faster — and the last bonk bursts it", () => {
  withLab(lab("pinata", {}, [[], [], [], [["🪅", 1, { shake: [["🍬", 6, 1]], hits: 3, at: { pts: [[0.5, 0.5]] } }]]]), (def) => {
    const st = L.createGame(def.id);
    const p = st.objects.find((o) => o.hits);
    assert.ok(p && p.kids.length === 6 && p.kids.every((id) => st.objects[id].st === L.HIDDEN), "fixture: a piñata with six treats inside");
    park(st, p.x + st.hole.r + p.r * 0.3, p.y);
    const evs = steerTo(st, p.x, p.y, 5);
    const hits = evs.filter((e) => e.type === "hit" && e.id === p.id);
    assert.equal(hits.length, 3, "three bonks and no more (" + hits.length + ")");
    hits.forEach((h, i) => {
      assert.equal(h.n, i + 1, "bonk " + (i + 1));
      assert.equal(h.kids.length, 2, "…lets out two treats");
      assert.equal(h.last, i === 2, "…and only the third bursts it");
      if (i) assert.ok(h.t - hits[i - 1].t >= 1.2 - 1e-6, "…never sooner than 1.2s after the last");
    });
    assert.ok(!evs.some((e) => e.type === "shake"), "a piñata is bonked, not shaken");
    assert.ok(p.kids.every((id) => st.objects[id].st !== L.HIDDEN), "every treat is out");
    assert.ok(evs.some((e) => e.type === "meet" && e.kind === "hits"), "the first piñata is introduced");
    // a save: one treat eaten means it was bonked; the restore lets them all out
    const s2 = L.createGame(def.id), p2 = s2.objects.find((o) => o.hits);
    park(s2, p2.x + s2.hole.r + p2.r * 0.3, p2.y);
    steerTo(s2, p2.x, p2.y, 0.3);
    const out = p2.kids.map((id) => s2.objects[id]).find((k) => k.st === L.IDLE);
    eatOne(s2, out);
    const back = L.restore(L.snapshot(s2));
    assert.ok(back.objects[p2.id].shook && back.objects[p2.id].kids.every((id) => back.objects[id].st !== L.HIDDEN), "restored, every treat is out");
  });
});

test("CANNONS (§17): roll in and BOOM — he flies to the far end over everything, in the time the rules say, eats nothing on the way, and is saved where he lands", () => {
  withLab(lab("cannon", { portals: [{ a: [0.3, 0.75], b: [0.7, 0.3], oneway: true, fly: true }] }), (def) => {
    const G = L.geomOf(def.id);
    const go = () => {
      const st = L.createGame(def.id);
      const a = G.ends[0], b = G.ends[1];
      park(st, a.x + 14, a.y);
      let launch = null, land = null, during = [], snap = null;
      for (let i = 0; i < 60 * 4 && !land; i++) {
        if (!launch) L.setTarget(st, a.x, a.y);
        L.step(st);
        for (const e of st.events) {
          if (e.type === "launch") launch = { t: st.t, ...e };
          else if (e.type === "land") land = { t: st.t, x: st.hole.x, y: st.hole.y };
          else if (launch && !land && (e.type === "eat" || e.type === "fall")) during.push(e);
        }
        st.events.length = 0;
        if (launch && !snap && st.fly && st.fly.t > 0.2) snap = L.snapshot(st);
      }
      return { st, a, b, launch, land, during, snap };
    };
    const r = go();
    assert.ok(r.launch && r.land, "he went in, flew and landed");
    const d = L.gdist(r.a.x, r.a.y, r.b.x, r.b.y), want = Math.min(RULES.FLY.max, Math.max(RULES.FLY.min, d / RULES.FLY.speed));
    assert.ok(Math.abs(r.land.t - r.launch.t - want) < 2 * L.DT, "the flight lasts " + want.toFixed(2) + "s (" + (r.land.t - r.launch.t).toFixed(2) + ")");
    assert.ok(L.gdist(r.land.x, r.land.y, r.b.x, r.b.y) < 0.5, "…and lands on the far end");
    assert.equal(r.during.length, 0, "nothing falls in while he flies");
    assert.ok(r.snap && Math.abs(r.snap.x - r.b.x) < 0.01 && Math.abs(r.snap.y - r.b.y) < 0.01, "a save mid-flight saves where he lands");
    assert.equal(L.hashState(go().st), L.hashState(r.st), "a flight replays identically");
    assert.ok(L.twistsOf(def).has("launch") && !L.twistsOf(def).has("portals"), "a cannon is its own twist");
  });
});

test("RUNAWAYS (§17): once he can eat one it scoots away — never off the ground, into a wall or past its leash — tires, and a finger on it catches it", () => {
  withLab(lab("run", { zones: { pen: [[0.25, 0.35, 0.75, 0.7]] } }, [[], [["🍩", 6, { run: true, zone: "pen" }]]]), (def) => {
    const st = L.createGame(def.id), G = L.geomOf(def.id);
    const runners = st.objects.filter((o) => o.run);
    assert.equal(runners.length, 6, "fixture: six runaways");
    const o0 = runners[0], home0 = [o0.x, o0.y];
    // too small to eat it: it sits still
    park(st, o0.x + 12, o0.y);
    steerTo(st, o0.x, o0.y, 1);
    assert.ok(o0.st === L.IDLE && L.gdist(o0.x, o0.y, home0[0], home0[1]) < 1e-9, "while he cannot eat it, it does not run");
    makeLevel(st, 1);
    let leash = 0, off = 0, flee = 0, moved = 0;
    for (const o of runners) {
      if (o.st !== L.IDLE) continue;
      park(st, o.x + 20, o.y);
      const x0 = o.x, y0 = o.y;
      // the finger follows it (re-aimed every step, as a child's would)
      for (let i = 0; i < 60 * 4 && o.st === L.IDLE; i++) {
        L.setTarget(st, o.x, o.y); L.step(st);
        flee += st.events.filter((e) => e.type === "flee").length;
        st.events.length = 0;
        for (const q of runners) {
          if (q.st !== L.IDLE) continue;
          leash = Math.max(leash, L.gdist(q.x, q.y, q.hx, q.hy));
          if (!(G.walk(q.x, q.y) <= -(q.r + RULES.EDGE) + 1e-6)) off++;
        }
        if (o.st === L.IDLE) moved = Math.max(moved, L.gdist(o.x, o.y, x0, y0));
      }
      assert.ok(o.st !== L.IDLE, "a finger kept on a runaway catches it within 4s (" + o.e + " " + o.id + ")");
    }
    assert.ok(moved > 3, "…but it really did run first (" + moved.toFixed(1) + " units)");
    assert.ok(flee >= 1, "it said it was running");
    assert.ok(leash <= RULES.RUN.leash + 1e-6, "no runaway strays past its leash (" + leash.toFixed(1) + ")");
    // …but in the chases above no runaway gets near its leash (one burst runs
    // about 40 units of its 70), so that clause cannot fail. Here the leash is
    // what stops it: a runaway already 60 units from home, chased AWAY from
    // home, must stop at its leash — and must really get there.
    {
      const s2 = L.createGame(def.id), q = s2.objects.find((o) => o.run);
      makeLevel(s2, 1);
      q.hx = q.x - 60; q.hy = q.y;
      park(s2, q.x - 20, q.y);
      let far = 0;
      for (let i = 0; i < 60 * 4 && q.st === L.IDLE; i++) {
        L.setTarget(s2, q.x, q.y); L.step(s2); s2.events.length = 0;
        if (q.st === L.IDLE) far = Math.max(far, L.gdist(q.x, q.y, q.hx, q.hy));
      }
      assert.ok(far <= RULES.RUN.leash + 1e-6, "chased away from home, it stops at its leash (" + far.toFixed(1) + " of " + RULES.RUN.leash + ")");
      assert.ok(far >= RULES.RUN.leash - 8, "fixture: it really ran out to its leash (" + far.toFixed(1) + ")");
    }
    assert.equal(off, 0, "no runaway ever runs off the ground");
    assert.ok(L.twistsOf(def).has("run"), "runaways are their own twist");
  });
});

test("NEVER STRANDED (§17): a one-way cannon over water with no way back is caught by the progress law; give it a way home and it is not", () => {
  // the north side is across a moat with no bridge: a cannon flies him over…
  const moat = { blocks: [{ rect: [0, 0.42, 1, 0.52] }] };
  const fins = { finale: { e: "🏰", r: 20, at: [0.5, 0.85], say: "the castle" } };
  withLab(lab("strand", { ...moat, ...fins, portals: [{ a: [0.3, 0.8], b: [0.5, 0.25], oneway: true, fly: true }] }), (def) => {
    const p = L.progressOf(def);
    assert.ok(p.trapped.length > 0, "a one-way cannon to an island with no way back strands him (" + JSON.stringify(p.trapped) + ")");
    assert.ok(p.trapped.every((t) => t.y < 588 * 0.42), "fixture: the landing it names is on the far side (the world is 588 tall)");
  });
  // …and a second cannon home (or a bridge) makes the same place safe
  withLab(lab("strand2", { ...moat, ...fins, portals: [{ a: [0.3, 0.8], b: [0.5, 0.25], oneway: true, fly: true }, { a: [0.7, 0.3], b: [0.6, 0.75], oneway: true, fly: true }] }), (def) => {
    assert.deepEqual(L.progressOf(def).trapped, [], "a cannon home again: never stranded");
  });
  withLab(lab("strand3", { ...moat, ...fins, portals: [{ a: [0.3, 0.8], b: [0.5, 0.25], oneway: true, fly: true }], bridges: [{ path: [[0.8, 0.36], [0.8, 0.58]], w: 20 }] }), (def) => {
    assert.deepEqual(L.progressOf(def).trapped, [], "a bridge home: never stranded");
  });
});

test("TURNTABLE (§17): a spinning floor carries him round at its own turn rate — let go and round he goes — and he can always walk off it; nothing stands on it", () => {
  withLab(lab("spin", { flows: [{ spin: [0.5, 0.55, 0.15], v: 24 }] }), (def) => {
    const st = L.createGame(def.id), G = L.geomOf(def.id);
    const F = G.flows[0], c = F.spin;
    for (const o of st.objects) assert.ok(L.gdist(o.x, o.y, c.x, c.y) >= c.rg, "nothing stands on the turntable (" + o.e + ")");
    const ang = () => Math.atan2((st.hole.y - c.y) / RULES.SQ, st.hole.x - c.x);
    park(st, c.x + c.rg * 0.6, c.y);
    const a0 = ang();
    const evs = run(st, 2);
    let turned = ang() - a0;
    if (turned < 0) turned += Math.PI * 2;
    const want = (F.v / c.rg) * 2;
    assert.ok(Math.abs(turned - want) / want < 0.05, "standing still he turns " + want.toFixed(2) + " rad in 2s (" + turned.toFixed(2) + ")");
    assert.ok(evs.some((e) => e.type === "flow"), "he hears it start");
    // walking off
    steerTo(st, c.x, c.y + c.rg * RULES.SQ + 40, 3);
    assert.ok(L.gdist(st.hole.x, st.hole.y, c.x, c.y) > c.rg, "he can always walk off it");
    assert.ok(F.v < RULES.VMAX, "the rim is slower than he can walk");
    assert.ok(L.twistsOf(def).has("spin"), "a turntable is its own twist (whatever it looks like)");
  });
});

test("POWER-UPS (§17): a magnet starts the super pull, for longer; a lightning bolt makes him zoom — 1.6 times as fast — for a while", () => {
  withLab(lab("power", {}, [[["🧲", 1, { power: "magnet", at: { pts: [[0.5, 0.7]] } }], ["⚡", 1, { power: "zoom", at: { pts: [[0.3, 0.7]] } }]]]), (def) => {
    const st = L.createGame(def.id);
    const mag = st.objects.find((o) => o.power === "magnet"), zap = st.objects.find((o) => o.power === "zoom");
    const e1 = eatOne(st, mag);
    assert.ok(e1.some((e) => e.type === "power" && e.kind === "magnet"), "a magnet says so");
    // (eatOne waits 1.2s after parking; the gulp itself takes a moment)
    assert.ok(st.slurpT > RULES.POWER.magnet - 1.2 && st.slurpT < RULES.POWER.magnet, "…and starts the super pull for " + RULES.POWER.magnet + "s (" + st.slurpT.toFixed(2) + " left)");
    const e2 = eatOne(st, zap);
    assert.ok(e2.some((e) => e.type === "power" && e.kind === "zoom"), "a lightning bolt says so");
    assert.ok(st.hole.zoomT > RULES.POWER.zoom - 1.2 && st.hole.zoomT < RULES.POWER.zoom, "…and makes him zoom for " + RULES.POWER.zoom + "s (" + st.hole.zoomT.toFixed(2) + " left)");
    // measured on open ground, aimed far away: with the bolt, and without
    const speed = (zoom) => {
      const s = L.createGame(def.id);
      park(s, 120, 300); s.hole.zoomT = zoom ? 3 : 0;
      run(s, 0.3, { x: 400, y: 300 });
      const x0 = s.hole.x;
      run(s, 0.5, { x: 400, y: 300 });
      return (s.hole.x - x0) / 0.5;
    };
    const k = speed(true) / speed(false);
    assert.ok(Math.abs(k - RULES.POWER.zoomMul) < 0.05, "he goes " + RULES.POWER.zoomMul + " times as fast (" + k.toFixed(3) + ")");
    // the clause above reads the rule it checks, so a bolt that does nothing
    // (zoomMul 1) satisfies it: the bolt must GENUINELY make him faster
    assert.ok(k > 1.4, "a lightning bolt really makes him faster (" + k.toFixed(3) + " times)");
  });
});

test("SPROUTS (§17): roll near a seedling and its flowers pop up out of the ground — once — and a save remembers they are up", () => {
  withLab(lab("sprout", {}, [[["🌱", 2, { sprout: [["🌷", 3, 1]], at: { pts: [[0.4, 0.5], [0.6, 0.5]] } }]]]), (def) => {
    const st = L.createGame(def.id);
    const s = st.objects.find((o) => o.box === "sprout");
    assert.ok(s && s.kids.length === 3 && s.kids.every((id) => st.objects[id].st === L.HIDDEN), "fixture: a seedling with three flowers waiting");
    park(st, s.x + 40, s.y);
    const evs = steerTo(st, s.x + st.hole.r + s.r + RULES.SPROUT_R - 2, s.y, 1.5);
    assert.equal(evs.filter((e) => e.type === "sprout" && e.id === s.id).length, 1, "it sprouts once");
    assert.ok(s.kids.every((id) => st.objects[id].st !== L.HIDDEN), "…and every flower is up");
    assert.ok(evs.some((e) => e.type === "meet" && e.kind === "sprout"), "the first seedling is introduced");
    const kid = st.objects[s.kids[0]];
    eatOne(st, kid);
    const back = L.restore(L.snapshot(st));
    assert.ok(back.objects[s.id].kids.every((id) => back.objects[id].st !== L.HIDDEN), "restored, the flowers are up");
  });
});

test("THE FIRST TIME (§17): each new kind of thing is introduced once a visit, when it is first near — buttons, keys, bumpers, piñatas, power-ups, seedlings, cannons, turntables", () => {
  withLab(lab("meet", {
    portals: [{ a: [0.15, 0.5], b: [0.85, 0.2], oneway: true, fly: true }],
    flows: [{ spin: [0.8, 0.6, 0.08], v: 20 }],
  }, [
    [["🗝️", 2, { key: "g" }], ["🧲", 1, { power: "magnet" }], ["🌱", 1, { sprout: [["🌷", 2, 1]] }]], [], [],
    [["🍄", 1, { bounce: true }], ["🪅", 1, { shake: [["🍬", 3, 1]], hits: 3 }], ["🔴", 1, { press: "g" }], ["🚧", 1, { lock: "g", at: { pts: [[0.5, 0.3]] } }]],
  ]), (def) => {
    const tw = L.twistsOf(def);
    for (const a of ["keys", "button", "bounce", "hits", "power", "sprout", "launch", "spin", "lock", "key"]) assert.ok(tw.has(a), "twist " + a);
    const st = L.createGame(def.id);
    const seen = {};
    // tour the place: stand by everything in turn
    const spots = st.objects.filter((o) => o.press || o.key || o.bounce || o.hits || o.power || o.box === "sprout").map((o) => [o.x, o.y]);
    spots.push([L.geomOf(def.id).ends[0].x, L.geomOf(def.id).ends[0].y], [L.geomOf(def.id).flows[0].spin.x, L.geomOf(def.id).flows[0].spin.y]);
    // stand right by each (an introduction waits until the thing is ON a
    // phone's screen — RULES.MEET_PX)
    for (const [x, y] of spots) {
      park(st, x, y + 10);
      for (const e of run(st, 0.4, { x, y: y + 10 })) if (e.type === "meet") seen[e.kind] = (seen[e.kind] || 0) + 1;
    }
    for (const k of ["keys", "button", "bounce", "hits", "power", "sprout", "launch", "spin"]) assert.equal(seen[k], 1, "'" + k + "' is introduced exactly once (" + (seen[k] || 0) + ")");
  });
});

// The two SMALLEST screens the game is played on, as their play CANVAS
// measures (568x320 on its side gives 536x200; 320x480 upright gives 288x264).
// The camera shows viewSpan(short side) world units across the short side.
const SMALL_CANVAS = [[536, 200], [288, 264]];
// What each new kind of thing DOING looks like, from the events (the first time
// it acts on him, its introduction must already have been said).
function actsOf(e) {
  if (e.type === "opener") return [e.how === "press" ? "button" : null, e.of > 1 ? "keys" : null];
  if (e.type === "bump" && e.bounce) return ["bounce"];
  if (e.type === "flow" && /turntable|record|whirl/.test(e.look || "")) return ["spin"];
  // a web swing (§19) or a cloud jump is a cannon's flight on a web or a
  // cloud, introduced as itself (the engine's one owner of which is which)
  if (e.type === "launch") return [L.flyKind(e.look)];
  return { hit: ["hits"], power: ["power"], sprout: ["sprout"] }[e.type] || [];
}

test("INTRODUCTIONS (§18): in every place's play each new kind of thing is introduced ON the screen — on the two smallest screens — and never AFTER it has already acted on him", () => {
  // (It was a 60-unit circle: 32 of 36 introductions in a bot's play pointed
  // at something off a phone's screen. Then the on-screen box was too small
  // for a seedling — it sprouts before it is in the box — so seedlings were
  // never introduced; and a gate of three BUTTONS never said "find them all".)
  const kinds = new Set(), late = [], off = [];
  let said = 0;
  for (const def of SCENES) {
    const st = L.createGame(def);
    const met = {}, first = {};
    for (let i = 0; i < 60 * 240 && !st.won; i++) {
      const tg = L.botTarget(st); if (tg) L.setTarget(st, tg.x, tg.y);
      L.step(st, L.DT);
      for (const e of st.events) {
        if (e.type === "meet") {
          met[e.kind] = i; kinds.add(e.kind);
          if (e.kind === "count") continue;
          said++;
          for (const [w, h] of SMALL_CANVAS) {
            const span = L.viewSpan(st, Math.min(w, h)), sh = Math.min(w, h);
            const fx = Math.abs(e.x - st.hole.x) / (span * w / sh / 2), fy = Math.abs(e.y - st.hole.y) / (span * h / sh / 2);
            // 0.9: the camera follows him with a short lag
            if (fx > 0.9 || fy > 0.9) off.push(def.id + " " + e.kind + " on " + w + "x" + h + " (" + fx.toFixed(2) + ", " + fy.toFixed(2) + " of the half-view)");
          }
        }
        for (const k of actsOf(e)) if (k && first[k] === undefined) first[k] = i;
      }
      st.events.length = 0;
    }
    for (const k in first) if (!(met[k] <= first[k])) late.push(def.id + " " + k + " acted at step " + first[k] + ", introduced " + (met[k] === undefined ? "never" : "at " + met[k]));
  }
  assert.deepEqual(off, [], "an introduction points at something off the screen");
  assert.deepEqual(late, [], "an introduction came after the thing had already acted on him");
  assert.ok(said >= 30, "the bot's play is introduced to at least 30 things across the places (saw " + said + ")");
  for (const k of ["button", "keys", "bounce", "hits", "power", "sprout", "launch", "swing", "cloud", "spin", "count"]) assert.ok(kinds.has(k), "'" + k + "' is introduced somewhere in a bot's play");
});

test("A CRACK is not a wall (§18): every hairline seam a search found pinning him now lets him across, at the size it pinned him", () => {
  // Found by a fuzzer on the Giant Beanstalk, then by a brute-force search of
  // every seam node in every place (head-on, from just before it): with the
  // pre-fix engine these ten pinned him for good, with ground on both sides.
  const PINS = [
    ["snow", [276, 260], 0, [0, 1], 2.5], ["snow", [276, 260], 2, [0, 1], 2.75],
    ["cave", [266, 314], 0, [0, 1], 1.75], ["circus", [310, 130], 0, [0, -1], 1.75],
    ["cloud", [156, 280], 0, [0, -1], 1.75], ["cloud", [264, 280], 0, [0, -1], 1.75],
    ["beanstalk", [206, 502], 0, [0, 1], 1.75], ["beanstalk", [206, 502], 1, [0, -1], 2.25],
    ["beanstalk", [276, 538], 0, [1, 0], 1.75], ["beanstalk", [126, 566], 0, [1, 0], 1.75],
  ];
  for (const [id, [sx, sy], lv, [ux, uy], back] of PINS) {
    const G = L.geomOf(id);
    const where = id + " seam " + sx + "," + sy + " at size " + lv;
    // the fixture is still a crack: above the walking line by a hairline, with
    // ground just before it and well past it
    const w = G.walk(sx, sy);
    assert.ok(w > 0 && w <= RULES.CRACK_DEEP, where + ": still a crack (" + w.toFixed(2) + ")");
    assert.ok(G.walk(sx - ux * back, sy - uy * back) <= 0 && G.walk(sx + ux * 3, sy + uy * 3) <= -0.5, where + ": ground on both sides");
    const st = L.createGame(id);
    st.hole.level = lv; st.hole.R = st.hole.r = st.levels.R[lv]; st.hole.xp = st.levels.C[lv];
    park(st, sx - ux * back, sy - uy * back);
    let across = -1e9;
    for (let i = 0; i < 120; i++) {
      L.setTarget(st, sx + ux * 40, sy + uy * 40); L.step(st, L.DT); st.events.length = 0;
      across = Math.max(across, (st.hole.x - sx) * ux + (st.hole.y - sy) * uy);
    }
    assert.ok(across > 1.5, where + ": he gets across within 2s (got " + across.toFixed(2) + " past it)");
  }
  // and the thinnest real wall is never a crack: the field inside every block
  // reaches past CRACK_DEEP (a 3.5-unit fence is +1.75 at its middle)
  assert.ok(RULES.CRACK_DEEP < 1.75 / 2, "a crack is a hairline, far thinner than any wall");
});

test("A SAVE on a portal end (§18): resumed where he came out of a two-way portal, he is not bounced straight back through", () => {
  let ends = 0;
  for (const def of SCENES) {
    const G = L.geomOf(def);
    G.ends.forEach((E, e) => {
      const O = G.ends[E.to];
      if (!E.live || E.fly || !O || !O.live) return;
      const st = L.createGame(def);
      park(st, E.x, E.y + 0.5);
      let warped = false;
      for (let i = 0; i < 120 && !warped; i++) {
        L.setTarget(st, E.x, E.y); L.step(st, L.DT);
        warped = st.events.some((v) => v.type === "warp"); st.events.length = 0;
      }
      if (!warped) return;
      ends++;
      const back = L.restore(JSON.parse(JSON.stringify(L.snapshot(st))));
      assert.ok(back, def.id + " end " + e + ": the save restores");
      let again = false;
      for (let i = 0; i < 30; i++) { L.step(back, L.DT); again = again || back.events.some((v) => v.type === "warp"); back.events.length = 0; }
      assert.ok(!again, def.id + " end " + e + ": resumed on the end he came out of, he stays (it sleeps until he walks away)");
    });
  }
  assert.ok(ends >= 20, "at least 20 two-way portal ends were driven (saw " + ends + ")");
});

test("NO TWO PLACES ARE THE SAME THINGS (§18): any two places share at most 60% of their pictures", () => {
  // (Volcano Island was Jungle Trip's things again — 82% the same pictures —
  // and Mountain Peak much of Snow Day's. The no-reskin law compares
  // CHALLENGES and GROUND; this compares what there is to eat.)
  const pics = (d) => new Set(d.tiers.flatMap((t) => t.items.map((r) => L.itemOf(r).e)));
  const all = SCENES.map((d) => [d.id, pics(d)]);
  let worst = [0];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const [a, A] = all[i], [b, B] = all[j];
    let n = 0; for (const x of A) if (B.has(x)) n++;
    const J = n / (A.size + B.size - n);
    if (J > worst[0]) worst = [J, a, b];
    assert.ok(J <= 0.6, a + " and " + b + " share " + Math.round(J * 100) + "% of their pictures");
  }
  assert.ok(worst[0] > 0.2, "the comparison is not vacuous: some places DO share pictures (worst " + worst.join(" ") + ")");
});

test("A GIANT place (§17): a sixth size and a bigger finale — the tier law and the derived grows hold, and the bot gets there through six grows", () => {
  const def = lab("giant", { world: [504, 706], finale: { e: "🏰", r: 28, at: [0.5, 0.12], say: "the castle" } });
  def.tiers.push({ r: TR[5], items: [["🏯", 6]] });
  withLab(def, () => {
    const st = L.createGame(def.id);
    assert.equal(st.levels.R.length, 7, "seven sizes: six tiers and the finale");
    for (let L0 = 0; L0 + 2 <= 6; L0++) {
      const R = st.levels.R[L0], next = st.objects.filter((o) => o.tier === L0 + 2);
      assert.ok(next.every((o) => o.r > R * RULES.FIT), "the tier law at level " + L0);
    }
    assert.ok(L.twistsOf(def).has("giant"), "a giant place is its own twist");
    const log = playOut(st, 900);
    assert.ok(st.won, "the bot wins a giant place");
    assert.deepEqual(log.filter((e) => e.type === "grow").map((e) => e.level), [1, 2, 3, 4, 5, 6], "six grows, in order");
  });
});

test("HERO NIGHT (§19): six places in their own land — a web hero's night and Halloween — Gobble in a hero's MASK in every one, and a WEB SWING that flies like a cannon but is a web, said and introduced as one", () => {
  // The owner (2026-10-14): "6 more … as close to Spiderman theme as you can
  // go without copyright issues and also can do Halloween levels". No
  // character, name or logo: a mask, webs, a city at night, a villain's lab.
  const HR = require("../scripts/hole-render.js");
  const hero = DATA.LANDS.find((l) => l.id === "hero");
  assert.ok(hero, "there is a Hero Night land");
  // its first six are the web hero's; since 2026-11-21 its second six are the
  // EVERYDAY heroes who rescue (a hospital, the police, lifeguards, mountain
  // rescue, a tow yard, rescue boats), each in its own rescuer's hat
  assert.deepEqual(hero.places, ["webcity", "web", "lab", "treats", "pumpkins", "haunted", "hospital", "police", "lifeguard", "rescue", "towyard", "boats"], "its twelve places, in order");
  for (const id of hero.places.slice(6)) assert.notEqual(L.sceneById(id).wear[0], "mask", id + ": an everyday hero wears a rescuer's hat, not the web hero's mask");
  for (const id of hero.places.slice(0, 6)) {
    const def = L.sceneById(id);
    assert.equal(def.wear[0], "mask", id + ": Gobble wears a hero's mask");
    assert.equal(HR.WEAR.mask.slot, "face", "a mask is on his face");
  }
  // a mask is drawn BEHIND the eyes and stays on beside the crown: the
  // camera's headroom is the same crowned or not
  assert.ok(HR.WEAR.mask.behind, "a mask goes on behind his eyes");
  // …and the frame honours it: in drawEyes a `behind` thing is put on BEFORE
  // the eyes are drawn (read from the drawing's own order, like the dark and
  // the air), so his eyes are its eye-holes and never painted over
  const rs = fs.readFileSync(path.join(__dirname, "../scripts/hole-render.js"), "utf8");
  const de = rs.slice(rs.indexOf("function drawEyes("), rs.indexOf("// ---- effects", rs.indexOf("function drawEyes(")));
  const before = de.indexOf("if (wearing && w.behind) wearIt();"), eyes = de.indexOf("for (const side of [-1, 1])"), after = de.indexOf("if (wearing && !w.behind) wearIt();");
  assert.ok(de.length > 500 && before > 0 && eyes > 0 && after > 0, "fixture: drawEyes puts things on before and after the eyes");
  assert.ok(before < eyes && eyes < after, "a thing worn behind the eyes is drawn before them, anything else after");
  for (const R of [10, 40, 120]) assert.equal(HR.faceUp(R, true, ["mask", "#e23636"]) >= HR.faceUp(R, false, ["mask", "#e23636"]) - 1e-9, true, "the crown never takes the mask's headroom away");
  // THE WEB SWING: Web City's swings are fly portals that look like webs
  const sw = (L.sceneById("webcity").portals || []).filter((p) => p.look === "web");
  assert.ok(sw.length >= 2 && sw.every((p) => p.fly && p.oneway), "Web City swings him from roof to roof (" + sw.length + ")");
  const st = L.createGame("webcity"), G = L.geomOf("webcity");
  const E = G.ends.find((e) => e.fly && e.live && e.look === "web");
  assert.ok(E, "fixture: a live web swing");
  // stand just beside it, then roll on: introduced as a SWING (never "a
  // cannon!"), and the flight knows it is on a web
  park(st, E.x, E.y + 14);
  const evs = [];
  for (let i = 0; i < 60 * 3 && !st.fly; i++) {
    L.setTarget(st, E.x, E.y); L.step(st, L.DT);
    evs.push(...st.events); st.events.length = 0;
  }
  assert.ok(st.fly, "rolling onto the web swings him");
  assert.equal(st.fly.look, "web", "the flight knows it is a web swing (the renderer hangs him from a web line)");
  const launch = evs.find((e) => e.type === "launch");
  assert.ok(launch && launch.look === "web", "the launch event says it is a web (its sound and word are the swing's)");
  const meet = evs.filter((e) => e.type === "meet").map((e) => e.kind);
  assert.ok(meet.includes("swing") && !meet.includes("launch"), "it is introduced as a swing, never as a cannon (" + meet + ")");
  assert.ok(DATA.SAY.meet.swing && DATA.SAY.swing, "a swing has its own words");
});

test("a PATH is followed only from a cell he can STEP to (§19): pressed against a thin picket fence with the old path running along its far side, he goes round it — never into it for good", () => {
  // Found by the bot in Trick or Treat: onPath took any NEIGHBOUR of his cell
  // that lay on the path — including the cell on the far side of a 4-unit
  // fence — so he headed through the fence and stood there for ever.
  const def = L.sceneById("treats"), G = L.geomOf(def), W = G.W, H = G.H;
  const fy = 0.5 * H, x = 187.5;
  // the fixture: a thin fence between two cells he can stand in
  const below = G.cellOf(x, fy + 2.5), above = G.cellOf(x, fy - 2.5);
  assert.ok(G.ok[below] && G.ok[above], "fixture: standing room on both sides of the fence");
  assert.ok(G.walk(x, fy) > 0, "fixture: the fence itself is not ground");
  const st = L.createGame(def);
  st.hole.level = 5; st.hole.R = st.hole.r = st.levels.R[5]; st.hole.xp = st.levels.C[5];
  const goal = { x: 245.7, y: 336.4 };
  // plan from the far end of the fence, so the path runs along its top
  park(st, 100, 380);
  run(st, 0.3, goal);
  // then he finds himself pressed against the fence, below the path
  park(st, x, fy + 1.7);
  let moved = 0, px = st.hole.x, py = st.hole.y;
  for (let i = 0; i < 60 * 3; i++) {
    L.setTarget(st, goal.x, goal.y); L.step(st, L.DT); st.events.length = 0;
    moved += Math.hypot(st.hole.x - px, st.hole.y - py); px = st.hole.x; py = st.hole.y;
  }
  assert.ok(moved > 40, "he goes round the fence (moved " + moved.toFixed(1) + " units in 3s)");
  assert.ok(st.hole.y < fy || st.hole.x < 0.28 * W, "…and gets past it (at " + st.hole.x.toFixed(0) + "," + st.hole.y.toFixed(0) + ")");
});

test("NEVER STUCK where a fuzzer found him stuck (§20): beside his path at the END of a fence or wall, and squeezed between two drums too big to eat — from each saved spot the bot plays on with no standstill and wins", () => {
  // A fuzzer steering the way a four-year-old does (a finger anywhere, held
  // on water and walls, yanked about) found two more ways to stand still for
  // good, each saved the moment it began. (1) BESIDE the path, not on it: the
  // next cell along was round the end of a picket fence (Trick or Treat) or a
  // lab wall, the straight line to it cut across the end, and he pressed into
  // it for 70-100s while the way round was in plain sight. (2) Little Gobble
  // squeezed between two oil drums (Building Site): a wall's cells are closed
  // a little wider than its core, every cell round him was closed, the path
  // search could not leave his cell, and he leaned on a drum for ever. On the
  // engine before the fix every one of these stood still 71-120s and none
  // won; each is a whole run, so the bot must also finish the place.
  const SPOTS = [
    { v: 4, scene: "treats", f: "gpi9te", eaten: [50, 51, 52, 53, 160, 164, 165, 205, 212, 221, 239, 261, 264, 288, 294, 297, 307, 309], pressed: [], x: 255.96, y: 230.867 },
    { v: 4, scene: "treats", f: "gpi9te", eaten: [1, 2, 4, 5, 6, 7, 8, 9, 168, 176, 182, 217, 231, 233, 240, 243, 253, 295], pressed: [], x: 30.571, y: 613.862 },
    { v: 4, scene: "lab", f: "1j0zqtu", eaten: [2, 6, 7, 8, 9, 19, 67, 72, 83, 98, 122, 123, 134, 138, 139, 149, 156, 162, 163, 179, 186, 198, 199, 201, 205, 207, 222, 224, 243, 246, 249, 255, 257, 263, 268, 270, 280, 283, 285, 288, 294], pressed: [], x: 114.401, y: 549.599 },
    { v: 4, scene: "treats", f: "gpi9te", eaten: [50, 51, 52, 53, 160, 164, 165, 205, 221, 239, 264, 294, 297, 307, 309], pressed: [], x: 122.5, y: 348.868 },
    { v: 4, scene: "treats", f: "gpi9te", eaten: [1, 2, 4, 5, 6, 7, 9, 10, 17, 19, 50, 52, 53, 119, 129, 143, 144, 158, 159, 160, 164, 165, 176, 190, 191, 199, 201, 203, 211, 221, 223, 238, 243, 249, 254, 261, 265, 273, 278, 279, 286, 299, 304, 307, 309], pressed: [], x: 122.5, y: 348.503 },
    { v: 4, scene: "build", f: "ywvw66", eaten: [3, 273], pressed: [], x: 211.947, y: 458.448 },
  ];
  for (const snap of SPOTS) {
    const st = L.restore(snap);
    // a place laid out again since makes its spot meaningless: say so, never
    // pass on a fixture that no longer exists
    assert.ok(st, snap.scene + ": the saved spot no longer restores (the place was laid out again) — re-capture it with a fuzzer");
    assert.ok(Math.abs(st.hole.x - snap.x) < 0.01 && Math.abs(st.hole.y - snap.y) < 0.01, snap.scene + ": he starts on the saved spot");
    let lx = st.hole.x, ly = st.hole.y, still = 0, maxStill = 0;
    while (!st.won && st.t < 120) {
      const tg = L.botTarget(st);
      if (tg) L.setTarget(st, tg.x, tg.y);
      L.step(st, L.DT); st.events.length = 0;
      if (Math.hypot(st.hole.x - lx, st.hole.y - ly) > 1) { lx = st.hole.x; ly = st.hole.y; still = 0; } else still += L.DT;
      maxStill = Math.max(maxStill, still);
    }
    assert.ok(maxStill < 5, snap.scene + " from (" + snap.x + "," + snap.y + "): he stood still " + maxStill.toFixed(1) + "s at " + st.hole.x.toFixed(1) + "," + st.hole.y.toFixed(1));
    assert.ok(st.won, snap.scene + " from (" + snap.x + "," + snap.y + "): the bot finishes the place (ate " + st.eaten + " of " + st.total + " in 120s)");
  }
  // the crevice really is one: between two solid drums too big for little
  // Gobble, where straight back the way he came is the only free direction
  const st = L.restore(SPOTS[5]);
  const drums = st.objects.filter((o) => L.activeSolid(st, o) && Math.hypot(o.x - st.hole.x, o.y - st.hole.y) < 8);
  assert.equal(drums.length, 2, "fixture: little Gobble stands between two walls too big to eat");
});

test("§20: HoleData.PRINTS pins every place's layout fingerprint, exactly and both ways — so the page can tell a saved run still fits its place without laying it out, and laying a place out again is a conscious act", () => {
  const P = DATA.PRINTS;
  assert.deepEqual(Object.keys(P).sort(), SCENES.map((d) => d.id).sort(), "one pinned fingerprint per place, and none for a place that does not exist");
  for (const def of SCENES) {
    const st = L.createGame(def);
    assert.equal(P[def.id], st.print, def.id + ": its layout changed, so every half-eaten run of it will be dropped — if that is meant, pin the new fingerprint: " + def.id + ': "' + st.print + '"');
    const snap = L.snapshot(st);
    assert.equal(L.runMatches(snap), true, def.id + ": a run of the place as it is matches");
    assert.equal(L.runMatches({ ...snap, f: snap.f + "x" }), false, def.id + ": a run from another layout of it does not");
    assert.equal(L.runMatches({ ...snap, f: snap.f + "x" }), !!L.restore({ ...snap, f: snap.f + "x" }), def.id + ": runMatches agrees with restore");
  }
});

// ---- 🏮 LANTERN LAND (PLAN_GOBBLE_LANTERN.md): Gobble speaks a little Chinese ----
// Every Chinese string he can say is RESTATED here with its pinyin and its
// meaning (the hl-content.test.js precedent), so no line can silently become
// wrong; the signs are read against Josh's own Word Cards, so the two worlds
// cannot disagree; and the festival places are read against 华丽's festival
// table, so the two Chinese worlds agree too.
const LANTERN = ["newyear", "dumplings", "courtyard", "pandas", "teahills", "watertown", "moongarden", "monkeys", "desk", "icecity", "kungfu", "greatwall"];
// what each Chinese string IS: [pinyin, meaning]. Both ways: a string no place
// says is a stale row, and a string said with no row is unchecked.
const ZH_TRUTH = {
  // the festival greetings, said on arrival
  新年快乐: ["xīn nián kuài lè", "Happy New Year"], 中秋快乐: ["zhōng qiū kuài lè", "Happy Moon Festival"],
  // the finales, said after the ready line
  大红包: ["dà hóng bāo", "a big red envelope"], 茶壶: ["chá hú", "teapot"], 麻将牌: ["má jiàng pái", "mahjong tile"],
  竹子: ["zhú zi", "bamboo"], 大茶杯: ["dà chá bēi", "a big teacup"], 龙舟: ["lóng zhōu", "dragon boat"],
  月亮: ["yuè liang", "the moon"], 仙桃: ["xiān táo", "a magic peach"], 大毛笔: ["dà máo bǐ", "a big writing brush"],
  大雪花: ["dà xuě huā", "a big snowflake"], 大钟: ["dà zhōng", "a big bell"], 大鼓: ["dà gǔ", "a big drum"],
  // the word of each place, said the first time he eats it
  鞭炮: ["biān pào", "firecrackers"], 饺子: ["jiǎo zi", "dumplings"], 毛线: ["máo xiàn", "yarn"],
  竹叶: ["zhú yè", "bamboo leaves"], 茶叶: ["chá yè", "tea leaves"], 船: ["chuán", "boat"],
  月饼: ["yuè bing", "mooncakes"], 香蕉: ["xiāng jiāo", "bananas"], 书: ["shū", "books"],
  冰: ["bīng", "ice"], 砖: ["zhuān", "bricks"], 风筝: ["fēng zheng", "a kite"],
  // the words that name each sign's character ("<word>的<ch>")
  红色: ["hóng sè", "red"], 春天: ["chūn tiān", "spring"], 笑脸: ["xiào liǎn", "smiling face"],
  吃饭: ["chī fàn", "eat a meal"], 饿了: ["è le", "hungry"], 好香: ["hǎo xiāng", "smells good"],
  回家: ["huí jiā", "go home"], 奶奶: ["nǎi nai", "grandma"], 玩具: ["wán jù", "toy"],
  黑色: ["hēi sè", "black"], 白色: ["bái sè", "white"], 树叶: ["shù yè", "leaf"],
  绿色: ["lǜ sè", "green"], 高山: ["gāo shān", "a high mountain"], 喝水: ["hē shuǐ", "drink water"],
  小河: ["xiǎo hé", "a little river"], 上面: ["shàng mian", "on top"], 下面: ["xià mian", "underneath"],
  星星: ["xīng xing", "stars"], 金鱼: ["jīn yú", "goldfish"],
  花朵: ["huā duǒ", "flowers"], 水果: ["shuǐ guǒ", "fruit"], 飞机: ["fēi jī", "aeroplane"],
  写字: ["xiě zì", "write"], 汉字: ["hàn zì", "Chinese characters"], 画画: ["huà huà", "draw a picture"],
  下雪: ["xià xuě", "it is snowing"], 冬天: ["dōng tiān", "winter"], 好冷: ["hǎo lěng", "so cold"],
  小手: ["xiǎo shǒu", "little hand"], 跳舞: ["tiào wǔ", "dance"], 快慢: ["kuài màn", "fast and slow"],
  长城: ["cháng chéng", "the Great Wall"], 大火: ["dà huǒ", "a big fire"], 大门: ["dà mén", "the front gate"],
  // the Moon Garden's count, 一 to 十: his first ten 中文 cards
  一: ["yī", "one"], 二: ["èr", "two"], 三: ["sān", "three"], 四: ["sì", "four"], 五: ["wǔ", "five"],
  六: ["liù", "six"], 七: ["qī", "seven"], 八: ["bā", "eight"], 九: ["jiǔ", "nine"], 十: ["shí", "ten"],
};
// the Chinese strings a place makes Gobble say, and the sign lines as the page
// builds them (its own builder, read out of hole-main.js and run)
const mainSrc = fs.readFileSync(path.join(__dirname, "../scripts/hole-main.js"), "utf8");
const signLineSrc = mainSrc.match(/const signLine = (\(g\) => [^;\n]+);/);
const signLine = signLineSrc ? new Function("return " + signLineSrc[1])() : null;
function zhSaid(def) {
  const out = [];
  if (def.finale.zh) out.push({ s: def.finale.zh, why: "finale" });
  if (def.word && def.word.zh) out.push({ s: def.word.zh, why: "word" });
  if (def.greet && def.greet.zh) out.push({ s: def.greet.zh, why: "greet" });
  // a Chinese count says his numbers, one a gulp, as far as it counts
  if (def.count && def.count.lang === "zh") {
    const n = L.createGame(def).objects.filter((o) => o.e === def.count.e).length;
    for (const z of DATA.SAY.zhNum.slice(0, n)) out.push({ s: z, why: "count" });
  }
  for (const g of def.signs || []) out.push({ s: g.word, why: "sign word" }, { s: signLine(g), why: "sign line" });
  return out;
}
// Josh's Word Cards, read out of the page itself (a balanced-bracket read, so
// a later array in the same file is never swallowed)
const wcSrc = fs.readFileSync(path.join(__dirname, "../wordcards.html"), "utf8");
function wcConst(name, open) {
  const m = wcSrc.match(new RegExp("^const " + name + "\\s*=\\s*\\" + open, "m"));
  assert.ok(m, "fixture: wordcards.html declares " + name);
  const close = open === "[" ? "]" : "}";
  let d = 0, q = null;
  for (let j = m.index + m[0].length - 1; j < wcSrc.length; j++) {
    const c = wcSrc[j];
    if (q) { if (c === "\\") j++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "/" && wcSrc[j + 1] === "/") { j = wcSrc.indexOf("\n", j); continue; }
    if (c === "/" && wcSrc[j + 1] === "*") { j = wcSrc.indexOf("*/", j) + 1; continue; }
    if (c === open) d++;
    if (c === close && --d === 0) return new Function("return " + wcSrc.slice(m.index + m[0].length - 1, j + 1))();
  }
  throw new Error("fixture: " + name + " never closes");
}

test("LANTERN LAND (PLAN_GOBBLE_LANTERN): its places, and EVERY Chinese string Gobble says there is restated with its pinyin and meaning — both ways — and none is a string that must never be said", () => {
  const land = DATA.LANDS.find((l) => l.id === "lantern");
  assert.ok(land, "there is a Lantern Land");
  assert.deepEqual(land.places, LANTERN, "its places, in order (batch A: the first six never move — §7)");
  assert.ok(signLine, "fixture: the page builds a sign's line with signLine");
  const said = new Set();
  for (const id of LANTERN) {
    const def = L.sceneById(id);
    assert.ok(def.finale.zh && def.word && def.word.zh && def.word.en, id + ": says its finale's Chinese name and a word of the place");
    for (const { s, why } of zhSaid(def)) {
      if (why === "sign line") continue;
      assert.ok(/^[一-鿿]+$/.test(s), id + ": its " + why + " " + JSON.stringify(s) + " is Chinese characters and nothing else");
      assert.ok(ZH_TRUTH[s], id + ": its " + why + " " + s + " is not in the truth table — restate it (pinyin and meaning) before Gobble says it");
      said.add(s);
    }
  }
  for (const s of Object.keys(ZH_TRUTH)) assert.ok(said.has(s), s + " is in the truth table but no place says it — a stale row");
  for (const [s, [py, en]] of Object.entries(ZH_TRUTH)) {
    assert.equal(py.split(" ").length, s.length, s + ": one syllable of pinyin per character (" + py + ")");
    assert.ok(en.length > 2, s + ": has a meaning");
  }
  // nothing Gobble says may contain a string that must never be said: 大麻 is
  // cannabis (so no "big 麻…" finale), and 大茶壶 is old Beijing slang for a
  // brothel's tea boy (which is why the teapot is said 茶壶)
  const BANNED = ["大麻", "大茶壶"];
  for (const def of SCENES) {
    for (const { s, why } of zhSaid(def)) for (const b of BANNED) assert.ok(!s.includes(b), def.id + ": its " + why + " " + s + " contains " + b);
  }
});

test("LANTERN LAND signs: every character on a sign is one of JOSH's OWN cards, said with its card's first meaning, never bare (\"<word>的<字>\"), never on two places, and on ground he can walk to", () => {
  const HANZI = wcConst("HANZI", "["), XINZI = wcConst("XINZI", "["), SAY_AS = wcConst("XIN_SAY_AS", "{");
  assert.ok(HANZI.length >= 100 && XINZI.length >= 90 && Object.keys(SAY_AS).length >= 4, "fixture: read his cards (" + HANZI.length + " + " + XINZI.length + ")");
  const card = new Map([...HANZI, ...XINZI].map((r) => [r[0], r]));
  // his 中文 cards with TWO everyday readings, read from the list that pins
  // them in site.test.js (乐 lè "happy" / yuè "music"), so the two cannot drift
  const siteSrc = fs.readFileSync(path.join(__dirname, "site.test.js"), "utf8");
  const polyBlock = siteSrc.match(/const POLYPHONIC = \[([\s\S]*?)\n  \];/);
  const POLY = new Set(polyBlock ? [...polyBlock[1].matchAll(/^\s*\["(.)",/gm)].map((m) => m[1]) : []);
  assert.ok(POLY.size >= 10 && POLY.has("乐"), "fixture: read the polyphones his cards pin (" + POLY.size + ")");
  // a card's FIRST sense, as the card shows it: "grandma; milk (牛奶)" -> "grandma"
  const first = (meaning) => meaning.split(";")[0].replace(/\s*\([^)]*\)/g, "").trim();
  const seen = new Map();
  let n = 0;
  for (const def of SCENES) {
    const G = L.geomOf(def), st = L.createGame(def);
    for (const g of def.signs || []) {
      n++;
      assert.ok(LANTERN.includes(def.id), def.id + ": signs are Lantern Land's");
      const c = card.get(g.ch);
      assert.ok(c, def.id + ": the sign " + g.ch + " is not one of his cards");
      assert.equal(g.en, first(c[4]), def.id + ": the sign " + g.ch + " says " + JSON.stringify(g.en) + " in English, but its card's first meaning is " + JSON.stringify(first(c[4])));
      assert.ok(g.word.includes(g.ch) && g.word.length >= 2, def.id + ": " + g.ch + " is named by a word that contains it (" + g.word + ")");
      // a bare syllable is never said; and the character AFTER 的 is said on
      // its own, so the word in front cannot fix its reading: where his
      // cards voice a polyphone through a stand-in (长 as 常), the sign uses
      // the very same one, and a two-reading card with no stand-in is never a
      // sign at all (快乐的乐 could come out yuè, "music")
      assert.equal(g.as, SAY_AS[g.ch], def.id + ": " + g.ch + " is voiced through the same stand-in as his cards (" + (SAY_AS[g.ch] || "none") + ")");
      assert.ok(!POLY.has(g.ch) || SAY_AS[g.ch], def.id + ": the sign " + g.ch + " has two everyday readings and no one-reading stand-in, so a voice may say it wrong");
      assert.equal(signLine(g), g.word + "的" + (SAY_AS[g.ch] || g.ch), def.id + ": the sign is said " + g.word + "的" + g.ch);
      assert.ok(!seen.has(g.ch), g.ch + " is a sign in both " + seen.get(g.ch) + " and " + def.id);
      seen.set(g.ch, def.id);
      const x = g.x * st.W, y = g.y * st.H;
      assert.ok(G.walk(x, y) <= 0, def.id + ": the sign " + g.ch + " stands where he cannot walk (" + G.walk(x, y).toFixed(1) + ")");
    }
  }
  assert.equal(n, LANTERN.length * 3, "three signs a place");
  // the page says it once a visit, in a Chinese voice, then its English
  const sb = mainSrc.slice(mainSrc.indexOf('ev.type === "sign"'), mainSrc.indexOf('ev.type === "sign"') + 400);
  assert.ok(/sayZh\(signLine\(g\)\)/.test(sb) && /sayPlay\(g\.en\)/.test(sb), "the sign event says the Chinese line, then its English");
});

test("LANTERN LAND festivals agree with 华丽's festival table: the same emoji, and a custom from her own bin", () => {
  // the festival each place is (her table's own label), restated
  const FEST = { newyear: "春节", watertown: "端午节", moongarden: "中秋节" };
  const H = require("../scripts/hl-content.js");
  const bins = H.FESTIVAL_SETS.flatMap((s) => s.bins);
  for (const [id, label] of Object.entries(FEST)) {
    const def = L.sceneById(id), bin = bins.find((b) => b.label === label);
    assert.ok(bin, "fixture: her table has " + label);
    assert.equal(def.finale.e, bin.emoji, id + ": its finale is " + label + "'s own picture in her world");
    const zh = [def.finale.zh, def.word.zh];
    assert.ok(bin.items.some((it) => zh.some((s) => s.includes(it))), id + ": says one of her " + label + " customs (" + bin.items.join("/") + "), not " + zh.join("/"));
  }
});

test("LANTERN LAND's Chinese COUNT (the Moon Garden): his own first ten 中文 cards, 一 to 十 in order, one a gulp — never more than ten, never by twos, and the last one said in English too", () => {
  const HANZI = wcConst("HANZI", "[");
  // the numerals Gobble says ARE his first ten cards, in order — read from
  // the page, so the two worlds cannot disagree
  assert.deepEqual(DATA.SAY.zhNum, HANZI.slice(0, 10).map((r) => r[0]), "the Chinese numbers are his first ten 中文 cards, in order");
  const zh = SCENES.filter((d) => d.count && d.count.lang === "zh");
  assert.ok(zh.length >= 1, "fixture: a place counts in Chinese (" + zh.map((d) => d.id) + ")");
  for (const def of zh) {
    assert.ok(LANTERN.includes(def.id), def.id + ": a Chinese count is Lantern Land's");
    assert.equal(def.count.by || 1, 1, def.id + ": a Chinese count counts by ones (一, 二, 三 — never 二, 四, 六)");
    const st = L.createGame(def), n = st.objects.filter((o) => o.e === def.count.e).length;
    assert.ok(n >= 3 && n <= DATA.SAY.zhNum.length, def.id + ": it counts at most ten things (" + n + ")");
    // a bot counts them all, in order, and the last is the last
    const seen = [];
    for (let i = 0; i < 60 * 240 && !st.won; i++) {
      const tg = L.botTarget(st); if (tg) L.setTarget(st, tg.x, tg.y);
      L.step(st, L.DT);
      for (const e of st.events) if (e.type === "count") seen.push(e);
      st.events.length = 0;
    }
    assert.deepEqual(seen.map((e) => e.n), Array.from({ length: n }, (_, k) => k + 1), def.id + ": counted 1, 2, 3 … " + n);
    assert.ok(seen[n - 1].last && seen.slice(0, -1).every((e) => !e.last), def.id + ": only the last count is the last");
  }
  // the page says the number in a Chinese voice (and no measure word), and
  // at the end the English as well
  const cb = mainSrc.slice(mainSrc.indexOf('ev.type === "count"'), mainSrc.indexOf('ev.type === "count"') + 1200);
  assert.ok(/count\.lang === "zh"/.test(cb) && /sayZh\(zh\)/.test(cb) && /SAY\.countLastZh/.test(cb), "the count event says 一 … 十 in Chinese, and the last one in English too");
  assert.ok(/^\{N\} \{what\}!$/.test(DATA.SAY.countLastZh), "the English line names only the number and the things (no measure word to argue with 华丽's 量词 game)");
});

test("A LAUNCH is said as what it LOOKS like (§19 generalised): a web swing is a swing, a cloud jump is a cloud, and only a cannon is a cannon — every fly look has its own introduction, its own word and its own sound", () => {
  const looks = new Set();
  for (const def of SCENES) for (const p of def.portals || []) if (p.fly) looks.add(p.look || "cannon");
  assert.ok(looks.has("web") && looks.has("cloud") && looks.has("cannon"), "fixture: cannons, web swings and cloud jumps all ship (" + [...looks] + ")");
  const kinds = new Set();
  for (const look of looks) {
    const kind = L.flyKind(look === "cannon" ? undefined : look);
    kinds.add(kind);
    if (look !== "cannon") assert.notEqual(kind, "launch", "a " + look + " is never introduced as a cannon");
    assert.ok(DATA.SAY.meet[kind] && DATA.SAY[kind], "a " + look + " (" + kind + ") has its own introduction and its own word");
  }
  assert.equal(kinds.size, looks.size, "every fly look is its own kind (" + [...kinds] + ")");
  // the page's launch handler asks the engine which kind it is, and has a sound for each
  const lb = mainSrc.slice(mainSrc.indexOf('ev.type === "launch"'), mainSrc.indexOf('ev.type === "launch"') + 500);
  assert.ok(/L\.flyKind\(ev\.look\)/.test(lb) && /SAY\[kind\]/.test(lb), "the page says a launch as its kind");
  assert.ok(/kind === "swing"/.test(lb) && /kind === "cloud"/.test(lb), "a swing and a cloud have their own sounds");
  // and a cloud jump really flies him, on a cloud, introduced as a cloud
  const st = L.createGame("monkeys"), G = L.geomOf("monkeys");
  const E = G.ends.find((e) => e.fly && e.live && e.look === "cloud");
  assert.ok(E, "fixture: a live cloud jump");
  park(st, E.x, E.y + 14);
  const evs = [];
  for (let i = 0; i < 60 * 3 && !st.fly; i++) { L.setTarget(st, E.x, E.y); L.step(st, L.DT); evs.push(...st.events); st.events.length = 0; }
  assert.ok(st.fly && st.fly.look === "cloud", "rolling onto the cloud flies him, and the flight knows it is a cloud (the renderer sits him on it)");
  const meet = evs.filter((e) => e.type === "meet").map((e) => e.kind);
  assert.ok(meet.includes("cloud") && !meet.includes("launch"), "it is introduced as a cloud, never as a cannon (" + meet + ")");
  // the islands' clouds bring him home again: the progress law's no-strand
  // half holds every one-way flight, and here every island has a way back
  for (const p of L.sceneById("monkeys").portals.filter((q) => q.look === "cloud")) assert.ok(p.oneway && p.fly, "a cloud jump is a one-way flight");
});

test("LANTERN LAND scenery: the pandas and the monkeys sit where he can never walk, and the Chinese face the canvas asks for is SIMPLIFIED, named first", () => {
  const HR = require("../scripts/hole-render.js");
  let spots = 0, monkeys = 0;
  for (const id of LANTERN) {
    const def = L.sceneById(id), G = L.geomOf(def), O = L.outlineOf(def);
    for (const [look, rings] of Object.entries(O.blocks)) {
      const K = HR.BLOCK_LOOKS[look] || {};
      if (!K.pandas && !K.monkeys) continue;
      for (const p of HR.pandaSpots(HR.ringsInfo(rings))) {
        spots++;
        if (K.monkeys) monkeys++;
        assert.ok(G.walk(p.x, p.y) > 0, id + ": a " + (K.pandas ? "panda" : "monkey") + " sits at " + p.x.toFixed(1) + "," + p.y.toFixed(1) + ", ground he could walk onto");
      }
    }
  }
  assert.ok(spots >= 4, "fixture: the pandas were found (" + spots + ")");
  // Monkey Mountain is named for its monkeys: if they are ever cut, it must
  // be renamed (a name must not promise what is not there)
  assert.ok(monkeys >= 3, "Monkey Mountain has its monkeys on the crags (" + monkeys + ")");
  // Word Cards' lesson: an unnamed stack falls to a JAPANESE face on Apple
  // devices, which draws different forms. One owner, an SC face first, and
  // every font the renderer sets for a character goes through it.
  // (PingFang SC on Apple, Hiragino Sans GB — GB is the Simplified standard)
  assert.ok(/^"PingFang SC", "Hiragino Sans GB"/.test(HR.SC_FONT), "the first faces are Simplified Chinese (" + HR.SC_FONT + ")");
  const rs = fs.readFileSync(path.join(__dirname, "../scripts/hole-render.js"), "utf8").replace(/\/\/[^\n]*/g, "");
  const cjk = [...rs.matchAll(/fillText\(([^,]+),/g)].map((m) => m[1]).filter((a) => /g\.ch|"福"/.test(a));
  assert.ok(cjk.length >= 2, "fixture: the canvas draws a sign's character and 福");
  const fonts = [...rs.matchAll(/\.font = ([^;]+);/g)].map((m) => m[1]);
  assert.ok(fonts.filter((f) => f.includes("SC_FONT")).length >= 2, "the signs and the 福 both set SC_FONT");
  assert.ok(!/Hiragino Maru|Japanese|"Noto Sans JP"/.test(rs), "no Japanese face is named anywhere in the renderer");
});

test("a place's WEATHER is on the screen: at every phone and tablet size some of it is in view at least 95% of the time — two random clouds left Tea Hills and Train Town with an empty sky for 17-29% of every minute", () => {
  // The browser check that a weather PAINTS samples one moment; this is the
  // other half, over time and every place, through the renderer's own layout
  // (`airSpecks` + `airPos`, the code `drawAir` draws with). A still camera,
  // so it measures the layout and not a play. Landscape is left out: it is
  // not a design target, and the haunted house's three ghosts sit at 94% there.
  const R = require("../scripts/hole-render.js");
  const SIZES = [[390, 700], [375, 560], [320, 500], [834, 1000]];
  const bad = [];
  let checked = 0;
  for (const def of SCENES) {
    if (!def.air) continue;
    const A = R.AIR[def.air[0]];
    assert.ok(A, def.id + ": its air " + def.air[0] + " has a drawing");
    for (const [w, h] of SIZES) {
      const specks = R.airSpecks(def.id, A, w, h);
      let empty = 0, moments = 0;
      for (let t = 0; t < 120; t += 0.25) {
        let seen = 0;
        for (const p of specks) {
          const q = R.airPos(p, A, t, 0, 0, w, h), r = q.s * 1.5;
          if (q.x > -r && q.x < w + r && q.y > -r && q.y < h + r) seen++;
        }
        if (!seen) empty++;
        moments++;
      }
      if (empty / moments > 0.05) bad.push(def.id + " (" + def.air[0] + ", " + specks.length + " specks) at " + w + "x" + h + ": nothing in view " + Math.round((empty / moments) * 100) + "% of the time");
      checked++;
    }
  }
  assert.ok(checked >= 200, "the law looked at every place's weather at every size (" + checked + ")");
  assert.deepEqual(bad, [], "a weather that is off the screen this often is a sky with nothing in it");
});
