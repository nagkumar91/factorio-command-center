// Layout of the jellynut processing line of the closed agricultural loop (brief 3): the jellynut tower T2 keeps harvesting, one biochamber
// (recipe jellynut-processing, 4 productivity-module-2) turns the fruit into jelly and seeds, the seeds go back to the tower.
// A pure function of the pinned prototypes. Tiles are WORLD tiles (x east, y south) of the user's save; the blueprint string is written
// relative to its own top-left tile (manifest.worldOrigin), so placing it with that tile on world (180,53) puts every entity where the brief says.
//
//   tower T2 (192.5,56.5): two fruit arms on its west face (190.5,55.5) (190.5,57.5) onto the fruit belt x=189.5 (y 55.5..57.5, south), the
//   input arm (188.5,57.5) into the chamber JP1 (186.5,57.5); two filtered jelly arms on the west face (184.5,56.5) (184.5,58.5) onto the belt
//   (183.5,56.5) (183.5,58.5), west along y=57.5 to the exit J-OUT (180.5,57.5); a filtered seed arm (186.5,55.5) into the provider chest
//   (186.5,54.5); the requester chest (192.5,53.5) (jellynut-seed 30) and the arm (192.5,54.5) south into the tower; the fuel arm (185.5,55.5)
//   from the nutrients entrance belt N3 (185.5,54.5).
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, distance, MACHINES } from './lib.mjs';

export const TARGETS = { jelly: 191 };
export const MODULES = { name: 'productivity-module-2', count: 4 };
export const SEED_REQUEST = 30;
export const JELLY_ARM_FILTER = ['jelly', 'spoilage'];
export const WORLD = { tower: { x: 192.5, y: 56.5 }, chamber: { x: 186.5, y: 57.5 }, n3: { x: 185.5, y: 54.5 }, jOut: { x: 180.5, y: 57.5 }, seedsChest: { x: 186.5, y: 54.5 }, requester: { x: 192.5, y: 53.5 } };
export const SIDE = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const DIR_NAME = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' };
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
export const ARM_PER_SECOND = 2.31;   // a fast inserter, no stack bonus, chest to chest (the native run measures the real figure)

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
  return {
    targets: TARGETS, modules: MODULES, speed, productivity, powerWatts: power, recipeTime: t, craftsPerMinuteMax, requiredCraftsPerMinute: requiredCrafts, duty: requiredCrafts / craftsPerMinuteMax,
    perCraft: { jellynut: fruit, jelly: jellyPerCraft, 'jellynut-seed': seedsPerCraft },
    perMinute: { jellynut: requiredCrafts * fruit, jelly: requiredCrafts * jellyPerCraft, 'jellynut-seed': requiredCrafts * seedsPerCraft, nutrients: nutrientsPerMinute(requiredCrafts) },
    maxPerMinute: { jellynut: craftsPerMinuteMax * fruit, jelly: craftsPerMinuteMax * jellyPerCraft, 'jellynut-seed': craftsPerMinuteMax * seedsPerCraft, nutrients: nutrientsPerMinute(craftsPerMinuteMax) },
    armsPerMinute: { fruitIn: 2 * arm, jellyOut: 2 * arm },
    tree: { fruitPerHarvest: amount(plant.minable_results, 'jellynut').amount, growthMinutes: plant.growth_ticks / 3600, fruitPerTreeMinute, treesNeeded: requiredCrafts * fruit / fruitPerTreeMinute, seedsNeeded: requiredCrafts * fruit / amount(plant.minable_results, 'jellynut').amount },
    tower: { radius: tower.radius, inputSlots: tower.input_inventory_size, usage: tower.energy_usage },
    spoilTicks: { jelly: p.items.jelly.spoil_ticks, jellynut: p.items.jellynut.spoil_ticks, nutrients: p.items.nutrients.spoil_ticks },
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  const L = new Layout(), roles = new Map(), routes = [];
  const moduleRequest = [{ id: { name: MODULES.name, quality: 'normal' }, items: { in_inventory: Array.from({ length: MODULES.count }, (_, i) => ({ inventory: 4, stack: i, count: 1 })) } }];
  // Tiles below are world tiles, top-left of each entity.
  const tower = L.add('agricultural-tower', 191, 55);
  const jp1 = L.add('biochamber', 185, 56, { recipe: 'jellynut-processing', items: moduleRequest }); roles.set(jp1.entity_number, 'jelly-processing');
  // ---- fruit: two arms on the tower's west face, a three-tile belt south, one input arm into the chamber ----
  const fruitBelts = [L.belt(189, 55, S), L.belt(189, 56, S), L.belt(189, 57, S)];
  const fruitArmA = L.fast(190, 55, E), fruitArmB = L.fast(190, 57, E);
  routes.push({ inserter: fruitArmA.entity_number, label: 'tower -> fruit belt (jellynut)', sourceEntity: tower.entity_number, destBelts: [fruitBelts[0].entity_number] });
  routes.push({ inserter: fruitArmB.entity_number, label: 'tower -> fruit belt (jellynut)', sourceEntity: tower.entity_number, destBelts: [fruitBelts[2].entity_number] });
  const inputArm = L.fast(188, 57, E);
  routes.push({ inserter: inputArm.entity_number, label: 'fruit belt -> biochamber (jellynut)', sourceBelts: [fruitBelts[2].entity_number], destEntity: jp1.entity_number });
  // ---- jelly: two filtered arms on the chamber's west face, belt west along row 57 to the exit J-OUT, which turns south ----
  const jellyIn = [L.belt(183, 56, S), L.belt(183, 58, N)], jellyRun = [L.belt(183, 57, W), L.belt(182, 57, W), L.belt(181, 57, W)], jellyExit = L.belt(180, 57, S);
  const jellyArms = [L.fast(184, 56, E, filters(JELLY_ARM_FILTER)), L.fast(184, 58, E, filters(JELLY_ARM_FILTER))];
  jellyArms.forEach((a, i) => routes.push({ inserter: a.entity_number, label: 'biochamber -> jelly belt (jelly only, spoilage if it ever stands)', sourceEntity: jp1.entity_number, destBelts: [jellyIn[i].entity_number], filters: JELLY_ARM_FILTER }));
  // ---- seeds out: a filtered arm on the chamber's north face into the provider chest ----
  const seedChest = L.add('passive-provider-chest', 186, 54);
  const seedArm = L.fast(186, 55, S, filters(['jellynut-seed']));
  routes.push({ inserter: seedArm.entity_number, label: 'biochamber -> provider chest (jellynut-seed only)', sourceEntity: jp1.entity_number, destEntity: seedChest.entity_number, filters: ['jellynut-seed'] });
  // ---- seeds back: requester chest (30 seeds) and an arm south into the tower's input ----
  const requester = L.add('requester-chest', 192, 53, { request_filters: { sections: [{ index: 1, filters: [{ index: 1, name: 'jellynut-seed', quality: 'normal', comparator: '=', count: SEED_REQUEST }] }] } });
  const returnArm = L.fast(192, 54, N);
  routes.push({ inserter: returnArm.entity_number, label: 'requester chest -> tower (jellynut-seed)', sourceEntity: requester.entity_number, destEntity: tower.entity_number });
  // ---- fuel: the nutrients entrance belt N3 and a filtered arm (nutrients only) into the chamber ----
  const n3 = L.belt(185, 54, S);
  const fuelArm = L.fast(185, 55, N, filters(['nutrients']));
  routes.push({ inserter: fuelArm.entity_number, label: 'nutrients belt -> biochamber (fuel)', sourceBelts: [n3.entity_number], destEntity: jp1.entity_number, filters: ['nutrients'] });
  // ---- power: one substation, the entry ----
  const sub = L.add('substation', 188, 59);
  // ---- ports and panels (never on the top row: a panel's selection box reaches above its tile) ----
  const fig = n => Number(n.toFixed(2)), fig1 = n => Number(n.toFixed(1));
  const portDefs = [
    { id: 'IN-1', io: 'in', item: 'nutrients', kind: 'belt', side: 'north', entity: n3, perMinute: fig1(z.perMinute.nutrients), maxPerMinute: fig1(z.maxPerMinute.nutrients), panelAt: [187, 55], name: 'N3 (nutrients, the chamber\'s fuel)' },
    { id: 'IN-2', io: 'in', item: 'jellynut-seed', kind: 'requester-chest', side: 'north', entity: requester, perMinute: fig(z.perMinute['jellynut-seed']), maxPerMinute: fig(z.maxPerMinute['jellynut-seed']), panelAt: [193, 54], name: 'requester chest (jellynut-seed 30, seeds back to the tower)' },
    { id: 'OUT-1', io: 'out', item: 'jelly', kind: 'belt', side: 'south', entity: jellyExit, perMinute: fig1(z.perMinute.jelly), maxPerMinute: fig1(Math.min(z.maxPerMinute.jelly, z.armsPerMinute.jellyOut)), panelAt: [181, 56], name: 'J-OUT (jelly)' },
    { id: 'OUT-2', io: 'out', item: 'jellynut-seed', kind: 'provider-chest', side: 'north', entity: seedChest, perMinute: fig(z.perMinute['jellynut-seed']), maxPerMinute: fig(z.maxPerMinute['jellynut-seed']), panelAt: [187, 54], name: 'provider chest (jellynut-seed)' },
  ];
  const panels = portDefs.map(d => ({ ...d, panel: L.panel(d.panelAt[0], d.panelAt[1], `${d.io === 'in' ? 'IN' : 'OUT'}: ${d.item} ${d.perMinute}/min`, d.item) }));
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(190, 59, powerLabel, 'substation');
  const worldEntities = L.entities.map(e => ({ number: e.entity_number, name: e.name, tile: { ...e.tile } }));
  const d = {
    id: '03-jellynut-processing', layout: L, label: 'Jellynut processing | tower T2 + 1 biochamber | 191 jelly a minute, seeds back to the tower',
    description: `Factorio ${p.gameVersion} Space Age. Place with its top-left tile on world tile (180,53): the tower T2 stands at (192.5,56.5) in the south-west corner of the natural jellynut soil. The biochamber JP1 carries 4 productivity-module-2 (item request; bots insert them). Fuel: nutrients belt N3 (north edge, 185.5,54.5). Jelly leaves on the belt exit J-OUT (180.5,57.5, flowing south). Seeds go through the provider chest (186.5,54.5) to the requester chest (192.5,53.5) and the tower. Connect power to the substation. See the README for ports and rates.`,
    icons: ['jelly', 'jellynut-seed', 'jellynut', 'biochamber'], roles, routes, ports: panels,
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPoleWorld: { x: 186, y: 62 } },
    products: ['jelly', 'jellynut-seed'], recipes: ['jellynut-processing'],
    footprintIncludes: 'all entities, panels, substation, chests and belts; external supply excluded',
    intendedUse: 'jellynut tower T2 harvest to jelly (bioflux ingredient) and seeds (back to the tower) in one biochamber with productivity modules',
    targets: TARGETS,
    equipment: { machines: ['biochamber', 'agricultural-tower'], inserter: 'fast-inserter', transport: 'fast-transport-belt', power: 'substation', modules: MODULES.count + ' x ' + MODULES.name, beacons: 0, quality: 'normal', logistic: 'passive-provider-chest, requester-chest' },
    sizing: z, world: worldEntities,
    lines: { fruit: fruitBelts.map(e => e.entity_number), jellyEntries: jellyIn.map(e => e.entity_number), jellyExit: jellyExit.entity_number, nutrients: n3.entity_number },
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
    const contact = { x: t.x + v[0], y: t.y + v[1] };
    const approach = [0, 1, 2].map(k => ({ x: contact.x + v[0] * k, y: contact.y + v[1] * k }));
    const flow = pt.kind === 'belt' ? DIR_NAME[e.direction || 0] : undefined;
    const world = { x: t.x + ox + 0.5, y: t.y + oy + 0.5 };
    return { id: pt.id, io: pt.io, item: pt.item, kind: pt.kind, name: pt.name, side: pt.side, flow, entity: e.entity_number, tile: { x: t.x, y: t.y }, worldTile: { x: t.x + ox, y: t.y + oy }, worldCentre: world, externalContact: contact, vector: v, approach, panel: pt.panel.entity_number, label: pt.panel.text, perMinute: pt.perMinute, maxPerMinute: pt.maxPerMinute };
  });
  const inputs = ports.filter(x => x.io === 'in'), outputs = ports.filter(x => x.io === 'out');
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number) || e.recipe, tile: { x: e.tile.x, y: e.tile.y }, direction: e.direction || 0 }));
  const towerE = entities.find(e => e.name === 'agricultural-tower');
  const manifest = {
    schema: 1, id: d.id, revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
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
