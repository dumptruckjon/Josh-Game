// 🔊 What things SOUND like (window.JoshSounds, dual export). The toys are real
// pictures now, and a drum that looks like a drum has to sound like one: these are
// small physical models, worked out in code (nobody recorded anything), each a
// function that fills a list of samples. A drum is a skin whose note falls as it
// settles, a bell is five notes that are not in tune with each other, a bubble is a
// note that jumps up, and stones are a lot of little knocks.
//
// PURE: no page, no clock, no Math.random. The same name always makes the same
// sound, so tests/sounds.test.js can measure every one (how loud, how long, how
// bright, does it start and end in silence, is a pitched one in tune).
//
// JoshAudio.play(name, { freq, gain }) in audio.js is the ONE thing that plays
// them: it asks for each sound once and keeps it. `freq` is the note, for a sound
// that has one (its `freq` below): it is the same sound played faster or slower.
//
// TO ADD ONE: a line in SOUNDS. Keep the loud part above ~200 Hz: a phone's
// speaker says nothing below that, however good it sounds on a computer.
(function (global) {
  const RATE = 32000; // samples a second: enough for anything here, and half the work of 48000
  const TAU = Math.PI * 2;

  function dice(seed) { // a little random-number maker: the same seed, the same sound
    let s = (seed | 0) || 1;
    return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  }

  // ---- The three things every sound is made of. `at` is when it starts (seconds),
  // `a` how loud, `decay` how fast it dies away, `attack` how fast it comes in.
  const fall = (sec) => Math.exp(-1 / (RATE * sec)); // what a thing keeps of itself each sample, dying away in `sec`
  // A NOTE: f slides to `to` (`bend` is how quickly it gets there), harm adds overtones.
  function note(b, o) {
    const n0 = Math.floor((o.at || 0) * RATE), n = Math.min(b.length - n0, Math.floor((o.dur || o.decay * 7) * RATE));
    const f0 = o.f, f1 = o.to || o.f, bend = o.bend || (o.dur || o.decay * 3), at = o.attack || 0.0015, a = o.a === undefined ? 1 : o.a, harm = o.harm || [];
    const off = Math.floor(0.02 * RATE); // it lets go over the last 20ms, however long it was held
    // Everything that dies away does it by one small multiplication a sample (`fall`): the
    // first drum is worked out inside his tap, so it must not take long.
    const kFade = fall(o.decay), kIn = fall(at), kBend = fall(bend / 3);
    let ph = 0, fade = 1, still = 1, left = 1, step = TAU * f0 / RATE;
    for (let i = 0; i < n; i++, fade *= kFade, still *= kIn, left *= kBend) {
      if (f1 !== f0) step = TAU * f0 * Math.pow(f1 / f0, 1 - left) / RATE; // most of the way there after `bend`
      ph += o.wob ? step * (1 + o.wob * Math.sin(TAU * (o.wobHz || 6) * i / RATE) * Math.exp(-i / RATE / (o.wobDecay || 9))) : step;
      let v = Math.sin(ph);
      for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin(ph * (h + 2));
      b[n0 + i] += v * a * (1 - still) * fade * Math.min(1, (n - i) / off);
    }
  }
  // A HISS, heard through a filter at f (sliding to `to`): "low" keeps what is under it,
  // "high" what is over it, "band" (the usual one) what is round it (q: how narrow).
  function hiss(b, o) {
    const n0 = Math.floor((o.at || 0) * RATE), n = Math.min(b.length - n0, Math.floor((o.dur || o.decay * 6) * RATE)), rnd = dice(o.seed || 7);
    const at = o.attack || 0.001, a = o.a === undefined ? 1 : o.a, q = o.q || 0.8, f1 = o.to || o.f, len = o.dur || o.decay * 6;
    const r = 1 / (2 * q), kFade = o.swell ? 1 : fall(o.decay), kIn = fall(at);
    let z1 = 0, z2 = 0, g = 0, d = 0, fade = 1, still = 1;
    for (let i = 0; i < n; i++, fade *= kFade, still *= kIn) {
      const t = i / RATE;
      if (i % 32 === 0) { // a state-variable filter, set again every millisecond
        g = Math.tan(Math.PI * Math.min(0.45, o.f * Math.pow(f1 / o.f, Math.min(1, t / len)) / RATE)); d = 1 / (1 + 2 * r * g + g * g);
      }
      const x = rnd() * 2 - 1, hi = (x - (2 * r + g) * z1 - z2) * d, bp = g * hi + z1; z1 = g * hi + bp;
      const lo = g * bp + z2; z2 = g * bp + lo;
      const v = o.kind === "low" ? lo : o.kind === "high" ? hi : bp;
      const env = o.swell ? Math.sin(Math.PI * Math.min(1, t / len)) : (1 - still) * fade * Math.min(1, (n - i) / 160);
      b[n0 + i] += v * a * env;
    }
  }
  // A PLUCKED STRING: a burst of noise going round and round, a little softer each time.
  function string(b, o) {
    const n0 = Math.floor((o.at || 0) * RATE), P = RATE / o.f, N = Math.floor(P - 0.5), frac = P - 0.5 - N, rnd = dice(o.seed || 5);
    const line = new Float32Array(N + 1), a = o.a === undefined ? 1 : o.a;
    let soft = 0;
    for (let i = 0; i <= N; i++) { soft += 0.55 * ((rnd() * 2 - 1) - soft); line[i] = soft; }
    let mean = 0; for (const v of line) mean += v / line.length;
    let p = 0, last = 0, ap = 0;
    for (let i = 0; i <= N; i++) line[i] -= mean;
    const keep = Math.pow(0.001, P / RATE / o.ring); // `ring`: seconds until it can hardly be heard
    const c = (1 - frac) / (1 + frac); // the part of a sample the loop is too short by, so it is in tune
    let was = 0;
    for (let i = n0; i < b.length; i++) {
      const x = line[p], avg = 0.5 * (x + last); last = x;
      ap = c * avg + was - c * ap; was = avg;
      line[p] = ap * keep; p = (p + 1) % N;
      b[i] += x * a;
    }
  }
  // A VOICE: a buzz (what a throat makes) heard through two or three hollows (what a mouth
  // makes of it). `f` is the tune it speaks on and each of `mouth` a hollow [where, how
  // narrow, how loud]; both may be a list, gone through from the start of it to its end.
  // rough: how much it rattles (`roughHz` times a second); breath: how much air is in it.
  function voice(b, o) {
    const n0 = Math.floor((o.at || 0) * RATE), n = Math.min(b.length - n0, Math.floor(o.dur * RATE)), rnd = dice(o.seed || 9), a = o.a === undefined ? 1 : o.a;
    const way = (list, k) => { if (!Array.isArray(list)) return list; const x = k * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return list[i] + (list[i + 1] - list[i]) * (x - i); };
    const holes = o.mouth.map((m) => ({ m, z1: 0, z2: 0, g: 0, d: 0, r: 1 / (2 * m[1]) }));
    const out = new Float32Array(n);
    let ph = 0, soft = 0, top = 1e-6;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      ph += way(o.f, k) / RATE; if (ph >= 1) ph -= 1;
      soft += 0.6 * ((ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph) * 0.25 + (1 - 2 * ph) * 0.75 - soft); // a saw with its corner rubbed off
      const x = soft * (1 - (o.breath || 0)) + (rnd() * 2 - 1) * (o.breath || 0);
      let v = 0;
      for (const h of holes) {
        if (i % 32 === 0) { h.g = Math.tan(Math.PI * way(h.m[0], k) / RATE); h.d = 1 / (1 + 2 * h.r * h.g + h.g * h.g); }
        const hi = (x - (2 * h.r + h.g) * h.z1 - h.z2) * h.d, bp = h.g * hi + h.z1; h.z1 = h.g * hi + bp;
        const lo = h.g * bp + h.z2; h.z2 = h.g * bp + lo;
        v += bp * 2 * h.r * h.m[2];
      }
      out[i] = v; top = Math.max(top, Math.abs(v));
    }
    // each buzz is one sharp peak and then very little; pressed down (a throat does that too) it is as loud as the rest
    let lean = 0; // (…and whatever leans to one side after that is taken off again)
    for (let i = 0; i < n; i++) {
      const v = Math.tanh(3 * out[i] / top), t = i / RATE, shake = o.rough ? 1 - o.rough * (0.5 + 0.5 * Math.sin(TAU * (o.roughHz || 25) * t + 2 * Math.sin(TAU * 3.1 * t))) : 1;
      lean += (v - lean) * 0.012;
      b[n0 + i] += (v - lean) * a * shake * Math.min(1, i / ((o.attack || 0.02) * RATE), (n - i) / ((o.release || 0.06) * RATE));
    }
  }
  const several = (n, seed, fn) => { const r = dice(seed); for (let k = 0; k < n; k++) fn(k, r); };
  // One bubble: a note that jumps up, very fast.
  const drop = (b, at, f, a) => note(b, { at, f, to: f * 2.1, bend: 0.03, decay: 0.017, a });

  // ---- The sounds. sec: how long; freq: the note it is made at (only if it has one);
  // vol: how loud it is beside the others (1 is as loud as they get).
  const SOUNDS = {
    // Things he plays
    drum: { sec: 0.7, freq: 220, vol: 0.95, make(b, f) {
      note(b, { f: f * 1.5, to: f, bend: 0.05, decay: 0.16 });
      note(b, { f: f * 1.6 * 1.3, to: f * 1.6, bend: 0.04, decay: 0.08, a: 0.5 });
      note(b, { f: f * 2.14, decay: 0.05, a: 0.35 });
      hiss(b, { f: 1500, q: 0.7, decay: 0.012, a: 1.1, seed: 11 });
    } },
    gong: { sec: 2.6, freq: 196, vol: 0.9, make(b, f) { // it blooms: the high notes come in late
      [[1, 1, 1.1, 0.004], [1.48, 0.7, 0.9, 0.01], [1.98, 0.75, 0.8, 0.02], [2.53, 0.6, 0.7, 0.05], [3.17, 0.5, 0.55, 0.08], [3.92, 0.42, 0.45, 0.1], [4.86, 0.32, 0.35, 0.12], [6.1, 0.2, 0.25, 0.12]]
        .forEach(([r, a, decay, attack]) => { note(b, { f: f * r, decay, a: a * 0.6, attack, dur: decay * 5 }); note(b, { f: f * r * 1.004, decay: decay * 0.9, a: a * 0.4, attack, dur: decay * 4.5 }); });
      hiss(b, { f: 500, q: 0.6, decay: 0.03, a: 0.5, seed: 3 });
    } },
    woodfish: { sec: 0.35, freq: 560, vol: 0.9, make(b, f) { // 木鱼: hollow wood
      note(b, { f: f * 1.06, to: f, bend: 0.015, decay: 0.045 });
      note(b, { f: f * 1.52, decay: 0.03, a: 0.55 });
      note(b, { f: f * 2.71, decay: 0.014, a: 0.4 });
      hiss(b, { f: 1700, q: 1, decay: 0.005, a: 0.9, seed: 21 });
    } },
    bell: { sec: 1.6, freq: 523.25, vol: 0.8, make(b, f) { // a hand bell
      [[1, 1, 0.55], [2, 0.3, 0.42], [3.01, 0.42, 0.3], [4.17, 0.2, 0.17], [5.43, 0.14, 0.1], [6.8, 0.08, 0.06]].forEach(([r, a, decay]) => note(b, { f: f * r, a, decay, dur: decay * 5 }));
      hiss(b, { f: 4200, q: 1, decay: 0.004, a: 0.35, seed: 13 });
    } },
    chime: { sec: 1, freq: 659.25, vol: 0.7, make(b, f) { // a xylophone bar: the "yes!" of every game
      [[1, 1, 0.24], [2.76, 0.34, 0.1], [5.4, 0.16, 0.05], [8.93, 0.06, 0.025]].forEach(([r, a, decay]) => note(b, { f: f * r, a, decay }));
      hiss(b, { f: 2500, q: 1, decay: 0.004, a: 0.4, seed: 17 });
    } },
    string: { sec: 1.8, freq: 293.66, vol: 0.85, make(b, f) { // 古筝
      string(b, { f, ring: 2.2 });
      hiss(b, { f: 2600, q: 1.2, decay: 0.006, a: 0.25, seed: 19 });
    } },
    boop: { sec: 0.3, freq: 247, vol: 0.6, make(b, f) { // soft wood: "not that one", and never a buzzer
      note(b, { f: f * 1.12, to: f, bend: 0.04, decay: 0.055, harm: [0.28, 0.1] });
      hiss(b, { f: 700, q: 0.8, decay: 0.008, a: 0.25, seed: 23 });
    } },
    twinkle: { sec: 1, vol: 0.5, make(b) { // sparkle: little bells, high up, nearly together
      [1568, 2093, 2637, 3136, 2349, 4186].forEach((f, k) => { note(b, { at: k * 0.055, f, decay: 0.14, a: 0.6 }); note(b, { at: k * 0.055, f: f * 2.76, decay: 0.04, a: 0.12 }); });
    } },
    // Wood, stone, metal, glass
    knock: { sec: 0.3, vol: 0.8, make(b) { // something solid put down
      note(b, { f: 330, to: 235, bend: 0.03, decay: 0.04, harm: [0.4, 0.15] });
      hiss(b, { f: 1100, q: 0.8, decay: 0.01, a: 0.9, seed: 29 });
    } },
    click: { sec: 0.16, vol: 0.7, make(b) { // two bricks, a jigsaw piece, a domino
      note(b, { f: 1750, decay: 0.011 }); note(b, { f: 2900, decay: 0.007, a: 0.5 }); note(b, { f: 620, to: 480, decay: 0.02, a: 0.6 });
      hiss(b, { f: 3600, q: 0.8, decay: 0.004, a: 0.7, seed: 31 });
    } },
    clink: { sec: 0.6, vol: 0.65, make(b) { // a coin dropping on the others
      [0, 0.075].forEach((at, k) => [[2850, 1, 0.09], [4320, 0.7, 0.07], [6130, 0.45, 0.05], [7700, 0.25, 0.03]].forEach(([f, a, decay]) => note(b, { at, f: f * (k ? 1.07 : 1), a: a * (k ? 0.6 : 1), decay })));
    } },
    rocks: { sec: 1.1, vol: 0.9, make(b) { // stones tumbling out in a heap
      several(17, 41, (k, r) => { const at = 0.72 * Math.pow(k / 17, 0.8) + r() * 0.03, a = (0.5 + r() * 0.5) * (k > 13 ? 0.5 : 1); note(b, { at, f: 260 + r() * 330, to: 200, bend: 0.03, decay: 0.022, a, harm: [0.4] }); hiss(b, { at, f: 700 + r() * 1500, q: 1.1, decay: 0.011, a: a * 1.3, seed: 50 + k }); });
      hiss(b, { f: 420, to: 260, q: 0.6, dur: 0.95, decay: 0.4, a: 0.3, seed: 43 });
    } },
    dice: { sec: 0.7, vol: 0.75, make(b) { // rolling over the table, and settling
      [0, 0.09, 0.17, 0.26, 0.33, 0.39, 0.44, 0.475, 0.5].forEach((at, k) => { const a = 1 - k * 0.08; note(b, { at, f: 1050 + (k * 337) % 500, decay: 0.011, a }); note(b, { at, f: 430, to: 340, decay: 0.017, a: a * 0.6 }); hiss(b, { at, f: 2500, q: 0.9, decay: 0.005, a: a * 0.9, seed: 60 + k }); });
    } },
    crack: { sec: 0.35, vol: 0.8, make(b) { // an eggshell
      [[0, 1], [0.021, 0.5], [0.05, 0.8], [0.068, 0.35], [0.11, 0.5]].forEach(([at, a], k) => { hiss(b, { at, f: 2600 + k * 420, q: 1.3, decay: 0.006, a: a * 1.4, seed: 70 + k }); note(b, { at, f: 1400 - k * 90, decay: 0.006, a: a * 0.5 }); });
    } },
    // Air
    pop: { sec: 0.16, freq: 480, vol: 0.85, make(b, f) { note(b, { f, to: f * 3.1, bend: 0.045, decay: 0.021 }); hiss(b, { f: 3000, q: 0.8, decay: 0.003, a: 0.6, seed: 37 }); } },
    puff: { sec: 0.4, vol: 0.55, make(b) { hiss(b, { f: 700, to: 1700, q: 0.9, dur: 0.3, swell: true, a: 1, seed: 47 }); note(b, { f: 420, to: 640, bend: 0.25, dur: 0.24, decay: 0.2, attack: 0.04, a: 0.12 }); } },
    blow: { sec: 0.8, vol: 0.6, make(b) { hiss(b, { f: 900, to: 420, q: 0.7, dur: 0.7, swell: true, a: 1, seed: 53 }); hiss(b, { f: 3200, to: 1800, q: 0.7, dur: 0.6, swell: true, a: 0.25, seed: 59 }); } },
    whoosh: { sec: 0.6, vol: 0.55, make(b) { hiss(b, { f: 420, to: 1900, q: 1.1, dur: 0.28, attack: 0.09, decay: 0.3, a: 0.9, seed: 61 }); hiss(b, { at: 0.2, f: 1900, to: 380, q: 1.1, dur: 0.36, attack: 0.05, decay: 0.14, a: 1, seed: 67 }); } },
    thwip: { sec: 0.35, vol: 0.7, make(b) { // a web, shooting out
      hiss(b, { f: 1300, to: 6200, q: 1.6, dur: 0.13, attack: 0.012, decay: 0.07, a: 1.3, seed: 73 }); note(b, { f: 620, to: 2300, bend: 0.08, decay: 0.035, a: 0.35 }); hiss(b, { at: 0.12, f: 2400, q: 1, decay: 0.012, a: 0.8, seed: 79 });
    } },
    // Water, paint, mud
    splash: { sec: 0.9, vol: 0.8, make(b) {
      hiss(b, { f: 1700, to: 600, q: 0.6, dur: 0.6, decay: 0.12, attack: 0.004, a: 1, seed: 83 }); hiss(b, { f: 4200, q: 0.7, decay: 0.05, a: 0.4, seed: 89 });
      several(9, 97, (k, r) => drop(b, 0.06 + r() * 0.5, 420 + r() * 700, 0.45 * (1 - k / 14)));
    } },
    pour: { sec: 1, vol: 0.65, make(b) { several(30, 101, (k, r) => drop(b, 0.02 + (k / 30) * 0.8 + r() * 0.03, 380 + (k / 30) * 420 + r() * 350, 0.35 + r() * 0.35)); hiss(b, { f: 1000, to: 1600, q: 0.7, dur: 0.95, swell: true, a: 0.3, seed: 103 }); } },
    spray: { sec: 0.8, vol: 0.5, make(b) { hiss(b, { f: 3400, to: 4300, q: 0.6, dur: 0.72, swell: true, a: 1, seed: 107 }); several(8, 109, (k, r) => drop(b, 0.1 + r() * 0.5, 700 + r() * 700, 0.2)); } },
    scrub: { sec: 0.5, vol: 0.55, make(b) { hiss(b, { f: 1500, to: 2800, q: 1.2, dur: 0.17, swell: true, a: 1, seed: 113 }); hiss(b, { at: 0.2, f: 2700, to: 1400, q: 1.2, dur: 0.18, swell: true, a: 0.9, seed: 127 }); } },
    splat: { sec: 0.4, vol: 0.85, make(b) { hiss(b, { f: 1100, to: 260, kind: "low", dur: 0.2, decay: 0.045, a: 1.6, seed: 131 }); note(b, { f: 360, to: 170, bend: 0.06, decay: 0.05, a: 0.9 }); [0.05, 0.09, 0.12].forEach((at, k) => drop(b, at, 520 + k * 210, 0.35 - k * 0.08)); } },
    page: { sec: 0.42, vol: 0.42, make(b) { hiss(b, { f: 1500, to: 4200, q: 0.8, dur: 0.24, swell: true, a: 1, seed: 431 }); hiss(b, { at: 0.17, f: 3000, to: 900, q: 0.8, dur: 0.2, attack: 0.02, decay: 0.05, a: 0.7, seed: 433 }); } }, // a page turned
    crayon: { sec: 0.42, vol: 0.4, make(b) { // wax on paper: it catches a little as it goes
      hiss(b, { f: 2300, to: 1700, q: 1.3, dur: 0.38, swell: true, a: 0.5, seed: 439 }); several(26, 443, (k, r) => hiss(b, { at: 0.01 + r() * 0.34, f: 1500 + r() * 1900, q: 1.8, decay: 0.005, a: 0.35 + r() * 0.45, seed: 450 + k }));
    } },
    brush: { sec: 0.5, vol: 0.4, make(b) { hiss(b, { f: 1500, to: 620, q: 0.7, dur: 0.46, attack: 0.03, decay: 0.17, a: 1, seed: 449 }); hiss(b, { f: 3800, to: 2300, q: 0.9, dur: 0.3, swell: true, a: 0.25, seed: 457 }); } }, // a wet brush, put down and drawn along
    breath: { sec: 3, vol: 0.34, make(b) { // in… and out…
      hiss(b, { f: 520, to: 1150, q: 0.8, dur: 1.25, swell: true, a: 0.8, seed: 461 }); hiss(b, { at: 1.35, f: 1000, to: 430, q: 0.7, dur: 1.6, swell: true, a: 1, seed: 463 });
    } },
    flick: { sec: 0.16, vol: 0.5, make(b) { hiss(b, { f: 3000, to: 1600, q: 0.9, dur: 0.075, swell: true, a: 1, seed: 229 }); hiss(b, { at: 0.06, f: 1200, q: 0.8, decay: 0.008, a: 0.9, seed: 233 }); } }, // a card turned over
    scoop: { sec: 0.55, vol: 0.65, make(b) { // a digger's bucket, or sand brushed away
      hiss(b, { f: 900, to: 1900, q: 0.8, dur: 0.4, swell: true, a: 0.6, seed: 137 }); several(24, 139, (k, r) => hiss(b, { at: r() * 0.4, f: 1500 + r() * 2600, q: 1.4, decay: 0.004, a: 0.4 + r() * 0.6, seed: 150 + k }));
    } },
    // Silly
    boing: { sec: 0.7, freq: 210, vol: 0.75, make(b, f) { note(b, { f, to: f * 1.9, bend: 0.2, decay: 0.24, wob: 0.24, wobHz: 13, wobDecay: 0.3, harm: [0.5, 0.25, 0.12], dur: 0.7 }); } },
    munch: { sec: 0.5, vol: 0.7, make(b) { [0, 0.15, 0.29].forEach((at, k) => { several(6, 160 + k, (j, r) => hiss(b, { at: at + r() * 0.05, f: 1100 + r() * 1800, q: 1.2, decay: 0.008, a: (0.9 - k * 0.2) * (0.5 + r() * 0.5), seed: 170 + k * 10 + j })); note(b, { at, f: 300, to: 210, decay: 0.025, a: 0.5 - k * 0.1 }); }); } },
    toot: { sec: 0.7, vol: 0.6, make(b) { // a steam train's whistle: three pipes and some steam
      [523.25, 659.25, 783.99].forEach((f, k) => note(b, { f: f * 0.96, to: f, bend: 0.06, attack: 0.02, dur: 0.52, decay: 1.5, a: 0.5 - k * 0.08, harm: [0.3, 0.14] })); hiss(b, { f: 2400, q: 0.7, dur: 0.55, swell: true, a: 0.25, seed: 191 });
    } },
    robot: { sec: 0.4, freq: 440, vol: 0.5, make(b, f) { note(b, { f, attack: 0.006, dur: 0.24, decay: 0.5, harm: [0.1, 0.45, 0.05, 0.25, 0.03, 0.14], wob: 0.05, wobHz: 31 }); } },
    chug: { sec: 0.32, vol: 0.55, make(b) { hiss(b, { f: 900, to: 420, q: 0.7, dur: 0.26, attack: 0.006, decay: 0.055, a: 1, seed: 193 }); note(b, { f: 230, to: 180, decay: 0.03, a: 0.4 }); } },
    honk: { sec: 0.55, vol: 0.55, make(b) { [0, 0.24].forEach((at) => [392, 494].forEach((f) => note(b, { at, f, attack: 0.008, dur: 0.17, decay: 1, a: 0.42, harm: [0.55, 0.4, 0.22, 0.12] }))); } },
    firework: { sec: 1.4, vol: 0.9, make(b) { // BANG, right under his finger, and then it crackles
      hiss(b, { f: 2600, to: 320, kind: "low", dur: 0.8, decay: 0.13, a: 1.7, seed: 199 }); note(b, { f: 230, to: 95, bend: 0.12, decay: 0.11, a: 1, harm: [0.4] });
      several(34, 211, (k, r) => hiss(b, { at: 0.18 + Math.pow(r(), 1.4) * 1, f: 3200 + r() * 4500, q: 2, decay: 0.003, a: 0.55 * (0.4 + r() * 0.6), seed: 220 + k }));
    } },
    tweet: { sec: 0.5, freq: 1568, vol: 0.5, make(b, f) { // a little bird
      note(b, { f, to: f * 1.35, bend: 0.05, attack: 0.006, dur: 0.1, decay: 0.2, a: 0.9 }); note(b, { at: 0.12, f: f * 1.5, to: f * 1.12, bend: 0.12, attack: 0.008, dur: 0.24, decay: 0.12, wob: 0.03, wobHz: 28 });
    } },
    // Voices, and things that go
    giggle: { sec: 0.75, vol: 0.6, make(b) { [[0, 560], [0.15, 520], [0.29, 500], [0.42, 450]].forEach(([at, f], k) => voice(b, { at, dur: 0.105, f: [f * 1.12, f, f * 0.86], mouth: [[380, 4, 1], [2500, 7, 0.7], [3200, 7, 0.4]], breath: 0.12, attack: 0.012, release: 0.045, a: 1 - k * 0.12, seed: 301 + k })); } },
    hum: { sec: 0.85, vol: 0.6, make(b) { voice(b, { dur: 0.3, f: [262, 294, 277], mouth: [[290, 2, 1], [950, 4, 0.25]], attack: 0.05, release: 0.1 }); voice(b, { at: 0.3, dur: 0.5, f: [349, 415, 392, 330], mouth: [[380, 2, 1], [1050, 4, 0.3]], attack: 0.05, release: 0.2, a: 1.1 }); } }, // mmm-MMM!
    burp: { sec: 0.95, vol: 0.85, make(b) { voice(b, { dur: 0.85, f: [104, 88, 96, 78, 70, 58], mouth: [[[380, 620, 560, 420], 3, 1], [[950, 1250, 1100, 900], 5, 0.7], [2400, 5, 0.2]], rough: 0.65, roughHz: 21, breath: 0.1, attack: 0.02, release: 0.14, seed: 311 }); } },
    roar: { sec: 1.7, vol: 0.95, make(b) { // a dinosaur, not a scary one
      voice(b, { dur: 1.6, f: [112, 150, 158, 138, 108, 82], mouth: [[[420, 760, 820, 700, 460], 2.5, 1], [[1000, 1350, 1300, 1000], 4, 0.7], [2600, 4, 0.3]], rough: 0.55, roughHz: 27, breath: 0.3, attack: 0.09, release: 0.5, seed: 313 });
    } },
    meow: { sec: 0.85, vol: 0.65, make(b) { voice(b, { dur: 0.78, f: [560, 720, 790, 740, 620, 500], mouth: [[[320, 700, 950, 900, 600, 400], 4, 1], [[2300, 2100, 1700, 1400, 1000, 800], 6, 0.8], [3300, 7, 0.25]], attack: 0.07, release: 0.22, breath: 0.04, seed: 317 }); } },
    quack: { sec: 0.6, vol: 0.7, make(b) { [0, 0.24].forEach((at, k) => voice(b, { at, dur: 0.18, f: [255, 240, 196], mouth: [[[900, 1250, 1000], 5, 1], [2350, 6, 0.8], [600, 4, 0.4]], attack: 0.008, release: 0.05, breath: 0.08, rough: 0.2, roughHz: 60, a: 1 - k * 0.15, seed: 319 + k })); } },
    woof: { sec: 0.55, vol: 0.75, make(b) { [0, 0.26].forEach((at, k) => voice(b, { at, dur: 0.17, f: [210, 330, 250, 160], mouth: [[[430, 820, 640, 420], 2.5, 1], [[1000, 1500, 1200], 4, 0.6], [2700, 5, 0.2]], breath: 0.22, rough: 0.25, roughHz: 47, attack: 0.008, release: 0.07, a: k ? 1 : 0.85, seed: 361 + k })); } }, // a pup
    moo: { sec: 1.5, vol: 0.8, make(b) { voice(b, { dur: 1.4, f: [138, 158, 172, 174, 168, 150, 128], mouth: [[[260, 300, 460, 540, 500, 400, 300], 3.5, 1], [[760, 800, 900, 940, 880, 760], 5, 0.5], [2300, 6, 0.12]], attack: 0.1, release: 0.35, breath: 0.04, seed: 371 }); } },
    baa: { sec: 1, vol: 0.7, make(b) { voice(b, { dur: 0.9, f: [300, 330, 336, 330, 322, 300], mouth: [[[500, 780, 820, 780, 700], 4, 1], [[1500, 1750, 1700], 6, 0.75], [2600, 6, 0.35]], rough: 0.6, roughHz: 9.5, attack: 0.04, release: 0.2, breath: 0.06, seed: 373 }); } },
    oink: { sec: 0.7, vol: 0.75, make(b) { [0, 0.31].forEach((at, k) => voice(b, { at, dur: 0.23, f: [150, 205, 290], mouth: [[[520, 760, 1150], 4, 1], [[1500, 1900, 2300], 6, 0.7]], breath: 0.34, rough: 0.55, roughHz: 43, attack: 0.02, release: 0.06, seed: 377 + k })); } },
    ribbit: { sec: 0.75, vol: 0.75, make(b) { [[0, 0.2, 165, 205], [0.27, 0.26, 215, 300]].forEach(([at, dur, f0, f1], k) => voice(b, { at, dur, f: [f0, f1], mouth: [[[700, 950 + k * 350], 5, 1], [2300, 7, 0.6]], rough: 0.92, roughHz: 44, attack: 0.012, release: 0.05, seed: 383 + k })); } },
    growl: { sec: 1.3, vol: 0.85, make(b) { voice(b, { dur: 1.2, f: [82, 96, 104, 98, 84, 74], mouth: [[[360, 480, 560, 500, 400], 3, 1], [[900, 1150, 1000], 4, 0.6], [2200, 5, 0.2]], rough: 0.75, roughHz: 17, breath: 0.22, attack: 0.12, release: 0.35, seed: 389 }); } },
    ooh: { sec: 1.1, vol: 0.7, make(b) { // a monkey: ooh ooh, ah ah!
      [[0, 0.17, [420, 560, 500], 420, 850], [0.23, 0.17, [450, 600, 520], 430, 880], [0.5, 0.16, [640, 800, 700], 950, 1500], [0.74, 0.2, [680, 860, 640], 980, 1550]].forEach(([at, dur, f, a, c], k) => voice(b, { at, dur, f, mouth: [[a, 4, 1], [c, 5, 0.7], [2700, 6, 0.2]], attack: 0.02, release: 0.06, breath: 0.08, seed: 393 + k }));
    } },
    trumpet: { sec: 1.3, vol: 0.75, make(b) { voice(b, { dur: 1.2, f: [430, 640, 760, 800, 780, 840, 700, 520], mouth: [[[900, 1300, 1500, 1500, 1200], 2.5, 1], [[2300, 2700, 2500], 4, 0.6], [600, 3, 0.4]], rough: 0.4, roughHz: 58, breath: 0.14, attack: 0.03, release: 0.3, seed: 401 }); } }, // an elephant
    yip: { sec: 0.5, vol: 0.6, make(b) { [0, 0.24].forEach((at, k) => voice(b, { at, dur: 0.13, f: [640, 1080, 760], mouth: [[[800, 1300, 900], 4, 1], [2600, 5, 0.6]], breath: 0.12, attack: 0.008, release: 0.05, seed: 409 + k })); } }, // a fox
    neigh: { sec: 1.6, vol: 0.7, make(b) { voice(b, { dur: 1.5, f: [620, 980, 1040, 900, 1020, 860, 960, 780, 880, 700, 790, 610, 660, 500, 420, 340], mouth: [[[900, 1300, 1200, 1000, 700], 3, 1], [[2500, 2700, 2300, 1900], 5, 0.6]], breath: 0.16, rough: 0.3, roughHz: 12, attack: 0.04, release: 0.35, seed: 419 }); } },
    buzz: { sec: 1.2, vol: 0.5, make(b) { voice(b, { dur: 1.1, f: [196, 232, 250, 238, 262, 244, 214, 190], mouth: [[[700, 1000, 1200, 900], 1.5, 1], [2600, 2, 0.6]], rough: 0.25, roughHz: 31, attack: 0.1, release: 0.3, breath: 0.05, seed: 421 }); } },
    squawk: { sec: 0.85, vol: 0.65, make(b) { [0, 0.4].forEach((at, k) => voice(b, { at, dur: 0.32, f: [330, 430, 410, 300], mouth: [[[800, 1200, 1000], 4, 1], [2500, 5, 0.7]], rough: 0.6, roughHz: 71, breath: 0.1, attack: 0.02, release: 0.1, seed: 431 + k })); } }, // a penguin
    cheep: { sec: 0.7, vol: 0.5, make(b) { [[0, 1], [0.2, 1.08], [0.44, 0.94]].forEach(([at, k]) => note(b, { at, f: 2500 * k, to: 3900 * k, bend: 0.035, attack: 0.006, dur: 0.11, decay: 0.05, harm: [0.18], wob: 0.02, wobHz: 45 })); } }, // a chick: peep, peep, peep
    cluck: { sec: 1.15, vol: 0.65, make(b) { // a hen: bok bok bok, b'GAWK
      [[0, 0.09, [340, 420, 330]], [0.2, 0.09, [350, 430, 330]], [0.4, 0.09, [340, 420, 320]], [0.6, 0.42, [390, 620, 830, 800, 640, 430]]].forEach(([at, dur, f], k) => voice(b, { at, dur, f, mouth: [[k < 3 ? [780, 1050, 760] : [850, 1300, 1700, 1500, 950], 4, 1], [2700, 5, 0.5]], rough: k < 3 ? 0.15 : 0.45, roughHz: 63, breath: 0.08, attack: 0.008, release: k < 3 ? 0.04 : 0.16, a: k < 3 ? 0.75 : 1, seed: 437 + k }));
    } },
    hoot: { sec: 1.8, vol: 0.75, make(b) { // an owl: hoo, hoo-hoo, hooo (nearly one clean note, with a little air in it)
      [[0, 0.3, 1], [0.5, 0.15, 1.05], [0.69, 0.27, 1.03], [1.1, 0.6, 0.96]].forEach(([at, dur, k], n) => {
        note(b, { at, f: 318 * k, to: 366 * k, bend: 0.12, attack: 0.03, dur, decay: dur * 0.7, harm: [0.2, 0.07, 0.03], a: n === 1 ? 0.75 : 1 });
        hiss(b, { at, f: 760, q: 1.2, dur: dur * 0.8, swell: true, a: 0.09, seed: 443 + n });
      });
    } },
    hiss: { sec: 1.2, vol: 0.45, make(b) { hiss(b, { f: 4200, to: 6400, q: 1.1, dur: 0.95, attack: 0.05, decay: 0.7, a: 1, seed: 449 }); [0, 0.05, 0.1, 0.15].forEach((at, k) => hiss(b, { at: 0.98 + at, f: 5200, q: 1.4, decay: 0.009, a: 0.55 - k * 0.09, seed: 453 + k })); } }, // a snake: ssssss
    kee: { sec: 1.25, vol: 0.55, make(b) { [[0, 1.05, 0.1], [0.16, 1.1, 0.1], [0.34, 1.2, 0.17], [0.56, 1.14, 0.16], [0.76, 1.05, 0.15], [0.95, 0.94, 0.2]].forEach(([at, k, dur], n) => note(b, { at, f: 2700 * k, to: 1950 * k, bend: dur * 1.4, attack: 0.008, dur, decay: 0.12, harm: [0.3, 0.1], a: n < 2 ? 0.7 : 1, wob: 0.015, wobHz: 38 })); } }, // an eagle (it really is a high little voice)
    arf: { sec: 1.1, vol: 0.75, make(b) { [0, 0.36, 0.72].forEach((at, k) => voice(b, { at, dur: 0.25, f: [190, 285, 300, 220], mouth: [[[520, 760, 700, 520], 3, 1], [[1250, 1500, 1300], 4, 0.65], [2500, 5, 0.25]], rough: 0.7, roughHz: 54, breath: 0.16, attack: 0.02, release: 0.09, a: 1 - k * 0.08, seed: 461 + k })); } }, // a seal
    vroom: { sec: 1.4, vol: 0.8, make(b) { voice(b, { dur: 1.3, f: [62, 104, 150, 176, 128, 172, 214, 236], mouth: [[[320, 480, 640, 700, 560, 720, 900, 980], 2, 1], [[1100, 1500, 1900, 2100], 3, 0.6]], rough: 0.35, roughHz: 34, breath: 0.12, attack: 0.05, release: 0.35, seed: 323 }); } }, // a big engine, changing up
    siren: { sec: 1.3, vol: 0.5, make(b) { [[0, 880], [0.3, 659.25], [0.6, 880], [0.9, 659.25]].forEach(([at, f], k) => note(b, { at, f: k % 2 ? 880 : 659.25, to: f, bend: 0.05, attack: 0.01, dur: 0.31, decay: 2, harm: [0.35, 0.3, 0.12, 0.1] })); } }, // wee-woo
    horn: { sec: 0.95, vol: 0.7, make(b) { [155.56, 196, 233.08].forEach((f, k) => note(b, { f: f * 0.97, to: f, bend: 0.08, attack: 0.03, dur: 0.85, decay: 3, a: 0.4 - k * 0.05, harm: [0.95, 0.85, 0.7, 0.5, 0.35, 0.22, 0.14] })); } }, // a big truck, a ship
    squeak: { sec: 0.3, freq: 1318.5, vol: 0.5, make(b, f) { note(b, { f: f * 0.8, to: f * 1.12, bend: 0.05, attack: 0.006, dur: 0.1, decay: 0.3, harm: [0.5, 0.3, 0.12] }); note(b, { at: 0.12, f: f * 1.15, to: f * 0.9, bend: 0.09, attack: 0.006, dur: 0.14, decay: 0.09, harm: [0.4, 0.25, 0.1], a: 0.8 }); } }, // a rubber duck
    // Eating it all up
    gulp: { sec: 0.3, freq: 494, vol: 0.85, make(b, f) { note(b, { f: f * 1.5, to: f * 0.55, bend: 0.07, decay: 0.045, harm: [0.35, 0.12] }); note(b, { at: 0.085, f: f * 0.62, to: f * 1.5, bend: 0.05, decay: 0.03, a: 0.75 }); hiss(b, { f: 900, to: 400, kind: "low", dur: 0.05, decay: 0.02, a: 0.5, seed: 331 }); } },
    slurp: { sec: 0.75, vol: 0.7, make(b) { hiss(b, { f: 800, to: 3400, q: 2.6, dur: 0.55, swell: true, a: 1.3, seed: 337 }); several(16, 341, (k, r) => drop(b, 0.04 + k * 0.032, 420 + k * 55 + r() * 160, 0.5)); note(b, { at: 0.57, f: 620, to: 1500, bend: 0.04, decay: 0.022, a: 0.9 }); } },
    // Heavy things
    clank: { sec: 0.6, vol: 0.7, make(b) { [0, 0.13].forEach((at, k) => { [[412, 0.9, 0.1], [943, 1, 0.13], [1571, 0.7, 0.09], [2310, 0.5, 0.06], [3390, 0.3, 0.04]].forEach(([f, a, decay]) => note(b, { at, f: f * (k ? 0.84 : 1), a: a * (k ? 0.7 : 1), decay })); hiss(b, { at, f: 2200, q: 0.8, decay: 0.006, a: 1, seed: 347 + k }); }); } },
    boom: { sec: 1, vol: 0.95, make(b) { hiss(b, { f: 1500, to: 180, kind: "low", dur: 0.9, decay: 0.16, a: 1.6, seed: 349 }); note(b, { f: 260, to: 95, bend: 0.14, decay: 0.14, a: 0.9, harm: [0.6, 0.4, 0.25] }); hiss(b, { f: 700, q: 0.7, decay: 0.1, a: 0.9, seed: 353 }); } },
    rustle: { sec: 0.65, vol: 0.55, make(b) { several(60, 359, (k, r) => { const at = r() * 0.52; hiss(b, { at, f: 2600 + r() * 4200, q: 1.6, decay: 0.004 + r() * 0.006, a: (0.35 + r() * 0.65) * (0.45 + 0.55 * Math.abs(Math.sin(at * 14))), seed: 400 + k }); }); } }, // a tree, shaken
    blastoff: { sec: 2.2, vol: 0.9, make(b) { hiss(b, { f: 380, to: 1500, q: 0.55, dur: 2.1, swell: true, a: 1.1, seed: 223 }); hiss(b, { f: 2600, to: 4200, q: 0.7, dur: 2, swell: true, a: 0.25, seed: 227 }); note(b, { f: 180, to: 420, bend: 1.8, attack: 0.25, dur: 2, decay: 1.2, a: 0.25, harm: [0.5, 0.3], wob: 0.04, wobHz: 23 }); } },
  };

  // The samples of one sound: as loud as its `vol` says, and silent at both ends, so
  // it never clicks. (A Float32Array at RATE.)
  function render(name) {
    const s = SOUNDS[name];
    if (!s) return null;
    const b = new Float32Array(Math.floor(s.sec * RATE));
    s.make(b, s.freq);
    let top = 0;
    for (let i = 0; i < b.length; i++) top = Math.max(top, Math.abs(b[i]));
    const k = (s.vol || 1) / (top || 1), tail = Math.min(b.length, Math.floor(0.03 * RATE));
    for (let i = 0; i < b.length; i++) b[i] *= k * Math.min(1, i / 16, (b.length - 1 - i) / tail);
    return b;
  }

  // ---- What a thing SAYS, by its picture: the one list, for every game in which an animal
  // is found, hatched or sorted, and for his flash cards (JoshAudio.says). One that is not
  // here says nothing, and that is true too: a turtle, a snail, a giraffe, a fish. A few are
  // what it is heard DOING: a bunny hops, a panda munches, a beaver slaps the water.
  const SAYS = {
    "🐶": "woof", "🐕": "woof", "🐱": "meow", "🐈": "meow", "🐮": "moo", "🐄": "moo", "🐂": "moo", "🐷": "oink", "🐖": "oink", "🐑": "baa", "🐏": "baa", "🐐": "baa", "🐴": "neigh", "🐎": "neigh", "🦄": "neigh",
    "🐣": "cheep", "🐤": "cheep", "🐥": "cheep", "🐔": "cluck", "🐓": "cluck", "🐦": "tweet", "🦆": "quack", "🦉": "hoot", "🦅": "kee", "🐧": "squawk", "🦜": "squawk",
    "🐻": "growl", "🐻‍❄️": "growl", "🦬": "growl", "🐊": "growl", "🦁": "roar", "🐯": "roar", "🐅": "roar", "🐲": "roar", "🐉": "roar", "🦖": "roar", "🦕": "roar",
    "🐭": "squeak", "🐀": "squeak", "🐁": "squeak", "🦇": "squeak", "🐿️": "squeak", "🦦": "squeak", "🦊": "yip", "🐸": "ribbit", "🐍": "hiss", "🐵": "ooh", "🐒": "ooh", "🦍": "ooh", "🐘": "trumpet", "🦣": "trumpet", "🐝": "buzz", "🦭": "arf", "🦙": "hum",
    "🐰": "boing", "🐇": "boing", "🦘": "boing", "🐼": "munch", "🦫": "splash", "🐳": "splash", "🐋": "splash", "🐬": "splash",
    "🚗": "honk", "🚕": "honk", "🚙": "honk", "🚌": "honk", "🚛": "horn", "🚚": "horn", "🚢": "horn", "🏎️": "vroom", "🏍️": "vroom", "🛵": "vroom", "🚤": "vroom", "🚜": "chug", "🚒": "siren", "🚓": "siren", "🚑": "siren", "🚂": "toot", "🚞": "toot", "🚅": "whoosh", "✈️": "whoosh", "🛩️": "whoosh", "🛫": "whoosh", "🚀": "blastoff",
    "🥁": "drum", "🔔": "bell", "🎸": "string", "🤖": "robot", "👶": "giggle", "🎆": "firework", "🌊": "splash", "🚪": "knock", "🔨": "knock", "⏰": "bell", "⛲": "splash", "🪄": "twinkle",
  };
  const bare = (pic) => String(pic).replace(/\uFE0F/g, ""), BARE = {}; // (written with or without its VS16)
  for (const pic of Object.keys(SAYS)) BARE[bare(pic)] = SAYS[pic];
  const says = (pic) => BARE[bare(pic)] || "";

  const api = { RATE, SOUNDS, SAYS, says, render };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.JoshSounds = api;
})(typeof window !== "undefined" ? window : globalThis);
