# Oil unit · 3,510 petroleum gas a minute from barrels (3 refineries)

**Qualified** in Factorio 2.1.25 Space Age on a Vulcanus surface for the exact string in `blueprint.txt` (SHA-256 `9afa32b2c0f23daa7c221444dd601c22835069b9742a8685a35fefdb418de53c`): the short native protocol passed in all 3 scenarios (steady supply at the panel figures, gas exit blocked and released, crude barrels withheld 20 minutes, water barrels withheld 20 minutes). Report: `native-report.json`.

Makes **petroleum gas and nothing else** on **one pipe exit** (east edge): 3,510 a minute at full speed (58.5 a second) from **crude oil barrels** and **water barrels** on two belts at the west edge. Two assembling machines 3 empty the barrels (recipes `empty-crude-oil-barrel` and `empty-water-barrel`, 0.2 s each) and the unit unbarrels them inside; 3 oil refineries run advanced oil processing, 1 heavy-oil cracker and 3 light-oil crackers turn every heavy and light oil into petroleum gas (97.5 petroleum gas per 100 crude oil, against 55 without cracking). The empty barrels are the only other thing that leaves, into passive provider chests inside the blueprint. Vanilla Space Age, fixed recipes, no modules, no beacons, normal quality, fast inserters, red belts, no circuits, no robots inside.

## Candidates (arithmetic from the pinned recipes and machine speeds; all three were laid out and pass the static audit)

Advanced oil processing (100 crude oil + 50 water gives 25 heavy oil, 45 light oil and 55 petroleum gas in 5 s) with all heavy oil cracked to light oil (40 heavy + 30 water gives 30 light in 2 s) and all light oil cracked to petroleum gas (30 light + 30 water gives 20 gas in 2 s) gives 97.5 petroleum gas per refinery craft. At speed 1 a refinery makes 12 crafts a minute: 1,200 crude oil (24.0 barrels, 50 oil each) and 600 water for the refinery plus 990 for the crackers (31.8 barrels in all) a minute, and 1,170 petroleum gas. One heavy cracker (30.0 crafts a minute, 7.5 needed a refinery) serves 4 refineries; a light-oil cracker (30.0 crafts a minute against 25.5 needed a refinery) serves one, so every refinery brings its own.

| Refineries | Footprint (bounding box) | Tiles | Petroleum gas a minute | Crude barrels a minute | Water barrels a minute | Machines: refinery / heavy / light / barrel assemblers (total) | Barrel assemblers per refinery | Empty-barrel chests (minutes the buffer lasts) | Gas a minute per tile |
| ---: | --- | ---: | ---: | ---: | ---: | --- | ---: | --- | ---: |
| 1 | 13 x 11 | 143 | 1,170 | 24.0 | 31.8 | 1 / 1 / 1 / 2 (5) | 2.0 | 2 (15.1) | 8.2 |
| 2 | 19 x 12 | 228 | 2,340 | 48.0 | 63.6 | 2 / 1 / 2 / 2 (7) | 1.0 | 4 (15.1) | 10.3 |
| 3 (chosen) | 25 x 13 | 325 | 3,510 | 72.0 | 95.4 | 3 / 1 / 3 / 2 (9) | 0.7 | 4 (10.1) | 10.8 |

- **Chosen: 3 refineries**, the most petroleum gas a tile of the three (10.8). 2 refineries: 10.3 gas a tile, 25.4% more than 1; 3 refineries: 10.8 gas a tile, 5.2% more than 2. Going from 2 to 3 refineries adds only 5.2% gas a tile: what a bigger unit saves is barrel assemblers a refinery (1.0 to 0.7), not floor space.
- Footprints are the selection-box envelope of all entities, panels, substations, belts, pipes, underground pipes and chests.
- The layouts were found by a search (a simulated-annealing placement of the refineries and crackers, a router for the pipes and pipes-to-ground, every candidate checked by the audit's own fluid model), so a bigger or smaller footprint than the table may exist; these are the best that search found.

## Size and machines

- Footprint 25 x 13 = 325 tiles, 130 entities (2 assembling machine 3, 4 chemical plant, 5 display panel, 6 fast inserter, 2 fast transport belt, 3 oil refinery, 4 passive provider chest, 74 pipe, 28 pipe to ground, 2 substation).
- 9 machines: 3 oil refineries (`advanced-oil-processing`), 1 heavy-oil cracker, 3 light-oil crackers, 2 assembling machines 3. Machine tiles 129 of the 325.
- Crafting capacity against need at full speed: advanced-oil-processing 36.0 of 36.0 a minute, heavy-oil-cracking 22.5 of 30.0 a minute, light-oil-cracking 76.5 of 90.0 a minute, empty-crude-oil-barrel 72.0 of 375.0 a minute, empty-water-barrel 95.4 of 375.0 a minute.
- 6 fast inserters (one feeds each barrel assembler from its belt, the rest hand the empty barrels to the chests), 2 red belts (the two entrance tiles), 2 substations, 5 display panels, 4 passive provider chests, 74 pipes and 28 pipes-to-ground.

## Barrel assemblers per refinery

- **This unit: 2 assemblers for 3 refineries, 0.7 a refinery** (one empties crude oil barrels, one water barrels; two recipes cannot share a machine, so 2 is the floor for any size).
- **The lowest ratio that still feeds the refineries at full speed**: one assembler empties 375.0 barrels a minute, which is 15.6 refineries of crude and 11.8 of water by machine speed; the limit is the one fast inserter that feeds each assembler from its belt (138.6 barrels a minute at about 2.31 swings a second): 5 refineries of crude barrels, 4 of water barrels. So by this arithmetic one pair of assemblers feeds up to 4 refineries (a ratio of 0.5; a unit that size was not laid out or run); a fifth refinery would need a second feed inserter on the water assembler (an assembler has room for more), still one pair of assemblers. At 3 refineries the water belt carries 95.4 barrels a minute, 68.8% of one fast inserter; the native run below took exactly that from the belt at full speed with one feed inserter on each belt.
- Ratio by size: 1 refinery 2.0, 2 refineries 1.0, 3 refineries 0.7.

## Layout

```
   x 0123456789012345678901234
 y0  .......==..=============.
 y1  DD...==^==.^..^=.LLLLLL==
 y2  ##...^HHH=.##LLL.LLLLLL.=
 y3  ##....HHH==##LLL.LLLLLL.=
 y4  ......HHH.==.LLL==<^^>=.=
 y5  D......v==.=<=.==.>==.=D=
 y6  ?iAAAv.=.=<v.=v>=.==RRRRR
 y7  eiAAA=<RRRRR>=RRRRR.RRRRR
 y8  ?iAAA^.RRRRR..RRRRR.RRRRR
 y9  ?iAAA=<RRRRR>=RRRRR.RRRRR
 y10 eiAAA=.RRRRR==RRRRR.RRRRR
 y11 ?iAAAv.RRRRR=<RRRRRvv=>=.
 y12 D....====<======>=====...
```

`R` oil refinery, `H` heavy-oil cracker, `L` light-oil cracker, `P` plastic plant, `U` lubricant plant, `C` carbon plant, `A` assembling machine 3, `#` substation, `D` display panel, `=` pipe, `^ > v <` pipe-to-ground (the arrow is the side of its open pipe connection; its underground runs the other way), `n e s w` red belt (the way it runs), `u`/`o` underground belt in/out, `i` fast inserter, `l` long-handed inserter. Columns count from the west edge and rows from the north edge, both from 0. `i` fast inserter, `e` red belt, `?` the passive provider chests. Every port a recipe does not use faces nothing; the static audit checks this on the port tables probed in the game (`fluid-slots.json`, `unusedPorts`) and the native run checks it again on the built blueprint.

## Entrances, exit and the empty barrels

Both entrances are belts on the west edge, the exit is one plain pipe. Each has a display panel with its icon, `IN: <item>` or `OUT: <item>` and the per-minute figure at full speed. The crude and water belts are one tile each: the belt tile on the edge is the entrance and the feed inserter takes from it; supply the barrels onto it (a belt or an inserter from the outside).

| Port | Material | Kind | Side | Tile | Contact | Panel text | Panel figure | Draw, steady native run |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: |
| IN-1 | crude-oil-barrel | belt | west | (0,10) | outside tile (-1,10) | `IN: crude-oil-barrel 72/min` | 72.0/min | 72.0/min |
| IN-2 | water-barrel | belt | west | (0,7) | outside tile (-1,7) | `IN: water-barrel 95.4/min` | 95.4/min | 95.4/min |

| Port | Product | Kind | Side | Tile | Contact | Panel text | Target (full speed) | Measured, steady native run |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: |
| OUT-1 | petroleum-gas | pipe | east | (24,5) | outside tile (25,5) | `OUT: petroleum-gas 3510/min` | 3510.0/min | 3509.5/min |

- **Crude oil barrels**: 72.0 a minute (3,600 crude oil a minute). **Water barrels**: 95.4 a minute (4,770 water a minute: 1,800 for the refineries, 675 for the heavy cracker, 2,295 for the light crackers).
- **Petroleum gas**: 3,510 a minute, 58.5 a second, by pipe at (24,5); nothing else is ever on that pipe. Leave the tile outside it free for the pipe that carries the gas away.
- **Empty barrels are a by-product of unbarrelling and cannot vanish.** 167.4 a minute at full speed (72.0 crude barrels' and 95.4 water barrels' worth) go to **4 passive provider chests** on the west edge, each fed by a fast inserter from its assembler; a display panel labels them. One chest holds 480 barrels (48 slots of 10): at full speed that is 2.9 minutes of this unit's empty barrels, and only 8.6 minutes even of a single refinery's (55.8 a minute), so one chest cannot hold ten minutes at any size. The buffer is therefore several passive provider chests, split per assembler (each assembler hands its empties to its own chests, so neither fluid can starve the other), as many as hold at least ten minutes of its empties:
- crude barrel assembler: 2 chests (960 barrels) against 72.0 empty barrels a minute: lasts 13.3 minutes.
- water barrel assembler: 2 chests (960 barrels) against 95.4 empty barrels a minute: lasts 10.1 minutes.
  The buffer therefore lasts **10.1 minutes** at full speed with nothing emptying it. **Something outside must empty the chests** (logistic robots take from a passive provider chest, or take the barrels out by hand). If a chest fills, its assembler stops, that fluid runs out and the unit stops. The empty barrels are not an output belt and no recipe in the blueprint uses them.

## Power

2 substations: the entry substation at (0,2) is labelled by the display panel `POWER: connect substation`; the other is wired to it. Connect the outside network to the entry substation with a wire (the native test put an outside substation at (1,-1) and a 10 MW source beside it).

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (35 technologies), nothing else. Surface: Vulcanus (pressure 4000). Each scenario is its own game with a fresh import of this string; every entrance is offered exactly its panel figure; the gas exit and every empty-barrel chest are emptied unless the phase says the exit is blocked. Pass floor: 3,335 petroleum gas a minute (95% of 3,510). Short protocol: warm-up 15 minutes, 15 measured.

- **Steady** (15 minutes warm-up, then 15 measured): 3509.5 petroleum gas a minute (100.0% of 3,510); draw crude barrels 72.0, water barrels 95.4 a minute.
- **Gas exit blocked 10 minutes**: 0.0 gas taken over the last 5; no machine crafts in the last 3 minutes. **Released**: back to 95% after 60 s; 3511.1 a minute over the measured part.
- **Crude barrels withheld 20 minutes from a cold start**: 0.0 gas; **supplied**: back to 95% after 95 s, 3511.7 a minute over the measured part.
- **Water barrels withheld 20 minutes from a cold start**: 0.0 gas; **supplied**: back to 95% after 71 s, 3510.0 a minute over the measured part.
- Every pipe, underground and machine fluid box was read every second for a foreign fluid: none ever held one.

Machines in the steady phase (one sample a second):

| Machine | Entity | Recipe | Crafts/min | Status share (one sample a second) |
| --- | --- | --- | ---: | --- |
| refinery-1 | #1 | advanced-oil-processing | 12.0 | working 100% |
| refinery-2 | #2 | advanced-oil-processing | 12.0 | working 100% |
| refinery-3 | #3 | advanced-oil-processing | 12.0 | working 100% |
| heavy-cracking | #4 | heavy-oil-cracking | 22.5 | working 75%, fluid ingredient shortage 25% |
| light-cracking-1 | #5 | light-oil-cracking | 27.3 | working 91%, fluid ingredient shortage 9% |
| light-cracking-2 | #6 | light-oil-cracking | 25.4 | working 85%, fluid ingredient shortage 15% |
| light-cracking-3 | #7 | light-oil-cracking | 23.7 | working 79%, fluid ingredient shortage 21% |
| crude-barrels | #8 | empty-crude-oil-barrel | 72.0 | item ingredient shortage 80%, working 20% |
| water-barrels | #9 | empty-water-barrel | 95.4 | item ingredient shortage 77%, working 23% |

## What to preserve

- The pipe runs and undergrounds exactly as drawn: the tunnels cross under other runs, and two same-axis tunnels never overlap.
- Nothing in front of a machine port that its recipe does not use, and nothing but the pipes shown on the used ones.
- The two entrance belts end in front of their feed inserters; nothing may feed them from behind. The exit pipe stays a plain pipe at the edge with nothing but its outside pipe beside it.
- The panels (they are the labels) and the empty-barrel chests being emptied.

## Reproduce

From `factorio-command-center/`:

```
node scripts/vulcanus-supplies/generate.mjs oil-unit      # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/vulcanus-supplies/audit.mjs oil-unit         # static audit (37 checks)
node scripts/vulcanus-supplies/validate.mjs oil-unit      # native protocol, three scenarios
node --test tests/vulcanus-oil-unit.test.mjs
```

The member's own pins (`scripts/vulcanus-supplies/oil-unit/prototypes.json`, `fluid-slots.json`) are the plastic-v2 member's pins from the same official dump (the same advanced-oil-processing, barrel and chest data, the same probed port tables) plus the passive provider chest's inventory size (48 slots, from the game's data). The three layouts are held as data in `scripts/vulcanus-supplies/oil-unit/layouts.mjs`.

The validator needs the installed Factorio 2.1.25 (Steam, Space Age) and compares its game files with `scripts/vulcanus-supplies/prototypes.json`. It runs in a private profile under `.cache/vulcanus-supplies/` and never touches the player's saves or mod profile.
