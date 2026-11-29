// Layout of the agricultural pack line: bioflux belt in from the north, bioflux inserters into the three pack chambers of the Egg Cell, packs taken
// out of those chambers onto one collector belt, a collector gate in the east wall, an inserter and one passive provider chest outside the wall, and
// a lamp that lights when the chest is 80% full. A pure function of the pinned prototypes.
//
// The three pack chambers (P-A, P-B, P-C) belong to the egg cell blueprint and are NOT in this blueprint; they are the stand-ins the ports meet.
// Site (world tiles, x east, y south): the blueprint's tile (0,0) is world tile (177,64), the belt tile B-OUT of the bioflux chambers.
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, distance } from './lib.mjs';

export const ORIGIN = { x: 177, y: 64 };
export const SITE = 'Factorio 2.1.25 Space Age, save surface nauvis (every surface condition stripped)';
export const TARGET_PACKS = 60;
export const ALARM_SHARE = 0.8;
export const SIDE = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const DIR_NAME = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' };
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
// Pack chamber of the egg cell: a biochamber with four productivity module 2 (the brief's "chamber"): 1.74x output, speed 1.2.
export const CHAMBER = { modules: 4, module: 'productivity-module-2' };
// Spoilage may leave on the pack arms (a pack spoils in 60 minutes; see the README).
export const PACK_ARM_FILTER = ['agricultural-science-pack', 'spoilage'];
export const FEED_ARM_FILTER = ['bioflux'];
// World tile of each pack chamber's top-left tile (3 x 3), from the egg cell brief: centres (181.5,84.5), (189.5,84.5), (181.5,92.5).
export const PACK_CHAMBERS = [{ id: 'P-A', world: { x: 180, y: 83 } }, { id: 'P-B', world: { x: 188, y: 83 } }, { id: 'P-C', world: { x: 180, y: 91 } }];
// The six egg chambers of the egg cell (centres, world tiles): idle obstacles beside the blueprint in the native test.
export const EGG_CHAMBERS = [[177.5, 80.5], [177.5, 84.5], [185.5, 80.5], [185.5, 84.5], [177.5, 88.5], [177.5, 92.5]];
// What the egg cell brief places inside and around the yard; this blueprint must stay off every one of these world tiles (checked by the audit).
const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
export const NEIGHBOURS = {
  'egg chamber E1 lineage A (177.5,80.5)': rect(176, 79, 178, 81), 'egg chamber E2 lineage A (177.5,84.5)': rect(176, 83, 178, 85),
  'egg chamber E1 lineage B (185.5,80.5)': rect(184, 79, 186, 81), 'egg chamber E2 lineage B (185.5,84.5)': rect(184, 83, 186, 85),
  'egg chamber E1 lineage C (177.5,88.5)': rect(176, 87, 178, 89), 'egg chamber E2 lineage C (177.5,92.5)': rect(176, 91, 178, 93),
  'pack chamber P-A (181.5,84.5)': rect(180, 83, 182, 85), 'pack chamber P-B (189.5,84.5)': rect(188, 83, 190, 85), 'pack chamber P-C (181.5,92.5)': rect(180, 91, 182, 93),
  'pair inserters A between E1 and E2': rect(176, 82, 178, 82), 'pair inserters B between E1 and E2': rect(184, 82, 186, 82), 'pair inserters C between E1 and E2': rect(176, 90, 178, 90),
  'E2 to P inserter A (179.5,84.5)': rect(179, 84, 179, 84), 'E2 to P inserter B (187.5,84.5)': rect(187, 84, 187, 84), 'E2 to P inserter C (179.5,92.5)': rect(179, 92, 179, 92),
  'water station box x186-193 y75-80': rect(186, 75, 193, 80),
  'laser turret (172,76)': rect(171, 75, 172, 76), 'laser turret (182,76)': rect(181, 75, 182, 76), 'laser turret (192,76)': rect(191, 75, 192, 76),
  'laser turret (172,86)': rect(171, 85, 172, 86), 'laser turret (192,86)': rect(191, 85, 192, 86),
  'laser turret (172,96)': rect(171, 95, 172, 96), 'laser turret (182,96)': rect(181, 95, 182, 96), 'laser turret (192,96)': rect(191, 95, 192, 96),
  'roboport (173,68)': rect(171, 66, 175, 70),
  'nutrients gate N-GATE (179.5,74.5)': rect(179, 74, 179, 74),
  'bioflux chamber BF2 (177.5,61.5) and its inserter (177.5,63.5)': rect(176, 60, 178, 63),
  'wall ring, north side beside the gates': rect(170, 74, 176, 74), 'wall ring, north side between the gates': rect(178, 74, 178, 74), 'wall ring, north side east of the gates': rect(180, 74, 194, 74), 'wall ring, east side': rect(194, 75, 194, 85), 'wall ring, east side south': rect(194, 87, 194, 98),
  'wall ring, west side and south side': rect(170, 75, 170, 98), 'wall ring, south side': rect(171, 98, 193, 98),
};

// The arithmetic behind every figure, from the pinned recipe, machine and modules.
export function sizing(p) {
  const r = p.recipes['agricultural-science-pack'], b = p.entities.biochamber, mod = p.items[CHAMBER.module].effect;
  const amount = (list, name) => list.find(v => v.name === name).amount;
  const speed = b.crafting_speed * (1 + CHAMBER.modules * mod.speed), productivity = b.effect_receiver.base_effect.productivity + CHAMBER.modules * mod.productivity;
  const craftsEach = 60 * speed / r.energy_required, packsPerCraft = amount(r.results, 'agricultural-science-pack') * (1 + productivity);
  const packsEach = craftsEach * packsPerCraft, chambers = PACK_CHAMBERS.length;
  const requiredCrafts = TARGET_PACKS / packsPerCraft;
  const fuelPerMinute = watts(b.energy_usage) * (1 + CHAMBER.modules * mod.consumption) / joules(p.items.nutrients.fuel_value) * 60;
  const chestSlots = p.entities['passive-provider-chest'].inventory_size, stack = p.items['agricultural-science-pack'].stack_size, capacity = chestSlots * stack;
  const beltTilesPerSecond = p.entities['fast-transport-belt'].speed * 60;
  return {
    speed, productivity, recipeTime: r.energy_required, ingredientsPerCraft: { bioflux: amount(r.ingredients, 'bioflux'), 'pentapod-egg': amount(r.ingredients, 'pentapod-egg') }, packsPerCraft,
    chambers, craftsPerMinuteEach: craftsEach, packsPerMinuteEach: packsEach, targetPacksPerMinute: TARGET_PACKS,
    perMinute: { bioflux: requiredCrafts, 'agricultural-science-pack': TARGET_PACKS, perChamberBioflux: requiredCrafts / chambers, perChamberPacks: TARGET_PACKS / chambers },
    maxPerMinute: { bioflux: craftsEach * chambers, 'agricultural-science-pack': packsEach * chambers, perChamberBioflux: craftsEach, perChamberPacks: packsEach },
    chamberDuty: requiredCrafts / chambers / craftsEach, fuelPerMinuteWhileCrafting: fuelPerMinute, fuelPerMinuteEachAtTarget: fuelPerMinute * requiredCrafts / chambers / craftsEach,
    chest: { slots: chestSlots, stack, capacity, alarmShare: ALARM_SHARE, alarmAbove: Math.ceil(capacity * ALARM_SHARE) - 1, alarmAt: Math.ceil(capacity * ALARM_SHARE), minutesToFillAtTarget: capacity / TARGET_PACKS },
    beltTilesPerSecond, biofluxLifeMinutes: p.items.bioflux.spoil_ticks / 3600, packLifeMinutes: p.items['agricultural-science-pack'].spoil_ticks / 3600,
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  const L = new Layout(), routes = [];
  const at = (x, y) => [x - ORIGIN.x, y - ORIGIN.y];                 // world tile -> blueprint tile
  const belt = (x, y, d) => L.belt(...at(x, y), d), ug = (x, y, d, type) => L.underground(...at(x, y), d, type), fast = (x, y, side, extra) => L.fast(...at(x, y), side, extra);
  // ---- the bioflux line (one lane of one belt; 3 inserters pick from it as it passes; it ends at the last pocket) ----
  const biofluxBelts = [];
  const trunk = []; for (let y = 64; y <= 77; y++) trunk.push(belt(177, y, S));                  // B-OUT (177,64) south, through the north gate (177,74)
  biofluxBelts.push(...trunk, belt(177, 78, E));
  const hop1a = ug(178, 78, E, 'input'), hop1b = ug(180, 78, E, 'output');                       // under the nutrients column x=179
  biofluxBelts.push(hop1a, hop1b, belt(181, 78, S), belt(181, 79, S), belt(181, 80, S));
  const pocketA = belt(181, 81, E);                                                              // pocket of P-A: the feed inserter picks here
  biofluxBelts.push(pocketA);
  const hop2a = ug(182, 81, E, 'input'), hop2b = ug(187, 81, E, 'output');                       // under x=183 (a nutrients column) and egg chamber E1 of lineage B
  biofluxBelts.push(hop2a, hop2b, belt(188, 81, E));
  const pocketB = belt(189, 81, E);                                                              // pocket of P-B
  biofluxBelts.push(pocketB);
  const hop4a = ug(190, 81, E, 'input'), hop4b = ug(192, 81, E, 'output');                       // under x=191 (a nutrients column)
  biofluxBelts.push(hop4a, hop4b, belt(193, 81, S), belt(193, 82, S), belt(193, 83, S), belt(193, 84, S));
  const hop3a = ug(193, 85, S, 'input'), hop3b = ug(193, 88, S, 'output');                       // under the pack collector (193,86) (193,87)
  biofluxBelts.push(hop3a, hop3b, belt(193, 89, W));
  for (let x = 192; x >= 182; x--) biofluxBelts.push(belt(x, 89, W));
  const pocketC = belt(181, 89, S);                                                              // pocket of P-C, the end of the line (faces the inserter)
  biofluxBelts.push(pocketC);
  const biofluxEntrance = trunk[0];
  // ---- the pack collector: from P-C's exit, along row 87 to the east gate (194,86) ----
  const packBelts = [belt(180, 89, N), belt(180, 88, N), belt(180, 87, E)];
  for (let x = 181; x <= 192; x++) packBelts.push(belt(x, 87, E));
  packBelts.push(belt(193, 87, N), belt(193, 86, E));
  const gateBelt = belt(194, 86, E);                                                             // the east gate: the end of the collector
  packBelts.push(gateBelt);
  // ---- inserters ----
  const chamberOf = id => PACK_CHAMBERS.find(c => c.id === id);
  const feeds = {}, outs = {};
  feeds['P-A'] = fast(181, 82, N, filters(FEED_ARM_FILTER)); feeds['P-B'] = fast(189, 82, N, filters(FEED_ARM_FILTER)); feeds['P-C'] = fast(181, 90, N, filters(FEED_ARM_FILTER));
  outs['P-A'] = fast(181, 86, N, filters(PACK_ARM_FILTER)); outs['P-B'] = fast(189, 86, N, filters(PACK_ARM_FILTER)); outs['P-C'] = fast(180, 90, S, filters(PACK_ARM_FILTER));
  const pockets = { 'P-A': pocketA, 'P-B': pocketB, 'P-C': pocketC }, packDrop = { 'P-A': packBelts[3], 'P-B': packBelts[11], 'P-C': packBelts[0] };
  for (const c of PACK_CHAMBERS) {
    routes.push({ inserter: feeds[c.id].entity_number, label: `bioflux belt -> pack chamber ${c.id} (bioflux only)`, kind: 'feed', chamber: c.id, pickup: { belts: [pockets[c.id].entity_number] }, drop: { standIn: c.id }, filters: FEED_ARM_FILTER });
    routes.push({ inserter: outs[c.id].entity_number, label: `pack chamber ${c.id} -> pack collector (packs, and their spoilage)`, kind: 'pack', chamber: c.id, pickup: { standIn: c.id }, drop: { belts: [packDrop[c.id].entity_number] }, filters: PACK_ARM_FILTER });
  }
  // ---- the chest outside the wall, its inserter, the alarm lamp ----
  const chestArm = fast(195, 86, W);
  const chest = L.add('passive-provider-chest', ...at(196, 86));
  routes.push({ inserter: chestArm.entity_number, label: 'pack collector (gate) -> passive provider chest', kind: 'chest', pickup: { belts: [gateBelt.entity_number] }, drop: { chest: chest.entity_number } });
  const lamp = L.add('small-lamp', ...at(195, 87), { control_behavior: { circuit_enabled: true, circuit_condition: { first_signal: { type: 'item', name: 'agricultural-science-pack', quality: 'normal' }, comparator: '>', constant: z.chest.alarmAbove } } });
  // ---- power: one substation, the entry ----
  const sub = L.add('substation', ...at(186, 90));
  // ---- panels (never on row 0 of the footprint) ----
  const fig = n => Number(n.toFixed(1));
  const panelB = L.panel(...at(178, 65), `IN: bioflux ${fig(z.perMinute.bioflux)}/min`, 'bioflux');
  const chamberPanels = { 'P-A': L.panel(...at(183, 88), `P-A: bioflux ${fig(z.perMinute.perChamberBioflux)}/min in, packs ${fig(z.perMinute.perChamberPacks)}/min out`, 'agricultural-science-pack'),
    'P-C': L.panel(...at(182, 88), `P-C: bioflux ${fig(z.perMinute.perChamberBioflux)}/min in, packs ${fig(z.perMinute.perChamberPacks)}/min out`, 'agricultural-science-pack'),
    'P-B': L.panel(...at(190, 88), `P-B: bioflux ${fig(z.perMinute.perChamberBioflux)}/min in, packs ${fig(z.perMinute.perChamberPacks)}/min out`, 'agricultural-science-pack') };
  const chestLabel = `OUT: agricultural-science-pack ${TARGET_PACKS}/min`;
  const panelChest = L.panel(...at(196, 87), chestLabel, 'agricultural-science-pack');
  const alarmLabel = `ALARM: lamp on above ${z.chest.alarmShare * 100}% of the chest (${z.chest.alarmAt} of ${z.chest.capacity} packs)`;
  const panelAlarm = L.panel(...at(195, 88), alarmLabel, 'agricultural-science-pack');
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(...at(188, 90), powerLabel, 'substation');
  const wires = [[chest.entity_number, 1, lamp.entity_number, 1]];                               // red circuit wire: the chest's contents drive the lamp
  const standIns = PACK_CHAMBERS.map(c => ({ id: c.id, tile: { x: c.world.x - ORIGIN.x, y: c.world.y - ORIGIN.y, size: 3 }, center: { x: c.world.x - ORIGIN.x + 1.5, y: c.world.y - ORIGIN.y + 1.5 }, world: { x: c.world.x + 1.5, y: c.world.y + 1.5 }, feed: feeds[c.id].entity_number, out: outs[c.id].entity_number, panel: chamberPanels[c.id].entity_number, perMinuteBioflux: fig(z.perMinute.perChamberBioflux), perMinutePacks: fig(z.perMinute.perChamberPacks), maxBioflux: fig(z.maxPerMinute.perChamberBioflux), maxPacks: fig(z.maxPerMinute.perChamberPacks) }));
  const d = {
    id: '07-pack-line', layout: L, wires, label: 'Agri pack line | bioflux in, 60 packs a minute to one provider chest',
    description: `Factorio ${p.gameVersion} Space Age. Bioflux belt in at the north (tile 0,0, flows south), three filtered inserters into the three pack chambers of the egg cell (not in this blueprint), three filtered pack inserters onto one collector belt, east gate and one passive provider chest with an 80% alarm lamp. Connect power to the substation. See the README for ports and rates.`,
    icons: ['agricultural-science-pack', 'bioflux', 'passive-provider-chest', 'fast-underground-belt'], routes, standIns, biofluxBelts, packBelts,
    inputs: [{ id: 'IN-1', item: 'bioflux', kind: 'belt', side: 'north', entity: biofluxEntrance, perMinute: fig(z.perMinute.bioflux), maxPerMinute: fig(z.maxPerMinute.bioflux), panel: panelB }],
    outputs: [{ id: 'OUT-1', item: 'agricultural-science-pack', kind: 'chest', side: 'east', entity: chest, perMinute: TARGET_PACKS, maxPerMinute: fig(z.maxPerMinute['agricultural-science-pack']), panel: panelChest }],
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPole: { x: 189 - ORIGIN.x, y: 94 - ORIGIN.y } },   // an outside substation (centre, blueprint tiles), within wire reach
    alarm: { lamp: lamp.entity_number, chest: chest.entity_number, panel: panelAlarm.entity_number, label: alarmLabel, signal: 'agricultural-science-pack', above: z.chest.alarmAbove, shareOfCapacity: ALARM_SHARE },
    gate: { entity: gateBelt.entity_number, world: { x: 194, y: 86 } }, northGate: { entity: trunk[10].entity_number, world: { x: 177, y: 74 } },
    products: ['agricultural-science-pack'], recipes: ['agricultural-science-pack'],
    footprintIncludes: 'all entities, panels, substation, belts, chest and lamp; external supply excluded',
    intendedUse: 'carry bioflux from the bioflux chambers into the three pack chambers of the egg cell and carry the finished agricultural science packs out to one passive provider chest for the lab robots',
    targets: { 'agricultural-science-pack': TARGET_PACKS },
    equipment: { inserter: 'fast-inserter', transport: 'fast-transport-belt', underground: 'fast-underground-belt', chest: 'passive-provider-chest', power: 'substation', modules: 0, beacons: 0, quality: 'normal' },
    sizing: z,
  };
  return assemble(d, p, options);
}

function assemble(d, p, options) {
  assert(/^2\.1\.\d+$/.test(p.gameVersion));
  const L = d.layout, entities = L.entities, b = L.bounds();
  assert.equal(b.x0, 0); assert.equal(b.y0, 0);
  const blueprint = { blueprint: { item: 'blueprint', label: d.label, description: d.description, version: blueprintVersion(p.gameVersion), icons: d.icons.map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities: entities.map(e => ({ ...e })), wires: d.wires } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(blueprint.blueprint.entities, p);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: d.footprintIncludes, counts, entities: entities.length };
  assert.deepEqual([env.bounds.left, env.bounds.top], [0, 0]);
  const tech = technologyClosure(p, d.products, [...new Set(entities.map(e => e.name))].concat(d.recipes));
  const power = { entry: d.power.entry.entity_number, panel: d.power.panel.entity_number, label: d.power.label, externalPole: d.power.externalPole, poles: entities.filter(e => e.name === 'substation').map(e => e.entity_number) };
  const world = t => ({ x: t.x + ORIGIN.x, y: t.y + ORIGIN.y });
  const portInfo = (kind, port) => {
    const v = SIDE[port.side], e = port.entity, t = e.tile, contact = { x: t.x + v[0], y: t.y + v[1] };
    const inward = { west: 4, east: 12, north: 8, south: 0 }[port.side], outward = { west: 12, east: 4, north: 0, south: 8 }[port.side];
    const approach = [0, 1, 2].map(k => ({ x: contact.x + v[0] * k, y: contact.y + v[1] * k }));
    return { id: port.id, item: port.item, kind: port.kind, side: port.side, flow: DIR_NAME[kind === 'input' ? inward : outward], entity: e.entity_number, tile: { x: t.x, y: t.y }, worldTile: world(t), worldCentre: { x: world(t).x + 0.5, y: world(t).y + 0.5 }, externalContact: contact, approach, vector: v, panel: port.panel.entity_number, label: port.panel.text, perMinute: port.perMinute, maxPerMinute: port.maxPerMinute };
  };
  const inputs = d.inputs.map(x => portInfo('input', x)), outputs = d.outputs.map(x => portInfo('output', x));
  const arm = id => { const e = entities.find(x => x.entity_number === id); return { entity: id, tile: { x: e.tile.x, y: e.tile.y }, worldTile: world(e.tile), worldCentre: { x: world(e.tile).x + 0.5, y: world(e.tile).y + 0.5 } }; };
  const chamberPorts = d.standIns.map(s => ({ id: s.id, standIn: { tile: { x: s.tile.x, y: s.tile.y }, size: 3, worldCentre: s.world, note: 'pack chamber of the egg cell blueprint (not part of this blueprint)' }, bioflux: { ...arm(s.feed), item: 'bioflux', direction: 'into the chamber', perMinute: s.perMinuteBioflux, maxPerMinute: s.maxBioflux }, packs: { ...arm(s.out), item: 'agricultural-science-pack', direction: 'out of the chamber', perMinute: s.perMinutePacks, maxPerMinute: s.maxPacks }, panel: s.panel }));
  const manifest = {
    schema: 1, id: d.id, revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint,
    site: { description: SITE, originWorldTile: ORIGIN, note: 'blueprint tile (0,0) is world tile (177,64); world tile = blueprint tile + origin' },
    inputPorts: inputs, outputPorts: outputs, chamberPorts, standIns: d.standIns, alarm: d.alarm, gates: { north: { ...d.northGate }, east: { ...d.gate } },
    power, routes: d.routes, wires: d.wires, technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    beltLengths: { bioflux: d.biofluxBelts.length, collector: d.packBelts.length }, beltOrder: { bioflux: d.biofluxBelts.map(e => e.entity_number), collector: d.packBelts.map(e => e.entity_number) },
    sizing: d.sizing,
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, site: manifest.site, inputs, chamberPorts, outputs, alarm: d.alarm, gates: manifest.gates, power }, tech, layout: L, d };
}
