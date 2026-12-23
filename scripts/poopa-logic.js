// POOPA's engine: PURE (no DOM, no clock, seeded), stepped 60 times a second.
// poopa-main.js feeds it a finger and draws what it says; the tests play whole
// books of it in node. Every rule is Josh's (see poopa-data.js):
//   · only Poopa eats, only Poopa grows, only Poopa spits (only poop), only
//     Poopa brushes. The friends only play.
//   · he can never lose. Yucky teeth just want brushing, a bouncy friend just
//     bounces him, junk that gets away comes back, and the BANG is the prize.
//
// A page (`st.phase`): play → (its bites eaten) → full
//   a page with a bang: play → last (one cookie) → wobble → bang → (back page: pyramid) → full
//   brush: any time his teeth are dirty, and he must when they are yucky.
(function (global) {
  "use strict";
  const D = (typeof module !== "undefined" && module.exports) ? require("./poopa-data.js") : global.PoopaData;
  const { W, H, OVAL, LOOKS, PAGES, JUNK, BOOKS, RULES: R, TEETH } = D;
  const DT = 1 / 60, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- The rim: how far it is from the middle, in every direction ------------
  const CX = 50, CY = 70, N = 180;
  const RIM = (() => {
    const out = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, ux = Math.cos(a), uy = Math.sin(a);
      let best = 0;
      for (let k = 0; k < OVAL.length; k++) {
        const [x1, y1] = OVAL[k], [x2, y2] = OVAL[(k + 1) % OVAL.length];
        const ex = x2 - x1, ey = y2 - y1, det = ux * -ey + uy * ex;
        if (Math.abs(det) < 1e-9) continue;
        const px = x1 - CX, py = y1 - CY;
        const t = (px * -ey + py * ex) / det, s = (ux * py - uy * px) / det;
        if (t > 0 && s >= 0 && s <= 1) best = Math.max(best, t);
      }
      out.push(best);
    }
    return out;
  })();
  function rim(a) {
    const f = ((a / TAU) % 1 + 1) % 1 * N, i = Math.floor(f);
    return lerp(RIM[i % N], RIM[(i + 1) % N], f - i);
  }
  const at = (a, k) => ({ x: CX + Math.cos(a) * rim(a) * k, y: CY + Math.sin(a) * rim(a) * k });
  // keep a point inside the rim, `m` units from it; true if it was outside
  function hold(o, m) {
    const dx = o.x - CX, dy = o.y - CY, d = Math.hypot(dx, dy);
    const lim = Math.max(1, rim(Math.atan2(dy, dx)) - m);
    if (d <= lim) return false;
    o.x = CX + (dx / d) * lim; o.y = CY + (dy / d) * lim;
    return true;
  }

  // ---- Chance: seeded, and part of the state ---------------------------------
  function rnd(st) {
    st.r = (st.r + 0x6d2b79f5) | 0;
    let t = Math.imul(st.r ^ (st.r >>> 15), 1 | st.r);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const between = (st, a, b) => a + rnd(st) * (b - a);
  const emit = (st, t, o) => { st.ev.push(Object.assign({ t }, o)); };

  const bookOf = (n) => BOOKS[clamp(Math.floor(n) || 1, 1, BOOKS.length) - 1];
  const looksAt = (page, f) => { let k = PAGES[page].looks[0][0]; for (const [id, from] of PAGES[page].looks) if (f >= from - 1e-9) k = id; return k; };

  // ---- A page ------------------------------------------------------------------
  function create(book, page, seed, opts) {
    const b = bookOf(book), pg = clamp(Math.floor(page) || 0, 0, PAGES.length - 1);
    const st = {
      book, page: pg, r: (seed | 0) || 1, t: 0, phase: "play", clock: 0, ev: [],
      eaten: 0, need: b.need[pg], dirt: clamp((opts && opts.dirt) || 0, 0, 1), yucky: false,
      born: pg > 0, wait: 0, quiet: 0, ids: 1, made: 0,
      P: { x: CX, y: pg === 1 ? 84 : 80, vx: 0, vy: 0, h: PAGES[pg].h[0], look: looksAt(pg, 0), dir: 1, walk: 0, chew: 0, squash: 0 },
      F: [], J: [], C: [], S: [], teeth: null,
    };
    for (let i = 0; i < 3 + (pg > 0 ? 1 : 0); i++) addFriend(st, i);
    const cans = [0, 2, 3, 3][pg];
    const spots = [[], [-2.45, 0.35], [-2.3, -0.62, 1.95], [-2.3, -0.62, 1.95]][pg];
    for (let i = 0; i < cans; i++) {
      const p = at(spots[i], 0.86);
      st.C.push({ id: st.ids++, a: spots[i], x: p.x, y: p.y, hits: 0, open: false, t: 0, shake: 0 });
    }
    const n = [4, 3, 3, 3][pg];
    for (let i = 0; i < n; i++) drop(st, true);
    if (st.dirt >= 1) st.yucky = true;
    return st;
  }

  // Poopa's body: an oval, a bit kinder than the drawing.
  function body(st) {
    const P = st.P, w = P.h * LOOKS[P.look].ar;
    return { rx: w * 0.42, ry: P.h * 0.42, w };
  }
  const touches = (st, x, y, more) => {
    const b = body(st), dx = (x - st.P.x) / (b.rx + more), dy = (y - st.P.y) / (b.ry + more);
    return dx * dx + dy * dy <= 1;
  };
  const friendsH = (f) => (f.kind === "kid" ? 12 : 19);

  const KINDS = Object.keys(JUNK);
  function kindFor(st) {
    // what is new in this book turns up often
    const b = bookOf(st.book), acts = KINDS.filter((k) => JUNK[k].act && b[JUNK[k].act]);
    if (acts.length && rnd(st) < 0.42) return acts[Math.floor(rnd(st) * acts.length)];
    let k = KINDS[Math.floor(rnd(st) * KINDS.length)];
    if (k === st.lastKind) k = KINDS[(KINDS.indexOf(k) + 1) % KINDS.length];
    st.lastKind = k;
    return k;
  }
  function junk(st, k, x, y) {
    const b = bookOf(st.book), act = JUNK[k].act;
    const j = { id: st.ids++, k, x, y, vx: 0, vy: 0, z: 0, vz: 0, a: 0, rest: 0, hops: act === "hop" ? b.hop : 0, wait: 0 };
    if (act === "roll" && b.roll) { const t = between(st, 0, TAU); j.rx = Math.cos(t); j.ry = Math.sin(t); }
    if (act === "float" && b.float) j.f = between(st, 0, TAU);
    st.J.push(j);
    st.made++;
    return j;
  }
  // a clear spot: inside the rim, off Poopa, away from the other junk
  function clearSpot(st) {
    let best = null, score = -1;
    for (let i = 0; i < 24; i++) {
      const p = at(between(st, 0, TAU), Math.sqrt(between(st, 0.04, 0.74)));
      let near = 99;
      for (const j of st.J) near = Math.min(near, Math.hypot(j.x - p.x, j.y - p.y));
      for (const c of st.C) near = Math.min(near, Math.hypot(c.x - p.x, c.y - p.y) - 6);
      const inBody = touches(st, p.x, p.y, 6) ? 40 : 0;
      const s = Math.min(near, 30) - inBody;
      if (s > score || !best) { score = s; best = p; }
    }
    return best;
  }
  function drop(st, already) {
    const p = clearSpot(st), j = junk(st, kindFor(st), p.x, p.y);
    if (!already) { j.z = 60; j.vz = -20; }
    return j;
  }

  function addFriend(st, i) {
    const kind = ["f1", "f2", "f3", "kid"][i];
    st.F.push({ id: st.ids++, kind, x: 0, y: 0, z: 0, vz: 0, mode: "rim", slot: i, a: 0, dir: 1, t: 0, spin: 0, laugh: 0, tx: 0, ty: 0, aim: null });
    const f = st.F[st.F.length - 1], p = slotAt(st, f);
    f.x = p.x; f.y = p.y;
  }
  // They run round the rim holding hands, one behind the other.
  function slotAt(st, f) {
    const a = -2.2 + st.t * 0.22 * (1 + st.book * 0.05) - f.slot * 0.36;
    const p = at(a, 0.83);
    return { x: p.x, y: p.y, a };
  }

  // ---- What the child does -----------------------------------------------------
  const needSpit = (st) => st.phase === "play" && ((!st.born && st.eaten >= 2) || (!edible(st).length && st.C.some((c) => !c.open)));
  const edible = (st) => st.J.filter((j) => !j.eat);
  const canBrush = (st) => st.phase === "play" && st.dirt > 0.2;

  function spit(st) {
    if (st.phase !== "play" || st.wait > 0) return false;
    const P = st.P, m = mouthAt(st);
    st.wait = R.spitWait;
    P.squash = 0.6;
    let s = null;
    if (!st.born && st.eaten >= 1) {
      // the fourth friend: out he comes, to a clear place inside the rim
      const a = Math.atan2(CY - P.y, CX - P.x) + between(st, -0.9, 0.9), p = { x: P.x + Math.cos(a) * 30, y: P.y + Math.sin(a) * 30 };
      if (Math.hypot(P.x - CX, P.y - CY) < 12) { p.x = P.x + P.dir * 28; p.y = P.y + 8; }
      hold(p, 14);
      st.born = true;
      s = { what: "kid", tx: p.x, ty: p.y };
    } else {
      const shut = st.C.filter((c) => !c.open).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
      if (shut) s = { what: "glob", can: shut.id, tx: shut.x, ty: shut.y - 6 };
      else {
        const f = st.F.filter((q) => q.mode !== "splat").sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
        if (f && rnd(st) < 0.8) s = { what: "glob", friend: f.id, tx: f.x, ty: f.y };
        else { const p = { x: P.x + P.dir * 34, y: P.y + 10 }; hold(p, 8); s = { what: "glob", tx: p.x, ty: p.y }; }
      }
    }
    Object.assign(s, { id: st.ids++, x0: m.x, y0: m.y, x: m.x, y: m.y, t: 0, T: Math.max(R.spitFly, Math.hypot(s.tx - m.x, s.ty - m.y) / 130) });
    if (Math.abs(s.tx - P.x) > 3) P.dir = s.tx > P.x ? 1 : -1;
    st.S.push(s);
    emit(st, "spit", { what: s.what });
    return true;
  }
  function mouthAt(st) {
    const P = st.P, L = LOOKS[P.look], b = body(st);
    return { x: P.x + (L.mouth[0] - 0.5) * b.w * P.dir, y: P.y + (L.mouth[1] - 0.5) * P.h };
  }

  function startBrush(st) {
    if (!canBrush(st)) return false;
    st.phase = "brush";
    st.clock = 0;
    const d = clamp(st.dirt, 0.45, 1);
    st.teeth = TEETH.map((t, i) => ({ i, d: clamp(d * between(st, 0.85, 1.1), 0.35, 1), done: false }));
    emit(st, "brush");
    return true;
  }
  // The brush moved from a to b, in the mouth's own units (100 wide).
  function rub(st, x0, y0, x1, y1) {
    if (st.phase !== "brush" || !st.teeth || st.clock < 0) return 0;
    const dx = x1 - x0, dy = y1 - y0, len = Math.min(30, Math.hypot(dx, dy));
    if (len < 0.2) return 0;
    let got = 0;
    for (const t of st.teeth) {
      if (t.done) continue;
      const q = TEETH[t.i], u = clamp(((q.x - x0) * dx + (q.y - y0) * dy) / (dx * dx + dy * dy), 0, 1);
      const d = Math.hypot(q.x - (x0 + dx * u), q.y - (y0 + dy * u));
      if (d < R.rubR) got += wash(st, t, len / R.rub);
    }
    return got;
  }
  // A tap (or a key) on a tooth is a rub too: nobody has to be able to drag.
  function dab(st, x, y) {
    if (st.phase !== "brush" || !st.teeth || st.clock < 0) return false;
    let best = null, bd = R.rubR * 1.25;
    for (const t of st.teeth) { if (t.done) continue; const q = TEETH[t.i], d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = t; } }
    if (!best) return false;
    wash(st, best, R.tapRub);
    return true;
  }
  function dabNext(st) {
    const t = st.phase === "brush" && st.teeth && st.teeth.find((q) => !q.done);
    return t ? dab(st, TEETH[t.i].x, TEETH[t.i].y) : false;
  }
  function wash(st, t, k) {
    t.d -= k;
    if (t.d > 0.02) return k;
    t.d = 0;
    t.done = true;
    const left = st.teeth.filter((q) => !q.done).length;
    emit(st, "tooth", { i: t.i, left });
    if (!left) { st.dirt = 0; st.yucky = false; st.clock = -1.1; emit(st, "clean"); }
    return k;
  }
  // full and wobbling: poke him, and the bang comes sooner
  function poke(st) {
    if (st.phase !== "wobble") return false;
    st.clock += R.poke;
    st.P.squash = 1;
    emit(st, "poke");
    return true;
  }

  // ---- One step ------------------------------------------------------------------
  // input: { x, y } where the finger is, or null
  function step(st, input) {
    st.t += DT;
    if (st.wait > 0) st.wait -= DT;
    if (st.phase === "brush") { if (st.clock < 0) { st.clock += DT; if (st.clock >= 0) { st.phase = "play"; st.teeth = null; st.clock = 0; st.quiet = 0; } } return st; }
    if (st.phase === "bang" || st.phase === "pyramid" || st.phase === "full") { ending(st); return st; }
    movePoopa(st, input);
    moveFriends(st);
    moveSpit(st);
    moveCans(st);
    moveJunk(st);
    if (st.phase === "play") supply(st);
    if (st.phase === "wobble") {
      st.clock += DT;
      if (st.clock >= R.wobble) bang(st);
    }
    st.quiet += DT;
    return st;
  }

  function movePoopa(st, input) {
    const P = st.P, b = body(st);
    let gx = 0, gy = 0;
    if (input && st.phase !== "wobble") {
      const dx = input.x - P.x, dy = input.y - P.y, d = Math.hypot(dx, dy);
      if (d > 0.4) { const v = Math.min(R.speed, d * 7); gx = (dx / d) * v; gy = (dy / d) * v; }
    }
    const k = 1 - Math.exp(-DT * 13);
    P.vx += (gx - P.vx) * k; P.vy += (gy - P.vy) * k;
    P.x += (P.vx + (P.kx || 0)) * DT; P.y += (P.vy + (P.ky || 0)) * DT;
    P.kx = (P.kx || 0) * 0.92; P.ky = (P.ky || 0) * 0.92;
    // he stays on the page: a big Poopa has less room to waddle in
    const dx = P.x - CX, dy = P.y - CY, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx);
    const k2 = P.h > 60 ? 1.12 : 0.92, out = 1 / Math.hypot(Math.cos(a) / (b.rx * k2), Math.sin(a) / (b.ry * k2));
    const lim = Math.max(9, rim(a) - out);
    if (d > lim) { P.x = CX + (dx / d) * lim; P.y = CY + (dy / d) * lim; }
    const sp = Math.hypot(P.vx, P.vy);
    P.walk += sp * DT;
    if (Math.abs(P.vx) > 6) P.dir = P.vx > 0 ? 1 : -1;
    P.chew = Math.max(0, P.chew - DT * 3.2);
    P.squash = Math.max(0, P.squash - DT * 2.6);
  }

  function growTo(st) {
    const P = st.P, pg = PAGES[st.page], f = clamp(st.eaten / st.need, 0, 1);
    P.h = lerp(pg.h[0], pg.h[1], Math.pow(f, pg.last ? 1.25 : 1));
    const look = looksAt(st.page, f);
    if (look !== P.look) { P.look = look; emit(st, "look", { look }); }
  }

  function bite(st, j) {
    j.eat = 0.0001;
    st.P.chew = 1;
    st.quiet = 0;
    if (j.k === "cookie") {
      st.phase = "wobble"; st.clock = 0;
      emit(st, "lastbite", { x: j.x, y: j.y });
      return;
    }
    st.eaten++;
    st.dirt = Math.min(1, st.dirt + 1 / bookOf(st.book).brush);
    growTo(st);
    emit(st, "bite", { k: j.k, x: j.x, y: j.y, n: st.eaten, of: st.need });
    if (st.dirt >= 0.999 && !st.yucky) { st.yucky = true; st.dirt = 1; emit(st, "yucky"); }
    pageDone(st);
  }
  function pageDone(st) {
    if (st.phase !== "play" || st.eaten < st.need || !st.born) return;
    if (!PAGES[st.page].bang) { st.phase = "full"; st.clock = 0; emit(st, "full"); return; }
    // everything else rolls off the page, and one little cookie comes down
    st.phase = "last";
    for (const j of st.J) if (!j.eat) j.gone = 1;
    const p = { x: CX, y: st.P.y > CY ? 20 : 118 };
    const c = { id: st.ids++, k: "cookie", x: p.x, y: p.y, vx: 0, vy: 0, z: 70, vz: -10, a: 0, rest: 0, hops: 0, wait: 0 };
    hold(c, 9);
    st.J.push(c);
    emit(st, "last");
  }

  function moveJunk(st) {
    const b = bookOf(st.book), P = st.P, m = mouthAt(st);
    for (const j of st.J) {
      if (j.eat) {
        j.eat += DT / 0.16;
        const k = Math.min(1, j.eat);
        j.x += (m.x - j.x) * k * 0.4; j.y += (m.y - j.y) * k * 0.4; j.z *= 0.8;
        continue;
      }
      if (j.gone) { j.gone += DT * 2; continue; }
      const act = JUNK[j.k] ? JUNK[j.k].act : null;
      if (j.wait > 0) j.wait -= DT;
      if (j.z > 0 || j.vz > 0) {
        j.vz -= 150 * DT;
        j.z += j.vz * DT;
        if (j.z <= 0) { j.z = 0; const hard = j.vz < -40; j.vz = hard ? -j.vz * 0.28 : 0; if (hard) emit(st, "land", { x: j.x, y: j.y }); }
      } else {
        if (act === "roll" && j.rx != null) { j.x += j.rx * b.roll * DT; j.y += j.ry * b.roll * DT; j.a += b.roll * DT * 0.13 * Math.sign(j.rx || 1); }
        if (act === "float" && j.f != null) { j.f += DT * 1.1; j.x += Math.cos(j.f * 1.7) * b.float * DT; j.y += Math.sin(j.f * 1.1) * b.float * DT; }
        const fr = Math.exp(-DT * 2.4);
        j.vx *= fr; j.vy *= fr;
      }
      j.x += j.vx * DT; j.y += j.vy * DT;
      const s = Math.hypot(j.vx, j.vy);
      if (s > 2) j.a += s * DT * 0.09 * Math.sign(j.vx || 1);
      if (hold(j, 7)) {
        const a = Math.atan2(j.y - CY, j.x - CX), nx = Math.cos(a), ny = Math.sin(a);
        const v = j.vx * nx + j.vy * ny;
        if (v > 0) { j.vx -= 1.7 * v * nx; j.vy -= 1.7 * v * ny; }
        if (j.rx != null) { const q = j.rx * nx + j.ry * ny; if (q > 0) { j.rx -= 2 * q * nx; j.ry -= 2 * q * ny; } }
      }
      if (j.z > 9) continue; // still in the air
      if (!touches(st, j.x, j.y, R.reach)) {
        // a sock sees him coming, and hops off — a few times, then it is tired
        if (j.hops > 0 && j.wait <= 0 && st.phase === "play" && touches(st, j.x, j.y, R.reach + 8)) {
          const a = Math.atan2(j.y - P.y, j.x - P.x) + between(st, -0.8, 0.8);
          j.hops--; j.wait = 0.5;
          j.vx = Math.cos(a) * 52; j.vy = Math.sin(a) * 52; j.vz = 46; j.z = 0.1;
          emit(st, "hop", { x: j.x, y: j.y });
        }
        continue;
      }
      if (st.phase === "wobble" || (st.phase === "last" && j.k !== "cookie")) continue;
      if (st.yucky && j.k !== "cookie") {
        // yucky teeth: he cannot chomp. It bounces off his nose.
        if (j.wait <= 0) {
          const a = Math.atan2(j.y - P.y, j.x - P.x);
          j.wait = 0.7;
          j.vx = Math.cos(a) * 44; j.vy = Math.sin(a) * 44; j.vz = 26; j.z = 0.1;
          emit(st, "yuck", { x: j.x, y: j.y });
        }
        continue;
      }
      if (st.eaten < st.need || j.k === "cookie") bite(st, j);
    }
    st.J = st.J.filter((j) => !(j.eat > 1) && !(j.gone > 2));
  }

  // There is always something to eat, or a can to spit at: he can never be stuck.
  function supply(st) {
    st.sup = (st.sup || 0) + DT;
    const lying = edible(st).length;
    if (!st.C.length) {
      if (st.sup > 0.9 && lying < Math.min(4, st.need - st.eaten + 1)) { st.sup = 0; drop(st); }
      return;
    }
    for (const c of st.C) {
      if (!c.open) continue;
      c.t += DT;
      // when the floor is nearly clean, the lid flips back on: spit again
      if (c.t > 2.2 && lying <= 1) { c.open = false; c.hits = 0; c.t = 0; emit(st, "shut", { x: c.x, y: c.y }); }
    }
  }

  function moveCans(st) {
    const b = bookOf(st.book);
    for (const c of st.C) {
      c.shake = Math.max(0, c.shake - DT * 2);
      if (b.dance && !c.open && st.phase === "play") {
        c.a += (b.dance / 60) * DT * (c.id % 2 ? 1 : -1);
        const p = at(c.a, 0.86);
        c.x = p.x; c.y = p.y;
      }
    }
  }

  function moveSpit(st) {
    for (const s of st.S) {
      s.t += DT;
      const k = Math.min(1, s.t / s.T);
      const c = s.can && st.C.find((q) => q.id === s.can), f = s.friend && st.F.find((q) => q.id === s.friend);
      if (c) { s.tx = c.x; s.ty = c.y - 6; } else if (f) { s.tx = f.x; s.ty = f.y - 4; }
      s.x = lerp(s.x0, s.tx, k); s.y = lerp(s.y0, s.ty, k);
      s.z = Math.sin(k * Math.PI) * 9;
      if (k < 1) continue;
      s.done = true;
      if (s.what === "kid") {
        addFriend(st, 3);
        const q = st.F[st.F.length - 1];
        q.x = s.tx; q.y = s.ty; q.mode = "splat"; q.t = 1.0; q.laugh = 1.2;
        emit(st, "born", { x: s.tx, y: s.ty });
        pageDone(st);
      } else if (c && !c.open) {
        c.hits++; c.shake = 1;
        if (c.hits < bookOf(st.book).lids) emit(st, "hit", { x: c.x, y: c.y - 6, left: bookOf(st.book).lids - c.hits });
        else open(st, c);
      } else if (f) {
        f.mode = "splat"; f.t = 0.9; f.laugh = 1.1;
        emit(st, "splat", { x: f.x, y: f.y, friend: true });
      } else emit(st, "splat", { x: s.tx, y: s.ty });
    }
    st.S = st.S.filter((s) => !s.done);
  }
  function open(st, c) {
    c.open = true; c.t = 0; c.hits = 0;
    st.quiet = 0;
    const n = 3 + (rnd(st) < 0.5 ? 1 : 0);
    const a0 = Math.atan2(CY - c.y, CX - c.x);
    for (let i = 0; i < n && st.J.length < 9; i++) {
      const j = junk(st, kindFor(st), c.x, c.y - 4), a = a0 + (i - (n - 1) / 2) * 0.5 + between(st, -0.12, 0.12), v = between(st, 34, 62);
      j.vx = Math.cos(a) * v; j.vy = Math.sin(a) * v; j.z = 6; j.vz = between(st, 48, 64); j.wait = 0.3;
    }
    emit(st, "lid", { x: c.x, y: c.y - 8 });
  }

  // They only play: round the rim, then one runs in — to bounce off Poopa, or
  // (in a harder book) to kick the junk away.
  function moveFriends(st) {
    const b = bookOf(st.book), P = st.P;
    st.next = st.next == null ? b.dash : st.next - DT;
    if (st.next <= 0 && st.phase === "play") {
      const idle = st.F.filter((f) => f.mode === "rim");
      st.next = b.dash * between(st, 0.75, 1.3);
      if (idle.length) {
        const f = idle[Math.floor(rnd(st) * idle.length)], js = edible(st).filter((j) => j.z <= 0);
        f.mode = "dash"; f.t = 0; f.aim = null;
        if (js.length && rnd(st) < b.kick) f.aim = js[Math.floor(rnd(st) * js.length)].id;
        emit(st, "dash", { id: f.id });
      }
    }
    for (const f of st.F) {
      const h = slotAt(st, f), px = f.x;
      f.laugh = Math.max(0, f.laugh - DT);
      if (f.z > 0 || f.vz > 0) { f.vz -= 130 * DT; f.z = Math.max(0, f.z + f.vz * DT); if (f.z === 0) f.vz = 0; }
      if (f.mode === "rim") {
        const k = 1 - Math.exp(-DT * 5);
        f.x += (h.x - f.x) * k; f.y += (h.y - f.y) * k;
      } else if (f.mode === "back") {
        if (go(f, h.x, h.y, b.run * 1.15)) f.mode = "rim";
      } else if (f.mode === "splat") {
        f.t -= DT; f.spin += DT * 9;
        if (f.t <= 0) { f.mode = "back"; f.spin = 0; }
      } else if (f.mode === "dash") {
        f.t += DT;
        const j = f.aim && st.J.find((q) => q.id === f.aim && !q.eat && !q.gone);
        if (f.aim && !j) f.aim = null;
        const tx = j ? j.x : P.x, ty = j ? j.y : P.y;
        go(f, tx, ty, b.run);
        if (j && Math.hypot(j.x - f.x, j.y - f.y) < 5) {
          const a = Math.atan2(ty - h.y, tx - h.x) + between(st, -0.7, 0.7);
          j.vx = Math.cos(a) * 56; j.vy = Math.sin(a) * 56; j.vz = 24; j.z = 0.1; j.wait = 0.35;
          f.mode = "back"; f.laugh = 0.9;
          emit(st, "kick", { x: j.x, y: j.y });
        } else if (!j && touches(st, f.x, f.y, 3)) {
          boing(st, f);
        } else if (f.t > 5 || st.phase !== "play") f.mode = "back";
      }
      if (Math.abs(f.x - px) > 0.02) f.dir = f.x > px ? 1 : -1;
    }
  }
  function go(f, x, y, v) {
    const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy), s = v * DT;
    if (d <= s) { f.x = x; f.y = y; return true; }
    f.x += (dx / d) * s; f.y += (dy / d) * s;
    return false;
  }
  function boing(st, f) {
    const P = st.P, a = Math.atan2(f.y - P.y, f.x - P.x), small = clamp(30 / P.h, 0.12, 1.2);
    P.kx = -Math.cos(a) * 78 * small; P.ky = -Math.sin(a) * 78 * small;
    P.squash = 1;
    f.mode = "back"; f.laugh = 1.4; f.vz = 44; f.z = 0.1;
    emit(st, "boing", { x: f.x, y: f.y });
  }

  function bang(st) {
    st.phase = "bang"; st.clock = 0;
    st.J = []; st.S = [];
    st.F.forEach((f, i) => { f.mode = "splat"; f.t = 9; f.laugh = 9; f.bx = Math.cos(i * 1.9 + 0.6) * 60; f.by = Math.sin(i * 1.9 + 0.6) * 60; });
    emit(st, "bang", { last: !!PAGES[st.page].last, x: st.P.x, y: st.P.y });
  }
  function ending(st) {
    st.clock += DT;
    if (st.phase === "pyramid") {
      // hand in hand round the pyramid
      for (const f of st.F) {
        const h = slotAt(st, f), k = 1 - Math.exp(-DT * 3), px = f.x;
        f.mode = "rim"; f.spin = 0;
        f.x += (h.x - f.x) * k; f.y += (h.y - f.y) * k;
        if (Math.abs(f.x - px) > 0.02) f.dir = f.x > px ? 1 : -1;
      }
    } else for (const f of st.F) if (f.bx != null) {
      f.x += f.bx * DT; f.y += f.by * DT; f.bx *= 0.965; f.by *= 0.965; f.spin += DT * 7;
      if (hold(f, 8)) { f.bx *= -0.7; f.by *= -0.7; }
    }
    if (st.phase === "bang" && st.clock >= R.bang) {
      if (PAGES[st.page].last) { st.phase = "pyramid"; st.clock = 0; emit(st, "pyramid"); } else { st.phase = "full"; st.clock = 0; emit(st, "full"); }
    } else if (st.phase === "pyramid" && st.clock >= R.pyramid && !st.over) { st.over = true; emit(st, "finish"); }
  }

  // What he could do next, for the glow on a button and the quiet hint.
  function advice(st) {
    if (st.phase === "brush") return { do: "rub" };
    if (st.phase === "last") return { do: "eat", id: (st.J.find((j) => j.k === "cookie") || {}).id };
    if (st.phase !== "play") return { do: "watch" };
    if (st.yucky) return { do: "brush" };
    if (needSpit(st)) return { do: "spit" };
    const P = st.P, js = edible(st).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y));
    return js.length ? { do: "eat", id: js[0].id } : { do: st.C.some((c) => !c.open) ? "spit" : "watch" };
  }
  function take(st) { const e = st.ev; st.ev = []; return e; }

  const api = { DT, create, step, spit, startBrush, rub, dab, dabNext, poke, advice, take, body, mouthAt, slotAt, rim, at, hold, touches, edible, canBrush, needSpit, friendsH, bookOf, looksAt, CX, CY };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (global) global.PoopaLogic = api;
})(typeof window !== "undefined" ? window : null);
