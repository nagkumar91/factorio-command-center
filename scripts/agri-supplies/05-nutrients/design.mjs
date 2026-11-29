// Layout of the nutrients blueprint of the agricultural loop (brief 5): one biochamber turns bioflux into nutrients, a one-lane turbo-belt trunk
// carries them to every consumer, and a spoilage sink sits at the trunk tail. A pure function of the pinned prototypes.
//
// Everything is laid out in WORLD tiles of the save surface (x east, y south; the brief's cleared area x165-195, y50-72, the Egg Cell north gate at
// tile (179,74)) and then shifted so the footprint's top-left tile is (0,0) in the blueprint. The manifest keeps both frames.
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES } from './lib.mjs';

export const MODULE = 'productivity-module-2', MODULES = 4;
// Per minute, from the briefs (consumer table of the master plan): fuel of the chambers fed from the trunk and the nutrients the egg cell takes
// at its north gate (6 egg chambers 134 each, 3 pack chambers 32.6 each).
export const CONSUMERS = { N1: 24.2, N2: 24.2, N3: 19.4, N4: 46.5, N5: 21, 'N-GATE': 902 };
export const ARM_PER_SECOND = 2.31;            // swings a second of a fast or bulk inserter (rotation 0.04): the published chest-to-chest figure
export const BULK_ITEMS_PER_SWING = 2;         // measured native (probe in the README): a bulk inserter without capacity research carries 2 a swing
export const SPOILAGE_SLOTS = 48;
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const DIR_NAME = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' };

// The arithmetic behind every figure, from the pinned recipe, chamber and module.
export function sizing(p) {
  const r = p.recipes['nutrients-from-bioflux'], b = p.entities.biochamber, mod = p.items[MODULE].effect, t = r.energy_required;
  assert.equal(b.module_slots, MODULES);
  const speed = b.crafting_speed * (1 + MODULES * mod.speed), productivity = b.effect_receiver.base_effect.productivity + MODULES * mod.productivity;
  const nutrientsPerCraft = r.results[0].amount * (1 + productivity), biofluxPerCraft = r.ingredients[0].amount;
  const craftSeconds = t / speed, craftsPerMinuteMax = 60 / craftSeconds;
  const burnPerSecond = watts(b.energy_usage) * (1 + MODULES * mod.consumption) / joules(p.items.nutrients.fuel_value);
  const fuelPerCraft = burnPerSecond * craftSeconds;
  const sum = Object.values(CONSUMERS).reduce((a, v) => a + v, 0);
  // The chamber's own fuel closes the loop: crafts * (made - fuel per craft) = what the others take.
  const crafts = sum / (nutrientsPerCraft - fuelPerCraft), own = crafts * fuelPerCraft, gross = crafts * nutrientsPerCraft;
  const lane = p.entities['turbo-transport-belt'].speed * 8 * 60 / 2;
  return {
    recipe: 'nutrients-from-bioflux', recipeSeconds: t, speed, baseProductivity: b.effect_receiver.base_effect.productivity, moduleProductivity: mod.productivity, productivity, moduleSpeed: mod.speed, moduleConsumption: mod.consumption,
    nutrientsPerCraft, biofluxPerCraft, craftSeconds, craftsPerMinuteMax, burnPerSecond, fuelPerCraft,
    consumers: { ...CONSUMERS, NC: own }, consumersPerMinute: sum + own, requiredCraftsPerMinute: crafts, utilization: crafts / craftsPerMinuteMax,
    perMinute: { bioflux: crafts * biofluxPerCraft, nutrients: gross, ownFuel: own, gate: CONSUMERS['N-GATE'] },
    maxPerMinute: { bioflux: craftsPerMinuteMax * biofluxPerCraft, nutrients: craftsPerMinuteMax * nutrientsPerCraft },
    beltLanePerMinute: lane * 60, beltSpeedTilesPerSecond: p.entities['turbo-transport-belt'].speed * 60,
    inserterPerMinute: { fast: ARM_PER_SECOND * 60, bulk: ARM_PER_SECOND * BULK_ITEMS_PER_SWING * 60 },
  };
}

// Tiles other blueprints of the loop stand on, as the briefs state them (world tiles). Nothing in this blueprint may use one.
const rect = (x0, y0, x1, y1) => { const out = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([x, y]); return out; };
export const FOREIGN = [
  ['brief 1 fruit belt and tower inserters', [...rect(165, 55, 165, 61), [164, 55], [164, 57]]],
  ['brief 2 yumako chambers YP1, YP2', [...rect(167, 56, 169, 58), ...rect(167, 60, 169, 62)]],
  ['brief 2 inserters and seed chests', [[166, 57], [166, 61], ...rect(170, 56, 170, 58), ...rect(170, 60, 170, 62), [169, 55], [169, 54], [169, 63], [169, 64], [167, 55], [167, 63]]],
  ['brief 2 and 4 mash belts and inserters', [...rect(171, 56, 171, 58), ...rect(171, 60, 171, 62), [172, 57], [173, 57], [174, 57], [174, 58], [174, 59], [174, 60], [174, 61], [172, 61], [173, 61], [175, 57], [175, 61]]],
  ['brief 4 bioflux chambers BF1, BF2', [...rect(176, 56, 178, 58), ...rect(176, 60, 178, 62)]],
  ['brief 4 inserters BF1 to NC, BF2 out, jelly', [[176, 55], [177, 55], [177, 63], [179, 57], [179, 61]]],
  ['brief 4 and 3 jelly belts', [...rect(180, 57, 180, 61), [181, 57], [182, 57], [183, 57], [183, 56], [183, 58]]],
  ['brief 7 bioflux belt', rect(177, 64, 177, 73)],
  ['brief 3 jellynut chamber JP1, tower inserters, seeds', [...rect(185, 56, 187, 58), [184, 56], [184, 58], [185, 55], [186, 55], [186, 54], [188, 57], ...rect(189, 55, 189, 57), [190, 55], [190, 57], ...rect(191, 55, 193, 57), [192, 53], [192, 54]]],
  ['existing roboport (173,68)', rect(171, 66, 175, 70)],
  ['brief 6 egg cell yard and its wall ring (the north gate tile (179,74) excepted)', rect(170, 74, 194, 98).filter(([x, y]) => !(x === 179 && y === 74))],
];

export function design(p, options = {}) {
  const z = sizing(p);
  const L = new Layout(), roles = new Map(), routes = [];
  const at = (x, y) => L.grid.get(x + ',' + y);
  const route = (inserter, label, extra) => routes.push({ inserter: inserter.entity_number, label, ...extra });
  const num = e => e.entity_number;
  // ---- the nutrient chamber: bioflux in on its south face (brief 4's two inserters), nutrients out on the north, east and west faces ----
  const nc = L.add('biochamber', 176, 52, { recipe: 'nutrients-from-bioflux', items: [{ id: { name: MODULE }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: 4, stack })) } }] });
  roles.set(nc.entity_number, 'nutrients');
  // ---- trunk start: three bulk inserters on the north face drop on a belt along y=50 (east, then south at x=180); two more on the east face drop on x=180 ----
  const north = [176, 177, 178].map(x => L.inserter('bulk-inserter', x, 51, S));
  const belt50 = L.run([[176, 50], [180, 50]], S);
  north.forEach((a, i) => route(a, 'nutrient chamber -> trunk (north face)', { sourceEntity: num(nc), destBelts: [num(belt50[i])] }));
  const SPOIL_FILTER = { name: 'spoilage', quality: 'normal', comparator: '=' };   // the filter of the tail sink splitter
  const split3 = L.splitter(180, 51, S); // left (east) output: the N3 branch, right (west) output: the trunk
  const trunkA = L.run([[180, 52], [180, 55], [181, 55]], S);                      // (180,52..54) south, (180,55) east, (181,55) south
  const ugIn = L.underground(181, 56, S, 'input'), ugOut = L.underground(181, 58, S, 'output'); // the tunnel under the jelly belt of brief 4 on y=57
  const trunkB = L.run([[181, 59], [181, 64]], W);                                  // (181,59..63) south, (181,64) turns west
  const split2 = L.splitter(180, 64, W); // right (north) output: the trunk, left (south) output: the N2 branch
  const trunk64 = L.belt(179, 64, W);
  const trunkC = L.run([[178, 64], [178, 71], [179, 71]], S);                       // (178,64..70) south, (178,71) east, (179,71) south
  const sink = L.splitter(179, 72, S, { output_priority: 'left', filter: SPOIL_FILTER }); // spoilage only, to the east output
  const gateRun = L.run([[179, 73], [179, 74]], S);
  const gate = gateRun.at(-1);
  const eastIn = [53, 54].map(y => L.inserter('bulk-inserter', 179, y, W));
  eastIn.forEach((a, i) => route(a, 'nutrient chamber -> trunk (east face)', { sourceEntity: num(nc), destBelts: [num(trunkA[1 + i])] }));
  const own = L.inserter('fast-inserter', 179, 52, E);
  route(own, 'trunk -> nutrient chamber (its own fuel)', { sourceBelts: [num(trunkA[0])], destEntity: num(nc) });
  // ---- east branch to N3: (181,52) east to (185,52), south to (185,54) ----
  const east = L.run([[181, 52], [185, 52], [185, 54]], S);
  const n3 = east.at(-1);
  // ---- west branch to N1: a fast inserter on the west face, belt west along y=53, then south to (167,54) ----
  const westArm = L.inserter('fast-inserter', 175, 53, E);
  const west = L.run([[174, 53], [167, 53], [167, 54]], S);
  const n1 = west.at(-1);
  route(westArm, 'nutrient chamber -> west branch (N1)', { sourceEntity: num(nc), destBelts: [num(west[0])] });
  // ---- N2 branch: out of the lower output of the west-facing splitter, under the trunk and brief 7's bioflux belt, then west along y=65 ----
  const n2in = L.underground(179, 65, W, 'input'), n2out = L.underground(176, 65, W, 'output');
  const n2run = L.run([[175, 65], [167, 65], [167, 64]], N);
  const n2 = n2run.at(-1);
  // ---- N4 and N5: fuel inserters of BF1 (straight from the nutrient chamber) and BF2 (from the trunk's corner tile) ----
  const n4 = L.inserter('fast-inserter', 178, 55, N);
  route(n4, 'nutrient chamber -> BF1 (fuel, N4)', { sourceEntity: num(nc), external: { drop: { x: 178, y: 56 }, label: 'BF1 (brief 4)' } });
  const n5 = L.inserter('fast-inserter', 178, 63, S);
  route(n5, 'trunk -> BF2 (fuel, N5)', { sourceBelts: [num(at(178, 64))], external: { drop: { x: 178, y: 62 }, label: 'BF2 (brief 4)' } });
  // ---- the dead ends' own spoilage sinks: a filtered inserter and a passive provider chest at each belt end (N1, N2, N3), so a consumer that stops for more than the
  // nutrients' 5 minutes cannot leave its fuel tile clogged with spoilage ----
  const endSink = (end, x, label) => { const arm = L.inserter('fast-inserter', x, end.tile.y, E, filters(['spoilage'])), box = L.add('passive-provider-chest', x - 1, end.tile.y); route(arm, label, { sourceBelts: [num(end)], destEntity: num(box), filters: ['spoilage'] }); return box; };
  const chest1 = endSink(n1, 166, 'N1 belt end -> spoilage chest (spoilage only)');
  const chest2 = endSink(n2, 166, 'N2 belt end -> spoilage chest (spoilage only)');
  const chest3 = endSink(n3, 184, 'N3 belt end -> spoilage chest (spoilage only)');
  // ---- spoilage sink: the splitter's east output runs two tiles east to a filter inserter and a passive provider chest ----
  const sinkRun = L.run([[180, 73], [181, 73]], E);
  const chest = L.add('passive-provider-chest', 183, 73);
  const sinkArm = L.inserter('fast-inserter', 182, 73, W, filters(['spoilage']));
  route(sinkArm, 'trunk tail -> spoilage chest (spoilage only)', { sourceBelts: [num(sinkRun[1])], destEntity: num(chest), filters: ['spoilage'] });
  // ---- power: four substations joined by wires (A-B, A-C, C-D); the first is the entry ----
  const subA = L.add('substation', 181, 53), subB = L.add('substation', 182, 66), subC = L.add('substation', 172, 54), subD = L.add('substation', 168, 66);
  // ---- panels ----
  const fig = v => Number(v.toFixed(1));
  const portDefs = [
    { id: 'IN-BF1', direction: 'in', item: 'bioflux', kind: 'bioflux inserters from BF1 into the south face of the chamber', entity: nc, tile: [176, 55], world: [[176, 55], [177, 55]], perMinute: fig(z.perMinute.bioflux), maxPerMinute: fig(z.maxPerMinute.bioflux), panelAt: [175, 55], text: `IN: bioflux ${fig(z.perMinute.bioflux)}/min (BF1)` },
    { id: 'N1', direction: 'out', item: 'nutrients', kind: 'belt end', side: 'south', entity: n1, perMinute: CONSUMERS.N1, maxPerMinute: fig(z.inserterPerMinute.fast), panelAt: [166, 53], text: `OUT N1: nutrients ${CONSUMERS.N1}/min` },
    { id: 'N2', direction: 'out', item: 'nutrients', kind: 'belt end', side: 'north', entity: n2, perMinute: CONSUMERS.N2, maxPerMinute: fig(z.inserterPerMinute.fast), panelAt: [166, 65], text: `OUT N2: nutrients ${CONSUMERS.N2}/min` },
    { id: 'N3', direction: 'out', item: 'nutrients', kind: 'belt end', side: 'south', entity: n3, perMinute: CONSUMERS.N3, maxPerMinute: fig(z.inserterPerMinute.fast), panelAt: [186, 53], text: `OUT N3: nutrients ${CONSUMERS.N3}/min` },
    { id: 'N4', direction: 'out', item: 'nutrients', kind: 'inserter into BF1', entity: n4, perMinute: CONSUMERS.N4, maxPerMinute: fig(z.inserterPerMinute.fast), panelAt: [179, 55], text: `OUT N4: nutrients ${CONSUMERS.N4}/min (BF1)` },
    { id: 'N5', direction: 'out', item: 'nutrients', kind: 'inserter into BF2', entity: n5, perMinute: CONSUMERS.N5, maxPerMinute: fig(z.inserterPerMinute.fast), panelAt: [179, 63], text: `OUT N5: nutrients ${CONSUMERS.N5}/min (BF2)` },
    { id: 'N-GATE', direction: 'out', item: 'nutrients', kind: 'belt end', side: 'south', entity: gate, perMinute: CONSUMERS['N-GATE'], maxPerMinute: fig(z.beltLanePerMinute), panelAt: [181, 72], text: `OUT N-GATE: nutrients ${CONSUMERS['N-GATE']}/min (${fig(CONSUMERS['N-GATE'] / 60)}/s)` },
    { id: 'SPOIL', direction: 'out', item: 'spoilage', kind: 'chest', entity: chest, perMinute: 0, maxPerMinute: SPOILAGE_SLOTS * p.items.spoilage.stack_size, panelAt: [184, 73], text: 'OUT: spoilage chest (48 slots)' },
    { id: 'SPOIL-N1', direction: 'out', item: 'spoilage', kind: 'chest', entity: chest1, perMinute: 0, maxPerMinute: SPOILAGE_SLOTS * p.items.spoilage.stack_size, panelAt: [165, 53], text: 'OUT: spoilage chest N1' },
    { id: 'SPOIL-N2', direction: 'out', item: 'spoilage', kind: 'chest', entity: chest2, perMinute: 0, maxPerMinute: SPOILAGE_SLOTS * p.items.spoilage.stack_size, panelAt: [165, 65], text: 'OUT: spoilage chest N2' },
    { id: 'SPOIL-N3', direction: 'out', item: 'spoilage', kind: 'chest', entity: chest3, perMinute: 0, maxPerMinute: SPOILAGE_SLOTS * p.items.spoilage.stack_size, panelAt: [183, 53], text: 'OUT: spoilage chest N3' },
  ];
  const ports = portDefs.map(d => ({ ...d, panel: L.panel(d.panelAt[0], d.panelAt[1], d.text, d.item) }));
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(184, 53, powerLabel, 'substation');
  const d = {
    id: '05-nutrients', layout: L, label: 'Agri 5 nutrients | 1 biochamber (4 prod-2) | 1,059 nutrients a minute on one turbo lane, spoilage sink',
    description: `Factorio ${p.gameVersion} Space Age, save surface "nauvis", Gleba loop. One biochamber with 4 productivity-module-2 turns bioflux into nutrients; a one-lane turbo belt carries them to the fuel inserters of the other chambers (N1 to N5) and to the Egg Cell north gate (N-GATE); spoilage leaves through a filtered sink into a passive provider chest. Fixed recipe. Spoilage leaves through filtered sinks. Connect power to the labelled substation. See the README for ports and rates.`,
    icons: ['nutrients', 'biochamber', 'bioflux', 'turbo-transport-belt'], roles, routes, ports,
    power: { entry: subA, others: [subB, subC, subD], wires: [[subA, subB], [subA, subC], [subC, subD]], panel: powerPanel, label: powerLabel, externalPole: { x: 190, y: 64 } },
    products: ['nutrients', 'spoilage'], recipes: ['nutrients-from-bioflux', 'bioflux', MODULE],
    footprintIncludes: 'all entities, panels, substations, belts and the chest; the surrounding chambers, belts and inserters of the other blueprints are not part of it',
    intendedUse: 'nutrients from bioflux, one turbo-belt trunk to every consumer and the Egg Cell gate, spoilage sink at the tail',
    targets: { nutrients: fig(z.perMinute.nutrients) },
    equipment: { machines: ['biochamber'], modules: { [MODULE]: MODULES }, inserters: ['bulk-inserter', 'fast-inserter'], transport: 'turbo-transport-belt', power: 'substation', beacons: 0, quality: 'normal' },
    sizing: z,
    belts: { trunkStart: belt50[0], splitters: { n3: split3, n2: split2, sink }, tunnels: [[ugIn, ugOut], [n2in, n2out]] },
    sinkStart: sinkRun[0], sinkEnd: sinkRun[1], heads: [belt50[0], west[0]],
    trunkBelts: [...belt50, ...trunkA, ugIn, ugOut, ...trunkB, trunk64, ...trunkC, ...gateRun].filter(e => e.name !== 'turbo-splitter'), tailBelts: [...gateRun],
  };
  return assemble(d, p, options);
}

function assemble(d, p, options) {
  assert(/^2\.1\.\d+$/.test(p.gameVersion));
  const L = d.layout, b = L.bounds(), dx = -b.x0, dy = -b.y0;
  // Blueprint frame: every position shifted so the footprint's top-left tile is (0,0). Panels are one tile and stay inside, so the envelope equals the tile bounds.
  const entities = L.entities.map(e => ({ ...e, position: { x: e.position.x + dx, y: e.position.y + dy } }));
  for (const e of entities) { if (e.name === 'turbo-splitter') { /* position already the splitter's centre */ } }
  const wires = d.power.wires.map(([a, c]) => [a.entity_number, 5, c.entity_number, 5]);
  const blueprint = { blueprint: { item: 'blueprint', label: d.label, description: d.description, version: blueprintVersion(p.gameVersion), icons: d.icons.map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities, wires } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(entities, p);
  assert.deepEqual([env.bounds.left, env.bounds.top], [0, 0]);
  assert.deepEqual([env.width, env.height], [b.width, b.height]);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: d.footprintIncludes, counts, entities: entities.length };
  const tech = technologyClosure(p, d.products.filter(x => p.recipes[x]), [...new Set(entities.map(e => e.name))].concat(d.recipes));
  const world = e => ({ x: e.tile.x, y: e.tile.y }), rel = e => ({ x: e.tile.x + dx, y: e.tile.y + dy });
  const portInfo = port => ({ id: port.id, direction: port.direction, item: port.item, kind: port.kind, ...(port.side ? { side: port.side, flow: port.side } : {}), entity: port.entity.entity_number, tile: rel(port.entity), worldTile: world(port.entity), worldCentre: { x: port.entity.tile.x + 0.5, y: port.entity.tile.y + 0.5 }, ...(port.world ? { worldTiles: port.world.map(([x, y]) => ({ x, y })), tiles: port.world.map(([x, y]) => ({ x: x + dx, y: y + dy })) } : {}), panel: port.panel.entity_number, label: port.panel.text, perMinute: port.perMinute, maxPerMinute: port.maxPerMinute });
  const all = d.ports.map(portInfo);
  const power = { entry: d.power.entry.entity_number, others: d.power.others.map(e => e.entity_number), panel: d.power.panel.entity_number, label: d.power.label, externalPole: { x: d.power.externalPole.x + dx, y: d.power.externalPole.y + dy }, externalPoleWorld: d.power.externalPole, poles: [d.power.entry, ...d.power.others].map(e => e.entity_number), wires: d.power.wires.map(([a, c]) => [a.entity_number, c.entity_number]) };
  const machines = L.entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number) || e.recipe, tile: rel(e), worldTile: world(e), direction: e.direction || 0, modules: { [MODULE]: MODULES } }));
  const manifest = {
    schema: 1, id: d.id, revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint,
    placement: { frame: 'blueprint tile (x, y) is world tile (x + worldOrigin.x, y + worldOrigin.y); a tile (x, y) has its centre at (x + 0.5, y + 0.5)', worldOrigin: { x: b.x0, y: b.y0 }, surface: 'nauvis', clearedArea: 'x165-195, y50-72' },
    trunkBelts: d.trunkBelts.map(e => e.entity_number), tailBelts: d.tailBelts.map(e => e.entity_number),
    sinkStart: d.sinkStart.entity_number, sinkEnd: d.sinkEnd.entity_number, headTiles: d.heads.map(h => ({ entity: h.entity_number, tile: rel(h) })),
    inputPorts: all.filter(x => x.direction === 'in'), outputPorts: all.filter(x => x.direction === 'out'), power, machines, roles: Object.fromEntries(d.roles), routes: d.routes.map(r => r.external ? { ...r, external: { label: r.external.label, worldDrop: r.external.drop, drop: { x: r.external.drop.x + dx, y: r.external.drop.y + dy } } } : r),
    wires, technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing,
    splitters: { n3: d.belts.splitters.n3.entity_number, n2: d.belts.splitters.n2.entity_number, sink: d.belts.splitters.sink.entity_number },
    tunnels: d.belts.tunnels.map(([a, c]) => [a.entity_number, c.entity_number]),
    foreignTiles: FOREIGN.map(([label, tiles]) => ({ label, tiles: tiles.length })),
    testFixtures: { description: 'Stand-ins the native test adds around the blueprint (never part of the string): the two brief-4 bioflux chambers, their inserters to the chamber and the bioflux drain belt, the consumers as drains on the belt-end tiles.', bf1: { x: 176 + dx, y: 56 + dy }, bf2: { x: 176 + dx, y: 60 + dy }, bf1Inserters: [{ x: 176 + dx, y: 55 + dy }, { x: 177 + dx, y: 55 + dy }], bf2Inserter: { x: 177 + dx, y: 63 + dy }, bioDrain: { x: 177 + dx, y: 64 + dy } },
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, worldOrigin: { x: b.x0, y: b.y0 }, inputs: manifest.inputPorts, outputs: manifest.outputPorts, power }, tech, layout: L, d, dx, dy, world: p };
}
