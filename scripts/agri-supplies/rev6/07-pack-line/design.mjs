// Layout of the revision-6 agricultural pack line: no belts. Three bioflux requester chests (RQ-B_A/B/C, request 23 = two minutes) each with a filtered
// inserter into the north, north and south face of a pack chamber, and three passive provider chests (PK_A/B/C) each fed by a filtered inserter out of
// the same chamber; one substation, three alarm lamps on a red wire from their chest, display panels. Robots do every hand-off: bioflux from the
// provider chest PB (180.5,61.5) of the biflux blueprint to the three requesters, packs from the three PK chests to the labs.
// A pure function of the pinned prototypes. The three pack chambers belong to the egg cell blueprint and are NOT in this blueprint; they are the
// stand-ins the ports meet. No egg ever touches this blueprint.
// Site (world tiles, x east, y south): the blueprint's tile (0,0) is world tile (179,80); world tile = blueprint tile + origin.
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion } from './lib.mjs';

export const ORIGIN = { x: 179, y: 80 };
export const SITE = 'Factorio 2.1.25 Space Age, save surface nauvis (every surface condition stripped)';
export const TARGET_PACKS = 60;
export const REQUEST_MINUTES = 2;
export const ALARM_STACKS = 12, ALARM_SHARE = 0.8;
export const PB = { x: 180.5, y: 61.5 };                                // passive provider chest PB of the biflux blueprint (brief 4)
export const BOT = { speed: 0.05 * 2.75 * 60, payload: 3, handling: 4 };   // tiles per second (8.25), items per trip, seconds per trip for loading and unloading
export const SIDE = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
// Pack chamber of the egg cell: a biochamber with four productivity module 2 (the brief's "chamber"): 1.74x output, speed 1.2.
export const CHAMBER = { modules: 4, module: 'productivity-module-2' };
// Spoilage may leave on the pack arms (a pack spoils in 60 minutes; see the README).
export const PACK_ARM_FILTER = ['agricultural-science-pack', 'spoilage'];
export const FEED_ARM_FILTER = ['bioflux'];
// World tile (top-left) of each pack chamber, from the egg cell brief 6: centres (181.5,84.5), (189.5,84.5), (185.5,89.5).
export const PACK_CHAMBERS = [{ id: 'P-A', world: { x: 180, y: 83 } }, { id: 'P-B', world: { x: 188, y: 83 } }, { id: 'P-C', world: { x: 184, y: 88 } }];
// The six egg chambers of the egg cell (centres, world tiles, brief 6): idle obstacles beside the blueprint in the native test.
export const EGG_CHAMBERS = [[177.5, 80.5], [177.5, 84.5], [185.5, 80.5], [185.5, 84.5], [177.5, 89.5], [181.5, 89.5]];
// What brief 6 places inside and around the yard; this blueprint must stay off every one of these world tiles (checked by the audit and the tests).
const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
export const NEIGHBOURS = {
  'egg chamber E1 lineage A (177.5,80.5)': rect(176, 79, 178, 81), 'egg chamber E2 lineage A (177.5,84.5)': rect(176, 83, 178, 85),
  'egg chamber E1 lineage B (185.5,80.5)': rect(184, 79, 186, 81), 'egg chamber E2 lineage B (185.5,84.5)': rect(184, 83, 186, 85),
  'egg chamber E1 lineage C (177.5,89.5)': rect(176, 88, 178, 90), 'egg chamber E2 lineage C (181.5,89.5)': rect(180, 88, 182, 90),
  'pack chamber P-A (181.5,84.5)': rect(180, 83, 182, 85), 'pack chamber P-B (189.5,84.5)': rect(188, 83, 190, 85), 'pack chamber P-C (185.5,89.5)': rect(184, 88, 186, 90),
  'pair inserters A between E1 and E2': rect(176, 82, 178, 82), 'pair inserters B between E1 and E2': rect(184, 82, 186, 82), 'pair inserters C between E1 and E2': rect(179, 88, 179, 90),
  'E2 to P inserter A (179.5,84.5)': rect(179, 84, 179, 84), 'E2 to P inserter B (187.5,84.5)': rect(187, 84, 187, 84), 'E2 to P inserter C (183.5,89.5)': rect(183, 89, 183, 89),
  'water station box x186-193 y75-80': rect(186, 75, 193, 80),
  'laser turret (172,76)': rect(171, 75, 172, 76), 'laser turret (182,76)': rect(181, 75, 182, 76), 'laser turret (192,76)': rect(191, 75, 192, 76),
  'laser turret (172,86)': rect(171, 85, 172, 86), 'laser turret (192,86)': rect(191, 85, 192, 86),
  'laser turret (172,96)': rect(171, 95, 172, 96), 'laser turret (182,96)': rect(181, 95, 182, 96), 'laser turret (192,96)': rect(191, 95, 192, 96),
  'roboport (173,68)': rect(171, 66, 175, 70),
  'wall ring, north side': rect(170, 74, 194, 74), 'wall ring, south side': rect(170, 98, 194, 98), 'wall ring, west side': rect(170, 75, 170, 97), 'wall ring, east side': rect(194, 75, 194, 97),
};
// Every egg chamber face the chests must keep away from (tile rectangles of all six egg chambers and the three pack chambers except as the ports use them).
export const EGG_FACES = NEIGHBOURS;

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
  const alarmCapacity = ALARM_STACKS * stack, alarmAt = Math.ceil(alarmCapacity * ALARM_SHARE);
  const perChamberBioflux = requiredCrafts / chambers;
  const request = Math.round(REQUEST_MINUTES * perChamberBioflux);
  return {
    speed, productivity, recipeTime: r.energy_required, ingredientsPerCraft: { bioflux: amount(r.ingredients, 'bioflux'), 'pentapod-egg': amount(r.ingredients, 'pentapod-egg') }, packsPerCraft,
    chambers, craftsPerMinuteEach: craftsEach, packsPerMinuteEach: packsEach, targetPacksPerMinute: TARGET_PACKS,
    perMinute: { bioflux: requiredCrafts, 'agricultural-science-pack': TARGET_PACKS, perChamberBioflux, perChamberPacks: TARGET_PACKS / chambers },
    maxPerMinute: { bioflux: craftsEach * chambers, 'agricultural-science-pack': packsEach * chambers, perChamberBioflux: craftsEach, perChamberPacks: packsEach },
    chamberDuty: perChamberBioflux / craftsEach, fuelPerMinuteWhileCrafting: fuelPerMinute, fuelPerMinuteEachAtTarget: fuelPerMinute * requiredCrafts / chambers / craftsEach,
    request: { bioflux: request, minutes: REQUEST_MINUTES, ceilingFactor: 2.2, ceiling: Math.floor(2.2 * request) },
    chest: { slots: chestSlots, stack, capacity, alarmStacks: ALARM_STACKS, alarmCapacity, alarmShare: ALARM_SHARE, alarmAbove: alarmAt - 1, alarmAt, minutesToFillAtPerChamberRate: capacity / (TARGET_PACKS / chambers), minutesOfOutputAtAlarm: alarmAt / (TARGET_PACKS / chambers), alarmShareOfPhysicalCapacity: alarmAt / capacity },
    biofluxLifeMinutes: p.items.bioflux.spoil_ticks / 3600, packLifeMinutes: p.items['agricultural-science-pack'].spoil_ticks / 3600,
  };
}

// Bot arithmetic of the brief: trip = 2d / speed + handling, rate per bot = payload x 60 / trip.
export function bots(from, to, perMinute) {
  const d = Math.hypot(from.x - to.x, from.y - to.y), trip = 2 * d / BOT.speed + BOT.handling, perBotMinute = BOT.payload * 60 / trip;
  return { distance: Math.round(d * 10) / 10, tripSeconds: Math.round(trip * 10) / 10, perBotPerMinute: Math.round(perBotMinute * 10) / 10, busyBots: Math.round(perMinute / perBotMinute * 100) / 100, botsPlanned: Math.ceil(perMinute / perBotMinute) };
}

export function design(p, options = {}) {
  const z = sizing(p);
  const L = new Layout();
  const at = (x, y) => [Math.floor(x) - ORIGIN.x, Math.floor(y) - ORIGIN.y];           // world tile (any point inside it) -> blueprint tile
  const fast = (x, y, side, extra) => L.fast(...at(x, y), side, extra);
  const requestFilters = amount => ({ sections: [{ index: 1, filters: [{ index: 1, type: 'item', name: 'bioflux', quality: 'normal', comparator: '=', count: amount }] }] });
  const lampCondition = { circuit_enabled: true, circuit_condition: { first_signal: { type: 'item', name: 'agricultural-science-pack', quality: 'normal' }, comparator: '>', constant: z.chest.alarmAbove } };
  // ---- per pack chamber: requester chest + feed inserter, provider chest + pack inserter + alarm lamp ----
  // chest and inserter world centres, and the side the inserter picks up from (it drops on the opposite side)
  const PLAN = {
    'P-A': { rq: [181.5, 81.5], feed: [181.5, 82.5], feedPick: N, pk: [180.5, 81.5], out: [180.5, 82.5], outPick: S, lamp: [180.5, 80.5], panel: [179.5, 81.5], face: { feed: 'north', out: 'north' } },
    'P-B': { rq: [189.5, 81.5], feed: [189.5, 82.5], feedPick: N, pk: [192.5, 83.5], out: [191.5, 83.5], outPick: W, lamp: [192.5, 82.5], panel: [190.5, 81.5], face: { feed: 'north', out: 'east' } },
    'P-C': { rq: [185.5, 92.5], feed: [185.5, 91.5], feedPick: S, pk: [188.5, 89.5], out: [187.5, 89.5], outPick: W, lamp: [189.5, 89.5], panel: [186.5, 92.5], face: { feed: 'south', out: 'east' } },
  };
  const routes = [], stations = [], wires = [];
  const fig = n => Number(n.toFixed(1));
  const chestPanel = (id, x, y, text, item) => L.panel(...at(x, y), text, item);
  const sub = L.add('substation', ...at(187, 86));
  for (const c of PACK_CHAMBERS) {
    const s = PLAN[c.id];
    const rq = L.add('requester-chest', ...at(...s.rq), { request_filters: requestFilters(z.request.bioflux) });
    const feed = fast(...s.feed, s.feedPick, filters(FEED_ARM_FILTER));
    const pk = L.add('passive-provider-chest', ...at(...s.pk));
    const out = fast(...s.out, s.outPick, filters(PACK_ARM_FILTER));
    const lamp = L.add('small-lamp', ...at(...s.lamp), { control_behavior: lampCondition });
    wires.push([pk.entity_number, 1, lamp.entity_number, 1]);
    const botIn = bots(PB, { x: s.rq[0], y: s.rq[1] }, z.perMinute.perChamberBioflux);
    const panel = chestPanel(c.id, ...s.panel, `${c.id}: RQ-B_${c.id.slice(2)} bioflux request ${z.request.bioflux} (${fig(z.perMinute.perChamberBioflux)}/min in), PK_${c.id.slice(2)} ${fig(z.perMinute.perChamberPacks)} packs/min out, lamp at ${z.chest.alarmAt}`, 'agricultural-science-pack');
    routes.push({ inserter: feed.entity_number, label: `requester chest RQ-B_${c.id.slice(2)} -> pack chamber ${c.id} (bioflux only)`, kind: 'feed', chamber: c.id, pickup: { chest: rq.entity_number }, drop: { standIn: c.id }, filters: FEED_ARM_FILTER });
    routes.push({ inserter: out.entity_number, label: `pack chamber ${c.id} -> provider chest PK_${c.id.slice(2)} (packs, and their spoilage)`, kind: 'pack', chamber: c.id, pickup: { standIn: c.id }, drop: { chest: pk.entity_number }, filters: PACK_ARM_FILTER });
    stations.push({ id: c.id, letter: c.id.slice(2), tile: { x: c.world.x - ORIGIN.x, y: c.world.y - ORIGIN.y, size: 3 }, center: { x: c.world.x - ORIGIN.x + 1.5, y: c.world.y - ORIGIN.y + 1.5 }, world: { x: c.world.x + 1.5, y: c.world.y + 1.5 }, rq, feed, pk, out, lamp, panel, face: s.face, botIn, perMinuteBioflux: fig(z.perMinute.perChamberBioflux), perMinutePacks: fig(z.perMinute.perChamberPacks), maxBioflux: fig(z.maxPerMinute.perChamberBioflux), maxPacks: fig(z.maxPerMinute.perChamberPacks) });
  }
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(...at(189, 86), powerLabel, 'substation');
  const d = {
    id: '07-pack-line', layout: L, wires, label: 'Agri pack line rev 6 | bioflux crates in, 60 packs a minute out in 3 crates',
    description: `Factorio ${p.gameVersion} Space Age, revision 6 (robots, no belts). Three bioflux requester chests (request ${z.request.bioflux} each) with filtered inserters into the three pack chambers of the egg cell (not in this blueprint), three filtered pack inserters into three passive provider chests, three alarm lamps at ${z.chest.alarmAt} packs, one substation. Connect power to the labelled substation. See the README for ports and rates.`,
    icons: ['agricultural-science-pack', 'bioflux', 'requester-chest', 'passive-provider-chest'], routes, stations,
    inputs: stations.map(s => ({ id: 'RQ-B_' + s.letter, item: 'bioflux', kind: 'requester chest', chamber: s.id, entity: s.rq, inserter: s.feed, panel: s.panel, request: z.request.bioflux, perMinute: s.perMinuteBioflux, maxPerMinute: s.maxBioflux, bots: s.botIn })),
    outputs: stations.map(s => ({ id: 'PK_' + s.letter, item: 'agricultural-science-pack', kind: 'passive provider chest', chamber: s.id, entity: s.pk, inserter: s.out, lamp: s.lamp, panel: s.panel, perMinute: s.perMinutePacks, maxPerMinute: s.maxPacks })),
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPole: { x: 195 - ORIGIN.x, y: 88 - ORIGIN.y } },   // an outside substation (centre, blueprint tiles) within wire reach
    alarm: { lamps: stations.map(s => s.lamp.entity_number), chests: stations.map(s => s.pk.entity_number), signal: 'agricultural-science-pack', above: z.chest.alarmAbove, at: z.chest.alarmAt, stacks: ALARM_STACKS, shareOfStacks: ALARM_SHARE },
    products: ['agricultural-science-pack'], recipes: ['agricultural-science-pack'],
    footprintIncludes: 'all entities, panels, substation, chests and lamps; external supply and the pack chambers excluded',
    intendedUse: 'receive bioflux by robot into three requester chests that feed the three pack chambers of the egg cell, and put the finished agricultural science packs into three passive provider chests for the lab robots',
    targets: { 'agricultural-science-pack': TARGET_PACKS },
    equipment: { inserter: 'fast-inserter', chests: ['requester-chest', 'passive-provider-chest'], power: 'substation', modules: 0, beacons: 0, quality: 'normal', belts: 0 },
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
  const centre = e => ({ x: e.position.x + ORIGIN.x, y: e.position.y + ORIGIN.y });
  const pick = (e) => ({ entity: e.entity_number, tile: { x: e.tile.x, y: e.tile.y }, worldTile: world(e.tile), worldCentre: centre(e) });
  const inputs = d.inputs.map(x => ({ id: x.id, item: x.item, kind: x.kind, chamber: x.chamber, ...pick(x.entity), request: x.request, inserter: pick(x.inserter), panel: x.panel.entity_number, label: x.panel.text, perMinute: x.perMinute, maxPerMinute: x.maxPerMinute, bots: x.bots }));
  const outputs = d.outputs.map(x => ({ id: x.id, item: x.item, kind: x.kind, chamber: x.chamber, ...pick(x.entity), inserter: pick(x.inserter), lamp: pick(x.lamp), panel: x.panel.entity_number, label: x.panel.text, perMinute: x.perMinute, maxPerMinute: x.maxPerMinute }));
  const manifest = {
    schema: 1, id: d.id, revision: 6, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint,
    site: { description: SITE, originWorldTile: ORIGIN, note: 'blueprint tile (0,0) is world tile (179,80); world tile = blueprint tile + origin' },
    inputPorts: inputs, outputPorts: outputs,
    standIns: d.stations.map(s => ({ id: s.id, tile: s.tile, center: s.center, world: s.world, rq: s.rq.entity_number, feed: s.feed.entity_number, pk: s.pk.entity_number, out: s.out.entity_number, lamp: s.lamp.entity_number, feedFace: s.face.feed, packFace: s.face.out, perMinuteBioflux: s.perMinuteBioflux, perMinutePacks: s.perMinutePacks, maxBioflux: s.maxBioflux, maxPacks: s.maxPacks })),
    alarm: d.alarm, power, routes: d.routes, wires: d.wires, technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing, provider: { id: 'PB', worldCentre: PB },
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, site: manifest.site, inputs, outputs, alarm: d.alarm, power }, tech, layout: L, d };
}
