// Layout of the bioflux chambers (brief 4 of the agricultural science loop): two biochambers (4 x productivity-module-2 each) turn yumako mash and
// jelly into bioflux. A pure function of the pinned prototypes. Tiles are blueprint tiles; world tile = blueprint tile + ORIGIN (171, 55).
//
//   BF1 = world (177.5, 57.5) feeds the nutrient chamber NC (177.5, 53.5, a different blueprint) through two bulk inserters; BF2 = (177.5, 61.5)
//   feeds the pack line on one belt (B-OUT). Mash arrives on two belts from the west and is merged before BF1; jelly arrives on one belt from the east.
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, VEC, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES, MODULE, moduleRequest, ORIGIN } from './lib.mjs';

// Per minute, from the brief: bioflux for the nutrient chamber and for the pack line.
export const TARGETS = { 'bioflux-nutrient-chamber': 76.1, 'bioflux-pack-line': 34.5 };
export const INPUT_FIGURES = { 'yumako-mash': 238, jelly: 191 };
export const SIDE = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const r1 = v => Math.round(v * 10) / 10;

// The arithmetic behind every figure, from the pinned recipe, entities and module.
export function sizing(p) {
  const r = p.recipes.bioflux, b = p.entities.biochamber, mod = p.items[MODULE].effect;
  const amount = (list, name) => list.find(v => v.name === name).amount;
  const mash = amount(r.ingredients, 'yumako-mash'), jelly = amount(r.ingredients, 'jelly'), out = amount(r.results, 'bioflux');
  const speed = b.crafting_speed * (1 + 4 * mod.speed), productivity = b.effect_receiver.base_effect.productivity + 4 * mod.productivity;
  const power = watts(b.energy_usage) * (1 + 4 * mod.consumption), nutrientJoules = joules(p.items.nutrients.fuel_value);
  const seconds = r.energy_required / speed, perCraft = out * (1 + productivity), craftsPerMinuteEach = 60 / seconds;
  const nutrientsPerCraft = power * seconds / nutrientJoules;
  const crafts = Object.fromEntries(Object.entries(TARGETS).map(([k, v]) => [k, v / perCraft]));
  const total = Object.values(TARGETS).reduce((a, b) => a + b, 0), totalCrafts = total / perCraft;
  return {
    targets: TARGETS, speed, productivity, power, recipeTime: r.energy_required, secondsPerCraft: seconds, categories: r.categories, machineCategories: b.crafting_categories,
    ingredientsPerCraft: { 'yumako-mash': mash, jelly }, bioPerCraft: perCraft, nutrientsPerCraft, craftsPerMinuteEach, bioPerMinuteEach: craftsPerMinuteEach * perCraft,
    machinesNeeded: Math.ceil(totalCrafts / craftsPerMinuteEach - 1e-9), duty: { BF1: crafts['bioflux-nutrient-chamber'] / craftsPerMinuteEach, BF2: crafts['bioflux-pack-line'] / craftsPerMinuteEach },
    craftsPerMinute: { BF1: crafts['bioflux-nutrient-chamber'], BF2: crafts['bioflux-pack-line'], total: totalCrafts },
    perMinute: {
      bioflux: total, 'yumako-mash': totalCrafts * mash, jelly: totalCrafts * jelly,
      nutrientsBF1: crafts['bioflux-nutrient-chamber'] * nutrientsPerCraft, nutrientsBF2: crafts['bioflux-pack-line'] * nutrientsPerCraft,
      mashBF1: crafts['bioflux-nutrient-chamber'] * mash, mashBF2: crafts['bioflux-pack-line'] * mash, jellyBF1: crafts['bioflux-nutrient-chamber'] * jelly, jellyBF2: crafts['bioflux-pack-line'] * jelly,
    },
    maxPerMinuteEach: { 'yumako-mash': craftsPerMinuteEach * mash, jelly: craftsPerMinuteEach * jelly, bioflux: craftsPerMinuteEach * perCraft, nutrients: craftsPerMinuteEach * nutrientsPerCraft },
    life: { 'yumako-mash': p.items['yumako-mash'].spoil_ticks / 60, jelly: p.items.jelly.spoil_ticks / 60, bioflux: p.items.bioflux.spoil_ticks / 60 },
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  assert.equal(z.machinesNeeded, 2);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9 && Math.abs(z.power - 1.7e6) < 1);
  const L = new Layout(), roles = new Map(), routes = [];
  // Everything below is written in world tiles (x east, y south) and converted to blueprint tiles here.
  const at = (name, wx, wy, extra) => L.add(name, wx - ORIGIN.x, wy - ORIGIN.y, extra);
  const belt = (wx, wy, d) => L.belt(wx - ORIGIN.x, wy - ORIGIN.y, d);
  const ins = (kind, wx, wy, pickupSide, label, extra = {}) => {
    const e = L[kind](wx - ORIGIN.x, wy - ORIGIN.y, pickupSide, extra), v = VEC[pickupSide];
    routes.push({ inserter: e.entity_number, label, pickupTile: { x: wx + v[0] - ORIGIN.x, y: wy + v[1] - ORIGIN.y }, dropTile: { x: wx - v[0] - ORIGIN.x, y: wy - v[1] - ORIGIN.y }, ...(extra.filters ? { filters: extra.filters.map(f => f.name) } : {}) });
    return e;
  };
  const chamber = (wx, wy, role) => { const e = at('biochamber', wx - 1, wy - 1, { recipe: 'bioflux', items: moduleRequest() }); roles.set(e.entity_number, role); return e; };
  const BF1 = chamber(177, 57, 'BF1: bioflux for the nutrient chamber'), BF2 = chamber(177, 61, 'BF2: bioflux for the pack line');
  // ---- mash: port 1 east along y=57, port 2 east then north up column 172 into it, then south down column 174 past BF1 and BF2 ----
  const mashIn1 = belt(171, 57, E); belt(172, 57, E); belt(173, 57, E);
  const mashIn2 = belt(171, 61, E); for (const y of [61, 60, 59, 58]) if (y !== 61) belt(172, y, N);
  // (172,61) is the corner of port 2: it turns north (a corner tile of its own).
  belt(172, 61, N);
  for (const y of [57, 58, 59, 60, 61]) belt(174, y, S);
  for (const y of [57, 58]) ins('bulk', 175, y, W, 'mash belt -> BF1 (yumako-mash)');
  for (const y of [60, 61]) ins('bulk', 175, y, W, 'mash belt -> BF2 (yumako-mash)');
  // Mash spoils in 3 minutes: after a longer stall the belt holds spoilage, which no feed arm takes. A filtered arm at the belt end clears it into a chest.
  ins('fast', 174, 62, N, 'mash belt end -> spoilage chest (spoilage only)', filters(['spoilage'])); at('steel-chest', 174, 63);
  // ---- jelly: one belt south down column 180 (entered from the east at its first tile) past BF1 and BF2 ----
  const jellyIn = belt(180, 57, S); for (const y of [58, 59, 60, 61]) belt(180, y, S);
  for (const y of [57, 58]) ins('bulk', 179, y, E, 'jelly belt -> BF1 (jelly)');
  for (const y of [60, 61]) ins('bulk', 179, y, E, 'jelly belt -> BF2 (jelly)');
  ins('fast', 180, 62, N, 'jelly belt end -> spoilage chest (spoilage only)', filters(['spoilage'])); at('steel-chest', 180, 63);
  // ---- bioflux out: BF1 -> the nutrient chamber (another blueprint, centre (177.5, 53.5)) by two bulk inserters; BF2 -> B-OUT. Both are filtered to bioflux:
  // a chamber that stalls longer than 3 minutes turns the mash in its slots to spoilage, and an unfiltered arm would pick that up and carry it to the
  // nutrient chamber (which cannot take it: the arm would hang) or onto the pack line's belt (native finding). Each chamber has a spoilage arm of its own.
  const bioflux = filters(['bioflux']);
  const nc1 = ins('bulk', 176, 55, S, 'BF1 -> nutrient chamber (bioflux)', bioflux), nc2 = ins('bulk', 177, 55, S, 'BF1 -> nutrient chamber (bioflux)', bioflux);
  const bOut = belt(177, 64, S);
  ins('fast', 177, 63, N, 'BF2 -> bioflux belt B-OUT (bioflux)', bioflux);
  ins('fast', 175, 56, E, 'BF1 -> spoilage chest (spoilage only)', filters(['spoilage'])); at('steel-chest', 174, 56);
  ins('fast', 176, 63, N, 'BF2 -> spoilage chest (spoilage only)', filters(['spoilage'])); at('steel-chest', 176, 64);
  // ---- fuel: BF1 takes nutrients straight out of the nutrient chamber; BF2 from the N5 belt end (entered from the east) ----
  const fuel1 = ins('fast', 178, 55, N, 'nutrient chamber -> BF1 (fuel)');
  const n5 = belt(179, 64, W); belt(178, 64, S);
  const fuel2 = ins('fast', 178, 63, S, 'N5 belt -> BF2 (fuel)');
  // ---- power: one substation, the entry ----
  const sub = at('substation', 172, 63);
  // ---- panels (never on row 0: a panel's selection box reaches above its tile and would grow the footprint) ----
  const fig = n => Number(n.toFixed(1)), pm = z.perMinute, mx = z.maxPerMinuteEach;
  const inEntries = [
    { id: 'IN-1', item: 'yumako-mash', kind: 'belt', side: 'west', entity: mashIn1, perMinute: fig(pm['yumako-mash'] / 2), maxPerMinute: fig(mx['yumako-mash']), panelAt: [171, 56], note: 'mash belt 1 (from brief 2, tile (171.5, 57.5))' },
    { id: 'IN-2', item: 'yumako-mash', kind: 'belt', side: 'west', entity: mashIn2, perMinute: fig(pm['yumako-mash'] / 2), maxPerMinute: fig(mx['yumako-mash']), panelAt: [171, 62], note: 'mash belt 2 (from brief 2, tile (171.5, 61.5))' },
    { id: 'IN-3', item: 'jelly', kind: 'belt', side: 'east', entity: jellyIn, perMinute: fig(pm.jelly), maxPerMinute: fig(2 * mx.jelly), panelAt: [180, 56], note: 'jelly belt (from brief 3, tile (180.5, 57.5), enters from the east and turns south)' },
    { id: 'IN-4', item: 'nutrients', kind: 'inserter', side: 'north', entity: fuel1, perMinute: fig(pm.nutrientsBF1), maxPerMinute: fig(mx.nutrients), panelAt: [179, 56], note: 'N4: BF1 fuel, taken by inserter (178.5, 55.5) straight out of the nutrient chamber tile (178.5, 54.5)' },
    { id: 'IN-5', item: 'nutrients', kind: 'belt', side: 'east', entity: n5, perMinute: fig(pm.nutrientsBF2), maxPerMinute: fig(mx.nutrients), panelAt: [180, 65], note: 'N5: BF2 fuel belt (entered from the east at (179.5, 64.5), ends at (178.5, 64.5))' },
  ];
  const inputs = inEntries.map(en => ({ ...en, panel: L.panel(en.panelAt[0] - ORIGIN.x, en.panelAt[1] - ORIGIN.y, `IN: ${en.item} ${en.perMinute}/min`, en.item) }));
  const outEntries = [
    { id: 'OUT-1', item: 'bioflux', kind: 'inserters', side: 'north', entity: nc1, entities: [nc1, nc2], perMinute: fig(TARGETS['bioflux-nutrient-chamber']), maxPerMinute: fig(mx.bioflux), panelAt: [176, 59], note: 'BF1 to the nutrient chamber: bulk inserters (176.5, 55.5) and (177.5, 55.5) drop on tiles (176.5, 54.5), (177.5, 54.5) of the chamber' },
    { id: 'OUT-2', item: 'bioflux', kind: 'belt', side: 'south', entity: bOut, perMinute: fig(TARGETS['bioflux-pack-line']), maxPerMinute: fig(mx.bioflux), panelAt: [176, 65], note: 'B-OUT: first tile of the bioflux belt to the pack line, flows south' },
  ];
  const outputs = outEntries.map(en => ({ ...en, panel: L.panel(en.panelAt[0] - ORIGIN.x, en.panelAt[1] - ORIGIN.y, `OUT: ${en.item} ${en.perMinute}/min`, en.item) }));
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(171 - ORIGIN.x, 65 - ORIGIN.y, powerLabel, 'substation');
  const d = {
    id: '04-biflux', layout: L, label: `Bioflux | 2 biochambers (4 x ${MODULE}) | ${fig(pm.bioflux)} bioflux a minute from mash and jelly`,
    description: `Factorio ${p.gameVersion} Space Age, Gleba. West: two yumako mash belts; east: one jelly belt; fuel: nutrients for BF1 straight from the nutrient chamber to the north and for BF2 on a belt end (south-east). Out: bioflux into the nutrient chamber from BF1 (two bulk inserters, north) and on one belt from BF2 (south). Each biochamber carries 4 ${MODULE} (request in the blueprint). Connect power to the substation. See the README for ports and rates.`,
    icons: ['bioflux', 'biochamber', MODULE, 'jelly'], roles, routes, inputs, outputs,
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPole: { x: -3, y: 8 } },
    products: ['bioflux'], recipes: ['bioflux', MODULE],
    footprintIncludes: 'all entities, panels, substation, belts and spoilage chests; the nutrient chamber and every belt beyond a port excluded',
    intendedUse: 'bioflux from yumako mash and jelly: BF1 for the nutrient chamber, BF2 for the pack line',
    targets: TARGETS, inputFigures: INPUT_FIGURES,
    equipment: { machines: ['biochamber'], modules: `4 x ${MODULE} per biochamber`, inserter: 'bulk-inserter and fast-inserter', transport: 'fast-transport-belt', power: 'substation', beacons: 0, quality: 'normal' },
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
  const world = t => ({ x: t.x + ORIGIN.x + 0.5, y: t.y + ORIGIN.y + 0.5 });
  const portInfo = (kind, port) => {
    const e = port.entity, t = e.tile;
    return { id: port.id, item: port.item, kind: port.kind, side: port.side, entity: e.entity_number, ...(port.entities ? { entities: port.entities.map(x => x.entity_number) } : {}), tile: { x: t.x, y: t.y }, worldTile: world(t), flow: port.kind === 'belt' ? ({ 0: 'north', 4: 'east', 8: 'south', 12: 'west' })[e.direction || 0] : undefined, panel: port.panel.entity_number, label: port.panel.text, perMinute: port.perMinute, maxPerMinute: port.maxPerMinute, note: port.note };
  };
  const inputs = d.inputs.map(x => portInfo('input', x)), outputs = d.outputs.map(x => portInfo('output', x));
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number), tile: { x: e.tile.x, y: e.tile.y }, worldCentre: world({ x: e.tile.x + 1, y: e.tile.y + 1 }), direction: e.direction || 0, modules: `4 x ${MODULE}` }));
  const manifest = {
    schema: 1, id: d.id, revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, inputFigures: d.inputFigures, equipment: d.equipment, worldOrigin: ORIGIN, footprint,
    inputPorts: inputs, outputPorts: outputs, power, machines, roles: Object.fromEntries(d.roles), routes: d.routes,
    technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing,
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, worldOrigin: ORIGIN, inputs, outputs, power }, tech, layout: L, d };
}
