# Biflux · 110.6 bioflux a minute from yumako mash and jelly

**Qualified natively** in Factorio 2.1.25 Space Age on a Gleba surface for the exact string in `blueprint.txt` (SHA-256 `e10ca59e5716b082169c2353ec8b85bdbabfca8967610b1746e77fbc445fce8b`): the native protocol passed in all 5 scenarios (steady supply, jelly starved, bootstrap from 10 hand-fed nutrients, B-OUT blocked, both chambers at their limit). Report: `native-report.json`.

Part 4 of the closed-loop agricultural science line (target 60 packs a minute). Two biochambers, each with 4 x `productivity-module-2` (speed 1.2, productivity +74% = x1.74, 1.7 MW of nutrients as fuel), make **bioflux** from **yumako mash** (15) and **jelly** (12): 4 bioflux in 6 s becomes 6.96 bioflux every 5 s, 83.5 a minute from one chamber at full speed. **BF1** feeds the nutrient chamber (76.1/min, duty 0.91); **BF2** feeds the pack line on one belt (34.5/min, duty 0.41). Vanilla Space Age; fixed recipe; no beacons; normal quality; one substation; no circuits.

## World coordinates and size

Blueprint tile (0, 0) is **world tile (171, 55)** (x east, y south; tile centres are +0.5). Footprint **10 x 11 = 110 tiles**, 53 entities: 2 biochamber, 10 bulk inserter, 8 display panel, 7 fast inserter, 21 fast transport belt, 4 steel chest, 1 substation; it lies inside the planned box x171-184, y52-66 and clear of the roboport (x171-175, y66-70). BF1 is centred on (177.5, 57.5), BF2 on (177.5, 61.5). The nutrient chamber NC (centre (177.5, 53.5), brief 5) is **not** part of this blueprint.

## Ports (world tile centres)

Every port has a display panel with its icon, `IN:`/`OUT:` and the per-minute figure. "At most" is what the chambers can take or give at full speed.

| Port | Item | Kind | World tile | Blueprint tile | Flow | At target | At most | Notes |
| --- | --- | --- | --- | --- | --- | ---: | ---: | --- |
| IN-1 | yumako-mash | belt | `(171.5, 57.5)` | (0, 2) | east | 119.2/min | 180/min | mash belt 1 (from brief 2, tile (171.5, 57.5)) |
| IN-2 | yumako-mash | belt | `(171.5, 61.5)` | (0, 6) | east | 119.2/min | 180/min | mash belt 2 (from brief 2, tile (171.5, 61.5)) |
| IN-3 | jelly | belt | `(180.5, 57.5)` | (9, 2) | south | 190.7/min | 288/min | jelly belt (from brief 3, tile (180.5, 57.5), enters from the east and turns south) |
| IN-4 | nutrients | inserter | `(178.5, 55.5)` | (7, 0) | - | 46.5/min | 51/min | N4: BF1 fuel, taken by inserter (178.5, 55.5) straight out of the nutrient chamber tile (178.5, 54.5) |
| IN-5 | nutrients | belt | `(179.5, 64.5)` | (8, 9) | west | 21.1/min | 51/min | N5: BF2 fuel belt (entered from the east at (179.5, 64.5), ends at (178.5, 64.5)) |
| OUT-1 | bioflux | inserters | `(176.5, 55.5)` | (5, 0) | - | 76.1/min | 83.5/min | BF1 to the nutrient chamber: bulk inserters (176.5, 55.5) and (177.5, 55.5) drop on tiles (176.5, 54.5), (177.5, 54.5) of the chamber |
| OUT-2 | bioflux | belt | `(177.5, 64.5)` | (6, 9) | south | 34.5/min | 83.5/min | B-OUT: first tile of the bioflux belt to the pack line, flows south |

- **Power**: one substation (the entry) at blueprint tile (1, 8) = world (172..173, 63..64), labelled by the panel `POWER: connect substation` at world (171.5, 65.5). It powers all inserters; the chambers burn nutrients and need no electricity of their own.
- **N4 (BF1 fuel) needs no belt**: the inserter at (178.5, 55.5) takes nutrients out of the nutrient chamber's tile (178.5, 54.5) and puts them in BF1. Brief 5's branch N4 (46.5/min) can be dropped, or kept for other users; BF1's fuel is 46.5/min at the target and 51.0 at full speed.
- **N5 (BF2 fuel)**: brief 5 must deliver a belt that **enters (179.5, 64.5) from the east, flowing west**; this blueprint turns it south at (178.5, 64.5) and ends it there (21.1/min at the target, 51.0 at most).
- **Mash**: both streams from brief 2 (tiles (171.5, 57.5) and (171.5, 61.5), flowing east) are merged *before* BF1: the second one runs east to (172.5, 61.5), north up column 172.5 and joins the first at (172.5, 57.5). The merged belt goes east to (174.5, 57.5) and south along x=174.5 past BF1 and BF2. (The brief's version joined the second stream at the south end and only BF2 would have seen it: BF1 needs 2.7 mash/s, one stream carries 2.0.)
- **Jelly**: from brief 3 at (180.5, 57.5): enters from the east (belt flowing west along y=57.5), turns south at (180.5, 57.5) and runs down x=180.5 past BF1 and BF2.
- **B-OUT** (177.5, 64.5): the inserter (177.5, 63.5) drops bioflux on this tile; brief 7's belt continues south from it (x=177.5), clear of N5 at x=178.5.
- **BF1 to NC**: bulk inserters (176.5, 55.5) and (177.5, 55.5) drop on NC tiles (176.5, 54.5) and (177.5, 54.5).

## Figures per minute (from the pinned recipe, entities and module; not typed in)

- Targets: **110.6 bioflux** = 15.9 crafts: BF1 10.9 crafts (76.1 bioflux, duty 0.91), BF2 5.0 crafts (34.5 bioflux, duty 0.41).
- Inputs at the target: **mash 238.4** (brief: 238; BF1 164.0, BF2 74.4), **jelly 190.7** (brief: 191; BF1 131.2, BF2 59.5), **nutrients 67.5** (BF1 46.5, BF2 21.1; 4.25 nutrients a craft = 1.7 MW x 5 s / 2 MJ).
- One chamber at full speed: 12.0 crafts, 180.0 mash, 144.0 jelly, 83.5 bioflux, 51.0 nutrients a minute. Two chambers are the fewest that fit (15.9 crafts against 12.0 each); BF1 has 8.9% headroom.
- Shelf life: mash 180 s, jelly 240 s, bioflux 7200 s.
- Arms: **2 bulk inserters per ingredient per chamber** (mash and jelly; a chamber at full speed uses 3.0 mash/s and 2.4 jelly/s, one inserter swing carries 2 and about 2.3 swings a second), 2 bulk output inserters on BF1, 1 fast output inserter on BF2, 1 fast fuel inserter each.

## Layout

```
   x 0123456789
 y0  .....bbi..
 y1  D..CxBBBDD
 y2  eeesbBBBbs
 y3  .n.sbBBBbs
 y4  .n.s.D...s
 y5  .n.sbBBBbs
 y6  en.sbBBBbs
 y7  D..x.BBB.x
 y8  .##C.xii.C
 y9  .##..Cssw.
 y10 D....D...D
```

`B` biochamber, `D` display panel, `#` substation, `C` steel chest (spoilage), `b` bulk inserter, `i` fast inserter (no filter), `x` fast inserter filtered to spoilage, `n e s w` fast belt (the way it runs). Columns count from the west edge (world tile x 171) and rows from the north edge (world tile y 55), both from 0. The output arms of BF1 and BF2 are filtered to bioflux (shown as `b` and `i`).

## What the native run found (and the design now does)

- **Spoilage is the one hazard.** Mash spoils in 3 minutes, jelly in 4. After a stall the mash and jelly in a chamber's slots and on the feed belts turn to spoilage. An unfiltered output arm picks that spoilage out of the chamber and carries it to the nutrient chamber (which cannot take it, so such an arm would hang holding it) or onto the pack line's belt (the first native run found spoilage arriving at both exits). So the three **output arms are filtered to bioflux**, each chamber has its own **spoilage arm into a steel chest** (BF1: (175.5, 56.5) into (174.5, 56.5); BF2: (176.5, 63.5) into (176.5, 64.5)) and both feed belts end in a **spoilage arm into a steel chest** ((174.5, 62.5) into (174.5, 63.5) for mash; (180.5, 62.5) into (180.5, 63.5) for jelly). The four chests are plain steel chests (48 slots, 200 spoilage a slot): they collected about 100 to 300 spoilage after a 5 to 10 minute stall in the native runs, so they need emptying only after many stalls; a passive provider chest would let bots do it (not used here: nothing in this blueprint talks to the logistic network).
- **The two chambers share the supply unevenly when nothing limits BF1.** Mash and jelly pass BF1 first. In the native run with fuel not limiting and the nutrient chamber taking everything offered, BF1 made 83.3 and B-OUT got only 27.8 a minute against the 34.5 the pack line needs. In the loop the nutrient chamber only takes what the nutrient trunk consumes (about 76.1/min, brief 5), and with that draw the native run gives B-OUT its full 34.5/min. If the trunk ever over-asks (start-up, more consumers), B-OUT is the one that falls short; a third chamber BF3 or a cap on BF1's output would fix it (open number below).

## Native evidence (exact string, 2.1.25, protocol in `native-report.json`)

Research: exactly the technology closure in `manifest.technologyClosure` (49 technologies), nothing else; inserter capacity research none (bulk inserters carry 2). Surface: Gleba (pressure 2000; the recipe and the biochamber have no surface condition, so a Nauvis surface with the conditions stripped behaves the same). Each scenario is its own game with a fresh import of this string; the four modules are put in by the harness from the blueprint's own request (checked: 4 x productivity-module-2 in the module slots, speed 1.2, productivity bonus 0.74); the nutrient chamber is replaced by chests (two drained and counted where the bioflux inserters drop, one kept stocked with fresh nutrients where the BF1 fuel inserter picks). Entrances are offered exactly their panel figure; the exits are drawn at the brief's rates (NC 76.1, B-OUT 34.5) unless a phase says otherwise.

- **(a) Steady** (10 min warm-up, then 30 measured): **110.6 bioflux a minute** (NC 76.1, B-OUT 34.5) from 238.4 mash, 190.7 jelly and 67.6 nutrients a minute (consumed: 238.0 mash, 190.4 jelly). Pass floors: total 105.1 (95% of 110.6), NC 74, B-OUT 33. BF1 10.9 crafts and BF2 5.0 a minute (working 92.5% and 41.3% of the time).
- **(c) Mash age**: the oldest mash on the belts in the steady window was 2.5 s (limit 90 s; life 180 s), the oldest jelly 0.9 s; no spoilage on a feed belt, none stuck in a chamber, no spoilage at an exit.
- **Nutrient chamber takes everything, fuel not limiting** (informational, last 6 of 10 min): NC 83.3, B-OUT 27.8 (111.2 in all); BF1 12.0 crafts, BF2 3.9 crafts a minute.
- **(b) Jelly starved 5 minutes**: both chambers stopped (no craft in the last 2 minutes), the mash backed up and the oldest on the belts reached 179.9 s, so it spoiled and 153 spoilage went into the four chests (no spoilage reached an exit and none was left in a chamber after the recovery); chambers held {"BF1":{"yumako-mash":30},"BF2":{"yumako-mash":30}} in their input slots. With jelly back, bioflux was at 95% of 110.6 after **83 s**; the chests held 230 spoilage after recovery. (The brief hoped for no spoilage at all: mash that waits longer than 3 minutes spoils whatever the design; here it is cleared instead of blocking.)
- **(e) B-OUT blocked 10 minutes**: BF2 stopped, BF1 still gave the nutrient chamber **76.0/min** (the BF1 fuel feed in this test is 46.5/min: at full fuel BF1 makes 83.7); back to 95% 60 s after B-OUT was released.
- **(d) Bootstrap**: with only 10 hand-put nutrients in each chamber and no other fuel, the first bioflux appears at once and the two chambers made **24.0 bioflux** (20 or more needed) before the fuel ran out (each chamber: 2 crafts, 4.25 nutrients a craft); with the loop's fuel on, 95% of 110.6 was reached after 60 s.
- **At the limit** (every entrance full, every exit drawn without limit, last 12 of 20 min): **167.0 bioflux a minute** (83.7 + 83.3), 12.0 and 12.0 crafts a minute (working 100% of the time), consuming 360.0 mash, 288.0 jelly and 102.0 nutrients a minute: the arms do not limit either chamber.

## Open numbers

1. **Who gets the bioflux when supply is short** (above): BF1 is served first. If the nutrient trunk over-asks, B-OUT drops to about 27.8/min. Decision after brief 5's loop test: add BF3, or cap BF1.
2. **BF1 duty 0.91**: 8.9% headroom. If the nutrient chamber starves, a third chamber BF3 is the answer; not built.
3. **N4**: this blueprint takes BF1's fuel directly out of the nutrient chamber at (178.5, 54.5); brief 5's N4 branch is then not needed. N5 must enter at (179.5, 64.5) flowing west.
4. **Reserve chest** for 60 bioflux (the brief's optional item) is not built: the pack line has 2 hours of shelf life but no buffer here.
5. **Spoilage chests** (4) are never emptied by this blueprint.
6. The native stand-in for the nutrient chamber is chests, so how NC's nutrient output and BF1's fuel draw interact (NC output slot, trunk back-pressure) is for brief 5's tests.

## Bootstrap (hand-fed nutrients)

Before the first mash arrives, put 10 nutrients into the fuel slot of BF1 and of BF2 (20 here; 60 for the whole bioflux chain: 10 each into the two yumako processors, the jelly processor, the two bioflux chambers and the nutrient chamber). One craft takes 4.25 nutrients, so 10 nutrients make 2 crafts, 12 bioflux a chamber at first; the nutrient chamber then makes the fuel.

## What to preserve

- The filters: bioflux on the three output arms, spoilage on the four spoilage arms. Without them spoilage rides to the nutrient chamber or the pack line.
- Two bulk arms per ingredient per chamber (a chamber at full speed outruns one).
- The merge of the second mash stream into the first before BF1.
- Belt ends point at their spoilage arms (the mash end at (174.5, 61.5), the jelly end at (180.5, 61.5)); nothing may be fed from behind them.
- The eight panels (they are the labels) and the module request (4 x productivity-module-2 in each biochamber).

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/04-biflux/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/04-biflux/audit.mjs        # static audit (48 checks)
node scripts/agri-supplies/04-biflux/native.mjs       # native protocol, 5 scenarios (needs the installed game; about a minute)
node --test tests/agri-04-biflux.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, Space Age), compares its game files with `scripts/agri-supplies/04-biflux/prototypes.json`, runs one game at a time in a private profile under `.cache/agri-biflux/` (or `AGRI_RUN_ROOT`) and never touches the player's saves or mod profile.
