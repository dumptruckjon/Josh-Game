#!/usr/bin/env python3.11
"""The small models on Gobble Hole's doors: one for each place that none of the
other pictures could show (a fire truck, the big top, a volcano…). The same
workshop as tools/tile-art.py, and the doors are put together there too:

    python3 tools/hole-art.py hbits --out /tmp/bits           # the models (Blender)
    python3 tools/tile-art.py shelves --only hole --bits /tmp/bits …
"""
import importlib.util, math, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True

BITS = ("teddy tractor ball tub firetruck signal slide volcano cart anchor palm crystals cactus minecart toadstool temple bigtop joystick "
        "beanstalk flask jacko candy ghost manor hospital police ring copter tow boat peach sampan snowflake icecastle hotel hedge gong "
        "storybook sunny").split()   # (these two are for Word Cards' menu)


MAKE = {}           # the models by name, for tools/thing-art.py


def models():
    s = importlib.util.spec_from_file_location("cover_art", os.path.join(HERE, "cover-art.py"))
    C = importlib.util.module_from_spec(s)
    s.loader.exec_module(C)
    A = C.A
    A.TOYS.clear()
    A.PLACES.clear()
    for n in "mat sph box cyl tor tube lathe poly star heart eye smile cheeks at INK toy look fit words YEL ORA RED BLU GRN GLD PUR PNK WHT STEEL GLASS".split():
        globals()[n] = getattr(C, n)
    for n in "wheel tree pine flower rock shroom cloud".split():
        globals()[n] = getattr(A, n)
    DARK, WOOD = "#3a3a48", "#a86a3a"
    lit = lambda c, e=1.0: mat(c, .5, 0, e)

    def face(x, y, z, r=.1, w=.2, gap=.3):
        for t in (-1, 1):
            eye((x + t * gap, y, z), r, white=False)
        smile((x, y - .02, z - r * 1.7), w, r * .28)

    # ---- things that drive (they all face right)
    def car(body, roof, z=.36, l=2.7, h=.72):
        box((0, 0, z + h / 2), (l, 1.24, h), body, .2)
        for x in (-l * .3, l * .3):
            for y in (-.6, .6):
                wheel((x, y, .4), .4, .3)
        box((-.12, 0, z + h + .28), (l * .56, 1.08, .66), roof, .16)
        for x in (-.52, .24):
            box((x, -.52, z + h + .28), (.6, .1, .42), GLASS(), .06)
        box((l * .56 / 2 - .12, 0, z + h + .27), (.1, .9, .42), GLASS(), .05)
        for y in (-.4, .4):
            sph((l / 2, y, z + h * .55), (.1, .15, .15), lit("#fff3b0", .9))
        box((l / 2 + .02, 0, z + .12), (.16, 1.2, .18), "#dfe5ef", .06)

    def police():
        car("#2e63d8", WHT)
        box((.06, -.63, .72), (1.1, .04, .42), WHT, .02)
        star((.06, -.67, .74), .22, GOLD, .05)
        box((-.12, 0, 1.76), (.3, .86, .1), DARK, .03)
        for y, c in ((-.24, "#ff3b3b"), (.24, "#3b9bff")):
            box((-.12, y, 1.92), (.32, .42, .26), lit(c, 1.1), .1)

    def firetruck():
        box((-.55, 0, .98), (2.5, 1.2, 1.0), RED, .14)
        box((1.18, 0, 1.1), (1.0, 1.2, 1.26), RED, .2)
        box((1.3, -.58, 1.38), (.62, .1, .48), GLASS(), .07)
        box((1.68, 0, 1.4), (.08, .94, .46), GLASS(), .04)
        box((-.55, -.61, .98), (2.3, .05, .2), "#fff2c9", .02)
        for x in (-1.3, -.75, -.2):
            box((x, -.62, 1.24), (.44, .05, .26), "#cfd6e4", .04)
        for x in (-1.15, 1.0):
            for y in (-.58, .58):
                wheel((x, y, .46), .46, .32)
        box((1.72, 0, .62), (.18, 1.24, .24), "#dfe5ef", .07)
        for y in (-.42, .42):
            sph((1.7, y, .9), (.09, .14, .14), lit("#fff3b0", .9))
        box((1.15, 0, 1.82), (.3, .84, .18), lit("#3b9bff", 1.0), .08)
        with at(-.62, -.05, 1.74, ry=-9):
            for y in (-.26, .26):
                box((0, y, 0), (2.9, .09, .13), "#e3e8f2", .03)
            for k in range(8):
                box((-1.26 + k * .36, 0, 0), (.08, .52, .08), "#c4cbd9", .02)
        cyl((-1.1, 0, 1.55), .3, .2, STEEL, b=.05)

    def tow():
        box((-.2, 0, .74), (3.0, 1.16, .34), "#f5a51b", .1)
        box((.86, 0, 1.24), (1.1, 1.14, .92), YEL, .2)
        box((.98, -.55, 1.42), (.66, .1, .42), GLASS(), .07)
        box((1.42, 0, 1.44), (.08, .9, .4), GLASS(), .04)
        for x in (-1.1, .95):
            for y in (-.56, .56):
                wheel((x, y, .46), .46, .32)
        for y in (-.4, .4):
            sph((1.4, y, 1.0), (.09, .14, .14), lit("#fff3b0", .9))
        box((.8, 0, 1.8), (.26, .6, .18), lit("#ff8a2e", 1.0), .08)
        box((-.55, 0, 1.0), (.34, .7, .3), DARK, .08)
        tube([(-.5, 0, 1.1), (-1.1, 0, 2.0), (-1.72, 0, 2.4)], .11, "#dfe5ef")
        tube([(-1.72, 0, 2.4), (-1.74, 0, 1.75)], .035, DARK)
        tube([(-1.74, 0, 1.75), (-1.86, 0, 1.5), (-1.7, 0, 1.34), (-1.52, 0, 1.48)], .07, STEEL)

    def tractor():
        box((.55, 0, 1.12), (1.5, .86, .74), "#3fae4a", .16)
        box((-.55, 0, 1.02), (.9, 1.0, .5), "#3fae4a", .12)
        for y in (-.42, .42):
            for x in (-.95, -.1):
                cyl((x, y, 1.9), .06, 1.3, "#2f8a3c", b=.01)
        box((-.52, 0, 2.56), (1.25, 1.2, .16), YEL, .07)
        box((-.55, 0, 1.45), (.5, .6, .36), DARK, .1)
        tor((-.05, 0, 1.75), .22, .045, DARK, (0, 60, 0))
        cyl((.85, -.2, 1.75), .09, .7, DARK, b=.02)
        cloud((.95, -.2, 2.4), .24, "#eef2f8", 3)
        for y in (-.62, .62):
            wheel((-.72, y, .78), .78, .4, hub=YEL)
            wheel((.95, y, .48), .48, .3, hub=YEL)
        for y in (-.26, .26):
            sph((1.3, y, 1.24), (.08, .13, .13), lit("#fff3b0", .9))

    def cart():                                                  # a shopping cart, with shopping
        for y in (-.5, .5):
            tube([(-1.35, y, 2.0), (-1.0, y, 1.9), (-.72, y, .52), (.95, y, .5)], .06, STEEL)
            for x in (-.6, .85):
                wheel((x, y, .2), .2, .14, hub="#dfe5ef")
        for k in range(6):
            z = .86 + k * .18
            q = [(-.86 - .02 * k, -.56, z), (1.1 + .07 * k, -.56, z), (1.1 + .07 * k, .56, z), (-.86 - .02 * k, .56, z)]
            tube(q, .035, STEEL, closed=True)
        for k in range(8):
            x = -.8 + k * .27
            tube([(x, -.56, .84), (x * 1.03, -.57, 1.78)], .028, STEEL)
        tube([(-1.35, -.52, 2.0), (-1.35, .52, 2.0)], .1, RED)
        box((-.4, .1, 1.5), (.6, .5, 1.0), "#4f9df0", .05)
        sph((.25, -.12, 1.66), .36, RED)
        cyl((.25, -.12, 2.06), .03, .2, "#6b4a2c", b=0)
        for k in range(3):
            tube([(.66 + k * .1, .1, 1.3), (.82 + k * .12, .1, 2.0 - k * .06), (1.05 + k * .13, .1, 2.42 - k * .14)], .13, YEL)
        sph((.75, -.25, 1.5), .3, "#ff9d2e")

    def minecart():
        for k in range(5):
            box((-1.6 + k * .8, 0, .08), (.24, 1.9, .16), "#7a4e30", .04)
        for y in (-.55, .55):
            box((0, y, .24), (4.0, .1, .14), STEEL, .03)
            for x in (-.62, .62):
                wheel((x, y, .5), .32, .16, tyre="#5a6480")
        with at(0, 0, 1.2):
            poly((0, 0, 0), [(-1.12, .62), (1.12, .62), (.82, -.5), (-.82, -.5)], 1.3, "#8a6a52", b=.06)
            for z in (.52, -.36):
                box((0, 0, z), (2.2 if z > 0 else 1.78, 1.42, .16), "#5a6480", .04)
        q = random.Random(4)
        for k in range(16):
            x, y = q.uniform(-.8, .8), q.uniform(-.42, .42)
            rock((x, y, 1.86 + .32 * (1 - (x / .95) ** 2) + q.uniform(0, .12)), q.uniform(.22, .34), mat("#ffc531", .25, .5, 0, .25), k)

    def copter():
        sph((.25, 0, 1.55), (1.15, .78, .86), "#f2453d")
        sph((.8, -.02, 1.68), (.72, .7, .62), GLASS())
        tube([(-.6, 0, 1.75), (-1.5, 0, 1.95), (-2.2, 0, 2.1)], .2, "#f2453d", taper=None)
        poly((-2.2, 0, 2.0), [(-.3, .75), (.1, .75), (.3, 0), (-.2, -.1)], .1, WHT, b=.04)
        tor((-2.25, -.16, 2.12), .3, .04, DARK, (90, 0, 0))
        cyl((.2, 0, 2.5), .1, .4, STEEL, b=.03)
        for a in (12, 102):
            box((.2, 0, 2.72), (3.6, .22, .06), "#5a6480", .02, (0, 0, a))
        sph((.2, 0, 2.76), .16, DARK)
        for y in (-.55, .55):
            tube([(-.85, y, .4), (1.25, y, .4), (1.5, y, .58)], .07, DARK)
            for x in (-.3, .7):
                tube([(x, y * .7, .95), (x, y, .4)], .055, DARK)
        cyl((-.18, -.76, 1.5), .36, .06, WHT, (90, 0, 0), b=.01)
        for w, h, d in ((.44, .14, .05), (.14, .44, .06)):
            box((-.18, -.8, 1.5), (w, d, h), RED, .015)

    def boat():                                                  # a rescue boat on a little sea
        sph((0, 0, 0), (2.1, 1.2, .12), "#4fb3ea")
        poly((0, 0, .55), [(-1.6, .42), (1.95, .55), (1.25, -.45), (-1.35, -.45)], 1.15, ORA, b=.1)
        box((-.05, 0, .98), (2.9, 1.1, .12), WHT, .05)
        box((-.2, 0, 1.4), (1.2, .86, .74), WHT, .14)
        box((-.12, -.42, 1.48), (.8, .08, .34), GLASS(), .06)
        box((.42, 0, 1.5), (.08, .7, .36), GLASS(), .04)
        box((-.2, 0, 1.86), (1.4, .98, .12), ORA, .05)
        box((-.2, 0, 2.02), (.24, .4, .2), lit("#3b9bff", 1.0), .08)
        tube([(-1.35, 0, 1.0), (-1.35, 0, 2.3)], .04, STEEL)
        poly((-1.7, 0, 2.05), [(-.34, .2), (.32, .24), (.32, -.2), (-.34, -.12)], .05, RED, b=.02)
        with at(.95, -.52, .66):
            tor((0, 0, 0), .2, .075, WHT, (90, 0, 0))
        for x, r in ((-2.0, .34), (1.95, .3), (1.6, .22), (-1.6, .24)):
            sph((x, -.5, .06), (r, r * .7, r * .5), WHT)

    def sampan():                                                # Water Town: a wooden boat, its lantern
        sph((0, 0, 0), (2.1, 1.1, .1), "#5cc0b8")
        q = [(-2.0, .95), (-1.45, .42), (1.45, .42), (2.0, .95), (1.3, -.1), (-1.3, -.1)]
        poly((0, 0, .1), q, 1.0, WOOD, b=.08)
        for x in (-.78, .78):
            for y in (-.36, .36):
                cyl((x, y, 1.0), .045, 1.1, "#7a4a28", b=.01)
        poly((0, 0, 1.5), [(-1.1, 0), (-.95, .24), (-.5, .46), (0, .54), (.5, .46), (.95, .24), (1.1, 0)], 1.0, "#d9a256", b=.06)
        for k in range(5):
            tube([(-.8 + k * .4, -.52, 1.58), (-.8 + k * .4, -.52, 1.72 + .24 * (1 - abs(k - 2) / 2))], .025, "#b87f38")
        tube([(1.55, 0, .7), (1.62, 0, 1.9), (1.95, 0, 2.15)], .045, "#7a4a28")
        sph((1.95, 0, 1.72), (.28, .28, .26), lit(RED, .35))
        for z in (1.96, 1.48):
            cyl((1.95, 0, z), .13, .09, GOLD, b=.02)
        tube([(1.95, 0, 1.44), (1.95, 0, 1.2)], .035, GLD)
        tube([(-1.4, -.6, 1.7), (-1.9, -.9, .1)], .045, "#7a4a28")

    # ---- buildings
    def hospital():
        box((0, 0, 1.2), (2.4, 1.3, 2.4), WHT, .1)
        box((0, 0, 2.44), (2.6, 1.5, .2), "#4fb3ea", .06)
        for x in (-.8, .8):
            for z in (.95, 1.72):
                box((x, -.66, z), (.42, .06, .46), GLASS(), .05)
        box((0, -.68, .5), (.72, .08, .96), "#4fb3ea", .06)
        box((0, -.74, .5), (.05, .06, .9), WHT, .01)
        for w, h, d in ((.78, .26, .14), (.26, .78, .15)):
            box((0, -.7, 1.62), (w, d, h), RED, .04)
        for x in (-1.55, 1.55):
            sph((x, -.3, .28), (.38, .38, .34), GRN)

    def hotel():
        box((0, 0, 1.4), (2.0, 1.2, 2.8), "#ffb27a", .08)
        box((0, 0, 2.86), (2.24, 1.4, .2), "#e8604a", .06)
        for z in (1.12, 1.72, 2.32):
            for x in (-.6, 0, .6):
                box((x, -.61, z), (.36, .06, .38), lit("#fff0a8", .45), .04)
                box((x, -.68, z - .24), (.46, .16, .06), WHT, .02)
        poly((0, -.8, .78), [(-1.0, 0), (1.0, 0), (.86, .26), (-.86, .26)], .5, "#e8604a", b=.04)
        for k in range(4):
            box((-.72 + k * .48, -1.06, .8), (.24, .04, .2), WHT, .02)
        box((0, -.64, .36), (.56, .08, .72), "#7a4a28", .05)
        for k in range(3):
            star((-.5 + k * .5, 0, 3.24), .22, GOLD, .1)

    def manor():
        P = "#6a5a94"
        sph((0, .2, 0), (1.75, 1.2, .22), "#4c6b52")
        with at(0, 0, 0, ry=-3):
            box((0, 0, 1.05), (1.9, 1.1, 1.7), P, .05)
            poly((0, 0, 1.88), [(-1.2, 0), (1.2, 0), (.55, .85), (-.55, .85)], 1.3, "#3d3560", b=.05)
            box((.95, .05, 1.7), (.8, .9, 2.7), "#7767a6", .05)
            cyl((.95, .05, 3.55), .72, 1.1, "#3d3560", r2=.03, b=.03)
            for x, z in ((-.5, 1.4), (.2, 1.4), (.95, 2.45), (.95, 1.5)):
                box((x, -.56, z), (.34, .08, .46), lit("#ffd24d", .9), .08)
                box((x, -.61, z), (.04, .04, .44), "#3d3560", .01)
            box((-.16, -.56, .58), (.5, .08, .82), "#3d2c22", .1)
            sph((-.02, -.64, .56), .05, GLD)
        sph((-1.5, .7, 3.1), (.5, .2, .5), lit("#fff0b0", .7))
        for x, z, s_ in ((-.75, 3.35, .3), (-.25, 3.0, .22)):
            for t in (-1, 1):
                poly((x, -.4, z), [(0, 0), (t * s_ * .7, s_ * .55), (t * s_ * 1.5, s_ * .1), (t * s_ * .9, s_ * .05), (t * s_ * .45, -s_ * .15)], .06, "#2a2440", b=.02)
            sph((x, -.4, z + .02), (s_ * .26, .1, s_ * .34), "#2a2440")

    def temple():
        S1, S2 = "#efe3c8", "#d6c5a0"
        for k in range(3):
            box((0, 0, .11 + k * .2), (3.3 - k * .3, 1.9 - k * .22, .22), S1 if k % 2 else S2, .03)
        for k in range(5):
            x = -1.1 + k * .55
            for y in (-.55, .55):
                cyl((x, y, 1.35), .16, 1.5, S1, r2=.13, b=.03)
                for z in (.66, 2.08):
                    box((x, y, z), (.4, .4, .12), S2, .03)
        box((0, .3, 1.3), (2.1, .5, 1.4), "#b9a67d", .03)
        box((0, -.2, 1.2), (.62, .1, 1.2), "#4a3b28", .05)
        box((0, 0, 2.24), (2.9, 1.6, .22), S2, .04)
        poly((0, 0, 2.35), [(-1.6, 0), (1.6, 0), (0, .8)], 1.7, S1, b=.05)
        sph((0, -.88, 2.66), (.24, .1, .24), GOLD)
        for x, z, r in ((-1.45, .5, .26), (1.4, .42, .3), (1.62, .16, .24), (-1.62, .14, .26)):
            sph((x, -.7, z), r, "#5cb35a")

    def icecastle():
        I, J_ = mat("#bfe8ff", .12, .8), mat("#8fd0f7", .14, .8)
        sph((0, .1, 0), (2.0, 1.2, .18), WHT)
        box((0, .1, .95), (1.7, 1.0, 1.5), I, .06)
        for x, h, r in ((-1.0, 2.0, .4), (1.0, 2.0, .4), (0, 2.9, .44)):
            cyl((x, .05, h / 2), r, h, J_, b=.05)
            cyl((x, .05, h + .5), r * 1.26, 1.05, "#4a9de8", r2=.02, b=.03)
            sph((x, .05, h + 1.06), .09, WHT)
            box((x, -.38 - (.06 if x == 0 else 0), h * .72), (.18, .1, .38), "#4a86c9", .08)
        for k in range(5):
            box((-.68 + k * .34, -.4, 1.8), (.2, .16, .24), J_, .03)
        poly((0, -.44, .1), [(-.32, 0), (.32, 0), (.32, .5), (.2, .74), (0, .84), (-.2, .74), (-.32, .5)], .14, "#4a86c9", b=.03)
        for x, h in ((-1.7, .7), (1.7, .85), (1.42, .5), (-1.42, .45)):
            cyl((x, -.5, h / 2), .17, h, I, r2=.02, b=.01, v=6)

    def bigtop():
        n = 12
        for k in range(n):
            a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
            c = RED if k % 2 else "#fff6e4"
            prof = [(1.5, 0), (1.5, 1.05), (1.72, 1.1), (1.1, 1.62), (.5, 2.2), (.08, 2.85)]
            vs, fs = [], []
            for r, z in prof:
                for j in range(4):
                    a = a0 + (a1 - a0) * j / 3
                    vs.append((r * math.cos(a), r * math.sin(a), z))
            for i in range(len(prof) - 1):
                for j in range(3):
                    p = i * 4 + j
                    fs.append((p, p + 1, p + 5, p + 4))
            A.mesh(vs, fs, c, smooth=False)
        for k in range(n * 2):
            a = 2 * math.pi * (k + .5) / (n * 2)
            sph((1.68 * math.cos(a), 1.68 * math.sin(a), 1.02), (.2, .2, .17), GLD if k % 2 else BLU)
        for t in (-1, 1):
            poly((t * .3, -1.52, 0), [(-.3 * t, 1.0), (.32 * t, 0), (.05 * t, 0)], .06, WHT, b=.02)
        poly((0, -1.46, 0), [(-.34, 0), (.34, 0), (0, 1.0)], .06, "#5a1f33", b=.02)
        cyl((0, 0, 3.1), .045, .7, "#8a5a38", b=.01)
        poly((.32, 0, 3.24), [(-.3, .18), (.36, 0), (-.3, -.18)], .06, BLU, b=.02)

    # ---- the wild and the weather
    def volcano():
        lathe([(2.0, 0), (1.5, .55), (1.05, 1.25), (.72, 1.95), (.6, 2.1), (.5, 1.98), (0, 1.8)], lambda z: "#8a5f4d" if z < 1.0 else "#7a4f42")
        hot = lit("#ff6a1f", 1.4)
        cyl((0, 0, 1.96), .5, .1, hot, b=.02)
        for a, l in ((-1.75, .5), (-1.15, .95), (-2.35, .8)):
            q = []
            for k in range(7):
                t = k / 6
                r = .6 + (1.72 - .6) * t * l
                z = 2.1 - (2.1 - .12) * (t * l) ** .8
                q.append((r * math.cos(a + .12 * math.sin(t * 5)), r * math.sin(a + .12 * math.sin(t * 5)), z + .03))
            tube(q, .14, hot)
            sph(q[-1], (.2, .2, .14), hot)
        for x, z, r in ((0, 2.36, .36), (.05, 2.72, .27), (.02, 3.04, .19), (-.62, 2.62, .14), (.66, 2.78, .15), (-.4, 3.12, .1), (.46, 3.3, .11)):
            sph((x, 0, z), r, lit("#ffb12e" if r < .25 else "#ff7a22", 1.3))
        for x, y, s_ in ((-1.75, -.75, .5), (1.8, -.6, .55), (1.45, -1.1, .4)):
            sph((x, y, .2), (s_, s_, s_ * .8), "#4fae58")

    def palm():
        sph((0, 0, 0), (1.55, 1.1, .1), "#54b9ec")
        sph((0, 0, .04), (1.3, .9, .2), "#ffe09a")
        tube([(-.2, 0, .1), (.05, 0, .9), (.1, 0, 1.6), (-.06, 0, 2.35)], .16, "#a8713f")
        for z in (.5, .85, 1.2, 1.55, 1.9):
            tor((-.1 + .18 * math.sin(z * 1.2), 0, z), .15, .035, "#8a5a30")
        for k in range(8):
            a = 2 * math.pi * k / 8 + .25
            q = [(-.06, 0, 2.4), (-.06 + .6 * math.cos(a), .6 * math.sin(a), 2.72), (-.06 + 1.2 * math.cos(a), 1.2 * math.sin(a), 2.5), (-.06 + 1.55 * math.cos(a), 1.55 * math.sin(a), 1.95)]
            for i in range(16):
                t = (i + .5) / 16
                j = min(2, int(t * 3))
                u = t * 3 - j
                p = [q[j][m] + (q[j + 1][m] - q[j][m]) * u for m in range(3)]
                sph(p, (.3 * (1 - .4 * t), .36 * (1 - .55 * t), .1), "#3fae58" if k % 2 else "#58c46a", (0, 0, math.degrees(a)))
        for x, y in ((-.24, -.18), (.12, -.24), (-.05, .15)):
            sph((x, y, 2.26), .17, "#7a4a28")
        star((.78, -.5, .24), .24, "#ff8a5c", .14, (20, 0, 15))
        sph((-.75, -.5, .24), (.22, .2, .15), "#ffc7d6")

    def crystals():
        for x, y, h, r, c, a, b in ((0, 0, 2.7, .5, "#9a6bff", 0, 0), (-.62, -.1, 1.9, .38, "#5cc9ff", -20, 4), (.68, -.1, 2.0, .4, "#ff7ac9", 20, 4), (-1.05, -.35, 1.15, .27, "#ffd24d", -36, 8),
                                    (1.12, -.3, 1.2, .28, "#6fe3a4", 36, 8), (.24, -.5, 1.25, .28, "#c4a2ff", 8, 16), (-.3, -.48, 1.0, .24, "#8fe0ff", -8, 18)):
            m = mat(c, .1, .9, .28)
            with at(x, y, .1, ry=a, rx=b):
                cyl((0, 0, h * .38), r * .82, h * .76, m, r2=r, b=.02, v=6)
                cyl((0, 0, h * .88), r, h * .24, m, r2=.02, b=.01, v=6)
        for k in range(9):
            a = k * .7
            rock((1.25 * math.cos(a), .75 * math.sin(a), .1), .42, "#6d6685", k)

    def cactus():
        sph((0, .1, 0), (1.45, .95, .22), "#f6cf83")
        G = "#4fae58"
        def rib(q, r):
            tube(q, r, G)
            for a in range(6):
                t = a * math.pi / 3 + .4
                tube([(x + r * .96 * math.cos(t), y + r * .96 * math.sin(t), z) for x, y, z in q], .045, "#3a8f49")
        rib([(0, 0, .1), (0, 0, 1.2), (0, 0, 2.4)], .46)
        sph((0, 0, 2.4), .46, G)
        for t, z in ((-1, .95), (1, 1.3)):
            tube([(t * .3, 0, z), (t * .85, 0, z), (t * 1.05, 0, z + .25), (t * 1.05, 0, z + .95)], .26, G)
            sph((t * 1.05, 0, z + .95), .26, G)
        for x, z in ((.12, 2.86), (-1.02, 2.12), (1.08, 2.46)):
            for k in range(5):
                a = 2 * math.pi * k / 5
                sph((x + .12 * math.cos(a), .12 * math.sin(a), z), (.11, .11, .09), PNK)
            sph((x, 0, z + .05), .08, YEL)
        face(0, -.46, 1.75, .09, .15, .19)
        cheeks(.32, -.4, 1.56, .08)

    def toadstool():
        sph((0, 0, 0), (2.0, 1.2, .14), "#7ccf6a")
        def one(x, y, s_, c, f=False):
            with at(x, y, 0, s=s_):
                lathe([(.42, 0), (.36, .5), (.33, 1.0), (.4, 1.3), (0, 1.3)], lambda z: "#fff3dd")
                lathe([(1.12, 1.18), (1.08, 1.5), (.82, 1.95), (.4, 2.2), (0, 2.26)], lambda z: c)
                cyl((0, 0, 1.18), 1.06, .08, "#ffe6c4", b=.03)
                for a, q, r in ((-1.57, .35, .2), (-2.5, .62, .16), (-.65, .6, .17), (-1.2, 1.0, .15), (-2.0, 1.1, .13), (.4, .7, .15), (2.9, .8, .15)):
                    rr, z = 1.1 * math.cos(q), 1.18 + 1.02 * math.sin(q)
                    sph((rr * math.cos(a), rr * math.sin(a), z), (r, r, r * .8), WHT)
                if f:
                    face(0, -.38, .82, .07, .1, .15)
        one(-.25, 0, 1.15, "#f0453c", True)
        one(1.15, -.35, .56, "#ff9a3c")
        one(-1.45, -.4, .46, "#b07bff")
        for x, c in ((.62, "#ffd24d"), (-.95, "#ff8fc0")):
            flower((x, -.85, .12), c, .9)

    def beanstalk():
        G = "#4fb65a"
        cloud((0, .2, 3.1), .95, WHT, 5)
        q = [(.34 * math.cos(k * .75), .34 * math.sin(k * .75), .05 + k * .19) for k in range(17)]
        tube(q, .17, G)
        q = [(.34 * math.cos(k * .75 + math.pi), .34 * math.sin(k * .75 + math.pi), .05 + k * .19) for k in range(16)]
        tube(q, .13, "#3a9a4a")
        for z, t, s_ in ((.55, 1, 1), (1.05, -1, 1.05), (1.6, 1, .95), (2.15, -1, .85)):
            with at(t * .4, -.2, z, ry=-t * 24, s=s_):
                sph((t * .62, 0, 0), (.68, .1, .36), "#6fd072")
                tube([(t * .05, -.11, 0), (t * 1.15, -.11, 0)], .035, "#3a9a4a")
        sph((0, .05, 0), (1.2, .8, .2), "#8a5a38")
        for x, c in ((-.8, "#ffb12e"), (.75, "#ff7ac9"), (1.05, "#5cc9ff")):
            sph((x, -.55, .22), (.2, .16, .14), c, (0, 0, 30))

    def hedge():                                                 # a garden maze, with a flag in the middle
        G = "#46a654"
        box((0, 0, 0), (4.0, 4.0, .16), "#ffe3a0", .06)
        W = ((-1.8, 0, .36, 3.96), (1.8, 0, .36, 3.96), (0, 1.8, 3.9, .3), (-1.12, -1.8, 1.76, .42), (1.12, -1.8, 1.76, .42),
             (-.95, .1, .32, 2.0), (.95, -.35, .32, 1.7), (-.1, 1.0, 2.0, .32), (.1, -1.02, 1.0, .32), (.35, .32, .9, .32))
        q = random.Random(3)
        for a, b, w, d in W:
            box((a, b, .42), (w, d, .8), G, .12)
            for k in range(int((w + d) * 5)):
                sph((a + q.uniform(-.5, .5) * (w - .16), b + q.uniform(-.5, .5) * (d - .16), .8), q.uniform(.1, .15), "#6cc873" if k % 2 else "#57b761")
        for x in (-.26, .26):
            sph((x, -1.8, 1.08), .26, "#3a944a")
        cyl((0, -.12, .8), .05, 1.6, "#8a5a38", b=.01)
        poly((.34, -.12, 1.36), [(-.32, .28), (.42, 0), (-.32, -.28)], .07, RED, b=.02)

    def snowflake():
        I = mat("#a9dfff", .12, .8, .1)
        for k in range(6):
            with at(0, 0, 1.6, ry=60 * k):
                box((0, 0, .74), (.22, .22, 1.48), I, .08)
                sph((0, 0, 1.5), .17, WHT)
                for t in (-1, 1):
                    for z, l in ((.72, .46), (1.08, .34)):
                        with at(0, 0, z, ry=t * 52):
                            box((0, 0, l / 2 + .04), (.15, .18, l), I, .06)
        cyl((0, -.05, 1.6), .32, .28, WHT, (90, 0, 0), b=.08, v=6)

    # ---- toys, food and bits
    def teddy():
        B, L = "#c98a4e", "#f3d6a8"
        sph((0, 0, 1.0), (.92, .74, .95), B)
        sph((0, -.52, .92), (.58, .3, .62), L)
        for t in (-1, 1):
            sph((t * .68, -.55, .32), (.38, .5, .36), B)
            sph((t * .72, -1.0, .36), (.24, .08, .24), L)
            sph((t * .95, -.2, 1.3), (.3, .3, .5), B, (0, t * -38, 0))
            sph((t * .66, .05, 2.9), (.34, .2, .34), B)
            sph((t * .66, -.12, 2.9), (.2, .1, .2), L)
            eye((t * .34, -.78, 2.36), .105, white=False)
        sph((0, 0, 2.25), (.95, .8, .82), B)
        sph((0, -.72, 2.05), (.4, .26, .3), L)
        sph((0, -.96, 2.16), (.14, .1, .1), INK)
        smile((0, -.97, 1.98), .15, .03)
        cheeks(.62, -.66, 2.05, .13)
        for t in (-1, 1):
            sph((t * .28, -.7, 1.55), (.28, .12, .19), RED, (0, t * 14, 0))
        sph((0, -.76, 1.55), .12, "#c22a24")

    def ball():
        r = 1.35
        sph((0, 0, r), r, WHT, seg=64)
        g = (1 + 5 ** .5) / 2
        import mathutils
        V = mathutils.Vector
        turn = mathutils.Euler((math.radians(24), math.radians(14), math.radians(20))).to_matrix()
        for a in (-1, 1):
            for b in (-g, g):
                for v in ((0, a, b), (a, b, 0), (b, 0, a)):
                    n = (turn @ V(v)).normalized()
                    if n.y > .5:
                        continue
                    q = n.to_track_quat("Z", "Y")
                    ring_ = [q @ V((.5 * math.cos(2 * math.pi * k / 5), .5 * math.sin(2 * math.pi * k / 5), 0)) + n * r * .985 for k in range(5)]
                    cap = [(p.normalized() * r * 1.012) for p in ring_]
                    vs, fs, m = [], [], 6                         # it keeps to the ball's own curve
                    for u in range(m + 1):
                        for k in range(5):
                            for j in range(m):
                                e = cap[k].lerp(cap[(k + 1) % 5], j / m)
                                vs.append(tuple((n * r).lerp(e, u / m).normalized() * r * (1.012 if u < m else 1.0) + V((0, 0, r))))
                    w = 5 * m
                    for u in range(m):
                        for k in range(w):
                            fs.append((u * w + k, u * w + (k + 1) % w, (u + 1) * w + (k + 1) % w, (u + 1) * w + k))
                    A.mesh(vs, fs, INK)
                    for p in cap:
                        d = (p - n * r).normalized()
                        e = (p + d * .42).normalized() * r * 1.004
                        tube([tuple(p + V((0, 0, r))), tuple((p + e).normalized() * r * 1.006 + V((0, 0, r))), tuple(e + V((0, 0, r)))], .022, "#9aa4ba")

    def tub():
        lathe([(1.0, .3), (1.3, .7), (1.42, 1.32), (1.52, 1.4), (1.38, 1.44), (1.28, 1.3), (0, 1.26)], lambda z: "#ffffff").scale = (1.25, .82, 1)
        for x, y in ((-1.05, -.5), (1.05, -.5), (-1.05, .5), (1.05, .5)):
            sph((x, y, .2), (.2, .2, .22), GOLD)
        q = random.Random(2)
        for k in range(34):
            a, d = q.uniform(0, 6.28), q.uniform(0, 1) ** .5
            sph((1.45 * d * math.cos(a), .85 * d * math.sin(a), 1.42 + .3 * (1 - d) + q.uniform(0, .1)), q.uniform(.17, .33), mat("#f4fbff", .2, .7))
        with at(.35, -.1, 1.85, s=.62):                          # its duck
            sph((0, 0, .3), (.72, .56, .5), YEL)
            sph((.42, 0, .98), .42, YEL)
            sph((.86, 0, .93), (.24, .2, .1), ORA)
            sph((.62, -.33, 1.1), .07, INK)
            sph((-.62, 0, .52), (.26, .2, .2), YEL, (0, -30, 0))
        tube([(-1.75, .1, 1.3), (-1.75, .1, 2.1), (-1.55, .1, 2.35), (-1.2, .1, 2.3), (-1.12, .1, 2.05)], .1, STEEL)
        for x, z, r in ((1.55, 2.3, .2), (1.15, 2.75, .14), (-.5, 2.5, .17), (1.85, 1.85, .12)):
            sph((x, 0, z), r, mat("#cfefff", .05, 1, .1))

    def signal():
        cyl((0, 0, .1), .62, .2, DARK, b=.06)
        cyl((0, 0, .6), .13, 1.0, STEEL, b=.03)
        box((0, 0, 2.05), (.98, .68, 2.3), "#ffc21f", .2)
        box((0, -.3, 2.05), (.8, .14, 2.12), DARK, .16)
        for z, c in ((2.72, "#ff3b30"), (2.05, "#ffb020"), (1.38, "#35d060")):
            sph((0, -.36, z), (.27, .12, .27), lit(c, 1.0))
            tube([(-.3, -.42, z + .06), (-.2, -.5, z + .28), (.2, -.5, z + .28), (.3, -.42, z + .06)], .05, "#2a2a36")

    def slide():
        for y in (-.38, .38):
            tube([(-1.35, y, 0), (-1.0, y, 1.25), (-.75, y, 2.25)], .08, BLU)
            tube([(-.75, y, 2.0), (-.62, y, 2.72), (-.3, y, 2.72), (-.2, y, 2.05)], .06, BLU)
        for k in range(5):
            t = (k + .5) / 5.4
            box((-1.33 + .56 * t, 0, .12 + 2.0 * t), (.16, .74, .1), YEL, .03)
        q = [(-.55, 2.0), (0, 1.72), (.6, 1.0), (1.15, .5), (1.75, .32), (2.1, .32)]
        n = 26
        pt = []
        for i in range(n + 1):                                   # a smooth run down
            t = i / n * (len(q) - 1)
            j = min(len(q) - 2, int(t))
            u = t - j
            p0, p1, p2, p3 = q[max(0, j - 1)], q[j], q[j + 1], q[min(len(q) - 1, j + 2)]
            pt.append(tuple(.5 * (2 * p1[m] + (p2[m] - p0[m]) * u + (2 * p0[m] - 5 * p1[m] + 4 * p2[m] - p3[m]) * u * u + (3 * p1[m] - p0[m] - 3 * p2[m] + p3[m]) * u ** 3) for m in (0, 1)))
        vs = [(x, y, z) for x, z in pt for y in (-.44, .44)]
        A.mesh(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], "#ff6b5e")
        for y in (-.46, .46):
            tube([(x, y, z + .1) for x, z in pt], .12, RED)
        box((-.78, 0, 2.0), (.62, .84, .12), YEL, .04)
        tube([(1.9, 0, 0), (1.9, 0, .28)], .1, BLU)

    def anchor():
        c = mat("#3b5fb0", .3, .4)
        tor((0, 0, 2.95), .3, .1, GOLD, (90, 0, 0))
        cyl((0, 0, 1.55), .17, 2.4, c, b=.04)
        box((0, 0, 2.3), (1.6, .3, .26), c, .1)
        for t in (-1, 1):
            sph((t * .82, 0, 2.3), .19, c)
        tube([(1.3 * math.sin(math.radians(a)), 0, 1.55 - 1.25 * math.cos(math.radians(a))) for a in range(-72, 73, 12)], .19, c)
        for t in (-1, 1):
            poly((t * 1.26, 0, 1.24), [(-t * .42, -.1), (t * .22, .56), (t * .34, -.22)], .3, c, b=.06)
        q = [(.3 * math.sin(k * .5) + (.12 if k > 6 else 0), -.24 * math.cos(k * .9), 2.8 - k * .2) for k in range(13)]
        tube(q, .085, "#e8c58a")

    def joystick():
        box((0, 0, .42), (2.7, 1.9, .84), "#6a4bd6", .22)
        box((0, 0, .86), (2.36, 1.56, .08), "#8a6bf0", .04)
        cyl((-.5, 0, .94), .5, .14, DARK, b=.05)
        with at(-.5, 0, .95, ry=12, rx=6):
            cyl((0, 0, .6), .11, 1.2, STEEL, b=.03)
            sph((0, 0, 1.45), .46, RED)
            sph((-.14, -.34, 1.62), (.1, .06, .1), WHT)
        for x, y, c in ((.55, .28, YEL), (.95, -.18, GRN), (.42, -.42, BLU)):
            cyl((x, y, .95), .22, .2, c, b=.07)
        star((0, -.96, .44), .26, GOLD, .08)

    def flask():
        g = mat("#e3f6ff", .05, 1, 0, 0, .34)
        lathe([(1.15, 0), (1.22, .14), (.95, .75), (.42, 1.62), (.36, 1.85), (.36, 2.4), (.48, 2.5), (.36, 2.55), (0, 2.55)], lambda z: g)
        L = lit("#46e06a", .5)
        lathe([(1.08, .08), (1.12, .16), (.88, .72), (.66, 1.08), (0, 1.1)], lambda z: L)
        for x, z, r in ((-.3, .5, .15), (.25, .75, .11), (.45, .35, .13), (0, .3, .08), (-.1, .9, .09)):
            sph((x, -.95 + z * .55, z), (r, r * .5, r), "#b8ffca")
        for x, z, r in ((-.05, 2.75, .2), (.2, 3.05, .14), (-.22, 3.2, .1)):
            sph((x, 0, z), r, L)
        sph((-.62, -.6, .8), (.07, .05, .3), WHT, (0, 32, 0))

    def jacko():
        O = "#ff8f2e"
        for k in range(10):
            a = 2 * math.pi * k / 10 + .31
            sph((.62 * math.cos(a), .62 * math.sin(a), 1.05), (.72, .72, 1.02), O)
        tube([(0, 0, 1.95), (.02, 0, 2.2), (.18, 0, 2.5)], .17, "#4f9a46")
        for t in (-1, 1):
            poly((t * .48, -1.28, 1.3), [(-.27, -.16), (.27, -.16), (0, .3)], .2, lit("#ffe05c", 1.3), b=.04)
        poly((0, -1.36, 1.02), [(-.1, -.06), (.1, -.06), (0, .12)], .16, lit("#ffe05c", 1.3), b=.02)
        poly((0, -1.28, .64), [(-.72, .2), (-.42, .06), (-.3, .18), (-.12, .02), (.12, .02), (.3, .18), (.42, .06), (.72, .2), (.5, -.16), (.2, -.3), (-.2, -.3), (-.5, -.16)], .2, lit("#ffe05c", 1.3), b=.03)
        sph((.5, 0, 2.05), (.34, .2, .08), "#5cb35a", (0, 20, 0))

    def candy():
        with at(0, 0, 1.3, ry=-24):
            sph((0, 0, 0), (.85, .72, .72), "#ff5fa2")
            for k in range(5):
                a = -60 + k * 30
                tube([(.85 * math.sin(math.radians(a)) + .16 * math.sin(t * 3.1), -.74 * math.cos(math.radians(a)) * math.cos(t * 1.2) , .72 * math.sin(t * 1.35) * math.cos(math.radians(a))) for t in [-1 + j / 5 for j in range(11)]], .055, WHT)
            for t in (-1, 1):
                for k in range(5):
                    a = -40 + 20 * k
                    with at(t * .72, 0, 0, ry=a):
                        sph((t * .52, 0, 0), (.5, .09, .16), "#ff8fc0" if k % 2 else "#ffc3dc")
                cyl((t * .82, 0, 0), .2, .12, "#d93b80", (0, 90, 0), b=.03)

    def ghost():
        W = mat("#f4f6ff", .6, .2)
        lathe([(1.0, .5), (1.02, 1.0), (.98, 1.7), (.78, 2.35), (.4, 2.72), (0, 2.82)], lambda z: W)
        cyl((0, 0, .55), .98, .2, W, b=.06)
        for k in range(9):
            a = 2 * math.pi * k / 9
            sph((.78 * math.cos(a), .78 * math.sin(a), .42), (.32, .32, .34), W)
        for t in (-1, 1):
            sph((t * 1.02, -.2, 1.45), (.4, .24, .24), W, (0, t * -30, 0))
            sph((t * .33, -.84, 1.98), (.15, .08, .22), INK)
            sph((t * .33 + .05, -.92, 2.07), .05, WHT)
        sph((0, -.96, 1.5), (.17, .08, .2), INK)
        cheeks(.62, -.76, 1.62, .13)

    def ring():                                                  # a life ring
        with at(0, 0, 1.45, rx=-6):
            n = 48
            for k in range(8):
                a0 = 2 * math.pi * (k + .5) / 8
                q = [(1.02 * math.sin(a0 + 2 * math.pi * j / 8 / 8), 0, 1.02 * math.cos(a0 + 2 * math.pi * j / 8 / 8)) for j in range(9)]
                tube(q, .38, RED if k % 2 else WHT)
            for k in range(4):
                a = math.pi / 2 * k + math.pi / 4
                b = a + math.pi / 2
                pts = [(1.5 * math.sin(a + (b - a) * t / 8), -.05, 1.5 * math.cos(a + (b - a) * t / 8)) for t in range(9)]
                tube([(1.42 * math.sin(a), -.05, 1.42 * math.cos(a))] + [(x * (1 + .05 * math.sin(math.pi * i / 8)), y, z * (1 + .05 * math.sin(math.pi * i / 8))) for i, (x, y, z) in enumerate(pts)][1:-1] + [(1.42 * math.sin(b), -.05, 1.42 * math.cos(b))], .055, "#e8c58a")
        sph((0, 0, 0), (1.7, 1.0, .1), "#5cbcf0")

    def peach():
        P = "#ffb48a"
        lathe([(0, .05), (.62, .1), (1.12, .62), (1.24, 1.2), (1.02, 1.8), (.52, 2.2), (.16, 2.46), (0, 2.6)], lambda z: P)
        tube([(.84 * math.sin(math.pi * k / 8) + .02, -(1.27 * math.sin(math.pi * (k + 1.1) / 10.2)) * (1 - .2 * math.sin(math.pi * k / 8)), 2.5 - 2.3 * k / 8) for k in range(9)], .035, "#e8785c")
        face(-.14, -1.21, 1.3, .1, .13, .25)
        cheeks(.52, -1.13, 1.06, .15, "#ff7f78", -.14)
        tube([(0, 0, 2.5), (.04, 0, 2.86)], .06, "#7a4a28")
        for t, w in ((-1, 1.0), (1, .84)):
            with at(t * .08, -.05, 2.6, ry=t * 58, rx=-18, s=w):
                sph((0, 0, .74), (.34, .1, .78), "#5cb35a")
                tube([(0, -.1, .1), (0, -.1, 1.3)], .025, "#3a8f49")

    def gong():
        for x in (-1.45, 1.45):
            box((x, 0, 1.35), (.26, .34, 2.7), "#c8342c", .06)
            box((x, 0, .12), (.5, 1.1, .24), "#8f221c", .06)
        poly((0, 0, 2.66), [(-2.1, .16), (-1.7, 0), (1.7, 0), (2.1, .16), (1.6, .36), (0, .46), (-1.6, .36)], .5, "#c8342c", b=.05)
        for x in (-.55, .55):
            tube([(x, 0, 2.62), (x * .92, 0, 2.2)], .04, "#7a4a28")
        cyl((0, 0, 1.45), 1.0, .16, GOLD, (90, 0, 0), b=.05)
        tor((0, -.09, 1.45), .78, .045, "#d99a1e", (90, 0, 0))
        sph((0, -.08, 1.45), (.36, .14, .36), "#ffdf7a")
        with at(1.05, -.9, .65, ry=38):
            cyl((0, 0, 0), .07, 1.2, "#7a4a28", b=.02)
            sph((0, 0, .72), .25, WHT)

    def storybook():
        """A picture book held open: a house and a tree one side, a boat on the sea the other."""
        with at(0, 0, 1.3, rx=-14):
            for t in (-1, 1):
                with at(0, 0, 0, rz=t * -16):
                    box((t * 1.06, .1, 0), (2.12, .12, 2.5), "#e8503f", .06)
                    box((t * 1.0, -.03, .02), (1.96, .2, 2.28), "#fffaf0", .05)
                    box((t * 1.02, -.15, .02), (1.72, .03, 2.02), ["#cdeeff", "#ffe9c2"][t > 0], .01)
                    if t < 0:
                        box((-1.02, -.17, -.72), (1.7, .03, .56), "#7bd070", .01)
                        box((-1.3, -.24, -.22), (.62, .14, .56), "#ffd23e", .03)
                        poly((-1.3, -.24, .05), [(-.46, 0), (.46, 0), (0, .46)], .16, "#e8503f", b=.03)
                        box((-1.3, -.33, -.34), (.18, .04, .32), "#2b93d6", .02)
                        box((-.52, -.22, -.34), (.12, .08, .4), "#8a5a38", .02); sph((-.52, -.22, .08), (.32, .1, .36), "#3fae5a")
                        sph((-1.6, -.2, .74), (.2, .06, .2), "#ffc12e")
                    else:
                        box((1.02, -.17, -.66), (1.7, .03, .66), "#4fb3f2", .01)
                        poly((1.0, -.24, -.42), [(-.6, .26), (.6, .26), (.4, -.12), (-.4, -.12)], .12, "#e8503f", b=.03)
                        tube([(1.0, -.24, -.16), (1.0, -.24, .82)], .035, "#8a5a38")
                        poly((1.05, -.24, -.06), [(0, 0), (.6, 0), (0, .8)], .06, "#ffffff", b=.02)
                        sph((1.62, -.2, .74), (.16, .05, .16), "#ffc12e")
            cyl((0, .1, 0), .1, 2.5, "#c23a2c", b=.03)

    def sunny():
        Y = lit("#ffd23e", .35)
        for k in range(12):
            a = 2 * math.pi * k / 12
            with at(1.62 * math.sin(a), .06, 1.6 + 1.62 * math.cos(a), ry=math.degrees(a)):
                poly((0, 0, 0), [(-.24, -.26), (.24, -.26), (0, .36)], .22, "#ffa52e", b=.05)
        sph((0, 0, 1.6), (1.26, .8, 1.26), Y)
        face(0, -.84, 1.78, .15, .34, .4)
        cheeks(.7, -.72, 1.4, .15, "#ff9a5a", 0)

    make = {k: v for k, v in locals().items() if k in BITS}
    MAKE.update(make, car=car, face=face)
    assert set(make) == set(BITS), set(BITS) ^ set(make)
    FLOATS = "snowflake candy anchor sunny".split()

    @toy(360, 360, len(BITS), 10)
    def t_hbits(i):
        n = BITS[i]
        globals()["GOLD"] = mat(GLD, .25, .5)          # made anew for each picture
        look(z=1.4, lens=96, floor=n not in FLOATS, y=11.0 if n == "hedge" else 3.0)     # a maze is seen from above
        make[n]()
        fit(.05)
    return A


if __name__ == "__main__":
    models().main()
