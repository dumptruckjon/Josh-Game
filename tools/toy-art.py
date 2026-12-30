#!/usr/bin/env python3
"""🧸 The toys in Josh's games (PLAN_TOYS.md): each one modelled in code with
Puzzle World's own building blocks (tools/jig-art.py), path traced with
Blender, and shipped as ONE see-through sheet of frames, so a truck really
tips and an egg really cracks. A scene is the place a game stands in.

    pip install bpy==4.2.0 pillow        (needs Python 3.11)
    python3 tools/toy-art.py truck rocks --out assets/toys        # the real thing
    python3 tools/toy-art.py truck --draft --out /tmp/x           # small and quick
    python3 tools/toy-art.py truck --draft --only 3,8 --out /tmp/x
    python3 tools/toy-art.py egg --redo 6 --out assets/toys       # one frame again, the rest as they were

Every model is ours. Nothing is taken from a show, a film or a model library.
"""
import importlib.util, json, math, os, random, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("jig_art", os.path.join(HERE, "jig-art.py"))
J = importlib.util.module_from_spec(_s)
_s.loader.exec_module(J)
import bpy
from mathutils import Vector

for _n in ("mat sph box cyl tor tube lathe poly star heart eye smile cheeks cloud tree pine flower grass rock shroom "
           "scatter ground hill wheel sky sun lamp cam at INK planet").split():
    globals()[_n] = getattr(J, _n)

TOYS, PLACES = {}, {}


def toy(w, h, frames, cols, solid=False):
    """A sheet: `frames` pictures of w x h, `cols` to a row. fn(i) builds picture i.
    solid: it fills its frame to the edges (sand), so nothing is trimmed off it."""
    def deco(f):
        TOYS[f.__name__[2:].replace("_", "-")] = dict(w=w, h=h, n=frames, cols=cols, fn=f, solid=solid)
        return f
    return deco


def place(f):
    PLACES[f.__name__[2:]] = f
    return f


def stage(c, look, lens, floor=True):
    """The light every toy shares (from the upper left, like the rest of the
    app) and an unseen floor that only catches its shadow."""
    sky("#ffffff", "#ffffff", power=.95)
    sun((46, 0, -36), 3.4)
    cam(c, look, lens)
    if not floor:                  # it floats: no ground, so no shadow on one
        return
    me = bpy.data.meshes.new("floor")
    me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new("floor", me)
    bpy.context.collection.objects.link(o)
    o.is_shadow_catcher = True


def mesh(vs, fs, c, smooth=True):
    me = bpy.data.meshes.new("m")
    me.from_pydata(vs, [], fs)
    o = bpy.data.objects.new("m", me)
    bpy.context.collection.objects.link(o)
    return J._fin(o, c, (0, 0, 0), smooth)


def stone(p, r, c, seed, squash=.86, rot=0):
    """A chiselled rock: a ball cut by flat planes, so it has faces and edges."""
    q = random.Random(seed)
    ns = []
    for _ in range(15):
        v = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized()
        ns.append((v, q.uniform(.74, .97)))
    vs, fs = J._sphere(168)                              # fine enough that an edge is a line, not a staircase
    out = []
    for x, y, z in vs:
        d = Vector((x, y, z))
        k = 1.0
        for n, h in ns:
            t = d.dot(n)
            if t > .01:
                k = min(k, h / t)
        out.append((x * k, y * k, z * k * squash))
    o = mesh(out, fs, mat(c, .75, .05))
    o.location = p
    o.scale = (r, r, r)
    o.rotation_euler = (0, 0, math.radians(rot))
    return o


# ============================ DUMP TRUCK ============================
# Frames 0-5: that many rocks in the bed. Then, for a load of 3, 4 and 5, three
# of tipping: sliding, falling, all out in a heap (6-8, 9-11, 12-14).
# One family of greys: he may tap the rocks in any order, so a rock must never
# look like it changed into a different one on its way into the bed.
STONES = [("#a3a8b6", 3), ("#b9b3aa", 8), ("#8b94a8", 5), ("#c1bdb6", 11), ("#a0968f", 21)]
# Every rock can be SEEN in every frame (he counts them), so they ride high.
BEDSPOT = [(-2.56, .1, 1.34), (-1.5, .1, 1.36), (-.44, .1, 1.34), (-2.03, .1, 2.2), (-.97, .1, 2.2)]
SLIDE = [(-1.5, .1, 1.46), (-.42, .1, 1.42), (-.96, .1, 2.3), (-2.56, .1, 1.46), (-2.02, .1, 2.3)]
FALL = [(-4.0, -1.1, .46), (-3.55, -.75, 1.42), (-2.85, -.35, 2.02), (-3.0, -1.35, .46), (-4.75, -.7, .46)]
HEAP = [(-3.25, -1.2, .46), (-4.3, -1.2, .46), (-3.78, -1.0, 1.33), (-5.15, -.6, .46), (-4.75, -.75, 1.33)]


def lorry(ry, gate):
    """The truck. ry tips the bed, gate swings its back door. Returns the bed's group."""
    Y, O, K = "#ffc21f", "#ff8a1f", "#3a3a48"
    box((0, 0, 1.12), (5.4, 1.5, .34), K, .08)
    for x in (-1.75, 1.0, 2.15):
        for s in (-1, 1):
            wheel((x, s * .95, .74), .74, .55, hub=Y)
    box((-1.95, 0, 1.95), (1.75, 2.0, 1.5), Y, .22)
    box((-1.62, 0, 3.05), (1.35, 1.9, 1.15), Y, .22)
    gl = mat("#9fdcff", .08, 1)
    box((-2.3, 0, 3.08), (.12, 1.6, .8), gl, .1, (0, -6, 0))
    for s in (-1, 1):
        box((-1.56, s * .96, 3.08), (.8, .1, .66), gl, .1)
        box((-1.35, s * 1.02, 1.95), (.85, .06, 1.1), O, .05)
        box((-1.62, s * 1.07, 2.1), (.26, .06, .08), "#ffffff", .02)
        sph((-2.42, s * .4, 3.1), (.1, .3, .35), "#ffffff")
        sph((-2.51, s * .38 + .05, 3.08), (.06, .17, .22), INK)
        sph((-2.56, s * .38 + .12, 3.17), .055, mat("#ffffff", emit=1.5))
        cyl((-2.85, s * .72, 1.86), .24, .16, mat("#fff6c9", .2, 1, .7), (0, 90, 0))
        tor((-2.88, s * .72, 1.86), .25, .05, "#ffffff", (0, 90, 0))
    box((-2.95, 0, 1.18), (.34, 2.2, .34), "#d9dde6", .1)
    # his smile, across the front
    tube([(-2.86, -.42, 1.86), (-2.9, -.26, 1.64), (-2.9, .26, 1.64), (-2.86, .42, 1.86)], .055, INK)
    box((-1.62, 0, 3.68), (1.7, 2.1, .16), O, .07)
    for s in (-1, 1):
        cyl((-1.8, s * .6, 3.86), .16, .24, mat("#ff7a1a", .2, 1, 1.2))
    cyl((-.72, -1.0, 3.1), .11, 1.9, "#c9ced9")   # on the far side, clear of the rocks
    if ry:
        a = math.radians(ry)
        L = 1.75
        x1, z1 = 2.7 - L * math.cos(a), 1.32 + L * math.sin(a)
        tube([(.5, 0, 1.3), ((.5 + x1) / 2, 0, (1.3 + z1) / 2), (x1, 0, z1)], .13, "#d9dde6")
    g = at(2.7, 0, 1.32, ry=ry)
    with g:
        box((-1.55, 0, .12), (3.5, 2.1, .22), O, .06)
        for s in (-1, 1):
            box((-1.55, s * 1.02, .72), (3.5, .16, 1.2), O, .06)
            for k in range(4):
                box((-2.95 + k * .93, s * 1.12, .72), (.16, .12, 1.15), "#e56f10", .03)
        box((-3.25, 0, .82), (.18, 2.1, 1.4), O, .06)
        with at(.12, 0, 1.3, ry=-gate):
            box((0, 0, -.55), (.14, 2.0, 1.1), O, .05)
    return g


@toy(800, 500, 15, 4)
def t_truck(i):
    stage((.6, -15.5, 4.4), (-.7, 0, 2.12), 90)
    load, n, step = (i, 0, 0) if i < 6 else (0, 3 + (i - 6) // 3, 1 + (i - 6) % 3)
    tips, gates = (0, 24, 50, 50), (0, 30, 62, 55)
    with at(.4, 0, 0, rz=158):
        a = math.radians(tips[step])
        lorry(tips[step], gates[step])

        def bed(x, y, z):            # a spot in the (tipped) bed, in the truck's own space
            return (2.7 + x * math.cos(a) + z * math.sin(a), y, 1.32 - x * math.sin(a) + z * math.cos(a))
        for k in range(load if step == 0 else n if step == 1 else 0):
            stone(bed(*(BEDSPOT if step == 0 else SLIDE)[k]), .56, *STONES[k], rot=k * 70 + 25 * step)
    if step > 1:
        for k in range(n):
            stone((FALL if step == 2 else HEAP)[k], .53, *STONES[k], rot=k * 70 + 35 * step)


@toy(220, 220, 5, 5)
def t_rocks(i):
    stage((0, -8, 3.2), (0, 0, .5), 105)
    stone((0, 0, .72), .86, *STONES[i], rot=i * 70)


def far(a, b):
    """Two pale hills on the horizon, so the ground never ends in a ruled line."""
    hill((-9, 34, -4), (17, 5, 11.6), a)
    hill((11, 38, -4), (17, 5, 12.2), b)


def sky_clouds():
    """Two clouds that cast nothing (their shadows lay on the hills like stains)."""
    had = set(bpy.data.objects)
    cloud((-4.6, 24, 13.6), 1.5, "#ffffff", seed=5)
    cloud((4.6, 26, 15.4), 1.4, "#ffffff", seed=6)
    for o in set(bpy.data.objects) - had:
        o.visible_shadow = False


@place
def p_site():
    sky("#b5e2ff", "#fff3d9", mid="#dcf2ff")
    sun((46, 0, -36), 3.3)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#efc987")
    hill((-6.4, 10, -.6), (5.6, 3.5, 3.1), "#dfae63")
    hill((6.6, 13, -.6), (7, 3.5, 3.6), "#f2cd8c")
    hill((0, 19, -.6), (8, 3, 3.4), "#e7bb72")
    far("#f0d3a0", "#f5dfb8")
    O = "#ff8a1f"
    for x, y in ((-2.9, 4.4), (3.0, 1.8)):
        cyl((x, y, .05), .42, .1, O, v=4)
        cyl((x, y, .5), .29, .9, O, r2=.05)
        cyl((x, y, .55), .215, .2, "#ffffff", r2=.165, b=.01)
    # a crane, far off to the side and out of the way of the words
    with at(4.1, 15, 0, s=.62):
        for z in range(8):
            for s in (-1, 1):
                box((s * .32, 0, .5 + z), (.12, .12, 1), "#f27a6c", .02)
            box((0, 0, .5 + z), (.09, .09, 1.18), "#f27a6c", .02, (0, 33 if z % 2 else -33, 0))
        box((0, 0, 7.6), (1.1, .9, .9), "#ffffff", .12)
        box((-3.1, 0, 8.2), (6.4, .22, .26), "#f27a6c", .05)
        box((1.5, 0, 8.2), (2.4, .5, .5), "#f27a6c", .06)
        cyl((-4.4, 0, 7.1), .03, 2.1, "#3a3a48")
        box((-4.4, 0, 5.9), (1.5, .4, .4), "#6db8ee", .06)
    # a plank fence and heaps of sand and gravel at the sides
    for i in range(5):
        box((-6.4 + i * .95, 7.4, .7), (.8, .14, 1.4), ["#ffd86b", "#ffffff"][i % 2], .05)
    q = random.Random(4)
    for i in range(16):
        stone((-3.4 + q.uniform(-.9, .7), 6.2 + q.uniform(-.5, .5), .18), q.uniform(.18, .34), q.choice(["#a9acb8", "#c3c5cf", "#b89f86"]), 40 + i)
    scatter(70, (-7, 7), (-9, 8), lambda p, k: sph(p, (k.uniform(.05, .12),) * 3, k.choice(["#d8ac66", "#f9e2b0", "#c99a55"]), seg=12), seed=12)
    sky_clouds()


# ============================ PUPPIES ============================
# Six moods: sitting, wagging one way, wagging the other, a bubble bath, a
# bone, and a wave. Three puppies, one sheet each.
def puppy(coat, mood):
    F, D, L_, ears, spots, collar = coat
    sph((0, .35, 1.0), (1.05, .95, 1.15), F)
    sph((0, -.33, 1.0), (.68, .4, .85), L_)
    for s in (-1, 1):
        sph((s * .85, .1, .45), (.5, .72, .5), F)
        sph((s * .9, -.62, .2), (.33, .46, .22), L_)
        if mood == 5 and s == 1:          # a wave
            tube([(.42, -.4, 1.35), (1.05, -.72, 1.35), (1.42, -.95, 1.9)], .23, F)
            sph((1.5, -1.02, 2.1), (.3, .24, .32), L_)
            sph((1.5, -1.24, 2.05), (.13, .05, .12), "#ffb3c1", seg=16)
            for k in (-1, 0, 1):
                sph((1.5 + k * .14, -1.22, 2.26 - abs(k) * .04), .055, "#ffb3c1", seg=12)
            continue
        tube([(s * .42, -.4, 1.35), (s * .46, -.68, .8), (s * .46, -.74, .22)], .23, F)
        sph((s * .46, -.9, .2), (.29, .38, .21), L_)
        for k in (-1, 0, 1):
            sph((s * .46 + k * .13, -1.25, .16), (.05, .05, .1), D, seg=12)
    if spots:
        for x, y, z, r in ((.72, -.42, 1.3, .17), (-.82, -.3, 1.05, .2), (-.3, -.62, 1.62, .1), (1.18, -.2, .62, .16), (-1.2, -.25, .5, .13), (.35, -.72, .75, .09)):
            sph((x, y, z), (r, r * .55, r), D, seg=20)
    tilt = {1: -8, 2: 8, 5: -7}.get(mood, 0)
    shut = mood in (1, 2, 3, 4)
    with at(0, -.1, 2.1, ry=tilt):
        with at(0, .1, -2.1):
            sph((0, -.25, 2.72), (1.12, .98, 1.0), F)
            if spots:
                sph((.5, -.95, 2.98), (.36, .28, .42), "#8c8896")
                for x, y, z, r in ((-.55, -.88, 3.38, .14), (.1, -.98, 3.5, .1), (-.95, -.62, 2.9, .12)):
                    sph((x, y, z), (r, r * .5, r), D, seg=20)
            else:
                sph((.46, -.98, 2.98), (.42, .3, .5), D if ears == "flop" else F)
            if ears == "up":
                sph((0, -1.0, 3.0), (.2, .3, .62), L_)
                for s in (-1, 1):
                    sph((s * .42, -1.02, 3.32), (.15, .16, .1), L_)
            sph((0, -1.05, 2.4), (.6 if ears == "flop" else .74, .5, .42), L_)
            sph((0, -1.52, 2.6), (.21, .15, .15) if ears == "flop" else (.26, .17, .18), INK)
            sph((-.06, -1.64, 2.66), (.06, .03, .03), "#ffffff", seg=12)
            for s, y in ((-1, -1.17), (1, -1.24)):
                if shut:
                    x, y = s * .43, y - (.1 if s > 0 else .04)
                    tube([(x - .22, y + .04, 2.88), (x - .12, y - .03, 3.05), (x + .12, y - .03, 3.05), (x + .22, y + (.1 if s > 0 else .04), 2.88)], .05, INK)
                else:
                    eye((s * .42, y + .04, 2.95), .2, white=False)
            tube([(0, -1.53, 2.48), (0, -1.55, 2.3)], .028, INK)
            if mood == 4:                 # his bone
                with at(0, -1.62, 2.16, rz=4):
                    cyl((0, 0, 0), .13, 1.05, "#fff8e8", (0, 90, 0))
                    for s in (-1, 1):
                        for t in (-1, 1):
                            sph((s * .56, 0, t * .14), .19, "#fff8e8")
            else:
                smile((0, -1.42, 2.3), .3, .035, bow=.1)
                big = 1.35 if mood in (1, 2, 5) else 1
                sph((0, -1.42, 2.08 - .04 * big), (.16 * big, .1, .2 * big), "#ff7d95")
            for s in (-1, 1):
                if ears == "flop":
                    sph((s * 1.08, -.22, 2.72 + (.12 if shut else 0)), (.3, .34, .78), D, (0, s * (-34 if mood in (1, 2) else -16), 0))
                else:
                    with at(s * .78, -.15, 3.28, ry=s * 30):      # round-tipped: pointed ones read as a cat
                        sph((0, 0, .28), (.36, .2, .56), D)
                        sph((0, -.13, .24), (.21, .12, .38), "#ffb3c1")
            cheeks(.78, -1.05, 2.5, .15)
            if mood == 3:                 # a hat of foam
                q = random.Random(5)
                for k in range(15):
                    t = k * 2.4
                    r = .72 * math.sqrt(k / 15)
                    sph((r * math.cos(t), -.35 + r * math.sin(t) * .8, 3.72 + .42 * (1 - r) + q.uniform(-.05, .08)), q.uniform(.26, .4), mat("#ffffff", .5, .3, .12))
    tor((0, -.18, 1.82), .66, .11, collar, (-12, 0, 0)).scale = (1, 1, 1.2)
    star((0, -.95, 1.6), .22, mat("#ffc72c", .2, .5, metal=.5), .1)
    wag = {1: (-1, 1.95), 2: (1, 1.95), 5: (1, 1.8)}.get(mood, (1, 1.6))
    s, z = wag
    tube([(s * .75, 1.0, .7), (s * 1.5, 1.2, .9), (s * 1.75, 1.1, z)], .17, D if ears == "up" else F, taper=[1.2, 1, .5])
    if ears == "up":
        sph((s * 1.76, 1.09, z), .14, "#ffffff")
    if mood == 3:
        q = random.Random(9)
        W = mat("#ffffff", .5, .3, .12)
        for x, y, z, r in ((-1.0, -.35, 1.3, .3), (-1.15, -.2, 1.0, .26), (.98, -.4, 1.5, .28), (1.1, -.2, 1.2, .24), (0, -.8, .95, .24), (.22, -.82, .78, .2), (-.24, -.8, 1.2, .2)):
            sph((x, y, z), r, W)
        for x, y, z, r in ((-1.75, -.9, 2.9, .24), (1.8, -.8, 2.5, .3), (1.55, -.9, 3.55, .17), (-1.5, -.9, 3.75, .3), (-1.95, -.7, 1.8, .18), (2.0, -.7, 1.55, .15)):
            sph((x, y, z), r, mat("#bfe9ff", .04, 1, .1, alpha=.42))
            sph((x - r * .35, y - r * .8, z + r * .4), r * .2, mat("#ffffff", emit=1.4), seg=14)


COATS = {
    "gold": ("#e9a55c", "#9a5c33", "#fff1dc", "flop", False, "#e5383b"),
    "spot": ("#efeae3", "#3d3c47", "#fbf8f3", "flop", True, "#2f7de0"),
    "grey": ("#93a0b6", "#5c6880", "#ffffff", "up", False, "#28a35c"),
}


def _pup(name):
    def f(i):
        stage((0, -13.5, 3.7), (0, 0, 2.03), 95)
        puppy(COATS[name], i)
    f.__name__ = "t_pup-" + name
    toy(560, 600, 6, 3)(f)


for _k in COATS:
    _pup(_k)


@place
def p_garden():
    sky("#b5e2ff", "#effbe6", mid="#dcf4ff")
    sun((46, 0, -36), 3.3)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#96d97b")
    hill((-7, 15, -3.2), (9, 6, 6.2), "#86cf6c")
    hill((8, 19, -3), (11, 6, 7.2), "#a9e28e")
    far("#a8dcae", "#bfe8c0")
    for i in range(11):
        x = -7.5 + i * 1.5
        box((x, 8.6, .75), (.34, .16, 1.5), "#ffffff", .06)
        cyl((x, 8.6, 1.55), .2, .3, "#ffffff", r2=.02, v=4)
    for z in (.5, 1.1):
        box((0, 8.7, z), (17, .1, .2), "#ffffff", .04)
    with at(3.4, 6.2, 0, rz=-24, s=.95):          # his kennel
        box((0, 0, 1.05), (2.3, 2, 2.1), "#5eaeea", .06)
        cyl((0, -1.02, .82), .56, .1, "#234a75", (90, 0, 0), b=0)
        box((0, -1.0, .41), (1.12, .1, .82), "#234a75", 0)
        for y in (-.9, .9):
            poly((0, y, 0), [(-1.12, 2.05), (1.12, 2.05), (0, 3.06)], .12, "#74bdf0", b=0)
        for s in (-1, 1):
            box((s * .72, -.1, 2.62), (1.95, 2.6, .18), "#f26a57", .07, (0, s * 42, 0))
        heart((0, -1.1, 2.35), .3, "#ffffff", .1)
    tree((-4.2, 9.8, 0), 1.7, "#62c06d", fruit="#f0584e", seed=3)
    cs = ["#ff8db6", "#ffffff", "#b48bf3", "#ffb066", "#ffe780"]
    scatter(26, (-5.6, 5.6), (-9, 7.6), lambda p, q: flower(p, q.choice(cs), q.uniform(.8, 1.2)), seed=4, keep=lambda x, y: (abs(x) > 2.6 or y > 5.5) and not (x > 1.6 and y > 4.6))
    scatter(120, (-7, 7), (-10, 8), lambda p, q: grass(p, q.uniform(.7, 1.1), q.choice(["#7ccb63", "#8bd873", "#aee796"])), seed=9)
    sky_clouds()


# ============================ THE EGG ============================
# Frame 0 whole, 1 a crack, 2 a bigger one, 3 the lid lifting on two eyes, then
# a baby in the shell. Every one of them really hatches from an egg.
BABIES = ["chick", "turtle", "snake", "dino", "croc", "lizard", "penguin", "owl"]
SHELL, SPOT = "#fff3df", "#7cc7ff"
RIM = 1.62


def egg_r(z):
    """The egg's radius at height z: 3.5 tall, fattest below the middle."""
    t = max(0.0, min(1.0, z / 3.5))
    return 1.4 * math.sqrt(max(0, 1 - ((t - .42) / (.42 if t < .42 else .58)) ** 2)) ** .94


def zig(k, n=60):
    """How far the broken edge goes up or down round the shell."""
    a = (k % 6) / 6
    return .3 * (1 - 4 * abs(a - .5)) * (.75 + .25 * math.sin(k * 1.7))


def shell(top, p=(0, 0, 0), tip=0):
    """The bottom cup of the shell, or its lid."""
    n, m = 60, 22
    vs = []
    for j in range(m):
        t = j / (m - 1)
        for k in range(n):
            e = RIM + zig(k)
            z = e * t if not top else e + (3.5 - e) * t
            z = max(.004, min(3.496, z))
            r = max(.002, egg_r(z))
            vs.append((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z))
    fs = [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(m - 1) for k in range(n)]
    with at(p[0], p[1], p[2] + RIM, ry=tip):
        with at(0, 0, -RIM):
            o = mesh(vs, fs, mat(SHELL, .35, .4))
            s = o.modifiers.new("s", "SOLIDIFY")
            s.thickness, s.offset = .1, -1
            for x, z, q in ((-.7, .62, .2), (.42, .5, .17), (1.0, 1.12, .16), (-.12, 1.12, .14), (-1.12, 1.2, .13),
                            (.55, 2.35, .19), (-.5, 2.55, .17), (.05, 2.95, .13), (-.95, 2.12, .13)):
                if (z > RIM + .3) != top:
                    continue
                r = egg_r(z)
                y = -math.sqrt(max(.01, r * r - x * x))
                sph((x, y, z), (q, .07, q), SPOT, (0, 0, math.degrees(math.atan2(x, -y))), seg=24)


def crack(k0, k1):
    n = 60
    pts = []
    for k in range(k0, k1 + 1):
        z = RIM + zig(k)
        r = egg_r(z) + .012
        pts.append((r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z))
    for a, b in zip(pts, pts[1:]):
        tube([a, tuple((u + v) / 2 for u, v in zip(a, b)), b], .032, "#8a6a4a")


def peep(z=1.9, r=.3):
    for s in (-1, 1):
        eye((s * .38, -1.02, z), r)


def baby(k):
    if k == "chick":
        Y = "#ffd84a"
        sph((0, 0, 1.5), (1.05, .95, 1.1), Y)
        sph((0, -.08, 2.72), (.92, .86, .84), Y)
        for s in (-1, 1):
            eye((s * .36, -.86, 2.86), .15, white=False)
            sph((s * 1.08, -.1, 1.95), (.2, .42, .5), "#ffc62e", (0, s * -38, 0))
        cyl((0, -1.05, 2.62), .2, .38, "#ff9330", (96, 0, 0), r2=.02, v=24)
        cheeks(.6, -.72, 2.56, .13)
        for a in (-24, 0, 24):
            sph((math.sin(math.radians(a)) * .22, 0, 3.6), (.08, .08, .24), "#ffc62e", (0, a, 0))
    elif k == "turtle":
        G = "#7ed36b"
        sph((0, .3, 1.5), (1.15, .8, 1.05), "#c98a45")
        for x, z in ((0, 2.42), (.7, 2.15), (-.7, 2.15)):
            sph((x, .2, z), (.34, .5, .2), "#a86c30")
        sph((0, -.32, 1.45), (.82, .55, .95), "#f6e7a6")
        tube([(0, -.35, 1.9), (0, -.5, 2.6)], .34, G)
        sph((0, -.55, 2.9), (.8, .72, .66), G)
        for s in (-1, 1):
            eye((s * .36, -1.08, 3.12), .24)
            sph((s * 1.05, -.62, 1.75), (.24, .3, .46), G, (0, s * -40, 0))
            sph((s * .12, -1.25, 2.86), .035, INK, seg=12)
        smile((0, -1.2, 2.74), .32, .04, bow=.18)
        cheeks(.56, -1.0, 2.72, .13)
    elif k == "snake":
        G, D = "#a786f2", "#7a55d8"
        tube([(.75, .35, 1.3), (.2, .75, 1.55), (-.75, .35, 1.6), (-.5, -.45, 1.75), (.35, -.4, 1.95), (.4, .1, 2.3), (0, -.1, 2.75)], .38, G)
        sph((0, -.3, 3.0), (.72, .72, .56), G)
        for s in (-1, 1):
            eye((s * .34, -.8, 3.26), .24)
        for x, y, z in ((-.62, -.72, 1.95), (.05, -.8, 2.1), (.62, -.42, 2.2)):
            sph((x, y + .13, z), (.19, .1, .16), D, seg=24)
        smile((0, -.96, 2.88), .34, .04, bow=.16)
        tube([(0, -1.0, 2.78), (0, -1.2, 2.66), (.02, -1.32, 2.5)], .045, "#ff5d7a")
        cheeks(.52, -.82, 2.86, .12)
    elif k == "dino":
        with at(0, .1, .95, s=.82):
            J.dino("#58b7ec", "#fff2c0", "#ff8f5a")
    elif k == "croc":
        G, D = "#86a83c", "#5f7d24"
        sph((0, .1, 1.4), (1.0, .9, 1.15), G)
        sph((0, -.35, 1.35), (.66, .5, .95), "#e6f2b0")
        sph((0, .05, 2.6), (.82, .76, .6), G)
        sph((0, -.85, 2.5), (.56, .82, .28), G)
        sph((0, -.8, 2.27), (.5, .74, .16), "#e6f2b0")
        for s in (-1, 1):
            sph((s * .4, -.32, 3.08), .32, G)
            eye((s * .4, -.52, 3.12), .23)
            sph((s * .2, -1.58, 2.7), .06, INK, seg=14)
            for t in range(3):
                cyl((s * (.5 - t * .05), -.72 - t * .3, 2.36), .075, .2, "#ffffff", (180, 0, 0), r2=.004, b=0, v=12)
            sph((s * 1.0, -.55, 1.8), (.2, .26, .42), G, (0, s * -38, 0))
        for t in range(3):
            cyl((0, .25 + t * .28, 3.2 - t * .16), .17, .3, D, (-20 - t * 22, 0, 0), r2=.02, b=.02)
    elif k == "lizard":
        G, D = "#ff9d4d", "#f0742a"
        sph((0, .1, 1.4), (.85, .8, 1.15), G)
        sph((0, -.3, 1.35), (.58, .48, .95), "#ffeec4")
        sph((0, -.15, 2.72), (.98, .86, .62), G)
        for s in (-1, 1):
            sph((s * .66, -.35, 3.06), .36, G)
            eye((s * .7, -.58, 3.1), .27, (s * .3, 0))
            tube([(s * .7, -.3, 1.75), (s * 1.12, -.62, 1.7), (s * 1.2, -.85, 1.98)], .13, G)
            for t in (-1, 0, 1):
                sph((s * 1.2 + t * .11, -.92, 2.12), .07, D, seg=14)
        for x, y, z, r in ((0, .1, 3.32, .14), (.28, .3, 3.22, .1), (-.3, .3, 3.2, .11), (.62, -.12, 1.85, .1), (-.66, -.1, 1.6, .1)):
            sph((x, y, z), (r, r, r * .55), D, seg=18)
        smile((0, -.99, 2.64), .5, .042, bow=.3, drop=.3)
        tube([(.5, .75, 1.2), (1.35, .9, 1.7), (1.5, .6, 2.4), (1.1, .5, 2.55)], .2, G, taper=[1.3, 1, .7, .4])
        cheeks(.62, -.86, 2.5, .13)
    elif k == "penguin":
        B = "#3f4b6b"
        sph((0, 0, 1.5), (1.02, .92, 1.15), B)
        sph((0, -.3, 1.4), (.74, .66, .98), "#ffffff")
        sph((0, -.05, 2.75), (.9, .84, .82), B)
        for s in (-1, 1):
            sph((s * .3, -.42, 2.74), (.44, .48, .5), "#ffffff")
            eye((s * .32, -.9, 2.86), .14, white=False)
            sph((s * 1.04, -.15, 1.95), (.15, .38, .55), B, (0, s * -42, 0))
        cyl((0, -1.0, 2.62), .18, .34, "#ffa030", (98, 0, 0), r2=.03, v=24)
        cheeks(.56, -.8, 2.54, .13)
        sph((0, .0, 3.6), (.1, .16, .16), B)
    else:                                   # owl
        B, D = "#b98658", "#8a5c36"
        sph((0, 0, 1.5), (1.05, .92, 1.15), B)
        sph((0, -.3, 1.4), (.74, .66, .98), "#f7e3c4")
        for r_, z in ((3, 1.95), (4, 1.72)):
            for x in range(r_):
                sph(((x - (r_ - 1) / 2) * .34, -.9 + abs(x - (r_ - 1) / 2) * .08, z), (.12, .06, .09), D, seg=16)
        sph((0, -.05, 2.72), (1.0, .86, .8), B)
        for s in (-1, 1):
            sph((s * .4, -.62, 2.82), (.46, .3, .46), "#f7e3c4")
            eye((s * .39, -.86, 2.84), .3)
            cyl((s * .62, -.05, 3.45), .24, .5, D, (0, s * 22, 0), r2=.03)
            sph((s * 1.08, -.05, 1.9), (.2, .5, .55), D, (0, s * -34, 0))
        cyl((0, -1.02, 2.58), .14, .3, "#ffa030", (112, 0, 0), r2=.02, v=24)


def nest():
    q = random.Random(2)
    for i in range(230):
        t, r = q.uniform(0, 6.283), q.uniform(1.35, 2.15)
        z = q.uniform(.05, .62) * (1 - abs(r - 1.8) / .5)
        a = t + math.pi / 2 + q.uniform(-.5, .5)
        cyl((r * math.cos(t), r * math.sin(t), max(.05, z)), .042, q.uniform(.7, 1.3), q.choice(["#e8c77a", "#d8b05c", "#f4dda0", "#c79a4a"]),
            (0, 90 + q.uniform(-9, 9), math.degrees(a)), b=0, v=8)


@toy(680, 640, 12, 4)
def t_egg(i):
    stage((0, -13.5, 3.9), (.12, 0, 2.02), 98)
    nest()
    if i < 3:
        shell(False)
        shell(True)
        if i == 1:
            crack(38, 48)
        if i == 2:
            crack(31, 59)
        return
    shell(False)
    if i == 3:
        sph((0, .1, 1.75), (1.05, .95, .8), "#4a3a44")
        peep(1.93, .3)
        shell(True, (.1, 0, .62), 13)
        return
    baby(BABIES[i - 4])


@place
def p_glade():
    sky("#b5e2ff", "#f4fbe4", mid="#dcf4ff")
    sun((46, 0, -36), 3.3)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#a7d987")
    hill((-7, 16, -3.2), (9, 6, 6.4), "#8fcf86")
    hill((8, 19, -3), (11, 6, 7), "#b5e4a0")
    far("#a3d8b4", "#bce6c4")
    q = random.Random(2)
    for s in (-1, 1):                              # big leafy plants at both sides
        for k, (x, y, z) in enumerate(((4.6, 8, 1.0), (5.6, 5.5, .8), (5.0, 1.6, .6), (5.3, -3.0, .4))):
            with at(s * x, y, 0, s=1.0 + .1 * k):
                for a in range(7):
                    t = a * .9
                    tube([(0, 0, 0), (.55 * math.cos(t), .55 * math.sin(t), 1.2), (1.35 * math.cos(t), 1.35 * math.sin(t), 1.5 + .2 * (a % 2))], .2,
                         ["#5cb872", "#74c987", "#4aa865"][(a + k) % 3], taper=[.5, 1.1, .12])
    for i in range(5):
        shroom((-3.6 + q.uniform(-.7, .7), 6 + q.uniform(-.7, .7), 0), q.uniform(.5, .85))
    scatter(100, (-7, 7), (-10, 9), lambda p, k: grass(p, k.uniform(.7, 1.1), k.choice(["#7ccb63", "#8bd873", "#bdeca6"])), seed=9)
    scatter(16, (-5, 5), (-9, 8), lambda p, k: flower(p, k.choice(["#ffffff", "#ffe780", "#ffb6cf"]), k.uniform(.7, 1.0)), seed=6, keep=lambda x, y: abs(x) > 2.4 or y > 5)
    sky_clouds()


# ============================ CAR WASH ============================
# Muddy, in the soap, being scrubbed, under the water, and sparkling.
def wash_car(c, dark, state):
    K = "#3a3a48"
    gl = mat("#a9e2ff", .06, 1)
    for x in (-1.32, 1.32):
        for y in (-.92, .92):
            wheel((x, y, .62), .62, .46, hub="#eef2f8")
    box((0, 0, 1.06), (4.5, 2.06, .86), c, .34)
    box((0, 0, .72), (4.62, 1.9, .3), dark, .12)
    box((.25, 0, 1.86), (2.5, 1.8, 1.16), c, .42)
    box((-.98, 0, 1.94), (.16, 1.46, .74), gl, .12, (0, -16, 0))
    for y in (-1, 1):
        box((-.22, y * .88, 1.92), (.86, .1, .62), gl, .12)
        box((.82, y * .88, 1.92), (.86, .1, .62), gl, .12)
        cyl((-2.2, y * .66, 1.16), .25, .16, mat("#fff6c9", .2, 1, .7), (0, 90, 0))
        tor((-2.23, y * .66, 1.16), .26, .05, "#ffffff", (0, 90, 0))
        box((-.1, y * 1.05, 1.2), (.3, .06, .08), "#ffffff", .02)
        if state == 4:
            tube([(-1.12, y * .36 - .2, 1.98), (-1.17, y * .36 - .1, 2.12), (-1.17, y * .36 + .1, 2.12), (-1.12, y * .36 + .2, 1.98)], .05, INK)
        else:
            sph((-1.1, y * .36, 2.0), (.1, .27, .31), "#ffffff")
            sph((-1.19, y * .34 + .05, 1.98), (.06, .15, .19), INK)
            sph((-1.24, y * .34 + .11, 2.06), .05, mat("#ffffff", emit=1.5))
    box((-2.28, 0, .72), (.26, 1.9, .26), "#dfe4ec", .1)
    if state == 0:
        tube([(-2.27, -.3, .98), (-2.3, -.16, 1.08), (-2.3, .16, 1.08), (-2.27, .3, .98)], .045, INK)
    else:
        tube([(-2.27, -.36, 1.12), (-2.3, -.2, .96), (-2.3, .2, .96), (-2.27, .36, 1.12)], .05, INK)
    q = random.Random(4)

    def skin(n, seed, zs=(.8, 2.4)):          # spots on the side he sees, the bonnet and the roof
        k = random.Random(seed)
        for _ in range(n):
            w = k.random()
            if w < .55:
                yield (k.uniform(-2.0, 2.0), 1.04, k.uniform(.75, 1.38)), (1, .22, 1)
            elif w < .75:
                yield (k.uniform(-2.0, -1.2), k.uniform(-.8, .9), 1.5), (1, 1, .22)
            else:
                yield (k.uniform(-.8, 1.3), k.uniform(-.6, .85), 2.46), (1, 1, .22)
    if state == 0:
        for i, (p, f) in enumerate(skin(46, 7)):
            z = q.uniform(.14, .34)
            sph(p, (z * f[0] * q.uniform(.9, 1.5), z * f[1] * 1.0, z * f[2]), mat(["#7d5432", "#8d6340", "#6b4527"][i % 3], .9, 0), seg=18)
        for x in (-1.32, 1.32):
            for k in range(6):
                t = k * 1.05
                sph((x + .5 * math.cos(t), 1.2, .62 + .5 * math.sin(t)), (.17, .08, .15), mat("#7d5432", .9, 0), seg=14)
    W = mat("#ffffff", .5, .3, .12)
    if state in (1, 2):
        for i, (p, f) in enumerate(skin(74 if state == 1 else 26, 3 + state)):
            z = q.uniform(.17, .36)
            sph((p[0], p[1] + (.06 if f[1] < 1 else 0), p[2] + (.06 if f[2] < 1 else 0)), (z, z * (.6 if f[1] < 1 else 1), z * (.75 if f[2] < 1 else 1)), W, seg=20)
    if state in (1, 2, 3):
        for x, y, z, r in ((-2.5, 1.2, 2.5, .24), (-1.9, 1.2, 3.1, .3), (1.9, 1.2, 2.9, .26), (2.45, 1.2, 2.1, .18), (.7, 1.3, 3.35, .2)):
            sph((x, y, z), r, mat("#cfeeff", .04, 1, .1, alpha=.42))
            sph((x - .3 * r, y + .7 * r, z + .4 * r), r * .2, mat("#ffffff", emit=1.4), seg=14)
    if state == 2:                              # a sponge, mid-scrub
        with at(1.35, 1.35, 1.9, rz=8, ry=-14):
            box((0, 0, 0), (1.15, .5, .72), "#ffd23f", .16)
            for i in range(16):
                sph((q.uniform(-.5, .5), .25, q.uniform(-.3, .3)), (.06, .03, .06), "#e0a91c", seg=12)
            box((0, -.2, 0), (1.17, .2, .74), "#47c06b", .08)
    if state == 3:                              # rinsing: sheets of drops
        B = mat("#7fd0ff", .05, 1, .15)
        for i in range(90):
            x, y = q.uniform(-2.3, 2.3), q.uniform(.6, 1.45)
            sph((x, y, q.uniform(.3, 3.6)), (.045, .045, q.uniform(.09, .2)), B, seg=12)
        for i in range(16):
            sph((q.uniform(-2.4, 2.4), q.uniform(1.2, 1.7), .04), (q.uniform(.2, .5), .16, .03), B, seg=18)
    if state == 4:
        for x, y, z, r in ((-2.35, 1.1, 3.2, .3), (1.75, 1.2, 2.55, .36), (.2, 1.3, 1.25, .22), (2.45, 1.1, 1.5, .24), (-2.55, 1.1, 1.75, .2)):
            with at(x, y, z, rz=180):
                poly((0, 0, 0), [((r if i % 2 == 0 else r * .3) * math.sin(math.pi * i / 4), (r if i % 2 == 0 else r * .3) * math.cos(math.pi * i / 4)) for i in range(8)], .08, mat("#fffbe0", .2, .5, 1.1), b=.02)


def _car(name, c, dark):
    def f(i):
        stage((0, -15.5, 4.6), (0, 0, 1.62), 100)
        with at(0, 0, 0, rz=147):
            wash_car(c, dark, i)
    f.__name__ = "t_car_" + name
    toy(720, 500, 5, 3)(f)


for _k, _c in (("red", ("#f0483e", "#b92f2a")), ("blue", ("#3b93f0", "#2566b8"))):
    _car(_k, *_c)


@place
def p_wash():
    sky("#b5e2ff", "#eaf9ff", mid="#d6f1ff")
    sun((46, 0, -36), 3.2)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#b9d7e6")
    for i in range(-6, 7):                       # wet tiles
        for j in range(-7, 7):
            box((i * 1.5 + .75, j * 1.5, .01), (1.42, 1.42, .05), [mat("#c9e6f3", .18, .8), mat("#bcdcec", .18, .8)][(i + j) % 2], .04)
    # the wash itself: an arch with fat striped brushes at both sides
    for s in (-1, 1):
        box((s * 4.7, 9, 2.6), (1.0, 1.2, 5.2), "#f6fbff", .16)
        for z in range(5):
            box((s * 4.7, 8.36, .7 + z * 1.0), (1.02, .1, .5), "#ff8a5c", .04)
        for k in range(11):
            cyl((s * 3.45, 8.4, .5 + k * .42), .66, .4, ["#4aa8f0", "#ffffff"][k % 2], b=.16)
    box((0, 9, 5.7), (11, 1.3, 1.1), "#4aa8f0", .24)
    for i in range(9):
        sph((-4 + i, 8.3, 5.7), .2, mat("#fff3b8", .2, .5, .8))
    q = random.Random(3)
    for i in range(24):
        x, y = q.choice((-1, 1)) * q.uniform(2.4, 5), q.uniform(-7, 6)
        r = q.uniform(.12, .34)
        sph((x, y, r * .7), r, mat("#ffffff", .5, .3, .1))
    for x, y, z, r in ((-3.4, 2, 7.4, .3), (3.0, 2, 8.2, .24), (2.2, 2, 6.7, .16), (-2.3, 2, 6.4, .2)):
        sph((x, y, z), r, mat("#cfeeff", .04, 1, .1, alpha=.4))
    far("#bfe0ee", "#cfeaf5")
    sky_clouds()


# ============================ BIRTHDAY CAKE ============================
# Frames 0-5: that many candles alight. Frame 6: all five blown out.
@toy(640, 600, 7, 4)
def t_cake(i):
    stage((0, -13.5, 5.2), (0, 0, 1.78), 87)
    P, Cr = "#ff8fb4", "#fff4e2"
    cyl((0, 0, .09), 2.35, .18, "#ffffff", b=.08, v=72)
    cyl((0, 0, .8), 1.95, 1.3, "#f7c98a", b=.12, v=72)
    cyl((0, 0, .8), 1.97, .26, Cr, b=.08, v=72)
    q = random.Random(6)
    for z, R_, n, c in ((1.42, 1.98, 20, P), (2.42, 1.36, 15, "#8fd6ff")):
        cyl((0, 0, z), R_, .24, c, b=.11, v=72)
        for k in range(n):                       # icing running down the side
            t = 2 * math.pi * k / n
            L_ = q.uniform(.16, .5)
            cyl((R_ * .985 * math.cos(t), R_ * .985 * math.sin(t), z - L_ / 2), .155, L_ + .1, c, b=.14, v=20)
            sph((R_ * .985 * math.cos(t), R_ * .985 * math.sin(t), z - L_), .16, c, seg=18)
    cyl((0, 0, 1.95), 1.33, .86, "#fff0d6", b=.1, v=72)
    for k in range(16):                          # a ring of cream and berries
        t = 2 * math.pi * k / 16
        sph((1.68 * math.cos(t), 1.68 * math.sin(t), 1.6), .17, "#ffffff" if k % 2 else "#f0483e", seg=20)
    for k in range(70):                          # sprinkles
        t, r = q.uniform(0, 6.283), q.uniform(.1, 1.2)
        cyl((r * math.cos(t), r * math.sin(t), 2.56), .025, .13, q.choice(["#f0483e", "#ffd23f", "#47c06b", "#ffffff", "#a86be8"]), (90, 0, q.uniform(0, 180)), b=0, v=8)
    cs = ["#ff5d73", "#ffd23f", "#4fc96b", "#4aa8f0", "#a86be8"]
    order = [2, 1, 3, 0, 4]                      # from the middle out, so any number looks tidy
    for k in range(min(i, 5)):
        j = order[k]
        x, y = -.86 + j * .43, -.12 - .34 * (1 - abs(j - 2) / 2)
        cyl((x, y, 2.98), .085, .86, "#ffffff", b=.02, v=24)
        for h in range(4):
            tor((x, y, 2.68 + h * .2), .084, .028, cs[j], (18, 0, 0))
        cyl((x, y, 3.46), .014, .14, INK, b=0, v=8)
        if i < 6:
            sph((x, y - .01, 3.66), (.1, .1, .19), mat("#ffb52e", .3, 0, 3.2), seg=20)
            sph((x, y - .06, 3.62), (.05, .05, .1), mat("#fff6c0", .3, 0, 4), seg=16)
        else:
            for h in range(4):
                sph((x + .07 * math.sin(h * 1.7 + j), y, 3.64 + h * .17), .06 + h * .022, mat("#e9eef5", .8, 0, .2, alpha=.5), seg=16)


@place
def p_party():
    sky("#ffe9c9", "#ffe0ea", mid="#fff3e0")
    sun((46, 0, -36), 3.0)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#f6c6a8")
    for i in range(-7, 8):                       # floorboards
        box((i * 1.2, 0, .01), (1.14, 40, .05), ["#f3c3a2", "#f0bb98"][i % 2], .03)
    box((0, 12, 13), (40, .4, 26), "#ffdcb4", 0)  # a warm wall, with a rail and spots
    box((0, 11.7, .5), (40, .3, 1.0), "#ffffff", .06)
    box((0, 11.72, 3.2), (40, .2, .22), "#ffffff", .05)
    q = random.Random(8)
    for i in range(7):
        for j in range(2):
            sph((-7 + i * 2.3 + (j % 2) * 1.1, 11.75, 1.55 + j * .9), (.2, .04, .2), ["#ffc9d6", "#c9e6ff", "#ffe7a6"][(i + j) % 3], seg=24)
    cyl((0, 1.5, .06), 4.2, .1, "#b9dcff", b=.04, v=72)   # a round rug
    cyl((0, 1.5, .1), 3.7, .08, "#ffffff", b=.03, v=72)
    cyl((0, 1.5, .13), 3.35, .08, "#ffd6e2", b=.03, v=72)
    # presents and balloons, low and to the sides
    for x, y, s, c, d in ((-3.9, 7.6, 1.5, "#4aa8f0", "#ffffff"), (-2.7, 6.4, .95, "#ffd23f", "#f0483e"), (4.1, 7.2, 1.3, "#ff8fb4", "#ffffff"), (3.3, 5.4, .8, "#6fd08a", "#ffd23f")):
        box((x, y, s / 2), (s, s, s), c, .06)
        box((x, y, s / 2), (s * .2, s * 1.03, s * 1.03), d, .03)
        box((x, y, s / 2), (s * 1.03, s * .2, s * 1.03), d, .03)
        for t in (-1, 1):
            sph((x + t * s * .16, y, s * 1.12), (s * .18, s * .1, s * .12), d, (0, t * 24, 0), seg=20)
    for x, y, z, c in ((-4.7, 9.5, 5.4, "#f0605a"), (-3.7, 9.9, 4.6, "#ffc93b"), (4.7, 9.6, 5.2, "#4aa8f0"), (3.9, 9.9, 4.3, "#7fd08a")):
        sph((x, y, z), (.72, .72, .86), mat(c, .25, .6))
        tube([(x, y, z - .85), (x + .08, y, z - 2), (x, y, z - 3.4)], .02, "#ffffff")


# ============================ DINO DIG ============================
# The five he can dig up, each a shape of its own: long neck, T-Rex, mammoth,
# turtle, lizard. Side on, so a tail or a trunk shows from under the sand.
def legs(xs, y, h, r, c, claw=None):
    for x in xs:
        for t in (-1, 1):
            cyl((x, t * y, h / 2), r, h, c, r2=r * 1.12, b=.08, v=32)
            sph((x - .06, t * y, .13), (r * 1.18, r * 1.12, .2), c, seg=24)
            if claw:
                for k in (-1, 0, 1):
                    sph((x - r * 1.1, t * y + k * r * .5, .1), .07, claw, seg=12)


@toy(560, 480, 5, 3)
def t_finds(i):
    stage((0, -13.5, 3.7), (.12, 0, 1.75), 88)
    if i == 0:                                   # a long neck
        G, B, S = "#58b7ec", "#e9f7ff", "#2f86c4"
        with at(.45, 0, 0, rz=-14):
            sph((0, 0, 1.35), (1.25, .8, .85), G)
            sph((-.05, 0, 1.1), (1.05, .7, .6), B)
            legs((-.72, .7), .42, .95, .27, G, "#ffffff")
            tube([(-.8, 0, 1.55), (-1.5, 0, 2.2), (-1.65, 0, 3.0), (-1.95, 0, 3.4)], .33, G, taper=[1.5, 1.0, .85, .9])
            sph((-2.1, 0, 3.45), (.52, .4, .36), G)
            sph((-2.42, 0, 3.36), (.28, .3, .22), G)
            tube([(1.0, 0, 1.4), (1.8, 0, 1.2), (2.4, .1, .75), (2.95, .3, .8)], .4, G, taper=[1.5, 1.0, .55, .15])
            for k, (x, z) in enumerate(((-.6, 2.02), (0, 2.18), (.6, 2.05))):
                sph((x, -.25, z), (.2, .16, .08), S, seg=20)
            eye((-2.12, -.36, 3.56), .15, white=False)
            tube([(-2.62, -.2, 3.3), (-2.42, -.32, 3.22), (-2.2, -.36, 3.28)], .026, INK)
            sph((-2.24, -.36, 3.36), (.1, .05, .07), "#ff9db0", seg=16)
    elif i == 1:                                 # a T-Rex
        G, B, S = "#6cc065", "#f6efb8", "#ff9f40"
        with at(.1, 0, 0, rz=-18):
            sph((.2, 0, 1.6), (.95, .72, 1.0), G)
            sph((-.12, 0, 1.55), (.74, .62, .85), B)
            for t in (-1, 1):
                sph((.35, t * .5, 1.0), (.5, .34, .62), G)
                cyl((.4, t * .52, .4), .23, .7, G, r2=.27)
                sph((.16, t * .52, .13), (.46, .3, .17), G)
                for k in (-1, 0, 1):
                    sph((-.26, t * .52 + k * .15, .1), .075, "#ffffff", seg=12)
                tube([(-.45, t * .55, 1.85), (-.8, t * .62, 1.75), (-.86, t * .58, 1.98)], .1, G)
            tube([(.8, 0, 1.4), (1.6, 0, 1.1), (2.2, .05, .75), (2.7, .15, .9)], .42, G, taper=[1.4, 1.0, .6, .15])
            sph((-.35, 0, 2.85), (.78, .62, .62), G)
            sph((-1.0, 0, 2.72), (.72, .54, .4), G)
            sph((-.92, 0, 2.42), (.62, .48, .2), G)
            for k in range(6):
                cyl((-1.55 + k * .19, -.44 + .0 * k, 2.54), .06, .17, "#ffffff", (180, 0, 0), r2=.004, b=0, v=12)
            eye((-.5, -.55, 3.12), .2)
            sph((-1.5, -.3, 2.92), .05, INK, seg=12)
            for k, (x, z) in enumerate(((-.1, 3.42), (.35, 3.1), (.7, 2.6), (1.05, 2.1), (1.5, 1.6))):
                cyl((x, 0, z), .16, .32, S, (0, 24 + k * 10, 0), r2=.02, b=.02)
    elif i == 2:                                 # a mammoth
        F, D, L_ = "#a8683e", "#7f4a28", "#fff6e2"
        with at(.35, 0, 0, rz=-16):
            sph((.3, 0, 1.55), (1.3, .92, 1.05), F)
            legs((-.4, .95), .5, 1.0, .32, F)
            for t in (-1, 1):
                for x in (-.4, .95):
                    for k in (-1, 0, 1):
                        sph((x - .3, t * .5 + k * .18, .1), .085, L_, seg=12)
            sph((-1.0, 0, 2.2), (.78, .74, .82), F)
            q = random.Random(3)
            for k in range(16):                  # a shaggy mop and coat
                t = k * .4
                sph((-.95 + q.uniform(-.35, .4), q.uniform(-.42, .42), 2.92 + q.uniform(-.05, .14)), (.2, .18, .2), D, seg=18)
            for k in range(11):
                cyl((-.75 + k * .22, -.82 + .08 * abs(k - 5) / 2, .95 + .02 * abs(k - 5)), .17, .62, D if k % 2 else F, (6, 0, 0), r2=.06, b=.05, v=18)
            for t in (-1, 1):
                sph((-.72, t * .74, 2.25), (.34, .14, .42), D, (0, 0, t * 16))
                tube([(-1.45, t * .34, 1.85), (-1.95, t * .5, 1.35), (-2.4, t * .5, 1.45), (-2.55, t * .4, 1.95)], .13, L_, taper=[1.2, 1.1, .8, .3])
                eye((-1.5, t * .42, 2.42), .13, white=False)
            tube([(-1.6, 0, 2.1), (-1.95, 0, 1.6), (-1.95, 0, .95), (-2.25, 0, .6), (-2.5, 0, .8)], .22, F, taper=[1.5, 1.2, 1.0, .85, .75])
            tube([(1.5, 0, 1.7), (1.8, 0, 1.3), (1.75, 0, .95)], .07, D)
    elif i == 3:                                 # a turtle
        G, S, D, B = "#7ed36b", "#c98a45", "#a86c30", "#f6e7a6"
        with at(.2, 0, 0, rz=-18):
            sph((0, 0, 1.0), (1.45, 1.15, 1.0), S)
            sph((0, 0, .72), (1.55, 1.25, .3), B)
            for az, el, r in [(0, 90, .46)] + [(k * 60 - 90, 46, .4) for k in range(6)] + [(k * 45 - 90, 14, .27) for k in range(8)]:
                u, v = math.radians(az), math.radians(el)     # plates lying ON the shell
                d = Vector((math.cos(u) * math.cos(v), math.sin(u) * math.cos(v), math.sin(v)))
                o = sph((d.x * 1.44, d.y * 1.14, 1.0 + d.z * .99), (r, r, .07), D, seg=30)
                o.rotation_mode = "QUATERNION"
                o.rotation_quaternion = Vector((d.x / 1.45, d.y / 1.15, d.z)).normalized().to_track_quat("Z", "Y")
            for x in (-.95, .95):
                for t in (-1, 1):
                    sph((x, t * .85, .3), (.42, .34, .3), G)
            tube([(-1.2, 0, .85), (-1.75, 0, 1.1), (-2.0, 0, 1.55)], .3, G)
            sph((-2.12, 0, 1.78), (.6, .52, .5), G)
            for t in (-1, 1):
                eye((-2.36, t * .36, 1.96), .18)
            tube([(-2.66, -.26, 1.68), (-2.48, -.42, 1.58), (-2.22, -.48, 1.64)], .03, INK)
            sph((-2.2, -.47, 1.76), (.1, .05, .08), "#ff9db0", seg=16)
            cyl((1.62, 0, .72), .16, .5, G, (0, 78, 0), r2=.02)
    else:                                        # a lizard
        G, D, B = "#ff9d4d", "#e8642a", "#ffeec4"
        with at(-.2, 0, 0, rz=-20):
            sph((0, 0, .72), (1.25, .55, .46), G)
            sph((0, 0, .58), (1.15, .5, .32), B)
            for x in (-.75, .75):
                for t in (-1, 1):
                    tube([(x, t * .4, .7), (x - .16, t * .95, .62), (x - .3, t * 1.05, .14)], .15, G)
                    for k in (-1, 0, 1):
                        sph((x - .48, t * 1.05 + k * .15, .08), (.14, .07, .06), G, seg=14)
            sph((-1.55, 0, .95), (.62, .5, .4), G)
            sph((-1.95, 0, .86), (.38, .42, .28), G)
            for t in (-1, 1):
                sph((-1.62, t * .34, 1.24), .24, G)
                eye((-1.68, t * .44, 1.28), .18)
            tube([(-2.28, -.2, .8), (-2.05, -.4, .72), (-1.6, -.5, .82)], .03, INK)
            tube([(1.1, 0, .72), (1.9, .1, .6), (2.55, .5, .45), (2.35, 1.15, .5), (1.75, 1.1, .62)], .32, G, taper=[1.3, 1.0, .7, .45, .2])
            for x, y, z in ((-.7, -.2, 1.1), (-.1, .1, 1.18), (.5, -.15, 1.12), (.05, -.38, .98), (1.0, .05, .98)):
                sph((x, y, z), (.17, .14, .07), D, seg=18)


@toy(240, 240, 9, 3, True)
def t_sand(i):
    sky("#ffffff", "#ffffff", power=.95)
    sun((46, 0, -36), 3.4)
    x, y = (i % 3 - 1) * 2, (1 - i // 3) * 2
    cam((x, y, 20), (x, y, 0), 50)
    bpy.context.scene.camera.rotation_euler = (0, 0, 0)
    c = bpy.context.scene.camera.data
    c.type, c.ortho_scale = "ORTHO", 2
    # soft ripples, the way the wind leaves them, with pebbles and shells on top
    n, half = 150, 3.3
    def z(x, y):
        bend = .55 * math.sin(x * .9 + 1.3) + .3 * math.sin(y * .7 + x * .4)
        w = math.sin((y + bend) * 5.2)
        return .1 * w + .02 * math.sin(2 * (y + bend) * 5.2) + .1 * math.sin(x * 1.1 + .4) * math.sin(y * .9 + 1)
    vs = [(-half + 2 * half * a / n, -half + 2 * half * b / n) for b in range(n + 1) for a in range(n + 1)]
    mesh([(u, v, z(u, v)) for u, v in vs], [(b * (n + 1) + a, b * (n + 1) + a + 1, (b + 1) * (n + 1) + a + 1, (b + 1) * (n + 1) + a) for b in range(n) for a in range(n)], mat("#efc77f", .95, 0))
    q = random.Random(5)
    for k in range(70):
        r, u, v = q.uniform(.03, .075), q.uniform(-3, 3), q.uniform(-3, 3)
        sph((u, v, z(u, v) + r * .3), (r * q.uniform(1, 1.5), r, r * .7), mat(q.choice(["#c99a55", "#fbe6b8", "#a97b48", "#e8a98c"]), .8, .1), seg=16)
    for u, v, t, col in ((-2.1, 1.75, .4, "#ffd9c9"), (2.25, -.35, -.7, "#fff0dc"), (-.35, -2.2, 2.2, "#ffc9b4"), (.7, 2.45, 1.4, "#fff0dc")):
        for g in range(7):                       # a scallop: ribs that fan out
            e = t + (g - 3) * .27
            sph((u + .17 * math.cos(e), v + .17 * math.sin(e), z(u, v) + .06), (.17, .045, .06), mat(col, .5, .3), rot=(0, 0, e))


# ============================ PUMP THE BALLOON ============================
# Three colours, each wondering, smiling, and off it goes. Then the pump, up and down.
@toy(420, 560, 9, 5)
def t_balloon(i):
    stage((0, -13.5, 2.6), (0, 0, 1.88), 96, floor=False)
    c, d = (("#f0483e", "#b92f2a"), ("#3b93f0", "#2566b8"), ("#f7b91f", "#c98a0a"))[i // 3]
    m = i % 3
    M = mat(c, .16, .9)
    lathe([(.0, .62), (.16, .66), (.42, .86), (.95, 1.45), (1.24, 2.15), (1.22, 2.8), (.86, 3.38), (.4, 3.62), (.0, 3.68)], lambda z: M)
    cyl((0, 0, .58), .2, .16, mat(d, .3, .5), r2=.09, b=.03)
    tor((0, 0, .5), .15, .05, mat(d, .3, .5))
    tube([(0, 0, .5), (.14, 0, .2), (-.1, 0, -.1), (.06, 0, -.6)], .025, "#ffffff")
    sph((-.62, -.72, 3.0), (.2, .08, .32), mat("#ffffff", .3, .2, .35, alpha=.75), (0, -26, 0))
    for t in (-1, 1):
        if m == 2:
            x = t * .4
            tube([(x - .19, -1.13, 2.36), (x - .1, -1.19, 2.52), (x + .1, -1.19, 2.52), (x + .19, -1.13, 2.36)], .045, INK)
        else:
            eye((t * .4, -1.14, 2.44), .17, white=False)
    if m == 0:
        sph((0, -1.17, 1.98), (.1, .05, .11), INK, seg=20)
    elif m == 1:
        smile((0, -1.2, 2.06), .3, .04, bow=.05)
    else:
        sph((0, -1.13, 1.94), (.27, .1, .24), "#7a1f2e", seg=28)
        sph((0, -1.2, 1.83), (.17, .06, .1), "#ff8fa3", seg=20)
    cheeks(.7, -1.0, 2.1, .13)


@toy(420, 420, 2, 2)
def t_pump(i):
    stage((0, -13.5, 3.4), (0, 0, 1.55), 108)
    z = 0 if i == 0 else -.95
    box((0, 0, .14), (2.3, 1.3, .28), "#2f7de0", .12)
    cyl((0, 0, 1.05), .52, 1.6, "#ffd23f", b=.08)
    for h in (.45, 1.65):
        tor((0, 0, h), .52, .07, "#f0483e")
    cyl((0, 0, 2.2 + z / 2), .1, 1.5 + z, "#dfe4ec")
    cyl((0, 0, 2.95 + z), .17, 1.7, "#f0483e", (0, 90, 0), b=.08)
    tube([(.5, -.1, .5), (1.2, -.3, .4), (1.3, -.5, .9), (1.0, -.6, 1.4)], .1, "#3a3a48")


# ============================ SILLY FACE ============================
# Three layers seen by one camera, so any hat and any glasses sit right on any
# face: the head is there in every layer, but only as a hole for what is behind it.
def head(hold=False):
    o = [sph((0, 0, 1.75), (1.55, 1.4, 1.5), mat("#fcc62e", .35, .4))]
    for s in (-1, 1):
        o.append(sph((s * 1.5, .1, 1.7), (.24, .22, .34), mat("#f0b322", .35, .4)))
    if hold:
        for x in o:
            x.is_holdout = True


def silly_stage(shadow):
    sky("#ffffff", "#ffffff", power=.95)
    sun((46, 0, -36), 3.4)
    cam((0, -14, 2.9), (0, 0, 2.18), 90)
    if shadow:
        me = bpy.data.meshes.new("floor")
        me.from_pydata([(-30, -30, .25), (30, -30, .25), (30, 30, .25), (-30, 30, .25)], [], [(0, 1, 2, 3)])
        o = bpy.data.objects.new("floor", me)
        bpy.context.collection.objects.link(o)
        o.is_shadow_catcher = True


FY = -1.36


def arc(x, z, w, up, r=.055, y=FY + .02, c=INK):
    tube([(x - w, y + .09, z), (x - w * .5, y, z + up), (x + w * .5, y, z + up), (x + w, y + .09, z)], r, c)


@toy(560, 560, 6, 3)
def t_silly_face(i):
    silly_stage(True)
    head()
    z = 2.08
    if i == 0:                                   # a big grin
        for s in (-1, 1):
            eye((s * .5, FY + .1, z), .22, white=False)
        sph((0, FY + .12, 1.32), (.62, .16, .36), "#7a1f2e", seg=36)
        box((0, FY - .0, 1.56), (.92, .12, .16), "#ffffff", .05)
        sph((0, FY + .02, 1.12), (.36, .1, .14), "#ff7d95", seg=24)
    elif i == 1:                                 # a wink and a tongue
        eye((-.5, FY + .1, z), .22, white=False)
        arc(.5, z - .05, .26, .16)
        arc(0, 1.5, .62, -.3)
        sph((.18, FY - .02, 1.12), (.24, .12, .32), "#ff7d95", seg=28)
        cyl((.18, FY - .13, 1.16), .02, .4, "#e85c78", b=0, v=8)
    elif i == 2:                                 # googly eyes
        for s, r, dx, dz in ((-1, .42, .12, .1), (1, .3, -.08, -.08)):
            sph((s * .5, FY + .08, z + .02), (r, r * .5, r), "#ffffff", seg=36)
            sph((s * .5 + dx, FY - r * .42 + .1, z + dz), (r * .42, .06, r * .42), INK, seg=24)
        tube([(-.62, FY + .08, 1.3), (-.32, FY, 1.46), (0, FY - .02, 1.24), (.32, FY, 1.46), (.62, FY + .08, 1.3)], .06, INK)
        sph((.38, FY - .02, 1.14), (.18, .1, .24), "#ff7d95", seg=24)
    elif i == 3:                                 # wow
        for s in (-1, 1):
            sph((s * .5, FY + .06, z + .06), (.3, .16, .34), "#ffffff", seg=32)
            sph((s * .5, FY - .08, z + .06), (.14, .06, .16), INK, seg=24)
            arc(s * .5, z + .55, .24, .12, r=.045)
        sph((0, FY + .1, 1.22), (.3, .14, .38), "#7a1f2e", seg=32)
        sph((0, FY + .02, 1.02), (.18, .08, .12), "#ff7d95", seg=20)
    elif i == 4:                                 # laughing so hard he cries
        for s in (-1, 1):
            arc(s * .52, z - .06, .28, .2)
            sph((s * .95, FY + .3, 1.62), (.13, .08, .22), mat("#7fd0ff", .05, 1, .1), (0, s * -20, 0), seg=24)
        sph((0, FY + .12, 1.34), (.66, .16, .42), "#7a1f2e", seg=36)
        box((0, FY + .0, 1.62), (.98, .12, .16), "#ffffff", .05)
        sph((0, FY + .02, 1.1), (.38, .1, .17), "#ff7d95", seg=24)
    else:                                        # puffed cheeks
        for s in (-1, 1):
            tube([(s * .72, FY + .1, z + .16), (s * .42, FY, z), (s * .72, FY + .1, z - .16)], .06, INK)
            sph((s * .72, FY + .22, 1.42), (.44, .34, .4), mat("#f7b827", .35, .4))
        sph((0, FY + .02, 1.36), (.14, .08, .12), "#7a1f2e", seg=20)
    if i != 5:
        cheeks(.98, FY + .3, 1.56, .19)
    else:
        cheeks(.78, FY - .06, 1.42, .16)


@toy(560, 560, 5, 3)
def t_silly_hat(i):
    silly_stage(False)
    head(True)
    with at(0, .12, 2.95, ry=-5):
        if i == 0:                               # a top hat
            K = mat("#33324a", .35, .4)
            cyl((0, 0, .02), 1.35, .12, K, b=.05, v=64)
            cyl((0, 0, .66), .84, 1.25, K, r2=.92, b=.06, v=64)
            cyl((0, 0, .26), .88, .26, "#f0483e", b=.03, v=64)
        elif i == 1:                             # a crown
            Y = mat("#ffc72c", .18, .6, metal=.6)
            cyl((0, 0, .2), .98, .46, Y, b=.05, v=64)
            for k in range(8):
                t = 2 * math.pi * (k + .5) / 8
                cyl((.88 * math.cos(t), .88 * math.sin(t), .62), .26, .56, Y, r2=.02, b=.02, v=24)
                sph((.88 * math.cos(t), .88 * math.sin(t), .94), .09, "#fff3b8", seg=18)
                sph((.99 * math.cos(t), .99 * math.sin(t), .2), .1, ["#f0483e", "#3b93f0"][k % 2], seg=18)
        elif i == 2:                             # a cap
            B = "#3b93f0"
            sph((0, .02, .0), (1.22, 1.16, .82), B)
            box((0, 0, -.55), (3, 3, 1.0), B, 0).is_holdout = True
            sph((0, -1.02, .06), (.98, .8, .1), "#2566b8", (13, 0, 0))
            sph((0, 0, .84), .11, "#ffffff", seg=20)
            star((0, -1.13, .42), .24, "#ffffff", .1, rot=(66, 0, 0))
        elif i == 3:                             # a party hat
            for k in range(6):
                cyl((0, 0, .14 + k * .32), .92 - k * .155, .33, ["#ff5d9a", "#ffd23f", "#4fc96b", "#4aa8f0", "#a86be8", "#ff5d9a"][k], r2=.92 - (k + 1) * .155, b=.02, v=48)
            for k in range(9):
                t = k * 2.4
                sph((.13 * math.cos(t), .13 * math.sin(t), 2.02 + .06 * (k % 3)), .13, "#ffffff", seg=16)
        else:                                    # a builder's helmet
            Y = mat("#ffb020", .25, .6)
            sph((0, 0, .0), (1.24, 1.2, .95), Y)
            box((0, 0, -.6), (3, 3, 1.1), Y, 0).is_holdout = True
            cyl((0, -.16, .0), 1.42, .12, Y, b=.05, v=64)
            for x in (-.34, 0, .34):
                sph((x, 0, .1), (.09, 1.22 - abs(x) * .3, .92 - abs(x) * .3), "#ff8a1f", seg=36)


@toy(560, 560, 3, 3)
def t_silly_specs(i):
    silly_stage(False)
    head(True)
    y, z = FY - .16, 2.1
    if i == 0:                                   # cool sunglasses
        K = mat("#26263a", .12, 1)
        for s in (-1, 1):
            box((s * .56, y, z), (.98, .14, .66), K, .06).modifiers["b"].width = .06
            sph((s * .56 - .2, y - .08, z + .14), (.2, .02, .07), mat("#ffffff", .3, 0, .5, alpha=.6), (0, -24, 0), seg=20)
            tube([(s * 1.02, y, z + .14), (s * 1.42, y + .7, z + .16), (s * 1.55, y + 1.4, z + .1)], .06, K)
        box((0, y, z + .14), (.3, .12, .12), K, .04)
    elif i == 1:                                 # round reading glasses
        R_ = "#e5383b"
        for s in (-1, 1):
            tor((s * .54, y, z), .42, .075, R_, (90, 0, 0))
            cyl((s * .54, y + .02, z), .4, .03, mat("#dff3ff", .05, 1, alpha=.22), (90, 0, 0), b=0)
            tube([(s * .96, y, z + .08), (s * 1.42, y + .7, z + .12), (s * 1.55, y + 1.4, z + .1)], .06, R_)
        tube([(-.14, y, z + .06), (0, y - .02, z + .16), (.14, y, z + .06)], .06, R_)
    else:                                        # star glasses
        P = mat("#ff5d9a", .2, .8)
        for s in (-1, 1):
            poly((s * .56, y, z + .02), [((.58 if k % 2 == 0 else .33) * math.sin(math.pi * k / 5), (.58 if k % 2 == 0 else .33) * math.cos(math.pi * k / 5)) for k in range(10)], .14, P, b=.05)
            sph((s * .56, y - .06, z), (.25, .04, .25), mat("#4a2a6a", .08, 1), seg=28)
            tube([(s * .98, y, z + .12), (s * 1.42, y + .7, z + .14), (s * 1.55, y + 1.4, z + .1)], .06, P)
        box((0, y, z + .06), (.3, .1, .12), P, .04)


# ============================ HI, ANIMALS! ============================
# Fourteen friends in content.js ANIMALS' own order, two pictures each: looking
# at him, and waving hello with a big open smile.
def hello(m, y, z, w=.36):
    """The mouth: a smile, or a wide open, laughing one."""
    if not m:
        smile((0, y, z), w, .045, bow=.08)
        return
    pts = [(-w, .1)] + [(w * 1.02 * math.cos(math.pi * (1 + k / 12)), -w * 1.15 * math.sin(math.pi * k / 12)) for k in range(13)] + [(w, .1)]
    poly((0, y - .03, z + .02), pts, .16, "#7a1f2e", b=.05)
    sph((0, y - .1, z - w * .72), (w * .6, .07, w * .34), "#ff7d95", seg=24)


def pal(F, L_, m, feet=None, hand=None, arms=True, r=1.0, up=(1.72, 2.42)):
    """A sitting body: tummy, two feet, two arms, the right one up to wave."""
    feet, hand = feet or F, hand or F
    sph((0, .2, 1.0), (r, .88, 1.1), F)
    sph((0, -.32, .95), (r * .68, .45, .8), L_)
    for t in (-1, 1):
        sph((t * .7, -.52, .22), (.37, .5, .25), feet)
    if arms:
        tube([(-.74, 0, 1.6), (-1.1, -.42, 1.25), (-.95, -.8, .92)], .19, F); sph((-.94, -.86, .86), (.23, .22, .22), hand)
        if m:
            tube([(.72, 0, 1.55), (1.3, -.3, 1.62), up_(up)], .19, F); sph(up_(up, .1), (.26, .22, .28), hand)
        else:
            tube([(.74, 0, 1.6), (1.1, -.42, 1.25), (.95, -.8, .92)], .19, F); sph((.94, -.86, .86), (.23, .22, .22), hand)


def up_(p, d=0):
    return (p[0] + d * .4, -.42, p[1] + d)


@toy(400, 420, 28, 7)
def t_hello(i):
    stage((0, -14, 3.3), (.06, 0, 1.94), 97)
    who, m = i // 2, i % 2
    P = "#ffb3c6"
    def look(dx=.42, y=-.93, z=2.78, r=.18):
        for t in (-1, 1):
            eye((t * dx, y, z), r, (0, 0), white=False)
    def nose(z=2.5, y=-1.24, c="#3a2a2a", r=(.17, .12, .12)):
        sph((0, y, z), r, c, seg=24)
    if who == 0:                                 # Dog
        F, L_, D = "#e0a35c", "#fff1dc", "#8f5a30"
        pal(F, L_, m)
        tube([(0, .9, .7), (-1.0, 1.2, 1.0), (-1.45, 1.0, 1.75 + .25 * m)], .16, F, taper=[1.2, 1, .7])
        sph((0, 0, 2.6), (1.12, 1.0, 1.0), F); sph((.44, -.6, 2.82), (.44, .42, .48), L_)
        for t in (-1, 1):
            sph((t * 1.1, .02, 2.5 + .1 * m), (.27, .34, .72), D, (0, t * (-14 - 12 * m), 0))
            sph((t * .24, -.92, 2.34), (.36, .32, .28), L_)
        look(); nose(2.56); hello(m, -1.2, 2.24, .3); cheeks(.78, -.76, 2.4, .15)
        tor((0, .06, 1.75), .7, .1, "#e5383b"); sph((0, -.7, 1.62), .15, "#ffd24d")
    elif who == 1:                               # Cat
        F, L_, D = "#9aa3b5", "#f3f5fa", "#6d7689"
        pal(F, L_, m, hand="#d5dbe8")
        tube([(0, .9, .5), (-1.3, 1.1, .6), (-1.7, .9, 1.4), (-1.35, .8, 2.0)], .16, D, taper=[1, 1, 1, .8])
        for t in (-1, 1):
            with at(t * .7, .05, 3.28, ry=t * 20):
                cyl((0, 0, .14), .42, .72, F, r2=.04, b=.05); cyl((0, -.2, .1), .24, .46, P, r2=.02, b=.03)
        sph((0, 0, 2.55), (1.14, 1.0, .98), F)
        for k in (-.26, 0, .26):
            sph((k, -.5, 3.36 - abs(k) * .3), (.07, .4, .07), D, (28, 0, 0), seg=16)
        for t in (-1, 1):
            sph((t * .22, -.88, 2.3), (.32, .28, .24), L_)
            for z in (-.04, .12):
                tube([(t * .56, -.92, 2.32 + z), (t * 1.42, -.82, 2.34 + z * 2.4)], .02, "#ffffff")
        look(); nose(2.46, -1.16, "#ff8fa8", (.13, .1, .09)); hello(m, -1.14, 2.24, .26); cheeks(.76, -.8, 2.34, .14)
    elif who == 2:                               # Bunny
        F, L_ = "#dcbfa8", "#fff4ea"
        pal(F, L_, m)
        for t in (-1, 1):
            with at(t * .44, .1, 3.2, ry=t * (10 + 10 * m)):
                sph((0, 0, .36), (.26, .17, .66), F); sph((0, -.12, .34), (.14, .08, .46), P)
        sph((0, 0, 2.5), (1.08, .98, .96), F)
        for t in (-1, 1):
            sph((t * .2, -.88, 2.24), (.3, .22, .23), L_)
        look(.43, -.9, 2.7); nose(2.44, -1.08, "#ff8fa8", (.12, .08, .09))
        if not m:
            box((0, -1.12, 1.98), (.2, .06, .18), "#ffffff", .03)
        hello(m, -1.1, 2.2, .26); cheeks(.7, -.8, 2.36, .15)
    elif who == 3:                               # Bear
        F, L_ = "#a8683a", "#f0cfa0"
        pal(F, L_, m)
        for t in (-1, 1):
            sph((t * .84, .08, 3.3), (.38, .24, .38), F); sph((t * .84, -.1, 3.3), (.23, .12, .23), L_)
        sph((0, 0, 2.56), (1.14, 1.0, 1.0), F); sph((0, -.74, 2.32), (.58, .46, .44), L_)
        look(); nose(2.56, -1.14, INK, (.19, .13, .13)); hello(m, -1.18, 2.24, .28); cheeks(.8, -.76, 2.4, .15)
    elif who == 4:                               # Lion
        F, L_, D = "#ffc04a", "#fff0cc", "#c8641e"
        pal(F, L_, m, up=(1.95, 2.0))
        tube([(0, .9, .5), (-1.3, 1.1, .5), (-1.75, .9, 1.2)], .12, F); sph((-1.8, .86, 1.42), (.24, .22, .3), D)
        for k in range(13):
            a = k * 2 * math.pi / 13
            sph((1.12 * math.sin(a), .22, 2.56 + 1.06 * math.cos(a)), (.44, .34, .44), [D, "#dd7a2a"][k % 2])
        for t in (-1, 1):
            sph((t * .74, -.1, 3.34), (.27, .18, .27), F); sph((t * .74, -.24, 3.34), (.16, .1, .16), P)
        sph((0, 0, 2.52), (1.02, .98, .94), F)
        for t in (-1, 1):
            sph((t * .22, -.86, 2.28), (.33, .3, .26), L_)
        look(.4, -.88, 2.72); nose(2.48, -1.14, "#8a3a2a", (.18, .12, .11)); hello(m, -1.14, 2.2, .28); cheeks(.72, -.76, 2.34, .14)
    elif who == 5:                               # Frog
        F, L_ = "#62cf62", "#eaf8c0"
        pal(F, L_, m, feet="#4fb84f")
        for t in (-1, 1):
            sph((t * .62, -.08, 3.18), (.46, .42, .46), F)
            eye((t * .62, -.4, 3.24), .3, (0, 0))
        sph((0, 0, 2.4), (1.26, 1.0, .88), F); sph((0, -.42, 2.1), (.98, .62, .5), L_)
        for t in (-1, 1):
            sph((t * .14, -1.0, 2.58), .045, "#2f7a35", seg=14)
        hello(m, -1.04, 2.3, .54 if not m else .46); cheeks(.92, -.74, 2.34, .17)
    elif who == 6:                               # Pig
        F, D = "#ffa9bd", "#f27f9b"
        pal(F, "#ffc6d3", m, feet=D, hand=D)
        for t in (-1, 1):
            with at(t * .76, 0, 3.24, ry=t * 26):
                cyl((0, -.08, .1), .34, .58, D, r2=.04, b=.05)
        tor((-1.0, .8, 1.0), .17, .055, D, (90, 0, 40))
        sph((0, 0, 2.52), (1.14, 1.02, 1.0), F); look(.5, -.9, 2.84, .17)
        cyl((0, -1.04, 2.5), .38, .32, D, (90, 0, 0), b=.12)
        for t in (-1, 1):
            sph((t * .14, -1.22, 2.5), (.07, .04, .1), "#b84d6b", seg=16)
        hello(m, -1.0, 2.04, .3); cheeks(.82, -.78, 2.38, .16)
    elif who == 7:                               # Monkey
        F, L_ = "#a5683c", "#ffdcb0"
        pal(F, L_, m, hand=L_, up=(2.0, 2.1))
        tube([(0, .9, .6), (-1.0, 1.3, .5), (-1.85, .9, 1.0), (-1.6, .8, 1.65), (-1.3, .8, 1.4)], .12, F)
        for t in (-1, 1):
            sph((t * 1.16, .05, 2.66), (.4, .2, .44), F); sph((t * 1.18, -.1, 2.66), (.25, .14, .28), L_)
        sph((0, 0, 2.62), (1.1, 1.0, 1.0), F)
        for t in (-1, 1):
            sph((t * .36, -.66, 2.85), (.47, .42, .49), L_)
        sph((0, -.72, 2.32), (.78, .5, .52), L_); look(.37, -1.04, 2.88, .17)
        for t in (-1, 1):
            sph((t * .1, -1.24, 2.54), (.04, .03, .035), "#7a4a2a", seg=12)
        hello(m, -1.24, 2.32, .34); cheeks(.72, -.94, 2.42, .14)
        for a in (-26, 0, 26):
            sph((math.sin(math.radians(a)) * .25, 0, 3.64), (.1, .1, .24), F, (0, a, 0), seg=18)
    elif who == 8:                               # Elephant: his trunk goes up too
        F, L_ = "#92a4c4", "#cfd9ea"
        pal(F, L_, m, up=(2.05, 1.72))
        for t in (-1, 1):
            with at(t * 1.22, .2, 2.62, rz=t * -16):
                sph((t * .16, 0, 0), (.72, .16, .84), F); sph((t * .16, -.12, -.02), (.52, .1, .62), P)
        sph((0, 0, 2.62), (1.04, .98, 1.0), F); look(.46, -.86, 2.86)
        if m:
            tube([(0, -.8, 2.5), (-.1, -1.5, 2.3), (-.8, -1.8, 2.1), (-1.36, -1.75, 2.5), (-1.42, -1.6, 3.2)], .24, F, taper=[1.3, 1.1, 1, .9, .85])
            hello(1, -.96, 1.98, .24)
        else:
            tube([(0, -.8, 2.5), (0, -1.4, 2.2), (0, -1.5, 1.7), (.12, -1.55, 1.3), (.34, -1.6, 1.18)], .24, F, taper=[1.3, 1.1, 1, .85, .8])
        for t in (-1, 1):
            tube([(t * .36, -.8, 2.1), (t * .46, -1.12, 1.9), (t * .48, -1.24, 2.0)], .09, "#fffaf0", taper=[1.2, 1, .6])
        cheeks(.74, -.72, 2.4, .15)
    elif who == 9:                               # Fox
        F, L_ = "#ff8a3a", "#fff6ea"
        pal(F, L_, m, feet="#5a3326", hand="#5a3326")
        tube([(0, .9, .5), (-1.2, 1.2, .5), (-1.75, 1.0, 1.3), (-1.5, .9, 2.0)], .36, F, taper=[.6, 1.0, 1.15, .7]); sph((-1.46, .88, 2.14), (.25, .25, .34), L_, (0, 14, 0))
        for t in (-1, 1):
            with at(t * .72, .05, 3.3, ry=t * 18):
                cyl((0, 0, .16), .4, .84, F, r2=.03, b=.05); cyl((0, -.18, .08), .22, .5, "#5a3326", r2=.02, b=.03)
        sph((0, 0, 2.54), (1.14, 1.0, .94), F)
        for t in (-1, 1):
            sph((t * .5, -.6, 2.22), (.56, .46, .42), L_)
        sph((0, -.94, 2.34), (.34, .46, .26), L_); look(.46, -.9, 2.74); nose(2.48, -1.36, INK, (.15, .11, .11))
        hello(m, -1.2, 2.12, .26); cheeks(.84, -.76, 2.38, .14)
    elif who == 10:                              # Penguin
        F, L_, O = "#3b4a6b", "#ffffff", "#ffa52e"
        sph((0, .15, 1.3), (1.08, .92, 1.36), F); sph((0, -.3, 1.2), (.82, .56, 1.12), L_)
        for t in (-1, 1):
            sph((t * .46, -.66, .14), (.42, .5, .14), O)
        sph((-1.12, -.05, 1.35), (.18, .34, .74), F, (0, 16, 0))
        if m:
            sph((1.44, -.1, 2.1), (.18, .34, .78), F, (0, 48, 0))
        else:
            sph((1.12, -.05, 1.35), (.18, .34, .74), F, (0, -16, 0))
        sph((0, 0, 2.72), (1.04, .96, .94), F)
        for t in (-1, 1):
            sph((t * .36, -.44, 2.7), (.52, .6, .6), L_)
        look(.4, -.96, 2.84)
        if m:
            sph((0, -1.06, 2.5), (.3, .34, .1), O, (10, 0, 0)); sph((0, -.98, 2.28), (.24, .28, .08), O, (-24, 0, 0)); sph((0, -1.0, 2.39), (.18, .2, .1), "#c23a4a")
        else:
            sph((0, -1.06, 2.46), (.28, .32, .13), O)
        cheeks(.72, -.82, 2.5, .14)
        tor((0, .04, 1.98), .82, .15, "#ff5d6c"); sph((-.52, -.82, 1.6), (.17, .12, .44), "#ff5d6c", (0, 10, 0))
    elif who == 11:                              # Unicorn
        F, L_, R_ = "#f4efff", "#ffffff", ["#ff7eb0", "#ffb14a", "#ffe04a", "#6fd38a", "#62b6ff", "#b18cff"]
        pal(F, L_, m, feet="#c9a8f0", hand="#c9a8f0")
        for k, c in enumerate(R_[:4]):
            tube([(-.5, .9, .8 + k * .1), (-1.35, 1.1, 1.3 + k * .13), (-1.85 + k * .08, .9, .7 + k * .2)], .13, c, taper=[.8, 1.1, .5])
        sph((0, 0, 2.62), (1.0, .96, .96), F); sph((0, -.74, 2.26), (.6, .5, .44), "#ffd9e6")
        for t in (-1, 1):
            with at(t * .66, .08, 3.38, ry=t * 20):
                sph((0, 0, .1), (.2, .15, .38), F); sph((0, -.1, .08), (.1, .07, .24), P)
        for k, c in enumerate(R_):
            a = math.radians(-62 + k * 24)
            sph((.98 * math.sin(a) - .12, .18, 2.72 + .96 * math.cos(a)), (.3, .32, .3), c)
        for k, c in enumerate(R_[:3]):
            sph((-.3 + k * .28, -.62, 3.34 - abs(k - 1) * .06), (.2, .26, .2), c)
        with at(.02, -.5, 3.5, rx=14):
            for k in range(6):
                cyl((0, 0, .1 + k * .13), .19 - k * .028, .15, "#ffd24d" if k % 2 else "#ffe58a", r2=.165 - k * .028, b=.02)
        look(.46, -.84, 2.74)
        for t in (-1, 1):
            sph((t * .2, -1.18, 2.4), (.05, .04, .07), "#d58aa8", seg=14)
        hello(m, -1.2, 2.2, .26); cheeks(.8, -.68, 2.46, .15)
    elif who == 12:                              # Turtle
        F, L_, D = "#7ccf6a", "#f6efb8", "#3f9a56"
        sph((0, .5, 1.35), (1.42, .82, 1.4), D)
        for x, z in ((-1.02, 1.95), (1.02, 1.95), (-1.2, 1.1), (1.2, 1.1), (0, 2.5)):
            sph((x, .2, z), (.34, .3, .34), "#59b86c")
        pal(F, L_, m, r=.96)
        for z in (.55, .95, 1.35):
            tube([(-.52, -.74, z), (0, -.8, z), (.52, -.74, z)], .025, "#d8cd86")
        sph((0, 0, 2.62), (1.02, .96, .9), F); look(.44, -.86, 2.8)
        for t in (-1, 1):
            sph((t * .12, -.96, 2.56), .04, "#3a7a3a", seg=12)
        hello(m, -.94, 2.36, .36); cheeks(.76, -.72, 2.44, .16)
    else:                                        # Bee, in the air
        F, K, W = "#ffcf33", "#3a2e2a", mat("#a9dcff", .08, 1)
        for t in (-1, 1):
            for z, l in ((2.0, .98), (1.35, .7)):
                sph((t * (.7 + l * .8), .5, z + .3 + (.24 * m if z > 1.5 else 0)), (l, .08, l * .58), W, (0, t * (-28 - 14 * m), 0))
        sph((0, .25, 1.25), (.86, .8, .96), F)
        for z, r in ((.72, .74), (1.24, .84)):
            tor((0, .25, z), r * .93, .13, K).scale.z = 1
        with at(0, .3, .3, rx=180):
            cyl((0, 0, .06), .16, .34, K, r2=.02, b=.02)
        for t in (-1, 1):
            tube([(t * .34, 0, 3.2), (t * .5, -.05, 3.62), (t * .74, -.1, 3.78)], .05, K); sph((t * .78, -.1, 3.8), .15, "#ff7eb0")
            tube([(t * .6, -.3, 1.6), (t * 1.0, -.6, 1.5 + (.5 if m and t > 0 else 0)), (t * (1.0 if not (m and t > 0) else 1.36), -.8, 1.2 + (1.0 if m and t > 0 else 0))], .1, K)
        sph((0, 0, 2.42), (1.08, .98, .96), F); look(.44, -.9, 2.6, .2); hello(m, -1.0, 2.24, .3); cheeks(.76, -.76, 2.28, .16)


# ============================ COUNT & FEED ============================
# Five friends to feed, each waiting, mouth open, and munching.
def munch(m, x, y, z, w=.34):
    """The mouth: a smile, wide open, or full."""
    if m == 0:
        smile((x, y, z), w, .042, bow=.1)
    elif m == 1:
        sph((x, y + .06, z - .12), (w * 1.05, .14, w * 1.05), "#7a1f2e", seg=32)
        sph((x, y - .03, z - .26), (w * .62, .08, w * .34), "#ff7d95", seg=24)
    else:
        smile((x, y, z - .04), w * .62, .045, bow=.06, drop=.55)


def gaze(m, dx, y, z, r, white=True):
    for s in (-1, 1):
        if m == 2:
            x = s * dx
            tube([(x - r, y + .05, z - r * .35), (x - r * .5, y - .03, z + r * .35), (x + r * .5, y - .03, z + r * .35), (x + r, y + .05, z - r * .35)], .05, INK)
        else:
            eye((s * dx, y, z), r, (0, -.2 if m == 1 else 0), white=white)


@toy(480, 500, 15, 5)
def t_eaters(i):
    stage((0, -13.5, 3.5), (0, 0, 1.92), 95)
    who, m = i // 3, i % 3
    puff = 1.35 if m == 2 else 1
    if who == 0:                                 # Dino
        G = "#5fcf7a"
        sph((0, .3, 1.0), (1.0, .9, 1.1), G)
        sph((0, -.25, .95), (.7, .45, .85), "#f6efb8")
        for s in (-1, 1):
            sph((s * .75, -.5, .22), (.36, .5, .24), G)
            tube([(s * .7, -.1, 1.5), (s * 1.0, -.55, 1.35), (s * .8, -.9, 1.5)], .15, G, taper=[1.2, 1, .8])
        tube([(0, .9, .7), (.8, 1.5, .5), (1.7, 1.2, .6), (2.0, .7, 1.0)], .4, G, taper=[1.5, 1.1, .6, .15])
        sph((0, -.05, 2.55), (1.08, .95, .92), G)
        sph((0, -.78, 2.28), (.8, .56, .56), G)
        gaze(m, .48, -.82, 2.98, .25)
        for s in (-1, 1):
            sph((s * .22, -1.3, 2.5), .05, INK, seg=14)
        munch(m, 0, -1.33, 2.2, .4)
        cheeks(.74, -1.0, 2.2, .15 * puff)
        for k, (y, z, r) in enumerate(((-.2, 3.42, .2), (.3, 3.36, .25), (.7, 2.95, .27), (.9, 2.3, .25))):
            cyl((0, y, z), r, r * 1.9, "#ff9f40", (-20 - k * 18, 0, 0), r2=.02, b=.03)
    elif who == 1:                               # Monkey
        F, L_ = "#a5683c", "#ffdcb0"
        sph((0, .2, 1.0), (.95, .85, 1.1), F)
        sph((0, -.3, .95), (.64, .45, .8), L_)
        for s in (-1, 1):
            sph((s * .72, -.5, .22), (.36, .5, .24), F)
            tube([(s * .75, 0, 1.6), (s * 1.25, -.4, 1.2), (s * 1.0, -.85, .8)], .19, F)
            sph((s * .95, -.95, .74), (.22, .2, .2), L_)
            sph((s * 1.18, .05, 2.65), (.42, .2, .46), F)
            sph((s * 1.2, -.1, 2.65), (.27, .14, .3), L_)
        tube([(0, .9, .6), (1.0, 1.3, .5), (1.8, .9, 1.1), (1.55, .8, 1.75), (1.2, .8, 1.5)], .13, F)
        sph((0, 0, 2.62), (1.12, 1.0, 1.0), F)
        for s in (-1, 1):
            sph((s * .36, -.66, 2.85), (.48, .42, .5), L_)
        sph((0, -.72, 2.3), (.78, .5, .52), L_)
        gaze(m, .37, -1.02, 2.88, .17, white=False)
        for s in (-1, 1):
            sph((s * .1, -1.24, 2.52), (.04, .03, .035), "#7a4a2a", seg=12)
        munch(m, 0, -1.24, 2.3, .38)
        cheeks(.7, -.95, 2.42, .14 * puff)
        for a in (-26, 0, 26):
            sph((math.sin(math.radians(a)) * .25, 0, 3.66), (.1, .1, .24), F, (0, a, 0), seg=18)
    elif who == 2:                               # Whale
        B, L_ = "#4a9be0", "#eaf6ff"
        sph((0, .2, 1.45), (1.65, 1.5, 1.42), B)
        sph((0, -.28, .98), (1.4, 1.2, .92), L_)
        for s in (-1, 1):
            sph((s * 1.6, -.2, .85), (.55, .4, .16), B, (0, s * 30, 0))
        tube([(0, 1.4, 1.4), (.9, 1.9, 1.7), (1.65, 1.8, 2.5)], .4, B, taper=[1.5, 1.0, .5])
        for s in (-1, 1):
            sph((1.72 + s * .36, 1.78, 2.82), (.46, .2, .2), B, (0, s * -32, 0))
        gaze(m, .86, -.98, 1.98, .22)
        munch(m, 0, -1.42, 1.42, .52)
        cheeks(1.12, -.92, 1.45, .18 * puff)
        W = mat("#8fd8ff", .05, 1, .15)
        for k in range(4):
            sph((0, .2, 2.95 + k * .16), .09, W, seg=16)
        for s in (-1, 1):
            tube([(0, .2, 3.5), (s * .3, .2, 3.85), (s * .62, .2, 3.6)], .1, W, taper=[1, 1, .7])
    elif who == 3:                               # Bunny
        F, P = "#e9dfd6", "#ffb3c6"
        sph((0, .2, 1.0), (.98, .88, 1.1), F)
        sph((0, -.3, .95), (.66, .45, .8), "#f7f1ea")
        for s in (-1, 1):
            sph((s * .7, -.55, .22), (.36, .55, .24), F)
            tube([(s * .72, 0, 1.55), (s * .95, -.5, 1.2), (s * .6, -.9, 1.25)], .18, F)
            with at(s * .46, .1, 3.1, ry=s * (12 if m != 1 else 24)):
                sph((0, 0, .42), (.27, .17, .7), F)
                sph((0, -.12, .4), (.15, .08, .5), P)
        sph((0, 0, 2.5), (1.08, .98, .96), F)
        gaze(m, .43, -.9, 2.66, .18, white=False)
        sph((0, -1.0, 2.42), (.12, .08, .09), P, seg=20)
        for s in (-1, 1):
            sph((s * .2, -.88, 2.22), (.28, .2, .22), "#f7f1ea")
        munch(m, 0, -1.1, 2.2, .27)
        if m == 0:
            box((0, -1.12, 1.98), (.2, .06, .18), "#ffffff", .03)
        cheeks(.68, -.82, 2.36, .15 * puff)
    else:                                        # Piggy
        F, D = "#ffa9bd", "#f27f9b"
        sph((0, .2, 1.0), (1.1, .95, 1.1), F)
        sph((0, -.32, .95), (.74, .48, .8), "#ffc6d3")
        for s in (-1, 1):
            sph((s * .7, -.5, .2), (.32, .42, .22), D)
            sph((s * 1.0, -.45, 1.35), (.24, .34, .2), F, (0, s * -30, 0))
            with at(s * .78, .0, 3.2, ry=s * 28):
                cyl((0, -.08, .12), .34, .6, D, r2=.04, b=.05)
        sph((0, 0, 2.48), (1.14, 1.02, 1.0), F)
        gaze(m, .5, -.9, 2.78, .17, white=False)
        cyl((0, -1.08, 2.42), .4, .34, D, (90, 0, 0), b=.12)
        for s in (-1, 1):
            sph((s * .15, -1.27, 2.42), (.075, .04, .11), "#b84d6b", seg=16)
        munch(m, 0, -1.0, 1.96, .32)
        cheeks(.8, -.78, 2.3, .16 * puff)


# ============================ GROW A FLOWER ============================
# A seedling, then each drink and each sun: 0 dry, 1 watered, 2 a sprout, 3
# watered, 4 a bud, 5 watered, 6 the flower, wide awake.
@toy(480, 640, 7, 4)
def t_flower(i):
    stage((0, -14.5, 3.9), (0, 0, 2.12), 92)
    T = "#e2794f"
    cyl((0, 0, .62), .82, 1.24, T, r2=1.12, b=.06, v=64)
    cyl((0, 0, 1.3), 1.26, .34, "#ee8c62", b=.08, v=64)
    wet = i in (1, 3, 5)
    cyl((0, 0, 1.42), 1.12, .14, "#5a3a24" if wet else "#8a5c3a", b=.03, v=48)
    for s in (-1, 1):                            # the pot has a face of its own
        eye((s * .32, -1.0, .82), .12, white=False)
    smile((0, -1.02, .58), .2, .032, bow=.04)
    cheeks(.55, -.92, .62, .09)
    G, L_ = "#4fb65a", "#6cca74"

    def leaf(z, s, r, a=34):
        with at(0, 0, z, rz=0, ry=0):
            sph((s * r * .82, 0, r * .32), (r, r * .36, r * .16), L_, (0, -s * a, 0), seg=28)
    lv = i // 2
    if lv == 0:
        tube([(0, 0, 1.45), (0, 0, 1.8)], .07, G)
        leaf(1.78, 1, .3)
        leaf(1.78, -1, .3)
    elif lv == 1:
        tube([(0, 0, 1.45), (.05, 0, 2.0), (0, 0, 2.55)], .08, G)
        leaf(2.0, 1, .5)
        leaf(1.9, -1, .46)
        leaf(2.52, 1, .3)
        leaf(2.52, -1, .3)
    elif lv == 2:
        tube([(0, 0, 1.45), (.07, 0, 2.2), (0, 0, 2.95)], .09, G)
        leaf(2.1, 1, .62)
        leaf(1.95, -1, .58)
        sph((0, 0, 3.22), (.36, .36, .5), "#ffc83a")
        for k in range(5):
            t = 2 * math.pi * k / 5 - math.pi / 2
            sph((.24 * math.cos(t), .24 * math.sin(t), 3.04), (.17, .17, .34), G, seg=22)
    else:
        tube([(0, 0, 1.45), (.08, 0, 2.2), (0, .05, 2.95)], .1, G)
        leaf(2.15, 1, .68)
        leaf(1.95, -1, .64)
        with at(0, -.05, 3.25, rx=-8):
            for r_, n, c, y in ((.98, 14, "#ffb81f", .08), (.8, 12, "#ffd23f", -.02)):
                for k in range(n):
                    t = 2 * math.pi * k / n + (0 if n == 14 else .2)
                    sph((r_ * .72 * math.cos(t), y, r_ * .72 * math.sin(t)), (.34, .09, .17), c, (0, -math.degrees(t), 0), seg=22)
            sph((0, -.08, 0), (.52, .2, .52), "#8a5228")
            for s in (-1, 1):
                eye((s * .19, -.27, .1), .1, white=False)
            smile((0, -.3, -.08), .19, .03, c="#2a1608")
            cheeks(.33, -.24, -.08, .07)
    if wet:
        W = mat("#7fd0ff", .05, 1, .15)
        q = random.Random(i)
        for k in range(11):
            t = q.uniform(0, 6.283)
            r = q.uniform(.5, 1.15)
            sph((r * math.cos(t), -abs(r * math.sin(t)) * .9, q.uniform(1.75, 2.9 + lv * .3)), (.075, .075, .12), W, seg=16)
        for k in range(6):
            sph((q.uniform(-.8, .8), -q.uniform(.4, .9), 1.5), (.12, .1, .04), W, seg=16)


# ============================ BOING ============================
@toy(560, 260, 3, 3)
def t_tramp(i):
    """A trampoline: flat, sat right down in, and flung up."""
    stage((0, -13.5, 4.2), (0, 0, .98), 140)
    d = (0, -1.0, .34)[i]
    for k in range(6):
        t = 2 * math.pi * k / 6 + .26
        cyl((1.72 * math.cos(t), 1.4 * math.sin(t), .62), .08, 1.24, "#5c6880")
    tor((0, 0, 1.3), 1.75, .16, "#ff5d73").scale = (1, .82, 1)
    for k in range(24):
        t = 2 * math.pi * k / 24
        sph((1.75 * math.cos(t), 1.435 * math.sin(t), 1.42), (.1, .1, .07), "#ffffff" if k % 2 else "#ffd23f", seg=14)
    n, m = 48, 14
    vs = [(1.6 * j / m * math.cos(2 * math.pi * k / n), 1.31 * j / m * math.sin(2 * math.pi * k / n), 1.32 + d * (1 - (j / m) ** 2)) for j in range(m + 1) for k in range(n)]
    fs = [(j * n + k, (j + 1) * n + k, (j + 1) * n + (k + 1) % n, j * n + (k + 1) % n) for j in range(m) for k in range(n)]
    mesh(vs, fs, mat("#3d5fc4", .5, .2))


# ============================ WEB SWING ============================
@toy(300, 420, 5, 5)
def t_towers(i):
    stage((0, -15.5, 4.4), (0, 0, 2.36), 92)
    c, d, w = (("#ef7d6a", "#c95a48", 5), ("#5f9fe0", "#3f78b8", 6), ("#f0b84a", "#c98f22", 5), ("#6fbf8b", "#4a9a68", 6), ("#a58be0", "#7d62bd", 5))[i]
    h = w * .62
    box((0, 0, h / 2), (2.5, 2.0, h), c, .08)
    box((0, 0, h + .1), (2.7, 2.2, .24), d, .06)
    gl = [mat("#fff1b0", .3, .5, .8), mat("#bfe6ff", .1, 1)]
    q = random.Random(i + 3)
    for r in range(w - 1):
        for k in (-1, 0, 1):
            if r == 0 and k == 0:
                continue
            box((k * .72, -1.0, .52 + r * .62), (.46, .1, .4), gl[q.random() < .55], .04)
    box((0, -1.02, .36), (.56, .12, .72), d, .05)
    top = h + .22
    if i == 0:                                   # each roof is its own
        cyl((.55, -.2, top + .33), .42, .7, "#b9825a", b=.04)
        cyl((.55, -.2, top + .84), .5, .34, "#8a5c3a", r2=.04, b=.02)
    elif i == 1:
        cyl((0, 0, top + .55), .05, 1.1, "#dfe4ec")
        sph((0, 0, top + 1.15), .12, mat("#ff5d5d", .2, .5, 1.6))
    elif i == 2:
        box((-.5, .1, top + .22), (.8, .8, .44), "#dfe4ec", .05)
        cyl((.6, 0, top + .16), .26, .32, "#dfe4ec")
    elif i == 3:
        for x in (-.75, 0, .75):
            sph((x, -.3, top + .24), (.36, .34, .34), "#4fb65a")
    else:
        poly((0, .1, top), [(-1.1, 0), (1.1, 0), (0, .95)], 1.5, "#8f74d0", b=.04)


@place
def p_city():
    sky("#a9d8ff", "#ffe6d0", mid="#d3ecff")
    sun((46, 0, -36), 3.2)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#c9d3de")
    for i in range(-5, 6):                       # a wide pale rooftop to stand on
        for j in range(-6, 3):
            box((i * 1.7, j * 1.7 + 2, .01), (1.62, 1.62, .06), ["#bccadb", "#b1c0d3"][(i + j) % 2], .04)
    box((0, 6.4, .45), (24, .4, .9), "#b9c4d4", .08)
    q = random.Random(12)
    for row, (y, lo, hi) in enumerate(((16, 3.2, 6.4), (24, 5.6, 8.6), (33, 7.2, 10.2))):
        for k in range(12):
            x = -13 + k * 2.4 + q.uniform(-.3, .3)
            h = q.uniform(lo, hi)
            c = [["#b9cbe6", "#cbbfe4", "#e6c9c2", "#c2dccf"], ["#c6d6ec", "#d6cdea", "#ecd7d1"], ["#d5e2f2", "#e0dbf0", "#efe1dd"]][row]
            box((x, y, h / 2), (2.0, 1.6, h), c[k % len(c)], .06)
            if row < 2:
                for r in range(int(h / .8)):
                    for s in (-1, 1):
                        if q.random() < .7:
                            box((x + s * .45, y - .8, .6 + r * .78), (.42, .06, .36), "#fff3c9" if q.random() < .4 else "#e9f4ff", .02)
    sky_clouds()


# ============================ render ============================
SCENE_W, SCENE_H = 900, 1950


# ---- Whose Home Is This?: eight real homes with nobody in (content.js ANIMAL_HOMES2 names them in this
# order). An emoji was only ever close: the hive was a honey pot, and the snail's shell a scallop.
def twig(pts, r=.1, c="#8a5a38"):
    tube(pts, r, c, taper=[1.15] + [1] * (len(pts) - 2) + [.8])


def leaf(p, s, c="#4fb65a", rz=0, ry=0, vein="#8fdc8a"):
    """A leaf lying on its back, its tip along +x."""
    with at(*p, s=s, rz=rz, ry=ry):
        n = 18
        up = [(math.cos(math.pi * (1 - k / n)), .42 * math.sin(math.pi * k / n) * (1.15 - .35 * k / n)) for k in range(n + 1)]
        poly((0, 0, 0), up + [(x, -y) for x, y in reversed(up[1:-1])], .07, c, (0, 0, 0), .03)
        tube([(-1.05, 0, .045), (0, 0, .06), (.92, 0, .045)], .022, vein)
        for x in (-.5, -.05, .4):
            for t in (-1, 1):
                tube([(x, 0, .05), (x + .16, t * .16, .055), (x + .26, t * .27 * (1 - abs(x) * .3), .05)], .013, vein)


@toy(440, 400, 8, 4)
def t_dens(i):
    stage((0, -13.5, 3.9), (0, 0, 1.6), {1: 92, 3: 93, 5: 90, 7: 88}.get(i, 100))
    if i == 0:                                      # a web between two branches, with dew on it
        twig([(-1.9, 0, 0), (-1.75, .1, 1.3), (-1.95, 0, 2.5), (-1.5, .05, 3.5)], .15)
        twig([(1.8, 0, 0), (1.95, .1, 1.2), (1.7, 0, 2.4), (1.9, .05, 3.4)], .15)
        twig([(-1.55, .05, 3.35), (-.3, .1, 3.62), (.9, 0, 3.5), (1.85, .05, 3.2)], .11)
        twig([(-1.85, 0, 2.2), (-2.35, 0, 2.7)], .07)
        twig([(1.8, 0, 1.6), (2.3, 0, 2.0)], .07)
        sph((-2.42, 0, 2.8), (.26, .08, .16), "#5cc36a", (0, 40, 0))
        sph((2.4, 0, 2.08), (.26, .08, .16), "#5cc36a", (0, -40, 0))
        W_, c = mat("#7f9bd0", .35, .3), (.02, 0, 1.92)       # (blue: a white one is lost on a pale room)
        rim = [1.62, 1.5, 1.66, 1.42, 1.62, 1.72, 1.5, 1.6, 1.44, 1.66]
        ends = [Vector((c[0] + 1.06 * r * math.cos(.31 + k * .6283), 0, c[2] + .98 * r * math.sin(.31 + k * .6283))) for k, r in enumerate(rim)]
        for e in ends:
            tube([c, tuple(e)], .032, W_)
        m = Vector(c)
        for f in (.2, .38, .57, .76, .94):
            for k in range(10):
                a, b = m + (ends[k] - m) * f, m + (ends[(k + 1) % 10] - m) * f
                tube([tuple(a), tuple((a + b) / 2 - (((a + b) / 2) - m) * .1), tuple(b)], .028, W_)
        for k, f in ((0, .76), (2, .57), (4, .94), (5, .38), (7, .76), (8, .57), (9, .94)):
            q = m + (ends[k] - m) * f
            sph((q.x, -.06, q.z), .085, mat("#8fe0ff", .05, 1, .2), seg=18)
    elif i == 1:                                    # a hive hanging from a branch: straw rings and a little door
        twig([(-2.4, 0, 3.35), (-1.0, .1, 3.62), (.6, 0, 3.55), (2.3, 0, 3.75)], .17)
        for x, z, t in ((-1.7, 3.6, 30), (1.5, 3.85, -30), (2.2, 3.55, 24), (-2.2, 3.12, -20)):
            sph((x, -.12, z), (.34, .1, .2), "#5cc36a", (0, t, 0))
        cyl((0, 0, 3.32), .16, .4, "#b9791f")
        rs = [.5, .84, 1.1, 1.27, 1.33, 1.28, 1.13, .88]
        for k, r in enumerate(rs):
            z = 3.05 - k * .35
            tor((0, 0, z), r - .17, .215, "#f6b93b" if k % 2 else "#ffcf5c")
            cyl((0, 0, z), r - .15, .36, "#e79f25", b=.02)
        cyl((0, 0, .5), .74, .2, "#e79f25", b=.05)
        cyl((0, -1.3, 1.5), .38, .34, "#c9821d", (90, 0, 0), b=.06)
        cyl((0, -1.42, 1.5), .28, .16, "#4a2a0c", (90, 0, 0), b=.03)
        for x, z in ((.62, 1.0), (-.7, 2.1), (.3, .62)):      # honey, running down
            sph((x, -1.12 - .2 * (1 - abs(x)), z), (.13, .1, .24), mat("#ffa51f", .08, 1), seg=24)
    elif i == 2:                                    # a snail's shell, a spiral, with nobody in it
        with at(.15, 0, 0, s=1.24):
            P = []
            for k in range(56):
                t = k / 55
                a = 3.35 - t * 6.283 * 2.35
                r = 1.12 * (1 - t) ** 1.15 + .02
                P.append((r * math.cos(a), -.1 - .42 * t, 1.3 + r * math.sin(a), .5 * (1 - t) ** .95 + .05))
            for k, (x, y, z, r) in enumerate(P):
                sph((x, y, z), (r, r * .92, r), "#e98d4d" if (k // 4) % 2 else "#ffb877", seg=30)
            x, y, z, r = P[0]                       # the way in, turned to face him
            n = Vector((-.34, -.72, -.62)).normalized()
            e = [math.degrees(v) for v in n.to_track_quat("Z", "Y").to_euler()]
            q = Vector((x, y, z)) + n * .3
            sph(tuple(q), (r * 1.04, r * 1.0, .34), "#ffb877", e)
            q += n * .2
            tor(tuple(q), r * .82, .13, "#fff0dc", e)
            sph(tuple(q + n * .1), (r * .78, r * .78, .1), "#5a2f17", e)
        for x, s in ((-1.9, .9), (2.0, 1.1), (1.6, .8)):
            grass((x, -.4, 0), s)
    elif i == 3:                                    # a burrow: a round dark door in a grassy bank
        sph((0, .5, .1), (2.5, 1.5, 2.45), "#79cf62")
        sph((-1.6, .4, .0), (1.2, 1.0, 1.1), "#69c253")
        sph((1.75, .4, .0), (1.1, 1.0, .95), "#8ad873")
        with at(0, -.86, 1.02, rx=-14):
            cyl((0, .02, 0), 1.0, .3, "#a9744a", (90, 0, 0), b=.1)
            cyl((0, -.1, 0), .8, .22, "#2e1a0d", (90, 0, 0), b=.03)
        sph((0, -1.35, .06), (1.25, .5, .14), "#c08a5a")
        for k in range(7):
            a = -.4 + k * .66
            stone((1.06 * math.cos(a) * 1.02, -1.18, 1.05 + 1.02 * math.sin(a)), .15, ["#c9ccd6", "#b4b8c6"][k % 2], k + 3) if .1 < a < 3.1 else None
        flower((-1.55, -.95, .3), "#ff7ac0", .8, face=False)
        flower((1.6, -.9, .25), "#ffd23e", .7, "#ff9f40", face=False)
        for x, y, s in ((-2.2, -.5, 1.1), (2.15, -.6, 1.0), (-.95, -1.15, .7), (1.05, -1.2, .7), (.3, .1, .001)):
            grass((x, y, .02), s)
        for x, z in ((-.9, 2.1), (.6, 2.36), (1.3, 1.8)):
            grass((x, -.35, z), .9)
    elif i == 4:                                    # the sea: a piece of its floor, with coral and weed
        S_ = mat("#58b9f0", .12, 1, 0, 0, .42)
        lathe([(0, 0), (2.3, 0), (2.36, .2), (2.2, .36), (0, .44)], lambda z: "#f4dca0")
        J.coral((-1.15, -.2, .36), "#ff7a8a", 1.05, 4)
        J.coral((1.35, .1, .34), "#ffa245", .8, 9)
        for x, y, h, c in ((-.15, .45, 2.5, "#3fae6a"), (.32, .5, 1.9, "#57c680"), (-1.9, .3, 1.5, "#57c680"), (2.0, .4, 1.3, "#3fae6a")):
            tube([(x, y, .3), (x + .2, y, .3 + h * .33), (x - .18, y, .3 + h * .66), (x + .1, y, .3 + h)], .1, c, taper=[1.2, 1.1, .9, .25])
        star((.45, -1.25, .44), .42, "#ff8a3c", .16, (18, 0, 12), .5)
        sph((-.5, -1.45, .42), (.24, .2, .16), "#ffd9ec")
        for k in range(5):
            tube([(-.5, -1.62, .36), (-.62 + k * .06, -1.6, .5)], .014, "#e79ac2")
        stone((.95, -.6, .5), .42, "#8fa3c4", 8)
        stone((-.35, -.35, .46), .3, "#a4b5d2", 12)
        for x, y, z, r in ((-.6, -.4, 2.3, .13), (-.42, -.4, 2.75, .09), (1.0, -.4, 2.35, .11), (1.2, -.4, 2.85, .15), (.45, -.4, 3.1, .08)):
            sph((x, y, z), r, S_)
            tor((x, y - .01, z), r, .012, "#d9f2ff", (84, 0, 0))
    elif i == 5:                                    # a nest in the fork of a branch, three eggs in it
        twig([(-2.5, .2, .9), (-1.2, .2, .82), (.4, .2, .95), (2.5, .2, 1.35)], .24)
        twig([(-.9, .1, .9), (-1.5, .1, 1.8), (-1.9, .1, 2.9)], .14)
        twig([(1.0, .1, 1.1), (1.7, .1, 2.0), (1.85, .1, 3.0)], .13)
        for x, z, t in ((-1.95, 3.05, 60), (-1.6, 2.2, 10), (-2.15, 2.5, 140), (1.9, 3.15, 110), (2.1, 2.45, 30), (1.45, 2.05, 150), (2.45, 1.5, 20)):
            sph((x, -.05, z), (.36, .1, .2), ["#5cc36a", "#79d07f"][int(x * 7) % 2], (0, -t, 0))
        with at(0, 0, .92, s=.78):
            nest()
            sph((0, 0, .3), (1.6, 1.6, .3), "#c79a4a")
            for x, y, t in ((-.55, -.25, 12), (.5, -.3, -14), (0, .4, 0)):
                sph((x, y, .92), (.42, .42, .56), "#8fdcf0", (0, t, 0))
                for k in range(5):
                    a = k * 1.3 + x
                    sph((x + .3 * math.cos(a), y - .36, .95 + .32 * math.sin(a)), (.045, .03, .045), "#4fa9c9", seg=12)
    elif i == 6:                                    # a dog's house: his bowl, and a bone over the door
        with at(0, 0, 0, rz=-20):
            box((0, .2, .1), (2.9, 2.3, .2), "#a8713a", .05)
            box((0, .2, 1.1), (2.5, 1.9, 1.9), "#3b9ae6", .08)
            for k in range(4):
                box((0, -.76, .42 + k * .46), (2.46, .05, .03), "#2b7fc4", .01)
            poly((0, .2, 2.02), [(-1.62, 0), (1.62, 0), (0, 1.28)], 1.9, "#3b9ae6", b=.06)
            for t in (-1, 1):
                box((t * .86, .1, 2.68), (2.24, 2.5, .2), "#ef4a43", .07, (0, t * 38, 0))
            for r, y, c in ((.66, -.8, "#ffffff"), (.53, -.85, "#33231d")):
                door = [(-r, 0), (r, 0)] + [(r * math.cos(.196 * k), .92 + r * math.sin(.196 * k)) for k in range(17)]
                poly((0, y, .21), door, .12, c, b=.02)
            cyl((0, -.86, 2.32), .09, .5, "#fff6e2", (0, 90, 0), b=.02)
            for t in (-1, 1):
                for u in (-1, 1):
                    sph((t * .3, -.86, 2.32 + u * .09), .12, "#fff6e2", seg=18)
        lathe([(0, .02), (.62, .02), (.5, .36), (.42, .36), (.38, .2), (0, .18)], lambda z: "#ffc928", (1.75, -1.35, 0))
        for x, y in ((1.62, -1.45), (1.9, -1.42), (1.76, -1.2)):
            sph((x, y, .3), .13, "#a8683e", seg=18)
        for x, y, s in ((-2.05, -.7, 1.1), (2.45, -.2, 1.0), (-1.5, -1.35, .8)):
            grass((x, y, 0), s)
    else:                                           # a beaver's lodge: a heap of sticks in the water
        lathe([(0, 0), (2.65, 0), (2.72, .1), (2.6, .2), (0, .22)], lambda z: mat("#4fb2ee", .1, 1))
        for r in (2.1, 1.75):
            tor((0, 0, .22), r, .025, "#c9ecff")
        q = random.Random(5)
        sph((0, .1, .2), (1.6, 1.25, 1.7), "#7a5232")
        for k in range(120):
            a, f = q.uniform(0, 6.283), q.uniform(.02, 1.3)
            x, y, z = 1.62 * math.cos(a) * math.cos(f), .1 + 1.27 * math.sin(a) * math.cos(f), .22 + 1.7 * math.sin(f)
            cyl((x, y, z), q.uniform(.06, .1), q.uniform(.9, 1.7), q.choice(["#a8713a", "#8a5a38", "#c08a5a", "#6f4a2e"]),
                (q.uniform(58, 122), q.uniform(-24, 24), math.degrees(a) + q.uniform(-60, 60)), b=.01, v=10)
        sph((-.1, -1.28, .42), (.5, .22, .42), "#2a1a10")
        for x, y, z, t in ((-1.2, -1.35, .5, 35), (1.3, -1.2, .5, -50), (.7, -1.5, .34, 80)):
            sph((x, y, z), (.3, .1, .16), "#5cc36a", (0, t, 20))
        for x, y in ((-2.2, .2), (2.15, .3), (2.35, -.1)):      # reeds
            for k in range(2):
                tube([(x + k * .16, y, .2), (x + k * .2, y, 1.4 - k * .3)], .035, "#4fa65a")
                cyl((x + k * .2, y, 1.52 - k * .3), .085, .42, "#8a5a38", b=.04)


# ---- Baby to Big! and Put in Order: the stages no emoji has (content.js names them "grow:0"...).
@toy(300, 300, 7, 4)
def t_grow(i):
    if i == 0:                                      # a butterfly's eggs, on a leaf
        stage((0, -10, 6.4), (0, 0, .35), 92)
        leaf((.05, 0, .22), 2.0, "#46b257", 24, -7, "#a6e79a")
        for x, y in ((-.62, -.3), (-.28, -.42), (-.42, -.02), (-.05, -.16), (.24, -.32), (.1, .12), (-.2, .24)):
            sph((x, y, .52), (.155, .155, .19), "#fff3a6", seg=24)
    elif i == 1:                                    # a chrysalis, hanging from a twig
        stage((0, -13, 3.0), (0, 0, 1.75), 100, False)
        twig([(-1.7, 0, 3.2), (-.5, 0, 3.4), (.6, 0, 3.3), (1.7, 0, 3.45)], .13)
        for x, z, t, c in ((1.25, 3.62, -28, "#5cc36a"), (-1.15, 3.55, 30, "#79d07f"), (1.75, 3.18, 34, "#79d07f"), (-1.7, 2.94, -30, "#5cc36a")):
            sph((x, -.1, z), (.42, .12, .22), c, (0, t, 0))
        tube([(0, 0, 3.32), (0, 0, 2.9)], .05, "#e9e2cf")
        lathe([(0, .25), (.24, .5), (.52, 1.05), (.66, 1.65), (.6, 2.2), (.36, 2.68), (.1, 2.95), (0, 3.0)], lambda z: "#8fd66b")
        for z, r in ((1.0, .5), (1.32, .6), (1.64, .665)):
            tor((0, 0, z), r - .015, .035, "#6fbd52")
        for k in range(9):
            a = -math.pi / 2 + (k - 4) * .34
            sph((.605 * math.cos(a), .605 * math.sin(a), 2.18), .055, mat("#ffcf3a", .2, .8, .1, .5), seg=16)
    elif i == 2:                                    # frogspawn: jelly balls with a dot in each
        stage((0, -10, 6.2), (0, 0, .4), 92)
        lathe([(0, 0), (2.0, 0), (2.06, .08), (1.96, .16), (0, .18)], lambda z: mat("#5ab8ef", .1, 1))
        jelly = mat("#e4f6ff", .05, 1, .1, 0, .2)
        for x, y, z in ((0, 0, .5), (-.62, -.1, .46), (.6, -.08, .46), (-.32, -.58, .44), (.34, -.6, .44), (-.34, .5, .48), (.36, .48, .48), (-.95, -.6, .4), (.98, -.55, .4), (0, -.2, .95), (-.5, .22, .92), (.48, .2, .92)):
            sph((x, y, z), .36, jelly)
            sph((x, y, z), .17, "#1d1c26", seg=20)
    elif i == 3:                                    # a tadpole with its first back legs
        stage((0, -13, 3.2), (.25, 0, 1.0), 104)
        with at(-.55, 0, .98, rz=-14):
            sph((0, 0, 0), (.95, .74, .78), "#5f8f4a")
            sph((-.1, -.1, -.2), (.78, .62, .54), "#a9cf86")
            tube([(.7, 0, .05), (1.4, 0, .2), (2.0, .05, -.05), (2.55, .05, .22)], .27, "#5f8f4a", taper=[1.5, 1.0, .7, .2])
            poly((1.62, 0, .1), [(-.95, 0), (-.3, .46), (.5, .36), (1.0, .1), (.5, -.22), (-.3, -.36)], .06, "#86b56c", b=.02)
            for t in (-1, 1):
                tube([(.62, t * .5, -.42), (.95, t * .72, -.62), (.72, t * .8, -.84)], .1, "#5f8f4a", taper=[1.2, 1, .8])
            for t in (-1, 1):
                eye((-.5, t * .3 - .42, .3), .2)
            smile((-.42, -.7, -.12), .34, .03)
    elif i == 4:                                    # a young tree, tied to its stake
        stage((0, -13.5, 3.4), (0, 0, 1.52), 122)
        lathe([(0, 0), (1.1, 0), (1.0, .2), (.5, .34), (0, .36)], lambda z: "#8a5a38")
        cyl((0, 0, 1.2), .075, 2.0, "#9a6a44", r2=.05)
        cyl((.42, .1, .9), .06, 1.8, "#e0b070")
        tube([(0, -.09, 1.2), (.24, -.12, 1.22), (.44, 0, 1.2)], .045, "#ef4a43")
        for x, z, a in ((-.42, 1.75, 150), (.44, 1.95, 30), (-.4, 2.3, 135), (.38, 2.45, 45), (0, 2.75, 90), (-.2, 2.05, 160), (.22, 2.2, 20)):
            tube([(0, 0, z - .22), (x * .5, 0, z)], .035, "#9a6a44")
            sph((x, -.05, z + .06), (.36, .13, .2), "#5cc36a" if x > 0 else "#79d07f", (0, -a if x > 0 else 180 - a, 0))
        for x, y in ((-.9, -.35), (.95, -.3)):
            grass((x, y, .02), .9)
    elif i == 5:                                    # a zoo: its gate, and who is looking over it
        stage((0, -16, 3.6), (0, 0, 1.88), 100)
        for t in (-1, 1):
            box((t * 1.75, 0, 1.25), (.56, .56, 2.5), "#e8836a", .06)
            box((t * 1.75, 0, 2.58), (.74, .74, .2), "#fff0dc", .05)
            sph((t * 1.75, 0, 2.86), .24, "#ffc928")
        tube([(-1.75, 0, 2.9), (-1.1, 0, 3.72), (1.1, 0, 3.72), (1.75, 0, 2.9)], .13, "#3bb765")
        with at(-.72, .75, 0):                      # an elephant
            sph((0, 0, 1.5), (.78, .6, .8), "#9fb4cf")
            for t in (-1, 1):
                sph((t * .78, .1, 1.62), (.46, .12, .56), "#9fb4cf", (0, 0, t * 14))
                sph((t * .78, .0, 1.6), (.32, .1, .4), "#ffb9cf", (0, 0, t * 14))
                eye((t * .27, -.52, 1.74), .13, white=False)
            tube([(0, -.55, 1.45), (0, -.85, 1.1), (.05, -.8, .7)], .17, "#9fb4cf", taper=[1.2, 1, .8])
        with at(.72, .5, -.78):                     # a giraffe
            tube([(.1, 0, .2), (.06, 0, 1.6), (0, -.05, 2.7)], .27, "#ffc85a", taper=[1.3, 1, .9])
            for x, z in ((-.16, .9), (.2, 1.3), (-.12, 1.75), (.17, 2.15)):
                sph((x + .04, -.22, z), (.11, .06, .13), "#c77b30", seg=18)
            sph((0, -.1, 3.0), (.36, .4, .32), "#ffc85a")
            sph((0, -.42, 2.86), (.27, .26, .2), "#fff0dc")
            for t in (-1, 1):
                sph((t * .42, 0, 3.12), (.2, .07, .1), "#ffc85a", (0, t * -20, 0))
                cyl((t * .15, .02, 3.36), .04, .24, "#c77b30")
                sph((t * .15, .02, 3.5), .075, "#c77b30", seg=16)
                eye((t * .2, -.4, 3.08), .09, white=False)
        for k in range(8):                          # the gate itself
            x = -1.3 + k * .371
            cyl((x, -.12, .72), .055, 1.35, "#2f6fd0")
            sph((x, -.12, 1.42), .085, "#2f6fd0", seg=16)
        for z in (.32, 1.05):
            cyl((0, -.12, z), .05, 2.95, "#2f6fd0", (0, 90, 0))
    else:                                           # three: a big 3, and three stars for it
        stage((0, -13.5, 3.2), (0, 0, 1.55), 98)
        tube([(-.85, 0, 2.62), (-.35, 0, 3.12), (.75, 0, 3.0), (.72, 0, 2.05), (-.15, 0, 1.86)], .34, "#8a5cf0")
        tube([(.12, .01, 1.84), (1.05, 0, 1.75), (.95, 0, .42), (-.4, 0, .3), (-1.0, 0, .85)], .34, "#8a5cf0")
        for x, z in ((-1.55, 2.0), (1.65, 2.5), (1.75, .55)):
            star((x, -.1, z), .36, "#ffc928", .2)


def shoot(path, w, h, draft, clear, build):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    J.MATS.clear()
    J.MESH.clear()
    J.CUR, J.R = None, random.Random(7)
    build()
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 14 if draft else int(os.environ.get("SAMPLES", 36))
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 5
    s.cycles.sample_clamp_indirect = 6
    s.render.threads_mode = "FIXED"
    s.render.threads = int(os.environ.get("THREADS", "2"))
    s.render.film_transparent = clear
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.resolution_percentage = 40 if draft else 100
    s.view_settings.view_transform = "Standard"
    s.view_settings.exposure = -.1
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if clear else "RGB"
    s.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


# ---- What's Missing?: four things, whole and with each of their three parts gone
# (scripts/content.js FIXABLE_SCENES, in its order: a test holds the two together).
@toy(480, 480, 16, 4)
def t_fixit(i):
    who, gone = i // 4, i % 4                       # 0: nothing is gone
    has = lambda k: gone != k
    stage((0, -14, 3.4), (0, 0, 1.75), 96)
    if who == 0:                                    # a friendly round face: eyes, nose, mouth
        sph((0, 0, 1.75), (1.55, 1.3, 1.5), "#ffd977")
        cheeks(.98, -.98, 1.42, .2)
        for t in (-1, 1):
            sph((t * 1.56, .05, 1.8), (.2, .26, .32), "#ffcb52")
        for k in range(3):
            tube([(-.18 + k * .18, 0, 3.16), (-.24 + k * .24, -.04, 3.48)], .06, "#b9691c")
        if has(1):
            for t in (-1, 1):
                eye((t * .56, -1.16, 2.06), .3)
        if has(2):
            sph((0, -1.36, 1.62), (.24, .24, .2), "#f08a3c")
        if has(3):
            half = lambda r, q: [(r * math.cos(t), q * math.sin(t)) for t in [math.pi + math.pi * k / 18 for k in range(19)]]
            with at(0, -1.24, 1.26, rx=-14):         # a big open smile
                poly((0, 0, 0), half(.66, .62), .16, "#8c2233", b=.05)
                poly((0, -.07, -.3), half(.36, .22), .1, "#ff7d8f", b=.03)
                box((0, -.08, -.07), (1.02, .08, .15), "#ffffff", .03)
    elif who == 1:                                  # a house: roof, door, window
        box((0, 0, 1.05), (2.7, 1.9, 2.1), "#ffd98a", .1)
        box((0, 0, .1), (2.86, 2.06, .2), "#c9a27a", .06)
        if has(1):
            poly((0, 0, 2.05), [(-1.72, 0), (1.72, 0), (0, 1.34)], 2.3, "#e8503f", b=.09)
            box((.86, .3, 2.98), (.42, .42, .9), "#b9604a", .05)
        if has(2):
            box((.55, -.97, .75), (.82, .16, 1.42), "#8a5a2b", .08)
            box((.55, -1.05, .75), (.62, .06, 1.2), "#a8713a", .05)
            sph((.8, -1.12, .72), .08, "#ffd23f")
        if has(3):
            box((-.66, -.97, 1.25), (.94, .14, .94), "#ffffff", .06)
            box((-.66, -1.04, 1.25), (.74, .08, .74), mat("#8fd3ff", .1, 1, .25), .04)
            box((-.66, -1.09, 1.25), (.74, .05, .07), "#ffffff", .02)
            box((-.66, -1.09, 1.25), (.07, .05, .74), "#ffffff", .02)
    elif who == 2:                                  # a flower: petals, stem, leaf
        lathe([(0, 0), (.62, 0), (.84, .74), (.92, .78), (.92, .9), (.74, .9), (.7, .8), (0, .78)], lambda z: "#e8804a")
        sph((0, 0, .8), (.7, .7, .12), "#6b4426")
        if has(2):
            tube([(0, 0, .8), (.06, 0, 1.4), (0, 0, 2.2)], .1, "#4caf50")
        if has(3):
            for t, z in ((-1, 1.3), (1, 1.5)):
                sph((t * .46, -.04, z), (.5, .12, .22), "#5cc75a", (0, t * -34, 0))
        if has(1):
            for k in range(8):
                a = math.pi * k / 4
                sph((.66 * math.cos(a), -.04, 2.55 + .66 * math.sin(a)), (.42, .16, .3), "#ff7fb6" if k % 2 else "#ff94c4", (0, -math.degrees(a), 0))
        sph((0, -.12, 2.55), (.42, .24, .42), "#ffc928")
        for t in (-1, 1):
            sph((t * .15, -.35, 2.62), (.05, .03, .08), INK)
        smile((0, -.35, 2.46), .14, .025, drop=.5)
    else:                                           # a snowman: eyes, a carrot nose, a hat
        S_ = mat("#f4f9ff", .6, .1)
        sph((0, 0, .82), (1.1, 1.02, .9), S_)
        sph((0, 0, 2.06), (.82, .78, .76), S_)
        for z in (.62, 1.0):
            sph((0, -1.0, z), .1, "#3a4152")
        tor((0, 0, 1.5), .6, .15, "#ef4a43")
        box((.4, -.66, 1.12), (.28, .16, .72), "#ef4a43", .06, (0, 8, 0))
        for t in (-1, 1):
            tube([(t * .95, 0, 1.1), (t * 1.42, -.06, 1.6), (t * 1.7, -.08, 1.76)], .055, "#8a5a2b")
        for k in range(5):
            x = -.3 + k * .15
            sph((x, -.76 + abs(x) * .16, 1.76 + abs(x) * .42 - .03), .05, "#3a4152")
        if has(1):
            for t in (-1, 1):
                sph((t * .28, -.7, 2.26), (.11, .08, .13), INK)
                sph((t * .28 - .04, -.78, 2.31), .035, "#ffffff")
        if has(2):
            tube([(0, -.7, 2.06), (.24, -1.0, 2.04), (.56, -1.2, 1.98)], .15, "#ff8a2a", taper=[1.1, .7, .12])
        if has(3):
            cyl((0, .02, 2.72), .9, .1, "#2f3650", b=.04)
            cyl((0, .02, 3.12), .58, .8, "#2f3650", b=.06)
            cyl((0, .02, 2.86), .6, .16, "#ef4a43", b=.03)


# ---- the countdown rocket: waiting on its pad, lit, and away.
@toy(360, 520, 3, 3)
def t_liftoff(i):
    up = (0, .12, .75)[i]
    stage((0, -14, 3.2), (0, 0, 1.95), 78)
    if i < 2:
        cyl((0, 0, .1), 1.3, .2, "#8b93a7", b=.05)
        cyl((0, 0, .22), 1.05, .08, "#ffc928", b=.03)
        for t in (-1, 1):
            tube([(t * 1.15, .3, .2), (t * 1.15, .3, 2.2)], .08, "#ef6a43")
            tube([(t * 1.15, .3, 1.9), (t * .6, .1, 1.9)], .06, "#ef6a43")
    with at(0, 0, .55 + up):
        lathe([(0, 0), (.42, 0), (.62, .5), (.68, 1.3), (.56, 2.1), (.3, 2.74), (0, 3.02)], lambda z: "#ef4a43" if z > 2.05 else ("#4a86f0" if .42 < z < .62 else "#f4f7ff"))
        tor((0, -.66, 1.5), .32, .08, "#ffc928", (90, 0, 0))
        sph((0, -.64, 1.5), (.3, .1, .3), mat("#8fe0ff", .06, 1, .3))
        for t in (-1, 1):
            sph((t * .1, -.75, 1.55), (.05, .03, .07), INK)
        smile((0, -.76, 1.43), .1, .02, drop=.5)
        for a in (0, 120, 240):                     # fins
            r = math.radians(a - 90)
            with at(0, 0, 0, rz=a):
                poly((.0, -.62, .0), [(-.05, .9), (.05, .9), (.05, -.32), (-.05, -.32)], .0 or .5, "#ef4a43", b=.02)
        for t in (-1, 1):
            poly((t * .58, 0, .2), [(0, .8), (t * .56, .1), (t * .56, -.42), (0, -.1)][::t], .14, "#ef4a43", b=.04)
        cyl((0, 0, -.06), .32, .2, "#5b6478", r2=.38)
        if i:
            h = (.62, 1.15)[i - 1]
            lathe([(0, -h), (.2, -h * .6), (.36, -h * .2), (.26, 0), (0, 0)], lambda z: mat("#ff7a1a", .4, 0, 1.1), p=(0, 0, -.14))
            lathe([(0, -h * .66), (.12, -h * .4), (.2, -h * .1), (.14, 0), (0, 0)], lambda z: mat("#ffe04a", .4, 0, 2.0), p=(0, -.22, -.14))
    if i:                                           # the smoke it leaves
        q = random.Random(3)
        for k in range(15 if i == 2 else 11):
            a = k * 2.4
            r = q.uniform(.5, 1.35)
            sph((r * math.cos(a), r * .7 * math.sin(a), .22 + q.uniform(0, .3)), q.uniform(.26, .46), mat("#ffffff", .9, 0, .12))


# ---- the back of a memory card (five games): a padded toy card with a star, a letter block or a note on it.
@toy(420, 340, 3, 3, True)
def t_cardback(i):
    sky("#ffffff", "#ffffff", power=.95)
    sun((40, 0, -36), 3.2)
    cam((0, -.9, 14), (0, 0, 0), 118)
    c, d, e = [("#7b6cf0", "#6a5ae0", "#ffd23e"), ("#3aa7e8", "#2b93d6", "#ffd23e"), ("#f0719f", "#e15a8c", "#fff3c4")][i]
    box((0, 0, -.3), (9, 7, .4), d, .02)
    for x in range(-8, 9):                          # quilted, like the lid of a toy box
        for y in range(-6, 7):
            if (x + y) % 2 == 0:
                sph((x * .52, y * .52, -.14), (.42, .42, .16), c, seg=24)
    cyl((0, 0, .06), .98, .2, "#ffffff", b=.08)
    if i == 0:
        star((0, 0, .3), .72, e, .26, rot=(0, 0, 0))
        for t in (-1, 1):
            sph((t * .17, -.02, .47), (.07, .1, .06), INK)
    elif i == 1:                                    # a building block with an A on it
        box((0, 0, .42), (1.1, 1.1, .6), e, .12)
        for t in (-1, 1):
            box((t * .17, 0, .76), (.14, .74, .12), "#e23636", .04, (0, 0, t * 24))
        box((0, -.12, .76), (.42, .13, .12), "#e23636", .04)
    else:                                           # a bell of a note, for the rhymes
        for t in (-.32, .34):
            sph((t, -.32, .34), (.25, .2, .18), "#6a4bd6", (0, 0, 20))
            box((t + .19, .12, .34), (.1, .86, .12), "#6a4bd6", .04)
        box((.2, .52, .34), (.78, .2, .14), "#6a4bd6", .05, (0, 0, 6))


# ---- Peekaboo's doors, six colors: each shut, and open on a cosy room for whoever is hiding.
@toy(320, 320, 12, 4)
def t_door(k):
    i, (c, lt) = k % 2, [("#e2654b", "#f08066"), ("#2b93d6", "#55aee6"), ("#4caf6d", "#70c78c"), ("#f2a52b", "#ffc154"), ("#7b6cf0", "#9a8ef8"), ("#ec5f9b", "#f886b6")][k // 2]
    stage((-.25, -14, 2.2), (-.25, 0, 1.62), 135)
    fr = "#fff4dc"
    if i == 1:                                      # the room behind it
        box((0, .9, 1.6), (2.3, .1, 3.1), "#ffe2a6", .02)
        box((0, .4, .06), (2.3, 1.0, .12), "#e9b97c", .02)
        for t in (-1, 1):
            box((t * 1.12, .4, 1.6), (.1, 1.0, 3.1), "#f7cf8a", .02)
        for k in range(5):
            sph((-.86 + k * .43, .8, 2.5 + (k % 2) * .16), .08, ["#ff7fb6", "#5ec8ff", "#7be08a", "#ff9f43", "#8a7bff"][k])
    for t in (-1, 1):
        box((t * 1.22, 0, 1.6), (.26, .5, 3.2), fr, .08)
    box((0, 0, 3.2), (2.72, .56, .28), fr, .09)
    box((0, -.1, .02), (2.72, .8, .14), "#d9a066", .05)
    with at(-1.06, -.12, 0, rz=-104 if i else 0):
        box((1.06, 0, 1.6), (2.1, .16, 3.0), c, .06)
        for z, h in ((2.45, .96), (1.02, 1.36)):
            for t in (-1, 1):
                box((1.06 + t * .48, -.09, z), (.74, .08, h), lt, .06)
        sph((1.9, -.2, 1.62), .13, "#ffd23e")
        heart((1.06, -.16, 1.82), .17, "#ffd23e", .08)


# ---- The Worry Box: open, one more little cloud asleep in it each time, then shut with a heart.
@toy(520, 440, 6, 3)
def t_worrybox(i):
    stage((0, -13, 5.4), (0, 0, 1.5), 80)
    a, b_ = "#8a7bff", "#6f5fe6"
    for y, h in ((-.98, 1.5), (.98, 1.5)):
        box((0, y, .78), (3.1, .18, h), a, .06)
    for t in (-1, 1):
        box((t * 1.5, 0, .78), (.18, 2.1, 1.5), a, .06)
    box((0, 0, .1), (3.0, 2.0, .16), b_, .04)
    box((0, 0, .9), (2.8, 1.8, .1), "#4f43b8", .02)
    for t in (-1, 1):
        box((t * .98, -1.09, .78), (.2, .08, 1.52), "#ffd23e", .03)
    heart((0, -1.12, .82), .34, "#ff7fb6", .12)
    n = min(i, 4)
    for k in range(n):
        x, y = [(-.78, .3), (.72, .34), (-.12, -.3), (.98, -.4)][k]
        with at(x, y, 1.34):
            for q, r in ((-.3, .3), (0, .4), (.32, .3)):
                sph((q, 0, .1 if q else .2), (r, r * .86, r * .84), mat(["#dfe9ff", "#e8dcff", "#d8f3ff", "#ffe2ef"][k], .7, .1))
            for t in (-1, 1):                       # asleep
                tube([(t * .13 - .07, -.36, .2), (t * .13, -.38, .15), (t * .13 + .07, -.36, .2)], .022, INK)
    if i == 5:
        box((0, 0, 1.66), (3.36, 2.34, .34), a, .12)
        box((0, 0, 1.86), (2.9, 1.9, .16), b_, .07)
        heart((0, -.1, 2.12), .5, "#ff7fb6", .24, rot=(28, 0, 0))
    else:
        with at(0, 1.06, 1.5, rx=-108):
            box((0, -1.1, 0), (3.36, 2.3, .3), a, .12)
            box((0, -1.1, -.16), (2.9, 1.86, .1), "#cfc7ff", .04)


# the worries: four little rain clouds, each with its own face
@toy(300, 240, 4, 4)
def t_worries(i):
    stage((0, -14, 1.6), (0, 0, 1.12), 150, floor=False)
    c = mat(["#a9bcd8", "#b9b0dc", "#9cc3d6", "#c3b4c9"][i], .72, .1)
    for x, z, r in ((-.86, .84, .56), (-.34, 1.24, .7), (.36, 1.18, .74), (.9, .82, .54), (0, .74, .68)):
        sph((x, 0, z), (r, r * .8, r * .88), c)
    for t in (-1, 1):
        eye((t * .34, -.62, 1.08), .14, look=(0, -.3), white=False)
        w = t * (-.12 if i != 2 else .12)           # worried brows; the cross one's point down
        tube([(t * .34 - .15, -.68, 1.36 - w), (t * .34 + .15, -.68, 1.36 + w)][::1] if i != 3 else [(t * .34 - .13, -.68, 1.42), (t * .34 + .13, -.68, 1.42)], .035, INK)
    if i == 0:
        tube([(-.17, -.68, .7), (0, -.7, .79), (.17, -.68, .7)], .035, INK)
    elif i == 1:                                    # a wobbly mouth
        tube([(-.2, -.68, .74), (-.1, -.7, .79), (0, -.7, .73), (.1, -.7, .79), (.2, -.68, .74)], .032, INK)
    elif i == 2:
        tube([(-.16, -.68, .72), (.16, -.68, .72)], .036, INK)
    else:
        sph((0, -.66, .72), (.11, .05, .14), "#8c2233")
    if i in (0, 1):
        sph((.52, -.62, .82), (.07, .05, .11), mat("#5ec8ff", .1, 1))
    cheeks(.62, -.58, .84, .1)
    for k, x in enumerate((-.62, 0, .62)):          # drips
        sph((x, 0, .1 - (k % 2) * .14), (.07, .07, .13), mat("#5ec8ff", .1, 1))


# ---- Team House Build: the plot, then the floor, a wall, a window, the door, the roof, a flag (content.js HOUSE_STEPS).
@toy(600, 560, 7, 4)
def t_cottage(i):
    stage((0, -15, 3.8), (0, 0, 1.92), 92)
    lathe([(0, 0), (2.5, 0), (2.56, .1), (2.4, .2), (0, .22)], lambda z: "#7ccf63" if z > .12 else "#b98a5a")
    for x, y in ((-2.0, -.9), (1.96, -.86), (-2.12, .3), (2.1, .3)):
        flower((x, y, .18), ["#ff6fa3", "#ffb03a", "#8a7bff", "#ff6fa3"][int(x > 0) + 2 * int(y > 0)], .42, face=False)
    if i == 0:                                      # string and pegs: where it will stand
        for x in (-1.5, 1.5):
            for y in (-1.0, 1.0):
                cyl((x, y, .42), .07, .5, "#b9691c")
        for a_, b_ in (((-1.5, -1), (1.5, -1)), ((-1.5, 1), (1.5, 1)), ((-1.5, -1), (-1.5, 1)), ((1.5, -1), (1.5, 1))):
            tube([(a_[0], a_[1], .58), (b_[0], b_[1], .58)], .025, "#ffffff")
    if i >= 1:
        box((0, 0, .34), (3.3, 2.3, .28), "#a8713a", .06)
        for k in range(6):
            box((-1.35 + k * .54, -.02, .49), (.5, 2.24, .05), "#c48a4e", .02)
    if i >= 2:
        box((0, .12, 1.45), (2.8, 1.8, 1.96), "#e8836a", .06)
        for r in range(6):                          # brick by brick
            for k in range(6):
                x = -1.17 + k * .47 + (.23 if r % 2 else 0)
                if abs(x) < 1.26:
                    box((x, -.79, .64 + r * .32), (.42, .08, .26), "#f0957c" if (r + k) % 3 else "#dc7459", .04)
    if i >= 3:
        for w, d, c in ((.92, .16, "#ffffff"), (.72, .2, mat("#8fd3ff", .1, 1, .25))):
            box((-.66, -.86, 1.6), (w, d, w), c, .05)
        box((-.66, -.98, 1.6), (.72, .05, .07), "#ffffff", .02)
        box((-.66, -.98, 1.6), (.07, .05, .72), "#ffffff", .02)
        box((-.66, -1.0, 1.08), (1.0, .26, .14), "#4caf6d", .05)
        for k in range(4):
            sph((-1.0 + k * .23, -1.04, 1.22), .1, ["#ff6fa3", "#ffd23e", "#ff6fa3", "#ffd23e"][k])
    if i >= 4:
        box((.62, -.88, 1.2), (.86, .18, 1.42), "#ffffff", .06)
        box((.62, -.95, 1.18), (.7, .14, 1.3), "#2b93d6", .07)
        sph((.86, -1.06, 1.16), .07, "#ffd23e")
        box((.62, -1.3, .5), (.9, .5, .14), "#d9d2c5", .05)
    if i >= 5:
        poly((0, .12, 2.42), [(-1.86, 0), (1.86, 0), (0, 1.3)], 2.3, "#5b6bd6", b=.1)
        for r in range(4):
            y_ = 2.5 + r * .28
            half = 1.64 - r * .4
            tube([(-half, -1.08, y_), (half, -1.08, y_)], .045, "#7584e6")
        cyl((0, -1.04, 2.86), .26, .12, "#ffffff", (90, 0, 0), b=.04)
        cyl((0, -1.1, 2.86), .18, .1, mat("#8fd3ff", .1, 1, .25), (90, 0, 0), b=.03)
    if i >= 6:
        cyl((0, .1, 4.05), .045, 1.0, "#f4f4f4")
        sph((0, .1, 4.56), .08, "#ffd23e")
        poly((.4, .1, 4.32), [(-.36, -.24), (.44, .02), (-.36, .26)], .06, "#e23636", b=.03)
        box((1.0, .5, 3.3), (.4, .4, .8), "#e8836a", .05)


# ---- Team Pizza Party: the empty board, then ONE slice in each frame, all under one camera, so the page
# lays them over each other and he takes a slice off the pizza itself.
@toy(560, 560, 7, 4)
def t_pizza(i):
    sky("#ffffff", "#ffffff", power=.95)
    sun((40, 0, -36), 3.2)
    cam((0, -7, 14), (0, 0, .1), 103)
    if i == 0:
        lathe([(0, 0), (2.36, 0), (2.44, .1), (2.36, .2), (2.2, .16), (0, .16)], lambda z: "#d9a066")
        me = bpy.data.meshes.new("floor")
        me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
        o = bpy.data.objects.new("floor", me)
        bpy.context.collection.objects.link(o)
        o.is_shadow_catcher = True
        return
    slice_(math.radians(90 - 60 * (i - 1)), .05)


def slice_(mid, out):
    """One sixth of a pizza, its point at the middle, pushed out a crumb so the cuts show."""
    dx, dy = out * math.cos(mid), out * math.sin(mid)
    h = math.radians(29)
    arc_ = lambda r, k=12: [(dx + r * math.cos(mid - h + 2 * h * t / k), dy + r * math.sin(mid - h + 2 * h * t / k)) for t in range(k + 1)]
    poly((0, 0, .26), [(dx, dy)] + arc_(2.0), .16, "#eab765", (0, 0, 0), b=.04)
    poly((0, 0, .36), [(dx + .1 * math.cos(mid), dy + .1 * math.sin(mid))] + arc_(1.78), .1, mat("#ffd75e", .3, .6), (0, 0, 0), b=.04)
    tube([(x, y, .36) for x, y in arc_(1.92)], .17, "#dd9a4a")
    q = random.Random(int(math.degrees(mid)) + 7)
    for r, a in ((.78, -.03), (1.36, -.24), (1.36, .24)):
        x, y = dx + r * math.cos(mid + a), dy + r * math.sin(mid + a)
        cyl((x, y, .44), .22, .08, "#d8432f", b=.03)
        cyl((x, y, .47), .16, .05, "#e65a44", b=.02)
    for r, a in ((1.06, .2), (1.08, -.22), (1.62, .02)):
        sph((dx + r * math.cos(mid + a), dy + r * math.sin(mid + a), .45), (.12, .07, .04), "#4caf50", (0, 0, q.uniform(0, 180)))


# their plates: 0 to 3 slices
@toy(320, 240, 4, 4)
def t_plates(i):
    stage((0, -13, 8.6), (0, 0, .2), 134)
    lathe([(0, 0), (1.1, 0), (1.7, .16), (1.86, .3), (1.8, .34), (1.16, .16), (0, .14)], lambda z: "#ffffff" if z < .27 else "#5ec8ff")
    for k in range(i):
        one = i == 1
        with at(0 if one else [-.62, .62, 0][k], -.72 if one else [-.52, -.52, -.94][k], .12 + k * .05):
            mini(math.radians(90 if one else [112, 68, 90][k]))

def mini(mid):
    k, h = .72, math.radians(28)
    arc_ = lambda r: [(r * math.cos(mid - h + 2 * h * t / 10), r * math.sin(mid - h + 2 * h * t / 10)) for t in range(11)]
    poly((0, 0, .16), [(0, 0)] + arc_(2.0 * k), .1, "#eab765", (0, 0, 0), b=.03)
    poly((0, 0, .23), [(.06 * math.cos(mid), .06 * math.sin(mid))] + arc_(1.78 * k), .07, mat("#ffd75e", .3, .6), (0, 0, 0), b=.03)
    tube([(x, y, .24) for x, y in arc_(1.92 * k)], .11, "#dd9a4a")
    for r, a in ((.78, -.03), (1.36, -.24), (1.36, .24)):
        cyl((r * k * math.cos(mid + a), r * k * math.sin(mid + a), .29), .14, .06, "#d8432f", b=.02)


# ---- Team Bridge: a river between two banks, and one more stone across it each time.
@toy(680, 240, 7, 3)
def t_bridge(i):
    stage((0, -15, 7.6), (0, 0, .02), 138, floor=False)
    for t in (-1, 1):                               # the banks
        with at(t * 3.05, 0, 0):
            lathe([(0, -.7), (1.06, -.7), (1.24, -.1), (1.18, .3), (1.04, .42), (0, .44)], lambda z: "#7ccf63" if z > .16 else "#b98a5a")
        grass((t * 3.3, .7, .4), .7)
        flower((t * 3.62, -.3, .4), "#ff6fa3" if t < 0 else "#ffb03a", .4, face=False)
    rnd = lambda w, h, r=.7, k=8: [(sx * (w - r) + r * math.cos(a), sy * (h - r) + r * math.sin(a)) for (sx, sy, a0) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(a0 + 90 * q / k) for q in range(k + 1)]]
    poly((0, 0, -.42), rnd(2.9, 1.3), .5, mat("#4db8ec", .12, 1), (0, 0, 0), b=.12)
    q = random.Random(5)
    for k in range(9):                              # ripples
        x, y = -2.0 + k * .5, [.98, -.98, .8][k % 3] + q.uniform(-.1, .1)
        tube([(x - .22, y, -.14), (x, y + .07, -.13), (x + .22, y, -.14)], .03, "#d8f3ff")
    for k in range(i):
        x = -1.6 + k * .64
        stone((x, 0, .04), .43, ["#a9adba", "#bdb6ab", "#949db0"][k % 3], 11 + k, .62)


# ---- Team Balance: the post, the beam, a pan and a block, apart, so the page can tip the beam and hang the pans level.
@toy(560, 400, 4, 2)
def t_scale(i):
    if i == 0:
        stage((0, -15, 2.0), (0, 0, 1.3), 128)
        lathe([(0, 0), (.96, 0), (1.0, .12), (.7, .26), (.24, .34), (.17, .6), (.15, 2.3), (.24, 2.42), (0, 2.5)], lambda z: "#ffb03a" if z < .4 else "#ffd23e")
        return
    stage((0, -15, 1.4), (0, 0, 1.3), 128, floor=False)
    if i == 1:
        tube([(-1.82, 0, 1.24), (-1.0, 0, 1.36), (0, 0, 1.42), (1.0, 0, 1.36), (1.82, 0, 1.24)], .13, "#e2654b")
        sph((0, -.1, 1.42), .3, "#ffd23e")
        star((0, -.42, 1.42), .2, "#ffffff", .07)
        for t in (-1, 1):
            sph((t * 1.82, 0, 1.24), .19, "#ffd23e")
    elif i == 2:
        for t in (-1, 1):
            tube([(0, 0, 2.5), (t * 1.36, 0, .92)], .035, "#ffd23e")
        tor((0, 0, 2.5), .12, .045, "#ffd23e")
        lathe([(0, .5), (.9, .5), (1.36, .74), (1.56, .98), (1.48, 1.0), (1.26, .82), (.86, .62), (0, .62)], lambda z: "#5ec8ff")
    else:
        box((0, 0, 1.3), (1.9, 1.9, 1.9), "#4a90e8", .24)
        for t in (-1, 1):
            eye((t * .36, -.98, 1.5), .17, white=False)
        smile((0, -.98, 1.16), .3, .05, drop=.6)


# ---- Pop the Bubbles: a soap bubble, and its pop.
@toy(260, 260, 2, 2)
def t_bubble(i):
    stage((0, -14, 1.5), (0, 0, 1.5), 166, floor=False)
    if i == 0:
        sph((0, 0, 1.5), 1.42, mat("#8fd6ff", .02, 1, 0, 0, .46))
        tor((0, 0, 1.5), 1.36, .05, mat("#ffffff", .1, 1, .5), (90, 0, 0))
        for a0, a1, r, c in ((112, 160, 1.18, "#ffffff"), (170, 178, 1.18, "#ffffff"), (-62, -18, 1.2, "#ffc4ea"), (-6, 26, 1.24, "#c9ffd9")):
            tube([(r * math.cos(math.radians(a0 + (a1 - a0) * k / 8)), -.7, 1.5 + r * math.sin(math.radians(a0 + (a1 - a0) * k / 8))) for k in range(9)], .06, mat(c, .2, 1, .6))
    else:
        for k in range(10):
            a = math.radians(36 * k)
            r = 1.05 if k % 2 else .82
            sph((r * math.cos(a), 0, 1.5 + r * math.sin(a)), (.2 if k % 2 else .13, .1, .1), mat("#5ec8ff", .05, 1, .2), (0, -36 * k, 0))


# ---- The little engine at the head of the letters, the days and the months: 0 waits, 1 puffs.
@toy(340, 300, 2, 2)
def t_loco(i):
    stage((0, -14, 1.9), (0, 0, 1.42), 146)
    with at(.1, 0, 0):
        box((.1, 0, .62), (2.9, 1.0, .22), "#3a4a6b", .06)
        cyl((-.5, 0, 1.2), .56, 1.7, "#e2453c", (0, 90, 0), b=.08)
        for x in (-1.0, -.4, .16):
            tor((x, 0, 1.2), .565, .045, "#ffd23e", (0, 90, 0))
        cyl((-1.38, 0, 1.2), .5, .14, "#ffd23e", (0, 90, 0), b=.05)
        box((.92, 0, 1.36), (1.16, 1.06, 1.36), "#2b93d6", .1)
        box((.92, 0, 2.12), (1.42, 1.24, .18), "#ffd23e", .08)
        box((.92, -.52, 1.66), (.7, .08, .52), mat("#d8f3ff", .1, 1, .2), .05)
        cyl((-.98, 0, 1.92), .17, .5, "#3a4a6b", b=.03)
        cyl((-.98, 0, 2.2), .27, .16, "#ffd23e", r2=.22, b=.04)
        sph((-.22, 0, 1.8), (.22, .22, .2), "#ffd23e")
        eye((-1.02, -.5, 1.36), .15, look=(-.4, 0), white=True)
        smile((-1.02, -.6, 1.08), .16, .035, drop=.7)
        for x, r in ((-.92, .36), (-.12, .36), (.88, .46)):
            wheel((x, -.5, r), r, .16, tyre="#2d2c38", hub="#ffd54a")
        box((-.52, -.62, .36), (.86, .07, .09), "#c9d3de", .03)
        poly((-1.66, 0, .34), [(-.34, -.3), (.2, -.3), (.2, .22)], .9, "#ffd23e", b=.05)
    if i:
        for x, z, r in ((-.86, 2.5, .24), (-.62, 2.72, .3), (-.24, 2.78, .24)):
            sph((x, 0, z), r, mat("#ffffff", .8, 0))


# ---- Sink or Float's tank: sand, a little castle, and water up to the line.
@toy(640, 480, 1, 1)
def t_tank(i):
    stage((0, -15, 3.0), (0, 0, 1.62), 128)
    W_ = 2.5
    box((0, 0, .1), (2 * W_ + .24, 2.1, .2), "#ffb03a", .07)
    box((0, 0, .32), (2 * W_, 1.86, .3), mat("#f2d79a", .8, 0), .08)
    q = random.Random(3)
    for k in range(16):
        sph((q.uniform(-2.2, 2.2), q.uniform(-.8, .2), .48), q.uniform(.05, .11), q.choice(["#ffffff", "#ff9db0", "#c9b48a", "#8fd3ff"]), seg=16)
    for t, c in ((-1.86, "#ff8a5c"), (1.92, "#8a7bff")):
        for k in range(3):
            tube([(t + (k - 1) * .16, .5, .44), (t + (k - 1) * .24, .5, .9), (t + (k - 1) * .2 + .1, .5, 1.3 - .2 * abs(k - 1))], .075, "#58c08a" if k % 2 else "#74d69f")
    with at(1.2, .5, .42, s=.42):
        for x in (-.7, .7):
            box((x, 0, .6), (.6, .6, 1.2), "#f3c98b", .05)
            cyl((x, 0, 1.45), .42, .6, "#ff8a5c", r2=.03, b=.03)
        box((0, 0, .42), (.9, .5, .84), "#f3c98b", .05)
        cyl((0, -.26, .24), .2, .1, "#8a5a38", (90, 0, 0), b=0)
    box((0, 0, 1.36), (2 * W_ - .1, 1.7, 1.86), mat("#7fd0f5", .05, 1, 0, 0, .34), .06)
    box((0, 0, 2.28), (2 * W_ - .12, 1.68, .05), mat("#d6f3ff", .05, 1, .3, 0, .75), .02)
    for t in (-1, 1):                               # the glass
        box((t * W_, -.9, 1.66), (.09, .09, 2.9), mat("#ffffff", .1, 1, .2, 0, .85), .03)
        box((t * W_, .9, 1.66), (.09, .09, 2.9), mat("#ffffff", .1, 1, .2, 0, .5), .03)
    for y in (-.9, .9):
        box((0, y, 3.1), (2 * W_ + .1, .1, .1), "#ffb03a", .03)
    for t in (-1, 1):
        box((t * W_, 0, 3.1), (.1, 1.9, .1), "#ffb03a", .03)
    tube([(-2.24, -.93, 1.3), (-2.24, -.93, 2.7)], .035, mat("#ffffff", .1, 1, .6, 0, .7))


# ---- The theatre: 0-3 the curtain going up a little at a time (its hem where the page's own clip is), 4 the stage behind it.
CURT = [.02, .4, .73, 2.36]
@toy(560, 480, 5, 3)
def t_curtain(i):
    stage((0, -15, 1.75), (0, 0, 1.62), 124, floor=False)
    if i == 4:
        box((0, .7, 1.6), (3.5, .1, 3.0), "#2c3a78", .02)
        for x, z, r in ((-1.2, 2.3, .06), (-.6, 2.62, .045), (.3, 2.36, .06), (1.1, 2.6, .05), (1.4, 2.0, .045), (-1.44, 1.7, .045)):
            star((x, .6, z), r * 2.4, mat("#ffe58a", .4, 0, .8), .04)
        box((0, .1, .16), (3.6, 1.4, .3), "#c98b4e", .05)
        for k in range(7):
            box((-1.56 + k * .52, .08, .32), (.49, 1.36, .03), "#dba268", .01)
        cyl((0, 0, .345), .95, .02, mat("#fff1b8", .5, 0, .5), b=0)
        return
    hem = .34 + CURT[i]
    with at(0, -.42, 0):                            # the drape: soft folds, a gold hem
        n = 15
        for k in range(n):
            x = -1.56 + k * 3.12 / (n - 1)
            top = 3.0
            if top - hem > .3:
                cyl((x, .05 * (k % 2), (top + hem) / 2), .155, top - hem, "#d8324f" if k % 2 else "#c02643", b=.05)
                sph((x, -.02 + .05 * (k % 2), hem + .05), (.165, .17, .075), "#ffd23e")
        for k in range(8):                          # the scalloped top
            sph((-1.5 + k * .43, -.14, 2.78), (.25, .13, .26), "#e8506a")
            sph((-1.5 + k * .43, -.24, 2.56), .05, "#ffd23e")
    for t in (-1, 1):                               # the gold arch he looks through
        box((t * 1.86, -.5, 1.62), (.36, .4, 3.0), "#ffc53d", .09)
        for z in (.5, 1.2, 1.9, 2.6):
            sph((t * 1.86, -.73, z), .1, "#fff3c4")
        box((t * 1.86, -.5, .14), (.52, .54, .3), "#f2a52b", .07)
        box((t * 1.86, -.5, 3.1), (.52, .54, .28), "#f2a52b", .07)
    box((0, -.5, 3.2), (4.1, .46, .42), "#ffc53d", .1)
    for k in range(9):
        sph((-1.68 + k * .42, -.76, 3.2), .085, "#fff3c4")
    star((0, -.8, 3.3), .34, "#ff7fb6", .16)


# ---- Fullest Glass: a little, a half, nearly full (logic.js makeGlassPick: 20, 50, 80).
@toy(240, 330, 3, 3)
def t_glass(i):
    stage((0, -14, 3.0), (0, 0, 1.26), 156)
    z0, h = .16, 2.3
    r = lambda z: .66 + .13 * (z - z0) / h
    top = z0 + h * [.2, .5, .8][i]
    lathe([(0, z0), (r(z0) - .05, z0), (r(top) - .05, top), (0, top)], lambda z: "#ff9f2e")
    cyl((0, 0, top + .005), r(top) - .06, .02, "#ffc164", b=0)
    g = mat("#cfeeff", .03, 1, 0, 0, .26)
    lathe([(.66, .02), (.72, .06), (r(z0 + h) + .03, z0 + h)], lambda z: g)
    cyl((0, 0, .07), .67, .14, mat("#bfe6fb", .05, 1, 0, 0, .8), b=.04)
    tor((0, 0, z0 + h), r(z0 + h) + .02, .04, mat("#ffffff", .05, 1, .25, 0, .9))
    tube([(-.52, -.52, .5), (-.6, -.55, 2.1)], .035, mat("#ffffff", .1, 1, .7, 0, .75))


# ---- Piggy Bank: waiting, a coin going in, and full to the top. And the two coins, blank: the page writes the number.
@toy(520, 440, 3, 3)
def t_piggy(i):
    stage((0, -14, 2.4), (0, 0, 1.46), 132)
    c, d = "#ff9dbd", "#f77fa6"
    sph((0, 0, 1.4), (1.42, 1.12, 1.12), c)
    for x in (-.74, .74):
        for y in (-.42, .5):
            cyl((x, y, .3), .27, .6, d, b=.08)
    with at(-1.16, -.36, 1.5):
        sph((0, 0, 0), (.72, .7, .68), c)
        cyl((-.2, -.66, -.1), .3, .24, d, (90, 0, 16), b=.08)
        for t in (-1, 1):
            sph((-.2 + t * .1, -.8, -.1), (.045, .03, .08), "#c44f78")
            sph((-.02 + t * .42, .06, .62), (.2, .1, .26), d, (0, t * 26, 0))
        for t in (-1, 1):
            x = -.1 + t * .32
            if i == 0:
                eye((x, -.6, .2), .12, white=False)
            else:
                tube([(x - .12, -.64, .18), (x, -.67, .29), (x + .12, -.64, .18)], .038, INK)
        smile((-.1, -.66, -.4), .15, .03, drop=.7) if i == 0 else sph((-.1, -.62, -.42), (.14, .06, .1), "#8c2233")
    tube([(1.38, .1, 1.5), (1.62, .1, 1.66), (1.56, .1, 1.9), (1.4, .1, 1.78), (1.6, .1, 1.62)], .06, d)
    box((.1, -.1, 2.5), (.62, .14, .06), "#8c3b57", .02)
    if i >= 1:
        with at(.1, -.1, 2.74 if i == 1 else 2.62):
            cyl((0, 0, 0), .34, .12, "#ffd23e", (90, 0, 0), b=.04)
            star((0, -.08, 0), .17, "#fff3c4", .05)
    if i == 2:                                      # full: coins all round his feet
        for x, y, z in ((-.3, -1.3, .07), (.24, -1.42, .07), (.0, -1.2, .19), (.86, -1.2, .07), (1.3, -.9, .07), (1.06, -1.0, .19), (-1.9, -.6, .07)):
            cyl((x, y, z), .3, .12, "#ffd23e", b=.04)
            tor((x, y, z + .05), .22, .025, "#f2a52b")


@toy(220, 220, 2, 2)
def t_coins(i):
    stage((0, -14, 1.3), (0, 0, 1.3), 160, floor=False)
    a, b_, k = [("#d98a50", "#b5673a", 1.12), ("#d5dce4", "#a9b4c0", 1.34)][i]
    cyl((0, 0, 1.3), k, .24, mat(b_, .25, .7, 0, .55), (90, 0, 0), b=.07)
    cyl((0, -.09, 1.3), k * .84, .16, mat(a, .3, .6, 0, .35), (90, 0, 0), b=.05)
    for t in range(28):
        g = 2 * math.pi * t / 28
        sph((k * .92 * math.cos(g), -.13, 1.3 + k * .92 * math.sin(g)), .035, a, seg=10)


# ---- Quick Peek's cloud: it hides them, and it peeps.
@toy(480, 340, 2, 2)
def t_puff(i):
    stage((0, -14, 1.7), (0, 0, 1.42), 156, floor=False)
    c = mat("#ffffff", .8, .05)
    for x, z, r in ((-1.44, 1.04, .7), (-.72, 1.64, .92), (.24, 1.86, 1.0), (1.1, 1.5, .84), (1.58, .98, .66), (0, .9, .84), (-.8, .82, .66), (.86, .8, .7)):
        sph((x, 0, z), (r, r * .7, r * .94), c)
    for t in (-1, 1):
        if i == 0:
            tube([(t * .46 - .17, -.76, 1.42), (t * .46, -.79, 1.33), (t * .46 + .17, -.76, 1.42)], .045, INK)
        else:
            eye((t * .46, -.7, 1.42), .19, white=False)
    if i == 0:
        smile((0, -.78, 1.06), .18, .036, drop=.6)
    else:
        sph((0, -.74, .98), (.13, .06, .16), "#8c2233")
    cheeks(.92, -.62, 1.1, .16)


# ---- Mix It!: a tin of every paint, and the bowl empty or full of one (content.js MIXES).
PAINTS = ["#e23636", "#ffd24d", "#2b6cff", "#f6f7fb", "#ff9331", "#3fa34d", "#8c4fd8", "#ff9ec2"]
@toy(240, 250, 8, 4)
def t_paints(i):
    stage((0, -14, 5.2), (0, 0, .96), 166)
    c = mat(PAINTS[i], .16, 1)
    cyl((0, 0, .82), .92, 1.6, "#b9c6d8", b=.06)
    cyl((0, 0, .82), .935, .84, c, b=.03)
    tor((0, 0, 1.62), .9, .07, "#9fb0c6")
    cyl((0, 0, 1.56), .84, .1, c, b=.04)
    for x, l in ((-.42, .56), (-.12, .34), (.2, .66)):   # a drip or two down the side
        tube([(x, -.86, 1.62), (x, -.95, 1.5), (x, -.95, 1.6 - l)], .1, c)
    tube([(.94, -.1, 1.3), (1.2, -.4, .9), (1.0, -.7, .52)], .035, "#9aa6b5")


@toy(480, 300, 9, 3)
def t_mixbowl(i):
    stage((0, -14, 5.6), (0, 0, .74), 148)
    lathe([(0, 0), (.8, 0), (.86, .12), (1.5, .62), (1.86, 1.3), (1.92, 1.36), (1.84, 1.4), (1.74, 1.3), (1.36, .66), (0, .3)], lambda z: "#5ec8ff" if z < .5 else "#ffd98a")
    if i:
        c = mat(PAINTS[i - 1], .12, 1)
        cyl((0, 0, 1.12), 1.62, .1, c, b=.03)
        for k in range(3):                          # a swirl in it
            r = 1.2 - k * .38
            tube([(r * math.cos(a), r * math.sin(a), 1.18) for a in [math.radians(20 + 130 * k + 21 * t) for t in range(10)]], .05, mat(_lt(PAINTS[i - 1]), .15, 1))


def _lt(c):
    v = [int(c[k:k + 2], 16) for k in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(round(x + (255 - x) * .38) if sum(v) < 720 else round(x * .92) for x in v)


# ---- Team Treasure: the chest, and one more gem in it for each they find.
@toy(480, 380, 7, 4)
def t_chest(i):
    stage((0, -14, 4.6), (0, 0, 1.24), 118)
    w1, w2, g = "#a8693a", "#8f5630", "#ffd23e"
    for z, c in ((.32, w1), (.74, w2)):
        box((0, 0, z), (3.0, 1.8, .42), c, .05)
    box((0, 0, 1.0), (3.0, 1.8, .12), w1, .03)
    box((0, 0, 1.02), (2.7, 1.5, .12), "#5a3317", .02)
    for t in (-1, 0, 1):
        box((t * 1.24, -.92, .56), (.26, .08, 1.0), g, .03)
    box((0, -.96, .86), (.52, .12, .5), g, .05)
    sph((0, -1.04, .86), (.09, .05, .12), INK)
    box((0, .86, 1.12), (2.9, .1, .5), w2, .02)
    with at(0, .74, .7, rx=-72):                  # the lid, thrown right open
        for k in range(7):
            a = math.pi * k / 6
            box((0, -.88 - .84 * math.cos(a), .1 + .56 * math.sin(a)), (3.0, .5, .14), w1 if k % 2 else w2, .04, (math.degrees(a) - 90, 0, 0))
        for t in (-1, 1):
            for k in range(7):
                a = math.pi * k / 6
                box((t * 1.24, -.88 - .9 * math.cos(a), .1 + .62 * math.sin(a)), (.26, .5, .08), g, .03, (math.degrees(a) - 90, 0, 0))
    if i:
        for x, y in ((-1.0, .3), (-.4, -.3), (.3, .35), (.95, -.2), (-1.05, -.35), (.5, -.45)):   # on a bed of gold
            cyl((x, y, 1.1), .3, .08, g, (random.Random(int(x * 90)).uniform(-14, 14), 8, 0), b=.03)
    q = [(-.86, -.1, "#5ec8ff"), (.1, -.24, "#ff6fa3"), (.94, .0, "#7be08a"), (-.36, .34, "#b48bf3"), (.56, .36, "#ff9f43"), (.0, .1, "#e23636")]
    for k in range(i):
        x, y, c = q[k]
        with at(x, y, 1.42 + (.26 if k == 5 else 0), rz=20 * k, rx=-16):
            m = mat(c, .05, 1, .12)
            _gem(m)


def _gem(m):
    lathe([(0, -.34), (.34, .02), (.3, .16), (.18, .22), (0, .22)], lambda z: m, n=8, fine=1)


# ---- The gold cup for a whole shelf of games: Josh's has a star, his grandma's a plum flower.
@toy(420, 460, 2, 2)
def t_cup(i):
    stage((0, -14, 3.6), (0, 0, 1.72), 120)
    g, lit = mat("#ffc122", .18, .9, .06), mat("#ffdc6b", .2, .8, .06)
    base, trim = ("#3f63d8", "#86a7ff") if i == 0 else ("#c62f2c", "#ff8f7a")
    cyl((0, 0, .2), 1.02, .4, base, b=.09)
    cyl((0, 0, .46), .84, .16, trim, b=.05)
    lathe([(0, .5), (.62, .5), (.6, .62), (.26, .8), (.17, 1.0), (.26, 1.16), (.17, 1.3), (.3, 1.44), (.78, 1.62), (1.08, 1.98), (1.2, 2.44), (1.24, 2.9), (1.32, 2.98), (1.3, 3.08), (1.16, 3.06), (1.1, 2.9), (1.02, 2.3), (.7, 1.9), (0, 1.8)], lambda z: g)
    tor((0, 0, 3.03), 1.22, .085, lit)
    sph((0, 0, 1.17), (.29, .29, .13), lit)
    for t in (-1, 1):                              # two round ears to lift it by
        q = [(t * (1.12 + .74 * math.sin(math.radians(a))), 0, 2.36 + .5 * math.cos(math.radians(a))) for a in range(6, 171, 11)]
        tube(q + [(t * .92, 0, 1.78)], .12, g)
    if i == 0:
        star((0, -1.17, 2.36), .56, mat("#ffffff", .3, .6), .2, (84, 0, 0), k=.5)
    else:
        with at(0, -1.16, 2.36, rx=-6):
            for k in range(5):
                n = math.radians(90 + k * 72)
                sph((.27 * math.cos(n), 0, .27 * math.sin(n)), (.23, .09, .23), "#ff5a5f")
            sph((0, -.08, 0), (.14, .07, .14), "#ffe08a")


# ---- Quiet Garden: a bud in its pot, and the five flowers it can be.
@toy(240, 290, 6, 6)
def t_blooms(i):
    stage((0, -14, 2.6), (0, 0, 1.4), 156)
    lathe([(0, 0), (.5, 0), (.68, .62), (.76, .64), (.76, .8), (.62, .8), (.58, .7), (0, .68)], lambda z: "#e8804a" if z < .63 else "#f4975f")
    sph((0, 0, .7), (.58, .58, .1), "#6b4426")
    top = 1.36 if i == 0 else 1.94
    tube([(0, 0, .7), (.05, 0, 1.0), (0, 0, top)], .07, "#4caf50")
    for t, z in ((-1, 1.0), (1, 1.16)):
        sph((t * .34, -.02, z), (.34, .09, .15), "#5cc75a", (0, t * -34, 0))
    if i == 0:
        sph((0, 0, 1.52), (.24, .24, .32), "#7ed07a")
        sph((0, -.02, 1.7), (.13, .13, .18), "#ff9dc4")
        return
    face = True
    if i == 1:                                      # a tulip
        for a in (-1, 0, 1):
            sph((a * .24, -.04 if a else .08, 2.2), (.27, .26, .46), "#ff5f8f" if a else "#ff86ab", (0, a * 12, 0))
        for t in (-1, 1):
            sph((t * .13, -.34, 2.16), (.045, .03, .07), INK)
        smile((0, -.34, 2.02), .11, .022, drop=.6)
        return
    petals, pc, r, mid = {2: (5, "#ffb3d1", .34, "#ffd23e"), 3: (9, "#ffffff", .3, "#ffc928"), 4: (6, "#ff6f59", .36, "#ffe08a"), 5: (14, "#ffc928", .26, "#8a5a2b")}[i]
    for k in range(petals):
        a = 2 * math.pi * k / petals + math.pi / 2
        sph((.48 * math.cos(a), 0, 2.2 + .48 * math.sin(a)), (.34, .1, r * (.62 if petals > 8 else .8)), pc, (0, -math.degrees(a), 0))
    sph((0, -.09, 2.2), (.34, .18, .34), mid)
    for t in (-1, 1):
        sph((t * .12, -.27, 2.25), (.045, .03, .07), INK if i != 5 else "#ffffff")
    smile((0, -.27, 2.12), .11, .022, drop=.6, c=INK if i != 5 else "#ffffff")


# ---- Fireworks Show: the town at night, everybody's windows lit, the whole sky left dark for him,
# and four friends on a blanket on the hill, looking up at it.
@place
def p_night():
    sky("#0f1540", "#5a4a9e", light="#8f9cf0", power=.62, mid="#29327a")
    sun((50, 0, -36), 1.25, c="#b9c8ff")
    cam((0, -16, 6.8), (0, 0, 7.5), 42)
    ground("#2f6b5c")
    def far():                                      # hills all the way across: no edge of the world to be seen
        hill((2, 40, -5), (30, 6, 15.4), "#4a5aa0")
        hill((-13, 32, -5), (17, 6, 14.6), "#3c4f8e")
        hill((13, 30, -5), (16, 6, 13.6), "#344a82")
        hill((-7, 15, -3.2), (10, 6, 7.0), "#2f6a66")
        hill((8, 17, -3), (12, 6, 7.4), "#2a5f62")
    quiet(far)
    q = random.Random(8)
    for x, y, sz in ((-7.4, 21, .8), (-5.2, 20.5, .95), (6.0, 22, .85), (8.0, 21.4, .95), (3.6, 22.4, .75)):   # more windows, far away on the hills
        z = 4.3 if abs(x) > 5.5 else 3.9
        box((x, y, z), (1.3 * sz, 1, 1.5 * sz), "#4a4f8f", .05)
        poly((x, y, z + .75 * sz), [(-.85 * sz, 0), (.85 * sz, 0), (0, .7 * sz)], 1.2, "#363c74", b=.04)
        for t in (-1, 1):
            box((x + t * .28 * sz, y - .52, z + .1), (.26 * sz, .06, .34 * sz), mat("#ffd27a", .5, 0, 1.8), .02)
    glow = mat("#ffd980", .5, 0, 2.6)
    for k in range(9):                              # houses along the hill, windows on
        x, y = -6.6 + k * 1.65, 7.4 + (k % 2) * 1.2
        w, h = q.uniform(1.05, 1.3), q.uniform(1.2, 2.0)
        c = ["#8797dd", "#a78fd8", "#7fb0cf", "#c48ec4"][k % 4]
        box((x, y, h / 2), (w, 1.1, h), c, .05)
        poly((x, y, h), [(-w * .64, 0), (w * .64, 0), (0, .66)], 1.24, ["#7a5cae", "#4f63b4", "#a4588e"][k % 3], b=.05)
        box((x + w * .3, y + .1, h + .52), (.2, .2, .5), "#6d5a8a", .02)
        for t in (-1, 1):
            box((x + t * .26, y - .56, h * .62), (.34, .05, .4), "#f3ecff", .02)
            box((x + t * .26, y - .59, h * .62), (.27, .05, .33), glow, .02)
        box((x, y - .57, .3), (.28, .06, .58), "#5a3d6e", .03)
        if k % 2 == 0:
            lamp((x, y - 1.2, .8), 26, "#ffcf7a", .4)
    for x, y, s_ in ((-5.4, 4.6, 1.0), (5.3, 4.2, 1.15), (-3.4, 5.4, .8), (3.7, 5.6, .85)):
        pine((x, y, 0), s_, "#1f5d50")
    for x in (-3.2, 3.2):                           # two lamps by the path
        cyl((x, 3.4, .95), .06, 1.9, "#3a3f63")
        sph((x, 3.4, 2.05), .24, mat("#ffe39a", .5, 0, 1.5))
        lamp((x, 3.2, 2.0), 60, "#ffdf9a", .25)
    for k in range(9):
        sph((math.sin(k * .8) * .3, 3.7 + k * .45, .02), (.46 - k * .02, .2, .05), "#8a8fb4", seg=24)
    # the four of them, from behind
    with at(0, 2.1, .03, s=.86):
        box((0, 0, .03), (4.9, 1.9, .08), "#d8466a", .04)
        for k in range(5):
            box((-1.96 + k * .98, 0, .075), (.3, 1.9, .02), "#f7e3ea", .005)
        for x, shirt, hair, up, curly in ((-1.65, "#e8433c", "#2a1c18", .0, 0), (-.55, "#25b0b8", "#17131a", .06, 1), (.55, "#7a55d6", "#33211a", -.04, 2), (1.65, "#3aa75a", "#1e1714", .03, 2)):
            with at(x, 0, .06, rz=up * 90):
                sph((0, 0, .42), (.36, .3, .46), shirt)
                for t in (-1, 1):
                    sph((t * .36, .02, .4), (.12, .14, .34), shirt, (0, -t * 20, 0))
                    sph((t * .47, -.02, .1), .1, "#e2a684")
                    sph((t * .39, .02, 1.22), (.08, .06, .1), "#e8b08e")
                sph((0, .02, .95), (.13, .13, .14), "#e2a684")
                sph((0, .05, 1.28), .36, "#e8b08e")
                sph((0, -.05, 1.33), (.4, .38, .39), hair)
                if curly == 1:
                    sph((0, -.1, 1.1), (.42, .3, .36), hair)
                if curly == 2:
                    for a in range(12):
                        t = a * math.pi / 6
                        sph((.34 * math.cos(t), -.12, 1.36 + .3 * math.sin(t)), .13, hair)
                if not curly:
                    for a in range(5):
                        cyl((-.2 + a * .1, -.02, 1.72 - abs(a - 2) * .04), .1, .26, hair, (0, (a - 2) * 14, 0), r2=.01)
    q, moon = random.Random(21), (4.1, 40, 17.1)
    for k in range(130):                            # stars
        x, z = q.uniform(-10, 10), q.uniform(14.5, 32)
        if math.hypot(x - 4.4, z - 18) < 4.6 or (-6.2 < x < .8 and 26.9 < z < 30.4) or (-8.3 < x < 8.3 and 21.2 < z < 23.5):
            continue                                # no white star behind a white word (its title, its one line; MEASURED on his phone in two fonts, x and z at 37.1 px a step, z = 0 at row 1320)
        sph((x, 44, z), q.uniform(.03, .09), mat(q.choice(["#ffffff", "#ffeec2", "#cfe0ff"]), .5, 0, 3), seg=10)
    for k in range(14):                             # its light in the air round it
        r = 2.0 + k * .17
        sph((moon[0], 42 - k * .1, moon[2]), (r, .03, r), mat("#a79fe8", 1, 0, .8, 0, .045), seg=64)
    sph(moon, 1.9, mat("#ffe9ae", .9, 0, .62), seg=64)
    for x, z, r in ((-.65, .5, .44), (.45, -.55, .34), (.2, .85, .24), (-.35, -.9, .2), (.95, .2, .22)):
        sph((moon[0] + x, 38.35, moon[2] + z), (r, .12, r), mat("#e3c583", .9, 0, .5), seg=32)
    quiet(lambda: [cloud((x, 36, z), s_, "#59549f", seed=n) for x, z, s_, n in ((-6.6, 15.2, 1.5, 4), (7.8, 14.6, 1.3, 7))])
    scatter(60, (-7, 7), (-10, 5), lambda p, r_: grass(p, r_.uniform(.7, 1.1), r_.choice(["#2f7a62", "#3b8a6c"])) if abs(p[0]) > 2.9 or p[1] < -7.6 else None, seed=9)


# ============================ PART 10: a room for every shelf ============================
# Every game that has no scene of its own stands in its shelf's room: Numbers in
# a block corner, Letters by the books, Thinking in the puzzle room, Find It in
# the woods, Science in the lab, Fun & Play at the fair, World by the sea, Calm &
# Friends in the living room. A room keeps out of a game's way: pale and plain
# where the words are (z 7.5 to 12 on the wall), the things that say where he is
# low and to the sides, and NOTHING on it is a numeral, a letter, or a neat set
# of anything he might be asked to count.
def room(wall, stripe, a, b, rail="#ffffff", boards=True):
    """A wall 12 away with a rail, and a floor of boards or tiles."""
    sky(wall, wall)
    sun((46, 0, -36), 3.3)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground(a)
    if boards:
        for i in range(-7, 8):
            box((i * 1.2, 0, .01), (1.14, 40, .05), [a, b][i % 2], .03)
    else:
        for i in range(-5, 6):
            for j in range(-8, 8):
                box((i * 1.7, j * 1.7 - .6, .01), (1.66, 1.66, .05), [a, b][(i + j) % 2], .03)
    box((0, 12, 13), (40, .4, 26), wall, .02)
    if stripe:
        for i in range(-4, 5):
            box((i * 2.6, 11.78, 13), (1.3, .04, 26), stripe, .004)
    box((0, 11.7, .5), (40, .3, 1.0), rail, .06)
    box((0, 11.72, 3.2), (40, .2, .22), rail, .05)


def rug(cols, y=1.5, r=4.2):
    for k, c in enumerate(cols):
        cyl((0, y, .06 + .035 * k), r - .42 * k, .1, c, b=.03, v=80)


def quiet(fn):
    """Drawn without a shadow (far things, whose shadows lie on the sky or the hills like stains)."""
    had = set(bpy.data.objects)
    fn()
    for o in set(bpy.data.objects) - had:
        o.visible_shadow = False


@place
def p_count():
    """The block corner."""
    room("#fff0c9", "#fff6dc", "#f0c79a", "#eabf8f")
    rug(("#8fc7f5", "#ffffff", "#bfe0ff"))
    with at(-3.75, 7.4, 0, rz=16):                       # an abacus, its beads anyhow
        for t in (-1, 1):
            box((t * 1.35, 0, 1.45), (.24, .3, 2.9), "#ef5b50", .08)
            box((t * 1.35, 0, .1), (.34, 1.1, .2), "#ef5b50", .08)
        box((0, 0, 2.85), (2.9, .3, .24), "#ef5b50", .08)
        for k, (c, xs) in enumerate((("#ffc93b", (-.9, -.55, .3, .65, 1.0)), ("#4aa8f0", (-1.0, -.2, .15, .95)), ("#5cc36b", (-.95, -.6, -.25, .6, .95)), ("#ff8fb4", (-.4, .25, .6, .95)))):
            z = 2.4 - k * .58
            cyl((0, 0, z), .035, 2.7, "#ffffff", (0, 90, 0), b=0, v=12)
            for x in xs:
                sph((x, 0, z), (.16, .25, .25), c, seg=28)
    for x, y, s, c, r in ((3.9, 7.6, 1.5, "#4aa8f0", 8), (2.55, 6.9, 1.15, "#ffc93b", -14), (4.2, 5.4, 1.0, "#ef5b50", 22)):   # big blocks
        box((x, y, s / 2), (s, s, s), c, .12, (0, 0, r))
    box((3.8, 7.5, 2.05), (1.15, 1.15, 1.1), "#5cc36b", .1, (0, 0, -12))
    poly((3.8, 7.5, 2.6), [(-.62, 0), (.62, 0), (0, .9)], 1.0, "#ff8fb4", (90, 0, -12), b=.07)
    with at(-3.4, 3.6, 0):                               # rings on a peg
        for k, c in enumerate(("#4aa8f0", "#5cc36b", "#ffc93b", "#ef5b50")):
            tor((0, 0, .2 + k * .3), .56 - k * .1, .17, c)
        sph((0, 0, 1.46), .2, "#ffffff")
    sph((3.5, 2.4, .5), .5, "#ff8a1f")
    box((0, 11.4, 13.4), (13, 1.1, .2), "#eeb880", .06)   # a shelf, over the words
    for x, s, c in ((-4.7, .9, "#ff8fb4"), (-3.7, .7, "#4aa8f0"), (3.6, .8, "#ffc93b"), (4.6, 1.0, "#5cc36b")):
        box((x, 11.4, 13.5 + s / 2), (s, s, s), c, .08, (0, 0, 9))


def books(x, y, z, w, seed, h=1.15):
    q = random.Random(seed)
    k = x - w / 2
    while k < x + w / 2 - .2:
        t = q.uniform(.17, .3)
        g = h * q.uniform(.72, 1)
        box((k + t / 2, y, z + g / 2), (t * .94, .8, g), q.choice(["#ef6a5f", "#4aa8f0", "#ffc93b", "#5cc36b", "#a97be8", "#ff9f5a", "#ffffff", "#ff8fb4"]), .03)
        k += t


@place
def p_read():
    """By the books."""
    room("#dff2e4", "#e9f8ec", "#e9c39c", "#e3b98f")
    rug(("#ffb27a", "#fff3df", "#ffd9b0"))
    for t in (-1, 1):                                    # a bookcase each side
        with at(t * 4.7, 10.2, 0, rz=t * -14):
            box((0, .5, 3.1), (3.0, .2, 6.2), "#f7e3c4", .04)
            for z in (.12, 2.1, 4.1, 6.1):
                box((0, 0, z), (3.0, 1.2, .2), "#ffffff", .05)
            for w in (-1, 1):
                box((w * 1.45, 0, 3.1), (.2, 1.2, 6.2), "#ffffff", .05)
            for j, z in enumerate((.24, 2.22, 4.22)):
                books(-.35 if (j + (t > 0)) % 2 else .4, 0, z, 1.9, j + 7 * (t > 0), 1.45)
            sph((.95 if (0 + (t > 0)) % 2 else -.95, -.1, .62), .4, "#ffc93b")
            star((-.0, -.1, 6.75), .55, "#ffc93b", .24)
    with at(3.35, 4.6, 0):                               # a bean bag
        sph((0, 0, .55), (1.15, 1.05, .62), "#a97be8")
        sph((.1, .5, 1.05), (.85, .55, .72), "#b98ef0")
    with at(-3.3, 4.4, 0, rz=24):                        # an open book, pictures and no words
        box((0, 0, .1), (1.9, 1.35, .12), "#ef6a5f", .05)
        for t in (-1, 1):
            box((t * .46, 0, .22), (.9, 1.2, .12), "#ffffff", .05, (0, t * -7, 0))
        heart((-.46, .05, .33), .24, "#ff8fb4", .03, (0, 0, 0))
        star((.48, .05, .33), .26, "#4aa8f0", .03, (0, 0, 0))
    for k, (c, r) in enumerate((("#5cc36b", 12), ("#ffc93b", -9), ("#4aa8f0", 5))):   # and a pile of them
        box((3.3, 1.9, .14 + k * .25), (1.35, 1.0, .22), c, .05, (0, 0, r))


def gear(p, r, c, n=12, d=.3, hole="#efe8ff", ry=0):
    with at(*p, ry=ry):
        cyl((0, 0, 0), r, d, c, (90, 0, 0), b=.05, v=64)
        for k in range(n):
            a = 2 * math.pi * k / n
            box(((r + r * .08) * math.cos(a), 0, (r + r * .08) * math.sin(a)), (r * .3, d, r * .26), c, .05, (0, -math.degrees(a), 0))
        cyl((0, -d / 2 - .01, 0), r * .62, .06, _lt(c), (90, 0, 0), b=.02, v=48)
        cyl((0, -d / 2 - .05, 0), r * .2, .1, hole, (90, 0, 0), b=.02, v=32)


@place
def p_puzzle():
    """The puzzle room: wheels on the wall and a floor of jigsaw mats."""
    room("#ebe5fd", "#f3effe", "#c9e9f7", "#ffe3a8", boards=False)
    for i in range(-5, 6):                               # each mat has a knob into the next
        for j in range(-8, 8):
            c, x, y = ["#c9e9f7", "#ffe3a8"][(i + j) % 2], i * 1.7, j * 1.7 - .6
            cyl((x + .92, y, .02), .25, .05, c, b=.01, v=32)
            cyl((x, y + .92, .02), .25, .05, c, b=.01, v=32)
    gear((-4.6, 11.5, 5.3), 1.35, "#8fc7f5", 14)
    gear((-2.5, 11.1, 4.3), .8, "#ffc27a", 10, ry=9)
    gear((4.75, 11.5, 5.0), 1.5, "#a9dfae", 14)
    gear((2.62, 11.1, 5.7), .75, "#ff9fb8", 10, ry=11)
    gear((-4.9, 11.5, 14.4), 1.2, "#ffc27a", 12)
    gear((5.0, 11.5, 14.2), 1.3, "#c5abf2", 12)
    with at(-3.6, 6.4, 0, rz=22):                        # a cube of colours
        box((0, 0, .95), (1.9, 1.9, 1.9), "#4b4766", .14)
        q = random.Random(5)
        for a in range(3):
            for b in range(3):
                c = q.choice(["#ef5b50", "#ffc93b", "#4aa8f0", "#5cc36b", "#ffffff", "#ff8a1f"])
                box(((a - 1) * .58, -.95, .95 + (b - 1) * .58), (.5, .06, .5), c, .06)
                box((-.95, (a - 1) * .58, .95 + (b - 1) * .58), (.06, .5, .5), q.choice(["#ef5b50", "#ffc93b", "#4aa8f0", "#5cc36b", "#ffffff"]), .06)
                box(((a - 1) * .58, (b - 1) * .58, 1.9), (.5, .5, .06), q.choice(["#ef5b50", "#ffc93b", "#4aa8f0", "#5cc36b", "#ff8a1f"]), .06)
    with at(3.75, 6.6, 0):                               # shapes to put in their holes
        box((0, 0, .7), (2.0, 1.7, 1.4), "#f4b878", .12)
        cyl((-.45, -.86, .72), .3, .06, "#a8713a", (90, 0, 0), b=0)
        box((.45, -.86, .72), (.52, .06, .52), "#a8713a", .03)
        star((0, 0, 1.52), .5, "#ff8fb4", .22, (0, 0, 14))
    box((-3.2, 2.9, .36), (.72, .72, .72), "#5cc36b", .09, (0, 0, 30))
    cyl((3.3, 2.7, .4), .4, .8, "#4aa8f0", b=.08)


@place
def p_woods():
    """The woods, where things hide."""
    sky("#b9e6ff", "#fbffe6", mid="#e0f7f2")
    sun((46, 0, -36), 3.2)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#9ed488")
    hill((-8, 22, -3), (11, 6, 7.6), "#a5dba0")
    hill((9, 25, -3), (13, 6, 8.2), "#b9e6b0")
    q = random.Random(4)
    quiet(lambda: [tree((-7.6 + k * 1.75 + q.uniform(-.3, .3), 17 + (k % 2) * 2, 1.4), q.uniform(1.25, 1.7), ["#9fd8a6", "#aee0ae", "#93cfa0"][k % 3], "#c0a184", seed=k) for k in range(10)])
    for x, y, s_, c, k in ((-4.9, 9.6, 2.0, "#6cc079", 3), (5.0, 10.4, 2.2, "#7ccb80", 5), (-6.0, 6.4, 1.8, "#58b36c", 8), (6.0, 6.6, 1.9, "#66bd76", 2)):
        tree((x, y, 0), s_, c, "#a9764c", seed=k)
    for t, y, r in ((-1, 2.4, .7), (1, 1.4, .75), (-1, 6.0, .55), (1, 5.2, .6)):   # bushes to look behind
        for a, z, k in ((0, .55, 1), (.75, .4, .72), (-.75, .42, .75)):
            sph((t * 4.1 + a * r * 1.4, y, z * r * 1.5), r * k * 1.15, ["#62bd72", "#74ca82"][int(a > 0)])
    with at(-2.9, 4.2, 0, rz=18):                        # a log
        cyl((0, 0, .42), .42, 1.9, "#b07a4c", (0, 90, 0), b=.05)
        cyl((.96, 0, .42), .35, .04, "#eac79a", (0, 90, 0), b=0)
        cyl((.98, 0, .42), .18, .04, "#d6a975", (0, 90, 0), b=0)
    for x, y, s_, c in ((2.9, 4.6, .95, "#f0584e"), (3.5, 4.1, .7, "#ff8a5a"), (-3.6, .6, .8, "#f0584e")):
        shroom((x, y, 0), s_, c)
    scatter(130, (-7, 7), (-10, 12), lambda p, k: grass(p, k.uniform(.7, 1.1), k.choice(["#7ccb63", "#86d072", "#b4e69c"])), seed=9)
    scatter(18, (-5, 5), (-9, 8), lambda p, k: flower(p, k.choice(["#ffffff", "#ffe780", "#c9a8ff"]), k.uniform(.7, 1.0)), seed=12, keep=lambda x, y: abs(x) > 2.2)


def flask(p, r, h, c, neck=.32, fill=.55):
    """A round-bellied glass, `fill` of it full of colour."""
    with at(*p):
        g = mat("#8fcfe4", .08, 0, 0, 0, .42)
        lathe([(0, .02), (r * .8, .02), (r, h * .3), (r * .75, h * .55), (r * neck, h * .72), (r * neck, h), (r * neck * 1.25, h * 1.03)], lambda z: g, n=56)
        top = h * .55 * fill / .55
        lathe([(0, .05), (r * .74, .05), (r * .93, h * .3), (r * .7, top * .92), (0, top * .93)], lambda z: c, n=56)
        for k, (x, z) in enumerate(((-.2, .2), (.25, .32), (.05, .42))):
            sph((x * r * 1.6, -r * .75, h * z), r * .09, _lt(c), seg=14)


@place
def p_lab():
    """The lab: bubbling glasses, a globe, and something growing."""
    room("#dcf3f6", "#e8f9fa", "#ffffff", "#cfe9f2", boards=False)
    box((0, 9.6, 2.3), (16, 2.4, .3), "#ffffff", .08)       # a long bench
    box((0, 9.9, 1.1), (16, 1.6, 2.2), "#8fcfe0", .05)
    for i in range(-3, 4):
        box((i * 2.2 + 1.1, 9.06, 1.15), (1.9, .08, 1.6), "#a5dbe8", .06)
        sph((i * 2.2 + .5, 8.98, 1.2), .1, "#ffffff", seg=16)
    flask((-3.9, 9.3, 2.45), .85, 2.1, "#ff8fb4")
    flask((-2.4, 9.0, 2.45), .55, 1.6, "#ffc93b", fill=.42)
    flask((2.3, 9.0, 2.45), .55, 1.7, "#5cc36b", fill=.5)
    with at(4.1, 9.2, 2.45):                              # a globe on its stand
        cyl((0, 0, .08), .55, .16, "#f0a24a", b=.04)
        cyl((0, 0, .3), .09, .4, "#f0a24a")
        tor((0, 0, 1.3), .98, .06, "#f0a24a", (90, 0, 20))
        with at(0, 0, 1.3, ry=20):
            sph((0, 0, 0), .88, "#4aa8f0", seg=56)
            for a, f, k in ((-1.9, .3, .34), (-1.2, -.2, .3), (-.7, .6, .28), (-2.4, -.4, .26), (-1.5, .75, .22)):
                v = Vector((math.cos(a) * math.cos(f), math.sin(a) * math.cos(f), math.sin(f)))
                sph(v * .85, (k, k * .8, k * .3), "#6fcf7a", [math.degrees(t) for t in v.to_track_quat("Z", "Y").to_euler()], seg=20)
    with at(-3.6, 4.6, 0):                                # a plant in a pot
        lathe([(0, 0), (.6, 0), (.82, .85), (.92, .87), (.92, 1.05), (.74, 1.05), (.7, .95), (0, .92)], lambda z: "#f28d5a" if z < .85 else "#ffab7c")
        for k in range(8):
            a = k * .8
            tube([(0, 0, .9), (.4 * math.cos(a), .4 * math.sin(a), 1.8), (1.0 * math.cos(a), 1.0 * math.sin(a), 2.1 + .3 * (k % 3))], .15, ["#4db86a", "#66c97e"][k % 2], taper=[.4, 1.1, .1])
    with at(3.6, 4.4, 0, rz=-20):                         # a telescope
        for k in range(3):
            a = k * 2.09 + .5
            tube([(0, 0, 1.55), (.75 * math.cos(a), .75 * math.sin(a), .03)], .07, "#f0a24a")
        with at(0, 0, 1.75, ry=-32):
            cyl((0, 0, 0), .26, 1.5, "#5b6ee0", (0, 90, 0), b=.04)
            cyl((-.95, 0, 0), .33, .5, "#7c8bf0", (0, 90, 0), b=.04)
            cyl((.85, 0, 0), .17, .4, "#ffc93b", (0, 90, 0), b=.04)
    quiet(lambda: planet((-4.6, 11, 14.0), .85, "#ffb46b", ring=((1.55, "#ffe0b5"), (1.8, "#fff3df"))))
    quiet(lambda: planet((4.7, 11, 14.3), .7, "#8fc7f5", spots="#c4e4ff", seed=3))


@place
def p_fair():
    """The fair on the hill."""
    sky("#b5e2ff", "#fff6e2", mid="#dff3ff")
    sun((46, 0, -36), 3.2)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#a9dd8d")
    far("#a8dcae", "#bfe8c0")
    hill((-7, 18, -3.2), (9, 6, 6.0), "#9bd889")
    hill((8, 21, -3), (11, 6, 6.6), "#b5e6a0")
    with at(-4.1, 10.2, 0, s=1.18):                       # a striped tent
        n = 16
        for k in range(n):
            a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
            c = ["#ff7d86", "#ffffff"][k % 2]
            mesh([(1.7 * math.cos(a), 1.7 * math.sin(a), 0), (1.7 * math.cos(b), 1.7 * math.sin(b), 0), (1.7 * math.cos(b), 1.7 * math.sin(b), 1.9), (1.7 * math.cos(a), 1.7 * math.sin(a), 1.9)], [(0, 1, 2, 3)], c, False)
            mesh([(1.95 * math.cos(a), 1.95 * math.sin(a), 1.8), (1.95 * math.cos(b), 1.95 * math.sin(b), 1.8), (0, 0, 3.6)], [(0, 1, 2)], c, False)
        poly((0, -1.72, 0), [(-.5, 0), (.5, 0), (0, 1.35)], .06, "#8a4d78", b=0)
        cyl((0, 0, 3.9), .04, .8, "#ffffff", b=0)
        poly((.32, 0, 4.1), [(-.3, .2), (-.3, -.2), (.34, 0)], .05, "#ffc93b", b=0)
    with at(4.3, 12.4, 3.75):                             # the big wheel
        for y in (-.35, .35):
            tor((0, y, 0), 2.7, .09, "#ffffff", (90, 0, 0))
            tor((0, y, 0), 1.5, .05, "#ffffff", (90, 0, 0))
        for k in range(9):
            a = 2 * math.pi * k / 9 + .2
            for y in (-.35, .35):
                tube([(0, y, 0), (2.7 * math.cos(a), y, 2.7 * math.sin(a))], .04, "#ffffff")
            x, z = 2.7 * math.cos(a), 2.7 * math.sin(a)
            sph((x, 0, z - .32), (.42, .42, .34), ["#ff8fb4", "#ffc93b", "#4aa8f0", "#5cc36b", "#a97be8"][k % 5], seg=28)
            cyl((x, 0, z + .14), .42, .1, "#ffffff", r2=.1, b=.02, v=28)
        cyl((0, 0, 0), .3, 1.0, "#ffc93b", (90, 0, 0), b=.05)
        for t in (-1, 1):
            tube([(0, .6, 0), (t * 1.5, .6, -3.75)], .12, "#8fb8e8")
    for x, y, z, c in ((3.9, 5.4, 3.3, "#ef5b50"), (4.5, 5.7, 2.6, "#ffc93b"), (3.4, 5.9, 2.5, "#4aa8f0")):   # balloons by the path
        sph((x, y, z), (.48, .48, .58), mat(c, .25, .6))
        tube([(x, y, z - .56), (3.95, 5.5, .1)], .018, "#ffffff")
    box((3.95, 5.5, .16), (.5, .5, .32), "#ffffff", .06)
    scatter(20, (-5.4, 5.4), (-9, 8), lambda p, k: flower(p, k.choice(["#ff8db6", "#ffffff", "#ffe780"]), k.uniform(.8, 1.1)), seed=15, keep=lambda x, y: abs(x) > 2.4 and not (x > 2.6 and 4.4 < y < 7))
    scatter(120, (-7, 7), (-10, 9), lambda p, k: grass(p, k.uniform(.7, 1.1), k.choice(["#7ccb63", "#8bd873", "#bdeca6"])), seed=9)
    sky_clouds()


@place
def p_sea():
    """By the sea, with the whole world to go to."""
    sky("#aedcff", "#fff4e0", mid="#dff2ff")
    sun((46, 0, -36), 3.2)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#7fd0ee")
    box((0, 60, .02), (200, 90, .02), "#8fd8f2", 0)
    lathe([(0, .55), (7.5, .5), (9.5, .3), (10.8, .06), (11.2, -.05)], lambda z: "#ffe3ab", p=(0, -6.6, 0), n=120)   # the beach
    lathe([(10.6, .0), (11.3, .1), (11.7, .0)], lambda z: "#ffffff", p=(0, -6.6, 0), n=120)
    q = random.Random(3)
    for k in range(16):                                   # soft waves
        x, y = q.uniform(-9, 9), q.uniform(8, 34)
        tube([(x - .8, y, .06), (x, y, .16), (x + .8, y, .06)], .05, "#ffffff", taper=[.2, 1, .2])
    with at(-5.6, 21, 0):                                 # an island with a palm
        sph((0, 0, -.5), (3.6, 2.2, 1.3), "#ffe3ab")
        sph((-.2, .2, .2), (2.2, 1.5, .9), "#8ed28a")
        tube([(.4, 0, .6), (.7, 0, 2.2), (.3, 0, 3.8)], .2, "#c08a56", taper=[1.2, .9, .7])
        for k in range(7):
            a = k * .9
            tube([(.3, 0, 3.8), (.3 + .9 * math.cos(a), .9 * math.sin(a), 4.3), (.3 + 1.9 * math.cos(a), 1.9 * math.sin(a), 3.5)], .24, ["#4db86a", "#66c97e"][k % 2], taper=[.5, 1.1, .1])
    with at(4.4, 18, 0, rz=-14):                          # a sail boat
        lathe([(0, -.2), (.6, -.1), (1.0, .5), (1.05, .6), (.9, .6), (0, .5)], lambda z: "#ef5b50" if z < .44 else "#ffffff").scale = (1.7, .8, 1.1)
        cyl((0, 0, 2.0), .06, 3.0, "#c08a56", b=0)
        poly((.1, 0, .9), [(0, 0), (1.5, 0), (0, 2.5)], .07, "#ffffff", b=.02)
        poly((-.1, 0, .9), [(0, 0), (-1.1, 0), (0, 2.0)], .07, "#ffc93b", b=.02)
    quiet(lambda: J.balloon((-6.1, 24, 15.6), ("#ff7d86", "#ffffff"), .95, 1))
    quiet(lambda: J.balloon((6.4, 27, 7.3), ("#7c8bf0", "#ffe08a"), .72, 2))   # under the words, never behind them
    with at(-3.2, .6, .46, rz=20):                        # a starfish, a bucket and a ball
        star((0, 0, .08), .62, "#ff9f5a", .16, (0, 0, 0), k=.5)
    with at(3.3, 1.9, .5):
        lathe([(0, 0), (.42, 0), (.58, .9), (.62, .92), (.54, .92), (.48, .8), (0, .78)], lambda z: "#4aa8f0" if z < .85 else "#ffffff")
        tor((0, 0, .92), .54, .04, "#ffffff", (62, 0, 0))
    with at(-3.6, 3.4, 1.0):
        sph((0, 0, 0), .62, "#ffffff", seg=48)
        for k in range(3):
            a = k * 2.09 - 1.4
            v = Vector((math.cos(a) * .9, math.sin(a) * .9, .35))
            sph(v * .32, .42, ["#ef5b50", "#ffc93b", "#4aa8f0"][k], seg=40)
    q = random.Random(9)
    for k in range(26):
        x, y = q.uniform(-4, 4), q.uniform(-8, 2)
        if abs(x) > 1.6:
            sph((x, y, .52), (.09, .07, .05), q.choice(["#ffffff", "#f6cf90", "#ffc9d6"]), seg=12)
    sky_clouds()


@place
def p_lounge():
    """The living room, where friends sit down together."""
    room("#ffe6da", "#ffeee5", "#ecc3a0", "#e6b994")
    rug(("#9ad3c0", "#ffffff", "#c9ece0"))
    with at(-3.95, 8.4, 0, rz=30, s=.92):                 # an armchair, off to the side: the middle belongs to the game
        box((0, .75, 1.7), (2.3, .7, 2.5), "#7fb7ea", .3)
        box((0, -.2, .7), (2.2, 1.8, .9), "#8fc3f2", .25)
        box((0, -.3, 1.22), (1.7, 1.6, .5), "#a3d0f7", .2)
        for t in (-1, 1):
            box((t * 1.2, -.2, 1.05), (.6, 1.9, 1.5), "#7fb7ea", .26)
            cyl((t * 1.05, -1, .13), .1, .26, "#b77f4f", b=0)
        box((.05, .15, 1.95), (1.05, .4, 1.0), "#ffc93b", .18, (-14, 10, 0))
    with at(-5.0, 10.6, 0):                               # a lamp behind it
        cyl((0, 0, .08), .5, .16, "#ffffff", b=.04)
        cyl((0, 0, 1.9), .06, 3.7, "#ffffff", b=0)
        cyl((0, 0, 4.0), .85, 1.0, mat("#ffe2a0", .7, 0, .55), r2=.5, b=.04, v=56)
    with at(4.65, 7.2, 0):                                # a plant
        lathe([(0, 0), (.5, 0), (.68, .8), (.78, .82), (.78, 1.0), (.6, 1.0), (0, .9)], lambda z: "#ffffff" if z < .8 else "#ffe3d3")
        for k in range(9):
            a = k * .72
            tube([(0, 0, .9), (.35 * math.cos(a), .35 * math.sin(a), 2.1), (1.0 * math.cos(a), 1.0 * math.sin(a), 2.6 + .35 * (k % 3))], .17, ["#4db86a", "#66c97e", "#58c072"][k % 3], taper=[.4, 1.1, .1])
    for x, c in ((-3.0, "#c9e6ff"), (4.3, "#fff1c4")):    # two pictures on the wall
        box((x, 11.7, 5.4), (1.7, .14, 1.7), "#ffffff", .05)
        box((x, 11.62, 5.4), (1.4, .1, 1.4), c, .02)
    heart((-3.0, 11.52, 5.45), .45, "#ff8fb4", .1)
    star((4.3, 11.52, 5.4), .5, "#ffc93b", .1)
    with at(-3.3, 2.9, 0):                                # a ball of wool and a block
        sph((0, 0, .5), .5, "#ff9f5a")
        for k in range(4):
            tor((0, 0, .5), .49, .035, "#ffb884", (20 + k * 45, k * 30, 0))
    with at(3.35, 2.8, 0, rz=18):                         # a toy car left out
        box((0, 0, .38), (1.3, .7, .36), "#ef5b50", .14)
        box((-.05, 0, .68), (.7, .6, .36), "#ffb3ac", .12)
        for x in (-.4, .4):
            for y in (-.36, .36):
                cyl((x, y, .2), .2, .14, "#3a3946", (90, 0, 0), b=.03, v=32)



@place
def p_teahouse():
    """华丽's room: red lacquer, gold lattice, lanterns, and her tea on the table.
    Her words are cream, so the wall behind them stays dark all the way down."""
    sky("#7d1a18", "#7d1a18", light="#ffe6cf", power=.62)
    sun((46, 0, -36), 2.3, c="#ffe2b8")
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#a85a32")
    for i in range(-7, 8):
        box((i * 1.2, 0, .01), (1.14, 40, .05), ["#ad5e35", "#a05230"][i % 2], .03)
    box((0, 12, 13), (40, .4, 26), "#8c1c1b", .02)
    G, W = "#e2a63c", "#6b1514"
    box((0, 11.7, .55), (40, .3, 1.1), W, .06)
    box((0, 11.62, 1.12), (40, .2, .12), G, .04)
    for t in (-1, 1):                                    # a lattice screen each side
        with at(t * 4.75, 11.6, 0):
            for x in (-1.25, 1.25):
                box((x, 0, 5.6), (.2, .24, 9.2), W, .04)
            for z in (1.1, 3.6, 7.8, 10.1):
                box((0, 0, z), (2.6, .24, .2), W, .04)
            for z in (4.3, 5.7, 7.1):                    # the pattern: squares hung on a cross
                for x in (-.6, .6):
                    for a, b, w, h in ((-.42, 0, .09, .95), (.42, 0, .09, .95), (0, -.42, .95, .09), (0, .42, .95, .09)):
                        box((x + a, -.02, z + b), (w, .16, h), G, .02)
                box((0, -.02, z), (2.3, .12, .09), G, .02)
            box((0, 0, 9.0), (1.9, .1, 1.5), "#a5302a", .05)
            tor((0, -.08, 9.0), .5, .07, G, (90, 0, 0))
            star((0, -.1, 9.0), .3, G, .08, k=.7, n=6)
    had = set(bpy.data.objects)
    for x, y, z, s_ in ((-3.75, 8.6, 7.7, .95), (3.85, 8.2, 7.2, 1.0)):   # lanterns, lower than the buttons
        tube([(x, y, z + .9 * s_), (x, y, 20)], .03, G)
        with at(x, y, z, s=s_):
            sph((0, 0, 0), (.92, .92, .76), mat("#e8392c", .5, .2, .45), seg=48)
            for k in range(12):
                a = 2 * math.pi * k / 12
                tube([(.3 * math.cos(a), .3 * math.sin(a), .74), (.95 * math.cos(a), .95 * math.sin(a), 0), (.3 * math.cos(a), .3 * math.sin(a), -.74)], .02, "#f7c04f")
            for t in (-1, 1):
                cyl((0, 0, t * .78), .36, .16, G, b=.04)
            for k in range(7):
                tube([((k - 3) * .06, 0, -.85), ((k - 3) * .085, 0, -1.75)], .025, "#f7c04f")
    for o in set(bpy.data.objects) - had:
        o.visible_shadow = False                         # (theirs lay on the wall like a stain)
    with at(-3.55, 5.0, 0, rz=12):                       # a low table with her pot and two cups
        box((0, 0, 1.12), (2.5, 1.7, .2), "#7a3420", .06)
        for a in (-1, 1):
            for b in (-1, 1):
                box((a * 1.05, b * .65, .55), (.2, .2, 1.1), "#6b2c1a", .05)
        with at(-.25, .1, 1.22, s=.62):
            lathe([(0, 0), (.6, 0), (.85, .45), (.72, .95), (.4, 1.12), (0, 1.14)], lambda z: "#f4efe4")
            sph((0, 0, 1.24), .14, "#d9483b")
            tube([(.7, 0, .45), (1.1, 0, .6), (1.35, 0, 1.0)], .12, "#f4efe4", taper=[1.2, .9, .6])
            tor((-.92, 0, .62), .3, .08, "#f4efe4", (90, 0, 0))
        for x, y in ((.72, -.35), (.95, .3)):
            lathe([(0, 0), (.13, 0), (.24, .28), (.2, .28), (.12, .06), (0, .05)], lambda z: "#f4efe4", p=(x, y, 1.22))
    with at(3.8, 5.6, 0):                                # plum blossom in a blue vase
        lathe([(0, 0), (.42, 0), (.72, .7), (.6, 1.35), (.27, 1.7), (.34, 1.95), (.25, 1.95), (.2, 1.7), (0, 1.6)], lambda z: "#f4efe4" if not .55 < z < 1.2 else "#3f7fc4")
        q = random.Random(6)
        for pts in ([(0, 0, 1.7), (-.2, 0, 2.6), (-.75, 0, 3.5)], [(0, 0, 1.7), (.15, .1, 2.8), (.5, .1, 4.1)], [(0, .1, 2.4), (.5, 0, 2.9), (.95, 0, 3.2)]):
            tube(pts, .055, "#5b3324", taper=[1.2, .9, .5])
            for k in range(5):
                f = .35 + .16 * k
                a, b = pts[0] if f < .5 else pts[1], pts[1] if f < .5 else pts[2]
                g = f * 2 % 1
                p = tuple(a[i] + (b[i] - a[i]) * g + q.uniform(-.16, .16) for i in range(3))
                for m in range(5):
                    an = m * 1.257
                    sph((p[0] + .1 * math.cos(an), p[1] - .06, p[2] + .1 * math.sin(an)), (.085, .05, .085), "#ffb3c6", seg=14)
                sph((p[0], p[1] - .1, p[2]), .045, "#ffd76a", seg=12)
    cyl((0, .9, .06), 3.6, .1, "#d8962f", b=.03, v=80)   # a round rug, red and gold
    cyl((0, .9, .1), 3.3, .08, "#a22724", b=.03, v=80)
    cyl((0, .9, .13), 2.7, .08, "#d8962f", b=.03, v=80)
    cyl((0, .9, .16), 2.55, .08, "#b23028", b=.03, v=80)


# ============================ PART 8 ============================
def rrect(w, h, r, k=8):
    """A rounded rectangle, half sizes w and h."""
    return [(sx * (w - r) + r * math.cos(a), sy * (h - r) + r * math.sin(a)) for (sx, sy, a0) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(a0 + 90 * q / k) for q in range(k + 1)]]


def ortho(size, el, look=(0, 0, 0), floor=True, up=0):
    """No perspective, el degrees above the table, `size` units from top to bottom of the picture."""
    sky("#ffffff", "#ffffff", power=.95)
    sun((40, 0, -36), 3.2)
    a = math.radians(el)
    cam((look[0], look[1] - 20 * math.cos(a), look[2] + 20 * math.sin(a)), look, 50)
    d = bpy.context.scene.camera.data
    d.type, d.ortho_scale = "ORTHO", size
    if floor:
        me = bpy.data.meshes.new("floor")
        me.from_pydata([(-30, -30, up), (30, -30, up), (30, 30, up), (-30, 30, up)], [], [(0, 1, 2, 3)])
        o = bpy.data.objects.new("floor", me)
        bpy.context.collection.objects.link(o)
        o.is_shadow_catcher = True


# ============================ PART 11: Game Night ============================
# The boards lie on a real table, seen from almost straight above, and the things
# on them are things. Whatever carries a number or a dot stays the page's own, so
# a picture here is always the thing WITHOUT its number.
@place
def p_gametable():
    """The table on game night: honey wood, a warm lamp, and what always lies about."""
    ortho(20, 80, floor=False)
    sky("#e0b98c", "#e0b98c", light="#fff1e2", power=.86)
    q = random.Random(4)
    for k in range(9):                                   # broad planks, a seam and a little grain
        y = -11.2 + k * 2.8
        c = ["#dfb388", "#daab7e", "#e3ba91"][k % 3]
        box((0, y, -.2), (14, 2.74, .4), c, .05)
        for g in range(4):
            x, yy = q.uniform(-4, 4), y + q.uniform(-1.0, 1.0)
            w = q.uniform(1.2, 2.6)
            tube([(x - w, yy, .004), (x, yy + q.uniform(-.1, .1), .004), (x + w, yy, .004)], .012, "#c99868", taper=[.2, 1, .2])
    with at(4.35, 5.9, 0):                               # a plate of cookies, half off the picture
        cyl((0, 0, .09), 1.35, .16, "#ffffff", b=.07, v=72)
        cyl((0, 0, .17), 1.0, .05, "#dff0fb", b=.02, v=72)
        for x, y, z in ((-.42, .2, .3), (.32, -.34, .3), (-.1, -.42, .42), (.25, .42, .32)):
            cyl((x, y, z), .46, .16, "#d99a52", b=.06, v=40)
            for m in range(5):
                a = m * 1.3 + x
                sph((x + .26 * math.cos(a), y + .26 * math.sin(a), z + .09), .06, "#5b3416", seg=12)
    with at(-4.4, 6.1, 0):                               # a mug of cocoa
        lathe([(0, 0), (.62, 0), (.74, .2), (.74, 1.0), (.66, 1.0), (.64, .8), (0, .8)], lambda z: "#5aa9e6")
        cyl((0, 0, .82), .62, .05, "#8a5130", b=.01, v=56)
        for x, y in ((-.18, .1), (.2, .16), (.03, -.2)):
            box((x, y, .9), (.25, .25, .16), "#fffaf2", .06, (0, 0, 40 * x))
        tor((.86, -.1, .55), .3, .1, "#5aa9e6", (90, 0, 0))
    for x, y, c, r in ((-4.3, -4.9, "#ef5b50", 62), (-3.95, -5.4, "#ffc93b", 48), (4.2, -5.2, "#5cc36b", -58)):   # crayons
        with at(x, y, .16, rz=r):
            cyl((0, 0, 0), .15, 1.5, c, (0, 90, 0), b=.03, v=24)
            cyl((.86, 0, 0), .13, .26, c, (0, 90, 0), r2=.03, b=.01, v=24)
            box((0, 0, 0), (.9, .305, .305), _lt(c), .14)


@toy(240, 240, 6, 6, True)
def t_gntiles(i):
    """0 smooth sand, 1 a hole dug in it, 2 a card face down, 3 a door to shut, 4 the door shut, 5 grass."""
    if i in (0, 1):                                      # a square of the sandbox
        ortho(2.03, 72)
        box((0, 0, -.06), (2.0, 2.06, .62), "#f3d08c", .3)
        q = random.Random(3)
        for k in range(4):
            y = -.62 + k * .4
            tube([(-.8, y, .25), (-.3, y + .1, .27), (.25, y - .06, .27), (.8, y + .05, .25)], .035, "#e8bd72", taper=[.3, 1, 1, .3])
        for k in range(14):
            sph((q.uniform(-.85, .85), q.uniform(-.85, .85), .25), q.uniform(.012, .026), q.choice(["#fff1cc", "#d9a85c"]), seg=8)
        if i == 1:
            cyl((0, -.02, .262), .78, .03, "#e3b566", b=.01, v=64)
            cyl((0, -.02, .27), .7, .03, "#b98343", b=.01, v=64)
            cyl((0, .02, .28), .6, .03, "#94642f", b=.01, v=64)
            for k in range(9):
                a = k * .7
                sph((.78 * math.cos(a), -.02 + .78 * math.sin(a), .27), (.13, .1, .08), "#f6d798", seg=16)
        return
    if i == 2:
        ortho(2.03, 90)
        box((0, 0, -.18), (2.0, 2.0, .6), "#ffffff", .29)
        box((0, 0, .1), (1.78, 1.78, .08), "#d6418f", .035)
        for a in range(-3, 4):
            for b in range(-3, 4):
                if (a + b) % 2 == 0 and max(abs(a), abs(b)) == 3:
                    sph((a * .26, b * .26, .14), (.06, .06, .02), "#f39ac8", seg=16)
        cyl((0, 0, .145), .56, .03, "#fff3d6", b=.01, v=64)
        for k, r in ((0, .3),):                          # a big soft question is a letter: a star with a smile
            star((0, 0, .17), .46, "#ffc93b", .08, (0, 0, 0), k=.56)
        for t in (-1, 1):
            sph((t * .11, .04, .225), (.035, .05, .02), INK, seg=14)
        tube([(-.1, -.09, .225), (0, -.14, .225), (.1, -.09, .225)], .018, INK)
        return
    if i in (3, 4):                                      # a little front door, round at the top
        stage((0, -16, 1.1), (0, 0, 1.0), 281, floor=False)
        shut = i == 4
        arch = lambda w, h: [(-w, 0), (w, 0)] + [(w * math.cos(a), h - w * .62 + w * .62 * math.sin(a)) for a in [math.pi * k / 20 for k in range(21)]]
        poly((0, .1, 0), arch(1.0, 2.0), .3, "#ffffff" if not shut else "#8a5a35", b=.05)
        poly((0, -.06, .06), arch(.88, 1.84), .16, "#ffd56b" if not shut else "#a86d3f", b=.04)
        if not shut:
            poly((0, -.15, .16), arch(.76, 1.62), .06, "#fff4cf", b=.02)
        else:
            for x in (-.5, 0, .5):
                box((x, -.15, .82), (.05, .03, 1.5), "#8f5a33", .01)
            for z in (.45, 1.3):
                box((0, -.17, z), (1.5, .05, .14), "#6f4424", .03)
                for x in (-.6, .6):
                    sph((x, -.21, z), .05, "#ffd56b", seg=14)
            sph((.6, -.24, .88), .1, "#ffd56b")
        return
    ortho(2.03, 76)                                      # grass, for the mouse's garden
    box((0, 0, -.08), (2.0, 2.04, .44), "#a9db86", .21)
    scatter(16, (-.8, .8), (-.8, .8), lambda p, k: grass((p[0], p[1], .14), k.uniform(.45, .7), k.choice(["#8fcb6c", "#9ad578"])), seed=4)


@toy(360, 200, 2, 2)
def t_gnbowl(i):
    """A wooden bowl for the acorns, its rim the colour of whose it is."""
    ortho(2.05, 60, look=(0, 0, .42))
    with at(0, 0, 0):
        o = lathe([(0, .04), (.6, .04), (1.0, .34), (1.1, .62), (1.02, .64), (.9, .4), (.55, .16), (0, .14)], lambda z: "#d9a066", n=96)
        o.scale = (1.5, .92, 1)
        r = tor((0, 0, .64), 1.05, .07, ["#e0524a", "#1fa7b8"][i])
        r.scale = (1.5, .92, 1)


@toy(740, 160, 1, 1)
def t_gnlog(i):
    """The nest: a hollow log to drop them in."""
    ortho(1.7, 58, look=(0, .1, .62))
    cyl((0, 0, .42), .62, 6.9, "#9a6236", (0, 90, 0), b=.12, v=48)
    box((0, 0, .84), (6.2, .86, .5), "#7a4a26", .2)
    box((0, 0, .9), (6.0, .7, .42), "#5a3418", .18)
    for t in (-1, 1):
        cyl((t * 3.47, 0, .42), .5, .03, "#e2b684", (0, 90, 0), b=0)
    for x, y in ((-2.9, -.62), (3.0, -.6)):
        for k in range(3):
            sph((x + k * .2 - .2, y, .42 + .1 * (k % 2)), (.17, .09, .1), "#6fc06a", (0, 0, 30 * k), seg=16)


@toy(460, 500, 1, 1)
def t_gnjar(i):
    """The cookie jar, empty: the cookies are the page's, because he counts them."""
    stage((0, -18, 2.6), (0, 0, 1.98), 148)
    g = mat("#bfe3f5", .06, 0, 0, 0, .38)
    lathe([(0, .02), (1.35, .02), (1.62, .3), (1.66, 1.0), (1.66, 2.5), (1.5, 2.95), (1.28, 3.15), (1.28, 3.3)], lambda z: g, n=96)
    cyl((0, 0, .05), 1.42, .1, "#a9d3ea", b=.04, v=96)
    cyl((0, 0, 3.45), 1.4, .34, "#e0524a", b=.1, v=96)
    cyl((0, 0, 3.66), 1.18, .16, "#ef6f66", b=.06, v=96)
    sph((0, 0, 3.86), .22, "#ffd56b")
    for x, z, h in ((-1.25, 1.7, 1.5),):
        tube([(x, -1.02, z - h / 2), (x - .06, -1.0, z), (x, -1.02, z + h / 2)], .07, mat("#ffffff", .3, 0, .6, 0, .75), taper=[.4, 1, .4])


@toy(200, 200, 2, 2)
def t_gncookie(i):
    """A cookie, and the golden last one."""
    ortho(2.2, 74)
    c, d = (("#dea25a", "#5b3416"), ("#ffd23f", "#fff3b8"))[i]
    cyl((0, 0, .16), .95, .3, c, b=.13, v=72)
    q = random.Random(2)
    if i == 0:
        for x, y in ((-.42, .3), (.1, .52), (.5, .12), (-.12, -.06), (-.55, -.28), (.3, -.42), (-.1, -.58)):
            sph((x, y, .32), (.12, .11, .07), d, (0, 0, 50 * x), seg=18)
    else:
        star((0, 0, .34), .56, "#ffb703", .1, (0, 0, 0), k=.5)
        for k in range(12):
            a = k * math.pi / 6
            sph((.78 * math.cos(a), .78 * math.sin(a), .32), .05, d, seg=12)


# The snowman, a part a frame, all seen by ONE straight-on camera: the page lays
# the frames over each other, so every part lands where it belongs. 0 is the snow
# he stands on; the parts are board-data.js SNOW_PARTS, in their order.
@toy(346, 520, 7, 7)
def t_gnsnow(i):
    sky("#ffffff", "#ffffff", power=.95)
    sun((46, 0, -36), 3.2)
    cam((0, -20, 2.4), (0, 0, 2.1), 50)
    d = bpy.context.scene.camera.data
    d.type, d.ortho_scale = "ORTHO", 5.0
    W = "#f4faff"
    if i == 0:
        sph((0, .3, -.1), (1.5, 1.0, .34), "#dcecfb")
        for t in (-1, 1):
            sph((t * .95, .2, -.02), (.6, .6, .26), "#e8f3fd")
    if i == 1:
        sph((0, 0, .95), (1.08, 1.0, .98), W)
    if i == 2:
        sph((0, 0, 2.2), (.8, .76, .74), W)
        for z in (2.42, 2.05):
            sph((0, -.74, z), .075, "#3a3946")
        for t in (-1, 1):
            tube([(t * .66, 0, 2.4), (t * 1.12, -.05, 2.72), (t * 1.42, -.05, 3.0)], .055, "#8a5a38", taper=[1.2, 1, .7])
            tube([(t * 1.18, -.05, 2.78), (t * 1.44, -.05, 2.7)], .035, "#8a5a38")
    if i == 3:
        sph((0, 0, 3.22), (.62, .6, .58), W)
        for t in (-1, 1):
            sph((t * .2, -.56, 3.34), (.065, .04, .085), INK)
            sph((t * .37, -.49, 3.12), (.1, .04, .06), "#ffb3c1")
        tube([(-.2, -.57, 3.06), (0, -.62, 2.97), (.2, -.57, 3.06)], .028, INK)
    if i == 4:
        cyl((0, 0, 3.74), .74, .1, "#3b3a55", b=.04, v=64)
        cyl((0, 0, 4.08), .47, .66, "#3b3a55", r2=.5, b=.05, v=64)
        cyl((0, 0, 3.87), .5, .17, "#e0524a", b=.02, v=64)
    if i == 5:
        cyl((0, -.86, 3.2), .1, .62, "#ff8a1f", (90, 0, 0), r2=.02, b=.02, v=32)
        tube([(0, -.55, 3.2), (.16, -.8, 3.2), (.36, -.98, 3.17)], .1, "#ff8a1f", taper=[1, .7, .15])
    if i == 6:
        tor((0, 0, 2.76), .58, .16, "#e0524a").scale = (1, .96, .9)
        box((.3, -.68, 2.42), (.3, .12, .72), "#e0524a", .05, (0, 8, 0))
        for k in range(3):
            box((.24 + .02 * k, -.755, 2.3 + .2 * k), (.3, .02, .06), "#ffd56b", .01, (0, 8, 0))


@toy(200, 200, 4, 4)
def t_gnmaze(i):
    """Mouse Maze: a bush in the way, the cheese, and a mouse for each of them."""
    if i == 0:
        ortho(2.5, 20, look=(0, 0, .82))
        lathe([(0, 0), (.5, 0), (.62, .5), (.7, .52), (.7, .66), (0, .6)], lambda z: "#e27d4e")
        for x, y, z, r in ((0, 0, 1.0, .62), (-.45, .1, .82, .4), (.45, .1, .84, .4), (0, -.35, .82, .42)):
            sph((x, y, z), r, "#4fb165" if r > .5 else "#62c077")
        for k in range(5):
            a = k * 1.3
            sph((.45 * math.cos(a), -.2 + .35 * math.sin(a), 1.35 - .2 * (k % 2)), .07, "#ff8fb4", seg=14)
    elif i == 1:
        ortho(2.1, 40, look=(0, 0, .3))
        poly((0, .3, 0), [(-.85, 0), (.85, 0), (-.85, .95)], 1.1, "#ffd23f", b=.07)
        for x, z, r in ((-.5, .32, .16), (0, .22, .1), (-.55, .66, .1)):
            cyl((x, -.26, z), r, .06, "#e0a81c", (90, 0, 0), b=.02, v=28)
    else:
        ortho(2.75, 10, look=(0, 0, .98))    # looking at him, or he is a grey blob in a small ring
        c, scarf = [("#aab2c8", "#e0524a"), ("#cfa478", "#1fa7b8")][i - 2]
        sph((0, .25, .1), (.62, .5, .5), c)
        for t in (-1, 1):
            sph((t * .74, .12, 1.72), (.5, .16, .5), c)
            sph((t * .74, -.02, 1.72), (.34, .1, .34), "#ffb0c4")
            sph((t * .34, -.76, 1.14), (.13, .08, .17), INK, seg=20)
            sph((t * .34 + .04, -.84, 1.2), .045, mat("#ffffff", emit=1.4), seg=12)
            sph((t * .6, -.6, .86), (.14, .06, .1), "#ff9db4", seg=16)
        sph((0, 0, 1.0), (.88, .8, .74), c)
        sph((0, -.7, .84), (.34, .24, .24), "#f6ecdf")
        sph((0, -.95, .92), (.13, .1, .1), "#ff6f91", seg=20)
        tor((0, .08, .3), .5, .15, scarf)
        sph((.42, -.42, .16), (.16, .12, .24), scarf, (0, 24, 0))


@toy(260, 260, 1, 1)
def t_gndie(i):
    """The die before it is rolled: a big friendly one, waiting for a tap."""
    stage((-5.2, -13, 7.2), (0, 0, .95), 168)
    box((0, 0, 1.0), (1.9, 1.9, 1.9), "#ef5b50", .34)
    P = "#ffffff"
    cyl((0, 0, 1.955), .27, .03, P, b=.01, v=40)                       # one on top
    for x, z in ((-.45, .55), (.45, 1.45)):                             # two in front
        cyl((x, -.955, z), .19, .03, P, (90, 0, 0), b=.01, v=32)
    for y, z in ((-.5, .5), (0, 1.0), (.5, 1.5)):                       # three at the side
        cyl((-.955, y, z), .19, .03, P, (0, 90, 0), b=.01, v=32)


def cabin(p, s=1, rz=0, walls="#fff3df", roof="#e8503f", door="#2b93d6"):
    with at(*p, s=s, rz=rz):
        box((0, 0, .5), (1.2, 1.0, 1.0), walls, .05)
        poly((0, 0, 1.0), [(-.82, 0), (.82, 0), (0, .66)], 1.24, roof, b=.06)
        box((.26, -.51, .36), (.36, .08, .66), door, .04)
        sph((.36, -.57, .36), .035, "#ffd23e")
        box((-.26, -.51, .58), (.36, .06, .34), mat("#ffe08a", .4, 0, .9), .03)
        box((-.26, -.55, .58), (.04, .04, .34), "#ffffff", 0)
        box((.4, .2, 1.36), (.2, .2, .5), "#c98b5e", .03)


# ---- Which Path Leads Home?: the whole card is one little piece of country. Every
# road of content.js PATH_TRIOS twice: open all the way to the door, then with a
# river across it. Where a road runs is JoshLogic.homeRoad's (the spider walks the
# very same line), so the picture and the walk cannot disagree. No perspective: a
# spot on the ground is exactly where the page thinks it is.
def _ways():
    js = ("const L=require('./scripts/logic.js'),C=require('./scripts/content.js');"
          "console.log(JSON.stringify([L.HOME_ROAD,C.PATH_TRIOS.flat().map((p)=>L.homeRoad(p))]))")
    return json.loads(subprocess.check_output(["node", "-e", js], cwd=os.path.dirname(HERE)))


@toy(760, 236, 18, 2, True)
def t_homeway(i):
    R_, roads = _ways()
    W, H, EL = R_["w"], R_["h"], 43
    ortho(H / 10, EL, floor=False)
    k_ = math.sin(math.radians(EL))
    U = lambda x, y, z=0: ((x - W / 2) / 10, (H / 2 - y) / 10 / k_, z)
    pts, river = roads[i // 2], i % 2
    q = random.Random(40 + i // 2)
    line = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):         # the page's own curve: flat at every bend
        for k in range(24):
            t = k / 24
            b = (1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3
            m = (x0 + x1) / 2
            line.append((b[0] * x0 + b[1] * m + b[2] * m + b[3] * x1, y0 * (b[0] + b[1]) + y1 * (b[2] + b[3])))
    line.append(tuple(pts[-1]))
    walk, P = 0, [U(*line[0])]                            # even steps, so the stones along it are even too
    fine = [U(a[0] + (b[0] - a[0]) * k / 12, a[1] + (b[1] - a[1]) * k / 12) for a, b in zip(line, line[1:]) for k in range(1, 13)]
    for a, b in zip([P[0]] + fine, fine):
        walk += math.hypot(b[0] - a[0], b[1] - a[1])
        if walk >= .36:
            P.append(b); walk = 0
    P.append(fine[-1])
    box((0, 0, -.6), (W / 10 + 4, H / 10 / k_ + 6, 1.2), mat("#86cf62", .8, 0), .02)
    for _ in range(46):                                   # the grass is not one flat green
        x, y = q.uniform(0, W), q.uniform(-10, H + 20)
        sph(U(x, y, -.02), (q.uniform(.5, 1.3), q.uniform(.4, .9), .035), mat(q.choice(["#92d86d", "#7cc659", "#8bd367"]), .85, 0), seg=20)

    def ribbon(w, z, d, c, b=.03):
        L_, Rr = [], []
        for k, (x, y, _) in enumerate(P):
            (xa, ya, _), (xb, yb, _) = P[max(0, k - 1)], P[min(len(P) - 1, k + 1)]
            dx, dy = xb - xa, yb - ya
            n = math.hypot(dx, dy) or 1
            L_.append((x - dy / n * w, y + dx / n * w))
            Rr.append((x + dy / n * w, y - dx / n * w))
        n = len(P)                                        # a strip, with a skirt: a bend tighter than the road may fold it, and nothing shows
        vs = [(x, y, z + d / 2) for x, y in L_ + Rr] + [(x, y, z - d / 2) for x, y in L_ + Rr]
        mesh(vs, [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)] + [f for o in (0, n) for f in [(o + k, o + k + 1, 2 * n + o + k + 1, 2 * n + o + k) for k in range(n - 1)]], c, False)
        for e in (P[0], P[-1]):
            cyl((e[0], e[1], z - .015), w - .01, d, c, b=b, v=40)
    ribbon(1.02, .05, .16, mat("#b57f45", .8, 0))
    ribbon(.84, .12, .14, mat("#efc88c", .8, 0))
    for k in range(4, len(P) - 9, 4):                     # little round stones along both sides
        (x, y, _), (x2, y2, _) = P[k], P[k + 1]
        n = math.hypot(x2 - x, y2 - y) or 1
        for s_ in (-1, 1):
            r = q.uniform(.15, .22)
            sph((x - s_ * (y2 - y) / n * 1.0, y + s_ * (x2 - x) / n * 1.0, .16), (r, r * .9, r * .8), mat(q.choice(["#ded9cf", "#c9c4bb", "#eeeae2"]), .6, .1), seg=18)
    for k in range(6, len(P) - 9, 7):                     # and the prints of whoever went home before
        x, y, _ = P[k]
        sph((x, y, .2), (.17, .12, .02), mat("#dcae6c", .9, 0), seg=16)
    rx = pts[2][0]                                        # where the river runs, if there is one
    wob = lambda y, o: rx + 7 * math.sin(y / 17 + o)
    if river:
        ys = [-14 + 4 * k for k in range(int((H + 34) / 4) + 1)]
        band = lambda w: [U(wob(y, .6) - w - 2 * math.sin(y / 9), y)[:2] for y in ys] + [U(wob(y, .6) + w + 2 * math.sin(y / 8 + 1), y)[:2] for y in ys[::-1]]
        poly((0, 0, .16), band(25), .34, mat("#c99a5c", .85, 0), (0, 0, 0), b=.1)          # the bank, over the road's two ends
        poly((0, 0, .2), band(20.5), .3, mat("#f3dda6", .85, 0), (0, 0, 0), b=.05)
        poly((0, 0, .26), band(17), .22, mat("#3fb2ee", .12, 1), (0, 0, 0), b=.02)
        poly((0, 0, .275), band(11), .2, mat("#62c6f6", .12, 1), (0, 0, 0), b=.02)
        for k in range(7):                                 # it runs
            y = 4 + k * 18
            x = wob(y, .6) + q.uniform(-7, 7)
            tube([U(x - 5, y, .42), U(x - 2, y - 2.4, .43), U(x + 1.5, y, .43), U(x + 5, y - 2, .42)], .055, mat("#ffffff", .5, 0))
        for y, s_ in ((14, -1), (H - 16, 1)):
            stone(U(wob(y, .6) + s_ * 14, y, .42), .42, "#aeb4c2", 5 + (s_ > 0) * 3)
        sph(U(wob(H * .3, .6) + 7, H * .3, .4), (.42, .34, .05), "#4fb65a", seg=24)
        sph(U(wob(H * .3, .6) + 8, H * .3 - 1, .5), (.13, .13, .1), "#ff9ac0", seg=16)
    dx, dy = pts[-1]
    with at(U(dx, 0)[0] - 1.05, U(0, dy)[1] + 1.95, .05, s=4.3):       # his house, its door where the road ends
        box((0, 0, .52), (1.24, .8, 1.04), "#fff3df", .05)
        poly((0, -.02, 1.02), [(-.84, 0), (.84, 0), (0, .62)], .98, mat("#ee5a4c", .45, .3), b=.07)
        box((.25, -.41, .38), (.36, .06, .7), "#2b93d6", .04)
        sph((.36, -.46, .38), .034, "#ffd23e")
        box((-.27, -.41, .58), (.4, .05, .38), "#ffffff", .03)
        box((-.27, -.43, .58), (.32, .05, .3), mat("#ffe08a", .4, 0, 1.1), .02)
        for a_ in ((.03, .05, .3), (.32, .05, .03)):
            box((-.27, -.455, .58), a_, "#ffffff", 0)
        heart((0, -.52, 1.27), .13, "#ffffff")
        box((.42, .1, 1.42), (.18, .18, .5), "#c98b5e", .03)
        box((.42, .1, 1.68), (.25, .25, .08), "#fff3df", .02)
    # what grows here grows in the same places with a river or without one (or he could
    # tell the cards apart by their trees), and nothing may stand in front of the road
    q, put = random.Random(90 + i // 2), []
    away = lambda x, y, d, up: all(min(math.hypot(x - a, y - v - b) for a, b in line) > d for v in range(0, up + 1, 8)) and abs(x - rx) > 38 and (x < dx - 46 or x > dx + 30)

    def spot(n, d, gap, y0, y1, up=0):
        got = 0
        for _ in range(2500):
            x, y = q.uniform(6, W - 6), q.uniform(y0, y1)
            if got < n and away(x, y, d, up) and all(math.hypot(x - a, y - b) > gap for a, b in put):
                put.append((x, y)); got += 1
                yield x, y
    for k, (x, y) in enumerate(spot(5, 19, 26, 30, H + 8, 24)):
        tree(U(x, y), q.uniform(1.05, 1.35), ["#4fb65a", "#58c063", "#43a552"][k % 3], seed=k + i // 2)
    for k, (x, y) in enumerate(spot(6, 17, 15, 14, H - 4)):
        for a, b, r in ((0, 0, .62), (.55, -.1, .46), (-.5, .05, .5)):
            sph((U(x, y)[0] + a, U(x, y)[1] + b, .3), (r, r, r * .85), mat(["#57b85f", "#66c56c"][k % 2], .65, 0), seg=26)
    for k, (x, y) in enumerate(spot(9, 14, 11, 8, H - 4)):
        flower(U(x, y), ["#ff6fa3", "#ffd23e", "#ffffff", "#c58bff"][k % 4], 1.25, face=False)


# ---- Build a Number, Team Number Tower: a building plate, and a giraffe beside it
# whose neck is the ruler. One block of the tower is .3983 high here and the page's
# own numbers go up her neck, so block 7 always stands beside the 7. 1: the tower is done.
@toy(512, 832, 2, 2)
def t_giraffe(i):
    BH, P0 = .3983, .3                                    # a block's height, the plate's top
    ortho(5.2, 9, look=(0, 0, 2.6 / math.cos(math.radians(9))), floor=False)
    X = lambda x: x - 1.6                                 # 0 to 3.2, from left to right
    G = "#5cc46a"
    poly((X(1.6), .1, P0 - .1), rrect(1.52, .62, .16), .2, G, (0, 0, 0), b=.05)
    for r_ in range(3):
        for c_ in range(8):
            cyl((X(.24 + c_ * .388), -.3 + r_ * .4, P0 + .03), .115, .1, G, b=.025, v=28)
    Y, B, C = "#ffce4a", "#d98a34", mat("#ffe6ae", .6, .1)
    nx, y0 = X(.8), .1
    top = P0 + 10 * BH
    with at(nx, y0, P0):
        sph((-.2, .16, .74), (.46, .36, .36), Y)            # her body, behind her neck
        for x, y in ((-.46, .06), (-.44, .34), (.02, .02), (.0, .34)):
            cyl((x, y, .3), .085, .56, Y, r2=.1)
            cyl((x, y, .09), .1, .14, "#8a5a38", b=.03)
        for x, y, z, r in ((-.42, -.12, .84, .1), (-.24, -.17, .66, .085), (-.56, -.02, .64, .08)):
            sph((x, y, z), (r, .06, r * 1.1), B)
        tube([(-.58, .16, .9), (-.67, .16, .76), (-.65, .16, .56)], .03, Y)
        sph((-.65, .16, .52), (.05, .05, .09), "#8a5a38")
    # her neck: straight up past all ten numbers, pale in front where they go
    box((nx, y0, (P0 + .1 + top) / 2 + .02), (.6, .42, top - P0 - .06), Y, .19)
    box((nx, y0 - .19, (P0 + .1 + top) / 2 + .02), (.43, .1, top - P0 - .14), C, .05)
    for k in range(1, 10):                                # a line between two numbers
        box((nx, y0 - .245, P0 + k * BH), (.34, .012, .022), mat("#e0b565", .7, 0), .004)
    for s_ in (-1, 1):
        cyl((nx + s_ * .17, y0 - .14, P0 + .1), .1, .2, "#8a5a38", b=.04)
    for k in range(9):                                    # and her patches down both sides
        for s_ in (-1, 1):
            z = P0 + .55 + k * .41 + (.16 if s_ > 0 else 0)
            if z < top - .1:
                sph((nx + s_ * .285, y0 - .08, z), (.045, .13, .13), B, seg=24)
    for k in range(9):                                    # a mane
        sph((nx - .31, y0 + .1, P0 + .95 + k * .36), (.07, .07, .2), "#b9682a", seg=20)
    hz = top + .24
    with at(nx + .06, y0 - .06, hz, rz=20):
        sph((0, 0, 0), (.36, .32, .3), Y)
        sph((.1, -.24, -.1), (.27, .22, .19), "#ffe3a3")
        for s_ in (-1, 1):
            sph((.1 + s_ * .09, -.44, -.06), (.025, .02, .03), "#b9682a")
            tube([(s_ * .13, .02, .24), (s_ * .15, .02, .42)], .04, Y)
            sph((s_ * .15, .02, .44), .068, "#8a5a38")
            sph((s_ * .4, .06, .1), (.17, .07, .1), Y, (0, -s_ * 24, 0))
            sph((s_ * .41, .02, .1), (.1, .05, .055), "#ffb3b8", (0, -s_ * 24, 0))
            if i:
                tube([(s_ * .16 - .06, -.29, .06), (s_ * .16, -.31, .12), (s_ * .16 + .06, -.29, .06)], .02, INK)
            else:
                eye((s_ * .16, -.26, .08), .085, (.35, -.1))
        smile((.1, -.45, -.12 if not i else -.1), .1 if not i else .12, .017, drop=.5 if not i else .8)
        cheeks(.23, -.27, -.05, .05)


# ---- Whose Tracks?: prints pressed into a muddy path, one picture for each of content.js
# TRACKS, in that order. The mud is ONE surface with the feet pushed into it, so a print
# has a floor, a wall and a soft rim, as a real one has. 300 x 124 units, 10 to a unit here.
def _feet():
    """What each foot leaves, round its own middle: (kind, numbers..., how deep)."""
    return dict(
        paw=[("e", 0, 7, 9.5, 7.6, 0, 1), ("e", -5.4, 10, 5, 5, 0, 1), ("e", 5.4, 10, 5, 5, 0, 1)] + [("e", x, y, 3.9, 5.2, r, 1) for x, y, r in ((-12, -4, -24), (-4.4, -10.4, -8), (4.4, -10.4, 8), (12, -4, 24))],
        hoof=[("p", [(f * (1.8 + 7.8 * ((t / .6) ** .75 if t < .6 else math.sqrt(1 - ((t - .6) / .4) ** 4))), -15.5 + 28 * t) for t in [k / 20 for k in range(21)]], 1) for f in (-1, 1)],
        web=[("p", [(0, 12.5), (-13, -9), (-6.4, -8), (0, -14), (6.4, -8), (13, -9)], .8)] + [("c", 0, 12, x, y, 1.9, 1) for x, y in ((-13.4, -10.5), (0, -15.5), (13.4, -10.5))],
        hop=[("e", -6.6, -5.5, 4.7, 10.5, -5, 1), ("e", 6.6, -5.5, 4.7, 10.5, 5, 1), ("e", -3.2, 12.4, 3.4, 4, 0, 1), ("e", 4.8, 14.6, 3.4, 4, 0, 1)],
        claw=[("e", 0, 8.4, 13, 7.4, 0, 1)] + [("e", x, y, 3.2, 3.9, 0, 1) for x, y in ((-12, -1.4), (-6.2, -4.6), (0, -5.8), (6.2, -4.6), (12, -1.4))]
        + [("c", x, y, x * 1.12, y - 6.6, 1.05, .8) for x, y in ((-12.6, -7.4), (-6.5, -10.8), (0, -12), (6.5, -10.8), (12.6, -7.4))])


@toy(720, 298, 6, 2, True)
def t_prints(i):
    import numpy as np
    kinds = json.loads(subprocess.check_output(["node", "-e", "console.log(JSON.stringify(require('./scripts/content.js').TRACKS.map((t)=>t.track)))"], cwd=os.path.dirname(HERE)))
    kind, W, H, q = kinds[i], 300, 124, random.Random(7 + i)
    ortho(H / 10, 74, floor=False)
    nx, ny = 640, 290
    X, Y = np.meshgrid(np.linspace(-14, W + 14, nx), np.linspace(-14, H + 14, ny))      # y goes down, as on the page
    Z, rim = np.zeros_like(X), np.zeros_like(X)

    def press(d, deep):                                    # d: how far outside the shape, in units (inside is minus)
        nonlocal Z, rim
        t = np.clip((1.0 - d) / 4.2, 0, 1)
        Z = np.maximum(Z, t * t * (3 - 2 * t) * deep)
        rim = np.maximum(rim, np.exp(-((d - 3.0) ** 2) / 5.5) * deep)

    def shape(o, cx, cy, k, tilt):
        a = math.radians(tilt)
        u, v = (X - cx) / k, (Y - cy) / k
        u, v = u * math.cos(a) + v * math.sin(a), -u * math.sin(a) + v * math.cos(a)
        if o[0] == "e":
            _, x, y, rx, ry, r, deep = o
            b = math.radians(r)
            p_, q_ = (u - x) * math.cos(b) + (v - y) * math.sin(b), -(u - x) * math.sin(b) + (v - y) * math.cos(b)
            m = np.sqrt((p_ / rx) ** 2 + (q_ / ry) ** 2)
            d = (m - 1) * min(rx, ry)
        elif o[0] == "c":
            _, x0, y0, x1, y1, r, deep = o
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy), 0, 1)
            d = np.hypot(u - x0 - t * dx, v - y0 - t * dy) - r
        else:
            _, pts, deep = o
            d, inside = np.full_like(u, 1e9), np.zeros(u.shape, bool)
            for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
                dx, dy = x1 - x0, y1 - y0
                t = np.clip(((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy), 0, 1)
                d = np.minimum(d, np.hypot(u - x0 - t * dx, v - y0 - t * dy))
                c = ((y0 > v) != (y1 > v)) & (u < (x1 - x0) * (v - y0) / ((y1 - y0) or 1e-9) + x0)
                inside ^= c
            d = np.where(inside, -d, d)
        press(d * k, deep)
    if kind == "snake":                                    # no feet: one long wave, right across the path
        wave = 62 + 21 * np.sin(X / 21.5)
        slope = 21 / 21.5 * np.cos(X / 21.5)
        press(np.abs(Y - wave) / np.sqrt(1 + slope ** 2) - 7.4, 1)
    else:
        for (cx, cy), tilt in zip(((56, 74), (150, 50), (244, 74)), (-7, 5, -5)):
            for o in _feet()[kind]:
                shape(o, cx, cy, 2.05, tilt)
    lump = .05 * np.sin(X / 13 + 1.3 * np.sin(Y / 17)) * np.sin(Y / 11 + .7) + .035 * np.sin(X / 5.1 + Y / 7.3)
    z = lump * (1 - Z) + .17 * rim * (1 - Z) - .78 * Z
    k_ = math.sin(math.radians(74))
    vs = np.stack([(X - W / 2) / 10, (H / 2 - Y) / 10 / k_, z], -1).reshape(-1, 3)
    n = np.arange((ny - 1) * nx).reshape(ny - 1, nx)[:, :-1].ravel()
    fs = np.stack([n, n + nx, n + nx + 1, n + 1], -1)
    o = mesh([tuple(v) for v in vs.tolist()], [tuple(f) for f in fs.tolist()], mat("#c99c69", .72, .12))
    o.data.materials.append(mat("#8a5c36", .5, .35))       # wetter at the bottom of a print
    deep = (Z.ravel()[fs].mean(1) > .72).astype(int)
    o.data.polygons.foreach_set("material_index", deep.tolist())
    U = lambda x, y, zz=0: ((x - W / 2) / 10, (H / 2 - y) / 10 / k_, zz)
    free = lambda x, y: Z[min(ny - 1, max(0, int((y + 14) / (H + 28) * ny))), min(nx - 1, max(0, int((x + 14) / (W + 28) * nx)))] < .02 and rim[min(ny - 1, max(0, int((y + 14) / (H + 28) * ny))), min(nx - 1, max(0, int((x + 14) / (W + 28) * nx)))] < .1
    for _ in range(44):                                    # grass down both sides of the path
        x, y = q.uniform(-4, W + 4), q.choice([q.uniform(-2, 7), q.uniform(H - 5, H + 5)])
        grass(U(x, y, -.05), q.uniform(2.2, 3.4), q.choice(["#4fb65a", "#66c25f", "#3f9f4c"]))
    got = 0
    for _ in range(200):                                   # and a few little stones
        x, y = q.uniform(8, W - 8), q.uniform(14, H - 14)
        if got < 9 and free(x, y):
            r = q.uniform(.16, .34)
            sph(U(x, y, .06), (r, r * .85, r * .6), mat(q.choice(["#e4ddd0", "#b9b2a6", "#d3c3aa"]), .6, .1), (0, 0, q.uniform(0, 180)), seg=20)
            got += 1
    for k in range(3):
        x, y = q.uniform(20, W - 20), q.choice([12, H - 12]) + q.uniform(-3, 3)
        while not all(free(x + a, y + b) for a in (-8, 0, 8) for b in (-6, 0, 6)):
            x, y = q.uniform(20, W - 20), q.choice([12, H - 12]) + q.uniform(-3, 3)
        sph(U(x, y, .16), (.62, .34, .05), mat(["#f08a3c", "#e5b13a", "#d9632e"][k], .6, .1), (q.uniform(-14, 14), q.uniform(-14, 14), q.uniform(0, 180)), seg=20)


# ---- Drive Home: a road up to a little house, as a card. 0 and 1 are open; a river, rocks, a fallen tree and roadworks block the rest (content.js FORK_BLOCKERS, in this order).
@toy(360, 440, 6, 3)
def t_roads(i):
    stage((0, -15, 9.2), (0, .12, .16), 105, floor=False)
    poly((0, .1, -.28), rrect(2.06, 2.86, .55), .56, "#b98a5a", (0, 0, 0), b=.1)
    poly((0, .1, .0), rrect(2.06, 2.86, .55), .16, "#7ccf63", (0, 0, 0), b=.07)
    f = -1 if i == 1 else 1
    mid = lambda t: (f * .62 * math.sin(t * 5.6) * (1 - .35 * t), -2.72 + 4.1 * t)
    n, L_, R_ = 34, [], []
    for k in range(n + 1):
        t = k / n
        (x, y), (x2, y2) = mid(t), mid(t + .01)
        dx, dy = x2 - x, y2 - y
        d, w = math.hypot(dx, dy), .5 - .13 * t
        L_.append((x - dy / d * w, y + dx / d * w)); R_.append((x + dy / d * w, y - dx / d * w))
    poly((0, 0, .09), L_ + R_[::-1], .06, "#6f7488", (0, 0, 0), b=0)
    for k in range(9):
        if i >= 2 and 3 <= k <= 4:
            continue
        (x, y), (x2, y2) = mid(k / 9 + .03), mid(k / 9 + .075)
        tube([(x, y, .125), (x2, y2, .125)], .035, "#fff3c4")
    cabin((mid(1)[0] - .1, 2.02, .06), .86)
    for x, y, r_, c in ((-1.5, 1.7, .5, "#4fb65a"), (1.55, 1.95, .56, "#58c063"), (1.5, -.9 if i != 4 else -1.7, .4, "#4fb65a"), (-1.55, -1.3 if i != 3 else -1.9, .42, "#5cc268")):
        tree((x, y, .05), r_, c, seed=int(x * 10) + i)
    for x, y, c in ((-1.4, .5, "#ff6fa3"), (1.35, .75, "#ffd23e"), (-1.2, -2.3, "#ffffff"), (1.3, -2.2, "#ff8fb8")):
        flower((x, y, .06), c, .45, face=False)
    bx, by = mid(.42)
    if i == 2:                                      # the river has the road
        poly((0, -.95, .06), [(-2.04, -.42)] + [(-2.04 + 4.08 * k / 16, -.42 + .1 * math.sin(k * 1.2)) for k in range(17)] + [(2.04 - 4.08 * k / 16, .42 + .1 * math.sin(k * 1.1)) for k in range(17)], .2, mat("#3fb0ee", .1, 1), (0, 0, 0), b=0)
        q = random.Random(4)
        for k in range(10):
            x, y = -1.7 + k * .38, -.95 + q.uniform(-.24, .24)
            tube([(x - .16, y, .17), (x, y + .06, .18), (x + .16, y, .17)], .028, "#e6f8ff")
    if i == 3:
        for x, y, z, r_, k in ((-.5, 0, .36, .42, 3), (.36, -.08, .42, .5, 8), (-.05, .1, .92, .36, 5), (.86, .1, .3, .3, 11), (-.98, -.05, .28, .28, 21)):
            stone((bx + x, by + y, z), r_, ["#a3a8b6", "#b9b3aa", "#8b94a8"][k % 3], k)
    if i == 4:
        cyl((bx - .1, by, .34), .2, 2.3, "#8a5a38", (0, 90, 6), r2=.16)
        cyl((bx + 1.08, by + .12, .34), .19, .05, "#e2b98a", (0, 90, 6))
        for x, y, z, r_ in ((-1.2, 0, .5, .5), (-1.56, .1, .4, .36), (-1.0, -.34, .4, .34), (-1.05, .34, .5, .36), (-.72, .02, .74, .3)):
            sph((bx + x, by + y, z), r_, "#4fb65a")
    if i == 5:
        for x in (-.72, .72):
            box((bx + x, by, .4), (.09, .09, .72), "#8f95a8", .02)
        for z in (.36, .68):
            box((bx, by, z), (1.8, .1, .22), "#ffffff", .03)
            for k in range(4):
                poly((bx - .66 + k * .45, by - .06, z), [(-.14, -.11), (.02, -.11), (.14, .11), (-.02, .11)], .02, "#f0483e", b=0)
        for x in (-1.14, 1.14):
            cyl((bx + x, by - .3, .12), .2, .05, "#ff8a1f")
            cyl((bx + x, by - .3, .34), .15, .44, "#ff8a1f", r2=.04)
            cyl((bx + x, by - .3, .34), .118, .12, "#ffffff", r2=.09, b=0)
        for x in (-.7, .7):
            sph((bx + x, by, .84), .09, mat("#ffb52e", .3, 0, 2))


# the road he drives along the top, and his car
@toy(760, 240, 1, 1)
def t_lane(i):
    stage((0, -20, 6.4), (0, 0, .62), 196)
    poly((0, 0, .06), rrect(5.6, 1.12, .4), .22, "#7ccf63", (0, 0, 0), b=.08)
    poly((0, -.34, .18), rrect(5.44, .46, .3), .06, "#6f7488", (0, 0, 0), b=.02)
    for k in range(13):
        box((-4.9 + k * .8, -.34, .215), (.4, .06, .02), "#fff3c4", 0)
    cabin((4.4, .55, .16), 1.12, -8)
    for k, (x, r_) in enumerate(((-4.9, .52), (-3.5, .44), (-1.9, .54), (-.4, .42), (1.2, .52), (2.7, .44))):
        tree((x, .66, .14), r_, ["#4fb65a", "#5cc268"][k % 2], seed=k + 3)
        flower((x + .75, .5, .15), ["#ff6fa3", "#ffd23e", "#ffffff"][k % 3], .5, face=False)


@toy(260, 190, 1, 1)
def t_homecar(i):
    stage((0, -14, 2.6), (0, 0, .62), 214)
    with at(0, 0, 0, rz=180):
        J.car((0, 0, 0), "#ef3e3e", s=1.0)
    for t in (.94,):                                # lights in front, and Josh at the wheel
        sph((t, -.34, .52), (.07, .1, .1), mat("#fff6c9", .2, 0, 1.4))
    box((-.1, -.445, .93), (.78, .03, .3), "#a9e2ff", .05)
    sph((.06, -.46, .93), (.17, .05, .17), "#f3c39b")
    sph((.03, -.45, 1.02), (.18, .05, .1), "#2d2430")
    sph((.14, -.5, .94), (.02, .02, .03), INK)


# ---- Season Windows: winter, spring, summer, fall (content.js SEASONS), each a little scene behind a window. Nothing in one is a thing he has to place.
@toy(360, 320, 4, 2)
def t_seasons(i):
    stage((0, -15, 1.9), (0, 0, 1.6), 146, floor=False)
    back = ["#b9dcfb", "#c8f0ff", "#6fcbff", "#ffe0ae"][i]
    box((0, 1.5, 1.62), (3.5, .06, 3.0), mat(back, .8, 0, .35), 0)
    for t in (-1, 1):
        box((t * 1.72, .75, 1.62), (.06, 1.5, 3.0), mat(back, .8, 0, .3), 0)
    q = random.Random(i + 2)
    if i == 0:
        sph((-.7, 1.0, .1), (1.6, .8, .62), "#ffffff"); sph((1.0, .9, .1), (1.3, .8, .5), "#f4faff")
        box((0, .8, .2), (3.4, 1.4, .24), "#ffffff", .05)
        pine((-.82, .9, .5), .78, "#3b8f6a", snow=True); pine((.9, 1.0, .42), .6, "#3b8f6a", snow=True)
        for k in range(26):
            sph((q.uniform(-1.4, 1.4), q.uniform(.1, 1.2), q.uniform(.7, 2.9)), q.uniform(.03, .055), mat("#ffffff", .6, 0, .5), seg=12)
    if i == 1:
        sph((.6, 1.1, .1), (1.7, .7, .7), "#8edb74"); box((0, .8, .22), (3.4, 1.4, .26), "#7ccf63", .05)
        tree((-.7, .9, .3), .78, "#ffb0d0", seed=4)
        for k in range(9):
            sph((-.7 + q.uniform(-.8, .8), .4 + q.uniform(-.1, .4), .4 + q.uniform(0, .9)), (.05, .03, .05), "#ffd3e4", seg=12)
        for x, y, c in ((.34, .25, "#ffd23e"), (.8, .4, "#ffffff"), (1.22, .2, "#b58cff"), (-1.3, .25, "#ffd23e")):
            flower((x, y, .34), c, .62, face=False)
        cloud((.85, 1.3, 2.45), .3)
    if i == 2:
        sph((.95, 1.35, 2.4), .34, mat("#ffd83a", .5, 0, 1.6))
        box((0, 1.1, .74), (3.4, .7, .5), mat("#2ea3e6", .12, 1), .02)
        for k in range(6):
            tube([(-1.4 + k * .52, .74, .84 + (k % 2) * .1), (-1.24 + k * .52, .73, .89 + (k % 2) * .1), (-1.08 + k * .52, .74, .84 + (k % 2) * .1)], .02, "#e6f8ff")
        box((0, .4, .26), (3.4, 1.1, .36), "#f3d391", .06)
        cyl((-.62, .35, 1.1), .035, 1.5, "#ffffff", (0, 10, 0))
        with at(-.5, .35, 1.72, ry=10):
            for k in range(8):
                a, b_ = math.radians(45 * k), math.radians(45 * (k + 1))
                mesh([(0, 0, .42), (.86 * math.cos(a), .5 * math.sin(a), 0), (.86 * math.cos(b_), .5 * math.sin(b_), 0)], [(0, 1, 2)], "#ff5b5b" if k % 2 else "#ffffff", False)
        sph((.7, .2, .66), .24, "#ffffff")
        for k in range(3):
            sph((.7, .2, .66), (.245, .245, .09), ["#ff5b5b", "#3fa7ff", "#ffd23e"][k], (60 * k, 40, 30 * k))
    if i == 3:
        sph((-.6, 1.1, .1), (1.7, .7, .6), "#d99a4e"); box((0, .8, .22), (3.4, 1.4, .26), "#c98a45", .05)
        tree((.72, .9, .3), .82, "#f2872c", seed=6); tree((-.95, 1.1, .3), .56, "#e8b52e", seed=9)
        for k in range(20):
            sph((q.uniform(-1.4, 1.4), q.uniform(0, .5), q.choice((.38, .38, q.uniform(.5, 2.3)))), (.09, .06, .035), q.choice(("#e2502c", "#f2a02c", "#d9762c")), (q.uniform(-50, 50), q.uniform(-50, 50), 0), seg=14)
    W = "#ffffff"
    for t in (-1, 1):
        box((t * 1.76, -.06, 1.6), (.3, .3, 3.14), W, .05)
    box((0, -.06, 3.12), (3.82, .32, .3), W, .05)
    box((0, -.08, 1.62), (.09, .1, 2.8), W, .02); box((0, -.1, 1.82), (3.4, .1, .09), W, .02)
    box((0, -.26, .1), (4.1, .72, .24), "#d9a066", .06)


# ---- Treasure Hunt!: four things in a garden (content.js TREASURE_SPOTS), five pictures of each: nothing found, then the
# piece of map under it, on top of it, behind it and next to it (PREPOSITIONS, in that order).
@toy(300, 270, 20, 5)
def t_spots(i):
    k, st = divmod(i, 5)
    stage((0, -14, 4.0), (.14, 0, 1.5), 118)
    if k == 0:
        tree((0, 0, 0), 1.02, "#4fb65a", seed=2)
    if k == 1:
        if st == 1:
            stone((0, .1, 1.0), 1.22, "#a3a8b6", 3, .78, 12)
        else:
            stone((0, .1, .82), 1.22, "#a3a8b6", 3, .78, 12)
        for x, r_ in ((-1.2, .24), (1.15, .2)):
            stone((x, -.5, r_ * .7), r_, "#8b94a8", 5)
    if k == 2:
        for x in (-1.1, 1.1):
            box((x, 0, .45), (.14, .8, .9), "#4a5468", .04)
        for y in (-.3, 0, .3):
            box((0, y, .95), (2.9, .24, .12), "#c98548", .04)
        for z in (1.4, 1.74):
            box((0, .48, z), (2.9, .12, .26), "#c98548", .04)
        for x in (-1.1, 1.1):
            box((x, .5, 1.4), (.12, .1, 1.0), "#4a5468", .03)
    if k == 3:
        for x in (-.62, .62):
            for y in (-.4, .4):
                cyl((x, y, .36), .09, .72, "#8a5a38")
        box((0, 0, .74), (1.9, 1.5, .1), "#a8713a", .03)
        cabin((0, 0, .76), 1.2)
    grass((-1.6, -.3, 0), .8); grass((1.75, .5, 0), .7)
    if not st:
        return
    spot = [[(0, -.75, .42), (.05, -.7, 3.0), (.92, .95, 2.42), (1.42, -.7, .42)],
            [(.05, -1.06, .3), (0, -.3, 2.02), (1.0, 1.0, 1.36), (1.62, -.7, .42)],
            [(0, -.1, .42), (0, -.12, 1.34), (.4, .85, 1.92), (1.86, -.5, .42)],
            [(0, -.5, .4), (0, -1.05, 2.72), (1.0, .9, 1.7), (1.62, -.6, .42)]][k][st - 1]
    with at(*spot, rz=0, rx=-14 if st != 2 else -8, ry=[0, -8, 6, 10, -7][st]):
        pts = [(-.44, -.34), (-.2, -.31), (.05, -.36), (.42, -.33), (.45, -.05), (.41, .16), (.44, .35), (.12, .32), (-.14, .36), (-.43, .33), (-.4, .08), (-.45, -.1)]
        poly((0, 0, 0), pts, .05, "#ffe9b0", b=.015)
        for a, b_ in (((-.02, -.16), (.24, .12)), ((-.02, .12), (.24, -.16))):
            tube([(a[0], -.05, a[1]), (b_[0], -.05, b_[1])], .042, "#e0312f")
        for t in range(3):
            sph((-.34 + t * .11, -.04, .16 - t * .1), .026, "#8a5a38", seg=12)
    for dx, dz in ((-.62, .42), (.62, .3), (.5, -.42)):
        star((spot[0] + dx, spot[1] - .1, max(.12, spot[2] + dz)), .13, mat("#ffd23e", .3, 0, 1.2), .05)


# ---- Set the Table: the plate, the cup, the fork, the spoon, the napkin (content.js TABLE_ITEMS), then the
# place on the mat where each one goes. One camera, so everything is its true size beside the rest.
FORK = [(-.07, -1.0), (.07, -1.0), (.055, .1), (.2, .3), (.2, .95), (.12, .95), (.11, .45), (.045, .45), (.045, .95), (-.045, .95), (-.045, .45), (-.11, .45), (-.12, .95), (-.2, .95), (-.2, .3), (-.055, .1)]
@toy(240, 240, 10, 5)
def t_setting(i):
    k, ghost = i % 5, i >= 5
    ortho(2.7, 58, (0, 0, .12 if not ghost else 0), floor=not ghost)
    if ghost:
        W, D = mat("#ffffff", .8, 0, 0, 0, .5), "#ffffff"
        ring = lambda pts: [sph((x, y, .02), .03, D, seg=10) for x, y in pts]
        around = lambda a, b_, n: [(a * math.cos(2 * math.pi * t / n), b_ * math.sin(2 * math.pi * t / n)) for t in range(n)]
        if k == 0: ring(around(1.12, 1.12, 40)); cyl((0, 0, 0), 1.05, .01, W, b=0)
        if k == 1: ring(around(.52, .52, 22)); cyl((0, 0, 0), .46, .01, W, b=0)
        if k == 2: poly((0, 0, 0), [(x * 1.25, y * 1.1) for x, y in FORK], .01, W, (0, 0, 0), b=0); ring([(-.32, -1.15 + t * .18) for t in range(14)] + [(.32, -1.15 + t * .18) for t in range(14)] + [(-.16 + t * .16, -1.2) for t in range(3)] + [(-.16 + t * .16, 1.2) for t in range(3)])
        if k == 3: cyl((0, .66, 0), .34, .01, W, b=0); box((0, -.3, 0), (.16, 1.5, .01), W, 0); ring([(-.32 if y < .2 else -.42, y) for y in [-1.15 + t * .18 for t in range(13)]] + [(.32 if y < .2 else .42, y) for y in [-1.15 + t * .18 for t in range(13)]] + [(-.16 + t * .16, -1.2) for t in range(3)] + [(-.24 + t * .16, 1.16) for t in range(4)])
        if k == 4: box((0, 0, 0), (1.3, 1.3, .01), W, 0); ring([(-.74 + t * .185, s_) for t in range(9) for s_ in (-.74, .74)] + [(s_, -.74 + t * .185) for t in range(1, 8) for s_ in (-.74, .74)])
        return
    M = mat("#dfe5ee", .18, .6, 0, .75)
    if k == 0:
        lathe([(0, .02), (.62, .02), (.98, .13), (1.1, .2), (1.06, .24), (.66, .1), (0, .08)], lambda z: "#ffffff" if z < .19 else "#3fa7ff")
        tor((0, 0, .105), .56, .012, "#cfe3f6")
    if k == 1:
        lathe([(0, 0), (.3, 0), (.42, .92), (.45, .96), (.39, .94), (.3, .7), (0, .7)], lambda z: "#ff7a45" if z < .3 or .5 < z < .68 else "#ffb03a")
        cyl((0, 0, .8), .355, .03, "#ffe0a3", b=0)
        tube([(.06, .06, .5), (.18, .16, 1.25), (.42, .2, 1.42)], .045, "#3fa7ff")
    if k == 2:
        poly((0, 0, .1), [(x * 1.25, y * 1.1) for x, y in FORK], .07, M, (0, 0, 0), b=.02)
    if k == 3:
        sph((0, .66, .1), (.31, .42, .1), M); sph((0, .66, .17), (.23, .33, .07), mat("#c3ccda", .2, .5, 0, .7))
        tube([(0, .3, .12), (0, -.2, .1), (0, -1.08, .08)], .075, M)
    if k == 4:
        box((0, 0, .05), (1.4, 1.4, .06), "#ff8fb8", .02)
        for t in (-1, 1):
            box((t * .58, 0, .085), (.07, 1.4, .012), "#ffffff", 0); box((0, t * .58, .086), (1.4, .07, .012), "#ffffff", 0)
        heart((0, -.02, .1), .3, "#ffffff", .03, (0, 0, 0))


@toy(740, 560, 1, 1)
def t_table(i):
    ortho(5.7, 58, (0, 0, 0))
    poly((0, 0, -.12), rrect(3.6, 2.98, .7), .26, "#d9a066", (0, 0, 0), b=.1)
    for k in range(7):
        box((0, -2.5 + k * .83, .015), (6.9 - (.5 if k in (0, 6) else 0), .02, .006), "#c98d52", 0)
    poly((0, 0, .03), rrect(3.05, 2.42, .3), .04, "#ffffff", (0, 0, 0), b=.02)
    poly((0, 0, .045), rrect(2.92, 2.29, .24), .04, "#4f8fe0", (0, 0, 0), b=.02)
    for t in (-1, 1):                               # two pale bands down each end, and the fringe
        for x, w in ((2.52, .16), (2.24, .07)):
            box((t * x, 0, .066), (w, 4.5, .008), "#bcd8fb", 0)
        for k in range(15):
            box((t * 3.16, -2.1 + k * .3, .03), (.2, .07, .03), "#ffffff", .01)


# ---- Web Rescue: a web across the card, and the card once it is open.
@toy(260, 260, 2, 2)
def t_web(i):
    ortho(3.0, 0, (0, 0, 0), floor=False)
    S_ = mat("#ffffff", .3, .4, .35)
    q = random.Random(3)
    ang = [math.radians(a + q.uniform(-5, 5)) for a in range(0, 360, 45)]
    far_ = [1.36 / max(abs(math.cos(a)), abs(math.sin(a))) for a in ang]
    if i == 0:
        for a, r_ in zip(ang, far_):
            tube([(0, 0, 0), (r_ * math.cos(a), 0, r_ * math.sin(a))], .026, S_)
        for r_ in (.3, .56, .84, 1.12, 1.36):
            for k in range(8):
                a, b_ = ang[k], ang[(k + 1) % 8] + (2 * math.pi if k == 7 else 0)
                m = (a + b_) / 2
                tube([(r_ * math.cos(a), 0, r_ * math.sin(a)), (r_ * .84 * math.cos(m), 0, r_ * .84 * math.sin(m)), (r_ * math.cos(b_), 0, r_ * math.sin(b_))], .02, S_)
        for k in range(9):
            a, r_ = ang[k % 8], (.56, .84, 1.12)[k % 3]
            sph((r_ * math.cos(a), -.05, r_ * math.sin(a)), .055, mat("#d8f3ff", .05, 1, .5))
    else:                                           # torn: what is left of it hangs in the corners
        for k in (1, 3, 5, 7):
            a, r_ = ang[k], far_[k]
            tip = (r_ * math.cos(a), r_ * math.sin(a))
            for d in (-.42, 0, .4):
                e = (tip[0] * .62 + d * -math.sin(a) * .7, tip[1] * .62 + d * math.cos(a) * .7 - .12)
                tube([(tip[0], 0, tip[1]), ((tip[0] + e[0]) / 2, 0, (tip[1] + e[1]) / 2 + .03), (e[0], 0, e[1])], .022, S_)
            for z in (.86, .74):
                p1, p2 = [(tip[0] * z + d * -math.sin(a) * (1 - z) * 1.9, tip[1] * z + d * math.cos(a) * (1 - z) * 1.9) for d in (-.42, .4)]
                tube([(p1[0], 0, p1[1]), (tip[0] * z * 1.03, 0, tip[1] * z * 1.03 - .03), (p2[0], 0, p2[1])], .018, S_)


# ---- the clock: an alarm clock with an empty face. The page writes the numbers and turns the hands.
@toy(520, 600, 1, 1)
def t_clock(i):
    ortho(6.0, 4, (0, 0, 2.9))
    for t in (-1, 1):
        tube([(t * 1.1, 0, .9), (t * 1.5, -.1, .14)], .2, "#ffd23e"); sph((t * 1.5, -.1, .16), .24, "#ffd23e")
        with at(t * 1.28, 0, 4.86, ry=t * 32):
            lathe([(0, .62), (.3, .56), (.58, .3), (.68, 0), (.58, -.02), (0, .0)], lambda z: "#ffd23e")
            sph((0, 0, .7), .12, "#ff8a1f")
        tube([(t * .95, 0, 4.4), (t * 1.2, 0, 4.86)], .08, "#8f95a8")
    tube([(-.62, .1, 4.7), (-.4, .1, 5.32), (.4, .1, 5.32), (.62, .1, 4.7)], .1, "#ff8a1f")
    cyl((0, 0, 2.7), 2.22, .9, "#33a7f0", (90, 0, 0), b=.16)
    tor((0, -.42, 2.7), 2.04, .19, "#1f86d8", (90, 0, 0))
    cyl((0, -.42, 2.7), 1.92, .1, mat("#fffdf5", .7, 0, .18), (90, 0, 0), b=.02)



# ---- Robot Talk: listening, a sound coming out, and hooray.
@toy(320, 380, 3, 3)
def t_robot(i):
    stage((0, -15, 3.0), (0, 0, 1.72), 134)
    B, D, G = "#5b9df0", "#3f7fd6", "#ffd23e"
    for x in (-.42, .42):
        cyl((x, 0, .34), .14, .5, "#8f95a8"); box((x, -.1, .1), (.44, .62, .22), D, .08)
    box((0, 0, 1.12), (1.5, 1.0, 1.1), B, .16)
    box((0, -.5, 1.14), (.86, .08, .56), "#dfe8f6", .05)
    for k, c in enumerate(("#ff6b6b", G, "#5fd38d")):
        sph((-.26 + k * .26, -.56, 1.24), .085, mat(c, .2, .6, .9 if i else .25))
    box((0, -.56, 1.0), (.6, .04, .07), "#9fb2cc", .01)
    cyl((0, 0, 1.76), .2, .24, "#8f95a8")
    box((0, 0, 2.42), (1.72, 1.1, 1.14), B, .2)
    box((0, -.52, 2.44), (1.38, .1, .82), "#1f2c4d", .1)
    for t in (-1, 1):
        cyl((t * .92, 0, 2.42), .2, .16, G, (0, 90, 0))
        if i == 2:
            tube([(t * .34 - .13, -.6, 2.5), (t * .34, -.6, 2.64), (t * .34 + .13, -.6, 2.5)], .045, mat("#8ef5ff", .2, 0, 2.4))
        else:
            sph((t * .34, -.58, 2.56), (.15, .05, .17), mat("#8ef5ff", .2, 0, 2.2))
            sph((t * .34 + .03, -.63, 2.54), (.055, .03, .065), "#12203f")
    if i == 1:
        sph((0, -.57, 2.2), (.2, .05, .15), mat("#ff8fb0", .3, 0, 1.6))
        for r_ in (.34, .5):
            for t in (-1, 1):
                tube([(t * (.92 + r_ * math.cos(a)), -.5, 2.3 + r_ * .8 * math.sin(a)) for a in [math.radians(q) for q in range(-42, 43, 12)]], .032, mat(G, .4, 0, .7))
    else:
        tube([(-.24, -.6, 2.24), (-.1, -.6, 2.16), (.1, -.6, 2.16), (.24, -.6, 2.24)], .038, mat("#8ef5ff", .2, 0, 2.2))
    cyl((0, 0, 3.14), .04, .34, "#8f95a8"); sph((0, 0, 3.36), .13, mat("#ff6b6b", .2, .6, 1.4 if i else .4))
    for t in (-1, 1):
        if i == 2:
            tube([(t * .78, 0, 1.44), (t * 1.12, -.1, 1.76), (t * 1.2, -.1, 2.3)], .11, "#8f95a8"); sph((t * 1.2, -.1, 2.42), .2, G)
        else:
            tube([(t * .78, 0, 1.44), (t * 1.08, -.08, 1.2), (t * 1.04, -.2, .84)], .11, "#8f95a8"); sph((t * 1.04, -.22, .74), .2, G)


# ---- Which Is Bigger?: the muncher waits, opens up, and chomps. He looks right; the page turns him round.
@toy(460, 340, 3, 3)
def t_croc(i):
    stage((-.2, -15, 2.4), (-.2, 0, 1.26), 140)
    G, D, L_ = "#4fb65a", "#3b9a4a", "#c9ecae"
    sph((-.9, 0, .92), (1.12, .72, .72), G)
    sph((-.8, -.12, .72), (.98, .66, .52), L_)
    tube([(-1.7, .1, .9), (-2.2, .2, .66), (-2.55, .1, .82), (-2.72, 0, 1.12)], .34, G, taper=[1.5, 1.1, .7, .3])
    for k in range(5):
        cyl((-1.75 + k * .42, 0, 1.52 + .12 * math.sin(k)), .15, .3, D, r2=.02, b=.02)
    for x in (-1.45, -.4):
        for y in (-.5, .5):
            cyl((x, y, .24), .2, .46, D); sph((x + .1, y - .06, .1), (.26, .22, .11), D)
    up = [15, 38, 4][i]
    with at(-.16, 0, 1.14):                         # the lower jaw, the tongue, the teeth
        with at(0, 0, 0, ry=[3, 9, 0][i]):
            box((.98, 0, -.06), (1.72, .86, .24), G, .1); sph((1.78, 0, -.05), (.24, .43, .13), G)
            box((.94, 0, .06), (1.5, .62, .05), "#ff8fa3", .02)
            for k in range(5):
                for y in (-.36, .36):
                    cyl((.4 + k * .32, y, .13), .06, .17, "#ffffff", r2=.01, b=0)
        with at(0, 0, .12, ry=-up):
            box((.96, 0, .16), (1.76, .9, .3), G, .12); sph((1.8, 0, .16), (.26, .46, .17), G)
            for k in range(5):
                for y in (-.38, .38):
                    cyl((.52 + k * .3, y, -.04), .06, .17, "#ffffff", (180, 0, 0), r2=.01, b=0)
            for y in (-.2, .2):
                sph((1.84, y, .34), .07, D)
            for y in (-.34, .34):
                sph((.2, y, .42), .27, G)
                sph((.3, y - .12, .48), .19, "#ffffff")
                if i == 2 and y < 0:
                    tube([(.16, -.66, .46), (.32, -.68, .58), (.48, -.66, .46)], .035, INK)
                else:
                    sph((.38, y - .26, .5), .095, INK); sph((.42, y - .33, .54), .03, "#ffffff")
    if i == 2:
        for k, (x, z) in enumerate(((1.85, 1.75), (2.12, 1.36), (1.5, 2.0))):
            star((x, -.4, z), .13, mat("#ffd23e", .3, 0, 1), .05)


# ---- the drums: red, yellow and blue, each quiet and just hit.
@toy(240, 240, 6, 6)
def t_drum(i):
    c, hit = [("#f0483e", "#c9302c"), ("#ffc53d", "#e39a12"), ("#38a7f0", "#1f7fc9")][i // 2], i % 2
    stage((0, -14, 6.2), (0, 0, .9), 166)
    cyl((0, 0, .62), 1.12, 1.1, c[0], b=.05)
    for z in (.12, 1.14):
        tor((0, 0, z), 1.12, .085, "#fff3d6")
    n = 8
    for k in range(n):
        a, b_ = math.radians(360 * k / n - 90), math.radians(360 * (k + .5) / n - 90)
        tube([(1.17 * math.cos(a), 1.17 * math.sin(a), 1.1), (1.17 * math.cos(b_), 1.17 * math.sin(b_), .16)], .032, "#ffffff")
        b2 = math.radians(360 * (k - .5) / n - 90)
        tube([(1.17 * math.cos(a), 1.17 * math.sin(a), 1.1), (1.17 * math.cos(b2), 1.17 * math.sin(b2), .16)], .032, "#ffffff")
    cyl((0, 0, 1.16), 1.06, .05, mat("#fffaf0", .6), b=.01)
    if hit:                                         # the stick is only there when it lands
        tube([(.16, -.3, 1.3), (1.18, .3, 2.06)], .055, "#c98548"); sph((.16, -.3, 1.3), .16, "#fff3d6")
        for k in range(7):
            t = math.radians(20 + k * 23)
            tube([(-.1 + 1.0 * math.cos(t), -.3, 1.5 + .42 * math.sin(t)), (-.1 + 1.28 * math.cos(t), -.3, 1.5 + .7 * math.sin(t))], .04, mat("#ffd23e", .4, 0, 1))


# ---- Duck Pond Stories and Partner Up!: the pond, and who is in it (content.js STORY_ACTORS). 0 duck, 1 a duck with a
# partner, 2 the duck left over, 3 frog, 4 frog in the air, 5 bee, 6 fish.
@toy(740, 440, 1, 1)
def t_pond(i):
    ortho(5.2, 48, (0, 0, 0))
    lathe([(0, -.1), (4.1, -.1), (4.24, .04), (4.1, .16), (3.72, .12), (3.6, -.02), (0, -.02)], lambda z: "#7ccf63" if z > .1 else "#d9b98a")
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.name != "floor":
            o.scale[1] *= .78
    cyl((0, 0, 0), 3.66, .05, mat("#58c0f0", .08, 1), b=0).scale[1] = .78
    for k, (x, y, r_) in enumerate(((-1.9, .5, .62), (1.5, -.9, .8), (.3, 1.3, .5), (-1.0, -1.4, .55), (2.4, .7, .5))):
        t = tor((x, y, .04), r_, .018, "#c9efff"); t.scale[1] = .7
    for x, y in ((-3.2, 1.35), (3.0, 1.55), (3.45, -.9), (-3.5, -.6)):
        for k in range(3):
            cyl((x + k * .15 - .15, y + .1, .5 + k * .1), .03, 1.0 + k * .2, "#3f9b4a"); sph((x + k * .15 - .15, y + .1, 1.0 + k * .2), (.07, .07, .2), "#8a5a38")
    for x, y in ((-2.6, -2.35), (2.3, -2.45), (.5, -2.72), (-1.3, 2.65), (1.5, 2.6)):
        flower((x, y, .14), ["#ff6fa3", "#ffd23e", "#ffffff"][int(abs(x) * 10) % 3], .6, face=False)


def duckling(mood, umbrella=False):
    Y, O = "#ffd23e", "#ff8a1f"
    sph((0, 0, .5), (.86, .62, .5), Y); sph((.72, 0, .72), (.24, .2, .2), Y, (0, -30, 0))
    sph((.1, -.5, .56), (.44, .16, .27), "#ffc21f")
    with at(-.5, -.06, 1.14):
        sph((0, 0, 0), .46, Y)
        sph((-.42, -.08, -.08), (.26, .2, .09), O, (0, 8, 0))
        if mood == 1:
            sph((-.4, -.08, -.2), (.2, .16, .06), "#e8701a", (0, -16, 0))
        for y in (-.36,):
            if mood == 1:
                tube([(-.24, y - .06, .1), (-.12, y - .1, .2), (0, y - .07, .1)], .035, INK)
            else:
                sph((-.14, y - .02, .13), .085, INK); sph((-.18, y - .09, .17), .028, "#ffffff")
        tube([(0, 0, .4), (.1, 0, .6), (.22, 0, .58)], .04, "#ffc21f")
    if umbrella:
        tube([(.36, -.3, .8), (.42, -.3, 2.2)], .035, "#8f95a8")
        for k in range(8):
            a, b_ = math.radians(45 * k), math.radians(45 * (k + 1))
            mesh([(.42, -.3, 2.34), (.42 + .86 * math.cos(a), -.3 + .7 * math.sin(a), 1.86), (.42 + .86 * math.cos(b_), -.3 + .7 * math.sin(b_), 1.86)], [(0, 1, 2)], "#ff6b8f" if k % 2 else "#ffffff", False)


@toy(230, 220, 7, 7)
def t_actors(i):
    stage((0, -14, 2.6), (0, 0, .98 if i == 2 else .84), 176 if i != 2 else 150)
    if i <= 2:
        duckling(int(i == 1), i == 2)
        t = tor((0, 0, .06), .98, .03, "#c9efff"); t.scale[1] = .5
    if i in (3, 4):
        G, L_ = "#5cc268", "#d9f5b8"
        with at(0, 0, .28 if i == 4 else 0):
            sph((0, 0, .52), (.66, .56, .5), G); sph((0, -.3, .44), (.48, .34, .36), L_)
            for t in (-1, 1):
                if i == 3:
                    sph((t * .66, -.02, .28), (.3, .4, .26), G); sph((t * .74, -.42, .08), (.26, .22, .07), "#48a955")
                    tube([(t * .34, -.42, .42), (t * .36, -.56, .1)], .08, G)
                else:
                    tube([(t * .5, 0, .34), (t * .86, 0, .02), (t * .78, 0, -.24)], .12, G); sph((t * .84, -.08, -.28), (.24, .2, .07), "#48a955")
                    tube([(t * .46, -.3, .7), (t * .9, -.36, 1.02)], .08, G)
                sph((t * .32, -.1, 1.02), .23, G); sph((t * .32, -.24, 1.06), .16, "#ffffff"); sph((t * .32, -.38, 1.06), .075, INK)
            smile((0, -.55, .66), .3, .035, drop=.5) if i == 3 else sph((0, -.54, .64), (.17, .06, .12), "#8c2233")
        if i == 3:
            cyl((0, 0, .02), 1.0, .05, "#3f9b4a", b=.01)
    if i == 5:
        with at(0, 0, .86):
            sph((0, 0, 0), (.72, .52, .52), "#ffd23e")
            for x in (-.02, .34):
                t = tor((x, 0, 0), .47 if x < .1 else .4, .085, "#3a2f2a", (0, 90, 0))
            cyl((.74, 0, 0), .09, .24, "#3a2f2a", (0, 90, 0), r2=.01)
            for y in (-.24, .24):
                sph((.08, y, .62), (.3, .2, .42), mat("#e6f6ff", .1, 1, 0, 0, .75), (18 if y < 0 else -18, -20, 0))
            sph((-.46, -.38, .12), .09, INK); sph((-.5, -.45, .16), .03, "#ffffff")
            tube([(-.52, -.44, -.12), (-.42, -.5, -.18), (-.3, -.48, -.14)], .03, INK)
            for y in (-.16, .16):
                tube([(-.5, y, .36), (-.66, y, .66)], .03, "#3a2f2a"); sph((-.67, y, .68), .06, "#3a2f2a")
    if i == 6:
        with at(0, 0, .8):
            sph((0, 0, 0), (.82, .42, .56), "#ff8a3c")
            for x in (-.12, .3):
                t = tor((x, 0, 0), .5 if x < 0 else .42, .07, "#ffffff", (0, 90, 0)); t.scale[1] = .8
            poly((.98, 0, 0), [(-.24, 0), (.28, .46), (.16, 0), (.28, -.46)], .14, "#ffb03a", b=.05)
            poly((.06, 0, .56), [(-.4, -.06), (.36, -.06), (.2, .32), (-.1, .26)], .1, "#ffb03a", b=.04)
            sph((-.46, -.36, .12), .14, "#ffffff"); sph((-.5, -.47, .12), .07, INK)
            tube([(-.72, -.24, -.16), (-.6, -.34, -.22), (-.46, -.38, -.18)], .03, "#a8431a")
            sph((.02, -.42, -.12), (.2, .07, .13), "#ffb03a", (0, 30, 0))


# ---- Number Line Hop: a lily pad to stand on, plain and with a flower.
@toy(200, 150, 2, 2)
def t_lily(i):
    stage((0, -14, 9.6), (0, 0, .02), 318, floor=False)
    pts = [(1.12 * math.cos(a), 1.0 * math.sin(a)) for a in [math.radians(q) for q in range(104, 438, 9)]]
    poly((0, 0, 0), [(0, .1)] + pts, .13, "#5cc268", (0, 0, 0), b=.05)
    for q in range(120, 420, 40):
        a = math.radians(q)
        tube([(.12 * math.cos(a), .1 + .1 * math.sin(a), .07), (.9 * math.cos(a), .8 * math.sin(a), .07)], .018, "#48a955")
    if i:
        for k in range(7):
            a = 2 * math.pi * k / 7
            sph((.72 + .15 * math.cos(a), -.5 + .13 * math.sin(a), .16), (.12, .1, .07), "#ff9fc6")
        sph((.72, -.5, .22), .08, "#ffd23e")


# ---- Heavy or Light?: down on the left, level, down on the right.
@toy(680, 250, 3, 1)
def t_seesaw(i):
    stage((0, -16, 2.6), (0, 0, .8), 230)
    poly((0, .1, .5), [(-.62, -.5), (.62, -.5), (.12, .44), (-.12, .44)], .7, "#ffb03a", b=.06)
    cyl((0, .1, .92), .17, .96, "#e8503f", (90, 0, 0))
    with at(0, 0, 1.0, ry=[-9, 0, 9][i]):
        box((0, 0, .06), (6.5, .86, .15), "#5b9df0", .06)
        for t in (-1, 1):
            box((t * 2.72, 0, .15), (.9, .8, .06), "#ff8fb8", .02)
            tube([(t * 2.0, -.3, .12), (t * 2.0, -.3, .5), (t * 2.0, .3, .5), (t * 2.0, .3, .12)], .05, "#ffd23e")


# ---- Music Pad: six bells, big and low to little and high, each quiet and then ringing.
@toy(240, 220, 12, 6)
def t_bells(i):
    k, ring = divmod(i, 2)
    c = ["#ff5e5e", "#ff9f43", "#ffd24d", "#5fce74", "#46b4f5", "#b56cf0"][k]
    stage((0, -14, 3.0), (0, 0, 1.08), 176)
    f = 1.0 - k * .055
    with at(0, 0, 1.12 * f - .06, ry=-17 if ring else 0, s=f):
        with at(0, 0, -1.02):
            lathe([(0, .1), (.98, .1), (1.02, .2), (.9, .34), (.72, .7), (.62, 1.16), (.5, 1.46), (.26, 1.62), (0, 1.66)], lambda z: c if z > .3 else "#ffffff")
            tor((0, 0, .44), .86, .05, "#ffffff")
            tor((0, 0, 1.78), .2, .075, "#8a5a38", (90, 0, 0))
            sph(((.3 if ring else 0), -.1, .08), .2, "#ffd23e")
    if ring:
        for t in (-1, 1):
            for q, r_ in enumerate((1.2, 1.46)):
                tube([(t * r_ * math.cos(a) - .1, -.2, 1.0 + r_ * .8 * math.sin(a)) for a in [math.radians(v) for v in range(-30, 31, 12)]], .045, mat(c, .4, 0, .7))


# ---- the two Spidey games: a caterpillar, a ladybird and a fly, loose and webbed; then six silly baddies the same way
# (content.js VILLAINS: Goblin, Rhino, the octopus, Sandy, Sparky, Vulture).
def eyes(p, d, r, state, look=(0, 0)):
    """Two eyes `d` apart round p, facing us: 0 looking, 1 dizzy."""
    for t in (-1, 1):
        x, y, z = p[0] + t * d, p[1], p[2]
        sph((x, y, z), r, "#ffffff")
        if state:
            for a in (45, 135):
                q = math.radians(a)
                tube([(x - r * .55 * math.cos(q), y - r * .98, z - r * .55 * math.sin(q)), (x + r * .55 * math.cos(q), y - r * .98, z + r * .55 * math.sin(q))], r * .15, INK)
        else:
            sph((x + look[0] * r, y - r * .78, z + look[1] * r), r * .5, INK); sph((x + look[0] * r + r * .16, y - r * 1.22, z + look[1] * r + r * .2), r * .15, "#ffffff")


def webbed(z, r, h):
    W = mat("#ffffff", .5, .2, .25)
    for k, (up, a, b_) in enumerate(((-.55, -10, 16), (-.2, -14, -14), (.1, -8, 20), (.42, -12, -10), (.7, -16, 8))):
        q = r * math.sqrt(max(.2, 1 - (up * .9) ** 2))
        tor((0, 0, z + up * h), q + .05, .042, W, (a, b_, 0))
    for t in (-1, 1):
        tube([(t * r * .8, -r * .4, z + h * .5), (t * r * 1.35, 0, z + h * 1.05)], .035, W)


@toy(240, 220, 6, 6)
def t_bugs(i):
    k, web_ = divmod(i, 2)
    stage(((-.14 if k == 0 else 0), -14, 3.2), ((-.14 if k == 0 else 0), 0, .82), 172)
    if k == 0:
        G = ["#7ccf3e", "#5cb83a"]
        for q in range(5):
            x = .95 - q * .44
            sph((x, .02 * q, .42 + .16 * (q % 2)), .4, G[q % 2])
            tube([(x, -.3, .2), (x, -.36, .04)], .06, INK)
        with at(-1.05, -.1, .8):
            sph((0, 0, 0), .5, "#a4e05a"); eyes((-.02, -.4, .1), .19, .15, web_, (-.2, 0))
            tube([(-.16, -.5, -.18), (0, -.54, -.24), (.16, -.5, -.18)] if not web_ else [(-.1, -.5, -.24), (0, -.52, -.18), (.1, -.5, -.24)], .032, INK)
            for t in (-.18, .2):
                tube([(t, 0, .42), (t * 1.5, 0, .74)], .035, INK); sph((t * 1.5, 0, .78), .08, "#ff8a3c")
        if web_:
            with at(-.1, 0, 0):
                webbed(.52, 1.0, .5)
    if k == 1:
        sph((0, 0, .74), (.92, .78, .74), "#f0483e")
        tube([(0, -.8, .74 - .1), (0, -.62, 1.16), (0, -.2, 1.45), (0, .3, 1.42)], .035, INK)
        for x, z in ((-.46, .96), (.46, .96), (-.56, .52), (.56, .52), (-.24, 1.26), (.24, 1.26)):
            sph((x, -.66 if z < 1.2 else -.42, z), (.14, .08, .14), INK)
        sph((0, -.62, .42), (.48, .38, .36), INK); eyes((0, -.92, .5), .2, .16, web_)
        if not web_:
            smile((0, -1.0, .3), .22, .03, drop=.4, c="#ffffff")
        for t in (-1, 1):
            tube([(t * .2, -.7, .74), (t * .34, -.8, 1.02)], .03, INK); sph((t * .35, -.8, 1.05), .06, INK)
            for y in (-.3, .1, .4):
                tube([(t * .7, y, .4), (t * 1.08, y - .05, .06)], .055, INK)
        if web_:
            webbed(.74, .92, .7)
    if k == 2:
        with at(0, 0, .2 if not web_ else 0):
            sph((0, 0, .72), (.6, .52, .56), "#4c6ef5"); sph((.02, .4, .6), (.46, .5, .4), "#7a5cf0")
            for t in (-1, 1):
                with at(t * .42, .12, 1.0, ry=t * (38 if not web_ else 70)):
                    sph((0, 0, .42), (.26, .1, .5), mat("#e6f6ff", .1, 1, 0, 0, .75))
                tube([(t * .3, -.3, .34), (t * .46, -.5, .06 if web_ else .02)], .045, INK); tube([(t * .4, 0, .3), (t * .7, -.1, .06 if web_ else .0)], .045, INK)
            for t in (-1, 1):
                sph((t * .3, -.42, .9), .27, "#ff6b6b")
            eyes((0, -.62, .92), .29, .17, web_)
            smile((0, -.55, .52), .22, .032, drop=.45) if not web_ else tube([(-.12, -.55, .44), (0, -.58, .52), (.12, -.55, .44)], .032, INK)
        if web_:
            webbed(.7, .66, .6)


@toy(240, 220, 12, 6)
def t_baddies(i):
    k, web_ = divmod(i, 2)
    stage((0, -14, 2.8), (0, 0, .94), 166)
    frown = lambda p, w: tube([(p[0] - w, p[1], p[2] - .08), (p[0], p[1] - .03, p[2]), (p[0] + w, p[1], p[2] - .08)], .035, INK)
    if k == 0:                                      # Goblin: green, big ears, a purple hat
        G = "#7ccf3e"
        sph((0, 0, .5), (.66, .54, .5), "#8a5cf0"); sph((0, -.04, 1.12), (.66, .58, .54), G)
        for t in (-1, 1):
            cyl((t * .84, 0, 1.2), .2, .62, G, (0, t * 100, 0), r2=.02); sph((t * .3, -.3, .06), (.26, .32, .12), "#5a3aa8")
            sph((t * .66, -.2, .5), .16, G)
        eyes((0, -.52, 1.2), .24, .19, web_)
        sph((0, -.64, 1.02), (.12, .14, .1), "#5cb83a")
        if web_:
            frown((0, -.6, .84), .2)
        else:
            tube([(-.3, -.52, .9), (-.12, -.6, .8), (.12, -.6, .8), (.3, -.52, .9)], .04, INK)
            for t in (-.14, .14):
                cyl((t, -.62, .8), .045, .12, "#ffffff", r2=.01, b=0)
        cyl((0, .1, 1.72), .56, .1, "#8a5cf0"); cyl((.06, .1, 2.0), .4, .62, "#8a5cf0", (0, 12, 0), r2=.06); sph((.14, .1, 2.32), .1, "#ffd23e")
    if k == 1:                                      # Rhino: a horn and a grumpy brow
        R = "#9aa6bd"
        sph((0, .1, .62), (.86, .7, .62), R); sph((0, -.3, .98), (.64, .56, .5), R); sph((0, -.66, .74), (.46, .36, .32), "#b7c1d4")
        cyl((0, -.96, 1.06), .15, .52, "#fff3d6", (18, 0, 0), r2=.02); cyl((0, -.76, 1.32), .09, .24, "#fff3d6", (10, 0, 0), r2=.02)
        for t in (-1, 1):
            sph((t * .5, -.1, 1.42), (.15, .09, .22), R); sph((t * .5, -.17, 1.42), (.08, .04, .14), "#ff9fb4")
            cyl((t * .46, -.26, .16), .22, .34, R); sph((t * .16, -.98, .78), .045, INK)
        eyes((0, -.72, 1.12), .32, .15, web_)
        if web_:
            frown((0, -.96, .56), .18)
        else:
            tube([(-.2, -.94, .58), (0, -1.0, .5), (.2, -.94, .58)], .035, INK)
            for t in (-1, 1):
                tube([(t * .16, -.88, 1.26), (t * .46, -.78, 1.36)], .045, INK)
    if k == 2:                                      # the octopus
        P = "#ff7a9c"
        sph((0, 0, 1.1), (.74, .66, .72), P)
        for q in range(7):
            a = math.radians(200 + q * 23.3)
            x, y = math.cos(a), math.sin(a) * .8
            tube([(x * .5, y * .4, .6), (x * .86, y * .8, .22), (x * 1.16, y * 1.0, .12), (x * 1.3, y * 1.06, .34 if q % 2 else .22)], .15, P, taper=[1.2, 1, .75, .5])
        eyes((0, -.56, 1.18), .26, .2, web_)
        sph((0, -.66, .84), (.1, .05, .12), "#a8284a") if web_ else smile((0, -.66, .92), .28, .04, drop=.5)
        for x, z in ((-.4, 1.62), (.3, 1.68), (0, 1.78)):
            sph((x, -.26, z - .06), (.1, .06, .08), "#ff9fb8")
    if k == 3:                                      # Sandy: a heap of sand with a face and two sandy fists
        D = "#e9c46a"
        lathe([(0, 0), (1.1, 0), (1.02, .16), (.8, .4), (.64, .8), (.6, 1.2), (.46, 1.56), (.2, 1.78), (0, 1.82)], lambda z: D)
        q = random.Random(4)
        for _ in range(26):
            a, z = q.uniform(math.pi, 2 * math.pi), q.uniform(.05, 1.5)
            r_ = 1.05 - .5 * min(1, z / .8) * .85
            sph((r_ * math.cos(a), r_ * math.sin(a), z), q.uniform(.03, .06), q.choice(("#d2a647", "#f7dc9a")))
        for t in (-1, 1):
            tube([(t * .5, -.1, .9), (t * .92, -.3, .86), (t * 1.06, -.4, 1.14 if not web_ else .6)], .15, D); sph((t * 1.06, -.42, 1.26 if not web_ else .5), .24, D)
        eyes((0, -.5, 1.22), .22, .18, web_)
        sph((0, -.62, .84), (.17, .07, .13), "#8a5a22") if not web_ else frown((0, -.66, .84), .17)
    if k == 4:                                      # Sparky: a lightning bolt on two feet
        Y = mat("#ffd23e", .3, .6, .25)
        poly((0, 0, 1.1), [(.12, .96), (-.62, -.1), (-.14, -.1), (-.34, -.86), (.62, .24), (.12, .24), (.5, .96)], .5, Y, b=.09)
        eyes((-.02, -.28, 1.36), .2, .17, web_)
        frown((0, -.32, 1.02), .15) if web_ else tube([(-.18, -.3, 1.06), (0, -.33, .97), (.18, -.3, 1.06)], .04, INK)
        for t in (-1, 1):
            tube([(t * .2 - .1, 0, .5), (t * .26 - .06, -.05, .12)], .06, "#ff8a1f"); sph((t * .28 - .06, -.14, .08), (.17, .24, .09), "#ff8a1f")
            if not web_:
                star((t * 1.0, -.1, 1.5 - .5 * t), .15, mat("#ffffff", .3, 0, .8), .05)
    if k == 5:                                      # Vulture: a bald bird in a fluffy collar
        V = "#4f7d6a"
        sph((0, .1, .7), (.7, .56, .6), V)
        for t in (-1, 1):
            with at(t * .56, .08, .92, ry=t * (-24 if not web_ else -4)):
                sph((t * .16, 0, -.2), (.26, .4, .62), "#3d6455")
            tube([(t * .2, -.1, .2), (t * .2, -.16, .08)], .06, "#ffb03a"); sph((t * .2, -.28, .05), (.15, .22, .06), "#ffb03a")
        for q in range(9):
            a = 2 * math.pi * q / 9
            sph((.42 * math.cos(a), -.06 + .34 * math.sin(a), 1.2), .19, "#ffffff")
        sph((0, -.1, 1.6), (.44, .42, .44), "#ffc2a8")
        cyl((0, -.6, 1.5), .15, .42, "#ffb03a", (104, 0, 0), r2=.03); sph((0, -.82, 1.4), (.05, .06, .12), "#ffb03a")
        eyes((0, -.42, 1.7), .19, .15, web_)
        if not web_:
            for t in (-1, 1):
                tube([(t * .06, -.56, 1.82), (t * .34, -.46, 1.92)], .04, INK)
    if web_:
        z, r_, h = [(.86, .74, .8), (.74, .86, .66), (.98, .86, .74), (.8, .84, .8), (1.0, .56, .86), (.94, .74, .84)][k]
        webbed(z, r_, h)


# ---- Make an Island: only sea, then the island; only grass, then the lake (content.js LANDFORMS). He taps the middle of the picture.
@toy(560, 500, 4, 2, True)
def t_landform(i):
    sky("#ffffff", "#ffffff", power=.95)
    sun((46, 0, -36), 3.2)
    cam((0, -9.2, 11), (0, .15, 0), 92)
    q = random.Random(i // 2 + 3)
    if i < 2:
        ground("#3fb0ee")
        for k in range(46):
            x, y = q.uniform(-5, 5), q.uniform(-4.4, 5)
            if i == 1 and x * x / 5.2 + y * y / 4 < 1.25:
                continue
            tube([(x - .22, y, .02), (x, y + .08, .03), (x + .22, y, .02)], .03, "#d8f3ff")
        if i == 1:
            lathe([(0, .16), (1.5, .14), (1.95, .06), (2.2, -.04)], lambda z: "#f6dc9c")
            sph((0, .25, .05), (1.32, 1.16, .55), "#7ccf63")
            for x, y, r_ in ((-.45, .3, 1), (.55, .62, .8)):
                pts = [(x, y, .4), (x + .1, y, 1.0), (x + .28 * r_, y, 1.62 * r_ + .2)]
                tube(pts, .09, "#a8713a")
                tx, ty, tz = pts[-1]
                for k in range(7):
                    a = 2 * math.pi * k / 7
                    tube([(tx, ty, tz), (tx + .42 * math.cos(a), ty + .42 * math.sin(a), tz + .16), (tx + .8 * math.cos(a), ty + .8 * math.sin(a), tz - .2)], .085, "#3f9b4a", taper=[1, .9, .4])
            sph((.9, -.95, .24), .17, "#ff6b6b"); star((-1.05, -1.1, .2), .2, "#ff9f43", .06, (0, 0, 0))
    else:
        ground("#7ccf63")
        for k in range(40):
            x, y = q.uniform(-5, 5), q.uniform(-4.4, 5)
            if i == 3 and x * x / 5.2 + y * y / 4 < 1.4:
                continue
            (grass if k % 3 else lambda p_: flower(p_, q.choice(("#ff6fa3", "#ffffff", "#ffd23e")), .6, face=False))((x, y, 0))
        if i == 3:
            lathe([(0, .02), (1.8, .02), (2.06, .06), (2.3, .0)], lambda z: "#e8d3a0")
            cyl((0, 0, .03), 1.86, .05, mat("#3fb0ee", .08, 1), b=0)
            for x, y, r_ in ((-.6, .3, .4), (.7, -.5, .5), (.2, .9, .3)):
                tor((x, y, .06), r_, .02, "#d8f3ff")
            for k in range(3):
                cyl((1.75 + k * .14, .9, .4 + k * .06), .03, .8 + k * .12, "#3f9b4a"); sph((1.75 + k * .14, .9, .84 + k * .12), (.06, .06, .16), "#8a5a38")
            with at(-.2, -.1, .02, s=.42):
                duckling(0)


# ---- Story Dice: three dice, an empty face to the front; the page puts the picture on it.
@toy(260, 260, 3, 3)
def t_die(i):
    stage((-3.0, -15, 4.0), (.04, 0, 1.0), 208)
    c = ["#ff7b7b", "#59b2f7", "#ffc53d"][i]
    box((0, 0, 1.02), (2.0, 2.0, 2.0), c, .3)
    box((0, -1.0, 1.02), (1.62, .05, 1.62), "#fffdf6", .02)
    for x, y in ((-.5, -.5), (.5, .5), (0, 0)):
        cyl((x, y, 2.03), .16, .03, "#ffffff", b=.01)
    for y, z in ((-.45, .6), (.45, 1.44)):
        cyl((-1.01, y, z), .16, .03, "#ffffff", (0, 90, 0), b=.01)


# ---- Tidy Up Time: the toy box, the bookshelf, the art cup, the laundry basket (content.js TIDY_SETS), waiting, then with something put away in it.
@toy(280, 250, 8, 4)
def t_homes(i):
    k, full = divmod(i, 2)
    stage((0, -14, 4.4), (0, 0, 1.0), 152)
    if k == 0:
        box((0, 0, .62), (2.1, 1.4, 1.16), "#ffb03a", .08); box((0, 0, 1.18), (1.84, 1.14, .12), "#a8611c", .02)
        for x, c, a in ((-.6, "#ff5e5e", "A"), (0, "#46b4f5", ""), (.6, "#5fce74", "")):
            star((x, -.74, .62), .24, c, .06)
        with at(0, .7, 1.24, rx=62):
            box((0, .55, 0), (2.1, 1.2, .14), "#ffc766", .05)
        if full:
            box((-.45, 0, 1.4), (.5, .5, .5), "#f0483e", .06, (0, 14, 20)); sph((.4, .05, 1.42), .36, "#46b4f5"); sph((.4, .05, 1.42), (.365, .365, .1), "#ffffff", (20, 30, 0))
    if k == 1:
        box((0, .3, 1.1), (2.2, .12, 2.1), "#b9793f", .03)
        for x in (-1.08, 1.08):
            box((x, 0, 1.1), (.12, .8, 2.16), "#d99a58", .03)
        for z in (.08, 1.08, 2.12):
            box((0, 0, z), (2.26, .8, .12), "#d99a58", .03)
        cs = ["#46b4f5", "#ffc53d", "#5fce74", "#b56cf0", "#ff8fb8", "#f0483e"]
        for r_, z in ((0, .16), (1, 1.16)):
            for b_ in range(6 if (r_ == 0 or full) else 3):
                h = .66 + .12 * ((b_ * 7 + r_ * 3) % 3) / 2
                box((-.84 + b_ * .27, -.08, z + h / 2), (.21, .54, h), "#f0483e" if (r_ and full and b_ == 3) else cs[(b_ + r_ * 2) % 5], .03)
    if k == 2:
        lathe([(0, .02), (.66, .02), (.76, 1.3), (.7, 1.32), (.62, .3), (0, .3)], lambda z: "#46b4f5" if z < .42 or z > .86 else "#ffffff")
        for x, y, c, t in ((-.3, .1, "#ffc53d", -10), (0, .2, "#5fce74", 2), (.3, .06, "#b56cf0", 12)) + (((.1, -.24, "#f0483e", -4),) if full else ()):
            with at(x, y, .5, ry=t):
                cyl((0, 0, .72), .09, 1.3, c); cyl((0, 0, 1.45), .09, .22, "#ffe2b8", r2=.015, b=0); sph((0, 0, 1.54), .03, c)
    if k == 3:
        lathe([(0, .02), (.92, .02), (1.18, 1.16), (1.1, 1.18), (.9, .5), (0, .5)], lambda z: "#fff3d6" if int(z * 7) % 2 else "#e9cf9c")
        tor((0, 0, 1.18), 1.15, .09, "#d9a85f")
        for t in (-1, 1):
            tube([(t * 1.12, -.26, 1.12), (t * 1.42, -.2, 1.02), (t * 1.42, .2, 1.02), (t * 1.12, .26, 1.12)], .07, "#d9a85f")
        sph((-.35, .1, 1.08), (.6, .56, .3), "#8fd3ff"); sph((.4, .2, 1.06), (.5, .5, .28), "#ffd0de")
        if full:
            tube([(.1, -.3, 1.2), (.14, -.5, 1.62), (.5, -.46, 1.7), (.62, -.42, 1.4)], .2, "#ff6b6b"); tube([(.02, -.3, 1.3), (.2, -.3, 1.3)], .21, "#ffffff")


# ---- Hide & Seek!: a bush to hide behind.
@toy(240, 220, 1, 1)
def t_bush(i):
    stage((0, -14, 3.0), (0, 0, .9), 176)
    q = random.Random(5)
    for x, y, z, r_ in ((0, .2, .82, .82), (-.72, .05, .6, .62), (.74, .08, .62, .62), (-.34, -.3, .52, .55), (.38, -.32, .5, .55), (.05, .1, 1.24, .5)):
        sph((x, y, z), r_, "#4fb65a" if q.random() < .6 else "#5cc268")
    for k in range(9):
        x = -1.0 + k * .25
        sph((x, -.72 - .05 * math.sin(k * 2), .42 + .22 * ((k * 5) % 4) / 2), .055, ["#ff6fa3", "#ffffff"][k % 2])


BLOCKS = ["#ff5e5e", "#ff9f43", "#ffd24d", "#7be08a", "#3ec7c7", "#5ec8ff", "#8a7bff", "#c77dff", "#ff7ac0", "#a0d468"]


# ---- one toy block in ten colors (content.js BLOCK_COLORS): the Team Number Tower, and the blocks he measures with.
@toy(200, 150, 10, 5)
def t_cube(i):
    ortho(1.72, 24, (0, 0, .5), floor=False)
    c = BLOCKS[i]
    box((0, 0, .5), (1.9, 1.3, 1.0), c, .1)
    for x in (-.5, .5):
        cyl((x, 0, 1.03), .24, .14, c, b=.03)


# ---- How Tall?: a giraffe, a tree, a house and a rocket (content.js TALL_THINGS). No perspective and all exactly as tall,
# so the page can make one just as many blocks high as it says.
@toy(300, 400, 4, 4)
def t_talls(i):
    ortho(4.4, 8, (0, 0, 1.94))
    if i == 0:
        Y, B = "#ffc53d", "#c97a2b"
        for x, y in ((-.5, .22), (.42, .22), (-.42, -.2), (.5, -.2)):
            cyl((x, y, .5), .13, 1.0, Y); cyl((x, y, .07), .15, .14, "#7a4a22")
        sph((0, 0, 1.16), (.76, .48, .46), Y)
        tube([(-.5, 0, 1.3), (-.68, 0, 2.0), (-.72, 0, 2.7), (-.72, 0, 3.2)], .26, Y, taper=[1.3, 1.05, .9, .8])
        with at(-.8, -.04, 3.36):
            sph((0, 0, 0), (.36, .28, .28), Y); sph((-.3, -.04, -.1), (.25, .23, .19), "#ffe2a0")
            for t in (-1, 1):
                sph((-.42, t * .08 - .2, -.04), .03, INK)
                sph((.16, t * .24, .12), (.18, .07, .1), Y, (0, -20, t * 20))
                tube([(.06, t * .1, .2), (.08, t * .12, .5)], .045, Y); sph((.08, t * .12, .5), .075, B)
            sph((-.06, -.25, .07), .075, INK); sph((-.09, -.31, .1), .025, "#ffffff")
            tube([(-.44, -.2, -.17), (-.34, -.26, -.21), (-.22, -.27, -.18)], .022, INK)
        for x, z, r_ in ((-.3, 1.24, .13), (.06, 1.36, .12), (.36, 1.16, .14), (.02, 1.02, .11), (-.62, 1.72, .1), (-.72, 2.2, .1), (-.74, 2.66, .09)):
            sph((x, -.44 if z < 1.5 else -.24, z), (r_, .07, r_), B)
        tube([(.7, 0, 1.3), (.94, 0, 1.1), (.96, 0, .8)], .045, Y); sph((.96, 0, .74), .09, B)
    if i == 1:
        lathe([(0, 0), (.42, 0), (.28, .3), (.24, 1.5), (.2, 2.2), (0, 2.2)], lambda z: "#a8713a")
        for x, y, z, r_ in ((0, .1, 2.6, .92), (-.72, 0, 2.2, .62), (.72, 0, 2.24, .62), (0, -.3, 2.14, .66), (-.42, -.1, 3.0, .6), (.44, -.1, 3.02, .6), (0, 0, 3.24, .62)):
            sph((x, y, z), r_, "#4fb65a" if (x * 10) % 2 < 1 else "#5cc268")
        for x, z in ((-.7, 2.3), (.2, 2.0), (.62, 2.6), (-.2, 2.8), (.3, 3.3)):
            sph((x, -.86, z), .1, "#f0483e")
    if i == 2:
        box((0, 0, 1.3), (1.9, 1.3, 2.6), "#ffe2b8", .05)
        poly((0, 0, 2.6), [(-1.2, 0), (1.2, 0), (0, 1.26)], 1.56, "#e8503f", b=.05)
        box((.62, .1, 3.3), (.3, .34, .86), "#c9675a", .03)
        box((0, -.67, .52), (.62, .08, 1.04), "#3f8df0", .04); sph((.2, -.74, .5), .055, "#ffd23e")
        for z in (1.62, 2.24)[:1]:
            for x in (-.5, .5):
                box((x, -.66, z + .1), (.54, .08, .62), "#ffffff", .03); box((x, -.7, z + .1), (.42, .06, .5), "#8fd3ff", .02)
                box((x, -.73, z + .1), (.05, .05, .5), "#ffffff", 0); box((x, -.73, z + .1), (.42, .05, .05), "#ffffff", 0)
        cyl((0, -.8, 3.0), .22, .06, "#ffffff", (90, 0, 0), b=0); cyl((0, -.83, 3.0), .16, .06, "#8fd3ff", (90, 0, 0), b=0)
    if i == 3:
        lathe([(0, .5), (.52, .5), (.66, 1.2), (.66, 2.1), (.46, 2.9), (.2, 3.5), (0, 3.86)], lambda z: "#e8503f" if z > 2.75 else "#ffffff")
        tor((0, 0, 1.0), .62, .06, "#5b9df0"); cyl((0, 0, .42), .36, .3, "#8f95a8", r2=.3)
        cyl((0, -.6, 2.0), .3, .12, "#ffd23e", (90, 0, 0)); cyl((0, -.66, 2.0), .22, .1, "#8fd3ff", (90, 0, 0))
        for a in (-1, 1):
            poly((a * .84, 0, .62), [(-.3 * a, .62), (.34 * a, -.2), (.34 * a, -.62), (-.24 * a, -.3)], .16, "#e8503f", b=.05)
        poly((0, -.62, .6), [(-.08, .5), (.08, .5), (.08, -.6), (-.08, -.6)], .5, "#c93a2c", b=.03)


# ---- Friends Race: an open car each; the page puts the driver in it.
@toy(260, 180, 2, 2)
def t_kart(i):
    stage((0, -15, 2.8), (0, 0, .7), 214)
    c = ["#ef3e3e", "#3f8df0"][i]
    for y in (.58, -.58):
        for x in (-.92, .92):
            wheel((x, y, .36), .36, .26)
    sph((0, 0, .6), (1.62, .62, .4), c); box((-.1, 0, .72), (1.5, .84, .26), c, .1)
    box((-.18, -.02, .86), (.84, .6, .1), "#2d2430", .03)
    sph((1.36, -.3, .66), (.1, .12, .12), mat("#fff6c9", .2, 0, 1.4)); box((-1.5, 0, 1.0), (.3, 1.1, .08), "#ffd23e", .03); box((-1.46, 0, .84), (.08, .3, .3), "#ffd23e", .02)
    cyl((.72, -.6, .64), .19, .04, "#ffffff", (90, 0, 0), b=0)
    tube([(.44, -.1, .86), (.36, -.1, 1.06)], .035, "#8f95a8")


# a little house to get home to
@toy(200, 190, 1, 1)
def t_house(i):
    stage((0, -15, 3.4), (.04, 0, .84), 226)
    cabin((0, 0, 0), 1.06, -10)



# ---- the crayon he writes with, in six colors (scripts/trace.js INKS). Its tip is
# 8% in from the left and 8% up from the bottom, where the page puts the line.
CRAYONS = ["#e8413a", "#2f7de0", "#2fa24f", "#8a4fd8", "#ef7f1a", "#e0408f"]


@toy(300, 300, 6, 6)
def t_crayon(i):
    ortho(3.0, 0, (0, 0, 0), floor=False)
    c = CRAYONS[i]
    with at(-1.26, 0, -1.26, ry=47):
        cyl((0, 0, .22), .05, .46, c, r2=.2, b=.03)             # the tip, a little blunt
        cyl((0, 0, .5), .2, .12, c, r2=.27, b=.02)
        cyl((0, 0, 1.74), .285, 2.4, c, b=.03)
        cyl((0, 0, 1.74), .3, 1.86, "#fff6e2", b=.01)            # its paper
        for z in (.9, 2.58):
            cyl((0, 0, z), .306, .1, c, b=.01)
        for k in range(9):                                       # a wavy band round the middle
            sph((-.24 + k * .06, -.3 + abs(k - 4) * .012, 1.74 + .1 * math.sin(k * 1.9)), .045, c, seg=16)
        cyl((0, 0, 2.98), .27, .1, c, r2=.22, b=.03)


# ---- 描福字: the scroll she writes on (370 x 450 of the page's points, ten to a unit), and
# a writing brush with ink on it, held exactly as the crayon is.
@toy(740, 900, 1, 1)
def t_fuscroll(i):
    ortho(45, 90, floor=False)
    q = random.Random(8)
    U = lambda x, y, z=0: ((x - 185) / 10, (225 - y) / 10, z)
    gold = mat("#f2c14e", .3, .5)
    line = lambda x0, y0, x1, y1, r: cyl(U((x0 + x1) / 2, (y0 + y1) / 2, .58), r, math.hypot(x1 - x0, y1 - y0) / 10, gold, (90, 0, 0) if x0 == x1 else (0, 90, 0), v=20)
    tube([U(112, 32, .6), U(148, 20, .6), U(185, 16, .6), U(222, 20, .6), U(258, 32, .6)], .26, "#c9302c")   # the cord it hangs by
    box(U(185, 230, 0), (31.6, 39.0, .5), mat("#6f1010", .7, .1), .1)                # brocade
    for k in range(17):
        for m in range(21):
            if (k + m) % 2 == 0:
                x, y = 33 + k * 19, 44 + m * 18.6
                if x < 42 or x > 328 or y < 58 or y > 402:
                    sph(U(x, y, .26), (.42, .42, .06), "#8d2018", seg=16)
    box(U(185, 230, .3), (28.4, 34.0, .5), mat("#b01616", .7, .1), .1)               # the red paper
    for _ in range(260):                                                             # flecks of gold in it
        x, y = q.uniform(47, 323), q.uniform(64, 396)
        edge = min(x - 43, 327 - x, y - 60, 400 - y)
        if q.random() < (1 if edge < 22 else .2):
            r = q.uniform(.08, .24)
            sph(U(x, y, .56), (r, r * q.uniform(.5, 1), .02), gold, (0, 0, q.uniform(0, 180)), seg=10)
    for d, r in ((7, .2), (12, .1)):                                                 # two gold lines round it
        x0, x1, y0, y1 = 43 + d, 327 - d, 60 + d, 400 - d
        for a in ((x0, y0, x1, y0), (x0, y1, x1, y1), (x0, y0, x0, y1), (x1, y0, x1, y1)):
            line(*a, r)
        for x in (x0, x1):
            for y in (y0, y1):
                sph(U(x, y, .58), r, gold, seg=16)
    for sx in (-1, 1):                                                               # a curl of cloud in each corner
        for sy in (-1, 1):
            cx, cy = 185 + sx * 119, 230 + sy * 147
            for ox, oy, rr in ((0, 0, 6), (-sx * 11, 0, 5), (0, -sy * 11, 5)):
                a0 = math.atan2(-oy, -ox) if (ox or oy) else math.atan2(-sy, -sx)
                tube([U(cx + ox + math.cos(a0 + t * .55) * rr * (1 - t * .075), cy + oy + math.sin(a0 + t * .55) * rr * (1 - t * .075), .62) for t in range(11)], .14, gold)
    for y in (36, 424):                                                              # the two rods
        cyl(U(185, y, .9), 1.0, 32.4, mat("#7a4524", .35, .5), (0, 90, 0), b=.1, v=48)
        for sx in (-1, 1):
            cyl(U(185 + sx * 160, y, .9), 1.3, 1.5, gold, (0, 90, 0), b=.3, v=48)
            sph(U(185 + sx * 166, y, .9), (.45, .9, .9), gold, seg=32)


@toy(300, 300, 1, 1)
def t_maobi(i):
    ortho(3.0, 0, (0, 0, 0), floor=False)
    with at(-1.26, 0, -1.26, ry=47):
        lathe([(.02, 0), (.09, .1), (.2, .3), (.26, .5), (.25, .7), (.2, .86)], lambda z: "#1c1512" if z < .42 else "#fff4dc")
        cyl((0, 0, .92), .215, .16, "#3b2a20", b=.03)
        cyl((0, 0, 2.0), .165, 2.1, mat("#d9a254", .35, .5), b=.03)                  # bamboo
        for z in (1.45, 2.35):
            cyl((0, 0, z), .182, .06, "#b67c36", b=.02)
        cyl((0, 0, 3.08), .17, .12, "#c9302c", r2=.12, b=.03)


# ---- Dot to Dot: each picture is cut out along the very line he draws
# (content.js DOT_PICTURES, in this order), seen straight on, so it fills his
# outline exactly. 100 of the page's points are one unit.
def _dots():
    import json
    return json.loads(subprocess.check_output(["node", "-e", "console.log(JSON.stringify(require('./scripts/content.js').DOT_PICTURES))"], cwd=os.path.dirname(HERE)))


def XY(x, y):
    return ((x - 50) * .037, (50 - y) * .052)


def outline(line, n=18):
    out = []
    for a, p in zip(line, line[1:]):
        for k in range(1, n + 1) if len(p) > 2 else [n]:
            t, u = k / n, 1 - k / n
            c = p[2:] if len(p) > 2 else None
            out.append(XY(*([u ** 3 * a[q] + 3 * u * u * t * c[q] + 3 * u * t * t * c[2 + q] + t ** 3 * p[q] for q in (0, 1)] if c else p[:2])))
    return out


def slab(pts, c, y=0, d=.5, b=.12):
    """Standing up, facing us, its front face at y - d/2."""
    return poly((0, y, 0), pts, d, c, b=b)


def face(x, z, s=1, mood=.4, cheek=True, y=-.3):
    with at(x, y, z, s=s):
        for t in (-1, 1):
            eye((t * .3, 0, 0), .15)
        smile((0, 0, -.2), .3, .035, INK, mood)
        if cheek:
            for t in (-1, 1):
                sph((t * .52, .02, -.22), (.11, .03, .08), "#ff8fa8")


@toy(444, 624, 11, 4)
def t_dotpics(i):
    pic = _dots()[i]
    ortho(5.2, 0, (0, 0, 0), floor=False)
    k, line = pic["id"], pic["line"]
    P = outline(line)
    if k == "kite":
        top, right, bot, left = [XY(*q[:2]) for q in line[:4]]
        mid = XY(50, 36)
        for a, b_, c in ((top, right, "#ffcf3f"), (right, bot, "#f0483e"), (bot, left, "#ffcf3f"), (left, top, "#2f9be8")):
            slab([a, b_, mid], c, d=.22, b=.03)
        tube([(top[0], -.16, top[1]), (bot[0], -.16, bot[1])], .035, "#8a5a38"); tube([(left[0], -.16, left[1]), (right[0], -.16, right[1])], .035, "#8a5a38")
        tail = [(bot[0] + .16 * math.sin(t * 1.5), 0, bot[1] - t * .2) for t in range(5)]
        tube(tail, .03, "#f0483e")
        for t, c in ((2, "#2f9be8"), (4, "#5fce74")):
            for q in (-1, 1):
                sph((tail[t][0] + q * .13, -.04, tail[t][2]), (.13, .05, .08), c, (0, q * 20, 0))
        face(0, .62, .95, y=-.2)
    if k == "house":
        slab(P, "#ffe9c4", d=.4, b=.04)
        l, t, r_ = XY(16, 44), XY(50, 13), XY(84, 44)
        slab([l, r_, t], "#f0483e", y=-.06, d=.5, b=.04)
        for q in range(4):
            z = l[1] + .14 + q * .34
            w = (t[1] - z) / (t[1] - l[1]) * r_[0]
            tube([(-w + .06, -.33, z), (w - .06, -.33, z)], .02, "#d0342c")
        box((0, -.24, XY(0, 78)[1] + .02), (.72, .12, 1.06), "#2b93d6", .08); sph((.24, -.34, XY(0, 78)[1]), .05, "#ffd23e")
        for q in (-1, 1):
            x, z = q * .78, XY(0, 60)[1]
            box((x, -.22, z), (.56, .1, .56), "#ffffff", .04); box((x, -.27, z), (.44, .06, .44), mat("#ffe08a", .35, 0, .5), .03)
            box((x, -.31, z), (.05, .03, .44), "#ffffff", 0); box((x, -.31, z), (.44, .03, .05), "#ffffff", 0)
            for w in range(3):
                flower((x - .18 + w * .18, -.3, z - .42), ["#ff6fa3", "#ffcf3f", "#ff6fa3"][w], .16, face=False) if False else sph((x - .18 + w * .18, -.3, z - .34), .08, ["#ff6fa3", "#ffcf3f", "#ff6fa3"][w])
        cyl((0, -.34, XY(0, 34)[1]), .2, .06, "#ffffff", (90, 0, 0)); cyl((0, -.38, XY(0, 34)[1]), .15, .05, mat("#ffe08a", .35, 0, .5), (90, 0, 0))
    if k == "star":
        tips = [XY(*q[:2]) for q in (line[1], line[4], line[2], line[0], line[3])]      # round the outside: top, right, low right, low left, left
        def meet(a, b_, c, d):
            x1, y1, x2, y2, x3, y3, x4, y4 = *a, *b_, *c, *d
            q = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
            u = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / q
            return (x1 + u * (x2 - x1), y1 + u * (y2 - y1))
        pts = []
        for q in range(5):
            pts += [tips[q], meet(tips[q], tips[(q + 2) % 5], tips[(q + 1) % 5], tips[(q + 4) % 5])]
        slab(pts, "#ffcf3f", d=.44, b=.1)
        face(0, XY(0, 46)[1], .82)
    if k == "gem":
        a, b_, r_, bot, l = [XY(*q[:2]) for q in line[:5]]
        z = r_[1]
        ml, mr = (l[0] * .42, z), (r_[0] * .42, z)
        for pts, c in (([l, a, ml], "#7fe0f7"), ([a, b_, mr, ml], "#c4f4ff"), ([b_, r_, mr], "#4cc3ea"), ([l, ml, bot], "#4cc3ea"), ([ml, mr, bot], "#8be6fb"), ([mr, r_, bot], "#2f9fd6")):
            slab(pts, mat(c, .12, .8), d=.34, b=.02)
        for x, z_, s in ((-.72, .98, .2), (.86, .3, .13)):
            star((x, -.24, z_), s, "#ffffff", .03, k=.3, n=4)
        face(0, z - .42, .8, cheek=False, y=-.24)
    if k == "heart":
        slab(P, "#f0405f", d=.56, b=.2)
        tube([(-1.02, -.3, .98), (-.94, -.3, 1.34), (-.66, -.3, 1.52)], .07, "#ffc2cd")
        face(0, .1, 1.25)
    if k == "cone":
        low, rim = XY(50, 91), XY(80, 53)
        slab([low, rim, (-rim[0], rim[1])], "#e3a659", y=.06, d=.4, b=.06)
        for q in range(1, 6):                                      # the waffle
            f = q / 6
            for t in (-1, 1):
                a, b_ = (t * rim[0] * (1 - 2 * f), rim[1]), None
                x1 = low[0] + t * rim[0] * (1 - f)
                tube([(a[0], -.16, rim[1] - .02), (x1, -.16, low[1] + (rim[1] - low[1]) * (1 - f))], .022, "#c07f35")
        top = [q for q in P if q[1] >= rim[1] - .001]
        slab(top, "#ff9ec4", d=.6, b=.2)
        q = random.Random(4)
        for n in range(16):
            x, z = q.uniform(-1, 1), q.uniform(.3, 1.8)
            box((x * (1 if z < 1 else .75), -.31, z), (.17, .05, .055), ["#ffcf3f", "#46b4f5", "#5fce74", "#ffffff"][n % 4], .02, (0, q.uniform(0, 180), 0))
        sph((0, -.05, 2.13), .19, "#e5283c"); tube([(0, -.05, 2.26), (.07, -.05, 2.44)], .02, "#5c8a3a")
        face(0, .72, 1.0, y=-.32)
    if k == "fish":
        slab(P, "#ff8a2b", d=.5, b=.16)
        for x, h_ in ((38, .92), (56, .76)):
            X, Z = XY(x, 48)
            slab([(X - .1, Z - h_), (X + .1, Z - h_), (X + .1, Z + h_), (X - .1, Z + h_)], "#ffffff", y=-.03, d=.5, b=.03)
        with at(*[XY(47, 0)[0], -.3, XY(0, 52)[1]]):
            sph((.1, 0, 0), (.3, .06, .17), "#ffb03a", (0, 24, 0))
        X, Z = XY(25, 43)
        eye((X, -.26, Z), .2, (-.4, 0)); smile((X - .04, -.27, Z - .42), .2, .035, INK, .4)
        sph((X + .34, -.25, Z - .34), (.12, .03, .08), "#ff6f7c")
        for q in range(3):
            tor((XY(8, 0)[0] - .02 - q * .0, 0, XY(0, 30 - q * 7)[1]), .07 + q * .03, .016, mat("#8fd6ff", .1, .5), (90, 0, 0))
    if k == "crown":
        slab(P, mat("#ffc22e", .22, .7, 0, .25), d=.46, b=.05)
        lo = XY(0, 80)[1]
        w = XY(86, 0)[0]
        slab([(-w, lo), (w, lo), (w, lo + .42), (-w, lo + .42)], "#e5283c", y=-.05, d=.46, b=.04)
        for q, c in ((-1, "#46b4f5"), (0, "#ffffff"), (1, "#5fce74")):
            sph((q * .78, -.28, lo + .21), .13, mat(c, .15, .8))
        for x, y in ((14, 30), (50, 18), (86, 30)):
            X, Z = XY(x, y)
            sph((X, 0, Z), .14, mat("#ff5e8a", .15, .8))
        face(0, XY(0, 58)[1], 1.0)
    if k == "truck":
        lo = XY(0, 72)[1]
        bed = [XY(13, 72), XY(46, 72), XY(46, 42), XY(13, 42)]
        cab = [XY(46, 72), XY(87, 72), XY(87, 46), XY(78, 20), XY(46, 20)]
        slab(bed, "#ffc22e", d=.5, b=.05); slab(cab, "#f0483e", d=.56, b=.07)
        for q in range(4):
            box((XY(18 + q * 8, 0)[0], -.27, XY(0, 56)[1]), (.09, .06, 1.1), "#e09a14", .02)
        slab([XY(53, 25), XY(74.5, 25), XY(80, 43), XY(53, 43)], mat("#bfe9ff", .12, .7), y=-.08, d=.5, b=.04)
        tube([(XY(66, 0)[0], -.35, XY(0, 47)[1]), (XY(66, 0)[0], -.35, XY(0, 69)[1])], .02, "#c22f28"); box((XY(58, 0)[0], -.34, XY(0, 52)[1]), (.2, .05, .06), "#ffe2b8", .02)
        sph((XY(84, 0)[0], -.25, XY(0, 58)[1]), .12, mat("#fff3b0", .2, .3, 1))
        for x in (27, 70):
            X = XY(x, 0)[0]
            for r_, d, c in ((.5, .3, "#2d2c38"), (.27, .34, "#dfe5ee"), (.1, .38, "#f0483e")):
                cyl((X, -.2, lo - .02), r_, d, c, (90, 0, 0))
        for q, (x, y, c) in enumerate(((19, 37, "#a3a8b6"), (30, 35, "#b9b3aa"), (40, 38, "#8b94a8"))):
            X, Z = XY(x, y)
            stone((X, 0, Z), .24, c, 3 + q * 5)
    if k == "cat":
        slab(P, "#f7a24b", d=.54, b=.16)
        for t in (-1, 1):
            a, b_, c = [(t * abs(XY(*q)[0]), XY(*q)[1]) for q in ((79.5, 24), (70, 38), (82, 40))]
            slab([a, b_, c], "#ffd0de", y=-.12, d=.4, b=.04)
            eye((t * .5, -.28, XY(0, 54)[1]), .23)
            for q in (-1, 0, 1):
                tube([(t * .72, -.3, XY(0, 68)[1] + q * .09), (t * 1.3, -.32, XY(0, 67)[1] + q * .22)], .016, "#ffffff")
            sph((t * .22, -.26, XY(0, 70)[1]), (.3, .12, .22), "#fff1df")
        for q in (-1, 0, 1):
            tube([(q * .26, -.27, XY(0, 40)[1]), (q * .2, -.28, XY(0, 40)[1] - .36 + abs(q) * .1)], .05, "#d97b22")
        sph((0, -.4, XY(0, 65)[1]), (.13, .07, .09), "#ff6f91")
        for t in (-1, 1):
            smile((t * .15, -.39, XY(0, 69)[1]), .15, .028, INK, .5)
    if k == "rocket":
        body = [q for q in P if abs(q[0]) <= XY(72, 0)[0] + .001 and q[1] >= XY(0, 60)[1] - .001]
        for t in (-1, 1):
            slab([(t * abs(x), z) for x, z in [XY(72, 60)] + [q for q in P if q[0] > XY(72, 0)[0] - .0 and q[1] < XY(0, 60)[1] + .001] + [XY(50, 82), XY(60, 60)]], "#f0483e", y=.06, d=.36, b=.05)
        slab([XY(72, 60), XY(28, 60), XY(36, 83.2), XY(50, 82), XY(64, 83.2)], "#dfe5ee", d=.5, b=.06)
        slab(body, "#f7f9fc", d=.6, b=.16)
        nose = [q for q in body if q[1] >= XY(0, 25)[1]]
        slab(nose, "#f0483e", y=-.03, d=.6, b=.12)
        for r_, d, c in ((.5, .16, "#2f7de0"), (.38, .2, mat("#bfe9ff", .1, .8))):
            cyl((0, -.3, XY(0, 41)[1]), r_, d, c, (90, 0, 0))
        tube([(-.2, -.42, XY(0, 41)[1] + .12), (-.08, -.42, XY(0, 41)[1] + .22)], .035, "#ffffff")
        for t in (-1, 0, 1):
            sph((t * .34, -.3, XY(0, 56)[1]), .07, "#2f7de0")
        for w, h_, c, y in ((.62, .9, "#ff9f1c", .04), (.38, .6, "#ffe066", -.1)):
            z = XY(0, 84)[1]
            slab([(-w / 2, z), (-w / 2 - .02, z - .1), (0, z - h_ + .1), (w / 2 + .02, z - .1), (w / 2, z)], mat(c, .4, 0, 1.2), y=y, d=.24, b=.06)


# ---- the bins he sorts into, in six colors: the whole crate, then only its front, so what he sorts really drops IN behind it.
# There is a white sign on the front for the page to write on (main.css .bin__sign).
CRATES = ["#f0483e", "#2f8fe6", "#ffc53d", "#43b85c", "#ff8c3a", "#9a63e0"]


@toy(340, 300, 12, 6)
def t_crates(i):
    c, front = CRATES[i % 6], i >= 6
    stage((0, -14, 6.2), (0, -.1, .86), 172, floor=not front)
    W, D, H = 2.7, 1.7, 1.62
    dark = {"#f0483e": "#b92f28", "#2f8fe6": "#1f66ad", "#ffc53d": "#cf9216", "#43b85c": "#2d8743", "#ff8c3a": "#cc6320", "#9a63e0": "#6f41b0"}[c]
    if not front:
        box((0, 0, .08), (W - .1, D - .1, .14), dark, .03)
        box((0, D / 2 - .06, H / 2), (W, .12, H), dark, .04)
        for t in (-1, 1):
            box((t * (W / 2 - .06), 0, H / 2), (.12, D, H), dark, .04)
        box((0, D / 2 - .06, H), (W + .16, .24, .2), c, .08)
        for t in (-1, 1):
            box((t * (W / 2 - .04), 0, H), (.24, D + .1, .2), c, .08)
    box((0, -D / 2 + .06, H / 2), (W, .14, H), c, .06)
    box((0, -D / 2 + .02, H), (W + .16, .26, .22), c, .1)
    for t in (-1, 1):
        box((t * (W / 2 - .08), -D / 2 - .02, H / 2 - .05), (.2, .14, H - .16), c, .06)
    box((0, -D / 2 + .0, .1), (W, .2, .2), c, .06)
    poly((0, -D / 2 - .04, .82), rrect(.86, .56, .2), .07, "#fffdf6", b=.03)
    for x in (-.74, .74):
        for z in (.38, 1.26):
            sph((x, -D / 2 - .09, z), .035, "#d8d2c4", seg=12)


# ---- the balloons with a letter or a number on them (Letter, Number and Name Hunt): four colors, whole and burst.
HUNT = ["#ffd34a", "#ff9dbd", "#7fcdf8", "#9be28c"]


@toy(240, 300, 8, 4)
def t_hunt(i):
    c, gone = HUNT[i % 4], i >= 4
    stage((0, -14, 1.2), (0, 0, -.1), 152, floor=False)
    if not gone:
        lathe([(0, -1.16), (.1, -1.14), (.3, -.92), (.72, -.42), (1.0, .14), (1.06, .52), (.96, .92), (.66, 1.24), (.3, 1.38), (0, 1.42)], lambda z: c)
        cyl((0, 0, -1.24), .16, .16, c, r2=.05, b=.03)
        tube([(0, 0, -1.3), (.08, 0, -1.48), (-.06, 0, -1.62)], .022, "#ffffff")
        tube([(-.62, -.72, .82), (-.72, -.62, .56), (-.72, -.62, .3)], .06, "#ffffff")
        sph((-.42, -.72, 1.04), .06, "#ffffff")
    else:
        q = random.Random(3 + i)
        for k in range(9):
            a = 2 * math.pi * k / 9 + q.uniform(-.1, .1)
            r_ = q.uniform(.78, 1.08)
            x, z = math.cos(a) * r_, math.sin(a) * r_ + .12
            tri = [(-.13, -.2), (.15, -.16), (.05, .24)]
            t = a + math.pi / 2 + q.uniform(-.5, .5)
            poly((x, 0, z), [(u * math.cos(t) - v * math.sin(t), u * math.sin(t) + v * math.cos(t)) for u, v in tri], .07, c, b=.03)
        star((0, .05, .12), .5, "#fff6c8", .1, k=.42, n=9)


# ---- a square button that lights up: off, then lit gold, red, blue and green; then red, blue and green waiting (Copy My Picture, Finish the Butterfly, Peek & Copy, Copy Me!).
LAMPS = [("#ffc21f", "#ffdf6e"), ("#ff4b47", "#ff8a7a"), ("#2b8df0", "#74c0ff"), ("#2fbf57", "#86e79a")]


@toy(200, 200, 8, 8)
def t_lamp(i):
    ortho(2.5, 90 - 14, (0, 0, .1), floor=False)
    poly((0, 0, 0), rrect(1.1, 1.1, .34), .24, "#e6ebf4" if i == 0 else "#ffffff", (0, 0, 0), b=.08)
    if i == 0:
        poly((0, 0, .16), rrect(.86, .86, .24), .2, "#c3cddf", (0, 0, 0), b=.08)
        poly((0, -.0, .275), rrect(.7, .7, .18), .02, "#cfd8e8", (0, 0, 0), b=0)
    else:
        lit = i <= 4
        a, b_ = LAMPS[i - 1 if lit else i - 4]
        a = a if lit else ["#b5403d", "#2f659f", "#37854b"][i - 5]
        poly((0, 0, .18), rrect(.88, .88, .24), .3, mat(a, .3, .4, .55) if lit else mat(a, .55, .1, 0, 0, 1), (0, 0, 0), b=.1)
        if lit:
            poly((0, 0, .345), rrect(.62, .62, .2), .02, mat(b_, .3, .2, 1.1), (0, 0, 0), b=0)
            tube([(-.62, .3, .36), (-.62, .56, .36), (-.34, .64, .36)], .05, mat("#ffffff", .2, .3, 1))


# ---- ones and tens: a stack of one to ten little cubes, then the rod that is ten of them. All one size, so ten ones ARE as tall as a ten.
@toy(72, 440, 11, 11)
def t_units(i):
    ortho(10.2, 12, (0, 0, 4.98), floor=False)
    n, ten = (i + 1, False) if i < 10 else (10, True)
    with at(0, 0, 0, rz=-24):
        for k in range(n):
            box((0, 0, k * .985 + .5), (.96, .96, .965), "#2f80e8" if ten else "#ffb822", .07)
        if ten:
            box((0, 0, 4.93), (.9, .9, 9.7), "#2f80e8", .02)


# ---- the ten frame: a hole, and the blue and the yellow counters that go in it.
@toy(150, 150, 3, 3)
def t_chips(i):
    ortho(2.5, 90 - 26, (0, 0, .06), floor=False)
    if i == 0:
        poly((0, 0, 0), rrect(1.12, 1.12, .24), .12, "#f0d6ab", (0, 0, 0), b=.04)
        cyl((0, 0, .05), .84, .04, "#c79f68", b=0); cyl((0, -.03, .072), .8, .02, "#d9b480", b=0)
        return
    c, d = [("#2f86ee", "#6fb4ff"), ("#ffb91f", "#ffdc7a")][i - 1]
    cyl((0, 0, .2), .92, .32, c, b=.1)
    cyl((0, 0, .36), .68, .06, d, b=.03)
    star((0, 0, .4), .36, c, .04, (0, 0, 0))


# ---- Long or Short?: the caterpillar's head, its two kinds of middle, and its tail. The page lays them end to end.
@toy(150, 170, 4, 4)
def t_crawl(i):
    ortho(2.75, 14, (0, 0, .82), floor=False)
    g = ["#ffd23e", "#5fce74", "#3fb457", "#5fce74"][i]
    if i == 0:
        sph((0, 0, .96), .96, g)
        with at(0, 0, .96, rz=-16):
            for t in (-1, 1):
                eye((t * .34 - .08, -.84, .2), .22, (-.3, 0))
            smile((-.08, -.92, -.16), .36, .045, INK, .6)
            for t in (-1, 1):
                sph((t * .62 - .06, -.7, -.16), (.13, .06, .09), "#ff8fa8")
        for t in (-1, 1):
            tube([(t * .3, 0, 1.82), (t * .42, 0, 2.02)], .045, "#8a5a38"); sph((t * .45, 0, 2.07), .1, "#ff6fa3")
        return
    r_ = .8 if i < 3 else .62
    for t in (-1, 1):                                     # little shoes
        sph((t * .34 * r_, -.36, .1), (.2, .26, .12), "#ff7a45" if i % 2 else "#8a5bdc")
    sph((0, 0, r_ + .12), r_, g)
    if i < 3:
        for a in (-38, 0, 38):
            sph((math.sin(math.radians(a)) * r_ * .97, -.42, r_ + .12 + math.cos(math.radians(a)) * r_ * .82), .1, "#fff3b0" if i == 1 else "#c9f5b8")
    else:
        sph((r_ * .9, 0, r_ + .3), .18, "#ff6fa3")


# ---- Star Search: a star, the same star found, and what is not a star (content.js STAR_POOL, in this order).
@toy(220, 220, 7, 7)
def t_skybits(i):
    stage((0, -14, .4), (0, 0, 0), 196, floor=False)
    if i < 2:
        star((0, 0, 0), 1.12, mat("#ffd23e", .35, .3, .75 if i else .12), .4, k=.52)
        for t in (-1, 1):
            if i:
                tube([(t * .3 - .1, -.3, .08), (t * .3, -.31, .2), (t * .3 + .1, -.3, .08)], .035, INK)
            else:
                eye((t * .28, -.24, .1), .15)
            sph((t * .48, -.22, -.14), (.1, .04, .07), "#ff8f6b")
        smile((0, -.26, -.12), .34 if i else .22, .036, INK, .9 if i else .4)
        if i:
            for a in range(5):
                x = math.radians(54 + a * 72)
                star((math.cos(x) * 1.0, -.1, math.sin(x) * 1.0), .15, mat("#ffffff", .3, 0, 1.4), .05, k=.3, n=4)
    if i == 2:
        pts = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(55, 306, 10)]
        inn = [(.62 + math.cos(math.radians(a)) * .82, math.sin(math.radians(a)) * .82) for a in range(260, 99, -10)]
        poly((.12, 0, 0), pts + inn, .4, "#ffe08a", b=.08)
        eye((-.48, -.22, .16), .12); smile((-.44, -.23, -.16), .16, .03, INK, .4)
    if i == 3:
        for x, z, r_ in ((-.62, -.12, .46), (0, .12, .64), (.62, -.08, .5), (-.24, -.24, .46), (.28, -.26, .46)):
            sph((x, 0, z), (r_, r_ * .8, r_), "#f4f8ff")
        for t in (-1, 1):
            eye((t * .22, -.54, .14), .12)
        smile((0, -.58, -.08), .18, .03, INK, .4)
    if i == 4:
        with at(0, 0, 0, ry=32):
            lathe([(0, -.7), (.36, -.66), (.46, -.1), (.4, .5), (.2, .92), (0, 1.08)], lambda z: "#f0483e" if z > .5 else "#f7f9fc")
            cyl((0, -.42, .16), .2, .12, "#2f7de0", (90, 0, 0)); cyl((0, -.47, .16), .14, .1, mat("#bfe9ff", .1, .8), (90, 0, 0))
            for t in (-1, 1):
                poly((t * .42, 0, -.5), [(0, .34), (t * .36, -.3), (0, -.16)][::t], .12, "#f0483e", b=.03)
            lathe([(0, -1.16), (.12, -.98), (.2, -.74), (0, -.7)], lambda z: mat("#ffb02e", .4, 0, 1.3))
    if i == 5:
        sph((0, 0, .16), (.5, .5, .46), mat("#a8f0ff", .08, .9, 0, 0, .75)); sph((0, 0, .14), (.2, .2, .24), "#5fce74")
        for t in (-1, 1):
            eye((t * .08, -.2, .2), .06)
        lathe([(0, -.32), (.4, -.3), (1.04, -.06), (1.06, 0), (.5, .16), (0, .18)], lambda z: "#b9c4d8" if z < -.04 else "#dfe6f2")
        for a in range(-2, 3):
            sph((a * .4, -.86 + abs(a) * .13, -.1), .09, mat(["#ff5e5e", "#ffd24d", "#5ec8ff"][a % 3], .3, .3, .9))
    if i == 6:
        with at(0, 0, 0, ry=-18, rx=24):
            lathe([(0, -.72)] + [(.72 * math.cos(math.radians(a)), .72 * math.sin(math.radians(a))) for a in range(-80, 81, 10)] + [(0, .72)], lambda z: "#e58a4a" if int((z + 1) * 5) % 2 else "#f7b26a")
            lathe([(.92, -.02), (1.22, -.02), (1.22, .02), (.92, .02), (.92, -.02)], lambda z: "#ffe0a3")


# ---- Count the Blocks and Look From Above: one block, seen from its corner with no perspective, so the page can stack them.
@toy(240, 268, 2, 2)
def t_isocube(i):
    ortho(1.68, 30, (0, 0, .5), floor=False)
    c, d = [("#f2a64a", "#d98a2c"), ("#4f97f0", "#2f73cf")][i]
    with at(0, 0, 0, rz=45):
        box((0, 0, .5), (1, 1, 1), c, .06)
        for p, r_ in (((0, -.5, .5), (90, 0, 0)), ((-.5, 0, .5), (90, 0, -90)), ((.5, 0, .5), (90, 0, 90)), ((0, 0, 1.0), (0, 0, 0))):
            poly(p, rrect(.32, .32, .08), .02, d, r_, b=.005)


# ---- Word Family Houses: four houses with a white sign for the page to write the family on.
@toy(320, 300, 4, 4)
def t_families(i):
    stage((0, -15, 3.2), (.02, 0, 1.02), 190)
    walls, roof = [("#fff0d4", "#f0483e"), ("#dff1ff", "#2f7de0"), ("#ffe3ec", "#9a63e0"), ("#e6f8dc", "#2fa24f")][i]
    box((0, 0, .62), (2.1, 1.3, 1.24), walls, .06)
    poly((0, 0, 1.22), [(-1.36, 0), (1.36, 0), (0, 1.0)], 1.6, roof, b=.08)
    box((.72, .2, 1.86), (.26, .26, .7), "#c98b5e", .03); box((.72, .2, 2.22), (.34, .34, .1), "#ffffff", .03)
    cyl((0, -.82, 1.62), .2, .06, "#ffffff", (90, 0, 0)); cyl((0, -.86, 1.62), .14, .05, mat("#ffe08a", .35, 0, .5), (90, 0, 0))
    poly((0, -.68, .72), rrect(.84, .36, .12), .08, "#fffdf6", b=.03)
    for t in (-1, 1):
        for k in range(3):
            sph((t * (1.0 - k * .2), -.74, .14 + (k % 2) * .04), .13, "#4fb65a"); sph((t * (1.0 - k * .2), -.86, .2), .05, ["#ff6fa3", "#ffd24d", "#ffffff"][k])


# ============================ PART 15: the last flat shapes ============================
# A toy wagon for the trains that carry letters, days and months: its side is a
# plain flat board, because the page writes on it. In the order of WAGONS in
# scripts/toys.js; the last one is empty, waiting for the car that is missing.
WAGONS = ["#e23636", "#ff9f43", "#ffcf3f", "#6bd07b", "#4fbdf5", "#7a5cd6", "#ec4e9c", "#ff7043", "#a1887f", "#f4f6fb"]


@toy(180, 200, 10, 5)
def t_wagon(i):
    ortho(2.62, 11, (0, 0, 1.08))
    c = WAGONS[i]
    v = [int(c[k:k + 2], 16) for k in (1, 3, 5)]
    dark = "#%02x%02x%02x" % tuple(int(q * .74) for q in v) if i < 9 else "#8fa3c4"
    box((0, 0, .44), (2.0, .9, .16), "#3a4a6b", .05)
    box((0, 0, 1.22), (1.98, 1.0, 1.42), c, .13)
    box((0, 0, 1.93), (2.12, 1.14, .16), dark, .07)
    for t in (-1, 1):
        wheel((t * .56, -.5, .29), .29, .16, tyre="#2d2c38", hub="#ffd54a")
        sph((t * 1.04, -.3, .45), .1, "#5a6a86")


# ---- Shape's Real Twin: a ball, a box, a cone and a can (content.js SOLID_SETS, in this order).
@toy(300, 300, 4, 4)
def t_solids(i):
    stage((0, -14, 4.4), (0, 0, 1.12), 150)
    if i == 0:
        sph((0, 0, 1.2), 1.2, "#4fa8f5", seg=72)
    if i == 1:
        box((0, 0, 1.02), (1.9, 1.9, 1.9), "#ffc12e", .1, (0, 0, 34))
    if i == 2:
        lathe([(0, 0), (1.14, 0), (1.2, .05), (1.18, .14), (.07, 2.34), (0, 2.4)], lambda q: "#ff7f9b", fine=1)
    if i == 3:
        cyl((0, 0, 1.12), .98, 2.2, "#5fce74", b=.09)
        cyl((0, 0, 2.2), .82, .08, "#46b65e", b=.03)


# ---- Double It!: a butterfly with the same number of spots on each wing, 1 to 5.
SPOTS = {1: [(1.24, 2.0)], 2: [(1.3, 2.08), (.98, .74)], 3: [(.86, 2.12), (1.6, 2.06), (.98, .74)],
         4: [(.86, 2.12), (1.6, 2.06), (.72, .86), (1.26, .6)], 5: [(.78, 1.76), (1.12, 2.42), (1.68, 1.96), (.72, .86), (1.26, .6)]}


@toy(520, 370, 5, 3)
def t_butterfly(i):
    ortho(4.7, 4, (0, 0, 1.6), floor=False)

    def lobe(cx, cz, a, b_, tilt, grow=0):
        out = []
        for k in range(44):
            g = 2 * math.pi * k / 44
            r = 1 + .1 * math.cos(2 * g + .6)
            x, z = (a + grow) * r * math.cos(g), (b_ + grow) * r * math.sin(g)
            q = math.radians(tilt)
            out.append((cx + x * math.cos(q) - z * math.sin(q), cz + x * math.sin(q) + z * math.cos(q)))
        return out
    for t in (-1, 1):
        for cx, cz, a, b_, tilt, c, rim in ((1.2, 2.06, 1.06, .82, 24, "#ffab3d", "#f0672f"), (.96, .76, .8, .62, -30, "#ffc95c", "#f0672f")):
            for grow, y, col, d in ((.1, .06, rim, .2), (-.02, -.06, c, .2)):
                pts = [(t * x, z) for x, z in lobe(cx, cz, a, b_, tilt, grow)]
                poly((0, y, 0), pts if t > 0 else pts[::-1], d, col, b=.07)
        for x, z in SPOTS[i + 1]:
            cyl((t * x, -.18, z), .27, .08, "#ffffff", (90, 0, 0), b=.03)
            sph((t * x, -.2, z), (.2, .1, .2), "#3f7df0")
    for k, (z, r) in enumerate(((.62, .2), (1.0, .24), (1.4, .26), (1.8, .27))):
        sph((0, -.1, z), (r, r, r * 1.1), "#6b4bd8" if k % 2 else "#8a6bf0")
    sph((0, -.2, 2.36), .42, "#8a6bf0")
    for t in (-1, 1):
        eye((t * .16, -.55, 2.44), .125, (0, 0))
        tube([(t * .12, -.2, 2.72), (t * .26, -.2, 3.0), (t * .5, -.2, 3.08)], .035, "#4a3a8a"); sph((t * .52, -.2, 3.08), .08, "#ff6fa3")
        sph((t * .27, -.52, 2.24), (.07, .04, .05), "#ff8fc0")
    smile((0, -.6, 2.22), .13, .028, INK, .6)


# ---- Word Cards' room (part 16): his bedroom at reading time. It is dark on
# purpose: white words are read all over it, so nothing pale is bigger than a bulb.
@place
def p_bedroom():
    sky("#1b1035", "#2a1a52", light="#9a8cff", power=.6)
    sun((50, 0, -36), .75, c="#b9b4ff")
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#3a2658")
    for i in range(-7, 8):
        box((i * 1.2, 0, .01), (1.14, 40, .05), ["#4a3069", "#432b61"][i % 2], .03)
    box((0, 12, 13), (40, .4, 26), "#33225f", .02)
    for i in range(-4, 5):
        box((i * 2.6, 11.78, 13), (1.3, .04, 26), "#3a2869", .004)
    box((0, 11.7, .5), (40, .3, 1.0), "#4b3780", .06)
    rug(("#5a3f96", "#7a5cc0", "#6a4dad"))
    q = random.Random(4)
    for k in range(26):                                  # stars on the wallpaper
        x, z = q.uniform(-6, 6), q.uniform(6.5, 16)
        star((x, 11.7, z), q.uniform(.1, .2), mat("#8f7ad0", .7, 0, .25), .04)
    BULB = ["#ffd23e", "#ff7f9b", "#5ec8ff", "#7be08a", "#ff9f43", "#c08bff"]
    for r_, (z0, dip, n) in enumerate(((16.1, 1.0, 11), (14.9, .9, 9))):   # fairy lights, up under his phone's clock: no word lies there
        pts = [(-6.4 + 12.8 * k / 40, 11.2, z0 - dip * math.sin(math.pi * ((k / 40 * 2) % 1))) for k in range(41)]
        tube(pts, .035, "#1c1236")
        for k in range(n):
            t = (k + .5) / n
            p = pts[round(t * 40)]
            sph((p[0], 11.05, p[2] - .22), (.13, .13, .19), mat(BULB[(k + r_) % 6], .4, 0, 1.5), seg=16)
    for t in (-1, 1):                                    # a bookcase each side
        with at(t * 4.7, 10.2, 0, rz=t * -14):
            box((0, .5, 3.1), (3.0, .2, 6.2), "#3c2a6b", .04)
            for z in (.12, 2.1, 4.1, 6.1):
                box((0, 0, z), (3.0, 1.2, .2), "#6d55ab", .05)
            for w in (-1, 1):
                box((w * 1.45, 0, 3.1), (.2, 1.2, 6.2), "#6d55ab", .05)
            for j, z in enumerate((.24, 2.22, 4.22)):
                books(-.35 if (j + (t > 0)) % 2 else .4, 0, z, 1.9, j + 7 * (t > 0), 1.45)
    with at(3.5, 4.2, 0):                                # a lamp on a pile of books, and his bear beside it
        for k, (c, r) in enumerate((("#5cc36b", 12), ("#ef6a5f", -9), ("#4aa8f0", 5))):
            box((0, 0, .14 + k * .25), (1.35, 1.0, .22), c, .05, (0, 0, r))
        cyl((0, 0, .95), .26, .14, "#ffffff", b=.03); cyl((0, 0, 1.25), .06, .6, "#ffffff", b=0)
        cyl((0, 0, 1.85), .58, .74, mat("#ffc56a", .7, 0, 1.0), r2=.34, b=.04, v=48)
    with at(-3.2, 3.6, 0, rz=18):
        F = "#c98a52"
        sph((0, 0, .7), (.72, .62, .72), F); sph((0, -.42, .66), (.42, .3, .46), "#f1cf9f")
        sph((0, -.04, 1.72), .62, F)
        for t in (-1, 1):
            sph((t * .46, 0, 2.2), .24, F); sph((t * .46, -.16, 2.2), .13, "#f1cf9f")
            sph((t * .62, -.5, .22), (.3, .42, .26), F); sph((t * .72, -.3, .95), (.24, .34, .4), F)
            eye((t * .22, -.56, 1.82), .09, (0, 0), white=False)
        sph((0, -.56, 1.56), (.26, .16, .19), "#f1cf9f"); sph((0, -.72, 1.64), (.09, .06, .07), INK)
    lamp((3.5, 2.4, 2.6), 60, "#ffc98a", 1.2)


# ---- Which Path Leads Home?: the little spider on her way, and glad to be there.
@toy(190, 170, 2, 2)
def t_spider(i):
    stage((0, -14, 3.6), (0, 0, .98), 150)
    up = .16 if i else 0
    for t in (-1, 1):
        for k, (y, dx, far) in enumerate(((-.5, .86, .1), (-.12, 1.2, .05), (.28, 1.2, .0), (.62, .9, .0))):
            lift = i and k == 0
            tube([(t * .5, y * .6, .86 + up), (t * (dx * .82), y, 1.3 + up + (.36 if lift else 0)), (t * (dx + .28), y - .1, (1.9 if lift else .06))], .07, "#3b2f63")
            if not lift:
                sph((t * (dx + .28), y - .12, .08), .1, "#ff8a3c")
    sph((0, .22, .98 + up), (.8, .76, .74), "#5b46a8")
    for x, z in ((-.34, 1.52), (.34, 1.52), (0, 1.66)):
        sph((x, .1, z + up), (.13, .13, .09), "#ffc12e")
    sph((0, -.42, .86 + up), (.6, .5, .54), "#7a5fd0")
    for t in (-1, 1):
        eye((t * .22, -.82, .98 + up), .2, (0, 0))
        sph((t * .4, -.84, .72 + up), (.09, .05, .06), "#ff9db0")
    smile((0, -.92, .66 + up), .17, .035, INK, .7)


# ============================ PART 18: Grandma's games ============================
ZH = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"


def zi(t, p, size, c, rot=(0, 0, 0), d=.05, fat=.03):
    """A Chinese character you could pick up."""
    cu = bpy.data.curves.new("z", "FONT")
    cu.body, cu.size, cu.extrude, cu.offset = t, size, d / 2, fat * size
    cu.font = bpy.data.fonts.load(ZH, check_existing=True)
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.materials.append(J._m(c))
    o = bpy.data.objects.new("z", cu)
    bpy.context.collection.objects.link(o)
    o.location = p
    o.rotation_euler = [math.radians(a) for a in rot]
    if J.CUR:
        o.parent = J.CUR
    return o


# ---- 麻将: a real tile for each of the 27 (hl-content.js TILE_SUITS x TILE_NUMBERS: 万, 筒, 条, each one to nine),
# then 27 the red dragon and 28 a tile face down. They lie on the table, as they do in a game.
MJ_RED, MJ_GRN, MJ_BLU = "#d3281f", "#17864a", "#1d4fae"
MJ_DOTS = {1: [(0, 0, "R")], 2: [(0, .66, "G"), (0, -.66, "B")], 3: [(-.52, .78, "B"), (0, 0, "R"), (.52, -.78, "G")],
           4: [(-.45, .68, "B"), (.45, .68, "G"), (-.45, -.68, "G"), (.45, -.68, "B")],
           5: [(-.5, .76, "B"), (.5, .76, "G"), (0, 0, "R"), (-.5, -.76, "G"), (.5, -.76, "B")],
           6: [(x, y, c) for y, c in ((.86, "G"), (-.06, "R"), (-.88, "R")) for x in (-.42, .42)],
           7: [(-.56, .98, "G"), (0, .74, "G"), (.56, .5, "G")] + [(x, y, "R") for y in (-.2, -.86) for x in (-.4, .4)],
           8: [(x, y, "B") for y in (.96, .32, -.32, -.96) for x in (-.4, .4)],
           9: [(x, y, c) for y, c in ((.84, "G"), (0, "R"), (-.84, "B")) for x in (-.58, 0, .58)]}
MJ_CANES = {2: [(0, .56, "B", 0), (0, -.56, "G", 0)], 3: [(0, .56, "B", 0), (-.44, -.56, "G", 0), (.44, -.56, "G", 0)],
            4: [(-.42, .56, "B", 0), (.42, .56, "G", 0), (-.42, -.56, "G", 0), (.42, -.56, "B", 0)],
            5: [(-.55, .56, "G", 0), (.55, .56, "B", 0), (0, 0, "R", 0), (-.55, -.56, "B", 0), (.55, -.56, "G", 0)],
            6: [(x, y, c, 0) for y, c in ((.56, "G"), (-.56, "B")) for x in (-.56, 0, .56)],
            7: [(0, .84, "R", 0)] + [(x, y, "B" if x == 0 else "G", 0) for y in (0, -.84) for x in (-.56, 0, .56)],
            8: [(-.7, .56, "G", 0), (-.25, .56, "G", -28), (.25, .56, "G", 28), (.7, .56, "G", 0), (-.7, -.56, "B", 0), (-.25, -.56, "B", 28), (.25, -.56, "B", -28), (.7, -.56, "B", 0)],
            9: [(x, y, "R" if x == 0 else ("G" if x < 0 else "B"), 0) for y in (.84, 0, -.84) for x in (-.56, 0, .56)]}


@toy(192, 252, 29, 10)
def t_mahjong(i):
    ortho(3.28, 62, (.03, -.02, .36))
    C = {"R": MJ_RED, "G": MJ_GRN, "B": MJ_BLU}
    top = .98
    down = i == 28
    box((0, 0, .2 if not down else .68), (2.1, 2.72, .6), "#1f9a5c", .2)
    box((0, 0, .62 if not down else .32), (2.1, 2.72, .72 if not down else .64), "#fffcf1", .2)
    if down:
        for x, y in ((-.5, .7), (.5, .7), (0, 0), (-.5, -.7), (.5, -.7)):   # the green back, with a little pressed pattern
            for k in range(4):
                a = math.radians(45 + 90 * k)
                sph((x + .13 * math.cos(a), y + .13 * math.sin(a), top), (.12, .12, .03), "#45bd80", seg=20)
        return
    with at(0, -.13, 0, s=(.95, .95, 1)):              # a little low, because the white of its near side reads as part of its face
        mj_face(i, top, C)


def mj_face(i, top, C):
    if i == 27:
        zi("中", (0, -.02, top), 2.0, MJ_RED, fat=.035)
        return
    suit, n = divmod(i, 9)
    n += 1
    if suit == 0:
        zi("一二三四五六七八九"[n - 1], (0, .6, top), 1.12, "#1b2a55", fat=.02)
        zi("萬", (0, -.6, top), 1.3, MJ_RED, fat=.004)
        return
    if suit == 1:
        r = {1: .84, 2: .5, 3: .42, 4: .4, 5: .36, 6: .36, 7: .29, 8: .29, 9: .28}[n]
        for x, y, c in MJ_DOTS[n]:
            cyl((x, y, top), r, .05, C[c], b=.02, v=56)
            cyl((x, y, top + .02), r * .72, .05, "#fffcf1", b=.01, v=56)
            if n == 1:
                for k in range(12):
                    a = math.radians(30 * k)
                    sph((x + r * .54 * math.cos(a), y + r * .54 * math.sin(a), top + .05), (.1, .1, .03), [MJ_GRN, MJ_RED][k % 2], seg=20)
                cyl((x, y, top + .04), .27, .05, MJ_GRN, b=.01, v=40)
                cyl((x, y, top + .06), .14, .05, "#fffcf1", b=.01, v=40)
            else:
                cyl((x, y, top + .04), r * .4, .05, C[c], b=.01, v=40)
        return
    if n == 1:                                       # one bamboo has always been a bird
        with at(0, -.04, top):
            sph((0, -.12, .02), (.42, .6, .07), MJ_GRN, (0, 0, -16))
            for k, c in enumerate((MJ_BLU, MJ_RED, MJ_GRN, MJ_RED, MJ_BLU)):   # its tail
                a = math.radians(-118 + k * 14)
                tube([(.06, -.5, .03), (.06 + .62 * math.cos(a), -.5 + .62 * math.sin(a), .03)], .055, c)
                sph((.06 + .66 * math.cos(a), -.5 + .66 * math.sin(a), .04), (.1, .1, .04), c, seg=20)
            sph((.1, -.1, .06), (.2, .4, .05), MJ_BLU, (0, 0, -22))
            sph((.16, -.02, .09), (.09, .22, .04), "#fffcf1", (0, 0, -22))
            sph((-.2, .6, .04), (.27, .27, .08), MJ_RED)
            poly((0, 0, .05), [(-.44, .7), (-.78, .56), (-.42, .5)], .06, "#e79a12", (0, 0, 0), b=.02)
            for x, y in ((-.3, .95), (-.14, 1.0), (.02, .93)):
                tube([(-.16, .74, .04), (x, y, .04)], .03, MJ_GRN); sph((x, y, .04), (.07, .07, .04), MJ_RED, seg=16)
            sph((-.27, .66, .12), (.07, .07, .03), "#fffcf1", seg=16); sph((-.28, .66, .15), (.035, .035, .02), INK, seg=12)
        return
    h = .98 if n in (2, 3, 4, 5, 6, 8) else .72
    for x, y, c, lean in MJ_CANES[n]:
        if n == 5 and c == "R":
            y = 0
        with at(x, y, top, rz=lean):
            for t in (-1, 1):
                sph((0, t * h * .24, .01), (.15 if n > 3 else .19, h * .27, .05), C[c], seg=28)
            for t in (-1, 0, 1):
                sph((0, t * h * .48, .02), ((.17 if n > 3 else .21), .055, .05), C[c], seg=20)
            tube([(0, -h * .4, .06), (0, h * .4, .06)], .02, "#fffcf1")


# ---- 照样敲: the drum, the gong and the wood fish (content's order), each waiting and then struck.
@toy(300, 290, 6, 6)
def t_hlbeat(i):
    k, hit = divmod(i, 2)
    ray = mat("#ffd23e", .4, 0, 1.1)
    if k == 0:
        stage((0, -14, 4.6), (0, 0, 1.42), 146)
        for x, y in ((-.95, -.5), (.95, -.5), (-.95, .5), (.95, .5)):          # its stand
            box((x, y, .32), (.2, .2, .64), "#7c3d1f", .05)
        tor((0, 0, .5), 1.05, .09, "#7c3d1f")
        lathe([(0, .5), (.98, .5), (1.22, 1.0), (1.22, 1.3), (.98, 1.8), (0, 1.8)], lambda z: "#d5281f")
        for z in (.62, 1.68):
            for n in range(26):
                a = math.radians(360 * n / 26)
                sph((1.06 * math.cos(a), 1.06 * math.sin(a), z), .055, mat("#ffcf4a", .25, .5, 0, .6), seg=14)
        tor((0, -1.2, 1.15), .17, .04, mat("#ffcf4a", .25, .5, 0, .6), (90, 0, 0))
        cyl((0, 0, 1.8), .98, .08, mat("#fff3da", .6), b=.02, v=64)
        cyl((0, 0, 1.845), .3, .01, "#e8c47c", b=0, v=48)
        at_, to = (-.1, -.2, 1.92), (.95, .1, 2.75)
    if k == 1:
        stage((0, -16, 2.9), (0, 0, 1.4), 152)
        GOLD = mat("#f1b52b", .22, .4, 0, .75)
        for x in (-1.3, 1.3):
            box((x, 0, 1.3), (.2, .28, 2.6), "#7c3d1f", .06); box((x, 0, .1), (.42, 1.0, .2), "#5e2c15", .06)
        poly((0, 0, 2.56), [(-1.75, .12), (-1.45, 0), (1.45, 0), (1.75, .12), (1.4, .28), (0, .36), (-1.4, .28)], .34, "#7c3d1f", b=.05)
        for x in (-.5, .5):
            tube([(x, 0, 2.5), (x * .9, 0, 2.12)], .035, "#c8342c")
        with at(0, 0, 1.32, rx=-9 if hit else 0):
            cyl((0, 0, 0), .98, .16, GOLD, (90, 0, 0), b=.05, v=72)
            tor((0, -.08, 0), .92, .05, GOLD, (90, 0, 0)); tor((0, -.09, 0), .62, .025, mat("#c98a12", .3, .3, 0, .6), (90, 0, 0))
            sph((0, -.06, 0), (.34, .16, .34), mat("#ffdc78", .2, .5, 0, .7))
        at_, to = (.02, -.3, 1.3), (1.2, -1.0, .72)
    if k == 2:
        stage((0, -14, 3.9), (0, 0, 1.24), 146)
        cyl((0, 0, .16), 1.25, .3, "#c62f28", b=.13, v=64); tor((0, 0, .3), 1.05, .07, "#ffcf4a")   # it sits on a cushion
        W = "#b4632f"
        sph((0, 0, 1.06), (1.1, .96, .84), W)
        tube([(-.94, -.62, .84), (-.4, -1.0, .7), (.4, -1.0, .7), (.94, -.62, .84)], .085, "#3b1c0d")   # the slot it sings through
        for t in (-1, 1):                                                         # it is a fish: two eyes, scales, a tail
            sph((t * .52, -.8, 1.22), (.17, .1, .17), "#fff3da"); sph((t * .52, -.9, 1.22), (.08, .05, .09), INK, seg=20)
            for j in range(3):
                tube([(t * (.18 + j * .3), -.2 + j * .06, 1.88 - j * .1), (t * (.3 + j * .3), .04 + j * .06, 1.86 - j * .14), (t * (.24 + j * .28), .3, 1.8 - j * .13)], .028, "#e2a063")
        tor((0, .78, 1.68), .26, .11, W, (0, 90, 0))
        at_, to = (.0, -.3, 1.98), (1.1, .1, 2.6)
    if hit:
        tube([at_, to], .06, "#a86431"); sph(at_, .2 if k == 1 else .17, "#fff3da" if k != 2 else "#e2a063")
        for n in range(7):
            t = math.radians(15 + n * 25)
            x, y, z = at_
            r1, r2 = (.62, .98) if k != 1 else (1.18, 1.5)
            tube([(x + r1 * math.cos(t), y - .1, z + .12 + r1 * .8 * math.sin(t)), (x + r2 * math.cos(t), y - .1, z + .12 + r2 * .8 * math.sin(t))], .05, ray)


# ---- 深呼吸: a lotus on the water that opens as she breathes in. 0 shut ... 4 wide open.
@toy(400, 320, 5, 5)
def t_lotus(i):
    ortho(3.5, 34, (-.03, 0, .62))
    k = i / 4
    for x, y, r, a in ((-1.35, .5, .8, 20), (1.3, .75, .72, 200), (.75, -.95, .66, 100)):          # its leaves
        pts = [(r * math.cos(math.radians(a + t)), r * math.sin(math.radians(a + t))) for t in range(14, 347, 9)] + [(.06 * math.cos(math.radians(a)), .06 * math.sin(math.radians(a)))]
        poly((x, y, .05), pts, .07, "#4fae62", (0, 0, 0), b=.03)
        for t in range(40, 340, 40):
            tube([(x, y, .1), (x + .8 * r * math.cos(math.radians(a + t)), y + .8 * r * math.sin(math.radians(a + t)), .1)], .012, "#83d08c")
    with at(-.1, 0, .06):
        for n, r, h, shut, wide, c in ((9, .3, 1.32, 16, 74, "#ff86b6"), (8, .22, 1.4, 11, 48, "#ffa3c8"), (7, .15, 1.36, 6, 25, "#ffc3dc"), (5, .08, 1.12, 3, 9, "#ffdcea")):
            lean = shut + (wide - shut) * k
            for q in range(n):
                a = 360 * (q + (n % 2) * .5) / n
                with at(0, 0, .08, rz=a):
                    with at(r * (.6 + k * .5), 0, 0, ry=lean):
                        sph((0, 0, h * .5), (.09, .36, h * .54), c)
        if i >= 2:
            cyl((0, 0, .5), .24, .34, "#ffd23e", r2=.3, b=.06, v=40)
            for q in range(7):
                a = 2 * math.pi * q / 7
                sph((.17 * math.cos(a), .17 * math.sin(a), .69), .035, "#8fae3a", seg=12)


# ---- 点灯笼 and 快看快记: 0 a lantern waiting to be lit, 1 lit, 2 a balloon, 3 a wind chime; 4 the red envelope over the lanterns.
@toy(200, 230, 5, 5)
def t_lanterns(i):
    if i == 4:
        ortho(3.1, 78, (0, 0, .1))
        box((0, 0, .1), (2.1, 2.72, .2), "#d8281f", .12)
        poly((0, 1.36, .2), [(-1.05, 0), (1.05, 0), (.6, -.72), (0, -.98), (-.6, -.72)], .1, "#ef4438", (0, 0, 0), b=.04)
        cyl((0, .28, .3), .5, .09, mat("#ffcf4a", .3, .4, 0, .5), b=.03, v=56)
        zi("福", (0, .28, .37), .62, "#b81c15", fat=.02)
        for y in (-.62, -.86, -1.1):
            box((0, y, .21), (1.1 - (y + .62) * -.5, .06, .03), "#ffcf4a", .01)
        return
    stage((0, -16, 1.9), (0, 0, 1.6), 158, floor=False)
    if i <= 1:
        red = mat("#ff3b2d", .5, .2, .85) if i else mat("#8e3a35", .7, .1)
        rib = mat("#ffb347", .5, .2, .7) if i else mat("#6f2a27", .7, .1)
        gold = mat("#ffcf4a", .3, .4, .25 if i else 0, .4) if i else mat("#a8894a", .5, .2, 0, .3)
        if i:                                                             # its light, all round it
            sph((0, .9, 1.75), (1.5, .1, 1.36), mat("#ffd76a", 1, 0, .9, 0, .28)); sph((0, 1.0, 1.75), (1.72, .1, 1.58), mat("#ffd76a", 1, 0, .8, 0, .16))
        sph((0, 0, 1.75), (1.14, 1.0, .86), red)
        for k in range(12):
            a = math.radians(30 * k)
            tube([(1.15 * math.cos(a) * math.sin(math.radians(t)), 1.01 * math.sin(a) * math.sin(math.radians(t)), 1.75 + .865 * math.cos(math.radians(t))) for t in range(18, 163, 9)], .018, rib)
        for z in (2.6, .9):
            cyl((0, 0, z), .46, .18, gold, b=.05)
        tube([(0, 0, 2.66), (0, 0, 3.1)], .04, gold)
        for x in (-.16, -.05, .06, .17):
            tube([(x, -.05, .84), (x * 1.3, -.05, .12)], .035, gold if i else rib)
        sph((0, -.05, .72), .13, red)
        return
    if i == 2:
        sph((0, 0, 1.95), (.98, .9, 1.12), "#3f9cf0"); sph((-.36, -.72, 2.42), (.2, .08, .28), mat("#e4f3ff", .3, .5, .4))
        cyl((0, 0, .78), .16, .16, "#2b7fd0", r2=.05, b=.03)
        tube([(0, 0, .72), (.12, 0, .4), (-.1, 0, .06), (.06, 0, -.2)], .025, "#ffffff")
        return
    lathe([(0, 2.7), (.42, 2.62), (.78, 2.2), (.9, 1.62), (.82, 1.62), (.7, 2.12), (.36, 2.5), (0, 2.56)], lambda z: "#8fdcf2")   # a glass bell, a paper tail
    for k in range(6):
        a = math.radians(60 * k + 20)
        sph((.82 * math.cos(a), .82 * math.sin(a), 1.98), (.13, .13, .13), "#ff7fae", seg=20)
    tube([(0, 0, 2.7), (0, 0, 3.1)], .03, "#e8503f"); tube([(0, 0, 2.5), (0, 0, 1.1)], .025, "#e8503f")
    sph((0, 0, 1.52), .12, "#ffcf4a"); box((0, 0, .62), (.62, .05, 1.1), "#fff6e2", .02, (0, 6, 0))
    for z in (.85, .6, .35):
        box((0, -.05, z), (.36, .03, .07), "#e8503f", .01, (0, 6, 0))


# ---- 脸谱找对: six opera faces (hl-content.js MASK_COLORS, in its order), told apart by their marks as well as their color.
@toy(240, 290, 6, 6)
def t_masks(i):
    stage((0, -16, 1.6), (0, 0, 1.6), 158, floor=False)
    c = ["#cf2b22", "#26242c", "#f6f3ec", "#1c74bd", "#f5b125", "#2c8c46"][i]
    dark = i in (0, 1, 3, 5)
    line = "#1d1a22" if i != 1 else "#f6f3ec"
    pale = "#fbf8f0"
    sph((0, .2, 1.6), (1.16, .74, 1.44), c, seg=64)
    f = lambda x, z: -.02 + .2 - .74 * math.sqrt(max(.02, 1 - (x / 1.16) ** 2 - ((z - 1.6) / 1.44) ** 2))   # the front of the face at x, z
    def paint(pts, r, col, taper=None):
        tube([(x, f(x, z) - .01, z) for x, z in pts], r, col, taper=taper)
    for t in (-1, 1):
        for (x, z, w, h) in ((t * .47, 1.78, .34, .2),):                       # the white round each eye, the eye, the great brow
            for dx in (-.16, 0, .16):
                sph((x + dx, f(x + dx, z) + .02, z + abs(dx) * .25 * (1 if dx * t > 0 else -.4)), (.2, .07, h), pale if i != 2 else "#e9e2d3", seg=28)
        sph((t * .46, f(t * .46, 1.78) - .05, 1.77), (.2, .06, .1), "#1d1a22", seg=28); sph((t * .5, f(t * .46, 1.78) - .11, 1.8), .035, pale, seg=12)
        paint([(t * .14, 2.02), (t * .4, 2.2), (t * .72, 2.3), (t * .9, 2.12)], .1, line, [.5, 1.1, 1.2, .3])
        paint([(t * .16, 1.42), (t * .3, 1.16), (t * .24, 1.0)], .05, line, [.4, 1, .5])
        if i in (0, 3, 5):                                                # a swirl on each cheek
            paint([(t * .92, 1.5), (t * .72, 1.24), (t * .5, 1.3), (t * .56, 1.46), (t * .7, 1.42)], .05, pale if i != 0 else "#1d1a22", [.6, 1, 1, .8, .4])
        if i == 2:
            paint([(t * .94, 1.5), (t * .66, 1.4), (t * .4, 1.2)], .03, line, [.5, 1, .5]); paint([(t * .9, 1.3), (t * .66, 1.22), (t * .48, 1.04)], .03, line, [.5, 1, .5])
        if i == 4:
            for q, (x, z) in enumerate(((.86, 1.42), (.68, 1.22), (.86, 1.1))):
                sph((t * x, f(t * x, z), z), (.1, .05, .1), "#cf2b22", seg=20)
    sph((0, f(0, 1.42) - .04, 1.42), (.17, .16, .3), c, seg=32)
    for t in (-1, 1):
        sph((t * .1, f(0, 1.3) - .16, 1.28), (.05, .04, .035), "#1d1a22", seg=14)
    paint([(-.36, .86), (-.16, .76), (0, .82), (.16, .76), (.36, .86)], .075, "#cf2b22" if i != 0 else "#7c120e", [.4, 1.1, 1, 1.1, .4])
    y = lambda z: f(0, z) - .02
    if i == 0:                                                            # a flame
        paint([(0, 2.02), (-.13, 2.3), (0, 2.72)], .07, "#ffcf4a", [.6, 1.2, .3]); paint([(0, 2.02), (.13, 2.3), (0, 2.72)], .07, "#ffcf4a", [.6, 1.2, .3])
    if i == 1:                                                            # the moon the honest judge wears
        paint([(-.24, 2.66), (-.2, 2.4), (.02, 2.3), (.24, 2.4)], .075, pale, [.3, 1.1, 1.2, .3])
    if i == 2:
        for z in (2.3, 2.46, 2.62):
            paint([(-.26, z), (0, z + .05), (.26, z)], .028, line, [.4, 1, .4])
    if i == 3:
        for t in (-1, 1):
            paint([(t * .06, 2.1), (t * .3, 2.42), (t * .12, 2.62), (t * .06, 2.42)], .055, "#cf2b22", [.7, 1.1, 1, .5])
    if i == 4:
        star((0, y(2.42) - .04, 2.42), .27, "#cf2b22", .06)
    if i == 5:
        for x, z in ((0, 2.62), (-.18, 2.4), (.18, 2.4), (0, 2.2)):
            sph((x, f(x, z), z), (.11, .05, .11), "#ffcf4a", seg=20)


# ---- 泡茶: the tea table, one step further each time. 0 nothing done yet, 1 the kettle steams, 2 leaves in the pot, 3 hot water poured, 4 her cup.
@toy(600, 380, 5, 3)
def t_teaset(i):
    ortho(3.92, 30, (0, 0, .98))
    poly((0, 0, .02), rrect(2.95, 1.5, .3), .2, "#9a5a34", (0, 0, 0), b=.08)
    for k in range(6):
        box((0, -1.1 + k * .44, .13), (5.3, .05, .02), "#7a4224", 0)
    steam = mat("#ffffff", .9, 0, .5, 0, .8)
    CLAY = "#a94a2c"
    def puff(x, y, z, n=3, w=.14):
        for t in range(n):
            tube([(x + t * .24 - .24 * (n - 1) / 2, y, z), (x + t * .24 - .24 * (n - 1) / 2 + w, y, z + .3), (x + t * .24 - .24 * (n - 1) / 2 - w * .6, y, z + .62)], .07, steam, taper=[.5, 1, .2])
    with at(-1.85, .3, .12):                                               # a little stove and its kettle
        cyl((0, 0, .2), .62, .4, "#4d4f5c", b=.08, v=56); cyl((0, 0, .4), .46, .08, mat("#ff7a2e", .5, 0, 1.4) if i >= 1 else "#33343d", b=.02, v=48)
        if i != 3:
            lathe([(0, .46), (.52, .46), (.66, .78), (.5, 1.16), (.3, 1.26), (0, 1.28)], lambda z: mat("#c9d2de", .25, .5, 0, .6))
            sph((0, 0, 1.34), .1, INK); tube([(.5, 0, .78), (.86, 0, 1.0), (.98, 0, 1.2)], .1, mat("#c9d2de", .25, .5, 0, .6), taper=[1.2, .9, .7])
            tube([(-.42, 0, 1.1), (-.3, 0, 1.72), (.3, 0, 1.72), (.42, 0, 1.1)], .055, INK)
            if i >= 1:
                puff(1.0, 0, 1.34, 2)
    with at(.25, .1, .12):                                                 # the clay pot
        lathe([(0, 0), (.44, 0), (.74, .34), (.72, .64), (.46, .92), (.42, .92), (.4, .8), (0, .8)], lambda z: CLAY)
        tor((-.78, 0, .5), .27, .085, CLAY, (90, 0, 0)); tube([(.62, 0, .42), (.94, 0, .6), (1.06, 0, .86)], .11, CLAY, taper=[1.3, .9, .7])
        if i in (0, 1):
            cyl((0, 0, .94), .42, .1, CLAY, b=.05, v=48); sph((0, 0, 1.06), .11, CLAY)
        else:
            cyl((0, 0, .86), .38, .04, "#5f8f3a" if i < 4 else "#5f8f3a", b=.01, v=48)
            with at(.0, -1.12, 0):                                         # its lid, lying by
                cyl((0, 0, .06), .42, .1, CLAY, b=.05, v=48); sph((0, 0, .18), .11, CLAY)
            for k in range(9):
                a = k * 2.4
                sph((.05 * k ** .5 * 2.2 * math.cos(a), .05 * k ** .5 * 2.2 * math.sin(a), .9), (.09, .035, .03), "#3f7a2c", (0, 0, 40 * k), seg=16)
    if i == 2:                                                             # leaves falling in from a scoop
        with at(.6, .1, 2.1, rz=0, ry=-32):
            tube([(1.0, 0, .1), (.2, 0, 0)], .07, "#c98a4b"); sph((0, 0, 0), (.36, .24, .1), "#c98a4b"); sph((0, 0, .07), (.28, .17, .08), "#4f8a34")
        for x, z in ((.18, 1.78), (.34, 1.52), (.14, 1.34)):
            sph((x, .1, z), (.09, .035, .04), "#4f8a34", (0, 30, 20), seg=16)
    if i == 3:                                                             # the kettle, tipped over it
        with at(-1.12, .1, 1.95, ry=34):
            K = mat("#c9d2de", .25, .5, 0, .6)
            lathe([(0, 0), (.52, 0), (.66, .32), (.5, .7), (.3, .8), (0, .82)], lambda z: K)
            sph((0, 0, .88), .1, INK); tube([(.5, 0, .32), (.86, 0, .5), (.98, 0, .66)], .1, K, taper=[1.2, .9, .7]); tube([(-.42, 0, .64), (-.3, 0, 1.26), (.3, 0, 1.26), (.42, 0, .64)], .055, INK)
        tube([(.08, .1, 1.94), (.24, .1, 1.6), (.26, .1, 1.05)], .07, mat("#9fdcff", .1, 1, .15), taper=[.8, 1, 1])
        puff(.5, .1, 1.35, 2)
    for x, y in ((1.75, -.5), (2.25, .35)):                                # two cups
        with at(x, y, .12):
            cyl((0, 0, .04), .46, .06, "#ffffff", b=.03, v=48)
            lathe([(0, .08), (.2, .08), (.32, .3), (.36, .5), (.31, .5), (.27, .34), (0, .3)], lambda z: "#ffffff" if z < .4 else "#5aa9e6")
            if i == 4:
                cyl((0, 0, .42), .31, .03, "#c98a2e", b=0, v=40)
    if i == 4:
        puff(1.75, -.5, .76, 2, .1); puff(2.25, .35, .76, 2, .1)


# ---- 古筝五音: the five strings' own boards, the bridge a step further along each (the page draws the string, so it can shake).
@toy(740, 170, 5, 1)
def t_guzheng(i):
    ortho(1.92, 68, (0, 0, .1))
    poly((0, 0, 0), rrect(4.05, .8, .3), .3, "#6b3118", (0, 0, 0), b=.08)
    poly((0, 0, .1), rrect(3.42, .66, .1), .16, "#c98a50", (0, 0, 0), b=.03)
    q = random.Random(20 + i)
    for k in range(9):                                                    # the grain of the wood
        x, y, w = q.uniform(-2.8, 2.2), q.uniform(-.55, .55), q.uniform(.5, 1.4)
        tube([(x, y, .183), (x + w * .5, y + q.uniform(-.05, .05), .183), (x + w, y, .183)], .012, "#b17440", taper=[.2, 1, .2])
    for t in (-1, 1):                                                     # shell inlaid at both ends, and a peg
        box((t * 3.4, 0, .17), (.1, 1.3, .1), "#3f1c0d", .03)
        for y in (-.42, .42):
            star((t * 3.72, y, .16), .15, "#ffe9b8", .03, (0, 0, 0), k=.5)
    x = -.75 + i * .52
    poly((x, 0, .18), [(-.2, -.3), (.2, -.3), (.11, 0), (.2, .3), (-.2, .3), (-.11, 0)], .06, "#fff6e4", (0, 0, 0), b=.02)
    box((x, 0, .3), (.12, .3, .2), "#fff6e4", .04)


# ---- 池塘数数: her pond, and who lives in it (hl-content.js KOI_POOL): 0 goldfish, 1 duck, 2 turtle, 3 lotus.
@toy(740, 470, 1, 1)
def t_koipond(i):
    ortho(4.75, 74, (0, 0, 0))
    q = random.Random(8)
    poly((0, 0, -.12), rrect(3.42, 2.1, .7), .3, "#9fd07c", (0, 0, 0), b=.12)
    edge = rrect(3.24, 1.92, .6, 10) + [(3.24, 1.32)]
    legs_ = [math.dist(edge[k], edge[k + 1]) for k in range(len(edge) - 1)]
    for k in range(44):                                                   # grey stones all the way round
        d, j = sum(legs_) * k / 44, 0
        while d > legs_[j]:
            d, j = d - legs_[j], j + 1
        x, y = (edge[j][m] + (edge[j + 1][m] - edge[j][m]) * d / legs_[j] for m in (0, 1))
        a = math.atan2(y, x)
        sph((x, y, .08), (q.uniform(.2, .27), q.uniform(.17, .23), .16), q.choice(["#b9bfc9", "#a4abb8", "#cbd0d8"]), (0, 0, math.degrees(a)), seg=24)
    poly((0, 0, .06), rrect(3.08, 1.76, .5), .06, mat("#4db4e6", .1, 1), (0, 0, 0), b=.02)
    for x, y, r in ((-2.1, .9, .5), (.4, -1.0, .7), (2.0, .3, .55), (-.9, -.2, .42)):
        t = tor((x, y, .1), r, .014, "#a9e2fb"); t.scale[1] = .6
    for x, y, r, a in ((-2.86, -1.5, .4, 40), (2.8, 1.46, .42, 220), (2.92, -1.42, .3, 130)):
        poly((x, y, .12), [(r * math.cos(math.radians(a + t)), r * math.sin(math.radians(a + t))) for t in range(16, 345, 12)] + [(0, 0)], .05, "#4fae62", (0, 0, 0), b=.02)


@toy(170, 150, 4, 4)
def t_pondlife(i):
    if i == 0:
        ortho(2.5, 62, (0, 0, .2), floor=False)
        with at(-.06, 0, .2, rz=-14):
            sph((-.2, 0, 0), (.78, .42, .32), "#ff7a1f"); sph((-.16, .06, .22), (.3, .22, .14), "#ffffff"); sph((.3, -.04, .14), (.18, .15, .12), "#ffffff")
            for t in (-1, 1):
                sph((.78, t * .24, .0), (.46, .16, .07), "#ff9b4a", (0, 0, t * 26)); sph((-.24, t * .46, 0), (.16, .26, .05), "#ff9b4a", (0, 0, t * 30))
                sph((-.68, t * .26, .16), (.12, .1, .1), "#ffffff", seg=20); sph((-.72, t * .27, .23), (.07, .06, .06), INK, seg=20)
        return
    if i == 1:
        stage((0, -14, 3.0), (0, 0, .78), 158, floor=False)
        duckling(0, False)
        return
    if i == 2:
        ortho(2.5, 52, (0, 0, .3), floor=False)
        G = "#7ac06a"
        with at(.02, 0, .1, rz=-16):
            for x, y in ((-.56, -.6), (.52, -.62), (-.56, .6), (.52, .62)):
                sph((x, y, 0), (.27, .2, .12), G)
            sph((-1.0, 0, .2), (.3, .27, .25), G); sph((.9, 0, 0), (.18, .1, .07), G)
            for t in (-1, 1):
                sph((-1.14, t * .17, .32), (.075, .07, .09), INK, seg=20)
            sph((0, 0, .2), (.8, .7, .5), "#2f8f5a")
            for x, y in ((0, 0), (-.4, 0), (.4, 0), (-.2, .36), (.2, .36), (-.2, -.36), (.2, -.36)):
                sph((x, y, .2 + .5 * math.sqrt(max(0, 1 - (x / .8) ** 2 - (y / .7) ** 2))), (.15, .14, .05), "#63c07e", seg=24)
        return
    ortho(2.5, 50, (0, 0, .34), floor=False)
    for n, r, h, lean, c in ((8, .22, .92, 68, "#ff86b6"), (7, .15, .96, 42, "#ffa9cb"), (5, .08, .9, 16, "#ffd3e4")):
        for q in range(n):
            with at(0, 0, .05, rz=360 * (q + (n % 2) * .5) / n):
                with at(r, 0, 0, ry=lean):
                    sph((0, 0, h * .5), (.08, .28, h * .53), c)
    cyl((0, 0, .42), .2, .2, "#ffd23e", r2=.24, b=.05, v=32)


# ---- Grandma's table: every dish her two food games name (hl-content.js DISHES, then REGIONAL's), in that order. 记菜单 and 名菜之乡.
def plate(rim="#4f8fe0", r=1.5, wide=1.0, c="#ffffff"):
    o = lathe([(0, 0), (r * .62, 0), (r * .94, .17), (r, .24), (r * .93, .23), (r * .62, .08), (0, .08)], lambda z: c)
    t = tor((0, 0, .235), r * .965, .035, rim)
    u = tor((0, 0, .1), r * .66, .016, rim)
    for x in (o, t, u):
        x.scale = (wide, 1, 1)


def dbowl(c="#4f8fe0", inside="#fffaf0", r=1.3, h=.95):
    lathe([(0, .02), (r * .42, .02), (r * .45, .12), (r * .82, h * .4), (r, h), (r * .945, h * 1.02)], lambda z: c)
    lathe([(r * .945, h * 1.02), (r * .78, h * .5), (0, h * .4)], lambda z: inside)
    tor((0, 0, h * 1.01), r * .972, .04, "#ffffff")


def soup(z, r, c):
    cyl((0, 0, z), r, .05, mat(c, .08, 1), b=.02, v=56)


def onions(q, n, r, z, c=("#5fb83c", "#8fd45c")):
    for _ in range(n):
        a, d = q.uniform(0, 6.28), r * math.sqrt(q.uniform(0, 1))
        tor((d * math.cos(a), d * math.sin(a), z(d) if callable(z) else z), .055, .028, q.choice(c), (q.uniform(-30, 30), q.uniform(-30, 30), 0))


def jiaozi(x, y, z=0, rz=0, s=1, c="#f3dcba"):
    """A half moon with a pinched edge, pleated along the top. One skin, so it is smooth."""
    N, M, vs = 72, 28, []
    for i in range(N + 1):
        t = -1 + 2 * i / N
        f = math.sqrt(max(0, 1 - t * t)) ** .8
        for j in range(M):
            u = 2 * math.pi * j / M
            up = max(0, math.cos(u))
            pl = .5 + .5 * math.cos(t * 7 * math.pi)                       # seven folds
            vs.append((.62 * t, (.3 * f * math.sin(u)) * (1 - .72 * up) + .1 * t * t - .05 * pl * up * f * (math.sin(u) < 0),
                       .25 + .23 * f * math.cos(u) * (1 + (.62 + .16 * pl) * up) + .05 * t * t))
    fs = [(i * M + j, i * M + (j + 1) % M, (i + 1) * M + (j + 1) % M, (i + 1) * M + j) for i in range(N) for j in range(M)]
    with at(x, y, z, rz=rz, s=s):
        o = mesh(vs, fs, mat(c, .3, .5), True)
        if J.CUR and not o.parent:
            o.parent = J.CUR


def bao(x, y, z, r, tip="#ffffff"):
    sph((x, y, z + r * .62), (r, r, r * .74), "#fffaf0")
    for k in range(9):
        a = k * 2 * math.pi / 9
        tube([(x + r * f * math.cos(a + w), y + r * f * math.sin(a + w), z + r * h) for f, w, h in ((.72, 0, 1.13), (.42, .3, 1.32), (.08, .75, 1.44))], r * .075, "#efe0c6", taper=[.3, 1, .8])
    sph((x, y, z + r * 1.42), r * .13, tip, seg=20)


def basket_(r=1.42, h=.5):                                                 # a bamboo steamer
    cyl((0, 0, h / 2), r, h, "#e3b670", b=.04, v=64)
    for z in (.1, h - .06):
        tor((0, 0, z), r, .055, "#bd8743")
    cyl((0, 0, h), r * .92, .04, "#f6dfae", b=.01, v=64)
    for k in range(-5, 6):
        w = math.sqrt(max(0, (r * .9) ** 2 - (k * .22) ** 2))
        box((k * .22, 0, h + .025), (.03, w * 2, .015), "#dcb873", 0)


def steam_(pts):
    for x, y, z in pts:
        tube([(x, y, z), (x + .14, y, z + .24), (x - .1, y, z + .48), (x + .05, y, z + .72)], .07, mat("#ffffff", .9, 0, .5, 0, .75), taper=[.4, 1, .9, .2])


def noodles(q, n, r, z, c, w=.055):
    for _ in range(n):
        a, d = q.uniform(0, 6.28), q.uniform(.1, r * .62)
        x, y, pts = d * math.cos(a), d * math.sin(a), []
        t = q.uniform(0, 6.28)
        for k in range(7):
            f = math.hypot(x, y) / r
            pts.append((x, y, z + (1 - f * f) * .24 + q.uniform(-.03, .07)))
            t += q.uniform(.3, .95)
            x, y = x + .27 * math.cos(t), y + .27 * math.sin(t)
            d = math.hypot(x, y)
            if d > r:
                x, y = x * r / d, y * r / d
        tube(pts, w, c)


# ---- 先后顺序: the twelve steps, in the order hl-content.js has them (a test reads both)
STEPS = "播种 浇水 发芽 开花 和面 擀皮 包馅 下锅 早上 中午 下午 晚上".split()


@toy(260, 200, 12, 6)
def t_hlsteps(i):
    q = random.Random(60 + i)
    if i < 4:                                       # one flower pot: seeds, water, a sprout, a flower
        stage((0, -13, 5.2), (.08, 0, 1.2), 142, floor=False)
        with at(-.28 if i == 1 else 0, 0, 0):
            lathe([(0, 0), (.62, 0), (.86, 1.0), (.98, 1.0), (.98, 1.24), (.84, 1.24), (.8, 1.1)], lambda z: "#d9713f")
            cyl((0, 0, 1.08), .82, .12, "#6d4329" if i != 1 else "#4a2c1c", b=.03, v=48)
            for _ in range(34):
                t, r = q.uniform(0, 6.28), .74 * math.sqrt(q.uniform(0, 1))
                sph((r * math.cos(t), r * math.sin(t), 1.15), q.uniform(.05, .1), q.choice(["#5a3620", "#7d5033", "#8f6140"]), seg=12)
            for t in (-1, 1):                       # it smiles
                sph((t * .22, -.78 + .02, .72), (.06, .05, .08), INK)
            smile((0, -.77, .56), .13, .025, drop=.6)
            if i == 2:
                tube([(0, -.1, 1.1), (.03, -.1, 1.4), (0, -.1, 1.72)], .06, "#6cc65a")
                for t in (-1, 1):
                    sph((t * .3, -.1, 1.84), (.32, .16, .1), "#57b84e", (0, -t * 26, 0))
            if i == 3:
                tube([(0, -.1, 1.1), (.04, -.1, 1.5), (0, -.1, 2.0)], .06, "#4fa84c")
                for t in (-1, 1):
                    sph((t * .3, -.1, 1.45), (.3, .15, .08), "#57b84e", (0, -t * 24, 0))
                for k in range(8):
                    t = k * math.pi / 4
                    sph((.36 * math.cos(t), -.18, 2.2 + .36 * math.sin(t)), (.27, .1, .17), ["#ff6f9f", "#ff8fb6"][k % 2], (0, -math.degrees(t), 0))
                sph((0, -.26, 2.2), (.23, .14, .23), "#ffd23f")
        if i == 0:                                  # three seeds falling in, and the packet they came from
            for x, z in ((-.3, 1.62), (.08, 1.95), (.4, 1.66)):
                sph((x, -.2, z), (.1, .08, .15), "#f0c05a", (0, 24, 0))
            with at(1.16, -.1, 2.05, ry=-58):
                box((0, 0, 0), (.78, .2, 1.05), "#fff3dc", .05); box((0, 0, .44), (.82, .23, .2), "#57b84e", .04)
                for k in range(6):
                    t = k * math.pi / 3
                    sph((.18 * math.cos(t), -.12, .18 * math.sin(t) - .08), (.12, .04, .08), "#ff6f9f", (0, -math.degrees(t), 0))
                sph((0, -.14, -.08), (.09, .05, .09), "#ffd23f")
        if i == 1:                                  # the can, pouring
            with at(1.42, 0, 1.62, ry=26):
                B = "#3b93f0"
                lathe([(0, 0), (.44, 0), (.47, .06), (.43, .72), (.35, .82), (.33, .76), (0, .74)], lambda z: B)
                tube([(-.36, 0, .3), (-.66, 0, .56), (-.86, 0, .84)], .08, B); cyl((-.92, 0, .92), .09, .2, "#7cc0ff", (0, -38, 0), r2=.2)
                tube([(.38, 0, .24), (.74, 0, .38), (.72, 0, .74), (.34, 0, .78)], .055, "#7cc0ff")
            for k in range(9):
                sph((.44 - .1 * (k % 3) - .06 * (k // 3), -.12, 2.2 - .3 * (k // 3) - .1 * (k % 3)), (.05, .05, .1), mat("#6fd0ff", .05, 1), seg=14)
    elif i < 8:                                     # 包饺子
        stage((0, -11.5, 8.2), (0, 0, .5), 158, floor=False)
        if i == 4:                                  # 和面: a big bowl of dough, flour everywhere
            dbowl("#4f8fe0", "#fffaf0", 1.36, .92)
            sph((0, 0, .86), (1.06, 1.06, .56), "#f3e2bf")
            for x, y, r in ((-.42, .2, .4), (.4, .28, .42), (.02, -.34, .44)):
                sph((x, y, 1.2), (r, r * .8, .24), "#f7e9cb")
            for t in (-1, 1):                       # two hands' worth of dents
                tube([(t * .16, -.5, 1.36), (t * .3, -.1, 1.46), (t * .24, .3, 1.42)], .03, "#dcc596")
            for _ in range(26):
                t, r = q.uniform(0, 6.28), q.uniform(1.42, 1.8)
                sph((r * math.cos(t), r * math.sin(t) * .7, .04), (q.uniform(.04, .1), q.uniform(.04, .09), .03), "#ffffff", seg=10)
        if i == 5:                                  # 擀皮: round skins, and the pin
            box((0, 0, .06), (3.5, 2.5, .16), "#d9a35f", .12)
            for k in range(4):
                box((0, -.9 + k * .6, .146), (3.3, .03, .01), "#c48c48", .003)
            for x, y, r in ((-.95, .45, .56), (.95, .62, .5)):
                cyl((x, y, .19), r, .07, "#f7e9cb", b=.03, v=56)
            cyl((-.1, -.35, .19), .8, .07, "#faeed4", b=.03, v=64)
            with at(.05, -.28, .46, rz=14):
                cyl((0, 0, 0), .2, 2.1, mat("#c98a4a", .3, .5), (0, 90, 0), b=.05)
                for t in (-1, 1):
                    cyl((t * 1.3, 0, 0), .09, .5, "#e8433c", (0, 90, 0), b=.04)
        if i == 6:                                  # 包馅: a skin with its filling, one folded beside it
            plate("#f2b84b", 1.5, 1.12)
            cyl((-.42, .02, .2), .92, .08, "#faeed4", b=.03, v=64)
            sph((-.42, .02, .34), (.5, .46, .26), "#d98a63")
            for _ in range(22):
                t, r = q.uniform(0, 6.28), .42 * math.sqrt(q.uniform(0, 1))
                sph((-.42 + r * math.cos(t), .02 + r * math.sin(t), .56 - .3 * r), (.07, .06, .04), q.choice(["#5fb83c", "#8fd45c", "#ff8a3d", "#b96242"]), seg=10)
            jiaozi(.92, -.34, .14, 24, .98)
            jiaozi(.86, .52, .14, -10, .9)
        if i == 7:                                  # 下锅: into the pot, steam rising
            with at(0, 0, -.18):
                lathe([(0, 0), (1.06, 0), (1.26, .16), (1.32, .92), (1.4, .96), (1.34, 1.0), (1.22, .9), (1.2, .6)], lambda z: mat("#c33a34", .3, .6))
                cyl((0, 0, .74), 1.22, .05, mat("#cfe6ee", .05, 1), b=.01, v=56)
                for t in (-1, 1):
                    tube([(t * 1.34, -.26, .72), (t * 1.66, -.14, .76), (t * 1.66, .14, .76), (t * 1.34, .26, .72)], .08, "#3a3f4e")
                for x, y, a in ((-.5, .28, 14), (.46, .34, -16), (-.02, -.4, 4)):
                    jiaozi(x, y, .74, a, .74)
                for _ in range(14):
                    t, r = q.uniform(0, 6.28), q.uniform(.7, 1.1)
                    sph((r * math.cos(t), r * math.sin(t), .78), q.uniform(.04, .08), mat("#ffffff", .1, 1, 0, 0, .8), seg=12)
            steam_(((-.6, .5, 1.05), (0, .66, 1.2), (.62, .5, 1.05)))
    else:                                           # 一天: the same hill and house, and where the sun is
        stage((0, -13, 3.2), (0, 0, 1.18), 142, floor=False)
        top, low, hill_, sunny = [("#8fd3ff", "#ffd9a0", "#7cc86a", "#ffb02e"), ("#4fb4ff", "#c9ecff", "#6cc65a", "#ffd23f"), ("#ffb978", "#ffe0b0", "#93b35a", "#ff8a3d"), ("#1b2358", "#3f3f8f", "#35607a", "")][i - 8]
        with at(0, .5, 1.24):                       # the sky, round-cornered, light below and deep above
            for k in range(28):
                f = k / 27
                mix = "#" + "".join("%02x" % round(int(low[1 + 2 * j:3 + 2 * j], 16) * (1 - f) + int(top[1 + 2 * j:3 + 2 * j], 16) * f) for j in range(3))
                box((0, 0, -1.02 + k * .078), (3.1 - {0: .3, 1: .14, 26: .14, 27: .3}.get(k, 0), .2, .08), mat(mix, .8, 0, .5), .001)
        with at(0, .28, 0):
            sph((-.68, 0, .3), (.92, .14, .44), hill_); sph((.68, -.04, .24), (.92, .14, .42), hill_)
            box((0, -.02, .22), (3.1, .3, .3), hill_, .1)
        with at(.78, .02, .56, s=.66):              # a little house
            box((0, 0, .3), (.8, .3, .62), "#fff3e0" if i < 11 else "#8a86c8", .04)
            poly((0, -.0, .6), [(-.54, 0), (.54, 0), (0, .46)], .36, "#e2524a" if i < 11 else "#4c3f86", b=.04)
            box((-.16, -.17, .36), (.2, .05, .22), "#7cc0ff" if i < 11 else mat("#ffd97a", .5, 0, 2.2), .02); box((.18, -.17, .2), (.2, .05, .38), "#9a5a36" if i < 11 else "#5a3d6e", .02)
        if i < 11:
            x, z = [(-.92, .84), (0, 2.02), (1.08, 1.36)][i - 8]
            with at(x, .3 if i == 8 else .22, z, s=.86 if i != 9 else 1):
                for k in range(12):
                    t = k * math.pi / 6
                    cyl((.44 * math.cos(t), .04, .44 * math.sin(t)), .06, .17, mat(sunny, .5, 0, .5), (0, 90 - math.degrees(t), 0), r2=.02, b=0)
                sph((0, 0, 0), (.3, .16, .3), mat(sunny, .5, .2, .55))
            if i != 10:
                for k, r in enumerate((.17, .22, .16)):
                    sph((.62 + k * .2, .2, 1.95 if i == 8 else 1.42), (r, .1, r * .8), "#ffffff")
        else:
            sph((-.72, .24, 1.86), (.36, .14, .36), mat("#ffe9a8", .6, 0, .8)); sph((-.56, .14, 1.94), (.31, .14, .31), mat(top, .8, 0, .55))
            for x, z, r in ((.1, 2.06, .06), (.62, 1.86, .05), (1.1, 2.08, .06), (.32, 1.62, .045), (-1.2, 1.4, .05), (1.26, 1.52, .045), (-.2, 1.5, .04)):
                sph((x, .2, z), (r, .04, r), mat("#ffffff", .5, 0, 2.4), seg=12)



@toy(260, 210, 16, 8)
def t_dishes(i):
    stage((0, -11.5, 8.2), (0, -.02, .42), 162, floor=False)
    q = random.Random(30 + i)
    if i == 0:                                                             # 红烧肉
        plate("#d8403a")
        for k, (x, y, z) in enumerate([(-.62, .3, .1), (.02, .44, .1), (.64, .28, .1), (-.7, -.34, .1), (-.06, -.24, .1), (.6, -.38, .1), (-.34, .06, .58), (.3, .1, .58), (0, -.22, 1.02)]):
            with at(x, y, z, rz=q.uniform(-24, 24)):
                gl = lambda c: mat(c, .12, 1)
                box((0, 0, .11), (.52, .48, .24), gl("#8f3517"), .07); box((0, 0, .27), (.51, .47, .15), gl("#f0bd8c"), .05); box((0, 0, .4), (.53, .49, .16), gl("#7a2410"), .06)
        onions(q, 12, .8, .76)
    if i == 1:                                                             # 清蒸鱼
        plate("#4f8fe0", 1.42, 1.24)
        F = mat("#b9cad6", .2, .8)
        with at(-.08, 0, .1, rz=10):
            sph((-.1, 0, .2), (1.06, .46, .28), F); sph((-.98, 0, .22), (.42, .37, .26), F)
            for t in (-1, 1):
                sph((1.16, t * .22, .16), (.42, .15, .06), F, (0, 0, t * 34))
            sph((-1.06, -.2, .42), (.09, .09, .06), "#ffffff", seg=20); sph((-1.06, -.21, .46), (.05, .05, .04), INK, seg=16)
            tube([(-.66, -.34, .32), (-.6, -.12, .48), (-.64, .14, .48)], .02, "#8ba0b0")
            for k in range(3):
                tube([(-.3 + k * .34, -.3, .4), (-.2 + k * .34, 0, .5), (-.3 + k * .34, .28, .4)], .02, "#93a8b8")
        for k in range(26):
            x, y, a = q.uniform(-.72, .72), q.uniform(-.2, .24), q.uniform(-60, 60)
            box((x, y, .6 + q.uniform(-.02, .1)), (.46, .035, .035), q.choice(["#6cc244", "#9ada62", "#6cc244", "#e8433a", "#ffe08a"]), .012, (q.uniform(-10, 10), q.uniform(-14, 14), a))
    if i == 2:                                                             # 麻婆豆腐
        dbowl("#2f3a56", "#fffaf0", 1.36, .8)
        soup(.62, 1.18, "#c9311a")
        for k in range(17):
            a, d = k * 2.4, .23 * math.sqrt(k) * 1.02
            with at(d * math.cos(a), d * math.sin(a), .66 + .14 * (1 - d), rz=q.uniform(0, 90)):
                box((0, 0, .1), (.33, .33, .3), "#fff6e6", .06)
        for _ in range(26):
            a, d = q.uniform(0, 6.28), 1.05 * math.sqrt(q.uniform(0, 1))
            sph((d * math.cos(a), d * math.sin(a), .72 + .22 * (1 - d) + q.uniform(0, .16)), q.uniform(.05, .085), "#7a2a12", seg=12)
        onions(q, 22, 1.0, lambda d: .95 + .2 * (1 - d))
    if i == 3:                                                             # 饺子
        plate("#9cc6f2", c="#3f78c8")
        for x, y, z, a in ((-.56, .4, .08, 14), (.58, .42, .08, -14), (-.72, -.42, .08, -10), (.72, -.4, .08, 12), (0, .0, .34, 4)):
            jiaozi(x, y, z, a, 1.24)
    if i == 4:                                                             # 青菜
        plate("#58b368")
        for k in range(7):
            with at((k - 3) * .33, -.06 + .05 * (k % 2), .12 + .13 * (1 - abs(k - 3) / 3), rz=(k - 3) * -6):
                tube([(0, -.86, .08), (0, -.4, .2), (0, .05, .2)], .17, "#eef7d8", taper=[1.25, 1, .6])
                for t in (-1, 1):
                    sph((t * .13, .42, .2 + .04 * t), (.24, .52, .1), mat(["#3fa045", "#55b84f"][(k + t) % 2], .25, .6), (0, t * 20, t * -8))
                tube([(0, 0, .27), (0, .5, .32), (0, .86, .24)], .03, "#d6efb0")
        for k in range(9):
            sph((q.uniform(-.9, .9), q.uniform(-.6, .5), .5), (.06, .05, .04), "#fff2cf", seg=12)
    if i == 5:                                                             # 米饭
        dbowl("#e2463a", "#fffaf0", 1.24, .98)
        sph((0, 0, .92), (1.12, 1.12, .62), "#f6efde")
        for _ in range(110):
            a, r = q.uniform(0, 6.28), 1.06 * math.sqrt(q.uniform(0, 1))
            sph((r * math.cos(a), r * math.sin(a), .94 + .6 * math.sqrt(max(0, 1 - (r / 1.12) ** 2))), (.1, .05, .05), q.choice(["#ffffff", "#ffffff", "#efe6d2"]), (0, q.uniform(-30, 30), q.uniform(0, 180)), seg=12)
    if i == 6:                                                             # 汤圆
        dbowl("#f3a3b8", "#fffaf0", 1.34, .86)
        soup(.62, 1.17, "#f2b24e")
        for x, y, c in ((-.46, .36, "#ffffff"), (.24, .5, "#ffffff"), (.72, .06, "#ffc4d6"), (-.74, -.2, "#ffffff"), (0, -.12, "#ffffff"), (-.22, -.68, "#ffc4d6"), (.44, -.52, "#ffffff")):
            sph((x, y, .72), (.33, .33, .3), mat(c, .15, .8))
        for k in range(8):
            a = k * .785 + .3
            sph((1.02 * math.cos(a), 1.02 * math.sin(a), .66), (.05, .05, .03), "#ff9a3c", seg=12)
    if i == 7:                                                             # 包子
        plate("#bfe8d6", c="#3f9a84")
        bao(-.58, .24, .08, .62); bao(.6, .28, .08, .62); bao(.02, -.5, .08, .66)
    if i == 8:                                                             # 炒面
        plate("#d8403a")
        noodles(q, 40, 1.06, .2, "#e79a32", .065); noodles(q, 22, .74, .44, "#f2b04a", .065)
        for _ in range(12):
            a, r = q.uniform(0, 6.28), .92 * math.sqrt(q.uniform(0, 1))
            with at(r * math.cos(a), r * math.sin(a), .5 + .24 * (1 - r), rz=q.uniform(0, 180)):
                box((0, 0, .08), (.4, .09, .06), q.choice(["#6cc244", "#e8433a", "#ff9a3c", "#6cc244"]), .02, (0, q.uniform(-20, 20), 0))
        for x, y, a in ((-.44, .2, 20), (.42, .3, 200), (.1, -.44, 100)):                             # three prawns
            with at(x, y, .74, rz=a):
                tube([(.26 * math.cos(math.radians(t)), .26 * math.sin(math.radians(t)), .06) for t in range(-20, 221, 40)], .11, "#ff9471", taper=[1.1, 1.1, 1, .9, .8, .6, .4])
                sph((.26 * math.cos(math.radians(228)), .26 * math.sin(math.radians(228)), .06), (.13, .07, .04), "#f0563a", (0, 0, 40), seg=16)
    if i == 9:                                                             # 馄饨
        dbowl("#4f8fe0", "#fffaf0", 1.36, .84)
        soup(.6, 1.18, "#eab04a")
        for k, (x, y) in enumerate(((-.5, .42), (.36, .5), (.8, -.04), (-.8, -.16), (.02, -.02), (-.34, -.66), (.42, -.58))):
            with at(x, y, .62, rz=k * 52, s=1.05):
                sph((0, 0, .1), (.24, .22, .18), mat("#ffdcc0", .2, .7)); sph((0, 0, .11), (.27, .25, .19), mat("#fff6e4", .15, .7, 0, 0, .55))
                for t in (-1, 1):
                    sph((.32, t * .13, .1), (.26, .15, .035), "#fff3dc", (0, -16, t * 26))
        onions(q, 18, 1.0, .72)
        for k in range(5):
            box((q.uniform(-.8, .8), q.uniform(-.8, .8), .68), (.3, .12, .02), "#2f5a3a", .01, (0, 0, q.uniform(0, 180)))
    if i == 10:                                                            # 烤鸭
        plate("#e0a53a", 1.42, 1.22)
        for k in range(12):
            a = k * .524
            sph((1.2 * math.cos(a), .86 * math.sin(a), .17), (.3, .24, .07), ["#6cc244", "#8fd45c"][k % 2], (0, 0, math.degrees(a)), seg=24)
        D, L_ = mat("#b4491a", .12, 1), mat("#8f3010", .15, 1)
        with at(-.08, .04, .2, rz=-8):
            sph((0, 0, .46), (1.0, .66, .52), D); sph((.42, 0, .62), (.6, .58, .42), D)
            for t in (-1, 1):
                sph((.05, t * .58, .5), (.48, .16, .26), L_, (0, -14, t * 8))
                tube([(-.62, t * .36, .4), (-.98, t * .42, .58), (-1.3, t * .4, .74)], .2, D, taper=[1.5, 1, .5])
                sph((-1.36, t * .4, .78), .1, "#fff3dc", seg=20)
            tube([(.9, 0, .62), (1.24, .04, .84), (1.12, .06, 1.12), (1.3, .02, 1.28)], .13, D, taper=[1.5, 1, .9, .9])
            sph((1.32, 0, 1.3), (.2, .16, .16), D); sph((1.54, 0, 1.27), (.16, .09, .05), "#f2a02c", seg=20)
        for x, y in ((.66, -.86), (.98, -.6)):
            cyl((x, y, .24), .2, .06, "#ff9a2e", b=.02); cyl((x, y, .275), .15, .02, "#ffc56a", b=0)
    if i == 11:                                                            # 麻辣火锅
        S_ = mat("#c4ccd8", .22, .6, 0, .8)
        lathe([(0, 0), (1.12, 0), (1.36, .16), (1.42, .82), (1.48, .86), (1.38, .86), (1.32, .6), (0, .56)], lambda z: S_)
        for t in (-1, 1):
            tor((t * 1.5, 0, .66), .2, .065, INK, (90, 0, 90))
        half = [(1.33 * math.cos(math.radians(a)), 1.33 * math.sin(math.radians(a))) for a in range(90, 271, 9)]
        esse = [(.42 * math.sin(math.pi * t / 8), 1.33 * t / 8) for t in range(-7, 8)]
        poly((0, 0, .66), [(x, y) for x, y in half] + esse, .08, mat("#d3230f", .06, 1), (0, 0, 0), b=.01)
        poly((0, 0, .66), [(-x, -y) for x, y in half] + [(x, -y) for x, y in [(-a, b_) for a, b_ in esse]], .08, mat("#ffeec4", .06, 1), (0, 0, 0), b=.01)
        tube([(x, y, .76) for x, y in [(0, -1.36)] + esse + [(0, 1.36)]], .06, S_)
        for x, y, a in ((-.8, .5, 30), (-.5, -.3, 110), (-.95, -.2, 70), (-.3, -.86, 10)):           # chillies one side
            tube([(x - .16 * math.cos(a), y - .16 * math.sin(a), .73), (x, y, .78), (x + .16 * math.cos(a), y + .16 * math.sin(a), .73)], .06, "#ff4a2a", taper=[1.2, 1, .4])
        for _ in range(12):
            sph((q.uniform(-1.05, -.3), q.uniform(-.6, .7), .72), .04, "#5a1408", seg=10)
        for x, y in ((.62, .5), (.98, .02)):                                                         # mushrooms, greens and a fish ball the other
            sph((x, y, .74), (.24, .24, .13), "#b9824e"); box((x, y, .86), (.26, .05, .03), "#fff3dc", .01); box((x, y, .86), (.05, .26, .03), "#fff3dc", .01)
        for x, y in ((.42, -.3), (.74, -.56), (.36, -.74)):
            sph((x, y, .76), (.18, .18, .15), "#ffffff")
        for x, y, a in ((.9, -.32, 20), (.36, .82, 70), (.2, .14, -30)):
            sph((x, y, .74), (.24, .1, .05), "#5fb83c", (0, 0, a), seg=20)
        steam_([(-.5, .3, 1.0), (.0, .3, 1.16), (.5, .3, 1.0)])
    if i == 12:                                                            # 点心
        basket_()
        for x, y in ((-.6, .42), (.6, .42)):                                                         # 烧卖
            lathe([(.3, 0), (.36, .2), (.3, .36), (.4, .5), (.34, .5), (.26, .42), (0, .42)], lambda z: "#ffd45e", p=(x, y, .54))
            sph((x, y, .96), (.27, .27, .12), "#f2b29a"); sph((x, y, 1.09), .1, "#ff7a2e", seg=20)
        for x, y, a in ((-.62, -.42, 10), (.02, -.62, 0), (.66, -.4, -10)):                          # 虾饺
            with at(x, y, .54, rz=a):
                sph((0, 0, .2), (.32, .26, .2), mat("#ffb8a0", .2, .7)); sph((0, 0, .2), (.36, .29, .235), mat("#fff4ee", .1, .9, 0, 0, .5))
                for k in range(7):
                    sph(((k - 3) * .1, .06, .4 - .012 * (k - 3) ** 2), (.05, .1, .06), "#fff4ee", seg=14)
        sph((0, .12, .7), (.24, .24, .17), "#ffcf4a"); sph((0, .12, .82), (.17, .17, .07), "#ffb52e")
    if i in (13, 15):                                                      # 拉面 (thin, clear soup, beef and radish), 刀削面 (wide ribbons)
        dbowl(*(("#2f6fd0", "#fffaf0") if i == 13 else ("#7a3b22", "#fffaf0")), 1.36, .9)
        soup(.62, 1.18, "#f0c060" if i == 13 else "#b8431c")
        if i == 13:
            noodles(q, 40, 1.06, .62, "#fff0b8", .045)
            for k in range(4):
                a = 2.0 + k * .42
                with at(.62 * math.cos(a), .62 * math.sin(a), .92, rz=math.degrees(a)):
                    box((0, 0, 0), (.5, .3, .06), "#8a4326", .03, (0, 20, 0)); box((0, .06, .04), (.44, .04, .01), "#c98a6a", 0, (0, 20, 0))
            for x, y in ((.56, .36), (.76, .04)):
                cyl((x, y, .9), .24, .05, "#ffffff", (8, 8, 0), b=.02); tor((x, y, .93), .19, .012, "#dfeec8")
            onions(q, 14, .5, .95)
            for _ in range(10):
                sph((q.uniform(-.9, .2), q.uniform(-1.0, -.3), .84), (.09, .08, .02), mat("#ff4a2a", .1, 1, .1), seg=14)
        else:
            for k in range(26):
                a, d = k * 2.4, .19 * math.sqrt(k) * 1.04
                x, y, w = d * math.cos(a), d * math.sin(a), q.uniform(0, 180)
                with at(x, y, .7 + .24 * (1 - d) + q.uniform(0, .08), rz=w):
                    sph((0, 0, 0), (.44, .13, .05), "#fff0cc", (q.uniform(-30, 30), 0, 0), seg=28); tube([(-.4, .1, .02), (0, .14, .05), (.4, .1, .02)], .03, "#fff8e4")
            for k in range(12):
                a, d = q.uniform(0, 6.28), .5 * math.sqrt(q.uniform(0, 1))
                box((d * math.cos(a), d * math.sin(a), 1.06), (.17, .17, .15), mat("#8f3517", .2, .8), .04, (q.uniform(0, 40), q.uniform(0, 40), q.uniform(0, 90)))
            onions(q, 14, .8, 1.06)
        for d in (0, .2):                                                                            # chopsticks across the rim
            tube([(-.5 + d * .4, 1.5 - d, 1.0), (1.5, .06 - d, 1.02)], .05, "#a5562c" if i == 13 else INK, taper=[.6, 1.1])
    if i == 14:                                                            # 小笼包
        basket_()
        for x, y in ((-.56, .5), (.56, .5), (-.82, -.32), (0, -.02), (.82, -.32), (0, -.82)):
            bao(x, y, .54, .39)
        steam_([(-.3, .7, 1.2), (.3, .7, 1.2)])


# ---- 十二生肖: the twelve, in the order of the years (hl-content.js ZODIAC). 生肖排队, 记忆配对 and 谁藏起来了.
@toy(230, 230, 12, 6)
def t_zodiac(i):
    stage((0, -15, 2.0), (0, 0, 1.62), 150, floor=False)
    H, y0 = (0, 0, 1.5), -.86
    def ears(x, z, r, c, inner="#ffb3c1", tilt=0):
        for t in (-1, 1):
            sph((t * x, .05, z), r, c, (0, t * tilt, 0)); sph((t * x, -.12, z), tuple(v * .62 for v in r), inner, (0, t * tilt, 0))
    def look(x=.38, z=1.66, r=.16):
        for t in (-1, 1):
            eye((t * x, y0 + .02, z), r, white=False)
    if i == 0:                                                             # 鼠
        c = "#a7afc0"
        ears(.86, 2.42, (.52, .2, .52), c)
        sph((0, 0, 1.4), (1.02, .9, .92), c); sph((0, -.6, 1.08), (.56, .42, .4), "#e8ebf2")
        look(); sph((0, -1.02, 1.26), .13, "#ff7f9c"); smile((0, -1.0, 1.02), .18, .03, bow=.05)
        box((0, -1.0, .88), (.2, .06, .2), "#ffffff", .03)
        for t in (-1, 1):
            for z in (-.02, .14):
                tube([(t * .5, -.86, 1.12 + z), (t * 1.2, -.8, 1.14 + z * 2.2)], .018, INK)
        cheeks(.66, -.66, 1.2, .13)
    if i == 1:                                                             # 牛
        c = "#b8743f"
        for t in (-1, 1):
            tube([(t * .62, .05, 2.2), (t * 1.08, .02, 2.42), (t * 1.0, 0, 2.86)], .17, "#ffeecb", taper=[1.2, .9, .3])
            sph((t * 1.14, .1, 1.86), (.4, .16, .24), c, (0, t * 14, 0)); sph((t * 1.16, -.02, 1.85), (.26, .1, .14), "#ffb3c1", (0, t * 14, 0))
        sph((0, 0, 1.5), (.98, .86, .98), c); sph((0, -.62, 1.98), (.3, .28, .4), "#fff3df")
        sph((0, -.56, 1.02), (.74, .5, .46), "#ffd9c2"); look(.42, 1.76)
        for t in (-1, 1):
            sph((t * .26, -1.04, 1.1), (.09, .05, .11), "#b06a58", seg=20)
        smile((0, -1.02, .84), .24, .032, bow=.06); sph((0, -.3, 2.42), (.4, .3, .22), "#8f5528")
    if i == 2:                                                             # 虎
        c, k_ = "#ff9f2e", "#3a2a2a"
        ears(.74, 2.3, (.34, .18, .34), c, "#fff3df")
        sph((0, 0, 1.46), (1.1, .92, .98), c)
        for t in (-1, 1):
            sph((t * .27, -.74, 1.12), (.34, .3, .28), "#fffaf0")
            for z, l in ((1.72, .3), (1.42, .34), (1.12, .28)):
                tube([(t * 1.08, -.2, z), (t * (1.02 - l), -.52, z - .04)], .07, k_, taper=[1.2, .3])
        for z, w in ((2.26, .3), (2.08, .24), (1.9, .3)):
            tube([(-w, -.62 + (2.26 - z) * -.4, z), (w, -.62 + (2.26 - z) * -.4, z)], .055, k_)
        tube([(0, -.6, 2.3), (0, -.78, 1.88)], .055, k_)
        look(.44, 1.56); sph((0, -1.06, 1.28), (.16, .1, .11), "#ff7f9c"); smile((0, -1.04, 1.06), .2, .032, bow=.05); sph((0, -.72, .82), (.3, .22, .16), "#fffaf0")
    if i == 3:                                                             # 兔
        c = "#ffffff"
        for t in (-1, 1):
            sph((t * .4, .1, 2.6), (.25, .16, .74), c, (0, t * 9, 0)); sph((t * .4, -.03, 2.6), (.14, .08, .56), "#ffb3c8", (0, t * 9, 0))
        sph((0, 0, 1.3), (1.06, .9, .92), c); look(.42, 1.44, .17)
        for t in (-1, 1):
            sph((t * .2, -.78, 1.0), (.25, .2, .2), "#fff6f8")
        sph((0, -1.0, 1.16), (.12, .08, .09), "#ff7f9c"); box((0, -.94, .8), (.2, .06, .2), "#ffffff", .03)
        tube([(-.2, -.98, .98), (0, -1.0, 1.05), (.2, -.98, .98)], .025, INK); cheeks(.7, -.62, 1.12, .16)
    if i == 4:                                                             # 龙
        dragonhead()
    if i == 5:                                                             # 蛇
        c, d = "#55b84f", "#ffe07a"
        for r, z, w in ((1.06, .5, .3), (.8, .94, .27)):
            tor((0, .1, z), r, w, c); 
            for k in range(12):
                a = k * .5236
                sph(((r + w * .72) * math.cos(a), .1 + (r + w * .72) * math.sin(a), z + w * .42), (.13, .13, .08), d, seg=20)
        tube([(.62, .1, 1.1), (.3, .1, 1.5), (0, 0, 1.7), (0, -.1, 2.0)], .3, c, taper=[.9, 1, 1, 1])
        sph((0, -.2, 2.28), (.66, .62, .5), c); look_ = [eye((t * .3, -.72, 2.46), .14, white=False) for t in (-1, 1)]
        smile((0, -.79, 2.12), .24, .032, bow=.08); tube([(0, -.8, 2.0), (0, -.96, 1.86), (0, -1.0, 1.72)], .035, "#ff4a4a")
        for t in (-1, 1):
            tube([(0, -1.0, 1.72), (t * .12, -1.02, 1.6)], .03, "#ff4a4a")
        cheeks(.46, -.62, 2.18, .11)
    if i == 6:                                                             # 马
        c, m = "#c07a42", "#5a3322"
        for t in (-1, 1):
            cyl((t * .46, .08, 2.6), .2, .56, c, (0, t * 14, 0), r2=.04, b=.05); cyl((t * .46, -.04, 2.56), .11, .36, "#ffb3a0", (0, t * 14, 0), r2=.03, b=.03)
        for k in range(8):
            sph((.12 * (-1) ** k, .3 + k * .05, 2.74 - k * .2), (.32, .26, .26), m)
        for x, z in ((-.16, 2.36), (.14, 2.4), (0, 2.14)):
            sph((x, -.62, z), (.2, .14, .3), m, (0, x * 90, 0))
        sph((0, 0, 1.92), (.84, .78, .74), c); sph((0, -.42, 1.2), (.62, .56, .72), c); sph((0, -.62, .92), (.6, .46, .44), "#e8b98c")
        sph((0, -.86, 1.6), (.15, .16, .4), "#fff3df"); 
        for t in (-1, 1):
            eye((t * .5, -.7, 1.98), .15, white=False); sph((t * .24, -1.04, 1.04), (.08, .05, .1), "#8f5528", seg=20)
        smile((0, -1.06, .8), .22, .032, bow=.05)
    if i == 7:                                                             # 羊
        q = random.Random(3)
        for k in range(34):
            z_, a = 1 - 2 * (k + .5) / 34, k * 2.4
            e = math.sqrt(1 - z_ * z_)
            sph((1.0 * e * math.cos(a), .26 + .7 * e * math.sin(a), 1.7 + .92 * z_), q.uniform(.3, .38), "#fff8ea", seg=24)
        sph((0, -.42, 1.36), (.64, .5, .74), "#f2c9a4"); 
        for k in range(5):
            sph(((k - 2) * .25, -.72, 2.14 - abs(k - 2) * .07), .22, "#fff8ea", seg=24)
        for t in (-1, 1):
            sph((t * .82, -.34, 1.5), (.3, .12, .16), "#f2c9a4", (0, t * 24, 0))
            tube([(t * .5, -.3, 2.3), (t * .98, -.32, 2.5), (t * 1.2, -.36, 2.1), (t * .94, -.44, 1.86), (t * .78, -.46, 2.06)], .15, "#c89a58", taper=[1.1, 1.1, 1, .8, .4])
            eye((t * .29, -.86, 1.52), .13, white=False)
        sph((0, -.92, 1.14), (.12, .07, .08), "#d9826a"); smile((0, -.9, 1.0), .15, .028, bow=.03); cheeks(.42, -.78, 1.2, .1)
    if i == 8:                                                             # 猴
        c, f = "#9a5f38", "#ffdcb4"
        for t in (-1, 1):
            sph((t * 1.08, .05, 1.6), (.38, .18, .4), c); sph((t * 1.1, -.1, 1.6), (.24, .1, .26), f)
        sph((0, 0, 1.6), (1.0, .88, .98), c)
        for t in (-1, 1):
            sph((t * .3, -.62, 1.76), (.4, .28, .42), f)
        sph((0, -.6, 1.14), (.66, .42, .42), f); look(.32, 1.74, .15)
        for t in (-1, 1):
            sph((t * .09, -1.0, 1.38), (.045, .03, .05), "#8f5528", seg=14)
        tube([(-.32, -.92, 1.14), (-.14, -1.02, 1.0), (.14, -1.02, 1.0), (.32, -.92, 1.14)], .035, "#8f3b2a"); cheeks(.6, -.72, 1.4, .12)
        for x in (-.12, 0, .12):
            tube([(x, 0, 2.5), (x * 1.6, 0, 2.78)], .07, c, taper=[1.2, .4])
    if i == 9:                                                             # 鸡
        c = "#fff3df"
        for x, z, r in ((-.3, 2.44, .24), (0, 2.6, .3), (.3, 2.46, .26)):
            sph((x, 0, z), (r, .16, r * 1.2), "#ee3b2f")
        sph((0, 0, 1.6), (.92, .84, .92), c); look(.42, 1.78)
        for k in range(12):
            a = k * .5236
            sph((.7 * math.cos(a), .04 + .6 * math.sin(a), .84), (.34, .3, .34), ["#f29a2e", "#d9541e"][k % 2], seg=24)
        cyl((0, -1.02, 1.5), .2, .52, "#ffb21f", (90, 0, 0), r2=.03, b=.04)
        for t in (-1, 1):
            sph((t * .13, -.86, 1.12), (.13, .1, .24), "#ee3b2f")
        cheeks(.62, -.6, 1.44, .13)
    if i == 10:                                                            # 狗
        c, e = "#e6b273", "#9a5f38"
        for t in (-1, 1):
            sph((t * 1.0, -.02, 1.62), (.26, .3, .64), e, (0, t * -14, 0))
        sph((0, 0, 1.56), (1.0, .88, .94), c); sph((.4, -.62, 1.8), (.34, .24, .4), "#fff3df"); sph((0, -.72, 1.22), (.48, .38, .34), "#fff3df")
        look(.38, 1.72); sph((0, -1.08, 1.36), (.18, .12, .13), INK); sph((-.05, -1.19, 1.41), (.05, .025, .03), "#ffffff", seg=12)
        smile((0, -1.04, 1.14), .22, .034, bow=.07); sph((0, -1.02, .98), (.12, .08, .15), "#ff7d95"); cheeks(.66, -.64, 1.36, .12)
    if i == 11:                                                            # 猪
        c = "#ffabbd"
        for t in (-1, 1):
            cyl((t * .68, -.02, 2.34), .3, .5, "#ff8fa8", (24, t * 26, 0), r2=.05, b=.06)
        sph((0, 0, 1.46), (1.1, .92, .98), c); look(.46, 1.68)
        cyl((0, -.98, 1.3), .36, .26, "#ff8fa8", (90, 0, 0), b=.08, v=48).scale = (1.12, .88, 1)
        for t in (-1, 1):
            sph((t * .14, -1.12, 1.3), (.07, .03, .1), "#c2506c", seg=18)
        smile((0, -.92, .92), .24, .034, bow=.08); cheeks(.74, -.62, 1.22, .15, "#ff86a0")


def dragonhead(s=1):
    G, D = "#2fae62", "#1f8a4c"
    q = random.Random(5)
    for k in range(9):                                                     # a red mane behind him
        a = math.radians(-10 + k * 25)
        sph((1.02 * math.cos(a), .32, 1.6 + .9 * math.sin(a)), (.42, .16, .24), ["#ef4a2e", "#ff8a2e"][k % 2], (0, -math.degrees(a), 0))
    for t in (-1, 1):
        tube([(t * .42, .05, 2.2), (t * .6, .05, 2.66), (t * .56, .04, 3.0)], .11, "#ffcf4a", taper=[1.2, 1, .4]); tube([(t * .57, .05, 2.6), (t * .9, .05, 2.78)], .08, "#ffcf4a", taper=[1, .4])
        sph((t * 1.02, .05, 1.96), (.3, .12, .18), G, (0, t * -28, 0))
    sph((0, 0, 1.66), (.96, .84, .84), G)
    sph((0, -.6, 1.2), (.72, .52, .42), "#4cc97c"); sph((0, -.62, .92), (.56, .42, .22), "#ffe9b0")
    for t in (-1, 1):
        eye((t * .42, -.76, 1.92), .2); tube([(t * .7, -.74, 2.12), (t * .44, -.84, 2.24), (t * .2, -.86, 2.16)], .07, "#ffcf4a", taper=[.4, 1, .8])
        sph((t * .26, -1.04, 1.36), (.15, .12, .12), "#4cc97c"); sph((t * .26, -1.15, 1.38), (.06, .03, .05), D, seg=16)
        tube([(t * .5, -.98, 1.26), (t * 1.0, -1.0, 1.3), (t * 1.22, -.96, 1.02), (t * 1.42, -.92, 1.12)], .045, "#ffcf4a", taper=[1.2, 1, .8, .3])
    tube([(-.44, -.94, 1.04), (-.2, -1.06, .96), (.2, -1.06, .96), (.44, -.94, 1.04)], .03, D)
    for t in (-1, 1):
        cyl((t * .3, -1.0, .94), .06, .16, "#ffffff", (180, 0, 0), r2=.01, b=.01)
    cheeks(.74, -.62, 1.44, .12)


def pandahead():
    W_, B_ = "#fdfdfb", "#2e2c38"
    for t in (-1, 1):
        sph((t * .8, .1, 2.26), .34, B_)
    sph((0, 0, 1.46), (1.14, .92, .96), W_)
    for t in (-1, 1):
        sph((t * .43, -.7, 1.58), (.29, .2, .35), B_, (0, t * 26, 0)); eye((t * .4, -.88, 1.62), .12, white=False)
    sph((0, -.76, 1.18), (.4, .26, .26), W_); sph((0, -1.02, 1.3), (.14, .08, .1), INK); smile((0, -1.0, 1.1), .2, .032, bow=.06); cheeks(.76, -.62, 1.16, .15)


def orange_():
    with at(0, 0, 0):
        sph((0, 0, 1.42), (1.14, 1.12, 1.04), "#ff9524")
        q = random.Random(4)
        for _ in range(60):
            a, e = q.uniform(math.pi, 2 * math.pi), q.uniform(-.9, 1.2)
            sph((1.14 * math.cos(e) * math.cos(a), 1.12 * math.cos(e) * math.sin(a), 1.42 + 1.04 * math.sin(e)), .025, "#e87a10", seg=8)
        cyl((0, 0, 2.5), .06, .22, "#7a5a34"); sph((.4, -.1, 2.56), (.46, .18, .1), "#4fae42", (0, -18, -12)); sph((-.26, .02, 2.54), (.3, .13, .08), "#6cc244", (0, 22, 14))


# ---- Ten things from her house (hl-content.js SPOT_POOL, in its order). 什么变了, 两幅找不同 and 找一找.
@toy(210, 210, 10, 5)
def t_hlthings(i):
    stage((0, -15, 2.4), (0, 0, 1.5), 158, floor=False)
    if i == 0:                                                             # 茶杯
        lathe([(0, .12), (1.1, .12), (1.42, .34), (1.36, .36), (1.0, .24), (0, .24)], lambda z: "#ffffff"); tor((0, 0, .35), 1.38, .035, "#4f8fe0")
        lathe([(0, .3), (.46, .3), (.52, .44), (.92, .86), (1.06, 1.7), (.99, 1.72), (.86, 1.0), (0, .9)], lambda z: "#5fb3ea")
        for z, r in ((1.62, 1.055), (.66, .74)):
            tor((0, 0, z), r, .04, "#ffffff")
        for k in range(5):
            a = math.radians(210 + k * 30)
            sph((1.0 * math.cos(a), 1.0 * math.sin(a), 1.2), (.15, .1, .19), "#ffffff", (0, 0, math.degrees(a) + 90), seg=20)
        tor((1.2, 0, 1.12), .34, .1, "#5fb3ea", (90, 0, 0)); cyl((0, 0, 1.52), .98, .04, mat("#8fbf3a", .08, 1), b=.01, v=48); steam_([(-.3, 0, 1.9), (.24, 0, 2.0)])
    if i == 1:                                                             # 灯笼
        J.lantern((0, 0, 1.62), 1.86, e=.4)
    if i == 2:                                                             # 饺子
        with at(0, 0, .5, rx=20):                                          # on a blue plate, or it is lost on a pale card
            plate("#9cc6f2", 1.42, c="#3f78c8"); jiaozi(0, -.02, .06, 0, 1.86)
    if i == 3:                                                             # 樱花
        with at(0, 0, 1.5, rz=0):
            for k in range(5):
                a = math.radians(90 + 72 * k)
                for d in (-1, 1):
                    sph((.74 * math.cos(a + d * .17), -.02, .74 * math.sin(a + d * .17)), (.6, .16, .36), "#ffa9c8", (0, -math.degrees(a), 0))
                sph((.4 * math.cos(a), -.16, .4 * math.sin(a)), (.36, .08, .16), "#ff7faa", (0, -math.degrees(a), 0))
                b_ = a + math.radians(36)
                tube([(0, -.2, 0), (.34 * math.cos(b_), -.34, .34 * math.sin(b_))], .025, "#ffe27a"); sph((.36 * math.cos(b_), -.36, .36 * math.sin(b_)), .07, "#ffc928", seg=16)
            sph((0, -.2, 0), .15, "#ffe27a")
    if i == 4:                                                             # 熊猫
        pandahead()
    if i == 5:                                                             # 红包
        with at(0, 0, 1.5, ry=-9):
            box((0, 0, 0), (1.9, .2, 2.62), "#dd2a22", .1)
            poly((0, -.11, 1.29), [(-.93, 0), (.93, 0), (.93, -.24), (0, -.84), (-.93, -.24)], .08, "#f2574c", b=.03)
            cyl((0, -.17, -.12), .6, .1, mat("#ffcf4a", .25, .5, 0, .3), (90, 0, 0), b=.03, v=48); zi("福", (0, -.235, -.12), .74, "#b81c15", (90, 0, 0), fat=.02)
    if i == 6:                                                             # 橘子
        orange_()
    if i == 7:                                                             # 月饼
        with at(0, 0, 1.3, rx=52):
            lathe([(0, -.4), (1.1, -.4), (1.24, -.28), (1.24, .22), (1.12, .36), (0, .36)], lambda z: "#d98a34")
            for k in range(18):
                a = k * math.pi / 9
                sph((1.2 * math.cos(a), 1.2 * math.sin(a), -.03), (.17, .17, .32), "#e39a42", seg=24)
            tor((0, 0, .37), .98, .06, "#b8661c"); tor((0, 0, .37), .3, .045, "#b8661c")
            for k in range(8):
                a = k * math.pi / 4
                sph((.64 * math.cos(a), .64 * math.sin(a), .37), (.26, .13, .06), "#b8661c", (0, 0, math.degrees(a)), seg=24)
    if i == 8:                                                             # 风铃
        lathe([(0, 2.7), (.42, 2.62), (.78, 2.2), (.9, 1.62), (.82, 1.62), (.7, 2.12), (.36, 2.5), (0, 2.56)], lambda z: "#8fdcf2")
        for k in range(6):
            a = math.radians(60 * k + 20)
            sph((.82 * math.cos(a), .82 * math.sin(a), 1.98), .13, "#ff7fae", seg=20)
        tube([(0, 0, 2.7), (0, 0, 3.0)], .035, "#e8503f"); tube([(0, 0, 2.5), (0, 0, 1.1)], .03, "#e8503f"); sph((0, 0, 1.52), .13, "#ffcf4a")
        box((0, 0, .64), (.7, .06, 1.1), "#fff6e2", .02, (0, 6, 0))
        for z in (.88, .62, .36):
            box((0, -.05, z), (.42, .03, .08), "#e8503f", .01, (0, 6, 0))
    if i == 9:                                                             # 龙
        dragonhead()


# ---- 节日风俗: one picture for each festival (hl-content.js FESTIVAL_SETS, in order): New Year, Dragon Boat, Mid-Autumn, Lantern, Double Ninth, 七夕.
@toy(240, 200, 6, 6)
def t_festivals(i):
    stage((0, -15, 2.2), (0, 0, 1.3), 146, floor=False)
    gold = mat("#ffcf4a", .28, .5, .1, .3)
    if i == 0:                                                             # 春节: a string of firecrackers and a lucky knot
        for t in (-1, 1):
            tube([(t * .95, 0, 2.7), (t * .95, 0, .3)], .035, "#7a3b1e")
            for k in range(5):
                for d in (-1, 1):
                    with at(t * .95 + d * .2, 0, 2.34 - k * .48, ry=d * 38):
                        cyl((0, 0, 0), .15, .42, "#e0312b", b=.03); cyl((0, 0, .2), .152, .07, gold, b=.01); cyl((0, 0, -.2), .152, .07, gold, b=.01)
        with at(0, -.1, 1.5):
            box((0, 0, 0), (.98, .14, .98), "#e0312b", .06, (0, 45, 0)); box((0, -.06, 0), (.74, .08, .74), gold, .03, (0, 45, 0)); box((0, -.1, 0), (.62, .08, .62), "#e0312b", .03, (0, 45, 0)); zi("春", (0, -.16, 0), .56, "#ffe27a", (90, 0, 0), fat=.02)
    if i == 1:                                                             # 端午节: a dragon boat
        with at(.12, 0, .1):
            tube([(-1.7, 0, .74), (-1.1, 0, .42), (0, 0, .34), (1.0, 0, .42), (1.5, 0, .7)], .3, "#e0312b", taper=[.5, 1, 1.1, 1, .7])
            for k in range(6):
                sph((-1.1 + k * .42, -.28, .44), (.15, .06, .15), gold, seg=20)
            for k in range(4):
                x = -.86 + k * .5
                sph((x, 0, .92), (.17, .2, .26), ["#2f7fe0", "#ffb52e", "#3fae5a", "#2f7fe0"][k]); sph((x, 0, 1.32), .17, "#f3c39b"); sph((x, .02, 1.4), (.18, .18, .12), INK)
                tube([(x + .1, -.2, 1.0), (x + .3, -.5, .16)], .04, "#c98a4b"); sph((x + .32, -.54, .08), (.08, .04, .2), "#c98a4b", (0, -14, 0), seg=20)
            with at(1.36, -.02, .48, s=.46):
                dragonhead()
            tube([(-1.66, 0, .72), (-1.9, 0, 1.2), (-1.7, 0, 1.5)], .13, "#2fae62", taper=[1.2, .8, .3])
        for x, w in ((-1.0, 1.1), (.4, 1.4), (1.3, .6)):
            tube([(x - w * .5, -.7, 0), (x - w * .16, -.72, .1), (x + w * .16, -.72, 0), (x + w * .5, -.7, .1)], .07, mat("#4db4e6", .2, .8), taper=[.3, 1, 1, .3])
    if i == 2:                                                             # 中秋节: the full moon over a cloud, a rabbit on it
        sph((0, .3, 1.5), (1.26, .5, 1.26), mat("#ffe08a", .6, 0, .35))
        for x, z, r in ((-.5, 2.1, .24), (.62, 1.9, .17), (.78, 1.3, .12)):
            sph((x, -.12, z), (r, .06, r), "#f2c963")
        cloud((-.86, -.5, .5), .42, "#ffffff", 1); cloud((.92, -.5, .42), .4, "#fff3e2", 2)
        with at(0, -.62, .4, s=.5):
            sph((.1, .2, .5), (.72, .5, .54), "#ffffff"); sph((-.5, 0, 1.06), (.46, .4, .42), "#ffffff"); sph((.8, .2, .56), .2, "#ffffff")
            for t, a in ((-.62, -8), (-.34, 14)):
                sph((t, .04, 1.7), (.12, .1, .44), "#ffffff", (0, a, 0)); sph((t, -.05, 1.7), (.06, .05, .32), "#ffb3c8", (0, a, 0))
            eye((-.64, -.36, 1.14), .09, white=False); sph((-.84, -.32, 1.0), .06, "#ff7f9c", seg=14)
    if i == 3:                                                             # 元宵节: three lanterns on a string
        tube([(-1.8, 0, 2.62), (-.9, 0, 2.44), (0, 0, 2.38), (.9, 0, 2.44), (1.8, 0, 2.62)], .03, "#7a3b1e")
        J.lantern((0, -.2, 1.42), 1.18, e=.7); J.lantern((-1.18, .1, 1.7), .84, "#ff9a2e", e=.7); J.lantern((1.18, .1, 1.7), .84, "#f2609a", e=.7)
    if i == 4:                                                             # 重阳节: a hill to climb, chrysanthemums at its foot
        for x, h, r, c in ((-.7, 1.7, 1.1, "#7f9fc4"), (.62, 2.3, 1.36, "#5f86b0")):
            cyl((x, .6, h / 2), r, h, c, r2=.1, b=.08, v=9); cyl((x, .6, h - .22), r * .3, .5, "#ffffff", r2=.1, b=.05, v=9)
        sph((0, .4, 0), (1.9, .9, .42), "#6cbf58")
        for x, z, s, c, d in ((-1.06, .52, 1.0, "#ffc928", "#ff9a1f"), (.96, .46, .92, "#ff8fb4", "#e85d8e"), (0, .4, 1.1, "#ffb52e", "#f07d1a")):
            with at(x, -.8, z, s=s):
                for n, r, l, cc in ((14, .4, .2, c), (10, .24, .18, c), (6, .1, .13, d)):
                    for k in range(n):
                        a = k * 2 * math.pi / n + n
                        sph((r * math.cos(a), -.12 * (14 - n) / 6, r * math.sin(a)), (l, .07, .075), cc, (0, -math.degrees(a), 0), seg=18)
                sph((0, -.22, 0), .09, d)
    if i == 5:                                                             # 七夕节: the magpie bridge, and the two stars it joins
        pts = [(-1.6 + k * .4, 0, .5 + 1.0 * math.sin(math.pi * k / 8)) for k in range(9)]
        tube([(x, .1, z) for x, y, z in pts], .15, mat("#8f7fe8", .4, .5, .2))
        for k, (x, y, z) in enumerate(pts[1:-1]):
            up = 1 if x < 0 else -1
            with at(x, -.16, z + .28, s=.62):
                sph((0, 0, 0), (.38, .24, .28), INK); sph((up * .06, -.14, -.08), (.26, .14, .2), "#ffffff"); sph((up * .34, 0, .24), .2, INK)
                cyl((up * .58, -.02, .23), .06, .2, "#ffb21f", (0, up * 90, 0), r2=.01, b=.01); sph((up * -.46, 0, .06), (.36, .08, .09), "#3f6fd0", (0, up * 18, 0)); sph((up * .4, -.17, .3), .04, "#ffffff", seg=12)
        star((-1.34, -.1, 2.16), .4, gold, .16); star((1.34, -.1, 2.16), .4, mat("#ff9ac4", .3, .5, .2), .16)
        for x, z, r in ((-.5, 2.5, .09), (.42, 2.62, .11), (0, 2.16, .07), (-1.75, 1.4, .07), (1.76, 1.36, .07)):
            star((x, 0, z), r, "#fff3b8", .05)
        heart((0, -.2, .62), .3, "#ff5b7f", .14)


# ---- Penny Shop: the stall. The page stands what he is buying on the counter, hangs its price beside it, and puts his
# pennies in the row on the front.
@toy(660, 640, 1, 1)
def t_shop(i):
    ortho(6.4, 9, (0, 0, 2.82))
    box((0, 1.0, 2.9), (4.9, .14, 3.8), "#c6fbe6", .04)
    box((0, -.2, .74), (5.2, 1.5, 1.48), "#dd9d5c", .1)
    box((0, -.98, .76), (4.76, .08, 1.06), "#fff1d6", .03)
    for z in (.18, 1.34):
        box((0, -1.0, z), (5.0, .1, .12), "#b9763c", .03)
    for x in (-2.44, 2.44):
        box((x, -1.0, .76), (.12, .1, 1.2), "#b9763c", .03)
    box((0, -.24, 1.56), (5.6, 1.86, .17), "#b9763c", .06)
    for x in (-2.5, 2.5):
        cyl((x, -.86, 3.2), .1, 3.2, "#fff6e6")
        sph((x, -.86, 1.72), (.17, .17, .1), "#ffcb2f")
    w = 5.8 / 8
    for k in range(8):
        x, c = -2.9 + w * (k + .5), "#ef4f4f" if k % 2 == 0 else "#fff6e6"
        box((x, -.12, 5.12), (w, 2.6, .12), c, .02, (22, 0, 0))
        cyl((x, -1.33, 4.6), w / 2, .11, c, (90, 0, 0), b=.03)
    box((0, 1.08, 5.64), (5.9, .2, .2), "#b9763c", .05)
    with at(-2.0, -.62, 1.64):                                # a flower in a pot…
        cyl((0, 0, .17), .17, .34, "#ff8a5c", r2=.22)
        flower((0, 0, .3), "#ff7ac0", .62)
    with at(2.02, -.62, 1.64):                                # …and the shopkeeper's bell
        cyl((0, 0, .04), .27, .08, "#7a5cd6")
        sph((0, 0, .1), (.22, .22, .2), "#ffc928")
        sph((0, 0, .33), .055, "#ffc928")


# ---- 买菜算账: what is on the stall (hl-content.js MARKET, in order): cabbage, carrots, apple, eggs, corn, orange.
@toy(210, 200, 6, 6)
def t_hlstall(i):
    stage((0, -14, 3.4), (0, 0, 1.32), 146, floor=False)
    q = random.Random(8 + i)
    if i == 0:                                                             # 白菜
        for n, r, h, lean, c in ((7, .42, 2.1, 20, "#7cc95e"), (6, .3, 2.24, 10, "#a7dc7f"), (5, .14, 2.3, 3, "#d6f0a8")):
            for k in range(n):
                with at(0, 0, .1, rz=360 * (k + (n % 2) * .5) / n):
                    with at(r, 0, 0, ry=lean):
                        sph((0, 0, h * .3), (.2, .4, h * .34), "#fffdf0"); sph((.02, 0, h * .72), (.15, .52, h * .32), c); tube([(.16, 0, .1), (.2, 0, h * .5), (.15, 0, h * .92)], .05, "#fffdf0", taper=[1.6, 1, .4])
    if i == 1:                                                             # 胡萝卜
        for x, y, a in ((-.5, .2, -20), (.5, .16, 19), (0, -.3, -1)):
            with at(x, y, .16, ry=a, s=.86):
                lathe([(0, 0), (.14, .16), (.36, 1.1), (.44, 1.66), (.3, 1.84), (0, 1.86)], lambda z: "#ff8420")
                for z, w in ((.6, .22), (1.0, .32), (1.4, .4)):
                    tube([(-w * .6, -w * .84, z), (0, -w * 1.02, z - .02), (w * .3, -w * .97, z)], .02, "#e06a10")
                for t in (-1, 0, 1):
                    tube([(0, 0, 1.8), (t * .16, 0, 2.2), (t * .4, 0, 2.56)], .09, ["#4fae42", "#6cc244", "#4fae42"][t + 1], taper=[.7, 1, .8])
                    sph((t * .4, 0, 2.6), (.16, .12, .2), "#5fb83c", (0, t * 30, 0), seg=20)
    if i == 2:                                                             # 苹果
        lathe([(0, .3), (.42, .22), (.92, .62), (1.16, 1.34), (1.0, 2.0), (.56, 2.24), (.16, 2.08), (0, 1.98)], lambda z: mat("#e8322c", .16, .9))
        tube([(0, 0, 2.0), (.04, 0, 2.3), (.16, 0, 2.56)], .055, "#7a5a34"); sph((.52, -.06, 2.5), (.42, .16, .09), "#5fb83c", (0, -20, -10)); sph((-.56, -.86, 1.62), (.12, .06, .26), mat("#ffd0c8", .3, .6), (0, 24, 0))
    if i == 3:                                                             # 鸡蛋
        sph((0, 0, .34), (1.5, 1.1, .3), "#d9a558")
        for k in range(46):
            a, r = q.uniform(0, 6.28), q.uniform(.8, 1.5)
            tube([(r * math.cos(a), .74 * r * math.sin(a), q.uniform(.26, .6)), (r * math.cos(a + .3), .74 * r * math.sin(a + .3), q.uniform(.4, .72)), (r * math.cos(a + .6), .74 * r * math.sin(a + .6), q.uniform(.26, .6))], .045, q.choice(["#e6b86a", "#c98f3e", "#f0cc88"]))
        for x, y, z, a, c in ((-.66, .1, 1.04, -20, "#f3c79a"), (.64, .14, 1.04, 18, "#fff1df"), (0, -.36, 1.08, 4, "#f0b98a"), (.02, .3, 1.7, -8, "#fff1df")):
            sph((x, y, z), (.5, .48, .64), c, (0, a, 0))
    if i == 4:                                                             # 玉米
        with at(0, 0, .2, ry=14):
            lathe([(0, 0), (.44, .1), (.6, .7), (.56, 1.6), (.36, 2.2), (0, 2.42)], lambda z: "#ffd23e")
            for k in range(13):
                z = .3 + k * .16
                r = .6 - max(0, z - 1.0) ** 2 * .17 - max(0, .5 - z) * .3
                for j in range(9):
                    a = math.pi + math.pi * (j + .5 * (k % 2)) / 8.5
                    sph((r * math.cos(a), r * math.sin(a), z), (.105, .08, .09), ["#ffd84a", "#ffc62a"][(k + j) % 2], seg=16)
            for t in (-1, 1):
                sph((t * .52, -.14, .74), (.24, .4, 1.0), "#6cc244", (0, t * 20, 0)); tube([(t * .42, -.5, .0), (t * .62, -.52, .8), (t * .92, -.4, 1.56)], .03, "#a7dc7f")
            cyl((0, 0, -.04), .16, .3, "#8fc45a", b=.05)
    if i == 5:                                                             # 橘子
        with at(0, 0, -.12, s=.96):
            orange_()


# ============================ PART 21: Game Night, the rest of it ============================
# Apple Spin's orchard, laid flat and seen from straight above, so every spot is
# exactly where board-render.js puts its apples: its 600 x 600 units are 6 x 6 here.
@toy(760, 760, 1, 1, True)
def t_orchard(i):
    """Two apple trees, a pie between them, and a ten-frame basket for each player."""
    ortho(6, 90, floor=False)
    U = lambda x, y, z=0: ((x - 300) / 100, (300 - y) / 100, z)
    q = random.Random(11)
    box((0, 0, -.5), (6.4, 6.4, .6), "#bfe6fb", .05)                          # the sky, two clouds, two hills
    for x, y, k in ((300, 52, 1), (258, 66, .7), (338, 66, .74), (300, 74, .8)):
        sph(U(x, y, -.2), (.34 * k, .24 * k, .12), "#ffffff", seg=32)
    hill = lambda pts, z, c: poly((0, 0, z), [U(x, y)[:2] for x, y in pts], .16, c, (0, 0, 0), b=.07)
    curve = lambda f: [(x, f(x)) for x in range(-40, 641, 20)] + [(640, 660), (-40, 660)]
    hill(curve(lambda x: 212 + 26 * math.sin(x / 95 + 1.2)), -.2, "#cdeeb4")
    hill(curve(lambda x: 352 + 12 * math.sin(x / 70)), -.06, "#a5d982")
    for k in range(26):                                                       # grass and daisies in front
        x, y = q.uniform(14, 586), q.choice([q.uniform(376, 420), q.uniform(580, 596)])
        sph(U(x, y, .04), (.07, .035, .05), q.choice(["#8dca6a", "#97d374"]), (0, 0, q.uniform(0, 180)), seg=12)
    for x, y in ((24, 396), (300, 408), (578, 396), (286, 574), (314, 588)):
        for a in range(6):
            sph(U(x + 8 * math.cos(a * 1.047), y + 8 * math.sin(a * 1.047), .1), (.055, .055, .03), "#ffffff", seg=14)
        sph(U(x, y, .13), (.05, .05, .035), "#ffd23f", seg=14)
    HANG = ((-62, -38), (-8, -72), (52, -46), (-70, 18), (0, -14), (64, 10), (-34, 54), (34, 52))
    for tx in (150, 450):
        tube([U(tx - 4, 400, .1), U(tx, 320, .16), U(tx + 2, 200, .2)], .2, "#9c6a3f", taper=[1.25, .9, .7])
        for sx, y0, y1 in ((-1, 262, 214), (1, 270, 220)):
            tube([U(tx, y0, .2), U(tx + sx * 34, y1, .24)], .1, "#9c6a3f", taper=[1, .7])
        for k in range(11):                                                   # the leaves, in puffs
            a = k * 2 * math.pi / 11
            sph(U(tx + 78 * math.cos(a), 140 + 76 * math.sin(a), .34), (.44, .43, .3), mat(["#4fae55", "#58b95d", "#48a34f"][k % 3], .62, .05), seg=36)
        for dx, dy, r, c in ((-26, -30, .62, "#63c267"), (34, -18, .56, "#5cbb60"), (2, 34, .62, "#57b65c")):
            sph(U(tx + dx, 140 + dy, .5), (r, r, .3), mat(c, .62, .05), seg=40)
        for dx, dy in HANG:                                                   # the apples, where the game picks them from
            x, y = tx + dx, 140 + dy
            sph(U(x, y, .86), (.17, .165, .15), mat("#e8404c", .22, .5), seg=32)
            tube([U(x, y - 12, .96), U(x + 4, y - 24, 1.0)], .018, "#6b4423")
            sph(U(x + 11, y - 21, .99), (.075, .04, .015), "#7fd25b", (0, 0, 24), seg=16)
    x, y, r = 300, 318, .66                                                   # the pie dish: the apples go on the filling
    cyl(U(x, y, .06), r + .05, .16, "#6db7ea", b=.05, v=96)
    for k in range(26):
        a = k * 2 * math.pi / 26
        sph((U(x, y)[0] + (r - .06) * math.cos(a), U(x, y)[1] + (r - .06) * math.sin(a), .2), (.1, .075, .08), "#e2a558", (0, 0, math.degrees(a)), seg=18)
    cyl(U(x, y, .16), r - .1, .1, "#f8dfae", b=.03, v=96)
    for cx in (150, 450):                                                     # each basket: slats, a rim, ten cups
        tube([U(cx - 74, 440, .1), U(cx - 62, 410, .2), U(cx, 396, .26), U(cx + 62, 410, .2), U(cx + 74, 440, .1)], .06, "#b97a3e")
        poly(U(cx, 486, .08), rrect(1.42, .68, .2), .24, "#c98a4b", (0, 0, 0), b=.07)
        for k in range(7):
            box(U(cx, 432 + k * 18, .205), (2.7, .14, .03), ["#d79a5a", "#c48444"][k % 2], .012)
        o = rrect(1.38, .64, .18, 10)
        tube([(U(cx, 486)[0] + px, U(cx, 486)[1] + py, .24) for px, py in o], .065, "#e0a765", closed=True)
        for k in range(10):
            sx, sy = cx - 134 + 27 + 54 * (k % 5), 458 + 56 * (k // 5)
            poly(U(sx, sy, .24), rrect(.228, .24, .09), .1, "#fff6e3", (0, 0, 0), b=.04)
            poly(U(sx, sy, .292), rrect(.18, .19, .07), .012, "#f0dfbd", (0, 0, 0), b=.004)



def tidy(im):
    """The unseen floor leaves a whisper of grey right to the picture's edge,
    which reads as a faint box round the toy: take it off, and let a shadow
    that would run off the picture fade out before it gets there."""
    from PIL import Image, ImageChops
    w, h = im.size
    r, g, b, a = im.split()
    a = a.point(lambda v: 0 if v < 10 else round((v - 10) * 255 / 245))
    e = Image.new("L", (w, h), 255)
    px = e.load()
    m = max(6, round(w * .035))
    for y in range(h):
        for x in range(w):
            d = min(x, y, w - 1 - x, h - 1 - y)
            if d < m:
                px[x, y] = round(255 * d / m)
    return Image.merge("RGBA", (r, g, b, ImageChops.multiply(a, e)))


def main():
    from PIL import Image
    a = sys.argv[1:]
    draft = "--draft" in a
    get = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    out, only = get("--out", "."), get("--only")
    names = [x for i, x in enumerate(a) if not x.startswith("--") and (i == 0 or a[i - 1] not in ("--out", "--only", "--redo", "--frames"))]
    tmp = os.path.join(out if draft else os.environ.get("TOY_TMP", "/tmp/toy-art"), "frames")
    os.makedirs(tmp, exist_ok=True)
    os.makedirs(out, exist_ok=True)
    if "--frames" in a:                     # a worker: its share of one toy's frames
        t = TOYS[names[0]]
        for i in map(int, get("--frames").split(",")):
            shoot("%s/%s-%d.png" % (tmp, names[0], i), t["w"], t["h"], draft, True, lambda: t["fn"](i))
        return
    for n in names:
        t0 = time.time()
        if n in PLACES:
            shoot("%s/%s.png" % (tmp, n), SCENE_W, SCENE_H, draft, False, PLACES[n])
            im = Image.open("%s/%s.png" % (tmp, n)).convert("RGB")
            im.save("%s/%s.%s" % (out, n, "png" if draft else "jpg"), **({} if draft else dict(quality=80, optimize=True, progressive=True)))
            print("place", n, round(time.time() - t0), "s", flush=True)
            continue
        t = TOYS[n]
        redo = get("--redo")
        want = list(map(int, (only or redo).split(","))) if only or redo else list(range(t["n"]))
        jobs = int(os.environ.get("JOBS", "2"))
        ps = [subprocess.Popen([sys.executable, os.path.abspath(sys.argv[0]), n, "--out", out, "--frames", ",".join(map(str, want[k::jobs]))] + (["--draft"] if draft else []),
                               stdout=subprocess.DEVNULL) for k in range(min(jobs, len(want)))]
        if any(p.wait() for p in ps):
            sys.exit("a frame of %s failed" % n)
        want = list(range(t["n"])) if redo else want
        fr = [Image.open("%s/%s-%d.png" % (tmp, n, i)).convert("RGBA") for i in want]
        fr = fr if t["solid"] else [tidy(x) for x in fr]
        w, h = fr[0].size
        cols = min(t["cols"], len(fr))
        sheet = Image.new("RGBA", (w * cols, h * -(-len(fr) // cols)))
        for k, im in enumerate(fr):
            sheet.paste(im, (w * (k % cols), h * (k // cols)))
        p = "%s/%s.%s" % (out, n, "png" if draft else "webp")      # whole, then moved into place
        sheet.save(p + ".part", **(dict(format="PNG") if draft else dict(format="WEBP", quality=86, method=6)))
        os.replace(p + ".part", p)
        print("toy", n, len(fr), "frames", round(time.time() - t0), "s", flush=True)


if __name__ == "__main__":
    main()
