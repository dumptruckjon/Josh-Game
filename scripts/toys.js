// 🧸 The toys in Josh's games (PLAN_TOYS.md): real pictures, modelled and
// rendered by tools/toy-art.py. A toy is ONE see-through sheet of frames, so a
// truck really tips and an egg really cracks; a place is the scene a game
// stands in. This file is their one owner: it loads them, shows a frame, plays
// a few in a row, and puts today's drawing in their place if a picture never
// arrives. THE OLD DRAWING IS NEVER THE FIRST THING HE SEES: while a picture is
// on its way its place is empty (after half a second, a soft round shape that
// breathes), and the old one comes only if the picture is lost or very late.
//
// Dual export: a node test holds SHEETS to the files that ship.
(function (global) {
  "use strict";
  const DIR = "assets/toys/";
  // n frames of w x h, `cols` to a row — as tools/toy-art.py lays them out.
  const SHEETS = {
    truck: { w: 800, h: 500, n: 15, cols: 4 },
    rocks: { w: 220, h: 220, n: 5, cols: 5 },
    "pup-gold": { w: 560, h: 600, n: 6, cols: 3 },
    "pup-spot": { w: 560, h: 600, n: 6, cols: 3 },
    "pup-grey": { w: 560, h: 600, n: 6, cols: 3 },
    egg: { w: 680, h: 640, n: 12, cols: 4 },
    "car-red": { w: 720, h: 500, n: 5, cols: 3 },
    "car-blue": { w: 720, h: 500, n: 5, cols: 3 },
    cake: { w: 640, h: 600, n: 7, cols: 4 },
    finds: { w: 560, h: 480, n: 5, cols: 3 },
    sand: { w: 240, h: 240, n: 9, cols: 3 },
    balloon: { w: 420, h: 560, n: 9, cols: 5 },
    pump: { w: 420, h: 420, n: 2, cols: 2 },
    "silly-face": { w: 560, h: 560, n: 6, cols: 3 },
    "silly-hat": { w: 560, h: 560, n: 5, cols: 3 },
    "silly-specs": { w: 560, h: 560, n: 3, cols: 3 },
    eaters: { w: 480, h: 500, n: 15, cols: 5 },
    flower: { w: 480, h: 640, n: 7, cols: 4 },
    tramp: { w: 560, h: 260, n: 3, cols: 3 },
    towers: { w: 300, h: 420, n: 5, cols: 5 },
    wagon: { w: 180, h: 200, n: 10, cols: 5 },
    shop: { w: 660, h: 640, n: 1, cols: 1 },
    hello: { w: 400, h: 420, n: 28, cols: 7 }, // content.js ANIMALS, two each: looking at him, and waving
    solids: { w: 300, h: 300, n: 4, cols: 4 },
    butterfly: { w: 520, h: 370, n: 5, cols: 3 },
    spider: { w: 190, h: 170, n: 2, cols: 2 },
    // Fort Josh (tools/fort-art.py; scripts/td-art.js knows which is which)
    "td-foes": { w: 160, h: 160, n: 94, cols: 12 },
    "td-boss": { w: 260, h: 260, n: 40, cols: 8 },
    "td-towers": { w: 168, h: 168, n: 88, cols: 12 },
    "td-crew": { w: 110, h: 110, n: 15, cols: 15 },
    "td-road": { w: 76, h: 76, n: 55, cols: 10 },
    "td-room": { w: 150, h: 150, n: 30, cols: 10 },
    "td-marks": { w: 150, h: 150, n: 16, cols: 8 },
  };
  // …and its ten floors: seven squares by seven, and each joins itself on every side.
  for (const w of ["bedroom", "backyard", "toystore", "attic", "garage", "moving", "newhouse", "sortline", "toyworks", "party"]) SHEETS["td-floor-" + w] = { w: 434, h: 434, n: 1, cols: 1 };
  // The things he taps on (tools/thing-art.py): each sheet's pictures, in its order, by
  // the emoji a game writes. `things` below puts the picture where the emoji is.
  const THINGS = {
    "th-animals": "🐶🐱🐰🐻🦁🐸🐷🐵🐘🦊🐧🦄🐢🐝🐼🐭🐮🐴🐔🐤🐑🦆🐟🐠🐳🐋🐙🐌🦋🐛🐞🐍🦉🦇🐦🦖🦕🦘🦙🦒🐪🐅🐆🐨🐊🦎🐿🐡",
    "th-food": "🍎🍌🍓🍇🍊🍉🍐🍒🥝🥕🧀🍪🍕🍔🌭🍟🍩🍦🍯🥛🥤🍰🧁🍫🥚🍅🥦🍄🌶🍞🥬🌮🍋☕🍵🧈🍲🥩🍳🍭🦴",
    "th-go": "🚗🚙🚕🚌🚒🚜🚲🚂🚀✈🚁⛵🚤🚢🛶🚚🚓🏎🛷🛴⛴🚐🛸⚓",
    "th-sky": "⭐🌟🌙☀☁🌈❄💧🔥🌊🌳🌲🌴🌵🌻🌷🌸🌼🌹🍃🍂🍁🌿🌱🪨🌋🏔⛄⚡🌍🌧💨🌰🪵🐚🕸🏖🏜🏝🐣🗻🏙🌅🪐🏠🌑🌕🌞",
    "th-things": "🎈⚽🏀🧸🎩🧢🧦👟🧤🧣👕👖🧥☂🔑📦📕📗📖🖍🖌🪑🛏🚪🪟🧱🥄🍴🥁🎸🔔🎁🤖👑🕶👓🪁🎲🧲🔧🔨🕯🥫🧊🪀🎀🧽🧼",
    "th-marks": "🔴🔵🟢🟡🟠🟦🟩🟪🟫⬛🔺🔻❤💙💛💗💖💘⬆⬇➡⬅↔↩❓🚫🛑🏁🚩🚦🚧✨💥🤏🎉👍👎👉👈✋🐾🎵💤🔆🌀🔟💦🌬",
    "th-wild": "🦥🦔🦬🦌🐻‍❄🦈🕷🦝🐓🐕🐈🐄🐹🐜🦓🦛🦅🦦🦫🐫🐉🦐🪰🦭🐬🦏🦜🦣🫐🍀🥟🧇",
    "th-more": "🪙🕐🔩⚙📎🧷🔋📐🖊⌚🌡🧯🩺📚🎨🧶💎🥾🩲🌂🕳🪥🧩🍽🧻✏🧺🎭🎽🥢🧧🏮🀄🎃🎄🎋🌤⛅🌌🏕🥥🏰🏛🗽🗼🌉🎠🎪🏫🪆🔤🦷👣💭♻💡",
    "th-people": "😀😊😢😠😲🥶😴🤕🤔🤗🙈👁👂👃👄👅🦵👀🧒👦🧑👩👨🧓👶🏃🚶🧍🏊🏄🛌👸🤠💂💃🦸👩‍🚒👨‍🍳🧑‍⚕🧑‍🌾🧑‍🎨🧑‍🏫🤲🤝🙅👋🩹👆",
    "th-signs": "🔒📄🥅🎂🐐🦀🐖🥨🌽🥪🔢🛍🕓😋⚖📏📊🔼🃏🔀🕵🔁🔲🖼🪞🛤🧐🔍🛣🔗🔊🔚🅰🧠✌🌗🗺🔷🛁💞🙋🌦🧑‍💼😌〰🏗📅🎶🎹💌🗣😆🎆😜🧮⭕🎯👯✅📜🈳📝💰💴➖➕💮☄🌾⛏🎣😮❔↖↗↘↙👏🏆❌0⃣1⃣2⃣3⃣4⃣5⃣6⃣7⃣8⃣9⃣",
    "th-zoo": "🐀🐏🦍🐺🦢🪱🕊🐂🐇🦨🦚🪲🦗🦟🦩🦃🦞🦑🦡🦪🥧🍖🥜🍚🧂🍑🍬🧃🥗🍈🥭🫒🧅🥔🧄🍜🍿🥞🥒🍍🥑🥯🍝🍣🌯🥓🍮",
    "th-home": "🪣🪴🪜🛋🚰🥣🔪🧹📱🛒🗑🧭✂📌✉📫🪝🪚🪓🚿🚽📻📺💻🧵⛓🪢🔦🛢🕹🎮📷🎺🎻🎤🔭🎒👔💍🦺👗🩳🩴👜🏅🥇🥈🥉",
    "th-folk": "🤸🚴👩‍🍳🧗👧👨‍🚒👨‍👩‍👧👩‍⚕👩‍🌾👵👴👩‍🏫🤴🧙🧝🧚🧜👮👨‍✈👨‍🎨👩‍🎤👨‍🚀👷🥷🧔🏋⛷⛸🤹🤷🧍‍♂🏇👫👻👽🤡👤👥💪👌🙏🙌👇👐💬📢🦶🫁",
    "th-about": "😂🥵☹🤫🤣🥱😨🤪🤒😎😉😘😭🥺🤤🤭🥰😺😸😿🙀🏞⛈🚇🚋🚑🛖⛺🛹🏍🪂🚨🦽🎳🎾🎫💵⛰🌫🛬📯🌨💺💐🌃🏡🏘🌆",
    "th-extra": "🌄🌺☔⏰📍🔓❗‼🆗🔙🌓⏳📆🍱🎓🕗📒💯🚸🎊🪶🟥⬜🟧🟨⚪⚫🚃🎡🗝🛻🚛🪛⛑🧰🏢📮🛵🏪⚾🏸🏓🏐🏈🥏🛼🏏🏒",
    "th-out": "⛳🏟🪅🧴⛱🛥🗿🥌🎿🚡🚠🛫🧳🛺🛩🚟🛰📡🏧🏬⛲🪔🏺🧪⚱💠🔮🛡🏭🪄🛕🎐🌥🌩🏴🏚🎢🏯🗄⛽🧿🛳🏨🗞🥽🛎⛩",
    "th-bits": "🫑💝🥐🥖🍡🍨🟣🎼🪘🎧🎙🎷🪕🫖🥘🍆🔱🩱🍹🍢🎱🔬🚆🚏🚉🍧🕰👢📰🎏👒⚗💾🔌🖨🖥🦿🦾🏥🚔🆘🧨🫓🥮🔖🗂🥋⏮▶📋🚅👾📘",
    "th-fort": "⚔💀🔇📣🪖🟤🎇🗜🌪👊⏩🏷🪃💣⏱😡💔♾🎖⏸📥⚠🙂🔕",
  };
  const each = (s) => s.match(/[0-9]\u20E3|.(?:\u200D.)*/gu) || []; // a polar bear is three characters, a number block two: one picture
  for (const id in THINGS) SHEETS[id] = { w: 280, h: 280, n: each(THINGS[id]).length, cols: 8 };
  // …and every one of them again, small, on ONE sheet: the row of signs over a question
  // may name any thing at all, and must not bring ten big sheets with it. Only the ten his
  // games write from: the five after them are for the word cards, which show them big, all
  // but the covers of his little books and what the letter teams on the menu wear: those
  // screens show dozens at once, and small.
  const SMALL = Object.keys(THINGS).slice(0, 10);
  const COVERS = "🦗🐺🍚🐇🐏🍖🦶🤴👵👧⛈⛰🏞🙀🥣🔦✉⏰🌺☔💍📱🦑⏮👇🥜🫖🪣⬜🥗🥞🍨🚉🎡🏭🏡🏟🎢⚫⚪▶📋🚅👾📘🔬";
  SHEETS["th-small"] = { w: 84, h: 84, n: SMALL.reduce((n, id) => n + SHEETS[id].n, 0) + each(COVERS).length, cols: 24 };
  // New Worlds (tools/town-art.py): the machines, the kitchen, the street, the garden, the trains.
  Object.assign(SHEETS, {
    digger: { w: 680, h: 540, n: 5, cols: 3 },
    hole: { w: 680, h: 480, n: 5, cols: 3 },
    roadwork: { w: 620, h: 520, n: 2, cols: 2 },
    roadbit: { w: 440, h: 330, n: 3, cols: 3 },
    blocks: { w: 300, h: 220, n: 5, cols: 5 },
    crane: { w: 560, h: 760, n: 1, cols: 1 },
    mixer: { w: 640, h: 540, n: 4, cols: 4 },
    mixstuff: { w: 360, h: 360, n: 2, cols: 2 },
    path: { w: 820, h: 330, n: 6, cols: 3 },
    foods: { w: 260, h: 260, n: 28, cols: 7 },
    vessel: { w: 700, h: 520, n: 10, cols: 4 },
    dish: { w: 440, h: 380, n: 6, cols: 3 },
    houses: { w: 440, h: 400, n: 12, cols: 4 },
    mailvan: { w: 640, h: 460, n: 1, cols: 1 },
    parcel: { w: 280, h: 260, n: 2, cols: 2 },
    bed: { w: 400, h: 460, n: 11, cols: 4 },
    gtools: { w: 280, h: 280, n: 4, cols: 4 },
    carrot: { w: 300, h: 320, n: 3, cols: 3 },
    appletree: { w: 800, h: 760, n: 1, cols: 1 },
    apple: { w: 240, h: 240, n: 2, cols: 2 },
    gbasket: { w: 420, h: 300, n: 1, cols: 1 },
    flutter: { w: 280, h: 260, n: 6, cols: 6 },
    track: { w: 260, h: 260, n: 5, cols: 5 },
    trains: { w: 360, h: 320, n: 3, cols: 3 },
    stops: { w: 220, h: 220, n: 16, cols: 4 }, // where the trains go, who waits, and the coal (town-train.js STOP_ART)
    band: { w: 400, h: 420, n: 7, cols: 7 },
    run: { w: 320, h: 320, n: 6, cols: 6 },
    "shp-house": { w: 640, h: 640, n: 4, cols: 4 },
    "shp-car": { w: 640, h: 640, n: 5, cols: 4 },
    "shp-rocket": { w: 640, h: 640, n: 6, cols: 4 },
    "shp-robot": { w: 640, h: 640, n: 7, cols: 4 },
    "shp-tray": { w: 240, h: 240, n: 50, cols: 10 },
  });
  // The covers (tools/cover-art.py): the front door, New Worlds' doors, Game Night's boxes, his home's tiles.
  Object.assign(SHEETS, {
    gobways: { w: 300, h: 300, n: 16, cols: 4 },
    gobble: { w: 240, h: 240, n: 71, cols: 10 },
    front: { w: 420, h: 420, n: 9, cols: 3 },
    hub: { w: 360, h: 360, n: 8, cols: 4 },
    games: { w: 300, h: 300, n: 44, cols: 8 },
    home: { w: 360, h: 360, n: 11, cols: 4 },
  });
  // More of them, small, for the games that show a crowd (tools/buddy-art.py),
  // the countdown's rocket and the pictures with a part gone (tools/toy-art.py).
  Object.assign(SHEETS, {
    heroes: { w: 260, h: 260, n: 4, cols: 4 },
    pack: { w: 240, h: 240, n: 6, cols: 6 },
    numpals: { w: 440, h: 320, n: 10, cols: 5 },
    liftoff: { w: 360, h: 520, n: 3, cols: 3 },
    fixit: { w: 480, h: 480, n: 16, cols: 4 },
    simon: { w: 480, h: 800, n: 6, cols: 3 },
    cup: { w: 420, h: 460, n: 2, cols: 2 }, // Josh's (a star) and his grandma's (a flower): stickers.js
    cardback: { w: 420, h: 340, n: 3, cols: 3 }, // worn by CSS (.memory-card), so a card never waits for it
    door: { w: 320, h: 320, n: 12, cols: 4 },
    bubble: { w: 260, h: 260, n: 2, cols: 2 },
    worrybox: { w: 520, h: 440, n: 6, cols: 3 },
    worries: { w: 300, h: 240, n: 4, cols: 4 },
    cottage: { w: 600, h: 560, n: 7, cols: 4 },
    pizza: { w: 560, h: 560, n: 7, cols: 4 },
    plates: { w: 320, h: 240, n: 4, cols: 4 },
    bridge: { w: 680, h: 240, n: 7, cols: 3 },
    scale: { w: 560, h: 400, n: 4, cols: 2 },
    loco: { w: 340, h: 300, n: 2, cols: 2 },
    tank: { w: 640, h: 480, n: 1, cols: 1 },
    curtain: { w: 560, h: 480, n: 5, cols: 3 },
    glass: { w: 240, h: 330, n: 3, cols: 3 },
    piggy: { w: 520, h: 440, n: 3, cols: 3 },
    coins: { w: 220, h: 220, n: 2, cols: 2 }, // worn by CSS (.cent), the number on it is the page's
    puff: { w: 480, h: 340, n: 2, cols: 2 },
    paints: { w: 240, h: 250, n: 8, cols: 4 },
    mixbowl: { w: 480, h: 300, n: 9, cols: 3 },
    chest: { w: 480, h: 380, n: 7, cols: 4 },
    blooms: { w: 240, h: 290, n: 6, cols: 6 },
    roads: { w: 360, h: 440, n: 6, cols: 3 },
    lane: { w: 760, h: 240, n: 1, cols: 1 },
    prints: { w: 720, h: 298, n: 6, cols: 2 }, // Whose Tracks?: one for each of TRACKS
    giraffe: { w: 512, h: 832, n: 2, cols: 2 }, // the ruler of Build a Number and Team Number Tower: watching, and glad it is done
    homeway: { w: 760, h: 236, n: 18, cols: 2 }, // Which Path Leads Home?: every road of PATH_TRIOS, open and then with a river across it
    homecar: { w: 260, h: 190, n: 1, cols: 1 },
    seasons: { w: 360, h: 320, n: 4, cols: 2 },
    spots: { w: 300, h: 270, n: 20, cols: 5 },
    setting: { w: 240, h: 240, n: 10, cols: 5 },
    table: { w: 740, h: 560, n: 1, cols: 1 },
    web: { w: 260, h: 260, n: 2, cols: 2 },
    clock: { w: 520, h: 600, n: 1, cols: 1 },
    robot: { w: 320, h: 380, n: 3, cols: 3 },
    croc: { w: 460, h: 340, n: 3, cols: 3 },
    drum: { w: 240, h: 240, n: 6, cols: 6 },
    pond: { w: 740, h: 440, n: 1, cols: 1 },
    // Grandma's games: her tiles, the three she strikes, the lanterns, opera masks, lotus, pond, guzheng and tea table
    mahjong: { w: 192, h: 252, n: 29, cols: 10 },
    hlbeat: { w: 300, h: 290, n: 6, cols: 6 },
    lanterns: { w: 200, h: 230, n: 5, cols: 5 },
    masks: { w: 240, h: 290, n: 6, cols: 6 },
    lotus: { w: 400, h: 320, n: 5, cols: 5 },
    koipond: { w: 740, h: 470, n: 1, cols: 1 },
    pondlife: { w: 170, h: 150, n: 4, cols: 4 },
    guzheng: { w: 740, h: 170, n: 5, cols: 1 },
    moons: { w: 280, h: 280, n: 5, cols: 5 }, // 月亮圆缺: HL.MOON, one moon filling with light (tools/moon-art.py)
    zodiac: { w: 230, h: 230, n: 12, cols: 6 },     // the next five are each in the order of a list in hl-content.js
    dishes: { w: 260, h: 210, n: 16, cols: 8 },
    hlsteps: { w: 260, h: 200, n: 12, cols: 6 },
    hlthings: { w: 210, h: 210, n: 10, cols: 5 },
    festivals: { w: 240, h: 200, n: 6, cols: 6 },
    hlstall: { w: 210, h: 200, n: 6, cols: 6 },
    teaset: { w: 600, h: 380, n: 5, cols: 3 },
    actors: { w: 230, h: 220, n: 7, cols: 7 },
    lily: { w: 200, h: 150, n: 2, cols: 2 },
    seesaw: { w: 680, h: 250, n: 3, cols: 1 },
    bells: { w: 240, h: 220, n: 12, cols: 6 },
    bugs: { w: 240, h: 220, n: 6, cols: 6 },
    baddies: { w: 240, h: 220, n: 12, cols: 6 },
    landform: { w: 560, h: 500, n: 4, cols: 2 },
    die: { w: 260, h: 260, n: 3, cols: 3 },
    homes: { w: 280, h: 250, n: 8, cols: 4 },
    bush: { w: 240, h: 220, n: 1, cols: 1 },
    cube: { w: 200, h: 150, n: 10, cols: 5 },
    talls: { w: 300, h: 400, n: 4, cols: 4 },
    kart: { w: 260, h: 180, n: 2, cols: 2 },
    house: { w: 200, h: 190, n: 1, cols: 1 },
    crayon: { w: 300, h: 300, n: 6, cols: 6 },
    fuscroll: { w: 740, h: 900, n: 1, cols: 1 },
    maobi: { w: 300, h: 300, n: 1, cols: 1 },
    dotpics: { w: 444, h: 624, n: 11, cols: 4 },
    crates: { w: 340, h: 300, n: 12, cols: 6 },
    hunt: { w: 240, h: 300, n: 8, cols: 4 },
    dens: { w: 440, h: 400, n: 8, cols: 4 },
    stories: { w: 560, h: 400, n: 14, cols: 4 },
    grow: { w: 300, h: 300, n: 7, cols: 4 },
    lamp: { w: 200, h: 200, n: 8, cols: 8 },
    units: { w: 72, h: 440, n: 11, cols: 11 },
    chips: { w: 150, h: 150, n: 3, cols: 3 },
    crawl: { w: 150, h: 170, n: 4, cols: 4 },
    skybits: { w: 220, h: 220, n: 7, cols: 7 },
    isocube: { w: 240, h: 268, n: 2, cols: 2 },
    families: { w: 320, h: 300, n: 4, cols: 4 },
    // Game Night (part 11): the first three are worn by CSS
    gntiles: { w: 240, h: 240, n: 6, cols: 6 },
    gnbowl: { w: 360, h: 200, n: 2, cols: 2 },
    gnlog: { w: 740, h: 160, n: 1, cols: 1 },
    gnjar: { w: 460, h: 500, n: 1, cols: 1 },
    gncookie: { w: 200, h: 200, n: 2, cols: 2 },
    gnsnow: { w: 346, h: 520, n: 7, cols: 7 },
    gnmaze: { w: 200, h: 200, n: 4, cols: 4 },
    gndie: { w: 260, h: 260, n: 1, cols: 1 },
    orchard: { w: 760, h: 760, n: 1, cols: 1 },
  });
  // His little books: the people and what a page is set with (tools/cast-art.py), and the whole animals (tools/seek-people.py). scripts/story-scenes.js.
  SHEETS.cast = { w: 360, h: 440, n: 45, cols: 8 };
  SHEETS.props = { w: 480, h: 400, n: 26, cols: 5 };
  SHEETS.beasts = { w: 400, h: 400, n: 25, cols: 5 };
  // Gobble Hole's ground: one square of each floor, that joins itself on every side (tools/hole-ground.py).
  const FLOORS = ("wood grass dirt town party space farm pitch sand jungle snow tarmac tiles cave stone metal ring cloud candy stage bath kitchen brick lawn rubber "
    + "seabed pool dock carpet desert dig mine forest temple pinball moon felt grid biscuit roof silk lab autumn patch oldwood street bamboo greybrick ricepaper wallbrick").split(" ");
  for (const f of FLOORS) SHEETS["gg-" + f] = { w: 768, h: 768, n: 1, cols: 1 };
  // …and what lies on it and stands round it: eight grey materials the game colours (hole-render.js STUFF).
  SHEETS["gg-stuff"] = { w: 384, h: 384, n: 8, cols: 4 };
  // Josh's buddies (tools/buddy-art.py), a sheet each, so only the one he picked
  // is fetched: 0 says hello, 1 cheers.
  // His friends have a third: their portrait.
  for (const b of ["bud-raegar", "bud-river", "bud-viraj", "bud-asher", "bud-josh"]) SHEETS[b] = { w: 540, h: 540, n: 4, cols: 4 };
  for (const b of ["bud-red", "bud-pink", "bud-blue", "bud-gold", "bud-spots", "bud-rose",
    "bud-num3", "bud-num5", "bud-num7", "bud-star", "bud-panda"]) SHEETS[b] = { w: 540, h: 540, n: 3, cols: 3 };
  SHEETS.family = { w: 540, h: 540, n: 3, cols: 3 }; // Mom, Dad and Grandma, a portrait each (art.js `family`)
  // Every game's own picture on its shelf, one sheet a shelf, in this order (tools/tile-sheets.py
  // puts them together out of the pictures the games already use). `tl-numbers` … `tl-huali-home`.
  const TILES = {
    numbers: ("count-feed number-builder skip-hop take-away which-more coin-shop add-up number-match clock place-value ten-frame set-clock make-ten big-add "
      + "piggy-bank number-muncher fair-share quick-peek line-hop nickel-trade double-up long-short count-down seesaw side-count coin-mix ordinal-line "
      + "about-five fruit-graph full-glass partner-up number-maker duck-add how-tall").split(" "),
    letters: ("first-sound rhyme build-word sight-word digraph letter-match missing-letter digraph-finish letter-maker rhyme-train name-spell read-zap read-do "
      + "listen-answer alpha-train end-sound vowel-pick word-family letter-pairs sentence-build silly-match abc-dots build-word-4 little-letters word-pairs "
      + "rhyme-pairs name-hunt drum-parts robot-talk word-glue blend-sort").split(" "),
    thinking: ("odd-one-out what-next shadow-match order-size memory order-num spot-diff who-is-it birds-eye story-order picture-squares piece-fit who-hid copy-beat "
      + "opposites pattern-fix little-matrix left-right block-count turn-match copy-grid mirror-half peek-copy fits-inside which-path curtain-peek "
      + "whats-missing drive-home goes-with color-number").split(" "),
    find: ("find-hero find-crowd find-count dot-dot rescue web-reveal big-red-one find-twins i-spy letter-hunt number-hunt star-search whose-tracks more-in-scene "
      + "clue-hunt match-all category-count smallest-hunt sandwich-shop treasure-map fix-toys shape-spy hide-seek dino-dig home-hunt").split(" "),
    science: ("science-sort color-sort law-sort day-night hot-cold magnet-magic blue-planet plant-animal night-friends fast-slow solid-match landform-maker "
      + "plane-shape continent-home continent-match color-mix sink-float mama-baby animal-sounds who-eats body-parts five-senses weather-clues who-lives-here "
      + "helper-tools plant-care life-cycle animal-coats food-from").split(" "),
    play: ("animals bubbles peekaboo balloon music-pad grow thwip-web thwip-villains dress-me seasons fireworks silly-face web-swing birthday-cake hatch-egg "
      + "paint-splat car-wash dump-truck puppy-love buddy-bounce").split(" "),
    friends: ("breathe certificate trace-path team-hop team-build team-count team-rocket team-sound-hunt memory-together team-treasure team-bridge friend-race "
      + "feelings kind-helpers day-train team-story garden team-house world-hello team-pizza grandma-helper month-train set-table dress-order team-puzzle "
      + "team-song team-balance team-copy worry-box thank-you tidy-up story-dice tic-tac-toe").split(" "),
    world: ("wa-wonders china-trip wa-animals wa-map world-fly animal-safari ocean-map europe-map south-america-map asia-map africa-map north-america-map india-map "
      + "australia-map usa-map china-map flag-friends where-world").split(" "),
    huali: ("hl-tile-pair hl-tile-memory hl-tile-run hl-tile-odd hl-tile-count hl-tile-peek hl-poem hl-idiom hl-anton hl-mw hl-fu-hunt hl-char-odd hl-memory "
      + "hl-changed hl-menu hl-seq-order hl-market hl-change hl-sudoku hl-compare hl-who-hid hl-echo hl-bigadd hl-missing hl-zodiac-order hl-festival "
      + "hl-regional hl-season hl-mask-pair hl-riddle hl-lantern hl-koi hl-panda hl-hunt-two hl-diff hl-breathe hl-guzheng hl-moon hl-fu-trace hl-tea").split(" "),
    "huali-home": ("hl-any hl-book hlc-tiles hlc-words hlc-memory hlc-math hlc-culture hlc-eyes hlc-calm").split(" "),
    bar: ("bar-home bar-again bar-on bar-off bar-out bar-cards").split(" "),
    "hole-town": ("g-toyroom g-picnic g-farm g-build g-town g-sports g-bath g-kitchen g-firestation g-garden g-playground g-racetrack").split(" "),
    "hole-shore": ("g-party g-beach g-volcano g-snow g-airport g-market g-sea g-waterpark g-harbour g-mountain g-hotel g-islands").split(" "),
    "hole-wild": ("g-maze g-cave g-castle g-factory g-jungle g-pirate g-desert g-camp g-dino g-mine g-forest g-temple").split(" "),
    "hole-crazy": ("g-space g-circus g-cloud g-themepark g-candy g-music g-pinball g-moon g-trainland g-numbers g-chocolate g-beanstalk").split(" "),
    "hole-hero": ("g-webcity g-web g-lab g-treats g-pumpkins g-haunted g-hospital g-police g-lifeguard g-rescue g-towyard g-boats").split(" "),
    "hole-lantern": ("g-newyear g-dumplings g-courtyard g-pandas g-teahills g-watertown g-moongarden g-monkeys g-desk g-icecity g-kungfu g-greatwall").split(" "),
    seek: ("s-park s-beach s-farm s-town s-zoo s-space s-sea s-snow s-party s-dino s-market s-toys s-camp s-castle s-bugs s-airport s-building s-trains").split(" "),
    cards: ("w-first w-families w-teams w-sight w-hear w-pile w-stories w-sent w-hanzi w-today w-todaywrite w-hzstories w-hzsent w-hzhear w-write w-match w-new "
      + "w-hzpile w-all j-units j-teams c-animals c-food c-colors c-numbers c-body c-home c-nature c-vehicles c-verbs c-describe c-people c-clothes c-play "
      + "c-magic").split(" "),
    lands: ("gl-town gl-shore gl-wild gl-crazy gl-hero gl-lantern").split(" "),
  };
  const BIG = { lands: 360, seek: 260, cards: 240 }; // a bigger door wants a bigger picture
  for (const k in TILES) SHEETS["tl-" + k] = { w: BIG[k] || 200, h: BIG[k] || 200, n: TILES[k].length, cols: 6 };
  // Seek & Find's (tools/seek-sheets.py): a sheet of things for each of its pictures, the
  // people, and the album. scripts/seek-pics.js says how big each is and where things are on it.
  let sk = global.SeekPics;
  try { if (!sk && typeof module !== "undefined" && module.exports) sk = require("./seek-pics.js"); } catch (e) { /* being made */ }
  for (const id in (sk || {}).SHAPE) { const [w, cols, rows] = sk.SHAPE[id]; SHEETS["sk-" + id] = { w, h: w, n: cols * rows, cols }; }
  // …and the ground each of them stands on, one long picture (tools/seek-ground.py), as tall as
  // its place is: a place's units, one and a half dots each.
  const GROUNDS = { town: 2500, zoo: 2400, sea: 2400, dino: 2400, camp: 2400, castle: 2400, airport: 2400, trains: 2400,
    park: 2300, beach: 2300, farm: 2300, space: 2300, snow: 2300, party: 2300, market: 2300, toys: 2300, bugs: 2300, building: 2300 };
  for (const id in GROUNDS) SHEETS["sg-" + id] = { w: 810, h: GROUNDS[id] * 1.5, n: 1, cols: 1 };
  if (sk && sk.SIZE) SHEETS["sk-set"] = { w: sk.SIZE[0], h: sk.SIZE[1], n: 1, cols: 1 };
  // The square places of his little books (tools/cast-art.py; scripts/story-scenes.js PLACES).
  const SPREADS = ["st-snow", "st-bath", "st-farm", "st-autumn", "st-river", "st-hill", "st-under", "st-space", "st-rail", "st-day"];
  const PLACES = ["site", "garden", "glade", "wash", "party", "city", "kitchen", "street", "yard", "plot", "show", "playroom", "night",
    "count", "read", "puzzle", "woods", "lab", "fair", "sea", "lounge", "teahouse", "gametable", "bedroom", "fort"];
  // A game with no scene of its own stands in its shelf's room (framework.js).
  const ROOMS = { numbers: "count", letters: "read", thinking: "puzzle", find: "woods", science: "lab", play: "fair", world: "sea", friends: "lounge", hl: "teahouse" };
  // A picture's address carries a stamp of what is IN it (`?h=`, scripts/pics.js). So a
  // sheet drawn again is never an old one read with new numbers, and one that has not
  // changed is not fetched again when the app is updated: sw.js shows the phone's own
  // copy (see "pictures" there). One with no stamp carries the build, as every script does.
  const BUILD = (() => {
    try { return (/[?&]v=([^&]+)/.exec(global.document.currentScript.src) || [])[1] || ""; } catch (e) { return ""; }
  })();
  const dated = (url) => {
    const h = (global.JoshPics || {})[url];
    return h ? url + "?h=" + h : BUILD ? url + "?v=" + BUILD : url;
  };
  const srcOf = (id) => dated(DIR + id + (SHEETS[id] ? ".webp" : ".jpg"));

  // The colors a train can ask for, in the order of the sheet (tools/toy-art.py t_wagon),
  // and what each board looks like once it is lit: every one comes out so much lighter
  // that dark words read on all of them (white ones on the red board were 3.1:1).
  const WAGONS = ["#e23636", "#ff9f43", "#ffd24d", "#7be08a", "#5ec8ff", "#7a5cd6", "#ec4e9c", "#ff7043", "#a1887f"];
  const BOARDS = ["#ff5958", "#ffba62", "#ffed5f", "#87ee94", "#6cdaff", "#9477f3", "#ff6ab6", "#ff8b62", "#bca299", "#ffffff"]; // the last is the empty one
  const WAGON_INK = "#1e1636";

  // The front door's (tools/cover-art.py `front`, in this order); only POOPA keeps its own: Josh drew it.
  const DOORS = ["josh", "hl", "td", "hole", "board", "seek", "color", "jig", "town"];

  const api = { SHEETS, THINGS, COVERS, PLACES, SPREADS, FLOORS, ROOMS, TILES, DOORS, srcOf, dated, WAGONS, BOARDS, WAGON_INK };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  const doc = global.document;

  // How long an empty box is fair before the old drawing stands in (a lost picture's comes
  // at once). It was 0.7s, and the menus did not wait at all: every shelf opened on
  // its old emojis and turned into pictures a moment later. The picture still takes over
  // whenever it does arrive. Read off JoshToys each time, so a test can be less patient.
  api.PATIENCE_MS = 5000;
  // A picture that did not come is asked for again, twice, before the old one stands in:
  // one dropped request must not cost him the picture. Offline there is nobody to ask.
  const AGAIN = [400, 1200];
  // EVERY SHEET IS HELD ONCE. Safari gives each element that names a picture by its web
  // address a copy of its own: another request, and the whole sheet unpacked again (15MB),
  // kept after the game is left. A hundred games took his page from 0.7GB to 3.4GB, and at
  // 8GB Safari's engine is killed. So a sheet is fetched once, and everything on the page
  // wears it by one address of our own (a blob:). Nothing else may name a sheet's address.
  const LOADED = {}; // id -> { ok: true|false|null, waiting: [fn], img, url }

  function load(id, then) {
    let q = LOADED[id];
    if (q && q.ok !== null) { then(q.ok); return; }
    if (q) { q.waiting.push(then); return; }
    q = LOADED[id] = { ok: null, waiting: [then] };
    const img = new Image();
    let tries = 0;
    const lost = () => {
      if (tries >= AGAIN.length || (global.navigator && global.navigator.onLine === false)) { done(false); return; }
      global.setTimeout(get, AGAIN[tries]); tries += 1;
    };
    const done = (ok) => {
      if (q.ok !== null) return;
      q.ok = ok; q.img = ok ? img : null;
      const w = q.waiting; q.waiting = [];
      if (!ok) delete LOADED[id]; // a lost connection is not for ever: the next game asks again
      w.forEach((fn) => { try { fn(ok); } catch (e) { /* one toy must not cost another its picture */ } });
    };
    img.onload = () => {
      // decoded BEFORE it is shown, or the first frame is a blink of nothing
      if (img.decode) img.decode().then(() => done(true), () => done(true));
      else done(true);
    };
    img.onerror = lost;
    function get() {
      if (!global.fetch || !global.URL || !URL.createObjectURL) { img.src = q.url = srcOf(id); return; }
      global.fetch(srcOf(id)).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then((b) => { img.src = q.url = URL.createObjectURL(b); }).catch(lost);
    }
    get();
  }

  // What the page shows for a sheet that covers and things wear: `soon` (on its way: an empty
  // place that breathes), `late` (the old marks stand in) or `here`. One <style> a
  // sheet, so everything on the page that wears it changes at once, whenever it was built.
  const SHOWS = {}; // id -> { is, st }
  const SOON = '::after { content: ""; position: absolute; left: 20%; top: 20%; width: 60%; height: 60%; border-radius: 50%; background: rgba(120, 130, 175, 0.26); pointer-events: none; animation: picSoon 0.7s 0.5s ease-in-out infinite alternate both; }';
  const head = doc.createElement("style");
  head.textContent = "@keyframes picSoon { from { opacity: 0; transform: scale(0.8); } to { opacity: 1; transform: scale(1); } } @keyframes picStill { from { opacity: 0; } to { opacity: 0.8; } } " +
    ".cover__old, .thing__old { opacity: 0; } .pic--soon" + SOON + " @media (prefers-reduced-motion: reduce) { .pic--soon::after { animation: picStill 1ms 0.5s both !important; } }";
  doc.head.appendChild(head);
  function shows(id, is) {
    const w = SHOWS[id] || (SHOWS[id] = { st: doc.head.appendChild(doc.createElement("style")) });
    if (w.is === is || w.is === "here") return;
    const c = ".cover--" + id, t = ".thing--" + id, on = "{ display: block; background-image: url(" + (is === "here" ? LOADED[id].url : "") + "); } ";
    w.is = is;
    w.st.textContent = is === "soon" ? c + SOON + t + SOON + "@media (prefers-reduced-motion: reduce) { " + c + "::after, " + t + "::after { animation: picStill 1ms 0.5s both; } }" :
      is === "late" ? c + " > .cover__old, " + t + " > .thing__old { opacity: 1; }" :
      c + " > .cover__old { display: none; } " + c + " > .cover__new " + on + t + " > .thing__old { opacity: 0; } " + t + " > .thing__new " + on;
    if (is === "here") doc.documentElement.classList.add("covers-" + id);
  }
  function ask(id) {
    if ((SHOWS[id] || {}).is === "here" || (LOADED[id] || {}).worn) return; // it is here, or on its way for them already
    if (!SHOWS[id]) { shows(id, "soon"); global.setTimeout(() => { if (SHOWS[id].is === "soon") shows(id, "late"); }, api.PATIENCE_MS); }
    load(id, (ok) => shows(id, ok ? "here" : "late"));
    if (LOADED[id]) LOADED[id].worn = true;
  }

  const still = () => {
    try { return !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  };

  // A toy to put on the stage. `standIn(frame)` returns the old drawing's HTML.
  // While a picture is late (a slow signal), or if it never comes, the game must still
  // be a game: an emoji stands in as big as the picture it stands for, and what a game
  // is played ON, which no emoji is, is a flat shape in the picture's own place.
  const svg = (w, h, inner) => '<svg viewBox="0 0 ' + w + " " + h + '">' + inner + "</svg>";
  const box = (x, y, w, h, rx, fill) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + fill + '"/>';
  const oval = (x, y, rx, ry, fill) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"/>';
  const FLAT = {
    lamp: (f) => box(12, 12, 176, 176, 34, "#fff") + box(28, 28, 144, 144, 24, ["#dfeaf6", "#ffe14d", "#ff6b6b", "#4fc3ff", "#4be08a", "#a84a4a", "#3f6ba3", "#46865a"][f]),
    units: (f) => Array.from({ length: Math.min(10, f + 1) }, (_, i) => box(12, 391 - i * 42, 44, 40, 4, f > 9 ? "#3f82ea" : "#f5b93c")).join(""),
    crates: (f) => box(16, f < 6 ? 48 : 96, 304, f < 6 ? 210 : 162, 18, ["#e5484d", "#2f7fe0", "#f5c52e", "#37b35a", "#f58a3c", "#9b5de5"][f % 6]) + box(84, 128, 176, 108, 16, "#fff"),
    seesaw: (f) => '<path d="M340 118 L400 212 L280 212 Z" fill="#f5a742"/><path d="M20 ' + [152, 112, 58][f] + " L660 " + [58, 112, 152][f] + '" stroke="#4f8fe0" stroke-width="22" stroke-linecap="round"/>',
    table: () => box(24, 38, 692, 484, 60, "#f0b27a") + box(82, 86, 576, 388, 30, "#66a6f5"),
    pond: () => oval(370, 220, 358, 206, "#86cf6a") + oval(370, 222, 312, 172, "#6cc6f7"),
    curtain: (f) => (f > 3 ? box(70, 40, 420, 360, 8, "#454a86") : box(60, 60, 440, [350, 270, 170, 50][f], 12, "#d6365f") + box(40, 30, 480, 40, 16, "#f5c04a")),
    lily: () => oval(100, 80, 90, 48, "#57b96a"),
    die: (f) => box(20, 16, 224, 224, 40, ["#ff8f98", "#5fb0ff", "#ffd24d"][f]) + box(58, 44, 166, 172, 10, "#fff"),
    cottage: () => oval(300, 470, 270, 60, "#86cf6a"),
    isocube: () => '<path d="M120 16 L226 72 L120 130 L14 72 Z" fill="#ffb35c"/><path d="M14 72 L120 130 L120 252 L14 194 Z" fill="#f29a42"/><path d="M226 72 L120 130 L120 252 L226 194 Z" fill="#d97f2e"/>',
    bed: () => oval(200, 368, 176, 64, "#8a5a3a"),
    simon: () => '<path d="M176 380 L84 420 L58 426 M304 380 L400 436 L416 452 M190 520 L180 740 M288 520 L302 740" stroke="#f3c7a0" stroke-width="44" stroke-linecap="round" fill="none"/>' + box(150, 330, 176, 150, 44, "#e5383b") + box(148, 460, 180, 54, 18, "#3a5fb0") +
      oval(238, 208, 128, 130, "#f3c7a0") + '<path d="M112 190 Q120 76 238 76 Q356 76 364 190 Q300 128 238 134 Q176 128 112 190 Z" fill="#23252e"/>' + oval(192, 226, 14, 18, "#23252e") + oval(284, 226, 14, 18, "#23252e") + '<path d="M200 270 Q238 304 276 270" stroke="#23252e" stroke-width="8" fill="none" stroke-linecap="round"/>' + oval(158, 734, 42, 24, "#e5383b") + oval(320, 734, 42, 24, "#e5383b"),
  };
  function flat(id, text, f) {
    const many = each(text.replace(/[\s\uFE0F]/g, "")).length, s = SHEETS[id];
    if (!many) return FLAT[id] ? svg(s.w, s.h, FLAT[id](f)) : "";
    return svg(many * 100, 100, '<text x="' + many * 50 + '" y="50" dy=".36em" font-size="78" text-anchor="middle">' + text + "</text>");
  }
  function toy(id, standIn) {
    const s = SHEETS[id];
    const el = doc.createElement("span");
    el.className = "pic"; el.setAttribute("aria-hidden", "true");
    el.dataset.pic = id;
    el.dataset.frame = "0"; // which picture it is, from the start, whether or not it has arrived
    const win = doc.createElement("span");
    win.className = "pic__win";
    win.style.paddingTop = (s.h / s.w * 100).toFixed(3) + "%"; // the frame's shape (Safari 14 has no aspect-ratio)
    const old = doc.createElement("span");
    old.className = "pic__old art-fill";
    el.append(win, old);
    let frame = 0, img = null, timer = 0, gaveUp = false;
    el.classList.add("pic--soon");

    const paint = () => {
      el.dataset.frame = String(frame);
      if (img) {
        img.style.left = (-(frame % s.cols) * 100) + "%";
        img.style.top = (-Math.floor(frame / s.cols) * 100) + "%";
      } else if (gaveUp) {
        let html = "";
        try { html = standIn ? standIn(frame) : ""; } catch (e) { html = ""; }
        el.classList.toggle("pic--flat", html.indexOf("<") < 0);
        if (html.indexOf("<") < 0) html = flat(id, html, frame);
        old.innerHTML = html;
      }
    };
    const giveUp = () => { if (!img && !gaveUp) { gaveUp = true; el.classList.remove("pic--soon"); el.classList.add("pic--old"); paint(); } };
    load(id, (ok) => {
      if (!ok) { giveUp(); return; }
      img = LOADED[id].img.cloneNode(false);
      img.className = "pic__sheet"; img.alt = ""; img.draggable = false;
      img.style.width = s.cols * 100 + "%";
      img.style.height = Math.ceil(s.n / s.cols) * 100 + "%";
      win.appendChild(img);
      gaveUp = false; el.classList.remove("pic--soon", "pic--old", "pic--flat"); old.innerHTML = "";
      paint();
    });
    if (!img) global.setTimeout(giveUp, api.PATIENCE_MS);

    return {
      el,
      frame: () => frame,
      show(f) { global.clearTimeout(timer); frame = Math.max(0, Math.min(s.n - 1, f)); paint(); },
      // A few frames in a row, resting on the last. Someone who asked for less
      // motion gets the last one at once.
      play(list, ms) {
        global.clearTimeout(timer);
        if (still()) { frame = list[list.length - 1]; paint(); return; }
        let k = 0;
        const step = () => { frame = list[k]; k += 1; paint(); if (k < list.length) timer = global.setTimeout(step, ms); };
        step();
      },
    };
  }

  const span = (cls, ...kids) => { const e = doc.createElement("span"); e.className = cls; for (const k of kids) if (k) e.append(k); return e; };

  // A WAGON of the trains that carry letters, days and months: the picture, and
  // the page's own words on its side. No color yet: the empty white one.
  function wagon(cls) {
    const el = span("wagon " + cls), pic = toy("wagon", () => ""), words = span("wagon__words");
    el.append(pic.el, words);
    el.load = (color, html) => {
      el.classList.toggle("wagon--empty", !color);
      const k = color ? Math.max(0, WAGONS.indexOf(color)) : WAGONS.length;
      el.style.setProperty("--paint", BOARDS[k]);
      words.style.color = color ? WAGON_INK : "#2b5fd6";
      words.innerHTML = html;
      pic.show(k);
      return el;
    };
    return el;
  }

  // A CRATE to sort into: the crate, whatever is dropped in it, then the crate's
  // own front again, so the thing really goes inside. `sign` is what the white
  // sign says. A color crate is that color; the rest have their own.
  const CRATE = { Red: 0, Hot: 0, Fast: 0, Sticks: 0, Blue: 1, Cold: 1, Water: 1, Scales: 1, Sinks: 1, Yellow: 2, Day: 2, Green: 3, Land: 3, Plant: 3, Alive: 3, Slow: 3, Floats: 4, Animal: 4, Fur: 4, Night: 5, Air: 5, Feathers: 5, No: 5, "Not alive": 5 };
  function crate(label, i, sign) {
    const k = label in CRATE ? CRATE[label] : [4, 5, 3][i % 3];
    const back = toy("crates", () => ""), front = toy("crates", () => ""), inside = span("bin__in");
    back.show(k); front.show(k + 6);
    const el = span("bin", span("bin__back", back.el), inside, span("bin__front", front.el), span("bin__sign", sign));
    return {
      el, color: k,
      // the thing he sorted flies from where it stood into the crate, and sticks out of the top
      drop(item) {
        const a = item.getBoundingClientRect(), b = inside.getBoundingClientRect();
        const it = span("bin__item"); it.innerHTML = item.innerHTML;
        it.style.setProperty("--fx", a.left + a.width / 2 - b.left - b.width / 2 + "px");
        it.style.setProperty("--fy", a.top + a.height / 2 - b.top - b.height / 2 + "px");
        inside.append(it);
        item.style.visibility = "hidden";
        el.classList.add("bin--in");
      },
    };
  }

  // A balloon with a letter or a number on it; pop() bursts it.
  function letterBalloon(k, text) {
    const b = toy("hunt", () => "🎈"), t = span("hb__text", text);
    b.show(k % 4);
    return { el: span("hb hb--" + (k % 4), b.el, t), pop() { b.show(k % 4 + 4); } };
  }

  // Ones and tens: a rod for every ten, and the ones standing in a stack beside
  // them, all cut from one size of cube.
  function units(tens, ones) {
    const el = span("units");
    const add = (f, cls) => { const u = toy("units", () => ""); u.show(f); u.el.classList.add(cls); el.append(u.el); return u; };
    for (let i = 0; i < tens; i++) add(10, "units__ten");
    if (ones) add(ones - 1, "units__one");
    return el;
  }

  // One block of a number tower, its number on the front, a color for each of the ten.
  // `flat` is the color it had when it was a drawing, for when no picture comes.
  function numBlock(n, flat) {
    const cube = toy("cube", () => '<span class="build__flat" style="background:' + flat + '"></span>'), el = span("build__block pop"), t = span("build__n");
    cube.show(n - 1);
    t.textContent = String(n);
    el.style.zIndex = n; // a block's studs go up into the one above it
    el.append(cube.el, t);
    return el;
  }

  // Where a number tower is built: a plate, and a giraffe beside it whose neck is the
  // ruler, 1 to 10, each number level with its own block. It has the room of all ten
  // blocks from the start, so nothing under it moves as the tower grows.
  function numTower(colors) {
    const giraffe = toy("giraffe", () => '<svg viewBox="0 0 512 832"><rect x="8" y="780" width="496" height="44" rx="10" fill="#5cc46a"/><rect x="84" y="140" width="92" height="648" rx="26" fill="#ffce4a"/><ellipse cx="140" cy="104" rx="66" ry="54" fill="#ffce4a"/><rect x="96" y="150" width="68" height="630" rx="8" fill="#ffe6ae"/></svg>');
    const marks = span("tower__marks"), stack = span("build__tower"), el = span("tower", giraffe.el, marks, stack);
    for (let n = 1; n <= 10; n++) { const m = span("tower__mark"); m.textContent = n; marks.append(m); }
    marks.setAttribute("aria-hidden", "true");
    let count = 0;
    const level = () => [...marks.children].forEach((m, i) => m.classList.toggle("is-on", i < count));
    return {
      el, stack,
      add() { count += 1; stack.insertBefore(numBlock(count, colors[(count - 1) % colors.length]), stack.firstChild); level(); return count; },
      done(friend) { giraffe.show(1); if (friend) { stack.innerHTML = ""; stack.append(friend); el.classList.add("tower--friend"); } },
      clear() { count = 0; stack.innerHTML = ""; giraffe.show(0); el.classList.remove("tower--friend"); level(); },
    };
  }

  // Blocks seen from their corner, each [column, row] on the floor, the far ones
  // first so a near one stands in front.
  function isoStack(cells, k) {
    const W = 100, H = W * 268 / 240, DX = 47, DY = 23.5; // one block is 94% of its picture wide
    const at = cells.slice().sort((a, b) => a[0] + a[1] - b[0] - b[1]).map((c) => [(c[0] - c[1]) * DX, (c[0] + c[1]) * DY]);
    const x0 = Math.min(...at.map((p) => p[0])), y0 = Math.min(...at.map((p) => p[1]));
    const w = Math.max(...at.map((p) => p[0])) - x0 + W, h = Math.max(...at.map((p) => p[1])) - y0 + H;
    const el = span("iso"), box = span("iso__box");
    box.style.paddingTop = (h / w * 100).toFixed(2) + "%";
    el.style.setProperty("--blocks", (w / W).toFixed(3));
    for (const [x, y] of at) {
      const t = toy("isocube", () => ""); t.show(k);
      t.el.style.cssText = "position:absolute;left:" + ((x - x0) / w * 100).toFixed(2) + "%;top:" + ((y - y0) / h * 100).toFixed(2) + "%;width:" + (W / w * 100).toFixed(2) + "%";
      box.append(t.el);
    }
    el.append(box);
    return el;
  }

  // The scene behind a game. One per screen, under everything, and it never
  // takes a tap. Without its picture the app's own sky simply stays.
  function place(id, node) {
    const screen = node && node.closest ? node.closest(".screen") : null;
    if (!screen) return;
    // New Worlds has ONE play screen: the scene stays, or changes with the world.
    const up = screen.querySelector(":scope > .place");
    if (up && up.dataset.place === id) { if (up.firstChild) screen.classList.add("game--place"); return; }
    if (up) up.remove();
    screen.classList.remove("game--place");
    const el = doc.createElement("div");
    el.className = "place"; el.setAttribute("aria-hidden", "true"); el.dataset.place = id;
    screen.insertBefore(el, screen.firstChild);
    screen.classList.add("game--room"); // the words make room for their paper now, not when the picture comes
    load(id, (ok) => {
      if (!ok) { el.remove(); return; }
      if (el.parentNode !== screen) return; // another world came up first
      const img = LOADED[id].img.cloneNode(false);
      img.className = "place__pic"; img.alt = ""; img.draggable = false;
      el.appendChild(img);
      screen.classList.add("game--place");
    });
  }

  // …and one behind a single board on the page (a page of the story books' places, square).
  // Until it comes, or if it never does, the board is plain.
  function backdrop(id, box) {
    load(id, (ok) => {
      if (!ok || box.querySelector(":scope > .backdrop")) return;
      const img = LOADED[id].img.cloneNode(false);
      img.className = "backdrop"; img.alt = ""; img.draggable = false; img.setAttribute("aria-hidden", "true");
      box.insertBefore(img, box.firstChild);
    });
  }

  // A COVER: one picture off a sheet of many, worn by a door or a game's box. It
  // is a string, because most doors are built from strings. The old mark is
  // inside it and shows only if the sheet never comes (`shows`, above).
  // `fill`: as wide as its box and the picture's own shape, whatever the box says about height.
  function cover(id, k, old, fill) {
    const s = SHEETS[id];
    if (!s || !(k >= 0 && k < s.n)) return old;
    ask(id);
    const part = (i, n) => (n > 1 ? +(i / (n - 1) * 100).toFixed(3) : 0) + "%";
    const rows = Math.ceil(s.n / s.cols);
    // a buddy's second picture is his cheer and his last is him thinking: CSS can
    // put his arms up, or his hand to his chin, by class
    const up = fill ? "--cheer:" + part(1, s.cols) + ";--think:" + part(s.n - 1, s.cols) + ";" : "";
    const shape = fill && s.h !== s.w ? ' style="padding-top:' + (s.h / s.w * 100).toFixed(2) + '%"' : "";
    return '<span class="cover cover--' + id + (fill ? " cover--fill" : "") + '" data-cover="' + k + '"' + shape + '><span class="cover__old">' + old + "</span>" +
      '<span class="cover__new' + (fill ? " cover__new--b" : "") + '" style="' + up + "background-size:" + s.cols * 100 + "% " + rows * 100 +
      "%;background-position:" + part(k % s.cols, s.cols) + " " + part(Math.floor(k / s.cols), rows) + '"></span></span>';
  }
  // A game's word for a picture: an emoji, or a picture no emoji has, named outright
  // with the emoji that stands in if it never comes ("grow:3|🐸": the tadpole).
  const NAMED = /^(\w+):(\d+)\|(.+)$/;
  function show(node, what, fill) {
    const m = NAMED.exec(what);
    if (m) node.innerHTML = cover(m[1], +m[2], m[3], fill); else node.textContent = what;
    return node;
  }
  // The same for a sheet whose pictures are not all one size: the piece w by h at x, y of
  // a sheet W by H, all in one measure (Seek & Find: scripts/seek-pics.js says where).
  function cutout(id, [x, y, w, h], [W, H], old) {
    ask(id);
    const at = (i, n, m) => (n > m ? +(i / (n - m) * 100).toFixed(3) : 0) + "%";
    return '<span class="cover cover--fill cover--' + id + '"' + (h === w ? "" : ' style="padding-top:' + (h / w * 100).toFixed(2) + '%"') + '><span class="cover__old">' + old +
      '</span><span class="cover__new" style="background-size:' + +(W / w * 100).toFixed(3) + "% " + +(H / h * 100).toFixed(3) + "%;background-position:" + at(x, W, w) + " " + at(y, H, h) + '"></span></span>';
  }
  // A picture laid over and over to fill its box, like a floor: `across` is how much of the
  // box's width one of them takes.
  function tiled(id, across) {
    if (!SHEETS[id]) return "";
    ask(id);
    return '<span class="cover cover--tiled cover--' + id + '" aria-hidden="true"><span class="cover__new" style="background-size:' + +(across * 100).toFixed(2) + '% auto"></span></span>';
  }
  // The same for a mark that is already on the page.
  // `worn` on a mark written in a page's own HTML: until then the stylesheet hides it, or the
  // first thing on the screen is the emoji it was before any script ran.
  function dress(mark, id, k) {
    if (!mark) return;
    mark.classList.add("worn");
    if (!SHEETS[id]) return;
    const old = [...mark.childNodes];
    mark.innerHTML = cover(id, k, "");
    const keep = mark.querySelector(".cover__old");
    old.forEach((n) => keep.appendChild(n));
  }

  // The tiles on a shelf put their pictures on when the shelf is opened, never
  // before (the site builds every shelf at the start, and each has a sheet of its
  // own). A mark says whose picture it wants: data-pic="count-feed".
  function wear(root) {
    root.querySelectorAll("[data-pic]").forEach((mark) => {
      mark.classList.add("worn");
      if (mark.querySelector(".cover")) return;
      const at = /^(\w+):(\d+)$/.exec(mark.dataset.pic); // …or a sheet and a frame outright: "home:3"
      if (at) { dress(mark, at[1], +at[2]); return; }
      for (const k in TILES) {
        const n = TILES[k].indexOf(mark.dataset.pic);
        if (n >= 0) { dress(mark, "tl-" + k, n); return; }
      }
    });
  }

  // The round buttons every world shares (home, hear it again, sound on and off, the
  // way out, the word cards): the same picture for the same thing, wherever he is.
  const BAR = { "🏠": "bar-home", "👂": "bar-again", "🔊": "bar-on", "🔇": "bar-off", "🚪": "bar-out", "🃏": "bar-cards" };
  function marks(root, sel) {
    [...root.querySelectorAll(sel || ".btn-round")].forEach((b) => {
      const what = BAR[b.textContent.trim().replace(/\uFE0F/g, "")];
      if (what && !b.querySelector(".cover")) dress(b, "tl-bar", TILES.bar.indexOf(what));
    });
  }

  // THE THINGS HE TAPS ON. A game goes on writing an emoji ("🐶"); where this is
  // turned on, the page shows that thing's picture over it. The emoji keeps its place
  // and its size, so nothing in a game's layout moves; it is still the words a test or
  // a screen reader finds, and what he sees if the picture never comes.
  // (a bare ▶ is a letter of a button, "Next ▶"; ▶️ with its box is a picture)
  const ONE = /[0-9]\uFE0F?\u20E3|(?!\u25B6(?!\uFE0F))\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*/gu;
  const WHERE = {}; // the sheet, the place on it, and the place on the small one, if it is there
  let all = 0;
  for (const id in THINGS) each(THINGS[id]).forEach((e, k) => { WHERE[e] = [id, k, SMALL.indexOf(id) < 0 ? -1 : all++]; });
  each(COVERS).forEach((e) => { WHERE[e][2] = all++; });
  // the same thing, written another way
  const SAME = { "🖐": "✋", "🔎": "🔍", "☝": "👆", "🗓": "📅", "🔠": "🔤", "🔡": "🔤", "🔄": "🔁", "✍": "✏", "🐲": "🐉", "😄": "😀", "🐥": "🐤",
    "🐯": "🐅", "👪": "👨\u200D👩\u200D👧", "🌎": "🌍", "🌏": "🌍", "☃": "⛄", "🎟": "🎫", "🔈": "🔊" };
  for (const e in SAME) WHERE[e] = WHERE[SAME[e]];
  const thingOf = (e) => WHERE[e.replace(/\uFE0F/g, "")];
  const cell = (e, small) => { const w = thingOf(e); return small && w[2] >= 0 ? ["th-small", w[2]] : w; };
  function thing(e, small) {
    const [id, k] = cell(e, small), s = SHEETS[id], el = span("thing thing--" + id), old = span("thing__old", e), pic = span("thing__new");
    const part = (i, n) => (n > 1 ? +(i / (n - 1) * 100).toFixed(3) : 0) + "%", rows = Math.ceil(s.n / s.cols);
    el.dataset.thing = e.replace(/\uFE0F/g, "");
    pic.setAttribute("aria-hidden", "true");
    pic.style.backgroundSize = s.cols * 100 + "% " + rows * 100 + "%";
    pic.style.backgroundPosition = part(k % s.cols, s.cols) + " " + part(Math.floor(k / s.cols), rows);
    el.append(old, pic);
    ask(id);
    return el;
  }
  // One piece of text: every thing in it is one we have a picture of, or it is left as it
  // is (never a row where one would be a picture and its neighbour an emoji). Words may
  // stand beside them ("➕ Add a block"): a line of words is small, so is its picture.
  function picture(node, small) {
    const t = node.data, up = node.parentElement;
    if (!up || !ONE.test(t)) { ONE.lastIndex = 0; return; }
    ONE.lastIndex = 0;
    if (up.closest(".thing, [data-pic], .cover")) return;
    const found = t.match(ONE), rest = t.replace(ONE, "").trim();
    if (!found.every(thingOf)) return;
    if (up.namespaceURI === SVG) { if (!rest && found.length === 1 && up.tagName === "text" && up.getAttribute("text-anchor") === "middle") drawn(up, found[0]); return; }
    if (rest) small = true;
    if (found.length === 1 && !rest) {
      const t1 = thing(found[0], small);
      if (up.childNodes.length === 1 && up.classList.contains("choice")) t1.classList.add("thing--alone"); // the whole of an answer card: it fills it (main.css)
      node.replaceWith(t1);
      return;
    }
    const row = span("things");
    let at = 0;
    t.replace(ONE, (e, i) => { if (i > at) row.append(t.slice(at, i)); row.append(thing(e, small)); at = i + e.length; });
    if (at < t.length) row.append(t.slice(at));
    node.replaceWith(row);
  }
  // An emoji written inside a drawing (a square of the farm): the picture lies over it there.
  const SVG = "http://www.w3.org/2000/svg";
  function drawn(text, e) {
    if (text.dataset.thing) return;
    text.dataset.thing = e.replace(/\uFE0F/g, "");
    const [id, k] = thingOf(e), s = SHEETS[id], n = (a) => Number(text.getAttribute(a)), size = n("font-size") * 1.26;
    let here = false;
    const late = () => { if (!here) text.style.opacity = 1; };
    text.style.opacity = 0;
    global.setTimeout(late, api.PATIENCE_MS);
    load(id, (ok) => {
      if (!ok) { late(); return; }
      if (!text.parentNode) return;
      here = true;
      const box = doc.createElementNS(SVG, "svg"), img = doc.createElementNS(SVG, "image");
      const put = (el, o) => { for (const a in o) el.setAttribute(a, o[a]); };
      put(box, { class: "thing__svg", x: n("x") - size / 2, y: n("y") - n("font-size") * 0.36 - size / 2, width: size, height: size, viewBox: [k % s.cols * s.w, Math.floor(k / s.cols) * s.h, s.w, s.h].join(" "), "aria-hidden": "true" });
      put(img, { href: LOADED[id].url, width: s.cols * s.w, height: Math.ceil(s.n / s.cols) * s.h });
      box.append(img); text.after(box); text.style.opacity = 0;
    });
  }
  function pictures(root, small) {
    if (root.nodeType === 3) { picture(root, small); return; }
    if (root.nodeType !== 1) return;
    const w = doc.createTreeWalker(root, 4), found = [];
    while (w.nextNode()) found.push(w.currentNode);
    found.forEach((n) => picture(n, small));
  }
  // Everything under `root`, now and from now on: a round rebuilt, a word changed.
  function things(root, small) {
    if (!root || root.__things) return;
    root.__things = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "characterData") picture(m.target, small);
        else m.addedNodes.forEach((n) => { if (n.isConnected) pictures(n, small); });
      }
    });
    root.__things.observe(root, { childList: true, subtree: true, characterData: true });
    pictures(root, small);
  }

  // One picture off a sheet, on a small canvas of its own, for a game that paints instead of
  // writing (Gobble Hole): `then` gets null if it never comes. `cut` finds it by its emoji.
  function frame(id, k, then) {
    load(id, (ok) => {
      const s = SHEETS[id], cv = ok && doc.createElement("canvas");
      if (!ok) { then(null); return; }
      cv.width = s.w; cv.height = s.h;
      cv.getContext("2d").drawImage(LOADED[id].img, k % s.cols * s.w, Math.floor(k / s.cols) * s.h, s.w, s.h, 0, 0, s.w, s.h);
      then(cv);
    });
  }
  // (`small`: off the little sheet every game has open anyway, for the signs over its question)
  function cut(e, then, small) {
    const at = thingOf(e) && cell(e, small);
    if (at) frame(at[0], at[1], then); else then(null);
  }

  // If the app opens at the front door its pictures go on NOW, with this file third in line,
  // not after the sixty scripts behind it. A page that opens on a game fetches none.
  function doors(screen) {
    if (!screen || screen.dataset.dressed) return;
    screen.dataset.dressed = "1";
    DOORS.forEach((d, k) => dress(screen.querySelector("#start-" + d + " .start-tile__icon, #start-" + d + " .start-tile__art"), "front", k));
  }
  if (!global.location.hash) doors(doc.getElementById("screen-start"));

  // A whole picture that is already here (`load` it first), as an element of its own.
  const picture_ = (id) => { const img = LOADED[id].img.cloneNode(false); img.alt = ""; img.draggable = false; return img; };

  // which sheet an address on the page is ("url(blob:…)" -> "th-animals")
  const sheetOf = (url) => Object.keys(LOADED).find((id) => LOADED[id].url && String(url).indexOf(LOADED[id].url) >= 0) || "";

  global.JoshToys = Object.assign(api, { toy, crate, wagon, letterBalloon, units, numBlock, numTower, isoStack, place, backdrop, load, cover, tiled, show, cutout, dress, wear, marks, things, thingOf, sheetOf, picture: picture_, cut, frame, doors });
})(typeof window !== "undefined" ? window : globalThis);
