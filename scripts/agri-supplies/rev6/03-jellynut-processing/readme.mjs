// The README of the jellynut processing blueprint, revision 6, written from the design, the static audit and (when it passed for this exact string) the native report.
import { ascii } from './lib.mjs';
import { JELLY_CAP, NEIGHBOURS } from './design.mjs';

export function readme(d, audit, proven, p, exact) {
  const m = d.manifest, z = m.sizing, f = m.footprint, ms = proven?.measured;
  const n = (v, k = 1) => Number(v.toFixed(k)).toLocaleString('en-US');
  const o = m.worldOrigin;
  const rows = ascii(d.entities);
  const header = '    ' + Array.from({ length: f.width }, (_, i) => String((o.x + i) % 10)).join('');
  const picture = [header, ...rows.map((r, i) => String(o.y + i).padStart(3, ' ') + ' ' + r)].join('\n');
  const port = x => `| ${x.id} | ${x.io === 'in' ? 'in' : 'out'} | ${x.item} | ${x.name} | (${x.worldCentre.x}, ${x.worldCentre.y}) | ${x.kind} | ${n(x.perMinute, 2)} | ${n(x.maxPerMinute, 2)} |`;
  const sub = d.entities[m.power.entry - 1];
  const rb = z.robots;
  const status = proven
    ? `Native: **passed** for this exact string (candidateSha256 below), ${Object.keys(proven.runs).length} scenarios, each its own headless game: ${Object.keys(proven.runs).join(', ')}. See "Measured".`
    : exact ? 'Native: a report exists for this string but did not pass. Do not treat it as game-tested.' : 'Native: **static only** (no passing native report for this exact string). Do not treat it as game-tested.';
  const rv = ms?.requestVariants;
  const variant = k => rv && `jelly made ${n(rv[k].jellyMadePerMinute)} for ${n(rv[k].jellyPerMinute)} drained a minute, fruit ${n(rv[k].fruitPerMinute)} a minute, ${n(rv[k].spoiledPerMinute)} spoilage a minute (provider chests ${n(rv[k].spoiledProviderPerMinute)}, requesters ${n(rv[k].spoiledRequesterPerMinute)}), oldest jelly drained ${n(rv[k].maxAgeAtDrawMinutes, 2)} minutes old (mean ${n(rv[k].meanAgeAtDrawMinutes, 2)})`;
  const measured = ms ? `
## Measured (native, Gleba surface laid out like the save around the tower, 100 robots with storage 2 and speed 4 in the roboport (173, 68))

The jelly leaves by the robots from PJ1a/PJ1b to two requester chests RQ-J1 (174.5, 57.5) and RQ-J2 (174.5, 62.5) of the next blueprint, which the harness drains at the demand (requests 100 and 100, see "Findings"); nutrients come by robots from a provider chest at (183.5, 59.5), 5 tiles from RQ-N3.

${ms.steady.minutes} minutes steady at the target (jelly drained at ${z.targets.jelly} a minute):

- Jelly drained: **${n(ms.steady.jellyPerMinute)} a minute** (made ${n(ms.steady.jellyMadePerMinute)}); fruit taken ${n(ms.steady.fruitPerMinute)} a minute (plan ${n(z.perMinute.jellynut)}); nutrients burnt ${n(ms.steady.nutrientsPerMinute)} a minute (plan ${n(z.perMinute.nutrients)}); seeds made ${n(ms.steady.seedsPerMinute, 2)} a minute (the tower needs ${n(z.tree.seedsNeeded, 2)}).
- Nothing starved: chamber without fuel or power ${n(ms.steady.starved.chamberNoFuelOrPowerShare * 100, 1)} % of samples, chamber input and tower output both empty ${n(ms.steady.starved.fruitBeltAndTowerEmptyShare * 100, 1)} %, draw found a requester empty ${n(ms.steady.starved.missedDrawShare * 100, 1)} %; the chamber waited for fruit ${n(ms.steady.starved.chamberIngredientShortageShare * 100, 1)} % of samples.
- Jelly age (4 minutes of life): the oldest jelly drained was **${n(ms.steady.maxAgeAtDrawMinutes, 2)} minutes** old (mean ${n(ms.steady.meanAgeAtDrawMinutes, 2)}); the requesters held ${n(ms.steady.requesterAverage, 0)} jelly on average; a provider chest never held more than ${ms.steady.providerChestMax} (cap ${JELLY_CAP}); transit from PJ1a/b to a requester chest ${n(ms.transitSeconds, 1)} s.
- Robots: ${n(ms.steady.busyBotsMean, 1)} busy on average, ${ms.steady.busyBotsMax} at most (the plan counts 5 + 3 + 1 + 1 = 10 busy at the target).
- Power draw at the target: tower ${n(ms.steady.towerKW, 1)} kW, inserters ${n(ms.steady.inserterKW, 1)} kW (the biochamber burns nutrients, no electricity).
- Jellystems standing: ${ms.steady.treesMin} to ${ms.steady.treesMax}; ${ms.treesPlanted} cells were given a tree at the start.

Both jelly provider chests full (no demand from the start, requesters and chests fill, 3 minutes): jelly drained ${n(ms.fullChests.jellyPerMinute)}; the chamber crafted ${ms.fullChests.craftsInLastMinutes} times in the last minute (stalled); the tower stopped (no fruit harvested in the last minute, trees ${ms.fullChests.treesAtStart} before and ${ms.fullChests.treesAtEnd} after); ${ms.fullChests.fruitInChamberAtEnd} fruit in the chamber input and ${ms.fullChests.fruitInTowerOutputAtEnd} in the tower output; PJ1a/PJ1b held ${ms.fullChests.providerChests.join(' and ')} jelly (the most ever ${ms.fullChests.providerChestMax}); no tree and no seed lost. Drained at once: ${n(ms.release.jellyPerMinute, 0)} jelly a minute; 95 % of ${z.targets.jelly} within ${ms.release.recovery.secondsToReach} s.

Fuel cut (the nutrients provider empty for 12 minutes, jelly drained at once): the chamber crafted ${ms.fuelCut.craftsInLastMinutes} times in the last 4 minutes, jelly drained ${n(ms.fuelCut.jellyPerMinute)}, trees ${ms.fuelCut.treesAtStart} to ${ms.fuelCut.treesAtEnd}, ${ms.fuelCut.spoilageInChests} spoilage left in the jelly chests or the chamber output; nutrients again: back to 95 % within ${ms.fuelCut.recovery.secondsToReach} s.

Cold loop (3 jellystems and no seed anywhere at the start, 30 minutes warm-up then ${ms.coldLoop.minutes} minutes at the target): the seeds went S3, the robots, RQ-S2, the tower, and the tower grew from 3 to ${ms.coldLoop.treesEnd} jellystems; jelly ${n(ms.coldLoop.jellyPerMinute)} a minute, seeds ${n(ms.coldLoop.seedsPerMinute, 2)} a minute.

Bootstrap: 10 nutrients put in the chamber by hand made ${ms.bootstrap.crafts} crafts (${n(ms.bootstrap.jelly, 0)} jelly with the productivity bonus).

Tower ceiling, no demand (every fruit taken off the tower output, seeds topped up, chamber without fuel): **${n(ms.ceiling.fruitPerMinute, 0)} fruit a minute** sustained over ${ms.ceiling.minutes} minutes with ${ms.ceiling.treesMin} to ${ms.ceiling.treesMax} jellystems standing, ${n(ms.ceiling.fruitPerMinute / z.perMinute.jellynut, 1)} times the ${n(z.perMinute.jellynut)} fruit a minute the loop needs. The brief's estimate of about 290 counts the jellystems that already stand; the tower replants only in plant cells nothing stands on, and here ${ms.ceiling.plantableCells} of its 48 cells took a tree (the chamber, chests and inserters stand on others), so the sustained figure is about ${ms.ceiling.treesMax} trees times 10.

## Findings that change the numbers (native, this exact string; harness changes only the named setting)

- **A jelly stack holds 100, an inserter takes from the last occupied slot, and a stack's spoil percentage is the average of what is in it.** The robots drew from one provider chest only (spoilage a minute by chest at cap 95: ${rv ? Object.entries(rv.cap95.spoiledByChest).map(([c, v]) => c + ' ' + n(v)).join(', ') : ''}); the other stays at its cap, its single stack ages together and spoils whole every 4 minutes. (A separate native probe: an inserter facing a chest with stacks aged 0.5, 0.1, 0.9 and 0.3 took the last slot, 0.3, first.) With the brief's cap of 95 per chest: ${variant('cap95')}. With the cap ${JELLY_CAP} that this blueprint uses: ${variant('100-100')}. So the cap is ${JELLY_CAP} jelly per chest (about 6 seconds of production, the arms refill it faster than the robots empty it) instead of 95: what the idle chest wastes is its cap every 4 minutes. One constant in the circuit condition (design.mjs JELLY_CAP) changes it.
- **Requesters above one stack waste jelly too.** The same rule holds in RQ-J1/RQ-J2: a request above 100 puts a second stack at the bottom that the inserter never reaches before it spoils. With the plan's two minute requests 262 and 119: ${variant('262-119')}. With one minute requests 131 and 60: ${variant('131-60')}. With 100 and 100 (one stack each): ${variant('100-100')}. The age at the draw is under 3 minutes in every case, so the brief's age test (d) passes by the letter, but only requests of 100 or less keep the waste at the idle provider chest's. Brief 4 should request at most 100 jelly in each requester (RQ-J1 127 a minute drains it in under a minute; the robots refill in seconds).
` : '';
  return `# Jellynut processing, revision 6 (no belts): tower T2 and one biochamber, 191 jelly a minute, crates for every hand-off

Factorio ${m.requiredGameVersion} Space Age, Gleba recipes on the save surface "nauvis". Blueprint 3 of 8 of the closed agricultural loop (target 60 packs a minute), revision 6: no belts, every hand-off is a passive provider chest, robots, a requester chest and an inserter, except the tower which feeds the chamber through one inserter. Robots are assumed unlimited with storage 2 (payload 3) and speed 4 (8.25 tiles a second). Fixed recipe, 4 productivity-module-2 in the biochamber, one agricultural tower, fast and bulk inserters, no belt. The previous revision (blueprint-sources/agri-supplies/03-jellynut-processing) is untouched.

${status}

candidateSha256: \`${m.candidateSha256}\`

## What it does

Jellynut tower T2 (192.5, 56.5) stands in the south-west corner of the natural jellynut soil. One fast inserter (190.5, 56.5) takes the fruit from its output into the biochamber JP1 (188.5, 56.5), recipe jellynut-processing (1 s, 1 jellynut gives 4 jelly and a 2 % chance of a jellynut seed). With the four productivity-module-2 the chamber runs at speed ${n(z.speed, 2)}, productivity ${n(1 + z.productivity, 2)}x and ${n(z.powerWatts / 1e6, 1)} MW of nutrients (${n(z.powerWatts / 2e6, 2)} a second while crafting). Two filter bulk inserters put the jelly (and its spoilage) into the passive provider chests PJ1a and PJ1b, each wired to its own chest and enabled only while the chest holds fewer than ${JELLY_CAP} jelly. A filter inserter puts the seeds into the passive provider chest S3; the requester chest RQ-S2 (jellynut-seed 30) and an inserter return them to the tower by the logistic robots of the existing roboport (173, 68). Fuel arrives in the requester chest RQ-N3 (nutrients ${z.requests['RQ-N3']}, two minutes of ${n(z.perMinute.nutrients, 1)} a minute) and a filter inserter.

- Target ${z.targets.jelly} jelly a minute needs ${n(z.perMinute.jellynut, 1)} fruit a minute (${n(z.tree.treesNeeded, 2)} jellystems growing: a tree gives ${z.tree.fruitPerHarvest} fruit in ${z.tree.growthMinutes} minutes), ${n(z.requiredCraftsPerMinute, 1)} crafts a minute out of ${n(z.craftsPerMinuteMax, 0)}: duty ${n(z.duty, 2)}, ${n(z.perMinute.nutrients, 1)} nutrients a minute.
- Seeds: ${n(z.perMinute['jellynut-seed'], 2)} a minute made, ${n(z.tree.seedsNeeded, 2)} needed (one per harvested tree).
- Jelly spoils in ${z.spoilTicks.jelly / 3600} minutes; jellynut in ${z.spoilTicks.jellynut / 3600} minutes; nutrients in ${z.spoilTicks.nutrients / 3600} minutes.

## Placement

Blueprint top-left tile on world tile (${o.x}, ${o.y}); footprint ${f.width} x ${f.height} = ${f.area} tiles, world x ${f.worldBounds.x0} to ${f.worldBounds.x1}, y ${f.worldBounds.y0} to ${f.worldBounds.y1}, inside the brief's box x 183-195, y 52-62; every chest stands at y <= 92.5 and inside the roboport's logistic area (x 148-198, y 43-93). Entities: ${Object.entries(f.counts).map(([k, v]) => v + ' ' + k).join(', ')}.

\`\`\`
${picture}
\`\`\`

T tower, B biochamber, i fast inserter, J filter bulk inserter (jelly, spoilage; wired to the chest on its west side), k seed arm (filter jellynut-seed), f fuel arm (filter nutrients), P passive provider chest, R requester chest, # substation, D display panel. The module request is part of the blueprint (bots insert the four modules); the tower and the chamber stand on natural jellynut soil (they take plant cells the tower could otherwise use). Two red-wire links (chest to inserter) are the only wires.

## Ports and crates (tile centres, world coordinates)

| Id | In/out | Item | What | Tile | Kind | Per minute at target | Per minute at most |
|---|---|---|---|---|---|---|---|
${[...m.inputPorts, ...m.outputPorts].map(port).join('\n')}
| POWER | in | electricity | substation, the only power entry, labelled by a display panel | (${sub.position.x + o.x}, ${sub.position.y + o.y}) | 2 x 2 substation; the outside substation goes at (${m.power.externalPoleWorld.x}, ${m.power.externalPoleWorld.y}), within wire reach | | |

Inserters (world): fruit (190.5, 56.5); jelly bulk (186.5, 55.5) and (186.5, 57.5); seeds out (188.5, 54.5); seeds back (192.5, 54.5); fuel (188.5, 58.5).

## Requests and robots

| Chest | Request | Why |
|---|---|---|
| RQ-S2 (192.5, 53.5) | jellynut-seed ${z.requests['RQ-S2']} | seeds do not spoil; the tower's three input slots hold 3 stacks |
| RQ-N3 (188.5, 59.5) | nutrients ${z.requests['RQ-N3']} | two minutes of ${n(z.perMinute.nutrients, 1)} a minute |
| PJ1a, PJ1b | none; cap ${JELLY_CAP} each | brief 4 requests the jelly (plan: RQ-J1 (${NEIGHBOURS.rqj1.x}, ${NEIGHBOURS.rqj1.y}) and RQ-J2 (${NEIGHBOURS.rqj2.x}, ${NEIGHBOURS.rqj2.y}), see Findings for the amounts) |
| S3 (188.5, 53.5) | none | the seeds wait for RQ-S2 |

Trips (storage 2, payload 3, speed 4 = 8.25 tiles a second, trip = 2 d / 8.25 + 4 s, per bot ${n(3 * 60, 0)} / trip), from the pinned arithmetic with the plan's requesters (jelly split 262 : 119):

| Link | d (tiles) | Trip (s) | Per bot a minute | Rate a minute | Busy bots |
|---|---|---|---|---|---|
${rb.links.map(l => `| ${l.name} | ${l.distance} | ${l.tripSeconds} | ${l.perBotMinute} | ${l.ratePerMinute} | ${l.busyBots} |`).join('\n')}

Busy bots in all: ${rb.busyBots} (a bot that leaves the roboport first has a longer round trip; the native run counts them below).
${measured}
## Spoilage and idle behaviour (native findings)

- The jelly arms take jelly and spoilage. If the chests stand full for more than 4 minutes the jelly in them and in the chamber spoils; without the spoilage filter the chamber's output slot would stay full for good. The spoilage sits in the provider chests (the plan's spoilage recycler requests it from there).
- Fruit spoils in 60 minutes, so fruit backed up for an hour spoils in the tower output; otherwise the tower and the chamber keep it.
- A full set of chests is harmless: the chamber stalls, the chamber input and the tower output fill, the tower stops harvesting, nothing is lost.
- Nutrients spoil in 5 minutes; RQ-N3 holds two minutes of them, so an idle chamber lets the chest's nutrients rot, which the next delivery does not clear.

## Bootstrap

Put 10 nutrients into JP1 by hand (native: they make ${ms ? ms.bootstrap.crafts : 'about 14'} crafts); the standing jellystems are ripe, the first jelly and seeds come within a minute, and the seeds go round the loop by themselves.

## Open numbers

- The plant cells the tower can use in the save depend on where the natural jellystems stand and what the other blueprints put near it; the figures above are for the planted grid.
- The jelly provider cap is ${JELLY_CAP}, not the brief's 95 (measured above); the two jelly requesters of brief 4 must ask for at most 100 each, not 262 and 119.
- One chamber at duty ${n(z.duty, 2)}: the chamber could take ${n(z.craftsPerMinuteMax / z.requiredCraftsPerMinute, 1)} times the target before a second one is needed.
- Robots in the test are 100 in the one roboport at (173, 68); charging and the real save's other roboports are not modelled.

## Files

\`blueprint.txt\` the string, \`manifest.json\` the design, ports, sizing and candidateSha256, \`ports.json\` the ports with world tiles, \`footprint.json\`, \`static-audit.json\` (${audit.checksTotal} checks${audit.passed ? ', all passed' : ', NOT all passed'}), \`native-report.json\` and \`native-status.json\` (only for a passing run of this exact string). Generator \`scripts/agri-supplies/rev6/03-jellynut-processing/generate.mjs\` (pinned data \`prototypes.json\` from \`pin-prototypes.mjs\`); native run \`node scripts/agri-supplies/rev6/03-jellynut-processing/native.mjs\` (headless, a private profile, about a minute); test \`tests/agri-rev6-03-jellynut-processing.test.mjs\`.
`;
}
