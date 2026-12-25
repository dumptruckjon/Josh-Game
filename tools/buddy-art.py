#!/usr/bin/env python3.11
"""🧸 Josh's buddies: the friend he picks once, who stands on his home screen,
beside him in his games, and jumps in when he wins (scripts/buddy.js). The same
workshop as tools/toy-art.py. One sheet a buddy: saying hello, cheering with
both arms up, and (always the last) thinking, a hand at his chin, for when a tap
was not the one. His friends have a portrait too (their face fills it), for the
places a game shows who is who.

    python3 tools/buddy-art.py --list
    python3 tools/buddy-art.py bud-josh bud-red --draft --out /tmp/look
    python3 tools/buddy-art.py $(python3 tools/buddy-art.py --list) --out assets/toys

The people are his real friends as scripts/content.js describes them (skin,
hair, shirt); the heroes, the pups, the number friends and the star are ours.
"""
import contextlib, importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("toy_art", os.path.join(HERE, "toy-art.py"))
A = importlib.util.module_from_spec(_s)
_s.loader.exec_module(A)
A.TOYS.clear()
A.PLACES.clear()
for _n in "mat sph box cyl tor tube lathe poly star eye smile cheeks at INK sky sun cam".split():
    globals()[_n] = getattr(A, _n)

W, H = 540, 540                    # square, like the drawings they take over from
WHT = "#ffffff"


def shade(c, k):
    v = [int(c[i:i + 2], 16) for i in (1, 3, 5)]
    v = [round(x + (255 - x) * k) if k > 0 else round(x * (1 + k)) for x in v]
    return "#%02x%02x%02x" % tuple(v)


def stage(face=False):
    """The app's light from the upper left, but high, so his shadow stays under his feet."""
    if face:
        A.stage((0, -14.5, 3.3), (0, 0, 2.72), 190, floor=False)
        return                     # the light on his face, not on the top of his head
    A.stage((0, -14.5, 3.0), (0, 0, 1.98), 104)
    for o in A.bpy.data.objects:
        if o.type == "LIGHT" and o.data.type == "SUN":
            o.rotation_euler = (math.radians(17), 0, math.radians(-30))


HM = "hm"                          # the third way he can be (hello, hooray, hm): he is thinking


def nod(z, a):
    """Tips a head about its neck, z up. (Two moves: back to where it was drawn.)"""
    e = contextlib.ExitStack()
    e.enter_context(at(0, 0, z, ry=a))
    e.enter_context(at(0, 0, -z))
    return e


def hmm(x=1.68, z=3.62, s=.95, by=(1.26, 2.9)):
    """What he is thinking: a little cloud with a question mark in it."""
    m = mat("#ffffff", .9, 0, .35)
    for k, r in ((0, .1), (.42, .15)):
        sph((by[0] + (x - by[0]) * k, -.2, by[1] + (z - by[1]) * k), r * s, m)
    with at(x, -.2, z, s=s):
        for dx, dz, r in ((0, .1, .46), (-.4, -.04, .33), (.4, -.02, .34), (-.2, -.2, .32), (.2, -.2, .33), (-.22, .26, .32), (.24, .26, .32)):
            sph((dx, 0, dz), (r, r * .6, r), m)
        tube([(-.17, -.36, .2), (-.15, -.37, .42), (.17, -.37, .44), (.2, -.37, .16), (.0, -.37, .1), (0, -.37, -.12)], .066, "#2b6cff")
        sph((0, -.37, -.27), .078, "#2b6cff")


def brows(x, y, z, w, c, r=.04):
    """One up, one level: he is working it out."""
    for s, up, a in ((-1, 0, -7), (1, .1, 6)):
        with at(s * x, y, z + up, ry=a):
            tube([(-w, .04, -.03), (0, 0, .03), (w, .04, -.03)], r, c)


def grin(p, w):                    # a big open laugh
    x, y, z = p
    sph((x, y + .05, z), (w, .1, w * .82), "#8c2233")
    sph((x, y - .02, z - w * .42), (w * .62, .08, w * .34), "#ff7d8f")
    sph((x, y - .01, z + w * .55), (w * .72, .07, w * .16), WHT)


def body(shirt, pants, shoe, hand, up, neck=None, belly=None):
    """Short legs, a round little body, and two arms: one waving, or both up
    (or, for a portrait, up=None: both down)."""
    for s in (-1, 1):
        a = s * (9 if up is True else 3)
        with at(s * .3, .02, .78, ry=-a):
            cyl((0, 0, -.32), .235, .66, pants, b=.08)
            sph((s * .03, -.12, -.68), (.29, .4, .2), shoe)
    lathe([(0, .62), (.5, .62), (.66, .82), (.64, 1.2), (.46, 1.66), (.3, 1.82), (0, 1.84)], lambda z: pants if z < .8 else shirt)
    if neck:
        tor((0, -.01, 1.76), .3, .075, neck)
    for s in (-1, 1):
        if up == HM:
            if s > 0:              # a hand at his chin, a finger on his cheek
                tube([(.46, -.04, 1.5), (1.06, -.42, 1.02), (.52, -.98, 1.62)], .17, shirt)
                sph((.45, -1.0, 1.84), (.21, .19, .2), hand)
                sph((.56, -1.02, 2.06), (.066, .066, .15), hand, (0, 14, 0))
            else:                  # …and one on his hip
                tube([(-.46, -.02, 1.5), (-1.16, -.06, 1.3), (-.78, -.3, .98)], .17, shirt)
                sph((-.68, -.34, .92), (.2, .19, .19), hand)
        elif up:
            tube([(s * .48, -.02, 1.5), (s * 1.0, -.08, 1.72), (s * 1.34, -.14, 2.42)], .17, shirt)
            sph((s * 1.38, -.15, 2.62), (.22, .19, .23), hand)
            for x, z, a in ((-.13, 2.82, -16), (0, 2.88, 0), (.13, 2.82, 16)):
                sph((s * 1.38 + x, -.17, z), (.065, .065, .13), hand, (0, a, 0))
        elif s > 0 and up is not None:   # hello!
            tube([(.48, -.02, 1.5), (1.0, -.16, 1.42), (1.3, -.24, 2.02)], .17, shirt)
            sph((1.33, -.26, 2.22), (.22, .19, .23), hand)
            for x, z, a in ((-.13, 2.42, -16), (0, 2.48, 0), (.13, 2.42, 16)):
                sph((1.33 + x, -.28, z), (.065, .065, .13), hand, (0, a, 0))
        else:
            tube([(s * .46, -.02, 1.5), (s * .84, -.06, 1.24), (s * .9, -.16, .9)], .17, shirt)
            sph((s * .9, -.18, .74), (.2, .19, .21), hand)


def hair(style, c):
    lt = shade(c, .1)
    if style == "bowl":            # River: a smooth bowl with a straight fringe
        sph((0, .16, 2.94), (1.06, .98, .86), c)
        for k in range(9):
            a = math.radians(-64 + k * 16)
            sph((.98 * math.sin(a), .02 - .86 * math.cos(a), 3.05), (.2, .16, .22), c, (0, 0, math.degrees(a)))
        for s in (-1, 1):
            sph((s * .93, .06, 2.6), (.2, .5, .42), c)
    elif style == "wavy":          # Raegar: waves swept over to one side
        sph((0, .2, 2.96), (1.04, .92, .84), c)
        for x, y, z, r in ((-.74, -.5, 3.2, .34), (-.3, -.62, 3.36, .36), (.2, -.62, 3.4, .36), (.66, -.5, 3.24, .34), (-.5, -.1, 3.62, .34), (.08, -.1, 3.72, .36), (.6, -.05, 3.56, .33), (-.96, -.1, 2.92, .27), (.97, -.1, 2.9, .27)):
            sph((x, y, z), (r * 1.15, r * .8, r * .72), c, (0, 24, 0))
    elif style == "curly":         # Viraj: a cloud of tight curls
        sph((0, .18, 2.96), (1.0, .9, .84), c)
        q = random.Random(4)
        for k in range(74):
            z = 1 - k / 74 * 1.02
            a = k * 2.39996
            r = math.sqrt(max(0, 1 - z * z))
            x, y = r * math.cos(a), r * math.sin(a)
            if y < -.55 and z < .42:
                continue
            sph((x * 1.02, .14 + y * .93, 2.94 + z * .88), q.uniform(.17, .23), c if k % 3 else lt, seg=20)
    elif style == "spiky":         # Asher: spikes straight up
        sph((0, .2, 2.95), (1.03, .92, .84), c)
        sph((0, -.08, 3.16), (.94, .85, .5), c)
        for x, y, z, a, b, h in ((-.74, -.36, 3.24, -40, 14, .62), (-.38, -.44, 3.5, -20, 16, .76), (0, -.46, 3.6, 0, 16, .84), (.38, -.44, 3.5, 20, 16, .76), (.74, -.36, 3.24, 40, 14, .62),
                                 (-.56, .1, 3.56, -28, 0, .7), (0, .06, 3.78, 0, 0, .8), (.56, .1, 3.56, 28, 0, .7), (-.98, 0, 2.98, -66, 0, .5), (.98, 0, 2.98, 66, 0, .5)):
            cyl((x, y, z), .25, h, c, (b, a, 0), r2=.02, b=.03)
        for k in range(7):
            a = math.radians(-54 + k * 18)
            sph((.94 * math.sin(a), .04 - .82 * math.cos(a), 3.12), (.2, .14, .17), c)
    elif style == "long":          # a mom: parted at one side, down to her shoulders
        sph((0, .2, 2.95), (1.06, .95, .87), c)
        for s in (-1, 1):
            tube([(s * .8, -.08, 3.1), (s * 1.0, .04, 2.6), (s * .98, .02, 2.0), (s * .86, -.02, 1.36)], .29, c, taper=[.8, 1.1, 1.2, 1])
            sph((s * .9, .16, 2.4), (.26, .4, .8), c)
        for x, y, z, a in ((-.62, -.55, 3.13, 34), (-.2, -.68, 3.34, 16), (.3, -.66, 3.38, -20), (.7, -.5, 3.14, -42)):
            sph((x, y, z), (.4, .26, .24), c, (0, a, 0))
    elif style == "short":         # a dad: short, and combed to one side
        sph((0, .22, 2.98), (1.02, .9, .82), c)
        for x, y, z, a in ((-.68, -.46, 3.22, 34), (-.3, -.58, 3.4, 16), (.14, -.58, 3.48, 2), (.54, -.5, 3.4, -20), (.8, -.36, 3.2, -40)):
            sph((x, y, z), (.36, .3, .25), c, (0, a - 12, 0))
        for s in (-1, 1):
            sph((s * .95, -.14, 2.82), (.12, .3, .3), c)
    elif style == "bun":           # a grandma: soft waves, and a bun with a pin
        sph((0, .2, 2.95), (1.05, .93, .86), c)
        sph((0, .14, 3.68), (.38, .36, .29), c)
        tube([(-.52, .08, 3.6), (.52, .08, 3.76)], .045, "#d8322b")
        sph((.56, .08, 3.77), .09, "#ffc93c")
        for s in (-1, 1):
            sph((s * .46, -.56, 3.26), (.5, .3, .25), c, (0, s * 24, 0))
            sph((s * .95, -.06, 2.84), (.18, .4, .36), c)
            tor((s * .36, -.88, 2.68), .25, .03, "#8a5a34", (90, 0, 0))
        tube([(-.11, -.93, 2.7), (0, -.95, 2.73), (.11, -.93, 2.7)], .026, "#8a5a34")
    else:                          # Josh: a black fringe, and the bits that stick up
        sph((0, .2, 2.95), (1.05, .93, .86), c)
        for x, z, a in ((-.7, 3.12, 30), (-.36, 3.27, 14), (.04, 3.31, 0), (.42, 3.24, -16), (.72, 3.08, -32)):
            sph((x, -.6 + .2 * abs(x), z), (.3, .24, .2), c, (0, a, 0))
        for x, a in ((-.2, -16), (.1, 10), (.34, 24)):
            sph((x, .1, 3.76), (.12, .12, .28), c, (0, a, 0))


def kid(skin, hc, style, shirt, up):
    body(shirt, "#3f62ad", WHT, skin, up, neck=shade(shirt, -.22))
    star((0, -.66, 1.3), .2, "#ffd23e", .08)
    hm = up == HM
    with nod(1.8, -7 if hm else 0):
        sph((0, 0, 2.68), (.97, .88, .92), skin)
        hair(style, hc)
        for s in (-1, 1):
            sph((s * .97, .0, 2.56), (.14, .16, .2), skin)
            eye((s * .36 + (.05 if hm else 0), -.83, 2.68 + (.05 if hm else 0)), .15, white=False)
        if hm:
            brows(.38, -.86, 2.97, .15, shade(hc, .12))
            smile((-.1, -.89, 2.34), .15, .042, drop=.45)
        elif up:
            grin((0, -.86, 2.27), .27)
        else:
            smile((0, -.87, 2.36), .27, .045, drop=.6)
        cheeks(.6, -.72, 2.4, .13)
    if hm:
        hmm()


def hero(c, up):
    """A web hero of our own: a soft suit in one color, big white eyes, webs."""
    dk, lt = shade(c, -.42), shade(c, .16)
    body(c, shade(c, -.2), "#232842", dk, up)
    tor((0, 0, .84), .6, .07, "#232842")
    sph((0, -.64, .84), (.13, .06, .11), "#ffd23e")
    star((0, -.66, 1.3), .27, "#ffd23e", .09)  # his own badge
    hm = up == HM
    with nod(1.8, -7 if hm else 0):
        hx, hy, hz = 1.0, .93, .98
        sph((0, 0, 2.7), (hx, hy, hz), c)
        W_ = mat(dk, .6, 0)
        on = lambda a, b, k=1.004: (hx * k * math.sin(a) * math.cos(b), -hy * k * math.cos(a) * math.cos(b), 2.7 + hz * k * math.sin(b))
        b0 = math.radians(-6)          # the web's middle is between his eyes
        for n in range(12):            # the threads
            t = 2 * math.pi * n / 12
            tube([on(r * math.cos(t), b0 + r * math.sin(t) * .86) for r in (0, .22, .5, .8, 1.1, 1.4)], .016, W_)
        for r in (.3, .62, .96, 1.3):  # the rings, sagging between the threads
            pts = []
            for n in range(24):
                t = 2 * math.pi * n / 24
                q = r * (1 if n % 2 == 0 else .9)
                pts.append(on(q * math.cos(t), b0 + q * math.sin(t) * .86))
            tube(pts, .014, W_, closed=True)
        for s in (-1, 1):
            with at(s * .4, -.83, 2.78, rz=s * 20, ry=s * -16):
                sph((0, .03, 0), (.33, .1, (.215 if s < 0 else .3) if hm else .27 if up else .3), "#1c2036")
                sph((0, -.015, 0), (.265, .1, (.15 if s < 0 else .235) if hm else .205 if up else .235), mat(WHT, .25, .6, .25))
    if hm:
        hmm()


def pup(coat, ears, patch, cap, collar, up):
    """Sits up like a person, so he can wave and cheer."""
    ear, lite = patch or shade(coat, -.3), shade(coat, .62)
    hm = up == HM
    sph((0, .1, .98), (.78, .72, .94), coat)
    sph((0, -.42, .95), (.5, .28, .68), lite)
    tube([(.5, .6, .5), (1.1, .75, .7), (1.2, .7, 1.25 if up else 1.05)], .13, ear, taper=[1.2, 1, .5])
    for s in (-1, 1):
        sph((s * .52, -.3, .3), (.36, .5, .3), coat)
        sph((s * .56, -.72, .22), (.25, .2, .22), lite)
        if hm and s > 0:           # a paw at his chin
            tube([(.48, -.06, 1.48), (1.08, -.46, 1.1), (.62, -1.0, 1.6)], .18, coat)
            sph((.5, -1.08, 1.84), (.23, .2, .23), lite)
        elif up is True or (s > 0 and up is not None):   # up=None: a portrait, both paws down
            x, z = (1.3, 2.42) if up else (1.26, 2.12)
            tube([(s * .5, -.05, 1.5), (s * .98, -.16, 1.55 if up else 1.42), (s * x, -.24, z - .2)], .18, coat)
            sph((s * x, -.26, z), (.23, .2, .24), lite)
            sph((s * x, -.44, z - .02), (.1, .04, .09), "#ffb3c1", seg=16)
            for k in (-1, 0, 1):
                sph((s * x + k * .11, -.42, z + .15 - abs(k) * .03), .045, "#ffb3c1", seg=12)
        else:
            tube([(-.48, -.1, 1.45), (-.72, -.34, 1.1), (-.62, -.55, .8)], .18, coat)
            sph((-.6, -.6, .7), (.21, .2, .2), lite)
    tor((0, -.06, 1.72), .5, .1, collar, (-8, 0, 0))
    star((0, -.62, 1.56), .19, "#ffc928", .09)
    if patch:
        sph((-.5, -.28, 1.35), (.2, .3, .24), patch)
    with nod(1.75, -9 if hm else 0):
        sph((0, 0, 2.62), (1.0, .88, .9), coat)
        if patch:
            sph((.4, -.66, 2.78), (.36, .26, .42), patch)
        sph((0, -.8, 2.36), (.48, .36, .32), lite)
        sph((0, -1.12, 2.5), (.17, .12, .125), INK)
        sph((-.05, -1.22, 2.55), (.05, .025, .025), WHT, seg=12)
        for s in (-1, 1):
            eye((s * .39 + (.04 if hm else 0), -.8, 2.76 + (.05 if hm else 0)), .155, white=False)
            if ears == "pointy":
                with at(s * .64, .05, 3.2, ry=s * 22):
                    cyl((0, 0, .26), .34, .82, ear, r2=.05, b=.06)
                    cyl((0, -.17, .2), .2, .56, "#ffb3c1", r2=.03, b=.04)
            elif ears == "round":
                q = random.Random(3)       # a poodle: curly ears, and a curly top
                for k in range(20):
                    a, z = k * 2.4, 1 - k / 10
                    e = math.sqrt(max(0, 1 - z * z))
                    sph((s * (1.0 + (.1 if up is True else 0)) + .24 * e * math.cos(a), .02 + .24 * e * math.sin(a), 2.52 + z * .48), q.uniform(.17, .22), ear, seg=20)
            else:
                sph((s * .98, -.02, 2.62 + ((.3 if s > 0 else 0) if hm else .16 if up else 0)), (.26, .32, .64), ear, (0, s * ((-52 if s > 0 else -14) if hm else -34 if up else -14), 0))
        if up is True:
            grin((0, -1.0, 2.13), .22)
        else:
            tube([(0, -1.13, 2.4), (0, -1.14, 2.28)], .025, INK)
            smile((0, -1.06, 2.28), .22, .032, bow=.07)
            sph((0, -1.05, 2.12), (.12, .08, .13), "#ff7d95")
        cheeks(.64, -.66, 2.42, .12)
        if ears == "round":
            q = random.Random(5)
            for k in range(26):
                a, z = k * 2.4, 1 - k / 26 * 1.3
                e = math.sqrt(max(0, 1 - z * z))
                sph((.5 * e * math.cos(a), .02 + .42 * e * math.sin(a), 3.5 + z * .3), q.uniform(.18, .24), ear, seg=20)
            star((.44, -.46, 3.36), .17, "#ff7ac0", .1)
        if cap:                        # his work hat
            dk = shade(cap, -.24)
            lathe([(0, 3.28), (.66, 3.3), (.64, 3.5), (.44, 3.76), (0, 3.86)], lambda z: cap, p=(0, .05, -.02))
            cyl((0, -.42, 3.3), .5, .08, dk, (10, 0, 0), b=.03)
            star((0, -.58, 3.52), .15, "#ffe27a", .06, (76, 0, 0))
    if hm:
        hmm(1.72, 3.62, by=(1.38, 2.95))


def number(n, c, up, size=None):
    """Countable: n square blocks in his tidy columns, a face on the top one."""
    cols = -(-n // 3)
    base, more = divmod(n, cols)
    hs = [base + (1 if k < more else 0) for k in range(cols)]
    s = size or {1: 1.06, 2: .98, 3: .9}[cols]
    x0 = -(cols - 1) * s / 2
    lift = .34
    for k, h in enumerate(hs):
        for r in range(h):
            box((x0 + k * s, 0, lift + s * (r + .5)), (s * .95, s * .95, s * .95), c, .1)
    top = lift + s * (hs[0] - .5)
    fy = -s * .475
    for d in (-1, 1):
        eye((x0 + d * s * .22, fy - .02, top + s * .08), s * .13, white=True)
    hm = up == HM
    if hm:                         # one brow up, a small mouth, and a hand at his chin
        smile((x0 + s * .06, fy - .02, top - s * .22), s * .11, .034, drop=.45)
        brows_ = [(-1, 0), (1, .1)] if n else []
        for d, dz in brows_:
            tube([(x0 + d * s * .22 - s * .1, fy - .04, top + s * (.27 + dz)), (x0 + d * s * .22, fy - .06, top + s * (.31 + dz)), (x0 + d * s * .22 + s * .1, fy - .04, top + s * (.27 + dz))], .032, INK)
    elif up:
        grin((x0, fy + .0, top - s * .25), s * .17)
    else:
        smile((x0, fy - .02, top - s * .16), s * .2, .035, drop=.6)
    for d in (-1, 1):
        fx = d * min(.42, cols * s * .3)
        cyl((fx, 0, .24), .11, .34, shade(c, -.35), b=.03)
        sph((fx + d * .05, -.12, .11), (.23, .32, .12), shade(c, -.35))
        ax = d * cols * s / 2
        az = lift + s * (1.35 if hs[0 if d < 0 else -1] > 1 else .6)
        hand = WHT
        if hm and d < 0:
            tube([(ax, 0, az), (ax - .5, -.3, az - .12), (x0 - s * .5, fy - .25, top - s * .72)], .075, shade(c, -.35))
            sph((x0 - s * .3, fy - .22, top - s * .5), .17, hand)
        elif (up or d > 0) and not hm:
            tube([(ax, 0, az), (ax + d * .32, -.08, az + .14), (ax + d * .42, -.12, az + (.95 if up else .62))], .075, shade(c, -.35))
            sph((ax + d * .43, -.13, az + (1.08 if up else .75)), .17, hand)
        else:
            tube([(ax, 0, az), (ax + d * .3, -.06, az - .1), (ax + d * .3, -.12, az - .52)], .075, shade(c, -.35))
            sph((ax + d * .3, -.13, az - .64), .17, hand)
    if hm:
        hmm(x0 + s * .5 + .95, min(top + .82, 3.66), by=(x0 + s * .5 + .3, min(top + .3, 3.2)))


def starry(up):
    c = "#ffcb2f"
    hm = up == HM
    with at(0, 0, 2.1 if up is True else 1.98, ry=0 if up is True else 6 if hm else -7):
        A.poly((0, 0, 0), [((1.62 if i % 2 == 0 else .98) * math.sin(math.pi * i / 5), (1.62 if i % 2 == 0 else .98) * math.cos(math.pi * i / 5)) for i in range(10)], .62, c, (90, 0, 0), .24)
        for s in (-1, 1):
            eye((s * .3 + (.04 if hm else 0), -.36, .12 + (.05 if hm else 0)), .16, white=False)
        if hm:
            brows(.3, -.36, .42, .13, "#c98a12")
            smile((-.08, -.36, -.2), .14, .042, drop=.45)
        elif up:
            grin((0, -.32, -.3), .25)
        else:
            smile((0, -.35, -.18), .25, .045, drop=.6)
        cheeks(.58, -.31, -.14, .13, "#ff9a5c")
    for s in (-1, 1):
        tube([(s * .5, -.02, .16), (s * .52, 0, .5), (s * .5, 0, 1.0)], .1, shade(c, -.25))
        sph((s * .52, -.1, .16), (.27, .37, .17), "#ef4a43")
        z = 2.1 if up is True else 1.95    # hands: hello, or both up, or one at his chin
        if hm and s > 0:
            tube([(1.1, 0, z + .1), (1.5, -.5, 1.3), (.62, -.66, 1.3)], .09, shade(c, -.25))
            sph((.42, -.62, 1.42), .18, WHT)
        elif up is True or s > 0:
            tube([(s * 1.1, 0, z + .2), (s * 1.55, -.1, z + .3), (s * 1.72, -.14, z + 1.0)], .09, shade(c, -.25))
            sph((s * 1.73, -.15, z + 1.13), .18, WHT)
        else:
            tube([(s * 1.1, 0, z - .1), (s * 1.5, -.08, z - .2), (s * 1.5, -.12, z - .62)], .09, shade(c, -.25))
            sph((s * 1.5, -.13, z - .74), .18, WHT)
    if hm:
        hmm(1.76, 3.64, by=(1.3, 2.95))


FRIENDS = {                        # scripts/content.js FRIENDS (a test holds the two together)
    "raegar": ("#d9a066", "#3a2417", "wavy", "#4caf6d"),
    "river": ("#f3d0aa", "#1b1b22", "bowl", "#2bb3c0"),
    "viraj": ("#a9713f", "#17110d", "curly", "#ff9f43"),
    "asher": ("#f6d9b8", "#101016", "spiky", "#e85d9e"),
    "josh": ("#f1c9a5", "#1a1a20", "fringe", "#e23636"),
}
HEROES = {"red": "#e23636", "pink": "#ec4e9c", "blue": "#2b6cff"}
PUPS = {
    "gold": ("#d8a86b", "floppy", None, "#2b6cff", "#2b6cff"),
    "spots": ("#f4ece0", "floppy", "#4a4038", "#e23636", "#e23636"),
    "rose": ("#f6c9dd", "round", None, None, "#ff7ac0"),
}
NUMS = {"3": (3, "#e23636"), "5": (5, "#5fd06f"), "7": (7, "#b968f5")}


def _reg(name, fn, n=3):
    how = (False, True, HM) if n == 3 else (False, True, None, HM)   # thinking is always the last

    def f(i):
        stage(how[i] is None)
        with at(0, 0, .3 if i == 1 else 0):  # cheering, he jumps
            fn(how[i])
    f.__name__ = "t_bud-" + name
    A.toy(W, H, n, n)(f)


for _k, _v in FRIENDS.items():
    _reg(_k, lambda up, v=_v: kid(*v, up), 4)
for _k, _v in HEROES.items():
    _reg(_k, lambda up, v=_v: hero(v, up))
for _k, _v in PUPS.items():
    _reg(_k, lambda up, v=_v: pup(*v, up))
for _k, _v in NUMS.items():
    _reg("num" + _k, lambda up, v=_v: number(*v, up))
_reg("star", starry)

def panda(up):
    """Grandma's own friend: a panda in a red silk jacket. He cheers when SHE wins."""
    hm = up == HM
    wht, blk, red, gold = "#fbfaf7", "#2f2d39", "#d8272b", "#ffc93c"
    sph((0, .1, .7), (.7, .6, .6), wht)
    sph((0, .06, 1.02), (.87, .78, .92), red)            # his jacket
    tor((0, .06, .46), .7, .06, gold)                    # its gold hem
    tor((0, -.02, 1.78), .5, .085, gold, (-6, 0, 0))     # and collar
    for k in range(3):                                   # gold knots down the front
        z = .8 + k * .3
        y = -.74 + (.02, .0, .1)[k]
        sph((0, y - .02, z), (.07, .05, .07), gold, seg=16)
        for s in (-1, 1):
            tor((s * .13, y, z), .06, .024, gold, (90, 0, 0))
    for s in (-1, 1):
        sph((s * .54, -.36, .32), (.36, .52, .32), blk)
        sph((s * .58, -.84, .34), (.22, .09, .23), "#ffb7c5")
        for k in (-1, 0, 1):
            sph((s * .58 + k * .15, -.83, .6 - abs(k) * .05), (.062, .05, .062), "#ffb7c5", seg=12)
        if hm and s > 0:           # a paw at his chin
            tube([(.48, -.06, 1.5), (.98, -.36, 1.2)], .25, red)
            tor((1.0, -.42, 1.18), .22, .05, gold, (50, -40, 0))
            tube([(1.0, -.4, 1.16), (.98, -.8, 1.3), (.62, -1.02, 1.62)], .19, blk)
            sph((.5, -1.08, 1.8), (.23, .2, .23), blk)
        elif up is True or s > 0:
            x, z = (1.3, 2.42) if up else (1.28, 2.14)
            tube([(s * .5, -.04, 1.5), (s * .82, -.12, 1.5)], .25, red)
            tor((s * .92, -.14, 1.5), .22, .05, gold, (0, 90, 0))
            tube([(s * .86, -.13, 1.5), (s * 1.08, -.18, 1.6), (s * x, -.24, z - .18)], .19, blk)
            sph((s * x, -.26, z), (.24, .21, .25), blk)
            sph((s * x, -.45, z - .02), (.11, .04, .1), "#ffb7c5", seg=16)
        else:
            tube([(-.5, -.06, 1.48), (-.76, -.26, 1.18)], .24, red)
            tor((-.78, -.3, 1.14), .21, .05, gold, (50, 30, 0))
            tube([(-.76, -.3, 1.14), (-.7, -.62, .84)], .19, blk)
            sph((-.66, -.68, .76), (.23, .22, .22), blk)
    with nod(1.8, -8 if hm else 0):
        for s in (-1, 1):
            sph((s * .78, .1, 3.32), (.3, .2, .3), blk)
            sph((s * .4, -.66, 2.7), (.27, .2, .33), blk, (0, s * 26, 0))
            e = (.03, .05) if hm else (0, 0)
            sph((s * .36 + e[0], -.85, 2.74 + e[1]), (.105, .06, .115), INK, seg=20)
            sph((s * .36 - .035 + e[0], -.915, 2.785 + e[1]), (.036, .02, .036), WHT, seg=12)
        sph((0, 0, 2.62), (1.06, .88, .88), wht)
        sph((0, -.76, 2.36), (.42, .3, .28), "#ffffff")
        sph((0, -1.05, 2.5), (.14, .08, .095), INK)
        sph((-.04, -1.12, 2.53), (.04, .02, .02), WHT, seg=12)
        if up is True:
            grin((0, -.96, 2.17), .21)
        else:
            tube([(0, -1.06, 2.42), (0, -1.07, 2.33)], .022, INK)
            smile((0, -1.07, 2.33), .13 if hm else .2, .034, bow=.07)
        cheeks(.68, -.66, 2.34, .13)
    if hm:
        hmm(1.72, 3.62, by=(1.38, 2.95))


_reg("panda", panda)

# His family, a portrait each, for the places a game says who is playing or who
# is hungry (nobody's likeness: a mom, a dad and a grandma).
FAMILY = [("#f3d0aa", "#2a1c16", "long", "#9a4fd6"), ("#f1c9a5", "#5a3a22", "short", "#2f6fe0"), ("#f3cfae", "#d5d6de", "bun", "#d8322b")]


@A.toy(540, 540, 3, 3)
def t_family(i):
    stage(True)
    kid(*FAMILY[i], None)

# The same characters small, many to a sheet, for the games that show a crowd of
# them: the heroes to tell apart by color (scripts/toys.js HERO_HEX's order), all
# six rescue pups by their faces (content.js PUPS), and the ten number friends,
# whose blocks are ALL ONE SIZE, so ten is as much bigger than five as it should be.
CROWD = ["#e23636", "#ec4e9c", "#2b6cff", "#38b000"]
PACK = [("#d8a86b", "floppy", None, "#2b6cff", "#2b6cff"), ("#f4ece0", "floppy", "#4a4038", "#e23636", "#e23636"), ("#f6c9dd", "round", None, None, "#ff7ac0"),
        ("#c99a52", "pointy", None, "#ffd24d", "#ffd24d"), ("#9db98d", "pointy", None, None, "#7be08a"), ("#e9a35f", "round", "#a86a2e", None, "#ff9f43")]
BLOCKS = ["#ff5e5e", "#ff9f43", "#ffd24d", "#7be08a", "#3ec7c7", "#5ec8ff", "#8a7bff", "#c77dff", "#ff7ac0", "#a0d468"]


@A.toy(260, 260, 4, 4)
def t_heroes(i):
    stage()
    hero(CROWD[i], False)


@A.toy(240, 240, 6, 6)
def t_pack(i):
    A.stage((0, -14.5, 3.3), (0, 0, 2.8), 168, floor=False)
    pup(*PACK[i], None)


@A.toy(440, 320, 10, 5)
def t_numpals(i):
    A.stage((.18, -14.5, 3.0), (.18, 0, 1.62), 118)
    number(i + 1, BLOCKS[i], False, .84)


# Simon Says: Josh from his hair to his shoes, so "touch your knee" is his knee.
# 0 waits; then what each touch does to him: a nod, a wave, a tickle, a knee up, a kick.
@A.toy(480, 800, 6, 3)
def t_simon(i):
    skin, hc, style, shirt = FRIENDS["josh"]
    A.stage((0, -20, 3.7), (0, 0, 2.86), 112)
    for o in A.bpy.data.objects:
        if o.type == "LIGHT" and o.data.type == "SUN":
            o.rotation_euler = (math.radians(17), 0, math.radians(-30))
    pants, sock = "#3f62ad", WHT
    for s in (-1, 1):                               # bare knees, long socks, big shoes
        knee = i == 4 and s < 0
        kick = i == 5 and s > 0
        with at(s * .42, 0, 2.5, rx=62 if knee else 0, ry=-30 if kick else -5 * s):
            cyl((0, 0, -.22), .33, .62, pants, b=.09)
            cyl((0, 0, -.78), .2, .8, skin, b=.05)
            sph((0, -.05, -1.12), (.25, .25, .23), skin)
            with at(0, 0, -1.16, rx=-70 if knee else 0):
                cyl((0, 0, -.35), .185, .7, skin, b=.05)
                cyl((0, 0, -.8), .22, .6, sock, b=.05)
                tor((0, 0, -.55), .205, .035, "#e23636")
                sph((s * .02, -.17, -1.14), (.31, .48, .23), "#e23636")
                box((s * .02, -.17, -1.29), (.58, .94, .1), WHT, .05)
    with at(0, 0, 1.53 + (.06 if i == 3 else 0)):
        lathe([(0, .62), (.52, .62), (.7, .84), (.68, 1.24), (.48, 1.7), (.3, 1.86), (0, 1.88)], lambda z: pants if z < .84 else shirt)
        tor((0, -.01, 1.78), .3, .075, shade(shirt, -.22))
        star((0, -.7, 1.3), .24, "#ffd23e", .08)
        if i == 3:                                  # a tickle: both hands on his tummy
            for s in (-1, 1):
                tube([(s * .5, -.02, 1.54), (s * 1.02, -.3, 1.2), (s * .56, -.78, .98)], .17, shirt)
                sph((s * .4, -.84, .98), (.23, .17, .19), skin)
        else:
            up = i == 2
            for s in (-1, 1):                       # his hands out to the sides, open
                hx, hz = (1.42, 2.0 if up else 1.1) if s < 0 else (1.34, .92)
                tube([(s * .5, -.02, 1.54), (s * 1.02, -.1, 1.42 if not (up and s < 0) else 1.36), (s * (hx - .1), -.16, hz - .1 if not (up and s < 0) else hz - .2)], .17, shirt)
                sph((s * hx, -.2, hz), (.25, .2, .25), skin)
                for k, a in ((-.15, -18), (0, 0), (.15, 18)):
                    if s < 0:
                        sph((s * hx + k, -.22, hz + .28), (.07, .07, .14), skin, (0, a, 0))
                    else:
                        sph((s * hx + .22, -.22, hz + k), (.14, .07, .07), skin, (0, -a, 0))
        with at(0, 0, 1.75, ry=11 if i == 1 else 0, rx=0):
            with at(0, 0, -1.75):
                sph((0, 0, 2.68), (.97, .88, .92), skin)
                hair(style, hc)
                for s in (-1, 1):
                    sph((s * .97, 0, 2.56), (.14, .16, .2), skin)
                    if i in (1, 3):                 # eyes shut, happy
                        tube([(s * .36 - .15, -.86, 2.64), (s * .36, -.9, 2.76), (s * .36 + .15, -.86, 2.64)], .042, INK)
                    else:
                        eye((s * .36, -.83, 2.68), .15, white=False)
                if i in (0, 4):
                    smile((0, -.87, 2.36), .27, .045, drop=.6)
                else:
                    grin((0, -.86, 2.27), .27)
                cheeks(.6, -.72, 2.4, .13)


if __name__ == "__main__":
    if "--list" in sys.argv:
        print(" ".join(A.TOYS))
    else:
        A.main()
