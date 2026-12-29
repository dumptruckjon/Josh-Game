#!/usr/bin/env node
// 🌐 LIKE LIVE: serves this copy of the site the way GitHub's own server serves the real one,
// so the live check can be tried BEFORE anything is published (.github/workflows/rehearsal.yml).
//
//   node tools/like-live.js [--port 8099]   (then: JOSH_BASE_URL=http://localhost:8099/Josh-Game/ npm test)
//   node tools/like-live.js --check         (asks itself for the page, and for one script twice, and stops)
//
// Why. tests/helpers.js serves the files bare. The live check of run #652 was red on 47 tests
// of a site that was fine, because the real server does four things that one does not: the site
// lives in a folder, the build's name is written into the addresses, a file is good for ten
// minutes and then asked about again ("not changed", 304), and every answer takes a moment.
// And the ten minutes began when somebody ELSE asked for the file (`age`), so they are up at a
// different moment for each: this one gave them all the same age, rehearsed 1783 tests with no
// red, and run #653 went red on 14 pages where some files were asked about and some were not.
"use strict";
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto"), zlib = require("node:zlib");
const ROOT = path.join(__dirname, ".."), AT = "/Josh-Game/", BUILD = "11be0000", made = new Map();
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webmanifest": "application/manifest+json",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml" };
// (the files the deploy writes the build's name into: read from the deploy itself, never a second list)
const STAMPED = (fs.readFileSync(path.join(ROOT, ".github/workflows/deploy.yml"), "utf8").match(/sed -i "s\/__BUILD__[^"]*"([^\n]*)/) || ["", ""])[1].trim().split(/\s+/);

function likeLive({ wait = 25, age = 600 } = {}) {
  return http.createServer((req, res) => setTimeout(() => {
    const p = decodeURIComponent(req.url.split("?")[0]);
    let rel = p.startsWith(AT) ? p.slice(AT.length) || "index.html" : null, file = rel && path.join(ROOT, rel);
    if (!file || !file.startsWith(ROOT + path.sep) || /(^|\/)(\.git|node_modules)(\/|$)/.test(rel) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { "content-type": TYPES[".html"] });
      return res.end("<!doctype html><title>404</title>There isn't a GitHub Pages site here.");
    }
    const type = TYPES[path.extname(file)] || "application/octet-stream", small = /text|javascript|json/.test(type) && /gzip/.test(req.headers["accept-encoding"] || "");
    const key = rel + (small ? " small" : "");
    if (!made.has(key)) {
      let body = fs.readFileSync(file);
      if (STAMPED.includes(rel)) body = Buffer.from(body.toString("utf8").replaceAll("__BUILD__", BUILD));
      const etag = (small ? "W/" : "") + '"' + crypto.createHash("md5").update(body).digest("hex") + '"';
      made.set(key, { etag, body: small ? zlib.gzipSync(body) : body });
    }
    const { etag, body } = made.get(key), head = { etag, "cache-control": "max-age=" + age, age: String(parseInt(etag.replace(/\W/g, "").slice(-6), 16) % Math.max(1, Math.floor(age * 0.9))), vary: "Accept-Encoding", "access-control-allow-origin": "*" };
    if (req.headers["if-none-match"] === etag) { res.writeHead(304, head); return res.end(); }
    res.writeHead(200, { ...head, "content-type": type, "content-length": body.length, ...(small ? { "content-encoding": "gzip" } : {}) });
    res.end(body);
  }, wait));
}
module.exports = { likeLive, AT, BUILD, STAMPED };

if (require.main === module) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
  const check = process.argv.includes("--check"), server = likeLive();
  server.listen(check ? 0 : +arg("--port", 8099), async () => {
    const url = "http://localhost:" + server.address().port + AT;
    if (!check) { console.log("like the live site: " + url); return; }
    const page = await fetch(url), html = await page.text(), first = html.match(/scripts\/main\.js\?v=[^"]+/)[0];
    const one = await fetch(url + first), again = await new Promise((ok) => http.get(url + first, { headers: { "accept-encoding": "gzip", "if-none-match": one.headers.get("etag") } }, (r) => { r.resume(); ok(r.statusCode); }));
    const ages = await Promise.all((html.match(/scripts\/[\w-]+\.js\?v=[^"]+/g) || []).map(async (f) => +(await fetch(url + f)).headers.get("age")));
    console.log(`the page ${page.status}, ${first} ${one.status}, asked again ${again}, ${new Set(ages).size} different ages, a file that is not there ${(await fetch(url + "nope.js")).status}`);
    server.closeAllConnections(); server.close();
  });
}
