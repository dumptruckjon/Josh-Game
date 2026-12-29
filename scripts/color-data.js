// 🎨 Color Book — ALL content (PLAN_COLOR.md): the twelve pages, their
// palettes, what comes alive and what is said. Dual export (window.ColorData +
// module.exports) so the tests read the real pages.
//
// Every page is an ORIGINAL drawing on a 200x200 sheet, built from the shape
// helpers in color-logic.js so the same polygons decide what is drawn, where
// each number goes, and what a tap hits. A region is painted in order: a later
// region covers an earlier one.
//
//   N(pts, n, part)   a region he paints with color n
//   F(pts, hex, part) a FIXED region, already colored (eyes, hubcaps, stars):
//                     anything too small to hold a readable number
//   I(pts, w, part)   an ink LINE drawn over the page (a smile, rungs)
//
// Pages 10-12 are color by MATH: a region with `sum: [a, b]` shows "a+b".

(function (global) {
  "use strict";
  const L = global.ColorLogic || (typeof require === "function" ? require("./color-logic.js") : null);
  if (!L) return;
  const { circle, ellipse, rect, star, poly, path, move, mirror, rotate, clipLine } = L;

  const INK = "#232634", WHITE = "#ffffff";
  const N = (pts, n, part, extra) => Object.assign({ pts, n, part: part || null }, extra || {});
  const F = (pts, fill, part) => ({ pts, fill, part: part || null });
  const I = (pts, w, part, color) => ({ pts, w: w || 2, part: part || null, color: color || INK });
  const S = (reg, a, b) => Object.assign(reg, { sum: [a, b] }); // a math label

  // A friendly cartoon eye: white, pupil looking a little forward, a glint.
  function eye(cx, cy, r, part, look) {
    const lx = look || 0.25;
    return [
      F(circle(cx, cy, r), WHITE, part),
      F(circle(cx + r * lx, cy + r * 0.05, r * 0.55), INK, part),
      F(circle(cx + r * lx + r * 0.18, cy - r * 0.2, r * 0.18), WHITE, part),
    ];
  }
  // An arc of a circle as a line (smiles).
  function arc(cx, cy, r, a0, a1, n) {
    const out = [], k = n || 14;
    for (let i = 0; i <= k; i++) { const t = ((a0 + ((a1 - a0) * i) / k) * Math.PI) / 180; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
    return out;
  }
  const cloud = (x, y, s, part) => F(path(`M${x - 22 * s} ${y + 8 * s} C${x - 30 * s} ${y + 8 * s} ${x - 30 * s} ${y - 6 * s} ${x - 20 * s} ${y - 6 * s} C${x - 18 * s} ${y - 18 * s} ${x - 2 * s} ${y - 20 * s} ${x + 4 * s} ${y - 10 * s} C${x + 10 * s} ${y - 18 * s} ${x + 26 * s} ${y - 14 * s} ${x + 24 * s} ${y - 2 * s} C${x + 32 * s} ${y} ${x + 30 * s} ${y + 8 * s} ${x + 22 * s} ${y + 8 * s} Z`), WHITE, part);
  // A wheel: a tire he paints and a hub that is already there.
  const wheel = (cx, cy, r, n, part, hub) => [N(circle(cx, cy, r), n, part), F(circle(cx, cy, r * 0.32), hub || "#c9ced8", part), F(circle(cx, cy, r * 0.12), INK, part)];

  // ---- 1. ☀️ Happy Sun --------------------------------------------------------
  function sun() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    for (let k = 0; k < 8; k++) {
      const a = k * 45 + 22.5;
      const p = (r, d) => [100 + Math.cos(((a + d) * Math.PI) / 180) * r, 100 + Math.sin(((a + d) * Math.PI) / 180) * r];
      regs.push(N([p(38, -21), p(94, 0), p(38, 21)], 3, "rays"));
    }
    regs.push(N(circle(100, 100, 52), 2, "face"));
    regs.push(F(ellipse(70, 112, 9, 6), "#ff9bb3", "face"), F(ellipse(130, 112, 9, 6), "#ff9bb3", "face"));
    regs.push(...eye(82, 90, 9, "face", 0), ...eye(118, 90, 9, "face", 0));
    return {
      id: "sun", name: "Happy Sun", say: "the happy sun", icon: "☀️",
      colors: [{ n: 1, hex: "#7cc8ff", name: "blue" }, { n: 2, hex: "#ffd43b", name: "yellow" }, { n: 3, hex: "#ff922b", name: "orange" }],
      regions: regs,
      ink: [I(arc(100, 110, 18, 25, 155), 3, "face")],
      alive: [{ part: "rays", anim: "spin" }, { part: "face", anim: "bob" }],
      cheer: "Look, the sun is shining!",
    };
  }

  // ---- 2. 🐟 Silly Fish -----------------------------------------------------
  function fish() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(F(path("M0 178 C40 166 80 186 120 174 C150 166 180 176 200 170 L200 200 L0 200 Z"), "#f3d79b"));
    regs.push(F(circle(36, 52, 7), "#e6f6ff"), F(circle(26, 34, 4.5), "#e6f6ff"), F(circle(44, 24, 3.5), "#e6f6ff"));
    regs.push(N(poly([[62, 100], [18, 62], [30, 100], [18, 140]]), 2, "fish"));
    regs.push(N(path("M74 76 C82 46 112 30 140 40 C128 52 126 64 132 76 Z"), 3, "fish"));
    regs.push(N(poly([[84, 124], [104, 164], [128, 124]]), 3, "fish"));
    regs.push(N(ellipse(108, 100, 52, 36), 2, "fish"));
    regs.push(N(ellipse(92, 100, 10, 32), 3, "fish"));
    regs.push(N(ellipse(122, 100, 10, 31), 3, "fish"));
    regs.push(...eye(142, 90, 10, "fish", 0.3));
    return {
      id: "fish", name: "Silly Fish", say: "the silly fish", icon: "🐟",
      colors: [{ n: 1, hex: "#4dabf7", name: "blue" }, { n: 2, hex: "#ff8c42", name: "orange" }, { n: 3, hex: "#ffe066", name: "yellow" }],
      regions: regs,
      ink: [I(arc(150, 108, 7, 20, 120), 2.6, "fish")],
      alive: [{ part: "fish", anim: "swim" }],
      cheer: "The fish is swimming!",
    };
  }

  // ---- 3. 🍦 Ice Cream ------------------------------------------------------
  function iceCream() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    [[28, 40], [168, 36], [24, 150], [174, 146]].forEach(([x, y]) => regs.push(N(circle(x, y, 11), 4)));
    const cone = poly([[62, 118], [138, 118], [100, 192]]);
    const coneAt = regs.length;
    regs.push(N(cone, 2, "treat"));
    regs.push(N(path("M58 114 C58 86 142 86 142 114 C142 126 132 124 130 132 C128 140 120 140 118 130 C116 122 108 124 106 134 C104 144 94 144 92 134 C90 124 82 124 80 132 C78 140 68 140 66 130 C64 122 58 124 58 114 Z"), 3, "treat"));
    regs.push(N(circle(100, 80, 32), 4, "treat"));
    regs.push(N(circle(100, 46, 26), 3, "treat"));
    regs.push(F(circle(100, 18, 8), "#e03131", "treat"));
    const spr = [["#ffd43b", 86, 40, 30], ["#4dabf7", 112, 38, -20], ["#ffffff", 98, 58, 70], ["#845ef7", 118, 54, 10], ["#ffd43b", 84, 60, -40]];
    spr.forEach(([c, x, y, a]) => regs.push(F(rotate(rect(x - 4, y - 1.6, 8, 3.2, 1.6), a, x, y), c, "treat")));
    const ink = [I([[100, 10], [103, 2], [110, 0]], 2.4, "treat")];
    for (let t = 1; t <= 4; t++) {
      const seg1 = clipLine([40 + t * 22, 118], [40 + t * 22 + 60, 198], cone);
      const seg2 = clipLine([160 - t * 22, 118], [160 - t * 22 - 60, 198], cone);
      if (seg1) ink.push(Object.assign(I(seg1, 1.6, "treat"), { after: coneAt }));
      if (seg2) ink.push(Object.assign(I(seg2, 1.6, "treat"), { after: coneAt }));
    }
    return {
      id: "icecream", name: "Ice Cream", say: "the ice cream", icon: "🍦",
      colors: [{ n: 1, hex: "#c9b6ff", name: "purple" }, { n: 2, hex: "#e0a458", name: "tan" }, { n: 3, hex: "#ff8fb1", name: "pink" }, { n: 4, hex: "#63e6be", name: "mint" }],
      regions: regs, ink,
      alive: [{ part: "treat", anim: "wobble" }],
      cheer: "Yum! What a big ice cream!",
    };
  }

  // ---- 4. 🚀 Rocket ---------------------------------------------------------
  function rocket() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    [[22, 26], [176, 40], [160, 170], [30, 120], [64, 176], [150, 100]].forEach(([x, y], i) => regs.push(F(star(x, y, i % 2 ? 5 : 6.5, i % 2 ? 2.2 : 2.8, 5), "#ffe066")));
    regs.push(N(circle(42, 58, 24), 3));
    regs.push(F(circle(34, 50, 5), "#c0e3ff"), F(circle(50, 66, 3.5), "#c0e3ff"));
    regs.push(N(path("M76 146 C76 172 90 188 100 200 C110 188 124 172 124 146 Z"), 4, "rocket"));
    regs.push(F(path("M94 148 C94 158 97 164 100 170 C103 164 106 158 106 148 Z"), "#ffe066", "rocket"));
    regs.push(N(path("M80 108 C64 118 56 138 58 158 L82 146 Z"), 2, "rocket"));
    regs.push(N(path("M120 108 C136 118 144 138 142 158 L118 146 Z"), 2, "rocket"));
    regs.push(N(path("M78 62 C78 50 122 50 122 62 L122 146 C122 152 78 152 78 146 Z"), 3, "rocket"));
    regs.push(N(path("M78 64 C78 40 92 22 100 12 C108 22 122 40 122 64 Z"), 2, "rocket"));
    regs.push(N(rect(78, 118, 44, 16), 2, "rocket"));
    regs.push(F(circle(100, 90, 15), "#c9ced8", "rocket"), F(circle(100, 90, 10.5), "#a5e3ff", "rocket"), F(ellipse(96, 86, 3.6, 2.4, -30), WHITE, "rocket"));
    return {
      id: "rocket", name: "Rocket", say: "the rocket", icon: "🚀",
      colors: [{ n: 1, hex: "#364fc7", name: "dark blue" }, { n: 2, hex: "#f03e3e", name: "red" }, { n: 3, hex: "#74c0fc", name: "light blue" }, { n: 4, hex: "#ff922b", name: "orange" }],
      regions: regs, ink: [],
      alive: [{ part: "rocket", anim: "launch" }],
      cheer: "Three, two, one, blast off!",
    };
  }

  // ---- 5. 🦕 Dinosaur -------------------------------------------------------
  function dino() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(36, 36, 18), 4));
    regs.push(cloud(140, 30, 0.9));
    regs.push(N(path("M0 160 C40 150 80 158 120 152 C150 148 180 154 200 150 L200 200 L0 200 Z"), 2));
    regs.push(F(rect(184, 112, 9, 44, 3), "#a0703c"));
    regs.push(N(circle(188, 100, 19), 2));
    // the legs at the back, then the body over them
    regs.push(N(rect(68, 140, 18, 42, 7), 3, "dino"), N(rect(124, 140, 18, 42, 7), 3, "dino"));
    regs.push(N(path("M66 132 C46 138 26 132 8 116 C24 142 46 156 72 152 Z"), 3, "dino"));
    regs.push(N(path("M128 114 C138 92 140 72 142 58 L164 60 C164 80 158 110 148 132 Z"), 3, "dino"));
    regs.push(N(ellipse(105, 130, 48, 30), 3, "dino"));
    regs.push(N(ellipse(160, 54, 20, 14, -8), 3, "dino"));
    regs.push(N(ellipse(105, 150, 30, 9), 4, "dino"));
    regs.push(N(ellipse(88, 118, 10, 8), 5, "dino"), N(ellipse(116, 112, 11, 8), 5, "dino"), N(ellipse(128, 132, 9, 7.5), 5, "dino"));
    regs.push(...eye(166, 50, 6, "dino", 0.3));
    regs.push(F(circle(176, 56, 1.5), INK, "dino"));
    return {
      id: "dino", name: "Dinosaur", say: "the dinosaur", icon: "🦕",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#69db7c", name: "green" }, { n: 3, hex: "#38b2ac", name: "teal" }, { n: 4, hex: "#ffd43b", name: "yellow" }, { n: 5, hex: "#ff922b", name: "orange" }],
      regions: regs,
      ink: [I(arc(162, 60, 8, 30, 110), 2.2, "dino")],
      alive: [{ part: "dino", anim: "stomp" }],
      cheer: "Stomp, stomp! The dinosaur is walking!",
    };
  }

  // ---- 6. 🚛 Dump Truck -----------------------------------------------------
  function dumpTruck() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(170, 32, 17), 3));
    regs.push(cloud(60, 32, 0.85));
    regs.push(N(rect(0, 164, 200, 36), 2));
    // the bed and its load tip together (part "bed")
    regs.push(N(path("M30 72 C34 46 58 36 74 46 C84 30 106 34 114 52 C118 58 118 66 116 72 Z"), 2, "bed"));
    regs.push(N(poly([[26, 66], [118, 66], [112, 134], [34, 134]]), 3, "bed"));
    regs.push(N(rect(114, 82, 62, 58, 10), 3, "cab"));
    regs.push(N(rect(124, 90, 40, 26, 6), 5, "cab"));
    regs.push(F(rect(22, 134, 160, 12, 4), "#495057", "cab"));
    regs.push(F(rect(170, 120, 12, 8, 3), "#ffe066", "cab"));
    regs.push(...wheel(58, 160, 22, 4, "cab"), ...wheel(146, 160, 22, 4, "cab"));
    return {
      id: "dumptruck", name: "Dump Truck", say: "the dump truck", icon: "🚛",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#a9744f", name: "brown" }, { n: 3, hex: "#ffc31f", name: "yellow" }, { n: 4, hex: "#495057", name: "gray" }, { n: 5, hex: "#3b8fe0", name: "blue" }],
      regions: regs,
      ink: [I([[40, 80], [110, 80]], 1.6, "bed"), I([[38, 100], [108, 100]], 1.6, "bed")],
      alive: [{ part: "bed", anim: "tip", origin: [116, 134] }, { part: "cab", anim: "rumble" }],
      cheer: "Dump it! Look at all that dirt!",
    };
  }

  // ---- 7. 🚒 Fire Truck -----------------------------------------------------
  function fireTruck() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(cloud(48, 30, 0.8), cloud(150, 44, 0.7));
    regs.push(N(rect(0, 166, 200, 34), 2));
    [12, 62, 112, 162].forEach((x) => regs.push(F(rect(x, 182, 26, 5, 2), "#f8f9fa")));
    regs.push(N(rect(12, 92, 124, 60, 6), 3, "truck"));
    regs.push(N(rect(128, 70, 62, 82, 12), 3, "truck"));
    regs.push(N(rect(140, 80, 38, 26, 6), 5, "truck"));
    regs.push(N(rect(18, 72, 112, 18, 3), 4, "truck"));
    regs.push(N(rect(12, 124, 178, 15), 4, "truck"));
    regs.push(N(rect(150, 56, 22, 16, 6), 5, "siren"));
    regs.push(F(circle(40, 110, 9), "#ced4da", "truck"), F(circle(40, 110, 4), "#868e96", "truck"));
    regs.push(...wheel(42, 162, 20, 6, "truck"), ...wheel(98, 162, 20, 6, "truck"), ...wheel(158, 162, 20, 6, "truck"));
    const ink = [];
    for (let x = 40; x < 130; x += 24) ink.push(I([[x, 72], [x, 90]], 2, "truck"));
    return {
      id: "firetruck", name: "Fire Truck", say: "the fire truck", icon: "🚒",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#868e96", name: "gray" }, { n: 3, hex: "#f03e3e", name: "red" }, { n: 4, hex: "#ffd43b", name: "yellow" }, { n: 5, hex: "#4dabf7", name: "blue" }, { n: 6, hex: "#343a40", name: "black" }],
      regions: regs, ink,
      alive: [{ part: "siren", anim: "flash" }, { part: "truck", anim: "rumble" }],
      cheer: "Wee-woo! The fire truck is on its way!",
    };
  }

  // ---- 8. 🏰 Castle ---------------------------------------------------------
  function castle() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(cloud(40, 28, 0.8), cloud(166, 22, 0.7));
    regs.push(N(path("M0 150 C40 128 90 138 120 146 C150 130 180 134 200 140 L200 200 L0 200 Z"), 2));
    // flags and poles first, so the roofs sit over their poles
    for (const x of [44, 156]) {
      regs.push(F(rect(x - 1.5, 14, 3, 30, 1), "#5c5f66", "castle"));
      regs.push(N(path(`M${x + 1} 16 C${x + 12} 12 ${x + 20} 22 ${x + 30} 18 L${x + 30} 36 C${x + 20} 40 ${x + 12} 30 ${x + 1} 34 Z`), 5, "flag"));
    }
    const tower = (x) => path(`M${x} 78 L${x} 70 L${x + 10} 70 L${x + 10} 78 L${x + 17} 78 L${x + 17} 70 L${x + 27} 70 L${x + 27} 78 L${x + 34} 78 L${x + 34} 70 L${x + 44} 70 L${x + 44} 186 L${x} 186 Z`);
    regs.push(N(tower(22), 3, "castle"), N(tower(134), 3, "castle"));
    regs.push(N(path("M60 112 L60 102 L72 102 L72 112 L84 112 L84 102 L96 102 L96 112 L104 112 L104 102 L116 102 L116 112 L128 112 L128 102 L140 102 L140 186 L60 186 Z"), 3, "castle"));
    regs.push(N(poly([[18, 76], [44, 34], [70, 76]]), 4, "castle"), N(poly([[130, 76], [156, 34], [182, 76]]), 4, "castle"));
    regs.push(N(path("M84 186 L84 150 C84 128 116 128 116 150 L116 186 Z"), 6, "castle"));
    for (const [x, y] of [[36, 108], [148, 108], [36, 144], [148, 144]]) regs.push(F(path(`M${x} ${y + 14} L${x} ${y + 4} C${x} ${y - 3} ${x + 16} ${y - 3} ${x + 16} ${y + 4} L${x + 16} ${y + 14} Z`), INK, "castle"));
    regs.push(F(circle(100, 124, 6), "#ffd43b", "castle"));
    return {
      id: "castle", name: "Castle", say: "the castle", icon: "🏰",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#69db7c", name: "green" }, { n: 3, hex: "#adb5bd", name: "gray" }, { n: 4, hex: "#9775fa", name: "purple" }, { n: 5, hex: "#f03e3e", name: "red" }, { n: 6, hex: "#a9744f", name: "brown" }],
      regions: regs,
      ink: [I([[100, 140], [100, 186]], 1.6, "castle")],
      alive: [{ part: "flag", anim: "wave" }],
      cheer: "The flags are waving on your castle!",
    };
  }

  // ---- 9. 🏴‍☠️ Pirate Ship ------------------------------------------------------
  function pirateShip() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(170, 34, 18), 6));
    regs.push(cloud(42, 30, 0.8));
    regs.push(N(path("M0 150 C30 140 60 156 100 146 C140 136 170 152 200 144 L200 200 L0 200 Z"), 2));
    regs.push(F(rect(97, 24, 6, 120, 2), "#7a4b2a", "ship"));
    regs.push(N(path("M103 22 L141 26 L141 50 L103 46 Z"), 7, "ship"));
    regs.push(N(path("M58 52 C78 48 92 48 96 52 L96 98 C88 102 74 102 56 98 C62 84 62 66 58 52 Z"), 4, "ship"));
    regs.push(N(path("M104 52 C118 48 136 48 148 52 C144 66 144 84 150 98 C134 102 116 102 104 98 Z"), 4, "ship"));
    regs.push(N(path("M58 64 C72 62 86 62 96 64 L96 79 C86 77 72 77 60 79 C61 74 61 69 58 64 Z"), 5, "ship"));
    regs.push(N(path("M104 64 C118 62 132 62 146 64 C145 69 145 74 147 79 C132 77 118 77 104 79 Z"), 5, "ship"));
    regs.push(N(path("M26 108 L174 108 C168 132 156 148 140 152 L60 152 C44 148 32 132 26 108 Z"), 3, "ship"));
    for (const x of [62, 92, 122]) regs.push(F(circle(x + 8, 126, 6.5), "#ffe8a3", "ship"), F(circle(x + 8, 126, 4), INK, "ship"));
    regs.push(N(path("M0 166 C24 156 44 170 70 162 C96 154 118 170 144 162 C168 154 186 166 200 160 L200 200 L0 200 Z"), 2));
    return {
      id: "pirate", name: "Pirate Ship", say: "the pirate ship", icon: "🏴‍☠️",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#1c7ed6", name: "blue" }, { n: 3, hex: "#a9744f", name: "brown" }, { n: 4, hex: "#ffe8b5", name: "cream" }, { n: 5, hex: "#f03e3e", name: "red" }, { n: 6, hex: "#ffd43b", name: "yellow" }, { n: 7, hex: "#343a40", name: "black" }],
      regions: regs,
      ink: [I([[26, 108], [174, 108]], 2, "ship")],
      alive: [{ part: "ship", anim: "rock", origin: [100, 150] }],
      cheer: "Ahoy! The pirate ship is sailing!",
    };
  }

  // ---- 10. 🤖 Robot (color by math) -------------------------------------------
  function robot() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    for (const [x, y] of [[26, 30], [174, 34], [22, 170], [178, 168]]) regs.push(N(star(x, y, 18, 8.5, 5), 6));
    regs.push(F(rect(98, 18, 4, 18, 2), "#5c5f66", "head"));
    regs.push(N(circle(100, 18, 9), 3, "head"));
    regs.push(N(rect(64, 34, 72, 52, 12), 2, "head"));
    regs.push(...eye(84, 56, 9, "head", 0), ...eye(116, 56, 9, "head", 0));
    regs.push(N(rect(78, 68, 44, 15, 6), 4, "head"));
    regs.push(F(rect(92, 86, 16, 8, 2), "#868e96"));
    regs.push(N(rect(68, 136, 22, 40, 6), 2), N(rect(110, 136, 22, 40, 6), 2));
    regs.push(N(rect(60, 172, 34, 16, 7), 7), N(rect(106, 172, 34, 16, 7), 7));
    regs.push(S(N(rect(26, 96, 26, 50, 12), 2), 1, 1));
    regs.push(S(N(rect(148, 96, 26, 50, 12), 2, "arm"), 1, 1));
    regs.push(N(circle(39, 152, 11), 7), N(circle(161, 152, 11), 7, "arm"));
    regs.push(N(rect(52, 92, 96, 52, 12), 2));
    regs.push(S(N(rect(70, 100, 60, 26, 6), 5), 2, 3));
    regs.push(N(circle(76, 135, 8), 3), N(circle(100, 135, 8), 4), N(circle(124, 135, 8), 6));
    const ink = [];
    return {
      id: "robot", name: "Robot", say: "the robot", icon: "🤖", math: true,
      colors: [{ n: 1, hex: "#d0ebff", name: "light blue" }, { n: 2, hex: "#adb5bd", name: "silver" }, { n: 3, hex: "#f03e3e", name: "red" }, { n: 4, hex: "#ffd43b", name: "yellow" }, { n: 5, hex: "#51cf66", name: "green" }, { n: 6, hex: "#ff922b", name: "orange" }, { n: 7, hex: "#7950f2", name: "purple" }],
      regions: regs, ink,
      alive: [{ part: "arm", anim: "wave", origin: [155, 102] }, { part: "head", anim: "bob" }],
      cheer: "Beep boop! The robot says hello!",
    };
  }

  // ---- 11. 🐉 Dragon (color by math) --------------------------------------------
  function dragon() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(path("M0 124 L26 76 L46 106 L74 60 L104 116 L0 116 Z"), 8));
    regs.push(F(path("M64 78 L74 60 L84 78 L78 74 L72 80 Z"), WHITE), F(path("M19 88 L26 76 L33 88 L28 85 L24 90 Z"), WHITE));
    regs.push(S(N(path("M0 160 C40 148 90 158 130 152 C160 148 184 154 200 150 L200 200 L0 200 Z"), 2), 1, 1));
    // tail, body, belly, legs, the wing over the back, then neck and head
    regs.push(N(path("M58 150 C36 164 14 154 8 128 C24 142 40 140 62 130 Z"), 3, "dragon"));
    regs.push(N(poly([[0, 112], [28, 102], [22, 148]]), 6, "dragon"));
    regs.push(N(rect(60, 150, 20, 34, 8), 3, "dragon"), N(rect(98, 150, 20, 34, 8), 3, "dragon"));
    regs.push(S(N(ellipse(88, 136, 40, 28), 3, "dragon"), 1, 2));
    regs.push(N(ellipse(94, 148, 24, 11), 4, "dragon"));
    for (const [x, y] of [[66, 108], [84, 104], [102, 108]]) regs.push(F(poly([[x - 7, y + 4], [x, y - 8], [x + 7, y + 4]]), "#ff922b", "dragon"));
    regs.push(S(N(path("M96 118 C94 78 74 40 38 24 Q34 52 16 72 Q30 80 34 96 Q48 98 54 110 Q66 112 74 128 Z"), 5, "wing"), 2, 3));
    regs.push(N(path("M104 126 C114 108 120 94 126 82 L146 88 C140 104 130 122 120 136 Z"), 3, "dragon"));
    regs.push(F(poly([[128, 62], [124, 42], [138, 56]]), "#ff922b", "dragon"), F(poly([[142, 56], [146, 38], [154, 56]]), "#ff922b", "dragon"));
    regs.push(N(path("M124 70 C128 54 152 50 162 60 C176 60 182 70 180 80 C178 90 166 92 156 90 L136 90 C126 86 122 78 124 70 Z"), 3, "dragon"));
    regs.push(N(path("M168 80 C176 76 182 72 186 62 C188 70 192 72 198 68 C194 76 196 80 200 82 C196 88 198 94 200 100 C192 96 186 98 182 104 C180 96 174 92 168 90 Z"), 7, "fire"));
    regs.push(...eye(146, 68, 6.5, "dragon", 0.3));
    regs.push(F(circle(172, 72, 1.6), INK, "dragon"));
    return {
      id: "dragon", name: "Dragon", say: "the dragon", icon: "🐉", math: true,
      colors: [{ n: 1, hex: "#ffe3e3", name: "pink" }, { n: 2, hex: "#8ce99a", name: "green" }, { n: 3, hex: "#37b24d", name: "dark green" }, { n: 4, hex: "#ffd43b", name: "yellow" }, { n: 5, hex: "#9775fa", name: "purple" }, { n: 6, hex: "#ff922b", name: "orange" }, { n: 7, hex: "#f03e3e", name: "red" }, { n: 8, hex: "#868e96", name: "gray" }],
      regions: regs,
      ink: [I(arc(162, 84, 7, 30, 100), 2, "dragon")],
      alive: [{ part: "wing", anim: "flap", origin: [74, 118] }, { part: "fire", anim: "flicker", origin: [170, 84] }],
      cheer: "Roar! The dragon is breathing fire!",
    };
  }

  // ---- 12. 🛻 Monster Truck (color by math) -------------------------------------
  function monsterTruck() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(32, 30, 18), 8));
    regs.push(cloud(140, 28, 0.85));
    regs.push(N(path("M0 108 C40 92 80 104 110 98 C150 90 180 100 200 94 L200 140 L0 140 Z"), 7));
    regs.push(S(N(path("M0 170 C40 160 90 172 130 164 C160 158 184 166 200 162 L200 200 L0 200 Z"), 2), 1, 1));
    regs.push(F(rect(46, 120, 108, 10, 4), "#495057", "truck"));
    regs.push(S(N(path("M20 104 L72 104 L86 76 L140 76 L152 104 L184 106 C188 108 188 126 184 130 L20 130 C16 126 16 108 20 104 Z"), 3, "truck"), 1, 2));
    regs.push(N(path("M92 84 L118 84 L118 102 L84 102 Z"), 5, "truck"));
    regs.push(N(path("M124 84 L136 84 L144 102 L124 102 Z"), 5, "truck"));
    regs.push(N(path("M26 110 C40 100 50 118 62 104 C70 116 82 106 92 114 L92 128 L26 128 Z"), 6, "truck"));
    regs.push(F(rect(178, 110, 8, 8, 3), "#ffe066", "truck"));
    for (const x of [52, 148]) {
      regs.push(N(circle(x, 156, 33), 4, "wheels"));
      regs.push(N(circle(x, 156, 13), 8, "wheels"));
    }
    const ink = [];
    for (const x of [52, 148]) for (let k = 0; k < 10; k++) {
      const a = (k * 36 * Math.PI) / 180;
      ink.push(I([[x + Math.cos(a) * 29, 156 + Math.sin(a) * 29], [x + Math.cos(a) * 33, 156 + Math.sin(a) * 33]], 2.6, "wheels"));
    }
    return {
      id: "monster", name: "Monster Truck", say: "the monster truck", icon: "🛻", math: true,
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#a9744f", name: "brown" }, { n: 3, hex: "#1c7ed6", name: "blue" }, { n: 4, hex: "#343a40", name: "black" }, { n: 5, hex: "#66d9e8", name: "light blue" }, { n: 6, hex: "#ff6b00", name: "orange" }, { n: 7, hex: "#82c91e", name: "green" }, { n: 8, hex: "#ffd43b", name: "yellow" }],
      regions: regs, ink,
      alive: [{ part: "truck", anim: "bounce" }, { part: "wheels", anim: "bounce" }],
      cheer: "Vroom! The monster truck jumps!",
    };
  }

  // ===== The other shelves (the owner, 2026-11-25: "all six") ==============
  const D_ = (reg, a, b) => Object.assign(reg, { diff: [a, b] }); // a take-away label

  // A circle cut in half down x = cx (a ladybug's wing case).
  function halfCircle(cx, cy, r, side) {
    const out = [[cx, cy - r]];
    for (let k = 0; k <= 24; k++) { const t = -Math.PI / 2 + (side * Math.PI * k) / 24; out.push([cx + Math.cos(t) * r * side * side, cy + Math.sin(t) * r]); }
    return out.map((q) => [cx + Math.abs(q[0] - cx) * side, q[1]]);
  }

  // ---- 🎲 Count the dots: each shape shows a die's dots; count them, find the pot
  function ladybug() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(ellipse(100, 140, 96, 54, -8), 2, "bug"));
    regs.push(F(circle(100, 60, 22), INK, "bug"));
    regs.push(...eye(91, 54, 5, "bug", 0), ...eye(109, 54, 5, "bug", 0));
    regs.push(N(halfCircle(100, 112, 50, -1), 3, "bug"), N(halfCircle(100, 112, 50, 1), 3, "bug"));
    for (const [x, y] of [[66, 96], [134, 96], [70, 140], [130, 140]]) regs.push(F(circle(x, y, 7), INK, "bug"));
    return {
      id: "ladybug", name: "Ladybug", say: "the ladybug", icon: "🐞", label: "dots",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#69db7c", name: "green" }, { n: 3, hex: "#f03e3e", name: "red" }],
      regions: regs,
      ink: [I([[92, 42], [82, 22]], 2.4, "bug"), I([[108, 42], [118, 22]], 2.4, "bug"), I([[100, 64], [100, 160]], 2.4, "bug")],
      alive: [{ part: "bug", anim: "wobble" }],
      cheer: "The ladybug is ready to fly!",
    };
  }
  function caterpillar() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(168, 34, 22), 3));
    regs.push(cloud(56, 30, 0.85));
    regs.push(N(path("M0 156 C40 146 80 160 120 150 C150 144 180 152 200 146 L200 200 L0 200 Z"), 2));
    const xs = [30, 62, 94, 126];
    xs.forEach((x, k) => regs.push(N(circle(x, 128, 22), k % 2 ? 4 : 3, "bug")));
    regs.push(F(circle(160, 112, 26), "#9775fa", "bug"));
    regs.push(...eye(152, 104, 6, "bug", 0.3), ...eye(170, 104, 6, "bug", 0.3));
    return {
      id: "caterpillar", name: "Caterpillar", say: "the caterpillar", icon: "🐛", label: "dots",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#40c057", name: "green" }, { n: 3, hex: "#ffd43b", name: "yellow" }, { n: 4, hex: "#9775fa", name: "purple" }],
      regions: regs,
      ink: [I(arc(162, 118, 8, 30, 150), 2.2, "bug"), I([[150, 88], [142, 70]], 2.2, "bug"), I([[170, 88], [178, 70]], 2.2, "bug")],
      alive: [{ part: "bug", anim: "swim" }],
      cheer: "Wiggle, wiggle! The caterpillar is crawling!",
    };
  }
  function flowerPot() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(F(rect(96, 92, 8, 60, 3), "#2f9e44", "flower"));
    regs.push(N(ellipse(70, 122, 28, 15, -25), 2, "flower"), N(ellipse(130, 122, 28, 15, 25), 2, "flower"));
    for (let k = 0; k < 6; k++) {
      const a = (k * 60 - 90) * Math.PI / 180;
      regs.push(N(ellipse(100 + Math.cos(a) * 36, 64 + Math.sin(a) * 36, 22, 16, k * 60 - 90), 3, "flower"));
    }
    regs.push(N(circle(100, 64, 20), 4, "flower"));
    regs.push(N(poly([[52, 142], [148, 142], [134, 198], [66, 198]]), 5));
    return {
      id: "flowerpot", name: "Flower Pot", say: "the flower pot", icon: "🌼", label: "dots",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#69db7c", name: "green" }, { n: 3, hex: "#ff8fb1", name: "pink" }, { n: 4, hex: "#ffd43b", name: "yellow" }, { n: 5, hex: "#a9744f", name: "brown" }],
      regions: regs,
      ink: [],
      alive: [{ part: "flower", anim: "wobble" }],
      cheer: "Your flower is growing!",
    };
  }

  // ---- 🏮 一 二 三: the numbers are written in Chinese
  function panda() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    for (const x of [8, 172]) {
      regs.push(N(rect(x, 0, 22, 200, 4), 2));
      regs.push(N(ellipse(x + (x < 100 ? 30 : -8), 54, 22, 10, x < 100 ? -25 : 25), 2));
    }
    regs.push(N(circle(64, 50, 16), 3, "panda"), N(circle(136, 50, 16), 3, "panda"));
    regs.push(N(ellipse(56, 150, 21, 31, 20), 3, "panda"), N(ellipse(144, 150, 21, 31, -20), 3, "panda"));
    regs.push(F(ellipse(100, 154, 46, 40), WHITE, "panda"));
    regs.push(N(ellipse(74, 186, 22, 13), 3, "panda"), N(ellipse(126, 186, 22, 13), 3, "panda"));
    regs.push(F(circle(100, 84, 46), WHITE, "panda"));
    regs.push(N(ellipse(80, 82, 13, 16, 20), 3, "panda"), N(ellipse(120, 82, 13, 16, -20), 3, "panda"));
    regs.push(F(circle(82, 76, 4.5), WHITE, "panda"), F(circle(118, 76, 4.5), WHITE, "panda"));
    regs.push(F(ellipse(100, 100, 7, 5), INK, "panda"));
    return {
      id: "panda", name: "Panda", say: "the panda", icon: "🐼", label: "zh",
      colors: [{ n: 1, hex: "#d3f9d8", name: "light green" }, { n: 2, hex: "#40c057", name: "green" }, { n: 3, hex: "#343a40", name: "black" }],
      regions: regs,
      ink: [I(arc(100, 104, 9, 30, 150), 2.4, "panda")],
      alive: [{ part: "panda", anim: "bob" }],
      cheer: "The panda says hello!", cheerZh: "你好",
    };
  }
  function lantern() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(34, 34, 20), 3));
    [[160, 22], [184, 50], [70, 20], [24, 176], [176, 178]].forEach(([x, y]) => regs.push(F(star(x, y, 5, 2.2, 5), "#ffe066")));
    regs.push(F(rect(98, 0, 4, 42, 1), "#ffd43b", "lantern"));
    regs.push(N(rect(70, 28, 60, 22, 5), 3, "lantern"));
    regs.push(N(ellipse(100, 100, 66, 52), 2, "lantern"));
    regs.push(N(ellipse(100, 100, 24, 52), 4, "lantern"));
    regs.push(N(rect(74, 146, 52, 18, 5), 3, "lantern"));
    regs.push(F(rect(97, 164, 6, 30, 2), "#f03e3e", "lantern"));
    return {
      id: "lantern", name: "Lantern", say: "the lantern", icon: "🏮", label: "zh",
      colors: [{ n: 1, hex: "#364fc7", name: "dark blue" }, { n: 2, hex: "#f03e3e", name: "red" }, { n: 3, hex: "#ffd43b", name: "yellow" }, { n: 4, hex: "#ff922b", name: "orange" }],
      regions: regs,
      ink: [I([[52, 64], [52, 136]], 1.6, "lantern"), I([[148, 64], [148, 136]], 1.6, "lantern")],
      alive: [{ part: "lantern", anim: "rock", origin: [100, 0] }],
      cheer: "The lantern is glowing!", cheerZh: "新年快乐",
    };
  }
  function dragonBoat() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(170, 32, 18), 4));
    regs.push(N(path("M0 110 L40 60 L76 104 L112 50 L160 104 L200 76 L200 130 L0 130 Z"), 5));
    regs.push(N(rect(0, 128, 200, 72), 2));
    for (const x of [52, 82, 112, 142]) regs.push(F(rect(x - 7, 100, 14, 22, 6), "#e8590c", "boat"), F(circle(x, 94, 7.5), "#ffd8a8", "boat"));
    regs.push(N(path("M14 118 L186 118 C176 146 156 156 130 158 L70 158 C44 156 24 146 14 118 Z"), 3, "boat"));
    regs.push(N(path("M160 120 C164 96 176 84 196 86 C200 98 194 108 184 112 L176 120 Z"), 4, "boat"));
    regs.push(N(poly([[0, 78], [38, 118], [0, 118]]), 4, "boat"));
    regs.push(...eye(184, 96, 4, "boat", 0.3));
    regs.push(N(path("M0 172 C30 162 60 178 100 168 C140 158 170 176 200 166 L200 200 L0 200 Z"), 2));
    return {
      id: "dragonboat", name: "Dragon Boat", say: "the dragon boat", icon: "🛶", label: "zh",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#1c7ed6", name: "blue" }, { n: 3, hex: "#f03e3e", name: "red" }, { n: 4, hex: "#ffd43b", name: "yellow" }, { n: 5, hex: "#40c057", name: "green" }],
      regions: regs,
      ink: [52, 82, 112, 142].map((x) => I([[x + 6, 108], [x - 16, 170]], 2.6, "boat", "#7a4b2a")),
      alive: [{ part: "boat", anim: "rock", origin: [100, 150] }],
      cheer: "Row, row! The dragon boat is racing!",
    };
  }

  // ---- ➖ Take away: a shape shows a−b; color it with what is left
  function snowman() {
    const regs = [D_(N(rect(0, 0, 200, 200), 1), 3, 2)];
    regs.push(D_(N(circle(162, 36, 22), 5), 7, 2));
    [[30, 30], [70, 50], [120, 20], [24, 96], [186, 96]].forEach(([x, y]) => regs.push(F(star(x, y, 5, 2.2, 5), "#ffe066")));
    regs.push(D_(N(path("M0 150 C40 138 80 148 120 140 C150 134 180 144 200 138 L200 200 L0 200 Z"), 2), 4, 2));
    regs.push(F(circle(100, 150, 40), WHITE, "snowman"), F(circle(100, 92, 30), WHITE, "snowman"));
    regs.push(N(rect(68, 112, 64, 16, 7), 4, "snowman"));
    regs.push(N(rect(70, 66, 60, 18, 4), 3, "snowman"), D_(N(rect(80, 26, 40, 42, 4), 3, "snowman"), 5, 2));
    regs.push(F(circle(90, 90, 3.5), INK, "snowman"), F(circle(110, 90, 3.5), INK, "snowman"));
    regs.push(F(poly([[100, 96], [124, 100], [100, 102]]), "#ff922b", "snowman"));
    for (const y of [140, 154, 168]) regs.push(F(circle(100, y, 3.5), INK, "snowman"));
    return {
      id: "snowman", name: "Snowman", say: "the snowman", icon: "⛄", math: true,
      colors: [{ n: 1, hex: "#364fc7", name: "dark blue" }, { n: 2, hex: "#a5d8ff", name: "light blue" }, { n: 3, hex: "#343a40", name: "black" }, { n: 4, hex: "#f03e3e", name: "red" }, { n: 5, hex: "#ffd43b", name: "yellow" }],
      regions: regs, ink: [],
      alive: [{ part: "snowman", anim: "wobble" }],
      cheer: "Brrr! The snowman says hello!",
    };
  }
  function hotAirBalloon() {
    const regs = [D_(N(rect(0, 0, 200, 200), 1), 2, 1)];
    regs.push(cloud(40, 40, 0.9), cloud(166, 70, 0.75));
    regs.push(D_(N(path("M0 168 C40 150 80 164 120 154 C150 146 180 158 200 150 L200 200 L0 200 Z"), 4), 6, 2));
    regs.push(F(poly([[74, 128], [80, 128], [92, 152], [88, 152]]), "#7a4b2a", "balloon"), F(poly([[126, 128], [120, 128], [108, 152], [112, 152]]), "#7a4b2a", "balloon"));
    regs.push(D_(N(path("M100 14 C150 14 164 54 156 82 C148 108 124 120 114 130 L86 130 C76 120 52 108 44 82 C36 54 50 14 100 14 Z"), 2, "balloon"), 4, 2));
    regs.push(N(ellipse(100, 70, 30, 56), 3, "balloon"));
    regs.push(D_(N(ellipse(100, 70, 13, 56), 6, "balloon"), 9, 3));
    regs.push(D_(N(rect(82, 150, 36, 28, 5), 5, "balloon"), 6, 1));
    return {
      id: "balloon", name: "Hot Air Balloon", say: "the hot air balloon", icon: "🎈", math: true,
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#f03e3e", name: "red" }, { n: 3, hex: "#ffd43b", name: "yellow" }, { n: 4, hex: "#40c057", name: "green" }, { n: 5, hex: "#a9744f", name: "brown" }, { n: 6, hex: "#9775fa", name: "purple" }],
      regions: regs, ink: [],
      alive: [{ part: "balloon", anim: "bob" }],
      cheer: "Up, up and away!",
    };
  }
  function sailboat() {
    const regs = [D_(N(rect(0, 0, 200, 200), 1), 4, 3)];
    regs.push(D_(N(circle(36, 36, 22), 6), 8, 2));
    regs.push(cloud(150, 30, 0.8));
    regs.push(D_(N(rect(0, 134, 200, 66), 2), 5, 3));
    regs.push(F(rect(97, 22, 6, 112, 2), "#7a4b2a", "boat"));
    regs.push(D_(N(poly([[94, 26], [94, 118], [38, 118]]), 3, "boat"), 7, 4));
    regs.push(D_(N(poly([[106, 34], [106, 118], [156, 118]]), 4, "boat"), 6, 2));
    regs.push(D_(N(path("M28 122 L172 122 C164 140 150 150 134 152 L66 152 C50 150 36 140 28 122 Z"), 5, "boat"), 8, 3));
    regs.push(N(path("M0 172 C30 162 60 178 100 168 C140 158 170 176 200 166 L200 200 L0 200 Z"), 2));
    return {
      id: "sailboat", name: "Sailboat", say: "the sailboat", icon: "⛵", math: true,
      colors: [{ n: 1, hex: "#d0ebff", name: "light blue" }, { n: 2, hex: "#1c7ed6", name: "blue" }, { n: 3, hex: "#ffd43b", name: "yellow" }, { n: 4, hex: "#f03e3e", name: "red" }, { n: 5, hex: "#a9744f", name: "brown" }, { n: 6, hex: "#ff922b", name: "orange" }],
      regions: regs, ink: [],
      alive: [{ part: "boat", anim: "rock", origin: [100, 150] }],
      cheer: "Ahoy! The sailboat is sailing!",
    };
  }

  // ---- ❓ Mystery pictures: a grid of squares; the picture shows as he paints
  // (the book hides its name and picture until it is done)
  function mysteryCat() {
    const regs = L.mosaic([
      "bobbbbbbob",
      "boobbbboob",
      "bopoooopob",
      "boooooooob",
      "bokooookob",
      "boooppooob",
      "boooooooob",
      "bboooooobb",
      "gggggggggg",
      "gggggggggg",
    ], { b: 1, o: 2, p: 3, k: 4, g: 5 }, "pic");
    return {
      id: "mysterycat", name: "Kitty Cat", say: "the kitty cat", icon: "🐱", mystery: true, mosaic: true, grid: [10, 10],
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#ff922b", name: "orange" }, { n: 3, hex: "#ff8fb1", name: "pink" }, { n: 4, hex: "#343a40", name: "black" }, { n: 5, hex: "#40c057", name: "green" }],
      regions: regs, ink: [],
      alive: [{ part: "pic", anim: "bob" }],
      cheer: "It's a kitty cat! Meow!",
    };
  }
  function mysteryDuck() {
    const regs = L.mosaic([
      "bbbbbbbbbb",
      "bbbbyyybbb",
      "bbbyykyobb",
      "bbbyyyyoob",
      "bbbbyybbbb",
      "byyyyyyybb",
      "yyyyyyyyyb",
      "byyyyyyyyb",
      "wwwwwwwwww",
      "wwwwwwwwww",
    ], { b: 1, y: 2, o: 3, k: 4, w: 5 }, "pic");
    return {
      id: "mysteryduck", name: "Little Duck", say: "the little duck", icon: "🦆", mystery: true, mosaic: true, grid: [10, 10],
      colors: [{ n: 1, hex: "#d0ebff", name: "light blue" }, { n: 2, hex: "#ffd43b", name: "yellow" }, { n: 3, hex: "#ff922b", name: "orange" }, { n: 4, hex: "#343a40", name: "black" }, { n: 5, hex: "#1c7ed6", name: "blue" }],
      regions: regs, ink: [],
      alive: [{ part: "pic", anim: "swim" }],
      cheer: "It's a little duck! Quack, quack!",
    };
  }
  function mysteryCar() {
    const regs = L.mosaic([
      "bbbbbbbbbb",
      "bbbbbbbbbb",
      "bbbrrrrrbb",
      "bbrccrccrb",
      "rrrrrrrrrr",
      "rrrrrrrrry",
      "bbkkbbkkbb",
      "ggkkggkkgg",
      "gggggggggg",
      "gggggggggg",
    ], { b: 1, r: 2, c: 3, k: 4, g: 5, y: 6 }, "pic");
    return {
      id: "mysterycar", name: "Red Car", say: "the red car", icon: "🚗", mystery: true, mosaic: true, grid: [10, 10],
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#f03e3e", name: "red" }, { n: 3, hex: "#66d9e8", name: "light blue" }, { n: 4, hex: "#343a40", name: "black" }, { n: 5, hex: "#868e96", name: "gray" }, { n: 6, hex: "#ffd43b", name: "yellow" }],
      regions: regs, ink: [],
      alive: [{ part: "pic", anim: "rumble" }],
      cheer: "It's a red car! Beep beep!",
    };
  }

  // ---- 🌟 Big pictures: nine colors and many more shapes
  function train() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(28, 28, 18), 8));
    regs.push(cloud(110, 22, 0.75));
    regs.push(N(path("M0 96 C30 60 60 60 90 84 C120 58 160 60 200 82 L200 160 L0 160 Z"), 2));
    regs.push(N(rect(0, 154, 200, 20), 9));
    regs.push(F(rect(0, 172, 200, 5, 1), "#5c5f66"));
    regs.push(N(rect(0, 177, 200, 23), 2));
    // smoke, the engine (boiler, cab, chimney), then two cars
    regs.push(N(circle(160, 40, 13), 7, "train"), N(circle(178, 22, 11), 7, "train"));
    regs.push(N(rect(146, 56, 18, 30, 3), 6, "train"));
    regs.push(N(rect(122, 84, 72, 46, 8), 3, "train"));
    regs.push(N(rect(102, 66, 38, 64, 6), 4, "train"));
    regs.push(N(rect(110, 74, 22, 18, 4), 8, "train"));
    regs.push(N(rect(40, 92, 56, 38, 6), 5, "train"));
    regs.push(N(rect(48, 98, 18, 16, 3), 8, "train"), N(rect(70, 98, 18, 16, 3), 8, "train"));
    regs.push(N(rect(4, 92, 32, 38, 6), 3, "train"));
    regs.push(F(rect(36, 116, 6, 6, 2), "#495057", "train"), F(rect(96, 116, 6, 6, 2), "#495057", "train"));
    for (const x of [20, 54, 84, 122, 150, 178]) regs.push(N(circle(x, 141, 13), 6, "train"));
    return {
      id: "train", name: "Train", say: "the train", icon: "🚂",
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#69db7c", name: "green" }, { n: 3, hex: "#f03e3e", name: "red" }, { n: 4, hex: "#1c7ed6", name: "blue" }, { n: 5, hex: "#ffd43b", name: "yellow" }, { n: 6, hex: "#343a40", name: "black" }, { n: 7, hex: "#adb5bd", name: "gray" }, { n: 8, hex: "#ff922b", name: "orange" }, { n: 9, hex: "#a9744f", name: "brown" }],
      regions: regs, ink: [],
      alive: [{ part: "train", anim: "rumble" }],
      cheer: "Choo choo! All aboard!",
    };
  }
  function sea() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(path("M0 166 C40 156 80 170 120 160 C150 154 180 162 200 156 L200 200 L0 200 Z"), 2));
    for (const [x, y, r] of [[28, 40, 9], [48, 16, 8], [150, 22, 9]]) regs.push(N(circle(x, y, r), 9));
    // seaweed and coral at the back
    regs.push(N(path("M14 170 C4 140 24 120 14 92 C30 112 30 140 34 170 Z"), 5, "sea"), N(path("M182 168 C172 140 194 118 184 90 C200 112 200 140 198 168 Z"), 5, "sea"));
    regs.push(N(path("M44 170 L48 132 L38 112 L52 122 L58 100 L64 124 L78 112 L70 136 L74 170 Z"), 6, "sea"));
    regs.push(N(path("M134 172 C126 160 140 150 152 156 C164 150 176 160 168 172 Z"), 7, "sea"));
    // a little fish and a starfish
    regs.push(N(poly([[50, 122], [74, 106], [74, 138]]), 7, "fish"), N(ellipse(36, 122, 20, 13), 7, "fish"));
    regs.push(...eye(26, 119, 3.5, "fish", -0.3));
    regs.push(N(star(170, 184, 17, 9, 5, -90), 4, "sea"));
    for (const [x, y] of [[112, 26], [92, 132]]) regs.push(N(circle(x, y, 8), 9));
    // a big fish with stripes
    regs.push(N(poly([[150, 76], [184, 50], [180, 76], [184, 104]]), 3, "fish"));
    regs.push(N(ellipse(110, 76, 46, 28), 3, "fish"));
    regs.push(N(ellipse(98, 76, 10, 26), 4, "fish"), N(ellipse(124, 76, 9, 24), 4, "fish"));
    regs.push(...eye(78, 70, 7, "fish", -0.3));
    // a crab on the sand
    regs.push(N(circle(78, 160, 10.5), 8, "crab"), N(circle(130, 160, 10.5), 8, "crab"));
    regs.push(N(ellipse(104, 174, 22, 13), 8, "crab"));
    regs.push(...eye(98, 160, 3.5, "crab", 0), ...eye(110, 160, 3.5, "crab", 0));
    return {
      id: "sea", name: "Under the Sea", say: "the sea", icon: "🐠",
      colors: [{ n: 1, hex: "#4dabf7", name: "blue" }, { n: 2, hex: "#d4a373", name: "tan" }, { n: 3, hex: "#ff922b", name: "orange" }, { n: 4, hex: "#ffe066", name: "yellow" }, { n: 5, hex: "#2f9e44", name: "dark green" }, { n: 6, hex: "#f783ac", name: "pink" }, { n: 7, hex: "#9775fa", name: "purple" }, { n: 8, hex: "#e03131", name: "red" }, { n: 9, hex: "#d0ebff", name: "light blue" }],
      regions: regs, ink: [],
      alive: [{ part: "fish", anim: "swim" }, { part: "crab", anim: "rumble" }],
      cheer: "Splash! The sea is full of friends!",
    };
  }
  function garden() {
    const regs = [N(rect(0, 0, 200, 200), 1)];
    regs.push(N(circle(172, 30, 20), 5));
    regs.push(cloud(44, 28, 0.8));
    regs.push(N(path("M0 150 C40 140 80 152 120 144 C150 138 180 146 200 140 L200 200 L0 200 Z"), 2));
    // two flowers
    for (const [x, c] of [[34, 6], [168, 7]]) {
      regs.push(F(rect(x - 2.5, 130, 5, 50, 2), "#2f9e44", "flowers"));
      for (let k = 0; k < 5; k++) { const a = (k * 72 - 90) * Math.PI / 180; regs.push(N(circle(x + Math.cos(a) * 15, 120 + Math.sin(a) * 15, 11), c, "flowers")); }
      regs.push(N(circle(x, 120, 9), 5, "flowers"));
    }
    // the butterfly: wings, their spots, then the body
    regs.push(N(path("M98 76 C80 40 34 36 40 72 C44 96 76 98 98 90 Z"), 3, "wings"), N(path("M102 76 C120 40 166 36 160 72 C156 96 124 98 102 90 Z"), 3, "wings"));
    regs.push(N(path("M98 94 C76 96 50 112 62 132 C74 146 92 124 98 104 Z"), 8, "wings"), N(path("M102 94 C124 96 150 112 138 132 C126 146 108 124 102 104 Z"), 8, "wings"));
    regs.push(N(circle(66, 66, 11), 4, "wings"), N(circle(134, 66, 11), 4, "wings"));
    regs.push(N(ellipse(100, 92, 9.5, 30), 9, "wings"));
    regs.push(F(circle(100, 58, 8), INK, "wings"));
    return {
      id: "garden", name: "Butterfly Garden", say: "the butterfly garden", icon: "🦋",
      colors: [{ n: 1, hex: "#d0ebff", name: "light blue" }, { n: 2, hex: "#69db7c", name: "green" }, { n: 3, hex: "#9775fa", name: "purple" }, { n: 4, hex: "#ffe066", name: "yellow" }, { n: 5, hex: "#ff922b", name: "orange" }, { n: 6, hex: "#f783ac", name: "pink" }, { n: 7, hex: "#e03131", name: "red" }, { n: 8, hex: "#1c7ed6", name: "blue" }, { n: 9, hex: "#5c3d2e", name: "brown" }],
      regions: regs,
      ink: [I([[96, 52], [86, 34]], 2, "wings"), I([[104, 52], [114, 34]], 2, "wings")],
      alive: [{ part: "wings", anim: "flap", origin: [100, 90] }],
      cheer: "The butterfly is flying in your garden!",
    };
  }

  // ---- 🗺️ GIANT pictures (the owner, 2026-12: "much bigger or more complex
  // boards … he wants to spend more time on them"). A giant page is 200 wide
  // and two or three screens TALL (`h`); it scrolls up and down inside the
  // field while the pots stay put, so it can hold 60-120 shapes at the same
  // size as every other page (the width is what decides how big a number is on
  // a phone). Every law above still holds, shape by shape.
  // A thick bar from (x1, y1) to (x2, y2), w wide: an arm, a pole, a neck.
  function bar(x1, y1, x2, y2, w) {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
    return [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]];
  }
  // A wheel he can paint: the tyre is already there, the hub is numbered.
  const hubWheel = (cx, cy, r, n, part) => [F(circle(cx, cy, r), "#343a40", part), N(circle(cx, cy, r * 0.58), n, part)];

  // ---- 🏗️ Building Site (two and a half screens) ----------------------------
  function buildingSite() {
    const H = 500, regs = [N(rect(0, 0, 200, H), 1)];
    regs.push(N(circle(100, 24, 16), 3, "sun"));
    regs.push(cloud(54, 24, 0.7), cloud(160, 22, 0.75));
    // the crane: a tall mast, a long arm, the driver's cab and a load of bricks
    for (let y = 62; y < 350; y += 36) regs.push(N(rect(24, y, 20, 36), 2, "crane"));
    for (let x = 16; x < 200; x += 46) regs.push(N(rect(x, 44, 46, 18), 2, "crane"));
    regs.push(N(rect(0, 62, 24, 24, 2), 4, "crane"));
    regs.push(N(rect(44, 62, 40, 34, 3), 3, "crane"), F(rect(50, 67, 14, 14, 2), "#d0ebff", "crane"));
    regs.push(N(rect(146, 74, 46, 22, 2), 6, "load"));
    // the building going up: brick walls, concrete floors, glass windows
    regs.push(N(rect(96, 112, 104, 238), 6));
    for (let y = 104; y < 300; y += 44) regs.push(N(rect(90, y, 110, 16), 4));
    for (let y = 104; y < 280; y += 44) for (const x of [102, 135, 168]) regs.push(N(rect(x, y + 21, 24, 20, 2), 8));
    regs.push(N(rect(158, 304, 30, 46, 3), 5));
    // the dirt, and the road along the bottom
    regs.push(N(path("M0 352 C50 344 100 356 150 348 C175 344 190 350 200 346 L200 500 L0 500 Z"), 5));
    regs.push(N(rect(0, 446, 200, 54), 4));
    for (const x of [8, 58, 108, 158]) regs.push(F(rect(x, 471, 26, 4, 2), "#ffffff"));
    // a dump truck full of gravel
    regs.push(N(path("M16 380 C22 356 64 354 72 380 Z"), 4, "truck"));
    regs.push(N(poly([[10, 378], [76, 378], [72, 410], [14, 410]]), 2, "truck"));
    regs.push(N(rect(72, 366, 30, 44, 4), 3, "truck"), F(rect(77, 371, 18, 12, 2), "#d0ebff", "truck"));
    regs.push(F(rect(8, 408, 98, 8, 2), "#495057", "truck"));
    regs.push(...hubWheel(30, 422, 14, 4, "truck"), ...hubWheel(86, 422, 14, 4, "truck"));
    // a digger: tracks, body, cab, a long arm and a bucket
    regs.push(N(rect(158, 358, 36, 36, 3), 2, "dig"), F(rect(163, 362, 12, 12, 2), "#d0ebff", "dig"));
    regs.push(N(rect(124, 392, 72, 30, 4), 2, "dig"));
    regs.push(N(rect(118, 420, 80, 22, 11), 7, "dig"));
    regs.push(N(bar(156, 398, 124, 348, 18), 3, "dig"), N(bar(122, 350, 116, 388, 16), 3, "dig"));
    regs.push(N(poly([[104, 384], [130, 384], [126, 410], [108, 412]]), 4, "dig"));
    // traffic cones on the road
    for (const x of [30, 100, 170]) regs.push(N(poly([[x - 15, 498], [x, 454], [x + 15, 498]]), 3, "cones"));
    return {
      id: "site", name: "Building Site", say: "the building site", icon: "🏗️", h: H,
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#ffd43b", name: "yellow" }, { n: 3, hex: "#ff922b", name: "orange" }, { n: 4, hex: "#adb5bd", name: "gray" }, { n: 5, hex: "#a9744f", name: "brown" }, { n: 6, hex: "#e03131", name: "red" }, { n: 7, hex: "#343a40", name: "black" }, { n: 8, hex: "#1c7ed6", name: "blue" }],
      regions: regs,
      ink: [I([[169, 62], [169, 74]], 1.6, "load")],
      alive: [{ part: "dig", anim: "rumble" }, { part: "truck", anim: "rumble" }, { part: "load", anim: "wobble" }],
      cheer: "Beep beep! The building is finished!",
    };
  }

  // ---- 🏙️ Busy City (two and a half screens) ------------------------------
  function busyCity() {
    const H = 500, regs = [N(rect(0, 0, 200, H), 1)];
    regs.push(N(circle(28, 28, 18), 5, "sun"));
    regs.push(cloud(150, 26, 0.75));
    // three tall buildings, every window a shape (lit yellow, or blue glass)
    const tower = (x0, w, top, n, cols, door) => {
      regs.push(N(rect(x0, top, w, 400 - top), n));
      const gap = (w - cols * 18) / (cols + 1);
      for (let y = top + 16, row = 0; y + 18 <= 342; y += 30, row++) {
        for (let c = 0; c < cols; c++) regs.push(N(rect(x0 + gap + c * (18 + gap), y, 18, 18, 2), (row + c) % 3 === 1 ? 9 : 5));
      }
      regs.push(N(rect(x0 + w / 2 - 10, 366, 20, 34, 3), door));
    };
    regs.push(N(poly([[70, 42], [126, 42], [98, 12]]), 2));
    tower(4, 60, 90, 2, 2, 7);
    tower(68, 60, 40, 3, 2, 4);
    tower(132, 64, 130, 4, 2, 2);
    // a helicopter over the roofs
    regs.push(N(bar(150, 74, 116, 70, 17), 7, "heli"), N(ellipse(162, 74, 24, 15), 7, "heli"), F(ellipse(170, 71, 9, 7), "#d0ebff", "heli"));
    // trees along the sidewalk
    for (const x of [66, 130]) { regs.push(F(rect(x - 3, 372, 6, 30, 2), "#8d5b3a", "trees")); regs.push(N(circle(x, 368, 14), 8, "trees")); }
    // the street: sidewalk, road, sidewalk
    regs.push(N(rect(0, 400, 200, 16), 2));
    regs.push(N(rect(0, 416, 200, 60), 6));
    for (const x of [6, 56, 106, 156]) regs.push(F(rect(x, 444, 30, 4, 2), "#ffffff"));
    regs.push(N(rect(0, 476, 200, 24), 2));
    // a red bus and a blue car
    regs.push(N(rect(8, 420, 84, 42, 8), 7, "bus"));
    for (const x of [16, 40, 64]) regs.push(N(rect(x, 426, 20, 16, 3), 9, "bus"));
    regs.push(...hubWheel(28, 462, 13, 2, "bus"), ...hubWheel(72, 462, 13, 2, "bus"));
    regs.push(N(rect(130, 422, 42, 24, 8), 9, "car"));
    regs.push(N(rect(110, 440, 82, 24, 8), 3, "car"));
    regs.push(...hubWheel(130, 464, 13, 2, "car"), ...hubWheel(172, 464, 13, 2, "car"));
    return {
      id: "city", name: "Busy City", say: "the busy city", icon: "🏙️", h: H,
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#adb5bd", name: "gray" }, { n: 3, hex: "#9775fa", name: "purple" }, { n: 4, hex: "#a9744f", name: "brown" }, { n: 5, hex: "#ffd43b", name: "yellow" }, { n: 6, hex: "#343a40", name: "black" }, { n: 7, hex: "#e03131", name: "red" }, { n: 8, hex: "#51cf66", name: "green" }, { n: 9, hex: "#1c7ed6", name: "blue" }],
      regions: regs,
      ink: [I([[136, 56], [196, 56]], 3, "heli"), I([[166, 56], [166, 60]], 3, "heli")],
      alive: [{ part: "heli", anim: "bob" }, { part: "bus", anim: "rumble" }, { part: "car", anim: "rumble" }],
      cheer: "Honk honk! What a busy city!",
    };
  }

  // ---- 🚀 Space Trip (two and a half screens) ------------------------------
  function spaceTrip() {
    const H = 540, regs = [N(rect(0, 0, 200, H), 1)];
    // stars all the way down (each a fat star, so its number fits)
    for (const [x, y] of [[26, 28], [98, 22], [178, 168], [176, 240], [26, 262], [178, 300], [24, 420], [176, 440], [96, 118], [178, 30]]) regs.push(N(star(x, y, 20, 10.5, 5), 2));
    // a comet and a satellite
    regs.push(N(poly([[48, 92], [4, 62], [4, 84], [42, 108]]), 2, "comet"), N(circle(52, 100, 13), 5, "comet"));
    regs.push(N(rect(104, 66, 16, 18, 2), 8, "sat"), N(rect(120, 66, 16, 18, 2), 8, "sat"));
    regs.push(N(rect(156, 66, 16, 18, 2), 8, "sat"), N(rect(172, 66, 16, 18, 2), 8, "sat"));
    regs.push(N(rect(136, 60, 20, 30, 3), 3, "sat"));
    // a ringed planet with stripes
    regs.push(N(ellipse(74, 190, 72, 17, -12), 9, "planet"));
    regs.push(N(circle(74, 190, 44), 6, "planet"));
    regs.push(N(ellipse(74, 170, 34, 10.5), 9, "planet"), N(ellipse(74, 208, 34, 10.5), 9, "planet"));
    // the moon and its craters
    regs.push(N(circle(42, 352, 36), 2, "moon"));
    for (const [x, y] of [[30, 336], [54, 362], [34, 374]]) regs.push(N(circle(x, y, 8.5), 5, "moon"));
    // the rocket: nose, body, windows, a stripe, fins and its flames
    regs.push(N(poly([[104, 404], [130, 470], [156, 404]]), 5, "rocket"), N(poly([[116, 404], [130, 436], [144, 404]]), 2, "rocket"));
    regs.push(N(poly([[102, 338], [72, 414], [106, 404]]), 4, "rocket"), N(poly([[158, 338], [188, 414], [154, 404]]), 4, "rocket"));
    regs.push(N(rect(100, 300, 60, 106, 6), 3, "rocket"));
    regs.push(N(poly([[100, 302], [130, 252], [160, 302]]), 4, "rocket"));
    regs.push(N(circle(130, 330, 13), 8, "rocket"), N(circle(130, 366, 13), 8, "rocket"));
    regs.push(N(rect(100, 386, 60, 16), 4, "rocket"));
    // asteroids
    for (const [x, y, r] of [[176, 114, 13], [182, 372, 12], [16, 462, 11]]) regs.push(N(circle(x, y, r), 10));
    // a little green planet with a landed flying saucer
    regs.push(N(path("M0 518 C40 506 80 516 120 508 C150 502 180 510 200 504 L200 540 L0 540 Z"), 7));
    regs.push(N(ellipse(100, 488, 26, 20), 8, "ufo"));
    regs.push(N(ellipse(100, 506, 62, 18), 3, "ufo"));
    regs.push(N(circle(68, 508, 8), 2, "ufo"), N(circle(132, 508, 8), 2, "ufo"));
    return {
      id: "space", name: "Space Trip", say: "the space trip", icon: "🛸", h: H,
      colors: [{ n: 1, hex: "#364fc7", name: "dark blue" }, { n: 2, hex: "#ffd43b", name: "yellow" }, { n: 3, hex: "#adb5bd", name: "gray" }, { n: 4, hex: "#e03131", name: "red" }, { n: 5, hex: "#ff922b", name: "orange" }, { n: 6, hex: "#9775fa", name: "purple" }, { n: 7, hex: "#51cf66", name: "green" }, { n: 8, hex: "#d0ebff", name: "light blue" }, { n: 9, hex: "#f783ac", name: "pink" }, { n: 10, hex: "#a9744f", name: "brown" }],
      regions: regs,
      ink: [],
      alive: [{ part: "rocket", anim: "launch" }, { part: "ufo", anim: "bob" }, { part: "sat", anim: "bob" }],
      cheer: "Whoosh! Off to the stars!",
    };
  }

  // ---- 🐠 Coral Reef (two and a half screens) ------------------------------
  function coralReef() {
    const H = 520, regs = [N(rect(0, 0, 200, H), 1)];
    // a fish: tail, then body, then its eye (d: 1 swims right, -1 left)
    const fish = (x, y, d, body, tail) => {
      regs.push(N(poly([[x - d * 14, y], [x - d * 38, y - 16], [x - d * 38, y + 16]]), tail, "fish"));
      regs.push(N(ellipse(x, y, 21, 13), body, "fish"));
      regs.push(...eye(x + d * 11, y - 3, 4, "fish", d * 0.3));
    };
    for (const [x, y, r] of [[18, 24, 9], [36, 50, 8], [104, 30, 9], [100, 156, 8.5], [20, 210, 8.5], [110, 236, 9], [182, 252, 9], [104, 384, 8.5], [146, 396, 8.5]]) regs.push(N(circle(x, y, r), 9));
    // a jellyfish at the top
    regs.push(N(path("M126 74 C126 40 178 40 178 74 Z"), 6, "jelly"));
    fish(62, 92, 1, 3, 4);
    fish(140, 120, -1, 4, 3);
    fish(58, 160, 1, 8, 4);
    fish(140, 208, -1, 7, 6);
    fish(66, 266, 1, 6, 7);
    fish(150, 164, -1, 3, 8);
    // a sea turtle: flippers, shell, its plates, head
    regs.push(N(ellipse(112, 336, 17, 10, 30), 2, "turtle"), N(ellipse(176, 336, 17, 10, -30), 2, "turtle"));
    regs.push(N(circle(181, 304, 14), 2, "turtle"));
    regs.push(N(ellipse(144, 300, 36, 23), 5, "turtle"));
    for (const [x, y] of [[130, 296], [154, 296], [142, 314]]) regs.push(N(circle(x, y, 8.5), 4, "turtle"));
    regs.push(...eye(190, 297, 3, "turtle", 0.3));
    // an octopus waving its legs
    for (const [x2, y2] of [[12, 392], [34, 404], [62, 404], [84, 392]]) regs.push(N(bar(48, 350, x2, y2, 15), 7, "octo"));
    regs.push(N(circle(48, 340, 24), 7, "octo"));
    regs.push(...eye(40, 338, 5, "octo", 0), ...eye(58, 338, 5, "octo", 0));
    // the sea floor: sand, seaweed, coral, a treasure chest, a starfish
    regs.push(N(path("M0 440 C40 428 80 442 120 432 C150 426 180 434 200 428 L200 520 L0 520 Z"), 2));
    regs.push(N(path("M14 470 C2 440 24 420 12 392 C32 410 34 440 34 470 Z"), 5, "weed"), N(path("M184 470 C172 440 196 418 186 390 C202 412 202 440 198 470 Z"), 5, "weed"));
    regs.push(N(path("M44 474 L48 440 L38 420 L54 430 L60 410 L68 432 L84 420 L74 444 L78 474 Z"), 6, "coral"));
    regs.push(N(path("M150 474 L152 446 L142 430 L158 436 L164 416 L172 438 L186 430 L178 450 L180 474 Z"), 8, "coral"));
    regs.push(N(rect(94, 444, 50, 32, 4), 10, "chest"), N(path("M94 446 C94 420 144 420 144 446 Z"), 10, "chest"));
    regs.push(F(rect(115, 440, 8, 10, 2), "#ffd43b", "chest"));
    for (const x of [100, 120, 140]) regs.push(N(circle(x, 492, 9), 4, "chest"));
    regs.push(N(star(40, 494, 18, 10, 5), 3), N(star(176, 494, 18, 10, 5), 8));
    return {
      id: "reef", name: "Coral Reef", say: "the coral reef", icon: "🐙", h: H,
      colors: [{ n: 1, hex: "#4dabf7", name: "blue" }, { n: 2, hex: "#d4a373", name: "tan" }, { n: 3, hex: "#ff922b", name: "orange" }, { n: 4, hex: "#ffe066", name: "yellow" }, { n: 5, hex: "#2f9e44", name: "dark green" }, { n: 6, hex: "#f783ac", name: "pink" }, { n: 7, hex: "#9775fa", name: "purple" }, { n: 8, hex: "#e03131", name: "red" }, { n: 9, hex: "#d0ebff", name: "light blue" }, { n: 10, hex: "#8d5b3a", name: "brown" }],
      regions: regs,
      ink: [I([[136, 76], [132, 88], [136, 98]], 2.4, "jelly", "#c2255c"), I([[152, 76], [152, 96]], 2.4, "jelly", "#c2255c"), I([[168, 76], [172, 88], [168, 98]], 2.4, "jelly", "#c2255c")],
      alive: [{ part: "fish", anim: "swim" }, { part: "octo", anim: "wobble" }, { part: "jelly", anim: "bob" }, { part: "turtle", anim: "swim" }],
      cheer: "Glub glub! The reef is full of friends!",
    };
  }

  // ---- 🏰 Dragon Castle (two and a half screens) ----------------------------
  function dragonCastle() {
    const H = 520, regs = [N(rect(0, 0, 200, H), 1)];
    regs.push(cloud(100, 176, 0.75));
    // a friendly dragon flying over, breathing a little fire
    regs.push(N(poly([[158, 56], [198, 36], [198, 78]]), 9, "dragon"));
    regs.push(N(bar(78, 70, 26, 96, 17), 6, "dragon"));
    regs.push(N(ellipse(104, 66, 36, 18), 6, "dragon"));
    regs.push(N(poly([[86, 58], [62, 4], [128, 50]]), 8, "dragon"));
    regs.push(N(circle(146, 54, 16), 6, "dragon"));
    regs.push(...eye(150, 48, 5, "dragon", 0.3));
    // two towers of stone blocks (gray and tan, like a checkerboard)
    const tower = (x0) => {
      regs.push(N(poly([[x0 - 4, 202], [x0 + 32, 128], [x0 + 68, 202]]), 3, "towers"));
      regs.push(N(rect(x0 + 32, 98, 24, 18), 4, "flags"));
      for (let row = 0, y = 200; row < 11; row++, y += 20) {
        const ws = row % 2 ? [16, 32, 16] : [32, 32];
        let x = x0;
        ws.forEach((w, c) => { regs.push(N(rect(x, y, w, 20), (row + c) % 2 ? 10 : 2)); x += w; });
      }
    };
    tower(4); tower(132);
    // the wall between them, its battlements, windows and the gate
    regs.push(N(rect(68, 240, 64, 182), 2));
    for (const x of [68, 92, 116]) regs.push(N(rect(x, 224, 16, 17), 2));
    regs.push(N(path("M76 300 L76 280 C76 266 94 266 94 280 L94 300 Z"), 4), N(path("M106 300 L106 280 C106 266 124 266 124 280 L124 300 Z"), 4));
    regs.push(N(path("M80 422 L80 374 C80 350 120 350 120 374 L120 422 Z"), 5));
    // the grass, the moat and the drawbridge across it
    regs.push(N(path("M0 424 C50 418 100 428 150 420 C175 416 190 422 200 418 L200 520 L0 520 Z"), 6));
    regs.push(N(path("M0 452 C40 444 80 458 120 450 C150 444 180 452 200 446 L200 486 C180 492 150 484 120 490 C80 498 40 484 0 492 Z"), 7));
    regs.push(N(rect(80, 420, 40, 76), 5));
    for (const [x, c] of [[24, 4], [56, 8], [150, 3], [180, 4]]) regs.push(N(circle(x, 506, 10), c, "flowers"));
    return {
      id: "dcastle", name: "Dragon Castle", say: "the dragon castle", icon: "🐲", h: H,
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#adb5bd", name: "gray" }, { n: 3, hex: "#e03131", name: "red" }, { n: 4, hex: "#ffd43b", name: "yellow" }, { n: 5, hex: "#a9744f", name: "brown" }, { n: 6, hex: "#51cf66", name: "green" }, { n: 7, hex: "#1c7ed6", name: "blue" }, { n: 8, hex: "#9775fa", name: "purple" }, { n: 9, hex: "#ff922b", name: "orange" }, { n: 10, hex: "#d4a373", name: "tan" }],
      regions: regs,
      ink: [I([[36, 98], [36, 128]], 2, "flags"), I([[164, 98], [164, 128]], 2, "flags"), I([[80, 436], [120, 436]], 1.6), I([[80, 456], [120, 456]], 1.6), I([[80, 476], [120, 476]], 1.6)],
      alive: [{ part: "dragon", anim: "flap", origin: [104, 66] }, { part: "flags", anim: "wave" }],
      cheer: "Roar! The dragon is guarding the castle!",
    };
  }

  // ---- 🦕 Dino Valley (two and a half screens) -------------------------------
  function dinoValley() {
    const H = 520, regs = [N(rect(0, 0, 200, H), 1)];
    regs.push(N(circle(28, 30, 18), 5, "sun"));
    // a flying reptile
    regs.push(N(poly([[100, 70], [44, 40], [66, 96]]), 7, "ptero"), N(poly([[100, 70], [156, 40], [134, 96]]), 7, "ptero"));
    regs.push(N(ellipse(100, 76, 16, 10), 3, "ptero"));
    // a smoking volcano with lava running down
    regs.push(F(circle(126, 112, 10), "#dee2e6", "smoke"), F(circle(142, 98, 13), "#dee2e6", "smoke"), F(circle(160, 112, 9), "#dee2e6", "smoke"));
    regs.push(N(poly([[60, 300], [116, 120], [152, 120], [200, 270], [200, 300]]), 4));
    regs.push(N(path("M116 122 L152 122 L150 162 C146 172 140 164 140 150 C136 176 126 178 126 156 C122 166 116 160 116 140 Z"), 8, "lava"));
    regs.push(N(path("M0 330 C40 318 90 334 140 322 C170 316 190 322 200 318 L200 520 L0 520 Z"), 2));
    // a long-neck dinosaur with spots
    regs.push(N(bar(46, 296, 6, 334, 16), 3, "brachio"));
    regs.push(N(rect(42, 300, 18, 54, 4), 3, "brachio"), N(rect(82, 300, 18, 54, 4), 3, "brachio"));
    regs.push(N(bar(94, 292, 128, 196, 19), 3, "brachio"));
    regs.push(N(ellipse(70, 298, 42, 26), 3, "brachio"));
    regs.push(N(ellipse(140, 188, 20, 13), 3, "brachio"), ...eye(146, 184, 3.5, "brachio", 0.3));
    for (const [x, y] of [[54, 290], [78, 284], [74, 308]]) regs.push(N(circle(x, y, 8.5), 5, "brachio"));
    // a palm tree
    regs.push(N(bar(168, 388, 176, 250, 17), 4, "palm"));
    for (const [x, y, a] of [[152, 246, 25], [198, 246, -25], [162, 232, -30], [190, 230, 30]]) regs.push(N(ellipse(x, y, 25, 9.5, a), 6, "palm"));
    // a river
    regs.push(N(path("M0 376 C40 366 90 382 140 372 C170 366 190 370 200 368 L200 398 C180 402 150 396 120 402 C80 410 40 396 0 406 Z"), 9));
    // a stegosaurus with plates down its back
    for (const [x, y] of [[54, 428], [76, 420], [98, 420], [118, 428]]) regs.push(N(ellipse(x, y, 11, 15), 8, "stego"));
    regs.push(N(bar(48, 458, 8, 474, 16), 7, "stego"));
    regs.push(N(rect(58, 462, 18, 30, 4), 7, "stego"), N(rect(98, 462, 18, 30, 4), 7, "stego"));
    regs.push(N(ellipse(86, 452, 42, 22), 7, "stego"));
    regs.push(N(circle(134, 462, 13), 7, "stego"), ...eye(139, 458, 3.5, "stego", 0.3));
    // a nest of eggs and flowers
    regs.push(N(ellipse(170, 498, 28, 13), 4, "nest"));
    regs.push(N(ellipse(158, 484, 10, 13), 10, "nest"), N(ellipse(182, 484, 10, 13), 10, "nest"));
    for (const [x, y] of [[18, 352], [112, 350], [20, 500]]) regs.push(N(circle(x, y, 9), 10, "flowers"));
    return {
      id: "dinovalley", name: "Dino Valley", say: "dino valley", icon: "🌋", h: H,
      colors: [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#94d82d", name: "light green" }, { n: 3, hex: "#ff922b", name: "orange" }, { n: 4, hex: "#a9744f", name: "brown" }, { n: 5, hex: "#ffd43b", name: "yellow" }, { n: 6, hex: "#2f9e44", name: "dark green" }, { n: 7, hex: "#9775fa", name: "purple" }, { n: 8, hex: "#e03131", name: "red" }, { n: 9, hex: "#1c7ed6", name: "blue" }, { n: 10, hex: "#f783ac", name: "pink" }],
      regions: regs, ink: [],
      alive: [{ part: "brachio", anim: "stomp" }, { part: "stego", anim: "stomp" }, { part: "ptero", anim: "flap", origin: [100, 76] }, { part: "lava", anim: "flicker" }],
      cheer: "Stomp stomp! Hello, dinosaurs!",
    };
  }

  // ---- ❓ GIANT mystery pictures: 12 squares across and 24 down, two screens
  // tall (each square as big as a 10x10 picture's on a narrower grid, so its
  // number still fits). The picture appears as he paints, square by square.
  function giantMystery(id, name, say, icon, rows, key, colors, cheer, anim, sound) {
    rows.forEach((r, k) => { if (r.length !== 12) throw new Error(id + ": row " + k + " is " + r.length + " squares, not 12"); });
    if (rows.length !== 24) throw new Error(id + ": " + rows.length + " rows, not 24");
    const H = 400;
    return {
      id, name, say, icon, mystery: true, mosaic: true, grid: [12, 24], h: H,
      colors, regions: L.mosaic(rows, key, "pic", H), ink: [],
      alive: [{ part: "pic", anim }], cheer, sound,
    };
  }
  const mysteryRocket = () => giantMystery("mysteryrocket", "Space Rocket", "the space rocket", "🌠", [
    "ppkkkykkkkkk",
    "ppkkkkkkkkyk",
    "kkkkkrrkkkkk",
    "kkkkrrrrkkkk",
    "kkkrrrrrrkkk",
    "kkkggggggkkk",
    "kykggggggkkk",
    "kkkggbbggkkk",
    "kkkgbbbbgkkk",
    "kkkgbbbbgkky",
    "kkkggbbggkkk",
    "kkkggggggkkk",
    "kkkrrrrrrkkk",
    "kkkggggggkkk",
    "kkrggggggrkk",
    "krrggggggrrk",
    "krrggggggrrk",
    "krrrkkkkrrrk",
    "kkkkooookkkk",
    "kykkoyyokkkk",
    "kkkkkoyokkyk",
    "kkkkkooykkkk",
    "kkkkkkokkkkk",
    "kkykkkkkkkkk",
  ], { k: 1, y: 2, r: 3, g: 4, b: 5, o: 6, p: 7 },
  [{ n: 1, hex: "#364fc7", name: "dark blue" }, { n: 2, hex: "#ffd43b", name: "yellow" }, { n: 3, hex: "#e03131", name: "red" }, { n: 4, hex: "#adb5bd", name: "gray" }, { n: 5, hex: "#d0ebff", name: "light blue" }, { n: 6, hex: "#ff922b", name: "orange" }, { n: 7, hex: "#9775fa", name: "purple" }],
  "It's a rocket! Blast off!", "launch", "whoosh");
  const mysteryGiraffe = () => giantMystery("mysterygiraffe", "Tall Giraffe", "the tall giraffe", "🦒", [
    "oobbbbbbbbgg",
    "oobnbnbbbggg",
    "bbyyyybbbggg",
    "byykyyybbbgg",
    "yyyyyyybbbbb",
    "byyyyybbbbbb",
    "bbbyysbbbbbb",
    "bbbsyybbbbbb",
    "bbbyysbbbbbb",
    "bbbyyybbbbbb",
    "bbbsyybbbbbb",
    "bbbyysbbbbbb",
    "bbbyyyyyyybb",
    "bbbysyyysyyb",
    "bbbyyysyyyyb",
    "bbbsyyyyysyb",
    "bbbyyyyyyyyb",
    "bbbyybbbbyyb",
    "bbbyybbbbyyb",
    "bbbyybbbbyyb",
    "bbbnnbbbbnnb",
    "llllllllllll",
    "llllllllllll",
    "llllllllllll",
  ], { b: 1, g: 2, y: 3, n: 4, k: 4, s: 5, l: 6, o: 7 },
  [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#2b8a3e", name: "dark green" }, { n: 3, hex: "#ffd43b", name: "yellow" }, { n: 4, hex: "#343a40", name: "black" }, { n: 5, hex: "#a9744f", name: "brown" }, { n: 6, hex: "#94d82d", name: "light green" }, { n: 7, hex: "#ff922b", name: "orange" }],
  "It's a giraffe! So tall!", "bob", "chime");
  const mysteryTrex = () => giantMystery("mysterytrex", "T. rex", "the T. rex", "🦖", [
    "bbbbbbbbbbyy",
    "bbbbbbbbbbyy",
    "bbbbbggggbbb",
    "bbbbggkgggbb",
    "bbbbggggggbb",
    "bbbbgggrrrbb",
    "bbbbggggggbb",
    "bbbggggbbbbb",
    "bbgggggbbbbb",
    "bgggggyggbbb",
    "bgggyyyggbbb",
    "ggggyyyybbbb",
    "ggggyyyybbbb",
    "dgggyyygbbbb",
    "ddggggggbbbb",
    "bdddggggbbbb",
    "bbbdggggbbbb",
    "bbbbggbggbbb",
    "bbbbggbggbbb",
    "bbbbggbggbbb",
    "lllgglggglll",
    "llllllllllll",
    "tttttttttttt",
    "tttttttttttt",
  ], { b: 1, y: 2, g: 3, k: 4, r: 5, d: 6, l: 7, t: 8 },
  [{ n: 1, hex: "#a5d8ff", name: "sky blue" }, { n: 2, hex: "#ffd43b", name: "yellow" }, { n: 3, hex: "#40c057", name: "green" }, { n: 4, hex: "#343a40", name: "black" }, { n: 5, hex: "#e03131", name: "red" }, { n: 6, hex: "#2b8a3e", name: "dark green" }, { n: 7, hex: "#b2f2bb", name: "light green" }, { n: 8, hex: "#a9744f", name: "brown" }],
  "It's a T. rex! Roar!", "stomp", "roar");

  // ==== The favorites shelves (the owner, 2026-12: "Josh likes Spidey and his
  // amazing friends. Paw patrol. Dinosaurs. Monsters. His friends … be super
  // creative", and then: "Those all look way too simple … He needs many many
  // items to find and color or else he will finish in 30s"). So every page here
  // is a GIANT picture, two and a half screens tall, packed with 100 or more
  // shapes: windows, bricks, web cells, scales, spots, petals, balloons.
  // Every drawing is ORIGINAL: masked web heroes of our own in our own colors,
  // puppies on rescue trucks of our own — no character, name, logo or costume
  // from anyone's show (the Gobble Hole Hero Night rule). His friends are drawn
  // from their own portrait specs in content.js (skin, hair, shirt).
  const HEX = {
    "sky blue": "#a5d8ff", "dark blue": "#364fc7", blue: "#4dabf7", "light blue": "#d0ebff",
    green: "#40c057", "dark green": "#2b8a3e", "light green": "#b2f2bb", yellow: "#ffd43b",
    orange: "#ff922b", red: "#e03131", pink: "#f783ac", purple: "#9775fa", brown: "#a9713f",
    tan: "#d9a066", peach: "#ffd8b8", cream: "#ffe8b5", gray: "#adb5bd", black: "#343a40", teal: "#2bb3c0",
  };
  // A page's crayons, numbered in the order named; c["dark blue"] is its number.
  function palette(...names) {
    const colors = names.map((name, i) => ({ n: i + 1, hex: HEX[name], name }));
    const c = {};
    colors.forEach((x) => { c[x.name] = x.n; });
    return [colors, c];
  }
  const smile = (cx, cy, r, part) => I(arc(cx, cy, r, 25, 155), Math.max(2, r * 0.2), part);
  const numStar = (x, y, n, part) => N(star(x, y, 18, 10.5, 5), n, part);
  // A ring of a circle cut into a wedge: one cell of a web, a frill, a dome.
  function sector(cx, cy, r0, r1, a0, a1) {
    const pts = [], k = 12, at = (r, a) => [cx + Math.cos((a * Math.PI) / 180) * r, cy + Math.sin((a * Math.PI) / 180) * r];
    for (let i = 0; i <= k; i++) pts.push(at(r1, a0 + ((a1 - a0) * i) / k));
    if (r0 <= 0) pts.push([cx, cy]);
    else for (let i = k; i >= 0; i--) pts.push(at(r0, a0 + ((a1 - a0) * i) / k));
    return pts;
  }
  // A web: rings cut into wedges, the colors taking turns.
  function web(regs, cx, cy, rings, a0, a1, step, ns, part) {
    let k = 0;
    for (let i = 0; i < rings.length - 1; i++)
      for (let a = a0; a < a1 - 0.01; a += step) regs.push(N(sector(cx, cy, rings[i], rings[i + 1], a, a + step), ns[k++ % ns.length], part));
  }
  // Rows of bricks (every other row shifted half a brick); they tile the box
  // exactly, so nothing underneath ever shows as a sliver.
  function bricks(regs, x0, y0, w, h, bw, bh, ns, part) {
    for (let r = 0, y = y0; y < y0 + h - 0.01; r++, y += bh) {
      const off = r % 2 ? bw / 2 : 0;
      for (let k = 0, x = x0 - off; x < x0 + w - 0.01; k++, x += bw) {
        const a = Math.max(x, x0), b = Math.min(x + bw, x0 + w);
        regs.push(N(rect(a, y, b - a, Math.min(bh, y0 + h - y)), ns[(r + k) % ns.length], part));
      }
    }
  }
  // A building: the wall, a band at the top, and its windows.
  function tower(regs, x0, w, top, bottom, wall, ns, part) {
    regs.push(N(rect(x0, top, w, bottom - top), wall, part));
    const cols = Math.max(1, Math.floor((w - 8) / 26)), gap = (w - cols * 18) / (cols + 1);
    let k = 0;
    for (let y = top + 24; y + 20 <= bottom - 14; y += 30)
      for (let c = 0; c < cols; c++) regs.push(N(rect(x0 + gap + c * (18 + gap), y, 18, 20, 2), ns[k++ % ns.length], part));
  }
  // A sun with round rays.
  function sunRays(regs, cx, cy, r, sunN, rayN, part, k) {
    const n = k || 8;
    for (let i = 0; i < n; i++) { const a = (i * 360) / n; regs.push(N(ellipse(cx + Math.cos((a * Math.PI) / 180) * (r + 15), cy + Math.sin((a * Math.PI) / 180) * (r + 15), 13, 9.5, a), rayN, part)); }
    regs.push(N(circle(cx, cy, r), sunN, part));
  }
  // A flower: five petals and a middle.
  function flower(regs, cx, cy, petal, mid, part) {
    for (let i = 0; i < 5; i++) { const a = i * 72 - 90; regs.push(N(ellipse(cx + Math.cos((a * Math.PI) / 180) * 17, cy + Math.sin((a * Math.PI) / 180) * 17, 13, 9.5, a), petal, part)); }
    regs.push(N(circle(cx, cy, 10.5), mid, part));
  }
  function balloon(regs, ink, cx, cy, n, part, sway) {
    ink.push(I([[cx, cy + 18], [cx + (sway || 0), cy + 58]], 1.4, part));
    regs.push(N(ellipse(cx, cy, 15, 18), n, part), F(poly([[cx - 3, cy + 20], [cx + 3, cy + 20], [cx, cy + 16]]), INK, part));
  }
  // A car on a street: body, window, wheels already there.
  function car(regs, x, y, body, glass, part) {
    regs.push(F(circle(x + 14, y + 28, 8), "#343a40", part), F(circle(x + 46, y + 28, 8), "#343a40", part));
    regs.push(N(path(`M${x} ${y + 26} L${x} ${y + 10} C${x} ${y + 4} ${x + 4} ${y + 2} ${x + 10} ${y + 2} L${x + 14} ${y - 12} L${x + 46} ${y - 12} L${x + 50} ${y + 2} C${x + 56} ${y + 2} ${x + 60} ${y + 4} ${x + 60} ${y + 10} L${x + 60} ${y + 26} Z`), body, part));
    regs.push(N(rect(x + 18, y - 9, 24, 16, 3), glass, part));
  }

  // ---- 🕸️ Web heroes ---------------------------------------------------------
  // A hero's masked head: two big white lenses and web lines.
  function heroHead(regs, ink, cx, cy, r, mask, part) {
    regs.push(N(circle(cx, cy, r), mask, part));
    const lens = (d) => F(path(`M${cx + d * r * 0.12} ${cy - r * 0.02} C${cx + d * r * 0.2} ${cy - r * 0.52} ${cx + d * r * 0.78} ${cy - r * 0.46} ${cx + d * r * 0.7} ${cy - r * 0.04} C${cx + d * r * 0.62} ${cy + r * 0.24} ${cx + d * r * 0.22} ${cy + r * 0.2} ${cx + d * r * 0.12} ${cy - r * 0.02} Z`), WHITE, part);
    regs.push(lens(-1), lens(1));
    for (const a of [-90, -35, 215]) ink.push(I([[cx + Math.cos((a * Math.PI) / 180) * r * 0.25, cy + Math.sin((a * Math.PI) / 180) * r * 0.25 + r * 0.32], [cx + Math.cos((a * Math.PI) / 180) * r, cy + Math.sin((a * Math.PI) / 180) * r]], 1.2, part));
  }
  // A whole hero: suit, boots, belt, badge, gloves, mask. s scales it.
  // armUp: -1 the left arm reaches up (to a web), 1 the right, 0 both out.
  function hero(regs, ink, cx, top, s, c, part, armUp) {
    const P = (x, y) => [cx + x * s, top + y * s];
    regs.push(N(bar(...P(-12, 104), ...P(-18, 158), 21 * s), c.legs, part), N(bar(...P(12, 104), ...P(18, 158), 21 * s), c.legs, part));
    regs.push(N(ellipse(...P(-21, 164), 16 * s, 10 * s), c.boots, part), N(ellipse(...P(21, 164), 16 * s, 10 * s), c.boots, part));
    const arm = (d) => (armUp === d ? [P(d * 22, 50), P(d * 40, 6)] : [P(d * 30, 54), P(d * 46, 90)]);
    for (const d of [-1, 1]) { const [a, b] = arm(d); regs.push(N(bar(...a, ...b, 21 * s), c.suit, part), N(circle(...b, 13.5 * s), c.gloves, part)); }
    regs.push(N(rect(...P(-28, 42), 56 * s, 70 * s, 18 * s), c.suit, part));
    regs.push(N(rect(...P(-28, 90), 56 * s, 18 * s, 4), c.belt, part));
    regs.push(N(circle(...P(0, 64), 13 * s), c.badge, part));
    heroHead(regs, ink, ...P(0, 18), 26 * s, c.mask, part);
  }

  // A night city, three heroes of our own swinging over its rooftops.
  function webTeam() {
    const H = 660, [colors, c] = palette("dark blue", "yellow", "gray", "purple", "black", "green", "orange", "pink", "teal", "red", "light blue");
    const regs = [N(rect(0, 0, 200, H), c["dark blue"])], ink = [];
    web(regs, 0, 0, [0, 40, 72, 104], 0, 90, 30, [c["light blue"], c["dark blue"]], "web");
    web(regs, 200, 0, [0, 40, 72, 104], 90, 180, 30, [c["light blue"], c["dark blue"]], "web");
    regs.push(N(circle(100, 66, 24), c.yellow, "moon"), F(circle(91, 59, 4.5), "#f0c419", "moon"), F(circle(108, 76, 4), "#f0c419", "moon"));
    for (const [x, y] of [[100, 18], [26, 300], [178, 330], [30, 400], [178, 400], [150, 416], [62, 420]]) regs.push(numStar(x, y, c.yellow));
    ink.push(I([[14, 93], [36, 50]], 1.6, "h1", "#ffffff"), I([[188, 161], [176, 128]], 1.6, "h2", "#ffffff"));
    hero(regs, ink, 50, 100, 0.9, { legs: c.orange, boots: c.green, suit: c.green, gloves: c.orange, belt: c.black, badge: c.orange, mask: c.green }, "h1", -1);
    hero(regs, ink, 152, 168, 0.9, { legs: c.purple, boots: c.pink, suit: c.pink, gloves: c.purple, belt: c.yellow, badge: c.purple, mask: c.pink }, "h2", 1);
    hero(regs, ink, 100, 282, 0.9, { legs: c.red, boots: c.teal, suit: c.teal, gloves: c.red, belt: c.yellow, badge: c.red, mask: c.teal }, "h3", 0);
    balloon(regs, ink, 118, 138, c.red, "balloon", 6);
    // the rooftops, then the city below
    bricks(regs, 0, 440, 200, 20, 40, 20, [c.red, c.orange], null);
    tower(regs, 0, 66, 460, 616, c.gray, [c.yellow, c.yellow, c.black], null);
    tower(regs, 66, 68, 460, 616, c.purple, [c.yellow, c.black, c.yellow], null);
    tower(regs, 134, 66, 460, 616, c.gray, [c.black, c.yellow, c.yellow], null);
    regs.push(N(rect(0, 616, 200, 44), c.black));
    car(regs, 14, 624, c.teal, c["light blue"], "car1");
    car(regs, 124, 624, c.orange, c["light blue"], "car2");
    return {
      id: "webteam", name: "Web Team", say: "the web team", icon: "🕸️", h: H, colors, regions: regs, ink,
      alive: [{ part: "h1", anim: "bounce" }, { part: "h2", anim: "bob" }, { part: "h3", anim: "bounce" }, { part: "car1", anim: "rumble" }, { part: "balloon", anim: "bob" }],
      cheer: "Thwip, thwip, thwip! The web team is here!",
    };
  }
  // A friendly spider under the biggest web, over a night garden.
  function spiderFriend() {
    const H = 640, [colors, c] = palette("dark blue", "light blue", "yellow", "purple", "pink", "black", "red", "orange", "brown", "light green");
    const regs = [N(rect(0, 0, 200, H), c["dark blue"])], ink = [];
    web(regs, 100, 170, [0, 30, 58, 86, 114, 142], 0, 360, 45, [c["light blue"], c["dark blue"], c["light blue"], c.purple], "web");
    for (const [x, y] of [[20, 20], [180, 24], [22, 330], [178, 336]]) regs.push(numStar(x, y, c.yellow));
    // the spider, hanging on its thread
    ink.push(I([[100, 312], [100, 344]], 1.6, "spider", "#ffffff"));
    for (const [x, y] of [[24, 352], [16, 392], [26, 436], [52, 466], [176, 352], [184, 392], [174, 436], [148, 466]]) regs.push(N(bar(100, 404, x, y, 17), c.black, "spider"));
    regs.push(N(ellipse(100, 412, 48, 40), c.purple, "spider"));
    for (const [x, y] of [[76, 426], [124, 426], [100, 440]]) regs.push(N(circle(x, y, 10), c.pink, "spider"));
    regs.push(N(circle(100, 372, 30), c.purple, "spider"));
    regs.push(...eye(88, 366, 10, "spider", 0), ...eye(112, 366, 10, "spider", 0));
    ink.push(smile(100, 380, 11, "spider"));
    // the garden: a fence, the grass, flowers, ladybugs and toadstools
    for (let x = 0; x < 200; x += 25) regs.push(N(poly([[x, 520], [x, 488], [x + 12.5, 474], [x + 25, 488], [x + 25, 520]]), c.brown, "fence"));
    regs.push(N(rect(0, 520, 200, 120), c["light green"]));
    for (const [x, y, p] of [[34, 556, c.red], [100, 556, c.yellow], [166, 556, c.pink], [64, 610, c.orange], [136, 610, c.purple]]) {
      regs.push(F(rect(x - 3, y + 20, 6, 640 - y - 20), "#2f9e44", "flowers"));
      flower(regs, x, y, p, c.yellow === p ? c.orange : c.yellow, "flowers");
    }
    for (const [x, y] of [[20, 616], [180, 616]]) {
      regs.push(N(circle(x, y - 22, 10), c.black, "bugs"), N(ellipse(x, y, 18, 16), c.red, "bugs"));
      for (const [dx, dy] of [[-12, 0], [12, 0]]) regs.push(F(circle(x + dx, y + dy, 2.6), INK, "bugs"));
    }
    return {
      id: "spiderfriend", name: "Spider Friend", say: "the spider friend", icon: "🕷️", h: H, colors, regions: regs, ink,
      alive: [{ part: "spider", anim: "bounce" }, { part: "flowers", anim: "wave" }, { part: "bugs", anim: "wobble" }],
      cheer: "Hello, spider friend! What a giant web!",
    };
  }
  // Two heroes swinging through a city by day.
  function webSwing() {
    const H = 720, [colors, c] = palette("sky blue", "yellow", "orange", "gray", "purple", "black", "green", "red", "blue", "pink", "teal", "cream");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [];
    sunRays(regs, 156, 46, 16, c.yellow, c.orange, "sun");
    regs.push(cloud(70, 30, 0.8));
    tower(regs, 0, 62, 90, 660, c.gray, [c.cream, c.blue, c.cream], null);
    regs.push(N(rect(14, 52, 34, 26, 4), c.red, "tank"), N(poly([[10, 54], [31, 32], [52, 54]]), c.purple, "tank"));
    tower(regs, 138, 62, 450, 660, c.purple, [c.yellow, c.cream], null);
    tower(regs, 62, 76, 470, 660, c.teal, [c.yellow, c.blue], null);
    for (const [y, n] of [[130, c.red], [300, c.pink], [380, c.yellow]]) balloon(regs, ink, 184, y, n, "balloons", -4);
    ink.push(I([[64, 108], [52, 92]], 1.6, "h1", "#ffffff"), I([[150, 281], [184, 210]], 1.6, "h2", "#ffffff"));
    hero(regs, ink, 112, 110, 0.85, { legs: c.purple, boots: c.orange, suit: c.orange, gloves: c.purple, belt: c.black, badge: c.yellow, mask: c.orange }, "h1", -1);
    hero(regs, ink, 112, 290, 0.85, { legs: c.black, boots: c.green, suit: c.green, gloves: c.orange, belt: c.yellow, badge: c.orange, mask: c.green }, "h2", 1);
    regs.push(N(rect(0, 660, 200, 60), c.black));
    car(regs, 14, 676, c.orange, c.cream, "cars");
    car(regs, 124, 676, c.pink, c.cream, "cars");
    return {
      id: "webswing", name: "Web Swing", say: "the web swing", icon: "🦸", h: H, colors, regions: regs, ink,
      alive: [{ part: "h1", anim: "rock" }, { part: "h2", anim: "rock" }, { part: "balloons", anim: "bob" }, { part: "sun", anim: "spin" }],
      cheer: "Thwip! Swinging over the city!",
    };
  }

  // ---- 🐶 Rescue pups (puppies of our own, on trucks of our own) -------------
  // A pup's head: two floppy ears, the face, a muzzle, a nose.
  function pupHead(regs, ink, cx, cy, r, fur, ear, muzzle, part) {
    regs.push(N(ellipse(cx - r * 0.95, cy - r * 0.05, r * 0.42, r * 0.74, 20), ear, part), N(ellipse(cx + r * 0.95, cy - r * 0.05, r * 0.42, r * 0.74, -20), ear, part));
    regs.push(N(circle(cx, cy, r), fur, part));
    regs.push(N(ellipse(cx, cy + r * 0.5, r * 0.62, r * 0.44), muzzle, part));
    regs.push(F(ellipse(cx, cy + r * 0.2, r * 0.16, r * 0.11), INK, part));
    regs.push(...eye(cx - r * 0.4, cy - r * 0.16, r * 0.16, part, 0), ...eye(cx + r * 0.4, cy - r * 0.16, r * 0.16, part, 0));
    ink.push(I([[cx - r * 0.2, cy + r * 0.78], [cx, cy + r * 0.86], [cx + r * 0.2, cy + r * 0.78]], Math.max(1.6, r * 0.06), part));
  }
  // A whole pup sitting up: tail, body, rescue vest, paws, head, helmet.
  function pup(regs, ink, cx, cy, r, o, part) {
    regs.push(N(ellipse(cx + r * 1.05, cy + r * 1.45, r * 0.3, r * 0.58, 35), o.fur, part));
    regs.push(N(ellipse(cx, cy + r * 1.6, r * 1.05, r * 0.95), o.fur, part));
    regs.push(N(rect(cx - r * 0.95, cy + r * 0.95, r * 1.9, r * 0.66, r * 0.22), o.vest, part));
    regs.push(F(circle(cx, cy + r * 1.28, r * 0.16), "#ffe066", part));
    regs.push(N(ellipse(cx - r * 0.48, cy + r * 2.48, r * 0.42, r * 0.3), o.ear, part), N(ellipse(cx + r * 0.48, cy + r * 2.48, r * 0.42, r * 0.3), o.ear, part));
    pupHead(regs, ink, cx, cy, r, o.fur, o.ear, o.muzzle, part);
    regs.push(N(path(`M${cx - r * 0.92} ${cy - r * 0.38} C${cx - r * 0.92} ${cy - r * 1.32} ${cx + r * 0.92} ${cy - r * 1.32} ${cx + r * 0.92} ${cy - r * 0.38} Z`), o.hat, part));
    regs.push(N(rect(cx - r * 0.3, cy - r * 1.48, r * 0.6, r * 0.5, 4), o.light, part));
  }
  // A doghouse: plank walls, a round door, a shingle roof.
  function doghouse(regs, x0, w, top, bottom, wall, roof, part) {
    const pw = w / 5;
    for (let i = 0; i < 5; i++) regs.push(N(rect(x0 + i * pw, top, pw, bottom - top), wall[i % wall.length], part));
    regs.push(N(path(`M${x0 + w * 0.3} ${bottom} L${x0 + w * 0.3} ${bottom - 28} C${x0 + w * 0.3} ${bottom - 56} ${x0 + w * 0.7} ${bottom - 56} ${x0 + w * 0.7} ${bottom - 28} L${x0 + w * 0.7} ${bottom} Z`), roof[2], part));
    const peak = top - 70, rows = 3;
    for (let r = 0; r < rows; r++) {
      const y0 = peak + (r * 70) / rows, y1 = peak + ((r + 1) * 70) / rows, hx0 = ((r) / rows) * (w / 2 + 10), hx1 = ((r + 1) / rows) * (w / 2 + 10), cx = x0 + w / 2;
      const k = r + 1;
      for (let j = 0; j < k; j++) {
        const t0 = j / k, t1 = (j + 1) / k, L0 = cx - hx0 + 2 * hx0 * t0, L1 = cx - hx0 + 2 * hx0 * t1, B0 = cx - hx1 + 2 * hx1 * t0, B1 = cx - hx1 + 2 * hx1 * t1;
        regs.push(N(poly(r === 0 ? [[cx, y0], [B1, y1], [B0, y1]] : [[L0, y0], [L1, y0], [B1, y1], [B0, y1]]), roof[(r + j) % 2], part));
      }
    }
  }
  function rescuePups() {
    const H = 660, [colors, c] = palette("sky blue", "yellow", "orange", "tan", "brown", "cream", "red", "blue", "green", "light green", "purple", "pink");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [];
    sunRays(regs, 100, 40, 18, c.yellow, c.orange, "sun");
    regs.push(cloud(36, 34, 0.75), cloud(170, 40, 0.7));
    pup(regs, ink, 52, 136, 32, { fur: c.tan, ear: c.brown, muzzle: c.cream, vest: c.red, hat: c.red, light: c.yellow }, "p1");
    pup(regs, ink, 148, 136, 32, { fur: c.cream, ear: c.tan, muzzle: c.yellow, vest: c.blue, hat: c.blue, light: c.orange }, "p2");
    // bunting between the pups
    ink.push(I([[0, 266], [200, 266]], 1.6, "flags"));
    ink.push(I([[0, 450], [200, 450]], 1.6, "flags"));
    for (const y of [266, 450]) for (let i = 0; i < 6; i++) regs.push(N(poly([[2 + i * 33, y], [33 + i * 33, y], [17.5 + i * 33, y + 32]]), [c.red, c.yellow, c.blue, c.green, c.purple, c.pink][(i + (y > 300 ? 3 : 0)) % 6], "flags"));
    balloon(regs, ink, 22, 496, c.orange, "balloons", 2);
    balloon(regs, ink, 178, 496, c.blue, "balloons", -2);
    pup(regs, ink, 52, 350, 32, { fur: c.brown, ear: c.tan, muzzle: c.cream, vest: c.green, hat: c.green, light: c.yellow }, "p3");
    pup(regs, ink, 148, 350, 32, { fur: c.tan, ear: c.cream, muzzle: c.pink, vest: c.purple, hat: c.pink, light: c.yellow }, "p4");
    regs.push(N(rect(0, 520, 200, 140), c["light green"]));
    doghouse(regs, 50, 100, 560, 650, [c.red, c.orange], [c.blue, c.purple, c.brown], "house");
    for (const [x, y] of [[24, 604], [176, 604]]) flower(regs, x, y, x < 100 ? c.pink : c.yellow, x < 100 ? c.yellow : c.orange, "flowers");
    return {
      id: "rescuepups", name: "Rescue Pups", say: "the rescue pups", icon: "🐶", h: H, colors, regions: regs, ink,
      alive: [{ part: "p1", anim: "bounce" }, { part: "p2", anim: "bob" }, { part: "p3", anim: "bob" }, { part: "p4", anim: "bounce" }, { part: "flags", anim: "wave" }, { part: "balloons", anim: "bob" }],
      cheer: "Ruff ruff! Four rescue pups, ready to help!",
    };
  }
  // The pup fire station: a brick wall, the big truck, a pup on top, the road.
  function pupTruck() {
    const H = 680, [colors, c] = palette("sky blue", "yellow", "orange", "red", "brown", "gray", "black", "tan", "cream", "blue", "light green");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [];
    sunRays(regs, 38, 38, 16, c.yellow, c.orange, "sun");
    regs.push(cloud(140, 28, 0.8));
    // the station: a roof, then bricks
    regs.push(N(poly([[0, 96], [100, 56], [200, 96]]), c.gray, "station"), N(circle(100, 82, 12), c.yellow, "station"));
    bricks(regs, 0, 96, 200, 140, 40, 20, [c.red, c.orange, c.brown], "station");
    // a pup riding on top of the ladder
    pup(regs, ink, 76, 264, 32, { fur: c.cream, ear: c.tan, muzzle: c.yellow, vest: c.blue, hat: c.red, light: c.yellow }, "pup");
    // the truck: ladder, body with lockers, cab, lights, wheels
    for (let i = 0; i < 6; i++) regs.push(N(rect(14 + i * 22, 352, 22, 26), i % 2 ? c.gray : c.yellow, "truck"));
    regs.push(N(rect(8, 380, 132, 84, 8), c.red, "truck"));
    for (let i = 0; i < 3; i++) regs.push(N(rect(16 + i * 41, 388, 36, 32, 4), c.gray, "truck"));
    regs.push(N(rect(140, 340, 54, 124, 10), c.red, "truck"), N(rect(148, 352, 38, 34, 6), c.blue, "truck"));
    regs.push(N(rect(144, 322, 20, 18, 4), c.blue, "truck"), N(rect(170, 322, 20, 18, 4), c.orange, "truck"));
    regs.push(N(rect(4, 444, 192, 18, 6), c.gray, "truck"));
    regs.push(...hubWheel(40, 470, 18, c.yellow, "truck"), ...hubWheel(100, 470, 18, c.yellow, "truck"), ...hubWheel(162, 470, 18, c.yellow, "truck"));
    // the road and its cones, then the grass with a hydrant and flowers
    regs.push(N(rect(0, 488, 200, 64), c.black));
    for (const x of [12, 68, 124, 180]) regs.push(F(rect(x - 10, 518, 20, 5), WHITE));
    regs.push(N(rect(0, 552, 200, 128), c["light green"]));
    for (const x of [26, 100, 174]) regs.push(N(poly([[x - 16, 596], [x - 7, 558], [x + 7, 558], [x + 16, 596]]), c.orange, "cones"), N(rect(x - 20, 596, 40, 16, 4), c.cream, "cones"));
    regs.push(N(rect(86, 632, 28, 48, 6), c.red, "hydrant"), N(path("M82 636 C82 612 118 612 118 636 Z"), c.yellow, "hydrant"), N(rect(76, 646, 48, 17, 5), c.yellow, "hydrant"));
    flower(regs, 34, 650, c.blue, c.yellow, "flowers");
    flower(regs, 166, 650, c.red, c.yellow, "flowers");
    return {
      id: "puptruck", name: "Pup Fire Truck", say: "the pup fire truck", icon: "🧯", h: H, colors, regions: regs, ink,
      alive: [{ part: "truck", anim: "rumble" }, { part: "pup", anim: "bounce" }, { part: "cones", anim: "wobble" }],
      cheer: "Wee-oo! The pup fire truck is on its way!",
    };
  }
  // The lookout: a tall brick tower with a dome, two pups at its foot.
  function pupLookout() {
    const H = 700, [colors, c] = palette("sky blue", "yellow", "orange", "red", "blue", "gray", "tan", "brown", "cream", "purple", "green", "light green");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [];
    sunRays(regs, 158, 40, 16, c.yellow, c.orange, "sun");
    regs.push(cloud(36, 140, 0.8), cloud(170, 250, 0.7), cloud(34, 360, 0.7));
    // the dome and the flag
    ink.push(I([[100, 22], [100, 74]], 2.4, "flag"));
    regs.push(N(rect(66, 22, 34, 22), c.red, "flag"));
    regs.push(N(sector(100, 134, 0, 30, 180, 360), c.yellow, "dome"));
    web(regs, 100, 134, [30, 64], 180, 360, 30, [c.blue, c.purple], "dome");
    regs.push(N(rect(34, 134, 132, 22, 6), c.red, "deck"));
    // the tower: windows in the top, bricks below
    regs.push(N(rect(50, 156, 100, 70), c.gray));
    for (const x of [58, 108]) regs.push(N(rect(x, 166, 34, 48, 8), c.cream));
    bricks(regs, 50, 226, 100, 260, 40, 20, [c.tan, c.brown, c.orange], "tower");
    // kites in the sky beside it
    for (const [x, y, n] of [[24, 230, c.blue], [178, 150, c.purple], [176, 380, c.green], [24, 450, c.yellow], [24, 330, c.orange], [178, 270, c.red]]) {
      regs.push(N(poly([[x, y - 24], [x + 18, y], [x, y + 26], [x - 18, y]]), n, "kites"));
      ink.push(I([[x, y + 26], [x + 4, y + 44], [x - 4, y + 58]], 1.4, "kites"));
    }
    // the ground: grass, two pups, a path of paw stones
    regs.push(N(path("M0 496 C60 488 140 492 200 484 L200 700 L0 700 Z"), c["light green"]));
    pup(regs, ink, 52, 576, 32, { fur: c.tan, ear: c.brown, muzzle: c.cream, vest: c.red, hat: c.red, light: c.yellow }, "p1");
    pup(regs, ink, 148, 576, 32, { fur: c.brown, ear: c.cream, muzzle: c.tan, vest: c.blue, hat: c.purple, light: c.yellow }, "p2");
    for (const x of [16, 56, 100, 144, 184]) regs.push(N(circle(x, 684, 11), c.gray, "stones"));
    return {
      id: "lookout", name: "Pup Lookout", say: "the pup lookout", icon: "🗼", h: H, colors, regions: regs, ink,
      alive: [{ part: "p1", anim: "bounce" }, { part: "p2", anim: "bob" }, { part: "kites", anim: "wave" }, { part: "flag", anim: "wave" }],
      cheer: "The pups are on the lookout! Ruff!",
    };
  }

  // ---- 🦖 Dinosaurs ----------------------------------------------------------
  // A chain of thick bars through points: a neck, a tail, a palm trunk.
  function chain(regs, pts, w, ns, part) {
    for (let i = 0; i < pts.length - 1; i++) regs.push(N(bar(...pts[i], ...pts[i + 1], w), ns[i % ns.length], part));
  }
  // A little dinosaur facing right: tail, legs, body, belly, spots, plates, head.
  function babyDino(regs, ink, cx, cy, r, o, part) {
    regs.push(N(poly([[cx - r * 0.9, cy - r * 0.3], [cx - r * 2.1, cy + r * 0.35], [cx - r * 0.8, cy + r * 0.6]]), o.body, part));
    for (const d of [-1, 1]) regs.push(N(rect(cx + d * r * 0.66 - r * 0.27, cy + r * 0.6, r * 0.54, r * 0.8, r * 0.2), o.body, part));
    for (let i = 0; i < 3; i++) { const x = cx - r * 0.72 + i * r * 0.62; regs.push(N(poly([[x - r * 0.42, cy - r * 0.55], [x, cy - r * 1.6], [x + r * 0.42, cy - r * 0.55]]), o.plate, part)); }
    regs.push(N(ellipse(cx, cy, r * 1.15, r * 0.95), o.body, part));
    regs.push(N(ellipse(cx + r * 0.1, cy + r * 0.48, r * 0.8, r * 0.42), o.belly, part));
    for (const [dx, dy] of [[-0.55, -0.25], [0.05, -0.42], [0.55, -0.2]]) regs.push(N(circle(cx + dx * r, cy + dy * r, Math.max(9, r * 0.22)), o.spot, part));
    regs.push(N(bar(cx + r * 0.7, cy - r * 0.3, cx + r * 1.25, cy - r * 1.1, r * 0.55), o.body, part));
    regs.push(N(ellipse(cx + r * 1.45, cy - r * 1.35, r * 0.62, r * 0.48, -10), o.body, part));
    regs.push(...eye(cx + r * 1.55, cy - r * 1.5, r * 0.15, part, 0.3));
    ink.push(I(arc(cx + r * 1.62, cy - r * 1.3, r * 0.28, 20, 110), 2, part));
  }
  // A palm tree: a trunk of rings and four big leaves.
  function palm(regs, x, top, bottom, trunk, leaf, part) {
    const k = Math.round((bottom - top) / 26), pts = [];
    for (let i = 0; i <= k; i++) pts.push([x + Math.sin(i * 0.5) * 4, bottom - (i * (bottom - top)) / k]);
    for (const a of [-150, -112, -62, -22]) regs.push(N(ellipse(x + Math.cos((a * Math.PI) / 180) * 30, top + Math.sin((a * Math.PI) / 180) * 20 + 8, 30, 12, a + (a < -90 ? 160 : 20)), leaf, part));
    chain(regs, pts, 20, trunk, part);
  }
  function egg(regs, x, y, n, spot, part) {
    regs.push(N(ellipse(x, y, 17, 22), n, part));
    regs.push(N(circle(x - 6, y - 8, 7.5), spot, part), N(circle(x + 6, y + 9, 7.5), spot, part));
  }
  function dinoEggs() {
    const H = 680, [colors, c] = palette("sky blue", "yellow", "orange", "red", "brown", "green", "dark green", "tan", "cream", "purple", "pink", "blue");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [];
    sunRays(regs, 40, 40, 16, c.yellow, c.orange, "sun");
    // a smoking volcano far away
    regs.push(N(poly([[86, 230], [130, 92], [160, 92], [204, 230]]), c.brown), N(path("M130 92 L160 92 L156 130 C150 120 146 140 140 128 C136 120 132 130 128 118 Z"), c.red, "lava"));
    regs.push(cloud(146, 60, 0.7), cloud(110, 30, 0.6));
    regs.push(N(rect(0, 230, 200, 450), c.green));
    palm(regs, 36, 120, 330, [c.brown, c.tan], c["dark green"], "palms");
    // two babies already out of their eggs
    babyDino(regs, ink, 122, 274, 40, { body: c.purple, belly: c.cream, spot: c.pink, plate: c.orange }, "d1");
    babyDino(regs, ink, 88, 440, 40, { body: c.blue, belly: c.yellow, spot: c["dark green"], plate: c.red }, "d2");
    flower(regs, 30, 528, c.pink, c.yellow, "flowers");
    flower(regs, 170, 520, c.orange, c.yellow, "flowers");
    // the nest full of eggs
    regs.push(N(ellipse(100, 620, 100, 52), c.tan, "nest"));
    for (const [x, y, n, s] of [[24, 600, c.cream, c.orange], [62, 590, c.yellow, c.purple], [100, 588, c.pink, c.blue], [138, 590, c.cream, c.red], [176, 600, c.yellow, c.green],
      [42, 640, c.pink, c.yellow], [80, 636, c.cream, c.pink], [120, 636, c.yellow, c.orange], [158, 640, c.cream, c.blue]]) egg(regs, x, y, n, s, "eggs");
    return {
      id: "dinoeggs", name: "Dino Eggs", say: "the dinosaur eggs", icon: "🥚", h: H, colors, regions: regs, ink,
      alive: [{ part: "d1", anim: "bounce" }, { part: "d2", anim: "stomp" }, { part: "eggs", anim: "wobble" }, { part: "palms", anim: "wave" }, { part: "flowers", anim: "wave" }],
      cheer: "Crack crack! The baby dinosaurs are hatching!",
    };
  }
  // A big three-horned dinosaur (and its baby) by a jungle river.
  function trike(regs, ink, cx, cy, r, o, part) {
    regs.push(N(poly([[cx - r * 1.1, cy - r * 0.25], [cx - r * 2.0, cy + r * 0.35], [cx - r * 1.0, cy + r * 0.55]]), o.body, part));
    for (const dx of [-0.95, -0.45, 0.35, 0.85]) regs.push(N(rect(cx + dx * r - r * 0.25, cy + r * 0.4, r * 0.5, r * 1.08, r * 0.18), o.body, part));
    regs.push(N(ellipse(cx, cy, r * 1.35, r), o.body, part));
    for (const [dx, dy] of [[-0.8, -0.2], [-0.25, -0.55], [0.3, -0.25], [-0.3, 0.25], [0.7, 0.2]]) regs.push(N(circle(cx + dx * r, cy + dy * r, Math.max(9, r * 0.2)), o.spot, part));
    const hx = cx + r * 1.35, hy = cy - r * 0.45;
    regs.push(N(sector(hx - r * 0.1, hy, 0, r * 0.56, 180, 360), o.frill2, part));
    web(regs, hx - r * 0.1, hy, [r * 0.56, r * 1.08], 180, 360, 45, [o.frill, o.frill2], part);
    regs.push(N(ellipse(hx + r * 0.15, hy + r * 0.12, r * 0.55, r * 0.42, 10), o.body, part));
    regs.push(F(poly([[hx + r * 0.05, hy - r * 0.2], [hx + r * 0.5, hy - r * 0.78], [hx + r * 0.25, hy - r * 0.12]]), "#fff4d6", part));
    regs.push(F(poly([[hx + r * 0.5, hy], [hx + r * 0.88, hy - r * 0.18], [hx + r * 0.62, hy + r * 0.12]]), "#fff4d6", part));
    regs.push(...eye(hx + r * 0.14, hy - r * 0.02, r * 0.13, part, 0.3));
    ink.push(I(arc(hx + r * 0.35, hy + r * 0.25, r * 0.2, 20, 110), 2, part));
  }
  function butterfly(regs, x, y, n, m, part) {
    regs.push(N(ellipse(x - 12, y - 6, 12, 10, -20), n, part), N(ellipse(x + 12, y - 6, 12, 10, 20), n, part));
    regs.push(N(ellipse(x - 9, y + 10, 9.5, 8.5), m, part), N(ellipse(x + 9, y + 10, 9.5, 8.5), m, part));
    regs.push(F(ellipse(x, y + 2, 3, 13), INK, part));
  }
  function threeHorns() {
    const H = 660, [colors, c] = palette("sky blue", "yellow", "orange", "green", "dark green", "blue", "gray", "tan", "red", "purple", "pink", "cream");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [];
    sunRays(regs, 158, 38, 16, c.yellow, c.orange, "sun");
    // jungle leaves along the top
    for (let i = 0; i < 6; i++) regs.push(N(ellipse(10 + i * 36, 110 + (i % 2) * 18, 22, 40, i % 2 ? 20 : -20), i % 2 ? c.green : c["dark green"], "leaves"));
    for (const [x, y, n, m] of [[30, 40, c.purple, c.pink], [82, 50, c.orange, c.yellow]]) butterfly(regs, x, y, n, m, "flies");
    regs.push(N(rect(0, 160, 200, 300), c.green));
    trike(regs, ink, 88, 282, 48, { body: c.blue, spot: c.purple, frill: c.orange, frill2: c.yellow }, "big");
    // the river and its stepping stones
    regs.push(N(path("M0 400 C60 390 140 410 200 396 L200 470 C140 484 60 462 0 474 Z"), c.blue, "river"));
    for (const x of [22, 62, 102, 142, 182]) regs.push(N(ellipse(x, 436, 17, 12), c.gray, "stones"));
    regs.push(N(rect(0, 474, 200, 186), c.tan));
    trike(regs, ink, 92, 556, 44, { body: c.green, spot: c.yellow, frill: c.red, frill2: c.pink }, "baby");
    for (const [x, y] of [[26, 636], [100, 646]]) regs.push(N(ellipse(x, y, 22, 14), c.gray, "rocks"));
    flower(regs, 168, 630, c.purple, c.yellow, "flowers");
    flower(regs, 34, 500, c.pink, c.cream, "flowers");
    butterfly(regs, 28, 206, c.red, c.orange, "flies");
    butterfly(regs, 174, 360, c.pink, c.purple, "flies");
    return {
      id: "threehorns", name: "Three Horns", say: "the three-horned dinosaur", icon: "🦏", h: H, colors, regions: regs, ink,
      alive: [{ part: "big", anim: "stomp" }, { part: "baby", anim: "bounce" }, { part: "flies", anim: "flap" }, { part: "flowers", anim: "wave" }],
      cheer: "Stomp! A big three-horned dinosaur and its baby!",
    };
  }
  // The tallest dinosaur: a neck that goes all the way up the page.
  function longNeck() {
    const H = 720, [colors, c] = palette("sky blue", "yellow", "orange", "green", "dark green", "brown", "tan", "purple", "pink", "red", "gray", "blue");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [];
    sunRays(regs, 40, 40, 16, c.yellow, c.orange, "sun");
    regs.push(cloud(150, 150, 0.7));
    web(regs, 0, 304, [30, 54, 78, 104], -90, 0, 30, [c.red, c.orange, c.yellow, c.green, c.blue, c.purple], "rainbow");
    // flying reptiles
    for (const [x, y, n] of [[150, 60, c.orange], [46, 150, c.pink], [60, 340, c.purple]]) {
      regs.push(N(ellipse(x - 22, y - 4, 21, 10.5, -18), n, "fly"), N(ellipse(x + 22, y - 4, 21, 10.5, 18), n, "fly"));
      regs.push(N(ellipse(x, y + 4, 10, 9), n, "fly"));
    }
    // a far volcano and the ground
    regs.push(N(rect(0, 470, 200, 250), c.green));
    palm(regs, 36, 400, 504, [c.brown, c.tan], c["dark green"], "palms");
    // the long neck, from the body up to the top of the page
    const R = 48, cx = 104, cy = 560;
    chain(regs, [[cx - R * 1.1, cy], [cx - R * 1.7, cy + R * 0.45]], 26, [c.purple, c.pink], "dino");
    for (const dx of [-0.85, -0.35, 0.3, 0.8]) regs.push(N(rect(cx + dx * R - 13, cy + R * 0.5, 26, 70, 8), c.purple, "dino"));
    regs.push(N(ellipse(cx, cy, R * 1.4, R), c.purple, "dino"));
    for (const [dx, dy] of [[-0.8, -0.2], [-0.3, -0.5], [0.25, -0.2], [-0.35, 0.3], [0.8, 0.15], [0.3, 0.5]]) regs.push(N(circle(cx + dx * R, cy + dy * R, 10), c.pink, "dino"));
    const neck = [[cx + R * 0.9, cy - R * 0.45], [cx + 54, 490], [cx + 58, 458], [cx + 58, 426], [cx + 54, 394], [cx + 48, 362], [cx + 40, 330], [cx + 32, 298], [cx + 26, 266], [cx + 22, 234], [cx + 21, 202], [cx + 23, 170], [cx + 28, 140]];
    chain(regs, neck, 28, [c.purple, c.pink], "dino");
    regs.push(N(ellipse(cx + 50, 110, 33, 22, -12), c.purple, "dino"));
    regs.push(...eye(cx + 56, 102, 6.5, "dino", 0.3));
    ink.push(I(arc(cx + 62, 114, 9, 20, 110), 2, "dino"));
    for (const [x, y] of [[182, 520], [184, 600]]) regs.push(N(ellipse(x, y, 16, 12), c.gray, "rocks"));
    for (const [x, y, n, m] of [[176, 210, c.orange, c.yellow], [176, 300, c.pink, c.red]]) butterfly(regs, x, y, n, m, "fly");
    for (const [x, y, n] of [[32, 680, c.red], [100, 686, c.pink], [168, 680, c.orange]]) flower(regs, x, y, n, c.yellow, "flowers");
    return {
      id: "longneck", name: "Longest Neck", say: "the dinosaur with the longest neck", icon: "🌴", h: H, colors, regions: regs, ink,
      alive: [{ part: "dino", anim: "stomp" }, { part: "fly", anim: "flap", origin: [100, 160] }, { part: "palms", anim: "wave" }, { part: "flowers", anim: "wave" }],
      cheer: "Wow! The longest neck in the whole world!",
    };
  }

  // ---- 👾 Friendly monsters -------------------------------------------------
  // A monster: feet, arms, horns, a body (round, square or a drop), spots, eyes,
  // a toothy grin. Every part he paints is at least a number wide.
  function monster(regs, ink, cx, cy, r, o) {
    const part = o.part || "mon";
    if (o.feet) for (const d of [-1, 1]) regs.push(N(ellipse(cx + d * r * 0.5, cy + r * 1.12, Math.max(15, r * 0.38), Math.max(10, r * 0.24)), o.feet, part));
    if (o.arms) for (const d of [-1, 1]) { regs.push(N(bar(cx + d * r * 0.9, cy + r * 0.1, cx + d * r * 1.5, cy - r * 0.3, 18), o.body, part), N(circle(cx + d * r * 1.55, cy - r * 0.35, 11), o.arms, part)); }
    const hr = Math.max(r, 36), up = o.shape === "box" ? r * 0.3 : 0;
    for (const d of [-1, 1]) regs.push(N(poly([[cx + d * (r * 1.02 - hr * 0.78), cy - r * 0.7 - up], [cx + d * (r * 1.02 - hr * 0.3), cy - r - hr * 0.75 - up], [cx + d * r * 1.02, cy - r * 0.45 - up]]), o.horn, part));
    regs.push(N(o.shape === "box" ? rect(cx - r, cy - r, 2 * r, 2 * r, r * 0.3) : o.shape === "drop" ? path(`M${cx} ${cy - r * 1.2} C${cx + r * 0.6} ${cy - r * 0.6} ${cx + r * 1.1} ${cy} ${cx + r} ${cy + r * 0.4} C${cx + r * 0.8} ${cy + r * 1.05} ${cx - r * 0.8} ${cy + r * 1.05} ${cx - r} ${cy + r * 0.4} C${cx - r * 1.1} ${cy} ${cx - r * 0.6} ${cy - r * 0.6} ${cx} ${cy - r * 1.2} Z`) : circle(cx, cy, r), o.body, part));
    for (const [dx, dy] of o.spots || []) regs.push(N(circle(cx + dx * r, cy + dy * r, Math.max(9, r * 0.18)), o.spot, part));
    if (o.eyes === 1) regs.push(...eye(cx, cy - r * 0.25, r * 0.3, part, 0));
    else for (const d of [-1, 1]) regs.push(...eye(cx + d * r * 0.32, cy - r * 0.25, r * 0.2, part, 0));
    regs.push(F(path(`M${cx - r * 0.45} ${cy + r * 0.2} C${cx - r * 0.3} ${cy + r * 0.62} ${cx + r * 0.3} ${cy + r * 0.62} ${cx + r * 0.45} ${cy + r * 0.2} Z`), "#5c2d3a", part));
    regs.push(F(poly([[cx - r * 0.3, cy + r * 0.21], [cx - r * 0.2, cy + r * 0.36], [cx - r * 0.1, cy + r * 0.21]]), WHITE, part), F(poly([[cx + r * 0.1, cy + r * 0.21], [cx + r * 0.2, cy + r * 0.36], [cx + r * 0.3, cy + r * 0.21]]), WHITE, part));
  }
  const SPOTS4 = [[-0.62, 0.42], [0.62, 0.42], [-0.66, -0.15], [0.66, -0.15]];
  const SPOTS6 = SPOTS4.concat([[-0.32, -0.72], [0.32, -0.72]]);
  function bunting(regs, ink, y, ns, part) {
    ink.push(I([[0, y], [200, y]], 1.6, part));
    for (let i = 0; i < 6; i++) regs.push(N(poly([[2 + i * 33, y], [33 + i * 33, y], [17.5 + i * 33, y + 32]]), ns[i % ns.length], part));
  }
  // A monster party: bunting, balloons, presents and a checkered floor.
  function monsterParty() {
    const H = 660, [colors, c] = palette("cream", "yellow", "orange", "red", "pink", "purple", "blue", "green", "teal", "brown", "black", "light green");
    const regs = [N(rect(0, 0, 200, H), c.cream)], ink = [];
    bunting(regs, ink, 10, [c.red, c.yellow, c.blue, c.green, c.purple, c.orange], "flags");
    for (const [x, y, n] of [[22, 80, c.red], [178, 80, c.blue], [22, 410, c.yellow], [178, 410, c.purple]]) balloon(regs, ink, x, y, n, "balloons", 3);
    monster(regs, ink, 100, 130, 46, { part: "m1", body: c.purple, horn: c.orange, spot: c.pink, eyes: 1, spots: SPOTS6, feet: c.orange, arms: c.yellow });
    monster(regs, ink, 54, 306, 38, { part: "m2", body: c.green, horn: c.yellow, spot: c.teal, eyes: 2, spots: [[-0.55, 0.5], [0.55, 0.5], [-0.55, -0.72], [0.55, -0.72]], shape: "box", feet: c.teal });
    monster(regs, ink, 148, 306, 38, { part: "m3", body: c.orange, horn: c.blue, spot: c.red, eyes: 2, spots: [[-0.6, 0.45], [0.6, 0.45], [-0.66, -0.15], [0.66, -0.15]], shape: "drop", feet: c.red });
    // the cake on a table
    regs.push(N(rect(46, 450, 108, 18, 4), c.brown, "cake"));
    regs.push(N(rect(56, 410, 88, 40, 6), c.pink, "cake"), N(rect(70, 376, 60, 34, 6), c.yellow, "cake"));
    for (const [x, y] of [[74, 430], [100, 430], [126, 430], [86, 393], [114, 393]]) regs.push(N(circle(x, y, 8.5), [c.blue, c.green, c.purple][Math.round(x) % 3], "cake"));
    for (const x of [84, 100, 116]) { regs.push(F(rect(x - 3, 360, 6, 16, 2), "#d0ebff", "cake")); regs.push(F(path(`M${x} 346 C${x + 6} 354 ${x + 4} 360 ${x} 360 C${x - 4} 360 ${x - 6} 354 ${x} 346 Z`), "#ff922b", "flames")); }
    // presents
    for (const [x, n, m] of [[8, c.blue, c.yellow], [56, c.red, c.green], [104, c.purple, c.orange], [152, c.green, c.pink]]) {
      regs.push(N(rect(x, 486, 40, 34, 3), n, "gifts"), N(rect(x - 3, 472, 46, 16, 3), m, "gifts"));
    }
    // a checkered floor
    bricks(regs, 0, 540, 200, 120, 40, 24, [c.black, c["light green"]], null);
    return {
      id: "monsterparty", name: "Monster Party", say: "the monster party", icon: "👾", h: H, colors, regions: regs, ink,
      alive: [{ part: "m1", anim: "wobble" }, { part: "m2", anim: "bounce" }, { part: "m3", anim: "bounce" }, { part: "balloons", anim: "bob" }, { part: "flames", anim: "flicker" }],
      cheer: "Rawr! It's a monster party!",
    };
  }
  // Monster pals in a night garden of toadstools and flowers.
  function monsterPals() {
    const H = 660, [colors, c] = palette("dark blue", "yellow", "green", "orange", "blue", "red", "purple", "pink", "teal", "cream", "light green");
    const regs = [N(rect(0, 0, 200, H), c["dark blue"])], ink = [];
    regs.push(N(circle(156, 46, 26), c.yellow, "moon"));
    for (const [x, y] of [[24, 24], [76, 40], [26, 110], [110, 100], [180, 120], [60, 172], [118, 30], [140, 156]]) regs.push(numStar(x, y, c.yellow));
    regs.push(N(path("M0 220 C60 200 140 214 200 196 L200 660 L0 660 Z"), c.green));
    monster(regs, ink, 52, 296, 40, { part: "a", body: c.orange, horn: c.yellow, spot: c.red, eyes: 1, spots: SPOTS6, shape: "drop", feet: c.red });
    monster(regs, ink, 148, 290, 40, { part: "b", body: c.blue, horn: c.pink, spot: c.purple, eyes: 2, spots: SPOTS6, shape: "box", feet: c.purple });
    monster(regs, ink, 100, 452, 46, { part: "c", body: c.pink, horn: c.teal, spot: c.yellow, eyes: 2, spots: SPOTS6, feet: c.teal, arms: c.purple });
    for (const [x, y, n] of [[24, 590, c.red], [100, 600, c.purple], [176, 590, c.red]]) {
      regs.push(N(rect(x - 9, y, 18, 34, 5), c.cream, "toads"), N(path(`M${x - 28} ${y + 6} C${x - 28} ${y - 26} ${x + 28} ${y - 26} ${x + 28} ${y + 6} Z`), n, "toads"));
      regs.push(F(circle(x - 10, y - 8, 4), WHITE, "toads"), F(circle(x + 12, y - 4, 3.5), WHITE, "toads"));
    }
    for (const [x, y, n] of [[26, 520, c.yellow], [176, 520, c.orange], [60, 640, c.purple], [140, 640, c.pink]]) flower(regs, x, y, n, c.red, "flowers");
    for (const [x, y] of [[20, 400], [180, 400], [40, 220], [176, 220], [24, 470], [178, 470]]) regs.push(N(circle(x, y, 9.5), c["light green"], "flies"));
    return {
      id: "monsterpals", name: "Monster Pals", say: "the monster pals", icon: "👹", h: H, colors, regions: regs, ink,
      alive: [{ part: "a", anim: "bounce" }, { part: "b", anim: "wobble" }, { part: "c", anim: "bounce" }, { part: "flowers", anim: "wave" }, { part: "flies", anim: "flicker" }],
      cheer: "Three monster pals, all best friends!",
    };
  }
  // A tower of monsters, each standing on the one below, up to the stars.
  function monsterTower() {
    const H = 720, [colors, c] = palette("dark blue", "yellow", "green", "orange", "pink", "blue", "purple", "red", "teal", "gray", "black");
    const regs = [N(rect(0, 0, 200, H), c["dark blue"])], ink = [];
    for (const [x, y] of [[24, 30], [176, 40], [26, 120], [24, 200], [176, 210], [24, 280], [178, 290], [100, 24], [50, 60], [150, 80]]) regs.push(numStar(x, y, c.yellow));
    regs.push(N(circle(170, 140, 22), c.yellow, "moon"));
    tower(regs, 0, 52, 340, 680, c.gray, [c.yellow, c.black, c.yellow], null);
    tower(regs, 148, 52, 360, 680, c.gray, [c.black, c.yellow, c.yellow], null);
    regs.push(N(rect(0, 680, 200, 40), c.green));
    monster(regs, ink, 100, 612, 46, { part: "m1", body: c.orange, horn: c.purple, spot: c.red, eyes: 2, spots: SPOTS6, shape: "box", feet: c.red });
    monster(regs, ink, 100, 500, 40, { part: "m2", body: c.pink, horn: c.blue, spot: c.purple, eyes: 1, spots: SPOTS6 });
    monster(regs, ink, 100, 398, 38, { part: "m3", body: c.blue, horn: c.red, spot: c.teal, eyes: 2, spots: SPOTS6, shape: "drop" });
    monster(regs, ink, 100, 296, 36, { part: "m4", body: c.purple, horn: c.orange, spot: c.pink, eyes: 1, spots: SPOTS6, shape: "box" });
    monster(regs, ink, 100, 198, 34, { part: "m5", body: c.teal, horn: c.pink, spot: c.yellow, eyes: 2, spots: [[-0.6, 0.45], [0.6, 0.45]] });
    regs.push(N(rect(104, 90, 34, 22), c.red, "flag"));
    ink.push(I([[104, 90], [104, 138]], 2.4, "flag"));
    return {
      id: "monstertower", name: "Monster Tower", say: "the monster tower", icon: "🌙", h: H, colors, regions: regs, ink,
      alive: [{ part: "m5", anim: "bounce" }, { part: "m3", anim: "wobble" }, { part: "flag", anim: "wave" }],
      cheer: "Hooray! The monster tower is touching the stars!",
    };
  }

  // ---- 🧒 Josh and his friends (from their own portraits in content.js) ----
  // A kid: shoes, trousers, shirt, face, hair (curls on a curly head).
  function kid(regs, ink, cx, cy, r, o, part) {
    for (const d of [-1, 1]) regs.push(N(ellipse(cx + d * r * 0.45, cy + r * 3.2, r * 0.46, r * 0.32), o.shoes, part));
    regs.push(N(rect(cx - r * 0.8, cy + r * 1.95, r * 1.6, r * 1.0, r * 0.2), o.pants, part));
    regs.push(N(path(`M${cx - 1.35 * r} ${cy + 2.05 * r} C${cx - 1.35 * r} ${cy + 1.2 * r} ${cx - 0.7 * r} ${cy + 0.85 * r} ${cx} ${cy + 0.85 * r} C${cx + 0.7 * r} ${cy + 0.85 * r} ${cx + 1.35 * r} ${cy + 1.2 * r} ${cx + 1.35 * r} ${cy + 2.05 * r} Z`), o.shirt, part));
    regs.push(N(circle(cx, cy, r), o.skin, part));
    regs.push(N(path(`M${cx - 1.04 * r} ${cy + 0.05 * r} C${cx - 1.15 * r} ${cy - 1.4 * r} ${cx + 1.15 * r} ${cy - 1.4 * r} ${cx + 1.04 * r} ${cy + 0.05 * r} C${cx + 0.6 * r} ${cy - 0.34 * r} ${cx - 0.6 * r} ${cy - 0.34 * r} ${cx - 1.04 * r} ${cy + 0.05 * r} Z`), o.hair, part));
    if (o.style === "curly") for (let a = -150; a <= -30; a += 120) regs.push(N(circle(cx + Math.cos((a * Math.PI) / 180) * r * 0.98, cy + Math.sin((a * Math.PI) / 180) * r * 0.98, Math.max(10, r * 0.36)), o.hair, part));
    if (o.hat) regs.push(N(poly([[cx - r * 0.6, cy - r * 0.95], [cx + r * 0.1, cy - r * 2.3], [cx + r * 0.65, cy - r * 0.9]]), o.hat, part));
    regs.push(...eye(cx - r * 0.36, cy + r * 0.16, r * 0.14, part, 0), ...eye(cx + r * 0.36, cy + r * 0.16, r * 0.14, part, 0));
    ink.push(I(arc(cx, cy + r * 0.38, r * 0.3, 25, 155), Math.max(2, r * 0.08), part));
  }
  // His friends, from content.js: skin, hair style, shirt.
  const FR = (c) => ({
    josh: { skin: c.peach, hair: c.black, shirt: c.red, pants: c.blue, shoes: c.black, style: "fringe" },
    river: { skin: c.peach, hair: c.black, shirt: c.teal, pants: c.purple, shoes: c.red, style: "bowl" },
    raegar: { skin: c.tan, hair: c.black, shirt: c.green, pants: c.blue, shoes: c.red, style: "wavy" },
    viraj: { skin: c.brown, hair: c.black, shirt: c.orange, pants: c.purple, shoes: c.black, style: "curly" },
    asher: { skin: c.peach, hair: c.black, shirt: c.pink, pants: c.blue, shoes: c.black, style: "spiky" },
  });
  function bestFriends() {
    const H = 740, [colors, c] = palette("sky blue", "yellow", "red", "green", "blue", "purple", "pink", "teal", "peach", "tan", "brown", "black");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [], fr = FR(c);
    sunRays(regs, 42, 42, 14, c.yellow, c.red, "sun");
    web(regs, 100, 170, [44, 66, 88], 180, 360, 36, [c.red, c.yellow, c.green, c.blue, c.purple], "rainbow");
    regs.push(cloud(178, 40, 0.6));
    kid(regs, ink, 50, 200, 28, fr.josh, "josh");
    kid(regs, ink, 150, 200, 28, fr.river, "river");
    kid(regs, ink, 50, 372, 28, fr.raegar, "raegar");
    kid(regs, ink, 150, 372, 28, Object.assign({}, fr.viraj, { shirt: c.yellow }), "viraj");
    kid(regs, ink, 100, 544, 28, fr.asher, "asher");
    for (const [x, y, n] of [[30, 566, c.pink], [170, 566, c.purple]]) flower(regs, x, y, n, c.yellow, "flowers");
    regs.push(N(path("M0 656 C60 646 140 652 200 642 L200 740 L0 740 Z"), c.green));
    for (const [x, n] of [[32, c.red], [100, c.purple], [168, c.blue]]) flower(regs, x, 700, n, c.yellow, "flowers");
    return {
      id: "bestfriends", name: "Best Friends", say: "Josh and his friends", icon: "🧒", h: H, colors, regions: regs, ink,
      alive: [{ part: "josh", anim: "bounce" }, { part: "river", anim: "bob" }, { part: "raegar", anim: "bob" }, { part: "viraj", anim: "bounce" }, { part: "asher", anim: "bounce" }, { part: "flowers", anim: "wave" }],
      cheer: "Josh, River, Raegar, Viraj and Asher: best friends!",
    };
  }
  function birthdayParty() {
    const H = 740, [colors, c] = palette("light blue", "yellow", "orange", "red", "pink", "purple", "blue", "green", "teal", "peach", "black", "brown");
    const regs = [N(rect(0, 0, 200, H), c["light blue"])], ink = [], fr = FR(c);
    bunting(regs, ink, 10, [c.red, c.yellow, c.blue, c.green, c.purple, c.orange], "flags");
    for (const [x, y, n] of [[22, 90, c.red], [178, 90, c.blue], [22, 190, c.green], [178, 190, c.yellow], [22, 290, c.purple], [178, 290, c.orange], [64, 120, c.pink], [136, 120, c.teal]]) balloon(regs, ink, x, y, n, "balloons", x < 100 ? 3 : -3);
    // the cake: three layers with sprinkles of dots, candles on top
    regs.push(N(rect(32, 316, 136, 50, 8), c.pink, "cake"), N(rect(46, 268, 108, 48, 8), c.purple, "cake"), N(rect(60, 226, 80, 42, 8), c.yellow, "cake"));
    for (const [x, y, n] of [[54, 341, c.blue], [86, 341, c.green], [114, 341, c.blue], [146, 341, c.green], [70, 292, c.yellow], [100, 292, c.pink], [130, 292, c.yellow], [82, 247, c.red], [118, 247, c.red]]) regs.push(N(circle(x, y, 9), n, "cake"));
    for (const x of [74, 100, 126]) { regs.push(F(rect(x - 3, 206, 6, 20, 2), "#d0ebff", "cake")); regs.push(F(path(`M${x} 190 C${x + 6} 198 ${x + 4} 206 ${x} 206 C${x - 4} 206 ${x - 6} 198 ${x} 190 Z`), "#ff922b", "flames")); }
    // the table with its checked cloth
    bricks(regs, 0, 366, 200, 48, 40, 24, [c.red, c.yellow], "cake");
    // Josh and River in party hats
    kid(regs, ink, 56, 470, 28, Object.assign({}, fr.josh, { hat: c.blue }), "josh");
    kid(regs, ink, 144, 470, 28, Object.assign({}, fr.river, { hat: c.pink }), "river");
    for (const [x, n, m] of [[8, c.blue, c.yellow], [56, c.red, c.green], [104, c.purple, c.orange], [152, c.green, c.pink]]) regs.push(N(rect(x, 600, 40, 34, 3), n, "gifts"), N(rect(x - 3, 586, 46, 16, 3), m, "gifts"));
    bricks(regs, 0, 644, 200, 96, 40, 24, [c.brown, c.green], null);
    return {
      id: "birthday", name: "Birthday Party", say: "the birthday party", icon: "🎂", h: H, colors, regions: regs, ink,
      alive: [{ part: "balloons", anim: "bob" }, { part: "flames", anim: "flicker" }, { part: "josh", anim: "bounce" }, { part: "river", anim: "bounce" }, { part: "flags", anim: "wave" }],
      cheer: "Happy birthday! Blow out the candles!",
    };
  }
  function playground() {
    const H = 780, [colors, c] = palette("sky blue", "yellow", "orange", "green", "red", "blue", "purple", "teal", "peach", "tan", "brown", "black");
    const regs = [N(rect(0, 0, 200, H), c["sky blue"])], ink = [], fr = FR(c);
    sunRays(regs, 158, 40, 16, c.yellow, c.orange, "sun");
    regs.push(cloud(96, 30, 0.7));
    // a big apple tree
    chain(regs, [[44, 300], [44, 250], [44, 200], [44, 160]], 22, [c.brown, c.tan], "tree");
    for (const [x, y, r] of [[44, 100, 30], [18, 136, 22], [70, 132, 24], [44, 148, 20]]) regs.push(N(circle(x, y, r), c.green, "tree"));
    for (const [x, y] of [[30, 90], [58, 108], [16, 132], [74, 140], [44, 74]]) regs.push(N(circle(x, y, 8.5), c.red, "tree"));
    // the slide
    regs.push(N(bar(150, 150, 150, 300, 16), c.purple, "slide"), N(bar(190, 150, 190, 300, 16), c.purple, "slide"));
    for (const y of [170, 210, 250]) regs.push(N(rect(150, y, 40, 17), c.blue, "slide"));
    regs.push(N(bar(152, 158, 92, 300, 22), c.red, "slide"));
    regs.push(N(path("M0 300 C60 290 140 298 200 288 L200 780 L0 780 Z"), c.green));
    // the swings: Raegar and Viraj
    regs.push(N(rect(0, 330, 200, 17, 4), c.blue, "swings"), N(rect(0, 330, 17, 220, 4), c.blue, "swings"), N(rect(183, 330, 17, 220, 4), c.blue, "swings"));
    for (const x of [21, 99, 101, 179]) ink.push(I([[x, 347], [x, 506]], 1.6, "swings"));
    kid(regs, ink, 60, 398, 27, fr.raegar, "swing1");
    regs.push(N(rect(21, 500, 78, 18, 4), c.orange, "swing1"));
    kid(regs, ink, 140, 398, 27, fr.viraj, "swing2");
    regs.push(N(rect(101, 500, 78, 18, 4), c.purple, "swing2"));
    // the sandbox: Josh and River
    regs.push(N(rect(4, 596, 192, 100, 8), c.brown, "sand"), N(rect(20, 612, 160, 68, 6), c.yellow, "sand"));
    kid(regs, ink, 60, 556, 27, fr.josh, "sand");
    kid(regs, ink, 140, 556, 27, fr.river, "sand2");
    regs.push(N(rect(0, 700, 200, 80), c.yellow));
    for (const [x, n] of [[32, c.red], [100, c.purple], [168, c.orange]]) flower(regs, x, 742, n, c.yellow, "flowers");
    for (const [x, y, n] of [[100, 108, c.red], [128, 176, c.teal]]) {
      regs.push(N(poly([[x, y - 24], [x + 18, y], [x, y + 26], [x - 18, y]]), n, "kites"));
      ink.push(I([[x, y + 26], [x + 4, y + 44], [x - 4, y + 58]], 1.4, "kites"));
    }
    return {
      id: "playground", name: "Playground", say: "the playground", icon: "🎠", h: H, colors, regions: regs, ink,
      alive: [{ part: "swing1", anim: "rock" }, { part: "swing2", anim: "rock" }, { part: "sand", anim: "bounce" }, { part: "sand2", anim: "bob" }, { part: "tree", anim: "wave" }, { part: "kites", anim: "wave" }, { part: "flowers", anim: "wave" }],
      cheer: "Wheee! Everyone at the playground!",
    };
  }


  // The book's shelves, in order. A page sits on exactly one.
  const SHELVES = [
    { id: "numbers", icon: "🖍️", title: "Color by number", say: "Color by number" },
    { id: "dots", icon: "🎲", title: "Count the dots", say: "Count the dots" },
    { id: "zh", icon: "🏮", title: "一 二 三 in Chinese", say: "Numbers in Chinese" },
    { id: "minus", icon: "➖", title: "Take away", say: "Take away" },
    { id: "mystery", icon: "❓", title: "Mystery pictures", say: "Mystery pictures" },
    { id: "big", icon: "🌟", title: "Big pictures", say: "Big pictures" },
    { id: "giant", icon: "🗺️", title: "Giant pictures", say: "Giant pictures" },
    { id: "heroes", icon: "🕸️", title: "Web heroes", say: "Web heroes" },
    { id: "pups", icon: "🐶", title: "Rescue pups", say: "Rescue pups" },
    { id: "dinos", icon: "🦖", title: "Dinosaurs", say: "Dinosaurs" },
    { id: "monsters", icon: "👾", title: "Friendly monsters", say: "Friendly monsters" },
    { id: "friends", icon: "🧒", title: "Josh and friends", say: "Josh and his friends" },
  ];
  const BY_SHELF = {
    numbers: [sun(), fish(), iceCream(), rocket(), dino(), dumpTruck(), fireTruck(), castle(), pirateShip(), robot(), dragon(), monsterTruck()],
    dots: [ladybug(), caterpillar(), flowerPot()],
    zh: [panda(), lantern(), dragonBoat()],
    minus: [snowman(), hotAirBalloon(), sailboat()],
    mystery: [mysteryCat(), mysteryDuck(), mysteryCar(), mysteryRocket(), mysteryGiraffe(), mysteryTrex()],
    big: [train(), sea(), garden()],
    giant: [buildingSite(), busyCity(), spaceTrip(), coralReef(), dinoValley(), dragonCastle()],
    heroes: [spiderFriend(), webTeam(), webSwing()],
    pups: [pupTruck(), rescuePups(), pupLookout()],
    dinos: [dinoEggs(), threeHorns(), longNeck()],
    monsters: [monsterPals(), monsterTower(), monsterParty()],
    friends: [birthdayParty(), bestFriends(), playground()],
  };
  const PAGES = [];
  for (const sh of SHELVES) for (const p of BY_SHELF[sh.id]) { p.shelf = sh.id; PAGES.push(p); }
  PAGES.forEach((p, i) => { p.level = i + 1; });

  // What each page SOUNDS like when it comes alive (color-main.js plays these
  // through JoshAudio.play, so the mute silences them).
  const SOUNDS = {
    sun: "chime", fish: "bloop", icecream: "yum", rocket: "blastoff", dino: "roar", dumptruck: "rocks",
    firetruck: "siren", castle: "fanfare", pirate: "horn", robot: "beep", dragon: "roar", monster: "vroom",
    ladybug: "chime", caterpillar: "munch", flowerpot: "birds", panda: "munch", lantern: "chime", dragonboat: "drum",
    snowman: "chime", balloon: "whoosh", sailboat: "horn", mysterycat: "meow", mysteryduck: "quack", mysterycar: "honk",
    train: "choo", sea: "bloop", garden: "birds",
    site: "rocks", city: "honk", space: "blastoff", reef: "bloop", dcastle: "roar", dinovalley: "roar",
    webteam: "thwip", spiderfriend: "thwip", webswing: "thwip", rescuepups: "woof", puptruck: "siren", lookout: "woof",
    dinoeggs: "hatch", threehorns: "roar", longneck: "roar", monsterparty: "fanfare", monsterpals: "burp", monstertower: "giggle",
    bestfriends: "giggle", birthday: "fanfare", playground: "giggle",
  };
  PAGES.forEach((p) => { p.sound = p.sound || SOUNDS[p.id] || "chime"; });

  // His Chinese: a finished color is said in English, then in Chinese. Only the
  // names with a plain, everyday Chinese word (cream, tan, teal and mint have
  // none a four-year-old would hear, so they stay English).
  const COLOR_ZH = {
    red: "红色", orange: "橙色", yellow: "黄色", green: "绿色", blue: "蓝色", purple: "紫色",
    pink: "粉色", brown: "棕色", black: "黑色", white: "白色", gray: "灰色", silver: "银色",
    "sky blue": "天蓝色", "light blue": "浅蓝色", "dark blue": "深蓝色", "dark green": "深绿色", "light green": "浅绿色",
  };

  // Free paint: the crayon box that opens when a page is done.
  // Magic crayons come FIRST in the box (they are the surprise): rainbow
  // replaces a shape's color; glitter, stripes and dots go on top of it.
  const MAGIC = [
    { fx: "rainbow", label: "Rainbow crayon", say: "Rainbow!" },
    { fx: "glitter", label: "Glitter crayon", say: "Sparkly!" },
    { fx: "stripes", label: "Stripes crayon", say: "Stripes!" },
    { fx: "dots", label: "Polka dot crayon", say: "Polka dots!" },
  ];
  const CRAYONS = ["#f03e3e", "#ff922b", "#ffd43b", "#82c91e", "#37b24d", "#22b8cf", "#1c7ed6", "#7950f2", "#e64980", "#a9744f", "#343a40", "#f8f9fa"];

  const SAY = {
    open: (p) => "Let's color " + (p.mystery ? "the mystery picture" : p.say) + "!",
    how: (p) => (p.label === "dots" ? "Count the dots, then tap the pot with that number!"
      : p.label === "zh" ? "The numbers are in Chinese! Pick a color, then find its number!"
      : p.shelf === "minus" ? "Take away, then color it with what is left!"
      : "Pick a color, then tap its number!"),
    pick: (c) => "Number " + c.n + ". " + c.name + "!",
    colorDone: (c) => "All the " + c.name + " is done!",
    wrong: (n) => "That one is number " + n + "!",
    wrongDots: (n) => "That one has " + n + (n === 1 ? " dot!" : " dots!"),
    wrongSum: (a, b, n) => a + " plus " + b + " makes " + n + "!",
    wrongDiff: (a, b, n) => a + " take away " + b + " is " + n + "!",
    draw: "Draw anything you like! Pick a crayon.",
    undo: "Oops, undo!",
    clear: "A clean page!",
    done: (p) => "You colored " + p.say + "!",
    paint: "Now paint it any way you like!",
    again: "Let's color it again!",
    replay: "Watch it paint!",
    magic: "Magic crayons! Tap a shape to make it sparkle!",
  };

  const data = { PAGES, SHELVES, CRAYONS, MAGIC, COLOR_ZH, SAY };
  if (typeof module !== "undefined" && module.exports) module.exports = data;
  else global.ColorData = data;
})(typeof window !== "undefined" ? window : globalThis);
