#!/usr/bin/env python3.11
"""A picture for every game on every shelf, and for the round buttons in the bar.

A tile is PUT TOGETHER out of the pictures the games already use (so the picture
on the shelf is the thing he will meet inside), with letters and numbers like
fridge magnets, and a few small models of its own (`bits`) where a game had none.

    python3 tools/tile-art.py bits --out /tmp/bits            # the small models (Blender)
    python3 tools/tile-art.py shelves --bits /tmp/bits --fonts DIR --maps DIR --out assets/toys

`--fonts` holds fredoka.ttf and mashan.ttf (Fredoka and Ma Shan Zheng, both under
the Open Font License, from the @fontsource packages). `--maps` holds the outlines
of scripts/map-shapes.js as white PNGs (`node tools/tile-maps.js DIR`).
"""
import importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True

BITS = ("hand point eyes ear note glass paw sock shoe sandwich map magnet plane owl umbrella hive helmet hammer trophy flag "
        "piece panda orca eiffel pagoda elephant leaf parrot liberty wall flags pin "
        "tile-zhong tile-fa tile-dots tile-bamboo tile-wan tile-back scroll lantern koi teapot bowl zither mask steamer abacus brush moon envelope basket money lotus sound mute").split()


MAKE = {}           # the models by name, for tools/thing-art.py


def models():
    """The small models. Only this half needs Blender."""
    s = importlib.util.spec_from_file_location("cover_art", os.path.join(HERE, "cover-art.py"))
    C = importlib.util.module_from_spec(s)
    s.loader.exec_module(C)
    A = C.A
    A.TOYS.clear()
    A.PLACES.clear()
    for n in ("mat sph box cyl tor tube lathe poly star heart eye smile cheeks at INK toy look fit pet fish words STEEL GLASS YEL ORA "
              "RED BLU GRN GLD PUR PNK WHT").split():
        globals()[n] = getattr(C, n)
    SKIN, LIP = "#f8caa4", "#eaa985"

    def hand():
        box((0, 0, 1.05), (1.3, .5, 1.15), SKIN, .24)
        for x, h, lean in ((-.48, .78, -.1), (-.16, 1.02, -.03), (.17, .95, .04), (.49, .7, .12)):
            tube([(x, 0, 1.4), (x + lean / 2, 0, 1.4 + h / 2), (x + lean, 0, 1.45 + h)], .185, SKIN)
        tube([(.45, 0, .85), (.85, -.02, 1.05), (1.08, -.04, 1.42)], .2, SKIN)
        cyl((0, 0, .32), .56, .34, RED, b=.12)

    def point():
        box((.25, 0, 1.2), (1.15, .75, 1.12), SKIN, .28)
        tube([(0, -.1, 1.55), (-.8, -.1, 1.57), (-1.5, -.1, 1.56)], .21, SKIN)
        for z in (1.2, .88):
            tube([(.1, -.36, z), (-.32, -.36, z)], .18, SKIN)
        tube([(.35, -.3, 1.62), (.05, -.42, 1.75), (-.22, -.44, 1.94)], .19, SKIN)
        cyl((1.0, 0, 1.2), .56, .42, BLU, (0, 90, 0), b=.12)

    def eyes():
        for t in (-1, 1):
            sph((t * .74, 0, 1.25), (.72, .5, .92), WHT)
            tor((t * .74, .12, 1.25), .7, .07, "#c9d4e6", (90, 0, 0)).scale = (1, 1.27, 1)
            sph((t * .74 + .2, -.38, 1.2), (.36, .2, .44), INK)
            sph((t * .74 + .36, -.58, 1.42), .11, mat(WHT, emit=1.3))

    def ear():
        sph((.05, .1, 1.75), (.98, .4, 1.15), SKIN)
        sph((-.12, .06, .72), (.5, .34, .46), SKIN)
        sph((.02, -.17, 1.72), (.66, .3, .82), LIP)
        tube([(.5, -.42, 1.3), (.62, -.42, 2.0), (.1, -.44, 2.42), (-.45, -.42, 2.1), (-.42, -.44, 1.5), (-.02, -.44, 1.32), (.05, -.42, .98)], .12, SKIN)

    def note():
        for x, z in ((-.62, .42), (.72, .66)):
            sph((x, 0, z), (.46, .32, .34), PUR, (0, -20, 0))
            cyl((x + .36, 0, z + .98), .1, 2.0, PUR, b=.04)
        poly((0, 0, 0), [(-.36, 2.34), (1.18, 2.58), (1.18, 2.14), (-.36, 1.9)], .24, PUR, b=.05)

    def glass():
        with at(-.2, 0, 1.75, ry=-40):
            tor((0, -.1, 0), 1.12, .17, PUR, (90, 0, 0))
            cyl((0, .1, 0), 1.08, .05, "#e4f6ff", (90, 0, 0))
            cyl((0, 0, -1.42), .15, .4, GLD, b=.04)
            cyl((0, 0, -2.1), .22, 1.1, "#5a3fc0", b=.1)

    def paw():
        P = "#9a6238"
        sph((0, 0, .75), (.78, .22, .62), P)
        for x, z, a in ((-.86, 1.35, 24), (-.32, 1.78, 8), (.32, 1.78, -8), (.86, 1.35, -24)):
            sph((x, 0, z), (.27, .18, .37), P, (0, a, 0))

    def sock():
        tube([(-.4, 0, 2.3), (-.4, 0, 1.9), (-.4, 0, 1.25), (-.2, 0, .72), (.4, 0, .56), (1.1, 0, .54)], .46, RED)
        cyl((-.4, 0, 2.6), .56, .46, BLU, b=.14)
        for z in (2.1, 1.7):
            cyl((-.4, 0, z), .485, .16, WHT, b=.04)
        sph((-.42, 0, .74), (.5, .5, .5), BLU)          # its heel and its toe
        sph((1.24, 0, .54), (.62, .5, .5), BLU)

    def shoe():
        sph((.55, 0, .7), (1.0, .56, .54), BLU)
        box((-.5, 0, .98), (1.25, .98, 1.15), BLU, .3)
        sph((-.52, 0, 1.52), (.5, .36, .12), "#1d3f7c")
        sph((1.12, 0, .6), (.5, .52, .42), WHT)
        box((.12, 0, .24), (2.75, 1.12, .3), WHT, .14)
        for k in range(3):
            tube([(.06 + k * .24, -.34, 1.36 - k * .13), (.2 + k * .24, 0, 1.5 - k * .13), (.06 + k * .24, .34, 1.36 - k * .13)], .06, WHT)
        star((-.5, -.52, .92), .32, GLD, .1)

    def sandwich():
        T = [(-1.45, -.75), (1.45, -.75), (0, 1.3)]
        big = lambda k: [(x * k, y * k) for x, y in T]
        for z, k, d, c in ((.3, 1, .42, "#f6d9a4"), (.62, 1.1, .16, "#6cc04a"), (.8, 1.0, .2, "#e8483c"), (.99, 1.06, .16, mat("#ffcf3f", .35)), (1.14, 1.08, .12, "#7ed05a"), (1.44, 1, .46, "#f6d9a4")):
            poly((0, 0, z), big(k), d, c, (0, 0, 0), b=.07)
        for z in (.3, 1.44):
            box((0, -.79, z), (2.86, .14, .43), "#d3954e", .06)
        cyl((.1, -.2, 2.1), .035, 1.1, "#e7c48a", b=0)
        sph((.1, -.2, 2.1), .27, "#7fae3f")
        sph((.1, -.47, 2.12), .1, RED)

    def map_():
        P = "#f6e2b3"
        with at(0, 0, 1.4, ry=-7):
            box((0, 0, 0), (2.7, .1, 2.05), P, .05)
            for x in (-1.4, 1.4):
                cyl((x, -.04, 0), .2, 2.16, "#e6c98c", b=.06)
            for k in range(7):
                t = k / 6
                sph((-.95 + 1.45 * t, -.08, -.55 + .55 * math.sin(t * 4.2)), (.085, .05, .085), "#b5723a")
            for a in (45, -45):
                box((.85, -.1, .22), (.15, .1, .72), RED, .04, (0, a, 0))
            cyl((-.7, -.08, .3), .05, .4, "#8a5a38", b=.01)
            sph((-.7, -.1, .6), (.27, .12, .24), GRN)

    def magnet():
        tube([(-.82, 0, .95), (-.82, 0, 1.7), (-.6, 0, 2.5), (.6, 0, 2.5), (.82, 0, 1.7), (.82, 0, .95)], .36, RED)
        for t in (-1, 1):
            cyl((t * .82, 0, 1.0), .39, .56, STEEL, b=.05)
            for dx, dz, a in ((-.2, .5, 10), (.22, .28, 40)):
                poly((t * .82 + dx, -.1, dz), [(.24 * math.cos(math.pi * k / 3 + a), .24 * math.sin(math.pi * k / 3 + a)) for k in range(6)], .2, GLD, b=.03)
                cyl((t * .82 + dx, -.2, dz), .1, .06, "#8a6510", (90, 0, 0), b=.01)

    def plane():
        with at(0, 0, 1.45, ry=-14):
            sph((0, 0, 0), (1.6, .52, .52), WHT)
            sph((-.1, -.02, -.12), (1.45, .5, .43), BLU)
            poly((-1.2, 0, .3), [(-.45, 1.0), (-.05, 1.0), (.55, 0), (-.25, 0)], .14, RED, b=.05)
            poly((-1.25, 0, .12), [(-.4, -.75), (.0, -.75), (.4, 0), (.0, .75), (-.4, .75), (-.1, 0)], .1, RED, (0, 0, 0), b=.04)
            poly((.1, 0, -.16), [(-.75, -1.9), (-.2, -1.9), (.55, -.3), (.55, .3), (-.2, 1.9), (-.75, 1.9), (-.3, 0)], .14, "#dfe7f5", (0, 0, 0), b=.05)
            cyl((.12, -1.0, -.36), .22, .62, RED, (0, 90, 0), b=.08)
            for k in range(5):
                cyl((-.6 + k * .32, -.47, .14), .1, .08, "#4a6fb0", (90, 0, 0), b=.02)
            sph((1.12, -.26, .16), (.26, .2, .14), "#4a6fb0")

    def owl():
        B = "#a5714a"
        sph((0, .1, 1.25), (1.1, .9, 1.25), B)
        sph((0, -.52, .85), (.72, .42, .72), "#f3dcb5")
        for t in (-1, 1):
            sph((t * .46, -.62, 1.85), (.5, .22, .5), "#fff3dc")
            sph((t * .44, -.8, 1.85), (.29, .12, .31), INK)
            sph((t * .44 + .1, -.9, 1.97), .09, mat(WHT, emit=1.3))
            sph((t * 1.0, -.05, 1.05), (.28, .6, .78), "#8a5b38", (0, t * 12, 0))
            cyl((t * .62, 0, 2.46), .24, .5, B, (0, t * 24, 0), r2=.02, b=.02)
            for k in (-1, 0, 1):
                sph((t * .4 + k * .15, -.7, .1), (.1, .2, .1), ORA)
        cyl((0, -.92, 1.6), .15, .32, ORA, (150, 0, 0), r2=.02, b=.02)
        for x, z in ((-.25, 1.0), (.25, 1.0), (0, .75), (-.35, .6), (.35, .6)):
            sph((x, -.9 + abs(x) * .2, z), (.1, .05, .06), "#d9b27c")

    def umbrella():
        n = 8
        for k in range(n):
            a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
            vs, fs = [], []
            for i in range(9):
                q = i / 8 * math.pi / 2
                for j in range(5):
                    a = a0 + (a1 - a0) * j / 4
                    r = 1.6 * math.sin(q) * (1 - .05 * math.sin(math.pi * j / 4) * i / 8)
                    vs.append((r * math.cos(a), r * math.sin(a), 1.55 + 1.15 * math.cos(q) + .14 * math.sin(math.pi * j / 4) * (i / 8) ** 3))
            for i in range(8):
                for j in range(4):
                    v = i * 5 + j
                    fs.append((v, v + 1, v + 6, v + 5))
            A.mesh(vs, fs, (RED, GLD, BLU, GRN)[k % 4])
        cyl((0, 0, 2.78), .07, .3, "#5a4632", b=.02)
        cyl((0, 0, 1.35), .07, 2.4, "#8a97ad", b=0)
        tube([(0, 0, .3), (0, 0, 0), (.22, 0, -.16), (.42, 0, .02), (.42, 0, .2)], .1, "#7a4a28")

    def hive():
        for k, r in enumerate((1.0, 1.14, 1.12, .98, .72, .38)):
            tor((0, 0, .32 + k * .4), max(.05, r - .26), .29, "#f4b63a" if k % 2 else "#ffc94d")
        sph((0, -1.06, .62), (.34, .2, .36), "#5a3413")
        sph((0, 0, 2.55), (.2, .2, .16), "#ffc94d")

    def helmet():
        sph((0, .1, .5), (1.5, 1.6, .2), "#d92f2f")
        lathe([(1.12, .5), (1.1, .9), (.92, 1.5), (.5, 1.92), (0, 2.02)], lambda z: RED)
        tube([(0, -1.1, 1.0), (0, -.75, 1.85), (0, .1, 2.15), (0, .9, 1.7)], .15, "#c22525")
        poly((0, -1.16, 1.12), [(-.42, .46), (.42, .46), (.42, -.05), (0, -.5), (-.42, -.05)], .16, GLD, b=.05)
        star((0, -1.27, 1.16), .26, RED, .08)
        cyl((0, 0, .66), 1.15, .14, GLD, b=.04)

    def hammer():
        with at(0, 0, 1.4, ry=32):
            tube([(0, 0, -1.4), (0, 0, 0), (0, 0, .9)], .17, "#e8944a")
            cyl((0, 0, -1.0), .23, .8, BLU, b=.1)
            box((.1, 0, 1.05), (.9, .46, .5), STEEL, .08)
            cyl((.75, 0, 1.05), .32, .34, STEEL, (0, 90, 0), b=.05)
            for y in (-.13, .13):
                tube([(-.3, y, 1.1), (-.75, y, 1.08), (-1.05, y, .8)], .1, STEEL)

    def trophy():
        lathe([(0, .8), (.2, .82), (.16, 1.1), (.55, 1.3), (.95, 1.9), (1.0, 2.7), (.9, 2.74), (.86, 2.6), (0, 2.5)], lambda z: mat(GLD, .22, .6, metal=.25))
        for t in (-1, 1):
            tube([(t * .92, 0, 2.5), (t * 1.5, 0, 2.55), (t * 1.45, 0, 1.75), (t * .72, 0, 1.6)], .1, mat(GLD, .22, .6, metal=.25))
        cyl((0, 0, .66), .5, .3, GLD, b=.08)
        box((0, 0, .28), (1.35, 1.1, .5), "#6b4a34", .08)
        star((0, -1.02, 2.12), .46, RED, .16)

    def flag():
        cyl((-1.2, 0, 1.5), .08, 3.1, "#8a97ad", b=.03)
        sph((-1.2, 0, 3.1), .16, GLD)
        for i in range(5):
            for j in range(4):
                box((-.88 + i * .5, .16 * math.sin(i * 1.3), 1.38 + j * .44 + .07 * math.sin(i * 1.2)), (.52, .12, .45), INK if (i + j) % 2 else WHT, .02, (0, 0, 8 * math.cos(i * 1.3)))

    def piece():
        pts, S, R = [], 1.0, .36
        def side(ax, ay, bx, by, out):                # one side of the square, with its knob
            ux, uy = (bx - ax) / (2 * S), (by - ay) / (2 * S)
            nx, ny = uy, -ux
            pts.append((ax, ay))
            mx, my = (ax + bx) / 2, (ay + by) / 2
            for k in range(17):
                a = math.radians(215 - 250 * k / 16)
                pts.append((mx + ux * R * math.cos(a) + nx * out * (.27 + R * math.sin(a)), my + uy * R * math.cos(a) + ny * out * (.27 + R * math.sin(a))))
        side(-S, S, S, S, -1)
        side(S, S, S, -S, -1)
        side(S, -S, -S, -S, 1)
        side(-S, -S, -S, S, 1)
        with at(0, 0, 1.5, ry=0):
            poly((0, 0, 0), pts, .5, "#ffffff", b=.08)

    def panda():
        W_, B_ = "#fdfdfd", "#2e2c38"
        sph((0, .1, .95), (.95, .8, 1.0), W_)
        sph((0, .12, 1.45), (.92, .74, .4), B_)
        for t in (-1, 1):
            sph((t * .62, -.5, .32), (.36, .56, .34), B_, (0, 0, t * -16))
            sph((t * .66, -1.0, .38), (.22, .08, .24), "#ffb7c5")
            sph((t * .8, .1, 2.98), .3, B_)
            sph((t * .38, -.72, 2.42), (.28, .17, .34), B_, (0, t * -24, 0))
            eye((t * .35, -.87, 2.45), .13, white=False)
            tube([(t * .85, -.1, 1.5), (t * .8, -.6, 1.2), (t * .3, -.95, 1.3)], .23, B_)
        sph((0, 0, 2.3), (1.05, .88, .86), W_)
        sph((0, -.76, 2.08), (.36, .22, .24), W_)
        sph((0, -.98, 2.18), (.11, .06, .08), INK)
        smile((0, -.96, 2.04), .15, .026)
        cheeks(.7, -.66, 2.04, .14)
        tube([(-.55, -1.12, .95), (.6, -1.12, 1.75)], .11, "#6fbf45")
        for x, z, a in ((.62, 1.95, 30), (.8, 1.72, 80), (.45, 1.88, -20)):
            sph((x, -1.14, z), (.1, .05, .26), "#4ea53a", (0, a, 0))

    def orca():
        with at(0, 0, 1.3, ry=-10):
            sph((0, 0, 0), (1.55, .85, .88), "#23283a")
            sph((.12, -.2, -.3), (1.32, .72, .62), WHT)
            sph((.72, -.68, .3), (.34, .14, .17), WHT, (0, 18, 0))
            eye((.98, -.66, .08), .13, white=False)
            smile((1.05, -.68, -.2), .24, .04)
            cheeks(0, -.66, -.14, .13, mid=.74)
            poly((-.12, .05, .72), [(-.5, 0), (.35, 0), (-.35, .95)], .2, "#23283a", b=.07)
            sph((.05, -.85, -.42), (.5, .22, .2), "#23283a", (0, 36, 0))
            tube([(-1.2, 0, .1), (-1.7, 0, .3), (-1.95, 0, .62)], .26, "#23283a", taper=[1, .8, .5])
            for a in (-52, 28):
                sph((-2.05 + .22 * math.cos(math.radians(a)) - .1, 0, .78), (.46, .18, .2), "#23283a", (0, a, 0))
        for x, s_ in ((-.8, .2), (-.45, .28), (.0, .22), (.5, .27), (.95, .2)):
            sph((x, -.7, .16), (s_ * 1.2, s_, s_), "#8fd3ff")

    def eiffel():
        C_ = "#c08f55"
        for sx in (-1, 1):
            for sy in (-1, 1):
                tube([(sx * 1.05, sy * .8, 0), (sx * .62, sy * .46, .8), (sx * .3, sy * .24, 1.7), (sx * .08, sy * .06, 3.0)], .13, C_)
        for z, w in ((.92, 1.36), (1.72, .82)):
            box((0, 0, z), (w, w * .85, .2), "#d9a866", .04)
        for z, w in ((.35, .8), (1.3, .42), (2.2, .2)):
            for a in (34, -34):
                box((0, -w * .72, z + .1), (.07, .07, w * 1.35), C_, .02, (0, a, 0))
        tube([(-.62, -.62, .18), (-.4, -.6, .74), (.4, -.6, .74), (.62, -.62, .18)], .08, C_)
        cyl((0, 0, 3.15), .1, .7, C_, r2=.03, b=.01)
        box((0, 0, 2.72), (.36, .32, .16), "#d9a866", .04)

    def pagoda():
        R_ = "#d8402f"
        box((0, 0, .12), (2.4, 2.0, .24), "#cfc3ad", .06)
        for z, w in ((.24, 1.5), (1.24, 1.16), (2.14, .86)):
            box((0, 0, z + .32), (w, w * .8, .7), "#fff1d6", .03)
            for x in (-w / 2, w / 2):
                cyl((x, -w * .4, z + .32), .07, .7, R_, b=.01)
            box((0, -w * .41, z + .27), (w * .26, .06, .54), "#7a3420", .02)
            cyl((0, 0, z + .78), w * .98, .34, R_, (0, 0, 45), r2=w * .5, b=.04, v=4)
            for sx in (-1, 1):
                sph((sx * w * .7, -w * .66, z + .7), (.12, .12, .1), GLD)
        cyl((0, 0, 3.2), .1, .6, GLD, r2=.02, b=.01)
        sph((0, 0, 3.0), .16, GLD)

    def elephant():
        E_ = "#9db4cc"
        def x():
            for t in (-1, 1):
                sph((t * 1.12, .05, 2.2), (.66, .2, .78), E_, (0, t * 10, 0))
                sph((t * 1.12, -.12, 2.18), (.48, .12, .58), "#f4b8c4", (0, t * 10, 0))
                tube([(t * .34, -.9, 1.78), (t * .4, -1.2, 1.62), (t * .42, -1.32, 1.8)], .1, WHT, taper=[1, .8, .3])
            tube([(0, -.8, 1.95), (0, -1.2, 1.55), (.05, -1.25, 1.1), (.35, -1.3, .95), (.6, -1.3, 1.2)], .25, E_, taper=[1.15, 1, .85, .75, .68])
        pet(E_, "#c7d6e6", x)

    def leaf():
        H = [(0, 1.42), (.2, 1.0), (.46, 1.12), (.38, .5), (.7, .82), (.78, .62), (1.16, .68), (1.04, .34), (1.26, .2), (.66, -.3), (.74, -.54), (.12, -.46)]
        with at(0, 0, 1.5, ry=14):
            poly((0, 0, 0), H + [(-x, z) for x, z in H[:0:-1]], .3, RED, b=.05)
            tube([(0, -.05, -.4), (.04, -.05, -.9), (.16, -.05, -1.4)], .08, "#b8301f")
            for a, b in ((0, 1.0), (.85, .42), (-.85, .42)):
                tube([(0, -.16, -.3), (a, -.16, b)], .035, "#ff9c86")

    def parrot():
        sph((0, 0, 1.35), (.82, .72, 1.15), RED)
        sph((0, -.05, 2.35), (.72, .66, .66), RED)
        sph((.0, -.5, 1.2), (.52, .32, .78), "#ff8a5c")
        for t in (-1, 1):
            sph((t * .36, -.5, 2.42), (.26, .14, .28), WHT)
            eye((t * .36, -.6, 2.42), .13, white=False)
            for k, c in enumerate((BLU, GRN, GLD)):
                sph((t * (.8 - k * .02), -.05 - k * .1, 1.25 + k * .24), (.24, .46, .68 - k * .14), c, (0, t * 14, 0))
            for k in range(3):
                sph((t * .3 + (k - 1) * .13, -.62, .32), (.08, .16, .1), "#7a7f90")
        sph((0, -.78, 2.2), (.2, .3, .26), "#3a3a48")
        for k, c in enumerate((BLU, RED, GLD)):
            sph(((k - 1) * .22, .35, .2), (.14, .12, .8), c, (0, (k - 1) * -14, 0))
        tube([(-1.5, -.45, .2), (0, -.45, .22), (1.5, -.45, .16)], .15, "#8a5a38")
        for x in (-1.35, 1.3):
            sph((x, -.5, .42), (.3, .12, .16), GRN, (0, -30 if x > 0 else 30, 0))

    def liberty():
        M = "#7fd0b8"
        box((0, 0, .2), (1.9, 1.5, .4), "#d9c8a8", .06)
        lathe([(.86, .4), (.7, 1.0), (.62, 1.7), (.4, 2.0), (0, 2.05)], lambda z: M)
        for k in range(5):
            a = -.9 + k * .45
            tube([(.8 * math.sin(a), -.8 * math.cos(a), .45), (.62 * math.sin(a), -.62 * math.cos(a), 1.6)], .07, "#6abfa6")
        sph((0, -.05, 2.42), (.5, .46, .52), "#9be0cb")
        for t in (-1, 1):
            eye((t * .19, -.46, 2.46), .08, white=False)
        smile((0, -.5, 2.27), .12, .024)
        cyl((0, 0, 2.7), .52, .16, GLD, b=.04)
        for k in range(7):
            a = math.radians(-78 + k * 26)
            cyl((.72 * math.sin(a), 0, 2.72 + .62 * math.cos(a)), .1, .56, GLD, (0, math.degrees(a), 0), r2=.01, b=.01)
        tube([(.5, -.1, 1.75), (.95, -.1, 2.1), (1.05, -.1, 2.8)], .17, M)
        cyl((1.05, -.1, 3.05), .14, .4, GLD, r2=.27, b=.03)
        sph((1.05, -.1, 3.45), (.22, .22, .34), mat("#ff9b2e", .5, 0, 1.0))
        tube([(-.5, -.1, 1.75), (-.8, -.4, 1.4), (-.45, -.7, 1.3)], .16, M)
        box((-.42, -.78, 1.42), (.5, .12, .68), "#6abfa6", .04, (0, 12, 0))

    def wall():
        S_, D_ = "#d9b98a", "#b98f5e"
        sph((-.4, .7, -.35), (2.4, 1.3, 1.3), "#7cc45c")
        sph((1.5, .3, -.5), (1.6, 1.2, 1.1), "#93d070")
        def run(a, b, n):
            for k in range(n):
                t, u = k / n, (k + 1) / n
                x, y, z = [a[i] + (b[i] - a[i]) * (t + u) / 2 for i in range(3)]
                w = abs(b[0] - a[0]) / n
                box((x, y, z - .42), (w * 1.04, .62, 1.0), S_, .03)
                box((x, y - .27, z + .17), (w * .55, .14, .24), D_, .02)
                box((x, y + .27, z + .17), (w * .55, .14, .24), D_, .02)
        run((-2.1, -.55, .75), (-.55, -.1, 1.5), 5)
        run((.55, -.1, 1.45), (2.1, -.5, .55), 5)
        box((0, 0, 1.45), (1.3, 1.1, 1.9), S_, .04)
        box((0, 0, 2.42), (1.5, 1.3, .16), D_, .03)
        for k in range(4):
            box((-.6 + k * .4, -.55, 2.62), (.24, .16, .28), S_, .03)
            box((-.6 + k * .4, .55, 2.62), (.24, .16, .28), S_, .03)
        for x in (-.32, .32):
            box((x, -.54, 1.75), (.26, .08, .4), "#6b4a2c", .06)
        box((0, -.54, .95), (.44, .08, .66), "#6b4a2c", .1)

    def flags():
        for t, tilt in ((-1, -20), (1, 20)):
            with at(t * .15, t * .12, 0, ry=tilt):
                cyl((0, 0, 1.7), .075, 3.4, "#b98a58", b=.02)
                sph((0, 0, 3.42), .14, GLD)
                with at(t * 1.1, 0, 2.5, s=1.25, ry=-tilt * .35):
                    if t < 0:
                        box((0, .05, 0), (1.87, .08, 1.27), "#c3cfe4", .05)
                        box((0, 0, 0), (1.75, .1, 1.15), WHT, .05)
                        cyl((0, -.06, 0), .34, .06, RED, (90, 0, 0), b=.02)
                    else:
                        for k, c in enumerate(("#2f5fd0", WHT, RED)):
                            box(((k - 1) * .58, 0, 0), (.6, .1, 1.15), c, .04)

    def pin():
        lathe([(0, 0), (.1, .1), (.5, .95), (.86, 1.6), (.95, 2.1), (.84, 2.55), (.5, 2.9), (0, 3.02)], lambda z: RED)
        cyl((0, -.86, 2.08), .46, .3, WHT, (90, 0, 0), b=.08)

    # ---- for 华丽 ----
    def tile(k):
        ZH = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
        def zi(t, z, size, c):
            o = words(t, (0, -.53, z), size, c, .06)
            o.data.font = A.bpy.data.fonts.load(ZH, check_existing=True)
            o.data.offset = .035 * size if t in "中五" else .004          # a busy character closes up if it is made bolder
            o.data.bevel_depth = .01 if t in "中五" else 0
        with at(0, 0, 1.45, rz=-20):
            box((0, .34, 0), (2.0, .62, 2.7), "#2f9e63", .16)
            if k == "back":
                return
            box((0, -.14, 0), (2.0, .74, 2.7), "#fffdf5", .16)
            if k == "zhong":
                zi("中", 0, 1.75, "#d92b2b")
            elif k == "fa":
                zi("發", 0, 1.9, "#1f8f4e")
            elif k == "wan":
                zi("五", .62, 1.0, "#2a2f4a")
                zi("萬", -.58, 1.2, "#d92b2b")
            elif k == "dots":
                for x, z, c in ((-.5, .8, BLU), (.5, .8, GRN), (0, 0, RED), (-.5, -.8, GRN), (.5, -.8, BLU)):
                    cyl((x, -.52, z), .34, .06, c, (90, 0, 0), b=.02)
                    cyl((x, -.56, z), .2, .05, "#fffdf5", (90, 0, 0), b=.02)
                    cyl((x, -.59, z), .1, .05, c, (90, 0, 0), b=.02)
            elif k == "bamboo":
                for x, z, c in ((0, .64, RED), (-.45, -.6, "#1f8f4e"), (.45, -.6, "#1f8f4e")):
                    for dz in (-.26, .26):
                        sph((x, -.52, z + dz), (.17, .07, .3), c)
                    sph((x, -.54, z), (.2, .07, .07), c)

    def scroll():
        box((0, 0, 1.6), (1.9, .06, 2.6), "#fbf0d2", .02)
        box((0, .03, 1.6), (2.14, .05, 2.75), "#c8432f", .02)
        for z in (3.0, .2):
            cyl((0, -.02, z), .16, 2.3, "#7a3b22", (0, 90, 0), b=.03)
            for t in (-1, 1):
                sph((t * 1.26, -.02, z), (.16, .18, .18), GLD)
        tube([(-.55, 0, 3.08), (0, 0, 3.6), (.55, 0, 3.08)], .035, "#c8432f")

    def lantern():
        A.J.lantern((0, 0, 1.6), 1.9, e=.35)

    def koi():
        O_ = "#f4632c"
        with at(0, 0, 1.4, ry=-16):
            sph((.1, 0, 0), (1.35, .68, .78), O_)
            sph((.2, -.24, -.24), (1.1, .5, .5), "#fff3e6")
            for x, z, r in ((.35, .5, .42), (-.55, .28, .36)):
                sph((x, -.4, z), (r, .22, r * .6), "#fff3e6")
            for a, l in ((38, 1.0), (0, .8), (-38, 1.0)):
                sph((-1.35 - .45 * math.cos(math.radians(a)), .02, .55 * math.sin(math.radians(a))), (.72 * l, .1, .26), O_, (0, -a, 0))
            sph((-.1, .05, .85), (.6, .1, .34), O_, (0, 14, 0))
            sph((.1, -.68, -.36), (.42, .1, .22), O_, (0, 40, 0))
            eye((.98, -.52, .2), .19)
            smile((1.18, -.52, -.12), .16, .04)
            cheeks(0, -.6, -.1, .12, mid=.78)
            for z in (-.1, -.3):
                tube([(1.36, -.3, z), (1.7, -.36, z - .1), (1.86, -.36, z - .36)], .045, O_)

    def teapot():
        K = "#a8502f"
        with at(-.35, .2, 0):
            lathe([(.62, .1), (1.0, .35), (1.22, .9), (1.1, 1.4), (.66, 1.72), (0, 1.76)], lambda z: K)
            lathe([(.62, 1.7), (.5, 1.88), (.16, 1.98), (0, 2.0)], lambda z: "#8f4125")
            sph((0, 0, 2.1), .16, "#8f4125")
            tube([(1.0, 0, .8), (1.45, 0, 1.0), (1.62, 0, 1.55)], .2, K, taper=[1.2, .9, .6])
            tube([(-1.05, 0, 1.3), (-1.75, 0, 1.45), (-1.7, 0, .6), (-1.08, 0, .55)], .13, K)
        with at(1.5, -.8, 0):
            lathe([(.28, .04), (.42, .12), (.62, .62), (.56, .64), (.4, .3), (0, .26)], lambda z: "#e9f5ea")
            cyl((0, 0, .52), .5, .05, "#c98a2e", b=.01)
            for x in (-.14, .16):
                tube([(x, 0, .8), (x + .1, 0, 1.05), (x - .1, 0, 1.3), (x + .04, 0, 1.55)], .05, mat("#ffffff", .9, 0, .4))

    def bowl():
        lathe([(.45, .02), (.5, .16), (1.0, .5), (1.32, 1.12), (1.24, 1.16), (.9, .7), (0, .6)], lambda z: "#e2463a" if z > .2 else "#fff3dc")
        q = random.Random(3)
        sph((0, 0, 1.02), (1.16, 1.16, .55), "#fffdf6")
        for _ in range(46):
            a, r = q.uniform(0, 6.28), q.uniform(0, 1.0)
            sph((r * math.cos(a), r * math.sin(a), 1.1 + .46 * (1 - r * r)), (.12, .07, .06), WHT, (0, 0, q.uniform(0, 180)))
        for d in (0, .26):
            tube([(-.2 + d, -.5, 1.25), (1.9 + d * .6, .3, 2.75)], .075, "#7a3b22")
        tor((0, 0, .82), 1.18, .05, GLD)

    def zither():
        with at(0, 0, 1.1, rz=16, rx=26):
            box((0, 0, 0), (3.6, 1.25, .34), "#8f4a2a", .1)
            box((0, 0, .16), (3.3, 1.02, .08), "#c67f48", .03)
            for k in range(6):
                y = -.4 + k * .16
                tube([(-1.7, y, .28), (1.7, y, .28)], .018, "#fff3d0")
                box((-1.0 + k * .33, y, .28), (.1, .12, .2), "#fff3dc", .02)
            for x in (-1.72, 1.72):
                box((x, 0, .12), (.18, 1.2, .3), "#5a2a18", .05)
        for x, y in ((-1.3, -.3), (1.3, .4)):
            box((x, y, .3), (.2, .7, .7), "#5a2a18", .05)

    def mask():
        sph((0, 0, 1.5), (1.15, .5, 1.45), "#fffaf2")
        for t in (-1, 1):
            sph((t * .52, -.3, 1.25), (.5, .28, .72), "#e5392f", (0, t * 16, 0))
            sph((t * .46, -.48, 1.66), (.36, .14, .17), INK, (0, t * -16, 0))
            sph((t * .44, -.6, 1.66), (.13, .07, .1), WHT)
            tube([(t * .16, -.52, 1.95), (t * .5, -.5, 2.2), (t * .92, -.32, 2.42)], .11, INK, taper=[.6, 1, .5])
        sph((0, -.5, 2.42), (.18, .12, .36), "#e5392f")
        sph((0, -.55, 1.3), (.15, .14, .32), "#fffaf2")
        sph((0, -.52, .72), (.28, .1, .13), "#c81f1f")
        tor((0, 0, 1.5), 1.1, .09, GLD, (90, 0, 0)).scale = (1, 1.3, 1)
        for k in range(5):
            a = math.radians(-44 + 22 * k)
            sph((1.2 * math.sin(a), 0, 1.6 + 1.5 * math.cos(a)), .17, (BLU, GLD, RED, GLD, BLU)[k])

    def steamer():
        for z, h in ((.3, .6),):
            cyl((0, 0, z), 1.5, h, "#e0b26b", b=.05)
            for k in (.1, .5):
                tor((0, 0, k), 1.5, .07, "#b9823f")
        cyl((0, 0, .6), 1.36, .06, "#f3d9a0", b=.01)
        for x, y in ((-.62, .15), (.62, .15), (0, -.62)):
            sph((x, y, .9), (.56, .52, .42), "#ffeed3")
            for k in range(6):
                a = k * math.pi / 3
                tube([(x + .3 * math.cos(a), y + .3 * math.sin(a), 1.2), (x + .04 * math.cos(a + .5), y + .04 * math.sin(a + .5), 1.36)], .05, "#efe2cb")
            sph((x, y, 1.34), .1, "#f2a0a0")
        for x in (-.5, .1, .7):
            tube([(x, 0, 1.7), (x + .16, 0, 2.0), (x - .16, 0, 2.3), (x + .06, 0, 2.6)], .08, mat("#ffffff", .9, 0, .4))

    def abacus():
        W_ = "#a0592c"
        for x in (-1.5, 1.5):
            box((x, 0, 1.2), (.2, .4, 2.3), W_, .05)
        for z in (.12, 1.62, 2.28):
            box((0, 0, z), (3.1, .36 if z != 1.62 else .28, .18), W_, .05)
        for k in range(5):
            x = -1.12 + k * .56
            cyl((x, 0, 1.2), .035, 2.2, "#e8c98a", b=0)
            up = (2, 4, 1, 3, 0)[k]
            for j in range(4):
                z = .34 + j * .23 if j < 4 - up else 1.42 - (3 - j) * .23
                sph((x, 0, z), (.24, .24, .11), (RED, GLD, GRN, BLU, PNK)[k])
            sph((x, 0, 1.84 if k % 2 else 2.06), (.24, .24, .11), (RED, GLD, GRN, BLU, PNK)[k])

    def brush():
        with at(.2, 0, 1.7, ry=34):
            cyl((0, 0, .75), .15, 2.1, "#c98a3e", b=.04)
            sph((0, 0, 1.85), .15, RED)
            cyl((0, 0, -.38), .2, .26, INK, b=.03)
            lathe([(.2, -.5), (.3, -.85), (.2, -1.3), (0, -1.65)], lambda z: "#2a2734" if z < -.95 else "#f3e6d0")
        box((.75, .1, .2), (1.6, 1.3, .36), "#3a3a48", .1)
        cyl((.75, .05, .38), .5, .04, "#17161f", b=.01)

    def moon():
        sph((0, 0, 1.6), 1.45, "#ffe08a", seg=64)
        for x, z, r in ((-.6, .55, .34), (.5, .75, .2), (.62, -.2, .3), (-.25, -.6, .24), (-.85, -.25, .16), (.15, .2, .13)):
            y = -math.sqrt(1.45 ** 2 - x * x - z * z)
            sph((x, y * .97, 1.6 + z), (r, r * .5, r), "#f2c963")

    def envelope():
        with at(0, 0, 1.5, ry=-8):
            box((0, 0, 0), (1.9, .2, 2.7), "#e0312b", .1)
            poly((0, -.11, 1.32), [(-.93, 0), (.93, 0), (.93, -.25), (0, -.85), (-.93, -.25)], .08, "#f2574c", b=.03)
            cyl((0, -.17, -.12), .62, .1, mat(GLD, .25, .5), (90, 0, 0), b=.03)
        for x, y in ((.95, -.35), (1.3, -.1), (-1.15, -.3)):
            cyl((x, y, .12), .32, .14, mat(GLD, .25, .5), b=.04)

    def basket():
        lathe([(1.0, .05), (1.3, .9), (1.38, 1.0), (1.2, 1.0), (.9, .3), (0, .3)], lambda z: "#d9a256")
        for z in (.3, .6, .9):
            tor((0, 0, z), 1.06 + z * .3, .06, "#b87f38")
        for a in range(6):
            sph((-.45 + .3 * math.cos(a * 1.05), .1 + .3 * math.sin(a * 1.05), 1.5), (.3, .2, .75), "#9ad36a", (12 * math.sin(a * 1.05), 14 * math.cos(a * 1.05), 0))
        sph((-.45, .1, 1.35), (.42, .4, .6), "#f4fbe6")
        for x, y, a in ((.45, -.35, 20), (.75, -.1, 34)):
            with at(x, y, 1.15, ry=a):
                cyl((0, 0, .1), .07, 1.0, "#ff8a2e", (180, 0, 0), r2=.24, b=.05)
                for k in (-1, 0, 1):
                    tube([(0, 0, .6), (k * .16, 0, 1.0)], .06, GRN)
        for x, y in ((.1, -.75), (-.55, -.7)):
            sph((x, y, 1.12), .32, "#e8453a")
            star((x, y - .1, 1.42), .16, GRN, .06, (0, 0, 0))

    def money():
        for k, (a, c) in enumerate(((-16, "#ff9aa6"), (2, "#f76f80"), (20, "#ff9aa6"))):
            with at((k - 1) * .4, .1 * (2 - k), 1.45, ry=a):
                box((0, 0, 0), (1.3, .08, 2.3), c, .05)
                box((0, -.05, 0), (1.06, .04, 2.02), "#ffd9dd", .04)
                cyl((0, -.08, 0), .36, .05, c, (90, 0, 0), b=.02)
        for x, z in ((-.95, .3), (1.15, .3), (.95, .72)):
            cyl((x, -.6, z), .36, .16, mat(GLD, .25, .5), (76, 0, 0), b=.04)

    def lotus():
        sph((0, 0, .12), (1.7, 1.4, .1), "#4fb06a")
        for n, r, h, t, c in ((9, .95, .95, 62, "#ff9cc4"), (8, .6, 1.2, 36, "#ffb8d5"), (6, .3, 1.3, 14, "#ffd6e6")):
            for k in range(n):
                a = 2 * math.pi * (k + (n % 2) * .5) / n
                with at(0, 0, .2, rz=math.degrees(a)):
                    with at(r * .55, 0, 0, ry=t):
                        sph((0, 0, h * .55), (.12, .36, h * .6), c)
        sph((0, -.1, .75), (.26, .26, .2), GLD)

    def sound(off=False):
        c = "#8d97ad" if off else BLU
        box((-1.0, 0, 1.4), (.7, .8, .95), "#5a6480" if off else "#2766c4", .12)
        cyl((-.25, 0, 1.4), .5, 1.1, c, (0, 90, 0), r2=1.12, b=.08)
        cyl((.33, 0, 1.4), .95, .06, "#dfe8f7", (0, 90, 0), b=.02)
        if off:
            for a in (45, -45):
                box((1.35, -.2, 1.4), (.24, .24, 1.35), RED, .1, (0, a, 0))
        else:
            for r in (.55, 1.0):
                tube([(.75 + r * .55 * math.cos(q), -.2, 1.4 + r * math.sin(q)) for q in [math.radians(-58 + 14.5 * k) for k in range(9)]], .11, GLD)

    make = dict(hand=hand, point=point, eyes=eyes, ear=ear, note=note, glass=glass, paw=paw, sock=sock, shoe=shoe, sandwich=sandwich, map=map_, magnet=magnet,
                plane=plane, owl=owl, umbrella=umbrella, hive=hive, helmet=helmet, hammer=hammer, trophy=trophy, flag=flag, piece=piece, panda=panda, orca=orca,
                eiffel=eiffel, pagoda=pagoda, elephant=elephant, leaf=leaf, parrot=parrot, liberty=liberty, wall=wall, flags=flags, pin=pin, scroll=scroll,
                lantern=lantern, koi=koi, teapot=teapot, bowl=bowl, zither=zither, mask=mask, steamer=steamer, abacus=abacus, brush=brush, moon=moon,
                envelope=envelope, basket=basket, money=money, lotus=lotus, sound=sound, mute=lambda: sound(True),
                **{"tile-" + k: (lambda k=k: tile(k)) for k in "zhong fa dots bamboo wan back".split()})
    MAKE.update(make)
    FLOATS = "eyes ear note glass paw magnet plane leaf pin sound mute piece point lantern moon flags".split()
    STRAIGHT = "scroll piece paw pin eyes note leaf sound mute".split()      # seen flat on: something is drawn on it, or it is a sign

    @toy(220, 220, len(BITS), 10)
    def t_bits(i):
        n = BITS[i]
        look(z=1.4, lens=96, floor=n not in FLOATS, y=1.4 if n in STRAIGHT else 3.2)
        make[n]()
        fit(.05)
    return A


if __name__ == "__main__":
    if "shelves" in sys.argv:
        s = importlib.util.spec_from_file_location("tile_sheets", os.path.join(HERE, "tile-sheets.py"))
        m = importlib.util.module_from_spec(s)
        s.loader.exec_module(m)
        m.main()
    else:
        models().main()
