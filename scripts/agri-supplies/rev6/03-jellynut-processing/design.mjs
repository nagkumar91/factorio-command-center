// Layout of the jellynut processing blueprint of the closed agricultural loop, revision 6 (belt-free, brief 3): the jellynut tower T2 keeps harvesting,
// one biochamber JP1 (recipe jellynut-processing, 4 productivity-module-2) turns the fruit into jelly and seeds. Every hand-off except tower -> chamber is
// passive provider chest -> robots -> requester chest. A pure function of the pinned prototypes. Tiles are WORLD tiles (x east, y south) of the user's
// save; the blueprint string is written relative to its own top-left tile (manifest.worldOrigin), so placing it with that tile on world (184,53) puts
// every entity where the brief says.
//
//   tower T2 (192.5,56.5) tiles x191-193 y55-57; one inserter (190.5,56.5) takes the fruit from the tower into JP1 (188.5,56.5) tiles x187-189 y55-57.
//   Jelly: two filter bulk inserters (186.5,55.5) (186.5,57.5) on JP1's west face drop into the passive provider chests PJ1a (185.5,55.5) and PJ1b
//   (185.5,57.5); each inserter is wired to its own chest and enabled only below 95 jelly (one minute of production). Seeds: a filter inserter (188.5,54.5)
//   into the passive provider S3 (188.5,53.5). Seeds back: requester RQ-S2 (192.5,53.5), request 30, inserter (192.5,54.5) into the tower.
//   Fuel: requester RQ-N3 (188.5,59.5), request 39, filter inserter (188.5,58.5) into JP1. Power: one substation (190..191, 59..60).
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, condition, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, distance, MACHINES } from './lib.mjs';

export const TARGETS = { jelly: 191 };
export const MODULES = { name: 'productivity-module-2', count: 4 };
export const SEED_REQUEST = 30;
export const FUEL_REQUEST = 39;                  // two minutes of nutrients (19.4 a minute)
export const JELLY_CAP = 20;                     // each jelly provider chest is filled only below this: one minute of production per chest
export const JELLY_ARM_FILTER = ['jelly', 'spoilage'];
export const WORLD = { tower: { x: 192.5, y: 56.5 }, chamber: { x: 188.5, y: 56.5 }, fruitArm: { x: 190.5, y: 56.5 }, pj1a: { x: 185.5, y: 55.5 }, pj1b: { x: 185.5, y: 57.5 }, jellyArmA: { x: 186.5, y: 55.5 }, jellyArmB: { x: 186.5, y: 57.5 },
  s3: { x: 188.5, y: 53.5 }, seedArm: { x: 188.5, y: 54.5 }, rqs2: { x: 192.5, y: 53.5 }, returnArm: { x: 192.5, y: 54.5 }, rqn3: { x: 188.5, y: 59.5 }, fuelArm: { x: 188.5, y: 58.5 }, substation: { x: 191, y: 60 } };
// The requesters of the next blueprint (brief 4) and the roboport, for the trip arithmetic and the native test; not part of this blueprint.
export const NEIGHBOURS = { rqj1: { x: 174.5, y: 57.5, request: 262 }, rqj2: { x: 174.5, y: 62.5, request: 119 }, roboport: { x: 173, y: 68 }, nutrientProvider: { x: 183.5, y: 59.5 } };
export const ROBOTS = { speedTilesPerSecond: 0.05 * 2.75 * 60, payload: 3, handlingSeconds: 4 };
export const SIDE = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const DIR_NAME = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' };
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
export const ARM_PER_SECOND = 2.31;   // a fast inserter, one item a swing, chest to chest (a bulk inserter carries at least that; the native run measures the real figure)

// One robot link: from a provider chest to a requester chest, at a rate (per minute).
export function link(name, from, to, ratePerMinute, item) {
  const d = Math.hypot(from.x - to.x, from.y - to.y), trip = 2 * d / ROBOTS.speedTilesPerSecond + ROBOTS.handlingSeconds, perBotMinute = ROBOTS.payload * 60 / trip;
  return { name, item, from, to, distance: Number(d.toFixed(2)), tripSeconds: Number(trip.toFixed(2)), perBotMinute: Number(perBotMinute.toFixed(1)), ratePerMinute: Number(ratePerMinute.toFixed(2)), busyBots: Number((ratePerMinute / perBotMinute).toFixed(2)) };
}

// The arithmetic behind every figure, from the pinned recipe, entities and module.
export function sizing(p) {
  const r = p.recipes['jellynut-processing'], b = p.entities.biochamber, t = r.energy_required, mod = p.modules[MODULES.name].effect, tower = p.entities['agricultural-tower'], plant = p.entities.jellystem;
  const amount = (list, name) => list.find(v => v.name === name);
  const jelly = amount(r.results, 'jelly').amount, seedChance = amount(r.results, 'jellynut-seed').independent_probability ?? amount(r.results, 'jellynut-seed').probability;
  const fruit = amount(r.ingredients, 'jellynut').amount;
  const productivity = b.effect_receiver.base_effect.productivity + MODULES.count * mod.productivity;
  const speed = b.crafting_speed * (1 + MODULES.count * mod.speed), power = watts(b.energy_usage) * (1 + MODULES.count * mod.consumption);
  const jellyPerCraft = jelly * (1 + productivity), seedsPerCraft = seedChance * (1 + productivity);
  const craftsPerMinuteMax = 60 * speed / t, requiredCrafts = TARGETS.jelly / jellyPerCraft;
  const nutrientJ = joules(p.items.nutrients.fuel_value);
  const nutrientsPerMinute = crafts => power * (crafts / craftsPerMinuteMax) / nutrientJ * 60;
  const fruitPerTreeMinute = amount(plant.minable_results, 'jellynut').amount / (plant.growth_ticks / 3600);
  const arm = ARM_PER_SECOND * 60;
  const perMinute = { jellynut: requiredCrafts * fruit, jelly: requiredCrafts * jellyPerCraft, 'jellynut-seed': requiredCrafts * seedsPerCraft, nutrients: nutrientsPerMinute(requiredCrafts) };
  const pj = [WORLD.pj1a, WORLD.pj1b];
  const robots = {
    speedTilesPerSecond: ROBOTS.speedTilesPerSecond, payload: ROBOTS.payload, handlingSeconds: ROBOTS.handlingSeconds,
    links: [
      ...[['PJ1a', pj[0]], ['PJ1b', pj[1]]].flatMap(([n, from]) => [['RQ-J1', NEIGHBOURS.rqj1, 262 / 381], ['RQ-J2', NEIGHBOURS.rqj2, 119 / 381]].map(([m, to, share]) => link(`${n} -> ${m}`, from, to, perMinute.jelly / 2 * share, 'jelly'))),
      link('S3 -> RQ-S2', WORLD.s3, WORLD.rqs2, perMinute['jellynut-seed'], 'jellynut-seed'),
      link('nutrient provider -> RQ-N3', NEIGHBOURS.nutrientProvider, WORLD.rqn3, perMinute.nutrients, 'nutrients'),
    ],
  };
  robots.busyBots = Number(robots.links.reduce((a, l) => a + l.busyBots, 0).toFixed(2));
  return {
    targets: TARGETS, modules: MODULES, speed, productivity, powerWatts: power, recipeTime: t, craftsPerMinuteMax, requiredCraftsPerMinute: requiredCrafts, duty: requiredCrafts / craftsPerMinuteMax,
    perCraft: { jellynut: fruit, jelly: jellyPerCraft, 'jellynut-seed': seedsPerCraft },
    perMinute,
    maxPerMinute: { jellynut: craftsPerMinuteMax * fruit, jelly: craftsPerMinuteMax * jellyPerCraft, 'jellynut-seed': craftsPerMinuteMax * seedsPerCraft, nutrients: nutrientsPerMinute(craftsPerMinuteMax) },
    armsPerMinute: { fruitIn: arm, jellyOut: 2 * arm },
    requests: { 'RQ-S2': SEED_REQUEST, 'RQ-N3': FUEL_REQUEST, nutrientsTwoMinutes: Number((2 * perMinute.nutrients).toFixed(1)), jellyCapPerChest: JELLY_CAP, jellyOneMinutePerChest: Number((perMinute.jelly / 2).toFixed(1)) },
    robots,
    tree: { fruitPerHarvest: amount(plant.minable_results, 'jellynut').amount, growthMinutes: plant.growth_ticks / 3600, fruitPerTreeMinute, treesNeeded: requiredCrafts * fruit / fruitPerTreeMinute, seedsNeeded: requiredCrafts * fruit / amount(plant.minable_results, 'jellynut').amount },
    tower: { radius: tower.radius, inputSlots: tower.input_inventory_size, usage: tower.energy_usage },
    spoilTicks: { jelly: p.items.jelly.spoil_ticks, jellynut: p.items.jellynut.spoil_ticks, nutrients: p.items.nutrients.spoil_ticks },
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  const L = new Layout(), roles = new Map(), routes = [];
  const moduleRequest = [{ id: { name: MODULES.name, quality: 'normal' }, items: { in_inventory: Array.from({ length: MODULES.count }, (_, i) => ({ inventory: 4, stack: i, count: 1 })) } }];
  const request = (item, count) => ({ request_filters: { sections: [{ index: 1, filters: [{ index: 1, name: item, quality: 'normal', comparator: '=', count }] }] } });
  // Tiles below are world tiles, top-left of each entity.
  const tower = L.add('agricultural-tower', 191, 55);
  const jp1 = L.add('biochamber', 187, 55, { recipe: 'jellynut-processing', items: moduleRequest }); roles.set(jp1.entity_number, 'jelly-processing');
  // ---- fruit: one arm on the tower's west face straight into the chamber ----
  const fruitArm = L.fast(190, 56, E);
  routes.push({ inserter: fruitArm.entity_number, label: 'tower -> biochamber (jellynut)', sourceEntity: tower.entity_number, destEntity: jp1.entity_number });
  // ---- jelly: two filter bulk inserters on the chamber's west face into two passive provider chests, each enabled by its own chest below the cap ----
  const pj1a = L.add('passive-provider-chest', 185, 55), pj1b = L.add('passive-provider-chest', 185, 57);
  const jellyArms = [[pj1a, 55], [pj1b, 57]].map(([chest, y]) => L.bulk(186, y, E, { ...filters(JELLY_ARM_FILTER), control_behavior: condition('jelly', JELLY_CAP) }));
  jellyArms.forEach((a, i) => routes.push({ inserter: a.entity_number, label: 'biochamber -> jelly provider chest (jelly, spoilage if it ever stands; only while the chest holds under ' + JELLY_CAP + ' jelly)', sourceEntity: jp1.entity_number, destEntity: [pj1a, pj1b][i].entity_number, filters: JELLY_ARM_FILTER, circuit: { chest: [pj1a, pj1b][i].entity_number, signal: 'jelly', comparator: '<', constant: JELLY_CAP } }));
  // ---- seeds out: a filtered arm on the chamber's north face into the provider chest S3 ----
  const s3 = L.add('passive-provider-chest', 188, 53);
  const seedArm = L.fast(188, 54, S, filters(['jellynut-seed']));
  routes.push({ inserter: seedArm.entity_number, label: 'biochamber -> provider chest S3 (jellynut-seed only)', sourceEntity: jp1.entity_number, destEntity: s3.entity_number, filters: ['jellynut-seed'] });
  // ---- seeds back: requester RQ-S2 (30 seeds) and an arm south into the tower's input ----
  const rqs2 = L.add('requester-chest', 192, 53, request('jellynut-seed', SEED_REQUEST));
  const returnArm = L.fast(192, 54, N);
  routes.push({ inserter: returnArm.entity_number, label: 'requester chest RQ-S2 -> tower (jellynut-seed)', sourceEntity: rqs2.entity_number, destEntity: tower.entity_number });
  // ---- fuel: requester RQ-N3 (39 nutrients) and a filtered arm (nutrients only) north into the chamber ----
  const rqn3 = L.add('requester-chest', 188, 59, request('nutrients', FUEL_REQUEST));
  const fuelArm = L.fast(188, 58, S, filters(['nutrients']));
  routes.push({ inserter: fuelArm.entity_number, label: 'requester chest RQ-N3 -> biochamber (nutrients, fuel)', sourceEntity: rqn3.entity_number, destEntity: jp1.entity_number, filters: ['nutrients'] });
  // ---- power: one substation, the entry ----
  const sub = L.add('substation', 190, 59);
  // ---- wires (2.1: stored once, at the source entity): each jelly chest to its own inserter, red circuit connector ----
  const wire = (a, b) => { (a.wires ||= []).push([a.entity_number, 1, b.entity_number, 1]); };
  wire(pj1a, jellyArms[0]); wire(pj1b, jellyArms[1]);
  // ---- ports and panels ----
  const fig = n => Number(n.toFixed(2)), fig1 = n => Number(n.toFixed(1));
  const half = x => fig1(x / 2);
  const portDefs = [
    { id: 'IN-1', io: 'in', item: 'nutrients', kind: 'requester-chest', side: 'south', entity: rqn3, request: FUEL_REQUEST, perMinute: fig1(z.perMinute.nutrients), maxPerMinute: fig1(z.maxPerMinute.nutrients), panelAt: [189, 59], name: 'RQ-N3 (requester chest, nutrients 39, the chamber\'s fuel)' },
    { id: 'IN-2', io: 'in', item: 'jellynut-seed', kind: 'requester-chest', side: 'north', entity: rqs2, request: SEED_REQUEST, perMinute: fig(z.perMinute['jellynut-seed']), maxPerMinute: fig(z.maxPerMinute['jellynut-seed']), panelAt: [193, 54], name: 'RQ-S2 (requester chest, jellynut-seed 30, seeds back to the tower)' },
    { id: 'OUT-1', io: 'out', item: 'jelly', kind: 'provider-chest', side: 'west', entity: pj1a, perMinute: half(z.perMinute.jelly), maxPerMinute: half(Math.min(z.maxPerMinute.jelly, z.armsPerMinute.jellyOut)), panelAt: [184, 55], name: 'PJ1a (passive provider chest, jelly, enabled below 95)' },
    { id: 'OUT-2', io: 'out', item: 'jelly', kind: 'provider-chest', side: 'west', entity: pj1b, perMinute: half(z.perMinute.jelly), maxPerMinute: half(Math.min(z.maxPerMinute.jelly, z.armsPerMinute.jellyOut)), panelAt: [184, 57], name: 'PJ1b (passive provider chest, jelly, enabled below 95)' },
    { id: 'OUT-3', io: 'out', item: 'jellynut-seed', kind: 'provider-chest', side: 'north', entity: s3, perMinute: fig(z.perMinute['jellynut-seed']), maxPerMinute: fig(z.maxPerMinute['jellynut-seed']), panelAt: [189, 54], name: 'S3 (passive provider chest, jellynut-seed)' },
  ];
  const panels = portDefs.map(d => ({ ...d, panel: L.panel(d.panelAt[0], d.panelAt[1], `${d.io === 'in' ? 'IN' : 'OUT'}: ${d.item} ${d.perMinute}/min`, d.item) }));
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(192, 59, powerLabel, 'substation');
  const worldEntities = L.entities.map(e => ({ number: e.entity_number, name: e.name, tile: { ...e.tile } }));
  const d = {
    id: '03-jellynut-processing', layout: L, label: 'Jellynut processing rev 6 | tower T2 + 1 biochamber | 191 jelly a minute, crates only',
    description: `Factorio ${p.gameVersion} Space Age, revision 6 (no belts). Place with its top-left tile on world tile (184,53): the tower T2 stands at (192.5,56.5) in the south-west corner of the natural jellynut soil. The biochamber JP1 (188.5,56.5) carries 4 productivity-module-2 (item request; bots insert them). Fuel: requester RQ-N3 (188.5,59.5) asks for 39 nutrients. Jelly leaves into the passive provider chests PJ1a (185.5,55.5) and PJ1b (185.5,57.5), each filled only below ${JELLY_CAP} jelly. Seeds go through S3 (188.5,53.5) and the requester RQ-S2 (192.5,53.5, 30 seeds) to the tower. Connect power to the substation. See the README for ports and rates.`,
    icons: ['jelly', 'jellynut-seed', 'jellynut', 'biochamber'], roles, routes, ports: panels,
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPoleWorld: { x: 186, y: 62 } },
    products: ['jelly', 'jellynut-seed'], recipes: ['jellynut-processing'],
    footprintIncludes: 'all entities, panels, substation and chests; external supply excluded',
    intendedUse: 'jellynut tower T2 harvest to jelly (bioflux ingredient) and seeds (back to the tower) in one biochamber with productivity modules, every hand-off by logistic chests',
    targets: TARGETS,
    equipment: { machines: ['biochamber', 'agricultural-tower'], inserter: 'fast-inserter, bulk-inserter (jelly)', transport: 'none (no belts)', power: 'substation', modules: MODULES.count + ' x ' + MODULES.name, beacons: 0, quality: 'normal', logistic: 'passive-provider-chest, requester-chest' },
    sizing: z, world: worldEntities,
    lines: { jellyChests: [pj1a.entity_number, pj1b.entity_number], seedChest: s3.entity_number, requesters: { seeds: rqs2.entity_number, nutrients: rqn3.entity_number }, jellyArms: jellyArms.map(a => a.entity_number) },
  };
  return assemble(d, p, options);
}

function assemble(d, p, options) {
  assert(/^2\.1\.\d+$/.test(p.gameVersion));
  const L = d.layout, b = L.bounds(), ox = b.x0, oy = b.y0;
  // Translate to the blueprint's own origin (top-left tile 0,0). World = relative + worldOrigin.
  const entities = L.entities.map(e => ({ ...e, position: { x: e.position.x - ox, y: e.position.y - oy } }));
  for (const [i, e] of entities.entries()) Object.defineProperty(e, 'tile', { value: { x: L.entities[i].tile.x - ox, y: L.entities[i].tile.y - oy, s: L.entities[i].tile.s }, enumerable: false });
  const rel = e => entities[e.entity_number - 1];
  const worldOrigin = { x: ox, y: oy };
  const blueprint = { blueprint: { item: 'blueprint', label: d.label, description: d.description, version: blueprintVersion(p.gameVersion), icons: d.icons.map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities: entities.map(e => ({ ...e })) } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(blueprint.blueprint.entities, p);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: d.footprintIncludes, counts, entities: entities.length, worldOrigin, worldBounds: { x0: ox, y0: oy, x1: ox + env.width - 1, y1: oy + env.height - 1 } };
  assert.deepEqual([env.bounds.left, env.bounds.top], [0, 0], 'the envelope starts at the blueprint origin');
  const tech = technologyClosure(p, d.products, [...new Set(entities.map(e => e.name))].concat(d.recipes, [d_modulesRecipe()]));
  const sub = rel(d.power.entry);
  const power = { entry: sub.entity_number, panel: d.power.panel.entity_number, label: d.power.label, externalPole: { x: d.power.externalPoleWorld.x - ox, y: d.power.externalPoleWorld.y - oy }, externalPoleWorld: d.power.externalPoleWorld, poles: [sub.entity_number] };
  const ports = d.ports.map(pt => {
    const e = rel(pt.entity), t = e.tile, v = SIDE[pt.side];
    const world = { x: t.x + ox + 0.5, y: t.y + oy + 0.5 };
    return { id: pt.id, io: pt.io, item: pt.item, kind: pt.kind, name: pt.name, side: pt.side, request: pt.request, entity: e.entity_number, tile: { x: t.x, y: t.y }, worldTile: { x: t.x + ox, y: t.y + oy }, worldCentre: world, vector: v, panel: pt.panel.entity_number, label: pt.panel.text, perMinute: pt.perMinute, maxPerMinute: pt.maxPerMinute };
  });
  const inputs = ports.filter(x => x.io === 'in'), outputs = ports.filter(x => x.io === 'out');
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number) || e.recipe, tile: { x: e.tile.x, y: e.tile.y }, direction: e.direction || 0 }));
  const towerE = entities.find(e => e.name === 'agricultural-tower');
  const manifest = {
    schema: 1, id: d.id, revision: 6, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint, worldOrigin,
    tower: { entity: towerE.entity_number, world: { x: towerE.position.x + ox, y: towerE.position.y + oy } },
    inputPorts: inputs, outputPorts: outputs, power, machines, roles: Object.fromEntries(d.roles), routes: d.routes,
    technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing, lines: d.lines,
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, worldOrigin, inputs, outputs, power }, tech, layout: L, entities, d };
}
function d_modulesRecipe() { return MODULES.name; }
