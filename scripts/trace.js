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
  const REACH = 48;        // px: near enough to a dot to have got there
  const AHEAD = 96;        // px of line he may take in one move, so a loop is never cut across

  // A stroke is its points in the order the crayon goes. [x, y] is a straight line
  // there, [x, y, ax, ay, bx, by] a curve with those two control points. All in
  // hundredths of the paper. Flattened: one stop per point, with the line to it.
  function stopsOf(strokes) {
    const out = [];
    strokes.forEach((st, s) => st.forEach((p, j) => {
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
  const dist = (a, b, w, h) => Math.hypot((a[0] - b[0]) * w / 100, (a[1] - b[1]) * h / 100);
  // How far along `line` his finger has taken it: the point nearest the finger,
  // never back, never further ahead than AHEAD. `at` counts points (0..N).
  function follow(line, at, finger, w, h) {
    let best = at, near = NEAR, gone = 0;
    for (let k = at + 1; k <= N; k++) {
      gone += dist(line[k - 1], line[k], w, h);
      if (gone > AHEAD) break;
      const d = dist(line[k], finger, w, h);
      if (d <= near) { near = d; best = k; }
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

  const pure = { stopsOf, follow, pathOf, N, NEAR, REACH, AHEAD };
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

  // The paper. o: { strokes, tip (what draws), all (every dot is a button),
  // label(i), look (a class), sheet (an element under the line), onStop(i), onDone(ms) }
  // onDone gets how long the crayon still needs to finish what he tapped.
  function board(o) {
    const el = h("div", "tr " + (o.look || ""));
    if (o.sheet) el.appendChild(o.sheet);
    const stops = stopsOf(o.strokes);
    const svg = svgOf("tr__svg", "0 0 100 100");
    const whole = pathOf(stops, 1e9, 0);
    (o.lines || []).forEach((y, i) => pen(svg, "tr__rule tr__rule--" + i).setAttribute("d", "M5 " + y + "L95 " + y));
    for (const c of ["tr__edge", "tr__band", "tr__mid"]) pen(svg, c).setAttribute("d", whole);
    const inks = ["tr__ink", "tr__wax"].map((c) => pen(svg, c));
    inks[1].setAttribute("transform", "translate(-1.7 -1.1)"); // the light on the wax
    el.appendChild(svg);
    // the crayon may reach past the paper but never past the screen, which would
    // make the whole page wider: it lives in a box that ends where the screen does
    const tip = h("div", "tr__tip", h("div", "tr__air", h("div", "tr__edgebox", el)));
    if (o.tip) tip.appendChild(o.tip);

    let step = 0, over = false, raf = 0, drawn = { stop: 0, part: 0 }, lastHit = -1e9;
    const dots = [];
    const mkDot = (i) => {
      const b = h("button", "tr__dot tap", el);
      b.type = "button";
      h("span", "tr__num", b);
      b.addEventListener("click", () => {
        const k = o.all ? i : step;
        if (over || k < step) return;             // one he has done already: nothing to say
        if (k === step) reach(false); else if (o.onWrong) o.onWrong(b);
      });
      dots.push(b);
      return b;
    };
    const place = (b, i) => {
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
        const on = !over && (o.all ? i === step : true);
        if (on) b.dataset.correct = "1"; else delete b.dataset.correct;
        b.classList.toggle("tr__dot--next", on);
        if (o.all) b.classList.toggle("tr__dot--done", i < step);
      });
      if (!o.all) {
        if (over) dots[0].hidden = true; else place(dots[0], step);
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
      const rest = !step && !drawn.stop;
      tip.classList.toggle("tr__tip--rest", rest); // held beside the first dot, so its number shows
      tip.classList.toggle("tr__tip--under", rest && at[1] < 30); // …and from below when the dot is near the top, or it lies across the words
      tip.style.left = at[0] + "%"; tip.style.top = at[1] + "%";
      if (o.onMove) o.onMove(at, to);
    }
    // draw on to `goal` stops. `slow`: the crayon goes there itself, and the
    // time it needs comes back; otherwise it is there at once.
    let goal = 0;
    function settle() { cancelAnimationFrame(raf); raf = 0; drawn = { stop: goal, part: 0 }; paint(); }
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
      const i = step;
      step += 1; lastHit = Date.now();
      if (step >= last) over = true;
      if (byHand) drawTo(step, false);
      const ms = drawTo(over && o.shut ? stops.length : step, true);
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
      for (let guard = 0; guard < 4 && !over; guard++) {
        const s = stops[step];
        if (!s.line.length) {
          if (dist(p, [s.x, s.y], w, hh) > REACH) return;
          reach(true); late = true;
          continue;
        }
        if (raf) settle();
        const at = Math.floor(drawn.part), to = follow(s.line, at, p, w, hh);
        if (to >= N - 1 || (to > at && dist(p, [s.x, s.y], w, hh) < 14)) { reach(true); late = true; continue; }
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
