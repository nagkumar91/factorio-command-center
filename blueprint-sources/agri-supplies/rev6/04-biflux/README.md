# Biflux (revision 6, belt-free) · 110.6 bioflux a minute from yumako mash and jelly by robots

**Qualified natively** in Factorio 2.1.25 Space Age on a Gleba surface, with real logistic robots, for the exact string in `blueprint.txt` (SHA-256 `78b22e8a5477ce63c90c38b91371a88e8c2e74bacc36a1eaa72d427c403f3dce`): the native protocol passed in all 5 scenarios (steady supply, jelly starved, bootstrap from 10 hand-fed nutrients, pack line blocked, both chambers at their limit). Report: `native-report.json`.

Part 4 of the closed-loop agricultural science line, revision 6 (no belts between blueprints; target 60 packs a minute). Two biochambers, each with 4 x `productivity-module-2` (speed 1.2, productivity +74% = x1.74, 1.7 MW of nutrients as fuel), make **bioflux** from **yumako mash** (15) and **jelly** (12): 4 bioflux in 6 s becomes 6.96 bioflux every 5 s, 83.5 a minute from one chamber at full speed. **BF1** (177.5, 56.5) hands its bioflux **directly** to the nutrient chamber NC (181.5, 56.5, brief 5) through two bulk inserters (76.1/min, duty 0.91); **BF2** (177.5, 61.5) fills the passive provider chest **PB** (180.5, 61.5) with 34.5/min (duty 0.41) for the pack line (brief 7), capped at 300. Mash, jelly and nutrients come by logistic robots into six requester chests; the four mash and jelly requesters ask for one stack (100) instead of the brief's two minutes, see "Why the requests are one stack" below. Vanilla Space Age; fixed recipe; no beacons; normal quality; one substation.

## World coordinates and size

Blueprint tile (0, 0) is **world tile (172, 53)** (x east, y south; tile centres are +0.5). Footprint **9 x 12 = 108 tiles**, 44 entities: 2 biochamber, 6 bulk inserter, 13 display panel, 9 fast inserter, 7 passive provider chest, 6 requester chest, 1 substation; it lies inside the cleared area x165-195, y50-72, clear of the roboport (x171-175, y66-70) and every chest is inside its logistic area (x148-198, y43-93). NC (brief 5) is **not** part of this blueprint: its tiles x180-182, y55-57 are where the two BF1 inserters drop.

## Ports (world tile centres)

Every port has a display panel with its icon and figure. IN ports are requester chests (robots fill them); OUT-1 is a direct hand-off; OUT-2 and SP ports are passive provider chests (robots take from them).

| Port | Chest | Item | Kind | World tile | Flow | Request or cap | Notes |
| --- | --- | --- | --- | --- | ---: | ---: | --- |
| IN-1 | RQ-M1 | yumako-mash | requester-chest | `(174.5, 55.5)` | 164/min | 100 | BF1 yumako-mash requester: robots keep it at 100 (one stack; the brief's two minutes are 327, see the README); one bulk inserter moves it into BF1 |
| IN-2 | RQ-J1 | jelly | requester-chest | `(174.5, 57.5)` | 131.2/min | 100 | BF1 jelly requester: robots keep it at 100 (one stack; the brief's two minutes are 262, see the README); one bulk inserter moves it into BF1 |
| IN-3 | RQ-N4 | nutrients | requester-chest | `(177.5, 53.5)` | 46.5/min | 93 | BF1 nutrients requester: robots keep it at 93 (two minutes); one fast inserter moves it into BF1 |
| IN-4 | RQ-M2 | yumako-mash | requester-chest | `(174.5, 60.5)` | 74.4/min | 100 | BF2 yumako-mash requester: robots keep it at 100 (one stack; the brief's two minutes are 149, see the README); one bulk inserter moves it into BF2 |
| IN-5 | RQ-J2 | jelly | requester-chest | `(174.5, 62.5)` | 59.5/min | 100 | BF2 jelly requester: robots keep it at 100 (one stack; the brief's two minutes are 119, see the README); one bulk inserter moves it into BF2 |
| IN-6 | RQ-N5 | nutrients | requester-chest | `(177.5, 64.5)` | 21.1/min | 42 | BF2 nutrients requester: robots keep it at 42 (two minutes); one fast inserter moves it into BF2 |
| OUT-1 | BF1 arms | bioflux | direct | `(179.5, 55.5)` and `(179.5, 57.5)` | 76.1/min | - | BF1 into the nutrient chamber NC (181.5, 56.5): bulk inserters (179.5, 55.5) and (179.5, 57.5) drop on NC tiles (180.5, 55.5) and (180.5, 57.5); no chest, no robot |
| OUT-2 | PB | bioflux | passive-provider-chest | `(180.5, 61.5)` | 34.5/min | 300 | PB: BF2 fills it by inserter (179.5, 61.5), enabled while it holds fewer than 300; the pack line's three requesters (brief 7) take from it by robots |
| SP-1 | SP-M1 | spoilage | passive-provider-chest | `(172.5, 55.5)` | - | - | spoilage out of requester RQ-M1 (offered to the recycler, brief 5) |
| SP-2 | SP-J1 | spoilage | passive-provider-chest | `(172.5, 57.5)` | - | - | spoilage out of requester RQ-J1 (offered to the recycler, brief 5) |
| SP-3 | SP-M2 | spoilage | passive-provider-chest | `(172.5, 60.5)` | - | - | spoilage out of requester RQ-M2 (offered to the recycler, brief 5) |
| SP-4 | SP-J2 | spoilage | passive-provider-chest | `(172.5, 62.5)` | - | - | spoilage out of requester RQ-J2 (offered to the recycler, brief 5) |
| SP-5 | SP-B1 | spoilage | passive-provider-chest | `(174.5, 56.5)` | - | - | spoilage out of BF1's own slots (offered to the recycler, brief 5) |
| SP-6 | SP-B2 | spoilage | passive-provider-chest | `(174.5, 61.5)` | - | - | spoilage out of BF2's own slots (offered to the recycler, brief 5) |

- **Power**: one substation (the entry) at blueprint tile (0, 5) = world tiles (172..173, 58..59), labelled by the panel `POWER: connect substation` at world (175.5, 58.5). Chambers burn nutrients and need no electricity; the substation powers the inserters (all inside its supply area).
- **Nutrient requesters**: RQ-N4 (177.5, 53.5) request 93 and RQ-N5 (177.5, 64.5) request 42; each has one fast inserter on the chamber's north or south face. Hand-start 10 nutrients into each chamber.
- **Spoilage**: a filter inserter (spoilage only) beside each of RQ-M1, RQ-J1, RQ-M2, RQ-J2 moves expired items into its passive provider chest SP-M1, SP-J1, SP-M2, SP-J2 at x 172.5; two more (SP-B1 (174.5, 56.5), SP-B2 (174.5, 61.5)) clear the chambers' own slots (see below). The recycler (brief 5) asks for spoilage and robots take it from all six.
- **BF1 to NC**: bulk inserters (179.5, 55.5) and (179.5, 57.5), filtered to bioflux, drop on NC tiles (180.5, 55.5) and (180.5, 57.5). No chest, no robot, no belt.
- **PB cap**: inserter (179.5, 61.5) is enabled by a red wire from PB while PB holds fewer than 300 bioflux, so PB is a 300-bioflux reserve (2 hours of life) for the black start and BF2 stops once it is full.

## Figures per minute (from the pinned recipe, entities and module; not typed in)

- Targets: **110.6 bioflux** = 15.9 crafts: BF1 10.9 crafts (76.1 bioflux, duty 0.91), BF2 5.0 crafts (34.5 bioflux, duty 0.41).
- Inputs at the target: **mash 238.4** (BF1 164.0, BF2 74.4), **jelly 190.7** (BF1 131.2, BF2 59.5), **nutrients 67.5** (BF1 46.5, BF2 21.1; 4.25 nutrients a craft = 1.7 MW x 5 s / 2 MJ).
- **Requests**: RQ-M1 100 yumako-mash (brief 327), RQ-J1 100 jelly (brief 262), RQ-N4 93 nutrients, RQ-M2 100 yumako-mash (brief 149), RQ-J2 100 jelly (brief 119), RQ-N5 42 nutrients. The brief's figures are two minutes of demand (RQ-M1 327 against 2 x 164.0 = 328.0 here, 0.3% apart); the nutrient requests are as briefed, the four mash and jelly requests are cut to one stack.
- One chamber at full speed: 12.0 crafts, 180.0 mash, 144.0 jelly, 83.5 bioflux, 51.0 nutrients a minute. Two chambers are the fewest that fit; BF1 has 8.9% headroom.
- Shelf life: mash 180 s, jelly 240 s, nutrients 300 s, bioflux 7200 s. Stack size of mash, jelly and nutrients: 100.
- Cover: at the target one stack of mash lasts 37 s in RQ-M1 and 81 s in RQ-M2, jelly 46 s and 101 s; a robot trip is 5 to 13 s.
- Arms: **one bulk inserter per mash and jelly requester** (one carries 277/min chest to chamber; a chamber at full speed takes 180 mash and 144 jelly), one fast fuel inserter each, two bulk output inserters on BF1, one fast output inserter on BF2.

## Layout

```
   x 012345678
 y0  .....R...
 y1  ..D..iD..
 y2  PxRbBBBO.
 y3  DDPxBBBD.
 y4  PxRbBBBO.
 y5  ##DD.....
 y6  ##D......
 y7  PxRbBBB..
 y8  DDPxBBBoP
 y9  PxRbBBB.D
 y10 ..D..iD..
 y11 .....R...
```

`B` biochamber, `D` display panel, `#` substation, `R` requester chest, `P` passive provider chest, `b` bulk inserter (feed), `i` fast inserter (fuel feed), `x` fast inserter filtered to spoilage, `O` bulk inserter filtered to bioflux (into NC), `o` fast inserter filtered to bioflux (into PB, enabled while PB holds fewer than 300). Columns count from the west edge (world tile x 172) and rows from the north edge (world tile y 53), both from 0.

## Why the requests are one stack, not two minutes (native finding)

The brief asks RQ-M1 327, RQ-J1 262, RQ-M2 149, RQ-J2 119 (two minutes), and the master plan says the native age test decides whether to cut. The brief's figures were built and run first (exploration, not part of the published report: the same harness and string with those four requests, `AGRI_BIFLUX6_BRIEF_REQUESTS=1`, providers fed the brief's figure and holding at most one stack): **they fail**. In 30 minutes at the brief's figures the chambers made only **100.4 bioflux a minute** (NC 65.9, pack line 34.5) from 217.0 mash and 173.6 jelly a minute while 238.4 and 190.7 were offered, the oldest mash and jelly stacks in the requesters stood at 100% of their life (180 s and 240 s) and the recycler stand-in was handed 1,000 spoilage in the 30 minutes (33 a minute). The cause is how Factorio fills and empties a chest: robots fill the first stack, and the inserter takes from the freshest stack, so once a requester holds more than one stack the older stack is never drawn while robots keep topping up the fresher one; it ages to 100%, becomes spoilage (the filter inserter moves it out) and robots bring a new one: about one stack per shelf life wasted per chest. With at most one stack (100) robots and inserter work on the same stack, whose spoilage is the average of what went in, and nothing ages out. The cost: 100 mash covers 37 s of BF1 and 100 jelly 46 s, against a robot trip of 5 to 13 s. **This applies to every requester in the loop that holds a spoilable item in more than one stack** (the 268 nutrients of an egg chamber are three stacks; nutrients live 5 minutes) **and to a provider chest left above one stack by its circuit cap** (mash and jelly providers capped at one minute of production hold 3 stacks).

## Robots (record; the rev 6 assumption is unlimited bots, storage 2 and speed 4)

Speed bonus 1.75 (x2.75 = 8.25 tiles a second), payload 3; trip = 2 d / 8.25 + 4 s, per-bot rate = 3 x 60 / trip. With the native stand-ins (mash provider (166.5, 58.5), jelly provider (186.5, 59.5), nutrient provider (184.5, 53.5), pack requesters at y 84.5):

- mash provider to RQ-M1: d 8.5 tiles, trip 6.1 s, 30 items a bot-minute
- mash provider to RQ-M2: d 8.2 tiles, trip 6.0 s, 30 items a bot-minute
- jelly provider to RQ-J1: d 12.2 tiles, trip 6.9 s, 26 items a bot-minute
- jelly provider to RQ-J2: d 12.4 tiles, trip 7.0 s, 26 items a bot-minute
- nutrient provider to RQ-N4: d 7.0 tiles, trip 5.7 s, 32 items a bot-minute
- nutrient provider to RQ-N5: d 13.0 tiles, trip 7.2 s, 25 items a bot-minute
- PB to pack-line requester 1: d 24.4 tiles, trip 9.9 s, 18 items a bot-minute
- PB to pack-line requester 2: d 23.0 tiles, trip 9.6 s, 19 items a bot-minute
- PB to pack-line requester 3: d 24.4 tiles, trip 9.9 s, 18 items a bot-minute

Busy bots at the target: mash 8.0, jelly 7.4, nutrients 2.3, PB to the pack line 1.9 (the master plan counted mash 10, jelly 7.2, PB 1.8, nutrients 3). The real distances depend on where briefs 2, 3 and 5 put their providers.

## Why the chambers have spoilage arms too

Mash lives 3 minutes and jelly 4. After a stall the mash and jelly in a chamber's input slots turn to spoilage; a chamber whose slot holds spoilage cannot take fresh mash, and an unfiltered output arm would carry that spoilage into NC or PB. So the three output arms are filtered to bioflux and each chamber has its own spoilage-only arm into a provider chest (SP-B1, SP-B2, both between the two requesters at x 174.5). The brief names four spoilage-out chests (beside the four requesters); these two are an addition of this design, listed as ports SP-5 and SP-6.

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (60 technologies: the chests, the roboport and the robots, worker robot speed 1-4 and storage 1-2), nothing else; inserter capacity research none (bulk inserters carry 2). Surface: Gleba (pressure 2000). Each scenario is its own game with a fresh import of this string; the four modules are put in by the harness from the blueprint's own request (checked: 4 x productivity-module-2 in the module slots, speed 1.2, productivity bonus 0.74). **Real logistic robots** (60, in the roboport at (173, 68)) carry everything: passive provider chests stand for the mash, jelly and nutrient providers of briefs 2, 3 and 5 and are fed the brief's figure and stop at one minute of it or one stack (100), whichever is less; two steel chests on the NC tiles take the BF1 bioflux (NC draw 76.1/min); three requesters (23 each) stand for the pack line and take 34.5/min from PB; a requester asking for 720 spoilage stands for the recycler. All 20 chests and the roboport are one logistic network.

- **(a) Steady** (10 min warm-up, then 30 measured): **110.5 bioflux a minute** (NC 76.0, into PB 34.5) while the chambers took 238.5 mash, 190.8 jelly and 67.6 nutrients a minute (offered 238.4, 190.7, 67.5). Pass floors: total 105.1 (95% of 110.6), NC 74, PB 33. BF1 10.9 crafts and BF2 4.9 a minute (working 90.8% and 41.4% of the time). 11.6 robots in the air on average (16 at most), 4.0 carrying.
- **(c) Request amounts**: over every scenario no requester ever held more than **1.05 x its request** (limit 2.2); in the steady window the largest stock per chest was RQ-M1 70, RQ-J1 32, RQ-N4 5, RQ-M2 102, RQ-J2 102, RQ-N5 44 and the smallest RQ-M1 21, RQ-J1 0, RQ-N4 0, RQ-M2 62, RQ-J2 62, RQ-N5 32.
- **Age of mash and jelly in the requesters** (the open number), with the providers at 125% so every requester really stands at its request (last 10 of 15 minutes): the oldest stack was mash **125.3 s** (life 180 s, limit 150 s) and jelly **153.2 s** (life 240 s, limit 180 s); stocks per chest RQ-M1 87 to 102, RQ-J1 88 to 98, RQ-N4 57 to 94, RQ-M2 84 to 102, RQ-J2 80 to 102, RQ-N5 33 to 44; in the chambers' input slots mash 132.1 s, jelly 162.8 s; at most 0 spoilage in the mash and jelly requesters at any sample; 109.8 bioflux a minute (NC 76.1, into PB 33.7). With the providers at exactly the brief's figure (steady window) the oldest stack was mash 92.9 s and jelly 118.7 s.
- **PB**: held between 291 and 300 bioflux in the steady window (cap 300).
- **Nutrient chamber takes everything** (informational, last 6 of 10 min): NC 83.3, into PB 34.5 (117.8 in all); BF1 12.0 crafts, BF2 4.9 crafts a minute.
- **(b) Jelly starved 5 minutes**: both chambers stopped (no craft in the last 2 minutes); the mash in its requesters aged and spoiled and the filter inserters moved it out: 0 spoilage stood in the four mash and jelly requesters at the end (limit: one stack, 100; worst at any sample 90), 3 in the spoilage out chests, and the recycler stand-in (a requester asking for spoilage) was given 313 by robots. With jelly back, bioflux was at 95% of 110.6 after **60 s**; 0 spoilage stood in the requesters after recovery.
- **(e) Pack line blocked 10 minutes**: BF2 stopped once PB was full (PB 300 at the end, never above 300), BF1 still gave NC **83.3/min**; back to 95% 60 s after the pack line took again.
- **(d) Bootstrap**: with only 10 hand-put nutrients in each chamber and no other fuel, the first bioflux came at once and the two chambers made **24.0 bioflux** (20 or more needed) before the fuel ran out; with the robots' nutrients on, 95% of 110.6 was reached after 60 s.
- **At the limit** (every provider full, every exit drawn without limit, last 12 of 20 min): **166.9 bioflux a minute** (83.3 + 83.6), 12.0 and 12.0 crafts a minute, consuming 360.0 mash, 288.0 jelly and 102.0 nutrients a minute with 38.9 robots in the air on average: one inserter per requester does not limit either chamber.

## Open numbers

1. **PB reserve against NC**: while PB is below its 300 cap BF2 runs at full speed (83.5/min) and takes mash and jelly from BF1. With the providers at exactly the brief's figure there is no slack: in an exploration run (jelly cut 5 minutes, then refill) NC got about 56/min for 8 minutes while PB refilled 170 bioflux (the published scenario feeds 125% there and recovers at once), and in the cold start with 125% supply NC got 69.5/min while PB took 55.2/min (last 10 minutes of the bootstrap scenario). With the reserve already full NC keeps 76/min. Since NC is the nutrient source of the whole loop, a smaller PB cap or a third chamber BF3 is the cure if the real providers have no slack; not built.
2. **BF1 duty 0.91**: 8.9% headroom. If NC starves, BF3.
3. **Request cut to one stack** (above): the brief's 327/262/149/119 are not used. Cover is 37 s for RQ-M1; if briefs 2 and 3 deliver slower than the stand-ins, that is the first thing to watch. The same dead-stock effect applies to every multi-stack requester in briefs 5 and 6 and to every multi-stack provider chest in briefs 2, 3 and 5.
4. **Robot distances**: the figures above use the stand-in providers; the real legs are set by briefs 2, 3 and 5.
5. **Two extra spoilage chests** (SP-B1, SP-B2) beyond the brief's four; whether a chamber's input slot really blocks on spoilage was not isolated (the filter inserters were kept as the cheaper insurance).
6. NC and the recycler are stand-ins here (chests); NC's own input limit and the recycler's draw are for brief 5's tests. The robot count is unlimited in the plan; 60 were available here and 38.9 were airborne on average at the limit.
7. **Spoilage offered to a requester**: the stand-in recycler requester received spoilage out of the passive provider chests by robots in the jelly-starved run (not verified for a requester that also holds other items).

## Bootstrap (hand-fed nutrients)

Before the first mash arrives, put 10 nutrients into the fuel slot of BF1 and of BF2 (20 here). One craft takes 4.25 nutrients, so 10 nutrients make 2 crafts, 12 bioflux a chamber at first; the nutrient chamber then makes the fuel and robots bring it to RQ-N4 and RQ-N5.

## What to preserve

- The filters: bioflux on the three output arms, spoilage on the six spoilage arms. Without them spoilage rides into NC or PB.
- The six requests exactly (they are part of the string) and one inserter per requester.
- The circuit on the PB arm (red wire PB to the arm, enabled while bioflux < 300).
- The 13 panels (they are the labels) and the module request (4 x productivity-module-2 in each biochamber).
- Keep the free tiles at x 180, y 55-57 for NC (brief 5).

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/rev6/04-biflux/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/rev6/04-biflux/audit.mjs        # static audit (52 checks)
node scripts/agri-supplies/rev6/04-biflux/native.mjs       # native protocol, 5 scenarios, real robots (needs the installed game)
node --test tests/agri-rev6-04-biflux.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/rev6/04-biflux/prototypes.json`, runs one game at a time in a private profile under `.cache/agri-biflux6/` (or `AGRI_RUN_ROOT`) and never touches the player's saves or mod profile.
