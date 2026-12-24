#!/usr/bin/env node
// The World maps as plain pictures, for tools/tile-sheets.py to put on the shelf:
//   node tools/tile-maps.js DIR      → DIR/EUROPE_MAP.png …
const fs = require("fs"), path = require("path");
const maps = require("../scripts/map-shapes.js");
const { launchBrowser } = require("../tests/helpers.js");
(async () => {
  const out = process.argv[2];
  if (!out) { console.log(Object.keys(maps).length + " maps: " + Object.keys(maps).join(" ") + " — say where to put them"); return; }
  fs.mkdirSync(out, { recursive: true });
  const b = await launchBrowser();
  const p = await (await b.newContext({ viewport: { width: 340, height: 400 }, deviceScaleFactor: 2 })).newPage();
  for (const k of Object.keys(maps)) {
    const [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(maps[k].svg);
    await p.setViewportSize({ width: +w, height: +h });
    await p.setContent('<body style="margin:0"><div style="width:' + w + "px;height:" + h + 'px">' + maps[k].svg + "</div></body>");
    await p.screenshot({ path: path.join(out, k + ".png") });
  }
  await b.close();
})();
