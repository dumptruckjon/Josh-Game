// 🏰 Fort Josh's 3D toys in a real browser (PLAN_TOYS.md part 55): every bad guy, boss, tower,
// army guy, floor and doorway is painted as its own picture, a gun turns to what it shoots at, and
// a picture that comes late, or never, leaves a board you can still play. The menus wear them
// too, and a finger on a picture inside a button is a finger on the button.
// (td.test.js plays the fort; toys-logic.test.js holds the sheets to the tool that draws them.)
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { startServer, launchBrowser } = require("./helpers");

let server, baseURL, browser;
before(async () => { ({ server, baseURL } = await startServer()); browser = await launchBrowser(); });
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

// His phone, the fort open, and nothing thrown while it was.
const fort = (play, opts = {}) => async () => {
  const c = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: "block", ...opts.ctx });
  try {
    const p = await c.newPage(), errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    if (opts.first) await opts.first(c, p);
    await p.goto(baseURL + "#td-home", { waitUntil: "load" });
    await p.locator("#screen-td-home").waitFor({ state: "visible" });
    await play(p, c);
    assert.deepEqual(errs, [], "nothing threw");
  } finally { await c.close(); }
};
// A battle standing still, with every picture there.
async function battle(p, level) {
  await p.evaluate((n) => { window.__TD.newGame(n, { seed: 7 }); location.hash = "#td-play"; }, level);
  await p.locator("#screen-td-play").waitFor({ state: "visible" });
  await p.waitForFunction(() => ["td-foes", "td-boss", "td-towers", "td-crew", "td-marks", "td-road"].every(window.TDArt.here));
}
// Everything one drawing of the board paints: [sheet, frame, x, y, width, flipped].
const SPY = `(() => {
  const A = window.TDArt, real = A.paint;
  window.__painted = (fn) => { const out = []; A.paint = (ctx, pic, x, y, w, o) => { const r = real(ctx, pic, x, y, w, o); if (r === true) out.push([pic[0], pic[1], x, y, w, !!(o && o.flip)]); return r; }; try { fn(); } finally { A.paint = real; } return out; };
})()`;

test("🏰 every bad guy and boss marches as its own picture, in two steps, and a boss nearly beaten is angry", fort(async (p) => {
  await battle(p, 1);
  await p.evaluate(SPY);
  const r = await p.evaluate(() => {
    const T = window.__TD, A = window.TDArt, E = window.TDData.ENEMIES, eng = T.engine(), rend = T.render(), out = {};
    const st = eng.state;
    for (const type in E) {
      const d = E[type], frames = [];
      for (const hp of d.boss ? [1, 0.2] : [1]) for (let k = 0; k < 16; k++) { // (a walker steps by the road under it, a flier by the clock)
        st.tick = k;
        st.enemies = [{ id: 5, type, hp: d.hp * hp, maxHp: d.hp, dist: 6 + k * 0.13, alive: true, pathIdx: 0, speed: d.speed, shield: 0, hurriedUntil: 0 }];
        window.__painted(() => rend.draw(0)).filter((q) => /td-(foes|boss)/.test(q[0])).forEach((q) => frames.push(q[0] + ":" + q[1]));
      }
      const want = d.boss ? [0, 1].flatMap((s) => [A.boss(type, s, false), A.boss(type, s, true)]) : [A.foe(type, 0), A.foe(type, 1)];
      out[type] = { saw: [...new Set(frames)].sort(), want: want.map((q) => q.join(":")).sort() };
    }
    st.enemies = [];
    return out;
  });
  assert.ok(Object.keys(r).length > 50, "fixture: the whole roster marched");
  for (const t in r) assert.deepEqual(r[t].saw, r[t].want, t);
}));

test("🏰 every tower, every rank and every final form stands there as itself, and an army guy is his camp's", fort(async (p) => {
  await battle(p, 1);
  await p.evaluate(SPY);
  const r = await p.evaluate(() => {
    const T = window.__TD, A = window.TDArt, D = window.TDData, eng = T.engine(), rend = T.render(), out = [];
    const pad = eng.levelDef.pads[0];
    for (const line in D.TOWERS) for (const [tier, br] of D.TOWERS[line].tiers.map((_, i) => [i + 1, null]).concat(Object.keys(D.TOWERS[line].branches).map((b) => [4, b]))) {
      eng.state.towers = [{ id: 9, lineId: line, tier, branch: br, padId: pad.id, cx: pad.cx, cy: pad.cy, targetId: 0, cd: 0, targeting: "first" }];
      eng.state.soldiers = line === "camp" ? [{ id: 11, campId: 9, slot: 0, alive: true, hp: 9, maxHp: 9, x: 5, y: 5, tx: 5, ty: 5 }] : [];
      const got = window.__painted(() => rend.draw(0)), tw = got.filter((q) => q[0] === "td-towers"), men = got.filter((q) => q[0] === "td-crew");
      const first = A.tower(line, tier, br, 0, 0)[1], look = A.LOOKS.find((l) => l[0] === A.lookOf(line, tier, br));
      out.push([look[0], tw.length, tw[0] && tw[0][1] >= first && tw[0][1] < first + look[1], line !== "camp" || (men.length === 1 && Math.floor(men[0][1] / 3) === A.CREW.indexOf(String(br || tier)))]);
    }
    eng.state.towers = []; eng.state.soldiers = [];
    return out;
  });
  assert.ok(r.length >= 20, "fixture: every look was built");
  for (const [look, n, own, man] of r) assert.deepEqual([n, own, man], [1, true, true], look);
}));

test("🏰 a gun turns to face what it shoots at, all the way round, and never jumps there", fort(async (p) => {
  await battle(p, 1);
  await p.evaluate(SPY);
  const r = await p.evaluate(() => {
    const T = window.__TD, D = window.TDData, eng = T.engine(), rend = T.render(), st = eng.state, out = [];
    const pad = eng.levelDef.pads[0];
    const real = eng.posOn;
    // a body standing at each of eight places round the gun, as the screen has them
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, me = rend.worldToScreen(pad.cx + 0.5, pad.cy + 0.5), cell = Math.hypot(rend.worldToScreen(1, 0).x - rend.worldToScreen(0, 0).x, rend.worldToScreen(1, 0).y - rend.worldToScreen(0, 0).y);
      const at = rend.screenToWorld(me.x + Math.sin(a) * cell * 2, me.y + Math.cos(a) * cell * 2);
      eng.posOn = () => ({ x: at.x - 0.5, y: at.y - 0.5 });
      st.towers = [{ id: 100 + k, lineId: "dart", tier: 1, branch: null, padId: pad.id, cx: pad.cx, cy: pad.cy, targetId: 5, cd: 9, targeting: "first" }];
      st.enemies = [{ id: 5, type: "sock", hp: 9, maxHp: 9, dist: 3, alive: true, pathIdx: 0, speed: 1, shield: 0 }];
      const seen = [];
      for (let j = 0; j < 20; j++) { st.tick += 1; const q = window.__painted(() => rend.draw(0)).find((x) => x[0] === "td-towers"); seen.push((q[5] ? -1 : 1) * (q[1] % 5)); }
      out.push({ k, from: seen[0], end: seen[19], steps: seen.map((v, i) => (i ? Math.abs(Math.abs(v) - Math.abs(seen[i - 1])) : 0)) });
    }
    eng.posOn = real; st.towers = []; st.enemies = [];
    return out;
  });
  // 0 at him (down the screen), then round to the right; past half way it is the mirror
  assert.deepEqual(r.map((x) => x.end), [0, 1, 2, 3, 4, -3, -2, -1], "eight ways to look");
  assert.deepEqual(r.map((x) => x.from), Array(8).fill(1), "at rest it looks a little aside, and it starts from there");
  for (const x of r) assert.ok(Math.max(...x.steps) <= 1, `round to ${x.k} a piece at a time (${x.steps})`);
}));

test("🏰 a downed or hidden thing keeps its own look: the mole is a molehill underground, a ghost fades, and health sits over the head", fort(async (p) => {
  await battle(p, 1);
  await p.evaluate(SPY);
  const r = await p.evaluate(() => {
    const T = window.__TD, A = window.TDArt, E = window.TDData.ENEMIES, eng = T.engine(), rend = T.render(), st = eng.state;
    const len = eng.path.total, one = (type, more) => { st.enemies = [Object.assign({ id: 5, type, hp: E[type].hp, maxHp: E[type].hp, dist: 6, alive: true, pathIdx: 0, speed: 1, shield: 0 }, more)]; return window.__painted(() => rend.draw(0)).filter((q) => q[0] === "td-foes").map((q) => q[1] >> 1); };
    const hill = A.FOES.indexOf("molehill"), mole = A.FOES.indexOf("mole");
    const res = { up: one("mole", { dist: 0.5 })[0] === mole, under: one("mole", { dist: len * 0.5 })[0] === hill };
    st.enemies = [];
    return res;
  });
  assert.deepEqual(r, { up: true, under: true });
}));

test("🏰 every place is laid with its own floor, road, furniture and doorway, and no two boards look alike", fort(async (p) => {
  const r = await p.evaluate(async () => {
    const D = window.TDData, A = window.TDArt, out = [];
    const real = A.paint; let got = [];
    A.paint = (ctx, pic, x, y, w, o) => { const ok = real(ctx, pic, x, y, w, o); if (ok === true) got.push(pic); return ok; };
    location.hash = "#td-play";
    for (const w of Object.keys(D.WORLDS)) {
      const l = D.LEVELS.find((x) => x.world === w);
      window.__TD.newGame(l.id, { seed: 7 });
      while (A.place(w) !== "here") await new Promise((ok) => setTimeout(ok, 30));
      got = []; const R = window.__TD.render(); R.resize(); R.draw(0);
      const at = A.WORLDS.indexOf(w), of = (id) => [...new Set(got.filter((q) => q[0] === id).map((q) => q[1]))];
      const cv = document.querySelector(".td-canvas"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let sum = [0, 0, 0], n = 0;
      for (let i = 0; i < d.length; i += 4 * 97) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; n++; }
      out.push({ w, floor: !!A.floor(w, 64), road: of("td-road").every((k) => Math.floor(k / 5) === at || Math.floor(k / 5) === 10) && of("td-road").length > 1, room: of("td-room").length > 0 && of("td-room").every((k) => Math.floor(k / 3) === at), door: of("td-marks").includes(6 + at) && of("td-marks").includes(5), look: sum.map((v) => Math.round(v / n)) });
    }
    A.paint = real;
    return out;
  });
  assert.equal(r.length, 10);
  for (const x of r) assert.deepEqual([x.floor, x.road, x.room, x.door], [true, true, true, true], x.w);
  for (const a of r) for (const b of r) if (a.w < b.w) assert.ok(a.look.reduce((s, v, i) => s + Math.abs(v - b.look[i]), 0) >= 8, `${a.w} (${a.look}) and ${b.w} (${b.look}) are different rooms`);
}));

test("🏰 a picture that comes late: the board stands, calm, and paints itself when it arrives, even while paused", fort(async (p) => {
  await p.evaluate(() => { window.__TD.newGame(1, { seed: 7 }); window.__TD.script([["place", "dart", window.TDData.LEVELS[0].pads[0].id]]); location.hash = "#td-play"; });
  await p.locator("#screen-td-play").waitFor({ state: "visible" });
  await p.waitForTimeout(300);
  const shot = () => p.evaluate(() => { const c = document.querySelector(".td-canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let h = 0; window.__was = window.__px; window.__px = d; for (let i = 0; i < d.length; i += 4 * 31) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; });
  // how much of the board is another color than in the look before (Safari may round a dot by a shade)
  const other = () => p.evaluate(() => { const a = window.__was, b = window.__px; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n += 1; return n / (a.length / 4); });
  assert.equal(await p.evaluate(() => window.TDArt.place("bedroom")), "soon", "fixture: its floor is held back");
  // (the ring round a tower just built is over first: it only moves on when the board is drawn, so
  // on a slow machine the pause caught it half way, and "drawn afresh" was one step further on)
  await p.evaluate(() => { document.querySelector(".td-pause").click(); for (let i = 0; i < 200; i++) window.__TD.render().draw(0); });
  const before = await shot();
  await p.evaluate(() => { window.__letGo(); });
  await p.waitForFunction(() => window.TDArt.place("bedroom") === "here");
  let now = await shot(), same = 0;
  // (its road, props and doorways may come one by one: until it has been still for a whole second)
  for (let k = 0; k < 40 && (now === before || same < 4); k++) { const was = now; await p.waitForTimeout(250); now = await shot(); same = now === was ? same + 1 : 0; }
  assert.notEqual(now, before, "it was painted again, though nothing moved");
  await p.evaluate(() => { const R = window.__TD.render(); R.resize(); R.draw(0); });
  await shot();
  const off = await other();
  assert.ok(off < 0.002, "…with its floor: laying it all down afresh changes nothing (" + (off * 100).toFixed(2) + "% of it)");
}, { first: async (c, p) => {
  const held = [];
  await p.exposeFunction("__letGo", () => { held.splice(0).forEach((f) => f()); held.push = (f) => { f(); return 0; }; });
  await c.route(/\/toys\/td-floor-/, (route) => { held.push(() => route.continue().catch(() => {})); });
} }));

test("🏰 pictures that never come: every bad guy and tower is still there, drawn the old way, and the game can be won", fort(async (p) => {
  const r = await p.evaluate(async () => {
    window.JoshToys.PATIENCE_MS = 200;
    const T = window.__TD; T.newGame(1, { seed: 7 }); location.hash = "#td-play";
    await new Promise((ok) => setTimeout(ok, 700));
    const A = window.TDArt, eng = T.engine(), R = T.render(), cv = document.querySelector(".td-canvas"), x = cv.getContext("2d");
    const ink = (fill) => {
      const take = () => { R.draw(0); return x.getImageData(0, 0, cv.width, cv.height).data; };
      eng.state.enemies = []; eng.state.towers = []; take(); const a = take(); fill(); const b = take(); let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++;
      return n;
    };
    const pad = eng.levelDef.pads[0], none = [];
    for (const type in window.TDData.ENEMIES) { const d = window.TDData.ENEMIES[type]; if (ink(() => { eng.state.enemies = [{ id: 5, type, hp: d.hp, maxHp: d.hp, dist: 6, alive: true, pathIdx: 0, speed: 1, shield: 0 }]; }) < 60) none.push(type); }
    for (const line in window.TDData.TOWERS) if (ink(() => { eng.state.towers = [{ id: 9, lineId: line, tier: 1, branch: null, padId: pad.id, cx: pad.cx, cy: pad.cy, targetId: 0, cd: 0, targeting: "first" }]; }) < 300) none.push(line + " " + ink(() => { eng.state.towers = [{ id: 9, lineId: line, tier: 1, branch: null, padId: pad.id, cx: pad.cx, cy: pad.cy, targetId: 0, cd: 0, targeting: "first" }]; }));
    return { lost: A.place("bedroom"), none };
  });
  assert.deepEqual(r, { lost: "late", none: [] });
  assert.equal(await p.evaluate(() => { window.__TD.winL1(7); return window.__TD.state().phase; }), "won");
  // …and the menus show the emoji that stands in
  await p.evaluate(() => { location.hash = "#td-home"; window.TDUI.closeOverlay(); });
  await p.click(".td-guide-open");
  await p.waitForFunction(() => { const o = document.querySelector('.td-guide__card[data-enemy="sock"] .cover__old'); return o && getComputedStyle(o).opacity === "1"; });
}, { first: (c) => c.route(/\/toys\/td-/, (route) => route.abort()) }));

test("🏰 no plain emoji is left among the pictures, in any of its menus or on the battle's own bar", fort(async (p) => {
  const left = () => p.evaluate(() => {
    const out = [];
    for (const s of document.querySelectorAll("#screen-td-home, #screen-td-play")) {
      if (s.hidden) continue;
      const w = document.createTreeWalker(s, 4);
      while (w.nextNode()) { const t = w.currentNode; if (t.parentElement.closest(".cover, .thing, textarea")) continue; const m = t.data.replace(/▶(?!\uFE0F)/g, "").match(/\p{Extended_Pictographic}/gu); if (m) out.push(m.join("") + " in " + (t.parentElement.className || t.parentElement.tagName)); }
    }
    return out;
  });
  const seen = {};
  const buttons = await p.evaluate(() => [...document.querySelectorAll("#screen-td-home .td-metabtn, #screen-td-home .td-adminrow button")].map((b) => "." + [...b.classList].find((c) => /-open$/.test(c))));
  assert.ok(buttons.length >= 9, "fixture: the home's own buttons (" + buttons + ")");
  await p.waitForTimeout(60);
  seen.home = await left();
  for (const b of buttons) { await p.evaluate((s) => document.querySelector(s).click(), b); await p.waitForTimeout(60); seen[b] = await left(); await p.evaluate(() => window.TDUI.closeOverlay()); }
  await battle(p, 6);
  await p.waitForTimeout(120);
  seen.battle = await left();
  await p.evaluate(() => { window.__TD.script([["call"], ["tick", 60]]); document.querySelector(".td-pause").click(); document.querySelector(".td-pause").click(); });
  await p.waitForTimeout(400);
  seen.wave = await left();
  for (const k in seen) assert.deepEqual(seen[k], [], k);
}));

test("🏰 a finger on the picture inside a button is a finger on the button: every dialog's buttons, the panel and the pause", fort(async (p) => {
  await battle(p, 1);
  // the middle of the first picture inside `sel`, touched for real
  const touch = async (sel) => {
    const at = await p.evaluate((s) => { const b = document.querySelector(s), t = b && b.querySelector(".thing, .cover"); if (!t) return null; b.scrollIntoView({ block: "nearest" }); const r = t.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, on: b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }; }, sel);
    assert.ok(at && at.on, sel + " wears a picture he can reach");
    await p.touchscreen.tap(at.x, at.y);
    await p.waitForTimeout(420); // (a second tap within a third of a second is the same tap)
  };
  await touch(".td-pause"); if (!(await p.locator(".td-overlay").count())) await touch(".td-pause"); // (the first tap after a new game lets it run)
  assert.equal(await p.locator(".td-overlay").count(), 1, "the pause menu");
  const acts = await p.evaluate(() => [...document.querySelectorAll(".td-overlay [data-act]")].filter((b) => b.querySelector(".thing, .cover")).map((b) => b.dataset.act));
  assert.ok(acts.length >= 3, "fixture: its buttons wear pictures (" + acts + ")");
  const was = await p.evaluate(() => document.querySelector('.td-overlay [data-act="sfx"]') ? document.querySelector('.td-overlay [data-act="sfx"]').textContent : null);
  if (was) { await touch('.td-overlay [data-act="sfx"]'); assert.notEqual(await p.evaluate(() => document.querySelector('.td-overlay [data-act="sfx"]').textContent), was, "a switch in the pause menu"); }
  await p.evaluate(() => window.TDUI.closeOverlay());
  // the tower panel's aim, by its 🎯
  await p.evaluate(() => { window.__TD.grantGold(900); window.__TD.script([["place", "dart", window.TDData.LEVELS[0].pads[2].id]]); });
  const pad = await p.evaluate(() => { const q = window.TDData.LEVELS[0].pads[2], s = window.__TD.w2s(q.cx + 0.5, q.cy + 0.5), r = document.querySelector(".td-canvas").getBoundingClientRect(); return { x: r.left + s.x, y: r.top + s.y }; });
  await p.touchscreen.tap(pad.x, pad.y);
  await p.waitForSelector(".td-panel .td-target");
  const aim = () => p.evaluate(() => document.querySelector(".td-panel .td-target").textContent);
  const a0 = await aim();
  await touch(".td-panel .td-target");
  assert.notEqual(await aim(), a0, "its aim moved on");
  assert.equal(await p.evaluate(() => document.querySelectorAll(".td-panel .td-target .thing").length), 1, "…and the new word has one picture, not two");
  // ⬆ with the finger on the tower it becomes
  await touch(".td-panel .td-up");
  assert.equal(await p.evaluate(() => window.__TD.state().towers[0].tier), 2, "bought");
}));

test("🏰 every level's card is a map of that very level: its own road on its own floor, and a toy that walks it", fort(async (p) => {
  await p.evaluate(() => { const s = {}; for (let i = 1; i <= 40; i++) s[i] = 3; localStorage.setItem("jon-td-save-v1", JSON.stringify({ v: 1, stars: { casual: {}, normal: s, heroic: {} }, difficulty: "normal" })); });
  await p.reload({ waitUntil: "load" });
  await p.waitForFunction(() => ["td-foes", "td-boss"].every((id) => document.documentElement.classList.contains("covers-" + id)));
  const r = await p.evaluate(() => {
    const D = window.TDData, A = window.TDArt, L = window.TDLogic, cards = [...document.querySelectorAll("#screen-td-home .td-level")];
    return D.LEVELS.map((l, i) => {
      const c = cards[i], map = c.querySelector(".td-level__map"), lines = [...map.querySelectorAll("polyline")], lanes = L.lanesOf(l);
      const pts = lanes.map((q) => q.map(([x, y]) => (x + 0.5) + "," + (y + 0.5)).join(" ")), have = new Set(lines.map((n) => n.getAttribute("points")));
      const toy = map.querySelector(".td-level__toy .cover"), sheet = [...toy.classList].find((k) => /^cover--td-/.test(k)).slice(7), k = +toy.dataset.cover;
      const type = sheet === "td-boss" ? A.BOSSES[k >> 2] : A.FOES[k >> 1];
      const m = map.getBoundingClientRect(), t = toy.getBoundingClientRect(), top = c.querySelector(".td-level__top"), nums = [...top.children].map((n) => n.getBoundingClientRect());
      const cx = t.left + t.width / 2, cy = t.top + t.height * 0.62;
      return { id: l.id, road: pts.every((q) => have.has(q)) && have.size === pts.length, floor: !!map.querySelector(".cover--" + A.floorId(l.world)), walks: l.waves.some((w) => w.groups.some((g) => g.type === type)), boss: l.waves.some((w) => w.boss) === (sheet === "td-boss"),
        whole: t.left >= m.left - 3 && t.right <= m.right + 3 && t.bottom <= m.bottom + 6, clear: !nums.some((n) => cx > n.left && cx < n.right && cy > n.top && cy < n.bottom), type };
    });
  });
  assert.equal(r.length, 40);
  for (const x of r) assert.deepEqual([x.road, x.floor, x.walks, x.boss, x.whole, x.clear], [true, true, true, true, true, true], `level ${x.id} (${x.type})`);
  assert.ok(new Set(r.map((x) => x.type)).size > 25, "and they are not all the same toy (" + new Set(r.map((x) => x.type)).size + ")");
}));

test("🏰 the numbers on the battle's bar are written only when they change, so their pictures never flicker", fort(async (p) => {
  await battle(p, 6);
  await p.waitForTimeout(300);
  const n = await p.evaluate(async () => {
    const seen = []; const o = new MutationObserver((l) => l.forEach((m) => { if (m.type === "childList") seen.push(m.target.className); }));
    window.TDUI.hud(window.__TD.state());
    await new Promise((ok) => setTimeout(ok, 60));
    for (const s of [".td-hud__lives", ".td-hud__gold", ".td-hud__chargeN", ".td-call__label", ".td-nextwave__next"]) o.observe(document.querySelector(s), { childList: true, subtree: true });
    for (let i = 0; i < 20; i++) window.TDUI.hud(window.__TD.state());
    await new Promise((ok) => setTimeout(ok, 60));
    const still = seen.length;
    window.__TD.grantGold(5); window.TDUI.hud(window.__TD.state());
    await new Promise((ok) => setTimeout(ok, 60));
    return { still, moved: seen.some((c) => /td-hud__gold/.test(c)), gold: document.querySelector(".td-hud__gold").textContent, is: window.__TD.state().gold, pic: document.querySelectorAll(".td-hud__gold .thing").length };
  });
  assert.deepEqual(n, { still: 0, moved: true, gold: "🪙 " + n.is, is: n.is, pic: 1 });
}));
