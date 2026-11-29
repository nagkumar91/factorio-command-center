# Jellynut processing: tower T2 and one biochamber, 191 jelly a minute, seeds back to the tower

Factorio 2.1.25 Space Age, Gleba recipes on the save surface "nauvis". Blueprint 3 of 8 of the closed agricultural loop (target 60 packs a minute). Fixed recipe, 4 productivity-module-2 in the biochamber, one agricultural tower, fast inserters, fast belts.

Native: **passed** for this exact string (candidateSha256 below), 6 scenarios, each its own headless game: throttled, fuel cut, cold loop, bootstrap, long block, ceiling. See "Measured".

candidateSha256: `4dfaee24f16b545fea849d3d3fb0392644f3983f07e4f8a832ddadc8d703d51e`

## What it does

Jellynut tower T2 (192.5, 56.5) stands in the south-west corner of the natural jellynut soil. Its two arms put the fruit on a three-tile belt; one arm feeds the biochamber JP1 (186.5, 57.5), recipe jellynut-processing (1 s, 1 jellynut gives 4 jelly and a 2 % chance of a jellynut seed). With the four productivity-module-2 the chamber runs at speed 1.2, productivity 1.74x and 1.7 MW of nutrients (0.85 a second while crafting). Two jelly arms put the jelly on the belt to J-OUT. A seed arm puts the seeds in a passive provider chest; a requester chest (jellynut-seed 30) and an arm return them to the tower, by the logistic robots of the existing roboport (173, 68).

- Target 191 jelly a minute needs 27.4 fruit a minute (2.74 jellystems growing: a tree gives 50 fruit in 5 minutes), 27.4 crafts a minute out of 72: duty 0.38, 19.4 nutrients a minute.
- Seeds: 0.95 a minute made, 0.55 needed (one per harvested tree).
- Jelly spoils in 4 minutes; jellynut in 60 minutes; nutrients in 5 minutes.

## Placement

Blueprint top-left tile on world tile (180, 53); footprint 14 x 8 = 112 tiles, world x 180 to 193, y 53 to 60. Everything stands where the brief puts it. Entities: 1 agricultural-tower, 1 biochamber, 5 display-panel, 8 fast-inserter, 10 fast-transport-belt, 1 passive-provider-chest, 1 requester-chest, 1 substation.

```
    01234567890123
 53 ............R.
 54 .....sPD....iD
 55 .....fkD.siTTT
 56 .D.sjBBB.s.TTT
 57 swww.BBBisiTTT
 58 ...njBBB......
 59 ........##D...
 60 ........##....
```

T tower, B biochamber, s n e w belts (flow direction), i fast inserter, j jelly arm (filter jelly, spoilage), k seed arm (filter jellynut-seed), f fuel arm (filter nutrients), P provider chest, R requester chest, # substation, D display panel. The module request is part of the blueprint (bots insert the four modules); the tower and the chamber stand on natural jellynut soil (they take plant cells the tower could otherwise use).

## Ports (tile centres, world coordinates)

| Id | In/out | Item | What | Tile | Kind | Per minute at target | Per minute at most |
|---|---|---|---|---|---|---|---|
| IN-1 | in | nutrients | N3 (nutrients, the chamber's fuel) | (185.5, 54.5) | belt, flows south | 19.4 | 51 |
| IN-2 | in | jellynut-seed | requester chest (jellynut-seed 30, seeds back to the tower) | (192.5, 53.5) | requester-chest | 0.95 | 2.51 |
| OUT-1 | out | jelly | J-OUT (jelly) | (180.5, 57.5) | belt, flows south | 191 | 277.2 |
| OUT-2 | out | jellynut-seed | provider chest (jellynut-seed) | (186.5, 54.5) | provider-chest | 0.95 | 2.51 |
| POWER | in | electricity | substation, the only power entry, labelled by a display panel | (189, 60) | 2 x 2 substation; the outside substation goes at (186, 62), within wire reach | | |

- N3 (185.5, 54.5): one belt tile flowing south into the fuel arm. Bring nutrients to it from the north (185.5, 53.5) or from the west (184.5, 54.5). The fuel arm takes nutrients only.
- J-OUT (180.5, 57.5): the jelly belt leaves flowing south onto (180.5, 58.5), where blueprint 4 takes it on. From the two entry tiles (183.5, 56.5) and (183.5, 58.5) to J-OUT it is five tiles, about a second at fast belt speed.
- Seeds: provider chest (186.5, 54.5) gets them from the seed arm (186.5, 55.5); requester chest (192.5, 53.5) asks for 30 and the arm (192.5, 54.5) puts them into T2's seed slots. The chests need a logistic network that covers them: the roboport (173, 68) does (native: checked with that roboport and four robots).

## Measured (native, Gleba surface laid out like the save around the tower)

30 minutes steady at the target (jelly exit drawn at 191 a minute, nutrients offered freely):

- Jelly out: **191 a minute** (made 191.2); fruit taken 27.4 a minute; nutrients burnt 19.4 a minute; seeds made 0.9 a minute (the tower needs 0.55).
- Nothing starved: chamber without fuel or power 0 % of samples, fruit belt and tower output both empty 0 %, draw found the exit empty 0 %; the chamber waited between two fruit 3.1 % of samples.
- Power draw at the target: tower 3.2 kW, inserters 47.3 kW (the biochamber burns nutrients, no electricity).
- Jellystems standing: 19 to 23; 24 cells were given a tree at the start.

Jelly exit blocked 4 minutes: jelly drawn 0; the chamber crafted 0 times in the last 2 minutes (stalled); the tower stopped (trees 19 before and 19 after); 11 fruit on the fruit belt and 69 in the tower's output; no tree and no seed lost. Released: 300 jelly a minute at once; 95 % of 191 within 60 s. The jelly that stood on the exit meanwhile spoiled (4 minutes): 58 spoilage left on J-OUT (see "Spoilage").

Blocked 15 minutes with nutrients still offered, then released: 95 % of 191 within 60 s, 55 spoilage left on J-OUT.

Nutrients withheld 12 minutes: the chamber crafted 0 times in the last 4 minutes, jelly drawn 0, trees 23 to 23, no spoilage item left on the exit; supplied again: back to 95 % within 60 s.

Cold loop (3 jellystems and no seed anywhere at the start, one hour at the target): the seeds went provider chest, roboport (173, 68), requester chest, tower, and the tower grew from 3 to 19 jellystems; jelly 191 a minute, seeds 0.8 a minute.

Bootstrap: 10 nutrients put in the chamber by hand made 14 crafts (96 jelly with the productivity bonus).

Tower ceiling, no demand (every fruit taken off the belt, seeds topped up, chamber without fuel): **190 fruit a minute** sustained over 20 minutes with 18 to 19 jellystems standing; the two fruit arms could carry 277. That is 6.9 times the 27.4 fruit a minute the loop needs. The brief's estimate of about 290 counts the jellystems that already stand; the tower replants only in plant cells nothing stands on, and here 19 of its 48 cells took a tree (the chamber, belts and inserters stand on others, and the soil ends at y 59), so the sustained figure is about 19 trees times 10.

Jelly from the chamber's exit belts to J-OUT: 0.7 s, against a 60 s allowance and a 4 minute life. At its limit the two jelly arms carry 277 a minute.

## Spoilage and idle behaviour (native findings)

- The jelly arms take jelly and spoilage. If J-OUT stands blocked for more than 4 minutes the jelly in the chamber and on the exit spoils; without the spoilage filter the chamber's output slot would stay full for good. After a release the spoilage leaves on J-OUT: blueprint 4's jelly belt has to carry spoilage on to the spoilage chamber or it will stop at its end. The same happens when the chamber idles more than 5 minutes with nutrients in its fuel slot (they spoil, the arm clears them).
- Fruit spoils in 60 minutes, so a fruit belt backed up for an hour holds spoilage at the input arm; otherwise the tower and the belts keep their fruit.
- A blocked exit is harmless: the chamber stalls, the three-tile fruit belt and the tower's output fill, the tower stops harvesting, nothing is lost.
- Nutrients that stand 5 minutes on N3 spoil on the tile. Native: after a 15 minute block with nutrients offered the chamber recovered within the 60 s window; a belt that keeps moving past N3 is the safer feed.

## Bootstrap

Put 10 nutrients into JP1 by hand (native: they make 14 crafts); the standing jellystems are ripe, the first jelly and seeds come within a minute, and the seeds go round the loop by themselves.

## Open numbers

- The plant cells the tower can use in the save depend on where the natural jellystems stand and what the other blueprints put near it; the figure above is for the planted grid.
- One chamber at duty 0.38: the chamber could take 2.6 times the target before a second one is needed. N3 geometry is blueprint 5's to confirm.

## Files

`blueprint.txt` the string, `manifest.json` the design, ports, sizing and candidateSha256, `ports.json` the ports with world tiles, `footprint.json`, `static-audit.json` (35 checks, all passed), `native-report.json` and `native-status.json` (only for a passing run of this exact string). Generator `scripts/agri-supplies/03-jellynut-processing/generate.mjs` (pinned data `prototypes.json` from `pin-prototypes.mjs`); native run `node scripts/agri-supplies/03-jellynut-processing/native.mjs` (headless, a private profile, about a minute); test `tests/agri-03-jellynut-processing.test.mjs`.
