// Layout of the agricultural-loop yumako processing line (brief 2): two biochambers, each with four productivity module 2, turn yumako fruit
// into yumako mash and yumako seeds. A pure function of the pinned prototypes.
// Tiles (x east, y south), 7 x 11. The blueprint's top-left tile is world tile (165, 54): world tile centre = (165.5 + column, 54.5 + row).
//
// Biochamber YP1 at columns 2-4, rows 2-4 (world centre (168.5, 57.5)), YP2 at rows 6-8 (world centre (168.5, 61.5)).
// West: the fruit belt, column 0, rows 1-7, flowing south; one fast inserter per chamber (column 1) takes fruit from it.
// North of YP1 and south of YP2: a nutrients belt tile (column 2, rows 0 and 10: ports N1 and N2) and a fast inserter that fuels the chamber from it.
// East: one mash arm (a filtered bulk inserter, column 5) per chamber drops on the one-tile mash belt in column 6 (ports M-OUT: (6, 3) and (6, 7), flowing east).
// North of YP1 and south of YP2: a seed arm (column 4) drops seeds (and the spoilage a long blockage leaves in the chamber) in a passive provider chest (column 4, rows 0 and 10).
// Two medium electric poles (column 3, rows 1 and 9) power the eight inserters.
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES } from './lib.mjs';

export const ANCHOR = { x: 165, y: 54 };
export const MODULE = 'productivity-module-2', MODULES = 4;
// The inventory index of a biochamber's module slots in a blueprint item request (read from a blueprint the game exported: native.mjs --probe).
export const MODULE_INVENTORY = 4;
export const TARGETS = { yumako: 68.5 };
// One bulk inserter per chamber: measured natively (inserter hand size 1 research bonus zero) it carries a chamber's full output, 250 mash a minute (4.17 a
// second); one fast inserter carries only 150 a minute (2.5 a second), so the brief's case (c), one chamber alone carrying all 238 a minute, needs two.
export const MASH_ARM = 'bulk-inserter', ARMS_PER_CHAMBER = 1;
// Mash arms take mash only. Mash left in a blocked chamber longer than its life (3 minutes) turns to spoilage in the chamber's output slot; the
// seed arm takes spoilage too (into the chest), so a long blockage clears itself and no spoilage leaves the chamber on the mash belt.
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

export function design(p, options = {}) {
  const z = sizing(p);
  const L = new Layout(), roles = new Map(), routes = [];
  const items = [{ id: { name: MODULE }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: MODULE_INVENTORY, stack })) } }];
  const fruitBelts = [];
  // ---- the fruit belt: column 0, rows 1-7, flowing south; brief 1 drops fruit on rows 1 and 3 (world (165.5, 55.5) and (165.5, 57.5)) ----
  for (let row = 1; row <= 7; row++) fruitBelts.push(L.belt(0, row, S));
  const fruitEntrance = fruitBelts[0];
  const spec = [
    { name: 'YP1', nId: 'N1', mId: 'M-OUT-1', sId: 'SEED-1', top: 2, fruitRow: 3, fuelRow: 1, nutrientsRow: 0, nutrientsFlow: S, seedRow: 1, chestRow: 0, seedPickup: S, fuelPickup: N, mashRow: 3 },
    { name: 'YP2', nId: 'N2', mId: 'M-OUT-2', sId: 'SEED-2', top: 6, fruitRow: 7, fuelRow: 9, nutrientsRow: 10, nutrientsFlow: N, seedRow: 9, chestRow: 10, seedPickup: N, fuelPickup: S, mashRow: 7 },
  ];
  const exits = [], nutrients = [], chests = [];
  for (const c of spec) {
    const machine = L.add('biochamber', 2, c.top, { recipe: 'yumako-processing', items }); roles.set(machine.entity_number, c.name);
    const fruitArm = L.fast(1, c.fruitRow, W);
    routes.push({ inserter: fruitArm.entity_number, label: `fruit belt -> ${c.name} (yumako)`, sourceBelts: fruitBelts.map(b => b.entity_number), destEntity: machine.entity_number });
    const nBelt = L.belt(2, c.nutrientsRow, c.nutrientsFlow);
    const fuelArm = L.fast(2, c.fuelRow, c.fuelPickup);
    routes.push({ inserter: fuelArm.entity_number, label: `nutrients belt ${c.nId} -> ${c.name} (fuel)`, sourceBelts: [nBelt.entity_number], destEntity: machine.entity_number });
    nutrients.push(nBelt);
    const chest = L.add('passive-provider-chest', 4, c.chestRow);
    const seedArm = L.fast(4, c.seedRow, c.seedPickup, filters(SEED_ARM_FILTER));
    routes.push({ inserter: seedArm.entity_number, label: `${c.name} -> seed chest (yumako-seed, spoilage)`, sourceEntity: machine.entity_number, destEntity: chest.entity_number, filters: SEED_ARM_FILTER });
    chests.push(chest);
    // mash: one filtered bulk arm on the east face onto the one-tile mash belt, which flows east and is the port (brief 4 continues the belt from its east end)
    const row = c.mashRow, belt = L.belt(6, row, E);
    const arm = L.arm(MASH_ARM, 5, row, W, filters(['yumako-mash']));
    routes.push({ inserter: arm.entity_number, label: `${c.name} -> mash belt (yumako-mash only)`, sourceEntity: machine.entity_number, destBelts: [belt.entity_number], filters: ['yumako-mash'] });
    exits.push(belt);
  }
  // ---- power: two medium poles in the gaps beside the fuel and seed arms ----
  const poles = [L.add('medium-electric-pole', 3, 1), L.add('medium-electric-pole', 3, 9)];
  // ---- panels (never on row 0 or row 10: a panel's selection box reaches above its tile and would grow the footprint) ----
  const fig = n => Number(n.toFixed(1)), half = n => fig(n / 2);
  const inEntries = [
    { id: 'IN-FRUIT', item: 'yumako', kind: 'belt', side: 'west', entity: fruitEntrance, perMinute: fig(z.perMinute.yumako), maxPerMinute: fig(z.maxPerMinute.yumako), panelAt: [1, 1], label: 'fruit' },
    { id: 'N1', item: 'nutrients', kind: 'belt', side: 'north', entity: nutrients[0], perMinute: fig(z.perMinute.nutrientsEach), maxPerMinute: fig(z.maxPerMinute.nutrientsEach), panelAt: [1, 2], label: 'nutrients N1' },
    { id: 'N2', item: 'nutrients', kind: 'belt', side: 'south', entity: nutrients[1], perMinute: fig(z.perMinute.nutrientsEach), maxPerMinute: fig(z.maxPerMinute.nutrientsEach), panelAt: [1, 9], label: 'nutrients N2' },
  ];
  const inputs = inEntries.map(en => ({ ...en, panel: L.panel(en.panelAt[0], en.panelAt[1], `IN: ${en.label} ${en.perMinute}/min`, en.item) }));
  const outEntries = [
    { id: 'M-OUT-1', item: 'yumako-mash', kind: 'belt', side: 'east', entity: exits[0], perMinute: half(z.perMinute['yumako-mash']), maxPerMinute: fig(z.maxPerMinuteEach['yumako-mash']), panelAt: [5, 4], label: 'mash M-OUT-1' },
    { id: 'M-OUT-2', item: 'yumako-mash', kind: 'belt', side: 'east', entity: exits[1], perMinute: half(z.perMinute['yumako-mash']), maxPerMinute: fig(z.maxPerMinuteEach['yumako-mash']), panelAt: [5, 8], label: 'mash M-OUT-2' },
    { id: 'SEED-1', item: 'yumako-seed', kind: 'chest', side: 'north', entity: chests[0], perMinute: half(z.perMinute['yumako-seed']), maxPerMinute: fig(z.maxPerMinute['yumako-seed'] / 2), panelAt: [5, 1], label: 'seeds SEED-1' },
    { id: 'SEED-2', item: 'yumako-seed', kind: 'chest', side: 'south', entity: chests[1], perMinute: half(z.perMinute['yumako-seed']), maxPerMinute: fig(z.maxPerMinute['yumako-seed'] / 2), panelAt: [5, 9], label: 'seeds SEED-2' },
  ];
  const outputs = outEntries.map(en => ({ ...en, panel: L.panel(en.panelAt[0], en.panelAt[1], `OUT: ${en.label} ${en.perMinute}/min`, en.item) }));
  const powerLabel = 'POWER: connect either medium pole';
  const powerPanel = L.panel(3, 5, powerLabel, 'medium-electric-pole');
  const d = {
    id: '02-yumako-processing', layout: L, label: 'Yumako processing | 2 biochambers x 4 productivity module 2 | 238 mash a minute, seeds to chests',
    description: `Factorio ${p.gameVersion} Space Age. Closed-loop agricultural science, brief 2. West: yumako fruit belt (68.5 a minute); nutrients (the fuel) on belt tiles N1 (north) and N2 (south), about 24 a minute each; east: yumako mash on two belt tiles (238 a minute together); yumako seeds (2.4 a minute) and any spoilage in the two passive provider chests. Connect power to either medium pole. Put 10 nutrients in each biochamber before the first fruit. See the README.`,
    icons: ['yumako-mash', 'yumako-seed', 'yumako', 'biochamber'], roles, routes, inputs, outputs,
    power: { entry: poles[0], panel: powerPanel, label: powerLabel, externalPole: { x: -2, y: 5 }, poles },
    products: ['yumako-mash', 'yumako-seed'], recipes: ['yumako-processing'],
    footprintIncludes: 'all entities, panels, poles, belt tiles and chests; external supply excluded',
    intendedUse: 'yumako fruit in, yumako mash on two belt tiles and yumako seeds in two passive provider chests out, from two biochambers with productivity modules',
    targets: TARGETS,
    equipment: { machines: ['biochamber'], inserter: MASH_ARM === 'fast-inserter' ? 'fast-inserter' : `fast-inserter, ${MASH_ARM}`, transport: 'transport-belt', power: 'medium-electric-pole', modules: MODULES * 2, moduleName: MODULE, beacons: 0, quality: 'normal' },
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
  const footprint = { ...env, includes: d.footprintIncludes, counts, entities: entities.length, anchor: ANCHOR };
  assert.deepEqual([env.bounds.left, env.bounds.top], [0, 0]);
  const tech = technologyClosure(p, d.products, [...new Set(entities.map(e => e.name))].concat(d.recipes, [MODULE]));
  const power = { entry: d.power.entry.entity_number, panel: d.power.panel.entity_number, label: d.power.label, externalPole: d.power.externalPole, poles: d.power.poles.map(e => e.entity_number) };
  const portInfo = (kind, port) => {
    const v = SIDE[port.side], e = port.entity, t = e.tile, contact = { x: t.x + v[0], y: t.y + v[1] };
    const flow = port.kind === 'chest' ? 'chest' : DIR_NAME[e.direction || 0];
    return { id: port.id, item: port.item, kind: port.kind, side: port.side, flow, entity: e.entity_number, entityName: e.name, tile: { x: t.x, y: t.y }, world: world(t.x, t.y), externalContact: contact, vector: v, panel: port.panel.entity_number, label: port.panel.text, perMinute: port.perMinute, maxPerMinute: port.maxPerMinute };
  };
  const inputs = d.inputs.map(x => portInfo('input', x)), outputs = d.outputs.map(x => portInfo('output', x));
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number) || e.recipe, tile: { x: e.tile.x, y: e.tile.y }, world: { x: ANCHOR.x + e.tile.x + 1.5, y: ANCHOR.y + e.tile.y + 1.5 }, direction: e.direction || 0, modules: { name: MODULE, count: MODULES } }));
  const manifest = {
    schema: 1, id: d.id, revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint, anchor: ANCHOR,
    inputPorts: inputs, outputPorts: outputs, power, machines, roles: Object.fromEntries(d.roles), routes: d.routes,
    technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing,
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, anchor: ANCHOR, inputs, outputs, power }, tech, layout: L, d };
}
