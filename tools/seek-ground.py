#!/usr/bin/env python3.11
"""🔍 The ground of Seek & Find's places, one long picture each: hills, water, paths,
roads, floors… built as a landscape from the very list the page draws
(scripts/seek-data.js `ground`), so a path is where it always was. The things in it
and its furniture are pictures of their own (seek-sheets.py) and stand on top.

    python3 tools/seek-ground.py sg-park sg-beach --draft --out /tmp/look
    python3 tools/seek-ground.py --out assets/toys              all of them
    node tools/pic-stamp.js

One unit here is 30 of a picture's own. The eye is EL above the ground, as in Gobble
Hole, whose floors (gg-*) are the grass, the sand and the stone here.
"""
import importlib.util, json, math, os, random, subprocess, sys, time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(HERE, "..", "assets", "toys")
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("hole_ground", os.path.join(HERE, "hole-ground.py"))
G = importlib.util.module_from_spec(_s)
_s.loader.exec_module(G)
T = G.T
for _n in "mat sph box cyl tor tube star at mesh".split():
    globals()[_n] = getattr(T, _n)
lin, shade = T.J.lin, G.shade

U, EL, SCALE = 30, G.EL, 1.5           # SCALE: dots of the picture to one of its units
SN, CS = math.sin(math.radians(EL)), math.cos(math.radians(EL))
LIGHT = 1.6                            # how bright this light makes a flat white floor
W = 540
Z = [0]                                # how high the next flat thing lies: later ones over earlier


def places():
    js = 'const D=require("%s/../scripts/seek-data.js");console.log(JSON.stringify(D.PLACES.map(p=>({id:p.id,h:p.h,ground:p.ground}))))' % HERE
    return {p["id"]: p for p in json.loads(subprocess.check_output(["node", "-e", js]))}


# ---- where things are
def V(x, y, z=0):
    """A spot of the picture, on the ground, z up from it."""
    return (x / U, -y / U / SN, z)


def up(px):
    """How high a thing is that looks px tall."""
    return px / U / CS


def lift():
    Z[0] += .012
    return Z[0]


# ---- what it is made of
def flat(c, rough=.9, emit=0):
    """A colour that comes out as itself on a floor in this light."""
    key = "flat|%s|%s|%s" % (c, rough, emit)
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    m = mat(c, rough, 0, emit).copy(); m.name = key
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = [v / LIGHT for v in lin(c)] + [1]
    return m


def glow(c, k=1.0):
    """A colour of its own light (the sky)."""
    m = bpy.data.materials.new("glow"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
    e.inputs[0].default_value = [*lin(c), 1]; e.inputs[1].default_value = 1.07 * k; t.links.new(e.outputs[0], o.inputs[0])
    return m


MEAN = {}


def tile(name, c, size=12.0, patch=.13, part=None, soft=0.0, rough=.95):
    """One of Gobble Hole's floors in the colour c, laid as the eye sees it. part: a square of
    gg-stuff. soft: how much of its pattern fades into the plain colour."""
    from PIL import Image, ImageStat
    key = "tile|%s|%s|%s|%s|%.2f" % (name, c, size, part, soft)
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    p = os.path.join(ART, name + ".webp")
    im = Image.open(p).convert("RGB")
    if part is not None:
        im = im.crop((part % 4 * 384, part // 4 * 384, part % 4 * 384 + 384, part // 4 * 384 + 384))
    q = os.path.join(os.environ.get("TOY_TMP", "/tmp/toy-art"), "tile-%s-%s-%d.png" % (name, part, os.getpid()))
    os.makedirs(os.path.dirname(q), exist_ok=True); im.save(q)
    mean = [lin("#%02x%02x%02x" % tuple(int(v) for v in ImageStat.Stat(im).mean))[k] for k in range(3)]
    m = flat(c, rough).copy(); m.name = key
    t = m.node_tree; N, L = t.nodes, t.links; b = N["Principled BSDF"]
    geo, dot, xyz, uv, img = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeVectorMath"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeCombineXYZ"), N.new("ShaderNodeTexImage")
    dot.operation = "DOT_PRODUCT"; dot.inputs[1].default_value = (0, SN / size, CS / size)
    mul = N.new("ShaderNodeMath"); mul.operation = "DIVIDE"; mul.inputs[1].default_value = size
    img.image = bpy.data.images.load(q); img.image.pack(); os.remove(q)
    L.new(geo.outputs["Position"], dot.inputs[0]); L.new(geo.outputs["Position"], xyz.inputs[0]); L.new(xyz.outputs[0], mul.inputs[0])
    L.new(mul.outputs[0], uv.inputs[0]); L.new(dot.outputs["Value"], uv.inputs[1]); L.new(uv.outputs[0], img.inputs[0])
    want = [v / LIGHT for v in lin(c)]
    ton = N.new("ShaderNodeMixRGB"); ton.blend_type = "MULTIPLY"; ton.inputs[0].default_value = 1
    ton.inputs[2].default_value = [w / max(.004, g) for w, g in zip(want, mean)] + [1]; ton.use_clamp = False
    L.new(img.outputs[0], ton.inputs[1])
    if soft:
        fade = N.new("ShaderNodeMixRGB"); fade.inputs[0].default_value = soft; fade.inputs[2].default_value = [*want, 1]; L.new(ton.outputs[0], fade.inputs[1]); ton = fade
    # broad patches of light and dark, so no square looks like the next
    no, r, mix = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB"), N.new("ShaderNodeMixRGB")
    no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = .16, 2
    lo, hi = r.color_ramp.elements[0], r.color_ramp.elements[1]; r.color_ramp.interpolation = "EASE"
    lo.position, hi.position = .34, .66; lo.color = [1 - patch] * 3 + [1]; hi.color = [1] * 4
    mix.blend_type = "MULTIPLY"; mix.inputs[0].default_value = 1
    L.new(geo.outputs["Position"], no.inputs["Vector"]); L.new(no.outputs["Fac"], r.inputs[0])
    L.new(ton.outputs[0], mix.inputs[1]); L.new(r.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], b.inputs["Base Color"])
    return m


def cloth(c, scale=34, bump=.5, vary=.1):
    """Cloth that comes out in its own colour (as flat does)."""
    return G.fuzz("#%02x%02x%02x" % tuple(round(255 * ((v / LIGHT) ** (1 / 2.2))) for v in lin(c)), scale, bump, vary)


# ---- flat pieces
def face(vs, m, name="p"):
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], [list(range(len(vs)))])
    me.materials.append(m); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o


def rect(x, y, w, h, m, z=None):
    z = lift() if z is None else z
    return face([V(x, y + h, z), V(x + w, y + h, z), V(x + w, y, z), V(x, y, z)], m)


def disc(cx, cy, rx, ry, m, z=None, wob=0, seed=1, n=96):
    z = lift() if z is None else z; q = random.Random(seed); a, b = q.uniform(0, 6), q.uniform(0, 6)
    k = lambda t: 1 + wob * (math.sin(3 * t + a) + .6 * math.sin(5 * t + b))
    return face([V(cx + rx * k(t) * math.cos(t), cy - ry * k(t) * math.sin(t), z) for t in (math.tau * i / n for i in range(n))], m)


def curve(d, step=9):
    """The points of an svg path (M, C, Q, S, L), evenly spaced."""
    t = d.replace(",", " ").split(); i, cur, last, P, op = 0, None, None, [], None
    def take(n):
        nonlocal i
        v = [float(x) for x in t[i:i + n]]; i += n
        return list(zip(v[::2], v[1::2]))
    while i < len(t):
        if t[i].isalpha():
            op = t[i]; i += 1
        if op == "M":
            cur = take(2)[0]; P.append(cur); continue
        if op == "L":
            c = [cur, *take(2)]
        elif op == "Q":
            c = [cur, *take(4)]
        elif op == "C":
            c = [cur, *take(6)]; last = c[2]
        elif op == "S":
            c = [cur, (2 * cur[0] - last[0], 2 * cur[1] - last[1]), *take(4)]; last = c[2]
        for k in range(1, 61):
            u, b = k / 60, c
            while len(b) > 1:
                b = [((1 - u) * p[0] + u * r[0], (1 - u) * p[1] + u * r[1]) for p, r in zip(b, b[1:])]
            P.append(b[0])
        cur = c[-1]
    out, far = [P[0]], 0
    for a, b in zip(P, P[1:]):
        far += math.dist(a, b)
        if far >= step:
            out.append(b); far = 0
    return out


def sides(P, w):
    """The two edges of a band w wide along P."""
    A, B = [], []
    for k, p in enumerate(P):
        a, b = P[max(0, k - 1)], P[min(len(P) - 1, k + 1)]; n = math.dist(a, b) or 1
        nx, ny = -(b[1] - a[1]) / n, (b[0] - a[0]) / n
        A.append((p[0] + nx * w / 2, p[1] + ny * w / 2)); B.append((p[0] - nx * w / 2, p[1] - ny * w / 2))
    return A, B


def band(P, w, m, z=None):
    z = lift() if z is None else z; A, B = sides(P, w); n = len(P)
    me = bpy.data.meshes.new("band")
    me.from_pydata([V(*p, z) for p in A + B], [], [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)])
    me.materials.append(m); bpy.context.collection.objects.link(bpy.data.objects.new("band", me))


def slab(x, y, w, h, tall, m, b=.03):
    """A block whose TOP is the rectangle, `tall` high."""
    z = lift()
    box((*V(x + w / 2, y + h / 2)[:2], z + tall / 2), (w / U, h / U / SN, tall), m, b)


# ---- small things
def pebble(x, y, r, c, q, z=0):
    sph((*V(x, y)[:2], z + r * .3), (r, r * q.uniform(.7, .95), r * .62), c, (0, 0, q.uniform(0, 180)), seg=14)


STONE = ["#cfc6b4", "#b9b0a0", "#ddd5c5", "#a9a292"]


def edging(P, w, cs=STONE, r=.2, seed=2, closed=False, keep=lambda x, y: True):
    """Round stones along both sides of a path, or round a pond."""
    q = random.Random(seed)
    for E in ([P] if closed else sides(P, w)):
        far = 99
        for a, b in zip(E, E[1:]):
            far += math.dist(a, b)
            if far > r * U * 1.75 and keep(*b):
                far = 0; pebble(b[0] + q.uniform(-2, 2), b[1] + q.uniform(-2, 2), r * q.uniform(.75, 1.2), q.choice(cs), q, Z[0])


def tuft(x, y, c, q, k=1.0, z=0):
    """A clump of grass. The blades lean away from the eye, so the light is on them."""
    for a in range(q.randint(4, 6)):
        l = q.uniform(.28, .5) * k; t = q.uniform(-.5, .5) * l; w = .055 * k; X, Y, Z_ = V(x + q.uniform(-4, 4) * k, y, z + .02)
        mesh([(X - w, Y, Z_), (X + w, Y, Z_), (X + t * .4 + w * .6, Y + l * .4, Z_ + l * .35), (X + t * .4 - w * .6, Y + l * .4, Z_ + l * .35), (X + t, Y + l * .85, Z_ + l * .6)], [(0, 1, 2, 3), (3, 2, 4)], c)


def bloom(x, y, c, q, k=1.0, z=0):
    p = V(x, y, z); h = q.uniform(.2, .34) * k
    cyl((p[0], p[1], p[2] + h / 2), .02, h, "#4d9a45", b=0, v=6)
    for a in range(5):
        r = math.radians(a * 72); sph((p[0] + .075 * k * math.cos(r), p[1] + .075 * k * math.sin(r), p[2] + h), (.06 * k, .06 * k, .03 * k), c, seg=10)
    sph((p[0], p[1], p[2] + h + .02), .045 * k, "#ffd24d", seg=10)


def strew(n, box_, f, seed, keep=None):
    q = random.Random(seed); x, y, w, h = box_
    for k in range(n):
        a, b = q.uniform(x, x + w), q.uniform(y, y + h)
        if keep is None or keep(a, b):
            f(a, b, q, k)


# ---- sky and what is far away
def sky(y, top, low, back=14):
    """A wall of sky whose foot is at y."""
    f = V(0, y + 6, 0); n = 48; z0 = -back * SN / CS; H = up(y + 40)
    for k in range(n):
        u = (k + .5) / n
        c = _mix(low, top, u)
        me = [(x, f[1] + back, z0 + H * (k + j) / n) for x, j in ((-3, 0), (21, 0), (21, 1), (-3, 1))]
        o = face(me, glow(c)); o.visible_shadow = False; o.visible_diffuse = False


def _mix(a, b, k):
    v = [round(int(a[i:i + 2], 16) * (1 - k) + int(b[i:i + 2], 16) * k) for i in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(v)


def ridge(top, base, m, deep=3.2, back=0, step=6):
    """A long rolling hill: top(x) is where it ends against the sky, base the y its foot is at.
    back moves it away from the eye along the way the eye looks, so what is before it hides it."""
    xs = range(-60, 601, step); n = 14; vs, fs = [], []
    for x in xs:
        t = top(x); foot = V(x, base, 0); full = (base - t) / U          # what the eye sees from foot to top
        dp = min(deep, .62 * full / SN)
        for k in range(n + 1):
            a = math.pi / 2 * k / n
            # a quarter round: k 0 is the crest, n the foot
            vs.append((foot[0], foot[1] + back + dp * (1 - math.sin(a)), (full - dp * SN) / CS * math.cos(a) - back * SN / CS))
    for i in range(len(xs) - 1):
        for k in range(n):
            a = i * (n + 1) + k; fs.append((a, a + n + 1, a + n + 2, a + 1))
    return mesh(vs, fs, m)


def spike(x, y, w, h, c, seed, snow=None):
    """A mountain: w wide and h tall as the eye sees it, cut by flat faces."""
    q = random.Random(seed); H = up(h); R = w / 2 / U; foot = V(x, y, 0); n, rows = 11, 7
    vs, fs, cs = [], [], []
    for j in range(rows + 1):
        u = j / rows
        for i in range(n):
            a = math.tau * i / n; k = R * (1 - u) ** .92 * (1 + (q.uniform(-.2, .2) if 0 < u < 1 else 0))
            vs.append((foot[0] + k * math.cos(a), foot[1] + R * .5 + k * .6 * math.sin(a), H * min(1, u + (q.uniform(-.05, .05) if 0 < u < 1 else 0))))
    hi = []
    for j in range(rows):
        for i in range(n):
            f = (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
            (hi if snow and j >= rows - 3 + (i % 3 == 0) else fs).append(f)
    mesh(vs, fs, flat(c), smooth=False)
    if hi:
        mesh(vs, hi, flat(snow), smooth=False)


def town_far(y, c, foot, seed=5):
    """Houses far off, their roofs round y; they stand at foot."""
    dz = -8 * SN / CS; q = random.Random(seed); x = -14; lit = _mix(c, "#ffffff", .55)
    while x < 555:
        w, h = q.uniform(34, 70), q.uniform(40, 112) + foot - y; p = V(x + w / 2, foot, 0); H = up(h)
        k = _mix(c, "#ffffff", q.uniform(0, .22)); box((p[0], p[1] + 8.6, H / 2 + dz), (w / U, 1, H), flat(k), .04)
        if q.random() < .4:
            box((p[0], p[1] + 8.6, H + .2 + dz), (w / U * .5, .6, .5), flat(k), .04)
        nx = max(2, int(w / 15))
        for a in range(nx):
            for b in range(int(h / 20)):
                if q.random() < .62:
                    box((p[0] + (a + .5 - nx / 2) * w / U / nx, p[1] + 8.08, .6 + b * .95 + dz), (.2, .05, .34), flat(lit), .02)
        x += w + q.uniform(-2, 3)


# ---- the pieces of a ground, by their names in seek-scenery.js
def lawn(a, P):
    x, y, w, h, c = a[:5]; m = tile("gg-grass", _mix(c, c, 0))
    rect(x, y, w, h, m); z = Z[0]; q0 = random.Random(int(y))
    bl = [shade(c, .8), shade(c, .9), shade(c, 1.12)]
    free = P["free"]
    strew(int(w * h / 2300), (x, y + 8, w, h - 10), lambda a, b, q, k: tuft(a, b, flat(bl[k % 3]), q, q.uniform(.7, 1.15), z), int(y) + 1, free)
    strew(int(w * h / 9000), (x, y + 8, w, h - 10), lambda a, b, q, k: bloom(a, b, ["#ffffff", "#fff2a0", "#ffd0e4"][k % 3], q, 1, z), int(y) + 2, free)


def walk(a, P):
    d, w = a[0], a[1]; c = a[2] if len(a) > 2 else "#ead9b0"; L = curve(d)
    band(L, w + 12, flat(shade(c, .8))); band(L, w, tile("gg-stuff", c, 9, .06, part=0)); edging(L, w + 6, [_mix(s, c, .3) for s in STONE], keep=lambda x, y: all(L2[0] == L[0] and L2[-1] == L[-1] or min(math.dist((x, y), p) for p in L2) > r2 - 12 for L2, r2 in P["lines"]))


def water_m(c, size=6.0):
    m = tile("gg-stuff", c, size, .1, part=2, rough=.25)
    return m


def pond(a, P):
    cx, cy, rx, ry = a; q = random.Random(int(cx + cy)); wob = .012
    E = lambda k, w=0: [(cx + (rx * k + w) * math.cos(t) * (1 + wob * math.sin(3 * t)), cy + (ry * k + w) * math.sin(t) * (1 + wob * math.sin(3 * t))) for t in (math.tau * i / 120 for i in range(121))]
    disc(cx, cy, rx + 15, ry + 13, tile("gg-sand", P.get("bank", "#ecd9a6")), wob=.01)
    deep, pale = P.get("deep", "#2f8ec9"), P.get("pale", "#7fcdf2")
    for j in range(15):
        k = 1 - .034 * j; u = (1 - j / 14) ** 1.4
        disc(cx, cy + 4 * (1 - k), rx * k, ry * k, water_m(_mix(deep, pale, u)), wob=.008 * k, z=Z[0] + .0015 * (j + 1))
    lift()
    edging(E(1, 5), 0, r=.24, seed=int(cx), closed=True); z = Z[0]
    for i in range(9 if P.get("lily", True) else 0):       # lily pads
        t, k = q.uniform(0, math.tau), q.uniform(.5, .84); x, y = cx + math.cos(t) * rx * k, cy + math.sin(t) * ry * k; s = q.uniform(9, 14); a0 = q.uniform(0, 6)
        me = [V(x, y, z + .05 + i * .012)] + [V(x + s * math.cos(a0 + v), y + s * .8 * math.sin(a0 + v), z + .05 + i * .012) for v in (.35 + (math.tau - .7) * j / 18 for j in range(19))]
        face(me[::-1], flat(["#5cb250", "#6cc25e"][i % 2])).modifiers.new("t", "SOLIDIFY").thickness = .05
        if q.random() < .45:
            p = V(x, y, z + .24); [sph((p[0] + .1 * math.cos(v), p[1] + .1 * math.sin(v), p[2]), (.09, .06, .05), "#ffb3d1", (0, -30, math.degrees(v)), seg=10) for v in (j * 1.047 for j in range(6))]; sph((p[0], p[1], p[2] + .05), .05, "#ffe27a", seg=8)
    for i in range(P.get("reeds", 16)):
        t = q.uniform(0, math.tau); x, y = cx + math.cos(t) * (rx + 7), cy + math.sin(t) * (ry + 5)
        for k in range(3):
            tuft(x + q.uniform(-7, 7), y + q.uniform(-2, 3), flat(["#4e8a3a", "#639f48"][k % 2]), q, 1.8, z)
        p = V(x, y, z); h = q.uniform(.9, 1.25); cyl((p[0], p[1], z + h / 2), .02, h, "#5d8a3c", b=0, v=6); cyl((p[0], p[1], z + h), .06, .3, "#7a4a2a", b=.05, v=10)


def water(a, P):
    x, y, w, h, c = a[:5]; n = 48 if h > 200 else 10                      # paler by the shore it comes to
    for k in range(n):
        rect(x, y + h * k / n, w, h / n, water_m(_mix(shade(c, .86), shade(c, 1.22), k / (n - 1))), Z[0] + .012)
    lift(); z = Z[0]; q = random.Random(int(y))
    if w < 540:                                             # a pool in the ice
        ring = [(x + w * t / 30, yy) for yy in (y, y + h) for t in range(31)] + [(xx, y + h * t / 18) for xx in (x, x + w) for t in range(19)]
        [sph((*V(px, py)[:2], z), (q.uniform(.24, .42), q.uniform(.24, .4), q.uniform(.14, .3)), tile("gg-snow", "#f4faff", 12, .04), (0, 0, q.uniform(0, 180)), seg=20) for px, py in ring]
    for i in range(int(w * h / 9000)):
        px, py, l = q.uniform(x, x + w), q.uniform(y + 8, y + h - 8), q.uniform(16, 34)
        band([(px - l / 2 + l * t / 8, py - 5 * math.sin(math.pi * t / 8)) for t in range(9)], q.uniform(2, 3.6), flat("#e9f7ff"), z + .01)


def field(a, P):
    x, y, w, h, c = a[:5]
    if w < 540:                                             # a patch of soil in the grass, with an uneven edge
        cx, cy = x + w / 2, y + h / 2; q = random.Random(int(x + y)); k = lambda t: (abs(math.cos(t)) ** 3.2 + abs(math.sin(t)) ** 3.2) ** (-1 / 3.2) * (1 + .018 * math.sin(7 * t + x) + .012 * math.sin(11 * t))
        ring = lambda s_: [(cx + w / 2 * s_ * k(t) * math.cos(t), cy - h / 2 * s_ * k(t) * math.sin(t)) for t in (math.tau * i / 120 for i in range(120))]
        for s_, m in ((1.04, tile(P["field"], shade(c, .78))), (1, tile(P["field"], c))):
            z = lift(); face([V(*p, z) for p in ring(s_)], m)
        return strew(int(w * h / 1500), (x + 12, y + 12, w - 24, h - 24), lambda a, b, q, k_: pebble(a, b, q.uniform(.05, .13), flat([shade(c, .82), shade(c, 1.2)][k_ % 2]), q, z), 3, None)
    name = P["field"] if isinstance(P["field"], str) else P["field"](a)
    rect(x, y, w, h, tile(name, c)); z = Z[0]
    cs = [shade(c, .86), shade(c, 1.2), shade(c, .74)]
    strew(int(w * h / 5200), (x, y + 6, w, h - 8), lambda a, b, q, k: pebble(a, b, q.uniform(.05, .13), flat(cs[k % 3]), q, z), int(y) + 3, P["free"])


def floor(a, P):
    x, y, w, h, c = a[:5]; rect(x, y, w, h, tile(P.get("floor", "gg-stone"), c, P.get("fsize", 9), .08))


def road(a, P):
    y, h = a[0], a[1]; zx = a[2] if len(a) > 2 else None; n = a[3] if len(a) > 3 and a[3] else 2
    rect(-10, y, 560, h, tile("gg-tarmac", "#666d7b", 12, .1)); z = Z[0]
    for yy in (y - 5, y + h + 4):
        for x in range(-10, 560, 40):
            box((*V(x + 20, yy)[:2], z + .06), (39 / U, 11 / U / SN, .2), flat(["#d9d3c6", "#cfc8ba"][x // 40 % 2]), .04)
    paint = flat("#f4f1e6")
    for k in range(1, n):
        for x in range(10, 540, 70):
            if zx is None or not zx - 36 < x < zx + 72:
                rect(x, y + h * k / n - 3, 36, 6, paint, z + .01)
    if zx is not None:
        m = round((h - 12) / 30); [rect(zx, y + 13 + i * ((h - 12) / m), 70, 15, paint, z + .012) for i in range(m)]


def rails(a, P):
    y, h = a; rect(-10, y, 560, h, tile("gg-dirt", "#9a9084", 10)); z = Z[0]
    strew(900, (0, y + 4, 540, h - 8), lambda a, b, q, k: pebble(a, b, q.uniform(.08, .16), flat(["#a79d90", "#8a8074", "#bdb4a6"][k % 3]), q, z), int(y))
    for x in range(0, 560, 24):
        box((*V(x + 6, y + h * .48)[:2], z + .1), (13 / U, (h - 34) / U / SN, .22), flat(["#8a6242", "#7a573c"][x // 24 % 2]), .04)
    for t in (.28, .66):
        p = V(270, y + h * t); box((p[0], p[1], z + .26), (19, .26, .1), mat("#b9c2d0", .3, .2, 0, .6), .02); box((p[0], p[1], z + .36), (19, .14, .16), mat("#dfe6ef", .2, .3, 0, .7), .03)


def hills(a, P):
    y, c = a[0], a[1]; c2 = a[2] if len(a) > 2 else c; foot = P["horizon"]
    ridge(lambda x: y - 8 - 34 * math.sin(x / 88 + 1.1) - 12 * math.sin(x / 41), foot, tile("gg-grass", shade(c, 1.12), 9), 2.2, 3)
    ridge(lambda x: y + 30 - 18 * math.sin(x / 105 + 3.4) - 7 * math.sin(x / 37), foot + 1, tile("gg-grass", c2, 9), 1.8)


def mountains(a, P):
    y, c = a[0], a[1]; snow = a[2] if len(a) > 2 else None; k = P.get("low", 1)
    for i, (x, h) in enumerate(((-40, 140), (90, 190), (230, 150), (360, 200), (490, 160), (575, 120))):
        spike(x, y + 8, 236, h * k, _mix(c, "#ffffff", .1 * (i % 2)), i + 3, snow)


def bridge(a, P):
    x, y, w, h = a; z = Z[0] + .1; m = [flat("#c08a55"), flat("#b27c48"), flat("#cb9762")]
    n = max(2, round(w / 12)); q = random.Random(int(x))
    for i in range(n):
        box((*V(x + w * (i + .5) / n, y + h / 2)[:2], z + .1), (w / n / U * .93, h / U / SN * q.uniform(.98, 1.03), .13), m[i % 3], .03)
    for yy in (y - 1, y + h + 1):
        p, r = V(x - 2, yy, z + .62), V(x + w + 2, yy, z + .62); tube([p, r], .07, flat("#9a6238")); [cyl((*V(x + w * t, yy)[:2], z + .3), .07, .68, flat("#8a5a36"), b=.03) for t in (0, .5, 1)]
    Z[0] = z + .1


def blanket(a, P):
    x, y, w, h, c = a; z = lift() + .02; q = random.Random(int(x + y)); nx, ny = 24, 16; ph = q.uniform(0, 6)
    f = lambda i, j: V(x + w * i / nx, y + h * j / ny, z + .03 + .035 * math.sin(i * .7 + ph) * math.cos(j * .6 + ph))
    vs = [f(i, j) for j in range(ny + 1) for i in range(nx + 1)]; sets = {0: [], 1: []}
    for j in range(ny):
        for i in range(nx):
            k = j * (nx + 1) + i; sets[(i // 4 + j // 4) % 2].append((k + nx + 1, k + nx + 2, k + 1, k))
    for k, m in ((0, cloth(c, 40, .3, .06)), (1, cloth("#ffffff", 40, .3, .04))):
        mesh(vs, sets[k], m)
    for i in range(0, 27):
        for yy, s in ((y, -1), (y + h, 1)):
            p = V(x + w * i / 26, yy, z + .03); r = V(x + w * i / 26, yy + 4.5 * s, z + .01); tube([p, r], .022, "#fff7ea")


def sandpit(a, P):
    x, y, w, h = a; rect(x, y, w, h, tile("gg-sand", "#f0d98f", 9)); z = Z[0]; q = random.Random(3); wood = [flat("#c98a4f"), flat("#b97a42")]
    for k, (yy, xx, ww, hh) in enumerate(((y - 4, x + w / 2, w + 16, 9), (y + h + 4, x + w / 2, w + 16, 9), (y + h / 2, x - 4, 9, h + 8), (y + h / 2, x + w + 4, 9, h + 8))):
        box((*V(xx, yy)[:2], z + .16), (ww / U, hh / U / SN, .34), wood[k // 2], .06)
    for i in range(3):
        sph((*V(x + w * q.uniform(.2, .8), y + h * q.uniform(.3, .75))[:2], z), (.55, .5, .24), tile("gg-sand", "#f0d98f", 9))


def rug(a, P):
    x, y, w, h, c = a[:5]; c2 = a[5] if len(a) > 5 else "#ffffff"
    slab(x, y, w, h, .12, cloth(c), .06); z = Z[0] + .125
    for g, k in ((10, 5), (22, 3)):
        for i, r in enumerate(((x + g, y + g, w - 2 * g, k), (x + g, y + h - g - k, w - 2 * g, k), (x + g, y + g + k, k, h - 2 * g - 2 * k), (x + w - g - k, y + g + k, k, h - 2 * g - 2 * k))):
            rect(*r, cloth(c2, 34, .5, .06), z + .004)
    Z[0] = z
    for i in range(int(w / 7)):
        for yy, s in ((y, -1), (y + h, 1)):
            tube([V(x + 3 + i * 7, yy, z - .06), V(x + 3 + i * 7, yy + 7 * s, z - .1)], .035, flat(_mix(c, "#ffffff", .5)))


def wall(a, P):
    x, y, w, h, c = a[:5]; p = V(x + w / 2, y + h); H = up(h) * .8; z = Z[0]
    box((p[0], p[1] + .5, z + H / 2), (w / U, 1, H), tile("gg-wallbrick", c, 8, .08), .03)
    if P["id"] == "castle":
        [box((x / U + .45 + i * .92, p[1] + .5, z + H + .2), (.5, 1.02, .5), tile("gg-wallbrick", shade(c, 1.1), 8, .08), .05) for i in range(int(w / U / .92) + 1)]
    else:
        q = random.Random(2)
        for i in range(int(w / 24)):
            if q.random() < .55:
                box((x / U + .4 + i * .8, p[1] + .5, z + H + .15), (.74, .96, .34), flat(shade(c, q.uniform(.92, 1.12))), .04)


def drift(a, P):
    """Snow the wind has heaped up."""
    x, y, w = a; m = tile("gg-snow", "#fbfdff", 12, .04); q = random.Random(int(x + y)); n = 9
    for k in range(n):
        t = (k + .5) / n; big = math.sin(math.pi * t) ** .7
        sph((*V(x + w * t, y + 6 + q.uniform(-7, 7))[:2], Z[0] - .12), (w / U * q.uniform(.13, .2), .3 + .55 * big, .16 + .62 * big * q.uniform(.7, 1.1)), m, (0, 0, q.uniform(-14, 14)), seg=36)


def starfield(a, P):
    x, y, w, h, n = a; q = random.Random(8); fy = V(0, P["horizon"] + 6, 0)[1] + 13.8
    if P["id"] == "camp":
        P["stars"] = [(q.uniform(x, x + w), q.uniform(y, y + h), q.uniform(.02, .06), q.random()) for _ in range(n)]
        for a, b, r, k in P["stars"]:
            o = sph((a / U, fy, up(P["horizon"] + 6 - b) - 13.8 * SN / CS), r, glow(["#ffffff", "#fff2c0", "#cfe0ff"][int(k * 3)], 1.2), seg=8); 
    else:
        for i in range(n):
            a, b = q.uniform(x, x + w), q.uniform(y, y + h)
            sph(V(a, b, Z[0] + .2), q.uniform(.02, .06), glow(q.choice(["#ffffff", "#fff2c0", "#cfe0ff"]), 1.2), seg=8)


def craters(a, P):
    x, y, w, h, n = a; q = random.Random(6); was = []
    for i in range(n * 4):
        a, b, r = q.uniform(x + 10, x + w - 10), q.uniform(y + 24, y + h - 14), q.uniform(.35, 1.15)
        if len(was) >= n or any(math.hypot(a - c, (b - d) / .8) < (r + s) * U * 1.25 for c, d, s in was):
            continue
        was.append((a, b, r)); p = V(a, b, Z[0])
        tor((p[0], p[1], p[2]), r, r * .2, flat("#a9b2c6")); disc(a, b, r * U * .93, r * U * .93 * SN, flat("#7f879d"), Z[0] + .015); disc(a + r * 3, b + r * 5, r * U * .66, r * U * .6 * SN, flat("#8d95ab"), Z[0] + .02)


def shore(a, P):
    y = a[0]; f = lambda x, d: y + d + 14 * math.sin(x / 70 + .6) + 6 * math.sin(x / 27 + d)
    for d, w, c in ((-8, 30, "#8fd6f2"), (6, 15, "#ffffff"), (24, 5, "#fbf3df")):
        band([(x, f(x, d)) for x in range(-20, 570, 7)], w, flat(c))


def seabed(a, P):
    x, y, w, h = a
    ridge(lambda v: y - 16 - 8 * math.sin(v / 60), y + 30, tile("gg-seabed", "#e2c98a"), .8); rect(x, y + 28, w, h - 28, tile("gg-seabed", "#e2c98a"))


HANDLE = {k: v for k, v in globals().items() if k in "lawn walk pond water field floor road rails hills mountains bridge blanket sandpit rug wall drift starfield craters shore seabed".split()}
HANDLE["skyline"] = lambda a, P: town_far(a[0], a[1], P["horizon"])
# furniture has a picture of its own; string, rays, bubbles stay the page's
SKIP = set("bench lamp bin bush tree cloud slide swings tent hedge bed building reef wreck shelf window marketstall rocks seaweed kelp fence string rays bubbles".split())

# What only one place has: where its sky ends, what its bare ground is, and what its plain
# rectangles really are (by their colour).
KIT = {
    "park": dict(horizon=452),
    "beach": dict(horizon=402, field="gg-sand"),
    "farm": dict(horizon=382, field="gg-dirt"),
    "town": dict(horizon=442, floor="gg-stone"),
    "zoo": dict(horizon=134, field=lambda a: "gg-snow" if a[4] == "#eaf6ff" else "gg-desert", low=.62),
    "space": dict(horizon=0),
    "sea": dict(horizon=0),
    "snow": dict(horizon=442, field="gg-snow", deep="#9fd2ee", pale="#d3eefb", bank="#f3f8ff", lily=False, reeds=0),
    "party": dict(horizon=402),
    "dino": dict(horizon=442, field="gg-desert"),
    "market": dict(horizon=402, floor="gg-stone"),
    "toys": dict(horizon=700, floor="gg-wood"),
    "camp": dict(horizon=562, field="gg-forest", deep="#1c3f66", pale="#3f78a0", bank="#8a7a5a"),
    "castle": dict(horizon=482),
    "bugs": dict(horizon=362, field="gg-dirt"),
    "airport": dict(horizon=702, floor="gg-stone"),
    "building": dict(horizon=442, field="gg-dig"),
    "trains": dict(horizon=422, floor="gg-stone"),
}


def plain(P, a):
    """A bare rectangle or oval of one place, for what it is."""
    i, (x, y, w, h, c) = P["id"], a[:5]
    if y == 0 and h >= P["horizon"] - 70 and i not in ("space", "sea"):
        return                                              # the sky
    if i == "beach":
        if c == "#6e4423":
            p = V(x + w / 2, y); return cyl((p[0], p[1], -.4), .13, 1.2, flat("#7a4f2c"), b=.03)
        if c == "#e3c788":
            return rect(x, y, w, h * .42, tile("gg-sand", "#dcbf80"))
        return
    if i == "farm":
        if c == "#9c6f3f":                                  # a furrow between two rows of the field
            for k in range(3):
                z = Z[0]; p = V(270, y + 5 + k * 34); mm = tile("gg-patch", shade("#a97a48", 1.05), 9)
                cyl((p[0], p[1], z - .1), .42, 19, mm, (0, 90, 0), b=0, v=24)
            return
        if c == "#8a5f38":                                  # the pigs' mud, with the wet middle shining
            disc(x, y, w, h, tile("gg-dirt", c), wob=.05); disc(x, y + 3, w * .86, h * .84, tile("gg-dirt", shade(c, .82)), wob=.05)
            [disc(x + a_, y + b, r, r * .5, tile("gg-stuff", "#a8805a", 9, .06, part=0, rough=.12), wob=.06) for a_, b, r in ((-38, -8, 34), (30, 14, 28), (18, -30, 18), (-16, 32, 20))]; return
        if c == "#c98a4f":
            slab(x, y, w, h, .5, flat("#b97a42"), .06); Z[0] += .5; return
        if c == "#7ac7ff":
            return rect(x, y, w, h, water_m("#7ac7ff"))
    if i == "zoo" and c == "#7fc2c9":
        return rect(x, y, w, h, tile("gg-stone", "#a9cfd0", 9))
    if i == "space":
        if c in ("#1b2050", "#141842"):
            return rect(x, y, w, h, tile("gg-space", "#12164a", 12, .3)) if c == "#1b2050" else None
        if c == "#9aa3b8" and w == 540:
            return rect(x, y, w, h, tile("gg-moon", c))
        if c == "#9aa3b8":
            return ridge(lambda v: 1712 - 70 * math.cos((v - 270) / 540 * 2.2), 1790, tile("gg-moon", c), 1.6)
        return
    if i == "sea":
        return
    if i == "party" and c == "#ffe3a6":
        return disc(x, y, w, h, cloth(c))
    if i == "toys":
        if c == "#e8b583":
            p = V(270, y + h); return box((p[0], p[1] + .2, up(h) / 2), (19, .3, up(h)), flat("#fff6e6"), .06)
        return disc(x, y, w, h, cloth(c), Z[0] + .006)
    if i == "snow":
        disc(x, y, w, h, tile("gg-stuff", "#d6effb", 9, .06, part=0, rough=.15)); q = random.Random(4); z = Z[0] + .01
        for k in range(16):                                 # where skates have been
            cx, cy, r, a0, l = x + q.uniform(-.55, .55) * w, y + q.uniform(-.5, .5) * h, q.uniform(26, 80), q.uniform(0, 6), q.uniform(.7, 1.7)
            L = [(cx + r * math.cos(a0 + l * t / 14), cy + r * .7 * math.sin(a0 + l * t / 14)) for t in range(15)]
            if all(math.hypot((a_ - x) / w, (b_ - y) / h) < .93 for a_, b_ in L):
                band(L, 1.8, flat("#ffffff"), z + k * .001)
        return
    if i == "airport":
        if c == "#6f747c":
            return rect(x, y, w, h, tile("gg-tarmac", c))
        return rect(x, y, w, h, flat(c))
    if i == "building":
        disc(x, y, w, h, tile("gg-dirt", c), wob=.02); disc(x, y + 6, w * .9, h * .88, tile("gg-dirt", shade(c, .82)), wob=.02); return
    if i == "trains":
        return rect(x, y, w, h, flat(c))
    rect(x, y, w, h, flat(c))


SKIES = {"beach": ("#8fd0f8", "#e6f7ff"), "party": ("#ffd0e6", "#fff4fa"), "dino": ("#ffb98a", "#fff0d8"), "castle": ("#c9b4f6", "#fbeeff"), "camp": ("#121a44", "#3a4684"), "snow": ("#a9cdee", "#f2f9ff"), "toys": ("#ffe2bd", "#ffeed8")}


def build(id_, P):
    Z[0] = 0; h = P["h"]; g = P["ground"]
    T.ortho(18, EL, (9, -h / U / SN / 2, 0), floor=False)
    c = bpy.context.scene.camera; a = math.radians(EL); far = 160
    c.location = (9, -h / U / SN / 2 - far * math.cos(a), far * math.sin(a)); c.data.clip_end = 600; c.data.ortho_scale = h / U
    if P["horizon"]:
        sky(P["horizon"], *SKIES.get(id_, ("#9fd6fb", "#e9f7ff")))
    if id_ == "toys":                                       # paper on the wall: a stripe, and a dot now and then
        f = V(0, 706, 0)[1] + 13.9; z1 = -14 * SN / CS
        for k, x in enumerate(range(0, 540, 60)):
            o = face([(a_ / U, f, z1 + up(b)) for a_, b in ((x, 0), (x + 30, 0), (x + 30, 760), (x, 760))], glow("#ffdcb4")); o.visible_shadow = o.visible_diffuse = False
            for j in range(4):
                o = sph((x / U + 1.5, f - .1, z1 + up(150 + j * 170 + 85 * (k % 2))), (.15, .02, .15 / CS), "#fff7e4"); o.visible_shadow = False
    # where a flower may stand: not on a path, in a pond, on a rug…
    lines = P["lines"] = [(curve(x[1]), x[2] / 2 + 14) for x in g if x[0] == "walk"]
    ovals = [x[1:5] for x in g if x[0] in ("pond", "ellipse")]
    boxes = [x[1:5] for x in g if x[0] in ("blanket", "sandpit", "rug", "bridge", "bed", "water")] + [[-10, x[1] - 14, 560, x[2] + 26] for x in g if x[0] in ("road", "rails")]
    P["free"] = lambda x, y: all(min(math.dist((x, y), p) for p in L) > r for L, r in lines) and all(math.hypot((x - a) / (b2 + 24), (y - b) / (c2 + 24)) > 1 for a, b, b2, c2 in ovals) and not any(a - 8 < x < a + w + 8 and b - 8 < y < b + k + 14 for a, b, w, k in boxes)
    first = next((x[5] for x in g if x[0] in ("lawn", "field", "floor")), "#9aa3b8")
    rect(-10, P["horizon"], 560, h - P["horizon"] + 20, flat(first), -.02)          # nothing shows through where two pieces do not meet
    if id_ == "sea":
        deep_sea(P)
    if id_ == "bugs":
        g = [x for x in g if x[0] != "walk"] + [x for x in g if x[0] == "walk"]      # the path runs over the soil
    for x in g:
        k, a = x[0], x[1:]
        if k in SKIP or (id_ == "sea" and k != "seabed"):
            continue
        if k in ("rect", "ellipse"):
            plain(P, a)
        elif k == "path":
            L = curve(a[0]); [tube([V(p[0], P["horizon"], up(P["horizon"] - p[1]) + .1) for p in L], .06, flat(a[1]))]
        elif k == "glow":
            fire(a, P)
        else:
            HANDLE[k](a, P)


def deep_sea(P):
    h = P["h"]; n = 60; top, mid, low = "#a6e3fa", "#46aee3", "#1f6fae"
    for k in range(n):
        u = k / (n - 1); c = _mix(top, mid, u / .35) if u < .35 else _mix(mid, low, (u - .35) / .65)
        rect(-10, h * k / n, 560, h / n, tile("gg-stuff", c, 13, .1, part=2, soft=min(.97, .15 + u / .34)), 0)


def fire(a, P):
    x, y, r = a
    if P["id"] == "camp":
        bpy.ops.object.light_add(type="POINT", location=V(x, y, 1.6)); l = bpy.context.object.data; l.energy, l.color, l.shadow_soft_size = 900, (1, .55, .2), .5
    else:                                                   # a cloud of far-off light
        m = bpy.data.materials.new("neb"); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]
        geo, no, r2, mp = t.nodes.new("ShaderNodeNewGeometry"), t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeValToRGB"), t.nodes.new("ShaderNodeMath")
        co = t.nodes.new("ShaderNodeTexCoord"); ln = t.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"; t.links.new(co.outputs["Object"], ln.inputs[0])
        no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = .35, 4; t.links.new(geo.outputs["Position"], no.inputs["Vector"])
        fade = t.nodes.new("ShaderNodeMapRange"); fade.inputs[1].default_value, fade.inputs[2].default_value, fade.inputs[3].default_value, fade.inputs[4].default_value = .2, 1, .8, 0; t.links.new(ln.outputs["Value"], fade.inputs[0])
        mp.operation = "MULTIPLY"; t.links.new(fade.outputs[0], mp.inputs[0]); t.links.new(no.outputs["Fac"], mp.inputs[1]); t.links.new(mp.outputs[0], b.inputs["Alpha"])
        c = lin("#7a5ce0" if x < 270 else "#d06ac0"); b.inputs["Base Color"].default_value = [0, 0, 0, 1]; b.inputs["Emission Color"].default_value = [*c, 1]; b.inputs["Emission Strength"].default_value = .9
        me = bpy.data.meshes.new("neb"); me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)]); me.materials.append(m)
        o = bpy.data.objects.new("neb", me); bpy.context.collection.objects.link(o); o.location = V(x, y, lift() + .02); o.scale = (r * 1.5 / U, r * 1.5 / U / SN * .8, 1); o.visible_shadow = False


def main():
    from PIL import Image
    a = sys.argv[1:]; draft = "--draft" in a; out = a[a.index("--out") + 1] if "--out" in a else "."
    P = places(); want = [x[3:] for x in a if x.startswith("sg-")] or list(P)
    os.makedirs(out, exist_ok=True); tmp = os.environ.get("TOY_TMP", "/tmp/toy-art"); os.makedirs(tmp, exist_ok=True)
    os.environ.setdefault("SAMPLES", "24")
    for i in want:
        t0 = time.time(); p = {**P[i], **KIT[i]}; f = "%s/sg-%s.png" % (tmp, i)
        T.shoot(f, int(W * SCALE), int(p["h"] * SCALE), draft, False, lambda: build(i, p))
        im = Image.open(f).convert("RGB"); q = "%s/sg-%s.%s" % (out, i, "png" if draft else "webp")
        im.save(q + ".part", **(dict(format="PNG") if draft else dict(format="WEBP", quality=80, method=6))); os.replace(q + ".part", q)
        print("ground", i, round(time.time() - t0), "s", os.path.getsize(q) // 1024, "kB", flush=True)


if __name__ == "__main__":
    main()
