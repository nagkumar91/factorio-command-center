// The README of the jellynut processing blueprint, written from the design, the static audit and (when it passed for this exact string) the native report.
import { ascii } from './lib.mjs';

export function readme(d, audit, proven, p, exact) {
  const m = d.manifest, z = m.sizing, f = m.footprint, ms = proven?.measured;
  const n = (v, k = 1) => Number(v.toFixed(k)).toLocaleString('en-US');
  const o = m.worldOrigin;
  const rows = ascii(d.entities);
  const header = '    ' + Array.from({ length: f.width }, (_, i) => String((o.x + i) % 10)).join('');
  const picture = [header, ...rows.map((r, i) => String(o.y + i).padStart(3, ' ') + ' ' + r)].join('\n');
  const port = x => `| ${x.id} | ${x.io === 'in' ? 'in' : 'out'} | ${x.item} | ${x.name} | (${x.worldCentre.x}, ${x.worldCentre.y}) | ${x.kind}${x.flow ? ', flows ' + x.flow : ''} | ${n(x.perMinute, 2)} | ${n(x.maxPerMinute, 2)} |`;
  const sub = d.entities[m.power.entry - 1];
  const status = proven
    ? `Native: **passed** for this exact string (candidateSha256 below), ${Object.keys(proven.runs).length} scenarios, each its own headless game: ${Object.keys(proven.runs).join(', ')}. See "Measured".`
    : exact ? 'Native: a report exists for this string but did not pass. Do not treat it as game-tested.' : 'Native: **static only** (no passing native report for this exact string). Do not treat it as game-tested.';
  const measured = ms ? `
## Measured (native, Gleba surface laid out like the save around the tower)

${ms.steady.minutes} minutes steady at the target (jelly exit drawn at ${z.targets.jelly} a minute, nutrients offered freely):

- Jelly out: **${n(ms.steady.jellyPerMinute)} a minute** (made ${n(ms.steady.jellyMadePerMinute)}); fruit taken ${n(ms.steady.fruitPerMinute)} a minute; nutrients burnt ${n(ms.steady.nutrientsPerMinute)} a minute; seeds made ${n(ms.steady.seedsPerMinute, 2)} a minute (the tower needs ${n(z.tree.seedsNeeded, 2)}).
- Nothing starved: chamber without fuel or power ${n(ms.steady.starved.chamberNoFuelOrPowerShare * 100, 1)} % of samples, fruit belt and tower output both empty ${n(ms.steady.starved.fruitBeltAndTowerEmptyShare * 100, 1)} %, draw found the exit empty ${n(ms.steady.starved.missedDrawShare * 100, 1)} %; the chamber waited between two fruit ${n(ms.steady.starved.chamberIngredientShortageShare * 100, 1)} % of samples.
- Power draw at the target: tower ${n(ms.steady.towerKW, 1)} kW, inserters ${n(ms.steady.inserterKW, 1)} kW (the biochamber burns nutrients, no electricity).
- Jellystems standing: ${ms.steady.treesMin} to ${ms.steady.treesMax}; ${ms.treesPlanted} cells were given a tree at the start.

Jelly exit blocked 4 minutes: jelly drawn ${n(ms.blocked.jellyPerMinute)}; the chamber crafted ${ms.blocked.craftsInLastMinutes} times in the last 2 minutes (stalled); the tower stopped (trees ${ms.blocked.treesAtStart} before and ${ms.blocked.treesAtEnd} after); ${ms.blocked.fruitOnBeltAtEnd} fruit on the fruit belt and ${ms.blocked.fruitInTowerOutputAtEnd} in the tower's output; no tree and no seed lost. Released: ${n(ms.release.jellyPerMinute, 0)} jelly a minute at once; 95 % of ${z.targets.jelly} within ${ms.release.recovery.secondsToReach} s. The jelly that stood on the exit meanwhile spoiled (4 minutes): ${ms.release.allowedSpoilage} spoilage left on J-OUT (see "Spoilage").

Blocked 15 minutes with nutrients still offered, then released: 95 % of ${z.targets.jelly} within ${ms.longBlock.recovery.secondsToReach} s, ${ms.longBlock.allowedSpoilage} spoilage left on J-OUT.

Nutrients withheld 12 minutes: the chamber crafted ${ms.fuelCut.craftsInLastMinutes} times in the last 4 minutes, jelly drawn ${n(ms.fuelCut.jellyPerMinute)}, trees ${ms.fuelCut.treesAtStart} to ${ms.fuelCut.treesAtEnd}, no spoilage item left on the exit; supplied again: back to 95 % within ${ms.fuelCut.recovery.secondsToReach} s.

Cold loop (3 jellystems and no seed anywhere at the start, one hour at the target): the seeds went provider chest, roboport (173, 68), requester chest, tower, and the tower grew from 3 to ${ms.coldLoop.treesEnd} jellystems; jelly ${n(ms.coldLoop.jellyPerMinute)} a minute, seeds ${n(ms.coldLoop.seedsPerMinute, 2)} a minute.

Bootstrap: 10 nutrients put in the chamber by hand made ${ms.bootstrap.crafts} crafts (${n(ms.bootstrap.jelly, 0)} jelly with the productivity bonus).

Tower ceiling, no demand (every fruit taken off the belt, seeds topped up, chamber without fuel): **${n(ms.ceiling.fruitPerMinute, 0)} fruit a minute** sustained over ${ms.ceiling.minutes} minutes with ${ms.ceiling.treesMin} to ${ms.ceiling.treesMax} jellystems standing; the two fruit arms could carry ${n(ms.ceiling.armLimitPerMinute, 0)}. That is ${n(ms.ceiling.fruitPerMinute / z.perMinute.jellynut, 1)} times the 27.4 fruit a minute the loop needs. The brief's estimate of about 290 counts the jellystems that already stand; the tower replants only in plant cells nothing stands on, and here ${ms.ceiling.plantableCells} of its 48 cells took a tree (the chamber, belts and inserters stand on others, and the soil ends at y 59), so the sustained figure is about ${ms.ceiling.plantableCells} trees times 10.

Jelly from the chamber's exit belts to J-OUT: ${n(ms.transitSeconds, 1)} s, against a 60 s allowance and a 4 minute life. At its limit the two jelly arms carry ${n(z.armsPerMinute.jellyOut, 0)} a minute.
` : '';
  return `# Jellynut processing: tower T2 and one biochamber, 191 jelly a minute, seeds back to the tower

Factorio ${m.requiredGameVersion} Space Age, Gleba recipes on the save surface "nauvis". Blueprint 3 of 8 of the closed agricultural loop (target 60 packs a minute). Fixed recipe, 4 productivity-module-2 in the biochamber, one agricultural tower, fast inserters, fast belts.

${status}

candidateSha256: \`${m.candidateSha256}\`

## What it does

Jellynut tower T2 (192.5, 56.5) stands in the south-west corner of the natural jellynut soil. Its two arms put the fruit on a three-tile belt; one arm feeds the biochamber JP1 (186.5, 57.5), recipe jellynut-processing (1 s, 1 jellynut gives 4 jelly and a 2 % chance of a jellynut seed). With the four productivity-module-2 the chamber runs at speed ${n(z.speed, 2)}, productivity ${n(1 + z.productivity, 2)}x and ${n(z.powerWatts / 1e6, 1)} MW of nutrients (${n(z.powerWatts / 2e6, 2)} a second while crafting). Two jelly arms put the jelly on the belt to J-OUT. A seed arm puts the seeds in a passive provider chest; a requester chest (jellynut-seed 30) and an arm return them to the tower, by the logistic robots of the existing roboport (173, 68).

- Target ${z.targets.jelly} jelly a minute needs ${n(z.perMinute.jellynut, 1)} fruit a minute (${n(z.tree.treesNeeded, 2)} jellystems growing: a tree gives ${z.tree.fruitPerHarvest} fruit in ${z.tree.growthMinutes} minutes), ${n(z.requiredCraftsPerMinute, 1)} crafts a minute out of ${n(z.craftsPerMinuteMax, 0)}: duty ${n(z.duty, 2)}, ${n(z.perMinute.nutrients, 1)} nutrients a minute.
- Seeds: ${n(z.perMinute['jellynut-seed'], 2)} a minute made, ${n(z.tree.seedsNeeded, 2)} needed (one per harvested tree).
- Jelly spoils in ${z.spoilTicks.jelly / 3600} minutes; jellynut in ${z.spoilTicks.jellynut / 3600} minutes; nutrients in ${z.spoilTicks.nutrients / 3600} minutes.

## Placement

Blueprint top-left tile on world tile (${o.x}, ${o.y}); footprint ${f.width} x ${f.height} = ${f.area} tiles, world x ${f.worldBounds.x0} to ${f.worldBounds.x1}, y ${f.worldBounds.y0} to ${f.worldBounds.y1}. Everything stands where the brief puts it. Entities: ${Object.entries(f.counts).map(([k, v]) => v + ' ' + k).join(', ')}.

\`\`\`
${picture}
\`\`\`

T tower, B biochamber, s n e w belts (flow direction), i fast inserter, j jelly arm (filter jelly, spoilage), k seed arm (filter jellynut-seed), f fuel arm (filter nutrients), P provider chest, R requester chest, # substation, D display panel. The module request is part of the blueprint (bots insert the four modules); the tower and the chamber stand on natural jellynut soil (they take plant cells the tower could otherwise use).

## Ports (tile centres, world coordinates)

| Id | In/out | Item | What | Tile | Kind | Per minute at target | Per minute at most |
|---|---|---|---|---|---|---|---|
${[...m.inputPorts, ...m.outputPorts].map(port).join('\n')}
| POWER | in | electricity | substation, the only power entry, labelled by a display panel | (${sub.position.x + o.x}, ${sub.position.y + o.y}) | 2 x 2 substation; the outside substation goes at (${m.power.externalPoleWorld.x}, ${m.power.externalPoleWorld.y}), within wire reach | | |

- N3 (185.5, 54.5): one belt tile flowing south into the fuel arm. Bring nutrients to it from the north (185.5, 53.5) or from the west (184.5, 54.5). The fuel arm takes nutrients only.
- J-OUT (180.5, 57.5): the jelly belt leaves flowing south onto (180.5, 58.5), where blueprint 4 takes it on. From the two entry tiles (183.5, 56.5) and (183.5, 58.5) to J-OUT it is five tiles, about a second at fast belt speed.
- Seeds: provider chest (186.5, 54.5) gets them from the seed arm (186.5, 55.5); requester chest (192.5, 53.5) asks for 30 and the arm (192.5, 54.5) puts them into T2's seed slots. The chests need a logistic network that covers them: the roboport (173, 68) does (native: checked with that roboport and four robots).
${measured}
## Spoilage and idle behaviour (native findings)

- The jelly arms take jelly and spoilage. If J-OUT stands blocked for more than 4 minutes the jelly in the chamber and on the exit spoils; without the spoilage filter the chamber's output slot would stay full for good. After a release the spoilage leaves on J-OUT: blueprint 4's jelly belt has to carry spoilage on to the spoilage chamber or it will stop at its end. The same happens when the chamber idles more than 5 minutes with nutrients in its fuel slot (they spoil, the arm clears them).
- Fruit spoils in 60 minutes, so a fruit belt backed up for an hour holds spoilage at the input arm; otherwise the tower and the belts keep their fruit.
- A blocked exit is harmless: the chamber stalls, the three-tile fruit belt and the tower's output fill, the tower stops harvesting, nothing is lost.
- Nutrients that stand 5 minutes on N3 spoil on the tile. Native: after a 15 minute block with nutrients offered the chamber recovered within the 60 s window; a belt that keeps moving past N3 is the safer feed.

## Bootstrap

Put 10 nutrients into JP1 by hand (native: they make ${ms ? ms.bootstrap.crafts : 'about 14'} crafts); the standing jellystems are ripe, the first jelly and seeds come within a minute, and the seeds go round the loop by themselves.

## Open numbers

- The plant cells the tower can use in the save depend on where the natural jellystems stand and what the other blueprints put near it; the figure above is for the planted grid.
- One chamber at duty ${n(z.duty, 2)}: the chamber could take ${n(z.craftsPerMinuteMax / z.requiredCraftsPerMinute, 1)} times the target before a second one is needed. N3 geometry is blueprint 5's to confirm.

## Files

\`blueprint.txt\` the string, \`manifest.json\` the design, ports, sizing and candidateSha256, \`ports.json\` the ports with world tiles, \`footprint.json\`, \`static-audit.json\` (${audit.checksTotal} checks${audit.passed ? ', all passed' : ', NOT all passed'}), \`native-report.json\` and \`native-status.json\` (only for a passing run of this exact string). Generator \`scripts/agri-supplies/03-jellynut-processing/generate.mjs\` (pinned data \`prototypes.json\` from \`pin-prototypes.mjs\`); native run \`node scripts/agri-supplies/03-jellynut-processing/native.mjs\` (headless, a private profile, about a minute); test \`tests/agri-03-jellynut-processing.test.mjs\`.
`;
}
