# Yumako farm, revision 6 (no belts): tower T1 at (162.5, 56.5), 68.5 fruit a minute straight into two chambers

Factorio 2.1.25 Space Age, save surface "nauvis" (EverythingOnNauvis strips the surface conditions; the tower needs pressure 1000 to 2000 and nauvis has 1000). This is blueprint 1 of the closed-loop agricultural science line (target 60 packs a minute), revision 6: the existing agricultural tower T1 keeps harvesting and replanting on the natural yumako soil and hands its fruit **directly** (one bulk inserter each, no chest, no belt) to the two yumako chambers YP1 (166.5, 56.5) and YP2 (162.5, 60.5) of brief 2; seeds come back by robots into one requester chest. The blueprint plants nothing and places no tiles; it builds on the soil only where listed: the tower, two output inserters, the seed chest and its inserter, the spoilage inserter and chest. Fixed recipes, no modules, no beacons, no quality. The previous revision (belt, folder `blueprint-sources/agri-supplies/01-yumako-farm`) is untouched.

Native: **passed** on a nauvis surface for exactly this string (SHA-256 `ec54525cb68fa21cd886eeec414064c274a9b51a667f90daad2b5685472396b3`), Factorio 2.1.25, native report `native-report.json`, 210 simulated minutes, 23 static and 34 native checks. All five brief scenarios ran: (a) both chambers drain the tower, (b) YP1 blocked, then both blocked, (c) seed cut, (d) no demand, (e) power cut; plus one of its own: a 66-minute block (longer than the fruit lives). **Stand-ins:** the two chambers are biochamber entities with the recipe, no fuel and no power, drained by script at the demanded rate (they are brief 2's, not built here), and the robots are a script that carries seeds from two provider chests to RQ-S with the trip times below; no real robot flew.

## Ports (tile centres, x east, y south)

| Id | Kind | Item | Where | Rate |
|---|---|---|---|---|
| YP1-IN | direct insertion: bulk inserter at (164.5, 56.5) facing west (picks from the tower) drops into chamber YP1 | yumako | contact tile **(165.5, 56.5)** inside YP1 (166.5, 56.5), tiles x 165-167, y 55-57 | 34.3 a minute of the 68.5 together with YP2-IN; the chamber takes up to 72 |
| YP2-IN | direct insertion: bulk inserter at (162.5, 58.5) facing north (picks from the tower) drops into chamber YP2 | yumako | contact tile **(162.5, 59.5)** inside YP2 (162.5, 60.5), tiles x 161-163, y 59-61 | 34.3 a minute of the 68.5; the chamber takes up to 72 |
| SEED-IN (RQ-S) | requester chest, requests yumako-seed 30; inserter (162.5, 54.5) facing south feeds the tower | yumako-seed | **(162.5, 53.5)** | needs 1.37 a minute (one per harvested tree); brief 2 returns 2.4 by robots from S1 (166.5, 53.5) and S2 (162.5, 63.5) |
| SPOIL-OUT | passive provider chest, filled by the spoilage-only filter inserter at (163.5, 54.5) | spoilage | **(163.5, 53.5)** | none while the chambers keep up; only fruit that stays over 60 minutes in the tower's output |
| POWER | substation, the only power entry | electricity | **(166, 51)** (tiles x 165-166, y 50-51), reach 9 tiles; it also reaches YP1 and YP2 | 27 kW at 68.5 fruit a minute, 49.2 kW flat out |

Both output inserters are bulk inserters whitelisted to yumako, so spoilage can never be handed to a chamber. The tower's output holds only two stacks (100 fruit), and a fruit stack left alone for 60 minutes turns to spoilage inside it; without a way out, that would fill the tower and stop it, so the spoilage inserter and chest are the one addition to the brief (two tiles of soil, (163, 53) and (163, 54), beyond the listed ones; the chest is a passive provider chest brief 5's recycler can request from). The tower's own three input slots hold 30 seeds (the requested 30 fill them exactly), so the starting stock is 30 in the tower plus 30 in RQ-S (the native test starts with both full).

Footprint: **6 x 10 tiles (60 tiles)**, x 161 to 166 and y 50 to 59 (the two chamber contact tiles included, the chambers themselves not). Entities in all: 8 (1 agricultural-tower, 2 bulk-inserter, 1 requester-chest, 2 inserter, 1 passive-provider-chest, 1 substation). Of those tiles 15 are natural soil (the tower's 9, the two output inserters at (164, 56) and (162, 58), the seed chest and inserter, the spoilage chest and inserter); the substation stands at x 165-166, off the soil (the soil square is x 120-164, y 15-59). YP2's top row (y 59, x 161-163) is the last row of that soil square.

## Measured (native report, nauvis surface with the soil square of the save, every number from the run)

| Test | Result |
|---|---|
| (d) No demand, both chambers drain without limit (minutes 14-30) | **131.3 fruit a minute** maximum (65.6 into YP1 and 65.6 into YP2), 2.6 harvests a minute, up to 14 trees standing at once |
| (a) Demand 68.5 a minute for 30 minutes (minutes 36-66), half from each chamber | **68.5 delivered** (floor 66; 34.2 to YP1 and 34.2 to YP2), consumers starved 0.00% of the time, 1.4 harvests and 2.4 seeds returned a minute, **RQ-S never below 29** (the tower plus RQ-S never below 59), 60 seeds at the start and 60 at the end, 1.4 seeds in 1.4 robot trips a minute, 13 to 14 trees standing |
| (b) YP1 blocked 10 minutes (minutes 66-76), YP2 takes 68.5 | YP1 took 0; **YP2 inserter moved 68.5 a minute** alone (minutes 68-76), 4 fruit held in YP1, trees 14 before and 14 after |
| (b) Both blocked 10 minutes (minutes 76-86) | 0 fruit taken, the tower **stalls**: 84 fruit in its output, 4 in YP1 and 4 in YP2, 0 fruit added in the last five minutes, tower status "not enough space in output" at every sample of them, trees 14 before and 14 after (nothing lost); released, back at demand in minute 1 (limit 6), per minute 68, 68, 68, 70, 68, 68, 68, 70, 68, 68 |
| (c) Seed supply cut 10 minutes, every seed removed and nothing returned (minutes 96-106) | 68.4 fruit a minute still delivered, trees 13 at the start, at most 13, 1 at the least (no planting, standing trees only go by harvest), seed stock 0 at the end; with seeds back, 14 trees after 14 minutes and 68.5 a minute delivered over the last four (4 minutes below the floor while the trees regrew) |
| (e) Power cut 2 minutes (minutes 120-122) | 10 fruit reached the consumers while off (what the chambers held), trees 14 before and 14 after; restored, back at demand in minute 1 (limit 6), 68.5 a minute after four minutes |
| Extra: both chambers blocked 66 minutes, longer than fruit lives (minutes 134-200) | the fruit stack in the tower's output spoiled in place (spoilage in the chest from minute 180) and the spoilage inserter moved all of it into the passive provider chest, 92 spoilage in all, 0 left in the tower; **the fruit held in the chambers spoiled too, from minute 184, and the spoilage went into the chamber's OUTPUT slots (18 items), where it stopped the chamber taking any more fruit until the stand-in took it out** (see Hand-off); no tree lost (14 before, 14 after); released, back at demand in minute 1 |
| No fruit lost | the game's production count for yumako was 10400 over the run and 10400 are accounted for (10230 taken by the consumers, 52 in the tower output, 8 in the chambers, 110 spoilage): difference 0 |
| Electric draw, average | 49.2 kW flat out, 27 kW at 68.5 a minute, 2.8 kW blocked (tower 8.6 kW and inserters 18.5 kW at the target) |

The seed return in the test is the expected value of the real recipe with the chamber's productivity: every fruit the consumer takes adds 0.02 x 1.74 = 0.0348 of a seed, which lands in S1 or S2 alternately; a stand-in robot takes up to 3 seeds from a chest every second when RQ-S holds fewer than its request and brings them after the trip time below. The real recipe is random with the same mean.

## Robots (seeds only; rev 6 rule: worker robots storage 2 / payload 3, speed 4 = 8.25 tiles a second, trip = 2 d / 8.25 + 4 s)

- S1 (166.5, 53.5) to RQ-S: d = 4, trip 4.97 s, 36.2 seeds per bot-minute at a full payload; S2 (162.5, 63.5) to RQ-S: d = 10, trip 6.42 s, 28 seeds per bot-minute.
- Each link carries 1.2 seeds a minute (half of the 2.4 returned): 0.076 bots busy by the brief's formula, one bot is enough. Seeds arrive one or two at a time, so with one seed a trip it is 0.2 bots busy at the very most (1.2 trips a minute on each link): still one bot.
- The request is 30 (the tower holds 30, seeds do not spoil, so the 2-minute rule is waived on purpose): at 1.37 a minute that is 22 minutes of stock in RQ-S plus as many in the tower.

## Numbers, from the pinned prototypes

- A yumako tree takes 300 s (18000 ticks) to grow and gives 50 fruit when harvested: 10 fruit per tree per minute, so 68.5 a minute is 1.37 harvests a minute and about 6.8 trees standing; the tower plants one seed per harvest, 1.37 a minute.
- Yumako processing gives a seed with independent probability 0.02 (one in 50 fruit); with the chamber's productivity 1.74 that is 2.4 seeds a minute from 68.5 fruit, against 1.37 needed. The loop therefore closes through brief 2's seed chests and the robots, not inside the farm; the margin is 1.0 seeds a minute plus the 60 in stock.
- Tower output buffer: 2 slots of 50 fruit (seen in the native run); the tower stops harvesting when it is full, which is what holds the farm to the demand.
- 68.5 fruit a minute is 60 packs x 1.14 fruit a pack. Each chamber takes at most 72 a minute (1 s a craft at speed 1.2); the two inserters together can offer the tower's whole ceiling.
- No nutrients and no water are used by the farm; the tower takes 100 kW (and 100 kW while the crane works).

## Hand-off

- To brief 2: yumako 68.5 a minute by direct insertion into YP1 (contact tile (165.5, 56.5)) and YP2 (contact tile (162.5, 59.5)); the two chambers must stand with their centres at (166.5, 56.5) and (162.5, 60.5) and the recipe yumako-processing. The same substation (166, 51) reaches both chambers if brief 2 wants it as a power pole (the chambers burn nutrients and draw no electricity).
- From brief 2: yumako seeds, 2.4 a minute, from the passive provider chests S1 (166.5, 53.5) and S2 (162.5, 63.5) into RQ-S (162.5, 53.5) by robots.
- Spoilage (brief 2 and brief 5): fruit that waits over 60 minutes spoils. In the tower's output the spoilage inserter takes it into the chest (163.5, 53.5). **In a chamber's ingredient slot it turns into spoilage in the chamber's output slots and stops the chamber taking fruit** (seen in the native long block): brief 2's seed output inserter must also take spoilage out of each chamber's output.
- Bootstrap: 30 seeds into the tower's input slots; the first fruit comes about 6 minutes after the first seeds are planted.

## Open numbers

- The real fruit ceiling of one tower is the measured one above (soil cells in reach limit it); brief 2's chambers take 72 a minute each, so the tower, not the chambers, is the limit at the top.
- Whether the 50 standing yumako trees on the surface are mature is not testable here (the test starts with none). Any that stand in the tower's reach are harvested at the first pass and add fruit once.
- The soil cells in the real tower's reach (about 15 estimated) are measured as the number of trees the test tower keeps standing (see the capacity row); the save's soil is the full square, so the real count is the same except where the 50 natural trees already stand.
- Not tested: real chambers (stand-ins only) and real robots (a script with the trip times). The robots' roboport charging near (173, 68) is open for the whole line.

## Files

- `blueprint.txt`: the blueprint string. `manifest.json`: the design, rates, technology closure and `candidateSha256`. `ports.json`: ports with tile centres and labels. `footprint.json`: sizes. `static-audit.json`: 23 checks of the string against the pinned data.
- Generator `scripts/agri-supplies/rev6/01-yumako-farm/generate.mjs` (pinned data `prototypes.json`, written by `pin-prototypes.mjs` from the game's data dump); test `tests/agri-rev6-01-yumako-farm.test.mjs`; native run `node scripts/agri-supplies/rev6/01-yumako-farm/native.mjs` (headless, a private profile; writes `native-report.json` only when it passes).
