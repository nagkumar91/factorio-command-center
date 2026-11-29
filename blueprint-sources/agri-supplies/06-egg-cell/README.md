# Egg cell · 60 agricultural science packs a minute from three sealed pentapod lineages

**Partially native-tested** in Factorio 2.1.25 Space Age on a Gleba surface for the exact string in `blueprint.txt` (SHA-256 `d575e520dfcf06d4e0a1e71058e8d0d0f914ef90390732564d39604a2ab1f6fc`): 7 scenarios passed (dry, ramp, steady, stall10, hatch, burst, killed). The 40-minute stalled-pack-sink test of the brief was run and did **not** pass; the 10-minute stall passes (see "What did not pass"). Report: `native-report.json`.

The only place pentapod eggs exist. Three independent lineages (A, B, C), each a pair of egg chambers (recipe `pentapod-egg`: 1 egg, 30 nutrients and 60 water make 2 eggs, a net gain of 1.74) and one pack chamber (`agricultural-science-pack`: 1 bioflux and 1 egg make 1.74 packs). Nine biochambers with four productivity-module-2 each (speed 1.2, productivity +74%), a 25 x 25 yard with a stone wall ring, eight laser turrets, a barrel water station and an egg burner. Vanilla Space Age; bioflux and nutrients come in on belts, packs leave on one belt, water arrives in barrels you stock by hand.

## Numbers, from the pinned prototypes (`scripts/agri-supplies/06-egg-cell/prototypes.json`)

- Egg chamber craft: 12.5 s (15 s at speed 1.2); one craft uses 1 egg and gives 2.74 (productivity does not apply to the one that goes back in): **net +1.74**. Pack chamber craft: 3.3 s, 1.74 packs. Each chamber burns 0.85 nutrients a second while crafting (1.7 MW of fuel).
- At 60 packs a minute: 34.5 pack crafts and 19.8 egg crafts a minute; six egg chambers do at most 28.8 (duty 0.69), three pack chambers 54.0 (duty 0.64). **Net eggs 34.5 a minute.**
- Inputs a minute: **nutrients 902.8** (egg chambers 134.2 each: 99.1 ingredient and 35.1 fuel; pack chambers 32.6 each, fuel only), **bioflux 34.5** (11.5 per pack chamber), **water 1,189** (198.2 per egg chamber = 4.0 barrels a minute each, 23.8 barrels a minute in all).
- Output: **60 agricultural science packs a minute** (20.0 per pack chamber).
- Eggs spoil in 15 minutes (54000 ticks) into one big premature wriggler (400 health, 50% laser resistance, speed 0.2 tiles a tick, melee 9 physical + 9 poison every 26 ticks). Spoiled egg count appears at the egg's own position, within 5 tiles.
- Footprint **25 x 25 = 625 tiles** (the yard, wall ring included), 324 entities: 3 arithmetic combinator, 1 assembling machine 3, 9 biochamber, 1 boiler, 10 decider combinator, 8 display panel, 45 fast inserter, 1 fast splitter, 82 fast transport belt, 10 fast underground belt, 8 laser turret, 22 pipe, 10 pipe to ground, 1 programmable speaker, 1 steam engine, 12 steel chest, 93 stone wall, 1 storage tank, 6 substation.

## Layout

Blueprint tile (0,0) is world tile (170,74); paste it with that tile on (170,74) and every coordinate below is a world tile centre minus 0.5.

```
    0123456789012345678901234   (x - 170 .. 194, last digit)
  74 WWWWWWWvWvWWWWWWWWWWWWWWW
  75 WLL.v<ovu<.LL##.dddd!LL.W
  76 WLLdv##vD.DLL##DaaddDLL.W
  77 W..du##>uc..o>>>>>>v....W
  78 Wbbb====psp=p.n....vp=..W
  79 WbbbeBBBwBBB.BBB...v.TTTW
  80 W.=ceBBB.BBBwBBBwvDv.TTTW
  81 WgggoBBBeBBB.BBB.v.v.TTTW
  82 WgggYYss.ssaa.sddv.v##.=W
  83 Wgggv>>>>>>>>>>wcv.v##.=W
  84 Wgggv.nn.nndd.nddv.v...=W
  85 WgggvBBBwBBB.BBB.v.v.LLpW
  86 WLL.vBBB.BBBwBBBwvDv.LL>>
  87 WLL.vBBBeBBB.BBB.>uvo>>^W
  88 W.##v=.n.n.=dds..^.v..DpW
  89 W.##v=pc.cp=.<<<o^u<.===W
  90 W...v=.s.s.==pndd^..p==.W
  91 W...vBBBwBBB.BBB.^...AAAW
  92 W.##vBBB.BBBwBBBw^DceAAAW
  93 W.##vBBBeBBB.BBB...n.AAAW
  94 W...v.ss.ss.aasdd..c.sssW
  95 WLL.>>>>>>>>>>>wc..n.cccW
  96 WLL........LL....LLc##..W
  97 W..........LL....LL.##..W
  98 WWWWWWWWWWWWWWWWWWWWWWWWW
```

`W` stone wall, `L` laser turret, `B` biochamber, `A` assembling machine 3, `T` storage tank, `b` boiler, `g` steam engine, `c` steel chest, `#` substation, `D` display panel, `n e s w` fast inserter (the way it picks up from), `> < ^ v` fast belt (the way it runs), `u` underground belt entrance, `o` underground belt exit, `Y` splitter, `=` pipe, `p` pipe to ground, `d a` decider and arithmetic combinator, `!` speaker. World tiles: x east, y south; the yard is x 170-194, y 74-98.

Three rows of chambers, each a chain **egg chamber 1, egg chamber 2, pack chamber** with one tile between them: lineage A on rows 79-81, B on 85-87, C on 91-93. Between the rows lie corridors (inserter row, belt row, inserter row). Nutrients: gate (179,74), west under the bioflux, down the west column x=174 (underground past the burner arm), split at (174,82) into the row y=83 (lineage A south face, lineage B north face, both pack chambers) and on down to the row y=95 (lineage C south face and its pack chamber). Bioflux: gate (177,74), east along y=77 (underground past the north spoilage chest), down x=189, west along y=89 under the pack column to the pack chambers B and C. Packs: each pack chamber's arm at x=186 puts packs on the column x=187; the column meets at (187,87), goes under the bioflux column, and ends at the east gate (194,86).

## Chambers (world tiles)

| Chamber | Recipe | Top-left tile | Centre | Water face |
| --- | --- | --- | --- | --- |
| A E1 | pentapod-egg | (175,79) | (176.5, 80.5) | north |
| A E2 | pentapod-egg | (179,79) | (180.5, 80.5) | north |
| A P | agricultural-science-pack | (183,79) | (184.5, 80.5) | north |
| B E1 | pentapod-egg | (175,85) | (176.5, 86.5) | south |
| B E2 | pentapod-egg | (179,85) | (180.5, 86.5) | south |
| B P | agricultural-science-pack | (183,85) | (184.5, 86.5) | north |
| C E1 | pentapod-egg | (175,91) | (176.5, 92.5) | north |
| C E2 | pentapod-egg | (179,91) | (180.5, 92.5) | north |
| C P | agricultural-science-pack | (183,91) | (184.5, 92.5) | north |

The brief gave other anchors (A E1 (177.5,80.5), B and C beside them). Its one-tile gap between the pair rows leaves no room for the belt and inserter a face needs, so the lineages are three rows with corridors between; the pairs, the E2 to P arm and the 1-tile loop gap are as briefed. Cross-seeding between lineages (the brief's optional circuit-enabled cross inserters) is **not built**: no direct inserter can span a corridor. Start each lineage by hand (below).

## Ports

Every port has a display panel with its icon, `IN:`/`OUT:` and the per-minute figure. Coordinates are the gate tile (the belt tile in the wall); the outside contact is one tile further out.

| Port | Item | Kind | Side | World tile | Blueprint tile | Panel text | At target | Measured, steady |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: |
| IN-1 | bioflux | belt | north | (177,74) | (7,0) | `IN: bioflux 34.5/min` | 34.5/min | 34.5/min |
| IN-2 | nutrients | belt | north | (179,74) | (9,0) | `IN: nutrients 902.8/min` | 902.8/min | 918.3/min |
| OUT-1 | agricultural-science-pack | belt | east | (194,86) | (24,12) | `OUT: agricultural-science-pack 60/min` | 60/min | 59.5/min |
| IN-3 | water-barrel | 3 steel chests | south-east | (191,95) (192,95) (193,95) | - | (no panel) | 23.8 barrels/min | 23.6/min |

- **Bioflux** (IN-1): a belt arriving from the north at (177,73) flowing south, 34.5 a minute; one lane is enough.
- **Nutrients** (IN-2): a belt arriving from the north at (179,73) flowing south, 902.8 a minute = 15 a second; both lanes of a fast belt or one lane of a turbo belt. The yard's own rows end in dead ends: nutrients idle for 5 minutes turn to spoilage, which two arms take into steel chests at (186,83) and (186,95), so about 20 nutrients a minute more are wasted while the cell idles. **Empty those chests and the four spoilage chests when they fill** (one stack of spoilage is 200).
- **Packs** (OUT-1): the last belt tile (194,86) flows east; an inserter at (195,86) can take from it (brief 7: chest at (196,86)).
- **Water barrels** (IN-3): 1,427 barrels an hour, 144 stack slots (1,440 barrels, 72,000 water) in the three chests, which is about 60 minutes of full running plus a 25,000-water tank (about 21 minutes). The station: three chests feed an assembling machine 3 (recipe `empty-water-barrel`, about 6 barrels a second against 0.4 needed) that fills the storage tank; the empties go by arm into three chained return chests (189,92) (189,94) (189,96). Refill the three chests with filled water barrels and empty the return chests: they hold 1,440 empties, which is an hour of full running.
- **Power**: the entry substation (183,75), labelled by the panel `POWER: connect substation`; connect an outside substation within wire reach (18 tiles), for example at (184,72). Electric use is small (inserters, controls, the AM3 when it runs; the lasers draw 24 kW each idle and 3.8 MW each while firing).

**Pack output ports, per pack chamber** (brief 7 hand-off): the pack chamber's arm and the belt tile it drops on.

| Lineage | Arm tile | Belt tile | Rate |
| --- | --- | --- | ---: |
| A | (186, 80) | (187, 80) | 20/min |
| B | (186, 86) | (187, 86) | 20/min |
| C | (186, 92) | (187, 92) | 20/min |

The pack belt from those tiles to the east gate is **inside this blueprint** (every belt in the yard is, so the cell stays sealed); brief 7 starts at the gate. Likewise the bioflux belt inside the yard ends at the pockets (184,77) (pack chamber A, arm (184,78)), (184,89) (B and C, arms (184,88) and (184,90)).

## Containment rules (all checked by the static audit)

- **Sealed cell**: a stone wall ring on the whole outline with three one-tile belt gaps (the three gates). No pipe or belt carries an egg out.
- **Direct inserters only**: every egg stands in a chamber or in the hand of one of ten inserters. The egg arms are filtered to `pentapod-egg`, set to stack size 1 (`override_stack_size`), pick from a chamber and drop into a chamber (or the boiler). No chest, belt, splitter, loader, roboport or logistic chest is reachable by an egg arm; no other arm can pick up an egg (they are filtered or take from belts and chests of other items).
- **Spoilage cannot jam a chamber**: nutrients idle for five minutes become spoilage, which a first version of this cell let fill an egg chamber's only output slot (status `full_output`) and the dead-end belts. Six egg-chamber arms and two belt-end arms, all spoilage-only filters, put it in steel chests.
- **Keep-alive**: once no pack chamber has finished a craft for a minute, a pulse every 10 minutes (14 s, a little more than one egg craft) lets every return arm turn, so every lineage crafts and its eggs are renewed (a craft gives fresh eggs). Its effect over a long stall is not demonstrated: see the stall test below. The burner arm eats eggs above 24 in the cell and above 2 in lineage A; the burner is a boiler and one steam engine on the grid (the engine is a secondary source, so it runs when the grid needs it).
- **Egg cap**: the return arm of a lineage (E2 to E1) works only while the lineage holds fewer than 3 eggs (the three lineages together are held to about 9 eggs at rest; the brief's setpoint was 12). The pack arm of a lineage works only while the lineage keeps 3 eggs, its pack chamber holds a bioflux and fewer than 150 packs (so no egg waits in a chamber that cannot craft).
- **Alarm**: a speaker and a display panel fire when the cell holds one egg or fewer, or when the nutrients in the egg chambers are under 120 or the tank under 5,000 water for 2 minutes. (The alarm cannot tell one starved chamber from the sum; it watches the sum.)
- **Clear yard, wall ring, lasers**: nothing but this cell's own entities inside the ring (no roboport, no active-provider chest); eight laser turrets at (172,76) (182,76) (192,76) (172,87) (192,86) (172,96) (182,97) (188,97); three of the brief's places moved, (172,86) to (172,87), (182,96) to (182,97) and (192,96) to (188,97), to clear belt rows and the water station, range 24, no ammunition.

## Controls (circuit)

- Every chamber reads its contents (items inside, the egg in the craft not counted) onto a **green** wire net through all nine chambers (the cell's eggs) and onto a **red** net inside its lineage.
- Return arms (E2 to E1): enabled while `pentapod-egg < 3` on the lineage net plus the pulse net. Pack arms (E2 to P): a decider per lineage outputs 1 while `bioflux >= 1`, `pentapod-egg >= 3` and `packs < 150`. Burner arm: a decider outputs 1 while eggs in the cell >= 24 and lineage A's eggs > 2.
- Timer: an arithmetic combinator counting ticks with a decider that resets it at 36,000 (10 min); a second counter of ticks since a pack chamber last finished a craft (reset by its craft pulse); a decider puts `pentapod-egg = -100` on the pulse net for 840 ticks at the start of each period when that counter is at least 3,600.
- Alarm: decider (nutrients, water), counter with gate (2 minutes = 7,200 ticks), decider (clock or eggs <= 1), speaker and panel.
- Nothing is wired to the outside.

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (62 technologies) plus laser weapons damage 1-6 and laser shooting speed 1-7 with their prerequisites (14); inserter capacity bonus zero; modules put in as the blueprint requests (a real build gets them from bots). Surface: Gleba (pressure 2000), enemy not peaceful. Each scenario is its own game with a fresh import of this string; bioflux is offered at its panel figure, nutrients with both lanes full, the three chests are kept topped up to 480 barrels each (the player stocks them) and the return chests are emptied every minute, the pack gate belt is emptied every four ticks unless a phase says it is blocked. One market egg with 45 nutrients is put in the first egg chamber of every lineage (three eggs in all).

- **Dry** (10 minutes, no egg anywhere): nothing crafted (0 crafts), no wriggler, every chamber fuelled with nutrients, every pack chamber holding bioflux, the tank full (25,000 water, 606 barrels used to fill it), water in all six egg chambers.
- **Ramp** (three market eggs): all lineages crafted; the cell held 40 s to 6 eggs, 40 s to 9, 55 s to 12 (the brief expected about 40 s for 12 from one egg); peak 23 eggs.
- **Steady** (10 minutes warm-up, then 30 measured): **59.5 packs a minute** (floor 57, ceiling 63), 19.7 egg crafts and 34.2 pack crafts a minute, **net eggs 34.2 a minute**; fed 34.5 bioflux and 918.3 nutrients a minute; 23.6 barrels a minute. Eggs in the cell (counted every second: items in chambers and inserter hands; the egg inside a craft is not counted): mean 12.8, **peak 23**, above 12 for 53.8% of the seconds; per lineage at most 8. Oldest egg 1.3 minutes. No wriggler.
- **Stall 10** (pack sink blocked 10 minutes after the warm-up; shorter than the 15-minute egg life, so it shows that the cell stops cleanly and restarts, not that the keep-alive works over a long stall): oldest egg 8.9 minutes, 0 wrigglers, the cell held up to 36 eggs, and 60.4 packs a minute after release.
- **Forced hatch** (one egg stack in each lineage set to 99.98% spoiled): 6 wrigglers appeared and the last died 2.08 s after appearing; 0 chambers lost.
- **Burst** (every egg in the cell set to 99.98% spoiled once the cell held 12 eggs or more; 12 eggs held, 12 touched): 12 wrigglers appeared, the last died 4.1 s after appearing, **1 chamber lost** (a wriggler got to a chamber first).
- **Lineage A destroyed** (14 minutes after the warm-up): B and C go on, 39.2 packs a minute (two thirds of 60 is 40), 6 chambers standing, peak 15 eggs.

Seed figure (price of a start): 3 market eggs, 135 nutrients; the alarm fires at the very start (no egg) and when a lineage dies.

## What did not pass, and what the brief expected

- **Eggs in the cell never above 12 (brief test b)**: not met. The cell holds on average 12.8 eggs and peaks at 23: the eggs sit in the chambers' slots between the arms, and up to six crafts can finish together, each adding 2.74. In an exploratory sweep with the egg in each craft counted, a cap of two per lineage kept the peak at 12 and cost about 18% of the packs (48.7 a minute); the published caps keep the rate. The harness bound is 24 eggs.
- **Stalled pack sink for 40 minutes (brief test c)**: **not met**, run and failed. With the pack chambers stopped, the eggs have nowhere to go: each keep-alive craft adds eggs, the one burner (lineage A only, and only while the grid draws steam) did not keep the count down, eggs age past 15 minutes and hatch (the run on this string: eggs up to 36, 46 wrigglers, all killed by the lasers, two chambers lost, no lineage recovered after the release). The 10-minute stall passes. A long stall needs a larger pack buffer outside (brief 7's chest holds 160 minutes) or more egg sinks; this design does not survive a pack stall of 40 minutes with no pack taken.
- **Cross-seeding** and the circuit-enabled cross inserters: not built; the three lineages are seeded by hand.
- **Not tested**: the optional second market egg per lineage (66 nutrients and 10 steel).

## Open numbers (the brief's list)

- Chambers: 15 biochambers' worth in the loop overall; this blueprint holds nine (six egg, three pack) and one assembling machine 3.
- Spawn behaviour with no free tile: not tested natively (every hatch found room inside the yard).
- The biochamber water connection does **not** pass fluid through: each chamber has one active input box with two connection points on the same face (both input only); the egg recipe needs one pipe tile per chamber. Native test: a pipe on one point and a pipe beyond the other stayed dry.
- Turret damage against 50% laser resistance, measured: the burst killed 12 wrigglers (400 health each) within 4.1 s with eight lasers at the owner's research.
- Nutrient access to every face: solved with three rows and corridors; the nutrient rows end in spoilage chests.

## What to preserve

- The wall ring (all 93 stones) and the three belt gaps; the eight lasers.
- Stack size 1 and the egg filter on the ten egg inserters; the spoilage filters on the eight spoilage arms.
- The return arms and pack arms are circuit controlled: do not remove their wires; the pulse, caps and alarm need the wires in the blueprint as built.
- Keep belts and chests inside the yard free of eggs: never put an inserter, belt or chest next to a chamber of this cell.
- The panels (they are the labels).

## Start and operation

1. Build it, connect power, connect the bioflux and nutrient belts and the pack exit, put the modules in (bots deliver them from the blueprint's requests), and fill the three barrel chests with water barrels.
2. Wait for the tank to fill (it was full within the 10-minute dry run) and the nutrients to reach every chamber.
3. Put 45 nutrients and one market egg in the first egg chamber of each lineage (A (176,80), B (176,86), C (176,92)). Allow about 10 minutes to reach the full rate (the warm-up of the steady test averaged 55.4 packs a minute over its 10 minutes).
4. Empty the spoilage chests (six: (173,80), (179,77), (177,89), (179,89), (186,83), (186,95)) and the three return chests now and then; keep the barrel chests full.

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/06-egg-cell/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/06-egg-cell/audit.mjs        # static audit (37 checks)
node scripts/agri-supplies/06-egg-cell/native.mjs       # native protocol, 7 scenarios (needs the installed game)
node scripts/agri-supplies/06-egg-cell/native.mjs --explore --modes stalled   # the 40-minute stall of the brief (fails, see above)
node --test tests/agri-06-egg-cell.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/06-egg-cell/prototypes.json`, runs one game at a time in a private profile under `.cache/egg-cell/` (or `EGG_CELL_RUN_ROOT`) and waits while 4 headless games run (`EGG_CELL_HEADLESS_CAP`). It never touches your game, saves or mods.
