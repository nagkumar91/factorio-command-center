# Agri pack line, revision 6 · bioflux crates in, 60 science packs a minute out in three crates, robots only

**Natively tested** in Factorio 2.1.25 for the exact string in `blueprint.txt` (SHA-256 `6a23d1ee75c8cbe62fabe90acda96b07cb86cb21371c540f97c1d9be48ca09c7`): all 5 native scenarios passed. Report: `native-report.json`. The three pack chambers and everything else around it are stand-ins (see "Native test" below); the egg keep-alive and the 40-minute hatch count belong to the egg cell and were not run here, so the brief's test (c) is only partly covered.

Revision 6 of the pack line: **no belts and no underground belts**. Bioflux reaches the three pack chambers of the egg cell through three **requester chests** (request 23 each: two minutes of 11.5 a minute) and a filtered inserter each; the finished **agricultural science packs** leave each chamber through a filtered inserter into its own **passive provider chest**, from where robots take them to the labs (brief 8). Vanilla Space Age 2.1.25, save surface nauvis (every surface condition stripped), fast inserters, normal quality, no modules, no beacons, one substation. **No egg ever touches this blueprint:** the pack chambers are not part of it, its inserters are filtered, and the native test scans every chest, inserter hand and robot cargo every second for an egg (none, ever).

## What the game data says

Checked against the pinned dump of the installed game (`scripts/agri-supplies/rev6/07-pack-line/prototypes.json`):

- `agricultural-science-pack`: 1 bioflux and 1 pentapod egg make 1 pack in **4 s**. A pack chamber is a biochamber with four productivity module 2: speed 1.2, productivity 1.74x, so a craft takes 3.3 s and gives 1.74 packs. **60 packs a minute take 34.5 bioflux a minute** (11.5 for each of the three), and one chamber can do at most 18 crafts = 31.3 packs a minute (54.0 bioflux and 94.0 packs for all three). At the target a chamber is busy 64% of the time and burns 32.6 nutrients a minute (not this blueprint's concern).
- Bioflux spoils in **120 minutes**, packs in **60 minutes** (both into spoilage). A 2-minute request keeps the requester far below the bioflux life; a provider chest that is not emptied for an hour holds spoiled packs (the pack inserters also take their spoilage, so a stalled chest cannot jam a chamber).
- A passive provider chest has 48 slots of 200 packs = **9600 packs** each (480 minutes of one chamber's output). The alarm is set at **80% of 12 stacks = 1920 packs** (12 stacks = 2400; 96 minutes of one chamber's output; 20.0% of the physical chest). That is the brief's wording read literally; 80% of the whole chest would be 7680: see the open numbers.

## Size and parts

- Footprint **14 x 13 = 182 tiles**, 20 entities: 4 display-panel, 6 fast-inserter, 3 passive-provider-chest, 3 requester-chest, 3 small-lamp, 1 substation. Blueprint tile (0,0) is world tile **(179,80)**; world tile = blueprint tile + (179,80). No belt, no pipe, no pole except the substation.
- **Per pack chamber** one requester chest RQ-B (request 23 bioflux) with a fast inserter filtered to bioflux into the chamber, one passive provider chest PK with a fast inserter filtered to packs and their spoilage out of the chamber, and one alarm lamp on a red wire from the PK chest (lit above 1919 packs; the wire carries the pack count, so the egg cell's own alarm logic can read it).
- **Power**: one substation, tiles (187,86) to (188,87), centre (188,87): its supply area (18 x 18) covers every inserter and lamp. Connect it to the base grid (labelled "POWER: connect substation"); an outside substation at (195,88) is within wire reach (the native test used that spot).

## Layout

```
world x: 179 on the left, +1 each column; world y on the left of each row
y80  .L............
y81  DCR.......RD..
y82  .pf.......f..L
y83  ............pC
y84  ..............
y85  ..............
y86  ........##D...
y87  ........##....
y88  ..............
y89  ........pCL...
y90  ..............
y91  ......f.......
y92  ......RD......
```

`R` requester chest; `C` passive provider chest; `f` fast inserter filtered to bioflux; `p` fast inserter filtered to packs and spoilage; `L` lamp; `D` display panel; `#` substation. The pack chambers `P-A` (181.5,84.5), `P-B` (189.5,84.5), `P-C` (185.5,89.5) and the egg chambers belong to the egg cell blueprint and are not drawn.

## Ports

Every port has a display panel with its figure in the text. World tiles, x east and y south, centres of tiles. "At most" is a chamber at its limit. Measured figures are the steady scenario of the native run (bioflux in: crafts a minute of that chamber, one bioflux per craft; packs out: packs a minute made by it).

| Port | Item | Kind | Where | At target | At most | Measured, steady |
| --- | --- | --- | --- | ---: | ---: | ---: |
| RQ-B_A requester chest | bioflux | requester chest, request 23 | chest (181.5,81.5), tile (181,81); inserter (181.5,82.5) into P-A | 11.5/min | 18.0/min | 11.5/min |
| RQ-B_B requester chest | bioflux | requester chest, request 23 | chest (189.5,81.5), tile (189,81); inserter (189.5,82.5) into P-B | 11.5/min | 18.0/min | 11.3/min |
| RQ-B_C requester chest | bioflux | requester chest, request 23 | chest (185.5,92.5), tile (185,92); inserter (185.5,91.5) into P-C | 11.5/min | 18.0/min | 11.4/min |
| PK_A provider chest | agricultural-science-pack | passive provider chest | chest (180.5,81.5), tile (180,81); inserter (180.5,82.5) out of P-A; lamp (180.5,80.5) | 20.0/min | 31.3/min | 20.0/min |
| PK_B provider chest | agricultural-science-pack | passive provider chest | chest (192.5,83.5), tile (192,83); inserter (191.5,83.5) out of P-B; lamp (192.5,82.5) | 20.0/min | 31.3/min | 19.7/min |
| PK_C provider chest | agricultural-science-pack | passive provider chest | chest (188.5,89.5), tile (188,89); inserter (187.5,89.5) out of P-C; lamp (189.5,89.5) | 20.0/min | 31.3/min | 19.8/min |
| POWER | electricity | substation | tile (187,86), centre (188,87) | | | |

- **Hand-off from the biflux blueprint (brief 4):** bioflux appears in the passive provider chest PB (180.5,61.5) at 34.5 a minute and the robots take it to RQ-B_A, RQ-B_B and RQ-B_C, 23 each (a request of 23 refills as soon as a bioflux is used).
- **Hand-off to the lab link (brief 8):** packs appear in PK_A (180.5,81.5), PK_B (192.5,83.5) and PK_C (188.5,89.5) at 20 a minute each, 60 in all, on the user's one logistic network (id 2). Nothing else leaves.

### Robots (trip = 2d / 8.25 + 4 s, per bot = 3 x 60 / trip)

| Leg | Distance (tiles) | Trip | Per bot a minute | Busy bots | Planned |
| --- | ---: | ---: | ---: | ---: | ---: |
| PB (180.5,61.5) -> RQ-B_A (181.5,81.5) | 20 | 8.9 s | 20.3 | 0.57 | 1 |
| PB (180.5,61.5) -> RQ-B_B (189.5,81.5) | 21.9 | 9.3 s | 19.3 | 0.59 | 1 |
| PB (180.5,61.5) -> RQ-B_C (185.5,92.5) | 31.4 | 11.6 s | 15.5 | 0.74 | 1 |

Packs to the labs: 160 tiles, 42.8 s a trip, 4.2 packs per bot-minute, 14.3 bots for 60 a minute (brief 8). In the native test (the lab chest only 32 tiles from the yard) the robots in flight at most were 4 for the bioflux legs alone and 13 with the packs; the figures for the real 160-tile trip are brief 8's.

## What this blueprint asks of its neighbours (and where it differs from the brief)

- **Placement is inside the egg cell yard (x170-194, y74-98)**: the pack chambers stand there, and an inserter can only reach a chamber from a tile beside it. The task text asked to keep every part of this blueprint out of the yard; that cannot be done and still hand off to the chambers, so the parts are the minimum: six inserters on chamber faces, six chests and three lamps within three tiles of those faces, one substation and four panels, every one on a tile no egg cell part keeps (the audit checks 29 reserved areas: egg and pack chambers, pair and E2-to-P inserter tiles, water station box, lasers, roboport, wall ring).
- **Faces used** (the egg cell must leave them free): P-A north face tiles (180,82) and (181,82); P-B north face (189,82) and east face (191,83); P-C south face (185,91) and east face (187,89). The other faces and the third north tile of P-A ((182,82), its chest tile (182,81)) are free for the nutrient requesters of brief 5/6; the substation tiles (187,86), (188,86), (187,87), (188,87) and panel tile (189,86) must be left to this blueprint, or the egg cell moves them.
- **Chest gap rule** (every chest at least 2 tiles from an egg chamber face): PK_A keeps 1 tile from E1_A: the corridor between egg chambers E1_A and E1_B is five tiles wide, so only column x=181 keeps two tiles from both faces, and P-A needs two chests on its north face; no inserter can stand between the chest and the chamber face. All five other chests keep 2 or more.
- The brief's RQ-B coordinates (181.5,82.0), (189.5,82.0), (185.5,86.0) are not tile centres; (185.5,86.0) would touch the south face of egg chamber E2_B, so RQ-B_C stands on the south face of P-C at (185.5,92.5) (distance 31.4 instead of 25).
- The egg cell brief (6) also lists PK chests (cap 600) and a bioflux requester per chamber; this blueprint owns PK and RQ-B (cap 9600 packs, request 23); the egg cell blueprint should not place them a second time.

## Behaviour to know before connecting it

- **Bioflux share.** The robots fill the three requesters from one provider chest; when PB holds less than the three requests they fill them in the order the network serves them, so one requester can sit full while another waits a few seconds. A chamber's eggs arrive at 11.5 a minute, so the order does not matter at the target: each chamber made its share.
- **A requester never holds more than its request plus one trip.** The ceiling the brief asks for is 2.2 x 23 = 50; the most any requester held in any scenario was 25.
- **Provider chest full.** The chamber's output slot fills, the chamber stops, the requester stays at its request, the lamp is lit from 1920 packs. Nothing is lost.
- **Spoilage on the pack inserters.** Packs live 60 minutes; the pack inserters also take spoilage, so a chest not emptied for more than an hour holds spoiled packs; they are offered to the spoilage recycler of brief 5 as spoilage in a passive provider chest.

## Native test (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (50 technologies), nothing else. Each scenario is its own game with a fresh import of this string on a Gleba surface (the pack recipe needs the pressure the save gets from EverythingOnNauvis; chests, inserters, robots and lamps do not depend on the surface). **Real robots**: 100 logistic robots in a roboport at (173,68), worker robot storage bonus 2 (payload 3) and speed 8.25 tiles a second set on the force. **Stand-ins**: the provider chest PB (180.5,61.5) is filled by the harness at the phase rate; a requester chest at (150.5,70.5) asking for 120 packs stands for the labs and the harness removes packs from it at the phase rate; the three pack chambers (biochamber, recipe agricultural-science-pack, four productivity module 2) stand at the egg cell positions with six idle egg chambers beside them as obstacles; the harness gives the pack chambers nutrients as fuel and pentapod eggs (straight into the chamber, only while it can craft) at 11.5 a minute each. Pass floor: 57 packs a minute (95% of 60), every chamber at least 90% of its share, no requester above 2.2 x its request.

- **(a) and (b) steady** (10 minutes warm-up, 30 measured, robots take nothing from the provider chests): bioflux 34.2 a minute used (34.5 put in PB); crafts a minute P-A 11.5, P-B 11.3, P-C 11.4 (floor 10.3); **59.5 packs a minute** reached the three provider chests (level change; 59.5 made); requester maximum P-A 23, P-B 2, P-C 2; robots busy at most 4, on average 3; alarm off; nothing blocked.
- **(d) robots take packs** (10 minutes warm-up, 20 measured, the labs take 60 a minute): 59.7 packs a minute delivered to the lab chest; each provider chest changed by P-A -1, P-B 1, P-C 0 packs over the window (flat; highest level 3); requester maximum 11; robots busy at most 13 (bioflux and packs, 32-tile pack trips).
- **(c) provider chests full**: the lamps are off at 1919 packs and lit at 1920 (12 stacks x 80%), off again when emptied. With the three chests at 9600 packs for 40 minutes the last craft came 9 s into the phase, all chambers stood still for the last 5 minutes (crafts 0, 0, 0), the chests stayed at 9600, requesters at 24, 24, 24; nothing was lost. Emptied: back to 95% of 60 packs a minute made in 60 s. **Not run here: the egg keep-alive and hatch count over the 40 minutes (the egg cell's, brief 6): the stand-in chambers hold no keep-alive.**
- **Bioflux stalled** (PB gets nothing for 10 minutes): chambers stop, requesters stay below 50, nothing lost; back to 95% in 65 s once PB is fed again.
- **At the limit** (bioflux and eggs unlimited, the labs take every pack): 94.0 packs a minute from 54.0 bioflux a minute; per chamber P-A 31.3, P-B 31.3, P-C 31.4; 13 robots busy at most.
- Items ever found in any chest, hand or robot of the blueprint that were not bioflux or packs or their spoilage (eggs included): 0. Conservation: every bioflux put in PB and every pack made was accounted for at the end of every scenario.

## Open numbers

- **Pack chest alarm threshold**: 1920 packs per chest (80% of 12 stacks, read literally from the brief) is only 20.0% of the 9600 the chest holds, and about 96 minutes of output, longer than a pack lives (60 minutes): a lamp at 1920 already means the oldest packs may have spoiled. If the owner meant 80% of the full chest it is 7680; change `ALARM_STACKS` in `design.mjs` (12 -> 48) and regenerate.
- **Lab consumption**: the labs must take 60 packs a minute or the chests back up (the lamps light after about 96 minutes of no pickup).
- **Robot charging** near the roboport (173,68): the test had 100 robots on one roboport and the round trips never starved; the real figures with the nutrient traffic of brief 5 are not tested here.
- **Eggs**: the keep-alive, the burner and the hatch count are the egg cell's; this blueprint only guarantees no egg enters a chest, inserter hand or robot.

## What to preserve

- The six filters (feed inserters: bioflux only; pack inserters: packs and spoilage), the request of 23 bioflux and no request on the provider chests, no circuit limit on the provider chests, the wire from each provider chest to its lamp and the lamp condition, the panels (they are the labels).

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/rev6/07-pack-line/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/rev6/07-pack-line/audit.mjs        # static audit
node scripts/agri-supplies/rev6/07-pack-line/native.mjs       # native protocol, 5 scenarios (needs the installed game; under a minute)
node --test tests/agri-rev6-07-pack-line.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/rev6/07-pack-line/prototypes.json`, runs one game at a time in a private profile under `.cache/agri6-07-pack-line/` (or `AGRI_RUN_ROOT`) and never touches the player's saves or mod profile.
