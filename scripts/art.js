// Original homage SVG art for Josh's Games — friendly, simple characters drawn
// from basic shapes so they stay crisp at any size. These are ORIGINAL designs
// "in the style of" his favourites (masked spider-hero, number-friends, rescue
// pups, a dumptruck), NOT reproductions of any copyrighted characters.
//
// Each function returns an inline <svg> string. Works in the browser
// (window.JoshArt) and Node (module.exports) so the shapes can be unit-tested.

(function (global) {
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const wrap = (inner, extra) => '<svg viewBox="0 0 100 100" ' + (extra || "") + ">" + inner + "</svg>";

  // Darken (amt < 0) or lighten (amt > 0) a #rrggbb by a fraction. PURE, and
  // exported so a unit test can pin it — every character that wants a shaded
  // edge or a highlight goes through here instead of hand-picking a second hex,
  // so a new colour in `HEROES`/`PUPS` gets a matching shade for free.
  function shade(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
      Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt));
    return "#" + ch.map((c) => clamp(c, 0, 255).toString(16).padStart(2, "0")).join("");
  }

  // ---- ONE LIGHT, shared by every picture in the app ---------------------
  // This art shipped entirely FLAT: 371 lines, zero gradients, so a head, a
  // cube and a balloon were all the same solid disc of colour. These three
  // references light every drawing from the upper LEFT — the same direction the
  // fort's canvas renderer uses (`LIGHT` in td-render.js) — so both worlds agree
  // on where the light is.
  //
  // The gradients themselves are declared ONCE, in index.html. Three laws, and
  // the middle one is a trap this repo already fell into:
  //  1. NO <filter>, ever. A filter on art rendered by the hundred (200 Sticker
  //     Book slots) is the documented WebKit rasterization cliff that once
  //     stalled CI for over an hour. A gradient fill composites; a filter
  //     forces its own rasterization pass.
  //  2. NO per-picture <defs>. SVG fragment ids resolve DOCUMENT-WIDE and the
  //     Sticker Book paints 200 pictures into one page — `stickers.js` records
  //     the first cut, where every badge's own url(#bg) collapsed onto the
  //     FIRST sticker's gradient. One SHARED definition is the escape, and it
  //     is only safe because these are ALPHA-ONLY (white -> transparent ->
  //     black): they carry no colour of their own, so sharing them across 240
  //     differently-coloured pictures is correct by construction.
  //  3. Every reference carries a ` none` FALLBACK. An unresolved paint server
  //     renders black in some engines and nothing in others, so if the shared
  //     block is ever absent (a detached document, a future page) the overlay
  //     provably paints NOTHING and the art degrades to exactly the flat
  //     drawing it was before. The "a field one short must degrade, not
  //     disable" law, applied to paint.
  const LIT = "url(#jart-lit) none";       // flat + faceted surfaces
  const DOME = "url(#jart-dome) none";     // spheres: heads, balloons, muzzles
  const GROUND = "url(#jart-ground) none"; // the soft contact shadow underfoot

  // A body drawn TWICE: the flat colour, then the light over the exact same
  // geometry. `shape` carries {F} where its fill goes and {S} where its stroke
  // attributes go; the lit pass drops the stroke, so ink is never doubled — and
  // because both passes come from ONE template the highlight can never drift off
  // its body, which is precisely how a hand-copied second path goes wrong.
  const lit = (shape, fill, grad, strokeAttrs) =>
    shape.replace(/\{F\}/g, fill).replace(/\{S\}/g, strokeAttrs || "") +
    shape.replace(/\{F\}/g, grad || LIT).replace(/\{S\}/g, "");

  // A friendly masked spider-hero (red = Spidey, pink = Ghost-Spider, blue = Spin).
  //
  // REDRAWN 2026-07, and it is the highest-reach asset in the app: `buddy.js`
  // builds its roster HEROES-first and falls back to `ROSTER[0]`, so this IS the
  // default buddy — the home-screen companion and the celebration pop on all 200
  // wins — for any child who never opens the picker. It is also the art of
  // find-hero, thwip-web, thwip-villains, web-swing, peekaboo, who-is-it,
  // copy-beat, 24 Sticker Book slots and 3 chooser tiles.
  //
  // The old drawing was four shapes: a body ellipse and a head circle in the SAME
  // colour, tangent, so they fused into a figure-8; web lines at 0.16 alpha that
  // were invisible AND crossed the eyes; and no arms, legs, hands or emblem.
  // Screenshotted at 120px it read as a red peanut with eyes. Now there is a
  // posed figure — legs, boots, torso, a thwip arm with a web, a chest emblem,
  // real mask webbing on the head only, eyes drawn LAST so nothing crosses them.
  // Still an original homage, never the copyrighted artwork. Keep it a PURE
  // function of `color` (the e2e buddy test compares innerHTML byte-for-byte),
  // and keep most of the ink in `color` so find-hero stays a colour search.
  function hero(color) {
    color = color || "#e23636";
    const dk = shade(color, -0.34), lt = shade(color, 0.2);
    return wrap(
      '<ellipse cx="50" cy="95" rx="22" ry="5" fill="' + GROUND + '"/>' +
      '<rect x="37" y="70" width="10" height="21" rx="5" fill="' + dk + '"/>' +
      '<rect x="53" y="70" width="10" height="21" rx="5" fill="' + dk + '"/>' +
      '<rect x="32" y="86" width="17" height="9" rx="4.5" fill="#1b1f2e"/>' +
      '<rect x="51" y="86" width="17" height="9" rx="4.5" fill="#1b1f2e"/>' +
      lit('<path d="M34 49 Q50 43 66 49 L63 75 Q50 80 37 75 Z" fill="{F}"/>', color) +
      '<path d="M37 54 L19 40" stroke="' + color + '" stroke-width="9" stroke-linecap="round" fill="none"/>' +
      '<path d="M63 54 L79 66" stroke="' + color + '" stroke-width="9" stroke-linecap="round" fill="none"/>' +
      lit('<circle cx="18" cy="38" r="6.5" fill="{F}"/>', lt, DOME) +
      lit('<circle cx="81" cy="68" r="6.5" fill="{F}"/>', lt, DOME) +
      '<path d="M18 38 L5 23 M18 38 L11 21 M18 38 L3 30" stroke="rgba(255,255,255,0.85)" stroke-width="2" stroke-linecap="round" fill="none"/>' +
      '<ellipse cx="50" cy="57" rx="3" ry="4" fill="' + dk + '"/>' +
      '<path d="M47 55 L41 51 M53 55 L59 51 M47 59 L41 63 M53 59 L59 63" stroke="' + dk + '" stroke-width="1.5" stroke-linecap="round" fill="none"/>' +
      lit('<circle cx="50" cy="30" r="21" fill="{F}"/>', color, DOME) +
      '<path d="M50 9 V51 M29 30 H71 M35 15 L65 45 M65 15 L35 45" stroke="' + dk + '" stroke-width="1.4" fill="none" opacity="0.6"/>' +
      '<path d="M50 18 Q38 23 33 32 M50 18 Q62 23 67 32" stroke="' + dk + '" stroke-width="1.2" fill="none" opacity="0.5"/>' +
      '<path d="M31 30 Q36 19 47 25 Q45 38 33 37 Z" fill="#fff" stroke="#1b1f2e" stroke-width="2"/>' +
      '<path d="M69 30 Q64 19 53 25 Q55 38 67 37 Z" fill="#fff" stroke="#1b1f2e" stroke-width="2"/>'
    );
  }

  // A Numberblock-style number-friend: n colored CUBES with a face, arms and
  // feet. It is the countable in three maths games (build-number, add-up,
  // number-match), the whole of the Grow! toy, three buddy tiles and a Sticker
  // Book kind — so "how many blocks is this?" has to be answerable at a glance.
  //
  // REDRAWN 2026-07. The old drawing kept the cubes' WIDTH fixed at 44 and
  // divided a fixed 76-unit height between them, which broke three ways:
  //   • the "cubes" stopped being cubes — 2.75:1 at n=1, and 7.86:1 lozenges at
  //     n=10, which is a stack of stripes, not a stack of blocks;
  //   • the face was positioned off the TOP cube by a fixed 4-unit offset, so at
  //     n=10 the mouth was drawn in the GAP between cube 1 and cube 2 — off the
  //     body entirely;
  //   • ink was NOT monotonic in n: it peaked at n=5 (29.0%) and fell away to
  //     24.6% at n=10, so in `add-up` — an ADDITION game whose whole beat is two
  //     friends merging into their sum — 4 + 5 = 9 drew a sum SMALLER than
  //     either addend. The height was flat at 74 for every n from 5 to 10, so
  //     size carried no information across half the range.
  // Now the cubes are SQUARE, laid out in bottom-anchored columns of at most 3
  // (so ten fits without becoming a sliver, and 3-frames stay countable), and
  // the cube size is derived from a deliberately monotonic ink budget so a
  // bigger number is ALWAYS a bigger friend. n=1 fills 14.6% of the box instead
  // of sitting in the bottom sixteenth of it as a squat pill.
  const NF_ROWS = 3;            // tallest column — keeps a 10 from being a sliver
  const NF_INK = (n) => 1450 + 350 * n; // area budget in viewBox units², monotonic
  function numberFriend(n, color) {
    n = clamp(Math.round(n || 1), 1, 10);
    color = color || "#5ec8ff";
    const seam = shade(color, -0.3);
    // Columns are balanced (tallest first), so the familiar shapes come out
    // right: 4 is a 2x2 square, 6 a 2x3, 9 a 3x3 — the way Numberblocks stand.
    const cols = Math.ceil(n / NF_ROWS);
    const base = Math.floor(n / cols), extra = n % cols;
    const colH = [];                    // cubes in each column, left→right
    for (let c = 0; c < cols; c++) colH.push(base + (c < extra ? 1 : 0));
    const rows = colH[0];
    // Square cube whose size spends the ink budget, then clamped so the whole
    // group still fits the box (96 wide × 88 tall, leaving room for feet).
    const s = Math.min(Math.sqrt(NF_INK(n) / n), 88 / rows, 96 / cols);
    const g = s * 0.05;                 // inset, so neighbours have a visible seam
    const bottom = 92;                  // the friend stands on the stage floor
    const left = 50 - (cols * s) / 2;
    let cubes = "";
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < colH[c]; r++) {
        const x = left + c * s + g;
        const y = bottom - (r + 1) * s + g;
        // Lit PER CUBE, not once over the group: a single wash across the whole
        // stack would need a clip (or it paints a translucent rectangle over the
        // background), and it would flatten exactly the seams that make the
        // cubes countable. n <= 10, so the cost is bounded.
        cubes += lit('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (s - 2 * g).toFixed(1) +
          '" height="' + (s - 2 * g).toFixed(1) + '" rx="' + (s * 0.16).toFixed(1) + '" fill="{F}" {S}/>',
          color, LIT, 'stroke="' + seam + '" stroke-width="' + Math.max(1, s * 0.05).toFixed(1) + '"');
      }
    }
    // Face on the TOP cube of the first column — derived from that cube's own
    // box, so it can never drift onto a neighbour or into a seam.
    const fx = left + s / 2, fy = bottom - colH[0] * s + s / 2;
    const eye = (dx) => '<circle cx="' + (fx + dx * s).toFixed(1) + '" cy="' + (fy - 0.06 * s).toFixed(1) +
      '" r="' + (0.125 * s).toFixed(1) + '" fill="#fff" stroke="#111" stroke-width="' + Math.max(0.8, s * 0.028).toFixed(1) + '"/>' +
      '<circle cx="' + (fx + dx * s).toFixed(1) + '" cy="' + (fy - 0.06 * s).toFixed(1) + '" r="' + (0.06 * s).toFixed(1) + '" fill="#111"/>';
    const face = eye(-0.2) + eye(0.2) +
      '<path d="M' + (fx - 0.17 * s).toFixed(1) + " " + (fy + 0.13 * s).toFixed(1) +
      " Q" + fx.toFixed(1) + " " + (fy + 0.28 * s).toFixed(1) +
      " " + (fx + 0.17 * s).toFixed(1) + " " + (fy + 0.13 * s).toFixed(1) +
      '" stroke="#111" stroke-width="' + Math.max(1.1, s * 0.055).toFixed(1) + '" fill="none" stroke-linecap="round"/>';
    // Arms only when the group leaves room for them (a ten is 89 units wide).
    const room = (100 - cols * s) / 2 - 2;
    let limbs = "";
    if (room >= 3) {
      const reach = Math.min(room, 11);
      const ly = bottom - (colH[0] * s) / 2;
      const ry = bottom - (colH[cols - 1] * s) / 2;
      const arm = (x1, y1, x2, y2) => '<path d="M' + x1.toFixed(1) + " " + y1.toFixed(1) + " L" + x2.toFixed(1) + " " + y2.toFixed(1) +
        '" stroke="' + seam + '" stroke-width="' + Math.max(2, s * 0.09).toFixed(1) + '" stroke-linecap="round" fill="none"/>';
      limbs = arm(left, ly, left - reach, ly - reach * 0.45) +
        arm(left + cols * s, ry, left + cols * s + reach, ry - reach * 0.45);
    }
    // Feet sit BELOW the bottom row, so their offset is capped in absolute units
    // rather than scaled with s — a lone big cube would otherwise push them out
    // through the floor of the 100×100 box.
    const fh = Math.min(s * 0.1, 2.6), fd = Math.min(s * 0.11, 2.8);
    const foot = (dx) => '<ellipse cx="' + (fx + dx * s).toFixed(1) + '" cy="' + (bottom + fd).toFixed(1) +
      '" rx="' + (s * 0.21).toFixed(1) + '" ry="' + fh.toFixed(1) + '" fill="' + seam + '"/>';
    // A soft contact shadow, sized to the group's own footprint, so the friend
    // stands ON the floor instead of floating over it.
    const floor = '<ellipse cx="50" cy="95.4" rx="' + Math.min(46, (cols * s) / 2 + 4).toFixed(1) +
      '" ry="3.6" fill="' + GROUND + '"/>';
    return wrap(floor + cubes + limbs + foot(-0.26) + foot(0.26) + face);
  }

  // A friendly rescue pup with a colored collar + badge (Paw Patrol homage).
  // AMBIGUITY FIX 2026-07. Every pup was the IDENTICAL beige dog and the only
  // per-pup mark was a `<rect width="40" height="8">` collar — which at the
  // rescue game's 42px dot size is **16.8 × 3.4 CSS px**, repeated across 12-22
  // near-identical dogs. Rescue is a COUNTING game whose right answer depends on
  // telling six dogs apart, so it was asking a 4-year-old to do 3-pixel colour
  // matching (and the palette put #ffd24d beside #ff9f43, #e23636 beside
  // #ff7ac0). Exactly the documented law that a puzzle read off a drawn scene
  // must keep that scene UNAMBIGUOUS. Each pup now differs in COAT, EAR SHAPE,
  // PATCHES and CAP — silhouette first, so it survives at thumbnail size — and
  // the spec lives in `content.js` `PUPS[].art` so it is truth-tested like the
  // friends' distinctness. The collar stays; it is just no longer the only cue.
  function pup(collar, spec) {
    collar = collar || "#e23636";
    spec = spec || {};
    const coat = spec.coat || "#e3b781";
    const ear = shade(coat, -0.22);
    const ears = spec.ears === "pointy"
      ? '<path d="M18 48 L25 12 L41 33 Z" fill="' + ear + '"/><path d="M82 48 L75 12 L59 33 Z" fill="' + ear + '"/>'
      : spec.ears === "round"
        ? '<circle cx="22" cy="28" r="13" fill="' + ear + '"/><circle cx="78" cy="28" r="13" fill="' + ear + '"/>'
        : '<ellipse cx="24" cy="40" rx="12" ry="20" fill="' + ear + '"/><ellipse cx="76" cy="40" rx="12" ry="20" fill="' + ear + '"/>';
    const patch = spec.patch
      ? '<circle cx="62" cy="38" r="11" fill="' + spec.patch + '"/><circle cx="33" cy="55" r="6" fill="' + spec.patch + '"/>'
      : "";
    const cap = spec.cap
      ? '<path d="M25 30 Q50 10 75 30 Q50 24 25 30 Z" fill="' + spec.cap + '"/>' +
        '<rect x="60" y="27" width="24" height="5" rx="2.5" fill="' + shade(spec.cap, -0.2) + '"/>'
      : "";
    return wrap(
      ears +
      lit('<circle cx="50" cy="46" r="30" fill="{F}"/>', coat, DOME) +
      patch +
      '<circle cx="40" cy="42" r="4" fill="#3a2a15"/><circle cx="60" cy="42" r="4" fill="#3a2a15"/>' +
      lit('<ellipse cx="50" cy="58" rx="14" ry="10" fill="{F}"/>', shade(coat, 0.3), DOME) +
      '<ellipse cx="50" cy="53" rx="4.5" ry="3.2" fill="#3a2a15"/>' +
      '<path d="M46 62 Q50 71 54 62 Z" fill="#ff8fa3"/>' +
      cap +
      '<rect x="30" y="72" width="40" height="8" rx="4" fill="' + collar + '"/>' +
      '<circle cx="50" cy="76" r="6" fill="#ffd24d" stroke="' + collar + '" stroke-width="1.5"/>'
    );
  }

  // A construction dumptruck (Rubble & Crew homage).
  // A construction dump truck. `opts.tip` (0..1) raises the BED and `opts.load`
  // (0..5) fills it with rocks — because Dump Truck! is the namesake game and a
  // dump truck's whole appeal is the bed going up. It shipped as a 🚚 emoji (a
  // DELIVERY van, not even the right vehicle) glued to a flat orange div, while
  // this function had exactly one caller in the repo and could not tip, could
  // not be partly loaded, and was never seen in a game. An emoji glyph cannot do
  // any of those things; this is the clearest case in the app for a drawing.
  // The bed pivots at the rear axle, so the load slides out the back.
  function truck(color, opts) {
    color = color || "#ffb703";
    opts = opts || {};
    const tip = Math.max(0, Math.min(1, opts.tip || 0));
    const load = clamp(Math.round(opts.load || 0), 0, 5);
    let rocks = "";
    for (let i = 0; i < load; i++) {
      const x = 22 + (i % 3) * 14, y = 44 + Math.floor(i / 3) * 10;
      rocks += '<path d="M' + x + " " + (y + 7) + " L" + (x + 4) + " " + y + " L" + (x + 11) + " " + (y + 1) +
        " L" + (x + 14) + " " + (y + 7) + " L" + (x + 9) + " " + (y + 12) + " L" + (x + 2) + " " + (y + 10) +
        ' Z" fill="#8d8b86" stroke="#6f6d68" stroke-width="1"/>';
    }
    return wrap(
      '<ellipse cx="52" cy="86" rx="40" ry="5" fill="' + GROUND + '"/>' +
      // The bed's light rides its own rotation (an objectBoundingBox gradient is
      // relative to the shape's user space), so a fully-tipped bed is lit from
      // its own upper-left rather than the world's. At 30 degrees that is
      // imperceptible, and the alternative is a per-tip gradient definition.
      '<g transform="rotate(' + (-30 * tip).toFixed(1) + ' 22 62)">' +
        lit('<polygon points="18,40 64,40 58,64 18,64" fill="{F}"/>', color) +
        '<path d="M58 44 L52 64 M64 44 L58 64" stroke="#2b2b3a" stroke-width="2" opacity="0.35" fill="none"/>' +
        rocks +
      "</g>" +
      lit('<rect x="64" y="42" width="18" height="22" rx="3" fill="{F}"/>', "#ffd24d") +
      '<rect x="67" y="46" width="11" height="9" rx="2" fill="#bfe9ff"/>' +
      '<circle cx="81" cy="58" r="2.6" fill="#fff6d6"/>' +
      '<rect x="14" y="64" width="72" height="7" fill="#555"/>' +
      '<circle cx="32" cy="76" r="9" fill="#333"/><circle cx="32" cy="76" r="4" fill="#aaa"/>' +
      '<circle cx="72" cy="76" r="9" fill="#333"/><circle cx="72" cy="76" r="4" fill="#aaa"/>'
    );
  }

  // A cheerful star with a face (matches the app icon).
  function star(color) {
    color = color || "#ffd24d";
    return wrap(
      lit('<polygon points="50,6 61,38 96,38 68,59 79,92 50,71 21,92 32,59 4,38 39,38" fill="{F}" {S}/>',
        color, LIT, 'stroke="#f5a623" stroke-width="2"') +
      '<circle cx="43" cy="46" r="3" fill="#3a2a00"/><circle cx="57" cy="46" r="3" fill="#3a2a00"/>' +
      '<path d="M44 54 Q50 60 56 54" stroke="#3a2a00" stroke-width="2" fill="none" stroke-linecap="round"/>'
    );
  }

  // The one art kind that IGNORED its colour argument — which is why 25 Sticker
  // Book slots held a byte-identical rocket. The hull stays a pale spacecraft
  // white (a rocket is not a coloured blob) and the colour lands on the fins and
  // the nose band, so the callers' palette actually reaches it.
  function rocket(color) {
    color = color || "#e23636";
    const dk = shade(color, -0.28);
    return wrap(
      lit('<path d="M50 8 C64 22 66 44 60 62 H40 C34 44 36 22 50 8 Z" fill="{F}" {S}/>',
        "#eceff4", LIT, 'stroke="#c7ced9" stroke-width="1.5"') +
      '<path d="M43 18 Q50 12 57 18 Q50 22 43 18 Z" fill="' + color + '"/>' +
      lit('<circle cx="50" cy="34" r="8" fill="{F}" {S}/>', "#5ec8ff", DOME, 'stroke="#2b6cff" stroke-width="2"') +
      '<polygon points="40,54 26,68 40,64" fill="' + color + '"/><polygon points="60,54 74,68 60,64" fill="' + color + '"/>' +
      '<rect x="40" y="56" width="20" height="4" rx="2" fill="' + dk + '"/>' +
      '<path d="M44 62 H56 L52 84 Q50 90 48 84 Z" fill="#ffa64d"/>'
    );
  }

  function balloon(color) {
    color = color || "#ff5e7e";
    return wrap(
      lit('<ellipse cx="50" cy="40" rx="28" ry="34" fill="{F}"/>', color, DOME) +
      '<path d="M46 72 L54 72 L50 80 Z" fill="' + color + '"/>' +
      '<path d="M50 80 C 53 88 47 92 50 100" stroke="#999" stroke-width="1.5" fill="none"/>' +
      '<ellipse cx="42" cy="30" rx="6" ry="9" fill="rgba(255,255,255,0.45)"/>'
    );
  }

  function home() {
    return wrap(
      '<ellipse cx="50" cy="88" rx="34" ry="4.5" fill="' + GROUND + '"/>' +
      lit('<polygon points="50,14 88,46 12,46" fill="{F}"/>', "#e2574c") +
      lit('<rect x="24" y="46" width="52" height="40" fill="{F}"/>', "#f4d9a6") +
      '<rect x="44" y="60" width="16" height="26" fill="#8a5a2b"/>' +
      '<rect x="30" y="54" width="12" height="12" fill="#bfe9ff"/><rect x="58" y="54" width="12" height="12" fill="#bfe9ff"/>'
    );
  }

  // A simple friend kid avatar (rotate skin/shirt for Raegar/River/Viraj/Asher/Josh).
  function kid(skin, shirt) {
    skin = skin || "#e8b98c";
    shirt = shirt || "#5ec8ff";
    return wrap(
      lit('<rect x="30" y="60" width="40" height="34" rx="10" fill="{F}"/>', shirt) +
      lit('<circle cx="50" cy="40" r="24" fill="{F}"/>', skin, DOME) +
      '<circle cx="42" cy="38" r="3" fill="#3a2a15"/><circle cx="58" cy="38" r="3" fill="#3a2a15"/>' +
      '<path d="M42 48 Q50 55 58 48" stroke="#3a2a15" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
    );
  }

  // A friendly kid PORTRAIT with hair, so Josh and each friend are clearly
  // DIFFERENT people (distinct skin + hair style/colour + shirt). spec:
  // { skin, hair, style: fringe|wavy|bowl|curly|spiky|short, shirt }. Original art —
  // just a warm cartoon face, chosen to gently reflect each kid so the helpers
  // "look like him and his friends" (JOSH_PROFILE).
  function hairFor(style, hair) {
    switch (style) {
      case "fringe": // straight black fringe / bangs
        return '<path d="M26 41 Q26 15 50 15 Q74 15 74 41 Q74 28 65 27 L58 33 L50 28 L42 33 L35 27 Q26 28 26 41 Z" fill="' + hair + '"/>';
      case "wavy": // fuller wavy hair down the sides
        return '<path d="M24 47 Q22 14 50 13 Q78 14 76 47 Q73 35 74 30 Q67 35 62 30 Q56 37 50 30 Q44 37 38 30 Q33 35 26 30 Q27 35 24 47 Z" fill="' + hair + '"/>';
      case "bowl": // smooth rounded cut with a soft centre part
        return '<path d="M26 39 Q26 15 50 15 Q74 15 74 39 Q68 30 50 30 Q32 30 26 39 Z" fill="' + hair + '"/><path d="M50 16 V29" stroke="rgba(255,255,255,0.18)" stroke-width="1.6"/>';
      case "curly": // bumpy curls around the crown
        return '<path d="M27 39 Q23 31 29 27 Q28 19 36 20 Q38 13 46 17 Q50 12 55 17 Q63 13 65 20 Q73 19 72 27 Q77 31 73 39 Q66 29 50 29 Q34 29 27 39 Z" fill="' + hair + '"/>';
      case "spiky": // short hair standing up in little spikes on top
        return '<path d="M27 40 Q26 22 34 19 L36 11 L41 18 L45 9 L50 17 L55 9 L59 18 L64 11 L66 19 Q74 22 73 40 Q67 30 50 30 Q33 30 27 40 Z" fill="' + hair + '"/>';
      default: // short neat cap
        return '<path d="M28 37 Q28 16 50 16 Q72 16 72 37 Q65 27 50 27 Q35 27 28 37 Z" fill="' + hair + '"/>';
    }
  }
  function friend(spec) {
    spec = spec || {};
    const skin = spec.skin || "#e8b98c";
    const hair = spec.hair || "#241a14";
    const shirt = spec.shirt || "#5ec8ff";
    const svg = wrap(
      lit('<rect x="29" y="60" width="42" height="34" rx="13" fill="{F}"/>', shirt) +
      '<circle cx="26" cy="42" r="4.5" fill="' + skin + '"/><circle cx="74" cy="42" r="4.5" fill="' + skin + '"/>' +
      lit('<circle cx="50" cy="40" r="24" fill="{F}"/>', skin, DOME) +
      hairFor(spec.style, hair) +
      '<circle cx="42" cy="42" r="3" fill="#2a1a12"/><circle cx="58" cy="42" r="3" fill="#2a1a12"/>' +
      '<circle cx="38" cy="49" r="3.4" fill="rgba(255,120,120,0.26)"/><circle cx="62" cy="49" r="3.4" fill="rgba(255,120,120,0.26)"/>' +
      '<path d="M43 50 Q50 56 57 50" stroke="#2a1a12" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
    );
    // One of his real friends has a real picture (tools/buddy-art.py): their
    // portrait, with this drawing under it until it arrives. Every place that
    // shows who is who gets it from here.
    const T = global.JoshToys;
    return spec.pic && T && T.cover ? T.cover(spec.pic, 2, svg, true) : svg;
  }
  // Mom, Dad and Grandma, a portrait each off one sheet (tools/buddy-art.py), over
  // whatever the page showed before (an emoji). Anyone else is that emoji.
  const FAMILY = ["Mom", "Dad", "Grandma"];
  function family(name, old) {
    const T = global.JoshToys, k = FAMILY.indexOf(name);
    return k >= 0 && T && T.cover ? T.cover("family", k, old, true) : old;
  }

  // "What's Missing?" scenes — each is a set of named parts drawn from basic
  // shapes. fixable(name, without) draws the whole picture EXCEPT the `without`
  // part, so the child spots (and taps) the one that's gone. The part KEYS live
  // in content.js FIXABLE_SCENES (truth-tested); the drawings live here.
  const FIX_PARTS = {
    face: {
      base: lit('<circle cx="50" cy="52" r="34" fill="{F}" {S}/>', "#ffe0a3", DOME, 'stroke="#e6b25a" stroke-width="2.5"'),
      eyes: '<circle cx="39" cy="45" r="5" fill="#2a1a12"/><circle cx="61" cy="45" r="5" fill="#2a1a12"/>',
      nose: '<path d="M50 50 L44 62 H56 Z" fill="#e6a54d"/>',
      mouth: '<path d="M38 68 Q50 80 62 68" stroke="#c0392b" stroke-width="3.4" fill="none" stroke-linecap="round"/>',
    },
    house: {
      base: lit('<rect x="24" y="46" width="52" height="42" fill="{F}" {S}/>', "#ffd9a0", LIT, 'stroke="#d9a866" stroke-width="2"'),
      roof: lit('<path d="M18 46 L50 20 L82 46 Z" fill="{F}"/>', "#e0573c"),
      door: '<rect x="44" y="64" width="14" height="24" rx="2" fill="#8a5a2b"/>',
      window: '<rect x="30" y="54" width="12" height="12" fill="#bfe6ff" stroke="#6aa9d6" stroke-width="1.5"/>',
    },
    flower: {
      base: lit('<circle cx="50" cy="40" r="11" fill="{F}" {S}/>', "#ffd24d", DOME, 'stroke="#e0a800" stroke-width="1.5"'),
      petals: '<g fill="#ff8fc7">' + [0, 60, 120, 180, 240, 300].map((a) => {
        const rad = a * Math.PI / 180, x = 50 + 20 * Math.cos(rad), y = 40 + 20 * Math.sin(rad);
        return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="9"/>';
      }).join("") + "</g>",
      stem: '<rect x="47" y="51" width="6" height="36" fill="#5cbf6a"/>',
      leaf: '<ellipse cx="63" cy="70" rx="12" ry="6" fill="#7be08a" transform="rotate(-24 63 70)"/>',
    },
    snowman: {
      // Two separate lit() calls, not one two-shape template: the circles
      // overlap, and a combined pass would lay the BODY's gradient over the
      // already-drawn head. Each ball owns its own flat-then-lit pair.
      base: lit('<circle cx="50" cy="70" r="20" fill="{F}" {S}/>', "#f4f9ff", DOME, 'stroke="#c3d4e6" stroke-width="2"') +
        lit('<circle cx="50" cy="40" r="14" fill="{F}" {S}/>', "#f4f9ff", DOME, 'stroke="#c3d4e6" stroke-width="2"') +
        '<path d="M31 66 L14 58 M69 66 L86 58" stroke="#8a5a2b" stroke-width="2.5" stroke-linecap="round"/>' +
        '<circle cx="50" cy="64" r="2.5" fill="#3a4a5a"/><circle cx="50" cy="74" r="2.5" fill="#3a4a5a"/>',
      eyes: '<circle cx="45" cy="37" r="2.6" fill="#2a1a12"/><circle cx="55" cy="37" r="2.6" fill="#2a1a12"/>',
      nose: '<path d="M50 41 L62 44 L50 47 Z" fill="#ff8c33"/>',
      hat: '<rect x="38" y="20" width="24" height="7" rx="1" fill="#333"/><rect x="42" y="8" width="16" height="14" fill="#333"/>',
    },
  };
  function fixable(name, without) {
    const scene = FIX_PARTS[name];
    if (!scene) return wrap("");
    let inner = "";
    // petals/base draw first (behind), then features
    const order = ["stem", "leaf", "base", "petals", "roof", "hat", "window", "door", "eyes", "nose", "mouth"];
    for (const key of order) if (scene[key] && key !== without) inner += scene[key];
    return wrap(inner);
  }

  // 华丽's panda, in his red silk jacket.
  function panda() {
    const two = (s) => s + '<g transform="translate(100 0) scale(-1 1)">' + s + "</g>";
    return wrap(two('<circle cx="27" cy="22" r="11" fill="#2f2d39"/><ellipse cx="33" cy="92" rx="12" ry="7" fill="#2f2d39"/>') +
      '<ellipse cx="50" cy="76" rx="24" ry="19" fill="#d8272b"/><path d="M50 60 V92" stroke="#ffc93c" stroke-width="2.5"/>' +
      '<ellipse cx="50" cy="38" rx="32" ry="27" fill="#fbfaf7"/>' +
      two('<ellipse cx="37" cy="36" rx="7" ry="9" transform="rotate(20 37 36)" fill="#2f2d39"/><circle cx="38.5" cy="34" r="2" fill="#fff"/>') +
      '<ellipse cx="50" cy="45" rx="4" ry="3" fill="#2f2d39"/><path d="M43 51 Q50 58 57 51" fill="none" stroke="#2f2d39" stroke-width="2.4" stroke-linecap="round"/>');
  }

  // The same characters as real pictures (tools/buddy-art.py), each with its
  // drawing under it until the picture arrives. A game that shows a CROWD of them
  // takes them off one small sheet; `big` is the one who stands alone.
  const CROWD = ["#e23636", "#ec4e9c", "#2b6cff", "#38b000"]; // the order the heroes stand in on their sheet
  const over = (id, k, old) => (id && k >= 0 && global.JoshToys && global.JoshToys.cover ? global.JoshToys.cover(id, k, old, true) : old);
  const named = (list, test) => ((global.JoshContent || {})[list] || []).findIndex(test);
  const pic = {
    hero: (color) => over("heroes", CROWD.indexOf(color), hero(color)),
    big: (color) => { const h = ((global.JoshContent || {}).HEROES || [])[named("HEROES", (x) => x.color === color)]; return over(h && h.pic, 0, hero(color)); },
    pup: (p) => over("pack", named("PUPS", (x) => x.name === p.name), pup(p.collar, p.art)),
    number: (n, color) => over("numpals", n >= 1 && n <= 10 ? n - 1 : -1, numberFriend(n, color)),
    star: () => over("bud-star", 0, star("#ffd24d")),
    panda: (up) => over("bud-panda", up ? 1 : 0, panda()), // 华丽's own friend: 0 = hello, 1 = hooray
    cent: (n) => '<span class="cent cent--' + (n === 5 ? "nickel" : "penny") + '">' + n + "¢</span>",
  };

  // A flat shape (a circle, a star, an arrow: svg with no colour of its own) made
  // into a piece of plastic he could pick up: a side under it, soft corners, the
  // shared light over it and a rim along its edge. The side always hangs DOWN,
  // so a shape that is turned (`rot`) still lies on the same table under the
  // same lamp. `shadow`: the same piece with no light on it, so a shadow is
  // exactly the shape of the thing that throws it.
  function plastic(inner, color, o) {
    o = o || {};
    const at = '<g transform="translate(50 47) scale(0.86) translate(-50 -50)">';
    const turned = '<g transform="rotate(' + (o.rot || 0) + ' 50 50)">' + inner + "</g>";
    const side = o.shadow ? color : shade(color, -0.32);
    let deep = "";
    for (let d = 9; d > 0; d -= 3) deep += '<g transform="translate(0 ' + d + ')" fill="' + side + '" stroke="' + side + '" stroke-width="7" stroke-linejoin="round">' + turned + "</g>";
    return '<svg viewBox="0 0 100 100" class="plastic" aria-hidden="true">' + at + deep +
      '<g fill="' + color + '" stroke="' + color + '" stroke-width="7" stroke-linejoin="round">' + turned + "</g>" +
      (o.shadow ? "" : '<g fill="url(#jart-lit) none">' + turned + "</g>" +
        '<g transform="translate(50 50) scale(0.9) translate(-50 -51)" fill="none" stroke="#ffffff" stroke-opacity="0.42" stroke-width="3" stroke-linejoin="round">' + turned + "</g>") +
      "</g></svg>";
  }

  // A real SPLAT of paint: a wet blob that threw arms and drops as it landed, and
  // one run of paint that creeps down. Every one is different (`rnd` 0..1).
  function splat(color, rnd) {
    const R = rnd || Math.random, f = (v) => v.toFixed(1), arms = 9 + Math.floor(R() * 4), turn = R() * 6.28;
    let wet = '<circle r="24"/>', gloss = "";
    for (let i = 0; i < arms; i++) {
      const a = turn + (i + R() * 0.5) / arms * 6.28, far = 27 + R() * 13, x = Math.cos(a) * far, y = Math.sin(a) * far, w = 6 + R() * 6;
      wet += '<path d="M0 0L' + f(x) + " " + f(y) + '" stroke-width="' + f(w) + '"/><circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(w * (0.62 + R() * 0.3)) + '"/>';
      if (R() < 0.7) { const d = Math.min(47, far + 8 + R() * 6), r = 1.3 + R() * 2.4; wet += '<circle cx="' + f(Math.cos(a) * d) + '" cy="' + f(Math.sin(a) * d) + '" r="' + f(r) + '"/>'; }
      if (Math.sin(a) < 0.2 && far > 33) gloss += '<circle cx="' + f(x - 1.4) + '" cy="' + f(y - 1.8) + '" r="1.5"/>';
    }
    const dx = f(-12 + R() * 24);
    wet += '<path class="splat__run" d="M' + dx + " 8L" + dx + " " + f(40 + R() * 7) + '" stroke-width="7" stroke-dasharray="60"/>';
    const coat = (c, y) => '<g transform="translate(0 ' + y + ')" fill="' + c + '" stroke="' + c + '" stroke-width="0" stroke-linecap="round">' + wet + "</g>";
    return '<svg viewBox="-50 -50 100 104" aria-hidden="true">' + coat(shade(color, -0.3), 2.6) + coat(color, 0) +
      '<g fill="#fff" opacity="0.75">' + gloss + '</g><path d="M-16 -7C-14 -14 -7 -18 1 -18" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" opacity="0.8"/></svg>';
  }

  global.JoshArt = { splat, hero, numberFriend, pup, truck, star, rocket, balloon, home, kid, friend, family, fixable, shade, plastic, pic, CROWD };
  if (typeof module !== "undefined" && module.exports) module.exports = global.JoshArt;
})(typeof window !== "undefined" ? window : globalThis);
