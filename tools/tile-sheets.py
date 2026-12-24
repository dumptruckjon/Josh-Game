"""Puts the shelf pictures together: `python3 tools/tile-art.py shelves --help-me`
is in tools/tile-art.py. Each game is one line: what goes in its picture, back to
front, on a board of 100 by 100.

    truck.5@50,50,98          frame 5 of the truck sheet, its ink 98 wide or tall, in the middle
    bits.owl@…                one of tile-art.py's own small models, by name
    hbits.ghost@…             one of hole-art.py's (Gobble Hole's places)
        …f flipped  …g faint  …d its shadow shape only  …s no floor shadow  …L …R half of it
        …F the whole frame as drawn (pieces that were made to lie on each other)
        …o cut round  …q cut to a square with round corners  …*b coloured
        a fourth number turns it (degrees)
    'A'r@50,50,60             a letter, a number or a word, like a fridge magnet
    #w@50,50,80,40            a card         o.r@50,50,20   a round counter
    ~right.g@50,50,30         an arrow (left right up down turn), ~star ~rope ~road ~splat ~hands
"""
import json, math, os, re, subprocess, sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N, K = 200, 4                                       # a tile, and how much bigger it is worked on
COL = dict(r="#ef4a43", b="#3b86ef", g="#35b25f", y="#ffc21f", o="#ff8f2e", p="#8a55e0", k="#ff6fb5", t="#1fb3bd", n="#2b3a67", w="#ffffff",
           c="#bfe6ff", m="#dff7e2", l="#fff1b8", e="#e9ddff", s="#d3dbe8", a="#8a5a38", N="#25306b", K="#ffd9ea")

SHELVES = {}


def shelf(name, text):
    SHELVES[name] = [l.strip().split(None, 1) for l in text.strip().splitlines()]


shelf("numbers", """
count-feed eaters.10@42,50,94 apple.0@83,76,34
number-builder cube.4s@34,80,52 cube.2s@34,53,52 cube.0s@34,26,52 '3'r@80,52,56
skip-hop #w@18,84,30,28 #w@50,84,30,28 #w@82,84,30,28 '2'b@18,84,18 '4'r@50,84,18 '6'g@82,84,18 actors.4s@50,36,62
take-away actors.3@24,72,42 actors.3@60,78,42 actors.4sg@82,26,42 ~right.o@50,30,26,-28
which-more balloon.0s@20,30,48 balloon.0s@44,24,48 balloon.0s@30,58,48 balloon.0s@55,54,48 balloon.3s@84,58,48
coin-shop games.29@38,48,92 coins.0s@76,74,38 coins.0s@84,42,30
add-up numpals.1@20,58,52 '+'p@48,46,28 numpals.2@80,54,62
number-match '8'p@27,42,60 numpals.7@70,60,62
clock clock.0@50,50,98 ~hands.3@49,55,58
place-value units.10@18,50,94 units.10@34,50,94 units.3@52,83,28 '23'o@76,40,46
ten-frame ~frame.10@50,50,96
set-clock clock.0@42,54,86 ~hands.7@41,58,50 ~turn.o@80,26,38
make-ten ~beads.7@50,30,96 '7'b@22,78,34 '+'p@43,78,18 '3'r@62,78,34 '?'o@86,78,34
big-add units.10@12,48,80 units.10@25,48,80 units.4@40,72,32 '+'r@56,46,24 units.10@74,48,80 units.2@89,80,16
piggy-bank piggy.1@50,50,98
number-muncher croc.0@50,68,98 '9'r@84,24,42 '5'b@36,24,30
fair-share plates.0@26,72,52 plates.0@76,72,52 gncookie.0s@17,66,22 gncookie.0s@36,66,22 gncookie.0s@67,66,22 gncookie.0s@86,66,22 gncookie.0s@50,22,36
quick-peek apple.0@22,76,34 apple.0@50,80,34 apple.0@78,76,34 puff.1s@50,34,92
line-hop lily.0s@17,78,34 lily.0s@50,78,34 lily.0s@83,78,34 '5'w@17,77,16 '6'w@50,77,16 '7'w@83,77,16 actors.4s@34,34,54
nickel-trade coins.1s@28,30,52 '5'n@28,30,20 ~turn.o@74,28,36 coins.0s@14,78,26 coins.0s@33,84,26 coins.0s@52,78,26 coins.0s@71,84,26 coins.0s@89,78,24
double-up butterfly.2@50,51,98
long-short crawl.0s@14,24,24 crawl.1s@31,28,18 crawl.3s@45,29,16 crawl.0s@14,72,24 crawl.1s@31,76,18 crawl.2s@46,76,18 crawl.1s@61,76,18 crawl.2s@76,76,18 crawl.3s@89,77,15
count-down liftoff.2s@62,50,98 '3'r@18,22,28 '2'o@18,52,26 '1'g@18,80,26
seesaw seesaw.0@50,78,98 eaters.6s@22,54,46 actors.0s@82,34,32
side-count shp-tray.23s@50,54,86 '1'w@34,52,16 '2'w@66,52,16 '3'w@50,79,16
coin-mix coins.1s@36,42,64 '5¢'n@36,42,36 coins.0s@74,68,46 '1¢'w@74,68,24
ordinal-line eaters.0@17,40,56 eaters.9@50,40,60 eaters.12@84,42,52 '1st'r@17,86,26 '2nd'b@50,86,30 '3rd'g@83,86,28
about-five bits.hand@50,50,98 '5'r@44,64,24
fruit-graph foods.0s@18,82,30 foods.0s@18,54,30 foods.0s@18,26,30 foods.1s@50,84,30 apple.0s@82,82,28 apple.0s@82,54,28
full-glass glass.0s@18,60,56 glass.1s@50,60,56 glass.2s@82,60,56 ~star.y@82,16,26
partner-up actors.0@25,64,50 actors.0f@75,64,50 dotpics.4s@50,20,32
number-maker #w@44,54,80,86 ~dash.3@44,54,66 crayon.0s@76,30,50
duck-add pond.0s@50,58,99 actors.0s@30,46,32 actors.0s@66,50,32 actors.0s@50,72,32
how-tall talls.0@66,48,94 cube.0s@24,84,28 cube.2s@24,69,28 cube.4s@24,54,28 cube.6s@24,39,28 cube.8s@24,24,28
""")

shelf("letters", """
first-sound skybits.2s@34,40,66 'M'p@74,66,48
rhyme dotpics.9@28,56,54 silly-hat.0s@74,62,50 bits.note@52,20,34
build-word dotpics.9@50,28,54 #r@18,80,28,30 #y@50,80,28,30 #b@82,80,28,30 'c'w@18,80,16 'a'w@50,80,16 't'w@82,80,18
sight-word #w@50,66,96,46 'the'n@50,65,66 bits.eyes@50,24,54
digraph foods.17@50,22,40 crates.4@25,72,50 crates.5@76,72,50 'sh'n@24,77,17 'ch'n@75,77,17
letter-match 'B'b@30,46,62 'b'r@74,54,58
missing-letter #r@19,50,33,40 #w@50,50,33,40 #b@81,50,33,40 'A'w@19,50,24 '?'o@50,50,24 'C'w@81,50,24
digraph-finish foods.12s@58,38,72 'ch'o@30,76,52
letter-maker #w@44,54,80,86 ~dash.J@44,54,66 crayon.1s@76,30,50
rhyme-train loco.1@50,56,96 bits.note@82,16,28
name-spell bud-josh.2s@50,34,70 #r@14,84,23,26 #y@38,84,23,26 #g@62,84,23,26 #b@86,84,23,26 'J'w@14,84,15 'O'w@38,84,15 'S'w@62,84,15 'H'w@86,84,15
read-zap #w@50,22,72,34 'pig'n@50,23,40 eaters.12@50,68,62 ~star.y@86,54,24
read-do bud-viraj.1s@50,36,66 stops.15@50,80,62
listen-answer bits.ear@36,52,90 '?'o@80,34,48
alpha-train loco.0s@30,50,58 wagon.2@77,53,44 'A'n@77,48,25
end-sound dotpics.9@50,30,56 'ca'c@28,80,40 't'r@70,78,40
vowel-pick silly-hat.0s@50,28,60 'h'n@17,78,32 #l@50,78,30,34 '?'o@50,78,24 't'n@83,78,32
word-family families.0@50,50,98 'at'r@49,73,30
letter-pairs #w@30,46,46,62,-8 #w@72,56,46,62,8 'A'k@30,46,32,-8 'a'k@72,56,28,8
sentence-build #y@38,20,58,26 #r@58,50,62,26 #b@44,80,70,26 'The'n@38,20,34 'big'w@58,49,32 'dog'w@44,79,36
silly-match pup-gold.1@50,60,80 silly-specs.2s@49,45,34 silly-hat.0s@48,17,40
abc-dots ~dots.ABCDE@46,54,84 crayon.2s@80,26,46
build-word-4 actors.3@50,30,56 #g@14,82,23,28 #r@38,82,23,28 #y@62,82,23,28 #b@86,82,23,28 'f'w@14,82,16 'r'w@38,82,13 'o'w@62,82,13 'g'w@86,82,15
little-letters #w@44,54,80,86 ~dash.h@44,54,66 crayon.3s@76,30,50
word-pairs #w@30,44,48,60,-8 #w@72,58,48,60,8 'go'g@30,44,34,-8 'go'g@72,58,34,8
rhyme-pairs #w@27,56,46,64,-7 #w@74,56,46,64,7 actors.5s@27,56,38 spots.0s@74,56,42 bits.note@50,16,28
name-hunt hunt.0s@16,34,52 hunt.1s@39,62,52 hunt.2s@62,34,52 hunt.3s@85,62,52 'J'n@16,29,18 'O'n@39,57,18 'S'n@62,29,18 'H'n@85,57,18
drum-parts drum.1@50,54,98
robot-talk robot.1@50,50,98
word-glue gtools.3s@24,50,48 '+'p@50,50,20 blooms.3@78,50,62
blend-sort dotpics.2s@50,24,46 crates.3@20,74,40 crates.1@50,76,40 crates.0@81,74,40 'st'n@19,78,13 'sn'n@49,80,15 'fr'n@80,78,12
""")

shelf("thinking", """
odd-one-out apple.0@27,27,44 apple.0@73,27,44 apple.0@27,74,44 apple.1@73,74,44 ~ring.o@73,74,52
what-next o.r@16,34,27 o.b@44,34,27 o.r@72,34,27 o.b@30,72,27 #l@64,72,34,34 '?'o@64,72,24 ~right.g@90,34,16
shadow-match dotpics.10s@28,50,84 dotpics.10d@74,50,84
order-size skybits.0s@14,72,24 skybits.0s@40,62,40 skybits.0s@76,46,60
memory cardback.0q@28,50,46,-8 #w@72,52,48,62,8 dotpics.4s@72,52,38,8
order-num #r@17,80,29,30 #y@50,62,29,66 #b@83,46,29,98 '1'w@17,80,18 '2'w@50,46,18 '3'w@83,16,18
spot-diff eaters.9@22,50,58 ~right.o@50,44,24 eaters.0@78,52,54
who-is-it heroes.1sg@20,56,52 heroes.2sg@80,56,52 heroes.3@48,54,84 balloon.0s@80,26,44
birds-eye bits.eyes@50,17,46 ~down.o@50,44,18 isocube.1s@30,74,40 isocube.1s@70,74,40 isocube.1s@50,84,40
story-order egg.0@17,46,38 egg.3@50,44,40 egg.4@83,46,40 '1'r@17,82,20 '2'o@50,82,20 '3'g@83,82,20
picture-squares ~grid.2@50,50,96 homecar.0s@27,27,34 skybits.0s@73,27,34 skybits.0s@27,73,34 '?'o@73,73,26
piece-fit blocks.3@50,32,74 dotpics.2s@50,80,40
who-hid actors.3@50,72,58 puff.0s@50,36,94
copy-beat drum.0@27,66,50 drum.2@74,66,50 drum.5@50,40,62
opposites gtools.3s@27,34,52 worries.0s@72,68,56
pattern-fix dotpics.2s@14,38,28 dotpics.4s@38,38,26 #l@62,38,24,26 '?'o@62,38,18 dotpics.4s@87,38,26 dotpics.2s@26,74,28 dotpics.4s@50,74,26 dotpics.2s@74,74,28
little-matrix ~grid.2@50,50,96 o.y@27,27,34 o.g@73,27,34 o.y@27,73,17 '?'o@73,73,26
left-right bits.point@28,34,54 bits.pointf@72,68,54
block-count isocube.0s@50,30,46 isocube.0s@28,68,46 isocube.0s@72,68,46 '3'r@50,52,28
turn-match dotpics.0s@25,48,76 dotpics.0s@68,66,58,90 ~turn.o@62,20,28
copy-grid lamp.1s@20,20,32 lamp.0s@50,20,32 lamp.1s@80,20,32 lamp.0s@20,50,32 lamp.1s@50,50,32 lamp.0s@80,50,32 lamp.1s@20,80,32 lamp.0s@50,80,32 lamp.1s@80,80,32
mirror-half flutter.1sL@50,50,96 flutter.1sgR@50,50,96
peek-copy bits.eyes@50,24,58 lamp.3s@18,72,32 lamp.0s@50,72,32 lamp.3s@82,72,32
fits-inside finds.0@46,32,58 parcel.1@52,70,84
which-path ~rope.o@50,56,78 spider.0@20,74,38 house.0@77,28,44
curtain-peek curtain.2@50,50,98
whats-missing fixit.5@46,66,72 '?'r@46,20,38
drive-home roads.1@50,50,99 homecar.0s@34,82,36
goes-with eaters.9@27,54,72 dotpics.4s@55,24,24 carrot.2@80,58,52
color-number #r@30,30,42,42 #b@72,30,42,42 #y@30,72,42,42 #g@72,72,42,42 '1'w@30,30,24 '2'w@72,30,24 '3'w@30,72,24 '4'w@72,72,24 crayon.4s@60,52,56
""")

shelf("find", """
find-hero heroes.1sg@16,60,40 heroes.2sg@86,60,40 bits.glass@54,52,92 heroes.0s@45,38,48
find-crowd actors.3@27,27,44 actors.3@73,27,44 actors.0@27,74,44 actors.3@73,74,44
find-count flutter.1s@24,28,42 flutter.3s@70,22,38 flutter.5s@34,72,40 '3'r@78,68,48
dot-dot ~dots.12345@46,54,84 crayon.0s@80,26,46
rescue pack.1s@20,36,46 pack.4s@80,36,46 pack.0@50,62,72
web-reveal #p@50,50,98,98 pup-spot.4s@50,55,64 web.0s@50,50,92
big-red-one shp-tray.1s@36,40,66 shp-tray.1s@82,24,26 shp-tray.3s@80,66,32 shp-tray.20s@50,86,28
find-twins actors.6sg@50,22,34 actors.5s@24,60,46 actors.5s@76,60,46
i-spy bits.eyes@50,20,48 dotpics.9@20,68,40 pup-gold.0@50,68,54 eaters.9@81,66,54
letter-hunt hunt.2s@28,44,74 'A'n@28,36,28 hunt.0s@70,60,66 'B'n@70,53,24
number-hunt hunt.3s@30,60,66 '3'n@30,53,24 hunt.1s@72,44,74 '7'n@72,36,28
star-search #N@50,50,98,98 skybits.2s@24,28,34 skybits.1s@58,58,62 skybits.0s@82,20,22
whose-tracks bits.paw@24,78,36,30 bits.paw@50,50,36,18 bits.paw@78,22,36,34 '?'r@20,26,34
more-in-scene pond.0s@50,56,99 actors.6s@28,46,26 actors.6s@54,42,26 actors.6s@42,66,26 actors.0s@74,58,30
clue-hunt bits.glass@54,54,94 bugs.2s@45,42,44
match-all bits.sock@26,46,60 bits.sock@71,54,60
category-count #m@50,50,98,98 stops.12s@28,30,46 stops.13s@72,30,42 eaters.12s@32,74,44 '3'r@74,74,38
smallest-hunt finds.2@38,40,76 finds.2@82,82,20 ~ring.r@82,81,32
sandwich-shop bits.sandwich@50,50,96
treasure-map bits.map@50,52,99
fix-toys homecar.0sL@40,50,84 homecar.0sR@60,50,84
shape-spy bits.eyes@50,20,48 shp-tray.10s@20,70,34 shp-tray.21s@52,70,36 shp-tray.3s@83,70,32
hide-seek eaters.9s@50,34,64 bush.0@50,68,96
dino-dig finds.1@62,44,72 gtools.0s@18,58,62
home-hunt fixit.4@44,46,84 bits.glass@76,72,48
""")

shelf("science", """
science-sort pup-gold.0@32,50,84 rocks.0@79,74,42 '?'o@79,30,34
color-sort apple.0@25,24,40 eaters.6s@75,24,44 crates.0@25,72,50 crates.1@76,72,50
law-sort bits.plane@50,20,54 homecar.0@25,68,48 actors.6s@76,70,46
day-night #c@27,50,48,96 #N@74,50,48,96 gtools.3s@27,46,44 skybits.2s@74,46,40
hot-cold foods.10@28,58,58 foods.15@78,50,72
magnet-magic bits.magnet@50,50,98
blue-planet stops.4@36,38,72 eaters.6s@72,74,52
plant-animal blooms.4@26,50,86 eaters.9@74,52,80
night-friends #N@50,50,98,98 skybits.2s@78,24,30 bits.owls@44,56,78
fast-slow kart.0@50,28,82 finds.3@50,76,56
solid-match solids.1s@33,36,62 solids.0s@71,68,54
landform-maker landform.1o@50,50,96
plane-shape shp-tray.20s@26,42,50 ~right.g@52,78,24 pizza.1s@76,46,48
continent-home talls.0@28,48,92 home.9@72,64,56
continent-match home.9@46,56,86 bits.pin@72,28,48
color-mix paints.0@24,28,48 paints.1@76,28,48 mixbowl.5@50,74,72
sink-float actors.0s@36,18,32 tank.0@50,60,96 rocks.0s@66,74,18
mama-baby actors.0@36,42,72 actors.0@78,76,34 actors.0@50,82,28
animal-sounds #m@50,50,98,98 stops.12s@38,60,62 ~say.w@68,24,54 'Moo'r@68,22,36
who-eats eaters.4@36,50,88 foods.1@80,72,40
body-parts simon.1@50,50,98
five-senses bits.eyes@50,20,54 bits.ear@25,68,56 bits.hand@75,68,58
weather-clues worries.2s@50,26,72 bits.umbrella@50,68,64
who-lives-here bits.hive@42,56,84 actors.5s@82,26,36
helper-tools bits.helmet@44,38,76 bits.hammer@74,70,50
plant-care flower.4@62,56,84 gtools.2@24,28,48
life-cycle bugs.0@30,76,54 ~turn.o@24,30,34 flutter.3s@72,36,56
animal-coats pack.3s@50,28,56 band.4@24,72,50 actors.6s@75,74,48
food-from #m@50,50,98,98 stops.12s@36,40,58 foods.4s@74,64,56
""")

shelf("play", """
animals eaters.3@28,50,86 eaters.9@74,54,80
bubbles bubble.0s@34,58,64 bubble.0s@76,28,42 bubble.0s@78,76,28
peekaboo door.3s@50,50,98 eaters.9s@60,66,60
balloon balloon.1s@62,42,82 pump.0@22,70,54
music-pad bells.1@26,64,52 bells.5@50,34,56 bells.9@76,66,50
grow numpals.0@14,80,24 numpals.3@42,68,40 numpals.9@77,48,66
thwip-web #p@50,50,98,98 web.0s@64,46,68 bugs.1s@66,58,46 heroes.2s@24,54,72
thwip-villains baddies.1@50,50,96
dress-me bud-raegar.2s@44,58,82 silly-hat.2s@44,28,50 bits.umbrella@84,34,46
seasons seasons.0s@26,26,48 seasons.1s@75,26,48 seasons.2s@26,75,48 seasons.3s@75,75,48
fireworks #N@50,50,98,98 hunt.5s@30,34,50 hunt.6s@74,28,40 hunt.4s@62,70,52
silly-face silly-face.1sF@50,54,104 silly-hat.0sF@50,54,104 silly-specs.2sF@50,54,104
web-swing towers.1@17,56,80 towers.4@84,62,70 ~thread@50,16,60 heroes.0s@50,50,58
birthday-cake cake.5@50,50,98
hatch-egg egg.3@50,50,98
paint-splat ~splat.b@32,36,56 ~splat.r@72,42,46 ~splat.y@48,74,52
car-wash car-red.1@50,54,99
dump-truck truck.5@50,52,99
puppy-love pup-grey.5@50,54,90 dotpics.4s@84,20,28
buddy-bounce tramp.1@50,78,84 bud-red.1s@50,34,66
""")

shelf("friends", """
breathe bud-star.1@50,50,96
certificate bits.trophy@50,50,98
trace-path #m@50,50,98,98 ~road@50,50,88 homecar.0s@28,24,32 house.0s@74,76,34
team-hop ~up.o@30,16,18 ~up.o@72,16,18 bud-josh.1@30,60,76 bud-viraj.1@72,60,76
team-build cube.0s@50,84,38 cube.2s@50,64,38 cube.4s@50,44,38 cube.6s@50,24,38 bud-josh.2s@16,72,36 bud-river.2s@84,72,36
team-count '2'r@18,30,36 '4'b@50,24,36 '6'g@82,30,36 bud-josh.2s@28,74,46 bud-raegar.2s@72,74,46
team-rocket liftoff.1s@50,46,92 bud-josh.2s@16,74,38 bud-river.2s@84,74,38
team-sound-hunt bits.ear@50,34,66 bud-josh.2s@24,76,44 bud-viraj.2s@76,76,44
memory-together cardback.0q@28,30,48,-7 cardback.0q@72,30,48,7 bud-josh.2s@28,76,44 bud-river.2s@72,76,44
team-treasure chest.6@50,48,92 bud-josh.2s@18,82,34 bud-raegar.2s@82,82,34
team-bridge bridge.6s@50,72,99 bud-josh.0s@22,38,46 bud-viraj.0s@78,38,46
friend-race kart.0@42,30,76 kart.1@56,74,76 bits.flag@84,24,42
feelings silly-face.4@28,32,50 silly-face.3@73,32,50 worries.0s@50,76,56
kind-helpers bud-river.0@26,62,72 bud-raegar.0f@74,62,72 dotpics.4s@50,22,38
day-train loco.0s@30,50,58 wagon.0@77,53,44 'Sun'w@77,48,30
team-story flower.0s@20,40,34 flower.4s@50,36,42 flower.6s@80,32,50 '1'r@20,82,20 '2'o@50,82,20 '3'g@80,82,20
garden blooms.1@24,58,72 blooms.4@76,58,72 blooms.2@50,52,84
team-house cottage.4@50,50,99
world-hello home.9@70,58,62 bud-viraj.0@28,52,86
team-pizza pizza.0sF@50,50,112 pizza.1sF@50,50,112 pizza.2sF@50,50,112 pizza.3sF@50,50,112 pizza.4sF@50,50,112 pizza.5sF@50,50,112 pizza.6sF@50,50,112
grandma-helper family.2s@44,46,86 bits.lantern@84,66,52
month-train loco.0s@30,50,58 wagon.4@77,53,44 stops.3s@77,48,27
set-table setting.0s@50,52,58 setting.2s@13,52,62 setting.3s@87,52,62
dress-order bits.sock@29,38,56 ~right.o@56,34,24 bits.shoe@70,72,58
team-puzzle bits.piece*r@32,36,58 bits.piece*b@70,66,58
team-song bells.5@28,34,50 bits.note@74,28,44 bud-josh.2s@24,80,36 bud-river.2s@76,78,40
team-balance scale.0@50,60,78 scale.1s@50,25,88 scale.2s@20,46,38 scale.2s@80,46,38 scale.3s@20,50,20 scale.3s@80,50,20
team-copy lamp.2s@28,28,44 lamp.2s@72,28,44 bud-josh.2s@28,76,44 bud-river.2s@72,76,44
worry-box worrybox.2@50,66,74 worries.0s@50,22,52
thank-you dotpics.4s@50,48,96
tidy-up homes.1@50,52,94
story-dice die.0@24,34,46 die.1@74,40,46 die.2@46,76,46 stops.1s@20,36,24 bugs.2s@70,42,24 dotpics.10s@42,78,28
tic-tac-toe ~grid.3@50,50,96 'X'r@19,19,20 'O'b@50,19,20 'O'b@19,50,20 'X'r@50,50,20 'X'r@81,81,20
""")

shelf("world", """
wa-wonders stops.4@42,40,82 apple.0@80,76,38
china-trip bits.panda@50,50,98
wa-animals bits.orca@50,50,99
wa-map ~map.WA_MAP@50,50,96 stops.4s@72,68,44
world-fly home.9@44,58,82 bits.plane@70,24,54
animal-safari talls.0@28,48,96 bits.elephant@70,60,66
ocean-map ~map.OCEAN_MAP@50,50,96 eaters.6s@52,60,58
europe-map ~map.EUROPE_MAP@50,50,96 bits.eiffels@46,54,72
south-america-map ~map.SOUTH_AMERICA_MAP@50,50,96 bits.parrots@66,62,58
asia-map ~map.ASIA_MAP@50,50,96 bits.pagodas@54,58,66
africa-map ~map.AFRICA_MAP@50,50,96 talls.0s@64,54,80
north-america-map ~map.NORTH_AMERICA_MAP@50,50,96 bits.leafs@52,54,62
india-map ~map.INDIA_MAP@50,50,96 bits.elephants@50,58,62
australia-map ~map.AUSTRALIA_MAP@50,50,96 games.10s@50,54,70
usa-map ~map.USA_MAP@50,50,96 bits.libertys@60,56,76
china-map ~map.CHINA_MAP@50,50,96 bits.walls@50,62,84
flag-friends bits.flags@50,50,99
where-world home.9@42,56,84 bits.pin@74,30,50
""")

shelf("huali", """
hl-tile-pair bits.tile-zhong@30,46,72 bits.tile-zhong@70,56,72
hl-tile-memory bits.tile-back@28,50,72 bits.tile-fa@72,50,72
hl-tile-run bits.tile-bamboo@24,42,58 bits.tile-wan@78,42,58 #l@50,66,28,42 '?'r@50,66,30
hl-tile-odd bits.tile-dots@27,28,48 bits.tile-dots@73,28,48 bits.tile-dots@27,76,48 bits.tile-fa@73,76,48
hl-tile-count bits.tile-dots@36,48,86 '5'r@82,60,42
hl-tile-peek bits.eyes@50,18,46 bits.tile-wan@50,64,66
hl-poem bits.scroll@50,50,98 '诗'n@49,52,34
hl-idiom ~grid.2@50,46,90 '一'n@28,24,24 '心'n@72,24,30 '一'n@28,68,24 '?'r@72,68,24 bits.brush@84,82,34
hl-anton '大'r@32,36,62 '小'b@76,72,40
hl-mw actors.6s@66,34,54 '条'g@32,70,48 '?'o@80,76,30
hl-fu-hunt #r@50,50,68,68,45 '福'y@50,50,60
hl-char-odd ~grid.2@50,50,96 '大'n@27,27,30 '大'n@73,27,30 '太'r@27,73,30 '大'n@73,73,30
hl-memory #r@29,46,46,64,-8 #w@72,54,46,64,8 '福'y@29,46,28,-8 bits.lanterns@72,54,48,8
hl-changed foods.17@26,44,54 ~turn.o@52,22,28 bits.teapot@74,66,54
hl-menu bits.bowl@34,42,66 bits.steamer@70,72,56
hl-seq-order bits.tile-back@20,56,44 bits.teapot@52,50,40 bits.lantern@84,48,48 '1'r@20,88,17 '2'o@52,88,17 '3'g@84,88,17
hl-market bits.basket@50,50,98
hl-change bits.money@50,50,98
hl-sudoku ~grid.4@50,50,96 '1'r@15,15,13 '3'b@62,15,13 '4'n@38,38,13 '2'g@85,38,13 '2'g@15,62,13 '?'o@62,62,13 '3'b@38,85,13 '1'r@85,85,13
hl-compare '9'r@26,50,54 '>'o@54,50,26 '6'b@80,54,42
hl-who-hid bits.koi@50,72,50 puff.0s@50,36,94
hl-echo drum.0@27,66,50 drum.2@74,66,50 drum.1@50,38,64
hl-bigadd bits.abacus@50,38,84 '+'r@50,84,26
hl-missing '3'b@22,34,40 '+'p@50,34,22 #l@78,34,34,40 '?'o@78,34,26 '='n@30,80,22 '8'g@66,78,38
hl-zodiac-order gnmaze.2@20,32,36 stops.12s@54,30,38 eaters.9@86,36,46 '鼠'n@18,78,28 '牛'n@52,78,28 '兔'n@84,78,28
hl-festival bits.lantern@34,46,86 bits.envelope@74,58,64
hl-regional bits.steamer@50,54,98
hl-season seasons.1s@26,26,48 seasons.2s@75,26,48 seasons.3s@26,75,48 seasons.0s@75,75,48
hl-mask-pair bits.mask@30,46,72 bits.mask@72,56,72
hl-riddle bits.lantern@40,50,94 '?'g@80,34,44
hl-lantern #N@50,50,98,98 bits.lantern@28,40,62 bits.lantern@72,40,62 bits.lantern@50,64,62
hl-koi pond.0s@50,54,99 bits.kois@34,42,40 bits.kois@64,48,40 bits.kois@44,68,40
hl-panda bits.glass@56,54,94 bits.pandas@47,42,48
hl-hunt-two bits.eyes@50,20,46 foods.17@24,70,44 foods.0@52,72,40 foods.11@80,72,40
hl-diff #w@50,26,94,46 #w@50,76,94,46 bits.lanterns@24,26,36 bits.teapots@54,28,34 blooms.4s@82,26,38 bits.lanterns@24,76,36 bits.teapots@54,78,34 ~ring.r@82,76,28
hl-breathe bits.lotus@50,54,98
hl-guzheng bits.zither@50,62,98 bits.note@78,22,38
hl-moon #N@50,50,98,98 skybits.2s@24,34,34 bits.moon@64,56,58
hl-fu-trace #r@42,54,80,84 '福'y@42,54,58 bits.brush@78,40,64
hl-tea bits.teapot@50,50,98
""")

# 华丽's home: any game, her book, and her seven shelves.
shelf("huali-home", """
hl-any gndie.0@34,60,56 bits.lotuss@72,34,48 bits.koi@72,78,42
hl-book bits.lanterns@50,50,98
hlc-tiles bits.tile-zhong@32,44,72 bits.tile-dots@70,58,72
hlc-words bits.scroll@42,50,92 '诗'n@41,52,32 bits.brush@80,60,58
hlc-memory home.5@50,50,96
hlc-math bits.abacus@50,50,96
hlc-culture bits.mask@36,48,80 bits.envelope@76,64,56
hlc-eyes bits.glass@54,54,94 bits.eyes@45,42,46
hlc-calm bits.teapot@52,64,78 bits.lotuss@50,22,42
""")

# The round buttons every world shares.
shelf("bar", """
bar-home fixit.4@50,48,94
bar-again bits.ear@50,50,92
bar-on bits.sound@50,50,94
bar-off bits.mute@50,50,94
bar-out door.0s@50,50,96
bar-cards #w@34,48,50,66,-8 #w@66,54,50,66,8 'A'r@34,48,32,-8 '字'b@66,54,32,8
""")

# Gobble Hole (hole-data.js): a door for each place, a sheet a land; then a bigger one for each land.
shelf("hole-town", """
g-toyroom hbits.teddy@50,50,96
g-picnic games.12@50,52,94
g-farm hbits.tractor@50,50,98
g-build digger.2@50,52,98
g-town hbits.signal@28,50,96 homecar.0@66,70,66
g-sports hbits.ball@50,50,88
g-bath hbits.tub@50,50,98
g-kitchen foods.18s@38,42,76 foods.7@64,76,66
g-firestation hbits.firetruck@50,50,98
g-garden carrot.0@32,70,60 carrot.2@66,44,86
g-playground hbits.slide@50,50,98
g-racetrack bits.flag@28,36,70 kart.0@54,70,90
""")

shelf("hole-shore", """
g-party cake.6@50,50,98
g-beach stops.3@50,50,98
g-volcano hbits.volcano@50,50,96
g-snow games.6@50,50,96
g-airport bits.plane@50,50,98
g-market hbits.cart@50,50,96
g-sea baddies.4s@58,62,72 actors.6s@26,26,44
g-waterpark pond.0@50,72,98 hbits.slide@42,42,76 actors.0s@76,70,34
g-harbour hbits.anchor@50,50,94
g-mountain stops.4@50,50,98
g-hotel hbits.hotel@50,50,96
g-islands hbits.palm@50,50,98
""")

shelf("hole-wild", """
g-maze hbits.hedge@50,50,98
g-cave hbits.crystals@50,50,98
g-castle front.2@50,50,96
g-factory stops.6@46,42,90 robot.0s@76,70,54
g-jungle eaters.3@62,58,78 bits.parrot@24,34,54
g-pirate chest.6@50,54,94
g-desert hbits.cactus@50,50,96
g-camp stops.11@50,50,98
g-dino finds.1@50,50,94
g-mine hbits.minecart@50,50,96
g-forest hbits.toadstool@50,50,98
g-temple hbits.temple@50,50,96
""")

shelf("hole-crazy", """
g-space skybits.6s@76,30,46 talls.3@42,50,96
g-circus hbits.bigtop@50,50,98
g-cloud games.2@50,50,98
g-themepark stops.10@50,50,98
g-candy games.29@50,50,96
g-music drum.1@44,64,82 bits.note@78,28,46
g-pinball hbits.joystick@50,50,96
g-moon bits.moon@44,54,82 skybits.5s@72,26,54
g-trainland loco.1@50,50,98
g-numbers home.3@50,50,96
g-chocolate foods.16@42,48,84 gncookie.0s@76,74,44
g-beanstalk hbits.beanstalk@50,50,98
""")

shelf("hole-hero", """
g-webcity stops.9s@44,44,88 bud-red.1@74,66,62
g-web web.0@50,50,98 balloon.0s@50,56,66
g-lab robot.2@66,54,86 hbits.flask@26,62,68
g-treats hbits.ghost@40,46,88 hbits.candy@74,72,56
g-pumpkins hbits.jacko@50,50,94
g-haunted hbits.manor@50,50,98
g-hospital hbits.hospital@50,50,98
g-police hbits.police@50,50,98
g-lifeguard hbits.ring@50,50,94
g-rescue hbits.copter@50,50,98
g-towyard hbits.tow@50,50,98
g-boats hbits.boat@50,50,98
""")

shelf("hole-lantern", """
g-newyear bits.lantern@36,46,86 bits.envelope@74,64,60
g-dumplings bits.steamer@50,50,96
g-courtyard bits.tile-zhong@34,48,80 bits.tile-dots@68,58,74
g-pandas bits.panda@50,50,94
g-teahills bits.teapot@50,54,98
g-watertown hbits.sampan@50,50,98
g-moongarden bits.moon@42,40,76 bits.lotus@62,74,70
g-monkeys eaters.3@38,48,86 hbits.peach@76,68,52
g-desk bits.scroll@46,46,86 bits.brush@70,62,66
g-icecity hbits.icecastle@46,52,94 hbits.snowflake@84,20,32
g-kungfu hbits.gong@50,50,96
g-greatwall bits.wall@50,50,98
""")

# Seek & Find (seek-data.js PLACES): a door for each picture.
shelf("seek", """
s-park spots.0@40,46,88 spots.10@72,76,50
s-beach stops.3@50,50,98
s-farm stops.7@44,42,86 stops.12s@77,73,46
s-town stops.9@42,42,84 homecar.0@68,79,54
s-zoo talls.0@80,46,88 bits.elephant@40,56,80
s-space dotpics.10@36,54,90 skybits.6s@73,28,54
s-sea games.41@50,50,98
s-snow games.6@50,50,96
s-party balloon.3s@17,32,58 balloon.6s@83,32,58 cake.6@50,62,84
s-dino finds.0@50,50,98
s-market games.12@50,52,94
s-toys hbits.teddy@38,46,88 home.3@76,76,46
s-camp stops.11@50,50,98
s-castle front.2@50,50,96
s-bugs flutter.3s@66,30,62 bugs.2@36,68,62
s-airport bits.plane@50,50,98
s-building mixer.0@50,52,98
s-trains loco.1@50,50,98
""")

# Word Cards' menu (wordcards.html): what each button opens, as a picture, since the
# boy who presses it reads the pictures first. Its order is TILES.cards in toys.js.
shelf("cards", """
w-first pup-gold.0s@50,30,60 #r@18,81,29,32 #y@50,81,29,32 #b@82,81,29,32 'd'w@18,81,20 'o'n@50,81,16 'g'w@82,81,19
w-families families.1@50,50,98 'an'b@49,73,30
w-teams hbits.boat@50,34,72 'sh'p@50,82,46
w-sight #w@50,68,96,46 'the'n@50,67,66 bits.eyes@50,24,54
w-hear bits.ear@27,50,72 #w@75,21,48,27 #y@75,52,48,27 #w@75,83,48,27 'hat'n@75,21,26 'cat'n@75,52,24 'car'n@75,83,24
w-pile #y@36,52,52,72,-8 'was'n@36,52,34,-8 ~turn.o@79,30,40
w-stories hbits.storybook@50,50,98
w-sent #y@30,20,56,29 #r@66,51,58,29 #b@40,82,60,29 'Mom'n@30,20,38 'has'w@66,51,34 'jam'w@40,82,36
w-hanzi #r@33,48,54,72,-8 #y@68,54,54,72,8 '中'w@33,48,36,-8 '文'n@68,54,38,8
w-today hbits.sunny@50,50,98
w-todaywrite hbits.sunny@30,30,56 #w@58,62,62,64 '天'r@58,62,44 crayon.1s@84,42,40
w-hzstories hbits.storybook@50,64,94 '书'r@50,20,34
w-hzsent #r@20,50,34,46 #w@50,50,24,46 #y@80,50,34,46 '我'w@20,50,24 '爱'r@50,50,21 '你'n@80,50,24
w-hzhear bits.ear@27,50,72 #r@75,21,42,28 #y@75,52,42,28 #r@75,83,42,28 '山'w@75,21,19 '水'n@75,52,19 '火'w@75,83,19
w-write #w@42,54,78,86 '大'n@42,54,56 bits.brushs@78,36,64
w-match #r@30,38,50,58,-6 '鱼'w@30,38,38,-6 bits.koi@68,70,60
w-new ~star.y@50,50,99 '新'r@50,54,40
w-hzpile #r@36,52,52,72,-8 '练'w@36,52,36,-8 ~turn.o@79,30,40
w-all #y@25,58,36,50,-12 #c@75,58,36,50,12 #w@50,46,42,58 apple.0s@25,58,25,-12 kart.0s@76,58,29,12 pup-gold.0s@50,46,38
j-units '1'r@24,36,46 '2'b@60,30,46 '3'g@46,74,46
j-teams 'sh'p@36,32,62 'ck'o@62,72,62
c-animals bits.elephant@38,44,72 pup-gold.0s@76,68,50
c-food apple.0@30,38,54 pizza.1s@68,64,62
c-colors crayon.0s@30,46,62 crayon.1s@50,50,62 crayon.2s@70,54,62
c-numbers numpals.2@50,50,96
c-body bits.hand@36,46,74 bits.eyes@74,76,46
c-home house.0@50,50,96
c-nature appletree.0@50,50,98
c-vehicles car-red.4s@46,30,86 hbits.boat@62,74,54
c-verbs bud-raegar.1@50,50,98
c-describe bits.elephant@38,44,84 bugs.2@84,82,26
c-people bud-river.0s@30,50,78 bud-viraj.0s@70,50,78
c-clothes silly-hat.1s@50,22,46 bits.sock@28,66,52 bits.shoe@70,72,56
c-play hbits.teddy@38,48,82 hbits.ball@78,76,44
c-magic robot.0@32,54,72 hbits.ghost@74,42,56
""")
SIZES = {"lands": 360, "seek": 260, "cards": 240}               # a bigger door wants a bigger picture
shelf("lands", """
gl-town talls.1@17,48,66 talls.2@52,44,86 homecar.0@76,78,46
gl-shore hbits.palm@40,46,86 hbits.boat@72,78,54
gl-wild hbits.volcano@58,40,78 finds.1@28,66,62 hbits.toadstool@80,82,34
gl-crazy talls.3@82,34,60 hbits.bigtop@42,54,84 games.29@84,80,38
gl-hero stops.9s@50,36,72 bud-blue.1@72,68,58 bud-red.1@32,66,62
gl-lantern bits.pagoda@54,48,94 bits.lantern@17,34,46 bits.panda@82,76,44
""")


# ---------------------------------------------------------------- drawing
def rgb(c):
    c = COL.get(c, c)
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


class Kit:
    def __init__(self, bits, fonts, maps):
        self.S = json.loads(subprocess.check_output(["node", "-e", "console.log(JSON.stringify(require('./scripts/toys.js').SHEETS))"], cwd=ROOT))
        self.bits = {}                              # the small models that only live here, by name
        for sheet, tool in (("bits", "tile-art.py"), ("hbits", "hole-art.py")):
            src = open(os.path.join(ROOT, "tools", tool)).read()
            names = re.search(r"BITS = \((.*?)\)\.split", src, re.S).group(1).replace('"', "").split()
            self.bits[sheet] = {n: i for i, n in enumerate(names)}
            p = os.path.join(bits, sheet + ".webp")
            self.S[sheet] = dict(cols=10, n=len(names), path=p if os.path.exists(p) else os.path.join(bits, sheet + ".png"))
        self.fonts, self.maps, self.im, self.fr = fonts, maps, {}, {}

    def frame(self, name, k):
        s = self.S[name]
        if name not in self.im:
            self.im[name] = Image.open(s.get("path") or os.path.join(ROOT, "assets/toys/%s.webp" % name)).convert("RGBA")
        im = self.im[name]
        rows = -(-s["n"] // s["cols"])
        w, h = im.width // s["cols"], im.height // rows
        if (name, k) not in self.fr:
            assert 0 <= k < s["n"], (name, k)
            f = im.crop((k % s["cols"] * w, k // s["cols"] * h, (k % s["cols"] + 1) * w, (k // s["cols"] + 1) * h))
            ink = f.getchannel("A").point(lambda a: 255 if a > 200 else 0).filter(ImageFilter.MinFilter(3)).getbbox() or (0, 0, w, h)
            self.fr[name, k] = f, ink
        return self.fr[name, k]


def slide(m, dx, dy):
    """A mask, moved. (ImageChops.offset wraps: what leaves at the bottom comes back in at the top.)"""
    o = Image.new("L", m.size)
    o.paste(m, (dx, dy))
    return o


def flat_shadow(f):
    """What is left when the soft shadow on the floor is taken away."""
    r, g, b, a = f.split()
    lum = Image.merge("RGB", (r, g, b)).convert("L")
    grey = ImageChops.subtract(ImageChops.lighter(ImageChops.lighter(r, g), b), ImageChops.darker(ImageChops.darker(r, g), b)).point(lambda v: 255 if v < 26 else 0)
    soft = a.point(lambda v: 255 if v < 215 else 0)
    dark = lum.point(lambda v: 255 if v < 120 else 0)
    kill = ImageChops.multiply(ImageChops.multiply(grey, soft), dark)
    f = f.copy()
    f.putalpha(ImageChops.subtract(a, kill))
    return f


class Tile:
    def __init__(self, kit, n=N):
        self.kit, self.R = kit, n * K
        self.im = Image.new("RGBA", (self.R, self.R))

    def u(self, v):
        return v * self.R / 100

    def put(self, layer, x=0, y=0):
        full = Image.new("RGBA", self.im.size)
        full.paste(layer, (round(x), round(y)))
        self.im = Image.alpha_composite(self.im, full)

    def drop(self, mask, dx=1.2, dy=1.8, blur=1.4, a=.26):
        """A soft shadow under anything that is not a render."""
        sh = Image.new("RGBA", self.im.size, (30, 40, 80, 0))
        m = slide(mask, round(self.u(dx)), round(self.u(dy))).filter(ImageFilter.GaussianBlur(self.u(blur))).point(lambda v: round(v * a))
        sh.putalpha(m)
        self.im = Image.alpha_composite(self.im, sh)

    def solid(self, mask, c, deep=2.2, shade=.34, gloss=True):
        """A thing of coloured plastic in the shape of `mask`: a side, a face, a shine."""
        c = rgb(c)
        self.drop(mask)
        side = Image.new("RGBA", self.im.size, mix(c, (20, 24, 60), shade) + (0,))
        m = Image.new("L", self.im.size)
        n = max(1, round(self.u(deep)))
        for k in range(1, n + 1, max(1, n // 12)):
            m = ImageChops.lighter(m, slide(mask, round(k * .45), k))
        side.putalpha(m)
        self.im = Image.alpha_composite(self.im, side)
        b = mask.getbbox() or (0, 0, 1, 1)
        g = Image.linear_gradient("L").resize((self.R, max(1, b[3] - b[1])))
        top, low = mix(c, (255, 255, 255), .2), mix(c, (20, 24, 60), .07)
        f = Image.new("RGBA", self.im.size)
        f.paste(Image.composite(Image.new("RGB", g.size, low), Image.new("RGB", g.size, top), g), (0, b[1]))
        f.putalpha(mask)
        self.im = Image.alpha_composite(self.im, f)
        if gloss:
            e = round(self.u(.9))
            edge = ImageChops.subtract(mask, slide(mask, e, e)).filter(ImageFilter.GaussianBlur(self.u(.3)))
            hi = Image.new("RGBA", self.im.size, (255, 255, 255, 0))
            hi.putalpha(ImageChops.multiply(edge, mask).point(lambda v: round(v * .6)))
            self.im = Image.alpha_composite(self.im, hi)

    def mask(self):
        m = Image.new("L", self.im.size)
        return m, ImageDraw.Draw(m)

    # ---- the pieces
    def pic(self, name, k, mods, x, y, s, rot=0):
        kit = self.kit
        tint = None
        if "*" in mods:
            mods, tint = mods.split("*")
        k = kit.bits[name][k] if name in kit.bits else int(k)
        f, ink = kit.frame(name, k)
        if "s" in mods:
            f = flat_shadow(f)
        w, h = f.size
        box = (0, 0, w, h) if set(mods) & set("Foq") else ink
        z = self.u(s) / max(box[2] - box[0], box[3] - box[1])
        cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
        if "o" in mods or "q" in mods:
            m = Image.new("L", (w * 4, h * 4))
            d = ImageDraw.Draw(m)
            d.ellipse((4, 4, w * 4 - 4, h * 4 - 4), fill=255) if "o" in mods else d.rounded_rectangle((2, 2, w * 4 - 2, h * 4 - 2), min(w, h) * .56, fill=255)
            f = f.copy()
            f.putalpha(ImageChops.multiply(f.getchannel("A"), m.resize((w, h), Image.LANCZOS)))
        for side in "LR":
            if side in mods:
                keep = Image.new("L", (w, h))
                keep.paste(255, (0, 0, round(cx), h) if side == "L" else (round(cx), 0, w, h))
                f = f.copy()
                f.putalpha(ImageChops.multiply(f.getchannel("A"), keep))
        if tint:
            r = Image.new("RGB", f.size, rgb(tint))
            t = ImageChops.multiply(f.convert("RGB"), r)
            t.putalpha(f.getchannel("A"))
            f = t
        if "f" in mods:
            f, cx = f.transpose(Image.FLIP_LEFT_RIGHT), w - cx
        if "d" in mods:
            dark = Image.new("RGBA", f.size, (38, 44, 78, 0))
            dark.putalpha(f.getchannel("A").point(lambda v: 255 if v > 150 else 0))
            f = dark
        if "g" in mods:
            f = f.copy()
            f.putalpha(f.getchannel("A").point(lambda v: round(v * .34)))
        f = f.resize((max(1, round(w * z)), max(1, round(h * z))), Image.LANCZOS)
        cx, cy = cx * z, cy * z
        if rot:
            big = Image.new("RGBA", (f.width * 3, f.height * 3))
            big.paste(f, (round(big.width / 2 - cx), round(big.height / 2 - cy)))
            f, cx, cy = big.rotate(-rot, Image.BICUBIC), big.width / 2, big.height / 2
        if "q" in mods or "o" in mods:
            m = Image.new("L", self.im.size)
            m.paste(f.getchannel("A"), (round(self.u(x) - cx), round(self.u(y) - cy)))
            self.drop(m)
        self.put(f, self.u(x) - cx, self.u(y) - cy)

    def word(self, t, c, x, y, s, rot=0):
        zh = any(ord(ch) > 0x2E80 for ch in t)
        path = os.path.join(self.kit.fonts, "mashan.ttf" if zh else "fredoka.ttf")
        f = ImageFont.truetype(path, 400)
        b = f.getbbox(t)
        pt = 400 * self.u(s) / max(b[2] - b[0], b[3] - b[1])
        f = ImageFont.truetype(path, max(8, round(pt)))
        b = f.getbbox(t)
        m, d = self.mask()
        d.text((self.u(x) - (b[0] + b[2]) / 2, self.u(y) - (b[1] + b[3]) / 2), t, fill=255, font=f, stroke_width=round(pt * (.022 if zh else .012)), stroke_fill=255)
        if rot:
            m = m.rotate(-rot, Image.BICUBIC, center=(self.u(x), self.u(y)))
        h = (b[3] - b[1]) / self.R * 100
        self.solid(m, c, deep=min(2.6, h * .09), shade=.42 if c != "w" else .3, gloss=h > 14)

    def card(self, c, x, y, w, h, rot=0):
        m, d = self.mask()
        d.rounded_rectangle([self.u(v) for v in (x - w / 2, y - h / 2, x + w / 2, y + h / 2)], self.u(min(w, h, 60) * .2), fill=255)
        if rot:
            m = m.rotate(-rot, Image.BICUBIC, center=(self.u(x), self.u(y)))
        self.solid(m, "#f7faff" if c == "w" else c, deep=2, shade=.3 if c != "w" else .22)

    def disc(self, c, x, y, s):
        m, d = self.mask()
        d.ellipse([self.u(v) for v in (x - s / 2, y - s / 2, x + s / 2, y + s / 2)], fill=255)
        self.solid(m, c, deep=min(2, s * .1))

    def line(self, pts, w, c, solid=True):
        m, d = self.mask()
        q = [(self.u(a), self.u(b)) for a, b in pts]
        for p in q:
            d.ellipse((p[0] - self.u(w) / 2, p[1] - self.u(w) / 2, p[0] + self.u(w) / 2, p[1] + self.u(w) / 2), fill=255)
        d.line(q, fill=255, width=round(self.u(w)), joint="curve")
        if solid:
            self.solid(m, c, deep=1.4)
        else:
            f = Image.new("RGBA", self.im.size, rgb(c) + (0,))
            f.putalpha(m)
            self.im = Image.alpha_composite(self.im, f)

    def extra(self, kind, a, x, y, s, rot=0):
        P = lambda dx, dy: (x + dx * s / 2, y + dy * s / 2)
        if kind in ("left", "right", "up", "down"):
            turn = dict(right=0, down=90, left=180, up=270)[kind] + rot
            q = [(-1, -.3), (.05, -.3), (.05, -.8), (1, 0), (.05, .8), (.05, .3), (-1, .3)]
            r = math.radians(turn)
            m, d = self.mask()
            d.polygon([tuple(map(self.u, P(u * math.cos(r) - v * math.sin(r), u * math.sin(r) + v * math.cos(r)))) for u, v in q], fill=255)
            m = m.filter(ImageFilter.GaussianBlur(self.u(s * .035))).point(lambda v: 255 if v > 150 else 0 if v < 105 else round((v - 105) * 5.6))
            self.solid(m, a, deep=1.6)
        elif kind == "turn":
            pts = [P(.72 * math.cos(math.radians(t)), .72 * math.sin(math.radians(t))) for t in range(-200, 41, 8)]
            m, d = self.mask()
            d.line([tuple(map(self.u, p)) for p in pts], fill=255, width=round(self.u(s * .17)), joint="curve")
            ex, ey = pts[-1]
            t = math.radians(40 + 96)
            for_ = lambda l, o: (self.u(ex + l * math.cos(t + o)), self.u(ey + l * math.sin(t + o)))
            d.polygon([for_(s * .34, 0), for_(s * .3, 1.75), for_(s * .3, -1.75)], fill=255)
            self.solid(m, a, deep=1.4)
        elif kind == "star":
            m, d = self.mask()
            d.polygon([tuple(map(self.u, P((1 if i % 2 == 0 else .48) * math.sin(math.pi * i / 5), -(1 if i % 2 == 0 else .48) * math.cos(math.pi * i / 5)))) for i in range(10)], fill=255)
            self.solid(m, a, deep=1.6)
        elif kind == "ring":
            m, d = self.mask()
            d.ellipse([self.u(v) for v in (x - s / 2, y - s / 2, x + s / 2, y + s / 2)], outline=255, width=round(self.u(3)))
            self.solid(m, a, deep=.8)
        elif kind == "hands":
            h = int(a)
            for ang, l, w, c in ((0, .86, 4.6, "b"), (h * 30, .56, 6, "r")):
                r = math.radians(ang - 90)
                self.line([(x, y), P(l * math.cos(r), l * math.sin(r))], w * s / 58, c)
            self.disc("y", x, y, s * .15)
        elif kind == "frame":                       # a ten frame, full, and some more waiting
            cw = s / 5
            for j in range(2):
                for i in range(5):
                    self.pic("chips", 0, "s", x - s / 2 + cw * (i + .5), y - cw * 1.0 + cw * j, cw * .98)
                    self.pic("chips", 1, "s", x - s / 2 + cw * (i + .5), y - cw * 1.0 + cw * j, cw * .74)
            for i in range(3):
                self.pic("chips", 2, "s", x - cw * 1.0 + cw * i, y + cw * 1.35, cw * .8)
        elif kind == "beads":
            cw = s / 5
            for i in range(10):
                self.pic("chips", 1 if i < int(a) else 2, "s", x - s / 2 + cw * (i % 5 + .5), y - cw * .52 + cw * 1.04 * (i // 5), cw * .9)
        elif kind == "grid":
            n = int(a)
            cw = s / n
            for i in range(n * n):
                self.card("w", x - s / 2 + cw * (i % n + .5), y - s / 2 + cw * (i // n + .5), cw * .92, cw * .92)
        elif kind == "dash":                        # a letter to go over: a pale road with dots down its middle
            f = ImageFont.truetype(os.path.join(self.kit.fonts, "fredoka.ttf"), 400)
            b = f.getbbox(a)
            pt = 400 * self.u(s) / (b[3] - b[1])
            f = ImageFont.truetype(os.path.join(self.kit.fonts, "fredoka.ttf"), round(pt))
            b = f.getbbox(a)
            m, d = self.mask()
            d.text((self.u(x) - (b[0] + b[2]) / 2, self.u(y) - (b[1] + b[3]) / 2), a, fill=255, font=f, stroke_width=round(pt * .03), stroke_fill=255)
            top = Image.new("L", self.im.size)
            top.paste(m.crop((0, 0, self.R, round(self.u(y)))), (0, 0))
            self.solid(m, "#cfdcf7", deep=.9, gloss=False)
            self.solid(top, "b", deep=.9)
        elif kind == "dots":                        # join them up: half drawn
            q = [P(math.sin(2 * math.pi * i / len(a)) * .82, -math.cos(2 * math.pi * i / len(a)) * .82) for i in range(len(a))]
            q = [q[(2 * i) % len(a)] for i in range(len(a))]
            for i in range(len(a)):
                p0, p1 = q[i], q[(i + 1) % len(a)]
                if i < 2:
                    self.line([p0, p1], 5, "b")
                else:
                    for t in range(1, 9):
                        cx, cy = p0[0] + (p1[0] - p0[0]) * t / 9, p0[1] + (p1[1] - p0[1]) * t / 9
                        self.line([(cx, cy)], 2.2, "#a9b9dc", False)
            for ch, p in zip(a, q):
                self.disc("y", p[0], p[1], 21)
                self.word(ch, "n", p[0], p[1], 11)
        elif kind == "rope":
            pts = [(x - s * .4 + s * .8 * t / 40, y + s * .24 - s * .5 * t / 40 + s * .13 * math.sin(t / 40 * 9.4)) for t in range(41)]
            self.line(pts, 11, "#c98f4e")
            self.line(pts, 1.6, "#fff0c8", False)
        elif kind == "road":
            pts = [(x + s * .36 * math.sin(t / 60 * 6.6 - .75) * (1 if t else 1), y - s * .3 + s * .6 * t / 60) for t in range(61)]
            self.line(pts, 19, "#5a6480")
            for i in range(0, 60, 6):
                self.line(pts[i:i + 3], 2, "#fff3c4", False)
        elif kind == "thread":
            self.line([P(-1, -.9), P(-.3, 0), P(0, 1.1)], 1.6, "#c9d6ee")
            self.line([P(1, -.6), P(.35, .2), P(.06, 1.1)], 1.6, "#c9d6ee")
        elif kind == "splat":
            import random
            q = random.Random(ord(a) * 7)
            m, d = self.mask()
            for i in range(11):
                r, t = q.uniform(.28, .5), 2 * math.pi * i / 11
                l = q.uniform(.42, .62)
                for u, v, rr in ((l * math.cos(t), l * math.sin(t), r * .62), (1.06 * l * 1.5 * math.cos(t), 1.06 * l * 1.5 * math.sin(t), r * .3)):
                    cx, cy = P(u, v)
                    rr *= s / 2
                    d.ellipse([self.u(w) for w in (cx - rr, cy - rr, cx + rr, cy + rr)], fill=255)
            cx, cy = x, y
            d.ellipse([self.u(w) for w in (cx - s * .3, cy - s * .3, cx + s * .3, cy + s * .3)], fill=255)
            m = m.filter(ImageFilter.GaussianBlur(self.u(1.6))).point(lambda v: 255 if v > 140 else 0 if v < 100 else round((v - 100) * 6.3))
            self.solid(m, a, deep=1.6)
        elif kind == "say":
            m, d = self.mask()
            d.rounded_rectangle([self.u(v) for v in (x - s / 2, y - s * .3, x + s / 2, y + s * .24)], self.u(s * .2), fill=255)
            d.polygon([tuple(map(self.u, p)) for p in ((x - s * .3, y + s * .16), (x - s * .02, y + s * .16), (x - s * .34, y + s * .44))], fill=255)
            self.solid(m, "#f7faff", deep=1.8, shade=.22)
        elif kind == "map":
            f = Image.open(os.path.join(self.kit.maps, a + ".png")).convert("RGB")
            w = min(f.size)
            f = f.crop(((f.width - w) // 2, (f.height - w) // 2, (f.width + w) // 2, (f.height + w) // 2)).resize((round(self.u(s)),) * 2, Image.LANCZOS)
            m, d = self.mask()
            d.rounded_rectangle([self.u(v) for v in (x - s / 2, y - s / 2, x + s / 2, y + s / 2)], self.u(s * .2), fill=255)
            self.solid(m, "#5aa9e6", deep=2.4)
            lay = Image.new("RGBA", self.im.size)
            lay.paste(f, (round(self.u(x - s / 2)), round(self.u(y - s / 2))))
            m2, d = self.mask()
            d.rounded_rectangle([self.u(v) for v in (x - s / 2 + 1.6, y - s / 2 + 1.6, x + s / 2 - 1.6, y + s / 2 - 1.6)], self.u(s * .185), fill=255)
            lay.putalpha(m2)
            self.im = Image.alpha_composite(self.im, lay)
        else:
            raise SystemExit("no such piece: ~" + kind)


def draw(kit, recipe, n=N):
    t = Tile(kit, n)
    for tok in recipe.split():
        head, _, tail = tok.rpartition("@")
        v = [float(q) for q in tail.split(",")]
        if head[0] == "'":
            text, c = re.match(r"'(.+)'(.)$", head).groups()
            t.word(text, c, *v)
        elif head[0] == "#":
            t.card(head[1], *v)
        elif head.startswith("o."):
            t.disc(head[2], *v)
        elif head[0] == "~":
            kind, _, a = head[1:].partition(".")
            t.extra(kind, a, *v)
        else:
            name, k = head.rsplit(".", 1)
            if name in kit.bits:
                hit = max((q for q in kit.bits[name] if k.startswith(q)), key=len)
                t.pic(name, hit, k[len(hit):], *v)
            else:
                i, mods = re.match(r"(\d+)(.*)$", k).groups()
                t.pic(name, i, mods, *v)
    return t.im.resize((n, n), Image.LANCZOS)


def main():
    a = sys.argv[1:]
    get = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    out = get("--out", ".")
    kit = Kit(get("--bits"), get("--fonts"), get("--maps"))
    only = get("--only")
    os.makedirs(out, exist_ok=True)
    for name, rows in SHELVES.items():
        if only and name not in only.split(","):
            continue
        cols, n = 6, SIZES.get(name, N)
        sheet = Image.new("RGBA", (n * cols, n * -(-len(rows) // cols)))
        for i, (gid, recipe) in enumerate(rows):
            sheet.paste(draw(kit, recipe, n), (n * (i % cols), n * (i // cols)))
        p = os.path.join(out, "tl-%s.webp" % name)
        sheet.save(p + ".part", format="WEBP", quality=80, method=6)
        os.replace(p + ".part", p)
        print("tiles", name, len(rows), os.path.getsize(p) // 1024, "KB", flush=True)


if __name__ == "__main__":
    main()
