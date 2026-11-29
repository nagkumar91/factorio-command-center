// Layout of the agricultural-loop yumako processing line, revision 6 (brief 2, belt free): two biochambers, each with four productivity module 2, turn
// yumako fruit into yumako mash and yumako seeds. A pure function of the pinned prototypes. Every hand-off is a crate (chest) and robots.
// Tiles (x east, y south), 11 x 11. The blueprint's top-left tile is world tile (159, 53): world tile centre = (159.5 + column, 53.5 + row).
//
// Fruit comes DIRECT from tower T1 (brief 1 owns the tower and its two output inserters at (164.5, 56.5) and (162.5, 58.5); they are not in this string):
//   YP1 (world centre (166.5, 56.5)) takes fruit on its west face, YP2 (162.5, 60.5) on its north face. Tiles of brief 1 stay empty here.
// Mash: a filtered bulk inserter on each chamber's east face drops into a passive provider chest (PM1, PM2). A red wire joins the inserter to the chest and the
//   inserter works only while the chest holds fewer than 120 mash (one minute of a chamber's output, so stock never exceeds half the 3 minute life).
// Seeds: a filtered fast inserter (seeds and spoilage) drops into a passive provider chest (S1 north of YP1, S2 south of YP2).
// Fuel: a requester chest asking for 49 nutrients (two minutes) and a fast inserter on a face of the chamber (RQ-N1 south of YP1, RQ-N2 west of YP2).
// Three medium electric poles (one in the middle also powers brief 1's two tower inserters).
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, condition, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES, distance } from './lib.mjs';

export const ANCHOR = { x: 159, y: 53 };
export const MODULE = 'productivity-module-2', MODULES = 4;
// The inventory index of a biochamber's module slots in a blueprint item request (read from a blueprint the game exported: native.mjs --probe).
export const MODULE_INVENTORY = 4;
export const TARGETS = { yumako: 68.5 };
// One bulk inserter per chamber: measured natively in revision 5 (inserter hand size 1, no capacity research) it carries a chamber's full output, 250 mash a
// minute (4.17 a second); one fast inserter carries only 150 a minute, so the mash arm is a bulk inserter.
export const MASH_ARM = 'bulk-inserter', ARMS_PER_CHAMBER = 1;
// The circuit cap of the mash crates: the mash arm works only while its crate holds fewer than this many mash (one minute of a chamber's output).
export const MASH_CAP = 120;
// Requests are two minutes of demand.
export const REQUEST_MINUTES = 2;
// Robots: unlimited, speed research 1-4 (+175% on 0.05 a tick) and storage research 1-2 (payload 1 + 2), 4 s of handling a trip.
export const ROBOT_TECHNOLOGIES = ['worker-robots-speed-1', 'worker-robots-speed-2', 'worker-robots-speed-3', 'worker-robots-speed-4', 'worker-robots-storage-1', 'worker-robots-storage-2'];
export const HANDLING_SECONDS = 4;
// The neighbours this blueprint hands over to or takes from (other briefs; stand-ins in the native test): world tile centres.
export const NEIGHBOURS = {
  towerInserters: [{ id: 'T1-east', x: 164.5, y: 56.5 }, { id: 'T1-south', x: 162.5, y: 58.5 }],
  requesterSeeds: { id: 'RQ-S', x: 162.5, y: 53.5, request: 30, perMinute: 1.37 }, mashRequesters: [{ id: 'RQ-M1', x: 174.5, y: 55.5, request: 327, perMinute: 164 }, { id: 'RQ-M2', x: 174.5, y: 60.5, request: 149, perMinute: 74 }],
  roboport: { x: 173, y: 68 }, nutrientProvider: { id: 'PN (brief 5, stand-in)', x: 184.5, y: 59.5 },
};
// Mash arms take mash only. Mash left in a blocked chamber longer than its life (3 minutes) turns to spoilage in the chamber's output slot; the
// seed arm takes spoilage too (into the seed crate), so a long blockage clears itself and no spoilage reaches the mash crate.
export const SEED_ARM_FILTER = ['yumako-seed', 'spoilage'];
export const SIDE = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const DIR_NAME = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' };
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
export const world = (col, row) => ({ x: ANCHOR.x + col + 0.5, y: ANCHOR.y + row + 0.5 });

// The arithmetic behind every figure, from the pinned recipe, machine and module.
export function sizing(p) {
  const r = p.recipes['yumako-processing'], b = p.entities.biochamber, mod = p.modules[MODULE], t = r.energy_required;
  const amount = (list, name) => list.find(v => v.name === name);
  const mash = amount(r.results, 'yumako-mash').amount, seed = amount(r.results, 'yumako-seed'), seedChance = seed.independent_probability ?? seed.probability;
  const base = b.effect_receiver.base_effect.productivity;
  const productivity = base + MODULES * mod.effect.productivity, speed = b.crafting_speed * (1 + MODULES * mod.effect.speed), power = watts(b.energy_usage) * (1 + MODULES * mod.effect.consumption);
  const nutrientsPerSecond = power / joules(p.items.nutrients.fuel_value), craftsPerMinuteEach = 60 * speed / t, chambers = 2;
  const mashPerCraft = mash * (1 + productivity), seedsPerCraft = seedChance * (1 + productivity), nutrientsPerCraft = nutrientsPerSecond * t / speed;
  const crafts = TARGETS.yumako;
  return {
    targets: TARGETS, chambers, modulesPerChamber: MODULES, module: MODULE, baseProductivity: base, productivity, speed, recipeTime: t, powerWatts: power, nutrientsPerSecondWhileCrafting: nutrientsPerSecond,
    craftsPerMinuteEach, perCraft: { yumako: 1, 'yumako-mash': mashPerCraft, 'yumako-seed': seedsPerCraft, nutrients: nutrientsPerCraft },
    perMinute: { yumako: crafts, 'yumako-mash': crafts * mashPerCraft, 'yumako-seed': crafts * seedsPerCraft, nutrients: crafts * nutrientsPerCraft, nutrientsEach: crafts * nutrientsPerCraft / chambers },
    maxPerMinute: { yumako: craftsPerMinuteEach * chambers, 'yumako-mash': craftsPerMinuteEach * chambers * mashPerCraft, 'yumako-seed': craftsPerMinuteEach * chambers * seedsPerCraft, nutrients: nutrientsPerSecond * 60 * chambers, nutrientsEach: nutrientsPerSecond * 60 },
    maxPerMinuteEach: { yumako: craftsPerMinuteEach, 'yumako-mash': craftsPerMinuteEach * mashPerCraft },
    utilization: crafts / (craftsPerMinuteEach * chambers), seedStack: p.items['yumako-seed'].stack_size, chestSlots: p.entities['passive-provider-chest'].inventory_size,
    mashLifeSeconds: p.items['yumako-mash'].spoil_ticks / 60,
  };
}


// Robots: trip = 2 d / speed + handling, per-robot rate = payload x 60 / trip, from the pinned technologies and robot.
export function robotArithmetic(p, z) {
  const tech = p.technologies, sum = (names, type) => names.map(n => tech[n].effects.filter(e => e.type === type).reduce((a, e) => a + e.modifier, 0)).reduce((a, b) => a + b, 0);
  const speedBonus = sum(ROBOT_TECHNOLOGIES.filter(n => /speed/.test(n)), 'worker-robot-speed'), storageBonus = sum(ROBOT_TECHNOLOGIES.filter(n => /storage/.test(n)), 'worker-robot-storage');
  const tilesPerSecond = 0.05 * (1 + speedBonus) * 60, payload = 1 + storageBonus;
  const leg = (from, to, perMinute) => { const d = Math.hypot(from.x - to.x, from.y - to.y), trip = 2 * d / tilesPerSecond + HANDLING_SECONDS, each = payload * 60 / trip; return { distance: d, tripSeconds: trip, perBotPerMinute: each, perMinute, busyBots: perMinute / each, botsPlanned: Math.ceil(perMinute / each - 1e-9) }; };
  const pm = { PM1: { x: 169.5, y: 56.5 }, PM2: { x: 165.5, y: 60.5 } }, rq = Object.fromEntries(NEIGHBOURS.mashRequesters.map(r => [r.id, r]));
  const mash = {};
  for (const [pid, from] of Object.entries(pm)) for (const [rid, to] of Object.entries(rq)) mash[`${pid} -> ${rid}`] = leg(from, to, rq[rid].perMinute / 2);
  const nutrients = { 'RQ-N1': leg({ x: NEIGHBOURS.nutrientProvider.x, y: NEIGHBOURS.nutrientProvider.y }, { x: 166.5, y: 59.5 }, z.perMinute.nutrientsEach), 'RQ-N2': leg({ x: NEIGHBOURS.nutrientProvider.x, y: NEIGHBOURS.nutrientProvider.y }, { x: 159.5, y: 60.5 }, z.perMinute.nutrientsEach) };
  const seeds = { 'S1 -> RQ-S': leg({ x: 166.5, y: 53.5 }, NEIGHBOURS.requesterSeeds, z.perMinute['yumako-seed'] / 2), 'S2 -> RQ-S': leg({ x: 162.5, y: 63.5 }, NEIGHBOURS.requesterSeeds, z.perMinute['yumako-seed'] / 2) };
  return { speedBonus, storageBonus, tilesPerSecond, payload, handlingSeconds: HANDLING_SECONDS, mash, nutrients, seeds, mashBots: Object.values(mash).reduce((a, l) => a + l.botsPlanned, 0), seedBots: 1, nutrientBots: Object.values(nutrients).reduce((a, l) => a + l.botsPlanned, 0) };
}

export function design(p, options = {}) {
  const z = sizing(p);
  z.robots = robotArithmetic(p, z);
  z.mashCap = MASH_CAP; z.requestNutrients = Math.ceil(REQUEST_MINUTES * z.perMinute.nutrientsEach - 1e-9);
  const L = new Layout(), roles = new Map(), routes = [];
  // Everything below is written in world tiles (x east, y south) of the brief and converted to blueprint tiles here.
  const at = (name, wx, wy, extra) => L.add(name, (name === 'biochamber' ? wx - 1.5 : Math.floor(wx)) - ANCHOR.x, (name === 'biochamber' ? wy - 1.5 : Math.floor(wy)) - ANCHOR.y, extra);
  const items = [{ id: { name: MODULE }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: MODULE_INVENTORY, stack })) } }];
  const chamber = (wx, wy, name) => { const e = at('biochamber', wx, wy, { recipe: 'yumako-processing', items }); roles.set(e.entity_number, name); return e; };
  const YP1 = chamber(166.5, 56.5, 'YP1'), YP2 = chamber(162.5, 60.5, 'YP2');
  const ins = (name, wx, wy, pickupSide, label, from, to, extra = {}) => {
    const e = L.arm(name, Math.floor(wx) - ANCHOR.x, Math.floor(wy) - ANCHOR.y, pickupSide, extra);
    routes.push({ inserter: e.entity_number, label, sourceEntity: from.entity_number, destEntity: to.entity_number, ...(extra.filters ? { filters: extra.filters.map(f => f.name) } : {}), ...(extra.control_behavior ? { cap: MASH_CAP } : {}) });
    return e;
  };
  const chest = (name, wx, wy) => at(name, wx, wy);
  // ---- mash: bulk filter arm on the east face of each chamber, red wire to its crate, enabled while the crate holds fewer than the cap ----
  const PM1 = chest('passive-provider-chest', 169.5, 56.5), PM2 = chest('passive-provider-chest', 165.5, 60.5);
  const mash1 = ins(MASH_ARM, 168.5, 56.5, W, 'YP1 -> PM1 (yumako-mash only, enabled while PM1 holds fewer than ' + MASH_CAP + ')', YP1, PM1, { ...filters(['yumako-mash']), control_behavior: condition('yumako-mash', MASH_CAP) });
  const mash2 = ins(MASH_ARM, 164.5, 60.5, W, 'YP2 -> PM2 (yumako-mash only, enabled while PM2 holds fewer than ' + MASH_CAP + ')', YP2, PM2, { ...filters(['yumako-mash']), control_behavior: condition('yumako-mash', MASH_CAP) });
  // ---- seeds (and the spoilage a long blockage leaves in a chamber) ----
  const S1 = chest('passive-provider-chest', 166.5, 53.5), S2 = chest('passive-provider-chest', 162.5, 63.5);
  const seed1 = ins('fast-inserter', 166.5, 54.5, S, 'YP1 -> S1 (yumako-seed, spoilage)', YP1, S1, filters(SEED_ARM_FILTER));
  const seed2 = ins('fast-inserter', 162.5, 62.5, N, 'YP2 -> S2 (yumako-seed, spoilage)', YP2, S2, filters(SEED_ARM_FILTER));
  // ---- fuel: requester crates asking for two minutes of nutrients, one fast inserter each ----
  const request = { request_filters: { sections: [{ index: 1, filters: [{ index: 1, type: 'item', name: 'nutrients', quality: 'normal', comparator: '=', count: z.requestNutrients }] }] } };
  const RQN1 = chest('requester-chest', 166.5, 59.5), RQN2 = chest('requester-chest', 159.5, 60.5);
  RQN1.request_filters = request.request_filters; RQN2.request_filters = JSON.parse(JSON.stringify(request.request_filters));
  const fuel1 = ins('fast-inserter', 166.5, 58.5, S, 'RQ-N1 -> YP1 (nutrients, fuel)', RQN1, YP1);
  const fuel2 = ins('fast-inserter', 160.5, 60.5, W, 'RQ-N2 -> YP2 (nutrients, fuel)', RQN2, YP2);
  // ---- power: three medium poles; PA (164.5, 58.5) also covers brief 1's two tower inserters ----
  const PA = at('medium-electric-pole', 164.5, 58.5), PB = at('medium-electric-pole', 168.5, 54.5), PC = at('medium-electric-pole', 160.5, 62.5);
  const poles = [PA, PB, PC];
  const wire = (a, connector, b) => { (a.wires ||= []).push([a.entity_number, connector, b.entity_number, connector]); };
  wire(PA, 5, PB); wire(PA, 5, PC);
  wire(mash1, 1, PM1); wire(mash2, 1, PM2);
  // ---- panels (never on row 0 or row 10; none on brief 1's tiles: the tower, RQ-S and their inserters) ----
  const fig = n => Number(n.toFixed(1)), half = n => fig(n / 2);
  const portTile = (wx, wy) => ({ x: Math.floor(wx) - ANCHOR.x, y: Math.floor(wy) - ANCHOR.y });
  const inEntries = [
    { id: 'IN-FRUIT-1', item: 'yumako', kind: 'direct', side: 'west', entity: YP1, world: { x: 164.5, y: 56.5 }, perMinute: half(z.perMinute.yumako), maxPerMinute: fig(z.craftsPerMinuteEach), panelAt: [164.5, 55.5], label: 'fruit T1 east inserter (164.5, 56.5)' },
    { id: 'IN-FRUIT-2', item: 'yumako', kind: 'direct', side: 'north', entity: YP2, world: { x: 162.5, y: 58.5 }, perMinute: half(z.perMinute.yumako), maxPerMinute: fig(z.craftsPerMinuteEach), panelAt: [163.5, 58.5], label: 'fruit T1 south inserter (162.5, 58.5)' },
    { id: 'RQ-N1', item: 'nutrients', kind: 'requester', side: 'south', entity: RQN1, world: { x: 166.5, y: 59.5 }, perMinute: fig(z.perMinute.nutrientsEach), maxPerMinute: fig(z.maxPerMinute.nutrientsEach), request: z.requestNutrients, panelAt: [167.5, 58.5], label: `nutrients RQ-N1 request ${z.requestNutrients}` },
    { id: 'RQ-N2', item: 'nutrients', kind: 'requester', side: 'west', entity: RQN2, world: { x: 159.5, y: 60.5 }, perMinute: fig(z.perMinute.nutrientsEach), maxPerMinute: fig(z.maxPerMinute.nutrientsEach), request: z.requestNutrients, panelAt: [159.5, 61.5], label: `nutrients RQ-N2 request ${z.requestNutrients}` },
  ];
  const outEntries = [
    { id: 'PM1', item: 'yumako-mash', kind: 'provider', side: 'east', entity: PM1, world: { x: 169.5, y: 56.5 }, perMinute: half(z.perMinute['yumako-mash']), maxPerMinute: fig(z.maxPerMinuteEach['yumako-mash']), cap: MASH_CAP, panelAt: [169.5, 57.5], label: `mash PM1 cap ${MASH_CAP}` },
    { id: 'PM2', item: 'yumako-mash', kind: 'provider', side: 'east', entity: PM2, world: { x: 165.5, y: 60.5 }, perMinute: half(z.perMinute['yumako-mash']), maxPerMinute: fig(z.maxPerMinuteEach['yumako-mash']), cap: MASH_CAP, panelAt: [165.5, 61.5], label: `mash PM2 cap ${MASH_CAP}` },
    { id: 'S1', item: 'yumako-seed', kind: 'provider', side: 'north', entity: S1, world: { x: 166.5, y: 53.5 }, perMinute: half(z.perMinute['yumako-seed']), maxPerMinute: fig(z.maxPerMinute['yumako-seed'] / 2), panelAt: [167.5, 54.5], label: 'seeds S1' },
    { id: 'S2', item: 'yumako-seed', kind: 'provider', side: 'south', entity: S2, world: { x: 162.5, y: 63.5 }, perMinute: half(z.perMinute['yumako-seed']), maxPerMinute: fig(z.maxPerMinute['yumako-seed'] / 2), panelAt: [163.5, 62.5], label: 'seeds S2' },
  ];
  const panelOf = (en, dir) => ({ ...en, panel: L.panel(portTile(en.panelAt[0], en.panelAt[1]).x, portTile(en.panelAt[0], en.panelAt[1]).y, `${dir}: ${en.label} ${en.perMinute}/min`, en.item) });
  const inputs = inEntries.map(en => panelOf(en, 'IN')), outputs = outEntries.map(en => panelOf(en, 'OUT'));
  const powerLabel = 'POWER: connect pole (164.5, 58.5)';
  const powerPanel = L.panel(portTile(165.5, 58.5).x, portTile(165.5, 58.5).y, powerLabel, 'medium-electric-pole');
  const d = {
    id: '02-yumako-processing', layout: L, label: 'Yumako processing rev 6 | 2 biochambers x 4 productivity module 2 | 238 mash a minute in two crates, no belts',
    description: `Factorio ${p.gameVersion} Space Age. Closed-loop agricultural science, revision 6 (no belts), brief 2. Fruit comes direct from tower T1 through its two inserters (not in this string). Mash 238 a minute leaves in passive provider crates PM1 and PM2 (a circuit cap holds each at ${MASH_CAP}); seeds 2.4 a minute (and any spoilage) in crates S1 and S2; nutrients (fuel) come by robots into requester crates RQ-N1 and RQ-N2 (request ${z.requestNutrients} each). Connect power to the pole at (164.5, 58.5). Put 10 nutrients in each biochamber before the first fruit. See the README.`,
    icons: ['yumako-mash', 'yumako-seed', 'yumako', 'biochamber'], roles, routes, inputs, outputs,
    power: { entry: PA, panel: powerPanel, label: powerLabel, externalPole: { x: 10, y: 9 }, poles },
    products: ['yumako-mash', 'yumako-seed'], recipes: ['yumako-processing'],
    footprintIncludes: 'all entities, panels, poles and crates; the tower and its two inserters (brief 1) and external supply excluded',
    intendedUse: 'yumako fruit in direct from the tower, nutrients in by robots, yumako mash and yumako seeds out into passive provider crates, from two biochambers with productivity modules',
    targets: TARGETS,
    equipment: { machines: ['biochamber'], inserter: `fast-inserter, ${MASH_ARM}`, transport: 'robots and chests', power: 'medium-electric-pole', modules: MODULES * 2, moduleName: MODULE, beacons: 0, quality: 'normal' },
    sizing: z,
  };
  return assemble(d, p, options);
}

const portTileOf = w => ({ x: Math.floor(w.x) - ANCHOR.x, y: Math.floor(w.y) - ANCHOR.y });
function assemble(d, p, options) {
  assert(/^2\.1\.\d+$/.test(p.gameVersion));
  const L = d.layout, entities = L.entities, b = L.bounds();
  assert.equal(b.x0, 0); assert.equal(b.y0, 0);
  const blueprint = { blueprint: { item: 'blueprint', label: d.label, description: d.description, version: blueprintVersion(p.gameVersion), icons: d.icons.map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities: entities.map(e => ({ ...e })) } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(blueprint.blueprint.entities, p);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: d.footprintIncludes, counts, entities: entities.length, anchor: ANCHOR };
  assert.deepEqual([env.bounds.left, env.bounds.top], [0, 0]);
  const tech = technologyClosure(p, d.products, [...new Set(entities.map(e => e.name))].concat(d.recipes, [MODULE]));
  const power = { entry: d.power.entry.entity_number, panel: d.power.panel.entity_number, label: d.power.label, externalPole: d.power.externalPole, poles: d.power.poles.map(e => e.entity_number) };
  const portInfo = (kind, port) => {
    const e = port.entity, t = e.tile;
    return { id: port.id, item: port.item, kind: port.kind, side: port.side, entity: e.entity_number, entityName: e.name, tile: { x: portTileOf(port.world).x, y: portTileOf(port.world).y }, world: port.world, panel: port.panel.entity_number, label: port.panel.text, perMinute: port.perMinute, maxPerMinute: port.maxPerMinute, ...(port.request ? { request: port.request } : {}), ...(port.cap ? { cap: port.cap } : {}), ...(port.kind === 'direct' ? { note: 'inserter of brief 1 (tower T1), not part of this string; drops into the chamber on this face' } : {}) };
  };
  const inputs = d.inputs.map(x => portInfo('input', x)), outputs = d.outputs.map(x => portInfo('output', x));
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number) || e.recipe, tile: { x: e.tile.x, y: e.tile.y }, world: { x: ANCHOR.x + e.tile.x + 1.5, y: ANCHOR.y + e.tile.y + 1.5 }, direction: e.direction || 0, modules: { name: MODULE, count: MODULES } }));
  const manifest = {
    schema: 1, id: d.id, revision: 6, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint, anchor: ANCHOR,
    inputPorts: inputs, outputPorts: outputs, power, machines, roles: Object.fromEntries(d.roles), routes: d.routes,
    technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing, neighbours: NEIGHBOURS,
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, anchor: ANCHOR, inputs, outputs, power }, tech, layout: L, d };
}
