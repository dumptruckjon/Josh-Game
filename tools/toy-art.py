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
import importlib.util, math, os, random, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("jig_art", os.path.join(HERE, "jig-art.py"))
J = importlib.util.module_from_spec(_s)
_s.loader.exec_module(J)
import bpy
from mathutils import Vector

for _n in ("mat sph box cyl tor tube lathe poly star heart eye smile cheeks cloud tree pine flower grass rock shroom "
           "scatter ground hill wheel sky sun lamp cam at INK").split():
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
    vs, fs = J._sphere(56)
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


def shoot(path, w, h, draft, clear, build):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    J.MATS.clear()
    J.MESH.clear()
    J.CUR, J.R = None, random.Random(7)
    build()
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 14 if draft else 36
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


# ---- Fireworks Show: the town at night, everybody's windows lit, the whole sky left dark for him.
@place
def p_night():
    sky("#141b4d", "#4a3f8f", light="#aab4ff", power=.85, mid="#2c3680")
    sun((50, 0, -36), 1.5, c="#c3ceff")
    cam((0, -16, 6.8), (0, 0, 7.5), 42)
    ground("#3f7a62")
    hill((-7, 12, -3.2), (9, 6, 5.4), "#4a8a6e")
    hill((8, 15, -3), (11, 6, 6.0), "#3b7466")
    q = random.Random(8)
    for k in range(9):                              # houses along the hill, windows on
        x, y = -6.6 + k * 1.65, 7.4 + (k % 2) * 1.2
        w, h = q.uniform(1.0, 1.3), q.uniform(1.1, 1.7)
        c = ["#7686c9", "#8f7fc4", "#6f9bb8", "#a07fae"][k % 4]
        box((x, y, h / 2), (w, 1.1, h), c, .05)
        poly((x, y, h), [(-w * .64, 0), (w * .64, 0), (0, .62)], 1.24, ["#5a4a94", "#44508f"][k % 2], b=.05)
        for t in (-1, 1):
            box((x + t * .26, y - .57, h * .56), (.27, .06, .3), mat("#ffe08a", .5, 0, 2.2), .02)
    for x, y, s_ in ((-5.2, 4.6, 1.0), (5.0, 4.2, 1.15), (-3.0, 5.4, .8), (3.4, 5.6, .85)):
        pine((x, y, 0), s_, "#2a6a55")
    q = random.Random(21)
    for k in range(70):                             # stars
        x, z = q.uniform(-10, 10), q.uniform(13.0, 32)
        if (-5.8 < x < .8 and 25.2 < z < 28.7) or (-7.4 < x < 7.4 and 19.9 < z < 22.4):
            continue                                # no white star behind a white word (its title, its one line)
        sph((x, 40, z), q.uniform(.03, .085), mat("#ffffff", .5, 0, 3), seg=10)
    sph((4.4, 36, 16.6), 1.9, mat("#fff3c4", .7, 0, 1.6))
    for x, z, r in ((3.8, 17.0, .42), (4.9, 15.9, .3), (4.6, 17.5, .22)):
        sph((x, 34.15, z), (r, .1, r), mat("#f0dc9e", .8, 0, 1.2))
    scatter(60, (-7, 7), (-10, 5), lambda p, r_: grass(p, r_.uniform(.7, 1.1), r_.choice(["#3c7a64", "#468a70"])), seed=9)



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


def cabin(p, s=1, rz=0, walls="#fff3df", roof="#e8503f", door="#2b93d6"):
    with at(*p, s=s, rz=rz):
        box((0, 0, .5), (1.2, 1.0, 1.0), walls, .05)
        poly((0, 0, 1.0), [(-.82, 0), (.82, 0), (0, .66)], 1.24, roof, b=.06)
        box((.26, -.51, .36), (.36, .08, .66), door, .04)
        sph((.36, -.57, .36), .035, "#ffd23e")
        box((-.26, -.51, .58), (.36, .06, .34), mat("#ffe08a", .4, 0, .9), .03)
        box((-.26, -.55, .58), (.04, .04, .34), "#ffffff", 0)
        box((.4, .2, 1.36), (.2, .2, .5), "#c98b5e", .03)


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
