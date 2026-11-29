# Yumako farm: tower T1 at (162.5, 56.5), 68.5 fruit a minute (up to 100)

Factorio 2.1.25 Space Age, save surface "nauvis" (EverythingOnNauvis strips the surface conditions; the tower needs pressure 1000 to 2000 and nauvis has 1000). This is blueprint 1 of the closed-loop agricultural science line (target 60 packs a minute): the existing agricultural tower T1 keeps harvesting and replanting on the natural yumako soil and hands its fruit to brief 2, yumako processing. The blueprint plants nothing and places no tiles; it builds on the soil only where listed: the tower, two output inserters, the seed chest and its inserter. Fixed recipes, no modules, no beacons, no quality.

Native: **passed** on a nauvis surface for exactly this string (SHA-256 `4d6fc9a73b7e62ed0d9075076b18bcbd6517e54c3ce61bfcdf846df665a831d3`), Factorio 2.1.25, native report `native-report.json`, 124 simulated minutes, 21 static and 31 native checks. All five brief scenarios ran: (a) demand, (b) exit blocked, (c) seed supply cut, (d) no demand, (e) power cut; plus one of its own: a 66-minute block (longer than the fruit lives).

## Ports (tile centres, x east, y south)

| Id | Kind | Item | Where | Rate |
|---|---|---|---|---|
| F-OUT-1 | belt tile, east of the bulk inserter at (164.5, 55.5), belt flows south | yumako | **(165.5, 55.5)** | 68.5 a minute together with F-OUT-2, allowed up to 100 |
| F-OUT-2 | belt tile, east of the bulk inserter at (164.5, 57.5), same belt column | yumako | **(165.5, 57.5)** | (shared with F-OUT-1) |
| SEED-IN | requester chest, requests yumako-seed 30; inserter (162.5, 54.5) feeds the tower | yumako-seed | **(162.5, 53.5)** | needs 1.37 a minute (one per harvested tree); brief 2 returns 2.4 |
| SPOIL-OUT | passive provider chest, filled by the filter inserter at (163.5, 54.5) (spoilage only) | spoilage | **(163.5, 53.5)** | a few a day; only fruit that stays over 60 minutes in the tower's output |
| POWER | substation, the only power entry | electricity | **(166, 51)** (tiles x 165-166, y 50-51), reach 9 tiles | 27.1 kW at 68.5 fruit a minute, 49.4 kW flat out |

The two output inserters are whitelisted to yumako (spoilage can never be handed to the belt by them). The tower's output holds only two stacks (100 fruit), and a fruit stack left alone for 60 minutes turns to spoilage inside it; without a way out, that would fill the tower and stop it, so the spoilage inserter and chest are the one addition to the brief (two tiles of soil, (163, 53) and (163, 54), beyond the listed ones). The F-OUT belt itself is brief 2's (the column x = 165.5 flowing south from y = 55.5); the blueprint holds only the two inserters that drop on it. Both drop on the far (east) lane. The tower's own three input slots hold 30 seeds (the requested 30 fill them exactly), so the starting stock is 30 in the tower plus 30 in the chest (the native test starts with both full, the chest standing for the network's bootstrap stock).

Footprint: **6 x 8 tiles (48 tiles)**, x 161 to 166 and y 50 to 57 (the F-OUT tiles included). Entities in all: 8 (1 agricultural-tower, 2 bulk-inserter, 1 requester-chest, 2 inserter, 1 passive-provider-chest, 1 substation). Of those 15 tiles are natural soil (the tower's 9, the two output inserters, the seed chest and inserter, the spoilage chest and inserter); the substation and the F-OUT tiles stand at x 165 and beyond, off the soil (the soil square is x 120-164, y 15-59).

## Measured (native report, nauvis surface with the soil square of the save, every number from the run)

| Test | Result |
|---|---|
| (d) No demand, exit unlimited (minutes 14-30) | **131.3 fruit a minute** maximum (2.6 harvests a minute), up to 14 trees standing at once |
| (a) Demand 68.5 a minute for 30 minutes (minutes 36-66) | **68.5 delivered** (floor 66), consumer starved 0.00% of the time, 1.4 harvests and 2.4 seeds returned a minute, seed stock (tower plus chest) never below 59, 60 at the start and 60 at the end, 13 to 14 trees standing (7 mature at the least) |
| (b) Exit blocked 10 minutes (minutes 66-76) | 0 fruit taken, 39 on the belt column and 90 in the tower's output at the end, trees 14 before and 14 after (nothing lost); released, the exit was back at demand in minute 1 (limit 6), per minute 68, 68, 69, 68, 69, 68, 69, 68, 69, 68 |
| (c) Seed supply cut 10 minutes, stock removed and nothing returned (minutes 86-96) | 68.4 fruit a minute still delivered, trees 14 at the start, at most 14, 1 at the least (no planting, standing trees only go by harvest), seed stock 0 at the end; with seeds back, 14 trees after 14 minutes and 68.5 a minute delivered over the last four (4 minutes below the floor while the trees regrew) |
| (e) Power cut 2 minutes (minutes 110-112) | 40 fruit reached the exit while off (belt content only), trees 14 before and 14 after; restored, back at demand in minute 1 (limit 6), 68.5 a minute after four minutes |
| Extra: exit blocked 66 minutes, longer than fruit lives (minutes 124-190) | the fruit stack in the tower's output spoiled in place (minute 171) and the spoilage inserter moved all of it, 50 spoilage, into the passive provider chest, 0 left in the tower; no tree lost (14 before, 14 after); released, back at demand in minute 1. The 41 fruit lying on the blocked belt for the same time spoiled on the belt itself |
| Spoilage on the F-OUT belt | none in the capacity, target, blocked and recovery runs (to the start of the seed cut: 0); 2 stray items by the end of the power run (fruit picked at over 99% of its life right after the seed cut) |
| Electric draw, average | 49.4 kW flat out, 27.1 kW at 68.5 a minute, 2.8 kW blocked (tower 8.7 kW and inserters 18.5 kW at the target) |

The seed return in the test is the expected value of the real recipe with the chamber's productivity: every fruit the consumer takes adds 0.02 x 1.74 = 0.0348 of a seed, handed to the requester chest by a stand-in for the robots (one a second at most, never more than the 30 requested). The real recipe is random with the same mean.

## Numbers, from the pinned prototypes

- A yumako tree takes 300 s (18000 ticks) to grow and gives 50 fruit when harvested: 10 fruit per tree per minute, so 68.5 a minute is 1.37 harvests a minute and about 6.8 trees standing; the tower plants one seed per harvest, 1.37 a minute.
- Yumako processing gives a seed with independent probability 0.02 (one in 50 fruit); with the chamber's productivity 1.74 that is 2.4 seeds a minute from 68.5 fruit, against 1.37 needed. The loop therefore closes through brief 2's seed chests and the logistic network (id 2, which covers the chest tile), not inside the farm; the margin is 1.0 seeds a minute plus the 60 in stock.
- Tower output buffer: 2 slots of 50 fruit (seen in the native run); the tower stops harvesting when it is full, which is what holds the farm to the demand.
- 68.5 fruit a minute is 60 packs x 1.14 fruit a pack. Brief 2's two chambers take at most 72 a minute (1 s a craft at speed 1.2 each); the farm may offer up to 100.
- No nutrients and no water are used by the farm; the tower takes 100 kW (and 100 kW while the crane works).

## Hand-off

- To brief 2: yumako at F-OUT, 68.5 a minute nominal, 100 allowed maximum. Fruit lives 60 minutes, so belt length is no spoilage issue.
- From brief 2: yumako seeds, 2.4 a minute, into the requester chest (162.5, 53.5) over the existing logistic network.
- Spoilage (for brief 2 and brief 5): fruit that waits over 60 minutes spoils. The farm keeps it off the belt except for rare strays; but when the exit stays blocked longer than that, the fruit lying on the F-OUT belt spoils on the belt, and spoilage that reaches the end of brief 2's belt would sit there because the chambers do not take it. Brief 2 therefore needs a spoilage drain at the belt end (a filter inserter into a chest the spoilage chamber of brief 5 can fetch from). The chest at (163.5, 53.5) can be fetched the same way.
- Bootstrap: 30 seeds into the tower's input slots; the first fruit comes about 6 minutes after the first seeds are planted.

## Open numbers

- Whether the 50 standing yumako trees on the surface are mature is not testable here (the test starts with none). Any that stand in the tower's reach are harvested at the first pass and add fruit once.
- The soil cells in the real tower's reach (about 15 estimated) are measured as the number of trees the test tower keeps standing (see the capacity row); the save's soil is the full square, so the real count is the same except where the 50 natural trees already stand.

## Files

- `blueprint.txt`: the blueprint string. `manifest.json`: the design, rates, technology closure and `candidateSha256`. `ports.json`: ports with tile centres and labels. `footprint.json`: sizes. `static-audit.json`: 21 checks of the string against the pinned data.
- Generator `scripts/agri-supplies/01-yumako-farm/generate.mjs` (pinned data `prototypes.json`, written by `pin-prototypes.mjs` from the game's data dump); test `tests/agri-01-yumako-farm.test.mjs`; native run `node scripts/agri-supplies/01-yumako-farm/native.mjs` (headless, a private profile; writes `native-report.json` only when it passes).
