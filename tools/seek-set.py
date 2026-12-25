#!/usr/bin/env python3.11
"""The furniture of Seek & Find's pictures: benches, lamps, bushes, houses, market stalls,
the reef… scripts/seek-scenery.js draws each of them flat, as it always has, and says
where it stands; the page lays these pictures over the drawings when their sheet is
here. One of ours is 30 of a picture's own units to a unit here.

    python3 tools/seek-set.py ss-small ss-tall ss-wide --out /tmp/seek   (the workshop is toy-art.py's)
    python3 tools/seek-sheets.py /tmp/seek                               (puts them on one sheet, sk-set)

ORDER names the pictures, sheet by sheet; seek-sheets.py reads it. A piece that comes in
colors has one name a color ("rock-1").
"""
import importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("seek_people", os.path.join(HERE, "seek-people.py"))
P = importlib.util.module_from_spec(_s)
_s.loader.exec_module(P)
T, A = P.T, P.A
for _n in "mat sph box cyl tor tube lathe poly star at look fit INK WHT".split():
    globals()[_n] = getattr(T, _n)
A.TOYS.clear()

ORDER = {
    "ss-small": "bench lamp bin bush tree cloud slide swings tent seaweed rock-0 rock-1 rock-2 rock-3 fence-0 fence-1 fence-2",
    "ss-tall": "building-0 building-1 building-2 building-3 building-4 kelp-0 kelp-1 stall-0 stall-1 stall-2 stall-3 stall-4 stall-5 terminal",
    "ss-wide": "hedge bed-0 bed-1 reef-0 reef-1 wreck shelf window",
}
WOOD, WOOD2, DARK = "#c98a4f", "#b0743f", "#5d3a24"
IRON = "#46506a"


def rock_at(x, z, k, c, seed):
    q = random.Random(seed)
    for a, b, r in ((0, 0, 1), (-.5, -.12, .74), (.52, -.16, .68), (.1, .3, .72)):
        sph((x + a * k, -.1 + q.uniform(-.1, .1), z + (.5 + b) * k), (r * k * q.uniform(.7, .8), r * k * .6, r * k * q.uniform(.46, .56)), c, (0, q.uniform(-14, 14), 0), seg=32)


# ---- small
def bench():
    for t in (-1, 1):
        x = t * .84
        tube([(x, -.36, 0), (x, -.34, .42), (x, .22, .42), (x, .36, 1.12)], .055, IRON); tube([(x, .22, .42), (x, .4, 0)], .055, IRON); tube([(x, .28, .72), (x, -.3, .74)], .045, IRON)
    [box((0, y, .47), (2.12, .17, .09), WOOD, .03) for y in (-.32, -.11, .1)]; [box((0, y, z), (2.12, .08, .17), WOOD2, .03) for y, z in ((.24, .74), (.3, .98))]


def lamp():
    cyl((0, 0, .08), .2, .16, IRON, b=.05); cyl((0, 0, 1.16), .07, 2.2, IRON); tor((0, 0, 2.1), .1, .04, IRON)
    cyl((0, 0, 2.46), .2, .42, mat("#ffeaa0", .2, .6, .9), r2=.27, b=.04); cyl((0, 0, 2.76), .36, .2, IRON, r2=.06, b=.03); sph((0, 0, 2.92), .08, IRON, seg=20)
    [tube([(.21 * math.cos(a), .21 * math.sin(a), 2.26), (.28 * math.cos(a), .28 * math.sin(a), 2.68)], .02, IRON) for a in (.8, 2.3, 3.9, 5.4)]


def bin_():
    cyl((0, 0, .4), .3, .78, "#3f8f5c", r2=.36, b=.04); [cyl((.36 * math.cos(a), .36 * math.sin(a), .4), .026, .7, "#2f7147") for a in (k * .42 for k in range(15))]
    cyl((0, 0, .82), .42, .1, "#2f7147", b=.04); lathe([(0, .26), (.24, .2), (.36, .04), (0, 0)], lambda z: "#3f8f5c", p=(0, 0, .86)); box((0, -.36, .5), (.2, .04, .2), WHT, .03)


def bush():
    q = random.Random(4)
    for x, z, r, c in ((-.62, .46, .56, "#3f9a4a"), (.62, .44, .56, "#3f9a4a"), (0, .74, .66, "#4fb65a"), (-.3, .34, .5, "#58bf62"), (.34, .34, .5, "#4fb65a")):
        sph((x, -.1 if r < .53 else .06, z), (r, r * .8, r * .9), c)
    for k in range(9):
        a = k * 2.4
        x, z = .74 * math.cos(a) * q.uniform(.4, 1), .56 + .4 * math.sin(a)
        sph((x, -.62 + abs(x) * .16, z), .075, "#ff8fbd" if k % 3 else "#ffe27a", seg=16)


def seaweed():
    for x, h, c, d in ((-.3, 1.0, "#3fa05a", .16), (0, 1.5, "#2f8f4c", -.18), (.3, 1.1, "#56b56a", .14)):
        tube([(x, 0, 0), (x + d, 0, h * .34), (x - d, 0, h * .68), (x + d * .5, 0, h)], .1, c, taper=[1.2, 1.1, .9, .2])


def slide():
    r, b, y = "#ef4a43", "#3b86ef", "#ffc21f"
    for d in (-.26, .26):
        tube([(-1.0, d, 0), (-.96, d, 2.7)], .07, b); tube([(-.3, d, 0), (-.34, d, 2.3)], .07, b)
    [tube([(-.98, -.26, z), (-.98, .26, z)], .045, b) for z in (.4, .8, 1.2, 1.6, 2.0)]; [tube([(-1.0 + .02 * k, -.28, .3 + k * .42), (-.32, -.28, .3 + k * .42)], .04, b) for k in range(5)]
    box((-.64, 0, 2.3), (.86, .7, .12), r, .04); poly((-.64, 0, 3.0), [(-.6, 0), (.6, 0), (0, .56)], .8, r, b=.05); [tube([(-.64 + t * .4, d, 2.3), (-.64 + t * .4, d, 3.04)], .045, b) for t in (-1, 1) for d in (-.3, .3)]
    pts = [(-.24, 0, 2.3), (.3, 0, 1.9), (.9, 0, 1.06), (1.4, 0, .44), (2.0, 0, .2)]
    o = tube(pts, .26, y); o.scale = (1, 1.1, 1)
    [tube([(x, d, z + .2) for x, _, z in pts], .06, "#ffdf70") for d in (-.28, .28)]


def swings():
    r = "#ef4a43"
    for t in (-1, 1):
        for d in (-.5, .5):
            tube([(t * 1.7, d, 0), (t * 1.36, 0, 2.7)], .08, r)
    tube([(-1.5, 0, 2.7), (1.5, 0, 2.7)], .09, r); [sph((t * 1.5, 0, 2.7), .14, "#ffc21f", seg=24) for t in (-1, 1)]
    for x, c, y in ((-.62, "#3b86ef", -.16), (.62, "#ffc21f", .12)):
        [tube([(x + t * .24, 0, 2.66), (x + t * .24, y, .74)], .022, "#8f9fbd") for t in (-1, 1)]; box((x, y, .72), (.66, .3, .1), c, .04)


def tent():
    g = "#3f9e57"
    poly((0, 0, .06), [(-1.86, 0), (1.86, 0), (0, 2.36)], 1.9, g, b=.08); poly((0, -.98, .06), [(-.6, 0), (.6, 0), (0, 1.6)], .06, "#24462f", b=.02)
    for t in (-1, 1):
        poly((t * .46, -1.04, .06), [(t * .26, 0), (t * -.1, 0), (t * -.46, 1.6)][::t], .06, "#8fd39b", b=.02); tube([(t * 1.7, -.9, .3), (t * 2.2, -1.1, 0)], .03, "#c9b38a")


def rocks_in(c, seed):
    return lambda: (rock_at(0, 0, .8, c, seed), rock_at(.86, 0, .42, c, seed + 1), sph((-.84, -.3, .1), (.2, .16, .12), c, seg=24))


def picket(c):
    def draw():
        for k in range(4):
            x = -1.2 + k * .8
            box((x, -.04, .5), (.24, .1, .96), c, .03); poly((x, -.04, .97), [(-.12, 0), (.12, 0), (0, .16)], .1, c, b=.01)
        [box((0, .05, z), (3.2, .08, .16), c, .001) for z in (.34, .74)]
    return draw


TREES = ("#4fb65a", "#46a94f", "#5cc266")
SMALL = [("bench", bench), ("lamp", lamp), ("bin", bin_), ("bush", bush), ("tree", T.tree_), ("cloud", lambda: T.cloud_(c="#ffffff")), ("slide", slide), ("swings", swings), ("tent", tent), ("seaweed", seaweed),
         ("rock-0", rocks_in("#a3a7b4", 1)), ("rock-1", rocks_in("#cbb083", 4)), ("rock-2", rocks_in("#dfeaf4", 7)), ("rock-3", rocks_in("#7f8a9c", 10)),
         ("fence-0", picket("#fbf5ea")), ("fence-1", picket("#a06a40")), ("fence-2", picket("#ff9a3c"))]


# ---- tall
def front(w, h, wall, roof, peak, seed):
    def draw():
        q = random.Random(seed)
        W, H = w / 30, h / 30
        box((0, .5, H / 2), (W, 1.2, H), wall, .05); box((0, .46, .12), (W + .08, 1.24, .24), "#cbbfae", .04)
        if peak:
            poly((0, .5, H - .04), [(-W / 2 - .24, 0), (W / 2 + .24, 0), (0, H * .36)], 1.36, roof, b=.05); cyl((0, -.2, H + H * .13), .24, .06, "#fff6d8", (90, 0, 0)); box((W * .26, .7, H + H * .26), (.34, .34, .8), "#b86a50", .04)
        else:
            box((0, .46, H + .12), (W + .3, 1.4, .34), roof, .05); box((0, .6, H + .4), (W * .5, .8, .3), roof, .05)
        n, m = max(2, int(w // 34)), max(1, int((h - 46) // 38))
        for i in range(n):
            for j in range(m):
                x, z = W / n * (i + .5) - W / 2, H - .82 - j * 1.27
                box((x, -.1, z), (.74, .08, .92), WHT, .03); box((x, -.13, z), (.6, .08, .78), mat("#ffe9a0", .2, .5, .5) if q.random() < .35 else mat("#8fd0ff", .1, .9), .02); box((x, -.17, z), (.05, .04, .78), WHT, .01); box((x, -.17, z), (.6, .04, .05), WHT, .01)
                if q.random() < .4:
                    box((x, -.22, z - .5), (.76, .2, .16), "#8a5a38", .03); [sph((x + d, -.26, z - .38), .1, c_, seg=16) for d, c_ in ((-.24, "#ff5a7a"), (0, "#ffd24d"), (.24, "#ff8fbd"))]
        box((0, -.12, .56), (.86, .1, 1.12), WHT, .03); box((0, -.16, .54), (.72, .1, 1.06), "#8a4a2f", .04); sph((.22, -.24, .54), .05, "#ffd24d", seg=16)
        c = q.choice(("#ef4a43", "#3b86ef"))
        for k in range(6):
            box((-.85 + k * .34, -.36, 1.4), (.34, .62, .1), WHT if k % 2 else c, .02, (28, 0, 0))
    return draw


def kelp(seed, c, d):
    def draw():
        q = random.Random(seed)
        pts = [(.3 * math.sin(k * 1.3 + seed), 0, k) for k in range(9)]
        tube(pts, .12, c, taper=[1.2, 1.1, 1, 1, 1, .9, .8, .6, .2])
        for k in range(1, 9):
            x, _, z = pts[k]
            t = 1 if k % 2 else -1
            sph((x + t * .44, -.06, z - .1), (.46, .1, .19), d if k % 3 else c, (0, t * q.uniform(-34, -14), 0), seg=28)
    return draw


def stall(c):
    def draw():
        W = 168 / 30
        for x in (-W / 2 + .24, W / 2 - .24):
            cyl((x, .5, 2.7), .11, 5.4, "#a06a40"); cyl((x, -.5, 2.7), .11, 5.4, "#a06a40")
        for k in range(8):
            x = -W / 2 + W / 8 * (k + .5)
            box((x, -.1, 5.62), (W / 8, 1.9, .12), WHT if k % 2 else c, .03, (20, 0, 0)); sph((x, -1.02, 5.2), (W / 16, .1, .26), WHT if k % 2 else c, seg=28)
        box((0, .3, 2.98), (W - .5, .9, .34), "#b0743f", .05); box((0, 0, .5), (W, 1.2, 1.0), WOOD, .06); [box((x, -.62, .5), (.05, .03, .92), "#a06a40", .01) for x in (-2.1, -1.4, -.7, 0, .7, 1.4, 2.1)]
        for z, y, n in ((3.44, .2, 5), (1.12, -.3, 6)):
            for k in range(n):
                x = -W / 2 + .3 + (W - .6) / n * (k + .5)
                box((x, y, z), ((W - .8) / n, .7, .52), "#e3b57c", .04); [box((x, y - .36, z + d), ((W - .84) / n, .04, .06), "#b98850", .01) for d in (-.1, .1)]
        box((0, .5, 1.98), (W - .6, .08, 1.8), mat("#7a5236", .7, 0), .02)
    return draw


COLOURS = ("#ff7a7a", "#ffcf4a", "#7ac7ff", "#4bb36a", "#ff7ab0", "#c27aff")
HOMES = ((110, 190, "#f2c9a0", "#b0563c", True), (100, 230, "#cfe0f0", "#5d7a99", False), (90, 170, "#f6e3a8", "#c9792f", True), (100, 210, "#e0c9e8", "#7a5a8a", False), (100, 180, "#c9e8cf", "#4f8a5f", True))


def terminal():
    """A third of the airport's front: three stand side by side."""
    W = 500 / 90
    box((0, .5, 1.9), (W, 1.2, 3.8), "#eef3fa", .001); box((0, .4, 3.9), (W, 1.7, .34), "#5f7fae", .001); box((0, .3, 2.6), (W, 1.0, 1.1), mat("#8fd0ff", .08, .9), .001)
    [box((x, -.24, 2.6), (.1, .1, 1.1), WHT, .02) for x in (-2.2, -1.1, 0, 1.1, 2.2)]; box((0, -.2, 1.9), (W, .14, .16), "#ffc21f", .001)
    box((0, -.14, .76), (1.9, .12, 1.52), "#5f7fae", .04); [box((x, -.22, .72), (.78, .06, 1.3), mat("#bfe6ff", .08, .9), .03) for x in (-.44, .44)]
    [box((x, -.14, .86), (1.2, .1, .8), mat("#8fd0ff", .08, .9), .04) for x in (-1.9, 1.9)]


TALL = [("building-%d" % n, front(*h, n + 3)) for n, h in enumerate(HOMES)] + [("kelp-0", kelp(1, "#3fa058", "#56b56a")), ("kelp-1", kelp(5, "#2f8a4a", "#3fa058"))] + [("stall-%d" % n, stall(c)) for n, c in enumerate(COLOURS)] + [("terminal", terminal)]


# ---- wide
def hedge():
    q = random.Random(2)
    box((0, 0, .56), (6.2, .8, 1.0), "#3f9a4a", .3)
    for k in range(120):
        x, z = q.uniform(-3.0, 3.0), q.uniform(.12, 1.06)
        sph((x, -.4, z) if z < .9 else (x, q.uniform(-.34, .2), 1.04), q.uniform(.16, .26), ("#4fb65a", "#46a94f", "#5cc266")[k % 3], seg=16)


def bed(n, m, seed):
    """A bed of flowers, seen from above."""
    def draw():
        q = random.Random(seed)
        W, H = n * .54 + .3, m * .54 + .3
        with at(0, 0, 0, rx=42):
            for y in (-H / 2, H / 2):
                box((0, y, .1), (W + .3, .26, .36), "#c9745a", .06)
            for x in (-W / 2, W / 2):
                box((x, 0, .1), (.26, H, .36), "#c9745a", .06)
            box((0, 0, .02), (W, H, .22), mat("#7a5236", .9, 0), .03)
            for i in range(n):
                for j in range(m):
                    x, y = (i + .5) * .54 - n * .27 + q.uniform(-.05, .05), (j + .5) * .54 - m * .27 + q.uniform(-.05, .05)
                    c = q.choice(("#ff5a7a", "#ffd24d", "#b07aff", "#ff9a3c", "#ffffff"))
                    sph((x, y, .2), (.2, .18, .1), "#4fb65a", seg=16); [sph((x + .12 * math.cos(a), y + .12 * math.sin(a), .42), (.1, .1, .07), c, seg=16) for a in (k * 1.257 for k in range(5))]; sph((x, y, .46), .07, "#fff0a0" if c != "#ffd24d" else "#ff9a3c", seg=16)
    return draw


def reef(seed, n):
    def draw():
        q = random.Random(seed)
        cols = ("#ff6f86", "#ffa53a", "#b36af2", "#ff86bd", "#ffcf4a", "#4fcabb")
        deep = ("#d94e66", "#db8420", "#8f48cc", "#d95f98", "#d9a92a", "#2fa396")
        top = lambda x: 1.35 * math.cos(x / (n * .62) * 1.2)                 # a mound: high in the middle
        for k in range(n * 3):
            x = q.uniform(-n * .58, n * .58)
            z = q.uniform(.1, .8) * max(.3, top(x))
            sph((x, .3 - z * .1, z), (q.uniform(.5, .8), .5, q.uniform(.36, .56)), ("#8f8378", "#a3968a", "#7f756b")[k % 3], (0, q.uniform(-18, 18), 0))
        for k in range(n):
            x = (k - (n - 1) / 2) * 1.04 + q.uniform(-.14, .14)
            z, h, c = max(.3, top(x)) * .84, q.uniform(1.0, 1.7), cols[(k * 2 + seed) % 6]
            tube([(x, .1, z), (x + .06, .1, z + h)], .13, c, taper=[1.2, .8]); [tube([(x, .1, z + h * f), (x + t * h * .3, .06, z + h * (f + .32))], .11, c, taper=[1.1, .8]) for f, t in ((.16, -1), (.36, 1), (.56, -1))]
            [sph(p, .13, c, seg=16) for p in ((x + .06, .1, z + h), (x - h * .3, .06, z + h * .48), (x + h * .3, .06, z + h * .68), (x - h * .3, .06, z + h * .88))]
        for k in range(n):
            x, r, c = (k - (n - 1) / 2) * 1.08 + q.uniform(-.2, .2), q.uniform(.26, .46), (k * 3 + seed + 1) % 6
            z = r * .7 + q.uniform(0, .4) * max(0, top(x))
            if k % 3 == 2:                                                   # a fan
                for a in range(-60, 61, 24):
                    sph((x + math.sin(math.radians(a)) * r, -.5, z + math.cos(math.radians(a)) * r), (.09, .08, r * .8), cols[c], (0, a, 0), seg=20)
            else:                                                            # a round one, all furrows
                sph((x, -.44, z), r, cols[c], seg=48); [tor((x, -.44, z), r * .97, .035, deep[c], (90, 0, a)) for a in (0, 45, 90, 135)]
    return draw


def wreck():
    d, w = "#6b4a33", "#8a6244"
    with at(0, 0, .1, ry=7):
        poly((0, 0, 0), [(-4.0, 2.0), (3.6, 1.6), (3.0, 0), (-3.4, -.1)], 1.5, d, b=.14)
        for k in range(4):
            tube([(-3.9 + k * .14, -.8, 1.74 - k * .46), (3.5 - k * .16, -.8, 1.4 - k * .4)], .07, w)
        for x in (-1.6, -.2, 1.2):
            tor((x, -.82, .9), .3, .07, "#c9a25a", (90, 0, 0)); cyl((x, -.78, .9), .27, .1, "#1f3f52", (90, 0, 0))
        tube([(-.4, 0, 1.6), (-1.3, 0, 5.0)], .16, w, taper=[1.2, .8]); tube([(-2.0, -.1, 4.0), (.4, -.1, 4.36)], .1, w)
        poly((-.8, -.2, 3.2), [(-.7, .7), (.9, .94), (.6, .1), (.24, .3), (-.1, -.3), (-.5, .1)], .06, "#efe6cf", b=.02); tube([(-1.3, -.1, 4.9), (-3.9, -.1, 2.0)], .03, "#c9b38a"); tube([(-1.3, -.1, 4.9), (3.4, -.1, 1.6)], .03, "#c9b38a")
    for x, h in ((-3.3, 1.2), (-2.9, .8), (2.8, 1.0), (3.3, 1.4)):
        tube([(x, -.9, 0), (x + .14, -.9, h * .5), (x - .06, -.9, h)], .1, "#3f9e57", taper=[1.2, 1, .2])


def shelf():
    """Half of a long shelf: two stand side by side, so its ends are cut straight."""
    W = 256 / 30
    box((0, 0, .9), (W, 1.3, .3), "#c98a4f", .001); box((0, -.66, .9), (W, .06, .34), "#e0a868", .001); box((0, .6, .5), (W, .12, .9), "#b0743f", .001)
    for x in (-W / 4, W / 4):
        box((x, .1, .5), (.24, .9, .5), "#a06a40", .05); poly((x, 0, 0), [(-.12, .3), (.12, .3), (.12, 0), (-.12, 0)], .5, "#a06a40", b=.03)


def window():
    box((0, .3, 2.4), (5.2, .3, 4.0), WHT, .1); box((0, .16, 2.4), (4.7, .1, 3.5), mat("#8fd0ff", .1, .9, .25), .02)
    for x, z, r in ((-1.3, 3.1, .34), (-.9, 3.2, .42), (-.5, 3.08, .3), (.9, 1.9, .3), (1.3, 1.98, .38), (1.7, 1.88, .28)):
        sph((x, .1, z), (r, .06, r * .8), WHT, seg=28)
    sph((1.5, .1, 3.3), (.44, .06, .44), "#ffd23e", seg=32)
    box((0, .04, 2.4), (.16, .16, 3.6), WHT, .03); box((0, .06, 2.4), (4.8, .16, .16), WHT, .03); box((0, -.1, .34), (5.7, .8, .24), WHT, .06)
    cyl((0, -.16, 4.8), .08, 6.8, "#a06a40", (0, 90, 0)); [sph((t * 3.44, -.16, 4.8), .17, "#ffc21f", seg=24) for t in (-1, 1)]
    for t in (-1, 1):
        for k in range(5):
            x = t * (3.1 - k * .27)
            tube([(x, -.2, 4.76), (x + t * .04, -.24, 2.9), (t * (2.92 - k * .06), -.24, 1.9), (x + t * .1, -.2, .5)], .17, "#ff8f6b" if k % 2 else "#ff7a5c", taper=[1, 1, .7, 1.1])
        tor((t * 2.8, -.24, 1.9), .27, .07, "#ffc21f", (0, 0, 0))


WIDE = [("hedge", hedge), ("bed-0", bed(8, 6, 1)), ("bed-1", bed(18, 4, 2)), ("reef-0", reef(3, 6)), ("reef-1", reef(8, 5)), ("wreck", wreck), ("shelf", shelf), ("window", window)]


for _n, _l in (("ss-small", SMALL), ("ss-tall", TALL), ("ss-wide", WIDE)):
    assert [k for k, _ in _l] == ORDER[_n].split(), _n


def show(make):
    T.more(); look(z=1.6, lens=110, floor=False, y=2.6); make(); fit(.02)


@A.toy(256, 256, len(SMALL), 6)
def t_ss_small(i):
    show(SMALL[i][1])


@A.toy(640, 640, len(TALL), 5)
def t_ss_tall(i):
    show(TALL[i][1])


@A.toy(640, 640, len(WIDE), 3)
def t_ss_wide(i):
    show(WIDE[i][1])


if __name__ == "__main__":
    A.main()
