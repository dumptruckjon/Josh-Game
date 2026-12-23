# 💩 POOPA — a game by Josh

**Status: BUILT (2026-12).** Author: Josh. Illustrator: Josh. He is four, he drew
the pages, and he told the story. The owner: "a brand new game. Josh designed it."
The front door gives it the widest door, first. Everything here serves one rule:
**it is his game — when a choice is open, his page and his words decide.**

## 1. What he said, and what the game does with it

| Josh | the game |
|---|---|
| Page 1: Poopa is so tiny, he has three friends, and he spits out one more | A tiny Poopa on his oval page, three friends round the rim, and SPIT makes the fourth. The page cannot end without him |
| Page 2: he eats so much he gets a little bigger | He grows with every bite, and only by eating |
| Page 3: he gets HUGE, his eyes get bigger and his smile | His own huge drawing, then one last cookie |
| Page 4: he explodes | BOOM. It is the prize, never a loss |
| Back page: a tiny Poopa, even smaller; he grows again, SUPER… oops! he explodes, and he turns into a pyramid | The back page plays the whole story again, faster and messier, and leaves a pyramid on the shelf |
| "Poopa is a very simple game. As you play it gets harder." | Eight books. Each brings one new thing |
| Only Poopa eats, spits (only poop) and brushes; the friends play and yell HACH! | Rules in `poopa-logic.js`, each with a test |

## 2. How it plays

- **One finger.** Put it down and Poopa waddles to it. He eats what he touches.
- **SPIT and BRUSH** are two big pads under the page. They act as the finger
  LANDS, so a second finger works while the first one steers (an iPhone makes no
  `click` for a second finger).
- **Yucky teeth** are not a loss: junk bounces off his nose until he is brushed.
  BRUSH fills the page with his giant smile; rub or tap each tooth clean.
- **He is never stuck** (`L.advice(st)` always names one thing that can be done,
  and the test plays whatever it names) and **he can never lose**.
- After a quiet while the nearest junk hops; the first time, a ghost finger shows
  him how.

## 3. The eight books

Friends start kicking the junk (2), socks hop off (3), cans need two spits (4),
soda cans roll (5), wrappers fly (6), trash cans run along the rim (7), and book 8
is everything at once. A perfect player needs one to two minutes a book. The table
is `BOOKS` in `scripts/poopa-data.js`.

## 4. His drawings

- `tools/poopa-art.py` lifts the ink off photographs of his pages with a polygon
  typed by hand round each drawing, and writes three sheets (`assets/poopa/*.webp`)
  and the table of boxes (`scripts/poopa-art.js`). The junk, the cans, the
  toothbrush and the teeth, which he did not draw, are drawn in the same pencil
  and crayon.
- **The photographs are not in this repo and never go in it.** A page shows more
  than the drawing, and his credits page has his last name on it. First name only,
  everywhere: the pictures, the words, the tests, the commits. A test holds the
  credits' cut to the width of four letters.
- Each drawing is shown as three versions bent a little differently, seven a
  second, the way a flipbook wiggles. Still under reduced motion.
- Words on the page (CHOMP!, BOOM!) are built from his own letters.

## 5. The parts

`poopa-data.js` what he said · `poopa-logic.js` the pure 60 Hz engine (seeded, no
DOM; node plays whole books) · `poopa-render.js` the drawing · `poopa-main.js` the
screens, the finger, the sounds (JoshAudio only), the save `josh-poopa-v1` and the
grown-ups reset. A page parked half way is kept; a bang counts the moment it
happens, even if he walks away during it. Two tabs fold, a reset stamps a `gen`.
`#poopa-home` is the shelf, `#poopa-play` the page. Test hooks: `window.__POOPA`.

## 6. If Josh wants more

Ask him first. A new book is a row in `BOOKS` with one new idea and its picture; a
new page of his is a new polygon in `tools/poopa-art.py`. Look at every cut at full
size before it ships, and look for a name on it.
