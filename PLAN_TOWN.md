# ✨ New Worlds — eight small worlds on trial

**Status: BUILDING** — the shell, 🚧 Dig Site, 🍳 Little Kitchen, 🚂 Train Yard, 📮 Delivery Day, 🌱 Josh's Garden, 🧩 Shape Builder, 🎸 Band Room and ⚙️ Marble Run are built — all eight;
they wait (§3). Each starts SMALL (three or four levels) so the
owner can trial it with Josh; a world he likes grows later.

## 1. Why a hub

The owner's pick (2026-11-26): "all of them … design and build and test and
refine and improve them, one by one … start fairly small so I can trial them
with him". Eight more doors on the front door would not fit above the fold on
a phone (seven already needed a short wide door), so the eighth door is ✨ New
Worlds, a hub with a door per world. Color Book and New Worlds share a short
fourth row in portrait; a phone on its side shows the eight as two rows of
four. A world Josh loves can later graduate to its own front door.

## 2. The shell (scripts/town-main.js)

One owner of everything a world must never re-invent:

- **Routes:** `#town-home` (the hub), `#town-<world>` (its level doors), and
  `#town-play` (a level). main.js delegates every `town-*` hash, isolated in a
  try/catch like every other world.
- **A world** registers `{ id, name, icon, color, say, levels, play(api, level) }`
  and draws its level into `api.stage`.
- **The contract** is the framework's: `api.next(els)` is the ONE writer of
  `data-correct`, and `api.done(cheer)` ends a level (`data-done="1"`). So ONE
  test walk plays every level of every world, derived from the registry.
- **No failure:** `api.bump(el, line)` wiggles and says what to do. A hint ring
  appears on the next tap after 7s with no step.
- **The hammer's echo:** a finger's second tap inside 350ms, on the same control
  or on one that was not on screen when the first tap began, is swallowed. A
  finished board answers nothing.
- **Save:** `josh-town-v1` keeps only ⭐ per level. ⭐ fold across two tabs, and
  a grown-ups reset (through `JoshGate`) stamps a `gen`. A level is a minute or
  two, so a level he left starts over.
- **Timers** die with the screen (`api.later`); motion goes through `api.move`
  on a wrapper (the shared `.bump`/`.pop` own the button's transform).

## 3. The worlds (ranked 2026-11-26; built in this order)

| # | World | First levels |
|---|---|---|
| 1 | 🚧 Dig Site | Fill the Hole · Clear the Road · Crane Tower · Mix the Cement — BUILT |
| 2 | 🍳 Little Kitchen | Fruit Salad · Pancakes · Pizza · Grandma's Dumplings — BUILT |
| 3 | 🚂 Train Yard | eighteen levels: dead ends, 🪵 coal, two trains, 🎫 golden tickets — BUILT, GROWN TWICE 2026-12 |
| 4 | 📮 Delivery Day | Pets · Letters · Words · Numbers — BUILT |
| 5 | 🌱 Josh's Garden | Plant Flowers · Pull Carrots · Pick Apples · Butterflies — BUILT |
| 6 | 🧩 Shape Builder | House · Car · Rocket · Robot — BUILT |
| 7 | 🎸 Band Room | Drum Beat · Two Friends · Copy Me · Your Song — BUILT |
| 8 | ⚙️ Marble Run | First Drop · Slide Over · Zig Zag · Long Drop — BUILT |

### 🚧 Dig Site (scripts/town-dig.js)

Each job ends with the thing he built being USED:

- **Fill the Hole:** three scoops fill the truck (counted aloud), and the truck
  tips into the hole. Three loads fill it, and it becomes a garden.
- **Clear the Road:** the bulldozer pushes four rocks off, then the roller
  smooths the road 1-2-3-4 in order. Cars drive it.
- **Crane Tower:** stack blocks bottom to top as the plan shows. Every colour
  also wears its own shape, so it reads in any colour vision. A flag goes on top.
- **Mix the Cement:** add the sand and water the card shows (2-4 sand and 1-2
  water, seeded), mix, and pour a path. Footprints walk it.

### 🍳 Little Kitchen (scripts/town-kitchen.js)

He cooks from a PICTURE recipe card: each step is a picture and a count
(🍓 ×3), the step he is on has a ring, and a finished step is ticked. He taps
the right thing on the counter that many times, counted aloud, and the bowl
changes with every tap (fruit in the bowl, the batter turns yellow, the pan
fills with pancakes, the pizza gets its toppings). The dish goes to a friend
(River, Raegar, Viraj, drawn as the rest of the app draws them), who says yum.

- **Fruit Salad** for River: strawberries, bananas, grapes, a stir.
- **Pancakes** for Raegar: eggs, milk, flour, a stir, cook in the pan.
- **Pizza** for Viraj: sauce, cheese, mushrooms, olives, the oven.
- **Ice Cream Sundae** for Asher (added 2026-12, when Asher joined the friends): scoops of ice cream (🍦, never the finished 🍨: the card showed the dish as its first step), chocolate, cherries on top — and no stir (nobody stirs a sundae).
- **Grandma's Dumplings:** skins, then each dumpling filled is counted in
  CHINESE (一 二 三 …), into the pot, and Grandma says 好吃 (and what it means).

The counts are seeded per play (strawberries 2-4, dumplings 3-5), so a level
replays differently. A wrong thing on the counter wiggles and says what the card
asks for next. Counting, following a sequence, and the practical-life feel of
cooking, which is his Montessori school's.

### 🚂 Train Yard (scripts/town-train.js)

**Grown (the owner, 2026-12: "Josh likes train yard … it must be significantly
harder. It's way too easy … he finds that pattern too quickly and just looks for
the colored box vs thinking or strategizing").** The first version lit each
tile as it joined, so the puzzle was "turn whatever isn't lit yet", and every
square that wasn't on the route was scenery, so the route was given away too.
Both are gone:

- **Every square is track.** Decoy tracks fill the yard, so finding the ROUTE
  is the puzzle, and any route that joins counts.
- **Nothing lights up.** He lays a route and presses ▶; the train drives as far
  as the track joins and STOPS where it breaks (or bumps a rock, or runs off
  the edge), says why, and goes back to the station. Testing an idea is the
  feedback, not a colour.
- **No automatic hint ring** (`noAutoHint`, a shell switch this world sets):
  the ring after a pause would be the answer. After THREE runs that don't get
  there, the next broken track on a real route shines — help, never a start.

Twelve levels, each adding one thing: First Track, Round the Bend, Zig Zag, The
Long Way (longer routes up a 3x4 yard); Rocky Road (🪨 to go round); Big Yard
(3x5); Bolted Down (🔩 tracks that can't turn, bolted the right way, so they are
clues to build to); Pick Up the Cows (a stop the train must pass — arriving
without it is not done); Rocks and Bolts; Farm Run; Two Stops (cows AND sheep);
The Grand Line (everything, the longest route). Three columns is the widest
yard that keeps a track at the 75px tap floor on a 320px phone, so it grows
DOWN (up to five rows) and in what is on it.

A puzzle is GENERATED from the level and the shell's seeded rng: a random
route, its tiles derived from their neighbours, rocks off it, bolts and stops
on its middle, every other square a random track, everything turned wrong.
`TrainLogic.follow` is the ONE rule of where the train goes, used by the game
and by the test, which proves over 120 seeds a level that every level is made
as asked, never solved at the start and solved once its route is laid. Eight
mutations, each red (a track that changes look when it joins among them).

**Grown again (the owner, 2026-12: "Train game is still too easy for him. How
to make it more challenging and exciting?").** Measured first, and the answer
was not more levels or a bigger yard:

- **Why it was easy.** On a typical board every wrong turn died within a
  square or two (the edge of a three-wide yard, a rock), so he could press ▶,
  fix the tile the train stopped on, and press again, never thinking more than
  one square ahead. The board's route was nearly always the only one (no
  ambiguity to resolve); what was missing was a wrong turn that LOOKS right.
  Rocks and bolts made it EASIER: both cut wrong turns off. The Grand Line had
  no long dead end on 151 of 200 boards.
- **A bigger yard is not available.** The five-row yard already fills Josh's
  phone exactly (402x874), and a fourth column cannot keep 75px tracks at 320.
  The challenge has to come from what a board asks.

What changed:

- **Dead ends (traps).** A solver (`TrainLogic.solutions`) finds every way the
  tiles can be laid, and a board is CHOSEN (best of up to 400 candidates) so
  its route is the only one and its wrong turns run on for three squares or
  more before they fail (`trapsOf`, `TRAP_RUN`). He has to notice that the
  mistake was back where he turned. Each level asks for a number of traps; the
  test holds every level to it on at least 70% of boards and never more than
  one short.
- **🎫 Golden ticket.** Arriving on the FIRST ▶ wins a ticket, kept on the
  level's door, with a count on the Train Yard's home. It is the direct answer
  to "press ▶ and fix": the hard way is working the route out in his head. No
  failure: a level won after a miss still wins its ⭐. The shell grew `gold`
  for it (`api.done(cheer, { gold })`, a world's `goldIcon`), saved, folded
  across tabs and cleared by the grown-ups reset like ⭐.
- **🪵 Coal.** A coal level lays a SECOND, longer way between the same station
  and end; the strip of logs is exactly as long as the short way, and the
  train burns a log a track. Both routes work, only one fits: he counts.
- **🚅 Two trains.** Each has its own station and end (the end wears its
  train), their routes share the yard and never a square, and ▶ sends one then
  the other. A train that reaches the other's end says so.
- A puff of steam as it drives and a toot as it arrives.

Six new levels after The Grand Line: Dead Ends (three traps), Coal Run, Two
Trains, Coal and Cows, Two Trains Rocky, and The Big Puzzle (two stops, three
traps, the longest route). Every board is still proven solvable, never solved
at the start, and now proven to have exactly one way to lay it.

### 📮 Delivery Day (scripts/town-mail.js)

A mail truck, a street of six houses and four parcels. The parcel shows who it
is for and each house wears its address; the street climbs the reading ladder:

- **Pets:** the same animal on the parcel and on the house (match).
- **Letters:** a letter on each (no I/L, O/Q or U/V, which look alike on iOS).
- **Words:** a PICTURE on the parcel, WORDS on the houses — he reads them
  (cat / bat / hat share a rime, so the word must be read, not guessed).
- **Numbers:** dots on the parcel, set as a DICE face so he can see how many
  as well as count them; numerals on the houses.

A wrong house wiggles and says what it is ("That house says dog"), which
teaches; the right one takes its parcel and someone waves thank you, and the
pile in the truck empties to 📭. `MailLogic.street` deals six different
addresses and four parcels among them, proven in node over 1,200 streets to
give every parcel exactly one house.

Found on the way: the parcel count in the truck was one short after the first
delivery (it updated before the count moved on), and the first test of "a
word's parcel shows its own picture" played two seeds, which never dealt "cat"
— a cat parcel drawn as a dog passed. It now deals until every word has been on
a parcel.

### 🌱 Josh's Garden (scripts/town-garden.js)

A garden that GROWS with everything he does: its home shows one flower for
every game of his he has beaten and every New Worlds level he has finished,
read through their owners (`JoshProgress`, filtered to his registered games —
never 华丽's and never a stale id — and the shell's new `Town.starCount()`).
The shell gained `banner` for this: a world may show something above its level
doors, rebuilt on every visit.

- **Plant Flowers:** dig, drop a seed, two splashes of water (counted), the
  sun — in that order (a tool out of turn wiggles and says what comes first);
  three beds bloom.
- **Pull Carrots:** pull exactly as many as the sign says (three to five).
- **Pick Apples:** only the red ones. A green apple wears a leaf a red one
  does not, so the two differ by more than colour.
- **Butterflies:** each butterfly lands on the flower of its own colour; the
  colours are also different flowers, and the butterfly carries its flower.

Nine mutations, each red. On the way the empty and dug beds changed from 🟩/🟫
boxes (a brown box on brown soil drew nothing) to plain soil and a 🕳️.

### 🧩 Shape Builder (scripts/town-shapes.js)

A picture's outline waits in dashed lines; one part glows, and he picks the
shape that fits it from three in the tray (circle, square, triangle,
rectangle). The piece places itself — no dragging, no turning — and when the
picture is whole it comes alive: the house lights up, the car drives, the
rocket blasts off, the robot waves. Every tray piece wears the part's own
colour, so only the SHAPE tells them apart, and a rectangle piece stands the
way its slot does (a door is tall, a car body is wide), so "which fits" never
needs a turn in his head.

A picture is DATA (its parts, each a kind of shape in a box on a 200-unit
page). `ShapeLogic.tray` always holds the right kind once and two OTHER kinds.
A law holds every part to LOOK like what it is called — a square or circle
even, a rectangle at least 1.4 times longer one way — because the first robot
body was a "rectangle" 80 by 76, which reads as a square, and the square in the
tray would then have been a right answer marked wrong. Seven mutations, each
red.

### 🎸 Band Room (scripts/town-band.js)

A frog (drum), a cat (bell) and a bird (whistle) play the song he lays out. A
song is a little grid, a row per animal and a column per beat; a lit square
means that animal plays on that beat, and ▶ plays it column by column, each lit
square popping as it sounds, so the song can be SEEN with the sound off.
Drum Beat and Two Friends copy a card (one row, then two); Copy Me plays three
notes and he taps the animals in the same ORDER (never the timing); Your Song
is free — any square on or off, four at least, then ▶.

THREE beats, not four, and that is arithmetic: four squares and their gaps
need 348px on a 320px phone that has 288, so they would drop under the 75px tap
floor. With three, `BandLogic.pattern` gives every row exactly one QUIET beat
(at least two on, never all), so a card is always a real ask. The animal sits
INSIDE each of its squares (faint while quiet), so a row needs no label column
and the squares get the whole width. A quiet beat tapped on a copy card wiggles
and says so; ▶ before the song is lit says what to do.

Five mutations, each red.

### ⚙️ Marble Run (scripts/town-marble.js)

A marble waits at the top, a bucket at the bottom, and between them are gaps.
The gap under the marble glows, and he picks a piece for it — a ramp left, a
chute straight down, or a ramp right. The piece places itself and the marble
rolls on to the next gap; after the last one it drops into the bucket. It is
PLANNING — where is the bucket, which way must it go — with no physics and no
precision.

No failure: a piece that would make the marble miss the bucket is never
placed — the marble wobbles and he hears that it would miss — and a ramp that
would roll it off the board is greyed and says so if tapped. A level is DATA
(columns, gaps, where the marble starts, where the bucket is);
`MarbleLogic.ok` is the ONE rule of which pieces are right, and the test
proves it equals "a path to the bucket still exists" by brute force over every
gap, column and piece, and that every level is solvable. Every level is at
least three gaps (the shared law: a level is more than a tap or two). Five
mutations, each red.

## The audit of 2026-12 (all eight worlds, played and screenshotted on the iPhone 17 Pro)

Every level of every world was played start to party on the real phone geometry
and looked at. Six defects, none of which a green suite had seen:

- **The party scrolled the page, and 🔇 stayed behind.** A taller level (a
  five-row train yard, the crane tower) grows past the screen when the party
  appears; the in-game mute was `position: fixed`, so the bar scrolled away and
  the mute sat on the prompt strip. It is absolute now and rides with its bar
  (main.css; a mobile test checks 🔇 and 👂 share a row at every party).
- **A finished board kept its own ▶** (Train Yard, Band Room) beside the
  party's ▶, the same red pill: one answered nothing. A closed board hides its
  stage's big buttons (`.town-play--closed`), checked for every level.
- **The marble came to rest UNDER the bucket.** The bottom cell is a grid and the
  marble landed in a second row; the test asked which element held the marble,
  not where it was drawn. Both share one cell now, the marble in the bucket's
  mouth, and the test measures the picture.
- **The sheep at a train stop were invisible**: white sheep on a white badge.
  The badge is hay now, and a test holds it off white.
- **"First Track" went to 🏡 "house" and the farm levels to the same 🏡 "farm".**
  First Track goes to the 🏞️ park; one picture, one place, tested.
- **The sundae's first step was the 🍨 it makes**, and its last step stirred it.
  Scoops are 🍦 and there is no stir; no recipe's card may show its own dish.

## Real pictures (2026-12, PLAN_TOYS.md part 3)

Five worlds wear rendered pictures now: the Dig Site's machines, the Little
Kitchen's foods and bowls, Delivery Day's street, the Garden's bed and tree, and
the Train Yard's track and trains. Each has its own scene behind it. The rules of
every level are untouched, and the flat drawings stay as stand-ins for the day a
picture does not arrive. Shape Builder, Band Room and Marble Run keep their own
look: there the shapes, the notes and the ramps ARE the puzzle.
