// Shared celebration effects for Josh's Games. Exposes
// window.JoshEffects.confetti() and .stars(). Self-contained, no dependencies.
// Respects prefers-reduced-motion (becomes a no-op) in ONE place, so every game
// rewards a win consistently and calmly.
//
// What falls is PAPER: little squares that turn over and over (lit on one side, darker
// on the other), curled streamers and round dots, and the app's own toy stars. A right
// answer throws a handful from where he tapped; a win fires two big poppers from the
// bottom corners.

(function (global) {
  function reduceMotion() {
    return global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // ONE canvas + ONE rAF loop + ONE shared pieces pool, no matter how many
  // bursts fire (audit: a hammer-tapping toddler piled up 66 concurrent
  // full-screen canvases and dropped the frame rate 59→14fps). Every burst
  // feeds the shared pool (capped — oldest pieces drop first); the loop tears
  // the canvas down when the pool empties.
  const MAX_PIECES = 400;
  // Every speed below is "per 1/60 of a second", and each picture moves the paper by the
  // time that has really passed. (It moved it once per picture: twice as fast on a screen
  // that draws 120 a second, and half as fast when the phone is saving its battery.)
  const TICK = 1000 / 60;
  const { random, sin, cos, min, max, PI, pow, sqrt, floor } = Math;
  const pick = (list) => list[floor(random() * list.length)];
  let canvas = null, ctx = null, pieces = [], running = false, W = 0, H = 0, sharp = 1, last = 0;

  function ensureCanvas() {
    if (canvas) return true;
    canvas = document.createElement("canvas");
    // longhands, not the inset: shorthand — dropped on iOS 14.2 (audit)
    canvas.style.cssText = "position:fixed;top:0;right:0;bottom:0;left:0;width:100%;height:100%;pointer-events:none;z-index:60";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); canvas = null; return false; }
    // two dots to a pixel: at one, every edge was a blur on his phone (three is no
    // sharper on something this small that never stands still, and twice the painting)
    sharp = min(2, max(1, global.devicePixelRatio || 1));
    W = global.innerWidth; H = global.innerHeight;
    canvas.width = Math.round(W * sharp);
    canvas.height = Math.round(H * sharp);
    last = 0;
    return true;
  }

  // The toy star, once its little picture is here; until then the same star painted flat.
  let star = null, asked = false;
  function askStar() {
    if (asked || !global.JoshToys || !global.JoshToys.cut) return;
    asked = true;
    try { global.JoshToys.cut("⭐", (cv) => { star = cv; if (!cv) asked = false; }, true); } catch (e) { asked = false; }
  }

  function starPath(r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -PI / 2 + i * PI / 5, d = i % 2 ? r * 0.5 : r;
      ctx.lineTo(cos(a) * d, sin(a) * d);
    }
    ctx.closePath();
  }

  const PAINT = {
    // a square of paper, turning over: thin when it is edge on, darker from behind,
    // and for a moment it catches the light
    paper(p) {
      const c = cos(p.flip), w = p.size, h = p.size * 0.72;
      ctx.scale(1, max(0.08, Math.abs(c)));
      ctx.fillStyle = p.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      if (c < 0) { ctx.fillStyle = "rgba(40,10,60,0.15)"; ctx.fillRect(-w / 2, -h / 2, w, h); }
      else if (c > 0.86) { ctx.fillStyle = "rgba(255,255,255,0.38)"; ctx.fillRect(-w / 2, -h / 2, w, h); }
    },
    dot(p) {
      const r = p.size * 0.36;
      ctx.scale(1, max(0.12, Math.abs(cos(p.flip))));
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.3, r * 0.4, 0, PI * 2); ctx.fill();
    },
    // a curl of ribbon that wriggles as it comes down
    curl(p) {
      const len = p.size * 1.9, a = p.size * 0.3;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) ctx.lineTo(sin(p.flip + i * 0.85) * a, (i / 8 - 0.5) * len);
      ctx.lineWidth = p.size * 0.26; ctx.lineCap = ctx.lineJoin = "round";
      ctx.strokeStyle = p.color; ctx.stroke();
    },
    star(p) {
      const s = p.size;
      ctx.scale(0.55 + 0.45 * Math.abs(cos(p.flip)), 1);
      if (star) { ctx.drawImage(star, -s / 2, -s / 2, s, s); return; }
      starPath(s / 2); ctx.fillStyle = "#ffd23f"; ctx.fill();
      starPath(s / 3); ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.fill();
    },
  };

  function move(p, k) {
    p.vy += (p.gravity - (p.vy > 0 ? p.vy * p.drag : 0)) * k; // paper is held up by the air on its way down
    p.vx *= pow(0.985, k);
    p.x += (p.vx + sin(p.flip * 0.7) * p.sway) * k;
    p.y += p.vy * k;
    p.rot += p.vr * k;
    p.flip += p.vf * k;
    p.life -= p.fade * k;
    return p.life > 0 && p.y < H + 40;
  }

  function loop(now) {
    if (!canvas) { running = false; return; }
    const k = last ? min(3, max(0, (now - last) / TICK)) : 1;
    last = now;
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    ctx.clearRect(0, 0, W, H);
    pieces = pieces.filter((p) => {
      if (!move(p, k)) return false;
      ctx.save();
      ctx.globalAlpha = min(1, p.life * 4); // solid until the last moment, then gone
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      PAINT[p.kind](p);
      ctx.restore();
      return true;
    });
    if (pieces.length) {
      global.requestAnimationFrame(loop);
    } else {
      canvas.width = canvas.height = 0; // (Safari keeps a canvas's memory until it is told)
      canvas.remove(); canvas = null; ctx = null; running = false;
    }
  }

  const spread = (n) => (random() - 0.5) * 2 * n;
  function throwAll(count, make) {
    if (reduceMotion()) return;
    if (!global.document || !global.requestAnimationFrame) return;
    if (!ensureCanvas()) return;
    for (let i = 0; i < count; i++) {
      pieces.push(Object.assign({
        rot: random() * PI * 2, vr: spread(0.08), flip: random() * PI * 2, vf: 0.12 + random() * 0.2,
        life: 0.85 + random() * 0.35, fade: 0.006, gravity: 0.25, drag: 0.036, sway: 0.7,
      }, make(i)));
    }
    if (pieces.length > MAX_PIECES) pieces.splice(0, pieces.length - MAX_PIECES);
    if (!running) { running = true; last = 0; global.requestAnimationFrame(loop); }
  }

  const COLORS = ["#ff5e7e", "#ffd24d", "#5ec8ff", "#7be08a", "#c77dff", "#ffa64d"];
  const KINDS = ["paper", "paper", "paper", "dot", "curl"];
  function confetti(opts) {
    const colors = opts.colors || COLORS, at = opts.at, look = () => ({ kind: pick(KINDS), color: pick(colors), size: 9 + random() * 8 });
    if (at) { // a handful, up and out from the answer he tapped, and soon over: the next question is coming
      throwAll(opts.count || 60, () => Object.assign(look(), { x: at.x + spread(14), y: at.y + spread(10), vx: spread(5), vy: -3 - random() * 8, fade: 0.011 }));
      return;
    }
    // two poppers, one in each bottom corner: high enough to rain over the whole screen
    throwAll(opts.count || 130, (i) => {
      const left = i % 2 === 0, up = sqrt(2 * 0.25 * H * (0.35 + random() * 0.55));
      return Object.assign(look(), { x: left ? -8 : W + 8, y: H * (0.78 + random() * 0.1), vx: (left ? 1 : -1) * (0.6 + random() * 5.2) * max(1, W / 402), vy: -up });
    });
  }
  function stars() {
    askStar();
    throwAll(46, () => ({ kind: "star", x: random() * W, y: -20 - random() * 260, vx: spread(0.8), vy: 1.5 + random() * 2.5, size: 20 + random() * 20, gravity: 0.05, drag: 0.006, sway: 0.4, vf: 0.05 + random() * 0.08 }));
  }

  global.JoshEffects = { confetti: (opts) => confetti(opts || {}), stars };
})(typeof window !== "undefined" ? window : globalThis);
