// The shared game framework for Josh's Games. Every game registers a small
// definition and gets, for free: a consistent screen (Home button, spoken
// prompt + "hear it again" 👂, an icon instruction strip, a big Again button),
// celebration + gentle try-again, friend/hero rotation, and — importantly — a
// uniform TEST CONTRACT so headless Playwright can play every game the same way:
//
//   • The element(s) that are a correct next tap carry  data-correct="1".
//     A game keeps that attribute on whatever is correct RIGHT NOW and removes
//     it once consumed, so "tap the first [data-correct]" is always valid.
//   • When a game is finished it sets  screen.dataset.won = "1"  (api.win()).
//   • Pure toys (no win state) mark their main control [data-toy] and bump
//     screen.dataset.plays on each interaction (api.tickPlay()).
//
// Exposes window.JoshFramework and populates window.JoshGames (the registry).

(function (global) {
  const C = global.JoshContent || {};
  const L = global.JoshLogic || {};
  const FX = global.JoshEffects || { confetti() {}, stars() {} };
  const A = global.JoshAudio || { say() {}, isMuted: () => true };

  global.JoshGames = global.JoshGames || [];
  function register(def) { global.JoshGames.push(def); }

  const randItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => (L.shuffle ? L.shuffle(arr) : arr.slice());
  const randInt = (a, b) => (L.randInt ? L.randInt(a, b) : a + Math.floor(Math.random() * (b - a + 1)));
  const pickIndex = (n, cur) => (L.pickIndex ? L.pickIndex(n, cur) : Math.floor(Math.random() * n));

  // Rotating friend so each game/round feels personal, never repetitive.
  let friendCursor = Math.floor(Math.random() * ((C.FRIENDS || [{}]).length || 1));
  function nextFriend() {
    const friends = C.FRIENDS || [{ name: "Josh", emoji: "🧒" }];
    friendCursor = (friendCursor + 1) % friends.length;
    return friends[friendCursor];
  }

  // Tiny DOM helper: el("button", {class:"x", onclick, dataset:{k:v}}, [kids]).
  function el(tag, props, kids) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null) continue;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "html") node.innerHTML = v;
        else if (k === "dataset") for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
        else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
        else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
        else if (k === "aria") for (const [ak, av] of Object.entries(v)) node.setAttribute("aria-" + ak, av);
        else node.setAttribute(k, v);
      }
    }
    for (const kid of [].concat(kids || [])) {
      if (kid == null) continue;
      node.appendChild(typeof kid === "string" ? document.createTextNode(kid) : kid);
    }
    return node;
  }

  // Build a game's screen and wire the shared chrome + api. Returns the screen
  // element with helpers attached (__start to (re)render, __onShow for the
  // router to auto-speak the prompt when the screen becomes visible).
  function buildGameScreen(def) {
    // A def may opt into another language (def.lang = "zh" for 华丽's games):
    // spoken lines switch to Mandarin via the shared voice, and the framework's
    // own praise/try-again/Again strings come from HualiContent instead.
    const zh = def.lang === "zh";
    const HL = global.HualiContent || {};
    const sayOpts = zh ? { lang: "zh-CN" } : undefined;
    const screen = el("section", {
      class: "screen game" + (zh ? " game--hl" : ""), id: "screen-" + def.id, dataset: { id: def.id }, hidden: "",
    });

    const homeBtn = el("button", {
      class: "btn-round game__home", type: "button", text: "🏠",
      aria: { label: "Back" },
      // Return to this game's category screen (set by the launcher) if known;
      // otherwise Josh's home (#home — "" is the front door, not his launcher).
      onclick: () => { location.hash = def.homeHash || (def.cat ? "#cat-" + def.cat : "#home"); },
    });
    const hearBtn = el("button", {
      class: "btn-round game__hear", type: "button", text: "👂",
      aria: { label: "Hear it again" }, onclick: () => speak(),
    });
    // "(2 players)" is for the grown-up choosing on the shelf; in the game it only made
    // the name five lines tall, and whose turn it is says it better.
    const titleEl = el("h2", { class: "game__title", text: def.title.replace(/ \(2 players\)$/, "") });
    const bar = el("div", { class: "game__bar" }, [homeBtn, titleEl, hearBtn]);

    const iconsEl = el("span", { class: "game__icons", aria: { hidden: "true" } });
    const promptText = el("span", { class: "game__promptText" });
    const prompt = el("div", { class: "game__prompt" }, [iconsEl, promptText]);

    const stage = el("div", { class: "game__stage", dataset: { stage: "1" } });

    const againBtn = el("button", {
      class: "btn-big game__again", type: "button", hidden: "",
      onclick: () => start(),
    }, [zh ? (HL.AGAIN_LABEL || "再来 🔁") : "Again 🔁"]);
    if (global.JoshToys && global.JoshToys.things) global.JoshToys.things(againBtn, true);
    const foot = el("div", { class: "game__foot" }, [againBtn]);

    screen.append(bar, prompt, stage, foot);

    // THE HAMMER'S ECHO. MEASURED 2026-09 by driving all 240 games with a second
    // tap ~150ms after each correct one, landing wherever the finger still was:
    // 173 games answered a round the child had not seen yet (a "Try again" on a
    // question nobody had asked him, or a free round he never looked at),
    // re-answered the round he had just won, or said "try again" to a correct
    // answer. A four-year-old taps twice for every tap he means — and a
    // 70-year-old raised on a mouse double-clicks — and the framework is the ONE
    // place that knows a round just ended, so the echo is caught here, for every
    // game at once. Four rules, each bounded in time, each for a FINGER only —
    // `isTrusted` (a synthetic click is code: a demo, a test harness) and a
    // non-zero `detail` (a keyboard activation is deliberate; nobody hammers
    // Enter by accident). Word Cards carries its own guard, and site.test.js
    // holds the two to one definition — and never on a toy ([data-toy], whose
    // play IS rapid tapping):
    //   1. a round was just WON → the board is deaf for ECHO_MS, and each
    //      swallowed tap re-arms it, so a hammer streak ends when the hand pauses;
    //   2. the answer that won the round STAYS won → a tap on the very thing
    //      that won it is ignored until the next round's prompt is set, at most
    //      FINISHED_MS (a game that shows the answer for a beat before it
    //      rebuilds cannot be answered twice). Only that answer: a control the
    //      win REVEALS (a "Next ▶") is the next thing to press, not the old
    //      round — the first cut closed the whole stage and made Number
    //      Builder's Next deaf for 1.5s;
    //      And only until he plays ON: an answered tap on anything else means the
    //      next round is under way, whether or not the game set a new prompt.
    //      Grow a Flower takes water, sun, water, sun on two buttons and never
    //      sets one, so a quick child's second sun, inside 1.5s of the first,
    //      did nothing at all;
    //   3. an echo cannot land on something NEW → nobody can aim at a thing
    //      that was not ON SCREEN when the first tap began. On screen, not merely
    //      in the DOM: "I Did It!"'s last sticker REVEALS a hidden "I did it!"
    //      under the finger with no roundWin, and a DOM-presence snapshot let
    //      the echo press it and finish the certificate unseen;
    //   4. an echo of the SAME thing is not a second answer → it is swallowed,
    //      unless that thing is still the correct next tap (a pump, a coin, a
    //      red-red drum pattern), which the game flags with [data-correct].
    // A swallowed tap does nothing at all: no bump, no "try again", no cue — and
    // it does not interrupt the new round's question, because nothing is said.
    const ECHO_MS = 350, FINISHED_MS = 1500;
    const clock = () => (global.performance && global.performance.now ? global.performance.now() : Date.now());
    const tapKey = (t) => (t.closest && t.closest("button, [role=button], a, [data-correct], [data-toy]")) || t;
    let echoUntil = 0, finished = null, finishedUntil = 0, lastTap = null;

    // THE ANSWERED ROUND IS OVER. MEASURED 2026-09 over all 240 games: 39 places
    // answer a round and then build the next one behind a timer (a beat to show
    // the answer — the reveal, the filled frame, the "yes, it's a duck!") — and
    // through that beat the answered board stayed LIVE. So a child who got it
    // right and tapped again a moment later (past the 350ms echo window: a
    // deliberate second tap, not an echo) heard "Try again" for a round he had
    // just WON, and lost his invisible ramp streak with it; the answer that won
    // stayed flagged [data-correct] for the harness; and pressing 🏠 inside the
    // beat either ran the next round on a HIDDEN screen (a raw setTimeout) or
    // stranded him on the answered board when he came back (an api.later, which
    // navigation cancels and nothing ever re-ran). So a round's end has ONE
    // owner: api.nextRound(fn, ms). It CLOSES the board — nothing on it answers
    // any more, not a wrong chip, not the winner, and no flag stays up — runs
    // fn after the beat, and survives navigation: the beat pauses while the
    // screen is hidden and fn runs the moment the child comes back. A win after
    // a beat is api.win({ after: ms }): RECORDED at the tap (he earned it, even
    // if he never comes back to see the party), celebrated after the beat.
    // A won game closes the same way, so a tap on the finished board is never
    // "try again" either — only a toy ([data-toy]) keeps playing, because a toy
    // earns its sticker and then keeps going.
    //
    // HE SEES WHAT HE GOT RIGHT. In 2026-12 about 130 games still built the next
    // question in the same tap as the right answer, so the board changed under
    // his finger and nothing ever showed him which card had been right (and the
    // last letter of a word he spelled was never drawn at all). They all end a
    // round here now, and while the board is closed the answer he tapped wears a
    // green ring (`is-right`, main.css).
    let closedBoard = null, talking = 0, pending = null, pendingTimer = 0, winDue = false, recorded = false, firstWin = false, answered = null;
    function closeBoard() {
      closedBoard = new WeakSet();
      for (const n of stage.querySelectorAll("*")) closedBoard.add(n);
      for (const n of stage.querySelectorAll("[data-correct]")) n.removeAttribute("data-correct");
      if (answered) answered.classList.add("is-right");
      screen.dataset.closed = "1";
    }
    function isClosed(t) {
      if (!closedBoard || t.closest("[data-toy]")) return false;
      for (let n = t; n && n !== stage; n = n.parentElement) if (closedBoard.has(n)) return true;
      return false;
    }
    function reopen() {
      closedBoard = null; pending = null; winDue = false;
      clearTimeout(pendingTimer); pendingTimer = 0;
      if (answered) answered.classList.remove("is-right"); // a game may keep the same buttons for its next round
      delete screen.dataset.closed;
    }
    function runPending() {
      const fn = pending;
      reopen(); // the new round is built on an OPEN board
      if (fn) { try { fn(); } catch (e) { console.error("Josh: game '" + def.id + "' failed:", e); } }
      fitBuddy();
    }
    function schedulePending(ms) {
      clearTimeout(pendingTimer);
      // a hidden screen keeps the round's end for when the child comes back
      // (`pace` is 1. Only a test that plays all 260 games to the end turns it
      // down, so the walk does not spend its time looking at answers.)
      // (…and never before an animal has been heard, and the words about it said)
      pendingTimer = live() ? setTimeout(runPending, Math.max(ms * global.JoshFramework.pace, talking - clock() + 20)) : 0;
    }
    function record() {
      if (recorded) return;
      recorded = true; firstWin = false;
      // Record the win in ONE place (JoshProgress) so the ⭐ badge, the Sticker
      // Book, and the launcher all read the same source of truth. Fallback keeps
      // it working if the progress module ever fails to load.
      if (global.JoshProgress) { firstWin = global.JoshProgress.markWon(def.id) === true; return; }
      try { localStorage.setItem("josh-won-" + def.id, "1"); } catch (e) { /* ignore */ }
      try { window.dispatchEvent(new CustomEvent("josh-won", { detail: { id: def.id } })); } catch (e) { /* ignore */ }
    }
    function roundOver() {
      const at = clock();
      echoUntil = at + ECHO_MS;
      // the tap that won it — unless the win came from a timer long after any tap
      finished = lastTap && at - lastTap.at < FINISHED_MS ? lastTap.key : null;
      finishedUntil = at + FINISHED_MS;
    }
    screen.addEventListener("click", (e) => {
      const t = e.target, at = clock();
      if (!t || !t.closest) return;
      const key = tapKey(t);
      const finger = e.isTrusted && e.detail !== 0;
      // A closed board answers NOTHING, whoever taps it — a finger, a keyboard,
      // a harness (see "THE ANSWERED ROUND IS OVER" above).
      let deaf = isClosed(t);
      if (!deaf && finger && (stage.contains(t) || foot.contains(t)) && !t.closest("[data-toy]")) {
        const echo = !!lastTap && at - lastTap.at < ECHO_MS;
        deaf = at < echoUntil                                                // rule 1
          || (!!finished && at < finishedUntil && key === finished)         // rule 2
          || (echo && !lastTap.known.has(key))                              // rule 3
          || (echo && key === lastTap.key && !t.closest("[data-correct]")); // rule 4
      }
      if (deaf) {
        e.stopImmediatePropagation();
        e.preventDefault();
        if (finger) {
          if (at < echoUntil) echoUntil = at + ECHO_MS;
          if (lastTap) lastTap.at = at; // the streak goes on; what it echoes does not change
        }
        return;
      }
      answered = stage.contains(t) ? t.closest("[data-correct]") : null; // read before the game's own handler moves the flag on
      rightTap = answered || (stage.contains(t) && t.closest("[data-toy]")) ? heard : -1; askedAt = asks;
      if (key !== finished) finished = null; // he has played on (rule 2)
      const r = key.getBoundingClientRect(); // (where it was: the game may take it away)
      lastTap = { key, at, known: onScreen(), x: finger ? e.clientX : r.left + r.width / 2, y: finger ? e.clientY : r.top + r.height / 2 };
    }, true);
    // EVERY RIGHT TAP IS HEARD. Playing all 260 games with the sound on found 348 of 2,362
    // right taps that made none (2026-12): a hero found, a dot joined, a cup picked up. Where
    // a game has a sound for it, that is what he hears; where it has none he hears a soft
    // xylophone note, and the next one is a note higher, so finding all six is a little tune
    // that the round's own "yes!" finishes. A finger that writes says so with "josh-step".
    let heard = 0, rightTap = -1, steps = 0, asks = 0, askedAt = 0;
    const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    const note = (k) => NOTES[k < NOTES.length ? k : NOTES.length - 1 - (k - NOTES.length + 1) % 2];
    const step = () => { cue(() => A.play && A.play("chime", { freq: note(steps), gain: 0.42 })); steps += 1; };
    screen.addEventListener("click", () => { // (on its way up: the game has answered)
      const was = rightTap; rightTap = -1;
      if (was < 0) return;
      if (was === heard) step(); else steps += 1;
      if (asks !== askedAt) steps = 0; // (the tap that brought the next question is no step of ITS tune)
    });
    stage.addEventListener("josh-step", step);
    // what the child could SEE when he tapped (rule 3): an element with no box
    // (hidden, or inside something hidden) is as new as one built afterwards
    function onScreen() {
      const seen = new WeakSet();
      for (const el of screen.querySelectorAll("*")) if (el.getClientRects().length) seen.add(el);
      return seen;
    }

    let currentPrompt = "";
    // AUDIT: route() only HIDES screens, so a navigated-away game's timers kept
    // speaking over the new screen (isConnected guards never fire — the DOM
    // stays attached). Gate ALL framework speech/cues on the screen being
    // visible, and give games api.later() — timers that die on hide/restart.
    //
    // ONE predicate for "this game is the screen the player is actually looking
    // at". It used to live only inside sayLive and be re-typed inline at the
    // three audio cues — and the two lines that were NEVER given it (FX.confetti
    // and FX.stars, sitting BETWEEN two that were) is how a celebration ended up
    // raining over the launcher: four games defer their win behind a raw timer,
    // so tapping the last answer and pressing 🏠 inside the delay threw the party
    // on the home screen. A deferred effect needs one predicate and one owner,
    // or the guarded and unguarded paths drift apart.
    const live = () => !screen.hidden;
    // a line may name its own voice (`{ lang: "zh-CN" }` for a Chinese word in an English game)
    const sayLive = (t, o) => { if (live()) A.say(t, o || sayOpts); };
    // Every visual/audio celebration goes through here, so a game that defers its
    // own round-advance behind a timer cannot land the party on another screen.
    const cue = (fn) => { try { if (live()) fn(); } catch (e) { /* ignore */ } };
    function speak() { sayLive(currentPrompt); }
    const timers = new Set();
    function clearTimers() { for (const id of timers) clearTimeout(id); timers.clear(); talking = 0; }

    // A#2: an optional reactive buddy. A game opts in with api.mascot() (idempotent
    // — reuses the same character across rounds) and the shared win/roundWin/
    // tryAgain hooks make it cheer or wiggle, so ~flat quiz games gain a friend
    // that reacts to the child's taps. Non-mascot games are unaffected.
    let mascotEl = null;
    function reactMascot(kind) {
      if (!mascotEl) return;
      mascotEl.classList.remove("mascot--cheer", "mascot--wiggle");
      void mascotEl.offsetWidth; // restart the animation
      mascotEl.classList.add(kind === "wiggle" ? "mascot--wiggle" : "mascot--cheer");
    }

    // HE NEVER TAKES THE BOARD'S ROOM: where he would make the page taller than the screen
    // (a round with more on it, a short phone, a wider font) he steps aside, and is back
    // for the next round that has room. Asked the moment a round is dealt and after every
    // tap and timer that can change the board (asked only at the next frame, real Safari
    // was caught with the page 100px too tall in between), and by the board itself
    // whenever it grows for any other reason.
    function fitBuddy() {
      if (!mascotEl || !mascotEl.isConnected || screen.hidden) return;
      const d = document.documentElement, over = () => d.scrollHeight - d.clientHeight;
      mascotEl.classList.remove("is-aside");
      const was = over();
      if (was <= 0) return;
      mascotEl.classList.add("is-aside");
      if (over() >= was) mascotEl.classList.remove("is-aside"); // it is not him that is in the way
    }
    if (global.ResizeObserver) { try { new ResizeObserver(fitBuddy).observe(stage); } catch (e) { /* asked at each question anyway */ } }
    stage.addEventListener("click", fitBuddy); // (on its way up, so the game has already answered the tap)

    // Wave-3 adaptivity: a "clean first-try streak" — rounds won with NO miss
    // since the last win. A game can read api.shouldRamp() to gently raise
    // difficulty once Josh is clearly mastering it, and it drops back the moment
    // he stumbles — always invisible (no number, no "level up", never a fail).
    // A right answer: one bright note, higher than the steps that led to it.
    function yes() {
      heard += 1;
      const f = steps ? note(Math.min(steps, 5)) : undefined;
      cue(() => A.goodCue && A.goodCue(f));
    }

    const asked = new Set(); // the questions api.fresh has drawn in this game
    let firstTryStreak = 0, missedSinceWin = false;

    const api = {
      C, stage, el, shuffle, randItem, randInt, pickIndex,
      friend: nextFriend, hero: () => randItem(C.HEROES || [{ emoji: "⭐", name: "Star" }]),
      clear() { stage.innerHTML = ""; },
      // Set the prompt + the big icon instruction strip (pictures carry it).
      // `spoken` is what the voice says for it — at round start and on 👂 — when
      // that differs from the caption: the SPECIFIC question ("What is the
      // opposite of big?") under a short caption ("What's the opposite?"), or the
      // question plus the word it is about ("What sound does it start with?
      // moon"). It used to be a separate say() right after speak(), which 👂 could
      // never repeat, and once every line in a turn became audible it meant the
      // question twice in two wordings.
      setPrompt(text, icons, spoken) {
        finished = null; // a new round has begun, so the finished one is gone (echo rule 2)
        steps = 0; asks += 1; // …and its little tune starts low again
        if (mascotEl) mascotEl.classList.remove("mascot--cheer", "mascot--wiggle"); // his arms come down for the next question
        currentPrompt = spoken || text || "";
        promptText.textContent = text || "";
        iconsEl.textContent = (icons || []).join(" ");
      },
      say: (t, o) => sayLive(t, o),
      // A FRESH question: never the one he just answered. `make()` builds a
      // round; `key(round)` names its question. A right answer followed by the
      // SAME question (the same word, the same animal, the same pup) looks
      // like the tap did nothing — measured on 20 games, which each drew their
      // next question with no memory of the last. Draws again (a few times)
      // until the key differs; the last key lives on the screen, so it holds
      // across Again too. And it draws for one he has not had in this game at all
      // while there is one to find: with only the last excluded, a game asked
      // cat, dog, cat, dog. The keys are logged on the screen for the tests.
      fresh(make, key) {
        const isLast = (r) => screen.__lastFresh !== undefined && key(r) === screen.__lastFresh;
        let r = make(), spare = null;
        for (let k = 0; k < 24 && (isLast(r) || asked.has(key(r))); k++) { if (!spare && !isLast(r)) spare = r; r = make(); }
        if (isLast(r) || asked.has(key(r))) { asked.clear(); if (spare) r = spare; } // he has had them all: round again
        asked.add(key(r));
        screen.__lastFresh = key(r);
        (screen.__freshLog = screen.__freshLog || []).push(screen.__lastFresh);
        return r;
      },
      // A TONE with the same rule as a spoken line: only while this game is the
      // screen on show. A game's timer that plays a note (a drum demo, a tune
      // played back, a robot's blend) must go through here, or it keeps sounding
      // after he has left — the framework hides a screen, it never stops a
      // game's own setTimeout. A guardrail scans for a timer that does not.
      tone: (freq, opts) => { heard += 1; cue(() => { if (A.tone) A.tone(freq, opts); }); },
      // What a thing SOUNDS like (scripts/sounds.js). `fx` is what things in a game do (a
      // pop, a splash, rocks), silent with the sound off like everything else. `play` is an
      // INSTRUMENT he taps himself (a drum, a bell): that plays even then, as it always has.
      fx: (name, opts) => { heard += 1; cue(() => { if (A.play) A.play(name, opts); }); },
      play: (name, opts) => { heard += 1; cue(() => { if (A.play) A.play(name, Object.assign({}, opts, { always: true })); }); },
      // IT ANSWERS: what an animal (or a car, a drum) really says, by its picture
      // (scripts/sounds.js SAYS), and then the words about it (a line, or what to do then).
      // The round's end and the party wait for both. One that says nothing, and any of
      // them with the sound off: the words at once.
      says(pic, words, opts) {
        const then = () => { if (typeof words === "function") words(); else if (words) sayLive(words); };
        let wait = 0;
        cue(() => { wait = A.says ? A.says(pic, opts) * global.JoshFramework.pace : 0; });
        if (!wait) { then(); return; }
        heard += 1;
        talking = clock() + wait;
        api.later(then, wait);
      },
      speak,
      // a setTimeout that is auto-cleared when the screen hides or restarts —
      // use for stagger/animation timers so a hidden game can never mutate or
      // voice itself (audit). NEVER for the end of a round: navigation cancels
      // it and nothing ever re-runs it, so the child comes back to the answered
      // board — that is what nextRound is for.
      later(fn, ms) { const id = setTimeout(() => { timers.delete(id); fn(); fitBuddy(); }, ms); timers.add(id); return id; },
      // The round has been ANSWERED: close its board and run `fn` (usually
      // newRound) after a beat of `ms`. Nothing on the closed board answers any
      // more — a wrong chip is not "try again", the winner cannot win twice, and
      // every [data-correct] comes down — until `fn` runs; the beat waits while
      // the screen is hidden and `fn` runs the moment the child comes back. See
      // "THE ANSWERED ROUND IS OVER". A game's own timer must never call
      // newRound/roundWin/win (a guardrail scans for it).
      nextRound(fn, ms) {
        closeBoard();
        pending = fn;
        schedulePending(ms == null ? 700 : ms);
      },
      // Opt-in reactive buddy. Call each round (after building the round's UI) so
      // the friend sits at the bottom, "on the floor"; it persists across rounds.
      mascot(opts) {
        opts = opts || {};
        if (!mascotEl) {
          // It drew `numberFriend(1)` — ONE cube, whose ink occupies y 72..88 of a
          // 0-100 viewBox, i.e. a 31.7 x 11.5 px pill with 8.6px of empty box
          // under it inside a 72px slot. And it was a generic blue block in all 22
          // games that call it, while `JoshBuddy` already owns the answer to
          // "which character represents Josh" for the home screen and for every
          // win celebration. Three owners of one idea is the bug this project
          // keeps fixing, so the mascot now reads the SAME buddy: pick a friend
          // once and they turn up beside you while you play, not just when you win.
          const B = global.JoshBuddy, ART = global.JoshArt;
          let svg = "";
          // (in 华丽's world it is her panda, as it is when she wins)
          try { svg = def.hl ? ART.pic.panda() : B && B.art ? B.art() : ""; } catch (e) { svg = ""; }
          if (!svg) svg = (ART && ART.numberFriend) ? ART.numberFriend(1, opts.color || "#5aa9e6") : "🙂";
          mascotEl = el("div", { class: "game__mascot art-fill", html: svg, aria: { hidden: "true" } });
        }
        stage.appendChild(mascotEl); // (re)attach after a stage rebuild
        return mascotEl;
      },
      // A correct round in a multi-round game (celebrate, keep going).
      roundWin(opts) {
        roundOver(); // the echo of the tap that won it must not answer again
        // (from under his finger, if a tap won it: a line he drew has no one place)
        const from = lastTap && clock() - lastTap.at < FINISHED_MS ? { x: lastTap.x, y: lastTap.y } : null;
        cue(() => FX.confetti({ colors: C.CONFETTI_COLORS, count: from ? 60 : 70, at: from }));
        yes();
        reactMascot("cheer");
        // Extend the clean streak only if this round had no miss; a stumbled round
        // resets it. (Observable via screen.dataset.streak so it can be tested.)
        firstTryStreak = missedSinceWin ? 0 : firstTryStreak + 1;
        missedSinceWin = false;
        screen.dataset.streak = String(firstTryStreak);
        if (opts && opts.say) sayLive(opts.say);
      },
      // The whole game is finished — celebrate, mark won, offer Again.
      win(opts) {
        // Idempotent: a toddler double-tap on the final correct target makes most
        // game handlers run their win path twice (they check closure state, not
        // the DOM), which double-fired the celebration — two buddy pops, double
        // jingle, double confetti. Guard once HERE so every game inherits it.
        if (screen.dataset.won === "1") return;
        // A win after a BEAT (the finished picture, the car pulling in at home):
        // RECORDED now — he earned it at the tap, and keeps the sticker even if
        // he walks away inside the beat — celebrated when the beat is over (or
        // the moment he comes back). The board is closed meanwhile.
        // It waits ONCE: every door he opens in the meantime starts another animal,
        // and a child who never stopped tapping never got his party (`waited`).
        if ((opts && opts.after) || (talking > clock() && !(opts && opts.waited))) {
          if (winDue) return;
          const rest = Object.assign({}, opts, { waited: true });
          delete rest.after;
          yes(); // (the jingle waits for the beat; the tap that won it does not)
          record();
          api.nextRound(() => api.win(rest), (opts && opts.after) || 0);
          winDue = true;
          return;
        }
        roundOver(); // …nor land on the Again button it reveals
        closeBoard(); // the finished board answers nothing; a toy keeps playing
        screen.dataset.won = "1";
        screen.classList.add("is-won");
        // The win itself is EARNED and still recorded below even if the player
        // has walked away mid-celebration — only the party is withheld.
        cue(() => FX.confetti({ colors: C.CONFETTI_COLORS }));
        rightTap = -1; cue(() => A.winCue && A.winCue()); // the "you did it!" jingle
        reactMascot("cheer");
        cue(() => FX.stars && FX.stars());
        sayLive((opts && opts.say) || randItem((zh ? HL.PRAISE : C.PRAISE_SPOKEN) || ["Yay"]));
        againBtn.hidden = false;
        fitWin();
        // Josh's chosen buddy pops in to celebrate (his pick threads through every
        // win). Falls back to a random homage hero if no buddy module/choice.
        try {
          const ART = global.JoshArt;
          let html = "";
          // In 华丽's world it is her panda who jumps in: Spidey is Josh's friend, not hers.
          try { html = def.hl ? ART.pic.panda(true) : global.JoshBuddy.art(null, true); } catch (e) { /* a hero, below */ }
          if (!html && ART && ART.hero) {
            const colors = ["#e23636", "#ec4e9c", "#2b6cff"];
            html = ART.hero(colors[Math.floor(Math.random() * colors.length)]);
          }
          if (html) {
            const cheer = el("div", { class: "win-hero", html: html, aria: { hidden: "true" } });
            screen.appendChild(cheer);
            screen.classList.add("has-pop"); // the buddy beside the board IS the one who jumps in: never two of him
            setTimeout(() => {
              const stays = !def.crowd && cheer.isConnected && live() && !(mascotEl && mascotEl.isConnected) && roomFor(cheer); // (`crowd`: there are people in its scene, and he would stand over them like a giant)
              if (stays) cheer.className = "win-stay"; else cheer.remove();
              if (!screen.querySelector(".win-hero")) screen.classList.remove("has-pop");
            }, 1700);
          }
        } catch (e) { /* ignore */ }
        record(); // once per play, even when a win({ after }) recorded it at the tap
        if (firstWin) showSticker();
      },
      // Gentle "try again": a soft bump, a kind word, nothing punishing.
      tryAgain(node) {
        if (node) {
          node.classList.remove("bump");
          void node.offsetWidth;
          node.classList.add("bump");
        }
        heard += 1; cue(() => A.bumpCue && A.bumpCue()); // soft, non-punishing
        reactMascot("wiggle");
        missedSinceWin = true; // this round is no longer a clean win → breaks the ramp streak
        sayLive(randItem((zh ? HL.TRYAGAIN : C.TRYAGAIN_SPOKEN) || ["Try again"]));
      },
      // Adaptivity hooks (Wave 3): a game may gently ramp difficulty once Josh has
      // won n rounds in a row with no miss, and ease back when he stumbles. Never
      // shows a number or a fail — the game just quietly picks a harder/easier round.
      shouldRamp(n) { return firstTryStreak >= (n == null ? 3 : n); },
      streak() { return firstTryStreak; },
      // For pure toys with no win state.
      tickPlay() {
        screen.dataset.plays = String((Number(screen.dataset.plays) || 0) + 1);
      },
    };

    // HIS FIRST WIN OF A GAME HAS A STICKER IN IT, and he sees it: it pops up over the
    // buddy's cheer, stays a moment, and flies into 🏠, where the book is. It takes
    // no tap and holds nothing up: Again works all the while, and takes it away.
    const dropSticker = () => { if (global.JoshStickers) global.JoshStickers.drop(screen); };
    // (And when that win was the last game on its shelf, the shelf's gold cup after it.)
    function showSticker() {
      const ST = global.JoshStickers;
      if (!ST || !ST.prize || !live()) return;
      jumpIn(ST.prize(def, zh ? HL.NEW_STICKER : "New sticker!"), zh ? HL.NEW_STICKER_SAY : "You won a sticker!", [880, 1318.5], 1200, 1700, () => {
        if (!ST.cupNow(def)) return;
        cue(() => FX.confetti({ colors: C.CONFETTI_COLORS, count: 160 }));
        jumpIn(ST.cup(def, zh ? HL.GOLD_CUP : "Gold cup!"), zh ? HL.GOLD_CUP_SAY : "You won every game on this shelf! You get a gold cup!", [523.25, 659.25, 784, 1046.5], 300, 2600);
      });
    }
    function jumpIn(s, words, tune, wait, stay, then) {
      global.JoshStickers.jumpIn(s, { on: screen, to: homeBtn, words, tune, wait, stay, then, live, later: api.later, say: sayLive });
    }

    // THE FRIEND WHO JUMPED IN STAYS where the board has left him room: a game that ends
    // with everything popped, paired or flown away ended on an empty meadow. (With a buddy
    // beside the board already, that one goes on cheering.) Room: nothing that can be seen
    // on the board stands where he does. (Seen: a picture is one square of a big sheet, and
    // the rest of the sheet, hidden behind its window, reached into his place and sent him
    // away from an empty board.)
    function roomFor(who) {
      const r = who.getBoundingClientRect(), w = r.width * 0.2, me = { l: r.left + w, r: r.right - w, t: r.top + r.height * 0.1, b: r.bottom };
      const all = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 };
      const clear = (e, win) => { // …and nothing inside it: a thing that has faded away takes all of itself with it
        const c = getComputedStyle(e);
        if (c.display === "none" || +c.opacity < 0.06) return true;
        const b = e.getBoundingClientRect(), q = { left: Math.max(b.left, win.left), right: Math.min(b.right, win.right), top: Math.max(b.top, win.top), bottom: Math.min(b.bottom, win.bottom) };
        const under = q.right > q.left && q.bottom > q.top && q.right > me.l && q.left < me.r && q.bottom > me.t && q.top < me.b;
        if (under && c.visibility !== "hidden" && ((!e.children.length && (e.textContent.trim() || e instanceof SVGElement || e.tagName === "IMG")) || c.backgroundImage !== "none" || !/^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor) || parseFloat(c.borderTopWidth) > 0)) return false;
        const inside = c.overflowX === "visible" ? win : q;
        return [...e.children].every((n) => clear(n, inside));
      };
      return [...stage.children].every((n) => clear(n, all));
    }

    // THE FINISHED SCREEN FITS THE PHONE. The button a win reveals makes the page
    // taller, and MEASURED 2026-12 on the iPhone 17 Pro, scrolling down to it
    // pushed 🏠 up under the Dynamic Island in 31 of 260 games (all of 古筝's bar
    // was gone). So nothing scrolls now: the words that asked the question step
    // aside when there is no room for them (it has been answered), and Again
    // holds on to the bottom of the screen (main.css) however tall the game is.
    function fitWin() {
      screen.classList.remove("is-tight");
      const d = document.documentElement;
      if (!screen.hidden && d.scrollHeight > d.clientHeight + 1) screen.classList.add("is-tight");
    }

    function start() {
      clearTimers(); // stale api.later timers from the previous run die here
      dropSticker();
      echoUntil = 0; finished = null; // a fresh game has no finished round to guard
      reopen(); recorded = false; // …no closed board, no round waiting to end, nothing recorded
      screen.classList.remove("is-won", "is-tight");
      delete screen.dataset.won;
      firstTryStreak = 0; missedSinceWin = false; // fresh game → fresh difficulty
      asked.clear();
      if (screen.__freshLog) (screen.__freshStarts = screen.__freshStarts || [0]).push(screen.__freshLog.length); // where this game begins in the log
      delete screen.dataset.streak;
      againBtn.hidden = true;
      // A win's celebration pop (.win-hero) self-removes after 1700ms; a quick
      // "Again" (or a rapid re-win) could otherwise leave the PREVIOUS pop hovering
      // over the fresh round. Clear any lingering pop on (re)start so a new round
      // always starts clean (and querySelector(".win-hero") can't grab a stale one).
      screen.querySelectorAll(".win-hero, .win-stay").forEach((n) => n.remove());
      screen.classList.remove("has-pop");
      stage.innerHTML = "";
      if (global.JoshToys && global.JoshToys.things) { global.JoshToys.things(stage); global.JoshToys.things(iconsEl, true); } // the emojis he taps on wear their pictures, and so do the signs over the question
      try { def.start(api); } catch (e) { console.error("Josh: game '" + def.id + "' failed:", e); }
      // No scene of its own? Then it stands in its shelf's room.
      const T = global.JoshToys, home = T && T.ROOMS && T.ROOMS[def.hl ? "hl" : def.cat];
      if (home && !screen.querySelector(":scope > .place")) T.place(home, stage);
      fitBuddy();
    }

    screen.__start = start;
    screen.__started = false;
    // Back on the game with a round still waiting to end → end it now (its beat
    // is long over); otherwise say the question again.
    screen.__onShow = () => { if (pending) runPending(); else if (talking <= clock()) speak(); /* (something is answering, and the question comes after it) */ if (screen.dataset.won) fitWin(); fitBuddy(); };
    // Navigation kills the game's timers (audit) — and PAUSES a round's end: the
    // answered board stays closed and the next round waits for the child.
    screen.__onHide = () => { clearTimers(); dropSticker(); clearTimeout(pendingTimer); pendingTimer = 0; };
    return screen;
  }

  global.JoshFramework = { pace: 1, register, buildGameScreen, el, shuffle, randItem, randInt, pickIndex };
})(typeof window !== "undefined" ? window : globalThis);
