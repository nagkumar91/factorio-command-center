// Static audit of the nutrients blueprint (agricultural loop, brief 5): names, collisions, the foreign tiles of the neighbouring blueprints, the
// chamber with its recipe and modules, the belt graph (trunk, branches, tunnels, splitters), every inserter's pickup, drop and filter, power,
// ports and panels, and the capacity arithmetic.
//   node scripts/agri-supplies/05-nutrients/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, N, E, S, W, opposite, MACHINES, collisions, insertTiles, entityAt, powerCoverage, envelope, distance, box, intersects, sizeOf } from './lib.mjs';
import { FOREIGN, MODULE, MODULES, CONSUMERS, ARM_PER_SECOND, BULK_ITEMS_PER_SWING } from './design.mjs';

const ALLOWED = ['biochamber', 'bulk-inserter', 'fast-inserter', 'turbo-transport-belt', 'turbo-underground-belt', 'turbo-splitter', 'passive-provider-chest', 'substation', 'display-panel'];
const keyOf = (x, y) => x + ',' + y;
const tilesOf = e => { const [w, h] = sizeOf(e.name, e.direction || 0), x = Math.round(e.position.x - w / 2), y = Math.round(e.position.y - h / 2), out = []; for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) out.push({ x: x + u, y: y + v }); return out; };

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities this design allows: biochamber, bulk and fast inserters, turbo belts, tunnels and splitters, passive provider chest, substations, display panels', es.every(e => ALLOWED.includes(e.name)));
  check('No pipe, loader, roboport, circuit wire, control behaviour, beacon, custom inserter reach, nonnormal quality or tile; the only item request is the 4 modules of the chamber; the only wires join the substations', es.every(e => !/pipe|loader|roboport|beacon/.test(e.name) && !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size && !e.control_behavior && !e.wires) && !bp.tiles && JSON.stringify(bp.wires) === JSON.stringify(m.power.wires.map(([x, y]) => [x, 5, y, 5])) && es.filter(e => e.items).length === 1 && es.find(e => e.items).name === 'biochamber');
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));
  const o = m.placement.worldOrigin;
  const foreign = new Map(FOREIGN.flatMap(([label, tiles]) => tiles.map(([x, y]) => [keyOf(x, y), label])));
  const clash = es.flatMap(e => tilesOf(e).filter(t => foreign.has(keyOf(t.x + o.x, t.y + o.y))).map(t => [e.entity_number, e.name, t.x + o.x, t.y + o.y, foreign.get(keyOf(t.x + o.x, t.y + o.y))]));
  check('No entity stands on a tile the neighbouring blueprints use (briefs 1 to 4, 6 and 7, the roboport and the yard ring)', clash.length === 0, clash);
  check('The footprint lies inside the cleared area x165-195, y50-72 except the one tile row of the north gate (y74) that holds the trunk end', env.bounds.left + o.x >= 165 && env.bounds.right + o.x - 1 <= 195 && env.bounds.top + o.y >= 50 && env.bounds.bottom + o.y - 1 <= 74, { world: { left: env.bounds.left + o.x, top: env.bounds.top + o.y, right: env.bounds.right + o.x - 1, bottom: env.bounds.bottom + o.y - 1 } });

  // ---- the chamber -----------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  const nc = machines[0], z = m.sizing, r = p.recipes['nutrients-from-bioflux'], b = p.entities.biochamber;
  check('The one machine is a biochamber on the fixed recipe nutrients-from-bioflux (category organic, enabled by the bioflux technology)', machines.length === 1 && nc.recipe === r.name && r.categories.some(c => b.crafting_categories.includes(c)) && p.technologies.bioflux.effects.some(e => e.recipe === r.name));
  const slots = (nc.items?.[0]?.items?.in_inventory || []);
  check('The chamber carries exactly four productivity-module-2 (one request: inventory 4, stacks 0 to 3), which its four module slots hold and its recipe allows', nc.items.length === 1 && nc.items[0].id.name === MODULE && slots.length === MODULES && slots.every((s, i) => s.inventory === 4 && s.stack === i && (s.count ?? 1) === 1) && b.module_slots === MODULES && b.allowed_effects.includes('productivity') && r.allow_productivity === true && p.items[MODULE].category === 'productivity');
  check('Speed 1.2 and productivity 1.74 follow from the pinned chamber and module; one craft gives 69.6 nutrients from 5 bioflux', Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9 && Math.abs(z.nutrientsPerCraft - 69.6) < 1e-9 && z.biofluxPerCraft === 5, { speed: z.speed, productivity: z.productivity });
  check('Crafting capacity covers the loop: crafts a minute at the pinned speed against the crafts the consumer table needs, duty below 0.5', z.craftsPerMinuteMax >= z.requiredCraftsPerMinute && z.utilization < 0.5 && Math.abs(z.perMinute.nutrients - 1058.85) < 0.01 && Math.abs(z.perMinute.bioflux - 76.07) < 0.01, { crafts: z.craftsPerMinuteMax, needed: z.requiredCraftsPerMinute, utilization: z.utilization });
  check('The chamber burns nutrients (its only fuel, 1.7 MW with four modules: 0.85 a second) and takes its own fuel from the trunk', b.energy_source.type === 'burner' && b.energy_source.fuel_categories.join() === 'nutrients' && Math.abs(z.burnPerSecond - 0.85) < 1e-9 && Math.abs(z.perMinute.ownFuel - 21.55) < 0.01 && m.routes.some(rt => /own fuel/.test(rt.label)));

  // ---- belts -----------------------------------------------------------------------------------------------------------
  const belts = es.filter(e => e.name === 'turbo-transport-belt'), ugs = es.filter(e => e.name === 'turbo-underground-belt'), splitters = es.filter(e => e.name === 'turbo-splitter');
  const here = new Map(); for (const e of [...belts, ...ugs, ...splitters]) for (const t of tilesOf(e)) here.set(keyOf(t.x, t.y), e);
  const tileOf = e => tilesOf(e)[0];
  // where an entity's flow goes: the tile(s) in front (a tunnel entrance goes to its exit)
  const fronts = e => {
    const v = VEC[e.direction || 0];
    if (e.name === 'turbo-underground-belt' && e.type === 'input') {
      const t = tileOf(e); for (let k = 1; k <= p.entities['turbo-underground-belt'].max_distance + 1; k++) { const x = here.get(keyOf(t.x + v[0] * k, t.y + v[1] * k)); if (x && x.name === 'turbo-underground-belt' && x.type === 'output' && (x.direction || 0) === (e.direction || 0)) return [x]; if (x && x.name === 'turbo-underground-belt') return []; } return [];
    }
    if (e.name === 'turbo-underground-belt' && e.type === 'output') { const t = tileOf(e), n = here.get(keyOf(t.x + v[0], t.y + v[1])); return n ? [n] : []; }
    return tilesOf(e).map(t => here.get(keyOf(t.x + v[0], t.y + v[1]))).filter(Boolean);
  };
  const accepts = (from, to) => { const df = from.direction || 0, dt = to.direction || 0; if (from.name === 'turbo-underground-belt' && from.type === 'input') return to.name === 'turbo-underground-belt' && to.type === 'output'; if (dt === opposite(df)) return false; if (to.name === 'turbo-underground-belt' && to.type === 'input') return dt === df; if (to.name === 'turbo-underground-belt' && to.type === 'output') return false; if (to.name === 'turbo-splitter') return dt === df; return true; };
  const feeders = new Map(); for (const e of [...belts, ...ugs, ...splitters]) feeders.set(e, []);
  for (const e of [...belts, ...ugs, ...splitters]) for (const t of new Set(fronts(e))) if (accepts(e, t)) feeders.get(t).push(e);
  const open = [...belts, ...ugs, ...splitters].filter(e => fronts(e).filter(t => accepts(e, t)).length === 0);
  const declaredEnds = new Set([...m.outputPorts.filter(x => /belt end/.test(x.kind)).map(x => x.entity), m.sinkEnd]);
  check('Belt lines end only where a port says (N1, N2, N3, N-GATE and the sink belt in front of its inserter); no belt faces head-on or a dead tile by accident', open.every(e => declaredEnds.has(e.entity_number)) && [...declaredEnds].every(id => open.includes(get(id))), open.map(e => e.entity_number));
  const heads = [...belts, ...ugs, ...splitters].filter(e => feeders.get(e).length === 0 && e.name !== 'turbo-underground-belt');
  check('Exactly two belt lines start from an inserter (the trunk on y=50 and the west branch); everything else is fed by a splitter or the belt behind it', heads.length === 2 && heads.every(e => m.headTiles.some(h => h.entity === e.entity_number)), heads.map(e => e.entity_number));
  const multi = [...feeders].filter(([e, f]) => f.length > 1 && e.name !== 'turbo-splitter');
  check('No belt or tunnel is entered from two places (no side-loading, no merging): every line is one lane of one stream', multi.length === 0, multi.map(([e, f]) => [e.entity_number, f.map(x => x.entity_number)]));
  const reach = new Set(); for (const h of heads) { const todo = [h]; while (todo.length) { const c = todo.pop(); if (reach.has(c)) continue; reach.add(c); for (const t of fronts(c)) if (accepts(c, t)) todo.push(t); } }
  check('Every belt, tunnel half and splitter is reached from the two inserter-fed heads', [...belts, ...ugs, ...splitters].every(e => reach.has(e)));
  // tunnels
  const pairs = m.tunnels.map(([a, c]) => [get(a), get(c)]);
  check('Each tunnel is an input half and an output half on one line, the same way round, no longer than the pinned maximum of ' + p.entities['turbo-underground-belt'].max_distance + ' tiles between them, and every underground half belongs to a tunnel', pairs.length === 2 && ugs.length === 4 && pairs.every(([a, c]) => { const ta = tileOf(a), tc = tileOf(c), v = VEC[a.direction || 0], k = (tc.x - ta.x) * v[0] + (tc.y - ta.y) * v[1]; return a.type === 'input' && c.type === 'output' && a.direction === c.direction && k >= 2 && k - 1 <= p.entities['turbo-underground-belt'].max_distance && ta.x * Math.abs(v[1]) + ta.y * Math.abs(v[0]) === tc.x * Math.abs(v[1]) + tc.y * Math.abs(v[0]) && fronts(a)[0] === c; }));
  // splitters: the N3 and sink splitters take one input and give two; the sink one is a spoilage filter on its left output
  const sink = get(m.splitters.sink), n3s = get(m.splitters.n3), n2s = get(m.splitters.n2);
  check('The sink splitter filters spoilage to its left (east) output, which leads to the sink belt; its right (west) output leads on to the gate; the two branch splitters carry no filter and no priority (a filter would send every nutrient to one side)', sink.filter?.name === 'spoilage' && sink.output_priority === 'left' && !n3s.filter && !n2s.filter && !n3s.output_priority && !n2s.output_priority && (sink.direction || 0) === S);
  // for a south-facing splitter left = east: the two output tiles
  const sinkTiles = tilesOf(sink), eastOut = here.get(keyOf(Math.max(...sinkTiles.map(t => t.x)), sinkTiles[0].y + 1)), westOut = here.get(keyOf(Math.min(...sinkTiles.map(t => t.x)), sinkTiles[0].y + 1));
  check('Splitter outputs: sink splitter east output is the first sink belt tile, west output is the belt to the N-GATE tile', eastOut === get(m.sinkStart) && westOut && fronts(westOut).includes(get(m.outputPorts.find(x => x.id === 'N-GATE').entity)));
  // trunk lane: one lane carries the nutrients
  check('One lane of the turbo belt carries the whole trunk: the nutrients the chamber makes (and its own fuel) against the lane capacity', z.perMinute.nutrients <= z.beltLanePerMinute && CONSUMERS['N-GATE'] <= z.beltLanePerMinute, { lanePerMinute: z.beltLanePerMinute, nutrients: z.perMinute.nutrients });
  // the inserters' lane: every inserter that drops on the trunk drops on its far lane, all on the same one (left-hand) lane
  const drops = es.filter(e => /inserter/.test(e.name) && m.routes.find(r => r.inserter === e.entity_number)?.destBelts);
  const lane = e => { const t = insertTiles(e, p), belt = entityAt(es, p, t.drop); const side = { x: tileOf(e).x - t.drop.x, y: tileOf(e).y - t.drop.y }; const v = VEC[belt.direction || 0]; /* cross product of heading and the inserter's offset: the far lane is the one opposite the inserter */ const cross = v[0] * side.y - v[1] * side.x; return cross > 0 ? 'left' : 'right'; };
  const lanes = drops.filter(e => /trunk/.test(m.routes.find(r => r.inserter === e.entity_number).label)).map(lane);
  check('Every inserter that fills the trunk drops on the same (left-hand) lane, so the trunk is one lane', lanes.length === 5 && new Set(lanes).size === 1, lanes);

  // ---- inserters -------------------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(r => [r.inserter, r]));
  check('Every inserter has exactly one declared route', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)));
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p), src = entityAt(es, p, pickup), dst = entityAt(es, p, drop);
    const okSrc = rt.sourceEntity ? src?.entity_number === rt.sourceEntity : rt.sourceBelts?.includes(src?.entity_number);
    const okDst = rt.external ? (!dst && drop.x === rt.external.drop.x && drop.y === rt.external.drop.y) : rt.destEntity ? dst?.entity_number === rt.destEntity : rt.destBelts?.includes(dst?.entity_number);
    if (!okSrc || !okDst) problems.push({ inserter: e.entity_number, label: rt.label, pickup: src && [src.entity_number, src.name], drop: dst ? [dst.entity_number, dst.name] : drop });
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route (N4 and N5 drop on the neighbouring chambers BF1 and BF2, which stand on the declared tiles outside this blueprint)', problems.length === 0, problems);
  check('The two outside drop tiles are inside the footprint\'s neighbours BF1 (176-178, 56-58) and BF2 (176-178, 60-62) in world tiles', m.routes.filter(r => r.external).every(r => { const x = r.external.worldDrop.x, y = r.external.worldDrop.y; return x >= 176 && x <= 178 && ((y >= 56 && y <= 58) || (y >= 60 && y <= 62)); }));
  const sinkArms = inserters.filter(e => e.use_filters);
  check('Exactly four inserters have a filter: the tail sink arm and the three dead-end sink arms, each a whitelist of spoilage only; the others carry none', sinkArms.length === 4 && sinkArms.every(e => e.filter_mode === 'whitelist' && e.filters.length === 1 && e.filters[0].name === 'spoilage') && p.entities['fast-inserter'].filter_count >= 1 && inserters.every(e => sinkArms.includes(e) || (!e.filters && !e.use_filters)));
  const bulk = es.filter(e => e.name === 'bulk-inserter').length;
  const loadOnTrunk = z.perMinute.nutrients - CONSUMERS.N1 - CONSUMERS.N4;
  check('Capacity of the chamber\'s trunk inserters: the bulk inserters (' + ARM_PER_SECOND + ' swings a second, ' + BULK_ITEMS_PER_SWING + ' items a swing without capacity research) carry what goes on the trunk with room to spare, and the west and fuel arms cover N1 and the chamber\'s own fuel', bulk * z.inserterPerMinute.bulk >= loadOnTrunk * 1.2 && z.inserterPerMinute.fast >= CONSUMERS.N1 && z.inserterPerMinute.fast >= z.perMinute.ownFuel && z.inserterPerMinute.fast >= CONSUMERS.N4 && z.inserterPerMinute.fast >= CONSUMERS.N5, { bulk, bulkPerMinute: z.inserterPerMinute.bulk, loadOnTrunk });

  // ---- power -----------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every inserter is inside a substation supply area (the chamber burns nutrients and needs no power)', cover.unpowered.length === 0, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole, wireMax = p.entities.substation.maximum_wire_distance;
  check('One power connection: the entry substation, labelled by its display panel, joined by wires to the other three, all four connected, with room for the outside substation within wire reach', entry?.name === 'substation' && m.power.poles.every(id => get(id)?.name === 'substation') && m.power.wires.every(([x, y]) => distance(get(x), get(y)) <= wireMax) && (() => { const seen = new Set([m.power.entry]); for (let i = 0; i < 6; i++) for (const [x, y] of m.power.wires) { if (seen.has(x)) seen.add(y); if (seen.has(y)) seen.add(x); } return seen.size === m.power.poles.length; })() && get(m.power.panel)?.text === m.power.label && distance(entry, { position: ext }) <= wireMax && !es.some(e => intersects(box(e, p), { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 })) && JSON.stringify(m.power.poles) === JSON.stringify([m.power.entry, ...m.power.others]));
  // ---- ports, panels -----------------------------------------------------------------------------------------------------
  const all = [...m.inputPorts, ...m.outputPorts], world = x => ({ x: x.tile.x + o.x, y: x.tile.y + o.y });
  const want = { N1: [167, 54], N2: [167, 64], N3: [185, 54], 'N-GATE': [179, 74] };
  check('The brief\'s ports are where it names them: N1 (167.5,54.5), N2 (167.5,64.5), N3 (185.5,54.5) belt ends, the north gate (179.5,74.5), each end tile flowing towards the consumer\'s fuel inserter or the yard', Object.entries(want).every(([id, [x, y]]) => { const port = all.find(q => q.id === id), w = world(port); return w.x === x && w.y === y && get(port.entity).name === 'turbo-transport-belt' && (get(port.entity).direction || 0) === ({ south: S, north: N })[port.side]; }));
  const panelOk = x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.name === x.item && pn.icon.type === 'item' && pn.text === x.label && distance(pn, get(x.entity)) <= 3.2; };
  check('Every port has a display panel with its item icon and its text (id, per-minute figure) within three tiles', all.every(panelOk));
  const portsHere = new Set(m.outputPorts.map(x => x.id));
  check('The port set is exactly: bioflux in (BF1), nutrients out at N1 to N5 and N-GATE, four spoilage chests (tail and the three dead ends), one power entry', JSON.stringify(m.inputPorts.map(x => x.id)) === '["IN-BF1"]' && JSON.stringify([...portsHere]) === '["N1","N2","N3","N4","N5","N-GATE","SPOIL","SPOIL-N1","SPOIL-N2","SPOIL-N3"]');
  const chests = es.filter(e => e.name === 'passive-provider-chest');
  check('The four spoilage chests are passive provider chests of 48 slots, each fed only by its own filtered sink arm', chests.length === 4 && p.entities['passive-provider-chest'].inventory_size === 48 && chests.every(c => m.routes.filter(r => r.destEntity === c.entity_number).length === 1));
  check('Figures: the consumer table sums to the chamber\'s output (1,058.9 a minute) and the gate takes 902 a minute (15 a second)', Math.abs(Object.values(CONSUMERS).reduce((a, v) => a + v, 0) + z.perMinute.ownFuel - z.perMinute.nutrients) < 1e-6 && CONSUMERS['N-GATE'] === 902);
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
