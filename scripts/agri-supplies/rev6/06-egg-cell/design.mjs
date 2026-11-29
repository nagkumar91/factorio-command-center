// Design of the egg cell (revision 6, belt-free): layout (layout.mjs) turned into blueprint, manifest, ports and footprint, with every figure derived from the
// pinned prototypes. A pure function of prototypes.json.
import assert from 'node:assert/strict';
import { ORIGIN, YARD, N, E, S, W, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES, dims } from './lib.mjs';
import { buildLayout, MODULES, PK_BAR } from './layout.mjs';
import { addControls } from './controls.mjs';

export const TARGETS = { 'agricultural-science-pack': 60 };
export const REQUEST_MINUTES = 2;
export const EGG_CAP = 12;                  // eggs in the cell the controls hold to (read from every chamber)
export const KEEP_ALIVE_MINUTES = 10;       // a forced craft in every lineage at least this often
export const EXTERNAL_POLE = { x: 173, y: 72 };   // world tile (top-left of its 2 x 2) where the outside substation joins the entry substation (173,75)
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const amount = (list, name) => list.find(v => v.name === name);

// The arithmetic behind every figure, from the pinned recipes, machine and modules.
export function sizing(p) {
  const egg = p.recipes['pentapod-egg'], pack = p.recipes['agricultural-science-pack'], b = p.entities.biochamber, mod = p.modules['productivity-module-2'].effect;
  const nMod = MODULES.length, speed = b.crafting_speed * (1 + nMod * mod.speed), productivity = b.effect_receiver.base_effect.productivity + nMod * mod.productivity;
  const powerW = watts(b.energy_usage) * (1 + nMod * mod.consumption), nutrientJ = joules(p.items.nutrients.fuel_value), nutrientsPerSecondWorking = powerW / nutrientJ;
  const eggOut = amount(egg.results, 'pentapod-egg'), eggIn = amount(egg.ingredients, 'pentapod-egg'), nutrientsIn = amount(egg.ingredients, 'nutrients').amount, waterIn = amount(egg.ingredients, 'water').amount;
  // productivity does not apply to the amount marked ignored (the one egg that goes back in), so a craft gives 2 + 0.74 eggs and uses 1
  const eggsPerCraft = eggOut.amount + (eggOut.amount - (eggOut.ignored_by_productivity || 0)) * productivity, netEggsPerCraft = eggsPerCraft - eggIn.amount;
  const eggCraftSeconds = egg.energy_required / speed, packCraftSeconds = pack.energy_required / speed;
  const packsPerCraft = 1 * (1 + productivity), packCraftsNeeded = TARGETS['agricultural-science-pack'] / packsPerCraft;
  const eggCraftsNeeded = packCraftsNeeded / netEggsPerCraft;       // each pack craft eats one egg, each egg craft gains netEggsPerCraft
  const eggMachines = 6, packMachines = 3;
  const eggCraftCapacity = eggMachines * 60 / eggCraftSeconds, packCraftCapacity = packMachines * 60 / packCraftSeconds;
  const fuelPerEggCraft = nutrientsPerSecondWorking * eggCraftSeconds, fuelPerPackCraft = nutrientsPerSecondWorking * packCraftSeconds;
  const perMinute = {
    'agricultural-science-pack': packCraftsNeeded * packsPerCraft, bioflux: packCraftsNeeded * amount(pack.ingredients, 'bioflux').amount,
    nutrientsEggIngredient: eggCraftsNeeded * nutrientsIn, nutrientsEggFuel: eggCraftsNeeded * fuelPerEggCraft, nutrientsPackFuel: packCraftsNeeded * fuelPerPackCraft,
    water: eggCraftsNeeded * waterIn, waterBarrels: eggCraftsNeeded * waterIn / 50, netEggs: packCraftsNeeded,
  };
  perMinute.nutrients = perMinute.nutrientsEggIngredient + perMinute.nutrientsEggFuel + perMinute.nutrientsPackFuel;
  const eggSpoilSeconds = p.items['pentapod-egg'].spoil_ticks / 60;
  // requests: two minutes of demand, in whole items; an egg chamber's two chests share its figure but one chest never asks for more than one stack (100): a second slot is never drawn from while the first one ages and spoils
  const per = { egg: (perMinute.nutrientsEggIngredient + perMinute.nutrientsEggFuel) / eggMachines, packN: perMinute.nutrientsPackFuel / packMachines, bio: perMinute.bioflux / packMachines };
  const requests = { minutes: REQUEST_MINUTES, eggNutrientsPerChest: Math.min(p.items.nutrients.stack_size, Math.round(per.egg * REQUEST_MINUTES / 2)), eggNutrientsTwoMinutes: Math.round(per.egg * REQUEST_MINUTES), packNutrients: Math.ceil(per.packN * REQUEST_MINUTES - 1e-9), bioflux: Math.ceil(per.bio * REQUEST_MINUTES - 1e-9) };
  return {
    targets: TARGETS, speed, productivity, powerW, nutrientsPerSecondWorking, nMod, eggCraftSeconds, packCraftSeconds, eggsPerCraft, netEggsPerCraft, packsPerCraft,
    machines: { 'pentapod-egg': eggMachines, 'agricultural-science-pack': packMachines },
    craftsPerMinute: { 'pentapod-egg': eggCraftsNeeded, 'agricultural-science-pack': packCraftsNeeded },
    capacityCraftsPerMinute: { 'pentapod-egg': eggCraftCapacity, 'agricultural-science-pack': packCraftCapacity },
    duty: { 'pentapod-egg': eggCraftsNeeded / eggCraftCapacity, 'agricultural-science-pack': packCraftsNeeded / packCraftCapacity },
    perMinute, perChamber: { egg: { nutrients: (perMinute.nutrientsEggIngredient + perMinute.nutrientsEggFuel) / eggMachines, water: perMinute.water / eggMachines, waterBarrels: perMinute.waterBarrels / eggMachines }, pack: { nutrients: perMinute.nutrientsPackFuel / packMachines, bioflux: perMinute.bioflux / packMachines, packs: perMinute['agricultural-science-pack'] / packMachines } },
    eggSpoilSeconds, eggSpoilMinutes: eggSpoilSeconds / 60, startNutrients: nutrientsIn + 15, requests, packStack: p.items['agricultural-science-pack'].stack_size, packChestCap: PK_BAR * p.items['agricultural-science-pack'].stack_size,
    water: { barrelWater: 50, steelChestStacks: 48, barrelStack: p.items['water-barrel'].stack_size, tank: p.entities['storage-tank'].fluid_box.volume },
    wriggler: p.units['big-wriggler-pentapod-premature'],
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  assert.equal(z.speed.toFixed(6), '1.200000'); assert.equal(z.productivity.toFixed(6), '1.740000'.replace('1.74', '0.74'));
  const lay = buildLayout(z), L = lay.L;
  const controls = addControls(lay, z);
  const entities = L.entities, b = { x0: YARD.x0, y0: YARD.y0 };
  const rel = e => ({ ...e, position: { x: e.position.x - ORIGIN.x, y: e.position.y - ORIGIN.y } });
  const label = 'Egg cell rev 6 | 6 egg + 3 pack biochambers | 60 agricultural science packs a minute, crates only, sealed pentapod containment';
  const description = `Factorio ${p.gameVersion} Space Age, Gleba. A sealed 25 x 25 yard, no belts: robots fill the requester chests (nutrients, bioflux) and empty the pack chests PK_A, PK_B, PK_C; water comes in barrels you stock by hand into three steel chests at the north-east. Eggs stay in the nine biochambers and the direct inserters between them. Connect power to the labelled substation. See the README.`;
  const wires = [...L.wires.map(w => [...w])];
  const blueprint = { blueprint: { item: 'blueprint', label, description, version: blueprintVersion(p.gameVersion), icons: ['agricultural-science-pack', 'pentapod-egg', 'biochamber', 'laser-turret'].map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities: entities.map(rel), ...(wires.length ? { wires } : {}) } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(blueprint.blueprint.entities, p);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: 'every entity: closed wall ring, chambers, crates, pipes, water station, lasers, controls and panels; the robots, the roboport and the outside power are excluded', counts, entities: entities.length };
  assert.deepEqual([env.bounds.left, env.bounds.top, env.width, env.height], [0, 0, 25, 25]);
  const tech = technologyClosure(p, ['agricultural-science-pack'], [...new Set(entities.map(e => e.name))].concat(['pentapod-egg', 'empty-water-barrel', 'productivity-module-2']));
  const tile = e => ({ x: e.tile.x - ORIGIN.x, y: e.tile.y - ORIGIN.y }), world = e => ({ x: e.tile.x, y: e.tile.y });
  const fig = v => Number(v.toFixed(1));
  // ports: every crate is a port (chest tile, item, request, per-minute figure); eggs have none
  const names = { e1: '1', e2: '2' };
  const crateInfo = e => ({ entity: e.entity_number, tile: tile(e), world: world(e) });
  const nutrientPorts = [], biofluxPorts = [], packPorts = [], spoilagePorts = [], overflowPorts = [];
  const chestsOf = role => entities.filter(e => lay.roles.get(e.entity_number)?.role === role);
  for (const e of chestsOf('nutrient-request')) {
    const r = lay.roles.get(e.entity_number), n = chestsOf('nutrient-request').filter(x => lay.roles.get(x.entity_number).lineage === r.lineage && lay.roles.get(x.entity_number).key === r.key).sort((a, c) => a.tile.x - c.tile.x), idx = n.indexOf(e);
    const isP = r.key === 'p', chamberName = r.lineage + (isP ? 'P' : names[r.key]);
    nutrientPorts.push({ id: isP ? `RQ-N-${chamberName}` : `RQ-N-${chamberName}${'ab'[idx]}`, item: 'nutrients', kind: 'requester chest', chamber: chamberName, ...crateInfo(e), request: r.request, perMinute: fig((isP ? z.perChamber.pack.nutrients : z.perChamber.egg.nutrients / 2)) });
  }
  for (const e of chestsOf('bioflux-request')) { const r = lay.roles.get(e.entity_number); biofluxPorts.push({ id: `RQ-B-${r.lineage}`, item: 'bioflux', kind: 'requester chest', chamber: r.lineage + 'P', ...crateInfo(e), request: r.request, perMinute: fig(z.perChamber.pack.bioflux) }); }
  for (const e of chestsOf('pack-chest')) { const r = lay.roles.get(e.entity_number); packPorts.push({ id: `PK-${r.lineage}`, item: 'agricultural-science-pack', kind: 'passive provider chest', chamber: r.lineage + 'P', ...crateInfo(e), cap: r.cap, perMinute: fig(z.perChamber.pack.packs) }); }
  for (const e of chestsOf('spoilage-chest')) { const r = lay.roles.get(e.entity_number); spoilagePorts.push({ id: `SP-${r.lineage}${r.key === 'p' ? 'P' : names[r.key]}`, item: 'spoilage', kind: 'passive provider chest', chamber: r.lineage + (r.key === 'p' ? 'P' : names[r.key]), ...crateInfo(e) }); }
  for (const e of chestsOf('overflow-chest')) { const r = lay.roles.get(e.entity_number); overflowPorts.push({ id: `OV-${r.lineage}`, item: 'agricultural-science-pack', kind: 'plain steel chest (hand emptied, never in the logistic network)', chamber: r.lineage + 'P', ...crateInfo(e) }); }
  const byId = (a, c) => a.id.localeCompare(c.id);
  [nutrientPorts, biofluxPorts, packPorts, spoilagePorts, overflowPorts].forEach(a => a.sort(byId));
  const inputs = [...nutrientPorts, ...biofluxPorts];
  const outputs = [...packPorts];
  const handFed = { id: 'IN-W', item: 'water-barrel', kind: 'chests', entities: lay.L.entities.filter(e => e.name === 'steel-chest' && lay.roles.get(e.entity_number)?.role === 'barrel-chest').map(e => ({ entity: e.entity_number, world: world(e), tile: tile(e) })), returnChests: lay.L.entities.filter(e => lay.roles.get(e.entity_number)?.role === 'return-chest').map(e => ({ entity: e.entity_number, world: world(e), tile: tile(e) })), perMinute: fig(z.perMinute.waterBarrels), hourlyBarrels: Math.ceil(z.perMinute.waterBarrels * 60), stackSlots: 3 * z.water.steelChestStacks, barrelsHeld: 3 * z.water.steelChestStacks * z.water.barrelStack };
  const packOutputs = ['A', 'B', 'C'].map(lin => { const r = lay.routes.find(x => x.pack && !x.overflow && x.lineage === lin), ov = lay.routes.find(x => x.overflow && x.lineage === lin), ins = e => entities.find(x => x.entity_number === e); return { lineage: lin, inserter: r.inserter, inserterWorld: world(ins(r.inserter)), chest: r.destChest, chestWorld: world(ins(r.destChest)), overflowInserter: ov.inserter, overflowInserterWorld: world(ins(ov.inserter)), overflowChest: ov.destChest, overflowChestWorld: world(ins(ov.destChest)), perMinute: fig(z.perChamber.pack.packs) }; });
  const entry = entities.find(e => e.entity_number === lay.ids.entry);
  const power = { entry: entry.entity_number, panel: lay.ids.panels.power, label: 'POWER: connect substation', externalPole: { x: EXTERNAL_POLE.x - ORIGIN.x, y: EXTERNAL_POLE.y - ORIGIN.y }, externalPoleWorld: EXTERNAL_POLE, poles: entities.filter(e => /substation|medium-electric-pole/.test(e.name)).map(e => e.entity_number) };
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: lay.roles.get(e.entity_number)?.role, lineage: lay.roles.get(e.entity_number).lineage, key: lay.roles.get(e.entity_number).key, tile: tile(e), world: world(e), direction: e.direction || 0, modules: MODULES.length }));
  const manifest = {
    schema: 1, id: '06-egg-cell', revision: 6, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: 'the only place pentapod eggs exist: three independent egg lineages in a sealed, laser-guarded yard make agricultural science packs from bioflux and nutrients',
    products: ['agricultural-science-pack'], targets: TARGETS, equipment: { machines: ['biochamber', 'assembling-machine-3'], inserter: 'fast-inserter', transport: 'robots and chests, no belts', modulesPerChamber: MODULES.length, module: 'productivity-module-2', defence: 'laser-turret', quality: 'normal' },
    footprint, origin: ORIGIN, yard: YARD, eggCap: EGG_CAP, keepAliveMinutes: KEEP_ALIVE_MINUTES,
    inputPorts: inputs, handFedInputs: [handFed], outputPorts: outputs, packOutputs, spoilagePorts, overflowPorts, power, machines, roles: Object.fromEntries([...lay.roles].map(([k, v]) => [k, v])), routes: lay.routes,
    controls: controls.manifest, technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: z, status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, origin: ORIGIN, inputs, handFed, outputs, packOutputs, spoilagePorts, overflowPorts, power }, tech, layout: L, lay, d: { description, label } };
}
