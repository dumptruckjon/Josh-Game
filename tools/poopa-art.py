#!/usr/bin/env python3
"""Poopa's pictures (PLAN_POOPA.md): Josh's own drawings, lifted off his pages,
and the few things he did not draw (the junk, the trash can, the toothbrush),
drawn here in the same pencil and crayon.

    pip install numpy pillow scipy
    python3 tools/poopa-art.py <folder of page photos> --out assets/poopa

The photos are NOT in this repo and never should be: a page shows more than
the drawing (a table, a name). The folder holds p1 p2 p3 p4 back cred .jpg.
Every cut is a polygon typed by hand round one drawing, so nothing else on the
page can come along. Writes the atlases and scripts/poopa-art.js (the boxes).
"""
import argparse, json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage as nd

INK = np.array([44, 48, 60]) / 255.0
PAPER = np.array([251, 247, 236]) / 255.0


# ---- Lifting ink off a photographed page ------------------------------------
class Pages:
    def __init__(self, folder):
        self.f, self.c = folder, {}

    def get(self, k):
        if k not in self.c:
            p = os.path.join(self.f, k + ".jpg")
            self.c[k] = np.asarray(ImageOps.exif_transpose(Image.open(p)).convert("RGB")).astype(np.float32)
        return self.c[k]

    def ink(self, k, box, lo, hi, win=61):
        """colour and alpha of the marks: the paper is the local maximum, a mark
        is whatever is darker than it."""
        a = self.get(k)
        H, W = a.shape[:2]
        X0, Y0, X1, Y1 = [int(v) for v in (box[0] * W, box[1] * H, box[2] * W, box[3] * H)]
        p = win * 2
        cx0, cy0, cx1, cy1 = max(0, X0 - p), max(0, Y0 - p), min(W, X1 + p), min(H, Y1 + p)
        c = a[cy0:cy1, cx0:cx1]
        sm = nd.zoom(c, (0.25, 0.25, 1), order=1)
        bg = [nd.gaussian_filter(nd.maximum_filter(nd.median_filter(sm[..., i], 3), win // 4), win / 8) for i in range(3)]
        bg = np.stack([np.asarray(Image.fromarray(b).resize((c.shape[1], c.shape[0]), Image.BICUBIC)) for b in bg], -1)
        r = np.clip(c / np.maximum(bg, 1), 0, 1)
        d = 1 - r.min(-1)
        al = np.clip((d - lo) / (hi - lo), 0, 1)
        col = np.clip(1 - (1 - r) / np.maximum(np.clip(d / hi, 0, 1), 0.25)[..., None], 0, 1)
        s = np.s_[Y0 - cy0:Y1 - cy0, X0 - cx0:X1 - cx0]
        return col[s], al[s]


def poly_mask(shape, pts, z, soft=2.0):
    m = Image.new("L", (shape[1], shape[0]), 0)
    ImageDraw.Draw(m).polygon([(x / z, y / z) for x, y in pts], fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(soft))).astype(np.float32) / 255


def despeck(al, small, near):
    """drop specks: any mark smaller than `small` px that has no big mark near."""
    lab, n = nd.label(al > 0.18, structure=np.ones((3, 3)))
    if not n:
        return al
    size = nd.sum(al > 0.18, lab, range(1, n + 1))
    big = np.isin(lab, 1 + np.flatnonzero(size >= small))
    keep = nd.binary_dilation(big, iterations=near)
    return al * nd.gaussian_filter(keep.astype(np.float32), 1)


def is_brown(col):
    return (col[..., 0] - col[..., 2]) > 0.16


def is_pencil(col):
    return np.clip((0.62 - col.max(-1)) / 0.2, 0, 1)


def rgba(col, al):
    return Image.fromarray((np.dstack([np.clip(col, 0, 1), np.clip(al, 0, 1)]) * 255).astype("uint8"), "RGBA")


def trim(im, pad=3):
    b = im.getchannel("A").point(lambda q: 255 if q > 26 else 0).getbbox()
    b = (max(0, b[0] - pad), max(0, b[1] - pad), min(im.width, b[2] + pad), min(im.height, b[3] + pad))
    return im.crop(b)


def bolder(al, r):
    """a pencil line, r px fatter: the thin lines must read on a phone."""
    if r <= 0:
        return al
    k = int(math.ceil(r)) * 2 + 1
    yy, xx = np.mgrid[-(k // 2):k // 2 + 1, -(k // 2):k // 2 + 1]
    return np.clip(nd.gaussian_filter(nd.grey_dilation(al, footprint=(xx ** 2 + yy ** 2) <= r * r + 0.3), 0.5) * 1.12, 0, 1)


def lift(pages, page, box, z, keep, drop=(), brown_only=(), dark_only=(), lo=0.10, hi=0.32, line=False, bold=0, small=60, near=14, win=61, body=None, strong=1, faint=(), soft=2.0):
    col, al = pages.ink(page, box, lo, hi, win)
    m = poly_mask(al.shape, keep, z, soft)
    br = nd.gaussian_filter(is_brown(col).astype(np.float32), 1.2)
    for d in brown_only:                       # someone else's pencil crosses here
        q = poly_mask(al.shape, d, z)
        m = m * (1 - q * (1 - np.clip(br * 1.6, 0, 1)))
    for d in dark_only:                        # …or someone else's crayon
        q = poly_mask(al.shape, d, z)
        m = m * (1 - q) + q * nd.maximum_filter(is_pencil(col), 3)
    for d in drop:
        m = m * (1 - poly_mask(al.shape, d, z, min(soft, 1.2) if z >= 1 else soft))
    for d in faint:                            # the page behind shows here: only a real line
        q = poly_mask(al.shape, d, z)
        al = al * (1 - q) + np.clip((al - .5) * 2.4, 0, 1) * q
    al = despeck(al * m, small, near)
    if line:                                   # a pencil drawing: one pencil
        col = np.broadcast_to(INK, col.shape).copy()
    al = bolder(al, bold)
    if strong != 1:                            # a light scribble, pressed harder
        al = al ** strong
        col = np.where(is_brown(col)[..., None], col * np.array([.9, .8, .72]), col * (1 - .5 * is_pencil(col)[..., None]))
    im = rgba(col, al)
    if body:                                   # plain paper behind him, so nothing shows through
        b = poly_mask(al.shape, body, z, 3)
        under = rgba(np.broadcast_to(PAPER, col.shape), b * .94)
        under.alpha_composite(im)
        im = under
    return trim(im)


def scaled(im, h=None, w=None):
    s = (h / im.height) if h else (w / im.width)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


# ---- Josh's drawings: one polygon each --------------------------------------
FR = ("p1", (.10, .52, .64, .92), 1)
LT = ("p1", (.02, .06, 1, .44), 1)
P2 = ("p2", (0, .555, .26, .93), 1)
P3 = ("p3", (.06, .04, .92, .88), .42)
P4 = ("p4", (.13, .18, .93, .97), .42)
BK = ("back", (0, .04, 1, .95), .45)
SM = ("back", (.05, .79, .33, .92), 1.6)
CR = ("cred", (.05, .08, .92, .66), .8)


def drawings(pg):
    L = lambda src, keep, **k: lift(pg, *src, keep, **k)
    leg2 = [(334, 270), (362, 270), (372, 335), (408, 468), (392, 482), (352, 400), (338, 330)]
    S = {}
    S["poopa"] = L(FR, [(620, 760), (636, 640), (690, 555), (708, 476), (800, 476), (815, 462), (842, 478), (836, 565), (812, 600), (812, 735), (832, 742), (830, 764), (806, 768), (818, 800), (802, 816), (702, 818), (690, 892), (664, 892), (664, 828), (626, 828)],
                   body=[(642, 806), (690, 620), (728, 572), (770, 540), (772, 610), (796, 800)])
    S["f1"] = L(FR, [(15, 330), (60, 272), (100, 268), (130, 258), (205, 258), (222, 280), (250, 279), (345, 285), (372, 300), (372, 345), (354, 420), (347, 468), (322, 472), (314, 642), (284, 642), (284, 492), (240, 502), (172, 482), (158, 624), (118, 624), (122, 482), (15, 482)],
                  drop=[[(204, 426), (232, 426), (232, 520), (204, 520)]], brown_only=[leg2],
                  body=[(120, 388), (225, 284), (330, 300), (330, 440), (230, 410)])
    S["f2"] = L(FR, [(232, 160), (262, 160), (330, 100), (345, 40), (378, 18), (408, 80), (420, 165), (470, 112), (488, 125), (440, 196), (446, 210), (494, 270), (488, 334), (470, 334), (463, 392), (440, 392), (424, 300), (426, 281), (345, 285), (255, 277), (246, 260), (262, 200), (236, 200)],
                  brown_only=[[(410, 158), (500, 170), (500, 186), (410, 180)]], dark_only=[leg2],
                  body=[(262, 262), (350, 108), (385, 112), (432, 268)])
    S["f3"] = L(FR, [(520, 100), (560, 82), (600, 58), (642, 52), (672, 100), (640, 137), (630, 226), (690, 258), (752, 297), (750, 322), (700, 304), (630, 264), (634, 312), (622, 350), (624, 532), (585, 532), (582, 372), (505, 355), (484, 508), (455, 508), (472, 330), (490, 275), (502, 263), (442, 208), (446, 186), (525, 212), (516, 160)],
                  brown_only=[[(500, 176), (548, 184), (548, 196), (500, 188)]],
                  body=[(500, 280), (560, 130), (604, 150), (622, 310)])
    S["kid"] = L(FR, [(455, 803), (490, 758), (522, 752), (527, 692), (556, 692), (554, 800), (607, 812), (607, 828), (556, 834), (554, 875), (536, 914), (484, 908), (495, 838), (455, 815)], bold=1.2)
    S["hach1"] = L(FR, [(105, 190), (180, 108), (235, 30), (300, 12), (332, 60), (300, 82), (250, 112), (278, 135), (226, 166), (206, 190), (230, 262), (212, 278), (150, 235), (108, 206)], line=True, bold=1)
    S["hach2"] = L(FR, [(637, 143), (890, 140), (902, 256), (830, 258), (760, 236), (700, 234), (684, 238), (668, 243), (634, 238), (634, 212), (636, 165)], drop=[[(644, 221), (669, 228), (669, 244), (644, 244)], [(676, 227), (696, 231), (696, 244), (676, 244)], [(618, 138), (635, 138), (634, 176), (632, 244), (618, 244)]], soft=.8, line=True, bold=1, dark_only=[[(628, 142), (662, 142), (662, 240), (628, 240)]])
    S["grow"] = L(P2, [(50, 160), (105, 135), (140, 140), (160, 60), (200, 55), (225, 100), (262, 100), (310, 150), (306, 170), (288, 190), (290, 270), (330, 420), (380, 700), (372, 838), (228, 850), (228, 890), (200, 890), (200, 855), (10, 850), (12, 800), (0, 800), (0, 660), (15, 560), (60, 440), (120, 300), (85, 240), (60, 200)],
                    drop=[[(0, 760), (20, 760), (20, 805), (0, 805)]], strong=.8,
                    body=[(34, 838), (40, 660), (160, 230), (180, 140), (240, 108), (286, 150), (280, 262), (330, 440), (370, 700), (360, 830), (200, 845)])
    S["huge"] = L(P3, [(35, 690), (30, 480), (75, 420), (130, 260), (170, 150), (155, 40), (270, 25), (400, 75), (410, 110), (440, 150), (460, 220), (530, 120), (556, 130), (520, 330), (500, 420), (560, 640), (595, 750), (560, 756), (460, 748), (450, 800), (345, 888), (250, 880), (210, 850), (120, 836), (50, 800), (40, 720)], bold=2.0, small=90, strong=.55,
                    body=[(54, 755), (75, 540), (232, 112), (180, 74), (180, 58), (390, 88), (410, 108), (436, 280), (582, 748), (440, 736), (400, 800), (310, 872), (230, 830), (180, 765)])
    S["boom"] = L(P4, [(5, 160), (120, 120), (150, 30), (215, 10), (330, 40), (390, 110), (425, 180), (450, 480), (380, 560), (345, 650), (310, 750), (130, 750), (60, 690), (10, 640), (5, 400)],
                  drop=[[(130, 232), (180, 194), (250, 186), (300, 230), (318, 330), (314, 430), (284, 540), (236, 566), (225, 590), (170, 590), (115, 520), (85, 420), (85, 320)], [(300, 222), (326, 226), (340, 262), (346, 322), (336, 326), (322, 292), (306, 290)], [(78, 128), (106, 128), (106, 160), (78, 160)], [(16, 170), (50, 170), (50, 222), (16, 222)], [(411, 225), (436, 225), (436, 308), (411, 308)]], faint=[[(322, 236), (366, 236), (366, 345), (322, 345)]], line=True, bold=3.4, lo=.08, hi=.26, small=60, near=10)
    S["super"] = L(BK, [(0, 730), (0, 640), (190, 110), (215, 118), (300, 165), (400, 230), (490, 380), (520, 480), (560, 730), (555, 895), (450, 925), (270, 900), (30, 815), (20, 700)],
                   drop=[[(100, 480), (118, 480), (118, 650), (52, 662), (74, 590)], [(12, 550), (40, 550), (40, 572), (12, 572)], [(404, 480), (478, 430), (500, 560), (536, 720), (532, 850), (470, 890), (280, 850), (250, 800), (384, 740), (405, 600)], [(262, 165), (285, 165), (285, 176), (262, 176)], [(220, 590), (240, 590), (240, 690), (220, 690)]], line=True, bold=3.2, lo=.10, hi=.26, small=70, near=6,
                   body=[(0, 780), (0, 720), (30, 650), (200, 125), (300, 200), (400, 270), (475, 385), (525, 600), (550, 740), (543, 875), (450, 908), (280, 890), (32, 812)])
    S["pyramid"] = L(BK, [(568, 705), (590, 640), (598, 608), (606, 608), (634, 680), (632, 696), (584, 694), (578, 706)], line=True, bold=1.8, lo=.22, hi=.42, small=120, near=3, body=[(580, 684), (601, 622), (626, 684)])
    S["burst"] = L(BK, [(538, 512), (570, 512), (570, 552), (538, 552)], line=True, bold=1, lo=.10, hi=.30, small=8)
    S["b1"] = L(SM, [(38, 330), (60, 295), (80, 270), (112, 280), (105, 310), (125, 360), (110, 385), (66, 402), (62, 350), (42, 355)], line=True, bold=.8, small=6, lo=.08, hi=.26)
    S["b2"] = L(SM, [(125, 150), (128, 95), (190, 55), (245, 85), (262, 118), (300, 210), (362, 320), (312, 400), (160, 382), (168, 300), (195, 215), (130, 170)], line=True, bold=1.0, lo=.10, hi=.28, near=5, body=[(168, 370), (255, 130), (285, 215), (352, 320), (306, 388)])
    S["b3"] = L(SM, [(500, 118), (530, 118), (580, 280), (630, 408), (532, 500), (420, 460), (412, 445), (405, 380), (425, 290)],
                drop=[[(490, 384), (506, 384), (540, 418), (536, 430), (500, 410)], [(556, 424), (590, 434), (590, 452), (556, 440)], [(604, 440), (650, 440), (650, 490), (600, 468)]], line=True, bold=1.0, lo=.10, hi=.28, near=5, body=[(425, 420), (440, 280), (517, 130), (570, 300), (618, 410), (540, 484)])
    S["n1"] = lift(pg, "p1", (.03, .90, .13, 1), 1, [(36, 56), (118, 56), (118, 200), (72, 204), (52, 196), (36, 186)], line=True, bold=1.5, lo=.18, hi=.38, drop=[[(28, 90), (46, 90), (46, 108), (28, 108)]])
    S["n2"] = lift(pg, "p2", (.64, .79, .80, .90), 1, [(0, 0), (270, 0), (270, 280), (0, 280)], line=True, bold=2, small=260, near=5, lo=.14, hi=.34)
    S["n3"] = lift(pg, "p3", (.08, .80, .24, .91), 1, [(0, 0), (260, 0), (260, 280), (0, 280)], line=True, bold=2, small=260, near=5, lo=.14, hi=.34)
    S["n4"] = L(P4, [(8, 680), (50, 680), (105, 735), (100, 760), (70, 830), (8, 830)], line=True, bold=2, lo=.08, hi=.26)
    return S


# His writing. Each word is one box on the page he wrote it on.
def words(pg):
    W = {}
    b = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    w = lambda src, keep, **k: lift(pg, *src, keep, line=True, **k)
    W["title"] = w(BK, [(35, 95), (70, 88), (160, 70), (205, 35), (290, 28), (304, 80), (240, 104), (190, 112), (165, 136), (82, 212), (58, 212)], bold=2.4)
    for n, bx in dict(IS=(98, 192, 252, 396), A=(380, 236, 530, 392), VERY=(600, 150, 1092, 346), PLE=(84, 408, 378, 588), GAME=(465, 405, 922, 592), AS=(58, 630, 238, 776), YOU=(300, 640, 596, 808), PLAY=(695, 595, 1032, 762), IT=(1072, 548, 1300, 728), HARDER=(95, 815, 560, 945)).items():
        W["t" + n] = w(LT, b(*bx), bold=1.2, small=20)
    W["tSIM"] = w(LT, [(1240, 104), (1500, 104), (1500, 392), (1240, 392)], bold=1.2, small=120, lo=.16, hi=.34, win=26, near=4, drop=[b(1360, 368, 1396, 398)])
    # SIMPLE ran over the fold in the page: "si", the m from "game", then "ple"
    m_ = w(LT, b(632, 418, 756, 512), bold=1.2)
    a_, c_ = W.pop("tSIM"), W.pop("tPLE")
    im = Image.new("RGBA", (a_.width + m_.width + c_.width + 70, 300), (0, 0, 0, 0))
    im.alpha_composite(a_, (0, 0)); im.alpha_composite(m_, (a_.width + 30, 130)); im.alpha_composite(c_, (a_.width + m_.width + 66, 74))
    W["tSIMPLE"] = trim(im)
    W["tGETS"] = w(LT, b(1318, 562, 1656, 846), bold=1.2, small=160, lo=.16, hi=.34, win=26, near=4, drop=[[(1430, 760), (1462, 772), (1462, 846), (1430, 846)], [(1440, 640), (1452, 640), (1452, 650), (1440, 650)]])
    # the credits page, cut before the last word of each line
    W["cAUTHOR"] = w(CR, [(95, 30), (400, 34), (720, 50), (720, 200), (130, 235), (95, 235)], bold=2.2)
    W["cIS"] = w(CR, b(724, 37, 850, 188), bold=2.2)
    W["cJOSH"] = w(CR, [(95, 250), (132, 238), (240, 222), (538, 222), (538, 372), (95, 372)], bold=2.2)
    W["cILL"] = w(CR, [(92, 384), (144, 384), (144, 398), (560, 398), (600, 406), (870, 406), (884, 432), (925, 432), (925, 482), (952, 544), (942, 552), (870, 552), (700, 590), (150, 655), (92, 655)], bold=2.2, drop=[b(224, 596, 252, 616), b(280, 540, 296, 560), b(800, 520, 818, 536)])
    W["cIS2"] = w(CR, [(926, 402), (972, 402), (972, 452), (1035, 452), (1035, 578), (951, 578), (951, 505), (940, 470), (926, 464)], bold=2.2)
    W["cJOSH2"] = w(CR, [(130, 650), (596, 650), (596, 800), (500, 870), (240, 912), (190, 912)], bold=2.2, drop=[b(188, 838, 206, 856)])
    return W


def letters(pg, S):
    G = {}
    b = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    w = lambda src, keep, **k: lift(pg, *src, keep, line=True, **k)
    G["A"] = w(CR, b(100, 32, 218, 232), bold=2.6, small=90, near=3)
    G["U"] = w(CR, b(222, 34, 322, 150), bold=2.6, small=90, near=3)
    G["T"] = w(CR, b(322, 34, 398, 172), bold=2.6, small=90, near=3)
    G["H"] = w(CR, b(450, 232, 536, 372), bold=2.6, small=90, near=3)
    G["O"] = w(CR, b(508, 68, 582, 174), bold=2.6, small=90, near=3)
    G["R"] = w(CR, b(618, 64, 712, 194), bold=2.6, small=90, near=3)
    G["I"] = w(CR, [(92, 384), (144, 384), (144, 655), (92, 655)], bold=2.6, small=90, near=3)
    G["S"] = w(CR, b(345, 222, 448, 362), bold=2.6, small=90, near=3)
    G["C"] = w(FR, [(752, 146), (824, 146), (824, 230), (772, 230), (752, 190)], bold=1.6)
    G["M"] = w(LT, b(632, 418, 756, 512), bold=1.4)
    G["P"] = w(BK, [(35, 98), (68, 96), (76, 118), (72, 140), (80, 212), (60, 212)], bold=2.6, small=90, near=3)
    G["E"] = w(LT, b(734, 198, 824, 318), bold=1.6)
    G["V"] = w(LT, b(606, 192, 714, 338), bold=1.6)
    G["Y"] = w(LT, b(1012, 160, 1088, 342), bold=1.6)
    G["G"] = w(LT, b(1322, 592, 1386, 722), bold=1.6)
    # he never wrote a B: his own 3 against a line makes one
    three = scaled(S["n3"], h=200)
    B = Image.new("RGBA", (int(three.width * .62) + 40, 216))
    crop = three.crop((int(three.width * .42), 0, three.width, three.height))
    B.alpha_composite(crop, (30, 8))
    pencil(B, [(30, 6), (26, 110), (31, 212)], 9, 5)
    G["B"] = trim(B)
    ex = Image.new("RGBA", (60, 220))
    pencil(ex, [(32, 8), (27, 80), (30, 150)], 11, 6)
    pencil(ex, [(26, 196), (34, 204), (25, 207)], 12, 7)
    G["!"] = trim(ex)
    dot = Image.new("RGBA", (40, 220))
    pencil(dot, [(16, 198), (24, 205), (15, 208)], 12, 8)
    G["."] = trim(dot)
    return G


# ---- Pencil and crayon, for what he did not draw ----------------------------
def curve(pts, n=16):
    """Catmull-Rom through pts."""
    p = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = [np.array(q, float) for q in p[i - 1:i + 3]]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    out.append(tuple(pts[-1]))
    return out


def ring(pts, n=16):
    k = len(pts)
    q = [pts[(i - 1) % k] for i in range(k + 3)]
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = [np.array(v, float) for v in q[i - 1:i + 3]]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(tuple(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out


_grain = {}


def grain(shape, seed, s):
    k = (shape, seed, s)
    if k not in _grain:
        r = np.random.default_rng(seed)
        g = nd.gaussian_filter(r.normal(0, 1, shape), s)
        _grain[k] = (g - g.mean()) / g.std()
    return _grain[k]


def lay(im, al, col):
    a = np.asarray(im).astype(np.float32) / 255
    al = np.clip(al, 0, 1)[..., None]
    A = a[..., 3:]
    o = al + A * (1 - al)
    c = (np.array(col) * al + a[..., :3] * A * (1 - al)) / np.maximum(o, 1e-4)
    im.paste(Image.fromarray((np.dstack([c, o]) * 255).astype("uint8"), "RGBA"))


def wobble(pts, amp, seed):
    r = np.random.default_rng(seed)
    n = len(pts)
    t = np.arange(n)
    f = lambda: sum(r.uniform(.3, 1) * np.sin(t * r.uniform(.02, .16) + r.uniform(0, 6)) for _ in range(3)) / 2
    dx, dy = f() * amp, f() * amp
    return [(x + dx[i], y + dy[i]) for i, (x, y) in enumerate(pts)]


def pencil(im, pts, w=5, seed=1, passes=2, amp=1.6, col=INK, smooth=True, a=.95):
    if smooth and len(pts) < 40:
        pts = curve(pts)
    out = np.zeros((im.height, im.width), np.float32)
    for k in range(passes):
        m = Image.new("L", (im.width * 2, im.height * 2), 0)
        d = ImageDraw.Draw(m)
        q = [(x * 2, y * 2) for x, y in wobble(pts, amp, seed * 7 + k)]
        ww = max(1, int(round(w * 2 * (1 if k == 0 else .6))))
        d.line(q, fill=255, width=ww, joint="curve")
        for x, y in (q[0], q[-1]):
            d.ellipse((x - ww / 2, y - ww / 2, x + ww / 2, y + ww / 2), fill=255)
        out = np.maximum(out, np.asarray(m.resize(im.size, Image.LANCZOS)).astype(np.float32) / 255)
    g = grain(out.shape, seed, .8)
    lay(im, out * a * np.clip(.92 + g * .16, .45, 1), col)


def crayon(im, poly, col, ang=70, gap=9, w=9, seed=1, solid=.35, rough=3.0, over=5, bite=1.1, wax=.34):
    """wax over paper: back-and-forth strokes, showing the paper's tooth."""
    H, W = im.height, im.width
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255)
    inside = np.asarray(m) > 127
    dist = nd.distance_transform_edt(inside) - nd.distance_transform_edt(~inside)
    edge = np.clip((dist + over * .3 + grain((H, W), seed + 5, 5) * rough) / 2.5, 0, 1)
    st = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(st)
    r = np.random.default_rng(seed)
    a = math.radians(ang)
    ux, uy, vx, vy = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
    R = math.hypot(W, H) / 2
    pts, s, k = [], -R, 0
    while s < R:
        e = R if k % 2 else -R
        pts.append((W / 2 + vx * s + ux * e, H / 2 + vy * s + uy * e))
        s += gap * r.uniform(.6, 1.35)
        k += 1
    for p, q in zip(pts, pts[1:]):
        d.line([p, q], fill=int(r.uniform(170, 255)), width=max(2, int(w * r.uniform(.8, 1.25))))
    s = np.asarray(st.filter(ImageFilter.GaussianBlur(.8))).astype(np.float32) / 255
    tooth = np.clip(.78 + grain((H, W), seed + 9, bite) * wax, 0, 1)
    al = edge * np.clip(solid + s * (1 - solid * .4), 0, 1) * np.clip(tooth + solid * .3, 0, 1)
    v = 1 + grain((H, W), seed + 3, 7)[..., None] * .03
    lay(im, al, np.clip(np.array(col) / 255 * v, 0, 1))


def sheet(w, h):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def ellipse(cx, cy, rx, ry, n=48, a0=0, a1=360):
    return [(cx + rx * math.cos(math.radians(t)), cy + ry * math.sin(math.radians(t))) for t in np.linspace(a0, a1, n)]


def things():
    T = {}
    # pizza crust, bitten
    im = sheet(300, 210)
    o = ring([(28, 150), (30, 92), (84, 44), (160, 28), (236, 48), (276, 104), (268, 158), (228, 166), (212, 128), (176, 146), (150, 116), (118, 142), (92, 118), (72, 166)])
    crayon(im, o, (222, 158, 78), 60, 10, 10, 3, .5)
    crayon(im, ring([(86, 118), (120, 92), (170, 84), (214, 98), (214, 122), (176, 140), (150, 112), (118, 136)]), (250, 206, 70), 20, 8, 9, 5, .5)
    crayon(im, ellipse(164, 100, 16, 13), (206, 52, 40), 40, 6, 7, 8, .7)
    pencil(im, o + o[:1], 5, 3, smooth=False)
    pencil(im, [(52, 100), (100, 66), (164, 54), (230, 74)], 3, 5, 1)
    T["crust"] = trim(im)
    # banana peel
    im = sheet(300, 250)
    o = ring([(150, 22), (166, 26), (172, 74), (206, 120), (262, 142), (288, 186), (264, 200), (214, 176), (178, 150), (186, 206), (160, 238), (142, 224), (142, 156), (104, 176), (52, 208), (20, 196), (40, 150), (100, 116), (132, 74), (138, 26)], 10)
    crayon(im, o, (250, 208, 48), 75, 10, 10, 11, .55)
    crayon(im, ring([(136, 20), (170, 20), (168, 48), (138, 48)]), (120, 78, 38), 80, 6, 7, 12, .7)
    pencil(im, o + o[:1], 5, 12, smooth=False)
    pencil(im, [(150, 60), (152, 120), (160, 210)], 3, 13, 1)
    pencil(im, [(140, 96), (100, 140), (50, 180)], 3, 14, 1)
    pencil(im, [(164, 92), (200, 142), (262, 176)], 3, 15, 1)
    T["peel"] = trim(im)
    # an old striped sock, with his stink lines
    im = sheet(270, 290)
    o = ring([(70, 60), (150, 52), (156, 120), (166, 170), (222, 196), (246, 236), (212, 268), (130, 262), (82, 226), (76, 150)], 10)
    crayon(im, o, (238, 240, 246), 80, 9, 9, 21, .7)
    for i, (y0, y1) in enumerate([(66, 90), (112, 136), (158, 182)]):
        crayon(im, [(72, y0 + 4), (154, y0 - 4), (158 + i * 5, y1 - 4), (76, y1 + 4)], (74, 150, 226), 5, 7, 8, 22 + i, .6)
    crayon(im, ring([(196, 190), (236, 214), (240, 246), (206, 262), (188, 232)]), (74, 150, 226), 50, 8, 8, 27, .6)
    pencil(im, o + o[:1], 5, 23, smooth=False)
    pencil(im, [(78, 212), (108, 200), (126, 226), (118, 258)], 3, 24, 1)
    for i, x in enumerate((90, 116, 142)):
        pencil(im, [(x, 40), (x + 8, 26), (x - 2, 14), (x + 6, 2)], 3.5, 25 + i, 1)
    T["sock"] = trim(im)
    # a twisted candy wrapper
    im = sheet(320, 190)
    L = [(108, 62), (46, 24), (20, 60), (44, 88), (16, 122), (52, 164), (110, 122)]
    R = [(212, 62), (270, 20), (302, 58), (276, 90), (304, 128), (262, 168), (212, 124)]
    B = ellipse(160, 94, 66, 52)
    for q, sd in ((L, 31), (R, 32)):
        crayon(im, q, (250, 150, 196), 20 if sd == 31 else 160, 9, 9, sd, .5)
    crayon(im, B, (236, 72, 140), 65, 9, 10, 33, .55)
    for x in (128, 160, 192):
        crayon(im, [(x - 7, 50), (x + 9, 50), (x + 5, 140), (x - 11, 140)], (255, 240, 246), 88, 7, 8, x, .7)
    pencil(im, B + B[:1], 5, 34, smooth=False)
    pencil(im, L, 4.5, 35, smooth=False)
    pencil(im, R, 4.5, 36, smooth=False)
    for q in ([(104, 78), (60, 64)], [(104, 102), (58, 120)], [(216, 78), (262, 66)], [(216, 104), (258, 122)]):
        pencil(im, q, 3, 37, 1)
    T["wrapper"] = trim(im)
    # a crushed can
    im = sheet(220, 290)
    o = ring([(44, 44), (176, 40), (182, 92), (162, 132), (184, 178), (178, 248), (42, 252), (38, 184), (60, 140), (36, 96)], 10)
    crayon(im, o, (226, 58, 52), 78, 10, 10, 41, .55)
    crayon(im, [(56, 120), (168, 106), (172, 156), (58, 170)], (255, 250, 238), 10, 8, 9, 42, .75)
    crayon(im, ellipse(110, 42, 66, 18), (196, 202, 212), 10, 6, 7, 43, .7)
    pencil(im, o + o[:1], 5, 44, smooth=False)
    pencil(im, ellipse(110, 42, 66, 18), 4.5, 45, smooth=False)
    pencil(im, ellipse(114, 40, 20, 7), 3.5, 46, 1, smooth=False)
    pencil(im, [(60, 140), (100, 128), (162, 132)], 3.5, 47, 1)
    pencil(im, [(38, 184), (90, 196), (180, 180)], 3, 48, 1)
    T["can"] = trim(im)
    # a donut with a bite out
    im = sheet(270, 250)
    o = ring([(30, 128), (46, 66), (106, 26), (168, 28), (196, 48), (190, 76), (214, 84), (212, 110), (242, 118), (236, 170), (190, 216), (120, 226), (56, 196)], 10)
    crayon(im, o, (214, 150, 86), 55, 10, 10, 51, .55)
    f = ring([(40, 116), (62, 62), (110, 36), (164, 38), (184, 54), (178, 82), (202, 92), (200, 116), (226, 126), (208, 156), (184, 146), (164, 172), (138, 156), (104, 178), (84, 152), (52, 158)], 10)
    crayon(im, f, (246, 132, 182), 80, 9, 10, 52, .6)
    crayon(im, ellipse(130, 112, 27, 21), (250, 245, 232), 10, 5, 7, 53, 1, 1)
    pencil(im, o + o[:1], 5, 54, smooth=False)
    pencil(im, ellipse(130, 112, 27, 21), 4.5, 55, smooth=False)
    pencil(im, f + f[:1], 2.6, 56, 1, smooth=False, a=.6)
    r = np.random.default_rng(4)
    cs = [(255, 224, 70), (90, 180, 240), (120, 210, 120), (255, 255, 255)]
    for i, (x, y) in enumerate([(70, 104), (92, 70), (128, 58), (160, 66), (168, 100), (74, 138), (110, 150), (150, 146), (186, 124)]):
        t = r.uniform(0, 3.1)
        pencil(im, [(x - 7 * math.cos(t), y - 7 * math.sin(t)), (x + 7 * math.cos(t), y + 7 * math.sin(t))], 6, 60 + i, 1, .3, np.array(cs[i % 4]) / 255)
    T["donut"] = trim(im)
    # a chip bag
    im = sheet(240, 290)
    o = [(40, 30), (62, 40), (84, 28), (108, 40), (132, 27), (156, 40), (180, 27), (204, 38), (196, 140), (212, 252), (188, 244), (164, 258), (140, 246), (116, 260), (92, 247), (68, 260), (44, 246), (24, 256), (40, 150)]
    crayon(im, o, (250, 140, 40), 72, 10, 10, 71, .55)
    crayon(im, ellipse(120, 150, 52, 44), (255, 224, 80), 30, 8, 9, 72, .65)
    crayon(im, ring([(94, 150), (122, 122), (152, 146), (124, 176)]), (230, 170, 60), 60, 7, 8, 73, .7)
    pencil(im, o + o[:1], 5, 74, smooth=False)
    pencil(im, ellipse(120, 150, 52, 44), 4, 75, 1, smooth=False)
    pencil(im, ring([(94, 150), (122, 122), (152, 146), (124, 176)]), 3.5, 76, 1, smooth=False)
    for x in (70, 98, 130, 160, 184):
        pencil(im, [(x, 48), (x + 2, 66)], 3, x, 1)
        pencil(im, [(x - 4, 222), (x - 3, 240)], 3, x + 1, 1)
    T["chips"] = trim(im)
    # an apple core
    im = sheet(220, 270)
    o = ring([(52, 62), (110, 74), (168, 58), (184, 82), (140, 112), (132, 150), (150, 190), (186, 214), (164, 244), (108, 236), (54, 246), (36, 218), (76, 190), (90, 150), (80, 112), (38, 88)], 10)
    crayon(im, o, (250, 240, 196), 80, 9, 9, 81, .75)
    crayon(im, ring([(50, 60), (110, 72), (170, 56), (186, 84), (146, 104), (110, 92), (74, 104), (36, 88)]), (214, 44, 48), 10, 8, 9, 82, .6)
    crayon(im, ring([(38, 214), (74, 196), (110, 214), (150, 196), (188, 214), (164, 246), (108, 236), (54, 248)]), (214, 44, 48), 170, 8, 9, 83, .6)
    pencil(im, o + o[:1], 5, 84, smooth=False)
    pencil(im, [(110, 72), (112, 44), (126, 18)], 7, 85, col=np.array([106, 70, 40]) / 255)
    for x, y in ((104, 140), (118, 156)):
        pencil(im, [(x, y), (x + 2, y + 12)], 7, x, 1, .4)
    T["core"] = trim(im)
    # fish bones
    im = sheet(330, 170)
    hd = ring([(22, 84), (56, 40), (104, 44), (112, 86), (102, 126), (56, 130)])
    crayon(im, hd, (226, 236, 240), 70, 8, 9, 91, .8)
    pencil(im, hd + hd[:1], 5, 92, smooth=False)
    pencil(im, [(52, 66), (66, 80)], 4.5, 93, 1); pencil(im, [(66, 66), (52, 80)], 4.5, 94, 1)
    pencil(im, [(28, 96), (52, 100)], 4, 95, 1)
    pencil(im, [(110, 86), (180, 82), (262, 86)], 7, 96)
    for i, x in enumerate((136, 164, 192, 220)):
        h = 40 - i * 7
        pencil(im, [(x + 8, 84 - h), (x, 84), (x + 8, 84 + h)], 5.5, 97 + i)
    tl = [(260, 86), (308, 44), (298, 86), (310, 130), (260, 86)]
    crayon(im, tl, (226, 236, 240), 40, 8, 8, 104, .8)
    pencil(im, tl, 5, 105, smooth=False)
    T["bones"] = trim(im)
    # the very last bite: one little cookie
    im = sheet(170, 170)
    o = ellipse(85, 85, 60, 57)
    crayon(im, o, (206, 146, 84), 50, 9, 10, 111, .65)
    for i, (x, y) in enumerate(((62, 62), (102, 56), (80, 92), (112, 102), (58, 112))):
        crayon(im, ellipse(x, y, 10, 9), (84, 50, 30), 30, 4, 6, 112 + i, .9, 1)
    pencil(im, o, 5, 118, smooth=False)
    T["cookie"] = trim(im)
    # the trash can, and its lid
    im = sheet(300, 330)
    o = [(34, 30), (266, 30), (240, 306), (60, 306)]
    crayon(im, o, (150, 162, 178), 84, 11, 11, 121, .55)
    pencil(im, [(34, 30), (60, 306), (150, 312), (240, 306), (266, 30)], 6, 122, smooth=False, passes=2)
    for i, x in enumerate((92, 150, 208)):
        pencil(im, [(x, 56), (150 + (x - 150) * .86, 284)], 4.5, 123 + i, 2)
    pencil(im, ellipse(150, 30, 116, 18), 5, 127, smooth=False)
    for i, x in enumerate((78, 104, 130)):
        pencil(im, [(x + 118, 210), (x + 110, 222)], 1, i, 1, a=0)
    T["bin"] = trim(im)
    im = sheet(320, 130)
    o = ring([(20, 104), (34, 66), (100, 40), (160, 34), (220, 40), (288, 66), (302, 104), (160, 120)])
    crayon(im, o, (172, 184, 200), 12, 9, 10, 131, .6)
    pencil(im, o + o[:1], 6, 132, smooth=False)
    pencil(im, [(126, 40), (130, 12), (190, 12), (194, 40)], 7, 133)
    pencil(im, [(40, 92), (160, 104), (284, 92)], 3.5, 134, 1)
    T["lid"] = trim(im)
    # the toothbrush: bristles down at the left end, toothpaste on top
    im = sheet(820, 230)
    o = ring([(30, 66), (60, 46), (300, 52), (420, 70), (600, 66), (756, 66), (798, 78), (800, 104), (758, 118), (600, 118), (420, 116), (300, 118), (60, 114), (30, 96)], 10)
    crayon(im, o, (70, 160, 236), 12, 11, 11, 141, .65)
    crayon(im, ring([(520, 78), (760, 76), (780, 92), (760, 106), (520, 104)]), (255, 224, 90), 8, 8, 9, 142, .7)
    br = [(46, 112), (286, 116), (280, 204), (54, 202)]
    crayon(im, br, (255, 255, 252), 88, 8, 9, 143, .95, 2)
    for i, x in enumerate(range(58, 284, 19)):
        pencil(im, [(x, 116), (x + (i % 3 - 1) * 2, 200)], 3.6, 150 + i, 1, 1, a=.7)
    pencil(im, [(46, 112), (52, 204), (168, 208), (282, 204), (288, 114)], 5, 144, smooth=False)
    pencil(im, o + o[:1], 6, 145, smooth=False)
    T["toothbrush"] = trim(im)
    # a tooth, clean; the gunk goes over it
    im = sheet(260, 290)
    o = ring([(26, 40), (130, 22), (234, 40), (244, 150), (222, 250), (170, 272), (90, 272), (38, 250), (16, 150)])
    ImageDraw.Draw(im).polygon([tuple(q) for q in o], fill=(255, 255, 252, 255))
    crayon(im, o, (250, 250, 246), 80, 7, 10, 161, 1, 1)
    crayon(im, ring([(196, 70), (222, 74), (222, 200), (190, 244)]), (206, 222, 238), 84, 8, 8, 162, .3)
    pencil(im, o + o[:1], 6.5, 163, smooth=False)
    T["tooth"] = trim(im)
    for k in range(3):
        im = sheet(250, 260)
        r = np.random.default_rng(170 + k)
        for j in range(6):
            cx, cy = 125 + 62 * math.cos(j * 1.05 + k) * (j > 0), 130 + 62 * math.sin(j * 1.05 + k) * (j > 0)
            q = ring([(cx + r.uniform(34, 62) * math.cos(t), cy + r.uniform(26, 52) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 7)[:-1]])
            crayon(im, q, [(132, 156, 44), (110, 78, 40), (170, 178, 60)][(j + k) % 3], r.uniform(0, 180), 8, 9, 171 + k * 9 + j, .55)
        for j in range(3):
            x, y = r.uniform(50, 150), r.uniform(60, 190)
            pencil(im, [(x + i * 13, y + (11 if i % 2 else -11) + r.uniform(-4, 4)) for i in range(6)], 4, 180 + k * 5 + j, 1, 2, a=.6)
        T["gunk%d" % (k + 1)] = trim(im)
    # crayon sparkle, crumbs, dust, a foam bubble
    im = sheet(200, 200)
    for i, t in enumerate(np.arange(0, 360, 45)):
        a = math.radians(t)
        l = 90 if i % 2 == 0 else 60
        pencil(im, [(100 + 26 * math.cos(a), 100 + 26 * math.sin(a)), (100 + l * math.cos(a), 100 + l * math.sin(a))], 11, 200 + i, 2, 1, np.array([250, 196, 36]) / 255)
    T["spark"] = trim(im)
    im = sheet(130, 130)
    o = ellipse(65, 65, 50, 49)
    crayon(im, o, (255, 255, 255), 40, 9, 9, 211, .75, 1)
    pencil(im, o, 4, 212, 1, smooth=False, col=np.array([110, 150, 190]) / 255)
    pencil(im, [(42, 52), (54, 40)], 5, 213, 1, col=np.array([150, 190, 226]) / 255)
    T["bubble"] = trim(im)
    # a spat poop: a scribbled curl, his brown
    im = sheet(190, 170)
    o = ring([(20, 132), (34, 98), (52, 92), (58, 62), (86, 52), (104, 18), (116, 50), (134, 66), (138, 94), (160, 104), (170, 134), (150, 152), (40, 152)])
    crayon(im, o, (146, 84, 50), 70, 9, 10, 221, .6)
    pencil(im, o + o[:1], 5, 222, smooth=False)
    pencil(im, [(52, 94), (92, 104), (136, 94)], 4, 223, 1)
    pencil(im, [(62, 66), (96, 74), (128, 64)], 4, 224, 1)
    T["glob"] = trim(im)
    # the splat it leaves
    im = sheet(260, 180)
    r = np.random.default_rng(9)
    q = [(130 + (r.uniform(52, 78) if i % 2 else r.uniform(92, 122)) * math.cos(t), 92 + (r.uniform(34, 48) if i % 2 else r.uniform(58, 80)) * math.sin(t)) for i, t in enumerate(np.linspace(0, 2 * math.pi, 23)[:-1])]
    crayon(im, ring(q, 6), (146, 84, 50), 30, 10, 10, 231, .5)
    T["splat"] = trim(im)
    # digits he has not needed yet
    dg = dict(n5=[[(112, 24), (52, 26), (46, 90), (92, 84), (122, 124), (96, 176), (40, 174)]], n6=[[(104, 20), (52, 70), (36, 140), (70, 182), (112, 156), (98, 110), (44, 122)]],
              n7=[[(30, 28), (116, 26), (84, 100), (58, 184)]], n8=[[(82, 96), (42, 66), (76, 22), (112, 54), (78, 98), (34, 140), (70, 186), (118, 152), (82, 96)]])
    for i, (n, ss) in enumerate(dg.items()):
        im = sheet(150, 200)
        for s in ss:
            pencil(im, s if n != "n7" else s, 8, 240 + i, 2, smooth=n != "n7")
        T[n] = trim(im)
    return T


def mouth(pg):
    """The brushing picture: Super Poopa's own smile, wide open, and his eyes."""
    U = lift(pg, *BK, [(118, 425), (172, 420), (172, 456), (152, 470), (150, 600), (172, 690), (215, 745), (262, 758), (320, 735), (366, 660), (372, 610), (355, 540), (326, 440), (330, 392), (352, 392), (400, 600), (402, 670), (340, 775), (230, 790), (150, 730), (116, 610)], line=True, bold=4, lo=.10, hi=.26, near=5, drop=[[(156, 418), (176, 418), (176, 447), (156, 447)]])
    # inside it: dark crayon and a tongue, under his line
    k = 900 / 267.0
    u = [((x - 126) * k + 24, (y - 392) * k + 24) for x, y in [(160, 432), (140, 470), (130, 540), (132, 610), (147, 670), (172, 718), (205, 752), (245, 768), (290, 764), (333, 740), (368, 700), (385, 650), (388, 620), (380, 580), (364, 520), (349, 470), (340, 430), (336, 402)]]
    im = sheet(950, 1340)
    top = [(u[-1][0], u[-1][1]), (620, 70), (400, 92), (u[0][0], u[0][1])]
    crayon(im, curve(u, 8) + curve(top, 8), (120, 52, 44), 72, 15, 15, 301, .95, 4, 2, 3.4, .1)
    crayon(im, ring([(40, 120), (400, 60), (640, 40), (890, 20), (890, 120), (620, 160), (380, 190), (40, 250)]), (238, 142, 150), 10, 13, 14, 305, .85, 5, 4, 3, .14)
    crayon(im, ring([(110, 1010), (260, 1130), (460, 1180), (660, 1130), (830, 1000), (880, 1200), (690, 1340), (480, 1360), (290, 1340), (60, 1200)]), (238, 142, 150), 170, 13, 14, 306, .85, 5, 4, 3, .14)
    crayon(im, ellipse(480, 930, 235, 190), (228, 98, 116), 40, 14, 14, 302, .85, 5, 5, 3, .14)
    # nothing spills past his line
    lips = Image.new("L", im.size, 0)
    ImageDraw.Draw(lips).polygon([tuple(q) for q in curve(u, 8) + curve(top, 8)], fill=255)
    im.putalpha(Image.fromarray(np.minimum(np.asarray(im.getchannel("A")), np.asarray(lips.filter(ImageFilter.GaussianBlur(3))))))
    pencil(im, [(470, 800), (482, 900), (476, 1020)], 6, 303, 2, 3, a=.6)
    pencil(im, top, 13, 304, 2, 3)
    U = scaled(U, w=round((393 - 126) * k) + 10)
    im.alpha_composite(U, (19, 1335 - U.height if U.height > 1310 else 24))
    U = trim(im)
    e1 = lift(pg, *BK, [(150, 200), (180, 182), (215, 186), (228, 350), (160, 352), (155, 260)], line=True, bold=2.6, lo=.08, hi=.24)
    e2 = lift(pg, *BK, [(262, 182), (275, 178), (308, 182), (322, 330), (304, 382), (290, 345), (262, 285), (256, 240)], line=True, bold=2.6, lo=.08, hi=.24, drop=[[(300, 196), (330, 196), (330, 222), (306, 214)]])
    return U, e1, e2


# ---- Packing ----------------------------------------------------------------
def pack(items, width, pad=4):
    """shelves, tallest first; returns the sheet and every box."""
    order = sorted(items, key=lambda k: -items[k].height)
    x = y = row = 0
    at = {}
    for k in order:
        w, h = items[k].size
        if x + w > width:
            x, y, row = 0, y + row + pad, 0
        at[k] = (x, y, w, h)
        x += w + pad
        row = max(row, h)
    im = Image.new("RGBA", (width, y + row), (0, 0, 0, 0))
    for k, (x, y, w, h) in at.items():
        im.paste(items[k], (x, y))
    return im, at


def store(im, path):
    """WebP keeps the crayon's colour with its see-through edge (iOS 14 on)."""
    a = np.asarray(im).copy()
    a[a[..., 3] < 6] = 0
    Image.fromarray(a, "RGBA").save(path, quality=76, alpha_quality=84, method=6)
    return os.path.getsize(path)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("photos")
    ap.add_argument("--out", default="assets/poopa")
    ap.add_argument("--js", default="scripts/poopa-art.js")
    A = ap.parse_args()
    pg = Pages(A.photos)
    os.makedirs(A.out, exist_ok=True)
    S = drawings(pg)
    W = words(pg)
    G = letters(pg, S)
    T = things()
    U, e1, e2 = mouth(pg)
    small = {}
    H = dict(poopa=400, f1=330, f2=330, f3=400, kid=200, hach1=190, hach2=110, pyramid=230, burst=90, b1=120, b2=330, b3=360, n1=150, n2=150, n3=150, n4=150, n5=150, n6=150, n7=150, n8=150,
             crust=130, peel=160, sock=180, wrapper=120, can=170, donut=150, chips=180, core=170, bones=110, cookie=110, bin=250, lid=100, toothbrush=170, tooth=260, gunk1=220, gunk2=220, gunk3=220, spark=110, bubble=80, glob=120, splat=130)
    for k, h in H.items():
        small[k] = scaled((S | T)[k], h=h)
    big = dict(grow=scaled(S["grow"], h=760), huge=scaled(S["huge"], h=1320), super=scaled(S["super"], h=1320), boom=scaled(S["boom"], h=1320), mouth=scaled(U, w=880), eye1=scaled(e1, h=420), eye2=scaled(e2, h=470))
    text = {k: scaled(v, h=max(24, round(v.height * (.62 if k[0] == "t" and k != "title" else .5 if k[0] == "c" else .62)))) for k, v in W.items()}
    CAP = 120
    glyph = {}
    for k, v in G.items():
        h = dict(A=150, P=150, Y=140, V=125, U=112, T=125, M=92, C=96, G=125, E=116, I=150).get(k, CAP)
        if k == ".":
            h = 20
        glyph["L" + k] = scaled(v, h=h)
    boxes, sizes = {}, {}
    for name, items, width in (("small", small, 1200), ("big", big, 1900), ("text", text | glyph, 1100)):
        im, at = pack(items, width)
        sizes[name] = (im.size, store(im, os.path.join(A.out, name + ".webp")))
        for k, b in at.items():
            boxes[k] = [name, *b]
    with open(A.js, "w") as f:
        f.write("// GENERATED by tools/poopa-art.py — where each of Josh's drawings (and the few\n// things drawn to go with them) sits in assets/poopa/*.webp: [sheet, x, y, w, h].\n// Never hand-edit; re-run the tool.\n")
        f.write('(function (global) {\n  "use strict";\n  const PoopaArt = {\n')
        for k in sorted(boxes):
            f.write("    %s: %s,\n" % (json.dumps(k), json.dumps(boxes[k])))
        f.write('  };\n  if (typeof module !== "undefined" && module.exports) module.exports = PoopaArt;\n  if (global) global.PoopaArt = PoopaArt;\n})(typeof window !== "undefined" ? window : null);\n')
    for k, v in sizes.items():
        print(k, v)
