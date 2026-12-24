#!/usr/bin/env python3.11
"""The covers: a picture for every world on the front door, for each of the New
Worlds, and for every box on the Game Night shelf. The same workshop as
tools/toy-art.py and tools/town-art.py:

    python3 tools/cover-art.py games --only 3,8 --draft --out /tmp/look
    python3 tools/cover-art.py front hub games --out assets/toys
"""
import importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("town_art", os.path.join(HERE, "town-art.py"))
W = importlib.util.module_from_spec(_s)
_s.loader.exec_module(W)
A = W.A
A.TOYS.clear()
A.PLACES.clear()
bpy = A.bpy
for _n in ("mat sph box cyl tor tube lathe poly star heart eye smile cheeks cloud tree pine flower grass "
           "scatter wheel cam at INK toy stage mesh stone baby").split():
    globals()[_n] = getattr(A, _n)
for _n in "berry mushroom pleated person cab limb limb_y YEL ORA DARK STEEL GLASS".split():
    globals()[_n] = getattr(W, _n)

RED, BLU, GRN, GLD, PUR, PNK, WHT = "#ef4a43", "#3b86ef", "#3bb765", "#ffc928", "#9660e6", "#ff7ac0", "#ffffff"


def words(s, p, size, c, d=.1, rot=(90, 0, 0)):
    """Letters or numbers you could pick up."""
    cu = bpy.data.curves.new("t", "FONT")
    cu.body = s
    cu.size = size
    cu.extrude = d / 2
    cu.offset = (.0 if "4" in s else .02) * size  # a little bolder than the plain face (a bolder 4 shuts its own hole)
    cu.bevel_depth = .012 * size
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.materials.append(A.J._m(c))
    o = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(o)
    o.location = p
    o.rotation_euler = [math.radians(a) for a in rot]
    if A.J.CUR:
        o.parent = A.J.CUR
    return o


PIPS = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)],
        5: [(-1, -1), (-1, 1), (1, -1), (1, 1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}


def die(p, s, front, top, side, c=WHT, pip=INK, rz=-24, rx=0):
    """A die: s is its width; the three numbers are the faces he can see."""
    with at(*p, s=s, rz=rz, rx=rx):
        box((0, 0, 0), (1, 1, 1), c, .16)
        for a, b in PIPS[front]:
            sph((a * .25, -.5, b * .25), (.085, .03, .085), pip, seg=20)
        for a, b in PIPS[top]:
            sph((a * .25, b * .25, .5), (.085, .085, .03), pip, seg=20)
        for a, b in PIPS[side]:
            sph((-.5 if rz > 0 else .5, a * .25, b * .25), (.03, .085, .085), pip, seg=20)


def card(p, s, c=WHT, rz=0, ry=0, rx=0, back=None):
    """A playing card, standing up. Draw on it in the group it returns."""
    g = at(*p, s=s, ry=ry, rz=rz, rx=rx)
    with g:
        box((0, 0, 0), (1.5, .08, 2.1), c, .14)
        if back:
            box((0, -.045, 0), (1.26, .03, 1.86), back, .1)
    return at(*p, s=s, ry=ry, rz=rz, rx=rx)


def look(c=0.0, z=1.2, lens=112, floor=True, y=3.2):
    stage((c, -14, y), (c, 0, z), lens, floor=floor)


def fit(room=.05):
    """Fill the frame: measure what is really there through the camera, then
    lengthen the lens and slide the frame until it sits in the middle, `room`
    from the nearest edge. The floor and its shadow do not count."""
    from bpy_extras.object_utils import world_to_camera_view
    s = bpy.context.scene
    s.render.resolution_x = s.render.resolution_y = 300
    bpy.context.view_layer.update()
    o = s.camera
    us, vs = [], []
    for m in s.objects:
        if m.type not in ("MESH", "CURVE", "FONT") or m.name.startswith("floor"):
            continue
        pts = [v.co for v in m.data.vertices][::max(1, len(m.data.vertices) // 400)] if m.type == "MESH" else m.bound_box
        for p in pts:
            q = world_to_camera_view(s, o, m.matrix_world @ A.Vector(p))
            us.append(q.x)
            vs.append(q.y)
    a, b, c, d = min(us), max(us), min(vs), max(vs)
    k = (1 - 2 * room) / max(b - a, d - c)
    o.data.lens *= k
    o.data.shift_x += ((a + b) / 2 - .5) * k
    o.data.shift_y += ((c + d) / 2 - .5) * k


def gobble_face(z=1.2, r=1.3):
    """Gobble: a round mouth in the ground with two googly eyes."""
    cyl((0, 0, .06), r * 1.32, .12, "#8fdc7a", b=.05, v=72)
    tor((0, 0, .13), r * .98, .12, "#5b3fd0")
    cyl((0, 0, .13), r * .92, .04, "#1d1638", b=.01, v=64)
    for s in (-1, 1):
        sph((s * .5, r * .62, z), (.5, .46, .56), WHT)
        sph((s * .5 + .06, r * .62 - .4, z - .04), (.24, .14, .28), INK)
        sph((s * .5 + .16, r * .62 - .53, z + .1), .08, mat(WHT, emit=1.4))


def shuttle(p, s=1, c=RED, tilt=0):
    with at(*p, s=s, ry=tilt):
        lathe([(.36, -1.0), (.52, -.5), (.56, .1), (.44, .8), (.2, 1.3), (0, 1.5)], lambda z: WHT if z < .72 else c)
        for k in range(3):
            with at(0, 0, 0, rz=k * 120 - 90):
                poly((.42, .06, -.5), [(0, .5), (.62, -.5), (.62, -.86), (0, -.34)], .12, c, b=.04)
        cyl((0, -.5, .28), .24, .1, "#5a6078", (90, 0, 0))
        cyl((0, -.55, .28), .18, .08, GLASS(), (90, 0, 0))
        for r, l, k in ((.26, .8, "#ffb21f"), (.15, .5, "#fff3b0")):
            cyl((0, 0, -1.0 - l / 2), r, l, mat(k, .5, 0, 1.2), (180, 0, 0), r2=.02, b=.01)


def moon(p, r, c="#d8dce8"):
    sph(p, r, c, seg=64)
    q = random.Random(4)
    for _ in range(9):
        t, f = q.uniform(3.3, 6.1), q.uniform(-.7, 1.2)
        k = q.uniform(.14, .28) * r
        sph((p[0] + r * .97 * math.cos(t) * math.cos(f), p[1] + r * .97 * math.sin(t) * math.cos(f), p[2] + r * .97 * math.sin(f)), (k, k * .6, k), "#b6bccd", seg=20)


def pet(c, belly, ears=None, z=0, s=1):
    """A sitting animal: body, belly, head, a face. ears() adds what makes it itself."""
    with at(0, 0, z, s=s):
        sph((0, .1, .95), (.95, .85, 1.0), c)
        sph((0, -.42, .9), (.62, .42, .78), belly)
        sph((0, -.05, 2.15), (.98, .88, .84), c)
        for t in (-1, 1):
            eye((t * .36, -.86, 2.3), .15, white=False)
            sph((t * .62, -.6, .2), (.34, .46, .22), c)
        cheeks(.62, -.7, 2.0, .13)
        if ears:
            ears()


def tile3(cs, p=(0, 0, 1.3), w=.86):
    for k, c in enumerate(cs):
        if c:
            box((p[0] + (k % 3 - 1) * w, p[1], p[2] + (1 - k // 3) * w), (w * .92, .3, w * .92), c, .1)


def domino(p, a, b, c=WHT, s=1, ry=0, pip=INK):
    with at(*p, s=s, ry=ry):
        box((0, 0, 0), (1.1, .3, 2.2), c, .14)
        box((0, -.16, 0), (.8, .04, .05), pip, .01)
        for n, z in ((a, .55), (b, -.55)):
            for x, y in PIPS[n]:
                sph((x * .27, -.15, z + y * .27), (.1, .05, .1), pip, seg=20)


def tree_door(p, c, n, open_=False):
    with at(*p):
        box((0, 0, 1.0), (1.36, .24, 2.1), "#8a5c3a", .08)
        if open_:
            box((0, -.1, .98), (1.1, .1, 1.86), "#ffe9a0", .04)
            star((0, -.16, 1.1), .4, GLD, .14)
            box((-.72, -.55, .98), (.1, 1.0, 1.86), c, .04)
        else:
            box((0, -.12, .98), (1.12, .14, 1.88), c, .06)
            sph((.4, -.24, .92), .09, GLD)
            for x, y in PIPS[n]:
                sph((x * .26, -.2, 1.3 + y * .26), (.11, .05, .11), WHT, seg=20)


def acorn(p, s=1):
    with at(*p, s=s):
        lathe([(0, -.62), (.12, -.54), (.4, -.16), (.46, .2), (.4, .3), (0, .3)], lambda z: "#d08a3c")
        lathe([(.5, .14), (.54, .3), (.4, .56), (.1, .66), (0, .67)], lambda z: "#8a5a34")
        cyl((0, 0, .76), .05, .22, "#6b4020")


def fish(p, s=1, c=BLU, d="#9fcbff"):
    with at(*p, s=s):
        sph((0, 0, 0), (1.15, .6, .82), c)
        sph((-.1, -.36, -.22), (.8, .3, .46), d)
        poly((-.95, .1, 0), [(0, 0), (-.85, .72), (-.6, 0), (-.85, -.72)], .2, c, b=.06)
        poly((.05, .1, .62), [(-.5, 0), (.4, 0), (-.2, .62)], .18, c, b=.05)
        eye((.62, -.46, .2), .2)
        smile((.86, -.5, -.1), .14, .035)


def crest(z, c=RED):
    for k in range(3):
        sph((0, -.3 + k * .28, z + (.12 if k == 1 else 0)), (.15, .2, .24), c)


GAMES = "moon comet rainbow bingo sums shapes snowman apple hundred twos fives hen lotto lotto2 spot pairs together doors doors9 acorns dig dominoes dominoes6 cookies lineup topcard topteen grab pickdie rainbow2 call dicematch dicerun maze maze2 hide train train2 hilo honeyten honey20 gofish rhymefish colourmatch".split()


@toy(300, 300, 44, 8)
def t_games(i):
    k = GAMES[i]
    if k == "moon":
        look(z=1.55, lens=100, floor=False)
        moon((0, .4, -.2), 1.75)
        shuttle((.25, -.4, 2.35), .92, tilt=16)
    elif k == "comet":
        look(z=1.4, lens=100, floor=False)
        for a, l, c in ((0, 3.0, "#7cc0ff"), (.34, 2.4, "#bfe6ff"), (-.34, 2.4, "#9fd4ff")):
            with at(-.55, .3, 1.95, ry=-128 + a * 40):
                cyl((0, 0, l / 2), .62, l, mat(c, .6, .2, .5), r2=.03, b=.02)
        stone((-.75, -.1, 1.75), 1.02, "#8b94a8", 5)
        star((.75, .4, 1.05), .4, GLD, .16)
        star((-1.35, .4, 3.0), .32, GLD, .14)
    elif k == "rainbow":
        look(z=1.15, lens=104, floor=False)
        for n, c in enumerate((RED, "#ff9a2e", GLD, GRN, BLU, PUR)):
            r = 1.95 - n * .23
            tube([(r * math.cos(t), 0, .2 + r * math.sin(t)) for t in [math.pi * q / 20 for q in range(21)]], .125, c)
        for s in (-1, 1):
            for x, z, r in ((0, 0, .42), (.42, -.06, .32), (-.42, -.06, .32)):
                sph((s * 1.5 + x, -.35, .12 + z), r, "#cfe6fb")
    elif k == "bingo":
        look(z=1.35, lens=104)
        box((0, .1, 1.35), (2.9, .2, 2.7), BLU, .12)
        for n in range(9):
            x, z = (n % 3 - 1) * .86, 1.35 + (1 - n // 3) * .82
            box((x, -.02, z), (.76, .1, .72), WHT, .06)
            if n in (0, 4, 8):
                cyl((x, -.14, z), .31, .14, RED, (90, 0, 0), b=.05)
            else:
                words(str([0, 2, 3, 4, 0, 6, 7, 8, 0][n]), (x, -.08, z), .62, INK, .04)
    elif k == "sums":
        look(z=1.2, lens=100)
        die((-1.2, 0, .82), 1.5, 3, 5, 2, RED, WHT, rz=20)
        die((1.2, 0, .82), 1.5, 2, 4, 1, BLU, WHT, rz=-20)
        box((0, -.4, 2.2), (.62, .2, .2), GLD, .06)
        box((0, -.41, 2.2), (.2, .2, .62), GLD, .06)
    elif k == "shapes":
        look(z=1.3, lens=104)
        poly((-.95, 0, 1.95), [(-.75, -.6), (.75, -.6), (0, .72)], .4, GLD, b=.08)
        box((.9, 0, 1.95), (1.25, .4, 1.25), RED, .08)
        poly((-.85, -.1, .62), [(.72 * math.cos(math.pi / 2 + t * 1.2566), .72 * math.sin(math.pi / 2 + t * 1.2566)) for t in range(5)], .4, GRN, b=.08)
        poly((.85, -.1, .6), [(.72 * math.cos(t * 1.0472), .72 * math.sin(t * 1.0472)) for t in range(6)], .4, PUR, b=.08)
    elif k == "snowman":
        look(z=1.5, lens=94)
        sph((0, 0, .8), .98, WHT)
        sph((0, -.05, 2.15), .74, WHT)
        for s in (-1, 1):
            sph((s * .25, -.72, 2.32), .09, INK)
            tube([(s * .8, 0, 1.4), (s * 1.3, 0, 1.75), (s * 1.62, 0, 2.05)], .06, "#7a4e30")
        cyl((0, -.98, 2.14), .11, .56, "#ff8a2a", (90, 0, 0), r2=.02, b=.02)
        tor((0, 0, 1.58), .58, .16, RED)
        box((.42, -.55, 1.2), (.28, .14, .7), RED, .06, (0, -12, 0))
        cyl((0, 0, 2.82), .66, .1, INK)
        cyl((0, 0, 3.12), .42, .56, INK)
        for z in (.6, 1.0):
            sph((0, -.93, z), .09, INK)
    elif k == "apple":
        look(z=1.2, lens=108)
        lathe([(0, .28), (.4, .02), (.84, .1), (1.26, .84), (1.26, 1.5), (.9, 2.08), (.4, 2.1), (.1, 1.84), (0, 1.8)], lambda z: "#e8352f")
        tube([(0, 0, 1.8), (.05, 0, 2.2), (.2, 0, 2.5)], .09, "#7a4a26")
        sph((.5, 0, 2.32), (.42, .14, .18), GRN, (0, -22, 0))
        for s in (-1, 1):
            eye((s * .42, -1.17, 1.4), .16, white=False)
        smile((0, -1.27, 1.06), .26, .05)
        cheeks(.74, -1.02, 1.08, .14)
    elif k == "hundred":
        look(z=1.15, lens=98)
        for n, (d, c) in enumerate((("1", RED), ("0", BLU), ("0", GRN))):
            with at((n - 1) * 1.16, 0, .72, rz=(n - 1) * -7):
                box((0, 0, 0), (1.08, 1.0, 1.4), c, .14)
                box((0, -.47, 0), (.9, .1, 1.2), WHT, .1)
                words(d, (0, -.54, 0), 1.15, c, .1)
        star((0, 0, 2.05), .5, GLD, .22)
    elif k == "twos":
        look(z=1.15, lens=106)
        cyl((0, 0, .1), 1.7, .16, "#4fae52", b=.07, v=64)
        G = "#7ccf4a"
        sph((0, 0, .95), (1.02, .9, .82), G)
        sph((0, -.42, .86), (.7, .46, .62), "#eaf7b8")
        for s in (-1, 1):
            sph((s * .52, -.2, 1.78), .36, G)
            eye((s * .52, -.44, 1.82), .25)
            sph((s * .95, -.1, .5), (.36, .6, .34), G)
            sph((s * .66, -.85, .24), (.32, .26, .1), G)
        smile((0, -.93, 1.22), .4, .05, drop=.3)
        cheeks(.72, -.62, 1.2, .13)
    elif k == "fives":
        look(z=1.5, lens=94)
        C, D = "#d2915a", "#f3d9b4"

        def e():
            for s in (-1, 1):
                sph((s * .36, .05, 3.2), (.2, .13, .56), C, (0, s * 12, 0))
                sph((s * .37, -.06, 3.2), (.1, .08, .38), "#ffb9a0", (0, s * 12, 0))
                tube([(s * .75, -.3, 1.45), (s * .85, -.75, 1.25), (s * .5, -.95, 1.2)], .15, C)
            sph((0, -.92, 2.0), (.3, .2, .22), D)
            sph((0, -1.1, 2.1), (.13, .08, .09), INK)
            sph((0, -.78, .62), (.5, .3, .36), C)
            sph((0, -.92, .98), (.27, .22, .26), C)            # who is in the pocket?
            for s in (-1, 1):
                sph((s * .1, -1.1, 1.0), .04, INK)
                sph((s * .14, -.9, 1.28), (.06, .05, .16), C)
            tube([(.6, .5, .3), (1.4, .5, .25), (1.9, .3, .6)], .2, C, taper=[1.2, .9, .4])
        pet(C, D, e)
    elif k == "hen":
        look(z=1.2, lens=104)

        def e():
            crest(3.0)
            cyl((0, -1.0, 2.1), .17, .4, "#ffa030", (94, 0, 0), r2=.02, v=24)
            sph((0, -.92, 1.82), (.1, .09, .16), RED)
            for s in (-1, 1):
                sph((s * .98, .05, 1.15), (.2, .56, .5), "#dd8a3c", (0, s * -16, 0))
        with at(-.5, .2, 0, s=.86):
            pet("#f2a65a", "#ffe6c4", e)
        for x, y in ((1.15, -.7), (1.55, .1)):
            with at(x, y, 0, s=.62):
                sph((0, 0, .5), (.56, .52, .52), GLD)
                sph((0, -.05, 1.1), .42, GLD)
                for s in (-1, 1):
                    sph((s * .16, -.43, 1.18), .06, INK)
                cyl((0, -.5, 1.06), .1, .2, "#ff9330", (94, 0, 0), r2=.02, v=20)
    elif k == "lotto":
        look(z=1.2, lens=98)
        lathe([(0, 0), (1.2, .0), (1.28, .1), (1.56, 1.05), (1.5, 1.1), (1.4, 1.0), (0, .9)], lambda z: "#e0a860")
        for r in range(4):
            for q in range(20):
                t = (q + .5 * (r % 2)) * .314
                w = 1.3 + .3 * (r / 4)
                sph((w * math.cos(t), w * math.sin(t), .16 + r * .26), (.21, .12, .12), ["#d3934a", "#ecbc78"][(q + r) % 2], (0, 0, math.degrees(t) + 90), seg=14)
        tube([(-1.5, .1, 1.05), (-1.2, .1, 1.95), (0, .1, 2.4), (1.2, .1, 1.95), (1.5, .1, 1.05)], .11, "#c9853c")
        berry((-.6, -.4, 1.4), .52)
        sph((.55, -.3, 1.35), .5, "#ff9a2e")
        with at(0, .3, 1.45, rx=-12):
            box((0, 0, .1), (1.0, .4, .8), "#f3cf96", .12)
        for x in range(4):
            box((-.9 + x * .6, -1.36, .92 - (x % 2) * .02), (.58, .1, .5), [RED, WHT][x % 2], .03, (8, 0, 0))
    elif k == "lotto2":
        look(z=1.2, lens=102, floor=False)
        with at(-.55, 0, 1.0, ry=52):
            cyl((0, 0, -.6), .36, 1.7, "#ffb21f", b=.08)
            cyl((0, 0, .5), .36, .6, "#ffb21f", r2=.66, b=.04)
            cyl((0, 0, .84), .68, .14, DARK, b=.04)
            cyl((0, 0, .92), .56, .06, mat("#fff6c9", .2, .6, 2.0))
            box((0, -.36, -.4), (.2, .1, .4), RED, .04)
        cyl((1.15, .2, 1.62), .62, 1.9, mat("#ffe05a", .6, 0, .7, 0, .6), (0, 52, 0), r2=1.15, b=.01)
        star((1.35, -.2, 1.85), .4, GLD, .16)
    elif k == "spot":
        look(z=1.35, lens=104)
        for s, c in ((-1, BLU), (1, PNK)):
            with at(s * .85, s * .15, 1.35, ry=s * 9):
                cyl((0, 0, 0), 1.08, .14, WHT, (90, 0, 0), b=.05, v=64)
                tor((0, -.06, 0), 1.02, .07, c, (90, 0, 0))
                star((0, -.12, .3), .42, GLD, .14)
                if s < 0:
                    heart((-.4, -.12, -.45), .3, RED, .12)
                    sph((.42, -.12, -.42), (.26, .08, .26), GRN)
                else:
                    box((-.4, -.12, -.42), (.44, .12, .44), PUR, .05)
                    berry((.42, -.2, -.42), .3)
    elif k == "pairs":
        look(z=1.35, lens=104)
        for x, r in ((-1.1, -9), (1.1, 9)):
            with card((x, 0, 1.4), 1.0, "#ffd9e2", ry=r):
                heart((0, -.08, 0), .5, RED, .14)
        card((0, -.4, 1.15), 1.0, "#1f55ad", back=BLU)
        with at(0, -.4, 1.15):
            star((0, -.1, 0), .42, GLD, .1)
    elif k == "together":
        look(z=1.2, lens=104)
        for s, c in ((-1, BLU), (1, ORA)):
            with at(s * .86, 0, 1.2, ry=s * 6):
                box((0, 0, 0), (1.62, .36, 1.8), c, .1)
                if s < 0:
                    sph((0, -.24, .28), .13, WHT)
                    cyl((.98, 0, 0), .36, .36, c, (90, 0, 0), b=.08)
                else:
                    cyl((-.8, -.02, 0), .4, .36, "#b85f10", (90, 0, 0), b=.04)
                for t in (-1, 1):
                    eye((t * .3, -.24, .2), .13, white=False)
                smile((0, -.22, -.06), .2, .04)
    elif k in ("doors", "doors9"):
        look(z=1.15, lens=112 if k == "doors" else 100)
        if k == "doors":
            tree_door((-.8, 0, 0), RED, 3)
            tree_door((.85, 0, 0), BLU, 2, True)
        else:
            for x, c, n in ((-1.45, GRN, 4), (0, PUR, 5), (1.45, ORA, 6)):
                tree_door((x, 0, 0), c, n)
    elif k == "acorns":
        look(z=1.1, lens=104)
        lathe([(0, 0), (.9, .0), (1.0, .1), (1.4, .95), (1.5, 1.0), (1.34, .98), (.9, .3), (0, .26)], lambda z: "#d9704a")
        for x, y, z, s in ((-.6, -.2, 1.05, .8), (.55, -.3, 1.05, .8), (0, .35, 1.2, .8), (0, -.35, 1.65, .86)):
            acorn((x, y, z), s)
        sph((-1.3, -.6, .1), (.4, .2, .06), "#ff9a2e", (0, 0, 30))
    elif k == "dig":
        look(z=1.15, lens=104)
        box((0, .1, .55), (2.4, 1.3, 1.1), "#a8683a", .1)
        for x in (-.95, .95):
            box((x, -.56, .55), (.22, .08, 1.12), GLD, .03)
        cyl((0, .55, 1.75), .72, 2.4, "#b87744", (0, 90, 0), b=.06)
        box((0, .1, 1.1), (2.44, 1.34, .1), GLD, .03)
        q = random.Random(2)
        for n in range(26):
            cyl((q.uniform(-.95, .95), q.uniform(-.4, .35), 1.2 + q.uniform(0, .3)), .2, .07, "#ffd23f", (q.uniform(-40, 40), q.uniform(-40, 40), 0), b=.02)
        poly((.1, -.42, 1.6), [(-.34, .12), (-.18, .3), (.18, .3), (.34, .12), (0, -.32)], .24, "#6fd0ff", b=.04)
        cyl((0, -.6, .8), .16, .1, GLD, (90, 0, 0))
    elif k == "dominoes":
        look(z=1.3, lens=104)
        domino((-.75, .1, 1.25), 3, 1, "#3c4676", 1.05, -8, WHT)
        domino((.75, -.1, 1.2), 1, 2, "#3c4676", 1.05, 10, WHT)
    elif k == "dominoes6":
        look(z=1.3, lens=100)
        domino((-1.15, .15, 1.2), 6, 4, "#ffe6a8", 1.0, -12)
        domino((1.15, .15, 1.2), 5, 6, "#ffe6a8", 1.0, 12)
        domino((0, -.4, 1.15), 6, 6, "#ffd24a", 1.0)
    elif k == "cookies":
        look(z=1.25, lens=100)
        lathe([(0, 0), (.95, .0), (1.2, .3), (1.3, 1.0), (1.12, 1.6), (.86, 1.76), (.9, 1.86), (0, 1.86)], lambda z: "#7cc0ff")
        box((0, -1.24, .9), (1.3, .12, .7), WHT, .08, (0, 0, 0))

        def cookie(p, r, rx=0, ry=0):
            with at(*p, rx=rx, ry=ry):
                cyl((0, 0, 0), r, .18, "#d99a52", b=.08)
                for t in range(6):
                    sph((r * .58 * math.cos(t * 1.3), r * .58 * math.sin(t * 1.3), .1), (.1, .1, .06), "#5a3420", seg=14)
        cookie((0, -1.33, .9), .3, 90)
        for x, y, a in ((-.4, 0, -24), (.4, .1, 20), (0, -.3, 0)):
            cookie((x, y, 2.05), .55, 58, a)
    elif k == "lineup":
        look(z=1.4, lens=100)
        box((0, .16, 1.5), (3.0, .12, 2.9), "#2f63c4", .08)
        g = [0, 0, 1, 0, 1, 2, 1, 2, 2]
        for n in range(9):
            x, z = (n % 3 - 1) * .92, 1.5 + (1 - n // 3) * .9
            tor((x, -.02, z), .42, .1, BLU, (90, 0, 0))
            if g[n]:
                cyl((x, -.02, z), .36, .2, [RED, GLD][g[n] - 1], (90, 0, 0), b=.06)
        for s in (-1, 1):
            box((s * 1.56, .1, 1.35), (.2, .5, 2.7), "#2f63c4", .06)
    elif k in ("topcard", "topteen"):
        look(z=1.4, lens=102)
        a, b, c, d = ("3", "8", BLU, RED) if k == "topcard" else ("12", "17", GRN, PUR)
        with card((-.75, .2, 1.2), .98, c, ry=-12, back=WHT):
            words(a, (0, -.09, 0), 1.2 if len(a) == 1 else .9, c, .08)
        with card((.62, -.3, 1.55), 1.12, d, ry=9, back=WHT):
            words(b, (0, -.09, 0), 1.3 if len(b) == 1 else .94, d, .08)
        star((1.42, -.45, 2.75), .36, GLD, .16)
    elif k == "grab":
        look(z=1.4, lens=104)
        tile3([RED, RED, BLU, RED, GLD, BLU, GRN, GLD, PUR], (0, 0, 1.42), .92)
    elif k == "pickdie":
        look(z=1.15, lens=104)
        die((-.95, .2, .74), 1.32, 2, 3, 6, BLU, WHT, rz=18)
        die((.85, -.2, .95), 1.5, 5, 6, 4, GLD, "#7a4a00", rz=-18)
        star((.85, -.4, 2.3), .36, RED, .16)
    elif k == "rainbow2":
        look(z=1.55, lens=94)
        cyl((0, 0, .6), .08, 1.7, WHT)
        for n, c in enumerate((RED, "#ff9a2e", GLD, GRN, BLU, PUR)):
            cyl((0, -.03 * n, 2.2), 1.05 - n * .165, .3, c, (90, 0, 0), b=.06, v=56)
        for s in (-1, 1):
            poly((s * .34, -.1, 1.05), [(0, 0), (s * .46, .28), (s * .46, -.28)][::s], .16, BLU, b=.05)
        sph((0, -.14, 1.05), .14, BLU)
    elif k == "call":
        look(z=1.45, lens=96, floor=True)
        for t in (-1, 0, 1):
            tube([(0, 0, 1.15), (t * .8, -.4 if t else .7, 0)], .07, "#a8714a")
        with at(0, 0, 1.45, ry=58):
            cyl((0, 0, .1), .3, 1.7, BLU, r2=.42, b=.04)
            cyl((0, 0, 1.0), .5, .3, GLD, b=.06)
            cyl((0, 0, 1.16), .4, .06, GLASS())
            cyl((0, 0, -.9), .22, .5, GLD, b=.05)
        moon((1.75, 1.2, 3.0), .62, "#ffe9a0")
    elif k == "dicematch":
        look(z=1.35, lens=100)
        die((-.92, .1, .76), 1.35, 6, 5, 2, RED, WHT, rz=14)
        die((.92, .1, .76), 1.35, 6, 5, 2, RED, WHT, rz=-14)
        die((0, 0, 2.1), 1.3, 6, 5, 2, RED, WHT, rz=12)
    elif k == "dicerun":
        look(z=1.35, lens=96)
        for n, c in enumerate((BLU, GRN, ORA)):
            box((-1.2 + n * 1.2, .1, .3 + n * .35), (1.2, 1.4, .6 + n * .7), "#ffe1b0", .06)
            die((-1.2 + n * 1.2, -.1, 1.02 + n * .7), .86, n + 3, 1, 2, c, WHT, rz=10 - 10 * n)
    elif k == "maze":
        look(z=1.2, lens=104)
        G, P = "#b9bfd0", "#ffb3c1"

        def e():
            for s in (-1, 1):
                sph((s * .8, .1, 2.8), (.5, .16, .5), G)
                sph((s * .8, -.02, 2.8), (.34, .1, .34), P)
                tube([(s * .16, -.95, 1.92), (s * .75, -1.0, 2.0)], .018, "#6a7080")
            sph((0, -1.0, 2.0), .13, "#ff8fab")
            tube([(.6, .6, .3), (1.4, .6, .4), (1.7, .4, .9)], .07, P)
        with at(-.35, .2, 0, s=.86):
            pet(G, "#eef0f6", e)
        poly((1.0, -.35, .05), [(-.6, 0), (.7, 0), (.7, .8), (-.6, .3)], .8, GLD, b=.05)
        for x, z in ((1.35, .4), (1.0, .28)):
            sph((x, -1.12, z), (.11, .05, .11), "#e6a41c")
    elif k == "maze2":
        look(z=1.4, lens=104)
        cyl((0, .1, 1.45), 1.45, .24, WHT, (90, 0, 0), b=.08, v=72)
        tube([((.2 + t * .062) * math.cos(t), -.1, 1.45 + (.2 + t * .062) * math.sin(t)) for t in [n * .3 for n in range(60)]], .1, BLU)
        with at(0, -.3, 1.45, s=.32):
            sph((0, 0, 0), (.8, .6, .7), "#b9bfd0")
            for s in (-1, 1):
                sph((s * .55, 0, .6), (.36, .14, .36), "#b9bfd0")
                sph((s * .26, -.56, .12), .1, INK)
            sph((0, -.62, -.1), .12, "#ff8fab")
    elif k == "hide":
        look(z=1.75, lens=88)
        baby("owl")
        cyl((0, -.05, 3.5), 1.25, .12, "#5a4636", b=.05)
        cyl((0, -.05, 3.82), .78, .62, "#6b5542", r2=.62, b=.12)
        cyl((0, -.05, 3.62), .8, .16, RED, b=.03)
        with at(1.05, -1.35, 1.7, ry=-24):
            tor((0, 0, .62), .56, .1, DARK, (90, 0, 0))
            cyl((0, 0, .62), .52, .05, mat("#cfeeff", .05, 1, 0, 0, .45), (90, 0, 0))
            cyl((0, 0, -.35), .1, .9, "#a8683a")
    elif k in ("train", "train2"):
        look(z=1.0, y=5.2)
        cs = [BLU, GLD] if k == "train" else [BLU, RED, BLU, RED]
        with at(-1.4, 0, 0, rz=40):                       # it comes toward him, so a long train fits a square
            box((0, 0, .5), (1.3, 1.0, .3), DARK, .06)
            cyl((-.18, 0, 1.02), .46, .95, GRN, (0, 90, 0), b=.08)
            box((.4, 0, 1.2), (.56, 1.0, 1.2), GRN, .1)
            box((.4, 0, 1.84), (.74, 1.16, .12), "#1f7a40", .05)
            cyl((-.42, 0, 1.62), .13, .46, DARK, r2=.22)
            for s in (-1, 1):
                sph((-.67, s * .17, 1.12), (.05, .13, .16), WHT)
                sph((-.71, s * .17, 1.12), (.04, .07, .1), INK)
            for x in (-.4, .4):
                cyl((x, -.52, .3), .3, .14, DARK, (90, 0, 0), b=.04)
                cyl((x, -.6, .3), .15, .06, GLD, (90, 0, 0), b=.02)
            for n, c in enumerate(cs):
                X = 1.45 + n * 1.24
                box((X - .6, 0, .42), (.3, .2, .1), STEEL, .02)
                box((X, 0, .74), (1.02, 1.0, .7), c, .12)
                for x in (-.28, .28):
                    cyl((X + x, -.52, .27), .26, .14, DARK, (90, 0, 0), b=.04)
    elif k == "hilo":
        look(z=1.35, lens=104)
        for s, c in ((-1, GRN), (1, RED)):
            up = -s
            poly((s * .82, .1 * s, 1.4), [(-.32, -1.1 * up), (.32, -1.1 * up), (.32, .1 * up), (.74, .1 * up), (0, 1.15 * up), (-.74, .1 * up), (-.32, .1 * up)][::up], .42, c, b=.08)
    elif k == "honeyten":
        look(z=1.2, lens=100)
        lathe([(0, 0), (.95, .0), (1.25, .35), (1.32, 1.0), (1.05, 1.6), (.86, 1.74), (.98, 1.84), (.98, 1.98), (0, 1.98)], lambda z: "#ffb21f" if z < 1.72 else "#ffe1a0")
        for t in range(7):
            a = 3.5 + t * .4
            sph((1.02 * math.cos(a), 1.02 * math.sin(a), 1.82 - .16 * (t % 3)), (.17, .12, .3), mat("#ff9d12", .1, 1), seg=20)
        cyl((0, -1.2, .92), .52, .16, "#fff3dc", (82, 0, 0), b=.04)
        words("10", (0, -1.31, .92), .62, "#a85a1c", .05, (82, 0, 0))
        with at(.9, .1, 2.0, ry=26):
            cyl((0, 0, .6), .06, 1.5, "#b97a45")
            for z in (0, .16, .32):
                cyl((0, 0, z), .24, .1, "#b97a45", b=.03)
    elif k == "honey20":
        look(z=1.5, lens=104, floor=False)
        with at(0, 0, 1.4, ry=-8):
            sph((0, 0, 0), (1.25, .92, .95), GLD)
            for x in (.05, .6):
                tor((x, 0, 0), .83 - .28 * max(0, x - .2), .15, "#3a2a1c", (0, 90, 0))
            for s in (-1, 1):
                sph((.15 + .18 * s, .35 * s, 1.15), (.44, .3, .66), mat("#dff3ff", .1, 1, .3), (0, s * 14, 0))
            for y in (-.86,):
                sph((-.62, -.72, .2), (.13, .07, .18), INK)
                sph((-.98, -.5, .2), (.12, .07, .17), INK)
                tube([(-.98, -.6, -.1), (-.82, -.72, -.2), (-.62, -.76, -.1)], .035, INK)
            for y in (-.3, .3):
                tube([(-.8, y, .75), (-1.0, y, 1.1), (-1.25, y, 1.2)], .04, "#3a2a1c")
                sph((-1.27, y, 1.21), .1, "#3a2a1c")
            cyl((1.35, 0, 0), .16, .4, "#3a2a1c", (0, 90, 0), r2=.01, b=.02)
    elif k == "gofish":
        look(z=1.3, lens=104, floor=False)
        fish((.1, 0, 1.25), 1.25, ORA, "#ffd9a8")
        for x, z, r in ((1.75, 2.0, .2), (1.5, 2.5, .13), (1.9, 2.7, .1)):
            sph((x, 0, z), r, mat("#bfeaff", .05, 1, 0, 0, .6))
        for x in (-1.5, 1.6):
            tube([(x, .4, -.3), (x + .15, .4, .3), (x - .1, .4, .8), (x + .1, .4, 1.2)], .11, GRN, taper=[1, 1, .8, .3])
    elif k == "rhymefish":
        look(z=1.3, lens=104, floor=False)
        fish((-.35, 0, 1.45), 1.1, PNK, "#ffd3ea")
        with at(1.15, -.55, 1.05, ry=-24):
            cyl((0, 0, -.3), .15, 1.0, DARK, r2=.2)
            sph((0, 0, .4), .34, "#aab1c1")
            tor((0, 0, .3), .32, .05, GLD)
        for x, z in ((1.0, 2.35), (1.6, 2.0)):
            sph((x, 0, z), (.17, .1, .13), PUR)
            cyl((x + .14, 0, z + .3), .035, .6, PUR)
    else:                                           # colourmatch
        look(z=1.4, lens=102)
        with card((-.8, .2, 1.25), 1.0, RED, ry=-11):
            cyl((0, -.05, 0), .58, .06, WHT, (90, 0, 0))
            words("4", (0, -.1, 0), .9, RED, .06)
        with card((.6, -.3, 1.5), 1.08, RED, ry=9):
            cyl((0, -.05, 0), .58, .06, WHT, (90, 0, 0))
            words("7", (0, -.1, 0), .9, RED, .06)
    fit()


FRONT = "josh hl fort hole games seek color jig town".split()


@toy(420, 420, 9, 3)
def t_front(i):
    k = FRONT[i]
    if k == "josh":                                 # Josh, as scripts/art.js draws him: black hair, red shirt
        look(z=1.6, lens=94)
        SK, HR, RD = "#f3c9a0", "#241f2b", "#e8382f"
        lathe([(0, 0), (1.05, .0), (1.12, .3), (.96, .92), (.48, 1.36), (0, 1.44)], lambda z: RD)
        tor((0, -.02, 1.38), .4, .1, "#b9241d")
        star((0, -1.06, .62), .4, GLD, .14)
        sph((0, 0, 2.34), (1.04, .95, 1.0), SK)
        sph((0, .22, 2.66), (1.12, .98, .94), HR)
        for x, z, a in ((-.72, 3.0, 30), (-.36, 3.16, 14), (.04, 3.2, 0), (.42, 3.12, -16), (.74, 2.96, -32)):
            sph((x, -.62 + .2 * abs(x), z), (.32, .26, .2), HR, (0, a, 0))
        for x, a in ((-.2, -16), (.12, 10), (.36, 24)):
            sph((x, .1, 3.6), (.13, .13, .3), HR, (0, a, 0))
        for s in (-1, 1):
            sph((s * 1.04, .02, 2.26), (.15, .17, .22), SK)
            eye((s * .38, -.92, 2.4), .16, white=False)
        smile((0, -.98, 2.04), .32, .055, drop=.7)
        cheeks(.64, -.8, 2.1, .15)
        tube([(.8, -.1, .95), (1.32, -.25, 1.2), (1.5, -.3, 1.75)], .24, RD)      # hello!
        sph((1.53, -.32, 2.12), (.27, .2, .28), SK)
        for x, z, a in ((1.36, 2.4, -14), (1.5, 2.46, -4), (1.64, 2.44, 8), (1.78, 2.2, 44)):
            sph((x, -.34, z), (.075, .075, .17), SK, (0, a, 0))
    elif k == "hl":                                 # 华丽: grandma in her red jacket, and a lantern
        look(z=1.6, lens=94)
        SK, HR, RD = "#f6d2b2", "#d5d6de", "#d8322b"
        with at(.45, .2, 0):
            lathe([(0, 0), (1.12, .0), (1.2, .3), (1.02, .95), (.5, 1.42), (0, 1.5)], lambda z: RD)
            tor((0, -.02, 1.44), .42, .12, GLD)
            for z in (.45, .85, 1.2):
                sph((0, -1.12 + (z - .45) * .55, z), (.12, .08, .12), GLD)
            sph((0, 0, 2.35), (1.0, .92, .96), SK)
            sph((0, .2, 2.62), (1.08, .96, .92), HR)
            sph((0, .3, 3.66), (.46, .44, .42), HR)       # her bun, and its pin
            tube([(-.62, .2, 3.58), (.62, .2, 3.78)], .05, RD)
            sph((.66, .2, 3.79), .1, GLD)
            for s in (-1, 1):
                sph((s * .5, -.52, 2.98), (.52, .36, .26), HR, (0, s * 24, 0))
                tor((s * .37, -.9, 2.36), .26, .035, "#8a5a34", (90, 0, 0))
                sph((s * .37, -.88, 2.36), (.09, .05, .11), INK)
                sph((s * .37 + .03, -.93, 2.4), .03, mat(WHT, emit=1.4))
                sph((s * 1.0, -.02, 2.3), (.13, .16, .2), SK)
            tube([(-.12, -.94, 2.38), (0, -.96, 2.41), (.12, -.94, 2.38)], .03, "#8a5a34")
            smile((0, -.95, 2.02), .24, .045)
            cheeks(.6, -.76, 2.08, .14)
        with at(-1.25, -.35, 1.35, s=.62):
            sph((0, 0, 0), (1.2, 1.1, .98), "#e0342c")
            for t in range(9):
                a = math.pi + t * math.pi / 8
                tube([(.35 * math.cos(a), .32 * math.sin(a), .93), (1.2 * math.cos(a), 1.12 * math.sin(a), 0), (.35 * math.cos(a), .32 * math.sin(a), -.93)], .035, GLD)
            for z in (-.95, .95):
                cyl((0, 0, z), .46, .2, GLD, b=.05)
            tube([(0, 0, 1.0), (0, 0, 1.35)], .05, GLD)
            for t in (-.14, 0, .14):
                tube([(t, 0, -1.05), (t * 1.6, 0, -1.6)], .05, "#e0342c")
    elif k == "fort":
        look(z=1.7, lens=92)
        S_, D = "#c9d0e2", "#a9b2ca"
        box((0, .2, .8), (2.3, 1.3, 1.6), S_, .06)
        for n in range(4):
            box((-.86 + n * .57, -.4, 1.72), (.34, .3, .34), S_, .04)
        for s in (-1, 1):
            cyl((s * 1.35, 0, 1.15), .58, 2.3, D, b=.05)
            cyl((s * 1.35, 0, 2.3), .7, .3, S_, b=.05)
            cyl((s * 1.35, 0, 3.0), .82, 1.2, [RED, BLU][s > 0], r2=.03, b=.05)
            box((s * 1.35, -.56, 1.5), (.2, .12, .5), "#3a4568", .08)
        cyl((0, .4, 2.3), .5, 1.6, D, b=.05)
        cyl((0, .4, 3.45), .68, 1.0, GRN, r2=.03, b=.05)
        cyl((0, .4, 4.05), .03, .5, DARK)
        poly((.02, .42, 4.12), [(0, -.16), (.6, 0), (0, .16)], .05, GLD, b=.01)
        box((0, -.48, .55), (.9, .12, 1.1), "#8a5c3a", .1)
        cyl((0, -.49, 1.06), .45, .13, "#8a5c3a", (90, 0, 0), b=.03)
        for x in (-.2, .2):
            box((x, -.55, .55), (.05, .04, .96), "#6b4429", .01)
        sph((.3, -.58, .55), .07, GLD)
    elif k == "hole":
        stage((0, -13, 7.4), (0, 0, .75), 108)
        gobble_face(1.3, 1.45)
        for x, y, z, c in ((-1.45, -.9, .3, RED), (1.5, -.7, .3, GLD), (.2, -.35, .5, BLU)):
            box((x, y, z), (.46, .46, .46), c, .08, (14, 20, 30))
    elif k == "games":
        look(z=1.4, lens=98)
        die((-.75, 0, .95), 1.7, 5, 6, 3, RED, WHT, rz=20)
        for x, y, c in ((1.0, -.3, BLU), (1.7, .4, GLD)):
            lathe([(0, 0), (.5, .0), (.52, .1), (.3, .4), (.17, 1.0), (0, 1.1)], lambda z, c=c: c, p=(x, y, 0))
            sph((x, y, 1.32), .36, c)
        with card((.95, .75, 2.1), .92, GRN, ry=14, back=WHT):
            star((0, -.1, 0), .5, PUR, .1)
    elif k == "seek":
        look(z=1.35, lens=98)
        for x, y, z, r in ((-1.0, .5, .75, .85), (.1, .7, 1.05, 1.05), (1.15, .5, .7, .8), (-.4, .2, .5, .7)):
            sph((x, y, z), r, "#57b84e")
        for s in (-1, 1):
            sph((s * .24 - .35, -.42, 1.12), (.22, .14, .26), WHT)
            sph((s * .24 - .31, -.54, 1.11), (.11, .07, .14), INK)
        flower((-1.5, -.5, 0), PNK, 1.3)
        with at(.85, -1.1, 1.35, ry=-32):
            tor((0, 0, .75), .84, .14, RED, (90, 0, 0))
            cyl((0, 0, .75), .78, .06, mat("#d6f1ff", .05, 1, 0, 0, .4), (90, 0, 0))
            cyl((0, 0, -.55), .16, 1.3, GLD, b=.06)
    elif k == "color":
        look(z=1.35, lens=98)
        for n, (c, a) in enumerate(((RED, -20), (ORA, -10), (GLD, 0), (GRN, 10), (BLU, 20))):
            with at((n - 2) * .5, .1 * abs(n - 2), .3, ry=a):
                cyl((0, 0, 1.05), .24, 1.7, c, b=.03)
                cyl((0, 0, 2.1), .22, .5, c, r2=.07, b=.02)
                for z in (.55, 1.55):
                    cyl((0, 0, z), .25, .07, INK, b=.01)
        box((0, -.18, .62), (2.9, 1.1, 1.24), "#ffe08a", .1)
        for s, c in ((-.8, RED), (0, GRN), (.8, BLU)):
            sph((s, -.75, .62), (.28, .05, .28), c)
    elif k == "jig":
        look(z=1.35, lens=100)
        L = .74
        for x, z, c, knobs, holes in ((-1, 1, RED, ((1, 0), (0, -1)), ()), (1, 1, BLU, ((0, -1),), ((-1, 0),)), (-1, -1, GRN, ((1, 0),), ((0, 1),)), (1, -1, GLD, (), ((-1, 0), (0, 1)))):
            with at(x * .78 + (.24 if (x, z) == (1, 1) else 0), 0, 1.38 + z * .78 + (.24 if (x, z) == (1, 1) else 0), ry=9 if (x, z) == (1, 1) else 0):
                box((0, 0, 0), (1.5, .4, 1.5), c, .08)
                for a, b in knobs:
                    cyl((a * .9, 0, b * .9), .27, .46, c, (90, 0, 0), b=.06)
                for a, b in holes:
                    if (x, z) == (1, 1):
                        cyl((a * .6, -.205, b * .6), .29, .02, "#1f55ad", (90, 0, 0), b=.004)
    else:                                           # a little island with everything on it
        look(z=1.45, lens=92, floor=False)
        lathe([(0, -1.0), (.5, -.7), (1.2, -.2), (1.8, .3), (1.86, .5), (0, .6)], lambda z: "#8fdc7a" if z > .28 else "#b98a54")
        with at(-1.0, .2, .5, s=.5):
            box((0, 0, .8), (1.6, 1.4, 1.6), "#ffb59a", .08)
            poly((0, .8, 1.55), [(-1.1, 0), (1.1, 0), (0, 1.0)], 1.7, RED, b=.06)
            box((0, -.72, .5), (.5, .08, 1.0), "#8a5c3a", .04)
        with at(.95, .3, .5, s=.36):
            for z in range(7):
                box((0, 0, .4 + z * .8), (.7, .7, .74), YEL, .06)
            box((-1.2, 0, 6.1), (4.2, .5, .5), YEL, .08)
            cyl((-2.6, 0, 5.0), .06, 1.8, DARK)
            box((-2.6, 0, 4.0), (.9, .7, .6), RED, .08)
        tree((.1, .9, .5), .62, seed=3)
        with at(.1, -.85, .62, s=.42):
            box((0, 0, .5), (1.9, .9, .5), BLU, .14)
            box((-.1, 0, .95), (1.0, .8, .6), GLASS(), .16)
            for x in (-.6, .6):
                wheel((x, -.42, .26), .28, .2, hub=GLD)
    fit()


HUB = "dig kitchen train mail garden shapes band marble".split()


@toy(360, 360, 8, 4)
def t_hub(i):
    k = HUB[i]
    if k == "dig":
        W.t_digger(3)
    elif k == "kitchen":
        look(z=1.5, lens=96)
        for n in range(4):
            cyl((.05 * (-1) ** n, 0, .3 + n * .3), 1.35, .29, "#d98d3a", b=.13)
            cyl((.05 * (-1) ** n, 0, .44 + n * .3), 1.18, .06, "#f2b862", b=.03)
        cyl((0, 0, .08), 1.9, .14, WHT, b=.05, v=64)
        lathe([(0, 1.5), (.9, 1.48), (1.05, 1.4), (.9, 1.36)], lambda z: "#a85a1c")
        for x, y, l in ((-.95, -.8, .5), (-.2, -1.15, .8), (.55, -1.05, .55)):
            tube([(x * .85, y * .85, 1.44), (x * 1.13, y * 1.13, 1.34), (x * 1.18, y * 1.18, 1.38 - l)], .13, "#a85a1c")
        box((-.1, -.1, 1.6), (.66, .66, .26), "#ffe36b", .06, (0, 0, 24))
        berry((.62, .2, 1.95), .46)
        with at(-1.15, .5, 1.75, ry=-14):           # the cook left a hat
            cyl((0, 0, .2), .5, .5, WHT, b=.05)
            for t in range(5):
                sph((.36 * math.cos(t * 1.257), .36 * math.sin(t * 1.257), .66), .34, WHT)
            sph((0, 0, .82), .4, WHT)
    elif k == "train":
        W.t_trains(0)
    elif k == "mail":
        look(z=1.45, lens=96)
        cyl((-.35, .3, .7), .13, 1.5, "#a8714a")
        with at(-.35, .1, 1.9):
            box((0, 0, -.1), (1.5, 1.9, .8), BLU, .06)
            cyl((0, 0, .28), .75, 1.87, BLU, (90, 0, 0), b=.06, v=56)
            cyl((0, -.96, .28), .62, .06, "#1f4f9c", (90, 0, 0))
            box((0, -.95, -.02), (1.24, .06, .6), "#1f4f9c", .03)   # (never in one plane with the disc: that comes out black)
            box((.86, .1, .75), (.1, .16, .9), RED, .04)
            box((.86, -.1, 1.1), (.12, .56, .34), RED, .04)
            with at(0, -1.05, .1, ry=-9):
                box((0, 0, 0), (1.05, .06, .7), "#fff3dc", .04)
                heart((0, -.05, .02), .2, RED, .06)
        with at(1.15, -.7, 0, s=.62, rz=-18):
            box((0, 0, .8), (1.9, 1.6, 1.6), "#dba468", .08)
            box((0, 0, .8), (.32, 1.64, 1.64), RED, .03)
            for s in (-1, 1):
                with at(0, 0, 1.64, ry=s * 38):
                    sph((0, 0, .38), (.22, .15, .38), RED)
    elif k == "garden":
        W.t_bed(6)
    elif k == "shapes":
        look(z=1.75, lens=92)
        box((0, 0, .7), (1.9, 1.0, 1.4), BLU, .1)
        cyl((-.95, -.35, .42), .42, .5, INK, (90, 0, 0), b=.06)
        cyl((.95, -.35, .42), .42, .5, INK, (90, 0, 0), b=.06)
        poly((0, .5, 1.42), [(-1.3, 0), (1.3, 0), (0, 1.15)], 1.0, RED, b=.08)
        cyl((0, 0, 3.05), .5, .5, GLD, (90, 0, 0), b=.08)
        for s in (-1, 1):
            eye((s * .32, -.56, .95), .13, white=False)
        smile((0, -.54, .7), .2, .04)
    elif k == "band":
        look(z=1.35, lens=96)
        cyl((-.4, 0, .75), 1.15, 1.35, RED, b=.05, v=64)
        for z in (.12, 1.4):
            cyl((-.4, 0, z), 1.22, .2, GLD, b=.05, v=64)
        cyl((-.4, 0, 1.5), 1.1, .06, WHT, b=.02, v=64)
        for t in range(9):
            a = math.pi + t * math.pi / 8
            for d in (0, .2):
                tube([(-.4 + 1.18 * math.cos(a + d * (1 - d)), 1.18 * math.sin(a), .22), (-.4 + 1.18 * math.cos(a + .2), 1.18 * math.sin(a + .2), 1.3)], .035, WHT)
        for s in (-1, 1):
            with at(-.4 + s * .35, -.2, 1.62, ry=s * 58, rz=s * 24):
                cyl((0, 0, .75), .07, 1.5, "#d39a5c")
                sph((0, 0, 0), .15, "#d39a5c")
        with at(1.4, -.7, .55, s=.7):
            lathe([(0, 1.05), (.18, 1.0), (.34, .8), (.4, .3), (.6, .02), (.66, 0), (.55, 0), (0, .1)], lambda z: GLD)
            sph((0, 0, -.06), .15, "#c98a1a")
            tor((0, 0, 1.15), .14, .05, "#c98a1a", (90, 0, 0))
    else:                                           # marble
        look(z=1.6, lens=92)
        for s in (-1, 1):
            cyl((s * 1.45, .3, 1.5), .11, 3.0, "#a8714a")
        for z, a, c in ((2.55, 14, BLU), (1.65, -14, GRN), (.78, 14, ORA)):
            with at(0, 0, z, ry=a):
                box((0, 0, 0), (2.7, .8, .14), c, .05)
                for s in (-1, 1):
                    box((0, s * .4, .14), (2.7, .1, .24), c, .04)
        sph((-.75, -.05, 3.05), .3, mat(RED, .05, 1))
        sph((-.86, -.28, 3.16), .06, mat(WHT, emit=1))
        with at(1.5, -.55, 0, s=.62):
            lathe([(0, 0), (.6, .0), (.66, .1), (.84, .9), (.9, .92), (.78, .9), (.56, .2), (0, .16)], lambda z: PUR)
    fit()


HOME = "today surprise stickers numbers letters thinking find science fun world calm".split()


@toy(360, 360, 11, 4)
def t_home(i):
    """The tiles on Josh's home. Each stays the very thing its emoji was: he
    finds his way by the picture."""
    k = HOME[i]
    if k == "today":                                # the sun, with a face
        look(z=1.5, lens=96, floor=False)
        S_ = "#ffc21f"
        for n in range(12):
            a = math.pi * n / 6
            with at(0, .1, 1.5, ry=math.degrees(a)):
                cyl((0, 0, 1.62), .24, .62 if n % 2 else .84, "#ff9d1c", r2=.03, b=.03)
        sph((0, 0, 1.5), (1.22, .85, 1.22), S_)
        for t in (-1, 1):
            eye((t * .4, -.76, 1.68), .17, white=False)
        smile((0, -.86, 1.3), .36, .055, drop=.6)
        cheeks(.72, -.62, 1.32, .16, "#ff8a5c")
    elif k == "surprise":
        look(z=1.2, lens=100)
        die((0, 0, 1.12), 1.9, 5, 6, 3, WHT, RED, rz=24)
        for x, y, z, r, c in ((-1.4, -.5, 2.1, .26, GLD), (1.45, -.4, 2.0, .3, PNK), (1.25, -.8, .3, .24, BLU)):
            star((x, y, z), r, c, .1)
    elif k == "stickers":                           # an open book, full of stickers
        look(z=1.4, lens=98)
        with at(0, .3, 1.35, rx=62):
            for t in (-1, 1):
                with at(0, 0, 0, ry=t * -7):
                    box((t * 1.02, 0, 0), (2.1, 2.9, .12), PUR, .06)
                    box((t * .98, 0, .14), (1.92, 2.7, .2), "#fffaf0", .06)
                    for x, y, c, d in ((.55, .8, (GLD, RED), "star"), (1.38, .72, (PNK, BLU), "heart"), (.95, -.1, (BLU, GRN), "ball"), (.52, -.88, (GRN, PNK), "heart"), (1.4, -.82, (RED, ORA), "star")):
                        c = mat(c[t > 0], .7, 0)    # paper: a shiny one is washed out by the light
                        cyl((t * x, y, .27), .4, .06, WHT, b=.02)
                        if d == "star":
                            star((t * x, y, .33), .34, c, .1, (0, 0, 0))
                        elif d == "heart":
                            heart((t * x, y, .33), .26, c, .1, (0, 0, 0))
                        else:
                            cyl((t * x, y, .33), .27, .1, c, b=.04)
    elif k in ("numbers", "letters"):
        look(z=1.35, lens=98)
        t3 = ("1", "2", "3") if k == "numbers" else ("A", "B", "C")
        c3 = (RED, BLU, GRN) if k == "numbers" else (PNK, GLD, "#25b5c4")
        for t, c, x, z, rz in zip(t3, c3, (-.84, .84, 0), (.76, .76, 2.22), (14, -12, 5)):
            with at(x, 0, z, rz=rz):
                box((0, 0, 0), (1.46, 1.46, 1.46), c, .14)
                box((0, -.72, 0), (1.12, .06, 1.12), WHT, .1)
                if t == "1":                        # with a flag and a foot, so it is no letter I
                    box((.04, -.78, 0), (.2, .1, .8), c, .04)
                    box((-.1, -.78, .3), (.3, .1, .17), c, .04, (0, -38, 0))
                    box((.04, -.78, -.37), (.56, .1, .17), c, .04)
                else:
                    words(t, (0, -.78, -.01), 1.15, c, .1)
    elif k == "thinking":                           # the brain, thinking hard
        look(z=1.45, lens=98)
        P_, D = "#ff9dbb", "#f27da2"
        for t in (-1, 1):
            sph((t * .62, .05, 1.62), (.92, .98, .98), P_)
            for n, (b0, a0, a1) in enumerate(((1.12, -.9, 1.1), (.74, -.62, 1.3), (.36, -.28, 1.42), (-.08, .5, 1.5), (-.42, .62, 1.4))):  # its folds
                pts = []
                for m in range(13):
                    a, b = a0 + (a1 - a0) * m / 12, b0 + .13 * math.sin(m * 1.25 + n * 2.1)
                    pts.append((t * (.62 + .92 * math.sin(a) * math.cos(b)), .05 - .98 * math.cos(a) * math.cos(b), 1.62 + .98 * math.sin(b)))
                tube(pts, .1, D)
        sph((0, .4, .78), (.8, .5, .4), D)
        cyl((0, .3, .5), .22, .8, D, b=.08)
        for t in (-1, 1):
            eye((t * .36, -1.0, 1.42), .19, white=True)
        smile((0, -1.02, 1.02), .26, .05, drop=.6)
        cheeks(.74, -.88, 1.12, .15, "#ff6f95")
        with at(1.45, -.3, 2.75, s=.6):             # its idea
            sph((0, 0, .1), .5, mat("#ffe14d", .2, .8, .5))
            cyl((0, 0, -.5), .24, .4, "#aeb6c8", b=.05)
    elif k == "find":                               # the glass, and a ladybird found in it
        look(z=1.35, lens=98)
        with at(-.25, 0, 1.75, ry=-40):
            tor((0, -.1, 0), 1.08, .17, "#7a55e0", (90, 0, 0))
            cyl((0, .1, 0), 1.04, .05, "#dff4ff", (90, 0, 0))
            cyl((0, -.1, -1.35), .14, .3, GLD, b=.04)
            cyl((0, -.1, -2.05), .23, 1.2, "#7a55e0", b=.1)
        with at(-.25, .02, 1.68, s=.62):
            sph((0, 0, 0), (.95, .3, .92), RED)
            sph((0, -.05, .9), (.5, .26, .36), INK)
            box((0, -.28, -.05), (.07, .1, 1.6), INK, .02)
            for x, z in ((-.46, .34), (.46, .34), (-.42, -.34), (.42, -.34)):
                sph((x, -.22, z), (.19, .1, .19), INK)
            for t in (-1, 1):
                sph((t * .2, -.27, .95), (.14, .08, .16), WHT)
                sph((t * .18, -.34, .95), (.065, .04, .085), INK)
        tube([(-1.0, -.24, 2.0), (-.9, -.24, 2.28), (-.66, -.24, 2.5)], .06, WHT)
    elif k == "science":                            # a microscope
        look(z=1.45, lens=96)
        B_, D = "#3b86ef", "#27539e"
        box((0, .1, .16), (2.0, 1.5, .3), D, .12)
        tube([(.75, .3, .3), (1.05, .3, 1.1), (.85, .3, 2.0), (.3, .25, 2.35)], .2, B_)
        box((-.05, .05, .98), (1.4, 1.0, .14), D, .05)
        cyl((-.15, -.05, 1.09), .34, .06, GRN, b=.02)
        with at(-.12, .05, 2.05, ry=-14):
            cyl((0, 0, 0), .36, 1.3, WHT, b=.08)
            cyl((0, 0, .84), .27, .5, B_, b=.06)
            cyl((0, 0, 1.12), .32, .14, INK, b=.04)
            cyl((0, 0, -.76), .2, .34, GLD, b=.05)
        cyl((1.02, -.0, 1.35), .24, .2, GLD, (90, 0, 0), b=.05)
        for x, z, r, c in ((-1.35, .95, .16, "#7be0a0"), (-1.55, 1.5, .11, "#7be0a0"), (-1.2, 1.9, .13, "#7be0a0")):
            sph((x, -.2, z), r, mat(c, .1, .8, .2))
    elif k == "fun":                                # a party popper going off
        look(z=1.45, lens=96, floor=False)
        with at(-.65, 0, .85, ry=38):
            lathe([(0, -1.1), (.08, -1.08), (.62, .55), (.7, .62), (.56, .64), (0, .5)], lambda z: PUR)
            for z, r in ((-.55, .27), (-.1, .43), (.35, .58)):
                tor((0, 0, z), r - .01, .06, GLD)
        q = random.Random(12)
        for n in range(24):
            a, r = math.radians(q.uniform(8, 82)), q.uniform(1.0, 2.6)
            x, z, y = -.35 + r * math.cos(a) * 1.02, 1.1 + r * math.sin(a) * .95, q.uniform(-.7, .5)
            c = (RED, BLU, GRN, GLD, PNK, ORA)[n % 6]
            if n % 4 == 0:
                star((x, y, z), .2, c, .08, (90, q.uniform(0, 72), 0))
            elif n % 4 == 2:
                sph((x, y, z), .1, c)
            else:
                box((x, y, z), (.24, .05, .15), c, .02, (q.uniform(0, 80), q.uniform(0, 80), q.uniform(0, 80)))
        for c, pts in ((RED, [(-.2, -.2, 1.35), (.2, -.4, 2.1), (-.3, -.4, 2.6), (.1, -.4, 3.1)]), (BLU, [(.05, -.2, 1.15), (.9, -.4, 1.2), (1.25, -.4, .75), (1.9, -.4, .95)]), (GLD, [(0, -.3, 1.3), (.7, -.5, 1.8), (.9, -.5, 2.5), (1.6, -.5, 2.6)])):
            tube(pts, .065, c)
    elif k == "world":                              # the globe on its stand
        look(z=1.5, lens=96)
        cyl((0, 0, .1), .8, .2, "#8a5c3a", b=.08)
        cyl((0, 0, .36), .16, .5, GLD, b=.05)
        with at(0, 0, 1.85, ry=-20):
            sph((0, 0, 0), 1.2, "#3aa0f0", seg=64)
            q = random.Random(21)
            for a0, b0, n, sz in ((-.45, .45, 10, .42), (-.2, -.35, 7, .34), (.75, .3, 9, .42), (.65, -.55, 5, .28), (0, 1.3, 5, .3), (-1.35, .1, 6, .34)):
                for _ in range(n):                  # soft green lands, made of flat balls
                    a, b = a0 + q.uniform(-.3, .3), b0 + q.uniform(-.24, .24)
                    x, y, z = math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)
                    r = sz * q.uniform(.5, .8)
                    sph((x * 1.13, y * 1.13, z * 1.13), (r * .62, r * .62, r * .62), "#57c163", seg=24)
            for t in (-1, 1):
                sph((0, 0, t * 1.3), .12, GLD)
        tor((0, 0, 1.85), 1.42, .07, GLD, (90, 0, 0))
    else:                                           # calm & friends: two hands, holding
        look(z=1.4, lens=98, floor=False)
        for t, sk, sl in ((-1, "#f3c9a0", RED), (1, "#a9713f", "#25b5c4")):
            cyl((t * 1.75, 0, 1.35), .5, .9, sl, (0, 90, 0), b=.14)
            tor((t * 1.32, 0, 1.35), .44, .1, WHT, (0, 90, 0))
            tube([(t * 1.35, 0, 1.35), (t * .9, 0, 1.38), (t * .5, -.02, 1.4)], .36, sk)
            sph((t * .42, -.02 - t * .1, 1.4), (.62, .36, .5), sk)
        for n in range(4):                          # his fingers round her hand, hers behind
            sph((.12 + .02 * n, -.42, 1.72 - n * .22), (.36, .14, .12), "#f3c9a0", (0, 0, 0))
        tube([(-.55, -.3, 1.72), (-.25, -.45, 2.0), (.12, -.42, 2.08)], .13, "#f3c9a0")
        tube([(.55, -.1, 1.75), (.3, -.3, 2.06), (.0, -.36, 2.2)], .12, "#a9713f")
        heart((0, -.2, 3.0), .5, RED, .3)
        for x, z, r in ((-.85, 2.75, .2), (.85, 2.8, .22)):
            heart((x, -.1, z), r, PNK, .14)
    fit()


if __name__ == "__main__":
    A.main()
