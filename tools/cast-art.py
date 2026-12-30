#!/usr/bin/env python3.11
"""📚 The people in his little books (scripts/story-scenes.js): Josh, his family and
the children the books talk about, from their hair to their shoes, in the few poses
the stories need. The same workshop and the same faces as tools/buddy-art.py.

    python3 tools/cast-art.py cast --out assets/toys
    python3 tools/cast-art.py cast --draft --only 0,3,8 --out /tmp/look
    python3 tools/cast-art.py st-snow st-farm --out assets/toys      the books' own places
    python3 tools/cast-art.py --names        the frames, in order (CAST in story-scenes.js)

One picture a pose. A test holds the names here to the names the page uses.
"""
import importlib.util, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("buddy_art", os.path.join(HERE, "buddy-art.py"))
B = importlib.util.module_from_spec(_s)
_s.loader.exec_module(B)
A = B.A
A.TOYS.clear()
for _n in "mat sph box cyl tor tube lathe star smile cheeks at INK".split():
    globals()[_n] = getattr(A, _n)
WHT, shade = B.WHT, B.shade

# skin, hair, its style, shirt, trousers
WHO = {
    "josh": B.FRIENDS["josh"] + ("#3f62ad",),
    "mom": B.FAMILY[0] + ("#4a5b8c",), "dad": B.FAMILY[1] + ("#4b566e",),
    "gma": B.FAMILY[2] + ("#5b4a72",), "gpa": ("#f1c9a5", "#e4e6ec", "short", "#3f9a63", "#6b5a48"),
    "boy": ("#d9a066", "#3a2417", "wavy", "#ff8f2e", "#3f62ad"),            # a boy; 哥哥
    "girl": ("#f3d0aa", "#4a2a1a", "tails", "#e5383b", "#3f62ad"),          # a girl in a red shirt; 姐姐
    "sis": ("#f6d9b8", "#1b1b22", "bobs", "#ff86b8", "#8f6be0"),            # 妹妹
    "bro": ("#f1c9a5", "#2a1c16", "tuft", "#ffcf33", "#37a6a0"),            # 弟弟
}
POSES = {
    "josh": "stand cheer hold sit oh run point doze bed".split(),
    "mom": "stand cheer hold sit".split(), "dad": "stand cheer hold sit".split(),
    "gma": "stand cheer hold sit".split(), "gpa": "stand cheer hold sit".split(),
    "boy": "stand cheer hold sit".split(), "girl": "stand cheer hold sit".split(),
    "sis": "stand cheer hold bed".split(), "bro": "stand cheer hold bed".split(),
}
CAST = [w + "-" + p for w in WHO for p in POSES[w]] + ["josh-rain", "bro-rain", "king-stand", "king-cheer"]
WHO["king"] = ("#f1c9a5", "#8a5a34", "wavy", "#7a4fd0", "#5b3aa8")


def hand(x, y, z, c, up=0):
    sph((x, y, z), (.21, .19, .21), c)
    for k in range(3) if up else ():
        sph((x + (k - 1) * .13, y - .02, z + (.2 if k != 1 else .26)), (.065, .065, .13), c, (0, (k - 1) * 16, 0))


def arms(shirt, skin, how):
    for s in (-1, 1):
        if how == "cheer":
            tube([(s * .48, -.02, 1.5), (s * 1.0, -.08, 1.72), (s * 1.34, -.14, 2.42)], .17, shirt); hand(s * 1.38, -.15, 2.62, skin, 1)
        elif how == "hold":                  # both hands out in front, for whatever the page puts in them
            tube([(s * .46, -.04, 1.48), (s * .9, -.44, 1.16), (s * .52, -1.0, 1.12)], .17, shirt); hand(s * .46, -1.12, 1.14, skin)
        elif how == "oh":                    # hands at his cheeks
            tube([(s * .46, -.04, 1.5), (s * 1.18, -.4, 1.5), (s * .86, -.86, 2.08)], .165, shirt); hand(s * .84, -.88, 2.24, skin)
        elif how == "point" and s > 0:       # look, over there!
            tube([(.46, -.04, 1.5), (1.0, -.14, 1.56), (1.56, -.2, 1.74)], .17, shirt); hand(1.68, -.22, 1.79, skin)
            sph((1.94, -.24, 1.87), (.17, .07, .07), skin, (0, -18, 0))
        elif how == "run":
            tube([(s * .46, -.02, 1.5), (s * 1.06, -.1 - .3 * (s > 0), 1.3), (s * 1.0, -.4, 1.3 + s * .52)], .17, shirt); hand(s * 1.0, -.46, 1.36 + s * .66, skin)
        elif how in ("sit", "doze"):
            tube([(s * .46, -.02, 1.5), (s * .92, -.24, 1.2), (s * .62, -.8, .98)], .17, shirt); hand(s * .56, -.9, .96, skin)
        else:
            tube([(s * .46, -.02, 1.5), (s * .84, -.06, 1.24), (s * .9, -.16, .9)], .17, shirt); hand(s * .9, -.18, .74, skin)


def legs(pants, shoe, how):
    for s in (-1, 1):
        if how in ("sit", "doze"):           # on the ground, his shoes to us
            tube([(s * .3, -.1, .72), (s * .4, -.7, .62), (s * .5, -1.2, .52)], .25, pants)
            sph((s * .54, -1.42, .56), (.27, .2, .36), shoe)
        elif how == "run":
            with at(s * .28, .02, .82, ry=-34 * s - 6, rx=0):
                cyl((0, 0, -.36), .23, .74, pants, b=.08); sph((s * .02 + .08, -.12, -.76), (.36, .27, .2), shoe)
        else:
            with at(s * .3, .02, .78, ry=-s * (9 if how == "cheer" else 3)):
                cyl((0, 0, -.32), .235, .66, pants, b=.08); sph((s * .03, -.12, -.68), (.29, .4, .2), shoe)


def hair(style, c):
    if style == "tails":                     # two tails with red bobbles
        B.hair("bowl", c)
        for s in (-1, 1):
            tor((s * 1.02, .1, 2.92), .13, .07, "#ff4d5e", (0, 90, 0))
            tube([(s * 1.06, .1, 2.92), (s * 1.42, .1, 2.8), (s * 1.44, .02, 2.18)], .25, c, taper=[.7, 1.2, .5])
    elif style == "bobs":                    # two little buns
        B.hair("bowl", c)
        for s in (-1, 1):
            sph((s * .66, .16, 3.72), .32, c); tor((s * .6, .16, 3.52), .2, .06, "#ffe14d", (0, s * 24, 0))
    elif style == "tuft":                    # a very small boy: not much hair yet
        sph((0, .24, 2.98), (1.0, .86, .8), c)
        for x, a in ((-.22, -30), (0, 4), (.22, 34)):
            sph((x, -.5, 3.44), (.15, .14, .34), c, (18, a, 0))
    else:
        B.hair(style, c)


def head(who, how):
    skin, hc, style, shirt, _ = WHO[who]
    shut = how in ("doze", "bed")
    sph((0, 0, 2.68), (.97, .88, .92), skin)
    hair(style, hc)
    for s in (-1, 1):
        sph((s * .97, 0, 2.56), (.14, .16, .2), skin)
        if shut:
            tube([(s * .36 - .16, -.85, 2.68), (s * .36, -.9, 2.59), (s * .36 + .16, -.85, 2.68)], .038, INK)
        else:
            B.eye((s * .36, -.83, 2.68), .16 if how == "oh" else .15, white=False)
        if how == "oh":
            with at(s * .37, -.84, 3.02, ry=-s * 10):
                tube([(-.14, .03, 0), (0, -.02, .05), (.14, .03, 0)], .038, shade(hc, .12))
    if who == "gpa":                         # his moustache and his round glasses
        for s in (-1, 1):
            tor((s * .36, -.88, 2.68), .25, .03, "#8a5a34", (90, 0, 0))
            sph((s * .2, -.9, 2.42), (.24, .1, .1), "#f4f5f8", (0, s * 14, 0))
        tube([(-.11, -.93, 2.7), (0, -.95, 2.73), (.11, -.93, 2.7)], .026, "#8a5a34")
    if who == "king":
        cyl((0, .05, 3.62), .62, .3, "#ffc93c", b=.05)
        for k in range(8):
            a = k * math.pi / 4
            cyl((.56 * math.sin(a), .05 - .56 * math.cos(a), 3.9), .15, .42, "#ffc93c", r2=.02, b=.02); sph((.56 * math.sin(a), .05 - .56 * math.cos(a), 4.14), .08, ["#ef4a43", "#3f82ea"][k % 2])
    if how == "oh":
        sph((0, -.87, 2.24), (.13, .06, .17), "#8c2f3c")
    elif how in ("cheer", "run"):
        B.grin((0, -.86, 2.27), .27)
    elif shut:
        smile((0, -.88, 2.36), .13, .04, drop=.5)
    else:
        smile((0, -.87, 2.34 if who == "gpa" else 2.36), .22 if who == "gpa" else .27, .045, drop=.6)
    cheeks(.6, -.72, 2.4, .13)


def person(who, how):
    skin, hc, style, shirt, pants = WHO[who]
    legs(pants, WHT if who in ("josh", "boy", "girl", "sis", "bro") else "#5a4638", how)
    lathe([(0, .62), (.5, .62), (.66, .82), (.64, 1.2), (.46, 1.66), (.3, 1.82), (0, 1.84)], lambda z: pants if z < .8 else shirt)
    tor((0, -.01, 1.76), .3, .075, shade(shirt, -.22))
    if who == "josh":
        star((0, -.66, 1.3), .2, "#ffd23e", .08)
    elif who in ("dad", "gpa"):
        for z in (1.02, 1.3, 1.56):
            sph((0, -.67 + (z - 1.02) * .3, z), (.05, .03, .05), WHT)
    elif who in ("mom", "gma"):
        for k in range(7):                   # beads
            a = math.radians(-54 + k * 18)
            sph((.42 * math.sin(a), -.2 - .32 * math.cos(a), 1.72 - .16 * math.cos(a)), .06, "#ffe9a8" if who == "mom" else "#ffc93c")
    if who == "king":                        # a red cloak with a white edge, and his crown
        lathe([(0, 1.8), (.5, 1.74), (.86, 1.1), (1.05, .3), (1.0, .26), (.4, .9), (0, 1.0)], lambda z: "#d8322b" if z > .42 else WHT, p=(0, .22, 0))
        for k in range(9):
            a = math.radians(-72 + k * 18)
            sph((.5 * math.sin(a), -.1 - .42 * math.cos(a), 1.72 - .06 * math.cos(a)), (.13, .12, .13), WHT)
    if how == "rain":                        # a yellow raincoat down to his boots, and its hood up
        Y = "#ffd12e"
        lathe([(0, .3), (1.0, .3), (.92, .8), (.72, 1.36), (.5, 1.74), (.34, 1.84), (0, 1.86)], lambda z: Y)
        for z in (.62, .96, 1.3):
            sph((0, -.95 + (z - .62) * .42, z), (.07, .05, .07), "#e8842a")
        for t in (-1, 1):
            sph((t * .33, -.12, .1), (.31, .42, .22), "#ef4a43")
        sph((0, .34, 2.76), (1.16, .92, 1.1), Y); tor((0, -.34, 2.72), 1.0, .13, "#f2b81c", (78, 0, 0))
        shirt = Y
    arms(shirt, skin, how)
    with B.nod(1.8, {"doze": 14, "run": -5}.get(how, 0)):
        head(who, how)


QUILT = {"josh": ("#e5383b", "#ffd23e"), "sis": ("#ff9ac4", "#ffffff"), "bro": ("#5ec8ff", "#ffffff"), "": ("#e5383b", "#ffd23e")}


def bed(who):
    """Tucked up: the bed's head behind, his own on the pillow, and the quilt over the rest."""
    c, dot = QUILT[who]
    box((0, 1.0, 1.65), (3.9, .24, 2.5), "#d99a5b", .2); box((0, .86, 1.7), (3.3, .1, 1.9), "#eab678", .16)
    for s in (-1, 1):
        cyl((s * 1.9, 1.0, 1.5), .17, 3.0, "#c58546", b=.05); sph((s * 1.9, 1.0, 3.1), .24, "#c58546")
        cyl((s * 1.9, -2.3, .55), .17, 1.1, "#c58546", b=.05); sph((s * 1.9, -2.3, 1.18), .24, "#c58546")
    box((0, -.7, .62), (3.7, 3.3, .7), WHT, .2)
    with at(0, .3, 1.24, rx=-24):
        box((0, 0, 0), (2.5, 1.15, .52), "#eef4ff", .25)
    if who:
        with at(0, .36, .02, rx=-22, s=.92):
            with at(0, 0, -1.02):
                head(who, "bed")
    box((0, -1.35, 1.0), (3.8, 2.3, .8), c, .34)
    sph((0, -1.2, 1.24), (1.25, 1.1, .52), c)
    box((0, -.3, 1.32), (3.66, .42, .3), WHT, .14)
    for k in range(4):
        for j in range(2):
            star((-1.35 + k * .9, -2.52, .84 + j * .36), .13, dot, .05)
    box((0, -2.36, .34), (3.7, .2, .5), "#d99a5b", .1)


@A.toy(360, 440, len(CAST), 8)
def t_cast(i):
    who, how = CAST[i].split("-")
    if how == "bed":
        A.stage((0, -17, 6.4), (0, -.5, 1.62), 100)
        bed(who)
        return
    A.stage((0, -20, 3.9), (.14 if how == "point" else 0, 0, 1.96), 128)
    for o in A.bpy.data.objects:
        if o.type == "LIGHT" and o.data.type == "SUN":
            o.rotation_euler = (math.radians(17), 0, math.radians(-30))
    person(who, how)


# ============================ things a page is set with ============================
# What the games had no picture of: something to sit in, stand on, or put things on.
PROPS = "tub mud puddle log pen branch mound fort easel paper table boat soil quilt openbook opencar basket nest gate stream blueflower stones highbed hearth whisk written".split()


def tub():
    lathe([(0, .1), (1.9, .1), (2.3, .5), (2.5, 1.5), (2.62, 1.6), (2.5, 1.68), (2.3, 1.5), (0, 1.5)], lambda z: "#ffffff" if z > 1.42 else "#7cc7f5").scale = (1, .62, 1)
    for x, y in ((-1.5, -.8), (1.5, -.8), (-1.5, .8), (1.5, .8)):
        sph((x, y, .16), .26, "#ffc93c")
    q = A.random.Random(3)
    for k in range(60):                      # suds, up over the edge
        x = q.uniform(-2.2, 2.2); y = q.uniform(-1.2, 1.1) * math.sqrt(max(0, 1 - (x / 2.5) ** 2))
        sph((x, y, 1.62 + q.uniform(-.05, .2)), q.uniform(.2, .4), mat("#f4fbff", .3, .3), seg=22)
    for x, z in ((-1.9, 1.25), (1.4, 1.2), (.3, 1.3)):
        sph((x, -1.42 + abs(x) * .22, z), (.24, .12, .3), mat("#f4fbff", .3, .3), seg=22)


def flat_(cs, seed, n=9, w=2.3):
    q = A.random.Random(seed)
    for k in range(n):
        a = k * 2 * math.pi / n
        sph((w * .62 * math.cos(a), .62 * w * .42 * math.sin(a), .03), (w * q.uniform(.36, .5), w * q.uniform(.2, .28), .07), cs[0])
    sph((0, 0, .05), (w * .8, w * .36, .09), cs[1])
    return q


def mud():
    q = flat_(("#7d5230", "#8d6038"), 4)
    for k in range(9):
        sph((q.uniform(-1.7, 1.7), q.uniform(-.7, .7), .12), (q.uniform(.14, .34), q.uniform(.1, .2), .09), ["#9b6c42", "#6d4627"][k % 2])
    for x, z in ((-2.3, .5), (2.1, .7), (1.5, .4)):
        sph((x, -.2, z), .12, "#8d6038")


def puddle():
    flat_((mat("#5db7ee", .06, 1), mat("#86d0f8", .05, 1)), 7)
    for w in (.6, 1.1):
        tor((.1, -.05, .13), w, .025, "#d8f2ff").scale = (1, .42, 1)


def log():
    cyl((0, 0, .62), .62, 4.6, "#9c6a40", (0, 90, 0), b=.08); cyl((2.32, 0, .62), .52, .06, "#ecca9c", (0, 90, 0), b=.02)
    for k in (.36, .2):
        tor((2.36, 0, .62), k, .03, "#c99a66", (0, 90, 0))
    cyl((-1.0, -.1, 1.3), .2, .5, "#9c6a40", (0, -20, 0), b=.05); sph((-1.0, -.1, 1.62), (.36, .2, .2), "#5cc36a", (0, -30, 0))
    for x in (-1.7, .3, 1.3):
        tube([(x - .4, -.6, .74), (x, -.63, .7), (x + .4, -.6, .76)], .03, "#7d522f")
    for x, y in ((-2.1, -.3), (1.0, -.5)):
        A.grass((x, y, 0), 1.5, "#6cc05a")


def pen():
    for k in range(7):
        x = -2.7 + k * .9
        box((x, 0, .75), (.24, .16, 1.5), "#e0a866", .06); cyl((x, 0, 1.55), .12, .16, "#e0a866", r2=.02, b=.01)
    for z in (.45, 1.05):
        box((0, .1, z), (5.9, .1, .2), "#c98b4b", .04)


def branch():
    tube([(-3.0, 0, 1.0), (-1.4, 0, 1.24), (.6, 0, 1.1), (2.9, 0, 1.36)], .2, "#8a5a38", taper=[1.5, 1.1, .9, .5])
    tube([(-.9, 0, 1.2), (-.4, 0, .74), (.2, 0, .52)], .1, "#8a5a38", taper=[1, .8, .5])
    for x, z, t in ((-2.2, .74, 30), (.35, .4, -20), (1.5, .84, 24), (2.7, 1.72, -24), (3.05, 1.2, 10), (-1.3, 1.62, -30)):
        sph((x, -.06, z), (.42, .1, .24), ["#5cc36a", "#7ad586"][int(x > 0)], (0, t, 0))


def mound():
    sph((0, 0, -1.0), (3.4, 1.6, 2.5), mat("#86d070", .8, 0), seg=64)
    for x, y, z in ((-1.6, -1.0, .6), (.4, -1.4, .3), (1.7, -.9, .55), (-.4, -1.0, 1.0)):
        A.grass((x, y, z), 1.3, "#5fb851")


def fort():
    for t in (-1, 1):                        # a blanket over two chairs
        box((t * 2.2, .3, 1.5), (.3, 1.2, 3.0), "#c98b4b", .06)
    q = "#5a8bf0"
    box((0, .4, 3.02), (4.9, 1.7, .16), q, .06); box((-1.86, -.45, 1.7), (1.3, .14, 2.7), q, .05, (0, 7, 0)); box((1.86, -.45, 1.7), (1.3, .14, 2.7), q, .05, (0, -7, 0))
    box((0, .9, 1.4), (3.6, .1, 2.8), "#22345e", .02)
    for x, z in ((-1.9, 2.4), (-1.75, 1.3), (1.9, 2.3), (1.75, 1.2)):
        star((x, -.56, z), .24, "#ffd23e", .06)
    tube([(-2.5, -.5, 3.2), (0, -.5, 2.86), (2.5, -.5, 3.2)], .035, "#ffffff")
    for k in range(6):
        sph((-2.1 + k * .84, -.52, 2.98 - .3 * math.cos((k - 2.5) / 2.5 * 1.3) + .1), .11, mat(["#ffd23e", "#ff7f9b", "#7be08a"][k % 3], .4, 0, .8))


def easel():
    for t in (-1, 1):
        tube([(t * .5, .1, 3.7), (t * 1.4, -.1, 0)], .11, "#c98b4b")
    tube([(0, .3, 3.6), (0, 1.0, 0)], .1, "#a86f3a"); box((0, -.05, 2.3), (3.8, .14, 2.9), "#f2b85c", .08); box((0, -.14, 2.3), (3.4, .14, 2.5), "#ffffff", .03); box((0, -.26, .94), (3.0, .34, .14), "#c98b4b", .04)
    for k, c in enumerate(("#ef4a43", "#3f82ea", "#ffc93c", "#37b35a")):
        cyl((-1.0 + k * .4, -.36, 1.1), .08, .28, c, b=.02)


def paper():
    box((0, 0, 1.9), (4.6, .1, 3.5), "#ffffff", .03); box((0, .06, 1.9), (4.9, .1, 3.8), "#f2b85c", .1)


def table():
    box((0, 0, 1.5), (5.4, 1.9, .24), "#d99a5b", .1)
    for x, y in ((-2.4, -.7), (2.4, -.7), (-2.4, .7), (2.4, .7)):
        cyl((x, y, .7), .16, 1.4, "#c58546", b=.04)
    box((0, -.04, 1.64), (3.2, 1.94, .06), "#ff8f9f", .02); box((0, -.98, 1.4), (3.2, .06, .5), "#ff8f9f", .02)


def boat():
    lathe([(0, .0), (1.0, .05), (1.9, .7), (2.3, 1.5), (2.4, 1.56), (2.2, 1.6), (0, 1.3)], lambda z: "#ffffff" if z > 1.3 else "#ef5b50").scale = (1.25, .55, 1)
    for x in (-1.7, 0, 1.7):
        tor((x, -1.12 + abs(x) * .1, .92), .26, .07, "#ffffff", (74, 0, 0))


def soil():
    sph((0, 0, -.5), (2.8, 1.3, 1.25), "#8a5a36"); q = A.random.Random(5)
    for k in range(40):
        a = q.uniform(0, 6.28); w = q.uniform(0, .9)
        sph((2.5 * w * math.cos(a), 1.1 * w * math.sin(a) - .1, .74 * math.sqrt(1 - w * w) - .02), q.uniform(.08, .2), q.choice(["#9b6a42", "#74492a", "#a97a50"]), seg=14)


def quilt():
    for i in range(6):
        for j in range(4):
            box((-2.2 + i * .88, -1.2 + j * .8, .08), (.86, .78, .14), ["#e5383b", "#ff8f8f", "#c9282c"][(i + j) % 3] if (i * j) % 5 else "#ffd23e", .07)


def openbook():
    for t in (-1, 1):
        box((t * 1.42, 0, 1.75), (2.86, .16, 3.3), "#3f82ea", .08, (0, 0, t * 9)); box((t * 1.4, -.16, 1.78), (2.66, .12, 3.04), "#fffdf4", .04, (0, 0, t * 9))


def opencar():
    K = "#e5383b"
    for x in (-1.75, 1.75):
        A.wheel((x, -1.0, .66), .66, .4, hub="#eef2f8"); A.wheel((x, 1.0, .66), .66, .4, hub="#eef2f8")
    box((0, 0, 1.2), (5.6, 2.1, .96), K, .4); box((0, 0, .78), (5.5, 1.9, .3), "#b3262b", .12)
    box((-2.3, 0, 1.36), (1.0, 2.0, .7), K, .3); box((.3, 0, 1.6), (2.9, 1.86, .3), "#5a3434", .1); box((.3, -1.0, 1.52), (3.1, .2, .5), K, .1)
    box((-1.36, 0, 2.05), (.12, 1.7, .9), mat("#bfe9ff", .05, 1), .05, (0, -20, 0))
    for y in (-.62, .62):
        sph((-2.78, y, 1.3), (.12, .24, .24), mat("#fff3b8", .2, 1, .8))
    box((.3, -1.07, 1.1), (.44, .08, .1), "#ffffff", .03)


def basket():
    lathe([(0, .05), (1.4, .05), (1.75, 1.3), (1.85, 1.4), (1.7, 1.46), (1.6, 1.2), (0, 1.1)], lambda z: "#d99a5b" if int(z * 6) % 2 else "#c58546")
    tor((0, 0, 1.42), 1.74, .1, "#e8b06e")


def nest():
    q = A.random.Random(2)
    for k in range(70):
        a = q.uniform(0, 6.28); w = q.uniform(1.0, 1.6)
        with at(w * math.cos(a), w * .6 * math.sin(a), .3 + q.uniform(0, .5), rz=math.degrees(a) + 90 + q.uniform(-20, 20), ry=q.uniform(-16, 16)):
            cyl((0, 0, 0), .06, q.uniform(1.0, 1.6), q.choice(["#a9764c", "#c1905e", "#8a5a38"]), (0, 90, 0), b=.01, v=10)
    sph((0, 0, .1), (1.3, .8, .4), "#8a5a38")


def gate():                                  # the front door, open, and the light outside
    box((0, .2, 2.3), (3.5, .3, 4.6), "#ffffff", .1); box((0, .02, 2.2), (2.8, .1, 4.3), mat("#7cc6ff", .4, 0, .2), .03)
    A.quiet(lambda: (sph((-.5, -.02, .5), (1.2, .06, .8), "#8fd37e"), sph((.8, -.01, .4), (1.0, .06, .7), "#a9df93")))
    with at(1.42, -.05, 0, rz=62):
        box((1.36, 0, 2.2), (2.7, .2, 4.3), "#ef6a4f", .08)
        for z in (1.25, 3.15):
            box((1.36, -.12, z), (1.9, .06, 1.5), "#d9533a", .05)
        sph((2.4, -.2, 2.1), .16, "#ffc93c")
    box((-.1, -.9, .05), (2.6, 1.0, .1), "#7ac58a", .04)


def stream():                                # water he can stand something IN: it goes in front
    box((0, 0, .5), (9.0, .4, 1.0), mat("#5fc0f0", .08, .8), .1)
    for k in range(7):
        x = -3.9 + k * 1.3
        tube([(x - .6, -.2, .98), (x, -.2, 1.16), (x + .6, -.2, .98)], .07, "#ffffff", taper=[.3, 1, .3])


def blueflower():                            # 有红的，有蓝的
    tube([(0, 0, 0), (.16, 0, 1.2), (0, 0, 2.4)], .12, "#4fb350")
    for t, z in ((-1, .8), (1, 1.2)):
        sph((t * .5, 0, z), (.52, .12, .22), "#62c763", (0, t * -30, 0))
    for k in range(6):
        a = math.radians(k * 60)
        sph((.62 * math.cos(a), -.04, 2.9 + .62 * math.sin(a)), (.46, .2, .46), "#3f82ea" if k % 2 else "#5a9cf5")
    sph((0, -.2, 2.9), (.36, .24, .36), "#ffd23e")


def stones():                                # 彩色的石头
    for x, y, r, c in ((-1.9, .2, .8, "#ff8f9f"), (-.5, .5, 1.0, "#7fc4ff"), (1.0, .4, .9, "#ffd25a"), (2.1, .1, .7, "#9be08a"), (-1.1, -.7, .6, "#c9a2f5"), (.3, -.8, .72, "#ffb27a"), (1.5, -.7, .52, "#7fe0d4")):
        sph((x, y, r * .5), (r, r * .8, r * .66), mat(c, .2, .8)); sph((x - r * .3, y - r * .5, r * .84), (r * .3, r * .16, r * .12), "#ffffff", (0, 20, 0), seg=20)


def highbed():                               # a bed with room under it for whoever is hiding
    for x in (-2.5, 2.5):
        for y in (-1.0, 1.0):
            cyl((x, y, 1.0), .15, 2.0, "#c58546", b=.05)
    box((-2.6, 0, 2.5), (.2, 2.3, 2.0), "#d99a5b", .1); box((2.6, 0, 2.1), (.2, 2.3, 1.2), "#d99a5b", .1)
    box((0, 0, 1.96), (5.2, 2.2, .24), "#d99a5b", .06); box((0, 0, 2.3), (5.0, 2.1, .5), WHT, .2)
    box((.7, 0, 2.48), (3.7, 2.24, .54), "#3f82ea", .24); box((-1.76, -.06, 2.72), (1.2, 1.7, .4), "#eef4ff", .19)
    for k in range(4):
        star((-.6 + k * .9, -1.14, 2.46), .15, "#ffd23e", .05)


def hearth():
    box((0, .5, 2.0), (5.0, .7, 4.0), "#c9694f", .06)
    for j in range(8):
        for k in range(6):
            x = -2.05 + k * .84 + (j % 2) * .4 - .2
            if not (abs(x) < 1.5 and j < 5):
                box((x, .1, .28 + j * .48), (.74, .12, .38), ["#d97a5e", "#b9583f", "#e08c70"][(j * 3 + k) % 3], .05)
    box((0, .08, 1.24), (2.9, .3, 2.4), "#3a2a2e", .1); box((0, -.06, 3.96), (5.5, 1.1, .3), "#a9764c", .08)
    for x, r in ((-.5, 14), (.5, -14)):
        cyl((x, -.2, .3), .2, 1.7, "#8a5a38", (0, 90 + r, 0), b=.06)
    for x, h, c in ((-.5, 1.1, "#ff8f2e"), (.45, 1.3, "#ff8f2e"), (0, 1.7, "#ff6a2e"), (-.1, 1.0, "#ffd23e"), (.3, .8, "#ffe98a")):
        cyl((x, -.3 - (h < 1.2) * .1, .4 + h / 2), h * .3, h, mat(c, .4, 0, .9), r2=.02, b=.03)


def whisk():
    cyl((0, 0, .9), .17, 1.8, "#e5383b", b=.08); cyl((0, 0, 1.86), .14, .2, "#c9d1e0", b=.03)
    for k in range(6):
        a = math.radians(k * 30); x, y = math.cos(a), math.sin(a)
        tube([(t * r * x, t * r * y, z) for t, r, z in ((-1, .06, 1.9), (-1, .5, 2.6), (-1, .52, 3.2), (-1, .2, 3.66), (1, .2, 3.66), (1, .52, 3.2), (1, .5, 2.6), (1, .06, 1.9))], .045, mat("#cfd7e6", .2, 1))


def written():                               # a sheet of paper with 大 on it, in ink
    paper(); K = "#2b2a3a"
    tube([(-1.1, -.14, 2.3), (0, -.14, 2.42), (1.1, -.14, 2.36)], .13, K, taper=[1.2, .9, 1.3])
    tube([(.02, -.16, 3.2), (-.02, -.16, 2.3), (-.4, -.16, 1.5), (-1.1, -.16, .8)], .14, K, taper=[1.3, 1.1, .9, .3])
    tube([(.04, -.15, 2.3), (.44, -.15, 1.5), (1.2, -.15, .84)], .14, K, taper=[.7, 1.1, 1.6])


@A.toy(480, 400, len(PROPS), 5)
def t_props(i):
    n = PROPS[i]
    A.stage((0, -20, 4.6), (0, 0, 2.0 if n in ("fort", "gate", "hearth") else 1.7), 118 if n in ("fort", "gate", "hearth") else 124)
    for o in A.bpy.data.objects:
        if o.type == "LIGHT" and o.data.type == "SUN":
            o.rotation_euler = (math.radians(26), 0, math.radians(-32))
    globals()[n]()


# ============================ the places ============================
# Square, for a page's picture (scripts/story-scenes.js PLACES); the ground takes the lower
# half, where everybody stands. The rest of the books' places are the games' own, cropped.
A.SCENE_W = A.SCENE_H = 900
for _n in "sky sun cam ground hill far cloud tree pine flower grass rock scatter quiet room rug".split():
    globals()[_n] = getattr(A, _n)


def place(f):
    A.PLACES[f.__name__[2:].replace("_", "-")] = f
    return f


def open_air(top="#b5e2ff", low="#f4fbe4", mid="#dcf4ff", floor="#a7d987", power=3.3):
    sky(top, low, mid=mid)
    sun((46, 0, -36), power)
    cam((0, -16, 6.8), (0, 0, 3.4), 60)
    if floor:
        ground(floor)


def clouds(c="#ffffff"):
    quiet(lambda: (cloud((-5.2, 24, 8.6), 1.3, c, seed=5), cloud((4.4, 26, 9.7), 1.2, c, seed=6)))


def blades(cs, n=90, seed=9):
    scatter(n, (-7, 7), (-8, 9), lambda p, k: grass(p, k.uniform(.7, 1.1), k.choice(cs)), seed=seed)


@place
def p_st_snow():
    open_air("#c9dcf2", "#f6fbff", mid="#e2eefb", floor="#e0eaf8", power=2.4)
    hill((-7, 16, -3.2), (9, 6, 6.0), "#c4d6ee"); hill((8, 19, -3), (11, 6, 6.8), "#b7cce8")
    for k, (x, y, z) in enumerate(((-6.2, 11, 1.5), (-4.4, 13, 1.3), (6.0, 11.5, 1.6), (4.5, 14, 1.2), (7.4, 9, 1.7))):
        pine((x, y, 0), z, "#5aa88a", snow=True)
    scatter(26, (-6, 6), (-7, 8), lambda p, k: sph((p[0], p[1], -.06), (k.uniform(.5, 1.1), k.uniform(.3, .6), k.uniform(.1, .2)), "#ffffff"), seed=4)
    quiet(lambda: scatter(60, (-7, 7), (2, 12), lambda p, k: sph((p[0], p[1], k.uniform(1.5, 9.5)), k.uniform(.05, .11), mat("#ffffff", .6, 0, .5), seg=12), seed=6))


@place
def p_st_bath():
    room("#a9dcf2", "#b9e4f6", "#e3f1f8", "#a5d5ea", boards=False)
    sun((46, 0, -36), .1)
    cam((0, -16, 6.8), (0, 0, 3.4), 60)
    for i in range(-7, 8):                               # tiles half way up the wall
        for j in range(4):
            box((i * 1.12, 11.8, .9 + j * 1.12), (1.04, .1, 1.04), ["#6cc3e6", "#86d0ee"][(i + j) % 2], .08)
    box((0, 11.7, 5.1), (40, .3, .24), "#ffffff", .06)
    box((3.4, 11.7, 7.6), (3.4, .2, 3.0), "#ffffff", .1); box((3.4, 11.6, 7.6), (2.9, .14, 2.5), mat("#cdeeff", .3, 0, .6), .06)
    for q in (box((3.4, 11.5, 7.6), (.14, .1, 2.6), "#ffffff", .02), box((3.4, 11.5, 7.6), (3.0, .1, .14), "#ffffff", .02)):
        pass
    tube([(-6, 11.2, 6.9), (-1.6, 11.2, 6.9)], .07, "#c9d3e0")
    box((-4.0, 11.1, 5.9), (1.7, .16, 2.1), "#ff9ab8", .07); box((-4.0, 11.0, 5.2), (1.72, .12, .2), "#ffffff", .03)
    cyl((0, .2, .05), 3.9, .1, "#ffa9c4", b=.04, v=80).scale = (1, .62, 1)


@place
def p_st_farm():
    open_air()
    far("#b5e0a5", "#c9e9b4"); hill((8, 20, -3), (11, 6, 5.4), "#b5e4a0")
    with at(-4.7, 13.2, 0, rz=16):                       # the red barn
        box((0, 0, 1.9), (4.6, 3.6, 3.8), "#e2574c", .08)
        for t in (-1, 1):
            box((t * 1.22, 0, 4.55), (3.0, 4.1, .24), "#8f3b3b", .05, (0, t * 38, 0))
        A.poly((0, -1.82, 3.7), [(-2.3, 0), (2.3, 0), (0, 1.86)], .1, "#e2574c", b=.02)
        box((0, -1.86, 1.25), (1.9, .12, 2.5), "#ffffff", .03); box((0, -1.93, 1.25), (1.66, .1, 2.26), "#b8413c", .02)
        for a in (-1, 1):
            box((0, -2.0, 1.25), (.16, .06, 2.7), "#ffffff", .01, (0, a * 36, 0))
        cyl((0, -1.9, 4.3), .42, .1, "#ffffff", (90, 0, 0), b=.02); cyl((0, -1.97, 4.3), .3, .1, "#6b3a33", (90, 0, 0), b=.02)
    for k in range(9):                                   # a white fence, and rows of something growing
        box((-7.2 + k * 1.8, 9.2, .75), (.24, .16, 1.5), "#ffffff", .06)
    for z in (.5, 1.05):
        box((0, 9.3, z), (18, .1, .2), "#ffffff", .03)
    for j in range(3):
        for k in range(12):
            tree((1.0 + k * .62, 11.4 + j * 1.2, 0), .32, "#7cc957", "#5fa443", seed=k)
    blades(["#7ccb63", "#8bd873", "#bdeca6"]); clouds()


@place
def p_st_autumn():
    open_air("#cfe6f5", "#fff3da", mid="#eaf3ee", floor="#dcc77c", power=3.1)
    hill((-7, 16, -3.2), (9, 6, 5.8), "#e0a95a"); hill((8, 19, -3), (11, 6, 6.4), "#e9c070")
    q = A.random.Random(3)
    for x, y, z, c in ((-5.2, 10.5, 2.2, "#ef8b34"), (5.4, 11, 2.4, "#f5b52e"), (-7.4, 8, 1.8, "#e2653a"), (7.4, 8.4, 1.9, "#ef8b34"), (-2.6, 15, 1.5, "#f5b52e"), (2.6, 15.5, 1.5, "#e2653a")):
        tree((x, y, 0), z, c, "#8a5a38", seed=int(y))
    for k in range(110):
        x, y = q.uniform(-7, 7), q.uniform(-8, 10)
        sph((x, y, .05), (q.uniform(.12, .22), q.uniform(.08, .13), .035), q.choice(["#ef8b34", "#f5b52e", "#e2653a", "#c98330"]), (0, 0, q.uniform(0, 180)), seg=12)
    clouds()


@place
def p_st_river():
    open_air()
    far("#a3d8b4", "#bce6c4"); hill((-8, 17, -3.2), (9, 6, 6.2), "#8fcf86"); hill((8, 20, -3), (11, 6, 6.8), "#b5e4a0")
    for k in range(28):                                  # it winds down from the hills
        t = k / 27
        cyl((.3 + 1.5 * (1 - t) * math.cos(5.2 * t), 15 - 11.4 * t, .02 + .004 * k), .7 + 2.9 * t * t, .05, "#6cc8f2", b=.01, v=56).scale = (1, .7, 1)
    sph((0, 1.4, -.02), (7.6, 2.9, .2), "#e9d6a4"); sph((0, 1.4, .02), (7.2, 2.5, .22), "#6cc8f2")   # a wide bend, across the middle
    q = A.random.Random(5)
    for k in range(13):
        x, y = q.uniform(-5.4, 5.4), q.uniform(.1, 2.8)
        tube([(x - .5, y, .23), (x, y, .28), (x + .5, y, .23)], .035, "#ffffff", taper=[.2, 1, .2])
    for x, y in ((-5.4, 4.0), (5.6, 4.2), (4.9, 3.6), (-6.0, 3.6)):
        for k in range(5):
            tube([(x + k * .16, y, 0), (x + k * .2 - .1, y, .9 + .2 * (k % 3))], .05, "#5cb872")
    scatter(70, (-7, 7), (-8, 10), lambda p, k: grass(p, k.uniform(.7, 1.1), k.choice(["#7ccb63", "#8bd873"])), seed=9, keep=lambda x, y: y < -2.2 or y > 5)
    clouds()


@place
def p_st_hill():
    open_air()
    far("#bcd9ee", "#cfe4f2")
    for x, y, h, r, c in ((-3.4, 24, 11, 7.4, "#93a9c9"), (4.2, 27, 13, 8.4, "#a9bcd8"), (9.5, 24, 9, 6, "#93a9c9"), (-9.5, 26, 10, 7, "#a9bcd8")):   # snowy peaks
        cyl((x, y, h / 2 - 1), r, h, c, r2=.4, b=.4, v=9); cyl((x, y, h - 2.55), r * .29, h * .28, "#ffffff", r2=.3, b=.3, v=9)
    sph((-1.5, 5.4, -6.0), (13, 9, 9.0), mat("#9ad67e", .8, 0), seg=64)      # the near hill he stands on
    scatter(80, (-7, 7), (-7, 1), lambda p, k: grass((p[0], p[1], 0), k.uniform(.7, 1.1), k.choice(["#7ccb63", "#8bd873"])), seed=3)
    for x, y, z in ((-5.4, 7.5, 1.5), (5.8, 8.2, 1.7), (6.9, 6.2, 1.3)):
        pine((x, y, 2.0), z, "#4c9f74")
    clouds()


@place
def p_st_under():
    open_air("#58c0ee", "#1f7fc4", mid="#3aa3dd", floor="#a9d9cb", power=2.7)
    hill((-7, 14, -3.4), (9, 6, 5.0), "#7fc3c0"); hill((8, 16, -3.4), (10, 6, 5.6), "#70b6bc")
    q = A.random.Random(7)
    for x, y, c in ((-5.4, 7, "#3fae6a"), (-6.4, 6, "#57c47c"), (5.6, 7.4, "#3fae6a"), (6.6, 6.2, "#57c47c"), (-4.6, 9, "#2f9a5e"), (4.8, 9.4, "#2f9a5e")):
        for k in range(3):
            h = q.uniform(2.6, 4.6)
            tube([(x + k * .4, y, 0), (x + k * .4 + .4, y, h * .35), (x + k * .4 - .3, y, h * .7), (x + k * .4 + .2, y, h)], .2, c, taper=[1, 1, .8, .2])
    for x, y, c in ((-3.6, 8, "#ff7f8f"), (3.9, 8.6, "#ff9f5a")):
        for a in (-40, -14, 14, 40):
            with at(x, y, 0, ry=a):
                cyl((0, 0, .8), .17, 1.6, c, b=.1); sph((0, 0, 1.6), .2, c)
    quiet(lambda: [sph((q.uniform(-6, 6), 9, q.uniform(1, 9)), q.uniform(.08, .2), mat("#e8fbff", .05, 1, .3, alpha=.6), seg=18) for _ in range(30)])
    scatter(30, (-6, 6), (-7, 5), lambda p, k: sph((p[0], p[1], .02), (.12, .1, .06), k.choice(["#ffffff", "#f7b98f", "#ffc9d6"]), seg=12), seed=2)


@place
def p_st_space():
    open_air("#0c1034", "#2a2560", mid="#1a1a4c", floor="#b9bdd6", power=2.8)
    hill((-7, 15, -3.4), (9, 6, 4.9), "#a3a8c6"); hill((8, 18, -3.4), (11, 6, 5.4), "#989dbd")
    q = A.random.Random(8)
    quiet(lambda: [sph((q.uniform(-13, 13), 38, q.uniform(1, 18)), q.uniform(.05, .13), mat("#ffffff", emit=2.2), seg=10) for _ in range(90)])
    quiet(lambda: (sph((5.4, 30, 10.8), 2.3, "#4aa3f0"), sph((4.8, 28.3, 11.4), (1.0, .7, .8), "#6ccb74"), sph((6.3, 28.4, 10.0), (.8, .6, .9), "#6ccb74")))
    for k in range(15):
        x, y, r = q.uniform(-6, 6), q.uniform(-7, 9), q.uniform(.35, 1.0)
        cyl((x, y, 0), r, .06, "#9297b6", b=.02).scale = (1, .8, 1); tor((x, y, .03), r, .09, "#c9cde2").scale = (1, .8, 1)


@place
def p_st_rail():
    open_air()
    far("#a3d8b4", "#bce6c4"); hill((-7, 16, -3.2), (9, 6, 5.8), "#8fcf86"); hill((8, 19, -3), (11, 6, 6.4), "#b5e4a0")
    for x, y, z, c in ((-5.8, 10, 1.6, "#6cc079"), (6.0, 11, 1.8, "#7ccb80"), (4.2, 13, 1.3, "#6cc079")):
        tree((x, y, 0), z, c, "#a9764c", seed=int(y))
    box((0, .2, .06), (40, 3.6, .22), "#cbb391", .08)    # the track runs right across, where a train will stand
    q = A.random.Random(5)
    for k in range(90):
        sph((q.uniform(-8, 8), q.uniform(-1.4, 1.9), .17), q.uniform(.06, .12), q.choice(["#b89f7e", "#dccaad", "#a68d6d"]), seg=10)
    for k in range(-9, 10):
        box((k * .95, .2, .24), (.42, 2.9, .2), "#8a5a38", .05)
    for y in (-.75, 1.15):
        box((0, y, .46), (40, .16, .3), "#aab4c6", .04)
    scatter(70, (-7, 7), (-8, 9), lambda p, k: grass(p, k.uniform(.7, 1.1), k.choice(["#7ccb63", "#8bd873"])), seed=9, keep=lambda x, y: y < -2.4 or y > 2.8)
    clouds()


@place
def p_st_day():
    room("#fff1d6", "#fff7e8", "#e9b98a", "#e2ae7c")
    cam((0, -16, 6.8), (0, 0, 3.4), 60)
    box((2.9, 11.75, 6.6), (4.4, .3, 4.2), "#ffffff", .1); box((2.9, 11.6, 6.6), (3.8, .16, 3.6), mat("#bfe6ff", .4, 0, .5), .04)
    quiet(lambda: (sph((2.0, 11.3, 5.4), (1.7, .1, .9), "#8fd37e"), sph((4.0, 11.32, 5.2), (1.3, .1, .8), "#a9df93"), sph((4.1, 11.4, 7.7), .42, mat("#ffd84a", .5, 0, .8))))
    box((2.9, 11.4, 6.6), (.16, .12, 3.7), "#ffffff", .03); box((2.9, 11.4, 6.6), (3.9, .12, .16), "#ffffff", .03)
    for t in (-1, 1):
        for k in range(4):
            cyl((2.9 + t * (2.15 + k * .24), 11.1, 6.6), .16, 4.7, ["#7fc4ff", "#9ad2ff"][k % 2], b=.05)
    tube([(-.3, 11.0, 9.0), (6.1, 11.0, 9.0)], .08, "#d99a5b")
    box((-3.7, 11.75, 7.0), (2.0, .14, 2.0), "#ffffff", .05); star((-3.7, 11.6, 7.0), .72, "#ff8fb4", .1)
    rug(("#8fd0ff", "#ffffff", "#bfe4ff"), y=.6, r=4.4)


if __name__ == "__main__":
    if "--names" in sys.argv:
        print(" ".join(CAST)); print(" ".join(PROPS))
    else:
        A.main()
