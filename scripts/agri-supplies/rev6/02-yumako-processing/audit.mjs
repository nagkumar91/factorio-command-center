// Static audit of the revision 6 yumako processing blueprint (brief 2, belt free): names, collisions, the machines, their recipe, modules and fuel, crates,
// every inserter's pickup, drop and filter, the circuit cap on the mash arms, power, ports (with their world coordinates), panels and the arithmetic.
//   node scripts/agri-supplies/rev6/02-yumako-processing/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, allWires, MACHINES, collisions, insertTiles, entityAt, powerCoverage, envelope, distance, box, intersects } from './lib.mjs';
import { ANCHOR, MODULE, MODULES, MODULE_INVENTORY, SEED_ARM_FILTER, MASH_ARM, MASH_CAP, NEIGHBOURS } from './design.mjs';

const ALLOWED = ['biochamber', 'fast-inserter', 'bulk-inserter', 'medium-electric-pole', 'passive-provider-chest', 'requester-chest', 'display-panel'];
// The brief's tile centres (world), the ports and entities it names.
export const BRIEF = {
  chambers: [{ x: 166.5, y: 56.5 }, { x: 162.5, y: 60.5 }],
  towerInserters: NEIGHBOURS.towerInserters,
  mashArms: [{ x: 168.5, y: 56.5 }, { x: 164.5, y: 60.5 }], mashCrates: { PM1: { x: 169.5, y: 56.5 }, PM2: { x: 165.5, y: 60.5 } },
  seedArms: [{ x: 166.5, y: 54.5 }, { x: 162.5, y: 62.5 }], seedCrates: { S1: { x: 166.5, y: 53.5 }, S2: { x: 162.5, y: 63.5 } },
  fuelCrates: { 'RQ-N1': { x: 166.5, y: 59.5 }, 'RQ-N2': { x: 159.5, y: 60.5 } }, fuelArms: [{ x: 166.5, y: 58.5 }, { x: 160.5, y: 60.5 }],
  roboportKeepClear: { left: 171, right: 175, top: 66, bottom: 70 },
  box: { left: 158, right: 172, top: 52, bottom: 65 },
  logisticAreaMaxY: 92.5,
  // Brief 1's tiles (tower 3 x 3 at (162.5, 56.5), its seed requester and inserter, the two tower inserters): nothing of this string may stand on them.
  brief1: [{ x: 162.5, y: 53.5 }, { x: 162.5, y: 54.5 }, { x: 164.5, y: 56.5 }, { x: 162.5, y: 58.5 }, ...[-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dy => ({ x: 162.5 + dx, y: 56.5 + dy })))],
};
const same = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
const vec = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] };

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities the brief allows: biochambers, fast inserters (seed and fuel arms), bulk inserters (the mash arms only), medium poles, passive provider and requester chests, display panels', es.every(e => ALLOWED.includes(e.name)) && es.filter(e => e.name === 'bulk-inserter').every(e => e.filters?.[0]?.name === 'yumako-mash'));
  check('No belt, underground belt, pipe, splitter, loader, roboport, robot, beacon, tile, nonnormal quality or custom inserter reach (no belts anywhere)', es.every(e => !/belt|underground|pipe|splitter|loader|roboport|beacon/.test(e.name)) && es.every(e => !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size) && !bp.tiles);
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities, with its top-left tile at the anchor', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0 && m.anchor.x === ANCHOR.x && m.anchor.y === ANCHOR.y, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));
  const wb = { left: ANCHOR.x + env.bounds.left, right: ANCHOR.x + env.bounds.right, top: ANCHOR.y + env.bounds.top, bottom: ANCHOR.y + env.bounds.bottom };
  check('In world tiles the footprint lies inside the brief\'s box x158-172, y52-65 and clear of the roboport (171-175, 66-70); every chest is inside the roboport\'s logistic area (y <= 92.5)', wb.left >= BRIEF.box.left && wb.right <= BRIEF.box.right && wb.top >= BRIEF.box.top && wb.bottom <= BRIEF.box.bottom && !intersects(wb, BRIEF.roboportKeepClear) && wb.bottom <= BRIEF.logisticAreaMaxY, wb);
  const worldOf = e => ({ x: ANCHOR.x + e.position.x, y: ANCHOR.y + e.position.y });

  // ---- the machines -----------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  check('Two biochambers on the fixed recipe yumako-processing, centred where the brief says (world (166.5, 56.5) and (162.5, 60.5)); the recipe is makeable in a biochamber', machines.length === 2 && machines.every(e => e.recipe === 'yumako-processing') && machines.every((e, i) => same(worldOf(e), BRIEF.chambers[i])) && p.recipes['yumako-processing'].categories.some(c => p.entities.biochamber.crafting_categories.includes(c)));
  const wantModules = JSON.stringify([{ id: { name: MODULE }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: MODULE_INVENTORY, stack })) } }]);
  check(`Each biochamber requests exactly ${MODULES} ${MODULE} (it has ${p.entities.biochamber.module_slots} slots, allows productivity, and the recipe allows productivity); no other entity carries items`, machines.every(e => JSON.stringify(e.items) === wantModules) && es.filter(e => !MACHINES.includes(e.name)).every(e => !e.items) && p.entities.biochamber.module_slots === MODULES && p.entities.biochamber.allowed_effects.includes('productivity') && p.recipes['yumako-processing'].allow_productivity === true);
  const z = m.sizing, r = p.recipes['yumako-processing'], b = p.entities.biochamber, mod = p.modules[MODULE];
  const productivity = b.effect_receiver.base_effect.productivity + MODULES * mod.effect.productivity, speed = b.crafting_speed * (1 + MODULES * mod.effect.speed);
  check('The brief\'s cell: productivity 1.74 (base 0.5 plus four modules), crafting speed 1.2, 1.7 MW = 0.85 nutrients a second while crafting', Math.abs(1 + productivity - 1.74) < 1e-9 && Math.abs(speed - 1.2) < 1e-9 && Math.abs(z.powerWatts - 1.7e6) < 1 && Math.abs(z.nutrientsPerSecondWhileCrafting - 0.85) < 1e-9, { productivity, speed, power: z.powerWatts });
  const crafts = 60 * speed / r.energy_required;
  check('One chamber alone can carry the target (case (c)): 68.5 fruit a minute <= 72; two chambers have 2.1 times the need', Math.abs(z.craftsPerMinuteEach - crafts) < 1e-9 && z.craftsPerMinuteEach >= m.targets.yumako && z.craftsPerMinuteEach * 2 >= m.targets.yumako, { craftsPerMinuteEach: crafts });
  check('Figures follow from the recipe: mash 2 x 1.74 = 3.48 and seeds 0.02 x 1.74 per craft; 68.5 fruit a minute give 238.4 mash, 2.38 seeds, 48.5 nutrients', Math.abs(z.perCraft['yumako-mash'] - 3.48) < 1e-9 && Math.abs(z.perCraft['yumako-seed'] - 0.0348) < 1e-9 && Math.abs(z.perMinute['yumako-mash'] - 238.38) < 0.01 && Math.abs(z.perMinute['yumako-seed'] - 2.3838) < 0.001 && Math.abs(z.perMinute.nutrients - 48.5) < 0.1, z.perMinute);
  check('The biochamber burns nutrients (its only fuel); yumako, mash and seeds are chemical fuel and cannot', b.energy_source.type === 'burner' && b.energy_source.fuel_categories.join() === 'nutrients' && p.items.nutrients.fuel_categories.join() === 'nutrients' && ['yumako', 'yumako-mash', 'yumako-seed'].every(n => !p.items[n].fuel_categories.includes('nutrients')));

  // ---- inserters -----------------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(rt => [rt.inserter, rt]));
  check('Every inserter has exactly one declared route: a mash arm, a seed arm and a fuel arm for each chamber (six)', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)) && inserters.length === 6);
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p), src = entityAt(es, p, pickup), dst = entityAt(es, p, drop);
    if (src?.entity_number !== rt.sourceEntity || dst?.entity_number !== rt.destEntity) problems.push({ inserter: e.entity_number, label: rt.label, pickup: src && [src.entity_number, src.name], drop: dst && [dst.entity_number, dst.name] });
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route', problems.length === 0, problems);
  const at = w => es.find(e => same(worldOf(e), w));
  const mashArms = BRIEF.mashArms.map(at), mashCrates = Object.values(BRIEF.mashCrates).map(at);
  check(`Mash arms: one ${MASH_ARM} per chamber at the brief's (168.5, 56.5) and (164.5, 60.5), whitelist yumako-mash only, dropping into the passive provider crates PM1 (169.5, 56.5) and PM2 (165.5, 60.5)`, mashArms.every((e, i) => e && e.name === MASH_ARM && e.use_filters === true && e.filter_mode === 'whitelist' && e.filters.length === 1 && e.filters[0].name === 'yumako-mash' && p.entities[e.name].filter_count >= 1 && mashCrates[i]?.name === 'passive-provider-chest' && byInserter.get(e.entity_number).destEntity === mashCrates[i].entity_number));
  const wires = allWires(bp), wired = (a, c, b) => wires.some(w => (w[0] === a.entity_number && w[1] === c && w[2] === b.entity_number && w[3] === c) || (w[2] === a.entity_number && w[3] === c && w[0] === b.entity_number && w[1] === c));
  const cond = e => e?.control_behavior?.circuit_condition;
  check(`The circuit cap: each mash arm has a red wire to its crate and works only while the crate holds fewer than ${MASH_CAP} mash (one minute of a chamber's 119 a minute, half the 3 minute life); wire length within reach`, mashArms.every((e, i) => { const c = mashCrates[i], cc = cond(e); return e.control_behavior.circuit_enabled === true && cc?.first_signal?.name === 'yumako-mash' && cc.comparator === '<' && cc.constant === MASH_CAP && wired(e, 1, c) && distance(e, c) <= Math.min(p.entities[e.name].circuit_wire_max_distance, p.entities[c.name].circuit_wire_max_distance); }) && es.filter(e => e.control_behavior).length === 2);
  const seedArms = BRIEF.seedArms.map(at), seedCrates = Object.values(BRIEF.seedCrates).map(at);
  check('Seed arms are the brief\'s (166.5, 54.5) and (162.5, 62.5): fast inserter whitelisted to yumako-seed and spoilage, into the crates S1 (166.5, 53.5) and S2 (162.5, 63.5)', seedArms.every((e, i) => e && e.name === 'fast-inserter' && e.use_filters === true && e.filter_mode === 'whitelist' && JSON.stringify(e.filters.map(f => f.name)) === JSON.stringify(SEED_ARM_FILTER) && seedCrates[i]?.name === 'passive-provider-chest' && byInserter.get(e.entity_number).destEntity === seedCrates[i].entity_number));
  const fuelArms = BRIEF.fuelArms.map(at), fuelCrates = Object.values(BRIEF.fuelCrates).map(at);
  check('Fuel arms are the brief\'s (166.5, 58.5) and (160.5, 60.5): fast inserters without a filter, from the requester crates RQ-N1 (166.5, 59.5) and RQ-N2 (159.5, 60.5) into the chambers', fuelArms.every((e, i) => e && e.name === 'fast-inserter' && !e.use_filters && fuelCrates[i]?.name === 'requester-chest' && byInserter.get(e.entity_number).sourceEntity === fuelCrates[i].entity_number && byInserter.get(e.entity_number).destEntity === machines[i].entity_number));
  // ---- crates ---------------------------------------------------------------------------------------------------------
  const chestsP = es.filter(e => e.name === 'passive-provider-chest'), chestsR = es.filter(e => e.name === 'requester-chest');
  check('Four passive provider crates (PM1, PM2, S1, S2; 48 slots) and two requester crates (RQ-N1, RQ-N2); no inserter takes from a provider crate (only robots do)', chestsP.length === 4 && chestsR.length === 2 && p.entities['passive-provider-chest'].inventory_size === 48 && p.entities['passive-provider-chest'].logistic_mode === 'passive-provider' && p.entities['requester-chest'].logistic_mode === 'requester' && inserters.every(e => !chestsP.includes(entityAt(es, p, insertTiles(e, p).pickup))));
  const reqOk = c => { const f = c.request_filters?.sections; return Array.isArray(f) && f.length === 1 && f[0].filters.length === 1 && f[0].filters[0].name === 'nutrients' && f[0].filters[0].count === z.requestNutrients && f[0].filters[0].comparator === '=' && (f[0].filters[0].quality || 'normal') === 'normal'; };
  check(`Each requester crate asks for exactly ${z.requestNutrients} nutrients (two minutes of ${z.perMinute.nutrientsEach.toFixed(1)} a minute, rounded up) and nothing else; nutrients spoil in 5 minutes, so two minutes of stock stays fresh`, chestsR.every(reqOk) && z.requestNutrients === 49 && p.items.nutrients.spoil_ticks === 18000);
  // ---- tower hand-off (brief 1) -------------------------------------------------------------------------------------
  const free = BRIEF.brief1.every(w => !es.some(e => { const bx = box(e, p); return w.x - ANCHOR.x > bx.left && w.x - ANCHOR.x < bx.right && w.y - ANCHOR.y > bx.top && w.y - ANCHOR.y < bx.bottom; }));
  check('Brief 1\'s tiles are clear: the tower (162.5, 56.5), its seed requester (162.5, 53.5) with inserter (162.5, 54.5), and the two tower inserters (164.5, 56.5) and (162.5, 58.5)', free);
  const towerDrops = BRIEF.towerInserters.map((w, i) => { const v = vec[[4, 8][i]]; return entityAt(es, p, { x: Math.floor(w.x) - ANCHOR.x + v[0], y: Math.floor(w.y) - ANCHOR.y + v[1] })?.entity_number; });
  check('A tower inserter at (164.5, 56.5) facing east drops into YP1 and one at (162.5, 58.5) facing south drops into YP2', towerDrops[0] === machines[0].entity_number && towerDrops[1] === machines[1].entity_number, towerDrops);
  // ---- power -----------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every inserter is inside a medium pole\'s supply area (the biochambers burn nutrients and need no power)', cover.unpowered.length === 0 && cover.poles.length === 3, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole, mp = p.entities['medium-electric-pole'];
  const towerCovered = BRIEF.towerInserters.every(w => cover.poles.some(pl => { const reach = mp.supply_area_distance, c = { x: w.x - ANCHOR.x, y: w.y - ANCHOR.y }; return intersects({ left: c.x - 0.15, right: c.x + 0.15, top: c.y - 0.15, bottom: c.y + 0.15 }, { left: pl.position.x - reach, right: pl.position.x + reach, top: pl.position.y - reach, bottom: pl.position.y + reach }); }));
  const poleWires = wires.filter(w => ids.get(w[0])?.name === 'medium-electric-pole' && ids.get(w[2])?.name === 'medium-electric-pole' && w[1] === 5 && w[3] === 5);
  check('Three medium poles joined by copper wire (all within reach); the entry pole is (164.5, 58.5) and also powers brief 1\'s two tower inserters; room outside for an external pole within wire reach', entry?.name === 'medium-electric-pole' && same(worldOf(entry), { x: 164.5, y: 58.5 }) && towerCovered && poleWires.length === 2 && poleWires.every(w => distance(ids.get(w[0]), ids.get(w[2])) <= mp.maximum_wire_distance) && distance(entry, { position: ext }) <= mp.maximum_wire_distance && !es.some(e => intersects(box(e, p), { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 })) && get(m.power.panel)?.text === m.power.label && JSON.stringify(m.power.poles) === JSON.stringify(cover.poles.map(e => e.entity_number)), { wires: poleWires.length });
  check('No other wire in the string: two red wires (mash arm to crate) and two copper wires (poles)', wires.length === 4 && wires.filter(w => w[1] === 1).length === 2);
  // ---- ports, panels -----------------------------------------------------------------------------------------------------
  const ports = [...m.inputPorts, ...m.outputPorts], byId = Object.fromEntries(ports.map(x => [x.id, x]));
  check('Port world coordinates are the brief\'s: fruit (164.5, 56.5) and (162.5, 58.5); nutrients RQ-N1 (166.5, 59.5), RQ-N2 (159.5, 60.5); mash PM1 (169.5, 56.5), PM2 (165.5, 60.5); seeds S1 (166.5, 53.5), S2 (162.5, 63.5)',
    same(byId['IN-FRUIT-1'].world, BRIEF.towerInserters[0]) && same(byId['IN-FRUIT-2'].world, BRIEF.towerInserters[1]) && same(byId['RQ-N1'].world, BRIEF.fuelCrates['RQ-N1']) && same(byId['RQ-N2'].world, BRIEF.fuelCrates['RQ-N2']) && same(byId.PM1.world, BRIEF.mashCrates.PM1) && same(byId.PM2.world, BRIEF.mashCrates.PM2) && same(byId.S1.world, BRIEF.seedCrates.S1) && same(byId.S2.world, BRIEF.seedCrates.S2) && ['RQ-N1', 'RQ-N2', 'PM1', 'PM2', 'S1', 'S2'].every(id => same(worldOf(get(byId[id].entity)), byId[id].world)), ports.map(x => [x.id, x.world]));
  const panelOk = x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.name === x.item && pn.icon.type === 'item' && pn.text === x.label && pn.text.startsWith(m.inputPorts.includes(x) ? 'IN: ' : 'OUT: ') && pn.text.endsWith(` ${x.perMinute}/min`) && distance(pn, get(x.entity)) <= 3.2; };
  check('Every port has a display panel with its item icon, "IN:"/"OUT:" text and the per-minute figure, within three tiles', ports.every(panelOk), ports.filter(x => !panelOk(x)).map(x => x.id));
  check('The port set is exactly: fruit (two tower inserters) and nutrients (two requester crates) in; mash (two provider crates) and seeds (two provider crates) out; nine panels (eight ports and the power label)', JSON.stringify(m.inputPorts.map(x => x.item)) === '["yumako","yumako","nutrients","nutrients"]' && JSON.stringify(m.outputPorts.map(x => x.item)) === '["yumako-mash","yumako-mash","yumako-seed","yumako-seed"]' && es.filter(e => e.name === 'display-panel').length === 9);
  const rb = z.robots;
  check('Robot arithmetic from the pinned technologies: speed research 1-4 gives +175% (8.25 tiles a second), storage 1-2 a payload of 3; the four mash legs need 3, 2, 3, 2 robots (the brief: 3+3+2+2), nutrients 2+2, seeds 1', Math.abs(rb.speedBonus - 1.75) < 1e-9 && rb.storageBonus === 2 && Math.abs(rb.tilesPerSecond - 8.25) < 1e-9 && rb.payload === 3 && JSON.stringify(Object.values(rb.mash).map(l => l.botsPlanned)) === '[3,2,3,2]' && rb.nutrientBots === 4 && rb.seedBots === 1, { mash: Object.values(rb.mash).map(l => l.botsPlanned) });
  check('Blueprint label and description are set, four icons', !!bp.label && !!bp.description && bp.icons.length === 4);
  return { passed: errors.length === 0, checksTotal: checks.length, checks, errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : published();
  const [p, m] = await Promise.all([prototypes(), readJson(path.join(dir, 'manifest.json'))]);
  const audit = auditBlueprint(decode(await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')), m, p);
  if (process.argv.includes('--write')) await fs.writeFile(path.join(dir, 'static-audit.json'), json(audit));
  console.log(JSON.stringify({ passed: audit.passed, checks: audit.checksTotal, errors: audit.errors }, null, 2));
  if (!audit.passed) process.exitCode = 1;
}
