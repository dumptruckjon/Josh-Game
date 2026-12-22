// 🧩 Puzzle World — its content (PLAN_PUZZLE.md). Ten jigsaws of ten different
// sizes, easy to medium: 6, 9, 12, 16, 20 pieces, then 24, 30, 35, 42, 48.
// Every picture is ours (modelled and rendered by tools/jig-art.py), 3:4
// portrait so it fills his phone: assets/puzzles/<id>.jpg, and a small copy
// <id>-s.jpg for the shelf and the box lid.
//   cols x rows  the cut
//   ghost        how clearly the finished picture shows through the empty
//                board (the help fades as the puzzles grow; never gone, so a
//                piece of plain sky still has a place to be compared with)
//   edges        deal the border pieces first (the way a grown-up starts one)
//   name         what the voice calls it · cheer: what it says when it is done
//   tune         the little tune the finished picture plays (Hz)
(function (global) {
  "use strict";
  const PUZZLES = [
    { id: "puppy", cols: 2, rows: 3, ghost: 0.42, edges: true, seed: 11, icon: "🐶", name: "the puppy", cheer: "Woof woof! You built the puppy!", tune: [392, 392, 523.25] },
    { id: "truck", cols: 3, rows: 3, ghost: 0.4, edges: true, seed: 22, icon: "🚚", name: "the dump truck", cheer: "Beep beep! You built the dump truck!", tune: [261.63, 329.63, 261.63, 392] },
    { id: "rocket", cols: 3, rows: 4, ghost: 0.4, edges: true, seed: 33, icon: "🚀", name: "the rocket", cheer: "Blast off! You built the rocket!", tune: [261.63, 392, 523.25, 783.99] },
    { id: "dino", cols: 4, rows: 4, ghost: 0.36, edges: true, seed: 44, icon: "🦕", name: "the dinosaurs", cheer: "Roar! You built the dinosaurs!", tune: [196, 246.94, 293.66, 392] },
    { id: "sea", cols: 4, rows: 5, ghost: 0.34, edges: true, seed: 55, icon: "🐢", name: "the sea", cheer: "Splash! You built the whole sea!", tune: [523.25, 659.25, 587.33, 783.99] },
    { id: "train", cols: 4, rows: 6, ghost: 0.3, edges: true, seed: 66, icon: "🚂", name: "the train", cheer: "Choo choo! You built the train!", tune: [440, 440, 523.25, 440] },
    { id: "balloons", cols: 5, rows: 6, ghost: 0.28, edges: false, seed: 77, icon: "🎈", name: "the hot air balloons", cheer: "Up, up and away! You built the balloons!", tune: [392, 493.88, 587.33, 783.99] },
    { id: "panda", cols: 5, rows: 7, ghost: 0.26, edges: false, seed: 88, icon: "🐼", name: "the pandas", cheer: "Happy New Year! You built the pandas!", tune: [523.25, 587.33, 783.99, 880] },
    { id: "castle", cols: 6, rows: 7, ghost: 0.24, edges: false, seed: 99, icon: "🏰", name: "the castle", cheer: "Hooray! You built a whole castle!", tune: [392, 523.25, 659.25, 783.99] },
    { id: "town", cols: 6, rows: 8, ghost: 0.22, edges: false, seed: 111, icon: "🚒", name: "the busy town", cheer: "Wow! Forty-eight pieces! You built the whole town!", tune: [523.25, 659.25, 783.99, 1046.5] },
  ];
  const SAY = {
    home: "Pick a puzzle!",
    open: (p, n) => "Let's build " + p.name + "! " + n + " pieces.",
    how: "Drag a piece to its spot. Or tap a piece, then tap where it goes.",
    back: (p) => "Let's finish " + p.name + "!",
    pick: "Pick a piece first!",
    look: "Look, it goes there!",
    half: "Half way there!",
    last: "One more piece!",
    pile: "Here are some more pieces!",
    lid: (p) => "This is " + p.name + ". Can you build it?",
    tryit: "Hmm, try another spot!",
  };
  const api = { PUZZLES, SAY };
  global.JigData = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
