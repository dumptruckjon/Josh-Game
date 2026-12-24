#!/usr/bin/env python3
"""⭐ The app's own icon and its opening picture: the smiling star it has always had,
now a toy like everything inside (tools/buddy-art.py's star, in tools/toy-art.py's
glade). Blender, as the others.

    python3 tools/icon-art.py icon launch --out assets      # icon-*.png, apple-touch-icon.png, launch.jpg
    python3 tools/icon-art.py icon --draft --out /tmp/x
    python3 tools/icon-art.py icons /tmp/icon-art.png --out assets   # the sizes again, from the render

The launch picture is his phone's own size (402 x 874 points, three pixels each): what
iOS shows from the tap on the icon until the front door is there.
"""
import importlib.util, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location("buddy_art", os.path.join(HERE, "buddy-art.py"))
B = importlib.util.module_from_spec(_s)
_s.loader.exec_module(B)
A = B.A
W, H = 1206, 2622


def icon():
    A.sky("#4db8ff", "#d8f3ff", mid="#8fd6ff")
    A.sun((46, 0, -36), 3.5)
    A.cam((0, -15, .3), (0, 0, .02), 92)
    A.hill((-13, 44, -22.1), (17, 8, 17), "#3fae55")     # far off, so his shadow is not on them
    A.hill((15, 52, -24), (20, 8, 18.5), "#5cc466")
    A.cloud((-6.6, 40, 7.0), 1.9)
    A.cloud((8.2, 42, 5.6), 1.5)
    c = "#ffc928"
    R1, R2 = 2.15, 1.32                    # a fat star: it must read at the size of a thumb
    with A.at(0, 0, 0, ry=-5):
        A.poly((0, 0, 0), [((R1 if i % 2 == 0 else R2) * math.sin(math.pi * i / 5), (R1 if i % 2 == 0 else R2) * math.cos(math.pi * i / 5)) for i in range(10)], .85, c, (90, 0, 0), .34)
        for s in (-1, 1):
            B.eye((s * .46, -.52, .24), .27, white=False)
        B.grin((0, -.48, -.42), .4)
        B.cheeks(.92, -.44, -.2, .2, "#ff9a5c")


def launch():
    A.p_glade()
    with A.at(0, 0, .02, s=1.12):
        B.starry(True)


def cut(im, out):
    from PIL import Image, ImageDraw
    # iOS and a "maskable" icon cut their own corners: those two are whole squares
    im.resize((180, 180), Image.LANCZOS).save(out + "/apple-touch-icon.png", optimize=True)
    # (a mask may take the outer tenth on every side: the star is well inside that)
    im.resize((512, 512), Image.LANCZOS).save(out + "/icon-maskable-512.png", optimize=True)
    for n in (192, 512):
        k = im.resize((n, n), Image.LANCZOS).convert("RGBA")
        m = Image.new("L", (n * 4, n * 4), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), n * 4 * .22, fill=255)
        k.putalpha(m.resize((n, n), Image.LANCZOS))
        k.save(out + "/icon-%d.png" % n, optimize=True)


def main():
    from PIL import Image
    a = sys.argv[1:]
    draft = "--draft" in a
    out = a[a.index("--out") + 1] if "--out" in a else "."
    os.makedirs(out, exist_ok=True)
    if "icons" in a:                       # cut the sizes again from the big one
        return cut(Image.open(a[a.index("icons") + 1]).convert("RGB"), out)
    tmp = os.path.join(os.environ.get("TOY_TMP", out if draft else "/tmp"), "icon-art.png")
    if "icon" in a:
        A.shoot(tmp, 1024, 1024, draft, False, icon)
        im = Image.open(tmp).convert("RGB")
        if draft:
            im.save(out + "/icon.png")
        else:
            cut(im, out)
    if "launch" in a:
        tmp = tmp.replace("icon-art", "launch-art")
        A.shoot(tmp, W, H, draft, False, launch)
        im = Image.open(tmp).convert("RGB")
        im.save(out + ("/launch.png" if draft else "/launch.jpg"), **({} if draft else dict(quality=78, optimize=True, progressive=True)))


if __name__ == "__main__":
    main()
