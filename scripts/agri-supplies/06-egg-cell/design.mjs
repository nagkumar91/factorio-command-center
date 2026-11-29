// Design of the egg cell: layout (layout.mjs) turned into blueprint, manifest, ports and footprint, with every figure derived from the
// pinned prototypes. A pure function of prototypes.json.
import assert from 'node:assert/strict';
import { ORIGIN, YARD, N, E, S, W, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES, dims } from './lib.mjs';
import { buildLayout, ROWS, COL, MODULES } from './layout.mjs';
import { addControls } from './controls.mjs';

export const TARGETS = { 'agricultural-science-pack': 60 };
export const EGG_CAP = 12;                  // eggs in the cell the controls hold to (read from every chamber)
export const KEEP_ALIVE_MINUTES = 10;       // a forced craft in every lineage at least this often
export const GATES = { bioflux: [177, 74], nutrients: [179, 74], packs: [194, 86] };
export const EXTERNAL_POLE = { x: 184, y: 72 };   // world tile where the outside substation joins the entry substation (183,75)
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
  return {
    targets: TARGETS, speed, productivity, powerW, nutrientsPerSecondWorking, nMod, eggCraftSeconds, packCraftSeconds, eggsPerCraft, netEggsPerCraft, packsPerCraft,
    machines: { 'pentapod-egg': eggMachines, 'agricultural-science-pack': packMachines },
    craftsPerMinute: { 'pentapod-egg': eggCraftsNeeded, 'agricultural-science-pack': packCraftsNeeded },
    capacityCraftsPerMinute: { 'pentapod-egg': eggCraftCapacity, 'agricultural-science-pack': packCraftCapacity },
    duty: { 'pentapod-egg': eggCraftsNeeded / eggCraftCapacity, 'agricultural-science-pack': packCraftsNeeded / packCraftCapacity },
    perMinute, perChamber: { egg: { nutrients: (perMinute.nutrientsEggIngredient + perMinute.nutrientsEggFuel) / eggMachines, water: perMinute.water / eggMachines, waterBarrels: perMinute.waterBarrels / eggMachines }, pack: { nutrients: perMinute.nutrientsPackFuel / packMachines, bioflux: perMinute.bioflux / packMachines, packs: perMinute['agricultural-science-pack'] / packMachines } },
    eggSpoilSeconds, eggSpoilMinutes: eggSpoilSeconds / 60, startNutrients: nutrientsIn + 15,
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
  const label = 'Egg cell | 6 egg + 3 pack biochambers | 60 agricultural science packs a minute, sealed pentapod containment';
  const description = `Factorio ${p.gameVersion} Space Age, Gleba. A sealed 25 x 25 yard. North gates: bioflux (left) and nutrients (right); east gate: agricultural science packs; barrels of water in the three steel chests at the south-east corner. Eggs stay in the nine biochambers and the direct inserters between them. Connect power to the labelled substation. See the README.`;
  const wires = [...L.wires.map(w => [...w])];
  const blueprint = { blueprint: { item: 'blueprint', label, description, version: blueprintVersion(p.gameVersion), icons: ['agricultural-science-pack', 'pentapod-egg', 'biochamber', 'laser-turret'].map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities: entities.map(rel), ...(wires.length ? { wires } : {}) } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(blueprint.blueprint.entities, p);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: 'every entity: wall ring, gates, chambers, belts, pipes, water station, lasers, controls and panels; external supply and the outside belts, power and bots excluded', counts, entities: entities.length };
  assert.deepEqual([env.bounds.left, env.bounds.top, env.width, env.height], [0, 0, 25, 25]);
  const tech = technologyClosure(p, ['agricultural-science-pack'], [...new Set(entities.map(e => e.name))].concat(['pentapod-egg', 'empty-water-barrel', 'productivity-module-2']));
  const tile = e => ({ x: e.tile.x - ORIGIN.x, y: e.tile.y - ORIGIN.y }), world = e => ({ x: e.tile.x, y: e.tile.y });
  const fig = v => Number(v.toFixed(1));
  const bioGate = entities.find(e => e.entity_number === lay.ids.bioGate), nutGate = entities.find(e => e.entity_number === lay.ids.nutrientGate), packGate = entities.find(e => e.entity_number === lay.ids.packGate);
  const port = (id, item, kind, e, side, perMinute, panel, extra = {}) => ({ id, item, kind, side, flow: { north: 'south', east: 'east', south: 'north', west: 'west' }[side], entity: e.entity_number, tile: tile(e), world: world(e), externalContact: { x: e.tile.x + ({ north: 0, east: 1, south: 0, west: -1 })[side], y: e.tile.y + ({ north: -1, east: 0, south: 1, west: 0 })[side] }, perMinute, panel, label: entities.find(x => x.entity_number === panel).text, ...extra });
  const inputs = [
    port('IN-1', 'bioflux', 'belt', bioGate, 'north', fig(z.perMinute.bioflux), lay.ids.panels.bioflux),
    port('IN-2', 'nutrients', 'belt', nutGate, 'north', fig(z.perMinute.nutrients), lay.ids.panels.nutrients, { perLaneNote: 'one lane of a turbo belt or both of a fast belt' }),
  ];
  const outputs = [port('OUT-1', 'agricultural-science-pack', 'belt', packGate, 'east', TARGETS['agricultural-science-pack'], lay.ids.panels.packs)];
  const handFed = { id: 'IN-3', item: 'water-barrel', kind: 'chests', entities: lay.L.entities.filter(e => e.name === 'steel-chest' && lay.roles.get(e.entity_number).role === 'barrel-chest').map(e => ({ entity: e.entity_number, world: world(e), tile: tile(e) })), perMinute: fig(z.perMinute.waterBarrels), hourlyBarrels: Math.ceil(z.perMinute.waterBarrels * 60), stackSlots: 3 * z.water.steelChestStacks, barrelsHeld: 3 * z.water.steelChestStacks * z.water.barrelStack };
  const packOutputs = ['A', 'B', 'C'].map(lin => { const y = ROWS[lin] + 1, inserter = entities.find(e => e.name === 'fast-inserter' && lay.roles.get(e.entity_number).role === 'pack-out' && e.position.y === y + 0.5), belt = L.at(187, y); return { lineage: lin, inserter: inserter.entity_number, inserterWorld: world(inserter), beltEntity: belt.entity_number, beltWorld: world(belt), perMinute: fig(z.perChamber.pack.packs) }; });
  const entry = entities.find(e => e.entity_number === lay.ids.entry);
  const power = { entry: entry.entity_number, panel: lay.ids.panels.power, label: 'POWER: connect substation', externalPole: { x: EXTERNAL_POLE.x - ORIGIN.x, y: EXTERNAL_POLE.y - ORIGIN.y }, externalPoleWorld: EXTERNAL_POLE, poles: entities.filter(e => /substation|medium-electric-pole/.test(e.name)).map(e => e.entity_number) };
  const machines = entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: lay.roles.get(e.entity_number).role, lineage: lay.roles.get(e.entity_number).lineage, key: lay.roles.get(e.entity_number).key, tile: tile(e), world: world(e), direction: e.direction || 0, modules: MODULES.length }));
  const manifest = {
    schema: 1, id: '06-egg-cell', revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: 'the only place pentapod eggs exist: three independent egg lineages in a sealed, laser-guarded yard make agricultural science packs from bioflux and nutrients',
    products: ['agricultural-science-pack'], targets: TARGETS, equipment: { machines: ['biochamber', 'assembling-machine-3'], inserter: 'fast-inserter', transport: 'fast-transport-belt', modulesPerChamber: MODULES.length, module: 'productivity-module-2', defence: 'laser-turret', quality: 'normal' },
    footprint, origin: ORIGIN, yard: YARD, eggCap: EGG_CAP, keepAliveMinutes: KEEP_ALIVE_MINUTES,
    inputPorts: inputs, handFedInputs: [handFed], outputPorts: outputs, packOutputs, power, machines, roles: Object.fromEntries([...lay.roles].map(([k, v]) => [k, v])), routes: lay.routes.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /Tile$|^destBelt$/.test(k) ? [v[0] - ORIGIN.x, v[1] - ORIGIN.y] : v]))),
    controls: controls.manifest, technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: z, status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, origin: ORIGIN, inputs, handFed, outputs, packOutputs, power }, tech, layout: L, lay, d: { description, label } };
}
