# Egg cell, revision 6 · 60 agricultural science packs a minute from three sealed pentapod lineages, crates only

**Native-tested** in Factorio 2.1.25 Space Age on a Gleba surface for the exact string in `blueprint.txt` (SHA-256 `ceb30f74688e741c6c87504b6a36b0dbec35f1f497e7ed7bd698315abd61418f`): 9 scenarios passed (dry, ramp, steady, stall, hatch, burst, killed, robots, robots-one); seven of them with the robots modelled, two with real logistic robots. Report: `native-report.json`. Four figures of the brief are **not met as written** (the 12-egg cap, the nutrient robot throughput of one roboport, the stalled pack sink without an overflow chest, cross-seeding): see "What did not meet the brief".

The only place pentapod eggs exist. Three independent lineages (A, B, C), each a pair of egg chambers (recipe `pentapod-egg`: 1 egg, 30 nutrients and 60 water make 2 eggs, a net gain of 1.74 with the productivity of the modules) and one pack chamber (`agricultural-science-pack`: 1 bioflux and 1 egg make 1.74 packs). Nine biochambers with four productivity-module-2 each (speed 1.2, productivity +74%), a closed 25 x 25 yard with a stone wall ring, eight laser turrets, a barrel water station and an egg burner. **Revision 6 rules**: no belts anywhere; every hand-off in or out of the cell is a chest that robots fill or empty (nutrients and bioflux into requester chests, packs and spoilage out of passive provider chests); the robots are unlimited with worker robot storage 2 (3 items a trip) and speed 4; eggs are never in a chest, a robot or a belt. Water arrives in barrels you stock by hand. Supersedes nothing: the belt version (`blueprint-sources/agri-supplies/06-egg-cell/`) is untouched.

## Numbers, from the pinned prototypes (`scripts/agri-supplies/rev6/06-egg-cell/prototypes.json`)

- Egg chamber craft: 12.5 s at speed 1.2; one craft uses 1 egg and gives 2.74 (productivity does not apply to the egg that goes back in): **net +1.74**. Pack chamber craft: 3.3 s, 1.74 packs. Each chamber burns 0.85 nutrients a second while crafting.
- At 60 packs a minute: 34.5 pack crafts and 19.8 egg crafts a minute; six egg chambers do at most 28.8 (duty 0.69), three pack chambers 54.0 (duty 0.64). **Net eggs 34.5 a minute.**
- Inputs a minute: **nutrients 902.8** (egg chambers 134.2 each, pack chambers 32.6 each as fuel), **bioflux 34.5** (11.5 per pack chamber), **water 1,189** (4.0 barrels a minute per egg chamber, 23.8 in all).
- Requests: 100 nutrients (one full stack) in each of the two requester chests of an egg chamber (200 in all; two minutes of its demand would be 268, but a request above one stack puts a second stack in the chest that the arms never draw from first: it ages and spoils, the first version of this cell lost a quarter of its nutrients that way and filled its chests with spoilage), 66 nutrients and 23 bioflux for a pack chamber (two minutes). Nutrients spoil in 5 minutes, bioflux in 120, packs in 60: a pack chest holds at most 600 packs (3 slots of 200), 30 minutes of one pack chamber, half the shelf life.
- Output: **60 agricultural science packs a minute** (20.0 per pack chamber, into PK_A, PK_B, PK_C).
- Eggs spoil in 15 minutes (54000 ticks) into one big premature wriggler (400 health, 50% laser resistance, melee 9 physical + 9 poison every 26 ticks), within 5 tiles of the egg.
- Footprint **25 x 25 = 625 tiles** (the yard, wall ring included), 294 entities: 3 arithmetic-combinator, 1 assembling-machine-3, 9 biochamber, 1 boiler, 13 decider-combinator, 6 display-panel, 49 fast-inserter, 8 laser-turret, 12 passive-provider-chest, 54 pipe, 4 pipe-to-ground, 1 programmable-speaker, 18 requester-chest, 1 steam-engine, 9 steel-chest, 96 stone-wall, 1 storage-tank, 8 substation.

## Layout

Blueprint tile (0,0) is world tile (170,74); paste it with that tile on (170,74) and every coordinate below is a world tile (the entity centre is the tile plus 0.5).

```
    0123456789012345678901234   (x - 170 .. 194, last digit)
  74 WWWWWWWWWWWWWWWWWWWWWWWWW
  75 WLL##Ddddd.LL....DcccLL.W
  76 WLL##=====.LL=====nnnLL.W
  77 W=p.p=RRP=..D=RRP=AAAwc.W
  78 W=ggg=nns=====nns=AAAwc.W
  79 W=ggg=BBB=##d=BBB=AAAwc.W
  80 W=ggg=BBB=##d=BBB=TTT...W
  81 W=ggg=BBB=RRP=BBBdTTT.##W
  82 W=gggpn.s=nns=n.sdTTT.##W
  83 W=bbbeBBB=BBB=BBB.BBBwP.W
  84 W=bbb.BBBwBBB=BBBwBBBwc.W
  85 WLL..pBBB.BBB=BBB.BBBLL.W
  86 WLL..=ssn..nn=ssn.ssnLL.W
  87 W....=RRP..cP=RRPDRRPd##W
  88 W....=BBB.BBB=BBBwPadd##W
  89 W..##=BBBwBBBwBBBwcaddadW
  90 W..##=BBBeBBB.BBB.adddadW
  91 W....dssn.ssn.ssnDadd.d!W
  92 W....dRRP.RRP.RRPd..##dDW
  93 W..........##....d..##..W
  94 W..##......##...........W
  95 WLL##......LL........LL.W
  96 WLL........LL........LL.W
  97 W.......................W
  98 WWWWWWWWWWWWWWWWWWWWWWWWW
```

`W` stone wall, `L` laser turret, `B` biochamber, `A` assembling machine 3, `T` storage tank, `b` boiler, `g` steam engine, `R` requester chest, `P` passive provider chest, `c` plain steel chest, `#` substation, `D` display panel, `n e s w` fast inserter (the way it picks up from), `=` pipe, `p` pipe to ground, `d a` decider and arithmetic combinator, `!` speaker. World tiles: x east, y south; the yard is x 170-194, y 74-98.

Three lineages: **A** (west pair stacked vertically at x 176-178, pack chamber east of the lower egg chamber), **B** (the same mirrored at x 184-190) and **C** (a horizontal row on y 88-90). Each pair has its one-tile gap (A and B at y=82, C at x=179) for the egg loop: E1 to E2 and E2 to E1, direct inserters; E2 to P is one more direct inserter (A (179,84), B (187,84), C (183,89)). Every other face of a chamber is for crates: an egg chamber has two requester chests (nutrients) and one spoilage chest, a pack chamber a nutrient requester, a bioflux requester, a pack chest, an overflow chest and a spoilage chest. All requester and provider chests stand at y <= 92 (centre y <= 92.5), inside the logistic area of the existing roboport (173,68), which stays.

## Chambers (world tiles)

| Chamber | Recipe | Top-left tile | Centre | Water face | Water pipe tile |
| --- | --- | --- | --- | --- | --- |
| A E1 | pentapod-egg | (176,79) | (177.5, 80.5) | east | (179,79) |
| A E2 | pentapod-egg | (176,83) | (177.5, 84.5) | east | (179,83) |
| A P | agricultural-science-pack | (180,83) | (181.5, 84.5) | north | - |
| B E1 | pentapod-egg | (184,79) | (185.5, 80.5) | west | (183,81) |
| B E2 | pentapod-egg | (184,83) | (185.5, 84.5) | west | (183,85) |
| B P | agricultural-science-pack | (188,83) | (189.5, 84.5) | north | - |
| C E1 | pentapod-egg | (176,88) | (177.5, 89.5) | west | (175,90) |
| C E2 | pentapod-egg | (180,88) | (181.5, 89.5) | east | (183,88) |
| C P | agricultural-science-pack | (184,88) | (185.5, 89.5) | north | - |

Centres are exactly the brief's. A chamber has one active water input; its direction is chosen so that the pipe tile (last column) is a free tile on a free side. The biochamber does not pass fluid through, so the water network goes around: pipe columns at x=179 (A) and x=183 (B and C's east chamber), the west column x=175 (C's first chamber and the burner, with underground pieces under the burner arm), the north rows y=76 and y=78 to the water station.

## Ports (every one is a chest; coordinates are world tiles, the chest centre is the tile plus 0.5)

**Nutrients in** (requester chests; each request is one stack for an egg chamber's chests, two minutes for a pack chamber):

| Port | Chamber | Item | Tile | Centre | Request | Rate |
| --- | --- | --- | --- | --- | ---: | ---: |
| RQ-N-A1a | A1 | nutrients | (176,77) | (176.5,77.5) | 100 | 67.1/min |
| RQ-N-A1b | A1 | nutrients | (177,77) | (177.5,77.5) | 100 | 67.1/min |
| RQ-N-A2a | A2 | nutrients | (176,87) | (176.5,87.5) | 100 | 67.1/min |
| RQ-N-A2b | A2 | nutrients | (177,87) | (177.5,87.5) | 100 | 67.1/min |
| RQ-N-AP | AP | nutrients | (180,81) | (180.5,81.5) | 66 | 32.6/min |
| RQ-N-B1a | B1 | nutrients | (184,77) | (184.5,77.5) | 100 | 67.1/min |
| RQ-N-B1b | B1 | nutrients | (185,77) | (185.5,77.5) | 100 | 67.1/min |
| RQ-N-B2a | B2 | nutrients | (184,87) | (184.5,87.5) | 100 | 67.1/min |
| RQ-N-B2b | B2 | nutrients | (185,87) | (185.5,87.5) | 100 | 67.1/min |
| RQ-N-BP | BP | nutrients | (188,87) | (188.5,87.5) | 66 | 32.6/min |
| RQ-N-C1a | C1 | nutrients | (176,92) | (176.5,92.5) | 100 | 67.1/min |
| RQ-N-C1b | C1 | nutrients | (177,92) | (177.5,92.5) | 100 | 67.1/min |
| RQ-N-C2a | C2 | nutrients | (180,92) | (180.5,92.5) | 100 | 67.1/min |
| RQ-N-C2b | C2 | nutrients | (181,92) | (181.5,92.5) | 100 | 67.1/min |
| RQ-N-CP | CP | nutrients | (184,92) | (184.5,92.5) | 66 | 32.6/min |

**Bioflux in** (requester chests):

| Port | Chamber | Item | Tile | Centre | Request | Rate |
| --- | --- | --- | --- | --- | ---: | ---: |
| RQ-B-A | AP | bioflux | (181,81) | (181.5,81.5) | 23 | 11.5/min |
| RQ-B-B | BP | bioflux | (189,87) | (189.5,87.5) | 23 | 11.5/min |
| RQ-B-C | CP | bioflux | (185,92) | (185.5,92.5) | 23 | 11.5/min |

**Packs out** (passive provider chests, 3 slots, packs only; brief 7 picks them up):

| Port | Chamber | Item | Tile | Centre | Cap | Rate |
| --- | --- | --- | --- | --- | ---: | ---: |
| PK-A | AP | agricultural-science-pack | (182,81) | (182.5,81.5) | 600 | 20/min |
| PK-B | BP | agricultural-science-pack | (190,87) | (190.5,87.5) | 600 | 20/min |
| PK-C | CP | agricultural-science-pack | (186,92) | (186.5,92.5) | 600 | 20/min |

**Spoilage out** (passive provider chests, spoilage only; a spoilage recycler or you takes it):

| Port | Chamber | Tile | Centre |
| --- | --- | --- | --- |
| SP-A1 | A1 | (178,77) | (178.5,77.5) |
| SP-A2 | A2 | (178,87) | (178.5,87.5) |
| SP-AP | AP | (182,87) | (182.5,87.5) |
| SP-B1 | B1 | (186,77) | (186.5,77.5) |
| SP-B2 | B2 | (186,87) | (186.5,87.5) |
| SP-BP | BP | (192,83) | (192.5,83.5) |
| SP-C1 | C1 | (178,92) | (178.5,92.5) |
| SP-C2 | C2 | (182,92) | (182.5,92.5) |
| SP-CP | CP | (188,88) | (188.5,88.5) |

**Overflow chests** (plain steel chests, packs only, never in the logistic network; you empty them after a stall):

| Port | Chamber | Tile | Centre |
| --- | --- | --- | --- |
| OV-A | AP | (181,87) | (181.5,87.5) |
| OV-B | BP | (192,84) | (192.5,84.5) |
| OV-C | CP | (188,89) | (188.5,89.5) |

**Water barrels** (hand fed): three steel chests (188,75) (189,75) (190,75) (480 barrels each, 1,440 barrels = 72,000 water, about 60 minutes at 23.8 barrels a minute, plus the 25,000 tank, about 21 minutes); the three return chests for the empties (192,77) (192,78) (192,79). Station: three arms into one assembling machine 3 (recipe `empty-water-barrel`, 3x3 at x 188-190, y 77-79), water out at its west face into the pipe column x=187, the storage tank at x 188-190, y 80-82 on the same column.

**Power**: the entry substation (173,75) (2x2, labelled by the display panel `POWER: connect substation` at (175,75)); put the outside substation at world tile (173,72) (2x2, north of the wall) or anywhere within 18 tiles wire reach; the other substations are joined to the entry by copper wire inside the cell. The lasers draw 24 kW each idle and 3.8 MW each while firing.

**Pack arms and overflow arms** (pack chamber to chest; both filtered to packs):

| Lineage | Pack arm | Pack chest | Overflow arm | Overflow chest |
| --- | --- | --- | --- | --- |
| A | (182, 82) | PK_A (182, 81) | (181, 86) | OV_A (181, 87) |
| B | (190, 86) | PK_B (190, 87) | (191, 84) | OV_B (192, 84) |
| C | (186, 91) | PK_C (186, 92) | (187, 89) | OV_C (188, 89) |

## Containment rules (all checked by the static audit, 42 checks)

- **Sealed cell**: a closed stone wall ring on all 96 tiles of the outline, no gate. Nothing crosses the wall except what robots carry over it.
- **Direct inserters only**: every egg stands in a chamber, in the boiler (fuel) or in the hand of one of ten inserters. The egg arms are filtered to `pentapod-egg`, set to stack size 1, pick from a chamber and drop into a chamber (or the boiler). Every other inserter that picks from a chamber is filtered to exactly one item that is not an egg (spoilage or agricultural science packs); every inserter that drops into a chest is filtered the same way. No chest, robot or belt can hold an egg: the sweep of the native test finds none in any second.
- **Clear yard**: nothing but this cell's own entities inside the ring; no roboport and no active provider chest; requesters and passive providers only, all at y <= 92.5.
- **Egg cap** (circuit on the chambers' contents): the first egg chamber of a lineage and the return arm work only while the lineage holds few eggs (below 3 for the chamber, below 2 for the return arm). The second egg chamber is never gated: a gated E2 would lock eggs inside itself (the first version of this control did and the lineage died).
- **Keep-alive**: after one minute without a pack craft, a pulse every 10 minutes (14 s, a little more than one egg craft) opens every gate: every lineage crafts, so no egg waits 15 minutes.
- **Burner**: a boiler and one steam engine at (172,78)-(174,84) west of lineage A; a filter arm (175,83) from A's second egg chamber feeds it while the cell holds 18 or more eggs and lineage A more than 2. The engine is on the grid, so it burns what the grid asks of it: it is a secondary sink only.
- **Overflow**: a stalled pack sink does not stall the cell. While a pack chest is full (600 packs) the pack chamber's second filtered arm drops packs into its overflow chest (9,600 packs, 8 hours of one chamber), so the egg flow, the keep-alive and the controls go on as usual.
- **Spoilage**: nutrients idle for 5 minutes turn to spoilage, which fills a chamber's output slot and stops it. Every egg chamber and pack chamber has one spoilage-only arm into a passive provider chest.
- **Alarm**: a speaker and a display panel fire when the cell holds one egg or fewer, when the nutrients in the chambers are under 120 or the tank under 5,000 water for 2 minutes, or when a pack chest holds 480 packs (80%).
- **Lasers**: eight laser turrets at exactly the brief's places (172,76) (192,76) (172,96) (192,96) (172,86) (192,86) (182,76) (182,96), range 24, no ammunition.

## Controls (circuit)

- Every chamber reads its contents (the egg inside a craft not counted) onto a **green** net through all nine chambers (the eggs of the cell; the pulse and the 80% flags ride on it) and, inside a lineage, the two egg chambers onto a **red** net (the lineage's eggs).
- Per lineage a decider puts `signal-G` on the red net while the lineage has fewer than 3 eggs or the pulse lasts; E1 and the return arm read it, the return arm also counts the lineage's eggs itself (below 2). The pack arms (E2 to P) work while the pack chamber holds a bioflux.
- Timer: an arithmetic combinator counting ticks and a decider that resets it at 36000 (10 min); a second counter of ticks since a pack chamber last finished a craft; a decider puts `signal-K` on the green net for 840 ticks at the start of each period when that counter is at least 3600.
- Each pack chest is wired to its overflow arm (enabled at 600 packs) and to a decider that raises `signal-Q` at 480.
- Burner: a decider (cell eggs >= 18 and lineage A eggs > 2) enables the burner arm. Alarm: decider (nutrients, water), counter with gate (2 minutes), decider (clock, eggs <= 1 or a pack chest at 80%), speaker and panel.
- Nothing is wired to the outside.

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (64 technologies) plus laser weapons damage 1-6, laser shooting speed 1-7, logistic robotics, worker robot speed 1-4 and storage 1-2 with their prerequisites; inserter capacity bonus zero; modules put in as the blueprint requests them (a real build gets them from bots). Surface: Gleba (pressure 2000), enemy not peaceful. Each scenario is its own game with a fresh import of this string. The robots of the seven first scenarios are a model (the requesters are served by one 10 second trip for what was missing, unlimited robots, the pack chests and spoilage chests emptied once a second); the scenarios `robots` and `robots-one` use real logistic robots. The three lineages are started by hand one after the other (A at once, B 7 s and C 13 s later), each with one market egg and 45 nutrients in the first egg chamber. Barrels: the three chests are kept topped up to 480 each and the return chests emptied every minute.

- **(g) Chest sweep**: every second of every scenario every chest, every robot, every item on the ground and the hand of every inserter that is not an egg arm was searched for a pentapod egg: 15,000 sweeps, **0 eggs found**.
- **Dry** (10 minutes, no egg anywhere, requesters full): nothing crafted (0 crafts), no wriggler, every chamber fuelled, every pack chamber holding bioflux, the tank full (25,000 water, 669 barrels used to fill it), water in all six egg chambers, no spoilage left in a chamber. An idle cell is not free: after 5 minutes the nutrients in the chambers and the requester chests turn to spoilage, the robots bring a full request again and the chambers' arms clear their own: the nutrient supply measured 222.0 a minute while nothing was made (459 spoilage items taken out in 10 minutes). The spoilage that stays in a requester chest is not cleared by the cell: after a long outage take it out by hand.
- **(a) Ramp** (240 nutrients already in the requesters, three market eggs): the cell held 50 s to 6 eggs, 60 s to 9, 65 s to 12 (the brief expected about 40 s for 12 from one egg); peak 13 eggs.
- **(b) Steady** (10 minutes warm-up at 55.3 packs a minute, then 30 measured minutes): **59.7 packs a minute** (floor 57, ceiling 63), 19.7 egg crafts and 34.3 pack crafts a minute, **net eggs 34.3 a minute**; the requesters took 894.3 nutrients (the model's deliveries) and 34.2 bioflux a minute, the chambers used 893.8 nutrients and 34.3 bioflux (production statistics: nothing is lost to spoilage); 23.5 barrels a minute; 0.0 spoilage a minute out of the chambers. Eggs counted every second (items in chambers and in egg-arm hands): mean 7.2, **peak 14**; the controlled count (chamber contents on the green net) mean 7.1, peak 14, above 12 in 0.9% of the seconds. Per lineage at most 5. Oldest egg 0.9 minutes. No wriggler.
- **(c) Stalled pack sink for 40 minutes** (the robots take no pack after a 10 minute warm-up): the pack chests filled to 600, 600, 600 packs and the overflow chests took the rest (196, 196, 195 packs); **0 wrigglers**, oldest egg 0.9 minutes, 9 chambers standing, peak 14 eggs; 60.8 packs a minute after the release.
- **(d) Forced hatch** (one egg stack in each lineage set to 99.98% spoiled): 5 wrigglers appeared and the last died 1.82 s after appearing; 0 chambers lost.
- **(e) Burst** (the cell raised to 12 eggs, every egg set to 99.98% spoiled; 12 touched): 12 wrigglers appeared, the last died 4.17 s after appearing, 0 chambers lost. The eight lasers killed 12 wrigglers of 400 health at 50% laser resistance in 4.17 s: the measured damage per laser is at least 400 x 12 / (8 x 4.17) = 144 health per second, the brief's estimate was 158.
- **(f) Lineage A destroyed** (14 minutes after the warm-up): B and C go on, 39.7 packs a minute (two thirds of 60 is 40), 6 chambers standing, peak 9 eggs.
- **Real robots** (scenario `robots`: the existing roboport (173,68) and one more at (183,68), 100 robots with speed 4 and storage 2, requesters empty at the start; provider chests where the nutrient and bioflux lines stand, a requester of packs for the labs): **59.5 packs a minute** reach the labs, the robots took 894.5 nutrients and 34.2 bioflux a minute from the providers, on average 50.8 robots away from their roboports (at most 69), the emptiest nutrient requester held 58 and the emptiest bioflux requester 19; no egg in any chest or robot.
- **The existing roboport alone** (scenario `robots-one`, the same 100 robots): **39.0 packs a minute**, 691.7 nutrients a minute taken (the cell needs 902.8); 100.0 robots away on average, the emptiest nutrient requester held 0. The robots wait for the 4 charging pads of one roboport; more robots do not help (an exploration with the first version of the requests, not in the report: 60 robots 41 packs a minute, 100 robots 37, 200 robots 16). **A second roboport next to the first restores the full rate**; the brief's "robots unlimited" is true of the robots, not of their charging pads.

## What did not meet the brief

- **Eggs in the cell never above 12**: not met as a hard cap. The controlled count is held to 12 in 99.1% of the seconds (mean 7.1, peak 14); with the egg arms' hands the peak is 14. Several simultaneous crafts each add 2 or 3 eggs; a stricter gate (below 2 eggs per lineage) locked eggs inside the chambers and the lineage died. The brief's cap fixes 12 as the setpoint; the circuit holds the mean at 7.1.
- **Stalled pack sink for 40 minutes**: passes only because of the **overflow chests, which the brief does not have**. Without them the pack chests (cap 600 packs, 30 minutes) fill, the pack chambers stop and the cell cannot dispose of its eggs (the belt version of this cell failed this test the same way). An overflow chest per pack chamber holds 8 hours; empty it after a stall (the packs in it spoil after an hour). The pack chests' cap and the 80% alarm are as briefed.
- **Burner**: one boiler and one steam engine take eggs from lineage A only, and only as much as the grid asks of the engine; lineages B and C have no burner (their second egg chambers have no free face to a boiler). The overflow chests, not the burner, carry a stall.
- **Cross-seeding** (the brief's optional cross inserters enabled during the ramp): not built; no direct inserter can span the corridors between lineages. The three lineages are started by hand.
- **Robots**: the nutrient flow of 902.8 a minute needs a second roboport beside the existing one (see above); the brief's one roboport with unlimited robots delivers 691.7 a minute in the game.
- **Idle waste and spoilage in requesters**: an idle cell turns its requester stock to spoilage every 5 minutes; the spoilage in a requester chest is never taken out.
- **Not tested**: the optional second market egg per lineage (66 nutrients and 10 steel); the spawn position of a wriggler with no free tile (every hatch found room inside the yard).

## Open numbers (the brief's list)

- **Spawn behaviour with no free tile**: not tested natively (every hatch found room inside the yard).
- **Water pipe pass-through**: a biochamber does not pass fluid through (each egg chamber has one active input box); the network is built around the chambers, pipe-to-ground pieces go under inserters and the engine's steam end (checked natively: water in every egg chamber and the boiler).
- **Nutrient robot throughput into the yard (902.8 a minute, 300 trips a minute)**: measured with real robots: 894.5 a minute with two roboports, 691.7 a minute with the existing roboport alone.
- **Laser damage**: at least 144 health per second per laser against the 50% resistance (the brief's estimate 158).

## What to preserve

- The closed wall ring (all 96 stones) and the eight lasers.
- Stack size 1 and the egg filter on the ten egg inserters; the single-item filters (spoilage, packs) on every other inserter that picks from a chamber or drops into a chest.
- The circuit wires: the gate, the return cap, the pack arms, the overflow arms, the burner, the pulse and the alarm need them as built.
- Keep requesters, providers and plain chests inside the yard free of eggs: never put an inserter, belt or chest next to a chamber of this cell, and never add a robot-reachable chest inside the yard that an egg arm could drop into.
- The panels (they are the labels).

## Start and operation

1. Build it, connect power at the entry substation, put the modules in (bots deliver them from the blueprint's requests), fill the three barrel chests with water barrels. Provide nutrients and bioflux by robots from the nutrient and bioflux chests of briefs 4 and 5 (the requests in this blueprint ask for them); a second roboport beside the existing one is needed for the full rate.
2. Wait for the tank to fill (it was full within the 10 minute dry run) and the requesters to fill.
3. Put 45 nutrients and one market egg in the first egg chamber of each lineage (A (176,79), B (184,79), C (176,88)), a few seconds apart. About 10 minutes to the full rate.
4. Keep the barrel chests full and empty the three return chests; take the spoilage chests (nine) and, after a stall, the three overflow chests to the recycler or to a bin.

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/rev6/06-egg-cell/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/rev6/06-egg-cell/audit.mjs        # static audit (42 checks)
node scripts/agri-supplies/rev6/06-egg-cell/native.mjs       # native protocol, 9 scenarios (needs the installed game)
node --test tests/agri-rev6-06-egg-cell.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/rev6/06-egg-cell/prototypes.json`, runs one game at a time in a private profile under `.cache/egg-cell-rev6/` (or `EGG_CELL6_RUN_ROOT`) and waits while 4 headless games run (`EGG_CELL6_HEADLESS_CAP`). It never touches your game, saves or mods.
