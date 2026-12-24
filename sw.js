// Service worker for Josh's Games — makes it installable and work offline (great
// for car rides). Strategy: NETWORK-FIRST so online visitors always get fresh
// content (no stale-caching bugs), with a cache fallback when offline. The cache
// name is versioned (__BUILD__ is rewritten to the commit SHA at deploy time),
// and old caches are purged on activate.

const VERSION = "__BUILD__";
const CACHE = `josh-${VERSION}`;
const CORE = [
  "./",
  "./index.html",
  "./wordcards.html",
  "./styles/main.css",
  "./scripts/content.js",
  "./scripts/logic.js",
  "./scripts/effects.js",
  "./scripts/audio.js",
  "./scripts/art.js",
  "./scripts/toys.js",
  "./scripts/trace.js",
  "./scripts/stickers.js",
  "./scripts/buddy.js",
  "./scripts/framework.js",
  "./scripts/games-toys.js",
  "./scripts/games-math.js",
  "./scripts/games-logic.js",
  "./scripts/games-literacy.js",
  "./scripts/games-science.js",
  "./scripts/games-calm.js",
  "./scripts/games-fun.js",
  "./scripts/games-find.js",
  "./scripts/map-shapes.js",
  "./scripts/games-world.js",
  "./scripts/hl-content.js",
  "./scripts/games-hl-a.js",
  "./scripts/games-hl-b.js",
  "./scripts/hl-main.js",
  "./scripts/td-data.js",
  "./scripts/td-logic.js",
  "./scripts/td-render.js",
  "./scripts/td-ui.js",
  "./scripts/td-main.js",
  "./scripts/hole-data.js",
  "./scripts/hole-logic.js",
  "./scripts/hole-render.js",
  "./scripts/hole-main.js",
  "./scripts/board-data.js",
  "./scripts/board-logic.js",
  "./scripts/board-render.js",
  "./scripts/board-main.js",
  "./scripts/seek-data.js",
  "./scripts/seek-scenery.js",
  "./scripts/seek-logic.js",
  "./scripts/seek-art.js",
  "./scripts/seek-main.js",
  "./scripts/color-logic.js",
  "./scripts/color-data.js",
  "./scripts/color-main.js",
  "./scripts/jig-data.js",
  "./scripts/jig-logic.js",
  "./scripts/jig-main.js",
  "./scripts/poopa-data.js",
  "./scripts/poopa-logic.js",
  "./scripts/poopa-art.js",
  "./scripts/poopa-render.js",
  "./scripts/poopa-main.js",
  "./scripts/town-main.js",
  "./scripts/town-dig.js",
  "./scripts/town-kitchen.js",
  "./scripts/town-train.js",
  "./scripts/town-mail.js",
  "./scripts/town-garden.js",
  "./scripts/town-shapes.js",
  "./scripts/town-band.js",
  "./scripts/town-marble.js",
  "./styles/td.css",
  "./scripts/main.js",
  "./scripts/hanzi-strokes.js",
  "./scripts/hz-units.js",
  "./manifest.webmanifest",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
];
// Puzzle World's pictures (about 3MB), Poopa's drawings and the toys in the
// games (scripts/toys.js). Stored apart from CORE, one by one and
// after it: addAll is all-or-nothing, so one picture lost to a bad connection
// must never cost the app its scripts.
const PICTURES = ["puppy", "truck", "rocket", "dino", "sea", "train", "balloons", "panda", "castle", "town"]
  .flatMap((id) => ["./assets/puzzles/" + id + "-s.jpg", "./assets/puzzles/" + id + ".jpg"])
  .concat(["small", "text", "big"].map((id) => "./assets/poopa/" + id + ".webp"))
  .concat(["truck", "rocks", "pup-gold", "pup-spot", "pup-grey", "egg", "car-red", "car-blue", "cake", "finds", "sand", "balloon", "pump",
    "silly-face", "silly-hat", "silly-specs", "eaters", "flower", "tramp", "towers", "wagon", "shop", "hello", "solids", "butterfly", "spider",
    "mahjong", "hlbeat", "lanterns", "masks", "lotus", "koipond", "pondlife", "guzheng", "teaset", "zodiac", "dishes", "hlthings", "festivals", "hlstall",
    "digger", "hole", "roadwork", "roadbit", "blocks", "crane", "mixer", "mixstuff", "path", "foods", "vessel", "dish", "houses", "mailvan", "parcel",
    "bed", "gtools", "carrot", "appletree", "apple", "gbasket", "flutter", "track", "trains", "stops",
    "tl-numbers", "tl-letters", "tl-thinking", "tl-find", "tl-science", "tl-play", "tl-friends", "tl-world", "tl-huali", "tl-huali-home", "tl-bar", "tl-cards", "tl-seek", "tl-hole-town", "tl-hole-shore", "tl-hole-wild", "tl-hole-crazy", "tl-hole-hero", "tl-hole-lantern", "tl-lands",
    "band", "run", "shp-house", "shp-car", "shp-rocket", "shp-robot", "shp-tray", "heroes", "pack", "numpals", "liftoff", "fixit",
    "simon", "cardback", "door", "bubble", "worrybox", "worries", "cottage", "pizza", "plates", "bridge", "scale",
    "loco", "tank", "curtain", "glass", "piggy", "coins", "puff", "paints", "mixbowl", "chest", "blooms",
    "roads", "lane", "homecar", "seasons", "spots", "setting", "table", "web", "clock",
    "robot", "croc", "drum", "pond", "actors", "lily", "seesaw", "bells", "bugs", "baddies", "landform", "die", "homes", "bush", "cube", "talls", "kart", "house", "crayon", "dotpics",
    "crates", "hunt", "lamp", "units", "chips", "crawl", "skybits", "isocube", "families",
    "gntiles", "gnbowl", "gnlog", "gnjar", "gncookie", "gnsnow", "gnmaze", "gndie", "orchard",
    "th-animals", "th-food", "th-go", "th-sky", "th-things", "th-marks", "th-wild", "th-more", "th-people", "th-signs", "th-small",
    "th-zoo", "th-home", "th-folk", "th-about", "th-extra", "th-out", "th-bits",
    "front", "hub", "games", "home",
    "bud-raegar", "bud-river", "bud-viraj", "bud-asher", "bud-josh", "bud-red", "bud-pink", "bud-blue", "bud-gold", "bud-spots", "bud-rose",
    "bud-num3", "bud-num5", "bud-num7", "bud-star", "bud-panda", "family"].map((id) => "./assets/toys/" + id + ".webp"))
  .concat(["site", "garden", "glade", "wash", "party", "city", "kitchen", "street", "yard", "plot", "show", "playroom", "night",
    "count", "read", "puzzle", "woods", "lab", "fair", "sea", "lounge", "teahouse", "gametable", "bedroom"].map((id) => "./assets/toys/" + id + ".jpg"))
  .concat("./assets/launch.jpg");

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE).catch(() => {})
      // "no-cache" asks the server whether the browser's copy is still the right one
      // (a yes costs nothing): this build must never store the last build's picture.
      .then(() => Promise.all(PICTURES.map((u) => cache.add(new Request(u, { cache: "no-cache" })).catch(() => {})))))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Only store TRUSTWORTHY responses (audit: cache poisoning). res.ok stops a 404/500
// body from shadowing the healthy precache; the content-type check stops a captive
// portal that answers 200 text/html for every URL from poisoning script/style entries:
// offline, the poisoned exact match would beat the precache fallback and the app
// would parse HTML as JS ("Unexpected token '<'", the dead shell).
const trusted = (res, isNav) => res.ok && (isNav || !/text\/html/i.test(res.headers.get("content-type") || ""));

// PICTURES. The page asks for each one by its own build (`?v=`, JoshToys.dated), and
// this cache holds that build's pictures, so when the two agree the phone's own copy
// is the right one: show it AT ONCE and ask the server behind it. Network-first made
// a picture he already had wait for a weak signal in the car, and after 0.7s the old
// drawing stood in for it. Any other build (the first visit after a deploy, while the
// old worker is still here) takes the ordinary road below.
const ours = (url) => url.origin === self.location.origin && url.searchParams.get("v") === VERSION && /\/assets\/(toys|puzzles|poopa)\//.test(url.pathname);
function picture(event, url) {
  const req = event.request, home = url.origin + url.pathname;
  return caches.open(CACHE).then((cache) => cache.match(home).then((mine) => {
    const asked = fetch(req).then((res) => {
      if (trusted(res)) event.waitUntil(cache.put(home, res.clone()).catch(() => {}));
      return res;
    });
    if (!mine) return asked;
    event.waitUntil(asked.catch(() => {}));
    return mine;
  }));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (ours(url)) { event.respondWith(picture(event, url)); return; }
  // For page navigations, bypass the HTTP cache so a fresh deploy shows
  // immediately when online (falls back to cache only when offline).
  const isNav = req.mode === "navigate";
  const fetchReq = isNav ? new Request(req, { cache: "no-store" }) : req;
  event.respondWith(
    fetch(fetchReq)
      .then((res) => {
        if (trusted(res, isNav)) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        // Offline fallback. Try an EXACT cache hit first (a runtime-cached
        // response, version query and all). If that misses, retry ignoring the
        // ?v=<sha> cache-bust query so the UNVERSIONED precache (CORE lists
        // "./scripts/main.js" while the page requests "…?v=<sha>") still
        // satisfies the request — otherwise every script 404s to the HTML
        // fallback offline and the app boots as a dead shell ("Unexpected token
        // '<'"). Safe because ?v= only busts the cache; the file at a given path
        // is identical across versions, and network-first keeps things fresh
        // whenever the device IS online. Navigations fall back to index.html.
        caches.match(req).then((cached) =>
          cached ||
          // index.html is the fallback ONLY for navigations — serving HTML for a
          // missed script/image request corrupts it (audit: icons got HTML).
          caches.match(req, { ignoreSearch: true }).then((loose) => loose || (isNav ? caches.match("./index.html") : undefined))
        )
      )
  );
});
