# 🧩 Puzzle World — jigsaws

**Status: BUILT (2026-12).** The owner: "a new puzzle world with jigsaw puzzles
of varying sizes. Up to 50 pieces or so. Some easy and some medium … easily
playable on the iPhone 17 pro where he can either touch and drag pieces in or
touch to select them, select the spot … about 10 levels to start … fantastic art."

## 1. What a jigsaw has to get right on a 402px phone

- **The board is the biggest 3:4 picture the space holds** (about 346x462 on
  the 17 Pro). Every picture is portrait for that reason.
- **The tray never scrolls.** Seven pieces and a pile, two rows of four 80px
  places. A scrolling tray fights the drag, and a four-year-old loses pieces in
  it. The pile (🧩 +41) swaps in the next seven; a placed piece's place is
  taken by the next one, and nothing else moves.
- **Two ways to place, both forgiving.** Drag: the piece rides 46px above the
  finger so he can see it, and a drop counts where the piece is OR where the
  finger is, within 0.62 of a cell. Tap-tap: within 0.72. A piece locks only
  into its own place, so the board is never wrong.
- **No failure.** A wrong drop flies home and stays picked up; after three tries
  its own spot glows. After 25 quiet seconds one spot glows. No timer, no score.
- **The help fades instead of vanishing**: the finished picture shows faintly
  through the empty board, 0.42 on the puppy down to 0.22 on the town, and the
  box lid in the bar shows it full screen.

## 2. The ten

| puzzle | cut | pieces |
|---|---|---|
| puppy | 2x3 | 6 |
| dump truck | 3x3 | 9 |
| rocket | 3x4 | 12 |
| dinosaurs | 4x4 | 16 |
| sea | 4x5 | 20 |
| train | 4x6 | 24 |
| hot air balloons | 5x6 | 30 |
| pandas (New Year) | 5x7 | 35 |
| castle | 6x7 | 42 |
| busy town | 6x8 | 48 |

Corners are always dealt first; on the first six the border comes next.

## 3. How it is made

- **Art** (`tools/jig-art.py`): ten scenes modelled in code (spheres, boxes,
  tubes) and path traced with Blender's Cycles. The site ships only JPEGs
  (`assets/puzzles/<id>.jpg` 1080x1440, `<id>-s.jpg` 360x480). To change one:
  edit its scene, `--draft` it, LOOK at it, then render it for real. A draft at
  a third of the size hides flat pipe ends and gaps; check the full one.
- **The cut** (`scripts/jig-logic.js`): one seam per pair of neighbours, both
  pieces drawing the same curve. A new puzzle needs a seed whose knobs never
  cross; the test says so (seed 110 for the town crossed twice, 111 does not).
- **The screens** (`scripts/jig-main.js`): the board is one canvas; each tray
  piece is its own small canvas cut from the picture. No filters.
- **Offline**: the pictures are stored one by one, apart from `CORE`, because
  `addAll` is all or nothing and a lost picture must never cost the scripts.

## 4. Adding a puzzle

Add a scene to `tools/jig-art.py`, render it, add a row to `scripts/jig-data.js`
and its id to `PICTURES` in `sw.js`. The tests derive the rest, except the
ten-puzzles shelf test, which states today's ten on purpose.

## 5. Ideas, not built

- The same picture with more pieces once he has built it.
- Pieces that need turning (a real step up; not for now).
