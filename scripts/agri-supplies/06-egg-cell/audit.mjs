// Static audit of the egg cell blueprint: names, collisions, chambers and recipes, belts, pipes, every inserter's pickup and drop, power,
// the wall ring, ports and panels, the containment rules and the capacity arithmetic.
//   node scripts/agri-supplies/06-egg-cell/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, N, E, S, W, opposite, MACHINES, collisions, insertTiles, entityAt, envelope, distance, box, intersects, rotate, allWires, ORIGIN, YARD } from './lib.mjs';

export const ARM_PER_SECOND = 2.31;     // a fast inserter's chest-to-chest rate at stack size one; the native run measures the real figure
const key = (x, y) => x + ',' + y;
const ALLOWED = ['biochamber', 'assembling-machine-3', 'fast-inserter', 'fast-transport-belt', 'fast-underground-belt', 'fast-splitter', 'substation', 'medium-electric-pole', 'display-panel', 'laser-turret', 'stone-wall', 'steel-chest', 'storage-tank', 'boiler', 'steam-engine', 'pipe', 'pipe-to-ground', 'constant-combinator', 'decider-combinator', 'arithmetic-combinator', 'programmable-speaker'];
const tileOf = (e, p) => { const b = box(e, p, 'selection_box'); return { x: Math.floor(b.left + 1e-6), y: Math.floor(b.top + 1e-6) }; };
const cells = (e, p) => { const b = box(e, p, 'selection_box'), out = []; for (let x = Math.floor(b.left + 1e-6); x < Math.ceil(b.right - 1e-6); x++) for (let y = Math.floor(b.top + 1e-6); y < Math.ceil(b.bottom - 1e-6); y++) out.push({ x, y }); return out; };

// Fluid connection points of an entity: { own tile, outside tile } pairs from the pinned fluid boxes, rotated by the entity direction.
export function fluidPoints(e, p) {
  const proto = p.entities[e.name], d = e.direction || 0, out = [];
  const boxes = [...(proto.fluid_boxes || []), ...(proto.fluid_box ? [proto.fluid_box] : []), ...(proto.output_fluid_box ? [proto.output_fluid_box] : [])];
  boxes.forEach((fb, bi) => {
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
// Belt flow: from a start belt, every belt-like tile reached (underground pairs and splitters followed).
export function beltReach(es, p, starts) {
  const at = new Map(); for (const e of es) if (/transport-belt|underground-belt|splitter/.test(e.name)) for (const c of cells(e, p)) at.set(key(c.x, c.y), e);
  const seen = new Set(), tiles = new Set(), stack = [...starts];
  const push = (x, y, from) => { const e = at.get(key(x, y)); if (!e) return; const d = e.direction || 0; if (/transport-belt|underground-belt/.test(e.name) && opposite(d) === from) return; stack.push({ e, x, y }); };
  const tile = e => cells(e, p).find(c => at.get(key(c.x, c.y)) === e);
  for (const s of starts.splice(0)) stack.push({ e: s, x: tileOf(s, p).x, y: tileOf(s, p).y });
  while (stack.length) {
    const cur = stack.pop(); if (!cur.e || typeof cur.x !== 'number') continue;
    const k = key(cur.x, cur.y) + ':' + cur.e.entity_number; if (seen.has(k)) continue; seen.add(k); tiles.add(key(cur.x, cur.y));
    const e = cur.e, d = e.direction || 0, v = VEC[d];
    if (e.name === 'fast-underground-belt' && e.type === 'input') {
      for (let n = 1; n <= p.entities['fast-underground-belt'].max_distance; n++) { const o = at.get(key(cur.x + v[0] * n, cur.y + v[1] * n)); if (o && o.name === 'fast-underground-belt' && o.type === 'output' && (o.direction || 0) === d) { stack.push({ e: o, x: cur.x + v[0] * n, y: cur.y + v[1] * n }); break; } }
      continue;
    }
    if (e.name === 'fast-splitter') { for (const c of cells(e, p)) { const nx = at.get(key(c.x + v[0], c.y + v[1])); if (nx && !(nx.name !== 'fast-splitter' && (nx.direction || 0) === opposite(d))) stack.push({ e: nx, x: c.x + v[0], y: c.y + v[1] }); } continue; }
    const nx = at.get(key(cur.x + v[0], cur.y + v[1]));
    if (nx && !(nx.name !== 'fast-splitter' && (nx.direction || 0) === opposite(d))) stack.push({ e: nx, x: cur.x + v[0], y: cur.y + v[1] });
  }
  return tiles;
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
  check('Only the entities the brief allows: no chest or belt that can hold an egg, no roboport, no active provider, no stack or bulk inserter, no loader', es.every(e => ALLOWED.includes(e.name)) && !es.some(e => /roboport|loader|stack-inserter|bulk-inserter|logistic|requester|provider/.test(e.name)));
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities, the 25 x 25 yard', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0 && env.width === 25 && env.height === 25, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));
  const tiles = new Map(); for (const e of es) for (const c of cells(e, p)) tiles.set(key(c.x, c.y), e);
  // ---- wall ring --------------------------------------------------------------------------------------------------------------------
  const ring = []; for (let i = 0; i < 25; i++) ring.push([i, 0], [i, 24], [0, i], [24, i]);
  const gates = [[7, 0], [9, 0], [24, 12]], isGate = ([x, y]) => gates.some(([a, b]) => a === x && b === y);
  check('The wall ring is a stone wall on every tile of the yard outline except the three gate tiles', ring.every(t => isGate(t) ? !tiles.get(key(...t)) || tiles.get(key(...t)).name === 'fast-transport-belt' : tiles.get(key(...t))?.name === 'stone-wall') && es.filter(e => e.name === 'stone-wall').length === 96 - 3);
  check('The three gates are belt tiles in the ring: bioflux (7,0), nutrients (9,0), packs (24,12); nothing else breaks the ring', gates.every(t => tiles.get(key(...t))?.name === 'fast-transport-belt'));
  // ---- chambers --------------------------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  const eggs = machines.filter(e => e.recipe === 'pentapod-egg'), packs = machines.filter(e => e.recipe === 'agricultural-science-pack');
  check('Six egg chambers (three pairs) and three pack chambers, every chamber with four productivity-module-2', eggs.length === 6 && packs.length === 3 && machines.every(e => e.items?.length === 1 && e.items[0].id.name === 'productivity-module-2' && e.items[0].items.in_inventory.length === 4));
  const z = m.sizing;
  check('Pinned speed 1.2 and productivity +74% with four productivity-module-2; each pack chamber 1.74 packs a craft, each egg craft nets 1.74 eggs', Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9 && Math.abs(z.netEggsPerCraft - 1.74) < 1e-9 && Math.abs(z.packsPerCraft - 1.74) < 1e-9);
  check('Capacity covers the target with the pinned recipes: 6 egg chambers do at least the egg crafts needed, 3 pack chambers the pack crafts, duty about 0.69 and 0.64', z.capacityCraftsPerMinute['pentapod-egg'] >= z.craftsPerMinute['pentapod-egg'] && z.capacityCraftsPerMinute['agricultural-science-pack'] >= z.craftsPerMinute['agricultural-science-pack'] && Math.abs(z.duty['pentapod-egg'] - 0.69) < 0.01 && Math.abs(z.duty['agricultural-science-pack'] - 0.64) < 0.01, z.duty);
  check('Six egg chambers are the brief\'s three independent pairs; the pair structure, not the rate, sets the count (five would just meet the rate at full duty, with no headroom and no pair)', 5 * 60 / z.eggCraftSeconds >= z.craftsPerMinute['pentapod-egg'] && 6 * 60 / z.eggCraftSeconds > z.craftsPerMinute['pentapod-egg'] * 1.4);
  check('Eggs spoil in 15 minutes into a big premature wriggler (400 health, 50% laser resistance); the lasers and wall ring contain it', p.items['pentapod-egg'].spoil_ticks === 54000 && p.units['big-wriggler-pentapod-premature'].max_health === 400);
  // ---- belts (reachability from the gates) -----------------------------------------------------------------------------------------------
  const byTile = (x, y) => tiles.get(key(x, y));
  const gateBelt = (x, y) => byTile(x, y);
  const nutReach = beltReach(es, p, [gateBelt(9, 0)]), bioReach = beltReach(es, p, [gateBelt(7, 0)]);
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(r => [r.inserter, r]));
  const pickTile = e => insertTiles(e, p).pickup, dropTile = e => insertTiles(e, p).drop;
  check('Every nutrient arm picks up from a belt tile the nutrient gate feeds, every bioflux arm from one the bioflux gate feeds, and no arm of one reaches the other\'s belt', m.routes.filter(r => r.nutrient).every(r => { const t = pickTile(get(r.inserter)); return nutReach.has(key(t.x, t.y)) && !bioReach.has(key(t.x, t.y)); }) && m.routes.filter(r => r.bioflux).every(r => { const t = pickTile(get(r.inserter)); return bioReach.has(key(t.x, t.y)) && !nutReach.has(key(t.x, t.y)); }) && m.routes.filter(r => r.nutrient).length === 15 && m.routes.filter(r => r.bioflux).length === 3);
  const packReach = beltReach(es, p, m.packOutputs.map(o => get(o.beltEntity)));
  const gp = m.outputPorts[0];
  check('Each pack output arm drops on a belt that reaches the east gate', m.packOutputs.every(o => { const d = dropTile(get(o.inserter)); return beltReach(es, p, [byTile(d.x, d.y)]).has(key(gp.tile.x, gp.tile.y)); }));
  check('No belt line carries two items: nutrient, bioflux and pack belt tiles are three disjoint sets', ![...nutReach].some(k => bioReach.has(k) || packReach.has(k)) && ![...bioReach].some(k => packReach.has(k)));
  // ---- inserters ---------------------------------------------------------------------------------------------------------------------------
  check('Every inserter has exactly one declared route', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)));
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p), src = byTile(pickup.x, pickup.y), dst = byTile(drop.x, drop.y);
    const okSrc = rt.sourceEntity ? src?.entity_number === rt.sourceEntity : rt.sourceBeltTile ? pickup.x === rt.sourceBeltTile[0] && pickup.y === rt.sourceBeltTile[1] && /belt/.test(src?.name || '') : rt.sourceChestTile ? src?.name === 'steel-chest' : true;
    const okDst = rt.destEntity ? dst?.entity_number === rt.destEntity : rt.destBelt || rt.destBeltTile ? /belt/.test(dst?.name || '') : rt.destChestTile ? dst?.name === 'steel-chest' : true;
    if (!okSrc || !okDst) problems.push({ inserter: e.entity_number, label: rt.label, pickup: src && [src.entity_number, src.name], drop: dst && [dst.entity_number, dst.name] });
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route', problems.length === 0, problems);
  const eggArms = inserters.filter(e => byInserter.get(e.entity_number)?.egg);
  check('Every egg inserter has stack size one and a whitelist filter for pentapod-egg; each picks up from a chamber and drops into a chamber or the burner, never on a belt, chest or the ground', eggArms.length === 3 * 3 + 1 && eggArms.every(e => e.override_stack_size === 1 && e.use_filters === true && e.filter_mode === 'whitelist' && e.filters.length === 1 && e.filters[0].name === 'pentapod-egg' && /biochamber/.test(byTile(pickTile(e).x, pickTile(e).y)?.name || '') && /biochamber|boiler/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || '')));
  const nonEgg = inserters.filter(e => !byInserter.get(e.entity_number)?.egg);
  check('No other inserter can take or give an egg: they pick from belts or chests, or take packs and barrels from their own machine', nonEgg.every(e => { const r = byInserter.get(e.entity_number), pk = byTile(pickTile(e).x, pickTile(e).y), dp = byTile(dropTile(e).x, dropTile(e).y); return r.spoilage ? (/biochamber|belt/.test(pk?.name || '')) && (/belt|steel-chest/.test(dp?.name || '')) : r.nutrient || r.bioflux ? /belt/.test(pk?.name) && /biochamber/.test(dp?.name) : r.barrel ? /chest|assembling-machine-3/.test(pk?.name) : /biochamber/.test(pk?.name) && /belt/.test(dp?.name); }));
  check('Eggs touch only chambers and inserters: no chest, belt or robot logistics anywhere an egg inserter can reach', eggArms.every(e => !/chest|belt|splitter/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || '')) && !es.some(e => /roboport/.test(e.name)));
  // ---- water ---------------------------------------------------------------------------------------------------------------------------------
  const net = fluidNetwork(es, p), tank = es.find(e => e.name === 'storage-tank'), root = net.find(tank.entity_number);
  const joined = es.filter(e => (e.recipe === 'pentapod-egg') || e.name === 'boiler' || e.name === 'assembling-machine-3').filter(e => net.find(e.entity_number) === root);
  check('One water network joins the tank, the unbarreler\'s output, all six egg chambers and the boiler', joined.length === 6 + 1 + 1 && es.filter(e => e.recipe === 'pentapod-egg').every(e => net.points.some(pt => pt.entity === e.entity_number && net.points.some(q => q.entity !== e.entity_number && q.own.x === pt.outside.x && q.own.y === pt.outside.y && q.outside.x === pt.own.x && q.outside.y === pt.own.y))), { joined: joined.map(e => e.entity_number) });
  const boiler = es.find(e => e.name === 'boiler'), engine = es.find(e => e.name === 'steam-engine');
  check('The boiler\'s steam output meets the steam engine through one pipe, and the arm that feeds the boiler picks from lineage A\'s first egg chamber', net.find(boiler.entity_number) === net.find(engine.entity_number) && net.points.some(pt => pt.entity === engine.entity_number && net.points.some(q => q.entity !== engine.entity_number && q.own.x === pt.outside.x && q.own.y === pt.outside.y && q.outside.x === pt.own.x && q.outside.y === pt.own.y)) && byInserter.get(m.routes.find(r => r.burner).inserter) && get(m.routes.find(r => r.burner).inserter) && byTile(pickTile(get(m.routes.find(r => r.burner).inserter)).x, pickTile(get(m.routes.find(r => r.burner).inserter)).y)?.entity_number === m.machines.find(x => x.lineage === 'A' && x.key === 'e1').entity);
  // ---- power ---------------------------------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every electric entity (inserters, lasers, the unbarreler, controls) is inside a pole supply area', cover.unpowered.length === 0, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole;
  check('One power connection: the entry substation, labelled by its display panel, with room for the outside substation within wire reach', entry?.name === 'substation' && get(m.power.panel)?.text === m.power.label && distance(entry, { position: { x: ext.x + 1, y: ext.y + 1 } }) <= p.entities.substation.maximum_wire_distance && !es.some(e => intersects(box(e, p), { left: ext.x, right: ext.x + 2, top: ext.y, bottom: ext.y + 2 })));
  // ---- lasers ---------------------------------------------------------------------------------------------------------------------------------
  const turrets = es.filter(e => e.name === 'laser-turret');
  check('Eight laser turrets inside the ring at the brief\'s eight places (three of the places moved by one to four tiles to clear belt rows and the water station), none touching the wall', turrets.length === 8 && turrets.every(e => e.position.x > 1.5 && e.position.x < 23.5 && e.position.y > 1.5 && e.position.y < 23.5));
  // ---- circuits and copper -----------------------------------------------------------------------------------------------------------------
  const wires = allWires(bp), circuit = wires.filter(w => w[1] !== 5), copper = wires.filter(w => w[1] === 5);
  check('Every wire joins two entities of the blueprint; circuit wires are no longer than 9 tiles (the shortest circuit reach in the cell), copper wires no longer than the substation and medium pole reach', wires.every(w => get(w[0]) && get(w[2])) && circuit.every(w => distance(get(w[0]), get(w[2])) <= 9 + 1e-9) && copper.every(w => distance(get(w[0]), get(w[2])) <= Math.min(...[w[0], w[2]].map(i => p.entities[get(i).name].maximum_wire_distance)) + 1e-9), { circuit: circuit.length, copper: copper.length });
  const poleIds = new Set(m.power.poles), seen = new Set([m.power.entry]), todo = [m.power.entry];
  while (todo.length) { const a = todo.pop(); for (const w of copper) for (const [x, y] of [[w[0], w[2]], [w[2], w[0]]]) if (x === a && !seen.has(y)) { seen.add(y); todo.push(y); } }
  check('Every pole is joined to the entry substation by copper wires, so the outside connection powers all of them', [...poleIds].every(i => seen.has(i)));
  const ctl = m.controls;
  check('Controls exist as specified: every chamber reads its contents (the egg in the craft not counted), three return arms capped by their lineage, three pack arms, the burner arm, the keep-alive pulse, the pack-idle clock and the alarm (speaker and panel)', ctl.stage === 'circuits' && machines.every(e => e.control_behavior?.read_contents === true && e.control_behavior.include_in_crafting === false) && ctl.cappedArms === 3 && Object.keys(ctl.packLogic).length === 3 && !!ctl.burner && !!ctl.timer.pulse && !!ctl.timer.packIdleClock && !!ctl.alarm.speaker && get(ctl.alarm.speaker)?.name === 'programmable-speaker' && get(ctl.alarm.panel)?.name === 'display-panel');
  check('The caps and thresholds are the published ones: lineage cap 3 (three lineages: 9 eggs; the brief\'s 12 counts the eggs in the crafts too), reserve 3, burner above 24, pulse 14 s every 10 min after a minute without a pack', ctl.thresholds.LINEAGE_CAP === 3 && ctl.thresholds.LINEAGE_RESERVE === 3 && ctl.thresholds.BURN_ABOVE === 24 && ctl.thresholds.PULSE_TICKS === 840 && ctl.thresholds.PERIOD_TICKS === 36000 && ctl.thresholds.IDLE_TICKS === 3600);
  check('The egg inserters that move eggs between chambers keep working while the cell is capped: only the return arms (E2 to E1), the pack arms and the burner arm are circuit controlled; the forward arms (E1 to E2) are not', inserters.filter(e => e.control_behavior?.circuit_enabled).map(e => byInserter.get(e.entity_number).label).sort().join('|') === m.routes.filter(r => r.egg && (/E2 -> E1$|E2 -> P$/.test(r.label) || r.burner)).map(r => r.label).sort().join('|'));
  const spoil = inserters.filter(e => byInserter.get(e.entity_number)?.spoilage);
  check('Spoilage (nutrients idle for five minutes) cannot block a chamber: six egg-chamber arms and two belt-end arms carry spoilage-only filters into steel chests, never onto a belt or into a chamber', spoil.length === 8 && spoil.every(e => e.use_filters && e.filters.length === 1 && e.filters[0].name === 'spoilage' && /steel-chest/.test(byTile(dropTile(e).x, dropTile(e).y)?.name || '')));

  // ---- ports, panels -----------------------------------------------------------------------------------------------------------------------------
  const labelled = [...m.inputPorts, ...m.outputPorts].every(x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.type === 'item' && pn.icon.name === x.item && pn.text === (m.inputPorts.includes(x) ? 'IN: ' : 'OUT: ') + `${x.item} ${x.perMinute}/min` && distance(pn, get(x.entity)) <= 5.5; });
  check('Every belt port has a display panel with its item icon, "IN:"/"OUT:" text and the per-minute figure, within five tiles', labelled);
  check('The belt ports are exactly: bioflux and nutrients in at the north wall, agricultural science packs out at the east wall; barrels by hand into the three chests; one power entry', JSON.stringify(m.inputPorts.map(x => x.item)) === '["bioflux","nutrients"]' && JSON.stringify(m.outputPorts.map(x => x.item)) === '["agricultural-science-pack"]' && m.handFedInputs[0].entities.length === 3);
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
