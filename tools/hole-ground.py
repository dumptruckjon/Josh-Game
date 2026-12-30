#!/usr/bin/env python3.11
"""🕳️ Gobble Hole's ground: one square of each floor as a model, that joins itself on
every side, seen from the same height as everything that stands on it. The renderer
(scripts/hole-render.js, floorOf) lays it edge to edge across the island.

    python3 tools/hole-ground.py --out assets/toys              all of them
    python3 tools/hole-ground.py gg-wood gg-sand --draft --out /tmp/look

A square is SIDE world units across. Its colour is then set to the floor's own (TONE):
the things on it and the edge of the island were chosen against that.
"""
import importlib.util, math, os, random, sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("fort_art", os.path.join(HERE, "fort-art.py"))
F = importlib.util.module_from_spec(_s)
_s.loader.exec_module(F)
T = F.T
for _n in "mat sph box cyl tor tube poly star at".split():
    globals()[_n] = getattr(T, _n)
fuzz = F.fuzz
T.TOYS.clear()

SIDE, W = 48, 12.0                     # 48 world units = 12 here
D = W / .72                            # …and the eye is EL above the ground (hole-data.js SQ), so D deep looks W tall
EL = math.degrees(math.asin(W / D))
WHT = "#ffffff"


def shade(c, k):
    v = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(x * k if k <= 1 else 255 - (255 - x) * (2 - k)))) for x in v)


def lay(f, x, y, r=1.0):
    """f at (x, y), and again wherever it hangs over the edge of the square."""
    for dx in (-W, 0, W):
        for dy in (-D, 0, D):
            if -r < x + dx < W + r and -r - 1.5 < y + dy < D + r + 1.5:
                f(x + dx, y + dy)


def strew(n, f, seed, r=1.0, apart=0):
    q = random.Random(seed); was = []
    for k in range(n):
        for _ in range(30):
            x, y = q.uniform(0, W), q.uniform(0, D)
            if all(min(abs(x - a), W - abs(x - a)) ** 2 + min(abs(y - b), D - abs(y - b)) ** 2 >= apart * apart for a, b in was):
                break
        was.append((x, y)); s = q.random()
        lay(lambda a, b: f(a, b, random.Random(s * 1e6), k), x, y, r)


def slab(m, x0, x1, y0, y1, z=0):
    """A flat piece of ground. (A box has rounded shading: a big one goes dark to one side.)"""
    me = bpy.data.meshes.new("slab"); me.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)])
    me.materials.append(T.J._m(m)); bpy.context.collection.objects.link(bpy.data.objects.new("slab", me))


def earth(m, z=0):
    slab(m, -6, W + 6, -8, D + 8, z)


def grain(c, scale=6, bump=.35, vary=.1, rough=.95, patch=.09):
    """A surface with a grain that joins itself: noise read off a ring in x and a ring in y."""
    key = "ring|%s|%s|%s|%s|%s|%s|%s" % (W, c, scale, bump, vary, rough, patch)
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    m = mat(c, rough, 0).copy(); m.name = key
    t = m.node_tree; N, L = t.nodes, t.links; b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    co, xyz = N.new("ShaderNodeNewGeometry"), N.new("ShaderNodeSeparateXYZ"); L.new(co.outputs["Position"], xyz.inputs[0])

    def m_(op, a, k):
        n = N.new("ShaderNodeMath"); n.operation = op; L.new(a, n.inputs[0])
        if k is not None:
            n.inputs[1].default_value = k
        return n.outputs[0]
    ax, ay = m_("MULTIPLY", xyz.outputs[0], math.tau / W), m_("MULTIPLY", xyz.outputs[1], math.tau / D)
    v, no, bu = N.new("ShaderNodeCombineXYZ"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeBump")
    no.noise_dimensions = "4D"
    L.new(m_("MULTIPLY", m_("COSINE", ax, None), W / math.tau), v.inputs[0]); L.new(m_("MULTIPLY", m_("SINE", ax, None), W / math.tau), v.inputs[1])
    L.new(m_("MULTIPLY", m_("COSINE", ay, None), D / math.tau), v.inputs[2]); L.new(v.outputs[0], no.inputs["Vector"]); L.new(m_("MULTIPLY", m_("SINE", ay, None), D / math.tau), no.inputs["W"])
    no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = scale, 4
    bu.inputs["Strength"].default_value, bu.inputs["Distance"].default_value = bump, .12
    L.new(no.outputs["Fac"], bu.inputs["Height"]); L.new(bu.outputs["Normal"], b.inputs["Normal"])
    base = b.inputs["Base Color"].default_value[:3]
    r = N.new("ShaderNodeValToRGB"); lo, hi = r.color_ramp.elements[0], r.color_ramp.elements[1]
    lo.position, hi.position = .32, .68; lo.color = [x * (1 - vary) for x in base] + [1]; hi.color = [min(1, x * (1 + vary)) for x in base] + [1]
    L.new(no.outputs["Fac"], r.inputs["Fac"])
    big, r2, mix = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB"), N.new("ShaderNodeMixRGB")      # broad patches, lighter and darker
    big.noise_dimensions = "4D"; big.inputs["Scale"].default_value, big.inputs["Detail"].default_value = .42, 1.5
    for a, z in (("Vector", no.inputs["Vector"]), ("W", no.inputs["W"])):
        L.new(z.links[0].from_socket, big.inputs[a])
    lo, hi = r2.color_ramp.elements[0], r2.color_ramp.elements[1]; r2.color_ramp.interpolation = "EASE"
    lo.position, hi.position = .36, .64; lo.color = [1 - patch * 1.6] * 3 + [1]; hi.color = [1] * 4
    mix.blend_type = "MULTIPLY"; mix.inputs[0].default_value = 1
    L.new(big.outputs["Fac"], r2.inputs["Fac"]); L.new(r.outputs["Color"], mix.inputs[1]); L.new(r2.outputs["Color"], mix.inputs[2]); L.new(mix.outputs[0], b.inputs["Base Color"])
    return m


# ---- what lies on a ground
def mounds(cs, n=9, lo=.9, hi=2.2, h=.16, seed=3):
    """The ground rolls: n humps and dips, soft, that join up with themselves."""
    q = random.Random(seed); H = [(q.uniform(0, W), q.uniform(0, D), q.uniform(lo, hi) * 1.15, h * q.choice((1, 1, 1, -.7))) for _ in range(n * 2)]
    X, Y = 96, 130
    P = [[0] * (Y + 1) for _ in range(X + 1)]
    for i in range(X + 1):
        for j in range(Y + 1):
            x, y = i * W / X, j * D / Y; z = 0
            for a, b, r, k in H:
                dx, dy = min(abs(x - a), W - abs(x - a)), min(abs(y - b), D - abs(y - b)); z += k * math.exp(-(dx * dx + dy * dy) / (r * r) * 1.6)
            P[i][j] = z
    vs, fs = [], []; nx, ny = X + 48, Y + 60
    for i in range(nx + 1):
        for j in range(ny + 1):
            vs.append(((i - 24) * W / X, (j - 30) * D / Y, P[(i - 24) % X][(j - 30) % Y] + .004))
    for i in range(nx):
        for j in range(ny):
            k = i * (ny + 1) + j; fs.append((k, k + ny + 1, k + ny + 2, k + 1))
    me = bpy.data.meshes.new("roll"); me.from_pydata(vs, [], fs); me.polygons.foreach_set("use_smooth", [True] * len(fs))
    me.materials.append(T.J._m(cs[0])); bpy.context.collection.objects.link(bpy.data.objects.new("roll", me))
    for o in bpy.data.objects:
        if o.name.startswith("slab"):
            o.location.z -= 3          # it would show through the dips


def blades(cs, n=170, h=(.28, .6), seed=2, w=.055):
    def f(x, y, q, k):
        H = q.uniform(*h)
        for d in (-1, 0, 1):
            cyl((x + d * w * 1.6, y, H * .4), w, H, cs[k % len(cs)], (q.uniform(-8, 14), d * q.uniform(16, 30), 0), r2=.006, v=6, b=0)
    strew(n, f, seed, .6)


def flowers(cs, n=12, r=.2, seed=5):
    def f(x, y, q, k):
        c = cs[k % len(cs)]
        for i in range(5):
            a = i * 1.257; sph((x + r * .62 * math.cos(a), y + r * .62 * math.sin(a), .22), (r * .46, r * .46, .07), c, seg=12)
        sph((x, y, .28), (r * .34, r * .34, .09), "#ffc22e", seg=12)
    strew(n, f, seed, .5, 1.2)


def pebbles(cs, n=26, lo=.09, hi=.26, seed=4, gloss=.6):
    def f(x, y, q, k):
        r = q.uniform(lo, hi); sph((x, y, r * .25), (r, r * q.uniform(.7, 1), r * .62), mat(cs[k % len(cs)], gloss, .2), (0, 0, q.uniform(0, 180)), seg=16)
    strew(n, f, seed, .5, .5)


def leaves(cs, n=26, r=.3, seed=6):
    def f(x, y, q, k):
        s = r * q.uniform(.75, 1.2)
        with at(x, y, .07, rz=q.uniform(0, 360)):
            sph((0, 0, 0), (s, s * .48, .045), mat(cs[k % len(cs)], .5, .2), (q.uniform(-14, 14), q.uniform(-12, 12), 0), seg=16); tube([(-s * 1.4, 0, .02), (s * .8, 0, .06)], .018, "#7a5a34")
    strew(n, f, seed, .6, .5)


def ripples(c, n=5, seed=7, r=.1, amp=.28):
    q = random.Random(seed)
    for k in range(n):
        y, p = (k + .5) * D / n + q.uniform(-.5, .5), q.uniform(0, 6)
        for dy in (-D, 0, D):
            if -2 < y + dy < D + 2:
                P = [(x * .5 - 1, y + dy + amp * math.sin((x * .5 - 1) * math.tau / W * 2 + p) + .12 * math.sin((x * .5 - 1) * math.tau / W * 5 + p), -.05) for x in range(0, 29)]
                tube(P, r, c)


# ---- laid floors: across W a course is `w` wide, down D it is `h` deep
def course(w, h, paint, z=.16, gap=.06, b=.05, shift=.5):
    nx, ny = round(W / w), round(D / h)
    for j in range(-2, ny + 2):
        for i in range(-2, nx + 2):
            x = i * w + (shift * w if j % 2 else 0)
            box((x + w / 2, j * h + h / 2, 0), (w - gap, h - gap, z), paint(i % nx, j % ny), b)


def boards(cs, rows, z=.16, gap=.07, nails=None, grain_=1.0, seed=1):
    q = random.Random(seed); h = D / rows
    for j in range(rows):
        cut = sorted(q.uniform(1.2, W - 1.2) for _ in range(2))
        if cut[1] - cut[0] < 3:
            cut[1] = min(W - .6, cut[0] + 4.6)
        for i, (a, b_) in enumerate(((cut[0], cut[1]), (cut[1], cut[0] + W))):
            c = cs[(j * 2 + i) % len(cs)]
            for dx in (-W, 0, W):
                for dy in (-D, 0, D):
                    if -8 < a + dx < W + 1 and -h * 2 < j * h + dy < D + h:
                        x, y = a + dx, j * h + dy
                        box(((x + b_ + dx) / 2, y + h / 2, 0), (b_ - a - gap, h - gap, z), c, .06)
                        for n in range(3):
                            yy = y + h * (n + 1) / 4 + .04 * math.sin(j * 3 + n)
                            tube([(x + (b_ - a) * t / 8, yy + .05 * math.sin(t * .9 + n + j), z / 2 - .012) for t in range(1, 8)], .022 * grain_, shade(c, .8))
                        if nails:
                            for u in (x + .2, x + b_ - a - .2):
                                for v in (.25, .75):
                                    cyl((u, y + h * v, z / 2), .06, .05, nails, b=.01, v=12)


# ============================ the grounds ============================
GRASS = ["#7cc655", "#9adb70", "#6ab648"]
KINDS = {}


def kind(tone):
    def add(f):
        KINDS[f.__name__[2:]] = (tone, f)
        return f
    return add


def turf(c, bl, n=190, h=(.26, .55), hills=None):
    earth(grain(c, 5, .5, .14)); mounds(hills or [grain(shade(c, 1.1), 5, .5, .14), grain(shade(c, .92), 5, .5, .14)], 10); blades(bl, n, h)


@kind("#8fd16a")
def g_grass():
    turf("#8fd16a", GRASS); flowers([WHT, "#ffe066", "#ff9ecf"], 9)


@kind("#9bd46e")
def g_town():
    turf("#9bd46e", ["#86c85c", "#a8e080", "#74b84e"], 150, (.2, .4))


@kind("#b5d86a")
def g_farm():
    turf("#b5d86a", ["#a2cb52", "#c6e682", "#90ba44"], 140, (.24, .5))
    strew(36, lambda x, y, q, k: cyl((x, y, .06), .035, q.uniform(.4, .8), ["#ecd27a", "#d8b85c"][k % 2], (90, 0, q.uniform(0, 180)), b=0, v=8), 8, .6)


@kind("#7cc85e")
def g_pitch():
    earth(grain("#74c257", 9, .5, .1))
    for i in range(-1, 5):                     # mown: up, down, up, down
        if i % 2:
            slab(grain("#8bd46c", 9, .5, .1), i * W / 4, (i + 1) * W / 4, -8, D + 8, .03)
    blades(["#69b64c", "#8fd870"], 240, (.12, .24), w=.04)


@kind("#f2d8a0")
def g_sand():
    m = grain("#f2d8a0", 9, .35, .06); earth(m); mounds([m], 7, 1.2, 2.6, .14); ripples(m, 5)
    pebbles(["#fff3dc", "#e7bd86", "#f7c9b4"], 18, .06, .15)


@kind("#57a94b")
def g_jungle():
    turf("#57a94b", ["#3f8f38", "#6cc25a", "#2f7a30"], 130, (.3, .7))
    def fern(x, y, q, k):
        c = ["#3c9440", "#67bd55"][k % 2]
        for a in range(5):
            r = math.radians(a * 72 + q.uniform(0, 60)); sph((x + .42 * math.cos(r), y + .42 * math.sin(r), .16), (.46, .15, .05), c, (0, -16, math.degrees(r)), seg=16)
    strew(11, fern, 12, 1.0, 1.8); flowers(["#ff7ab0", "#ffd24d"], 5, .15)


@kind("#f2f6fc")
def g_snow():
    m = grain("#f4f8ff", 4, .4, .03, .7); earth(m); mounds([m], 12, .9, 2.4, .26)
    strew(24, lambda x, y, q, k: sph((x, y, .12), .035, mat("#ffffff", .1, .5, 1.6), seg=8), 5, .2)


@kind("#8e959f")
def g_tarmac():
    earth(grain("#8e959f", 22, .5, .16)); pebbles(["#a4abb5", "#767d88", "#bcc2ca"], 60, .03, .07, 4, .3)
    q = random.Random(4)
    for x, y in ((2.2, 4.0), (8.4, 11.6)):
        P = [(x + i * .5, y + q.uniform(-.24, .24) + i * .16, .0) for i in range(6)]; lay(lambda a, b: tube([(p[0] - x + a, p[1] - y + b, p[2]) for p in P], .03, "#6b727d", taper=[.3, 1, 1, .8, .6, .2]), x, y, 3)


def check(a, b, n, gloss=.35, gap=.05, z=.16):
    course(W / n, D / n, lambda i, j: mat(a if (i + j) % 2 else b, gloss, .4), z, gap, .05, 0)


@kind("#eceff4")
def g_tiles():
    earth("#c9ced8"); check("#e0e5ee", "#f6f8fb", 6, .16)


@kind("#fff0f7")
def g_party():
    earth("#f3c3da"); check("#ffd9e9", "#fff4fa", 6, .3); C = ["#ff5e7e", "#ffd24d", "#5ec8ff", "#7be08a", "#c77dff", "#ffa64d"]
    strew(26, lambda x, y, q, k: box((x, y, .12), (.34, .16, .03), C[k % 6], .01, (q.uniform(-16, 16), 0, q.uniform(0, 180))) if k % 3 else cyl((x, y, .12), .13, .03, C[k % 6], b=.01, v=20), 9, .4, .9)


@kind("#6a5878")
def g_cave():
    m = grain("#6a5878", 3, .9, .2, .8); earth(m); mounds([m, grain("#7a6689", 3, .9, .2, .8), grain("#5a4a68", 3, .9, .2, .8)], 16, .7, 1.7, .34); pebbles(["#8a779b", "#54445f"], 18)
    strew(8, lambda x, y, q, k: [cyl((x + d * .12, y, .2), .08, .5 - abs(d) * .12, mat(["#9fe3ff", "#d9a6ff"][k % 2], .1, 1, .5), (0, d * 20, 0), r2=.02, v=6, b=0) for d in (-1, 0, 1)], 3, .5, 2)


@kind("#c3bcb0")
def g_stone():
    earth("#8f897e"); C = [grain(c, 5, .5, .1, .85) for c in ("#c9c2b6", "#bdb6a9", "#d2ccc0")]
    course(4, D / 6, lambda i, j: C[(i * 2 + j) % 3], .2, .12, .09)
    strew(16, lambda x, y, q, k: sph((x, y, .06), (q.uniform(.1, .3), .1, .05), ["#86a65a", "#9dbb6c"][k % 2], seg=12), 6, .4)


@kind("#a7afba")
def g_metal():
    earth("#6f7783"); course(6, D / 2, lambda i, j: mat(["#aab2bd", "#a2aab6"][(i + j) % 2], .3, .5, 0, .45), .16, .1, .06, 0)
    for i in range(12):
        for j in range(12):
            with at(i + .5, (j + .5) * D / 12, .08, rz=45 if (i + j) % 2 else -45):
                sph((0, 0, 0), (.36, .09, .07), mat("#bcc4cf", .3, .5, 0, .45), seg=16)
    for i in range(2):
        for j in range(2):
            for a, b in ((.4, .4), (5.6, .4), (.4, 7.9), (5.6, 7.9)):
                cyl((i * 6 + a, j * D / 2 + b, .1), .15, .1, mat("#d3dae3", .3, .6, 0, .4), b=.04, v=20)


@kind("#ecca8d")
def g_ring():
    m = grain("#ecca8d", 12, .6, .12); earth(m); mounds([m], 6, 1, 2.2, .12)
    strew(70, lambda x, y, q, k: box((x, y, .04), (q.uniform(.14, .34), .08, .03), ["#f8e0b0", "#d7ab68", "#e6bd7c"][k % 3], .008, (0, 0, q.uniform(0, 180))), 7, .4)


@kind("#f6f8fe")
def g_cloud():
    earth("#eef3ff"); m = mat("#fbfcff", .9, 0)
    strew(46, lambda x, y, q, k: sph((x, y, -.35), (q.uniform(1.1, 2.1), q.uniform(1.0, 1.8), q.uniform(.7, 1.0)), m), 11, 2.2, 1.2)


@kind("#ffdcef")
def g_candy():
    m = mat("#ffdcef", .3, .5); earth(m); mounds([m], 9, 1.1, 2.4, .2); C = ["#ff6f91", "#ffd24d", "#6fd0ff", "#8be08f", "#b98bff", "#ffffff"]
    def sprinkle(x, y, q, k):
        a = q.uniform(0, math.pi); d = .16; tube([(x - d * math.cos(a), y - d * math.sin(a), .16), (x + d * math.cos(a), y + d * math.sin(a), .16)], .06, mat(C[k % 6], .2, .8))
    strew(54, sprinkle, 13, .4, .8)


@kind("#c3b2f0")
def g_stage():
    earth("#8d78c4"); boards(["#c8b8f4", "#bdabec", "#d0c2f8"], 6)


@kind("#e8bd7e")
def g_wood():
    earth("#9a6a38"); boards(["#eac083", "#e0b070", "#f0ca92"], 6)


# ---- phase 5
@kind("#f2f9ff")
def g_bath():
    earth("#a9d3ee"); course(2, D / 6, lambda i, j: mat("#f6fbff", .12, .9), .18, .1, .09, 0)


@kind("#fbe7cd")
def g_kitchen():
    earth("#dcb48c"); check("#f7d5b4", "#fff5e2", 4, .2, .07)


@kind("#c9654b")
def g_brick():
    earth("#e0b9a2"); C = [grain(c, 9, .6, .14, .9) for c in ("#cc6a50", "#bd5940", "#d77a5f", "#c3624a")]; course(2, D / 12, lambda i, j: C[(i * 3 + j * 5) % 4], .2, .13, .06)


@kind("#93d06c")
def g_lawn():
    earth(grain("#86c65f", 9, .5, .1))
    for k in (-1, 0):
        slab(grain("#a0da78", 9, .5, .1), -6, W + 6, D * (k + .5), D * (k + 1), .03)
    blades(["#7cbc56", "#a6e07e"], 230, (.14, .28), w=.04); flowers([WHT, "#fff3b0"], 9, .16)


@kind("#7fb9d6")
def g_rubber():
    earth("#4c5a6e"); C = [grain(c, 26, .7, .16, .95) for c in ("#7cb6d8", "#8cc6da", "#72aacf", "#86bee6")]
    course(W / 3, D / 3, lambda i, j: C[(i + j * 3) % 4 if (i, j) != (2, 2) else 1], .18, .1, .08, 0)
    strew(120, lambda x, y, q, k: sph((x, y, .09), (.07, .05, .02), ["#ffffff", "#3f4c60"][k % 2], seg=8), 5, .2)


@kind("#d9cf9c")
def g_seabed():
    m = grain("#dcd2a0", 7, .4, .08); earth(m); mounds([m], 8, 1.2, 2.6, .18); ripples(m, 5, 9, .13, .36); pebbles(["#f4ead0", "#c3b684", "#f0c3b0", "#a9cfc8"], 22, .08, .22)
    def star5(x, y, q, k):
        star((x, y, .08), .34, "#ff9e7a", .12, (0, 0, q.uniform(0, 72)))
    strew(2, star5, 3, .5, 6)


@kind("#eaf5fd")
def g_pool():
    earth("#8cc3e8"); course(1.5, D / 8, lambda i, j: mat("#eef8ff" if (i * 3 + j * 5) % 7 else "#cfe9fb", .1, .9), .18, .1, .08, 0)


@kind("#a99e90")
def g_dock():
    earth("#5d5348"); boards(["#aea395", "#a09586", "#b8ad9f"], 7, .18, .12, "#6d6459", 1.3, 4)


@kind("#b8343c")
def g_carpet():
    earth(grain("#b8343c", 28, .6, .08)); G = grain("#d9a53a", 28, .5, .06)
    for i in range(4):
        for j in range(4):
            x, y = i * 3 + 1.5, (j + .5) * D / 4
            for a, b in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
                tube([(x + a * 1.5, y, 0), (x, y + b * D / 8, 0)], .055, G)
            star((x, y, .0), .34, G, .06, (0, 0, 0)); 


@kind("#f2c27c")
def g_desert():
    m = grain("#f2c27c", 8, .35, .07); earth(m); mounds([m], 6, 1.6, 3.0, .22); ripples(m, 8, 3, .13, .34); pebbles(["#d99a58", "#ffdca4"], 12, .07, .2)


@kind("#d8ae74")
def g_dig():
    earth("#9d6f42"); C = [grain(c, 5, .8, .14) for c in ("#ddb47c", "#d2a56a", "#e4bd88", "#cb9c60")]
    for j in range(-1, 5):
        slab(C[j % 4], -6, W + 6, j * D / 4 + .06, (j + 1) * D / 4 - .06, .1)
    pebbles(["#f0d6ac", "#b5884f", "#fff1d8"], 34, .08, .28)


@kind("#6b5442")
def g_mine():
    m = grain("#6b5442", 3, 1, .22, .85); earth(m); mounds([m, grain("#7d6450", 3, 1, .22, .85), grain("#584433", 3, 1, .22, .85)], 16, .6, 1.5, .34); pebbles(["#86705c", "#4c3b2d"], 24)
    strew(18, lambda x, y, q, k: sph((x, y, .16), (q.uniform(.07, .15), .08, .07), mat("#ffcf45", .2, .8, .25, .6), seg=12), 9, .3, 1.4)


@kind("#5c9447")
def g_forest():
    turf("#5c9447", ["#4a8038", "#74ad58", "#3d7030"], 120, (.24, .5)); leaves(["#e39a3c", "#c9602c", "#d9b84a", "#8a5a30"], 20)


@kind("#c2bc9c")
def g_temple():
    earth("#77905a"); C = [grain(c, 4, .7, .12, .9) for c in ("#c6c0a2", "#b9b292", "#cfc9ae")]; course(W / 3, D / 4, lambda i, j: C[(i + j * 2) % 3], .24, .2, .12)
    strew(30, lambda x, y, q, k: sph((x, y, .1), (q.uniform(.14, .4), q.uniform(.1, .26), .06), ["#7fa650", "#98bb66"][k % 2], seg=12), 6, .5)


@kind("#2c1d63")
def g_pinball():
    earth(mat("#2c1d63", .15, .8))
    for i in range(6):
        box((i * 2 + 1, D / 2, .0), (.05, D + 12, .02), mat("#5a43b0", .3, .3, .3), 0); box((W / 2, (i + .5) * D / 6, 0), (W + 12, .06, .02), mat("#5a43b0", .3, .3, .3), 0)
    C = ["#ff5ea8", "#5ee6ff", "#ffe14d", "#7dff9a"]
    strew(12, lambda x, y, q, k: (cyl((x, y, .02), .3, .08, "#1a1040", b=.03, v=28), sph((x, y, .06), (.2, .2, .12), mat(C[k % 4], .1, .8, 1.1), seg=20)), 8, .5, 2.2)


@kind("#c3c6cf")
def g_moon():
    m = grain("#c3c6cf", 8, .5, .08); earth(m); mounds([m], 8, 1, 2.2, .18)
    def crater(x, y, q, k):
        r = q.uniform(.3, .95); tor((x, y, .0), r, r * .2, m); cyl((x, y, .0), r * .86, .05, grain("#a9adb8", 8, .5, .08), b=.02, v=36)
    strew(11, crater, 5, 1.3, 2.2); pebbles(["#d9dce4", "#9da1ad"], 20, .05, .16)


@kind("#56a35c")
def g_felt():
    earth(grain("#56a35c", 40, .9, .12)); mounds([grain("#5cab62", 40, .9, .12)], 6, 1.4, 2.6, .1)


@kind("#f3f6fd")
def g_grid():
    earth(grain("#fbfcff", 24, .15, .02))
    for i in range(12):
        c = "#8fb4e8" if i % 4 == 0 else "#c9dcf6"; w = .07 if i % 4 == 0 else .045
        box((i + .5, D / 2, 0), (w, D + 12, .02), c, 0); box((W / 2, (i + .5) * D / 12, 0), (W + 12, w * 1.3, .02), c, 0)  # (none on the seam)


@kind("#e9bb7c")
def g_biscuit():
    m = grain("#e9bb7c", 6, .6, .14); earth(m); mounds([m], 7, 1, 2.2, .14)
    strew(13, lambda x, y, q, k: sph((x, y, .06), (q.uniform(.26, .5), q.uniform(.24, .4), .22), mat("#5b3220", .25, .6), (0, 0, q.uniform(0, 90))), 4, .6, 1.9)
    for i in range(6):
        for j in range(6):
            cyl((i * 2 + 1, (j + .5) * D / 6, 0), .12, .03, "#b9824a", b=0, v=20)


# ---- Hero Night
@kind("#6a7086")
def g_roof():
    earth("#4c5266"); course(6, D / 2, lambda i, j: grain(["#6d7389", "#666c82"][(i + j) % 2], 18, .8, .14), .16, .1, .06)
    pebbles(["#8b92aa", "#565c72", "#a4abc2"], 90, .04, .11, 5, .3)


@kind("#8f88c4")
def g_silk():
    earth(mat("#8a83c0", .4, .4)); K = mat("#dcd8ff", .15, 1, .15)
    for i in range(-16, 22):
        for t in (-1, 1):
            tube([(i * 2, -4 * D / W, .06), (i * 2 + t * 20, -4 * D / W + 20 * D / W, .06)], .045, K)
    strew(34, lambda x, y, q, k: sph((x, y, .1), .09, mat("#ffffff", .02, 1, .3), seg=14), 7, .2)


@kind("#dfeae6")
def g_lab():
    earth("#a9bdb7"); course(3, D / 4, lambda i, j: mat("#e4eeea" if (i + j) % 2 else "#d8e5e0", .14, .8), .18, .08, .06, 0)
    for i in range(4):
        for j in range(4):
            for a, b in ((.3, .3), (2.7, .3), (.3, D / 4 - .3), (2.7, D / 4 - .3)):
                cyl((i * 3 + a, j * D / 4 + b, .1), .09, .05, mat("#8fa7a0", .3, .5), b=.02, v=16)


@kind("#5e7d3c")
def g_autumn():
    turf("#5e7d3c", ["#4c6b30", "#75954c", "#415c28"], 130, (.24, .5)); leaves(["#e8892c", "#d1492c", "#f0b63c", "#a5592a"], 34)


@kind("#8f6236")
def g_patch():
    m = grain("#8f6236", 6, 1, .2); earth(m)
    for j in range(-1, 6):
        with at(0, 0, 0):
            sph((W / 2, j * D / 5 + D / 10, -.1), (W * 2, D / 13, .34), m)
    strew(44, lambda x, y, q, k: cyl((x, y, .16), .04, q.uniform(.4, .9), ["#f0d684", "#d9b75e"][k % 2], (90, 0, q.uniform(0, 180)), b=0, v=8), 8, .6)


@kind("#6d4f40")
def g_oldwood():
    earth("#2c1d17"); boards(["#745444", "#66493b", "#7d5c4b"], 5, .18, .13, "#b8a48c", 1.6, 9)


# ---- Lantern Land
@kind("#bcb5a8")
def g_street():
    earth("#857e73"); C = [grain(c, 5, .5, .1, .85) for c in ("#c3bcaf", "#b6afa2", "#cac4b8")]; course(4, D / 3, lambda i, j: C[(i + j * 2) % 3], .2, .12, .1)
    strew(30, lambda x, y, q, k: box((x, y, .12), (.3, .18, .02), ["#e5383b", "#ff5a4f", "#ffcf45"][k % 5 // 2], .005, (q.uniform(-14, 14), 0, q.uniform(0, 180))), 9, .4, .8)


@kind("#b9c98a")
def g_bamboo():
    m = grain("#b9c98a", 5, .6, .14); earth(m); mounds([m], 7, 1, 2.2, .14)
    strew(52, lambda x, y, q, k: sph((x, y, .06), (q.uniform(.34, .6), .085, .03), ["#d9c77a", "#9fb866", "#c7a95c", "#86a550"][k % 4], (0, 0, q.uniform(0, 180)), seg=14), 5, .7)


@kind("#a7acb2")
def g_greybrick():
    earth("#cfd3d6"); C = [grain(c, 9, .6, .12, .9) for c in ("#a9aeb5", "#9ca1a9", "#b3b8be", "#a2a7ae")]; course(2, D / 12, lambda i, j: C[(i * 3 + j * 5) % 4], .2, .11, .05)


@kind("#f6ecd4")
def g_ricepaper():
    earth(grain("#f8efd9", 14, .25, .04)); R = "#eca79a"
    for i in range(2):
        box((i * 6 + .02, D / 2, 0), (.07, D + 12, .02), R, 0); box((W / 2, i * D / 2, 0), (W + 12, .09, .02), R, 0)
        for k in range(24):
            box((i * 6 + 3, (k + .25) * D / 24, 0), (.05, D / 48, .02), R, 0); box(((k + .25) * W / 24, i * D / 2 + D / 4, 0), (W / 48, .07, .02), R, 0)


@kind("#b8b0a2")
def g_wallbrick():
    earth("#8a8376"); C = [grain(c, 5, .7, .13, .9) for c in ("#bcb4a6", "#afa799", "#c5beb1")]; course(3, D / 8, lambda i, j: C[(i * 2 + j) % 3], .22, .12, .1)


@kind("#cb9a63")
def g_dirt():
    m = grain("#cb9a63", 5, .8, .16); earth(m); mounds([m, grain("#d6a872", 5, .8, .16)], 11, .8, 2, .2); pebbles(["#b9a78e", "#a08c70", "#d6c6ac", "#8f7a60"], 44, .07, .26, 4, .4)


@kind("#141845")
def g_space():                                 # a sheet of night: Outer Space's own floor
    earth(mat("#141845", .9, 0)); E = lambda c, e: mat(c, .5, 0, e)
    strew(110, lambda x, y, q, k: sph((x, y, .05), q.choice((.025, .035, .05)), E("#ffffff", q.choice((.6, 1.2, 2.2))), seg=8), 21, .1)
    strew(9, lambda x, y, q, k: star((x, y, .05), .17, E(["#ffe58a", "#bfe0ff", "#ffc2ea"][k % 3], 1.3), .05, (0, 0, 0)), 4, .3, 2.6)


# ============================ what things ON the ground are made of ============================
# Grey squares, 24 world units across: scripts/hole-render.js `stuff` gives each the colour
# of the path, the rug, the pond or the hedge it is for. Same order as STUFF there.
def s_earth():
    m = grain("#c4c4c4", 6, .7, .1); earth(m); mounds([m], 7, .5, 1.3, .1); pebbles(["#dedede", "#a4a4a4", "#c8c8c8"], 26, .05, .15, 4, .4)


def s_cloth():
    earth("#8c8c8c"); a, b = mat("#c8c8c8", .9, 0), mat("#bcbcbc", .9, 0)
    for i in range(-1, 25):
        for j in range(-1, 25):
            v = (i + j) % 2; sph(((i + .5) * W / 24, (j + .5) * D / 24, .0), (.1 if v else .17, .24 if v else .13, .05), a if v else b, seg=10)


def s_tar():
    earth(grain("#c0c0c0", 24, .6, .14, .95, .04)); pebbles(["#dadada", "#a0a0a0"], 60, .02, .05, 4, .3)


def s_leaf():
    earth("#848484"); C = [mat(c, .7, 0) for c in ("#b2b2b2", "#a6a6a6", "#bcbcbc", "#9c9c9c")]
    strew(800, lambda x, y, q, k: sph((x, y, q.uniform(.02, .3)), (.26, .13, .045), C[k % 4], (q.uniform(-38, 38), q.uniform(-38, 38), q.uniform(0, 360)), seg=12), 6, .4)


def s_wood():
    earth("#6a6a6a"); boards(["#c6c6c6", "#b8b8b8", "#d2d2d2"], 4, .16, .06, None, 1.0, 5)


def s_rock():
    m = grain("#bdbdbd", 3, 1, .14, .85); earth(m); mounds([m], 9, .35, .9, .2); pebbles(["#d2d2d2", "#a8a8a8"], 12, .08, .2)


def s_ice():
    earth(grain("#cfcfcf", 2, .12, .05, .2)); q = random.Random(6)
    for x, y in ((1.2, 1.6), (4.2, 3.4), (2.4, 5.9), (5.0, 7.2)):
        P = [(i * .3, q.uniform(-.14, .14) + i * .12) for i in range(6)]; a = q.uniform(0, 6)
        lay(lambda u, v: tube([(u + p[0] * math.cos(a) - p[1] * math.sin(a), v + p[0] * math.sin(a) + p[1] * math.cos(a), .0) for p in P], .022, "#f2f2f2", taper=[.2, 1, .8, 1, .6, .2]), x, y, 2)


STUFF = [s_earth, s_cloth, None, s_tar, s_leaf, s_wood, s_rock, s_ice]      # (water is not a model: `water` below)


def thing(i):
    global W, D
    W, D = 6.0, 6.0 / .72
    T.ortho(W, EL, (W / 2, D / 2, 0), floor=False); (STUFF[i] or (lambda: earth("#808080")))()


def water(n):
    """The net of light on moving water: the edges between bubbles, bent, that joins itself."""
    import numpy as np
    from PIL import Image
    y, x = np.mgrid[0:n, 0:n] / n; q = np.random.RandomState(4); P = q.rand(26, 2)
    x = x + .018 * np.sin(math.tau * (2 * y + .2)) + .010 * np.sin(math.tau * (5 * y + 3 * x)); y = y + .018 * np.sin(math.tau * (2 * x + .6)) + .010 * np.sin(math.tau * (4 * x - 3 * y))
    d = [np.hypot((x - a + .5) % 1 - .5, ((y - b + .5) % 1 - .5) / .72) for a, b in P]; d = np.sort(np.stack(d), 0)
    e = d[1] - d[0]; v = .80 + .20 * np.exp(-(e / .012) ** 2) + .10 * np.exp(-(e / .05) ** 2) + .05 * np.sin(math.tau * (x + 2 * y)) * np.sin(math.tau * (2 * x - y))
    return Image.fromarray(np.clip(v * 255, 0, 255).astype("uint8"), "L")


def grey(p):
    """Every square to grey, the same lightness: the colour is the game's."""
    from PIL import Image, ImageStat
    im = Image.open(p).convert("L"); n = im.size[0] // 4
    for i in range(8):
        b = (i % 4 * n, i // 4 * n, i % 4 * n + n, i // 4 * n + n); c = im.crop(b) if STUFF[i] else water(n)
        k = 212 / ImageStat.Stat(c).mean[0]; im.paste(c.point(lambda v: min(255, round(v * k))), b)
    im.convert("RGB").save(p, **({} if p.endswith("png") else dict(format="WEBP", quality=82, method=6)))


def shot(f):
    def draw(i):
        T.ortho(W, EL, (W / 2, D / 2, 0), floor=False)
        for n in bpy.context.scene.world.node_tree.nodes:      # less light: toned() brings it up, and white keeps its shape
            if n.type == "BACKGROUND":
                n.inputs[1].default_value *= .62
        for o in bpy.data.objects:
            if o.type == "LIGHT":
                o.data.energy *= .62
        f()
    return draw


for _k, (_t, _f) in KINDS.items():
    T.TOYS["gg-" + _k] = dict(w=768, h=768, n=1, cols=1, fn=shot(_f), solid=True)
T.TOYS["gg-stuff"] = dict(w=384, h=384, n=8, cols=4, fn=thing, solid=True)


def toned(p):
    """The square's own colour, set to the floor's."""
    from PIL import Image, ImageStat
    im = Image.open(p).convert("RGB"); t = KINDS[os.path.basename(p)[3:].split(".")[0]][0]
    got = ImageStat.Stat(im).mean; want = [int(t[i:i + 2], 16) for i in (1, 3, 5)]
    ch = [c.point(lambda v, k=w / max(1, g): min(255, round(v * k))) for c, g, w in zip(im.split(), got, want)]
    Image.merge("RGB", ch).save(p, **({} if p.endswith("png") else dict(format="WEBP", quality=90, method=6)))


if __name__ == "__main__":
    if "--frames" in sys.argv:
        T.main()
    else:
        os.environ.setdefault("SAMPLES", "16")          # flat, evenly lit: as clean as 36 here, in half the time
        _a = sys.argv[1:]; _out = _a[_a.index("--out") + 1]; _want = [x for x in _a if x.startswith("gg-")] or list(T.TOYS)
        sys.argv = sys.argv[:1] + _want + [x for x in _a if not x.startswith("gg-")]
        T.main()
        for _n in _want:
            (grey if _n == "gg-stuff" else toned)("%s/%s.%s" % (_out, _n, "png" if "--draft" in _a else "webp"))
