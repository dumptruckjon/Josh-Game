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


def toy(w, h, frames, cols):
    """A sheet: `frames` pictures of w x h, `cols` to a row. fn(i) builds picture i."""
    def deco(f):
        TOYS[f.__name__[2:]] = dict(w=w, h=h, n=frames, cols=cols, fn=f)
        return f
    return deco


def place(f):
    PLACES[f.__name__[2:]] = f
    return f


def stage(c, look, lens):
    """The light every toy shares (from the upper left, like the rest of the
    app) and an unseen floor that only catches its shadow."""
    sky("#ffffff", "#ffffff", power=.95)
    sun((46, 0, -36), 3.4)
    cam(c, look, lens)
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
        ps = [subprocess.Popen([sys.executable, os.path.abspath(__file__), n, "--out", out, "--frames", ",".join(map(str, want[k::jobs]))] + (["--draft"] if draft else []),
                               stdout=subprocess.DEVNULL) for k in range(min(jobs, len(want)))]
        if any(p.wait() for p in ps):
            sys.exit("a frame of %s failed" % n)
        want = list(range(t["n"])) if redo else want
        fr = [tidy(Image.open("%s/%s-%d.png" % (tmp, n, i)).convert("RGBA")) for i in want]
        w, h = fr[0].size
        cols = min(t["cols"], len(fr))
        sheet = Image.new("RGBA", (w * cols, h * -(-len(fr) // cols)))
        for k, im in enumerate(fr):
            sheet.paste(im, (w * (k % cols), h * (k // cols)))
        sheet.save("%s/%s.%s" % (out, n, "png" if draft else "webp"), **({} if draft else dict(quality=86, method=6)))
        print("toy", n, len(fr), "frames", round(time.time() - t0), "s", flush=True)


if __name__ == "__main__":
    main()
