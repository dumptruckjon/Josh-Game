# 🧸 Real pictures in Josh's games

**Status: BUILT (2026-12), all four parts.** The owner, after Puzzle World's art: "Now that
we have the new art engine what else can/should we improve?", then "Yes. Do those
and then keep going." Each part shipped on its own.

| part | what | state |
|---|---|---|
| 1 | Dump Truck, Puppy Love, Hatch the Egg (and Silly Face's glasses) | built |
| 2 | nine more: Car Wash, Dino Dig, Birthday Cake, Pump the Balloon, Silly Face, Count & Feed, Grow a Flower, Web Swing, Boing! Boing! | built |
| 3 | New Worlds: Dig Site, Little Kitchen, Delivery Day, Josh's Garden, Train Yard (`tools/town-art.py`) | built |
| 4 | covers: the front door, New Worlds' doors, all 44 Game Night boxes (`tools/cover-art.py`) | built |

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

Three ways part 2 stretched it:

- **Layers.** Silly Face is three see-through sheets of one head (6 faces, 3 pairs
  of glasses, 5 hats) laid exactly on each other: 90 faces from 14 pictures.
- **A sheet that fills its frames to the edges** (Dino Dig's sand, nine tiles that
  meet) is marked `True` in the tool, so nothing is left see-through at a seam. The
  find lies under the tiles, so a tail or a trunk shows first and he can guess.
- **A picture he should get to SEE needs its beat.** The last bite, the sparkling
  car and the find he named used to be rebuilt away in the same tap; each round now
  ends through `api.nextRound(fn, ms)`.

And part 3, New Worlds:

- **`api.pic(id, standIn, frame)`** is a level's way to a toy, and a world names its
  scene in one line (`place: "kitchen"`): the shell puts it up and changes it with
  the world, because New Worlds has ONE play screen.
- **What he DID is in the picture.** The truck fills scoop by scoop and the hole
  with it; what he taps into the bowl lies in the bowl; a flower is dug, planted,
  watered and grown in the same bed.
- **What he must READ stays drawn by the page**: an address on a house, a count on
  a recipe card, the colour a butterfly is looking for. A picture carries no words.

And part 4, the covers:

- **One sheet per screen** (`front` 9, `hub` 8, `games` 44), drawn in the doors' own
  order, which a test holds. `fit()` in the tool measures each model through the
  camera and fills the frame with it, so 61 pictures match in size with no hand tuning.
- **A cover is a string** (`JoshToys.cover(sheet, k, oldMark)`), because most doors
  are built from strings. The old mark sits inside it until the sheet is here; then
  one class on `<html>` swaps every cover on the page at once.
- **White on white is nothing.** Cards, dominoes and dice wear a colour, because a
  Game Night box is white.
- **Only POOPA keeps its own mark**: Josh drew it.
- A New Worlds level's door shows a picture from the level itself (`doorPic: ["crane", 0]`).
