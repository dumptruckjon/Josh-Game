#!/usr/bin/env python3.11
"""Gobble's own things (scripts/hole-render.js): his googly eyes and everything he wears,
modelled in the same workshop as the rest (tools/toy-art.py).

    python3 tools/gob-art.py gobble --out assets/toys     (--draft to look, --only 4,9, --redo 4)

One sheet. First the eye, an icy eye, the pupil, the propeller's blades, an eye smiling shut, an eye blinking,
a heart and a gold star (HoleRender.FACE names them); then every hat,
bow and mask in the order HoleRender.wardrobe() gives them (a kind and its colors, once each);
then who lives in a place (HoleRender.LOCALS).

There is no perspective, and every picture has the same frame: 3.2 units across, from 1 unit
below the middle line to 2.2 above it. For a hat a unit is half the hat's own width, x = 0 is
the middle of his face and z = 0 the line the hat sits on, so the page can put it exactly
where it always drew one. What a unit is for the others is said beside each (UNIT in
hole-render.js holds the same numbers).
"""
import importlib.util, json, math, os, random, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("seek_people", os.path.join(HERE, "seek-people.py"))
P = importlib.util.module_from_spec(_s)
_s.loader.exec_module(P)
T, A = P.T, P.A
for _n in "mat sph box cyl tor tube lathe poly star at INK WHT".split():
    globals()[_n] = getattr(T, _n)
J = A.J
A.TOYS.clear()
GOLD, STEEL = "#ffc93c", "#c3ccd8"
EL = 11                                          # degrees above him
FLAT = .55                                       # a hat is this deep for its width


def shade(c, k):
    v = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(x + (255 - x) * k if k > 0 else x * (1 + k)))) for x in v)


def dome(rx, h, c, z=0, lip=.0):
    """A round crown rx wide each way and h high, open below. c: a color or colour(z)."""
    return lathe([(rx + lip, z), (rx, z + h * .12), (rx * .95, z + h * .38), (rx * .78, z + h * .68), (rx * .46, z + h * .92), (0, z + h)], c if callable(c) else (lambda _z: c), n=96, fine=8)


def over(rx, h, a, r, c, z=0, t0=0.0, t1=1.0, n=18):
    """A cord over a dome like the one above, along the direction a (degrees; 0 is to us)."""
    q = [(rx, 0), (rx, h * .12), (rx * .95, h * .38), (rx * .78, h * .68), (rx * .46, h * .92), (0, h)]
    side = lambda s: [(u * s, v) for u, v in q]
    prof = side(1) + side(-1)[::-1][1:]
    m = len(prof) - 1
    pts = []
    for k in range(n + 1):
        t = (t0 + (t1 - t0) * k / n) * m
        i = min(m - 1, int(t))
        f = t - i
        u, v = prof[i][0] * (1 - f) + prof[i + 1][0] * f, prof[i][1] * (1 - f) + prof[i + 1][1] * f
        pts.append((u * math.sin(math.radians(a)), -u * math.cos(math.radians(a)), z + v))
    return tube(pts, r, c)


def loft(rings, c, n=72):
    """A skin over rings (x, z, radius): a cone that bends."""
    import bpy
    vs = [(x + r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for x, z, r in rings for k in range(n)]
    me = bpy.data.meshes.new("w")
    me.from_pydata(vs, [], [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(rings) - 1) for k in range(n)])
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    return J._fin(J._obj(me, (0, 0, 0)), c)


def brim(r, c, z=0, t=.09, dip=0.0, inner=.5):
    """A flat round brim; dip lets its edge hang."""
    return lathe([(inner, z + t / 2), (r * .7, z + t / 2 - dip * .3), (r * .97, z + t / 2 - dip), (r, z - dip), (r * .97, z - t / 2 - dip), (r * .7, z - t / 2 - dip * .3), (inner, z - t / 2)], lambda _z: c, n=96, fine=6)


def ring(r, h, c, z=0, out=.05):
    """A band round a crown."""
    return lathe([(r, z), (r + out, z + h * .16), (r + out, z + h * .84), (r, z + h)], lambda _z: c, n=96, fine=6)


def front(x, z, r):
    """How far to us the round front of something r wide is, at x."""
    return -math.sqrt(max(0, r * r - x * x)) - .02


# ---- his eyes
def eyeball(c="#ffffff"):
    sph((0, 0, .6), (1.36, 1.2, 1.5), mat(c, .12, .9), seg=96)


def pupil():
    sph((0, 0, .6), (1.3, .5, 1.3), mat("#170f28", .22, .5), seg=96); sph((-.44, -.62, 1.12), (.4, .1, .4), mat(WHT, emit=1.2), seg=48); sph((.46, -.6, .14), (.17, .06, .17), mat(WHT, emit=.8), seg=32)


def blade(c="#ff5e7e"):
    """Seen from the front; the page makes it narrow and wide again, and it turns."""
    for t in (-1, 1):
        with at(0, 0, .6, rx=24 * t):
            sph((t * .78, 0, 0), (.74, .1, .2), mat("#ffffff", .2, .8), seg=48)


def lid(c, up):
    """An eye shut: a smile's curve (up) after a bite, a blink's the other way."""
    sph((0, 0, .6), (1.36, 1.2, 1.5), mat(c, .3, .6), seg=96)
    q = []
    for k in range(21):
        a = math.radians(-80 + 160 * k / 20)
        x, z = .84 * math.sin(a), .74 * math.cos(a) - .34 if up else .3 - .4 * math.cos(a)
        q.append((x, -1.2 * math.sqrt(max(0, 1 - (x / 1.36) ** 2 - (z / 1.5) ** 2)) - .03, .6 + z))
    tube(q, .13, "#24123f")


def pillow(out, mid, c, d, flat=False):
    """An outline (x, z) puffed up toward us round its middle; flat: one slope a side, like a cut star."""
    import bpy
    n, m = len(out), 2 if flat else 16
    vs, fs = [], []
    for i in range(m + 1):
        t = i / m * (1 if flat else math.pi / 2)
        k, y = (1 - t, t) if flat else (math.cos(t), math.sin(t))
        vs += [(mid[0] + (x - mid[0]) * k, -d * y, mid[1] + (z - mid[1]) * k) for x, z in out]
    for i in range(m):
        fs += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    me = bpy.data.meshes.new("w")
    me.from_pydata(vs, [], fs)
    me.polygons.foreach_set("use_smooth", [not flat] * len(me.polygons))
    me.update()
    return J._fin(J._obj(me, (0, 0, 0)), c)


def heart():
    q = [(1.36 * math.sin(t) ** 3, .6 + 1.3 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 2.5) / 15) for t in [(k + .5) / 72 * 2 * math.pi for k in range(72)]]
    pillow(q, (0, .74), mat("#ff3864", .1, 1), .8); sph((-.62, -.66, 1.16), (.26, .06, .17), mat(WHT, emit=.9), (0, -34, 0), seg=32)


def treasure():
    q = [((1.42 if k % 2 == 0 else .72) * math.sin(k * math.pi / 5), .5 + (1.42 if k % 2 == 0 else .72) * math.cos(k * math.pi / 5)) for k in range(10)]
    poly((0, .1, 0), q[::-1], .2, "#f0a010", b=.04); pillow(q, (0, .5), mat("#ffc81e", .2, .8), .55, True)


# ---- what he wears: kind -> how to make it from its colors
def cap(c, b=None):
    dome(.98, .64, c); over(.99, .645, 0, .016, shade(c, -.3)); over(.99, .645, 62, .016, shade(c, -.3)); over(.99, .645, -62, .016, shade(c, -.3)); sph((0, 0, .65), (.11, .11, .07), shade(c, -.2))
    ring(.985, .1, shade(c, -.2), 0, .02)
    sph((.84, -.5, .02), (.6, .62, .07), shade(c, -.25), (0, 6, 0))
    if b:
        x, z = -.36, .3
        y = front(x, z, .93)
        if c == "#ffffff":                       # a doctor's: a red cross
            box((x, y, z), (.34, .1, .11), b, .02, (12, 0, -18)); box((x, y, z), (.11, .1, .34), b, .02, (12, 0, -18))
        elif b == "#ffd24d":
            star((x, y - .02, z), .21, GOLD, .1, (78, 0, -20), .52)
        else:
            sph((x, y, z), (.17, .08, .15), b, (0, 0, -20))


def straw(c, _=None):
    s = "#f4d488"
    brim(1.36, s, .02, .08, .05); dome(.76, .6, s, .04)
    for r, z in ((1.02, .05), (1.18, .03), (1.32, -.02)):
        tor((0, 0, z + .03), r, .02, "#dcb560")
    for z, r in ((.34, .72), (.45, .62), (.54, .46)):
        tor((0, 0, z), r, .018, "#dcb560")
    ring(.755, .17, c, .08, .05)
    with at(.7, -.42, .17):
        for a in (-1, 1):
            sph((.06, -.04, a * .07), (.13, .06, .08), shade(c, -.1), (0, a * 34, 0))


def hardhat(c, _=None):
    dome(.98, .76, c); over(1.0, .79, 0, .085, shade(c, .25), t0=.06, t1=.94)
    for a in (-34, 34):
        over(.99, .765, a, .05, shade(c, .12), t0=.08, t1=.92)
    brim(1.2, shade(c, -.08), .0, .09, .02, .8); sph((0, -.98, .3), (.2, .06, .14), WHT, (14, 0, 0))


def party(c, _=None):
    with at(0, 0, 0, ry=5):
        lathe([(.64, 0), (.5, .3), (.34, .64), (.18, .98), (.03, 1.28)], lambda z: "#ffd84d" if int((z + .12) / .2) % 2 else c, n=96, fine=16)
        q = random.Random(3)
        for k in range(16):
            a, z = k * 2.4, .1 + k * .066
            r = .64 - z * .48
            sph((r * math.sin(a), -r * math.cos(a), z), .035, WHT, seg=16)
        for k in range(26):
            a, b_ = q.uniform(0, 6.3), q.uniform(-1, 1)
            sph((.13 * math.cos(a) * math.sqrt(1 - b_ * b_), .13 * math.sin(a) * math.sqrt(1 - b_ * b_), 1.24 + .1 * b_), .085, WHT, seg=16)


def propeller(c, _=None):
    k = [c, "#ffd24d", "#5ec8ff", "#7be08a"]
    if c in ("#5ec8ff",):
        k = ["#ff5e7e", "#ffd24d", c, "#7be08a"]
    elif c == "#3fbf5f":
        k = [c, "#ffd24d", "#ff7a5c", "#5ec8ff"]
    # the panels: four spheres' worth of dome, each clipped to its quarter by being seen from the front
    import bpy
    for j in range(8):
        a0, a1 = -90 + j * 45 - 90, -90 + (j + 1) * 45 - 90
        vs, fs, m, n = [], [], 14, 8
        q = [(.92, 0), (.92, .08), (.87, .24), (.72, .42), (.43, .57), (.001, .62)]
        for i in range(m + 1):
            t = i / m * (len(q) - 1)
            u = min(len(q) - 2, int(t)); f = t - u
            r, z = q[u][0] * (1 - f) + q[u + 1][0] * f, q[u][1] * (1 - f) + q[u + 1][1] * f
            for h in range(n + 1):
                a = math.radians(a0 + (a1 - a0) * h / n)
                vs.append((r * math.cos(a), r * math.sin(a), z))
        for i in range(m):
            for h in range(n):
                p = i * (n + 1) + h
                fs.append((p, p + 1, p + n + 2, p + n + 1))
        me = bpy.data.meshes.new("w"); me.from_pydata(vs, [], fs); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.update()
        J._fin(J._obj(me, (0, 0, 0)), k[j % 4])
    ring(.92, .1, shade(c, -.2), -.02, .03); cyl((0, 0, .74), .04, .3, "#5b6478"); sph((0, 0, .62), (.1, .1, .05), "#5b6478")


def bobble(c, b=None):
    b = b or shade(c, .55)
    q = [(.92, 0), (.92, .1), (.87, .31), (.72, .56), (.43, .75), (.12, .82)]
    for i in range(15):
        t = i / 14 * 4.6
        u = min(4, int(t)); f = t - u
        r, z = q[u][0] * (1 - f) + q[u + 1][0] * f, q[u][1] * (1 - f) + q[u + 1][1] * f
        tor((0, 0, z), max(.05, r - .05), .062, b if i in (5, 6, 9) else c)
    for k in range(44):                          # the rolled band, knitted
        a = k / 44 * 2 * math.pi
        sph((.95 * math.sin(a), -.95 * math.cos(a), .02), (.07, .09, .17), b if b != c else shade(c, .5), (0, 0, math.degrees(a)), seg=20)
    w = random.Random(5)
    for k in range(50):
        a, g = w.uniform(0, 6.3), w.uniform(-1, 1)
        s = math.sqrt(1 - g * g)
        sph((.19 * math.cos(a) * s, .19 * math.sin(a) * s, .98 + .17 * g), .07, WHT, seg=14)


def bubble(c, _=None):                           # a unit is the glass's own radius; its middle on the line
    g = mat("#cfeaff", .02, 1, 0, 0, .16)
    lathe([(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(0, 90, 10)] + [(0, 1)], lambda _z: g, n=96, fine=4)
    tube([(.985 * math.cos(math.radians(a)), -.2, .985 * math.sin(math.radians(a))) for a in range(-2, 183, 8)], .03, mat("#f2fbff", .1, 1, .35))
    tube([(.8 * math.cos(math.radians(a)), -.5, .8 * math.sin(math.radians(a))) for a in range(112, 152, 6)], .045, mat(WHT, .1, 1, 1.1)); sph((.5, -.6, .6), (.05, .03, .05), mat(WHT, emit=1.1))
    lathe([(.98, -.1), (1.08, -.06), (1.08, .06), (.98, .1)], lambda _z: c, n=96, fine=8); [sph((x, front(x, 0, 1.06), 0), .045, shade(c, -.35), seg=16) for x in (-.8, -.4, 0, .4, .8)]
    cyl((0, 0, 1.08), .03, .22, "#7a8496"); sph((0, 0, 1.2), .075, "#ff5e7e")


def chef(_c=None, _=None):
    q = random.Random(2)
    for x, y, z, r in ((-.42, 0, .72, .42), (.42, 0, .72, .42), (0, -.1, .78, .47), (-.24, .3, .74, .42), (.26, .3, .74, .42), (-.2, -.34, .68, .36), (.24, -.34, .68, .36)):
        sph((x, y, z), (r, r, r * .9), "#fbfbff")
    for k in range(30):
        a = k / 30 * 2 * math.pi
        cyl((.68 * math.sin(a), -.68 * math.cos(a), .18), .078, .42, "#f1f1f8", v=20)
    ring(.72, .1, "#e3e3ee", -.05, .03)


def wizard(c, _=None):
    brim(1.18, shade(c, -.14), 0, .08, .03, .4)
    loft([(.02 + .46 * (t / 24) ** 2.2, t / 24 * 1.33, .6 * (1 - t / 24) ** .86 + .012) for t in range(25)], c); sph((.48, 0, 1.33), .035, c, seg=20)
    ring(.56, .14, GOLD, .04, .06); box((0, -.64, .11), (.2, .06, .2), "#fff0b0", .03)
    for x, z, r in ((-.16, .5, .13), (.2, .74, .1), (.16, .36, .08)):
        star((x, -.62 + z * .3, z), r, mat("#ffe36e", .3, .4, .35), .05, (74, 0, 0))


def knight(c, _=None):
    m = mat("#c6d0de", .16, .6, 0, .75)
    dome(.95, .8, m); over(.96, .81, 0, .07, mat("#eef3fa", .14, .6, 0, .6), t0=.05, t1=.95); ring(.95, .17, mat("#93a0b4", .2, .6, 0, .7), -.02, .05)
    [sph((x, front(x, 0, 1.0), .065), .036, mat(GOLD, .2, .6, 0, .6), seg=16) for x in (-.8, -.54, -.27, .27, .54, .8)]
    for k in range(9):                           # the plume, sweeping back
        t = k / 8
        sph((.1 - t * .86, 0, .86 + math.sin(t * 2.6) * .42), (.17 - t * .07, .12, .2 - t * .09), c if k % 2 else shade(c, .12), (0, -50 * t, 0))


def tophat(c, b=None):
    brim(1.04, shade(c, -.2), 0, .08, -.03, .3); lathe([(.6, 0), (.59, .5), (.63, 1.18), (.62, 1.23), (.56, 1.25), (0, 1.25)], lambda _z: c, n=96, fine=8)
    ring(.6, .2, b or GOLD, .12, .05); tor((0, 0, 1.22), .6, .03, shade(c, .2)); box((-.34, -.6, .22), (.2, .08, .24), WHT if (b or GOLD) == GOLD else GOLD, .03, (0, 0, -30))


def explorer(c, _=None):
    dome(.88, .7, c); [over(.885, .705, a, .02, shade(c, -.22)) for a in (0, 60, -60)]
    brim(1.3, shade(c, -.05), .02, .09, .13, .7); ring(.88, .15, shade(c, -.42), .06, .04); sph((0, 0, .72), (.12, .12, .07), shade(c, -.25)); box((.3, front(.3, 0, .94), .135), (.16, .06, .2), GOLD, .03, (0, 0, 18))


def pirate(c, _=None):
    out = [(-1.22, .02), (-1.14, .5), (-.86, .84), (-.48, .84), (0, .98), (.48, .84), (.86, .84), (1.14, .5), (1.22, .02), (.6, -.06), (0, -.09), (-.6, -.06)]
    sm = []
    for i in range(len(out)):                    # rounded
        p0, p1, p2, p3 = (out[(i + d) % len(out)] for d in (-1, 0, 1, 2))
        for k in range(6):
            t = k / 6
            sm.append(tuple(.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    sm = sm[::-1]
    poly((0, .3, 0), [(x * .92, z * 1.0) for x, z in sm], .5, shade(c, -.2), b=.14); poly((0, -.24, 0), sm, .34, c, b=.13)
    tube([(x * .985, -.44, z * .97) for x, z in sm] + [(sm[0][0] * .985, -.44, sm[0][1] * .97)], .035, GOLD)
    for s in (-1, 1):
        tube([(-.32 * s, -.46, .26), (.32 * s, -.46, .6)], .045, WHT); [sph((d * .33 * s, -.46, .43 + d * .18 + e), .058, WHT, seg=20) for d in (-1, 1) for e in (-.04, .04)]
    sph((0, -.5, .5), (.2, .12, .19), WHT); box((0, -.5, .36), (.2, .16, .12), WHT, .04); [sph((t * .08, -.62, .49), (.055, .03, .06), c, seg=20) for t in (-1, 1)]


def halo(c, _=None):                             # a unit is the ring's half width; its middle on the line
    tor((0, 0, 0), .93, .1, mat(c, .15, .8, .55))


def flower(c, _=None):                           # a unit is .7 of an eye; its middle in the middle of the picture
  with at(0, 0, .6):
    for k in range(7):
        a = k / 7 * 2 * math.pi
        sph((.74 * math.sin(a), 0, .74 * math.cos(a)), (.4, .16, .6), c if c != "#ffffff" else "#fbfbff", (0, math.degrees(a), 0))
        sph((.5 * math.sin(a), -.13, .5 * math.cos(a)), (.1, .05, .3), shade(c, -.14), (0, math.degrees(a), 0), seg=24)
    sph((0, -.16, 0), (.42, .24, .42), "#ffc93c"); [sph((.24 * math.cos(k * 1.05), -.36, .24 * math.sin(k * 1.05)), .06, "#f0a020", seg=16) for k in range(6)]


def bow(c, _=None):                              # a unit is .85 of an eye; its middle in the middle of the picture
  with at(0, 0, .6):
    for t in (-1, 1):
        poly((0, 0, 0), [(t * x, z) for x, z in ((.06, .12), (.5, .66), (1.1, .8), (1.4, .5), (1.44, 0), (1.4, -.5), (1.1, -.8), (.5, -.66), (.06, -.12))][::t], .3, c, b=.13)
        poly((t * .86, -.13, 0), [(t * x, z) for x, z in ((-.42, .1), (.2, .36), (.3, 0), (.2, -.36), (-.42, -.1))][::t], .12, shade(c, -.2), b=.05)
        [tube([(t * .24, -.2, z * .4), (t * .66, -.22, z)], .03, shade(c, -.14), taper=[1, .3]) for z in (.3, -.3)]
    sph((0, -.14, 0), (.27, .24, .33), shade(c, -.08))


def headphones(c, _=None):                       # a unit is the band's own radius; his eyes on the line
    tube([(math.cos(math.radians(a)), .1, math.sin(math.radians(a))) for a in range(6, 175, 8)], .075, "#3a3550"); tube([(.93 * math.cos(math.radians(a)), .02, .93 * math.sin(math.radians(a))) for a in range(40, 141, 10)], .09, shade(c, .2))
    for t in (-1, 1):
        cyl((t * .98, -.05, 0), .3, .2, c, (0, 90, 0), b=.07); cyl((t * .86, -.05, 0), .27, .16, "#3a3550", (0, 90, 0), b=.07); cyl((t * 1.09, -.05, 0), .17, .06, shade(c, .45), (0, 90, 0), b=.02)


def mask(c, w):                                  # a unit is half the mask's width; his eyes on the line
    e, sp = 1 / 3.656, 1.556 / 3.656
    q = lambda p0, p1, p2: [tuple((1 - t) ** 2 * p0[j] + 2 * t * (1 - t) * p1[j] + t * t * p2[j] for j in (0, 1)) for t in [k / 12 for k in range(12)]]
    top, bot, mid = 1.68 * e, -1.6 * e, .2 * e
    out = q((-1, mid), (-.86, top), (-sp * .45, top - .12 * e)) + q((-sp * .45, top - .12 * e), (0, top - .6 * e), (sp * .45, top - .12 * e)) + q((sp * .45, top - .12 * e), (.86, top), (1, mid)) + \
        q((1, mid), (.9, bot), (sp * .4, bot + .1 * e)) + q((sp * .4, bot + .1 * e), (0, bot + .75 * e), (-sp * .4, bot + .1 * e)) + q((-sp * .4, bot + .1 * e), (-.9, bot), (-1, mid))
    poly((0, 0, 0), out[::-1], .24, c, b=.09)

    def inside(x, z, m=.045):
        ok = False
        for i in range(len(out)):
            (x0, z0), (x1, z1) = out[i], out[i - 1]
            if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0:
                ok = not ok
            d = max(1e-9, (x1 - x0) ** 2 + (z1 - z0) ** 2)
            t = max(0, min(1, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / d))
            if math.hypot(x - x0 - t * (x1 - x0), z - z0 - t * (z1 - z0)) < m:
                return False
        return ok

    def line(pts):
        run = []
        for p in pts + [None]:
            if p and inside(*p):
                run.append((p[0], -.125, p[1]))
            else:
                if len(run) > 2:
                    tube(run, .013, w)
                run = []
    if w:
        for s in (-1, 1):
            side = lambda x: x * s > -.004       # each web stays on its own half
            for k in range(10):
                a = k / 10 * 2 * math.pi + .16
                line([(s * sp + math.cos(a) * e * r / 8, math.sin(a) * e * r / 8) if side(s * sp + math.cos(a) * e * r / 8) else (9, 9) for r in range(8, 27)])
            for r in (1.42, 1.98):
                line([(s * sp + math.cos(t / 40 * 6.283) * e * r, math.sin(t / 40 * 6.283) * e * r * 1.05) if side(s * sp + math.cos(t / 40 * 6.283) * e * r) else (9, 9) for t in range(41)])


def king(x, y, z, s, c, r):
    """The strokes of the character on a tiger's brow."""
    for j, k in ((1, 1), (0, .9), (-1, 1.15)):
        tube([(x - s * k, y, z + j * s * .7), (x, y - .03, z + j * s * .7), (x + s * k, y, z + j * s * .7)], r, c)
    tube([(x, y - .03, z + s * .7), (x, y - .03, z - s * .7)], r, c)


def tiger(c, b=None):
    k = "#2a1a0e"
    for t in (-1, 1):
        sph((t * .68, .1, .66), (.25, .14, .25), c); sph((t * .68, -.02, .66), (.14, .06, .14), "#ffe3b8")
    dome(.94, .74, c)
    for t in (-1, 1):
        for z, l in ((.2, .3), (.36, .26), (.5, .2)):
            x0, x1 = t * (.9 - z * .34), t * (.9 - z * .34 - l)
            r = .95 * math.cos(min(1.4, z * 1.35))
            tube([(x0, front(x0, 0, max(abs(x0) + .02, r)), z + .02), (x1, front(x1, 0, max(abs(x1) + .02, r)) - .01, z)], .036, k, taper=[1.2, .4])
    with at(0, -.86, .42, rx=-28):
        king(0, 0, 0, .2, k, .036)
    ring(.94, .2, b or "#d62828", -.07, .07); [sph((x, front(x, 0, 1.03), .03), .04, GOLD, seg=16) for x in (-.7, -.35, 0, .35, .7)]


def pandaears(c, _=None):
    for t in (-1, 1):
        sph((t * .78, 0, .1), (.4, .24, .4), mat("#2b2b34", .7, .1)); sph((t * .78, -.2, .1), (.22, .08, .22), mat("#565664", .8, 0))


def douli(c, _=None):
    lathe([(1.45, -.1), (1.0, .1), (.5, .36), (.12, .56), (0, .6)], lambda _z: c, n=96, fine=8); tor((0, 0, -.1), 1.43, .035, shade(c, -.28))
    for k in range(24):
        a = k / 24 * 2 * math.pi
        tube([(.08 * math.sin(a), -.08 * math.cos(a), .585), (.5 * math.sin(a), -.5 * math.cos(a), .37), (1.0 * math.sin(a), -1.0 * math.cos(a), .11), (1.43 * math.sin(a), -1.43 * math.cos(a), -.09)], .014, shade(c, -.22))
    for r, z in ((.5, .37), (.84, .19), (1.16, .03)):
        tor((0, 0, z), r, .02, shade(c, -.3))


def rabbit(c, b=None):
    for t in (-1, 1):
        with at(t * .38, 0, .04, ry=t * 10):
            sph((0, 0, .62), (.24, .15, .72), "#fbfbff"); sph((0, -.1, .6), (.12, .08, .52), b or "#ffb3c7")
    ring(.94, .12, "#ececf6", -.04, .03)


def circlet(c, _=None):
    m = mat(c, .16, .7, .1, .5)
    lathe([(.93, -.02), (.99, .02), (.99, .12), (.93, .16)], lambda _z: m, n=96, fine=8)
    for t in (-1, 1):
        tube([(t * .03, -.98, .1), (t * .04, -1.0, .34), (t * .16, -1.0, .47), (t * .34, -1.0, .42), (t * .36, -1.0, .26), (t * .24, -1.0, .2), (t * .18, -1.0, .28)], .05, m, taper=[1.1, 1.1, 1, 1, .9, .8, .5])


def fur(pts, r, c, seed):
    q = random.Random(seed)
    for x, y, z in pts:
        sph((x + q.uniform(-.02, .02), y, z + q.uniform(-.02, .02)), r * q.uniform(.85, 1.15), c if q.random() < .7 else shade(c, -.07), seg=16)


def earflap(c, b=None):
    b = b or "#f2e6d8"
    dome(.9, .8, c); over(.905, .805, 0, .02, shade(c, -.25))
    fur([(1.0 * math.sin(k / 60 * 6.283), -1.0 * math.cos(k / 60 * 6.283), z) for k in range(60) for z in (.02, .15)], .12, b, 3)
    for t in (-1, 1):
        fur([(t * (.92 + dx), -.5 + dy, -.06 - j * .1) for j in range(6) for dx in (-.12, 0, .12) for dy in (0, .16)], .11, b, 5 + t)
    star((0, -.86, .5), .17, "#e23636", .08, (66, 0, 0), .5)


def headband(c, _=None):
    lathe([(.95, -.1), (1.0, -.06), (1.0, .12), (.95, .16)], lambda _z: c, n=96, fine=8)
    for z0, l, d in ((.02, .44, .1), (-.06, .36, -.16)):
        tube([(.94, -.3, .03), (1.12, -.32, z0 + .1), (1.0 + l * .6, -.34, z0 + d), (1.0 + l, -.34, z0 + d + .05)], .085, shade(c, -.08), taper=[.7, 1, 1.1, 1.0])
    sph((.94, -.36, .03), (.13, .13, .14), shade(c, -.16)); sph((0, -1.0, .03), (.17, .05, .12), WHT); sph((0, -1.04, .03), (.08, .04, .07), "#e23636")


def general(c, b=None):
    m, d = mat(c, .22, .6, 0, .6), mat(shade(c, -.25), .28, .5, 0, .6)
    dome(.92, .72, m); over(.93, .73, 0, .055, mat(GOLD, .2, .6, 0, .5), t0=.05, t1=.95); [over(.925, .725, a, .03, d, t0=.08, t1=.92) for a in (46, -46)]
    ring(.92, .2, d, -.04, .08); [sph((x, front(x, 0, 1.0), .06), .045, mat(GOLD, .2, .6, 0, .5), seg=16) for x in (-.76, -.38, .38, .76)]; sph((0, -1.0, .1), (.13, .06, .13), b or "#d62828")
    cyl((0, 0, .8), .045, .24, mat(GOLD, .2, .6, 0, .5)); q = random.Random(4)
    for k in range(30):                          # the tassel
        a = q.uniform(0, 6.283)
        tube([(0, 0, .92), (.2 * math.cos(a), .2 * math.sin(a), .96), (.36 * math.cos(a), .36 * math.sin(a), .8), (.4 * math.cos(a), .4 * math.sin(a), .6)], .035, (b or "#d62828") if k % 3 else shade(b or "#d62828", .15), taper=[1, 1, .8, .4])
    sph((0, 0, .95), .08, GOLD)


def balloon(c, _=None):                          # a unit is an eye; the balloon's middle in the middle of the picture
  with at(0, 0, .6, s=.86):
    sph((0, 0, 0), (1.3, 1.25, 1.42), mat(c, .12, 1), seg=96)
    sph((-.44, -1.02, .6), (.24, .06, .34), mat(WHT, .2, .4, .5), (0, 24, 0)); poly((0, 0, -1.4), [(-.16, -.14), (.16, -.14), (0, .14)], .16, shade(c, -.2), b=.03)


WEAR = {k: globals()[k] for k in "cap straw hardhat party propeller bobble bubble chef wizard knight tophat explorer pirate halo flower bow headphones mask tiger pandaears douli rabbit circlet earflap headband general balloon".split()}
DEEP = {"mask", "bow", "flower", "balloon", "halo", "headphones", "pirate", "pandaears", "rabbit"}     # these are as deep as they are made


def wardrobe():
    r = subprocess.run(["node", "-e", "process.stdout.write(JSON.stringify((require('./scripts/hole-data.js'),require('./scripts/hole-logic.js'),require('./scripts/hole-render.js')).wardrobe()))"], cwd=ROOT, check=True, capture_output=True, text=True)
    return json.loads(r.stdout)


# ---- who lives in a place (never eaten): a panda in a bamboo grove, a monkey on a crag, and the
# head and tail that make a boat a dragon boat (it faces left, like the boat)
def grovepanda():
    b = "#35323f"
    sph((0, 0, .02), (.86, .66, .8), "#fbfbf6"); sph((0, .06, .5), (.8, .58, .36), b)
    for t in (-1, 1):
        sph((t * .62, -.42, -.52), (.36, .42, .3), b); sph((t * .66, -.8, -.5), (.2, .08, .17), "#6b6878", seg=24)
    with at(0, -.04, .3, s=.66):
        T.panda()
    tube([(.1, -.98, -.34), (.34, -1.0, .3), (.62, -1.02, .98)], .085, "#5aa83c"); [tor((.1 + k * .13, -.985, -.34 + k * .33), .09, .022, "#3f7f2a", (0, 20, 0)) for k in range(1, 4)]
    for x, z, a in ((.86, 1.08, 60), (.5, 1.16, -30), (.98, .82, 95)):
        sph((x, -1.02, z), (.09, .05, .26), "#7fd257", (0, a, 0), seg=24)
    tube([(-.72, -.1, .5), (-.6, -.7, .16), (.08, -.96, .02)], .19, b, taper=[1, 1, .9]); tube([(.74, -.1, .5), (.84, -.66, .4), (.46, -.98, .46)], .19, b, taper=[1, 1, .9])


def cragmonkey():
    with at(-.12, 0, -.78, s=.8):
        P.monkey()
        sph((1.3, -.34, 2.44), (.36, .34, .35), "#ff9d8a"); sph((1.2, -.56, 2.5), (.2, .14, .2), "#ffc7a8"); sph((1.44, -.36, 2.84), (.2, .06, .09), "#57b93c", (0, -28, 0), seg=24)


RED = "#e0322c"


def flame(pts, c=GOLD):
    for x, z, a, k in pts:
        with at(x, 0, z, ry=a):
            lathe([(.02, 0), (.13 * k, .1 * k), (.12 * k, .26 * k), (.05 * k, .46 * k), (0, .6 * k)], lambda _z: c, n=32, fine=6)


def dragonhead():
    g = mat(GOLD, .25, .6, 0, .25)
    flame(((.86, -.3, 62, 1), (.8, .06, 66, 1.05), (.72, .42, 64, 1.1), (.6, .78, 58, 1.15), (.52, 1.1, 48, 1.1), (.34, 1.36, 30, .9)), g)
    tube([(1.3, 0, -.86), (.92, 0, -.76), (.5, 0, -.3), (.36, 0, .3), (.2, 0, .8)], .4, RED, taper=[1.1, 1.08, 1, .95, .9])
    for k in range(6):                           # the gold scales down its throat
        t = k / 5
        sph((-.02 + .62 * t ** 2.2, -.16, .46 - t * 1.12), (.16, .2, .1), g, (0, 40 * t, 0), seg=24)
    sph((.12, 0, 1.0), (.52, .44, .44), RED); sph((-.56, 0, .98), (.54, .36, .24), RED, (0, 6, 0))
    sph((-.42, 0, .74), (.48, .28, .16), "#6b1218"); sph((-.42, -.02, .6), (.52, .3, .13), RED, (0, -8, 0)); sph((-.62, -.1, .7), (.3, .18, .06), "#ff8fa0", (0, -6, 0))
    for k in range(5):
        with at(-.96 + k * .17, -.27 - .02 * k, .84, rx=180):
            cyl((0, 0, .05), .06, .15, WHT, r2=.008, b=.01)
    for t in (-1, 1):
        sph((-1.02, t * .13, 1.12), .12, g, seg=24); tube([(.2, t * .2, 1.36), (.44, t * .26, 1.66), (.4, t * .3, 1.98)], .1, g, taper=[1.2, .9, .3])
    sph((.02, -.36, 1.24), (.25, .17, .27), WHT); sph((-.06, -.5, 1.24), (.13, .07, .15), INK, seg=24); sph((-.1, -.57, 1.3), .045, mat(WHT, emit=1.2), seg=16)
    tube([(-.24, -.44, 1.46), (.02, -.5, 1.58), (.32, -.42, 1.46)], .07, g, taper=[.6, 1.1, .6]); sph((.3, -.44, .92), (.13, .06, .1), "#ff8f8a", seg=20)
    tube([(-1.02, -.2, 1.04), (-1.34, -.26, .84), (-1.3, -.28, .46), (-1.42, -.28, .26)], .035, "#fff6d8", taper=[1.2, 1, .8, .3]); tube([(-1.0, -.1, 1.2), (-1.3, -.14, 1.44), (-1.16, -.14, 1.76)], .035, "#fff6d8", taper=[1.2, 1, .3])
    flame(((-.3, .5, 200, .7), (-.12, .5, 176, .8), (.06, .5, 160, .7)), g)


def dragontail():
    g = mat(GOLD, .25, .6, 0, .25)
    tube([(-1.25, 0, -.86), (-.6, 0, -.8), (.06, 0, -.36), (.16, 0, .3), (-.1, 0, .86)], .4, RED, taper=[1.1, 1.05, .9, .68, .4])
    for k in range(6):
        t = k / 5
        with at(.2 + .2 * math.sin(t * 2.6) - .26 * t, 0, -.5 + 1.1 * t, ry=70 - 40 * t):
            lathe([(.02, 0), (.12, .08), (.08, .22), (0, .36)], lambda _z: g, n=32, fine=6)
    flame(((-.12, .82, -52, 1.3), (-.1, .86, -18, 1.7), (-.04, .84, 16, 1.6), (.0, .78, 48, 1.2)), g)


FIRST = [eyeball, lambda: eyeball("#cfeeff"), pupil, blade, lambda: lid("#a184ff", 1), lambda: lid("#a184ff", 0), heart, treasure]
LIST = wardrobe()
LAST = [grovepanda, cragmonkey, dragonhead, dragontail]


@A.toy(240, 240, len(FIRST) + len(LIST) + len(LAST), 10)
def t_gobble(i):
    A.ortho(3.2, 0 if i < len(FIRST) else EL, (0, 0, .6), floor=False)
    if i < len(FIRST):
        FIRST[i]()
        return
    if i >= len(FIRST) + len(LIST):
        LAST[i - len(FIRST) - len(LIST)]()
        return
    kind, *cols = LIST[i - len(FIRST)]
    with at(0, 0, 0, s=(1, 1 if kind in DEEP else FLAT, 1)):
        WEAR[kind](*cols)


# ---- the ways through a place, and what he presses, as pictures of their own (a sheet a place
# asks for only if it has one). What lies IN the ground is seen from where the ground is seen
# from (GROUND degrees above: a circle is as flat as the page draws one) and its middle is the
# picture's; what stands up is seen like his hats, its foot on the line. A unit is a way's radius
# over 1.3 (HoleRender.WAYS says how the page lays each one down).
GROUND = math.degrees(math.asin(.72))


def spring():
    y = mat("#ffd23e", .25, .6, 0, .3)
    for k in range(6):
        a = k * math.pi / 3 + .3
        cyl((1.16 * math.cos(a), 1.16 * math.sin(a), .18), .07, .4, "#5b6478")
    lathe([(0, .3), (.5, .29), (.86, .34), (.86, .3), (0, .26)], lambda _z: "#2f55d4", n=96, fine=8); star((0, 0, .33), .42, "#ffffff", .03, (0, 0, 0), .5)
    for k in range(20):
        a = k / 20 * 2 * math.pi
        tube([(.84 * math.cos(a), .84 * math.sin(a), .33), (1.08 * math.cos(a), 1.08 * math.sin(a), .38)], .035, y)
    for k in range(12):
        a0, a1 = k / 12 * 360 + 1, (k + 1) / 12 * 360 - 1
        tube([(1.2 * math.cos(math.radians(a)), 1.2 * math.sin(math.radians(a)), .4) for a in [a0 + (a1 - a0) * j / 6 for j in range(7)]], .15, "#e8344f" if k % 2 else "#ffffff")


def teleport():
    m, g = mat("#8c98aa", .25, .6, 0, .6), mat("#6fe0ff", .3, .3, 1.1)
    lathe([(1.34, 0), (1.34, .16), (1.24, .24), (1.02, .24), (.98, .18), (0, .18)], lambda _z: m, n=96, fine=8)
    cyl((0, 0, .2), .97, .04, g, v=96); cyl((0, 0, .235), .56, .03, mat("#e6fbff", .3, .3, 1.5), v=96); tor((0, 0, .235), .78, .03, mat("#ffffff", emit=1.2))
    for k in range(4):
        a = math.radians(45 + k * 90)
        sph((1.14 * math.cos(a), 1.14 * math.sin(a), .27), .11, mat("#ffd23e", .2, .8, .5), seg=32)


def wormhole():
    lathe([(1.34, -.02), (1.26, .12), (1.1, .1), (.98, -.02), (.78, -.16), (.6, -.36), (.44, -.6), (.32, -.84), (.0, -.92)], lambda z: mat("#a88bff", .3, .6, .3) if z > .04 else mat("#7a52f0", .3, .5, .35) if z > -.12 else mat("#5a33d6", .3, .5, .3) if z > -.32 else mat("#3a1c9c", .3, .5, .22) if z > -.56 else "#0c0520", n=96, fine=14)
    q = random.Random(7)
    for k in range(16):
        a, r = q.uniform(0, 6.283), q.uniform(.62, 1.2)
        sph((r * math.cos(a), r * math.sin(a), .1 - max(0, 1.02 - r) * .7), q.uniform(.02, .05), mat("#ffffff", emit=1.6), seg=12)


def cloudpad():
    for x, y, z, r in ((-.78, 0, .22, .46), (.78, 0, .24, .48), (0, .24, .36, .62), (-.36, -.32, .2, .44), (.4, -.32, .2, .44), (-.42, .3, .28, .46), (.46, .3, .3, .46)):
        sph((x, y, z), (r, r, r * .72), "#fffdf6"); sph((x * 1.05, y * 1.05 - .04, z - .16), (r * 1.04, r * 1.04, r * .6), mat("#f6bd45", .5, .3, .15))


def target():
    for r, h, c in ((1.3, .1, "#d62839"), (1.0, .16, "#ffffff"), (.7, .22, "#d62839"), (.4, .28, "#ffffff"), (.18, .34, GOLD)):
        cyl((0, 0, h / 2), r, h, c, b=.03, v=96)


def button(on):
    lathe([(1.2, 0), (1.2, .12), (1.1, .2), (.86, .2), (.82, .14), (0, .14)], lambda _z: "#f4efe4", n=96, fine=8); tor((0, 0, .17), .84, .05, "#59617a")
    h = .2 if on else .46
    c = mat("#35c45c", .22, .8, .35) if on else mat("#e8313f", .18, .9)
    lathe([(.76, .12), (.76, h), (.7, h + .1), (.5, h + .17), (.24, h + .2), (0, h + .21)], lambda _z: c, n=96, fine=8)


def bumper():
    for k in range(12):
        a0, a1 = k / 12 * 360, (k + 1) / 12 * 360
        tube([(1.24 * math.cos(math.radians(a)), 1.24 * math.sin(math.radians(a)), .16) for a in [a0 + (a1 - a0) * j / 6 for j in range(7)]], .16, "#ff5fa8" if k % 2 else "#ffffff")


def barrel():
    """Lying along the page's right: its hinge is the picture's middle."""
    m, g = mat("#4b5268", .25, .6, 0, .5), mat(GOLD, .25, .6, 0, .4)
    with at(0, 0, .6, ry=90):
        lathe([(0, -.62), (.12, -.6), (.14, -.5), (.4, -.44), (.46, -.2), (.42, .5), (.38, 1.0), (.48, 1.06), (.5, 1.22), (.46, 1.32), (.34, 1.32), (.3, 1.2), (.3, .8), (0, .8)], lambda z: m, n=96, fine=8)
        tor((0, 0, -.18), .45, .06, g); tor((0, 0, .5), .42, .05, g); tor((0, 0, 1.14), .5, .06, g)
    star((.12, -.46, .62), .2, GOLD, .06, (90, 0, 0), .5)


def stand():
    lathe([(1.2, 0), (1.2, .16), (1.12, .22), (0, .22)], lambda _z: "#a8703c", n=96, fine=8); tor((0, 0, .2), 1.1, .05, GOLD)
    for k in range(5):
        box((-.8 + k * .4, 0, .225), (.03, 1.9 - abs(k - 2) * .3, .02), "#7d4e26", .005)
    for t in (-1, 1):
        box((0, t * .5, .5), (.66, .16, .6), "#8a572c", .08); cyl((0, t * .6, .74), .15, .1, GOLD, (90, 0, 0), b=.03)


def lift():
    m, d = mat("#8f9aac", .3, .6, 0, .5), mat("#d9e0ea", .22, .7, 0, .45)
    box((0, .2, 1.02), (2.56, .5, 2.04), m, .08); box((0, -.02, .86), (2.0, .14, 1.62), "#2a2f3c", .03)
    for t in (-1, 1):
        box((t * .53, -.1, .85), (.94, .08, 1.56), d, .03); box((t * .53, -.15, .85), (.62, .02, 1.2), mat("#eef2f8", .15, .8, 0, .4), .02); cyl((t * .1, -.17, .85), .03, .5, "#8f9aac")
    box((0, -.08, 1.86), (1.0, .1, .26), "#2a2f3c", .05)
    for t in (-1, 1):
        poly((t * .24, -.15, 1.86), [(-.12, -.07), (.12, -.07), (0, .1)] if t < 0 else [(-.12, .07), (0, -.1), (.12, .07)][::1], .05, mat("#ffd23e", emit=1.0), b=.01)
    box((1.14, -.08, .95), (.18, .08, .34), "#eef2f8", .03); sph((1.14, -.14, 1.02), .05, mat("#ff5b5b", emit=.8), seg=20); sph((1.14, -.14, .88), .05, mat("#4ad97a", emit=.8), seg=20)
    box((0, -.5, .02), (1.8, .7, .05), "#c93a44", .02)


def tunnel():
    sph((0, .5, .5), (1.36, .8, 1.34), "#69b84e"); sph((-.84, .4, .2), (.5, .6, .7), "#5aa843"); sph((.88, .4, .2), (.48, .6, .66), "#5aa843")
    cyl((0, -.1, .66), .8, .5, "#15131c", (90, 0, 0), v=96); box((0, -.1, .3), (1.6, .5, .62), "#15131c", .02)
    for k in range(11):                          # the arch, stone by stone
        a = math.radians(k * 18)
        with at(.95 * math.cos(a), -.3, .66 + .95 * math.sin(a), ry=90 - k * 18):
            box((0, 0, 0), (.27, .34, .34), "#c9c3b5" if k % 2 else "#b3ac9d", .05)
    for t in (-1, 1):
        for z in (.12, .42):
            box((t * .96, -.3, z), (.34, .34, .27), "#c9c3b5" if z > .2 else "#b3ac9d", .05)
    box((0, -.34, 1.68), (.3, .36, .36), GOLD, .06)
    for y in (-.36, -.62, -.88):
        box((0, y, .03), (1.3, .13, .07), "#8a572c", .02)
    for t in (-1, 1):
        tube([(t * .42, .2, .1), (t * .42, -1.0, .1)], .045, "#c3ccd8")


def secret():
    box((0, .34, 1.0), (2.5, .3, 2.0), "#5a3a5e", .04); box((.1, .14, .95), (2.0, .16, 1.84), mat("#ffb84a", emit=1.3), .02); box((.1, .06, .95), (1.7, .06, 1.7), mat("#7a4a18", emit=.4), .02)
    for x in (-1.12, 1.18):
        box((x, 0, .98), (.2, .4, 1.98), "#6d4426", .04)
    box((.03, 0, 1.98), (2.5, .42, .18), "#6d4426", .05)
    C = ["#d8433a", "#3f8ae0", "#3dae5e", "#f3c12e", "#9a55c4", "#ff8a3d"]
    q = random.Random(4)
    with at(-1.0, -.1, 0, rz=-36):
        box((.86, 0, .94), (1.72, .3, 1.8), "#7d4e2a", .04)
        for r in range(3):
            z = .16 + r * .58
            box((.86, -.12, z + .24), (1.52, .1, .48), "#3a2414", .01); box((.86, -.16, z - .02), (1.6, .14, .06), "#9a6336", .02)
            x = .16
            while x < 1.5:
                w, h = q.uniform(.12, .2), q.uniform(.32, .45)
                box((x + w / 2, -.17, z + .02 + h / 2), (w * .92, .12, h), C[q.randrange(6)], .015, (0, q.choice((0, 0, 0, 7)), 0)); x += w
    sph((.92, -.24, .1), (.22, .2, .1), "#ff8f3d"); tube([(.92, -.24, .12), (.92, -.24, .42)], .07, "#fff3dc"); sph((.92, -.24, .54), (.06, .06, .11), mat("#ffc83a", emit=2.2), seg=20)


def moongate():
  zc, r = .98, .74
  with at(0, 0, 0, s=.94):
    box((0, 1.0, .8), (2.2, .06, 1.5), mat("#ffdf9a", emit=.7), .02); box((0, .6, .12), (2.2, .9, .26), "#79c261", .05)
    box((0, .5, .26), (.44, .8, .03), "#f3e3bd", .01); sph((-.6, .72, .6), (.4, .3, .44), "#4f9a4d"); sph((.66, .74, .56), (.36, .3, .4), "#58a855")
    tube([(.0, .4, 1.75), (0, .4, 1.5)], .02, "#a8742a"); sph((0, .4, 1.3), (.2, .2, .18), mat("#e8362c", .4, .4, .5)); [cyl((0, .4, 1.3 + t * .18), .1, .05, GOLD) for t in (-1, 1)]
    for t in (-1, 1):
        arc = [(t * r * math.sin(a), zc - r * math.cos(a)) for a in [j / 24 * math.pi for j in range(25)]]
        out = [(0, 0), (t * 1.34, 0), (t * 1.34, 1.86), (0, 1.86)] + arc[::-1]
        poly((0, 0, 0), out if t < 0 else out[::-1], .3, "#faf6ec", b=.02)
        box((t * .67, -.02, .1), (1.34, .36, .2), "#8f95a3", .03) if t else None
    tor((0, -.14, zc), r + .02, .07, "#7e8798", (90, 0, 0))
    for k in range(13):                          # the tiled roof
        x = -1.44 + k * .24
        tube([(x, -.32, 1.84), (x, 0, 2.02), (x, .3, 1.84)], .1, "#59627a" if k % 2 else "#69738c"); sph((x, -.34, 1.83), .1, "#8a94aa", seg=20)
    tube([(-1.56, 0, 2.2), (-1.3, 0, 2.08), (0, 0, 2.06), (1.3, 0, 2.08), (1.56, 0, 2.2)], .09, "#434a5e")


def waterfall():
    q = random.Random(5)
    for x, z, r in ((-1.02, .3, .52), (-1.06, .9, .46), (-.8, 1.44, .46), (-.3, 1.72, .46), (.3, 1.74, .48), (.82, 1.44, .46), (1.08, .9, .46), (1.02, .3, .52)):
        sph((x, .2, z), (r, r * .8, r), "#8a7460" if q.random() < .5 else "#9b8570", (q.uniform(-20, 20), q.uniform(-20, 20), 0))
    box((0, .3, .8), (1.7, .2, 1.7), "#1c1512", .04)
    lathe([(.78, 0), (.8, .8), (.74, 1.4), (.6, 1.56)], lambda _z: mat("#7fd0ff", .1, .8, .25, 0, .6), n=64, p=(0, .3, 0), fine=6)
    for k in range(9):
        x = -.64 + k * .16
        tube([(x, -.36 - .1 * math.cos(x * 1.8), 1.5), (x, -.48 - .1 * math.cos(x * 1.8), .9), (x, -.5 - .1 * math.cos(x * 1.8), .1)], .06, mat("#e9f8ff" if k % 2 else "#a9defe", .1, .8, .2), taper=[.8, 1, 1.1])
    for x, r in ((-.7, .2), (-.4, .26), (-.06, .22), (.26, .27), (.6, .21)):
        sph((x, -.56, .08), (r, r * .8, r * .8), mat("#ffffff", .6, .2, .2), seg=32)
    sph((-.9, 0, 1.86), (.3, .26, .12), "#63b04a"); sph((.5, 0, 2.08), (.42, .3, .13), "#6fbd52"); sph((1.14, -.1, 1.24), (.24, .2, .1), "#63b04a")


def plaque():
    cyl((0, .1, .5), .1, 1.0, "#8a572c", b=.02)
    cyl((0, 0, 1.3), .92, .24, "#8f1016", (90, 0, 0), b=.06, v=96); cyl((0, -.12, 1.3), .78, .08, mat("#e0262d", .25, .7), (90, 0, 0), b=.02, v=96); tor((0, -.14, 1.3), .83, .055, mat(GOLD, .22, .7, 0, .4), (90, 0, 0))
    sph((0, 0, .02), (.34, .28, .1), "#7a4a24")


LYING = [spring, teleport, wormhole, cloudpad, target, lambda: button(0), lambda: button(1), bumper, stand]
STANDING = [lift, tunnel, secret, moongate, waterfall, plaque, barrel]


@A.toy(300, 300, len(LYING) + len(STANDING), 4)
def t_gobways(i):
    if i < len(LYING):
        A.ortho(3.2, GROUND, (0, 0, .1), floor=False)
        LYING[i]()
    else:
        A.ortho(3.2, 4 if i == len(LYING) + len(STANDING) - 1 else 20, (0, 0, .6 if i == len(LYING) + len(STANDING) - 1 else 1.0), floor=False)
        STANDING[i - len(LYING)]()


if __name__ == "__main__":
    A.main()
