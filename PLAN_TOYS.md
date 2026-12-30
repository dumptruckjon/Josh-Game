# 🧸 Real pictures in Josh's games

**Status: BUILT (2026-12), in parts.** The owner, after Puzzle World's art: "Now that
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
| 7 | twenty-nine more games (the scale, the theatre, the clock, the coins, the houses…) | built |
| 8 | nineteen more: the robot, the crocodile, the drums, the pond, How Tall?… | built |
| 9 | the pieces thirty-six games share: following a line, crates, letter balloons, squares of light, ones and tens | built |
| 10 | a room behind every game, one for each shelf, and 华丽's teahouse | built |
| 11 | Game Night on a real table, his family's faces, and New Worlds' doors in their worlds | built |
| 12 | Train Yard: every place a train goes, every animal that waits, every level on one screen of his phone | built |
| 13 | a picture of its own for every game on every shelf (260), and for the round buttons everywhere | built |
| 14 | Gobble Hole's 6 lands and 72 places, Seek & Find's 18, and a scene behind the last plain menus | built |
| 15 | the last flat shapes: the puzzle shapes, three trains' wagons, the solids, Double It!'s butterfly, the road home | built |
| 16 | Word Cards: a picture for every deck and game, his bedroom behind it, and one tap to each part of its menu | built |
| 17 | both Sticker Books: each prize is its game's own picture | built |
| 18 | Grandma's games: real mahjong tiles, her drum, gong, wood fish, lanterns, masks, lotus, pond, guzheng and tea; the continents as real map pieces | built |
| 19 | Grandma's words get pictures: sixteen dishes, the twelve zodiac animals, six festivals, the market, ten things from her house; and a panda of her own who says hello and cheers | built |
| 20 | what a photo of all 260 winning screens showed: Splat Studio is real paint, his friends' faces in Listen & Answer, the countdowns end at zero, her prices stay on one line | built |
| 21 | Word Cards' pictures big, on white stickers and storybook pages; Game Night's orchard, trains and ivory dominoes | built |
| 22 | pictures at once from the phone's own copy, and only the ones on the page; Game Night's squares are thick tiles | built |
| 23 | the last flat boards: Penny Shop is a shop, tic-tac-toe a wooden board, the number tray, the cheese and its mouse; fourteen animals that wave back in Hi, Animals! | built |
| 24 | the things he taps on: 393 animals, foods, cars, toys, faces, shapes and signs, shown in every game wherever it writes the emoji | built |
| 25 | the signs over every question, and Game Night's cards, squares and boards: the same pictures (473 of them now) | built |
| 26 | Word Cards: a picture on every flash card, matching tile, lesson, sentence and page of a book, and the ten number blocks (723 now) | built |
| 27 | Gobble Hole: everything he eats, in all 72 places, on the ground, in the meter and on the wall of all he ate (817) | built |
| 28 | The last plain emojis (signs in words, menus, New Worlds), thick maps, and a picture that comes late moves nothing (822) | built |
| 29 | An update keeps the pictures that did not change, and the app opens on a weak signal | built |
| 30 | Seek & Find: everything in its eighteen busy pictures, its lists and its album (251 things, and people in every colour) | built |
| 31 | Seek & Find again: shelves and a window for the Toy Room, the Airport's front, the market's sky; nothing floats | built |
| 32 | Gobble himself: his eyes, the 59 things he wears, the ways through a place, its big solid blocks and the counting tray | built |
| 33 | Thick buttons everywhere: a solid edge in its own color under every door, tile and card | built |
| 34-37 | no flash of old art; wooden trays and giraffe towers; a real 福; no question twice in a game | built |
| 38 | the sticker he won: it pops up at his first win, flies home, and is stuck into the book before his eyes | built |
| 39 | Word Cards: the end of every deck and game is a party with his buddy, and its button wears a star | built |
| 40 | his buddy thinks with him when a tap was not the one; Grandma's panda stands on the rug in 27 of her games | built |
| 41 | endings: a friend stays at the party, his buddy joins 28 more games, no lonely last card, rockets that really leave | built |
| 42 | his buddy comes to every party (New Worlds, Puzzles, Seek & Find), and a finished New Worlds level fits his phone | built |
| 43 | a gold cup for winning every game on a shelf, on its tile at home and in the Sticker Book (his and Grandma's) | built |

**Left alone on purpose:** flags (a flag is a flag), the Color Book's
pages (line drawings, to be colored), and POOPA (Josh's own art). The fort was on this list until part 55.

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
- **A game never waits for its art, and the old drawing is never the first thing he
  sees** (part 34). A picture on its way leaves its place empty, then a soft shape that
  breathes; if it is lost, or five seconds late, the old drawing plays the whole game, and
  the picture takes over when it arrives.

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

Part 9, the pieces many games share (36 games):

- **Following a line** (`crayon`, `dotpics`, `homecar`; `scripts/trace.js`): Letter Maker,
  Little Letter Maker, Number Maker, Dot to Dot, ABC Dots and Follow the Path used to
  carry six copies of "tap the dots", over a line that was already drawn. Now a crayon
  draws it: tap the next dot and the crayon goes there, or drag and the line grows under
  his finger, along the true shape, with a lot of room to wander. Every capital, small
  letter and number is written the way a school teaches it (`STROKES`; O and o went the
  wrong way round until now). He writes a WORD, his own name first. A number he writes
  brings the friend with that many blocks. The eleven dot pictures are cut out along the
  very line he draws, so each fills his outline exactly; three a game, easiest first.
- **Crates** (`crates`; the 13 sorting games): the crate, what is in it, and its own front
  again over that, so the thing he sorts drops IN and sticks out of the top. A color crate
  is that color, and no two in a round are the same.
- **Letter balloons** (`hunt`), **squares of light** (`lamp`: Copy My Picture, Finish the
  Butterfly, Peek & Copy, Copy Me!; a new color every round), **ones and tens** (`units`:
  ten little cubes stand exactly as tall as a ten), **counters** (`chips`), **caterpillars**
  (`crawl`: every piece one size, so the longest is the longest), **the night sky**
  (`skybits`, over `night`: the stars he finds are joined up in the order he finds them),
  **blocks from their corner** (`isocube`: one block with no perspective, stacked by the
  page), **four houses with a sign** (`families`), and the Music Pad's bells for Team Song,
  which is the whole first line of Twinkle now.
- The builders live beside the toys (`JoshToys.crate`, `letterBalloon`, `units`, `isoStack`),
  so a new game asks for one and gets the same crate.

Part 10, a room behind every game (about 200 of Josh's games and 华丽's 40 had none):

- **Eight rooms, one a shelf** (`JoshToys.ROOMS`): Numbers in a block corner (`count`),
  Letters by the books (`read`), Thinking in the puzzle room (`puzzle`), Find It in the
  woods (`woods`), Science in the lab (`lab`), Fun & Play at the fair (`fair`), World by
  the sea (`sea`), Calm & Friends in the living room (`lounge`). 华丽's whole world is her
  teahouse (`teahouse`). The shelf's own page stands in the same room as its games.
- **A game does nothing to get one.** `framework.js` puts its shelf's room behind it when
  it has not asked for a scene of its own (`JoshToys.place`), so a new game has a room on
  its first day. In landscape there is no room, only the old sky.
- **What a room must be**: pale and plain where the words are; the things that say where he
  is low and at the sides; no numeral, no letter and no neat set he might be asked to count;
  the middle empty (the first living room had a sofa across it, and every game's own toy sat
  on it); a floor from halfway down, so his buddy and every toy with a shadow stand on something.
- **What the page does about it** (main.css, `.game--place`): words written straight on a room
  lie on a soft white patch (a shadow's spread, so no page got taller); a card or slot that
  let the sky through is solid; things he has to count or look through lie on a plain mat.


Part 11, Game Night on a real table, and New Worlds' doors in their worlds:

- **One wooden table under all of it** (`gametable`): the shelf of boxes, who is playing,
  and every one of the 44 boards. The things on it say where he is (cocoa, cookies,
  crayons) and stay at the edges; the middle, where the board lies, is plain wood. A board
  drawn as squares has a wooden edge round it.
- **The things he touches are pictures**: treasure sand, smooth and dug; doors with a brass
  knob, open and shut; card backs; the wooden bowls and the hollow logs of Acorn Pots; the
  cookie jar and its cookies, one of them golden; the mice, the bushes and the cheese; the
  red die that waits on his pad (`gntiles`, `gnbowl`, `gnlog`, `gnjar`, `gncookie`,
  `gnmaze`, `gndie`). A die that has been thrown is a white cube drawn by the page, so its
  dots are always the number that came up.
- **A snowman he really builds** (`gnsnow`): seven pictures of one size, rendered under one
  camera, laid over each other: the snow, then a part for each part he rolls.
- **Mom, Dad and Grandma** (`family`, `tools/buddy-art.py`; `JoshArt.family`): the last faces
  in Game Night that were still emoji, a portrait each like his friends'. Grandma is also in
  Thank-You Hearts and Grandma's Visit. They are nobody's likeness. A friend "in the phone"
  looks out of a lit screen, because black hair was lost on a dark one.
- **New Worlds' level pages** stand in the place their games are played, on the same scenes.

Part 12, Train Yard:

- **Sixteen places and things** (`stops`): the park, the castle, the fair, the beach… and the
  cow, the sheep, the coal and the book. Each level's door shows where its train goes.
- **Every New Worlds level fits on one screen of his iPhone 17 Pro** (a test plays all of
  them): the longest yards ran off the bottom, so the station shrinks as the rows grow.

Part 13, a picture for every game:

- **The shelves were the last wall of emoji**, and half of them told a boy who cannot read
  nothing (➡️ 🔀 🔤 ❓). Now each game's tile shows what he will meet inside: the frog on the
  2-4-6 cards, the pup under the web, the car on the road home.
- **Put together, not modelled** (`tools/tile-sheets.py`). One line a game says what goes
  where, out of the frames the games already use; letters and numbers are drawn like fridge
  magnets. Fifty-five small models of its own (`bits` in `tools/tile-art.py`: an ear, a
  magnet, an owl, a mahjong tile, a scroll…) fill the gaps. A map game's tile is its own map
  (`tools/tile-maps.js`) with the thing it is known for standing on it.
- **One sheet a shelf** (`tl-numbers` … `tl-huali`, 200 px a picture), fetched when that
  shelf is opened (`JoshToys.wear`) and never at the start. `TILES` in toys.js is the order;
  a test holds it to the tool's own list and to the games on each shelf, both ways, so a new
  game is red until it has a picture.
- **The round buttons** (home, hear it again, the way out, sound on and off, the word cards)
  wear the same six pictures in every world (`tl-bar`, `JoshToys.marks`). The fort had its own until part 55.

Part 14, the doors of the other worlds:

- **Gobble Hole** (`tl-lands`, `tl-hole-town` … `tl-hole-lantern`): a picture for each of its
  six lands and seventy-two places, a sheet a land, fetched when that land's page is opened.
  Half came out of frames that existed; thirty-seven models are its own
  (`tools/hole-art.py`: a teddy, a fire truck, the big top, a haunted house, a hedge maze…).
  All twelve doors of a land fit on one screen of his phone. The Gobble of the front door
  sits on the rug under the lands (where there is room), in his meter and at his party.
- **Each land stands in a scene of its own** (the street, the sea, the glade, the fair, the
  city, the teahouse), and Gobble's home in the playroom.
- **Seek & Find** (`tl-seek`): eighteen doors. (The pictures inside it: part 30.)
- **The last plain menus**: Seek & Find and its album in the woods, the Color Book in the
  reading room, Puzzles in the puzzle room, New Worlds in the glade, the Sticker Book in the
  playroom. Words that lie on a scene have paper behind them.

Part 15, the last flat shapes:

- **A shape he could pick up** (`JoshArt.plastic`): the seven games about shapes (Match the
  Shadow, Which Piece Fits?, The Big One, Find the Shape, Count the Sides, Which One Turned?,
  Finish the Grid) draw through one owner that gives a flat shape a side, soft corners and
  the shared light. The side always hangs DOWN, however the shape is turned. A shadow and a
  hole are the same drawing with the light off, so they are the toy's own outline exactly
  (a test compares them dot by dot).
- **The wagons** (`wagon`, `JoshToys.wagon`): Alphabet, Day and Month Train's cars carry the
  page's own words on their sides, in whichever ink reads best on that color. The answers are
  wagons too, and the one he picks is the one that arrives.
- **Double It!** is a butterfly with the same spots on both wings, one to five (a test counts
  them on the picture); **Shape's Real Twin** shows a real ball, box, cone and can; **Which
  Path Leads Home?** is three little maps, and the spider waves when she is home.

Part 16, Word Cards:

- **The page he practises on most was the last plain one.** Every deck and game on its menu
  has a picture now (`tl-cards`), a letter team shows the word it is like, and his bedroom at
  reading time (`bedroom`: fairy lights, books, his bear) is behind every screen. It is a dark
  room on purpose: the page's words are white, and nothing pale is behind one.
- **One tap to each part**: Chinese, Units, Teams and Pictures sit at the top. The menu is as
  long as it was; he no longer has to scroll through it.
- **A short last row fills up** (`fillLast`) instead of leaving a hole, with the 🔁 pile
  showing and without it.
- Tiles are pale with their color as an edge, so dark words and bright pictures both read.

Part 17, the Sticker Books:

- **The prize is the game's own picture**, the one on its door, so a page of the book is a
  page of games he knows. One he has not won is a faint ghost of it (by opacity, never a
  filter: 220 of them on a page). The question mark over each ghost is gone; it sat on top
  of the picture and hid what there was to win.
- The pictures are fetched when a book is opened, not before. The drawn stickers stay
  underneath for a picture that does not come.
- Grandma's book stands in her teahouse, and the names of her nine menus are on one line
  (they shared the bar with an empty place for a 👂 her menus do not have).

Part 18, Grandma's games and the continents:

- **Real tiles** (`mahjong`): all 27, drawn the way a set is (dots, canes, the bird for one
  bamboo, 萬), plus 中 and one face down. The tile is the button. A test counts the dots and
  canes on the sheet itself, and her cards turn over to show their tile.
- **What she strikes, lights and opens**: the drum, gong and wood fish (`hlbeat`), lanterns
  that are dark until she taps them (`lanterns`), six opera faces told apart by their marks as
  well as their color (`masks`), a lotus that opens as she breathes in (`lotus`), a pond with
  things living in it (`koipond`, `pondlife`), five boards of a guzheng (`guzheng`; the page
  draws the string, so it can shake) and a tea table that goes one step further each time
  (`teaset`).
- **The continents are map pieces** cut from the real world map: Animal Homes and Where Do
  They Live? drew ovals until now. The map itself had two small mistakes, found on the way
  (French Guiana and the tip of Siberia were colored as Europe); `tools/map-gen.js` has them
  right.

Part 19, pictures for her words, and a panda:

- **Eleven of her games asked about a word** (烤鸭, 端午节, 羊) or a small emoji. Each has a
  picture now: `dishes`, `zodiac`, `festivals`, `hlstall` and `hlthings`, every sheet in the
  order of its own list in `hl-content.js`. `HualiArt` (games-hl-a.js) finds a picture by its
  place in the list, and a test reads the Chinese name beside each frame in the tool and holds
  the two together, so a dish added to the list without a picture is caught.
- 四季分明 looks through Josh's own four windows (`seasons`), which start with winter.
- A white thing on a cream card is lost, so the dumplings lie on a blue plate and her cup is
  blue.
- **A panda in a red silk jacket** (`bud-panda`) waves beside the hello on her home and jumps
  in when she wins. It used to be Josh's buddy, so Spidey cheered for her.

Part 20, what a photo of every winning screen showed:

- **Splat Studio** was flat circles in a grid of its own. `JoshArt.splat` draws wet paint
  (arms, drops, a shine, one run that trickles down), it lands where his finger is, on a
  canvas in a wooden frame, and the six tins are the paint tins of Mix It!. A tin chooses the
  color, the rainbow is a new one every time, the sponge wipes it clean.
- **Listen & Answer** showed every child as the same emoji. They are the portraits of him and
  his friends now, with the name said on each card.
- **The two countdowns ended on a second rocket emoji** beside the rocket that was already
  flying. They end at 0.
- **Her prices**: 10元 came apart onto two lines on her phone, and the finished sum had lost
  its last 元.
- **The words on a train's wagon are judged on the color that is really painted** (`BOARDS`
  in toys.js, held to the sheet by a test): lit, every board is much lighter than the color it
  was asked for, and white on the red one was 3.1:1.
- **A long name squashed the picture beside it** on 🌞 Today, in the wider font of the machine
  that checks the site. Every name he has is tried there now, in both fonts.

Part 21, Word Cards inside, and Game Night's last flat boards:

- **The back of a flash card was mostly empty**: the picture IS the answer and was a fifth of
  the card, and the sound tiles he is learning from were the smallest thing on it. The picture
  is two fifths now, on a white sticker (a yellow hook on the yellow card was hardly there),
  the tiles are half as big again, and a sight word's sentence fills its card.
- **A book's page is white paper in a yellow frame**, and so is the listening game's tile when
  it shows a picture.
- **Apple Spin's orchard** (`orchard`) is laid flat and seen from straight above, in the
  board's own 600 units, so the apples, the cups and the pie are exactly where
  `board-render.js` keeps them. A test reads the picture's color at every one of those spots.
- **The Pattern Train** rides in the wagons of his letter trains, its shape on a white sign,
  behind the same engine (which puffs when the train is whole).
- **The Color Book's page and a jigsaw lie on Game Night's table** (`gametable`), by the
  crayons: both were on a plain wash.
- **The front door stands in the glade and his home in the garden**: the first two screens
  anybody sees were the last on a plain wash, with a seam under the title.
- **Dominoes** are ivory: an edge underneath, dots cut in, a brass pin. Drawn, not rendered,
  because the page writes the dots.

Part 22, pictures that are there at once:

- **A picture he already has is shown from the phone's own copy** (`sw.js`, "PICTURES") and the
  server is asked behind it. It used to wait for the network every time, so on a weak signal in
  the car the old drawing stood in for a picture that was already on the phone.
- **Every picture's address carries the build** (`JoshToys.dated`, and `?v=__BUILD__` in the
  stylesheet), so a sheet drawn again is never an old one read with new numbers, and only a copy
  from this very build is ever shown first.
- **A page fetches the pictures it shows and no others.** The front door's, the ten jigsaw boxes,
  Poopa's drawings and Grandma's panda came with every page he opened (2.3MB for Count & Feed;
  0.5 now). They go on when their screen is opened; a test lists what each page may ask for.
- **Game Night's squares are thick tiles** (`lift` in `board-render.js`): a dark lip under each,
  a light line on top. Moon Race, Comet Moon, Rainbow Trail, the hop boards, Hen House and
  Colour Grab.
- **Build a Number stacks the team tower's blocks** (`JoshToys.numBlock`, the one owner now).
- **The app's icon** is the same smiling star, a toy at last, and his phone shows a picture while
  the app opens (`tools/icon-art.py`). An icon already on the home screen changes only when the
  app is added again.

Part 23, the last flat boards:

- **Hi, Animals! waves back** (`hello`, two pictures each of the fourteen in content.js). A tap used
  to swap the picture for another animal, so nobody he said hi to ever answered. Now THAT one waves
  and makes its own sound, and then the next one comes along.
- **Penny Shop is a shop** (`shop`): the stall is one picture, and the page stands what he is buying
  on the counter, hangs the price beside it and lines his pennies up in the row on the front.
- **Tic-tac-toe is a wooden board** with a well for each piece; Color by Number's tiles are glossy;
  Build the Number has a wooden tray to build in. All three are drawn by the page.
- **Which Piece Fits?** is a thick slab of cheese, with Game Night's mouse up on it.

Part 24, the things he taps on (`tools/thing-art.py`, nine sheets, 393 small models):

- **A game goes on writing the emoji.** `JoshToys.things(stage)`, turned on by the framework for
  every game, puts that thing's picture over it. The emoji keeps its place and its size, so nothing
  in a game moved, the words a screen reader hears are the same, and it is still what he sees if a
  picture never comes. 160 games changed and not one of them was edited.
- **No row mixes the two.** A text with a word in it, or with anything we have no picture of, is
  left exactly as it is written; and a test walks content.js and fails on an emoji a game deals that
  has no picture. (The first try covered 209 of them, and a picture of a moon beside three plain
  hearts looked worse than either.)
- **To add a thing**: write its model in `tools/thing-art.py`, put its emoji in `SHEETS` there and
  in `THINGS` in toys.js (a test holds them equal), and run
  `python3 tools/thing-art.py th-food --out assets/toys` (`--redo 7` draws only the eighth again).
- White things (an egg, a tooth, a cloud, a soccer ball) are drawn a little blue or tan, because
  they stand on white cards. Two flat faces in one plane render black: move one by a hair.

Part 25, the signs and Game Night (the tenth sheet, `th-signs`; 473 models in all):

- **The row of signs over a question** wears the pictures too. They are 29px on his phone, so all
  473 are kept a second time on one small sheet (`th-small`, 84px each): a game fetches that one
  file for its signs instead of half of each of the ten. A sign that is a letter, a number or a flag
  stays as it is written. After a thing is drawn again, run
  `python3 tools/thing-art.py th-small --out assets/toys`.
- **Game Night's cards and boards** turn them on once, for the play screen. A square of the farm or
  of the Moon is a drawing (SVG), where a page element cannot stand, so there the picture is laid in
  the drawing itself, over the emoji's own middle. The one card that must not wear them is a
  SHADOW card: the shadow is made from the picture too, so it still matches.
- Reading the code for every emoji a board can write (not only the ones on screen when a test
  looked) is what found Treasure Dig pointing with four 3D arrows and four flat ones.

Part 26, Word Cards (five sheets more: `th-zoo`, `th-home`, `th-folk`, `th-about`, `th-extra`,
and a block for each number from 0 to 9 on `th-signs`):

- **All 512 cards, 218 characters and 102 books** wear the pictures. A picture on a flash card is the
  ANSWER, so all 467 of them were looked at beside their word, on one sheet with the words under
  them; a card whose picture could be another word is a wrong card.
- **A screen turns them on when it is opened**, never when the page is built, so nothing hidden is
  fetched. The menu and the two shelves show a hundred little ones at once: the covers of the books
  and what the letter teams wear are on the small sheet too (`COVERS`), and those screens bring that
  one file and no other.
- Flash card faces turned away are still hidden from a screen reader, picture and all.

Part 27, Gobble Hole (`th-out` and `th-bits`):

- The renderer paints, it does not write, so it asks for a thing's picture on a small canvas of its
  own (`JoshToys.cut`) and measures the picture's ink exactly as it measured the emoji's: every
  size, hop, shadow and fall is as it was. A place asks for all its pictures as it opens and lets go
  of the last place's. While one is on its way a soft round shape stands there; if it is lost or
  very late (part 34), the emoji does.
- His crown, a locked gate's padlock, the pointing hand, the arrow at the edge, the meter and the
  wall of all he ate are the same pictures.
- All 72 places were photographed twice. One thing had to change: Moon Garden's round gates lay flat
  on the ground, a white ring round a dark middle with a moon in it, and two of them in the dark were
  a pair of eyes. A gate stands up now: a white wall, a tiled roof, and a garden through its doorway.
- A test that waited for things to stand clear of each other found three some days and seven on
  others. It puts six things out itself now, for one picture, in three places.

Part 28, the last plain emojis, and the wait for a picture:

- **A picture that came late used to move the game.** On a very slow signal the old drawings
  stand in, and they were a different size: 112 of the 126 games with a picture jumped under
  his finger the moment it came, and three had nothing to count or to tap until then. The picture's
  window keeps its room now, whatever stands in it, and what stands in is as big as the picture: an
  emoji is drawn to fit, and what a game is played ON (the lights of Copy My Picture, the crates, the
  pond, the blocks to add) is a flat shape in the same place (`FLAT` in toys.js). A test starts every
  game and every New Worlds level with the pictures held back, lets them come, and measures again.
- **An emoji inside words is a picture too** ("Find the 💎!"), always from the small sheet, and so are
  the menus', New Worlds' and the party's. A bare ▶ is lettering. A test looks at every game from its
  first screen to its party, every menu and every level, and names any plain emoji it can see.
- **The maps are thick**: each piece of land has a side and a shadow on the water, made from its own
  outline and laid under it, so what is under a pin is what it was. Antarctica's card shows it from
  above (`polar` in map-shapes.js); on a flat world map it is only a strip along the bottom.
- **Every sheet is held ONCE** (`load`, `arrived` in toys.js). Safari gives each element that names
  a picture by its web address a request and an unpacked copy of its own, about 15MB, and keeps it
  after the screen is left: 160 games took 3.9GB, and the page was killed. The sheet is fetched once,
  every element shows that one copy (a blob address), and 160 games take 1.4GB with no growth after.
  `sheetOf(address)` says which sheet an element is showing; tests ask it, never the address.
- **Words on a scene have their room before the scene comes** (`game--room` when the picture is asked
  for, `game--place` when it is there): the paper's padding used to push a word onto a second line.

Part 29, an update that does not take his pictures away, and an app that opens in the car:

- **Every picture has a stamp of what is in it** (`scripts/pics.js`, written by `node
  tools/pic-stamp.js`; run it after drawing any picture, a test holds it to the files). The stamp
  goes in the picture's address, and `sw.js` keeps each picture on a shelf of its own until its stamp
  changes. Each update used to fetch all 25MB again, and the first look after it was the flat
  stand-ins. A picture is kept only if its bytes match its stamp, because it is never asked for again.
- **The app opens on a weak signal**: the page itself is asked for first (an update shows at once)
  but gets three seconds; its scripts are shown from the phone's copy of this build and asked for
  behind it. "Works offline" had only ever been tested with NO signal, and a car has a bad one.
- **Who is playing fills his phone** (Game Night): bigger faces and doors on a tall phone.

Part 30, Seek & Find's busy pictures (they were flat emoji art, a 2MB script of it):

- **One sheet a place.** A picture shows about thirty kinds of thing, spread over ten of the
  games' sheets. `tools/seek-sheets.py` cuts them out and puts each place's on a sheet of its own
  (about 180KB), and `JoshToys.cutout` shows a square of one. The biggest things (a castle, a bus)
  take four cells, so they are sharp at the size they are drawn.
- **The people are whole people** (`tools/seek-people.py`): walking, juggling, on a bike, in a
  wheelchair, each in eight shirts or three skin tones, because a clue can ask for "the runner in
  blue". A cook, a police officer and a pirate's friends stand up instead of being busts.
- **An animal in a park has a body.** Thirteen of them (lion, bear, frog, sheep…) are only faces
  on the games' cards. Among whole people a park of heads looked wrong at once, and only a photo
  of a whole picture showed it.
- **The furniture came too** (`tools/seek-set.py`, one sheet, `sk-set`): 37 models for benches, lamps,
  stalls, tents, shops, rocks and a shipwreck. A 3D duck beside a flat bench looked like a sticker.
  `seek-scenery.js` still draws each one, and `model()` marks where it stands; the picture is laid
  exactly there and the drawing hides once the sheet is in. What a clue points at (`anchors`) did
  not move. Grass, paths, water and roads stay drawn, with softer edges.
- **Solid pictures show what flat ones hid**: Busy Town's shops floated in front of the houses, and
  a third of the teachers' boards said "ABC" backwards. A zone can have a `street` its buildings
  stand on, and a kind that can be read (`reads`) is never turned round.
- To change a place or a model: `python3 tools/seek-people.py sk-folk sk-new sk-whole sk-big --out
  /tmp/seek`, `python3 tools/seek-set.py ss-small ss-tall ss-wide --out /tmp/seek`, `python3
  tools/seek-sheets.py /tmp/seek`, `node tools/pic-stamp.js`.

Part 31, nothing in those pictures floats that should not:

- Side by side, whole, the eighteen pictures showed what one screen at a time had not: books and
  robots hung in the air on the Toy Room's wall, passengers stood on the Airport's roof, and Market
  Day's sky was empty. The Toy Room has a window with curtains and five real shelves its toys stand
  on, the Airport's people are in front of it, and there are balloons and birds over the market.
- **The law** (`seek-logic.test.js`): above the ground there is only what flies, or what stands on a
  shelf; nobody stands on a roof; and what stands on a line stands up straight. Space and the sea are
  the two places where things may float.
- Two finds in each other's way step apart; before, both had to stay and one could be half hidden.
- Two faces of a model at the same depth flicker into black squares (a mailbox, a window's cross).
  Move one of them by a hair.

Part 32, Gobble himself. Everything he ate was a model by then and he was still a drawing:

- **Two sheets** (`tools/gob-art.py`, which draws nothing twice). `gobble`: what an eye can be (open,
  icy, shut in a smile, blinking, a heart, a gold star), the pupil, the propeller's blades, the 59
  things he wears anywhere, and who lives in a place (a panda, a monkey, the dragon boat's head and
  tail). `gobways`: the ways through a place (a trampoline, a lift, a tunnel, a bookcase standing
  ajar, a moon gate, a waterfall…), the button he presses, bumpers, the cannon, the red signs.
- **The tool asks the page what he wears** (`HoleRender.wardrobe()`), so a new place's hat is one run
  of the tool and cannot come out of step; a test draws every hat and looks for its own color in it.
- **Every picture has one frame and one unit** (half a hat's width; a way's radius), so the page puts
  a model exactly where it drew its line drawing, and that drawing stands in until the picture comes.
- A thin dark edge is baked round each picture once: white eyes on the snow need it.
- A model can be taller than its drawing. `up` (the room the camera keeps above him) is the larger of
  the two, and a test measures the ink of all 59.
- What stands in a place (hedges, shelves, containers, walls) has a soft shadow, a dark foot and a
  rounded, lit top; the counting box is a wooden tray.

Part 33, thick buttons. Game Night's and Gobble Hole's doors stood on a colored edge; the front page,
Josh's shelves, Grandma's, New Worlds, Seek & Find, the Color Book and the puzzles were flat cards:

- **One rule in main.css** (`--edge`): a solid edge under every door, in a darker shade of its own
  color (`JoshLogic.darker`), and it goes down when he presses it. It is a shadow, so it takes no
  room: the front page and his home still fit his phone.
- **His games stand on their shelf's color**, so Numbers is blue all through and Friends is pink.
- **Word Cards had thick edges nobody could see**: see-through black on a night-blue room. They are
  solid now (`--lip`, and `hue()` changes a card's color and its edge together).

Part 34, no more flash of the old art ("I still see the old artwork flash when game first opens"):

- **Why it flashed.** (1) The doors, tiles, round buttons and little signs showed their old emojis with
  no wait at all, until their sheet had come. (2) The front page is written with emojis, and its
  pictures went on after all sixty scripts had run: 2.5 seconds on a 20Mbit line. (3) After an update
  the phone asked for all 250 pictures at once, so the one on the screen shared the line with the rest.
- **Now** nothing old is painted while a picture is on its way (`shows`, `ask` in toys.js; `worn` on a mark
  written in a page's HTML). toys.js runs third and dresses the front door itself: its pictures are
  there in 0.7-0.9 seconds, and the emojis never. sw.js fetches three at a time, the menus' first.
- **A lost request is asked for again**, twice, before the old drawing stands in. Offline it stands in at once.
- **The test** (`toys.test.js`, "NEVER the first thing he sees") holds every sheet back and opens over 500
  screens: every menu, game, level, board, place and Word Cards button, and both pages before one
  script has run. None may show an old emoji or drawing.
- **Is the new art everywhere?** All 260 games were played to their party with that same eye. What is
  left is drawn on purpose: maps, the line he traces, a clock's face, flags, ▶ on a button.
- Game Night's shapes (Shape Bingo, Colour Match, Colour Grab, Pattern Train's boards, the spinners)
  were still flat with a black line round them; they are pieces of plastic now (`BoardRender.piece`).

Part 35, the plainest boards become toys (from a photo of all 260 games side by side):

- **The wooden tray** (`main.css`, one rule for all of them): Copy My Picture, Finish the Butterfly, Peek & Copy,
  Color by Number, Picture Squares, Finish the Grid, the pattern games, Hop & Count, the ten-frames, the stories
  he puts in order, the words he spells, Team Puzzle and her 四宫数独 (in dark wood). They were white cards on
  a pale room, with the room showing between them. An empty place is a hole cut in the wood (`--well`), what
  goes in it is a tile that stands up, and the one hole a question is about is yellow.
- **A pattern lies in one row, or in two of the same length** (`JoshLogic.perRow`), never five and one.
- **A card that is ruled out is still a card** (Who Is It?, Little Detective): it goes flat and grey and only the
  picture on it fades. A see-through card let the whole room show through it.
- **Which Is Bigger?** has real blocks, past ten as a ten and some more. **Team Count by 2s** fills a ten-frame
  a column at a time, in the color of whoever's turn it was. **Team Countdown** puts out real lights.
- **Nothing jumps when he is right**: Make Ten and Add It Up took his answer off the screen the moment he tapped
  it, and the board slid down into the gap. His number stays, ringed.

Part 36, the last flat road, the prints in the mud and four bare boards:

- **Which Path Leads Home?** Each card is a little piece of country now: a road with stones along it, trees, his
  house, and a real river across the wrong ones (`homeway`, every road open and then cut). `JoshLogic.homeRoad`
  is the one owner of where a road runs: the tool draws from it and the spider walks it. A third set of roads,
  so the three rounds never repeat one. What grows on a card grows in the same places with a river or without.
- **Build a Number, Team Number Tower**: a giraffe whose neck is the ruler, 1 to 10, beside a building plate
  (`giraffe`, `JoshToys.numTower`). Each number stands level with its own block and lights up as he gets there.
  The tower has the room of ten blocks from the start: the button used to slide down under his finger.
- **Build the Number**: the tray has two halves, 10 | 1, so the 2 of 29 has a place of its own.
- **A card he has used up, or a pile that is too much**, goes flat and grey like the ruled-out ones of part 35.
- **Whose Tracks?** The prints are pressed into the mud of a path (`prints`: ONE surface with the feet pushed into
  it, so each has a floor, a wall and a soft rim). The snake has no feet: one long wave, right across.
- **More in the Pond** is Duck Pond's own pond, and everything in it belongs in one (there used to be cars). Its two
  kinds were meant to be mixed and always stood in two neat groups; Grandma's three things were always the top row.
  Both lists were shuffled and the answer thrown away. `site.test.js` bans that, and `toys.test.js` starts all 260
  games fourteen times over and fails one whose right answer never changes place (eight are an order, and named).

Part 37, a real 福, and what a photo of three rounds of every game showed:

- **描福字** had seven dots that were no strokes at all, called "第一笔", "第二笔". It is a real 福 now, on a red
  paper scroll with a writing brush (`fuscroll`, `maobi`): its 13 strokes in their true order and direction, each
  with its own shape (`HL.FU_STROKES`, from the same data as Word Cards' 写字). One tap writes a whole stroke, a
  finger can write it too, each is counted and called by its name ("第二笔，横撇"), and it turns to gold.
  `JoshTrace.board({ brush: true })` does it: the ink is the stroke's middle drawn wide, seen only inside its shape.
- **A card she had tapped rightly looked the same as before** in 先后顺序, 找福字, 脸谱找对 and 泡茶: their rules lost to
  `.game--hl .choice`. One rule marks them all now (`is-found`: a green ring and a ✓, or which one it was).
- **先后顺序** has a picture for each of its twelve steps (`hlsteps`), and does each of its three jobs once.
- **No game with rounds forgets what it asked.** Eighty did, or remembered only the last: "7 o'clock, 2 o'clock,
  7 o'clock". They all draw through `api.fresh` (or keep `asked`), and a test plays every one of them.
- **Fireworks Show and Star Search** have a new night: hills behind the town instead of a hard line, a moon with
  its light round it, and Josh and three friends on a blanket, looking up.
- **Left or Right?** went left, right, left, right, so nobody had to listen. **Finish the Grid**'s answer was always
  the small one. **Duck Pond**: a quick right answer brings the rest of the ducks at once, before they are counted.

Part 38, the sticker he won:

- **A first win put a sticker in his book and nothing told him.** Now it pops up over the buddy's cheer (the game's own
  picture, die-cut, "New sticker!"), waits a moment, and flies into 🏠. It takes no tap: Again and 🏠 work all the while
  and take it away. A second win of the same game has none. (`showSticker` in framework.js, `JoshStickers.prize`.)
- **The Sticker Book's tile counts the new ones** (`josh-stickers-new`, in the order he won them; whatever is stored there,
  only games he really has won come out), and when he opens the book they are **stuck in before his eyes**, one by one,
  each scrolled to. A finger anywhere ends the show and they are all in. `JoshStickers.open` does both books; Grandma's
  are hers, in Chinese, and the grown-ups' reset of his leaves hers alone.

Part 39, the end of a deck in Word Cards:

- **▶ went dead on the last card**, and 配对, 听一听, 句子 and 写字 just started over. Every deck and every game there
  ends the same way now: his own buddy with both arms up, "You did it! All 46 cards!" (said too, with the sound on),
  confetti, ‹ and 🔁. One owner, `fin()` in wordcards.html; the last card's ▶ is a 🎆 (no card's picture, so it gives nothing away). 写字 has a party only for a last
  character he really wrote.
- **The button he came in by wears a ⭐** from then on (`wc-finished`, by the game's own saved place). Today's six are
  new every day, so theirs goes.
- Word Cards knows no roster, so Josh's site leaves the name of his buddy's picture for it (`josh-buddy-pic`, buddy.js).

Part 40, a friend who thinks with him:

- **A wrong tap was a wobble.** The buddy beside the question shook for a moment and stood there smiling, and with the
  sound off that was all he was told. Every buddy has one more picture now, always the LAST on his sheet: a hand at his
  chin and a little cloud with a "?" over his head. He goes on thinking until the answer is found (`.mascot--wiggle`,
  `--think` from `cover()` in toys.js), throws his arms up when it is, and says hello to the next question.
- **Grandma's games had an empty red rug.** Her panda stands on it now in 27 of them and does the same three things
  (`api.mascot()` gives her the panda, Josh his buddy). Not where a panda is what she has to find, and not on a short
  screen, where her cards need the room.
- 句子: with three or five words the last tile stands in the middle.

Part 41, how a game ends (from a photo of all 260 winning screens, twice):

- **Games where everything is popped, paired or flown away ended on an empty meadow.** The friend who jumps in at the
  party stays there now (`.win-stay`), but only where the board has left him room: `roomFor()` in framework.js looks at
  everything on the board that can be seen. Where a buddy stands beside the board already, that one goes on cheering, so
  there is never a second. `crowd: true` on a game (the fireworks) means people are in its picture and he stays out.
- **28 more quiz games got his buddy** beside the question, so a wrong tap there shows him something too. He never takes
  the board's room: `fitBuddy()` sends him aside in a round that would not fit the phone with him, and back for the next.
- **A last row that is not full stands in the middle** (`.choices--3/--2/--4`, `.hl-grid4`, bubbles, the countdown):
  one card alone at the left looked like something was missing. Hunts lay out whole rows (`huntSize`).
- **Both rockets leave.** They stopped half-faded over the game's name. And "(2 players)" is on the shelf only.

Part 42, his buddy comes to every party:

- **New Worlds and Puzzles ended on a lone ⭐, and in Seek & Find he stood there with his arms down.** He is at all three
  now with both arms up (`JoshBuddy.art(null, true)`), the ⭐ on his shoulder and the golden ticket under it (`.party-pal`,
  one look for the small worlds).
- **A finished level fits the phone.** The party's row made 28 of the 47 levels taller than the screen, and the page
  scrolled down to it, which pushed 🏠 up under the Dynamic Island. `fitParty()` in town-main.js sends away what has done
  its work (the signs, the level's own ▶) and, if that is not enough, shows the board he finished a little smaller (92% at
  the most). It is `inert` by then: a picture of what he did, not a board.
- The cows a train brought home stand on its roof at the end, not between it and the buttons.

Part 43, a gold cup for a whole shelf:

- **Winning the last game on a shelf looked like winning any other.** Now, after its sticker has flown home, the shelf's
  gold cup jumps in ("You won every game on this shelf! You get a gold cup!"), and the next time he is home it lands on
  that shelf's own tile. Grandma's has a flower on it and speaks Chinese.
- **The Sticker Book opens on the cups**: one for each shelf, faint until it is won, with how many of its games are won
  (12/34). A tap on one goes to that shelf.
- **Won is kept** (`josh-cups`, stickers.js): a new game on the shelf later does not take the cup away. Everything else about
  it is worked out from the games themselves. The grown-ups' reset of his stars takes his cups and leaves hers.
- On its tile it stands on a white medal: gold on the orange tile was there and nobody could see it.

Two things the online run found in part 41, fixed with part 43 (framework.js):

- **His buddy steps aside AT ONCE.** `fitBuddy()` was asked at the next frame, and real Safari was caught in between with
  Grandma's menu 100px too tall. It is asked in the same moment now: a round dealt, a tap, a timer (`api.later`), an answer.
- **Room is what can be SEEN.** `roomFor()` had counted the hidden part of a picture's sheet, and the air over his own head,
  so the treasure chest sent him away from an empty board in one game out of two.

Part 44, the gold cup in his other worlds:

- A land of Gobble Hole, one of the New Worlds, a shelf of the Color Book, all the puzzles, a picture in every place of Seek &
  Find: finishing the last one brings the gold cup to that party ("You finished every one! You get a gold cup!"). It flies into
  🏠 and stands where he will meet it: on the land's or the world's door, beside the shelf's name, and, for the two worlds that
  are one page (Puzzles, Seek & Find), big at the top of the page.
- **One owner** (stickers.js). A world says how far along one of its sets is (`cupSets("hole", (id) => ({ won, all }))`), marks
  what stands for it (`data-cup="hole:town"`) and calls `giveCup` at its party. The jump itself (`jumpIn`) is the one the
  stickers use. A grown-up's reset of a world takes that world's cups and no others.
- The first try put it beside each page's title, in the bar: there is no room there, and it lay on the name and on the doors.
- **It lands to the end.** The page is sometimes painted twice in a row (two addresses in one moment, another tab), and the
  second time stopped the landing. When a cup lands is remembered by the clock now, not by the paint.

Part 45, a picture where an emoji was only close (`dens` and `grow`, tools/toy-art.py):

- "Who lives in the hive?" stood beside a **honey pot**, the snail's shell was a scallop, and a butterfly hatched from a
  **hen's egg**. No emoji is right, so these are models of their own: eight homes with nobody in (a web, a hive, a shell, a
  burrow, the sea floor, a nest, a dog's house with his bowl, a beaver's lodge) and seven stages (eggs on a leaf, a
  chrysalis, frogspawn, a tadpole, a young tree; a zoo's gate for ZOO, a big 3 for THREE).
- **A game names one outright**: `"dens:1|🍯"` is the sheet, the place on it, and the emoji that stands in if it never comes.
  `JoshToys.show(node, what)` puts either on the page. A test holds every such name to a real picture, and every picture
  of these sheets to a name.
- Whose Home Is This? has eight homes (it had five), and no answer that is also true is offered as wrong (some beavers dig a
  burrow; there are sea snails). Baby to Big! has the frog, and the butterfly and the tree have all FOUR of their stages.
- **Thumbs-up is gone from sh, ch, or th?** (JOSH_PROFILE: he says "yes" for it, not "thumb"); a spool of thread is there.
- The animal he is asked about in the two "where does it live?" games is the question, and was 45px high. Fix the Pattern
  lies on ONE line however long it is: a pattern is read along.

Part 46, every screen of his other worlds in Safari's own engine (44 boxes, 55 levels, 72 places, 18 pictures, Word Cards):

- **POOPA's door was an EMPTY BOX once he had been anywhere**, and his own title, his story and the words on SPIT and BRUSH
  were gone the second time he opened his game. Safari does not put a `<canvas>` back on the screen when the page it is on is
  hidden and shown again; it paints nothing until something is drawn on it. main.js draws nothing on every canvas of whatever
  is shown again, for every world.
- **A shadow on an `<svg>` is cut off in Safari**: the boards' wooden edge came out in pieces, and an old one stayed on the
  table. The shadow is on the box round the drawing now (boards, maps, dominoes, the Color Book's page, the writing pad), and a
  test finds any drawing that casts one itself.
- The moon hid the 36 he counts to: every number is drawn after the pictures. On Hundred Hop the ring round his square ran
  through the numbers, and two-figure numbers lay on their square's edge.
- Cookies hung out through the jar's glass (the test reads the glass off the picture); Grandma was a small figure in the kitchen;
  white rocket wings lay on white cards; the names of New Worlds lay on the bookshelf.

Part 47, stories told by a picture (`stories`, tools/story-art.py), after photographing all 260 games in Safari's engine:

- How Do They Feel? and Kind Helpers told what happened with two emojis ("🧱 ⬇️"). A grown-up can read that; a four-year-old
  cannot. Each story has its scene now, fourteen of them for fifteen stories: the tower that fell, the puppy beside the box it
  came in, the last cookie and the two who want it. They are built out of models that were there already (his friends, the
  things, the playground).
- **The picture never shows how he feels** in the feelings game: that is the question. Josh is seen from behind while his truck
  is carried off. In the kindness game the friend who is sad looks sad, because there the question is what to do about it.
- The drums were see-through while they played for him, and since there is a room behind them the lanterns showed through
  Grandma's gong. They are darker now, not thinner. **Never dim a thing with opacity when it stands on a picture.**
- Two games asked something their name did not say: "Count the Animals" asked for foods, "Find the Tiniest" for the biggest.
  They are Sort and Count, and Big or Tiny?.
- **Things he counts are big.** Six games drew them 28 to 38px wide with a third of the phone empty (Count Them All, How Many
  Are Left?, More or Fewer than 5?, Sort and Count, Which Has More?, Fair Shares). Each thing has a place of its own width now,
  so a row holds as many on every phone: five where a ten is made of two rows, four where five a row would give the answer
  away. A test deals each game the fullest round there is and measures.
- In Fair Shares the plates grew and moved under his finger as they filled. They stand still.
- Story Dice has a merry-go-round, a BOOM, a present and a bump (pictures the old two-emoji stories had left without a game).

Part 48, a card is solid:

- Cards that were done, and cards that had to wait for a friend's turn, were dimmed by making them see-through. That was fine
  over a plain sky. Over a room the bookcase came through them, and on Game Night's table the wood ran through the cookies, the
  arrows, the colors and the Bigger button. In nine of his games what is ON a card that is done steps back now, and the card
  keeps its ring; on the table a card that waits is duller (`filter`), in one rule. What is GONE (a snack he fed, a penny he
  spent) may still be a ghost of itself. A test opens and plays all 260 games and every board to look for a thin card.
- Small to Big: the biggest fills its card (it was three quarters of it) and every step is at least 11px.
- Grandma's 量词搭配 shows what is being counted at 120px, over the words. It was 35px, behind them.

Part 49, things sound like what they are (`scripts/sounds.js`):

- Every toy he taps had a picture of its own, and nearly all of them made the same beep. Sixty-two sounds are worked out in code
  now, nobody recorded anything: a drum is a skin whose note falls as it settles, a bell is six notes that do not quite agree, a
  bubble is a note that jumps up, stones are a lot of little knocks. About seventy-five games, New Worlds, Game Night, Seek & Find,
  Puzzles, the Color Book and Gobble Hole ask for them by name, and Grandma's drum, gong and 木鱼 sound like themselves.
- The three sounds every game has are gentler: a right answer is one xylophone bar, a win is four going up and a sparkle, a tap
  that was not the one is a soft knock on wood. New Worlds climbs a scale as he goes.
- **Sound off means off.** The notes in New Worlds, the sticker's tune and the gold cup's played with the 🔇 on. Now only an
  instrument he plays himself does (the Music Pad, the drums, the 古筝), as it always has.
- **The animals speak for themselves** in Hi, Animals! and Who Says Moo?: a computer used to read "Woof woof!" aloud. Now the dog barks
  first and the words come after, and in Who Says Moo? a wrong animal says what IT says. They share one small model of a throat and a mouth.
- **Gobble Hole**: a gulp is a gulp (a sweet goes down with a blip, a bus with a GLOMP), noodles slurp, a fire engine goes wee-woo, a
  runaway giggles, a cannon booms, and after the biggest bite he burps. Each place still opens with its own tune, on a xylophone.
- **The Color Book**: each finished page has the sound of what is on it. Seven pages roar, the trucks honk and tip their rocks, the
  rockets blast off, the pups bark.
- To add one: a line in `SOUNDS`, with its loud part above 200Hz (a phone says nothing below that), and `api.fx("name")` where
  the thing happens. `tests/sounds.test.js` asks it the same questions as the others.
- How Many Are Left? writes its sum bigger, and on paper: over the bookcase it was faint on some rounds.

Part 51, a picture fills its card:

- On his phone a card that is one picture and nothing else was half empty: the emoji's size had stayed when the cards grew. About
  sixty games fill it now (a rule of size on `.thing--alone`, which toys.js puts on a thing that is the whole of an answer card),
  and what a question is ABOUT (the opposite, who uses this?, who eats this?) is the biggest thing on the screen.
- Not where a card's own size is the answer (Small to Big, Big or Tiny?).
- A test plays every game for four turns and measures every such card: at least 60% of it, and never over its edge.
- Grandma's 月亮圆缺 had two flat emoji moons (🌒 🌔) among three models, so how a card was drawn said which moon it was. All five are one moon now, with the edge of the light drawn across it (`tools/moon-art.py`), on a
  piece of night sky. A test measures how much of each is lit: more and more, from none to all, and always from the right.

Part 52, every right tap is heard:

- Played with the sound on, 348 of 2,362 right taps made no sound: a hero found, a dot joined, a square lit, a cup picked up. Where
  a game has a sound for a thing, that is what he hears; where it has none the framework plays a soft xylophone note, and each one
  is a note higher than the last, so finding all six is a little tune that the round's "yes!" finishes. One place, all 260 games.
- New sounds: a crayon on paper (letters, numbers, dots), a wet brush (描福字), a card turned over, a page, and a slow breath in and
  out for the Breathing Star and the lotus.
- **Word Cards had a voice and no sounds at all**, and it is the page he uses most. A card flips, a page turns, a right answer
  rings (four pairs on a board are a tune), a stroke he writes is a brush, The End sparkles and the party is a party. One switch
  for the voice and the sounds, its own 🔊.
- Big buttons click as they go down, in every world but Poopa (Josh's own sounds) and the fort.
- The full test run found a real bug on the way: a helper had been tidied away in Gobble Hole and the Color Book that the gold cup
  still asked for, so the last place of a land brought no cup. A test now reads every script and asks the page whether every name
  it uses is there.

To add a game: write its line in `tools/tile-sheets.py`, put its id in the same place in
`TILES` (toys.js), and run `python3 tools/tile-art.py bits --out /tmp/bits` (and
`python3 tools/hole-art.py hbits --out /tmp/bits`), then
`python3 tools/tile-art.py shelves --bits /tmp/bits --fonts DIR --maps DIR --out assets/toys`.

Part 53, animals answer:

- The owl he finds hoots, the snake hisses, the eagle cries; the hatched chick peeps. **One list says what each thing sounds like, by its
  picture** (`SAYS` in `scripts/sounds.js`), and `api.says(picture, words)` plays it first and says the words after it. The next question
  and the party wait for both; with the sound off nobody waits. A turtle says nothing, because it does not.
- Where: Hi Animals, Who Says Moo, Hatch the Egg, Mama & Baby (the baby calls in a little voice, its mama answers), Whose Tracks, Whose
  Home, Who Eats This, both Washington and safari games, the sorters, the curtain, Peekaboo, and Grandma's zodiac games.
- **Seek & Find**: anything he taps answers before its name (a bark, a siren, a train). Tapping on drops the words still to come.
- **Word Cards**: the card is turned, the word is said, and then the dog barks. A Chinese card does it only when its picture is what the
  character means (大 is drawn as an elephant, and does not trumpet).
- Six new voices: chick, hen, owl, snake, eagle, seal.
- **Read & Zap read the word out loud before he could.** The voice says it now when he has it right, and to help after two misses. (All
  240 games' spoken questions were compared with their written answers; it was the only one.)
- **A phone switched to silent** plays none of a page's sounds, while the voice still speaks (WebKit's own source says why: sounds are
  "ambient", the voice has a session of its own). A grown-up's phone is nearly always on silent, so he may never have heard a moo. While
  the app's 🔊 is on it asks for playback, which that switch leaves alone; with 🔇 on it does not. Other music on the phone stops then.
- An iPhone also turns every other sound down while it speaks and for about a second after, so what should be heard clearly comes
  before the words, or more than a second after them.
- **The phone does not lock while he plays.** Only the fort kept the screen on. Now a touch keeps it on for three minutes, on every
  page (`scripts/awake.js`); put down and forgotten, it goes to sleep as it always did.
- **Word Cards' voice**: it took the first "en" voice on the phone's list, which on an iPhone is an Australian one: "car" and "bird"
  without the R he is practising. Every page says only the language now ("en-US", always said) and the phone uses its own voice for it.

## Part 54: the party, and what only a real phone does (2026-12)

- **Confetti is paper now** (`scripts/effects.js`): squares that turn over (lighter in front, darker
  behind), curls of ribbon, dots, and the app's own toy star, two dots to a pixel. A right answer
  throws a handful from under his finger; a win fires a popper from each bottom corner.
- **It falls by the clock.** It moved once per picture, so twice as fast on a 120Hz screen and half as
  fast when the phone saves its battery. A test drops it at 30, 60 and 120 a second and compares.
- **After a phone call the sound comes back.** Safari says "interrupted", not "suspended", when a call or
  Siri took the speaker, and we only knew the second word. Every sound starts through `ready()` in
  `audio.js`: it asks for the speaker back, starts a stopped one again, and drops what is over a second late.
- **His stars are kept.** Opened from the home screen, the app asks the phone not to clear what it stores
  when it runs out of room (`navigator.storage.persist()`; an iPhone shows no question).
- Seven tests were out of date after parts 47 to 53 and had not been run whole: run EVERY test file after
  a change to `framework.js` or `audio.js`, not the ones that sound related.

## Part 55: Fort Josh in 3D (2026-12, the owner: "Josh loves that game")

- **Everything on the battlefield is a toy**: 46 bad guys that waddle in two steps, ten bosses that get angry when they are nearly
  beaten, all four tower lines at every rank and all ten final forms, army guys (the dinosaurs and race cars too), and ten rooms, each
  with its own floor, road, furniture and little doorway. The game itself is untouched: same levels, same prices, same stars.
- **They act.** A gun turns to what it shoots at, a piece at a time, and jumps back when it fires; a fan spins; the mole is a molehill
  while it is under the ground; an army guy who is down stands faint on his post until he is back.
- **The menus wear the same toys.** Every level's card is a map of that very level, its own road on its own floor, with one of its bad
  guys walking it. The guide, the next-wave sign, the build menu, the badges, the powers and the star tree show the thing itself. Behind
  the fort's home stands his block castle at night (`fort`), with the toys marching up to it.
- `scripts/td-art.js` says which picture is which and paints it; `tools/fort-art.py` draws them. The battle's sheets are fetched when a
  battle opens, and are on the phone for the car like every picture. A sheet that is lost leaves the old drawing.
- **To add a bad guy**: draw it in `tools/fort-art.py`, put its name in the same place in `FOES` (td-art.js), render `td-foes`,
  `node tools/pic-stamp.js`. A test fails until every enemy in td-data.js has its picture.

## Part 56: his little books are picture books (2026-12)

- **Every page of all 102 books is a scene** (33 English, 69 Chinese, 530 pages) that shows what its words say: Dad beside his bus, the
  black cat looking up at the bird, Grandma, Josh and his sister by the fire. Before, 527 of them showed one thing.
- **Who is in them**: Josh, his mom, dad, grandma and grandpa, a boy (哥哥), a girl (姐姐), his little sister and brother, a king; whole animals
  where the games' own pictures are only a face; things to sit in and stand on; ten new places and eleven from the games. The hour and the weather
  are laid over a place, and the clouds, hearts and animals move a little (not when less motion is asked for).
- **How a page is written**: one line in `scripts/story-scenes.js` (its header says how). `node tools/pic-stamp.js` and `python3
  tools/story-ink.py` after drawing anything again.
- **A new book needs a scene for every page.** The test in site.test.js names the page that has none, or that does not show what it says.
- The next page's pictures are fetched while he reads this one; if one can never come, the page shows the single picture it always had.

## Part 57: the ground in Gobble Hole (2026-12)

- **All 72 places stand on a real floor**: grass with blades and flowers, planks, sand with ripples, snow, tiles, a carpet, moon dust, a cave
  floor with crystals. Fifty squares (`gg-*`, `tools/hole-ground.py`), each joining itself on every side, laid edge to edge. Each place starts
  its floor at its own spot and has its own broad lights and darks over it, so two places on grass do not look alike.
- **What lies on it and stands round it is made of something**: eight grey materials (`gg-stuff`: earth, cloth, water, tar, leaf, wood, rock,
  ice) that the page dyes with the colour the thing always had. Paths are earth, rugs and towels are woven, ponds and rivers and the sea have
  the net of light water has, hedges are leaves, walls are stone. Things that lie on the floor have a thin shadow; flower beds have flowers,
  shelves have packets, pebbles are round.
- Only the floor of the place he is in is held; all of them are on the phone for the car. If a floor never comes, the drawn one is there.
- **To add a floor**: a `@kind("#colour")` in the tool, its name in `FLOORS` (toys.js), an old-style entry in `GROUND_ART` for the day it is
  lost, then draw it and run `node tools/pic-stamp.js`. A test names whatever is missing.
- Memory, checked over a whole evening of play in Safari's engine: it settles at about 0.7GB and stays there (it is killed at 8).

Beside it, two checks that were missing: every word on every New Worlds level (as it opens, half way, at the party), on
Seek & Find's page and on POOPA's front page is read as painted, cards and buttons too; and every line those worlds can
say was read through once more. Nothing was wrong with either.

## Part 58: Seek & Find's worlds, and the last flat things (2026-12)

- **Every place in Seek & Find is one long 3D landscape** (`sg-<place>`, `tools/seek-ground.py`): hills with a city behind them, a pond with
  stones, reeds and lily pads, paths edged with pebbles, a road with a kerb and a crossing, a castle wall and its moat, a field in furrows,
  ice with skate marks, craters, a starry camp. It is built from the page's own list of what is where (`ground` in `seek-data.js`), so what
  swims is in the water and what drives is on the road, and moving something there and drawing the place again keeps them together.
- What the tool leaves to the page: the furniture (pictures of its own, `sk-set`) and what hangs in the air (a string, light rays, bubbles).
  The old drawing is there for the day a ground never comes, and is not seen while one is on its way.
- **To add a place**: its entry in `KIT` in the tool and in `GROUNDS` (toys.js); draw it, `node tools/pic-stamp.js`. Tests name what is missing.
- The farm's pond is the pigs' mud now: a sheep and a tree had always stood in the middle of the water, and in 3D it showed.
- **Game Night**: every die and every bingo tile is cut from one piece of ivory (`--ivory` in main.css), and the roll button is a thick one.
- **Maps**: a place's picture is a round button standing on the map, nearly twice as big. The place to tap is as big as it was.
- **New Worlds**: the song card shows the song as it will look on his squares; what he builds in Shape Builder stands in a place of its own
  (`JoshToys.backdrop`); Josh's Garden is a bed of soil in rows of ten, a sprout wherever the next flower will stand; the boulders have clean edges.
- **Bugs found by looking at every frame, not only the first**: a butterfly, the digger, the bulldozer and an egg pushed the page a few pixels
  sideways for a moment (`inside` in town-main.js holds a move on the screen); Marble Run's ramp and Little Kitchen's finished steps were
  see-through; and on his very phone each battle of Fort Josh was 11px taller than the screen, so the field could slide under a thumb.
- **New standing checks** (mobile.test.js): nothing that moves pushes the page sideways, in any game or level, on any frame; Fort Josh between
  the island and the home bar, all forty battlefields; and a robot toddler that taps, double taps and scrolls about in all ten worlds.

**And the last small things (2026-12-30).** Follow the Path runs over real grass; the Color Book's
paints are tins, seen from above; and the hand that shows him how is a picture in the Color Book and
in the puzzles too. Those two hands were the last plain emoji he could see: they come a moment after
the page, so no photograph of a page had them. A test opens every menu and a game in every world and
looks for one.
