// ✏️ Following a line with one finger (PLAN_TOYS.md, part 9): writing a letter or
// a number, joining the dots into a picture, driving a car along a road. The one
// owner of all of it — six games used to carry a copy each, and in all six the
// line was already there before he drew it.
//
// He may TAP the next dot (the crayon draws the stroke itself) or DRAG: the line
// grows under his finger, along the true shape, with a lot of room to wander.
// Nothing he does is wrong; the crayon waits where he left it.
//
// Dual export: the shapes and the finger's rule are pure, so node checks them.
(function (global) {
  "use strict";
  const N = 24;            // points along one curve
  const NEAR = 62;         // px: how far from the line his finger still draws it
  const CLOSE = 32;        // …and from the middle of a brush stroke, which has others beside it
  const REACH = 48;        // px: near enough to a dot to have got there
  const AHEAD = 96;        // px of line he may take in one move, so a loop is never cut across

  // A stroke is its points in the order the crayon goes. [x, y] is a straight line
  // there, [x, y, ax, ay, bx, by] a curve with those two control points. All in
  // hundredths of the paper. Flattened: one stop per point, with the line to it.
  // A BRUSH stroke is { line: its middle, point by point, shape, place }: two stops,
  // where the brush goes down and where it comes up.
  function stopsOf(strokes) {
    const out = [];
    strokes.forEach((st, s) => st.line ? [0, 1].forEach((end) => {
      const line = evenly(st.line), at = line[end * N];
      out.push({ x: at[0], y: at[1], stroke: s, first: !end, dot: false, line: end ? line : [] });
    }) : st.forEach((p, j) => {
      const a = j ? st[j - 1] : null, line = [];
      if (a) {
        const c = p.length > 2 ? p : null;
        for (let k = 0; k <= N; k++) {
          const t = k / N, u = 1 - t;
          line.push(c
            ? [u * u * u * a[0] + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * p[0],
              u * u * u * a[1] + 3 * u * u * t * c[3] + 3 * u * t * t * c[5] + t * t * t * p[1]]
            : [a[0] * u + p[0] * t, a[1] * u + p[1] * t]);
        }
      }
      out.push({ x: p[0], y: p[1], stroke: s, first: !j, dot: st.length === 1, line });
    }));
    return out;
  }
  // the same line in N + 1 points, one as far from the next as any other
  function evenly(pts) {
    const far = [0];
    for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const out = [];
    for (let k = 0, i = 1; k <= N; k++) {
      const d = far[far.length - 1] * k / N;
      while (i < pts.length - 1 && far[i] < d) i += 1;
      const f = Math.min(1, (d - far[i - 1]) / ((far[i] - far[i - 1]) || 1));
      out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]);
    }
    return out;
  }
  const dist = (a, b, w, h) => Math.hypot((a[0] - b[0]) * w / 100, (a[1] - b[1]) * h / 100);
  // How far along `line` his finger has taken it: the point nearest the finger,
  // never back, never further ahead than AHEAD, and never across to a part of the
  // line it can only reach by first going away from him (a stroke that folds back).
  // `at` counts points (0..N).
  function follow(line, at, finger, w, h, room) {
    const away = (room || NEAR) / 8;
    let best = at, near = Math.min(room || NEAR, dist(line[at], finger, w, h)), gone = 0;
    for (let k = at + 1; k <= N; k++) {
      gone += dist(line[k - 1], line[k], w, h);
      if (gone > AHEAD) break;
      const d = dist(line[k], finger, w, h);
      if (d <= near) { near = d; best = k; } else if (d > near + away) break; // the line turns away from him first
    }
    return best;
  }
  // the whole shape as one SVG path (`upTo` stops, and `part` points into the next)
  function pathOf(stops, upTo, part) {
    let d = "";
    const f = (p) => p[0].toFixed(2) + " " + p[1].toFixed(2);
    stops.forEach((s, i) => {
      if (i < upTo || (i === upTo && part > 0)) {
        if (s.first) d += "M" + f([s.x, s.y]) + (s.dot ? "l0.01 0" : "");
        else s.line.slice(1, i < upTo ? N + 1 : part + 1).forEach((p) => { d += "L" + f(p); });
      }
    });
    return d;
  }

  const pure = { stopsOf, follow, pathOf, N, NEAR, CLOSE, REACH, AHEAD };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  const doc = global.document, NS = "http://www.w3.org/2000/svg";
  const still = () => { try { return !!global.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const h = (tag, cls, parent) => { const e = doc.createElement(tag); e.className = cls; if (parent) parent.appendChild(e); return e; };
  function svgOf(cls, box) {
    const s = doc.createElementNS(NS, "svg");
    s.setAttribute("class", cls); s.setAttribute("viewBox", box); s.setAttribute("preserveAspectRatio", "none"); s.setAttribute("aria-hidden", "true");
    return s;
  }
  function pen(svg, cls) { const p = doc.createElementNS(NS, "path"); p.setAttribute("class", cls); svg.appendChild(p); return p; }

  // A small copy of a shape, for the word at the top of the page.
  function mini(strokes, cls) {
    const s = svgOf("tr-mini " + (cls || ""), "0 0 100 100");
    pen(s, "tr-mini__line").setAttribute("d", pathOf(stopsOf(strokes), 1e9, 0));
    return s;
  }

  let boards = 0;          // so that no two papers share the name of a stroke's shape

  // The paper. o: { strokes, tip (what draws), all (every dot is a button),
  // label(i), look (a class), sheet (an element under the line), onStop(i), onDone(ms) }
  // onDone gets how long the crayon still needs to finish what he tapped.
  // With `brush`, the strokes are real brush strokes with a shape of their own:
  // one tap writes a whole one, and the next number shows once it is written.
  function board(o) {
    const el = h("div", "tr " + (o.look || ""));
    if (o.sheet) el.appendChild(o.sheet);
    const stops = stopsOf(o.strokes);
    const svg = svgOf("tr__svg", "0 0 100 100");
    const whole = pathOf(stops, 1e9, 0);
    (o.lines || []).forEach((y, i) => pen(svg, "tr__rule tr__rule--" + i).setAttribute("d", "M5 " + y + "L95 " + y));
    const shaped = [];     // a brush stroke's ink: its middle drawn wide, seen only inside its own shape
    let inks = [];
    if (o.brush) {
      const no = ++boards, put = (path, st) => { path.setAttribute("d", st.shape); path.setAttribute("transform", st.place); return path; };
      o.strokes.forEach((st) => put(pen(svg, "tr__ghost"), st));
      o.strokes.forEach((st, k) => {
        const clip = doc.createElementNS(NS, "clipPath"), g = doc.createElementNS(NS, "g");
        clip.id = "tr-brush-" + no + "-" + k;
        put(pen(clip, ""), st);
        svg.append(clip, g);
        g.setAttribute("clip-path", "url(#" + clip.id + ")");
        shaped.push({ wet: pen(g, "tr__ink"), dry: put(pen(svg, "tr__dry"), st) });
      });
    } else {
      for (const c of ["tr__edge", "tr__band", "tr__mid"]) pen(svg, c).setAttribute("d", whole);
      inks = ["tr__ink", "tr__wax"].map((c) => pen(svg, c));
      inks[1].setAttribute("transform", "translate(-1.7 -1.1)"); // the light on the wax
    }
    el.appendChild(svg);
    // the crayon may reach past the paper but never past the screen, which would
    // make the whole page wider: it lives in a box that ends where the screen does
    const tip = h("div", "tr__tip", h("div", "tr__air", h("div", "tr__edgebox", el)));
    if (o.tip) tip.appendChild(o.tip);

    let busy = false;      // the brush is writing what was tapped: the next number waits for it
    let step = 0, over = false, raf = 0, drawn = { stop: 0, part: 0 }, lastHit = -1e9;
    const dots = [];
    const mkDot = (i) => {
      const b = h("button", "tr__dot tap", el);
      b.type = "button";
      h("span", "tr__num", b);
      b.addEventListener("click", () => {
        const k = o.all ? i : step;
        if (over || busy || k < step) return;     // one he has done already: nothing to say
        if (k === step) reach(false); else if (o.onWrong) o.onWrong(b);
      });
      dots.push(b);
      return b;
    };
    const down = (i) => (o.brush && !stops[i].first ? i - 1 : i); // half way through a brush stroke, its number stays where it began
    const place = (b, i) => {
      i = down(i);
      b.style.left = stops[i].x + "%"; b.style.top = stops[i].y + "%";
      b.firstChild.textContent = o.label ? o.label(i) : String(i + 1);
      b.setAttribute("aria-label", o.aria ? o.aria(i) : "dot " + (i + 1));
    };
    if (o.all) stops.forEach((_, i) => { if (!o.shut || i < stops.length - 1) place(mkDot(i), i); });
    else place(mkDot(0), 0);
    // the stops still to come are only numbers on the paper
    const ahead = o.all ? [] : stops.map((s, i) => {
      const n = h("span", "tr__soon", el);
      n.style.left = s.x + "%"; n.style.top = s.y + "%"; n.textContent = o.label ? o.label(i) : String(i + 1);
      if (o.quiet && o.quiet(i)) n.style.display = "none"; // something else is standing there (his house)
      return n;
    });

    function flag() {
      dots.forEach((b, i) => {
        const on = !over && !busy && (o.all ? i === step : true);
        if (on) b.dataset.correct = "1"; else delete b.dataset.correct;
        b.classList.toggle("tr__dot--next", on);
        if (o.all) b.classList.toggle("tr__dot--done", i < step);
      });
      if (!o.all) {
        dots[0].hidden = over || busy;
        if (!over) place(dots[0], step);
        dots[0].classList.toggle("tr__dot--begun", !over && !stops[step].first && !!o.brush);
        ahead.forEach((n, i) => {
          // a number is up only if no nearer stop is sitting on the same spot
          const hid = i <= step || stops.some((s, k) => k >= step && k < i && dist([s.x, s.y], [stops[i].x, stops[i].y], 370, 520) < 34);
          n.hidden = hid;
        });
      }
    }
    // where the crayon is: `stop` stops reached, `part` points along the next line
    function paint() {
      const d = pathOf(stops, drawn.stop, Math.floor(drawn.part));
      inks.forEach((p) => p.setAttribute("d", d));
      shaped.forEach((p, k) => {                  // each stroke is two stops: down, and up again
        const end = k * 2 + 1, done = drawn.stop > end, now = drawn.stop === end && drawn.part > 0;
        p.dry.style.visibility = done ? "" : "hidden";
        p.wet.setAttribute("d", now ? pathOf(stops.slice(k * 2, end + 1), 1, Math.floor(drawn.part)) : "");
      });
      const s = stops[Math.min(drawn.stop, stops.length - 1)];
      let at = drawn.stop ? [stops[drawn.stop - 1].x, stops[drawn.stop - 1].y] : [s.x, s.y], to = null;
      if (drawn.stop < stops.length && drawn.part > 0) {
        if (s.line.length) {
          const k = Math.min(N - 1, Math.floor(drawn.part)), f = Math.min(1, drawn.part - k);
          at = [s.line[k][0] + (s.line[k + 1][0] - s.line[k][0]) * f, s.line[k][1] + (s.line[k + 1][1] - s.line[k][1]) * f];
          to = s.line[k + 1];
        } else {                                  // the crayon is lifted over to the next stroke
          const f = drawn.part / N;
          at = [at[0] + (s.x - at[0]) * f, at[1] + (s.y - at[1]) * f - 4 * Math.sin(f * Math.PI)];
        }
      } else if (s.line.length && !drawn.part) to = s.line[1];
      let rest = !step && !drawn.stop;
      if (o.brush && !raf && !over && stops[step].first && drawn.stop === step) { rest = true; at = [stops[step].x, stops[step].y]; } // waiting by the next number
      tip.classList.toggle("tr__tip--rest", rest); // held beside the first dot, so its number shows
      tip.classList.toggle("tr__tip--under", rest && at[1] < 30); // …and from below when the dot is near the top, or it lies across the words
      tip.style.left = at[0] + "%"; tip.style.top = at[1] + "%";
      if (o.onMove) o.onMove(at, to);
    }
    // draw on to `goal` stops. `slow`: the crayon goes there itself, and the
    // time it needs comes back; otherwise it is there at once.
    let goal = 0;
    function settle() {
      cancelAnimationFrame(raf); raf = 0; drawn = { stop: goal, part: 0 };
      if (busy) { busy = false; flag(); }
      paint();
    }
    function drawTo(to, slow) {
      if (raf) settle();
      const from = drawn.stop, part0 = drawn.part;
      goal = to;
      if (!slow || still() || !to || to <= from) { settle(); return 0; }
      const legs = [];
      for (let i = from; i < to; i++) {
        const s = stops[i], line = s.line.length ? s.line : i ? [[stops[i - 1].x, stops[i - 1].y], [s.x, s.y]] : [];
        let len = 0;
        for (let k = 1; k < line.length; k++) len += dist(line[k - 1], line[k], el.clientWidth || 370, el.clientHeight || 520);
        legs.push(line.length ? Math.max(140, Math.min(560, len * 1.5)) : 0);
      }
      const all = legs.reduce((n, x) => n + x, 0), t0 = performance.now();
      if (!all) { settle(); return 0; }
      const go = (t) => {
        let gone = Math.max(0, t - t0), i = 0;
        while (i < legs.length && gone >= legs[i]) { gone -= legs[i]; i += 1; }
        if (i >= legs.length || !el.isConnected) { settle(); return; }
        const p0 = i ? 0 : part0;
        drawn = { stop: from + i, part: Math.max(.01, p0 + (N - p0) * gone / legs[i]) };
        paint();
        raf = requestAnimationFrame(go);
      };
      raf = requestAnimationFrame(go);
      return all;
    }
    // He has got to the next stop: by a tap (the crayon draws its way there) or
    // with his finger (it is there already). A picture's outline closes by itself.
    const last = o.shut ? stops.length - 1 : stops.length;
    function reach(byHand) {
      if (o.brush && !byHand && stops[step].first) { step += 1; drawTo(step, false); } // down it goes, and the stroke follows
      const i = step;
      step += 1; lastHit = Date.now();
      if (step >= last) over = true;
      // the sound of what is drawing: wax or a wet brush on paper (never the first dot, where it is only put down)
      if (stops[i].line.length && o.sound !== null) { try { global.JoshAudio.play(o.sound || (o.brush ? "brush" : "crayon")); } catch (e) { /* no sound */ } }
      if (byHand) { drawTo(step, false); el.dispatchEvent(new CustomEvent("josh-step", { bubbles: true })); }
      const ms = drawTo(over && o.shut ? stops.length : step, true);
      busy = !!(o.brush && raf);
      flag();
      el.dataset.step = String(step);
      if (o.onStop) o.onStop(i, ms);
      if (over) { el.classList.add("tr--done"); if (o.onDone) o.onDone(ms); }
    }

    // His finger. One finger only; the rest of the hand is ignored.
    let hand = null, late = false;
    const spot = (e) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, p: [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100] }; };
    el.addEventListener("pointerdown", (e) => { if (e.isPrimary !== false) { hand = e.pointerId; late = false; } });
    for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, (e) => { if (e.pointerId === hand) hand = null; });
    el.addEventListener("pointermove", (e) => {
      if (e.pointerId !== hand || over || e.buttons === 0) return;
      const { w, h: hh, p } = spot(e);
      for (let guard = 0; guard < 4 && !over && hand !== null; guard++) {
        const s = stops[step];
        if (!s.line.length) {
          if (dist(p, [s.x, s.y], w, hh) > REACH) return;
          reach(true); late = true;
          continue;
        }
        if (raf) settle();
        const at = Math.floor(drawn.part), to = follow(s.line, at, p, w, hh, o.brush ? CLOSE : NEAR);
        if (to >= N - 1 || (to > at && dist(p, [s.x, s.y], w, hh) < 14)) {
          reach(true); late = true;
          if (o.brush) hand = null;               // a brush is lifted between two strokes
          continue;
        }
        if (to > at) { drawn.part = to; late = true; paint(); }
        return;
      }
    });
    // a tap that is not on the dot: the dot says where it is
    el.addEventListener("click", (e) => {
      if (over || late || e.target.closest(".tr__dot") || Date.now() - lastHit < 400) return;
      const b = o.all ? dots[step] : dots[0];
      b.classList.remove("tr__dot--here"); void b.offsetWidth; b.classList.add("tr__dot--here");
    });
    flag(); paint();
    return { el, dots, stops, get step() { return step; }, get over() { return over; } };
  }

  // `n` spots on the paper well away from the line and from each other
  function clearOf(stops, n) {
    const line = stops.reduce((a, s) => a.concat(s.line.length ? s.line : [[s.x, s.y]]), []), out = [];
    const free = [];
    for (let y = 12; y <= 94; y += 6) for (let x = 11; x <= 89; x += 6) {
      const d = Math.min(...line.map((p) => dist(p, [x, y - 3], 370, 500)));
      if (d > 78) free.push([x, y, d]);
    }
    free.sort((a, b) => b[2] - a[2]);
    for (const f of free) if (out.length < n && out.every((q) => dist(q, f, 370, 500) > 92)) out.push(f);
    return out;
  }
  // One crayon, six colors; the n-th letter gets the n-th.
  const INKS = ["#e8413a", "#2f7de0", "#2fa24f", "#8a4fd8", "#ef7f1a", "#e0408f"];
  function crayon(n) {
    const t = global.JoshToys.toy("crayon", () => "🖍️");
    t.show(n % INKS.length);
    return t.el;
  }
  // three pictures a game, easiest first: a few dots, then more, then the most
  function pickPictures(all, shuffle) {
    const by = all.map((p, frame) => Object.assign({ frame, n: p.line.length - 1 }, p));
    return [[4, 5], [6, 6], [7, 9]].map(([a, b]) => shuffle(by.filter((p) => p.n >= a && p.n <= b))[0]);
  }

  global.JoshTrace = Object.assign({ board, mini, crayon, clearOf, INKS, pickPictures }, pure);
})(typeof window !== "undefined" ? window : globalThis);
