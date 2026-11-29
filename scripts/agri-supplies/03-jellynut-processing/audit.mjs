// Static audit of the jellynut processing blueprint: names, collisions, the machine, its recipe, modules and fuel, belts, every inserter's
// pickup, drop and filter, chests and the seed request, power, ports, panels, world placement and the capacity arithmetic.
//   node scripts/agri-supplies/03-jellynut-processing/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, N, E, S, W, opposite, MACHINES, collisions, insertTiles, entityAt, powerCoverage, envelope, distance, box, intersects } from './lib.mjs';
import { ARM_PER_SECOND, MODULES, SEED_REQUEST, JELLY_ARM_FILTER, WORLD } from './design.mjs';

const ALLOWED = ['biochamber', 'agricultural-tower', 'fast-inserter', 'fast-transport-belt', 'substation', 'display-panel', 'passive-provider-chest', 'requester-chest'];
const tileOf = e => ({ x: Math.floor(e.position.x), y: Math.floor(e.position.y) });
const keyOf = (x, y) => x + ',' + y;

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities the brief allows: tower, biochamber, fast inserters, belts, two chests, substation, display panels', es.every(e => ALLOWED.includes(e.name)));
  check('No underground belt, pipe, splitter, loader, roboport or other pole; power by one substation', es.every(e => !/underground|pipe|splitter|loader|roboport|pole|stack-inserter|bulk-inserter/.test(e.name)) && es.filter(e => e.name === 'substation').length === 1);
  check('Nothing else on any entity: no nonnormal quality, custom inserter reach, circuit wires, tiles or beacons', es.every(e => !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size && !e.control_behavior && !e.wires) && !bp.tiles && !bp.wires);
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));

  // ---- world placement: the brief's coordinates, at the blueprint origin ------------------------------------------
  const o = m.worldOrigin, world = e => ({ x: e.position.x + o.x, y: e.position.y + o.y });
  const at = (name, x, y) => es.filter(e => e.name === name && world(e).x === x && world(e).y === y);
  check('World placement (blueprint top-left on the origin tile): tower T2 (192.5,56.5), chamber JP1 (186.5,57.5), the brief\'s inserters, chests and exit belt stand on exactly the brief\'s tiles',
    at('agricultural-tower', 192.5, 56.5).length === 1 && at('biochamber', 186.5, 57.5).length === 1
    && [[190.5, 55.5], [190.5, 57.5], [188.5, 57.5], [184.5, 56.5], [184.5, 58.5], [186.5, 55.5], [192.5, 54.5], [185.5, 55.5]].every(([x, y]) => at('fast-inserter', x, y).length === 1)
    && at('passive-provider-chest', WORLD.seedsChest.x, WORLD.seedsChest.y).length === 1 && at('requester-chest', WORLD.requester.x, WORLD.requester.y).length === 1
    && at('fast-transport-belt', WORLD.jOut.x, WORLD.jOut.y).length === 1 && at('fast-transport-belt', WORLD.n3.x, WORLD.n3.y).length === 1
    && [[189.5, 55.5], [189.5, 56.5], [189.5, 57.5], [183.5, 56.5], [183.5, 58.5]].every(([x, y]) => at('fast-transport-belt', x, y).length === 1));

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
  // ---- belts ---------------------------------------------------------------------------------------------------------
  const belts = es.filter(e => e.name === 'fast-transport-belt'), bat = new Map(belts.map(e => [keyOf(tileOf(e).x, tileOf(e).y), e]));
  const front = e => { const t = tileOf(e), v = VEC[e.direction || 0]; return bat.get(keyOf(t.x + v[0], t.y + v[1])); };
  const chain = start => { const tiles = [start]; let cur = start; for (let i = 0; i < 20; i++) { const nx = front(cur); if (!nx) return { tiles, end: 'open' }; if ((nx.direction || 0) === opposite(cur.direction || 0)) return { tiles, end: 'head-on' }; tiles.push(nx); cur = nx; } return { tiles, end: 'loop' }; };
  const fruitHead = es.find(e => e.name === 'fast-transport-belt' && e.entity_number === m.routes.find(r => /tower -> fruit/.test(r.label)).destBelts[0]);
  const fruitLine = chain(fruitHead), n3 = get(m.inputPorts.find(x => x.id === 'IN-1').entity), n3Line = chain(n3);
  const jellyOut = get(m.outputPorts.find(x => x.id === 'OUT-1').entity);
  const jellyEntries = m.routes.filter(r => r.filters?.[0] === 'jelly').map(r => get(r.destBelts[0])), jellyLines = jellyEntries.map(chain);
  check('Fruit belt: three tiles, all flowing south, ending open', fruitLine.end === 'open' && fruitLine.tiles.length === 3 && fruitLine.tiles.every(e => (e.direction || 0) === S));
  check('Nutrients entrance N3: one tile, flowing south, open end, no belt feeding it from the blueprint', n3Line.end === 'open' && n3Line.tiles.length === 1 && (n3.direction || 0) === S && !belts.some(bl => front(bl) === n3));
  check('Both jelly entry belts end open at the exit J-OUT, which faces south at the west edge; the two sides of the exit run feed it from north and south', jellyLines.length === 2 && jellyLines.every(l => l.end === 'open' && l.tiles.at(-1) === jellyOut) && (jellyOut.direction || 0) === S && jellyLines[0].tiles.length === 5 && jellyLines[1].tiles.length === 5);
  check('Every belt tile belongs to exactly one of the three lines (fruit, nutrients, jelly); no belt joins the others', new Set([...fruitLine.tiles, ...n3Line.tiles, ...jellyLines.flatMap(l => l.tiles)].map(e => e.entity_number)).size === belts.length && belts.length === 3 + 1 + 6);
  // ---- inserters -----------------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(r => [r.inserter, r]));
  check('Every inserter has exactly one declared route', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)));
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p), src = entityAt(es, p, pickup), dst = entityAt(es, p, drop);
    const okSrc = rt.sourceEntity ? src?.entity_number === rt.sourceEntity : rt.sourceBelts?.includes(src?.entity_number), okDst = rt.destEntity ? dst?.entity_number === rt.destEntity : rt.destBelts?.includes(dst?.entity_number);
    if (!okSrc || !okDst) problems.push({ inserter: e.entity_number, label: rt.label, pickup: src && [src.entity_number, src.name], drop: dst && [dst.entity_number, dst.name] });
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route', problems.length === 0, problems);
  check('Output arms are whitelist filters on exactly their list (jelly arms: jelly and its spoilage; seed arm: jellynut-seed only; fuel arm: nutrients only); the fruit and return arms carry no filter', inserters.every(e => { const rt = byInserter.get(e.entity_number); return rt.filters ? (e.use_filters === true && e.filter_mode === 'whitelist' && e.filters?.length === rt.filters.length && rt.filters.every((n, i) => e.filters[i].name === n && e.filters[i].index === i + 1)) : !e.use_filters && !e.filters; }) && JSON.stringify(JELLY_ARM_FILTER) === '["jelly","spoilage"]');
  const arm = ARM_PER_SECOND * 60, armsOf = pat => m.routes.filter(rt => pat.test(rt.label)).length;
  check('Arm capacity: two fruit arms and two jelly arms carry the chamber at its target with margin; one arm each for seeds, fuel and the seed return', armsOf(/tower -> fruit/) * arm >= z.perMinute.jellynut * 4 && armsOf(/-> jelly belt/) * arm >= z.perMinute.jelly * 1.4 && armsOf(/provider chest/) === 1 && armsOf(/nutrients belt/) === 1 && armsOf(/requester chest/) === 1, { fruit: armsOf(/tower -> fruit/) * arm, jelly: armsOf(/-> jelly belt/) * arm });
  // ---- chests ------------------------------------------------------------------------------------------------------------
  const req = es.find(e => e.name === 'requester-chest'), sec = req.request_filters?.sections;
  check('The requester chest asks for jellynut-seed 30 and nothing else; the provider chest has no filter and no request', sec?.length === 1 && sec[0].filters.length === 1 && sec[0].filters[0].name === 'jellynut-seed' && sec[0].filters[0].count === SEED_REQUEST && sec[0].filters[0].comparator === '=' && p.entities['requester-chest'].logistic_mode === 'requester' && p.entities['passive-provider-chest'].logistic_mode === 'passive-provider' && !es.find(e => e.name === 'passive-provider-chest').request_filters && SEED_REQUEST === 3 * p.items['jellynut-seed'].stack_size);
  // ---- power -----------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every electric entity (tower, inserters, panels) is inside the substation supply area (the biochamber burns nutrients)', cover.unpowered.length === 0, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole, wireMax = p.entities.substation.maximum_wire_distance;
  check('One power connection: the entry substation, labelled by its display panel, with room for the outside substation within wire reach', entry?.name === 'substation' && get(m.power.panel)?.text === m.power.label && distance(entry, { position: ext }) <= wireMax && !es.some(e => intersects(box(e, p), { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 })));
  // ---- ports, panels -----------------------------------------------------------------------------------------------------
  const inside1 = (e, t) => { const bx = box(e, p); return t.x + 0.5 > bx.left && t.x + 0.5 < bx.right && t.y + 0.5 > bx.top && t.y + 0.5 < bx.bottom; };
  const freeTile = t => !es.some(e => inside1(e, t)) && !intersects({ left: t.x, right: t.x + 1, top: t.y, bottom: t.y + 1 }, { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 });
  const belt = [...m.inputPorts, ...m.outputPorts].filter(x => x.kind === 'belt');
  check('The two belt ports have their outside contact tile and the approach beyond it clear of blueprint entities and of the outside power substation (N3: contact north; J-OUT: contact south)', belt.every(x => x.approach.every(freeTile) && freeTile(x.externalContact)));
  check('World coordinates of the ports: N3 (185.5,54.5) flowing south, J-OUT (180.5,57.5) flowing south, seeds chest (186.5,54.5), requester (192.5,53.5)',
    JSON.stringify([m.inputPorts.find(x => x.id === 'IN-1').worldCentre, m.outputPorts.find(x => x.id === 'OUT-1').worldCentre, m.outputPorts.find(x => x.id === 'OUT-2').worldCentre, m.inputPorts.find(x => x.id === 'IN-2').worldCentre]) === JSON.stringify([WORLD.n3, WORLD.jOut, WORLD.seedsChest, WORLD.requester]) && m.inputPorts.find(x => x.id === 'IN-1').flow === 'south' && m.outputPorts.find(x => x.id === 'OUT-1').flow === 'south');
  const panelOk = x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.name === x.item && pn.icon.type === 'item' && pn.text === (m.inputPorts.includes(x) ? 'IN: ' : 'OUT: ') + `${x.item} ${x.perMinute}/min` && distance(pn, get(x.entity)) <= 7.1; };
  check('Every port has a display panel with its item icon, "IN:"/"OUT:" text and the per-minute figure', [...m.inputPorts, ...m.outputPorts].every(panelOk));
  check('The port set is exactly: nutrients belt and seed request in, jelly belt and seed chest out, one power entry', JSON.stringify(m.inputPorts.map(x => [x.item, x.kind])) === '[["nutrients","belt"],["jellynut-seed","requester-chest"]]' && JSON.stringify(m.outputPorts.map(x => [x.item, x.kind])) === '[["jelly","belt"],["jellynut-seed","provider-chest"]]');
  check('Jelly spoils in 4 minutes and the exit run from the chamber is 5 belt tiles, about a second at fast belt speed: the exit stays far under the 60 s allowance', p.items.jelly.spoil_ticks === 14400 && 5 / (p.entities['fast-transport-belt'].speed * 60) < 2);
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
