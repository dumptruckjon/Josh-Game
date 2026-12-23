// POOPA — a game by JOSH. He is the author and the illustrator; this file holds
// what he said his game is (PLAN_POOPA.md):
//   page 1  Poopa is so tiny, he has three friends, and he spits out one more
//   page 2  he eats so much he gets a little bigger
//   page 3  he eats so much he gets HUGE, his eyes get bigger and his smile
//   page 4  he explodes
//   back    a tiny Poopa, even smaller than before; he grows again, SUPER...
//           oops! he explodes again, and he turns into a pyramid
// Only Poopa eats, so only Poopa grows. Only Poopa spits, and only poop. Only
// Poopa brushes his teeth. The friends only play, they never eat.
// "Poopa is a very simple game. As you play it gets harder."
(function (global) {
  "use strict";
  const W = 100, H = 140;          // the page's playing field, in its own units

  // The rim: the oval he drew on page 1 (his own line, traced), stood up tall
  // and rounded out a little, so there is room to run in.
  const OVAL = [[313, 605], [360, 625], [395, 652], [425, 685], [452, 722], [474, 765], [485, 800], [487, 835], [478, 868], [462, 892], [440, 902], [410, 907], [385, 908], [350, 902], [318, 887], [290, 866], [262, 843], [235, 830], [210, 812], [185, 785], [166, 752], [155, 715], [151, 680], [155, 648], [170, 620], [195, 600], [230, 588], [270, 590]]
    .map(([x, y]) => [3 + ((x - 151) / 336) * 94, 4 + ((y - 588) / 320) * 132])
    .map(([x, y]) => {
      const a = Math.atan2((y - 70) / 66, (x - 50) / 47), ex = 50 + Math.cos(a) * 46.5, ey = 70 + Math.sin(a) * 65.5;
      return [x * 0.36 + ex * 0.64, y * 0.36 + ey * 0.64];
    });

  // His Poopas, smallest page first. ar: how wide for how tall (the drawing's
  // own shape) · mouth: where it is on the drawing · face: which way he looks.
  const LOOKS = {
    poopa: { ar: 0.5125, mouth: [0.62, 0.46] },
    grow: { ar: 0.4526, mouth: [0.66, 0.44] },
    huge: { ar: 0.65, mouth: [0.48, 0.86] },
    b1: { ar: 0.675, mouth: [0.6, 0.7] },
    b2: { ar: 0.6818, mouth: [0.55, 0.78] },
    b3: { ar: 0.5917, mouth: [0.52, 0.76] },
    super: { ar: 0.6917, mouth: [0.42, 0.52] },
  };
  // The pages he plays. h: how tall Poopa is at the start and at the end.
  // looks: which drawing from which share of the page's eating.
  const PAGES = [
    { id: "1", num: "n1", h: [15, 27], looks: [["poopa", 0]] },
    { id: "2", num: "n2", h: [29, 56], looks: [["grow", 0]] },
    { id: "3", num: "n3", h: [62, 112], looks: [["huge", 0]], bang: true },
    { id: "back", num: null, h: [9, 116], looks: [["b1", 0], ["b2", 0.17], ["b3", 0.42], ["super", 0.72]], bang: true, last: true },
  ];

  // The junk (drawn to go with his drawings). act: what it can do in a harder
  // book. s: how tall, in page units.
  const JUNK = {
    crust: { s: 9, name: "pizza crust" },
    peel: { s: 11, name: "banana peel" },
    donut: { s: 10, name: "donut" },
    core: { s: 11, name: "apple core" },
    chips: { s: 12, name: "chip bag" },
    bones: { s: 8, name: "fish bones" },
    sock: { s: 12, name: "stinky sock", act: "hop" },
    can: { s: 11, name: "soda can", act: "roll" },
    wrapper: { s: 8.5, name: "candy wrapper", act: "float" },
  };

  // As you play it gets harder. Book by book:
  //   need    bites on each page        brush  bites before his teeth are yucky
  //   dash    seconds between a friend running in to play   run  how fast
  //   kick    friends kick the junk     lids   spits it takes to knock a lid off
  //   hop/roll/float  that junk gets away a little    dance  the trash cans move
  //   news    what is new, for the voice and the cover's picture
  const BOOKS = [
    { need: [7, 10, 11, 13], brush: 9, dash: 5.5, run: 30, kick: 0, lids: 1, hop: 0, roll: 0, float: 0, dance: 0, pic: "crust", news: "Poopa is a very simple game. As you play, it gets harder!" },
    { need: [7, 10, 12, 13], brush: 8, dash: 4.6, run: 33, kick: 0.6, lids: 1, hop: 0, roll: 0, float: 0, dance: 0, pic: "f3", news: "Now his friends kick the junk!" },
    { need: [8, 10, 12, 14], brush: 8, dash: 4.2, run: 35, kick: 0.6, lids: 1, hop: 2, roll: 0, float: 0, dance: 0, pic: "sock", news: "Now the stinky socks hop away!" },
    { need: [8, 11, 12, 14], brush: 7, dash: 3.8, run: 37, kick: 0.65, lids: 2, hop: 2, roll: 0, float: 0, dance: 0, pic: "bin", news: "Now the trash cans need two spits!" },
    { need: [8, 11, 13, 14], brush: 7, dash: 3.5, run: 39, kick: 0.65, lids: 2, hop: 2, roll: 17, float: 0, dance: 0, pic: "can", news: "Now the soda cans roll around!" },
    { need: [9, 12, 13, 15], brush: 6, dash: 3.2, run: 41, kick: 0.7, lids: 2, hop: 2, roll: 19, float: 12, dance: 0, pic: "wrapper", news: "Now the candy wrappers fly!" },
    { need: [9, 12, 13, 16], brush: 6, dash: 2.9, run: 44, kick: 0.7, lids: 2, hop: 3, roll: 21, float: 14, dance: 7, pic: "lid", news: "Now the trash cans run away!" },
    { need: [10, 12, 14, 16], brush: 6, dash: 2.5, run: 48, kick: 0.75, lids: 3, hop: 3, roll: 24, float: 16, dance: 10, pic: "boom", news: "This is the hardest book of all!" },
  ];

  const RULES = {
    speed: 64,            // Poopa's waddle, units a second
    reach: 4.2,           // how near is near enough to eat
    spitWait: 0.38,       // between two spits
    spitFly: 0.42,        // how long a spit is in the air, at least
    floor: 5,             // how much junk lies about at once
    wobble: 2.6,          // after the last bite, before the bang (poke him: sooner)
    poke: 0.5,
    bang: 3.0,            // the bang, before the page turns
    pyramid: 3.4,
    hint: 9,              // a quiet while: show him what to do
    rub: 34,              // how much rubbing cleans one tooth
    rubR: 15,             // how near the brush has to be
    tapRub: 0.34,         // a tap on a tooth cleans this much of it
  };
  // His giant smile, for brushing: the mouth is 100 wide and 142 tall.
  const TEETH = [
    { x: 20.5, y: 33, s: 1 }, { x: 40.5, y: 29.5, s: 1.04 }, { x: 60.5, y: 26.5, s: 1.04 }, { x: 79, y: 24.5, s: 0.92 },
    { x: 27, y: 112, s: 0.9 }, { x: 49, y: 122, s: 1 }, { x: 71, y: 113, s: 0.9 },
  ];

  const SAY = {
    home: "Poopa! A game by Josh!",
    credits: "Author is Josh. Illustrator is Josh.",
    p1: "This is Poopa. He is so tiny! Help him eat the junk!",
    drag: "Put your finger on the page, and Poopa comes!",
    spit1: "Spit out one more friend!",
    born: "Poop! One more friend!",
    p2: "He ate so much, he got a little bigger!",
    spit2: "Spit at the trash can!",
    p3: "He ate so much, he got so big! His eyes got bigger, and his smile!",
    yucky: "Yucky teeth! Time to brush!",
    brush: "Brush, brush, brush!",
    clean: "Sparkly clean!",
    last: "One more bite!",
    lastgo: "Oh no... he is so full!",
    boom: "Boom! He exploded!",
    back: "Now he is a tiny Poopa, even smaller than before!",
    again: "And he grows again!",
    super: "Super Poopa!",
    oops: "Oops!",
    pyramid: "And he turned into a pyramid!",
    eat: "Eat the junk!",
    done: (n) => (n === 1 ? "You made a pyramid!" : "You made " + n + " pyramids!"),
    book: (n) => "Book " + n + ". ",
  };

  const api = { W, H, OVAL, LOOKS, PAGES, JUNK, BOOKS, RULES, TEETH, SAY, MOUTH_H: 142 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (global) global.PoopaData = api;
})(typeof window !== "undefined" ? window : null);
