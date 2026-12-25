#!/usr/bin/env python3.11
"""What happened: the little scenes How Do They Feel? and Kind Helpers tell their
stories with (a tower that fell, a puppy in a box, the last cookie). They were two
emojis side by side ("🧱⬇️"), which only a grown-up can read. Built from the models
the other tools already have: his friends (buddy-art.py), the things (thing-art.py)
and the playground (seek-set.py).

    python3 tools/story-art.py stories --draft --out /tmp/look      (the workshop is toy-art.py's)
    JOBS=4 python3 tools/story-art.py stories --out assets/toys

STORIES is their order: content.js names them ("stories:0|🧱"), and a test holds the two
together. A picture never shows how somebody FEELS in the feelings game: that is the question.
"""
import importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True


def _load(name):
    s = importlib.util.spec_from_file_location(name.replace("-", "_"), os.path.join(HERE, name + ".py"))
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m


B, S, P = _load("buddy-art"), _load("seek-set"), _load("seek-people")
T, A, INK = S.T, B.A, B.INK
A.TOYS.clear()
for _n in "mat sph box cyl tor tube lathe poly star at".split():
    globals()[_n] = getattr(B, _n)

STORIES = "tower puppy popped taken playground dropped chair kite sandcastle crayons sad cookie knee alone".split()
GRASS, WOOD, SAND, STONE = ("#8fd96f", "#74bf57"), ("#f3cf9c", "#d9a868"), ("#ffe1a0", "#efc474"), ("#d7dbe8", "#b4bbcf")


def fresh():
    """The other two workshops keep paints of their own, and every picture starts with none."""
    for m in (T.A.J, B.A.J, P.T.A.J):
        m.MATS.clear(); m.MESH.clear(); m.CUR = None
    T.more(); P.T.more()


def island(c, look=(0, 0, 1.30), eye=(0, -16, 6.4), lens=100):
    """Each scene stands on a round piece of its place, and its shadows end where that does
    (the workshop's unseen floor would catch them in the air beside it)."""
    A.stage(eye, look, lens, floor=False)
    for o in [o for o in A.bpy.data.objects if o.name.startswith("floor")]:
        A.bpy.data.objects.remove(o)
    top, side = c
    cyl((0, 0, -.2), 3.75, .4, side, b=.12, v=96).scale = (1, .62, 1)
    cyl((0, 0, .02), 3.7, .1, top, b=.04, v=96).scale = (1, .62, 1)


def thing(make, x, y, z, s, rz=0, ry=0, rx=0):
    with T.at(x, y, z, rz=rz, s=s, ry=ry, rx=rx):
        make()


def tufts(*ps):
    for x, y in ps:
        for k in (-1, 0, 1):
            cyl((x + k * .1, y, .2), .06, .34, "#5fb24a", (0, k * 18, 0), r2=.01, b=.005)


def friend(name, x, y, s=.62, rz=0, up=None, face=None, z=.07):
    skin, hc, style, shirt = B.FRIENDS.get(name, name)
    with at(x, y, z, rz=rz, s=s):
        if not face:
            B.kid(skin, hc, style, shirt, up)
            return
        B.body(shirt, "#3f62ad", "#ffffff", skin, up, neck=B.shade(shirt, -.22))
        star((0, -.66, 1.3), .2, "#ffd23e", .08)
        with at(0, 0, 1.8, rx=face.get("bow", 0)):
            with at(0, 0, -1.8):
                sph((0, 0, 2.68), (.97, .88, .92), skin)
                B.hair(style, hc)
                for t in (-1, 1):
                    sph((t * .97, 0, 2.56), (.14, .16, .2), skin)
                    B.eye((t * .36, -.83, 2.64), .14, white=False)
                    with at(t * .38, -.86, 2.96, ry=t * 16):      # brows that go up in the middle
                        tube([(-.15, .04, 0), (.15, .04, 0)], .04, B.shade(hc, .12))
                tube([(-.2, -.86, 2.2), (-.1, -.89, 2.29), (.1, -.89, 2.29), (.2, -.86, 2.2)], .042, INK)
                B.cheeks(.6, -.72, 2.4, .13)
                if face.get("tear"):
                    sph((-.47, -.86, 2.4), (.075, .05, .12), mat("#6cc6ff", .05, 1), seg=20)


def cookie_(x, y, z, s=1):
    with at(x, y, z, s=s):
        cyl((0, 0, 0), .5, .17, "#dc9c55", b=.07, v=48)
        for a, r in ((.4, .28), (1.7, .3), (2.9, .24), (4.1, .32), (5.3, .26), (0, 0)):
            sph((r * math.cos(a), r * math.sin(a), .08), (.075, .075, .05), "#5a3320", seg=16)


# ---- how do they feel?
def tower():                       # Raegar's block tower fell down
    island(WOOD)
    q = random.Random(5)
    red, blu, yel, grn, pur = "#ef4a43", "#3b86ef", "#ffc93b", "#3fbf6a", "#9660e6"
    box((-1.9, .3, .52), (.9, .9, .9), red, .08); box((-1.78, .3, 1.42), (.9, .9, .9), yel, .08, (0, 0, 14))
    for x, y, c, rz, ry in ((-.55, -.2, blu, 24, 0), (.35, .75, grn, -18, 0), (.75, -.75, red, 38, 0), (1.75, .1, pur, 8, 0), (2.5, -.75, yel, 50, 0)):
        box((x, y, .52), (.9, .9, .9), c, .08, (0, ry, rz))
    box((.55, .2, 1.36), (.9, .9, .9), pur, .08, (0, 26, 16))                 # one still tumbling
    box((1.62, -.02, 1.6), (.9, .9, .9), blu, .08, (18, -34, 30))
    for a, b, r in ((-.2, 1.9, .5), (.55, 2.35, .42), (1.35, 2.5, .34)):       # where they came down
        tube([(a - r * .5, 0, b + r * .3), (a, 0, b + r * .42), (a + r * .5, 0, b + r * .2)], .035, "#ffffff")


def puppy():                       # River got a puppy
    with P.at(.95, -.5, .06, rz=-8, s=.92):
        P.sitting(P.T.ANIMALS[0], "#e9b872", "#fff6ea", tail=lambda: P.tube([(.5, .5, .4), (1.1, .5, .7), (1.35, .4, 1.3)], .15, "#b0713a", taper=[1.1, 1, .6]))
        P.tor((0, -.1, 1.5), .5, .1, "#ef4a43", (8, 0, 0)); P.sph((0, -.66, 1.42), .14, P.T.GLD, seg=20)
    island(WOOD, look=(0, 0, 1.55), lens=94)      # (last word on the camera: the puppy's own picture sets one)
    with at(-1.3, .5, .07, rz=14):                                               # the box it came in
        box((0, 0, .72), (1.9, 1.7, 1.36), "#4aa8ff", .07); box((0, -.02, .7), (.36, 1.76, 1.3), "#ffd23e", .02); cyl((0, 0, 1.39), .76, .08, "#2a6fc0", b=.01)
    with at(-2.55, -.55, .95, rz=-34, ry=-70):                                   # its lid
        box((0, 0, 0), (1.9, 1.8, .3), "#6dbbff", .07); box((0, 0, .02), (.36, 1.84, .32), "#ffd23e", .02)
        for t in (-1, 1):
            tor((t * .3, 0, .3), .24, .08, "#ffd23e", (90, 0, 0))
    for x, y, c in ((-.3, -1.6, "#ff7eb0"), (-1.2, -1.35, "#ffd23e"), (2.3, -1.2, "#5fce74"), (2.75, .5, "#ff7eb0"), (.2, 1.3, "#5fce74")):
        sph((x, y, .12), (.13, .1, .05), c, seg=16)


def popped():                      # Viraj's balloon popped
    island(GRASS, look=(0, 0, 1.70), lens=92)
    thing(T.boom, 0, .1, .75, 1.0)
    r = mat("#ef3f3a", .15, .9)
    for x, z, a, w in ((-1.95, 2.9, 40, .42), (1.9, 3.05, -30, .46), (-2.35, 1.5, -20, .38), (2.3, 1.6, 30, .4), (-.9, 3.95, 70, .34), (1.0, 3.9, -60, .34)):
        sph((x, -.2, z), (w, .1, w * .55), r, (0, a, 0))
    tube([(0, -.6, .9), (.2, -.8, .6), (-.2, -1.0, .35), (.3, -1.15, .12), (1.0, -1.2, .1), (1.3, -1.0, .1)], .035, "#ffffff")
    cyl((.02, -.6, .98), .1, .2, r, r2=.05, b=.02)
    tufts((-2.6, -.7), (2.7, -.6), (-1.2, -1.5))


def taken():                       # someone took Josh's truck without asking
    island(("#8fd0ff", "#5fa8e0"), look=(.1, 0, 1.40), lens=96)
    friend("josh", -1.75, -.25, .74, rz=152)                                     # Josh from behind: how he feels is the question
    with at(1.35, .1, .07, rz=58, s=.74):
        B.kid("#f0c59c", "#c98a3c", "short", "#8a5be0", None)
    with T.at(2.15, -.62, 1.02, rz=-16, s=.5):
        T.truck_()
    for z in (.8, 1.45, 2.1):                                                    # off it goes
        tube([(-.35, .35, z), (.35, .35, z)], .05, "#ffffff")
    box((-.35, -1.1, .42), (.62, .62, .62), "#ffd23e", .07, (0, 0, 20)); box((-3.0, .1, .42), (.62, .62, .62), "#ef4a43", .07, (0, 0, -14))


def playground():                  # Raegar is going to the playground
    island(GRASS, look=(0, 0, 1.65), lens=94)
    thing(S.slide, -1.55, .2, .06, .98)
    thing(S.swings, 1.75, .35, .06, .84)
    tufts((-2.9, -.7), (-.1, -1.2), (2.9, -.6))
    lathe([(0, 0), (.7, 0), (.7, .18), (.6, .2), (.55, .12), (0, .12)], lambda z: "#f0a24a", p=(.45, -1.25, .06)); sph((.45, -1.25, .16), (.5, .5, .14), "#ffe1a0")
    cyl((.5, -1.2, .42), .16, .3, "#ef4a43", r2=.2, b=.02)


def dropped():                     # River dropped his ice cream
    island(STONE, look=(0, 0, 1.20))
    p = "#ff9ec6"
    for x, y, w, h in ((0, -.1, 1.35, .9), (-.95, -.35, .62, .42), (1.0, -.3, .7, .46), (.45, -.8, .6, .4), (-.4, .6, .7, .4)):
        sph((x, y, .1), (w, h, .13), p)
    sph((0, -.05, .52), (.92, .86, .6), "#ffb7d4")
    with at(.12, 0, .86, ry=168, rx=6):                                          # the cone, on its head
        lathe([(0, -1.9), (.1, -1.82), (.66, 0), (.7, .12), (0, .12)], lambda z: "#e6a756", p=(0, 0, 0))
        for t in (-1, 1):
            for k in range(4):
                tube([(t * (.58 - k * .13), -.36 + k * .05, -.12 - k * .42), (t * -.05, -.6 + k * .13, -.4 - k * .4)], .024, "#c2823a")
    sph((-1.35, -.95, .2), .2, mat("#e3203a", .1, 1)); tube([(-1.35, -.95, .36), (-1.22, -.95, .62)], .03, "#5a8a3a")
    for x, y, c in ((.7, -1.35, "#ffd23e"), (-.75, -1.2, "#4aa8ff"), (1.6, -.9, "#5fce74"), (-1.9, -.4, "#ffd23e"), (.1, -1.5, "#9660e6")):
        cyl((x, y, .12), .04, .24, c, (90, 0, 30 + x * 50), b=.02)


def chair():                       # a present on Josh's chair
    island(WOOD, look=(0, 0, 1.60), lens=94)
    thing(T.chair, 0, .2, .06, 1.0, rz=-14)
    thing(T.gift, 0, 0, 1.72, .56, rz=-14)
    for x, z, r in ((-1.7, 3.1, .3), (1.75, 3.35, .34), (-1.95, 1.7, .2), (2.05, 1.9, .22)):
        star((x, -.3, z), r, mat("#ffd23e", .3, .5, .25), .12)


def kite():                        # Asher's kite is high in the sky
    island(GRASS, look=(0, 0, 2.07), lens=84)
    thing(lambda: T.cloud_(c="#ffffff"), -2.2, 1.2, 3.1, .5); thing(lambda: T.cloud_(c="#ffffff"), .6, 1.4, 3.9, .34)
    friend("asher", -1.5, -.2, .56, rz=205, up=False)
    thing(T.kite, 2.05, 0, 2.2, .72)
    tube([(-.86, -.28, 1.5), (0, -.2, 1.75), (1.0, -.1, 2.5), (1.72, -.06, 3.42)], .022, "#7a86a0")
    tufts((-2.8, -.6), (.6, -1.3), (2.8, -.5))


def sandcastle():                  # a wave took Asher's sandcastle
    island(SAND, look=(0, 0, 1.25))
    s, d = "#f2c56c", "#d9a548"
    for x, y, h, r in ((-1.75, .35, 1.7, .52), (-.75, .7, 1.35, .46)):          # what still stands
        cyl((x, y, h / 2 + .06), r, h, s, r2=r * .86, b=.05)
        for k in range(6):
            a = k * math.pi / 3
            box((x + r * .72 * math.cos(a), y + r * .72 * math.sin(a), h + .14), (.2, .2, .24), s, .03, (0, 0, math.degrees(a)))
        box((x, y - r * .86, .5), (.24, .12, .5), d, .04)
    tube([(-1.75, .35, 1.7), (-1.75, .35, 2.6)], .035, "#8a5a38"); poly((-1.42, .35, 2.4), [(-.32, .2), (-.32, -.2), (.36, 0)], .05, "#ef4a43", b=.01)
    for x, y, w, h in ((.2, .1, .8, .42), (.75, -.35, .7, .3), (-.3, -.35, .55, .26), (.3, .75, .55, .4)):       # …and what is only sand again
        sph((x, y, .1), (w, w * .8, h), s)
    thing(T.wave, 1.95, .1, .02, .78)
    b = mat("#5cb8f7", .06, 1)
    for x, y, w in ((1.7, -.7, 1.1), (.8, -.85, .9), (2.4, .7, .9), (0, -.75, .6)):
        sph((x, y, .1), (w, .55, .08), b)
    for x, y in ((-.5, -.85), (-.1, -1.2), (.45, -1.3), (.95, -1.38), (-.4, -.5), (1.5, -1.3)):
        sph((x, y, .16), (.2, .16, .1), "#ffffff", seg=20)
    cyl((-2.6, -.6, .3), .26, .46, "#ef4a43", (0, 72, 20), r2=.34, b=.03)


# ---- what is the kind thing to do?
def crayons():                     # River dropped all his crayons
    island(WOOD)
    with at(-1.5, .35, .62, rz=16, ry=74):                                       # the box, on its side
        box((0, 0, 0), (1.0, 1.5, 1.7), "#ffd23e", .06); box((0, -.02, .2), (1.03, 1.53, .5), "#ff8a2e", .02); box((0, 0, .86), (.8, 1.3, .06), "#8a5a18", .01)
    q = 0
    for x, y, a, c in ((-.35, .1, 82, "#ef4a43"), (-.2, -.65, 64, "#3b86ef"), (.7, .55, 100, "#3fbf6a"), (.95, -.35, 40, "#ffc93b"), (1.65, .3, 118, "#9660e6"), (1.9, -.75, 76, "#ff7eb0"), (.3, -1.2, 96, "#ff8a2e"), (2.6, .05, 24, "#19b8a8")):
        with at(x, y, .22, rz=a - 90):
            cyl((0, 0, 0), .15, 1.0, c, (0, 90, 0), b=.03); cyl((.62, 0, 0), .14, .26, c, (0, 90, 0), r2=.04, b=.015)
            for d in (-.36, .34):
                cyl((d, 0, 0), .16, .05, INK, (0, 90, 0), b=.005)


def sad():                         # Raegar is feeling sad today
    island(("#ffd9e6", "#f0a9c4"), look=(0, 0, 1.58), lens=98)
    friend("raegar", 0, 0, .92, up=None, face=dict(bow=9, tear=True))
    for x, z, s_ in ((1.75, 3.2, .4),):
        thing(lambda: T.cloud_(c="#b9c6dd"), x, .3, z - .5, s_)
        for k in (-1, 0, 1):
            sph((x + k * .28, .2, z - .55 - (k % 2) * .16), (.05, .05, .1), mat("#6cc6ff", .05, 1), seg=16)


def cookie():                      # one cookie left, and two who want it
    island(("#ffcf9b", "#e2a35f"), look=(0, 0, 1.35), lens=98)
    friend("josh", -1.35, .75, .66, rz=16)
    friend("viraj", 1.35, .75, .66, rz=-16)
    cyl((0, -.35, .5), 1.75, .3, "#c98a4f", b=.08, v=72).scale = (1.25, .62, 1); cyl((0, -.35, .24), .4, .4, "#a86f3a", b=.05)
    cyl((0, -.4, .7), .95, .1, "#ffffff", b=.04, v=64).scale = (1, .72, 1); tor((0, -.4, .75), .86, .035, "#7fc4ff").scale = (1, .72, 1)
    cookie_(0, -.4, .86, .95)
    for x, y in ((.55, -.62), (-.6, -.3), (.4, -.12)):
        sph((x, y, .78), (.06, .05, .04), "#c98744", seg=12)


def knee():                        # Asher fell down and hurt his knee
    island(GRASS, look=(0, 0, 1.45), lens=98)
    skin, hc, style, shirt = B.FRIENDS["asher"]
    with at(0, .5, -.32, s=.92):
        friend_top("asher", dict(bow=5, tear=False))
        for t in (-1, 1):                                                       # sitting: a knee up, and one out in front
            k = (t * .5, -.98, 1.2) if t > 0 else (t * .55, -1.0, .78)
            f = (t * .62, -1.62, .56)
            tube([(t * .34, -.1, .84), tuple((a + b) / 2 for a, b in zip((t * .34, -.1, .84), k))], .27, "#3f62ad")
            tube([tuple((a + b) / 2 for a, b in zip((t * .34, -.1, .84), k)), k, f], .2, skin)
            sph((f[0], f[1] - .1, f[2] - .06), (.25, .36, .2), "#ffffff")
        for dx, dz, w in ((0, 0, .17), (-.1, .08, .09), (.1, -.08, .1)):        # the scrape
            sph((.5 + dx, -1.17, 1.24 + dz), (w, .06, w * .8), mat("#ef4a43", .3, .4), seg=20)
    for x, z, a in ((1.3, 1.75, -30), (1.55, 1.3, 0), (.98, 2.05, -60)):
        with at(x, -.9, z - .1, ry=a):
            box((0, 0, 0), (.34, .06, .09), "#ffd23e", .02)
    with at(-2.35, .1, .5, rz=20, ry=78):                                        # his scooter, on its side
        box((0, 0, 0), (.3, .42, 1.5), "#19b8a8", .06); tube([(0, 0, .7), (.95, 0, .95)], .07, "#c3cad8"); tube([(.95, -.4, .95), (.95, .4, .95)], .08, "#ef4a43")
        for z in (-.8, .82):
            tor((-.05, 0, z), .17, .08, INK, (90, 0, 0))
    tufts((2.6, -.5), (-1.3, -1.35), (1.7, -1.2))


def friend_top(name, face):
    """A friend from the waist up (he sits, and his legs are drawn where they belong)."""
    skin, hc, style, shirt = B.FRIENDS[name]
    lathe([(0, .62), (.5, .62), (.66, .82), (.64, 1.2), (.46, 1.66), (.3, 1.82), (0, 1.84)], lambda z: "#3f62ad" if z < .8 else shirt)
    tor((0, -.01, 1.76), .3, .075, B.shade(shirt, -.22)); star((0, -.66, 1.3), .2, "#ffd23e", .08)
    for t in (-1, 1):
        tube([(t * .46, -.02, 1.5), (t * .92, -.2, 1.2), (t * .78, -.78, 1.02)], .17, shirt); sph((t * .74, -.9, 1.02), (.2, .2, .2), skin)
    with at(0, 0, 1.8, rx=face.get("bow", 0)):
        with at(0, 0, -1.8):
            sph((0, 0, 2.68), (.97, .88, .92), skin); B.hair(style, hc)
            for t in (-1, 1):
                sph((t * .97, 0, 2.56), (.14, .16, .2), skin); B.eye((t * .36, -.83, 2.64), .14, white=False)
                with at(t * .38, -.86, 2.96, ry=t * 16):
                    tube([(-.15, .04, 0), (.15, .04, 0)], .04, B.shade(hc, .12))
            tube([(-.2, -.86, 2.2), (-.1, -.89, 2.29), (.1, -.89, 2.29), (.2, -.86, 2.2)], .042, INK); B.cheeks(.6, -.72, 2.4, .13)


def alone():                       # a new friend is standing all alone
    island(GRASS)
    thing(T.tree_, -2.45, .9, .05, .72)
    friend(("#c98f62", "#3a2620", "long", "#ff8a2e"), -1.15, -.55, .66, rz=8, face=dict(bow=5))
    for x, y, rz, k in ((1.6, .75, -30, "josh"), (2.65, .55, 28, "river")):      # the others are playing over there
        friend(k, x, y, .4, rz=rz, up=True)
    thing(T.football, 2.15, -.1, .06, .2)
    tufts((.2, -1.2), (-2.6, -.6), (2.9, -.4), (.4, .7))


@A.toy(560, 400, len(STORIES), 4)
def t_stories(i):
    fresh()
    globals()[STORIES[i]]()


if __name__ == "__main__":
    A.main()
