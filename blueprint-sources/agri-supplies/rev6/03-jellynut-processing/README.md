# Jellynut processing, revision 6 (no belts): tower T2 and one biochamber, 191 jelly a minute, crates for every hand-off

Factorio 2.1.25 Space Age, Gleba recipes on the save surface "nauvis". Blueprint 3 of 8 of the closed agricultural loop (target 60 packs a minute), revision 6: no belts, every hand-off is a passive provider chest, robots, a requester chest and an inserter, except the tower which feeds the chamber through one inserter. Robots are assumed unlimited with storage 2 (payload 3) and speed 4 (8.25 tiles a second). Fixed recipe, 4 productivity-module-2 in the biochamber, one agricultural tower, fast and bulk inserters, no belt. The previous revision (blueprint-sources/agri-supplies/03-jellynut-processing) is untouched.

Native: **passed** for this exact string (candidateSha256 below), 9 scenarios, each its own headless game: throttled, full chests, fuel cut, cold loop, bootstrap, ceiling, cap 95, requests 262-119, requests 131-60. See "Measured".

candidateSha256: `afa079738017f30494fc8ddd6364a7302d5ec1479adde8bef0b7a515cfa9c736`

## What it does

Jellynut tower T2 (192.5, 56.5) stands in the south-west corner of the natural jellynut soil. One fast inserter (190.5, 56.5) takes the fruit from its output into the biochamber JP1 (188.5, 56.5), recipe jellynut-processing (1 s, 1 jellynut gives 4 jelly and a 2 % chance of a jellynut seed). With the four productivity-module-2 the chamber runs at speed 1.2, productivity 1.74x and 1.7 MW of nutrients (0.85 a second while crafting). Two filter bulk inserters put the jelly (and its spoilage) into the passive provider chests PJ1a and PJ1b, each wired to its own chest and enabled only while the chest holds fewer than 20 jelly. A filter inserter puts the seeds into the passive provider chest S3; the requester chest RQ-S2 (jellynut-seed 30) and an inserter return them to the tower by the logistic robots of the existing roboport (173, 68). Fuel arrives in the requester chest RQ-N3 (nutrients 39, two minutes of 19.4 a minute) and a filter inserter.

- Target 191 jelly a minute needs 27.4 fruit a minute (2.74 jellystems growing: a tree gives 50 fruit in 5 minutes), 27.4 crafts a minute out of 72: duty 0.38, 19.4 nutrients a minute.
- Seeds: 0.95 a minute made, 0.55 needed (one per harvested tree).
- Jelly spoils in 4 minutes; jellynut in 60 minutes; nutrients in 5 minutes.

## Placement

Blueprint top-left tile on world tile (184, 53); footprint 10 x 8 = 80 tiles, world x 184 to 193, y 53 to 60, inside the brief's box x 183-195, y 52-62; every chest stands at y <= 92.5 and inside the roboport's logistic area (x 148-198, y 43-93). Entities: 1 agricultural-tower, 1 biochamber, 2 bulk-inserter, 6 display-panel, 4 fast-inserter, 3 passive-provider-chest, 2 requester-chest, 1 substation.

```
    4567890123
 53 ....P...R.
 54 ....kD..iD
 55 DPJBBB.TTT
 56 ...BBBiTTT
 57 DPJBBB.TTT
 58 ....f.....
 59 ....RD##D.
 60 ......##..
```

T tower, B biochamber, i fast inserter, J filter bulk inserter (jelly, spoilage; wired to the chest on its west side), k seed arm (filter jellynut-seed), f fuel arm (filter nutrients), P passive provider chest, R requester chest, # substation, D display panel. The module request is part of the blueprint (bots insert the four modules); the tower and the chamber stand on natural jellynut soil (they take plant cells the tower could otherwise use). Two red-wire links (chest to inserter) are the only wires.

## Ports and crates (tile centres, world coordinates)

| Id | In/out | Item | What | Tile | Kind | Per minute at target | Per minute at most |
|---|---|---|---|---|---|---|---|
| IN-1 | in | nutrients | RQ-N3 (requester chest, nutrients 39, the chamber's fuel) | (188.5, 59.5) | requester-chest | 19.4 | 51 |
| IN-2 | in | jellynut-seed | RQ-S2 (requester chest, jellynut-seed 30, seeds back to the tower) | (192.5, 53.5) | requester-chest | 0.95 | 2.51 |
| OUT-1 | out | jelly | PJ1a (passive provider chest, jelly, enabled below 95) | (185.5, 55.5) | provider-chest | 95.5 | 138.6 |
| OUT-2 | out | jelly | PJ1b (passive provider chest, jelly, enabled below 95) | (185.5, 57.5) | provider-chest | 95.5 | 138.6 |
| OUT-3 | out | jellynut-seed | S3 (passive provider chest, jellynut-seed) | (188.5, 53.5) | provider-chest | 0.95 | 2.51 |
| POWER | in | electricity | substation, the only power entry, labelled by a display panel | (191, 60) | 2 x 2 substation; the outside substation goes at (186, 62), within wire reach | | |

Inserters (world): fruit (190.5, 56.5); jelly bulk (186.5, 55.5) and (186.5, 57.5); seeds out (188.5, 54.5); seeds back (192.5, 54.5); fuel (188.5, 58.5).

## Requests and robots

| Chest | Request | Why |
|---|---|---|
| RQ-S2 (192.5, 53.5) | jellynut-seed 30 | seeds do not spoil; the tower's three input slots hold 3 stacks |
| RQ-N3 (188.5, 59.5) | nutrients 39 | two minutes of 19.4 a minute |
| PJ1a, PJ1b | none; cap 20 each | brief 4 requests the jelly (plan: RQ-J1 (174.5, 57.5) and RQ-J2 (174.5, 62.5), see Findings for the amounts) |
| S3 (188.5, 53.5) | none | the seeds wait for RQ-S2 |

Trips (storage 2, payload 3, speed 4 = 8.25 tiles a second, trip = 2 d / 8.25 + 4 s, per bot 180 / trip), from the pinned arithmetic with the plan's requesters (jelly split 262 : 119):

| Link | d (tiles) | Trip (s) | Per bot a minute | Rate a minute | Busy bots |
|---|---|---|---|---|---|
| PJ1a -> RQ-J1 | 11.18 | 6.71 | 26.8 | 65.67 | 2.45 |
| PJ1a -> RQ-J2 | 13.04 | 7.16 | 25.1 | 29.83 | 1.19 |
| PJ1b -> RQ-J1 | 11 | 6.67 | 27 | 65.67 | 2.43 |
| PJ1b -> RQ-J2 | 12.08 | 6.93 | 26 | 29.83 | 1.15 |
| S3 -> RQ-S2 | 4 | 4.97 | 36.2 | 0.95 | 0.03 |
| nutrient provider -> RQ-N3 | 5 | 5.21 | 34.5 | 19.44 | 0.56 |

Busy bots in all: 7.81 (a bot that leaves the roboport first has a longer round trip; the native run counts them below).

## Measured (native, Gleba surface laid out like the save around the tower, 100 robots with storage 2 and speed 4 in the roboport (173, 68))

The jelly leaves by the robots from PJ1a/PJ1b to two requester chests RQ-J1 (174.5, 57.5) and RQ-J2 (174.5, 62.5) of the next blueprint, which the harness drains at the demand (requests 100 and 100, see "Findings"); nutrients come by robots from a provider chest at (183.5, 59.5), 5 tiles from RQ-N3.

30 minutes steady at the target (jelly drained at 191 a minute):

- Jelly drained: **191 a minute** (made 195.7); fruit taken 28.1 a minute (plan 27.4); nutrients burnt 19.9 a minute (plan 19.4); seeds made 0.97 a minute (the tower needs 0.55).
- Nothing starved: chamber without fuel or power 0 % of samples, chamber input and tower output both empty 0 %, draw found a requester empty 0 %; the chamber waited for fruit 2.9 % of samples.
- Jelly age (4 minutes of life): the oldest jelly drained was **1.42 minutes** old (mean 1.3); the requesters held 191 jelly on average; a provider chest never held more than 21 (cap 20); transit from PJ1a/b to a requester chest 1.8 s.
- Robots: 5.3 busy on average, 7 at most (the plan counts 5 + 3 + 1 + 1 = 10 busy at the target).
- Power draw at the target: tower 3.3 kW, inserters 9.9 kW (the biochamber burns nutrients, no electricity).
- Jellystems standing: 19 to 22; 23 cells were given a tree at the start.

Both jelly provider chests full (no demand from the start, requesters and chests fill, 3 minutes): jelly drained 0; the chamber crafted 0 times in the last minute (stalled); the tower stopped (no fruit harvested in the last minute, trees 23 before and 23 after); 0 fruit in the chamber input and 60 in the tower output; PJ1a/PJ1b held 20 and 20 jelly (the most ever 20); no tree and no seed lost. Drained at once: 500 jelly a minute; 95 % of 191 within 60 s.

Fuel cut (the nutrients provider empty for 12 minutes, jelly drained at once): the chamber crafted 0 times in the last 4 minutes, jelly drained 0, trees 22 to 22, 0 spoilage left in the jelly chests or the chamber output; nutrients again: back to 95 % within 60 s.

Cold loop (3 jellystems and no seed anywhere at the start, 30 minutes warm-up then 60 minutes at the target): the seeds went S3, the robots, RQ-S2, the tower, and the tower grew from 3 to 19 jellystems; jelly 191 a minute, seeds 0.85 a minute.

Bootstrap: 10 nutrients put in the chamber by hand made 14 crafts (96 jelly with the productivity bonus).

Tower ceiling, no demand (every fruit taken off the tower output, seeds topped up, chamber without fuel): **190 fruit a minute** sustained over 20 minutes with 18 to 19 jellystems standing, 6.9 times the 27.4 fruit a minute the loop needs. The brief's estimate of about 290 counts the jellystems that already stand; the tower replants only in plant cells nothing stands on, and here 19 of its 48 cells took a tree (the chamber, chests and inserters stand on others), so the sustained figure is about 19 trees times 10.

## Findings that change the numbers (native, this exact string; harness changes only the named setting)

- **A jelly stack holds 100, an inserter takes from the last occupied slot, and a stack's spoil percentage is the average of what is in it.** The robots drew from one provider chest only (spoilage a minute by chest at cap 95: PJ1a 22.4); the other stays at its cap, its single stack ages together and spoils whole every 4 minutes. (A separate native probe: an inserter facing a chest with stacks aged 0.5, 0.1, 0.9 and 0.3 took the last slot, 0.3, first.) With the brief's cap of 95 per chest: jelly made 215.9 for 191 drained a minute, fruit 31 a minute, 22.4 spoilage a minute (provider chests 22.4, requesters 0), oldest jelly drained 1.79 minutes old (mean 1.69). With the cap 20 that this blueprint uses: jelly made 195.7 for 191 drained a minute, fruit 28.1 a minute, 4.7 spoilage a minute (provider chests 4.7, requesters 0), oldest jelly drained 1.42 minutes old (mean 1.3). So the cap is 20 jelly per chest (about 6 seconds of production, the arms refill it faster than the robots empty it) instead of 95: what the idle chest wastes is its cap every 4 minutes. One constant in the circuit condition (design.mjs JELLY_CAP) changes it.
- **Requesters above one stack waste jelly too.** The same rule holds in RQ-J1/RQ-J2: a request above 100 puts a second stack at the bottom that the inserter never reaches before it spoils. With the plan's two minute requests 262 and 119: jelly made 261.7 for 191 drained a minute, fruit 37.6 a minute, 66.7 spoilage a minute (provider chests 0, requesters 66.7), oldest jelly drained 2.29 minutes old (mean 0.83). With one minute requests 131 and 60: jelly made 218.8 for 191 drained a minute, fruit 31.5 a minute, 28 spoilage a minute (provider chests 4.7, requesters 23.3), oldest jelly drained 1.46 minutes old (mean 0.76). With 100 and 100 (one stack each): jelly made 195.7 for 191 drained a minute, fruit 28.1 a minute, 4.7 spoilage a minute (provider chests 4.7, requesters 0), oldest jelly drained 1.42 minutes old (mean 1.3). The age at the draw is under 3 minutes in every case, so the brief's age test (d) passes by the letter, but only requests of 100 or less keep the waste at the idle provider chest's. Brief 4 should request at most 100 jelly in each requester (RQ-J1 127 a minute drains it in under a minute; the robots refill in seconds).

## Spoilage and idle behaviour (native findings)

- The jelly arms take jelly and spoilage. If the chests stand full for more than 4 minutes the jelly in them and in the chamber spoils; without the spoilage filter the chamber's output slot would stay full for good. The spoilage sits in the provider chests (the plan's spoilage recycler requests it from there).
- Fruit spoils in 60 minutes, so fruit backed up for an hour spoils in the tower output; otherwise the tower and the chamber keep it.
- A full set of chests is harmless: the chamber stalls, the chamber input and the tower output fill, the tower stops harvesting, nothing is lost.
- Nutrients spoil in 5 minutes; RQ-N3 holds two minutes of them, so an idle chamber lets the chest's nutrients rot, which the next delivery does not clear.

## Bootstrap

Put 10 nutrients into JP1 by hand (native: they make 14 crafts); the standing jellystems are ripe, the first jelly and seeds come within a minute, and the seeds go round the loop by themselves.

## Open numbers

- The plant cells the tower can use in the save depend on where the natural jellystems stand and what the other blueprints put near it; the figures above are for the planted grid.
- The jelly provider cap is 20, not the brief's 95 (measured above); the two jelly requesters of brief 4 must ask for at most 100 each, not 262 and 119.
- One chamber at duty 0.38: the chamber could take 2.6 times the target before a second one is needed.
- Robots in the test are 100 in the one roboport at (173, 68); charging and the real save's other roboports are not modelled.

## Files

`blueprint.txt` the string, `manifest.json` the design, ports, sizing and candidateSha256, `ports.json` the ports with world tiles, `footprint.json`, `static-audit.json` (33 checks, all passed), `native-report.json` and `native-status.json` (only for a passing run of this exact string). Generator `scripts/agri-supplies/rev6/03-jellynut-processing/generate.mjs` (pinned data `prototypes.json` from `pin-prototypes.mjs`); native run `node scripts/agri-supplies/rev6/03-jellynut-processing/native.mjs` (headless, a private profile, about a minute); test `tests/agri-rev6-03-jellynut-processing.test.mjs`.
