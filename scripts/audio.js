// Shared audio for Josh's Games. Voice is the PRIMARY instruction channel for a
// non-reader — but sound is OFF by default (iOS blocks autoplay; a quiet default
// is kinder) and every game is fully playable with sound off (icons + demo).
// Exposes window.JoshAudio.

(function (global) {
  const KEY = "josh-muted";
  let muted = true;
  try { muted = localStorage.getItem(KEY) !== "0"; } catch (e) { muted = true; }

  // HIS PHONE'S SILENT SWITCH. On an iPhone a page's sounds are "ambient": switched to
  // silent, as a grown-up's phone nearly always is, it plays none of them. The voice goes
  // another way (WebKit speaks on a session of its own), so on such a phone a game would
  // talk and never moo, ring or splash (found 2026-12 in WebKit's own source; no browser
  // here has such a switch). 🔊 on in the app is somebody asking for sound, so while it is
  // on they are asked for as playback, which that switch leaves alone; 🔇, and they are
  // the phone's own business again. (Safari 16.4 and later; nothing elsewhere.)
  function session(on) {
    try { const s = global.navigator && global.navigator.audioSession; if (s) s.type = on ? "playback" : "auto"; } catch (e) { /* ignore */ }
  }
  if (!muted) session(true); // it was left on
  function isMuted() { return muted; }
  function setMuted(m) {
    muted = !!m;
    session(!muted);
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) { /* ignore */ }
  }
  function toggle() {
    setMuted(!muted);
    if (!muted) say("Yay!"); // doubles as the iOS "unlock audio" gesture
    return muted;
  }
  // ---- Speech TURNS: only the child interrupts; the game never talks over itself ----
  // MEASURED 2026-09, and it was the biggest silence in the app: say() used to
  // CANCEL before every line, so any line followed by another in the same
  // synchronous turn never made a sound. Driving all 240 games with a
  // speechSynthesis stub that models cancel found 594 lines cancelled in the very
  // turn that spoke them, in 192 games — and they were the TEACHING lines: a
  // sorter's "It floats — it's light and traps air." died under the next round's
  // prompt in the same tap, as did "The opposite of happy is sad!", "3 and 3 is
  // 6!", "Five pennies make a nickel!" and every restatement handed to
  // roundWin({say}) before newRound(). A game's own round-advance TIMER then cut
  // another 49 lines short mid-sentence ("That's an island — land with water all
  // around!" was heard for one second of three). Every capture-the-strings test
  // stayed green, because a line that was PASSED to say() and a line that was
  // HEARD are different things.
  //   So a TURN is everything said in response to one event, and three rules hold:
  //  1. Lines said in the same turn are QUEUED in order — a reply is one message.
  //  2. Only a turn that starts from the child's INPUT (a tap, a key) interrupts
  //     whatever is still being said; a turn from the game's own timer waits its
  //     place behind it, so a round-advance can never cut its own restatement.
  //  3. The same words twice in one turn are said once — a prompt is spoken on
  //     start AND on show, and "Simon says: touch the hand!" / "Simon says,
  //     touch the hand!" is one sentence however it is punctuated.
  //  4. Nor does the GAME say a line again while that line is still waiting or being
  //     said. Every world greets him a moment after it opens, so a home come to
  //     twice quickly (🏠, a door, 🏠) asked twice: "Pick a page to color! Pick a
  //     page to color!". Once the voice has stopped (the router stops it), it may.
  //   No line ever silently REPLACES another. The obvious refinement — let a
  //   generic prompt give way to a more specific line said after it — was built
  //   and measured, and it dropped the QUESTION from 16 games whose "specific"
  //   line was only the target word ("What sound does it start with?" … "moon"
  //   became just "moon"). Which of two lines a game meant is a decision that
  //   belongs in the game, not in a heuristic here.
  let turn = null;          // the open turn: the lines it has already said
  const AGAIN_MS = 2000;    // how long ago a line can have been asked for and still be the same greeting
  const askedAt = new Map(); // line -> when it was last handed to the voice
  let fromInput = false;    // true while a user INPUT event is being dispatched
  let interrupted = false;  // …and whether that event has already interrupted once
  // The input flag is reset by a TASK, not a microtask: a real click runs a
  // microtask checkpoint after EVERY listener, so a microtask reset would expire
  // before the game's own handler ever ran. Its only failure mode (an overdue
  // timer running inside that window) degrades to the old always-interrupt.
  function markInput() {
    if (fromInput) return;
    fromInput = true; interrupted = false;
    setTimeout(() => { fromInput = false; interrupted = false; }, 0);
  }
  try {
    if (global.addEventListener) {
      for (const t of ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"]) {
        global.addEventListener(t, markInput, true);
      }
    }
  } catch (e) { /* ignore */ }
  const endOfTurn = (fn) => {
    if (typeof global.queueMicrotask === "function") global.queueMicrotask(fn);
    else Promise.resolve().then(fn);
  };
  // ONE owner of "these are the same words": case, punctuation and spacing do not
  // make a different sentence. Tests compare lines through this too.
  function lineKey(text) {
    return String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  // Speak a short phrase. Guarded so a missing/blocked speech API is harmless.
  // opts.lang switches the voice language (e.g. "zh-CN" for 华丽's games —
  // Mandarin at a calmer rate/pitch); omitted = American English, said so: left
  // to the device, a phone set to Chinese reads his questions in a Chinese voice.
  // The VOICE itself is never picked here: an iPhone gives each language its best.
  function say(text, opts) {
    if (muted || !text) return;
    try {
      if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) return;
      if (!turn) {
        const open = new Set();
        turn = open;
        endOfTurn(() => { if (turn === open) turn = null; });
        // The CHILD acted: old speech gives way — once per input event, so two
        // listeners answering the same tap (each its own turn) never cut each other.
        if (fromInput && !interrupted) { interrupted = true; global.speechSynthesis.cancel(); }
      }
      const key = lineKey(text);
      if (turn.has(key)) return;
      turn.add(key);
      const at = Date.now(), v = global.speechSynthesis;
      if (!fromInput && at - (askedAt.get(key) || 0) < AGAIN_MS && (v.speaking || v.pending)) return;
      if (askedAt.size > 60) askedAt.clear();
      askedAt.set(key, at);
      const u = new global.SpeechSynthesisUtterance(String(text));
      const zh = !!(opts && opts.lang && String(opts.lang).indexOf("zh") === 0);
      u.lang = (opts && opts.lang) || "en-US";
      u.rate = zh ? 0.85 : 0.95;
      u.pitch = zh ? 1.0 : 1.15;
      global.speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  // ---- WebAudio instrument tones (the ONE correct, iOS-safe implementation) ----
  // Every game that makes musical/effect sound MUST call JoshAudio.tone() rather
  // than construct its own AudioContext (a guardrail test enforces this). This is
  // where the hard-won iOS fix lives so it can never regress per-game: on iOS the
  // context starts SUSPENDED and resume() is async, so we resume FIRST and only
  // schedule the note in the resolved callback, a hair in the future so it's never
  // played in the past (which is silent on iPhone/iPad).
  // SOUND OFF MEANS OFF, and this is the one place that says so: a note, a puff of
  // noise and a sound are silent while the 🔇 is on. The one exception is an
  // INSTRUMENT he plays himself (the Music Pad's bells, his drums, the 古筝), which
  // says so with `always`. Each caller used to ask for itself, and four forgot: every
  // note in New Worlds, the sticker's tune, the gold cup's and the book's all played
  // with the sound switched off (2026-12).
  const hushed = (opts) => { asks += 1; return muted && !(opts && opts.always); };
  let asks = 0; // how many sounds have been asked for, heard or not: "did that tap make one?"
  const asked = () => asks;
  let actx = null;
  function audioCtx() {
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    if (!actx) { try { actx = new AC(); } catch (e) { return null; } }
    return actx;
  }
  // EVERY sound starts through here: now, if the speaker is ours, and as soon as it is if it
  // is not. It is not when the app has just opened ("suspended"), and after a phone call, Siri
  // or another app took it ("interrupted", a word only Safari uses: it was not asked about, so
  // after a call every sound was sent to a speaker that was switched off). Two more things
  // can go wrong there, and both sound like a broken game:
  //  - the phone may be slow to give it back, and everything asked for meanwhile would play
  //    at once when it does. A late note is worse than no note: over a second old, it is dropped.
  //  - it may say it is running while its clock stands still. Then nothing is heard until it
  //    has been stopped and started again (tried at most once in four seconds).
  const LATE = 1000;
  let beat = null, mended = 0;
  function ready(c, fn) {
    const now = Date.now(), t = c.currentTime;
    const again = (p) => p.then(() => { beat = null; if (Date.now() - now < LATE) fn(); }).catch(() => {});
    if (c.state && c.state !== "running" && c.resume) { beat = null; again(c.resume()); return; }
    if (beat && now - beat.at > 400 && t === beat.t && c.suspend && c.resume && now - mended > 4000) { mended = now; again(c.suspend().then(() => c.resume())); return; }
    if (!beat || t !== beat.t) beat = { at: now, t };
    fn();
  }
  // back from another app or a call: ask for the speaker at once, so his first tap is heard on time
  const wakeUp = () => { try { if (!global.document.hidden && !muted && actx && actx.state !== "running" && actx.resume) actx.resume().catch(() => {}); } catch (e) { /* ignore */ } };
  if (global.document && global.document.addEventListener) global.document.addEventListener("visibilitychange", wakeUp);

  // THE MASTER BUS. Every voice in every world goes through it, and it
  // exists because the old code connected each oscillator straight to
  // `destination`: with no headroom and no limiter, simultaneous cues simply
  // SUM. That is not hypothetical — a mortar splash kills a whole group at
  // once, so `die` (one tone per kill, unthrottled) can fire ten voices in a
  // tick on top of `splash` and `shoot`, and on a phone speaker that clips into
  // a crackle. A compressor with a low threshold is a soft limiter: quiet
  // things are untouched, a pile-up is squashed instead of distorting.
  //   `createDynamicsCompressor` is ancient (Safari 6), but it is feature
  // checked anyway and degrades to a plain gain — the canvas-floor lesson
  // applied to audio: never assume, and never let a missing node mute the game.
  let bus = null;
  function master(c) {
    if (bus) return bus;
    try {
      const g = c.createGain();
      g.gain.value = 0.9;
      if (c.createDynamicsCompressor) {
        const k = c.createDynamicsCompressor();
        // A limiter, not a pumping compressor: high ratio, fast attack so a
        // burst is caught, slow-ish release so it does not breathe.
        if (k.threshold) k.threshold.value = -14;
        if (k.knee) k.knee.value = 6;
        if (k.ratio) k.ratio.value = 12;
        if (k.attack) k.attack.value = 0.003;
        if (k.release) k.release.value = 0.18;
        g.connect(k); k.connect(c.destination);
      } else {
        g.connect(c.destination);
      }
      bus = g;
    } catch (e) { bus = null; }
    return bus;
  }

  // A VOICE CAP. `die` fires once per kill with no throttle, so a wave that
  // ends in a splash can ask for dozens of oscillators inside one frame. Past a
  // handful they stop being distinguishable and become noise, so extra voices
  // are DROPPED rather than queued — a late note is worse than no note.
  const MAX_VOICES = 12;
  let voices = 0;

  function playFreq(c, freq, opts) {
    opts = opts || {};
    const out = master(c) || c.destination;
    if (voices >= MAX_VOICES) return;
    const dur = opts.duration || 0.6;
    const peak = opts.gain || 0.3;
    const t = c.currentTime + 0.02; // small look-ahead: never schedule in the past
    const g = c.createGain();

    // A TONE WITH A BODY, not a bare waveform. Every sound in the app used to
    // be one raw oscillator into the speaker, which is why it read as a beeper
    // rather than a toybox: no harmonic, no filter, nothing to give it size.
    // Two cheap additions fix that and both are bounded by the voice cap — a
    // second oscillator a fifth up at low level (a partial, so notes have
    // sparkle) and a gentle lowpass that takes the fizz off `square`.
    // `opts.plain` opts a cue out when it wants the dry click.
    const rich = !opts.plain;
    if (rich && c.createBiquadFilter) {
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      // track the note so a high tick stays bright and a low thump stays round
      f.frequency.value = Math.max(700, Math.min(12000, freq * 4.5));
      f.Q.value = 0.7;
      g.connect(f); f.connect(out);
    } else {
      g.connect(out);
    }

    const o = c.createOscillator();
    o.type = opts.type || "triangle";
    o.frequency.value = freq;
    // `to`: the note slides there by its end (a slide whistle, a falling thud)
    const slide = (osc, f) => { if (f > 0 && osc.frequency.exponentialRampToValueAtTime) { osc.frequency.setValueAtTime(osc.frequency.value, t); osc.frequency.exponentialRampToValueAtTime(f, t + dur); } };
    slide(o, opts.to);
    o.connect(g);

    let o2 = null;
    if (rich && dur >= 0.05) {
      o2 = c.createOscillator();
      o2.type = "sine";
      o2.frequency.value = freq * 2.005;   // an octave, barely detuned so it shimmers
      slide(o2, opts.to ? opts.to * 2.005 : 0);
      const g2 = c.createGain();
      g2.gain.value = 0.16;
      o2.connect(g2); g2.connect(g);
    }

    // A REAL ENVELOPE. The old one used a fixed 20ms attack for every cue, so a
    // 30ms "tick" spent two thirds of its life attacking and had no snap at
    // all; and it ramped to 0.0008 and then stopped the oscillator outright,
    // which clicks. Attack now scales with the note, and the tail ramps
    // linearly to true silence before the oscillator is stopped.
    const atk = Math.max(0.004, Math.min(0.02, dur * 0.25));
    const end = t + dur;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + atk);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.02), end);
    g.gain.linearRampToValueAtTime(0, end + 0.03);   // click-free tail

    // The cap is only safe if a voice is ALWAYS released — a counter that can
    // leak would make the game go permanently silent, which is far worse than
    // the pile-up it prevents. So `done` is idempotent and fired by whichever
    // of the two paths arrives first: `onended`, or a timer for the case where
    // a backgrounded tab never delivers it.
    voices++;
    let freed = false;
    const done = () => { if (freed) return; freed = true; voices = Math.max(0, voices - 1); };
    o.onended = done;
    setTimeout(done, (dur + 0.5) * 1000);
    o.start(t); o.stop(end + 0.04);
    if (o2) { o2.start(t); o2.stop(end + 0.04); }
  }
  function tone(freq, opts) {
    if (hushed(opts)) return;
    try {
      const c = audioCtx();
      if (!c) return;
      ready(c, () => playFreq(c, freq, opts));
    } catch (e) { /* ignore */ }
  }
  // A puff of NOISE — a chomp, a scrub, a BANG — through the same bus and the
  // same voice cap as every note. from/to: how bright it starts and ends (Hz).
  let hiss = null;
  function noise(opts) {
    opts = opts || {};
    if (hushed(opts)) return;
    try {
      const c = audioCtx();
      if (!c || !c.createBuffer || !c.createBufferSource || !c.createBiquadFilter) return;
      const play = () => {
        if (voices >= MAX_VOICES) return;
        if (!hiss) {
          hiss = c.createBuffer(1, Math.floor(c.sampleRate * 1.5), c.sampleRate);
          const d = hiss.getChannelData(0);
          let s = 0x2545f491;
          for (let i = 0; i < d.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = s / 2147483648; }
        }
        const dur = Math.min(2.5, opts.duration || 0.2), peak = opts.gain || 0.2, t = c.currentTime + 0.02;
        const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        n.buffer = hiss; n.loop = true;
        f.type = opts.band ? "bandpass" : "lowpass";
        f.frequency.setValueAtTime(opts.from || 1200, t);
        f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.to || opts.from || 1200), t + dur);
        f.Q.value = opts.band ? 1.4 : 0.6;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.02, dur * 0.2));
        g.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.02), t + dur);
        g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
        n.connect(f); f.connect(g); g.connect(master(c) || c.destination);
        voices++;
        let freed = false;
        const done = () => { if (freed) return; freed = true; voices = Math.max(0, voices - 1); };
        n.onended = done;
        setTimeout(done, (dur + 0.5) * 1000);
        n.start(t); n.stop(t + dur + 0.05);
      };
      ready(c, play);
    } catch (e) { /* ignore */ }
  }
  // ---- What a THING sounds like (scripts/sounds.js): a drum, a bell, a splash ----
  // Worked out once, the first time it is asked for, and kept; `freq` is the note, for
  // one that has a note (the same sound, faster or slower). Through the same bus and the
  // same voice cap as a tone, and one voice each however rich it is. Where a browser has
  // no buffers it is a plain note, never silence.
  const made = {};
  function play(name, opts) {
    opts = opts || {};
    if (hushed(opts)) return;
    try {
      const lib = global.JoshSounds, one = lib && lib.SOUNDS[name];
      const c = audioCtx();
      if (!c) return;
      if (!one || !c.createBuffer || !c.createBufferSource) { tone(opts.freq || (one && one.freq) || 440, { duration: 0.18, gain: 0.2, always: opts.always }); return; }
      const go = () => {
        if (voices >= MAX_VOICES) return;
        if (!made[name]) {
          const wave = lib.render(name);
          made[name] = c.createBuffer(1, wave.length, lib.RATE);
          made[name].getChannelData(0).set(wave);
        }
        const n = c.createBufferSource(), g = c.createGain(), rate = opts.freq && one.freq ? opts.freq / one.freq : opts.rate || 1, t = c.currentTime + 0.01;
        n.buffer = made[name];
        n.playbackRate.value = rate;
        g.gain.value = 0.6 * (opts.gain === undefined ? 1 : opts.gain);
        n.connect(g); g.connect(master(c) || c.destination);
        voices++;
        let freed = false;
        const done = () => { if (freed) return; freed = true; voices = Math.max(0, voices - 1); };
        n.onended = done;
        setTimeout(done, (one.sec / rate + 0.5) * 1000);
        n.start(t);
      };
      ready(c, go);
    } catch (e) { /* ignore */ }
  }
  // An animal (or a car, a drum) answers in its own voice (sounds.js SAYS), and whoever asked
  // is told how long to wait before the words about it: the moo first, then "The cow…".
  // `young`: a baby is the same voice, higher and quicker. 0 when there is nothing to wait
  // for (a turtle, or the sound is off), so nobody is ever kept waiting in silence.
  function says(pic, opts) {
    const lib = global.JoshSounds, name = lib && lib.says ? lib.says(pic) : "";
    if (!name) return 0;
    const rate = opts && opts.young && name !== "cheep" ? 1.45 : 1, always = !!(opts && opts.always);
    global.JoshAudio.play(name, { rate, always, gain: opts && opts.gain });
    return muted && !always ? 0 : Math.round(Math.max(420, Math.min(1000, 850 * lib.SOUNDS[name].sec / rate)));
  }
  // Warm the audio context on the first user gesture so the first note isn't the
  // one that "spends" the resume. Best-effort, safe to call repeatedly.
  function unlock() {
    try { const c = audioCtx(); if (c && c.state && c.state !== "running" && c.resume) c.resume().catch(() => {}); } catch (e) { /* ignore */ }
  }

  // ---- Celebration cues: the game's SOUND feedback (win / correct / oops) ----
  // Wired once into the framework so every game inherits them. Unlike a music
  // instrument, these are gentle feedback the parent can silence: they respect
  // the mute (sound is OFF by default), and route through the iOS-safe tone().
  function cue(seq) {
    if (muted) return; // celebration sound respects the mute (sound is OFF by default)
    unlock();          // warm the context on this gesture so the first note isn't lost
    for (const n of seq) {
      if (!n.delay) play(n.name, n.opts);
      else setTimeout(() => play(n.name, n.opts), n.delay);
    }
  }
  // "You did it!": four xylophone notes going up (C E G C), the last with a sparkle.
  function winCue() { cue([{ name: "chime", opts: { freq: 523.25 } }, { name: "chime", opts: { freq: 659.25 }, delay: 120 }, { name: "chime", opts: { freq: 783.99 }, delay: 240 }, { name: "chime", opts: { freq: 1046.5 }, delay: 380 }, { name: "twinkle", opts: { gain: 0.6 }, delay: 400 }]); }
  // A single bright note for a correct round (the small worlds climb a scale: `freq`).
  function goodCue(freq) { cue([{ name: "chime", opts: { gain: 0.8, freq: freq > 0 ? freq : undefined } }]); }
  // A soft, low knock of wood: "hmm, try another" (never a harsh buzzer).
  function bumpCue() { cue([{ name: "boop", opts: { gain: 0.8 } }]); }

  global.JoshAudio = { isMuted, setMuted, toggle, say, lineKey, tone, noise, play, says, asked, session, unlock, winCue, goodCue, bumpCue, KEY };
})(typeof window !== "undefined" ? window : globalThis);
