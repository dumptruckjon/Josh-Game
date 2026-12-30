// 🔍 Seek & Find — ALL content for the look-and-find world: the things that
// can be in a picture, the places, and every line the world says. The engine
// (seek-logic.js) lays a place out from this; nothing here runs. Dual export,
// so the node tests read exactly what the page reads.
//
// The genre (a big busy picture and a list of things to spot in it) is old and
// generic; nothing here borrows a book's character, look or name. The one who
// hides in every picture is JOSH'S OWN BUDDY (JoshBuddy), so the hidden friend
// is the one he picked.
//
// Every thing is a picture of our own, modelled and rendered (tools/seek-people.py, and
// the sheets the games use), put on one sheet a place by tools/seek-sheets.py. `art` is
// the emoji that stands in for it if its sheet is late; a person's has one of TONES
// added by the layout, and somebody in a crowd a shirt.

(function (global) {
  "use strict";

  // The world's width, in layout units. Every place is this wide and as tall
  // as it says; the screen scales the whole picture to its width, so a place
  // is the SAME picture on every device and only scrolls further on a phone.
  const W = 540;
  // Things are drawn at SCALE of their kind's size, and a zone holds DENSE
  // times its `n`: small things, many of them (seek-logic.js).
  const SCALE = 0.7, DENSE = 1.9;

  // Skin tones a person can wear.
  const TONES = ["🏻", "🏽", "🏿"];

  // ---- Every kind of thing a picture can hold ------------------------------
  // art   the emoji it is
  // say   what the voice calls ONE of them ("Find the duck!")
  // many  what it calls several ("Find 3 ducks!"); only kinds that can be COUNTED
  // size  how big it is drawn, in layout units (a ladybug is small, a tree big)
  // group things a child would call by the same name; a picture that asks for
  //       one never holds another of its group (default: the kind itself)
  // tone  a person: the layout picks a skin tone
  // prop  big scenery: never asked for, may hide the buddy, never covers a find
  // sky   floats: no shadow under it
  // reads letters or a clock face on it: never drawn turned round, or they read backwards
  const K = (art, say, size, more) => Object.assign({ art, say, size }, more || {});
  const KINDS = {
    // in the air
    balloon: K("🎈", "balloon", 78, { many: "balloons", sky: true }),
    kite: K("🪁", "kite", 92, { sky: true }),
    bird: K("🐦", "bird", 74, { many: "birds", sky: true }),
    butterfly: K("🦋", "butterfly", 70, { many: "butterflies", sky: true }),
    airplane: K("✈️", "airplane", 104, { sky: true, group: "plane" }),
    helicopter: K("🚁", "helicopter", 100, { sky: true }),
    cloud: K("☁️", "cloud", 120, { sky: true }),
    sun: K("🌞", "sun", 130, { sky: true, prop: true }),
    honeybee: K("🐝", "bee", 62, { many: "bees" }),
    // trees and big scenery
    tree: K("🌳", "tree", 190, { prop: true }),
    pine: K("🌲", "pine tree", 190, { prop: true }),
    palm: K("🌴", "palm tree", 200, { prop: true }),
    umbrella: K("⛱️", "beach umbrella", 170, { prop: true }),
    hut: K("🛖", "hut", 190, { prop: true }),
    house: K("🏠", "house", 200, { prop: true }),
    office: K("🏢", "office building", 210, { prop: true }),
    store: K("🏪", "shop", 200, { prop: true }),
    hospital: K("🏥", "hospital", 210, { prop: true }),
    school: K("🏫", "school", 210, { prop: true }),
    postoffice: K("🏤", "post office", 200, { prop: true }),
    fountain: K("⛲", "fountain", 170, { prop: true }),
    rock: K("🪨", "rock", 110, { prop: true }),
    // little animals
    duck: K("🦆", "duck", 84, { many: "ducks", swim: true }),
    swan: K("🦢", "swan", 96, { many: "swans", swim: true }),
    frog: K("🐸", "frog", 74, { many: "frogs" }),
    turtle: K("🐢", "turtle", 84, { many: "turtles" }),
    fish: K("🐠", "fish", 76, { many: "fish", swim: true }),
    owl: K("🦉", "owl", 80),
    chipmunk: K("🐿️", "chipmunk", 76),
    hedgehog: K("🦔", "hedgehog", 74),
    rabbit: K("🐇", "bunny", 80, { many: "bunnies" }),
    mouse: K("🐀", "mouse", 66, { many: "mice" }),
    snail: K("🐌", "snail", 64, { many: "snails" }),
    ladybug: K("🐞", "ladybug", 60, { many: "ladybugs" }),
    caterpillar: K("🐛", "caterpillar", 66),
    dog: K("🐕", "dog", 96),
    cat: K("🐈", "cat", 90),
    crab: K("🦀", "crab", 74, { many: "crabs" }),
    shell: K("🐚", "shell", 62, { many: "shells" }),
    octopus: K("🐙", "octopus", 90, { swim: true }),
    dolphin: K("🐬", "dolphin", 104, { swim: true }),
    whale: K("🐳", "whale", 130, { swim: true }),
    shark: K("🦈", "shark", 120, { swim: true }),
    // farm animals
    cow: K("🐄", "cow", 120, { many: "cows" }),
    pig: K("🐖", "pig", 104, { many: "pigs" }),
    sheep: K("🐑", "sheep", 104, { many: "sheep" }),
    goat: K("🐐", "goat", 100),
    horse: K("🐎", "horse", 124),
    chicken: K("🐔", "chicken", 82, { many: "chickens", group: "chicken" }),
    rooster: K("🐓", "rooster", 88, { group: "chicken" }),
    chick: K("🐣", "chick", 66, { many: "chicks" }),
    // zoo animals
    lion: K("🦁", "lion", 118),
    tiger: K("🐅", "tiger", 118),
    elephant: K("🐘", "elephant", 150),
    giraffe: K("🦒", "giraffe", 150, { many: "giraffes" }),
    zebra: K("🦓", "zebra", 124, { many: "zebras" }),
    rhino: K("🦏", "rhino", 138),
    camel: K("🐫", "camel", 134),
    monkey: K("🐒", "monkey", 96, { many: "monkeys" }),
    gorilla: K("🦍", "gorilla", 120),
    parrot: K("🦜", "parrot", 84, { many: "parrots" }),
    peacock: K("🦚", "peacock", 120),
    snake: K("🐍", "snake", 100),
    sloth: K("🦥", "sloth", 96),
    hippo: K("🦛", "hippo", 138),
    crocodile: K("🐊", "crocodile", 138),
    flamingo: K("🦩", "flamingo", 104, { many: "flamingos" }),
    penguin: K("🐧", "penguin", 90, { many: "penguins" }),
    polarbear: K("🐻‍❄️", "polar bear", 130),
    seal: K("🦭", "seal", 110),
    // flowers and food
    tulip: K("🌷", "tulip", 70, { many: "tulips" }),
    sunflower: K("🌻", "sunflower", 96, { many: "sunflowers" }),
    hibiscus: K("🌺", "pink flower", 72),
    rose: K("🌹", "rose", 70, { many: "roses" }),
    mushroom: K("🍄", "mushroom", 66, { many: "mushrooms" }),
    corn: K("🌽", "corn", 80, { many: "corn cobs" }),
    carrot: K("🥕", "carrot", 72, { many: "carrots" }),
    watermelon: K("🍉", "watermelon", 82),
    coconut: K("🥥", "coconut", 72),
    icecream: K("🍦", "ice cream", 76),
    shavedice: K("🍧", "snow cone", 78),
    // toys and things
    ball: K("⚽", "soccer ball", 72, { many: "soccer balls" }),
    volleyball: K("🏐", "beach ball", 74),
    teddy: K("🧸", "teddy bear", 84),
    scooter: K("🛴", "scooter", 92),
    sunglasses: K("🕶️", "sunglasses", 70),
    sandal: K("🩴", "flip-flop", 66),
    bucket: K("🪣", "bucket", 72, { many: "buckets" }),
    postbox: K("📮", "mailbox", 90),
    trafficlight: K("🚦", "traffic light", 110, { prop: true }),
    sign: K("🚧", "road sign", 92, { many: "road signs" }),
    telescope: K("🔭", "telescope", 100),
    // things that go
    car: K("🚗", "car", 124, { many: "cars" }),
    taxi: K("🚕", "taxi", 124, { many: "taxis" }),
    bus: K("🚌", "bus", 150),
    policecar: K("🚓", "police car", 124),
    fireengine: K("🚒", "fire engine", 150),
    ambulance: K("🚑", "ambulance", 140),
    truck: K("🚚", "truck", 140, { group: "truck" }),
    motorscooter: K("🛵", "motorbike", 110),
    tractor: K("🚜", "tractor", 140),
    sailboat: K("⛵", "sailboat", 120, { many: "sailboats" }),
    speedboat: K("🚤", "speedboat", 120),
    // space
    planet: K("🪐", "planet", 130, { sky: true }),
    comet: K("☄️", "comet", 100, { sky: true }),
    star: K("⭐", "star", 62, { many: "stars", sky: true }),
    moon: K("🌙", "moon", 100, { sky: true }),
    satellite: K("🛰️", "satellite", 110, { sky: true }),
    ufo: K("🛸", "flying saucer", 120, { sky: true }),
    rocket: K("🚀", "rocket", 130),
    alien: K("👽", "alien", 84, { many: "aliens" }),
    monster: K("👾", "space monster", 84),
    robot: K("🤖", "robot", 92),
    // under the sea
    jellyfish: K("🎐", "jellyfish", 84, { many: "jellyfish", swim: true }),
    squid: K("🦑", "squid", 96, { swim: true }),
    lobster: K("🦞", "lobster", 90),
    shrimp: K("🦐", "shrimp", 66, { many: "shrimp", swim: true }),
    blowfish: K("🐡", "pufferfish", 84, { swim: true }),
    coral: K("🌿", "coral", 150, { prop: true }),
    oyster: K("🦪", "oyster", 72, { many: "oysters" }),
    // snow
    snowman: K("⛄", "snowman", 170, { prop: true }),
    sled: K("🛷", "sled", 96),
    skier: K("⛷️", "skier", 116),
    skate: K("⛸️", "ice skate", 72, { many: "ice skates" }),
    scarf: K("🧣", "scarf", 76),
    gloves: K("🧤", "gloves", 72),
    snowflake: K("❄️", "snowflake", 58, { many: "snowflakes", sky: true }),
    deer: K("🦌", "deer", 124),
    fox: K("🦊", "fox", 96),
    cocoa: K("☕", "hot cocoa", 70),
    mountain: K("🏔️", "mountain", 230, { prop: true }),
    // a party
    cake: K("🎂", "birthday cake", 108),
    gift: K("🎁", "present", 82, { many: "presents" }),
    popper: K("🎉", "party popper", 74),
    confetti: K("🎊", "confetti ball", 80),
    cupcake: K("🧁", "cupcake", 70, { many: "cupcakes" }),
    lollipop: K("🍭", "lollipop", 68, { many: "lollipops" }),
    candy: K("🍬", "candy", 64),
    pinata: K("🪅", "piñata", 112),
    cookie: K("🍪", "cookie", 66, { many: "cookies" }),
    doughnut: K("🍩", "doughnut", 70, { many: "doughnuts" }),
    pizza: K("🍕", "pizza", 78),
    partytent: K("🎪", "party tent", 220, { prop: true }),
    // dinosaurs
    longneck: K("🦕", "long-neck dinosaur", 176),
    trex: K("🦖", "T. rex", 156),
    volcano: K("🌋", "volcano", 230, { prop: true }),
    egg: K("🥚", "egg", 62, { many: "eggs" }),
    mammoth: K("🦣", "mammoth", 156),
    dodo: K("🦤", "dodo", 92),
    lizard: K("🦎", "lizard", 80, { many: "lizards" }),
    // the market
    apple: K("🍎", "apple", 64, { many: "apples" }),
    banana: K("🍌", "banana", 68, { many: "bananas" }),
    grapes: K("🍇", "grapes", 72),
    strawberry: K("🍓", "strawberry", 60, { many: "strawberries" }),
    bread: K("🍞", "bread", 76),
    cheese: K("🧀", "cheese", 70),
    pineapple: K("🍍", "pineapple", 88),
    broccoli: K("🥦", "broccoli", 72),
    tomato: K("🍅", "tomato", 64, { many: "tomatoes" }),
    eggplant: K("🍆", "eggplant", 72),
    lemon: K("🍋", "lemon", 62, { many: "lemons" }),
    cherries: K("🍒", "cherries", 66),
    cart: K("🛒", "shopping cart", 108),
    basket: K("🧺", "basket", 82),
    // the toy room
    yoyo: K("🪀", "yo-yo", 68),
    puzzle: K("🧩", "puzzle piece", 66, { many: "puzzle pieces" }),
    die: K("🎲", "dice", 62, { many: "dice" }),
    dolls: K("🪆", "nesting dolls", 86),
    books: K("📚", "books", 86),
    drum: K("🥁", "drum", 86),
    guitar: K("🎸", "guitar", 106),
    trumpet: K("🎺", "trumpet", 94),
    wand: K("🪄", "magic wand", 80),
    crayon: K("🖍️", "crayon", 66, { many: "crayons" }),
    skateboard: K("🛹", "skateboard", 98),
    joystick: K("🕹️", "joystick", 78),
    bed: K("🛏️", "bed", 210, { prop: true }),
    couch: K("🛋️", "couch", 210, { prop: true }),
    // camping
    tent: K("⛺", "tent", 200, { prop: true }),
    campfire: K("🔥", "campfire", 80),
    bear: K("🐻", "bear", 132),
    raccoon: K("🦝", "raccoon", 92),
    bat: K("🦇", "bat", 74, { many: "bats", sky: true }),
    canoe: K("🛶", "canoe", 132),
    fishingrod: K("🎣", "fishing rod", 92),
    flashlight: K("🔦", "flashlight", 72),
    backpack: K("🎒", "backpack", 82),
    // a castle
    castle: K("🏰", "castle", 250, { prop: true }),
    dragon: K("🐉", "dragon", 156),
    unicorn: K("🦄", "unicorn", 124),
    crown: K("👑", "crown", 72),
    crystal: K("🔮", "crystal ball", 78),
    rainbow: K("🌈", "rainbow", 160, { sky: true }),
    // the bug garden
    ant: K("🐜", "ant", 54, { many: "ants" }),
    beetle: K("🪲", "beetle", 62),
    cricket: K("🦗", "cricket", 66),
    spider: K("🕷️", "spider", 66),
    web: K("🕸️", "spider web", 160, { prop: true }),
    worm: K("🪱", "worm", 62, { many: "worms" }),
    blossom: K("🌼", "yellow flower", 66, { many: "yellow flowers" }),
    cherryblossom: K("🌸", "cherry blossom", 66),
    plant: K("🪴", "potted plant", 150, { prop: true }),
    // the airport
    smallplane: K("🛩️", "little plane", 122, { many: "little planes", group: "plane" }),
    takeoff: K("🛫", "plane taking off", 110, { sky: true, group: "plane" }),
    suitcase: K("🧳", "suitcase", 84, { many: "suitcases" }),
    hotel: K("🏨", "hotel", 210, { prop: true }),
    // the building site
    construction: K("🏗️", "building", 220, { prop: true }),
    lorry: K("🚛", "big truck", 156, { group: "truck" }),
    brick: K("🧱", "brick", 64, { many: "bricks" }),
    hammer: K("🔨", "hammer", 72, { many: "hammers" }),
    wrench: K("🔧", "wrench", 72),
    pick: K("⛏️", "pickaxe", 78),
    ladder: K("🪜", "ladder", 104),
    toolbox: K("🧰", "toolbox", 82),
    logs: K("🪵", "logs", 84),
    // the train station
    station: K("🚉", "train station", 220, { prop: true }),
    steamtrain: K("🚂", "steam train", 150),
    traincar: K("🚃", "train car", 140, { many: "train cars" }),
    fasttrain: K("🚅", "fast train", 156),
    tram: K("🚋", "tram", 140),
    mountaintrain: K("🚞", "mountain train", 132),
    ticket: K("🎫", "ticket", 66, { many: "tickets" }),
    clock: K("⏰", "clock", 74, { reads: true }),
    // people (the layout picks a skin tone for each)
    biker: K("🚴", "person on a bike", 118, { tone: true }),
    runner: K("🏃", "runner", 104, { tone: true }),
    walker: K("🚶", "person walking", 104, { tone: true }),
    stander: K("🧍", "person standing", 104, { tone: true }),
    friends: K("👫", "friends holding hands", 116, { tone: true }),
    wheelchair: K("🧑‍🦽", "person in a wheelchair", 112, { tone: true }),
    cartwheel: K("🤸", "cartwheel kid", 104, { tone: true }),
    juggler: K("🤹", "juggler", 110, { tone: true }),
    swimmer: K("🏊", "swimmer", 110, { tone: true }),
    surfer: K("🏄", "surfer", 120, { tone: true }),
    rower: K("🚣", "rowing boat", 124, { tone: true }),
    cook: K("🧑‍🍳", "cook", 104, { tone: true }),
    firefighter: K("🧑‍🚒", "firefighter", 104, { tone: true }),
    police: K("👮", "police officer", 104, { tone: true }),
    builder: K("👷", "builder", 104, { tone: true, many: "builders" }),
    doctor: K("🧑‍⚕️", "doctor", 104, { tone: true }),
    teacher: K("🧑‍🏫", "teacher", 104, { tone: true, reads: true }),
    farmer: K("🧑‍🌾", "farmer", 104, { tone: true }),
    astronaut: K("🧑‍🚀", "astronaut", 108, { tone: true, many: "astronauts" }),
    artist: K("🧑‍🎨", "painter", 104, { tone: true }),
    mermaid: K("🧜", "mermaid", 112, { tone: true, swim: true }),
    snowboarder: K("🏂", "snowboarder", 116, { tone: true }),
    prince: K("🤴", "prince", 106, { tone: true }),
    princess: K("👸", "princess", 106, { tone: true }),
    fairy: K("🧚", "fairy", 98, { tone: true, many: "fairies" }),
    wizard: K("🧙", "wizard", 106, { tone: true }),
    elf: K("🧝", "elf", 104, { tone: true }),
    pilot: K("🧑‍✈️", "pilot", 104, { tone: true }),
  };

  // ---- The places ----------------------------------------------------------
  // h      how tall the picture is, in layout units
  // door   the picture on its door (a KINDS id)
  // ground the floor of the picture: shapes drawn behind everything —
  //        ["rect", x, y, w, h, fill] · ["ellipse", cx, cy, rx, ry, fill] ·
  //        ["path", d, stroke, width] (a band: a road, a winding path)
  // marks  little ground marks scattered over a rect, drawn per place from its
  //        seed: ["tufts"|"waves"|"dots"|"stars"|"craters"|"stripes", x, y, w, h, colour, n]
  // zones  where things stand: rect [x, y, w, h] (oval: true keeps them inside
  //        the oval), n fillers, and the kinds (with weights) that live there.
  //        A zone's `props` are big scenery laid first, in a loose row, or all
  //        standing on one line (`street`).
  // rebuilt  how often this place was laid out again; each time drops the
  //        half-found pictures of it (and only it) saved before
  // hide   the props the buddy may peek out from behind
  // finds  the kinds the list may ask for: one of each, or (`count`) several
  const PLACES = [
    // (`top`: the colour along the top edge of its 3D ground, assets/toys/sg-park.webp: a test holds it to that)
    {
      id: "park", name: "Busy Park", door: "tree", h: 2300, sky: "#bfe6ff", top: "#a5d8fb",
      ground: [
        ["rect", 0, 0, 540, 470, "#c4e8ff"],
        ["cloud", 40, 120, 1], ["cloud", 330, 70, 0.8], ["cloud", 200, 230, 0.7],
        ["skyline", 400, "#a9c4dc"],
        ["hills", 370, "#9fd17d", "#8cc96b"],
        ["lawn", 0, 450, 540, 1850, "#92d070", "#9cd67a"],
        ["hedge", 0, 760, 200, 40], ["hedge", 340, 760, 200, 40],
        ["tree", 40, 470, 0.7], ["tree", 500, 480, 0.7], ["tree", 270, 455, 0.55, "#5aa84d"],
        ["pond", 270, 1000, 222, 150],
        ["bridge", 248, 1130, 44, 70], ["string", 322, 1152, 352, 1090, "#4a4a4a"],
        ["walk", "M -20 1270 C 140 1340 380 1230 560 1340", 52],
        ["walk", "M 270 1200 C 230 1500 330 1600 250 1830", 44],
        ["bench", 90, 1250], ["bench", 450, 1250], ["bench", 190, 1560], ["lamp", 40, 1330], ["lamp", 500, 1330], ["lamp", 330, 1700], ["bin", 140, 1330],
        ["blanket", 360, 1430, 120, 74, "#e85050"], ["blanket", 40, 1640, 110, 70, "#3f7dd8"],
        ["sandpit", 380, 1580, 130, 90], ["slide", 70, 1470], ["swings", 440, 1760],
        ["fence", 0, 1880, 540, "#f3ead8"],
        ["bed", 30, 1930, 140, 90], ["bed", 210, 1930, 120, 90], ["bed", 370, 1930, 140, 90],
        ["bush", 70, 2120, 1], ["bush", 270, 2100, 1.2], ["bush", 470, 2130, 1],
        ["bed", 120, 2190, 300, 70],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 340], n: 8, kinds: { balloon: 3, kite: 2, bird: 3, butterfly: 2, airplane: 1, cloud: 2 }, fixed: ["sun"] },
        { id: "trees", rect: [0, 430, 540, 330], n: 7, props: ["tree", "pine", "tree", "pine", "tree"], kinds: { owl: 2, chipmunk: 2, bird: 2, butterfly: 1, honeybee: 1 } },
        { id: "pond", rect: [100, 890, 340, 220], oval: true, n: 5, kinds: { duck: 3, swan: 2, frog: 2, turtle: 2, fish: 2 },
          at: [["rower", 180, 960], ["fishingrod", 300, 1176], ["stander", 278, 1190]] },
        { id: "meadow", rect: [0, 1200, 540, 640], n: 18, kinds: { dog: 2, cat: 2, rabbit: 2, ball: 2, teddy: 1, icecream: 2, biker: 2, runner: 2, stander: 2, cartwheel: 1, juggler: 1, scooter: 1, hedgehog: 1, kite: 1 },
          at: [["friends", 420, 1460], ["runner", 210, 1700], ["ball", 250, 1724], ["stander", 92, 1668]] },
        { id: "flowers", rect: [0, 1900, 540, 380], n: 18, kinds: { tulip: 4, sunflower: 2, hibiscus: 2, rose: 2, mushroom: 2, ladybug: 2, honeybee: 2, snail: 2, butterfly: 2, caterpillar: 1 } },
      ],
      hide: ["tree", "pine"],
      finds: { owl: 1, chipmunk: 1, swan: 1, turtle: 1, frog: 1, dog: 1, cat: 1, teddy: 1, icecream: 1, biker: 1, juggler: 1, cartwheel: 1, scooter: 1, hedgehog: 1, kite: 1, airplane: 1, snail: 1, mushroom: 1, caterpillar: 1, rose: 1,
        balloon: "count", duck: "count", ladybug: "count", tulip: "count", butterfly: "count" },
    },
    {
      id: "beach", name: "Beach Day", door: "umbrella", h: 2300, sky: "#bfe6ff", top: "#97d5f8",
      ground: [
        ["rect", 0, 0, 540, 400, "#c8ebff"],
        ["cloud", 60, 110, 1], ["cloud", 360, 60, 0.8], ["cloud", 240, 250, 0.6],
        ["water", 0, 400, 540, 720, "#3aa2dc", "rgba(255,255,255,.08)"],
        ["rect", 0, 400, 540, 30, "#2f8ec8"],
        ["bridge", 440, 760, 70, 26], ["rect", 450, 786, 8, 40, "#6e4423"], ["rect", 492, 786, 8, 40, "#6e4423"],
        ["field", 0, 1110, 540, 1190, "#f2dc9e", "#d8b86e", 420],
        ["rect", 0, 1110, 540, 140, "#e3c788"],
        ["shore", 1118],
        ["rocks", 10, 1170, 120, 70, "#a79f90"], ["rocks", 420, 1190, 110, 60, "#a79f90"],
        ["blanket", 60, 1560, 100, 60, "#ff7ab0"], ["blanket", 360, 1700, 110, 64, "#3f7dd8"], ["blanket", 180, 1960, 100, 60, "#ffcc33"], ["blanket", 400, 2120, 100, 60, "#4bb36a"],
        ["bush", 30, 2260, 0.8], ["bush", 510, 2250, 0.8],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 340], n: 7, kinds: { bird: 3, kite: 2, airplane: 1, helicopter: 1, cloud: 2, balloon: 1 }, fixed: ["sun"] },
        { id: "sea", rect: [0, 430, 540, 660], n: 17, kinds: { sailboat: 3, speedboat: 1, whale: 1, dolphin: 2, fish: 3, octopus: 1, swimmer: 2, surfer: 2, turtle: 1, shark: 1, rower: 1 } },
        { id: "shore", rect: [0, 1140, 540, 320], n: 12, kinds: { crab: 3, shell: 3, bucket: 2, stander: 2, dog: 1, seal: 1, volleyball: 1 } },
        { id: "sand", rect: [0, 1480, 540, 800], n: 20, props: ["umbrella", "palm", "umbrella", "palm"], kinds: { umbrella: 1, volleyball: 2, shavedice: 2, watermelon: 1, coconut: 2, sunglasses: 2, sandal: 2, bucket: 1, stander: 2, walker: 2, friends: 1, crab: 1, shell: 1 } },
      ],
      hide: ["umbrella", "palm"],
      finds: { helicopter: 1, speedboat: 1, whale: 1, octopus: 1, turtle: 1, shark: 1, surfer: 1, rower: 1, seal: 1, dog: 1, volleyball: 1, watermelon: 1, sunglasses: 1, sandal: 1, friends: 1, shavedice: 1,
        crab: "count", shell: "count", sailboat: "count", fish: "count", bucket: "count" },
    },
    {
      id: "farm", name: "Farm Day", door: "tractor", h: 2300, sky: "#c2e6ff", top: "#a6dafa",
      ground: [
        ["rect", 0, 0, 540, 380, "#c9eaff"],
        ["cloud", 50, 90, 0.9], ["cloud", 330, 140, 0.8],
        ["hills", 300, "#b4dc8a", "#a6d47a"],
        ["lawn", 0, 380, 540, 680, "#a6d47a", "#b0da84"],
        ["walk", "M 270 380 C 250 600 300 800 270 1060", 40, "#e3cf9d"],
        ["fence", 0, 1056, 540, "#f3ead8"],
        ["field", 0, 1060, 540, 520, "#b98a55", "#9c6f3f", 120],
        ["rect", 0, 1090, 540, 10, "#9c6f3f"], ["rect", 0, 1190, 540, 10, "#9c6f3f"], ["rect", 0, 1290, 540, 10, "#9c6f3f"], ["rect", 0, 1390, 540, 10, "#9c6f3f"], ["rect", 0, 1490, 540, 10, "#9c6f3f"],
        ["fence", 0, 1590, 540, "#f3ead8"],
        ["lawn", 0, 1590, 540, 710, "#93c868", "#9dd072"],
        ["ellipse", 400, 2020, 110, 70, "#8a5f38"], // a wallow, not a pond: the sheep and the tree stand in it
        ["tree", 60, 1700, 0.6], ["bush", 300, 1680, 0.9], ["bush", 120, 2200, 0.9],
        ["rect", 30, 1830, 70, 40, "#c98a4f"], ["rect", 34, 1834, 62, 32, "#7ac7ff"],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 310], n: 6, kinds: { bird: 3, cloud: 2, butterfly: 1, honeybee: 1 }, fixed: ["sun"] },
        { id: "yard", rect: [0, 380, 540, 660], n: 16, props: ["hut", "house", "tree"], kinds: { tractor: 1, farmer: 2, dog: 1, cat: 2, chicken: 3, rooster: 1, chick: 3, mouse: 1, rabbit: 1 } },
        { id: "field", rect: [0, 1080, 540, 480], n: 18, kinds: { corn: 4, carrot: 4, sunflower: 2, mouse: 1, rabbit: 2, honeybee: 1, butterfly: 1 } },
        { id: "pasture", rect: [0, 1600, 540, 680], n: 15, props: ["tree", "tree"], kinds: { cow: 3, pig: 3, sheep: 3, goat: 1, horse: 1, duck: 2, frog: 1, chick: 1 } },
      ],
      hide: ["hut", "house", "tree"],
      finds: { tractor: 1, farmer: 1, dog: 1, cat: 1, rooster: 1, mouse: 1, goat: 1, horse: 1, frog: 1, duck: 1,
        chicken: "count", chick: "count", corn: "count", carrot: "count", cow: "count", pig: "count", sheep: "count", sunflower: "count" },
    },
    {
      id: "town", name: "Busy Town", door: "bus", h: 2500, sky: "#cde9ff", top: "#a5d8fb", rebuilt: 1,
      ground: [
        ["rect", 0, 0, 540, 460, "#d3ecff"],
        ["cloud", 60, 80, 0.8], ["cloud", 360, 120, 0.7],
        ["skyline", 250, "#b8cde0"],
        ["building", 0, 250, 110, 190, "#f2c9a0", "#b0563c", "peak"], ["building", 120, 210, 100, 230, "#cfe0f0", "#5d7a99"], ["building", 230, 270, 90, 170, "#f6e3a8", "#c9792f", "peak"],
        ["building", 330, 230, 100, 210, "#e0c9e8", "#7a5a8a"], ["building", 440, 260, 100, 180, "#c9e8cf", "#4f8a5f", "peak"],
        ["floor", 0, 440, 540, 480, "#d7d2c8", "#ccc6ba", 40],
        ["road", 920, 640, 380, 6],
        ["floor", 0, 1560, 540, 140, "#d7d2c8", "#ccc6ba", 40],
        ["lamp", 30, 900], ["lamp", 510, 900], ["bin", 260, 905], ["bench", 150, 895], ["bench", 400, 895],
        ["lawn", 0, 1700, 540, 800, "#9fd27a", "#a9d984"],
        ["walk", "M 0 1900 C 180 1960 360 1840 540 1920", 46],
        ["walk", "M 270 1700 L 270 2480", 40],
        ["bed", 40, 2300, 140, 80], ["bed", 360, 2300, 140, 80],
        ["bench", 130, 2160], ["bench", 410, 2160], ["lamp", 200, 1840], ["lamp", 340, 2060],
        ["hedge", 0, 1720, 180, 30], ["hedge", 360, 1720, 180, 30],
      ],
      marks: [],
      zones: [
        { id: "buildings", rect: [0, 30, 540, 410], n: 4, street: 462, props: ["store", "school", "hospital"], kinds: { bird: 2, balloon: 1 } },
        { id: "sidewalk", rect: [0, 470, 540, 430], n: 15, props: ["trafficlight"], kinds: { police: 1, firefighter: 1, builder: 1, cook: 1, doctor: 1, teacher: 1, walker: 3, stander: 2, dog: 2, cat: 1, postbox: 1, icecream: 1, sign: 1, balloon: 1 } },
        { id: "road", rect: [0, 950, 540, 590], lanes: [1010, 1110, 1220, 1330, 1440, 1530], n: 12, kinds: { car: 3, taxi: 2, bus: 1, policecar: 1, fireengine: 1, ambulance: 1, truck: 1, biker: 2, motorscooter: 1 } },
        { id: "corner", rect: [0, 1620, 540, 180], n: 0, street: 1790, props: ["house", "office", "postoffice"] },
        { id: "plaza", rect: [0, 1700, 540, 780], n: 18, props: ["fountain", "tree", "tree"], kinds: { juggler: 1, runner: 2, scooter: 2, balloon: 2, dog: 1, bird: 2, ball: 2, icecream: 1, stander: 2, artist: 1, friends: 1, wheelchair: 1 } },
      ],
      hide: ["tree", "fountain", "house", "store", "school"],
      finds: { police: 1, firefighter: 1, builder: 1, cook: 1, doctor: 1, teacher: 1, wheelchair: 1, postbox: 1, sign: 1, bus: 1, policecar: 1, fireengine: 1, ambulance: 1, truck: 1, motorscooter: 1, juggler: 1, artist: 1, friends: 1,
        car: "count", taxi: "count", balloon: "count", ball: "count" },
    },
    {
      id: "zoo", name: "Zoo Day", door: "elephant", h: 2400, sky: "#cfeaff", top: "#b2d7ea",
      ground: [
        ["rect", 0, 0, 540, 130, "#cde9ff"],
        ["mountains", 140, "#d8c79a"],
        ["field", 0, 130, 540, 670, "#ead9a0", "#d6c07e", 160],
        ["rocks", 20, 600, 160, 90, "#c2a674"], ["bush", 470, 700, 0.8],
        ["fence", 0, 812, 540, "#8a5a36"],
        ["lawn", 0, 815, 540, 605, "#5fa356", "#68ac5e"],
        ["tree", 40, 1000, 0.6, "#2f7a3a"], ["tree", 500, 1150, 0.6, "#2f7a3a"], ["bush", 260, 1380, 1], ["bush", 460, 1390, 0.9],
        ["walk", "M -20 1440 L 560 1440", 36, "#e9dcb8"],
        ["rect", 0, 1460, 540, 440, "#7fc2c9"],
        ["pond", 270, 1680, 230, 180],
        ["fence", 0, 1912, 540, "#f3ead8"],
        ["field", 0, 1915, 540, 485, "#eaf6ff", "#cfe6f5", 140],
        ["water", 30, 2090, 260, 150, "#8fd0f0"], ["drift", 300, 2100, 200], ["drift", 40, 2300, 220], ["rocks", 330, 2250, 150, 90, "#d5e3ee"],
      ],
      marks: [],
      zones: [
        { id: "savanna", rect: [0, 130, 540, 660], n: 12, props: ["palm", "palm"], kinds: { lion: 1, giraffe: 2, zebra: 3, elephant: 1, rhino: 1, camel: 1, bird: 2 } },
        { id: "jungle", rect: [0, 820, 540, 580], n: 13, props: ["tree", "pine", "tree"], kinds: { monkey: 3, gorilla: 1, parrot: 3, snake: 1, sloth: 1, tiger: 1, peacock: 1, butterfly: 2 } },
        { id: "lake", rect: [40, 1480, 460, 380], oval: true, n: 10, kinds: { hippo: 1, crocodile: 1, flamingo: 3, turtle: 2, duck: 2, fish: 2 } },
        { id: "ice", rect: [0, 1920, 540, 460], n: 13, props: ["rock", "rock"], kinds: { penguin: 4, polarbear: 1, seal: 2, stander: 2, walker: 2, balloon: 1, icecream: 1 } },
      ],
      hide: ["tree", "pine", "palm", "rock"],
      finds: { lion: 1, elephant: 1, rhino: 1, camel: 1, gorilla: 1, snake: 1, sloth: 1, tiger: 1, peacock: 1, hippo: 1, crocodile: 1, polarbear: 1, seal: 1,
        zebra: "count", giraffe: "count", monkey: "count", parrot: "count", flamingo: "count", penguin: "count" },
    },
    {
      id: "space", name: "Space Trip", door: "rocket", h: 2300, sky: "#1d2350", top: "#323351", dark: true,
      ground: [
        ["rect", 0, 0, 540, 2300, "#1b2050"],
        ["rect", 0, 0, 540, 600, "#141842"],
        ["starfield", 0, 0, 540, 1700, 260],
        ["ellipse", 140, 900, 260, 200, "#262b66"],
        ["ellipse", 420, 1300, 220, 180, "#2b2462"],
        ["glow", 140, 900, 300], ["glow", 420, 1300, 260],
        ["mountains", 1720, "#7d859c"],
        ["ellipse", 270, 1700, 520, 160, "#9aa3b8"],
        ["rect", 0, 1700, 540, 600, "#9aa3b8"],
        ["craters", 0, 1730, 540, 560, 30],
        ["rocks", 30, 2150, 200, 120, "#7f879d"],
      ],
      marks: [],
      zones: [
        { id: "far", rect: [0, 30, 540, 760], n: 13, kinds: { star: 5, planet: 2, comet: 2, moon: 1, satellite: 2, ufo: 1 }, fixed: ["sun"] },
        { id: "near", rect: [0, 800, 540, 860], n: 13, kinds: { rocket: 2, ufo: 2, astronaut: 3, satellite: 1, star: 3, planet: 1, comet: 1, monster: 1 } },
        { id: "moon", rect: [0, 1730, 540, 550], n: 15, props: ["rock", "rock", "rock"], kinds: { astronaut: 2, alien: 3, robot: 2, rocket: 1, telescope: 1, monster: 1, ufo: 1 } },
      ],
      hide: ["rock"],
      finds: { moon: 1, comet: 1, satellite: 1, ufo: 1, monster: 1, robot: 1, telescope: 1, planet: 1, rocket: 1,
        star: "count", astronaut: "count", alien: "count" },
    },
    {
      id: "sea", name: "Under the Sea", door: "jellyfish", h: 2400, sky: "#8fd4f5", top: "#9dd2e6",
      ground: [
        ["rect", 0, 0, 540, 2400, "#4fb6e6"],
        ["rect", 0, 0, 540, 220, "#8fd4f5"],
        ["water", 0, 0, 540, 200, "#8fd4f5"],
        ["rect", 0, 820, 540, 800, "#3a9fd8"],
        ["rect", 0, 1560, 540, 840, "#2c84bf"],
        ["rays", 200, 1100, 7],
        ["bubbles", 0, 220, 540, 1900, 110],
        ["kelp", 0, 1990, 110, 760, 4], ["kelp", 440, 1990, 100, 700, 4], ["kelp", 200, 1180, 130, 360, 3],
        ["reef", 0, 1985, 230], ["reef", 330, 1985, 210],
        ["seabed", 0, 2180, 540, 220],
        ["wreck", 290, 2300, 1],
        ["rocks", 0, 1300, 130, 90, "#7f8a8c"], ["rocks", 420, 860, 120, 80, "#7f8a8c"], ["reef", 380, 1350, 160], ["kelp", 20, 1330, 80, 320, 2],
        ["rocks", 0, 560, 90, 60, "#8a9698"],
        ["rocks", 20, 2300, 150, 60, "#8d8f8a"],
        ["kelp", 470, 2390, 70, 160, 2], ["seaweed", 0, 2395, 540, 12],
      ],
      marks: [],
      zones: [
        { id: "top", rect: [0, 40, 540, 560], n: 10, kinds: { fish: 3, dolphin: 2, turtle: 2, jellyfish: 3, swimmer: 1, whale: 1 } },
        { id: "middle", rect: [0, 640, 540, 680], n: 12, kinds: { fish: 3, shark: 1, squid: 2, jellyfish: 2, mermaid: 1, blowfish: 2, octopus: 1 } },
        { id: "reef", rect: [0, 1360, 540, 620], n: 14, props: ["coral", "rock", "coral", "coral"], kinds: { fish: 3, blowfish: 1, shrimp: 3, octopus: 1, crab: 2, lobster: 1 } },
        { id: "floor", rect: [0, 2010, 540, 370], n: 14, props: ["rock", "coral"], kinds: { crab: 3, shell: 3, oyster: 3, lobster: 1, shrimp: 2 } },
      ],
      hide: ["coral", "rock"],
      finds: { dolphin: 1, turtle: 1, whale: 1, shark: 1, squid: 1, mermaid: 1, blowfish: 1, octopus: 1, lobster: 1, swimmer: 1,
        fish: "count", jellyfish: "count", shrimp: "count", crab: "count", shell: "count", oyster: "count" },
    },
    {
      id: "snow", name: "Snow Day", door: "snowman", h: 2300, sky: "#d7ecfb", top: "#afd1f0",
      ground: [
        ["rect", 0, 0, 540, 440, "#d7ecfb"],
        ["mountains", 440, "#c3d7ea", "#ffffff"],
        ["field", 0, 440, 540, 1860, "#f4f9ff", "#d0e0ee", 300],
        ["drift", 0, 900, 260], ["drift", 300, 860, 240],
        ["walk", "M -20 900 C 160 840 380 980 560 880", 40, "#e1edf8"],
        ["pond", 270, 1220, 216, 138],
        ["ellipse", 270, 1220, 214, 136, "#c9e9fa"],
        ["fence", 0, 1420, 200, "#8a5a36"], ["fence", 340, 1420, 540, "#8a5a36"],
        ["drift", 20, 1700, 200], ["drift", 320, 1820, 220], ["drift", 100, 2150, 240],
        ["tree", 480, 1600, 0.55, "#2e6b4a"], ["tree", 60, 2000, 0.55, "#2e6b4a"],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 360], n: 8, kinds: { snowflake: 4, bird: 2, cloud: 2 } },
        { id: "hill", rect: [0, 450, 540, 560], n: 12, props: ["mountain", "pine", "pine"], kinds: { skier: 2, snowboarder: 2, sled: 2, deer: 1, fox: 1, rabbit: 1, owl: 1 } },
        { id: "pond", rect: [70, 1080, 400, 280], oval: true, n: 8, kinds: { skate: 3, penguin: 3, seal: 1 } },
        { id: "yard", rect: [0, 1400, 540, 880], n: 18, props: ["snowman", "house", "pine", "snowman"], kinds: { scarf: 2, gloves: 2, cocoa: 2, dog: 2, cat: 1, stander: 2, friends: 1, sled: 1, rabbit: 2, polarbear: 1, fox: 1, deer: 1 } },
      ],
      hide: ["snowman", "pine", "house", "mountain"],
      finds: { skier: 1, snowboarder: 1, sled: 1, deer: 1, fox: 1, owl: 1, seal: 1, scarf: 1, gloves: 1, cocoa: 1, polarbear: 1, dog: 1,
        snowflake: "count", skate: "count", penguin: "count", rabbit: "count" },
    },
    {
      id: "party", name: "Party Day", door: "cake", h: 2300, sky: "#ffe9f4", top: "#ffd3e8",
      ground: [
        ["rect", 0, 0, 540, 400, "#ffe9f4"],
        ["path", "M -10 405 Q 135 470 270 405 Q 405 470 550 405", "#ff8fb4", 8],
        ["lawn", 0, 400, 540, 1900, "#a6dd86", "#b0e290"],
        ["rug", 30, 980, 480, 360, "#fff1c9", "#ffb3d1"],
        ["ellipse", 270, 1160, 200, 130, "#ffe3a6"],
        ["blanket", 40, 1500, 120, 70, "#ff7ab0"], ["blanket", 380, 1640, 120, 70, "#7cc8ff"],
        ["bush", 60, 960, 0.8], ["bush", 480, 960, 0.8],
        ["slide", 380, 1880], ["sandpit", 60, 1900, 140, 90], ["swings", 300, 2200],
        ["fence", 0, 2290, 540, "#f3ead8"],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 340], n: 9, kinds: { balloon: 5, bird: 2, cloud: 1, kite: 1 } },
        { id: "tents", rect: [0, 420, 540, 520], n: 10, props: ["partytent", "tree", "partytent"], kinds: { pinata: 1, juggler: 1, cartwheel: 1, dog: 1, confetti: 2, popper: 2, balloon: 2 } },
        { id: "table", rect: [40, 980, 460, 360], oval: true, n: 14, kinds: { cake: 1, cupcake: 3, cookie: 3, doughnut: 2, pizza: 1, lollipop: 2, candy: 2, icecream: 1 } },
        { id: "games", rect: [0, 1400, 540, 880], n: 18, props: ["tree", "house"], kinds: { gift: 3, friends: 2, stander: 2, runner: 2, ball: 2, teddy: 1, cat: 1, scooter: 1, confetti: 1, popper: 1, lollipop: 1, balloon: 2 } },
      ],
      hide: ["partytent", "tree", "house"],
      finds: { cake: 1, pinata: 1, juggler: 1, cartwheel: 1, pizza: 1, candy: 1, teddy: 1, cat: 1, scooter: 1, confetti: 1, popper: 1, dog: 1, icecream: 1,
        balloon: "count", cupcake: "count", cookie: "count", doughnut: "count", gift: "count", lollipop: "count" },
    },
    {
      id: "dino", name: "Dino Valley", door: "trex", h: 2400, sky: "#ffe3c2", top: "#ffbd91",
      ground: [
        ["rect", 0, 0, 540, 440, "#ffe3c2"],
        ["mountains", 440, "#c99b6a"],
        ["lawn", 0, 440, 540, 1440, "#9ccf6b", "#a6d676"],
        ["walk", "M -20 760 C 180 700 360 860 560 760", 56, "#b8d97f"],
        ["pond", 270, 1280, 226, 156],
        ["rocks", 20, 1440, 140, 80, "#9a8a6e"], ["bush", 470, 1500, 1.1], ["bush", 60, 1700, 1.2],
        ["field", 0, 1880, 540, 520, "#c9a46a", "#a8834b", 160],
        ["rocks", 360, 2200, 170, 120, "#9a8a6e"],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 380], n: 6, kinds: { bird: 3, cloud: 2, butterfly: 1 }, fixed: ["sun"] },
        { id: "hills", rect: [0, 450, 540, 620], n: 9, props: ["volcano", "palm", "palm"], kinds: { longneck: 2, trex: 1, mammoth: 1, dodo: 1, butterfly: 2, lizard: 1 } },
        { id: "lake", rect: [60, 1140, 420, 280], oval: true, n: 8, kinds: { crocodile: 1, turtle: 2, duck: 2, fish: 2, frog: 1 } },
        { id: "jungle", rect: [0, 1450, 540, 420], n: 10, props: ["palm", "tree", "palm"], kinds: { longneck: 1, trex: 1, lizard: 2, snail: 2, butterfly: 2, dodo: 1 } },
        { id: "nests", rect: [0, 1900, 540, 480], n: 12, props: ["rock", "rock"], kinds: { egg: 4, lizard: 2, snail: 2, mushroom: 2, dodo: 1, turtle: 1 } },
      ],
      hide: ["palm", "volcano", "rock", "tree"],
      finds: { longneck: 1, trex: 1, mammoth: 1, dodo: 1, crocodile: 1, frog: 1, duck: 1, turtle: 1,
        egg: "count", lizard: "count", butterfly: "count", snail: "count", fish: "count", mushroom: "count" },
    },
    {
      id: "market", name: "Market Day", door: "basket", h: 2300, sky: "#d7efff", top: "#a6dafa", rebuilt: 1,
      ground: [
        ["rect", 0, 0, 540, 400, "#d7efff"],
        ["cloud", 60, 90, 0.8], ["cloud", 380, 140, 0.7],
        ["skyline", 400, "#c4d6e6"],
        ["floor", 0, 400, 540, 520, "#e9d9b4", "#e0ceaa", 36],
        ["floor", 0, 920, 540, 1380, "#f2e6c9", "#eadcbb", 36],
        ["marketstall", 8, 1150, 168, "#ff7a7a"], ["marketstall", 186, 1150, 168, "#ffcf4a"], ["marketstall", 364, 1150, 168, "#7ac7ff"],
        ["marketstall", 8, 1720, 168, "#4bb36a"], ["marketstall", 186, 1720, 168, "#ff7ab0"], ["marketstall", 364, 1720, 168, "#ffcf4a"],
        ["marketstall", 8, 2250, 168, "#c27aff"], ["marketstall", 186, 2250, 168, "#4bb36a"], ["marketstall", 364, 2250, 168, "#ff7a7a"],
        ["lamp", 270, 1420], ["bench", 90, 1450], ["bin", 470, 1440], ["bench", 450, 2000], ["lamp", 270, 2010],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 290], n: 6, kinds: { balloon: 3, bird: 2, cloud: 1 } },
        { id: "street", rect: [0, 410, 540, 480], n: 9, street: 486, props: ["store", "tree", "house"], kinds: { walker: 2, stander: 1, dog: 1, bird: 2, cart: 1, biker: 1 } },
        { id: "fruit", rect: [0, 960, 540, 200], lanes: [1054, 1120], perLane: 10, n: 16, kinds: { apple: 3, banana: 3, grapes: 2, strawberry: 3, pineapple: 1, lemon: 2, cherries: 2, watermelon: 1 } },
        { id: "aisle", rect: [0, 1190, 540, 330], n: 10, kinds: { walker: 2, stander: 2, cart: 1, friends: 1, wheelchair: 1, dog: 1, cat: 1, basket: 1 } },
        { id: "veg", rect: [0, 1530, 540, 200], lanes: [1624, 1690], perLane: 10, n: 16, kinds: { carrot: 3, corn: 2, tomato: 3, broccoli: 2, eggplant: 2, mushroom: 2 } },
        { id: "shoppers", rect: [0, 1760, 540, 300], n: 10, kinds: { cart: 1, cook: 1, farmer: 1, stander: 1, friends: 1, basket: 1, cat: 1, walker: 1 } },
        { id: "bakery", rect: [0, 2060, 540, 200], lanes: [2154, 2220], perLane: 8, n: 10, kinds: { bread: 3, cheese: 3, basket: 1, cherries: 1 } },
      ],
      hide: ["store", "tree", "house"],
      finds: { grapes: 1, pineapple: 1, watermelon: 1, cherries: 1, broccoli: 1, eggplant: 1, bread: 1, cheese: 1, cart: 1, basket: 1, cook: 1, farmer: 1, dog: 1, cat: 1,
        apple: "count", banana: "count", strawberry: "count", lemon: "count", tomato: "count", carrot: "count", corn: "count" },
    },
    {
      id: "toys", name: "Toy Room", door: "teddy", h: 2300, sky: "#ffe6c7", top: "#ffe0b8", rebuilt: 1,
      ground: [
        ["rect", 0, 0, 540, 700, "#ffe6c7"],
        ["window", 26, 46, 216], ["shelf", 272, 220, 250],
        ["shelf", 14, 390, 256], ["shelf", 270, 390, 256], ["shelf", 14, 560, 256], ["shelf", 270, 560, 256],
        ["rect", 0, 660, 540, 40, "#e8b583"],
        ["floor", 0, 700, 540, 1600, "#d6a26e", "#cf9a66", 60],
        ["rug", 30, 1150, 480, 500, "#7fc4f0", "#ffffff"],
        ["ellipse", 270, 1400, 200, 210, "#a6d8f7"],
        ["rug", 60, 2000, 200, 140, "#ff9ac4"],
      ],
      marks: [],
      zones: [
        { id: "air", rect: [0, 30, 540, 240], n: 3, kinds: { balloon: 3, kite: 1 } },
        { id: "topshelf", rect: [300, 120, 194, 100], lanes: [214], n: 3, kinds: { books: 1, dolls: 1, robot: 1, trumpet: 1 } },
        { id: "shelves", rect: [40, 290, 460, 270], lanes: [384, 554], perLane: 7, n: 10, kinds: { books: 3, dolls: 2, robot: 2, trumpet: 1 } },
        { id: "beds", rect: [0, 720, 540, 520], n: 10, props: ["bed", "couch"], kinds: { teddy: 1, cat: 1, dog: 1, books: 1, yoyo: 1, crayon: 2, puzzle: 2, die: 1 } },
        { id: "rug", rect: [50, 1160, 440, 480], oval: true, n: 14, kinds: { puzzle: 3, die: 3, crayon: 3, ball: 2, drum: 1, wand: 1, joystick: 1 } },
        { id: "floor", rect: [0, 1700, 540, 580], n: 16, props: ["plant"], kinds: { skateboard: 1, scooter: 1, ball: 2, rocket: 1, drum: 1, guitar: 1, yoyo: 1, wand: 1, joystick: 1, teddy: 1, die: 1, crayon: 1 } },
      ],
      hide: ["bed", "couch", "plant"],
      finds: { teddy: 1, robot: 1, rocket: 1, kite: 1, dolls: 1, books: 1, yoyo: 1, drum: 1, guitar: 1, trumpet: 1, wand: 1, joystick: 1, skateboard: 1, scooter: 1, cat: 1, dog: 1,
        puzzle: "count", die: "count", crayon: "count", ball: "count", balloon: "count" },
    },
    {
      id: "camp", name: "Camping Trip", door: "tent", h: 2400, sky: "#1c2557", top: "#141d48", dark: true,
      ground: [
        ["rect", 0, 0, 540, 2400, "#2f5b3a"],
        ["rect", 0, 0, 540, 540, "#1c2557"],
        ["starfield", 0, 0, 540, 520, 140],
        ["mountains", 560, "#24324e"],
        ["field", 0, 560, 540, 1840, "#2f5b3a", "#3f7a4c", 300],
        ["walk", "M 270 560 C 200 900 340 1100 270 1200", 36, "#6b5a3e"],
        ["pond", 270, 1350, 226, 156],
        ["bridge", 380, 1450, 90, 24],
        ["glow", 270, 1900, 170],
        ["rocks", 40, 1650, 120, 80, "#6b6f66"], ["bush", 470, 1700, 1], ["bush", 60, 2250, 1], ["bush", 480, 2280, 0.9],
        ["blanket", 340, 2050, 100, 60, "#e85050"],
        ["tent", 470, 1620, "#3f9e57"], ["tent", 80, 2350, "#3f7dd8"],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 470], n: 9, kinds: { star: 4, bat: 3, cloud: 1 }, fixed: ["moon"] },
        { id: "woods", rect: [0, 560, 540, 620], n: 10, props: ["mountain", "pine", "tent", "pine"], kinds: { deer: 1, fox: 1, bear: 1, owl: 2, raccoon: 1, chipmunk: 1, mushroom: 2 } },
        { id: "lake", rect: [60, 1200, 420, 300], oval: true, n: 8, kinds: { canoe: 1, fish: 3, duck: 2, frog: 1 } },
        { id: "camp", rect: [0, 1560, 540, 820], n: 18, props: ["tent", "pine", "tent"], kinds: { campfire: 1, fishingrod: 1, flashlight: 1, backpack: 1, stander: 2, friends: 1, dog: 1, raccoon: 1, hedgehog: 1, mushroom: 2, chipmunk: 1, cocoa: 1, rabbit: 1 } },
      ],
      hide: ["tent", "pine", "mountain"],
      finds: { deer: 1, fox: 1, bear: 1, raccoon: 1, chipmunk: 1, canoe: 1, frog: 1, campfire: 1, fishingrod: 1, flashlight: 1, backpack: 1, dog: 1, hedgehog: 1, cocoa: 1,
        star: "count", bat: "count", fish: "count", mushroom: "count", duck: "count" },
    },
    {
      id: "castle", name: "Castle Land", door: "castle", h: 2400, sky: "#e8dcff", top: "#ceb8f7",
      ground: [
        ["rect", 0, 0, 540, 480, "#e8dcff"],
        ["cloud", 50, 120, 0.9], ["cloud", 360, 80, 0.8], ["cloud", 220, 300, 0.6],
        ["hills", 400, "#b3e39a", "#a6dd8c"],
        ["lawn", 0, 480, 540, 1920, "#9fd98a", "#a9df95"],
        ["wall", 0, 800, 540, 70, "#c8bda8"],
        ["water", 0, 870, 540, 80, "#6fc3ef"],
        ["bridge", 230, 860, 80, 100],
        ["walk", "M 270 950 C 230 1300 330 1500 270 1920", 46, "#efe0b8"],
        ["pond", 140, 1610, 120, 90],
        ["hedge", 300, 1520, 220, 34], ["bed", 30, 1980, 160, 90], ["bed", 350, 1980, 160, 90], ["bed", 190, 2240, 160, 80],
        ["bush", 470, 1200, 1], ["bush", 60, 1250, 0.9], ["lamp", 210, 1100], ["lamp", 340, 1300], ["bench", 420, 1700],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 400], n: 8, kinds: { rainbow: 1, bird: 2, butterfly: 2, cloud: 2 }, fixed: ["sun"] },
        { id: "castle", rect: [0, 460, 540, 400], n: 7, props: ["castle", "tree", "pine"], kinds: { dragon: 1, unicorn: 1, owl: 2, bird: 3, wizard: 1, crown: 1, butterfly: 1 } },
        { id: "meadow", rect: [0, 980, 540, 520], n: 12, kinds: { prince: 1, princess: 1, horse: 1, unicorn: 1, elf: 1, fairy: 2, frog: 1, rose: 2, mushroom: 2 } },
        { id: "pond", rect: [20, 1520, 240, 180], oval: true, n: 4, kinds: { swan: 3, duck: 1, frog: 1 } },
        { id: "garden", rect: [0, 1720, 540, 660], n: 16, props: ["tree", "pine"], kinds: { fairy: 2, rose: 3, mushroom: 2, butterfly: 2, crystal: 1, wand: 1, crown: 1, wizard: 1, rabbit: 1, snail: 1, frog: 1 } },
      ],
      hide: ["castle", "tree", "pine"],
      finds: { dragon: 1, unicorn: 1, crown: 1, wizard: 1, prince: 1, princess: 1, elf: 1, horse: 1, frog: 1, crystal: 1, wand: 1, rainbow: 1, owl: 1,
        fairy: "count", rose: "count", mushroom: "count", butterfly: "count", swan: "count" },
    },
    {
      id: "bugs", name: "Bug Garden", door: "ladybug", h: 2300, sky: "#dff4ff", top: "#a6dafa",
      ground: [
        ["rect", 0, 0, 540, 360, "#dff4ff"],
        ["cloud", 60, 120, 0.8], ["cloud", 380, 80, 0.7],
        ["lawn", 0, 360, 540, 1940, "#8fcf6a", "#99d675"],
        ["walk", "M 270 360 C 330 800 190 1300 280 2320", 40, "#d9c79a"],
        ["field", 10, 1110, 290, 220, "#a87b4f", "#8f653d", 70], ["field", 270, 1670, 260, 190, "#a87b4f", "#8f653d", 60],
        ["rocks", 30, 1140, 120, 80, "#9a8a6e"], ["rocks", 390, 1700, 110, 80, "#9a8a6e"],
        ["bed", 20, 420, 160, 100], ["bed", 360, 430, 160, 100],
        ["bush", 70, 1500, 1.1], ["bush", 470, 1450, 1], ["bush", 80, 2150, 1.2], ["bush", 470, 2200, 1],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 320], n: 8, kinds: { butterfly: 3, honeybee: 3, bird: 1, cloud: 1 }, fixed: ["sun"] },
        { id: "flowers", rect: [0, 380, 540, 580], n: 16, props: ["tree", "plant"], kinds: { tulip: 3, sunflower: 2, blossom: 3, cherryblossom: 2, rose: 2, honeybee: 2, butterfly: 2, ladybug: 1 } },
        { id: "dirt", rect: [0, 1000, 540, 540], n: 16, props: ["web"], kinds: { ant: 4, worm: 3, beetle: 1, cricket: 1, spider: 1, snail: 2, mushroom: 2, caterpillar: 1, ladybug: 1 } },
        { id: "grass", rect: [0, 1580, 540, 700], n: 18, props: ["plant", "tree", "web"], kinds: { ladybug: 3, snail: 2, ant: 2, worm: 2, frog: 1, hedgehog: 1, mouse: 1, caterpillar: 1, tulip: 2, blossom: 2, beetle: 1, cricket: 1 } },
      ],
      hide: ["tree", "plant", "web"],
      finds: { beetle: 1, cricket: 1, spider: 1, caterpillar: 1, frog: 1, hedgehog: 1, mouse: 1, sunflower: 1, rose: 1, cherryblossom: 1, mushroom: 1,
        ant: "count", worm: "count", ladybug: "count", snail: "count", honeybee: "count", tulip: "count", butterfly: "count", blossom: "count" },
    },
    {
      id: "airport", name: "Airport", door: "smallplane", h: 2400, sky: "#cfe9ff", top: "#a2d8fa", rebuilt: 1,
      ground: [
        ["rect", 0, 0, 540, 700, "#cfe9ff"],
        ["cloud", 50, 120, 1], ["cloud", 350, 220, 0.9], ["cloud", 180, 420, 0.7],
        ["skyline", 700, "#b8cde0"],
        ["floor", 0, 700, 540, 500, "#d4cfc7", "#cbc5bc", 40],
        ["building", 20, 690, 500, 120, "#e6eef5", "#7d8a99"],
        ["rect", 0, 1200, 540, 700, "#6f747c"],
        ["rect", 0, 1540, 540, 20, "#ffffff"],
        ["rect", 40, 1260, 30, 600, "#ffd54a"], ["rect", 470, 1260, 30, 600, "#ffd54a"],
        ["road", 1915, 320, null, 3],
        ["floor", 0, 2235, 540, 165, "#bfbcb4", "#b5b2aa", 40],
        ["lamp", 40, 2000], ["lamp", 500, 2000], ["lamp", 270, 2350],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 630], n: 12, kinds: { airplane: 2, takeoff: 1, helicopter: 1, bird: 2, cloud: 3, balloon: 1 } },
        { id: "terminal", rect: [0, 800, 540, 380], n: 12, props: ["office", "hotel"], kinds: { pilot: 2, suitcase: 3, walker: 2, stander: 2, friends: 1, wheelchair: 1, dog: 1 } },
        { id: "runway", rect: [0, 1230, 540, 640], lanes: [1420, 1720], n: 10, kinds: { smallplane: 3, bus: 1, truck: 1, car: 2, fireengine: 1, helicopter: 1 } },
        { id: "parking", rect: [0, 1920, 540, 300], lanes: [2010, 2115, 2215], n: 8, kinds: { car: 3, taxi: 3, bus: 1 } },
        { id: "kerb", rect: [0, 2250, 540, 130], n: 6, kinds: { suitcase: 2, walker: 2, biker: 1, runner: 1 } },
      ],
      hide: ["office", "hotel"],
      finds: { helicopter: 1, pilot: 1, bus: 1, truck: 1, fireengine: 1, wheelchair: 1, dog: 1, friends: 1, biker: 1, runner: 1, airplane: 1,
        suitcase: "count", smallplane: "count", car: "count", taxi: "count" },
    },
    {
      id: "building", name: "Building Site", door: "construction", h: 2300, sky: "#d6ecff", top: "#a5d8fb",
      ground: [
        ["rect", 0, 0, 540, 440, "#d6ecff"],
        ["cloud", 80, 100, 0.9], ["cloud", 380, 160, 0.7],
        ["skyline", 440, "#c0d2e2"],
        ["field", 0, 440, 540, 1860, "#d9b98a", "#c2a06c", 360],
        ["wall", 20, 500, 200, 140, "#c8806a"],
        ["ellipse", 270, 1300, 240, 150, "#c49a62"],
        ["rocks", 60, 1240, 160, 80, "#a08460"], ["rocks", 320, 1320, 160, 80, "#a08460"],
        ["road", 1560, 90],
        ["fence", 0, 1700, 540, "#ff8c3a"],
        ["lawn", 0, 1900, 540, 400, "#b8d98c", "#c1df97"],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 380], n: 6, kinds: { bird: 2, cloud: 2, helicopter: 1, balloon: 1 }, fixed: ["sun"] },
        { id: "site", rect: [0, 460, 540, 620], n: 12, props: ["construction", "house", "construction"], kinds: { builder: 3, ladder: 1, brick: 3, sign: 2, hammer: 1 } },
        { id: "pit", rect: [0, 1100, 540, 440], n: 12, props: ["rock"], kinds: { tractor: 1, lorry: 1, truck: 1, logs: 2, pick: 1, brick: 2, sign: 1, builder: 1 } },
        { id: "yard", rect: [0, 1660, 540, 620], n: 18, kinds: { hammer: 2, wrench: 2, toolbox: 1, ladder: 1, logs: 1, builder: 2, brick: 2, sign: 2, dog: 1, cat: 1, tractor: 1, motorscooter: 1, cook: 1 } },
      ],
      hide: ["construction", "house", "rock"],
      finds: { tractor: 1, lorry: 1, truck: 1, ladder: 1, logs: 1, pick: 1, wrench: 1, toolbox: 1, helicopter: 1, dog: 1, cat: 1, motorscooter: 1, cook: 1,
        brick: "count", hammer: "count", sign: "count", builder: "count" },
    },
    {
      id: "trains", name: "Train Station", door: "steamtrain", h: 2400, sky: "#d4ecff", top: "#a5d8fb",
      ground: [
        ["rect", 0, 0, 540, 420, "#d4ecff"],
        ["cloud", 60, 90, 0.9], ["cloud", 380, 140, 0.8],
        ["skyline", 420, "#b8cde0"],
        ["floor", 0, 420, 540, 520, "#d7d2c8", "#ccc6ba", 40],
        ["rect", 0, 920, 540, 20, "#ffd54a"],
        ["rails", 940, 200],
        ["floor", 0, 1140, 540, 300, "#d7d2c8", "#ccc6ba", 40],
        ["rect", 0, 1140, 540, 16, "#ffd54a"], ["rect", 0, 1424, 540, 16, "#ffd54a"],
        ["bench", 120, 1300], ["bench", 420, 1300], ["lamp", 270, 1290], ["bin", 200, 1330],
        ["rails", 1440, 200],
        ["lawn", 0, 1640, 540, 760, "#a6d47e", "#b0da88"],
        ["road", 1660, 190, null, 2],
        ["walk", "M 0 1960 C 180 2040 360 1900 540 2000", 44],
        ["bench", 200, 2200], ["lamp", 470, 2120], ["bed", 300, 2260, 180, 80],
      ],
      marks: [],
      zones: [
        { id: "sky", rect: [0, 30, 540, 370], n: 7, kinds: { bird: 3, cloud: 2, balloon: 1, airplane: 1 }, fixed: ["sun"] },
        { id: "platform", rect: [0, 440, 540, 480], n: 14, props: ["station", "tree"], kinds: { walker: 2, stander: 2, friends: 1, suitcase: 2, ticket: 2, clock: 1, dog: 1, police: 1, wheelchair: 1, icecream: 1 } },
        { id: "tracks1", rect: [0, 960, 540, 160], lanes: [1080], n: 3, kinds: { steamtrain: 1, traincar: 2, fasttrain: 1 } },
        { id: "platform2", rect: [0, 1160, 540, 260], n: 10, kinds: { ticket: 2, suitcase: 1, stander: 1, runner: 1, clock: 1, cat: 1, bird: 1, balloon: 1 } },
        { id: "tracks2", rect: [0, 1460, 540, 160], lanes: [1580], n: 3, kinds: { tram: 1, mountaintrain: 1, traincar: 2 } },
        { id: "street", rect: [0, 1660, 540, 190], lanes: [1745, 1838], n: 6, kinds: { bus: 1, taxi: 2, car: 2, biker: 1 } },
        { id: "park", rect: [0, 1880, 540, 500], n: 9, props: ["tree", "pine", "tree"], kinds: { dog: 1, ball: 2, scooter: 1, runner: 1, bird: 1 } },
      ],
      hide: ["station", "tree", "pine"],
      finds: { steamtrain: 1, fasttrain: 1, tram: 1, mountaintrain: 1, clock: 1, police: 1, wheelchair: 1, bus: 1, scooter: 1, icecream: 1, cat: 1, dog: 1,
        traincar: "count", ticket: "count", suitcase: "count", taxi: "count", car: "count" },
    },
  ];

  // How hard a picture grows with the stars a place has (0, 1, 2+):
  // more things around the finds, and the buddy hides further behind.
  // From the fourth picture of a place it gets TRICKY, for the child who is
  // good at this: the list shows each thing's SHADOW until he finds it (shape
  // matching, never reading), and from the fifth, look-alikes crowd round the
  // things he is after (the swan beside the duck, the tomato among the apples).
  //   shadow  the list's pictures are silhouettes until found
  //   like    how many look-alikes join each thing on the list (LIKE below)
  //   clue    one thing on the list is asked for WITH A CLUE (the runner in
  //           blue, the dog under the tree), and two more of it stand
  //           elsewhere that do not fit the clue (CLUES below)
  //   inside  one thing on the list hides INSIDE scenery (a tent, a tree, a
  //           house) that wiggles: tap it and out it pops
  const LEVELS = [
    { fill: 1.5, buddy: [0.62, 0.78], count: [2, 3] },
    { fill: 1.8, buddy: [0.5, 0.66], count: [3, 4], clue: true },
    { fill: 2.1, buddy: [0.42, 0.56], count: [3, 5], clue: true, inside: true },
    { fill: 2.3, buddy: [0.38, 0.52], count: [4, 5], shadow: true, clue: true, inside: true },
    { fill: 2.4, buddy: [0.34, 0.48], count: [4, 6], shadow: true, like: 2, clue: true, inside: true },
  ];

  // Clue hunts: position words and colour words, his working edge.
  //  - COLOUR: a person whose shirt the page recolours, three of them in three
  //    shirts of clearly different colours; the clue names one. Only kinds
  //    whose shirt really changes (measured by drawing every person in every
  //    shirt) and only shirts with a plain name (never orange, pink or teal,
  //    which sit too close to red, purple and green).
  //  - UNDER / NEXT TO: one stands at a piece of scenery; the other two stand
  //    far from every piece of that kind. UNDER is for scenery with a roof or
  //    a canopy over the ground; anything else is NEXT TO.
  const CLUES = {
    colourKinds: ["runner", "walker", "stander", "wheelchair", "cartwheel", "juggler", "fairy"],
    colours: { 1: "red", 2: "blue", 3: "green", 4: "purple", 5: "yellow" },
    swatch: { 1: "#e0382a", 2: "#2f6fe0", 3: "#2fbf3f", 4: "#9a3fd8", 5: "#f2c21a" },
    under: ["tree", "pine", "palm", "umbrella", "partytent", "web"],
    decoys: 2,
  };

  // A story picture: one of his friends has lost things and asks for them one
  // at a time (the next card stays a ? until the last one is found).
  const FRIENDS = ["River", "Raegar", "Viraj", "Asher"];

  // Look-alikes: things of a DIFFERENT name that a quick look could mix up.
  // Never the same group (that would make a wrong answer right), and a
  // look-alike only joins a picture whose place already has it somewhere.
  const LIKE = {
    duck: ["swan", "dodo"], swan: ["duck"], dodo: ["duck"], owl: ["bird", "bat"], bat: ["owl"],
    ladybug: ["beetle"], beetle: ["ladybug", "cricket"], cricket: ["beetle", "ant"], ant: ["spider"], spider: ["ant"],
    frog: ["turtle", "lizard"], turtle: ["frog"], lizard: ["crocodile"], crocodile: ["lizard", "snake"], snake: ["crocodile"],
    dog: ["cat"], cat: ["dog"], rabbit: ["mouse"], mouse: ["rabbit"], chipmunk: ["hedgehog"], hedgehog: ["chipmunk"],
    sheep: ["goat"], goat: ["sheep"], horse: ["unicorn", "cow"], cow: ["horse"],
    lion: ["tiger"], tiger: ["lion"], zebra: ["giraffe"], giraffe: ["zebra"], rhino: ["hippo"], hippo: ["rhino"], elephant: ["rhino"],
    monkey: ["gorilla"], gorilla: ["monkey"], parrot: ["flamingo"], flamingo: ["parrot"], penguin: ["seal"], seal: ["penguin"], polarbear: ["seal"],
    dolphin: ["shark"], shark: ["dolphin"], whale: ["dolphin"], squid: ["octopus"], octopus: ["squid"], jellyfish: ["squid"],
    lobster: ["crab", "shrimp"], crab: ["lobster"], shrimp: ["lobster"], shell: ["oyster"], oyster: ["shell"], fish: ["blowfish"], blowfish: ["fish"],
    tulip: ["rose"], rose: ["tulip"], blossom: ["cherryblossom"], cherryblossom: ["blossom"],
    apple: ["tomato"], tomato: ["apple"], cherries: ["strawberry"], strawberry: ["cherries"], lemon: ["banana"], banana: ["lemon"],
    cake: ["cupcake"], cupcake: ["cake"], cookie: ["doughnut"], doughnut: ["cookie"], candy: ["lollipop"], lollipop: ["candy"], popper: ["confetti"], confetti: ["popper"],
    car: ["taxi"], taxi: ["car"], bus: ["truck"], truck: ["bus"], policecar: ["car"], ambulance: ["fireengine"], fireengine: ["ambulance"],
    tram: ["fasttrain"], fasttrain: ["tram"], steamtrain: ["mountaintrain"], mountaintrain: ["steamtrain"],
    deer: ["fox"], fox: ["raccoon"], raccoon: ["fox"], bear: ["raccoon"],
    skier: ["snowboarder"], snowboarder: ["skier"], scarf: ["gloves"], gloves: ["scarf"],
    longneck: ["trex"], trex: ["longneck"], mammoth: ["longneck"],
    prince: ["elf"], elf: ["prince", "wizard"], wizard: ["elf"], princess: ["fairy"], fairy: ["princess"],
    alien: ["monster"], monster: ["alien"], robot: ["astronaut"], astronaut: ["robot"], comet: ["star"], star: ["comet"], moon: ["planet"], planet: ["moon"], ufo: ["satellite"], satellite: ["ufo"],
    teddy: ["dolls"], dolls: ["teddy"], guitar: ["trumpet"], trumpet: ["guitar"], drum: ["guitar"], die: ["puzzle"], puzzle: ["die"], skateboard: ["scooter"], scooter: ["skateboard"],
    hammer: ["wrench"], wrench: ["hammer"], pick: ["hammer"], tractor: ["lorry"],
    helicopter: ["airplane"], sailboat: ["speedboat"], speedboat: ["sailboat"], surfer: ["swimmer"], rower: ["swimmer"], swimmer: ["surfer"],
    watermelon: ["coconut"], coconut: ["watermelon"], pilot: ["stander"], ladder: ["logs"], logs: ["brick"], brick: ["logs"],
    crown: ["crystal"], crystal: ["crown"], unicorn: ["horse"],
    police: ["firefighter"], firefighter: ["police"], doctor: ["teacher"], teacher: ["doctor"], biker: ["runner"], runner: ["biker"],
  };

  // Every line the world says. A line never reads a picture: it names things
  // by their `say` / `many`.
  const SAY = {
    pick: "Pick a place to look!",
    find: (names) => "Can you find " + names + "?",
    found: (name) => "You found the " + name + "!",
    foundAll: (n, many) => n + " " + many + "! You found them all!",
    buddy: (name) => "Peekaboo! You found " + name + "!",
    album: (got, total) => "You have found " + got + " of " + total + " things! Keep looking!",
    albumEmpty: "Find things in the pictures, and they come here!",
    sticker: (name) => "The " + name + "!",
    ghost: (place) => "Not found yet. Look in " + place + "!",
    that: (phrase) => "That's " + phrase + ".",
    win: "You found everything!",
    shadows: "Tricky! Find the shadows!",
    trickier: "Next time, a trickier picture!",
    look: "Look here!",
    clue: (kind, phrase) => "the " + kind + " " + phrase,
    decoy: (name) => "Not that one! Find " + name + "!",
    popped: (name, where) => "Look! The " + name + " was hiding in the " + where + "!",
    storyStart: (friend, what) => "Oh no! " + friend + " lost " + what + "! Can you find it?",
    storyNext: (friend, what) => "Thank you! Now " + friend + " needs " + what + ".",
    storyCount: (friend, what) => "Thank you! Now " + friend + " needs " + what + ". Count them!",
    storyBuddy: (friend, buddy) => "Thank you! Now " + friend + " wants to find " + buddy + ". Where is " + buddy + "?",
    storyEnd: (friend) => friend + " says thank you! You found everything!",
    notYet: "Not yet! Find the one in the bubble first.",
    night: "It's dark! Move your finger to shine the flashlight!",
    lightsOn: "Lights on! You found everything!",
  };

  const SeekData = { W, SCALE, DENSE, TONES, KINDS, PLACES, LEVELS, LIKE, CLUES, FRIENDS, SAY };
  if (typeof module !== "undefined" && module.exports) module.exports = SeekData;
  global.SeekData = SeekData;
})(typeof window !== "undefined" ? window : globalThis);
