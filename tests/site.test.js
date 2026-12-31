// Structure + content tests for Josh's Games. No browser — runs with
// `node --test`. Guards wiring (files, cache-bust tokens, SW precache), content
// shape, mobile/kid guardrails, and JS syntax across every script.

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const content = require("../scripts/content.js");

// DERIVED from the page, never maintained by hand. Half the structural
// guardrails in this file iterate SCRIPTS — the Emoji <=13.0 scan, the VS16
// scan, the canvas-API floor scan, the Math.random ban, the SW precache check
// — so a hand-written list means a new script file escapes ALL of them at
// once, silently, until something ships blank on Josh's iPad. That is this
// repo's most-repeated own goal (the VS16 scan hand-listed nine files and so
// missed td-logic.js; the flex-gap law guarded only main.css; the live-verify
// probe polled only index.html), and the fix is always the same: read the list
// off the artefact. What the page loads IS what ships, so a script removed
// from index.html correctly drops out of every scan with it.
const SCRIPTS = [...read("index.html").matchAll(/<script[^>]+src="([^"?]+)/g)].map((m) => m[1].replace(/^\.\//, ""));
// Every shipped HTML PAGE, derived the same way. A page with an inline
// <script> carries emoji and CSS that no SCRIPTS-derived scan can see.
const PAGES = fs.readdirSync(root).filter((f) => /\.html$/.test(f)).sort();
// The CSS a PAGE actually loads: its inline <style> blocks PLUS every stylesheet
// it links. That is what makes a page-scoped law true for index.html (whose
// rules live in styles/main.css) and for a standalone page (whose rules are
// inline) by ONE mechanism, instead of exempting one of them.
// Every FORT source the page loads. Several one-owner BANS below counted a
// needle across a hand-typed subset of these five — and a ban scoped to some of
// the files it applies to is barely a ban: it is meaningless in the files it
// never reads. Note the distinction from a CONDITIONAL law (the inner-scroller
// check), which is only worth widening where its subject is actually present: a
// ban is worth widening precisely to the files where the banned thing does NOT
// yet exist, because that is the whole point of banning it.
const TD_SOURCES = SCRIPTS.filter((f) => /^scripts\/td-/.test(f)).sort();

// A JS source's STRING LITERALS — the text that can actually reach a screen.
// Two laws below need this, and both need it for the same reason: a comment is
// never inside a string literal, so reading literals makes a scan comment-immune
// BY CONSTRUCTION rather than stripping comments for the tenth recorded time.
// One owner, because two definitions of "what is a string here" is the class
// this repo keeps paying for. It bails on a newline inside a quoted string
// rather than swallowing the rest of the file, so an unterminated literal
// degrades instead of blinding the scan.
const stringLiterals = (src) => {
  const out = [];
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { i += 2; while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++; i += 2; continue; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1, buf = "";
      for (; j < src.length; j++) {
        if (src[j] === "\\") { buf += src[j + 1] || ""; j++; continue; }
        if (src[j] === c) break;
        if (c !== "`" && src[j] === "\n") break;   // unterminated: bail rather than swallow the rest of the file
        buf += src[j];
      }
      out.push({ text: buf, line: src.slice(0, i).split("\n").length });
      i = j + 1; continue;
    }
    i++;
  }
  return out;
};

// What CSS a page loads, as chunks in CASCADE (document) order, each keeping
// its own file and line offset. It used to be two loops — every inline <style>
// first, then every <link> — which is the right SET and the wrong ORDER, and
// was correct only because no page happens to interleave the two. A law about
// which of two rules WINS cannot rest on that coincidence.
const pageSheets = (f) => {
  const src = fs.readFileSync(path.join(root, f), "utf8");
  const out = [];
  for (const m of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|<link[^>]+rel="stylesheet"[^>]+href="([^"?]+)/g)) {
    if (m[1] != null) {
      out.push({ file: f, css: m[1], line0: src.slice(0, m.index + m[0].indexOf(">") + 1).split("\n").length - 1 });
    } else if (fs.existsSync(path.join(root, m[2]))) {
      out.push({ file: m[2], css: fs.readFileSync(path.join(root, m[2]), "utf8"), line0: 0 });
    }
  }
  return out;
};
const pageCss = (f) => pageSheets(f).map((c) => c.css).join("\n");
// Every CSS source the app ships, kept PER FILE. Two laws below are per-file
// properties ("nothing in THAT file turns this off"), so they must NOT use
// pageCss(), which concatenates a page with the sheets it links and would let a
// keyframe in one file be gated by another. One owner, because two copies of
// "what CSS ships" is exactly how a scope goes stale in one of them.
const SHEETS = [
  ["styles/main.css", read("styles/main.css")],
  ["styles/td.css", read("styles/td.css")],
  ...PAGES.map((f) => [f, [...read(f).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n")]),
];

// Relative luminance of an OPAQUE colour; null for anything that composites.
// Module scope because THREE laws below weigh a colour, and three copies of
// this is how one of them goes blind to `rgba(...)` while the others catch it.
const lum = (css) => {
  if (/gradient\(/i.test(css)) return null; // no single lightness to compare
  const hex = css.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
  const rgb = css.match(/rgba?\(([^)]+)\)/i);
  let c;
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  } else if (rgb) {
    const p = rgb[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.length >= 4 && p[3] < 0.999) return null;
    c = p.slice(0, 3);
  } else return null;
  if (c.some((v) => !Number.isFinite(v))) return null;
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// A STATE is a class the app ADDS OR REMOVES at runtime, so one element wears
// it and then does not and the viewer has to tell those apart. A VARIANT is
// baked into the markup at creation -- `.tile--surprise`, the three
// `.start-tile--*` world doors -- and is a different OBJECT with its own icon
// and label, which holding to a state law is the fence this repo keeps
// refusing. The difference is derivable rather than a judgement: grep what the
// scripts actually toggle. Entries carry the leading dot.
const RUNTIME = new Set();
for (const f of [...SCRIPTS, ...PAGES]) {
  const src = read(f);
  for (const m of src.matchAll(/classList\s*\.\s*(?:add|remove|toggle)\(([^)]*)\)/g))
    for (const c of m[1].matchAll(/["'`]([A-Za-z][\w-]*)["'`]/g)) RUNTIME.add("." + c[1]);
  for (const m of src.matchAll(/\bclassName\s*=\s*[^;]*\?\s*["'`]\s*([\w-]+)/g)) RUNTIME.add("." + m[1]);
}

// "Does this rule set a gap?" is asked by THREE separate iOS-14.2 laws below,
// and all three asked it with a pattern that structurally cannot match the
// LONGHANDS: `[^-a-z]gap:` excludes the `-` in `row-gap:`. Safari 14 drops
// `row-gap` / `column-gap` (and the legacy `grid-gap`) inside a FLEX container
// exactly as it drops the shorthand, so a rule written either of those ways
// ships green and is silently dropped on the one device that matters — the
// same defect that left "Two Words Make One" unable to glue anything, one
// property name over. Measured: ZERO shipped rules use a longhand today, so
// this is coverage rather than a fix. It is ONE owner because it was three
// copies that had to agree, and because a fourth law should inherit it.
const GAP_DECL = /(^|[^-a-z])(grid-)?((row|column)-)?gap\s*:/;

test("the script list is DERIVED from index.html, and is not empty", () => {
  // Guards the derivation itself: a regex that stops matching would silently
  // make every scan above it vacuous, which is worse than the hand list it
  // replaced because it fails OPEN and looks green.
  assert.ok(SCRIPTS.length >= 20,
    `only ${SCRIPTS.length} scripts found in index.html — every scan that iterates SCRIPTS would be near-vacuous`);
  assert.equal(new Set(SCRIPTS).size, SCRIPTS.length, "a script is loaded twice");
  for (const s of SCRIPTS) {
    assert.match(s, /^scripts\/[\w-]+\.js$/, `"${s}" does not look like a script path — the regex is picking up something else`);
  }
});

test("core files exist", () => {
  for (const f of ["index.html", "styles/main.css", "styles/td.css", "sw.js", "manifest.webmanifest", ...SCRIPTS]) {
    assert.ok(fs.existsSync(path.join(root, f)), `missing ${f}`);
  }
});

test("index.html loads every script + css, all cache-busted", () => {
  const html = read("index.html");
  assert.match(html, /styles\/main\.css\?v=/, "css not cache-busted");
  assert.match(html, /styles\/td\.css\?v=/, "td css not cache-busted");
  assert.match(html, /manifest\.webmanifest\?v=/, "manifest not cache-busted");
  for (const s of SCRIPTS) {
    const rx = new RegExp(s.replace(/[.\/]/g, "\\$&") + "\\?v=");
    assert.match(html, rx, `${s} not referenced/cache-busted in index.html`);
  }
});

test("service worker precaches every script + css + index", () => {
  const sw = read("sw.js");
  // PARSE the CORE array — do not substring the file. A whole-file match is
  // satisfied by a COMMENT, and sw.js's own offline-fallback comment quotes
  // "./scripts/main.js" while explaining the precache, so the launcher could
  // drop out of CORE entirely and this test would still pass. Offline that is
  // the documented dead shell: the versioned request misses, falls through to
  // the index.html fallback, and the browser parses HTML as JavaScript.
  const coreBlock = sw.match(/const CORE = \[([\s\S]*?)\n\];/);
  assert.ok(coreBlock, "sw.js must declare a CORE precache array");
  const core = [...coreBlock[1].matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/^\.\//, ""));
  assert.ok(core.length >= 20, `CORE parsed as only ${core.length} entries — this check would be near-vacuous`);
  // DERIVE the required set from the page, not from a list. SCRIPTS already comes
  // off `<script src>` for exactly this reason, but the tail beside it was typed
  // by hand — two stylesheets and index.html — so a THIRD stylesheet, or the
  // manifest, or a new linked asset would escape the check that exists to stop
  // the app booting as a dead shell offline. Every same-origin thing the page
  // links must be precached; measured at 30 entries with none missing, so this
  // is a tightening of a passing check rather than a newly-blocked build.
  // …and the population is EVERY shipped page, not index.html alone. That was
  // complete only by accident: wordcards.html shipped for months with every
  // asset inline, so a scan of index.html happened to cover the whole app — and
  // went blind the moment a second page linked anything of its own. Same class
  // as the VS16 scan's nine hand-listed files and the flex-gap law guarding one
  // stylesheet, which is why the file list is derived here too.
  const linked = new Set();
  for (const f of PAGES) {
    const hits = [...read(f).matchAll(/(?:href|src)="(?!https?:|#|data:|\/\/)([^"?]+)/g)]
      .map((m) => m[1].replace(/^\.\//, "")).filter((u) => u && !u.startsWith("#"));
    assert.ok(hits.length >= 1, `${f} links nothing at all — the page-asset scan cannot be right`);
    for (const u of hits) linked.add(u);
  }
  assert.ok(linked.size >= 25, `the page-asset scan must find the links (saw ${linked.size})`);
  // (his phone's launch picture is stored with the PICTURES: CORE is all or nothing,
  // and a picture lost to a bad connection must never cost the app its scripts)
  const pictures = Object.keys(require("../scripts/pics.js"));
  for (const u of [...linked, ...PAGES]) {
    assert.ok(core.includes(u) || (/\.jpg$/.test(u) && pictures.includes(u)), `SW CORE is missing ${u} — offline it 404s to the HTML fallback and the app boots as a dead shell`);
  }
  // …and the derivation must still cover what the hand list covered.
  for (const s of [...SCRIPTS, "styles/main.css", "styles/td.css", "scripts/hanzi-strokes.js"]) {
    assert.ok(linked.has(s), `the derived link set lost ${s} — a broken regex here silently empties this whole check`);
  }
  assert.match(sw, /addEventListener\(\s*["']fetch["']/, "SW needs a fetch handler");
  assert.match(sw, /addEventListener\(\s*["']install["']/, "SW needs an install handler");
});

test("guardrail: Fort Josh (TD) is wired in AND fully isolated from the kid worlds", () => {
  // Jon's tower-defense world (PLAN_TOWER_DEFENSE.md). The isolation
  // invariants are load-bearing: the fort must never leak into Josh's or 华丽's
  // spaces — no registry entry (so the every-game harness, launcher, Surprise,
  // Sticker Book and kid audits never see it), its own storage namespace, and
  // audio only through the ONE iOS-safe JoshAudio path.
  const tdFiles = SCRIPTS.filter((s) => /scripts\/td-/.test(s));
  assert.equal(tdFiles.length, 6, "the six td-*.js files are in the SCRIPTS wiring list");
  for (const f of tdFiles) {
    const src = read(f);
    assert.ok(!/JoshFramework\s*\.\s*register|JoshGames\s*\.\s*push/.test(src),
      f + " must NEVER register into the kid game registry");
    assert.ok(!/new\s+(webkit)?AudioContext/.test(src),
      f + " must route audio through JoshAudio.tone (the ONE iOS-safe path)");
    assert.ok(!/josh-won-/.test(src), f + " must never touch josh-won-* flags");
    const stores = src.match(/localStorage\.(setItem|getItem|removeItem)\(\s*["'][^"']+/g) || [];
    for (const call of stores) {
      assert.ok(/["']jon-td-/.test(call), f + " localStorage keys must be jon-td-* namespaced, got: " + call);
    }
  }
  // The old "Jon" name gate is GONE by request (2026-07): the fort opens
  // directly from the front door's 🏰 tile. Lock the removal so the gate (and
  // its dead session flag) can't quietly return.
  const ui = read("scripts/td-ui.js");
  assert.ok(!/td-gate/.test(ui), "the fort name gate is removed — the 🏰 start tile opens the fort directly");
  assert.ok(!/injectDoor/.test(ui), "the old top-bar 🏰 door is removed (the front door replaced it)");
  const tdmSrc = read("scripts/td-main.js");
  assert.ok(!/td-ok/.test(tdmSrc), "no td-ok session flag remains anywhere in the fort glue");
  const logic = read("scripts/td-logic.js");
  assert.match(logic, /module\.exports/, "td-logic dual-exports for node sims");
  assert.ok(!/Math\.random/.test(logic), "the ENGINE must be seeded-RNG only (determinism law)");
  assert.match(read("scripts/td-data.js"), /module\.exports/, "td-data dual-exports for node truth tests");
  assert.match(read("scripts/main.js"), /td-/, "main.js routes td-* hashes through JonTD.route (try/catch-isolated)");
});

test("guardrail: deep-audit fixes stay wired (hidden-immune AoE, per-toast timer, leave-play cleanup)", () => {
  // RULE 7: each fix from the deep adversarial audit gets a source-level lock so
  // it can't silently regress (these complement the behavioral node/browser tests).
  const logic = read("scripts/td-logic.js");
  // (0/3) hidden (phased ghost / tunnelling mole) is untargetable by EVERY damage
  // path — the mortar splash loop and the chain-jump both skip isHidden(e).
  assert.match(logic, /flier \|\| isHidden\(e\)\) continue;/, "mortar splash skips hidden enemies");
  assert.match(logic, /isHidden\(e\) \|\| hitIds\.indexOf/, "chain-lightning jump skips hidden enemies");
  assert.match(logic, /isHidden:\s*\(e\)\s*=>\s*isHidden\(e\)/, "the engine exposes isHidden for guardrails");

  const ui = read("scripts/td-ui.js");
  // (9) each achievement toast owns its OWN removal timer — a shared handle used
  // to orphan every toast but the last (a DOM leak on multi-badge wins).
  assert.ok(!/UI\._toastT/.test(ui), "toast must NOT use a single shared removal timer (orphans earlier nodes)");
  assert.match(ui, /setTimeout\(\s*\(\)\s*=>\s*\{?\s*el\.remove\(\)/, "each toast schedules its own removal");

  const main = read("scripts/td-main.js");
  // (1) a stars-less/corrupt save is coerced at boot so the first win can't crash.
  assert.match(main, /typeof save\.stars !== "object"\)\s*save\.stars = \{\}/, "boot coerces a missing/corrupt stars field");
  // Per-difficulty ladders (user request 2026-07): a legacy flat map migrates to
  // normal, a win lands on the RUN's difficulty, the grid shows the SELECTED
  // ladder, and the tree/endless economy reads BEST-across (ceiling stays 36).
  assert.match(main, /save\.stars\.normal\[k\] = Math\.min\(3, v\)/, "a legacy flat stars map migrates into the normal ladder at boot");
  assert.match(main, /save\.stars\[st\.difficulty\]/, "a win writes the star to the RUN's difficulty ladder");
  assert.match(main, /function bestStarsOf\(/, "meta aggregates read best-per-level across ladders");
  const tdui2 = read("scripts/td-ui.js");
  assert.match(tdui2, /save\.stars && save\.stars\[selDiff\]/, "the level grid shows the SELECTED difficulty's ladder");
  assert.match(tdui2, /bestStarsOf\(save, String\(id\)\) >= 3/, "endless unlock reads best-across stars");
  // (2/4/5) the resume checkpoint carries the achievement context.
  assert.match(main, /leaked:\s*!!cur\.leaked/, "writeMidRun snapshots the leak flag");
  assert.match(main, /cur\.lines\[t\.lineId\] = true/, "resumeMidRun repopulates tower lines (Pea Purist)");
  // (6/8) leaving a live battle records the endless milestone AND clears transient
  //       field state (armed rally / selection), wired into BOTH leave chokepoints.
  assert.match(main, /function leavingPlay\(\)/, "a single leave-play helper exists");
  assert.match(main, /cur\.rallyArmId = 0;/, "leavingPlay clears a half-armed camp rally");
  assert.equal((main.match(/leavingPlay\(\);/g) || []).length >= 2, true, "leavingPlay is called from both the fort-home route and onLeave");
});

test("guardrail: TD-7 multi-path lanes + the L10 track-switch lever stay wired", () => {
  // The deferred subsystem, now shipped: an enemy travels its own lane, the lever
  // is a real mechanic (not the old notYet stub), and the renderer/UI honor lanes.
  const logic = read("scripts/td-logic.js");
  assert.ok(!/pullLever:\s*notYet/.test(logic), "the lever is IMPLEMENTED, not the old notYet stub");
  assert.match(logic, /function pullLever\(\)/, "the engine implements pullLever()");
  assert.match(logic, /posOn:\s*\(pathIdx/, "the engine exposes posOn(pathIdx,dist) so each enemy renders on its own lane");
  assert.match(logic, /const epos = \(e\) => posAt\(epath\(e\)/, "enemies move/target on their OWN lane (epath/epos), not always lane 0");
  const render = read("scripts/td-render.js");
  assert.match(render, /engine\.posOn\(e\.pathIdx/, "the renderer positions every enemy on its own lane");
  assert.match(render, /engine\.levelDef\.lever/, "the renderer draws the lever control");
  // Lever readability (user feedback 2026-07): its state must be readable on the
  // FIELD — running lights along the active route, a veil on the closed branch,
  // and a state tag on the button. leverInfo() is the render hook the browser
  // test drives. TD-17: the switch became a TIMED diversion, so the button is
  // also a clock — it names all three states and paints the seconds remaining.
  assert.match(render, /function drawLeverRoute\(/, "the active-route overlay exists");
  assert.match(render, /lineDashOffset/, "the active route is lit with running dashes");
  assert.match(render, /"LONG WAY"/, "the lever names the diverted route");
  assert.match(render, /"TAP: LONG WAY"/, "…and says so when it is ARMED, or it reads as fire-and-forget");
  assert.match(render, /engine\.leverState\(\)/, "the button reads the engine's lever clock, never its own copy");
  assert.match(render, /Math\.ceil\(ls\.secs\)/, "the seconds remaining are DRAWN on the switch (the user asked for a visible timer)");
  assert.match(render, /leverInfo:/, "the renderer exposes the leverInfo test hook");
  const main = read("scripts/td-main.js");
  assert.match(main, /engine\.pullLever\(\)/, "a field tap on the lever throws it");
});

test("guardrail: the TD-8 deep star tree stays wired (branches, ranks, one site per ability)", () => {
  const data = require("../scripts/td-data.js");
  assert.equal((data.META_BRANCHES || []).length, 3, "3 tree branches");
  assert.ok(data.META_NODES.length >= 23, "the deep tree keeps its 23+ nodes");
  const logic = read("scripts/td-logic.js");
  assert.match(logic, /diff\.bounty \* mods\.bounty/, "Bounty Hunter multiplies at the ONE killEnemy site");
  assert.match(logic, /mods\.bossDmg > 1 && enemyDef\(e\)\.boss/, "Boss Bonker applies in the ONE dealDamage path");
  assert.match(logic, /mods\.stickerShield && !state\.shieldUsed/, "Sticker Shield absorbs exactly one leak");
  assert.match(logic, /const respawnTicks = /, "Guard Dog scales BOTH soldier-KO paths through one helper");
  assert.match(logic, /mods\.nightOwl \? 1 - \(1 - nightBase\) \/ 2/, "Night Owl halves the night penalty");
  assert.match(read("scripts/td-render.js"), /engine\.rangeMul/, "the range preview reads the ENGINE's night multiplier (Night Owl included)");
  const tui = read("scripts/td-ui.js");
  assert.match(tui, /function cascadeConsistent\(/, "refunds cascade so owned nodes stay self-consistent");
  // TD-8 audit fixes: the tree overlay preserves scroll across a buy/refund
  // rebuild (else a tall 23-node tree jumps to top every tap on a phone), and a
  // spent Sticker Shield rides the resume checkpoint (else the free leak re-grants).
  assert.match(tui, /keepScroll|box\.scrollTop/, "the star-tree rebuild preserves scroll position");
  const tmain = read("scripts/td-main.js");
  assert.match(tmain, /shieldUsed: !!st\.shieldUsed/, "writeMidRun checkpoints a spent Sticker Shield");
  assert.match(tmain, /e\.state\.shieldUsed = !!mr\.shieldUsed/, "resumeMidRun restores the spent Sticker Shield");
});

test("guardrail: the SW offline fallback is version-query tolerant (ignoreSearch)", () => {
  // Self-healing (RULE 7). The page loads every asset with a ?v=<sha> cache-bust
  // query, but the SW precaches the UNVERSIONED paths (CORE lists
  // "./scripts/main.js"). A query-sensitive caches.match therefore MISSES offline
  // and the script requests fall through to the index.html fallback — the browser
  // then parses HTML as JS ("Unexpected token '<'") and the app boots as a dead
  // shell. The offline fallback MUST retry with { ignoreSearch: true } so the
  // precache still satisfies a versioned request. offline.test.js proves the real
  // boot; this locks the mechanism so it can't silently regress in a refactor.
  const sw = read("sw.js");
  assert.match(sw, /ignoreSearch\s*:\s*true/, "SW offline fallback must retry cache with { ignoreSearch: true } so ?v= assets still resolve offline");
});

test("the fort-source population is derived, not typed", () => {
  // TD_SOURCES feeds three one-owner BANS below, so a derivation that narrows
  // makes all three quietly weaker while staying green — the failure mode the
  // animated-background law had to learn twice. Pinned as the population itself
  // rather than a count, because a count cannot separate "narrowed" from "went
  // quiet".
  assert.deepEqual(TD_SOURCES,
    ["scripts/td-art.js", "scripts/td-data.js", "scripts/td-logic.js", "scripts/td-main.js", "scripts/td-render.js", "scripts/td-ui.js"],
    "every fort script the page loads must be in TD_SOURCES");
});

test("games self-register into the framework registry", () => {
  // The population was a hand-typed ten-file list, and it had TWO holes rather
  // than one. An ELEVENTH games file escapes it outright — and a games file that
  // exists on disk but is never LOADED is invisible to it as well, because the
  // repo-tree walk proves a file is NAMED in CLAUDE.md and never that index.html
  // loads it. So a whole set of games could ship documented, pass every scan and
  // simply never register: dead content, the class already paid for by heroic
  // shipping with no selector and World 4 shipping with no cards. Measured
  // identical today (10 loaded, 10 on disk), so this is COVERAGE, not a fix.
  const loaded = SCRIPTS.filter((f) => /^scripts\/games-.*\.js$/.test(f)).sort();
  const onDisk = fs.readdirSync(path.join(root, "scripts"))
    .filter((f) => /^games-.*\.js$/.test(f)).map((f) => `scripts/${f}`).sort();
  // ONE clause carrying both protections, because the two lists are derived
  // INDEPENDENTLY: a games file the page never loads is dead content, and a
  // derivation that NARROWS can no longer pass by agreeing with a stale literal.
  assert.deepEqual(loaded, onDisk,
    "every scripts/games-*.js must be loaded by index.html, and every games script the page loads must exist on disk");
  // A derivation fails OPEN, and deepEqual([], []) is exactly how both halves
  // break at once — so the floor is a SEPARATE clause from the comparison, for
  // the reason the animated-background law had to learn twice: a count cannot
  // carry two failure modes.
  assert.ok(loaded.length >= 8, `only ${loaded.length} games files found — the scan failed OPEN`);
  for (const f of loaded) {
    assert.match(read(f), /F\.register\(|JoshFramework\.register\(/, `${f} should register a game`);
  }
  assert.match(read("scripts/main.js"), /serviceWorker\.register/, "main.js should register the SW");
  assert.match(read("scripts/framework.js"), /data-correct|dataset\.won|correct/, "framework should implement the test contract");
});

// ---------- Content shape ----------
test("people: friends (Josh + Raegar/River/Viraj/Asher) and heroes are present", () => {
  const names = (content.FRIENDS || []).map((f) => f.name);
  for (const who of ["Raegar", "River", "Viraj", "Asher"]) assert.ok(names.includes(who), `missing friend ${who}`);
  for (const f of content.FRIENDS) assert.ok(f.name && f.emoji, "friend needs name + emoji");
  assert.ok(Array.isArray(content.HEROES) && content.HEROES.length >= 3, "need >= 3 heroes");
});

test("praise/cheer/confetti content is well-formed", () => {
  assert.ok(content.CHEERS.length >= 4 && content.CHEERS.every((s) => typeof s === "string" && s));
  assert.ok(content.PRAISE_SPOKEN.length >= 4 && content.PRAISE_SPOKEN.every((s) => typeof s === "string" && s));
  assert.ok(content.CONFETTI_COLORS.length >= 4);
  content.CONFETTI_COLORS.forEach((c) => assert.match(c, /^#[0-9a-fA-F]{3,8}$/, `bad color ${c}`));
});

test("game data is well-formed (animals, eaters, snacks, odd groups, patterns)", () => {
  // animals: unique emoji so a fresh tap always looks different
  assert.ok(content.ANIMALS.length >= 8);
  assert.equal(new Set(content.ANIMALS.map((a) => a.emoji)).size, content.ANIMALS.length, "animal emojis unique");
  content.ANIMALS.forEach((a) => assert.ok(a.emoji && a.name));

  assert.ok(content.EATERS.length >= 3 && content.EATERS.every((e) => e.emoji && e.name));
  assert.ok(content.SNACKS.length >= 4 && content.SNACKS.every((s) => typeof s === "string" && s));

  // odd-one-out groups: >= 2 groups, >= 4 items each, and disjoint across groups
  assert.ok(Array.isArray(content.ODD_GROUPS) && content.ODD_GROUPS.length >= 3);
  const seen = new Map();
  for (const g of content.ODD_GROUPS) {
    assert.ok(g.name && Array.isArray(g.items) && g.items.length >= 4, `bad group ${g.name}`);
    for (const it of g.items) {
      assert.ok(!seen.has(it) || seen.get(it) === g.name, `emoji ${it} appears in two groups`);
      seen.set(it, g.name);
    }
  }

  // pattern sets: each is a 2-token pair of distinct tokens
  assert.ok(Array.isArray(content.PATTERN_SETS) && content.PATTERN_SETS.length >= 4);
  content.PATTERN_SETS.forEach((p) => {
    assert.equal(p.length, 2, "pattern set must be a pair");
    assert.notEqual(p[0], p[1], "pair tokens must differ");
  });
});

// ---------- Mobile / kid guardrails ----------
test("background is static; nothing animates the full-page background", () => {
  // RULE 5: no animated full-page background — iOS repaints on scroll and it
  // flashes. Static gradient + small animated elements only.
  //
  // SCOPE, and the confession is in the previous commit's own message: that
  // pass widened three iOS-floor laws to the derived PAGES list and STOPPED AT
  // THREE. This one still read `styles/main.css` alone — one of four CSS
  // sources the app ships — so the fort's stylesheet and every standalone
  // page's inline <style> sat outside it. A page's own body IS the full-page
  // background (Word Cards' sets one), so a shimmering gradient there is
  // precisely the banned defect, on a surface nothing was scanning.
  //
  // …and its PATTERN was part of the scan too: `\bbody\s*\{` cannot see
  // `body.hl-mode{…}`, and every body rule in this app EXCEPT the bare one
  // carries a class (hl-mode / in-game), so the clause was evadable by writing
  // the rule the way the app already writes them. Both holes measured CLEAN on
  // all four sources — coverage, not a fix, which is the honest half.
  assert.match(read("styles/main.css"), /linear-gradient\(/, "should have a gradient background");
  let rootRules = 0;
  for (const [sheet, raw] of SHEETS) {
    if (!raw.trim()) continue;                        // a page with no inline CSS
    const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const b of css.match(/@keyframes[^{]+\{(?:[^{}]|\{[^}]*\})*\}/g) || []) {
      assert.ok(!/background/i.test(b),
        `${sheet}: a @keyframes animates 'background' — an animated full-page background repaints on every iOS scroll and flashes`);
    }
    // The full-page surfaces themselves, however the selector is spelled: bare,
    // classed (body.hl-mode), pseudo (body::before) or html.
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const isRoot = m[1].split(",").map((one) => one.trim())
        .some((one) => /(^|[\s>+~])(html|body)([.#:\[][^\s>+~]*)?$/.test(one));
      if (!isRoot) continue;
      rootRules += 1;
      // Read the VALUE, because `animation: none` is the reset a reduced-motion
      // block legitimately writes on a body rule and matching the property alone
      // flags correct CSS. A negative lookahead does NOT do this: `\s*(?!none)`
      // is defeated by backtracking — `\s*` gives back the space, the lookahead
      // then sits on " none" rather than "none", and it matches anyway. Its own
      // false-positive control is what caught that, still red after the "fix".
      const anims = [...m[2].matchAll(/(?:^|[;\s{])animation(?:-name)?\s*:([^;}]*)/g)]
        .map((a) => a[1].trim()).filter((v) => v && v !== "none");
      assert.deepEqual(anims, [],
        `${sheet}: "${m[1].trim()}" animates a full-page surface (${anims.join("; ")}) — iOS repaints it on every scroll`);
    }
  }
  // A derivation fails OPEN, and the two failure modes need DIFFERENT clauses —
  // saying which carries which, because a count cannot carry both. The POPULATION
  // clause is the one that catches a narrowed source list: main.css alone has 7
  // root rules and main+td have 8 against a measured 10, so ANY count-based floor
  // near the real value is satisfied by exactly the failure it is meant to catch
  // (proven — dropping PAGES from SHEETS sailed through a `>= 8` floor). The
  // count clause carries the other one: the rule-matching regex going quiet.
  assert.deepEqual(SHEETS.map((x) => x[0]), ["styles/main.css", "styles/td.css", ...PAGES],
    "the CSS-source population must be every stylesheet AND every shipped page");
  assert.ok(rootRules >= 8, `only ${rootRules} html/body rules were audited — the rule scan failed OPEN`);
});

test("mobile / iOS Safari optimizations are in place", () => {
  const html = read("index.html");
  assert.match(html, /name="viewport"[^>]*viewport-fit=cover/, "viewport-fit=cover missing");
  assert.match(html, /apple-mobile-web-app-capable/, "iOS web-app meta missing");

  const css = read("styles/main.css");
  const cssValues = css.replace(/\/\*[\s\S]*?\*\//g, ""); // ignore units mentioned in comments
  assert.match(cssValues, /100dvh/, "use dvh (with a vh fallback), not bare 100vh");
  // iOS-floor law (deep-audit): Safari 14.0 (Josh's iOS 14.2 iPad) has NO dvh —
  // the declaration is silently dropped. Every dvh use must therefore be paired
  // with a same-property PLAIN-vh fallback earlier in the SAME rule body.
  for (const file of ["styles/main.css", "styles/td.css"]) {
    const body = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const rule of body.split("}")) {
      const decls = rule.split("{").pop() || "";
      const dvhDecls = decls.match(/[-a-z]+\s*:[^;]*dvh[^;]*/g) || [];
      for (const d of dvhDecls) {
        const prop = d.match(/^([-a-z]+)\s*:/)[1];
        const fallback = new RegExp(prop + "\\s*:[^;]*\\d(vh)\\b[^;]*;[\\s\\S]*" + prop + "\\s*:[^;]*dvh");
        assert.ok(fallback.test(decls),
          `${file}: "${d.trim()}" needs a same-property vh fallback declared before it in the same rule (Safari 14 drops dvh)`);
      }
    }
  }
  // A CSS `filter` must never land on a selector the page renders BY THE HUNDRED.
  // The Sticker Book holds 200 `.sticker-slot__art` SVGs, and desaturating the
  // unearned ones with `grayscale(1)` forced each subtree into its own
  // rasterization pass — a known WebKit compositing cliff. CI's real-WebKit run
  // stalled for over an hour on it while the local suite passed in 17 seconds,
  // because WebKit is not installed in the dev sandbox and mobile.test.js falls
  // back to Chromium. That is precisely the documented reason never to trust a
  // Chromium-only measurement for an iOS surface — so the law is mechanical now.
  // If a bulk-rendered element genuinely needs one, it joins this list knowingly.
  // Scoped to the case that actually bit: a filter on a container of DRAWN ART
  // (an inline SVG), rendered by the hundred. A `drop-shadow` on a small glyph is
  // a different animal — `.tile__badge` puts one on a 1.25rem ⭐ and has been
  // green in CI for dozens of runs — and a checker that flags proven-fine design
  // is one nobody reads, so it is allowlisted with that reason rather than the
  // law being watered down.
  const ART_BULK = ["sticker-slot__art", "find__dot--art", "art-fill", "choice__art", "tile__art"];
  const FILTER_OK = ["tile__badge"];   // small text glyph, not an SVG subtree
  for (const file of ["styles/main.css", "styles/td.css"]) {
    const body = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const rule of body.split("}")) {
      const parts = rule.split("{");
      if (parts.length < 2) continue;
      const sel = parts[0], decls = parts[1] || "";
      if (!/(^|[^-a-z])(-webkit-)?filter\s*:\s*(?!none)/.test(decls)) continue;
      if (FILTER_OK.some((ok) => sel.indexOf(ok) >= 0)) continue;
      const hit = ART_BULK.find((b) => sel.indexOf(b) >= 0);
      assert.ok(!hit,
        `${file}: "${sel.trim()}" wraps drawn SVG art rendered in bulk and declares a filter — 200 filtered subtrees is a WebKit rasterization cliff a Chromium-only local run cannot see (it stalled CI for an hour while passing locally in 17s). Use opacity/colour instead.`);
    }
  }
  // Safari 14.0 also lacks the `inset:` shorthand (14.1) — longhands only.
  for (const file of ["styles/main.css", "styles/td.css"]) {
    const body = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(!/[^-a-z]inset\s*:/.test(body), `${file}: use top/right/bottom/left longhands, never the inset: shorthand (dropped on iOS 14.2)`);
  }
  // A full-screen MODAL SCRIM must be `position: fixed`, never `absolute`.
  // Absolute positions it against its host, and a host screen is as tall as its
  // content — the fort home grew to ~1250px when World 4 became reachable, which
  // centred every fort dialog hundreds of pixels below the fold. The signature of
  // a scrim is: all four offsets zeroed, flex-centred, and a modal z-index — an
  // in-stage game overlay never sets one that high, so it stays exempt.
  for (const file of ["styles/main.css", "styles/td.css"]) {
    const body = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const chunk of body.split("}")) {
      const sel = (chunk.split("{")[0] || "").trim();
      const decls = chunk.split("{").pop() || "";
      if (!/top:\s*0/.test(decls) || !/right:\s*0/.test(decls) || !/bottom:\s*0/.test(decls) || !/left:\s*0/.test(decls)) continue;
      if (!/display:\s*flex/.test(decls) || !/align-items:\s*center/.test(decls)) continue;
      const z = (decls.match(/z-index:\s*(\d+)/) || [])[1];
      if (!z || Number(z) < 20) continue;
      assert.match(decls, /position:\s*fixed/,
        `${file}: "${sel}" is a full-screen modal scrim (z-index ${z}) — it must be position: fixed, or it centres on its host screen instead of the viewport`);
    }
  }
  assert.match(css, /env\(safe-area-inset/, "respect the notch");
  assert.match(css, /-webkit-backdrop-filter/, "Safari needs -webkit-backdrop-filter");
  assert.match(css, /touch-action:\s*manipulation/, "prevent double-tap zoom");
  assert.match(css, /-webkit-tap-highlight-color/, "remove the iOS tap highlight");
  // THE OTHER HALF of "the page must not move under a thumb". `touch-action`
  // stops the double-tap zoom but nothing else: the rubber-band bounce, and
  // pull-to-refresh (which can RELOAD the page mid-round and drop it), and
  // scroll CHAINING out of an inner scroller onto the page behind an open
  // dialog. `overscroll-behavior: none` on the root kills all three and cannot
  // touch pinch-zoom, so the deliberate "stop the ACCIDENTAL zoom, never ban
  // zooming" accessibility choice is preserved.
  {
    // There is more than one `html, body` rule, so ask whether ANY of them
    // declares it rather than trusting the first match.
    const roots = css.split("}").filter((r) => /(^|[\s;*/])html\s*,\s*body\s*\{/.test(r + "{"));
    assert.ok(roots.length, "found the html, body rule(s)");
    assert.ok(roots.some((r) => /overscroll-behavior:\s*none/.test(r)),
      "html, body must set overscroll-behavior: none — otherwise a drag past the top or bottom rubber-bands the page, and pull-to-refresh can reload mid-round");
  }
  // …and every INNER scroller must contain its own overscroll, or reaching its
  // end hands the rest of the gesture to the page and slides the whole screen
  // behind the dialog you are reading.
  //
  // SCOPE: this reads SHEETS, not the two stylesheets it was written against —
  // a page's own inline <style> is a stylesheet nothing was scanning, and Word
  // Cards HAS an inner scroller (#menu), so the law's subject is genuinely
  // present rather than hypothetical. That is the test the animated-background
  // widening had to pass, and it is why FIVE sibling clauses in this file were
  // measured and deliberately LEFT at main+td: the dvh-twin and `inset:` laws
  // are already covered for pages by "every shipped PAGE obeys the iOS 14.2
  // floors" (a near-duplicate is noise, not coverage), while the bulk-art
  // `filter` ban is keyed on Josh-world class names, the modal-scrim check
  // needs a modal z-index no page sets, and no page has an absolutely-
  // positioned pseudo — so widening any of those adds a clause that cannot
  // fail. Measured clean here too, so this one is coverage, not a fix.
  let scrollers = 0;
  for (const [file, raw] of SHEETS) {
    const body = raw.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const rule of body.split("}")) {
      const parts = rule.split("{");
      if (parts.length < 2) continue;
      const sel = parts[0], decls = parts[1] || "";
      if (!/overflow-y:\s*(auto|scroll)/.test(decls)) continue;
      scrollers += 1;
      assert.match(decls, /overscroll-behavior:\s*contain/,
        `${file}: "${sel.trim()}" scrolls internally, so it must also declare overscroll-behavior: contain — otherwise scrolling to its end drags the page behind it`);
    }
  }
  // This law is CONDITIONAL ("if a scroller exists…"), so it fails OPEN: a
  // regex that stops matching leaves it green with nothing checked. 4 today
  // (.buddyc__box, both .td-overlay__box variants, #menu), so the floor
  // separates working from silent without sitting on the value.
  assert.ok(scrollers >= 3, `only ${scrollers} inner scrollers found — the scan failed OPEN`);
});

test("an absolutely-positioned ::after has a POSITIONED parent, and new animations honour reduced motion", () => {
  // (1) An absolutely-positioned pseudo-element on a STATIC parent escapes to the
  //     nearest positioned ancestor — the same class of bug as the .td-overlay
  //     absolute-vs-fixed finding, where a scrim centred on its host screen
  //     instead of the viewport. The sort bin's drop-lip is the first pseudo in
  //     the app to rely on this, so make it a law rather than a one-off.
  // (2) RULE 5: every new keyframe must be listed in the reduced-motion block.
  //     The repo already disables .win-hero / .mascot--cheer / .sticker-slot.plop
  //     there; an animation that skips it is a regression, not an oversight.
  for (const file of ["styles/main.css", "styles/td.css"]) {
    const body = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = body.split("}");
    for (let i = 0; i < rules.length; i++) {
      const parts = rules[i].split("{");
      if (parts.length < 2) continue;
      const sel = parts[0].trim(), decls = parts[1] || "";
      const m = /^(.*?)::(after|before)$/.exec(sel.split(",")[0].trim());
      if (!m || !/position:\s*absolute/.test(decls)) continue;
      const parent = m[1].trim();
      const parentRule = rules.find((r) => {
        const p2 = r.split("{");
        return p2.length > 1 && p2[0].split(",").some((x) => x.trim() === parent);
      });
      assert.ok(parentRule && /position:\s*(relative|absolute|fixed|sticky)/.test(parentRule.split("{")[1] || ""),
        `${file}: "${sel}" is absolutely positioned, so "${parent}" must be positioned too — otherwise the pseudo escapes to the nearest positioned ancestor and lands somewhere else entirely`);
    }
  }
  // Every @keyframes must be reachable from its own stylesheet's
  // reduced-motion block through at least one selector that uses it.
  //
  // SCOPE. This read `styles/main.css` ONLY — so `styles/td.css`'s four fort
  // animations (td-bump / td-shake / td-bannerpop / td-toastpop) were never
  // audited by the very law written to stop an animation shipping ungated.
  // All four happen to comply, so this was a latent hole rather than a live
  // defect, but a FIFTH fort animation could ship with no off switch and
  // nothing would notice. That is the fifth instance of the class this repo
  // keeps paying for — the flex-gap law guarded only main.css, the VS16 scan
  // hand-listed nine files, the live-verify probe hit only index.html,
  // FIELD_TRAIT hand-listed twelve fields, the overlay audit hand-listed six
  // dialogs. When a list can go stale, derive it.
  // …and SIXTH: a page's INLINE <style> is a stylesheet nothing was scanning
  // either. The population is the module-level SHEETS owner, which keeps each
  // source PER FILE for the reason stated there — this law is a per-file
  // property ("nothing in THAT file's reduced-motion block turns it off"), so
  // pageCss() would let a keyframe in one file be gated by another.
  let kfChecked = 0;
  // Collect the CONTENTS of every reduced-motion at-rule, not a slice from the
  // first one. main.css keeps a single block at the end, so slicing worked
  // there by luck; td.css puts an off switch inline beside each animation, so
  // a slice-to-end swallows the rest of the file and matches the animation's
  // OWN normal rule — the check then cannot fail. (Proven: deleting
  // td-toastpop's off switch left the slice version green.)
  const reducedBlocks = (css) => {
    let out = "";
    // WHITESPACE-TOLERANT, not a literal. `prefers-reduced-motion:reduce` with
    // no space is valid CSS and the literal needle could not see it — so the
    // law reported "nothing turns it off" about a page that gates correctly.
    // Found by widening the scope; a scan's own PATTERN is part of the scan.
    const needle = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/g;
    let hit;
    while ((hit = needle.exec(css))) {
      const i = hit.index;
      const open = css.indexOf("{", i);
      if (open < 0) break;
      let depth = 0, j = open;
      for (; j < css.length; j++) {
        if (css[j] === "{") depth++;
        else if (css[j] === "}") { depth--; if (!depth) break; }
      }
      out += css.slice(open, j) + "\n";
      needle.lastIndex = j;
    }
    return out;
  };
  for (const [sheet, css] of SHEETS) {
    if (!css.trim()) continue;                          // a page with no inline CSS
    const reduced = reducedBlocks(css);
    for (const kf of (css.match(/@keyframes\s+([\w-]+)/g) || []).map((k) => k.split(/\s+/)[1])) {
      const users = (css.match(new RegExp("[^{}]+\\{[^{}]*animation[^;}]*" + kf + "\\b[^;}]*", "g")) || [])
        .map((r) => r.split("{")[0].trim()).filter(Boolean);
      if (!users.length) continue;                       // an unused keyframe animates nothing
      const named = users.some((sel) => sel.split(",").some((one) => {
        const cls = (one.trim().match(/\.[\w-]+/g) || []).pop();
        return cls && reduced.indexOf(cls) >= 0;
      }));
      assert.ok(named, `${sheet}: @keyframes ${kf} animates ${users.join(" / ")} but nothing in that file's prefers-reduced-motion block turns it off`);
      kfChecked += 1;
    }
  }
  // …and the sweep is not vacuous — the fort's own animations must be among
  // what it checked, or a refactor that moved them elsewhere would silently
  // shrink the scan back to one file.
  assert.ok(kfChecked >= 30, `only ${kfChecked} animated keyframes were checked across ${SHEETS.map((x) => x[0]).join(" + ")}`);
  assert.ok(/@keyframes\s+td-/.test(read("styles/td.css")), "the fort stylesheet must be in the scan's scope");
  const css = read("styles/main.css");   // the tile-gradient law below is Josh's world only
  // A gradient with a TRANSLUCENT stop, laid on a tile with the `background`
  // SHORTHAND, resets background-color to transparent — so that stop composites
  // over whatever is behind the tile, which is the page gradient. That cost
  // Josh's category colours their constancy (the same white label measured
  // #586c71 on one tile and #765d5d on another purely from vertical position)
  // and it wiped 华丽's colours out entirely, because a later cream rule at
  // equal specificity simply won. An OPAQUE gradient is safe and stays exempt.
  for (const chunk of css.replace(/\/\*[\s\S]*?\*\//g, "").split("}")) {
    const sel = (chunk.split("{")[0] || "").trim();
    const decls = chunk.split("{").pop() || "";
    if (!/\.tile--/.test(sel) || /\.tile__/.test(sel)) continue; // the card, not its label pill
    const grad = (decls.match(/gradient\([^;]*/) || [])[0];
    if (!grad || !/rgba\([^)]*,\s*0?\.\d+\s*\)|\btransparent\b/.test(grad)) continue;
    assert.ok(/background-color\s*:/.test(decls),
      `main.css: "${sel}" paints a gradient with a TRANSLUCENT stop on a tile — declare background-color and background-image as LONGHANDS, never the \`background\` shorthand, or that stop composites over the page gradient and the tile's colour drifts with its position`);
  }
  // 华丽's page is a gradient that ENDS in gold, and cream ink can never pass
  // AA on that end (L(#ffe9b0) = 0.827 needs a background luminance <= 0.145;
  // the gold is 0.423). So a cream run in her world must carry its own plate.
  // Measured before the plate landed: .music__hint 2.02:1, .hl-calmlabel
  // 3.44:1, .hl-diffvs 4.40:1 — all simply labels that sat low on the page.
  // The exemption is a cream run whose ANCESTOR carries the plate — it must
  // NAME that ancestor rule, and that rule is then checked for a real
  // background, so the list cannot become a dumping ground.
  const PLATED_BY = {
    "body.hl-mode .brand": "body.hl-mode .topbar", // 10.39:1 on the bar's own plum plate
  };
  const hlBlock = css.slice(css.indexOf("华丽的世界")).replace(/\/\*[\s\S]*?\*\//g, "");
  const hlRules = hlBlock.split("}").map((c) => [(c.split("{")[0] || "").trim(), c.split("{").pop() || ""]);
  const remIsLarge = (decls) => {
    const m = /font-size:\s*(?:clamp\(\s*)?([\d.]+)rem/.exec(decls);
    if (!m) return false;                              // no size here — assume body text
    const px = parseFloat(m[1]) * 16;
    const bold = (parseInt((/font-weight:\s*(\d+)/.exec(decls) || [])[1], 10) || 400) >= 700;
    return px >= 24 || (px >= 18.66 && bold);          // WCAG "large text" — a 3.0 bar
  };
  for (const [sel, decls] of hlRules) {
    if (!/color:\s*(#ffe9b0|#fff8ec)\b/i.test(decls)) continue;
    if (/background/.test(decls)) continue;
    if (remIsLarge(decls)) continue;                   // 3.0 bar, and measured clear
    const host = PLATED_BY[sel];
    assert.ok(host,
      `main.css: "${sel}" paints cream text inside 华丽's world with no background of its own — on the gold end of her page gradient that can never reach AA. Give it the shared dark plate, or add it to PLATED_BY naming the ancestor that plates it.`);
    const hostRule = hlRules.find(([s]) => s === host);
    assert.ok(hostRule && /background/.test(hostRule[1]),
      `main.css: "${sel}" is exempted because "${host}" plates it — but "${host}" declares no background`);
  }
});

test("the fort's ⚙️ Toy Energy actually says what it is", () => {
  // Shipped as a bare gear numeral in the HUD, on every ability button and in
  // the guide's cost lines — and NOTHING in the app ever named it. The owner's
  // first question on seeing it was "what does the gear mean?", which is the
  // same defect TD-12 fixed for the abilities, whose names lived only inside an
  // aria-label. A symbol the player cannot decode is a mechanic they cannot plan
  // around, which is the entire reason this resource exists.
  const ui = read("scripts/td-ui.js");
  assert.match(ui, /td-hud__charge"[^>]*title="[^"]*Toy Energy/i,
    "the HUD's ⚙️ chip must name Toy Energy on hover");
  assert.match(ui, /setAttribute\("aria-label", *\(state\.charge[^)]*\)[^;]*toy energy/i,
    "…and to a screen reader, with the live value");
  // Sliced on the SECTION MARKERS, not on prose. This used to bound the region
  // with two sentences from the copy, so a wording edit silently made both
  // indexOf calls -1 and the region the empty string — a region bound must be
  // asserted to BE a region, and now it is one the contents row also derives
  // from, which cannot drift with a copy edit.
  const from = ui.indexOf('sec("🎒 Powers")'), to = ui.indexOf('sec("▶ Waves")');
  assert.ok(from >= 0 && to > from, "the scan must find the Powers section to slice");
  const guide = ui.slice(from, to);
  assert.ok(guide.length > 200, `…and a real region, not an empty slice (${guide.length} chars)`);
  assert.match(guide, /Toy Energy/, "the guide's Powers section must define ⚙️, not just spend it");
  assert.match(guide, /RULES\.chargePerWave/, "…quoting the engine's own per-wave grant, never a re-typed number");
  assert.match(guide, /RULES\.chargeMax/, "…and its own cap");
});

test("tap targets are sized for little fingers (>= 75px)", () => {
  const css = read("styles/main.css");
  const m = css.match(/--tap:\s*(\d+)px/);
  assert.ok(m && Number(m[1]) >= 75, `--tap should be >= 75px, got ${m && m[1]}`);
  assert.match(css, /min-height:\s*var\(--tap\)/, "tappables should enforce the min tap height");
});

test("PWA: manifest, icons, and service worker are wired up", () => {
  const html = read("index.html");
  assert.match(html, /rel="manifest"/);
  assert.match(html, /rel="apple-touch-icon"/);
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.start_url);
  const sizes = (manifest.icons || []).map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(root, icon.src)), `missing icon ${icon.src}`);
});

test("PWA: every icon is the size it says, and the launch picture is his iPhone 17 Pro's own (iOS shows nothing at all for one that is a pixel off)", () => {
  const png = (f) => { const b = fs.readFileSync(path.join(root, f)); assert.equal(b.toString("latin1", 1, 4), "PNG", f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (const i of JSON.parse(read("manifest.webmanifest")).icons) assert.deepEqual(png(i.src).join("x"), i.sizes, i.src);
  assert.deepEqual(png("assets/apple-touch-icon.png"), [180, 180]);
  const m = /<link rel="apple-touch-startup-image" href="([^"]+)" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: portrait\)" \/>/.exec(read("index.html"));
  assert.ok(m, "the page names its launch picture");
  assert.deepEqual([+m[2], +m[3], +m[4]], [402, 874, 3], "for his phone");
  // a JPEG's size is in its start-of-frame marker
  const b = fs.readFileSync(path.join(root, m[1]));
  let at = 2;
  while (!(b[at] === 0xff && b[at + 1] >= 0xc0 && b[at + 1] <= 0xc2)) { assert.equal(b[at], 0xff, "a JPEG marker"); at += 2 + b.readUInt16BE(at + 2); }
  assert.deepEqual([b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)], [402 * 3, 874 * 3], m[1]);
  assert.ok(b.length < 400e3, "and light: " + b.length);
});

// ---------- Self-healing guardrails (each hard-won fix, enforced forever) ----------
// RULE 7: when a bug reveals a pattern, wire a guardrail so it can't come back in
// ANY existing game or ANY future one. These are those guardrails.

test("guardrail: games make sound only through the shared iOS-safe JoshAudio, and ask for it through their own api", () => {
  // The 'silent on iPad' bug came from a game constructing its own AudioContext
  // and scheduling a note before the async resume() resolved. The fix lives in
  // ONE place (audio.js JoshAudio.tone); no game may construct audio itself.
  for (const f of SCRIPTS) {
    if (!/scripts\/games-.*\.js$/.test(f)) continue;
    const src = read(f);
    assert.ok(!/new\s+[\w.]*AudioContext|webkitAudioContext/.test(src),
      `${f} references an AudioContext constructor — route sound through JoshAudio.tone()/unlock() (iOS-safe) instead`);
    // api.fx, api.play and api.tone are silent once he has left the game; JoshAudio's own are not
    const own = (src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1").match(/\b(A|JoshAudio)\.(tone|noise|play|winCue|goodCue|bumpCue)\s*\([^)]{0,40}/g) || []);
    assert.deepEqual(own, [], `${f} plays a sound past its api — use api.fx (what a thing does), api.play (an instrument he plays) or api.tone`);
  }
});

test("guardrail: JoshAudio.tone resumes the context BEFORE scheduling (iOS-safe)", () => {
  // Lock in the shape of the fix so a future refactor can't reintroduce
  // schedule-then-resume (which is silent on iOS).
  const a = read("scripts/audio.js");
  // (one owner, ready(): what it does with a speaker that is not ours is driven in sounds.test.js, "after a phone call")
  assert.match(a, /const again = \(p\) => p\.then\(\(\) => \{[^}]*\bfn\(\);/, "the sound starts when the promise is kept…");
  assert.match(a, /again\(c\.resume\(\)\); return;/, "…of resume(): BEFORE scheduling the note");
  assert.equal((a.match(/(?<!function )\bready\(c, /g) || []).length, 3, "a tone, a noise and a sound all start through ready()");
  assert.ok(/currentTime\s*\+\s*0?\.0/.test(a), "the note must be scheduled slightly in the FUTURE (never at a past time)");
  assert.ok(/JoshAudio\s*=\s*\{[^}]*\btone\b/.test(a.replace(/\s+/g, " ")), "JoshAudio must export tone()");
});

test("guardrail: a TURN is one message — a reply is heard in full, and only the child interrupts", async () => {
  // MEASURED 2026-09: say() cancelled before EVERY line, so a line followed by
  // another in the same synchronous turn never made a sound. Driving all 240
  // games with a speechSynthesis stub that models cancel found 594 lines killed
  // in the very turn that spoke them, in 192 games — the sorter's "It floats —
  // it's light and traps air." under the next round's prompt, "The opposite of
  // happy is sad!", every roundWin({say}) restatement before newRound() — and 49
  // more cut short mid-sentence by the game's OWN round-advance timer. Every
  // capture-the-strings test stayed green: a line PASSED to say() and a line
  // HEARD are different things. This drives the real audio.js against a stub
  // that records what reaches the engine, so each rule is proven on its own.
  const vm = require("node:vm");
  const log = [];
  const listeners = {};
  const synth = {
    cancel() { log.push("cancel"); },
    // (every line says its language; only the ones that are not English are worth a mark here)
    speak(u) { log.push((u.lang === "en-US" ? "" : "[" + (u.lang || "no language") + "] ") + u.text); },
  };
  function Utterance(t) { this.text = t; this.lang = ""; }
  const box = {
    localStorage: { getItem: () => "0", setItem() {} }, // sound ON
    speechSynthesis: synth, SpeechSynthesisUtterance: Utterance,
    addEventListener(type, fn, capture) { if (capture) listeners[type] = fn; },
    setTimeout, clearTimeout, queueMicrotask, Promise,
  };
  vm.createContext(box);
  vm.runInContext(read("scripts/audio.js"), box);
  const A = box.JoshAudio;
  const endOfTurn = () => new Promise((r) => setTimeout(r, 0)); // microtasks + the input flag's reset
  const tap = () => listeners.click();                          // what a real click's capture phase does
  const take = () => log.splice(0, log.length);

  assert.equal(typeof listeners.click, "function", "audio.js must watch INPUT events (capture phase) to tell a tap from a timer");
  for (const t of ["pointerdown", "keydown"]) assert.equal(typeof listeners[t], "function", `audio.js must also treat ${t} as the child acting`);

  // 1. A reply is ONE message: feedback, then the next question, both heard.
  tap();
  A.say("It floats — it's light and traps air.");
  A.say("Will it sink or float?");
  await endOfTurn();
  assert.deepEqual(take(), ["cancel", "It floats — it's light and traps air.", "Will it sink or float?"],
    "a line said in the same turn as another must be QUEUED behind it, never cancel it");

  // 1b. One tap can be answered by two listeners — two TURNS, because a real
  //     click runs a microtask checkpoint after each — and the second must not
  //     cut the first: a tap interrupts old speech once.
  tap();
  A.say("Hooray!");
  await Promise.resolve(); await Promise.resolve(); // the first listener's turn ends; same input event
  A.say("You found it!");
  await endOfTurn();
  assert.deepEqual(take(), ["cancel", "Hooray!", "You found it!"], "a tap must interrupt old speech ONCE, not once per listener");

  // 2. No line silently replaces another: a question and its target word are
  //    BOTH heard (the "give way" refinement dropped the question from 16 games).
  tap();
  A.say("What sound does it start with?");
  A.say("moon");
  await endOfTurn();
  assert.deepEqual(take(), ["cancel", "What sound does it start with?", "moon"],
    "no line may silently replace another said earlier in the same turn");

  // 3. The same words twice in one turn are said once — however punctuated…
  tap();
  A.say("Simon says: touch the hand!");
  A.say("Simon says, touch the hand!");
  A.say("Which letter is missing?");
  A.say("Which letter is missing from the train?");
  await endOfTurn();
  assert.deepEqual(take(), ["cancel", "Simon says: touch the hand!", "Which letter is missing?", "Which letter is missing from the train?"],
    "the same words twice in one turn must be said once — and different words must not be merged");

  // 4. The game's own TIMER never talks over what is still being said…
  A.say("That's an island — land with water all around!");
  await endOfTurn();
  A.say("Make a Lake! Tap the middle.");
  await endOfTurn();
  assert.deepEqual(take(), ["That's an island — land with water all around!", "Make a Lake! Tap the middle."],
    "a turn that did not start from INPUT must queue behind the speech still playing, not cancel it");

  // 5. …but the CHILD always can: a new tap interrupts whatever is still playing —
  //    and "the same words once" is per TURN, so a line may come back next tap.
  tap();
  A.say("Try again!");
  await endOfTurn();
  tap();
  A.say("Try again!");
  await endOfTurn();
  assert.deepEqual(take(), ["cancel", "Try again!", "cancel", "Try again!"],
    "a turn that starts from the child's input must interrupt old speech, and a line may be said again in a later turn");

  // 6. Each line keeps its own language, queued or not — and Chinese is compared
  //    as words too (its full-width punctuation is not a different sentence).
  tap();
  A.say("对！是兔！", { lang: "zh-CN" });
  A.say("对，是兔。", { lang: "zh-CN" });
  A.say("哪一个是生肖？", { lang: "zh-CN" });
  await endOfTurn();
  assert.deepEqual(take(), ["cancel", "[zh-CN] 对！是兔！", "[zh-CN] 哪一个是生肖？"],
    "a queued line keeps its language, and Chinese is compared as WORDS (a key that strips it to nothing merges every line)");

  // 6b. The game does not say a line again while it is still waiting or being said
  //     (a home opened twice in a moment greeted him twice: the robot heard it on
  //     GitHub, 2026-12-31). Once the voice has stopped, or if the CHILD asks, it does.
  synth.speaking = true;
  A.say("Pick a page to color!"); await endOfTurn();
  A.say("Pick a page to color!"); await endOfTurn();
  A.say("Pick a door!"); await endOfTurn();
  assert.deepEqual(take(), ["Pick a page to color!", "Pick a door!"], "one greeting, however often the home was opened, and another line still waits its place");
  synth.speaking = false; // (the router stops the voice when he goes somewhere)
  A.say("Pick a page to color!"); await endOfTurn();
  assert.deepEqual(take(), ["Pick a page to color!"], "stopped before it was heard: it is said");
  synth.speaking = true;
  tap(); A.say("Pick a page to color!"); await endOfTurn();
  assert.deepEqual(take(), ["cancel", "Pick a page to color!"], "he asked to hear it again: he does");
  synth.speaking = false;

  // 7. Muted is silent, whatever the turn.
  A.setMuted(true);
  tap(); A.say("anything"); A.say("at all");
  await endOfTurn();
  assert.deepEqual(take(), [], "sound OFF must stay silent");

  assert.equal(typeof A.lineKey, "function", "JoshAudio must export lineKey — the ONE owner of 'these are the same words', which the e2e walk compares through");
  // …and nothing but audio.js (plus the router's navigation cancel) may drive
  // the speech engine, or a script can cancel its own reply again.
  for (const f of SCRIPTS) {
    if (f === "scripts/audio.js") continue;
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const uses = src.match(/speechSynthesis\.(speak|cancel)\(/g) || [];
    const allowed = f === "scripts/main.js" ? 1 : 0;
    assert.ok(uses.length <= allowed,
      `${f} calls speechSynthesis directly ${uses.length}x — speak through JoshAudio.say, the ONE owner of speech turns`);
  }
});

test("guardrail: a round SPEAKS one line — setPrompt carries it, never speak() then say()", () => {
  // Found with the speech-turn fix (2026-09). While say() cancelled before every
  // line only the LAST line of a turn was ever heard, so 87 call sites in 87
  // games had been written `setPrompt(q); speak(); say(q2)` — 73 of them saying
  // a specific question after a generic one, 14 saying the SAME words twice.
  // Once a turn's lines are queued, that says the question twice. The rule now:
  // a round's one spoken line is setPrompt's 3rd argument (`spoken`), which is
  // also exactly what 👂 "hear it again" replays. The dedupe in audio.js merges a
  // literal repeat at runtime, but code that relies on it cannot be read, so the
  // idiom itself is banned. ONE exception is named with its reason, and it must
  // still exist — an allowance nothing uses is how a carve-out rots into a hole.
  const ALLOW = {
    "hl-menu": "记菜单 says the menu once, and the menu must NOT be what 👂 repeats during recall, or the memory game answers itself",
  };
  const games = SCRIPTS.filter((f) => /^scripts\/games-.*\.js$/.test(f));
  assert.ok(games.length >= 10, `the scan must find the game scripts (saw ${games.length})`);
  const hits = {};
  for (const f of games) {
    const src = read(f);
    // speak() then say(), with only whitespace or // comment lines between.
    for (const m of src.matchAll(/api\.speak\(\);(?:\s|\/\/[^\n]*\n)*api\.say\(/g)) {
      const ids = [...src.slice(0, m.index).matchAll(/\bid:\s*"([^"]+)"/g)];
      const id = ids.length ? ids[ids.length - 1][1] : "?";
      const line = src.slice(0, m.index).split("\n").length;
      (hits[id] = hits[id] || []).push(`${f}:${line}`);
    }
  }
  const bad = Object.entries(hits).filter(([id]) => !ALLOW[id]);
  assert.deepEqual(bad, [],
    `a game says TWO lines where it means one — setPrompt(caption, icons, spoken) then speak(), never speak() then say(): ${bad.map(([id, at]) => id + " @ " + at.join(",")).join(" | ")}`);
  for (const id of Object.keys(ALLOW)) {
    assert.ok(hits[id], `the allowance for "${id}" no longer matches any code — delete it rather than leave a dead exception`);
  }
});

test("guardrail: every answer is a CLICK — the one event the hammer's echo guard hears", () => {
  // framework.js swallows a finger's ECHO (the second tap a four-year-old makes
  // for every tap he means) in ONE capture-phase `click` listener on the game
  // screen — see ECHO_MS. That protects every game only while every game
  // ANSWERS on click: a game that answered on pointerdown or touchstart would
  // take the echo straight past the guard, and the four rules would be dead
  // code for it. The one pointer listener a game may carry is the one-shot audio
  // WARM-UP (iOS will not play until a gesture has resumed the context), which
  // answers nothing. Derived from the page's own game scripts, so a new games
  // file is covered the day it is loaded.
  const games = SCRIPTS.filter((f) => /^scripts\/games-.*\.js$/.test(f));
  assert.ok(games.length >= 10, `the scan must find the game scripts (saw ${games.length})`);
  const EVENT = /(?:pointer|touch|mouse)(?:down|up|start|end|move|over|out|enter|leave|cancel)/;
  const WARM = /^addEventListener\("pointerdown", function warm\(\) \{ if \((?:A && )?A\.unlock\) A\.unlock\(\); \w+\.removeEventListener\("pointerdown", warm\); \}, \{ once: true \}\)/;
  const bad = [];
  let warm = 0;
  for (const f of games) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const m of src.matchAll(new RegExp(`addEventListener\\(\\s*["'](${EVENT.source})["']`, "g"))) {
      if (WARM.test(src.slice(m.index))) { warm += 1; continue; }
      bad.push(`${f}:${src.slice(0, m.index).split("\n").length} listens for "${m[1]}"`);
    }
    // el()'s props turn `onpointerdown: fn` into a listener too
    for (const m of src.matchAll(new RegExp(`\\bon(${EVENT.source})\\s*[:=]`, "g"))) {
      bad.push(`${f}:${src.slice(0, m.index).split("\n").length} sets on${m[1]}`);
    }
  }
  assert.deepEqual(bad, [],
    "a game answers on an event the echo guard never sees — answer on `click` (framework.js catches the hammer's echo there):\n" + bad.join("\n"));
  assert.ok(warm >= 3, `the scan must recognise the audio warm-up listeners it exempts (saw ${warm}) — or it is matching nothing`);
});

test("guardrail: the app's two echo guards agree on what a finger is", () => {
  // Josh's games are guarded by framework.js; Word Cards, which loads no
  // framework, carries its own. Two copies of one definition drift — within a
  // day of shipping, the page exempted keyboard activations and the framework
  // did not. They are held to ONE window and the same two exemptions: a
  // synthetic click (isTrusted) and a keyboard activation (detail 0) are never a
  // finger's echo.
  const fw = read("scripts/framework.js").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
  const wc = read("wordcards.html").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|<!--[\s\S]*?-->/g, "");
  const ms = (src) => { const m = src.match(/ECHO_MS\s*=\s*(\d+)/); return m && +m[1]; };
  assert.ok(ms(fw) > 0 && ms(wc) > 0, "both guards declare ECHO_MS");
  assert.equal(ms(wc), ms(fw), "Word Cards and the framework must use the SAME echo window");
  // …and the page's rule 2 must know what was ON SCREEN when the tap it echoes
  // began. It read "#menu, #deck, #write, #match" (a list), then "another
  // .wrap" (screens only) — and 新字 swaps its ▶ for three answers on the SAME
  // screen, where "another screen" cannot see the echo land. So it asks the
  // page what was painted, every time: a control with no box was not there.
  assert.match(wc, /getClientRects\(\)\.length/,
    "wordcards.html: the echo guard must DERIVE what was on screen at the first tap, never a list");
  assert.match(wc, /!lastTap\.seen\.has\(control\)/,
    "wordcards.html: rule 2 must ask whether the control was on screen when the first tap began");
  assert.doesNotMatch(wc, /closest\("#menu, #deck/, "wordcards.html: the hand-written screen list is back");
  for (const [name, src] of [["framework.js", fw], ["wordcards.html", wc]]) {
    assert.match(src, /isTrusted/, `${name}: a synthetic click is code, never a finger — the guard must check isTrusted`);
    assert.match(src, /\.detail\s*(?:===|!==)\s*0/, `${name}: a keyboard activation (detail 0) is deliberate — the guard must exempt it`);
  }
});

test("guardrail: a round ends through api.nextRound — never a game's own timer", () => {
  // MEASURED 2026-09: 39 timers in the game files ended a round — they called
  // newRound(), api.roundWin() or api.win() a beat after the answer — and
  // through that beat the answered board stayed live: 23 games said "try
  // again" to a deliberate tap on it, 15 left the winning answer flagged for
  // the harness, and 🏠 inside the beat either ran the next round on a hidden
  // screen (a raw setTimeout) or stranded him on the answered board when he came
  // back (an api.later, which navigation cancels and nothing re-ran).
  // framework.js now owns a round's end: api.nextRound(fn, ms) closes the board
  // and survives navigation, and api.win({ after }) is a win after a beat,
  // recorded at the tap. This pins the other half: no game's own timer —
  // setTimeout or api.later, an inline callback or a named function it resolves
  // to — may end a round. A handler the timer only REGISTERS (Who Hid?'s line-up
  // builds chips whose clicks end the round) runs on the child's tap, not the
  // timer's, so it is not the timer ending anything. Derived from the page's own
  // game scripts; the browser half (e2e) proves the behaviour on every game.
  const games = SCRIPTS.filter((f) => /^scripts\/games-.*\.js$/.test(f));
  assert.ok(games.length >= 10, `the scan must find the game scripts (saw ${games.length})`);
  const ENDS = /\bnewRound\s*\(|\bapi\.(?:roundWin|win)\s*\(/;
  // comments and string contents blanked, every offset kept (so a brace or a
  // "newRound(" inside a string or a comment can never count)
  const mask = (src) => {
    let out = "", i = 0;
    while (i < src.length) {
      const c = src[i], d = src[i + 1];
      if (c === "/" && d === "/") { while (i < src.length && src[i] !== "\n") { out += " "; i++; } continue; }
      if (c === "/" && d === "*") { while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) { out += src[i] === "\n" ? "\n" : " "; i++; } out += "  "; i += 2; continue; }
      if (c === '"' || c === "'" || c === "`") {
        out += c; i++;
        while (i < src.length && src[i] !== c) { if (src[i] === "\\") { out += "  "; i += 2; continue; } out += src[i] === "\n" ? "\n" : "_"; i++; }
        out += c; i++; continue;
      }
      out += c; i++;
    }
    return out;
  };
  const shut = (s, open) => { // index of the bracket that closes s[open]
    let depth = 0;
    for (let i = open; i < s.length; i++) {
      if (s[i] === "(" || s[i] === "{") depth++;
      else if (s[i] === ")" || s[i] === "}") { depth--; if (depth === 0) return i; }
    }
    return s.length;
  };
  const handlersOut = (s) => { // blank every handler the timer merely registers
    let out = s;
    for (const m of s.matchAll(/addEventListener\(/g)) {
      const o = m.index + m[0].length - 1, c = shut(s, o);
      out = out.slice(0, o) + " ".repeat(c - o + 1) + out.slice(c + 1);
    }
    return out;
  };
  const bad = [];
  let timers = 0, named = 0, registers = 0;
  for (const f of games) {
    const raw = read(f), s = mask(raw);
    const blocks = [...s.matchAll(/(?:\bF\.register|\breg)\(/g)].map((m) => { const o = m.index + m[0].length - 1; return [o, shut(s, o)]; });
    // …nor in the very tap that answered it: then he never sees what he got
    // right (about 130 games did, until 2026-12)
    for (const m of s.matchAll(/\bapi\.roundWin\([^;]*\);\s*newRound\s*\(/g)) bad.push(`${f}:${raw.slice(0, m.index).split("\n").length} the next round begins in the same tap — api.nextRound(newRound)`);
    for (const m of s.matchAll(/\b(setTimeout|api\.later)\(/g)) {
      timers += 1;
      const open = m.index + m[0].length - 1, args = s.slice(open + 1, shut(s, open));
      const at = `${f}:${raw.slice(0, m.index).split("\n").length}`;
      const id = /^\s*([A-Za-z_$][\w$]*)\s*,/.exec(args);
      let body = args;
      if (id) {
        named += 1;
        if (id[1] === "newRound") { bad.push(`${at} ${m[1]}(newRound, …)`); continue; }
        // a named callback resolves inside its OWN game (many games share names)
        const blk = blocks.find(([a, b]) => a < m.index && m.index < b);
        const scope = blk ? s.slice(blk[0], blk[1]) : s;
        const fm = new RegExp("\\bfunction\\s+" + id[1].replace(/\$/g, "\\$") + "\\s*\\(").exec(scope);
        if (!fm) continue;
        const fo = scope.indexOf("{", fm.index);
        body = scope.slice(fo, shut(scope, fo) + 1);
      }
      if (ENDS.test(handlersOut(body))) bad.push(`${at} ${raw.slice(m.index, m.index + 80).replace(/\s+/g, " ")}`);
      else if (ENDS.test(body)) registers += 1;
    }
  }
  assert.deepEqual(bad, [],
    "a game's own timer ends a round, so the answered board stays live through the beat — end it with api.nextRound(fn, ms), or a win after a beat with api.win({ after: ms }):\n" + bad.join("\n"));
  assert.ok(timers >= 20, `the scan must find the games' timers (saw ${timers}) — or it is matching nothing`);
  assert.ok(named >= 2, `the scan must resolve NAMED timer callbacks too (saw ${named})`);
  // the carve-out must still match real code, or it is a hole nobody can see
  assert.ok(registers >= 1, "the scan must still meet a timer that only REGISTERS a round-ending handler (Who Hid?'s line-up) — or the exemption guards nothing");
});

test("guardrail: [hidden] has ONE owner, and it beats every display rule", () => {
  // The UA's [hidden]{display:none} is an author-overridable DEFAULT, so any
  // class that sets `display` silently UN-HIDES an element a game hid:
  // `.choices` (grid) kept Who Hid?'s and Mix It!'s previous-round chips on
  // screen — the old correct one still flagged, so a tap during the next
  // round's line-up counted a round nobody had asked — `.hl-grid3` showed
  // 记菜单's dishes while she was memorising the menu, and `.truck__lever`
  // showed a dead DUMP lever from the start. Fourteen per-class `.x[hidden]`
  // patches had covered the classes somebody noticed. This pins the ONE rule
  // that makes [hidden] mean hidden; the browser half (e2e: every game at open
  // and at its win, every nav screen, the fort) proves no hidden element has a
  // box.
  const strip = (c) => c.replace(/\/\*[\s\S]*?\*\//g, "");
  const main = strip(read("styles/main.css"));
  const m = main.match(/(^|[}\s])\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/);
  assert.ok(m, "main.css must declare `[hidden] { display: none !important; }` — without !important, any later `display` rule beats it");
  const upTo = main.slice(0, m.index + m[1].length);
  assert.equal((upTo.match(/\{/g) || []).length - (upTo.match(/\}/g) || []).length, 0,
    "the [hidden] rule must be TOP-LEVEL — inside a media query it would only hold at some sizes");
  // …and it is the only one. A per-class `.x[hidden] { display: none }` is how
  // the defect survived: it fixes the class somebody noticed and leaves every
  // other class that sets `display` exactly as broken.
  const patches = [];
  for (const [sheet, raw] of SHEETS) {
    for (const r of strip(raw).matchAll(/([^{}@;]+)\{([^{}]*)\}/g)) {
      const sels = r[1].split(",").map((x) => x.trim());
      if (sels.some((x) => /[^\s(,]\[hidden\]/.test(x)) && /display:\s*none/.test(r[2])) patches.push(sheet + ": " + r[1].trim());
    }
  }
  assert.deepEqual(patches, [], "the global rule owns [hidden] — a per-class patch is redundant and is how this defect hid: " + patches.join(" | "));
});

test("guardrail: the every-game harness drives the contract with a DOM click", () => {
  // A coordinate (force) click misses under CPU load when a field reflows mid-tap
  // (big-red-one got stuck). The contract test must dispatch a DOM el.click().
  const e2e = read("tests/e2e.test.js");
  assert.ok(/\.evaluate\(\s*\(el\)\s*=>\s*el\.click\(\)\s*\)/.test(e2e),
    "the every-game loop must drive taps via a DOM el.click() (load-immune), not a coordinate click");
});

test("guardrail: no game splices a hard-coded 'a'/'an' before a dynamic word", () => {
  // 'Make a " + name' rendered "Make a Island". The fix is L.article(word), which
  // picks a/an by sound. Forbid the antipattern everywhere so it can't come back:
  // a string literal ending in "a "/"an " immediately concatenated with a value.
  const bad = /["'](?:a|an) ["']\s*\+/i;
  for (const f of SCRIPTS) {
    if (!/scripts\/games-.*\.js$/.test(f)) continue;
    const src = read(f);
    assert.ok(!bad.test(src),
      `${f} concatenates a fixed article before a word (reads "a Island") — use JoshLogic.article(word) instead`);
  }
});

test("guardrail: game screens fill the viewport and centre the play (no dead bottom half)", () => {
  // A#1: the engagement fix — games were stranded in the top third. Lock the
  // mechanism so a refactor can't silently bring back the empty bottom half.
  const css = read("styles/main.css").replace(/\s+/g, " ");
  assert.ok(/body\.in-game \{ display: flex/.test(css),
    "body.in-game must become a flex column so the open game fills the viewport");
  assert.ok(/justify-content: safe center/.test(css),
    "the stage must centre its content with `safe center` (fills the dead space, never clips tall games)");
  // Hidden screens are covered by the ONE global [hidden] rule now (it used to
  // be a `.screen[hidden]` patch — see the [hidden] guardrail): assert the
  // property, not the class it was first patched on.
  assert.ok(/(^|[\s}])\[hidden\] \{ display: none !important/.test(css),
    "hidden screens must stay display:none !important so the game-screen flex rule can't reveal them — the global [hidden] rule owns this");
});

test("guardrail: the framework exposes the reactive mascot and wires its reactions", () => {
  // A#2: any game can opt into a buddy that reacts to taps. Keep the hook wired.
  const fw = read("scripts/framework.js");
  assert.ok(/mascot\s*\(/.test(fw), "framework must expose api.mascot()");
  assert.ok(/reactMascot\(["']cheer["']\)/.test(fw), "win/roundWin must cheer the mascot");
  assert.ok(/reactMascot\(["']wiggle["']\)/.test(fw), "tryAgain must wiggle the mascot");
});

test("guardrail: win/round/try-again play mute-gated audio cues (silent-play feedback)", () => {
  // Wins were visually rich but SILENT. The confirming tone / win jingle / gentle
  // bump are centralized in audio.js (mute-gated so 'sound off' truly silences
  // them) and fired from the framework, so every game inherits sound feedback.
  const a = read("scripts/audio.js");
  assert.ok(/winCue/.test(a) && /goodCue/.test(a) && /bumpCue/.test(a), "audio.js must expose win/good/bump cues");
  assert.ok(/if \(muted\) return/.test(a), "celebration cues must be mute-gated (sound is OFF by default)");
  const fw = read("scripts/framework.js");
  assert.ok(/winCue/.test(fw), "framework win() must fire the win jingle");
  assert.ok(/goodCue/.test(fw), "framework roundWin() must fire a confirming cue");
  assert.ok(/bumpCue/.test(fw), "framework tryAgain() must fire a gentle (non-punishing) bump cue");
});

test("guardrail: the Sticker Book exists and josh-won progress has ONE owner", () => {
  // The reward layer + single-owner progress. josh-won-* state must live in
  // JoshProgress (stickers.js) so the ⭐ badge, the Sticker Book, the framework
  // win(), and the grown-ups reset can never drift apart.
  const st = read("scripts/stickers.js");
  assert.ok(/JoshProgress/.test(st) && /josh-won-/.test(st) && /removeItem/.test(st),
    "stickers.js (JoshProgress) must own reading/writing/clearing the josh-won-* flags");
  assert.ok(/JoshStickers/.test(st) && /artFor/.test(st),
    "stickers.js must expose JoshStickers.artFor for a deterministic sticker per game");
  const fw = read("scripts/framework.js");
  assert.ok(/JoshProgress/.test(fw) && /markWon/.test(fw),
    "framework win() must record the win via JoshProgress.markWon (single owner)");
  const m = read("scripts/main.js");
  assert.ok(/screen-stickers/.test(m) && /"stickers"/.test(m), "main.js must build + route the Sticker Book screen");
  assert.ok(/tile--stickers/.test(m) && /📖/.test(m), "the home screen needs a Sticker Book tile");
  assert.ok(/JoshProgress/.test(m), "main.js must read win-state through JoshProgress, not raw localStorage");
});

test("guardrail: the grown-ups reset gate exists and only 'reset' clears stars", () => {
  const m = read("scripts/main.js");
  assert.ok(/reset-stars/.test(m), "needs a grown-ups reset button");
  assert.ok(/dataset\.adult|data-adult/.test(m), "the gate must be marked adult-only (exempt from the kid ≥75px audit)");
  assert.ok(/josh-won-/.test(m) && /removeItem/.test(m), "clearStars() must remove the josh-won-* flags");
  assert.ok(/toLowerCase\(\)\s*===\s*["']reset["']/.test(m), "ONLY the word 'reset' (any case) may clear the stars");
});

test("guardrail: Gobble Hole's grown-ups reset asks the ONE parent gate, and wipes through the ONE owner", () => {
  // What unlocks a reset (only the word "reset"), how a wrong word shows and
  // how it confirms have ONE owner — JoshGate, in main.js. Josh's ⭐ reset and
  // Gobble Hole's ask through it, so a second copy can never drift from the
  // first (the fort's reset is an adult dialog in its own overlay system, and
  // is not this). Gobble Hole's WIPE has one owner too, resetProgress: the
  // grown-ups button and the test hook both call it, and it drops the run
  // parked in memory — leaving the play screen saves that run, so a wipe
  // that left it alive would put the old progress straight back. And it must
  // write FORCED: an ordinary write folds in what another tab stored since
  // (§20), so an unforced reset would fold every wiped ⭐ straight back in.
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const m = strip(read("scripts/main.js")), h = strip(read("scripts/hole-main.js"));
  assert.equal((m.match(/window\.JoshGate\s*=/g) || []).length, 1, "JoshGate is defined once, in main.js");
  assert.equal((m.match(/toLowerCase\(\)\s*===\s*["']reset["']/g) || []).length, 1, "the word is checked in ONE place");
  assert.equal((m.match(/className\s*=\s*["']gate["']/g) || []).length, 1, "ONE gate dialog is built");
  assert.match(m, /askGate\(\{[\s\S]*?clearStars\(\)/, "Josh's ⭐ reset asks through it");
  assert.match(h, /JoshGate[\s\S]{0,80}\.ask\(\{[\s\S]*?resetProgress\(\{\s*keepDemo:\s*true\s*\}\)/,
    "Gobble Hole's ⚙️ asks the shared gate, and its confirm goes through the one wipe");
  assert.ok(!/toLowerCase\(\)\s*===/.test(h), "Gobble Hole checks no word itself");
  assert.ok(!/["']gate(__[a-z]+)?["']/.test(h) && !/class=\\?["']gate/.test(h), "Gobble Hole builds no gate dialog of its own");
  assert.match(h, /id="hole-reset"[^>]*data-adult="1"/, "its button is marked adult-only");
  const at = h.indexOf("function resetProgress(");
  assert.ok(at > 0, "resetProgress exists");
  const body = h.slice(at, h.indexOf("\n  }\n", at));
  for (const want of ["save = freshSave()", "persist({ force: true })", "run = null", "stopLoop()", "paintDoors()"])
    assert.ok(body.includes(want), "resetProgress must do " + want);
  assert.match(h, /reset\(opts\)\s*\{\s*resetProgress\(\)/, "__HOLE.reset goes through the one wipe");
  assert.equal((h.match(/save = freshSave\(\)/g) || []).length, 1, "a fresh save is made in ONE place");
});

test("guardrail: the Color Book and Seek & Find grown-ups resets ask the ONE gate, wipe through ONE owner, and stamp a gen another tab takes", () => {
  // The owner (2026-11-25): both worlds need an adult-only reset. Same shape
  // as Gobble Hole's: the shared JoshGate (no word checked here, no dialog
  // built here), ONE wipe that the button and the test hook both call, and a
  // reset `gen` stamped past this tab's and the stored one — an ordinary
  // write folds ⭐ in as a max, so without it a second open tab would put
  // every wiped ⭐ straight back (Gobble Hole §22).
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const [file, id, hook] of [["scripts/color-main.js", "color-reset", "__COLOR"], ["scripts/seek-main.js", "seek-reset", "__SEEK"], ["scripts/jig-main.js", "jig-reset", "__JIG"], ["scripts/poopa-main.js", "poopa-reset", "__POOPA"]]) {
    const h = strip(read(file));
    assert.match(h, /JoshGate[\s\S]{0,80}\.ask\(\{[\s\S]*?resetProgress\(/, file + ": the ⚙️ asks the shared gate, and its confirm goes through the one wipe");
    assert.ok(!/toLowerCase\(\)\s*===/.test(h), file + " checks no word itself");
    assert.ok(!/["']gate(__[a-z]+)?["']/.test(h), file + " builds no gate dialog of its own");
    assert.match(h, new RegExp('id="' + id + '"[^>]*data-adult="1"'), file + ": its button is marked adult-only");
    assert.match(h, /reset\(\)\s*\{\s*resetProgress\(\);?\s*\}/, file + ": " + hook + ".reset goes through the one wipe");
    assert.equal((h.match(/save = freshSave\(\)/g) || []).length, 1, file + ": a fresh save is made in ONE place");
    const at = h.indexOf("function resetProgress(");
    const body = h.slice(at, h.indexOf("\n  }\n", at));
    assert.match(body, /save\.gen = gen/, file + ": the reset stamps a gen");
    assert.match(body, /Math\.max\(Date\.now\(\), save\.gen \+ 1, disk\.gen \+ 1\)/, file + ": past this tab's gen and the stored one");
    const per = h.slice(h.indexOf("function persist("), h.indexOf("\n  }\n", h.indexOf("function persist(")));
    assert.match(per, /if \(disk\.gen > save\.gen\) adopt\(disk\)/, file + ": a write takes a newer reset instead of folding");
    assert.match(h, /addEventListener\("storage"/, file + ": an open page hears another tab's reset");
  }
});

test("guardrail: every change Gobble Hole makes to its save goes through own.*, so a reset taken from another tab keeps it", () => {
  // §22: a tab that finds another tab's reset in storage takes it, keeping
  // exactly what IT has changed and not yet written (pend). A change written
  // straight to the save skips that record, so a reset found by that very
  // write loses it — a ⭐ won after the reset, gone. (The first version worked
  // the change out from a diff instead, and a review found it blind to a ⭐
  // won again on a place that had one before the reset.) The only other
  // writers are taking in what another tab stored, and the one wipe.
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const h = strip(read("scripts/hole-main.js"));
  const span = (start, end) => {
    const a = h.indexOf(start);
    assert.ok(a > 0, "fixture: hole-main.js has " + start);
    const b = h.indexOf(end, a);
    assert.ok(b > a, "fixture: " + start + " ends");
    return [a, b];
  };
  const own = span("const own = {", "\n  };\n");
  const allowed = [own, span("function syncSave(", "\n  }\n"), span("function resetProgress(", "\n  }\n")];
  const re = /save\.(?:done|seen|gold)\[[^\]]+\]\s*=(?!=)|save\.(?:demo|last)\s*=(?!=)/g;
  const stray = [];
  let m, n = 0;
  while ((m = re.exec(h))) {
    n++;
    if (!allowed.some(([a, b]) => m.index > a && m.index < b)) stray.push(h.slice(m.index, m.index + 48).replace(/\s+/g, " "));
  }
  assert.ok(n >= 8, "fixture: the scan finds the save's writes (" + n + ")");
  assert.deepEqual(stray, [], "a change to the save that skips own.* — a reset taken from another tab would lose it: " + stray.join(" | "));
  const ownBody = h.slice(own[0], own[1]);
  for (const k of ["done", "seen", "gold"]) assert.match(ownBody, new RegExp("pend\\." + k + "\\.add\\("), "own." + k + " records what it changes");
  for (const k of ["demo", "last"]) assert.match(ownBody, new RegExp("pend\\." + k + " = true"), "own." + k + " records what it changes");
});

test("guardrail: the framework tracks a clean-win streak for gentle difficulty ramping", () => {
  // Wave-3 adaptivity: a game can raise difficulty once Josh masters it and ease
  // back when he stumbles — invisibly (no number, no fail). Keep the engine wired.
  const fw = read("scripts/framework.js");
  assert.ok(/shouldRamp/.test(fw), "framework api must expose shouldRamp() for adaptive difficulty");
  assert.ok(/missedSinceWin/.test(fw), "a miss (tryAgain) must break the clean streak");
  assert.ok(/firstTryStreak/.test(fw), "roundWin must grow the clean-first-try streak");
  assert.ok(/dataset\.streak/.test(fw), "the streak must be observable via screen.dataset.streak (for tests)");
  const gm = read("scripts/games-math.js");
  assert.ok(/shouldRamp/.test(gm), "at least one game (Number Muncher) must ramp difficulty via api.shouldRamp");
});

test("guardrail: the Buddy pipeline is wired and owns the josh-buddy token", () => {
  // Josh's ONE chosen buddy (josh-buddy) threads to the home companion AND every
  // win celebration. Keep the single owner + the framework/home wiring in place.
  const b = read("scripts/buddy.js");
  assert.ok(/JoshBuddy/.test(b) && /josh-buddy/.test(b), "buddy.js must expose JoshBuddy + own the josh-buddy token");
  assert.ok(/choose/.test(b) && /\bart\b/.test(b) && /mount/.test(b), "JoshBuddy must expose choose(), art(), mount()");
  const fw = read("scripts/framework.js");
  assert.ok(/JoshBuddy/.test(fw), "framework win() must pop the chosen buddy (with a hero fallback)");
  const m = read("scripts/main.js");
  assert.ok(/JoshBuddy\.mount/.test(m), "main.js must mount the buddy companion on the home screen");
});

test("guardrail: Look From Above's top-down map stays aligned with the isometric scene", () => {
  // The fix re-laid the footprint as a DIAMOND matching the scene. The map is
  // only correct if occupancy index i lands in the same screen quadrant in BOTH
  // the scene projection and the footprint — pin both so a reorder can't silently
  // bring back the 45° misalignment (which a green suite wouldn't otherwise catch,
  // since the e2e harness taps data-correct independent of visual layout).
  const g = read("scripts/games-logic.js"), t = read("scripts/toys.js");
  // the scene is stacked by the one owner of blocks seen from their corner
  assert.match(t, /\[\(c\[0\] - c\[1\]\) \* DX, \(c\[0\] \+ c\[1\]\) \* DY\]/, "a block's place is (column - row) across and (column + row) down");
  assert.match(g, /isoStack\(cells\.map\(\(q\) => \[q\.c, q\.r\]\), 1\)/, "Look From Above hands it [column, row]");
  assert.ok(
    /be__cell--n["']\s*,\s*["']be__cell--e["']\s*,\s*["']be__cell--w["']\s*,\s*["']be__cell--s/.test(g),
    "footprint() must map occupancy index 0→N (back/top), 1→E (right), 2→W (left), 3→S (front/bottom)"
  );
});

// ---------- 华丽 (the hidden grandma world) guardrails ----------
test("the front door: ten world tiles open POOPA / Josh's / 华丽's / the fort / Gobble Hole / Game Night / Seek & Find / Color Book / Puzzles / New Worlds DIRECTLY (no gates)", () => {
  // By request (2026-07) the name gates are gone: the app opens on a start page
  // whose tiles navigate straight to each world. Lock both halves — the start
  // page exists AND no gate machinery remains to re-lock a world. 🕳️ Gobble
  // Hole joined as the fourth door (2026-09), placed right after the fort's,
  // and 🎲 Game Night as the fifth (2026-10), right after Gobble Hole's.
  const html = read("index.html");
  assert.match(html, /id="screen-start"/, "index.html carries the front-door screen");
  for (const tile of ["start-poopa", "start-josh", "start-hl", "start-td", "start-hole", "start-board", "start-seek", "start-color", "start-jig", "start-town"]) {
    assert.ok(html.includes('id="' + tile + '"'), "the front door has the " + tile + " tile");
  }
  // POOPA is the game Josh designed and drew (2026-12): the first door, across the top
  assert.ok(html.indexOf('id="start-poopa"') < html.indexOf('id="start-josh"'), "POOPA's door comes first");
  assert.ok(html.indexOf('id="start-hole"') > html.indexOf('id="start-td"'), "the Gobble Hole door comes after the fort's");
  assert.ok(html.indexOf('id="start-board"') > html.indexOf('id="start-hole"'), "the Game Night door comes after Gobble Hole's");
  assert.ok(html.indexOf('id="start-seek"') > html.indexOf('id="start-board"'), "the Seek & Find door comes after Game Night's");
  assert.ok(html.indexOf('id="start-color"') > html.indexOf('id="start-seek"'), "the Color Book door comes after Seek & Find's");
  assert.ok(html.indexOf('id="start-jig"') > html.indexOf('id="start-color"'), "the Puzzles door comes after the Color Book's");
  assert.ok(html.indexOf('id="start-town"') > html.indexOf('id="start-jig"'), "the New Worlds door comes last");
  assert.match(html, /id="home-door"/, "Josh's home carries the 🚪 back-to-front-door button");
  const mainjs = read("scripts/main.js");
  assert.match(mainjs, /wire\("start-poopa", "#poopa-home"\)/, "Poopa's tile opens his shelf of books directly");
  assert.match(mainjs, /wire\("start-josh", "#home"\)/, "the Josh tile opens his launcher");
  assert.match(mainjs, /wire\("start-hl", "#hl-home"\)/, "the 👵🏻 tile opens her world directly");
  assert.match(mainjs, /wire\("start-td", "#td-home"\)/, "the 🏰 tile opens the fort directly");
  assert.match(mainjs, /wire\("start-hole", "#hole-home"\)/, "the 🕳️ tile opens Gobble Hole directly");
  assert.match(mainjs, /wire\("start-board", "#board-home"\)/, "the 🎲 tile opens Game Night directly");
  assert.match(mainjs, /wire\("start-seek", "#seek-home"\)/, "the 🔍 tile opens Seek & Find directly");
  assert.match(mainjs, /wire\("start-color", "#color-home"\)/, "the 🎨 tile opens Color Book directly");
  assert.match(mainjs, /wire\("start-jig", "#jig-home"\)/, "the 🧩 tile opens the puzzles directly");
  assert.match(mainjs, /wire\("start-town", "#town-home"\)/, "the ✨ tile opens New Worlds directly");
  // A world routes its own hashes BEFORE the game lookup, so a world prefix that
  // a game id also starts with steals that game. The Color Book's first cut
  // routed every "color-*" hash and swallowed color-sort, color-number and
  // color-mix (they bounced to the front door). Derived both ways: every prefix
  // main.js routes by, against every game id the scripts register (her hl-*
  // games are hers to route).
  const prefixes = [...mainjs.matchAll(/id\.indexOf\("([a-z]+-)"\) === 0/g)].map((x) => x[1]).filter((p) => p !== "hl-");
  assert.ok(prefixes.length >= 4, "the world prefixes main.js routes by must be found (saw " + prefixes.join(", ") + ")");
  const cw = mainjs.match(/const COLOR_WORLD = (\/.+\/);/);
  assert.ok(cw, "the Color Book's screens are an exact list (COLOR_WORLD), never a color-* prefix");
  assert.ok(!/id\.indexOf\("color-"\)/.test(mainjs), "no color-* prefix route: Josh has games named color-*");
  const colorWorld = eval(cw[1]);
  const gameIds = [];
  for (const f of fs.readdirSync(path.join(root, "scripts")).filter((f) => /^games-.*\.js$/.test(f))) {
    for (const x of read("scripts/" + f).matchAll(/\bid: "([a-z0-9-]+)"/g)) gameIds.push(x[1]);
  }
  assert.ok(gameIds.includes("color-sort"), "the game-id scan must find Josh's games (color-sort among them)");
  const stolen = gameIds.filter((g) => !g.startsWith("hl-") && (prefixes.some((p) => g.startsWith(p)) || colorWorld.test(g)));
  assert.deepEqual(stolen, [], "a world's route would steal these games: " + stolen.join(", "));
  const hm = read("scripts/hl-main.js");
  assert.ok(!/hl-ok/.test(hm) && !/sessionStorage/.test(hm), "no hl-ok session flag / gate remains in her shell");
  assert.ok(!/hl-gate/.test(hm) && !/hl-door/.test(hm), "her name gate + top-bar door are removed");
  const HLC = require("../scripts/hl-content.js");
  assert.equal(HLC.GATE, undefined, "the gate strings are gone from her content");
});

test("华丽: every hidden game registers through reg() with hl/zh flags and an hl- id", () => {
  let total = 0;
  // Derived, for the same reason Josh's ten-file list was: a THIRD games-hl-*.js
  // escapes a hand-typed pair entirely, and this law is what makes her games
  // register with the hl/zh flags that keep them out of his menus and book.
  // Both directions, so a file on disk the page never loads is caught too.
  const hlLoaded = SCRIPTS.filter((f) => /^scripts\/games-hl-.*\.js$/.test(f)).sort();
  const hlDisk = fs.readdirSync(path.join(root, "scripts"))
    .filter((f) => /^games-hl-.*\.js$/.test(f)).map((f) => `scripts/${f}`).sort();
  assert.deepEqual(hlLoaded, hlDisk,
    "every scripts/games-hl-*.js must be loaded by index.html, and vice versa");
  assert.ok(hlLoaded.length >= 2, `only ${hlLoaded.length} 华丽 games files found — the scan failed OPEN`);
  for (const f of hlLoaded) {
    const src = read(f);
    assert.ok(/def\.hl = true/.test(src) && /def\.lang = "zh"/.test(src) && /def\.hlCat = cat/.test(src) && /def\.homeHash/.test(src),
      f + " must funnel every def through reg() (hl + zh + her category + her Home)");
    assert.ok(!/F\.register\(\{/.test(src),
      f + " must never F.register({...}) directly — only reg(cat, def) applies the hl contract");
    const ids = [...src.matchAll(/\bid: "([^"]+)"/g)].map((m) => m[1]);
    for (const id of ids) assert.match(id, /^hl-/, f + ": game id " + id + " must be hl- prefixed (keeps Josh's world and hers apart)");
    const titles = [...src.matchAll(/\btitle: "([^"]+)"/g)].map((m) => m[1]);
    for (const t of titles) assert.ok(/[\u4e00-\u9fff]/.test(t), f + ': title "' + t + '" must be Chinese');
    total += ids.length;
  }
  assert.equal(total, 40, "her world holds exactly 40 games (20 per file)");
});

test("华丽: the framework speaks her language and main.js keeps the worlds apart", () => {
  const fw = read("scripts/framework.js");
  assert.ok(/def\.lang === "zh"/.test(fw), "the framework must recognise zh game defs");
  assert.ok(/zh-CN/.test(fw), "zh games must speak with the zh-CN voice");
  assert.ok(/HL\.PRAISE/.test(fw) && /HL\.TRYAGAIN/.test(fw), "zh praise/try-again must come from HualiContent");
  assert.ok(/def\.homeHash/.test(fw), "the in-game Home button must honour her homeHash");
  const a = read("scripts/audio.js");
  assert.ok(/opts\.lang/.test(a), "JoshAudio.say must accept a language override");
  const m = read("scripts/main.js");
  assert.ok(/!g\.hl/.test(m), "Josh's launcher/Surprise/book must filter out hl games");
  assert.ok(/josh-won-hl-/.test(m), "Josh's star reset must PRESERVE her josh-won-hl-* progress");
});

// RULE 7 (self-healing): NO emoji newer than Unicode/Emoji 13.0 anywhere in the
// scripts. Josh's device floor is iOS 14.2 (Emoji 13.0); a 13.1/14.0+ emoji
// renders as a blank □ "tofu" box there — invisible to CI (desktop Chromium and
// WebKit render new emoji fine) but a dead picture on his actual iPad. A deep
// audit found 14 such emoji (🫧 bubbles, 🛟 buoy, 🫙 jar, 🛝 slide, 🫗 pour, 🪷
// lotus ×7, 🪭 fan). This generic scan fails if ANY ever returns — in an existing
// game OR a future one. Ranges are the 13.1/14.0/15.x code points not present in
// Emoji 13.0. (Emoji 13.0 blocks — 🪨 1FAA8, 🪵 1FAB5, 🪙 1FA99, 🦬 1F9AC … — are
// deliberately BELOW every blocked range and stay allowed.)
const EMOJI_ABOVE_13 = [
  [0x1F6DC, 0x1F6DF], // wireless, playground slide, wheel, ring buoy (14.0)
  [0x1FA75, 0x1FA77], // light-blue/grey/pink hearts (15.0)
  [0x1FA7B, 0x1FA7F], // x-ray, crutch (14.0) + later
  [0x1FAA9, 0x1FAAF], // mirror ball, ID card, low battery, hamsa, folding fan, hair pick, khanda (14.0/15.0)
  [0x1FAB7, 0x1FABF], // lotus, coral, empty nest, nest w/ eggs, hyacinth (14.0/15.0)
  [0x1FAC3, 0x1FACF], // pregnant man/person, person with crown (14.0/15.0), moose + donkey (15.0)
  //   ^ was [0x1FAC3, 0x1FAC6]: the table jumped straight to 0x1FAD7, so 🫎 U+1FACE and
  //   🫏 U+1FACF fell through the gap. Everything below 0x1FAD7 that IS Emoji 13.0 —
  //   🫐 blueberries, 🫒 olive, 🫓 flatbread, 🫔 tamale, 🫕 fondue, 🫖 teapot — sits at
  //   0x1FAD0-0x1FAD6 and stays allowed.
  [0x1FAD7, 0x1FADF], // pouring liquid, beans, jar (14.0) + later
  [0x1FAE0, 0x1FAEF], // melting/saluting/… faces, bubbles (14.0) + later
  [0x1FAF0, 0x1FAF8], // hand gestures — palm up, index pointing at viewer, etc. (14.0) + later
  [0x1F972, 0x1F972], // smiling face with tear (13.1)
  [0x1F978, 0x1F979], // disguised face (13.1), face holding back tears (14.0)
  [0x1F9CC, 0x1F9CC], // troll (14.0)
];
test("guardrail: no emoji newer than Emoji 13.0 (iOS 14.2 floor — no tofu on Josh's iPad)", () => {
  const blocked = (cp) => EMOJI_ABOVE_13.some(([a, b]) => cp >= a && cp <= b);
  const offenders = [];
  for (const f of [...SCRIPTS, ...PAGES]) {
    read(f).split("\n").forEach((line, i) => {
      for (const ch of line) {
        const cp = ch.codePointAt(0);
        if (blocked(cp)) offenders.push(`${f}:${i + 1} U+${cp.toString(16).toUpperCase()} ${ch}`);
      }
    });
  }
  assert.deepEqual(offenders, [], `emoji above the iOS 14.2 floor (render as tofu): ${offenders.join(", ")}`);
});

// RULE 7 (self-healing), the same iOS-14.2 floor one layer down: the CANVAS 2D
// API has a floor too, and it is invisible in CI for the identical reason the
// CSS ones were — Chromium and CI's modern WebKit both have these, Josh's iPad
// does not, so a bare call ships green and throws on the one device that
// matters. `roundRect` is Safari 16 and is used by the tower art; `filter` is
// Safari 17 AND is this project's documented rasterization cliff. Both must be
// feature-checked at their call site, exactly as the ink line's `canInk` probe
// already does for the fillStyle accessor.
//   Derived from the same SCRIPTS list as the emoji scan — a scan's own file
// list is part of the scan, and that lesson has been paid for three times here.
test("guardrail: a Safari-16+ canvas call is feature-checked (iOS 14.2 floor)", () => {
  const FLOORED = ["roundRect", "conicGradient", "createConicGradient", "reset"];
  const offenders = [];
  for (const f of SCRIPTS) {
    const src = read(f);
    for (const api of FLOORED) {
      // PER CALL SITE, not per file. The first cut asked whether the name was
      // guarded anywhere in the file, which is unfalsifiable the moment one use
      // is guarded: td-render.js already had two ternary-guarded roundRects, so
      // deleting the guard on a THIRD stayed green. Caught by mutating it, which
      // is the only way this class ever gets caught.
      //   The guard must be on the same line as the call — `if (ctx.x) ctx.x(…)`
      // or `ctx.x ? ctx.x(…) : …` — which is how all the shipped uses read.
      //   And on ANY receiver, not only one named `ctx`: Gobble's drawing
      // helpers take the context as `c`, and a `c.roundRect(` written there was
      // invisible to a scan that only knew one name (a scan's own pattern is
      // part of the scan). `reset` stays `ctx.`-only: `.reset()` is a common
      // name on things that are not a canvas, and that would be a false alarm.
      const recv = api === "reset" ? "ctx" : "[A-Za-z_$][\\w$]*";
      src.split("\n").forEach((line, i) => {
        const m = new RegExp(`(${recv})\\.${api}\\s*\\(`).exec(line);
        if (!m) return;
        const r = m[1].replace(/\$/g, "\\$");
        const guarded = new RegExp(`(if\\s*\\(\\s*${r}\\.${api}\\s*\\)|typeof\\s+${r}\\.${api}|${r}\\.${api}\\s*\\?)`).test(line);
        if (!guarded) offenders.push(`${f}:${i + 1} ${m[1]}.${api}()`);
      });
    }
    if (/ctx\.filter\s*=/.test(src)) offenders.push(`${f}: ctx.filter is Safari 17 AND the documented WebKit rasterization cliff`);
  }
  assert.deepEqual(offenders, [],
    `these canvas calls are newer than Safari 14.0, so they throw or no-op on Josh's iPad while passing in CI's modern browsers — feature-check them with a fallback: ${offenders.join(", ")}`);
});

// RULE 7 (self-healing): a CONTENTLESS square that gets its height ONLY from
// `aspect-ratio` collapses to a sliver on Josh's iOS 14.2 iPad — Safari 14 has
// NO aspect-ratio support (added in Safari 15). CI's modern WebKit/Chromium
// hides this, so every aspect-ratio cell MUST pair a real height fallback
// (min-height/height > 0). copy-grid/mirror-half/peek-copy's `.tg__cell` shipped
// with `min-height: 0` and rendered as invisible untappable strips on the real
// device; this scans every CSS rule so no future cell can regress the same way.
// RULE 5 says "-webkit- prefixes where Safari needs them", and this app already
// prefixes NINE properties. clip-path was the tenth kind and carried none — on
// six declarations that ARE two games' mechanics: `.curtain__who`'s graded
// 100/68/42/0 reveal IS the puzzle of Who's Behind the Curtain?, and
// `.fix__glyph` shows each card's clipped HALF of a toy in Fix the Toys. Both
// are proven to depend on it next door in e2e.test.js (clip-path affects HIT
// TESTING, so it needs no image decoding: with the clip, no point in the
// curtain's box hits it; without, every point does).
//
// The law is DERIVED and is a CONSISTENCY one, which is the only honest form
// available here — this sandbox cannot run Safari 14, so "does that engine need
// the prefix for property X" is not a question it can answer. What it CAN say
// is that a property this app prefixes SOMEWHERE must carry the twin
// EVERYWHERE, and that is falsifiable, needs no version table, and grows by
// itself: adding the first `-webkit-clip-path` is what puts clip-path under the
// law for good. It found exactly one violation when written — `.hl-fumark` set
// `user-select` bare, saved only by the root rule's `-webkit-user-select`
// inheriting.
test("guardrail: a property this app prefixes SOMEWHERE carries its -webkit- twin EVERYWHERE", () => {
  const rules = [];
  for (const [file, raw] of SHEETS) {
    for (const m of raw.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      rules.push([file, m[1].trim().replace(/\s+/g, " "), m[2]]);
    }
  }
  const prefixed = new Set();
  for (const [, , decls] of rules) for (const m of decls.matchAll(/-webkit-([a-z-]+)\s*:/g)) prefixed.add(m[1]);
  // A derivation fails OPEN: an empty set would make every clause below vacuous.
  assert.ok(prefixed.size >= 8 && prefixed.has("clip-path") && prefixed.has("user-select"),
    `only ${prefixed.size} prefixed properties found (${[...prefixed].join(", ")}) — the scan failed OPEN`);
  const bare = [];
  for (const prop of prefixed) {
    const plain = new RegExp("(^|[;{\\s])" + prop + "\\s*:");
    const twin = new RegExp("-webkit-" + prop + "\\s*:");
    for (const [file, sel, decls] of rules) {
      if (!plain.test(decls) || twin.test(decls)) continue;
      bare.push(`${file}: "${sel}" sets ${prop} with no -webkit-${prop}`);
    }
  }
  assert.deepEqual(bare, [],
    `this app prefixes these properties elsewhere, so Safari needs the twin here too:\n  ${bare.join("\n  ")}`);
});

test("guardrail: every aspect-ratio cell has a real height fallback (iOS 14.2 has no aspect-ratio)", () => {
  // POPULATION: every stylesheet the app ships, not just main.css. Measured, no
  // other sheet declares aspect-ratio today, so this is coverage — but a fort
  // dialog or a standalone PAGE would have been outside the law that exists for
  // exactly this collapse. (And what this law CANNOT check is that the fallback
  // leaves a TAPPABLE box: a min-height fixes the HEIGHT and can do nothing
  // about the width. `.dig__patch` was 56x84 on Josh's iPad with this green —
  // that half is pinned behaviourally in mobile.test.js by dropping
  // aspect-ratio for real.)
  const offenders = [];
  for (const [file, css] of SHEETS) {
  // Split into rule blocks "selector { decls }".
  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = ruleRe.exec(css)) !== null) {
    const sel = file + ": " + m[1].trim(), decls = m[2];
    if (!/aspect-ratio\s*:/.test(decls)) continue;
    const minH = /min-height\s*:\s*([^;]+)/.exec(decls);
    const h = /(?:^|;|\s)height\s*:\s*([^;]+)/.exec(decls);
    const val = (x) => x && x[1].trim();
    const isZero = (v) => v && /^0(\D|$)/.test(v); // "0", "0px", "0 !important"
    const hasReal = (val(minH) && !isZero(val(minH))) || (val(h) && !isZero(val(h)) && val(h) !== "auto");
    if (!hasReal) offenders.push(sel);
  }
  }
  assert.deepEqual(offenders, [], `aspect-ratio cells with no height fallback (collapse on iOS 14.2): ${offenders.join(" | ")}`);
});

// A game that remembers only the LAST question asks cat, dog, cat, dog (36 of
// them did, 2026-12). It keeps the whole list and hands it to the maker, whose one
// rule is JoshLogic.unasked: every question once before any comes back.
test("guardrail: a game remembers EVERY question it has asked, never only the last one", () => {
  const files = fs.readdirSync(path.join(root, "scripts")).filter((f) => /^games-.*\.js$/.test(f));
  assert.ok(files.length >= 10, "fixture: the games were found");
  let lists = 0;
  for (const f of files) {
    const src = read("scripts/" + f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.deepEqual([...src.matchAll(/\b\w+ = r\.(?:idx|correctIdx)\b.*/g)].map((m) => m[0]), [], f + " keeps only the last question's number: push it on a list, and pass the list");
    lists += [...src.matchAll(/\basked\.push\(r\.(?:idx|correctIdx)\)/g)].length;
    // …and a list nothing is ever put on remembers nothing
    for (const g of src.split("F.register({").slice(1)) if (/\basked = \[\]/.test(g)) assert.match(g, /\basked\.push\(/, f + " " + (g.match(/id: "([^"]+)"/) || [])[1] + " keeps a list of what it asked and never writes on it");
  }
  assert.ok(lists >= 30, "fixture: the games that draw from a list keep one (" + lists + ")");
  // …and EVERY game with rounds remembers, one of the two ways: `asked`, or api.fresh
  // (80 of them did not, and asked "7 o'clock", "2 o'clock", "7 o'clock"), unless there
  // is nothing in it that could come twice:
  const NOTHING_TO_REPEAT = {
    "set-table": "one table, laid twice", "web-reveal": "webs, with somebody behind them", "star-search": "the stars, every time", "hl-lantern": "the lanterns, every time",
    "match-all": "three pairs, dealt", "smallest-hunt": "the biggest, or the tiniest", "long-short": "longer, or shorter", "full-glass": "the fullest, or the emptiest", "fruit-graph": "most, or fewest, of a new graph",
    "hide-seek": "a new place each round", "balloon": "a balloon", "color-number": "each picture once, in order", "web-swing": "the same street", "car-wash": "a dirty car", "hl-fu-hunt": "always 福",
    "hl-sudoku": "a new board", "drive-home": "a new road", "nickel-trade": "five pennies make a nickel", "count-down": "from the top", "number-maker": "nine numbers, shuffled", "landform-maker": "an island, a lake, a bay",
    "name-spell": "his name, then his friends'", "name-hunt": "his name, then his friends'", "build-word-4": "the words, shuffled",
  }, forgets = [], used = new Set();
  for (const f of files) {
    const src = read("scripts/" + f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
    for (const g of src.split(/(?=\n    id: ")/).slice(1)) {
      const id = g.match(/id: "([^"]+)"/)[1], body = g.slice(0, g.search(/\n  \}\);/));
      if (!/ROUNDS/.test(body) || /asked\.push|api\.fresh\(|freshIndex/.test(body)) continue;
      if (NOTHING_TO_REPEAT[id]) used.add(id); else forgets.push(id);
    }
  }
  assert.deepEqual(forgets, [], "games with rounds that forget what they asked");
  assert.deepEqual(Object.keys(NOTHING_TO_REPEAT).filter((id) => !used.has(id)), [], "an excuse nobody needs any more");
  assert.doesNotMatch(read("scripts/logic.js"), /=== last\w*\) \w+ = \(\w+ \+ 1\) % \w+\.length/, "and the makers all go through unasked()");
});

// ---------- Syntax ----------
test("guardrail: no two STATES of one element are told apart by COLOUR alone", () => {
  // 配对's three tile states were separated by hue on the FILL and nothing else
  // (held #FFC93C is L=0.634 and done #B7E4C7 is L=0.697 — 1.09:1, the same
  // lightness), and the browser test that pins THAT surface can only ever pin
  // that surface. This is the derived half: it walks every stylesheet this app
  // ships and asks the same question of every state pair, so a sixth
  // concentration game or a new game's state cue inherits it.
  //
  // It found the one other instance in the app: `.memory-card.flipped` (#fff)
  // against `.memory-card.matched` (#d7f8de) is 1.14:1 with identical shadow,
  // outline, opacity and ink — and a found pair and your live pick are BOTH
  // face-up showing their emoji, so on the hue channel they were one state.
  // Five games share that surface. Its two siblings already had it right:
  // `.order__item--done` (ring + opacity) and 华丽's `.hl-card--done`
  // (fill + border-colour + opacity).
  //
  // A WORLD THEME is not a state: `.tile__label`, `.topbar` and `.screen .game`
  // are each restyled under `hl-mode`, and the two worlds are never on screen
  // together, so nobody ever has to tell them apart. That exclusion cannot fail
  // on today's data (`.hl-sudoku .sudoku__cell` would join its Josh-world twin
  // at 1.02:1, held out by a `border`) and is kept because it is one declaration
  // from firing on correct code. A GRADIENT is weighed at its stops (best pair);
  // a TRANSLUCENT fill composites over whatever is behind it and has no
  // lightness to read — those are the pairs tests/state-cues.js classifies.
  //
  // WHAT COUNTS AS "SOMETHING OTHER THAN COLOUR". The first version kept ONE
  // list of "structural" properties, and it held `color`, `border-color`,
  // `stroke` and `background-image` beside `box-shadow` and `opacity` — so a
  // state that changed ONLY colours (fill + text colour + border colour) was
  // excused as structural, which is the exact defect this law is named for.
  // Measured, fifteen pairs were excused that way. They are two KINDS now. A
  // SHAPE property (a ring's geometry, opacity, a transform, size, whether it is
  // shown) separates two states whatever their colours. A COLOUR property
  // separates them only when its two values differ in LUMINANCE by 3:1, because
  // luminance is what survives when hue does not. Size was missing from the
  // list altogether — Coin Mix-Up's nickel is 102px against the penny's 76, and
  // that, not its text colour, is what tells them apart.
  //
  // THE BAR IS NOT INVENTED. A state cue carried by fill IS a graphical object
  // required to understand the content, so it owes WCAG 1.4.11's 3:1 — the same
  // bar the memory card's own new ring was measured against (#2c7a3f on the
  // mint reads 4.64:1; the #3fae61 I reached for first measured 2.47 and was
  // rejected by that measurement). Both endpoints sit clear of it: the defect
  // is 1.14:1 and the nearest CORRECT pair — 写字's written stroke #21123F
  // against its finished #2C7A3F — is 3.24:1, i.e. a character completing gets
  // visibly LIGHTER rather than merely greener.
  const FILL = /(?:^|;)\s*(background(?:-color)?|fill)\s*:\s*([^;]+)/gi;
  const STRUCT =
    /(?:^|;)\s*(box-shadow|border(?:-[a-z-]+)?|outline(?:-[a-z-]+)?|opacity|transform|filter|text-decoration(?:-[a-z]+)?|stroke(?:-width|-dasharray)?|font-weight|font-size|clip-path|background-image|color|width|height|min-width|min-height|max-width|max-height|display|visibility)\s*:\s*([^;]+)/gi;
  // Every value splits into a SHAPE (its colours replaced by a token) and its
  // COLOURS. `inherit`/`currentcolor`/`transparent` are colour tokens with no
  // lightness of their own, so they can never BE a cue — the conservative way.
  const COLOUR_TOKEN = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|\b(?:transparent|currentcolor|inherit|initial|unset|white|black)\b/gi;
  const NAMED = { white: "#ffffff", black: "#000000" };
  const shapeOf = (v) => v.replace(COLOUR_TOKEN, "C").replace(/\s+/g, " ").trim();
  // A `border`/`outline` shorthand carries a width, a style AND a colour, so it
  // is split: otherwise a state's `border-color` is compared against nothing
  // instead of against the colour the base's shorthand actually paints.
  const expand = (struct) => {
    const out = {};
    for (const [prop, v] of Object.entries(struct)) {
      const m = prop.match(/^(border|outline)(-(?:top|right|bottom|left))?$/);
      if (!m) { out[prop] = v; continue; }
      const colour = (v.match(COLOUR_TOKEN) || [])[0];
      out[prop + "-width-style"] = shapeOf(v.replace(COLOUR_TOKEN, ""));
      if (colour) out[m[1] + (m[2] || "") + "-color"] = colour;
    }
    return out;
  };
  const grab = (decls, re) => {
    const out = {};
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(decls))) out[m[1].toLowerCase()] = m[2].trim();
    return out;
  };

  assert.ok(RUNTIME.size >= 40, `the runtime-class scan must find classes (saw ${RUNTIME.size})`);

  const groups = new Map();
  for (const [file, css0] of SHEETS) {
    const css = css0.replace(/\/\*[\s\S]*?\*\//g, "");
    const re = /([^{}@][^{}]*)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css))) {
      const sels = m[1].trim().replace(/\s+/g, " ");
      if (!sels || sels.startsWith("@")) continue;
      for (const sel of sels.split(",").map((x) => x.trim()).filter(Boolean)) {
        const last = sel.split(/[\s>+~]+/).pop();
        if (!last || last[0] !== ".") continue;
        const t = last.match(/^(\.[A-Za-z][\w-]*)(.*)$/);
        if (!t) continue;
        const [, base, rest] = t;
        if (rest && /^:(hover|focus|active|focus-visible|before|after|first|last|nth|not|root|is|where|any-link|visited)/.test(rest)) continue;
        const bem = base.match(/^(\.[\w-]+?)--([\w-]+)$/);
        const key = bem ? bem[1] : base;
        const state = bem ? "--" + bem[2] + rest : rest || "(base)";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ file, sel, state, cls: base + rest, decls: m[2] });
      }
    }
  }

  // A custom property is DOCUMENT-scoped: wordcards.html defines its own
  // `--card: #FFC93C` (and rewrites it per card at runtime), so resolving every
  // sheet against one shared :root makes that page's token overwrite main.css's
  // and the number downstream describes a colour from another document — which
  // is exactly what the ring law next door reported on its first run. Per file,
  // falling back to main.css only for the sheets that share index.html with it.
  const varsOf = new Map();
  for (const [file, css0] of SHEETS) {
    const v = {};
    for (const rm of css0.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/:root\s*\{([^{}]*)\}/g))
      for (const m of rm[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) v[m[1]] = m[2].trim();
    varsOf.set(file, v);
  }
  const deref = (value, file) => {
    const own = varsOf.get(file) || {};
    const shared = /\.html$/.test(file) ? {} : varsOf.get("styles/main.css") || {};
    let o = value, n = 0;
    while (/var\(/.test(o) && n++ < 5)
      o = o.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_, k, d) => own[k] || shared[k] || d || "");
    return o.trim();
  };
  const stopsOf = (v) =>
    (/gradient\(/.test(v) ? [...v.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)].map((x) => x[0]) : [v])
      .map(lum).filter((x) => x != null);
  // A viewer may use ANY part of the element, so two fills are distinguishable
  // if SOME corresponding position differs — the BEST pair, not the worst.
  // Same-length stop lists zip by position (a top against a top); otherwise
  // every combination is allowed, which is the generous reading and can only
  // ever flag LESS.
  const bestPair = (x, y) => (x.length && y.length
    ? Math.max(...(x.length === y.length ? x.map((v, i) => [v, y[i]]) : x.flatMap((v) => y.map((w) => [v, w])))
        .map(([v, w]) => contrast(v, w)))
    : null);

  const coloursOf = (v, file) => [...deref(v, file).matchAll(COLOUR_TOKEN)]
    .map((x) => lum(NAMED[x[0].toLowerCase()] || x[0])).filter((x) => x != null);
  // Is anything BUT hue telling these two effective maps apart?
  const cueBetween = (ea, eb, fileA, fileB) => {
    for (const k of new Set([...Object.keys(ea), ...Object.keys(eb)])) {
      const va = ea[k] || "", vb = eb[k] || "";
      if (va === vb) continue;
      const sa = shapeOf(deref(va, fileA)), sb = shapeOf(deref(vb, fileB));
      if (sa !== sb) {
        // A lone colour against NOTHING is a colour weighed against an unknown
        // (inherited) value — not a cue, and not a shape either.
        if ((sa === "" && sb === "C") || (sb === "" && sa === "C")) continue;
        return true;                                   // the SHAPE differs
      }
      const cr = bestPair(coloursOf(va, fileA), coloursOf(vb, fileB));
      if (cr != null && cr >= 3) return true;        // a LUMINANCE cue
    }
    return false;
  };

  // A state may carry its second channel on a DESCENDANT rather than on the
  // element itself. That IS visible in the CSS, so it is derived rather than
  // excused: any rule that uses the state class as an ancestor and declares a
  // SHAPE property counts. A descendant that only changes a colour does not —
  // there is no base value beside it to weigh that colour against.
  const descendantRules = [];
  for (const [, rs] of groups) for (const r of rs) descendantRules.push(r);
  const descendantCue = (cls) => {
    if (!cls) return false;
    return descendantRules.some((r) => {
      const i = r.sel.indexOf(cls);
      if (i < 0) return false;
      const after = r.sel.slice(i + cls.length);
      if (!/^[\s>+~]/.test(after)) return false;      // an ancestor, not the element itself
      return Object.values(expand(grab(r.decls, STRUCT))).some((v) => shapeOf(deref(v, r.file)) !== "C");
    });
  };
  // The one channel a stylesheet CANNOT see is CONTENT. These states replace
  // what is INSIDE the element — a tic-tac-toe cell gets its X or O, This Goes With That's "?"
  // becomes the answer's picture, and the fort's ▶ CALL relabels itself ⏩ RUSH
  // — so the colour is the backdrop to the cue, not the cue. Named, with the
  // game, rather than guessed at from a line-window heuristic over the scripts;
  // the clause below keeps each honest by requiring it to still exist.
  const CONTENT_CUE = [".ttt__cell--set", ".gw__cell--filled", ".td-call--rush"];
  // A price button is painted affordable-or-not BEFORE it is shown — pinned by
  // td.test.js's "UX: a price is the ENGINE's, and its colour is right on the
  // FIRST paint" — so its bare base never renders, and a pair against it is a
  // phantom. The pair that DOES render, `.td-afford` against `.td-afford--no`,
  // is still weighed.
  const PAINTED_BEFORE_SHOWN = [".td-afford", ".td-afford--no"];
  const TRANSLUCENT = require("./state-cues.js");

  const bad = [];
  const unreadable = [];
  let pairs = 0, judged = 0;
  for (const [base, rs] of groups) {
    const states = rs
      .map((r) => ({ ...r, fill: grab(r.decls, FILL), struct: expand(grab(r.decls, STRUCT)) }))
      .filter((s) => s.fill.background || s.fill["background-color"] || s.fill.fill);
    if (states.length < 2) continue;
    for (let i = 0; i < states.length; i++) {
      for (let j = i + 1; j < states.length; j++) {
        const a = states[i], b = states[j];
        const fa = a.fill.background || a.fill["background-color"] || a.fill.fill;
        const fb = b.fill.background || b.fill["background-color"] || b.fill.fill;
        if (fa === fb) continue;
        pairs++;
        if (/hl-|--hl/.test(a.sel) || /hl-|--hl/.test(b.sel)) continue; // a world, not a state
        // Test the FULL class, never the suffix. `.memory-card.matched` groups
        // with state ".matched", which a runtime class matches — but a BEM
        // modifier groups with state "--open", and no runtime entry can ever be
        // a substring of that. So EVERY `--modifier` in the app read as a
        // variant and was skipped, which is why this law only ever judged the
        // compound-class handful: 19 pairs of 124. Reading `cls` takes it to 44.
        const isState = (x) => x.state === "(base)" || [...RUNTIME].some((c) => (x.cls || x.state).includes(c));
        if (!isState(a) || !isState(b)) continue; // a variant, not a state
        if (CONTENT_CUE.includes(a.cls) || CONTENT_CUE.includes(b.cls)) continue;
        if ((a.state === "(base)" && PAINTED_BEFORE_SHOWN.includes(b.state)) ||
            (b.state === "(base)" && PAINTED_BEFORE_SHOWN.includes(a.state))) continue;
        // Two BASE rules of one class are two SCOPES, not two states, unless
        // what separates them is itself a runtime class: `.scene__zone` and
        // `.hide__wrap .scene__zone` are one class in two different games.
        if (a.state === "(base)" && b.state === "(base)") {
          const scopeIsState = (x) => (x.sel.split(/[\s>+~]+/).slice(0, -1).join(" ").match(/\.[\w-]+/g) || [])
            .some((c) => RUNTIME.has(c));
          if (!scopeIsState(a) && !scopeIsState(b)) continue;
        }
        const cr = bestPair(stopsOf(deref(fa, a.file)), stopsOf(deref(fb, b.file)));
        // The base's declarations are INHERITED by a modifier on the same
        // element, so a modifier that simply does not re-declare `box-shadow`
        // is not structurally different from the base — comparing the two
        // rules' own declarations treated it as if it were, and excused any
        // state that merely adds a colour to a card that has a shadow.
        const baseStruct = (states.find((x) => x.state === "(base)") || { struct: {} }).struct;
        const ea = { ...baseStruct, ...a.struct }, eb = { ...baseStruct, ...b.struct };
        // …and a cue may be scoped to a DESCENDANT: `.villain--webbed` carries
        // grayscale, opacity and a scale on its inner guy plus a web overlay,
        // none of which lives on the element this law groups by. Computed
        // BEFORE the translucency check, because a real cue excuses a pair
        // whatever its fills are — a ring does not stop being a ring over glass.
        const cue = cueBetween(ea, eb, a.file, b.file) || descendantCue(a.cls) || descendantCue(b.cls);
        if (cr == null) {                // a TRANSLUCENT side: no lightness to read
          if (!cue) unreadable.push(`${base} ${a.state} vs ${b.state}`);
          continue;
        }
        judged++;
        if (cue) continue;
        if (cr < 3)
          bad.push(`${base} ${a.state} vs ${b.state} — ${fa} / ${fb} is ${cr.toFixed(2)}:1 and nothing but hue differs [${a.file}]`);
      }
    }
  }
  // The residue — translucent, and nothing else to go on — must be CLASSIFIED
  // in tests/state-cues.js, both ways: a new pair is red until somebody says
  // what carries it, and an entry whose pair has gone is red too, or it becomes
  // a dead carve-out a future class of the same name slips through.
  assert.deepEqual([...new Set(unreadable)].sort(), Object.keys(TRANSLUCENT).sort(),
    "translucent state pairs with nothing but hue to go on must each be classified in tests/state-cues.js");
  // Each named CONTENT exemption must still EXIST, or a removed game leaves a
  // dead carve-out that a future class of the same name slips through.
  for (const c of [...CONTENT_CUE, ...PAINTED_BEFORE_SHOWN])
    assert.ok([...groups.values()].some((rs) => rs.some((r) => r.cls === c)),
      `${c} is exempted as a content-cued state but no longer exists — drop the exemption rather than leaving it open`);

  // A derivation fails OPEN, and the exclusions above shrink the population, so
  // the floors guard the scan itself rather than the product. MEASURED, and the
  // breakdown overturned my own estimate twice over. Reading gradients and
  // var() was worth only 4 pairs, not the ~100 I guessed, because the colour
  // step was never the main filter. What WAS the main filter was a bug: of 124
  // fill-differing pairs, 64 scored as VARIANTS — every `--modifier` in the
  // app — so this law had been judging 15. Fixed, it judged 42 — and then 37,
  // because six of those 42 were comparisons against DEAD duplicate rules:
  // `.coin` was declared by two games, so the law was weighing Coin Mix-Up's
  // penny against Piggy Bank's penny (1.01:1) as if they were two states of
  // one coin. Deleting the dead copies (see "WHOLLY DEAD" below) removed them.
  // The pairs still unreadable all have a TRANSLUCENT side, which genuinely
  // composites over whatever is behind it; resolving those needs a browser.
  //
  // The judged floor is what pins the widening, and it has had to move twice
  // because what counts as JUDGED changed, not the product. The dead-code
  // cleanup took 42 to 37; classifying the phantom price bases and the two
  // new content cues took seven more pairs that were never real comparisons.
  // MEASURED on this tree: the suffix bug judges 13 and the fixed law 30, so
  // 21 is the midpoint — nine clear of healthy and eight clear of the defect,
  // where the old bars each sat two pairs from healthy and would have failed
  // for a non-defect. (The suffix bug ALSO trips the residue assertion above:
  // with `--on` read as a variant, the drum pair drops out of it.) Blind
  // the rule-matching regex above and the first floor reports `saw 0` — which
  // is the only reason this scan cannot pass by finding nothing.
  assert.ok(pairs >= 25, `the state-pair scan must find pairs to judge (saw ${pairs})`);
  assert.ok(judged >= 21, `the exclusions must not swallow the scan (judged ${judged} of ${pairs})`);
  assert.deepEqual(bad, [], "a state told apart by colour alone:\n" + bad.join("\n"));
});

test("guardrail: a state RING is a box-shadow, never an `outline` (iOS 14.2 squares it)", () => {
  // `outline` does NOT follow `border-radius` until a Safari well above Josh's
  // iOS 14.2 floor, and the exact version is not answerable from this sandbox
  // (both doc sources came back EGRESS_BLOCKED when the memory card's own ring
  // raised it). So the rule is the one that needs no version: `box-shadow`
  // follows the radius on every engine we ship to. It matters because on his
  // iPad a 5px outline inset into a 22px-rounded card draws a SQUARE whose
  // corners float free of the card — and nothing in this sandbox can show it,
  // because Chromium rounds the outline correctly.
  //
  // The :focus-visible carve-out is NOT hypothetical and is load-bearing: the
  // browser draws a focus ring itself and rounds it, and Word Cards uses six
  // of them. Measured before this comment was written, because a comment that
  // claims an exemption is vacuous cannot go red when it stops being true.
  const offenders = [];
  let focusRings = 0, scanned = 0;
  for (const [file, css0] of SHEETS) {
    const css = css0.replace(/\/\*[\s\S]*?\*\//g, "");
    const re = /([^{}@][^{}]*)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css))) {
      const sels = m[1].trim().replace(/\s+/g, " ");
      if (!sels || sels.startsWith("@")) continue;
      const decl = m[2].match(/(?:^|;)\s*outline\s*:\s*([^;]+)/i);
      if (!decl) continue;
      scanned++;
      if (/^\s*(none|0)\b/i.test(decl[1])) continue;        // removing one is fine
      if (/:focus(-visible)?\b/.test(sels)) { focusRings++; continue; }
      offenders.push(`${sels} { outline: ${decl[1].trim()} } [${file}]`);
    }
  }
  assert.ok(scanned >= 8, `the outline scan must find outline declarations (saw ${scanned})`);
  assert.ok(focusRings >= 5, `the :focus carve-out must still be load-bearing (saw ${focusRings} focus rings)`);
  assert.deepEqual(offenders, [], "a coloured `outline` draws a SQUARE ring on Josh's iPad — use box-shadow:\n" + offenders.join("\n"));
});

test("guardrail: a state RING must be visible against the surface it rings (WCAG 1.4.11)", () => {
  // A ring that marks a state IS "visual information required to identify a
  // state", so it owes 3:1 — the same published bar the memory card's fill was
  // held to, not an invented threshold. Measured on the shipped defects:
  // #7be08a is 1.63:1 on a white card and 1.48:1 on a .choice, i.e. a pale mint
  // band that a screenshot shows reading as a tint rather than a marker;
  // #2c7a3f (写字's finished-stroke green, already audited) is 5.30 / 4.80.
  //
  // PER DOCUMENT, never over SHEETS: a custom property and a class name are
  // both document-scoped, and wordcards.html defines its own `--card: #FFC93C`
  // (it even rewrites it per card at runtime). Resolving every sheet against
  // one shared `:root` made that page's token overwrite main.css's, so the
  // first run of this law reported `.more__panel--win — #7be08a on #FFC93C`,
  // a surface that element never sits on. The tell was that the number was
  // about a colour from another document entirely. What the PAGES loop buys is
  // that ISOLATION, not a second population: wordcards.html has no ring-only
  // state of its own today (its rings change the fill too, and the rest are
  // :focus-visible, which the law above owns), so walking index.html alone
  // measures the same result. Say which half is doing the work.
  //
  // COVERAGE LIMIT, stated rather than implied: the surface is resolved from
  // the CSS, and five rings sit on one the CSS cannot know — set INLINE per
  // round (.cbn__swatch), inherited from the stage (.word__slot, .ml__slot,
  // .tenf__cell), or added by a script to an element it never names in a class
  // string (.held). Those are SKIPPED, not excused; the floor below is what
  // stops the scan passing by resolving nothing at all.
  const RINGK = /^(box-shadow|border-color|outline|outline-color)$/;
  const FILLK = /^(background|background-color|fill)$/;
  const props = (decls, re) => {
    const o = {};
    for (const m of decls.matchAll(/(?:^|;)\s*([a-z-]+)\s*:\s*([^;]+)/gi)) { const k = m[1].toLowerCase(); if (re.test(k)) o[k] = m[2].trim(); }
    return o;
  };
  const coloursIn = (v) => [...v.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)].map((x) => x[0]);
  // A ring may be SELF-CONTRASTING: two bands, dark beside light — the fort's
  // own dark-under-bright law written in CSS. That is the only honest answer
  // for a cell whose surface VARIES (.cg__cell--win rings a toggle cell that is
  // either the pale card or the lit purple), and it needs no exemption:
  // whichever surface it lands on, one band contrasts with it. Measured, a
  // single colour cannot do that job here with any margin — only a near-pure
  // black clears both, at 3.03:1 against the lit cell.
  const selfContrasting = (cols) => {
    const ls = cols.map(lum).filter((x) => x != null);
    return ls.some((a) => ls.some((b) => contrast(a, b) >= 3));
  };

  const faint = [];
  let judged = 0;
  for (const page of PAGES) {
    // every CSS source THIS document loads, kept separate so a message can name
    // the file, and every script it runs, for the co-class map below.
    const src = read(page);
    const sources = [[page, [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n")]];
    for (const m of src.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"?]+)/g))
      if (fs.existsSync(path.join(root, m[1]))) sources.push([m[1], read(m[1])]);
    const js = [...src.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    for (const m of src.matchAll(/<script[^>]+src="([^"?]+)/g))
      if (fs.existsSync(path.join(root, m[1]))) js.push(read(m[1]));

    const vars = {}, rules = [];
    for (const [file, css0] of sources) {
      const css = css0.replace(/\/\*[\s\S]*?\*\//g, "");
      for (const rm of css.matchAll(/:root\s*\{([^{}]*)\}/g))
        for (const m of rm[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) vars[m[1]] = m[2].trim();
      const re = /([^{}@][^{}]*)\{([^{}]*)\}/g;
      let m;
      while ((m = re.exec(css))) {
        const sels = m[1].trim().replace(/\s+/g, " ");
        if (!sels || sels.startsWith("@")) continue;
        for (const sel of sels.split(",").map((x) => x.trim()).filter(Boolean)) rules.push({ file, sel, decls: m[2] });
      }
    }
    const deref = (v) => { let o = v, n = 0; while (/var\(/.test(o) && n++ < 5) o = o.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_, k, d) => vars[k] || d || ""); return o.trim(); };
    // A simple class's own background, and the classes this document's scripts
    // put beside it (`class: "choice order__item tap"` is how .order__item gets
    // its surface).
    const bg = new Map(), co = new Map();
    for (const r of rules) {
      const last = r.sel.split(/[\s>+~]+/).pop();
      if (!last || last[0] !== "." || /[:\[]/.test(last)) continue;
      const f = props(r.decls, FILLK);
      const v = f.background || f["background-color"] || f.fill;
      if (v && !bg.has(last)) bg.set(last, deref(v));
    }
    for (const source of js)
      for (const m of source.matchAll(/class:\s*["'`]([^"'`]+)["'`]/g)) {
        const cs = m[1].trim().split(/\s+/).filter((x) => /^[\w-]+$/.test(x));
        for (const a of cs) { if (!co.has(a)) co.set(a, new Set()); for (const b of cs) if (b !== a) co.get(a).add(b); }
      }
    const surfaceOf = (cls) => {
      if (bg.has("." + cls)) return bg.get("." + cls);
      const bem = cls.match(/^([\w-]+?)--[\w-]+$/);
      const base = bem ? bem[1] : cls;
      if (bg.has("." + base)) return bg.get("." + base);
      for (const c of co.get(base) || []) if (bg.has("." + c)) return bg.get("." + c);
      return null;
    };
    // the WORST stop of a gradient, so a two-stop card is judged at its lighter end
    const worst = (ring, surf) => {
      const lr = lum(ring);
      if (lr == null) return null;
      const stops = /gradient\(/.test(surf) ? coloursIn(surf) : [surf];
      const ls = stops.map(lum).filter((x) => x != null);
      return ls.length ? Math.min(...ls.map((x) => contrast(lr, x))) : null;
    };

    for (const r of rules) {
      const ring = props(r.decls, RINGK);
      if (!Object.keys(ring).length) continue;
      if (Object.keys(props(r.decls, FILLK)).length) continue;  // the fill is a second channel
      const last = r.sel.split(/[\s>+~]+/).pop();
      if (!last || last[0] !== "." || /:(hover|focus|active|focus-visible)/.test(last)) continue;
      const cls = last.replace(/[:\[].*$/, "").split(".").filter(Boolean).pop();
      if (!RUNTIME.has("." + cls)) continue;                    // a variant, not a state
      const surf = surfaceOf(cls);
      if (surf == null) continue;                               // see COVERAGE LIMIT
      // (a door's thick EDGE, `0 6px 0 4px var(--edge…)`, sits only under it: it is what the door
      // stands on, in every state, and never what says "done")
      const colours = coloursIn(Object.values(ring).join(" ").replace(/\b0 [1-9]\d*px 0 \d+px var\(--edge[^)]*\)/g, ""));
      if (selfContrasting(colours)) { judged++; continue; }      // dark beside light reads on any surface
      for (const c of colours) {
        const cr = worst(c, deref(surf));
        if (cr == null) continue;                               // translucent — composites
        judged++;
        if (cr < 3) faint.push(`${r.sel} — ${c} on ${surf} is ${cr.toFixed(2)}:1 [${r.file}]`);
      }
    }
  }
  assert.ok(judged >= 5, `the ring scan must resolve surfaces to judge (judged ${judged})`);
  assert.deepEqual(faint, [], "a state ring the player cannot see:\n" + faint.join("\n"));
});

test("guardrail: no CSS declaration is WHOLLY DEAD — one selector, one owner", () => {
  // A declaration is WHOLLY DEAD when every selector in its rule is declared
  // again, for the same property, by a LATER rule in the same cascade context:
  // the same selector text is the same specificity, so the later one wins on
  // source order every time and the earlier can never paint. That is not
  // tidiness. It is how `.pattern__cell` came to be two games' cell at once —
  // What Comes Next's copy was dead for its whole life, and it took the ❓
  // slot's highlight down with it — and how `.coin` drew Piggy Bank's buttons
  // as Coin Mix-Up's 76px circles while Piggy Bank's `min-width` leaked the
  // other way and drew a penny and a nickel the same size. Whoever edits the
  // dead copy sees nothing change, which is the recorded ".td-abil at 52 vs
  // 60" defect: a size declared twice has no owner.
  //
  // What this deliberately does NOT flag, because it is the ordinary cascade:
  //  - a comma-LIST reset overridden for ONE member (`.tap, .choice { border:
  //    none }` then `.choice { border: 2px … }`): the reset still paints the
  //    other members, so it is alive;
  //  - an override inside an at-rule: it is conditional, so the base still
  //    paints whenever the condition fails. Each condition is its OWN context,
  //    and the same condition written twice is ONE context;
  //  - an earlier `!important` beaten only by a later plain declaration.
  //
  // The document is the PAGE in cascade order — main.css and td.css are one
  // document, wordcards.html's inline block is another — so a duplicate that
  // straddles two files is still caught.
  const blank = (x) => x.replace(/[^\n]/g, " ");
  const rulesOf = (chunk) => {
    // Comments and string contents are blanked to spaces (newlines kept, so
    // every offset — and so every line number — stays true): a brace inside
    // `content: "}"` would otherwise desync the walk and fail OPEN.
    const text = chunk.css.replace(/\/\*[\s\S]*?\*\//g, blank);
    const css = text.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (m) => m[0] + blank(m.slice(1, -1)) + m[0]);
    const out = [];
    (function walk(lo, hi, ctx) {
      let i = lo, start = lo;
      while (i < hi) {
        if (css[i] === "{") {
          const raw = css.slice(start, i), pre = raw.trim();
          let j = i + 1, d = 1;
          while (j < hi && d > 0) { if (css[j] === "{") d++; else if (css[j] === "}") d--; j++; }
          if (pre.startsWith("@")) {
            // @media/@supports hold RULES; @keyframes/@font-face do not.
            if (/^@(media|supports|layer|container)\b/.test(pre)) walk(i + 1, j - 1, ctx + " " + pre.replace(/\s+/g, " "));
          } else {
            const lead = start + (raw.length - raw.trimStart().length);
            out.push({
              ctx: ctx.trim() || "(top level)", file: chunk.file,
              line: chunk.line0 + css.slice(0, lead).split("\n").length,
              sel: text.slice(start, i).trim().replace(/\s+/g, " "), body: text.slice(i + 1, j - 1),
            });
          }
          i = j; start = j; continue;
        }
        if (css[i] === ";" || css[i] === "}") start = i + 1;
        i++;
      }
    })(0, css.length, "");
    return out;
  };
  // Split on commas and semicolons only at depth 0 and outside quotes, so
  // `:is(.a, .b)`, `[data-x="a,b"]` and `url(x;y)` stay whole.
  const splitTop = (x, sep) => {
    const parts = []; let d = 0, q = "", cur = "";
    for (const ch of x) {
      if (q) { if (ch === q) q = ""; cur += ch; continue; }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (ch === "(" || ch === "[") d++; else if (ch === ")" || ch === "]") d--;
      if (ch === sep && d === 0) { parts.push(cur); cur = ""; } else cur += ch;
    }
    parts.push(cur);
    return parts;
  };
  const declsOf = (body) => {
    const m = new Map();
    for (const d of splitTop(body, ";")) {
      const k = d.indexOf(":");
      if (k < 1) continue;
      const prop = d.slice(0, k).trim().toLowerCase(), v = d.slice(k + 1).replace(/\s+/g, " ").trim();
      if (prop && v) m.set(prop, { v, imp: /!\s*important$/i.test(v) });
    }
    return m;
  };

  const dead = [];
  let idiom = 0, rules = 0, contexts = 0;
  for (const page of PAGES) {
    const chunks = pageSheets(page);
    const all = chunks.flatMap(rulesOf).map((r) => ({
      ...r, mem: splitTop(r.sel, ",").map((x) => x.trim()).filter(Boolean), d: declsOf(r.body),
    }));
    // A page that loads CSS must yield rules, or a broken walk passes on nothing.
    if (chunks.some((c) => c.css.trim())) assert.ok(all.length > 0, `${page} loads CSS but the walk found no rules in it`);
    rules += all.length;
    const byCtx = new Map();
    for (const r of all) { if (!byCtx.has(r.ctx)) byCtx.set(r.ctx, []); byCtx.get(r.ctx).push(r); }
    contexts += byCtx.size;
    for (const list of byCtx.values()) {
      list.forEach((r, i) => {
        for (const [prop, dv] of r.d) {
          const killers = r.mem.map((sel) => list.slice(i + 1).find((q) =>
            q.mem.includes(sel) && q.d.has(prop) && !(dv.imp && !q.d.get(prop).imp)));
          const n = killers.filter(Boolean).length;
          if (n === r.mem.length) {
            dead.push(`${r.file}:${r.line} ${r.sel} { ${prop}: ${dv.v} } — declared again at ` +
              [...new Set(killers.filter(Boolean).map((k) => `${k.file}:${k.line}`))].join(", "));
          } else if (n) idiom++;
        }
      });
    }
  }
  // Floors, each for a different way this can pass while seeing nothing: the
  // walk finding no rules; never entering an at-rule (every media override
  // would then be invisible, rather than correctly ignored); and never meeting
  // the list-reset idiom at all, which would mean it never compared two rules.
  assert.ok(rules >= 1000, `the rule walk must find the app's rules (saw ${rules})`);
  assert.ok(contexts >= 8, `the walk must enter at-rule blocks as their own contexts (saw ${contexts})`);
  assert.ok(idiom >= 5, `the scan must meet the ordinary list-reset override (saw ${idiom})`);
  const brief = dead.length <= 12 ? dead : [...dead.slice(0, 12), `… and ${dead.length - 12} more`];
  assert.deepEqual(dead, [], `CSS that can never paint (${dead.length}) — delete it, or merge it into ` +
    `the rule that wins:\n  ${brief.join("\n  ")}`);
});

test("all scripts are valid JavaScript", () => {
  for (const f of SCRIPTS) execFileSync(process.execPath, ["--check", path.join(root, f)]);
});

test("guardrail: no NEW flex+gap rule may space tappable children (iOS 14.2 has no flex-gap)", () => {
  // Deep-audit law: Safari 14.0 (Josh's iPad) drops gap in FLEX layout (grid gap
  // works). Every container that spaces tappable children now uses grid or
  // margins. The flex+gap rules below are the audited DECORATIVE survivors
  // (emoji piles, scenes, non-tap art). Adding a new flex+gap rule fails this
  // test: use display:grid (grid-auto-flow: column for a row) or child margins
  // if the children are tappable, else add the selector here with care.
  //
  // THE PREDICATE FIRST, because shipped data cannot falsify it: no rule in the
  // app uses a gap LONGHAND today, so reverting GAP_DECL to the old
  // `[^-a-z]gap:` leaves every clause below green while the law goes blind to
  // `row-gap` / `column-gap` / `grid-gap` — which Safari 14 drops in flex
  // exactly as it drops the shorthand. So the widening is proven on synthetic
  // declarations, the same move the "Two Words Make One" test makes when it
  // forces `gap: normal` to reproduce a platform that is not in the sandbox.
  for (const decl of ["gap: 8px", "gap:8px", "gap : 8px", "row-gap: 8px", "column-gap: 8px",
                      "grid-gap: 8px", "grid-row-gap: 8px", "grid-column-gap: 8px"]) {
    assert.ok(GAP_DECL.test("{" + decl + ";}"), `GAP_DECL misses "${decl}" — iOS 14.2 drops it in flex just like the shorthand`);
    assert.ok(GAP_DECL.test("{color:red;" + decl + ";}"), `GAP_DECL misses "${decl}" mid-rule`);
  }
  for (const decl of ["background: red", "-webkit-column-gap: 8px", "gap-thing: 8px", "grid-template-columns: 1fr"]) {
    assert.ok(!GAP_DECL.test("{" + decl + ";}"), `GAP_DECL fires on "${decl}", which is not a gap declaration`);
  }
  // …and it must have ONE owner: three laws asked this question with three
  // different patterns, which is how two of them stayed blind to `gap : 8px`
  // as well. Derived over every regex literal in this file rather than banning
  // the three spellings that happened to exist (comment-stripped, for the
  // NINTH recorded time — the comment above quotes the pattern it replaced).
  const selfSrc = read("tests/site.test.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const literals = selfSrc.match(/\/(?:\\.|\[[^\]]*\]|[^/\n\\])+\/[gimsuy]*/g) || [];
  assert.ok(literals.length >= 100, `only ${literals.length} regex literals found in this file — the one-owner scan failed OPEN`);
  const gapPatterns = literals.filter((r) => /gap(\\s\*)?:/.test(r));
  assert.equal(gapPatterns.length, 1,
    `${gapPatterns.length} regex literals test for a gap declaration (${gapPatterns.join(" | ")}) — GAP_DECL is the one owner, so a second copy can (and did) go blind to a spelling the others catch`);
  assert.ok(selfSrc.split("GAP_DECL").length - 1 >= 4, "the three gap laws must READ the owner, not re-derive it");

  const ALLOWED = new Set([
    ".add__group",
    ".add__pile",
    ".add__scene",
    ".at__train",
    ".bal__beam",
    ".bal__pan",
    ".bigadd",
    ".bigadd__num",
    ".bigadd__rods",
    ".bounce__pole",
    ".bridge",
    ".bridge__stones",
    ".buddy",
    ".cake__flames",
    ".cert__stickers",
    ".clue__bar",
    ".coin__shop",
    ".coinmix__pile",
    ".conj__clue",
    ".dm__scene",
    ".double__wing",
    ".double__wings",
    ".drum__dots",
    ".dt__train",
    ".find__egs",
    ".find__target",
    ".fs__plate",
    ".game__prompt",
    ".graph__col",
    ".gw__model, .gw__ask",
    ".hl-lineup",
    ".hl-run",
    ".hop__path",
    ".house__build",
    ".line__row",
    ".listen__pair",
    ".listen__q",
    ".listen__scene",
    ".ml__word",
    ".mt__car",
    ".muncher__card",
    ".muncher__tower",
    ".nh__slots",
    ".nickel__pile",
    ".ns__slots",
    ".pattern__row",
    ".pattern__seq",
    ".pizza__plate",
    ".pizza__plates",
    ".pond__scene",
    ".pv__pile",
    ".race__lane",
    ".race__track",
    ".sandwich__tray",
    ".sb__line",
    ".seesaw",
    ".sentence",
    ".setclock__row",
    ".sort__bin",
    ".spy__target",
    ".sw__window",
    ".table__outlines",
    ".tall__col",
    ".tall__measure",
    ".tenf",
    ".tenf__extra",
    ".tile",
    ".treasure__chest",
    ".truck__bed",
    ".truck__rig",
    ".wh__row",
    ".wi__clues",
    ".word__slots"
  ]);
  // The FORT's stylesheet was never scanned — the guardrail read main.css only,
  // so all 16 of td.css's flex+gap rules shipped unaudited, and on Josh's iPad
  // the top bar's buttons, the tower panel, the difficulty chips and every
  // dialog's button row (Leave / Keep playing) sat flush against each other.
  // Its survivors are card/HUD internals: one tappable card's own contents, or
  // text that is never tapped at all.
  const ALLOWED_TD = new Set([
    ".td-ach",       // badge card internals (icon / name / desc)
    ".td-buy",       // inside ONE build button (icon / role / price)

    ".td-level",     // inside ONE level card (number / name / stars)
    ".td-node",      // inside ONE star-tree button (icon / body / cost)
    ".td-toast",     // pointer-events: none by design
  ]);
  for (const [file, allow] of [["styles/main.css", ALLOWED], ["styles/td.css", ALLOWED_TD]]) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = css.match(/[^{}]+\{[^{}]*\}/g) || [];
    for (const rule of rules) {
      const sel = rule.slice(0, rule.indexOf("{")).trim().replace(/\s+/g, " ");
      const body = rule.slice(rule.indexOf("{"));
      if (/display:\s*(inline-)?flex/.test(body) && GAP_DECL.test(body)) {
        assert.ok(allow.has(sel),
          `new flex+gap rule "${sel}" in ${file} — flex-gap is DROPPED on iOS 14.2; use grid (gap works) or child margins for tappable children, or allowlist it if purely decorative`);
      }
    }
  }
  // …and a `gap` on a selector that INHERITS display:flex is the same bug with
  // no `display` to spot it. td.css's `.td-bar--play` carried one: 8px that a
  // modern browser ADDED to the child margins and iOS 14.2 dropped entirely.
  // The clause written for it was fenced to selectors starting `.td-bar`, in ONE
  // stylesheet — and td.css now carries no such rule at all, so that fence guarded
  // an EMPTY population while main.css carried seven of exactly this shape.
  //
  // The inherited display IS derivable without resolving the cascade, because
  // some properties exist under only one of them: flex-direction/flex-wrap/
  // flex-flow are flex-only, and grid-template-*/grid-auto-* are grid-only. Grid
  // gap WORKS on Safari 14, so only the flex ones are dropped — and each of those
  // must be decoration, exactly like the same-rule allowlist above. A rule with
  // NEITHER signal is unanalyzable from the text, so it must declare its display.
  const INHERITED_FLEX_GAP = new Set([
    ".nm__group",   // 3px between the number-friend's cubes, inside ONE .choice
    ".cater__row",  // 2px between the emoji inside one caterpillar card
    ".mt__choice",  // 2px, icon above its abbreviation, inside one .choice
    ".af__bin",     // 4px, bin icon above its label, inside one .choice
    ".tidy__bin",   // 2px, bin icon above its label, inside one .choice
  ]);
  let inherited = 0;
  for (const [file, raw] of SHEETS) {
    for (const m of raw.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = m[1].trim().replace(/\s+/g, " "), body = m[2];
      if (!GAP_DECL.test(body)) continue;
      if (/display\s*:\s*[\w-]+/.test(body)) continue; // declared: handled above
      inherited += 1;
      const isFlex = /flex-(direction|wrap|flow)\s*:/.test(body);
      const isGrid = /grid-(template|auto|area)/.test(body);
      assert.ok(isFlex || isGrid,
        `${file}: "${sel}" sets gap and declares no display, and nothing in it says whether it inherits flex (iOS 14.2 DROPS the gap) or grid (fine) — declare the display`);
      if (isFlex) {
        assert.ok(INHERITED_FLEX_GAP.has(sel),
          `${file}: "${sel}" sets gap and inherits display:flex — iOS 14.2 DROPS it; use child margins, or allowlist it if purely decorative`);
      }
    }
  }
  assert.ok(inherited >= 5, `only ${inherited} gap-without-display rules found — the scan failed OPEN`);
});

test("guardrail: a PICTURE emoji must carry VS16 (text-default ones render monochrome)", () => {
  // Some emoji default to TEXT presentation (Emoji_Presentation=No): without a
  // trailing U+FE0F they render as a thin monochrome glyph, not the colour
  // picture. The fort shipped nine of them — the Plastic Knight's 🛡, the Bed
  // Monster's 🛏 (also the bedroom's spawn marker ON the battlefield), the Couch
  // Cushion's 🛋, the Vacuum King's 🌪, the Attic's 🕯 (a bare sliver), the HUD's
  // ❤, the Fan's ❄, the summary's 🏗 and the boss klaxon's ⚠ — while the SAME
  // heart and shield were written correctly (❤️ 🛡️) a few lines away, which is
  // what gives it away as an accident rather than a choice. Same class as the
  // "no emoji newer than 13.0" scan: how a glyph actually renders on the device
  // is part of correctness.
  const TEXT_DEFAULT = new Set([
    0x203C, 0x2049, 0x2122, 0x2139, 0x2194, 0x2195, 0x2196, 0x2197, 0x2198, 0x2199, 0x21A9, 0x21AA,
    0x2328, 0x23CF, 0x23ED, 0x23EE, 0x23EF, 0x23F1, 0x23F2, 0x23F8, 0x23F9, 0x23FA, 0x24C2,
    0x25AA, 0x25AB, 0x25B6, 0x25C0, 0x25FB, 0x25FC, 0x2600, 0x2601, 0x2602, 0x2603, 0x2604,
    0x260E, 0x2611, 0x2618, 0x261D, 0x2620, 0x2622, 0x2623, 0x2626, 0x262A, 0x262E, 0x262F,
    0x2638, 0x2639, 0x263A, 0x2640, 0x2642, 0x265F, 0x2660, 0x2663, 0x2665, 0x2666, 0x2668,
    0x267B, 0x267E, 0x2692, 0x2694, 0x2695, 0x2696, 0x2697, 0x2699, 0x269B, 0x269C, 0x26A0,
    0x26B0, 0x26B1, 0x26C8, 0x26CF, 0x26D1, 0x26D3, 0x26E9, 0x26F0, 0x26F1, 0x26F4, 0x26F7,
    0x26F8, 0x26F9, 0x2702, 0x2708, 0x2709, 0x270C, 0x270D, 0x270F, 0x2712, 0x2714, 0x2716,
    0x271D, 0x2721, 0x2733, 0x2734, 0x2744, 0x2747, 0x2763, 0x2764, 0x27A1, 0x2934, 0x2935,
    0x2B05, 0x2B06, 0x2B07, 0x1F321, 0x1F324, 0x1F325, 0x1F326, 0x1F327, 0x1F328, 0x1F329,
    0x1F32A, 0x1F32B, 0x1F32C, 0x1F336, 0x1F37D, 0x1F396, 0x1F397, 0x1F399, 0x1F39A, 0x1F39B,
    0x1F39E, 0x1F39F, 0x1F3CB, 0x1F3CC, 0x1F3CD, 0x1F3CE, 0x1F3D4, 0x1F3D5, 0x1F3D6, 0x1F3D7,
    0x1F3D8, 0x1F3D9, 0x1F3DA, 0x1F3DB, 0x1F3DC, 0x1F3DD, 0x1F3DE, 0x1F3DF, 0x1F3F3, 0x1F3F5,
    0x1F3F7, 0x1F43F, 0x1F441, 0x1F4FD, 0x1F549, 0x1F54A, 0x1F56F, 0x1F570, 0x1F573, 0x1F574,
    0x1F575, 0x1F576, 0x1F577, 0x1F578, 0x1F579, 0x1F587, 0x1F58A, 0x1F58B, 0x1F58C, 0x1F58D,
    0x1F590, 0x1F5A5, 0x1F5A8, 0x1F5B1, 0x1F5B2, 0x1F5BC, 0x1F5C2, 0x1F5C3, 0x1F5C4, 0x1F5D1,
    0x1F5D2, 0x1F5D3, 0x1F5DC, 0x1F5DD, 0x1F5DE, 0x1F5E1, 0x1F5E3, 0x1F5E8, 0x1F5EF, 0x1F5F3,
    0x1F5FA, 0x1F6CB, 0x1F6CD, 0x1F6CE, 0x1F6CF, 0x1F6E0, 0x1F6E1, 0x1F6E2, 0x1F6E3, 0x1F6E4,
    0x1F6E5, 0x1F6E9, 0x1F6F0, 0x1F6F3,
  ]);
  // DELIBERATELY monochrome: these are control glyphs on a coloured button, and
  // a boxed colour emoji would look worse. Anything not on this list is a
  // picture and must be explicit about wanting colour.
  const UI_GLYPHS = new Set([0x25B6, 0x23F8, 0x21A9, 0x2194, 0x2B06, 0x23F1]);
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  // EVERY shipped script, derived from the same SCRIPTS list the ≤13.0 scan
  // uses — not a hand-written subset. The subset omitted `td-logic.js`, and the
  // Toybox Guide's trait lines live there: the Plastic Knight's 🛡 and the Couch
  // Cushion's 🛋 were re-introduced without VS16 and shipped past a green scan.
  // Exactly the "a stylesheet-scoped guardrail only guards that stylesheet"
  // lesson, one directory over. A scan's FILE LIST is part of the scan.
  const files = [...PAGES, ...SCRIPTS];
  // toys.js's two look-up tables (which emoji has which picture) are names to
  // match, written without the U+FE0F every page's own emoji is matched without.
  // Nothing on a page is ever written from them: a picture carries the page's own.
  const tables = /const (?:(?:THINGS|SAME) = \{[^}]*\}|COVERS = "[^"]*");/g, src = (f) => (f === "scripts/toys.js" ? strip(read(f)).replace(tables, "") : strip(read(f)));
  assert.equal((strip(read("scripts/toys.js")).match(tables) || []).length, 3, "fixture: the three tables were found");
  const bad = [];
  for (const f of files) {
    const cps = Array.from(src(f));
    for (let i = 0; i < cps.length; i++) {
      const cp = cps[i].codePointAt(0);
      if (!TEXT_DEFAULT.has(cp) || UI_GLYPHS.has(cp)) continue;
      if (cps[i + 1] && cps[i + 1].codePointAt(0) === 0xFE0F) continue;
      bad.push(f + ": U+" + cp.toString(16).toUpperCase() + " " + cps[i] + " (" + cps.slice(Math.max(0, i - 12), i + 8).join("").replace(/\n/g, " ") + ")");
    }
  }
  assert.deepEqual(bad, [],
    "picture emoji rendering as a monochrome glyph — append U+FE0F (️) or pick a colour-presentation emoji:\n" + bad.join("\n"));
});

test("🎊 confetti falls by the clock, not by the picture: the same on a screen that draws 30, 60 or 120 a second; sharp; and the stars are the app's own toy stars", () => {
  // It moved once per picture: twice as fast on a 120Hz phone, half as fast in low power mode.
  const vm = require("node:vm");
  const run = (hz, what, { cut, dpr = 3, calm = false } = {}) => {
    let seed = 7, q = [], seen = [], drawn = [], emoji = 0;
    const cvs = [];
    const math = Object.create(Math);
    for (const k of Object.getOwnPropertyNames(Math)) math[k] = Math[k];
    math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const ctx = new Proxy({}, { set: (o, k, v) => { o[k] = v; return true; }, get: (o, k) => k in o ? o[k]
      : k === "translate" ? (x, y) => seen.push([x, y, 0]) : k === "drawImage" ? (img) => drawn.push(img) : k === "fillText" ? () => { emoji++; } : () => {} });
    const box = { Math: math, requestAnimationFrame: (f) => q.push(f), devicePixelRatio: dpr, innerWidth: 402, innerHeight: 874, matchMedia: () => ({ matches: calm }),
      JoshToys: cut && { cut },
      document: { body: { appendChild() {} }, createElement: () => { const c = { style: {}, setAttribute() {}, getContext: () => ctx, remove() { c.gone = true; } }; cvs.push(c); return c; } } };
    box.window = box;
    vm.runInNewContext(read("scripts/effects.js"), box);
    what(box.JoshEffects);
    const at = {}; let t = 5000, ms = 0;
    const size = cvs[0] && [cvs[0].width, cvs[0].height];
    while (q.length && ms < 20000) {
      seen = []; const l = q.splice(0); l.forEach((f) => f(t));
      if (Math.abs(ms % 400) < 0.01 || 400 - ms % 400 < 0.01) at[Math.round(ms)] = seen;
      t += 1000 / hz; ms += 1000 / hz;
    }
    return { at, ms, size, drawn, emoji, cvs };
  };
  for (const [name, what] of [["a right answer", (F) => F.confetti({ count: 60, at: { x: 200, y: 600 } })], ["a win", (F) => F.confetti()], ["the stars", (F) => F.stars()]]) {
    const at60 = run(60, what);
    assert.ok(at60.ms > 1000 && at60.ms < 5000, `${name}: over in ${at60.ms}ms`);
    for (const hz of [30, 120]) {
      const r = run(hz, what);
      assert.ok(Math.abs(r.ms - at60.ms) < 150, `${name} lasts ${Math.round(r.ms)}ms at ${hz} a second and ${Math.round(at60.ms)}ms at 60`);
      const [a, b] = [at60.at[800], r.at[800]];
      assert.ok(a.length > 30 && Math.abs(a.length - b.length) <= 6, `${name}: ${a.length} and ${b.length} pieces in the air`);
      const mid = (l) => l.reduce((n, p) => n + p[1], 0) / l.length; // how far down they are, on average
      assert.ok(Math.abs(mid(a) - mid(b)) < 25, `${name}, after 0.8s: at ${Math.round(mid(b))} down the screen at ${hz} a second, at ${Math.round(mid(a))} at 60`);
    }
    assert.ok(at60.cvs.length === 1 && at60.cvs[0].gone && at60.cvs[0].width === 0, `${name}: the canvas is taken away, and its memory given back`);
    assert.deepEqual(at60.size, [804, 1748], `${name}: two dots to a pixel on his phone`);
    assert.deepEqual(run(60, what, { dpr: 1 }).size, [402, 874]);
    assert.equal(run(60, what, { calm: true }).cvs.length, 0, `${name}: nothing at all with less motion`);
    assert.equal(at60.emoji, 0, `${name}: no plain emoji falls`);
  }
  // a right answer's handful starts where he tapped
  const first = run(60, (F) => F.confetti({ count: 60, at: { x: 90, y: 640 } })).at[0];
  assert.ok(first.every((p) => Math.abs(p[0] - 90) < 25 && Math.abs(p[1] - 640) < 25), "it comes from the answer");
  // the star he sees is the picture from the sheet of signs, once it is here; before that a painted one
  let asked = null;
  const late = run(60, (F) => F.stars(), { cut: (e, then, small) => { asked = [e, small]; } });
  assert.deepEqual(asked, ["⭐", true]); assert.equal(late.drawn.length, 0);
  assert.ok(run(60, (F) => F.stars(), { cut: (e, then) => then("STAR") }).drawn.every((x) => x === "STAR"));
  assert.ok(run(60, (F) => F.stars(), { cut: (e, then) => then("STAR") }).drawn.length > 1000);
});

test("guardrail: app-wide deep-audit fixes stay wired (speech gate, confetti cap, SW hygiene, fort merge)", () => {
  // RULE 7 source-locks for the 27-defect app-wide audit (behavioral tests live
  // in e2e/td/offline suites; these keep the load-bearing lines from vanishing).
  const fw = read("scripts/framework.js");
  assert.match(fw, /const live = \(\) => !screen\.hidden;/, "there is ONE 'is this game on screen' predicate");
  assert.match(fw, /const sayLive = \([^)]*\) => \{ if \(live\(\)\)/, "framework speech is gated on screen visibility");
  // MEASURED 2026-08: winCue/goodCue/bumpCue and every spoken line were gated,
  // and the two lines BETWEEN them — FX.confetti() and FX.stars() — were not, so
  // a game that defers its win behind a raw timer rained confetti over the
  // launcher (proven on color-number / drive-home / how-tall / sink-float). Every
  // celebration now goes through the same `cue()`; a bare call is the regression.
  assert.match(fw, /const cue = \(fn\) => \{ try \{ if \(live\(\)\) fn\(\); \}/, "one owner for every celebration cue");
  for (const line of fw.split("\n")) {
    if (line.trim().startsWith("//")) continue;
    if (!/FX\.(confetti|stars)\s*\(/.test(line)) continue;
    assert.match(line, /cue\(/, `framework fires a celebration outside cue(): ${line.trim()}`);
  }
  for (const c of ["winCue", "goodCue", "bumpCue"]) {
    assert.match(fw, new RegExp(`cue\\(\\(\\) => A\\.${c} && A\\.${c}\\([a-z]?\\)\\)`), `${c} goes through cue()`);
  }
  assert.match(fw, /later\(fn, ms\)/, "api.later exists (auto-cleared timers)");
  // the PROPERTY, not the line: __onHide also pauses a round's end now (see
  // "THE ANSWERED ROUND IS OVER"), and a literal pin of its old one-call body
  // turned a law about timers into a law about spelling
  assert.match(fw, /screen\.__onHide = \(\) => \{[^}]*\bclearTimers\(\);[^}]*\}/, "screens clear their timers on hide");
  const mainjs = read("scripts/main.js");
  assert.match(mainjs, /s\.__onHide\) \{ try \{ s\.__onHide\(\); \}/, "route() fires __onHide on the screens it hides");
  assert.match(mainjs, /speechSynthesis\.cancel\(\)/, "route() cancels in-flight speech");
  assert.match(mainjs, /if \(id\) \{ location\.hash = ""; return; \}/, "junk hashes clear the hash (hl theme re-syncs)");
  const fx = read("scripts/effects.js");
  assert.match(fx, /MAX_PIECES/, "confetti pool is capped");
  assert.ok(!/cssText = "position:fixed;inset:0/.test(fx), "no inset: shorthand in JS-injected styles either");
  const sw = read("sw.js");
  // Parse CORE here too rather than substring the file — same reason as above.
  const coreBlk = sw.match(/const CORE = \[([\s\S]*?)\n\];/);
  assert.ok(coreBlk, "sw.js must declare a CORE precache array");
  const coreParsed = [...coreBlk[1].matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/^\.\//, ""));
  assert.ok(coreParsed.length >= 20, `CORE parsed as only ${coreParsed.length} entries — near-vacuous`);
  assert.match(sw, /const trusted = \(res, isNav\) => res\.ok && \(isNav \|\| !\/text\\\/html\/i\.test\(/, "SW only runtime-caches trustworthy responses (poisoning fix)");
  assert.equal((sw.match(/cache\.put\(/g) || []).length, (sw.match(/if \(trusted\(/g) || []).length, "…and every store asks that first");
  assert.match(sw, /isNav \? caches\.match\("\.\/index\.html"\) : undefined/, "index.html falls back for NAVIGATIONS only");
  // PWA icons, DERIVED from the two places that declare them — the manifest and
  // the page — and checked on all three axes that can break an install. This
  // check carried BOTH of the defects this file keeps recording, at once: a
  // hand-written list of four (so a fifth manifest icon escaped it entirely) and
  // a whole-FILE `sw.includes(path)` (so a comment quoting the path satisfies
  // it, exactly the bug already fixed for the script precache above, where the
  // array is parsed). And nothing checked the files EXIST: a manifest naming an
  // icon that is not on disk is an install that fails on the device with the
  // suite green.
  const manifest = JSON.parse(read("manifest.webmanifest"));
  const icons = new Set((manifest.icons || []).map((i) => i.src.replace(/^\.\//, "")));
  for (const m of read("index.html").matchAll(/<link rel="[\w-]*icon" href="([^"]*assets\/[^"?]+)/g)) icons.add(m[1].replace(/^\.\//, ""));
  assert.ok(icons.size >= 3, `the icon scan must find the declarations (saw ${icons.size})`);
  // NOT an existsSync check: "the manifest's icons are on disk" is already
  // asserted where the manifest is parsed, and a near-duplicate is noise rather
  // than coverage. What is new is the PRECACHE, read off the parsed array.
  for (const icon of icons) {
    assert.ok(coreParsed.includes(icon),
      `PWA icon ${icon} is not in the SW precache, so an offline install has no icon`);
  }
  const tdm = read("scripts/td-main.js");
  // TD8 targeting has ONE owner: the button asks the engine which modes this run
  // allows and honours the result, instead of re-deriving "cheap" from save.meta
  // (which is a different source of truth from the engine's createEngine-time
  // `mods`, so the two could disagree and the label could lie).
  assert.match(tdm, /cur\.engine\.targetingModes\(\)/, "the targeting cycle asks the ENGINE for its legal modes");
  assert.ok(!/indexOf\("cheaptarget"\)/.test(tdm), "…and no longer re-derives the gated mode from save.meta");

  // TD-17: the diversion is TIMED, so it deliberately does NOT ride the
  // checkpoint — saving the route without its expiry tick would restore a
  // diversion that never ends (the free-upgrade this phase removed).
  assert.ok(!/leverRoute: st\.leverRoute/.test(tdm), "a TIMED diversion must not be written into the checkpoint");
  assert.match(tdm, /e\.state\.leverRoute = 0;\s*e\.state\.leverUntil = 0;\s*e\.state\.leverCd = 0;/,
    "a resumed run comes back on the short route with the lever armed");
  assert.match(tdm, /opts && opts\.force/, "persist() merges monotonic fields unless a deliberate reset forces");
  const hlm = read("scripts/hl-main.js");
  assert.match(hlm, /getElementById\("screen-" \+ h\)/, "hl theme only paints for REAL hl screens");
  const tdr = read("scripts/td-render.js");
  // TD-17: the ring now spans EITHER the hold or the cooldown depending on the
  // phase, and both come from RULES — never a literal duplicated in the renderer.
  assert.match(tdr, /RU = global\.TDData\.RULES/, "the lever ring reads RULES, never its own copy of the timings");
  assert.match(tdr, /RU\.leverHold \|\| 10/, "the diversion ring spans the ONE hold constant");
  assert.match(tdr, /RU\.leverCooldown \|\| 10/, "the re-arm ring spans the ONE cooldown constant");
});

// RULE 7 — the fort reset has ONE owner. This closes the save-field-coverage
// bug class documented twice already (`save.ach`, then `save.stars`): a reset
// path that misses a newly-persisted field leaves it `undefined` and the next
// win crashes on it. The grown-ups ⚙️ button and the __TD test hook must both
// build the fresh save in the SAME place, and it must cover every field the
// loader coerces at boot.
test("guardrail: __TD.script must tick and record the way the real loop does", () => {
  // TWO badges were undrivable for the same reason, and neither had anything to
  // do with the game state: __TD.script — how every fort test advances the
  // engine — advances it WITHOUT the side effects the real loop and the real UI
  // perform. 🧊 Ice Age is sampled per FRAME and its sampler lived inline in
  // loop(); 🎯 Pea Purist reads cur.lines, which the build BUTTON writes while
  // e.place() does not. The resume path already carried a comment about the
  // second one, which is the tell that this is a pattern rather than a one-off.
  //
  // Comment-stripped: a one-owner count is an identifier count, and this repo
  // has four recorded cases of a scan counting its own documentation.
  const m = read("scripts/td-main.js").split("\n")
    .map((l) => (/^\s*\/\//.test(l) ? "" : l.replace(/([^:])\/\/.*$/, "$1")))
    .join("\n");

  const defs = (m.match(/function sampleIceAge\(\)/g) || []).length;
  assert.equal(defs, 1, `the Ice Age sampler must be defined exactly once (found ${defs})`);
  // The gate and both guards belong INSIDE the owner. Asserted positively: the
  // first cut asserted that no OTHER site carries a `tick & 7` gate, and that is
  // a false-positive machine — the HUD has its own unrelated ~4Hz throttle
  // written with exactly that idiom, so it flagged working code the first time
  // it ran. Assert what the thing must BE, not what everything else must not be.
  const body = (m.match(/function sampleIceAge\(\)[\s\S]*?\n  \}/) || [""])[0];
  assert.match(body, /& 7\) !== 0\) return;/,
    "the sampler's per-frame gate must live inside it, so a call site cannot forget it");
  assert.match(body, /cur\.sawIce \|\| cur\.engine\.state\.cheated/,
    "…and so must the once-only and honest-run guards, or scripting it would award on a cheated run");

  const calls = (m.match(/(?<!function )\bsampleIceAge\(\)/g) || []).length;
  assert.ok(calls >= 3,
    `the sampler must run from the frame loop AND both scripted tick paths (found ${calls} call sites)`);
  assert.match(m, /for \(let i = 0; i < c\[1\]; i\+\+\) \{ e\.tick\(\); sampleIceAge\(\); \}/,
    "script's [\"tick\", n] must sample every tick, as the frame loop does");
  assert.match(m, /guard\+\+ < cap\) \{ e\.tick\(\); sampleIceAge\(\); \}/,
    "…and so must its untilPhase loop, which is where a whole wave actually runs");

  // …and the other skipped side effect: the line a scripted build used.
  assert.match(m, /if \(c\[0\] === "place"\) \{ const r = e\.place\(c\[1\], c\[2\]\); if \(r && r\.ok && cur\.lines\) cur\.lines\[c\[1\]\] = true; \}/,
    "script's place must record cur.lines like the build button does, or 🎯 Pea Purist can never earn from a scripted run");
});

test("guardrail: the fort reset has one owner, forces past the merge, and covers every persisted field", () => {
  const tdm = read("scripts/td-main.js");
  assert.match(tdm, /function freshSave\(/, "a single freshSave() factory builds the reset save");
  assert.match(tdm, /function resetProgress\(/, "a single resetProgress() owns the wipe");
  assert.match(tdm, /resetSave: \(\) => resetProgress\(/,
    "the __TD test hook routes through the ONE owner (never its own literal, which would drift)");
  assert.match(tdm, /resetSave: \(\) => resetProgress\(\{ dropRun: true \}\)/,
    "…and drops the parked run, or the next navigation re-checkpoints the run it just wiped");
  assert.match(tdm, /resetFort: \(\) => \{/, "the fort home's grown-ups reset is wired to a hook");
  assert.match(tdm, /resetProgress\(\{ keepPrefs: true, dropRun: true \}\)/,
    "the grown-ups reset keeps preferences and drops any parked run");
  // The reset MUST force: persist() otherwise folds the stored copy's monotonic
  // fields (stars / ach / endlessBest) straight back in and the wipe is a no-op.
  const body = tdm.slice(tdm.indexOf("function resetProgress("), tdm.indexOf("function resetProgress(") + 600);
  assert.match(body, /persist\(save, \{ force: true \}\)/, "a deliberate reset skips the two-tab monotonic merge");
  // Every field the boot loader coerces must appear in freshSave — and the LIST
  // IS DERIVED from the loader itself. It used to be seven hand-written names,
  // which is the defect class this repo keeps paying for ("a scan's own list is
  // part of the scan"): `save.bests`, `save.loadout` and `save.powers` all
  // landed after that list was written and none of them was covered by it. The
  // same gap in the loader's own defaults is what crashed the first win twice
  // (save.ach, then save.stars). Now a new persisted field is covered the
  // moment it is coerced at boot.
  const fresh = tdm.slice(tdm.indexOf("function freshSave("), tdm.indexOf("function resetProgress("));
  const coerced = new Set();
  for (const line of tdm.split("\n")) {
    let m = /^\s*if \(.*\bsave\.([A-Za-z]+)\b.*\)\s*save\.\1 =/.exec(line);        // if (!Array.isArray(save.x)) save.x = …
    if (!m) m = /^\s*if \(!\("([A-Za-z]+)" in save\)\)\s*save\.\1 =/.exec(line);   // if (!("midRun" in save)) save.midRun = …
    if (m) coerced.add(m[1]);
  }
  assert.ok(coerced.size >= 8, `the loader's coercions must be findable (found ${coerced.size}: ${[...coerced].join(", ")})`);
  for (const field of coerced) {
    assert.ok(new RegExp("\\b" + field + ":").test(fresh),
      `save.${field} is coerced at boot, so freshSave() must reset it — a reset path that misses a persisted ` +
      "field leaves it undefined, which is exactly how save.ach and save.stars each crashed a win");
  }
  for (const d of ["casual", "normal", "heroic"]) {
    assert.ok(new RegExp(d + ": \\{\\}").test(fresh), `freshSave() must clear the ${d} star ladder`);
  }
  // The gate itself: only the exact word clears anything, and the dialog never
  // touches storage — it calls the owner.
  const tdu = read("scripts/td-ui.js");
  assert.match(tdu, /UI\.showResetGate = function/, "the fort ships a type-the-word reset gate");
  assert.match(tdu, /=== "reset"/, "only the exact word 'reset' confirms");
  assert.ok(!/showResetGate[\s\S]{0,1200}localStorage/.test(tdu), "the reset dialog never writes storage itself");
  assert.match(tdu, /class="td-reset-open" type="button" data-adult="1"/,
    "the reset control is data-adult (small on purpose — the word gate is the lock, not the size)");
  // ONE toast implementation, and it mounts on the screen that is actually visible.
  assert.match(tdu, /UI\.notice = function/, "there is one toast implementation");
  // The badge path used to be a `UI.toast` wrapper delegating here. `announce()`
  // in td-main owns it now and routes by the run's PHASE — into the outcome box
  // when one is on screen, as a toast otherwise — because a toast paints UNDER an
  // overlay scrim and nearly every badge is earned at a win. The wrapper was
  // deleted as a trap (it bypassed that routing), so what this pins is the
  // PROPERTY it always meant: the badge announcement reaches the one toast
  // implementation rather than growing a second.
  assert.match(read("scripts/td-main.js"), /UI\.notice\(/,
    "the badge announcement goes through the one toast implementation");
  // The visible-screen rule now lives in ONE chooser shared by the toast AND
  // every overlay (see the hostScreen guardrail below) — the toast just uses it.
  assert.match(tdu, /const host = hostScreen\(\);/, "a toast mounts on the VISIBLE screen (a fort-home toast must be seen)");
});

// RULE 7 — an overlay parked on a HIDDEN screen is itself hidden. The guide,
// opened from the defeat overlay on the play screen, rendered as nothing until
// every overlay host went through one visible-screen chooser (the same class as
// the toast that hard-coded #screen-td-play).
test("guardrail: every fort overlay mounts on the VISIBLE screen, via one chooser", () => {
  const tdu = read("scripts/td-ui.js");
  assert.match(tdu, /function hostScreen\(\)/, "there is ONE host chooser");
  assert.match(tdu, /if \(play && !play\.hidden\) return play;/, "it prefers the play screen only when it is visible");
  assert.ok(!/doc\.getElementById\("screen-td-play"\)\.appendChild\(el\)/.test(tdu),
    "no overlay may hard-code the play screen as its host");
  assert.ok(!/doc\.getElementById\("screen-td-home"\)\.appendChild\(el\)/.test(tdu),
    "no overlay may hard-code the home screen as its host");
  const css = read("styles/td.css");
  assert.match(css, /#screen-td-play, #screen-td-home \{ position: relative; \}/,
    "both hosts are positioning contexts, or an absolutely-positioned overlay escapes them");
  // The guide is DERIVED from engine data, never a hand-written table that could drift.
  assert.match(tdu, /L\.reachedBy\(d\)/, "the guide reads reachedBy from the engine");
  assert.match(tdu, /L\.enemyTraits\(d\)/, "…and enemyTraits, so a new enemy explains itself");
  const tdl = read("scripts/td-logic.js");
  assert.match(tdl, /enemyTraits, reachedBy/, "both are exported for the guide AND the tests");
});

// RULE 7 — a new PERSISTED field must be covered at all three sites (loader
// defaults, freshSave, and the two-tab merge). save.ach and save.stars each
// crashed a win by missing one; save.bests is the third instance.
test("guardrail: TD-13 per-level bests are covered by loader, reset and merge", () => {
  const tdm = read("scripts/td-main.js");
  assert.match(tdm, /if \(!save\.bests \|\| typeof save\.bests !== "object"\) save\.bests = \{\};/, "the boot loader coerces save.bests");
  assert.match(tdm, /bests: \{\},/, "freshSave() clears save.bests");
  assert.match(tdm, /if \(other\.bests && typeof other\.bests === "object"\)/, "the two-tab merge folds save.bests");
  assert.match(tdm, /st\.levelId \+ ":" \+ st\.difficulty/, "a best is keyed by level AND difficulty — the ladders are independent");
  // The run tallies live in ENGINE STATE, not the capped event stream.
  const tdl = read("scripts/td-logic.js");
  // Each tally is asserted on its OWN, not as one literal line: pinning their
  // exact adjacency makes ADDING a tally break a law about where tallies live,
  // which is the whole-object-deepEqual defect in regex form (the reset guardrail
  // learned it the same way when a new setting landed). The claim is that they
  // live in engine state rather than the capped event stream, and a fourth tally
  // does not violate it.
  for (const [field, init] of [["dmgBy", "{}"], ["dmgByPad", "{}"], ["kills", "0"], ["goldEarned", "0"]]) {
    assert.match(tdl, new RegExp(field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ": " +
      init.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[,\\s]"),
      `the ${field} run tally must be initialised in engine state`);
  }
  assert.match(tdl, /const HOW_LINE = \{ dart: "dart", splash: "mortar", zap: "fan", melee: "camp"/,
    "one table maps the damage source to its tower line");
  assert.match(tdl, /state\.dmgBy\[src\] = \(state\.dmgBy\[src\] \|\| 0\)/, "attribution happens in the ONE damage path");
  // …and so does the PER-PAD attribution, in the same place, off the same `eff`.
  // Keyed by pad and not by tower id on purpose: a resumed run rebuilds towers
  // through place() and ids come from a counter enemies also consume, so a tally
  // keyed on an id credits the wrong gun after a restore.
  assert.match(tdl, /state\.dmgByPad\[srcId\] = \(state\.dmgByPad\[srcId\] \|\| 0\)/,
    "the per-pad tally is attributed in the ONE damage path too");
  assert.ok(!/dmgByPad\[[a-z]*\.?id\]/.test(tdl),
    "the per-pad tally must never be keyed on a tower id — those are reassigned on resume");
  assert.match(tdl, /delete state\.dmgByPad\[t\.padId\];/,
    "removeTower clears the pad's tally, or the next tower there inherits its work");
  // it rides the checkpoint, like the per-line tally beside it
  assert.match(tdm, /dmgByPad: Object\.assign\(\{\}, st\.dmgByPad\)/, "the checkpoint carries the per-pad tally");
  assert.match(tdm, /if \(mr\.dmgByPad\) e\.state\.dmgByPad = Object\.assign\(\{\}, mr\.dmgByPad\)/,
    "…and the resume restores it");
  assert.ok(!/cur\.stats\.dmg/.test(tdm), "no parallel event-based damage accounting (only the dart ever emitted a hit event)");
});

// A power the player can't read is a power that doesn't exist. Reported from
// real play: "it's not clear what the powers do".
test("guardrail: every ability names itself on its button and in the guide", () => {
  const data = require("../scripts/td-data.js");
  for (const a of data.ABILITIES) {
    assert.ok(a.short && a.short.length <= 8, `${a.id} needs a SHORT button label (got ${a.short})`);
    assert.ok(a.name && a.role, `${a.id} needs a full name and a role for the guide`);
  }
  const tdu = read("scripts/td-ui.js");
  assert.match(tdu, /td-abil__name">' \+ \(a\.short \|\| a\.name\)/, "the button shows the name, not just an icon and a price");
  // the SECTION marker, not a sentence of its copy — the prose is free to change
  assert.match(tdu, /sec\("🎒 Powers"\)/, "the guide has an abilities section");
  assert.match(tdu, /UI\.abilityHint = function/, "there is a hint line for armed/refused taps");
  const tdm = read("scripts/td-main.js");
  assert.match(tdm, /function abilityWhy\(/, "a refusal is explained in plain English");
  for (const reason of ["not-in-wave", "no-targets", "no-soldiers", "no-tower", "cooldown", "gold"]) {
    assert.ok(tdm.includes('"' + reason + '"'), `the refusal "${reason}" has a message`);
  }
  const tdl = read("scripts/td-logic.js");
  assert.match(tdl, /function abilityWouldDo\(/, "a no-op use is detected BEFORE gold or cooldown is spent");
});

// The same defect one layer down, and this one was a TRAP rather than a gap.
// MEASURED 2026-08: the branch buttons showed a name and a price, the guide
// covered lines and powers but not branches, and the only number anywhere was
// the panel's `dps` — which points the WRONG WAY here. Sniper Scope reads 47.3
// dps against the tier-3 dart's 34.3, yet converting every dart to Sniper loses
// L22/L26/L31 outright and 5 of 9 boss finales, because 85 damage a shot is
// overkill against 30 of the 42 non-boss bodies (median hp 34) and its real
// kill rate is a third of the tier-3's. The numbers are NOT the bug — Sniper is
// the anti-tough option and genuinely wins L12/L16 — the silence was.
test("guardrail: a fort control that SPENDS a resource shows the price on its face", () => {
  // Reported from real play: "buying extra gear doesn't specify cost". The ⚙️
  // Toy Energy exchange rendered as "⚙️ 0" with the gold price only in `title`
  // and `aria-label` — and a title is a HOVER affordance, which a touch device
  // does not have. So on the actual phone it was a buy button that never said
  // what it cost. That is the THIRD instance of this class (TD-12's abilities
  // lived only in an aria-label; then ⚙️ itself shipped unnamed), which is why
  // it is a guardrail and not just a fix.
  const ui = read("scripts/td-ui.js");
  assert.ok(/class="td-hud__chargeBuy"/.test(ui),
    "the ⚙️ exchange must have a visible price element, not just a title");
  assert.ok(/say\(buyEl, priceable\s*\?\s*price\s*\+\s*"🪙"/.test(ui),
    "…and it must be filled with the LIVE price from the engine");
  // The count and the price are separate nodes: a whole-node textContent write
  // is what forced the price into the title in the first place, because it
  // erased any child added beside the number.
  assert.ok(/querySelector\("\.td-hud__chargeN"\)/.test(ui),
    "the ⚙️ COUNT must be written into its own span, or the price node is erased every frame");
  const css = read("styles/td.css");
  assert.ok(/\.td-hud__chargeBuy\s*\{/.test(css), "the price line needs its own style");
});

test("guardrail: the fort's rapid-tap controls carry BOTH double-tap-zoom defences", () => {
  // Reported from real play: a double-tap on CALL / RUSH and on the ⚙️ buy
  // button zooms the page. `touch-action: manipulation` is declared page-wide,
  // on `.td-screen`, on each control and (now) on their containers — and it
  // intersects down the ancestor chain, so on paper the gesture is already
  // dead. It is a DEVICE-ONLY bug: WebKit is not installed in the dev sandbox,
  // so Chromium can neither prove nor disprove the iOS behaviour. When a layer
  // cannot be verified, it needs a second one working by a different mechanism.
  const css = read("styles/td.css");
  assert.ok(/\.td-controls,\s*\.td-hud,\s*\.td-abils,\s*\.td-bar\s*\{[^}]*touch-action:\s*manipulation/.test(css),
    "the fort's control CONTAINERS must declare touch-action too — the gaps between buttons are where a fumbled second tap lands");
  const ui = read("scripts/td-ui.js");
  assert.ok(/UI\.noDoubleTapZoom\s*=\s*function/.test(ui), "the touchend guard must exist");
  // It is worthless without { passive: false } — preventDefault is ignored in a
  // passive listener, which fails SILENTLY and would leave a guard that looks
  // present and does nothing.
  assert.ok(/addEventListener\("touchend",[\s\S]{0,400}?\{\s*passive:\s*false\s*\}/.test(ui),
    "the touchend guard must be non-passive, or its preventDefault is ignored");
  // …and it must actually be applied to the controls the report named.
  for (const sel of [".td-call", ".td-hud__charge"]) {
    assert.ok(new RegExp("noDoubleTapZoom[\\s\\S]{0,200}" + sel.replace(".", "\\.")).test(ui)
      || new RegExp(sel.replace(".", "\\.") + "[\\s\\S]{0,200}noDoubleTapZoom").test(ui),
      `${sel} must be guarded — it is one of the controls the report named`);
  }
  assert.ok(/UI\.noDoubleTapZoom\(b\)/.test(ui),
    "each ability tile must be guarded as it is built — the strip is rebuilt per run");
});

test("guardrail: every tier-4 branch states its ROLE where it is chosen and in the guide", () => {
  const data = require("../scripts/td-data.js");
  let branches = 0;
  for (const [line, T] of Object.entries(data.TOWERS)) {
    for (const [key, b] of Object.entries(T.branches || {})) {
      branches += 1;
      assert.ok(b.name, `${line}.${key} needs a name`);
      assert.ok(b.role && b.role.length >= 12,
        `${line}.${key} (${b.name}) needs a role line — a 300-gold choice with no explanation is a trap`);
      // The overkill law, derived rather than asserted about one branch: if a
      // SINGLE-TARGET shot lands more damage than MOST non-boss bodies have hp,
      // the role must say so, because paper dps tells the player the opposite.
      // Splash is deliberately exempt and this is not a get-out — the first cut
      // of this law flagged Big Bertha (105 dmg, 34/42 bodies) and that would
      // have been a FALSE warning: a shell applies its damage to every body in
      // the radius, so a big number lands on a clump rather than being thrown
      // away on one. Only a single-target branch can overkill.
      if (b.dmg && !b.splash) {
        const smaller = Object.values(data.ENEMIES).filter((e) => !e.boss && e.hp < b.dmg).length;
        const total = Object.values(data.ENEMIES).filter((e) => !e.boss).length;
        if (smaller / total > 0.6) {
          assert.match(b.role, /wasted|overkill|small bodies/i,
            `${b.name} one-shots ${smaller}/${total} non-boss bodies, so its role must warn about the waste`);
        }
      }
    }
  }
  assert.ok(branches >= 8, `expected the shipped branch set, saw ${branches}`);
  const tdm = read("scripts/td-main.js");
  // The panel DERIVES its branch buttons. This was the only place in the fort
  // that hard-coded "a"/"b" — the engine's branch() has always been generic and
  // the guide already derived — so a line with three ultimates needs no code
  // hunt. Pinned as a derivation rather than a per-key list, because a per-key
  // list is exactly the thing that goes stale.
  assert.match(tdm, /const keys = Object\.keys\(def\.branches \|\| \{\}\)/,
    "the tower panel must DERIVE its branch buttons — a hard-coded a/b is how a shipped branch becomes unreachable");
  assert.match(tdm, /data-b="' \+ k \+ '"/, "…and render one button per key");
  assert.match(tdm, /td-branch__role">' \+ b\.role/, "the branch BUTTON renders its role");
  assert.match(tdm, /b\.name \+ " — " \+ b\.role/, "…and so does its aria-label");
  // The row is sized to the COUNT: a third card left to wrap measured 239 → 350px
  // and fell past the fold at 320x480, 320x568 and landscape 844x390.
  assert.match(tdm, /td-branchrow--' \+ keys\.length/,
    "the branch row must carry its own count, so N cards stay on ONE row");
  const tdu = read("scripts/td-ui.js");
  assert.match(tdu, /const branchRow = \(k\) => Object\.keys\(T\[k\]\.branches/,
    "the guide DERIVES its branch rows from the data, so a ninth branch documents itself");
  assert.match(tdu, /\+ branchRow\(k\)\)\.join\(""\)/, "…and the tower list actually renders them");
  const css = read("styles/td.css");
  assert.match(css, /\.td-branch__role \{[^}]*margin-top/,
    "the role line is spaced with a child margin, never flex gap (Safari 14.0 drops it)");
});

// 🧸 Kid Fort was RETIRED (owner, 2026-08) — it was never used. It is removed
// WHOLE rather than just unhooked: a difficulty nothing can select is the
// dead-feature class this project has already paid for twice (heroic shipped
// with no selector; World 4's levels shipped with no card). This guardrail
// fails if any half of it creeps back — a button with no mode, or a mode with
// no button — and it is the reason `noLose` no longer exists anywhere.
test("guardrail: the retired Kid Fort mode is gone from EVERY layer, not just the button", () => {
  const layers = {
    "scripts/td-ui.js": [/td-kid-open/, /Kid Fort/],
    "scripts/td-main.js": [/kidFort/, /td-kid/, /=== "kid"/],
    "scripts/td-data.js": [/^\s*kid: \{/m],
    "styles/td.css": [/^body\.td-kid/m],
  };
  for (const [file, pats] of Object.entries(layers)) {
    // strip comments — the removal is DOCUMENTED in each file, and a guardrail
    // that matches its own explanation is the recurring self-match trap.
    const src = read(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const p of pats) assert.ok(!p.test(src), `${file} still carries kid-mode code (${p})`);
  }
  // The engine's lose site must be unconditional now — no flag may spare a run.
  const tdl = read("scripts/td-logic.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/noLose/.test(tdl), "the engine must not read a no-lose flag any more");
  const DATA = require("../scripts/td-data.js");
  const diffs = Object.keys(DATA.DIFFICULTIES);
  assert.ok(diffs.length >= 3, "casual/normal/heroic still ship");
  for (const d of diffs) assert.ok(!DATA.DIFFICULTIES[d].noLose, `${d} must be losable — no difficulty may be exempt`);
});

// Haptics + wake lock are BOTH platform-gated. The point of these guardrails is
// that neither may silently pretend to work on a device that doesn't support it.
test("guardrail: haptics and wake lock are feature-checked, never assumed", () => {
  const m = read("scripts/td-main.js");
  // Vibration: Safari on iOS has never shipped navigator.vibrate, so this MUST be
  // a real capability check, not a call that quietly no-ops (or throws).
  assert.match(m, /typeof global\.navigator\.vibrate !== "function"\) return false/,
    "haptics check for real support (iOS Safari has none)");
  assert.match(m, /prefers-reduced-motion[\s\S]{0,24}return false/,
    "a buzz is motion — respect prefers-reduced-motion");
  assert.match(m, /if \(!CAN_BUZZ \|\| !save\.settings\.sfx\) return;/,
    "haptics obey the same toggle as sound");
  assert.match(m, /function sfx\(kind, arg\) \{\n    buzz\(kind\);/,
    "haptics ride the SAME call site as audio, so a new cue gets both for free");
  // Wake lock: needs Safari 16.4+, so it must degrade silently on the iOS 14.2 floor.
  assert.match(m, /if \(!global\.navigator \|\| !global\.navigator\.wakeLock\b/,
    "wake lock is feature-checked (a clean no-op below iOS 16.4)");
  assert.match(m, /doc\.addEventListener\("visibilitychange"/,
    "the lock is re-acquired when the tab returns — the browser drops it on background");
  assert.match(m, /function letSleep\(\)/, "…and released when the battle stops");
  assert.match(m, /function stopLoop\(\)[\s\S]{0,160}letSleep\(\);/, "stopping the loop releases the lock");
  // ONE owner. The first cut acquired in startLevel and released only in
  // stopLoop, so pausing or quitting to the fort mid-run held the lock for ever
  // while you browsed the star tree. keepAwake/letSleep must therefore be
  // reachable ONLY through syncWake(), which reads one predicate.
  assert.match(m, /function wakeWanted\(\)/, "the wake lock has ONE predicate");
  assert.match(m, /function syncWake\(\) \{ if \(wakeWanted\(\)\) keepAwake\(\); else letSleep\(\); \}/,
    "…and ONE owner that applies it");
  // COMMENT-STRIPPED, because a one-owner count is an identifier count and the
  // rule is explained in prose right beside the code it governs — so the scan
  // matches its own documentation and reports call sites that are sentences.
  // (The keepAwake count below survived only because its comment happens to
  // write "keepAwake/letSleep" without the parens.) Cuts at `//` unless it is
  // part of a `://`, so a URL in a string cannot swallow a real call.
  const mCode = m.split("\n")
    .map((l) => (/^\s*\/\//.test(l) ? "" : l.replace(/([^:])\/\/.*$/, "$1")))
    .join("\n");
  const strayWake = (mCode.match(/(?<!function )\bkeepAwake\(\)/g) || []).length;
  assert.equal(strayWake, 1, `keepAwake() must be called ONLY from syncWake (found ${strayWake})`);
  // Every place that flips `cur.paused` must re-sync the lock within a few lines.
  // Matching the exact surrounding text is brittle (and was: an unrelated edit to
  // the same line broke it) — assert the PROPERTY instead.
  const pausedWrites = [...m.matchAll(/cur\.paused = (?:true|false)/g)];
  assert.ok(pausedWrites.length >= 4, `the pause flag is written in several places (${pausedWrites.length})`);
  for (const w of pausedWrites) {
    const after = m.slice(w.index, w.index + 320);
    assert.match(after, /syncRun\(\)/,
      `every write to cur.paused must re-sync the run — none found after "${m.slice(w.index, w.index + 60).split("\n")[0]}"`);
  }
  // …and the lock's own visibilitychange listener must be the composed one (a
  // bare /visibilitychange/ match is satisfied by the unrelated auto-pause listener).
  assert.match(m, /addEventListener\("visibilitychange", syncRun\)/,
    "the run's visibilitychange listener is syncRun itself, not an unrelated one");

  // THE SOUNDTRACK NEEDS THE SAME THING, and shipped with none of it: it was
  // started in startLevel and stopped only in stopLoop, so backgrounding the
  // tab left the loop scheduling (throttled to ~1Hz — the march becomes a
  // drone while you are in another app) and quitting to the fort played
  // battle music over the menu. That is the wake lock's own bug, one
  // lifecycle over, so it gets the same shape: one predicate, one owner.
  assert.match(m, /function musicWanted\(\)/, "the soundtrack has ONE predicate");
  assert.match(m, /function syncMusic\(\) \{ if \(musicWanted\(\)\) \{ if \(!musicTimer\) startMusic\(\); \} else stopMusic\(\); \}/,
    "…and ONE owner that applies it — the !musicTimer guard matters, or every pause/resume/route restarts the phrase");
  const strayMusic = (mCode.match(/(?<!function )\bstartMusic\(\)/g) || []).length;
  assert.equal(strayMusic, 1, `startMusic() must be called ONLY from syncMusic (found ${strayMusic})`);
  // The two predicates genuinely disagree about a paused battle (a pause menu
  // sits over a visible field and keeps its music), so they stay separate —
  // but every CALL SITE takes both, or the halves drift exactly as the wake
  // lock's acquire and release once did.
  assert.match(m, /function syncRun\(\) \{ syncWake\(\); syncMusic\(\); \}/,
    "one composed owner, so a future state cannot remember the lock and forget the music");
  const strayWakeOwner = (mCode.match(/(?<!function )\bsyncWake\(\)/g) || []).length;
  assert.equal(strayWakeOwner, 1, `syncWake() must be reached only through syncRun (found ${strayWakeOwner})`);
  // Every cue is real, in BOTH directions. This was a hand-written list of six
  // against a table of twenty-five — so nineteen cues were outside the law,
  // including `buycharge`, the very cue whose absence was the defect it was
  // written for (sfx() is an if/else chain, so a name with no branch falls
  // straight through and plays NOTHING). Derived now, so a new cue inherits it.
  const sfxBody = (() => {
    const i = mCode.indexOf("function sfx(kind, arg)");
    const j = mCode.indexOf("\n  function ", i + 10);
    assert.ok(i > 0 && j > i, "the sfx() body is one region");   // a bad slice must not pass vacuously
    return mCode.slice(i, j);
  })();
  const cueDefined = new Set([...sfxBody.matchAll(/kind === "([a-z-]+)"/g)].map((x) => x[1]));
  const cueFired = new Set();
  for (const call of mCode.matchAll(/\bsfx\(([^)]*)\)/g)) {
    // A cue can be raised through a ternary — sfx(e.shielded ? "shielded" : "leak")
    // — so a first-argument-literal scan would report two LIVE cues as dead. And
    // a comparison operand is not a cue: sfx(id === "drop" ? "splash" : "build")
    // must not offer up "drop".
    const cleaned = call[1].replace(/[!=]==?\s*"[^"]*"/g, "");
    for (const lit of cleaned.matchAll(/"([a-z-]+)"/g)) cueFired.add(lit[1]);
  }
  assert.ok(cueDefined.size >= 20, `the cue table was found (saw ${cueDefined.size})`);
  for (const k of cueFired) {
    assert.ok(cueDefined.has(k),
      `sfx("${k}") has no branch in the cue table — an if/else chain falls through and plays NOTHING`);
  }
  for (const k of cueDefined) {
    assert.ok(cueFired.has(k), `nothing fires the "${k}" cue (a cue nothing plays is dead)`);
  }
});

test("the Sticker Book's DOM has ONE owner — both books build through JoshStickers", () => {
  // Josh's 200-slot book and 华丽's 40-slot book built the same three meter
  // elements and the same slot structure from scratch, ~50 duplicated lines
  // apart in main.js and hl-main.js. They are not free to drift: the shared
  // CSS, the live `josh-won` plop, the `[data-sticker]` lookup and the `is-won`
  // replay all assume ONE structure — so a fix to either would have to be made
  // twice, which is the shape of every "two owners" bug this repo has recorded
  // (josh-won-* had three writers; the fort's save reset had two).
  const st = read("scripts/stickers.js");
  assert.match(st, /function meter\(\)/, "JoshStickers owns the star meter");
  assert.match(st, /function slot\(def, art, opts\)/, "…and the slot");
  const out = (/global\.JoshStickers = \{([^}]*)\}/.exec(st) || ["", ""])[1].split(",").map((x) => x.trim());
  for (const k of ["meter", "slot", "open", "paintNew"]) assert.ok(out.includes(k), `…and exports ${k}`);
  // …and the new ones are stuck in by one hand, in both books
  assert.ok(/JoshStickers\.open\(ss, false\)/.test(read("scripts/main.js")) && /ST\.open\(book, true\)/.test(read("scripts/hl-main.js")), "both books open through JoshStickers.open");
  for (const f of ["scripts/main.js", "scripts/hl-main.js"]) {
    const src = read(f);
    assert.ok(/ST\.meter\(\)/.test(src), `${f} must build its meter through JoshStickers.meter()`);
    assert.ok(/ST\.slot\(def,/.test(src), `${f} must build its slots through JoshStickers.slot()`);
  }
  // …and the hand-roll BAN runs over every script the page loads, not just the
  // two known books. A ban scoped to its known consumers cannot see a THIRD one
  // — and a third world with a third book is exactly how this app has grown
  // twice. stickers.js is exempt because it IS the owner: it is the one file
  // that must contain these structures.
  for (const f of SCRIPTS.filter((f) => f !== "scripts/stickers.js")) {
    const src = read(f);
    assert.ok(!/className = "sticker-meter"/.test(src),
      `${f} builds a sticker-meter by hand — JoshStickers.meter() is the one owner`);
    assert.ok(!/className = "sticker-slot tap"/.test(src),
      `${f} builds a sticker-slot by hand — JoshStickers.slot() is the one owner`);
  }
});

// ---------------------------------------------------------------------------
// 🏰 The fort's COLOUR law: inside a world's own enemy pool, two bodies of
// comparable SIZE must not share a colour.
//
// The roster shipped as a steel monoculture — Plastic Knight, Battery Bot,
// Loose Screw, Tin Plane, Bolt Bucket and Boom Box were all the same pale
// blue-grey, and `#dfe6f0` was the LITERAL same hex in two of them. Measured
// per world against each world's actual wave pool: every one of the eight had a
// colliding pair, garage `cog`/`bucket` and `bucket`/`battery` at exactly 0.0,
// `knight`/`battery` 2.2 in six worlds, `screw`/`tinplane` 3.2 in five. That
// matters for play, not just looks: the Knight is ARMORED, the Tin Plane FLIES,
// the Screw JAMS a gun and the Slime REGROWS while slowed — the Toybox Guide
// tells you to answer each of them differently, and they looked identical.
//
// Three properties make this measurable from SOURCE, which is why it is here and
// not in the browser suite: no rasteriser, no floor, no shared ink rim, no
// antialiased blend, no sprite-size confound. An earlier rendered-pixel attempt
// hit all four and wrongly reported the finding as not reproducing.
//
// The size exemption is DERIVED, not a hand list: a boss draws at 1.8-3.1x
// scale, so its silhouette separates it from a small body regardless of hue.
test("guardrail: no two same-size enemies in a world's pool share a body colour", () => {
  const DATA = require(path.join(root, "scripts/td-data.js"));
  const src = read("scripts/td-render.js");
  const chain = src.slice(src.indexOf("function drawEnemy("));
  const blocks = {};
  // truncate each branch at the next `} else`, or the LAST one runs to the end
  // of the file and picks up the tower drawing
  for (const part of chain.split('} else if (e.type === "').slice(1)) {
    blocks[part.slice(0, part.indexOf('"'))] = part.split(/\n {6}\} else/)[0];
  }
  const firstBranch = chain.split('if (e.type === "balloon") {')[1];
  if (firstBranch) blocks.balloon = firstBranch.split(/\n {6}\} else/)[0];

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  // BODY colours = the first two light-enough literals in the branch (the
  // gradient stops / main fills). The near-black outline every sprite shares is
  // excluded for the same reason the ink rim had to be.
  const body = {};
  for (const [t, b] of Object.entries(blocks)) {
    const cols = [...new Set(b.match(/#[0-9a-fA-F]{6}/g) || [])].map(hex).filter((c) => luma(c) > 60);
    if (cols.length) body[t] = cols.slice(0, 2);
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const near = (a, b) => Math.min(...a.flatMap((x) => b.map((y) => dist(x, y))));
  const FLOOR = 20;
  const big = (t) => { const d = DATA.ENEMIES[t] || {}; return !!d.boss || (d.size || 1) >= 1.5; };

  const bad = [];
  for (const w of Object.keys(DATA.WORLDS)) {
    const pool = new Set();
    for (const l of DATA.LEVELS.filter((x) => x.world === w)) {
      for (const wv of l.waves) for (const g of wv.groups) pool.add(g.type);
    }
    const ts = [...pool].filter((t) => body[t]);
    assert.ok(ts.length >= 4, `${w}'s pool is readable from the renderer (${ts.length} sprites)`);
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
      if (big(ts[i]) || big(ts[j])) continue;   // scale separates them
      const d = near(body[ts[i]], body[ts[j]]);
      if (d < FLOOR) bad.push(`${w}: ${ts[i]}/${ts[j]} ${d.toFixed(1)}`);
    }
  }
  assert.deepEqual(bad, [],
    "these same-size enemies share a world's pool AND a body colour, so a player cannot tell " +
    "which counter to reach for: " + bad.join(", "));
});

// ---------------------------------------------------------------------------
// GUARDRAIL — ONE LIGHT for Josh's SVG art, shared safely.
//
// The art shipped entirely FLAT (371 lines, zero gradients), so a head, a cube
// and a balloon were all the same solid disc of colour. It is lit now, and the
// whole design turns on a defect this repo already hit once: `stickers.js`
// records a first attempt that gave each sticker its OWN <defs><radialGradient
// id="bg">, which collapsed onto the first sticker's gradient because SVG
// fragment ids resolve DOCUMENT-WIDE and the Sticker Book paints 200 pictures
// into one page. Sharing ONE definition is the escape — and it is only correct
// because the gradients are ALPHA-ONLY. These checks pin every part of that.
// ---------------------------------------------------------------------------
test("ONE LIGHT: Josh's art shares three alpha-only gradients, and cannot re-open the collapse", () => {
  const html = read("index.html");
  const art = read("scripts/art.js");
  // Strip HTML comments FIRST: this block is heavily commented and a comment
  // that merely mentions an id must not be able to satisfy the check.
  const live = html.replace(/<!--[\s\S]*?-->/g, "");
  const block = /<svg class="jart-defs"[\s\S]*?<\/svg>/.exec(live);
  assert.ok(block, "index.html declares the ONE shared shading block (.jart-defs)");

  const declared = [...block[0].matchAll(/<(?:linear|radial)Gradient id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(declared.slice().sort(), ["jart-dome", "jart-ground", "jart-lit"],
    "exactly the three shared gradients, by stable id");
  // The collapse is a DUPLICATE id (200 pictures each declaring "bg"). So the
  // law is: gradients live only in the declared blocks — this one, and the
  // 🎨 Color Book's magic (.cb-defs, colored by design, so it may not join the
  // alpha-only block) — and every gradient or pattern id in the page is
  // declared exactly once.
  const cb = /<svg class="jart-defs cb-defs"[\s\S]*?<\/svg>/.exec(live);
  const cbGrads = cb ? (cb[0].match(/<(?:linear|radial)Gradient/g) || []).length : 0;
  assert.equal((live.match(/<(?:linear|radial)Gradient/g) || []).length, declared.length + cbGrads,
    "and NO gradient is declared outside the two shared blocks — a per-picture block re-opens the id collapse");
  const ids = [...live.matchAll(/<(?:linearGradient|radialGradient|pattern)\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((x, k) => ids.indexOf(x) !== k);
  assert.deepEqual(dup, [], "a gradient or pattern id declared twice is the collapse itself");
  if (cb) for (const m of cb[0].matchAll(/<(?:linearGradient|radialGradient|pattern)\b[^>]*\bid="([^"]+)"/g)) {
    assert.match(m[1], /^cb-fx-/, "the Color Book's block holds only its own namespaced magic");
  }

  // ALPHA-ONLY is the whole reason one definition can serve 240 differently
  // coloured pictures. A gradient carrying a colour of its own would tint every
  // one of them the same, which is exactly the collapse in another costume.
  for (const m of block[0].matchAll(/stop-color="([^"]+)"/g)) {
    assert.ok(/^#(?:ffffff|000000)$/.test(m[1]),
      `a shared stop must be pure white or pure black (alpha-only), got ${m[1]}`);
  }
  for (const m of block[0].matchAll(/<stop\b[^>]*>/g)) {
    assert.ok(/stop-opacity="/.test(m[0]), `every shared stop declares its opacity: ${m[0]}`);
  }

  // The art may reference the shared block; it may never declare its own.
  // Comments are stripped for the same reason the HTML's were: art.js DOCUMENTS
  // this rule at length, and a scan that matches its own prose passes (or here,
  // fails) for a reason it never claimed.
  const code = art.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  for (const bad of ["<defs", "<linearGradient", "<radialGradient"]) {
    assert.ok(!code.includes(bad),
      `scripts/art.js must not emit ${bad} — a per-picture definition is the documented collapse ` +
      "(200 Sticker Book slots, one document, one winning id)");
  }
  // A filter on art rendered by the hundred is the documented WebKit
  // rasterization cliff that once stalled CI for over an hour.
  assert.ok(!/<filter|filter\s*[:=]/.test(code),
    "scripts/art.js must not use a filter — gradients composite, filters rasterize");
});

test("ONE LIGHT: every picture uses it, and a missing block degrades instead of painting black", () => {
  const JoshArt = require("../scripts/art.js");
  const live = read("index.html").replace(/<!--[\s\S]*?-->/g, "");
  const declared = new Set([...live.matchAll(/<(?:linear|radial)Gradient id="([^"]+)"/g)].map((m) => m[1]));

  // Every art kind, driven through its real signature.
  const kinds = {
    hero: JoshArt.hero("#e23636"),
    numberFriend: JoshArt.numberFriend(7, "#5ec8ff"),
    pup: JoshArt.pup("#e23636", { coat: "#e3b781", ears: "pointy", patch: "#fff", cap: "#2b6cff" }),
    truck: JoshArt.truck("#ffb703", { tip: 0.6, load: 4 }),
    star: JoshArt.star("#ffd24d"),
    rocket: JoshArt.rocket("#c77dff"),
    balloon: JoshArt.balloon("#ff5e7e"),
    home: JoshArt.home(),
    kid: JoshArt.kid(),
    friend: JoshArt.friend({ style: "curly" }),
  };
  for (const scene of ["face", "house", "flower", "snowman"]) kinds["fixable:" + scene] = JoshArt.fixable(scene);

  let refs = 0;
  for (const [name, svg] of Object.entries(kinds)) {
    assert.ok(/url\(#jart-/.test(svg),
      `${name} must be lit by the shared light — a new art kind may not ship flat`);
    for (const m of svg.matchAll(/(?:fill|stroke)="url\(#([^)]+)\)([^"]*)"/g)) {
      refs++;
      assert.ok(declared.has(m[1]), `${name} references #${m[1]}, which index.html does not declare`);
      // An unresolved paint server renders BLACK in some engines and nothing in
      // others. The ` none` fallback makes it provably nothing, so if the shared
      // block is ever absent the art degrades to exactly the flat drawing it was
      // — the "a field one short must degrade, not disable" law, in paint.
      assert.equal(m[2].trim(), "none",
        `${name}: every gradient reference needs the ` + "` none` fallback, got \"" + m[0] + '"');
    }
  }
  assert.ok(refs >= 30, `the light must actually be applied widely (saw ${refs} references)`);

  // The Sticker Book paints 200 of these into ONE page, so an art kind that
  // quietly triples its element count is a real cost on WebKit's rasterizer.
  // (Measured at the time of writing: the book went 2860 -> 3340 nodes, +16.8%,
  // with no change in build time.)
  const elems = (s) => (s.match(/<(?!\/)/g) || []).length;
  for (const [name, svg] of Object.entries(kinds)) {
    assert.ok(elems(svg) <= 34, `${name} draws ${elems(svg)} elements; the budget is 34 (x200 in the book)`);
  }
  assert.ok(elems(JoshArt.numberFriend(10)) <= 34, "even a ten stays inside the budget");
});

// ---------------------------------------------------------------------------
// GUARDRAIL — the FLOOR and the PROPS, after a visual vet of all 36 levels.
// ---------------------------------------------------------------------------
test("every world's declared floor, road and props have a renderer branch", () => {
  // The bedroom — World 1, the first floor anybody sees — declared `carpet` and
  // NO branch existed, so it rendered as a bare gradient with no texture at all.
  // Exactly the class already documented for the spawn marker's if/else falling
  // through to the bedroom's bed, and invisible to the floor guardrail because
  // that hashes the canvas and the palette alone still differed between worlds.
  const DATA = require("../scripts/td-data.js");
  const src = read("scripts/td-render.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const impl = new Set([...src.matchAll(/pattern === "([a-z]+)"/g)].map((m) => m[1]));
  assert.ok(impl.size >= 5, `the scan must actually find the branches (saw ${impl.size})`);
  const missing = [];
  for (const [name, w] of Object.entries(DATA.WORLDS)) {
    const p = w.floor && w.floor.pattern;
    assert.ok(p, `${name} declares a floor pattern`);
    if (!impl.has(p)) missing.push(`${name}:${p}`);
  }
  assert.deepEqual(missing, [],
    "these worlds declare a floor pattern the renderer does not implement, so their floor " +
    "silently paints untextured: " + missing.join(", "));

  // The same law, on the world's other two declared surfaces. `pattern` was the
  // one that bit, but `road` is the field this file records THREE worlds sharing
  // (they had none and fell through to the default wood), and it covers the 19%
  // of the canvas the eye actually tracks for a whole run.
  const styles = new Set([...src.matchAll(/style === "([a-z]+)"/g)].map((m) => m[1]));
  assert.ok(styles.size >= 4, `the road scan must find the branches (saw ${styles.size})`);
  const roadless = [];
  for (const [name, w] of Object.entries(DATA.WORLDS)) {
    const st = w.floor && w.floor.road && w.floor.road.style;
    assert.ok(st, `${name} declares a road style`);
    if (!styles.has(st)) roadless.push(`${name}:${st}`);
  }
  assert.deepEqual(roadless, [],
    "these worlds declare a road style the renderer does not draw, so their lane silently " +
    "falls back to the shared wood: " + roadless.join(", "));

  // And the PROPS, where the failure is not blankness but a wrong picture: the
  // dispatch ends in an `else` that draws a floor STAIN, so a new or mistyped
  // prop name does not vanish — it paints a dark ellipse. On a light floor that
  // reads as a HOLE, which is exactly the defect that took `stain` off World 10.
  // The assertion is deliberately EXACT rather than an allowlist: `stain` is the
  // documented default, and the moment a second prop joins it in the fall-through
  // this goes red instead of quietly widening.
  const kinds = new Set([...src.matchAll(/kind === "([a-z]+)"/g)].map((m) => m[1]));
  const declaredProps = new Set();
  for (const w of Object.values(DATA.WORLDS)) {
    assert.ok((w.floor.props || []).length, "every world declares floor props");
    for (const pr of w.floor.props) declaredProps.add(pr);
  }
  assert.ok(declaredProps.size >= 6, `the prop scan must find the props (saw ${declaredProps.size})`);
  const undrawn = [...declaredProps].filter((pr) => !kinds.has(pr)).sort();
  assert.deepEqual(undrawn, ["stain"],
    "exactly one declared prop may rely on the renderer's default branch (the floor stain). " +
    "Anything else here has no drawing of its own and will silently paint as a dark ellipse — " +
    "a hole in the floor, not a toy: " + undrawn.join(", "));
});

test("a prop's shading has exactly ONE owner", () => {
  // Every prop used to carry THREE shadows from TWO owners: a flat-alpha,
  // hard-edged ellipse at the call site, plus the cast and contact that the
  // lighting pass later gave drawProp and which was never de-duplicated. The
  // call-site one was drawn in bake space with no counter-rotation, so on a
  // phone it came out as a tall oval BESIDE the prop and the floor read as a
  // row of dark discs. Same shape as every other two-owner bug in this file.
  const src = read("scripts/td-render.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const loop = /for \(const p of global\.TDLogic\.propCells\([\s\S]*?\n {8}\}/.exec(src);
  assert.ok(loop, "found the prop placement loop");
  assert.ok(!/ellipse\(/.test(loop[0]),
    "the prop loop must not draw its own shadow ellipse — drawProp owns a prop's shading");
  // …and drawProp must still actually shade, or the check above passes vacuously.
  const dp = /function drawProp\(([\s\S]*?)\n {4}\}/.exec(src);
  assert.ok(dp && /softEllipse\(/.test(dp[0]),
    "drawProp is the owner, so it must lay the shading down itself");
});

test("SELF-HEAL: fx ageing has ONE un-skippable owner, outside the branchy draw loop", () => {
  // Reported from real play: "some of the bad guys after being killed are stuck
  // on the map — 0 health sprites just persisting there wave after wave."
  //
  // `f.ttl -= 1` used to sit at the BOTTOM of drawScreenFx's draw loop, and the
  // corpse branch draws in the character pass and then `continue`s — so a `pop`
  // never aged, never faded and was never spliced. It draws from a synthetic
  // carrying hp 0 (the reported 0-health sprite), and MAX_POPS of them piled up
  // permanently; once the cap filled, the corpse cue stopped working at all.
  //
  // The browser test proves the corpse expires. This one stops the SHAPE coming
  // back: a lifetime that is decremented inside a loop with early exits is only
  // correct for the branches that happen not to exit, so the next fx kind that
  // needs its own `continue` would silently become immortal too.
  const src = read("scripts/td-render.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const ages = src.match(/\.ttl -= 1/g) || [];
  assert.equal(ages.length, 1, `fx lifetime is decremented in ${ages.length} places — it must have exactly one owner`);
  assert.match(src, /for \(const f of fx\) f\.ttl -= 1;/,
    "ageing must be its own branch-free pass over every fx, never the last line of a loop that can `continue`");
  // …and that pass must sit OUTSIDE the draw loop, or the one-owner claim is vacuous.
  const draw = /function drawScreenFx\(\) \{[\s\S]*?\n {6}for \(const f of fx\) f\.ttl -= 1;/.exec(src);
  assert.ok(draw, "found drawScreenFx and its ageing pass");
  const body = draw[0];
  const loopEnd = body.lastIndexOf("\n      }");
  assert.ok(loopEnd > -1 && loopEnd < body.lastIndexOf("for (const f of fx) f.ttl -= 1;"),
    "the ageing pass must come AFTER the draw loop closes, not inside it");
});

test("the fort UI never re-derives a number the META moves", () => {
  // "ASK THE ENGINE, never re-derive" — the law from the price flash, where the
  // panel showed 110 and 🔧 Handyman charged 99. Two sites still broke it after
  // that fix, both understating the run: the SELL button multiplied by
  // DATA.RULES.sellRefund (♻️ Trade-In pays 90%, so 272 shown / 306 paid), and
  // the out-of-energy hint printed DATA.RULES.chargePerWave (🔋 Spare Battery
  // banks one more). Behaviour is pinned in td-logic/td browser tests; this
  // stops a THIRD site growing its own copy, which is how the first two got in.
  const strip = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const src = strip("scripts/td-main.js");
  for (const rule of ["sellRefund", "chargePerWave", "lives", "earlyCallRate"]) {
    // The GUIDE may quote a rule — it explains the mechanic rather than this
    // run — so only td-main (the live play surface) is scanned here.
    // No exemptions: the resume path's legacy-checkpoint default was the last
    // one and it asks the engine too, so an owning run is never handed less
    // than a wave's worth of energy on restore.
    const hits = (src.match(new RegExp("RULES\\." + rule, "g")) || []).length;
    assert.equal(hits, 0,
      `td-main reads RULES.${rule} ${hits} time(s) — a meta node moves it, ` +
      "so the number shown to (or given to) the player must come from the engine");
  }
  assert.match(src, /refundOf\(/, "the sell button must ask the engine for its refund");
  assert.match(src, /chargeGrant\(\)/, "the out-of-energy hint must ask the engine for this run's grant");
  // BOTH consumers must ask the owner, counted rather than matched once: a
  // named-rule scan is blind to a bare literal, so replacing the danger score's
  // `maxLives() * 0.3` with `20 * 0.3` passes every clause above (proven — that
  // mutation was green until this line existed). A count is not a tuning pin;
  // a third consumer keeps it green, and dropping one is a conscious act.
  const asks = (src.match(/maxLives\(\)/g) || []).length;
  assert.ok(asks >= 2,
    `both the victory screen and the danger score must ask the engine for the run's starting lives — found ${asks} site(s)`);

  // td-ui is scanned for the two rules the GUIDE does not quote. The exemption
  // is per-RULE rather than per-file: the guide explains the ⚙️ energy mechanic
  // and correctly names chargePerWave/chargeMax there, but it says nothing about
  // the early-call rate or the life total, so a read of either is a live
  // surface re-deriving a number the meta moves. Both were: the victory screen
  // printed "24 of 20 stickers kept safe" to an ❤️ Extra Hearts run, and the
  // CALL button's fallback re-derived the bonus from earlyCallRate, which
  // ⏩ Early Bird multiplies by 1.5 — understating an owning run by a third.
  const ui = strip("scripts/td-ui.js");
  for (const rule of ["lives", "earlyCallRate"]) {
    const hits = (ui.match(new RegExp("RULES\\." + rule, "g")) || []).length;
    assert.equal(hits, 0,
      `td-ui reads RULES.${rule} ${hits} time(s) — the guide does not quote it, so this is a live ` +
      "surface re-deriving a number a meta node moves");
  }
});

test("every timed STATE the engine puts on a body has a picture", () => {
  // Enumerating the enemy's own state fields against the renderer is how
  // `brittleUntil` was found: ZERO references in the whole of td-render.js, so
  // ❄️ Blizzard Cone's 300-gold headline ("chilled bodies take extra damage")
  // was a sentence on a card and nothing on the field — the exact sibling of the
  // defect 🎯 Rust Ray's own cue was written for, left unwritten. `hurriedUntil`
  // was the same, and worse: three mechanics write it, one of them 🎁 The Big
  // Present, whose entire design is that it never hits you and makes the party
  // arrive FASTER, so the campaign's finale did its one trick invisibly.
  // `<name>Until` is this engine's own convention for a timed mark, so the
  // population DERIVES and a twelfth state inherits the rule.
  const logic = read("scripts/td-logic.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const render = read("scripts/td-render.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const fields = [...new Set(logic.match(/\b[a-zA-Z]+Until\b/g) || [])].sort();
  // Each exemption NAMES the picture that already exists, because "it has no
  // mark" and "its mark is somewhere else" are different things and only the
  // second is allowed. Both were verified by reading the code, not assumed.
  const DRAWN_ELSEWHERE = {
    leverUntil: "the thrown route is lit along the lane and the button reads SHORT WAY / LONG WAY",
    stunnedUntil: "only ever set while blockedBy a soldier, so the RC car is drawn on top of it, " +
      "and the engine emits a `stun` event the renderer already bursts as stars",
  };
  assert.ok(fields.length >= 8,
    `the state-field scan must find the marks (saw ${fields.length}) — a derivation fails OPEN`);
  const blind = fields.filter((f) => !DRAWN_ELSEWHERE[f] && !render.includes(f));
  assert.deepEqual(blind, [],
    "a timed state with no renderer reference is a mechanic the player cannot see: " + blind.join(", "));
  // …and an exemption may not outlive the field it excuses.
  for (const f of Object.keys(DRAWN_ELSEWHERE)) {
    assert.ok(fields.includes(f), `${f} is exempted here but the engine no longer has it`);
  }
});

test("the wave's bodies-left count is read from the engine ONCE", () => {
  // ONE surface shows it — the field pill — and it stays one call. It was two
  // for a while (the CALL button's meta line repeated it), and that duplicate is
  // gone because it wrapped away from its unit on every phone width; but the
  // pin is worth keeping either way, because the moment a second reader appears
  // it must share this hoisted call. Two calls would be two answers whenever a
  // kill lands between them, the class that gave `hurriedMult` two writers.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const calls = (ui.match(/\.bodiesLeft\(\)/g) || []).length;
  assert.equal(calls, 1,
    `td-ui calls bodiesLeft() ${calls} time(s) — the CALL meta and the field pill must share ONE read`);
  // And it must be the ENGINE's quantity, not a recount: most of a fresh wave is
  // still QUEUED rather than on screen, so a UI-side `state.enemies` tally
  // understates it at exactly the moment the player looks. Behaviour is pinned
  // in `QoL: the field says how much of the wave is LEFT`; this stops a future
  // edit quietly swapping the source.
  assert.equal((ui.match(/enemies\.filter\(/g) || []).length, 0,
    "td-ui must not tally live enemies itself — bodiesLeft() counts the spawn queue too");
});

test("the camp's rally REACH has exactly ONE owner", () => {
  // rally() gates the player's flag and defaultRally() picks the opening one.
  // While they each measured reach for themselves they disagreed — and not
  // subtly: 16 of 501 camp-able pads opened on a flag rally() would refuse, so
  // moving it once lost that posture for good. The behavioural proof lives in
  // `AUDIT: a camp's OPENING rally is a flag position the player may choose
  // again`; this stops a THIRD site growing its own copy of the comparison,
  // which is exactly how `hurriedMult` acquired two writers with two different
  // policies and how the wake lock's acquire and release drifted apart.
  const src = read("scripts/td-logic.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  // Count the DATA read, not the identifier: `rallyRange` is a substring of
  // `rallyRangeOK`, so matching the bare name scores the gate's own name three
  // times and the scan reports 5 owners of a value with 2. Same family as the
  // enemy-colour scan re-creating a clash by naming the old hex in a comment.
  const reads = (src.match(/TOWERS\.camp\.rallyRange/g) || []).length;
  assert.equal(reads, 2,
    `the reach may be read only by the gate and the clamp, saw ${reads} reads of TOWERS.camp.rallyRange`);
  // …and both of those must be the gate and the clamp, or the count is vacuous.
  assert.ok(/function rallyRangeOK\([\s\S]{0,220}?rallyRange/.test(src),
    "rallyRangeOK is the gate and must read the reach itself");
  assert.ok(/function rallyClamp\([\s\S]{0,320}?rallyRangeOK\(/.test(src),
    "rallyClamp must ask the SAME gate rather than re-deriving the comparison");
  assert.ok(/function rally\(towerId[\s\S]{0,400}?!rallyRangeOK\(/.test(src),
    "rally() must ask the gate too — it is the site that used to own its own copy");
  assert.ok(/return rallyClamp\(/.test(src),
    "defaultRally must return through the clamp, so its result is always a position rally() accepts");
});

test("guardrail: the Endless lock hint DERIVES its level count", () => {
  // "the 4 levels" was a literal that happened to be right when every world had
  // four — and it still is right for all ten, which is exactly why the browser
  // test cannot catch a regression here: hard-coding 4 passes it. This can.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const hint = ui.match(/"🔒 3⭐ all " \+ ([^ ]+) \+ " levels"/);
  assert.ok(hint, "the Endless lock hint must still be there, phrased as an instruction");
  assert.ok(!/^\d+$/.test(hint[1]),
    `the level count must be DERIVED, not a literal (saw ${hint[1]}) — every world has four today, so a ` +
    "literal is invisible to the rendered test");
  assert.match(ui, /const n = worldLevels\(w\)\.length/,
    "…and derived from the world's own levels");
});

test("guardrail: \"what is this run called\" has exactly ONE owner", () => {
  // The pause menu and the resume banner both have to name the run, and the
  // banner used to build that sentence inline. Two copies is how they drift —
  // and the drift is not cosmetic here: an endless levelId is a STRING that is
  // NOT in DATA.LEVELS, so a second copy that forgets the endless branch throws
  // exactly where UI.hud once did.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((ui.match(/UI\.runLabel = function/g) || []).length, 1,
    "runLabel must be defined exactly once");
  assert.ok((ui.match(/UI\.runLabel\(/g) || []).length >= 1,
    "…and actually used inside td-ui (the resume banner)");
  const main = read("scripts/td-main.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.match(main, /UI\.runLabel\(/, "…and by the pause menu, which is told where it is");
  // The endless branch is the load-bearing half: without it a string levelId
  // falls through LEVELS.find and the label is built from undefined.
  assert.match(ui, /endless \|\| !lvl/,
    "runLabel must carry the endless predicate UI.hud uses — a generated level is not in DATA.LEVELS");
});

test("guardrail: \"how far into this run\" has exactly ONE owner", () => {
  // runLabel's sibling, and it had the same defect one field over: the HUD held
  // the only formatter — including the load-bearing `endless || !level`
  // predicate — and the resume banner had grown a poorer second copy beside it
  // (`" · wave " + (mr.waveIdx + 1)`: no total, no endless branch).
  //
  // The scan counts the COMPUTATION, not the copy. A word scan is not available
  // here: three other places legitimately format a wave number (the endless
  // 🏆 best, the picker's "Best: wave", the daily's all-time), and they are
  // SCORES, not this run's position — a scan that flagged them would be the
  // false-positive machine this project refuses to ship. `waveIdx + 1` is the
  // 1-based conversion, and only a formatter of the CURRENT position does it.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((ui.match(/UI\.waveLabel = function/g) || []).length, 1,
    "waveLabel must be defined exactly once");
  const at = ui.indexOf("UI.waveLabel = function");
  const end = ui.indexOf("\n  UI.", at + 10);
  assert.ok(at >= 0 && end > at, "the scan must find a real region to slice, not the rest of the file");
  const body = ui.slice(at, end);
  const all = (ui.match(/waveIdx \+ 1/g) || []).length;
  const mine = (body.match(/waveIdx \+ 1/g) || []).length;
  assert.ok(mine >= 1, "…and it must actually do the 1-based conversion itself");
  assert.equal(all, mine,
    `a wave position is converted to 1-based in ${all} places and ${mine} of them are inside waveLabel — ` +
    "a second formatter is how the endless branch gets forgotten, which is the one that throws");
  // Both surfaces must READ it, or the owner is decorative.
  assert.match(ui, /say\(wave, UI\.waveLabel\(/, "the HUD reads the owner");
  assert.match(ui, /UI\.waveLabel\(mr\./, "…and so does the resume banner");
  assert.match(ui, /inf = endless \|\| !level/,
    "waveLabel must carry the endless predicate — a generated level is not in DATA.LEVELS");
});

test("guardrail: the two ways back into a lost level really differ", () => {
  // The defeat screen now SAYS which is which ("the same waves" / "a different
  // roll"), so the words are a claim about behaviour. That 🔁 Try again reuses
  // the seed is driven in the browser; that 🎲 New shuffle does NOT is pinned
  // here, because comparing two clock-derived seeds would be a 1-in-100000
  // flake and this suite has already paid for one of those.
  const main = read("scripts/td-main.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  // There are THREE `retry:` handlers (daily, endless, campaign) and only the
  // campaign one is under discussion — an unanchored indexOf finds the daily's,
  // which has no seed at all and fails for the wrong reason. `retrynew:` is
  // unique and sits immediately after the campaign's, so anchor on it and walk
  // back.
  const newAt = main.indexOf("retrynew: () =>");
  assert.ok(newAt > 0, "the campaign defeat must offer a fresh roll");
  const retryAt = main.lastIndexOf("retry: () =>", newAt);
  assert.ok(retryAt > 0 && newAt - retryAt < 400,
    `the campaign retry must sit just before it (gap ${newAt - retryAt})`);
  const line = (at) => main.slice(at, main.indexOf("\n", at));
  const retry = line(retryAt), fresh = line(newAt);
  assert.match(retry, /seed: st\.seed/, "🔁 Try again replays the run's OWN seed");
  assert.ok(!/seed: st\.seed/.test(fresh), "🎲 New shuffle must not reuse it — it would be the same button twice");
  assert.match(fresh, /seed: \(Date\.now\(\)/, "…it rolls a fresh one from the clock");
});

test("guardrail: a tower LINE's icon and name have exactly one owner", () => {
  // What a line looks like and what it is called is player-facing, and it had
  // THREE owners disagreeing on two of four lines: DATA.TOWERS (what the build
  // menu paints), a `LINE` map in the guide, and a `NAME` map in the run
  // summary — the last two both teaching 💥 and ❄️, glyphs that appear nowhere
  // else in the game. A scan is the half that stops a fourth map appearing; the
  // browser test beside it proves the surfaces actually agree.
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const data = require("../scripts/td-data.js");
  const ids = Object.keys(data.TOWERS);
  assert.ok(ids.length >= 4, `the arsenal is real (${ids.length})`);
  for (const id of ids) {
    const t = data.TOWERS[id];
    assert.ok(t.icon && t.name && t.short, `${id} declares icon, name and short in the DATA`);
  }
  // No other source file may map a line id to a quoted glyph. Derived from the
  // ids, so a fifth line inherits the ban.
  // Every fort source EXCEPT td-data.js, which is the owner and legitimately
  // holds the glyphs. td-logic.js was outside the old list and is exactly where
  // a second table would land — `reachedBy` returns line KEYS, and the defeat
  // screen's bug was joining those raw, so an author "fixing" that in the engine
  // is the plausible route to a second owner.
  for (const f of TD_SOURCES.filter((f) => f !== "scripts/td-data.js")) {
    const src = strip(read(f));
    for (const id of ids) {
      const re = new RegExp("\\b" + id + "\\s*:\\s*[\"'][^\x00-\x7F]");
      assert.ok(!re.test(src), `${f} maps ${id} to its own glyph — DATA.TOWERS is the owner`);
    }
  }
  // …and the one formatter both surfaces read is defined exactly once.
  const ui = strip(read("scripts/td-ui.js"));
  assert.equal((ui.match(/UI\.lineIcon = function/g) || []).length, 1, "lineIcon is defined once");
  assert.equal((ui.match(/UI\.lineLabel = function/g) || []).length, 1, "lineLabel is defined once");
  assert.match(ui, /TOWERS \|\| \{\}\)\[id\]/, "…and it reads the tower data rather than a table of its own");
  assert.match(ui, /UI\.lineHtml = \(id, short\) => UI\.lineLabel\(id, short\)/, "the line with its picture is the same words");
  assert.match(strip(read("scripts/td-main.js")), /UI\.lineHtml\(/,
    "the defeat advice and the run summary go through the owner");
});

test("guardrail: a file that declares a shebang is executable", () => {
  // A `#!` line exists for exactly one purpose — to let you run the file
  // directly — so on a non-executable file it is a declaration that does
  // nothing. All eight research tools carried `#!/usr/bin/env node` and mode
  // 644, which is why CLAUDE.md's own `W9=1 tools/td-map-search.js` could not be
  // copy-pasted: it dies with "Permission denied" while the identical command
  // with `node` in front works. The repo's own convention already said so —
  // .claude/resync-main.sh has always been executable — so the tools were the
  // exception, not the rule.
  //
  // DERIVED over every tracked file, so a ninth tool inherits it. It reads the
  // INDEX rather than the working tree, because that is what a fresh clone gets:
  // a local chmod that was never committed would otherwise pass here and fail
  // for everybody else.
  const { execFileSync } = require("node:child_process");
  const rows = execFileSync("git", ["ls-files", "-s"], { encoding: "utf8" }).trim().split("\n");
  const shebang = [];
  for (const row of rows) {
    const m = row.match(/^(\d{6}) \w+ \d+\t(.+)$/);
    if (!m) continue;
    const [, mode, file] = m;
    if (!fs.existsSync(path.join(root, file))) continue;
    let head = "";
    try { head = read(file).slice(0, 2); } catch (e) { continue; }   // binary or unreadable
    if (head === "#!") shebang.push({ file, mode });
  }
  assert.ok(shebang.length >= 9, `the shebang files must be found (saw ${shebang.length})`);
  const notExec = shebang.filter((x) => x.mode !== "100755").map((x) => x.file);
  assert.deepEqual(notExec, [],
    `these declare a shebang and are not executable, so running them directly fails: ${notExec.join(", ")}`);
});

test("guardrail: a world LIST is ordered by the campaign, and the daily's raw order is deliberate", () => {
  // The order the worlds come in is a campaign fact, and it had two owners:
  // DATA.LEVELS and whoever typed the keys of ENDLESS.worlds. They drifted, and
  // the endless picker — which read the keys — listed world 6 above world 5.
  // Only TWO places in the app enumerate the world keys, and they want opposite
  // things, so the exemption has to be conscious rather than accidental.
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const logic = strip(read("scripts/td-logic.js"));
  assert.equal((logic.match(/function worldOrder\(/g) || []).length, 1, "worldOrder is defined exactly once");
  assert.match(logic, /worldOrder, byWorldOrder/, "…and both are exported for the shell to read");
  // it must DERIVE from the campaign, not from a list of world names
  const at = logic.indexOf("function worldOrder(");
  const body = logic.slice(at, logic.indexOf("\n  function ", at + 10));
  assert.ok(at >= 0 && body.length > 20 && body.length < 500, "the scan must slice a real region");
  assert.match(body, /DATA\.LEVELS/, "worldOrder reads the campaign itself");

  // 1. anything RENDERING a list of worlds must go through the owner. Counting
  //    `Object.keys(...ENDLESS.worlds)` across the file was the obvious form and
  //    is VACUOUS — the picker enumerates through a local alias, so both sides
  //    of that comparison were 0 and it passed on nothing. Slice the function
  //    and count what IT does instead.
  const ui = strip(read("scripts/td-ui.js"));
  const pAt = ui.indexOf("UI.showEndless = function");
  const pEnd = ui.indexOf("\n  UI.", pAt + 10);
  assert.ok(pAt >= 0 && pEnd > pAt, "the scan must find showEndless to slice, not the rest of the file");
  const pick = ui.slice(pAt, pEnd);
  assert.equal((pick.match(/Object\.keys\(/g) || []).length, 1,
    "showEndless enumerates the world map exactly once");
  assert.match(pick, /byWorldOrder\(Object\.keys\(/,
    "…and that enumeration is SORTED before it is rendered, never handed straight to .map");
  assert.equal((ui.match(/byWorldOrder\(/g) || []).length, 1,
    "one sorted world list in the whole shell — a second would be a second order to disagree with");

  // 2. the DAILY is the deliberate exception, and its raw order is load-bearing
  //    rather than sloppy: it indexes Object.keys(arenas) by the date hash, so
  //    the keys must stay put or every date re-points at a different board. Its
  //    own comment has to say so, because "sort these" is the obvious tidy-up.
  const main = read("scripts/td-main.js");
  assert.match(main, /Object\.keys\(DATA\.ENDLESS\.arenas\)/,
    "the daily rotation still derives its pool from the arenas that exist");
  const dat = read("scripts/td-data.js");
  assert.match(dat, /KEY ORDER of `arenas` IS LOAD-BEARING/i,
    "…and the data says so where a future author would re-order it");
  assert.equal((strip(main).match(/byWorldOrder/g) || []).length, 0,
    "the daily must NOT be 'fixed' to campaign order — that would re-point every past date");
});

test("guardrail: \"has this level been beaten\" has exactly ONE owner", () => {
  // The grid's unlock rule, the count under each difficulty chip and the
  // victory screen's "🔓 unlocked!" claim all ask the same question, and the
  // third one used to answer it with "does a next level exist" — so replaying a
  // beaten level announced its unlock all over again. A second copy of this
  // predicate is how the count under a chip could advertise a number the grid
  // then contradicts.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((ui.match(/const beatenOn = /g) || []).length, 1, "the predicate is defined once");
  assert.match(ui, /UI\.levelBeaten = beatenOn/, "…and exported rather than re-implemented");
  // the star-count comparison itself must live in that one place
  assert.equal((ui.match(/\| 0\) >= 1/g) || []).length, 1,
    "a second copy of \"beaten means at least one star\" is how two surfaces disagree");
  const main = read("scripts/td-main.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.match(main, /UI\.levelBeaten\(save, st\.difficulty, st\.levelId\)/,
    "the win path asks the owner whether the next level was ALREADY open");
  assert.match(main, /nextIsNew:/, "…and passes the answer to the victory screen");
});


/* ---------- PII-GUARD-START: nothing private ever lands in this public repo ----------
   The owner's rule (2026-12): no personal or financial data may ever be in a
   file or a commit here. Checked on EVERY push (CI runs this file), over every
   tracked file and the commit being pushed. Private words are stored only as
   SHA-256 hashes of lowercase tokens, so this test does not publish them. */
test("guardrail: no email, money, ID number, finance phrase or private word in any file or the latest commit", () => {
  const { execSync } = require("child_process");
  const sh = (c) => { try { return execSync(c, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 }); } catch (e) { return null; } };
  const listed = sh("git ls-files");
  assert.ok(listed, "fixture: git ls-files must work — the scan would otherwise read nothing");
  const files = listed.split("\n").filter((f) => f && !/\.(png|jpe?g|gif|ico|webp|woff2?|ttf)$/i.test(f) && fs.existsSync(path.join(root, f)));
  assert.ok(files.length >= 100, `fixture: only ${files.length} files scanned`);
  const crypto = require("crypto");
  const PRIVATE = new Set([
    "0f27d53a9e09c7a9a80e6402665e9c2dba9a7a51e64cdfe929c61213e3969fe6",
    "be95b1973086cfabea2af3d1a51903e84b17b4071d8ee52384fdfc5395e60382",
    "e5565d76b3517f4255a71f3a3bedb603836e492d6349d24f3d9c206b4c29b2af",
  ]);
  const hash = (w) => crypto.createHash("sha256").update(w).digest("hex");
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
  const OK_EMAIL = /^(noreply@anthropic\.com|[0-9]+\+[A-Za-z0-9-]+@users\.noreply\.github\.com)$/;
  const PHRASES = ["net worth", "credit score", "routing number", "account number", "social security",
    "checking account", "savings account", "bank statement", "tax return"];
  const luhn = (d) => { let s = 0; for (let i = 0; i < d.length; i += 1) { let n = +d[d.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; } return s % 10 === 0; };
  const scan = (text, where) => {
    const out = [];
    for (const m of text.match(EMAIL) || []) if (!OK_EMAIL.test(m)) out.push(`${where}: an email address`);
    if (/\$\s?\d{1,3}(?:,\d{3})*\.\d{2}\b/.test(text)) out.push(`${where}: a dollar amount`);
    if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) out.push(`${where}: an SSN-shaped number`);
    if (/\(\d{3}\)\s?\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/.test(text)) out.push(`${where}: a phone number`);
    // a card is printed 4-4-4-x (spaces or dashes) or as one run of 15-16 digits —
    // never "any 13 digits with spaces", which every SVG path's coordinates are
    for (const m of text.match(/\b\d{4}([ -]?)\d{4}\1\d{4}\1\d{1,4}\b|\b\d{15,16}\b/g) || []) { const d = m.replace(/\D/g, ""); if (d.length >= 13 && luhn(d) && !/^(\d)\1+$/.test(d)) out.push(`${where}: a card-shaped number`); }
    const low = text.toLowerCase();
    for (const p of PHRASES) if (low.includes(p)) out.push(`${where}: "${p}"`);
    for (const t of new Set(low.match(/[a-z0-9]+/g) || [])) if (PRIVATE.has(hash(t))) out.push(`${where}: a private word`);
    return out;
  };
  const bad = [];
  for (const f of files) {
    let text = fs.readFileSync(path.join(root, f), "utf8");
    // this guard's own phrase list is the one place the phrases may appear
    if (f === "tests/site.test.js") text = text.replace(/PII-GUARD-START[\s\S]*?PII-GUARD-END/, "");
    bad.push(...scan(text, f));
  }
  // the commit being pushed: its message, and who it says made it
  const msg = sh("git log -1 --format=%B");
  if (msg !== null) bad.push(...scan(msg, "the latest commit's message"));
  const who = sh("git log -1 --format=%ae%n%ce");
  if (who) for (const e of who.split("\n").filter(Boolean)) if (!OK_EMAIL.test(e)) bad.push("the latest commit's author/committer email is not a no-reply address");
  assert.deepEqual([...new Set(bad)], [], "private data in the repo");
  // the scanners themselves, so the check cannot pass by matching nothing
  const probe = scan(["a" + "@" + "b.co", "$" + "12.50", "123" + "-45-" + "6789", "(206) " + "555-0100",
    "4111 1111 " + "1111 1111", "net " + "worth"].join(" | "), "probe");
  assert.equal(probe.length, 6, `the scanners must each catch their probe: ${probe.join("; ")}`);
  assert.equal(PRIVATE.size, 3, "the private-word list must still hold its hashes");
});
/* PII-GUARD-END */

/* ---------- no connector may be used in this repo ----------
   The owner's call (2026-12): no MCP tool — no account connector — may run in
   a session on this repo. One deny rule covers every one of them WITHOUT
   naming any: the repo is public, so a rule naming a connector would publish
   which ones the owner uses. A deny cannot be overridden by an allow, so this
   also blocks the cloud session's own mcp__ tools; CI is watched with gh api. */
test("guardrail: the repo's settings deny every MCP tool, and name none", () => {
  const raw = read(".claude/settings.json");
  const cfg = JSON.parse(raw);
  const deny = (cfg.permissions && cfg.permissions.deny) || [];
  assert.ok(deny.includes("mcp__*"), "settings.json must deny mcp__* — every connector, unnamed");
  assert.deepEqual(deny.filter((r) => /^mcp__./.test(r) && r !== "mcp__*"), [],
    "a deny rule names a connector — the repo is public, so use mcp__* alone");
  assert.ok(!((cfg.permissions || {}).allow || []).some((r) => /^mcp__/.test(r)), "nothing may allow an mcp__ tool back");
});

test("guardrail: a scheduled check reads EVERY branch for the connector deny rule — and goes red on one without it", () => {
  // A test runs on the branch being pushed, so it cannot see a STALE branch
  // that predates the rule — claude/wip-band-marble did, and a session that
  // picked it back up could have reached a connector. branch-guard.yml runs
  // from main on a schedule and reads every branch through the API. This pins
  // that it exists, can only read, runs on a schedule, and — driven against a
  // stubbed `gh` — passes a clean repo and fails each broken one.
  const y = read(".github/workflows/branch-guard.yml");
  assert.match(y, /schedule:\s*\n\s*-\s*cron:/, "it must run on a schedule — a stale branch is never pushed");
  assert.match(y, /permissions:\s*\n\s*contents:\s*read\s*\n/, "it must only READ the repo");
  assert.ok(!/contents:\s*write|actions:\s*write/.test(y), "it must never write");
  assert.match(y, /--paginate/, "every branch, not the first page of them");
  assert.ok(y.includes('index("mcp__*")'), "it must look for the exact mcp__* rule");
  const script = y.split("        run: |\n")[1].split("\n").map((l) => l.slice(10)).join("\n");
  assert.ok(script.length > 200, "fixture: the run script must be found");
  const os = require("node:os");
  const good = JSON.stringify({ permissions: { deny: ["mcp__*"] } });
  const runWith = (branches, settings) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "bguard-"));
    for (const [b, v] of Object.entries(settings))
      if (v !== null) fs.writeFileSync(path.join(d, "s_" + b.replace(/\//g, "_")), Buffer.from(v).toString("base64"));
    fs.writeFileSync(path.join(d, "gh"), "#!/bin/bash\n"
      + 'if [[ "$*" == *"/branches?"* ]]; then printf "%s\\n" ' + branches.map((b) => "'" + b + "'").join(" ") + "; exit 0; fi\n"
      + 'a="$*"; ref="${a##*ref=}"; ref="${ref%% *}"; ref="${ref//%2F//}"; f="' + d + '/s_${ref//\\//_}"\n'
      + '[ -s "$f" ] && cat "$f" || exit 1\n', { mode: 0o755 });
    fs.writeFileSync(path.join(d, "run.sh"), script);
    try {
      // `bash -e`, as GitHub Actions runs a step: errexit is ON there.
      const out = execFileSync("bash", ["-e", path.join(d, "run.sh")], { env: { ...process.env, PATH: d + ":" + process.env.PATH, REPO: "o/r" }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      return { code: 0, out };
    } catch (e) { return { code: e.status, out: String(e.stdout) + String(e.stderr) }; }
  };
  const ok = runWith(["main", "claude/x"], { main: good, "claude/x": good });
  assert.equal(ok.code, 0, "two branches with the rule must pass:\n" + ok.out);
  assert.match(ok.out, /2 branch\(es\) checked, 0 without/);
  for (const [why, br, st, name] of [
    ["a branch without the rule", ["main", "old"], { main: good, old: JSON.stringify({ hooks: {} }) }, "old"],
    ["a branch with no settings file", ["main", "old"], { main: good, old: null }, "old"],
    ["a settings file that is not JSON", ["main"], { main: "{" }, "main"],
    ["a rule that names one connector", ["main"], { main: JSON.stringify({ permissions: { deny: ["mcp__x__*"] } }) }, "main"],
  ]) {
    const r = runWith(br, st);
    assert.notEqual(r.code, 0, why + " must fail the check:\n" + r.out);
    assert.ok(r.out.includes("branch '" + name + "' has no"), why + " must NAME the branch:\n" + r.out);
  }
  const none = runWith([], {});
  assert.notEqual(none.code, 0, "reading no branches at all must fail, or it passes having checked nothing");
});

test("guardrail: the stale-clone SessionStart hook exists AND is wired", () => {
  // This container restores its writable disk from a SNAPSHOT, so a session can
  // begin with the repo rolled back to an old commit while `git status` reads
  // perfectly clean — it happened twice in one day and destroyed an entire
  // uncommitted change. .claude/resync-main.sh is what heals that, and
  // settings.json is what makes it run.
  //
  // Both had ZERO coverage: their only mention in any test was the tree check's
  // hand-written allowlist, which asserts they exist rather than deriving it. The
  // failure mode is the worst kind — silent. Nothing goes red; the container just
  // starts losing work again.
  const cfg = JSON.parse(read(".claude/settings.json"));
  const hooks = ((cfg.hooks || {}).SessionStart || []).flatMap((h) => h.hooks || []);
  const cmds = hooks.filter((h) => h.type === "command").map((h) => String(h.command));
  assert.ok(cmds.length >= 1, "settings.json must register at least one SessionStart command hook");
  assert.ok(cmds.some((c) => c.includes("resync-main.sh")),
    `SessionStart must run resync-main.sh — otherwise the script can sit in the repo doing nothing, ` +
    `and a rolled-back clone silently eats the next uncommitted change. Registered: ${JSON.stringify(cmds)}`);

  // …and the script it names must actually be there and runnable.
  const sh = read(".claude/resync-main.sh");
  assert.match(sh, /^#!/, "the hook script needs a shebang — it is invoked as a command");
  assert.ok(fs.statSync(path.join(root, ".claude/resync-main.sh")).mode & 0o111,
    "the hook script must be executable, or SessionStart silently fails");

  // The SAFETY properties are what make it acceptable to run automatically at all.
  // COMMENT-STRIPPED first: the script's own header discusses why a blanket
  // `git reset --hard` would be wrong, so a naive ban would match its own
  // documentation — the trap this repo has hit four times.
  const code = sh.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
  assert.match(code, /rev-parse --git-dir/, "it must confirm it is in a git work tree before anything");
  assert.match(code, /--porcelain\b/,
    "it must test the tree is CLEAN — resetting a DIRTY tree would destroy exactly the uncommitted work it exists to protect");
  assert.match(code, /merge --ff-only/,
    "it may only FAST-FORWARD: anything that rewrites or discards history is not a heal, it is the bug");
  assert.match(code, /"\$branch" = "main"/,
    "it must act only on main — a side branch's divergence is deliberate, not a rollback");
  assert.ok(!/reset --hard/.test(code),
    "it must never hard-reset; --ff-only is the whole safety argument");
  assert.ok((code.match(/exit 0/g) || []).length >= 4,
    "every bail-out must exit 0 — a network blip at SessionStart must not wedge the session");
});

test("guardrail: the stale-clone hook BEHAVES — all six branches driven in throwaway clones", () => {
  // The sibling guardrail above is STRUCTURAL: it proves the script contains the
  // right idioms. This drives it. A scan proving a call site exists must be
  // paired with something that proves the call does anything — and for this
  // script the stakes are the whole reason it exists: case 2 below is the one
  // where a careless version destroys the very uncommitted work it protects.
  const os = require("node:os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "josh-resync-"));
  const sh = (cmd, cwd) => execFileSync("bash", ["-c", cmd], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    sh("git init -q --bare origin.git && git clone -q origin.git work", tmp);
    const work = path.join(tmp, "work");
    // commit.gpgsign is TRUE in this sandbox, globally, so a throwaway clone
    // inherits it and every commit below calls out to a code-signing service.
    // A 503 there once turned this test — whose subject is a shell script's
    // branch logic — red, and cost a full gate. Nothing here asserts anything
    // about a signature, so the dependency is simply removed: same class as the
    // verify-live transport retry, where an external service on the critical
    // path makes a transient indistinguishable from a real failure.
    sh("git config user.email t@t && git config user.name t && git config commit.gpgsign false && mkdir -p .claude", work);
    // Read back what git will ACTUALLY do, rather than trusting the line above:
    // if the setting is ever dropped, this clone silently inherits the global
    // `true` and every commit below goes back to needing the signing service.
    assert.equal(sh("git config --get commit.gpgsign", work).trim(), "false",
      "the throwaway clone must not sign its commits — a signing outage would then redden " +
      "this test, whose subject is a shell script and which asserts nothing about signatures");
    fs.copyFileSync(path.join(root, ".claude/resync-main.sh"), path.join(work, ".claude/resync-main.sh"));
    fs.chmodSync(path.join(work, ".claude/resync-main.sh"), 0o755);
    sh("echo A > f.txt && git add -A && git commit -qm A && git branch -M main && git push -q origin main", work);
    const A = sh("git rev-parse HEAD", work).trim();
    sh("echo B > f.txt && git commit -qam B && git push -q origin main", work);
    const B = sh("git rev-parse HEAD", work).trim();
    const head = () => sh("git rev-parse HEAD", work).trim();
    const run = () => {
      try { return { out: sh("./.claude/resync-main.sh 2>&1", work), code: 0 }; }
      catch (e) { return { out: String(e.stdout || "") + String(e.stderr || ""), code: e.status }; }
    };
    // The fixture must be able to tell the cases apart, or every clause below is
    // vacuous — assert the two commits really differ before relying on them.
    assert.notEqual(A, B, "fixture: the two commits must differ");

    // 1. BEHIND + clean — the rollback itself. Must fast-forward, and say so.
    sh(`git reset --hard -q ${A}`, work);
    let r = run();
    assert.equal(r.code, 0, "the hook must always exit 0");
    assert.equal(head(), B, "a rolled-back CLEAN clone must be fast-forwarded to origin/main");
    assert.match(r.out, /rolled back/i, "…and it must SAY so, or the session silently starts from an old tree");

    // 2. BEHIND + DIRTY — the case that must never be 'healed'. Resetting here
    //    would destroy exactly the uncommitted work the hook exists to protect.
    sh(`git reset --hard -q ${A} && echo local > uncommitted.txt`, work);
    r = run();
    assert.equal(r.code, 0, "the hook must always exit 0");
    assert.equal(head(), A, "a DIRTY rolled-back clone must be LEFT ALONE");
    assert.ok(fs.existsSync(path.join(work, "uncommitted.txt")),
      "…and its uncommitted file must survive untouched");
    assert.match(r.out, /NOT touching/i, "…and it must warn loudly, since only the human can save that work");
    fs.unlinkSync(path.join(work, "uncommitted.txt"));

    // 3. AHEAD — unpushed commits are not a rollback.
    sh(`git reset --hard -q ${B} && echo C > f.txt && git commit -qam C`, work);
    const C = head();
    r = run();
    assert.equal(head(), C, "an AHEAD clone holds unpushed work — it must be left alone");
    // Being left alone is not enough, and finding that out is why this clause
    // exists: `merge --ff-only` REFUSES to rewind, so an ahead clone survives
    // even when the ancestor test is broken — the ff-only flag is the safety and
    // the ancestor test is the CLASSIFICATION. Mis-classified, a perfectly normal
    // "I have not pushed yet" opens the session with "the fast-forward failed,
    // resync before trusting local files", which sends the next session hunting a
    // rollback that never happened. That is the false-positive machine this repo
    // refuses to ship, so the WORDING is the assertion.
    assert.match(r.out, /unpushed/i,
      "an AHEAD clone must be named as unpushed work…");
    assert.ok(!/failed/i.test(r.out),
      `…and never reported as a failure — nothing failed. Said: ${JSON.stringify(r.out.trim())}`);

    // 4. Not on main — a side branch's divergence is deliberate, and silent.
    sh(`git checkout -q -b side ${A}`, work);
    r = run();
    assert.equal(head(), A, "off main, the hook must do nothing");
    assert.equal(r.out.trim(), "", "…and say nothing: a side branch is not a fault to warn about");

    // 5. In sync — the normal case must be SILENT, or every session opens with noise.
    sh(`git checkout -q main && git reset --hard -q ${B}`, work);
    r = run();
    assert.equal(head(), B, "an in-sync clone is untouched");
    assert.equal(r.out.trim(), "", "the normal case must print nothing at all");
    assert.equal(r.code, 0, "the hook must always exit 0");

    // 6. NOT A GIT REPO AT ALL. SessionStart fires wherever the platform points
    //    it, including a fresh environment where the clone does not exist yet —
    //    so it must bail silently rather than spraying git errors across the
    //    start of every session. Note this pins the OUTCOME, not a line: TWO
    //    guards deliver it (`rev-parse --git-dir`, and the `|| exit 0` on the
    //    branch read), so removing either alone stays green — measured, and
    //    stated rather than implied. Removing BOTH turns this red with
    //    "fatal: not a git repository" as the session's opening words.
    const bare = path.join(tmp, "nogit", ".claude");
    fs.mkdirSync(bare, { recursive: true });
    fs.copyFileSync(path.join(root, ".claude/resync-main.sh"), path.join(bare, "resync-main.sh"));
    fs.chmodSync(path.join(bare, "resync-main.sh"), 0o755);
    assert.ok(!fs.existsSync(path.join(tmp, "nogit", ".git")), "fixture: nogit/ must not be a repo");
    let n;
    try { n = { out: sh("./.claude/resync-main.sh 2>&1", path.join(tmp, "nogit")), code: 0 }; }
    catch (e) { n = { out: String(e.stdout || "") + String(e.stderr || ""), code: e.status }; }
    assert.equal(n.code, 0, "outside a git tree the hook must still exit 0");
    assert.equal(n.out.trim(), "",
      `outside a git tree it must say NOTHING — git's own errors are not a session-start message. Said: ${JSON.stringify(n.out.trim())}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("DOCS: the repo tree names every file, and no plan claims to be unbuilt while it ships", () => {
  // Two halves of one recurring defect — "a list that outlives its contents",
  // which this file records four times: PLAN_WORLD_9 said DESIGNED-NOT-BUILT
  // after the world shipped, the "ideas for more games" list was entirely
  // built, CLAUDE.md's own open-items said 华丽's painted pass was still open
  // a release after it landed, and PLAN_WORLD_4 said "NOT SHIPPED" while all
  // four of its levels were live under exactly the names it lists. A stale doc
  // is worse than no doc: it sends the next author to build what exists, or to
  // trust a tree that has quietly stopped describing the repo.
  const fsx = require("node:fs");
  const doc = read("CLAUDE.md");
  const tree = doc.slice(doc.indexOf("## Repository Structure"), doc.indexOf("## Current Site Behavior"));
  assert.ok(tree.length > 2000, "could not isolate the repo-structure block — this test would be vacuous");

  // HALF 1: every file that exists is named. Derived by walking the repo, so a
  // new script/test/tool/workflow is covered the day it lands, not the day
  // someone remembers to extend a list.
  const real = [];
  for (const d of ["scripts", "tests", "tools", "styles"]) {
    for (const f of fsx.readdirSync(path.join(root, d))) {
      if (/\.(js|css|sh|py)$/.test(f)) real.push(`${d}/${f}`);
    }
  }
  const walkYml = (d) => {
    for (const e of fsx.readdirSync(path.join(root, d), { withFileTypes: true })) {
      if (e.isDirectory()) walkYml(`${d}/${e.name}`);
      else if (/\.ya?ml$/.test(e.name)) real.push(`${d}/${e.name}`);
    }
  };
  walkYml(".github");
  // .claude too. Its two files had ZERO coverage: the only mention of either in
  // any test was the hand-written allowlist below, which ADDS them to the "this
  // exists" set by fiat — so deleting them broke nothing that anything checks.
  // That matters because resync-main.sh is the SessionStart hook that heals the
  // stale-clone rollback, and its failure mode is silent: the container would
  // simply start losing work again with no red test and no error.
  for (const f of fsx.readdirSync(path.join(root, ".claude"))) {
    if (/\.(sh|json)$/.test(f)) real.push(`.claude/${f}`);
  }
  for (const f of fsx.readdirSync(root)) if (/^PLAN_.*\.md$/.test(f)) real.push(f);
  // …and every shipped PAGE. wordcards.html is a whole game living in one
  // root .html, and the walk covered scripts/tests/tools/styles but no HTML,
  // so a second page could ship undocumented.
  for (const f of fsx.readdirSync(root)) if (/\.html$/.test(f)) real.push(f);
  assert.ok(real.length > 30, `expected to find the repo's files, saw ${real.length}`);
  const unnamed = real.filter((f) => !tree.includes(f.split("/").pop()));
  assert.deepEqual(unnamed, [],
    `these files exist but the repo tree in CLAUDE.md never names them:\n  ${unnamed.join("\n  ")}`);

  // …and the reverse: a name in a tree ENTRY must be a file that exists. Only
  // entry lines are checked, never the comments beside them — those legitimately
  // reference paths outside the repo (a scratchpad spec, for instance).
  const have = new Set(real.map((f) => f.split("/").pop()));
  // settings.json and resync-main.sh are NO LONGER here — they are walked above,
  // so their existence is derived rather than granted. What is left is only the
  // root files this walk deliberately does not collect.
  for (const extra of ["index.html", "sw.js", "manifest.webmanifest", "package.json",
    "package-lock.json", "CLAUDE.md", "JOSH_PROFILE.md", "josh-profile.json",
    ".gitignore"]) have.add(extra);
  const ghosts = [];
  for (const line of tree.split("\n")) {
    if (!line.includes("──")) continue;
    const entry = line.split("#")[0];
    const m = entry.match(/([\w.-]+\.(?:webmanifest|json|yaml|html|css|yml|js|md|sh))(?![\w])/);
    if (m && !have.has(m[1])) ghosts.push(m[1]);
  }
  assert.deepEqual(ghosts, [],
    `the repo tree names files that do not exist: ${ghosts.join(", ")}`);

  // HALF 2: a WORLD plan may not call itself unbuilt while its world ships.
  //
  // Scoped hard, because the loose version is a false-positive machine and this
  // repo does not ship those. Matching "NOT SHIPPED" anywhere in the header
  // flagged two docs that are both CORRECT: PLAN_MINIBOSS says "NOT BUILT AS
  // CONTENT", which is an accurate refutation that happens to name shipped
  // levels while discussing where a finale could go; and PLAN_WORLD_4's own
  // corrected header contains the words "NOT SHIPPED" while EXPLAINING that it
  // used to say that. So the check reads the status VERDICT — the first bolded
  // token after "Status:" — and compares it against the one fact that is
  // unambiguous: whether the world key the doc names has levels in DATA.LEVELS.
  const DATA = require("../scripts/td-data.js");
  const worlds = new Set(DATA.LEVELS.map((l) => l.world));
  const gobbleLands = new Set(require("../scripts/hole-data.js").LANDS.map((l) => l.id));
  assert.ok(gobbleLands.size >= 5, "fixture: the Gobble lands were read");
  const liars = [];
  let verdictsRead = 0;   // NOT `read` — that is this file's own file-reading helper
  // EVERY plan doc, not just PLAN_WORLD_*: the file list is part of the scan, and
  // this one was scoped to a name PREFIX while five docs outside it carried stale
  // verdicts (three ROAD_TO plans saying "not yet built" with Josh's 200 games
  // live, PLAN_TOWER_BRANCHES saying "no new branch has been added" with Rust Ray
  // and Tail Wind in DATA.TOWERS, and PLAN_EXPANSION saying "nothing here is
  // built" with all of phases 1-5 shipped). Widening the glob costs nothing and
  // adds no false-positive surface — the world-key test below simply never fires
  // on a doc that names no shipped world. It does NOT catch those five; nothing
  // derivable does, which is why they were fixed by hand and why no fuzzy
  // "mentions a shipped thing" rule was invented here (that version flagged two
  // CORRECT docs when it was tried).
  for (const f of fsx.readdirSync(root).filter((x) => /^PLAN_.*\.md$/.test(x))) {
    const txt = fsx.readFileSync(path.join(root, f), "utf8");
    // Read the verdict from EITHER bolding style. The first cut required
    // `Status: **verdict**` (bold after the colon) and half the docs write
    // `**Status: verdict**` (bold around the whole line) — so it silently
    // skipped 7 of 14, INCLUDING PLAN_WORLD_9 and PLAN_WORLD_10, the very shape
    // it exists to police. A scan that matches nothing reports nothing.
    // EVERY Status: line, not just the first. PLAN_TOWER_DEFENSE.md carries
    // three — a document verdict at the top and two per-phase section statuses
    // hundreds of lines down — and reading only the first meant a stale SECTION
    // status was being reported as the DOCUMENT's verdict for as long as the
    // doc had no header status at all. Scoping by line number is not the fix:
    // three docs (GIMMICKS, WORLD_5, WORLD_6) legitimately state their single
    // verdict at the END of the file. Reading them all needs no heuristic and
    // is strictly stronger — a stale "NOT BUILT" anywhere in a doc is a lie
    // wherever it sits.
    const lines = [...txt.matchAll(/^.*Status:.*$/gm)].map((m) => m[0].replace(/\*\*/g, ""));
    const line = lines.find((l) => /NOT\s+(SHIPPED|BUILT)/i.test(l)) || lines[0] || "";
    // Just the leading VERDICT, cut at the first clause boundary. Taking the
    // whole sentence is too greedy: PLAN_WORLD_4's corrected header reads
    // `✅ SHIPPED (on the second attempt) — this line read "NOT SHIPPED" for…`,
    // and swallowing that quote makes a CORRECTED doc look like a lying one —
    // the exact false positive this guardrail was scoped hard to avoid.
    const verdict = (line.split(/Status:\s*/)[1] || "").split(/[.\n(—"]/)[0].trim();
    if (verdict) verdictsRead += 1;
    if (!verdict || !/NOT\s+(SHIPPED|BUILT)/i.test(verdict)) continue;
    // DERIVE the world from the FILENAME, not from prose. The old detector
    // required the literal `` world `key` `` and that phrasing appears in
    // exactly ONE doc (PLAN_WORLD_4, the one it was written against) — so it
    // was a single-case check wearing a law's clothes, and PLAN_WORLD_9 and
    // PLAN_WORLD_10 could each have claimed NOT BUILT with all four of their
    // levels live. A world is four levels, so PLAN_WORLD_<N> is levels
    // 4N-3..4N: if level 4N is in DATA.LEVELS, that world shipped. No text
    // matching, nothing to phrase wrong.
    const n = Number((f.match(/^PLAN_WORLD_(\d+)\.md$/) || [])[1] || 0);
    const shipped = n ? DATA.LEVELS.find((l) => l.id === n * 4) : null;
    const named = shipped
      ? [shipped.world]
      : [...new Set([...txt.matchAll(/`(\w+)`/g)].map((m) => m[1]))].filter((w) => worlds.has(w));
    if (named.length) liars.push(`${f} says "${verdict}" but world(s) ${named.join(", ")} are in DATA.LEVELS`);
    // …and a GOBBLE land: the fort's worlds were the only thing this law
    // could see, so a Gobble plan could say NOT BUILT with its whole land
    // live. A land plan names its land (`land id \`lantern\``); if that land
    // is in HoleData.LANDS, the plan has at least partly shipped.
    for (const m of txt.matchAll(/land id `(\w+)`/g)) {
      if (gobbleLands.has(m[1])) liars.push(`${f} says "${verdict}" but Gobble land ${m[1]} is in HoleData.LANDS`);
    }
  }
  // the Gobble half must not be vacuous: every Gobble LAND plan declares the
  // land it builds, or the scan above has nothing to compare
  for (const f of fsx.readdirSync(root).filter((x) => /^PLAN_GOBBLE_.+\.md$/.test(x))) {
    assert.match(fsx.readFileSync(path.join(root, f), "utf8"), /land id `\w+`/, `${f} must name its land ("land id \`…\`") so the plan-status law can check it`);
  }
  assert.deepEqual(liars, [], `plan docs that outlived their contents:\n  ${liars.join("\n  ")}`);
  // …and the scan must actually have READ them. A derivation fails OPEN: if the
  // Status regex stops matching, every doc is skipped and this test passes while
  // checking nothing — which is precisely the state it was in.
  // EVERY plan doc, not "almost all". The floor used to be `>= 12` against 13
  // docs, which permitted exactly one to carry no Status line at all — and one
  // did: PLAN_TOWER_DEFENSE.md, the fort's foundational design, whose header
  // still described a name gate that was removed and a campaign of 12 levels
  // that is now 40. A doc with no verdict is not caught by this law, it is
  // INVISIBLE to it, so the honest floor is all of them.
  const planDocs = fsx.readdirSync(root).filter((x) => /^PLAN_.*\.md$/.test(x));
  assert.ok(planDocs.length >= 12, `the plan-doc list must not be empty (saw ${planDocs.length})`);
  assert.equal(verdictsRead, planDocs.length,
    `${planDocs.length - verdictsRead} plan doc(s) carry no readable "Status:" verdict, so this law cannot ` +
    `see them at all — every PLAN_*.md must state whether it is built, or a stale design ` +
    `sends the next author to build something that already ships`);
});

test("CI: the deploy watchdog exists, dispatches the deploy, and CANNOT loop", () => {
  // A push to main sometimes creates NO workflow run at all — twice now
  // (02312d2, aa19e32). The commit lands, GitHub fires nothing, and the live
  // site quietly serves the previous build. The failure mode is SILENCE, so
  // nothing goes red and both instances were caught by a human opening the
  // site. The watchdog turns that into an automatic recovery.
  const wd = read(".github/workflows/deploy-watchdog.yml");

  // it has to fire on its own, and be pokeable by hand for testing
  assert.match(wd, /^ {2}schedule:/m, "the watchdog must run on a schedule — that is the entire point");
  assert.match(wd, /cron: *"[^"]+"/, "…with a real cron expression");
  assert.match(wd, /^ {2}workflow_dispatch:/m, "…and be manually pokeable, or it can never be tested");

  // it cannot dispatch anything without this permission — a silent no-op
  // would look exactly like a watchdog that is working and finding nothing.
  assert.match(wd, /actions: *write/, "dispatching deploy.yml requires actions: write");
  assert.match(wd, /createWorkflowDispatch/, "it must actually dispatch");
  assert.match(wd, /workflow_id: *"deploy\.yml", *ref: *"main"/,
    "it must dispatch the DEPLOY workflow on main, not something else");

  assert.match(wd, /listWorkflowRuns\(\{[\s\S]{0,200}head_sha: *sha/,
    "it must look for runs of THIS head commit, or it cannot tell a missed deploy from an old one");

  // SILENCE #1 — the push fired nothing at all.
  assert.match(wd, /list\.length === 0[\s\S]{0,200}?kick\(/,
    "zero runs for the head commit must still dispatch — that is the original failure this exists for");

  // SILENCE #2 — a run EXISTED and never shipped. It cost two commits on
  // 2026-08-18: a hung install held the `pages` concurrency group, the pushes
  // behind it came back `cancelled`, and the live site quietly served an older
  // build with nothing red. "A run exists" was a PROXY for "the site is
  // current", and it stopped tracking it the moment a run could exist without
  // publishing — so the watchdog now checks the property itself.
  assert.match(wd, /fetch\(url/,
    "it must actually read the live site — that is the property, everything else is a proxy for it");
  assert.match(wd, /includes\(`v=\$\{sha\.slice\(0, 8\)\}`\)[\s\S]{0,160}?return;/,
    "…and must do nothing when the live site already serves this commit");
  assert.match(wd, /html === null\) return;/,
    "an UNREACHABLE site is not a stale one — a network blip must never trigger a deploy");

  // THE SAFETY PROPERTY, now four independent brakes. Each is what stops this
  // becoming a retry loop, and a broken build must cross NONE of them.
  assert.match(wd, /ACTIVE *= *\[[^\]]*"in_progress"[\s\S]{0,240}?return;/,
    "brake 1: a run still queued or in progress must be waited for, never raced");
  assert.match(wd, /conclusion === "failure"[\s\S]{0,120}?publishOnly\(failed\)[\s\S]{0,240}?return;/,
    "brake 2: a genuinely FAILED deploy must be left red — this is the difference from a retry loop");
  // …and its one exception must be exactly "tests green, only the Pages publish
  // red": anything wider (say, any failed deploy job) would re-kick a build that
  // a real test or a broken live site turned red.
  assert.match(wd, /by\.test === "success" && by\.deploy === "failure"/,
    "brake 2's exception must require GREEN tests and a failed deploy, nothing looser");
  assert.match(wd, /event === "workflow_dispatch"[\s\S]{0,240}?return;/,
    "brake 3: one kick per commit — a dispatched run already existing must stop it dead");

  // and it must not race a run that is simply still being created, nor call the
  // site stale while a ~35-minute pipeline is still legitimately running.
  assert.match(wd, /ageMin < 10[\s\S]{0,200}?return;/,
    "it must ignore a commit younger than ~10 min; a healthy push creates its run within seconds");
  assert.match(wd, /ageMin < 45[\s\S]{0,200}?return;/,
    "…and must not judge the live site before a full deploy could plausibly have finished");
});

test("CI: the watchdog's brakes actually BRAKE, and its two silences actually dispatch", () => {
  // The test above proves the call sites EXIST. It cannot prove they DO
  // anything — the recurring lesson here is that a structural scan proves a
  // line is present and only driving the feature proves it fires. For a
  // watchdog both failure modes are severe: one that never dispatches is
  // useless, and one that dispatches when it should not is a storm against a
  // build that is legitimately red. So the shipped script body is executed
  // against stubs, once per scenario.
  const wd = read(".github/workflows/deploy-watchdog.yml");
  const body = wd.split(/\n *script: \|\n/)[1];
  assert.ok(body, "could not find the watchdog's script: block — this test would be vacuous");
  const src = body.split("\n").map((l) => l.replace(/^ {12}/, "")).join("\n");
  assert.ok(/createWorkflowDispatch/.test(src), "extracted the wrong block");

  const SHA = "0123456789abcdef0123456789abcdef01234567";
  const run = async ({ ageMin, runs, live }) => {
    const dispatched = [];
    const github = {
      rest: {
        repos: {
          getBranch: async () => ({
            data: { commit: { sha: SHA, commit: { committer: { date: new Date(Date.now() - ageMin * 60000).toISOString() } } } },
          }),
        },
        actions: {
          listWorkflowRuns: async () => ({ data: { total_count: runs.length, workflow_runs: runs } }),
          listJobsForWorkflowRun: async ({ run_id }) => {
            const r = runs.find((x) => x.id === run_id);
            if (!r || r.jobs === "unreadable") throw new Error("HttpError: 502");
            return { data: { jobs: r.jobs || [] } };
          },
          createWorkflowDispatch: async (a) => { dispatched.push(a); },
        },
      },
    };
    const core = { info: () => {}, warning: () => {} };
    const context = { repo: { owner: "o", repo: "r" } };
    const fetchStub = async () => {
      if (live === "unreachable") throw new Error("ENOTFOUND");
      return { ok: true, text: async () => live };
    };
    const fn = new Function("github", "core", "context", "fetch", `return (async () => {\n${src}\n})();`);
    await fn(github, core, context, fetchStub);
    return dispatched.length;
  };

  const ok = (sha) => ({ status: "completed", conclusion: "success", event: "push", run_number: 1 });
  const cancelled = { status: "completed", conclusion: "cancelled", event: "push", run_number: 2 };
  const failed = { id: 3, status: "completed", conclusion: "failure", event: "push", run_number: 3,
    jobs: [{ name: "test", conclusion: "failure" }, { name: "deploy", conclusion: "skipped" }] };
  // Tests GREEN, only the Pages publish red: GitHub's side (runs #597, #598).
  const jobsOf = (deploy, verify) => [{ name: "test", conclusion: "success" }, { name: "deploy", conclusion: deploy },
    { name: "verify-live", conclusion: verify }, { name: "report", conclusion: "success" }];
  const publishFailed = { id: 6, status: "completed", conclusion: "failure", event: "push", run_number: 6, jobs: jobsOf("failure", "skipped") };
  const liveFailed = { id: 7, status: "completed", conclusion: "failure", event: "push", run_number: 7, jobs: jobsOf("success", "failure") };
  const unreadable = { id: 8, status: "completed", conclusion: "failure", event: "push", run_number: 8, jobs: "unreadable" };
  const kickedFail = { id: 9, status: "completed", conclusion: "failure", event: "workflow_dispatch", run_number: 9, jobs: jobsOf("failure", "skipped") };
  const busy = { status: "in_progress", conclusion: null, event: "push", run_number: 4 };
  const kicked = { status: "completed", conclusion: "cancelled", event: "workflow_dispatch", run_number: 5 };
  const CUR = `<script src="./scripts/main.js?v=${SHA.slice(0, 8)}"></script>`;
  const OLD = `<script src="./scripts/main.js?v=deadbeef"></script>`;

  const cases = [
    // SILENCE #1 — the push fired nothing. The original reason this exists.
    ["no run at all, old enough", { ageMin: 20, runs: [], live: OLD }, 1],
    ["no run at all, too fresh", { ageMin: 5, runs: [], live: OLD }, 0],
    // SILENCE #2 — a run existed and never shipped (4c98dee / df77afc).
    ["runs cancelled, site stale", { ageMin: 60, runs: [cancelled], live: OLD }, 1],
    ["runs cancelled, site CURRENT", { ageMin: 60, runs: [cancelled], live: CUR }, 0],
    ["succeeded but never published", { ageMin: 60, runs: [ok()], live: OLD }, 1],
    ["stale but too early to judge", { ageMin: 20, runs: [cancelled], live: OLD }, 0],
    // THE BRAKES
    ["brake 1: a run is still active", { ageMin: 60, runs: [busy, cancelled], live: OLD }, 0],
    ["brake 2: a run FAILED", { ageMin: 60, runs: [failed, cancelled], live: OLD }, 0],
    ["brake 2: tests green but the LIVE check failed — real", { ageMin: 60, runs: [liveFailed], live: OLD }, 0],
    ["brake 2: a failed run whose jobs cannot be read — real", { ageMin: 60, runs: [unreadable], live: OLD }, 0],
    ["brake 2: one publish-only failure beside a real one — real", { ageMin: 60, runs: [publishFailed, failed], live: OLD }, 0],
    // …the ONE exception: only Pages failed after green tests.
    ["publish-only failure, site stale", { ageMin: 60, runs: [publishFailed], live: OLD }, 1],
    ["publish-only failure, site CURRENT", { ageMin: 60, runs: [publishFailed], live: CUR }, 0],
    ["publish-only failure, already kicked once", { ageMin: 60, runs: [kickedFail, publishFailed], live: OLD }, 0],
    ["brake 3: already kicked once", { ageMin: 60, runs: [kicked], live: OLD }, 0],
    ["a network blip is not staleness", { ageMin: 60, runs: [cancelled], live: "unreachable" }, 0],
  ];
  return (async () => {
    for (const [name, input, want] of cases) {
      const got = await run(input);
      assert.equal(got, want, `${name}: expected ${want} dispatch(es), got ${got}`);
    }
  })();
});

test("CI: publishing survives GitHub's Pages API, and every job is bounded", () => {
  // 2026-11-25, runs #597 and #598: tests green, upload green, and then
  // actions/deploy-pages failed in under a second ("No artifacts named
  // github-pages"). Re-running the failed jobs then failed AGAIN, differently —
  // "Multiple artifacts named github-pages" — because the re-run uploaded a
  // second artifact under the same name, so the only way out was a fresh
  // 40-minute run. Both are pinned here.
  const dep = read(".github/workflows/deploy.yml");
  const code = dep.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
  // 1. the artifact is named per ATTEMPT, at the upload and at EVERY deploy
  // read off the UPLOAD step alone: the deploy steps' `artifact_name:` lines
  // also end in "name: github-pages-…", so a window over the file would let
  // them satisfy this for an upload that names nothing
  const upload = code.split(/\n {6}- /).find((st) => /uses: actions\/upload-pages-artifact@/.test(st));
  assert.ok(upload, "deploy.yml must upload the Pages artifact");
  assert.match(upload, /\n {10}name: github-pages-\$\{\{ github\.run_attempt \}\}/,
    "the Pages artifact must be named per run attempt, or 're-run failed jobs' can never deploy");
  const deploys = code.split(/\n {6}- /).filter((st) => /uses: actions\/deploy-pages@/.test(st));
  assert.ok(deploys.length >= 3, `the deploy must be tried at least three times inside the job (found ${deploys.length})`);
  for (const d of deploys) {
    assert.match(d, /artifact_name: github-pages-\$\{\{ github\.run_attempt \}\}/,
      `a deploy step must read the per-attempt artifact: ${d.split("\n")[0]}`);
  }
  // 1b. …and the deploy waits until GitHub LISTS that artifact (run #599: the
  //     listing lagged the upload by over a second, and deploy-pages asked
  //     first), asking for exactly the name the deploy steps will ask for
  const steps = code.split(/\n {6}- /);
  const wait = steps.findIndex((st) => /listWorkflowRunArtifacts/.test(st));
  const first = steps.findIndex((st) => /uses: actions\/deploy-pages@/.test(st));
  assert.ok(wait > 0 && wait < first, "a wait for the artifact to be listed must come BEFORE the first deploy attempt");
  assert.match(steps[wait], /ARTIFACT: github-pages-\$\{\{ github\.run_attempt \}\}/, "the wait must look for the per-attempt name");
  assert.match(steps[wait], /n === 1\) \{[^\n]*return;/, "the wait must stop as soon as the artifact is listed");
  const deployJob = code.split(/\n {2}(?=[a-z-]+:\n)/).find((j) => /^deploy:/.test(j));
  assert.match(deployJob, /permissions:\s+contents: read\s+pages: write\s+id-token: write\s+actions: read/,
    "the deploy job must restate the Pages permissions when it adds actions: read — job permissions REPLACE the workflow's");
  // 2. every attempt but the last may fail without failing the job, and the
  //    last must NOT — or three failures would read as a green deploy
  deploys.slice(0, -1).forEach((d) => assert.match(d, /continue-on-error: true/, "an early deploy attempt must not fail the job"));
  assert.ok(!/continue-on-error/.test(deploys[deploys.length - 1]), "the LAST deploy attempt must be allowed to fail the job");
  // …and the URL the next job polls must come from whichever attempt worked
  assert.match(code, /steps\.deploy1\.outputs\.page_url \|\| steps\.deploy2\.outputs\.page_url \|\| steps\.deploy3\.outputs\.page_url/,
    "the published URL must come from whichever attempt succeeded");
  // 3. a test step that tees its output must keep npm's exit status
  for (const st of code.split(/\n {6}- /).filter((x) => /npm test/.test(x))) {
    if (/\| *tee/.test(st)) assert.match(st, /set -o pipefail/, `"${st.split("\n")[0]}" pipes npm test into tee without pipefail — a red run would read green`);
  }
  // 4. every job is bounded, so nothing can hold the pages group for 6 hours
  const jobs = code.split(/\n {2}(?=[a-z-]+:\n)/).slice(1).filter((j) => /\n {4}runs-on:/.test(j));
  assert.ok(jobs.length >= 4, `expected test, deploy, verify-live and report (found ${jobs.length})`);
  for (const j of jobs) assert.match(j, /\n {4}timeout-minutes: \d+/, `job "${j.split(":")[0]}" has no timeout-minutes`);
  // 5. the report job always runs, can read the run, and triages it
  const report = jobs.find((j) => /^report:/.test(j));
  assert.ok(report, "deploy.yml must have a report job");
  // JOB level (4 spaces): a step's `if: always()` would not make the job run
  assert.match(report, /^report:\n {4}if: always\(\)/, "the report job must run when something failed — that is when it matters");
  assert.match(report, /needs: \[test, deploy, verify-live\]/, "the report must wait for every job it reports on");
  assert.match(report, /actions: read/, "reading the run's jobs and logs needs actions: read");
  assert.match(report, /downloadJobLogsForWorkflowRun/, "the report must read each failed job's log");
  assert.match(report, /node tools\/ci-triage\.js --jobs/, "the report must run the classifier");
});

test("CI: the triage tool names the failure, tells ours from GitHub's, and never fails the build", () => {
  const T = require("../tools/ci-triage.js");
  const stamp = (s) => s.split("\n").map((l) => "2026-11-25T22:17:23.7921013Z " + l).join("\n");
  // the two real deploy logs, exactly as the job log printed them
  const r598a = T.classify(stamp('##[error]Fetching artifact metadata failed. Is githubstatus.com reporting issues with API requests, Pages, or Actions? Please re-run the deployment at a later time.\n##[error]Error: No artifacts named "github-pages" were found for this workflow run.'));
  assert.equal(r598a.primary.id, "pages-publish");
  assert.equal(r598a.primary.transient, true, "a Pages API failure is GitHub's: re-run, never 'fix forward'");
  const r598b = T.classify(stamp('Found 2 artifact(s)\n##[error]Fetching artifact metadata failed. Is githubstatus.com reporting issues with API requests, Pages, or Actions? Please re-run the deployment at a later time.\n##[error]Error: Multiple artifacts named "github-pages" were unexpectedly found for this workflow run. Artifact count is 2.'));
  assert.equal(r598b.primary.id, "pages-artifact-duplicate", "the more specific signature must win over the generic one it also matches");
  // a real test failure, in the job log's timestamped form, names test, file and message
  const tap = stamp("TAP version 13\n# Subtest: the bed sits on the lane\nnot ok 7 - the bed sits on the lane\n  ---\n  duration_ms: 1234.5\n  location: '/home/runner/work/Josh-Game/Josh-Game/tests/td.test.js:88:1'\n  error: |-\n    the bed's ink is 0.11 cells off\n    second line\n  ...\n# Subtest: fine\nok 8 - fine\n  ---\n  duration_ms: 9000\n  ...\n# tests 2\n# pass 1\n# fail 1\n# duration_ms 10300");
  const t = T.classify(tap);
  assert.equal(t.primary.id, "test-failure");
  assert.equal(t.primary.transient, false);
  assert.deepEqual(t.failing.map((f) => [f.name, f.file, f.error]), [["the bed sits on the lane", "td.test.js", "the bed's ink is 0.11 cells off\nsecond line"]]);
  assert.equal(t.slowest[0].name, "fine", "the slowest test must be reported, to see a suite creeping toward its timeout");
  // a failing test OUTRANKS a signature that merely appears in the log
  assert.equal(T.classify(tap + "\n" + stamp('Multiple artifacts named "github-pages"')).primary.id, "test-failure");
  // a test that died on a transport error is transient, and one that did not is not
  const net = T.classify("not ok 1 - live boots\n  ---\n  error: 'page.goto: Peer failed to perform TLS handshake'\n  ...\n# tests 1\n# pass 0\n# fail 1");
  assert.equal(net.primary.id, "network");
  // …and so is one that waited on a page the live server had turned away (run #648: "ours: fix forward", eighteen times)
  const away = (e) => T.classify("not ok 1 - a map opens\n  ---\n  error: |-\n    page.click: Timeout 30000ms exceeded.\n      (the page was at /, showing screen-start, with 0 games; files that did not arrive: main.js?v=1 " + e + ")\n  ...\n# tests 1\n# pass 0\n# fail 1").primary.id;
  assert.equal(away("answered 429"), "network");
  assert.equal(away("answered 404"), "test-failure", "a file that is not in the build is ours");
  // a green run is green whatever text it contains
  assert.equal(T.classify("ok 1 - mentions No artifacts named \"github-pages\"\n  ---\n  duration_ms: 3\n  ...\n# tests 1\n# pass 1\n# fail 0\n# cancelled 0").primary.id, "pass");
  // every signature has a fixture that it really classifies
  const sc = T.selfCheck();
  assert.deepEqual(sc, { wrong: [], untested: [] }, "every signature must classify the real log it was written for");
  // annotations: one line each, newlines escaped, a file when known
  const ann = T.annotations([{ label: "test", result: t }]);
  assert.ok(ann.length === 2 && ann.every((a) => !a.includes("\n")), "annotations must be single lines");
  assert.match(ann[1], /,file=tests\/td\.test\.js::the bed's ink is 0\.11 cells off%0Asecond line/);
  // a test name holding ":" or "," must not cut the title short or invent a property
  const odd = T.annotations([{ label: "x", result: T.classify("not ok 1 - a: b, c\n  ---\n  error: 'no'\n  ...\n# tests 1\n# fail 1") }]);
  assert.match(odd[1], /^::error title=test a%3A b%2C c::no$/);
  // the report table: a step over an hour is called out
  const jobs = [{ name: "test", conclusion: "success", started_at: "2026-11-25T21:00:00Z", completed_at: "2026-11-25T22:30:00Z",
    steps: [{ name: "Run tests", conclusion: "success", started_at: "2026-11-25T21:01:00Z", completed_at: "2026-11-25T22:25:00Z" }] }];
  const md = T.render([], { jobs, status: { components: [{ name: "Pages", status: "partial_outage" }, { name: "Codespaces", status: "major_outage" }] } });
  assert.match(md, /\| test \| success \| 90m00s \|/);
  assert.match(md, /Run tests took 84m00s/);
  assert.match(md, /Pages: partial outage/);
  assert.ok(!/Codespaces/.test(md), "only components a deploy uses are reported");
  // the CLI never fails the build: a missing file, junk, a bad jobs.json — exit 0
  const { execFileSync } = require("node:child_process");
  const out = execFileSync(process.execPath, ["tools/ci-triage.js", "--jobs", "package.json", "no-such.log"], { encoding: "utf8" });
  assert.match(out, /CI report|could not run/);
});

test("CI: installing browsers CANNOT hang — one owner, a timeout, and a retry", () => {
  // The watchdog above recovers a push that created NO run. This is the OTHER
  // silence, and it cost two commits: on 2026-08-18 `npx playwright install`
  // HUNG. The measured norm is 57s (run #301, the last green one); run #304 sat
  // on it for 92 minutes. Because deploy.yml is `concurrency: group: pages,
  // cancel-in-progress: false`, a hung run holds the group for up to GitHub's
  // 6-hour ceiling and drops everything queued behind it — so 4c98dee and
  // df77afc both came out `cancelled`, nothing went red, and the live site kept
  // serving abf31db. The watchdog cannot help: it stops the moment a run
  // EXISTS, which is exactly the anti-loop property that makes it safe.
  //
  // So a hang is prevented at the source, and this pins that it stays prevented.
  const dep = read(".github/workflows/deploy.yml");
  const act = read(".github/actions/install-browsers/action.yml");
  // Comment-stripped, because the rules are explained IN the action and a scan
  // that matches its own documentation is this repo's most-repeated own goal.
  const actCode0 = act.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");

  // ONE owner. If a third job ever inlines the command it skips the retry
  // silently — the "same computation in two places" bug this repo keeps paying
  // for, here with the second copy being the one that hangs.
  assert.equal((dep.match(/playwright install/g) || []).length, 0,
    "deploy.yml must not run `playwright install` itself — it goes through .github/actions/install-browsers");

  // DERIVED, so a future third job is covered without editing this test: every
  // step that installs browsers, found by its own name, must come through the
  // action and must carry a backstop timeout.
  const steps = dep.split(/\n {6}- /).slice(1);
  const installers = steps.filter((s) => /^name:.*Install browsers/.test(s));
  assert.ok(installers.length >= 2,
    `expected the test and verify-live jobs to install browsers, found ${installers.length} — if this is 0 the whole test is vacuous`);
  for (const s of installers) {
    const name = s.split("\n")[0];
    assert.match(s, /uses: \.\/\.github\/actions\/install-browsers/,
      `"${name}" must install through the shared action, or it inherits no retry and no timeout`);
    assert.match(s, /timeout-minutes: *\d+/,
      `"${name}" must carry a backstop timeout-minutes — the composite's own steps cannot declare one`);
  }

  // The action has to do the three things its name claims. A "retry" that
  // cannot interrupt a stall is not a retry: the hang has to be BOUNDED per
  // attempt, or attempt 1 simply never returns and attempts 2-3 never happen.
  assert.match(act, /timeout[^\n]*PER_ATTEMPT/,
    "each attempt must be bounded by `timeout`, or a stalled attempt blocks the retries behind it");
  // …and errexit must be OFF. This is the one that actually bit, twice: Actions
  // runs `shell: bash` as `bash --noprofile --norc -eo pipefail {0}`, and
  // `set -uo pipefail` does not clear the -e. So the first failing attempt
  // exited the script before `code=$?` was read — no warning, no attempt 2, and
  // the step reported the command's own status (137 under KILL, 124 under
  // TERM). Runs #320 and #321 both died exactly there.
  assert.match(actCode0, /^\s*set \+e\b/m,
    "the script must clear errexit — Actions runs `shell: bash` with -e, so one failed attempt would end the loop");
  // …and a retry must be able to SUCCEED. `--with-deps` runs apt under sudo, in
  // a different session, so timeout's process-group kill misses it: run #324
  // had attempts 2 and 3 both die in ~20s on "Could not get lock … held by
  // process 2640 (apt-get)", the same pid attempt 1 had left running. A retry
  // that cannot win is not a retry.
  assert.match(actCode0, /clear_apt_locks\(\)\s*\{/,
    "the script must be able to clear a lock left by a killed attempt");
  assert.match(actCode0, /if \[ "\$i" -lt "\$ATTEMPTS" \]; then clear_apt_locks;/,
    "…and must do it BEFORE the next attempt, or the retry dies on the lock in 20 seconds");
  // -x (match the process NAME) never -f (match the full command line), which
  // would match this script's own cleanup line — the pkill trap that killed a
  // shell earlier the same day.
  assert.ok(!/pkill[^\n]*-f/.test(actCode0),
    "pkill must match process NAMES (-x), not command lines (-f) — -f matches the cleanup line itself");
  // --foreground looks like the fix and is the trap: it leaves the command in
  // the SHELL's process group, which reproduces the exact failure signature.
  assert.ok(!/--foreground/.test(actCode0),
    "never --foreground here: it puts the command back in the shell's own process group");
  // …and the attempt must be ATTRIBUTABLE. The browser cache made the download
  // free — run #326 installed in 29 SECONDS — yet run #328 still burned 53m32s
  // here while its own log said "Cache hit occurred on the primary key", i.e. it
  // downloaded nothing. So the stall is apt, and a combined `--with-deps` can
  // never say that: the two halves run as separate labelled commands inside ONE
  // timeout, which leaves the phase marker as the last line when a stall is
  // killed. One timeout, so the per-attempt budget and the retry arithmetic are
  // unchanged — this is diagnosis, not a re-tune.
  assert.ok(!/install --with-deps/.test(actCode0),
    "the combined --with-deps hides WHICH half stalled — run the two phases separately");
  assert.match(actCode0, /npx playwright install-deps [^\n]*chromium[^\n]*webkit/,
    "the apt half must be its own command, so a killed attempt names it");
  assert.match(actCode0, /npx playwright install chromium webkit/,
    "…and the browser half must be its own command too");
  assert.equal((actCode0.match(/timeout --signal/g) || []).length, 1,
    "both phases must sit inside ONE timeout, or an attempt could cost twice the bound and the 3 x PER_ATTEMPT arithmetic against the caller's backstop stops holding");
  for (const phase of [/::notice::install 1\/2/, /::notice::install 2\/2/]) {
    assert.match(actCode0, phase,
      "each phase must announce itself, or a killed attempt still cannot be attributed");
  }
  assert.match(act, /for i in \$\(seq 1 "\$ATTEMPTS"\)/,
    "it must actually loop — one bounded attempt turns a transient stall into a red build");
  assert.ok(/ATTEMPTS=([2-9]|\d\d)/.test(act),
    "…more than once");
  // and it must still FAIL when the retries are exhausted. A loop that falls
  // out with exit 0 would hide a genuinely broken install behind a green tick,
  // which is a worse bug than the hang it replaces.
  assert.match(act, /::error::[\s\S]{0,200}?exit 1\s*$/,
    "after the last attempt it must exit non-zero — a swallowed failure is worse than the hang");

  // …and the CDN comes off the critical path, which is the fix the third
  // re-measurement of the bound produced. The install is not drifting upward,
  // it is BIMODAL — run #319 measured 44s and 4m05s where run #317 measured
  // 17m47s and 17m39s hours earlier — and no value of PER_ATTEMPT makes a
  // third-party mirror reliable, it only decides how long we wait for it.
  assert.match(act, /uses: actions\/cache@v\d/,
    "the browsers must be cached, or every run re-downloads ~350MB from a mirror whose bad day once cost two commits");
  // The cached path must be the one `playwright install` ACTUALLY uses.
  // Caching a directory the install ignores is a no-op that looks like a fix
  // and reports a cache hit for ever, which is strictly worse than no cache:
  // it hides the download it was meant to remove. ~/.cache/ms-playwright is
  // Playwright's default on Linux, so nothing here may repoint it.
  assert.match(act, /path: *~\/\.cache\/ms-playwright/,
    "cache Playwright's DEFAULT browsers dir — caching a path the install does not use is a silent no-op");
  // Comment-stripped, because the rule is explained IN the action and a scan
  // that matches its own documentation is this repo's most-repeated own goal.
  assert.ok(!/PLAYWRIGHT_BROWSERS_PATH/.test(actCode0),
    "the action must not repoint PLAYWRIGHT_BROWSERS_PATH, or the cached path and the installed path diverge");
  // A key that never changes serves the wrong browsers after a Playwright
  // bump — for ever, since the entry is only rewritten on a miss.
  assert.match(act, /key: *[^\n]*hashFiles\('package-lock\.json'\)/,
    "the cache key must be derived from the lockfile, or a Playwright version bump keeps restoring the old browsers");
  // A browser build is tied to the Ubuntu it was made for, so a cache restored
  // onto a different image is a set of browsers that cannot launch.
  assert.match(act, /key: *[^\n]*env\.ImageOS/,
    "the cache key must name the runner image, or browsers cached on one Ubuntu are restored onto another");
});

// Every test in a file passed and the file still went red: "asynchronous activity after the test
// ended … Response has been disposed". A page had been closed while a file for it was being
// rewritten. toys.test.js already knew that; mobile.test.js had its own copy that did not.
test("a file rewritten for a page that has gone is nobody's failure, and there is ONE way to rewrite one", async () => {
  const H = require("./helpers.js");
  const play = async (steps) => {
    let run; const out = [];
    await H.rewriteServed({ route: async (which, fn) => { run = fn; } }, /x/, (body, url) => body + "@" + url);
    await run({ request: () => ({ url: () => "u" }), fetch: async () => { if (steps.fetch) throw new Error(steps.fetch); return { text: async () => { if (steps.text) throw new Error(steps.text); return "css"; } }; },
      fulfill: async (o) => { if (steps.fulfill) throw new Error(steps.fulfill); out.push(o.body); } });
    return out;
  };
  assert.deepEqual(await play({}), ["css@u"], "the changed file reaches the page");
  assert.deepEqual(await play({ text: "apiResponse.text: Response has been disposed" }), [], "a page that went away while it was read");
  assert.deepEqual(await play({ fulfill: "route.fulfill: Target page, context or browser has been closed" }), [], "…or while it was being handed over");
  await assert.rejects(play({ fetch: "no such protocol" }), /no such protocol/, "any other trouble is still told");
  // a connection cut on the way: asked for once more; cut again, the PAGE is told, and its test fails there
  for (const [cuts, want] of [[1, ["css@u"]], [2, ["abort connectionreset"]]]) {
    let run, asked = 0; const out = [];
    await H.rewriteServed({ route: async (which, fn) => { run = fn; } }, /x/, (body, url) => body + "@" + url);
    await run({ request: () => ({ url: () => "u" }), fetch: async () => { if (asked++ < cuts) throw new Error("route.fetch: read ECONNRESET"); return { text: async () => "css" }; },
      fulfill: async (o) => { out.push(o.body); }, abort: async (why) => { out.push("abort " + why); } });
    assert.deepEqual([out, asked], [want, 2], "cut " + cuts + " time(s)");
  }
  const own = fs.readdirSync(path.join(root, "tests")).filter((f) => /\.test\.js$/.test(f))
    .filter((f) => /\b(route|r)\.fetch\(/.test(read("tests/" + f).split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n")));
  assert.deepEqual(own, [], "these fetch a routed file by themselves; use rewriteServed (helpers.js)");
});

test("no shadow is cast by an <svg>: Safari paints it only where something else is being painted", () => {
  // Seen in the real engine (2026-12): the wooden edge of Game Night's boards was cut off at
  // the top and bottom of a tall board and at the sides of a wide one, and the edge of the last
  // board stayed on the table. Chromium draws it well, so only the text can hold this. A shadow
  // goes on the box round the drawing.
  const js = SCRIPTS.concat("index.html", PAGES).map(read).join("\n");
  const onSvg = new Set([...js.matchAll(/<svg[^>]*?class=\\?["']([^"'\\]+)/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => /^[a-z][\w-]+$/.test(c)));
  assert.ok(onSvg.has("bn-svg") && onSvg.has("bn-domsvg"), "the classes our drawings wear were found: " + [...onSvg]);
  let shadows = 0;
  const bad = [];
  for (const [, raw] of SHEETS) for (const m of raw.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/(^|[;\s])box-shadow\s*:\s*(?!none)/.test(m[2])) continue;
    shadows++;
    for (const sel of m[1].split(",")) {
      const last = sel.trim().split(/[\s>+~]+/).pop().replace(/:{1,2}[\w-]+(\([^)]*\))?/g, "");
      if (/^svg\b/.test(last) || (last.match(/\.[\w-]+/g) || []).some((c) => onSvg.has(c.slice(1)))) bad.push(sel.trim());
    }
  }
  assert.ok(shadows > 100, "fixture: the shadows were read (" + shadows + ")");
  assert.deepEqual(bad, [], "put the shadow on the box round the drawing");
});

test("CI: a change is REHEARSED on GitHub's machine: the pipeline's own steps, nothing published, nobody emailed", () => {
  // Twelve of eighteen pipelines were red in three days, each green on the machine it was
  // written on. The rehearsal is worth something only while it does what the pipeline does.
  const y = read(".github/workflows/rehearsal.yml"), dep = read(".github/workflows/deploy.yml");
  assert.match(y, /^on:\n {2}push:\n {4}branches: \[rehearse\]\n\npermissions:\n {2}contents: read\n\njobs:/m, "only its own branch starts it, and it may only read");
  assert.doesNotMatch(y, /: write|deploy-pages|upload-pages/, "a rehearsal can never publish");
  const step = (src, name) => (src.match(new RegExp("- name: " + name.replace(/[()+/]/g, "\\$&") + "\\n([\\s\\S]*?)(?=\\n\\n {6}- name|\\n\\n {2}\\w|$)")) || ["", ""])[1].replace(/^\s*#.*\n/gm, "");
  const TESTS = "Run tests (unit + browser e2e + mobile WebKit)", GET = "Install browsers (Chromium + WebKit/Safari engine)";
  const mine = step(y, TESTS);
  assert.ok(step(dep, TESTS).includes("npm test"), "fixture: the pipeline's test step was found");
  assert.equal(mine.replace(/^ *(id|if|continue-on-error): .*\n/gm, ""), step(dep, TESTS), "it runs the tests exactly as the pipeline does");
  assert.equal(step(y, GET).trim(), step(dep, GET).trim(), "…in the same browsers");
  assert.deepEqual([...new Set((y + dep).match(/node-version: "\d+"/g))].length, 1, "…on the same Node");
  assert.match(mine, /continue-on-error: true/, "a red test does not fail the run (the verdict line says it)");
  assert.match(y, /where: \["as built", "as live", "in Safari"\]/);
  // …and every world's own suite in the engine his phone has: derived, so a new world's joins by itself
  const saf = step(y, "Run every world's own suite in Safari's engine"), H = read("tests/helpers.js");
  assert.match(saf, /if: matrix\.where == 'in Safari'[\s\S]*JOSH_ENGINE: webkit[\s\S]*grep -l "launchBrowser" tests\/\*\.test\.js/);
  assert.match(mine, /if: matrix\.where != 'in Safari'/, "(once, not twice)");
  assert.match(H, /SAFARI = process\.env\.JOSH_ENGINE === "webkit"[\s\S]*async function launchBrowser\(\) \{\s*if \(SAFARI\) return withNavRetries\(await webkit\.launch\(\)\)/, "and JOSH_ENGINE really is Safari's engine");
  const own = fs.readdirSync(__dirname).filter((f) => /\.test\.js$/.test(f) && f !== "site.test.js" && /newCDPSession\(/.test(read("tests/" + f)));
  assert.deepEqual(own, [], "a finger that only Chromium has: use fingers() from helpers.js");
  assert.match(step(y, "Serve it like the live site"), /if: matrix\.where == 'as live'[\s\S]*tools\/like-live\.js[\s\S]*JOSH_BASE_URL=/, "the live half goes through the stand-in for the live server");
  // …and that stand-in writes the build's name into the files the deploy does
  const { STAMPED } = require("../tools/like-live.js");
  assert.ok(STAMPED.includes("index.html") && STAMPED.includes("sw.js") && STAMPED.length >= 4, `the stamped files come from the deploy (${STAMPED})`);
  // the verdict line, driven on a log: a file that died counts as red
  const line = step(y, "Verdict"), { execFileSync } = require("node:child_process"), dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "verdict-"));
  const say = (log) => {
    fs.writeFileSync(path.join(dir, "test-output.log"), log);
    const sh = line.slice(line.indexOf("run: |") + 6).replace("${{ matrix.where }}", "as built").replace("${{ steps.tests.outcome }}", "OUT").replace("${{ steps.safari.outcome }}", "");
    return execFileSync("bash", ["-c", sh], { cwd: dir, env: { ...process.env, GITHUB_STEP_SUMMARY: path.join(dir, "sum") }, encoding: "utf8" });
  };
  try {
    assert.match(say("ok 1 - a\n# tests 1770\n# pass 1768\n# fail 1\n# cancelled 1\nnot ok 7 - the drum\n"), /not ok 7 - the drum[\s\S]*REHEARSAL as built: 1770 tests, 2 red, npm test ended in OUT/);
    assert.match(say("# tests 5\n# fail 0\n# cancelled 0\n"), /5 tests, 0 red/);
    assert.match(say("Killed\n"), /no tests, \? red/, "a run that never got to its end is not a clean one");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("CI: every job runs on a PINNED Ubuntu, never -latest", () => {
  // Run #527 (2026-11): ubuntu-latest moved to a newer Ubuntu, and every WebKit
  // test failed to launch ("missing libicu*.so.74, libxml2.so.2") — the
  // libraries the installed Playwright's WebKit was built against. Nothing in
  // the repo had changed. An image that moves by itself is a dependency with
  // no version, so every job names one; it moves only with a Playwright bump.
  const dir = path.join(root, ".github", "workflows");
  const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  let jobs = 0;
  for (const f of files) {
    for (const m of read(".github/workflows/" + f).matchAll(/^\s*runs-on:\s*(\S+)/gm)) {
      jobs++;
      assert.ok(!/latest/.test(m[1]), f + " runs on " + m[1] + " — pin a version (ubuntu-24.04), or the image can move under the tests");
    }
  }
  assert.ok(jobs >= 4, "the scan must find the workflow jobs (saw " + jobs + ")");
});

test("CI: the browser-install retry actually RETRIES, and names a hang a hang", () => {
  // The structural test above pins that a retry EXISTS. It cannot pin that it
  // WORKS, and the first cut of this action did not: it captured the attempt's
  // status as `code=$?` immediately after an `if`, and a failed `if` condition
  // with no else leaves the compound statement's own status of 0 — so `code`
  // was always 0, the HUNG branch could never fire, and a real exit 7 was
  // reported as "failed with exit 0". Both bugs are invisible to a regex and
  // were found by RUNNING the thing, which is what this now does for good.
  //
  // It drives the SHIPPED script text, substituting only the two timing
  // constants so a hang case takes seconds instead of 36 minutes — and it
  // asserts those constants are present first, because a substitution that
  // silently matches nothing would leave this testing the wrong thing.
  const os = require("node:os");
  const { spawnSync } = require("node:child_process");

  const act = read(".github/actions/install-browsers/action.yml");
  const body = act.split(/\n *run: \|\n/)[1];
  assert.ok(body, "could not find the action's run: block — this test would otherwise be vacuous");
  const script = body.split("\n").map((l) => l.replace(/^ {8}/, "")).join("\n");
  // DERIVED, not pinned. Pinning `PER_ATTEMPT=1200` here made a pure re-tune
  // of the timeout break a test about RETRY BEHAVIOUR, which teaches the next
  // author to edit the test rather than think about the bound — and the bound
  // has already moved three times. Reading the constants keeps the
  // substitution honest (it still cannot silently no-op) while leaving the
  // value free to move.
  const consts = {};
  for (const k of ["PER_ATTEMPT", "ATTEMPTS", "BACKOFF"]) {
    const m = script.match(new RegExp(`^${k}=(\\d+)$`, "m"));
    assert.ok(m, `expected ${k}=<number> in the shipped script; the substitution below would no-op`);
    consts[k] = Number(m[1]);
  }
  assert.ok(consts.ATTEMPTS >= 2, "one attempt is not a retry");
  const fast = script
    .replace(`PER_ATTEMPT=${consts.PER_ATTEMPT}`, "PER_ATTEMPT=1")
    .replace(`BACKOFF=${consts.BACKOFF}`, "BACKOFF=0");
  assert.notEqual(fast, script,
    "the timing substitution changed nothing — this would test the shipped 25-minute timings and time out");

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "josh-install-"));
  fs.mkdirSync(path.join(dir, "bin"));
  fs.writeFileSync(path.join(dir, "script.sh"), fast);
  const run = (stub) => {
    fs.writeFileSync(path.join(dir, "bin", "npx"), stub, { mode: 0o755 });
    // `bash -e`, because that is how Actions invokes it — and driving the
    // shipped script text with a PLAIN `bash` is exactly why this guardrail was
    // green through two red CI runs. A harness is only as faithful as its
    // invocation, not just its input. (Verified both ways: plain bash gives 3
    // attempts and exit 1; `bash -e` on the pre-fix script gives 0 attempts and
    // the command's own exit code, byte-for-byte the CI signature.)
    // setsid keeps the group-kill case below from walking out and killing
    // `node --test` itself, which it otherwise does.
    const r = spawnSync("setsid", ["--wait", "bash", "-e", path.join(dir, "script.sh")], {
      encoding: "utf8", timeout: 60000,
      env: { ...process.env, PATH: `${path.join(dir, "bin")}:${process.env.PATH}` },
    });
    return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
  };

  // A download that never returns is the case this whole action exists for.
  // It must be BOUNDED (or the retries behind it never happen), must end red,
  // and must SAY it hung — a run that reports "failed with exit 0" sends the
  // next person looking for a broken install instead of a stalled network.
  const hang = run("#!/bin/bash\nexec sleep 999\n");
  assert.equal(hang.code, 1, "a permanent hang must end as a real failure, not a green tick");
  assert.equal((hang.out.match(/HUNG/g) || []).length, consts.ATTEMPTS,
    `every attempt must be killed and reported as a HANG, saw: ${hang.out.trim().split("\n").join(" | ")}`);

  // THE MECHANISM THAT ACTUALLY BIT, which the hang case above cannot see: an
  // attempt whose death signals its own process GROUP. On run #320 that took
  // the retry loop down with it — `exit 137`, zero warnings, no attempt 2 —
  // while this very test was green, because a local shell's process-group
  // topology is not the runner's. So the property is asserted against the
  // mechanism instead: whatever the attempt does to its own group, the loop
  // must still make every attempt and still end red. (Mutation-proven by
  // adding --foreground and dropping setsid, which reproduces #320's exact
  // signature: 0 attempts, exit 137. Note it does NOT go red on dropping
  // setsid alone, because a plain interactive-shell topology already isolates
  // the group — the structural clause above is what pins that half.)
  const grouped = run("#!/bin/bash\nsleep 0.2\nkill -KILL 0\n");
  assert.equal(grouped.code, 1,
    "an attempt that signals its own process group must not take the retry loop with it");
  assert.equal((grouped.out.match(/HUNG|failed with exit/g) || []).length, consts.ATTEMPTS,
    `every attempt must still run, saw: ${grouped.out.trim().split("\n").join(" | ")}`);

  // …and a transient failure must actually be recovered, with the REAL exit
  // code reported for the attempts that failed.
  const counter = path.join(dir, "n");
  const flaky = run(`#!/bin/bash\nn=$(cat ${counter} 2>/dev/null || echo 0); n=$((n+1)); echo $n > ${counter}\n[ "$n" -ge ${consts.ATTEMPTS} ] && exit 0 || exit 7\n`);
  assert.equal(flaky.code, 0, "transient failures then a success must end green — that is what the retry is for");
  assert.match(flaky.out, new RegExp(`installed on attempt ${consts.ATTEMPTS}`), "it must report which attempt succeeded");
  assert.match(flaky.out, /attempt 1 failed with exit 7/,
    `a failed attempt must report its REAL exit code, saw: ${flaky.out.trim().split("\n").join(" | ")}`);
});

test("the guide's side-door entry describes the door we actually ship", () => {
  // The door was reported as unanticipatable twice, and the fix was to warn a
  // WAVE early rather than at the moment it opens. The guide text is the only
  // place that tells a player the notice exists — and player copy cannot go
  // red on its own, so a feature can be improved and its description left
  // describing the broken version. Ties the sentence to the renderer that
  // implements it: if one goes, the other must.
  const logic = read("scripts/td-logic.js");
  const door = logic.match(/name: "Side Door",[\s\S]{0,600}?\}\);/);
  assert.ok(door, "the guide must still carry a Side Door entry");
  assert.match(door[0], /BEFORE it opens/,
    "the side-door entry must say the warning comes a wave EARLY — that is the whole fix");
  assert.match(read("scripts/td-render.js"), /function soonDoors|soonDoors\s*=/,
    "…and the renderer must actually draw that advance warning");
});

test("player copy is written for the PLAYER, not for the next engineer", () => {
  // Found by SCREENSHOTTING the new 🎖️ Challenges dialog rather than testing it:
  // its blurb ended "(on casual at least — that was measured, not hoped)", which
  // is a note to a colleague about how the feature was verified. Nothing could
  // catch it, because every test of that dialog asserted DOM structure.
  //
  // This is deliberately a LAW about vocabulary rather than a fuzzy "is this
  // developer-ish" check, which would be a false-positive machine: the words
  // below are this repo's TEST-SUITE vocabulary and have no meaning to someone
  // playing a tower defense game. Methodology belongs in the commit message and
  // CLAUDE.md, where it survives; the dialog should say what the thing DOES.
  //
  // Note what is NOT banned, on purpose: "seed" is real player-facing vocabulary
  // in the Daily card ("same seed all day"), and a chip's own description may
  // legitimately say "beatable". The list is only terms that describe how the
  // code was PROVEN.
  const BANNED = [
    "measured, not hoped", "guardrail", "mutation-proven", "byte-identical",
    "the oracle", "auto-solver", "the sim ", "regression test", "test suite",
  ];
  // The population was FOUR hand-picked files of the twenty-six the page loads —
  // scoped to where the defect was FOUND (a fort dialog), not to what the law is
  // ABOUT. content.js is this repo's "ALL editable content" file and
  // hl-content.js holds every Chinese string, and BOTH sat outside a law about
  // player-facing copy. It is now every script the page loads PLUS each shipped
  // page's own inline <script>, which no SCRIPTS-derived scan can see (Word Cards
  // is 623 cards of player copy in one inline block). tools/ and tests/ stay out
  // for free — the page does not load them, and they use this vocabulary
  // constantly. Measured 0 hits across all 28 sources first, so this is a
  // tightening of a passing check rather than a newly-blocked build.
  const SOURCES = [
    ...SCRIPTS.map((f) => [f, read(f)]),
    // Each page's inline <script> bodies, spliced back in at their real offsets
    // with everything else blanked out (newlines preserved). Joining the blocks
    // instead would renumber every line, and a failure naming the wrong line
    // sends the next person to the wrong place.
    ...PAGES.map((f) => {
      const src = read(f);
      let out = src.replace(/[^\n]/g, " ");
      for (const m of src.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
        const at = m.index + m[0].indexOf(m[1]);
        out = out.slice(0, at) + m[1] + out.slice(at + m[1].length);
      }
      return [f, out];
    }),
  ];
  // …and it reads the STRING LITERALS, not the lines. The old form asked "does
  // this LINE hold a quote AND a banned word", stripping only a FULL-LINE
  // comment — so a TRAILING comment was a live false-positive vector, and not
  // hypothetically: this vocabulary saturates these very files' comments (81
  // occurrences in full-line comments, and one already sitting in a trailing
  // comment at td-logic.js:2406, a single quote away from firing). Widening 4
  // sources to 28 multiplies that surface, so the scan now reads exactly what it
  // claims to police — text that reaches the screen. A comment is never inside a
  // string literal, so the whole class stops existing rather than being stripped.
  const hits = [];
  let literals = 0;
  for (const [f, src] of SOURCES) {
    for (const lit of stringLiterals(src)) {
      literals += 1;
      for (const b of BANNED) {
        if (lit.text.toLowerCase().includes(b.toLowerCase())) hits.push(`${f}:${lit.line} — "${b}"`);
      }
    }
  }
  // The DEFECT clause first, then the non-vacuity floor — a mutation must fire
  // the claim rather than the guard.
  assert.deepEqual(hits, [],
    "these are test-suite words in a string that reaches the screen — say what the feature DOES:\n  " + hits.join("\n  "));
  // The extractor IS the scan now, so it needs its own floor: a desync or a
  // broken walk makes every clause above vacuous while staying green. 20535
  // today across 28 sources, so this separates working from silent, and does not
  // sit on the value it must separate from.
  assert.ok(literals > 5000, `only ${literals} string literals extracted — the scan failed OPEN`);
});

test("the game stage centres its play on the axis it actually has", () => {
  // `.game__stage` is a GRID, and on a grid `justify-content` is the INLINE
  // axis. The in-game rule declared `justify-content: safe center` under a
  // comment saying it "centres the play vertically" — so the vertical centering
  // it describes was never happening: the grid's auto rows simply stretched to
  // fill the screen, which looks like filling and is not centering.
  //
  // The cost was measured, ink-to-ink (a box-gap metric cannot see it, because
  // the question's own box IS the stretched row): on a 834x1112 tablet, 43 games
  // had 300px or more of visible emptiness between a question and its answers,
  // 75 had 200px or more, worst 466px — against 23 at 200px on a phone. Adding
  // the row-axis property took 300px+ from 43 games to ZERO and 200px+ to zero.
  //
  // `safe` on both, so tall content is never clipped — it falls back to
  // start-alignment and the page scrolls, exactly as the original comment
  // promised.
  const css = require("fs").readFileSync("styles/main.css", "utf8");
  const rule = css.match(/body\.in-game \.game__stage \{[^}]*\}/);
  assert.ok(rule, "the in-game stage rule must exist");
  assert.match(rule[0], /align-content:\s*safe center/,
    "a grid centres its ROWS with align-content; justify-content is the inline axis and cannot do it");
  assert.match(rule[0], /justify-content:\s*safe center/,
    "…and the inline centring stays, so a narrow child is still centred");
});

test("guardrail: remembered AIM goes through the engine, and nested save defaults are covered", () => {
  const raw = read("scripts/td-main.js");
  const tdm = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  // ONE owner, and it must ASK THE ENGINE. Assigning `t.targeting` directly
  // would look identical for every legal mode and would silently apply an
  // ILLEGAL one — a `cheap` remembered from before a 🔻 Weak Spot respec — which
  // setTargeting refuses (`locked`). The browser test proves the refusal; this
  // proves no OTHER site can grow that bypasses it. Comment-stripped, because
  // applyAim's own comment explains the rule using the words it bans — a scan
  // that counts its own documentation is this repo's most-repeated defect.
  const writes = (tdm.match(/\.targeting\s*=/g) || []).length;
  assert.equal(writes, 0,
    `the UI must never assign a tower's targeting directly (${writes} site(s)) — it goes through ` +
    "engine.setTargeting, which is what refuses a mode this run has not unlocked");
  assert.equal((tdm.match(/function applyAim\(/g) || []).length, 1,
    "remembered aim has exactly ONE owner");
  // …and the guide must SAY it. A feature shipped without its description is the
  // side-door staleness class: player copy cannot go red on its own, so the two
  // are tied here — if the behaviour is ever removed, this sentence must go with
  // it, and if the sentence is dropped the behaviour becomes undiscoverable.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.match(ui, /remembered per[\s\S]{0,80}opens already aimed/,
    "the Toybox Guide's aiming section must say that the last choice is remembered per tower line");
  // Same law, one control over: the preview now stays up whenever RUSH is on
  // offer, and a feature improved with its description left behind is the
  // side-door staleness class this guide has already been caught by once.
  assert.match(ui, /stays up whenever RUSH is on offer/,
    "the guide's ⏩ RUSH entry must say the preview is there to read");

  // The persisted-field law reaches INSIDE settings too. The sibling check above
  // derives top-level coercions; a `save.settings.X` default is exactly as
  // load-bearing (a reset that leaves one undefined is the save.ach / save.stars
  // crash class), and the top-level regex cannot see it — `save.settings.aim =`
  // does not match `save.settings =`.
  const fresh = tdm.slice(tdm.indexOf("function freshSave("), tdm.indexOf("function resetProgress("));
  const nested = new Set();
  for (const line of tdm.split("\n")) {
    const m = /^\s*if \(.*\bsave\.settings\.([A-Za-z]+)\b.*\)\s*save\.settings\.\1 =/.exec(line);
    if (m) nested.add(m[1]);
  }
  assert.ok(nested.size >= 3,
    `the loader's settings coercions must be findable (found ${nested.size}: ${[...nested].join(", ")})`);
  for (const field of nested) {
    assert.ok(new RegExp("\\b" + field + ":").test(fresh),
      `save.settings.${field} is coerced at boot, so freshSave() must reset it too`);
  }
});

test("guardrail: throwing a live battle away has exactly ONE confirm owner", () => {
  const tdm = read("scripts/td-main.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  // 🔁 Restart and 🏰 Back to the fort both discard a live board, and they
  // shipped with OPPOSITE policies — one asked, one did it on a single tap from
  // the row directly below ▶ Resume. Two adjacent siblings disagreeing about the
  // same rule is how hurriedMult got two writers and how the wake lock's acquire
  // and release drifted apart, so the confirm gets one owner and a second inline
  // UI.confirm cannot reintroduce a second policy.
  assert.equal((tdm.match(/UI\.confirm\(/g) || []).length, 1,
    "every 'are you sure' about a live battle goes through the one owner");
  assert.equal((tdm.match(/function promptDiscard\(/g) || []).length, 1,
    "…and that owner is defined exactly once");
  assert.ok(!/promptLeave/.test(tdm),
    "the previous owner must be GONE, not left beside the new one as a second path");

  // …and every destructive action in the pause menu routes through it. The list
  // is DERIVED from the handlers themselves — anything that restarts the level
  // or navigates away is destructive — so a third one inherits the rule instead
  // of needing this test edited (the "a scan's own list is part of the scan" law).
  const menu = tdm.slice(tdm.indexOf("function showPauseMenu("), tdm.indexOf("function showPauseMenu(") + 2000);
  const parts = menu.split(/\n\s{6}(?=\w+: )/).slice(1);
  const destructive = parts.filter((h) => /startLevel\(|location\.hash/.test(h));
  assert.ok(destructive.length >= 2,
    `the pause menu's destructive actions must be findable (found ${destructive.length})`);
  for (const h of destructive) {
    const name = (/^(\w+):/.exec(h) || [])[1];
    assert.match(h, /promptDiscard\(/,
      `the pause menu's "${name}" throws a live battle away, so it must ask first`);
  }
});

test("guardrail: \"which lanes, and which is lane 0\" has exactly ONE owner", () => {
  // Three consumers must agree: createEngine positions every enemy along lane 0,
  // laneCoverage measures a pad's `% road` against it, and propCells keeps the
  // scenery clear of it. It was three byte-identical copies of one ternary, and
  // a disagreement is not cosmetic — an enemy rendered on the wrong track is the
  // near-miss TD-7 already records.
  const eng = read("scripts/td-logic.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((eng.match(/function lanesOf\(/g) || []).length, 1, "lanesOf is defined exactly once");
  // Exactly ONE ternary, and it is the owner's own body — the first cut banned
  // it outright and flagged `lanesOf` itself, which is the scan matching the
  // thing it exists to protect.
  const terns = (eng.match(/levelDef\.paths && levelDef\.paths\.length \?/g) || []).length;
  assert.equal(terns, 1, `the lane-selection ternary must exist exactly once (saw ${terns})`);
  const at = eng.indexOf("function lanesOf(");
  const end = eng.indexOf("\n  function ", at + 10);
  assert.ok(at >= 0 && end > at, "the scan must find a real region to slice, not the rest of the file");
  assert.match(eng.slice(at, end), /levelDef\.paths && levelDef\.paths\.length \?/,
    "…and that one lives inside the owner, not at a call site");
  assert.ok((eng.match(/lanesOf\(levelDef\)/g) || []).length >= 3,
    "…and all three consumers read it");
});

test("guardrail: the fort-home blurb reads the roster OWNER, not its own numbers", () => {
  // The browser half proves the numbers are derived and that the rendered note
  // contains what UI.rosterBlurb() builds — but the note lives in the screen
  // SHELL, which is constructed once, so `includes(rosterBlurb())` is equally
  // true of a literal that happens to match today's roster. That is the half a
  // browser cannot distinguish, so it is pinned here.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((ui.match(/UI\.rosterBlurb = function/g) || []).length, 1, "the blurb has exactly one owner");
  const note = ui.slice(ui.indexOf('<p class="td-note">'), ui.indexOf("👑 marks a boss finale"));
  assert.ok(note.length > 40 && note.length < 1200, "the scan must find a real region to slice, not the rest of the file");
  assert.match(note, /UI\.rosterBlurb\(\)/, "the note must ASK the owner rather than restate its numbers");
  // …and no count in that region may be a literal. Every number the blurb states
  // is derived from the data; a digit here is a number that will go stale, which
  // is precisely what the prose list it replaced did.
  // A STANDALONE number only: `tier-4 branches` is a tier's NAME, not a count,
  // and a digit bound into a word by a hyphen is never the thing that goes
  // stale. That distinction is the claim, not a fence around a residual.
  const digits = note.match(/(?<![\w-])\d+(?![\w-])/g) || [];
  assert.deepEqual(digits, [],
    `the blurb region must contain no literal counts — saw ${JSON.stringify(digits)}`);
  // …and every count it does state comes from the data or the owner.
  assert.ok((note.match(/global\.TDData/g) || []).length >= 4,
    "the levels, worlds, bosses and tower lines are all read from the data");
});

test("guardrail: a badge's description states the bar its award site enforces", () => {
  // 🌪️ Dyson Denied said only "Beat the Vacuum King" while the award site also
  // required `soldiersLost <= 3` — so a player who beat L8 and lost a fourth
  // army guy got nothing, having been told the requirement was just to win.
  // That is the 🛡️ No Leaks defect ("Win a level with all 20 lives" against a
  // `!leaked` check) with a different badge on it, and it survived because the
  // badge guardrails only ever asked whether a call site EXISTS.
  const DATA = require("../scripts/td-data.js");
  const main = read("scripts/td-main.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const dyson = DATA.ACHIEVEMENTS.find((a) => a.id === "dysondenied");
  assert.ok(dyson, "the badge is declared");
  assert.equal(typeof dyson.soldiers, "number",
    "the soldier bar belongs in the DATA beside the words that promise it, not as a literal at the award site");
  assert.ok(dyson.desc.includes(String(dyson.soldiers)),
    `the description must state the bar it enforces — "${dyson.desc}" never mentions ${dyson.soldiers}`);
  // …and the award site must READ it rather than restating it.
  assert.match(main, /cur\.soldiersLost <= achSoldierCap\(\)/,
    "the award site asks the one owner for the bar");
  assert.equal((main.match(/function achSoldierCap\(/g) || []).length, 1, "…which is defined exactly once");
  assert.ok(!/soldiersLost <= \d/.test(main),
    "no literal soldier bar may survive at the award site — that is how the words and the check drift apart");

  // The general half: no badge may describe itself with a number the code does
  // not own. Derived over every badge that declares a threshold field, so a
  // second gated badge inherits the rule.
  for (const a of DATA.ACHIEVEMENTS) {
    for (const [k, v] of Object.entries(a)) {
      if (typeof v !== "number") continue;
      assert.ok(a.desc.includes(String(v)),
        `badge "${a.id}" declares ${k}=${v} and its description never says so — a bar the player cannot read is a bar they cannot aim at`);
    }
  }
});

test("guardrail: a difficulty's player-facing NAME has exactly one owner", () => {
  const DATA = require("../scripts/td-data.js");
  const ids = Object.keys(DATA.DIFFICULTIES);
  assert.ok(ids.length >= 3, `the difficulties must be findable (found ${ids.length})`);
  // Every tier declares its own name, or a surface that reads it renders the raw
  // id — the dead-default class this repo has crashed on twice.
  for (const id of ids) {
    assert.ok(typeof DATA.DIFFICULTIES[id].label === "string" && DATA.DIFFICULTIES[id].label.length > 2,
      `difficulty "${id}" must declare a player-facing label`);
  }
  // …and that name lives in ONE place. It used to be a literal [id, name] list
  // inside the level grid, so the pause menu and the resume banner — which now
  // say which ladder a run is on — would have needed a second copy of the same
  // strings, which is how two owners of one string always start. The needles are
  // taken FROM the data, so a fourth tier is covered without editing this.
  // COMMENT-STRIPPED, like the sibling clause five lines below already was —
  // the two halves of this test disagreed, and the raw half matched its own
  // documentation the first time a code comment described the defect it exists
  // to prevent (a comment explaining that the chips used to concatenate to
  // "⚔️ Normal24/40" turned this red). Seventh recorded instance of "a scan must
  // not count its own documentation"; the law is about CODE having one owner,
  // and prose naming a label is documentation, not a second owner.
  const strip = (f) => read(f)
    .replace(/\/\*[\s\S]*?\*\//g, "")     // block comments
    .replace(/<!--[\s\S]*?-->/g, "")      // …and HTML ones, for index.html
    .replace(/^\s*\/\/.*$/gm, "");       // line comments, anchored so a URL survives
  // Every fort source EXCEPT td-data.js (the owner that declares the labels),
  // plus the markup. This was the FOURTH ban of this shape and the one I left
  // behind when the other three moved to TD_SOURCES an hour earlier — it omitted
  // td-logic.js, which is fix-it-where-you-found-it committed inside the fix for
  // fix-it-where-you-found-it. Measured clean there first.
  const files = [...TD_SOURCES.filter((f) => f !== "scripts/td-data.js"), "index.html"];
  for (const id of ids) {
    const label = DATA.DIFFICULTIES[id].label;
    for (const f of files) {
      assert.ok(!strip(f).includes(label),
        `"${label}" is the difficulty's own declared name — ${f} must read it from the data, not restate it`);
    }
  }
  // One reader, so the fallback for a label-less tier cannot drift either.
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((ui.match(/UI\.difficultyLabel = function/g) || []).length, 1,
    "one accessor owns the difficulty name");
  assert.ok(!/DIFFICULTIES\s*\|\|\s*\{\}\)\[[^\]]+\]\.label/.test(ui.replace(/UI\.difficultyLabel[\s\S]{0,300}/, "")),
    "nothing else reads a difficulty's label directly");
});

test("guardrail: 'how much of this wave is left' has ONE definition", () => {
  // The readout on the RUSH button and the rule that ENDS a wave are the same
  // quantity — bodies walking plus bodies still queued — so they share an owner.
  // Two copies is how a HUD comes to say "0 left" while the wave grinds on, and
  // it is the same class as `hurriedMult`'s two writers.
  const eng = read("scripts/td-logic.js")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((eng.match(/function bodiesLeft\(/g) || []).length, 1,
    "the wave's remaining-body count must have exactly one definition");
  assert.ok(/function finishIfWaveDone\(\)\s*\{\s*if \(bodiesLeft\(\)\)/.test(eng),
    "the wave-end rule must READ that owner, not re-derive the queue-and-alive test");
  assert.ok(/bodiesLeft: \(\) => bodiesLeft\(\)/.test(eng),
    "…and the engine must expose it, or the UI has to invent its own count");

  // The spawn queue is module-local ON PURPOSE (a mid-wave position is never
  // checkpointed), so nothing outside the engine can see the part of a wave that
  // has not spawned yet — which is most of it for the first seconds.
  assert.ok(!/state\.spawnQueue/.test(eng),
    "the spawn queue must stay off `state` — it is not checkpointed, and hashState would move");

  // The UI asks the engine rather than counting what it can see: `state.enemies`
  // alone understates every fresh wave, and this is the third instance of the
  // ask-the-engine law after the sell refund and the per-wave charge.
  const ui = read("scripts/td-ui.js")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(/bodiesLeft\(\)/.test(ui), "the wave readout must come from the engine");
  assert.ok(!/enemies\.filter\([^)]*alive[^)]*\)\.length/.test(ui),
    "the UI must not count live bodies itself — that silently drops everything still queued");
});

test("guardrail: every ARMED field control explains a refusal", () => {
  // The fort has controls you ARM and then aim by tapping the field: a power
  // (🧨 / 🍯 / ⚡ / 📌) and a camp's 🚩 rally flag. An aimed tap can miss — out of
  // range, no target, nothing to rally — and a refusal that says nothing is the
  // "dead control" defect this project fixed for abilities and then left in
  // place on rally for several releases, twenty lines away in the same handler.
  //   The region is NAMED because "which code arms a field tap" is not something
  // a text scan can derive honestly, but the property inside it is a COUNT
  // derived from the arm variables themselves — so a THIRD armed control is
  // caught without editing this test.
  const tdm = read("scripts/td-main.js")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const at = tdm.indexOf("function fieldTap(");
  assert.ok(at > 0, "the fieldTap region must be findable, or this scan is vacuous");
  // fieldTap is the LAST function at its indent, so a `\n  function ` bound
  // returns -1 and slice(at, -1) hands back the rest of the FILE — which is how
  // this scan first passed both its mutations: the rally branch borrowed a deny
  // cue from code hundreds of lines away. Bound on the closing brace instead,
  // and assert the region is a region.
  const close = tdm.slice(at).search(/\n {2}\}\n/);
  assert.ok(close > 0, "the fieldTap region must have a findable end");
  const body = tdm.slice(at, at + close);
  assert.ok(body.length < tdm.length / 2,
    `the fieldTap region must be a REGION, not most of the file (${body.length} chars)`);

  const arms = [...new Set([...body.matchAll(/cur\.(\w*ArmId)\b/g)].map((m) => m[1]))];
  assert.ok(arms.length >= 2,
    `fieldTap must arm at least the power and the rally (found ${arms.join(", ") || "none"})`);

  // PER BRANCH, not a total. A global count is satisfied by a NEIGHBOUR — the
  // lever's own deny cue lives in this same handler, so "at least one deny per
  // armed control" stayed green with rally's refusal stripped bare. Each branch
  // is bounded by the next one so it cannot borrow a sibling's cue either.
  const starts = arms
    .map((a) => ({ a, i: body.indexOf("if (cur." + a) }))
    .filter((x) => x.i >= 0)
    .sort((x, y) => x.i - y.i);
  assert.equal(starts.length, arms.length,
    `every armed control must open a branch of its own (found ${starts.length} of ${arms.length})`);
  starts.forEach((x, k) => {
    // Each branch ends at its OWN closing brace, never at the next branch or the
    // end of the region: the last one would otherwise swallow the lever's cue,
    // which is exactly the borrowing this test exists to prevent.
    const rel = body.slice(x.i).search(/\n {4}\}\n/);
    let end = rel > 0 ? x.i + rel + 6 : body.length;
    if (k + 1 < starts.length) end = Math.min(end, starts[k + 1].i);
    const chunk = body.slice(x.i, end);
    assert.ok(chunk.length < 4000,
      `${x.a}: its branch did not close, so this clause would borrow a sibling's cue`);
    assert.match(chunk, /sfx\("deny"\)/,
      `${x.a}: an armed control that refuses a tap must make a refusal SOUND`);
    // A NON-EMPTY hint: every one of these branches calls `UI.abilityHint("")`
    // on its success path to clear a stale message, so merely finding the call
    // proves nothing about the refusal — which is how this clause first survived
    // its own mutation. What the refusal SAYS is pinned behaviourally next door;
    // this half only guarantees the branch says something at all.
    assert.match(chunk, /UI\.abilityHint\(\s*(?!""\s*\))/,
      `${x.a}: …and must SAY WHY on the shared hint line, or the tap silently evaporates`);
  });
});

test("guardrail: a live navigation retries a socket reset, and NOTHING else", async () => {
  // verify-live is the only job that talks to a network nobody here controls, and
  // a CDN resets sockets: run #365 died on "Peer failed to perform TLS handshake"
  // in the two heaviest live tests, while `test` and `deploy` had both passed —
  // so the site was live and correct and the red said otherwise. A red
  // verify-live has to keep meaning "the deploy is broken".
  //   The danger of a retry is that it becomes a bug filter, so the interesting
  // clauses here are the ones about what must NOT be retried.
  const H = require("./helpers.js");
  const made = [];
  // The fixture carries its OWN hard cap. Without it an unbounded retry does not
  // fail this test, it HANGS — and a hang is not a proof, it is a stuck gate. The
  // cap turns a runaway into a distinctive rejection a clause can name.
  const RUNAWAY = 8;
  const fakePage = (fails, msg) => {
    let n = 0;
    return {
      goto: async () => {
        if (++n > RUNAWAY) throw new Error("RUNAWAY: retried past any sane bound");
        if (n <= fails) throw new Error(msg);
        return { ok: true, tries: n };
      },
      tries: () => n,
    };
  };
  const fakeBrowser = (page) => ({
    newPage: async () => { made.push("direct"); return page; },
    newContext: async () => ({ newPage: async () => { made.push("context"); return page; } }),
  });
  const RESET = "page.goto: Peer failed to perform TLS handshake: Error sending data: Connection reset by peer";

  // 1. a transient reset is retried and the run carries on
  let pg = fakePage(2, RESET);
  let b = H.withNavRetries(fakeBrowser(pg));
  let p = await b.newPage();
  const warn = console.warn; const said = []; console.warn = (m) => said.push(String(m));
  try {
    const res = await p.goto("https://example.test/");
    assert.ok(res && res.ok, "a socket reset that clears must not fail the run");
    assert.equal(pg.tries(), 3, "…and it must be the SAME navigation retried, not a new one");
  } finally { console.warn = warn; }
  assert.ok(said.length >= 2 && /retrying/.test(said[0]),
    "every retry must be announced — a silent retry hides a degrading network");

  // 2. bounded: a reset that never clears still fails, with the real error
  pg = fakePage(99, RESET);
  b = H.withNavRetries(fakeBrowser(pg));
  p = await b.newPage();
  console.warn = () => {};
  try {
    await assert.rejects(() => p.goto("https://example.test/"), /Connection reset/,
      "a site that is genuinely unreachable must still go red, saying why");
  } finally { console.warn = warn; }
  assert.ok(pg.tries() <= RUNAWAY,
    "an unbounded retry is a HANG, not a guard — this must stop on its own");
  assert.equal(pg.tries(), H.NAV_ATTEMPTS,
    `it must stop at exactly ${H.NAV_ATTEMPTS} attempts`);

  // 3. THE CLAUSE THAT MATTERS: a real failure is not retried at all. Masking a
  //    404, a timeout or a page error would turn this from a flake filter into a
  //    bug filter, which is far worse than the flake.
  for (const real of ["Timeout 30000ms exceeded", "net::ERR_ABORTED", "expected 3 to equal 4"]) {
    const rp = fakePage(99, real);
    const rb = H.withNavRetries(fakeBrowser(rp));
    const page = await rb.newPage();
    await assert.rejects(() => page.goto("https://example.test/"), new RegExp(real.split(" ")[0]));
    assert.equal(rp.tries(), 1, `"${real}" is a REAL failure and must fail on the first attempt`);
  }

  // 4. both ways a page is built inherit it — there are six such places across
  //    the suite, so wrapping the call sites would be a list someone forgets.
  const ctxPage = fakePage(1, RESET);
  const cb = H.withNavRetries(fakeBrowser(ctxPage));
  const viaCtx = await (await cb.newContext()).newPage();
  console.warn = () => {};
  try { await viaCtx.goto("https://example.test/"); } finally { console.warn = warn; }
  assert.equal(ctxPage.tries(), 2, "a page made through newContext() must retry too");
  assert.deepEqual(made.slice(-1), ["context"], "fixture: that page really came the context route");
});

test("a page that loads WITHOUT one of its scripts is retried, then named", async () => {
  // The sibling failure to a navigation that never connects, and the one that
  // actually cost a live run: `goto` resolves on `load`, so a `<script defer>`
  // whose fetch failed leaves the page booted and that file's globals simply
  // absent. Nothing throws, nothing is logged, and the suite reports the
  // DOWNSTREAM symptoms — five assertions saying 华丽 had 20 games instead of
  // 40, none of which named a script. Reproduced exactly by blocking
  // `games-hl-a.js`: her count drops to 20.
  //
  // Here the POLICY is driven with a fake page (does it retry, does it stop,
  // does it name the file); the DETECTION — that a script which never arrived
  // is actually noticed in a real DOM — is proven in e2e.test.js, because a
  // fake page cannot tell you whether the Resource Timing read works.
  // `H` is scoped to the test that declares it — the alias trap this file
  // already records for `const L = global.TDLogic` inside the guide function.
  const H = require("./helpers.js");
  // RUNAWAY is not decoration. This fake page's `goto` always SUCCEEDS, so if
  // the bound were ever removed the loop would spin for ever and this test
  // would HANG rather than fail — and a hang reads as broken infrastructure,
  // which is worse than a red. It turns that into a named failure.
  const RUNAWAY = 20;
  let n = 0;
  const fakePage = (badFor, missing) => ({
    goto: async () => {
      if (++n > RUNAWAY) throw new Error("RUNAWAY: retried past any sane bound");
      return { ok: true };
    },
    evaluate: async () => (n <= badFor ? missing : []),
  });
  const fakeBrowser = (page) => ({ newPage: async () => page, newContext: async () => ({ newPage: async () => page }) });
  const warn = console.warn; const said = [];

  // 1. A transient miss recovers, silently for the run and loudly in the log.
  n = 0;
  let p1 = await H.withNavRetries(fakeBrowser(fakePage(1, ["/scripts/games-hl-a.js"]))).newPage();
  console.warn = (m) => said.push(String(m));
  try {
    const res = await p1.goto("https://example.test/");
    assert.ok(res && res.ok, "a script that arrives on the retry must not fail the run");
  } finally { console.warn = warn; }
  assert.equal(n, 2, "…and it must be the SAME navigation retried");
  assert.ok(said.some((m) => /games-hl-a\.js/.test(m)),
    `the retry must NAME the file, or the log says nothing the five downstream assertions did not (${said.join(" | ")})`);

  // 2. Bounded, and the failure names the script rather than a symptom.
  n = 0;
  const p2 = await H.withNavRetries(fakeBrowser(fakePage(99, ["/scripts/games-hl-a.js"]))).newPage();
  console.warn = () => {};
  try {
    await assert.rejects(() => p2.goto("https://example.test/"), /did not run: \/scripts\/games-hl-a\.js/,
      "a script genuinely missing from the build must go red, saying WHICH");
  } finally { console.warn = warn; }
  // This pins an OUTCOME that TWO guards deliver — the loop's own cap and the
  // `break` — so removing either alone changes nothing and only removing BOTH
  // turns it red, which is what the RUNAWAY fixture converts from a hang into
  // this named failure. Measured, not implied.
  assert.ok(n <= RUNAWAY, "an unbounded retry is a HANG, not a guard — this must stop on its own");
  assert.equal(n, H.NAV_ATTEMPTS, `it must stop at exactly ${H.NAV_ATTEMPTS} attempts, not hang`);

  // 3. The control, and the reason this is not a false-positive machine: a page
  //    whose scripts all ran is not retried even once.
  n = 0;
  const p3 = await H.withNavRetries(fakeBrowser(fakePage(99, []))).newPage();
  const ok = await p3.goto("https://example.test/");
  assert.ok(ok && ok.ok, "a healthy page must pass straight through");
  assert.equal(n, 1, "a healthy page must not be navigated twice");

  // 4. A page with no `evaluate` at all (a closed context, or the fake pages the
  //    navigation-retry test uses) must be treated as "nothing to report" rather
  //    than as a missing script — otherwise this guard would fail every one of
  //    those, which is a false positive on the harness itself.
  n = 0;
  const p4 = await H.withNavRetries(fakeBrowser({ goto: async () => { n++; return { ok: true }; } })).newPage();
  const bare = await p4.goto("https://example.test/");
  assert.ok(bare && bare.ok, "a page that cannot be asked must not be failed");
  assert.equal(n, 1, "…and must not be retried");

  // 5. A RELOAD is guarded the same way. Run #617 lost 88 tests to ONE reload
  //    whose script never arrived: the guard wrapped goto only, so the page
  //    stayed half-built for every later test on it.
  let r = 0;
  const rp = { goto: async () => ({ ok: true }), reload: async () => { if (++r > RUNAWAY) throw new Error("RUNAWAY: retried past any sane bound"); return { ok: true }; },
    evaluate: async () => (r === 1 ? ["/scripts/board-main.js"] : []) };
  const p5 = await H.withNavRetries(fakeBrowser(rp)).newPage();
  console.warn = () => {};
  try { await p5.reload(); } finally { console.warn = warn; }
  assert.equal(r, 2, "a reload that boots without a script must be retried, not left half-built for every test after it");
  r = 0;
  const rp2 = { goto: async () => ({ ok: true }), reload: async () => { if (++r > RUNAWAY) throw new Error("RUNAWAY: retried past any sane bound"); return { ok: true }; },
    evaluate: async () => ["/scripts/board-main.js"] };
  const p6 = await H.withNavRetries(fakeBrowser(rp2)).newPage();
  console.warn = () => {};
  try {
    await assert.rejects(() => p6.reload(), /did not run: \/scripts\/board-main\.js/, "a reload whose script never arrives must say WHICH");
  } finally { console.warn = warn; }
  assert.equal(r, H.NAV_ATTEMPTS, "…after exactly the bounded number of tries");
});

test("a server that says 'too many requests' is waited out, longer each time; it is still red, and says so, if it never stops", async () => {
  // Run #648: 18 live tests in a row met a page with no scripts, because GitHub had stopped
  // answering the machine for a few minutes. Three quick tries are one try.
  const H = require("./helpers.js"), was = H.busy.waits, warn = console.warn, said = [], real = global.setTimeout, slept = [];
  let n = 0;
  const pageThat = (bad, status) => ({ goto: async () => { if (++n > 20) throw new Error("RUNAWAY"); return { status: () => (n <= bad ? status : 200) }; }, evaluate: async () => [] });
  const open = async (p) => H.withNavRetries({ newPage: async () => p, newContext: async () => ({ newPage: async () => p }) }).newPage();
  assert.ok(was.length >= 4 && was.every((w, i) => !i || w > was[i - 1]) && was.reduce((a, b) => a + b) >= 120, "the waits grow, and add up to minutes: " + was);
  console.warn = (m) => said.push(String(m));
  global.setTimeout = (fn, ms) => { slept.push(ms); return real(fn, 0); };
  try {
    await (await open(pageThat(2, 429))).goto("https://example.test/");
    assert.equal(n, 3, "asked again until it answers");
    assert.deepEqual(slept, was.slice(0, 2).map((w) => w * 1000), "after a longer wait each time");
    assert.match(said[0], /the page itself \(answered 429\).*waiting/, "and the log says why it is waiting");
    n = 0; slept.length = 0;
    await assert.rejects(async () => (await open(pageThat(99, 503))).goto("https://example.test/"), /the page itself \(answered 503\)/, "a site that is really down is red");
    assert.equal(n, was.length + 1, "after every wait, once more, and then no more");
    n = 0;
    const lost = await (await open(pageThat(99, 404))).goto("https://example.test/");
    assert.equal(lost.status() + "/" + n, "404/1", "a page that is not there is nobody's traffic jam: no waiting for a 404");
  } finally { console.warn = warn; global.setTimeout = real; }
});

test("on the live site a test window has no service worker unless its test asks for one", async () => {
  // Each new window is a new phone, and a new phone's worker sends for all 25MB of the
  // app's pictures: hundreds of windows a run, against a server that is not ours.
  const H = require("./helpers.js"), was = process.env.JOSH_BASE_URL, got = [];
  const page = { goto: async () => ({ ok: true }) };
  const b = H.withNavRetries({ newPage: async (o) => { got.push(o); return page; }, newContext: async (o) => { got.push(o); return { newPage: async () => page }; } });
  try {
    process.env.JOSH_BASE_URL = "https://example.test/";
    await b.newContext(); await b.newContext({ isMobile: true }); await b.newPage(); await b.newContext({ serviceWorkers: "allow" });
    delete process.env.JOSH_BASE_URL;
    await b.newContext({ isMobile: true });
  } finally { if (was === undefined) delete process.env.JOSH_BASE_URL; else process.env.JOSH_BASE_URL = was; }
  assert.deepEqual(got, [{ serviceWorkers: "block" }, { isMobile: true, serviceWorkers: "block" }, { serviceWorkers: "block" }, { serviceWorkers: "allow" }, { isMobile: true }],
    "blocked by default on the live site, allowed where a test asks, and untouched everywhere else (the local run plays with the worker on)");
  // …and in the tests' Safari, which trips over a page its worker answers for
  const saf = []; await H.withNavRetries({ browserType: () => ({ name: () => "webkit" }), newPage: async () => page, newContext: async (o) => { saf.push(o); return { newPage: async () => page }; } }).newContext({ isMobile: true });
  assert.deepEqual(saf, [{ isMobile: true, serviceWorkers: "block" }]);
  const off = fs.readFileSync(path.join(__dirname, "offline.test.js"), "utf8");
  assert.match(off, /serviceWorkers: "allow"/, "one test must still let the live site's own worker run");
});

test("guardrail: a page that DIES ends its test file at once, and says which page", { skip: require("./helpers.js").SAFARI && "only Chromium has a page that crashes on purpose" }, async () => {
  // Run #641: Safari's page process was killed, no call ever came back, and the
  // suite stood still until somebody stopped it. (A real browser and a real crash.)
  const H = require("./helpers.js"), real = H.crash.end, said = [];
  const b = await H.launchBrowser();
  let heard; const crashed = new Promise((ok) => { heard = ok; });
  H.crash.end = (why) => { said.push(why); heard(); };
  try {
    const c = await b.newContext(), p = await c.newPage();
    await p.goto("about:blank");
    p.goto("chrome://crash").catch(() => {});
    await Promise.race([crashed, new Promise((ok) => setTimeout(ok, 10000))]);
  } finally { H.crash.end = real; await b.close(); }
  assert.equal(said.length, 1, "the file must end the moment its page dies: " + JSON.stringify(said));
  assert.match(said[0], /^THE PAGE DIED \(.+\) at \S+/);
  assert.match(String(real), /process\.exit\(1\)/, "…as a failure");
});

test("guardrail: a badge announcement has ONE owner", () => {
  // Badges are announced by `announce()`, which routes by the run's PHASE — into
  // the outcome box when one is on screen, as a toast otherwise — because a toast
  // paints UNDER an overlay scrim and nearly every badge is earned at a win.
  //   `UI.toast` was a leftover one-line wrapper formatting the same string and
  // going straight to `UI.notice`, so it BYPASSED that routing. Nothing called
  // it, which is worse rather than better: it is the name a future author would
  // reach for, and reaching for it silently reinstates the defect of announcing
  // a badge behind the screen it was earned on.
  const files = TD_SOURCES;   // a ban belongs in every file the string could appear in
  const owners = [];
  for (const f of files) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const _ of src.matchAll(/Badge earned!/g)) owners.push(f);
  }
  assert.equal(owners.length, 1,
    `the "Badge earned!" line must have exactly one owner (found in ${owners.join(", ") || "nowhere"})`);
  const ui = read("scripts/td-ui.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/UI\.toast\s*=/.test(ui),
    "UI.toast bypassed the phase routing and is gone — announce() is the only way to announce a badge");
});

test("guardrail: every event the engine emits reaches a consumer", () => {
  // The engine's event stream is the seam between a deterministic simulation and
  // everything the player can hear or see, and a type nobody listens to is a
  // moment that silently does not exist. Diffing the emit list against BOTH
  // dispatchers is what found the two that had none: `buycharge` (450 gold spent
  // with no cue at all, while every other purchase in the fort rings) and
  // `endless-wave` (the one number that mode is about, revealed only after the
  // run). DERIVED from the engine, so a new event type is covered here the day
  // it is written rather than the day someone remembers to edit this list.
  const eng = read("scripts/td-logic.js");
  const types = [...new Set(
    [...eng.matchAll(/emit\(\{\s*type:\s*"([a-z-]+)"/g)].map((m) => m[1]))].sort();
  assert.ok(types.length >= 20,
    `the emit scan must find the event types (saw ${types.length}) — a broken regex ` +
    "makes this whole check vacuous, and a derivation fails OPEN");

  // A consumer is a DISPATCH branch keyed on the type. It has to be that narrow:
  // a whole-file substring match is satisfied by a coincidence, and this one was
  // — deleting the `buycharge` branch left the check green because the string
  // still appeared in the sfx table as a CUE NAME. That is the same trap as the
  // precache scan matching a path inside a comment.
  //   Some types are legitimately owned by a surface that reads engine STATE, or
  // fires at the interaction instead, so each is named WITH its reason rather
  // than silently tolerated. (A consumer written as a `switch` rather than an
  // `e.type ===` chain would need to join this list too — with a reason.)
  const OWNED_ELSEWHERE = {
    won: "the victory screen is driven by phaseWatch reading state.phase",
    lost: "the defeat screen is driven by phaseWatch reading state.phase",
    lever: "the cue fires at the TAP site, synchronously — immediate feedback for a " +
      "press beats a round trip through the event queue; the route itself is drawn from state",
  };
  const consumers = read("scripts/td-main.js") + read("scripts/td-render.js");
  const orphans = types.filter((t) =>
    !OWNED_ELSEWHERE[t] && !new RegExp('e\\.type === "' + t + '"').test(consumers));
  assert.deepEqual(orphans, [],
    `these event types reach no sound and no fx, so the moments they mark are invisible: ${orphans.join(", ")}`);

  // …and the reverse: a reason that no longer applies is a stale exemption.
  for (const t of Object.keys(OWNED_ELSEWHERE)) {
    assert.ok(types.includes(t), `"${t}" is exempted here but the engine no longer emits it`);
  }
});

test("guardrail: 'beaten on this ladder' has ONE definition", () => {
  // The count under each difficulty chip and the grid's own unlock rule are the
  // same question asked twice — how many levels have you beaten on THIS ladder —
  // and a chip advertising a number the grid then contradicts is worse than no
  // number at all. Comment-stripped for the seventh recorded time, because the
  // comment beside the predicate necessarily writes its own name.
  const ui = read("scripts/td-ui.js")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((ui.match(/const beatenOn = /g) || []).length, 1,
    "'beaten on a ladder' must have exactly one definition");
  assert.ok((ui.match(/beatenOn\(/g) || []).length >= 2,
    "…and at least two consumers, or the extraction bought nothing");

  // POSITIVE form — assert what the unlock rule must BE, rather than enumerating
  // what everything else must not do, which is the false-positive machine this
  // project keeps refusing to ship.
  const at = ui.indexOf("UI.renderLevelGrid = function");
  assert.ok(at > 0, "the level grid must be findable, or this scan is vacuous");
  const body = ui.slice(at, ui.indexOf("\n  UI.", at + 40));
  assert.ok(/const unlocked = [^;]*beatenOn\(/.test(body),
    "the grid's unlock rule must read the shared predicate, not re-derive a star threshold");
  assert.ok(/UI\.ladderBeaten\(/.test(body),
    "…and the chip's count must read the shared owner too");
});

test("guardrail: every 'continue this run' start goes through the one rules owner", () => {
  const tdm = read("scripts/td-main.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.equal((tdm.match(/function continueOpts\(/g) || []).length, 1,
    "the run's carried rules have exactly ONE owner");

  // Retry, retry-with-a-new-shuffle, restart and ▶ Next all CONTINUE a run, and
  // `startLevel` resolves `opts.difficulty || save.difficulty` — so a start that
  // forgets to say which run it is continuing silently inherits whatever the
  // fort home is set to now. That shipped: losing a heroic run and tapping Retry
  // handed back a casual one.
  //   The two regions ARE named, because "which code can see a live run" is not
  // something a text scan can derive honestly — but the property inside them is
  // a COUNT, so a fifth outcome button is caught without editing this test, and
  // each region is asserted to exist so a rename cannot make it vacuous. Note
  // `startDaily` is deliberately not counted: a daily's rules come from the
  // calendar, so re-deriving them is correct.
  for (const fn of ["phaseWatch", "showPauseMenu"]) {
    const at = tdm.indexOf("function " + fn + "(");
    assert.ok(at > 0, `the ${fn} region must be findable`);
    const end = tdm.indexOf("\n  function ", at + 10);
    const body = tdm.slice(at, end > 0 ? end : undefined);
    const starts = (body.match(/start(?:Level|Endless)\(/g) || []).length;
    const carried = (body.match(/continueOpts\(/g) || []).length;
    assert.ok(starts > 0, `${fn} must actually start levels, or this clause is vacuous (${starts})`);
    assert.equal(carried, starts,
      `${fn} starts ${starts} run(s) but carries the run's rules ${carried} time(s) — a continue that ` +
      "forgets inherits the fort home's difficulty and chips instead of the ones you were playing");
  }
});


test("guardrail: a pasted backup has ONE validator, shared by the preview and the write", () => {
  // 📥 Restore now PREVIEWS what is arriving so the confirm can name both sides.
  // That gives the same question two askers, and if they ever disagree the
  // dialog promises a restore the write refuses (or worse, confirms a blob the
  // write then half-applies). One predicate, two callers.
  const main = fs.readFileSync(path.join(root, "scripts/td-main.js"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const defs = (main.match(/function readSave\s*\(/g) || []).length;
  assert.equal(defs, 1, `readSave must be defined exactly once (saw ${defs})`);
  const calls = (main.match(/readSave\(/g) || []).length - defs;
  assert.equal(calls, 2, `exactly the preview and the write may read a pasted save (saw ${calls} call sites)`);
  // …and NEITHER may re-derive the check itself. `incoming.v !== 1` is the
  // shape test; it belongs to the validator alone.
  const owner = main.slice(main.indexOf("function readSave("));
  const ownerEnd = owner.indexOf("\n  }");
  const body = owner.slice(0, ownerEnd);
  const outside = main.replace(body, "");
  assert.ok(!/\.v !== 1/.test(outside),
    "the shape check must live in readSave alone — a second copy is how a preview and a write come apart");
  // Both consumers must exist, or the count above could be satisfied by one
  // function calling it twice.
  for (const hook of ["previewSave:", "importSave:"]) {
    assert.ok(main.indexOf(hook) >= 0, `td-main must still expose ${hook}`);
  }
});

test("guardrail: every defeat screen is handed the same three panels", () => {
  // showDefeat's head ternary rendered the post-mortem, the run summary AND the
  // earned-badge line only on the campaign side, and both non-campaign call
  // sites passed `null, null`. So endless and daily — modes that end ONLY in
  // defeat, i.e. this is the one outcome screen they have — showed a score and
  // nothing else, with no next level and no same-seed retry to learn from.
  //
  // The earned line made it a defect rather than a gap: announce() DEFERS while
  // the phase is won/lost, drainEarned() hands the list to showDefeat, and the
  // endless arm dropped it — so 🏃 Marathoner, the ONE badge whose only award
  // path is an endless run, was earned in silence. Quitting at wave 20+ DID
  // announce it (leavingPlay awards while the phase is not an outcome, so
  // announce toasts), which is the two-paths-disagree tell.
  //
  // The endless path is driven end to end in td.test.js. This is the half that
  // is not cheap to drive — a DAILY needs a pinned calendar AND a 20-wave board
  // — and it is the standing pairing: a scan proves the call site passes them,
  // the browser test proves the call does something.
  const m = read("scripts/td-main.js");
  const calls = (m.match(/UI\.showDefeat\(/g) || []).length;
  assert.ok(calls >= 3, `every run mode ends somewhere (found ${calls} showDefeat call sites)`);
  const panelled = (m.match(/postMortem\(\), runSummary\(/g) || []).length;
  assert.equal(panelled, calls,
    `every showDefeat call hands over the post-mortem AND the run summary (only ${panelled} of ${calls} do)`);
  // A `, null, null, drainEarned())` clause was written here and DELETED: it is
  // strictly dominated, because any call site shaped that way also drops the
  // panelled count above, so it can never fail on its own. Measured, not
  // assumed — a mutation adding a fourth nulled call site still reports
  // "only 3 of 4", never the null clause.
  // The 📖 button is rendered by the post-mortem block itself, and showDefeat's
  // click handler early-returns on a missing hook — so a call site that passes
  // a post-mortem without wiring `guide` renders a DEAD button, which is worse
  // than offering none. Sliced rather than counted file-wide because the pause
  // menu has a guide hook of its own; the bounds are asserted to BE a region,
  // since a bad slice hands back either the rest of the file or nothing.
  const lo = m.indexOf("UI.showDefeat("), hi = m.lastIndexOf("drainEarned())");
  assert.ok(lo > 0 && hi > lo && hi - lo < 4000,
    `the defeat call sites form one region (${lo}..${hi})`);
  const guides = (m.slice(lo, hi).match(/guide:/g) || []).length;
  assert.equal(guides, calls,
    `every defeat screen wires the 📖 hook (${guides} of ${calls}) — without it its own button is dead`);
});

test("what the game SAYS about a body has exactly one owner", () => {
  // Two surfaces describe an enemy now — the 📖 Guide's card and the field's
  // tap-to-inspect bubble — and a second copy of a derived string is exactly how
  // the tower panel came to print 110 while the engine charged 99, and how the
  // sell refund came to show 272 while sell() paid 306. So the stat line is
  // composed in ONE place (UI.enemyBrief) and both surfaces read it.
  //
  // The needle is the stat line's own signature rather than the word "bounty" or
  // a bare ❤️: ❤️ legitimately appears in the HUD's lives, the resume banner and
  // the guide's legend, and `reachedBy` has a second, CORRECT user in the defeat
  // post-mortem (whose own comment says it reads the matrix the way the guide
  // does). A scan that flagged those would be the false-positive machine this
  // repo refuses to ship.
  const strip = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const SIG = / · 🏃 /g;
  let total = 0, where = [];
  for (const f of TD_SOURCES) {
    const n = (strip(f).match(SIG) || []).length;
    total += n;
    if (n) where.push(f + " ×" + n);
  }
  // Comment-stripping is load-bearing here for the eighth recorded time: td-ui's
  // guide legend explains the format by quoting `❤️ 34 · 🏃 0.8 · 🪙 5`, so the
  // raw file scores 2 and a scan that counts its own documentation reports a
  // second owner that does not exist.
  assert.equal(total, 1,
    `the enemy stat line is composed in ${total} places (${where.join(", ") || "none"}) — ` +
    "it must have exactly one owner, or the field card and the guide will drift");
  // …and it must be the owner, not some other file that happens to build one.
  assert.match(strip("scripts/td-ui.js"), /UI\.enemyBrief\s*=\s*function/,
    "UI.enemyBrief is that owner and must exist");
  for (const f of TD_SOURCES.filter((f) => f !== "scripts/td-ui.js")) {
    assert.ok(!SIG.test(strip(f)),
      `${f} builds an enemy stat line of its own — read UI.enemyBrief instead`);
    SIG.lastIndex = 0;
  }
});

test("QoL: which power is armed has ONE owner", async () => {
  // Structural half of the pair: a scan proves the call sites cannot pass a
  // stale answer, and the behavioural test above proves the answer is right.
  const ui = read("scripts/td-ui.js"), main = read("scripts/td-main.js");
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const uiC = strip(ui), mainC = strip(main);

  assert.match(uiC, /UI\.abilities = function \(state\) \{/,
    "UI.abilities must take no armedId — it is what let UI.hud's own tail pass `undefined` " +
    "and strip the ring off a power that was still armed");
  assert.equal((mainC.match(/UI\.abilities\([^)]*,/g) || []).length, 0,
    "no call site may hand UI.abilities an armed id; it asks UI.armed() instead");
  assert.equal((mainC.match(/UI\.armed\s*=/g) || []).length, 1,
    "UI.armed must be injected exactly once — two writers is how this state drifted apart " +
    "in the first place");
  assert.match(uiC, /const armedId = UI\.armed \? UI\.armed\(\) : null;/,
    "the strip must ASK for the armed id rather than be told it");
});

test("Word Cards: the page ships, is reachable from Josh's home, and works offline", () => {
  // A flash-card game the OWNER supplied, kept as-is apart from this project's
  // documented platform floors (see the iOS laws below). Three wirings have to
  // hold together or the button is a dead end.
  assert.ok(fs.existsSync(path.join(root, "wordcards.html")), "wordcards.html is missing");

  const html = read("index.html");
  // (1) the control exists, in the home bar's third grid column (which was an
  //     empty spacer, so it costs no layout), and is CACHE-BUSTED like every
  //     other asset — the deploy rewrites __BUILD__ in index.html.
  const a = html.match(/<a[^>]*id="home-cards"[^>]*>/);
  assert.ok(a, "no #home-cards control in index.html");
  assert.match(a[0], /href="wordcards\.html\?v=__BUILD__"/,
    "the Word Cards link must point at the page AND carry ?v=__BUILD__, or a stale copy is served forever");
  assert.match(a[0], /aria-label="/, "the control needs an accessible name — its label is an emoji");

  // (2) PRECACHED. index.html requests it with ?v=<sha>; the SW stores the
  //     unversioned path and its ignoreSearch fallback resolves the query, which
  //     is the documented mechanism. Without this the button is dead offline —
  //     exactly how a car-ride PWA gets used.
  const core = JSON.parse(read("sw.js").match(/const CORE = (\[[^\]]*\])/)[1].replace(/,(\s*])/, "$1"));
  assert.ok(core.includes("./wordcards.html"), "wordcards.html is not precached — the button dies offline");
});

test("every shipped PAGE obeys the iOS 14.2 floors", () => {
  // The CSS floors already guarded styles/*.css; a page with an INLINE <style>
  // is a stylesheet nothing was scanning. Same class as "a stylesheet-scoped
  // guardrail only guards that stylesheet", one file type over.
  assert.ok(PAGES.includes("index.html") && PAGES.length >= 2,
    `PAGES looks wrong (${PAGES.join(", ")}) — the derivation failed OPEN and every clause below is vacuous`);
  for (const f of PAGES) {
    // Comment-stripped, for the EIGHTH recorded time in this repo: this scan
    // reads raw source, and a page whose comment legitimately QUOTES the rule
    // it obeys ("never user-scalable=no") makes the law fire on working code.
    // Strip HTML and CSS comments; `//` is left alone because a URL is not a
    // comment in either language.
    const src = read(f).replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    const css = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");

    // Safari 14 has NO flex gap, and on this page gap IS the only spacing, so
    // the controls would touch on Josh's actual iPad. grid gap DOES work there.
    for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const body = m[2];
      if (!GAP_DECL.test(body)) continue;
      const disp = (body.match(/display\s*:\s*([\w-]+)/) || [])[1] || "";
      assert.notEqual(disp, "flex",
        `${f}: "${m[1].trim()}" spaces with flex gap, which Safari 14.0 DROPS — use a grid`);
    }
    // A dvh line must be PAIRED with a vh fallback (14.0 drops the dvh one).
    for (const m of css.matchAll(/([\w-]+)\s*:\s*[^;]*dvh[^;]*;/g)) {
      const before = css.slice(0, m.index);
      assert.match(before, new RegExp(m[1] + "\\s*:\\s*[^;]*vh[^;]*;\\s*$"),
        `${f}: "${m[0].trim()}" has no same-property vh fallback immediately before it`);
    }
    assert.doesNotMatch(css, /(^|[;\s{])inset\s*:/, `${f}: the "inset:" shorthand is dropped by Safari 14 — use longhands`);
    // Stopping the ACCIDENTAL double-tap zoom is right; banning zoom is not.
    assert.doesNotMatch(src, /user-scalable\s*=\s*no/,
      `${f}: user-scalable=no removes pinch-zoom for low-vision users, and iOS has ignored it since iOS 10`);
    assert.doesNotMatch(src, /maximum-scale\s*=\s*1/, `${f}: maximum-scale=1 blocks zooming`);
  }
});

test("every shipped PAGE carries the app's touch hygiene", () => {
  // These laws lived in styles/main.css, which a STANDALONE page does not load.
  // Word Cards is the first such page and it arrived with none of them — on the
  // most tap-dense surface in the app, where you tap the card, then Next, then
  // Next, fast, with a four-year-old's hands.
  //
  // The population is PAGES and the source is pageCss(), i.e. what the page
  // ACTUALLY loads — so index.html passes because main.css carries these, and a
  // standalone page passes because its own <style> does. One mechanism, no
  // exemption for either. Comment-stripped: a page that quotes the rule it
  // obeys must not fire the law (this repo's most-repeated own goal).
  assert.ok(PAGES.length >= 2, `PAGES looks wrong (${PAGES.join(", ")}) — every clause below is vacuous`);
  let checked = 0;
  for (const f of PAGES) {
    const src = read(f).replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
    const css = pageCss(f).replace(/\/\*[\s\S]*?\*\//g, "");
    // `[^{}]+\{[^{}]*\}` skips at-rule wrappers naturally and yields the inner rules.
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]]);
    assert.ok(rules.length > 5, `${f}: found only ${rules.length} CSS rules — the scan failed OPEN`);
    const onRoot = (re) => rules.some(([sel, body]) =>
      sel.split(",").some((one) => /^(html|body|:root|\*)$/.test(one.trim())) && re.test(body));

    // (1) The double-tap zoom the owner reported from real play. `touch-action`
    //     INTERSECTS down the ancestor chain, so one root declaration covers the
    //     whole page — including the GAPS between controls, which is exactly
    //     where a fumbled second tap lands. It cannot ban pinch-zoom.
    assert.ok(onRoot(/touch-action\s*:\s*manipulation/),
      `${f}: nothing on html/body declares touch-action: manipulation, so a fumbled double-tap zooms the page and is hard to undo (reported from real play). Never fix this with user-scalable, which iOS ignores and which bans zooming for low-vision users.`);

    // (2) The other half: rubber-band, pull-to-refresh (which RELOADS mid-play
    //     and loses your place) and scroll chaining out of an inner scroller.
    assert.ok(onRoot(/overscroll-behavior\s*:\s*none/),
      `${f}: nothing on html/body declares overscroll-behavior: none — a drag past the top rubber-bands, and pull-to-refresh can reload the page mid-play`);
    for (const [sel, body] of rules) {
      if (!/overflow-y\s*:\s*(auto|scroll)/.test(body)) continue;
      assert.match(body, /overscroll-behavior\s*:\s*contain/,
        `${f}: "${sel}" scrolls internally, so it must contain its own overscroll — otherwise reaching its end hands the rest of the gesture to the page behind it`);
    }

    // (3) PAIRING LAW, and this one caught a regression I introduced: adding
    //     `viewport-fit=cover` to match the repo's convention extends the layout
    //     UNDER the notch and the home indicator, so consuming the insets is not
    //     optional — it is the other half of that flag. Word Cards shipped with a
    //     26px bottom pad against a ~34px home indicator, so its ◀ ▶ row sat
    //     under it. Same shape as the dvh/vh pairing above.
    if (/viewport-fit\s*=\s*cover/.test(src)) {
      assert.match(css, /env\(\s*safe-area-inset-/,
        `${f}: declares viewport-fit=cover, which pushes the layout under the notch and the home indicator, but consumes no env(safe-area-inset-*) — so content sits under them`);
    }

    // (4) The long-press callout bubble is the other half of "touch and hold
    //     highlights it as if it were text", so a page that suppresses selection
    //     must suppress the callout too, or it fixed half the report.
    if (/[^-]user-select\s*:\s*none/.test(css)) {
      assert.match(css, /-webkit-touch-callout\s*:\s*none/,
        `${f}: suppresses text selection but not the long-press callout bubble — the two halves of one reported defect`);
    }
    // (5) …and a real text field keeps every default, or the iOS paste menu is
    //     gone from the only places the app wants one (the fort's 💾 Backup box
    //     and the type-the-word reset gates). VACUOUS on a page with no field —
    //     said plainly rather than implying it guards something here.
    if (/<(input|textarea)\b/.test(src) && /[^-]user-select\s*:\s*none/.test(css)) {
      assert.match(css, /user-select\s*:\s*text/,
        `${f}: has a text field but no rule restoring user-select: text — losing the caret and the paste menu there is worse than the bug the blanket none fixes`);
    }
    assert.match(css, /-webkit-tap-highlight-color/, `${f}: no -webkit-tap-highlight-color — iOS paints a grey box on every tap`);
    checked += 1;
  }
  assert.equal(checked, PAGES.length, `only ${checked} of ${PAGES.length} pages were audited`);
});

test("Word Cards states no card count it has to keep up to date", () => {
  // The deck shipped with `"n": 80` per category and a literal "500 cards".
  // Both go stale the moment a card is added or removed — this repo's most
  // repeated defect class, in miniature. Every count is derived from WORDS.
  //
  // The ban was MARKUP-ONLY, and that scope was a coincidence of where the
  // FIRST defect sat. Every count the page actually renders is built in the
  // SCRIPT — WORDS.length + " cards", HANZI.length + " cards", the per-deck
  // `count` — so the one region the ban covered is not the region its subject
  // lives in, and the three correct call sites prove that shape is live. A
  // fourth one typed rather than counted was invisible. Measured clean in both
  // halves today, so this is COVERAGE rather than a fix.
  //
  // Widening it NAIVELY is the false-positive machine this repo keeps refusing:
  // measured, /\d+\s*cards/ over the whole script has exactly ONE hit and it is
  // a COMMENT illustrating the aria-label format. So each half is comment-immune
  // by the means its own syntax gives — HTML comments stripped from the markup
  // (which carries four, so the same trap was latent on that side too), and the
  // script read as STRING LITERALS, where a comment can never appear at all.
  const src = read("wordcards.html");
  const cut = src.indexOf("<script>");
  const markup = src.slice(0, cut).replace(/<!--[\s\S]*?-->/g, "");
  assert.doesNotMatch(markup, /\d+\s*(cards|rounds|words)/,
    "a literal card, round or word count is a claim that goes stale");
  // NO floor on this half, deliberately, and the asymmetry with the script half
  // below is measured rather than assumed. All four HTML comments sit in the
  // last 8% of the markup, so the realistic regex bug — a GREEDY `<!--[\s\S]*-->`
  // — costs 1272 bytes of 22946 and leaves the ban working on everything before
  // them (proven: the planted-count mutation is still caught under it). A floor
  // that could separate 21170 from 22125 would sit 125 bytes from the shipped
  // value and go red the day anyone writes a comment, which is a coin flip, not
  // a bound. The strip's OTHER failure — no longer matching — is self-announcing
  // rather than silent, because it puts the comments back in scope and fires the
  // ban. The script half genuinely needs its floor: its extractor CAN return
  // nothing, which bans nothing and stays green.

  const lits = stringLiterals(src.slice(cut));
  const typed = lits.filter((l) => /\d+\s*(cards?|rounds?|words?)\b/.test(l.text))
    .map((l) => `line ${l.line}: ${JSON.stringify(l.text.slice(0, 60))}`);
  assert.deepEqual(typed, [],
    "a card count that reaches the screen must be COUNTED, never typed:\n  " + typed.join("\n  "));
  // The extractor IS this half of the scan, so it needs its own floor: a broken
  // walk bans nothing and stays green. 3090 literals today. The " cards" anchor
  // is the self-verifying half — it is the suffix the three derived counts below
  // are built from, so finding it proves the walk reached the real strings
  // rather than merely returning a plausible number.
  assert.ok(lits.length > 1500, `only ${lits.length} string literals extracted — the scan failed OPEN`);
  assert.ok(lits.some((l) => l.text === " cards"),
    "the literal scan never reached the derived counts' own suffix");
  assert.doesNotMatch(src, /"n":\s*\d+/, "the per-category counts must not be stored, they must be counted");
  assert.match(src, /WORDS\.length \+ " cards"/, "the total must be read off WORDS");
  assert.match(src, /hzRows\(\)\.length \+ " cards"/,
    "the Chinese count must be read off hzRows() — the 120 and the 新字 he has learned — so it grows when a lesson ends");
  assert.match(src, /hDeckOnce\(\)\.length \+ " words"/,
    "the listening game's word count must be read off the ladder it will deal");
  assert.match(src, /mDeck\(\)\.length \+ " rounds"/,
    "the matching button's round count must be read off the rounds it will deal");
  assert.match(src, /'<\/span><span class="ct">'\+count\+' cards/,
    "every deck count must come from the list that deck actually holds");
});

test("Word Cards: the repo tree's headline card count is the deck's real size", () => {
  // The sibling law above stops the PAGE stating a count it has to keep up to
  // date; nothing stopped its DOCUMENTATION doing exactly that, and it had.
  // CLAUDE.md introduced the file as "a 503-card flash-card deck" — written
  // before the Chinese deck landed, never moved when 中文 was appended to the
  // same entry — while its own mobile.test.js entry 88 lines below said "the
  // whole 623-card library". Two counts for one page, in one document,
  // disagreeing: this repo's most reliable tell, and its most repeated defect
  // class (a list that outlives its contents), inside the reference doc that
  // names that class ten times.
  //
  // Scoped to the HEADER LINE of the wordcards entry on purpose. That line
  // introduces the file, so its count is the file's size — which is a PROPERTY,
  // not a value, so it is not a fence around one number. A count elsewhere in
  // the prose may legitimately describe one deck (503 English, 120 Chinese),
  // and a law banning those would fire on correct writing.
  const doc = read("CLAUDE.md");
  const line = doc.split("\n").find((l) => l.startsWith("├── wordcards.html"));
  assert.ok(line, "CLAUDE.md must still name wordcards.html in the repo tree");
  const m = line.match(/(\d+)-card/);
  assert.ok(m, `the wordcards tree entry must state its size — saw ${line.trim()}`);
  const total = wcWords().length + wcHanzi().length;
  assert.equal(Number(m[1]), total,
    `CLAUDE.md introduces Word Cards as a ${m[1]}-card deck; the page holds ${total}`);
  // Non-vacuous: the derivation must have actually read both decks, or a broken
  // extractor would make this pass on an empty page.
  assert.ok(total > 400, `the deck extraction found only ${total} cards`);
});

test("the repo tree's counts are the data's counts, derived with no pairing list", () => {
  // The sibling above pins ONE count on ONE line, because wordcards.html is a
  // page rather than a module and there is nothing to derive against. For a
  // dual-export DATA module there is: a count in that file's own tree entry
  // whose NOUN uppercases to one of that file's own exports must equal that
  // export's size. No map from prose to field is written down, so a future
  // export inherits the law the day the tree entry mentions it.
  //
  // It found a second instance of the stale-count class immediately: the
  // td-data entry said "18 achievements" — 9 bosses + 9 cross-cutting, true
  // until World 10's boss badge made it 19 — in an entry that HAD been updated
  // for that world in every other respect ("10 bosses/40 levels (10 worlds")).
  //
  // Scoped to scripts/ deliberately: requiring a tools/ file RUNS a sim and
  // requiring a tests/ file RUNS the suite (both hung a probe that tried).
  const doc = read("CLAUDE.md");
  const tree = doc.slice(doc.indexOf("## Repository Structure"), doc.indexOf("## Conventions"));

  // A logical entry is the line naming a file plus its continuation comments.
  const entries = [];
  let cur = null;
  for (const l of tree.split("\n")) {
    const m = l.match(/[├└]── ([\w.\-]+)/);
    if (m) { cur = { file: m[1], text: l }; entries.push(cur); }
    else if (cur && /^\s*│?\s*│?\s*#/.test(l)) cur.text += "\n" + l;
  }
  assert.ok(entries.length > 20, `the tree walk found only ${entries.length} entries`);

  let checked = 0;
  const drift = [];
  for (const e of entries) {
    if (!/\.js$/.test(e.file)) continue;
    const p = path.join(root, "scripts", e.file);
    if (!fs.existsSync(p)) continue;
    let mod;
    try { mod = require(p); } catch (err) { continue; }
    if (!mod || typeof mod !== "object") continue;
    for (const m of e.text.matchAll(/(\d+)[\s-]([a-z]+)/g)) {
      const key = Object.keys(mod).find((k) => k === m[2].toUpperCase());
      if (!key) continue;
      const v = mod[key];
      const size = Array.isArray(v) ? v.length
        : (v && typeof v === "object" ? Object.keys(v).length : null);
      if (size === null) continue;
      checked += 1;
      if (Number(m[1]) !== size) {
        drift.push(`${e.file}: the tree says "${m[1]} ${m[2]}" but ${key} holds ${size}`);
      }
    }
  }
  // A derivation fails OPEN, so the floor is what stops a broken walk or a
  // renamed export making this pass by checking nothing.
  assert.ok(checked >= 3, `only ${checked} tree count(s) were derivable — the law is guarding nothing`);
  assert.deepEqual(drift, [], "a count in the tree entry disagrees with the data it describes");
});

// ---------------------------------------------------------------------------
// Word Cards is a READING tool, so the back of a card is the ANSWER. These are
// content-truth tests in the sense content.test.js means it: they restate what
// is true so an answer cannot silently go wrong.
// ---------------------------------------------------------------------------
const wcWords = () => JSON.parse(read("wordcards.html").match(/const WORDS = (\[.*?\]);/s)[1]);
const wcHanzi = () => JSON.parse(
  read("wordcards.html").match(/const HANZI = (\[[\s\S]*?\n\]);/)[1].replace(/,(\s*\])$/, "$1"));
// 新字: the 96 characters he has never met. A third array, for the reason HANZI
// is a second one — a different job, and every derivation that reads one must
// not quietly read the other.
const wcXinzi = () => JSON.parse(read("wordcards.html").match(/const XINZI = (\[[\s\S]*?\n\]);/)[1]);

// The SKELETON is this page's ONE definition of "these two pictures are the
// same thing": strip the presentation selector, skin tone, ZWJ and the
// interchangeable person bases. It is shared rather than copied because two
// definitions of one truth that must agree is the shape that has already
// produced a real disagreement here (the ch rule against NOT_A_TEAM).
const wcSkel = (pic) => [...pic].filter((ch) => {
  const cp = ch.codePointAt(0);
  return cp !== 0xfe0f && cp !== 0x200d && !(cp >= 0x1f3fb && cp <= 0x1f3ff) &&
         ch !== "\u2640" && ch !== "\u2642";
}).map((ch) => (/[\u{1F468}\u{1F469}\u{1F9D1}]/u.test(ch) ? "P"
             : /[\u{1F466}\u{1F467}\u{1F9D2}]/u.test(ch) ? "C" : ch)).join("");

test("Word Cards: no two cards share a picture — the back IS the answer", () => {
  // Measured on the deck as supplied: 188 of 493 cards shared a picture with
  // another card. 🍽️ meant eat, full, hungry, dish AND plate — so it named
  // none of them, and full/hungry are near-opposites wearing one picture.
  // A shared picture cannot confirm a word, which is the card's whole job.
  const by = new Map();
  for (const [w, pic, cat] of wcWords()) {
    if (cat === "sight") continue;              // the back is a sentence, not a picture
    if (!by.has(pic)) by.set(pic, []);
    by.get(pic).push(w);
  }
  const shared = [...by.entries()].filter(([, l]) => l.length > 1);
  assert.deepEqual(shared.map(([p, l]) => p + " = " + l.join("/")), [],
    "these cards cannot tell you which word you turned over");
  assert.ok(by.size > 300, `only ${by.size} pictures scanned — the parse failed open`);
});

// The picture law, DERIVED over every deck. The English half is the original:
// `baker` shipped as 👨‍🍳 and `cook` as 👩‍🍳 — the same chef in the same white
// hat — and a four-year-old does not read gender as the difference between a
// cook and a baker, so the card confirmed the WRONG word. The exact sibling
// laws compare CODEPOINTS and cannot see a near-twin at all.
//
// It is derived because 中文 arrived as a SECOND deck and inherited none of it:
// measured, nothing checked the 120 for a near-twin, so a 👨‍🍳/👩‍🍳 pair would
// have shipped there with the suite green. That is this repo's most-repeated
// defect class — when a feature grows a second container, every check scoped to
// the first one has quietly narrowed its claim — applied BEFORE the third deck
// rather than after it.
const WC_DECKS = [
  {
    name: "English", array: "WORDS", floor: 400,
    // A sight card's second field is a SENTENCE, not a picture: that deck
    // teaches the words you cannot sound out, so there is nothing to collide.
    cards: () => wcWords().filter((c) => c[2] !== "sight"),
    // The one case where the gender IS the answer, so each card still confirms
    // its own word. Both groups are gender words themselves, which is what
    // makes the carve-out principled rather than a list of whatever failed.
    exempt: [["mom", "dad"], ["boy", "girl", "kid"]],
  },
  {
    name: "Chinese", array: "HANZI", floor: 110,
    cards: () => wcHanzi(),
    // 爸 and 妈 ARE dad and mom, wearing those same two pictures — the English
    // exemption in a second writing system, measured rather than assumed. 蝴
    // and 蝶 mean butterfly only together, so one picture is the truth for
    // both. Both pairs are held to the TIGHTER exact law next door as well,
    // and the two clauses say different things: may not be the SAME picture,
    // versus may not differ only by gender.
    exempt: [["爸", "妈"], ["蝴", "蝶"]],
  },
  {
    // 新字's picture is a MEANING CUE too, and here it is also the question on
    // the find and review boards, so a near-twin would be two right answers.
    // 哥 and 姐 are big brother and big sister wearing 👦 and 👧 — the gender
    // IS the answer, the same carve-out as 爸/妈 and mom/dad.
    name: "New Chinese", array: "XINZI", floor: 90,
    cards: () => wcXinzi(),
    exempt: [["哥", "姐"]],
  },
];

test("Word Cards: no card wears another card's picture with the gender swapped", () => {
  const src = read("wordcards.html");
  // The deck table is DERIVED against the page rather than trusted: every
  // top-level ALL-CAPS array is either a walked DECK or a consciously named
  // non-deck, so a third deck is red until somebody says which it is. A
  // count-based floor would tolerate the first step of exactly the drift this
  // guards — a deck arriving while another is renamed away.
  const NOT_A_DECK = {
    FAMILIES: "rimes, not cards",
    PAIRS: "which two cards may not be dealt together",
    COLORS: "the card palette",
    LIPS: "the edge each of those colors stands on",
    SOUND_RULES: "how a word splits into sounds",
    READING: "the derived decks' own definitions",
    HEAR_SKIP: "words the listening game never SAYS (read aloud as letters)",
    HOMOPHONES: "words that may not share a listening board (they sound the same)",
    XIN_ANCHORS: "the familiar characters a 新字 board deals its wrong answers from",
    SENT_NAMES: "the names the English sentence board keeps capital",
    XIN_INK: "the two colours a 新字 card paints its parts in",
    STORIES: "read-along books: a page's picture illustrates its sentence, it is not an answer",
    HZ_STORIES: "the Chinese read-along books: as STORIES",
    UNITS: "his class's list as strings of characters, held to the transcription; every character on it IS a card",
    FIN_TODAY: "the saved places whose star lasts one day",
  };
  const declared = [...src.matchAll(/^\s*const ([A-Z][A-Z_0-9]*) = \[/gm)].map((m) => m[1]);
  assert.ok(declared.length >= 5, `only ${declared.length} arrays found — the scan failed open`);
  assert.deepEqual(
    declared.filter((n) => !(n in NOT_A_DECK)).sort(), WC_DECKS.map((d) => d.array).sort(),
    "a card array on the page is not walked by the picture law (or a walked deck is gone)");

  assert.ok(WC_DECKS.length >= 2,
    `only ${WC_DECKS.length} deck(s) walked — a narrowed walk checks nothing`);

  for (const deck of WC_DECKS) {
    const by = new Map();
    for (const [word, pic] of deck.cards()) {
      const k = wcSkel(pic);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(word);
    }
    const legal = (l) => deck.exempt.some((g) => l.every((w) => g.includes(w)));
    const bad = [...by.values()].filter((l) => l.length > 1 && !legal(l));
    assert.deepEqual(bad.map((l) => l.join("/")), [],
      `${deck.name}: one picture, two cards — the gender is not what tells these apart`);
    assert.ok(by.size >= deck.floor,
      `${deck.name}: only ${by.size} skeletons scanned — the parse failed open`);
    // …and every exemption stays load-bearing rather than decorative: if a
    // group ever stops colliding, the carve-out is protecting nothing and
    // should go, so a future pair cannot slip in under a dead clause.
    //
    // Both clauses read the same skeleton, so ANY change to it also stops
    // mom/dad colliding and fires THIS clause rather than the one above —
    // measured, not assumed. Only restoring a real gendered twin isolates the
    // collision clause (baker 👨‍🍳 beside cook 👩‍🍳 reports "cook/baker"); a
    // third exempt group that never collides is what isolates this one.
    const collides = deck.exempt.filter((g) =>
      [...by.values()].some((l) => l.length > 1 && l.every((w) => g.includes(w))));
    assert.equal(collides.length, deck.exempt.length,
      `${deck.name}: an exempted group no longer collides — delete the exemption ` +
      "instead of keeping a dead one");
  }
});

test("Word Cards: every word appears exactly once", () => {
  const seen = new Set(), dup = [];
  for (const [w] of wcWords()) { if (seen.has(w)) dup.push(w); seen.add(w); }
  assert.deepEqual(dup, [], "a word on two cards teaches two answers");
  assert.ok(seen.size > 400, `only ${seen.size} words — the parse failed open`);

  // …and every card is the shape the page reads. Found while mutation-testing:
  // a card that had lost a field parsed as ["\u{1F427}", "animals"] and sailed
  // through every other check, because a malformed row still has a unique
  // "picture". A card one field short renders a category name as its answer.
  const cats = new Set(JSON.parse(read("wordcards.html").match(/const CATS  = (\[.*?\]);/s)[1]).map((c) => c.key));
  cats.add("sight");
  const malformed = wcWords().filter(
    (c) => !Array.isArray(c) || c.length !== 3 || !c.every((x) => typeof x === "string" && x) || !cats.has(c[2]));
  assert.deepEqual(malformed, [], "a card is not [word, picture, category]");
});

test("Word Cards: the pictures that showed the WRONG thing are gone", () => {
  // Every pair below shipped, and every one of them teaches something false.
  // The rule is not "find a closer picture" — it is that a word with no true
  // picture at Emoji <= 13.0 is dropped rather than approximated.
  const WRONG = [
    ["plum", "\u{1F347}"],   // grapes
    ["table", "\u{1FA91}"],  // a chair
    ["neck", "\u{1F9E3}"],   // a scarf
    ["pond", "\u{1F986}"],   // a duck
    ["garage", "\u{1F697}"], // a car
    ["dentist", "\u{1F9B7}"],// a tooth
    ["jam", "\u{1F36F}"],    // a honey pot
    ["sugar", "\u{1F35A}"],  // a bowl of rice
    ["wagon", "\u{1F6FB}"],  // a pickup truck
    ["belt", "\u{1F397}\u{FE0F}"], // a reminder ribbon
    ["rug", "\u{1F9F6}"],    // a ball of yarn
    ["towel", "\u{1F9FB}"],  // a toilet roll
    ["root", "\u{1F331}"],   // a seedling
    ["gray", "\u{1F418}"],   // an elephant
    ["thumb", "\u{1F44D}"],  // JOSH_PROFILE names this one by name
    ["zipper", "\u{1F910}"], // a zipper-MOUTH face
    ["hair", "\u{1F487}"],   // a person getting a HAIRCUT
    ["button", "\u{1F518}"], // a RADIO button — a grey circle
    ["cave", "\u{1F573}\u{FE0F}"], // literally "hole" on every platform
  ];
  const deck = wcWords();
  const bad = WRONG.filter(([w, pic]) => deck.some(([dw, dp]) => dw === w && dp === pic));
  assert.deepEqual(bad.map(([w, p]) => w + " = " + p), [], "a card is teaching the wrong picture");
});

test("Word Cards: every word family really rhymes", () => {
  // A family derived from SPELLING can be wrong, and this is a reading tool:
  // dove/glove rhyme and STOVE does not; boot/hoot rhyme and FOOT does not;
  // crow/snow rhyme and COW does not; food/mood rhyme and GOOD does not;
  // bear/pear rhyme and EAR does not. So the families are hand-verified data,
  // and the traps are named here so a future edit cannot quietly re-add one.
  const src = read("wordcards.html");
  const fams = JSON.parse(src.match(/const FAMILIES = (\[.*?\]);/s)[1]);
  const have = new Set(wcWords().map((w) => w[0]));
  const TRAPS = { ove: ["stove"], oot: ["foot"], ow: ["cow"], ood: ["good"], ear: ["ear"] };
  assert.ok(fams.length >= 20, `only ${fams.length} families — the parse failed open`);
  let members = 0;
  for (const [rime, list] of fams) {
    assert.ok(list.length >= 2, `-${rime} has only ${list.length} member(s); a family of one teaches no pattern`);
    for (const w of list) {
      members += 1;
      assert.ok(have.has(w), `-${rime} lists "${w}", which is not a card in the deck`);
      assert.ok(w.endsWith(rime), `"${w}" does not even end in -${rime}`);
      assert.ok(!(TRAPS[rime] || []).includes(w),
        `"${w}" is in -${rime} but does NOT rhyme with the rest of it`);
    }
  }
  assert.ok(members >= 50, `only ${members} family words — the walk failed open`);
  // And exactly ONE home each: rimeOf() returns the FIRST family that lists the
  // word, so a word in two families would have the card underline whichever was
  // typed first — goat taught as rhyming with cat. Measured clean today; the
  // mechanism is what makes it worth pinning.
  const homes = {};
  for (const [rime, list] of fams) for (const w of list) (homes[w] = homes[w] || []).push(rime);
  const twice = Object.entries(homes).filter(([, rs]) => rs.length > 1);
  assert.deepEqual(twice, [],
    `a word is taught in two families at once: ${twice.map(([w, rs]) => `${w} -> -${rs.join(" / -")}`).join(", ")}`);
});

test("Word Cards: every sight card's sentence contains its own word", () => {
  // The back of a sight card is a SENTENCE, not a picture, so the sentence IS
  // the control of error — "the dog ran" is what tells him he read "the". A
  // sentence missing its own word confirms nothing, and one built from words
  // he cannot read is not a sentence he can check himself against.
  const cards = wcWords().filter((c) => c[2] === "sight");
  assert.ok(cards.length >= 40, `only ${cards.length} sight cards — the parse failed open`);
  for (const [w, sentence] of cards) {
    const parts = sentence.toLowerCase().split(/[^a-z']+/).filter(Boolean);
    assert.ok(parts.includes(w.toLowerCase()),
      `"${sentence}" does not contain the word "${w}" it is meant to show`);
    assert.ok(parts.length <= 5, `"${sentence}" is ${parts.length} words — too long to read at four`);
    const hard = parts.filter((t) => t.length > 6);
    assert.deepEqual(hard, [], `"${sentence}" leans on words he cannot decode: ${hard.join(", ")}`);
  }
});

test("Word Cards: the two teaching decks keep their promise", () => {
  // A deck's LABEL is a claim. "First Words" promises you can sound the word
  // out, so a final w, y or r disqualifies it — those mark a vowel team or an
  // r-controlled vowel, and cow, key, boy, saw and car are not blendable: a
  // child sounding out k-e-y gets nothing. And a deck teaching the ch SOUND
  // must not hand him anchor (/k/) or parachute (/sh/), which are exactly the
  // counter-examples to the rule it is for.
  const src = read("wordcards.html");
  const cvc = src.match(/const CVC = \/(\S+?)\/;/);
  assert.ok(cvc, "the First Words rule is gone");
  const tail = cvc[1].match(/\[aeiou\]\[([a-z]+)\]\$$/);
  assert.ok(tail, `the First Words rule no longer ends in a consonant class: ${cvc[1]}`);
  for (const bad of ["w", "y", "r"])
    assert.ok(!tail[1].includes(bad),
      `"${bad}" is allowed to end a First Word, so the deck holds words he cannot blend`);
  // That exclusion USED to live in its own list, NOT_A_TEAM, and the two halves
  // of one truth disagreed: the deck dropped anchor and parachute while the
  // card's own sound strip still showed both of them an a-n-CH-o-r tile — the
  // very counter-example the deck is careful about, delivered by the other half
  // of the same feature. It is a SOUND_RULES exception now, which is the ONE
  // owner both the strip and every team deck read, so a second list may not
  // come back to disagree with it again.
  const ch = src.match(/\["ch", (\[[^\]]*\])\]/);
  assert.ok(ch, "the ch rule is gone from SOUND_RULES");
  for (const w of ["anchor", "parachute"])
    assert.ok(ch[1].includes('"' + w + '"'),
      `"${w}" must be excepted from the ch rule — its ch is not the sound that team makes`);
  assert.ok(!src.includes("NOT_A_TEAM"),
    "a second list of team exclusions is back beside SOUND_RULES; there may be only one");
});

test("Word Cards: the sound split keeps its verified exceptions", () => {
  // "ship" is three sounds, not four, and the strip used to show four on 67
  // words — on exactly the digraph skill Josh's report lists as his working
  // edge. An algorithm alone is NOT safe: "ng" is one sound in sing and ring
  // and is plain n+g in these seven, which is why they are named in the data.
  const src = read("wordcards.html");
  const rules = src.match(/const SOUND_RULES = \[([\s\S]*?)\n\];/);
  assert.ok(rules, "the sound rules are gone — the strip is back to one tile per letter");
  for (const w of ["penguin", "kangaroo", "mango", "orange", "finger", "sponge", "flamingo"])
    assert.ok(rules[1].includes('"' + w + '"'),
      `"${w}" must be excepted from the ng rule — its n and g are separate sounds`);
  assert.ok(rules[1].includes('"koala"'), "koala must be excepted from the oa rule");
  assert.ok(rules[1].includes('"eight"'), "eight must be excepted from the igh rule (it is ei-gh)");
  // Same discipline for the teams that arrived with the Letter teams section.
  // Each of these is a word where the letters are NOT that team, and each was
  // splitting WRONG before it was named: door showed d-OO-r for a word that
  // says "dor", and tongue showed t-o-NG-u-e.
  //
  // Read PER RULE rather than anywhere in the table. The looser form is a false
  // pass waiting to happen and one of the entries below proves it: "four" is
  // excepted from BOTH ou and ur, and a whole-table `includes` is satisfied by
  // either, so it would report the ur exception present while it was missing.
  const ruleList = (pat) => {
    const m = rules[1].match(new RegExp('\\["' + pat + '", (\\[[\\s\\S]*?\\])\\]'));
    return m ? m[1] : null;
  };
  for (const [w, rule] of [["door", "oo"], ["tongue", "ng"], ["mountain", "ai"],
                           ["soup", "ou"], ["four", "ou"], ["yoyo", "oy"],
                           // BOSSY R could not be a substring match, and these
                           // are the words that prove it: bear/pear/hare say
                           // /air/, earth says /er/, heart says /ar/ but is
                           // SPELLED ear, parrot is a short a, lizard ends in
                           // /erd/, worm says "werm", and four/dinosaur are
                           // ou/au that happen to be followed by an r.
                           ["bear", "ar"], ["pear", "ar"], ["hare", "ar"],
                           ["heart", "ar"], ["earth", "ar"], ["parrot", "ar"],
                           ["lizard", "ar"], ["kangaroo", "ar"],
                           ["berry", "er"], ["cherry", "er"], ["zero", "er"],
                           ["fire", "ir"], ["giraffe", "ir"], ["siren", "ir"],
                           ["worm", "or"], ["doctor", "or"], ["anchor", "or"],
                           ["four", "ur"], ["dinosaur", "ur"]]) {
    const list = ruleList(rule);
    assert.ok(list, `the ${rule} rule is gone from SOUND_RULES`);
    assert.ok(list.includes('"' + w + '"'),
      `"${w}" must be excepted from the ${rule} rule — those letters do not say that team in it`);
  }
  // chair and fairy USED to be ai exceptions and are deliberately not any more.
  // `air` out-ranks `ai` now, so it takes those letters first and the two
  // entries were provably dead — measured, dropping both moves ZERO of the 503
  // strips. Two mechanisms for one truth is exactly how the ch rule and
  // NOT_A_TEAM came to disagree, so the guarantee is the ORDER, pinned below.
  for (const w of ["chair", "fairy"])
    assert.ok(!ruleList("ai").includes('"' + w + '"'),
      `"${w}" is back in the ai exceptions — air out-ranks ai, so that entry is dead weight`);
  for (const pat of ["tch", "sh", "ch", "th", "ck", "qu", "ph", "wh", "ee", "oo", "oa", "ai",
                     "ow", "ou", "ng", "air", "oar", "ar", "er", "ir", "or", "ur"])
    assert.ok(new RegExp('\\["' + pat + '"').test(rules[1]), `the ${pat} rule is missing`);
  // Exactly TWO rules have to out-rank another, and they are the only pairs in
  // the table that can match at the SAME letter. Everything else is teaching
  // order: measured, moving er or ur to the front changes none of the 503 strips.
  //
  // "tch before ch" was pinned here too, and is REMOVED, because that clause
  // could never fail — ch cannot match a string starting "tch", so no ordering
  // of the two changes anything, and demoting tch below ch moves zero strips.
  // What watch actually needs is for tch to EXIST, which the presence loop
  // above now covers and nothing did before: the order was guarded by an
  // unfalsifiable clause while the thing that mattered was guarded by nothing.
  for (const [first, second, breaks] of [["air", "ai", "chair splits as ch-ai-r"],
                                         ["oar", "oa", "skateboard splits as b-oa-r-d"]])
    assert.ok(rules[1].indexOf('["' + first + '"') < rules[1].indexOf('["' + second + '"'),
      `${first} must come before ${second} in SOUND_RULES, or ${breaks}`);
  // The Bossy R section's membership is DERIVED — a single vowel then r IS the
  // phonics definition — so a hand-written list of the five cannot come back
  // and drift from the table. It deliberately does not claim air/oar/ear, which
  // are vowel TEAMS with an r and are a different lesson.
  assert.ok(/const BOSSY = \/[^/]+\/;/.test(src),
    "the Bossy R partition is gone, or is no longer a pattern");
  assert.ok(!/\[\s*"ar"\s*,\s*"er"\s*,\s*"ir"\s*,\s*"or"\s*,\s*"ur"\s*\]/.test(src),
    "the Bossy R teams are back as a hand-written list; the partition must derive from the pattern");
});

// ---------------------------------------------------------------------------
// 中文 — the 120 characters of the 第2级总字表 the owner supplied as a photo of
// the printed table. Same content-truth discipline as the English half: the
// back of the card is the ANSWER, so what it claims is restated here, where it
// can go red. The deck is a second WRITING SYSTEM rather than a fifteenth
// category, which is why it lives in its own array — see the guardrail below
// that keeps it out of every English derivation.
// ---------------------------------------------------------------------------
test("Word Cards: the Chinese deck IS the printed 第2级 table, all 120 in order", () => {
  // Transcribed from the photo, ten rows of twelve — and transcribed rather
  // than derived from the deck, which is the whole point of a truth test: a
  // character that drifts out of the data has something to disagree with.
  const TABLE = [
    "一二三四五六七八九十两只",
    "头又了不大小上下多少白天",
    "云山太阳月亮星马牛羊兔虫",
    "鸟花草树地吃看走笑来飞爱",
    "是跑跳高兴快乐好的爸妈我",
    "人儿子口几个中牙门手心什",
    "么开可回出去里床车家爷奶",
    "你水饭有找坐听玩哭起喝到",
    "河海风雨雪春夏秋冬鱼狼猫",
    "狗蝴蝶蜜蜂谢睡红蓝绿美丽",
  ];
  const want = TABLE.join("");
  // The transcription's own arithmetic, or a dropped character would quietly
  // move the bar it is being compared against.
  assert.equal(TABLE.length, 10, `the printed table is ten rows, not ${TABLE.length}`);
  for (const row of TABLE) assert.equal([...row].length, 12, `"${row}" is not twelve characters`);
  assert.equal([...want].length, 120, "the transcription is not 120 characters");

  const deck = wcHanzi();
  assert.equal(deck.map((c) => c[0]).join(""), want,
    "the Chinese deck no longer matches the printed character table");
  assert.equal(new Set(deck.map((c) => c[0])).size, 120, "a character is on two cards");
  // The table's own order is kept in the DATA (it is the order they are taught
  // in, and it is how the next author checks it against the photo); the deck is
  // shuffled by teachingOrder at open time, exactly like a picture category.
  for (const c of deck)
    assert.ok(/^[一-鿿]$/.test(c[0]), `"${c[0]}" is not a single han character`);
});

test("Word Cards: every Chinese card carries all six of its parts, in the right script", () => {
  const deck = wcHanzi();
  assert.equal(deck.length, 120, `only ${deck.length} cards — the parse failed open`);
  for (const c of deck) {
    assert.ok(Array.isArray(c) && c.length === 7 && c.every((x) => typeof x === "string" && x),
      `not [character, picture, "hanzi", pinyin, meaning, sentence, translation]: ${JSON.stringify(c)}`);
    assert.equal(c[2], "hanzi", `${c[0]} is not filed under hanzi, so render() would treat it as English`);
    const [ch, , , py, gloss, sent, tr] = c;
    // Pinyin is a ROMANISATION: latin letters, tone marks and ü, nothing else.
    // A han character in this field means the reading was never written.
    assert.match(py, /^[a-züĀ-ǿà-ü]+$/i, `${ch}: "${py}" is not pinyin`);
    // The meaning and the translation are what a grown-up who reads no Chinese
    // uses, so each must actually contain English. (A meaning may name the
    // compound the character lives in — "sun (太阳)" — so han is allowed there
    // and banned in the translation, which is a whole English sentence.)
    assert.match(gloss, /[a-z]/i, `${ch}: the meaning "${gloss}" has no English in it`);
    assert.match(tr, /[a-z]/i, `${ch}: the translation "${tr}" has no English in it`);
    assert.doesNotMatch(tr, /[一-鿿]/, `${ch}: the translation "${tr}" still has Chinese in it`);
    // The sentence is Chinese and only Chinese — latin or a digit in it means a
    // placeholder survived.
    assert.doesNotMatch(sent, /[a-z0-9]/i, `${ch}: the sentence "${sent}" is not all Chinese`);
    // The sight deck's law, in the other language: the sentence IS the control
    // of error, so one that does not contain its own character confirms nothing.
    assert.ok(sent.indexOf(ch) >= 0, `${ch}: "${sent}" does not contain the character it is meant to show`);
    const n = [...sent].filter((x) => /[一-鿿]/.test(x)).length;
    assert.ok(n >= 2 && n <= 6, `${ch}: "${sent}" is ${n} characters — too long to read at four`);
  }
});

test("Word Cards: no two Chinese cards share a picture, except the one bound pair", () => {
  // The English law, with one difference stated rather than assumed: there the
  // picture IS the answer, here the answer is how you SAY the character and the
  // picture is a meaning cue. It still has to be distinct — a cue two cards
  // share tells you nothing about either — with ONE exemption, and it is
  // principled rather than a fence: 蝴 and 蝶 have no meaning apart, they mean
  // butterfly only together, so one picture is the truth for both.
  const BOUND = [["蝴", "蝶"]];
  const by = new Map();
  for (const c of wcHanzi()) {
    if (!by.has(c[1])) by.set(c[1], []);
    by.get(c[1]).push(c[0]);
  }
  const legal = (l) => BOUND.some((g) => l.every((ch) => g.includes(ch)));
  const bad = [...by.entries()].filter(([, l]) => l.length > 1 && !legal(l));
  assert.deepEqual(bad.map(([p, l]) => p + " = " + l.join("/")), [],
    "two Chinese cards wear the same picture");
  assert.ok(by.size >= 119, `only ${by.size} pictures — the parse failed open`);
  // …and the exemption stays load-bearing rather than decorative, so a future
  // pair cannot slip in under a dead clause.
  const collides = BOUND.filter((g) => [...by.values()].some((l) => l.length > 1 && l.every((ch) => g.includes(ch))));
  assert.equal(collides.length, BOUND.length,
    "an exempted pair no longer shares a picture — delete the exemption instead of keeping a dead one");
});

test("Word Cards: a Chinese measure word agrees with the one 华丽's world teaches", () => {
  // Measure words are the most error-prone thing in elementary Chinese — this
  // repo already shipped one defect over them (只 offered as a WRONG answer for
  // 鞋, when one shoe really is 一只鞋) — and the app now teaches them in TWO
  // places: 华丽's 量词搭配 quiz, where picking the wrong one is marked WRONG,
  // and these 120 cards, which use one 22 times with nothing checking any of
  // them. Two owners of one truth is this repo's most repeated defect shape, so
  // the SHARED nouns are READ from her file instead of re-declared here: a
  // contradiction between the two worlds cannot be written.
  //
  // The near-miss that motivated it is real. Choosing 牛's sentence, 一头牛 is
  // right and 一只牛 is wrong — and 牛 IS in her table, so that edit now goes
  // red instead of quietly contradicting grandma's quiz two screens away.
  const hl = read("scripts/hl-content.js");
  const her = {};
  for (const m of hl.matchAll(/\{ noun: "([^"]+)", emoji: "[^"]*", mw: "([^"]+)"(?:, alsoOk: \[([^\]]*)\])? \}/g))
    her[m[1]] = { mw: m[2], also: (m[3] || "").split(",").map((x) => x.replace(/["\s]/g, "")).filter(Boolean) };
  for (const m of hl.matchAll(/\{ emoji: "[^"]*", name: "([^"]+)", mw: "([^"]+)" \}/g))
    her[m[1]] = { mw: m[2], also: [] };
  assert.ok(Object.keys(her).length >= 10,
    `only ${Object.keys(her).length} nouns read from 华丽's tables — the scan failed open`);

  // The nouns the deck uses that her world does not teach. Declared, because
  // there is no other owner for them — the same truth-restatement the sentence
  // law next door uses.
  const DECK_ONLY = {
    人: "个", 手指: "个", 家: "个", 弟弟: "个", 字: "个",
    猫: "只", 狗: "只", 羊: "只", 手: "只", 鸡: "只",
    兔子: "只", 蝴蝶: "只", 蜜蜂: "只", 虫: "只",
  };

  // A measure word only counts in MEASURE-WORD POSITION — directly after a
  // number or 这/那/几. Without that clause 头 in 我的头很大 reads as the measure
  // word for cattle instead of the noun "head", which is exactly what the first
  // cut of this scan reported. A modifier (小鸟, 白羊) may sit in between.
  // 百 counts too (一百只羊), and 黑 is a colour like 白 and 红 (一只黑猫).
  const NUM = /[一二三四五六七八九十两几这那百]/;
  const MOD = /[小大白红黑老好]/;
  const MWS = /[只个朵条头匹本把辆件双]/;
  const known = (n) => Object.prototype.hasOwnProperty.call(her, n) ||
                       Object.prototype.hasOwnProperty.call(DECK_ONLY, n);

  let uses = 0, shared = 0;
  // BOTH Chinese decks: 新字's sentences count chickens, a brother, sheep and a
  // flower, and a law scoped to the first deck would quietly narrow its claim
  // the day the second one landed.
  for (const card of [...wcHanzi(), ...wcXinzi()]) {
    const sent = card[5];
    for (let i = 1; i < sent.length; i++) {
      if (!MWS.test(sent[i]) || !NUM.test(sent[i - 1])) continue;
      let j = i + 1;
      while (j < sent.length && MOD.test(sent[j])) j++;
      // Prefer a KNOWN two-character noun (手指, 兔子, 金鱼); otherwise the
      // single character — never a blind two-char slice, which turned 这只狗很大
      // into the noun "狗很". KNOWN LIMIT, measured: a longer compound that
      // BEGINS with a known noun is scored on that prefix (八只猫头鹰 is read as
      // 猫), so the heuristic can name the wrong noun on a word neither table
      // lists. That is why the law's teeth are the SHARED half, which is exact:
      // it matches a noun 华丽's file actually declares.
      const two = sent.slice(j, j + 2);
      const noun = known(two) ? two : sent.slice(j, j + 1);
      uses += 1;
      const mine = her[noun];
      if (mine) {
        shared += 1;
        assert.ok(mine.mw === sent[i] || mine.also.indexOf(sent[i]) >= 0,
          `${card[0]}: "${sent}" counts ${noun} with ${sent[i]}, but 华丽's world ` +
          `teaches ${noun} → ${mine.mw} — the two worlds must not disagree`);
      } else {
        assert.ok(DECK_ONLY[noun],
          `${card[0]}: "${sent}" counts ${noun} with ${sent[i]}, and no table says ` +
          "which measure word that noun takes");
        assert.equal(DECK_ONLY[noun], sent[i],
          `${card[0]}: "${sent}" counts ${noun} with ${sent[i]}, not ${DECK_ONLY[noun]}`);
      }
    }
  }
  assert.ok(uses >= 15, `only ${uses} measure words found — the scan failed open`);
  assert.ok(shared >= 2,
    `only ${shared} of the deck's measure words touch a noun 华丽's world also ` +
    "teaches — the cross-world half of this law is guarding nothing");
});

test("Word Cards: a Chinese sentence's COUNT agrees with its English", () => {
  // The shipped clauses check that a translation HAS English and has no
  // Chinese. Neither can see it stating a different NUMBER — on a deck whose
  // first ten cards are 一..十, where being taught that six is seven is the
  // exact defect the thing exists to prevent. 20 of the 120 sentences state a
  // quantity, and nothing checked one of them.
  //
  // It is a live risk rather than a theoretical one: two of these sentences
  // were rewritten by hand the day before this law was written, and one of
  // them (口 -> 我喝一口水) carries a numeral.
  //
  // Which character is which number is read from 华丽's CN_NUM by INDEX, so the
  // two Chinese worlds cannot disagree about it and the expectation cannot be
  // derived from the thing under test.
  const hl = read("scripts/hl-content.js");
  const cn = JSON.parse(hl.match(/CN_NUM: (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  assert.equal(cn.length, 10, `CN_NUM read as ${cn.length} entries — the scan failed open`);
  const DIGIT = {};
  cn.forEach((ch, i) => { DIGIT[ch] = i + 1; });
  // 两 is the form Chinese uses before a measure word (两只手, never 二只手).
  // Her file has no entry for it, so it is declared here with its reason — and
  // a floor below asserts the deck actually uses it, or this line guards
  // nothing.
  DIGIT["两"] = 2;

  const WORD = ["one", "two", "three", "four", "five", "six", "seven", "eight",
                "nine", "ten", "eleven", "twelve"];
  const ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh",
                   "eighth", "ninth", "tenth"];
  // 一百 is the one hundreds 新字 teaches (百, a hundred).
  const NAME = (v) => WORD[v - 1] || (v === 100 ? "hundred" : null);
  const MONTH = ["january", "february", "march", "april", "may", "june", "july",
                 "august", "september", "october", "november", "december"];
  const has = (tr, w) => new RegExp(`\\b${w}\\b`, "i").test(tr);

  // A maximal RUN, never a character at a time: 十二 is twelve, not ten then
  // two, and reading it per character would report two spurious failures. A
  // run this does not understand fails LOUDLY rather than being skipped.
  const valueOf = (run) => {
    if (run === "百") return 100;
    if (run.length === 2 && run[1] === "百") return DIGIT[run[0]] * 100;
    const d = [...run].map((ch) => DIGIT[ch]);
    if (d.length === 1) return d[0];
    if (d.length === 2 && d[0] === 10) return 10 + d[1];
    if (d.length === 2 && d[1] === 10) return d[0] * 10;
    return null;
  };

  let counted = 0, article = 0, month = 0, liang = 0, ordinal = 0, half = 0;
  const seen = new Set();
  for (const card of [...wcHanzi(), ...wcXinzi()]) {
    const sent = card[5], tr = card[6];
    for (const m of sent.matchAll(/[一二三四五六七八九十两百]+/g)) {
      const run = m[0], v = valueOf(run);
      assert.ok(v !== null,
        `${card[0]}: "${sent}" — this scan does not understand the numeral ${run}`);
      if (run.indexOf("两") >= 0) liang += 1;

      // A numeral before 月 is a MONTH NAME, not a count (二月 is February).
      // The same position rule the measure-word law next door needs — and it
      // is CHECKED rather than skipped, so the exception is falsifiable.
      if (sent[m.index + run.length] === "月") {
        month += 1;
        assert.ok(MONTH[v - 1] && has(tr, MONTH[v - 1]),
          `${card[0]}: "${sent}" is month ${v} (${MONTH[v - 1]}), but the ` +
          `translation "${tr}" does not name it`);
        continue;
      }

      // After 第 it is an ORDINAL (第一 is first) and before 半 a FRACTION
      // (一半 is half) — both CHECKED, like the month, so neither exception can
      // swallow a real disagreement.
      if (sent[m.index - 1] === "第") {
        ordinal += 1;
        assert.ok(ORDINAL[v - 1] && has(tr, ORDINAL[v - 1]),
          `${card[0]}: "${sent}" is the ${ORDINAL[v - 1] || v}, but "${tr}" does not say so`);
        continue;
      }
      if (sent[m.index + run.length] === "半") {
        half += 1;
        assert.ok(v === 1 && has(tr, "half"), `${card[0]}: "${sent}" is a half, but "${tr}" does not say so`);
        continue;
      }

      counted += 1;
      seen.add(v);
      if (NAME(v) && (has(tr, NAME(v)) || has(tr, String(v)))) continue;
      // 一 + a measure word is normally "a"/"an" in English (一只猫 is "a cat",
      // not "one cat"), which is grammar rather than a loophole — but only
      // where the translation names no OTHER number, so it cannot swallow a
      // real disagreement.
      const other = WORD.some((w, i) => i + 1 !== v && has(tr, w));
      assert.ok(v === 1 && !other && has(tr, "an?"),
        `${card[0]}: "${sent}" counts ${v}, but the translation "${tr}" does ` +
        `not say ${WORD[v - 1] || v}`);
      article += 1;
    }
  }
  assert.ok(counted >= 15, `only ${counted} counted quantities — the scan failed open`);
  assert.ok(seen.size >= 8,
    `the quantities seen were only ${[...seen].sort((a, b) => a - b).join(",")} — ` +
    "a scan that only ever meets 一 proves almost nothing");
  assert.ok(article >= 1, "no sentence rendered 一 as a/an — that exception is dead code");
  assert.ok(month >= 1, "no month name was checked — that exception is dead code");
  assert.ok(liang >= 1, "the deck never uses 两, so declaring it here guards nothing");
  assert.ok(ordinal >= 1, "no ordinal (第一) was checked — that exception is dead code");
  assert.ok(half >= 1, "no half (一半) was checked — that exception is dead code");
  assert.ok(seen.has(100), "no hundred was checked, so the 百 rule guards nothing");
});

test("Word Cards: every 多音字 carries the reading its own card teaches", () => {
  // The shipped clause checks a pinyin's SHAPE — "latin letters, tone marks and
  // ü, nothing else" — which cannot see a WRONG reading, on a card the app
  // SPEAKS. All 120 were audited by hand and are correct; these are the ones
  // where wrong is a live possibility, so they are restated where they can go
  // red.
  //
  // The list is scoped by a real property rather than by taste: a character
  // belongs here when its other reading is a DIFFERENT WORD. That deliberately
  // excludes 头 and 子, whose second form is a neutral-tone variant inside a
  // compound (木头, 儿子) rather than another word — the card gives the citation
  // reading, which is what a character card is for.
  const POLYPHONIC = [
    ["只", "zhī", "zhǐ", "the measure word (一只白羊), not 只 = only"],
    ["了", "le",  "liǎo", "the completion particle (我吃完了), not 了 = to finish"],
    ["少", "shǎo", "shào", "few (水很少), not 少 = young as in 少年"],
    ["地", "dì",  "de",   "ground (花在地上), not the adverbial particle"],
    ["的", "de",  "dì",   "the possessive (爸爸的车), not 的 as in 目的"],
    ["兴", "xìng", "xīng", "glad (高兴), not 兴 = to prosper"],
    ["乐", "lè",  "yuè",  "happy (快乐), not 乐 = music as in 音乐"],
    ["中", "zhōng", "zhòng", "middle (中国), not 中 = to hit as in 中奖"],
    ["什", "shén", "shí",  "what (什么), not 什 as in 什锦"],
    ["好", "hǎo", "hào",  "good (你好), not 好 = to be fond of"],
    ["几", "jǐ",  "jī",   "how many (你有几只猫), not 几 as in 几乎"],
    ["大", "dà",  "dài",  "big (这只狗很大), not 大 as in 大夫"],
  ];
  const deck = wcHanzi();
  assert.ok(POLYPHONIC.length >= 10,
    `only ${POLYPHONIC.length} readings pinned — the list is not worth having`);
  for (const [ch, want, other, why] of POLYPHONIC) {
    const card = deck.find((c) => c[0] === ch);
    assert.ok(card, `${ch} is no longer in the deck, so this pin guards nothing`);
    assert.equal(card[3], want,
      `${ch}: the card teaches ${why} — so it is read "${want}", not "${card[3]}"` +
      (card[3] === other ? ` (that is the OTHER word's reading)` : ""));
  }
});

test("Word Cards: a Chinese sentence must teach the sense its card GLOSSES", () => {
  // The back of a card is the ANSWER, and for 中文 the answer is the character's
  // meaning and its reading. A sentence that scans perfectly can still teach the
  // wrong word, which no scan can see — the rhyme-family lesson in a second
  // language, and the reason six sentences were already rewritten by hand.
  //
  // NO MECHANICAL LAW IS AVAILABLE HERE, and the near-misses are why. FOUR cards
  // use their character inside a compound their gloss does not name, and THREE
  // of them are CORRECT: 兔子 means rabbit, 蜂蜜 means honey, 蜜蜂 means bee, and
  // 奶奶 is the first sense 奶's own gloss states. The discriminator is MEANING,
  // not spelling, so a "the gloss must name the compound" scan would flag four
  // and be wrong on three — a fence around the residual, not a law. Those three
  // are named here so nobody "completes the pattern" by rewriting them.
  //
  // These two are restated instead, each with the reason it was wrong:
  const BANNED = [
    // Glossed "cow", with 🐮 on the front — and 牛奶 is MILK, so the sentence
    // demonstrated a different word from the one the card claims. It is the one
    // compound in the deck whose meaning diverges from its card's gloss.
    ["牛", "牛奶", "the card is glossed cow, but 牛奶 is milk"],
    // 口 is not a modern free noun for mouth — that is 嘴. It survives in
    // compounds (门口, 出口) and as a measure word (一口水). It shipped as
    // 我的口很小 by analogy with its four body-part siblings (我的头很大,
    // 我的牙很白, 我的心在跳, 我有两只手) and it is the one where the analogy
    // fails, because those four ARE free nouns and 口 is not. Same bookish-
    // standalone class as the 蜜 -> 蜂蜜 fix.
    ["口", "我的口", "口 alone is not the modern word for mouth (嘴 is)"],
  ];
  const deck = wcHanzi();
  for (const [ch, bad, why] of BANNED) {
    const card = deck.find((c) => c[0] === ch);
    assert.ok(card, `${ch} is no longer in the deck, so this law guards nothing`);
    assert.ok(card[5].indexOf(bad) < 0,
      `${ch}: the sentence "${card[5]}" is back to using ${bad} — ${why}`);
    // …and the positive half, or "teaches the right sense" would be satisfied
    // by a sentence that dropped the character altogether.
    assert.ok(card[5].indexOf(ch) >= 0,
      `${ch}: "${card[5]}" no longer contains the character it teaches`);
  }
});

test("Word Cards: the Chinese characters stay OUT of every English derivation", () => {
  // SIX derivations read WORDS — First Words, the word families, teamWords and
  // so every letter-team and bossy-r deck, the fourteen categories, and "Every
  // word" — and a han character satisfies the rules of none of them. Folding
  // the 120 into WORDS to save an array would have polluted all six at once;
  // keeping them apart is what makes that impossible rather than unlikely.
  const src = read("wordcards.html");
  for (const [w, pic] of wcWords()) {
    assert.doesNotMatch(w, /[一-鿿]/, `"${w}" is a han character sitting in WORDS`);
    assert.ok(typeof pic === "string", `${w} has no picture`);
  }
  const zh = new Set(wcHanzi().map((c) => c[0]));
  assert.ok(zh.size === 120 && wcWords().length > 400, "one of the two decks failed to parse");

  // …and the ONE-WAY rule in code: HANZI is read where its own deck is opened
  // and nowhere else. Comment-stripped, because the block above this array
  // explains the rule using its own name — this repo's most-repeated own goal.
  const bare = src.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
                  .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const uses = (bare.match(/\bHANZI\b/g) || []).length;
  assert.equal(uses, 5,
    `HANZI is referenced ${uses} times; it may only be declared, counted for the WRITING ` +
    "button and handed to writeDeck(), indexed by hzBy and joined to the learned 新字 in hzRows() " +
    "(the ONE reader every Chinese practice game — the 中文 cards, 配对, the pile, 今天, 听一听 — goes through) — a sixth " +
    "derivation reading it is how a han " +
    "character gets into a phonics deck. This count is the weak structural sibling of " +
    "\"the Chinese characters stay OUT of every English derivation\", which is the claim; " +
    "raise it only for a reader that is Chinese-only, and check that test still passes.");
});

test("Word Cards: a matching round cannot hold two answers for one picture", () => {
  // A matching BOARD asks a stricter question of the deck than reading it does.
  // A deck only needs NEIGHBOURS to differ; a board of four needs all SIX of
  // its pairs to, because two cards glossing one idea are two defensible
  // answers for one picture and the game has no way to accept the second.
  //
  // clash() already owned that question — it refuses a shared picture and every
  // declared PAIR — so the board reuses it rather than growing a second
  // ambiguity list next to it. Measured across all 7,140 pairs of the 120,
  // exactly six cases gloss the same idea and were NOT already refused, and
  // they go in PAIRS so the flash deck's adjacency gets the fix too. 蝴/蝶 needs
  // no entry: they share 🦋, which clash() catches by picture, and the picture
  // law next door holds them as a named exemption.
  const src = read("wordcards.html");
  const bare = src.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
                  .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const lit = bare.match(/const PAIRS = ([\s\S]*?\]\];)/);
  assert.ok(lit, "PAIRS could not be parsed — the scan failed open");
  const pairs = new Function("return " + lit[1].slice(0, -1))();
  assert.ok(pairs.length >= 60, `only ${pairs.length} pairs parsed — the scan failed open`);
  const refused = new Set(pairs.flatMap(([a, b]) => [a + "|" + b, b + "|" + a]));

  // Every Chinese entry must name a real card, or it guards nothing (a typo'd
  // pair refuses a character that does not exist and lets the real one through).
  const zh = new Set([...wcHanzi(), ...wcXinzi()].map((c) => c[0]));
  for (const [a, b] of pairs) if (/[一-鿿]/.test(a + b))
    assert.ok(zh.has(a) && zh.has(b), `PAIRS has [${a}, ${b}], which names a character on no card`);
  for (const [a, b] of [["二", "两"], ["小", "少"], ["多", "几"],
                        ["看", "找"], ["来", "出"], ["回", "去"],
                        // and once a learned 新字 can share a board with the 120:
                        // one idea (not, very, can, happy) ...
                        ["不", "没"], ["太", "很"], ["可", "以"], ["会", "以"], ["喜", "乐"], ["喜", "欢"],
                        ["天", "空"], ["地", "土"], ["走", "行"], ["饭", "米"], ["看", "见"],
                        // ... pictures a child could mix up ...
                        ["半", "月"], ["星", "发"], ["他", "人"], ["在", "到"], ["姐", "妹"], ["哥", "弟"],
                        // ... and the halves of one word, which give each other away
                        ["今", "天"], ["打", "开"], ["因", "为"], ["土", "豆"], ["西", "瓜"]])
    assert.ok(refused.has(a + "|" + b),
      `${a} and ${b} gloss the same idea, so a board holding both has two right answers`);

  // …and the round builder asks THAT gate rather than carrying its own. One
  // owner is the whole point: a second list is how the two come to disagree.
  const at = bare.indexOf("function matchRounds(");
  assert.ok(at > 0, "matchRounds() is gone — the board deals its rounds somewhere else now");
  const body = bare.slice(at, bare.indexOf("\n}", at));
  assert.ok(body.length > 80, "fixture: matchRounds' body was not sliced");
  assert.match(body, /clash\(/, "the round builder must ask clash(), not its own rule");
  assert.match(body, /teachingOrder\(list \|\| hzRows\(\)/,
    "a round must be dealt from the seeded order, so the board he comes back to is the one he left");
});

// The page's PURE section — the data and every deck derivation, everything
// above its first DOM read — evaluated in node, so a rule about EVERY round can
// be checked over every round rather than the handful a browser walk reaches.
const wcPure = () => {
  const src = read("wordcards.html");
  const at = src.indexOf("const WORDS = "), end = src.indexOf("const $ = id =>");
  assert.ok(at > 0 && end > at, "the page's pure section could not be found — the scan failed open");
  // UNITS and the known rule live in scripts/hz-units.js, which the page loads
  // first (<script src>), so it is evaluated first here too.
  return new Function("const window = {};\n" + read("scripts/hz-units.js") + "\n" + src.slice(at, end) +
    "; return { WORDS, sounds, firstWords, hearDeck, hearChoices, hearPool, " +
    "HOMOPHONES, HEAR_SKIP, HEAR_CHOICES, editDistance, HANZI, XINZI, xinLessons, " +
    "xinPages, xinFindChoices, xinReviewChoices, xinReviewOrder, xinHello, xinAsk, " +
    "xinBare, xinParts, xinWordMates, XIN_ANCHORS, XIN_AVOID, XIN_SAY_AS, XIN_INK, " +
    "xinGloss, xinDefine, xinEnglish, xinSeeEnglish, XIN_RADICAL_SAY, joinParts, LESSON_MAX, XIN_CHOICES, UNITS, xinWrites, sentPool, sentTiles, SENT_MIN, hzTodayPlan, hzStateOf, hzDayNum, HZ_TODAY_N, HZ_REVIEW, HZ_KNOWN };")();
};

test("Word Cards: a listening round has exactly ONE right answer, and it takes reading to find", () => {
  // Hear it, find it SAYS a word and he taps it from three written words, so a
  // board is only fair if exactly one of them is what he heard: two words that
  // SOUND the same (to/two, be/bee) would be two right answers to a spoken
  // question, and the voice reads a word like "tv" as letters or a guess. It
  // only teaches reading if the wrong words LOOK like the right one — a wrong
  // word that differs in every letter can be found by its first letter alone.
  // Dealt over every round, in node, from the page's own rules.
  const P = wcPure();
  const deck = P.hearDeck(), pool = P.hearPool();
  const words = new Set(P.WORDS.map((w) => w[0]));
  assert.ok(deck.length >= 400, `only ${deck.length} rounds dealt — the ladder is not the whole deck`);
  assert.equal(new Set(deck).size, deck.length, "a word is dealt twice");
  assert.equal(deck.length, pool.length, "the ladder must deal every word in the pool, once");
  for (const [w] of deck) {
    assert.ok(w.length >= 2, `"${w}" is one letter — its spoken form is a guess`);
    assert.ok(!P.HEAR_SKIP.includes(w), `"${w}" is read aloud as letters, so it cannot be a spoken question`);
  }
  // Every exclusion must still name a real card, or it is a dead entry — and
  // a dead entry is how a future card slips past the rule it was written for.
  for (const x of P.HEAR_SKIP) assert.ok(words.has(x), `HEAR_SKIP names "${x}", which is no longer a card — delete the entry`);
  for (const [a, b] of P.HOMOPHONES)
    assert.ok(words.has(a) && words.has(b), `HOMOPHONES pairs ${a}/${b}, and one of them is no longer a card`);

  const alike = new Set(P.HOMOPHONES.flatMap(([a, b]) => [a + "|" + b, b + "|" + a]));
  const pos = new Array(P.HEAR_CHOICES).fill(0);
  for (const [w] of deck) {
    const ch = P.hearChoices(w);
    assert.equal(ch.length, P.HEAR_CHOICES, `${w}: ${ch.length} words on the board`);
    assert.equal(ch.filter((x) => x === w).length, 1, `${w}: the word he hears must be on its board exactly once`);
    assert.equal(new Set(ch).size, ch.length, `${w}: a word appears twice on one board (${ch.join(" / ")})`);
    for (const x of ch) assert.ok(words.has(x), `${w}: "${x}" is not a card`);
    for (let a = 0; a < ch.length; a++) for (let b = a + 1; b < ch.length; b++)
      assert.ok(!alike.has(ch[a] + "|" + ch[b]),
        `${w}: ${ch[a]} and ${ch[b]} SOUND the same, so the spoken question has two right answers`);
    assert.deepEqual(P.hearChoices(w), ch, `${w}: the board must be the same every time he meets the word`);
    pos[ch.indexOf(w)] += 1;
    // …and it takes READING: a short word always shares its board with a word
    // at most two letters away. Measured: 159 of 227 are one letter away.
    if (w.length <= 4) {
      const near = Math.min(...ch.filter((x) => x !== w).map((x) => P.editDistance(x, w)));
      assert.ok(near <= 2,
        `${w}: the nearest wrong word is ${near} letters away (${ch.join(" / ")}), so it can be found without reading it`);
    }
  }
  // POSITION must never answer the question. Measured 174 / 160 / 165.
  for (let k = 0; k < pos.length; k++)
    assert.ok(pos[k] >= deck.length * 0.25,
      `the answer sits in slot ${k + 1} on only ${pos[k]} of ${deck.length} boards`);
});

test("Word Cards: every pair a dictionary says SOUNDS alike is on the page's homophone list", () => {
  // The test above proves the HOMOPHONES list is OBEYED on every board, so it
  // can never see a pair the list forgot — and typed by hand the list forgot
  // one: fairy/ferry, which an American voice says identically, shared a
  // board twice (fairy's and ferry's). The game says the word and he taps it,
  // so both were right answers. So the list is checked against the CMU
  // Pronouncing Dictionary (tests/pronunciations.js): every word the game can
  // speak must have an entry, and every sound-alike pair in the pool must be
  // listed. Together with the test above, no two sound-alikes share a board.
  // Extra pairs are allowed: a merger the dictionary does not record (an
  // accent's cot/caught) is a fair thing to keep apart on purpose.
  const P = wcPure();
  const PRON = require("./pronunciations.js");
  const pool = P.hearPool().map((w) => w[0]);
  // A word said ON ITS OWN carries a primary stress (the "1"). A stressless
  // reading is a weak form of running speech ("are" -> "er") that the page
  // never says, and it would pair "are" with "or" for no reason. The stress
  // marks are then dropped: a spoken question cannot lean on them.
  const said = (w) => new Set((PRON[w] || []).filter((p) => /1/.test(p)).map((p) => p.replace(/\d/g, "")));
  const unchecked = pool.filter((w) => said(w).size === 0);
  assert.deepEqual(unchecked, [],
    `no dictionary entry for ${unchecked.slice(0, 8).join(", ")} — look each word up in the CMU Pronouncing ` +
    `Dictionary and copy its line into tests/pronunciations.js, so nobody has to remember whether it is a homophone`);
  const byPron = new Map();
  for (const w of pool) for (const p of said(w)) byPron.set(p, [...(byPron.get(p) || []), w]);
  const pairs = new Set();
  for (const ws of byPron.values())
    for (let a = 0; a < ws.length; a++) for (let b = a + 1; b < ws.length; b++) pairs.add([ws[a], ws[b]].sort().join("/"));
  // The dictionary must be able to SEE a homophone, or the law passes on
  // nothing. Measured, it finds 6 pairs in the pool (to/two, for/four, be/bee,
  // not/knot, red/read, fairy/ferry); readings that cannot match find 0.
  assert.ok(pairs.size >= 5, `the dictionary found only ${pairs.size} sound-alike pairs in the pool — it failed open`);
  const listed = new Set(P.HOMOPHONES.map((p) => [...p].sort().join("/")));
  const missed = [...pairs].filter((p) => !listed.has(p));
  assert.deepEqual(missed, [],
    `${missed.join(", ")} sound the same but are not in the page's HOMOPHONES, so they can share a listening board`);
});

test("Word Cards: the listening ladder opens on the words he already decodes", () => {
  // His profile: decoding 3- and 4-letter words is MASTERED and sight words are
  // his working edge. So the ladder opens on the First Words deck (confidence
  // first), then the Sight Words, then everything else by how many SOUNDS it
  // has — derived from decks this page already owns, never a hand-written list,
  // so a card added tomorrow lands on its own rung.
  const P = wcPure();
  const deck = P.hearDeck(), first = new Set(P.firstWords());
  const tier = (w) => (first.has(w) ? 0 : w[2] === "sight" ? 1 : 2);
  assert.ok(first.size >= 30, `only ${first.size} First Words — the ladder has no opening`);
  assert.ok(deck.slice(0, first.size).every((w) => first.has(w)),
    `the ladder must open on the ${first.size} First Words, not ${deck.slice(0, 6).map((w) => w[0]).join(" ")}`);
  assert.ok(deck.some((w) => tier(w) === 1) && deck.some((w) => tier(w) === 2), "fixture: a tier is empty");
  for (let k = 1; k < deck.length; k++) {
    const a = deck[k - 1], b = deck[k];
    assert.ok(tier(b) >= tier(a), `${a[0]} → ${b[0]}: the ladder steps back down a tier`);
    if (tier(a) === 2 && tier(b) === 2) {
      const sa = P.sounds(a[0]).length, sb = P.sounds(b[0]).length;
      assert.ok(sb > sa || (sb === sa && b[0].length >= a[0].length),
        `${a[0]} (${sa} sounds) → ${b[0]} (${sb}): past the sight words the ladder must climb by sounds, then length`);
    }
  }
  assert.deepEqual(P.hearDeck().map((w) => w[0]), deck.map((w) => w[0]),
    "the ladder must be the same every time, or a saved place points at a different word");
});

test("Word Cards: every grown-up HOLD on the page is the same gate", () => {
  // Going back to the first round throws away where he got to, so it sits
  // behind a HOLD — the gate RULE 5 names — on both boards now. One owner,
  // holdToAct(), because two copies of four listeners is how two gates come to
  // disagree: one still firing when the finger slides off, say. Derived from
  // the markup, so a third board's ⏮️ is covered the day it lands.
  const bare = read("wordcards.html").replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const ids = [...bare.matchAll(/class="icon hold" id="(\w+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 2, `only ${ids.length} hold buttons found — the scan failed open`);
  assert.equal((bare.match(/function holdToAct\(/g) || []).length, 1, "holdToAct must be declared exactly once");
  for (const id of ids)
    assert.match(bare, new RegExp(`holdToAct\\(\\$\\("${id}"\\)`),
      `#${id} must be wired through holdToAct, the page's one owner of the grown-up gate`);
  assert.equal((bare.match(/holdToAct\(\$\(/g) || []).length, ids.length,
    "every holdToAct call must belong to a hold button in the markup");
});

test("Word Cards: the sound toggle is DERIVED, so a new screen cannot be forgotten", () => {
  // paintSound() looped a hand-written `[soundBtn, $("wsound")]`, which is the
  // population-by-hand class this repo pays for most often — and here the
  // symptom is the quietest kind there is: a third screen's button says "off"
  // while the one piece of state behind it says on, and nothing goes red.
  const src = read("wordcards.html");
  const bare = src.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
                  .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const at = bare.indexOf("function paintSound()");
  assert.ok(at > 0, "paintSound() is gone");
  const body = bare.slice(at, bare.indexOf("\n}", at));
  assert.ok(body.length > 40 && body.length < 500, "fixture: paintSound's body was not sliced");
  assert.match(body, /querySelectorAll\("\.icon\.snd"\)/,
    "paintSound must DERIVE its buttons from the page, never hold a list of them");
  assert.doesNotMatch(body, /\bsoundBtn\b|\$\("\w*sound"\)/,
    "a named toggle inside paintSound is the hand-written list coming back");

  // ONE owner for the state itself. The three screens differ only in what there
  // is to SAY once sound is on, which is why that is the argument — a third
  // copy of the storage write and the repaint is exactly how two of them drift.
  assert.equal((bare.match(/localStorage\.setItem\("wc-sound"/g) || []).length, 2,
    "the sound state has exactly two writers: toggleSound(), and unmute() — the " +
    "deliberate unmute when he ASKS for audio (the word on the writing pad, or " +
    "opening the listening game, whose question is a sound)");
  // DERIVED from the markup, so a fifth screen's toggle is counted without anyone
  // editing a number here — this was the literal 4, which the listening game's
  // own toggle would have turned into a wrong claim.
  const toggles = (bare.match(/class="icon snd"/g) || []).length;
  assert.ok(toggles >= 4, `only ${toggles} sound toggles in the markup — the scan failed open`);
  assert.equal((bare.match(/toggleSound\(/g) || []).length, 1 + toggles,
    `toggleSound is declared once and called by each screen's toggle (${toggles} of them) — ` +
    "a screen that writes the sound state its own way is a second owner");
});

test("Word Cards: every character he WRITES has real stroke-order data", () => {
  // Writing a character in Chinese means writing its strokes in the right
  // ORDER — taught from the first day of school, and a habit that has to be
  // untaught if it is learned wrong. So the writing pad cannot invent this:
  // it reads scripts/hanzi-strokes.js, and a character with no entry there
  // would open a pad that can never be finished.
  const src = read("scripts/hanzi-strokes.js");
  const win = {};
  new Function("window", src)(win);
  const S = win.HANZI_STROKES;
  assert.ok(S && typeof S === "object", "hanzi-strokes.js must set window.HANZI_STROKES");

  // Both Chinese decks: 写字 writes the 120, and 新字 draws the 96 new ones
  // stroke by stroke. A character in either with no entry is a pad that can
  // never finish or a lesson that draws nothing.
  const chars = [...wcHanzi(), ...wcXinzi()].map((r) => r[0]);
  assert.ok(chars.length >= 200, `only ${chars.length} characters parsed — this check would be vacuous`);

  const missing = chars.filter((c) => !S[c]);
  assert.deepEqual(missing, [],
    `these characters are in the deck with no stroke data, so the writing pad could never finish them: ${missing.join(" ")}`);

  // The file is GENERATED from the deck, so it must also hold nothing else: a
  // stray character is 2KB of dead weight shipped to a phone, and a sign the
  // generator and the deck have come apart.
  const extra = Object.keys(S).filter((c) => !chars.includes(c));
  assert.deepEqual(extra, [], `stroke data for characters the deck does not teach: ${extra.join(" ")}`);

  let strokes = 0;
  for (const c of chars) {
    const d = S[c];
    assert.ok(Array.isArray(d.s) && d.s.length, `${c} has no stroke outlines`);
    // One median per outline, or the pad hints at a stroke it cannot judge.
    assert.equal(d.m.length, d.s.length,
      `${c} has ${d.s.length} outlines and ${d.m.length} centre-lines — the pad hints from m and inks from s, so they must pair`);
    for (let k = 0; k < d.s.length; k++) {
      assert.match(d.s[k], /^M[\s\d]/, `${c} stroke ${k + 1} is not an SVG path`);
      assert.ok(d.m[k].length >= 1, `${c} stroke ${k + 1} has an empty centre-line`);
      for (const pt of d.m[k]) {
        assert.ok(Array.isArray(pt) && pt.length === 2 && pt.every((n) => Number.isFinite(n)),
          `${c} stroke ${k + 1} has a malformed point ${JSON.stringify(pt)}`);
        // The data is authored in a 1024 box with y running UPWARD and a little
        // overshoot at the edges. A point far outside it means the file was
        // re-derived under a different convention and every hint would be off
        // the pad — the two-coordinate-spaces trap, one file over.
        assert.ok(pt[0] >= -300 && pt[0] <= 1324 && pt[1] >= -300 && pt[1] <= 1324,
          `${c} stroke ${k + 1} has a point outside the 1024 box: ${JSON.stringify(pt)}`);
      }
    }
    strokes += d.s.length;
  }
  assert.ok(strokes >= 600, `only ${strokes} strokes across the deck — the parse looks wrong`);
});

test("Word Cards: the say-it button's glyph is none of the deck's own pictures", () => {
  // 👂 and 👄 are BOTH pictures in this very deck — 听 (listen) and 口 (mouth) —
  // so either one as the say-it control would sit TWICE in the same row, once as
  // the answer and once as the button, which is the tile-icon law. That is live
  // rather than hypothetical: the ear was the first draft and only checking all
  // 120 pictures caught it. 🔊 is free as a picture and collides with the sound
  // toggle's own ON state instead, so the screen's other controls are checked
  // too. The comparison is wcSkel, this page's ONE definition of "these two
  // pictures are the same thing", rather than a second spelling of it.
  //
  // It walks EVERY say-it glyph, not the first: the listening game carries one
  // too, and its tile shows an ENGLISH card's picture as its reward — the "ear"
  // card's is 👂 — so it is checked against both decks' pictures. So is
  // 新字's 🇺🇸, the button that says a character's meaning in English: it sits
  // under each lesson character's own picture, so it is checked against all
  // three decks — and so is its twin on the 中文 cards, which sits under the
  // card that shows a character's picture.
  const src = read("wordcards.html");
  const ent = (t) => t.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).trim();
  // (the last card's button is written by the script, so its mark is in \\uXXXX: a ⭐ there told him what "star" is)
  const says = [...src.matchAll(/<span class="wear"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => ent(m[1]).replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
  assert.ok(says.length >= 4,
    `the writing pad, the listening game and both English buttons each carry a say-it glyph (saw ${says.length})`);

  const cards = [...wcHanzi(), ...wcXinzi(), ...wcWords()];
  assert.ok(cards.length > 700, `only ${cards.length} cards read — this clause would be vacuous`);

  // …and not either face of the sound toggle, the show-stroke button or the
  // grown-up's ⏮️, which sit on the same screens. The toggle's ON face lives in
  // paintSound, not the markup, so a scan that read only the HTML would miss
  // exactly the 🔊 case.
  const tog = src.match(/b\.innerHTML = soundOn \? "([^"]+)" : "([^"]+)";/);
  assert.ok(tog, "the sound toggle's two faces must be readable from paintSound");
  const show = src.match(/id="wshow"[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(show, "the show-stroke button must be readable");
  const holds = [...src.matchAll(/class="icon hold"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => ent(m[1]));
  assert.ok(holds.length >= 2, `both boards' grown-up ⏮️ must be readable (saw ${holds.length})`);
  const others = [ent(tog[1]), ent(tog[2]), ent(show[1]), ...holds];

  for (const g of says) {
    const say = wcSkel(g);
    assert.ok(say.length, `a say-it glyph did not parse: ${JSON.stringify(g)}`);
    const clash = cards.filter((c) => wcSkel(c[1]) === say).map((c) => c[0] + " " + c[1]);
    assert.deepEqual(clash, [],
      `a say-it button wears ${g}, which is also the card picture for ${clash.join(", ")} — on that card it appears twice, once as the answer and once as the control`);
    const dup = others.filter((o) => wcSkel(o) === say);
    assert.deepEqual(dup, [],
      `a say-it button wears ${g}, which is already a control on the same screen (${dup.join(" ")})`);
  }
});

test("Word Cards: the stroke data ships with the licence it is used under", () => {
  // It is a 120-character subset of an open dataset, not something this repo
  // authored, and the licence it arrives under requires the notice to travel
  // with it. A data file whose provenance is only in a commit message is a
  // licence obligation nobody can see.
  const lic = read("ARPHICPL.TXT");
  assert.ok(lic.length > 3000, `ARPHICPL.TXT is only ${lic.length} bytes — that is not the licence`);
  assert.match(lic, /ARPHIC PUBLIC LICENSE/, "ARPHICPL.TXT must be the Arphic Public License");

  const head = read("scripts/hanzi-strokes.js").slice(0, 2500);
  for (const claim of ["ARPHICPL.TXT", "hanzi-writer-data", "makemeahanzi", "ARPHIC PUBLIC LICENSE"]) {
    assert.ok(head.includes(claim),
      `the stroke data's header must name ${claim} — provenance that lives only in a commit message is invisible to anyone reading the file`);
  }
});

test("SHIP: a picture's address says which picture it is wherever it is written, so a sheet drawn again is never an old one read with new numbers", () => {
  // scripts ask JoshToys.dated(); a stylesheet writes the token itself
  const code = (f) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  let n = 0;
  for (const f of ["styles/main.css", "styles/td.css"]) for (const m of read(f).matchAll(/url\(["']?(?!data:|#)([^"')]+)/g)) { n++; assert.match(m[1], /^\.\.\/assets\/[\w/-]+\.(webp|jpg|png)\?v=__BUILD__$/, f + ": " + m[1]); }
  assert.ok(n >= 10, "only " + n + " pictures in the stylesheets");
  for (const f of SCRIPTS) for (const m of code(f).matchAll(/["'`]assets\/[\w-]+\/["'`]/g)) {
    const at = code(f).slice(Math.max(0, m.index - 60), m.index);
    assert.ok(/dated\($/.test(at.trimEnd()) || (f === "scripts/toys.js" && /const DIR = $/.test(at)), f + " writes a picture's address without its build: …" + at.slice(-40) + m[0]);
  }
});

test("SHIP: every picture is stamped with what is in it, so an update fetches only the pictures that changed and nothing old is kept under a new stamp", () => {
  const P = require("../scripts/pics.js"), S = require("../tools/pic-stamp.js");
  assert.deepEqual(P, S.stamps(), "scripts/pics.js is out of date: run `node tools/pic-stamp.js`");
  assert.equal(read("scripts/pics.js"), S.source(P), "…and nobody types in it by hand");
  assert.ok(Object.keys(P).length > 240 && Object.values(P).every((h) => /^[0-9a-f]{12}$/.test(h)));
  // both pages know the stamps before toys.js asks for its first picture
  for (const f of PAGES) assert.match(read(f), /pics\.js\?v=__BUILD__"[^\n]*\n[^\n]*scripts\/toys\.js/, f);
  // …and on the front page it is third in line, not after sixty scripts (4.8MB of them): on a phone's signal
  // the doors showed their old emojis for two and a half seconds
  assert.deepEqual([...read("index.html").matchAll(/<script src="scripts\/([\w-]+)\.js/g)].slice(0, 3).map((m) => m[1]), ["pics", "seek-pics", "toys"]);
  // sw.js: one by one and apart from CORE (whose addAll is all or nothing), on a shelf a new build does not clear
  const sw = read("sw.js").replace(/^\s*\/\/.*$/gm, "");
  assert.match(sw, /cache\.addAll\(CORE\.map\(asShipped\)\)\.catch\(\(\) => \{\}\)\)\.then\(stock\)\.then\(tidy\)/, "the scripts first, and never lost to a picture");
  assert.match(sw, /k !== CACHE && k !== SHELF/, "a new build keeps the shelf");
  assert.ok(!/assets\/(toys|puzzles|poopa)/.test(/const CORE = \[([\s\S]*?)\n\];/.exec(sw)[1]), "no picture in CORE");
  assert.equal((sw.match(/shelf\.put\(/g) || []).length, 1, "one way onto the shelf: keep(), which checks the picture is the one its stamp says");
});

test("SHIP: after an update the phone fetches the new pictures THREE at a time, what the menus wear first, so the one he is waiting for is never last of 250", async () => {
  // All of them were asked for at once, and shared the line with the picture on the screen:
  // for as long as that took, the old drawings stood in ("I still see the old artwork flash").
  const PICS = require("../scripts/pics.js"), asked = [], stored = new Set(["https://x.test/g/assets/toys/truck.webp?h=" + PICS["assets/toys/truck.webp"]]);
  let now = 0, most = 0, install;
  const shelf = { match: async (at) => (stored.has(at) ? {} : undefined), put: async () => {}, keys: async () => [], delete: async () => {} };
  const self = { JoshPics: PICS, registration: { scope: "https://x.test/g/" }, location: { origin: "https://x.test" }, skipWaiting() {}, clients: { claim() {} }, addEventListener(k, fn) { if (k === "install") install = fn; } };
  const box = { self, importScripts() {}, URL, Request: function (u) { this.url = u; }, Response, Uint8Array, Promise, Object, Array, Set, crypto: globalThis.crypto, setTimeout,
    caches: { open: async (n) => (n === "josh-pictures" ? shelf : { addAll: async () => {} }), keys: async () => [], delete: async () => {}, match: async () => undefined },
    fetch: async (u, o) => { asked.push([String(u), (o || {}).priority]); now += 1; most = Math.max(most, now); await new Promise((ok) => setTimeout(ok, 1)); now -= 1; if (asked.length === 9) throw new Error("a dropped request"); return new Response("x", { status: 200 }); } };
  require("node:vm").runInNewContext(read("sw.js"), box);
  let done; install({ waitUntil: (q) => { done = q; } }); await done;
  const names = asked.map(([u]) => /assets\/([^?]+)/.exec(u)[1]);
  assert.equal(names.length, Object.keys(PICS).length - 1, "every picture but the one the phone had (and one lost request stops nothing)");
  assert.equal(most, 3, "at most three at once");
  assert.ok(asked.every(([, p]) => p === "low"), "…and none of them ahead of the page's own");
  const last = Math.max(...names.map((n, i) => (/toys\/(front|home|hub|games|tl-)/.test(n) ? i : -1))), room = names.findIndex((n) => /toys\/[\w-]+\.jpg/.test(n)), toy = names.findIndex((n) => /toys\/(egg|croc)\.webp/.test(n));
  assert.ok(last < room && room < toy, "the menus', then the rooms, then the games': " + [last, room, toy]);
});

test("SHIP: every file that carries __BUILD__ is one the deploy rewrites", () => {
  // __BUILD__ is rewritten to the commit SHA at deploy time, and that is what
  // cache-busts an asset. A file that carries the token and is NOT in the sed
  // list ships the literal string: the asset is never busted, and RULE 6 calls
  // a stale cache the worst class of bug on a site like this. Derived, so a
  // third page or a versioned stylesheet is covered the day it lands.
  const fsx = require("node:fs");
  const shipped = [];
  for (const f of fsx.readdirSync(root)) if (/\.(html|js|webmanifest)$/.test(f)) shipped.push(f);
  for (const d of ["scripts", "styles"]) {
    for (const f of fsx.readdirSync(path.join(root, d))) if (/\.(js|css)$/.test(f)) shipped.push(`${d}/${f}`);
  }
  assert.ok(shipped.length >= 25, `only ${shipped.length} shipped files walked — this check would be vacuous`);

  const carries = shipped.filter((f) => read(f).includes("__BUILD__"));
  assert.ok(carries.length >= 2, `only ${carries.length} files carry __BUILD__ — the scan looks broken`);

  const yml = read(".github/workflows/deploy.yml");
  const sed = yml.match(/sed -i "s\/__BUILD__\/\$\{GITHUB_SHA::8\}\/g"([^\n]*)/);
  assert.ok(sed, "deploy.yml must carry the __BUILD__ rewrite step");
  const rewritten = sed[1].trim().split(/\s+/).filter(Boolean);
  for (const f of carries) {
    assert.ok(rewritten.includes(f),
      `${f} carries __BUILD__ but the deploy never rewrites it — it would ship the literal token and never cache-bust`);
  }
});

test("Word Cards: the writing ladder is DERIVED from the stroke count, not a list", () => {
  // 一 is one stroke and 蝴 is fifteen, so the printed table order would put a
  // 15-stroke character in front of a four-year-old on card ten. The ladder
  // that fixes that must come from the data: a hand-written order is the
  // "a list that outlives its contents" class, and it would go stale the first
  // time the deck changed.
  const page = read("wordcards.html");
  const fn = page.match(/function writeDeck\(\)\{[\s\S]*?\n\}/);
  assert.ok(fn, "wordcards.html must define writeDeck()");
  assert.match(fn[0], /strokesOf/,
    "the writing ladder must sort by the stroke COUNT — anything else is a hand-written order pretending to be derived");
  assert.match(fn[0], /HANZI\b/,
    "the writing ladder must be built from HANZI, so a character cannot be in one deck and missing from the other");
  // A tie has to keep the table's own order, or the ladder is unstable and a
  // card moves between visits for no reason the player can see.
  assert.match(fn[0], /\|\|\s*a\[1\]\s*-\s*b\[1\]/,
    "ties must fall back to the printed table's index, or the ladder is not stable");
});

test("Word Cards: simplified Chinese is asked for BY NAME, never inherited", () => {
  // This page's own family opens `ui-rounded, "SF Pro Rounded", "Hiragino Maru
  // Gothic ProN"`, and Hiragino Maru Gothic is a JAPANESE face sitting BEFORE
  // system-ui. So every han codepoint it covers would have rendered in Japanese
  // forms — 花, 海, 直 and 兔 all differ — while the simplified-only ones it does
  // not cover (车 门 鸟 马 红 绿 蓝) fell through it to whatever came next.
  //
  // This is the STRUCTURAL half: the face is declared and the JS marks the
  // language. What each element actually COMPUTES to is driven in e2e, because
  // a declaration proves nothing about which rule wins the cascade.
  const src = read("wordcards.html");
  const face = src.match(/--hz-face:\s*([^;]+);/);
  assert.ok(face, "the page declares no Simplified Chinese face, so han text inherits a Japanese one");
  const first = face[1].split(",")[0].replace(/"/g, "").trim();
  assert.ok(/\b(SC|GB|CN)\b/.test(first) || /PingFang|Heiti|YaHei/.test(first),
    `the first family in --hz-face is "${first}", which is not a Simplified Chinese face`);
  assert.doesNotMatch(face[1], /Hiragino Maru Gothic|Hiragino Kaku Gothic|Yu Gothic|Meiryo/,
    "--hz-face names a JAPANESE face — that is the defect it exists to avoid");
  // …and the language travels with the text, which is what gives VoiceOver a
  // Chinese voice on it as well as the right glyphs.
  assert.match(src, /setAttribute\("lang", "zh-CN"\)/,
    "nothing marks the character as Chinese, so the platform has to guess the script");
  assert.match(src, /u\.lang = lang \|\| "en-US"/,
    "speak() no longer takes a language, so a Chinese line is read with an English voice");
});

// ---------- 新字: the characters he has never seen ----------
const hanOf = (s) => [...s].filter((x) => /[一-鿿]/.test(x));

// The owner's photo — LingoAce 拓展版 认写字表, L1 units 1-8 — TRANSCRIBED
// here rather than derived from the page: a character that drifts out of the
// data needs something to disagree with. Per unit, [会认 (recognise), 会写
// (write)], in the order printed.
const L1 = [
  ["一二三四五人六七八个我九十几岁你好喜欢是小兔虫", "一二三八人六十七小"],
  ["爸妈哥了山水爷奶画鸟猫很大这家妹的喜有弟姐爱", "四五了山水大个"],
  ["太阳月石也风雨雪因为出来星云天空里住白飞上下头两", "月风雨云出天白上下"],
  ["只什么鸡鸭说蓝黑红色会可以马不黄彩羽毛吗在羊尖牙鱼", "只什么飞虫毛不羊在"],
  // Unit 5 as the owner re-sent it (2026-12): 后, 从 and 又 stand where the
  // first photo had 们, 要 and 去.
  ["玩和牛动为日看见后半从又打还他到海边穿衣今晚开心起", "牛也日半去衣开心"],
  ["吃都饿香土豆瓜米果种树长多最气高种子没早中午喝肉", "今吃土米长子气早中"],
  ["学生课校点分文书饭唱同狗本草第带给写字手发灯光", "点生分文本书百字手光"],
  ["春听绿花甜冷热夏冬现过节做秋火走行动西房谁朵金叶", "听花冬火秋走朵叶"],
];

test("Word Cards: a 新字 lesson asks him to WRITE exactly the characters his class asks him to write", () => {
  // The class's table has two rows per unit: 会认 (recognise) and 会写 (write).
  // A lesson teaches every new character to READ, and asks him to write only
  // the ones on a 会写 row — the class's own line, read off the transcription
  // above rather than the page, so the page's UNITS cannot drift and agree with
  // itself. 也 is the case that proves "any 会写 row": recognised in unit 3,
  // written in unit 5.
  const P = wcPure();
  const writes = new Set(L1.map(([, w]) => w).join(""));
  const deck = P.XINZI;
  assert.equal(deck.length, 98, "fixture: the 新字 deck did not parse");
  const asked = deck.filter((c) => P.xinWrites(c)).map((c) => c[0]);
  for (const c of deck)
    assert.equal(P.xinWrites(c), writes.has(c[0]),
      `${c[0]}: the lesson ${P.xinWrites(c) ? "asks him to write it" : "skips writing it"}, but it is ${writes.has(c[0]) ? "" : "not "}on a 会写 row`);
  // The size, counted off the photo, so a predicate that quietly asked for every
  // character (or none) cannot pass by agreeing with a mirror of itself.
  assert.equal(asked.length, 24, `${asked.length} new characters are written in their lessons, not 24: ${asked.join("")}`);
  assert.ok(asked.includes("也"), "也 is recognised in unit 3 and written in unit 5 — it must be written");
  // Every one of them must be writable on the pad: its strokes ship.
  const strokes = read("scripts/hanzi-strokes.js");
  for (const ch of asked) assert.ok(strokes.includes(JSON.stringify(ch) + ":{s:"),
    `${ch} is written in its lesson but has no strokes on the pad`);
});

test("Word Cards: 新字 is the owner's L1 list, less the 120 he already reads", () => {
  // The owner's photo — LingoAce 拓展版 认写字表, L1 units 1-8 — TRANSCRIBED
  // rather than derived from the deck, for the reason the 第2级 table test
  // gives: a character that drifts out of the data needs something to disagree
  // with. Per unit, [会认 (recognise), 会写 (write)], in the order printed.
  // The transcription's own arithmetic, counted off the photo box by box, or a
  // dropped character would quietly move the bar it is compared against.
  const RECOGNISE = [23, 22, 24, 25, 25, 24, 23, 24], WRITE = [9, 7, 9, 9, 8, 9, 10, 8];
  L1.forEach(([r, w], k) => {
    assert.equal([...r].length, RECOGNISE[k], `unit ${k + 1}'s 会认 row is ${[...r].length} boxes; the photo shows ${RECOGNISE[k]}`);
    assert.equal([...w].length, WRITE[k], `unit ${k + 1}'s 会写 row is ${[...w].length} boxes; the photo shows ${WRITE[k]}`);
  });

  // A character belongs to the unit that FIRST has it: 也 is recognised in
  // unit 3 and written in unit 5, and 百 is only ever on a 会写 row.
  const first = new Map();
  L1.forEach(([r, w], k) => { for (const ch of r + w) if (!first.has(ch)) first.set(ch, k + 1); });
  const known = new Set(wcHanzi().map((c) => c[0]));
  assert.equal(known.size, 120, "the 中文 deck did not parse, so the dedupe would be vacuous");
  // 们 and 要 were on unit 5 of the FIRST photo and are not on the second. He
  // may already have learned them, and both are among the commonest characters
  // in Chinese, so they are KEPT — named here, so a third one cannot ride along
  // unnoticed, and each must still be off the list (or it would not be "kept").
  const KEPT = { 们: 5, 要: 5 };
  for (const ch of Object.keys(KEPT))
    assert.ok(!first.has(ch), `${ch} is back on the owner's list, so it is no longer a kept extra — drop it from KEPT`);
  for (const [ch, u] of Object.entries(KEPT)) first.set(ch, u);
  const netNew = [...first.keys()].filter((ch) => !known.has(ch));
  assert.equal(netNew.length, 98, `the list less the 中文 cards, plus the kept two, is ${netNew.length} characters, not 98`);

  // Row by row FIRST, so each way of being wrong names itself: a character he
  // already reads, one the list does not have, one filed under the wrong unit.
  // The set comparison after them is then only what they cannot see — a
  // character the list has and no row teaches.
  const deck = wcXinzi();
  const have = deck.map((c) => c[0]);
  for (const c of deck) {
    assert.ok(!known.has(c[0]), `${c[0]} is already on the 中文 cards — he has met it, so it is not NEW`);
    assert.ok(first.has(c[0]), `${c[0]} is not on the owner's list at all`);
    assert.equal(c[7], first.get(c[0]),
      `${c[0]} is filed under unit ${c[7]}, but the list first has it in unit ${first.get(c[0])}`);
  }
  assert.equal(new Set(have).size, have.length, "a new character is on two rows");
  assert.deepEqual([...have].sort(), [...netNew].sort(),
    "新字 is not exactly the owner's list less the characters already on the 中文 cards");
  // …taught in the owner's unit order: nothing from a later unit comes first.
  for (let k = 1; k < deck.length; k++) {
    if (deck[k][7] < deck[k - 1][7])
      assert.fail(`${deck[k][0]} (unit ${deck[k][7]}) is taught after ${deck[k - 1][0]} (unit ${deck[k - 1][7]})`);
  }
});

test("Word Cards: every 新字 row carries all ten of its parts, in the right script", () => {
  const deck = wcXinzi();
  assert.equal(deck.length, 98, `only ${deck.length} rows — the parse failed open`);
  // A story's length by kind: [kind, zh, en], or [kind, layout, parts, zh, en].
  const STORY = { pic: 3, word: 3, parts: 5 };
  for (const c of deck) {
    assert.ok(Array.isArray(c) && c.length === 10,
      `not [character, picture, "xin", pinyin, meaning, sentence, translation, unit, word, story]: ${JSON.stringify(c)}`);
    const [ch, pic, cat, py, gloss, sent, tr, unit, word, story] = c;
    assert.ok(/^[一-鿿]$/.test(ch), `"${ch}" is not a single han character`);
    assert.ok(typeof pic === "string" && pic && !/[一-鿿a-z]/i.test(pic), `${ch}: "${pic}" is not a picture`);
    assert.equal(cat, "xin", `${ch} is not filed under xin`);
    assert.match(py, /^[a-züĀ-ǿà-ü]+$/i, `${ch}: "${py}" is not pinyin`);
    assert.match(gloss, /[a-z]/i, `${ch}: the meaning "${gloss}" has no English in it`);
    assert.match(tr, /[a-z]/i, `${ch}: the translation "${tr}" has no English in it`);
    assert.doesNotMatch(tr, /[一-鿿]/, `${ch}: the translation "${tr}" still has Chinese in it`);
    assert.doesNotMatch(sent, /[a-z0-9]/i, `${ch}: the sentence "${sent}" is not all Chinese`);
    assert.ok(sent.includes(ch), `${ch}: "${sent}" does not contain the character it is meant to show`);
    const n = hanOf(sent).length;
    assert.ok(n >= 2 && n <= 8, `${ch}: "${sent}" is ${n} characters — too long to read at four`);
    assert.ok(Number.isInteger(unit) && unit >= 1 && unit <= 8, `${ch}: unit ${unit} is not one of the list's eight`);
    assert.ok(/^[一-鿿]+$/.test(word) && word.includes(ch), `${ch}: its word "${word}" must be Chinese and contain it`);
    assert.ok(Array.isArray(story) && STORY[story[0]] === story.length,
      `${ch}: ${JSON.stringify(story)} is not a pic, word or parts story`);
    const zh = story[story.length - 2], en = story[story.length - 1];
    // zh is SPOKEN in a Chinese voice, and a latin letter or a digit in it is
    // read as noise; en is the grown-up's line under the character.
    assert.match(zh, /[一-鿿]/, `${ch}: the spoken story "${zh}" has no Chinese in it`);
    assert.doesNotMatch(zh, /[a-z0-9]/i, `${ch}: the spoken story "${zh}" has latin or a digit in it`);
    assert.match(en, /[a-z]/i, `${ch}: the grown-up's line "${en}" has no English in it`);
  }
});

test("Word Cards: a 新字 part really IS that part of the character", () => {
  // The SEE step colours each part of a character to match the piece it names
  // — 鸡 is 又 and a 鸟 he knows — so a part that is not really there teaches
  // something false about how the character is built. All of it is checked
  // against the stroke data the screen draws from:
  //   - the parts PARTITION the character's strokes;
  //   - a named part has as many strokes as that component really has. The
  //     counts are RESTATED here, because the data's own count is the thing
  //     being checked;
  //   - the layout is where those strokes actually are.
  const STROKE_COUNT = {
    一: 1, 丁: 2, 八: 2, 人: 2, 儿: 2, 力: 2, 刀: 2, 十: 2, 又: 2, 几: 2, 亻: 2,
    讠: 2, 冫: 2, 卩: 2, 口: 3, 大: 3, 小: 3, 女: 3, 子: 3, 马: 3, 门: 3, 也: 3,
    扌: 3, 氵: 3, 饣: 3, 宀: 3, 彡: 3, 寸: 3, 辶: 3, 艹: 3, 欠: 4, 云: 4, 日: 4,
    中: 4, 木: 4, 火: 4, 牙: 4, 殳: 4, 户: 4, 方: 4, 灬: 4, 可: 5, 未: 5, 且: 5,
    主: 5, 鸟: 5, 甲: 5, 穴: 5, 禾: 5, 占: 5, 白: 5, 甘: 5, 令: 5, 舌: 6, 执: 6,
    兑: 7, 免: 7, 我: 7, 采: 8, 果: 8, 昌: 8, 隹: 8, 壴: 9, 故: 9,
  };
  const win = {};
  new Function("window", read("scripts/hanzi-strokes.js"))(win);
  const S = win.HANZI_STROKES;
  const ink = wcPure().XIN_INK;
  const rows = wcXinzi().filter((c) => c[9][0] === "parts");
  assert.ok(rows.length >= 40, `only ${rows.length} parts stories parsed — this check would be vacuous`);
  const box = (m, idx) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const k of idx) for (const [x, y] of m[k]) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  const used = new Set();
  for (const c of rows) {
    const ch = c[0], [, layout, parts] = c[9], d = S[ch];
    assert.ok(d, `${ch} has no stroke data to check its parts against`);
    const n = d.s.length;
    assert.ok(["lr", "rl", "tb", "in"].includes(layout), `${ch}: "${layout}" is not a layout`);
    assert.ok(parts.length >= 2 && parts.length <= ink.length,
      `${ch} has ${parts.length} parts, and there are ${ink.length} part colours`);
    const all = parts.flatMap((p) => p[1]).sort((a, b) => a - b);
    assert.deepEqual(all, [...Array(n).keys()],
      `${ch}'s parts do not share out its ${n} strokes exactly once each: ${all.join(",")}`);
    for (const [g, idx] of parts) {
      // A part is written in one go — except inside an enclosure, where the
      // box is closed last (因: 口 is strokes 1, 2 and 6).
      if (layout !== "in")
        for (let k = 1; k < idx.length; k++)
          assert.equal(idx[k], idx[k - 1] + 1, `${ch}: the ${g || "unnamed"} part's strokes are not written in one go`);
      if (!g) continue;
      used.add(g);
      assert.ok(g in STROKE_COUNT, `${ch} names the part ${g} — add its stroke count to this table`);
      assert.equal(idx.length, STROKE_COUNT[g],
        `${ch}: ${g} is ${STROKE_COUNT[g]} strokes, but the row gives it ${idx.length}`);
    }
    assert.ok(parts.some((p) => p[0] || p[2]), `${ch}: no part shows a glyph or a picture, so its SEE step says nothing`);
    const [a, b] = parts.map((p) => box(d.m, p[1]));
    // The data's y axis runs UPWARD, so the top part has the larger y.
    if (layout === "lr") assert.ok(a.cx < b.cx, `${ch}: its first part is not on the LEFT`);
    if (layout === "rl") assert.ok(a.cx > b.cx, `${ch}: its first part is not on the RIGHT`);
    if (layout === "tb") assert.ok(a.cy > b.cy, `${ch}: its first part is not on TOP`);
    if (layout === "in")
      assert.ok(b.x0 >= a.x0 && b.x1 <= a.x1 && b.y0 >= a.y0 && b.y1 <= a.y1,
        `${ch}: its second part is not INSIDE its first`);
  }
  // The table is checked as well as used: an entry nothing names is stale.
  const stale = Object.keys(STROKE_COUNT).filter((g) => !used.has(g));
  assert.deepEqual(stale, [], `stroke counts for parts no row names: ${stale.join(" ")}`);
});

test("Word Cards: everything 新字 SHOWS him to read uses characters he has met", () => {
  // Two things on the screen are for him to READ: the sentence (the READ step)
  // and, for a word story, the word itself (the SEE step). They may only use
  // characters he already knows — the 120 on the 中文 cards and the new ones
  // taught up to and including this one — or the other half of this
  // character's own word when it is taught in the same lesson (喜欢, 因为, 羽毛,
  // 写字, 发光 are each met whole). Everything else is SPOKEN — the story, and
  // the word a character is greeted with — so it may use words he cannot read
  // yet: 毛线 and 唱歌 are heard, never shown.
  const P = wcPure();
  const lessons = P.xinLessons();
  const order = lessons.flat();
  assert.deepEqual(order.map((c) => c[0]), P.XINZI.map((c) => c[0]),
    "the lessons must teach the rows in row order — each row's readability is judged in that order");
  const known = new Set(P.HANZI.map((c) => c[0]));
  assert.equal(known.size, 120, "the 中文 deck did not parse — every row would look unreadable");
  const bad = [];
  let together = 0;
  for (const c of order) {
    known.add(c[0]);
    const lesson = lessons.find((l) => l.includes(c));
    const shown = [["sentence", c[5]]];
    if (c[9][0] === "word") shown.push(["word", c[8]]);
    for (const [what, s] of shown)
      for (const h of hanOf(s)) {
        if (known.has(h)) continue;
        if (c[8].includes(h) && lesson.some((m) => m[0] === h)) { together += 1; continue; }
        bad.push(`${c[0]}'s ${what} "${s}" uses ${h}, which he has not met`);
      }
  }
  assert.deepEqual(bad, [], "a 新字 screen asks him to read a character nobody has taught him");
  assert.ok(together > 0,
    "no sentence leans on a word taught whole — the same-lesson allowance is dead; delete it rather than keep a hole");
});

test("Word Cards: a 新字 lesson is two to four characters, balanced, inside one unit", () => {
  const P = wcPure();
  const lessons = P.xinLessons();
  assert.ok(lessons.length >= 20, `only ${lessons.length} lessons — the split failed open`);
  // The bound is the DESIGN'S — two to four new characters at a time — and it
  // is a literal on purpose: read back from LESSON_MAX it would move with the
  // constant it is checking, and a lesson of eight would pass.
  for (const l of lessons) {
    const name = l.map((c) => c[0]).join("");
    assert.ok(l.length >= 2 && l.length <= 4,
      `the lesson ${name} is ${l.length} characters — one is not a lesson, and more than four is too many to meet at once`);
    assert.equal(new Set(l.map((c) => c[7])).size, 1, `the lesson ${name} crosses a unit`);
  }
  for (const u of new Set(P.XINZI.map((c) => c[7]))) {
    const sizes = lessons.filter((l) => l[0][7] === u).map((l) => l.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1,
      `unit ${u} is split ${sizes.join("/")} — a lesson of two beside one of four is not balanced`);
  }
  // Every lesson is its characters, one page each, then its review.
  const pages = P.xinPages();
  let k = 0;
  lessons.forEach((l, n) => {
    for (const c of l) {
      assert.ok(pages[k].kind === "meet" && pages[k].card === c && pages[k].lesson === n,
        `page ${k + 1} should meet ${c[0]}`);
      k += 1;
    }
    // xinPages() splits the lessons itself, so its arrays are not these ones:
    // compare what they HOLD.
    const name = l.map((c) => c[0]).join("");
    assert.ok(pages[k].kind === "review" && pages[k].lesson === n &&
      (pages[k].cards || []).map((c) => c[0]).join("") === name,
      `page ${k + 1} should review the lesson ${name}`);
    k += 1;
  });
  assert.equal(k, pages.length, "there are pages that belong to no lesson");
});

test("Word Cards: every 新字 board has exactly ONE right answer, and position never gives it away", () => {
  // Dealt over EVERY board in node, from the page's own rules. The FIND step
  // puts the new character beside two he knows well, so the first time he
  // picks it out it is the only stranger there; a REVIEW asks for it among the
  // other new ones. Either way a board is only fair if nothing else on it
  // answers the question.
  const P = wcPure();
  const known = new Set(P.HANZI.map((c) => c[0]));
  for (const a of P.XIN_ANCHORS)
    assert.ok(known.has(a), `${a} is a familiar character on the find boards, but it is not on the 中文 cards`);
  assert.equal(new Set(P.XIN_ANCHORS).size, P.XIN_ANCHORS.length, "an anchor is listed twice");
  // The hand-written avoid table has no dead entries: each names a new
  // character, keeps an ANCHOR away, and does work its word and parts do not.
  for (const [ch, list] of Object.entries(P.XIN_AVOID)) {
    const c = P.XINZI.find((r) => r[0] === ch);
    assert.ok(c, `XIN_AVOID names ${ch}, which is not a new character`);
    for (const a of list) {
      assert.ok(P.XIN_ANCHORS.includes(a), `XIN_AVOID keeps ${a} off ${ch}'s board, but ${a} is not an anchor`);
      assert.ok(!c[8].includes(a) && !P.xinParts(c).includes(a),
        `XIN_AVOID keeps ${a} off ${ch}'s board, but its word or its parts already do — a dead entry`);
    }
  }

  // Two new characters are ONE WORD when either one's word holds the other —
  // 发 lives in 发光, and 学 in 学校. Restated here rather than asked of the
  // page's xinWordMates(), which is the rule this checks: asking it would move
  // with any change to it. The direction that matters on its own is the MATE's
  // word holding this character — 光's own word is 阳光, so only 发's word 发光
  // says the two belong together; the in-its-word check covers the other way.
  const oneWord = (a, b) => a[8].includes(b[0]) || b[8].includes(a[0]);
  const slots = { find: [0, 0, 0], review: [0, 0, 0] };
  const check = (kind, c, b, lesson) => {
    const where = `the ${kind} board for ${c[0]} (${b.join(" ")})`;
    assert.equal(b.length, P.XIN_CHOICES, `${where} is not ${P.XIN_CHOICES} tiles`);
    assert.equal(new Set(b).size, b.length, `${where} shows a character twice`);
    assert.equal(b.filter((x) => x === c[0]).length, 1, `${where} does not hold its answer exactly once`);
    slots[kind][b.indexOf(c[0])] += 1;
    for (const f of b) {
      if (f === c[0]) continue;
      assert.ok(!c[8].includes(f), `${where}: ${f} is in its word ${c[8]}, so it answers the question too`);
      assert.ok(!P.xinParts(c).includes(f), `${where}: ${f} is a part of ${c[0]}, so it answers the question too`);
      const mate = lesson && lesson.find((m) => m[0] === f);
      if (mate) {
        assert.ok(!oneWord(mate, c), `${where}: ${f} and ${c[0]} are one word, so each gives the other away`);
      } else {
        assert.ok(P.XIN_ANCHORS.includes(f), `${where}: ${f} is neither a lesson-mate nor a familiar character`);
        assert.ok(!(P.XIN_AVOID[c[0]] || "").includes(f), `${where}: ${f} is on its avoid list`);
      }
    }
  };
  for (const c of P.XINZI) {
    const b = P.xinFindChoices(c);
    assert.deepEqual(P.xinFindChoices(c), b, `the find board for ${c[0]} must be the same board every time`);
    check("find", c, b, null);
  }
  const lessons = P.xinLessons();
  lessons.forEach((l, n) => {
    const name = l.map((c) => c[0]).join("");
    const asked = P.xinReviewOrder(l, n);
    assert.deepEqual(asked.map((c) => c[0]).sort(), l.map((c) => c[0]).sort(), `the review of ${name} does not ask each character once`);
    assert.ok(asked.some((c, k) => c !== l[k]), `the review of ${name} asks in the order he met them, so position does the remembering`);
    for (const c of l) {
      const b = P.xinReviewChoices(c, l);
      check("review", c, b, l);
      // It tells him apart from the OTHER NEW ones whenever the lesson has any
      // it may use; a familiar character only fills a gap.
      const usable = l.filter((m) => m !== c && !oneWord(m, c)).length;
      const mates = b.filter((f) => f !== c[0] && l.some((m) => m[0] === f)).length;
      assert.equal(mates, Math.min(usable, P.XIN_CHOICES - 1),
        `the review board for ${c[0]} uses ${mates} lesson-mates when ${usable} were there to use`);
    }
  });
  for (const [kind, s] of Object.entries(slots)) {
    const total = s.reduce((x, y) => x + y, 0);
    assert.equal(total, P.XINZI.length, `${total} ${kind} boards dealt, not one per character`);
    s.forEach((v, k) => assert.ok(v >= total * 0.2,
      `the answer is in ${kind} slot ${k + 1} on only ${v} of ${total} boards — position would give it away`));
  }
});

test("Word Cards: every 新字 多音字 is taught — and SAID — in the reading its row gives", () => {
  // The 中文 deck's 多音字 law, for the 96. A character that has two readings
  // must teach the one its word and sentence use.
  const READING = {
    为: "wèi", 还: "hái", 种: "zhòng", 长: "cháng", 发: "fā", 行: "xíng", 都: "dōu",
    和: "hé", 空: "kōng", 分: "fēn", 要: "yào", 色: "sè", 会: "huì", 谁: "shéi",
    石: "shí", 吗: "ma", 给: "gěi", 过: "guò", 打: "dǎ", 同: "tóng", 没: "méi",
    校: "xiào", 节: "jié", 百: "bǎi", 叶: "yè", 见: "jiàn", 说: "shuō", 这: "zhè",
  };
  const P = wcPure();
  const row = (ch) => P.XINZI.find((r) => r[0] === ch);
  for (const [ch, py] of Object.entries(READING)) {
    assert.ok(row(ch), `${ch} is pinned here but is not a new character — a dead pin`);
    assert.equal(row(ch)[3], py, `${ch} must teach ${py}, the reading its word and sentence use — not ${row(ch)[3]}`);
  }
  // A BARE character is one syllable, and a voice reads a polyphone its
  // commonest way, so six are voiced through a homophone that has ONLY the
  // right reading. Each stand-in's reading is restated here, so a later edit
  // cannot map one onto a character that says something else.
  const STAND_IN = { 位: "wèi", 孩: "hái", 众: "zhòng", 兜: "dōu", 常: "cháng", 形: "xíng" };
  const say = Object.entries(P.XIN_SAY_AS);
  assert.ok(say.length >= 6, `only ${say.length} stand-ins — the table failed to parse`);
  for (const [ch, stand] of say) {
    const c = row(ch);
    assert.ok(c, `${ch} is voiced through a stand-in but is not a new character`);
    assert.ok(stand in STAND_IN, `${ch} is voiced as ${stand}, whose reading nobody has checked`);
    assert.equal(STAND_IN[stand], c[3], `${ch} is voiced as ${stand} (${STAND_IN[stand]}), but teaches ${c[3]}`);
    // …and ONLY the bare character: a word or a sentence is said as itself,
    // because there the voice has the context to read it right.
    assert.equal(P.xinBare(c), stand);
    assert.equal(P.xinHello(c), c[8] === ch ? stand : stand + "，" + c[8] + "！");
    assert.ok(c[8] === ch || P.xinAsk(c).includes(c[8]), `the question for ${ch} must name its word ${c[8]}`);
  }
  const plain = P.XINZI.find((r) => !P.XIN_SAY_AS[r[0]]);
  assert.equal(P.xinBare(plain), plain[0], "a character with one reading must be said as itself");
});

test("Word Cards: 新字 and the 中文 cards SAY each character's meaning and sentence in English, and an English voice never reads Chinese", () => {
  // The owner (2026-09): "he's only 4 so he can't even read English yet by
  // himself. He also needs to know the English translation of each word." The
  // meaning and the sentence's translation were English TEXT — the grown-up's
  // lines — so a 🇺🇸 button SAYS them, on 新字 and on the 中文 cards. Both
  // buttons ask the ONE derivation, xinEnglish(), which builds the line from the
  // meaning the screen shows rather than keeping a second copy — so this walks
  // every row of BOTH decks, the 96 and the 120:
  //  - an ENGLISH part is only what an English voice can say: no han (skipped
  //    or read as noise), no tone-marked pinyin, none of the grown-up's
  //    notation ( ) = : ; — a Chinese word goes in its own part, in a Chinese
  //    voice ("西瓜" … "means watermelon");
  //  - the line ends on the translation, exactly as the READ step shows it;
  //  - the meaning is said WHOLE: every English and Chinese word it shows is
  //    heard (a second reading, "(also …)", is the grown-up's and is not), and
  //    nothing is added but "means", so the voice and the screen cannot drift;
  //  - an apostrophe only ever sits INSIDE a word ("Dad's"). The 中文 card for 的
  //    was glossed "'s; of", which passes every clause above and hands an
  //    English voice a bare "'s" — read as a letter, not a meaning. It says
  //    "of; belonging to" now, on the screen and aloud alike.
  const P = wcPure();
  const EN = /^[A-Za-z0-9 ,.!?'-]+$/;
  const LOOSE = /(^|[^A-Za-z])'|'(?![A-Za-z])/;
  const HAN = /[一-鿿]+/g;
  const words = (t) => t.toLowerCase().match(/[a-z']+/g) || [];
  const bad = [];
  const hanIn = {};
  for (const [deck, rows] of [["新字", P.XINZI], ["中文", P.HANZI]]) {
  let han = 0;
  for (const c of rows) {
    const parts = P.xinEnglish(c);
    for (const [t, l] of parts) {
      if (l === "en-US") {
        if (!EN.test(t)) bad.push(`${deck} ${c[0]}: an English voice would be handed "${t}"`);
        else if (LOOSE.test(t)) bad.push(`${deck} ${c[0]}: an English voice would be handed a loose apostrophe in "${t}"`);
      }
      else if (l === "zh-CN") { if (!/^[一-鿿]+$/.test(t)) bad.push(`${deck} ${c[0]}: a Chinese voice would be handed "${t}"`); }
      else bad.push(`${deck} ${c[0]}: a part in "${l}"`);
    }
    const last = parts[parts.length - 1] || ["", ""];
    if (last[1] !== "en-US" || !last[0].endsWith(c[6])) { bad.push(`${deck} ${c[0]} does not end on its translation "${c[6]}"`); continue; }
    const def = parts.slice(0, -1).concat([[last[0].slice(0, -c[6].length), "en-US"]]);
    const saidEn = new Set(def.filter((p) => p[1] === "en-US").flatMap((p) => words(p[0])));
    const saidZh = def.filter((p) => p[1] === "zh-CN").map((p) => p[0]);
    const shown = c[4].replace(/\(also [^)]*\)/g, "");
    const shownEn = new Set(words(shown)), shownZh = shown.match(HAN) || [];
    han += shownZh.length;
    if (!saidZh.length && !words(def.map((p) => p[0]).join(" ")).length)
      bad.push(`${deck} ${c[0]} says its sentence but never what it means`);
    for (const w of shownEn) if (!saidEn.has(w)) bad.push(`${deck} ${c[0]}'s meaning shows "${w}", which is never said`);
    for (const w of shownZh) if (!saidZh.includes(w)) bad.push(`${deck} ${c[0]}'s meaning shows ${w}, which is never said`);
    for (const w of saidEn) if (w !== "means" && !shownEn.has(w)) bad.push(`${deck} ${c[0]} says "${w}", which its meaning does not show`);
    for (const w of saidZh) if (!shownZh.includes(w)) bad.push(`${deck} ${c[0]} says ${w}, which its meaning does not show`);
  }
  hanIn[deck] = han;
  }
  assert.deepEqual(bad, [], "the 🇺🇸 line must say the meaning the screen shows, in a voice that can say it");
  // Floors per deck, because a derivation fails OPEN: a gloss parser that
  // stopped finding the Chinese words would pass every clause above. Measured
  // at 31 and 14.
  assert.ok(hanIn["新字"] >= 25, `only ${hanIn["新字"]} Chinese words in 新字's meanings — the scan failed open`);
  assert.ok(hanIn["中文"] >= 10, `only ${hanIn["中文"]} Chinese words in the 中文 meanings — the scan failed open`);
  // The derivation's shapes, restated literally rather than read back from it.
  const say = (ch) => P.xinEnglish(P.XINZI.find((r) => r[0] === ch));
  assert.deepEqual(say("鸡"), [["chicken. We have a chicken at home.", "en-US"]]);
  assert.deepEqual(say("西"), [["west.", "en-US"], ["西瓜", "zh-CN"], ["means watermelon. The watermelon is sweet.", "en-US"]]);
  assert.deepEqual(say("空"), [["empty.", "en-US"], ["天空", "zh-CN"], ["means sky. The sky is blue.", "en-US"]]);
  assert.deepEqual(say("种"), [["plant. We plant flowers.", "en-US"]], "a second reading is the grown-up's, never said");
  assert.deepEqual(say("住"), [["live, in a place. Grandpa lives in the mountains.", "en-US"]]);
  assert.deepEqual(say("第"), [["第一", "zh-CN"], ["means first.", "en-US"], ["第二", "zh-CN"], ["means second. I came first!", "en-US"]]);
  // …and the 中文 cards, whose rows are a different array with the same fields.
  const card = (ch) => P.xinEnglish(P.HANZI.find((r) => r[0] === ch));
  assert.deepEqual(card("的"), [["of, belonging to. Dad's car.", "en-US"]],
    "的 is said as a meaning, never as a bare 's");
  assert.deepEqual(card("阳"), [["太阳", "zh-CN"], ["means sun. The sun is big.", "en-US"]]);
  assert.deepEqual(card("奶"), [["grandma.", "en-US"], ["牛奶", "zh-CN"], ["means milk. Grandma loves me.", "en-US"]]);
});

test("Word Cards: 新字's SEE step SAYS how each character is built, in voices that can say it", () => {
  // The owner (2026-12): the SEE step's English note — "鸡 = 又 + 鸟: a
  // chicken is a kind of bird" — was the grown-up's text, and he cannot read.
  // The 🇺🇸 button now SAYS it there (xinSeeEnglish). The note mixes two
  // languages and a notation, so this walks all of them:
  //  - an English part is only what an English voice can say: no han, no
  //    tone-marked pinyin (it reads mǎ as letters), none of = + ( ) —;
  //  - a Chinese part is characters and the pauses between them, never a
  //    radical that is not a word on its own (亻 讠 氵 …), and never a bare
  //    多音字 that has a one-reading stand-in (为 is said as 位);
  //  - the note is said WHOLE: every English word it shows (pinyin aside) and
  //    every run of characters is heard, so the voice and the screen cannot
  //    drift.
  const P = wcPure();
  const EN = /^[A-Za-z0-9 ,.!?:;'-]+$/;
  const PINYIN = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;
  const words = (t) => t.toLowerCase().match(/[a-z']+/g) || [];
  const bad = [];
  let han = 0, radicals = 0;
  for (const c of P.XINZI) {
    const note = c[9][c[9].length - 1];
    const parts = P.xinSeeEnglish(c);
    if (!parts.length) { bad.push(`${c[0]}: says nothing`); continue; }
    for (const [t, l] of parts) {
      if (l === "en-US") {
        if (!EN.test(t)) bad.push(`${c[0]}: an English voice would be handed "${t}"`);
      } else if (l === "zh-CN") {
        if (!/^[一-鿿。， ]+$/.test(t)) bad.push(`${c[0]}: a Chinese voice would be handed "${t}"`);
        for (const r of Object.keys(P.XIN_RADICAL_SAY)) if (t.includes(r)) bad.push(`${c[0]}: a Chinese voice would be handed the radical ${r}`);
        for (const run of t.split(/[。， ]+/)) if (P.XIN_SAY_AS[run]) bad.push(`${c[0]}: says ${run} bare, not through ${P.XIN_SAY_AS[run]}`);
      } else bad.push(`${c[0]}: a part in "${l}"`);
    }
    const saidEn = new Set(parts.filter((p) => p[1] === "en-US").flatMap((p) => words(p[0])));
    const saidZh = parts.filter((p) => p[1] === "zh-CN").flatMap((p) => p[0].split(/[。， ]+/)).filter(Boolean);
    for (const w of words(note.split(/\s+/).filter((x) => !PINYIN.test(x)).join(" ")))
      if (!saidEn.has(w)) bad.push(`${c[0]}'s note shows "${w}", which is never said`);
    for (const run of note.match(/[一-鿿]+/g) || []) {
      han++;
      const want = run.length === 1 ? (P.XIN_RADICAL_SAY[run] || P.XIN_SAY_AS[run] || run) : run;
      if (P.XIN_RADICAL_SAY[run]) radicals++;
      if (!saidZh.includes(want)) bad.push(`${c[0]}'s note shows ${run}, which is never said (as ${want})`);
    }
  }
  assert.deepEqual(bad, [], "the SEE step's 🇺🇸 line must say the note the screen shows, in a voice that can say it");
  // Floors, because a derivation fails OPEN. Measured at 217 runs and 16 radicals.
  assert.ok(han >= 170, `only ${han} runs of characters in the notes — the scan failed open`);
  assert.ok(radicals >= 10, `only ${radicals} radicals were rewritten — the radical branch guards nothing`);
  // The shapes, restated literally rather than read back from the derivation.
  const see = (ch) => P.xinSeeEnglish(P.XINZI.find((r) => r[0] === ch));
  assert.deepEqual(see("鸡"), [["鸡", "zh-CN"], ["is", "en-US"], ["又", "zh-CN"], ["and", "en-US"], ["鸟", "zh-CN"],
    ["a chicken is a kind of bird", "en-US"], ["鸟。", "zh-CN"]], "the closing full stop is kept as a pause");
  assert.deepEqual(see("吗"), [["吗", "zh-CN"], ["is", "en-US"], ["口", "zh-CN"], ["mouth and", "en-US"], ["马", "zh-CN"],
    ["it sounds like", "en-US"], ["马", "zh-CN"], ["and asks a question.", "en-US"]], "a pinyin word is dropped, not spelled out");
  assert.deepEqual(see("住"), [["住", "zh-CN"], ["has", "en-US"], ["人", "zh-CN"],
    ["a person on the left: where a person lives.", "en-US"]], "亻 is said as the 人 it comes from");
  assert.deepEqual(see("长"), [["常", "zh-CN"], ["was drawn as an old man with long, long hair.", "en-US"]],
    "a bare 多音字 is said through its stand-in");
});

test("Word Cards: everything the page says goes through ONE speaker", () => {
  // A line can now change language part-way ("西瓜 means watermelon"), so
  // speakParts() queues its parts after ONE cancel and speak() is its one-part
  // case. A second place that builds an utterance is a second set of rules for
  // voice, rate and language — and the copy that forgets the lang tag reads
  // Chinese in an English voice. The cancel must come BEFORE the parts: inside
  // the loop, each part would cut off the one before it and only the last
  // would ever be heard, which a speech STUB cannot see (its cancel is a no-op).
  const bare = read("wordcards.html").replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
                  .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const n = (bare.match(/new SpeechSynthesisUtterance\(/g) || []).length;
  assert.equal(n, 1, `the page builds an utterance in ${n} places — speakParts() is the one owner`);
  const at = bare.indexOf("function speakParts(");
  assert.ok(at > 0, "speakParts() is gone — the page says things some other way now");
  const body = bare.slice(at, bare.indexOf("\nfunction ", at + 10));
  assert.ok(body.length > 100, "fixture: speakParts' body was not sliced");
  assert.match(body, /new SpeechSynthesisUtterance\(/, "the one utterance must be built inside speakParts()");
  const cancel = body.indexOf("speechSynthesis.cancel()"), loop = body.indexOf("for (");
  assert.ok(cancel > 0 && loop > 0, "speakParts() must cancel, then queue its parts");
  assert.ok(cancel < loop, "speakParts() must cancel ONCE, before its parts — inside the loop each part cuts off the last");
});

test("Word Cards: a new character reaches the recall games only through hzRows(), once it is learned", () => {
  // The 中文 cards, 配对 and 听一听 each ask him to RECALL a character, and he
  // cannot recall one he has never been taught. So a 新字 character joins them
  // only once its lesson is FINISHED (the owner, 2026-12: "he needs to practice
  // and master these new characters") — and only through hzRows(), the ONE
  // place that reads the learned list. Any other reader of XINZI is how a
  // character he has never met would end up in a game that tests him on it;
  // the browser test "a 新字 character joins the practice games only once its
  // lesson is finished" drives the behaviour, and this is its structural half.
  const bare = read("wordcards.html").replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
                  .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
  const uses = (bare.match(/\bXINZI\b/g) || []).length;
  assert.equal(uses, 7,
    `XINZI is referenced ${uses} times; it may only be declared, split into lessons by xinLessons() ` +
    "(twice), counted for its own button, indexed by hzBy, checked in xinMetRead() and FILTERED to the " +
    "learned ones in hzRows(). Another reader is how a character he has never been taught ends up in a " +
    "flash card, the writing pad or the matching board.");
  const fn = (name) => {
    const at = bare.indexOf("function " + name + "(");
    assert.ok(at > 0, `${name}() is gone`);
    return bare.slice(at, bare.indexOf("\n}", at));
  };
  assert.match(fn("hzRows"), /XINZI\.filter\([\s\S]*xinMetRead\(\)|xinMetRead\(\)[\s\S]*XINZI\.filter\(/,
    "hzRows() must take only the LEARNED 新字, by reading xinMetRead()");
  assert.match(fn("hzChars"), /hzRows\(\)/, "hzChars() must read hzRows(), or 听一听 and 今天 cannot see a learned character");
  assert.match(bare, /\$\("hanziBtn"\)\.addEventListener\("click", \(\) => start\(hzRows\(\)/,
    "the 中文 button must deal hzRows()");
});

test("Word Cards: 新字 is its own button, under the Chinese games", () => {
  // The owner asked for it as a separate button under the existing Chinese
  // games. It is `.mode` like 写字 and 配对 — it opens its own screen — never
  // `.all`, which two derived test walks read as "opens a card deck".
  const src = read("wordcards.html");
  const at = src.search(/<h2 class="sect"[^>]*>Chinese<\/h2>/);
  assert.ok(at > 0, "the menu has no Chinese section");
  const section = src.slice(at, src.indexOf('<h2 class="sect"', at + 1));
  const buttons = [...section.matchAll(/<button class="([^"]*)" id="([^"]+)"/g)].map((m) => ({ cls: m[1], id: m[2] }));
  const ids = buttons.map((b) => b.id);
  assert.ok(ids.includes("learnBtn"), `the 新字 button is not in the Chinese section (${ids.join(" ")})`);
  for (const other of ["hanziBtn", "writeBtn", "matchBtn"])
    assert.ok(ids.indexOf(other) >= 0 && ids.indexOf(other) < ids.indexOf("learnBtn"),
      `the 新字 button must come after ${other}, under the games he already plays`);
  const cls = buttons.find((b) => b.id === "learnBtn").cls.split(/\s+/);
  assert.ok(cls.includes("mode") && !cls.includes("all"), `the 新字 button is "${cls.join(" ")}", not a .mode button`);
});

test("no test may measure page overflow against window.innerWidth", () => {
  // FOUND BY CHASING A MUTATION THAT PASSED. A deliberately broken layout —
  // `.wrap { min-width: 900px }` on a 390px viewport — sailed through a
  // brand-new "the deck must not scroll sideways" clause. It was not the
  // clause that was weak; it was the QUANTITY.
  //
  // Under `isMobile: true` (which most of this suite's contexts use, because
  // the app is a phone app) Chromium honours the meta-viewport and ZOOMS OUT
  // to fit overflowing content, so `window.innerWidth` follows the LAYOUT
  // width rather than the device. Measured on the fort's own page, in the
  // exact context tests/td.test.js builds, with a 1200px div appended:
  //
  //                     scrollWidth  innerWidth  clientWidth   ovf(inner)  ovf(client)
  //   plain                    1200         390          390         810          810
  //   hasTouch + isMobile      1200        1200          390           0          810
  //
  // So the metric reads ZERO on a page overflowing by 810px, and it does it
  // silently. `document.documentElement.clientWidth` is the device's own
  // width in BOTH cases and cannot be fooled that way.
  //
  // Four SHIPPED assertions were vacuous when this was written — the Word
  // Cards menu and deck (e2e, isMobile) and two in the fort's shared context —
  // and mobile.test.js was already correct at all three of its sites, which is
  // why the 240-game audits were never in doubt. This is the "assert X, not a
  // quantity that correlates with X" law landing on the suite itself.
  const dir = path.join(root, "tests");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".test.js") || f === "helpers.js");
  assert.ok(files.length >= 6, `only ${files.length} test files found — the scan narrowed`);
  const bad = [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), "utf8");
    src.split("\n").forEach((line, k) => {
      // comment-stripped: this very test quotes the banned expression above,
      // and a scan must not count its own documentation.
      const code = line.replace(/\/\/.*$/, "").replace(/\/\*[\s\S]*?\*\//g, "");
      if (/scrollWidth\s*[-<>]=?\s*window\.innerWidth/.test(code) ||
          /window\.innerWidth\s*[-<>]=?\s*[\w.]*scrollWidth/.test(code))
        bad.push(`${f}:${k + 1}  ${line.trim().slice(0, 90)}`);
    });
  }
  assert.deepEqual(bad, [],
    "page overflow must be measured against documentElement.clientWidth — under isMobile the\n" +
    "browser zooms out to fit, so innerWidth follows the overflow and the check reads 0:\n  " +
    bad.join("\n  "));
});

test("🎲 Game Night: every HINT the shell can light is styled — a glow with no CSS teaches nothing", () => {
  // The deep audit of the suite found ⛄ Snowman's `bn-snowman--hint`: the shell
  // added the class, no rule painted it, and (because Snowman was not on the
  // TEACH list either) it was dead twice over. A cue is only a cue if it is
  // drawn, so every `--hint` class the shell emits must have a rule.
  const js = read("scripts/board-main.js"), css = read("styles/main.css");
  const hints = [...new Set(js.match(/\bbn-[a-z0-9_]+--hint\b/g) || [])];
  assert.ok(hints.length >= 15, `fixture: only ${hints.length} hint classes found — the scan went blind`);
  const bare = hints.filter((c) => !new RegExp("\\." + c + "(?![a-z0-9_-])").test(css));
  assert.deepEqual(bare, [], "a hint the shell lights that nothing paints: " + bare.join(", "));
});

// A spoken line is read aloud by a voice that says exactly what it is given, so
// a typo'd doubled word ("every square of it it touches", which shipped in Colour
// Grab's first line) is heard as a stammer. The only doubles allowed are SOUND
// words, and each must still be used, so the list cannot rot into a hole.
test("no spoken line STAMMERS: a doubled word is a sound word or a typo", () => {
  const SOUNDS = ["gobble", "zoom", "beep", "choo", "toot", "la", "scrub"];
  const lines = [];
  const walk = (o, p) => {
    if (typeof o === "string") lines.push([p, o]);
    else if (Array.isArray(o)) o.forEach((x, i) => walk(x, p + "[" + i + "]"));
    else if (o && typeof o === "object") for (const k of Object.keys(o)) walk(o[k], p + "." + k);
  };
  walk(require("../scripts/board-data.js").SAY, "board-data SAY");
  walk(require("../scripts/hole-data.js").SAY, "hole-data SAY");
  walk(content, "content");
  assert.ok(lines.length >= 2000, `fixture: only ${lines.length} lines walked — the scan went blind`);
  const used = new Set(), stammers = [];
  assert.ok(lines.filter(([p]) => /^content\.ANIMALS\[\d+\]\.hi$/.test(p)).length >= 10, "fixture: the animals' own hellos");
  for (const [p, s] of lines) {
    if (/^content\.ANIMALS\[\d+\]\.hi$/.test(p)) continue; // "Woof woof!" is what a dog says
    for (const m of s.matchAll(/\b([A-Za-z]+) \1\b/gi)) {
      const w = m[1].toLowerCase();
      if (SOUNDS.includes(w)) used.add(w); else stammers.push(p + ": " + JSON.stringify(s));
    }
  }
  assert.deepEqual(stammers, [], "a doubled word in a spoken line:\n" + stammers.join("\n"));
  assert.deepEqual(SOUNDS.filter((w) => !used.has(w)), [], "a sound word nothing says any more — drop it from the list");
});

test("guardrail: Game Night marks a lesson as learned through its ONE key — a level-two box teaches its own first game", () => {
  // A level-two box (🐝 Honey Twenty, 🪜 Dice Run, 🚪 Doors to Nine) shares
  // its game with its first level but teaches its OWN first game, under its
  // own key (teachKey). A handler that marks the old literal key —
  // save.intro.ten = true — leaves the new key unmarked for ever, so the
  // first-game glow never switches off: it shipped that way in two boxes.
  const src = read("scripts/board-main.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const literal = src.match(/save\.intro\.[a-z0-9]+\s*=\s*true/g) || [];
  assert.deepEqual(literal, [], "a lesson marked by a literal key, not teachKey(game.board)");
  const keyed = (src.match(/save\.intro\[teachKey\(game\.board\)\]\s*=\s*true/g) || []).length;
  assert.ok(keyed >= 20, "every game marks its lesson through teachKey (saw " + keyed + ")");
});

/* ---------- 📚 Stories: every word is one he can READ ----------
   The books are for a child who decodes short-vowel words and is learning the
   letter teams (JOSH_PROFILE: CVC mastered, digraphs working). A reader that
   slips in a word he has no way to read — "kite", "find", "was" — is a book he
   has to be read TO, which is a different and lesser thing. So every word of
   every title and page is held to a rule, and the rule is stated here as data
   rather than trusted from the author's eye. */
const STORY_ONSETS = ["b","c","d","f","g","h","j","k","l","m","n","p","r","s","t","v","w","y","z",
  "bl","br","cl","cr","dr","fl","fr","gl","gr","pl","pr","sk","sl","sm","sn","sp","st","sw","tr","tw",
  "ch","sh","th","wh","qu","thr"];
const STORY_CODAS = ["b","d","f","g","k","l","m","n","p","s","t","x","z","ll","ss","ff","zz","gg",
  "ck","sh","ch","th","ng","nk","nd","nt","mp","lt","ft","st","sk","sp","lp","lf","pt"];
// Words the shape above admits that a child does NOT read with a short vowel
// (find, cold, ball, push, was…). Conservative on purpose: "lost" is short and
// is refused with "most", because a rule a story must pass may be too strict
// but never too loose.
const STORY_LONG = /(ind|ild|old|olt|ost|all|alk|alf)$/;
const STORY_ODD = new Set(["full","pull","bull","put","push","bush","was","want","wash","what","son","ton","won","from","of"]);
// Bossy R (the deck teaches ar/er/ir/or/ur): a vowel and its r are ONE sound,
// so car, her, bird, fork and fur read like a short-vowel word with that team
// in the middle. Except after w, where ar says "or" (war, warm) and or says
// "er" (word, work, worm) — refused, the conservative way.
const STORY_BOSSY_W = /^w(ar|or)/;
// The vowel teams' OTHER sounds: short oo (book, good, foot), long ow (snow,
// grow, own), and ai that is not "ay" (said, again). Refused, conservatively.
// oa like boat: broad says "aw". ou like house has the most other sounds of
// any team — soup and group (oo), touch and young (u), could (short oo), four
// and your (or), tough and cough, though and through — and its codas are
// limited below, so most of these are refused twice over.
const STORY_TEAM_ODD = /^(says|book|look|cook|hook|took|shook|brook|crook|good|wood|hood|stood|foot|wool|blood|flood|door|floor|poor|said|plaid|again|own|owns|bowl|bowls|blown|grown|shown|flown|sown|known|(sn|gr|sl|sh|bl|fl|gl|kn|thr|cr|st|l|r|t|m|s|b|)ows?|broad|abroad|soup|group|touch|youth|you|your|four|pour|could|would|should|wound|young|tough|rough|cough|though|through|dough)$/;
// The endings ou says /ow/ before (out, loud, round, couch, mouth, house).
const STORY_OU_CODAS = ["t", "d", "nd", "nt", "ch", "th", "se", "ts", "ds", "nds", "nts"];
// ay and oy end a word (day, boy) or take a plural s (days, toys) and nothing
// else; oi sits INSIDE one, before these endings (coin, oil, point, join).
// "says" is ay's one other sound in a child's reading, refused above.
const STORY_OI_CODAS = ["l", "n", "nt", "ls", "ns", "nts"];
function storyDecodable(w) {
  if (STORY_LONG.test(w) || STORY_ODD.has(w)) return false;
  const r = /^([b-df-hj-np-tv-z]*)(ar|er|ir|or|ur)([b-df-hj-np-tv-z]*)$/.exec(w);
  if (r && !STORY_BOSSY_W.test(w)) {
    const [, on, , co] = r;
    if (on && !STORY_ONSETS.includes(on)) return false;
    return !co || STORY_CODAS.includes(co) || ["m", "n", "s", "t", "ch", "st"].includes(co) ||
      (co.length > 1 && co.endsWith("s") && STORY_CODAS.includes(co.slice(0, -1)));
  }
  // One short vowel, or a vowel team the letter-team shelf teaches (ee, oo,
  // oa, ai, ou, ow, igh), each with the ONE sound its deck names: oo like moon, ow
  // like cow. A word whose team says the OTHER sound (book, snow) is refused,
  // because a child applying the deck's sound would read it wrong. A team
  // may end a word with no consonant after it (see, zoo, cow, high) — except
  // ai, oa and ou, which never do.
  if (STORY_TEAM_ODD.test(w)) return false;
  const m = /^([b-df-hj-np-tv-z]*?|qu)(igh|ee|oo|oa|ai|ay|oi|oy|ou|ow|[aeiou])([b-df-hj-np-tv-z]*|se)$/.exec(w);
  if (!m) return false;
  const [, on, nuc, co] = m;
  if (on && !STORY_ONSETS.includes(on)) return false;
  if (!co) return ["ee", "oo", "ow", "igh", "ay", "oy"].includes(nuc);
  if (nuc === "ay" || nuc === "oy") return co === "s";
  if (nuc === "oi") return STORY_OI_CODAS.includes(co);
  if (nuc === "ow") return ["n", "l", "ns", "ls", "nd"].includes(co);
  // "se" (house, mouse) is only ever an ou ending: no other coda list holds it.
  if (nuc === "ou") return STORY_OU_CODAS.includes(co);
  return STORY_CODAS.includes(co) || (co.length > 1 && co.endsWith("s") && STORY_CODAS.includes(co.slice(0, -1)));
}
const wcStories = () => {
  const src = read("wordcards.html");
  const a = src.indexOf("const STORIES = ["), b = src.indexOf("function storyWords");
  assert.ok(a > 0 && b > a, "fixture: STORIES must be found on the page");
  return new Function(src.slice(a, b) + "; return STORIES;")();
};

test("Word Cards 📚 Stories: every word in every book is one he can sound out or a sight word he has", () => {
  // The rule itself, against words whose answer is known — or the law below
  // could pass by accepting everything.
  for (const w of ["cat", "frog", "hill", "chicks", "back", "eggs", "land", "glad", "puff"])
    assert.ok(storyDecodable(w), `the rule must accept "${w}"`);
  for (const w of ["see", "tree", "sheep", "quack", "three", "thanks"])
    assert.ok(storyDecodable(w), `the rule must accept "${w}"`);
  for (const w of ["car", "her", "bird", "fork", "fur", "shark", "first", "twirl", "curls", "torch"])
    assert.ok(storyDecodable(w), `the rule must accept the bossy-r word "${w}"`);
  for (const w of ["war", "warm", "word", "work", "worm", "bear", "heart", "four", "door", "purr"])
    assert.ok(!storyDecodable(w), `the rule must refuse "${w}" (not a plain bossy r)`);
  for (const w of ["kite", "find", "cold", "ball", "push", "was", "hello", "the", "fly", "seat", "sea", "go"])
    assert.ok(!storyDecodable(w), `the rule must refuse "${w}"`);
  // The vowel teams, with the one sound each deck names…
  for (const w of ["moon", "zoo", "spoon", "rain", "snail", "train", "cow", "now", "owl", "brown", "town", "light", "high", "bright"])
    assert.ok(storyDecodable(w), `the rule must accept the vowel-team word "${w}"`);
  // …and never the other sound, which a child using that sound reads wrong.
  for (const w of ["book", "good", "foot", "door", "snow", "grow", "slow", "own", "bowl", "said", "again", "low", "row"])
    assert.ok(!storyDecodable(w), `the rule must refuse "${w}" (the team's other sound, or not a word it makes)`);
  // oa like boat and ou like house…
  for (const w of ["boat", "goat", "coat", "road", "soap", "loaf", "toad", "coach", "oak", "house", "mouse", "out", "shout", "cloud", "proud", "couch", "round", "mouth"])
    assert.ok(storyDecodable(w), `the rule must accept the vowel-team word "${w}"`);
  // …never their other sounds, and never a silent e anywhere but ou's /s/.
  for (const w of ["broad", "soup", "group", "touch", "you", "your", "four", "could", "young", "tough", "boa", "hour", "soul", "rose", "base"])
    assert.ok(!storyDecodable(w), `the rule must refuse "${w}" (the team's other sound, or not a word it makes)`);
  // ay and oy end a word or take an s, oi sits inside one…
  for (const w of ["day", "play", "stay", "days", "yay", "boy", "toy", "toys", "joy", "coin", "oil", "soil", "join", "point", "coins"])
    assert.ok(storyDecodable(w), `the rule must accept the vowel-team word "${w}"`);
  // …and never anything else: ay's other sound, a coda ay/oy never takes, oi at the end.
  for (const w of ["says", "dayt", "boyd", "oink", "oi", "toyk"])
    assert.ok(!storyDecodable(w), `the rule must refuse "${w}" (not a word that team makes)`);

  const sight = new Set(wcWords().filter((c) => c[2] === "sight").map((c) => c[0].toLowerCase()));
  assert.ok(sight.size >= 40, `fixture: only ${sight.size} sight words read`);
  const books = wcStories();
  assert.ok(books.length >= 8, `only ${books.length} books`);
  const lines = [];
  for (const b of books) { lines.push(b.title); for (const pg of b.pages) lines.push(pg[1]); }
  lines.push("The End!");                       // the last page of every book
  const bad = [];
  let n = 0;
  for (const line of lines) for (const raw of line.split(/\s+/)) {
    const w = raw.replace(/[^A-Za-z']/g, "").toLowerCase();
    if (!w) continue;
    n += 1;
    if (sight.has(w) || w === "josh" || storyDecodable(w)) continue;
    bad.push(`"${w}" in "${line}"`);
  }
  assert.ok(n >= 150, `only ${n} words checked — the scan failed open`);
  assert.deepEqual(bad, [], "a word he cannot sound out and has no sight card for");
});

test("Word Cards 📚 Stories: every book is whole, and every page fits two rows of word buttons", () => {
  const books = wcStories();
  const ids = books.map((b) => b.id), titles = books.map((b) => b.title);
  assert.equal(new Set(ids).size, ids.length, "two books share an id (their ⭐ would be shared)");
  assert.equal(new Set(titles).size, titles.length, "two books share a title");
  for (const b of books) {
    assert.ok(/\p{Extended_Pictographic}/u.test(b.cover), `${b.id}: a cover is a picture`);
    assert.ok(b.pages.length >= 4, `${b.id}: a book is at least four pages`);
    for (const [pic, line] of b.pages) {
      assert.ok(/\p{Extended_Pictographic}/u.test(pic), `${b.id}: "${line}" has no picture`);
      // Six words is two rows of buttons at 320px (the browser test measures
      // it); a seventh can push a third row and squeeze the picture to nothing.
      const words = line.split(/\s+/).length;
      assert.ok(words <= 6, `${b.id}: "${line}" is ${words} words — six at most`);
      // A sentence is a sentence: a capital to start, a stop to end.
      assert.ok(/^[A-Z]/.test(line) && /[.!?]$/.test(line), `${b.id}: "${line}" must start with a capital and end with a stop`);
    }
  }
  // A letter-team book teaches its team on EVERY page, or it is not that book.
  const teamBooks = books.filter((b) => b.team);
  assert.ok(teamBooks.length >= 6, `only ${teamBooks.length} letter-team books`);
  // …and only a team the page TEACHES: a book on a team with no deck chip is
  // a book he has no way to practise first. TEAM_LIKE names the deck teams.
  const src = read("wordcards.html");
  const deckTeams = Object.keys(new Function(src.match(/const TEAM_LIKE = (\{[\s\S]*?\});/)[0] + "; return TEAM_LIKE;")());
  assert.ok(deckTeams.length >= 15, `fixture: only ${deckTeams.length} deck teams read`);
  for (const b of teamBooks) assert.ok(deckTeams.includes(b.team), `${b.id}: the team "${b.team}" has no deck to practise it`);
  for (const b of teamBooks) {
    for (const [, line] of b.pages)
      assert.ok(line.toLowerCase().includes(b.team), `${b.id} (${b.team}): "${line}" has no ${b.team} in it`);
  }
  // The count on the menu button is COUNTED, like every count on this page.
  assert.match(read("wordcards.html"), /STORIES\.length \+ " books"/, "the Stories count must be derived");
});

const wcHzStories = () => {
  const src = read("wordcards.html");
  const a = src.indexOf("const HZ_STORIES = ["), b = src.indexOf("function storyWords");
  assert.ok(a > 0 && b > a, "fixture: HZ_STORIES must be found on the page");
  return new Function(src.slice(a, b) + "; return HZ_STORIES;")();
};

// Who and what a word on a page of his little books can be shown by (scripts/story-scenes.js):
// a thing's name there, "dad-*" for Dad in any pose, or a place. A page that names one shows one.
const SHOWN_EN = { dog: "dog dogrun 🐶", pup: "🐕", cat: "cat 🐱 🐈", hen: "hen 🐔", hens: "hen", fox: "fox", pig: "pig", frog: "frog", toad: "frog", duck: "🦆", sheep: "sheep", cow: "cow browncow browncalf", owl: "🦉",
  goat: "goat coatgoat", mouse: "mouse", snail: "🐌", chick: "🐤", chicks: "🐤", fish: "🐟", moth: "🦋", bees: "🐝", bird: "🐦", shark: "🦈", bug: "🐞 🦗 🐛", mom: "mom-*", dad: "dad-*", josh: "josh-*", king: "king-*", girl: "girl-*",
  boy: "boy-*", bus: "🚌", hat: "🎩", jet: "✈ 🛬", sun: "☀", tree: "🌳", moon: "🌕", star: "⭐", train: "🚂", boat: "+boat", ship: "🚢", tub: "+tub", mud: "+mud", log: "+log 🪵", logs: "🪵", quilt: "+quilt josh-bed", whisk: "+whisk", egg: "🥚",
  eggs: "🥚", fern: "🌿", horn: "📯", corn: "🌽", ring: "💍", coin: "🪙", soap: "🧼", fort: "+fort", clock: "🕰", rail: "rail", car: "+opencar", spoon: "🥄", couch: "🛋", loaf: "🍞", box: "📦 +basket", clown: "🤡", herd: "cow", socks: "🧦" };
const SHOWN_ZH = { "猫": "cat blackcat calico", "狗": "dog dogrun", "兔": "bunny bunnyrun", "鸟": "🐦 yellowbird", "鱼": "🐟 🐠", "太阳": "☀", "月亮": "🌙 🌕", "星": "⭐ 🌟", "爸爸": "dad-*", "妈妈": "mom-* 🐟 dog", "爷爷": "gpa-* ✉ +written",
  "奶奶": "gma-* 🏠", "哥哥": "boy-*", "弟弟": "bro-*", "妹妹": "sis-*", "姐姐": "girl-* +paper", "羊": "sheep blacksheep goat", "狼": "wolf", "车": "🚗 🚌 🏎 +opencar", "河马": "hippo", "小马": "horse", "蜂": "🐝 🍯", "蝴蝶": "🦋", "雪人": "⛄",
  "牛": "🥛 cow calf", "鸡": "🐤", "鸭": "🦆", "石头": "🪨 +stones", "西瓜": "🍉", "米饭": "🍚", "土豆": "🥔", "书": "📖 📘 📕 +openbook", "门": "🚪 +gate 🏠", "叶": "goldleaf", "灯": "💡 ✨", "肉": "🍖", "雨衣": "josh-rain bro-rain",
  "种子": "⚫ 🌱", "学校": "🏫", "火": "+hearth", "红花": "🌹", "蓝的": "+blueflower sea" };
const looking = /找 小狗|找 肉/;                         // what he is LOOKING for is not there yet
test("Word Cards 📚 Stories and 读一读: every page is a scene that shows what its words say, as many as they say", () => {
  const S = require("../scripts/story-scenes.js"), INK = require("../scripts/story-ink.js");
  let pages = 0, named = 0; const wrong = [], used = new Set(), at = new Set();
  const ground = new Set(["+stream", "+quilt", "+puddle", "+pen", "+soil", "+mound"]); // what lies along the ground may run on past the edge
  for (const [L, books, shown] of [[S.EN, wcStories(), SHOWN_EN], [S.ZH, wcHzStories(), SHOWN_ZH]]) {
    assert.deepEqual(Object.keys(L).sort(), books.map((b) => b.id).sort(), "a set of scenes for every book, and for no other");
    for (const b of books) {
      assert.equal(L[b.id].length, b.pages.length, b.id + ": a scene for every page");
      b.pages.forEach(([, text], i) => {
        const where = `${b.id} ${i + 1} "${text}"`, q = S.parse(L[b.id][i]), things = q.items.map((x) => x.what);
        pages += 1; at.add(q.place);
        assert.ok(S.PLACES[q.place], where + ": no such place, " + q.place);
        assert.ok(!q.sky || S.SKIES.includes(q.sky), where + ": no such sky, " + q.sky);
        assert.ok(things.length >= 1, where + ": nobody is there");
        for (const it of q.items) {
          used.add(it.what);
          assert.ok(INK[it.what], `${where}: ${it.what} is not in story-ink.js; run tools/story-ink.py`);
          const f = S.frameOf(it), wide = f.ink[2] - f.ink[0], seen = Math.min(100, f.ink[2]) - Math.max(0, f.ink[0]);
          assert.ok(it.h >= 5 && it.h <= 100, `${where}: ${it.what} is ${it.h} tall`);
          assert.ok(ground.has(it.what) || seen >= wide * 0.6, `${where}: ${it.what} is mostly off the side`);
          assert.ok(f.ink[1] >= -4 && (it.what === "+stream" || it.y <= 100), `${where}: ${it.what} runs off the top or the bottom`);
        }
        const words = L === S.EN ? text.toLowerCase().match(/[a-z]+/g) : Object.keys(shown).filter((k) => text.includes(k));
        for (const w of words) {
          if (!shown[w] || looking.test(text)) continue;
          named += 1;
          if (!shown[w].split(" ").some((o) => o === q.place || (o.endsWith("*") ? things.some((x) => x.startsWith(o.slice(0, -1))) : things.includes(o)))) wrong.push(`${where} shows no ${w}: ${L[b.id][i]}`);
        }
        if (L === S.ZH && text.includes("我") && !/^爷爷，/.test(text) && !things.some((x) => x.startsWith("josh-"))) wrong.push(`${where}: he is not in it: ${L[b.id][i]}`);
      });
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(pages >= 530 && named >= 450, `fixture: ${pages} pages and ${named} named things checked`);
  // how many: the number on the page is the number in the picture
  const n = (L, id, p, what) => S.parse(L[id][p - 1]).items.filter((x) => x.what === what).length;
  for (const [id, p, what, k] of [["hens", 1, "hen", 10], ["hens", 2, "hen", 10], ["hens", 2, "🥚", 10], ["hens", 4, "🐤", 10], ["bees", 1, "🐝", 3], ["sheep", 2, "sheep", 10], ["chick", 4, "🍟", 6]]) assert.equal(n(S.EN, id, p, what), k, `${id} ${p}: ${k} ${what}`);
  for (const [id, p, what, k] of [["zh-birds", 1, "🐦", 1], ["zh-birds", 2, "🐦", 2], ["zh-birds", 3, "🐦", 3], ["zh-birds", 4, "🐦", 3], ["zh-birds", 5, "🐦", 3], ["zh-sheep", 2, "sheep", 3], ["zh-five", 1, "🐦", 5], ["zh-five", 2, "🐦", 5], ["zh-five", 3, "🐦", 4], ["zh-five", 4, "🐦", 4], ["zh-five", 5, "🐦", 5], ["zh-u1", 1, "5⃣", 1], ["zh-r2", 2, "2⃣", 1], ["zh-r2b", 2, "3⃣", 1], ["zh-r2d", 1, "7⃣", 1], ["zh-r8", 5, "6⃣", 1]]) assert.equal(n(S.ZH, id, p, what), k, `${id} ${p}: ${k} ${what}`);
  // what the words say about how it looks
  const has = (L, id, p, what) => assert.ok(S.parse(L[id][p - 1]).items.some((x) => x.what === what), `${id} ${p}: ${what}`);
  has(S.EN, "cow", 1, "browncow"); has(S.EN, "goat", 2, "coatgoat"); has(S.ZH, "zh-rabbit", 1, "bunny"); has(S.ZH, "zh-horse", 2, "horse"); has(S.ZH, "zh-r4", 1, "blackcat"); has(S.ZH, "zh-r4c", 3, "yellowbird");
  has(S.ZH, "zh-r8c", 2, "goldleaf"); has(S.ZH, "zh-r4d", 1, "blacksheep"); has(S.ZH, "zh-flowers", 2, "🌹"); has(S.ZH, "zh-flowers", 2, "+blueflower"); has(S.ZH, "zh-r2d", 2, "🏎"); has(S.ZH, "zh-car", 2, "🚗"); has(S.ZH, "zh-kitten", 1, "calico");
  // …and nothing is drawn for nobody
  assert.deepEqual(S.CAST.concat(S.PROPS.map((x) => "+" + x), S.BEASTS).filter((x) => !used.has(x)), [], "every person, prop and animal is in a book");
  assert.deepEqual(Object.keys(S.PLACES).filter((x) => !at.has(x)), [], "every place is in a book");
  assert.deepEqual(Object.keys(INK).filter((x) => !used.has(x)), [], "story-ink.js holds nothing no page uses; run tools/story-ink.py");
});

test("Word Cards: 句子 — every sentence is a fair board: one right order, made of a page he can read", () => {
  // He HEARS a sentence from his 读一读 books and puts its word tiles in order.
  // A board is only fair if the order he heard is the ONLY right one, the tiles
  // do not give it away, and it is a real sentence from a real page. Dealt over
  // every page in node, from the page's own rules.
  const P = wcPure(), books = wcHzStories();
  const pool = P.sentPool(books);
  const pages = books.flatMap((b) => b.pages.map((pg) => [b.id, pg[1]]));
  assert.ok(pages.length >= 100, `fixture: only ${pages.length} book pages read`);
  // Every page is either IN, or out for one of the stated reasons — so a page
  // cannot vanish for a reason nobody wrote down.
  const seen = new Set(), why = { short: 0, and: 0, inner: 0, dup: 0 };
  for (const [, text] of pages) {
    const w = text.split(" "), last = w[w.length - 1].replace(/[。！？]+$/, "");
    const words = w.slice(0, -1).concat(last), key = words.join("");
    const reason = words.length < P.SENT_MIN ? "short" : words.includes("和") ? "and"
      : words.some((x) => /[。！？，]/.test(x)) ? "inner" : seen.has(key) ? "dup" : null;
    if (reason) why[reason]++; else seen.add(key);
    // a duplicate is IN — its first copy is — so only the other reasons keep a page out
    assert.equal(pool.some((st) => st.words.join(" ") === words.join(" ")), reason === null || reason === "dup",
      `"${text}" is ${reason ? "out (" + reason + ")" : "in"} by the stated rules, and the pool disagrees`);
  }
  assert.equal(pool.length, seen.size, `the pool holds ${pool.length} sentences; the stated rules leave ${seen.size}`);
  // Each rule must be doing work, or it is a rule nobody can see fail.
  assert.ok(why.short > 0 && why.and > 0 && why.dup > 0, `fixture: every exclusion must bite on the shipped books ${JSON.stringify(why)}`);
  assert.ok(pool.length >= 55, `only ${pool.length} sentences to build`);
  for (const st of pool) {
    assert.ok(st.words.length >= 3, `"${st.text}" has only ${st.words.length} tiles — a coin toss, not a sentence`);
    assert.ok(!st.words.includes("和"), `"${st.text}" has a 和 tile: its two sides swap and both orders are right`);
    for (const w of st.words) assert.ok(w && !/[。！？，]/.test(w), `"${st.text}": the tile "${w}" carries punctuation, which gives its place away`);
    assert.ok(["。", "！", "？"].includes(st.end), `"${st.text}" ends with "${st.end}"`);
    // the round-trip: the words and the end mark ARE the page, nothing lost or invented
    assert.ok(pages.some(([id, t]) => id === st.book && t === st.words.join(" ") + st.end),
      `"${st.text}" is not a page of ${st.book}`);
    const t = P.sentTiles(st);
    assert.deepEqual(t.slice().sort(), st.words.slice().sort(), `"${st.text}": the tiles are not its words`);
    assert.notDeepEqual(t, st.words, `"${st.text}": the tiles come already in order — solved before he starts`);
    assert.deepEqual(P.sentTiles(st), t, `"${st.text}": the tiles must be the same every time`);
  }
  assert.equal(new Set(pool.map((st) => st.text)).size, pool.length, "the same sentence is in the pool twice");
});

const PUNCT_ALL = /[。！？，\s]/g;
test("Word Cards 📚 读一读: every character is one of his 120, no tile is a bare two-reading character, and every page fits", () => {
  // Reading, not being read to: a character he has no card for is a word he
  // cannot read, so every one must be on the 中文 cards.
  const have = new Set(wcHanzi().map((c) => c[0]));
  assert.ok(have.size >= 100, `fixture: only ${have.size} characters read`);
  // A UNIT book may also use the 新字 of its own unit and earlier ones —
  // never a later unit's, which he cannot have met yet.
  const xin = wcXinzi();
  // A REVIEW book likewise, up to its `review` unit — and never both.
  const haveFor = (b) => { const lim = b.unit || b.review;
    return !lim ? have : new Set([...have, ...xin.filter((r) => r[7] <= lim).map((r) => r[0])]); };
  const books = wcHzStories();
  assert.ok(books.length >= 8, `only ${books.length} Chinese books`);
  const english = wcStories();
  const ids = books.map((b) => b.id).concat(english.map((b) => b.id));
  assert.equal(new Set(ids).size, ids.length, "a Chinese book shares an id with another book (their ⭐ would be shared)");
  const titles = books.map((b) => b.title);
  assert.equal(new Set(titles).size, titles.length, "two Chinese books share a title, so the shelf shows two the same");
  // Two books wearing one picture look like the same book on the shelf.
  const covers = books.map((b) => b.cover);
  assert.deepEqual(covers.filter((c, k) => covers.indexOf(c) !== k), [], "two Chinese books share a cover");
  // He had read every book on his shelf (2026-12-22), so the shelf he can read
  // with no 新字 at all tripled from 11, and the whole list from 23.
  assert.ok(books.filter((b) => !b.unit && !b.review).length >= 33, "the books in the 120 alone must be at least three times the first eleven");
  assert.ok(books.length >= 69, `${books.length} Chinese books — three times the first 23 is 69`);
  // A new book must bring something to READ, not the same pages reshuffled.
  const met = new Set();
  for (const b of books) {
    const own = b.pages.map((q) => q[1].replace(PUNCT_ALL, ""));
    const old = own.filter((t) => met.has(t)).length;
    assert.ok(old <= own.length / 2, `${b.id}: ${old} of ${own.length} pages are in an earlier book`);
    own.forEach((t) => met.add(t));
  }
  // The bare characters a voice may read the wrong way when alone — the same
  // list the 中文 cards pin (只 zhī/zhǐ, 了 le/liǎo, 好 hǎo/hào …).
  const two = ["只", "了", "少", "地", "的", "兴", "乐", "中", "什", "好", "几", "大"];
  const PUNCT = /[。！？，]/g;
  const bad = [], bare = [];
  let chars = 0;
  // 新字 voiced through a stand-in (为 as 位) are two-reading characters too.
  const sayAs = Object.keys(JSON.parse(read("wordcards.html").match(/const XIN_SAY_AS = (\{[^}]*\})/)[1].replace(/(\S+?):/g, '"$1":')));
  assert.ok(sayAs.includes("为"), "fixture: XIN_SAY_AS must be read");
  two.push(...sayAs);
  let cur = have;
  const check = (line, where) => {
    for (const ch of line.replace(PUNCT, "").replace(/\s+/g, "")) {
      chars += 1;
      if (!cur.has(ch)) bad.push(`${ch} in "${line}" (${where})`);
    }
  };
  for (const b of books) {
    cur = haveFor(b);
    check(b.title, b.id + " title");
    assert.ok(/\p{Extended_Pictographic}/u.test(b.cover), `${b.id}: a cover is a picture`);
    assert.ok(b.pages.length >= 4, `${b.id}: a book is at least four pages`);
    assert.ok(/^zh-/.test(b.id), `${b.id}: a Chinese book's id starts zh- so it never meets an English one`);
    for (const [pic, line] of b.pages) {
      check(line, b.id);
      assert.ok(/\p{Extended_Pictographic}/u.test(pic), `${b.id}: "${line}" has no picture`);
      const n = line.replace(PUNCT, "").replace(/\s+/g, "").length;
      assert.ok(n <= 6, `${b.id}: "${line}" is ${n} characters — six at most`);
      assert.ok(/[。！？]$/.test(line), `${b.id}: "${line}" must end with a stop`);
      for (const tile of line.split(/\s+/)) if (two.includes(tile.replace(PUNCT, ""))) bare.push(`${tile} in "${line}" (${b.id})`);
    }
  }
  cur = have;
  check("好了！", "the end page");
  // One book per unit of his class's list, each built ON that unit: it must
  // use at least two of that unit's own new characters, or it teaches nothing new.
  const units = [...new Set(xin.map((r) => r[7]))].sort((a, b) => a - b);
  assert.ok(units.length >= 8, `fixture: only ${units.length} units`);
  assert.deepEqual(books.filter((b) => b.unit).map((b) => b.unit).sort((a, b) => a - b), units, "every unit has exactly one book");
  for (const b of books.filter((x) => x.unit)) {
    const own = new Set([...(b.title + b.pages.map((q) => q[1]).join(""))].filter((h) => xin.some((r) => r[0] === h && r[7] === b.unit)));
    assert.ok(own.size >= 2, `${b.id}: uses only ${own.size} of unit ${b.unit}'s new characters`);
  }
  // A review book reviews: it uses new characters from at least two units,
  // one of them its own last unit, and it is never also a unit book.
  const reviews = books.filter((b) => b.review);
  assert.ok(reviews.length >= 4, `only ${reviews.length} review books`);
  for (const b of reviews) {
    assert.ok(!b.unit, `${b.id}: a review book is not a unit book`);
    const us = new Set([...(b.title + b.pages.map((q) => q[1]).join(""))]
      .map((h) => (xin.find((r) => r[0] === h) || [])[7]).filter(Boolean));
    assert.ok(us.size >= 2 && us.has(b.review), `${b.id}: reviews units ${[...us].join(",")} — needs two, including ${b.review}`);
  }
  assert.ok(chars >= 120, `only ${chars} characters checked — the scan failed open`);
  assert.deepEqual(bad, [], "a character he has no card for");
  assert.deepEqual(bare, [], "a tile that is a bare two-reading character (a voice may read it wrongly alone)");
  // The rule itself, so the two checks above cannot pass by accepting everything.
  assert.ok(!have.has("很") && !have.has("在"), "fixture: 很 and 在 are not his characters — the rule has something to refuse");
  const src = read("wordcards.html");
  assert.match(src, /hzShelf\(\)\.length \+ " books"/, "the 读一读 count must be derived from the books he can read now");
  assert.match(src, /"好了！" : "The End!"/, "the Chinese end page is 好了！, his own two characters");
});

/* ---------- a game's own timer never makes a sound directly ----------
   The framework only HIDES a screen when he leaves, so a raw setTimeout in a
   game keeps running — and one that called JoshAudio.say/tone kept TALKING and
   PLAYING NOTES over whatever screen he went to (Robot Talk, Drum the Word, the
   two drum demos, Team Song's tune). Sound from a timer goes through api.say /
   api.tone, which are silent unless the game is the screen on show. Every
   game file is scanned (derived from the directory), and a timer's body is
   found by matching its parentheses, not by guessing a window of lines. */
test("guardrail: no game's own timer makes a sound with JoshAudio directly (say, tone, noise, play)", () => {
  const files = fs.readdirSync(path.join(root, "scripts")).filter((f) => /^games-.*\.js$/.test(f));
  assert.ok(files.length >= 10, `only ${files.length} game files found — the scan failed open`);
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, a) => a + " ".repeat(m.length - a.length));
  const bad = [];
  let bodies = 0;
  for (const f of files) {
    const src = strip(read("scripts/" + f));
    const re = /\b(setTimeout|setInterval)\s*\(/g;
    let m;
    while ((m = re.exec(src))) {
      let depth = 1, k = re.lastIndex, q = null;
      for (; k < src.length && depth > 0; k += 1) {
        const ch = src[k];
        if (q) { if (ch === "\\") k += 1; else if (ch === q) q = null; continue; }
        if (ch === '"' || ch === "'" || ch === "`") q = ch;
        else if (ch === "(") depth += 1;
        else if (ch === ")") depth -= 1;
      }
      const body = src.slice(re.lastIndex, k);
      bodies += 1;
      if (/\b(A|JoshAudio)\.(say|tone|noise|play)\s*\(|speechSynthesis\.speak/.test(body)) {
        bad.push(`${f}:${src.slice(0, m.index).split("\n").length}`);
      }
    }
  }
  assert.ok(bodies >= 30, `only ${bodies} timers read — the scan failed open`);
  assert.deepEqual(bad, [], "a game timer makes a sound directly — use api.say / api.fx / api.tone, which are silent once he has left");
});

test("guardrail: no SVG arc in the app is too short for its own radius (it would retrace and draw nothing)", () => {
  // The moon in C.SHAPES was `M66 10 A40 40 0 1 0 66 90 A32 32 0 1 1 66 10 Z`:
  // the second arc spans an 80-unit chord with a radius of 32, so the browser
  // scales its radius up to 40 and it retraces the first arc exactly. The
  // crescent had ZERO area: Match the Shadow and Which Piece Fits? showed a
  // blank card, sometimes as the right answer. Every literal path in every
  // script the page loads is walked; an arc whose radius is under half its
  // chord is a shape the author did not draw.
  const bad = [];
  let arcs = 0;
  for (const f of SCRIPTS) {
    if (/hanzi-strokes/.test(f)) continue; // generated stroke outlines, no arcs
    for (const m of read(f).matchAll(/d=\\?"([^"\\]*)/g)) {
      const d = m[1];
      if (!/[Aa]/.test(d) || /[^MmLlHhVvCcSsQqTtAaZz0-9.,\s+eE-]/.test(d)) continue;
      const t = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g);
      let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = "";
      const n = () => +t[i++];
      while (i < t.length) {
        if (/[A-Za-z]/.test(t[i])) cmd = t[i++];
        const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
        const to = (a, b) => { if (rel) { a += x; b += y; } x = a; y = b; };
        if (C === "Z") { x = sx; y = sy; continue; }
        if (C === "M" || C === "L" || C === "T") { to(n(), n()); if (C === "M") { sx = x; sy = y; cmd = rel ? "l" : "L"; } continue; }
        if (C === "H") { const a = n(); x = rel ? x + a : a; continue; }
        if (C === "V") { const a = n(); y = rel ? y + a : a; continue; }
        if (C === "C") { n(); n(); n(); n(); to(n(), n()); continue; }
        if (C === "S" || C === "Q") { n(); n(); to(n(), n()); continue; }
        if (C === "A") {
          const rx = n(), ry = n(); n(); n(); n();
          const fx = x, fy = y; to(n(), n());
          const half = Math.hypot(x - fx, y - fy) / 2;
          arcs++;
          if (rx === ry && rx < half - 0.01) bad.push(`${f}: radius ${rx} under half its ${(half * 2).toFixed(1)} chord in "${d.slice(0, 60)}"`);
          continue;
        }
        break;
      }
    }
  }
  assert.ok(arcs >= 5, `only ${arcs} arcs were walked — the scan failed open`);
  assert.deepEqual(bad, []);
});

// EVERY FRIEND IS EVERYWHERE THE FRIENDS ARE (2026-12: Asher joined). The
// friends live in hand-written lists across a dozen places — the greetings, the
// name speller, the story dice, the feelings and kindness stories, the listening
// stories, the Game Night friends in the iPad, the Seek & Find story friends and
// the Little Kitchen's eaters — so a new friend added to FRIENDS alone would show
// up in the buddy menu and be missing from every game that names friends. The
// population is DERIVED from content.js FRIENDS, so a sixth friend is checked the
// day he is added; and each list must also name only real friends.
test("every friend is everywhere the friends are: greetings, names, story dice, stories, Game Night, Seek & Find, the kitchen", () => {
  const C = content;
  const B = require("../scripts/board-data.js");
  const SD = require("../scripts/seek-data.js");
  const kitchen = read("scripts/town-kitchen.js");
  const eaters = [...kitchen.matchAll(/eater: "([A-Za-z]+)"/g)].map((m) => m[1]);
  const friends = C.FRIENDS.map((f) => f.name).filter((n) => n !== "Josh");
  assert.ok(friends.length >= 4, "fixture: the friends list was read (" + friends.join(", ") + ")");
  const places = {
    "Hello Around the World": C.GREETINGS.map((g) => g.name),
    "Spell My Name": C.NAMES.map((n) => n.name),
    "Story Dice": C.STORY_DICE.who.filter((w) => w.friend).map((w) => w.friend),
    "How Do They Feel?": C.FEELING_STORIES.map((s) => s.who),
    "Kind Helpers": friends.filter((n) => C.KINDNESS.some((k) => k.say.includes(n))),
    "Listen stories": C.LISTEN_STORIES.flatMap((s) => s.pairs.map((p) => p.cn)),
    "Game Night (in the iPad)": B.FRIENDS.map((f) => f.face),
    "Seek & Find stories": SD.FRIENDS,
    "Little Kitchen": eaters,
  };
  const all = C.FRIENDS.map((f) => f.name);
  for (const [place, names] of Object.entries(places)) {
    for (const n of friends) assert.ok(names.includes(n), `${n} is missing from ${place}`);
  }
  // Every friend in the iPad is a real friend with a face, and his own way of playing
  for (const f of B.FRIENDS) assert.ok(all.includes(f.face), `${f.face} is in Game Night but not in FRIENDS`);
});

test("Word Cards: the page's unit table IS the owner's list, and every character on it can be practised and written", () => {
  // 📘 Units drills one unit of his class's list at a time, so its table must be
  // the printed list itself — a character added, dropped or filed under the
  // wrong unit would quietly drill the wrong week. Compared against the
  // transcription above, not derived from the page, so the two can disagree.
  const P = wcPure();
  assert.deepEqual(P.UNITS, L1, "UNITS must be the owner's L1 list exactly, unit by unit, row by row, in printed order");
  const cards = new Set([...P.HANZI, ...P.XINZI].map((c) => c[0]));
  const win = {};
  new Function("window", read("scripts/hanzi-strokes.js"))(win);
  const S = win.HANZI_STROKES;
  P.UNITS.forEach(([r, w], k) => {
    for (const ch of r + w)
      assert.ok(cards.has(ch), `unit ${k + 1}'s ${ch} is on no card, so its unit page would show a hole`);
    for (const ch of w)
      assert.ok(S[ch], `unit ${k + 1} asks him to WRITE ${ch}, and the pad has no stroke data for it`);
  });
});

test("写字's judge, over EVERY stroke of every character he can write: a careful trace counts, a slightly off one counts, a backwards or wrong stroke never does", () => {
  // The browser tests drag a handful of strokes; this proves the judge's
  // promises for all 1452 strokes of the 218 characters, in node, through the
  // page's own traceCost/judgeStroke (sliced out of wordcards.html, never
  // retyped). A finger path is the stroke's centre-line sampled every 20 units,
  // which is what the pad keeps (it drops points closer than that).
  const src = read("wordcards.html");
  const a = src.indexOf("function d2(a, b)"), b = src.indexOf("const SVGNS");
  assert.ok(a > 0 && b > a, "the stroke judge could not be found — the scan failed open");
  const { judgeStroke } = new Function(src.slice(a, b) + "; return { judgeStroke };")();
  const win = {};
  new Function("window", read("scripts/hanzi-strokes.js"))(win);
  const S = win.HANZI_STROKES;
  const dens = (m) => {
    const o = [m[0]];
    for (let i = 1; i < m.length; i++) {
      const [x0, y0] = m[i - 1], [x1, y1] = m[i];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 20));
      for (let k = 1; k <= n; k++) o.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
    }
    return o;
  };
  let strokes = 0, longs = 0;
  const bad = { own: [], off: [], back: [], other: [] };
  for (const ch of Object.keys(S)) {
    const m = S[ch].m;
    for (let i = 0; i < m.length; i++) {
      strokes++;
      const path = dens(m[i]);
      // (1) The stroke's own trace always counts, or the hint would ask for a
      // stroke nobody can draw and only the ✍ rescue could get past it.
      if (!judgeStroke(path, m, i)) bad.own.push(ch + (i + 1));
      // (2) Forgiveness: the same trace shifted 30 units (3% of the box) in any
      // of eight directions still counts. Measured: everything passes at 30;
      // at 40 the four most crowded strokes (夏 and 最) start to fail, because
      // there the trace is nearer a neighbouring stroke than its own.
      for (let t = 0; t < 8; t++) {
        const dx = 30 * Math.cos(t * Math.PI / 4), dy = 30 * Math.sin(t * Math.PI / 4);
        if (!judgeStroke(path.map(([x, y]) => [x + dx, y + dy]), m, i)) { bad.off.push(ch + (i + 1)); break; }
      }
      // (3) Direction is half of stroke order: any stroke longer than 300
      // units drawn backwards is refused. (A short one, a dot, may pass —
      // there is no direction to see.)
      const span = Math.hypot(m[i][0][0] - m[i][m[i].length - 1][0], m[i][0][1] - m[i][m[i].length - 1][1]);
      if (span > 300) {
        longs++;
        if (judgeStroke(path.slice().reverse(), m, i)) bad.back.push(ch + (i + 1));
      }
      // (4) Order: tracing ANY other stroke of the character perfectly, while
      // this one is asked for, is refused.
      for (let k = 0; k < m.length; k++) {
        if (k !== i && judgeStroke(dens(m[k]), m, i)) bad.other.push(ch + (k + 1) + "→" + (i + 1));
      }
    }
  }
  assert.ok(strokes >= 1400, `only ${strokes} strokes walked — the stroke data was not read`);
  assert.ok(longs >= 800, `only ${longs} long strokes — the backwards check is not reaching the data`);
  assert.deepEqual(bad.own, [], "a stroke's own careful trace was refused");
  assert.deepEqual(bad.off, [], "a trace 30 units off its stroke was refused — the judge lost its forgiveness");
  assert.deepEqual(bad.back, [], "a long stroke drawn backwards was accepted — direction no longer counts");
  assert.deepEqual(bad.other, [], "tracing a different stroke was accepted — stroke order no longer counts");
});

test("Word Cards 🌞 今天: the day's six are SPACED — a missed one first, a due known one back, one new, the stalest of the rest", () => {
  // Spaced practice is what turns "met once" into "knows it": a character
  // comes back just before it would be forgotten. Planned in node from the
  // page's own pure function, over hand-built days whose answer is known.
  const P = wcPure();
  const chars = P.HANZI.map((c) => c[0]);
  const N = P.HZ_TODAY_N, day = "2026-12-19";
  const ago = (n) => new Date(P.hzDayNum(day) * 864e5 - n * 864e5).toISOString().slice(0, 10);
  const rec = (...days) => ({ d: days.map(ago), m: 0 });
  const plan = (pile, seen, d) => P.hzTodayPlan(d || day, chars, pile, seen);
  const shape = (out) => {
    assert.equal(out.length, N, `a day is ${N} characters (got ${out.length})`);
    assert.equal(new Set(out).size, out.length, "a character twice in one day");
    for (const h of out) assert.ok(chars.includes(h), `${h} is not one he can practise`);
  };

  // A fresh start: six he has never practised, the same all day, not the same every day.
  const fresh = plan([], {});
  shape(fresh);
  assert.deepEqual(plan([], {}), fresh, "a day must plan the same six every time it is asked");
  assert.notDeepEqual(plan([], {}, "2026-12-20"), fresh, "two days must not plan the same six");

  // The pile comes first, and takes at most half the day.
  const pile = chars.slice(10, 15);
  const withPile = plan(pile, {});
  shape(withPile);
  assert.equal(withPile.filter((h) => pile.includes(h)).length, N / 2, "half the day from 还要练, no more");

  // Still-learning characters, the one practised LONGEST ago first; one known
  // and DUE (right last HZ_REVIEW+ days ago) comes back; one he has never done.
  const seen = {};
  const shaky = chars.slice(20, 30);           // right on one or two days, at various ages
  shaky.forEach((h, k) => { seen[h] = rec(1 + k); });
  seen[chars[31]] = { d: [], m: 1 };           // missed, never right: the most urgent of all
  const known = chars.slice(40, 46);
  known.forEach((h, k) => { seen[h] = rec(3 + k, 2 + k, 1 + k); });   // last right 1..6 days ago: none due
  const due = chars[47];
  seen[due] = rec(12, 11, P.HZ_REVIEW + 2);    // last right HZ_REVIEW+2 days ago
  const out = plan([], seen);
  shape(out);
  assert.ok(out.includes(due), `${due} is known and due (last right ${P.HZ_REVIEW + 2} days ago) — it must come back`);
  assert.equal(out.filter((h) => known.includes(h)).length, 0, "a known character that is not yet due must wait");
  assert.equal(out.filter((h) => !seen[h]).length, 1, "exactly one never-practised character, so every day brings something new");
  assert.ok(out.includes(chars[31]), "a character missed and never yet right comes first among those still being learned");
  // The other three are the three still-learning characters practised longest ago.
  const stalest = shaky.slice().sort((a, b) => seen[a].d[0] < seen[b].d[0] ? -1 : 1).slice(0, 3);
  for (const h of stalest) assert.ok(out.includes(h), `${h} was practised longest ago (${seen[h].d[0]}) — it must be today's`);
  for (const h of shaky.filter((x) => !stalest.includes(x))) assert.ok(!out.includes(h), `${h} was practised recently and must wait for a staler one`);

  // A character he knows but that is on 还要练 is NOT known: it comes back as a missed one.
  const missedKnown = known[0];
  assert.ok(plan([missedKnown], seen).includes(missedKnown), "a known character on 还要练 must come back");

  // When everything is known, the day is the six practised longest ago.
  const all = {};
  chars.forEach((h, k) => { all[h] = rec(k + 3, k + 2, k + 1); });
  const late = plan([], all);
  shape(late);
  const oldest = chars.slice().sort((a, b) => all[a].d[2] < all[b].d[2] ? -1 : 1).slice(0, N);
  assert.deepEqual(late.slice().sort(), oldest.slice().sort(), "with everything known, the six he has gone longest without");
});

test("Word Cards 🌞 今天: a child who only FLIPS the cards is not dealt the same ones every day", () => {
  // Flipping a card records nothing, because only a game can tell right from
  // wrong. On the record alone, "practised longest ago" then never moved: the
  // same four characters came back ten days running. So a day he was shown one
  // counts as a day it came back.
  const P = wcPure(), chars = P.HANZI.map((c) => c[0]);
  const start = P.hzDayNum("2026-12-20"), dayOf = (t) => new Date((start + t) * 864e5).toISOString().slice(0, 10);
  const run = (seen, pool, days) => {
    const shown = {}, times = {};
    let repeats = 0, prev = [];
    for (let t = 0; t < days; t++) {
      const out = P.hzTodayPlan(dayOf(t), chars, [], seen, shown);
      assert.equal(new Set(out).size, P.HZ_TODAY_N);
      repeats += out.filter((h) => prev.includes(h)).length;
      for (const h of out) { shown[h] = dayOf(t); if (pool.includes(h)) times[h] = (times[h] || 0) + 1; }
      prev = out;
    }
    return { times, repeats };
  };
  // Thirty still being learned, never practised again: each comes round.
  const shaky = chars.slice(0, 30), seen = {};
  shaky.forEach((h, k) => { seen[h] = { d: [dayOf(-1 - (k % 9))], m: 0 }; });
  const a = run(seen, shaky, 10);
  assert.equal(Object.keys(a.times).length, 30, `only ${Object.keys(a.times).length} of 30 still-learning characters came up in ten days`);
  assert.ok(Math.max(...Object.values(a.times)) <= 2, `one character came up ${Math.max(...Object.values(a.times))} times in ten days`);
  assert.equal(a.repeats, 0, "a card from yesterday was dealt again today while staler ones waited");
  // Five known and long overdue, only ever flipped: each gets its turn.
  const known = chars.slice(40, 45), kSeen = {};
  known.forEach((h) => { kSeen[h] = { d: [dayOf(-60), dayOf(-50), dayOf(-40)], m: 0 }; });
  const b = run(kSeen, known, 5);
  assert.deepEqual(Object.keys(b.times).sort(), known.slice().sort(), "every overdue known character must come back in turn, not the same one daily");
  // A day in the future (the clock was once wrong) counts for nothing: it may
  // not bury a character until that day arrives.
  const h = chars[0], far = { [h]: "2031-01-01" };
  const one = Object.assign({}, seen, { [h]: { d: ["2031-01-01"], m: 0 } });
  assert.ok(P.hzTodayPlan(dayOf(0), chars, [], one, far).includes(h), "a character stamped with a future day must still come back");
  const kf = Object.assign({}, kSeen, { [h]: { d: ["2031-01-01", "2031-01-02", "2031-01-03"], m: 0 } });
  assert.ok(P.hzTodayPlan(dayOf(0), chars, [], kf, {}).includes(h), "a known character stamped only with future days is due");
});

test("Word Cards 🌞 今天: played every day, spaced practice teaches EVERY character, and no known one is left behind", () => {
  // The whole loop, simulated: each day plan the six, he gets every one right,
  // and the record grows exactly as the page's hzMark grows it (a day once,
  // the last HZ_KNOWN days kept). The claims a parent cares about: everything
  // he can practise reaches "known", and on any day a known character is due,
  // one comes back.
  const P = wcPure();
  const chars = P.HANZI.map((c) => c[0]);
  const seen = {}, start = P.hzDayNum("2026-01-01");
  let allKnownBy = -1, dueSkipped = 0, dueDays = 0;
  for (let t = 0; t < 400; t++) {
    const day = new Date((start + t) * 864e5).toISOString().slice(0, 10);
    const dueNow = chars.filter((h) => P.hzStateOf(seen[h], false) === "known" &&
      t - (P.hzDayNum(seen[h].d[seen[h].d.length - 1]) - start) >= P.HZ_REVIEW);
    const out = P.hzTodayPlan(day, chars, [], seen);
    if (dueNow.length) { dueDays += 1; if (!out.some((h) => dueNow.includes(h))) dueSkipped += 1; }
    for (const h of out) { const e = seen[h] || { d: [], m: 0 }; e.d = e.d.concat(day).slice(-P.HZ_KNOWN); seen[h] = e; }
    if (allKnownBy < 0 && chars.every((h) => P.hzStateOf(seen[h], false) === "known")) allKnownBy = t + 1;
  }
  assert.ok(allKnownBy > 0, "after 400 days of practice some character never became known");
  // 120 characters, three right days each, six a day: 60 days is the floor.
  // Measured: spaced, day 71; the old picker (half the pile, then a seeded
  // shuffle of everything) took 160. 100 sits between the two.
  assert.ok(allKnownBy <= 100, `every character known only by day ${allKnownBy} — spaced practice took 71, a random pick 160`);
  assert.ok(dueDays >= 30, `fixture: only ${dueDays} days had a known character due — the review rule was never exercised`);
  assert.equal(dueSkipped, 0, `on ${dueSkipped} of ${dueDays} days a known character was due and none came back`);
});

test("Word Cards 🧩 Build a sentence (English): every Stories page is a fair board or out for a stated reason, and no capital gives a tile away", () => {
  // The same game as 句子, over the 📚 Stories he can read. Dealt over every
  // page in node, from the page's own rule.
  const P = wcPure(), books = wcStories();
  const pool = P.sentPool(books, true);
  const pages = books.flatMap((b) => b.pages.map((pg) => [b.id, pg[0], pg[1]]));
  assert.ok(pages.length >= 120, `fixture: only ${pages.length} Stories pages read`);
  // Names, from the books themselves: capital somewhere that does not start a
  // sentence. "Joy! The boy…" is a new sentence, not evidence that The is a name.
  // Mom and Dad are names here wherever they stand (Mom only ever starts one).
  const names = new Set(["I", "Mom", "Dad"]);
  for (const [, , t] of pages) t.split(" ").forEach((w, k, all) => {
    const x = w.replace(/[.!?,]+$/, "");
    if (k > 0 && !/[.!?]$/.test(all[k - 1]) && /^[A-Z]/.test(x)) names.add(x);
  });
  assert.ok(names.has("Josh"), "fixture: Josh must be read as a name");
  for (const w of ["The", "A", "It"]) assert.ok(!names.has(w), `"${w}" is read as a name — a capital after . ! ? is a new sentence`);
  const seen = new Set(), why = { short: 0, and: 0, inner: 0, dup: 0 }, mine = [];
  for (const [id, pic, text] of pages) {
    const w = text.split(" "), endM = w[w.length - 1].match(/[.!?]+$/), end = endM ? endM[0] : "";
    const shown = w.slice(0, -1).concat(w[w.length - 1].replace(/[.!?]+$/, ""));
    if (shown.length < P.SENT_MIN) { why.short += 1; continue; }
    if (shown.some((x) => /[.!?,]/.test(x))) { why.inner += 1; continue; }
    if (shown.some((x) => /^(and|or)$/i.test(x))) { why.and += 1; continue; }
    const key = shown.join(" ");
    if (seen.has(key)) { why.dup += 1; continue; }
    seen.add(key);
    mine.push({ id, pic, shown, end, key });
  }
  assert.equal(pool.length, mine.length, `the pool has ${pool.length} sentences, the stated rules leave ${mine.length}`);
  assert.ok(pool.length >= 60, `only ${pool.length} English sentences — too few to be worth a game`);
  // (No English page is under three words today, so "short" is carried by the
  // Chinese test; the other two rules are live here.)
  for (const r of ["inner", "and"]) assert.ok(why[r] > 0, `fixture: no page is left out as "${r}", so that rule is untested`);
  pool.forEach((st, k) => {
    const m = mine[k];
    assert.deepEqual(st.shown, m.shown, `${m.key}: the slots must show the page exactly as written`);
    assert.equal(st.text, m.key);
    assert.equal(st.end, m.end);
    assert.equal(st.book, m.id);
    // The tiles are the page's words, with ONLY the first word lowered — and
    // only when it is not a name.
    assert.equal(st.words.length, st.shown.length);
    st.words.forEach((w, i) => {
      if (i > 0 || names.has(st.shown[0])) assert.equal(w, st.shown[i], `${m.key}: tile ${i} must be the word as written`);
      else assert.equal(w, st.shown[0].toLowerCase(), `${m.key}: the first tile must be lower case, or its capital gives its place away`);
    });
    // No tile but a name starts with a capital.
    st.words.forEach((w) => { if (/^[A-Z]/.test(w)) assert.ok(names.has(w), `${m.key}: "${w}" is capitalised but is not a name — it gives its place away`); });
    // Never already in order.
    assert.notDeepEqual(P.sentTiles(st), st.words, `${m.key}: the tiles start already in order`);
  });
  // A name first keeps its capital (Josh), a common word first does not (The).
  assert.ok(pool.some((st) => st.shown[0] === "Josh" && st.words[0] === "Josh"), "fixture: a sentence starting with Josh");
  assert.ok(pool.some((st) => st.shown[0] === "The" && st.words[0] === "the"), "fixture: a sentence starting with The");
  // Mom is a name exactly as Dad is: "mom has a big hat" beside "Dad has a big
  // bus" teaches the capital wrong.
  for (const n of ["Mom", "Dad"]) {
    const first = pool.filter((st) => st.shown[0] === n);
    assert.ok(first.length > 0, `fixture: a sentence starting with ${n}`);
    for (const st of first) assert.equal(st.words[0], n, `${st.text}: ${n} is a name and keeps its capital`);
  }
  // And the Chinese pool is untouched by the English rule.
  const zh = P.sentPool(wcHzStories());
  assert.ok(zh.length >= 55 && zh.every((st) => st.words.join("") === st.text && st.shown.join("") === st.text),
    "句子's Chinese sentences must read as before");
});

test("guardrail: his class's units and the known rule have ONE owner, which Word Cards and the 📊 page both read", () => {
  // scripts/hz-units.js holds UNITS, HZ_KNOWN, the record checker and the
  // known/shaky/new rule. A second copy anywhere is how the unit pages in Word
  // Cards and the grown-ups' 📊 counts would come to disagree.
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1").replace(/<!--[\s\S]*?-->/g, "");
  const wc = strip(read("wordcards.html")), main = strip(read("scripts/main.js")), hu = strip(read("scripts/hz-units.js"));
  assert.match(hu, /const UNITS = \[/, "hz-units.js must declare UNITS");
  assert.match(hu, /const HZ_KNOWN = 3;/, "hz-units.js must declare HZ_KNOWN");
  assert.doesNotMatch(wc, /const UNITS\s*=\s*\[/, "Word Cards must not keep its own UNITS");
  assert.doesNotMatch(wc, /HZ_KNOWN\s*=\s*\d/, "Word Cards must not keep its own HZ_KNOWN");
  assert.doesNotMatch(wc, /function hzStateOf/, "Word Cards must not keep its own known rule");
  assert.match(wc, /=\s*window\.HzUnits;/, "Word Cards must read the shared file");
  assert.match(wc, /<script src="scripts\/hz-units\.js\?v=__BUILD__"><\/script>\s*(?:<script src="[^"]+"><\/script>\s*)*<script>/, "Word Cards must load hz-units.js before its script");
  assert.match(read("index.html"), /<script src="scripts\/hz-units\.js\?v=__BUILD__" defer><\/script>[\s\S]*scripts\/main\.js/, "Josh's page must load hz-units.js before main.js");
  assert.match(main, /HU\.stateOf\(/, "the 📊 page must count through the shared rule");
  assert.match(main, /HU\.cleanEntry\(/, "the 📊 page must check a record through the shared checker");
  assert.doesNotMatch(main, /\.d\.length\s*>=/, "the 📊 page must not re-derive \"known\" itself");
  // The shared rule, against answers known by hand.
  const H = require("../scripts/hz-units.js");
  const e3 = H.cleanEntry({ d: ["2026-01-01", "2026-01-02", "2026-01-03"] });
  assert.equal(H.stateOf(e3, false), "known");
  assert.equal(H.stateOf(e3, true), "shaky", "on 还要练 is never known");
  assert.equal(H.stateOf(H.cleanEntry({ d: ["2026-01-01", "2026-01-01", "x", 7, "2026-01-02"] }), false), "shaky", "the same day twice is one day, junk is dropped");
  assert.equal(H.stateOf(null, false), "new");
  for (const junk of [null, 5, "x", [], { d: "2026-01-01" }, { d: [7, "nope"] }, {}])
    assert.equal(H.cleanEntry(junk), null, `junk ${JSON.stringify(junk)} must check to nothing`);
  assert.equal(H.stateOf(H.cleanEntry({ d: "x", m: 1 }), false), "shaky", "a miss alone is a record: still being learned");
  assert.equal(H.cleanEntry({ d: ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"] }).d.length, H.HZ_KNOWN, "only the last HZ_KNOWN days are kept");
  assert.deepEqual(H.unitChars(1), [...new Set([...H.UNITS[1][0]])], "a unit's characters, each once");
});

test("nothing Josh or a grown-up reads or hears calls his phone an iPad", () => {
  // He plays on a phone, and Game Night still offered him "a friend in the iPad".
  // Read from string literals (never a comment) of everything the pages load.
  const bad = [];
  let seen = 0;
  for (const f of SCRIPTS) for (const s of stringLiterals(read(f))) { seen += 1; if (/\biPad\b/i.test(s.text)) bad.push(f + ":" + s.line + " " + s.text.slice(0, 60)); }
  for (const f of PAGES) {
    const body = read(f).replace(/<!--[\s\S]*?-->/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
    for (const m of body.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)) for (const s of stringLiterals(m[1])) { seen += 1; if (/\biPad\b/i.test(s.text)) bad.push(f + " " + s.text.slice(0, 60)); }
    if (/\biPad\b/i.test(body.replace(/<script[\s\S]*?<\/script>/g, ""))) bad.push(f + " (its markup)");
  }
  assert.ok(seen > 15000, "fixture: the strings were read (" + seen + ")");
  assert.deepEqual(bad, []);
});

test("Word Cards: what a card stands on can be SEEN — a solid edge, a shade darker than the card, changed with it", () => {
  // Its room is night blue. A see-through black edge under a white tile was there and nobody
  // could see it, so every tile looked flat beside the menu's chunky buttons.
  const css = read("wordcards.html").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.deepEqual(css.match(/\dpx 0 rgba\(0,0,0[^)]*\)/g) || [], [], "no edge is see-through black");
  assert.ok((css.match(/\dpx 0 var\(--lip\)/g) || []).length >= 20, "the tiles stand on --lip");
  const list = (n) => JSON.parse(new RegExp("const " + n + "\\s*=\\s*(\\[[^\\]]*\\]);").exec(css)[1]);
  const light = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const cards = list("COLORS"), lips = list("LIPS"), ground = light("#1B1035");
  assert.equal(lips.length, cards.length, "an edge for every color a card can be");
  cards.forEach((c, i) => {
    assert.ok(light(lips[i]) < light(c) * 0.8, c + ": its edge " + lips[i] + " is plainly darker");
    assert.ok((light(lips[i]) + 0.05) / (ground + 0.05) >= 2, c + ": …and still shows on the night-blue room");
  });
  assert.equal((css.match(/setProperty\("--card"/g) || []).length, 1, "one place changes the card's color, and its edge with it");
});

test("every door he picks from is a THICK button: one rule, a solid edge in its own color, and it goes down when he presses it", () => {
  const css = read("styles/main.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const doors = [".start-tile", ".tile", ".seek-door", ".seek-extra", ".town-door", ".color-page", ".jig-card"];
  const rule = (sel) => (css.split("}").find((r) => r.split("{")[0].trim() === sel) || "").split("{")[1] || "";
  assert.match(rule(doors.join(", ")), /box-shadow: 0 6px 0 var\(--edge, #[0-9a-f]{6}\)/, "the edge");
  const down = rule(doors.map((d) => d + ":active").join(", "));
  assert.match(down, /translateY\(4px\)/); assert.match(down, /box-shadow: 0 2px 0 var\(--edge/, "…and pressed, less of it shows");
  // a door wearing a ring (done, next) keeps its edge under the ring
  const ringed = css.split("}").filter((r) => /^\s*\.(town-door|seek-door|color-page|jig-card)--(done|next)\s*\{/.test(r) || /@keyframes (townNext|cbNext|jigNext)/.test(r));
  assert.ok(ringed.length >= 10, "fixture: " + ringed.length);
  for (const r of ringed) if (/box-shadow/.test(r)) assert.match(r, /0 0 0 \dpx #[0-9a-f]{6}, 0 6px 0 \dpx var\(--edge/, r.trim().slice(0, 60));
  // the shade is worked out from the shelf's color, in one place
  const L = require(path.join(root, "scripts/logic.js"));
  assert.equal(L.darker("#ffffff", 0.5), "#808080"); assert.equal(L.darker("#5ec8ff"), "#4798c2"); assert.equal(L.darker("#000000"), "#000000");
  for (const f of ["scripts/main.js", "scripts/hl-main.js", "scripts/town-main.js"]) assert.match(read(f), /setProperty\("--edge", (window|global)\.JoshLogic\.darker\(/, f);
});

test("a shuffle is never thrown away: it gives back a NEW list, so a line that only calls it changes nothing", () => {
  // More in the Pond counted two kinds that were meant to be mixed and always stood in
  // two neat groups, and Grandma's three things were always the top row (2026-12).
  let used = 0;
  for (const f of [...SCRIPTS, ...PAGES]) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    used += (src.match(/\.shuffle\(/g) || []).length; // the games' own (api.shuffle, L.shuffle); Seek & Find's works in place, and says so
    const lost = src.match(/(?:^|[;{}])\s*(?:[\w$]+\.)+shuffle\([^;{}]*\)\s*;/gm) || [];
    assert.deepEqual(lost.map((x) => x.trim()), [], f + " shuffles a list and keeps the old one");
  }
  assert.ok(used > 30, "fixture: the scan still finds the shuffles (" + used + ")");
});
