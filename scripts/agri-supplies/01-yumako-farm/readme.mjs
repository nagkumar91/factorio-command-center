// README of blueprint-sources/agri-supplies/01-yumako-farm/, written by generate.mjs from the manifest, the static audit and (only when it matches the
// exact string and passed) the native report. Every figure comes from the pinned prototypes or the report.
const n1 = v => Number(v.toFixed(1)), n0 = v => Math.round(v), pct = v => (v * 100).toFixed(2) + '%';

export function readme(d, a, m, audit, proven, p) {
  const g = m.growth, fp = m.footprint, t = m.target, me = proven?.measured;
  const status = proven
    ? `Native: **passed** on a nauvis surface for exactly this string (SHA-256 \`${a.hash}\`), Factorio ${proven.gameVersion}, native report \`native-report.json\`, ${proven.protocol.phases.poweron.to} simulated minutes, ${audit.checks.length} static and ${proven.checks.length} native checks. All five brief scenarios ran: (a) demand, (b) exit blocked, (c) seed supply cut, (d) no demand, (e) power cut; plus one of its own: a 66-minute block (longer than the fruit lives).`
    : 'Native: **static only** (no passing native report for this exact string). Do not treat it as game-tested.';
  const measured = me ? `
## Measured (native report, nauvis surface with the soil square of the save, every number from the run)

| Test | Result |
|---|---|
| (d) No demand, exit unlimited (minutes ${me.capacity.window.join('-')}) | **${n1(me.capacity.fruitPerMinute)} fruit a minute** maximum (${n1(me.capacity.harvestsPerMinute)} harvests a minute), up to ${me.capacity.maxTreesStanding} trees standing at once |
| (a) Demand ${me.target.demandPerMinute} a minute for ${me.target.window[1] - me.target.window[0]} minutes (minutes ${me.target.window.join('-')}) | **${n1(me.target.deliveredPerMinute)} delivered** (floor ${proven.protocol.targetFloorPerMinute}), consumer starved ${pct(me.target.starvedFraction)} of the time, ${n1(me.target.harvestsPerMinute)} harvests and ${n1(me.target.seedsReturnedPerMinute)} seeds returned a minute, seed stock (tower plus chest) never below ${me.target.minSeedStock}, ${me.target.seedStockAtStart} at the start and ${me.target.seedStockAtEnd} at the end, ${me.target.minTrees} to ${me.target.maxTrees} trees standing (${me.target.minMatureTrees} mature at the least) |
| (b) Exit blocked ${me.blocked.window[1] - me.blocked.window[0]} minutes (minutes ${me.blocked.window.join('-')}) | ${me.blocked.deliveredWhileBlocked} fruit taken, ${me.blocked.fruitOnBeltAtEnd} on the belt column and ${me.blocked.towerOutputAtEnd} in the tower's output at the end, trees ${me.blocked.treesBefore} before and ${me.blocked.treesAtEnd} after (nothing lost); released, the exit was back at demand in minute ${me.recovery.firstMinuteAtDemand} (limit 6), per minute ${me.recovery.perMinute.map(n1).join(', ')} |
| (c) Seed supply cut ${me.seedcut.window[1] - me.seedcut.window[0]} minutes, stock removed and nothing returned (minutes ${me.seedcut.window.join('-')}) | ${n1(me.seedcut.deliveredPerMinute)} fruit a minute still delivered, trees ${me.seedcut.treesAtStart} at the start, at most ${me.seedcut.treesMax}, ${me.seedcut.treesMin} at the least (no planting, standing trees only go by harvest), seed stock ${me.seedcut.seedStockAtEnd} at the end; with seeds back, ${me.reseed.treesAtEnd} trees after ${me.reseed.window[1] - me.reseed.window[0]} minutes and ${n1(me.reseed.deliveredPerMinuteLastFour)} a minute delivered over the last four (${me.reseed.minutesBelowFloor} minutes below the floor while the trees regrew) |
| (e) Power cut ${me.poweroff.window[1] - me.poweroff.window[0]} minutes (minutes ${me.poweroff.window.join('-')}) | ${me.poweroff.deliveredWhileOff} fruit reached the exit while off (belt content only), trees ${me.poweroff.treesBefore} before and ${me.poweroff.treesAtEnd} after; restored, back at demand in minute ${me.poweron.firstMinuteAtDemand} (limit 6), ${n1(me.poweron.deliveredPerMinuteAfterSettle)} a minute after four minutes |
| Extra: exit blocked ${me.longblock.minutes} minutes, longer than fruit lives (minutes ${me.longblock.window.join('-')}) | the fruit stack in the tower's output spoiled in place (minute ${me.spoilage.firstMinuteInChest}) and the spoilage inserter moved all of it, ${me.spoilage.inChestAtEnd} spoilage, into the passive provider chest, ${me.spoilage.inTowerAtEnd} left in the tower; no tree lost (${me.longblock.treesBefore} before, ${me.longblock.treesAtEnd} after); released, back at demand in minute ${me.longblock.firstMinuteAtDemand}. The ${me.spoilage.strayOnBeltTotal - me.spoilage.strayOnBeltAtPowerEnd} fruit lying on the blocked belt for the same time spoiled on the belt itself |
| Spoilage on the F-OUT belt | none in the capacity, target, blocked and recovery runs (to the start of the seed cut: ${me.spoilage.strayOnBeltAtSeedCutStart}); ${me.spoilage.strayOnBeltAtPowerEnd} stray items by the end of the power run (fruit picked at over 99% of its life right after the seed cut) |
| Electric draw, average | ${n1(me.power.capacityKW.total)} kW flat out, ${n1(me.power.targetKW.total)} kW at ${me.target.demandPerMinute} a minute, ${n1(me.power.blockedKW.total)} kW blocked (tower ${n1(me.power.targetKW.tower)} kW and inserters ${n1(me.power.targetKW.inserters)} kW at the target) |

The seed return in the test is the expected value of the real recipe with the chamber's productivity: every fruit the consumer takes adds ${g.seedChancePerFruit} x ${t.chamberProductivity} = ${(g.seedChancePerFruit * 1.74).toFixed(4)} of a seed, handed to the requester chest by a stand-in for the robots (one a second at most, never more than the 30 requested). The real recipe is random with the same mean.
` : '';
  return `# Yumako farm: tower T1 at (162.5, 56.5), ${t.yumako} fruit a minute (up to ${t.allowedMax})

Factorio ${p.gameVersion} Space Age, save surface "nauvis" (EverythingOnNauvis strips the surface conditions; the tower needs pressure 1000 to 2000 and nauvis has 1000). This is blueprint 1 of the closed-loop agricultural science line (target ${t.packsPerMinute} packs a minute): the existing agricultural tower T1 keeps harvesting and replanting on the natural yumako soil and hands its fruit to brief 2, yumako processing. The blueprint plants nothing and places no tiles; it builds on the soil only where listed: the tower, two output inserters, the seed chest and its inserter. Fixed recipes, no modules, no beacons, no quality.

${status}

## Ports (tile centres, x east, y south)

| Id | Kind | Item | Where | Rate |
|---|---|---|---|---|
| F-OUT-1 | belt tile, east of the bulk inserter at (164.5, 55.5), belt flows south | yumako | **(165.5, 55.5)** | ${t.yumako} a minute together with F-OUT-2, allowed up to ${t.allowedMax} |
| F-OUT-2 | belt tile, east of the bulk inserter at (164.5, 57.5), same belt column | yumako | **(165.5, 57.5)** | (shared with F-OUT-1) |
| SEED-IN | requester chest, requests yumako-seed ${t.seedsRequestedByChest}; inserter (162.5, 54.5) feeds the tower | yumako-seed | **(162.5, 53.5)** | needs ${g.seedsNeededPerMinute} a minute (one per harvested tree); brief 2 returns ${g.seedsReturnedPerMinute} |
| SPOIL-OUT | passive provider chest, filled by the filter inserter at (163.5, 54.5) (spoilage only) | spoilage | **(163.5, 53.5)** | a few a day; only fruit that stays over 60 minutes in the tower's output |
| POWER | substation, the only power entry | electricity | **(166, 51)** (tiles x 165-166, y 50-51), reach 9 tiles | ${me ? n1(me.power.targetKW.total) + ' kW at ' + t.yumako + ' fruit a minute, ' + n1(me.power.capacityKW.total) + ' kW flat out' : 'see native report'} |

The two output inserters are whitelisted to yumako (spoilage can never be handed to the belt by them). The tower's output holds only two stacks (100 fruit), and a fruit stack left alone for 60 minutes turns to spoilage inside it; without a way out, that would fill the tower and stop it, so the spoilage inserter and chest are the one addition to the brief (two tiles of soil, (163, 53) and (163, 54), beyond the listed ones). The F-OUT belt itself is brief 2's (the column x = 165.5 flowing south from y = 55.5); the blueprint holds only the two inserters that drop on it. Both drop on the far (east) lane. The tower's own three input slots hold ${g.seedStockCapacity} seeds (the requested ${t.seedsRequestedByChest} fill them exactly), so the starting stock is ${g.seedStockCapacity} in the tower plus ${t.seedsRequestedByChest} in the chest (the native test starts with both full, the chest standing for the network's bootstrap stock).

Footprint: **${fp.width} x ${fp.height} tiles (${fp.area} tiles)**, x ${fp.bounds.left} to ${fp.bounds.right - 1} and y ${fp.bounds.top} to ${fp.bounds.bottom - 1} (the F-OUT tiles included). Entities in all: ${fp.entities} (${Object.entries(fp.counts).map(([k, v]) => `${v} ${k}`).join(', ')}). Of those ${fp.soilTilesBuiltOnCount} tiles are natural soil (the tower's 9, the two output inserters, the seed chest and inserter, the spoilage chest and inserter); the substation and the F-OUT tiles stand at x 165 and beyond, off the soil (the soil square is x ${m.soil.square.x0}-${m.soil.square.x1}, y ${m.soil.square.y0}-${m.soil.square.y1}).
${measured}
## Numbers, from the pinned prototypes

- A yumako tree takes ${g.growSeconds} s (${p.entities['yumako-tree'].growth_ticks} ticks) to grow and gives ${g.fruitPerHarvest} fruit when harvested: ${g.fruitPerTreePerMinute} fruit per tree per minute, so ${t.yumako} a minute is ${g.harvestsPerMinuteAtTarget} harvests a minute and about ${g.treesStandingAtTarget} trees standing; the tower plants one seed per harvest, ${g.seedsNeededPerMinute} a minute.
- Yumako processing gives a seed with independent probability ${g.seedChancePerFruit} (one in ${n0(1 / g.seedChancePerFruit)} fruit); with the chamber's productivity ${t.chamberProductivity} that is ${g.seedsReturnedPerMinute} seeds a minute from ${t.yumako} fruit, against ${g.seedsNeededPerMinute} needed. The loop therefore closes through brief 2's seed chests and the logistic network (id 2, which covers the chest tile), not inside the farm; the margin is ${(g.seedsReturnedPerMinute - g.seedsNeededPerMinute).toFixed(1)} seeds a minute plus the ${g.seedStockCapacity + t.seedsRequestedByChest} in stock.
- Tower output buffer: 2 slots of 50 fruit (seen in the native run); the tower stops harvesting when it is full, which is what holds the farm to the demand.
- ${t.yumako} fruit a minute is ${t.packsPerMinute} packs x ${t.fruitPerPack} fruit a pack. Brief 2's two chambers take at most ${t.processingLimit} a minute (1 s a craft at speed 1.2 each); the farm may offer up to ${t.allowedMax}.
- No nutrients and no water are used by the farm; the tower takes 100 kW (and 100 kW while the crane works).

## Hand-off

- To brief 2: yumako at F-OUT, ${t.yumako} a minute nominal, ${t.allowedMax} allowed maximum. Fruit lives ${n0(p.items.yumako.spoil_ticks / 3600)} minutes, so belt length is no spoilage issue.
- From brief 2: yumako seeds, ${g.seedsReturnedPerMinute} a minute, into the requester chest (162.5, 53.5) over the existing logistic network.
- Spoilage (for brief 2 and brief 5): fruit that waits over ${n0(p.items.yumako.spoil_ticks / 3600)} minutes spoils. The farm keeps it off the belt except for rare strays; but when the exit stays blocked longer than that, the fruit lying on the F-OUT belt spoils on the belt, and spoilage that reaches the end of brief 2's belt would sit there because the chambers do not take it. Brief 2 therefore needs a spoilage drain at the belt end (a filter inserter into a chest the spoilage chamber of brief 5 can fetch from). The chest at (163.5, 53.5) can be fetched the same way.
- Bootstrap: ${g.seedStockCapacity} seeds into the tower's input slots; the first fruit comes about 6 minutes after the first seeds are planted.

## Open numbers

- Whether the 50 standing yumako trees on the surface are mature is not testable here (the test starts with none). Any that stand in the tower's reach are harvested at the first pass and add fruit once.
- The soil cells in the real tower's reach (about 15 estimated) are measured as the number of trees the test tower keeps standing (see the capacity row); the save's soil is the full square, so the real count is the same except where the 50 natural trees already stand.

## Files

- \`blueprint.txt\`: the blueprint string. \`manifest.json\`: the design, rates, technology closure and \`candidateSha256\`. \`ports.json\`: ports with tile centres and labels. \`footprint.json\`: sizes. \`static-audit.json\`: ${audit.checks.length} checks of the string against the pinned data.
- Generator \`scripts/agri-supplies/01-yumako-farm/generate.mjs\` (pinned data \`prototypes.json\`, written by \`pin-prototypes.mjs\` from the game's data dump); test \`tests/agri-01-yumako-farm.test.mjs\`; native run \`node scripts/agri-supplies/01-yumako-farm/native.mjs\` (headless, a private profile; writes \`native-report.json\` only when it passes).
`;
}
