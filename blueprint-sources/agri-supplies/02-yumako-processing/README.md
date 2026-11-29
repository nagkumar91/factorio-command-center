# Yumako processing · 238 mash a minute from 68.5 fruit (brief 2 of the agricultural loop)

**Natively tested** in Factorio 2.1.25 Space Age on a Gleba test surface, for the exact string in `blueprint.txt` (SHA-256 `4ad1af17235bd8889edb20d1ffea68f46af6f0a8165a29185428de9c8c26561d`): the native protocol passed in all 4 scenarios (steady supply with the mash tiles blocked and released, nutrients N1 cut and restored, a 10 minute mash blockage, both chambers at their limit). Report: `native-report.json`. The surface is Gleba, not the save's "nauvis" with EverythingOnNauvis (that mod cannot be loaded in the test); the recipe, machine, modules and inserters are the same.

Turns yumako fruit into **yumako mash** and **yumako seeds** in two biochambers (YP1 and YP2), each with 4 productivity module 2 (the "chamber": productivity 1.74x, crafting speed 1.2). Mash leaves on two belt tiles on the east face, seeds go into two passive provider chests, the chambers burn nutrients as fuel from two belt tiles. Fixed recipe `yumako-processing`, no beacons, normal quality, no circuits, no robots inside.

## Where it stands in the world

The blueprint is 7 x 11 tiles (77) and its **top-left tile is world tile (165, 54)**: place it so that tile centre (165.5, 54.5) is its first belt/chest tile. World tile centre = (165.5 + column, 54.5 + row). The biochambers' centres are (168.5, 57.5) and (168.5, 61.5), as the brief says. Keep (171..175, 66..70) clear (the roboport); nothing here touches it.

```
   col 0123456
row 0 ..s.C..
row 1 sDi+kD.
row 2 sDBBB..
row 3 siBBBme
row 4 s.BBBD.
row 5 s..D...
row 6 s.BBB..
row 7 siBBBme
row 8 ..BBBD.
row 9 .Di+kD.
row10 ..n.C..
```

`B` biochamber, `C` passive provider chest, `+` medium electric pole, `D` display panel, `i` fast inserter (no filter), `k` fast inserter filtered to seeds and spoilage, `m` bulk inserter filtered to mash, `n e s w` yellow belt (the way it runs). Columns count from the west edge and rows from the north edge, both from 0.

## Ports (world tile centres)

Every port has a display panel with its icon, `IN:` or `OUT:` and the per-minute figure at the target (68.5 fruit a minute). "Most" is what the two chambers do at their limit (per tile for mash). Measured figures are from the native report.

| Port | Item | Kind | Side | World tile | Flows | Panel text | At target | At most | Measured, steady |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: |
| IN-FRUIT | yumako | belt | west | (165.5, 55.5) | south | `IN: fruit 68.5/min` | 68.5/min | 144/min | 68.5/min |
| N1 | nutrients | belt | north | (167.5, 54.5) | south | `IN: nutrients N1 24.3/min` | 24.3/min | 51/min | 24.3/min |
| N2 | nutrients | belt | south | (167.5, 64.5) | north | `IN: nutrients N2 24.3/min` | 24.3/min | 51/min | 24.3/min |
| M-OUT-1 | yumako-mash | belt | east | (171.5, 57.5) | east | `OUT: mash M-OUT-1 119.2/min` | 119.2/min | 250.6/min | 119.3/min |
| M-OUT-2 | yumako-mash | belt | east | (171.5, 61.5) | east | `OUT: mash M-OUT-2 119.2/min` | 119.2/min | 250.6/min | 119.0/min |
| SEED-1 | yumako-seed | chest | north | (169.5, 54.5) | chest | `OUT: seeds SEED-1 1.2/min` | 1.2/min | 2.5/min | 1.2/min |
| SEED-2 | yumako-seed | chest | south | (169.5, 64.5) | chest | `OUT: seeds SEED-2 1.2/min` | 1.2/min | 2.5/min | 1.3/min |

- **Fruit (IN-FRUIT)**: a belt column x 165.5, y 55.5 to 61.5 flowing south. Brief 1's two inserters drop on y 55.5 and y 57.5. One fast inserter per chamber takes from it at (166.5, 57.5) and (166.5, 61.5). The belt ends at y 61.5 and backs up; nothing else may enter or leave it. Fruit spoils in 60 minutes, so its length does not matter.
- **Nutrients N1 (167.5, 54.5) and N2 (167.5, 64.5)**: one belt tile each, N1 flowing south and N2 north, each ending in front of its fuel inserter (167.5, 55.5) and (167.5, 63.5). Brief 5's belt joins from behind (167.5, 53.5 or 65.5) or from either side (the free tiles (166.5, 54.5), (168.5, 54.5), (166.5, 64.5), (168.5, 64.5)); one lane is enough. At the target each chamber burns 24.3 a minute and, alone, up to 51.0 (0.85 a second while crafting). Nutrients spoil in 5 minutes.
- **Mash (M-OUT-1 at (171.5, 57.5), M-OUT-2 at (171.5, 61.5))**: one belt tile each, flowing east, fed by one filtered bulk inserter per chamber at (170.5, 57.5) and (170.5, 61.5). Brief 4 owns the belt from its east end (172.5, y). 238.4 a minute together at the target, each tile about half; **either chamber alone can carry all of it** (measured: 250.4 a minute per tile at the limit). Mash lives 3 minutes.
- **Seeds (SEED-1 at (169.5, 54.5), SEED-2 at (169.5, 64.5))**: passive provider chests, 48 slots of 10 (480 seeds each). 2.4 seeds a minute together on average (a 2% chance a craft times 1.74): brief 1's SEED-IN requester takes them over the logistic network; this blueprint never takes them. The seed arms also take **spoilage** (see below).
- **Power**: two medium electric poles, (168.5, 55.5) and (168.5, 63.5), powering the eight inserters. Connect either pole (they are wired to each other); the display panel at (168.5, 59.5) labels it. The biochambers need no electricity: they burn nutrients.

## What the game data says

Checked against the pinned dump of the installed game (`scripts/agri-supplies/02-yumako-processing/prototypes.json`, Factorio 2.1.25):

- `yumako-processing`: 1 fruit in 1 s gives **2 mash and a seed with a 2% chance**. The biochamber has a base productivity of +50% and four productivity module 2 add +24% (speed -40%, energy +240%): productivity 1.74x, speed 1.2, 1.7 MW = 0.85 nutrients a second while crafting.
- One craft gives 3.48 mash and 0.0348 seeds on average, takes 0.833 s and burns **0.708 nutrients**. A chamber can do 72 crafts a minute (72 fruit), so the **two chambers have 2.1 times the 68.5 fruit a minute the farm gives** and one chamber alone carries it (the brief's case (c)).
- 68.5 fruit a minute give 238.4 mash, 2.38 seeds and 48.5 nutrients a minute. At the limit (144 fruit) they give 501 mash and 5.0 seeds, burning 102 nutrients.
- **How the fruit splits**: the fruit belt passes YP1's inserter first, so YP1 takes fruit until its fuel runs short; with N1 and N2 each offered the figure on the panel both chambers settle at about half the fruit. The total is the same.

## Inserters (measured, hand size 1, no capacity research)

The brief asked how many output inserters a chamber needs for the mash (a chamber makes up to 4.2 a second, about 2 a second at the target). Native: **one bulk inserter carries a whole chamber at its limit (250 mash a minute); one fast inserter carries only 150 a minute (2.5 a second)**, enough for a chamber's half of the target but not for case (c), so a fast inserter would need a second one. The design uses one bulk inserter per chamber (mash only), fast inserters for fruit, fuel and seeds.

## Spoilage (read before connecting it)

Mash spoils in 3 minutes into spoilage. If the mash tiles stay blocked longer, the mash standing in a chamber's output slot (about 17 items) turns to spoilage and would keep the chamber full for good. The **seed arm therefore also takes spoilage, into the seed chest**, so nothing but mash ever leaves a chamber on the mash belt and a long blockage clears itself. Mash already standing on the mash tiles and beyond them spoils there, and is brief 4's to catch. Spoilage in the seed chests stays there (the requester asks for seeds only) and takes a slot (stack 200).

**Seed chests**: nothing in this blueprint limits what a chest holds. The farm uses about 1.4 seeds a minute of the 2.4 made, so the surplus of about 1 a minute fills both chests (2 x 480 seeds) in about 16 hours; after that a seed arm cannot clear its chamber and the chamber stops, mash and all. Take the surplus, or set the chest's red bar (limit its slots), well before that.

## Starting it (bootstrap)

Hand-insert **10 nutrients into each biochamber's fuel slot** before the first fruit arrives (they burn 0.85 a second while crafting: 10 last about 12 seconds of work); after that the nutrients belts feed the chambers. The two chambers want 48.5 nutrients a minute in all, from brief 5.

## Mash age (the brief's test (d))

Mash that left a chamber reaches the mash tile at most 3.2 s after it was made (measured at the tile, steady running). From (171.5, 57.5) and (171.5, 61.5) brief 4's belt is 3 tiles to (174.5, y) where its inserters pick up (x 175.5); a yellow belt runs 1.875 tiles a second, so the free-running trip is about 2 seconds and the 60 second budget leaves room for a queue of about 100 mash on that belt. This blueprint's own part of the belt is one tile on each side.

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (48 technologies), nothing else, inserter capacity bonus zero. Each scenario is its own game with a fresh import of this string, the four modules inserted by script, 10 nutrients in each chamber, and every entrance offered exactly its panel figure unless a phase says otherwise; each mash tile is emptied every four ticks unless blocked; the seed chests are never emptied.

- **(a) Steady** (10 minutes warm-up, then 30 measured): **238.3 mash and 2.6 seeds a minute** from 68.5 fruit and 48.6 nutrients a minute (the brief: mash 238 +-5%, seeds 2.4 +-0.8). Mash per tile 119.3 and 119.0; seeds per chest 1.2 and 1.3. Chambers' statuses (percent of seconds): YP1 working 48, no fuel 52; YP2 item ingredient shortage 52.2, working 47.8 (a chamber waits for fuel or fruit; it is never the limit).
- **(b) Mash tiles blocked 2 minutes**: both chambers stop (full output, no craft in the last minute), the fruit entrance takes nothing, **no spoilage anywhere** (chambers, mash tiles, chests) at the end; the chambers hold YP1 16 mash, YP2 6 mash. Released: back to 95% of 238 mash within 60 s (the measuring window).
- **(c) Nutrients N1 cut for 20 minutes** (last 10 measured): YP1 finished 0 recipe outputs, YP2 1191 (the game counts a craft as 1.74 with the productivity), in those 10 minutes; mash **238.4 a minute** from 68.5 fruit a minute, all of it through M-OUT-2; N2 took 48.6 nutrients a minute (YP2 alone burns 48.5). N1 restored: 238.4 mash a minute with both chambers working again.
- **(d) Mash age** at the mash tiles at most 3.2 s (mean 1.2 and 2.1 s).
- **(e) Seeds**: 2.6 a minute into chests nobody empties, SEED-1 48 and SEED-2 55 seeds in them at the end of the steady phase, mash unchanged: no stall.
- **Both chambers at their limit** (fruit and nutrients kept full): 500.9 mash and 5.4 seeds a minute, 250.4 and 250.5 per mash tile (4.2 and 4.2 a second): one bulk inserter per chamber keeps up with a full chamber.
- **Mash tiles blocked 10 minutes** (longer than the mash lives): spoilage items found in the chests or on the mash tiles during the block: 102; the seed chests hold SEED-1 55 spoilage and SEED-2 47 spoilage at the end of the block. Released: back to 95% of 238 mash within 60 s (the measuring window); spoilage that left on the mash tiles after release: 8 (mash that had spoiled on the tiles themselves).

## Open numbers

- **Seed chest fill**: see the seed chests paragraph above; nothing limits a chest, and whether brief 1's requester keeps up depends on robots reaching the chests.
- **Nutrient ports N1/N2** are brief 5's to join; the tile coordinates are the brief's. Each belt tile carries only the fuel.
- **Mash age through brief 4's belt** cannot be measured here (their blueprint); the 3-tile hand-off distance is stated above.
- **Gleba test surface**: the save's surface is "nauvis" with the Everything-on-Nauvis mod, which strips surface conditions; the mod was not loaded.
- **Bulk inserter** needs its research (the technology closure in the manifest lists it). Two fast inserters per chamber instead give the same 250 a minute (not natively tested in the final string).

## What to preserve

- The filters: the mash arms (bulk) take **yumako-mash only**; the seed arms take yumako-seed and spoilage. Without spoilage on the seed arm a long blockage jams a chamber; with spoilage on the mash arm it would flow to brief 4.
- The four modules in each chamber (the blueprint requests them: 8 productivity module 2 in all).
- The fruit belt carries fruit only, each nutrients tile nutrients only, the mash tiles mash only; nothing may feed the ends of those belts from behind except brief 5 on N1 and N2.
- The eight display panels (they are the labels).

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/02-yumako-processing/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/02-yumako-processing/audit.mjs        # static audit (32 checks)
node scripts/agri-supplies/02-yumako-processing/native.mjs       # native protocol, 4 scenarios (needs the installed game)
node --test tests/agri-02-yumako-processing.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/02-yumako-processing/prototypes.json`, runs one game at a time (never more than 4 headless games on the machine) in a private profile under `.cache/agri-02-yumako-processing/` (or `AGRI02_RUN_ROOT`) and never touches the player's saves or mod profile. The harness, scenarios and summary are the processing blueprint's (`scripts/gleba-supplies/processing/`) adapted: two machines with modules, nutrient ports, chest outputs.
