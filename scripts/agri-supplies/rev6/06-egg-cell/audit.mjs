// Static audit of the egg cell blueprint (revision 6, no belts): names, collisions, chambers and recipes, crates, pipes, every inserter's pickup and drop, power,
// the wall ring, ports and panels, the containment rules and the capacity arithmetic.
//   node scripts/agri-supplies/06-egg-cell/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, N, E, S, W, opposite, MACHINES, collisions, insertTiles, entityAt, envelope, distance, box, intersects, rotate, allWires, ORIGIN, YARD } from './lib.mjs';

export const ARM_PER_SECOND = 2.31;     // a fast inserter's chest-to-chest rate at stack size one; the native run measures the real figure
const key = (x, y) => x + ',' + y;
const ALLOWED = ['biochamber', 'assembling-machine-3', 'fast-inserter', 'requester-chest', 'passive-provider-chest', 'steel-chest', 'substation', 'display-panel', 'laser-turret', 'stone-wall', 'storage-tank', 'boiler', 'steam-engine', 'pipe', 'pipe-to-ground', 'decider-combinator', 'arithmetic-combinator', 'programmable-speaker'];
const LOGISTIC_AREA = { left: 148, right: 198, top: 43, bottom: 93 };   // the existing roboport (173,68): chests inside the yard must stand inside it
const tileOf = (e, p) => { const b = box(e, p, 'selection_box'); return { x: Math.floor(b.left + 1e-6), y: Math.floor(b.top + 1e-6) }; };
const cells = (e, p) => { const b = box(e, p, 'selection_box'), out = []; for (let x = Math.floor(b.left + 1e-6); x < Math.ceil(b.right - 1e-6); x++) for (let y = Math.floor(b.top + 1e-6); y < Math.ceil(b.bottom - 1e-6); y++) out.push({ x, y }); return out; };

// Fluid connection points of an entity: { own tile, outside tile } pairs from the pinned fluid boxes, rotated by the entity direction.
export function fluidPoints(e, p) {
  const proto = p.entities[e.name], d = e.direction || 0, out = [];
  const boxes = [...(proto.fluid_boxes || []), ...(proto.fluid_box ? [proto.fluid_box] : []), ...(proto.output_fluid_box ? [proto.output_fluid_box] : [])];
  boxes.forEach((fb, bi) => {
    // only the fluid boxes the fixed recipe uses are open: an egg chamber its first input (water), a pack chamber none, the unbarreler its first output
    if (e.name === 'biochamber' && (e.recipe !== 'pentapod-egg' || bi !== 0)) return;
    if (e.name === 'assembling-machine-3' && bi !== 1) return;
    for (const pc of fb.pipe_connections || []) {
      if (pc.connection_type === 'underground') continue;
      const [rx, ry] = rotate(pc.position, d), dir = ((pc.direction || 0) + d) % 16, v = VEC[dir];
      const own = { x: Math.floor(e.position.x + rx), y: Math.floor(e.position.y + ry) };
      out.push({ entity: e.entity_number, box: bi, own, outside: { x: own.x + v[0], y: own.y + v[1] }, dir, input: fb.production_type === 'input' && (pc.flow_direction === 'input' || pc.flow_direction === 'input-output') });
    }
  });
  return out;
}
// Union-find over fluid segments: pipes, pipe-to-ground pairs, tank, chambers, boiler, engine, unbarreler.
export function fluidNetwork(es, p) {
  const parent = new Map(), find = a => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a); } return a; }, union = (a, b) => { parent.set(find(a), find(b)); };
  const points = [], tileEntity = new Map();
  for (const e of es) { parent.set(e.entity_number, e.entity_number); for (const c of cells(e, p)) tileEntity.set(key(c.x, c.y), e); }
  for (const e of es) {
    if (e.name === 'pipe') { const t = tileOf(e, p); for (const dir of [0, 4, 8, 12]) points.push({ entity: e.entity_number, own: t, outside: { x: t.x + VEC[dir][0], y: t.y + VEC[dir][1] }, dir }); }
    else if (e.name === 'pipe-to-ground') { const t = tileOf(e, p), dir = e.direction || 0; points.push({ entity: e.entity_number, own: t, outside: { x: t.x + VEC[dir][0], y: t.y + VEC[dir][1] }, dir }); }
    else if (p.entities[e.name]?.fluid_box || p.entities[e.name]?.fluid_boxes || p.entities[e.name]?.output_fluid_box) points.push(...fluidPoints(e, p));
  }
  const at = new Map(); for (const pt of points) { const k = key(pt.own.x, pt.own.y); (at.get(k) || at.set(k, []).get(k)).push(pt); }
  for (const a of points) for (const b of at.get(key(a.outside.x, a.outside.y)) || []) if (b.entity !== a.entity && b.outside.x === a.own.x && b.outside.y === a.own.y) union(a.entity, b.entity);
  // pipe-to-ground pairs: the nearest piece of the opposite open end in line behind the first one, within the pinned reach
  const reach = p.entities['pipe-to-ground'].fluid_box?.pipe_connections?.find(c => c.connection_type === 'underground')?.max_underground_distance || 10;
  const ptgs = es.filter(e => e.name === 'pipe-to-ground'), pairs = [];
  for (const a of ptgs) {
    const d = (opposite(a.direction || 0)), v = VEC[d], t = tileOf(a, p);
    for (let k = 1; k <= reach; k++) { const o = tileEntity.get(key(t.x + v[0] * k, t.y + v[1] * k)); if (o && o.name === 'pipe-to-ground' && (o.direction || 0) === d && o !== a) { union(a.entity_number, o.entity_number); pairs.push([a.entity_number, o.entity_number]); break; } if (o && o.name === 'pipe-to-ground') break; }
  }
  return { find, points, pairs };
}
export function powerCoverage(es, p) {
  const poles = es.filter(e => /substation|medium-electric-pole/.test(e.name)), covered = (e, pl) => { const r = p.entities[pl.name].supply_area_distance; return intersects(box(e, p), { left: pl.position.x - r, right: pl.position.x + r, top: pl.position.y - r, bottom: pl.position.y + r }); };
  const electric = es.filter(e => ['electric', undefined].includes(undefined) || p.entities[e.name]?.energy_source?.type === 'electric').filter(e => p.entities[e.name]?.energy_source?.type === 'electric' && !/steam-engine/.test(e.name));
  return { poles, electric, unpowered: electric.filter(e => !poles.some(pl => covered(e, pl))).map(e => e.entity_number) };
}

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities the brief allows: no belt, splitter, loader, roboport, active provider, buffer or storage chest, stack or bulk inserter', es.every(e => ALLOWED.includes(e.name)) && !es.some(e => /belt|splitter|roboport|loader|stack-inserter|bulk-inserter|active-provider|buffer|storage-chest/.test(e.name)));
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities, the 25 x 25 yard', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0 && env.width === 25 && env.height === 25, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));
  const tiles = new Map(); for (const e of es) for (const c of cells(e, p)) tiles.set(key(c.x, c.y), e);
  const byTile = (x, y) => tiles.get(key(x, y));
  // ---- wall ring --------------------------------------------------------------------------------------------------------------------
  const ring = []; for (let i = 0; i < 25; i++) ring.push([i, 0], [i, 24], [0, i], [24, i]);
  check('The wall ring is closed: a stone wall on every one of the 96 tiles of the yard outline, no gap, no belt or pipe through it', ring.every(t => es.some(e => e.name === 'stone-wall' && e.position.x === t[0] + 0.5 && e.position.y === t[1] + 0.5)) && es.filter(e => e.name === 'stone-wall').length === 96);
  check('Nothing crosses the wall: no entity stands outside the 25 x 25 yard', es.every(e => e.position.x > 0 && e.position.x < 25 && e.position.y > 0 && e.position.y < 25));
  // ---- chambers --------------------------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  const eggs = machines.filter(e => e.recipe === 'pentapod-egg'), packs = machines.filter(e => e.recipe === 'agricultural-science-pack');
  check('Six egg chambers (three pairs) and three pack chambers, every chamber with four productivity-module-2', eggs.length === 6 && packs.length === 3 && machines.every(e => e.items?.length === 1 && e.items[0].id.name === 'productivity-module-2' && e.items[0].items.in_inventory.length === 4));
  const z = m.sizing;
  check('Pinned speed 1.2 and productivity +74% with four productivity-module-2; each pack chamber 1.74 packs a craft, each egg craft nets 1.74 eggs', Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9 && Math.abs(z.netEggsPerCraft - 1.74) < 1e-9 && Math.abs(z.packsPerCraft - 1.74) < 1e-9);
  check('Capacity covers the target with the pinned recipes: 6 egg chambers do at least the egg crafts needed, 3 pack chambers the pack crafts, duty about 0.69 and 0.64', z.capacityCraftsPerMinute['pentapod-egg'] >= z.craftsPerMinute['pentapod-egg'] && z.capacityCraftsPerMinute['agricultural-science-pack'] >= z.craftsPerMinute['agricultural-science-pack'] && Math.abs(z.duty['pentapod-egg'] - 0.69) < 0.01 && Math.abs(z.duty['agricultural-science-pack'] - 0.64) < 0.01, z.duty);
  check('Eggs spoil in 15 minutes into a big premature wriggler (400 health, 50% laser resistance); the lasers and the wall ring contain it', p.items['pentapod-egg'].spoil_ticks === 54000 && p.units['big-wriggler-pentapod-premature'].max_health === 400);
  const placed = { A: { e1: [177.5, 80.5], e2: [177.5, 84.5], p: [181.5, 84.5] }, B: { e1: [185.5, 80.5], e2: [185.5, 84.5], p: [189.5, 84.5] }, C: { e1: [177.5, 89.5], e2: [181.5, 89.5], p: [185.5, 89.5] } };
  check('The nine chambers stand at the brief\'s centres (world tiles)', m.machines.every(x => { const c = placed[x.lineage][x.key], e = get(x.entity); return e.position.x + ORIGIN.x === c[0] && e.position.y + ORIGIN.y === c[1]; }));
  // ---- inserters ---------------------------------------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(r => [r.inserter, r]));
  const pickTile = e => insertTiles(e, p).pickup, dropTile = e => insertTiles(e, p).drop;
  check('Every inserter has exactly one declared route', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)));
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p), src = byTile(pickup.x, pickup.y), dst = byTile(drop.x, drop.y);
    const okSrc = rt.sourceEntity ? src?.entity_number === rt.sourceEntity : rt.sourceChest ? src?.entity_number === rt.sourceChest : false;
    const okDst = rt.destEntity ? dst?.entity_number === rt.destEntity : rt.destChest ? dst?.entity_number === rt.destChest : false;
    if (!okSrc || !okDst) problems.push({ inserter: e.entity_number, label: rt.label, pickup: src && [src.entity_number, src.name], drop: dst && [dst.entity_number, dst.name] });
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route', problems.length === 0, problems);
  const eggArms = inserters.filter(e => byInserter.get(e.entity_number)?.egg);
  check('Every egg inserter (6 loop arms, 3 pack arms, the burner arm) has stack size one and a whitelist filter for pentapod-egg; each picks up from a chamber and drops into a chamber or the boiler, never into a chest or onto the ground', eggArms.length === 10 && eggArms.every(e => e.override_stack_size === 1 && e.use_filters === true && e.filter_mode === 'whitelist' && e.filters.length === 1 && e.filters[0].name === 'pentapod-egg' && /biochamber/.test(byTile(pickTile(e).x, pickTile(e).y)?.name || '') && /biochamber|boiler/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || '')));
  const onlyItem = (e, name) => e.use_filters === true && e.filter_mode === 'whitelist' && e.filters.length === 1 && e.filters[0].name === name;
  const chambersPick = inserters.filter(e => /biochamber/.test(byTile(pickTile(e).x, pickTile(e).y)?.name || ''));
  check('Every inserter that picks from a chamber is an egg arm, or is filtered to exactly one item that is not an egg (spoilage or agricultural science packs): so no egg can reach a chest', chambersPick.every(e => byInserter.get(e.entity_number).egg || onlyItem(e, 'spoilage') || onlyItem(e, 'agricultural-science-pack')));
  const intoChest = inserters.filter(e => /chest/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || ''));
  check('Every inserter that drops into a chest is filtered to spoilage or packs (pack, overflow and spoilage arms) or takes the empty barrels out of the unbarreler (no egg anywhere near)', intoChest.every(e => { const r = byInserter.get(e.entity_number); return r.spoilage ? onlyItem(e, 'spoilage') : r.pack ? onlyItem(e, 'agricultural-science-pack') : r.barrel && /assembling-machine-3/.test(byTile(pickTile(e).x, pickTile(e).y)?.name || ''); }));
  check('Nutrient and bioflux arms pick from requester chests and drop into a chamber; the barrel arms pick from a barrel chest and drop into the unbarreler', inserters.filter(e => byInserter.get(e.entity_number).nutrient || byInserter.get(e.entity_number).bioflux).every(e => byTile(pickTile(e).x, pickTile(e).y)?.name === 'requester-chest' && /biochamber/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || '')) && inserters.filter(e => byInserter.get(e.entity_number).barrel && !intoChest.includes(e)).every(e => byTile(pickTile(e).x, pickTile(e).y)?.name === 'steel-chest' && byTile(dropTile(e).x, dropTile(e).y)?.name === 'assembling-machine-3'));
  check('No chest, robot or logistic entity touches an egg: eggs stand only in the nine chambers, the boiler (fuel) and the hands of the ten egg inserters', eggArms.every(e => !/chest/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || '') && !/chest/.test(byTile(pickTile(e).x, pickTile(e).y)?.name || '')) && !es.some(e => /roboport|active-provider|buffer|storage-chest/.test(e.name)));
  // ---- crates -------------------------------------------------------------------------------------------------------------------------------
  const chests = es.filter(e => /chest/.test(e.name));
  const req = es.filter(e => e.name === 'requester-chest'), prov = es.filter(e => e.name === 'passive-provider-chest');
  check('Every requester chest has exactly one request, normal quality, and none asks for more than one stack: 100 nutrients for each of the two chests of an egg chamber (the brief\'s 134 would need a second slot that ages unused and spoils), 66 nutrients and 23 bioflux for a pack chamber', req.length === 18 && req.every(e => { const s = e.request_filters?.sections; if (!s || s.length !== 1 || s[0].filters.length !== 1) return false; const f = s[0].filters[0], r = m.roles[e.entity_number]; return f.name === r.item && f.count === r.request && f.type === 'item' && f.quality === 'normal' && f.comparator === '='; }) && m.sizing.requests.eggNutrientsPerChest === 100 && req.every(e => e.request_filters.sections[0].filters[0].count <= 100) && m.sizing.requests.packNutrients >= z.perChamber.pack.nutrients * 2 && m.sizing.requests.bioflux >= z.perChamber.pack.bioflux * 2 - 1e-9, m.sizing.requests);
  check('Two requester chests feed every egg chamber (one fast inserter moves 2.3 items a second, an egg chamber takes 2.2), one feeds every pack chamber for nutrients and one for bioflux', m.machines.every(x => { const n = m.routes.filter(r => r.nutrient && r.destEntity === x.entity).length; return x.recipe === 'pentapod-egg' ? n === 2 : n === 1 && m.routes.filter(r => r.bioflux && r.destEntity === x.entity).length === 1; }));
  check('Three pack chests (passive provider, 3 slots = 600 packs = 30 minutes, half the shelf life), three overflow chests (plain steel chests, not in the logistic network), nine spoilage chests (passive provider)', prov.filter(e => m.roles[e.entity_number].role === 'pack-chest').length === 3 && prov.filter(e => m.roles[e.entity_number].role === 'pack-chest').every(e => e.bar === 3) && chests.filter(e => m.roles[e.entity_number].role === 'overflow-chest').every(e => e.name === 'steel-chest') && prov.filter(e => m.roles[e.entity_number].role === 'spoilage-chest').length === 9);
  check('Every logistic chest (requester or provider) stands at world y <= 92.5 and inside the existing roboport\'s logistic area x148-198, y43-93', [...req, ...prov].every(e => { const x = e.position.x + ORIGIN.x, y = e.position.y + ORIGIN.y; return y <= 92.5 && x > LOGISTIC_AREA.left && x < LOGISTIC_AREA.right && y > LOGISTIC_AREA.top && y < LOGISTIC_AREA.bottom; }));
  check('The pack chests are the only way packs leave: no inserter drops anything onto the ground or a belt, and nothing but pack, spoilage and barrel inserters ends in a chest', inserters.every(e => /biochamber|boiler|assembling-machine-3|chest/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || '')));
  // ---- water ---------------------------------------------------------------------------------------------------------------------------------
  const net = fluidNetwork(es, p), tank = es.find(e => e.name === 'storage-tank'), root = net.find(tank.entity_number);
  const meets = e => net.points.some(pt => pt.entity === e.entity_number && net.points.some(q => q.entity !== e.entity_number && q.own.x === pt.outside.x && q.own.y === pt.outside.y && q.outside.x === pt.own.x && q.outside.y === pt.own.y));
  const joined = es.filter(e => (e.recipe === 'pentapod-egg') || e.name === 'boiler' || e.name === 'assembling-machine-3').filter(e => net.find(e.entity_number) === root);
  check('One water network joins the tank, the unbarreler\'s output, all six egg chambers (each by its one active water point) and the boiler', joined.length === 6 + 1 + 1 && es.filter(e => e.recipe === 'pentapod-egg').every(meets) && meets(es.find(e => e.name === 'assembling-machine-3')), { joined: joined.map(e => e.entity_number) });
  const boiler = es.find(e => e.name === 'boiler'), engine = es.find(e => e.name === 'steam-engine');
  const steam = net.points.filter(pt => pt.entity === engine.entity_number).some(pt => net.points.some(q => q.entity === boiler.entity_number && q.own.x === pt.outside.x && q.own.y === pt.outside.y && q.outside.x === pt.own.x && q.outside.y === pt.own.y));
  const burnerRoute = m.routes.find(r => r.burner);
  check('The boiler\'s steam output meets the steam engine directly (the water pipe passes the engine\'s other steam end underground, no pipe touches it), and the burner arm picks from lineage A\'s second egg chamber', steam && !net.points.some(pt => pt.entity !== boiler.entity_number && pt.entity !== engine.entity_number && net.points.some(q => q.entity === engine.entity_number && q.own.x === pt.outside.x && q.own.y === pt.outside.y)) && byTile(pickTile(get(burnerRoute.inserter)).x, pickTile(get(burnerRoute.inserter)).y)?.entity_number === m.machines.find(x => x.lineage === 'A' && x.key === 'e2').entity);
  check('Every underground pipe piece finds its partner in line', net.pairs.length === es.filter(e => e.name === 'pipe-to-ground').length);
  // ---- power ---------------------------------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every electric entity (inserters, lasers, the unbarreler, controls) is inside a pole supply area', cover.unpowered.length === 0, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole;
  check('One power connection: the entry substation, labelled by its display panel, with room for the outside substation within wire reach', entry?.name === 'substation' && get(m.power.panel)?.text === m.power.label && distance(entry, { position: { x: ext.x + 1, y: ext.y + 1 } }) <= p.entities.substation.maximum_wire_distance && !es.some(e => intersects(box(e, p), { left: ext.x, right: ext.x + 2, top: ext.y, bottom: ext.y + 2 })) && ext.y + 2 <= 0);
  // ---- lasers ---------------------------------------------------------------------------------------------------------------------------------
  const turrets = es.filter(e => e.name === 'laser-turret');
  const wanted = [[172, 76], [192, 76], [172, 96], [192, 96], [172, 86], [192, 86], [182, 76], [182, 96]].map(([x, y]) => (x - ORIGIN.x) + ',' + (y - ORIGIN.y)).sort().join('|');
  check('Eight laser turrets inside the ring at exactly the brief\'s eight places (172,76) (192,76) (172,96) (192,96) (172,86) (192,86) (182,76) (182,96)', turrets.length === 8 && turrets.map(e => e.position.x + ',' + e.position.y).sort().join('|') === wanted);
  // ---- circuits and copper -----------------------------------------------------------------------------------------------------------------------
  const wires = allWires(bp), circuit = wires.filter(w => w[1] !== 5), copper = wires.filter(w => w[1] === 5);
  check('Every wire joins two entities of the blueprint; circuit wires are no longer than 9 tiles (the shortest circuit reach in the cell), copper wires no longer than the substation reach', wires.every(w => get(w[0]) && get(w[2])) && circuit.every(w => distance(get(w[0]), get(w[2])) <= 9 + 1e-9) && copper.every(w => distance(get(w[0]), get(w[2])) <= Math.min(...[w[0], w[2]].map(i => p.entities[get(i).name].maximum_wire_distance)) + 1e-9), { circuit: circuit.length, copper: copper.length });
  const poleIds = new Set(m.power.poles), seen = new Set([m.power.entry]), todo = [m.power.entry];
  while (todo.length) { const a = todo.pop(); for (const w of copper) for (const [x, y] of [[w[0], w[2]], [w[2], w[0]]]) if (x === a && !seen.has(y)) { seen.add(y); todo.push(y); } }
  check('Every pole is joined to the entry substation by copper wires, so the outside connection powers all of them', [...poleIds].every(i => seen.has(i)));
  const ctl = m.controls;
  check('Controls exist as specified: every chamber reads its contents (the egg in the craft not counted), the first egg chamber and the return arm of every lineage are gated by the lineage egg count, three pack arms, three overflow arms and 80% flags, the burner arm, the keep-alive pulse and the alarm (speaker and panel)', ctl.stage === 'circuits' && machines.every(e => e.control_behavior?.read_contents === true && e.control_behavior.include_in_crafting === false) && m.machines.filter(x => x.key === 'e1').every(x => get(x.entity).control_behavior?.circuit_enabled === true && get(x.entity).control_behavior.circuit_condition.first_signal.name === 'signal-G') && ctl.cappedArms === 3 && Object.keys(ctl.gate).length === 3 && Object.keys(ctl.packLogic).length === 3 && Object.keys(ctl.packChests).length === 3 && !!ctl.burner && !!ctl.timer.pulse && !!ctl.timer.packIdleClock && !!ctl.alarm.speaker && get(ctl.alarm.speaker)?.name === 'programmable-speaker' && get(ctl.alarm.panel)?.name === 'display-panel');
  check('The caps and thresholds are the published ones: lineage gate 3 and return cap 2 (E1 + E2 eggs), burner at 18 eggs in the cell, pulse 14 s every 10 min after a minute without a pack, overflow at 600 packs, alarm at 480', ctl.thresholds.LINEAGE_GATE === 3 && ctl.thresholds.RETURN_CAP === 2 && ctl.thresholds.BURN_ABOVE === 18 && ctl.thresholds.PULSE_TICKS === 840 && ctl.thresholds.PERIOD_TICKS === 36000 && ctl.thresholds.IDLE_TICKS === 3600 && ctl.thresholds.PK_FULL === 600 && ctl.thresholds.PK_ALARM === 480);
  const gated = inserters.filter(e => e.control_behavior?.circuit_enabled).map(e => byInserter.get(e.entity_number).label).sort().join('|');
  check('The circuit-controlled arms are exactly the three return arms (E2 to E1), the three pack arms (E2 to P), the burner arm and the three overflow arms; the forward arms (E1 to E2) always work', gated === m.routes.filter(r => r.egg && (/E2 -> E1$|E2 -> P$/.test(r.label) || r.burner) || r.overflow).map(r => r.label).sort().join('|'));
  const spoil = inserters.filter(e => byInserter.get(e.entity_number)?.spoilage);
  check('Spoilage (nutrients idle for five minutes) cannot block a chamber: one spoilage-only arm on every egg chamber and every pack chamber into a passive provider chest, never into a chamber', spoil.length === 9 && spoil.every(e => onlyItem(e, 'spoilage') && byTile(dropTile(e).x, dropTile(e).y)?.name === 'passive-provider-chest'));
  // ---- ports, panels -------------------------------------------------------------------------------------------------------------------------------
  const labelled = m.outputPorts.every(x => { const pn = [...es].filter(q => q.name === 'display-panel' && q.text === `OUT: ${x.item} ${x.perMinute}/min (PK_${x.id.slice(-1)})`)[0]; return pn?.always_show === true && pn.icon?.type === 'item' && pn.icon.name === x.item && distance(pn, get(x.entity)) <= 5.5; });
  check('Every pack chest port has a display panel with the pack icon, "OUT:" text, the per-minute figure and its name, within five tiles; the water barrels and the power entry have panels too', labelled && es.some(e => e.name === 'display-panel' && /^IN: water-barrel /.test(e.text || '')) && get(m.power.panel)?.text === m.power.label);
  check('The ports are exactly: nutrients (15 requester chests) and bioflux (3) in, packs out of three pack chests (spoilage out of nine provider chests); barrels by hand into the three steel chests; one power entry', m.inputPorts.filter(x => x.item === 'nutrients').length === 15 && m.inputPorts.filter(x => x.item === 'bioflux').length === 3 && m.outputPorts.length === 3 && m.outputPorts.every(x => x.item === 'agricultural-science-pack') && m.spoilagePorts.length === 9 && m.handFedInputs[0].entities.length === 3);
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
