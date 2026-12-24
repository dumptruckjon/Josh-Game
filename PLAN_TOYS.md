# 🧸 Real pictures in Josh's games

**Status: BUILT (2026-12), all six parts.** The owner, after Puzzle World's art: "Now that
we have the new art engine what else can/should we improve?", then "Yes. Do those
and then keep going." Each part shipped on its own.

| part | what | state |
|---|---|---|
| 1 | Dump Truck, Puppy Love, Hatch the Egg (and Silly Face's glasses) | built |
| 2 | nine more: Car Wash, Dino Dig, Birthday Cake, Pump the Balloon, Silly Face, Count & Feed, Grow a Flower, Web Swing, Boing! Boing! | built |
| 3 | New Worlds: Dig Site, Little Kitchen, Delivery Day, Josh's Garden, Train Yard (`tools/town-art.py`) | built |
| 4 | covers: the front door, New Worlds' doors, all 44 Game Night boxes (`tools/cover-art.py`) | built |
| 5 | his fifteen buddies (`tools/buddy-art.py`) and the tiles on his home (`home` in `tools/cover-art.py`) | built |
| 6 | Band Room, Shape Builder and Marble Run; the heroes, pups and number friends that come in crowds; the countdown rockets; What's Missing? | built |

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

And part 5, his buddies and his home:

- **A buddy is a sheet of his own**, so only the one he picked is fetched; the
  chooser loads the rest when it is opened. Picture 0 says hello, 1 has his arms up
  (CSS shows it while he cheers), and a friend's 2 is a portrait.
- **A friend is drawn in one place**: `pic` on the friend in `content.js`, and
  `JoshArt.friend` hands back the portrait, so co-op banners, races, name spelling
  and Game Night all changed at once.
- **The heroes are our own**: one plain color, big white eyes, a gold star.
- **A tile keeps its object.** He finds Numbers by its picture, so each new picture
  is the thing its emoji was: blocks with 1 2 3, blocks with A B C, a brain, a glass.

And part 6, the rest of New Worlds and the crowds:

- **The band** (`band`, two pictures an animal, waiting and playing, and one of all
  three): the animals stand on the stage of a little theatre (`show`), play when
  their beat comes, and a square he lights shows its animal playing.
- **Shape Builder** (`shp-house` and the other three): one picture per block, every
  one a full page under one camera, then the thing finished with its lights on. The
  tray's pieces (`shp-tray`) are every kind in every color a part can be.
- **Marble Run** (`run`): the ramps he picks, a glass marble that rolls down them and
  spins the way it goes, and a bucket that is delighted when it lands. Both stand in
  the `playroom`.
- **The crowds** (`heroes`, `pack`, `numpals`), `liftoff` for the two countdowns, and
  `fixit`: four things, whole and with each of their three parts gone.
- **A world with few levels gives each a bigger door**, because his phone is tall.

And part 7, the games that still had emoji where the thing itself should be:

- **Built or shared, a step at a time**: the house (`cottage`), the river (`bridge`),
  the scale (`scale`: post, beam, pan, block), the Worry Box and its clouds, Team
  Pizza (`pizza`: a board and six slices of one camera, so any slice can go first),
  the treasure chest, the pots in Quiet Garden.
- **Simon Says is Josh himself** (`simon`, head to foot, doing something for each
  part), and the rings sit on that part of the PICTURE. They were laid over a
  portrait before, so "touch your knee" pointed at his shirt.
- **Things that hide something**: Peekaboo's six doors (each its own color, shut and
  open), the curtain (four heights and the stage behind), the cloud in Quick Peek,
  and one back for each kind of memory card (`cardback`: a star, a letter block, a note).
- **Things he measures by**: the glasses, the tank (what floats lies half out of the
  water, what sinks lies on the sand), the paint tins and the bowl, which holds
  exactly the paint he poured.
- **Money**: one sheet of two coins (`coins`), worn by CSS as `.cent`; its size is
  its font's, so a coin in a pile and a coin on a button are one thing. The number is
  ink on the page. The nickel is bigger and silver in every money game.
- **Fireworks** burst where his finger is, over a town asleep (`night`). No star or
  moon stands behind its words: white on white is nothing.
- **Drive Home**: each card IS its road (`roads`), open all the way to the house or
  with what is on it; his own car (`homecar`) goes down his street (`lane`).
- **Season Windows** (`seasons`): four scenes behind four windows, with nothing in one
  that he has to place, and what he puts there stands on the sill.
- **Treasure Hunt!** (`spots`): five pictures of each hiding place, so the piece he
  finds is really under, on top of, behind or next to it.
- **Set the Table** (`table`, `setting`): a mat with the shape of each thing where it
  goes at a real table, all drawn by one camera.
- **The clocks** (`clock`): an alarm clock with an empty face. The page writes the
  numbers and turns the hands, always forward. The voice used to read the answer out
  with the question; it says the time after he has.
- **Web Rescue** (`web`): a web that tears, with the friend in the middle of it.

Part 8, nineteen more:

- **Somebody who does it with him**: the robot opens his mouth for every sound and
  cheers when the word is right (`robot`); the crocodile turns to the bigger number,
  opens wide and munches (`croc`); a frog waits on the lily pad with no number and
  hops when it comes (`lily`, `actors`).
- **Duck Pond** (`pond`, `actors`): the ducks, frogs, bees and fish of the story are in
  the water, and each is counted before the next story starts. `STORY_ACTORS[].pic`
  names an animal's two frames. The same duck is in Partner Up!, happy with a partner,
  under an umbrella without one.
- **How Tall?** (`talls`, `cube`): the giraffe, tree, house and rocket are drawn with no
  perspective and all exactly as tall as each other, so the page makes the thing just
  as many blocks high as he counts. The blocks are the Number Tower's, and stack from
  the ground up (they used to fill in from the top).
- **Heavy or Light?** (`seesaw`): level for a moment, then the heavy end goes down, with
  each thing sitting on its own end.
- **Make an Island** (`landform`): one picture under nine see-through squares; the
  island comes up in the middle and everything all around it lights up.
- **Things that make a sound**: three drums (`drum`, quiet and struck) and six bells
  (`bells`, quiet and ringing).
- **Two web games** (`bugs`, `baddies`): each bug and each silly baddie has a picture
  loose and one wrapped up and dizzy, on evening blue, because a white web shows on it.
- **Where things live** (`homes`): the toy box, bookshelf, art cup and laundry basket,
  waiting and with the thing in it. **Hide & Seek!** (`bush`, over `garden`): something
  sticks out of a bush, and up comes the friend's face.
- **Story Dice** (`die`): the picture lands on the white front of its own die.
  **Friends Race** (`kart`): each friend drives his own car. **Team Hop** (`house`).
