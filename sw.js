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
  "./scripts/awake.js",
  "./scripts/sounds.js",
  "./scripts/art.js",
  "./scripts/pics.js",
  "./scripts/toys.js",
  "./scripts/story-ink.js",
  "./scripts/story-scenes.js",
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
  "./scripts/td-art.js",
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
  "./scripts/seek-pics.js",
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
// PICTURES (about 25MB: the toys and scenes in the games, the puzzles, Poopa's drawings,
// his phone's launch picture). scripts/pics.js names every one with a stamp made from
// what is IN it, and they live on a shelf of their own that outlasts a build: an update
// brings the pictures that changed and keeps the rest. They used to be stored again for
// every build, so the first look after each update was the old flat drawings.
try { importScripts("./scripts/pics.js?v=" + VERSION); } catch (e) { /* the app still installs; its pictures come as they are asked for */ }
const PICS = self.JoshPics || {};
const SHELF = "josh-pictures";
const home = (path, stamp) => new URL(path, self.registration.scope).href + "?h=" + stamp;

// Onto the shelf only if it IS the picture its stamp says. A stamped picture is never asked
// for again, so an old copy from a slow server, or a hotel's sign-in page, would stay for ever.
function keep(shelf, at, stamp, res) {
  if (!res.ok) return Promise.resolve(false);
  const type = res.headers.get("content-type") || "application/octet-stream";
  return res.arrayBuffer().then((body) => crypto.subtle.digest("SHA-256", body).then((d) => {
    const hex = Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
    if (!hex.startsWith(stamp)) return false;
    return shelf.put(at, new Response(body, { headers: { "content-type": type } })).then(() => true);
  }));
}
// Apart from CORE, and after it: addAll is all-or-nothing, so one picture lost to a bad
// connection must never cost the app its scripts. THREE at a time: all 250 at once shared
// the line with the one picture he was waiting to see, and it came last. What the menus wear
// comes first, then the rooms, then the games.
const FIRST = [/toys\/(front|home|hub|games|tl-|th-small)/, /toys\/[\w-]+\.jpg$/, /./];
const inTurn = (path) => FIRST.findIndex((re) => re.test(path));
const stock = () => caches.open(SHELF).then((shelf) => {
  const todo = Object.entries(PICS).sort((a, b) => inTurn(a[0]) - inTurn(b[0]));
  const next = () => {
    if (!todo.length) return null;
    const [path, stamp] = todo.shift(), at = home(path, stamp);
    return shelf.match(at).then((mine) => mine || fetch(at, { cache: "no-cache", priority: "low" }).then((res) => keep(shelf, at, stamp, res))).catch(() => {}).then(next);
  };
  return Promise.all([next(), next(), next()]);
});
// …and the ones this build no longer shows go (while installing: a worker that is still
// busy activating keeps every request of the page waiting).
const tidy = () => caches.open(SHELF).then((shelf) => shelf.keys().then((all) => {
  const now = new Set(Object.entries(PICS).map(([path, stamp]) => home(path, stamp)));
  return now.size ? Promise.all(all.filter((r) => !now.has(r.url)).map((r) => shelf.delete(r))) : null;
}));

// A script or a style is stored under the address the page asks for it by (so the next
// look finds it, and the copy the browser fetched a moment ago serves). Anything else is
// asked for afresh: this build must never store the last build's page.
const asShipped = (u) => (/\.(js|css)$/.test(u) ? u + "?v=" + VERSION : new Request(u, { cache: "no-cache" }));

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE.map(asShipped)).catch(() => {})).then(stock).then(tidy).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== SHELF).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Only store TRUSTWORTHY responses (audit: cache poisoning). res.ok stops a 404/500
// body from shadowing the healthy precache; the content-type check stops a captive
// portal that answers 200 text/html for every URL from poisoning script/style entries:
// offline, the poisoned exact match would beat the precache fallback and the app
// would parse HTML as JS ("Unexpected token '<'", the dead shell).
const trusted = (res, isNav) => res.ok && (isNav || !/text\/html/i.test(res.headers.get("content-type") || ""));

// A PICTURE. Its address says what is in it (`?h=`, JoshToys.dated; a stylesheet writes
// its build instead, and the stamp is looked up), so the phone's own copy, if it has one, is
// the right one: it is shown AT ONCE and nobody is asked. Network-first made a picture he
// already had wait for a weak signal in the car.
const stampOf = (url) => {
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (url.origin !== self.location.origin || !/^assets\/(toys|puzzles|poopa)\//.test(path)) return null;
  const stamp = url.searchParams.get("h") || (url.searchParams.get("v") === VERSION ? PICS[path] : "");
  return stamp ? { at: home(path, stamp), stamp } : null;
};
function picture(event, pic) {
  return caches.open(SHELF).then((shelf) => shelf.match(pic.at).then((mine) => mine || fetch(event.request).then((res) => {
    event.waitUntil(keep(shelf, pic.at, pic.stamp, res.clone()).catch(() => {}));
    return res;
  })));
}

// What the phone already has for a request, when the network cannot answer. Try an EXACT
// hit first (a runtime-cached response, version query and all). If that misses, retry
// ignoring the ?v=<sha> cache-bust query so the UNVERSIONED precache (CORE lists
// "./scripts/main.js" while the page requests "…?v=<sha>") still satisfies the request —
// otherwise every script 404s to the HTML fallback offline and the app boots as a dead
// shell ("Unexpected token '<'"). Safe because ?v= only busts the cache; the file at a
// given path is identical across versions, and the network is asked first whenever the
// device IS online. index.html is the fallback ONLY for navigations — serving HTML for a
// missed script/image request corrupts it (audit: icons got HTML).
const fromPhone = (req, isNav) => caches.match(req).then((cached) => cached ||
  caches.match(req, { ignoreSearch: true }).then((loose) => loose || (isNav ? caches.match("./index.html") : undefined)));

// THIS build's own scripts and styles, by the very address that fetched them before: shown
// at once, and asked for again behind it. In the car the signal is not gone, it is weak:
// seventy files each waiting for it kept the app shut for a minute.
const builtHere = (url) => url.origin === self.location.origin && url.searchParams.get("v") === VERSION && /\.(js|css)$/.test(url.pathname);
// A page gets the network's answer (a new build shows at once) unless it takes this long.
const PAGE_WAIT_MS = 3000;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const pic = stampOf(url);
  if (pic) { event.respondWith(picture(event, pic)); return; }
  // For page navigations, bypass the HTTP cache so a fresh deploy shows
  // immediately when online (falls back to cache only when offline).
  const isNav = req.mode === "navigate";
  const fetchReq = isNav ? new Request(req, { cache: "no-store" }) : req;
  const asked = fetch(fetchReq).then((res) => {
    if (trusted(res, isNav)) {
      const copy = res.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {}));
    }
    return res;
  });
  const answer = asked.catch(() => fromPhone(req, isNav));
  if (builtHere(url)) {
    event.waitUntil(asked.catch(() => {}));
    event.respondWith(caches.open(CACHE).then((cache) => cache.match(req)).then((mine) => mine || answer));
  } else if (isNav) {
    event.waitUntil(asked.catch(() => {}));
    const late = new Promise((ok) => setTimeout(ok, PAGE_WAIT_MS)).then(() => fromPhone(req, true)).then((mine) => mine || answer);
    event.respondWith(Promise.race([answer, late]));
  } else event.respondWith(answer);
});
