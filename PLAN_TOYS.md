# 🧸 Real pictures in Josh's games

**Status: IN PROGRESS (2026-12).** The owner, after Puzzle World's art: "Now that
we have the new art engine what else can/should we improve?", then "Yes. Do those
and then keep going." Part 1 is the first three toy games; parts 2 to 4 follow.

| part | what | state |
|---|---|---|
| 1 | Dump Truck, Puppy Love, Hatch the Egg (and Silly Face's glasses) | built |
| 2 | more toy games | next |
| 3 | New Worlds: Dig Site, Little Kitchen, Delivery Day, Josh's Garden, Train Yard | planned |
| 4 | covers: the front door, New Worlds, Game Night | planned |

**Left alone on purpose:** the letter, counting and sorting games (a plain picture
is clearer when the picture IS the question), Seek & Find, Gobble Hole and the
Color Book (each has a style that works), and POOPA (Josh's own art).

## 1. What a picture has to do

- **It does what he does.** Not a prettier still: a frame for every tap. The bed
  fills rock by rock and tips exactly those rocks out; the egg cracks three times;
  the puppy wags, takes a bath, holds its bone and waves.
- **What he sees is what he hears.** The baby named is the baby in the shell; every
  rock can be counted in every frame. Tests hold both.
- **Same light everywhere**: from the upper left, a soft shadow to the lower right,
  so a toy and its scene belong together.
- **One scene per game, quiet at the top.** Sky behind the words, the busy things
  low down and at the sides, nothing where the toy stands. The words over it are
  measured as painted (4.5:1 at the worst pixel).
- **A game never waits for its art.** No picture after 700ms, or a lost one, and
  the old drawing plays the whole game; the picture takes over when it arrives.

## 2. How it is made

- **`tools/toy-art.py`** models each toy in code with Puzzle World's building
  blocks and renders it with Blender. A toy is a function of its frame number;
  its frames ship as one see-through sheet, `assets/toys/<id>.webp`. A place is
  one 900x1950 JPEG, his phone's shape. `--draft` first, and LOOK at it;
  `--redo 6` makes one frame again.
- **`scripts/toys.js`** is the one owner in the page: `toy(id, standIn)` gives an
  element with `show(frame)` and `play(frames, ms)`; `place(id, stage)` puts the
  scene behind the screen (portrait only). Its `SHEETS` table must match the tool
  and the files, frame for frame (toys-logic.test.js).
- **`sw.js`** stores every sheet for the car, one by one, never in `CORE`.

## 3. Adding one

A function in the tool, its line in `SHEETS`, its id in `sw.js`, then
`JoshToys.toy("<id>", (frame) => <the old drawing>)` in the game. The tests derive
the rest. Give every state he can cause its own frame, and check the draft for
anything hidden: the first truck's side wall hid all three rocks he had to count.
