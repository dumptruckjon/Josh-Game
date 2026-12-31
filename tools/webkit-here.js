#!/usr/bin/env node
// A real Safari engine (WebKitGTK) on this machine, where Playwright's own is not to be had.
// Once: apt-get install -y webkit2gtk-driver xvfb. Then, from a script:
//   const { open } = require("./tools/webkit-here.js");
//   const w = await open(process.cwd());      // serves this folder and opens the front door, 402 x 874
//   await w.ev((h) => { location.hash = h; }, "#home"); await w.shot("/tmp/x.png"); await w.close();
// `ev` runs a function in the page (it may be async), `rss` is the page's own memory in MB. PAGE=wordcards.html
// opens that page. It is not his phone: the engine is Safari's, the fonts and the graphics are this machine's.
const { spawn, execSync } = require("child_process"), http = require("http"), fs = require("fs");
const req = (port, m, p, b) => new Promise((ok, no) => { const d = b ? JSON.stringify(b) : ""; const r = http.request({ port, host: "127.0.0.1", method: m, path: p, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(d) } }, (x) => { let s = ""; x.on("data", (c) => s += c); x.on("end", () => { let v; try { v = JSON.parse(s).value; } catch (e) { return no(new Error(s.slice(0, 200))); } v && v.error ? no(new Error(v.error + ": " + String(v.message).slice(0, 300))) : ok(v); }); }); r.on("error", no); r.end(d); });
exports.open = async (tree, w, h, disp) => {
  const { startServer } = require(tree + "/tests/helpers.js"); if (process.env.CC) { const h=require("http"), o=h.ServerResponse.prototype.writeHead; h.ServerResponse.prototype.writeHead=function(c,hd){ return o.call(this,c,Object.assign({},hd,{"cache-control":process.env.CC})); }; } const s = await startServer(); const port = 4400 + Math.floor(Math.random() * 500), D = ":" + (disp || 90 + Math.floor(Math.random() * 9));
  const x = spawn("Xvfb", [D, "-screen", "0", "1400x1400x24"], { stdio: "ignore", detached: false }); await new Promise((r) => setTimeout(r, 700));
  const d = spawn("WebKitWebDriver", ["--port=" + port], { stdio: "ignore", env: Object.assign({}, process.env, { DISPLAY: D, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: "1", GDK_BACKEND: "x11", LIBGL_ALWAYS_SOFTWARE: "1" }) }); await new Promise((r) => setTimeout(r, 700));
  const bye = () => { try { d.kill(); x.kill(); execSync("ps -eo pid,args | grep \"[M]iniBrowser\" >/dev/null"); } catch (e) {} }; process.on("exit", bye); process.on("SIGTERM", () => { bye(); process.exit(9); });
  const v = await req(port, "POST", "/session", { capabilities: { alwaysMatch: { "webkitgtk:browserOptions": { binary: "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser", args: ["--automation"] } } } }), id = "/session/" + v.sessionId;
  await req(port, "POST", id + "/timeouts", { script: 30000, pageLoad: 60000 });
  await req(port, "POST", id + "/window/rect", { width: w || 402, height: (h || 874) + 90 }).catch(() => {});
  await req(port, "POST", id + "/url", { url: s.baseURL + (process.env.PAGE || "") });
  const ev = (fn, ...a) => req(port, "POST", id + "/execute/async", { script: "var done = arguments[arguments.length-1], a = [].slice.call(arguments, 0, -1); Promise.resolve().then(function(){ return (" + fn + ").apply(null, a); }).then(function(v){ done({v:v}); }, function(e){ done({e:String(e)+' '+String(e && e.stack)}); });", args: a }).then((r) => { if (r && r.e) throw new Error(r.e); return r && r.v; });
  const kids = () => { const all = execSync("ps -eo pid,ppid,rss,comm").toString().split("\n").map((l) => l.trim().split(/\s+/)); const mine = new Set([String(d.pid)]); for (let k = 0; k < 6; k++) for (const l of all) if (mine.has(l[1])) mine.add(l[0]); return all.filter((l) => mine.has(l[0]) && /WebKitWebPro/.test(l[3] || "")); };
  return { ev, base: s.baseURL, v, rss: () => kids().map((k) => Math.round(k[2] / 1024)), shot: async (f) => fs.writeFileSync(f, Buffer.from(await req(port, "GET", id + "/screenshot"), "base64")), close: async () => { await req(port, "DELETE", id).catch(() => {}); d.kill(); x.kill(); s.server.close(); } };
};
if (require.main === module) console.log("webkit-here: " + ["Xvfb", "WebKitWebDriver"].map((x) => { try { execSync("command -v " + x); return x + " is here"; } catch (e) { return x + " is missing"; } }).join(", ") + " (2 parts; apt-get install -y webkit2gtk-driver xvfb)");
