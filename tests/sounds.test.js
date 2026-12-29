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
const { startServer, launchBrowser, ROOT } = require("./helpers.js");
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
  const SPEECH_AND_SWITCHES = ["isMuted", "setMuted", "toggle", "say", "lineKey", "unlock"]; // nothing of these is a noise
  const { A, heard } = box(), ways = Object.keys(A).filter((k) => typeof A[k] === "function" && !SPEECH_AND_SWITCHES.includes(k));
  for (const k of SPEECH_AND_SWITCHES) assert.equal(typeof A[k], "function", k + " is still there to be left out");
  assert.ok(ways.includes("play") && ways.includes("tone") && ways.includes("noise") && ways.includes("winCue"), "the ways to make a noise: " + ways);
  const ask = (k, always) => A[k](k === "play" ? "drum" : k === "tone" ? 440 : { always }, { always });
  const wait = () => new Promise((ok) => setTimeout(ok, 480)); // a tune's last note comes after 400ms
  assert.equal(A.isMuted(), true, "off until he turns it on");
  for (const k of ways) ask(k);
  await wait();
  assert.equal(heard.length, 0, `with the sound off something started: ${heard.map((n) => n.kind)}`);
  for (const k of ["play", "tone", "noise"]) { heard.length = 0; ask(k, true); assert.ok(heard.length >= 1, `${k}: an instrument he plays himself is heard with the sound off`); }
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
  } finally { await browser.close(); server.close(); }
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
  const files = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => f.endsWith(".js") && f !== "sounds.js"), said = new Set();
  let calls = 0;
  for (const f of files) {
    const src = strip(read("scripts/" + f));
    for (const m of src.matchAll(/"([a-z]+)"/g)) said.add(m[1]);
    if (f === "content.js") for (const m of src.matchAll(/\bsound: "([A-Z]+)"/g)) said.add(m[1].toLowerCase()); // MOO, the word he reads
    for (const m of src.matchAll(/(?:\bapi\.fx|\bapi\.play|[^.\w]fx|JoshAudio\.play|\bA\.play)\(\s*"([^"]+)"/g)) { calls += 1; assert.ok(L.SOUNDS[m[1]], `${f} asks for "${m[1]}", which is no sound (he would hear a plain beep)`); }
  }
  // …and a name kept in a table: which sound an animal, a drum, a food or a river has
  const TABLES = [["content.js", /\bvoice: "([a-z]+)"/g, 13], ["hl-content.js", /\bsound: "([a-z]+)"/g, 3], ["town-band.js", /\bsound: "([a-z]+)"/g, 3],
    ["town-kitchen.js", /(?<=const SOUND = \{[^}]*): "([a-z]+)"/g, 5], ["hole-main.js", /(?<=const CARRIES = \{[^}]*): "([a-z]+)"/g, 5]];
  for (const [f, re, least] of TABLES) {
    const got = [...strip(read("scripts/" + f)).matchAll(re)].map((m) => m[1]);
    assert.ok(got.length >= least, `${f}: its table was read (${got.length})`);
    assert.deepEqual(got.filter((n) => !L.SOUNDS[n]), [], f + ": in its table, and no sound");
  }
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
  } finally { await browser.close(); server.close(); }
  assert.deepEqual(errors, []);
  assert.deepEqual(got.stuck, [], "played to the end");
  assert.deepEqual([...got.leaks], [], "made a sound with the sound switched off");
  // …and an instrument is a thing he plays, asked for with api.play: a pop or a truck never is
  const INSTRUMENTS = ["bell", "drum", "gong", "woodfish", "string"], played = new Set(PLACES.filter((x) => x.how === "play").map((x) => x.at));
  assert.deepEqual([...got.own].filter((x) => { const [at, name] = x.split(" "); return !played.has(at) || !INSTRUMENTS.includes(name); }), [], "heard with the sound off, and not an instrument he plays");
  assert.ok(got.instruments >= 20, `the instruments he plays himself do sound (${got.instruments})`);
  assert.deepEqual([...got.names].filter((n) => !L.SOUNDS[n]), [], "asked for a sound that does not exist");
  const excused = PLACES.filter((x) => Object.values(NOT_ON_THE_WAY).some(([re]) => re.test(x.line)));
  assert.equal(excused.length, Object.keys(NOT_ON_THE_WAY).length, "every excuse still has its line");
  assert.deepEqual(PLACES.filter((x) => !got.places.has(x.at) && !excused.includes(x)).map((x) => x.at + "  " + x.line), [], "written in a game, and never heard in it");
});

test("🐮 animals speak for themselves: each in Hi, Animals! and Who Says Moo? has its own real voice, heard before the words about it", async () => {
  const C = require("../scripts/content.js"), voices = C.ANIMALS.filter((a) => a.voice);
  assert.deepEqual(C.ANIMALS.filter((a) => !a.voice).map((a) => a.name), ["Turtle"], "only a turtle has nothing to say");
  assert.equal(new Set(voices.map((a) => a.voice)).size, voices.length, "no two say the same");
  assert.deepEqual(voices.filter((a) => !L.SOUNDS[a.voice]).map((a) => a.name), []);
  assert.deepEqual(C.ANIMAL_SOUNDS.filter((a) => !L.SOUNDS[a.sound.toLowerCase()]).map((a) => a.sound), [], "each word he reads there is a sound he can hear");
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
      if (k !== 3) assert.deepEqual(heard, [...(a.voice ? [a.voice] : []), `“Hi, ${name}! ${a.hi}”`], name + ": its own voice, then the words"); // (the fourth hello is the party)
      met.add(name);
    }
    assert.equal(met.size, C.ANIMALS.length, "every animal was met");
    // Who Says Moo?: the question, the animal, a wrong one that says what IT says, the right one, the words
    await p.evaluate(() => { location.hash = "#animal-sounds"; });
    await p.clock.runFor(1000);
    for (let round = 0; round < 4; round++) {
      const word = await p.locator("#screen-animal-sounds .sound__bubble").textContent(), it = C.ANIMAL_SOUNDS.find((x) => x.sound === word);
      await p.clock.runFor(1600);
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
  } finally { await browser.close(); server.close(); }
});
