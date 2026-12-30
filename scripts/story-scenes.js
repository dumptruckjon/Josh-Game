// The picture on every page of his little books (wordcards.html: 📚 Stories and 读一读): what the
// page SAYS, not one thing out of it. "Dad has a big bus" is Dad beside his bus.
//
// A page is a line: its place, then what stands in it, from the back to the front:
//   "street; 🚌 60 82 40; dad-stand 20 92 50"   what, across, where its feet are, how tall
// (all in hundredths of the picture, which is square). After the height: "<" turned round, "a60"
// see-through, "r-20" tipped over, "h" it hops, "s" it sways, "f" it floats. What can be an emoji
// (its picture is on the games' own sheets), one of the people ("josh-cheer", CAST) or a thing to
// sit in or stand on ("+tub", PROPS), or a whole animal ("fox", BEASTS: tools/seek-people.py). A place may have weather or an hour after it: "glade:rain",
// "street:night". The people, the props and the books' own places: tools/cast-art.py.
(function (global) {
  const CAST = ("josh-stand josh-cheer josh-hold josh-sit josh-oh josh-run josh-point josh-doze josh-bed mom-stand mom-cheer mom-hold mom-sit " +
    "dad-stand dad-cheer dad-hold dad-sit gma-stand gma-cheer gma-hold gma-sit gpa-stand gpa-cheer gpa-hold gpa-sit boy-stand boy-cheer boy-hold boy-sit " +
    "girl-stand girl-cheer girl-hold girl-sit sis-stand sis-cheer sis-hold sis-bed bro-stand bro-cheer bro-hold bro-bed josh-rain bro-rain king-stand king-cheer").split(" ");
  const PROPS = "tub mud puddle log pen branch mound fort easel paper table boat soil quilt openbook opencar basket nest gate stream blueflower stones highbed hearth whisk written".split(" ");
  const BEASTS = "fox hen frog pig cat dog mouse bunny wolf cow calf sheep blacksheep hippo goat coatgoat horse blackcat calico dogrun bunnyrun browncow browncalf yellowbird goldleaf".split(" ");
  // place -> [its picture, which part of a tall one is shown (how far down its square starts)]
  const PLACES = {
    snow: ["st-snow"], bath: ["st-bath"], farm: ["st-farm"], autumn: ["st-autumn"], river: ["st-river"], hill: ["st-hill"], under: ["st-under"],
    space: ["st-space"], rail: ["st-rail"], day: ["st-day"], glade: ["glade", 0.48], sky: ["glade", 0.18], garden: ["garden", 0.45], woods: ["woods", 0.43], street: ["street", 0.46],
    city: ["city", 0.33], sea: ["sea", 0.405], kitchen: ["kitchen", 0.36], lounge: ["lounge", 0.42], night: ["bedroom", 0.45], party: ["party", 0.44],
    read: ["read", 0.44], show: ["show", 0.42],
  };
  const SKIES = ["night", "dusk", "rain", "snowing", "dark"];

  const EN = {
    bus: [
      "street; 🚌 60 80 42; dad-stand 18 93 50",
      "street; 🚌 50 84 56; 🐶 40 60 17h",
      "street; 🚌 50 84 56; 🐶 30 60 15; 🐱 48 60 15h",
      "street; 🚌 50 84 56; 🐶 24 60 14; 🐱 41 60 14; 🐔 58 60 15h",
      "city; ☀️ 84 26 18; 💨 88 82 16; 🚌 46 86 54<; 🐶 27 63 13; 🐱 43 63 13; 🐔 59 63 14",
    ],
    pup: [
      "garden; josh-cheer 36 92 48; 🐕 68 93 26h",
      "bath; 🐕 50 78 34; +tub 50 92 32; 💦 82 60 16; 🧼 18 92 12",
      "glade; ☀️ 80 30 24; 🐕 48 90 34; 🌼 16 92 14; 🌷 88 92 15",
      "glade; 🌳 24 80 62; josh-doze 48 92 42; 🐕 74 93 22; 💤 66 48 14f",
    ],
    fox: [
      "hill; fox 60 66 26r-12; 💨 34 72 14<; 🌼 16 92 12",
      "hill; fox 40 90 38; 🥚 70 91 18",
      "farm; 🏠 82 66 34; hen 62 91 34h; 💥 82 58 12; fox 22 90 28",
      "farm; hen 80 90 28h; fox 32 88 32<r-8; 💨 62 86 16",
    ],
    bug: [
      "kitchen; ☕ 50 90 46; 🐞 47 52 14",
      "garden; 🦗 52 62 22h; 🌿 20 92 18; 🌿 84 92 16",
      "river; +log 50 92 24; frog 48 74 28",
      "river; +log 50 93 24; frog 36 75 27; 🦗 64 74 17; 💛 52 44 14f",
    ],
    hat: [
      "lounge; mom-cheer 50 93 60; 🎩 50 43 20",
      "glade; mom-stand 26 92 52; 💨 50 40 18<; 🎩 76 34 18fr20",
      "glade; 📦 58 92 32; 🎩 58 63 22; mom-stand 20 86 40",
      "glade; dad-hold 34 93 54; 🎩 34 77 15; mom-cheer 70 93 54",
    ],
    pig: [
      "farm; +mud 50 94 14; pig 50 89 36",
      "farm; +mud 50 95 16; pig 50 91 42; 🟤 38 72 7; 🟤 62 78 8; 🟤 56 62 5; 💦 80 70 14",
      "farm; pig 50 78 36; +tub 50 93 32; 🧼 86 93 10",
      "farm; +mud 58 94 16; pig 54 78 34hr-10; 💦 26 84 18; 💦 86 84 16",
    ],
    jet: [
      "city; ✈️ 52 84 32; 🚧 14 92 14; 🚧 90 92 14",
      "sky; ☁️ 20 40 14; ✈️ 54 50 36fr-24; ☁️ 82 70 14; 💨 24 82 18",
      "sky; ✈️ 50 60 32f; ☁️ 24 72 30a75; ☁️ 78 68 32a75; ☁️ 48 86 22a80; ☁️ 60 40 18a60",
      "city; 🛬 50 78 34; 🚧 12 92 14; 🚩 88 88 24",
    ],
    hens: [
      "farm; hen 18 74 17; hen 34 74 17; hen 50 74 17; hen 66 74 17; hen 82 74 17; hen 12 88 19; hen 31 88 19; hen 50 88 19; hen 69 88 19; hen 88 88 19; +pen 26 98 16; +pen 75 98 16",
      "farm; 🥚 14 76 8; 🥚 32 76 8; 🥚 50 76 8; 🥚 68 76 8; 🥚 86 76 8; hen 14 72 17; hen 32 72 17; hen 50 72 17; hen 68 72 17; hen 86 72 17; 🥚 14 96 8; 🥚 32 96 8; 🥚 50 96 8; 🥚 68 96 8; 🥚 86 96 8; hen 14 92 17; hen 32 92 17; hen 50 92 17; hen 68 92 17; hen 86 92 17",
      "farm; +nest 50 93 18; 🐣 50 88 40h; ✨ 22 52 16; ✨ 80 54 16",
      "farm; 🐤 14 74 14; 🐤 32 72 14h; 🐤 50 74 14; 🐤 68 72 14h; 🐤 86 74 14; 🐤 12 93 16h; 🐤 31 94 16; 🐤 50 93 16h; 🐤 69 94 16; 🐤 88 93 16h",
    ],
    fish: [
      "sea; josh-cheer 50 58 32; 🚢 50 78 38",
      "sea; +boat 46 84 22; dad-hold 46 78 44; 🐟 46 63 15; +boat 46 84 21; 💦 80 84 14",
      "sea; +boat 50 90 26; 🐟 50 66 26hr-20; 💦 26 68 14; 💦 76 68 14",
      "under; 🐟 58 60 26s; 💦 24 60 18; 🌿 14 92 18; 🐚 84 92 10",
    ],
    chick: [
      "farm; 🌽 72 90 24; 🐤 40 90 38h",
      "garden; 🐤 38 90 40; 🍟 74 90 26",
      "garden; 🐤 50 92 54h; 💥 80 56 14; 💥 20 56 14",
      "garden; 🍟 22 90 18; 🍟 50 76 16; 🍟 78 90 18; 🍟 26 72 14; 🍟 76 72 14; 🍟 88 80 14; 🐤 50 94 32",
    ],
    moth: [
      "bath; +tub 50 92 38; 🦋 62 58 24s",
      "bath; josh-cheer 50 80 52; +tub 50 93 34",
      "bath; josh-cheer 50 84 52; +tub 50 95 34; 🦋 50 32 18s",
      "bath; josh-cheer 40 84 50; +tub 40 95 34; 🦋 84 30 20f; 💨 66 34 12<",
    ],
    duck: [
      "river; +mud 50 94 18; 🦆 50 88 38",
      "lounge; 🕰 50 90 44; 💥 20 60 12; 💥 80 60 12",
      "river; 🦆 52 88 40r-8h; 💨 86 84 18; 💬 24 50 18",
      "river; 🕰 66 90 30; 🦆 36 90 38h; ✨ 84 56 14",
    ],
    bees: [
      "garden; 🌳 70 88 66; 🐝 18 40 14f; 🐝 34 56 14f; 🐝 14 72 14f",
      "glade; 🌳 50 92 80",
      "glade; 🌸 22 92 30; 🌸 50 92 34; 🌸 78 92 30; 🐝 22 62 14f; 🐝 50 58 14f; 🐝 78 62 14f",
      "woods:night; 🌳 50 92 76; 🐝 34 48 12; 🐝 52 42 12; 🐝 66 52 12; 💤 82 30 14f",
    ],
    sheep: [
      "farm; +mound 50 96 34; sheep 50 70 34",
      "farm:dusk; sheep 16 72 15; sheep 34 72 15; sheep 52 72 15; sheep 70 72 15; sheep 88 72 15; sheep 12 92 18; sheep 31 92 18; sheep 50 92 18; sheep 69 92 18; sheep 88 92 18; 💤 50 44 16f",
      "farm; sheep 20 82 24; sheep 42 92 28; dog 80 90 32h",
      "farm; sheep 26 91 30; dog 52 92 30; sheep 78 91 30; 💛 52 52 14f",
    ],
    feet: [
      "street:rain; +puddle 50 96 14; josh-oh 50 92 56; 💦 24 92 14; 💦 78 92 14",
      "day; josh-sit 42 92 54; 🧦 80 92 28",
      "bath; josh-cheer 50 78 50; +tub 50 93 36; 💨 84 50 14",
      "day; josh-sit 46 92 54; 🧦 82 92 20; 🐞 18 92 16h",
    ],
    chop: [
      "woods; 🪵 68 92 24; dad-cheer 34 93 58",
      "woods; 🪵 78 92 26; dad-hold 40 93 58; 🪓 56 70 24r-20",
      "woods:dusk; dad-sit 22 88 42; josh-sit 78 89 36; 🔥 50 92 30s; 🪵 50 96 8",
      "woods:dusk; dad-sit 24 90 44; 🔥 50 94 26s; josh-cheer 77 92 40; ✨ 50 40 16",
    ],
    car: [
      "street; dad-cheer 50 78 44; +opencar 50 93 42",
      "street:night; dad-stand 50 76 40; +opencar 50 93 40",
      "street:night; ⭐ 66 32 26; josh-point 26 92 44; dad-stand 82 92 48<",
      "street:night; 🦈 66 70 34a90; josh-oh 26 93 46",
      "farm; cow 80 78 28; dad-cheer 40 82 38; +opencar 40 94 36",
    ],
    fern: [
      "garden; 🌿 62 92 62; girl-stand 20 92 46",
      "garden; 🌿 50 90 40; cow 20 88 28; cow 54 80 24; cow 84 90 28; 💨 6 92 12",
      "garden; 🌿 62 94 18r60; girl-stand 24 93 48; 💥 62 70 14",
      "garden; ☀️ 84 28 18; 🌿 62 92 54h; girl-cheer 22 93 48",
    ],
    bird: [
      "garden; +soil 50 94 22; 🐦 50 80 32",
      "garden; girl-stand 50 94 66",
      "garden; girl-cheer 50 90 60hr8; 🌀 80 40 16; 🌀 18 44 14",
      "garden; 🐦 50 70 34fr-14; 🌀 80 40 16; 🌀 20 48 14",
      "garden; girl-cheer 24 93 48; 🐦 66 78 28; 🥇 66 95 20",
    ],
    storm: [
      "kitchen; mom-hold 44 93 60; 🌽 52 70 20r30; 🍴 82 93 26",
      "lounge; dad-hold 42 94 60; 📯 62 74 24",
      "street:rain; ⛈ 66 36 34; dad-hold 30 93 52; 📯 46 74 20",
      "lounge; +fort 50 90 66; josh-cheer 41 93 38; bro-cheer 61 94 30",
      "glade; 🌈 54 62 44; ☀️ 14 26 16; josh-cheer 32 93 40; mom-cheer 68 93 48",
    ],
    fur: [
      "lounge; cat 50 92 58",
      "lounge; cat 42 92 48; 🌀 80 66 24",
      "lounge; cat 50 90 44hr14; 🌀 18 60 18; 🌀 84 60 18",
      "lounge; cat 50 92 50; ❓ 82 50 20f",
      "lounge; +quilt 50 94 16; 🐈 50 90 34; 💤 78 48 16f",
    ],
    king: [
      "show; king-cheer 50 94 64; 🎵 18 48 16f; 🎶 84 44 18f",
      "show; king-stand 38 94 60; 💍 76 88 32; ✨ 88 48 12",
      "show; king-cheer 42 94 60; 🎵 74 36 14f; 🎶 86 58 16f; 🎵 12 52 14f; 🎵 70 74 12f",
      "show; 🔔 80 50 28s; king-cheer 38 94 60; 🎵 14 46 12f",
      "show; king-cheer 32 94 60; josh-cheer 70 94 46; 🎶 52 32 16f",
    ],
    quilt: [
      "day; +quilt 58 94 26; mom-stand 22 90 54",
      "day; +quilt 50 95 28; josh-sit 50 89 50",
      "day; +quilt 50 95 28; josh-oh 26 88 42; 🦆 68 89 32h",
      "day; +quilt 30 95 24; 🦆 72 78 30<hr10; 💨 48 76 14",
      "night; josh-bed 50 94 62; 💤 84 32 14f",
    ],
    whisk: [
      "kitchen; dad-hold 40 95 58; +whisk 58 80 34r20; 🥣 82 93 22",
      "kitchen; 🥚 28 92 22; 🥚 50 92 28h; 🥚 72 92 22; 👇 50 58 18h",
      "kitchen; +whisk 62 72 40r24s; 🥣 50 94 40; 🌀 22 50 18",
      "kitchen; 🥞 60 93 34; 💨 60 58 14f; josh-cheer 22 94 48",
    ],
    moon: [
      "garden:night; 🌕 42 50 40",
      "space; josh-cheer 45 56 30r20f; 🚀 52 66 54fr20; ⭐ 16 26 10; ⭐ 92 22 9; 💨 22 88 18",
      "space; cow 56 86 38h; 🌟 20 26 12",
      "space; josh-hold 38 90 50; 🥄 50 72 18r30; 🍲 76 90 22",
      "garden:night; 🏠 70 78 44; 🚀 26 90 32; josh-cheer 48 94 40",
    ],
    cow: [
      "city; browncow 50 92 44",
      "city; browncow 50 93 44; 🦉 62 54 24",
      "city; browncow 50 92 46r-4; 🦉 74 34 20f; 💥 24 44 14",
      "city; browncalf 50 95 52; 💨 80 90 10",
      "city; browncow 34 92 40; 🤡 78 96 42; 🎵 20 46 14f",
    ],
    snail: [
      "rail; 🐌 50 79 26",
      "rail:rain; 🐌 50 79 26; +puddle 24 95 10; 💧 80 40 12",
      "rail:rain; 🐌 40 79 26; 🕐 80 60 20",
      "rail; 🐌 20 92 22; 🚂 68 81 34<; 💨 90 40 14",
      "rail; 🚂 44 82 40; 🐌 60 50 16h; 💨 88 74 16",
    ],
    night: [
      "street:night; 🌕 74 30 22; ⭐ 30 26 9; ⭐ 48 38 7; ⭐ 16 44 7",
      "night; josh-hold 40 94 58; 🔦 60 78 18",
      "night; josh-hold 26 94 54; 🔦 46 78 18; ✨ 74 66 36; ⭐ 84 40 12",
      "woods:night; 🌳 60 94 84; 🦉 62 44 24; josh-point 20 95 40",
      "night; josh-bed 50 94 64; 🌙 84 26 18",
    ],
    goat: [
      "sea; goat 50 71 38; +boat 50 90 26",
      "sea; coatgoat 50 71 40; +boat 50 90 26",
      "sea; coatgoat 36 74 34; frog 64 73 22h; +boat 50 90 28",
      "sea; coatgoat 30 74 32; frog 60 73 24; 🧼 74 62 12; +boat 48 90 28; ⚪ 82 40 8f; ⚪ 70 32 6f; ⚪ 90 54 6f",
      "sea; coatgoat 28 74 32; 🍞 50 72 18; frog 70 73 22; +boat 50 90 30",
      "sea; +boat 30 80 24; coatgoat 70 84 36h; 💨 48 66 12<",
    ],
    mouse: [
      "garden; 🏠 50 90 78; mouse 35 91 20",
      "lounge; 🛋 50 92 44; mouse 52 74 22",
      "lounge; mouse 24 92 24h; cat 72 92 46; ❗ 24 58 14",
      "garden; 🏠 74 80 50; mouse 30 92 24<h; 💨 50 92 12",
      "glade; ☀️ 80 28 20; ☁️ 28 40 22; mouse 50 92 26",
      "glade; mouse 50 92 48; ✨ 20 50 16; ✨ 82 50 16; ⭐ 50 38 14",
    ],
    playday: [
      "garden; ☀️ 76 30 26; josh-cheer 40 93 50; 🎈 84 78 26s",
      "day; josh-cheer 34 93 50; 🧸 66 93 28; 🪀 86 93 18",
      "garden; josh-run 30 92 48; ⚽ 60 92 14h; dog 80 92 30h",
      "party; +table 50 94 32; 🎂 50 71 30; josh-cheer 16 92 44",
      "party; josh-cheer 24 93 48; girl-cheer 50 93 48; boy-cheer 76 93 50; 🎉 50 36 20",
      "night; josh-bed 50 94 64; 🎈 86 60 22s; 💤 18 34 14f",
    ],
    coin: [
      "garden; josh-hold 44 94 60; 🪙 44 76 14; ✨ 72 48 14",
      "garden; +soil 50 94 28; 🪙 50 74 18",
      "garden; +soil 50 94 28; 🐛 50 76 20s; 🪙 78 90 12",
      "garden; josh-point 24 93 52; +soil 72 94 22; 🪙 72 76 13",
      "garden; +soil 50 95 22; josh-hold 24 92 50; 🪣 50 80 16; bro-cheer 78 92 36",
      "garden; josh-cheer 50 94 58; 🪙 50 34 18f; ✨ 20 42 16; ✨ 80 42 16",
    ],
    toys: [
      "day; boy-stand 28 92 54; 🧸 58 92 26; 🪀 78 92 16; 🏀 90 94 13",
      "day; 🚂 52 91 40; 💨 84 48 14",
      "day; 🤖 50 93 52; 💥 82 44 14; 🔊 18 46 16",
      "day; 🧸 52 95 22; dog 52 78 38; 💥 82 44 10",
      "day; boy-cheer 40 93 56; 🤖 70 92 28; 🧸 88 93 22",
      "day; 🧸 42 76 22; 🤖 56 76 24; 🏀 70 76 16; +basket 56 94 32; boy-sit 14 94 40",
    ],
  };

  const ZH = {
    "zh-cat": [
      "lounge; josh-sit 34 92 54; cat 70 92 34",
      "kitchen; cat 40 93 44; 🥛 70 93 28",
      "garden; cat 36 93 38; 🦋 68 52 22f",
      "lounge; +quilt 50 95 14; cat 50 90 32; 💤 74 50 16f",
    ],
    "zh-rain": [
      "garden:rain; josh-oh 50 93 54; 💧 18 50 10; 💧 82 56 10",
      "lounge; 🪟 28 66 34; dog 62 93 42; 🌧 28 58 18",
      "garden:rain; 🌷 26 92 30s; 🌻 50 92 38s; 🌿 76 92 28s",
      "garden; ☀️ 70 38 34; josh-cheer 34 93 48; +puddle 74 94 10",
    ],
    "zh-rabbit": [
      "glade; bunny 50 92 52",
      "glade; bunnyrun 50 72 34h; 💨 26 88 14",
      "woods; wolf 68 92 50; bunny 22 92 28; ❗ 22 58 14",
      "garden; 🏠 74 80 52; bunnyrun 34 92 26h; 💨 14 90 12",
      "garden; bunny 50 92 50h; ✨ 20 50 16; ✨ 80 52 16",
    ],
    "zh-family": [
      "lounge; dad-stand 60 93 62; josh-cheer 30 93 44; ❤️ 38 38 14f",
      "lounge; mom-stand 60 93 60; josh-cheer 30 93 44; ❤️ 38 38 14f",
      "garden; 🏠 76 78 44; gpa-cheer 38 93 58; 💨 14 92 12",
      "lounge; gma-cheer 50 93 60; ✨ 82 46 14",
      "garden; 🏠 50 72 46; dad-stand 22 91 44; mom-stand 42 91 42; josh-cheer 60 93 34; sis-stand 78 93 30; ❤️ 86 40 14f",
    ],
    "zh-birds": [
      "glade; 🌳 50 92 80; 🐦 52 50 20",
      "glade; 🌳 50 92 80; 🐦 38 50 18; 🐦 66 44 18h",
      "glade; 🌳 50 92 80; 🐦 30 54 17; 🐦 52 44 17; 🐦 74 54 17h",
      "glade; 🌳 60 92 80; 🐦 42 54 16; 🐦 62 44 16; 🐦 82 54 16; josh-point 18 94 38",
      "glade; +branch 50 88 24; 🐦 22 72 24; 🐦 50 72 24; 🐦 78 72 24",
    ],
    "zh-moon": [
      "garden:night; 🌙 62 48 34; 🏠 24 82 40",
      "garden:night; ⭐ 22 40 16; ⭐ 50 28 18; ⭐ 78 42 16; 🌙 78 66 14; 🌳 26 92 36",
      "garden:night; 🌕 72 42 28; dog 32 93 42",
      "night; sis-bed 78 90 40; josh-bed 32 95 54; 🌙 86 26 16; 💤 60 32 13f",
    ],
    "zh-sea": [
      "sea; josh-cheer 26 94 44; ⛵ 70 62 24s",
      "under; 🐟 26 48 18s; 🐠 72 40 18s; 🐡 50 70 20s; 🐟 82 78 16s<; 🐚 20 92 10",
      "under; 🐟 30 66 16s; ❓ 34 42 14f; 🌿 82 92 30; 🐚 60 92 10",
      "under; 🐟 34 72 16; 🐟 64 66 36s; ❤️ 38 42 14f",
    ],
    "zh-spring": [
      "garden; 🌳 24 84 48; 🌷 14 93 20; 🌸 60 93 24; 🌼 82 93 20; josh-cheer 46 92 42",
      "garden; 🌷 22 92 32; 🌼 50 92 36h; 🌸 78 92 32",
      "garden; 🌼 72 92 40; 🐝 38 58 26f; 🌷 16 92 18",
      "garden; 🦋 28 54 24f; 🦋 72 42 26f; 🌷 24 92 26; 🌸 76 92 28",
      "garden; josh-cheer 50 93 60h; 🌷 16 92 22; 🌼 84 92 22; 🦋 80 38 16f",
    ],
    "zh-snow": [
      "snow:snowing; 🏠 72 72 40; josh-cheer 34 93 48",
      "snow:snowing; ☁️ 26 42 24; ☁️ 66 34 28; 🌲 50 88 46",
      "snow:snowing; dogrun 52 90 40h; 💨 20 92 14",
      "snow; josh-cheer 28 93 46; ⛄ 68 92 46",
      "snow:snowing; 🌲 18 78 40; 🌲 84 80 44; ⛄ 50 92 40",
    ],
    "zh-car": [
      "street; dad-stand 24 92 54; 🚗 64 90 34",
      "street; 🚗 50 88 48",
      "street; josh-cheer 50 76 36; +opencar 50 92 42",
      "street; 🏠 78 74 46; 🚗 40 90 32; 💨 12 88 12",
      "street; 🚗 78 78 24; dad-stand 58 93 56; josh-cheer 28 93 44; ❤️ 38 36 14f",
    ],
    "zh-puppy": [
      "garden; dog 50 93 52; 💧 38 60 9; 💧 63 62 9",
      "woods; dog 36 92 38; 🔍 68 66 22s; ❓ 40 42 14f",
      "garden; dog 66 92 50; dog 24 93 28h; 💨 90 88 12<",
      "garden; dog 34 93 30h; dog 66 92 48; ❤️ 48 38 16f",
      "lounge; +basket 50 94 26; dog 50 84 32; 💤 76 46 16f",
    ],
    "zh-snowman": [
      "snow:snowing; 🏠 70 70 36; 🌲 20 84 40; josh-oh 46 93 46",
      "snow; ⛄ 62 92 52; josh-cheer 24 93 46",
      "snow; ⛄ 50 93 66",
      "snow; ☀️ 70 40 32; ⛄ 40 92 44",
      "snow; ☀️ 80 30 24; ⛄ 50 92 22; +puddle 50 97 10; josh-oh 20 93 40",
      "glade; 🌈 52 64 42; ⛄ 54 48 28f; josh-point 22 93 44",
    ],
    "zh-hippo": [
      "river; hippo 54 86 36; +stream 50 107 26",
      "river; hippo 50 92 56",
      "river; hippo 56 86 40; +stream 50 107 26; 💦 22 80 16",
      "river; hippo 56 90 44; 🌿 20 92 28",
      "river; hippo 46 92 50; 🐦 60 43 18h",
      "river; hippo 50 90 50h; ✨ 16 46 14; ✨ 84 40 14",
    ],
    "zh-sheep": [
      "glade; sheep 28 78 24; sheep 68 74 22; sheep 52 92 32",
      "glade; sheep 20 90 28; sheep 50 90 28; sheep 80 90 28; 1️⃣ 20 56 12; 2️⃣ 50 56 12; 3️⃣ 80 56 12",
      "glade; sheep 56 88 44; 🌿 18 92 22; 🌿 84 94 16",
      "glade; wolf 74 92 48; sheep 18 80 22; sheep 34 92 26; ❗ 26 52 14",
      "farm; 🏠 78 76 46; sheep 44 82 20h; sheep 26 92 24h; sheep 62 93 24h",
      "glade; wolf 86 66 20<; 💨 72 66 8; sheep 24 92 30; sheep 56 92 32h",
    ],
    "zh-find": [
      "garden; josh-point 40 93 54; 🔍 74 66 22s; ❓ 76 40 14f",
      "day; +highbed 54 92 44; cat 50 72 28",
      "glade; 🌳 50 92 80; 🐦 52 50 20",
      "lounge; +gate 50 92 72; bunny 46 92 34",
      "street; +opencar 50 92 42; dog 52 72 34",
      "street; josh-cheer 34 93 52; dog 68 93 36h; ❤️ 52 34 14f",
    ],
    "zh-morning": [
      "farm; ☀️ 62 36 28; 🐓 38 92 38; 🎵 62 62 12f",
      "glade; ☀️ 58 46 42; ☁️ 20 40 18; 🌳 18 90 40",
      "day; josh-cheer 44 93 56; ⏰ 80 92 22h",
      "day; mom-cheer 46 93 60; ⏰ 84 92 18",
      "kitchen; josh-hold 48 93 58; 🥛 48 76 20",
      "garden; 🏠 32 80 54; josh-cheer 62 93 46; 🎒 88 93 18",
    ],
    "zh-horse": [
      "farm; gpa-stand 24 92 54; horse 66 90 44",
      "farm; horse 50 91 58",
      "farm; horse 56 88 48; 🌿 18 92 24; 🌿 88 94 16",
      "glade; horse 30 68 24<h; horse 62 90 40h; 💨 34 90 14",
      "glade; horse 54 74 46hr-12; 💨 28 90 16",
      "farm; gpa-cheer 38 93 58; horse 78 90 32; ❤️ 14 46 13f",
    ],
    "zh-wind": [
      "glade; 🌬️ 26 52 32; 🍃 60 46 14f; 🍃 78 62 14f; 🌳 72 92 44r8s",
      "glade; 🌷 28 84 28hr10; 🌿 52 86 26hr12; 🌼 76 82 28hr10; 💨 16 52 16<",
      "glade; 🐦 66 46 26fr-14; 💨 28 58 16<; 🌳 24 92 40r8",
      "farm; 🏠 78 76 46; bunnyrun 38 92 28h; 💨 14 88 14<",
      "glade; 🍃 74 46 16f; 🍃 88 34 12f; 🌬️ 84 72 18f<; 🌳 28 92 52",
      "glade; ☀️ 60 48 42; 🌳 20 92 44; 🌷 84 92 20",
    ],
    "zh-flowers": [
      "garden; 🌺 50 92 54; 🌿 18 92 22; 🌿 84 92 22",
      "garden; 🌹 20 92 32; 🌷 40 93 34; +blueflower 63 92 36; +blueflower 84 93 32",
      "garden; 🌺 66 92 44; 🐝 30 56 26f",
      "garden; 🌺 34 92 40; 🦋 68 50 28f; 🌷 84 92 24",
      "garden; 🌷 14 92 28; 🌺 34 93 32; +blueflower 54 92 34; 🌼 72 93 32; 🌹 89 92 30; 🦋 50 40 18f",
    ],
    "zh-stars": [
      "glade:night; ⭐ 16 32 12; ⭐ 36 46 10; 🌟 54 28 16; ⭐ 74 44 12; ⭐ 88 26 10; ⭐ 66 60 8; ⭐ 24 62 8",
      "glade:night; ⭐ 72 34 16; 🌟 48 26 12; cat 36 93 42",
      "glade:night; ⭐ 28 34 16; 🌟 60 26 12; dog 62 93 42",
      "glade:night; ⭐ 76 34 18; 🌟 50 26 12; josh-point 32 93 52",
      "glade:night; 🌟 60 46 36s; josh-oh 24 94 42",
      "glade:night; 🌟 62 50 34s; ❤️ 44 30 12f; josh-cheer 28 93 46",
    ],
    "zh-bee": [
      "garden; 🐝 50 62 40f; ☀️ 84 28 18; 🌼 18 92 22",
      "garden; 🐝 34 56 28f; ❓ 60 42 16f; 🌿 24 92 22; 🌿 76 92 26",
      "garden; 🌼 60 92 54h; 🐝 24 52 24f",
      "woods; 🌳 68 92 80; 🐝 28 52 24f; 💨 10 54 10",
      "woods; 🍯 50 90 44; 🐝 18 56 18f; 🐝 82 52 18f",
      "garden; 🍯 66 92 34; 🐝 34 66 36h; ❤️ 56 36 14f",
    ],
    "zh-fishing": [
      "river; 🐟 30 88 24h; 🐟 68 87 24h<; +stream 50 107 26",
      "river; cat 56 92 54; 💨 18 90 12",
      "river; cat 40 92 48; 🐟 78 56 18f",
      "river; +stream 50 107 26; 🐟 66 56 28hr-30; 💦 66 84 18; cat 22 95 40",
      "river; 🐟 80 86 22; 💦 56 88 18; +stream 50 107 26; cat 20 95 36",
      "river; cat 50 92 52; 💧 40 58 9; 💧 62 60 9",
    ],
    "zh-bus": [
      "street; 🚌 60 84 48; josh-point 20 93 42",
      "street; 🚌 62 82 48; josh-run 28 93 42",
      "street; 🚌 50 82 54; girl-cheer 16 94 38; boy-stand 38 94 40; josh-cheer 62 94 36; gpa-stand 84 94 42",
      "street; 🚌 46 86 50<; 💨 84 84 16",
      "hill; 🚌 56 88 32; josh-cheer 18 94 32; 🏔 62 54 36",
      "street; 🏠 76 76 46; josh-run 44 93 42; 🚌 14 78 20",
    ],
    "zh-hill": [
      "hill; 🏔 50 74 60; ☁️ 24 32 16; ☁️ 78 38 16",
      "hill; 🏔 66 70 48; josh-run 32 93 48",
      "hill; 🏔 66 70 48; dad-stand 44 93 56; josh-run 18 94 38",
      "hill; 🌷 18 92 26; 🌼 40 92 28; 🌿 62 92 26; 🌸 84 92 26; 🦋 56 44 16f",
      "hill; goat 54 90 54",
      "hill; 🏠 74 82 42; josh-run 36 93 46; 🏔 24 56 24",
    ],
    "zh-door": [
      "lounge; 🔔 50 52 34s; 🎵 78 40 14f; josh-oh 24 93 44",
      "lounge; 🚪 66 92 66; josh-run 28 93 46",
      "lounge; +gate 52 92 74; gpa-cheer 48 92 56; josh-cheer 14 94 40",
      "lounge; +gate 52 92 74; gpa-stand 46 92 54; dog 78 94 28",
      "lounge; +gate 24 88 60; dogrun 60 92 34h; 💨 36 92 10",
      "lounge; josh-cheer 38 93 54; dog 70 93 36h; ❤️ 56 34 14f",
    ],
    "zh-listen": [
      "garden:rain; 🏠 50 84 56; 💧 16 54 10; 💧 84 60 10",
      "lounge; 🪟 72 62 34; 🌧 72 54 18; josh-doze 36 93 56",
      "lounge; 🪟 72 62 34; 🌧 72 54 18; dog 36 93 46",
      "lounge; 🪟 72 62 34; 🌧 72 54 18; cat 36 93 46",
      "garden; 🌤️ 60 48 40; +puddle 40 94 10; 🌳 16 90 40",
      "garden; +branch 50 88 24; 🐦 50 73 32h; ☀️ 84 28 18",
    ],
    "zh-summer": [
      "sea; ☀️ 74 34 26; 🏖️ 34 90 40; josh-cheer 74 93 42",
      "sea; ☀️ 50 52 48",
      "sea; josh-run 34 94 44; ⛱ 74 92 46",
      "sea; ⛵ 68 70 26s; josh-point 24 94 44",
      "sea; dogrun 50 66 36hr-14; 💦 24 80 18; 💦 76 80 18",
      "sea; josh-cheer 50 94 56h; 🏐 80 93 16; 🐚 16 94 10",
    ],
    "zh-wolf": [
      "hill; 🏔 50 66 48; wolf 54 90 36",
      "hill; wolf 50 92 48; 💨 78 90 12; 🏔 80 48 18",
      "glade; wolf 74 92 46; sheep 22 88 26; ❓ 76 38 13f",
      "farm; 🏠 80 76 48; sheep 42 92 34h; 💨 12 90 14",
      "hill; 🏔 60 62 44; wolf 60 84 26<; 💨 40 82 10<",
      "farm; sheep 50 91 48h; ❤️ 78 40 14f",
    ],
    "zh-five": [
      "glade; 🌳 50 92 84; 🐦 24 56 15; 🐦 38 44 15; 🐦 53 56 15; 🐦 66 42 15; 🐦 80 56 15",
      "glade; 🌳 44 92 84; 🐦 22 56 15; 🐦 36 44 15; 🐦 50 56 15; 🐦 62 44 15; 🐦 86 34 16f; 💨 72 34 8<",
      "glade; +branch 50 88 22; 🐦 18 74 22; 🐦 39 74 22; 🐦 61 74 22; 🐦 82 74 22",
      "glade; 🌳 30 92 74; 🐦 54 58 15f; 🐦 68 44 15f; 🐦 84 56 15f; 🐦 88 32 15f",
      "glade; 🌳 50 92 84; +nest 50 56 16; 🐦 38 50 13h; 🐦 50 48 13; 🐦 62 50 13h; 🐦 27 62 13; 🐦 73 62 13",
    ],
    "zh-hands": [
      "lounge; mom-cheer 36 93 60; ✋ 72 80 46",
      "lounge; josh-cheer 34 93 50; ✋ 72 72 20",
      "day; ✋ 36 86 58; ✋ 78 86 26",
      "lounge; mom-stand 60 93 60; josh-cheer 30 93 44; ❤️ 40 36 16f",
      "lounge; mom-sit 58 93 54; josh-sit 30 95 38; ❤️ 26 42 14f; ❤️ 84 38 14f",
    ],
    "zh-milk": [
      "farm; cow 56 86 40; cow 22 74 20; 🌿 84 93 16",
      "farm; cow 52 90 50; 🌿 90 93 20",
      "farm; cow 58 82 48; calf 24 93 30; 🥛 44 94 16",
      "kitchen; josh-hold 46 93 58; 🥛 46 77 20",
      "kitchen; 🥛 66 93 42; josh-cheer 30 93 50; ❤️ 48 36 14f",
      "farm; cow 62 88 48; josh-cheer 20 93 42; ❤️ 32 40 14f",
    ],
    "zh-kitten": [
      "glade; 🌳 50 92 84; calico 50 52 26",
      "glade; 🌳 50 92 84; calico 50 52 26; ❗ 74 40 14",
      "glade; +branch 50 88 24; calico 50 72 42; 💧 41 48 8; 💧 60 49 8",
      "glade; 🪜 62 92 60; 🌳 38 92 84; dad-cheer 66 78 46; calico 36 50 22",
      "glade; dad-hold 44 93 58; calico 44 76 24; 🌳 86 88 50",
      "glade; calico 50 92 52h; ❤️ 78 44 14f",
    ],
    "zh-granny": [
      "garden; 🏠 68 80 56; josh-run 24 93 42",
      "garden; 🏠 50 90 80; gma-stand 37 91 40; josh-cheer 80 94 38",
      "lounge; gma-cheer 50 93 62; ✨ 18 48 14",
      "lounge; gma-hold 40 93 60; bunny 72 93 34",
      "garden; bunny 56 92 44; 🌿 26 93 26",
      "lounge; gma-stand 60 93 58; josh-cheer 32 93 44; ❤️ 40 36 16f",
    ],
    "zh-fly": [
      "sky; 🐦 54 48 32fr-14; ☁️ 20 40 18; ☁️ 82 62 16",
      "sky; 🦋 52 52 36f; ☁️ 18 36 18; ☁️ 84 66 16",
      "glade; dog 44 93 44; ❓ 72 48 22f; ☁️ 26 34 16",
      "glade; dogrun 50 64 38hr-14; 💨 28 88 16",
      "glade; dog 50 93 52; ☁️ 20 34 16; ☁️ 80 38 16",
      "glade; 🐦 50 66 40h; +branch 50 84 20; 🎵 80 36 13f",
    ],
    "zh-river": [
      "river; 🏔 24 52 24; 🏔 74 54 28; 🌲 14 86 34",
      "river; 💭 62 50 38f; ⛵ 62 40 16f",
      "river; 🐟 50 88 32h; +stream 50 107 26; 💦 18 86 14",
      "river; 🐟 62 88 28h; 🐟 28 89 20h; 💨 8 78 14<; +stream 50 107 26",
      "sea; 🐟 44 62 24hr-20; 💦 42 82 16; ✨ 78 60 14",
      "sea; 🐳 54 74 44s; ⛵ 14 56 14; 🐟 82 88 12h",
    ],
    "zh-what": [
      "day; +highbed 50 92 52; ❓ 50 90 17",
      "day; +highbed 50 88 52; dog 50 94 30",
      "lounge; 🚪 50 90 68; ❓ 82 56 20f",
      "lounge; +gate 52 92 74; cat 48 92 36",
      "garden:night; ❓ 50 48 24f; 🌳 18 92 44; 🏠 80 86 34",
      "garden:night; 🌙 50 52 38; 🌳 18 92 44; 🏠 80 86 34",
    ],
    "zh-u1": [
      "party; +table 50 94 32; 🎂 50 71 30; josh-cheer 16 94 46; 5️⃣ 82 40 16",
      "lounge; josh-cheer 32 93 50; cat 68 93 38",
      "garden; josh-cheer 32 93 50; dog 68 93 38",
      "garden; josh-cheer 32 93 50; bunny 68 93 38",
      "garden; josh-hold 36 93 54; ❤️ 36 78 13; girl-cheer 72 93 52",
    ],
    "zh-u2": [
      "lounge; boy-stand 60 93 62; josh-point 26 93 44",
      "day; +easel 64 92 60; 🌈 64 66 18; boy-hold 24 93 54; 🖍 38 72 12",
      "garden; girl-cheer 42 93 72; josh-oh 78 93 42",
      "garden; sis-cheer 50 93 38; 🌷 72 93 34; 🌷 28 93 34",
      "garden; 🏠 50 72 46; dad-stand 14 91 42; mom-stand 32 91 40; girl-stand 50 92 36; josh-cheer 66 93 32; sis-stand 80 93 26; boy-stand 92 92 38",
    ],
    "zh-u3": [
      "sky; ☁️ 26 36 22; ☁️ 74 28 26; josh-cheer 50 96 30",
      "sky; ☀️ 54 54 44",
      "sky; ☁️ 22 44 24; ☁️ 60 32 30; ☁️ 80 62 24",
      "garden:night; 🌙 58 50 38; 🌳 18 92 44",
      "garden:night; ⭐ 20 36 16; 🌟 48 28 18; ⭐ 76 38 16; ⭐ 62 56 12; ⭐ 32 58 12; 🌳 86 92 36",
    ],
    "zh-u4": [
      "farm; 🐤 50 92 54",
      "river; 🦆 50 88 40; +stream 50 107 26",
      "farm; 🐤 40 92 42; 💬 72 52 26f; 👋 72 46 12",
      "river; 🦆 40 92 42; 💬 74 50 26f; 👋 74 44 12",
      "farm; 🐤 30 92 34; 🦆 70 92 38; ❤️ 50 48 16f",
    ],
    "zh-u5": [
      "sea; josh-run 28 94 42; dad-stand 54 93 54; sis-cheer 80 94 34",
      "sea; josh-point 30 94 48; 🌊 72 74 32",
      "sea; josh-point 22 94 42; bro-cheer 78 94 38; 🐟 50 76 18h",
      "street:dusk; 🏠 76 76 46; josh-run 50 93 38; dad-stand 28 92 50",
      "sea; josh-cheer 34 94 48h; sis-cheer 66 94 40h; ☀️ 84 30 18",
    ],
    "zh-u6": [
      "kitchen; josh-oh 42 93 56; ☀️ 84 28 16; 🍽 76 93 24",
      "kitchen; +table 50 96 32; 🍚 50 74 26; josh-cheer 18 92 46",
      "kitchen; 🥔 50 90 34; 💨 32 52 13f; 💨 68 50 13f",
      "kitchen; josh-cheer 50 78 50; 🍎 20 93 24; 🍌 44 94 22; 🍇 68 93 26; 🍓 89 93 20",
      "kitchen; josh-cheer 48 93 58; 🥣 78 93 20; ❤️ 74 44 13f",
    ],
    "zh-u7": [
      "street; 🏫 64 80 54; josh-run 24 93 42; 🎒 46 94 14",
      "read; josh-sit 50 93 56; 📖 50 92 24",
      "day; josh-hold 34 93 54; +written 72 90 40; ✏️ 52 70 16",
      "read; boy-hold 28 93 54; 📘 46 76 16; josh-cheer 72 93 46",
      "street; 🏫 60 78 52; josh-cheer 32 93 46h; ❤️ 84 34 14f",
    ],
    "zh-u8": [
      "autumn; goldleaf 24 46 14f; 🍁 58 40 14f; goldleaf 82 56 14f; josh-cheer 50 94 46",
      "sky; goldleaf 28 90 26; goldleaf 72 92 32; goldleaf 50 50 20f; goldleaf 82 40 14f",
      "autumn; 🌬️ 80 46 24<; josh-oh 42 93 56; ❄️ 14 44 12f",
      "lounge; 🚪 58 92 66; ❓ 84 42 18f; josh-oh 24 94 44",
      "lounge; +gate 54 92 74; gpa-cheer 50 92 56; josh-cheer 14 94 40",
    ],
    "zh-r2": [
      "lounge; bro-cheer 58 93 44; josh-point 26 93 50",
      "party; +table 50 94 32; 🎂 50 71 30; bro-cheer 16 94 40; 2️⃣ 82 40 16",
      "garden; bro-cheer 34 93 42; dog 68 93 38",
      "day; +easel 64 92 64; dog 64 68 24; boy-hold 24 93 54",
      "lounge; bro-cheer 50 93 54h; ✨ 18 46 14; ✨ 82 46 14",
    ],
    "zh-r4": [
      "lounge; josh-cheer 30 93 50; blackcat 68 93 40",
      "garden; blackcat 26 93 42; 🌳 72 90 60; 🐦 72 58 18",
      "sky; 🐦 54 48 34fr-14; ☁️ 20 38 18",
      "glade; blackcat 50 74 46hr-10; 💨 28 90 16; ☁️ 20 34 16",
      "glade:night; +nest 54 80 24; 🐦 54 72 28; 💤 78 40 14f; 🌙 18 32 16",
      "night; +quilt 50 95 14; blackcat 50 90 34; 💤 76 50 14f; 🌙 84 26 14",
    ],
    "zh-r6": [
      "garden; ☀️ 80 30 20; +soil 60 94 18; josh-cheer 22 93 42; 🌱 60 80 14; 🌱 76 84 12; 🌱 44 84 12",
      "garden; +soil 50 95 20; dad-stand 24 90 54; josh-stand 78 91 42; 🌱 50 80 18",
      "garden; +soil 60 95 20; 🌱 60 80 18; josh-hold 24 92 46; 💦 48 64 16",
      "garden; ☀️ 56 46 40; +soil 50 95 20; 🌱 50 80 18",
      "garden; +soil 50 96 18; 🌷 28 84 34; 🌷 50 84 38h; 🌷 72 84 34",
      "garden; josh-cheer 50 93 54h; 🌷 16 92 28; 🌷 84 92 28",
    ],
    "zh-r8": [
      "party; +table 50 94 32; 🎂 50 71 32; 🎈 14 60 28s; 🎈 86 60 28s",
      "party; boy-stand 20 93 50; girl-cheer 44 93 48; josh-cheer 70 94 44; 🎁 90 94 18",
      "party; 🍉 50 92 30; josh-cheer 18 93 44; girl-cheer 82 93 46",
      "party; 🍉 50 90 44h; 😋 80 44 16f; ❤️ 20 42 13f",
      "party; josh-cheer 42 93 54; 6️⃣ 76 60 24; 🎈 14 62 28s",
      "party; josh-cheer 50 93 56h; 🎉 18 50 18; 🎈 84 62 28s",
    ],
    "zh-r2b": [
      "lounge; sis-cheer 58 93 44; josh-point 26 93 50",
      "party; +table 50 94 32; 🎂 50 71 30; sis-cheer 16 94 40; 3️⃣ 82 40 16",
      "garden; sis-hold 46 93 46; 🌹 46 76 20; 🌷 14 92 28; 🌼 84 93 26",
      "day; +easel 64 92 64; 🌹 64 68 26; josh-hold 24 93 50",
      "garden; sis-cheer 44 93 48h; 🌹 76 92 32; ❤️ 74 44 14f",
    ],
    "zh-r2c": [
      "day; +easel 66 92 62; girl-hold 26 93 54; 🎨 90 95 14",
      "day; +paper 50 92 56; 🌊 50 82 32",
      "day; +paper 50 92 56; ☁️ 34 66 16; ☁️ 60 58 16; 🌤 74 82 18",
      "day; +paper 60 90 60; josh-stand 60 84 44; josh-point 16 94 38",
      "day; +easel 62 92 66; 🌊 62 69 24; girl-cheer 18 93 48; ❤️ 88 34 13f",
    ],
    "zh-r2d": [
      "party; +table 50 94 32; 🎂 50 71 30; boy-cheer 16 93 52; 7️⃣ 82 40 16",
      "street; 🏎 60 90 24; boy-cheer 22 92 52",
      "street; 🏎 50 86 34; ✨ 18 50 15; ✨ 82 48 15",
      "street; 🏎 66 90 24; josh-cheer 26 93 46; ❤️ 48 44 14f",
      "street; boy-stand 62 93 58; josh-cheer 32 93 44; ❤️ 42 36 15f",
    ],
    "zh-r3b": [
      "river; josh-hold 42 92 56; 🪨 42 74 14",
      "river; 🪨 50 88 42; ✨ 20 50 15; ✨ 80 48 15",
      "river; bro-hold 40 92 46; 🪨 40 79 13; 🪨 74 92 18",
      "river; 🪨 24 90 20; 🪨 52 88 24; 🪨 80 90 20; +stream 50 107 26",
      "river; josh-cheer 34 92 50; 🪨 70 92 28; ❤️ 68 46 14f",
    ],
    "zh-r3c": [
      "hill; 🏠 66 78 34; bunny 34 92 38",
      "glade; 🌳 50 92 84; +nest 50 56 16; 🐦 50 50 18",
      "river; 🐟 52 87 32s; +stream 50 107 26",
      "glade; bunny 32 92 38; 🐦 68 92 26; ❤️ 50 44 14f",
      "glade; 🐦 50 66 40h; +branch 50 84 20; bunny 16 94 22",
    ],
    "zh-r3d": [
      "lounge; sis-cheer 34 93 44; cat 68 93 36; ❤️ 50 38 14f",
      "lounge; josh-cheer 34 93 50; cat 68 93 36; ❤️ 52 36 14f",
      "garden; bro-cheer 34 93 44; dog 68 93 36; ❤️ 50 38 14f",
      "garden; josh-cheer 34 93 50; dog 68 93 36; ❤️ 52 36 14f",
      "garden; 🏠 50 72 46; dad-stand 20 91 44; mom-stand 40 91 42; josh-cheer 58 93 34; sis-stand 74 93 28; bro-stand 88 93 27; ❤️ 86 40 14f",
    ],
    "zh-r4b": [
      "sky; 🐦 54 48 34fr-14; ☁️ 20 38 18; ☁️ 84 62 16",
      "glade; dog 44 93 46; ❓ 74 48 22f; 🐦 26 34 14f",
      "glade; dog 50 93 50; ❌ 78 50 16; ☁️ 22 34 16",
      "glade; dogrun 56 90 42h; 💨 20 90 16",
      "day; +easel 64 92 62; josh-hold 24 93 50; 🖍 38 72 12; 🌈 64 66 20",
      "glade; josh-run 54 93 56h; 💨 18 90 16",
    ],
    "zh-r4c": [
      "glade; yellowbird 50 86 60",
      "glade; yellowbird 34 88 46; 🪶 62 56 18f; 🪶 78 72 18f; 🌈 74 40 22",
      "glade; yellowbird 40 92 66; 👈 76 48 18",
      "glade; 🌳 50 92 84; yellowbird 52 54 26",
      "glade; yellowbird 38 88 46; 💬 74 52 28f; 👋 74 45 13",
    ],
    "zh-r4d": [
      "hill; 🏔 78 56 26; blacksheep 48 88 46",
      "glade; sheep 50 90 46; 🏔 82 50 18",
      "hill; blacksheep 38 90 40; 💬 74 50 26f; 👋 74 44 12",
      "glade; sheep 38 90 40; 💬 74 50 26f; 👋 74 44 12",
      "hill; blacksheep 50 84 38hr10; 💨 18 76 14; 🏔 80 46 16",
      "glade; sheep 34 91 36h; blacksheep 70 91 36; ❤️ 52 44 14f",
    ],
    "zh-r5b": [
      "garden:night; 🌕 56 50 38; ✨ 86 34 12; 🏠 20 86 36",
      "garden:night; josh-point 26 93 50; ⭐ 62 34 16; 🌟 82 48 18; ⭐ 48 24 10",
      "night; bro-bed 50 94 58; 💤 82 36 14f; 🌙 16 28 14",
      "night; bro-stand 40 93 48; 👕 72 92 24; 👖 88 94 20",
      "night; bro-bed 78 90 40; josh-bed 32 95 54; 💤 62 32 14f",
    ],
    "zh-r5c": [
      "garden:rain; 🏠 72 82 46; josh-oh 34 93 48; ☁️ 26 30 18",
      "lounge; josh-rain 50 93 60; ☔ 82 93 28",
      "lounge; josh-rain 34 93 54; bro-rain 66 93 44",
      "garden:rain; +puddle 50 97 12; josh-rain 36 94 50h; bro-rain 66 94 40h; 💦 86 93 13",
      "garden:rain; +puddle 50 96 14; 🦆 50 91 40h; 💦 82 92 13",
      "garden:rain; josh-rain 28 93 48; bro-rain 54 93 38; 🦆 80 93 28; ❤️ 42 34 13f",
    ],
    "zh-r5d": [
      "sea; bro-cheer 48 94 48; ☀️ 82 28 18; 🐚 80 94 10",
      "sea; bro-stand 28 94 46; ❗ 28 42 12; +stones 68 93 18",
      "sea; +stones 50 90 36; ✨ 18 54 14; ✨ 84 52 14",
      "sea; bro-hold 28 94 44; josh-hold 60 94 52; +stones 84 95 14; 🐚 44 95 9",
      "sea; bro-cheer 34 94 44h; josh-cheer 64 94 50h",
    ],
    "zh-r6b": [
      "kitchen; dog 44 93 50; 🥣 78 93 18",
      "kitchen; dog 38 93 46; 🍖 74 50 22f; ❌ 76 54 14",
      "kitchen; josh-point 34 93 54; 🔍 74 68 22s; dog 86 94 24",
      "kitchen; 🍖 50 88 42; 💨 26 48 13f; 💨 76 46 13f",
      "kitchen; dog 40 93 48; 🍖 74 93 26",
      "kitchen; dog 50 93 54h; ❤️ 78 44 14f; ✨ 20 48 13",
    ],
    "zh-r6c": [
      "farm; gpa-hold 34 92 56; +soil 72 94 18; 🌱 72 82 14",
      "garden; +soil 50 92 42; ⚫ 34 80 6; ⚫ 50 75 6; ⚫ 66 80 6; ⚫ 42 88 6; ⚫ 60 87 6",
      "garden; +soil 60 94 26; 🌱 60 78 18; 💦 50 52 20; gpa-stand 18 91 48",
      "farm; 🍉 52 92 44h; 🌿 18 92 22; 🌿 86 92 22",
      "lounge; sis-cheer 50 82 36; 🍉 50 94 26; gpa-sit 18 93 46; josh-cheer 82 94 42",
      "farm; 🍉 66 92 34; josh-cheer 30 93 50; 😋 80 40 15f",
    ],
    "zh-r6d": [
      "kitchen; ☀️ 84 28 16; josh-hold 44 93 58; 🥛 44 77 18",
      "kitchen; +table 50 96 32; 🍚 50 74 26; josh-cheer 18 92 46",
      "lounge; 🌙 84 30 16; 🍎 40 93 20; 🍇 62 93 20; 🍌 84 93 18; josh-cheer 18 93 48",
      "kitchen; josh-cheer 50 78 50; +table 50 96 34; 🍚 16 73 17; 🍲 34 73 17; 🥟 64 73 13; 🍎 80 73 13",
      "kitchen; josh-cheer 50 93 60; ✨ 18 46 13; ✨ 84 46 13",
      "kitchen; mom-stand 60 93 60; josh-cheer 30 93 46; ❤️ 40 36 16f",
    ],
    "zh-r7b": [
      "lounge:dark; 🌙 80 30 16; josh-oh 40 93 52",
      "lounge; 💡 62 44 26; josh-cheer 32 93 50; sis-cheer 78 94 40",
      "lounge; 💡 50 58 44; ✨ 18 40 16; ✨ 82 40 16; ✨ 50 90 14",
      "read; mom-hold 60 93 60; 📘 60 76 16; josh-cheer 26 93 46",
      "read; josh-sit 50 93 56; 📖 50 92 24",
      "read; josh-sit 30 93 46; 📖 30 92 20; sis-cheer 70 93 40; 📕 86 94 16",
    ],
    "zh-r7c": [
      "day; josh-hold 30 93 50; +written 70 90 44; ✏️ 48 70 16",
      "day; ✉️ 50 78 40h; ❤️ 50 66 14; ✨ 16 48 13; ✨ 84 48 13",
      "lounge; gpa-hold 48 93 60; ✉️ 48 78 18",
      "lounge; gpa-cheer 50 93 62; ❤️ 80 42 14f",
      "lounge; gpa-hold 30 93 58; +written 70 90 44; 🖊 50 70 15",
      "lounge; gpa-stand 62 93 58; josh-cheer 32 93 44; ❤️ 42 36 16f",
    ],
    "zh-r7d": [
      "read; josh-hold 46 93 58; 📘 46 77 20",
      "read; +openbook 50 92 52; 🌊 34 78 24; ⛵ 66 76 22",
      "read; +openbook 50 92 52; ⭐ 32 74 14; 🌟 66 64 16; 🪐 66 82 14; 🌙 34 56 12",
      "read; josh-sit 30 93 48; girl-sit 70 93 50; 📖 50 95 18",
      "read; josh-cheer 32 93 50; 📘 70 92 34; ✨ 86 46 13",
    ],
    "zh-r8b": [
      "lounge; 🚪 52 92 68; ❓ 82 50 20f; josh-oh 18 94 42",
      "lounge; 🚪 58 92 66; 🐤 20 48 20f; ❓ 34 44 14f; josh-oh 20 94 38",
      "garden; 🐤 50 92 46; ❌ 80 50 16",
      "lounge; 🚪 58 92 66; 🦆 20 48 20f; ❓ 34 44 14f; josh-oh 20 94 38",
      "garden; 🦆 50 92 46; ❌ 82 48 16",
      "lounge; +gate 52 92 74; bro-cheer 48 92 42; josh-cheer 14 94 42",
    ],
    "zh-r8c": [
      "autumn; josh-cheer 48 94 52; goldleaf 20 44 15f; goldleaf 82 50 15f",
      "sky; goldleaf 50 88 56s; ✨ 18 46 14; ✨ 84 46 14",
      "sky; goldleaf 24 40 18f; goldleaf 50 58 18f; goldleaf 74 44 18f; goldleaf 36 80 16f; goldleaf 80 82 16f",
      "autumn; josh-point 26 94 48; sis-cheer 78 94 38; goldleaf 48 95 12; goldleaf 60 88 12",
      "autumn; josh-hold 34 94 48; goldleaf 34 78 16; mom-cheer 70 93 58",
      "autumn; mom-hold 48 93 60; goldleaf 48 77 16; ❤️ 78 42 15f",
    ],
    "zh-r8d": [
      "snow:snowing; josh-oh 46 93 56; ❄️ 16 50 14f; ❄️ 80 46 14f",
      "lounge; 🪟 28 60 34; ❄️ 28 54 15; josh-cheer 50 93 48; sis-cheer 80 94 38",
      "lounge; +hearth 50 90 62; josh-cheer 16 94 40",
      "kitchen; gma-hold 42 93 60; 🍲 42 77 17; 🥘 80 93 18",
      "kitchen; 🍚 50 90 42; 💨 34 50 14f; 💨 66 48 14f",
      "lounge; +hearth 66 88 50; gma-sit 22 92 46; josh-cheer 44 95 38; sis-cheer 88 95 32",
    ],
  };

  // "street:night; 🚌 60 82 40<; …" -> { place, sky, items: [{ what, x, y, h, turned, tip, faint, move }] }
  function parse(line) {
    const [at, ...rest] = String(line).split(";").map((x) => x.trim()).filter(Boolean);
    const [place, sky] = at.split(":");
    const items = rest.map((t) => {
      const [what, x, y, how] = t.split(/\s+/), m = /^([\d.]+)(.*)$/.exec(how || "") || [0, NaN, ""], q = m[2];
      const num = (k) => { const f = new RegExp(k + "(-?\\d+)").exec(q); return f ? +f[1] : null; };
      return { what: what.replace(/\uFE0F/g, ""), x: +x, y: +y, h: +m[1], turned: q.indexOf("<") >= 0, tip: num("r") || 0, faint: num("a"), move: (/[hsf]/.exec(q.replace(/[ra]-?\d+/g, "")) || [""])[0] };
    });
    return { place, sky: sky || "", items };
  }
  // Where a thing's frame goes so that its ink is h tall with its feet at x, y (hundredths of the square).
  const SHAPE = { cast: [360, 440], props: [480, 400], beasts: [400, 400] };
  function frameOf(it) {
    const k = (global.StoryInk || {})[it.what];
    if (!k) return null;
    const [w, h] = SHAPE[k[0]] || [1, 1], tall = it.h / ((k[5] - k[3]) / 100), wide = tall * w / h;
    return { sheet: k[0], frame: k[1], left: it.x - wide * (k[2] + k[4]) / 200, top: it.y - tall * k[5] / 100, width: wide, height: tall, feet: [(k[2] + k[4]) / 2, k[5]],
      ink: [it.x - wide * (k[4] - k[2]) / 200, it.y - it.h, it.x + wide * (k[4] - k[2]) / 200, it.y] };
  }
  // Every picture a page needs: its place, and the sheet of everything that stands in it.
  function sheets(line) {
    const s = parse(line);
    return [...new Set([PLACES[s.place][0], ...s.items.map((it) => ((global.StoryInk || {})[it.what] || [])[0]).filter(Boolean)])];
  }
  // The next page's pictures, fetched while he reads this one.
  const ready = (line) => { if (line) sheets(line).forEach((id) => global.JoshToys.load(id, () => {})); };
  // The scene, put into `box`: the place fills it, and what stands in it keeps to a square at its foot.
  // `lost` is called if one of its pictures will never come, so the page can show its old one.
  function draw(box, line, lost) {
    const T = global.JoshToys, doc = global.document, s = parse(line), at = PLACES[s.place];
    box.textContent = "";
    const div = (c, up) => { const e = doc.createElement("span"); e.className = c; (up || box).appendChild(e); return e; };
    const back = div("sc__place");
    box.dataset.place = s.place;
    let told = false;
    sheets(line).forEach((id) => T.load(id, (ok) => { if (!ok && !told && back.parentNode === box) { told = true; if (lost) lost(); } }));
    T.load(at[0], (ok) => {
      if (!ok || back.parentNode !== box) return;
      const img = T.picture(at[0]);
      if (at.length > 1) img.style.top = -(at[1] * img.naturalHeight / img.naturalWidth * 100).toFixed(2) + "%";
      back.appendChild(img);
    });
    if (s.sky) div("sc__sky sc__sky--" + s.sky);
    const set = div("sc__set");
    s.items.forEach((it, n) => {
      const f = frameOf(it);
      if (!f) return;
      const e = div("sc__it" + (it.move ? " sc__it--" + it.move : ""), set), foot = f.feet[0] + "% " + f.feet[1] + "%";
      e.dataset.what = it.what;
      e.style.cssText = "left:" + f.left.toFixed(2) + "%;top:" + f.top.toFixed(2) + "%;width:" + f.width.toFixed(2) + "%;" + (it.faint === null ? "" : "opacity:" + it.faint / 100 + ";") + "transform-origin:" + foot + ";animation-delay:-" + (n * 0.37).toFixed(2) + "s";
      const inner = div("sc__pic", e);
      if (it.turned || it.tip) { inner.style.transformOrigin = foot; inner.style.transform = (it.tip ? "rotate(" + it.tip + "deg) " : "") + (it.turned ? "scaleX(-1)" : ""); }
      inner.innerHTML = T.cover(f.sheet, f.frame, "", true);
    });
  }
  // The square's side, whatever shape the page's picture is on this phone.
  function fit(box) {
    const w = box.clientWidth, h = box.clientHeight;
    box.style.setProperty("--sc-in", Math.min(w, h) + "px"); box.style.setProperty("--sc-out", Math.max(w, h) + "px");
  }
  global.StoryScenes = { CAST, PROPS, BEASTS, PLACES, SKIES, EN, ZH, parse, frameOf, sheets, ready, draw, fit };
  if (typeof module !== "undefined" && module.exports) module.exports = global.StoryScenes;
})(typeof window !== "undefined" ? window : globalThis);
