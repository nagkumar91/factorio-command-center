// Static audit of the Gleba yumako processing blueprint: names, collisions, the machine and its recipe and fuel, belts, every inserter's
// pickup, drop and filter, power, entrances and exits, panels and the capacity arithmetic.
//   node scripts/gleba-supplies/processing/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, N, E, S, W, opposite, MACHINES, collisions, insertTiles, entityAt, powerCoverage, envelope, distance, box, intersects, allWires } from './lib.mjs';

const ALLOWED = ['biochamber', 'fast-inserter', 'fast-transport-belt', 'substation', 'display-panel'];
// A fast inserter with the pinned rotation and extension speed and no stack bonus moves one item per swing; its published chest-to-chest
// rate (2.31 swings a second) is the figure the capacity check uses. The native run measures the real rate.
export const ARM_PER_SECOND = 2.31;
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
  check('Only the entities the brief allows: biochamber, fast inserters, red belts, substation, display panels', es.every(e => ALLOWED.includes(e.name)));
  check('No underground belt, pipe, splitter, chest, loader or robot; power by one substation and no other pole', es.every(e => !/underground|pipe|splitter|chest|loader|roboport|pole/.test(e.name)) && es.filter(e => e.name === 'substation').length === 1);
  check('No modules, beacons, nonnormal quality, custom inserter reach, circuit wires, tiles or loose items', es.every(e => !e.items && !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size && !e.control_behavior && !e.wires) && !bp.tiles && !bp.wires);
  check('Not a stack inserter, no bulk inserter', es.every(e => !/stack-inserter|bulk-inserter/.test(e.name)));
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));

  // ---- the machine ---------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  check('The one machine is a biochamber on the fixed recipe yumako-processing, and the pinned recipe is makeable in a biochamber (category organic)', machines.length === 1 && machines[0].recipe === 'yumako-processing' && p.recipes['yumako-processing'].categories.some(c => p.entities.biochamber.crafting_categories.includes(c)));
  const z = m.sizing, r = p.recipes['yumako-processing'], b = p.entities.biochamber;
  const crafts = 60 * b.crafting_speed / r.energy_required * machines.length;
  check('Crafting capacity covers the target: crafts a minute at the pinned speed, with the biochamber\'s base productivity', crafts + 1e-9 >= z.requiredCraftsPerMinute['yumako-processing'] && Math.abs(crafts * z.perCraft['yumako-mash'] - z.maxPerMinute['yumako-mash']) < 1e-6 && z.maxPerMinute['yumako-mash'] >= m.targets['yumako-mash'], { crafts, mashAtMax: z.maxPerMinute['yumako-mash'] });
  check('Fewest machines: one machine less could not make the target', machines.length === 1 && crafts / machines.length * (machines.length - 1) < z.requiredCraftsPerMinute['yumako-processing']);
  check('The biochamber burns nutrients (its only fuel) and so has a labelled nutrients entrance; the recipe itself takes only yumako', b.energy_source.type === 'burner' && b.energy_source.fuel_categories.join() === 'nutrients' && p.items.nutrients.fuel_categories.join() === 'nutrients' && ['yumako', 'yumako-mash', 'yumako-seed'].every(n => !p.items[n].fuel_categories.includes('nutrients')) && r.ingredients.length === 1 && r.ingredients[0].name === 'yumako' && m.inputPorts.some(x => x.item === 'nutrients') && m.inputPorts.length === 2);

  // ---- belts ---------------------------------------------------------------------------------------------------------
  const belts = es.filter(e => e.name === 'fast-transport-belt'), at = new Map(belts.map(e => [keyOf(tileOf(e).x, tileOf(e).y), e]));
  const front = e => { const t = tileOf(e), v = VEC[e.direction || 0]; return at.get(keyOf(t.x + v[0], t.y + v[1])); };
  const feeders = e => belts.filter(o => front(o) === e);
  const trace = start => { const tiles = [start]; let cur = start; for (;;) { const nx = front(cur); if (!nx) return { tiles, end: 'open' }; if ((nx.direction || 0) === opposite(cur.direction || 0)) return { tiles, end: 'head-on' }; if (tiles.includes(nx)) return { tiles, end: 'loop' }; if (((nx.direction || 0) !== (cur.direction || 0)) && feeders(nx).length > 1) return { tiles, end: 'side-load' }; tiles.push(nx); cur = nx; } };
  const heads = belts.filter(e => feeders(e).length === 0), lines = heads.map(h => ({ head: h, ...trace(h) }));
  const inLines = m.inputPorts.map(x => lines.find(l => l.head === get(x.entity))), outLines = m.outputPorts.map(x => lines.find(l => l.tiles.at(-1) === get(x.entity)));
  check('Every entrance belt flows inward, is not entered from behind, and runs unbranched to an open end (no belt joins another)', m.inputPorts.every((x, i) => inLines[i] && (get(x.entity).direction || 0) === ({ west: E, east: W, north: S, south: N })[x.side] && inLines[i].end === 'open'), inLines.map(l => l && [l.end, l.tiles.map(e => e.entity_number)]));
  check('Every exit belt faces outward, its line is fed only by its own arms and ends open at the footprint edge', m.outputPorts.every((x, i) => outLines[i] && (get(x.entity).direction || 0) === ({ west: W, east: E, north: N, south: S })[x.side] && outLines[i].end === 'open'));
  check('Four separate belt lines (fruit, nutrients, mash, seeds) and no belt outside them: no line shares a tile with another', lines.length === 4 && new Set(lines.flatMap(l => l.tiles.map(e => e.entity_number))).size === belts.length && new Set([...inLines, ...outLines]).size === 4);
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
  const filtered = inserters.filter(e => e.use_filters);
  check('Every output arm is a whitelist filter on exactly its list (mash arms: yumako-mash and its spoilage; the seed arm: yumako-seed only); input arms carry no filter', inserters.every(e => { const rt = byInserter.get(e.entity_number); return rt.filters ? (e.use_filters === true && e.filter_mode === 'whitelist' && e.filters?.length === rt.filters.length && rt.filters.every((n, i) => e.filters[i].name === n && e.filters[i].index === i + 1)) : (!e.use_filters && !e.filters); }) && filtered.length === 4 && p.entities['fast-inserter'].filter_count >= 2);
  const armsOf = item => m.routes.filter(rt => rt.filters?.[0] === item).length;
  const arm = ARM_PER_SECOND * 60;
  check('Arm capacity: mash arms carry the biochamber\'s full output, fruit arms its full fruit rate, one arm each for seeds and fuel', armsOf('yumako-mash') * arm >= z.maxPerMinute['yumako-mash'] && m.routes.filter(rt => /fruit/.test(rt.label)).length * arm >= z.maxPerMinute.yumako && armsOf('yumako-seed') * arm >= z.maxPerMinute['yumako-seed'] && m.routes.filter(rt => /nutrients/.test(rt.label)).length * arm >= z.maxPerMinute.nutrients, { armPerMinute: arm, mashArms: armsOf('yumako-mash'), mashMaxPerMinute: z.maxPerMinute['yumako-mash'] });
  // ---- power -----------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every inserter is inside the substation supply area (the biochamber burns nutrients and needs no power)', cover.unpowered.length === 0, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole, wireMax = p.entities.substation.maximum_wire_distance;
  check('One power connection: the entry substation, labelled by its display panel, with room for the outside substation within wire reach', entry?.name === 'substation' && get(m.power.panel)?.text === m.power.label && distance(entry, { position: ext }) <= wireMax && !es.some(e => intersects(box(e, p), { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 })) && JSON.stringify(m.power.poles) === JSON.stringify([m.power.entry]));
  // ---- entrances, exits, panels -----------------------------------------------------------------------------------------
  const bounds = env.bounds;
  const onEdge = (x, side) => { const t = x.tile; return side === 'west' ? t.x === bounds.left : side === 'east' ? t.x === bounds.right - 1 : side === 'north' ? t.y === bounds.top : t.y === bounds.bottom - 1; };
  check('Every entrance and exit entity stands on the footprint edge it names', [...m.inputPorts, ...m.outputPorts].every(x => onEdge(x, x.side)));
  const inside1 = (e, t) => { const bx = box(e, p); return t.x + 0.5 > bx.left && t.x + 0.5 < bx.right && t.y + 0.5 > bx.top && t.y + 0.5 < bx.bottom; };
  const freeTile = t => !es.some(e => inside1(e, t)) && !intersects({ left: t.x, right: t.x + 1, top: t.y, bottom: t.y + 1 }, { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 });
  check('Every entrance and exit has its outside contact tile and the approach beyond it clear of blueprint entities and of the outside power substation', [...m.inputPorts, ...m.outputPorts].every(x => x.approach.every(freeTile) && freeTile(x.externalContact)));
  const panelOk = x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.name === x.item && pn.icon.type === 'item' && pn.text === (m.inputPorts.includes(x) ? 'IN: ' : 'OUT: ') + `${x.item} ${x.perMinute}/min` && distance(pn, get(x.entity)) <= 3.2; };
  check('Every entrance and exit has a display panel with its item icon, "IN:"/"OUT:" text, the per-minute figure, within three tiles', [...m.inputPorts, ...m.outputPorts].every(panelOk));
  check('The port set is exactly: fruit and nutrients in, mash and seeds out, one power entry', JSON.stringify(m.inputPorts.map(x => x.item)) === '["yumako","nutrients"]' && JSON.stringify(m.outputPorts.map(x => x.item)) === '["yumako-mash","yumako-seed"]');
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
