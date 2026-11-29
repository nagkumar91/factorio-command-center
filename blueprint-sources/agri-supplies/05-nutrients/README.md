# Agricultural loop 5: nutrients (1 biochamber with 4 productivity-module-2, one-lane turbo trunk, spoilage sinks)

**Qualified** in Factorio 2.1.25 Space Age on a Gleba surface for the exact string in `blueprint.txt` (SHA-256 `67fe798ceb4d532c5552e441d5a714a43b273a0e3dcb43673fe2b6d7066fa9a9`): the native protocol passed in all 5 scenarios (steady, black start, gate stalled, consumers stalled, at the limit). Report: `native-report.json`. Not yet placed in the player's save.

Turns **bioflux into nutrients** and delivers nutrients to every consumer of the closed agricultural loop: the fuel of the yumako chambers (N1, N2), the jellynut chamber (N3), the two bioflux chambers (N4, N5), its own fuel, and the Egg Cell (N-GATE at world tile (179,74): ingredient and fuel of 9 chambers, 902/min). Factorio 2.1.25 Space Age, save surface `nauvis` (EverythingOnNauvis strips the surface conditions, so every recipe runs), laid out in world tiles inside the cleared area x165-195, y50-72 (the one tile row y=74 of the Egg Cell wall holds the trunk end). Fixed recipe, no circuits, no robots.

## The numbers (from the pinned prototypes)

- Chamber: biochamber with **4 x productivity-module-2**: speed 1.2 (2 x (1 - 4 x 0.1)), productivity 1.74x (base 0.5 + 4 x 0.06), burns 0.85 nutrients a second while crafting (500 kW x (1 + 4 x 0.6) = 1.7 MW, nutrients are 2 MJ).
- Recipe `nutrients-from-bioflux`: 5 bioflux make 40 nutrients in 2 s; at speed 1.2 a craft takes 1.667 s and gives **69.6 nutrients**. The chamber can do 36.0 crafts a minute (2,506 nutrients, 180 bioflux).
- Consumers a minute: N1 24.2, N2 24.2, N3 19.4, N4 (BF1) 46.5, N5 (BF2) 21, the chamber itself 21.6, the Egg Cell 902 (15.0 a second: 6 egg chambers x 134 and 3 pack chambers x 32.6). Sum **1058.9 nutrients a minute** = 15.2 crafts a minute (duty 42.3%) from **76.1 bioflux a minute** (1.27 a second).
- Turbo belt: 7.5 tiles a second, **30 items a second per lane**. The trunk uses one lane (the left-hand lane: every inserter that fills it drops on the far side). The Egg Cell needs 15.0 a second: half a lane.
- Nutrients spoil in 300 s into spoilage (pinned `spoil_ticks` 18000).

## Ports (final tile coordinates)

A tile (x, y) has its centre at (x + 0.5, y + 0.5). **World frame**: the save surface; the blueprint's own frame has (0,0) at the footprint's top-left tile, which is world tile (165,50); a blueprint tile (x, y) is world tile (x + 165, y + 50). Every port has a display panel with its text.

| Port | Item | Kind | World tile | Tile centre | Blueprint tile | At target | At most |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| IN-BF1 | bioflux | bioflux inserters from BF1 into the south face of the chamber | (176,55) and (177,55) | (176.5,55.5) and (177.5,55.5) | (11,5) and (12,5) | 76.1/min | 180/min |
| N1 | nutrients | belt end, flows south | (167,54) | (167.5,54.5) | (2,4) | 24.2/min | 138.6/min |
| N2 | nutrients | belt end, flows north | (167,64) | (167.5,64.5) | (2,14) | 24.2/min | 138.6/min |
| N3 | nutrients | belt end, flows south | (185,54) | (185.5,54.5) | (20,4) | 19.4/min | 138.6/min |
| N4 | nutrients | inserter into BF1 | (178,55) | (178.5,55.5) | (13,5) | 46.5/min | 138.6/min |
| N5 | nutrients | inserter into BF2 | (178,63) | (178.5,63.5) | (13,13) | 21/min | 138.6/min |
| N-GATE | nutrients | belt end, flows south | (179,74) | (179.5,74.5) | (14,24) | 902/min | 1800/min |
| SPOIL | spoilage | chest | (183,73) | (183.5,73.5) | (18,23) | - | 9,600 items held |
| SPOIL-N1 | spoilage | chest | (165,54) | (165.5,54.5) | (0,4) | - | 9,600 items held |
| SPOIL-N2 | spoilage | chest | (165,64) | (165.5,64.5) | (0,14) | - | 9,600 items held |
| SPOIL-N3 | spoilage | chest | (183,54) | (183.5,54.5) | (18,4) | - | 9,600 items held |

- **IN-BF1** is brief 4's two bulk inserters at (176,55) and (177,55) dropping bioflux up into the chamber's south face; they are not part of this blueprint (the native test stands them in).
- **N1** (167,54) and **N2** (167,64) are belt-end tiles for brief 2's fuel inserters at (167,55) and (167,63); **N3** (185,54) is the belt-end tile for brief 3's fuel inserter at (185,55). Each flows towards its consumer's inserter and ends there.
- **N4** is an inserter of this blueprint at (178,55) taking nutrients straight out of the chamber's output into BF1 (178,56): the one free tile of the row between the two chambers. **N5** is an inserter at (178,63) taking from the trunk's corner tile (178,64) into BF2 (178,62). Brief 4 must not put its own fuel inserters on those tiles (it has no belt tile to feed one from on BF1's north side).
- **N-GATE** (179,74): the trunk's last tile, flowing south into the Egg Cell's north gate; it carries up to 1,800/min, the cell takes 902/min.
- **SPOIL** (183,73) is the passive provider chest at the trunk tail; **SPOIL-N1** (165,54), **SPOIL-N2** (165,64) and **SPOIL-N3** (183,54) are the chests at the three dead ends (see spoilage).
- **Power**: four substations (supply area 18 x 18, wire reach 18) joined by wires; the entry is entity #82 at world tile (181,53), labelled by the panel `POWER: connect substation` at (184,53). The native test put an outside substation at world (190,64) with a 10 MW source beside it.

## Layout (22 x 25 = 550 tiles, 97 entities)

```
     x (last digit) 5678901234567890123456
y 50              ...........>>>>v......
y 51              ...........bbb.SS.....
y 52              ...........BBBiv>>>>v.
y 53              DDv<<<<<<<iBBBbv##DDvD
y 54              Cxv....##..BBBbv##Cxv.
y 55              .......##.D..iD>v.....
y 56              ................u.....
y 57              ......................
y 58              ................U.....
y 59              ................v.....
y 60              ................v.....
y 61              ................v.....
y 62              ................v.....
y 63              .............iD.v.....
y 64              Cx^..........v<S<.....
y 65              DD^<<<<<<<<U.vuS......
y 66              ...##........v...##...
y 67              ...##........v...##...
y 68              .............v........
y 69              .............v........
y 70              .............v........
y 71              .............>v.......
y 72              ..............SSD.....
y 73              ..............v>>xCD..
y 74              ..............v.......
```

`B` biochamber, `D` display panel, `#` substation, `C` passive provider chest, `b` bulk inserter, `i` fast inserter, `x` fast inserter filtered to spoilage, `S` splitter (two tiles), `u` tunnel entrance, `U` tunnel exit, `^ > v <` turbo belt (the way it runs), `.` free.

Entities: 1 biochamber, 5 bulk inserter, 12 display panel, 8 fast inserter, 4 passive provider chest, 4 substation, 3 turbo splitter, 56 turbo transport belt, 4 turbo underground belt. The footprint is the bounding box of the whole blueprint; the chambers, belts and inserters of the other blueprints of the loop stand inside it (rows y56-63 between x167 and x190 are theirs).

- **Chamber** at (176,52), 3 x 3. Output: three bulk inserters on the north face (176..178,51) drop on the belt along y=50, two on the east face (179,53) and (179,54) drop on x=180, a fast inserter on the west face (175,53) feeds the N1 branch, one at (178,55) is N4, one at (179,52) puts the chamber's own fuel back from the trunk.
- **Trunk**: y=50 east, x=180 south (splitter at (180,51) gives the N3 branch east along y=52 and x=185), a tunnel (181,56) to (181,58) under brief 4's jelly belt on y=57, x=181 south, west along y=64 through the splitter at (180,64) (its other output is the N2 branch: a tunnel (179,65) to (176,65) under the trunk and brief 7's bioflux belt on x=177, then west along y=65 and north into (167,64)), x=178 south to y=71, east, the sink splitter at (179,72), and the gate tile (179,74). Length from the chamber to the gate: 34 tiles.
- **West branch** (N1): belt west along y=53 from (174,53), south into (167,54).
- **Bulk inserters** carry 277.2/min each (2.31 swings a second, 2 items a swing: measured), five of them 1,386/min against the 988/min that must go on the trunk.

## Spoilage (read before connecting it)

Nutrients live 300 s. Three things can leave spoilage on belts, and each has a sink:

1. **A stack held in an idle inserter's hand.** The chamber's output inserters wait with a stack in hand whenever the trunk lane has no gap; the idle ones (the east pair) hold the same stack for minutes. Measured: a stack 299 s old was dropped on the trunk once in 40 minutes of steady running. The sink at the trunk tail takes the spoilage it becomes.
2. **The trunk stalled** (the Egg Cell takes nothing). The splitter at (179,72) is a **spoilage filter**: spoilage goes to its east output, a 2-tile belt, a filtered fast inserter at (182,73) and the passive provider chest at (183,73) (48 slots, 4,800 spoilage); everything else goes on to the gate. **The 2 tiles beyond the splitter, (179,73) and the gate tile (179,74), hold up to 8 nutrients that spoil in place after a stall longer than 5 minutes. The Egg Cell's belt must take them (a spoilage filter inserter at its belt end).**
3. **A consumer that stops for more than the nutrients' life** (the branch it sits on is a dead end that fills up and ages). Each dead end (N1, N2, N3) has a spoilage filter inserter and a passive provider chest beside the end tile, so spoilage cannot clog the consumer's fuel tile. Tile of each: N1 inserter (166,54), chest (165,54); N2 inserter (166,64), chest (165,64); N3 inserter (184,54), chest (183,54).

A splitter filter sends **every** item of the filtered kind to one output and every other item to the other (it does not alternate the rest), so only the tail splitter carries a filter; the N3 and N2 splitters carry none.

The chests are passive provider chests: the logistic network may take the spoilage away (an optional nutrients-from-spoilage chamber is a later addition: 10 spoilage give 1.74 nutrients, fuel only).

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (62 technologies), nothing else; inserter capacity bonus zero (the force's bulk bonus reads 1, its default). Surface: Gleba (pressure 2000). Each scenario is its own game with a fresh import of this string. Around it stand only stand-ins: **BF1 and BF2** (biochambers with 4 productivity-module-2 on the bioflux recipe, their mash and jelly topped up twice a second, the two bulk inserters of brief 4 from BF1 into the chamber, BF2's bioflux taken off a belt tile at 34.5 a minute), and **consumers** that take exactly their figure a minute from the end tile of N1, N2, N3 and the gate (one item at a time, counting what they could not take). The only hand-fed nutrients are the start stock: 10 in the fuel slot of the chamber, BF1 and BF2 (30), never again.

- **(a) Steady** (10 minutes warm-up, 30 measured): **1060.0 nutrients a minute** made (target 1058.9, window +-5%) from 76.1 bioflux; taken per minute N1 24.2, N2 24.2, N3 19.4, **gate 902**; **no consumer below its figure** (could not take: nothing). Nutrients burned by the three chambers 90.2/min (expected 89.1). The chamber worked 41.6% of the time (duty 42.3%, the rest blocked on a full output).
- **(b) Loop closure**: only the 30 start nutrients were hand-fed; over the 40 minutes the chamber, BF1 and BF2 were never without fuel (chamber fuel-empty seconds 0); the chamber's own fuel (21.6/min) comes from the trunk at (180,52), BF1's from the chamber (N4), BF2's from the trunk (N5).
- **(c) Age** (belt length chamber to gate 34 tiles = 4.5 s at belt speed): nutrients on the trunk 95% of the time no older than 81.6 s (mean 40.3); at the gate 36.2 s (p95), N1 116.5 s, N3 118 s, **N2 178.2 s**. The dead ends age because a dead-end belt is a queue: a tile of one lane holds 4 items and the consumer takes 0.4 a second, so 10 s a tile; N2's branch is the longest (about 17 tile-lengths, tunnels hold as much as belts). The brief's 150 s target holds at N1, N3 and the gate and **misses at N2 by about 25 s**; the life is 300 s. The oldest item seen anywhere was 299.1 s: a stack held in an idle inserter's hand (see spoilage).
- **(d) Trunk stopped 10 minutes** (the gate takes nothing): N1, N2, N3 and BF2's output carried on at their figures; the chamber made 116.0/min (what the others take). The trunk spoiled at the tail and drained through the sink: **162 spoilage in the chests**, 8 spoilage standing on the 2 tiles beyond the sink splitter, the chamber never without fuel, **BF2 without fuel for 21 s** (its tap sits in the stalled stretch). Released: the gate was back at 95% of 902 within 60 s; 10 spoilage items reached the gate tile (the stale tail). **Consumers stopped 8 minutes** (N1, N2, N3 take nothing, the gate does): their dead ends spoiled and the sinks cleared them (174 spoilage in the chests); on release all three took their figure again (N1 24.2, N2 24.2, N3 19.3) and no spoilage stood on any fuel tile.
- **(e) Black start** (10 hand nutrients in the chamber, BF1 and BF2; every consumer drawing from the first tick, gate included): every consumer took 95% of its figure from **minute 2** (limit 8), 1,070 nutrients a minute made over the first 12 minutes. The brief's other 30 hand nutrients (10 each in YP1, YP2, JP1) are not modelled: those consumers are drains on the branch ends, not chambers, so the 30 hand nutrients here are the chamber's, BF1's and BF2's.
- **At the limit** (bioflux without limit, the gate taking everything): the gate took **1,346/min** (1.5x its figure) while N1, N2, N3 kept theirs; the chamber made 1,464/min, limited by its five bulk inserters (the chamber itself can do 2,506).

## Hand-offs and what the other briefs must know

- **To brief 6 (Egg Cell)**: the nutrient belt reaches **(179.5,74.5)** flowing south, 902/min sustained (measured 902/min), up to about 1,346/min available. Their belt must take the up-to-8 stale nutrients/spoilage on (179,73) and (179,74) after a stall (a spoilage filter inserter and a chest at its end).
- **From brief 4**: bioflux 76.1/min by two inserters at (176,55) and (177,55) into the chamber's south face (their tiles). This blueprint uses (178,55) and (178,63) as N4 and N5; the tunnel under their jelly belt uses (181,56) and (181,58); nothing else of brief 4's tiles.
- **To briefs 2 and 3**: fuel inserters pick up from the belt-end tiles N1 (167,54), N2 (167,64), N3 (185,54) (each a one-lane turbo belt tile; the sinks beside the end tiles are at (166,54), (166,64), (184,54) and need those tiles and the chest tiles (165,54), (165,64), (183,54) free). A consumer inserter must not be filtered to spoilage.
- **To brief 7**: the trunk's x=178 column (y64..71) runs beside the bioflux belt on x=177; nothing of it touches that belt, the N2 branch crosses it in a tunnel (179,65)-(176,65).
- **Tiles this blueprint uses that the briefs' own lists do not name**: 11 neighbouring lists were checked for collisions (the briefs' stated tiles; none of them is used). Substations at (181,53), (182,66), (172,54), (168,66) (2 x 2 each) and panels may need moving if a neighbour puts a pole there.

## Open numbers

- N2's dead-end queue age (178.2 s against the 150 s target); it would drop by about 10 s a tile if the N2 branch could be shortened.
- Output inserter count: five bulk inserters give 1,386/min on the trunk against 988/min needed (1.4x); three would be too few, four leave 9%. The chamber is busy 42.3% of the time, but its recipe is fixed, so it cannot also serve the optional nutrients-from-spoilage chamber: that needs a second chamber fed from the spoilage chests (10 spoilage give 1.74 nutrients, fuel only).
- Which belt lane the Egg Cell uses: one lane, the left-hand one; an inserter that picks from the end tile takes from both lanes.
- BF2 loses its fuel for up to about 21 s in a 10-minute stall of the gate; a chamber that idles longer than 5 minutes may hold spoiled fuel (consumers' slots are outside this blueprint).

## What to preserve

- The tail splitter's filter (spoilage, left output) and the three dead-end sink arms (spoilage only); the branch splitters have no filter. The tunnels. The five bulk inserters and their faces.
- The trunk is nutrients only and one lane; nothing feeds a belt end from behind.
- The panels (they are the labels).

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/05-nutrients/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/05-nutrients/audit.mjs        # static audit (38 checks)
node scripts/agri-supplies/05-nutrients/native.mjs       # native protocol, 5 scenarios (needs the installed game)
node --test tests/agri-05-nutrients.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/05-nutrients/prototypes.json`, runs one game at a time in a private profile under `.cache/agri-nutrients/` (or `AGRI_RUN_ROOT`), waits while 4 headless games already run, and never touches the player's saves or mod profile.
