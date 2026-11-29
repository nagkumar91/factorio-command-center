# Yumako processing, revision 6 (no belts) · 238 mash a minute from 68.5 fruit (brief 2 of the agricultural loop)

**Natively tested** in Factorio 2.1.25 Space Age on a Gleba test surface with real logistic robots, for the exact string in `blueprint.txt` (SHA-256 `c13385201eb1c72c8b5b8f7f5ecd9dc6a0ed331d2edf9305f76b6d6c421dbc81`): the native protocol passed in all 5 scenarios (steady supply with the mash requesters of brief 4 stopping and asking again, the same line with two-minute requests, nutrients N1 cut and restored, a 10 minute stop, both chambers at their limit; every check of every scenario passed).

Turns yumako fruit into **yumako mash** and **yumako seeds** in two biochambers (YP1 and YP2), each with 4 productivity module 2 (the "chamber": productivity 1.74x, crafting speed 1.2). **No belts.** Fruit comes direct from tower T1 (brief 1's two inserters hand it to the chambers); mash leaves in two passive provider crates (PM1, PM2) held by a circuit cap at 120; seeds (and any spoilage) go to two passive provider crates (S1, S2); the chambers burn nutrients from two requester crates (RQ-N1, RQ-N2) that robots fill. Fixed recipe `yumako-processing` (1 s, 0.83 s in the chamber): 1 fruit gives 2 mash and a 2% seed, all times 1.74.

## Where it stands in the world

The blueprint is 11 x 11 tiles (121) and its **top-left tile is world tile (159, 53)**: world tile centre = (159.5 + column, 53.5 + row). YP1 is centred at (166.5, 56.5), YP2 at (162.5, 60.5). Brief 1's tower T1 (162.5, 56.5) with its seed requester RQ-S (162.5, 53.5), inserter (162.5, 54.5) and its two output inserters (164.5, 56.5) and (162.5, 58.5) stand in the same box and are **not part of this string**: their tiles are empty in it (the audit checks it). The existing roboport (173, 68) stays; every crate is inside its logistic area (x148-198, y43-93).

`B` biochamber, `C` passive provider chest, `R` requester chest, `+` medium electric pole, `D` display panel, `i` fast inserter (no filter), `k` fast inserter filtered to seeds and spoilage, `m` bulk inserter filtered to mash (wired to its crate, circuit cap). Columns count from the west edge and rows from the north edge, both from 0.

```
   col 01234567890
row 0 .......C...
row 1 .......kD+.
row 2 .....DBBB..
row 3 ......BBBmC
row 4 ......BBB.D
row 5 ....D+DiD..
row 6 ..BBB..R...
row 7 RiBBBmC....
row 8 D.BBB.D....
row 9 .+.kD......
row10 ...C.......
```

## Ports and crates (world tile centres)

Every port has a display panel with its icon, `IN:` or `OUT:` and the per-minute figure at the target (68.5 fruit a minute). "At most" is what the chambers do at their limit. Measured figures are from the native report (steady phase, 30 minutes; per chamber figures follow from its finished products: mash = 2 x products, fruit = products / 1.74).

| Port | Item | Kind | Side | World tile | Panel text | At target | At most | Request / cap | Measured |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| IN-FRUIT-1 | yumako | direct | west | (164.5, 56.5) | `IN: fruit T1 east inserter (164.5, 56.5) 34.3/min` | 34.3/min | 72/min | - | 34.2/min |
| IN-FRUIT-2 | yumako | direct | north | (162.5, 58.5) | `IN: fruit T1 south inserter (162.5, 58.5) 34.3/min` | 34.3/min | 72/min | - | 34.3/min |
| RQ-N1 | nutrients | requester | south | (166.5, 59.5) | `IN: nutrients RQ-N1 request 49 24.3/min` | 24.3/min | 51/min | request 49 | 24.3/min |
| RQ-N2 | nutrients | requester | west | (159.5, 60.5) | `IN: nutrients RQ-N2 request 49 24.3/min` | 24.3/min | 51/min | request 49 | 24.3/min |
| PM1 | yumako-mash | provider | east | (169.5, 56.5) | `OUT: mash PM1 cap 120 119.2/min` | 119.2/min | 250.6/min | cap 120 | 119.1/min |
| PM2 | yumako-mash | provider | east | (165.5, 60.5) | `OUT: mash PM2 cap 120 119.2/min` | 119.2/min | 250.6/min | cap 120 | 119.3/min |
| S1 | yumako-seed | provider | north | (166.5, 53.5) | `OUT: seeds S1 1.2/min` | 1.2/min | 2.5/min | - | 1.2/min |
| S2 | yumako-seed | provider | south | (162.5, 63.5) | `OUT: seeds S2 1.2/min` | 1.2/min | 2.5/min | - | 1.2/min |

The fruit ports are brief 1's inserters (they pick up from the tower and drop into the chamber on the tile shown: YP1 west face, YP2 north face); each takes up to 72 a minute, a chamber can use 72. Power: connect the medium pole at **(164.5, 58.5)** (the entry; the display panel says so). It also covers brief 1's two tower inserters. Two other poles at (168.5, 54.5) and (160.5, 62.5) are wired to it.

## Crates and robots (revision 6 arithmetic)

Robots: speed research 1-4 (+175%, 8.25 tiles a second), storage research 1-2 (payload 3), 4 s of handling a trip, so a trip is 2 d / 8.25 + 4 s and a robot carries 3 x 60 / trip items a minute (pinned technologies, `manifest.sizing.robots`).

| Leg | Distance (tiles) | Trip (s) | Per robot (a min) | Flow (a min) | Busy robots | Robots |
| --- | --- | --- | --- | --- | --- | --- |
| mash PM1 -> RQ-M1 | 5.1 | 5.2 | 34.4 | 82.0 | 2.4 | 3 |
| mash PM1 -> RQ-M2 | 6.4 | 5.6 | 32.4 | 37.0 | 1.1 | 2 |
| mash PM2 -> RQ-M1 | 10.3 | 6.5 | 27.7 | 82.0 | 3.0 | 3 |
| mash PM2 -> RQ-M2 | 9.0 | 6.2 | 29.1 | 37.0 | 1.3 | 2 |
| nutrients PN -> RQ-N1 | 18.0 | 8.4 | 21.5 | 24.3 | 1.1 | 2 |
| nutrients PN -> RQ-N2 | 25.0 | 10.1 | 17.9 | 24.3 | 1.4 | 2 |
| seeds S1 -> RQ-S | 4.0 | 5.0 | 36.2 | 1.2 | 0.03 | 1 shared |
| seeds S2 -> RQ-S | 10.0 | 6.4 | 28.0 | 1.2 | 0.04 | 1 shared |

That is 10 robots for mash, 4 for nutrients and 1 for seeds (the brief: 3+3+2+2, 2+2, 1); the busy figures add up to 10.3 robots at work at once (the native run saw at most 6 carrying). Requests are two minutes of demand: RQ-N1 and RQ-N2 ask for **49 nutrients** (24.3 a minute each, rounded up; nutrients live 5 minutes). The mash crates PM1 and PM2 are capped at **120** (one minute of a chamber's 119.2), so the stock never exceeds a minute of the 3 minute life. Seeds: RQ-S (brief 1) asks for 30.

## What the game data says

Checked against the pinned dump of the installed game (`scripts/agri-supplies/rev6/02-yumako-processing/prototypes.json`, Factorio 2.1.25):

- `yumako-processing`: 1 fruit in 1 s gives **2 mash and a seed with a 2% chance**. Base productivity of the biochamber +50% plus four productivity module 2 (+24.0%) is x1.74; speed 1.2. Per craft: 3.48 mash, 0.0348 seeds, 0.7 nutrients of fuel (1.7 MW, 0.85 a second while crafting).
- 68.5 fruit a minute (47.6% of the two chambers' 144 crafts a minute) give **238.4 mash**, **2.38 seeds** and burn 48.5 nutrients a minute. One chamber alone does 72 crafts a minute, so it carries all the fruit.
- Mash lives 3 minutes; nutrients 5 minutes; seeds never spoil.

## The circuit cap on the mash crates

Each mash arm is a bulk inserter filtered to mash, wired (red wire) to its crate and **enabled only while the crate holds fewer than 120 mash**. A full crate stops the arm, the chamber fills its output and stalls; nothing spoils unless it stays longer than the mash's life. Native: the crates stop at 120 and 120 mash.

## Mash age and the size of brief 4's requests (the brief's test (d), its open number)

Brief 4's requesters RQ-M1 and RQ-M2 asked for two minutes (327 and 149). In the native test (real robots, a real inserter taking from each requester, brief 4's spoilage filter inserter beside it) **two minutes of a 3 minute life does not hold**: 20.0 mash a minute spoil in RQ-M2 and 0.0 in RQ-M1 and only 215.9 of 238.4 mash a minute reach the bioflux inserters (worst age in a requester 180.0 s, i.e. spoiled). What the test shows: RQ-M2 never dropped below 43 mash (a stale part of its 149 that its inserter does not reach while the robots keep the rest topped up), that part ages out at 3 minutes, is taken away as spoilage and is fetched again, and the line is a tenth short. **Cut the requests to one minute: RQ-M1 164, RQ-M2 74** (brief 4 to adopt). Native with those: mash delivered 238.0 a minute, worst age at the bioflux inserter 64.1 s, worst age of any mash stack in PM1, PM2, RQ-M1 and RQ-M2 64.2 s (limit 150 s), no spoilage anywhere.

## Starting it (bootstrap)

Hand-insert **10 nutrients into each biochamber's fuel slot** before the first fruit arrives (they burn 0.85 a second while crafting: 10 last about 12 seconds of work); the robots then fill RQ-N1 and RQ-N2 (49 each) from brief 5's provider crate and the inserters feed the chambers. The two chambers want 48.5 nutrients a minute in all. The blueprint requests its eight modules from the logistic network (item request proxies): the roboport must have them.

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: the technology closure in `manifest.technologyClosure` (49 technologies) plus worker-robots-speed-1..4 and storage-1..2, inserter capacity bonus zero. Each scenario is its own game with a fresh import of this string, the four modules inserted by script, 10 nutrients in each chamber (the bootstrap), **30 real logistic robots** in the roboport at (173, 68), a stand-in provider of nutrients (brief 5), brief 4's requesters RQ-M1 and RQ-M2 each with a real bulk inserter taking mash out at 164 and 74 a minute and a spoilage filter inserter, RQ-S of brief 1 (30 seeds, losing 1.37 a minute), and the two tower inserters of brief 1 fed from a small chest each at the panel figure. Nothing is repaired.

| Test | Measured |
| --- | --- |
| (a) 68.5 fruit a minute in for 30 minutes | mash made 238.4 a minute, delivered to the bioflux inserters 238.0; seeds 2.5 a minute; fruit taken 68.5; per chamber 119.1 and 119.3 mash; nutrients burned 48.6; chambers working 47.5% and 47.5% of the time |
| (b) crates full | requesters of brief 4 not asking for 2.5 minutes: PM1 and PM2 stop at 120 and 120 mash (cap 120), chambers full_output and full_output, crafts in the last 30 s YP1 0, YP2 0, oldest mash in a crate 126.1 and 124.3 s, spoilage items in the line none; asking again, back to 95% of 238.4 within 60 s (the oldest mash taken at a bioflux inserter in that phase: 159 s) |
| (c) N1 cut 20 minutes | YP1 crafted nothing in the last 10 minutes (0), YP2 119.2 products a minute (68.5 fruit); mash 238 a minute; restored: 59.6 and 59.6 products, mash 238 |
| (d) mash age | one-minute requests: worst 64.1 s at the inserter, 64.2 s in any crate (limit 150 s); two-minute requests: 215.9 of 238.4 mash a minute delivered, 20.0 a minute spoiled in the requesters |
| (e) seeds | S1 and S2 collected by robots; RQ-S never below 29 (range 29 to 32); at the end S1 2, S2 43, RQ-S 30; no stall |
| both chambers at their limit | 501 mash a minute (250.5 and 250.5; 4.18 a second each): one bulk inserter carries a whole chamber |
| 10 minute stop | PM1 and PM2 stop at 120 and 120; spoiled mash ends in the provider crates ({"S1":45,"S2":45,"PM2":300,"PM1":300}), none leaves on a mash arm; asking again: 238 mash a minute, back to 95% within 60 s |

Robots carrying at any second: mean 2.2, at most 6 of 30; no robot ever at zero energy.

## Seeds: the surplus fills the crates

The chambers make 2.38 seeds a minute and brief 1's tower needs 1.37, so about 1.01 a minute stay in S1 and S2 (48 slots of 10 each, 960 together): they are full after about 16 hours, then the seed arms stop, the chambers' output slots fill with seeds and **the chambers stall**. Empty the crates by hand now and then or add a sink; this is an open number, not tested over that time.

## Spoilage in the provider crates

If mash stays in PM1 or PM2 longer than 3 minutes it turns to spoilage inside the crate (and mash left in a chamber turns to spoilage in its output slot; the seed arm takes spoilage too, into S1 or S2, so a long stop clears itself). The circuit cap counts mash only, so spoilage does not stop the arm. Spoilage in a passive provider crate is waiting for brief 5's recycler; until it is there it fills the crate's slots.

## Open numbers

- **Request size of brief 4's mash requesters**: one minute (164 and 74), not two (see above); a two-minute request cost 9.4% of the mash in the test.
- **Seed surplus** (above): crates full in about 16 hours.
- **Nutrient provider and bots**: brief 5's provider is a stand-in here at (184.5, 59.5); RQ-N1 is 18.0 and RQ-N2 25.0 tiles from it. Robot charging at the roboport with the real load of the whole loop (the plan counts about 95 busy robots) is not tested here.
- **Brief 1's tiles and pole**: the pole at (164.5, 58.5) is this blueprint's; brief 1's own pole must not use that tile.
- **Fruit share**: the tower's two inserters take what the chambers ask for; in the test the stand-in splits it evenly. The real tower decides.

## What to preserve

- The filters: the mash arms (bulk) take **yumako-mash only**; the seed arms take yumako-seed and spoilage.
- The red wires from the mash arms to PM1 and PM2 and their conditions (mash < 120); the copper wires between the three poles.
- The four modules in each chamber (the blueprint requests them: 8 productivity module 2 in all).
- The two requests of 49 nutrients on RQ-N1 and RQ-N2.
- Brief 1's two inserters (164.5, 56.5) facing east and (162.5, 58.5) facing south, and its tower, stand outside this string.

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/rev6/02-yumako-processing/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/rev6/02-yumako-processing/audit.mjs        # static audit (34 checks)
node scripts/agri-supplies/rev6/02-yumako-processing/native.mjs       # native qualification, headless Factorio, about 2 minutes (needs the Steam install of Factorio 2.1.25 Space Age)
node --test tests/agri-rev6-02-yumako-processing.test.mjs
```

Revision 5 (belts) stays in `blueprint-sources/agri-supplies/02-yumako-processing/`.
