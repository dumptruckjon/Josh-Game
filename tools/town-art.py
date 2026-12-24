#!/usr/bin/env python3.11
"""The pictures in New Worlds: the Dig Site's machines, the Little Kitchen's
food, Delivery Day's houses, Josh's garden and the Train Yard's track. The same
workshop as tools/toy-art.py (its light, its blocks and its command line):

    python3 tools/town-art.py digger --draft --out /tmp/look      # small and quick
    python3 tools/town-art.py digger houses --out assets/toys     # the real thing
"""
import importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("toy_art", os.path.join(HERE, "toy-art.py"))
A = importlib.util.module_from_spec(_s)
_s.loader.exec_module(A)
A.TOYS.clear()
A.PLACES.clear()
bpy = A.bpy
for _n in ("mat sph box cyl tor tube lathe poly star heart eye smile cheeks cloud tree pine flower grass rock shroom "
           "scatter ground hill wheel sky sun lamp cam at INK toy place stage mesh stone far sky_clouds").split():
    globals()[_n] = getattr(A, _n)

YEL, ORA, DARK, STEEL, RD = "#ffc21f", "#ff8a1f", "#3a3a48", "#c3c9d6", "#ef4a43"
GLASS = lambda: mat("#9fdcff", .08, 1)


def limb(p, q, w, d, c, b=.06):
    """A beam from p to q (x, z), w tall and d deep, at y = 0."""
    (x0, z0), (x1, z1) = p, q
    l = math.hypot(x1 - x0, z1 - z0)
    return box(((x0 + x1) / 2, 0, (z0 + z1) / 2), (round(l + w * .5, 3), d, w), c, b, (0, -math.degrees(math.atan2(z1 - z0, x1 - x0)), 0))


def pin(p, r, d=.7, c=DARK):
    cyl((p[0], 0, p[1]), r, d, c, (90, 0, 0))


def treads(l=3.0, gap=1.5, h=.86):
    """Two crawler tracks, with their wheels."""
    for s in (-1, 1):
        box((0, s * gap / 2, h / 2), (l, .52, h), DARK, h * .49)
        for k in range(5):
            cyl((-l * .36 + k * l * .18, s * (gap / 2 + .27), h * .47), h * .24, .1, STEEL, (90, 0, 0))
        for k in range(9):
            box((-l * .4 + k * l * .1, s * gap / 2, h + .01), (.12, .54, .07), "#55555f", .02)


def cab(p, s=1, c=YEL):
    """A driver's cab with a face in its windows: they are all friends here."""
    with at(*p, s=s):
        box((0, 0, .62), (1.24, 1.16, 1.24), c, .16)
        box((.6, 0, .74), (.1, .94, .7), GLASS(), .08)
        box((.02, -.57, .74), (.86, .08, .7), GLASS(), .08)
        box((0, 0, 1.3), (1.42, 1.32, .16), ORA, .07)
        cyl((-.3, -.2, 1.46), .13, .2, mat("#ff7a1a", .2, 1, 1.2))
        for x in (-.16, .24):
            sph((x, -.62, .76), (.17, .07, .22), "#ffffff")
            sph((x + .05, -.68, .75), (.09, .05, .13), INK)
            sph((x + .09, -.72, .81), .035, mat("#ffffff", emit=1.4))


# ============================ DIG SITE ============================
# The digger: waiting, reaching out, down in the dirt, up with a rock, and over the truck.
@toy(680, 540, 5, 3)
def t_digger(i):
    stage((-.2, -15.5, 4.2), (.72, 0, 2.12), 96)
    # the heap it digs from
    q = random.Random(3)
    for k in range(9):
        r = q.uniform(.4, .72)
        sph((2.45 + q.uniform(-.75, .75), q.uniform(-.2, .7), .12), (r * 1.2, r, r * .85), "#b98a54", seg=24)
    for k in range(5):
        stone((2.0 + k * .3, -.5 + (k % 2) * .3, .22), .27, ["#a3a8b6", "#b9b3aa", "#8b94a8"][k % 3], 30 + k, rot=k * 50)
    treads()
    cyl((-.1, 0, .98), .72, .26, DARK)
    box((-.35, 0, 1.55), (2.3, 1.6, .9), YEL, .2)
    box((-1.42, 0, 1.6), (.5, 1.66, 1.0), ORA, .16)
    box((-.35, -.82, 1.36), (1.9, .06, .16), DARK, .03)
    tube([(.02, -.84, 1.72), (.12, -.86, 1.56), (.5, -.86, 1.56), (.62, -.84, 1.72)], .05, INK)
    cab((-.35, -.18, 1.96), 1.05)
    # shoulder, elbow, wrist: where the arm is in each picture
    P = (.72, 1.75)
    E_, W_, cur = [((1.75, 3.75), (2.85, 2.75), 20), ((2.2, 3.5), (3.25, 2.05), 55), ((2.05, 3.2), (2.75, 1.32), 100), ((1.95, 3.65), (2.75, 2.35), 92), ((2.05, 3.85), (3.15, 3.3), 30)][i]
    limb(P, E_, .44, .4, YEL, .08)
    limb(E_, W_, .34, .34, ORA, .07)
    limb((P[0] + .1, P[1] - .3), ((P[0] + E_[0]) / 2 + .12, (P[1] + E_[1]) / 2 - .12), .14, .2, STEEL, .05)
    limb(((P[0] + E_[0]) / 2 + .02, (P[1] + E_[1]) / 2 + .3), (E_[0] + .1, E_[1] + .24), .13, .18, STEEL, .05)
    for p, r in ((P, .25), (E_, .22), (W_, .18)):
        pin(p, r, .62)
    with at(W_[0], 0, W_[1], ry=cur):       # the bucket: a scoop with teeth
        prof = [(-.12, -.05), (.5, -.12), (.82, -.5), (.74, -.95), (.3, -1.12), (.42, -.86), (.55, -.6), (.36, -.34), (-.1, -.3)]
        poly((0, .5, 0), [(x, z) for x, z in prof][::-1], 1.0, "#7c8294", b=.04)
        for s in (-1, 1):
            poly((0, s * .5 + (.06 if s > 0 else 0), 0), [(-.12, -.05), (.5, -.12), (.82, -.5), (.74, -.95), (.3, -1.12)][::-1], .07, "#8d94a6", b=.02)
        for k in range(4):
            cyl((.22, -.36 + k * .24, -1.16), .075, .26, "#e6e9f0", (0, 80, 0), r2=.02, b=.01, v=12)
    if i == 3:                              # heaped up where he can see it
        stone((W_[0] - .5, -.12, W_[1] + .16), .5, "#a3a8b6", 3, rot=40)
    if i == 4:
        stone((3.5, -.1, 1.75), .48, "#a3a8b6", 3, rot=70)


# The hole: empty, one load, two loads, full, and what grows there.
@toy(680, 480, 5, 3)
def t_hole(i):
    stage((0, -13, 9.2), (0, 0, .62), 88)
    q = random.Random(9)
    lathe([(3.0, 0), (2.86, .16), (2.6, .46), (2.32, .68), (2.12, .7), (1.98, .54), (1.86, .2), (1.8, .06), (.9, .03), (0, .03)],
          lambda z: "#b98a54" if z > .5 else "#8b5f36" if z < .3 else "#a5784a")
    for k in range(26):
        t = q.uniform(0, 6.28)
        sph((2.62 * math.cos(t), 2.62 * math.sin(t), .5), (q.uniform(.1, .2),) * 3, q.choice(["#c99a63", "#a5784a", "#d9b283"]), seg=14)
    lev = (0, .22, .44, .66, .7)[i]
    if 0 < i < 4:
        cyl((0, 0, lev / 2 + .02), 1.9 + .1 * i, lev, "#9b7044", b=.02)
        for k in range(7 * i):
            t, r = q.uniform(0, 6.28), q.uniform(0, 1.62)
            stone((r * math.cos(t), r * math.sin(t), lev + .16), q.uniform(.34, .52), q.choice(["#a3a8b6", "#b9b3aa", "#8b94a8", "#c1bdb6"]), 50 + k, rot=k * 40)
    if i == 4:
        lathe([(2.96, .0), (2.8, .34), (2.45, .66), (1.9, .84), (1.0, .95), (0, .98)], lambda z: "#6cc65a" if z > .4 else "#57ad4a")
        A.J.R = random.Random(4)
        for x, y, c, s in ((-1.5, .7, "#ff6fa3", 1.5), (-.6, 1.1, "#ffd23f", 1.7), (.5, 1.0, "#8f7bff", 1.6), (1.5, .6, "#ff8a3d", 1.5), (-1.75, -.4, "#ffd23f", 1.3), (1.75, -.5, "#ff6fa3", 1.4), (-.95, -.95, "#8f7bff", 1.3), (.9, -1.1, "#ffd23f", 1.4)):
            flower((x, y, .72), c, s, "#fff3b0" if c != "#ffd23f" else "#ff9d3d")
        for k in range(10):
            t = k * .63
            grass((2.1 * math.cos(t), 2.1 * math.sin(t), .6), 1.2)
        # a bunny has moved in
        with at(0, -.2, .9, s=.72):
            sph((0, .1, .5), (.62, .6, .62), "#ffffff")
            sph((0, -.12, 1.25), (.56, .5, .5), "#ffffff")
            for s in (-1, 1):
                sph((s * .24, -.02, 2.0), (.15, .12, .5), "#ffffff", (0, s * 10, 0))
                sph((s * .25, -.13, 2.0), (.08, .06, .36), "#ffb9cb", (0, s * 10, 0))
                eye((s * .22, -.55, 1.32), .11, white=False)
                sph((s * .3, -.42, .12), (.2, .34, .14), "#ffffff")
            sph((0, -.62, 1.2), (.07, .05, .05), "#ff8fab")
            cheeks(.36, -.5, 1.14, .09)


# The bulldozer, then the road roller. Both look at the road below them.
@toy(620, 520, 2, 2)
def t_roadwork(i):
    stage((-2.4, -15.5, 5.0), (-.1, 0, 1.72), 104)
    with at(0, 0, 0, rz=14):
        if i == 0:
            with at(.3, 0, 0):
                treads(3.1)
                box((.1, 0, 1.35), (2.7, 1.15, .95), YEL, .2)
                box((-1.05, 0, 1.42), (.5, 1.2, .8), ORA, .14)
                for k in range(4):
                    box((-1.22 + 0, -.3 + k * .2, 1.42), (.2, .08, .5), DARK, .02)
                cab((.55, 0, 1.72), 1.08)
                cyl((-.7, .3, 2.25), .1, 1.0, STEEL)
                tube([(-.75, -.6, 1.34), (-.65, -.62, 1.18), (-.2, -.62, 1.18), (-.1, -.6, 1.34)], .05, INK)
                for s in (-1, 1):
                    box((-1.25, s * .98, .75), (1.6, .14, .22), ORA, .05, (0, 8, 0))
            # the blade, curved to push
            pts = [(-2.32, .1), (-2.12, .55), (-2.1, 1.1), (-2.28, 1.62), (-2.08, 1.62), (-1.9, 1.1), (-1.92, .5), (-2.1, .06)]
            poly((0, 1.35, 0), pts, 2.7, "#8d94a6", b=.03)
            box((-2.16, 0, .16), (.24, 2.74, .2), ORA, .04)
        else:
            cyl((-1.55, 0, .98), .98, 1.9, "#aab1c1", (90, 0, 0), b=.08, v=64)
            for s in (-1, 1):
                cyl((-1.55, s * .97, .98), .5, .06, YEL, (90, 0, 0))
                box((-1.0, s * 1.08, 1.12), (1.5, .14, .24), ORA, .05)
            box((-1.72, 0, 2.06), (.24, 2.3, .24), ORA, .06)
            box((-1.35, s * 0, 2.06), (.9, .24, .24), ORA, .06)
            box((.5, 0, 1.55), (2.6, 1.4, 1.0), YEL, .22)
            box((1.55, 0, 1.6), (.5, 1.45, .8), ORA, .16)
            cab((.35, 0, 1.98), 1.08)
            for s in (-1, 1):
                wheel((1.15, s * .78, .82), .82, .5, hub=YEL)
            tube([(-.55, -.72, 1.72), (-.45, -.74, 1.52), (-.02, -.74, 1.52), (.08, -.72, 1.72)], .05, INK)


# A piece of road: a rock on it, cleared, and rolled flat with its line.
@toy(440, 330, 3, 3)
def t_roadbit(i):
    stage((0, -13, 7.4), (0, 0, .5), 128)
    q = random.Random(6)
    if i < 2:
        box((0, 0, .17), (4.7, 3.0, .34), "#a9804f", .14)
        for k in range(46):
            r = q.uniform(.07, .2)
            sph((q.uniform(-2.1, 2.1), q.uniform(-1.3, 1.3), .34), (r * 1.4, r, r * .45), q.choice(["#94703f", "#c09762", "#86633a"]), seg=16)
    else:
        box((0, 0, .17), (4.7, 3.0, .34), "#4d5266", .1)
        for x in (-1.5, 0, 1.5):
            box((x, 0, .345), (.9, .2, .03), mat("#ffd84a", .5, .1), .02)
        for s in (-1, 1):
            box((0, s * 1.32, .345), (4.5, .09, .03), "#ffffff", .02)
    if i == 0:
        stone((0, .05, .98), 1.0, "#a3a8b6", 3, rot=25)
        stone((1.05, -.55, .52), .34, "#8b94a8", 5, rot=60)


SHAPES = [("#ef4a43", "#a81f22"), ("#3b86ef", "#1b4fa8"), ("#ffc928", "#b67700"), ("#3bb765", "#176b38"), ("#9660e6", "#5a2ba6")]


# Five building blocks, each with its own raised shape: circle, square, triangle, star, diamond.
@toy(300, 220, 5, 5)
def t_blocks(i):
    stage((0, -12, 1.9), (0, 0, .98), 128, floor=False)
    c, d = SHAPES[i]
    box((0, 0, .98), (2.9, 1.7, 1.9), c, .16)
    for x in (-.8, 0, .8):
        cyl((x, 0, 1.98), .26, .2, c)
    y = -.88
    w = "#ffffff"
    if i == 0:
        cyl((0, y, .98), .56, .16, w, (90, 0, 0))
    elif i == 1:
        box((0, y, .98), (1.0, .16, 1.0), w, .05)
    elif i == 2:
        poly((0, y + .08, .9), [(-.68, -.46), (.68, -.46), (0, .7)], .16, w, b=.03)
    elif i == 3:
        star((0, y + .08, .95), .74, w, .16)
    else:
        poly((0, y + .08, .98), [(0, -.72), (.6, 0), (0, .72), (-.6, 0)], .16, w, b=.03)


@toy(560, 760, 1, 1)
def t_crane(i):
    stage((0, -21, 5.0), (.35, 0, 4.75), 68, floor=False)
    with at(-1.75, 0, 0):
        box((0, 0, .2), (1.9, 1.7, .4), "#c9ced9", .1)
        for z in range(8):
            for s in (-1, 1):
                for t in (-1, 1):
                    box((s * .36, t * .36, .8 + z * .8), (.13, .13, .82), YEL, .02)
            for t in (-1, 1):
                box((0, t * .36, .8 + z * .8), (.1, .08, 1.06), YEL, .02, (0, 42 if z % 2 else -42, 0))
            box((0, 0, .42 + z * .8), (.84, .84, .1), ORA, .02)
        cab((0, 0, 6.8), .95, YEL)
        box((2.0, 0, 8.3), (5.3, .3, .34), YEL, .06)
        box((-1.05, 0, 8.3), (1.1, .34, .34), YEL, .06)
        box((-1.2, 0, 7.95), (.66, .8, .8), "#8d94a6", .1)
        cyl((0, 0, 8.7), .12, .9, ORA)
        for x in (4.3, -1.35):
            tube([(0, 0, 9.05), (x / 2, 0, 8.72), (x, 0, 8.45)], .035, DARK)
        box((3.7, 0, 8.06), (.5, .4, .24), DARK, .05)
        cyl((3.7, 0, 7.2), .035, 1.6, DARK)
        tor((3.7, 0, 6.2), .2, .07, ORA, (90, 0, 0))


# The mixer, its drum a quarter further round in each picture.
@toy(640, 540, 4, 4)
def t_mixer(i):
    stage((-1.0, -15.5, 4.2), (.05, 0, 2.0), 88)
    O, W = "#ff7a59", "#f3f5fa"
    box((0, 0, 1.05), (5.6, 1.3, .3), DARK, .08)
    for x in (-1.9, -.7, 1.95):
        for s in (-1, 1):
            wheel((x, s * .86, .7), .7, .5, hub=O)
    box((2.0, 0, 1.75), (1.5, 1.8, 1.25), O, .22)
    cab((1.95, -.02, 2.3), 1.12, O)
    tube([(1.72, -.92, 1.92), (1.82, -.94, 1.72), (2.22, -.94, 1.72), (2.32, -.92, 1.92)], .055, INK)
    cyl((2.78, -.6, 1.55), .2, .12, mat("#fff6c9", .2, 1, .8), (0, 90, 0))
    with at(-.95, 0, 2.55, ry=-17):
        with at(0, 0, 0, ry=-90):
            with at(0, 0, 0, rz=i * 90):
                def col(z):
                    return W
                lathe([(.0, -1.72), (.55, -1.7), (1.0, -1.25), (1.34, -.45), (1.36, .1), (1.12, .75), (.74, 1.35), (.62, 1.55), (.66, 1.72), (.5, 1.74), (.42, 1.5), (0, 1.35)], col)
                R_ = lambda z: 1.38 if -.45 < z < .1 else max(.6, 1.36 - .52 * max(0, z - .1) ** 1.05 - .42 * max(0, -.45 - z) ** 1.2)
                for a in range(3):
                    tube([(R_(z) * math.cos(a * 2.094 + z * 1.5), R_(z) * math.sin(a * 2.094 + z * 1.5), z) for z in [-1.2 + .2 * k for k in range(13)]], .11, O)
    for s in (-1, 1):
        box((-2.2, s * .5, 1.7), (.22, .16, 1.2), DARK, .05, (0, -14, 0))
    box((-2.85, 0, 1.75), (.9, .7, .1), STEEL, .04, (0, -38, 0))


# A heap of sand with a spade in it, and a bucket of water.
@toy(360, 360, 2, 2)
def t_mixstuff(i):
    stage((0, -13, 5.4), (0, 0, 1.15), 98)
    if i == 0:
        q = random.Random(2)
        lathe([(1.75, 0), (1.6, .16), (1.2, .62), (.72, 1.2), (.34, 1.6), (0, 1.74)], lambda z: "#f1c67c")
        for k in range(60):
            t, z = q.uniform(0, 6.28), q.uniform(.1, 1.45)
            r = 1.72 - z * .86
            sph((r * math.cos(t), r * math.sin(t), z), q.uniform(.03, .06), q.choice(["#d9a659", "#ffe2a8"]), seg=10)
        with at(.42, -.42, 1.25, ry=24, rx=-6):
            cyl((0, 0, 1.0), .085, 1.9, "#b97a45")
            box((0, 0, 1.98), (.56, .16, .16), "#ef4a43", .07)
            box((0, 0, .0), (.62, .1, .6), "#8d94a6", .05)
    else:
        lathe([(1.0, 0), (1.06, .3), (1.24, 1.3), (1.34, 1.72), (1.42, 1.76), (1.36, 1.64), (1.26, 1.5)], lambda z: "#3b93f0" if z < 1.6 else "#7cc0ff")
        cyl((0, 0, 1.52), 1.27, .08, mat("#8fe0ff", .05, 1), b=.02)
        for x, y, r in ((-.4, -.3, .2), (.45, .1, .16), (.05, .5, .13)):
            tor((x, y, 1.565), r, .02, "#ffffff")
        with at(0, 0, 1.66, rx=52):
            tube([(1.34 * math.cos(t), 1.34 * math.sin(t), 0) for t in [math.pi * k / 12 for k in range(13)]], .055, STEEL)
        for k in range(3):
            sph((1.55 + .1 * k, -.7 + .3 * k, .09), (.16, .13, .07), mat("#8fe0ff", .05, 1), seg=20)


# The new path: its wooden frame filled a quarter at a time, then little feet cross it.
@toy(820, 330, 6, 3)
def t_path(i):
    stage((0, -14, 7.6), (0, 0, .2), 160)
    w = "#c98a50"
    for s in (-1, 1):
        box((0, s * 1.35, .26), (7.0, .22, .52), w, .05)
        box((s * 3.5, 0, .26), (.22, 2.9, .52), w, .05)
    box((0, 0, .06), (6.9, 2.6, .12), "#a9804f", .02)
    q = random.Random(8)
    for k in range(40):
        sph((q.uniform(-3.2, 3.2), q.uniform(-1.1, 1.1), .12), q.uniform(.05, .1), q.choice(["#94703f", "#c09762"]), seg=10)
    n = min(i, 4)
    for k in range(n):
        box((-2.55 + k * 1.7, 0, .27), (1.68, 2.52, .4), "#c6cbd6", .05)
    if i == 5:
        for k in range(5):                      # a pup's, not a person's: whoever it was did not wait
            x, y = -2.7 + k * 1.35, .42 * (-1) ** k
            cyl((x, y, .478), .2, .03, "#8b92a2", b=.01)
            for t in (-1, 0, 1):
                cyl((x + .27, y + t * .17, .478), .08, .03, "#8b92a2", b=.01, v=24)



# ============================ LITTLE KITCHEN ============================
def berry(p, r=1, face=False):
    with at(*p, s=r):
        lathe([(0, -1.0), (.3, -.86), (.62, -.42), (.8, .12), (.74, .5), (.44, .7), (0, .74)], lambda z: "#f0403f")
        q = random.Random(1)
        for k in range(30):
            t, z = k * 2.4, -.75 + (k / 30) * 1.25
            w = .34 + .5 * math.sin(max(0, (z + 1) / 1.8) * math.pi * .62)
            sph((w * math.cos(t), w * math.sin(t), z), (.035, .035, .05), "#ffe08a", seg=10)
        for k in range(6):
            t = k * 1.047
            sph((.3 * math.cos(t), .3 * math.sin(t), .74), (.3, .13, .06), "#4fb65a", (0, 14, math.degrees(t)))
        cyl((0, 0, .92), .06, .36, "#3f9b4a")


def mushroom(p, s=1):
    with at(*p, s=s):
        lathe([(.0, 0), (.4, .02), (.42, .3), (.36, .62), (.4, .9), (0, .95)], lambda z: "#fff4e2")
        lathe([(.42, .82), (.95, .78), (1.08, .95), (.98, 1.36), (.6, 1.7), (0, 1.82)], lambda z: "#c98a5a" if z > .86 else "#f0dcc4")


def pleated(p, s=1, plain=False):
    """A dumpling, sitting up, with its folds."""
    with at(*p, s=s):
        c = "#fff3dc"
        sph((0, 0, .42), (1.12, .62, .52), c)
        for k in range(9):
            t = (k - 4) / 4
            sph((t * .92, -.02 + .05 * abs(t), .82 - .26 * t * t), (.17, .25, .2), c, (0, t * 28, 0))
        if not plain:
            for x in (-.26, .26):
                sph((x, -.6, .44), (.07, .05, .1), INK)
            tube([(-.1, -.625, .33), (0, -.64, .26), (.1, -.625, .33)], .022, INK)
            for x in (-.46, .46):
                sph((x, -.54, .34), (.1, .04, .06), "#ffb3b3")


# Everything on the counter, and the four small things a dish is built from.
FOODS = ["straw", "banana", "grape", "egg", "milk", "flour", "spoon", "pan", "dough", "fill", "pot", "sauce", "cheese", "mush", "olive", "scoop", "choc", "cherry", "oven",
         "yolk", "pancake", "skin", "dumpling", "shrooms", "ring", "ball", "splash", "heap"]


@toy(260, 260, 28, 7)
def t_foods(i):
    k = FOODS[i]
    flat = k in ("yolk", "pancake", "skin", "shrooms", "ring", "splash", "heap")
    if flat:
        stage((0, -11.5, 8.5), (0, 0, .2), 158, floor=False)
    else:
        stage((.12, -14, 3.4), (.12, 0, 1.18 if k == "pot" else 1.1), {"pan": 112, "pot": 122, "spoon": 122, "mush": 132, "banana": 132}.get(k, 146), floor=k not in ("ball", "dumpling"))
    if k == "straw":
        with at(.0, 0, 1.12, ry=12):
            berry((0, 0, 0), 1.12)
    elif k == "banana":
        for t, y in ((-1, .28), (1, -.2)):
            pts = [(-1.3, y, 1.62 + t * .12), (-1.0, y, .85 + t * .1), (-.2, y - .05, .38 + t * .14), (.7, y, .62 + t * .12), (1.28, y, 1.35 + t * .14)]
            tube(pts, .36, "#ffd638", taper=[.42, .92, 1, .92, .4])
            sph((-1.32, y, 1.78 + t * .12), (.12, .12, .2), "#8a6a2a")
    elif k == "grape":
        q = random.Random(2)
        for z, n in ((.36, 1), (.76, 3), (1.16, 5), (1.58, 6)):
            for j in range(n):
                t = j * 6.283 / n + z
                r = 0 if n == 1 else .24 * n ** .75
                sph((r * math.cos(t), r * math.sin(t) * .8, z), .36, ["#8d4fd6", "#9f63e6", "#7c40c4"][j % 3])
        tube([(0, 0, 1.8), (.08, 0, 2.1), (.26, 0, 2.3)], .07, "#7a5a34")
        sph((-.5, -.1, 2.0), (.56, .16, .3), "#57b84e", (0, 18, -12))
    elif k == "egg":
        lathe([(0, 0), (.5, .06), (.86, .42), (.94, .86), (.78, 1.4), (.44, 1.86), (0, 2.04)], lambda z: "#fff1df")
    elif k == "milk":
        lathe([(0, 0), (.62, .0), (.68, .1), (.7, 1.1), (.62, 1.45), (.36, 1.78), (.34, 2.06), (0, 2.08)], lambda z: "#ffffff")
        cyl((0, 0, 2.14), .4, .2, "#3b93f0")
        cyl((0, 0, .82), .705, .72, "#7cc0ff", b=.01)
        with at(0, -.7, .82):
            sph((0, 0, 0), (.3, .06, .24), "#ffffff")
            sph((0, -.05, -.05), (.15, .05, .09), "#ffb3c1")
            for x in (-.12, .12):
                sph((x, -.05, .07), .035, INK)
    elif k == "flour":
        box((0, 0, .85), (1.5, .9, 1.7), "#fff3dc", .22)
        box((0, 0, 1.78), (1.3, .5, .34), "#ffe2b0", .12)
        cyl((0, -.46, .85), .46, .06, "#ffb84d", (90, 0, 0))
        for t in (-1, 0, 1):
            sph((t * .15, -.52, .84 + (.1 if t == 0 else 0)), (.07, .04, .26), "#ffffff", (0, t * 24, 0))
        lathe([(.62, 0), (.5, .14), (.2, .26), (0, .3)], lambda z: "#ffffff", p=(.72, -.7, 0))
    elif k == "spoon":
        with at(0, 0, 0, ry=26):
            cyl((0, 0, .95), .1, 1.9, "#d39a5c", r2=.13)
            sph((0, 0, 2.2), (.46, .2, .6), "#d39a5c")
            sph((0, -.14, 2.24), (.33, .1, .44), "#b67d42")
    elif k == "pan":
        with at(-.2, 0, .5, rx=26):
            lathe([(0, 0), (1.05, .0), (1.24, .3), (1.32, .34), (1.22, .3), (1.04, .1), (0, .08)], lambda z: "#4a4e5e")
            cyl((0, 0, .2), .82, .18, "#e8a94f", b=.08)
            cyl((0, 0, .3), .68, .04, "#f8cf86", b=.02)
            tube([(1.2, 0, .3), (1.8, 0, .42), (2.3, 0, .5)], .13, "#ef4a43")
    elif k == "dough":
        for j, (x, z) in enumerate(((.16, .16), (-.1, .4), (.06, .64), (-.04, .88))):
            cyl((x, 0, z), 1.12, .2, "#fff6e4" if j % 2 else "#ffefd2", b=.09)
    elif k == "fill":
        lathe([(0, 0), (.6, .0), (.7, .1), (1.2, .8), (1.26, .86), (1.14, .8), (.6, .2), (0, .2)], lambda z: "#ef6a5a")
        q = random.Random(4)
        for j in range(34):
            t, r = q.uniform(0, 6.28), q.uniform(0, .95)
            sph((r * math.cos(t), r * math.sin(t), .8 + .34 * (1 - r)), q.uniform(.14, .24), q.choice(["#7cc95e", "#a7dc7f", "#f2a58c", "#5fae48", "#ffe3a1"]), seg=16)
    elif k == "pot":
        lathe([(0, 0), (.95, .0), (1.12, .12), (1.18, 1.02), (1.26, 1.06), (1.1, 1.04), (1.06, .9), (0, .88)], lambda z: "#ef4a43")
        for s in (-1, 1):
            tor((s * 1.26, 0, .82), .22, .075, DARK, (90, 0, 0))
        cyl((0, 0, .9), 1.06, .06, mat("#bfe6ff", .05, 1), b=.01)
        for x, r in ((-.45, .2), (.1, .26), (.55, .17), (-.1, .15)):
            sph((x, -.25 + r, .98), r, mat("#ffffff", .1, 1))
        for x, z in ((-.4, 1.6), (.15, 1.85), (.55, 1.55)):
            tube([(x, 0, z - .3), (x + .14, 0, z), (x - .1, 0, z + .28), (x + .05, 0, z + .55)], .07, mat("#ffffff", .9, 0, .4))
    elif k == "sauce":
        for x, r in ((-.42, .72), (.62, .6)):
            sph((x, .1 if x < 0 else -.3, r * .88), (r, r, r * .88), "#ef3f37")
            for j in range(5):
                t = j * 1.257
                sph((x + .2 * math.cos(t), (.1 if x < 0 else -.3) + .2 * math.sin(t), r * 1.72), (.22, .08, .05), "#4fb65a", (0, 12, math.degrees(t)))
    elif k == "cheese":
        poly((0, .5, 0), [(-1.2, .06), (1.15, .06), (1.15, 1.5), (-1.2, .42)], 1.1, "#ffcb3d", b=.05)
        for x, z, r in ((.55, .62, .22), (-.25, .42, .16), (.85, 1.12, .13), (.1, .84, .1)):
            sph((x, -.6, z), (r, .1, r), "#e6a41c")
    elif k == "mush":
        mushroom((-.42, .1, 0), 1.02)
        mushroom((.8, -.35, 0), .68)
    elif k == "olive":
        for x, y, z in ((-.55, 0, .5), (.55, -.1, .5), (0, -.25, 1.22)):
            sph((x, y, z), (.52, .5, .48), "#5c7a2e" if x else "#6f9138")
            sph((x + .1, y - .44, z + .08), (.13, .08, .13), "#e5533c")
    elif k == "scoop":
        cyl((0, 0, .72), .06, 1.5, "#e8b066", r2=.66, b=.02)
        for a in range(6):
            for d in (-1, 1):
                pass
        sph((0, 0, 1.62), .78, "#ff9cc0")
        for j in range(9):
            t = j * .698
            sph((.66 * math.cos(t), .66 * math.sin(t), 1.36), .2, "#ff9cc0", seg=18)
        q = random.Random(3)
        for j in range(16):
            t, f = q.uniform(2.6, 6.8), q.uniform(.1, 1.2)
            sph((.77 * math.cos(t) * math.cos(f), .77 * math.sin(t) * math.cos(f), 1.62 + .77 * math.sin(f)), (.07, .035, .035), q.choice(["#ffffff", "#7cc0ff", "#ffe08a"]), (0, q.uniform(0, 90), q.uniform(0, 180)), seg=10)
    elif k == "choc":
        with at(0, 0, 1.0, rx=-14):
            box((0, 0, 0), (1.5, .3, 1.9), "#6b3d22", .06)
            for x in (-.36, .36):
                for z in (-.6, 0, .6):
                    box((x, -.18, z), (.62, .16, .5), "#7d4a2a", .07)
            box((0, .0, -.62), (1.56, .36, .86), "#ef4a43", .05)
            box((0, .0, -.18), (1.57, .37, .1), "#ffd54a", .02)
    elif k == "cherry":
        for x, y in ((-.5, 0), (.52, -.2)):
            sph((x, y, .52), (.52, .5, .5), "#d92a3a")
            tube([(x, y, .95), (x * .8, y * .5, 1.5), (.12, 0, 2.1)], .05, "#6f8f3a")
        sph((.45, 0, 2.02), (.42, .14, .2), "#57b84e", (0, 24, 0))
    elif k == "oven":
        box((0, 0, 1.05), (2.1, 1.3, 2.1), "#7cc0ff", .14)
        box((0, -.67, .82), (1.64, .1, 1.1), "#3f5f8a", .08)
        box((0, -.74, .84), (1.36, .06, .84), mat("#ffa63d", .3, .6, 1.6), .06)
        box((0, -.8, 1.46), (1.3, .1, .1), "#ffffff", .04)
        for x in (-.7, -.23, .23, .7):
            cyl((x, -.68, 1.8), .13, .12, "#ffffff", (90, 0, 0))
        for x in (-.5, .5):
            cyl((x, 0, 2.12), .36, .06, DARK)
    elif k == "yolk":
        q = random.Random(5)
        for j in range(8):
            t = j * .785
            sph((.52 * math.cos(t), .52 * math.sin(t), .05), (q.uniform(.42, .6), q.uniform(.4, .55), .08), "#ffffff")
        sph((0, 0, .16), (.46, .46, .28), "#ffb21f")
    elif k == "pancake":
        cyl((0, 0, .14), 1.12, .28, "#d98d3a", b=.13)
        cyl((0, 0, .27), .94, .06, "#f2b862", b=.03)
        cyl((.1, .05, .3), .6, .04, "#e2a04c", b=.02)
    elif k == "skin":
        cyl((0, 0, .1), 1.1, .16, "#fff4de", b=.07)
        sph((0, 0, .17), (.42, .42, .16), "#a7dc7f")
        for j in range(7):
            sph((.2 * math.cos(j), .2 * math.sin(j), .3), .09, ["#5fae48", "#f2a58c"][j % 2], seg=14)
    elif k == "dumpling":
        pleated((0, 0, .35), 1.15)
    elif k == "shrooms":
        cyl((0, .34, .1), .78, .2, "#c8925c", b=.08)
        cyl((0, .34, .19), .6, .06, "#ffefd4", b=.02)
        box((0, -.5, .08), (.5, .95, .2), "#f6dfbd", .1)
    elif k == "ring":
        tor((0, 0, .16), .56, .27, "#5c7a2e")
        sph((0, 0, .1), (.32, .32, .12), "#e5533c")
    elif k == "splash":                          # a pool of milk, with drops
        q = random.Random(2)
        for j in range(9):
            t = j * .7
            sph((.6 * math.cos(t), .6 * math.sin(t), .06), (q.uniform(.34, .56), q.uniform(.34, .5), .1), "#ffffff")
        sph((0, 0, .08), (.8, .8, .12), "#ffffff")
        for x, y, w in ((1.12, .4, .14), (-1.1, -.3, .16), (.5, -1.05, .12)):
            sph((x, y, .08), (w, w, .1), "#ffffff", seg=20)
    elif k == "heap":                            # a scoop of flour, tipped out
        lathe([(1.1, 0), (.95, .16), (.6, .52), (.26, .78), (0, .84)], lambda z: "#fff6e4")
        q = random.Random(3)
        for j in range(16):
            t = q.uniform(0, 6.28)
            sph((1.12 * math.cos(t), 1.12 * math.sin(t), .04), q.uniform(.05, .13), "#fff6e4", seg=12)
    elif k == "ball":
        sph((0, 0, 1.1), 1.05, "#ff9cc0")
        for j in range(12):
            t = j * .5236
            sph((.95 * math.cos(t), .95 * math.sin(t), .66), .26, "#ff9cc0", seg=18)


# What the food goes into. 0 bowl, 1 bowl of batter, 2 pan, 3 pizza dough, 4 with
# sauce, 5 with cheese, 6 baked, 7 board, 8 the steaming pot, 9 the sundae glass.
@toy(700, 520, 10, 4)
def t_vessel(i):
    q = random.Random(7)
    if i in (0, 1):
        stage((0, -12.5, 8.0), (0, 0, .85), 84)
        lathe([(0, 0), (1.1, .0), (1.22, .1), (2.0, .7), (2.56, 1.62), (2.66, 1.76), (2.52, 1.74), (2.3, 1.3), (1.7, .62), (0, .34)], lambda z: "#7cc0ff" if z < 1.68 else "#ffffff")
        for k in range(12):
            t = k * .5236
            sph((2.33 * math.cos(t), 2.33 * math.sin(t), 1.16), (.17, .17, .17), "#ffffff", seg=18)
        if i:
            cyl((0, 0, 1.12), 2.2, .16, "#ffe39a", b=.06)
            tube([(1.3 * math.cos(t) * (1 - t / 22), 1.0 * math.sin(t) * (1 - t / 22), 1.22) for t in [k * .5 for k in range(34)]], .09, "#fff3cc")
    elif i == 2:
        stage((0, -12.5, 8.0), (.45, 0, .4), 74)
        lathe([(0, 0), (2.3, .0), (2.62, .5), (2.74, .56), (2.6, .5), (2.3, .16), (0, .14)], lambda z: "#4a4e5e")
        tube([(2.6, 0, .5), (3.4, 0, .72), (4.2, 0, .86)], .24, "#ef4a43")
    elif i in (3, 4, 5, 6):
        stage((0, -11.5, 10.5), (0, 0, .2), 78)
        crust, face = ("#c97a30", "#ffd257") if i == 6 else ("#f3d49a", "#f8e2b4")
        cyl((0, 0, .16), 2.62, .3, "#e8bd78" if i < 6 else "#d08a3c", b=.12, v=72)
        for k in range(26):
            t = k * .2417
            sph((2.46 * math.cos(t), 2.46 * math.sin(t), .3), (.36, .36, .26), crust, seg=20)
        cyl((0, 0, .31), 2.3, .08, face if i in (3, 6) else "#e5412f", b=.03, v=64)
        if i in (5, 6):
            for k in range(120):
                t, r = q.uniform(0, 6.28), 2.1 * math.sqrt(q.random())
                if i == 5:
                    box((r * math.cos(t), r * math.sin(t), .4 + q.uniform(0, .08)), (.52, .1, .08), q.choice(["#ffd84f", "#ffe88f"]), .03, (0, 0, q.uniform(0, 180)))
                elif k < 34:
                    sph((r * math.cos(t), r * math.sin(t), .35), (q.uniform(.16, .4), q.uniform(.16, .4), .06), q.choice(["#ffe384", "#f7b93a", "#e98a35"]), seg=18)
    elif i == 7:
        stage((0, -11.5, 9.0), (0, 0, .2), 76)
        box((0, 0, .18), (5.6, 3.6, .34), "#d9a062", .12)
        for k in range(4):
            box((0, -1.35 + k * .9, .355), (5.4, .035, .02), "#bb7f42", .005)
        cyl((2.4, 0, .36), .16, .03, "#8a5c3a")
        for k in range(22):
            sph((q.uniform(-2.5, 2.2), q.uniform(-1.6, 1.6), .36), (q.uniform(.05, .16), q.uniform(.05, .16), .02), "#fff6e4", seg=10)
    elif i == 8:
        stage((0, -13, 6.6), (0, 0, 1.35), 80)
        lathe([(0, 0), (2.0, .0), (2.24, .2), (2.3, 1.8), (2.44, 1.88), (2.2, 1.86), (2.14, 1.6), (0, 1.56)], lambda z: "#ef4a43" if z < 1.8 else "#ff8a7d")
        for s in (-1, 1):
            tor((s * 2.42, 0, 1.4), .36, .13, DARK, (90, 0, 0))
        cyl((0, 0, 1.58), 2.14, .06, mat("#bfe6ff", .05, 1), b=.01)
        for k in range(26):
            t, r = q.uniform(0, 6.28), 1.95 * math.sqrt(q.random())
            sph((r * math.cos(t), r * math.sin(t), 1.62), q.uniform(.1, .26), mat("#ffffff", .1, 1), seg=20)
        for x in (-1.2, 0, 1.2):
            tube([(x, 0, 2.2), (x + .24, 0, 2.6), (x - .2, 0, 3.0), (x + .1, 0, 3.4)], .13, mat("#ffffff", .9, 0, .4), taper=[1, 1, .8, .4])
    else:
        stage((0, -13, 5.6), (0, 0, 1.3), 84)
        lathe([(0, 0), (1.1, .0), (1.16, .1), (.4, .26), (.3, .6), (.8, .9), (2.0, 1.5), (2.4, 2.2), (2.5, 2.26), (2.36, 2.24), (1.9, 1.62), (0, 1.0)], lambda z: "#ffd6e6" if z < 2.2 else "#ffffff")
        for k in range(10):
            t = k * .628
            sph((2.1 * math.cos(t), 2.1 * math.sin(t), 1.72), (.2, .2, .3), "#ff9cc0", seg=18)


# What is on the plate at the end: nothing yet, then each of the five dishes.
@toy(440, 380, 6, 3)
def t_dish(i):
    stage((0, -12.5, 7.0), (0, 0, .62), 100)
    lathe([(0, 0), (1.2, .0), (1.3, .08), (2.14, .3), (2.2, .38), (2.1, .38), (1.3, .2), (0, .16)], lambda z: ("#ffffff" if i < 5 else "#7fd0a2") if z < .34 else "#7cc0ff" if i < 5 else "#3f9b6a")
    q = random.Random(6)
    if i == 0:
        pass
    elif i == 1:
        lathe([(0, .16), (1.0, .2), (1.5, .8), (1.7, 1.2), (1.6, 1.2), (1.2, .8), (0, .5)], lambda z: "#ffd84f")
        for k in range(15):
            t, r = k * 2.4, 1.24 * math.sqrt((k + .5) / 15)
            p = (r * math.cos(t), r * math.sin(t), 1.12 + .3 * (1 - r))
            if k % 3 == 0:
                with at(*p, rz=k * 50, rx=70):
                    berry((0, 0, 0), .44)
            elif k % 3 == 1:
                cyl(p, .36, .2, "#fff2b8", (q.uniform(-30, 30), q.uniform(-30, 30), 0), b=.05)
            else:
                sph(p, .3, "#8d4fd6")
    elif i == 2:
        for k in range(4):
            cyl((.05 * (-1) ** k, 0, .32 + k * .27), 1.34, .26, "#d98d3a", b=.12)
            cyl((.05 * (-1) ** k, 0, .44 + k * .27), 1.18, .06, "#f2b862", b=.03)
        q2 = [(-.9, -.75), (-.2, -1.12), (.55, -1.0), (1.05, -.55)]
        lathe([(0, 1.36), (.9, 1.34), (1.02, 1.28), (.9, 1.24)], lambda z: "#a85a1c")
        for (x, y), l in zip(q2, (.5, .8, .62, .4)):
            tube([(x * .85, y * .85, 1.3), (x * 1.13, y * 1.13, 1.2), (x * 1.18, y * 1.18, 1.25 - l)], .13, "#a85a1c")
        box((.05, 0, 1.46), (.62, .62, .24), "#ffe36b", .06, (0, 0, 24))
        berry((-.62, .3, 1.72), .34)
    elif i == 3:
        cyl((0, 0, .34), 1.8, .2, "#d08a3c", b=.09, v=64)
        for k in range(22):
            t = k * .2856
            sph((1.7 * math.cos(t), 1.7 * math.sin(t), .44), .2, "#c97a30", seg=18)
        cyl((0, 0, .45), 1.56, .06, "#ffd257", b=.02, v=56)
        for k in range(11):
            t, r = k * 2.4, 1.28 * math.sqrt((k + .4) / 11)
            p = (r * math.cos(t), r * math.sin(t), .52)
            if k % 2:
                tor(p, .15, .075, "#5c7a2e")
            else:
                cyl(p, .26, .1, "#e6c8a4", b=.04)
                cyl((p[0], p[1], .575), .2, .02, "#fff4e2", b=.005)
    elif i == 4:
        lathe([(0, .16), (.6, .2), (1.1, .7), (1.36, 1.1), (1.28, 1.1), (0, .8)], lambda z: "#bfe6ff")
        for x, y, z, c in ((-.55, -.2, 1.36, "#ff9cc0"), (.55, -.2, 1.36, "#fff0cf"), (0, .1, 2.0, "#a56a42")):
            sph((x, y, z), .62, c)
        lathe([(0, 2.7), (.34, 2.62), (.56, 2.3), (.5, 2.24)], lambda z: "#6b3d22", p=(0, .1, 0))
        sph((0, .05, 2.84), .2, "#d92a3a")
        tube([(0, .05, 3.0), (.1, .05, 3.2), (.24, .05, 3.3)], .03, "#6f8f3a")
    else:
        for x, y in ((-.78, .5), (.72, .55), (-1.0, -.5), (.98, -.45), (0, -.78)):
            pleated((x, y, .18), .62)
        lathe([(0, 0), (.34, 0), (.5, .22), (.44, .22), (0, .14)], lambda z: "#8a3b22" if z < .1 else "#ffffff", p=(.02, .95, .2))


@place
def p_kitchen():
    sky("#fff6e6", "#fff6e6", power=1.0)
    sun((46, 0, -36), 2.9)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    # the wall, tiled below and painted above, with a window and a shelf
    box((0, 7.4, 6), (30, .4, 24), "#ffeccc", .02)
    for r in range(4):
        for c in range(13):
            box((-7.5 + c * 1.25, 7.12, 3.2 + r * 1.0), (1.17, .12, .92), ["#ffffff", "#ffe1d2"][(r + c) % 2], .05)
    box((0, 7.0, 7.35), (16, .4, .2), "#ff9d8a", .06)
    with at(-.1, 7.0, 10.6):
        box((0, 0, 0), (5.2, .3, 4.1), "#ffffff", .1)
        box((0, -.1, 0), (4.7, .2, 3.6), mat("#bfe8ff", .2, .6, .5), .05)
        for x0, x1, h, c in ((-2.3, 2.3, 1.15, "#8fdc7a"), (-.6, 2.3, .8, "#6cc65a")):      # hills, cut off by the frame
            m = (x0 + x1) / 2
            poly((0, -.19 if h > 1 else -.23, -1.78), [(x0, 0), (x1, 0)] + [(m + (x1 - m) * math.cos(t), .25 + h * math.sin(t)) for t in [math.pi * k / 16 for k in range(17)]], .04, c, b=.005)
        box((0, -.28, 0), (.16, .12, 3.7), "#ffffff", .03)
        box((0, -.3, .1), (4.8, .12, .16), "#ffffff", .03)      # in front of the upright: two faces in one plane come out black
        box((0, -.3, -2.12), (5.6, .7, .22), "#ffffff", .06)
        for k in range(9):                         # a striped blind with round ends
            c = "#ff9d8a" if k % 2 == 0 else "#ffffff"
            box((-2.4 + k * .6, -.42, 1.75), (.6, .3, .8), c, .04)
            cyl((-2.4 + k * .6, -.42, 1.35), .3, .26, c, (90, 0, 0), b=.04)
        lathe([(0, 0), (.34, 0), (.46, .5), (.4, .5), (0, .4)], lambda z: "#e8935a", p=(1.6, -.45, -2.0))
        for k in range(5):
            sph((1.6 + .22 * math.cos(k * 1.257), -.5, -1.3 + .16 * math.sin(k * 1.257)), (.2, .14, .3), "#57b84e", (0, 40 - k * 20, 0))
        sph((1.6, -.62, -1.02), .17, "#ffd54a")
    for s, x in ((-1, -5.0), (1, 5.0)):           # hanging pans at the sides
        box((x, 6.7, 10.9), (2.2, .2, .16), "#b97a45", .04)
        for k, c in enumerate(("#ef6a5a", "#7cc0ff")):
            cyl((x - .5 + k, 6.6, 9.7 - k * .2), .46, .14, c, (90, 0, 0))
            cyl((x - .5 + k, 6.6, 10.45 - k * .1), .06, .8, c)
    # the worktop he stands at, and the cupboards under it
    box((0, 1.0, 1.45), (30, 11.6, .5), "#f0b981", .1)
    for k in range(9):
        box((0, -4.4 + k * 1.3, 1.71), (30, .05, .02), "#dd9f63", .004)
    box((0, -4.9, 1.1), (30, .2, .5), "#d99a5c", .06)
    for k in range(5):
        box((-5.4 + k * 2.7, -4.6, -2.2), (2.5, .3, 5.8), "#ffffff" if k % 2 else "#ffe1d2", .1)
        sph((-5.4 + k * 2.7 + .9, -4.85, -.3), .14, "#ff9d8a")
    for x, y, c in ((-4.7, 5.6, "#ffd54a"), (-3.5, 5.9, "#7cc95e"), (4.6, 5.7, "#8d9cf5")):
        lathe([(0, 0), (.5, 0), (.56, .1), (.56, 1.0), (.46, 1.16), (0, 1.18)], lambda z, c=c: c, p=(x, y, 1.7))
        cyl((x, y, 2.96), .5, .2, "#ffffff")
    with at(3.4, 5.9, 1.7):
        for k in range(3):
            lathe([(0, 0), (.3, 0), (.6, .36), (.54, .36), (0, .1)], lambda z: "#ffffff", p=(0, 0, k * .16))



# ============================ DELIVERY DAY ============================
WALLS = [("#ffb59a", "#e0573f"), ("#9fcbff", "#3f6fc4"), ("#b5e59a", "#3f9b5a"), ("#ffe07a", "#e0862a"), ("#dcb8ff", "#7c4fc4"), ("#ffb8d2", "#d1467c")]
FOLK = [("#f2c9a5", "#d9d9e2", "#5b8ff0"), ("#b9805a", "#2e2622", "#3bb765"), ("#ffdcc0", "#e8b34a", "#ef6a8a"), ("#f2c9a5", "#2a2430", "#ffb21f"), ("#8f5f42", "#efeff4", "#8a5fd8"), ("#d9a57e", "#5a3422", "#ef4a43")]


def person(p, who, s=1):
    """A round little neighbour, waving."""
    skin, hair, top = FOLK[who]
    with at(*p, s=s):
        lathe([(0, 0), (.56, .02), (.6, .3), (.42, .95), (.2, 1.2), (0, 1.22)], lambda z: top)
        sph((0, 0, 1.66), (.56, .52, .54), skin)
        sph((0, .12, 1.86), (.6, .54, .48), hair)
        for k in range(5):
            sph((-.36 + k * .18, -.34 + .04 * abs(k - 2), 2.06), (.17, .16, .14), hair, seg=18)
        for x in (-.19, .19):
            sph((x, -.49, 1.64), (.065, .04, .09), INK)
        tube([(-.15, -.5, 1.48), (0, -.53, 1.38), (.15, -.5, 1.48)], .03, INK)
        cheeks(.33, -.44, 1.5, .09)
        tube([(.42, -.1, .9), (.75, -.2, 1.15), (.86, -.25, 1.6)], .13, top)
        sph((.88, -.27, 1.76), .17, skin)


# Six houses, each its own colours and its own roof: frames 0-5 with the door
# shut, 6-11 with somebody at the door, waving. Every one has the same white
# sign over the door (the page writes the address on it).
@toy(440, 400, 12, 4)
def t_houses(i):
    stage((0, -15, 5.6), (0, 0, 1.92), 104)
    k, home = i % 6, i >= 6
    w, d = WALLS[k]
    box((0, .3, 1.25), (4.3, 2.6, 2.5), w, .1)
    box((0, .3, .1), (4.5, 2.9, .2), "#dfe3ec", .06)
    y = -1.02
    # the roof
    if k in (0, 3):
        poly((0, 1.95, 2.42), [(-2.55, 0), (2.55, 0), (0, 1.55)], 3.3, d, b=.1)
    elif k in (1, 4):
        box((0, .3, 2.62), (4.75, 3.1, .3), d, .1)
        poly((0, 1.8, 2.7), [(-2.1, 0), (2.1, 0), (1.35, 1.0), (-1.35, 1.0)], 3.0, d, b=.1)
    else:
        poly((0, 1.95, 2.42), [(2.4 * math.cos(t), 1.75 * math.sin(t)) for t in [math.pi * q / 28 for q in range(29)]], 3.3, d, b=.1)
    if k % 2 == 0:
        box((1.4, .9, 3.6), (.55, .55, 1.3), "#c98a6a", .06)
        box((1.4, .9, 4.25), (.7, .7, .18), "#a96a4c", .05)
    # the sign plate
    box((0, y - .3, 2.3), (2.5, .2, 1.55), "#ffffff", .16)
    box((0, y - .2, 2.3), (2.72, .14, 1.77), d, .18)
    # the door
    box((0, y - .02, .78), (1.34, .14, 1.56), "#ffffff", .08)
    if home:
        box((0, y - .06, .74), (1.12, .12, 1.4), "#5a3d33", .05)
        with at(-.56, y - .1, 0, rz=-72):
            box((-.02 + .5, 0, .74), (1.0, .1, 1.4), d, .06)
        person((.04, y - .5, .05), k, .74)
    else:
        box((0, y - .1, .74), (1.12, .12, 1.4), d, .08)
        sph((.38, y - .2, .72), .08, "#ffd54a")
        cyl((0, y - .15, 1.12), .22, .08, "#ffe9b0", (90, 0, 0))
    for s_ in (-1, 1):
        box((s_ * 1.62, y, 1.02), (.74, .12, .84), "#ffffff", .06)
        box((s_ * 1.62, y - .05, 1.02), (.56, .1, .66), mat("#ffe9a0", .3, .6, .5) if home else GLASS(), .04)
        box((s_ * 1.62, y - .22, .48), (.86, .34, .2), "#b97a45", .05)
        for q in range(3):
            sph((s_ * 1.62 - .27 + q * .27, y - .26, .66), .14, [d, "#ffffff", d][q], seg=16)
        for q, (x, r) in enumerate(((2.35, .42), (2.02, .3))):
            sph((s_ * x, y - .35 - q * .25, r * .8), r, "#57b84e")


@toy(640, 460, 1, 1)
def t_mailvan(i):
    stage((1.2, -15.5, 4.6), (.1, 0, 1.72), 122)
    B, W = "#3b86ef", "#ffffff"
    with at(0, 0, 0, rz=-8):
        box((-.75, 0, 2.0), (3.5, 2.1, 2.5), W, .2)
        box((-.75, 0, 1.15), (3.56, 2.16, .5), B, .1)
        box((-.75, 0, 3.28), (3.3, 1.9, .16), B, .07)
        box((1.75, 0, 1.55), (1.75, 2.0, 1.55), W, .3)
        box((1.75, 0, 1.12), (1.8, 2.06, .44), B, .1)
        box((2.0, 0, 2.15), (.9, 1.7, .5), W, .2)
        box((2.5, 0, 1.98), (.1, 1.5, .72), GLASS(), .08, (0, -14, 0))
        box((1.72, -1.02, 1.95), (1.0, .08, .7), GLASS(), .1)
        for x in (1.5, 1.95):
            sph((x, -1.08, 1.95), (.17, .06, .22), "#ffffff")
            sph((x + .06, -1.13, 1.94), (.09, .05, .13), INK)
            sph((x + .1, -1.17, 2.0), .035, mat("#ffffff", emit=1.4))
        tube([(1.5, -1.06, 1.5), (1.62, -1.08, 1.34), (2.0, -1.08, 1.34), (2.12, -1.06, 1.5)], .055, INK)
        cyl((2.62, -.68, 1.2), .2, .14, mat("#fff6c9", .2, 1, .8), (0, 90, 0))
        for x in (-1.55, 1.65):
            for s in (-1, 1):
                wheel((x, s * .92, .62), .62, .48, hub="#ffd54a")
        # an envelope on its side
        box((-.75, -1.08, 2.25), (1.7, .08, 1.12), "#ffe9b0", .06)
        for s in (-1, 1):
            limb_y((-.75 + s * .8, 2.74), (-.75, 2.18), -1.14, .07, "#d98d3a")
        heart((-.75, -1.12, 2.16), .2, "#ef4a43", .08)


def limb_y(p, q, y, w, c):
    (x0, z0), (x1, z1) = p, q
    l = math.hypot(x1 - x0, z1 - z0)
    box(((x0 + x1) / 2, y, (z0 + z1) / 2), (round(l, 3), .06, w), c, .02, (0, -math.degrees(math.atan2(z1 - z0, x1 - x0)), 0))


# A parcel, tied with a ribbon; and an open one, with nothing left in it.
@toy(280, 260, 2, 2)
def t_parcel(i):
    stage((.8, -14, 5.2), (0, 0, .95), 112)
    with at(0, 0, 0, rz=-18):
        if i == 0:
            box((0, 0, .9), (2.3, 1.9, 1.8), "#dba468", .08)
            box((0, 0, .9), (.36, 1.94, 1.84), "#ef4a43", .03)
            box((0, 0, .9), (2.34, .36, 1.84), "#ef4a43", .03)
            for s in (-1, 1):
                with at(0, 0, 1.86, ry=s * 38):
                    sph((0, 0, .42), (.24, .16, .42), "#ef4a43")
            sph((0, 0, 1.92), .17, "#c9302c")
        else:
            box((0, 0, .8), (2.3, 1.9, 1.6), "#dba468", .06)
            box((0, 0, 1.54), (2.04, 1.64, .16), "#8a5c34", .02)
            for s in (-1, 1):
                box((s * 1.5, 0, 1.72), (.9, 1.86, .08), "#e8b87e", .02, (0, s * 24, 0))


@place
def p_street():
    sky("#a9dcff", "#fff3dc", mid="#d8f0ff")
    sun((46, 0, -36), 3.3)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#9fe08a")
    hill((-6.4, 10, -.6), (5.6, 3.5, 3.4), "#8fd87c")
    hill((6.6, 13, -.6), (7, 3.5, 4.0), "#a9e594")
    far("#c5efb4", "#d3f3c6")
    # a road that comes all the way to him, with a path on each side
    def strip(x0, x1, c, z, y0=-12, y1=7.6):
        box(((x0 + x1) / 2, (y0 + y1) / 2, z), (x1 - x0, y1 - y0, .1), c, .02)
    strip(-3.6, 3.6, "#dfe3ec", .0)
    strip(-2.7, 2.7, "#6a7086", .06)
    for k in range(9):
        box((0, -10.6 + k * 2.15, .125), (.2, 1.1, .02), "#ffe07a", .01)
    for s in (-1, 1):
        for k, y in enumerate((6.6, 2.6)):
            tree((s * 4.9, y, 0), 1.05, "#6cc65a" if k else "#4fb65a", seed=3 + k)
        box((s * 3.9, 8.2, 1.0), (2.2, 1.8, 2.0), "#ffe1d2" if s < 0 else "#d8e8ff", .08)
        poly((s * 3.9, 9.3, 1.95), [(-1.4, 0), (1.4, 0), (0, 1.1)], 2.2, "#ef8a6a" if s < 0 else "#7c9cf0", b=.05)
        cyl((s * 3.2, 4.4, 1.6), .07, 3.2, "#5a6078")
        sph((s * 3.2, 4.4, 3.3), .28, mat("#fff3c0", .3, .6, .8))
    scatter(40, (-7, 7), (-9, 8), lambda p, k: grass(p, k.uniform(.8, 1.3), "#7ac866") if abs(p[0]) > 3.9 else None, seed=5)
    sky_clouds()


# ============================ JOSH'S GARDEN ============================
# One bed: soil, a hole, a seed in it, a wet sprout, leaves, then six kinds of
# flower (tulip, sunflower, daisy, blossom, rose, hibiscus).
@toy(400, 460, 11, 4)
def t_bed(i):
    stage((0, -14, 6.4), (0, 0, 1.45), 100)
    q = random.Random(4)
    box((0, 0, .34), (3.4, 2.5, .68), "#c98a50", .14)
    box((0, 0, .66), (3.0, 2.1, .16), "#7a4e2c", .06)
    for k in range(46):
        r = q.uniform(.08, .2)
        x, y = q.uniform(-1.4, 1.4), q.uniform(-.95, .95)
        if i in (1, 2) and math.hypot(x, y * 1.2) < .85:
            continue
        sph((x, y, .74), (r * 1.3, r, r * .6), q.choice(["#6a4224", "#8a5c36", "#94683f"]), seg=14)
    if i in (1, 2):
        cyl((0, 0, .75), .68, .03, "#3f2614", b=.01)
        for k in range(12):
            t = k * .5236
            sph((.78 * math.cos(t), .72 * math.sin(t), .78), (.24, .2, .15), "#94683f", seg=16)
        if i == 2:
            lathe([(0, 0), (.2, .06), (.26, .24), (.16, .46), (0, .56)], lambda z: "#e8b04a", p=(0, -.05, .72))
            sph((-.08, -.28, 1.05), (.05, .03, .09), "#fff0c4")
        return
    G, GD = "#57b84e", "#3f9b4a"

    def leaf(z, s, l, tilt=30):
        sph((s * l * .55, 0, z), (l * .55, .2, .1), G, (0, -s * tilt, 0))
    if i == 0:
        return
    if i == 3:
        tube([(0, 0, .7), (0, 0, 1.1), (.02, 0, 1.4)], .08, GD)
        leaf(1.5, 1, .7)
        leaf(1.5, -1, .7)
        for k in range(9):
            sph((q.uniform(-1.2, 1.2), q.uniform(-.8, .6), .84), (.13, .11, .06), mat("#8fe0ff", .05, 1), seg=16)
        return
    top = 1.9 if i == 4 else 2.6
    tube([(0, 0, .7), (.04, 0, (top + .7) / 2), (0, 0, top)], .1, GD)
    for z, l in ((1.05, .95), (1.55, .8)):
        leaf(z + .1, 1, l)
        leaf(z + .28, -1, l * .92)
    if i == 4:
        sph((0, 0, 2.05), (.2, .2, .32), G)
        return
    k = i - 5
    with at(0, -.05, 3.05):
        if k == 0:                                # tulip
            for t in range(6):
                a = t * 1.047
                sph((.3 * math.cos(a), .3 * math.sin(a), .1), (.36, .36, .74), "#ff5f8f" if t % 2 else "#ff7aa5", (0, 0, 0))
        elif k == 1:                              # sunflower
            for t in range(16):
                a = t * .3927
                sph((.82 * math.cos(a), .0, .82 * math.sin(a) + .1), (.36, .1, .17), "#ffc81f", (0, -math.degrees(a), 0))
            sph((0, -.08, .1), (.56, .22, .56), "#7a4a26")
            for x in (-.17, .17):
                sph((x, -.28, .16), (.06, .04, .09), INK)
            tube([(-.15, -.29, -.02), (0, -.31, -.12), (.15, -.29, -.02)], .03, INK)
        elif k == 2:                              # daisy
            for t in range(12):
                a = t * .5236
                sph((.7 * math.cos(a), 0, .7 * math.sin(a)), (.42, .1, .18), "#ffffff", (0, -math.degrees(a), 0))
            sph((0, -.08, 0), (.4, .2, .4), "#ffc81f")
        elif k == 3:                              # blossom
            for t in range(5):
                a = t * 1.2566 + 1.571
                sph((.52 * math.cos(a), 0, .52 * math.sin(a)), (.46, .14, .44), "#ff9fc6")
                sph((.3 * math.cos(a), -.12, .3 * math.sin(a)), (.05, .04, .16), "#ff5f9f", (0, 90 - math.degrees(a), 0))
            sph((0, -.12, 0), (.2, .12, .2), "#ffd54a")
        elif k == 4:                              # rose
            sph((0, 0, .1), (.3, .3, .4), "#b81f30")
            for r, n, z, h, c in ((.62, 6, -.12, .4, "#e23a48"), (.45, 5, .06, .42, "#d92a3a"), (.27, 4, .2, .42, "#c92334")):
                for t in range(n):
                    a = t * 6.283 / n + r * 9
                    sph((r * math.cos(a), r * math.sin(a), z), (.4 * r / .5, .11, h), c, (-16, 0, math.degrees(a) + 90))
            for a in (-2.6, -.5):
                sph((.5 * math.cos(a), .5 * math.sin(a), -.5), (.3, .1, .08), "#3f9b4a", (0, 20, math.degrees(a)))
        else:                                     # hibiscus
            for t in range(5):
                a = t * 1.2566 + 1.571
                sph((.56 * math.cos(a), 0, .56 * math.sin(a)), (.52, .12, .42), "#ff8a3d", (0, -math.degrees(a), 0))
            sph((0, -.1, 0), (.22, .14, .22), "#c93a4a")
            tube([(0, -.15, 0), (.12, -.5, .16), (.2, -.8, .4)], .06, "#ffd54a")
            for t in range(4):
                sph((.2 + .07 * math.cos(t * 1.57), -.82, .44 + .07 * math.sin(t * 1.57)), .06, "#ffb21f", seg=12)


# Spade, packet of seeds, watering can, sun.
@toy(280, 280, 4, 4)
def t_gtools(i):
    stage((0, -14, 3.2), (0 if i != 2 else -.15, 0, 1.25), 140 if i != 2 else 118, floor=i != 3)
    if i == 0:
        with at(0, 0, 0, ry=18):
            box((0, 0, .5), (.9, .12, .7), "#8d94a6", .06)
            poly((0, .06, .2), [(-.45, 0), (-.3, -.36), (0, -.5), (.3, -.36), (.45, 0)], .12, "#8d94a6", b=.03)
            cyl((0, 0, 1.4), .1, 1.3, "#d39a5c")
            tor((0, 0, 2.25), .26, .09, "#ef4a43", (90, 0, 0))
    elif i == 1:
        with at(-.2, 0, 1.15, ry=-8):
            box((0, 0, 0), (1.6, .3, 2.2), "#fff3dc", .06)
            box((0, 0, .95), (1.66, .34, .36), "#57b84e", .05)
            for t in range(8):
                a = t * .785
                sph((.42 * math.cos(a), -.18, .42 * math.sin(a) + .02), (.22, .06, .12), "#ffc81f", (0, -math.degrees(a), 0))
            sph((0, -.2, .02), (.26, .1, .26), "#7a4a26")
        for x, y in ((.95, -.4), (1.3, -.1), (1.12, -.72)):
            sph((x, y, .13), (.13, .1, .18), "#e8b04a", (0, 40, 0))
    elif i == 2:
        B = "#3b93f0"
        lathe([(0, 0), (.8, .0), (.86, .1), (.78, 1.3), (.62, 1.5), (.6, 1.42), (0, 1.36)], lambda z: B, p=(.1, 0, 0))
        tube([(-.55, 0, .5), (-1.05, 0, 1.1), (-1.35, 0, 1.75)], .14, B)
        cyl((-1.46, 0, 1.9), .16, .34, "#7cc0ff", (0, -38, 0), r2=.34)
        tube([(.72, 0, .45), (1.35, 0, .7), (1.3, 0, 1.4), (.6, 0, 1.42)], .1, "#7cc0ff")
        for k, (x, z) in enumerate(((-1.75, 1.6), (-1.95, 1.25), (-1.6, 1.15), (-1.85, .8), (-1.6, .65))):
            sph((x, -.05 * k, z), (.08, .08, .13), mat("#6fd0ff", .05, 1))
        for x in (-.12, .34):
            sph((x, -.82, .85), (.09, .05, .13), INK)
        tube([(-.04, -.84, .6), (.11, -.86, .5), (.26, -.84, .6)], .035, INK)
    else:
        with at(0, 0, 1.3):
            for t in range(10):
                a = t * .628
                cyl((1.12 * math.cos(a), .1, 1.12 * math.sin(a)), .22, .5, "#ffab1f", (0, 90 - math.degrees(a), 0), r2=.03, b=.02, v=24)
            sph((0, 0, 0), (.86, .6, .86), mat("#ffd23f", .4, .4, .25))
            for x in (-.26, .26):
                sph((x, -.58, .12), (.09, .05, .13), INK)
            tube([(-.24, -.57, -.14), (0, -.62, -.34), (.24, -.57, -.14)], .045, INK)
            cheeks(.5, -.46, -.12, .13)


# A carrot in the ground, the hole it leaves, and the carrot, pulled.
@toy(300, 320, 3, 3)
def t_carrot(i):
    stage((0, -13, 6.6), (0, 0, .95 if i != 2 else 1.05), 112)

    def tops(z, s=1):
        for t in range(7):
            a = t * .9
            tube([(0, 0, z), (.16 * s * math.cos(a), .16 * s * math.sin(a), z + .5 * s), (.46 * s * math.cos(a), .4 * s * math.sin(a), z + (.95 + .2 * (t % 2)) * s)], .085 * s, ["#57b84e", "#3f9b4a"][t % 2])
            for j in range(3):
                e = .55 + j * .2
                sph((.46 * s * math.cos(a) * e, .4 * s * math.sin(a) * e, z + (.95 + .2 * (t % 2)) * s * e), (.15 * s, .15 * s, .1 * s), "#6cc65a", seg=14)
    if i < 2:
        q = random.Random(3)
        lathe([(1.7, 0), (1.5, .14), (1.0, .34), (.5, .42), (0, .42 if i == 0 else .4)], lambda z: "#8a5c36")
        for k in range(30):
            t, r = q.uniform(0, 6.28), q.uniform(.6, 1.5)
            sph((r * math.cos(t), r * math.sin(t), .36 - .18 * (r - .5)), q.uniform(.07, .15), q.choice(["#6a4224", "#94683f", "#a9794c"]), seg=12)
        if i == 0:
            cyl((0, 0, .46), .4, .22, "#ff8a2a", b=.1)
            tops(.5, 1.2)
        else:
            cyl((0, 0, .415), .5, .04, "#3f2614", b=.01)
    else:
        with at(0, 0, 1.3, ry=20):
            lathe([(0, -1.35), (.1, -1.25), (.36, -.4), (.52, .3), (.5, .5), (.2, .6), (0, .6)], lambda z: "#ff8a2a")
            for z, w in ((-.6, .3), (-.1, .43), (.25, .5)):
                tube([(-w * .8, -w * .62, z), (-.1, -w * 1.02, z - .03), (w * .3, -w * .97, z)], .03, "#e06a12")
            tops(.55, .85)


# The apple tree: only its leaves and trunk; the apples are the ones he picks.
@toy(800, 760, 1, 1)
def t_appletree(i):
    stage((0, -16, 5.0), (0, 0, 3.1), 78)
    cyl((0, .2, .9), .62, 1.9, "#a8714a", r2=.44)
    for s in (-1, 1):
        tube([(s * .2, .2, 1.4), (s * .8, .2, 2.1), (s * 1.5, .2, 2.7)], .24, "#a8714a")
        sph((s * .6, -.1, .1), (.46, .34, .2), "#a8714a")
    q = random.Random(5)
    for x, z, r in ((0, 3.9, 2.0), (-1.75, 3.5, 1.5), (1.75, 3.5, 1.5), (-1.0, 4.9, 1.35), (1.0, 4.9, 1.35), (0, 5.4, 1.1), (-2.3, 2.75, .95), (2.3, 2.75, .95), (0, 2.75, 1.4)):
        sph((x, .5, z), (r, r * .8, r), "#5cbf55" if z < 4.5 else "#6fce64")
    for k in range(60):
        t, r = q.uniform(0, 6.28), q.uniform(.4, 2.5)
        x, z = r * math.cos(t) * 1.05, 3.9 + r * math.sin(t) * .78
        sph((x, -.95 + .22 * r, z), (.26, .1, .16), q.choice(["#7bd86f", "#4aa948"]), (0, q.uniform(0, 180), 0), seg=16)


@toy(240, 240, 2, 2)
def t_apple(i):
    stage((0, -14, 3.0), (0, 0, 1.12), 134, floor=False)
    c = "#e8352f" if i == 0 else "#a6d64a"
    lathe([(0, .28), (.3, .1), (.66, .16), (.98, .74), (.98, 1.26), (.7, 1.72), (.3, 1.74), (.08, 1.52), (0, 1.5)], lambda z: c)
    tube([(0, 0, 1.5), (.04, 0, 1.85), (.16, 0, 2.1)], .07, "#7a4a26")
    if i == 0:
        sph((-.42, -.84, 1.36), (.13, .05, .24), mat("#ffffff", .1, 1), (0, 24, 0))
        sph((.34, 0, 1.98), (.28, .1, .13), "#57b84e", (0, -20, 0))
    else:                               # not ripe: a big leaf over it
        sph((.5, -.2, 1.86), (.62, .2, .24), "#3f9b4a", (0, 14, 0))
        sph((-.3, 0, 2.0), (.42, .14, .18), "#57b84e", (0, 24, 0))


# A basket, from the front.
@toy(420, 300, 1, 1)
def t_gbasket(i):
    stage((0, -13.5, 5.6), (0, 0, .95), 96)
    q = random.Random(1)
    lathe([(0, 0), (1.5, .0), (1.6, .1), (2.05, 1.3), (2.0, 1.36), (1.9, 1.3), (1.5, .3), (0, .24)], lambda z: "#e0a860")
    for r in range(5):
        z = .14 + r * .26
        n = 26
        for k in range(n):
            t = (k + .5 * (r % 2)) * 6.283 / n
            w = 1.62 + .44 * (z / 1.3)
            sph((w * math.cos(t), w * math.sin(t), z), (.2, .13, .13), ["#d3934a", "#ecbc78"][(k + r) % 2], (0, 0, math.degrees(t) + 90), seg=14)
    tor((0, 0, 1.38), 2.02, .13, "#c9853c")
    tube([(-2.0, .1, 1.3), (-1.7, .1, 2.2), (0, .1, 2.7), (1.7, .1, 2.2), (2.0, .1, 1.3)], .12, "#c9853c")


# Three butterflies (red, yellow, pink), each with wings up and wings out.
@toy(280, 260, 6, 6)
def t_flutter(i):
    stage((0, -14, 2.4), (0, 0, 1.2), 116, floor=False)
    c, d = [("#ef4a43", "#ffb3a8"), ("#ffc81f", "#fff0b0"), ("#ff7ac0", "#ffd3ea")][i // 2]
    k = 1.0 if i % 2 else .62
    with at(0, 0, 1.2, ry=-8):
        for s in (-1, 1):
            sph((s * .82 * k, .1, .46), (.8 * k, .1, .68), c, (0, s * 24, 0))
            sph((s * .62 * k, .1, -.5), (.58 * k, .1, .5), c, (0, -s * 24, 0))
            sph((s * .92 * k, -.02, .54), (.36 * k, .06, .32), d, (0, s * 24, 0))
            sph((s * .66 * k, -.02, -.54), (.24 * k, .06, .22), d)
        sph((0, -.05, -.05), (.17, .2, .86), "#4a3a5c")
        sph((0, -.12, .9), .3, "#5c4a72")
        for s in (-1, 1):
            tube([(s * .08, -.1, 1.12), (s * .2, -.1, 1.4), (s * .42, -.1, 1.52)], .035, "#4a3a5c")
            sph((s * .43, -.1, 1.53), .08, c)
            sph((s * .11, -.38, .95), (.06, .04, .09), "#ffffff")
            sph((s * .11, -.42, .94), (.035, .03, .06), INK)


# ============================= BAND ROOM ============================
# The frog and his drum, the cat and her bell, the bird and his whistle: each
# one waiting, then playing.
def bandsman(who, on, air=True):
    hop = .16 if on else 0
    note = lambda x, z, c, s=1: (sph((x, -.5, z), (.15 * s, .1, .12 * s), c, (0, -20, 0)), box((x + .12 * s, -.5, z + .24 * s), (.05 * s, .05, .5 * s), c, .015), box((x + .2 * s, -.5, z + .46 * s), (.2 * s, .05, .09 * s), c, .02, (0, 24, 0)))
    if who == 0:                                    # the frog
        G, L = "#58c04e", "#d9f2b0"
        with at(0, .25, hop):
            sph((0, 0, 1.05), (.86, .74, .95), G)
            sph((0, -.42, .95), (.62, .4, .72), L)
            sph((0, 0, 2.15), (1.16, .92, .8), G)
            for t in (-1, 1):
                sph((t * .58, -.1, 2.82), .38, G)
                eye((t * .58, -.4, 2.88), .27)
                cyl((t * .2, -.88, 2.36), .035, .03, "#3c8f3a", (90, 0, 0), b=.01)
            if on:
                sph((0, -.86, 1.98), (.42, .16, .24), "#7c2436")
                sph((0, -.93, 1.88), (.24, .1, .11), "#ff7f8f")
            else:
                smile((0, -.92, 2.04), .52, .05, drop=.4)
            cheeks(.82, -.62, 2.0, .17)
        for t in (-1, 1):                           # his drumsticks, up and then down
            hx, hz = (t * 1.12, 1.42) if on else (t * 1.28, 2.0)
            tube([(t * .7, .1, 1.5), (t * 1.18, -.1, 1.3), (hx, -.5, hz)], .17, G)
            sph((hx, -.52, hz), .23, G)
            tx, tz = (t * .42, 1.12) if on else (t * .92, 2.72)
            tube([(hx, -.58, hz), (tx, -.92, tz)], .055, "#d9a05c")
            sph((tx, -.92, tz), .13, "#fff0d0")
        cyl((0, -.78, .55), .82, .84, RD, b=.05, v=64)
        for z in (.16, .95):
            tor((0, -.78, z), .83, .075, YEL)
        cyl((0, -.78, .99), .76, .05, "#fffaf0", b=.02, v=64)
        for n in range(8):
            a, d = math.radians(180 + 22.5 * n), math.radians(11)
            tube([(.84 * math.cos(a), -.78 + .84 * math.sin(a), .2), (.84 * math.cos(a + d), -.78 + .84 * math.sin(a + d), .9)], .025, "#ffffff")
    elif who == 1:                                  # the cat
        O, L = "#ffa53d", "#fff1dc"
        with at(0, .2, hop):
            sph((0, 0, 1.0), (.78, .7, 1.0), O)
            sph((0, -.44, .92), (.52, .34, .72), L)
            for t in (-1, 1):
                sph((t * .42, -.5, .2), (.3, .42, .22), L)
            tube([(.6, .4, .4), (1.2, .5, .5), (1.32, .5, 1.1), (1.12, .5, 1.5)], .15, O)
            sph((0, 0, 2.2), (1.06, .86, .86), O)
            for t in (-1, 1):
                poly((t * .66, .0, 2.78), [(-.36, 0), (.36, 0), (t * .16, .62)], .26, O, b=.07)
                poly((t * .66, -.12, 2.82), [(-.2, 0), (.2, 0), (t * .1, .36)], .1, "#ff9db0", b=.03)
                eye((t * .4, -.76, 2.34), .21)
                for z in (1.98, 2.1):
                    tube([(t * .55, -.8, z), (t * 1.2, -.7, z + (z - 2.04) * 1.4)], .022, "#8a5520")
            for x in (-.24, 0, .24):
                sph((x, -.4, 2.98), (.07, .34, .06), "#e07f1c", (50, 0, 0))
            sph((0, -.8, 1.98), (.34, .2, .22), L)
            sph((0, -1.0, 2.1), (.09, .06, .07), "#ff7f8f")
            if on:
                sph((0, -.94, 1.86), (.17, .1, .14), "#7c2436")
            else:
                smile((0, -.99, 1.94), .2, .035, drop=.5)
        hx, hz = (-1.12, 2.3) if on else (-1.05, 1.5)  # her bell, rung high
        tube([(-.6, .05, 1.5 + hop), (-1.0, -.2, 1.35 + hop), (hx, -.5, hz)], .16, O)
        sph((hx, -.55, hz), .21, L)
        tube([(.6, .05, 1.5 + hop), (.98, -.3, 1.5 + hop), (1.1, -.55, 2.0) if on else (.8, -.68, 1.1)], .16, O)
        sph((1.1, -.58, 2.05) if on else (.76, -.72, 1.05), .2, L)
        with at(hx, -.72, hz, ry=-34 if on else 0, s=.86):
            cyl((0, 0, .02), .08, .5, "#a8623a", b=.03)
            lathe([(0, -.22), (.2, -.24), (.32, -.42), (.38, -.8), (.56, -1.02), (.6, -1.06), (.5, -1.06), (0, -.9)], lambda z: YEL)
            sph((.12 if on else 0, 0, -1.08), .13, "#c98a1a")
    else:                                           # the bird
        B, L = "#3fa2f2", "#e4f4ff"
        with at(0, .2, hop):
            sph((0, 0, 1.25), (.98, .86, 1.12), B)
            sph((0, -.42, 1.02), (.68, .5, .8), L)
            sph((0, 0, 2.35), (.9, .8, .78), B)
            for n, x in enumerate((-.16, .02, .2)):
                tube([(x, 0, 3.0), (x * 1.8, .06, 3.32 - abs(x) * .4)], .09, "#2b7fd0", taper=[1.2, .5])
            for t in (-1, 1):
                eye((t * .38, -.66, 2.5), .21)
                tube([(t * .3, -.3, .3), (t * .32, -.36, .06)], .07, ORA)
                for k in (-1, 0, 1):
                    sph((t * .32 + k * .14, -.52, .07), (.07, .2, .06), ORA, (0, 0, k * -24))
            cheeks(.62, -.6, 2.2, .15)
            poly((0, -.72, 2.2), [(-.2, .02), (.2, .02), (0, .2)], .3, ORA, b=.05)
        hz = 2.12 + hop
        for t in (-1, 1):                           # wings to his whistle, or out beside him
            up = on or t < 0
            tube([(t * .8, .1, 1.7 + hop), (t * 1.16, -.3, 1.5 + hop), (t * .42, -1.05, hz - .22)] if on else [(t * .82, .1, 1.7), (t * 1.12, -.2, 1.25), (t * (.62 if t < 0 else 1.05), -.7 if t < 0 else -.2, 1.0 if t < 0 else .85)], .2, "#2b7fd0", taper=[1.3, 1, .7])
        wx, wz, r = (0, hz - .16, 0) if on else (-.55, 1.12, 0)
        with at(wx, -1.12 if on else -.95, wz, s=.95):    # a big red whistle
            cyl((.12, 0, 0), .32, .4, RD, (90, 0, 0), b=.06)
            box((-.26, 0, .18), (.78, .36, .26), RD, .06)
            box((-.06, -.02, .33), (.16, .3, .08), DARK, .02)
            cyl((.12, -.2, 0), .16, .06, "#ffffff", (90, 0, 0), b=.02)
            tor((.52, 0, .1), .11, .035, YEL, (90, 0, 0))
    if on and air:                                  # notes in the air
        for x, z, c, k in (((-1.35, 3.0, "#ff5e9c", 1.0), (1.3, 3.15, "#8c5cf0", 1.15)) if who != 1 else ((1.3, 3.0, "#ff5e9c", 1.1), (-1.5, 3.2, "#8c5cf0", .9))):
            note(x, z, c, k)


# ...and the last picture is the whole band together (the door to Your Song).
@toy(400, 420, 7, 7)
def t_band(i):
    if i < 6:
        stage((.16, -14, 3.0), (.16, 0, 1.62), 106)
        bandsman(i // 2, i % 2)
        return
    stage((.22, -20, 4.4), (.22, 0, 1.72), 108)
    for who, x, y in ((1, .02, 1.5), (0, -1.36, -.5), (2, 1.48, -.4)):
        with at(x, y, 0, s=.78):
            bandsman(who, 1, False)
    for x, z, c in ((-1.5, 3.2, "#ff5e9c"), (1.5, 3.3, "#8c5cf0")):
        sph((x, -.5, z), (.2, .13, .16), c, (0, -20, 0))
        box((x + .16, -.5, z + .32), (.07, .07, .66), c, .02)
        box((x + .28, -.5, z + .62), (.27, .07, .12), c, .03, (0, 24, 0))


@place
def p_show():
    """A little theatre: red curtains, a wooden stage, bunting and warm lamps."""
    sky("#fff2dd", "#fff2dd", power=.85)
    sun((40, 0, -30), 2.5)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    box((0, 8.6, 7), (30, .3, 26), mat("#8fbdff", .9, 0, .62), .02)     # the painted sky behind
    for x, z, r, c in ((-2.0, 7.7, .46, "#ffffff"), (2.1, 8.1, .4, "#ffffff"), (-2.5, 5.9, .32, "#ffe27a"), (2.5, 6.2, .34, "#ffe27a"), (.2, 7.0, .3, "#ffffff")):
        star((x, 8.35, z), r, mat(c, .6, 0, .7), .1)
    box((0, 0, -.3), (30, 17.6, .6), "#e2a566", .04)                  # the boards
    for k in range(12):
        box((-7.2 + k * 1.3, 0, .01), (.05, 17.6, .02), "#c98848", .004)
    box((0, -8.9, -.6), (30, .3, 1.4), "#c98848", .05)
    for t in (-1, 1):                                                 # curtains, in deep folds
        for k in range(6):
            cyl((t * (6.1 - k * .52), 5.6 - (k % 2) * .34, 7.4), .44, 15.6, "#ef5a5a" if k % 2 else "#d8404a", b=.1)
        tor((t * 4.9, 5.1, 4.2), 1.5, .13, YEL, (0, 0, 0))
        sph((t * 3.5, 4.7, 4.1), .26, YEL)
    for k in range(11):                                               # the frill along the top
        sph((-6.0 + k * 1.2, 4.9, 13.4), (.78, .5, 1.2), "#ef5a5a" if k % 2 else "#d8404a")
    box((0, 4.9, 14.3), (16, .9, 1.0), YEL, .1)
    for k in range(9):                                                # flags on a string
        x = -4.4 + k * 1.1
        poly((x, 4.2, 11.6 + .05 * x * x), [(-.42, .3), (.42, .3), (0, -.62)], .06, ["#ffd23f", "#57c06a", "#4aa3ff", "#ff8fc0"][k % 4], b=.01)
    tube([(-5, 4.24, 13.15), (-2.4, 4.24, 12.2), (0, 4.24, 11.95), (2.4, 4.24, 12.2), (5, 4.24, 13.15)], .035, "#ffffff")
    for k in range(7):                                                # lamps along the front of the stage
        sph((-4.2 + k * 1.4, -8.6, .12), .24, mat("#fff0b0", .3, .6, .9))


@place
def p_playroom():
    """A playroom: a soft wall with a window and a shelf of toys, and a floor to build on."""
    sky("#fff8ec", "#fff8ec", power=1.0)
    sun((46, 0, -36), 2.8)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    box((0, 7.4, 6), (30, .4, 24), "#d5ecff", .02)
    for k in range(13):                                               # wide pale stripes
        if k % 2:
            box((-9 + k * 1.5, 7.17, 6), (1.5, .04, 24), "#e3f3ff", .004)
    box((0, 7.05, 3.0), (30, .3, .34), "#ffffff", .06)
    with at(0, 6.8, 12.05):                                           # a shelf, up out of the way of the words
        box((0, 0, 0), (9.6, 1.0, .22), "#f0b981", .06)
        for t in (-1, 1):
            poly((t * 3.6, .1, -.1), [(-.12, 0), (.12, 0), (.12, -.7), (-.12, -.5)], .7, "#d99a5c", b=.03)
        box((-3.7, 0, .55), (.8, .7, .8), "#ff8fa3", .1)
        box((-3.0, .05, .5), (.5, .6, .7), YEL, .08)
        poly((-3.7, 0, .97), [(-.5, 0), (.5, 0), (0, .62)], .7, "#4aa3ff", b=.05)
        sph((3.6, 0, .62), .52, "#57c06a")                            # a teddy's ball and rings
        for k, c in enumerate(("#ef4a43", ORA, YEL)):
            tor((2.4, 0, .26 + k * .28), .46 - k * .1, .15, c)
        sph((2.4, 0, 1.12), .17, "#4aa3ff")
        for k, c in enumerate(("#9660e6", "#3bb765", "#ff8a1f")):      # books
            box((-1.7 + k * .28, 0, .62), (.24, .6, 1.0 - k * .08), c, .03, (0, 0, 0))
    ground("#f3c993")
    for k in range(12):
        box((-7.2 + k * 1.3, -1, .012), (.05, 16, .02), "#e2b377", .004)
    cyl((0, -2.6, .05), 4.7, .1, "#ff9dbb", b=.03, v=96)              # a round rug
    cyl((0, -2.6, .1), 3.9, .06, "#ffd3e0", b=.02, v=96)
    cyl((0, -2.6, .13), 3.1, .05, "#ffb3ca", b=.02, v=96)


# =========================== SHAPE BUILDER ==========================
# Every part of every picture is a chunky wooden block, seen by ONE straight-on
# camera, a frame each: the board lays the frames over each other, so a block
# lands exactly on its dashed outline. The last frame is the whole thing, alive.
# The numbers are scripts/town-shapes.js's own (a 200-unit page), held to it by
# tests/toys-logic.test.js.
SHP = {
    "house": [("square", 50, 92, 100, 92, "#ffb703"), ("triangle", 38, 24, 124, 70, "#e63946"), ("rectangle", 88, 130, 28, 54, "#8b5a2b")],
    "car": [("rectangle", 22, 92, 156, 52, "#2f6fe0"), ("square", 64, 50, 46, 44, "#7fb3ff"), ("circle", 38, 128, 44, 44, "#2b2b3a"), ("circle", 118, 128, 44, 44, "#2b2b3a")],
    "rocket": [("rectangle", 74, 60, 52, 100, "#e9eef5"), ("triangle", 74, 14, 52, 48, "#e63946"), ("circle", 86, 80, 28, 28, "#5ec8ff"), ("triangle", 46, 124, 30, 40, "#e63946"), ("triangle", 124, 124, 30, 40, "#e63946")],
    "robot": [("rectangle", 66, 86, 68, 104, "#9aa0a8"), ("square", 70, 22, 60, 60, "#c8ccd2"), ("circle", 80, 36, 16, 16, "#2b2b3a"), ("circle", 104, 36, 16, 16, "#2b2b3a"), ("rectangle", 40, 92, 26, 56, "#ffb703"), ("rectangle", 134, 92, 26, 56, "#ffb703")],
}
INSIDE = {("house", 2), ("car", 2), ("car", 3), ("rocket", 2), ("robot", 2), ("robot", 3)}   # these stand in front of the rest


def mix(a, b, k):
    """Colour a, k of the way to b."""
    x, y = (tuple(int(q[i:i + 2], 16) for i in (1, 3, 5)) for q in (a, b))
    return "#%02x%02x%02x" % tuple(round(u + (v - u) * k) for u, v in zip(x, y))


def flat(size=10, floor=None):
    """Straight on, from a little above, with no perspective, and the app's own light."""
    sky("#ffffff", "#ffffff", power=.95)
    sun((46, 0, -36), 3.4)
    cam((0, -20, 3.5), (0, 0, 0), 50)
    d = bpy.context.scene.camera.data
    d.type, d.ortho_scale = "ORTHO", size
    if floor is not None:
        me = bpy.data.meshes.new("floor")
        me.from_pydata([(-30, -30, floor), (30, -30, floor), (30, 30, floor), (-30, 30, floor)], [], [(0, 1, 2, 3)])
        o = bpy.data.objects.new("floor", me)
        bpy.context.collection.objects.link(o)
        o.is_shadow_catcher = True


def block(k, x, y, w, h, c, front=0, d=1.3):
    """One wooden block, its face where the outline is (x, y, w, h on the 200-unit page)."""
    X, Z, W, H = (x + w / 2 - 100) / 20, (100 - y - h / 2) / 20, w / 20, h / 20
    if front:
        d = .7
    Y = d / 2 - front * .62
    r = min(W, H)
    c = {"#e9eef5": "#cbd8f0"}.get(c, c)              # a white block still shows on a white card
    up = mix(c, "#ffffff", .2)
    m, F = min(.24, r * .15), Y - d / 2               # a raised panel inside its rim, so a block has a face
    if k == "circle":
        cyl((X, Y, Z), W / 2, d, c, (90, 0, 0), b=min(.16, r * .14), v=96)
        cyl((X, F, Z), W / 2 - m, .1, up, (90, 0, 0), b=.04, v=96)
    elif k == "triangle":
        poly((X, Y, Z), [(-W / 2, -H / 2), (W / 2, -H / 2), (0, H / 2)], d, c, b=min(.12, r * .07))
        e = math.hypot(W / 2, H)                      # the same distance in from all three sides
        q = 1 - m * (W + 2 * e) / (W * H)
        z0 = -H / 2 + m
        poly((X, F, Z), [(-W / 2 * q, z0), (W / 2 * q, z0), (0, z0 + H * q)], .1, up, b=.03)
    else:
        box((X, Y, Z), (W, d, H), c, min(.16, r * .1))
        box((X, F, Z), (W - 2 * m, .1, H - 2 * m), up, .04)


def shp(who, i):
    parts = SHP[who]
    if i < len(parts):
        flat()
        k, x, y, w, h, c = parts[i]
        block(k, x, y, w, h, c, (who, i) in INSIDE)
        return
    # finished: the same blocks together, with the light on their joins, and alive
    flat(floor=None if who == "rocket" else (100 - max(p[2] + p[4] for p in parts)) / 20 - .02)
    for n, (k, x, y, w, h, c) in enumerate(parts):
        block(k, x, y, w, h, c, (who, n) in INSIDE)
    P = lambda x, y: ((x - 100) / 20, (100 - y) / 20)
    glow = mat("#ffd23f", .3, .5, .75)
    with at(0, -.07, 0):                            # clear of the raised panels
        if who == "house":
            for x in (69, 131):                         # two lit windows, a round one in the roof, a knob, smoke
                X, Z = P(x, 118)
                box((X, -.06, Z), (1.05, .2, 1.05), "#ffffff", .06)
                box((X, -.14, Z), (.84, .12, .84), glow, .04)
                box((X, -.21, Z), (.84, .06, .08), "#ffffff", .02)
                box((X, -.21, Z), (.08, .06, .84), "#ffffff", .02)
            X, Z = P(100, 72)
            cyl((X, -.04, Z), .5, .2, "#ffffff", (90, 0, 0))
            cyl((X, -.12, Z), .38, .14, glow, (90, 0, 0))
            X, Z = P(110, 160)
            sph((X, -.68, Z), .13, YEL)
            X, Z = P(134, 44)
            box((X, .7, Z), (.8, .7, 1.7), "#c96a4a", .08)
            for k, (dx, dz, r) in enumerate(((.1, 1.1, .28), (.36, 1.5, .34), (.76, 1.86, .4))):
                sph((X + dx, .7, Z + dz), r, "#ffffff")
        elif who == "car":
            X, Z = P(87, 72)                            # someone at the wheel, lamps on, hubcaps
            box((X, -.04, Z), (1.6, .12, 1.3), mat("#d8f2ff", .1, 1, .2), .1)
            sph((X, -.14, Z - .16), (.46, .2, .46), "#ffcfa3")
            sph((X, -.12, Z + .2), (.5, .2, .24), "#ef4a43")
            for t in (-1, 1):
                sph((X + t * .16, -.34, Z - .1), (.07, .04, .1), INK)
            smile((X, -.35, Z - .28), .18, .03, drop=.4)
            for x in (60, 140):
                X, Z = P(x, 150)
                cyl((X, -.68, Z), .56, .16, "#dfe4ee", (90, 0, 0))
                cyl((X, -.76, Z), .2, .12, YEL, (90, 0, 0))
            X, Z = P(171, 108)
            sph((X, -.05, Z), (.26, .2, .36), mat("#ffe27a", .2, 1, .9))
            X, Z = P(28, 108)
            sph((X, -.05, Z), (.18, .16, .28), mat("#ff5a4a", .2, 1, 1.0))
            X, Z = P(120, 114)
            box((X, -.03, Z), (.6, .1, .14), "#ffffff", .04)
        elif who == "rocket":
            X, Z = P(100, 94)                           # a face at the window, a stripe, fire
            tor((X, -.6, Z), .74, .13, YEL, (90, 0, 0))
            for t in (-1, 1):
                sph((X + t * .24, -.66, Z + .08), (.13, .05, .17), "#ffffff")
                sph((X + t * .22, -.72, Z + .06), (.07, .04, .1), INK)
            smile((X, -.68, Z - .18), .32, .04, drop=.5)
            X, Z = P(100, 134)
            box((X, -.02, Z), (2.62, .1, .34), "#e63946", .03)
            for n, (r, h, c) in enumerate(((.82, 1.5, mat("#ff7a1a", .4, 0, 1.0)), (.5, 1.1, mat("#ffe04a", .4, 0, 1.8)))):
                X, Z = P(100, 160)
                lathe([(0, -h), (r * .5, -h * .62), (r, -h * .2), (r * .8, 0), (0, 0)], lambda z, c=c: c, p=(X, .5 - n * .35, Z))
        else:
            for x in (88, 112):                         # its eyes light up, it smiles, buttons, hands and a bobble
                X, Z = P(x, 44)
                cyl((X, -.67, Z), .28, .1, mat("#7df0ff", .2, .5, 1.8), (90, 0, 0))
                sph((X - .1, -.76, Z + .1), .07, "#ffffff")
            X, Z = P(100, 66)
            smile((X, -.04, Z), .8, .07, "#2b2b3a", drop=.5)
            X, Z = P(100, 22)
            cyl((X, .65, Z + .3), .07, .6, STEEL)
            sph((X, .65, Z + .72), .24, mat("#ff5e5e", .2, 1, 1.2))
            X, Z = P(100, 116)
            box((X, -.04, Z), (2.2, .14, 1.2), "#dfe4ee", .08)
            for k, c in enumerate(("#ef4a43", YEL, "#3bb765")):
                cyl((X - .62 + k * .62, -.16, Z), .2, .14, mat(c, .2, 1, .5), (90, 0, 0))
            for x in (53, 147):
                X, Z = P(x, 154)
                sph((X, .5, Z), .42, "#dfe4ee")
            for x in (84, 116):
                X, Z = P(x, 187)
                box((X, .4, Z), (1.2, 1.5, .4), "#5a6078", .1)


@toy(640, 640, 4, 4)
def t_shp_house(i):
    shp("house", i)


@toy(640, 640, 5, 4)
def t_shp_car(i):
    shp("car", i)


@toy(640, 640, 6, 4)
def t_shp_rocket(i):
    shp("rocket", i)


@toy(640, 640, 7, 4)
def t_shp_robot(i):
    shp("robot", i)


# The pieces in his tray: each kind (a rectangle lying down and standing up) in
# every colour a part can be, because a piece always wears its part's colour.
SHPC = ["#ffb703", "#e63946", "#8b5a2b", "#2f6fe0", "#7fb3ff", "#2b2b3a", "#e9eef5", "#5ec8ff", "#9aa0a8", "#c8ccd2"]
SHPK = [("circle", 10, 10, 80, 80), ("square", 12, 12, 76, 76), ("triangle", 8, 12, 84, 74), ("rectangle", 6, 28, 88, 44), ("rectangle", 28, 6, 44, 88)]


@toy(240, 240, 50, 10)
def t_shp_tray(i):
    flat(5.4)
    k, x, y, w, h = SHPK[i // 10]
    block(k, x + 50, y + 50, w, h, SHPC[i % 10], d=1.1)


# ============================ MARBLE RUN ============================
# A ramp down to the left, a chute, a ramp to the right; the marble; the bucket,
# waiting, and with the marble in it.
@toy(320, 320, 6, 6)
def t_run(i):
    W, D = "#e9b877", "#b97a45"
    if i < 3:
        flat(5.2)
        if i == 1:
            for t in (-1, 1):
                box((t * .98, .1, 0), (.34, 1.5, 4.7), W, .1)
                for z in (-1.9, 1.9):
                    box((t * .98, -.02, z), (.46, 1.62, .34), D, .08)
            box((0, .72, 0), (1.7, .12, 4.5), "#fbe3bd", .04)
            for z in (1.2, 0, -1.2):                 # which way it goes
                poly((0, .62, z), [(-.42, .22), (0, -.12), (.42, .22), (.42, -.06), (0, -.42), (-.42, -.06)], .06, ORA, b=.01)
        else:
            t = -1 if i == 0 else 1                  # it runs down toward t
            with at(0, 0, 0, ry=t * 38):
                box((0, .1, -.2), (5.0, 1.5, .34), W, .1)
                for y in (-.62, .82):
                    box((0, y, .08), (5.0, .2, .56), D, .07)
                for x in (-1.3, 0, 1.3):
                    poly((x, -.74, .08), [(u * t, v) for u, v in ((-.06, .22), (.2, 0), (-.06, -.22), (-.3, -.22), (-.04, 0), (-.3, .22))][::-t], .08, YEL, b=.01)
            for x, z in ((t * -1.5, .55), (t * 1.2, -1.55)):
                cyl((x, .5, z - .5), .13, 1.0 if z > 0 else .9, D)
    elif i == 3:
        flat(2.5)
        sph((0, 0, 0), 1.12, mat("#4ab4ff", .04, 1, .12))
        for k in range(3):                           # a cat's eye swirl
            a = k * 2.094
            tube([(1.1 * math.sin(t * .5 + a) * math.sin(.35 + t * .35), -1.1 * math.cos(t * .5 + a) * math.sin(.35 + t * .35), 1.1 * math.cos(.35 + t * .35)) for t in range(7)], .1, "#ffffff" if k % 2 else "#ffe04a", taper=[.4, 1, 1.2, 1.2, 1, .7, .3])
        sph((-.42, -.86, .5), (.22, .1, .16), mat("#ffffff", .1, 0, 1.4))
    else:
        flat(5.0, floor=-2.1)
        lathe([(0, -2.05), (1.22, -2.05), (1.32, -1.95), (1.78, 1.2), (1.86, 1.28), (1.7, 1.3), (1.24, -1.8), (0, -1.85)], lambda z: "#ef5a5a")
        tor((0, 0, 1.24), 1.78, .13, "#ffffff")
        tor((0, 0, -.35), 1.56, .1, "#ffffff")
        tube([(1.8 * math.cos(a), -.1 - .55 * math.sin(a), 1.15 + 1.0 * math.sin(a)) for a in [math.pi * k / 12 for k in range(13)]], .075, STEEL)
        for t in (-1, 1):
            sph((t * 1.84, -.1, 1.15), .19, STEEL)
            sph((t * .5, -1.62, .35), (.22, .1, .28), "#ffffff")
            sph((t * .47, -1.72, .33 if i == 4 else .4), (.12, .06, .16), INK)
        if i == 4:
            smile((0, -1.66, -.02), .5, .06, drop=.45)
        else:                                        # plink: it is in, and he is delighted
            sph((0, -1.6, -.02), (.46, .12, .3), "#7c2436")
            sph((0, -1.68, -.16), (.28, .08, .13), "#ff8fa3")
            sph((0, -.55, 1.55), .62, mat("#4ab4ff", .04, 1, .12))
            sph((-.22, -1.05, 1.82), (.13, .06, .1), mat("#ffffff", .1, 0, 1.4))
            for k, (x, z) in enumerate(((-1.75, 2.0), (1.75, 2.05), (-1.0, 2.35), (1.05, 2.3))):
                star((x, -.6, z), .26, YEL if k % 2 else "#ff9dbb", .1)


# ============================ TRAIN YARD ============================
# Track seen from straight above, under a light from straight above: the tiles
# TURN, so nothing in them may have a side the light comes from.
# 0 straight, 1 curve, 2 and 3 the same bolted down, 4 a rock in the way.
@toy(260, 260, 5, 5, True)
def t_track(i):
    sky("#ffffff", "#ffffff", power=.62)
    sun((0, 0, 0), 1.7)
    cam((0, 0, 20), (0, 0, 0), 50)
    bpy.context.scene.camera.rotation_euler = (0, 0, 0)
    c = bpy.context.scene.camera.data
    c.type, c.ortho_scale = "ORTHO", 4
    fast = i in (2, 3)
    ground("#8fd46f" if not fast else "#aab49c")
    q = random.Random(11 + i)
    for k in range(60):
        x, y = q.uniform(-2, 2), q.uniform(-2, 2)
        sph((x, y, 0), (q.uniform(.08, .26), q.uniform(.08, .26), .05), q.choice(["#7fc862", "#9de07f"] if not fast else ["#9ba58c", "#b9c2ab"]), seg=14)
    if i == 4:
        for x, y, r, col, sd in ((-.35, .2, 1.05, "#a3a8b6", 3), (.75, -.6, .72, "#b9b3aa", 8), (.6, .85, .5, "#8b94a8", 5), (-1.1, -.9, .42, "#c1bdb6", 11)):
            stone((x, y, .3), r, col, sd, rot=sd * 20)
        return
    curve = i % 2 == 1
    # a point on the line, u from 0 to 1, d to its side; the ends meet the edges square on
    def at_(u, d):
        if not curve:
            return (d, 2 - 4 * u, 0)
        t = math.pi - u * math.pi / 2           # round the corner at (2, 2)
        t = math.pi + u * math.pi / 2
        r = 2 + d
        return (2 + r * math.cos(t), 2 + r * math.sin(t), math.degrees(t))
    L = 4 if not curve else math.pi
    for k in range(150):                        # ballast
        x, y, _ = at_(q.random(), q.uniform(-.98, .98))
        sph((x, y, .02), (q.uniform(.08, .16), q.uniform(.08, .16), .06), q.choice(["#d9cfc0", "#c6bbaa", "#e6dfd3"]), seg=12)
    n = 7 if not curve else 6
    for k in range(n):                          # sleepers
        x, y, a = at_((k + .5) / n, 0)
        box((x, y, .12), (1.62, .3, .14), "#9a663c", .05, (0, 0, a))
    for d in (-.5, .5):                         # rails
        pts = [at_(u / 24, d) for u in range(-1, 26)]
        for (x0, y0, _), (x1, y1, _) in zip(pts, pts[1:]):
            l = math.hypot(x1 - x0, y1 - y0)
            box(((x0 + x1) / 2, (y0 + y1) / 2, .27), (round(l + .04, 3), .17, .16), "#5f6577", .02, (0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))))
            box(((x0 + x1) / 2, (y0 + y1) / 2, .36), (round(l + .04, 3), .09, .03), "#e6eaf2", .01, (0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))))
    if fast:                                    # four big bolts: this one will not turn
        for x in (-1.6, 1.6):
            for y in (-1.6, 1.6):
                if curve and x > 0 and y > 0:
                    continue
                cyl((x, y, .16), .3, .3, "#6a7080", v=6, b=.05)
                cyl((x, y, .34), .15, .06, "#c3c9d6", b=.02)


# Where the trains are going, who is waiting at the farm stops, and the coal.
@toy(220, 220, 16, 4)
def t_stops(i):
    if i in (12, 13):                               # a cow and a sheep, face on: tiny on their hay bale
        stage((0, -15, 2.4), (0, 0, 1.45), 128)
        if i == 12:
            sph((0, 0, 1.6), (1.12, .95, 1.1), "#ffffff")
            sph((.7, -.4, 2.24), (.46, .42, .42), "#3a3a48")
            sph((0, -.72, .98), (.86, .5, .56), "#ffb6c6")
            for t in (-1, 1):
                sph((t * .3, -1.18, 1.05), (.1, .06, .14), "#c96a80", seg=16)
                eye((t * .42, -.88, 1.86), .2, white=False)
                sph((t * 1.3, .1, 1.95), (.42, .16, .24), "#3a3a48" if t > 0 else "#ffffff", (0, t * -18, 0))
                tube([(t * .5, 0, 2.5), (t * .74, 0, 2.86), (t * .62, 0, 3.08)], .12, "#f1dfb2", taper=[1.2, 1, .5])
        else:
            for k in range(15):
                a = k * 2 * math.pi / 15
                sph((1.12 * math.cos(a), .25, 1.6 + 1.1 * math.sin(a)), .46, "#ffffff", seg=24)
            sph((0, .3, 1.6), (1.2, .8, 1.2), "#ffffff")
            sph((0, -.42, 1.4), (.72, .6, .86), "#4a4454")
            for k in (-.42, 0, .42):
                sph((k, -.5, 2.24), (.36, .3, .32), "#ffffff", seg=24)
            for t in (-1, 1):
                sph((t * .28, -.95, 1.6), (.2, .1, .23), "#ffffff", seg=24)
                sph((t * .25, -1.04, 1.58), (.1, .06, .13), INK, seg=20)
                sph((t * .98, -.3, 1.62), (.36, .14, .2), "#4a4454", (0, t * 24, 0))
            smile((0, -1.0, 1.02), .16, .045, "#ffffff")
        return
    stage((-3, -15, 6.4), (0, 0, 1.35), 112)
    if i == 14:                                     # a pile of logs, for the fire box
        for x, z in ((-1.1, .5), (0, .5), (1.1, .5), (-.55, 1.42), (.55, 1.42), (0, 2.34)):
            cyl((x, 0, z), .52, 2.2, "#9c6236", (90, 0, 0), b=.05)
            cyl((x, -1.1, z), .42, .06, "#f0cf9c", (90, 0, 0), b=.02)
            tor((x, -1.13, z), .24, .025, "#c99a62", (90, 0, 0))
        return
    if i == 15:                                     # an open book, for the words level
        with at(0, -.2, .9, rx=52):
            box((0, 0, -.12), (4.0, 2.7, .16), "#e8504a", .07)
            for t in (-1, 1):
                box((t * .95, 0, .04), (1.84, 2.44, .2), "#fffdf5", .06, (0, t * -7, 0))
            sph((-.95, .35, .24), (.46, .46, .06), "#ffc21f")
            for k in range(8):
                a = k * math.pi / 4
                box((-.95 + .68 * math.cos(a), .35 + .68 * math.sin(a), .22), (.26, .09, .05), "#ff9f1f", .02, (0, 0, math.degrees(a)))
            for k, w in enumerate((1.2, 1.2, .8)):
                box((.98 - (1.2 - w) / 2, .55 - k * .5, .22), (w, .17, .05), "#8a93ad", .03)
        return
    cyl((0, 0, .1), 2.15, .2, {3: "#ffe09a", 6: "#cfd4de", 9: "#cfd4de"}.get(i, "#98d977"), b=.08, v=64)
    if i == 0:                                      # the park
        tree((-1.0, .5, .2), .78)
        tree((1.0, .7, .2), .92, "#6cc56b")
        sph((.35, -.75, .2), (.95, .55, .06), "#6cc8f2")
        for x, y, c in ((-1.2, -.8, "#ff8fb4"), (-.75, -1.2, "#ffd23f"), (1.45, -.5, "#ffffff")):
            sph((x, y, .36), .15, c, seg=20)
    elif i == 1:                                    # the castle
        W_, R_ = "#e8e4f2", "#7a5fd0"
        box((0, .2, .95), (2.0, .7, 1.5), W_, .05)
        for x in (-1.15, 1.15):
            cyl((x, 0, 1.15), .5, 1.9, W_, b=.04)
            cyl((x, 0, 2.6), .68, 1.0, R_, r2=.02, b=.03)
        cyl((0, .4, 1.7), .55, 2.2, W_, b=.04)
        cyl((0, .4, 3.3), .74, 1.1, "#ff7aa8", r2=.02, b=.03)
        for x in (-.8, -.27, .27, .8):
            box((x, -.05, 1.82), (.3, .3, .3), W_, .04)
        box((0, -.18, .6), (.62, .12, .8), "#8a5c3a", .06)
        cyl((0, -.18, 1.0), .31, .12, "#8a5c3a", (90, 0, 0), b=.02)
        for x in (-1.15, 1.15):
            box((x, -.5, 1.5), (.2, .08, .36), "#5d5a78", .03)
    elif i == 2:                                    # the fair: a big wheel
        for t in (-1, 1):
            tube([(t * 1.0, .1, .2), (0, .1, 1.95)], .1, "#8a7bff")
        tor((0, 0, 1.95), 1.3, .09, "#ff6b8f", (90, 0, 0))
        for k in range(8):
            a = k * math.pi / 4 + .2
            tube([(0, 0, 1.95), (1.3 * math.cos(a), 0, 1.95 + 1.3 * math.sin(a))], .045, "#ffffff")
            sph((1.3 * math.cos(a), -.1, 1.95 + 1.3 * math.sin(a)), .28, ["#ffd23f", "#5ec8ff", "#7be08a", "#ff9f43"][k % 4], seg=24)
        sph((0, -.1, 1.95), .24, "#ffd23f")
    elif i == 3:                                    # the beach
        sph((.4, -1.0, .2), (1.5, .8, .07), "#5cc4f0")
        cyl((-.5, .5, 1.3), .07, 2.3, "#ffffff")
        for k in range(8):
            a0, a1 = k * math.pi / 4, (k + 1) * math.pi / 4
            mesh([(-.5, .5, 2.85)] + [(-.5 + 1.35 * math.cos(a0 + (a1 - a0) * j / 5), .5 + 1.35 * math.sin(a0 + (a1 - a0) * j / 5), 2.1) for j in range(6)], [(0, j, j + 1) for j in range(1, 6)], "#ff5d5d" if k % 2 else "#ffffff", smooth=False)
        sph((-.5, .5, 2.9), .1, "#ffd23f", seg=16)
        sph((1.15, .2, .62), .44, "#ffd23f")
        tor((1.15, .2, .62), .43, .05, "#ff6b8f", (70, 30, 0))
    elif i == 4:                                    # the mountain
        for x, y, r, h in ((-.9, .5, 1.15, 2.1), (.95, .4, 1.1, 1.8), (.05, -.1, 1.4, 2.95)):
            cyl((x, y, .2 + h / 2), r, h, "#8c93ae", r2=.05, b=.03, v=9)
            cyl((x, y, .23 + h * .83), r * .44, h * .38, "#ffffff", r2=.06, b=.03, v=9)
        pine((-1.4, -.8, .2), .42)
        pine((1.45, -.7, .2), .36)
    elif i == 5:                                    # the school
        box((0, .3, .95), (3.2, 1.1, 1.5), "#f0795f", .05)
        poly((0, .9, 1.7), [(-1.75, 0), (1.75, 0), (1.2, .55), (-1.2, .55)], 1.4, "#6f7a99", b=.05)
        box((0, .1, 1.5), (1.0, 1.3, 2.6), "#ffe9c7", .05)
        poly((0, .78, 2.8), [(-.68, 0), (.68, 0), (0, .7)], 1.5, "#6f7a99", b=.05)
        cyl((0, -.58, 2.2), .3, .08, "#ffffff", (90, 0, 0))
        tor((0, -.6, 2.2), .3, .045, DARK, (90, 0, 0))
        box((0, -.58, .7), (.5, .08, .95), "#3b86ef", .04)
        for x in (-1.2, -.75, .75, 1.2):
            box((x, -.28, 1.05), (.3, .08, .5), GLASS(), .04)
    elif i == 6:                                    # the factory
        box((.2, .2, .85), (3.0, 1.3, 1.3), "#dfa36a", .05)
        for x in (-.85, .15, 1.15):
            poly((x, .85, 1.5), [(-.5, 0), (.5, 0), (-.5, .62)], 1.3, "#8d97b5", b=.04)
        for x, h in ((-1.35, 2.6), (-.7, 2.2)):
            cyl((x, .75, h / 2 + .2), .25, h, "#e8604e", r2=.2)
            cyl((x, .75, h + .06), .23, .2, "#ffffff")
        for x, z, r in ((-1.35, 3.1, .26), (-1.1, 3.42, .32), (-.7, 2.7, .22)):
            sph((x, .75, z), r, mat("#ffffff", .9, 0, .4), seg=24)
        for x in (-.7, .1, .9):
            box((x, -.48, .95), (.46, .08, .42), mat("#fff0a8", .3, .5, .6), .04)
    elif i == 7:                                    # the farm
        box((-.3, .3, .95), (2.2, 1.3, 1.5), "#e04a42", .05)
        poly((-.3, 1.05, 1.68), [(-1.28, 0), (1.28, 0), (.8, .75), (0, 1.15), (-.8, .75)], 1.5, "#8d5b44", b=.05)
        box((-.3, -.38, .7), (.95, .08, 1.0), "#ffffff", .03)
        box((-.3, -.42, .7), (.78, .08, .84), "#c23a34", .02)
        for r in (38, -38):
            box((-.3, -.47, .7), (1.05, .05, .1), "#ffffff", .02, (0, r, 0))
        box((-.3, -.38, 1.85), (.42, .08, .4), "#ffffff", .03)
        cyl((1.35, .4, 1.25), .5, 2.1, "#dfe3ec", b=.05)
        sph((1.35, .4, 2.3), (.52, .52, .42), "#aab3c8")
    elif i == 8:                                    # the stadium
        lathe([(1.35, .2), (1.95, .75), (2.0, 1.3), (1.88, 1.3), (1.2, .45)], lambda z: "#5b8df0" if z < .8 else "#ffffff")
        cyl((0, 0, .42), 1.3, .1, "#57c263", b=.03, v=48)
        for x in (-.5, 0, .5):
            box((x, 0, .49), (.06, 1.5, .02), "#ffffff", .005)
        for a, c in ((20, "#ff6b8f"), (90, "#ffd23f"), (160, "#7be08a")):
            x, y = 1.9 * math.cos(math.radians(a)), 1.9 * math.sin(math.radians(a))
            cyl((x, y, 1.85), .05, 1.2, "#ffffff")
            poly((x + .02, y, 2.05), [(0, 0), (.62, .19), (0, .38)], .06, c, b=.01)
    elif i == 9:                                    # the city
        for x, y, w, h, c in ((-1.15, .3, .9, 2.0, "#5ec8ff"), (-.2, .5, .95, 3.2, "#8a7bff"), (.85, .4, .9, 2.5, "#ff9f6b"), (.35, -.7, .8, 1.3, "#7be0b0"), (-.75, -.75, .75, .95, "#ffd86b")):
            box((x, y, .2 + h / 2), (w, .8, h), c, .05)
            for z in range(int(h / .42)):
                for d in (-.22, .22):
                    box((x + d * w, y - .41, .5 + z * .42), (.17, .05, .2), mat("#fffbe0", .3, .5, .5), .02)
    elif i == 10:                                   # the fun park: a loop
        loop = [(-2.0, 0, 1.7), (-1.3, 0, .55), (-.4, -.05, .42), (.45, -.1, .95), (.75, 0, 1.75), (.3, .1, 2.6), (-.4, .15, 2.75), (-.95, .2, 2.1), (-.65, .25, 1.0), (.2, .3, .5), (1.2, .3, .9), (1.95, .3, 1.9)]
        for d in (-.14, .14):
            tube([(x, y + d, z) for x, y, z in loop], .07, "#ff5d7a")
        for x, z in ((-1.75, 1.25), (1.65, 1.35), (.75, 1.6), (-.92, 2.0)):
            cyl((x, .35, z / 2 + .1), .05, z, "#ffffff")
        box((-1.45, 0, 1.12), (.72, .52, .36), "#ffd23f", .1, (0, 50, 0))
        for d in (-.12, .16):
            sph((-1.5 + d * .7, -.05, 1.42 - d * .8), .17, "#ffd9b8", seg=20)
    else:                                           # the camp
        poly((-.35, 1.0, .2), [(-1.25, 0), (1.25, 0), (0, 1.75)], 1.9, "#ff9f43", b=.05)
        poly((-.35, -.02, .2), [(-.42, 0), (.42, 0), (0, 1.05)], .1, "#7a4a22", b=.02)
        pine((1.45, .7, .2), .72)
        for r in (30, -30):
            cyl((1.1, -.95, .36), .11, .95, "#8a5a34", (90, 0, 90 + r))
        for r, h, c in ((.3, .85, "#ff8a1f"), (.18, .55, "#ffe25a")):
            lathe([(0, 0), (r, .12), (r * .9, h * .35), (0, h)], lambda z: mat(c, .5, 0, .7), (1.1, -.95 - (.05 if r < .2 else 0), .42))


# The steam train, the fast train, and the station.
@toy(360, 320, 3, 3)
def t_trains(i):
    stage((-2.2, -15, 4.8), (0, 0, 1.5), 108)
    if i == 2:
        box((0, .2, .14), (4.4, 2.2, .28), "#dfe3ec", .06)
        box((0, .5, 1.1), (3.2, 1.3, 1.7), "#ffe1b0", .08)
        poly((0, 1.5, 1.9), [(-2.0, 0), (2.0, 0), (1.3, .8), (-1.3, .8)], 2.0, "#ef6a5a", b=.06)
        cyl((0, -.52, 2.36), .42, .12, "#ffffff", (90, 0, 0))
        tor((0, -.55, 2.36), .42, .06, DARK, (90, 0, 0))
        box((0, -.62, 2.48), (.06, .05, .26), DARK, .01)
        box((.09, -.62, 2.36), (.2, .05, .06), DARK, .01)
        box((0, -.18, .72), (.62, .1, .95), "#8a5c3a", .05)
        for x in (-1.0, 1.0):
            box((x, -.18, 1.1), (.62, .1, .62), GLASS(), .05)
        for x in (-1.9, 1.9):
            cyl((x, -.7, .9), .06, 1.4, DARK)
            sph((x, -.7, 1.7), .17, mat("#fff3c0", .3, .6, .8))
        return
    with at(0, 0, 0, rz=16):
        for x in (-1.1, 0, 1.1):
            for s in (-1, 1):
                cyl((x, s * .74, .46), .46, .2, DARK, (90, 0, 0), b=.05)
                cyl((x, s * .85, .46), .26, .08, "#ffd54a", (90, 0, 0), b=.03)
        if i == 0:
            R_, D_ = "#ef4a43", "#b52a28"
            box((0, 0, .72), (3.6, 1.3, .34), DARK, .08)
            cyl((-.55, 0, 1.45), .72, 2.3, R_, (0, 90, 0), b=.1)
            for x in (-1.2, -.2):
                cyl((x, 0, 1.45), .75, .14, "#ffd54a", (0, 90, 0), b=.03)
            box((1.2, 0, 1.75), (1.25, 1.5, 1.8), R_, .12)
            box((1.2, 0, 2.72), (1.6, 1.8, .18), D_, .08)
            box((1.2, -.77, 2.05), (.74, .06, .66), GLASS(), .08)
            cyl((-1.15, 0, 2.4), .22, .8, DARK, r2=.36)
            sph((-.35, 0, 2.2), (.28, .28, .24), "#ffd54a")
            for k, (x, z, r) in enumerate(((-1.05, 3.05, .26), (-.72, 3.32, .32), (-.25, 3.5, .26))):
                sph((x, 0, z), r, mat("#ffffff", .9, 0, .5))
            X = -1.72
            box((-1.95, 0, .5), (.3, 1.5, .44), "#ffd54a", .1)
        else:
            B_ = "#3b86ef"
            sph((-.5, 0, 1.4), (1.85, .85, .92), "#ffffff")
            box((.85, 0, 1.4), (2.4, 1.62, 1.72), "#ffffff", .4)
            box((.4, 0, .95), (3.4, 1.7, .5), B_, .16)
            box((.9, 0, 2.28), (2.0, 1.1, .14), B_, .06)
            for x in (.35, 1.05, 1.75):
                box((x, -.81, 1.65), (.48, .06, .5), GLASS(), .1)
            X = -2.2
        # his face, on the front
        for s in (-1, 1):
            y = s * .3
            xx = X if i == 0 else -2.17
            sph((xx, y, 1.6), (.1, .2, .25), "#ffffff" if i == 0 else "#dff3ff")
            sph((xx - .07, y - .04, 1.59), (.05, .11, .15), INK)
            sph((xx - .11, y + .01, 1.66), .045, mat("#ffffff", emit=1.4))
        tube([(X if i == 0 else -2.2, -.26, 1.2), (X - .06 if i == 0 else -2.28, 0, 1.06), (X if i == 0 else -2.2, .26, 1.2)], .05, INK)


@place
def p_plot():
    """The puppy's garden, seen from a little higher: the lawn starts further up
    the picture, so his beds and his carrots stand on grass, not on the fence."""
    A.p_garden()
    bpy.context.scene.camera.data.shift_y -= .15


@place
def p_yard():
    sky("#a9dcff", "#fff3dc", mid="#d8f0ff")
    sun((46, 0, -36), 3.3)
    cam((0, -16, 6.8), (0, 0, 4.9), 42)
    ground("#b9e59f")
    hill((-6.4, 10, -.6), (5.6, 3.5, 3.6), "#9fdc86")
    hill((6.6, 13, -.6), (7, 3.5, 4.2), "#b5e8a0")
    hill((0, 19, -.6), (8, 3, 3.8), "#c5eeb2")
    far("#d3f3c6", "#def6d3")
    # a signal, a water tower and trees, all off to the sides
    with at(-3.7, 4.6, 0, s=.9):
        cyl((0, 0, 1.6), .1, 3.2, "#5a6078")
        box((0, -.05, 3.4), (.7, .4, 1.5), DARK, .12)
        for z, c in ((3.8, "#ef4a43"), (3.05, "#57d06a")):
            sph((0, -.26, z), (.22, .1, .22), mat(c, .2, 1, 1.0))
    with at(4.3, 7.8, 0):
        for x in (-.6, .6):
            for y in (-.5, .5):
                box((x, y, 1.2), (.16, .16, 2.4), "#a8714a", .03)
        cyl((0, 0, 3.1), 1.0, 1.5, "#ef8a6a")
        cyl((0, 0, 4.15), 1.15, .7, "#d9604a", r2=.1)
    for x, y, k in ((-5.0, 3.4, 1), (5.1, 2.8, 2)):
        tree((x, y, 0), 1.05, "#6cc65a", seed=k)
    scatter(46, (-7, 7), (-9, 8), lambda p, k: grass(p, k.uniform(.8, 1.3), "#8bcf74"), seed=5)
    for k in range(14):
        a = A.J.R.uniform(-6, 6)
        flower((a, A.J.R.uniform(-8, 6), 0), ["#ff9fc6", "#ffd54a", "#ffffff"][k % 3], .8, "#ffb21f" if k % 3 == 2 else "#fff3b0")
    sky_clouds()


if __name__ == "__main__":
    A.main()
