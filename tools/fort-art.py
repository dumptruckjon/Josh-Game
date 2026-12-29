#!/usr/bin/env python3.11
"""Fort Josh's toys (scripts/td-render.js), modelled in the same workshop as the rest
(tools/toy-art.py).

    python3 tools/fort-art.py td-foes --out assets/toys     (--draft to look, --only 4,9, --redo 4)

td-foes    every ordinary bad guy, two pictures each: left foot, right foot (FOES gives the order;
           scripts/td-render.js names the same list, and a test holds the two together)

They are small on the board (30 to 40 points), so each is ONE strong shape and one color with
big eyes, and nothing that matters is thinner than a tenth of it. No perspective: a picture is
SIZE units across with the ground at z = 0, so the page can stand it on the road.
"""
import bpy
import importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("toy_art", os.path.join(HERE, "toy-art.py"))
T = importlib.util.module_from_spec(_s)
_s.loader.exec_module(T)
for _n in "mat sph box cyl tor tube lathe poly star heart at INK".split():
    globals()[_n] = getattr(T, _n)
T.TOYS.clear()
T.PLACES.clear()
SIZE, EL, WHT = 3.2, 16, "#ffffff"
STEEL, GOLD = "#c3ccd8", "#ffc93c"
FOES = {}


def foe(f):
    FOES[f.__name__] = f
    return f


# ---- what they all share: cheeky eyes under a frown, and two shoes that march
def eyes(z, d=.27, r=.2, y=-.6, x=0, frown=.12, c=INK, lid=None):
    """Big white eyes looking at us; the frown makes them cheeky, not scary."""
    for t in (-1, 1):
        sph((x + t * d, y, z), (r, r * .62, r * 1.12), mat(WHT, .25, .6))
        sph((x + t * (d - r * .1), y - r * .44, z - r * .06), (r * .56, r * .36, r * .66), "#1b1826")
        sph((x + t * (d - r * .1) - r * .16, y - r * .76, z + r * .24), r * .17, mat(WHT, emit=1.4), seg=16)
        if frown:
            tube([(x + t * (d + r * .95), y - r * .5, z + r * 1.0 + frown), (x + t * d, y - r * .82, z + r * 1.0 + frown * .2), (x + t * (d - r * .85), y - r * .5, z + r * .72 - frown * .5)], r * .27, lid or c)


def grin(z, w=.24, y=-.66, x=0, r=.045, teeth=False, c=INK):
    tube([(x - w, y + .06, z + .05), (x - w * .5, y, z - w * .32), (x + w * .5, y, z - w * .32), (x + w, y + .06, z + .09)], r, c)
    if teeth:
        for t in (-.32, .32):
            box((x + t * w, y - .03, z - w * .16), (.1, .06, .11), WHT, .02)


def shoes(k, c, d=.34, y=-.06, s=1.0, leg=None, top=.5):
    """k 0: the left one steps, k 1: the right one."""
    for t in (-1, 1):
        up = (t < 0) == (k == 0)
        yy, z = y - (.2 if up else -.1), (.2 if up else 0)
        sph((t * d, yy - .08 * s, .13 * s + z), (.23 * s, .32 * s, .16 * s), c)
        cyl((t * d, yy, .035 + z), .2 * s, .06, WHT, b=.02)
        if leg:
            tube([(t * d * .8, 0, top), (t * d, yy + .04, .24 * s + z)], .085 * s, leg)


def hands(k, c, x=.86, z=.9, r=.17, arm=None, y=-.1):
    for t in (-1, 1):
        up = (t > 0) == (k == 0)
        p = (t * (x + (.04 if up else 0)), y - (.18 if up else 0), z + (.2 if up else -.1))
        if arm:
            tube([(t * x * .7, 0, z + .04), p], r * .5, arm)
        sph(p, r, c)


def cross(x, y, z, w, c="#f04545"):
    h, t = w / 2, w / 6
    poly((x, y, z), [(-t, h), (t, h), (t, t), (h, t), (h, -t), (t, -t), (t, -h), (-t, -h), (-t, -t), (-h, -t), (-h, t), (-t, t)][::-1], .08, c, b=.015)


def lean(k, a=5):
    """The whole body rocks a little with each step."""
    return at(0, 0, 0, ry=a if k == 0 else -a)


# ============ World 1, the bedroom ============
@foe
def sock(k):
    shoes(k, "#e2434f", .3, .02)
    with lean(k):
        c = mat("#f4f1ea", .9, 0)
        lathe([(0, .28), (.5, .3), (.6, .6), (.56, 1.1), (.6, 1.6), (.62, 1.9)], lambda z: c)
        sph((.44, -.1, .56), (.58, .46, .34), c); sph((.86, -.12, .56), (.26, .4, .3), "#e2434f")
        lathe([(.56, 1.74), (.72, 1.8), (.74, 2.06), (.7, 2.26), (.54, 2.28), (.5, 2.1)], lambda z: "#e2434f")
        tor((0, 0, 2.03), .73, .05, WHT)
        eyes(1.32, .25, .22, -.56); grin(.9, .22, -.58)


@foe
def marble(k):
    with at(0, 0, .94, ry=-18 if k else 18):
        sph((0, 0, 0), .92, mat("#2f8fe8", .06, 1), seg=72)
        for s, c in ((0, WHT), (1, "#ff5fc4"), (2, "#ffd23e")):
            a = s * 2.1
            tube([(.94 * math.sin(a + u) * math.cos(u * 1.4), .94 * math.sin(u * 1.4) * .3 - .5 * math.cos(a) * 0 - math.sqrt(max(0, .86 - (math.sin(a + u) * math.cos(u * 1.4)) ** 2)) * .0, .94 * math.cos(a + u)) for u in [j / 10 * 1.6 - .8 for j in range(11)]], .07, c, taper=[.2, .5, .8, 1, 1.1, 1.2, 1.1, 1, .8, .5, .2])
    eyes(1.08, .3, .25, -.86); grin(.62, .22, -.92)
    sph((-.4, -.62, 1.6), (.2, .1, .12), mat(WHT, emit=.9), (0, -30, 0))


@foe
def balloon(k):
    with at(0, 0, .1 if k else 0, ry=4 if k else -4):
        lathe([(0, .72), (.14, .76), (.42, 1.0), (.74, 1.4), (.84, 1.86), (.74, 2.28), (.44, 2.56), (0, 2.66)], lambda z: mat("#ff3f5f", .1, 1))
        cyl((0, 0, .68), .18, .16, "#d8213f", r2=.05)
        tube([(0, 0, .62), (.12, 0, .4), (-.12, 0, .18), (.04, 0, -.06)], .035, WHT)
        sph((-.4, -.6, 2.2), (.13, .08, .26), mat(WHT, emit=.8), (0, 28, 0))
        eyes(1.76, .3, .24, -.74); grin(1.28, .2, -.72)
        for t in (-1, 1):
            tube([(t * .2, 0, 2.56), (t * .3, 0, 2.8), (t * .48, 0, 2.86)], .04, INK); sph((t * .5, 0, 2.86), .09, INK)


@foe
def blob(k):
    M = mat("#8a9a3c", .22, .9)
    w = 1.04 if k else .94
    lathe([(0, 0), (1.12 * w, 0), (1.14 * w, .16), (.96 * w, .5), (.8 * w, .92), (.6 * w, 1.36 / w), (.3, 1.72 / w), (0, 1.8 / w)], lambda z: M)
    for x, y, r in ((-1.06, -.2, .24), (1.02, -.3, .3), (.5, -.9, .22), (-.56, -.86, .28)):
        sph((x * w, y, .1), (r, r, r * .6), M)
    for x, z, r in ((-.5, .5, .1), (.56, .82, .13), (.24, 1.42, .1)):
        sph((x, -.62 + z * .1, z), r, "#b4c45c")
    eyes(1.06, .28, .25, -.64, c="#4d5a1a"); sph((0, -.84, .6), (.24, .1, .16), "#37420f")
    sph((0, -.92, .54), (.13, .05, .07), "#ff8fa0")


@foe
def mudlet(k):
    M = mat("#8a9a3c", .22, .9)
    w = 1.08 if k else .94
    lathe([(0, 0), (1.0 * w, 0), (1.02 * w, .2), (.84 * w, .62), (.5, 1.1 / w), (0, 1.26 / w)], lambda z: M)
    eyes(.72, .3, .28, -.7, frown=.0); grin(.32, .18, -.9, r=.06)


@foe
def knight(k):
    B = mat("#3f7fe0", .18, .8)
    shoes(k, "#2b57a8", .3)
    with lean(k, 4):
        lathe([(0, .28), (.52, .3), (.66, .6), (.68, 1.0), (.5, 1.24)], lambda z: B); box((0, -.6, .8), (.2, .12, .66), GOLD, .03)
        lathe([(.5, 1.18), (.62, 1.24), (.66, 1.66), (.56, 2.1), (.3, 2.34), (0, 2.4)], lambda z: B)
        box((0, -.56, 1.64), (.98, .24, .34), "#142347", .08); [sph((t * .24, -.68, 1.64), (.13, .06, .15), mat("#fff2a8", emit=1.2)) for t in (-1, 1)]
        for t in (-1, 0, 1):
            box((t * .2, -.62, 1.34), (.07, .1, .22), "#142347", .02)
        tube([(0, .1, 2.34), (0, .06, 2.62), (0, .4, 2.76), (0, .66, 2.5)], .16, "#ff4b4b", taper=[.6, 1.1, 1, .3])
        with at(-.74, -.42, .92 + (.1 if k else 0), rz=-10):
            poly((0, 0, 0), [(-.4, .46), (.4, .46), (.38, -.1), (0, -.56), (-.38, -.1)], .14, "#e8edf6", b=.04); star((0, -.1, .06), .24, GOLD, .06)
        with at(.84, -.3, .9 + (0 if k else .1), ry=16):
            box((0, 0, .62), (.15, .08, 1.1), "#e8edf6", .03); box((0, 0, .06), (.46, .13, .11), GOLD, .03); sph((0, 0, -.12), .14, B)


@foe
def bull(k):
    C = "#a8502c"
    for i, (x, y) in enumerate(((-.42, -.4), (.42, -.4), (-.46, .4), (.46, .4))):
        cyl((x, y - (.12 if (i % 2) == k else 0), .24 + (.12 if (i % 2) == k else 0)), .17, .44, C); cyl((x, y - (.12 if (i % 2) == k else 0), .06 + (.12 if (i % 2) == k else 0)), .19, .12, INK)
    sph((0, .16, .94), (.78, .8, .6), C); sph((0, -.46, 1.24), (.6, .5, .54), C); sph((0, -.88, 1.0), (.44, .3, .3), "#f0c39c")
    for t in (-1, 1):
        tube([(t * .46, -.4, 1.58), (t * .86, -.44, 1.66), (t * .98, -.5, 2.02)], .15, "#fff3d6", taper=[1.1, .9, .2]); sph((t * .74, -.3, 1.36), (.22, .1, .13), C, (0, t * 20, 0)); sph((t * .16, -1.16, 1.04), .06, INK)
    tor((0, -1.18, .84), .15, .045, mat(GOLD, .2, .6, 0, .4), (90, 0, 0)); eyes(1.42, .26, .2, -.86, c="#5e2612")
    cyl((.86, .3, 1.36), .07, .5, STEEL, (0, 70, 0)); [tor((1.2, .3, 1.5 + t * .2), .15, .055, STEEL, (90, 0, 0)) for t in (-1, 1)]


@foe
def healer(k):
    G = "#3fae7a"
    shoes(k, "#2b6f50", .3)
    with lean(k, 4):
        box((0, 0, 1.0), (1.3, .9, 1.34), G, .2); box((0, -.46, .72), (.86, .1, .5), "#e9f6ee", .06)
        cross(0, -.54, .72, .4)
        eyes(1.32, .28, .22, -.5, frown=.0); cyl((0, 0, 1.74), .5, .14, WHT); box((0, 0, 1.94), (.8, .7, .34), WHT, .1); cross(0, -.37, 1.95, .26)
        tube([(0, 0, 2.1), (0, 0, 2.34)], .04, STEEL); sph((0, 0, 2.42), .12, mat("#66ff9e", emit=1.6 if k else .5))
    sph((.84, -.24, .96 + (.12 if k else 0)), .17, G)
    with at(.9, -.26, 1.0 + (.12 if k else 0), ry=24 if k else 4):
        box((0, 0, .1), (.17, .13, .84), STEEL, .04); tor((0, 0, .66), .2, .09, STEEL, (90, 0, 0)); box((0, 0, .86), (.18, .24, .24), G, .02)
    sph((-.84, -.2, .92 - (.1 if k else 0)), .17, G)


@foe
def pinata(k):
    C = ["#ff4f8b", "#ffd23e", "#35c6d8", "#ff8a3d", "#7ed04a"]
    for i, (x, y) in enumerate(((-.36, -.4), (.36, -.4), (-.4, .4), (.4, .4))):
        up = .14 if (i % 2) == k else 0
        cyl((x, y - up, .3 + up), .17, .52, C[i % 5]); cyl((x, y - up, .1 + up), .19, .14, C[(i + 2) % 5])
    for i in range(6):
        cyl((0, .1, .68 + i * .13), .74 - abs(i - 2) * .05, .15, C[i % 5], b=.03)
    for i in range(5):
        cyl((0, -.42 - .02 * i, 1.4 + i * .15), .42 - i * .02, .16, C[(i + 2) % 5], b=.03)
    sph((0, -.72, 1.6), (.3, .3, .26), WHT); eyes(1.86, .22, .17, -.78, frown=.05); [sph((t * .12, -1.0, 1.62), .045, INK) for t in (-1, 1)]
    for t in (-1, 1):
        cyl((t * .28, -.36, 2.3), .13, .46, C[0], (0, t * 12, 0), r2=.04)
    for i in range(4):
        sph((0, -.1 + .16 * i, 2.16 - i * .22), .15, C[(i + 1) % 5])


@foe
def brick(k):
    shoes(k, "#7a2a20", .4)
    with lean(k, 5):
        box((0, 0, .96), (1.9, .96, 1.1), "#d3553f", .1)
        for t in (-1, 0, 1):
            cyl((t * .56, 0, 1.58), .22, .2, "#d3553f", b=.05)
        eyes(1.12, .32, .23, -.5, c="#7a2a20"); grin(.68, .26, -.52, teeth=True)


# ============ Worlds 2 to 4 ============
@foe
def ghost(k):
    M = mat("#d9c4ff", .3, .5, .12)
    with at(0, 0, .12 if k else 0, ry=5 if k else -5):
        lathe([(.0, .5), (.7, .44), (.84, .7), (.82, 1.3), (.7, 1.86), (.42, 2.24), (0, 2.36)], lambda z: M)
        for j in range(8):
            a = j * math.pi / 4 + (.2 if k else 0)
            sph((.66 * math.cos(a), .66 * math.sin(a), .42), (.24, .24, .3), M)
        for t in (-1, 1):
            tube([(t * .7, -.1, 1.3), (t * 1.0, -.3, 1.4 + .1 * t * (1 if k else -1)), (t * 1.12, -.4, 1.62)], .17, M, taper=[1.1, .9, .7])
        eyes(1.62, .28, .24, -.68, frown=.0, c="#5a3aa8"); sph((0, -.8, 1.14), (.17, .1, .24), "#4a2c86")
        for x, z in ((-.5, .9), (.46, .8), (.3, 2.0), (-.36, 2.02)):
            star((x, -.74 + (z > 1.5) * .28, z), .11, mat("#fff27a", emit=1.2), .05)


@foe
def battery(k):
    C = mat("#19c6e0", .2, .8)
    shoes(k, "#0d6f86", .3)
    with lean(k, 4):
        cyl((0, 0, 1.1), .72, 1.5, C, b=.12); cyl((0, 0, .5), .74, .3, "#1d2b3f", b=.06); cyl((0, 0, 1.92), .74, .2, "#1d2b3f", b=.06); cyl((0, 0, 2.1), .26, .24, GOLD, b=.05)
        eyes(1.42, .28, .23, -.64, c="#0b3e4d"); poly((.02, -.74, .84), [(.06, .26), (-.17, -.04), (-.02, -.04), (-.08, -.28), (.17, .05), (.02, .05), (.14, .26)], .08, mat("#fff04a", emit=1.2 if k else .5), b=.02)
        for t in (-1, 1):
            tube([(t * .7, 0, 1.0), (t * .96, -.1, .9)], .09, "#1d2b3f"); tor((t * 1.06, -.12, .86 + .12 * t * (1 if k else -1)), .13, .06, STEEL, (0, 90 if False else 0, 0))


@foe
def mole(k):
    C = "#6d7488"
    lathe([(0, 0), (1.14, 0), (1.06, .18), (.8, .4), (.6, .46)], lambda z: "#8a5a34")
    for j in range(9):
        a = math.pi + j * math.pi / 8
        sph((1.0 * math.cos(a), 1.0 * math.sin(a), .1), .17, "#9c6a40" if j % 2 else "#7a4c2a")
    with at(0, 0, .1 if k else 0):
        lathe([(0, .3), (.68, .3), (.74, .8), (.66, 1.4), (.4, 1.84), (0, 1.94)], lambda z: C); sph((0, -.62, 1.04), (.34, .32, .24), "#ffd0c2"); sph((0, -.94, 1.1), (.14, .11, .11), "#ff6f8d")
        for t in (-1, 1):
            tube([(t * .1, -.8, .86), (t * .1, -.82, .74)], .07, WHT)
            with at(t * .78, -.5, .72 + (.14 if (t > 0) == (k == 0) else 0), rz=t * 20):
                sph((0, 0, 0), (.25, .16, .2), "#ffb9a8"); [cyl((j * .14, -.12, -.12), .05, .24, WHT, (24, 0, 0), r2=.01, b=0) for j in (-1, 0, 1)]
        eyes(1.4, .24, .18, -.56, frown=.06); cyl((0, .02, 1.8), .56, .16, GOLD); lathe([(.54, 1.84), (.5, 2.06), (.28, 2.24), (0, 2.28)], lambda z: GOLD); cyl((0, -.5, 1.98), .16, .12, mat("#fffbd0", emit=1.6), (80, 0, 0))


@foe
def hawk(k):
    C = ["#ff7a3d", "#ffd23e", "#ff3f6a", "#36b8f0"]
    with at(0, 0, 1.4 + (.08 if k else 0), ry=10 if k else -10):
        P = [(0, 1.16), (1.0, .1), (0, -1.12), (-1.0, .1)]
        for j in range(4):
            a, b_ = P[j], P[(j + 1) % 4]
            poly((0, 0, 0), [(0, .06), a, b_][::-1], .16, C[j], b=.02)
        for a, b_ in ((P[0], P[2]), (P[1], P[3])):
            tube([(a[0], -.1, a[1]), (b_[0], -.1, b_[1])], .045, WHT)
        eyes(.28, .26, .22, -.2); cyl((0, -.3, -.12), .15, .34, "#ffb52e", (100, 0, 0), r2=.02)
        w = .5 if k else -.24
        tube([(0, 0, -1.1), (.2, 0, -1.3), (-.1, 0, -1.5)], .035, WHT)
        for t in (-1, 1):
            poly((t * .1, 0, -1.4), [(0, 0), (t * .3, .14), (t * .3, -.14)][::t], .08, C[2], b=.01)
            with at(t * .92, .04, .1, ry=-t * w * 50):
                poly((0, 0, 0), [(0, .2), (t * .44, .1), (t * .4, -.12), (0, -.2)][::-t], .1, "#ff9a5c", b=.02)


@foe
def cushion(k):
    M = mat("#e0637c", .85, 0)
    shoes(k, "#8c2f46", .46)
    with lean(k, 5):
        lathe([(0, .3), (.7, .32), (1.0, .56), (1.08, 1.0), (1.0, 1.5), (.72, 1.8), (0, 1.88)], lambda z: M, n=80).scale = (1.05, .62, 1)
        for x, z in ((-1.02, .46), (1.02, .46), (-1.02, 1.72), (1.02, 1.72)):
            sph((x, 0, z), (.26, .24, .24), M); sph((x * 1.18, 0, z * 1.06 - .06), .1, GOLD)
        for x, z in ((-.62, 1.5), (.62, 1.5), (-.66, .64), (.66, .64)):
            sph((x, -.54, z), (.09, .05, .09), GOLD)
        eyes(1.2, .3, .24, -.62, c="#7a2138"); grin(.74, .24, -.7)


@foe
def screw(k):
    C = mat("#c98232", .16, .6, 0, .45)
    with at(0, 0, .1, rz=0, ry=8 if k else -8):
        cyl((0, 0, 2.2), .84, .42, C, b=.12); box((0, 0, 2.42), (1.3, .2, .1), "#5e3a14", .02); box((0, 0, 2.42), (.2, 1.3, .1), "#5e3a14", .02)
        lathe([(0, 0), (.12, .16), (.34, .5), (.5, .9), (.54, 1.96), (.54, 2.0)], lambda z: C)
        for j in range(7):
            z = .3 + j * .15 + (.07 if k else 0)
            tor((0, 0, z), .22 + min(.34, .3 * z), .055, "#ffb45c", (0, 9, 0))
        eyes(1.62, .24, .22, -.54, c="#4a2c0c"); grin(1.24, .17, -.56)


@foe
def slime(k):
    M = mat("#7fe08e", .06, 1, .1, 0, .93)
    w = 1.06 if k else .96
    lathe([(0, 0), (.86 * w, 0), (1.0 * w, .24), (.98 * w, .7), (.74 * w, 1.24), (.36, 1.8 / w), (.1, 2.3 / w), (0, 2.42 / w)], lambda z: M)
    for x, y, z, r in ((-.5, -.62, .4, .12), (.56, -.6, .3, .09), (.4, -.58, 1.1, .1), (-.2, -.5, 1.62, .08)):
        sph((x, y, z), r, mat("#d8ffe0", .1, 1, .5))
    sph((-.34, -.62, 1.36), (.09, .06, .2), mat(WHT, emit=.9), (0, 20, 0)); eyes(.92, .32, .26, -.84, frown=.04, c="#2f8a48"); sph((.02, -.96, .46), (.2, .08, .13), "#1f6b36"); sph((1.02 * w, -.3, .12), (.24, .22, .16), M)


@foe
def tinplane(k):
    C = mat("#e8433c", .18, .7, 0, .2)
    with at(0, 0, 1.3 + (.08 if k else 0), ry=9 if k else -9):
        box((0, .06, .1), (2.7, .5, .16), "#f4f0e6", .07); [cyl((t * 1.02, -.02, .12), .2, .19, C, b=.02) for t in (-1, 1)]
        lathe([(0, -1.0), (.5, -.9), (.7, -.4), (.66, .2), (.4, .7), (0, .8)], lambda z: C).rotation_euler = (math.radians(90), 0, 0)
        box((0, .8, .66), (.12, .44, .7), "#f4f0e6", .04); box((0, .8, .5), (1.1, .4, .12), "#f4f0e6", .04)
        for j in range(8):
            a = j * math.pi / 4
            sph((.6 * math.cos(a), -.62, .6 * math.sin(a)), .045, STEEL)
        eyes(.2, .26, .22, -.72); sph((0, -1.06, -.12), .17, GOLD)
        with at(0, -1.1, -.12, ry=60 if k else 0):
            [sph((t * .4, 0, 0), (.36, .05, .11), "#4a3524") for t in (-1, 1)]
        grin(-.42, .2, -.86); sph((0, .1, .74), (.34, .36, .24), mat("#9fe0ff", .05, 1))


# ============ Worlds 5 and 6 ============
@foe
def racer(k):
    with at(0, 0, .04 if k else 0, ry=4 if k else -4):
        box((0, 0, .46), (1.0, 1.7, .14), "#ff7a1f", .06); box((0, -.86, .54), (.92, .3, .14), "#ff7a1f", .05, (-24, 0, 0)); [cyl((t * .5, y, .24), .23, .2, WHT, (0, 90, 0), b=.05) for t in (-1, 1) for y in (-.52, .52)]
        lathe([(0, .54), (.52, .56), (.6, .9), (.52, 1.2)], lambda z: "#2d9c8a"); sph((0, 0, 1.6), (.62, .58, .56), "#ffcf9e"); lathe([(.66, 1.66), (.68, 1.9), (.5, 2.24), (0, 2.38)], lambda z: "#7a42e0"); box((0, -.58, 1.78), (.9, .3, .1), "#7a42e0", .04)
        star((0, -.6, 2.0), .17, GOLD, .06); eyes(1.52, .24, .18, -.5, frown=.04); grin(1.22, .2, -.5, teeth=True)
        for t in (-1, 1):
            tube([(t * .5, 0, 1.06), (t * .92, -.1, 1.2 + (.14 if (t > 0) == bool(k) else -.1))], .12, "#2d9c8a"); sph((t * 1.0, -.1, 1.26 + (.14 if (t > 0) == bool(k) else -.1)), .15, "#ffcf9e")
        for x, z in ((.2, .5), (-.3, .5)):
            sph((x, .9, z), (.16, .3, .06), mat("#1f2a33", .05, 1))


@foe
def bucket(k):
    C = mat("#1fa89a", .16, .6, 0, .3)
    shoes(k, "#0f5f57", .34)
    with lean(k, 6):
        lathe([(0, .34), (.6, .34), (.68, .5), (.86, 1.56), (.92, 1.6), (.92, 1.72), (.8, 1.72), (.76, 1.5)], lambda z: C); cyl((0, 0, 1.52), .8, .1, "#4a5460")
        q = random.Random(3)
        for j in range(11):
            a, d = j * 2.4, .16 + .05 * j
            with at(d * math.cos(a), d * math.sin(a) * .9, 1.68 + q.uniform(0, .14), rx=q.uniform(-60, 60), ry=q.uniform(-60, 60)):
                cyl((0, 0, 0), .17, .13, [STEEL, GOLD, "#9aa6b8"][j % 3], v=6); cyl((0, 0, .16), .08, .24, STEEL)
        tube([(-.9, 0, 1.6), (-.8, -.2, 2.2), (0, -.3, 2.5), (.8, -.2, 2.2), (.9, 0, 1.6)], .05, STEEL)
        eyes(1.18, .3, .23, -.72, c="#0b4a44"); grin(.76, .24, -.72)


@foe
def bubblewrap(k):
    M = mat("#bfe6ff", .04, 1, .06, 0, .9)
    shoes(k, "#3f7fb8", .34)
    with lean(k, 5):
        cyl((0, 0, 1.16), .74, 1.62, M, b=.1)
        for j in range(7):
            for i in range(9):
                a = math.pi + (i + (j % 2) * .5) * math.pi / 8.5
                if .9 < .5 + j * .23 < 1.72 and abs(math.cos(a)) < .72:
                    continue
                sph((.74 * math.cos(a), .74 * math.sin(a), .5 + j * .23), .12, M, seg=20)
        tor((0, 0, 1.98), .5, .2, M); tor((0, 0, 2.02), .22, .1, "#c99a62"); eyes(1.44, .29, .24, -.74, c="#2a6090"); grin(1.0, .22, -.8)


@foe
def duck(k):
    Y = mat("#ffd21f", .16, .9)
    with at(0, 0, 0, ry=8 if k else -8):
        lathe([(0, 0), (.7, .02), (1.0, .34), (.96, .74), (.62, 1.04), (.3, 1.1)], lambda z: Y); sph((0, .8, .9), (.3, .4, .26), Y, (30, 0, 0))
        for t in (-1, 1):
            sph((t * .92, .06, .66), (.2, .5, .32), "#ffbf0a", (0, t * 14, 0))
        sph((0, -.14, 1.6), (.72, .66, .66), Y); sph((0, -.84, 1.44), (.38, .3, .12), "#ff8a1f"); sph((0, -.8, 1.32), (.28, .24, .08), "#e86f0c"); eyes(1.76, .29, .22, -.66, c="#8a5a00"); tube([(0, 0, 2.2), (.04, .06, 2.4), (.18, .04, 2.46)], .06, Y, taper=[1.2, 1, .5])


@foe
def drum(k):
    C = mat("#e2553a", .2, .6, 0, .15)
    shoes(k, "#6b2416", .36)
    with lean(k, 5):
        cyl((0, 0, 1.16), .84, 1.62, C, b=.08); [tor((0, 0, z), .85, .07, "#b53a24") for z in (.42, .9, 1.44, 1.94)]; cyl((0, 0, 1.98), .74, .06, "#8f2c1a")
        cyl((.3, -.2, 2.04), .15, .14, STEEL); eyes(1.52, .3, .23, -.76, c="#5a1c10"); lathe([(0, -.24), (.13, -.18), (.16, -.02), (.06, .18), (0, .26)], lambda z: INK, p=(0, -.86, .9))


@foe
def sparkler(k):
    shoes(k, "#4b2a86", .22, .02, .9)
    with lean(k, 6):
        cyl((0, 0, .98), .34, 1.3, "#7a4be0", b=.08); [cyl((0, 0, z), .355, .12, GOLD, b=.02) for z in (.6, 1.0, 1.4)]
        M = mat("#fff6b0", emit=1.5)
        sph((0, 0, 1.94), .5, mat("#ffb21f", emit=.5)); eyes(1.96, .22, .17, -.42, frown=.03)
        for j in range(12):
            a = j * math.pi / 6 + (.26 if k else 0)
            L = 1.02 if j % 2 else .8
            tube([(.52 * math.cos(a), 0, 1.94 + .52 * math.sin(a)), (L * math.cos(a), -.05, 1.94 + L * math.sin(a))], .06, mat("#ffe14a", emit=1.2), taper=[1.3, .3]); sph(((L + .1) * math.cos(a), -.05, 1.94 + (L + .1) * math.sin(a)), .06, M, seg=12)


@foe
def boombox(k):
    C = "#e84fb0"
    shoes(k, "#7d1f5a", .5)
    with lean(k, 4):
        box((0, 0, 1.04), (2.4, .74, 1.36), C, .16); box((0, -.36, 1.5), (.86, .1, .3), "#2a1a3a", .04); [box((-.3 + j * .15, -.42, 1.42 + (.05 * ((j + k) % 3))), (.09, .05, .1 + .06 * ((j + k) % 3)), mat("#5bff9a", emit=1.3), .01) for j in range(5)]
        for t in (-1, 1):
            b = .06 if (t > 0) == bool(k) else 0
            cyl((t * .74, -.38 - b, .92), .43 + b * .5, .1, "#2a1a3a", (90, 0, 0), b=.03); tor((t * .74, -.44 - b, .92), .42 + b * .5, .05, STEEL, (90, 0, 0))
            sph((t * .74, -.48 - b, .92), (.27, .12, .29), WHT); sph((t * .74 - .04, -.58 - b, .9), (.15, .08, .17), "#1b1826"); tube([(t * 1.12, -.5, 1.46), (t * .44, -.52, 1.26)], .055, INK)
        tube([(-.9, 0, 1.7), (-.8, 0, 2.1), (.8, 0, 2.1), (.9, 0, 1.7)], .08, STEEL); grin(.72, .2, -.46, teeth=True); tube([(.98, .1, 1.7), (1.24, .1, 2.5)], .035, STEEL); sph((1.24, .1, 2.52), .08, GOLD)


# ============ each world's own crowd: a trooper and a runner ============
@foe
def acorn(k):
    shoes(k, "#6b4423", .28)
    with lean(k, 6):
        lathe([(0, .24), (.3, .3), (.7, .76), (.78, 1.2), (.7, 1.5)], lambda z: mat("#d9964a", .25, .6)); lathe([(.72, 1.4), (.88, 1.44), (.88, 1.66), (.66, 2.02), (.3, 2.2), (0, 2.24)], lambda z: "#7a4a22")
        for j in range(3):
            for i in range(9 - j * 2):
                a = math.pi + (i + .5) * math.pi / (9 - j * 2)
                sph(((.86 - j * .16) * math.cos(a), (.86 - j * .16) * math.sin(a), 1.62 + j * .2), .1, "#92602f", seg=16)
        tube([(0, 0, 2.2), (.06, 0, 2.46), (.2, 0, 2.58)], .1, "#5c3718"); eyes(1.12, .27, .22, -.7, c="#5c3718"); grin(.72, .2, -.7)


@foe
def ant(k):
    C = mat("#a8322c", .16, .9)
    sph((0, .8, .72), (.6, .66, .56), C); sph((0, .1, .66), (.36, .4, .36), C); sph((0, -.52, .9), (.62, .52, .56), C)
    for t in (-1, 1):
        for j, y in enumerate((-.2, .16, .52)):
            u = .12 if (j + (t > 0) + k) % 2 else 0
            tube([(t * .26, y, .62), (t * .78, y - .1, .84 + u), (t * 1.06, y - .16, .04 + u)], .065, "#6e1a18")
        tube([(t * .22, -.6, 1.36), (t * .36, -.76, 1.78), (t * .6, -1.0, 1.86)], .055, "#6e1a18"); sph((t * .62, -1.0, 1.86), .09, "#6e1a18")
    eyes(1.0, .28, .24, -.92, c="#4d0f0f"); grin(.6, .18, -1.0)


@foe
def yoyo(k):
    with at(0, 0, 1.1, ry=10 if k else -10):
        for y, c in ((-.3, "#ff3f6f"), (.3, "#d11f52")):
            cyl((0, y, 0), .96, .36, mat(c, .12, 1), (90, 0, 0), b=.14, v=72)
        cyl((0, 0, 0), .4, .4, GOLD, (90, 0, 0)); tor((0, -.48, 0), .76, .06, GOLD, (90, 0, 0)); eyes(.18, .29, .24, -.52); grin(-.3, .24, -.56)
    tube([(0, 0, 2.0), (.08 if k else -.08, 0, 2.4), (0, 0, 2.62)], .045, WHT); tor((0, 0, 2.76), .12, .04, WHT, (90, 0, 0))
    for t in (-1, 1):
        sph((t * .4, -.16 - (.2 if (t < 0) == (k == 0) else 0), .12 + (.12 if (t < 0) == (k == 0) else 0)), (.24, .34, .15), "#5a1030")


@foe
def die(k):
    with at(0, 0, .94 + (.06 if k else 0), ry=-13 if k else 13, rx=-4):
        with at(0, 0, 0, rz=-24):
            box((0, 0, 0), (1.5, 1.5, 1.5), mat("#4a4fe0", .15, .9), .24)
            for y, z in ((-.36, -.36), (.36, .36), (0, 0)):
                sph((.76, y, z), (.05, .16, .16), WHT)
            for x, y in ((-.4, -.4), (.4, .4), (-.4, .4), (.4, -.4)):
                sph((x, y, .76), (.15, .15, .05), WHT)
            eyes(.24, .33, .27, -.78); grin(-.34, .26, -.8, r=.055)


@foe
def mitten(k):
    M = mat("#3aa86a", .9, 0)
    shoes(k, "#1d5f3a", .28)
    with lean(k, 6):
        lathe([(0, .3), (.6, .32), (.64, .6), (.7, .72), (.8, 1.1), (.8, 1.66), (.6, 2.14), (.26, 2.34), (0, 2.38)], lambda z: M); sph((.86, 0, 1.28), (.3, .3, .5), M, (0, 28, 0))
        lathe([(.62, .26), (.78, .3), (.8, .5), (.76, .7), (.62, .72)], lambda z: WHT)
        for j in range(5):
            star((-.44 + .22 * j, -.72 + .1 * abs(j - 2) * .6, 1.0), .1, WHT, .05, n=6)
        eyes(1.6, .27, .23, -.72, c="#134a2a"); grin(1.24, .2, -.78)


@foe
def yarn(k):
    M = "#ff8f3d"
    with at(0, 0, .98, ry=-26 if k else 0):
        sph((0, 0, 0), .86, M)
        q = random.Random(5)
        for j in range(16):
            tor((0, 0, 0), .86, .075, "#ffa65c" if j % 2 else "#f07a26", (q.uniform(0, 180), q.uniform(0, 180), 0))
    tube([(.7, -.2, .5), (1.1, -.3, .12), (1.3, .2, .06)], .06, M); eyes(1.12, .29, .25, -.88, c="#8a3a08"); grin(.66, .22, -.94)


@foe
def rag(k):
    C = mat("#6fa8c9", .9, 0)
    shoes(k, "#2f5870", .36)
    with lean(k, 5):
        box((0, 0, 1.06), (1.7, .7, 1.3), C, .26)
        for x, z, r in ((-.6, .72, .2), (.56, 1.42, .16), (.52, .64, .13), (-.62, 1.46, .1)):
            sph((x, -.34, z), (r, .05, r * .85), "#2b2a30")
        for x, z in ((-.2, 1.56), (.24, .54), (-.76, 1.1), (.74, 1.0)):
            sph((x, -.34, z), (.07, .04, .06), "#4f8bad")
        box((0, 0, 1.76), (1.6, .66, .2), "#ffe14a", .09); eyes(1.18, .3, .23, -.44, c="#1f4356"); grin(.76, .22, -.46)


@foe
def cog(k):
    C = mat("#8fa0b8", .2, .5, 0, .5)
    with at(0, 0, 1.16, ry=18 if k else 0):
        for j in range(10):
            a = j * 36
            with at(0, 0, 0, ry=a):
                box((0, 0, 1.0), (.36, .5, .36), C, .07)
        cyl((0, 0, 0), .92, .5, C, (90, 0, 0), b=.08, v=64); tor((0, -.26, 0), .72, .05, "#5f6d82", (90, 0, 0))
    eyes(1.34, .28, .24, -.36, c="#2d3848"); grin(.84, .24, -.36)
    for t in (-1, 1):
        sph((t * .4, -.16 - (.2 if (t < 0) == (k == 0) else 0), .1 + (.1 if (t < 0) == (k == 0) else 0)), (.22, .32, .13), "#39465a")


@foe
def wad(k):
    q = random.Random(4)
    shoes(k, "#7a5a34", .32)
    with lean(k, 7):
        M = mat("#e6cfa0", .9, 0)
        o = sph((0, 0, 1.12), (.92, .74, .86), M, seg=14); [setattr(p, "use_smooth", False) for p in o.data.polygons]
        for j in range(24):
            a, z = q.uniform(0, 6.28), q.uniform(-.8, .8)
            r = math.sqrt(max(0, 1 - z * z))
            if math.sin(a) < -.3 and abs(z) < .5 and abs(math.cos(a)) < .7:
                continue
            box((.82 * r * math.cos(a), .66 * r * math.sin(a), 1.12 + .78 * z), (.5, .4, .34), "#dcc18c" if j % 2 else "#f0dcb2", .02, (q.uniform(0, 90), q.uniform(0, 90), q.uniform(0, 90)))
        eyes(1.3, .29, .24, -.78, c="#5e4322"); grin(.84, .22, -.84)


@foe
def peanut(k):
    M = mat("#fff6f8", .7, .1)
    with at(0, 0, 0, ry=10 if k else -10):
        sph((0, 0, .62), (.74, .64, .6), M); sph((0, 0, 1.12), (.56, .52, .5), M); sph((0, 0, 1.6), (.68, .6, .6), M)
        for t in (-1, 1):
            sph((t * .5, -.42, 1.4), (.13, .06, .09), "#ffb1c4")
        eyes(1.72, .26, .22, -.56, c="#7a6a78"); grin(1.26, .17, -.52); tube([(-.3, -.56, .72), (0, -.62, .64), (.3, -.56, .72)], .03, "#dccbd4")
        for t in (-1, 1):
            sph((t * .34, -.2 - (.18 if (t < 0) == (k == 0) else 0), .08), (.2, .28, .12), "#ff7a96")


@foe
def chair(k):
    C = "#e0a458"
    with lean(k, 6):
        for i, (x, y) in enumerate(((-.62, -.46), (.62, -.46), (-.62, .46), (.62, .46))):
            u = .13 if (i % 2) == k and y < 0 else 0
            box((x, y - u, .44 + u), (.2, .2, .84), "#b87b34", .05)
        box((0, 0, .94), (1.6, 1.24, .24), C, .08); [box((t * .66, .5, 1.7), (.2, .18, 1.4), "#b87b34", .05) for t in (-1, 1)]; box((0, .46, 1.86), (1.5, .2, .86), C, .1); cyl((.5, -.63, .94), .07, .05, STEEL, (90, 0, 0), v=6); cyl((-.5, -.63, .94), .07, .05, STEEL, (90, 0, 0), v=6)
        eyes(1.92, .3, .25, .3, c="#5e3a10"); grin(1.5, .24, .32)


@foe
def housekey(k):
    C = mat("#ffc62e", .12, .8, 0, .4)
    with at(0, 0, .06 if k else 0, ry=12 if k else -12):
        cyl((0, 0, 1.86), .8, .34, C, (90, 0, 0), b=.12, v=64); tor((0, -.12, 1.86), .66, .05, "#d18f0a", (90, 0, 0)); box((0, 0, .7), (.34, .3, 1.24), C, .06); [box((.3, 0, z), (.38, .28, .2), C, .05) for z in (.24, .58)]; cyl((0, 0, 2.52), .12, .4, "#d18f0a", (90, 0, 0))
        eyes(1.96, .27, .23, -.2, c="#7a5200"); grin(1.52, .2, -.22)


@foe
def carton(k):
    shoes(k, "#2c7a2f", .34)
    with lean(k, 5):
        box((0, 0, 1.12), (1.3, .92, 1.6), "#ff9d2e", .07); box((0, 0, 1.84), (1.32, .94, .2), WHT, .05); box((0, -.46, .62), (1.1, .06, .36), WHT, .03)
        sph((0, -.52, .62), (.17, .05, .16), "#ff7a1f"); sph((.1, -.54, .78), (.09, .03, .04), "#4fb65a", (0, -30, 0)); tube([(.34, 0, 1.9), (.34, 0, 2.3), (.66, -.1, 2.5)], .075, "#ff4b6e"); eyes(1.42, .29, .23, -.5, c="#8a4a00"); grin(1.02, .2, -.52)


@foe
def clip(k):
    M = mat("#a4e02e", .12, .8, 0, .3)
    with at(0, 0, .06 if k else 0, ry=10 if k else -10):
        tube([(.24, 0, .5), (.24, 0, 1.7), (.18, 0, 2.02), (-.18, 0, 2.02), (-.26, 0, 1.7), (-.26, 0, .4), (-.2, 0, .08), (.0, 0, .0), (.42, 0, .06), (.56, 0, .4), (.56, 0, 1.9), (.44, 0, 2.38), (0, 0, 2.5), (-.44, 0, 2.38), (-.58, 0, 1.9), (-.58, 0, .8)], .13, M)
        eyes(1.52, .3, .27, -.14, c="#3f6a00"); grin(.98, .2, -.16, r=.055)
    for t in (-1, 1):
        sph((t * .32, -.14 - (.18 if (t < 0) == (k == 0) else 0), .09), (.2, .28, .12), "#3f6a00")


@foe
def leaflet(k):
    with at(0, 0, 1.4 + (.1 if k else 0), ry=12 if k else -12, rx=-8):
        vs, n = [], 12
        for i in range(n + 1):
            for t in (-1, 1):
                u = i / n - .5
                vs.append((u * 1.9, .24 * math.sin(u * 6.3 + (1.2 if k else 0)), t * 1.0))
        o = T.mesh(vs, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], mat("#fdfdf6", .6, .1)); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .09
        for j, z in enumerate((.72, -.5, -.72)):
            for u0, u1 in ((-.36, .36 if j != 2 else .1),):
                tube([(u * 1.9, .24 * math.sin(u * 6.3 + (1.2 if k else 0)) - .08, z) for u in [u0 + (u1 - u0) * q / 8 for q in range(9)]], .035, "#7aa6e8")
        eyes(.2, .3, .26, -.24, c="#39608f"); grin(-.24, .2, -.22)


@foe
def reject(k):
    C = mat("#c04fe0", .16, .9)
    shoes(k, "#5a1f70", .32)
    with lean(k, 6):
        box((0, 0, 1.12), (1.36, .5, 1.36), C, .1); cyl((0, 0, 1.94), .3, .5, C, (90, 0, 0), b=.08); box((0, 0, 1.78), (.32, .48, .2), C, .05); cyl((.8, 0, 1.12), .3, .5, C, (90, 0, 0), b=.08); cyl((-.6, -.02, 1.12), .27, .56, "#7a2a94", (90, 0, 0), b=.04)
        poly((.34, -.28, .74), [(-.24, -.24), (.24, .24), (.3, .16), (-.16, -.3)][::-1], .05, "#ff5252", b=0); poly((.34, -.29, .74), [(-.24, .24), (-.3, .16), (.16, -.3), (.24, -.24)], .05, "#ff5252", b=0)
        eyes(1.4, .28, .24, -.32, x=.06, c="#4a145e"); grin(1.02, .18, -.34, x=-.04)


@foe
def pellet(k):
    M = mat("#ff8a1a", .05, 1, .15)
    with at(0, 0, .04 if k else 0):
        lathe([(0, .02), (.6, .1), (.86, .5), (.86, 1.0), (.6, 1.46), (0, 1.56)], lambda z: M); sph((-.36, -.6, 1.28), (.2, .1, .1), mat(WHT, emit=.9), (0, -30, 0)); eyes(.92, .3, .26, -.76, c="#8a3a00"); grin(.46, .22, -.84)
        for x, z, r in ((.62, .56, .07), (-.66, .5, .05), (.5, 1.2, .05)):
            sph((x, -.6, z), r, mat("#ffd08a", .1, 1, .4))


@foe
def offcut(k):
    C = mat("#35cfc0", .14, .9)
    with at(0, 0, 1.3 + (.1 if k else 0), ry=14 if k else -14, rx=14):
        cyl((0, 0, 0), 1.14, .22, C, b=.1, v=80); tor((0, 0, .06), 1.0, .1, "#169e90"); lathe([(.72, .1), (.64, .34), (.4, .5), (0, .54)], lambda z: C); [star((x, y, .16), .13, "#fff27a", .05, (0, 0, 0)) for x, y in ((-.86, .1), (.86, .1), (-.5, .74), (.5, .74))]
        eyes(.42, .28, .25, -.6, c="#0b5a52"); grin(-.02, .2, -1.1, r=.055)


@foe
def popper(k):
    shoes(k, "#8a1f4a", .24, .02, .95)
    with lean(k, 6):
        lathe([(0, .2), (.22, .24), (.44, .8), (.72, 1.56), (.8, 1.7), (.72, 1.72), (.6, 1.56)], lambda z: ["#ff4b8b", "#ffd23e"][int(z * 3.4) % 2]); C = ["#36b8f0", "#7ed04a", "#ff4b8b", "#ffd23e", "#b06cff"]
        q = random.Random(8 + k)
        for j in range(6):
            a = -1.0 + j * .4
            tube([(.3 * a, 0, 1.6), (.62 * a, -.1, 2.06), (.8 * a + q.uniform(-.1, .1), 0, 2.32), (1.1 * a, 0, 2.5)], .06, C[j % 5])
        for j in range(12):
            sph((q.uniform(-1.1, 1.1), q.uniform(-.2, .2), q.uniform(1.9, 2.7)), .08, C[j % 5], seg=14)
        eyes(1.2, .23, .2, -.58, c="#7a1038"); grin(.84, .16, -.5)


@foe
def sweet(k):
    with at(0, 0, 1.0, ry=16 if k else -10):
        sph((0, 0, 0), .78, mat("#5ad0ff", .06, 1)); [tube([(.8 * math.sin(a) * .98, -.82 * math.cos(a) * .98 if False else -.1, 0)] * 2, .01, WHT) for a in ()]
        for j in range(-1, 2):
            tor((j * .36, 0, 0), .8 * math.sqrt(1 - (j * .42) ** 2), .07, WHT, (0, 90, 0))
        for t in (-1, 1):
            with at(t * .74, 0, 0):
                for a in (-34, 0, 34):
                    with at(0, 0, 0, ry=a):
                        sph((t * .36, 0, 0), (.36, .1, .17), "#5ad0ff" if a else WHT)
        eyes(.18, .27, .24, -.74, c="#0f5f88"); grin(-.24, .2, -.8)


@foe
def streamer(k):
    C = ["#ff4b6e", "#ffd23e", "#36b8f0", "#7ed04a"]
    with at(0, 0, 1.3 + (.08 if k else 0), ry=6 if k else -6):
        with at(0, 0, .3):
            lathe([(.62, -.1), (.7, 0), (.66, .3), (.5, .56), (0, .6)], lambda z: "#ff4b6e").rotation_euler = (math.radians(90), 0, 0); sph((0, 0, .06), (.76, .5, .66), "#ff4b6e"); eyes(.22, .3, .25, -.44, c="#8a1030"); sph((0, -.5, -.26), (.24, .1, .18), "#8a1030"); [sph((t * .74, .1, .3), (.13, .2, .3), GOLD, (0, t * 30, 0)) for t in (-1, 1)]
        for j in range(5):
            x = -.52 + j * .26
            w = .16 * (1 if (j + k) % 2 else -1)
            tube([(x, 0, -.2), (x + w, 0, -.6), (x - w, 0, -1.0), (x + w, 0, -1.34)], .11, C[(j + 1) % 4], taper=[1, 1, .9, .4])


@foe
def molehill(k):
    """The mole while it is under the ground: a heap of earth, and the lamp of its hat."""
    q = random.Random(7)
    lathe([(0, 0), (1.12, 0), (1.0, .24), (.7, .56), (.3, .74 + .08 * k), (0, .78 + .08 * k)], lambda z: "#8a5a34")
    for j in range(26):
        a, d = q.uniform(math.pi, 2 * math.pi), q.uniform(.2, 1.1)
        sph((d * math.cos(a) + .05 * k, d * math.sin(a), .74 - .66 * d + .05), q.uniform(.09, .18), ["#9c6a40", "#7a4c2a", "#a97848"][j % 3], seg=14)
    lathe([(0, .74), (.36, .74), (.34, .9 + .08 * k), (.18, 1.02 + .08 * k), (0, 1.04 + .08 * k)], lambda z: GOLD); cyl((0, -.32, .88 + .08 * k), .11, .1, mat("#fffbd0", emit=1.6), (80, 0, 0))


N = 2


@T.toy(160, 160, 0, 12)
def t_td_foes(i):
    T.ortho(SIZE, EL, (0, 0, 1.42), floor=False)       # (the page puts the shadow under it)
    list(FOES.values())[i // N](i % N)


T.TOYS["td-foes"]["n"] = len(FOES) * N


# ============ the ten bosses: two steps, then two steps ANGRY (nearly beaten) ============
BOSSES = {}


def boss(f):
    BOSSES[f.__name__[2:]] = f
    return f


def crown(z, x=0, y=0, w=.42, ry=0):
    G = mat("#ffd23e", .12, .8, .12, .4)
    with at(x, y, z, ry=ry):
        lathe([(w * .92, 0), (w, .04), (w * 1.06, .22), (w * .98, .22), (w * .86, .06)], lambda z: G)
        for j in range(7):
            a = j * 2 * math.pi / 7 - math.pi / 2
            cyl((w * 1.0 * math.cos(a), w * 1.0 * math.sin(a), .34), w * .3, .3, G, r2=.01, v=12, b=0); sph((w * 1.03 * math.cos(a), w * 1.03 * math.sin(a), .52), .06, ["#ff4b6e", "#36b8f0"][j % 2], seg=14)


def glare(z, d, r, y, x=0, a=0, c=INK):
    """A boss's face. Angry (a): red-hot eyes, a big shouting mouth."""
    for t in (-1, 1):
        p = (x + t * d, y, z)
        sph(p, (r, r * .55, r * 1.12), mat("#fff3a0" if a else WHT, .1, .8, .7 if a else .1))
        sph((p[0] - t * r * .16, y - r * .5, z - r * .1), (r * .5, r * .2, r * .56), mat("#ff2a1f", emit=1.0) if a else "#1b1826"); sph((p[0] - t * r * .16 - r * .16, y - r * .7, z + r * .16), r * .17, mat(WHT, emit=1.2), seg=12)
        tube([(x + t * (d + r * 1.1), y - r * .5, z + r * (1.5 if a else 1.36)), (x + t * (d - r * .95), y - r * .66, z + r * (.62 if a else .8))], r * .28, c)


def shout(z, w, y, x=0, a=0, h=None):
    if a:
        h = h or w * .62
        sph((x, y, z), (w, .1, h), "#5a0f1c"); sph((x, y - .06, z - h * .45), (w * .6, .08, h * .4), "#ff5d78")
        [box((x + t * w * .36, y - .1, z + h * .62), (w * .4, .07, h * .5), WHT, .03) for t in (-1, 1)]
    else:
        grin(z, w, y, x, r=.05, teeth=True)


def steam(pts):
    for x, y, z in pts:
        for j, r_ in enumerate((.12, .17, .13)):
            sph((x + (.12 * j) * (1 if x > 0 else -1), y, z + .16 * j), r_, mat("#ffffff", .5, 0, .5), seg=16)


@boss
def b_bedmonster(k, a):
    W = "#8a5230"
    with lean(k, 3):
        box((0, .72, 1.3), (2.9, .24, 2.1), W, .14); [sph((t * 1.36, .7, 2.42), .2, GOLD) for t in (-1, 1)]; box((0, 0, .66), (2.7, 1.7, .5), W, .1)
        box((0, .1, 1.0), (2.6, 1.6, .5), WHT, .18); box((0, -.2, 1.16), (2.72, 1.5, .52), "#5a4fcf", .22); [star((x, y, 1.44), .13, "#ffe14a", .06, (0, 0, 0)) for x, y in ((-1.0, -.3), (1.0, -.1), (-.5, .2), (.6, .3))]
        for t in (-1, 1):
            u = .16 if (t > 0) == bool(k) else 0
            box((t * 1.1, -.74 - u, .3 + u), (.36, .36, .62), "#6a3c22", .1); sph((t * .74, .34, 1.68), (.56, .3, .4), WHT, (-26, 0, 0))
        sph((0, -.5, 1.0), (1.02, .56, .74), "#7a6cf0"); glare(1.2, .4, .3, -.98, a=a, c="#2c2470"); shout(.66, .42, -1.0, a=a)
        for t in (-1, 1):
            tube([(t * .9, -.5, .9), (t * 1.3, -.9, 1.0), (t * 1.46, -.9, 1.5 + .16 * a)], .17, "#7a6cf0", taper=[1, .9, 1]); [sph((t * 1.46 + j * .15, -.94, 1.66 + .16 * a), .1, "#7a6cf0", seg=14) for j in (-1, 0, 1)]
    crown(2.5, 0, .7, .44)


@boss
def b_tickmaster(k, a):
    R = mat("#e23b3b", .14, .8)
    with lean(k, 5):
        for t in (-1, 1):
            u = .14 if (t > 0) == bool(k) else 0
            tube([(t * .66, 0, .7), (t * .9, -.1 - u, .16 + u)], .14, GOLD); sph((t * .92, -.14 - u, .12 + u), (.26, .3, .14), GOLD)
            with at(t * .74, 0, 2.5, ry=t * 30 + (6 if k else -6)):
                lathe([(.5, 0), (.48, .14), (.3, .36), (0, .42)], lambda z: GOLD); sph((0, 0, .48), .09, GOLD)
        cyl((0, 0, 1.44), 1.2, .8, R, (90, 0, 0), b=.18, v=80); cyl((0, -.42, 1.44), 1.02, .1, WHT, (90, 0, 0), v=80); tor((0, -.46, 1.44), 1.04, .08, GOLD, (90, 0, 0))
        for j in range(12):
            q = j * math.pi / 6
            box((.86 * math.sin(q), -.5, 1.44 + .86 * math.cos(q)), (.07, .05, .18 if j % 3 == 0 else .1), "#8a1f1f", .01, (0, math.degrees(q), 0))
        glare(1.62, .34, .25, -.56, a=a, c="#5a1414"); shout(1.0, .34, -.56, a=a)
        tube([(0, -.6, 1.4), (.5 if k else .3, -.6, 1.76 if k else 1.96)], .05, INK); sph((0, -.62, 1.4), .09, GOLD)
        cyl((0, 0, 2.72), .08, .34, STEEL); box((.24 if k else -.24, 0, 2.86), (.5, .16, .16), STEEL, .05)
    crown(2.62, 0, -.1, .4)


@boss
def b_titan(k, a):
    C = mat("#e8452c", .16, .7, 0, .25)
    with lean(k, 4):
        for t in (-1, 1):
            u = .16 if (t > 0) == bool(k) else 0
            box((t * .66, -.1 - u, .28 + u), (.62, .7, .5), "#4a5464", .1)
            tube([(t * 1.2, 0, 1.5), (t * 1.5, -.2, 1.3), (t * 1.5, -.4, 1.74 + .2 * a)], .16, STEEL); poly((t * 1.5, -.42, 2.02 + .2 * a), [(-.3, .34), (-.3, -.1), (-.1, -.26), (.1, -.26), (.3, -.1), (.3, .34), (.12, .34), (.12, .04), (-.12, .04), (-.12, .34)][::-1], .2, STEEL, b=.03)
        box((0, 0, 1.24), (2.5, 1.2, 1.5), C, .12); box((0, -.62, 1.66), (2.5, .06, .1), "#8f1f12", .02); [box((t * .82, -.64, 1.92), (.3, .1, .26), STEEL, .04) for t in (-1, 1)]
        box((0, 0, 2.12), (2.56, 1.26, .34), C, .12); tube([(-.6, 0, 2.2), (-.5, 0, 2.56), (.5, 0, 2.56), (.6, 0, 2.2)], .1, "#2f3848")
        glare(1.42, .46, .31, -.64, a=a, c="#4a0f08"); shout(.82, .46, -.66, a=a)
    crown(2.62, 0, 0, .4)


@boss
def b_movingvan(k, a):
    with lean(k, 2.5):
        box((0, .5, 1.56), (2.5, 1.7, 2.0), WHT, .12); [box((x, .5, 1.56), (.34, 1.74, 2.03), "#ff9d2e", .1) for x in (-.8, .8)]; box((0, -.56, 1.0), (2.2, .9, 1.3), "#ff9d2e", .2)
        box((0, -.96, 1.36), (1.9, .16, .66), mat("#bfe6ff", .05, 1), .08); glare(1.4, .46, .3, -1.02, a=a, c="#6b3500"); box((0, -1.02, .56), (2.3, .16, .24), STEEL, .07); shout(.84, .46, -1.04, a=a)
        [sph((t * .92, -1.02, .84), .16, mat("#ff5a3c" if a else "#fff6c0", emit=1.0)) for t in (-1, 1)]
        for t in (-1, 1):
            with at(t * .92, -.6, .34, rx=40 * k):
                cyl((0, 0, 0), .36, .34, "#2a2f3a", (0, 90, 0), b=.07); cyl((t * .17, 0, 0), .16, .06, STEEL, (0, 90, 0)); box((t * .2, 0, 0), (.05, .1, .34), GOLD, .01)
        for x, z, c in ((-.7, 2.74, "#d9a05e"), (.76, 2.7, "#c98d4a")):
            box((x, .4, z), (.6, .6, .44), c, .04, (0, 0, 12)); box((x, .1, z), (.14, .06, .46), "#f3dca8", .01, (0, 0, 12))
    crown(2.6, 0, -.1, .4)


@boss
def b_housedog(k, a):
    C, D = mat("#c98a4a", .7, .1), "#8a5426"
    with lean(k, 4):
        sph((0, .5, .92), (.9, 1.0, .8), C); sph((0, -.1, .9), (.7, .4, .62), "#f6e3c4")
        for t in (-1, 1):
            u = .2 if (t > 0) == bool(k) else 0
            cyl((t * .5, -.2 - u, .34 + u), .22, .6, C, b=.1); sph((t * .5, -.34 - u, .13 + u), (.28, .36, .16), "#f6e3c4"); [sph((t * .5 + j * .13, -.64 - u, .12 + u), .06, D, seg=12) for j in (-1, 0, 1)]
        tube([(.5, 1.2, 1.2), (1.1, 1.2, 1.5), (1.2 + .2 * k, 1.0, 2.0)], .15, C, taper=[1.2, 1, .7])
        sph((0, -.3, 1.8), (.94, .8, .8), C); sph((.36, -.86, 2.02), (.36, .2, .36), D); sph((0, -1.0, 1.52), (.52, .4, .36), "#f6e3c4"); sph((0, -1.38, 1.7), (.2, .14, .14), "#2a1a14")
        for t in (-1, 1):
            tube([(t * .7, -.2, 2.3), (t * 1.12, -.3, 2.1), (t * 1.2, -.36, 1.4 + .12 * k)], .24, D, taper=[.9, 1.1, .9])
        glare(2.02, .37, .25, -1.0, a=a, c="#4a2a10"); sph((0, -1.24, 1.26), (.36, .14, .2 if a else .1), "#5a0f1c"); [cyl((t * .2, -1.34, 1.3 if a else 1.28), .06, .18, WHT, (180, 0, 0), r2=.01, b=0) for t in (-1, 1)]; sph((.06, -1.36, 1.14), (.17, .08, .16), "#ff7a96")
        tor((0, -.28, 1.14), .66, .1, "#e23b3b", (14, 0, 0)); cyl((0, -.98, .98), .17, .07, GOLD, (90, 0, 0))
    crown(2.5, 0, -.3, .42)


@boss
def b_bigmagnet(k, a):
    R = mat("#e8323c", .12, 1)
    with lean(k, 5):
        P = [(1.0 * math.cos(q * math.pi / 12), 0, 1.3 + 1.0 * math.sin(q * math.pi / 12)) for q in range(13)]
        tube([(1.0, 0, .62)] + P + [(-1.0, 0, .62)], .46, R); [cyl((t * 1.0, 0, .38), .48, .5, STEEL, b=.07) for t in (-1, 1)]
        for t in (-1, 1):
            u = .13 if (t > 0) == bool(k) else 0
            sph((t * 1.0, -.2 - u, .1 + u), (.42, .5, .14), "#3a4458")
            poly((t * 1.0, -.5, .4), [(.05, .2), (-.12, -.02), (-.01, -.02), (-.05, -.2), (.13, .04), (.02, .04)], .06, "#e8323c", b=0)
        for x, z in ((-.36, .7), (.3, .5), (0, .92)):
            tor((x, -.1, z + .06 * k), .14, .05, mat("#8fd8ff", emit=.8), (90, 0, 0)); poly((x * .4, -.2, z - .26), [(.05, .16), (-.1, -.02), (0, -.02), (-.04, -.18), (.1, .03), (.01, .03)], .05, mat("#8fe3ff", emit=1.4), b=0)
        glare(2.06, .42, .3, -.46, a=a, c="#5a0f14"); shout(1.6, .32, -.5, a=a, h=.17)
    crown(2.72, 0, 0, .42)


@boss
def b_stamper(k, a):
    C, Y = mat("#7a5bd6", .16, .7, 0, .2), mat("#ffc62e", .16, .8)
    d = .26 if k else 0
    for t in (-1, 1):
        box((t * 1.16, 0, 1.3), (.4, 1.1, 2.3), C, .1); [sph((t * 1.16, -.56, z), .07, STEEL, seg=14) for z in (.5, 1.1, 1.7, 2.2)]
    box((0, 0, .26), (2.8, 1.5, .52), "#3f3a66", .1); [box((-1.1 + j * .44, -.76, .26), (.22, .04, .5), Y if j % 2 else INK, .01, (0, 24, 0)) for j in range(6)]
    box((0, 0, 2.36), (2.8, 1.2, .5), C, .14); cyl((0, 0, 2.0 - d), .3, .8, STEEL); box((0, -.1, 1.36 - d), (1.8, 1.1, .96), Y, .14); box((0, -.1, .86 - d), (1.94, 1.2, .2), STEEL, .05)
    glare(1.5 - d, .42, .27, -.68, a=a, c="#5a3a00"); shout(1.12 - d, .36, -.68, a=a, h=.16)
    if k:
        for x in (-1.3, 1.3):
            star((x, -.8, .62), .17, mat("#fff27a", emit=1.2), .05, n=6)
    [sph((t * .9, -.62, 2.36), .13, mat("#ff3a2f" if a else "#7ed04a", emit=1.2)) for t in (-1, 1)]
    crown(2.6, 0, 0, .42)


@boss
def b_bigpresent(k, a):
    C = mat("#ff5fa8", .18, .8)
    lift = .22 if a else .05
    with lean(k, 4):
        for t in (-1, 1):
            u = .14 if (t > 0) == bool(k) else 0
            sph((t * .6, -.3 - u, .13 + u), (.36, .46, .19), "#8a1f5a")
        box((0, 0, 1.06), (2.2, 1.7, 1.6), C, .12); box((0, 0, 1.06), (.4, 1.74, 1.62), GOLD, .05); box((0, 0, 1.06), (2.24, .4, 1.62), GOLD, .05)
        for x, z in ((-.86, .5), (.84, .56), (-.88, 1.66), (.86, 1.62)):
            star((x, -.88, z), .13, WHT, .04)
        with at(0, 0, 1.98 + lift, ry=6 if k else -6):
            box((0, 0, .02), (2.44, 1.9, .42), "#ff86c0", .1); box((0, 0, .02), (.42, 1.94, .44), GOLD, .05)
            for t in (-1, 1):
                sph((t * .74, -.3, .48), (.5, .24, .3), GOLD, (0, -t * 20, 0)); sph((t * .74, -.44, .48), (.3, .14, .16), "#d18f0a", (0, -t * 20, 0))
        if a:
            q = random.Random(3 + k)
            [sph((q.uniform(-1.3, 1.3), -.9, q.uniform(1.76, 2.1)), .09, ["#36b8f0", "#7ed04a", "#ffd23e"][j % 3], seg=12) for j in range(9)]
        glare(1.3, .46, .31, -.92, a=a, c="#6b1040"); shout(.7, .44, -.94, a=a)
    crown(2.34 + lift, 0, -.1, .36)


@boss
def b_vacuumking(k, a):
    C = mat("#4a56d8", .12, 1)
    with lean(k, 4):
        [cyl((t * .82, .3, .3), .32, .26, "#2a2f3a", (0, 90, 0), b=.06) for t in (-1, 1)]
        lathe([(0, .24), (.92, .26), (1.08, .6), (1.08, 1.4), (.94, 1.94), (.6, 2.24), (0, 2.32)], lambda z: C); tor((0, 0, .78), 1.08, .09, GOLD); lathe([(1.0, 1.72), (1.04, 1.76), (.98, 1.98), (.9, 1.96)], lambda z: "#2f389e")
        glare(1.56, .4, .3, -.98, a=a, c="#1a2070")
        cyl((0, -1.06, .92), .46, .34, "#2a2f3a", (90, 0, 0), b=.06); cyl((0, -1.24, .92), .36, .04, "#0c0e18", (90, 0, 0)); tor((0, -1.24, .92), .4, .06, STEEL if not a else mat("#ff5a3c", emit=.8), (90, 0, 0))
        for j in range(3):
            q = j * 2.1 + k * 1.0
            tube([(.32 * math.cos(q + s_ * .5) * (1 - s_ * .22), -1.28, .92 + .32 * math.sin(q + s_ * .5) * (1 - s_ * .22)) for s_ in range(5)], .035, mat("#bfe0ff", emit=.8), taper=[1.4, 1.2, 1, .7, .3])
        P = [(.9, .2, 1.8), (1.5, .1, 2.2), (1.64, -.3, 1.5), (1.44, -.6, .8 + .2 * k)]
        tube(P, .17, "#6a7488"); box((1.44, -.7, .5 + .2 * k), (.66, .5, .3), "#2a2f3a", .08); sph((-1.1, -.1, 1.3), (.2, .3, .26), GOLD)
        steam([(-.9, .2, 2.2), (.8, .3, 2.3)] if a else [])
    crown(2.3, 0, 0, .46)


@boss
def b_thestatic(k, a):
    C = mat("#2f3a5c", .2, .7)
    q = random.Random(20 + k)
    with lean(k, 4):
        for t in (-1, 1):
            u = .14 if (t > 0) == bool(k) else 0
            tube([(t * .6, 0, .5), (t * .74, -.1 - u, .14 + u)], .15, GOLD); sph((t * .76, -.16 - u, .12 + u), (.28, .36, .15), GOLD)
            tube([(t * .3, .1, 2.1), (t * .8, .1, 2.86)], .05, STEEL); sph((t * .82, .1, 2.88), .13, mat("#fff04a", emit=1.4))
        box((0, 0, 1.3), (2.5, 1.2, 1.74), C, .22); box((-.18, -.56, 1.34), (1.84, .16, 1.38), "#10162a", .2); box((-.18, -.63, 1.34), (1.66, .1, 1.2), mat("#ff7a5c" if a else "#5fe0ff", emit=.55), .18)
        for j in range(16):
            box((q.uniform(-.9, .55), -.69, q.uniform(.84, 1.86)), (q.uniform(.1, .3), .02, .04), mat("#ffffff", emit=.8), 0)
        glare(1.52, .34, .27, -.72, x=-.18, a=a, c="#10162a"); shout(1.0, .36, -.72, x=-.18, a=a)
        [cyl((1.0, -.62, z), .12, .1, GOLD, (90, 0, 0)) for z in (1.8, 1.44)]; [box((1.0, -.62, .7 + j * .12), (.26, .04, .05), "#10162a", .01) for j in range(4)]
        for t in (-1, 1):
            z0 = 1.3 + .1 * t
            tube([(t * 1.3, -.2, z0), (t * 1.5, -.3, z0 + .28 * (1 if k else -1)), (t * 1.46, -.3, z0 + .1), (t * 1.8, -.4, z0 + .3 * (1 if k else -1))], .07, mat("#fff04a", emit=1.5), taper=[1.3, 1, 1, .3])
    crown(2.18, 0, 0, .4)


ANGRY = 4


@T.toy(260, 260, 0, 8)
def t_td_boss(i):
    T.ortho(4.0, EL, (0, 0, 1.62), floor=False)
    list(BOSSES.values())[i // ANGRY](i % 2, i % ANGRY // 2)


T.TOYS["td-boss"]["n"] = len(BOSSES) * ANGRY


# ============ the towers: every look seen from five sides (the page mirrors the other three) ============
SIDES = [0, 45, 90, 135, 180]            # the way it points, round from "at him"
LOOKS = []                               # (name, frames, draw(k))
TIP = "#ff7a1f"


def look(name, n, f):
    LOOKS.append((name, n, f))


def base(tier, c="#5b6b8c", r_=1.0):
    ring = [None, "#8a96ad", "#c9803e", "#dfe6f0", "#ffd23e"][tier]
    cyl((0, 0, .12), r_, .24, c, b=.07, v=64); tor((0, 0, .24), r_ * .92, .07, mat(ring, .14, .7, 0, .5))
    for j in range(tier if 1 < tier < 4 else 0):
        a = math.radians(-90 + (j - (tier - 1) / 2) * 30)
        star((r_ * 1.02 * math.cos(a), r_ * 1.02 * math.sin(a), .13), .12, GOLD, .05, (90, 0, math.degrees(a) + 90))
    if tier == 4:
        for j in range(5):
            a = math.radians(-90 + (j - 2) * 30)
            star((r_ * 1.02 * math.cos(a), r_ * 1.02 * math.sin(a), .13), .13, mat("#fff27a", emit=.4), .05, (90, 0, math.degrees(a) + 90))


def barrel(x, z, L, r_=.13, c=STEEL, tip=TIP, y0=-.3):
    cyl((x, y0 - L / 2, z), r_, L, c, (90, 0, 0), b=.02); cyl((x, y0 - L, z), r_ * 1.36, .2, tip, (90, 0, 0), b=.04); cyl((x, y0 - L - .1, z), r_ * .7, .03, "#1b1826", (90, 0, 0), b=0)


def dart(tier, br=""):
    def f(k):
        d, sp = SIDES[k % 5], k // 5
        base(tier, "#33508f"); cyl((0, 0, .46), .34, .5, "#2a3f73", b=.05)
        with at(0, 0, 0, rz=d):
            if br == "":
                B = mat(["", "#3fa9f5", "#2f86e8", "#2266d8"][tier], .16, .9)
                box((0, .06, 1.02), (.92, 1.1, .7), B, .2); [cyl((t * .48, .06, .96), .2, .14, "#1d3a78", (0, 90, 0), b=.03) for t in (-1, 1)]
                if tier == 1:
                    barrel(0, 1.04, .62, .17)
                elif tier == 2:
                    [barrel(t * .24, 1.04, .68, .15) for t in (-1, 1)]
                else:
                    cyl((0, -.56, 1.04), .4, .16, "#1d3a78", (90, 0, 0), b=.04); [barrel(.24 * math.cos(q), 1.04 + .24 * math.sin(q), .74, .115) for q in (.785, 2.356, 3.927, 5.498)]; cyl((0, .1, 1.72), .12, .66, "#1b2740", (90, 0, 0)); cyl((0, -.24, 1.72), .15, .06, mat("#9fe8ff", emit=.6), (90, 0, 0)); box((0, .1, 1.5), (.14, .2, .2), "#1b2740", .03)
                sph((0, .26, 1.44), (.34, .34, .3), mat("#d6f6ff", .05, 1, .1, 0, .45)) if tier < 3 else None
                if tier < 3:
                    for j in range(5):
                        sph((.14 * math.cos(j * 1.26), .26 + .14 * math.sin(j * 1.26), 1.42), .1, "#7ed04a", seg=14)
                    sph((0, .26, 1.54), .1, "#8fe05a", seg=14)
                else:
                    [box((t * .66, .16, .98), (.26, .5, .56), "#ff9d2e", .07) for t in (-1, 1)]
            elif br == "a":
                C = "#3c4a63"
                [tube([(t * .1, -.7, .9), (t * .4, -.86, .3)], .05, STEEL) for t in (-1, 1)]
                box((0, .3, 1.0), (.44, 1.3, .46), C, .1); box((0, .9, .92), (.34, .4, .6), "#8a5a34", .1); barrel(0, 1.06, 1.16, .11, "#1f2738", "#ff4b4b", -.24); cyl((0, .16, 1.48), .19, .9, "#1b2233", (90, 0, 0), b=.04); cyl((0, -.32, 1.48), .23, .12, GOLD, (90, 0, 0)); cyl((0, -.39, 1.48), .18, .03, mat("#ff5a5a", emit=1.0), (90, 0, 0)); [box((0, y, 1.28), (.12, .12, .14), "#1b2233", .02) for y in (-.06, .4)]
            elif br == "b":
                C = mat("#e8432c", .15, .8)
                box((0, .2, 1.02), (1.0, 1.0, .84), C, .2); cyl((0, -.36, 1.02), .46, .2, "#2f3848", (90, 0, 0), b=.05); cyl((0, -1.02, 1.02), .44, .12, "#2f3848", (90, 0, 0), b=.03)
                for j in range(6):
                    q = j * math.pi / 3 + sp * math.pi / 6
                    cyl((.29 * math.cos(q), -.78, 1.02 + .29 * math.sin(q)), .115, .94, STEEL, (90, 0, 0)); cyl((.29 * math.cos(q), -1.26, 1.02 + .29 * math.sin(q)), .125, .1, TIP, (90, 0, 0))
                for j in range(7):
                    cyl((.56 + .13 * math.sin(j * .6), .3, .5 + j * .13), .07, .34, GOLD, (90, 0, 0), b=.02)
                sph((-.5, .4, 1.5), (.2, .3, .2), "#2f3848"); box((0, .3, 1.54), (.5, .5, .2), "#a82a18", .06)
            else:
                C = mat("#ffb52e", .14, .9)
                sph((0, .24, 1.06), (.52, .68, .52), C); poly((0, .5, 1.5), [(-.05, -.2), (0, .5), (.05, -.2)], .5, "#e8432c", b=.03)
                [tor((0, -.42 - j * .2, 1.06), .36 - j * .07, .07, ["#e8432c", GOLD, "#e8432c"][j], (90, 0, 0)) for j in range(3)]; cyl((0, -.6, 1.06), .1, .8, STEEL, (90, 0, 0)); sph((0, -1.08, 1.06), .2, mat("#ff8a3c", emit=1.6)); [sph((t * .5, .2, 1.06), (.08, .24, .24), mat("#9ff0ff", emit=.6)) for t in (-1, 1)]
    return f


look("dart1", 5, dart(1)); look("dart2", 5, dart(2)); look("dart3", 5, dart(3)); look("darta", 5, dart(4, "a")); look("dartb", 10, dart(4, "b")); look("dartc", 5, dart(4, "c"))


def mortar(tier, br=""):
    def f(k):
        d = SIDES[k]
        W = ["", "#c98d4a", "#b87b38", "#a5682a", "#7a5a3a"][tier]
        base(tier, "#7a5230")
        R_ = {"": [0, .3, .36, .44][tier] if tier < 4 else 0, "a": .56, "b": .5}[br]
        with at(0, 0, 0, rz=d):
            if br != "b":
                box((0, .1, .56), (1.3, 1.2, .62), W, .06); [box((x, .1, .56), (.12, 1.24, .66), "#5e3f20", .03) for x in (-.6, .6)]; [box((0, -.52, z), (1.2, .04, .05), "#5e3f20", .01) for z in (.44, .66)]
            with at(0, .2, .8, rx=38):
                if br == "":
                    C = [None, "#e8605a", "#e04038", "#c42a24"][tier]
                    cyl((0, 0, .4), R_, 1.05 + tier * .1, mat(C, .16, .8), b=.06); tor((0, 0, .92 + tier * .05), R_ * 1.04, .09, GOLD if tier == 3 else STEEL); cyl((0, 0, .95 + tier * .05), R_ * .84, .04, "#1b1826", b=0); [tor((0, 0, z), R_ * 1.02, .05, STEEL) for z in ((.2,), (.1, .5), (.0, .34, .66))[tier - 1]]
                    box((0, 0, 1.0 + tier * .05), (R_, R_, R_), "#ffd23e", .05, (20, 14, 30))
                elif br == "a":
                    cyl((0, 0, .46), R_, 1.5, mat("#39424f", .2, .6, 0, .4), b=.08); [tor((0, 0, z), R_ * 1.04, .08, "#e8432c") for z in (-.06, .46)]; tor((0, 0, 1.2), R_ * 1.12, .14, "#e8432c"); cyl((0, 0, 1.24), R_ * .86, .05, "#120f1c", b=0); star((0, -R_ - .02, .74), .2, GOLD, .05); sph((0, 0, 1.24), (.36, .36, .3), "#4a5464")
                else:
                    lathe([(0, -.5), (.44, -.46), (.62, -.1), (.62, .4), (.48, .8), (.52, .96), (.44, .96), (.4, .8)], lambda z: mat("#c9803e", .2, .7)); cyl((0, 0, .9), .43, .06, mat("#ffb51f", .05, 1, .3)); H = mat("#ffb51f", .05, 1, .25)
                    for a, L in ((-1.57, .5), (-.9, .3), (-2.3, .36), (.4, .3), (2.6, .4)):
                        tube([(.5 * math.cos(a), .5 * math.sin(a), .98), (.6 * math.cos(a), .6 * math.sin(a), .8), (.66 * math.cos(a), .66 * math.sin(a), .8 - L)], .09, H, taper=[1, 1, 1.2])
                    tor((0, 0, .97), .47, .1, H); box((0, -.64, .16), (.5, .06, .3), "#fff3d0", .03)
            if tier == 3:
                [box((.72 + dx, .56, .4 + z), (.36, .36, .36), c, .05, (0, 0, 10 * z)) for dx, z, c in ((0, 0, "#3fa9f5"), (0, .36, "#ffd23e"))]
            if br == "a":
                [cyl((t * .82, .1, .44), .36, .16, "#2f3848", (0, 90, 0), b=.04) for t in (-1, 1)]
            if br == "b":
                box((0, .1, .42), (1.2, 1.1, .3), "#7a4a22", .08)
    return f


look("mortar1", 5, mortar(1)); look("mortar2", 5, mortar(2)); look("mortar3", 5, mortar(3)); look("mortara", 5, mortar(4, "a")); look("mortarb", 5, mortar(4, "b"))


def cage(x, y, z, R_, c, ring, blades, k, bc):
    """A desk fan's head, blowing at him."""
    with at(x, y, z):
        cyl((0, .16, 0), R_ * .4, .34, c, (90, 0, 0), b=.08); tor((0, -.12, 0), R_, .06, ring, (90, 0, 0)); tor((0, .06, 0), R_, .045, ring, (90, 0, 0))
        for j in range(blades):
            with at(0, -.03, 0, ry=j * 360 / blades + k * 120 / blades):
                sph((0, 0, R_ * .5), (R_ * .3, .05, R_ * .42), bc, (0, 16, 0))
        for j in range(8):
            q = j * math.pi / 4 + .2
            tube([(0, -.2, 0), (R_ * .6 * math.cos(q), -.2, R_ * .6 * math.sin(q)), (R_ * math.cos(q), -.12, R_ * math.sin(q))], .02, ring)
        sph((0, -.18, 0), (R_ * .22, .1, R_ * .22), ring)


def fan(tier, br=""):
    def f(k):
        ICE = mat("#dff6ff", .05, 1, .15, 0, .9)
        base(tier, "#3f8fb8")
        if br == "b":
            P = "#8a4be0"
            cyl((0, 0, .5), .6, .5, "#3a2a6a", b=.08); cyl((0, 0, 1.06), .24, 1.0, "#e9dcff"); [tor((0, 0, .8 + j * .16), .32 - j * .015, .07, "#ff9d2e") for j in range(6)]; tor((0, 0, 1.82), .46, .17, mat(P, .1, 1)); sph((0, 0, 1.96), .3, mat("#e6c4ff", emit=1.0))
            q = random.Random(60 + k)
            for j in range(5):
                a = j * 1.256 + k * .5
                x, y, z, pts = .5 * math.cos(a), .5 * math.sin(a), 1.84, []
                for i in range(5):
                    pts.append((x, y, z)); x += .17 * math.cos(a) + q.uniform(-.1, .1); y += .17 * math.sin(a); z += q.uniform(-.2, .16)
                tube(pts, .055, mat("#ffd21f", emit=.55), taper=[1.4, 1.1, 1, .8, .3])
            return
        c, ring, bc = [("#4fc3f0", "#f2fbff", "#8fd2f8"), ("#2fa3e6", "#dff2ff", "#c4ecff"), ("#1f7fd6", GOLD, "#a4e2ff")][min(tier, 3) - 1]
        if br == "a":
            c, ring, bc = "#8fd8ff", ICE, "#ffffff"
        if br == "c":
            c, ring, bc = "#2fb58a", "#f4fff8", "#a8f0c8"
        R_ = [.0, .66, .74, .82, .84][tier]
        cyl((0, .1, .5), .16, .7, c); sph((0, .1, .3), (.42, .42, .16), c); cage(0, 0, 1.0 + R_ * .5, R_, c, ring, [0, 3, 4, 5, 6][tier] if br != "c" else 4, k, bc)
        if tier == 3:
            [poly((t * .7, -.4, .3), [(-.12, 0), (.0, .44), (.12, 0)][::-1], .16, ICE, (0, t * 14, 0), .02) for t in (-1, 1)]
        if br == "a":
            for j in range(9):
                x = -.76 + j * .19
                L = .22 + .16 * ((j * 7) % 3) / 2
                cyl((x, -.1, 1.42 - math.sqrt(max(0, .72 - x * x)) - L / 2 + .02), .015, L, ICE, r2=.075, b=0)
            for j in range(5):
                q = j * 1.257 + k * .42
                star((1.04 * math.cos(q), -.3, 1.42 + 1.0 * math.sin(q) * .9), .11, mat("#ffffff", emit=.6), .04, n=6)
            [sph((x, y, .3), (.3, .24, .16), "#ffffff") for x, y in ((-.6, -.5), (.56, -.5), (0, -.72))]
        if br == "c":
            [cage(t * .86, -.1, .72, .34, c, ring, 3, k, bc) for t in (-1, 1)]
            for t, cc in ((-1, "#ff5fa8"), (1, "#ffd23e")):
                pts = [(t * (.5 + i * .13), -.3 - .02 * i, 2.02 + .16 * math.sin(i * 1.3 + k * 2.1 + t)) for i in range(6)]
                tube([(t * .5, -.1, 1.96)] + pts, .055, cc, taper=[1, 1, 1, 1, .9, .7, .4])
    return f


look("fan1", 3, fan(1)); look("fan2", 3, fan(2)); look("fan3", 3, fan(3)); look("fana", 3, fan(4, "a")); look("fanb", 3, fan(4, "b")); look("fanc", 3, fan(4, "c"))


def flag(x, y, z, h, c, k):
    cyl((x, y, z + h / 2), .04, h, STEEL)
    vs = [(x + i * .13, y - .06 * math.sin(i * 1.5 + k * 2.4), z + h - .04 - (.06 * i if j == 0 else .42 - .04 * i)) for i in range(5) for j in (0, 1)]
    o = T.mesh(vs, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(4)], mat(c)); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .05


def camp(tier, br=""):
    def f(k):
        base(tier, "#8a7a4a", 1.06)
        G = ["", "#6fb04a", "#4f9440", "#3a7a36", "#3a7a36"][tier]
        def tent(w, h, c, x=0, y=0):
            poly((x, y, .24), [(-w, 0), (0, h), (w, 0)][::-1], 1.3, mat(c, .7, .1), b=.04); poly((x, y - .67, .24), [(-w * .42, 0), (0, h * .74), (w * .42, 0)][::-1], .04, "#22331c", b=0); [tube([(x + t * w * .04, y - .7, .24 + h * .74), (x + t * w * .3, y - .74, .5), (x + t * w * .5, y - .72, .26)], .05, "#e9dfa8") for t in (-1, 1)]
        if br == "":
            tent([0, .82, .88, .94][tier], [0, 1.2, 1.36, 1.5][tier], G); flag(0, .1, 1.3 + tier * .1, .9, ["", "#ffd23e", "#ff9d2e", "#ff4b4b"][tier], k)
            if tier >= 2:
                for j in range(5):
                    a = math.radians(-90 + (j - 2) * 33)
                    abs(j - 2) < 1 or sph((1.0 * math.cos(a), 1.0 * math.sin(a), .36), (.24, .15, .13), "#d8c088", (0, 0, math.degrees(a) + 90))
            if tier == 3:
                [cyl((x, y, 1.0), .05, 1.6, "#7a5230") for x in (.7, 1.1) for y in (.1, .5)]; box((.9, .3, 1.8), (.62, .62, .1), "#7a5230", .02); box((.9, -.02, 1.96), (.62, .06, .26), "#a5743f", .02); lathe([(.48, 2.3), (0, 2.6)], lambda z: "#c42a24", p=(.9, .3, 0))
        elif br == "a":
            C = mat("#5cc24a", .3, .6)
            sph((0, .3, .86), (.92, .8, .84), C); sph((0, -.3, .74), (.76, .62, .44), C); sph((0, -.42, .4), (.7, .56, .18), "#3f9a34"); box((0, -.6, .52), (1.0, .5, .22), "#1f3a1a", .08)
            [cyl((x, -.88, .6), .08, .2, WHT, (180, 0, 0), r2=.01, b=0) for x in (-.4, -.2, 0, .2, .4)]
            for t in (-1, 1):
                sph((t * .42, -.42, 1.24), (.24, .22, .26), WHT); sph((t * .4, -.62, 1.24), (.11, .06, .14), "#1b1826"); sph((t * .2, -.88, .94), .05, "#2f7a28")
            [poly((0, .1 + j * .3, 1.62 - j * j * .1), [(-.2, 0), (0, .42), (.2, 0)][::-1], .14, "#ffb52e", (0, 0, 90), .03) for j in range(3)]; flag(.8, .4, .7, 1.3, "#ff5fa8", k)
        else:
            box((0, .3, .78), (1.7, 1.0, 1.06), "#ff5a3c", .06); box((0, .3, 1.36), (1.86, 1.16, .16), WHT, .05); box((-.0, -.21, .66), (1.1, .06, .8), "#22304a", .03)
            [box((-.86 + j * .215, -.29, 1.36), (.21, .04, .17), "#1b1826" if j % 2 else WHT, 0) for j in range(9)]
            box((0, -.56, .42), (.5, .7, .16), "#36b8f0", .07); sph((0, -.5, .54), (.17, .22, .14), mat("#bfe6ff", .05, 1)); [cyl((t * .28, y, .36), .12, .1, "#1b1826", (0, 90, 0)) for t in (-1, 1) for y in (-.76, -.36)]; tube([(.6, .4, 1.4), (.6, .4, 2.3)], .03, STEEL); sph((.6, .4, 2.34), .1, mat("#ff4b4b", emit=1.4 if k else .3)); [tor((-.7, -.6, .32 + j * .14), .15, .07, "#2a2f3a") for j in range(3)]
            cyl((-.62, .3, 1.9), .035, 1.0, STEEL); [box((-.52 + i * .15, .28 - .03 * math.sin(i + k * 2), 2.3 - j * .15), (.15, .04, .15), "#1b1826" if (i + j) % 2 else WHT, 0) for i in range(4) for j in range(3)]
    return f


look("camp1", 2, camp(1)); look("camp2", 2, camp(2)); look("camp3", 2, camp(3)); look("campa", 2, camp(4, "a")); look("campb", 2, camp(4, "b"))
N0 = [sum(n for _, n, _ in LOOKS[:j]) for j in range(len(LOOKS))]


@T.toy(168, 168, 0, 12)
def t_td_towers(i):
    T.ortho(3.36, 30, (0, 0, .98), floor=False)
    j = max(q for q in range(len(LOOKS)) if N0[q] <= i)
    LOOKS[j][2](i - N0[j])


T.TOYS["td-towers"]["n"] = sum(n for _, n, _ in LOOKS)


# ============ his own side: army guys (three ranks), dinos and racing cars; step, step, and a swing ============
def guy(tier):
    def f(k):
        G = mat(["", "#6cc04f", "#4fa53e", "#38862f"][tier], .3, .7)
        D = ["", "#4a9636", "#357a2a", "#24601e"][tier]
        with at(0, 0, 0, rz=28):
            for t in (-1, 1):
                u = {0: .16 if t > 0 else 0, 1: .16 if t < 0 else 0, 2: 0}[k]
                tube([(t * .26, 0, .7), (t * .28, -u, .3 + u * .5)], .17, G); sph((t * .28, -.1 - u, .15 + u * .5), (.21, .3, .15), D)
            lathe([(0, .5), (.42, .54), (.5, .9), (.42, 1.26), (0, 1.36)], lambda z: G); tor((0, 0, .72), .46, .07, "#5e4a24"); box((0, -.46, .72), (.16, .06, .14), GOLD, .02)
            sph((0, 0, 1.72), (.52, .48, .48), "#ffd2a4"); lathe([(.62, 1.76), (.62, 1.84), (.54, 2.1), (.3, 2.3), (0, 2.36)], lambda z: G); tor((0, 0, 1.79), .58, .06, D)
            for t in (-1, 1):
                sph((t * .19, -.44, 1.68), (.08, .05, .11), "#1b1826", seg=14); sph((t * .34, -.38, 1.52), (.1, .05, .07), "#ff9d9d", seg=14)
            tube([(-.13, -.47, 1.5), (0, -.5, 1.45), (.13, -.47, 1.5)], .03, INK)
            star((0, -.56, 2.0), .14 + .02 * tier, [None, WHT, "#dfe6f0", GOLD][tier], .05, (76, 0, 0))
            if tier >= 2:
                box((0, .46, 1.0), (.6, .3, .6), D, .1); [poly((0, -.5, 1.02 + j * .14), [(-.17, 0), (0, .1), (.17, 0), (.17, -.07), (0, .03), (-.17, -.07)][::-1], .05, GOLD, b=0) for j in range(tier - 1)]
            if tier == 3:
                [sph((t * .52, 0, 1.2), (.22, .24, .16), "#8a96ad") for t in (-1, 1)]
            jab = .4 if k == 2 else 0
            tube([(-.46, 0, 1.16), (-.5, -.4 - jab * .6, .98), (-.12, -.66 - jab, 1.02)], .13, G); tube([(.46, 0, 1.16), (.58, -.3 - jab * .6, .96), (.2, -.5 - jab, .98)], .13, G)
            box((.1, -.7 - jab, 1.02), (.18, .8, .2), "#4a5464", .05); cyl((.1, -1.2 - jab, 1.05), .1, .3, TIP, (90, 0, 0)); sph((-.12, -.7 - jab, 1.02), .13, "#ffd2a4"); sph((.2, -.5 - jab, .98), .13, "#ffd2a4")
            if k == 2:
                star((.1, -1.5 - jab, 1.05), .26, mat("#fff27a", emit=1.4), .08)
    return f


def dino(k):
    C, D = mat("#5cc24a", .3, .7), "#3f9a34"
    with at(0, 0, 0, rz=34, ry=0):
        with at(0, 0, 0, rx=12 if k == 2 else 0):
            for t in (-1, 1):
                u = {0: .2 if t > 0 else 0, 1: .2 if t < 0 else 0, 2: 0}[k]
                sph((t * .38, .1, .56), (.28, .36, .38), C); sph((t * .4, -.1 - u, .16 + u * .5), (.24, .36, .16), D)
            sph((0, .1, .92), (.56, .6, .64), C); sph((0, -.26, .86), (.4, .36, .5), "#e6f7a8"); tube([(0, .5, .7), (0, 1.0, .5), (0, 1.3, .7)], .26, C, taper=[1.2, .8, .25])
            sph((0, -.3, 1.74), (.54, .58, .46), C); sph((0, -.66, 1.6), (.44, .42, .28), C); box((0, -.76, 1.38 - (.1 if k == 2 else 0)), (.6, .5, .16), D, .07); [cyl((x, -1.02, 1.42), .055, .15, WHT, (180, 0, 0), r2=.01, b=0) for x in (-.24, -.08, .08, .24)]
            for t in (-1, 1):
                sph((t * .34, -.6, 1.96), (.15, .13, .17), WHT); sph((t * .35, -.72, 1.96), (.075, .04, .1), "#1b1826"); tube([(t * .44, -.3, 1.1), (t * .5, -.62, 1.0)], .09, C)
            [poly((0, .1 + j * .3, 1.96 - j * .4), [(-.17, 0), (0, .32), (.17, 0)][::-1], .1, "#ffb52e", (0, 0, 90), .02) for j in range(3)]


def rc(k):
    with at(0, 0, .1 if k == 2 else 0, rz=46, rx=-10 if k == 2 else 0):
        C = mat("#ff4b4b", .1, 1)
        box((0, 0, .5), (1.0, 1.8, .36), C, .15); box((0, .16, .84), (.76, .8, .4), mat("#bfe6ff", .05, 1), .14); box((0, .2, 1.04), (.7, .6, .1), C, .05); box((0, .92, .98), (1.1, .24, .08), WHT, .03); [box((t * .4, .9, .8), (.08, .14, .34), INK, .02) for t in (-1, 1)]
        for t in (-1, 1):
            for y in (-.56, .58):
                with at(t * .54, y, .32, rx=30 * k):
                    cyl((0, 0, 0), .32, .26, "#22262f", (0, 90, 0), b=.07); cyl((t * .12, 0, 0), .16, .06, GOLD, (0, 90, 0)); box((t * .15, 0, 0), (.04, .28, .07), "#22262f", 0)
            sph((t * .26, -.88, .62), (.17, .1, .17), WHT); sph((t * .24, -.97, .6), (.08, .05, .1), "#1b1826")
        tube([(-.14, -.93, .42), (0, -.96, .37), (.14, -.93, .42)], .035, INK); star((0, -.3, .7), .18, GOLD, .05, (0, 0, 0)); tube([(.36, .5, 1.0), (.4, .6, 1.8)], .025, STEEL); sph((.4, .6, 1.84), .09, mat("#ffd23e", emit=1.0))


CREW = [guy(1), guy(2), guy(3), dino, rc]


@T.toy(110, 110, 0, 15)
def t_td_crew(i):
    T.ortho(3.0, 18, (.0, 0, 1.2), floor=False)
    CREW[i // 3](i % 3)


T.TOYS["td-crew"]["n"] = 15


# ============ the ten places: floor, road, furniture, where they come in, the way out ============
# A floor is 7 squares by 7, seen from straight above, and joins itself on every side
# (whatever sticks out over an edge comes in again at the other). One unit is one square.
WORLDS = "bedroom backyard toystore attic garage moving newhouse sortline toyworks party".split()


def fuzz(c, scale=30, bump=.3, vary=.12, rough=.95):
    """Cloth, grass, concrete: a surface with a grain."""
    m = mat(c, rough, 0)
    key = "fuzz|%s|%s|%s|%s" % (c, scale, bump, vary)
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    m = m.copy(); m.name = key
    t = m.node_tree; b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    co, no, bu = t.nodes.new("ShaderNodeNewGeometry"), t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeBump")
    no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = scale, 3
    bu.inputs["Strength"].default_value, bu.inputs["Distance"].default_value = bump, .06
    t.links.new(co.outputs["Position"], no.inputs["Vector"]); t.links.new(no.outputs["Fac"], bu.inputs["Height"]); t.links.new(bu.outputs["Normal"], b.inputs["Normal"])
    base = b.inputs["Base Color"].default_value[:3]
    r_ = t.nodes.new("ShaderNodeValToRGB"); lo, hi = r_.color_ramp.elements[0], r_.color_ramp.elements[1]
    lo.position, hi.position = .3, .7; lo.color = [x * (1 - vary) for x in base] + [1]; hi.color = [min(1, x * (1 + vary)) for x in base] + [1]
    t.links.new(no.outputs["Fac"], r_.inputs["Fac"]); t.links.new(r_.outputs["Color"], b.inputs["Base Color"])
    return m


def again(f, x, y, r_=.6):
    """f at (x, y), and again wherever it hangs over the edge of the tile."""
    for dx in (-7, 0, 7):
        for dy in (-7, 0, 7):
            if -r_ < x + dx < 7 + r_ and -r_ < y + dy < 7 + r_:
                f(x + dx, y + dy)


def slab(x, y, w, h, c, z=.1, b=.04, gap=.04):
    box((x + w / 2, y + h / 2, 0), (w - gap, h - gap, z * 2), c, b)


def ground(c):
    box((3.5, 3.5, -.3), (12, 12, .4), c, .1)


def f_bedroom():
    ground(fuzz("#5b46a8", 26, .5, .16)); [box((3.5, y + .875, -.09), (12, .84, .06), fuzz("#6650b8", 26, .5, .14), .02) for y in (0, 1.75, 3.5, 5.25)]
    for x, y, r_, k in ((1.0, 1.2, .34, 0), (4.6, .6, .26, 1), (2.9, 3.0, .3, 0), (6.1, 2.6, .36, 2), (.7, 4.5, .28, 1), (4.3, 5.0, .36, 0), (2.2, 6.2, .26, 2), (6.2, 6.0, .28, 1)):
        c = fuzz(["#ffd76a", "#a896f0", "#7fd0f0"][k], 40, .4, .06)
        again(lambda a, b_: star((a, b_, -.05), r_, c, .1, (0, 0, x * 50)) if k != 2 else cyl((a, b_, -.05), r_ * .8, .1, c, b=.04), x, y)


def f_backyard():
    q = random.Random(2)
    ground(fuzz("#3f9a45", 18, .8, .22)); [box((x + .875, 3.5, -.1), (1.75, 12, .06), fuzz("#4aa950", 18, .8, .2), .02) for x in (0, 3.5)]
    for j in range(150):
        x, y, h, c = q.uniform(0, 7), q.uniform(0, 7), q.uniform(.1, .2), ["#5cbf55", "#3a8f40", "#6fcf62"][j % 3]
        again(lambda a, b_: [cyl((a + d * .05, b_ + .05 * abs(d), 0), .035, h, c, (-34, d * 26, 0), r2=.004, v=6, b=0) for d in (-1, 0, 1)], x, y, .2)
    for j in range(15):
        x, y, k = q.uniform(0, 7), q.uniform(0, 7), j % 3
        def daisy(a, b_):
            [sph((a + .07 * math.cos(i * 1.257), b_ + .07 * math.sin(i * 1.257), .03), (.05, .05, .02), [WHT, "#ffd23e", "#ff9fc4"][k], seg=10) for i in range(5)]; sph((a, b_, .05), .04, "#ffb52e", seg=10)
        again(daisy, x, y, .2)


def f_toystore():
    ground("#0d5563")
    for i in range(4):
        for j in range(4):
            slab(i * 1.75, j * 1.75, 1.75, 1.75, mat("#2b93a2" if (i + j) % 2 else "#227f8d", .22, .5), .08, .05, .05)
    for x, y, k in ((1.75, 1.75, 0), (5.25, 1.75, 1), (1.75, 5.25, 1), (5.25, 5.25, 0)):
        with at(x, y, 0, rz=45):
            box((0, 0, .02), (.44, .44, .16), mat(["#ffd23e", "#ff7f6e"][k], .2, .6), .03)


def f_attic():
    q = random.Random(5)
    ground("#3a2412")
    for j in range(7):
        off, cs = [0, 2.6, 4.4, 1.2, 3.4, 5.6, 2.0][j], ["#7d5230", "#714829", "#885b36"]
        for i, (x0, L) in enumerate(((off - 7, 3.2), (off - 3.8, 3.8), (off, 3.2), (off + 3.2, 3.8))):
            c = fuzz(cs[(j * 2 + i % 2) % 3], 5, .16, .13, .7)
            slab(x0, j, L, 1, c, .09, .035, .05); [cyl((x, y, .09), .035, .02, "#4a2e18", b=0) for x in (x0 + .14, x0 + L - .14) for y in (j + .26, j + .74)]
        x = q.uniform(.6, 6.4)
        again(lambda a, b_: [tor((a, b_, .088), r_, .012, "#6e4622") for r_ in (.07, .14)], x, j + .5, .3)


def f_garage():
    q = random.Random(8)
    ground("#3c434d")
    for i in range(2):
        for j in range(2):
            slab(i * 3.5, j * 3.5, 3.5, 3.5, fuzz("#626c79" if (i + j) % 2 else "#5a6471", 9, .22, .1, .8), .08, .05, .08)
    [box((x + .35, 1.75, .082), (.7, .16, .01), "#ffcf3a", 0) for x in (0, 1.4, 2.8, 4.2, 5.6)]
    for x, y, r_ in ((2.0, 5.1, .5), (5.6, 3.2, .36)):
        again(lambda a, b_: [sph((a + d * r_, b_ + e * r_, .08), (r_ * k, r_ * k * .8, .012), mat("#4b535e", .2, 1), seg=24) for d, e, k in ((0, 0, .9), (.7, .3, .4), (-.6, -.4, .3))], x, y, .9)
    for x, y, a in ((5.0, 5.6, 0), (1.0, 2.7, 1)):
        P = [(x + i * .22, y + (.1 if i % 2 else -.08) + i * .07 * (1 if a else -1), .078) for i in range(5)]
        tube(P, .014, "#49515c", taper=[.4, 1, 1, .8, .2])


def f_moving():
    ground("#8a5c2c")
    for i, (x, y, w, h) in enumerate(((0, 0, 4, 3), (4, 0, 3, 3), (0, 3, 3, 4), (3, 3, 4, 4))):
        slab(x, y, w, h, fuzz(["#a8743c", "#9f6c35", "#a37038", "#ad7940"][i], 14, .12, .06), .08, .03, .05)
    [box((x, 3.5, .083), (.02, 9, .008), "#b27a3a", 0) for x in [k * .5 + .25 for k in range(14)]]
    T_ = mat("#cda46a", .2, .6)
    [box(p, d, T_, .004) for p, d in (((2.0, 1.5, .09), (4.0, .34, .014)), ((5.0, 5.0, .092), (.34, 4.0, .014)))]
    for x, y in ((5.9, 6.2), (.7, .55)):
        [poly((x + d, y - .16, .09), [(-.13, 0), (0, .2), (.13, 0)][::-1], .012, "#6b4018", (0, 0, 0), 0) for d in (-.2, .2)]; [box((x + d, y - .22, .09), (.09, .2, .012), "#6b4018", 0) for d in (-.2, .2)]


def f_newhouse():
    ground("#7a5a34")
    cs = ["#bf925c", "#b3864f", "#c99d68"]
    n = 0
    for i in range(-1, 8):                       # herringbone, 1.75 to a zigzag
        for j in range(-2, 18):
            x, y = i * 1.75, j * .4375 * 1
            n += 1
            if j % 2 == 0:
                k = (i * 5 + j * 3) % 3
                slab(x, j * .4375, .875, .4375 * 2, fuzz(cs[k], 6, .1, .08, .5), .08, .025, .035); slab(x + .875, j * .4375 + .4375, .875, .4375 * 2, fuzz(cs[(k + 1) % 3], 6, .1, .08, .5), .08, .025, .035)
    for x, y, c, r_ in ((1.3, 1.6, "#ff8f7a", .26), (5.2, 2.6, "#7ac6e8", .3), (3.0, 5.2, "#ffd76a", .24), (6.2, 6.0, "#9fdc8a", .2)):
        again(lambda a, b_: [sph((a + d * r_, b_ + e * r_, .08), (r_ * k, r_ * k, .025), mat(c, .1, 1), seg=20) for d, e, k in ((0, 0, .8), (.8, .3, .3), (-.5, .7, .24), (.2, -.9, .2), (-.9, -.3, .16))], x, y, .7)


def f_sortline():
    ground("#20282e")
    for i in range(2):
        for j in range(2):
            slab(i * 3.5, j * 3.5, 3.5, 3.5, mat("#566873", .3, .4, 0, .5), .08, .04, .06)
    for i in range(14):
        for j in range(14):
            x, y = i * .5 + .25, j * .5 + .25
            with at(x, y, .08, rz=45 if (i + j) % 2 else -45):
                sph((0, 0, 0), (.17, .05, .045), mat("#7b909d", .25, .5, 0, .5), seg=16)
    [cyl((x + a, y + b_, .09), .06, .05, "#8fa3af", v=6) for x in (0, 3.5) for y in (0, 3.5) for a in (.2, 3.3) for b_ in (.2, 3.3)]


def f_toyworks():
    ground("#8a4a34")
    for i in range(2):
        for j in range(2):
            slab(i * 3.5, j * 3.5, 3.5, 3.5, mat("#b5654a" if (i + j) % 2 else "#ab5d43", .22, .7), .08, .05, .05)
    [cyl((i + .5, j + .5, .12), .27, .16, mat("#c27356" if (i // 3.5 + j // 3.5) % 2 else "#b86a4e", .22, .7), b=.04, v=32) for i in range(7) for j in range(7)]


def f_party():
    q = random.Random(12)
    ground("#5a2f7a")
    for i in range(4):
        for j in range(4):
            slab(i * 1.75, j * 1.75, 1.75, 1.75, fuzz("#8a4fb0" if (i + j) % 2 else "#7a43a0", 24, .2, .06, .7), .08, .05, .03)
    C = ["#ffd23e", "#5fd0ff", "#ff7fb8", "#9be870", "#ffffff"]
    for j in range(110):
        x, y, a, c = q.uniform(0, 7), q.uniform(0, 7), q.uniform(0, 180), C[j % 5]
        again(lambda u, v: box((u, v, .1), (.13, .07, .015), c, 0, (q.uniform(-20, 20), 0, a)) if j % 3 else cyl((u, v, .1), .05, .015, c, b=0), x, y, .2)
    for x, y, c, a in ((1.2, 2.2, C[0], 20), (4.4, 5.4, C[1], -30), (5.4, 1.4, C[2], 60)):
        def curl(u, v):
            with at(u, v, .12, rz=a):
                tube([(i * .13 - .7, .13 * math.sin(i * 1.25), .03 * math.cos(i * 1.25)) for i in range(12)], .035, c)
        again(curl, x, y, .9)


def floor_of(w):
    def f(i):
        T.ortho(7, 90, (3.5, 3.5, 0), floor=False); globals()["f_" + w]()
    return f


for _w in WORLDS:
    T.TOYS["td-floor-" + _w] = dict(w=434, h=434, n=1, cols=1, fn=floor_of(_w), solid=True)


# ---- the road: one square of it at a time. Along, along (another), up, up (another), a corner.
def planks(cs, n, c0, grain=6):
    def f(d, v):
        with at(0, 0, 0, rz=90 if d else 0):
            for j in range(n):
                box((-.5 + (j + .5) / n, 0, .06), (1 / n - .03, .94, .12), fuzz(cs[(j + v * 2 + d) % len(cs)], grain, .14, .1, .6), .03); [cyl((-.5 + (j + .5) / n, y, .125), .03, .02, c0, b=0) for y in (-.36, .36)]
    return f


def cornered(c, top):
    box((0, 0, .06), (.95, .95, .13), c, .05); top()


def r_bedroom(d, v):
    if d < 2:
        return planks(["#f0c47e", "#e6b56a", "#f6d08e"], 3, "#a87434")(d, v)
    cornered(fuzz("#eec079", 6, .14, .1, .6), lambda: star((0, 0, .13), .3, "#f7dca6", .05, (0, 0, 0)))


def r_backyard(d, v):
    q = random.Random(30 + d * 3 + v)
    box((0, 0, .0), (1.02, 1.02, .06), fuzz("#d9b878", 30, .5, .12), 0)
    for x, y, r_ in ((-.24, .22, .25), (.26, .27, .22), (.22, -.2, .27), (-.26, -.25, .23), (0, .02, .1), (-.02, -.44, .08), (.0, .46, .07)):
        sph((x + q.uniform(-.02, .02), y + q.uniform(-.02, .02), .04), (r_, r_ * q.uniform(.84, .98), .09), ["#b9b4a8", "#a9a497", "#c8c3b6"][q.randrange(3)], (0, 0, q.uniform(0, 90)), seg=28)


def r_toystore(d, v):
    c = ["#ffd98a", "#ffc9a0", "#ffe3a8"][(d + v) % 3 if d < 2 else 2]
    box((0, 0, .06), (.95, .95, .13), mat(c, .5, .3), .07); [cyl((x, y, .13), .07, .02, mat("#fff1cf" if d == 2 else "#f7bd6c", .5, .3), b=0) for x in (-.3, .3) for y in (-.3, .3)]
    if d == 2:
        cyl((0, 0, .13), .22, .03, "#ff9f7a", b=.01)


def r_attic(d, v):
    if d == 2:
        return cornered(fuzz("#c49a62", 5, .2, .14, .7), lambda: [box((0, 0, .13), (1.2, .07, .02), "#9a7440", 0, (0, 0, a)) for a in (45,)])
    with at(0, 0, 0, rz=90 if d else 0):
        for j in range(3):
            box((0, -.31 + j * .31, .06), (1.0, .29, .12), fuzz(["#c79e68", "#b98f58", "#d3ab76"][(j + v + d) % 3], 5, .2, .14, .7), .025)
        [cyl((x, -.31 + ((j + v) % 3) * .31, .125), .03, .02, "#6d4c26", b=0) for j, x in enumerate((-.4, .4))]


def r_garage(d, v):
    box((0, 0, .06), (1.0, 1.0, .12), fuzz("#a7b0bc", 22, .2, .08, .8), .02)
    if d < 2:
        with at(0, 0, 0, rz=90 if d else 0):
            [box((0, y, .125), (.6, .07, .012), "#ffcf3a", 0) for y in (-.38, .38)]
    else:
        [box((x, y, .125), (.26, .07, .012), "#ffcf3a", 0, (0, 0, a)) for x, y, a in ((-.3, .3, 45), (.3, .3, -45), (-.3, -.3, -45), (.3, -.3, 45))]


def r_moving(d, v):
    box((0, 0, .06), (.98, .98, .12), fuzz(["#f0d09a", "#ead094"][v % 2], 16, .14, .06), .02)
    if d < 2:
        with at(0, 0, 0, rz=90 if d else 0):
            [box((x, 0, .122), (.02, .94, .006), "#d9b478", 0) for x in (-.33, 0, .33)]; box((0, 0, .13), (1.0, .24, .012), mat("#c98d4a", .2, .6), 0)
    else:
        [box((0, 0, .128), (1.2, .2, .012), mat("#c98d4a", .2, .6), 0, (0, 0, a)) for a in (45, -45)]


def r_newhouse(d, v):
    for i in range(2):
        for j in range(2):
            box((-.25 + i * .5, -.25 + j * .5, .06), (.47, .47, .12), mat(["#f7f1e2", "#e7dcc4"][(i + j + v) % 2], .18, .7), .04)
    if d == 2:
        with at(0, 0, 0, rz=45):
            box((0, 0, .1), (.32, .32, .09), mat("#8fc7dc", .18, .7), .03)


def r_sortline(d, v):
    if d == 2:
        return cornered(mat("#59636f", .4, .3), lambda: [cyl((x, y, .13), .06, .03, "#8a97a5", v=6) for x in (-.33, .33) for y in (-.33, .33)])
    with at(0, 0, 0, rz=90 if d else 0):
        [box((-.375 + j * .25, 0, .06), (.21, .94, .12), mat("#4d5661" if (j + v) % 2 else "#57616d", .4, .3), .04) for j in range(4)]; [box((0, y, .13), (1.0, .06, .02), "#ffb84a", 0) for y in (-.43, .43)]


def r_toyworks(d, v):
    box((0, 0, .06), (.96, .96, .13), mat(["#c9b089", "#bfa57d", "#d6bf98"][d if d == 2 else v], .3, .5, 0, .4), .04); [sph((x, y, .13), (.055, .055, .035), "#8a734c", seg=16) for x in (-.36, .36) for y in (-.36, .36)]
    if d == 2:
        tor((0, 0, .125), .2, .035, "#8a734c")
    else:
        with at(0, 0, 0, rz=90 if d else 0):
            [box((x, 0, .13), (.05, .5, .02), "#a88f64", .008) for x in (-.14, 0, .14)]


def r_party(d, v):
    box((0, 0, .06), (.96, .96, .13), mat(["#ff9fcf", "#ffb3da", "#ffe08a"][d if d == 2 else v], .4, .4), .07)
    if d == 2:
        star((0, 0, .14), .28, "#ff7fb8", .05, (0, 0, 0))
    else:
        [cyl((x, y, .13), .07, .02, WHT, b=0) for x, y in ((-.25, .25), (.25, .25), (0, 0), (-.25, -.25), (.25, -.25))]


def r_siding(d, v):
    """The other way round, when there is a lever: a toy train's track."""
    box((0, 0, .02), (1.0, 1.0, .05), fuzz("#5f7690", 26, .4, .14), 0)
    if d < 2:
        with at(0, 0, 0, rz=90 if d else 0):
            [box((x, 0, .06), (.17, .86, .07), "#8a6240", .02) for x in (-.33, 0, .33)]; [box((0, y, .12), (1.0, .08, .08), "#c3d2e2", .02) for y in (-.26, .26)]
    else:
        cyl((0, 0, .06), .44, .09, "#6d859f", b=.03); [box((0, 0, .12), (.8, .08, .06), "#c3d2e2", .02, (0, 0, a)) for a in (0, 90)]


@T.toy(76, 76, 0, 10, solid=True)
def t_td_road(i):
    w, k = i // 5, i % 5
    T.ortho(1, 90, (0, 0, 0), floor=False)
    globals()["r_" + (WORLDS + ["siding"])[w]](min(k // 2, 2), k % 2)


T.TOYS["td-road"]["n"] = 55


# ---- what stands about: three things a place (no faces: nothing here is a bad guy)
def cubes():
    for (x, y, z, a), c, ch in zip(((-.46, 0, .36, 8), (.44, -.1, .36, -12), (0, 0, 1.06, 20)), ("#ff5a52", "#36a4f0", "#ffd23e"), (0, 1, 2)):
        with at(x, y, z, rz=a):
            box((0, 0, 0), (.7, .7, .7), c, .07); star((0, -.36, 0), .2, WHT, .04) if ch == 0 else cyl((0, -.36, 0), .19, .04, WHT, (90, 0, 0), b=.01) if ch == 1 else box((0, -.36, 0), (.3, .04, .3), WHT, .02)


def books():
    for j, (c, w, a) in enumerate((("#ff7a4a", 1.5, 4), ("#3fb57a", 1.3, -8), ("#4f7df0", 1.4, 10))):
        with at(0, 0, .15 + j * .28, rz=a):
            box((0, 0, 0), (w, .96, .26), c, .05); box((.03, -.03, 0), (w - .06, .94, .18), "#fff6e0", .02)
    sph((.1, 0, 1.24), .38, "#ff4b6e"); tor((.1, 0, 1.24), .385, .05, WHT, (20, 30, 0))


def ball():
    B = .68
    sph((0, 0, B), B, WHT); [sph((0, 0, B), (B * 1.012, B * .4, B * 1.012), c, (0, 0, a)) for c, a in (("#ff5a52", 20), ("#36a4f0", 80), ("#ffd23e", 140))]; sph((0, 0, B * 2), (.15, .15, .05), WHT)


def flowers():
    P2 = [(-.5, .1, .46, .5), (.5, .1, .44, .48), (0, .24, .72, .6), (0, -.3, .42, .52)]
    [sph((x, y, z), (r_, r_ * .9, r_ * .86), ["#3fae4e", "#37a046", "#4fbf5c", "#46b454"][j]) for j, (x, y, z, r_) in enumerate(P2)]
    for j in range(13):
        a = j * 2.4
        x, z = .78 * math.cos(a) * (.4 + .6 * ((j * 7) % 5) / 5), .62 + .44 * math.sin(a)
        y = -.62 + .2 * abs(x)
        [sph((x + .08 * math.cos(i * 1.257), y - .06, z + .08 * math.sin(i * 1.257)), (.06, .03, .06), ["#ff8fc0", "#ffffff", "#ffd23e"][j % 3], seg=10) for i in range(5)]; sph((x, y - .09, z), .045, "#ff9d2e", seg=10)


def toadstools():
    sph((.36, .2, .3), (.62, .5, .42), "#a8a89e"); sph((.7, .1, .2), (.36, .34, .28), "#bcbcb2")
    for x, y, h, r_ in ((-.42, -.2, .8, .5), (.14, -.4, .5, .32)):
        lathe([(0, 0), (r_ * .44, .02), (r_ * .32, h * .5), (r_ * .36, h)], lambda z: "#fff2dc", p=(x, y, 0)); lathe([(0, h - .04), (r_, h - .02), (r_ * .94, h + r_ * .3), (r_ * .5, h + r_ * .62), (0, h + r_ * .72)], lambda z: "#f04438", p=(x, y, 0)); [sph((x + r_ * .66 * math.cos(a), y + r_ * .66 * math.sin(a), h + r_ * .44), (r_ * .15, r_ * .15, r_ * .1), WHT, seg=14) for a in (-2.6, -1.57, -.6, .6, 2.4)]


def can():
    C = mat("#36a4f0", .15, .8)
    lathe([(0, 0), (.52, .02), (.56, .1), (.5, .86), (.44, .9), (0, .9)], lambda z: C); tube([(.46, 0, .3), (.86, 0, .6), (1.04, 0, .98)], .1, C); sph((1.07, 0, 1.02), (.2, .2, .1), "#2b86cc", (0, 34, 0)); tube([(-.46, 0, .22), (-.86, 0, .44), (-.76, 0, .9), (-.36, 0, .86)], .07, "#2b86cc"); tube([(-.3, 0, .9), (0, 0, 1.24), (.3, 0, .9)], .06, "#2b86cc"); star((0, -.54, .48), .2, WHT, .04)


def rings_():
    cyl((0, 0, .08), .7, .16, "#c98d4a", b=.05); [tor((0, 0, .32 + j * .25), .5 - j * .08, .17, c) for j, c in enumerate(("#ff5a52", "#ff9d2e", "#ffd23e", "#5cc24a", "#36a4f0"))]; sph((0, 0, 1.62), .2, "#b06cff")


def rocket():
    lathe([(0, .3), (.34, .34), (.46, .7), (.44, 1.2), (.28, 1.62), (0, 1.94)], lambda z: "#ff5a52" if z > 1.4 else WHT); cyl((0, -.42, 1.02), .19, .1, "#36a4f0", (90, 0, 0)); tor((0, -.46, 1.02), .19, .045, GOLD, (90, 0, 0))
    for a in (-90, 30, 150):
        with at(0, 0, 0, rz=a + 90):
            sph((.46, 0, .38), (.2, .06, .36), "#ff5a52", (0, -28, 0))
    cyl((0, 0, .24), .24, .2, "#4a5464", r2=.17)


def blockcar():
    box((0, 0, .5), (1.6, .8, .44), "#36a4f0", .12); box((-.1, 0, .9), (.86, .7, .46), "#ffd23e", .12); box((-.1, -.36, .92), (.6, .03, .26), "#cfeeff", .02); [cyl((x, y, .28), .28, .16, "#ff5a52", (90, 0, 0), b=.05) for x in (-.5, .52) for y in (-.4, .4)]; [cyl((x, -.5, .28), .1, .04, WHT, (90, 0, 0)) for x in (-.5, .52)]


def trunk():
    W = "#8a5a34"
    box((0, 0, .44), (1.6, .96, .84), W, .06); [box((x, 0, .44), (.14, 1.0, .88), "#c9983e", .03) for x in (-.62, .62)]
    with at(0, .46, .86, rx=-38):
        with at(0, -.46, 0):
            cyl((0, 0, 0), .5, 1.6, W, (0, 90, 0), b=.05); [cyl((x, 0, 0), .53, .14, "#c9983e", (0, 90, 0)) for x in (-.62, .62)]
    box((0, -.5, .7), (.26, .08, .3), "#ffd23e", .03); sph((-.3, -.1, .9), (.3, .26, .16), "#e06aa0"); sph((.3, -.1, .92), (.26, .26, .2), "#5cc0e0")


def oldlamp():
    cyl((0, 0, .06), .4, .12, "#7a5230", b=.04); lathe([(.12, .1), (.2, .3), (.08, .6), (.07, 1.1)], lambda z: "#c9983e"); lathe([(.66, 1.04), (.36, 1.68), (.34, 1.68), (.62, 1.04)], lambda z: mat("#ffcf7a", .6, .1, .7)); tor((0, 0, 1.05), .65, .05, "#c0503a"); [cyl((.62 * math.cos(a), .62 * math.sin(a), .95), .02, .14, "#c0503a") for a in [j * .524 for j in range(12)]]


def gramophone():
    box((0, 0, .3), (1.1, .9, .56), "#8a4a2a", .06); cyl((0, 0, .62), .42, .06, "#22202a"); cyl((0, 0, .65), .14, .02, "#e05a4a"); tube([(.4, .3, .6), (.5, .34, 1.0), (.16, .1, 1.2)], .06, GOLD)
    with at(.16, .1, 1.16, rx=58, rz=-26):
        lathe([(.07, 0), (.16, .3), (.36, .56), (.66, .7), (.62, .7), (.3, .52), (.05, .06)], lambda z: mat("#ffcf4a", .16, .8, .06, .4))
    pass; tube([(-.55, -.1, .3), (-.8, -.1, .3), (-.8, -.1, .5)], .04, STEEL)


def tyres():
    for x, y, z, a in ((-.3, 0, .18, 0), (-.26, .02, .52, 6), (-.34, 0, .86, -4)):
        tor((x, y, z), .42, .2, "#2b2f38"); [box((x + .6 * math.cos(q), y + .6 * math.sin(q), z), (.05, .12, .2), "#3f4550", .01, (0, 0, math.degrees(q))) for q in [j * .449 for j in range(14)]]
    with at(.62, -.24, .52, ry=16):
        tor((0, 0, 0), .4, .17, "#2b2f38", (90, 0, 0)); cyl((0, 0, 0), .25, .12, STEEL, (90, 0, 0)); [cyl((.13 * math.cos(q), -.08, .13 * math.sin(q)), .035, .04, "#5b6675", (90, 0, 0)) for q in (0, 1.257, 2.513, 3.77, 5.03)]


def paints():
    for x, y, z, c in ((-.42, .1, 0, "#ff5a52"), (.42, .1, 0, "#36a4f0"), (0, .06, .72, "#ffd23e")):
        cyl((x, y, z + .34), .38, .66, "#c3ccd8", b=.03); cyl((x, y, z + .32), .39, .36, c, b=.02); tor((x, y, z + .68), .36, .04, STEEL); cyl((x, y, z + .68), .34, .03, c)
    tube([(-.1, -.72, .06), (.5, -.62, .06)], .06, "#c98d4a"); box((.68, -.59, .07), (.3, .16, .12), "#f2e3c2", .03, (0, 0, 10))


def cones():
    for x, y, s_ in ((-.4, .1, 1.0), (.46, -.14, .82)):
        box((x, y, .05), (.86 * s_, .86 * s_, .1), "#ff7a1f", .04); lathe([(.34 * s_, .1), (.24 * s_, .5 * s_), (.24 * s_, .52 * s_), (.15 * s_, .86 * s_), (.09 * s_, 1.2 * s_), (0, 1.22 * s_)], lambda z: WHT if .5 * s_ < z < .84 * s_ else "#ff7a1f", p=(x, y, 0))


def carton_(x, y, z, w, h, c="#d6a05c", a=0):
    with at(x, y, z, rz=a):
        box((0, 0, h / 2), (w, w * .86, h), c, .03); box((0, 0, h / 2), (w * .2, w * .87, h + .015), "#f3dca8", .004); box((w * .26, -w * .435, h * .26), (w * .26, .01, h * .22), "#a87638", 0)


def boxes():
    carton_(-.38, .1, 0, .9, .74, a=6); carton_(.52, -.06, 0, .7, .6, "#cb934e", -12); carton_(-.2, .1, .75, .66, .56, "#dfac6a", 18)


def handtruck():
    [tube([(t * .4, .3, .2), (t * .4, .46, 1.7), (t * .3, .56, 1.86)], .05, "#ff5a52") for t in (-1, 1)]; [tube([(-.4, .34, z), (.4, .34, z)], .04, "#ff5a52") for z in (.6, 1.1, 1.6)]; box((0, -.06, .1), (.9, .7, .06), STEEL, .01); [cyl((t * .5, .34, .2), .2, .12, "#2b2f38", (0, 90, 0), b=.04) for t in (-1, 1)]; carton_(0, -.04, .13, .76, .6); carton_(.04, -.02, .74, .58, .46, "#cb934e", 10)


def plant():
    lathe([(0, 0), (.34, .02), (.46, .56), (.52, .58), (.52, .7), (0, .7)], lambda z: "#e8784a"); cyl((0, 0, .68), .44, .04, "#5a3a24")
    for j in range(9):
        a, L = j * 2.4, .66 + .24 * ((j * 5) % 3) / 2
        with at(0, 0, .7, rz=math.degrees(a)):
            sph((L * .5, 0, .5 + .1 * (j % 3)), (L * .56, .17, .07), ["#3fae5a", "#57c46a", "#2f9a4c"][j % 3], (0, -52 - 6 * (j % 3), 0))


def roller():
    cyl((-.3, .2, .34), .42, .66, "#c3ccd8", b=.03); cyl((-.3, .2, .3), .43, .34, "#5cc0e0", b=.02); cyl((-.3, .2, .68), .38, .03, "#5cc0e0"); lathe([(0, 0), (.1, .02), (.12, .3), (.05, .34)], lambda z: "#5cc0e0", p=(-.1, -.2, .34))
    box((.5, -.36, .06), (1.0, .7, .1), "#4a5464", .05); box((.5, -.36, .11), (.84, .54, .04), mat("#5cc0e0", .05, 1), .02); cyl((.5, -.36, .26), .17, .6, "#f6efdd", (0, 90, 0), b=.04); tube([(.84, -.36, .26), (.98, -.36, .3), (.98, -.1, .5), (.98, .3, .96)], .045, STEEL); tube([(.98, .24, .9), (.98, .46, 1.14)], .08, "#ff5a52")


def steps():
    [box((t * .42, -.3 + 0, .72), (.1, .12, 1.5), "#ffc62e", .03, (-14, 0, 0)) for t in (-1, 1)]; [box((t * .42, .32, .7), (.08, .08, 1.44), "#d9dfe8", .02, (16, 0, 0)) for t in (-1, 1)]; [box((0, -.44 + j * .13, .3 + j * .38), (.86, .28, .08), "#d9dfe8", .02) for j in range(3)]; box((0, .0, 1.44), (.98, .5, .1), "#ff5a52", .04)


def bins():
    for x, c in ((-.48, "#36a4f0"), (.48, "#4fbf5c")):
        lathe([(0, 0), (.34, .02), (.42, 1.0), (.42, 1.04)], lambda z: c, p=(x, 0, 0)); lathe([(.46, 1.02), (.46, 1.12), (.3, 1.26), (0, 1.3)], lambda z: c, p=(x, 0, 0)); [poly((x + .15 * math.cos(q), -.41, .58 + .15 * math.sin(q)), [(-.1, -.06), (0, .1), (.1, -.06)][::-1], .03, WHT, (0, -math.degrees(q) , 0), .006) for q in (1.57, 3.67, 5.76)]


def cans_():
    q = random.Random(3)
    box((0, 0, .5), (1.3, .9, .9), "#7e8d99", .08)
    for j in range(30):
        x, z = -.52 + (j % 6) * .21, .16 + (j // 6) * .18
        cyl((x + q.uniform(-.02, .02), -.44, z), .095, .14, ["#ff5a52", "#36a4f0", "#ffd23e", "#5cc24a", "#e8eef6"][q.randrange(5)], (90, 0, 0), b=.02, v=14)
    [cyl((-.5 + (j % 5) * .25, -.24 + (j // 5) * .28, .96), .1, .16, ["#ff5a52", "#36a4f0", "#ffd23e", "#5cc24a"][q.randrange(4)], (q.uniform(-20, 20), 90, q.uniform(0, 90)), b=.02, v=14) for j in range(10)]; [box((x, 0, .5), (.06, .94, .94), "#ffb84a", .01) for x in (-.4, .4)]


def bottles():
    box((0, 0, .26), (1.3, .86, .46), "#ff9d2e", .06); box((0, -.44, .26), (.6, .02, .16), "#8a4a10", .02)
    [lathe([(0, .3), (.14, .32), (.14, .8), (.06, 1.0), (.06, 1.2), (0, 1.2)], lambda z: mat(["#5cc24a", "#8fdcff", "#c98d4a"][(i + j) % 3], .05, 1, .1), p=(-.42 + i * .28, -.2 + j * .38, 0)) for i in range(4) for j in range(2)]


def gears():
    def g(x, y, z, r_, c, n, rot):
        with at(x, y, z, rx=rot[0], ry=rot[1], rz=rot[2]):
            cyl((0, 0, 0), r_, .2, c, b=.03, v=48); [box((r_ * 1.06 * math.cos(q), r_ * 1.06 * math.sin(q), 0), (r_ * .34, r_ * .3, .2), c, .03, (0, 0, math.degrees(q))) for q in [j * 2 * math.pi / n for j in range(n)]]; cyl((0, 0, .1), r_ * .3, .04, "#22252e")
    g(-.1, .1, .12, .74, mat("#ffb52e", .16, .6, 0, .4), 12, (0, 0, 0)); g(.3, 0, .36, .5, mat("#c3ccd8", .16, .6, 0, .5), 10, (4, -4, 10)); g(-.4, -.1, .72, .46, mat("#ff7a5a", .16, .6, 0, .3), 10, (70, 0, 24))


def pipe():
    C, B_ = mat("#4fb5c4", .16, .7, 0, .3), "#ffd23e"
    tube([(-.8, .1, 0), (-.8, .1, .8), (-.5, .1, 1.1), (.5, .1, 1.1), (.8, .1, .8), (.8, .1, 0)], .2, C); [tor(p, .22, .07, B_, a) for p, a in (((-.8, .1, .3), (0, 0, 0)), ((.8, .1, .3), (0, 0, 0)), ((-.3, .1, 1.1), (0, 90, 0)), ((.3, .1, 1.1), (0, 90, 0)))]; cyl((0, .1, 1.4), .05, .4, STEEL); tor((0, .1, 1.6), .28, .06, "#ff5a52"); [tube([(0, .1, 1.6), (.28 * math.cos(q), .1 + .28 * math.sin(q), 1.6)], .035, "#ff5a52") for q in (0, 1.57, 3.14, 4.71)]; cyl((0, -.14, 1.1), .18, .1, WHT, (90, 0, 0)); tube([(0, -.21, 1.1), (.09, -.21, 1.18)], .02, "#ff3a2f")


def parts():
    box((0, 0, .32), (1.5, 1.0, .56), "#c98d4a", .05); [box((0, -.51, z), (1.4, .04, .05), "#8a5a2a", .01) for z in (.2, .42)]; q = random.Random(6)
    for j in range(16):
        x, y, c = q.uniform(-.56, .56), q.uniform(-.34, .34), ["#ff5a52", "#36a4f0", "#ffd23e", "#5cc24a", "#b06cff"][j % 5]
        [lambda: box((x, y, .66), (.26, .26, .26), c, .04, (q.uniform(0, 60), q.uniform(0, 60), 0)), lambda: sph((x, y, .68), .15, c, seg=18), lambda: cyl((x, y, .68), .15, .2, c, (q.uniform(0, 90), 40, 0), b=.03)][j % 3]()


def balloons():
    for x, y, z, c in ((-.44, 0, 1.46, "#ff5a8a"), (.44, .04, 1.5, "#36a4f0"), (0, -.12, 1.86, "#ffd23e")):
        sph((x, y, z), (.36, .36, .43), mat(c, .06, 1, .08)); cyl((x, y, z - .45), .07, .08, c, r2=.02); tube([(x, y, z - .48), (x * .5, y, .8), (0, 0, .3)], .015, WHT)
    box((0, 0, .17), (.5, .5, .32), "#b06cff", .05); box((0, 0, .17), (.1, .52, .34), GOLD, .01)


def bigcake():
    cyl((0, 0, .06), .94, .1, WHT, b=.04); cyl((0, 0, .38), .76, .56, "#ff9fcf", b=.05, v=64); cyl((0, 0, .84), .5, .42, "#fff0d0", b=.05, v=64)
    [sph((.75 * math.cos(q), .75 * math.sin(q), .62), .11, WHT, seg=16) for q in [j * .449 for j in range(14)]]; [sph((.49 * math.cos(q), .49 * math.sin(q), 1.02), .08, "#ff5a8a", seg=16) for q in [j * .628 for j in range(10)]]
    for x, y in ((-.2, 0), (.2, 0), (0, -.16)):
        cyl((x, y, 1.2), .04, .34, "#36a4f0"); sph((x, y, 1.44), (.05, .05, .09), mat("#ffd23e", emit=1.8), seg=12)


def hats():
    for x, y, h, c, d in ((-.4, .1, 1.3, "#36a4f0", "#ffd23e"), (.46, -.1, 1.0, "#ff5a8a", WHT)):
        cyl((x, y, h / 2), .44 * h / 1.3 + .06, h, c, r2=.02, b=0, v=48); sph((x, y, h + .04), .13, d); [star((x + (.4 - z * .28) * math.cos(a), y + (.4 - z * .28) * math.sin(a) - .03, z), .09, d, .04, (72, 0, math.degrees(a) + 90)) for z, a in ((.24, -1.9), (.24, -1.1), (.6, -1.5))]; tor((x, y, .05), .44 * h / 1.3 + .04, .06, d)


ROOM = [cubes, books, ball, flowers, toadstools, can, rings_, rocket, blockcar, trunk, oldlamp, gramophone, tyres, paints, cones,
        boxes, handtruck, plant, roller, steps, plant, bins, cans_, bottles, gears, pipe, parts, balloons, bigcake, hats]


@T.toy(150, 150, 30, 10)
def t_td_room(i):
    T.ortho(2.7, 28, (0, 0, .92), floor=False); ROOM[i]()


# ---- the build pads, the lever, his flag, the way out, and where they come in, place by place
def pad(power):
    cyl((0, 0, .07), .98, .14, "#ffb52e" if power else "#3f6fb8", b=.05, v=64); cyl((0, 0, .15), .78, .06, "#ffd65a" if power else "#6fa8f2", b=.02, v=64); tor((0, 0, .17), .8, .05, mat("#ffe27a", emit=.8) if power else mat("#8fc0ff", .2, .6))
    P_ = mat("#ff6a1f" if power else WHT, .2, .7, .25)
    if power:
        poly((0, 0, .2), [(.12, .5), (-.32, -.06), (-.03, -.06), (-.14, -.5), (.32, .08), (.04, .08), (.24, .5)], .12, P_, (0, 0, 0), .03)
    else:
        [box((0, 0, .21), d, P_, .05) for d in ((.94, .3, .12), (.3, .94, .12))]
    [cyl((.89 * math.cos(q), .89 * math.sin(q), .15), .06, .04, WHT, v=16) for q in [j * 1.047 + .52 for j in range(6)]]


def lever(k):
    cyl((0, 0, .1), .72, .2, "#c8382a", b=.06, v=56); tor((0, 0, .2), .64, .06, WHT); box((0, 0, .24), (.76, .34, .16), "#4a1512", .05)
    with at(0, 0, .26, ry=-36 if k else 36):
        cyl((0, 0, .5), .07, 1.0, STEEL); sph((0, 0, 1.04), .2, mat("#ffd23e", .1, 1))


def banner():
    cyl((0, 0, .06), .3, .12, "#5b6b8c", b=.03); cyl((-.0, 0, .9), .05, 1.7, STEEL); sph((0, 0, 1.78), .09, GOLD); poly((.05, 0, 1.36), [(0, .36), (0, -.36), (.92, -.1), (.92, .22)], .08, "#ff4b4b", b=.02); star((.36, -.06, 1.38), .2, WHT, .04)


def door():
    W, F = "#e8602f", "#fff2dc"
    [box((t * .62, 0, .98), (.18, .4, 1.96), F, .05) for t in (-1, 1)]; box((0, 0, 2.02), (1.5, .44, .22), F, .06); box((0, .1, .96), (1.1, .06, 1.8), mat("#ffe48a", emit=1.0), 0)
    with at(-.52, -.08, 0, rz=-52):
        box((.5, 0, .96), (1.0, .1, 1.78), W, .03); [box((.5, -.06, z), (.66, .03, h), "#ff8a5a", .03) for z, h in ((1.36, .62), (.56, .68))]; sph((.86, -.12, .92), .08, GOLD)
    box((0, -.3, .03), (1.3, .7, .06), "#7ac66a", .03); star((0, -.24, 2.04), .15, GOLD, .05)


def e_bedroom():
    box((0, .5, .7), (1.5, .14, 1.4), "#4f8fe0", .07); [sph((t * .7, .5, 1.42), .13, GOLD) for t in (-1, 1)]; box((0, -.1, .44), (1.4, 1.3, .34), WHT, .1); box((0, -.3, .6), (1.46, 1.0, .24), "#ff7a9a", .11); sph((0, .24, .74), (.46, .24, .16), WHT); [box((t * .6, -.66, .14), (.14, .14, .28), "#3a6db0", .02) for t in (-1, 1)]; [star((x, -.4, .73), .13, WHT, .03, (0, 0, 0)) for x in (-.4, .4)]; sph((0, -.72, .22), (.4, .06, .17), "#1b1330")


def e_backyard():
    lathe([(.62, 0), (.46, .24), (.42, 1.0), (.5, 1.2)], lambda z: "#8a5a34"); sph((0, -.4, .46), (.26, .12, .36), "#24140a"); [sph(p, r_, c) for p, r_, c in (((-.5, .1, 1.5), .5, "#3fa04c"), ((.5, .1, 1.5), .5, "#3a9646"), ((0, .1, 1.86), .58, "#4fb85c"), ((0, -.2, 1.44), .44, "#58c266"))]; [sph((x, y, z), .1, "#ff5a52", seg=16) for x, y, z in ((-.5, -.36, 1.5), (.46, -.34, 1.62), (.02, -.44, 1.9))]


def e_toystore():
    box((0, .1, .9), (1.6, .7, 1.8), "#ff7a9a", .08); [box((-.64 + j * .32, -.36, 1.5), (.32, .5, .1), WHT if j % 2 else "#ff4b6e", .03, (28, 0, 0)) for j in range(5)]; box((0, -.26, .6), (.66, .06, 1.1), "#2a1838", .05); box((0, -.2, 1.94), (1.1, .2, .34), GOLD, .08); star((0, -.32, 1.94), .13, WHT, .04); [box((t * .58, -.26, .7), (.34, .05, .5), "#bfefff", .04) for t in (-1, 1)]


def e_attic():
    box((0, .0, .4), (1.6, .9, .76), "#a5622e", .1); [box((x, 0, .4), (.12, .94, .8), "#e0a83e", .03) for x in (-.56, .56)]
    with at(0, .42, .8, rx=-62):
        box((0, -.44, .1), (1.6, .88, .24), "#b56e36", .08)
    box((0, 0, .76), (1.4, .72, .05), "#1b1016", .02); [star((x, -.05, z), .12, mat("#fff27a", emit=1.0), .04) for x, z in ((-.4, 1.0), (.1, 1.2), (.46, .96))]


def e_garage():
    box((0, .2, 1.0), (1.7, .5, 2.0), "#5f7fae", .06); box((0, -.06, .5), (1.24, .06, .96), "#161c28", .02); [box((0, -.08, 1.06 + j * .16), (1.24, .1, .14), "#e6edf6" if j % 2 else "#cfd9e6", .03) for j in range(4)]; box((0, -.1, 1.8), (1.3, .1, .2), GOLD, .04); [sph((t * .68, -.12, 1.8), .09, mat("#ff5a3a", emit=1.2)) for t in (-1, 1)]


def e_moving():
    box((0, 0, .46), (1.5, 1.0, .9), "#d6a05c", .03); box((0, -.02, .9), (1.36, .84, .04), "#2a1608", 0); [box((t * .98, 0, .98), (.62, .98, .05), "#e6b774", .01, (0, t * 26, 0)) for t in (-1, 1)]; box((0, -.72, .82), (1.46, .5, .05), "#e6b774", .01, (42, 0, 0)); box((0, .68, 1.06), (1.46, .5, .05), "#cb934e", .01, (-60, 0, 0)); [poly((x, -.51, .3), [(-.13, .02), (0, .2), (.13, .02), (.05, .02), (.05, -.16), (-.05, -.16), (-.05, .02)][::-1], .02, "#8a5a2a", b=0) for x in (.36, .62)]


def e_newhouse():
    box((0, .3, .8), (1.5, .8, 1.6), "#fff0d0", .05); poly((0, .3, 1.58), [(-.95, 0), (0, .8), (.95, 0)][::-1], .9, "#e8583c", b=.05); box((0, -.12, .5), (.56, .06, 1.0), "#3a2418", .04); [box((t * .5, -.12, 1.0), (.3, .05, .34), "#9fe0ff", .03) for t in (-1, 1)]; cyl((.5, .3, 2.1), .12, .6, "#c0503a")


def e_sortline():
    box((0, .2, 1.1), (1.6, .8, 1.5), "#4fae62", .08); box((0, -.24, .66), (1.1, .1, .7), "#10181c", .04); [box((-.42 + j * .21, -.32, .72), (.17, .03, .6), "#2f3a42", .01) for j in range(5)]; [poly((.3 * math.cos(q), -.24, 1.46 + .3 * math.sin(q)), [(-.17, -.1), (0, .16), (.17, -.1)][::-1], .06, WHT, (0, -math.degrees(q) + 90, 0), .01) for q in (1.57, 3.67, 5.76)]; [cyl((x, -.44, .16), .12, .3, STEEL, (90, 0, 0)) for x in (-.4, 0, .4)]


def e_toyworks():
    box((0, .2, .8), (1.7, .8, 1.6), "#d0674a", .05); [poly((-.56 + j * .56, .2, 1.58), [(-.28, 0), (-.28, .4), (.28, 0)][::-1], .82, "#8fa3b5", b=.02) for j in range(3)]; box((0, -.22, .46), (.9, .06, .84), "#1c1410", .03); [cyl((x, .4, 2.0), .14, .8, "#e8ddc8") for x in (.3, .62)]; [sph((x, .4, z), r_, WHT) for x, z, r_ in ((.34, 2.5, .17), (.7, 2.6, .2))]; [box((t * .64, -.22, 1.1), (.24, .05, .24), mat("#ffe27a", emit=.6), .02) for t in (-1, 1)]


def e_party():
    [cyl((t * .7, 0, .8), .08, 1.6, WHT) for t in (-1, 1)]; [cyl((t * .7, 0, .24 + j * .4), .083, .2, "#ff5a8a", b=0) for t in (-1, 1) for j in range(4)]
    for j in range(11):
        q = j * math.pi / 10
        sph((.76 * math.cos(q), 0, 1.56 + .62 * math.sin(q)), .19, ["#ff5a8a", "#ffd23e", "#36a4f0", "#7ed04a", "#b06cff"][j % 5])
    box((0, -.02, 1.44), (1.24, .06, .36), GOLD, .06); [star((x, -.08, 1.44), .11, "#ff5a8a", .04) for x in (-.36, 0, .36)]


MARKS = [lambda: pad(0), lambda: pad(1), lambda: lever(0), lambda: lever(1), banner, door] + [globals()["e_" + w] for w in WORLDS]


@T.toy(150, 150, 16, 8)
def t_td_marks(i):
    T.ortho(2.7 if i < 4 else 3.0, 30 if i < 4 else 24, (0, 0, .92 if i < 4 else 1.05), floor=False); MARKS[i]()

# ---- behind the fort's home page: the fort itself, on a hill of blanket at night, and
# the toys on their way up. The words are pale, so nothing under them is bright.
@T.place
def p_fort():
    T.sky("#0d1536", "#33408f", light="#8f9cf0", power=.7, mid="#1d2a63")
    T.sun((50, 0, -36), 1.5, c="#c3ceff")
    T.cam((0, -16, 6.8), (0, 0, 4.9), 42)
    C, R = (0, 11, -2.5), (11, 8, 10)
    def on(x, a, up=0):                             # a place on the hill: x across, a degrees down its front
        k = math.sqrt(1 - (x / R[0]) ** 2); a = math.radians(a)
        p = [C[0] + x, C[1] - R[1] * k * math.sin(a), C[2] + R[2] * k * math.cos(a)]
        n = [(p[i] - C[i]) / R[i] ** 2 for i in range(3)]; m = math.sqrt(sum(v * v for v in n))
        return tuple(p[i] + n[i] / m * up for i in range(3))   # `up`: straight out of the blanket
    sph(C, R, fuzz("#2c3f86", 60, .25, .1), seg=128)
    q = random.Random(5)
    for j in range(-4, 5):                          # its stitches
        tube([on(j * 1.7, a) for a in range(0, 92, 4)], .035, "#4a60ad")
    for a in range(12, 90, 13):
        tube([on(-7.4 + i * .5, a) for i in range(30)], .035, "#4a60ad")
    way = lambda a: 2.3 * math.sin((a - 8) / 13.5) if a > 8 else 0
    road = [(way(a), a) for a in range(0, 110, 2)]
    tube([on(x, a, -.5) for x, a in road], .78, "#7a6a8c"); tube([on(x, a, -.3) for x, a in road], .64, "#b58f63")
    def stand(f, x, a, sc=1.0, rz=0):
        with at(*on(x, a, -.05), rz=rz, s=sc):
            f()
    with at(0, 10.2, 7.35, s=.92):                  # the fort, out of his blocks
        glow = mat("#ffd980", .5, 0, 3.0)
        W = ["#ff6f61", "#ffd23e", "#4aa8f0", "#7ed07a"]
        def turret(x, y, r_, h, c, roof):
            cyl((x, y, h / 2), r_, h, c, b=.05); cyl((x, y, h + .06), r_ * 1.2, .2, WHT, b=.05)
            for j in range(8):
                g = j * math.pi / 4 + .39
                box((x + r_ * 1.08 * math.cos(g), y + r_ * 1.08 * math.sin(g), h + .26), (.2, .2, .24), WHT, .03, (0, 0, math.degrees(g)))
            if roof:
                lathe([(r_ * 1.02, h + .2), (r_ * .5, h + .8), (0, h + 1.35)], lambda z: roof, p=(x, y, 0)); cyl((x, y, h + 1.6), .03, .6, WHT); poly((x + .02, y, h + 1.72), [(0, -.16), (.5, 0), (0, .16)], .04, GOLD, b=0)
            box((x, y - r_, h * .62), (.26, .1, .42), glow, .06)
        box((0, .3, .75), (3.6, 1.2, 1.5), "#e9eefb", .05)
        for j in range(7):
            box((-1.5 + j * .5, -.24, 1.62), (.3, .22, .28), "#e9eefb", .03)
        for i in range(6):                          # the blocks it is made of
            for j in range(3):
                box((-1.5 + i * .6, -.33, .26 + j * .5), (.56, .06, .46), W[(i + j * 2) % 4], .05) if not (i in (2, 3) and j < 2) else None
        box((0, -.36, .5), (.98, .1, 1.0), "#3a2418", .1); [box((t * .2, -.42, .5), (.32, .06, .9), "#8a5a34", .03) for t in (-1, 1)]; sph((.1, -.48, .5), .06, GOLD)
        turret(-1.95, .1, .52, 2.0, "#4aa8f0", "#ff6f61"); turret(1.95, .1, .52, 2.0, "#ff6f61", "#4aa8f0"); turret(0, .7, .78, 2.5, "#ffd23e", "#8a5ff0")
        star((0, -.4, 1.32), .24, GOLD, .08)
    T.lamp((0, 7.4, 8.9), 160, "#ffd7a0", .8)
    stand(lambda: dart(3)(1), -2.9, 17, .66, 14); stand(lambda: mortar(3)(3), 3.7, 19, .66, -14); stand(lambda: fan(2)(0), -.9, 27, .62, 16); stand(lambda: camp(2)(0), 3.7, 37, .62, -10)
    for k, (n, a) in enumerate((("sock", 17), ("knight", 30), ("duck", 41), ("blob", 51), ("battery", 60), ("pinata", 70), ("acorn", 80))):
        x = way(a)
        stand(lambda: FOES[n](k % 2), x, a, .62)
    q = random.Random(12)
    for k in range(90):
        x, z = q.uniform(-14, 14), q.uniform(12, 34)
        if abs(x) < 6 and z > 15.4:
            continue                                # no star behind "Fort Josh": MEASURED, columns 230 to 675 of the picture, rows 48 to 131 (and 62 px lower on his phone, under the clock)
        sph((x, 44, z), q.uniform(.03, .09), mat(q.choice(["#ffffff", "#ffeec2", "#cfe0ff"]), .5, 0, 3), seg=10)


if __name__ == "__main__":
    T.main()
