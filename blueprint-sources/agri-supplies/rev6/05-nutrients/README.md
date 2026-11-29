# Agricultural loop 5, revision 6: nutrient chamber NC and spoilage recycler SR (no belts, crates)

**Qualified** in Factorio 2.1.25 Space Age on a Gleba surface for the exact string in `blueprint.txt` (SHA-256 `b5b0522145ebfaaf83e114381c091ef17288603ad4d264e90c65601b92f9218a`): the native protocol passed in all 4 scenarios (steady with the black start, spoilage, capped, limit), with one charging stand-in beside the existing roboport (see "What the robots need"). Report: `native-report.json`. Not yet placed in the player's save.

Makes **nutrients from bioflux** (NC) and **from spoilage** (SR) for the closed agricultural loop of Factorio 2.1.25 Space Age, save surface `nauvis` (EverythingOnNauvis strips the surface conditions, so every recipe runs). **No belt anywhere.** Bioflux reaches NC directly from the bioflux chamber BF1 (two bulk inserters of brief 4); every other hand-off is passive provider chest, robots, requester chest, inserter. Laid out in world tiles inside the cleared area x165-195, y50-72; footprint 10 x 12 = 120 tiles, 23 entities. Fixed recipes; one circuit condition on each of the three output inserters.

## The numbers (from the pinned prototypes)

- Chamber (both): biochamber with **4 x productivity-module-2**: speed 1.2, productivity 1.74x (base 0.5 + 4 x 0.06), burns 0.85 nutrients a second while crafting (500 kW x (1 + 4 x 0.6) = 1.7 MW; nutrients are 2 MJ).
- **NC**, `nutrients-from-bioflux`: 5 bioflux make 40 nutrients in 2 s; at speed 1.2 a craft takes 1.667 s and gives **69.6 nutrients**. Maximum 36.0 crafts a minute = 2,506 nutrients from 180 bioflux. The loop needs 15.2 crafts (duty 42.2%): **1058.0 nutrients a minute** from **76.0 bioflux a minute**.
- **SR**, `nutrients-from-spoilage` (technology agriculture): 10 spoilage make 1 nutrient in 2 s, productivity allowed, **the output is 50% spoiled** (2.5 minutes of life left). At speed 1.2 a craft takes 1.667 s and gives 1.74 nutrients. At its maximum SR takes **360 spoilage a minute (6 a second)**, makes 62.6, burns 51: net +11.6 a minute. At the design rate of 25 spoilage a minute it makes 4.35, burns 3.54: net +0.81. **The return is a disposal service, not a supply.**
- Balance: consumers N1 24.2, N2 24.2, N3 19.4, N4 (BF1) 46.5, N5 (BF2) 21, the yard 902.0 (6 egg chambers x 134, 3 pack chambers x 32.7), NC's own fuel 21.5, SR's fuel 3.5, less SR's return 4.4: **1058.0 nutrients a minute** (the brief rounds it to 1,060). Robot trips: 347 a minute (3 items a trip), about 6 a second.

## Ports (final tile coordinates)

A tile (x, y) has its centre at (x + 0.5, y + 0.5). **World frame**: the save surface; the blueprint's own frame has (0,0) at the footprint's top-left tile, which is world tile (180,53); a blueprint tile (x, y) is world tile (x + 180, y + 53). Every port has a display panel with its text.

| Port | Item | Kind | World tile | Tile centre | Its inserter (centre) | Blueprint tile | Request or cap | Rate |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: |
| IN-BF1 | bioflux | direct: brief 4's two bulk inserters from BF1 into the west face of NC | (179,55) and (179,57) | (179.5,55.5) and (179.5,57.5) | - | (0,2) | - | 76/min |
| RQ-N6 | nutrients | requester chest | (181,53) | (181.5,53.5) | (181.5,54.5) | (1,0) | 44 | 21.5/min |
| RQ-N7 | nutrients | requester chest | (185,64) | (185.5,64.5) | (185.5,63.5) | (5,11) | 8 | 3.5/min |
| RQ-SP | spoilage | requester chest | (188,61) | (188.5,61.5) | (187.5,61.5) | (8,8) | 720 | 25/min |
| PN1 | nutrients | passive provider chest | (184,55) | (184.5,55.5) | (183.5,55.5) | (4,2) | 96 | 529/min |
| PN2 | nutrients | passive provider chest | (184,57) | (184.5,57.5) | (183.5,57.5) | (4,4) | 96 | 529/min |
| PN3 | nutrients | passive provider chest | (185,58) | (185.5,58.5) | (185.5,59.5) | (5,5) | 63 | 4.3/min |

- **NC** stands at (181.5,56.5) (tiles 180-182, 55-57), **SR** at (185.5,61.5) (tiles 184-186, 60-62), the substation (the one power entry) at tiles (182,59)-(183,60), its panel at (181.5,59.5).
- **IN-BF1** is brief 4's two bulk inserters at (179.5,55.5) and (179.5,57.5), BF1 (177.5,56.5) to NC's west face. They are not part of this blueprint (the native test stands them in): 76.0 bioflux a minute, 1.27 a second.
- **RQ-N6** (181.5,53.5) asks 44 nutrients (2 minutes of NC's fuel) and its fast inserter at (181.5,54.5) puts them into NC's fuel slot. **RQ-N7** (185.5,64.5) asks 8 for SR's fuel, inserter (185.5,63.5). **RQ-SP** (188.5,61.5) asks 720 spoilage (2 minutes of SR's maximum, 3.6 stacks of 200) and its **bulk** inserter at (187.5,61.5) feeds SR (6 a second at the maximum needs 3 items a swing).
- **PN1** (184.5,55.5) and **PN2** (184.5,57.5): nutrients out of NC by two bulk inserters at (183.5,55.5) and (183.5,57.5). **PN3** (185.5,58.5): SR's nutrients (50% spoiled, take them first: request them from the nearest chest) by a fast inserter at (185.5,59.5). Each output inserter has a circuit condition (nutrients in its own chest below the cap, a red wire from chest to inserter): **PN1 96, PN2 96, PN3 63**.

## Why the caps are 96, not 530 (a deviation from the brief, measured)

The brief caps PN1 and PN2 at 530 each (about a minute of output, to stay under half the shelf life of 5 minutes). In the native test PN1 stood at about 500 nutrients (5 stacks) that the robots did not draw down (they emptied PN2 first, the chest nearest the yard, and took the first stack of a chest while its inserter refilled it), so most of the chest sat for more than 5 minutes and **spoiled: about 100 nutrients a minute**, a tenth of the output (the conservation check lost 2,305 nutrients in 20 minutes and 3,003 in 30). The robots carried that spoilage to RQ-SP, NC ran at its bioflux limit (1,163 a minute) and the yard requesters never filled. A provider that holds **one stack** (nutrients stack to 100; a bulk inserter's hand adds up to 4) cannot hold a stale stack: caps **96, 96 and 63**. With them the same test makes 1058.7 nutrients a minute and nothing spoils.

**Brief 6 has the same trap**: a requester that asks more than one stack (the six egg chambers ask 268) keeps full stacks that its inserter never reaches. Measured with consumers whose inserters take from the first stack (the real behaviour; last 15 minutes of the steady scenario): **167 nutrients a minute spoiled in the six yard chests**, NC pushed to 1,179 a minute (its bioflux limit, +9%), the yard chests down to 19% of their request. The measured phases take from the stalest stack first (what a consumer must do) and say so; brief 6 needs a request of at most 100 per chest (or two chests per chamber, or an arrangement that takes the stalest stack first).

## What the robots need (the open number of the brief, measured)

Research: storage 2 (payload 3) and speed 4 (0.05 x 2.75 = 8.25 tiles a second): worker-robots-speed-1, worker-robots-speed-2, worker-robots-speed-3, worker-robots-speed-4, worker-robots-storage-1, worker-robots-storage-2. **The existing roboport (173,68) alone cannot carry the loop**: its charging stations recharge the robots slower than a trip at speed 4 spends. Measured with 200 robots and only that roboport (exploration runs of the same harness, not in the report): **564 nutrients a minute at most (188 trips a minute) in the black start and 444 a minute with every consumer taking all it is brought**, robots down to zero energy, the consumers' figures not met (the loop needs 347 trips). With **one more roboport** (no robots of its own) near the work, standing at (183,47) in the test, the same 200 robots deliver 1,157 a minute (386 trips) at the limit with 21 robots in flight on average and a lowest battery of 83 kJ of 1,500. **The report is for that setup**: one charging stand-in is part of the test protocol and not of the blueprint; the plan's "new roboports: 0" does not hold for the nutrient traffic alone (the other legs of the loop add more).

## Layout (10 x 12 = 120 tiles)

```
     x (last digit) 0123456789
y 53              .R........
y 54              DiD.D.....
y 55              BBBbP.....
y 56              BBB.......
y 57              BBBbP.....
y 58              ....DP....
y 59              .D##.iD...
y 60              ..##BBB...
y 61              ....BBBbRD
y 62              ....BBB...
y 63              .....i....
y 64              .....RD...
```

`B` biochamber, `D` display panel, `#` substation, `P` passive provider chest, `R` requester chest, `b` bulk inserter, `i` fast inserter, `.` free (the neighbouring blueprints stand on the free tiles).

Entities: 2 biochamber, 3 bulk inserter, 8 display panel, 3 fast inserter, 3 passive provider chest, 3 requester chest, 1 substation. The footprint is the bounding box of the whole blueprint; the chambers, inserters and requesters of briefs 3 and 4 stand on its free tiles (PJ1a (185,55), PJ1b (185,57), PB (180,61), RQ-N3 (188,59) and the BF1 inserters at (179,55) and (179,57) are theirs; the audit checks that no entity of this blueprint stands on a tile the neighbouring briefs name).

## Operating research (beyond the recipes and entities)

The two NC output inserters must carry **17.6 nutrients a second together**; one bulk inserter chest to chest carries 1 + the force's bulk bonus items a swing at about 2.5 swings a second, so each needs **4 items a swing: a bulk bonus of 3** (the bulk inserter technology +1, inserter-capacity-bonus-1 +1, inserter-capacity-bonus-2 +1): bulk-inserter, inserter-capacity-bonus-1, inserter-capacity-bonus-2. Measured in the same harness: **bonus 3: 1,194 nutrients a minute (19.9 a second)**; with the bonus forced lower (exploration): bonus 2: 895 a minute, bonus 1: 597 a minute, both short of the 1,058 needed. The technology closure in the manifest holds all of it (62 technologies).

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure`, nothing else. Surface: Gleba (pressure 2000). Each scenario is its own game with a fresh import of this string. Around it stand only stand-ins: **BF1** (a biochamber with 4 productivity-module-2 on the bioflux recipe, mash and jelly topped up twice a second, brief 4's two bulk inserters into NC, its fuel requester RQ-N4 and inserter), **13 consumer requester chests** (RQ-N1 49, RQ-N2 49, RQ-N3 39, RQ-N5 42, six egg chambers 268, three pack chambers 66) whose nutrients are taken at the brief's figure, a **spoilage provider chest** at (173,58), the real **roboport (173,68)** with 200 robots (storage 2, speed 4) and **one charging stand-in roboport** at (183,47), outside power. The only hand-fed nutrients are the start stock: **30 (10 each in NC, SR and BF1)**, never again (the limit scenario also hands NC 20 fuel in its first phase, where the harness empties the chests the fuel would come from).

- **(a) Steady** (12 minutes black start, 20 minutes fill, 30 measured): **1058.7 nutrients a minute** made (target 1058.0, window +-5%) from 76.1 bioflux a minute; the consumers took 990.8 a minute (every consumer at least 99% of its figure); **no requester below 86% of its request** over the 30 minutes (lowest YP3; the brief asks for 50%; a real requester's stock counts its chest plus what its inserter put into the machine's fuel slot); NC working 43% of the time; no chamber ever without fuel; nothing spoiled in a consumer chest; held at most PN1 99, PN2 36, PN3 2; SR took 25.3 spoilage a minute and made 4.4; 21.6 robots in flight on average (95th percentile 27).
- **(b) Closure** (same run): after the 30 hand nutrients nothing was hand-fed for the 77 minutes of the run; NC, SR and BF1 never ran out of fuel in the measured 30 minutes.
- **(e) Black start** (same run, first 12 minutes): from the 30 hand nutrients every consumer took 95% of its figure from **minute 3** (the brief allows 8).
- **(c) Spoilage** (spoilage into a provider chest): at 24.9 a minute SR **took 25.5 and made 4.43** (design 4.35), the chest ended at 0 (most ever 3), nutrients in PN3 up to 53% spoiled; at 360.0 a minute (SR's maximum) SR **took 359.6 and made 62.6** (brief 62.6), the three chambers burned 122.9 together, SR working 99% of the time and never without fuel (0 s), the chest never above 18; after the injection stopped the chest drained to 0.
- **(d) Capped**: every consumer stopped for 3 minutes: PN1 and PN2 held at most 99 and 99 (cap + the hand), NC ended **full output** with 76 nutrients in its output slot, no overflow; after the release all consumers were at 90% of their figures in 60 s, 990.7 a minute taken. (A longer stop makes the consumers' own chests spoil: the nutrients live 5 minutes; 387 spoiled in the chests that were oldest during these 3.)
- **Limit**: the two output inserters alone (PN1 and PN2 emptied by the harness, bioflux without limit): **1,194 nutrients a minute = 19.9 a second** (the brief needs 18); the robots alone (every consumer takes all it is brought): **1,157 a minute = 386 trips** with 21.2 robots in flight on average.

## Hand-offs and what the other briefs must know

- **To brief 6 (Egg Cell)**: nutrients at provider chests **PN1 (184.5,55.5) and PN2 (184.5,57.5)**, 902/min for the yard (6 x 268 and 3 x 66 requests); mind the stale-stack finding above (requests of at most 100 per chest).
- **From brief 4**: bioflux 76.0/min by two bulk inserters at (179.5,55.5) and (179.5,57.5) into NC's west face. BF1 at about 91% duty **caps the loop at 1,162 nutrients a minute**, 9% above the need: a stale stack anywhere eats that headroom. BF1's fuel requester RQ-N4 (177.5,53.5) asks 93 from PN1 and PN2.
- **To briefs 2, 3 and 4**: fuel requesters RQ-N1 (49), RQ-N2 (49), RQ-N3 (39), RQ-N4 (93), RQ-N5 (42) are served from PN1 and PN2 by robots; **PN3 (185.5,58.5)** offers SR's nutrients, 50% spoiled (take first). The spoilage the four spoilage-out chests of brief 4 offer reaches **RQ-SP (188.5,61.5)**.
- **Tiles this blueprint uses that the briefs' lists do not name**: 10 neighbouring lists were checked for collisions (the briefs' stated tiles); the substation (182-183, 59-60), the panels and the chests PN1, PN2, PN3, RQ-N6, RQ-N7 and RQ-SP are new.
- **Nothing here is placed in the player's save.**

## Open numbers

- **Roboport charging**: one more roboport near the work for the nutrient traffic alone (measured above); the loop's other legs (mash, jelly, bioflux, seeds, spoilage, packs) are not in this test.
- **Real spoilage rate**: 25 a minute is an assumption; SR handles up to 360 a minute at full duty (burning 51 nutrients a minute of its own).
- **Provider choice by the robots**: they emptied PN2 first (nearest to the yard) in the 530 run; with one-stack caps both chests stay low. Whether they prefer fresher stacks is not tested.
- **Request granularity**: RQ-N7 holds 8; SR's inserter puts 5 into the fuel slot at once, so the chest alone dips to 3 (the test counts the fuel slot as stock).

## Files

`blueprint.txt`, `manifest.json`, `ports.json`, `footprint.json`, `static-audit.json` (35 checks), `native-report.json`, `native-status.json`. Generator `scripts/agri-supplies/rev6/05-nutrients/generate.mjs` (pinned data `prototypes.json`, written by `pin-prototypes.mjs`); test `tests/agri-rev6-05-nutrients.test.mjs`; native run `node scripts/agri-supplies/rev6/05-nutrients/native.mjs` (headless, a private profile; under a minute for the four scenarios; writes the report only for a full run).
