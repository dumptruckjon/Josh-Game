#!/usr/bin/env python3
"""The five moons of 月亮圆缺, from new to full: one moon, and the light going across it.

  python3 tools/moon-art.py --out assets/toys     (then: node tools/pic-stamp.js)

thing-art.py models the same moon twice, dark (🌑) and lit (🌕). Each phase here is those two
pictures with the edge of the light between them, so every crater stays where it is while the
moon fills up, from the right, as it does in China and at Josh's. The game used to show three
of them as models and two as flat emojis, and which was which said something about the answer.
"""
import argparse, math, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
COLS, CELL, SIZE = 8, 280, 280          # th-sky's own squares (scripts/toys.js, SHEETS)
SKY = "⭐🌟🌙☀☁🌈❄💧🔥🌊🌳🌲🌴🌵🌻🌷🌸🌼🌹🍃🍂🍁🌿🌱🪨🌋🏔⛄⚡🌍🌧💨🌰🪵🐚🕸🏖🏜🏝🐣🗻🏙🌅🪐🏠🌑🌕🌞"
EDGE = [None, 0.52, 0.0, -0.5, -1.2]    # where the light begins, across the middle: 1 is the right side, -1 the left

def square(sheet, e):
    k = list(SKY).index(e)
    return sheet.crop((k % COLS * CELL, k // COLS * CELL, (k % COLS + 1) * CELL, (k // COLS + 1) * CELL))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", default="assets/toys"); a = ap.parse_args()
    sky = Image.open(os.path.join(HERE, "..", "assets", "toys", "th-sky.webp")).convert("RGBA")
    dark, lit = square(sky, "🌑"), square(sky, "🌕")
    x0, y0, x1, y1 = lit.getchannel("A").point(lambda v: 255 if v > 200 else 0).getbbox()
    cx, cy, r = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0) / 2
    out = Image.new("RGBA", (SIZE * 5, SIZE))
    for n, t in enumerate(EDGE):
        if t is None: out.paste(dark, (n * SIZE, 0)); continue
        mask = Image.new("L", (CELL, CELL))
        for y in range(CELL):
            v = (y - cy) / r; edge = t * math.sqrt(max(0, 1 - v * v))
            for x in range(CELL):
                u = ((x - cx) / r - edge) / 0.07     # a soft edge: the light comes in at a slant there
                mask.putpixel((x, y), int(255 * min(1, max(0, 0.5 + u / 2))))
        out.paste(Image.composite(lit, dark, mask), (n * SIZE, 0))
    out.save(os.path.join(a.out, "moons.webp"), quality=90, method=6)
    print("moons.webp", os.path.getsize(os.path.join(a.out, "moons.webp")), "bytes")

if __name__ == "__main__":
    main()
