# Yumako processing · 300 yumako mash a minute, seeds for the farm

**Qualified** in Factorio 2.1.25 Space Age on a Gleba surface for the exact string in `blueprint.txt` (SHA-256 `cd1b7a50bdb486ec949e713a896eff974aef8f4bc75b0ae77cc1e5e08be75046`): the native protocol passed in all 5 scenarios (steady supply, mash exit blocked and released, seed exit blocked and released, nutrients withheld, fruit withheld, both entrances full). Report: `native-report.json`.

Turns yumako fruit into **yumako mash** (for carbon fiber) and **yumako seeds** (for the farm), in one biochamber on the fixed recipe `yumako-processing`. Mash leaves on one belt exit, seeds on a second; nothing else leaves except spoilage after a long blockage (see below). Vanilla Space Age on Gleba, fixed recipe, no modules, no beacons, normal quality, one substation, no circuits, no robots. Built to run beside a yumako farm and a carbon fiber line (10 mash and 1 carbon make 1 carbon fiber: 300 mash a minute feed 30 carbon fiber a minute).

## What the game data says (this differs from a naive reading of the recipe)

Checked against the pinned dump of the installed game (`scripts/gleba-supplies/processing/prototypes.json`, Factorio 2.1.25):

- `yumako-processing`: 1 yumako in 1 s gives **2 yumako mash and a yumako seed with a 2% chance** (not one seed per fruit). Recipe categories are `organic` and `crafting`.
- The machine is the **biochamber**: crafting speed 2, **base productivity +50%** (applies to mash and to the seed chance), and it **burns nutrients as fuel** (500 kW, nutrients are 2 MJ: 0.25 a second while working). Yumako, mash and seeds are chemical fuel and cannot go in its fuel slot, so nutrients need their own entrance. It needs no electricity itself.
- So one craft gives 3 mash and 0.03 seeds on average. **300 mash a minute takes 100 fruit a minute, not 150** (150 would be needed without the base productivity). At 150 offered the line simply takes what it can (up to 120 a minute) and the fruit belt backs up.
- An assembling machine 3 could also make the recipe (category `crafting`, speed 1.25, no fuel), but it would need 2 machines for 150 fruit a minute, no productivity, and each of 2 at 100%. The biochamber is the recipe's own machine and the fewest.

## Size and machines

- **1 biochamber**, recipe `yumako-processing`, speed 2 (the pinned crafting speed): 120 crafts a minute at most, so up to 120 fruit in and 360 mash out. The target needs 100 crafts a minute: the machine runs at 83% and has 20% headroom. No spare machine: a second one would only matter if the farm were sized for more than 120 fruit a minute.
- Footprint **8 x 6 = 48 tiles**, 25 entities: 1 biochamber, 5 display panel, 7 fast inserter, 11 fast transport belt, 1 substation.
- Arms: 2 fruit arms, 1 nutrients arm, 3 mash arms (the machine makes up to 6 mash a second; one fast inserter carries about 2.3 a second, so three), 1 seed arm. Hand size 1 (no inserter capacity bonus).

## Layout

```
   x 01234567
 y0  es.BBBms
 y1  DsiBBBms
 y2  .siBBBme
 y3  ##.i.k.D
 y4  ##.n.s..
 y5  D.Dn.sD.
```

`B` biochamber, `D` display panel, `#` substation, `i` fast inserter (no filter), `m` fast inserter filtered to mash and spoilage, `k` fast inserter filtered to seeds, `n e s w` red belt (the way it runs). Columns count from the west edge and rows from the north edge, both from 0.

The biochamber is the 3 x 3 block at (3,0). The fruit belt comes in at (0,0), turns south down column 1 and two arms at (2,1) and (2,2) feed the machine. Nutrients come in from the south edge at (3,5) and end at (3,4) in front of their own arm at (3,3). Mash is taken by three arms at (6,0), (6,1), (6,2) onto a belt down column 7 that leaves at (7,2). The seed arm at (5,3) puts seeds on a two-tile belt that leaves at the south edge (5,5).

## Entrances, exits and power

Each port has a display panel with its icon, `IN: <item>` or `OUT: <item>` and the per-minute figure at the target. Panel figures are the target rates; "most" is what the one biochamber can do at its limit.

| Port | Item | Kind | Side | Tile | Panel text | At target | At most | Measured, steady |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: |
| IN-1 | yumako | belt | west | (0,0) | `IN: yumako 100/min` | 100/min | 120/min | 100.0/min |
| IN-2 | nutrients | belt | south | (3,5) | `IN: nutrients 12.5/min` | 12.5/min | 15/min | 12.5/min |
| OUT-1 | yumako-mash | belt | east | (7,2) | `OUT: yumako-mash 300/min` | 300/min | 360/min | 300.0/min |
| OUT-2 | yumako-seed | belt | south | (5,5) | `OUT: yumako-seed 3/min` | 3/min | 3.6/min | 2.7/min |

- **Fruit** (IN-1, west edge (0,0)): belt flowing east. Both lanes may be used.
- **Nutrients** (IN-2, south edge (3,5)): its own belt flowing north; 12.5 a minute at the target, 15 at the limit. Nutrients spoil in 5 minutes, so keep this belt short and moving.
- **Mash** (OUT-1, east edge (7,2)): belt flowing east. **Seeds** (OUT-2, south edge (5,5)): belt flowing south. Seeds do not spoil. The seed rate is a chance: about 3 a minute on average at the target, not exact.
- **Power**: one substation at (0,3) (the entry), labelled by the display panel `POWER: connect substation` at (0,5). It powers the inserters. The native test put an outside substation at (-2,4) with a 10 MW source beside it.
- Nothing else goes in or out. No chest, no pipe, no circuit.

## Spoilage (read before connecting it)

Yumako mash spoils in 3 minutes into spoilage. If the mash exit stays blocked for longer than that, the mash standing in the biochamber's output slot and on the exit belt turns to spoilage. An arm that took only mash would never empty the slot and the machine would stay full for good (seen in the first native run). The three mash arms therefore also take **spoilage**, so the line recovers by itself, but **spoilage then leaves on the mash exit belt**: the consumer's belt needs somewhere for it to go (a sink, or an inserter that takes it) after any stall longer than 3 minutes. Seeds do not spoil and nothing but seeds leaves on the seed exit.

**The seed exit must always drain.** The biochamber makes mash and seeds in the same craft; when the seed belt is full the seed arm cannot clear the machine's seed slot and the whole line stops, mash included (seen in the native run: no mash at all over the last 10 of 20 blocked minutes). Seeds come at only about 3 a minute, so feed them to the farm, or end the belt in a chest or a sink.

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (44 technologies), nothing else. Surface: Gleba (pressure 2000). Each scenario is its own game with a fresh import of this string; every entrance is offered exactly its panel figure (a credit per tick onto the entrance belt) unless a phase says otherwise; each exit's last tile is emptied every four ticks unless it is blocked. Pass floor: 285 mash a minute (95% of 300).

- **Steady** (10 minutes warm-up, then 30 measured): 300.0 mash and 2.7 seeds a minute from 100.0 fruit and 12.5 nutrients a minute. The biochamber was working 83.3% of the time (the rest waits for fruit).
- **Mash exit blocked 15 minutes**: no mash taken and no craft in the last 5 minutes, the fruit entrance takes nothing; the biochamber ends full. **Released**: back to 95% after 60 s.
- **Seed exit blocked 20 minutes** (mash still taken): 0.0 mash a minute over the last 10 minutes, so a full seed belt stops the whole line. **Released**: back to 95% after 60 s.
- **Nutrients withheld 15 minutes from a cold start**: 0.0 mash; **supplied**: back to 95% after 63 s.
- **Fruit withheld 20 minutes** (nutrients offered): 0.0 mash a minute over the last 10 minutes; **fruit again**: back to 95% after 60 s. The idle fuel slot did not jam.
- **Both entrances kept full** (the line at its limit): 360.0 mash and 3.3 seeds a minute from 120.0 fruit a minute consumed.
- Spoilage items that left on the mash exit (only after a blockage, never in steady running): mash exit blocked 0, release 53, seed exit blocked 20, fruit withheld 30.
- Mash exit blocked, what the biochamber holds at the end: {"output":{"spoilage":21},"fuel":{"nutrients":5},"input":{},"status":"full_output","burning":1499444.444444449}.

## What to preserve

- The four filtered arms keep their filters (mash arms: mash and spoilage; seed arm: seeds only). Without the spoilage filter a long block jams the machine.
- The nutrients belt carries nutrients only, the fruit belt fruit only. Nothing else may share them.
- Nothing feeds the ends of the belts from behind and the exit belts do not touch the entrances.
- The five panels (they are the labels).

## Reproduce

From `factorio-command-center/`:

```
node scripts/gleba-supplies/processing/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/gleba-supplies/processing/audit.mjs        # static audit (29 checks)
node scripts/gleba-supplies/processing/native.mjs       # native protocol, 5 scenarios (needs the installed game)
node --test tests/gleba-processing.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/gleba-supplies/processing/prototypes.json`, runs one game at a time in a private profile under `.cache/gleba-processing/` (or `GLEBA_RUN_ROOT`) and never touches the player's saves or mod profile.
