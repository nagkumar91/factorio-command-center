// Layout of the bioflux chambers, revision 6 (belt-free) of the agricultural science loop: two biochambers (4 x productivity-module-2 each) turn yumako
// mash and jelly into bioflux. A pure function of the pinned prototypes. Tiles are blueprint tiles; world tile = blueprint tile + ORIGIN (172, 53).
//
//   Rev 6 rules: no belts; every hand-off is passive provider chest -> robots -> requester chest -> inserter, except where two machines touch through
//   one inserter. BF1 (177.5, 56.5) feeds the nutrient chamber NC (181.5, 56.5, brief 5) DIRECTLY through two bulk inserters; BF2 (177.5, 61.5) fills the
//   passive provider PB (180.5, 61.5) (capped at 300 by a circuit condition on its inserter). Mash, jelly and nutrients come by robots into six requester
//   chests (2 minutes of demand each). Expired mash and jelly leave the requesters through spoilage-filtered inserters into passive provider chests.
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, VEC, filters, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES, MODULE, moduleRequest, ORIGIN } from './lib.mjs';
import { condition } from '../../../requested-malls/blue-tier-mall/lib.mjs';

// Per minute, from the brief: bioflux for the nutrient chamber and for the pack line (provider PB).
export const TARGETS = { 'bioflux-nutrient-chamber': 76.1, 'bioflux-pack-line': 34.5 };
export const INPUT_FIGURES = { 'yumako-mash': 238, jelly: 191 };
// Request amounts per requester chest. The brief asks for two minutes of demand (327, 262, 93, 149, 119, 42), but the native test of exactly those
// amounts failed (see the README): a chest that holds more than one stack of mash or jelly keeps its first stack as dead stock (robots fill the first
// stack, the inserter takes from the last), so that stack ages to 100% and turns to spoilage every shelf life. A mash or jelly requester therefore asks
// for at most ONE stack (100): `brief` is the brief's figure, `amount` what the blueprint requests. Nutrients (93 and 42) already fit one stack.
// (AGRI_BIFLUX6_BRIEF_REQUESTS=1 swaps in the brief's two-minute figures for the exploration run quoted in the README; never for the published string.)
const BRIEF_MODE = !!process.env.AGRI_BIFLUX6_BRIEF_REQUESTS;
const pick = (amount, brief) => BRIEF_MODE ? brief : amount;
export const REQUESTS = { 'RQ-M1': { item: 'yumako-mash', amount: pick(100, 327), brief: 327, chamber: 'BF1' }, 'RQ-J1': { item: 'jelly', amount: pick(100, 262), brief: 262, chamber: 'BF1' }, 'RQ-N4': { item: 'nutrients', amount: 93, brief: 93, chamber: 'BF1' },
  'RQ-M2': { item: 'yumako-mash', amount: pick(100, 149), brief: 149, chamber: 'BF2' }, 'RQ-J2': { item: 'jelly', amount: pick(100, 119), brief: 119, chamber: 'BF2' }, 'RQ-N5': { item: 'nutrients', amount: 42, brief: 42, chamber: 'BF2' } };
export const PB_CAP = 300;
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };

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
  const need = { BF1: crafts['bioflux-nutrient-chamber'], BF2: crafts['bioflux-pack-line'] };
  const demand = { 'RQ-M1': need.BF1 * mash, 'RQ-J1': need.BF1 * jelly, 'RQ-N4': need.BF1 * nutrientsPerCraft, 'RQ-M2': need.BF2 * mash, 'RQ-J2': need.BF2 * jelly, 'RQ-N5': need.BF2 * nutrientsPerCraft };
  const robot = p.entities['logistic-robot'], tech = p.technologies;
  const sum = (prefix, type, n) => Array.from({ length: n }, (_, i) => tech[prefix + (i + 1)].effects.filter(e => e.type === type).reduce((a, e) => a + e.modifier, 0)).reduce((a, b) => a + b, 0);
  const speedBonus = sum('worker-robots-speed-', 'worker-robot-speed', 4), storageBonus = sum('worker-robots-storage-', 'worker-robot-storage', 2);
  return {
    targets: TARGETS, speed, productivity, power, recipeTime: r.energy_required, secondsPerCraft: seconds, categories: r.categories, machineCategories: b.crafting_categories,
    ingredientsPerCraft: { 'yumako-mash': mash, jelly }, bioPerCraft: perCraft, nutrientsPerCraft, craftsPerMinuteEach, bioPerMinuteEach: craftsPerMinuteEach * perCraft,
    machinesNeeded: Math.ceil(totalCrafts / craftsPerMinuteEach - 1e-9), duty: { BF1: need.BF1 / craftsPerMinuteEach, BF2: need.BF2 / craftsPerMinuteEach },
    craftsPerMinute: { BF1: need.BF1, BF2: need.BF2, total: totalCrafts },
    perMinute: {
      bioflux: total, 'yumako-mash': totalCrafts * mash, jelly: totalCrafts * jelly,
      nutrientsBF1: demand['RQ-N4'], nutrientsBF2: demand['RQ-N5'], mashBF1: demand['RQ-M1'], mashBF2: demand['RQ-M2'], jellyBF1: demand['RQ-J1'], jellyBF2: demand['RQ-J2'],
    },
    demandPerMinute: demand, requests: REQUESTS, pbCap: PB_CAP,
    maxPerMinuteEach: { 'yumako-mash': craftsPerMinuteEach * mash, jelly: craftsPerMinuteEach * jelly, bioflux: craftsPerMinuteEach * perCraft, nutrients: craftsPerMinuteEach * nutrientsPerCraft },
    life: { 'yumako-mash': p.items['yumako-mash'].spoil_ticks / 60, jelly: p.items.jelly.spoil_ticks / 60, bioflux: p.items.bioflux.spoil_ticks / 60, nutrients: p.items.nutrients.spoil_ticks / 60 },
    stack: { 'yumako-mash': p.items['yumako-mash'].stack_size, jelly: p.items.jelly.stack_size, nutrients: p.items.nutrients.stack_size, bioflux: p.items.bioflux.stack_size },
    robots: { speedBonus, storageBonus, tilesPerSecond: robot.speed * (1 + speedBonus) * 60, payload: robot.max_payload_size + storageBonus, handlingSeconds: 4 },
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  assert.equal(z.machinesNeeded, 2);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9 && Math.abs(z.power - 1.7e6) < 1);
  assert.ok(Math.abs(z.robots.tilesPerSecond - 8.25) < 1e-9 && z.robots.payload === 3);
  const L = new Layout(), roles = new Map(), routes = [];
  // Everything below is written in world tiles (x east, y south) and converted to blueprint tiles here.
  const at = (name, wx, wy, extra) => L.add(name, wx - ORIGIN.x, wy - ORIGIN.y, extra);
  const ins = (kind, wx, wy, pickupSide, label, extra = {}) => {
    const e = L[kind](wx - ORIGIN.x, wy - ORIGIN.y, pickupSide, extra), v = VEC[pickupSide];
    routes.push({ inserter: e.entity_number, label, pickupTile: { x: wx + v[0] - ORIGIN.x, y: wy + v[1] - ORIGIN.y }, dropTile: { x: wx - v[0] - ORIGIN.x, y: wy - v[1] - ORIGIN.y }, ...(extra.filters ? { filters: extra.filters.map(f => f.name) } : {}) });
    return e;
  };
  const chamber = (wx, wy, role) => { const e = at('biochamber', wx - 1, wy - 1, { recipe: 'bioflux', items: moduleRequest() }); roles.set(e.entity_number, role); return e; };
  // BF1 tiles x176-178, y55-57 (centre 177.5, 56.5); BF2 tiles x176-178, y60-62 (centre 177.5, 61.5).
  chamber(177, 56, 'BF1: bioflux for the nutrient chamber'); chamber(177, 61, 'BF2: bioflux for the pack line');
  const request = (item, amount) => ({ request_filters: { sections: [{ index: 1, filters: [{ index: 1, type: 'item', name: item, quality: 'normal', comparator: '=', count: amount }] }] } });
  const rq = {};
  const requester = (id, wx, wy) => { const r = REQUESTS[id]; rq[id] = at('requester-chest', wx, wy, request(r.item, r.amount)); return rq[id]; };
  // ---- requesters (2 minutes of demand) and the one inserter each has on its chamber face ----
  requester('RQ-M1', 174, 55); requester('RQ-J1', 174, 57); requester('RQ-N4', 177, 53);
  requester('RQ-M2', 174, 60); requester('RQ-J2', 174, 62); requester('RQ-N5', 177, 64);
  ins('bulk', 175, 55, W, 'RQ-M1 -> BF1 (yumako-mash)'); ins('bulk', 175, 57, W, 'RQ-J1 -> BF1 (jelly)');
  ins('bulk', 175, 60, W, 'RQ-M2 -> BF2 (yumako-mash)'); ins('bulk', 175, 62, W, 'RQ-J2 -> BF2 (jelly)');
  ins('fast', 177, 54, N, 'RQ-N4 -> BF1 (fuel)'); ins('fast', 177, 63, S, 'RQ-N5 -> BF2 (fuel)');
  // ---- spoilage: expired mash and jelly leave each requester by a spoilage-only inserter into a passive provider chest "spoilage out"; each chamber's own
  // slots are cleared by one more spoilage-only inserter into a provider chest between its two requesters ----
  const spoil = filters(['spoilage']), spoilageChests = {};
  const sp = (id, wx, wy) => { spoilageChests[id] = at('passive-provider-chest', wx, wy); return spoilageChests[id]; };
  ins('fast', 173, 55, E, 'RQ-M1 -> spoilage out SP-M1 (spoilage only)', spoil); sp('SP-M1', 172, 55);
  ins('fast', 173, 57, E, 'RQ-J1 -> spoilage out SP-J1 (spoilage only)', spoil); sp('SP-J1', 172, 57);
  ins('fast', 173, 60, E, 'RQ-M2 -> spoilage out SP-M2 (spoilage only)', spoil); sp('SP-M2', 172, 60);
  ins('fast', 173, 62, E, 'RQ-J2 -> spoilage out SP-J2 (spoilage only)', spoil); sp('SP-J2', 172, 62);
  ins('fast', 175, 56, E, 'BF1 -> spoilage out SP-B1 (spoilage only)', spoil); sp('SP-B1', 174, 56);
  ins('fast', 175, 61, E, 'BF2 -> spoilage out SP-B2 (spoilage only)', spoil); sp('SP-B2', 174, 61);
  // ---- bioflux out: BF1 -> NC (another blueprint, centre (181.5, 56.5), tiles x180-182) by two bulk inserters, direct; BF2 -> provider PB, capped at 300.
  // All three arms are filtered to bioflux: spoilage in a chamber must not ride into NC or PB. ----
  const bioflux = filters(['bioflux']);
  const nc1 = ins('bulk', 179, 55, W, 'BF1 -> nutrient chamber NC (bioflux)', bioflux), nc2 = ins('bulk', 179, 57, W, 'BF1 -> nutrient chamber NC (bioflux)', bioflux);
  const pb = at('passive-provider-chest', 180, 61);
  const pbArm = ins('fast', 179, 61, W, `BF2 -> provider PB (bioflux, enabled while PB holds fewer than ${PB_CAP})`, { ...bioflux, control_behavior: condition('bioflux', PB_CAP) });
  const wires = [[pbArm.entity_number, 1, pb.entity_number, 1]];                       // red circuit wire: PB's contents drive the arm's enable condition
  // ---- power: one substation, the entry ----
  const sub = at('substation', 172, 58);
  // ---- panels (never in the top row: a panel's selection box reaches above its tile and would grow the footprint) ----
  const fig = n => Number(n.toFixed(1));
  const reqPort = (chestId, panelAt, n) => {
    const r = REQUESTS[chestId], e = rq[chestId], perMinute = fig(z.demandPerMinute[chestId]);
    const maxPerMinute = fig(r.item === 'nutrients' ? z.maxPerMinuteEach.nutrients : r.item === 'jelly' ? z.maxPerMinuteEach.jelly : z.maxPerMinuteEach['yumako-mash']);
    const text = `IN: ${chestId} ${r.item} ${perMinute}/min, request ${r.amount}`;
    return { id: 'IN-' + n, chest: chestId, item: r.item, kind: 'requester-chest', side: 'robots', entity: e, perMinute, request: r.amount, maxPerMinute, panel: L.panel(panelAt[0] - ORIGIN.x, panelAt[1] - ORIGIN.y, text, r.item), note: `${r.chamber} ${r.item} requester: robots keep it at ${r.amount}${r.amount === r.brief ? ' (two minutes)' : ` (one stack; the brief's two minutes are ${r.brief}, see the README)`}; one ${r.item === 'nutrients' ? 'fast' : 'bulk'} inserter moves it into ${r.chamber}` };
  };
  const inputs = [reqPort('RQ-M1', [174, 54], 1), reqPort('RQ-J1', [174, 58], 2), reqPort('RQ-N4', [178, 54], 3), reqPort('RQ-M2', [174, 59], 4), reqPort('RQ-J2', [174, 63], 5), reqPort('RQ-N5', [178, 63], 6)];
  const t1 = `OUT: bioflux ${fig(TARGETS['bioflux-nutrient-chamber'])}/min to NC`, t2 = `OUT: PB bioflux ${fig(TARGETS['bioflux-pack-line'])}/min, cap ${PB_CAP}`;
  const outputs = [
    { id: 'OUT-1', item: 'bioflux', kind: 'direct', side: 'east', entity: nc1, entities: [nc1, nc2], perMinute: fig(TARGETS['bioflux-nutrient-chamber']), maxPerMinute: fig(z.maxPerMinuteEach.bioflux), panel: L.panel(179 - ORIGIN.x, 56 - ORIGIN.y, t1, 'bioflux'), note: 'BF1 into the nutrient chamber NC (181.5, 56.5): bulk inserters (179.5, 55.5) and (179.5, 57.5) drop on NC tiles (180.5, 55.5) and (180.5, 57.5); no chest, no robot' },
    { id: 'OUT-2', chest: 'PB', item: 'bioflux', kind: 'passive-provider-chest', side: 'robots', entity: pb, perMinute: fig(TARGETS['bioflux-pack-line']), maxPerMinute: fig(z.maxPerMinuteEach.bioflux), cap: PB_CAP, panel: L.panel(180 - ORIGIN.x, 62 - ORIGIN.y, t2, 'bioflux'), note: `PB: BF2 fills it by inserter (179.5, 61.5), enabled while it holds fewer than ${PB_CAP}; the pack line's three requesters (brief 7) take from it by robots` },
  ];
  // one panel per pair of spoilage chests that stand next to each other, one per chamber chest
  const spoilPanel = { 'SP-M1': [172, 56, 'SP-M1 and SP-J1'], 'SP-J1': [172, 56, 'SP-M1 and SP-J1'], 'SP-B1': [173, 56, 'SP-B1'], 'SP-M2': [172, 61, 'SP-M2 and SP-J2'], 'SP-J2': [172, 61, 'SP-M2 and SP-J2'], 'SP-B2': [173, 61, 'SP-B2'] };
  const panels = new Map();
  const spoilageOut = Object.entries(spoilageChests).map(([chest, e], i) => {
    const [px, py, names] = spoilPanel[chest], text = `OUT: spoilage out ${names}`;
    if (!panels.has(text)) panels.set(text, L.panel(px - ORIGIN.x, py - ORIGIN.y, text, 'spoilage'));
    return { id: 'SP-' + (i + 1), chest, item: 'spoilage', kind: 'passive-provider-chest', side: 'robots', entity: e, panel: panels.get(text), perMinute: undefined, note: chest.startsWith('SP-B') ? `spoilage out of ${chest === 'SP-B1' ? 'BF1' : 'BF2'}'s own slots (offered to the recycler, brief 5)` : `spoilage out of requester RQ-${chest.slice(3)} (offered to the recycler, brief 5)` };
  });
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(175 - ORIGIN.x, 58 - ORIGIN.y, powerLabel, 'substation');
  const d = {
    id: '04-biflux', layout: L, wires, label: `Bioflux rev 6 | 2 biochambers (4 x ${MODULE}) | ${fig(z.perMinute.bioflux)} bioflux a minute, belt-free`,
    description: `Factorio ${p.gameVersion} Space Age, Gleba. No belts: mash, jelly and nutrients arrive by logistic robots in six requester chests (at most one stack each: 100 mash or jelly, 93 and 42 nutrients); BF1 gives bioflux straight into the nutrient chamber NC (181.5, 56.5) through two bulk inserters, BF2 fills passive provider PB (180.5, 61.5) up to ${PB_CAP}; spoilage leaves through filtered inserters into passive provider chests. Each biochamber carries 4 ${MODULE} (request in the blueprint). Connect power to the substation. See the README for ports and rates.`,
    icons: ['bioflux', 'biochamber', MODULE, 'requester-chest'], roles, routes, inputs, outputs, spoilageOut,
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPole: { x: -3, y: 5 } },
    products: ['bioflux'], recipes: ['bioflux', MODULE],
    footprintIncludes: 'all entities, panels, chests and the substation; the nutrient chamber NC, the roboport and the robots excluded',
    intendedUse: 'bioflux from yumako mash and jelly delivered by robots: BF1 straight into the nutrient chamber, BF2 into provider chest PB for the pack line',
    targets: TARGETS, inputFigures: INPUT_FIGURES,
    equipment: { machines: ['biochamber'], modules: `4 x ${MODULE} per biochamber`, inserter: 'bulk-inserter and fast-inserter', chests: 'requester-chest, passive-provider-chest', power: 'substation', beacons: 0, belts: 0, quality: 'normal' },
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
  const tech = technologyClosure(p, d.products, [...new Set(entities.map(e => e.name))].concat(d.recipes, ['roboport', 'logistic-robot']));
  const extra = [];
  for (const n of [1, 2, 3, 4].map(i => 'worker-robots-speed-' + i).concat([1, 2].map(i => 'worker-robots-storage-' + i))) {
    const visit = name => { if (extra.includes(name) || tech.closure.includes(name)) return; for (const q of p.technologies[name].prerequisites || []) visit(q); extra.push(name); };
    visit(n);
  }
  const closure = [...tech.closure, ...extra];
  const poles = entities.filter(e => e.name === 'substation');
  const power = { entry: d.power.entry.entity_number, panel: d.power.panel.entity_number, label: d.power.label, externalPole: d.power.externalPole, poles: poles.map(e => e.entity_number) };
  const world = t => ({ x: t.x + ORIGIN.x + 0.5, y: t.y + ORIGIN.y + 0.5 });
  const portInfo = port => {
    const e = port.entity, t = e.tile;
    return { id: port.id, item: port.item, kind: port.kind, ...(port.chest ? { chest: port.chest } : {}), side: port.side, entity: e.entity_number, ...(port.entities ? { entities: port.entities.map(x => x.entity_number), worldTiles: port.entities.map(x => world(x.tile)) } : {}), tile: { x: t.x, y: t.y }, worldTile: world(t), panel: port.panel.entity_number, label: port.panel.text, ...(port.perMinute !== undefined ? { perMinute: port.perMinute } : {}), ...(port.maxPerMinute !== undefined ? { maxPerMinute: port.maxPerMinute } : {}), ...(port.request !== undefined ? { request: port.request } : {}), ...(port.cap !== undefined ? { cap: port.cap } : {}), note: port.note };
  };
  const inputs = d.inputs.map(portInfo), outputs = d.outputs.map(portInfo), spoilageOut = d.spoilageOut.map(portInfo);
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number), tile: { x: e.tile.x, y: e.tile.y }, worldCentre: world({ x: e.tile.x + 1, y: e.tile.y + 1 }), direction: e.direction || 0, modules: `4 x ${MODULE}` }));
  const requests = inputs.map(i => ({ entity: i.entity, chest: i.chest, item: i.item, amount: i.request, brief: REQUESTS[i.chest].brief, worldTile: i.worldTile }));
  const manifest = {
    schema: 1, id: d.id, revision: 6, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, inputFigures: d.inputFigures, equipment: d.equipment, worldOrigin: ORIGIN, footprint,
    inputPorts: inputs, outputPorts: outputs, spoilagePorts: spoilageOut, requests, power, machines, roles: Object.fromEntries(d.roles), routes: d.routes, wires: d.wires,
    technologyClosure: closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: d.sizing,
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, worldOrigin: ORIGIN, inputs, outputs, spoilage: spoilageOut, power }, tech, layout: L, d };
}
