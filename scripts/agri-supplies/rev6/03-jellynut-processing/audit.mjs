// Static audit of the jellynut processing blueprint, revision 6 (no belts): names, collisions, the machine, its recipe, modules and fuel, every inserter's
// pickup, drop, filter and circuit gate, chests and their requests, wires, power, ports, panels, world placement and the capacity arithmetic.
//   node scripts/agri-supplies/rev6/03-jellynut-processing/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, N, E, S, W, opposite, MACHINES, collisions, insertTiles, entityAt, powerCoverage, envelope, distance, box, intersects, allWires } from './lib.mjs';
import { ARM_PER_SECOND, MODULES, SEED_REQUEST, FUEL_REQUEST, JELLY_CAP, JELLY_ARM_FILTER, WORLD, NEIGHBOURS } from './design.mjs';

const ALLOWED = ['biochamber', 'agricultural-tower', 'fast-inserter', 'bulk-inserter', 'substation', 'display-panel', 'passive-provider-chest', 'requester-chest'];

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities the brief allows: tower, biochamber, fast and bulk inserters, two kinds of logistic chest, substation, display panels', es.every(e => ALLOWED.includes(e.name)));
  check('No belt, underground, pipe, splitter, loader, roboport or other pole; power by one substation', es.every(e => !/belt|underground|pipe|splitter|loader|roboport|pole|stack-inserter/.test(e.name)) && es.filter(e => e.name === 'substation').length === 1);
  const withWires = es.filter(e => e.wires);
  check('Nothing else on any entity: no nonnormal quality, custom inserter reach, tiles or beacons; control behaviour only on the two jelly inserters; wires only the two chest-to-inserter circuit links', es.every(e => !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size && (!e.control_behavior || (e.name === 'bulk-inserter' && e.use_filters))) && !bp.tiles && !bp.wires && allWires(bp).length === 2 && withWires.length === 2 && withWires.every(e => e.name === 'passive-provider-chest'));
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));

  // ---- world placement: the brief's coordinates, at the blueprint origin ------------------------------------------
  const o = m.worldOrigin, world = e => ({ x: e.position.x + o.x, y: e.position.y + o.y });
  const at = (name, x, y) => es.filter(e => e.name === name && world(e).x === x && world(e).y === y);
  check('World placement (blueprint top-left on the origin tile): tower T2 (192.5,56.5), chamber JP1 (188.5,56.5), the brief\'s inserters and chests stand on exactly the brief\'s tiles',
    at('agricultural-tower', 192.5, 56.5).length === 1 && at('biochamber', 188.5, 56.5).length === 1
    && [WORLD.fruitArm, WORLD.seedArm, WORLD.returnArm, WORLD.fuelArm].every(t => at('fast-inserter', t.x, t.y).length === 1)
    && [WORLD.jellyArmA, WORLD.jellyArmB].every(t => at('bulk-inserter', t.x, t.y).length === 1)
    && [WORLD.pj1a, WORLD.pj1b, WORLD.s3].every(t => at('passive-provider-chest', t.x, t.y).length === 1) && [WORLD.rqs2, WORLD.rqn3].every(t => at('requester-chest', t.x, t.y).length === 1));
  const bx = { left: 183, right: 196, top: 52, bottom: 63 };
  check('Everything stands inside the brief\'s box x183-195, y52-62, and every chest at y <= 92.5 (the roboport (173,68) covers x148-198, y43-93)', es.every(e => { const b = box(e, p, 'selection_box'), w = { left: b.left + o.x, right: b.right + o.x, top: b.top + o.y, bottom: b.bottom + o.y }; return w.left >= bx.left && w.right <= bx.right && w.top >= bx.top && w.bottom <= bx.bottom; }) && es.filter(e => /chest/.test(e.name)).every(e => world(e).y <= 92.5 && world(e).y >= 43 && world(e).x >= 148 && world(e).x <= 198));

  // ---- the machine --------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  const jp1 = machines[0], z = m.sizing, r = p.recipes['jellynut-processing'], b = p.entities.biochamber;
  check('The one machine is a biochamber on the fixed recipe jellynut-processing (category organic, makeable in a biochamber)', machines.length === 1 && jp1.recipe === 'jellynut-processing' && r.categories.some(c => b.crafting_categories.includes(c)));
  const modSlots = (jp1.items || []).flatMap(it => it.items.in_inventory.map(s => [it.id.name, s.inventory, s.stack, s.count]));
  check('The biochamber carries an item request for 4 productivity-module-2, one in each of the 4 module slots', b.module_slots === 4 && JSON.stringify(modSlots) === JSON.stringify([0, 1, 2, 3].map(i => [MODULES.name, 4, i, 1])) && p.modules[MODULES.name].category === 'productivity' && p.recipes['jellynut-processing'].allow_productivity === true);
  const mod = p.modules[MODULES.name].effect, speed = b.crafting_speed * (1 + 4 * mod.speed), prod = b.effect_receiver.base_effect.productivity + 4 * mod.productivity, power = 500e3 * (1 + 4 * mod.consumption);
  const crafts = 60 * speed / r.energy_required;
  check('Speed 1.2, productivity 1.74x and 1.7 MW with the four modules, from the pinned data', Math.abs(speed - 1.2) < 1e-9 && Math.abs(prod - 0.74) < 1e-9 && Math.abs(power - 1.7e6) < 1 && Math.abs(z.speed - speed) < 1e-9 && Math.abs(z.productivity - prod) < 1e-9);
  check('Crafting capacity covers the target (191 jelly a minute) and the figures follow from the recipe: 4 jelly + 2% seed, times 1.74', crafts + 1e-9 >= z.requiredCraftsPerMinute && Math.abs(z.perMinute.jelly - 191) < 1e-6 && Math.abs(z.perCraft.jelly - 4 * 1.74) < 1e-9 && Math.abs(z.perCraft['jellynut-seed'] - 0.02 * 1.74) < 1e-9 && Math.abs(z.perMinute.jellynut - 191 / 6.96) < 1e-9, { crafts });
  check('Fewest machines: one chamber at duty below 0.5, so a second would add nothing', z.duty < 0.5 && z.duty > 0.3, z.duty);
  check('The biochamber burns nutrients (its only fuel) and the recipe takes only jellynut; the fuel arm is the only nutrients route', b.energy_source.type === 'burner' && b.energy_source.fuel_categories.join() === 'nutrients' && ['jellynut', 'jelly', 'jellynut-seed'].every(n => !p.items[n].fuel_categories?.includes('nutrients')) && r.ingredients.length === 1 && r.ingredients[0].name === 'jellynut');
  // ---- the tower ---------------------------------------------------------------------------------------------------------
  const tower = es.find(e => e.name === 'agricultural-tower'), tp = p.entities['agricultural-tower'];
  check('The tower is the pinned agricultural tower (radius 3, 3 input slots) and the planted jellystem is a 5 minute, 50 fruit plant on natural jellynut soil', tp.radius === 3 && tp.input_inventory_size === 3 && p.entities.jellystem.growth_ticks === 18000 && p.entities.jellystem.tile_restriction?.includes('natural-jellynut-soil') && p.entities.jellystem.minable_results[0].amount === 50 && p.items['jellynut-seed'].plant_result === 'jellystem' && z.tree.treesNeeded < 3 && z.tree.treesNeeded > 2.5, z.tree);
  // ---- inserters -----------------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(r => [r.inserter, r]));
  check('Every inserter has exactly one declared route, and every route is chest or machine to chest or machine (no belt)', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)) && m.routes.every(rt => rt.sourceEntity && rt.destEntity && !rt.sourceBelts && !rt.destBelts) && inserters.length === 6);
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p), src = entityAt(es, p, pickup), dst = entityAt(es, p, drop);
    if (src?.entity_number !== rt.sourceEntity || dst?.entity_number !== rt.destEntity) problems.push({ inserter: e.entity_number, label: rt.label, pickup: src && [src.entity_number, src.name], drop: dst && [dst.entity_number, dst.name] });
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route', problems.length === 0, problems);
  check('Filtered arms are whitelist filters on exactly their list (jelly arms: jelly and its spoilage; seed arm: jellynut-seed only; fuel arm: nutrients only); the fruit and return arms carry no filter', inserters.every(e => { const rt = byInserter.get(e.entity_number); return rt.filters ? (e.use_filters === true && e.filter_mode === 'whitelist' && e.filters?.length === rt.filters.length && rt.filters.every((n, i) => e.filters[i].name === n && e.filters[i].index === i + 1)) : !e.use_filters && !e.filters; }) && JSON.stringify(JELLY_ARM_FILTER) === '["jelly","spoilage"]' && p.entities['bulk-inserter'].filter_count >= 2 && p.entities['fast-inserter'].filter_count >= 1);
  const jellyArms = inserters.filter(e => e.name === 'bulk-inserter');
  check('Exactly the two jelly arms are bulk inserters; each is wired (red circuit) to the jelly provider chest it drops into and enabled only while that chest holds less than the cap (' + JELLY_CAP + ') jelly', jellyArms.length === 2 && jellyArms.every(a => { const rt = byInserter.get(a.entity_number), chest = get(rt.destEntity); const cc = a.control_behavior?.circuit_condition; return rt.circuit?.chest === chest.entity_number && chest.name === 'passive-provider-chest' && a.control_behavior?.circuit_enabled === true && cc?.first_signal?.name === 'jelly' && cc.comparator === '<' && cc.constant === JELLY_CAP && !a.control_behavior.circuit_set_stack_size && (chest.wires || []).some(([x, xc, y, yc]) => x === chest.entity_number && y === a.entity_number && xc === 1 && yc === 1) && distance(chest, a) <= p.entities['bulk-inserter'].circuit_wire_max_distance && distance(chest, a) <= p.entities['passive-provider-chest'].circuit_wire_max_distance; }));
  const arm = ARM_PER_SECOND * 60;
  check('Arm capacity: the two jelly arms carry the target with margin (277 a minute at one item a swing, 1.4 times the target) and the one fruit arm carries the target 3 times over; one arm each for seeds, fuel and the seed return', 2 * arm >= z.perMinute.jelly * 1.4 && arm >= z.perMinute.jellynut * 3 && inserters.filter(e => e.name === 'fast-inserter').length === 4, { jellyArms: 2 * arm, fruitArm: arm });
  // ---- chests ------------------------------------------------------------------------------------------------------------
  const req = es.filter(e => e.name === 'requester-chest'), prov = es.filter(e => e.name === 'passive-provider-chest');
  const want = { [WORLD.rqs2.x + ',' + WORLD.rqs2.y]: ['jellynut-seed', SEED_REQUEST], [WORLD.rqn3.x + ',' + WORLD.rqn3.y]: ['nutrients', FUEL_REQUEST] };
  check('Two requester chests, each asking for one item only: RQ-S2 jellynut-seed 30 and RQ-N3 nutrients 39 (two minutes of 19.4 a minute); no passive provider chest has a request', req.length === 2 && req.every(c => { const sec = c.request_filters?.sections, w = want[world(c).x + ',' + world(c).y]; return w && sec?.length === 1 && sec[0].filters.length === 1 && sec[0].filters[0].name === w[0] && sec[0].filters[0].count === w[1] && sec[0].filters[0].comparator === '='; }) && prov.length === 3 && prov.every(c => !c.request_filters) && p.entities['requester-chest'].logistic_mode === 'requester' && p.entities['passive-provider-chest'].logistic_mode === 'passive-provider' && SEED_REQUEST === 3 * p.items['jellynut-seed'].stack_size && Math.abs(FUEL_REQUEST - 2 * z.perMinute.nutrients) < 0.5);
  // ---- power -----------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every electric entity (tower, inserters, panels) is inside the substation supply area (the biochamber burns nutrients)', cover.unpowered.length === 0, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole, wireMax = p.entities.substation.maximum_wire_distance;
  check('One power connection: the entry substation, labelled by its display panel, with room for the outside substation within wire reach', entry?.name === 'substation' && get(m.power.panel)?.text === m.power.label && distance(entry, { position: ext }) <= wireMax && !es.some(e => intersects(box(e, p), { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 })));
  // ---- ports, panels -----------------------------------------------------------------------------------------------------
  check('World coordinates of the ports: RQ-N3 (188.5,59.5), RQ-S2 (192.5,53.5), PJ1a (185.5,55.5), PJ1b (185.5,57.5), S3 (188.5,53.5)',
    JSON.stringify([m.inputPorts.find(x => x.id === 'IN-1').worldCentre, m.inputPorts.find(x => x.id === 'IN-2').worldCentre, m.outputPorts.find(x => x.id === 'OUT-1').worldCentre, m.outputPorts.find(x => x.id === 'OUT-2').worldCentre, m.outputPorts.find(x => x.id === 'OUT-3').worldCentre]) === JSON.stringify([WORLD.rqn3, WORLD.rqs2, WORLD.pj1a, WORLD.pj1b, WORLD.s3]));
  const panelOk = x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.name === x.item && pn.icon.type === 'item' && pn.text === (m.inputPorts.includes(x) ? 'IN: ' : 'OUT: ') + `${x.item} ${x.perMinute}/min` && distance(pn, get(x.entity)) <= 7.1; };
  check('Every port has a display panel with its item icon, "IN:"/"OUT:" text and the per-minute figure', [...m.inputPorts, ...m.outputPorts].every(panelOk));
  check('The port set is exactly: nutrients and seed requesters in, two jelly provider chests and one seed provider chest out, one power entry', JSON.stringify(m.inputPorts.map(x => [x.item, x.kind])) === '[["nutrients","requester-chest"],["jellynut-seed","requester-chest"]]' && JSON.stringify(m.outputPorts.map(x => [x.item, x.kind])) === '[["jelly","provider-chest"],["jelly","provider-chest"],["jellynut-seed","provider-chest"]]');
  // ---- robots ---------------------------------------------------------------------------------------------------------------
  const rb = z.robots;
  check('Robot arithmetic (storage 2, payload 3, speed 4 = 8.25 tiles/s, trip = 2d/8.25 + 4 s): every link runs on a handful of bots (jelly links, seeds 1 bot, nutrients 1 bot)', Math.abs(rb.speedTilesPerSecond - 8.25) < 1e-9 && rb.links.every(l => Math.abs(l.tripSeconds - (2 * l.distance / 8.25 + 4)) < 0.02 && l.busyBots > 0) && rb.links.filter(l => l.item === 'jelly').length === 4 && rb.links.filter(l => l.item === 'jelly').reduce((a, l) => a + l.busyBots, 0) < 9 && rb.links.filter(l => l.item !== 'jelly').every(l => l.busyBots < 1), rb.links.map(l => [l.name, l.distance, l.tripSeconds, l.perBotMinute, l.busyBots]));
  check('Jelly spoils in 4 minutes: a provider chest holds at most one minute of production (95 + one hand), a requester two minutes (262 and 119 for the next blueprint)', p.items.jelly.spoil_ticks === 14400 && 2 * JELLY_CAP <= z.perMinute.jelly * 1.01 && NEIGHBOURS.rqj1.request + NEIGHBOURS.rqj2.request === 381);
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
