"use strict";
// 🔊 What things sound like (scripts/sounds.js, JoshAudio.play in audio.js).
//
// Nobody can listen to a test run, so this file asks what an ear would notice: is the
// sound there at all, does it click, does it stop dead, would a phone's little speaker
// say anything, is a note in tune, are two sounds the same one. Then it plays every game
// and every New Worlds level to its end and asks three more: was every sound that is
// written in a game really asked for, does it exist, and with the sound OFF was
// everything silent. The list of sounds and the list of places are both read from the
// code, so a new one is asked the same questions the day it lands.
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { startServer, launchBrowser, SAFARI, ROOT } = require("./helpers.js");
const L = require("../scripts/sounds.js");
const R = L.RATE, NAMES = Object.keys(L.SOUNDS), WAVES = Object.fromEntries(NAMES.map((n) => [n, L.render(n)]));

const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
// comments out, everything else where it was (a line and a column still mean the same)
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
  .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, a) => a + " ".repeat(m.length - a.length));
const rms = (b, i, j) => { let s = 0; for (let k = i; k < j; k++) s += b[k] * b[k]; return Math.sqrt(s / Math.max(1, j - i)); };
const loudest = (b, w) => { let top = 0; for (let i = 0; i + w <= b.length; i += w >> 2) top = Math.max(top, rms(b, i, i + w)); return top; };

test("every sound is there, is as loud as it says, starts and ends in silence and never stops dead", () => {
  assert.ok(NAMES.length >= 30, `only ${NAMES.length} sounds`);
  for (const n of NAMES) {
    const s = L.SOUNDS[n], b = WAVES[n], W = Math.floor(0.05 * R);
    let top = 0, mean = 0, first = 0;
    for (const v of b) { assert.ok(Number.isFinite(v), n + ": a sample that is not a number"); top = Math.max(top, Math.abs(v)); mean += v / b.length; }
    assert.ok(s.sec >= 0.1 && s.sec <= 3, `${n}: ${s.sec}s is not a toy's sound`);
    assert.equal(b.length, Math.floor(s.sec * R), n + ": as long as it says");
    assert.ok(s.vol > 0.3 && s.vol <= 1 && Math.abs(top - s.vol) < 0.03, `${n}: its loudest moment is ${top.toFixed(2)}, and it says ${s.vol}`);
    assert.ok(Math.abs(b[0]) < 0.001 && Math.abs(b[b.length - 1]) < 0.001, n + ": it clicks (it does not start and end at nothing)");
    assert.ok(Math.abs(mean) < 0.005, `${n}: it leans to one side (${mean.toFixed(4)}), which thumps a speaker`);
    const end = rms(b, b.length - W, b.length) / loudest(b, W);
    assert.ok(end < 0.15, `${n}: it stops dead: its last 50ms are still ${(end * 100).toFixed(0)}% as loud as its loudest`);
    // …and wherever it ends, it lets go: from a third as loud as it gets to nothing takes a moment
    // (a horn cut off in the middle of its note is a click, even with silence after it)
    const last = (v) => { let k = b.length - 1; while (Math.abs(b[k]) < top * v) k -= 1; return k; };
    const letsGo = (last(0.03) - last(0.3)) / R * 1000;
    assert.ok(letsGo > 3.5, `${n}: it is cut off: from a third as loud as it gets to nothing in ${letsGo.toFixed(1)}ms`);
    while (Math.abs(b[first]) < top * 0.05) first += 1;
    assert.ok(first / R < 0.04, `${n}: nothing to hear for the first ${(first / R * 1000).toFixed(0)}ms after his tap`);
  }
});

test("a phone can say it: most of every sound is above 200Hz, where its little speaker starts", () => {
  const above = (b, f) => { // how much of it is left after everything under f is taken out (four poles)
    const w = Math.tan(Math.PI * f / R);
    let y = Float64Array.from(b), all = 0, left = 0;
    for (const v of y) all += v * v;
    for (const Q of [0.5412, 1.3066]) {
      const n = 1 / (1 + w / Q + w * w), a1 = 2 * (w * w - 1) * n, a2 = (1 - w / Q + w * w) * n;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      y = y.map((x) => { const o = n * x - 2 * n * x1 + n * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = o; return o; });
    }
    for (const v of y) left += v * v;
    return left / all;
  };
  // the ruler first: a low hum has to fail it and a high one has to pass
  const hum = (f) => Float32Array.from({ length: R }, (_, i) => Math.sin(2 * Math.PI * f * i / R));
  assert.ok(above(hum(80), 200) < 0.05 && above(hum(800), 200) > 0.95, "the ruler works");
  // a bang is felt on a big speaker; on his what is heard of it is the crack and the crackle, so there must be plenty
  const low = NAMES.filter((n) => above(WAVES[n], 200) < (["firework", "boom"].includes(n) ? 0.4 : 0.6));
  assert.deepEqual(low, [], "too low for his phone to say");
});

test("a sound with a note is in tune with it, so a scale on it is a scale", () => {
  // how far the strongest note near `f` is from f (1 = exactly), once it has settled
  const near = (b, f) => {
    const i0 = Math.floor(0.04 * R), i1 = Math.min(b.length, i0 + Math.floor(0.25 * R));
    let best = 0, at = 0;
    for (let q = f * 0.88; q <= f * 1.12; q *= 1.002) {
      let re = 0, im = 0;
      for (let i = i0; i < i1; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - i0) / (i1 - i0)), p = 2 * Math.PI * q * i / R; re += b[i] * w * Math.cos(p); im += b[i] * w * Math.sin(p); }
      if (re * re + im * im > best) { best = re * re + im * im; at = q; }
    }
    return at / f;
  };
  // a bubble, a spring, a bird, a gulp and a rubber duck go up and down ON PURPOSE: `freq` only says how high
  const SLIDES = ["pop", "boing", "tweet", "gulp", "squeak"], pitched = NAMES.filter((n) => L.SOUNDS[n].freq);
  assert.ok(pitched.length - SLIDES.length >= 7, "there are instruments to tune");
  for (const n of SLIDES) assert.ok(pitched.includes(n), n + " slides, and has a note to start from");
  for (const n of pitched) {
    const off = near(WAVES[n], L.SOUNDS[n].freq);
    if (SLIDES.includes(n)) assert.ok(Math.abs(off - 1) > 0.01, `${n} no longer slides: it can be held to its note like the rest`);
    else assert.ok(Math.abs(off - 1) < 0.006, `${n}: it says ${L.SOUNDS[n].freq}Hz and sounds ${((off - 1) * 100).toFixed(1)}% away from it (a half step is 6%)`);
  }
});

test("no two sounds are the same one, and each is the same every time", () => {
  // a small picture of a sound: how loud each of ten bands is, in twelve slices of its first 0.6s
  const BANDS = [200, 300, 450, 675, 1000, 1500, 2250, 3400, 5100, 7600];
  const picture = (b) => {
    const len = Math.min(b.length, Math.floor(0.6 * R)), out = [];
    for (const f of BANDS) {
      const g = Math.tan(Math.PI * f / R), r = 1 / 6, d = 1 / (1 + 2 * r * g + g * g);
      let z1 = 0, z2 = 0;
      const row = new Array(12).fill(0);
      for (let i = 0; i < Math.floor(0.6 * R); i++) {
        const x = i < len ? b[i] : 0, hi = (x - (2 * r + g) * z1 - z2) * d, bp = g * hi + z1; z1 = g * hi + bp;
        const lo = g * bp + z2; z2 = g * bp + lo;
        row[Math.floor(i / (0.05 * R))] += bp * bp;
      }
      for (const v of row) out.push(Math.sqrt(v));
    }
    const size = Math.sqrt(out.reduce((s, v) => s + v * v, 0));
    return out.map((v) => v / size);
  };
  const pics = NAMES.map((n) => picture(WAVES[n]));
  const alike = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0); // 1: the same picture
  const same = [];
  let most = 0;
  for (let i = 0; i < NAMES.length; i++) for (let j = i + 1; j < NAMES.length; j++) { const v = alike(pics[i], pics[j]); most = Math.max(most, v); if (v > 0.985) same.push(`${NAMES[i]} = ${NAMES[j]} (${v.toFixed(3)})`); }
  assert.deepEqual(same, [], "sounds nobody could tell apart");
  assert.ok(most > 0.5, "the pictures are being compared at all");
  for (const n of ["drum", "rocks", "string", "firework"]) assert.deepEqual(L.render(n), WAVES[n], n + " is worked out the same way every time");
  assert.doesNotMatch(strip(read("scripts/sounds.js")), /Math\.random|Date\b|performance\b|document|AudioContext/, "sounds.js only does sums: no luck, no clock, no page");
});

/* ---------- the one thing that plays them ---------- */
test("the sound switch: OFF silences every way JoshAudio can make a noise, but not an instrument he plays himself; ON, each one sounds, at the note it was asked for", async () => {
  // audio.js as it is, with a speaker that writes down what was started. The ways to
  // make a noise are read off what it exports: a new one is asked too.
  const box = () => {
    const heard = [], param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }), store = {};
    const node = (kind) => { const n = { kind, frequency: param(), gain: param(), Q: param(), playbackRate: param(), connect() {}, start() { heard.push(n); }, stop() {} }; return n; };
    class Ctx { constructor() { this.state = "running"; this.currentTime = 0; this.sampleRate = 48000; this.destination = {}; }
      createOscillator() { return node("note"); } createGain() { return node("gain"); } createBiquadFilter() { return node("filter"); } createBufferSource() { return node("sample"); }
      createBuffer(c, n, rate) { const d = new Float32Array(n); return { rate, length: n, getChannelData: () => d }; } }
    const w = { AudioContext: Ctx, JoshSounds: L, setTimeout, clearTimeout, queueMicrotask, Promise, Object, Math, Float32Array, addEventListener() {}, document: { addEventListener() {}, documentElement: {} }, localStorage: { getItem: (k) => store[k] === undefined ? null : store[k], setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } } };
    w.window = w; w.global = w;
    require("vm").runInNewContext(read("scripts/audio.js"), w);
    return { A: w.JoshAudio, heard };
  };
  const SPEECH_AND_SWITCHES = ["asked", "isMuted", "setMuted", "toggle", "say", "greet", "lineKey", "unlock", "session"]; // nothing of these is a noise
  const { A, heard } = box(), ways = Object.keys(A).filter((k) => typeof A[k] === "function" && !SPEECH_AND_SWITCHES.includes(k));
  for (const k of SPEECH_AND_SWITCHES) assert.equal(typeof A[k], "function", k + " is still there to be left out");
  assert.ok(ways.includes("play") && ways.includes("tone") && ways.includes("noise") && ways.includes("winCue"), "the ways to make a noise: " + ways);
  const ask = (k, always) => A[k](k === "play" ? "drum" : k === "says" ? "🐮" : k === "tone" ? 440 : { always }, { always });
  const wait = () => new Promise((ok) => setTimeout(ok, 480)); // a tune's last note comes after 400ms
  assert.equal(A.isMuted(), true, "off until he turns it on");
  for (const k of ways) ask(k);
  await wait();
  assert.equal(heard.length, 0, `with the sound off something started: ${heard.map((n) => n.kind)}`);
  for (const k of ["play", "says", "tone", "noise"]) { heard.length = 0; ask(k, true); assert.ok(heard.length >= 1, `${k}: an instrument he plays himself is heard with the sound off`); }
  A.setMuted(false);
  for (const k of ways) { heard.length = 0; ask(k); await wait(); assert.ok(heard.length >= 1, `${k} makes no sound with the sound ON`); }
  // the note: the same sound, faster or slower; a sound with no note of its own is never bent
  const rate = (name, o) => { heard.length = 0; A.play(name, o); assert.deepEqual(heard.map((n) => n.kind), ["sample"], name + ": one sound is one voice"); assert.equal(heard[0].buffer.rate, L.RATE); assert.equal(heard[0].buffer.length, WAVES[name].length); return heard[0].playbackRate.value; };
  assert.equal(rate("bell", { freq: 2 * L.SOUNDS.bell.freq }), 2, "an octave up is twice as fast");
  assert.equal(rate("bell"), 1); assert.equal(rate("rocks", { freq: 999 }), 1);
  // switched off in the middle of a tune: the rest of it is not played
  heard.length = 0; A.winCue(); const first = heard.length; A.setMuted(true); await wait();
  assert.ok(first >= 1 && heard.length === first, `the tune stops when he switches it off (${first}, then ${heard.length})`);
});

test("☎️ after a phone call the sound comes back: a speaker that was taken away is asked for again, a stopped one is started again, and nothing that was missed plays late", async () => {
  // Safari says "interrupted" while a call, Siri or another app has the speaker, and may leave
  // it at that. We only asked for it back when it said "suspended" (2026-12).
  let now = 1e6;
  const box = (first) => {
    const heard = [], did = [], doc = {}, param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
    const sp = { state: first, clock: () => now / 1000, wait: null, no: false }; // the phone's side of it
    class Ctx { constructor() { this.sampleRate = 48000; this.destination = {}; } get state() { return sp.state; } get currentTime() { return sp.clock(); }
      resume() { did.push("resume"); return (sp.wait || Promise.resolve()).then(() => { if (sp.no) throw new Error("no"); sp.state = "running"; }); }
      suspend() { did.push("suspend"); return Promise.resolve().then(() => { sp.state = "suspended"; }); }
      createOscillator() { return node(); } createGain() { return node(); } createBiquadFilter() { return node(); } createBufferSource() { return node(); }
      createBuffer(c, n) { const d = new Float32Array(n); return { length: n, getChannelData: () => d }; } }
    const node = () => ({ frequency: param(), gain: param(), Q: param(), playbackRate: param(), connect() {}, start() { heard.push(sp.state); }, stop() {} });
    class When extends Date { static now() { return now; } }
    const document = { hidden: false, documentElement: {}, addEventListener(t, f) { doc[t] = f; } };
    const w = { AudioContext: Ctx, JoshSounds: L, Date: When, setTimeout: () => 0, clearTimeout() {}, queueMicrotask, Promise, addEventListener() {}, document, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
    w.window = w; w.global = w;
    require("vm").runInNewContext(read("scripts/audio.js"), w);
    w.JoshAudio.setMuted(false);
    return { A: w.JoshAudio, heard, did, sp, document, back: () => doc.visibilitychange && doc.visibilitychange() };
  };
  const soon = () => new Promise((ok) => setImmediate(ok));
  for (const state of ["suspended", "interrupted"]) for (const [name, make] of [["play", (A) => A.play("drum")], ["tone", (A) => A.tone(440, { plain: true })], ["noise", (A) => A.noise()]]) {
    const { A, heard, did } = box(state);
    make(A); assert.deepEqual(heard, [], `${name} into a speaker that is ${state}: nothing is started yet`);
    await soon(); assert.deepEqual([heard, did], [["running"], ["resume"]], `${name}, ${state}: the speaker is asked for, and then it sounds`);
    now += 50; make(A); assert.deepEqual([heard.length, did.length], [2, 1], `${name}: and the next one at once`);
  }
  // the call goes on for a while: what he tapped meanwhile is not played all at once afterwards
  { const { A, heard, sp } = box("interrupted"); let over; sp.wait = new Promise((ok) => { over = ok; });
    for (let k = 0; k < 5; k++) { A.play("pop"); now += 300; }
    over(); await soon();
    assert.equal(heard.length, 3, "only what was asked for in the last second");
    now += 20; A.play("pop"); assert.equal(heard.length, 4); }
  // it says no: no error, and it is asked again next time
  { const { A, heard, sp } = box("interrupted"); sp.no = true; A.play("pop"); await soon(); assert.equal(heard.length, 0); sp.no = false; A.play("pop"); await soon(); assert.equal(heard.length, 1); }
  // it says it is running, and its clock stands still
  { const { A, heard, did, sp } = box("running");
    A.play("pop"); now += 5000; A.play("pop"); now += 3; const t = sp.clock(); sp.clock = () => t; A.play("pop"); A.play("pop"); // (two in one moment: the same time on it)
    assert.deepEqual([heard.length, did], [4, []]);
    now += 900; A.play("pop"); assert.equal(heard.length, 4, "not into a dead speaker");
    await soon(); await soon(); assert.deepEqual([did, heard.length], [["suspend", "resume"], 5], "stopped, started, and heard");
    now += 900; A.play("pop"); now += 900; A.play("pop"); await soon(); await soon();
    assert.equal(did.length, 2, "still dead: it is not stopped and started for every tap");
    now += 4000; A.play("pop"); await soon(); await soon(); assert.equal(did.length, 4, "…but now and then"); }
  // back in the app: the speaker is asked for before he taps anything, but only if he wants sound
  { const { A, did, sp, document, back } = box("running"); A.play("pop"); sp.state = "interrupted";
    document.hidden = true; back(); assert.deepEqual(did, []); document.hidden = false; back(); await soon(); assert.deepEqual([did, sp.state], [["resume"], "running"]);
    back(); assert.equal(did.length, 1); sp.state = "interrupted"; A.setMuted(true); back(); assert.equal(did.length, 1, "with the sound off nothing is asked for"); }
});

test("really played, in a browser, through the page's own mixer: every sound can be heard, none is too loud, and five at once do not crackle", async () => {
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    const p = await (await browser.newContext({ serviceWorkers: "block" })).newPage();
    // The page gets a speaker that writes to a list instead of the air: the browser's own mixing, faster than real.
    await p.addInitScript(() => {
      const Off = window.OfflineAudioContext, SEC = 3;
      window.__sec = SEC;
      window.AudioContext = window.webkitAudioContext = function () {
        const c = new Off(1, 48000 * SEC * (Object.keys(window.JoshSounds.SOUNDS).length + 1), 48000);
        Object.defineProperty(c, "state", { get: () => "running" });
        return (window.__speaker = c);
      };
      localStorage.setItem("josh-muted", "0");
    });
    await p.goto(baseURL);
    const out = await p.evaluate(async () => {
      const A = window.JoshAudio, names = Object.keys(window.JoshSounds.SOUNDS), SEC = window.__sec, turns = names.map((n) => [n, () => A.play(n)]);
      turns.push(["five at once", () => ["drum", "gong", "firework", "splat", "rocks"].forEach((n) => A.play(n))]);
      turns[0][1](); // the first one makes the speaker, at time 0
      const c = window.__speaker;
      turns.slice(1).forEach(([, go], i) => c.suspend((i + 1) * SEC).then(() => { go(); c.resume(); }));
      const b = (await c.startRendering()).getChannelData(0), W = 2400;
      return turns.map(([n], i) => {
        const part = b.subarray(i * SEC * 48000, (i + 1) * SEC * 48000);
        let top = 0, loud = 0, over = 0;
        for (let k = 0; k < part.length; k++) { const v = Math.abs(part[k]); top = Math.max(top, v); if (v > 1) over += 1; }
        for (let k = 0; k + W <= part.length; k += W / 4) { let s = 0; for (let j = k; j < k + W; j++) s += part[j] * part[j]; loud = Math.max(loud, Math.sqrt(s / W)); }
        return { n, top, loud, over };
      });
    });
    assert.equal(out.length, NAMES.length + 1);
    const show = (x) => `${x.n} (peak ${x.top.toFixed(2)}, loudness ${x.loud.toFixed(3)})`;
    assert.deepEqual(out.filter((x) => x.loud < 0.03).map(show), [], "too quiet to hear over a room");
    assert.deepEqual(out.filter((x) => x.over > 0).map(show), [], "louder than a speaker can go: it crackles");
    const one = out.slice(0, -1).map((x) => x.loud);
    assert.ok(Math.max(...one) / Math.min(...one) < 8, `one sound is far louder than another: ${out.map(show).join(", ")}`);
  } finally { await browser.close(); if (server) server.close(); }
});

/* ---------- where they are played ---------- */
// Every api.fx( and api.play( in the games and in New Worlds, as file:line:column.
const PLACES = (() => {
  const out = [];
  for (const f of fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => /^(games|town)-.*\.js$/.test(f) && f !== "town-main.js")) {
    strip(read("scripts/" + f)).split("\n").forEach((line, i) => {
      for (const m of line.matchAll(/\bapi\.(fx|play)\(/g)) out.push({ at: `${f}:${i + 1}:${m.index + 5}`, how: m[1], line: line.trim().slice(0, 90) });
    });
  }
  return out;
})();
// Not on the way to a win: each with its reason, and each still there (checked below).
const NOT_ON_THE_WAY = {
  "games-fun.js scrub": [/tin\("wipe clean"/, "Splat Studio's sponge: only if he wants a clean page"],
};

test("every name a script asks for is a sound, and every sound is asked for by one", () => {
  // the scripts, and what a page of its own says (Word Cards)
  const files = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => f.endsWith(".js") && f !== "sounds.js").concat(fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"))), said = new Set();
  let calls = 0;
  for (const f of files) {
    const src = strip(f.endsWith(".html") ? [...read(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n") : read("scripts/" + f));
    for (const m of src.matchAll(/"([a-z]+)"/g)) said.add(m[1]);
    if (f === "content.js") for (const m of src.matchAll(/\bsound: "([A-Z]+)"/g)) said.add(m[1].toLowerCase()); // MOO, the word he reads
    for (const m of src.matchAll(/(?:\bapi\.fx|\bapi\.play|[^.\w]fx|JoshAudio\.play|\bA\.play)\(\s*"([^"]+)"/g)) { calls += 1; assert.ok(L.SOUNDS[m[1]], `${f} asks for "${m[1]}", which is no sound (he would hear a plain beep)`); }
  }
  // …and a name kept in a table: which sound an animal, a drum, a food or a river has
  const TABLES = [["hl-content.js", /\bsound: "([a-z]+)"/g, 3], ["town-band.js", /\bsound: "([a-z]+)"/g, 3],
    ["town-kitchen.js", /(?<=const SOUND = \{[^}]*): "([a-z]+)"/g, 5], ["hole-main.js", /(?<=const CARRIES = \{[^}]*): "([a-z]+)"/g, 5]];
  for (const [f, re, least] of TABLES) {
    const got = [...strip(read("scripts/" + f)).matchAll(re)].map((m) => m[1]);
    assert.ok(got.length >= least, `${f}: its table was read (${got.length})`);
    assert.deepEqual(got.filter((n) => !L.SOUNDS[n]), [], f + ": in its table, and no sound");
  }
  assert.deepEqual(Object.entries(L.SAYS).filter(([, n]) => !L.SOUNDS[n]).map(([pic]) => pic), [], "says something that is no sound");
  assert.deepEqual([L.says("🐿️"), L.says("🐿"), L.says("🐢"), L.says("")], ["squeak", "squeak", "", ""], "found with its VS16 or without, and nothing for one that says nothing");
  for (const n of Object.values(L.SAYS)) said.add(n);
  assert.ok(calls >= 120, `only ${calls} sounds asked for by name — the scan is not reading`);
  assert.deepEqual(NAMES.filter((n) => !said.has(n)), [], "a sound nothing plays");
});

test("played to the end with the sound OFF: every sound written in a game or a level is asked for, all of them exist, and only an instrument he plays himself makes any noise", async () => {
  assert.ok(PLACES.length >= 120, `only ${PLACES.length} places found — the scan is not reading`);
  const { server, baseURL } = await startServer(), browser = await launchBrowser(), errors = [], got = { places: new Set(), own: new Set(), names: new Set(), leaks: new Set(), instruments: 0, played: [], stuck: [] };
  // A speaker that only counts, always awake, so nothing waits for a real one.
  const speaker = () => {
    window.__k = { leaks: [], instruments: 0, places: {}, own: {}, names: {}, where: "" };
    let own = false;
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
    const node = () => new Proxy({}, { get(t, k) { if (k in t) return t[k]; if (k === "connect" || k === "disconnect" || k === "stop") return () => {}; if (k === "start") return () => { if (own) window.__k.instruments += 1; else window.__k.leaks.push(window.__k.where); }; return (t[k] = param()); } });
    class Speaker { constructor() { this.state = "running"; this.currentTime = 0; this.sampleRate = 48000; this.destination = {}; } resume() { return Promise.resolve(); }
      createOscillator() { return node(); } createGain() { return node(); } createBiquadFilter() { return node(); } createDynamicsCompressor() { return node(); } createBufferSource() { return node(); }
      createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; } }
    window.AudioContext = window.webkitAudioContext = Speaker;
    Error.stackTraceLimit = 40;
    let A;
    Object.defineProperty(window, "JoshAudio", { configurable: true, get: () => A, set(v) {
      A = v; const play = v.play;
      v.play = function (name, opts) {
        const at = (new Error().stack.match(/\/((?:games|town)-(?!main)[a-z-]+\.js)[^:]*:(\d+):(\d+)/) || []).slice(1).join(":");
        own = !!(opts && opts.always);
        if (at) window.__k.places[at] = 1;
        if (own) window.__k.own[at + " " + name] = 1;
        window.__k.names[name] = 1;
        try { return play.apply(this, arguments); } finally { own = false; }
      };
    } });
  };
  try {
    const list = await (async () => { const p = await browser.newPage(); await p.goto(baseURL); const l = await p.evaluate(() => window.JoshGames.map((g) => ["#" + g.id]).concat(window.__TOWN.worlds().flatMap((w) => w.levels.map((k) => ["town", w.id, k])))); await p.close(); return l; })();
    assert.ok(list.length >= 300, `only ${list.length} games and levels to play`);
    const PAGES = 4;
    await Promise.all(Array.from({ length: PAGES }, async (_, me) => {
      const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block" }), p = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(String(e)));
      await p.addInitScript(speaker);
      await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
      await p.goto(baseURL);
      assert.equal(await p.evaluate(() => window.JoshAudio.isMuted()), true, "the sound is off until he turns it on");
      for (const [i, [a, w, l]] of list.entries()) {
        if (i % PAGES !== me) continue;
        await p.emulateMedia({ reducedMotion: w ? "no-preference" : "reduce" }); // a mixer that turns is heard turning; the games' confetti only takes time
        await p.evaluate(([a, w, l]) => { window.__k.where = w ? w + "/" + l : a; if (w) window.__TOWN.start(w, l, { seed: 7 }); else location.hash = a; }, [a, w, l]);
        await p.clock.runFor(700);
        let done = false;
        for (let k = 0; k < 120 && !done; k++) {
          done = await p.evaluate((town) => {
            const s = town ? document.querySelector("#screen-town-play") : [...document.querySelectorAll(".screen.game")].find((x) => !x.hidden);
            if (!s) return false;
            if (town ? s.dataset.done === "1" : s.dataset.won === "1") return true;
            const e = [...s.querySelectorAll("[data-correct]")].find((x) => x.getClientRects().length) || [...s.querySelectorAll("[data-toy]")].find((x) => x.getClientRects().length);
            if (e) e.click();
            return false;
          }, !!w);
          await p.clock.runFor(done ? 4000 : 500); // the party too: a last car honks, a song is played back
        }
        (done ? got.played : got.stuck).push(w ? w + "/" + l : a);
      }
      const k = await p.evaluate(() => window.__k);
      Object.keys(k.places).forEach((x) => got.places.add(x)); Object.keys(k.own).forEach((x) => got.own.add(x)); Object.keys(k.names).forEach((x) => got.names.add(x)); k.leaks.forEach((x) => got.leaks.add(x)); got.instruments += k.instruments;
      await ctx.close();
    }));
  } finally { await browser.close(); if (server) server.close(); }
  assert.deepEqual(errors, []);
  assert.deepEqual(got.stuck, [], "played to the end");
  assert.deepEqual([...got.leaks], [], "made a sound with the sound switched off");
  // …and an instrument is a thing he plays, asked for with api.play: a pop or a truck never is
  const INSTRUMENTS = ["bell", "drum", "gong", "woodfish", "string"], played = new Set(PLACES.filter((x) => x.how === "play").map((x) => x.at));
  // (Safari counts a call from its bracket, Chromium from its name: there, the line has to do)
  const line = (at) => (SAFARI ? at.replace(/:\d+$/, "") : at), lines = new Set([...played].map(line));
  assert.deepEqual([...got.own].filter((x) => { const [at, name] = x.split(" "); return !lines.has(line(at)) || !INSTRUMENTS.includes(name); }), [], "heard with the sound off, and not an instrument he plays");
  assert.ok(got.instruments >= 20, `the instruments he plays himself do sound (${got.instruments})`);
  assert.deepEqual([...got.names].filter((n) => !L.SOUNDS[n]), [], "asked for a sound that does not exist");
  const excused = PLACES.filter((x) => Object.values(NOT_ON_THE_WAY).some(([re]) => re.test(x.line)));
  assert.equal(excused.length, Object.keys(NOT_ON_THE_WAY).length, "every excuse still has its line");
  // (…and it forgets a function whose last act is the call, so `() => api.fx("honk")` leaves no line there)
  const heard = new Set([...got.places].map(line));
  assert.deepEqual(PLACES.filter((x) => !heard.has(line(x.at)) && !excused.includes(x) && !(SAFARI && /=> api\.(fx|play)\(/.test(x.line))).map((x) => x.at + "  " + x.line), [], "written in a game, and never heard in it");
});

test("🐮 animals speak for themselves: each in Hi, Animals! and Who Says Moo? has its own real voice, heard before the words about it", async () => {
  const C = require("../scripts/content.js"), voices = C.ANIMALS.filter((a) => L.says(a.emoji));
  assert.deepEqual(C.ANIMALS.filter((a) => !L.says(a.emoji)).map((a) => a.name), ["Turtle"], "only a turtle has nothing to say");
  assert.equal(new Set(voices.map((a) => L.says(a.emoji))).size, voices.length, "no two say the same");
  assert.deepEqual(C.ANIMAL_SOUNDS.filter((a) => L.says(a.animal) !== a.sound.toLowerCase()).map((a) => a.sound), [], "each word he reads there is what the animal really says");
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    const p = await (await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce", serviceWorkers: "block" })).newPage();
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL);
    await p.evaluate(() => { const A = window.JoshAudio, log = window.__log = []; A.setMuted(false); const play = A.play; A.play = (n) => { if (!["chime", "twinkle", "boop"].includes(n)) log.push(n); }; A.say = (t) => { if (log[log.length - 1] !== "“" + t + "”") log.push("“" + t + "”"); }; }); // (JoshAudio.say says the same words once a turn)
    const log = () => p.evaluate(() => window.__log.splice(0));
    // Hi, Animals!: until every one of them has been met
    await p.evaluate(() => { location.hash = "#animals"; }); await p.clock.runFor(600); await log();
    const met = new Set();
    for (let k = 0; k < 160 && met.size < C.ANIMALS.length; k++) {
      const name = await p.locator("#screen-animals .animal-card").getAttribute("aria-label"), a = C.ANIMALS.find((x) => x.name === name);
      await p.evaluate(() => document.querySelector("#screen-animals .animal-card").click());
      await p.clock.runFor(1600);
      const heard = await log();
      if (k !== 3) assert.deepEqual(heard, [L.says(a.emoji)].filter(Boolean).concat( `“Hi, ${name}! ${a.hi}”`), name + ": its own voice, then the words"); // (the fourth hello is the party)
      else { await p.clock.runFor(6000); await log(); } // …and his sticker jumps in after it: let that be over before the next hello
      met.add(name);
    }
    assert.equal(met.size, C.ANIMALS.length, "every animal was met");
    // Who Says Moo?: the question, the animal, a wrong one that says what IT says, the right one, the words
    await p.evaluate(() => { location.hash = "#animal-sounds"; });
    await p.clock.runFor(1000);
    for (let round = 0; round < 4; round++) {
      const word = await p.locator("#screen-animal-sounds .sound__bubble").textContent(), it = C.ANIMAL_SOUNDS.find((x) => x.sound === word);
      await p.clock.runFor(2700);
      assert.deepEqual(await log(), [`“Who says ${word}?”`, word.toLowerCase()], "asked, and then heard");
      const wrong = await p.evaluate(() => { const b = document.querySelector("#screen-animal-sounds .choice:not([data-correct])"); b.click(); return b.textContent; });
      const other = C.ANIMAL_SOUNDS.find((x) => wrong.includes(x.animal));
      assert.deepEqual((await log()).filter((x) => x[0] !== "“"), [other.sound.toLowerCase()], "the one he tapped says what IT says");
      await p.clock.runFor(500); await log();
      await p.evaluate(() => document.querySelector("#screen-animal-sounds [data-correct]").click());
      await p.clock.runFor(1000);
      assert.deepEqual(await log(), [word.toLowerCase(), `“The ${it.name} says ${word}!”`], "the animal, then the words");
      await p.clock.runFor(1400);
    }
    assert.equal(await p.evaluate(() => document.querySelector("#screen-animal-sounds").dataset.won), "1");
  } finally { await browser.close(); if (server) server.close(); }
});

// THE ANIMAL FIRST, AND THEN THE WORDS: in every game where an animal is the answer. The
// round's end and the party wait for both, one that says nothing keeps nobody waiting, and
// with the sound off everything is as quick as it was.
test("🦉 the animal he found answers in its own voice, then the words about it, and only then the next question or the party — his games and Grandma's; off, nobody waits", async () => {
  const GAMES = ["animal-sounds", "hatch-egg", "mama-baby", "whose-tracks", "who-lives-here", "who-eats", "wa-animals", "animal-safari", "curtain-peek", "night-friends", "animal-coats", "hl-memory", "hl-who-hid", "hl-zodiac-order"];
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    for (const on of [true, false]) {
      const p = await (await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce", serviceWorkers: "block" })).newPage();
      await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
      await p.goto(baseURL);
      await p.evaluate((on) => {
        const A = window.JoshAudio, log = window.__log = [], at = () => Math.round(performance.now()), says = A.says, play = A.play; let rate = 0;
        A.play = (n, o) => { rate = (o && o.rate) || 1; return play(n, o); }; A.setMuted(!on); window.JoshFramework.pace = 1;
        A.says = (pic, o) => { const wait = says(pic, o), name = window.JoshSounds.says(pic); if (name) log.push({ at: at(), does: "voice", pic, name, young: !!(o && o.young), wait, rate }); return wait; };
        A.say = (t) => log.push({ at: at(), does: "say", t }); // (asked for: with the sound off it says nothing, and is still asked)
        A.winCue = () => log.push({ at: at(), does: "party" });
      }, on);
      const ids = await p.evaluate(() => window.JoshGames.map((g) => g.id));
      let voices = 0, young = 0;
      for (const id of GAMES) {
        assert.ok(ids.includes(id), "no such game: " + id);
        await p.evaluate((id) => { window.__log.length = 0; location.hash = "#" + id; }, id); await p.clock.runFor(1200);
        // (the first out of an egg may be a turtle, and behind the curtain a tree: then once more)
        const enough = (id) => document.getElementById("screen-" + id).dataset.won && window.__log.some((x) => x.does === "voice");
        for (let k = 0; k < 60 && !(await p.evaluate(enough, id)); k++) {
          await p.evaluate((id) => { const s = document.getElementById("screen-" + id); const b = s.querySelector("[data-correct]") || s.querySelector("[data-toy]") || (s.dataset.won && s.querySelector(".game__again")); if (b) b.click(); }, id); // (none: the answer is still being looked at)
          await p.clock.runFor(on ? 2600 : 1500);
        }
        await p.clock.runFor(2500);
        const log = await p.evaluate(() => window.__log), heard = log.filter((x) => x.does === "voice");
        assert.ok(log.some((x) => x.does === "party"), id + " was played to its party");
        assert.ok(heard.length >= 1, `${id}: not one of its animals answered`);
        const twice = log.filter((x, i) => i && x.does === "say" && log[i - 1].t === x.t && x.at - log[i - 1].at > 250); assert.deepEqual(twice, [], id + ": the same words twice running"); // (in one breath JoshAudio.say says them once)
        for (const v of heard) {
          const i = log.indexOf(v), next = log[i + 1];
          voices += 1; if (v.young) young += 1;
          assert.equal(v.rate > 1.2, v.young && v.name !== "cheep", `${id}: ${v.pic} at ${v.rate} (a baby is higher; a chick is little already)`);
          if (!on) { assert.equal(v.wait, 0, id + ": nobody waits for a sound that is off"); continue; }
          assert.ok(v.wait >= 400 && v.wait <= 1000, `${id}: ${v.name} keeps him waiting ${v.wait}ms`);
          assert.ok(next && next.at >= v.at + v.wait - 2, `${id}: ${v.pic} says ${v.name}, and ${JSON.stringify(next)} talks over it`);
        }
      }
      assert.ok(voices >= 30, `only ${voices} answers heard`);
      assert.ok(young >= 4, "the babies have little voices: " + young);
      await p.context().close();
    }
  } finally { await browser.close(); if (server) server.close(); }
});

test("📖 Read & Zap: HE reads the word — the voice never says it first; it does when he has it right (a pig, then \"pig!\"), and to help after two misses", async () => {
  const C = require("../scripts/content.js"), { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    const p = await (await browser.newContext({ viewport: { width: 402, height: 874 }, reducedMotion: "reduce", serviceWorkers: "block" })).newPage();
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL);
    await p.evaluate(() => { const A = window.JoshAudio, log = window.__log = []; A.setMuted(false); window.JoshFramework.pace = 1; A.play = () => {}; A.bumpCue = () => {}; A.say = (t) => log.push(t); location.hash = "#read-zap"; });
    await p.clock.runFor(700);
    const said = () => p.evaluate(() => window.__log.splice(0)), at = "#screen-read-zap ", shown = () => p.evaluate((at) => { const e = document.querySelector(at + "[data-correct]").closest(".game__stage"); return e.firstElementChild.textContent.trim(); }, at);
    const words = C.CVC_WORDS.map((w) => w.word), has = (lines, w) => lines.some((t) => new RegExp("\\b" + w + "\\b", "i").test(t));
    for (let round = 0; round < 2; round++) {
      const word = await shown(); assert.ok(words.includes(word), "fixture: the word on the screen (" + word + ")");
      await p.evaluate((at) => document.querySelector(at + ".game__speak, " + at + "[aria-label='Hear it again']").click(), at); // 👂 does not give it away either
      const asked = await said();
      assert.ok(asked.length && !has(asked, word), `"${word}" is read out before he has read it: ${JSON.stringify(asked)}`);
      if (!round) { // two misses: the first is only "try again", the second says the word
        const miss = () => p.evaluate((at) => document.querySelector(at + ".choice:not([data-correct])").click(), at);
        await miss(); await p.clock.runFor(500); assert.ok(!has(await said(), word), "one miss: he looks again");
        await miss(); await p.clock.runFor(500); assert.ok(has(await said(), word), "two: the word is said");
      }
      for (let k = 0; k < 12 && !(await p.evaluate((at) => !!document.querySelector(at + "[data-correct]"), at)); k++) await p.clock.runFor(200);
      await p.evaluate((at) => document.querySelector(at + "[data-correct]").click(), at);
      await p.clock.runFor(1050);
      assert.equal((await said())[0], word + "!", "right: now the voice says it");
      await p.clock.runFor(1500); await said();
    }
  } finally { await browser.close(); if (server) server.close(); }
});

// What a page has asked its speaker for since the last look, by name ("chime:523" when it has a note).
const LISTEN = () => { const A = window.JoshAudio, log = window.__log = []; for (const k of ["play", "tone", "noise"]) { const was = A[k]; A[k] = function (n, o) { log.push(k === "play" ? n + (o && o.freq ? ":" + Math.round(o.freq) : "") : k); return was.apply(this, arguments); }; }
  A.goodCue = (f) => { log.push("yes" + (f ? ":" + Math.round(f) : "")); }; A.winCue = () => { log.push("win"); }; A.bumpCue = () => { log.push("bump"); }; A.say = () => {}; };
const heard = (p) => p.evaluate(() => window.__log.splice(0));
const pitch = (n) => Number(n.split(":")[1]);

test("👂 EVERY right tap is heard: in every game and every New Worlds level, first tap to last (348 of 2,362 made no sound at all)", async () => {
  const { server, baseURL } = await startServer(), browser = await launchBrowser(), quiet = {}, high = {}, errors = []; let taps = 0, places = 0, rounds = 0;
  try {
    const l0 = await browser.newPage(); await l0.goto(baseURL);
    const list = await l0.evaluate(() => window.JoshGames.map((g) => ["#" + g.id]).concat(window.__TOWN.worlds().flatMap((w) => w.levels.map((k) => ["town", w.id, k]))));
    await l0.close();
    const PAGES = 4;
    await Promise.all(Array.from({ length: PAGES }, async (_, me) => {
      const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" }), p = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(String(e)));
      await p.addInitScript(() => localStorage.setItem("josh-muted", "0"));
      await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
      await p.goto(baseURL); await p.evaluate(LISTEN);
      for (const [i, [a, w, l]] of list.entries()) {
        if (i % PAGES !== me) continue;
        await p.evaluate(([a, w, l]) => { if (w) window.__TOWN.start(w, l, { seed: 7 }); else location.hash = a; }, [a, w, l]);
        await p.clock.runFor(700); places += 1;
        let over = false; // a round has just ended: the next little tune starts at the bottom again
        for (let k = 0; k < 60; k++) {
          const what = await p.evaluate((town) => {
            const s = town ? document.querySelector("#screen-town-play") : [...document.querySelectorAll(".screen.game")].find((x) => !x.hidden);
            if (!s || s.dataset.done === "1" || s.dataset.won === "1") return "end";
            const e = [...s.querySelectorAll("[data-correct]")].find((x) => x.getClientRects().length) || [...s.querySelectorAll("[data-toy]")].find((x) => x.getClientRects().length);
            if (!e) return null;
            window.__log.length = 0; e.click();
            return String(e.getAttribute("class")).slice(0, 60);
          }, !!w);
          if (what === "end") break;
          await p.clock.runFor(400); // (some answer with their own sound a moment later: a splash, an animal)
          if (what) {
            const got = await heard(p), id = w ? w + "/" + l : a; taps += 1;
            if (!got.length) (quiet[id] = quiet[id] || []).push(what);
            if (over && !w && id !== "#count-down" && /^chime:/.test(got[0]) && got[0] !== "chime:523") high[id] = got[0]; // (the countdown's own notes go up all the way to zero)
            over = got.some((n) => n.startsWith("yes")); if (over) rounds += 1;
          }
          await p.clock.runFor(200);
        }
      }
      await ctx.close();
    }));
  } finally { await browser.close(); if (server) server.close(); }
  assert.deepEqual(errors, []);
  assert.ok(places >= 300 && taps >= 2000, `fixture: ${taps} right taps in ${places} games and levels`);
  assert.deepEqual(quiet, {}, "a right tap that says nothing");
  assert.ok(rounds >= 500, "fixture: " + rounds + " rounds ended");
  assert.deepEqual(high, {}, "a new round, and its tune goes on from the last one");
});

test("🎶 finding things is a little tune: each one a note higher, the round's yes higher still; a wrong tap is no step; a new round starts low again; a finger that writes climbs too", async () => {
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    const p = await (await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" })).newPage();
    await p.addInitScript(() => localStorage.setItem("josh-muted", "0"));
    await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
    await p.goto(baseURL); await p.evaluate(LISTEN);
    const tap = async (sel) => { await heard(p); await p.evaluate((sel) => document.querySelector(sel).click(), sel); return heard(p); };
    await p.evaluate(() => { location.hash = "#find-hero"; }); await p.clock.runFor(700);
    const RIGHT = "#screen-find-hero [data-correct]", WRONG = "#screen-find-hero .find__cell:not([data-correct]):not(.find__cell--found)";
    for (let round = 0; round < 2; round++) {
      let last = 0, notes = 0;
      for (let k = 0; k < 12; k++) {
        if (k === 1) { const w = await tap(WRONG); assert.deepEqual(w, ["bump"], "a hero who is not the one: a soft knock and no note"); }
        const got = await tap(RIGHT);
        assert.equal(got.length, 1, "one sound for one hero: " + got);
        if (!notes) assert.equal(pitch(got[0]), 523, "every round starts on the low note");
        assert.ok(pitch(got[0]) > last, `find ${k + 1}: ${got[0]} is not higher than ${last}`);
        last = pitch(got[0]); notes += 1;
        if (got[0].startsWith("yes")) break;
        assert.ok(got[0].startsWith("chime"), got[0]);
        assert.ok(k < 11, "the round ends");
      }
      assert.ok(notes >= 2, "fixture: a round with a few to find");
      await p.clock.runFor(1500);
    }
    // a line drawn with his finger: the crayon is heard, and each dot is a step of the tune
    await p.evaluate(() => { location.hash = "#letter-maker"; }); await p.clock.runFor(700); await heard(p);
    const got = await p.evaluate(() => {
      const el = document.querySelector("#screen-letter-maker .tr"), out = [], at = (x, y, t) => { const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 5, isPrimary: true, buttons: 1, clientX: r.left + r.width * x / 100, clientY: r.top + r.height * y / 100 })); };
      const line = window.JoshContent.STROKES.J || window.JoshContent.STROKES.j, pts = line[0];
      at(pts[0][0], pts[0][1], "pointerdown");
      for (let k = 0; k + 1 < pts.length; k++) for (let f = 0; f <= 1; f += 0.02) at(pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f, "pointermove");
      return { step: Number(el.dataset.step), log: window.__log.splice(0) };
    });
    assert.ok(got.step >= 2, "fixture: the finger wrote (" + got.step + " dots)");
    assert.ok(got.log.includes("crayon"), "the crayon is heard: " + got.log);
    const tune = got.log.filter((n) => /^(chime|yes)/.test(n)).map(pitch);
    assert.ok(tune.length >= 2 && tune.every((f, k) => !k || f > tune[k - 1]), "each dot a note higher: " + got.log);
    // the tap that BRINGS the next question is no step of its tune (an egg with a turtle in it, who
    // says nothing: the hello after he is out is the low note again, not the second one)
    await p.evaluate(() => { const B = window.JoshContent.EGG_BABIES; B.splice(0, B.length, B.find((b) => b.name === "turtle")); location.hash = "#hatch-egg"; }); await p.clock.runFor(700);
    const EGG = "#screen-hatch-egg .egg", crack = async () => { for (let k = 0; k < 4; k++) { await tap(EGG); await p.clock.runFor(120); } };
    await crack(); await p.clock.runFor(1200); await tap(EGG); await p.clock.runFor(300); await crack();
    assert.deepEqual(await tap(EGG), ["chime:523"], "a new tune, from its first note");
    // …and with the sound off, nothing of all this
    await p.evaluate(() => { window.JoshAudio.setMuted(true); });
  } finally { await browser.close(); if (server) server.close(); }
});

test("🔘 a big button clicks as it goes down: the doors, the tiles, the round ones, in every world — with the sound on; Poopa's sounds stay Josh's own", async () => {
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    const p = await (await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" })).newPage();
    await p.addInitScript(() => { if (!localStorage.getItem("josh-muted")) localStorage.setItem("josh-muted", "0"); });
    await p.goto(baseURL); await p.evaluate(LISTEN);
    const press = async (hash, sel) => {
      await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForFunction((sel) => { const e = document.querySelector(sel); return e && e.getClientRects().length; }, sel); await p.waitForTimeout(60); await heard(p);
      await p.evaluate((sel) => document.querySelector(sel).click(), sel);
      return heard(p);
    };
    for (const [hash, sel] of [["", "#start-josh"], ["#home", "#screen-home .tile"], ["#home", "#screen-home .btn-round"], ["#cat-numbers", "#screen-cat-numbers .tile"], ["#hl-home", "#screen-hl-home .tile"], ["#hole-home", "#screen-hole-home button:not(.btn-round):not([data-adult])"], ["#town-home", "#screen-town-home button:not(.btn-round):not([data-adult])"], ["#board-home", "#screen-board-home button:not(.btn-round):not([data-adult])"]]) {
      assert.deepEqual(await press(hash, sel), ["click"], `${hash || "the front door"} ${sel}`);
    }
    assert.deepEqual(await press("#poopa-home", "#screen-poopa-home button:not(.btn-round)").then((l) => l.filter((n) => n === "click")), [], "Poopa's own");
    // what lies on a game's board has its own sound and no click on top of it
    const board = await press("#find-hero", "#screen-find-hero [data-correct]");
    assert.ok(board.length === 1 && board[0].startsWith("chime"), "one sound: " + board);
  } finally { await browser.close(); if (server) server.close(); }
});

test("🗣️ every line says its LANGUAGE and leaves the voice to the phone: never the first English one on an iPhone's list (she is Australian, and says 'car' without the R he is learning), nor a phone's own language", async () => {
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce", locale: "zh-CN" }), said = {};
    await ctx.addInitScript(() => {
      localStorage.setItem("josh-muted", "0"); localStorage.setItem("wc-sound", "1");
      const list = [["Karen", "en-AU"], ["Daniel", "en-GB"], ["Albert", "en-US"], ["Samantha", "en-US"], ["Sinji", "zh-HK"], ["Tingting", "zh-CN"]].map(([name, lang]) => ({ name, lang, voiceURI: name, localService: true, default: false }));
      window.__said = [];
      Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, writable: true, value: function (text) { this.text = text; this.lang = ""; this.voice = null; } });
      Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { cancel() {}, getVoices: () => list, speak: (u) => window.__said.push([u.text, u.lang, u.voice && u.voice.name]) } });
    });
    const p = await ctx.newPage(); await p.goto(baseURL + "#animal-sounds"); await p.waitForTimeout(150);
    await p.evaluate(() => document.querySelector("#screen-animal-sounds .choice:not([data-correct])").click()); await p.waitForTimeout(80);
    said.his = await p.evaluate(() => window.__said.splice(0));
    await p.evaluate(() => { location.hash = "#hl-who-hid"; }); await p.waitForTimeout(150);
    said.hers = await p.evaluate(() => window.__said.splice(0));
    await p.goto(baseURL + "wordcards.html");
    const card = (word) => p.evaluate((w) => { start([(/[a-z]/.test(w) ? WORDS : HANZI).find((c) => c[0] === w)], "x", "", "grouped"); document.getElementById("card").click(); document.getElementById("back").click(); return window.__said.splice(0); }, word);
    said.word = await card("car"); said.hanzi = await card("车");
    for (const [who, lang] of [["his", "en-US"], ["hers", "zh-CN"], ["word", "en-US"], ["hanzi", "zh-CN"]]) {
      assert.ok(said[who].length >= 1, "fixture: something was said (" + who + ")");
      for (const [text, l, voice] of said[who]) assert.deepEqual([l, voice], [lang, null], `${who}: "${text}"`);
    }
  } finally { await browser.close(); if (server) server.close(); }
});

test("📵 his phone switched to SILENT still plays the sounds of a page whose 🔊 is on, and not of one that is off: the page asks for it, at the start and at every switch; Word Cards by its own", async () => {
  // (WebKit: a page's sounds are "ambient" and the silent switch stops them, unless its audioSession
  // is "playback". No browser here has the switch, so what is asked of it is what is tested.)
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    for (const [page, key, on, off] of [["", "josh-muted", "0", "1"], ["wordcards.html", "wc-sound", "1", "0"]]) for (const start of [on, off]) {
      const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" }), p = await ctx.newPage();
      // (on Word Cards the games' own switch is set the other way: it must not be the one that decides)
      await p.addInitScript(([key, v, other]) => {
        if (!sessionStorage.getItem("set")) { if (other) localStorage.setItem("josh-muted", other); localStorage.setItem(key, v); sessionStorage.setItem("set", "1"); }
        Object.defineProperty(navigator, "audioSession", { configurable: true, value: { type: "auto" } });
      }, [key, start, page ? (start === on ? "1" : "0") : ""]);
      const type = () => p.evaluate(() => navigator.audioSession.type), want = (is) => (is ? "playback" : "auto");
      const flip = () => p.evaluate((page) => { if (page) { document.querySelector("#readGrid .chip").click(); document.querySelector("#deck .icon.snd").click(); document.getElementById("back").click(); } else document.getElementById("sound-toggle").click(); }, page);
      let is = start === on;
      await p.goto(baseURL + page); assert.equal(await type(), want(is), `${page || "the games"}, opened with the sound ${is ? "on" : "off"}`);
      for (let k = 0; k < 2; k++) { await flip(); is = !is; assert.equal(await type(), want(is), `${page || "the games"}: switched ${is ? "on" : "off"}`); }
      await flip(); is = !is; await p.reload(); assert.equal(await type(), want(is), "…and it is still so when he comes back");
      await ctx.close();
      // a browser that has no such thing is none the worse
      const q = await (await browser.newContext({ serviceWorkers: "block" })).newPage(), errs = []; q.on("pageerror", (e) => errs.push(String(e)));
      await q.goto(baseURL + page); await q.evaluate(() => { JoshAudio.setMuted(false); JoshAudio.session(true); }); assert.deepEqual(errs, []); await q.context().close();
    }
  } finally { await browser.close(); if (server) server.close(); }
});

test("🃏 Word Cards has sounds, on the same switch as its voice: a card turns, a page turns, a right answer rings, a brush writes, the end is a party — and off means off", async () => {
  const { server, baseURL } = await startServer(), browser = await launchBrowser();
  try {
    for (const on of [true, false]) {
      const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, serviceWorkers: "block", reducedMotion: "reduce" }), p = await ctx.newPage(), errors = [];
      p.on("pageerror", (e) => errors.push(String(e)));
      await p.addInitScript((on) => { localStorage.setItem("wc-sound", on ? "1" : "0"); localStorage.setItem("josh-muted", on ? "1" : "0"); }, on); // (the games' switch the other way: this page has its own)
      await p.clock.install({ time: new Date("2026-01-01T08:00:00") });
      await p.goto(baseURL + "wordcards.html"); await p.evaluate(LISTEN);
      const does = async (what, want, js, arg) => { await heard(p); await p.evaluate(js, arg); await p.clock.runFor(60); assert.deepEqual(await heard(p), on ? want : [], `${what} (sound ${on ? "on" : "off"})`); };
      const click = (sel) => [(s) => document.querySelector(s).click(), sel];
      await does("a deck", ["click"], ...click("#readGrid .chip"));
      await does("the card turns", ["flick"], ...click("#card"));
      await does("and back", ["flick"], ...click("#card"));
      await does("the next card", ["page"], ...click("#next"));
      await does("the menu again", ["click"], ...click("#back"));
      // a card of something that has a voice: the word first, and when it has been said, the dog itself
      await p.evaluate(() => { const said = window.__said = []; Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { cancel() {}, getVoices: () => [], speak: (u) => said.push(u) } }); });
      const turn = async (list, word, want, leave, then) => {
        await p.evaluate(([list, word]) => { start([(list === "WORDS" ? WORDS : HANZI).find((c) => c[0] === word)], "x", "", "grouped"); document.getElementById("card").click(); }, [list, word]);
        await heard(p); // (the deck, the card)
        if (leave) await p.evaluate((sel) => document.querySelector(sel).click(), leave);
        await heard(p);
        await p.evaluate(() => { for (const u of window.__said.splice(0)) if (u.onend) u.onend(); });
        assert.deepEqual(await heard(p), [], word + ": not at once (his phone is still turned down after speaking)");
        if (then) await p.evaluate((sel) => document.querySelector(sel).click(), then);
        await heard(p); await p.clock.runFor(1300);
        assert.deepEqual(await heard(p), on ? want : [], `${word}${leave || then ? ", and gone from it" : ""} (sound ${on ? "on" : "off"})`);
        await p.evaluate(() => document.getElementById("back").click());
      };
      await turn("WORDS", "dog", ["woof"]); await turn("WORDS", "train", ["toot"]); await turn("WORDS", "turtle", []);
      await turn("HANZI", "狗", ["woof"]); await turn("HANZI", "大", []); // 大 is drawn as an elephant, and is not one
      await turn("WORDS", "dog", [], "#card"); await turn("WORDS", "dog", [], "#back"); await turn("WORDS", "dog", [], null, "#card"); // turned back, or left: nobody barks at him from behind
      // matching: a pick, a wrong one, then the four pairs, each a note higher
      await does("the matching board", ["click"], ...click("#matchBtn"));
      const pair = (k, right) => p.evaluate(([k, right]) => { const c = document.querySelectorAll("#mchars .mtile")[k]; if (c.getAttribute("aria-pressed") !== "true") c.click(); [...document.querySelectorAll("#mpics .mtile")].find((x) => (x.dataset.ch === c.dataset.ch) === right && x.getAttribute("aria-disabled") !== "true").click(); }, [k, right]);
      await heard(p); await pair(0, false); assert.deepEqual(await heard(p), on ? ["click", "boop"] : [], "a wrong pair");
      const tune = [];
      for (let k = 0; k < 4; k++) { await pair(k, true); tune.push(...(await heard(p)).filter((n) => n.startsWith("chime")).map(pitch)); }
      assert.ok(on ? tune.length === 4 && tune.every((f, k) => !k || f > tune[k - 1]) : !tune.length, "four pairs, a tune: " + tune);
      await p.clock.runFor(1200); await p.evaluate(() => document.getElementById("mback").click());
      // writing: the pad's own hand, every stroke a brush, the last one rings
      await p.evaluate(() => document.getElementById("writeBtn").click()); await heard(p);
      await p.evaluate(() => { wOpen([HANZI.find((c) => c[0] === "\u4eba")], null, "x"); }); await heard(p);
      await p.evaluate(() => document.getElementById("wshow").click()); await p.clock.runFor(600);
      await p.evaluate(() => document.getElementById("wshow").click()); await p.clock.runFor(600);
      const wrote = await heard(p);
      assert.deepEqual(wrote.map((n) => n.split(":")[0]), on ? ["brush", "brush", "chime"] : [], "人, two strokes");
      // a book: each page turns, and The End sparkles; the end of a deck is a party
      await p.evaluate(() => { document.getElementById("wback").click(); document.getElementById("storyBtn").click(); }); await heard(p);
      await does("a book opens", ["page"], ...click("#books .book, .book"));
      const n = await p.evaluate(() => sBook.pages.length); const turns = [];
      for (let k = 0; k < n; k++) { await p.evaluate(() => document.getElementById("snext").click()); await p.clock.runFor(60); turns.push(...await heard(p)); }
      assert.deepEqual(turns, on ? [...Array(n - 1).fill("page"), "twinkle"] : [], "every page, and The End");
      await p.evaluate(() => fin("wc-at-first", "All 46 cards!", () => {}, () => {})); await p.clock.runFor(900);
      const party = await heard(p);
      assert.deepEqual(party.map((x) => x.split(":")[0]), on ? ["chime", "chime", "chime", "chime", "twinkle"] : [], "the party");
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  } finally { await browser.close(); if (server) server.close(); }
});
