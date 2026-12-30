#!/usr/bin/env python3.11
"""Seek & Find's own models: the people in the crowds (whole little people, in three
skin tones and, where a clue can name a shirt, eight shirts), the few things no other
sheet has, the animals the other sheets show only the face of, and the big scenery once more at the size it is drawn. The rest of a place's
pictures come from the sheets the games already use (tools/seek-sheets.py puts each
place's sheet together).

    python3 tools/seek-people.py sk-folk --draft --out /tmp/x   # the same workshop as toy-art.py
    python3 tools/seek-people.py sk-folk sk-new sk-whole sk-big --out /tmp/seek

FOLK, NEW, WHOLE and BIG below are the order of the pictures; tools/seek-sheets.py reads them.
"""
import importlib.util, math, os, sys

import bpy  # noqa: F401  (the workshop needs it)

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True


def _load(name):
    s = importlib.util.spec_from_file_location(name.replace("-", "_"), os.path.join(HERE, name + ".py"))
    m = importlib.util.module_from_spec(s)
    s.loader.exec_module(m)
    return m


T = _load("thing-art")
A = T.A
for _n in "mat sph box cyl tor tube lathe poly star at look fit smile cheeks look_ INK WHT".split():
    globals()[_n] = getattr(T, _n)
OF = {}                                          # emoji -> (sheet, which one)
for _s in T.SHEETS:
    for _k, _e in enumerate(T.each(T.SHEETS[_s])):
        OF[_e] = (_s, _k)
MADE = dict(A.TOYS)
A.TOYS.clear()

TONES = ("light", "medium", "dark")
SKINS = ("#f3c39b", "#c98f62", "#8a5838")
HAIRS = ("#7a4a2c", "#3a2620", "#241a1c")
SHIRTS = ("#ff8a2e", "#e5382a", "#2f6fe0", "#2fb34a", "#9a3fd8", "#ffd21f", "#ff5fa8", "#19b8a8")
STYLES = ("short", "long", "boy", "pig", "bun", "boy", "long", "short")
PANTS = "#46527a"
_figure, _head = T.figure, T.head_


class who:
    """Everybody drawn inside is this person: every model that has a skin wears theirs."""
    def __init__(self, tone, style=None, hair=None):
        self.skin, self.hair, self.style = SKINS[tone], hair or HAIRS[tone], style

    def __enter__(self):
        me = self

        def fig(shirt, pants, hc=None, skin=None, **k):
            if me.style and k.get("style") not in ("hat", "hatlong", None):
                k["style"] = me.style
            _figure(shirt, pants, me.hair, me.skin, **k)
        self.was = {n: getattr(T, n) for n in ("SKIN", "BR", "DK", "figure", "head_")}
        T.SKIN = T.BR = T.DK = self.skin
        T.figure = fig
        return self

    def __exit__(self, *_):
        for n, v in self.was.items():
            setattr(T, n, v)


def whole(make, pants, arms=((-.6, .9), (.92, 1.5)), legs=((-.24, -.24), (.24, -.24)), shirt=None):
    """A portrait's model, standing up: its head and hat on a whole little person."""
    def head(skin=None, style="short", c=None, brow=None, shirt_=None, extra=None, **k):
        T.figure(shirt or k.get("shirt") or "#3b86ef", pants, legs_=legs, arms=arms, style=style)
        if extra:
            with at(0, 0, 1.24, s=.62):
                extra()
    was, T.head_ = T.head_, head
    try:
        make()
    finally:
        T.head_ = was


# ---- the crowd. Each takes the shirt's color
def runner(s):
    T.figure(s, PANTS, legs_=((-.95, .34), (.85, -.12)), arms=((-.75, 1.72), (.85, 1.2)), lean=12)


def walker(s):
    T.figure(s, PANTS, legs_=((-.46, -.2), (.46, -.24)), arms=((-.6, .8), (.66, .96)))


def stander(s):
    T.figure(s, PANTS, arms=((-.6, .9), (.86, 2.3)))


def wheelchair(s):
    g = mat("#5a6480", .3, .5)
    for y, r in ((.44, .74), (-.5, .74)):
        tor((-.16, y, .5), r, .08, INK, (90, 0, 0)); tor((-.16, y - .02, .5), r * .78, .035, "#c9d2e2", (90, 0, 0)); sph((-.16, y, .5), .12, "#c9d2e2", seg=20)
    box((-.1, 0, .72), (.96, .84, .14), "#33394d", .05); box((-.62, 0, 1.24), (.12, .8, .96), "#33394d", .05); tube([(-.62, 0, 1.6), (-.92, 0, 1.76)], .06, g)
    tube([(.4, -.3, .7), (.72, -.3, .1), (1.06, -.3, .04)], .05, g); sph((.78, -.34, -.1), .15, INK, seg=20)
    with at(-.1, -.06, .24, s=1):
        T.figure(s, PANTS, legs_=((.72, .0), (.92, .0)), arms=((-.5, .84), (.62, .86)))


def cartwheel(s):
    with at(0, 0, 1.5, ry=148):
        with at(0, 0, -1.36):
            T.figure(s, PANTS, legs_=((-1.0, .1), (1.0, .1)), arms=((-.95, 2.3), (.95, 2.3)))


def juggler(s):
    T.figure(s, PANTS, arms=((-.96, 1.5), (.96, 1.5)))
    for a, c in ((-70, "#ffffff"), (-24, "#33394d"), (24, "#ffffff"), (70, "#33394d")):
        sph((1.3 * math.sin(math.radians(a)), -.1, 2.1 + 1.42 * math.cos(math.radians(a))), .26, mat(c, .15, .9), seg=30)


def fairy(s):
    w = mat("#c9eaff", .1, .9, .1)
    for t in (-1, 1):
        sph((t * 1.0, .4, 2.0), (.9, .1, .62), w, (0, t * -30, 0)); sph((t * .84, .4, 1.1), (.62, .1, .44), "#ffe3f1", (0, t * 26, 0))
    T.figure(s, T.SKIN, arms=((-.7, 1.0), (1.0, 2.2)), style="long"); lathe([(0, .5), (.46, .5), (1.0, -.3), (0, -.2)], lambda z: s, p=(0, 0, .56))
    tube([(1.0, -.16, 2.0), (1.24, -.2, 2.8)], .04, "#c98a4b"); star((1.28, -.2, 3.0), .34, "#fff0a0", .1)


# ---- somebody in particular: three tones, always the same clothes
def friends():
    k = [SKINS.index(T.SKIN), 0]; k[1] = (k[0] + 1) % 3
    for x, n, c, st, a in ((-.8, k[0], "#ff5fa8", "long", ((-.6, .9), (.8, .9))), (.8, k[1], "#2f9fe0", "short", ((-.8, .9), (.6, .9)))):
        with at(x, 0, 0):
            _figure(c, PANTS if x > 0 else "#8f62e0", HAIRS[n], SKINS[n], arms=a, style=st)


def rower():
    r = "#ef4a43"
    poly((0, 0, .1), [(-1.9, .5), (1.9, .5), (1.36, -.3), (-1.36, -.3)], 1.1, r, b=.12); poly((0, -.03, .44), [(-1.94, .12), (1.94, .12), (1.84, -.08), (-1.84, -.08)], 1.16, "#ffffff", b=.05)
    with at(-.1, .06, .34, s=.92):
        T.figure("#ffb12e", PANTS, arms=((-.8, 1.0), (.9, 1.0)))
    for t in (-1, 1):
        tube([(t * .5, -.5, 1.3), (t * 1.7, -.7, .1)], .06, "#c98a4b"); sph((t * 1.8, -.72, -.06), (.2, .08, .32), "#e0a860", (0, t * -44, 0))
    T.water_(-.16, 2.2)


def snowboarder():
    sph((0, .1, -.34), (2.0, 1.0, .24), "#eef5ff")
    with at(0, 0, .02, ry=9):
        poly((0, -.06, -.04), [(-1.5, .12), (-1.3, -.06), (1.3, -.06), (1.5, .12), (1.3, .06), (-1.3, .06)], .44, "#ff4d9a", b=.05)
        with at(0, 0, .2):
            T.figure("#19b8a8", "#33394d", legs_=((-.56, .0), (.56, .0)), arms=((-1.05, 1.5), (1.05, 1.7)), style="hat")
            with at(0, 0, 1.24, s=.62):
                sph((0, .06, 2.1), (1.14, 1.04, .66), "#ffd21f"); sph((0, .06, 2.86), .3, "#ffffff"); tor((0, .02, 1.86), 1.02, .11, "#ffffff", (8, 0, 0))


def astronaut():
    w = "#eef2fa"
    with at(0, 0, 0):
        _figure(w, w, INK, T.SKIN, legs_=((-.26, -.24), (.26, -.24)), arms=((-.74, 1.1), (.86, 2.1)), style=None)
        box((0, .34, 1.3), (.9, .4, 1.0), "#c3d0e6", .12); box((0, -.4, 1.24), (.44, .1, .24), "#8fb4ea", .04); [sph((x, -.47, 1.26), .05, c, seg=12) for x, c in ((-.12, "#ef4a43"), (0, "#ffd23e"), (.12, "#3bb765"))]
        with at(0, 0, 1.24, s=.62):
            sph((0, .3, 1.66), (1.42, 1.1, 1.36), w); tor((0, -.3, 1.62), 1.12, .14, "#c3d0e6", (90, 0, 0)); T.mane("boy", HAIRS[SKINS.index(T.SKIN)])


def farmer():
    whole(T.farmer, "#3f62ad", arms=((-.6, .9), (.96, 1.3)))
    tube([(.98, -.2, -.24), (.98, -.2, 2.1)], .06, "#c98a4b")
    for d in (-.22, 0, .22):
        tube([(.98, -.2, 2.1), (.98 + d, -.2, 2.24), (.98 + d, -.2, 2.72)], .045, "#8f9fbd")


def cook():
    whole(T.chef, "#e8ecf4", arms=((-.6, .9), (.96, 1.4)))
    tube([(1.0, -.2, 1.2), (1.0, -.2, 2.2)], .06, "#c98a4b"); sph((1.0, -.2, 2.36), (.2, .08, .26), "#d9a05a", seg=24)


def biker():
    T.biker()


def swimmer():
    T.swimmer()


def surfer():
    T.surfer()


def mermaid():
    T.mermaid_()


HATS = [("cook", cook), ("firefighter", lambda: whole(T.fireman, "#e8a02e")), ("police", lambda: whole(T.cop, "#2f4f9c", arms=((-.6, .9), (.86, 2.2)))),
        ("builder", lambda: whole(T.builder, "#3f62ad")), ("doctor", lambda: whole(T.doctor, "#7fd0c0")), ("teacher", lambda: whole(T.schoolma, "#5a4a86", arms=((-.6, .9), (1.0, 2.1)))),
        ("farmer", farmer), ("artist", lambda: whole(T.painter, "#33394d", arms=((-.92, 1.4), (.92, 1.5)))), ("prince", lambda: whole(T.prince_, "#ffffff")),
        ("princess", lambda: whole(T.queen, "#ff9fd0", arms=((-.7, 1.0), (.86, 2.2)))), ("wizard", lambda: whole(T.wizard, "#5a4fd0")), ("elf", lambda: whole(T.elf_, "#3bb765", arms=((-.7, 1.0), (.86, 2.2)))),
        ("pilot", lambda: whole(T.pilot, "#2a3a5c", arms=((-.6, .9), (.86, 2.2))))]
CROWD = [("runner", runner), ("walker", walker), ("stander", stander), ("wheelchair", wheelchair), ("cartwheel", cartwheel), ("juggler", juggler), ("fairy", fairy)]
SELF = [("biker", biker), ("friends", friends), ("swimmer", swimmer), ("surfer", surfer), ("rower", rower), ("astronaut", astronaut), ("mermaid", mermaid), ("snowboarder", snowboarder)]

# (kind, variant): a crowd kind's variant is its shirt (and the tone goes round with it);
# the others' is their tone
FOLK = [(k, n) for k, _ in CROWD for n in range(8)] + [(k, n) for k, _ in SELF + HATS for n in range(3)]


@A.toy(192, 192, len(FOLK), 12)
def t_sk_folk(i):
    kind, n = FOLK[i]
    T.more(); look(z=1.4, lens=96, floor=False, y=2.6)
    crowd = dict(CROWD)
    with who(n % 3, STYLES[n] if kind in crowd else ("short", "long", "boy")[n]):
        crowd[kind](SHIRTS[n]) if kind in crowd else dict(SELF + HATS)[kind]()
    fit(.03)


# ---- what no other sheet has
def horse():
    c, d = "#c98548", "#5d3a24"
    T.quad(c, c, (1.3, .64, .62), 1.34, "#33272a", w=.19); tube([(.7, 0, 1.6), (1.16, 0, 2.1), (1.34, 0, 2.5)], .36, c, taper=[1.4, 1.05, .9]); sph((1.44, -.06, 2.66), (.5, .42, .44), c); sph((1.86, -.12, 2.42), (.42, .36, .32), "#e8b98a")
    T.eye((1.5, -.46, 2.76), .13, white=False); smile((1.96, -.46, 2.34), .14, .03)
    for x, z in ((1.2, 3.1), (1.0, 2.8), (.84, 2.4), (.68, 2.0)):
        sph((x, .06, z), (.24, .24, .3), d, seg=24)
    tube([(-1.3, 0, 1.6), (-1.8, 0, 1.4), (-1.9, 0, .7)], .2, d, taper=[.8, 1.3, .5])
    for t in (0, 1):
        cyl((1.24 + t * .2, -.1 + t * .2, 3.12), .1, .3, c, r2=.02)


def monkey():
    c, l = "#a5713f", "#f7dcb4"
    tube([(-.6, .2, .3), (-1.4, .2, .3), (-1.7, .2, 1.1), (-1.3, .2, 1.6), (-1.1, .2, 1.3)], .12, c)
    sph((0, 0, .84), (.74, .6, .84), c); sph((0, -.42, .8), (.46, .26, .54), l)
    for t in (-1, 1):
        sph((t * .56, -.4, .2), (.44, .36, .24), c); sph((t * .66, -.72, .16), (.24, .2, .16), l, seg=24)
    tube([(-.56, 0, 1.2), (-1.0, -.2, .9), (-.7, -.5, .5)], .17, c); tube([(.56, 0, 1.2), (1.1, -.1, 1.5), (1.24, -.16, 2.1)], .17, c); sph((1.26, -.18, 2.2), .2, l, seg=24)
    with at(0, -.06, 1.1, s=.76):
        T.two(1.12, .05, 1.5, (.36, .2, .4), c); T.two(1.12, -.12, 1.5, (.22, .12, .25), l); T.skull(c, (1.04, .9, .94)); T.two(.3, -.6, 1.66, (.42, .36, .4), l); sph((0, -.62, 1.14), (.66, .42, .42), l)
        look_(.32, 1.68, .15, -.94); T.nose_("#6b4226", 1.36, -1.02, (.12, .08, .07)); T.grin(1.06, .28, -1.04)


def jellyfish():
    c = mat("#ff9fd8", .12, .9)
    lathe([(0, 1.3), (.6, 1.2), (1.1, .74), (1.24, .1), (1.1, -.04), (0, .06)], lambda z: "#ff9fd8", p=(0, 0, 1.7)); [sph((x, -.1, 1.68), (.24, .24, .16), "#ffc6e8", seg=24) for x in (-.9, -.45, 0, .45, .9)]
    look_(.36, 2.24, .17, -1.1); smile((0, -1.27, 1.98), .2, .04); cheeks(.66, -1.06, 2.0, .13)
    for k, x in enumerate((-.8, -.4, 0, .4, .8)):
        d = .22 if k % 2 else -.22
        tube([(x, 0, 1.6), (x + d, 0, 1.0), (x - d, 0, .4), (x + d * .6, 0, -.2)], .11, c if k % 2 else "#d77fe0", taper=[1.2, 1, .8, .3])


def coral():
    c = "#ff6f6a"
    sph((0, .1, 0), (1.2, .7, .3), "#e9d3a0")
    for p in ([(0, 0, .1), (0, 0, 1.4), (.1, 0, 2.9)], [(0, 0, .7), (-.7, 0, 1.4), (-.9, 0, 2.4)], [(0, 0, .9), (.8, 0, 1.6), (.96, 0, 2.5)], [(-.7, 0, 1.4), (-1.3, 0, 1.7), (-1.5, 0, 2.2)], [(.8, 0, 1.6), (1.4, 0, 1.8), (1.6, 0, 2.3)], [(.04, 0, 1.9), (-.36, 0, 2.4), (-.4, 0, 2.9)]):
        tube(p, .27, c, taper=[1.2, 1, .86]); sph(p[-1], .26, "#ff9a90", seg=24)


def dodo():
    c, l = "#8f9db8", "#dfe6f2"
    for t in (-1, 1):
        tube([(t * .3 - .1, 0, .7), (t * .3 - .1, 0, .16)], .1, "#ffb12e"); sph((t * .3 + .04, -.1, .08), (.3, .22, .1), "#ffb12e", seg=24)
    sph((-.1, 0, 1.3), (1.1, .86, .86), c); sph((.14, -.36, 1.16), (.7, .56, .58), l); sph((-.4, -.7, 1.4), (.5, .2, .36), "#7383a3", (0, 16, 0))
    for k in range(3):
        sph((-1.2 - k * .08, 0, 1.7 + k * .2), (.32, .22, .2), l, (0, 30 + k * 20, 0), seg=24)
    tube([(.6, 0, 1.7), (.8, 0, 2.3)], .4, c); sph((.8, -.04, 2.6), (.56, .5, .5), c); T.eye((.8, -.52, 2.74), .13, white=False)
    tube([(1.1, -.1, 2.6), (1.6, -.14, 2.62), (1.9, -.14, 2.3), (1.8, -.14, 2.06)], .24, "#ffc84a", taper=[1.1, 1.1, .9, .4])


def mountaintrain():
    lathe([(0, 2.9), (.5, 2.2), (1.5, .6), (1.9, 0), (0, 0)], lambda z: "#ffffff" if z > 2.1 else "#7f95ba", p=(-.5, 1.1, 0))
    box((0, 0, -.06), (4.2, 1.1, .16), "#a88a66", .05); [tube([(-2.1, y, .08), (2.1, y, .08)], .05, "#8f9fbd") for y in (-.4, .3)]
    for x, c in ((-1.05, "#3bb765"), (1.05, "#ef4a43")):
        box((x, -.06, .92), (1.9, .96, 1.2), c, .16); box((x, -.06, 1.58), (2.0, 1.04, .16), "#fff3d6", .06)
        for d in (-.56, 0, .56):
            box((x + d, -.56, 1.08), (.42, .06, .46), "#bfe6ff", .05)
        for d in (-.56, .56):
            cyl((x + d, -.54, .26), .22, .14, INK, (90, 0, 0), b=.04)


def postoffice():
    box((0, .1, 1.3), (3.0, 1.4, 2.6), "#ffe2ad", .08); box((0, .06, 2.74), (3.3, 1.6, .26), "#ef4a43", .08); box((0, -.7, 1.94), (2.3, .12, .5), "#ef4a43", .06); T.words("POST", (0, -.8, 1.94), .62, "#ffffff", .1)
    box((0, -.64, .6), (.72, .1, 1.2), "#8a4a2f", .05); [box((x, -.64, .86), (.7, .1, .66), "#8fd0ff", .05) for x in (-.98, .98)]
    box((1.7, -.76, .5), (.44, .44, 1.0), "#3b86ef", .1); box((1.7, -1.0, .72), (.28, .05, .08), "#22304f", .02); sph((0, .1, 3.1), .16, "#ffd23e", seg=20)


NEW = [("horse", horse), ("monkey", monkey), ("jellyfish", jellyfish), ("coral", coral), ("dodo", dodo), ("mountaintrain", mountaintrain), ("postoffice", postoffice)]


@A.toy(384, 384, len(NEW), 4)
def t_sk_new(i):
    T.more(); look(z=1.4, lens=96, floor=False, y=2.6); NEW[i][1](); fit(.03)


# ---- the animals every other sheet shows as a face: here they have bodies, or a park is
# full of heads. The face is the same one, so he knows it again. (And a plane going up.)
def sitting(head, c, l, tail=None, z=1.12, k=.78, paw=None):
    """Sitting up like a soft toy, looking at him."""
    if tail:
        tail()
    sph((0, 0, .84), (.8, .64, .88), c); sph((0, -.42, .8), (.5, .28, .58), l)
    for t in (-1, 1):
        sph((t * .6, -.42, .2), (.42, .4, .26), c); sph((t * .66, -.78, .2), (.22, .12, .16), paw or l, seg=24)
        tube([(t * .56, -.1, 1.36), (t * .8, -.42, .96), (t * .5, -.68, .72)], .2, c, taper=[1.1, 1, 1]); sph((t * .46, -.74, .68), (.2, .18, .18), paw or c, seg=24)
    with at(0, -.04, z, s=k):
        head()


def bushy(c, tip, bands=None):
    def draw():
        for k, (x, y, r) in enumerate(((.8, .3, .3), (1.16, .56, .38), (1.36, .94, .42), (1.36, 1.36, .38), (1.22, 1.7, .28))):
            sph((x, .24, y), r, (bands[k % 2] if bands else c) if k < 4 else tip)
    return draw


def tuft(c, tip):
    def draw():
        tube([(.6, .2, .3), (1.24, .2, .3), (1.5, .2, .8), (1.3, .2, 1.34)], .1, c); sph((1.28, .2, 1.46), (.2, .18, .28), tip)
    return draw


def tiger_tail():
    pts = [(.6, .2, .3), (1.2, .2, .3), (1.5, .2, .8), (1.36, .2, 1.4)]
    tube(pts, .14, "#ff9f2e"); [sph(p, r, "#3a2a2a", seg=24) for p, r in (((1.2, .2, .31), .15), ((1.46, .2, .84), .155), ((1.35, .2, 1.46), .16))]


def frog_():
    c, l = "#62cf62", "#eaf8c0"
    sph((0, .1, .7), (1.06, .84, .72), c); sph((0, -.5, .66), (.66, .42, .56), l)
    for t in (-1, 1):
        sph((t * 1.0, .1, .56), (.46, .66, .5), c, (0, t * -14, 0)); sph((t * 1.14, -.62, .14), (.44, .3, .13), "#4fb450")
        tube([(t * .62, -.4, .8), (t * .74, -.8, .4), (t * .6, -.98, .14)], .15, c); sph((t * .6, -1.04, .1), (.26, .2, .1), "#4fb450", seg=24)
    with at(0, -.1, .74, s=.82):
        T.frog()


def fourlegs(c, legs, head, body=(1.3, .72, .7), z=1.24, hoof=None, belly=None, w=.24, at_=(.94, -.22, 1.16), k=.74, tail=None):
    """Standing side on, his face turned to him."""
    T.quad(c, legs, body, z, hoof, w=w, belly=belly)
    if tail:
        tail()
    with at(*at_, s=k):
        head()


def rope(c, tip, x=-1.36):
    return lambda: (tube([(x, 0, 1.5), (x - .34, 0, 1.2), (x - .36, 0, .8)], .07, c), sph((x - .36, 0, .7), .15, tip, seg=20))


def sheep_():
    q = T.random.Random(5)
    for x in (-.8, .5):
        for y in (-.32, .32):
            cyl((x, y, .4), .15, .84, "#6b5a55", b=.05)
    for n in range(44):
        a, h = n * 2.4, 1 - 2 * (n + .5) / 44
        r = math.sqrt(1 - h * h)
        sph((1.12 * r * math.cos(a) - .16, .66 * r * math.sin(a), 1.3 + .62 * h), q.uniform(.34, .44), "#f1ece3", seg=24)
    with at(.98, -.3, 1.02, s=.6):
        T.sheep()


def unicorn_():
    c, r = "#f1e8ff", ["#ff7eb0", "#ffb14a", "#ffe04a", "#6fd38a", "#62b6ff", "#b18cff"]
    T.quad(c, c, (1.2, .64, .64), 1.24, "#ffcf4a", w=.2)
    for n, col in enumerate(r):
        tube([(-1.14, 0, 1.5), (-1.6, -.02 + n * .03, 1.6 - n * .08), (-1.86 + n * .07, 0, .9), (-1.66 + n * .1, 0, .4)], .1, col, taper=[.8, 1.2, 1, .4])
    tube([(.6, 0, 1.5), (.94, 0, 2.0)], .42, c)
    with at(1.0, -.2, 1.44, s=.7):
        T.unicorn()


def hen_():
    c, o = "#fbf7f2", "#ffb12e"
    for n, (x, z, a) in enumerate(((-1.16, 1.9, -34), (-1.36, 1.64, -52), (-1.4, 1.36, -72))):
        sph((x, .05, z), (.2, .26, .54), ["#ffffff", "#efe8df", "#ffffff"][n], (0, a, 0))
    for t in (0, 1):
        tube([(-.1 + t * .4, -.1 + t * .2, .5), (-.1 + t * .4, -.1 + t * .2, .06)], .07, o); [tube([(-.1 + t * .4, -.1 + t * .2, .06), (-.1 + t * .4 + d, -.4 + t * .2, .03)], .05, o) for d in (-.16, 0, .16)]
    sph((-.1, 0, 1.2), (1.1, .84, .86), c); sph((-.3, -.7, 1.24), (.62, .24, .42), "#efe8df", (0, 14, 0)); tube([(.5, 0, 1.4), (.72, 0, 2.0)], .46, c)
    with at(.72, -.1, 1.5, s=.62):
        T.zodiac(9)


def dragon_():
    c, l = "#3fae6a", "#ffe9a8"
    for t in (-1, 1):
        poly((t * .5, .36, 1.0), [(t * x, z) for x, z in ([(0, 0), (.5, .7), (1.36, 1.1), (1.24, .56), (1.44, .16), (.94, .12), (.72, -.24)])][::t], .1, "#ffb14a", b=.04)
    tube([(.5, .3, .3), (1.2, .3, .24), (1.7, .2, .5), (1.8, .1, 1.0)], .26, c, taper=[1.3, 1, .7, .3]); poly((1.82, .1, 1.14), [(-.2, -.16), (.2, -.16), (0, .3)], .12, "#ff6f4a", b=.03)
    sitting(T.A.dragonhead, c, l, z=1.24, k=.66, paw="#ffcf6a")


def takeoff():
    """On its way up, with no bit of runway under it: it hangs in a sky."""
    T.turned(T.MORE["plane"], -30, (0, 0, .4))
    for k, (x, z) in enumerate(((-2.0, .1), (-2.6, -.2), (-3.1, -.5))):
        sph((x, .3, z), .34 - k * .07, "#ffffff", seg=24)


WHOLE = [("bear", lambda: sitting(T.bear, "#a8683a", "#f0cfa0")), ("polarbear", lambda: sitting(T.polarbear, "#f4f7fb", "#ffffff", paw="#cfd9e8")),
         ("lion", lambda: sitting(T.lion, "#ffc04a", "#fff0cc", tuft("#ffc04a", "#c8641e"))), ("tiger", lambda: sitting(T.tiger, "#ff9f2e", "#fffaf0", tiger_tail)),
         ("fox", lambda: sitting(T.fox, "#ff8a3a", "#fff6ea", bushy("#ff8a3a", "#fff6ea"), paw="#5a3326")), ("raccoon", lambda: sitting(T.raccoon, "#97a0ae", "#e8edf3", bushy("#97a0ae", "#3f4757", ("#97a0ae", "#3f4757")), paw="#3f4757")),
         ("dragon", dragon_), ("frog", frog_), ("elephant", lambda: fourlegs("#92a8cc", "#92a8cc", T.elephant, (1.36, .84, .84), 1.36, "#e8eef8", w=.32, at_=(.96, -.3, 1.0), k=.8, tail=rope("#92a8cc", "#6f86ac"))),
         ("hippo", lambda: fourlegs("#9a93b8", "#9a93b8", T.hippo, (1.36, .84, .8), 1.14, "#c9c3de", w=.32, at_=(.96, -.3, .74), k=.74)), ("sheep", sheep_), ("unicorn", unicorn_), ("chicken", hen_), ("takeoff", takeoff)]


@A.toy(384, 384, len(WHOLE), 4)
def t_sk_whole(i):
    T.more(); look(z=1.4, lens=96, floor=False, y=2.6); WHOLE[i][1](); fit(.03)


# ---- the big scenery, once more, at the size a picture draws it
BIG = "🌳🌲🌴⛱🛖🏠🏢🏪🏥🏫⛲🐘🦒🦏🦛🐊🚌🚒🚑🚚🚜⛄🏔🎪🦕🦖🌋🦣🛏🛋⛺🏰🐉🌈🕸🪴🏨🏗🚛🚉🚂🚃🚅🚋"
BIG = T.each(BIG)


@A.toy(384, 384, len(BIG), 8)
def t_sk_big(i):
    s, k = OF[BIG[i]]
    MADE[s]["fn"](k)


# ---- the animals in his little books (scripts/story-scenes.js), whole and big: the same ones, and a few more
def curl(c, tip=None):
    return lambda: (tube([(.5, .3, .3), (1.2, .3, .26), (1.6, .24, .7), (1.44, .2, 1.3)], .17, c, taper=[1.2, 1.1, 1, .8]), sph((1.42, .2, 1.4), (.16, .16, .2), tip or c, seg=20))


def dyed(fn, swap):
    """The same animal in another coat."""
    def draw():
        was, use = {}, {T, T.A, sys.modules[__name__]} | {m for x in T.SHOPS for m in x}

        def dip(c):
            return swap.get(c, c) if isinstance(c, str) else c
        for m in use:
            for n in ("sph", "cyl", "tube", "box", "tor", "poly", "lathe"):
                if hasattr(m, n):
                    was[(m, n)] = getattr(m, n)
        for (m, n), f in was.items():
            setattr(m, n, (lambda f: lambda *a, **k: f(*[dip(x) for x in a], **k))(f))
        try:
            fn()
        finally:
            for (m, n), f in was.items():
                setattr(m, n, f)
    return draw


def patches():
    for x, z, r, c in ((.5, 1.3, .3, "#4a4552"), (-.62, .9, .32, "#ff9f3c"), (-.3, 1.44, .2, "#4a4552")):
        sph((x, -.36, z), (r, .34, r), c, seg=24)


def coat():
    """The goat's red coat and scarf."""
    sph((-.14, 0, 1.24), (.98, .72, .66), "#e5383b"); tor((.74, 0, 1.6), .42, .13, "#2f6fe0", (0, 34, 0)); box((.8, -.46, 1.2), (.2, .1, .62), "#2f6fe0", .04)
    for x in (-.5, 0, .4):
        sph((x, -.72, 1.2), (.08, .05, .08), "#ffd23e", seg=16)


def yellowbird():                                # 羽毛是彩色的，头是黄色的
    T.MORE["parrot"](); y = "#ffd23e"
    sph((0, .06, 2.4), (.8, .66, .74), y); sph((0, -.3, 2.72), (.6, .42, .36), y)
    for t in (-1, 1):
        sph((t * .52, -.4, 2.12), (.26, .3, .3), y)


BROWN = {"#fbf6f0": "#b9784a", "#4a4552": "#8a5230", "#c97a88": "#c97a88"}
KIT, CREAM = "#ffb14a", "#fff6ea"
BEASTS = [("fox", dict(WHOLE)["fox"]), ("hen", hen_), ("frog", frog_), ("pig", lambda: sitting(lambda: T.zodiac(11), "#ff9fb4", "#ffd3dc", paw="#f07f9a")),
          ("cat", lambda: sitting(T.cat, KIT, CREAM, curl(KIT, "#e0832a"))), ("dog", lambda: sitting(lambda: T.zodiac(10), "#e6b273", "#fff3df", curl("#e6b273"))),
          ("mouse", lambda: sitting(lambda: T.zodiac(0), "#a9b0c4", "#e9ecf5", curl("#ffb3c4"))), ("bunny", lambda: sitting(dyed(T.bunny, {"#e8d3c6": "#f7f4f0"}), "#f7f4f0", "#ffffff")),
          ("wolf", lambda: sitting(T.wolf, "#7f8aa0", "#e6eaf2", bushy("#7f8aa0", "#e6eaf2"))), ("cow", T.cow_), ("calf", lambda: sitting(T.cow, "#fbf6f0", "#ffffff", paw="#5a4a48")),
          ("sheep", sheep_), ("blacksheep", dyed(sheep_, {"#f1ece3": "#4b4754"})), ("hippo", dict(WHOLE)["hippo"]), ("goat", T.goat), ("coatgoat", lambda: (T.goat(), coat())),
          ("horse", dyed(horse, {"#c98548": "#f6f2ec", "#5d3a24": "#c9b7a4", "#e8b98a": "#ffe1d6"})), ("blackcat", lambda: sitting(dyed(T.cat, {KIT: "#3d3a4a", "#e0832a": "#54506a"}), "#3d3a4a", "#54506a", curl("#3d3a4a"))),
          ("calico", lambda: (sitting(dyed(T.cat, {KIT: "#fdf5ea", "#e0832a": "#ff9f3c"}), "#fdf5ea", "#ffffff", curl("#ff9f3c", "#4a4552")), patches())),
          ("dogrun", dyed(T.dog_, {"#d9995a": "#f0c284", "#8a5530": "#9a5f38"})), ("bunnyrun", dyed(T.hare, {"#c9a072": "#f7f4f0", "#d6b083": "#ece7e0", "#f6e8d3": "#ffffff"})),
          ("browncow", dyed(T.cow_, BROWN)), ("browncalf", lambda: sitting(dyed(T.cow, {WHT: "#b9784a", "#3d3a48": "#8a5230"}), "#b9784a", "#f3dcc0", paw="#5a4a48")),
          ("yellowbird", lambda: yellowbird()), ("goldleaf", lambda: dyed(T.MORE["leaf"], {T.RED: "#ffc42e", "#b8301f": "#c98a1a", "#ff9c86": "#fff0a8"})())]


@A.toy(400, 400, len(BEASTS), 5)
def t_beasts(i):
    T.more(); look(z=1.4, lens=96, floor=False, y=2.6); BEASTS[i][1](); fit(.03)


if __name__ == "__main__":
    A.main()
