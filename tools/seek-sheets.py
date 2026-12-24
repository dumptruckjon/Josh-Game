#!/usr/bin/env python3
"""Seek & Find's pictures, one sheet a place: every kind of thing that place can show, cut
out of the sheets the games already use and tools/seek-people.py's own, so opening a
picture asks for three files and not twenty. Also `sk-folk` (the people, as they were
rendered), `sk-set` (the furniture of the ground, tools/seek-set.py) and `sk-album` (every
sticker, small). Writes scripts/seek-pics.js, which says where each thing is on each sheet.

    python3 tools/seek-people.py sk-folk sk-new sk-whole sk-big --out /tmp/seek   # the models (slow)
    python3 tools/seek-set.py ss-small ss-tall ss-wide --out /tmp/seek
    python3 tools/seek-sheets.py /tmp/seek                               # this (a minute)
    node tools/pic-stamp.js

A big thing (drawn bigger than a small cell has dots for) takes a square of four cells.
"""
import json, os, re, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CELL, COLS, BIG_FROM = 192, 8, 138       # a cell; how many to a row; the size that takes four
ALBUM, ALBUM_COLS = 144, 15
FOLK_COLS = 12
DOTS, SET_W = 2.3, 1600                  # his phone's dots to a unit of the picture; the furniture's sheet
SETS = {"ss-small": (256, 6), "ss-tall": (640, 5), "ss-wide": (640, 3)}


def ask(js):
    return json.loads(subprocess.run(["node", "-e", js], cwd=ROOT, check=True, capture_output=True, text=True).stdout)


def order(name):
    """NEW, WHOLE, BIG and the people as tools/seek-people.py writes them, without starting its workshop."""
    s = open(os.path.join(ROOT, "tools/seek-people.py"), encoding="utf8").read()
    if name == "BIG":
        return re.search(r'^BIG = "(.+)"$', s, re.M).group(1)
    return re.findall(r'\("(\w+)", ', re.search(r"^%s = \[(.*?)\]$" % name, s, re.M | re.S).group(1))


def main():
    made = sys.argv[1]
    data = ask("""const D=require('./scripts/seek-data.js'),L=require('./scripts/seek-logic.js'),T=require('./scripts/toys.js');
      const each=(s)=>s.match(/[0-9]\\u20E3|.(?:\\u200D.)*/gu)||[], where={};
      for(const id in T.THINGS) each(T.THINGS[id]).forEach((e,k)=>{where[e]=[id,k]});
      process.stdout.write(JSON.stringify({kinds:D.KINDS,places:D.PLACES.map((p)=>[p.id,L.kindsIn(p.id)]),album:L.albumKinds(),where,big:each(%s)}))"""
               % json.dumps(order("BIG"), ensure_ascii=False))
    kinds, sheets = data["kinds"], {}
    new, whole, big = order("NEW"), order("WHOLE"), data["big"]
    bare = lambda e: e.replace("\ufe0f", "")

    def frame(name, k, w, cols):
        if name not in sheets:
            p = os.path.join(made, name + ".webp")
            sheets[name] = Image.open(p if os.path.exists(p) else os.path.join(ROOT, "assets/toys", name + ".webp")).convert("RGBA")
        x, y = k % cols * w, k // cols * w
        return sheets[name].crop((x, y, x + w, y + w))

    folk = order("CROWD"), order("SELF") + order("HATS")
    first, n = {}, 0
    for group, many in zip(folk, (8, 3)):
        for k in group:
            first[k] = n
            n += many

    cut = {}

    def ink(kind):
        """The thing by itself, at the size it was made, with nothing round it."""
        if kind not in cut:
            e = bare(kinds[kind]["art"])
            if kind in first:
                im = frame("sk-folk", first[kind] + (0 if kind in folk[0] else 1), CELL, FOLK_COLS)
            elif kind in new:
                im = frame("sk-new", new.index(kind), 384, 4)
            elif kind in whole:
                im = frame("sk-whole", whole.index(kind), 384, 4)
            elif kinds[kind]["size"] >= BIG_FROM and e in big:
                im = frame("sk-big", big.index(e), 384, 8)
            else:
                assert kinds[kind]["size"] < BIG_FROM, kind + " is drawn big and has no big picture"
                im = frame(data["where"][e][0], data["where"][e][1], 280, 8)
            box = im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
            cut[kind] = im.crop(box)
        return cut[kind]

    @lru_cache(None)
    def fit(kind, w):
        """In a square of its own: as big as it goes, standing on the bottom (or, in the sky, in the middle)."""
        im, room = ink(kind), round(w * .97)
        s = room / max(im.size)
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
        out = Image.new("RGBA", (w, w))
        sky = kinds[kind].get("sky")
        out.paste(im, ((w - im.width) // 2, (w - im.height) // 2 if sky else w - im.height - round(w * .015)), im)
        return out

    out = os.path.join(ROOT, "assets/toys")
    at, shape, pool, saves = {}, {}, ThreadPoolExecutor(4), []

    def save(name, sheet):
        p = os.path.join(out, "sk-%s.webp" % name)
        sheet.save(p + ".part", format="WEBP", quality=82, method=6)
        os.replace(p + ".part", p)
        return "sk-%s %s %sKB" % (name, sheet.size, os.path.getsize(p) // 1000)

    def write(name, sheet, cols, rows, w):
        saves.append(pool.submit(save, name, sheet))
        shape[name] = [w, cols, rows]

    for place, names in data["places"]:
        mine = [k for k in names if k not in first]
        full, spots = set(), {}
        for k in sorted(mine, key=lambda k: (kinds[k]["size"] < BIG_FROM, k)):
            m, c = 2 if kinds[k]["size"] >= BIG_FROM else 1, 0
            while True:
                x, y = c % COLS, c // COLS
                need = {(x + i, y + j) for i in range(m) for j in range(m)}
                if x + m <= COLS and not need & full:
                    break
                c += 1
            full |= need
            spots[k] = [x, y, m]
        rows = 1 + max(y for _, y in full)
        sheet = Image.new("RGBA", (COLS * CELL, rows * CELL))
        for k, (x, y, m) in spots.items():
            sheet.paste(fit(k, m * CELL), (x * CELL, y * CELL))
        at[place] = dict(sorted(spots.items()))
        write(place, sheet, COLS, rows, CELL)
    rows = -(-len(data["album"]) // ALBUM_COLS)
    sheet = Image.new("RGBA", (ALBUM_COLS * ALBUM, rows * ALBUM))
    for i, k in enumerate(data["album"]):
        sheet.paste(fit(k, ALBUM), (i % ALBUM_COLS * ALBUM, i // ALBUM_COLS * ALBUM))
    write("album", sheet, ALBUM_COLS, rows, ALBUM)
    # the furniture: each piece at the size it is drawn, packed in rows
    need = ask("""const D=require('./scripts/seek-data.js'),L=require('./scripts/seek-logic.js'),n={};
      for(const p of D.PLACES) for(let s=1;s<40;s++) for(const m of L.groundSvg(p.id,s).matchAll(/data-set="([\\w-]+)" data-at="([^"]+)"/g)){
        const [,,w,h]=m[2].split(' ').map(Number),o=n[m[1]]=n[m[1]]||[0,0]; o[0]=Math.max(o[0],w); o[1]=Math.max(o[1],h);}
      process.stdout.write(JSON.stringify(n))""")
    names = open(os.path.join(ROOT, "tools/seek-set.py"), encoding="utf8").read()
    parts = {}
    for n_, (w, cols) in SETS.items():
        for k, name in enumerate(re.search(r'"%s": "(.+)"' % n_, names).group(1).split()):
            im = frame(n_, k, w, cols)
            im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())
            assert name in need, name + " is drawn nowhere"
            s = min(1, (need[name][0] * DOTS / im.width) if need[name][0] else (min(need[name][1], 420) * DOTS / im.height))
            parts[name] = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    assert not set(need) - set(parts), "no picture for %s" % (set(need) - set(parts))
    x = y = deep = 0
    where_ = {}
    for name, im in sorted(parts.items(), key=lambda p: -p[1].height):
        if x + im.width > SET_W:
            x, y, deep = 0, y + deep + 4, 0
        where_[name] = [x, y, im.width, im.height]
        x, deep = x + im.width + 4, max(deep, im.height)
    sheet = Image.new("RGBA", (SET_W, y + deep))
    for name, (x, y, _, _) in where_.items():
        sheet.paste(parts[name], (x, y))
    saves.append(pool.submit(save, "set", sheet))
    shutil.copyfile(os.path.join(made, "sk-folk.webp"), os.path.join(out, "sk-folk.webp"))
    shape["folk"] = [CELL, FOLK_COLS, -(-n // FOLK_COLS)]

    for s in saves:
        print(s.result())
    js = ["// 🔍 GENERATED by tools/seek-sheets.py: where each thing in Seek & Find is on the sheets",
          "// assets/toys/sk-*.webp. Never hand-edit; run the tool again after changing a place or",
          "// a model. SHAPE: a cell's dots, cells to a row, rows. AT: a place's things, each [x, y,",
          "// how many cells wide]. FOLK: a person's first picture on sk-folk (then one a shirt, or a",
          "// skin tone). SET: the furniture of the ground, [x, y, wide, tall] in dots of a sheet",
          "// SIZE big. ALBUM: the stickers, in order.",
          "(function (global) {", "  const SeekPics = {",
          "    SHAPE: " + json.dumps(shape) + ",", "    AT: {"]
    js += ["      %s: %s," % (p, json.dumps(at[p], separators=(",", ":"))) for p in at]
    js += ["    },", "    SIZE: %s," % json.dumps(sheet.size), "    SET: " + json.dumps(where_, separators=(",", ":")) + ",", "    FOLK: " + json.dumps(first) + ",", "    ALBUM: " + json.dumps(" ".join(data["album"])) + '.split(" "),', "  };",
           '  if (typeof module !== "undefined" && module.exports) { module.exports = SeekPics; return; }',
           "  global.SeekPics = SeekPics;", '})(typeof window !== "undefined" ? window : globalThis);', ""]
    open(os.path.join(ROOT, "scripts/seek-pics.js"), "w", encoding="utf8").write("\n".join(js))


if __name__ == "__main__":
    main()
