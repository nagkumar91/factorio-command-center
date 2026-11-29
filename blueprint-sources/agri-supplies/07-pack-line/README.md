# Agri pack line · bioflux in, 60 science packs a minute to one provider chest

**Natively tested** in Factorio 2.1.25 for the exact string in `blueprint.txt` (SHA-256 `8a671522ab97e84fbf7da61c67825f6f0b16eae403c82883f20bf1515a0c5df2`): the native protocol passed in all 6 scenarios. Report: `native-report.json`. The three pack chambers beside it are stand-ins (see "Native test" below).

Carries **bioflux** from the bioflux chambers' output tile into the three **pack chambers** of the egg cell, and carries the finished **agricultural science packs** out of them to **one passive provider chest** outside the egg cell wall, from where the lab robots take them. Vanilla Space Age 2.1.25, save surface nauvis (every surface condition stripped), fixed recipes, no modules, no beacons, normal quality, one substation, one circuit wire (chest to lamp). **No egg ever touches this blueprint:** the pack chambers are not part of it and its feed arms take bioflux only.

## What the game data says

Checked against the pinned dump of the installed game (`scripts/agri-supplies/07-pack-line/prototypes.json`):

- `agricultural-science-pack`: 1 bioflux and 1 pentapod egg make 1 pack in **4 s** (category organic, productivity allowed). A pack chamber is a biochamber with four productivity module 2: speed 1.2 and productivity 1.74x (computed from the pinned module effects and the biochamber's base +50%), so a craft takes 3.3 s and gives 1.74 packs. **60 packs a minute take 34.5 bioflux a minute** (11.5 for each of the three), and one chamber can do at most 18 crafts = 31.3 packs a minute (54.0 bioflux and 94.0 packs for all three). At the target a chamber is busy 64% of the time and burns 32.6 nutrients a minute (51 a minute while crafting; not this blueprint's concern).
- Bioflux spoils in **120 minutes**, packs in **60 minutes** (both into spoilage). A fast belt carries 3.75 tiles a second, so the 46 belt entities of the bioflux line take well under a minute: the line's length costs nothing.
- The chest is a passive provider chest: 48 slots of 200 packs = **9,600 packs = 160 minutes of full output**.

## Size and parts

- Footprint **20 x 28 = 560 tiles**, 81 entities: 7 display panel, 7 fast inserter, 56 fast transport belt, 8 fast underground belt, 1 passive provider chest, 1 small lamp, 1 substation. Blueprint tile (0,0) is world tile **(177,64)**; world tile = blueprint tile + (177,64). The egg cell yard is x170-194, y74-98.
- **Bioflux line**: 46 belt entities (4 underground pairs among them), one lane of one belt, as the egg cell brief asked. From B-OUT (177,64) south down x=177 through the north gate (177,74) to (177,78), east under the nutrients column x=179 (underground 178 to 180), south down x=181 to the P-A pocket (181,81), east and under x=183 and egg chamber E1 of lineage B (underground (182,81) to (187,81)), through the P-B pocket (189,81), under x=191 (underground (190,81) to (192,81)), around the east side of the yard (x=193) and under the pack collector (underground (193,85) to (193,88)), then west along y=89 to the P-C pocket (181,89), where it ends. Three filtered fast inserters pick from the pocket tiles as the line passes: (181.5,82.5) into P-A, (189.5,82.5) into P-B, (181.5,90.5) into P-C.
- **Pack collector**: 18 belts. P-C's pack arm (180.5,90.5) drops at (180,89), the belt goes north to y=87 and east along y=87 to (193,87), north to (193,86) and east through the east gate (194,86). P-A's pack arm (181.5,86.5) and P-B's (189.5,86.5) drop on y=87 on the way. The three pack arms take packs and their spoilage only. At the gate a fast inserter (195.5,86.5) puts packs into the chest (196.5,86.5).
- **Alarm**: a lamp at (195.5,87.5) on a red wire from the chest, lit when the chest holds more than 7679 packs, that is 80% of 9,600 (7680 or more). The wire carries the chest's pack count, so the egg cell's own alarm logic can read it too.
- **Power**: one substation with centre (187,91) (tiles (186,90) to (187,91)) covers every inserter and the lamp; connect it to the base grid (labelled "POWER: connect substation"). An outside substation at blueprint tile (12,30) = world (189,94) is within wire reach (the native test used that spot).

## Layout

```
world x: 177 on the left, +1 each column; world y on the left of each row
y64  s...................
y65  sD..................
y66  s...................
y67  s...................
y68  s...................
y69  s...................
y70  s...................
y71  s...................
y72  s...................
y73  s...................
y74  s...................
y75  s...................
y76  s...................
y77  s...................
y78  e>.Es...............
y79  ....s...............
y80  ....s...............
y81  ....e>....Eee>.Es...
y82  ....f.......f...s...
y83  ...PPP.....PPP..s...
y84  ...PPP.....PPP..s...
y85  ...PPP.....PPP..v...
y86  ....p.......p...eepC
y87  ...eeeeeeeeeeeeen.LD
y88  ...n.DD......D..S.D.
y89  ...nswwwwwwwwwwww...
y90  ...pf....##D........
y91  ...PPP...##.........
y92  ...PPP..............
y93  ...PPP..............
```

`n e s w` fast (red) belt, the way it runs; `^ > v <` underground entrance and `N E S W` underground exit (the way the items travel); `f` fast inserter filtered to bioflux; `p` fast inserter filtered to packs; `C` passive provider chest; `L` lamp; `#` substation; `D` display panel; `P` pack chamber of the egg cell (a stand-in, not in this blueprint).

## Ports

Every end port has a display panel (item icon, `IN:` or `OUT:` or the chamber's id, and the per-minute figure at the target). World tiles, x east and y south. "At most" is the three chambers at their limit. Measured figures are the steady scenario of the native run (the bioflux-in rows show bioflux used a minute by that chamber).

| Port | Item | Kind | Where | At target | At most | Measured, steady |
| --- | --- | --- | --- | ---: | ---: | ---: |
| IN-1 bioflux belt | bioflux | belt, flowing south | (177,64) (blueprint (0,0)), centre (177.5,64.5); the bioflux chambers' inserter at (177.5,63.5) drops on it | 34.5/min | 54/min | 34.5/min |
| P-A bioflux in | bioflux | inserter into P-A (stand-in centre (181.5,84.5)) | inserter (181,82), centre (181.5,82.5) | 11.5/min | 18/min | 11.5/min |
| P-A packs out | agricultural-science-pack | inserter out of P-A | inserter (181,86), centre (181.5,86.5) | 20/min | 31.3/min | 20.0/min |
| P-B bioflux in | bioflux | inserter into P-B (stand-in centre (189.5,84.5)) | inserter (189,82), centre (189.5,82.5) | 11.5/min | 18/min | 11.5/min |
| P-B packs out | agricultural-science-pack | inserter out of P-B | inserter (189,86), centre (189.5,86.5) | 20/min | 31.3/min | 20.0/min |
| P-C bioflux in | bioflux | inserter into P-C (stand-in centre (181.5,92.5)) | inserter (181,90), centre (181.5,90.5) | 11.5/min | 18/min | 11.5/min |
| P-C packs out | agricultural-science-pack | inserter out of P-C | inserter (180,90), centre (180.5,90.5) | 20/min | 31.3/min | 20.0/min |
| OUT-1 chest | agricultural-science-pack | passive provider chest | chest (196,86), centre (196.5,86.5); its inserter at (195.5,86.5) | 60/min | 94/min | 60.0/min |

- **Gates**: the bioflux belt stands on the wall tile (177,74) flowing south; the collector ends on the wall tile (194,86) flowing east. Nothing else crosses the wall: the four underground hops on the way ((178,78) to (180,78), (182,81) to (187,81), (190,81) to (192,81), (193,85) to (193,88)) pass under belts or chambers inside the yard.
- **Hand-off to the egg cell**: its pack chambers P-A, P-B, P-C must stand with their top-left tiles at (180,83), (188,83) and (180,91) (centres (181.5,84.5), (189.5,84.5), (181.5,92.5)); this blueprint reaches them through the north face tiles (181,82), (189,82) (feed arms into P-A and P-B), (180,90) and (181,90) (pack arm and feed arm of P-C), and the south face tiles (181,86), (189,86) (pack arms of P-A and P-B). The other faces are free for the egg cell's own inserters: P-A and P-B keep (180,82), (182,82), (180,86), (182,86) etc., P-C keeps (182,90), its south face and its east face.
- **Hand-off to the lab link**: packs appear in the passive provider chest at (196.5,86.5) at 60 a minute (at most 94.0), on the user's one logistic network (id 2). Nothing else leaves.

## What this blueprint asks of its neighbours

Nothing of this blueprint stands on a tile the egg cell brief gives to the egg chambers, the pack chambers, the pair inserters, the E2 to P inserters, the water station box (x186-193, y75-80), the eight laser turrets, the roboport (173,68), the nutrients gate (179,74), the wall ring (except the two gates) or the bioflux chambers' BF2 and its inserter. The static audit checks 34 such areas.

Things the other blueprints must know:

- The bioflux belt uses the wall tile (177,74), the column x=177 (y=64 to 78), the row y=78 from x=177 to 181 and the column x=181 from y=78 to 81; after that it runs under or beyond the egg cell's columns. **The columns x=179, x=183 and x=191 are free of this blueprint** from y=75 down to y=86 (x=179 down to y=89): the line hops under them at y=78 and y=81, and only the rows y=87 and y=89 (x=180 to 193) cross x=183 and x=191. The nutrients belt from the gate (179,74) can run down x=179 to (179,81) and its pocket (180,81) for P-A's north face (180,82); a belt ending at (180,81) must not point east (it would feed the bioflux tile (181,81)).
- The east strip x=193 from y=81 to y=89 and the rows y=87 and y=89 (x=180 to 193) are taken; row y=88 holds three panels at (182,88), (183,88), (190,88).
- A nutrients belt coming from the north gate to the west side of the yard crosses the bioflux column x=177 between y=75 and y=77: it has to go under it (underground belt).
- The bioflux line is long (the egg cell brief estimated 25 tiles; this is 46 belt entities). That is free: bioflux lives 120 minutes.

## Behaviour to know before connecting it

- **Feeding order.** The three feed arms pick from one line in order of the belt: P-A first, then P-B, then P-C. When the egg cell is what limits each chamber (each lineage makes about 11.5 net eggs a minute), every chamber takes its share and the surplus goes on. When eggs are plentiful, P-A and P-B take all they can (up to 18 bioflux a minute each) and P-C gets the rest, which is little or nothing: the total is still 60 packs a minute, but the third lineage idles. Measured with eggs plentiful: P-A 31.3, P-B 28.7, P-C 0 packs a minute (total 60). A guaranteed equal split needs a splitter loop; that was not built here (see open numbers).
- **Spoilage on the pack arms.** A pack spoils in 60 minutes. The pack arms therefore also take spoilage, so a collector that was blocked for more than an hour cannot jam a chamber; the spoilage then goes into the chest. Keep the chest drained (the lab robots) or watch the lamp.
- **Bioflux spoils in 2 hours.** After a stall longer than that the line ends in spoilage the feed arms do not take. A stall of 10 minutes loses nothing (native test).
- **Chest full.** The collector backs up, the pack chambers fill their output slots and stop within a few minutes, the bioflux line backs up behind them, the lamp is lit from 80%. Nothing is lost.

## Native test (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (51 technologies), nothing else. Each scenario is its own game with a fresh import of this string on a Gleba surface (the pack recipe needs the pressure the save gets from EverythingOnNauvis; belts, inserters, chests and lamps do not depend on the surface). **Stand-ins**: the three pack chambers (biochamber, recipe agricultural-science-pack, four productivity module 2: speed 1.2, productivity 1.74x) stand at the egg cell positions and six idle egg chambers stand beside them as obstacles; the harness gives the pack chambers nutrients as fuel and pentapod eggs at 11.5 a minute each (their lineage's net egg rate) and only while a chamber can craft; **no egg is ever put on this blueprint**. The bioflux entrance is offered exactly its panel figure; the chest is emptied at the rate a phase says (the lab robots). Pass floor: 57 packs a minute (95% of 60), no chamber below 90% of its share.

- **(a) and (b) steady** (10 minutes warm-up, then 30 measured, chest not emptied): 60.0 packs a minute reach the chest from 34.5 bioflux a minute; bioflux used by P-A, P-B, P-C 11.5, 11.5, 11.5 a minute (20, 20, 20 packs); the chambers were working P-A 67.1%, P-B 67.1%, P-C 67.5% of the time; 2,377 packs in the chest at the end; nothing blocked, no item other than bioflux or packs ever stood on any entity of the blueprint.
- **(c) chest full**: the alarm lamp is off with 7,679 packs and lit with 7,680 (80%). With the chest filled to 9,600 packs the last craft came 105 s into the phase, then all three chambers stood still for the rest of the 20 minutes, the chest stayed at 9,600, the alarm stayed lit, 422 bioflux stood on the line; nothing was lost (every bioflux and pack accounted for). Emptied at 400 packs a minute: back to 95% of 60 after 60 s, alarm off.
- **(d) chest emptied at 60 a minute**: 60.0 packs a minute arrive and the chest level changed by 0 packs over 20 minutes (flat).
- **(e) bioflux belt stalled 10 minutes**: the last craft came more than 5 minutes before the end; nothing lost. Released: back to 95% after 93 s.
- **Eggs plentiful** (not the brief's case): P-A 31.3, P-B 28.7, P-C 0 packs a minute, total 60.
- **Both ends open (limit)**: bioflux 54 a minute taken (54 consumed) and 94.1 packs a minute out, P-A 31.4, P-B 31.3, P-C 31.3 per chamber.
- Items ever found on the blueprint that were not bioflux or packs (eggs included): 0.

## Open numbers

- **Chest alarm threshold**: 80% (7680 packs) was built as the brief asked. It lights a lamp and puts the pack count on the red wire; how the egg cell's alarm uses it is the egg cell's decision.
- **Collector length**: 18 belts (the brief estimated 20). **Bioflux line**: 46 belt entities (estimated 25).
- **Lab consumption**: the labs must take 60 packs a minute or the chest fills in 160 minutes and the cell stops (user to confirm 60 a minute is consumable).
- **Equal split between the three chambers** is not guaranteed when eggs are plentiful (above). A 1:1:1 split needs three splitters and a return belt (a 2:1 splitter with a loop, then a 1:1 splitter) in a block about 4 x 5 tiles plus three branches into the yard; the free tiles inside the yard are contested by the nutrients columns and the water station, so it is left to the egg cell's layout decision.
- **Nutrients and water** reach the pack chambers by the egg cell blueprint; this one only keeps the faces it uses.
- The native test ran on a Gleba surface, not nauvis. The pack recipe is surface limited in the pinned data (pressure 2000); the save strips surface conditions, which cannot change what belts, inserters, a chest and a lamp do.

## What to preserve

- The six filtered arms keep their filters (feed arms: bioflux only; pack arms: packs and spoilage).
- The bioflux line carries bioflux only and the collector packs only. Nothing else may share them, and neither line may touch the other (the audit checks this).
- The chest wire (red) and the lamp condition: more than 7679 packs.
- The panels (they are the labels).

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/07-pack-line/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/07-pack-line/audit.mjs        # static audit (35 checks)
node scripts/agri-supplies/07-pack-line/native.mjs       # native protocol, 6 scenarios (needs the installed game; about 1 minute)
node --test tests/agri-07-pack-line.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/07-pack-line/prototypes.json`, runs one game at a time in a private profile under `.cache/agri-07-pack-line/` (or `AGRI_RUN_ROOT`) and never touches the player's saves or mod profile.
