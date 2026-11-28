// Layout of the Gleba yumako processing line: yumako fruit in, yumako mash and yumako seeds out. A pure function of the pinned prototypes.
// Tiles (x east, y south), 8 x 6. One biochamber (recipe yumako-processing), fed by two fast inserters (fruit) and one (nutrients, its fuel),
// emptied by three filtered fast inserters (mash) and one filtered fast inserter (seeds).
//
// See the README for the picture (it is drawn from the entities). Biochamber (3,0); fruit belt (0,0), (1,0)-(1,2) and arms (2,1), (2,2); nutrients
// belt (3,5)-(3,4) and arm (3,3); seed arm (5,3), belt (5,4)-(5,5); mash arms (6,0)-(6,2) onto the belt (7,0)-(7,2), exit (7,2); substation (0,3).
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, distance, MACHINES } from './lib.mjs';

export const TARGETS = { 'yumako-mash': 300 };
// Yumako mash spoils (in 3 minutes) into spoilage. A mash exit blocked for longer leaves spoilage in the biochamber's output slot, where an arm
// that takes only mash would never reach it and the machine would stay full for good (native finding). The mash arms therefore take spoilage too.
export const MASH_ARM_FILTER = ['yumako-mash', 'spoilage'];
export const SIDE = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const DIR_NAME = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' };
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };

// The arithmetic behind the machine count and every figure, from the pinned recipe and entities.
export function sizing(p) {
  const r = p.recipes['yumako-processing'], b = p.entities.biochamber, t = r.energy_required;
  const amount = (list, name) => list.find(v => v.name === name);
  const mash = amount(r.results, 'yumako-mash').amount, seedChance = amount(r.results, 'yumako-seed').independent_probability ?? amount(r.results, 'yumako-seed').probability;
  const fruit = amount(r.ingredients, 'yumako').amount;
  const productivity = b.effect_receiver.base_effect.productivity, speed = b.crafting_speed;
  const mashPerCraft = mash * (1 + productivity), seedsPerCraft = seedChance * (1 + productivity);
  const craftsPerMinuteEach = 60 * speed / t;
  const requiredCrafts = TARGETS['yumako-mash'] / mashPerCraft;
  const machines = Math.ceil(requiredCrafts / craftsPerMinuteEach - 1e-9);
  const nutrientsPerMinuteAt = crafts => watts(b.energy_usage) * (crafts / craftsPerMinuteEach / machines) * machines / joules(p.items.nutrients.fuel_value) * 60;
  const nutrientsAtTarget = nutrientsPerMinuteAt(requiredCrafts), nutrientsAtMax = nutrientsPerMinuteAt(craftsPerMinuteEach * machines);
  // Carbon fiber, for the README: what the mash is for.
  const cf = p.recipes['carbon-fiber'], cfMash = amount(cf.ingredients, 'yumako-mash').amount;
  return {
    targets: TARGETS, speed, baseProductivity: productivity, recipeTime: t, categories: r.categories, machineCategories: b.crafting_categories,
    requiredCraftsPerMinute: { 'yumako-processing': requiredCrafts }, craftsPerMinuteEach: { 'yumako-processing': craftsPerMinuteEach }, machinesNeeded: { 'yumako-processing': machines },
    perCraft: { yumako: fruit, 'yumako-mash': mashPerCraft, 'yumako-seed': seedsPerCraft, nutrients: null },
    perMinute: { yumako: requiredCrafts * fruit, 'yumako-mash': requiredCrafts * mashPerCraft, 'yumako-seed': requiredCrafts * seedsPerCraft, nutrients: nutrientsAtTarget },
    maxPerMinute: { yumako: craftsPerMinuteEach * machines * fruit, 'yumako-mash': craftsPerMinuteEach * machines * mashPerCraft, 'yumako-seed': craftsPerMinuteEach * machines * seedsPerCraft, nutrients: nutrientsAtMax },
    utilization: requiredCrafts / (craftsPerMinuteEach * machines), carbonFiberPerMinute: TARGETS['yumako-mash'] / cfMash, mashPerCarbonFiber: cfMash,
    fruitIfNoBaseProductivity: TARGETS['yumako-mash'] / mash,
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  assert.equal(z.machinesNeeded['yumako-processing'], 1);
  const L = new Layout(), roles = new Map(), routes = [];
  const machine = L.add('biochamber', 3, 0, { recipe: 'yumako-processing' }); roles.set(machine.entity_number, 'processing');
  // ---- fruit: belt in from the west edge (row 0), turns south down column 1, two arms on rows 1 and 2 ----
  const fruitEntrance = L.belt(0, 0, E), fruitTurn = L.belt(1, 0, S), fruitMid = L.belt(1, 1, S), fruitEnd = L.belt(1, 2, S);
  const fruitArm1 = L.fast(2, 1, W), fruitArm2 = L.fast(2, 2, W);
  routes.push({ inserter: fruitArm1.entity_number, label: 'fruit belt -> biochamber (yumako)', sourceBelts: [fruitMid.entity_number], destEntity: machine.entity_number });
  routes.push({ inserter: fruitArm2.entity_number, label: 'fruit belt -> biochamber (yumako)', sourceBelts: [fruitEnd.entity_number], destEntity: machine.entity_number });
  // ---- nutrients (the biochamber's fuel): its own belt in from the south edge, ends in front of its arm ----
  const nutrientsEntrance = L.belt(3, 5, N), nutrientsEnd = L.belt(3, 4, N);
  const nutrientsArm = L.fast(3, 3, S); routes.push({ inserter: nutrientsArm.entity_number, label: 'nutrients belt -> biochamber (fuel)', sourceBelts: [nutrientsEnd.entity_number], destEntity: machine.entity_number });
  // ---- seeds: one filtered arm on the south side onto a two-tile exit belt to the south edge ----
  const seedArm = L.fast(5, 3, N, filters(['yumako-seed'])), seedBelt = L.belt(5, 4, S), seedExit = L.belt(5, 5, S);
  routes.push({ inserter: seedArm.entity_number, label: 'biochamber -> seed belt (yumako-seed only)', sourceEntity: machine.entity_number, destBelts: [seedBelt.entity_number], filters: ['yumako-seed'] });
  // ---- mash: three filtered arms on the east side onto a belt down column 7, exit at the east edge ----
  const mashBelts = [L.belt(7, 0, S), L.belt(7, 1, S)], mashExit = L.belt(7, 2, E);
  [0, 1, 2].forEach(y => { const a = L.fast(6, y, W, filters(MASH_ARM_FILTER)); routes.push({ inserter: a.entity_number, label: 'biochamber -> mash belt (yumako-mash only)', sourceEntity: machine.entity_number, destBelts: [[...mashBelts, mashExit][y].entity_number], filters: MASH_ARM_FILTER }); });
  // ---- power: one substation, the entry ----
  const sub = L.add('substation', 0, 3);
  // ---- panels (never on row 0: a panel's selection box reaches above its tile and would grow the footprint) ----
  const fig = n => Number(n.toFixed(1));
  const inEntries = [
    { id: 'IN-1', item: 'yumako', kind: 'belt', side: 'west', entity: fruitEntrance, perMinute: fig(z.perMinute.yumako), maxPerMinute: fig(z.maxPerMinute.yumako), panelAt: [0, 1] },
    { id: 'IN-2', item: 'nutrients', kind: 'belt', side: 'south', entity: nutrientsEntrance, perMinute: fig(z.perMinute.nutrients), maxPerMinute: fig(z.maxPerMinute.nutrients), panelAt: [2, 5] },
  ];
  const inputs = inEntries.map(en => ({ ...en, panel: L.panel(en.panelAt[0], en.panelAt[1], `IN: ${en.item} ${en.perMinute}/min`, en.item) }));
  const outEntries = [
    { id: 'OUT-1', item: 'yumako-mash', kind: 'belt', side: 'east', entity: mashExit, perMinute: fig(z.perMinute['yumako-mash']), maxPerMinute: fig(z.maxPerMinute['yumako-mash']), panelAt: [7, 3] },
    { id: 'OUT-2', item: 'yumako-seed', kind: 'belt', side: 'south', entity: seedExit, perMinute: fig(z.perMinute['yumako-seed']), maxPerMinute: fig(z.maxPerMinute['yumako-seed']), panelAt: [6, 5] },
  ];
  const outputs = outEntries.map(en => ({ ...en, panel: L.panel(en.panelAt[0], en.panelAt[1], `OUT: ${en.item} ${en.perMinute}/min`, en.item) }));
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(0, 5, powerLabel, 'substation');
  const d = {
    id: 'processing', layout: L, label: 'Yumako processing | 1 biochamber | 300 yumako mash a minute, seeds back to the farm',
    description: `Factorio ${p.gameVersion} Space Age, Gleba. West: yumako fruit belt (top row); south: nutrients belt (the biochamber's fuel, third column) in and yumako seeds on a second belt out; east: yumako mash on one belt exit. Connect power to the substation. Fixed recipe, no modules, beacons or circuits. See the README for ports and rates.`,
    icons: ['yumako-mash', 'yumako-seed', 'yumako', 'biochamber'], roles, routes, inputs, outputs,
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPole: { x: -2, y: 4 } },
    products: ['yumako-mash', 'yumako-seed'], recipes: ['yumako-processing'],
    footprintIncludes: 'all entities, panels, substation and belts; external supply excluded',
    intendedUse: 'yumako fruit in, yumako mash for carbon fiber on one belt exit and yumako seeds for the farm on a second, from one biochamber',
    targets: TARGETS,
    equipment: { machines: ['biochamber'], inserter: 'fast-inserter', transport: 'fast-transport-belt', power: 'substation', modules: 0, beacons: 0, quality: 'normal' },
    sizing: z,
  };
  return assemble(d, p, options);
}

function assemble(d, p, options) {
  assert(/^2\.1\.\d+$/.test(p.gameVersion));
  const L = d.layout, entities = L.entities, b = L.bounds();
  assert.equal(b.x0, 0); assert.equal(b.y0, 0);
  const blueprint = { blueprint: { item: 'blueprint', label: d.label, description: d.description, version: blueprintVersion(p.gameVersion), icons: d.icons.map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities: entities.map(e => ({ ...e })) } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(blueprint.blueprint.entities, p);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: d.footprintIncludes, counts, entities: entities.length };
  assert.deepEqual([env.bounds.left, env.bounds.top], [0, 0]);
  const tech = technologyClosure(p, d.products, [...new Set(entities.map(e => e.name))].concat(d.recipes));
  const poles = entities.filter(e => e.name === 'substation');
  const power = { entry: d.power.entry.entity_number, panel: d.power.panel.entity_number, label: d.power.label, externalPole: d.power.externalPole, poles: poles.map(e => e.entity_number) };
  const portInfo = (kind, port) => {
    const v = SIDE[port.side], e = port.entity, t = e.tile, contact = { x: t.x + v[0], y: t.y + v[1] };
    const approach = [0, 1, 2].map(k => ({ x: contact.x + v[0] * k, y: contact.y + v[1] * k }));
    const inward = { west: 4, east: 12, north: 8, south: 0 }[port.side], outward = { west: 12, east: 4, north: 0, south: 8 }[port.side];
    return { id: port.id, item: port.item, kind: port.kind, side: port.side, flow: DIR_NAME[kind === 'input' ? inward : outward], entity: e.entity_number, tile: { x: t.x, y: t.y }, externalContact: contact, vector: v, approach, panel: port.panel.entity_number, label: port.panel.text, perMinute: port.perMinute, maxPerMinute: port.maxPerMinute };
  };
  const inputs = d.inputs.map(x => portInfo('input', x)), outputs = d.outputs.map(x => portInfo('output', x));
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number) || e.recipe, tile: { x: e.tile.x, y: e.tile.y }, direction: e.direction || 0 }));
  const manifest = {
    schema: 1, id: d.id, revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint,
    inputPorts: inputs, outputPorts: outputs, power, machines, roles: Object.fromEntries(d.roles), routes: d.routes,
    technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing,
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, inputs, outputs, power }, tech, layout: L, d };
}
